/**
 * ADR-352 Phase 6 (G6) — 방문자가 그림을 옮긴다: 지도 확대 · 이동, 지구본 돌리기, 관계망의 노드 이동, 트리의 가지 접기. 옮긴
 * 자리는 문서 밖의 방문자 상태이고 그리기는 `View` (Chart 의 몸통) 하나가 한다 — 표 · 내려받기도 같은 자리를 읽는다.
 *
 * 끌기 · 휠은 `chartVisitInput.ts`, 표식 누르기는 Chart 의 실행 길 그대로다 (선택 · 실행 · 고정이 모두 꺼진 차트만 —
 * ADR-327 §6 의 9). 나머지는 RAC 요소라 늘 된다.
 */
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Button,
  Dialog,
  Heading,
  ListBox,
  ListBoxItem,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
  ToggleButton,
  Toolbar,
} from "react-aria-components";
import { useLocalizedStringFormatter } from "@react-aria/i18n";
import {
  chartFamilyOf,
  chartMenuGlyph,
  chartVisitMode,
  chartVisitToolBoxes,
  computeChartScene,
  getChartFamily,
  resolveChartRoleDefaults,
  type ChartCamera,
  type ChartProps as SceneProps,
  type ChartRangeToolBox,
  type ChartScene,
  type ChartVisitInput,
  type ChartVisitView,
} from "@composition/rendering";
import { attachChartRangeEscape } from "../chartPanZoom";
import { toolStyle } from "../ChartRangeTools";
import type {
  ChartRefind,
  ChartViewComponent,
  ChartViewProps,
  ChartVisitBarInput,
} from "../source/chartSource";
import { attachChartVisit, type ChartVisitDrag } from "./chartVisitInput";

const TEXT = {
  "en-US": {
    map: "Map view",
    turn: "Globe view",
    nodes: "Node positions",
    tree: "Branches",
    home: "Show all",
    reset: "Reset",
    in: "Zoom in",
    out: "Zoom out",
    pan: "Drag to move",
    regions: "Zoom to a region",
    branches: "Open branches",
    west: "Turn west",
    east: "Turn east",
    north: "Turn north",
    south: "Turn south",
    move: "Move a node",
    node: "Node",
    keys: "Use the buttons, or the arrow keys on them.",
    left: "Move left",
    right: "Move right",
    up: "Move up",
    down: "Move down",
    apply: "Apply",
    cancel: "Cancel",
  },
  "ko-KR": {
    map: "지도 보기",
    turn: "지구본 보기",
    nodes: "노드 자리",
    tree: "가지",
    home: "전체 보기",
    reset: "처음으로",
    in: "확대",
    out: "축소",
    pan: "끌어서 이동",
    regions: "지역으로 확대",
    branches: "펼친 가지",
    west: "서쪽으로 돌리기",
    east: "동쪽으로 돌리기",
    north: "북쪽으로 돌리기",
    south: "남쪽으로 돌리기",
    move: "노드 옮기기",
    node: "노드",
    keys: "버튼을 누르거나 버튼에서 방향키를 누르세요.",
    left: "왼쪽으로",
    right: "오른쪽으로",
    up: "위로",
    down: "아래로",
    apply: "적용",
    cancel: "취소",
  },
};
type Say = (key: keyof (typeof TEXT)["en-US"]) => string;

const NOTHING: ChartVisitView = {};
/** 카메라가 옮겨 가는 시간 (ms). */
const FLY_MS = 320;
/** 포인터 끝에서 끝까지 지도가 기우는 각도. */
const TILT = { longitude: 14, latitude: 6 };
const PULSE = `@keyframes chart-pulse{from{transform:scale(.45);opacity:1}to{transform:scale(1.25);opacity:0}}[data-chart-pulse]{transform-box:fill-box;transform-origin:center;animation:chart-pulse 1.8s ease-out infinite}@media (prefers-reduced-motion:reduce){[data-chart-pulse]{animation:none}}`;

const still = () =>
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 새 그림에서 같은 대상을 다시 찾는다 — 옮기면 목록의 자리가 바뀐다. */
const refind: ChartRefind = (held, under, options, targets) => {
  if (held.by === "pointer") return under();
  const id = held.token.slice(0, held.token.indexOf("\n"));
  return options.findIndex((own) => targets[own.target]?.id === id);
};

/**
 * 창을 여는 버튼에 초점을 둔다 — RAC `Toolbar` 는 밖에서 들어온 첫 초점을 전에 쓴 버튼으로 돌려, 닫을 때 그 버튼에
 * 초점이 남았다. 안에서 옮기는 두 번째 초점은 돌리지 않는다.
 */
const holdFocus = ({ target }: { target: Element }) =>
  (target as HTMLElement).focus({ preventScroll: true });

/** 가운데 · 배율이 같은 자리인가. */
const near = (a: ChartCamera, b: ChartCamera) =>
  Math.abs(a.zoom / b.zoom - 1) < 1e-3 &&
  Math.abs(a.longitude - b.longitude) < 1e-3 &&
  Math.abs(a.latitude - b.latitude) < 1e-3;

const kitOf = (props: SceneProps) =>
  getChartFamily(chartFamilyOf(props.chartType)!)?.visit;

export function ChartVisit({
  View,
  input,
}: {
  View: ChartViewComponent;
  input: ChartViewProps;
}) {
  const given = input as unknown as SceneProps;
  const { selectionMode, onAction, tooltipPin } = input;
  const mode = chartVisitMode(given);
  // 자리의 뜻 — 종류 · 원천 · 처음 자리를 정하는 옵션이 바뀌면 처음부터 본다.
  const origin = JSON.stringify([
    given.chartType,
    mode,
    input.dataSource?.split("\n")[1],
    given.projection,
    given.mapRegion,
    given.centerLongitude,
    given.centerLatitude,
    given.openDepth,
    given.collapsedNodes,
  ]);
  const [state, setState] = useState({ origin, view: NOTHING });
  const [panning, setPanning] = useState(false);
  if (state.origin !== origin) {
    setState({ origin, view: NOTHING });
    setPanning(false);
  }
  const view = state.origin === origin ? state.view : NOTHING;
  const set = (patch: Partial<ChartVisitView>) =>
    setState((now) => ({ origin, view: { ...now.view, ...patch } }));

  // 지도에 맞춘 대상 — 같은 것을 다시 누르면 처음 자리로.
  const focused = useRef<string | null>(null);
  const drawn = useRef<ChartVisitBarInput | null>(null);
  // (포인터를 따라 기운 각도는 자리가 아니다 — 넣으면 옮길 때마다 자리에 쌓인다.)
  const kitInput = (own: ChartVisitBarInput): ChartVisitInput => [
    resolveChartRoleDefaults(
      { ...own.props, visit: { ...own.props.visit, tilt: undefined } },
      own.rows,
    ),
    own.rows,
    own.size,
    own.metrics,
  ];

  const flight = useRef(0);
  const land = () => cancelAnimationFrame(flight.current);
  // (원천 · 종류가 바뀌어도 멈춘다 — 옛 자리로 가던 카메라가 새 그림을 끌고 가지 않게.)
  useEffect(() => () => cancelAnimationFrame(flight.current), [origin]);
  /** 카메라를 옮긴다 (`null` = 처음 자리) — 동작 줄이기에서는 바로. */
  const fly = (to: ChartCamera | null) => {
    land();
    const own = drawn.current;
    const kit = own && kitOf(own.props);
    if (!own || !kit?.home) return;
    const home = kit.home(...kitInput(own));
    const end = to && !near(to, home) ? to : null;
    if (!end) focused.current = null;
    const start = view.camera ?? home;
    const goal = end ?? home;
    if (still() || near(start, goal)) return set({ camera: end ?? undefined });
    const begun = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - begun) / FLY_MS));
      const e = 1 - (1 - t) ** 3;
      const mix = (a: number, b: number) => a + (b - a) * e;
      if (t < 1) flight.current = requestAnimationFrame(step);
      set({
        camera:
          t < 1
            ? {
                zoom: start.zoom * (goal.zoom / start.zoom) ** e,
                longitude: mix(start.longitude, goal.longitude),
                latitude: mix(start.latitude, goal.latitude),
              }
            : (end ?? undefined),
      });
    };
    flight.current = requestAnimationFrame(step);
  };
  const focus = (id: string) => {
    const own = drawn.current;
    const to = own && kitOf(own.props)?.focus?.(id, ...kitInput(own));
    if (!to) return;
    fly(to);
    focused.current = id;
  };
  const back = () => {
    if (mode === "map" ? !view.camera : mode !== "turn" || !view.turn)
      return false;
    if (mode === "map") fly(null);
    else set({ turn: undefined });
    return true;
  };

  const press =
    (mode === "map" || mode === "tree") &&
    (selectionMode ?? "none") === "none" &&
    !onAction &&
    tooltipPin !== true;
  const enter = (key: string) => {
    const own = drawn.current;
    const target = own?.scene.targets?.find((t) => t.selectKey === key);
    if (!own || !target) return;
    if (mode === "map") {
      if (focused.current === target.id && view.camera) fly(null);
      else focus(target.id);
      return;
    }
    const all = kitOf(own.props)?.branches?.(...kitInput(own)) ?? [];
    set({
      closed: all
        .filter((b) => (b.key === target.key ? !b.closed : b.closed))
        .map((b) => b.key),
    });
  };

  // 포인터에 따른 기울기 — host 의 가리키기를 읽을 뿐 새 입력을 붙이지 않는다.
  const tilts = given.chartType === "choropleth" && given.pointerTilt === true;
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const lean = useRef({ x: 0, y: 0, frame: 0, now: { x: 0, y: 0 } });
  useEffect(() => {
    const own = lean.current;
    return () => cancelAnimationFrame(own.frame);
  }, []);
  const track = (at: { x: number; y: number } | null) => {
    const own = lean.current;
    if (still()) return;
    own.x = at?.x ?? 0;
    own.y = at?.y ?? 0;
    if (own.frame) return;
    const step = () => {
      const { now } = own;
      const gone = Math.hypot(own.x - now.x, own.y - now.y) < 0.004;
      own.now = gone
        ? { x: own.x, y: own.y }
        : {
            x: now.x + (own.x - now.x) * 0.16,
            y: now.y + (own.y - now.y) * 0.16,
          };
      own.frame = gone ? 0 : requestAnimationFrame(step);
      setTilt(own.now);
    };
    own.frame = requestAnimationFrame(step);
  };

  const shown = useMemo<ChartVisitView>(
    () => ({
      ...view,
      ...(press ? { press } : {}),
      ...(tilt.x || tilt.y
        ? {
            tilt: {
              longitude: tilt.x * TILT.longitude,
              latitude: tilt.y * TILT.latitude,
            },
          }
        : {}),
    }),
    [view, press, tilt],
  );
  return (
    <View
      {...input}
      {...(press ? { onAction: enter } : {})}
      source={{
        refind,
        ...(given.markerPulse && input.isAnimationActive !== false
          ? { look: <style>{PULSE}</style> }
          : {}),
        visit: {
          view: shown,
          back,
          ...(tilts ? { track } : {}),
          ...(mode === "turn" ? { touch: "pan-y" } : {}),
          bar: (own) =>
            mode ? (
              <VisitBar
                key="visit"
                own={own}
                kitInput={kitInput(own)}
                onDrawn={(now) => {
                  drawn.current = now;
                }}
                {...{
                  mode,
                  view,
                  fly,
                  focus,
                  back,
                  land,
                  panning,
                  setPanning,
                }}
                // (손으로 옮기면 날아가던 카메라는 그 자리에서 멈춘다.)
                set={(patch) => {
                  land();
                  set(patch);
                }}
              />
            ) : null,
        },
      }}
    />
  );
}

interface VisitBarProps {
  own: ChartVisitBarInput;
  kitInput: ChartVisitInput;
  onDrawn: (own: ChartVisitBarInput) => void;
  mode: NonNullable<ReturnType<typeof chartVisitMode>>;
  view: ChartVisitView;
  set: (patch: Partial<ChartVisitView>) => void;
  fly: (to: ChartCamera | null) => void;
  focus: (id: string) => void;
  back: () => boolean;
  land: () => void;
  panning: boolean;
  setPanning: (on: boolean) => void;
}

function VisitBar({
  own,
  kitInput,
  onDrawn,
  mode,
  view,
  set,
  fly,
  focus,
  back,
  land,
  panning,
  setPanning,
}: VisitBarProps) {
  const strings = useLocalizedStringFormatter(TEXT, "@composition/chart-visit");
  const say: Say = (key) => strings.format(key);
  const { props, metrics, scene, surface, pointOf } = own;
  const kit = kitOf(props);
  useLayoutEffect(() => onDrawn(own));

  /** 누른 때의 자리와, 잡은 노드. */
  const from = useRef<{
    input: ChartVisitInput;
    view: ChartVisitView;
    node?: { key: string; x: number; y: number };
  } | null>(null);
  const nodeUnder = (at: { x: number; y: number }) => {
    let found: { key: string; x: number; y: number } | null = null;
    let best = Infinity;
    for (const t of scene.targets ?? []) {
      if (!t.id.startsWith("node-") || t.key === undefined) continue;
      const gap = Math.hypot(t.x - at.x, t.y - at.y);
      if (gap <= Math.max(t.dotR ?? 0, 5) + 3 && gap <= best) {
        best = gap;
        found = { key: t.key, x: t.x, y: t.y };
      }
    }
    return found;
  };
  const input: ChartVisitDrag = {
    wheel: mode === "map",
    grips: mode !== "turn",
    at: (clientX, clientY) => {
      if (!surface) return null;
      const p = pointOf(surface, clientX, clientY);
      const { x, y, w, h } = scene.plot;
      return p.x < x || p.x > x + w || p.y < y || p.y > y + h ? null : p;
    },
    owns: (at) =>
      mode === "map"
        ? panning
        : mode === "nodes"
          ? nodeUnder(at) !== null
          : mode === "turn",
    zoom: (factor, at) => {
      const to = kit?.zoom?.(factor, at, ...kitInput);
      const home = kit?.home?.(...kitInput);
      if (to && home) set({ camera: near(to, home) ? undefined : to });
    },
    begin: (at) => {
      land();
      const node = mode === "nodes" ? nodeUnder(at) : null;
      from.current = { input: kitInput, view, ...(node ? { node } : {}) };
    },
    drag: (dx, dy) => {
      const start = from.current;
      if (!start) return;
      if (start.node && kit?.nodeAt)
        set({
          nodes: {
            ...start.view.nodes,
            [start.node.key]: kit.nodeAt(
              start.node.x + dx,
              start.node.y + dy,
              ...start.input,
            ),
          },
        });
      else if (mode === "map" && kit?.pan)
        set({ camera: kit.pan(dx, dy, ...start.input) });
      else if (mode === "turn" && kit?.turn)
        set({ turn: kit.turn(dx, dy, ...start.input) });
    },
    end: (cancelled) => {
      const start = from.current?.view;
      from.current = null;
      if (cancelled && start)
        set({ camera: start.camera, turn: start.turn, nodes: start.nodes });
    },
  };
  const latest = useRef(input);
  const escape = useRef({ reset: back });
  useLayoutEffect(() => {
    latest.current = input;
    escape.current.reset = back;
  });
  const drags = mode !== "tree";
  useEffect(
    () => (surface && drags ? attachChartVisit(surface, latest) : undefined),
    [surface, drags],
  );
  const bar = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      bar.current ? attachChartRangeEscape(bar.current, escape) : undefined,
    [],
  );

  const boxes = useMemo(
    () => chartVisitToolBoxes(props, metrics),
    [props, metrics],
  );
  const zoomBy = (factor: number) => {
    const to = kit?.zoom?.(factor, undefined, ...kitInput);
    if (to) fly(to);
  };
  const turnBy = (longitude: number, latitude: number) => {
    const now = kit?.turn?.(0, 0, ...kitInput);
    if (!now) return;
    set({
      turn: {
        longitude:
          ((((now.longitude + longitude + 180) % 360) + 360) % 360) - 180,
        latitude: Math.max(-90, Math.min(90, now.latitude + latitude)),
      },
    });
  };
  const atHome =
    mode === "map"
      ? !view.camera
      : mode === "turn"
        ? !view.turn
        : Object.keys(view.nodes ?? {}).length === 0;

  const tool = (box: ChartRangeToolBox): ReactNode => {
    const { tool: name } = box;
    const plain = (label: string, onPress: () => void, off = false) => (
      <Button
        key={name}
        data-chart-visit-tool={name}
        aria-label={label}
        isDisabled={off}
        onPress={onPress}
        style={(state) => toolStyle(box, state)}
      >
        {box.text}
      </Button>
    );
    switch (name) {
      case "home":
        return (
          <ToggleButton
            key={name}
            data-chart-visit-tool={name}
            aria-label={say(mode === "map" ? "home" : "reset")}
            isSelected={atHome}
            onChange={() =>
              mode === "map"
                ? fly(null)
                : set({ turn: undefined, nodes: undefined })
            }
            style={(state) => toolStyle(box, state)}
          >
            {box.text}
          </ToggleButton>
        );
      case "pan":
        return (
          <ToggleButton
            key={name}
            data-chart-visit-tool={name}
            aria-label={say("pan")}
            isSelected={panning}
            onChange={setPanning}
            style={(state) => toolStyle(box, state)}
          >
            {box.text}
          </ToggleButton>
        );
      case "in":
        return plain(say("in"), () => zoomBy(1.6));
      case "out":
        return plain(say("out"), () => zoomBy(1 / 1.6), !view.camera);
      case "west":
        return plain(say("west"), () => turnBy(-30, 0));
      case "east":
        return plain(say("east"), () => turnBy(30, 0));
      case "north":
        return plain(say("north"), () => turnBy(0, 15));
      case "south":
        return plain(say("south"), () => turnBy(0, -15));
      case "move":
        return (
          <NodeMover
            key={name}
            {...{ box, say, kitInput, view, set, metrics }}
          />
        );
      default:
        return (
          <MenuTrigger key={name}>
            <Button
              data-chart-visit-tool={name}
              aria-label={say(mode === "map" ? "regions" : "branches")}
              onPressStart={holdFocus}
              style={(state) => toolStyle(box, state)}
            >
              <svg
                aria-hidden="true"
                width={12}
                height={12}
                style={{ display: "block", margin: "auto" }}
              >
                <path
                  d={chartMenuGlyph(6, 6)}
                  fill="none"
                  stroke="currentColor"
                />
              </svg>
            </Button>
            <Popover
              placement="bottom start"
              style={{ maxHeight: "50vh", overflow: "auto" }}
            >
              {mode === "map" ? (
                <RegionMenu own={own} label={say("regions")} onPick={focus} />
              ) : (
                <BranchMenu
                  kitInput={kitInput}
                  label={say("branches")}
                  onChange={(closed) => set({ closed })}
                />
              )}
            </Popover>
          </MenuTrigger>
        );
    }
  };
  return (
    <div ref={bar} data-chart-visit={mode} style={{ display: "contents" }}>
      <Toolbar
        aria-label={say(mode)}
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 0,
          height: 0,
          fontSize: metrics.fontSize,
          zIndex: 4,
        }}
      >
        {boxes.map(tool)}
      </Toolbar>
    </div>
  );
}

/** 값이 있는 지역 · 표식의 목록 — 지금 화면 밖의 것도 있다. */
function RegionMenu({
  own,
  label,
  onPick,
}: {
  own: ChartVisitBarInput;
  label: string;
  onPick: (id: string) => void;
}) {
  const { props, rows, size, metrics } = own;
  // (메뉴가 열려 있는 동안의 목록이다.)
  const [places] = useState(() => {
    const all: ChartScene = computeChartScene(
      { ...props, interactive: true, everyTarget: true, visit: undefined },
      rows,
      size,
      metrics,
    );
    return (all.targets ?? [])
      .filter((t) => t.rows.length > 0)
      .map(({ id, title }) => ({ id, title }));
  });
  return (
    <Menu aria-label={label} onAction={(key) => onPick(String(key))}>
      {places.map(({ id, title }) => (
        <MenuItem key={id} id={id} textValue={title}>
          {title}
        </MenuItem>
      ))}
    </Menu>
  );
}

/** 가지 목록 — 표시한 것이 펼친 가지다. */
function BranchMenu({
  kitInput,
  label,
  onChange,
}: {
  kitInput: ChartVisitInput;
  label: string;
  onChange: (closed: string[]) => void;
}) {
  const branches = kitOf(kitInput[0])?.branches?.(...kitInput) ?? [];
  return (
    <Menu
      aria-label={label}
      selectionMode="multiple"
      selectedKeys={branches.filter((b) => !b.closed).map((b) => b.key)}
      onSelectionChange={(open) =>
        onChange(
          branches
            .filter((b) => open !== "all" && !open.has(b.key))
            .map((b) => b.key),
        )
      }
    >
      {branches.map(({ key, label: name }) => (
        <MenuItem key={key} id={key} textValue={name}>
          {name}
        </MenuItem>
      ))}
    </Menu>
  );
}

const ARROWS = [
  ["left", "ArrowLeft", -1, 0, "←"],
  ["up", "ArrowUp", 0, -1, "↑"],
  ["down", "ArrowDown", 0, 1, "↓"],
  ["right", "ArrowRight", 1, 0, "→"],
] as const;
/** 한 번에 옮기는 거리 — 그림 영역의 비율. */
const NUDGE = 0.03;

/** 노드 이동 대화상자 — 노드를 고르고 방향 버튼 (또는 그 위의 방향키) 으로 옮긴다. 취소하면 열기 전 자리로. */
function NodeMover({
  box,
  say,
  kitInput,
  view,
  set,
  metrics,
}: Pick<VisitBarProps, "kitInput" | "view" | "set"> & {
  box: ChartRangeToolBox;
  say: Say;
  metrics: ChartVisitBarInput["metrics"];
}) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const before = useRef<ChartVisitView["nodes"]>(undefined);
  const nodes = open ? (kitOf(kitInput[0])?.nodes?.(...kitInput) ?? []) : [];
  const node = nodes.find((n) => n.key === picked) ?? nodes[0];
  const nudge = (dx: number, dy: number) => {
    if (!node) return;
    const by = (v: number, d: number) =>
      Math.min(1, Math.max(0, v + d * NUDGE));
    set({
      nodes: {
        ...view.nodes,
        [node.key]: [by(node.at[0], dx), by(node.at[1], dy)],
      },
    });
  };
  const close = (keep: boolean) => {
    if (!keep) set({ nodes: before.current });
    setOpen(false);
  };
  const plain = (state: {
    isHovered: boolean;
    isFocusVisible: boolean;
    isDisabled: boolean;
  }): CSSProperties => ({
    ...toolStyle({ ...box, x: 0, y: 0, w: 28, h: 28 }, state),
    position: "static",
    width: "auto",
    minWidth: 28,
    paddingInline: 8,
  });
  return (
    <>
      <Button
        ref={button}
        data-chart-visit-tool="move"
        aria-label={say("move")}
        onPress={(event) => {
          holdFocus(event);
          before.current = view.nodes;
          setOpen(true);
        }}
        style={(state) => toolStyle(box, state)}
      >
        {box.text}
      </Button>
      <Popover
        isOpen={open}
        onOpenChange={(next) => {
          if (!next) close(false);
        }}
        triggerRef={button}
        placement="bottom start"
      >
        <Dialog
          data-chart-node-mover=""
          ref={(el) => {
            // Popover 는 포털에 있다 — 차트의 색 변수를 그대로 옮긴다.
            if (!el || !button.current) return;
            const style = getComputedStyle(button.current);
            for (const name of style)
              if (name.startsWith("--chart-"))
                el.style.setProperty(name, style.getPropertyValue(name));
          }}
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            width: 220,
            maxWidth: "calc(100vw - 48px)",
            padding: 12,
            boxSizing: "border-box",
            fontSize: metrics.fontSize,
          }}
        >
          <Heading
            slot="title"
            style={{ margin: 0, fontSize: "inherit", fontWeight: 600 }}
          >
            {say("move")}
          </Heading>
          <ListBox
            aria-label={say("node")}
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={node ? [node.key] : []}
            onSelectionChange={(keys) => {
              if (keys !== "all") setPicked(String([...keys][0]));
            }}
            style={{ maxHeight: 144, overflow: "auto" }}
          >
            {nodes.map((n) => (
              <ListBoxItem key={n.key} id={n.key} textValue={n.label}>
                {n.label}
              </ListBoxItem>
            ))}
          </ListBox>
          <span style={{ color: "var(--chart-text)" }}>{say("keys")}</span>
          <div style={{ display: "flex", gap: 4 }}>
            {ARROWS.map(([name, , dx, dy, glyph]) => (
              <Button
                key={name}
                data-chart-node-nudge={name}
                aria-label={say(name)}
                onPress={() => nudge(dx, dy)}
                onKeyDown={(event) => {
                  const own = ARROWS.find((a) => a[1] === event.key);
                  if (!own) return event.continuePropagation();
                  event.preventDefault();
                  nudge(own[2], own[3]);
                }}
                style={plain}
              >
                {glyph}
              </Button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 4, justifyContent: "end" }}>
            <Button onPress={() => close(false)} style={plain}>
              {say("cancel")}
            </Button>
            <Button
              data-chart-node-apply=""
              onPress={() => close(true)}
              style={plain}
            >
              {say("apply")}
            </Button>
          </div>
        </Dialog>
      </Popover>
    </>
  );
}
