import {
  Activity,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { useMove } from "react-aria";
import { useI18n } from "../../i18n";
import { usePanelLayout } from "../hooks/usePanelLayout";
import { PanelRegistry } from "../panels/core/PanelRegistry";
import type {
  PanelConfig,
  PanelFrameGeometry,
  PanelId,
  PanelResizeEdge,
  PanelSide,
} from "../panels/core/types";
import {
  updatePanelWorkspaceRegistry,
  updatePanelWorkspaceSurface,
} from "../stores/panelLayout";
import { effectiveCssZoom } from "./chromeZoom";
import { PanelSnapInteractionProvider } from "./PanelSnapContext";
import { PanelSplitter } from "./PanelSplitter";
import { PanelToggleGroup } from "./PanelToggleGroup";
import "./PanelWorkspace.css";
import { getPanelLabel } from "./panelLabels";
import { panelDragMovedBeyondSnapThreshold } from "./panelSnap";
import { registerPanelWorkspaceActivationDispatcher } from "./panelWorkspaceActivationDispatcher";
import type {
  PanelWorkspaceFrameSnapshot,
  PanelWorkspaceLayoutCoordinator,
  PanelWorkspaceLayoutSnapshot,
  PanelWorkspaceSplitterGeometry,
} from "./panelWorkspaceLayoutCoordinator";
import {
  createPanelWorkspaceRegistryEntry,
  PANEL_WORKSPACE_GAP,
  type PanelWorkspaceRect,
  type PanelWorkspaceRegistryEntry,
} from "./panelWorkspaceLayoutV2";
import {
  PANEL_WORKSPACE_PLACEMENT_ZONES,
  PANEL_WORKSPACE_SNAP_ZONES,
  type PanelWorkspaceClusterV4,
  type PanelWorkspaceLayoutV4,
} from "./panelWorkspaceLayoutV4";
import {
  createPanelWorkspaceRuntime,
  type PanelWorkspaceBoundaryRange,
  type PanelWorkspaceRuntime,
} from "./panelWorkspaceRuntime";
import type { PanelDropCandidate } from "./panelWorkspaceZoneDrop";
import {
  usePanelSnapInteractionActions,
  usePanelSnapInteractionState,
} from "./usePanelSnapInteraction";
import {
  panelWorkspaceSplitterGeometryEquals,
  usePanelWorkspaceFrameSnapshot,
  usePanelWorkspaceLayoutSelector,
  usePanelWorkspaceLayoutSnapshot,
  usePanelWorkspaceLayoutValue,
} from "./usePanelWorkspaceLayoutSnapshot";

type PanelFrameMode = "hidden" | "placed";

function isRightAnchoredPlacementZone(
  placementZone: PanelWorkspaceClusterV4["placementZone"] | undefined,
): boolean {
  return Boolean(
    placementZone &&
    (placementZone === "right" || placementZone.endsWith("-right")),
  );
}

const RESIZE_EDGES: readonly PanelResizeEdge[] = [
  "top",
  "bottom",
  "left",
  "right",
];

const RESIZE_EDGE_TRANSLATION_KEYS: Record<PanelResizeEdge, string> = {
  left: "workspace.left",
  right: "workspace.right",
  top: "workspace.top",
  bottom: "workspace.bottom",
};

function railSideForPanel(
  layout: PanelWorkspaceLayoutV4,
  config: PanelConfig,
): PanelSide {
  for (const side of ["left", "right", "bottom"] as const) {
    if (layout.railOrder[side].includes(config.id)) return side;
  }
  return config.defaultPosition;
}

function frameMode(
  snapshotFrame: PanelWorkspaceFrameSnapshot | null,
): PanelFrameMode {
  if (!snapshotFrame) return "hidden";
  return "placed";
}

function panelBelongsToMultiPanelCluster(
  runtime: PanelWorkspaceRuntime,
  panelId: PanelId,
): boolean {
  const layout = runtime.getLayout();
  const cached = multiPanelClusterMembershipCache.get(runtime);
  if (cached?.layout === layout) return cached.panelIds.has(panelId);

  const panelIds = new Set<PanelId>();
  for (const cluster of layout.clusters) {
    let clusterPanelCount = 0;
    for (const column of cluster.columns) {
      clusterPanelCount += column.rows.length;
    }
    if (clusterPanelCount <= 1) continue;
    for (const column of cluster.columns) {
      for (const row of column.rows) panelIds.add(row.panelId);
    }
  }

  multiPanelClusterMembershipCache.set(runtime, { layout, panelIds });
  return panelIds.has(panelId);
}

const multiPanelClusterMembershipCache = new WeakMap<
  PanelWorkspaceRuntime,
  { layout: PanelWorkspaceLayoutV4; panelIds: ReadonlySet<PanelId> }
>();

/** 포커스 순서상 이 frame 의 cluster 위치. 배치되지 않은 패널은 -1. */
function frameFocusRank(
  runtime: PanelWorkspaceRuntime,
  snapshotFrame: PanelWorkspaceFrameSnapshot | null,
): number {
  if (!snapshotFrame) return -1;
  return runtime.getLayout().clusterFocusOrder.indexOf(snapshotFrame.clusterId);
}

function frameZIndex(
  focusRank: number,
  isActive: boolean,
  isMoving: boolean,
): number {
  if (isMoving) return 2_000;
  if (!isActive) return 30;
  return 1_000 + Math.max(0, focusRank);
}

function splitterZIndex(
  runtime: PanelWorkspaceRuntime,
  clusterId: string,
): number {
  const layout = runtime.getLayout();
  if (!layout.clusterFocusOrder.includes(clusterId)) return 30;
  return 1_000 + Math.max(0, layout.clusterFocusOrder.indexOf(clusterId));
}

interface SharedSplitterContract {
  controls: string;
  edge: PanelResizeEdge;
  label: string;
  panelId: PanelId;
  value: number;
}

type BoundaryEnds = Pick<PanelWorkspaceBoundaryRange, "min" | "max"> | null;
type FrameBoundaryEnds = Partial<Record<PanelResizeEdge, BoundaryEnds>>;

/**
 * separator 가 알리는 범위 (ADR-354) — 그 경계를 끝까지 옮겼을 때 화면에 남는 크기다
 * (`PanelWorkspaceRuntime.boundaryRange`). 등록 최소 · 최대가 아니다: 창이 최소 미만으로 보이는
 * 패널, 같은 줄에 자리가 없는 묶음은 등록값에 닿지 못한다. 현재값은 늘 범위 안이다 (범위를 못
 * 구하면 현재값 하나).
 */
function boundaryRangeProps(
  range: BoundaryEnds | undefined,
  value: number,
): { minValue: number; maxValue: number } {
  return {
    minValue: Math.min(range?.min ?? value, value),
    maxValue: Math.max(range?.max ?? value, value),
  };
}

function sameBoundaryEnds(a?: BoundaryEnds, b?: BoundaryEnds): boolean {
  return a?.min === b?.min && a?.max === b?.max;
}

function sameFrameBoundaryEnds(
  a: FrameBoundaryEnds,
  b: FrameBoundaryEnds,
): boolean {
  return RESIZE_EDGES.every((edge) => sameBoundaryEnds(a[edge], b[edge]));
}

/**
 * splitter 가 크기를 조절하는 쪽의 패널들 — 경계의 자리를 정하는 쪽이다. 행 사이는 위 (before) 행,
 * 열 사이는 묶음이 붙은 변 쪽의 열: 오른쪽에 붙은 묶음은 뒤 (rail 쪽) 열, 그 밖은 앞 열. 이웃이 더
 * 주거나 받을 수 없으면 이 쪽만 넓어지거나 좁아진다 (`resizePanelWorkspaceBoundaryV4`).
 */
function sharedSplitterSizedPanelIds(
  splitter: PanelWorkspaceSplitterGeometry,
  rightAnchored: boolean,
): readonly PanelId[] {
  return splitter.kind !== "row" && rightAnchored
    ? splitter.afterPanelIds
    : splitter.beforePanelIds;
}

/** splitter 가 조절하는 패널의 크기 (row 는 높이, column 은 폭). 배치되지 않았으면 -1. */
function sharedSplitterFrameSize(
  splitter: PanelWorkspaceSplitterGeometry,
  snapshot: PanelWorkspaceLayoutSnapshot,
  rightAnchored: boolean,
): number {
  const panelId = sharedSplitterSizedPanelIds(splitter, rightAnchored)[0];
  const frame = panelId ? snapshot.frameGeometries.get(panelId) : undefined;
  if (!frame) return -1;
  return splitter.kind === "row" ? frame.height : frame.width;
}

function sharedSplitterContract(
  splitter: PanelWorkspaceSplitterGeometry,
  frameSize: number,
  configsByPanelId: ReadonlyMap<PanelId, PanelConfig>,
  getPanelName: (config: PanelConfig) => string,
  t: (key: string, params?: Record<string, string | number>) => string,
  rightAnchored: boolean,
): SharedSplitterContract | null {
  const sizedPanelIds = sharedSplitterSizedPanelIds(splitter, rightAnchored);
  const panelId = sizedPanelIds[0];
  if (!panelId) return null;
  if (frameSize < 0) return null;
  const beforeConfigs = splitter.beforePanelIds.flatMap((candidate) => {
    const config = configsByPanelId.get(candidate);
    return config ? [config] : [];
  });
  if (beforeConfigs.length === 0) return null;
  const beforeNames = beforeConfigs.map(getPanelName).join(", ");
  const afterNames = splitter.afterPanelIds
    .flatMap((candidate) => {
      const config = configsByPanelId.get(candidate);
      return config ? [getPanelName(config)] : [];
    })
    .join(", ");

  if (splitter.kind === "row") {
    return {
      controls: `panel-${panelId}-content`,
      edge: "bottom",
      label: t("workspace.resizeRow", {
        before: beforeNames,
        after: afterNames,
      }),
      panelId,
      value: frameSize,
    };
  }

  return {
    controls: sizedPanelIds
      .map((candidate) => `panel-${candidate}-content`)
      .join(" "),
    // (The edge of the sized column the boundary is: its left where the cluster stands at the right.)
    edge: rightAnchored ? "left" : "right",
    label: t("workspace.resizeColumn", {
      before: beforeNames,
      after: afterNames,
    }),
    panelId,
    value: frameSize,
  };
}

function sharedSplitterStyle(
  splitter: PanelWorkspaceSplitterGeometry,
  zIndex: number,
  dockOrigin: PanelDockOrigin,
  rightAnchored: boolean,
): CSSProperties {
  const hitSize = 10;
  const { geometry } = splitter;
  if (splitter.kind === "row") {
    return {
      bottom: "auto",
      height: hitSize,
      ...(rightAnchored
        ? {
            right: dockOrigin.workspaceWidth - geometry.x - geometry.width,
            left: "auto",
          }
        : {
            left: geometry.x,
            right: "auto",
          }),
      top: geometry.y + geometry.height / 2 - hitSize / 2,
      width: geometry.width,
      zIndex,
    };
  }
  const left = geometry.x + geometry.width / 2 - hitSize / 2;
  return {
    bottom: "auto",
    height: geometry.height,
    ...(rightAnchored
      ? {
          right:
            dockOrigin.workspaceWidth -
            geometry.x -
            geometry.width / 2 -
            hitSize / 2,
          left: "auto",
        }
      : { left, right: "auto" }),
    top: geometry.y,
    width: hitSize,
    zIndex,
  };
}

interface PanelWorkspaceRuntimeProps {
  runtime: PanelWorkspaceRuntime;
  setWorkspaceLayout: (layout: PanelWorkspaceLayoutV4) => boolean;
}

interface PanelWorkspaceSharedSplittersProps extends PanelWorkspaceRuntimeProps {
  configs: readonly PanelConfig[];
  dockOrigin: PanelDockOrigin;
}

/**
 * id 목록을 문자열 하나로 구독하기 위한 구분자 — 원시값이라야 값이 같은 flush 에 렌더가 없다.
 * NUL 은 PanelId·zone·cluster id 어디에도 나올 수 없는 문자라 id 의 문자 집합에 기대지 않는다.
 */
const ID_LIST_SEPARATOR = "\u0000";

/**
 * cluster 내부 splitter 의 부모. splitter 의 **집합** (id 목록) 만 구독해 splitter 가 생기거나
 * 없어질 때만 렌더되고, 각 splitter 의 geometry 는 leaf 가 스스로 읽는다.
 */
function PanelWorkspaceSharedSplitters({
  configs,
  dockOrigin,
  runtime,
  setWorkspaceLayout,
}: PanelWorkspaceSharedSplittersProps) {
  const coordinator = runtime.coordinator;
  const splitterIds = usePanelWorkspaceLayoutValue(coordinator, () =>
    coordinator
      .getSnapshot()
      .splitters.map((splitter) => splitter.id)
      .join(ID_LIST_SEPARATOR),
  );
  const configsByPanelId = useMemo(
    () => new Map(configs.map((config) => [config.id, config] as const)),
    [configs],
  );
  if (splitterIds.length === 0) return null;

  return (
    <>
      {splitterIds.split(ID_LIST_SEPARATOR).map((splitterId) => (
        <PanelWorkspaceSharedSplitter
          key={splitterId}
          splitterId={splitterId}
          configsByPanelId={configsByPanelId}
          dockOrigin={dockOrigin}
          runtime={runtime}
          setWorkspaceLayout={setWorkspaceLayout}
        />
      ))}
    </>
  );
}

interface PanelWorkspaceSharedSplitterProps {
  splitterId: string;
  configsByPanelId: ReadonlyMap<PanelId, PanelConfig>;
  dockOrigin: PanelDockOrigin;
  runtime: PanelWorkspaceRuntime;
  setWorkspaceLayout: (layout: PanelWorkspaceLayoutV4) => boolean;
}

function findSharedSplitter(
  coordinator: PanelWorkspaceLayoutCoordinator,
  splitterId: string,
): PanelWorkspaceSplitterGeometry | null {
  return (
    coordinator
      .getSnapshot()
      .splitters.find((splitter) => splitter.id === splitterId) ?? null
  );
}

function nullableSplitterEquals(
  a: PanelWorkspaceSplitterGeometry | null,
  b: PanelWorkspaceSplitterGeometry | null,
): boolean {
  return (
    a === b ||
    (a !== null && b !== null && panelWorkspaceSplitterGeometryEquals(a, b))
  );
}

/**
 * cluster splitter 하나가 coordinator 를 구독하는 지점 (SnapshotPanelFrame 과 같은 구조).
 * geometry 는 값 비교 캐시로, geometry 와 따로 바뀔 수 있는 입력 — before 패널 크기
 * (aria-valuenow) · 조절 범위 (aria-valuemin · max) · cluster 포커스 순서 (z-index) · anchor
 * 방향 — 은 원시값으로 읽는다.
 */
function PanelWorkspaceSharedSplitter({
  splitterId,
  configsByPanelId,
  dockOrigin,
  runtime,
  setWorkspaceLayout,
}: PanelWorkspaceSharedSplitterProps) {
  const { t } = useI18n();
  const coordinator = runtime.coordinator;
  const readSplitter = useCallback(
    () => findSharedSplitter(coordinator, splitterId),
    [coordinator, splitterId],
  );
  const splitter = usePanelWorkspaceLayoutSelector(
    coordinator,
    `splitter:${splitterId}`,
    readSplitter,
    nullableSplitterEquals,
  );
  const rightAnchored = usePanelWorkspaceLayoutValue(coordinator, () => {
    const current = findSharedSplitter(coordinator, splitterId);
    if (!current) return false;
    return isRightAnchoredPlacementZone(
      runtime
        .getLayout()
        .clusters.find((cluster) => cluster.id === current.clusterId)
        ?.placementZone,
    );
  });
  const frameSize = usePanelWorkspaceLayoutValue(coordinator, () => {
    const current = findSharedSplitter(coordinator, splitterId);
    return current
      ? sharedSplitterFrameSize(
          current,
          coordinator.getSnapshot(),
          rightAnchored,
        )
      : -1;
  });
  const readRange = useCallback((): BoundaryEnds => {
    const current = findSharedSplitter(coordinator, splitterId);
    const panelId = current
      ? sharedSplitterSizedPanelIds(current, rightAnchored)[0]
      : undefined;
    return current && panelId
      ? runtime.boundaryRange(
          panelId,
          current.kind === "row" ? "bottom" : rightAnchored ? "left" : "right",
        )
      : null;
  }, [coordinator, rightAnchored, runtime, splitterId]);
  const range = usePanelWorkspaceLayoutSelector(
    coordinator,
    `splitterRange:${splitterId}`,
    readRange,
    sameBoundaryEnds,
  );
  const zIndex = usePanelWorkspaceLayoutValue(coordinator, () => {
    const current = findSharedSplitter(coordinator, splitterId);
    return current ? splitterZIndex(runtime, current.clusterId) : 30;
  });

  if (!splitter) return null;
  const contract = sharedSplitterContract(
    splitter,
    frameSize,
    configsByPanelId,
    (config) => getPanelLabel(config, t),
    t,
    rightAnchored,
  );
  if (!contract) return null;
  const { minValue, maxValue } = boundaryRangeProps(range, contract.value);

  return (
    <PanelSplitter
      edge={contract.edge}
      label={contract.label}
      controls={contract.controls}
      value={contract.value}
      minValue={minValue}
      maxValue={maxValue}
      layoutVersion={splitter.layoutVersion}
      className="panel-cluster-splitter"
      splitterKind={splitter.kind}
      style={sharedSplitterStyle(splitter, zIndex, dockOrigin, rightAnchored)}
      onResizeStart={() => runtime.beginInteraction()}
      onResize={(deltaX, deltaY) => {
        runtime.resizePanelFromReference(
          contract.panelId,
          contract.edge,
          deltaX,
          deltaY,
        );
      }}
      onResizeEnd={() => setWorkspaceLayout(runtime.endInteraction())}
    />
  );
}

interface PanelFrameContentProps {
  config: PanelConfig;
  contentId: string;
  mode: PanelFrameMode;
}

const PanelFrameContent = memo(function PanelFrameContent({
  config,
  contentId,
  mode,
}: PanelFrameContentProps) {
  const [hasBeenPlaced, setHasBeenPlaced] = useState(mode === "placed");
  const PanelComponent = config.component;

  if (mode === "placed" && !hasBeenPlaced) setHasBeenPlaced(true);

  const shouldMount = hasBeenPlaced || mode === "placed";
  return (
    // `data-panel-id` 는 `useActiveScope` 가 "지금 어느 패널에 포커스가 있는가"
    // 를 읽는 유일한 표식이다. emitter 가 없어 판정이 늘 "보이는 첫 우측 패널"
    // 폴백으로 떨어졌고, 그래서 좌측 레이어 트리에 포커스를 둬도 scope 가
    // panel:styles 로 잡혔다 (2026-08-27 code-review #13 실측).
    <div
      id={contentId}
      data-panel-id={config.id}
      className="workspace-panel-content"
    >
      {shouldMount ? (
        <Activity mode={mode === "hidden" ? "hidden" : "visible"}>
          <PanelComponent />
        </Activity>
      ) : null}
    </div>
  );
});

interface PanelFrameProps {
  config: PanelConfig;
  dockOrigin: PanelDockOrigin;
  runtime: PanelWorkspaceRuntime;
  snapshotFrame: PanelWorkspaceFrameSnapshot | null;
  /** `frameFocusRank` — SnapshotPanelFrame 이 원시값으로 구독해 넘긴다. */
  focusRank: number;
  isClustered: boolean;
  /** 바깥 변 separator 의 조절 범위 (손잡이가 있는 변만). */
  boundaryRanges: FrameBoundaryEnds;
  side: PanelSide;
  onCommitLayout: (layout: PanelWorkspaceLayoutV4) => boolean;
  onFocusPanel: (panelId: PanelId) => void;
}

const PanelFrame = memo(function PanelFrame({
  config,
  dockOrigin,
  runtime,
  snapshotFrame,
  focusRank,
  isClustered,
  boundaryRanges,
  side,
  onCommitLayout,
  onFocusPanel,
}: PanelFrameProps) {
  const { t } = useI18n();
  const { beginPanelDrag, updatePanelDropCandidate, endPanelDrag } =
    usePanelSnapInteractionActions();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const visualGeometryRef = useRef<PanelFrameGeometry>({
    x: snapshotFrame?.x ?? 0,
    y: snapshotFrame?.y ?? 0,
    width: snapshotFrame?.width ?? 0,
    height: snapshotFrame?.height ?? 0,
  });
  const dragStartGeometryRef = useRef<PanelFrameGeometry | null>(null);
  const scrollMemoryRef = useRef(
    new Map<Element, { top: number; left: number }>(),
  );
  const isActiveRef = useRef(snapshotFrame !== null);
  const restoringRef = useRef(false);
  const isInteractingRef = useRef(false);
  const suppressSnapRef = useRef(false);
  const interactionCancelledRef = useRef(false);
  const pendingDropCandidateRef = useRef<PanelDropCandidate>(null);
  const dropCandidateFrameRef = useRef<number | null>(null);

  const flushDropCandidate = useCallback(() => {
    if (dropCandidateFrameRef.current !== null) {
      cancelAnimationFrame(dropCandidateFrameRef.current);
      dropCandidateFrameRef.current = null;
    }
    const candidate = pendingDropCandidateRef.current;
    pendingDropCandidateRef.current = null;
    updatePanelDropCandidate(candidate);
  }, [updatePanelDropCandidate]);

  const scheduleDropCandidate = useCallback(
    (candidate: PanelDropCandidate) => {
      pendingDropCandidateRef.current = candidate;
      if (dropCandidateFrameRef.current !== null) return;
      dropCandidateFrameRef.current = requestAnimationFrame(() => {
        dropCandidateFrameRef.current = null;
        const nextCandidate = pendingDropCandidateRef.current;
        pendingDropCandidateRef.current = null;
        updatePanelDropCandidate(nextCandidate);
      });
    },
    [updatePanelDropCandidate],
  );

  useEffect(
    () => () => {
      if (dropCandidateFrameRef.current !== null) {
        cancelAnimationFrame(dropCandidateFrameRef.current);
      }
    },
    [],
  );
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  // 끌기 델타 (viewport px) → 레이아웃 px — UI 배율 zoom 안에서 frame 이 커서를 그대로 따라가게.
  const moveHandleRef = useRef<HTMLButtonElement>(null);
  const pointerScaleRef = useRef(1);
  const [isMoving, setIsMoving] = useState(false);
  const isActive = snapshotFrame !== null;
  const mode = frameMode(snapshotFrame);
  const contentId = `panel-${config.id}-content`;
  const panelName = getPanelLabel(config, t);

  useEffect(() => {
    if (isInteractingRef.current || !snapshotFrame) return;
    visualGeometryRef.current = {
      x: snapshotFrame.x,
      y: snapshotFrame.y,
      width: snapshotFrame.width,
      height: snapshotFrame.height,
    };
  }, [snapshotFrame]);

  useEffect(() => {
    const node = wrapperRef.current;
    if (!node) return;
    const onScroll = (event: Event) => {
      if (!isActiveRef.current || restoringRef.current) return;
      const target = event.target;
      if (target instanceof Element) {
        scrollMemoryRef.current.set(target, {
          top: target.scrollTop,
          left: target.scrollLeft,
        });
      }
    };
    node.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () =>
      node.removeEventListener("scroll", onScroll, { capture: true });
  }, []);

  useLayoutEffect(() => {
    isActiveRef.current = isActive;
    if (!isActive) return;
    restoringRef.current = true;
    let animationFrame = 0;
    let attempts = 0;
    const restore = () => {
      let pending = false;
      for (const [element, position] of scrollMemoryRef.current) {
        if (!element.isConnected) {
          scrollMemoryRef.current.delete(element);
          continue;
        }
        if (element.scrollTop !== position.top)
          element.scrollTop = position.top;
        if (element.scrollLeft !== position.left)
          element.scrollLeft = position.left;
        pending ||=
          element.scrollTop !== position.top ||
          element.scrollLeft !== position.left;
      }
      if (pending && attempts++ < 10) {
        animationFrame = requestAnimationFrame(restore);
      } else {
        restoringRef.current = false;
      }
    };
    restore();
    return () => {
      cancelAnimationFrame(animationFrame);
      restoringRef.current = false;
    };
  }, [isActive]);

  const cancelInteraction = useCallback(() => {
    if (!isInteractingRef.current) return;
    interactionCancelledRef.current = true;
    if (runtime.getDragSession() !== null) {
      runtime.cancelDrag();
    } else {
      runtime.cancelInteraction();
    }
    isInteractingRef.current = false;
    setIsMoving(false);
    suppressSnapRef.current = false;
    dragStartGeometryRef.current = null;
    pointerRef.current = null;
    flushDropCandidate();
    endPanelDrag();
  }, [endPanelDrag, flushDropCandidate, runtime]);

  const { moveProps } = useMove({
    onMoveStart: (event) => {
      if (!snapshotFrame) return;
      const started = runtime.beginDrag(config.id);
      if (!started.ok) return;
      interactionCancelledRef.current = false;
      isInteractingRef.current = true;
      setIsMoving(true);
      pointerScaleRef.current =
        event.pointerType === "keyboard"
          ? 1
          : effectiveCssZoom(moveHandleRef.current);
      visualGeometryRef.current = {
        x: snapshotFrame.x,
        y: snapshotFrame.y,
        width: snapshotFrame.width,
        height: snapshotFrame.height,
      };
      dragStartGeometryRef.current = { ...visualGeometryRef.current };
      beginPanelDrag(config.id);
      if (isClustered) suppressSnapRef.current = true;
    },
    onMove: (event) => {
      if (!snapshotFrame || !isInteractingRef.current) return;
      const current = visualGeometryRef.current;
      const deltaX = event.deltaX / pointerScaleRef.current;
      const deltaY = event.deltaY / pointerScaleRef.current;
      const next = {
        ...current,
        x: current.x + deltaX,
        y: current.y + deltaY,
      };
      visualGeometryRef.current = next;
      const pointer = pointerRef.current
        ? {
            x: pointerRef.current.x + deltaX,
            y: pointerRef.current.y + deltaY,
          }
        : { x: next.x + next.width / 2, y: next.y + next.height / 2 };
      pointerRef.current = pointer;
      const mutation = runtime.updateDrag(config.id, next, pointer);
      const candidate = mutation.ok ? mutation.value.candidate : null;
      const dragStart = dragStartGeometryRef.current;
      if (
        suppressSnapRef.current &&
        dragStart &&
        panelDragMovedBeyondSnapThreshold(dragStart, next)
      ) {
        suppressSnapRef.current = false;
      }
      if (suppressSnapRef.current) {
        runtime.suppressDragCandidate();
        scheduleDropCandidate(null);
      } else {
        scheduleDropCandidate(candidate);
      }
    },
    onMoveEnd: () => {
      if (!snapshotFrame) return;
      if (interactionCancelledRef.current) {
        interactionCancelledRef.current = false;
        isInteractingRef.current = false;
        setIsMoving(false);
        suppressSnapRef.current = false;
        dragStartGeometryRef.current = null;
        pointerRef.current = null;
        flushDropCandidate();
        endPanelDrag();
        return;
      }
      const ended = runtime.endDrag(config.id);
      flushDropCandidate();
      if (ended.ok) {
        if (ended.value.committed) {
          onCommitLayout(ended.value.layout);
        }
      }
      isInteractingRef.current = false;
      setIsMoving(false);
      suppressSnapRef.current = false;
      dragStartGeometryRef.current = null;
      pointerRef.current = null;
      endPanelDrag();
    },
  });

  useEffect(() => {
    if (!isMoving) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      cancelInteraction();
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [cancelInteraction, isMoving]);

  const resizeEdges = snapshotFrame?.resizeEdges ?? [];

  const handleResize = (
    edge: PanelResizeEdge,
    deltaX: number,
    deltaY: number,
  ) => {
    runtime.resizePanelFromReference(config.id, edge, deltaX, deltaY);
  };

  const appliedGeometry = snapshotFrame ?? {
    x: 0,
    y: 0,
    width: 0,
    height: 0,
  };
  // 수평 렌더링 기준은 원래 rail이 아니라 현재 배치된 zone이어야 한다.
  // cross-rail snap 이후에도 railSideForPanel()은 rail identity를 보존하므로
  // side를 기준으로 하면 반대편 anchor가 무시된다.
  const rightAnchored = isRightAnchoredPlacementZone(
    snapshotFrame?.placementZone,
  );
  const frameStyle: CSSProperties = {
    ...(rightAnchored
      ? {
          right:
            dockOrigin.workspaceWidth -
            appliedGeometry.x -
            appliedGeometry.width,
        }
      : { left: appliedGeometry.x }),
    top: appliedGeometry.y,
    width: appliedGeometry.width,
    height: appliedGeometry.height,
    zIndex: frameZIndex(focusRank, isActive, isMoving),
  };

  return (
    <div
      ref={wrapperRef}
      className="panel-wrapper workspace-panel-frame"
      data-panel={config.id}
      data-active={isActive}
      data-zone={snapshotFrame?.placementZone}
      data-mode={mode}
      data-side={side}
      data-dragging={isMoving}
      data-clustered={isClustered}
      data-layout-version={snapshotFrame?.layoutVersion}
      style={frameStyle}
      onPointerDown={(event) => {
        if (
          snapshotFrame !== null &&
          event.target instanceof Element &&
          !event.target.closest(".panel-move-handle, .panel-resize-handle")
        ) {
          onFocusPanel(config.id);
        }
      }}
      onPointerCancel={cancelInteraction}
    >
      <button
        {...moveProps}
        ref={moveHandleRef}
        type="button"
        className="panel-move-handle"
        aria-label={t("workspace.movePanel", { panel: panelName })}
        onPointerDownCapture={(event) => {
          if (!snapshotFrame) return;
          const handleRect = event.currentTarget.getBoundingClientRect();
          const zoom = effectiveCssZoom(event.currentTarget);
          pointerRef.current = {
            x: snapshotFrame.x + (event.clientX - handleRect.left) / zoom,
            y: snapshotFrame.y + (event.clientY - handleRect.top) / zoom,
          };
        }}
        onKeyDownCapture={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          cancelInteraction();
        }}
      >
        <span />
      </button>
      <PanelFrameContent config={config} contentId={contentId} mode={mode} />
      {resizeEdges.map((edge) => {
        const value =
          edge === "left" || edge === "right"
            ? appliedGeometry.width
            : appliedGeometry.height;
        return (
          <PanelSplitter
            key={edge}
            edge={edge}
            label={t("workspace.resizePanel", {
              panel: panelName,
              edge: t(RESIZE_EDGE_TRANSLATION_KEYS[edge]),
            })}
            controls={contentId}
            value={value}
            {...boundaryRangeProps(boundaryRanges[edge], value)}
            layoutVersion={snapshotFrame?.layoutVersion}
            onResizeStart={() => {
              runtime.beginInteraction();
              interactionCancelledRef.current = false;
              isInteractingRef.current = true;
            }}
            onResize={(deltaX, deltaY) => handleResize(edge, deltaX, deltaY)}
            onResizeEnd={() => {
              if (!interactionCancelledRef.current) {
                onCommitLayout(runtime.endInteraction());
              }
              interactionCancelledRef.current = false;
              isInteractingRef.current = false;
            }}
          />
        );
      })}
    </div>
  );
});

interface SnapshotPanelFrameProps {
  config: PanelConfig;
  dockOrigin: PanelDockOrigin;
  runtime: PanelWorkspaceRuntime;
  side: PanelSide;
  onCommitLayout: (layout: PanelWorkspaceLayoutV4) => boolean;
  onFocusPanel: (panelId: PanelId) => void;
}

/**
 * frame 하나가 coordinator 를 구독하는 유일한 지점. overlay 루트는 snapshot 을 구독하지
 * 않으므로 (매 flush 재렌더 = frame 12개 element 재생성), frame 이 화면에 다르게 그려질
 * 입력만 여기서 leaf 로 읽는다 — geometry 는 값 비교 캐시가 걸린 frame selector 로,
 * geometry 와 따로 바뀔 수 있는 포커스 순서 · cluster 합류 · 바깥 변의 조절 범위는 원시값으로.
 */
function SnapshotPanelFrame(props: SnapshotPanelFrameProps) {
  const { runtime, config } = props;
  const coordinator = runtime.coordinator;
  const snapshotFrame = usePanelWorkspaceFrameSnapshot(coordinator, config.id);
  const focusRank = usePanelWorkspaceLayoutValue(coordinator, () =>
    frameFocusRank(
      runtime,
      coordinator.getSnapshot().frameGeometries.get(config.id) ?? null,
    ),
  );
  const isClustered = usePanelWorkspaceLayoutValue(coordinator, () =>
    panelBelongsToMultiPanelCluster(runtime, config.id),
  );
  const readRanges = useCallback((): FrameBoundaryEnds => {
    const edges =
      coordinator.getSnapshot().frameGeometries.get(config.id)?.resizeEdges ??
      [];
    return Object.fromEntries(
      edges.map((edge) => [edge, runtime.boundaryRange(config.id, edge)]),
    );
  }, [config.id, coordinator, runtime]);
  const boundaryRanges = usePanelWorkspaceLayoutSelector(
    coordinator,
    `frameRanges:${config.id}`,
    readRanges,
    sameFrameBoundaryEnds,
  );
  return (
    <PanelFrame
      {...props}
      snapshotFrame={snapshotFrame}
      focusRank={focusRank}
      isClustered={isClustered}
      boundaryRanges={boundaryRanges}
    />
  );
}

function createRuntime(
  layout: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
): PanelWorkspaceRuntime {
  const result = createPanelWorkspaceRuntime(layout, registry, surfaceRect);
  if (!result.ok) {
    throw new Error(
      `Failed to create panel workspace runtime: ${result.error}`,
    );
  }
  return result.value;
}

interface HydratedPanelWorkspaceProps {
  children: ReactNode;
  chrome?: ReactNode;
  workspaceLayout: PanelWorkspaceLayoutV4;
  configs: readonly PanelConfig[];
  registry: readonly PanelWorkspaceRegistryEntry[];
  setWorkspaceLayout: (layout: PanelWorkspaceLayoutV4) => boolean;
  togglePanel: (panelId: PanelId) => void;
  focusPanel: (panelId: PanelId) => void;
  surfaceRect: PanelWorkspaceRect;
  surfaceRef: RefObject<HTMLElement | null>;
}

interface PanelWorkspaceOverlayProps {
  chrome?: ReactNode;
  configs: readonly PanelConfig[];
  focusPanel: (panelId: PanelId) => void;
  runtime: PanelWorkspaceRuntime;
  setWorkspaceLayout: (layout: PanelWorkspaceLayoutV4) => boolean;
  togglePanel: (panelId: PanelId) => void;
  workspaceLayout: PanelWorkspaceLayoutV4;
  surfaceRect: PanelWorkspaceRect;
  surfaceRef: RefObject<HTMLElement | null>;
}

/** frame · splitter · rail · snap guide 의 좌표 기준 — 표면 (`aside.panel-dock-surface`) 의 좌상단이
 * (0, 0) 이라 왼쪽 · 위는 geometry 그대로 쓰고, 오른쪽에 붙는 것만 표면 폭에서 거꾸로 잰다. */
interface PanelDockOrigin {
  workspaceWidth: number;
}

interface PanelDockColumnPresentation {
  clusterId: string;
  columnIndex: number;
  height: number;
  width: number;
  x: number;
  y: number;
}

function panelDockColumns(
  clusters: readonly PanelWorkspaceClusterV4[],
  snapshot: PanelWorkspaceLayoutSnapshot,
): PanelDockColumnPresentation[] {
  const columns: PanelDockColumnPresentation[] = [];
  for (const cluster of clusters) {
    for (
      let columnIndex = 0;
      columnIndex < cluster.columns.length;
      columnIndex += 1
    ) {
      const column = cluster.columns[columnIndex];
      if (!column) continue;
      let x = Number.POSITIVE_INFINITY;
      let y = Number.POSITIVE_INFINITY;
      let right = Number.NEGATIVE_INFINITY;
      let bottom = Number.NEGATIVE_INFINITY;
      let hasFrame = false;
      for (const row of column.rows) {
        const frame = snapshot.frameGeometries.get(row.panelId);
        if (!frame) continue;
        hasFrame = true;
        x = Math.min(x, frame.x);
        y = Math.min(y, frame.y);
        right = Math.max(right, frame.x + frame.width);
        bottom = Math.max(bottom, frame.y + frame.height);
      }
      if (!hasFrame) continue;
      columns.push({
        clusterId: cluster.id,
        columnIndex,
        height: bottom - y,
        width: right - x,
        x,
        y,
      });
    }
  }
  return columns;
}

function panelDockColumnKey(column: PanelDockColumnPresentation): string {
  return `${column.clusterId}:${column.columnIndex}`;
}

function nullableColumnEquals(
  a: PanelDockColumnPresentation | null,
  b: PanelDockColumnPresentation | null,
): boolean {
  if (a === b) return true;
  if (a === null || b === null) return false;
  return (
    a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
  );
}

interface PanelDockClusterPresentationProps {
  dockOrigin: PanelDockOrigin;
  runtime: PanelWorkspaceRuntime;
}

/**
 * cluster column 경계선 (`.panel-dock-rail`) 의 부모. column 의 **집합** (키 목록) 만 구독해
 * column 이 생기거나 없어질 때만 렌더되고, 각 column 의 extent 는 leaf 가 스스로 읽는다.
 */
function PanelDockClusterPresentation({
  dockOrigin,
  runtime,
}: PanelDockClusterPresentationProps) {
  const coordinator = runtime.coordinator;
  const columnKeys = usePanelWorkspaceLayoutValue(coordinator, () =>
    panelDockColumns(runtime.getLayout().clusters, coordinator.getSnapshot())
      .map(panelDockColumnKey)
      .join(ID_LIST_SEPARATOR),
  );
  if (columnKeys.length === 0) return null;

  return (
    <>
      {columnKeys.split(ID_LIST_SEPARATOR).map((columnKey) => (
        <PanelDockRail
          key={columnKey}
          columnKey={columnKey}
          dockOrigin={dockOrigin}
          runtime={runtime}
        />
      ))}
    </>
  );
}

interface PanelDockRailProps {
  columnKey: string;
  dockOrigin: PanelDockOrigin;
  runtime: PanelWorkspaceRuntime;
}

function PanelDockRail({ columnKey, dockOrigin, runtime }: PanelDockRailProps) {
  const coordinator = runtime.coordinator;
  const readColumn = useCallback(
    () =>
      panelDockColumns(
        runtime.getLayout().clusters,
        coordinator.getSnapshot(),
      ).find((column) => panelDockColumnKey(column) === columnKey) ?? null,
    [columnKey, coordinator, runtime],
  );
  const column = usePanelWorkspaceLayoutSelector(
    coordinator,
    `dock-column:${columnKey}`,
    readColumn,
    nullableColumnEquals,
  );
  const isRightAnchored = usePanelWorkspaceLayoutValue(coordinator, () => {
    const current = readColumn();
    if (!current) return false;
    return isRightAnchoredPlacementZone(
      runtime
        .getLayout()
        .clusters.find((cluster) => cluster.id === current.clusterId)
        ?.placementZone,
    );
  });
  if (!column) return null;

  const left = column.x;
  const top = column.y;
  return (
    <div
      aria-hidden="true"
      className="panel-dock-rail"
      style={{
        height: column.height,
        ...(isRightAnchored
          ? { right: dockOrigin.workspaceWidth - column.x - column.width + 1 }
          : { left: left + column.width - 1 }),
        top,
      }}
    />
  );
}

function PanelWorkspaceZoneOverlay() {
  const { draggedPanelId, dropCandidate } = usePanelSnapInteractionState();
  if (draggedPanelId === null) return null;

  return (
    <div className="panel-zone-overlay" aria-hidden="true">
      {PANEL_WORKSPACE_SNAP_ZONES.map((zone) => {
        const zoneIndex = PANEL_WORKSPACE_PLACEMENT_ZONES.indexOf(zone);
        return (
          <span
            key={zone}
            className="panel-zone-target"
            data-zone={zone}
            style={{
              gridColumn: (zoneIndex % 3) + 1,
              gridRow: Math.floor(zoneIndex / 3) + 1,
            }}
            data-active={
              dropCandidate?.kind === "zone" && dropCandidate.zone === zone
            }
          />
        );
      })}
    </div>
  );
}

interface PanelSnapGuideProps {
  candidate: Exclude<PanelDropCandidate, null | { kind: "zone" }>;
  coordinator: PanelWorkspaceLayoutCoordinator;
}

interface PanelSnapGuideSlotProps {
  coordinator: PanelWorkspaceLayoutCoordinator;
}

/** drop candidate 를 여기서 읽어 overlay 루트가 드래그 중 candidate 변화에 재렌더되지 않게 한다. */
function PanelSnapGuideSlot({ coordinator }: PanelSnapGuideSlotProps) {
  const { dropCandidate } = usePanelSnapInteractionState();
  if (dropCandidate?.kind !== "panel-edge") return null;
  return <PanelSnapGuide candidate={dropCandidate} coordinator={coordinator} />;
}

function PanelSnapGuide({ candidate, coordinator }: PanelSnapGuideProps) {
  // 드래그 중 candidate 가 있을 때만 mount 되는 leaf 라 snapshot 전체 구독이 싸다.
  const snapshot = usePanelWorkspaceLayoutSnapshot(coordinator);
  const target = snapshot.frameGeometries.get(candidate.panelId);
  if (!target) return null;

  const halfGap = PANEL_WORKSPACE_GAP / 2;
  const horizontal = candidate.edge === "top" || candidate.edge === "bottom";
  const targetLeft = target.x;
  const targetTop = target.y;
  const rawExtentStart = horizontal ? targetLeft : targetTop;
  const rawExtentEnd =
    rawExtentStart + (horizontal ? target.width : target.height);
  const workspaceExtent = horizontal
    ? snapshot.workspaceRect.width
    : snapshot.workspaceRect.height;
  const extentStart = Math.min(workspaceExtent, Math.max(0, rawExtentStart));
  const extentEnd = Math.min(
    workspaceExtent,
    Math.max(extentStart, rawExtentEnd),
  );
  const extent = extentEnd - extentStart;
  const guideCenter = horizontal
    ? candidate.edge === "top"
      ? targetTop - halfGap
      : targetTop + target.height + halfGap
    : candidate.edge === "left"
      ? targetLeft - halfGap
      : targetLeft + target.width + halfGap;
  const centeredGuidePosition = `clamp(0px, calc(${guideCenter}px - var(--panel-interaction-line-size) / 2), calc(100% - var(--panel-interaction-line-size)))`;
  const style: CSSProperties = {
    bottom: "auto",
    height: horizontal ? undefined : extent,
    left: horizontal ? extentStart : centeredGuidePosition,
    right: "auto",
    top: horizontal ? centeredGuidePosition : extentStart,
    width: horizontal ? extent : undefined,
  };

  return (
    <span
      className="panel-snap-target panel-snap-guide"
      data-edge={candidate.edge}
      style={style}
    />
  );
}

const PanelWorkspaceOverlay = memo(function PanelWorkspaceOverlay({
  chrome,
  configs,
  focusPanel,
  runtime,
  setWorkspaceLayout,
  togglePanel,
  workspaceLayout,
  surfaceRect,
  surfaceRef,
}: PanelWorkspaceOverlayProps) {
  const { t } = useI18n();
  // overlay 루트는 snapshot 전체를 구독하지 않는다 — 구독하면 resize·move 의 매 flush 마다
  // overlay 아래 frame 12개 element 가 전부 다시 만들어진다 (2026-09-02 실측
  // fiber 103개/flush). 루트가 정말 필요한 값은 작업 영역 크기 두 개뿐이므로 원시값으로
  // 읽고, 나머지 (frame · splitter · rail · snap guide) 는 각 leaf 가
  // 스스로 구독한다.
  const coordinator = runtime.coordinator;
  const workspaceRectWidth = usePanelWorkspaceLayoutValue(
    coordinator,
    () => coordinator.getSnapshot().workspaceRect.width,
  );
  const workspaceRectHeight = usePanelWorkspaceLayoutValue(
    coordinator,
    () => coordinator.getSnapshot().workspaceRect.height,
  );
  // 표면 크기는 PanelWorkspaceContent 의 observer 하나가 잰 값을 받는다 (같은 요소를 두 번
  // 재지 않는다).
  const { width: surfaceWidth, height: surfaceHeight } = surfaceRect;
  const origin = useMemo<PanelDockOrigin>(
    () => ({ workspaceWidth: surfaceWidth }),
    [surfaceWidth],
  );

  useLayoutEffect(() => {
    if (
      surfaceWidth === workspaceRectWidth &&
      surfaceHeight === workspaceRectHeight
    ) {
      return;
    }
    const surfaceRect = { width: surfaceWidth, height: surfaceHeight };
    runtime.updateWorkspaceRect(surfaceRect);
    // The store normalizes saved layouts against the same surface (audit M6).
    updatePanelWorkspaceSurface(surfaceRect);
  }, [
    runtime,
    workspaceRectHeight,
    workspaceRectWidth,
    surfaceHeight,
    surfaceWidth,
  ]);

  const activePanelsBySide = useMemo(
    () =>
      (["left", "right", "bottom"] as const).reduce(
        (result, side) => {
          result[side] = workspaceLayout.railOrder[side].filter(
            (panelId) => workspaceLayout.visibility[panelId] === true,
          );
          return result;
        },
        {} as Record<PanelSide, PanelId[]>,
      ),
    [workspaceLayout],
  );

  return (
    <div className="panel-workspace">
      {chrome}
      {(["left", "right"] as const).map((side) => {
        const panelIds = workspaceLayout.railOrder[side];
        if (panelIds.length === 0) return null;
        return (
          <PanelToggleGroup
            key={side}
            side={side}
            panelIds={panelIds}
            activePanels={activePanelsBySide[side]}
            onPanelToggle={togglePanel}
          />
        );
      })}

      <aside
        ref={surfaceRef}
        className="panel-dock-surface"
        aria-label={t("workspace.workArea")}
      >
        <PanelWorkspaceZoneOverlay />
        <PanelSnapGuideSlot coordinator={coordinator} />
        <PanelDockClusterPresentation dockOrigin={origin} runtime={runtime} />
        {configs.map((config) => (
          <SnapshotPanelFrame
            key={config.id}
            config={config}
            dockOrigin={origin}
            runtime={runtime}
            side={railSideForPanel(workspaceLayout, config)}
            onCommitLayout={setWorkspaceLayout}
            onFocusPanel={focusPanel}
          />
        ))}
        <PanelWorkspaceSharedSplitters
          configs={configs}
          dockOrigin={origin}
          runtime={runtime}
          setWorkspaceLayout={setWorkspaceLayout}
        />
      </aside>
    </div>
  );
});

function HydratedPanelWorkspace({
  children,
  chrome,
  workspaceLayout,
  configs,
  registry,
  setWorkspaceLayout,
  togglePanel,
  focusPanel,
  surfaceRect,
  surfaceRef,
}: HydratedPanelWorkspaceProps) {
  const [runtime] = useState(() =>
    createRuntime(workspaceLayout, registry, surfaceRect),
  );
  useEffect(() => {
    if (runtime && workspaceLayout) {
      runtime.replaceCommittedLayout(workspaceLayout);
    }
  }, [runtime, workspaceLayout]);

  useEffect(() => {
    runtime.updateRegistry(registry);
    updatePanelWorkspaceRegistry(registry);
  }, [registry, runtime]);
  // The store still holds the surface of the last time the Builder was open (a layout that is
  // there already is not initialized again) — saves are fitted to this one.
  useEffect(() => updatePanelWorkspaceSurface(surfaceRect), [surfaceRect]);

  useEffect(
    () =>
      registerPanelWorkspaceActivationDispatcher((panelId, visible) => {
        // visible 이 주어지면 보장 — 정책 함수는 토글이라 같은 상태면 건너뛴다.
        if (
          visible !== undefined &&
          runtime.coordinator.getSnapshot().visiblePanelIds.has(panelId) ===
            visible
        ) {
          return true;
        }
        const mutation = runtime.activatePanel(panelId);
        if (!mutation.ok) return false;
        return setWorkspaceLayout(runtime.endInteraction());
      }),
    [runtime, setWorkspaceLayout],
  );

  useEffect(
    () => () => {
      runtime?.destroy();
    },
    [runtime],
  );

  return (
    <>
      {children}

      <PanelWorkspaceOverlay
        chrome={chrome}
        configs={configs}
        focusPanel={focusPanel}
        runtime={runtime}
        setWorkspaceLayout={setWorkspaceLayout}
        togglePanel={togglePanel}
        workspaceLayout={workspaceLayout}
        surfaceRect={surfaceRect}
        surfaceRef={surfaceRef}
      />
    </>
  );
}

interface PanelWorkspaceContentProps {
  children: ReactNode;
  chrome?: ReactNode;
}

function PanelWorkspaceContent({
  children,
  chrome,
}: PanelWorkspaceContentProps) {
  const { t } = useI18n();
  const {
    workspaceLayout,
    initializeWorkspaceLayout,
    setWorkspaceLayout,
    togglePanel,
    focusPanel,
  } = usePanelLayout();
  const configs = useMemo(() => PanelRegistry.getAllPanels(), []);
  const surfaceRef = useRef<HTMLElement>(null);
  const [surfaceRect, setSurfaceRect] = useState<PanelWorkspaceRect | null>(
    null,
  );
  const registry = useMemo(
    () =>
      surfaceRect
        ? configs.map((config) =>
            createPanelWorkspaceRegistryEntry(config, surfaceRect),
          )
        : [],
    [configs, surfaceRect],
  );
  // Which tree is mounted (fallback or hydrated): each has its own surface element, so the observer
  // follows the switch — with only `workspaceLayout` it kept the detached fallback surface when the
  // layout was already in the store (a second project entry, audit L8). The registry and the
  // runtime both measure this one surface (rails excluded) — `maxWidth: "100%"` is the surface.
  const hydratedTree = workspaceLayout !== null && surfaceRect !== null;

  useLayoutEffect(() => {
    const surface = surfaceRef.current;
    if (!surface) return;
    const updateRect = (): void => {
      const next = {
        width: surface.clientWidth,
        height: surface.clientHeight,
      };
      if (next.width <= 0 || next.height <= 0) return;
      setSurfaceRect((current) =>
        current?.width === next.width && current.height === next.height
          ? current
          : next,
      );
    };
    updateRect();
    const observer = new ResizeObserver(updateRect);
    observer.observe(surface);
    return () => observer.disconnect();
  }, [hydratedTree]);

  useLayoutEffect(() => {
    if (!workspaceLayout && surfaceRect) {
      initializeWorkspaceLayout(registry, surfaceRect);
    }
  }, [initializeWorkspaceLayout, registry, surfaceRect, workspaceLayout]);

  if (!workspaceLayout || !surfaceRect) {
    return (
      <>
        {children}
        <div className="panel-workspace">
          {chrome}
          <aside
            ref={surfaceRef}
            className="panel-dock-surface"
            aria-label={t("workspace.workArea")}
          />
        </div>
      </>
    );
  }

  return (
    <HydratedPanelWorkspace
      children={children}
      chrome={chrome}
      workspaceLayout={workspaceLayout}
      configs={configs}
      registry={registry}
      setWorkspaceLayout={setWorkspaceLayout}
      togglePanel={togglePanel}
      focusPanel={focusPanel}
      surfaceRect={surfaceRect}
      surfaceRef={surfaceRef}
    />
  );
}

interface PanelWorkspaceProps {
  children: ReactNode;
  chrome?: ReactNode;
}

export function PanelWorkspace({ children, chrome }: PanelWorkspaceProps) {
  return (
    <PanelSnapInteractionProvider>
      <PanelWorkspaceContent chrome={chrome}>{children}</PanelWorkspaceContent>
    </PanelSnapInteractionProvider>
  );
}
