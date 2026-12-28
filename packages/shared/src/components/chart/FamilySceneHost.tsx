/**
 * ADR-306 — family 종류의 DOM host (breakdown §5.3). scatter 와 같은 틀이다: Recharts `ScatterChart`
 * 가 container · 크기 · `aria` 표면을 주고, 숨긴 숫자 축 2 의 domain 을 px 그대로 두어 `Customized`
 * 안에서 scene 의 `marks` · `axes` · `legend` 를 좌표 그대로 그린다 (`renderChartScene` — Skia
 * `chart_scene` 과 같은 순서). Recharts 기본 Funnel · Treemap · Sankey 는 쓰지 않는다 (ADR 대안 A).
 *
 * hover · 키보드는 scene 의 `targets` (breakdown §5.2) — 포인터는 rect 안 또는 가장 가까운 점,
 * 화살표 키는 배열 순서. 진입 animation 은 Recharts 대상이 아니라 한 번의 opacity 전환이고
 * `prefers-reduced-motion` 에서 끈다.
 */
import {
  CHART_GUIDE_BAR_OPACITY,
  applySceneSelection,
  chartPaintSelection,
  computeChartScene,
  withoutChartHighlight,
  resolveChartAnimation,
  chartBandTargetIndex,
  chartGroupFocusOn,
  CHART_CELL_GROW_TYPES,
  CHART_EMPHASIS,
  chartEmphasisOn,
  CHART_GUIDE_TYPES,
  chartPillCenter,
  chartBrushMode,
  chartSpotlightClip,
  chartAxisBadgeOf,
  chartHoverGuide,
  chartHoverPointOf,
  chartSpotlightOn,
  chartSyncGroup,
  chartTooltipOnTop,
  chartValueFormatter,
  isFamilyChartType,
  plotLine,
  chartRangeToolsOn,
  chartRowsRange,
  rowCategoryLabel,
  resolveNumberPresentation,
  type ChartMetrics,
  type ChartProps,
  type ChartRow,
  type ChartScene,
  type ChartSize,
  type ChartTarget,
  withChartPropMetrics,
} from "@composition/rendering";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Customized, ScatterChart, XAxis, YAxis } from "recharts";
import { rememberChartTargets } from "./drawnTargets";
import {
  ChartActivePoints,
  chartActivePointLook,
  ChartLegendEcho,
  type ChartMarkEmphasis,
  type ChartSceneSpotlight,
  ChartFocusStyle,
  markColorKey,
  renderChartScene,
  renderMark,
  type ChartInkOf,
} from "./svgDecorations";
import {
  ChartBrightenFilter,
  CHART_MARK_LINE,
  chartRadarGuide,
  CHART_MARK_LINE_DASH,
  chartGuideDash,
  useChartBrush,
  chartRangeIndexes,
  chartPointerPosition,
  chartScenePoint,
  type BrushRange,
  type ChartReports,
  useChartZoom,
} from "./chartInteraction";
import { chartInkKey, useChartInks } from "./useChartInks";
import { startChartCount } from "./chartCount";
import { useRowTween } from "./useRowTween";
import {
  ChartSpotlightGuide,
  ChartSpotlightLines,
  ChartSpotlightPill,
  ChartPointBlurFilter,
  ChartShapeFocus,
  ChartCellGrow,
  useChartHoverParts,
} from "./chartHoverLazy";
import { ChartHoverTooltip, ChartPinButton } from "./chartDetailLazy";
import {
  ChartLegendToggles,
  hitStyle,
  noteToggle,
  type ChartLegendToggle,
} from "./legendToggles";
import {
  ChartBand,
  ChartLinked,
  ChartRangeControls,
  chartInkSpots,
  CHART_EXPORT_KIT,
} from "./chartRangeLazy";
import type { ChartSourceView } from "./source/chartSource";
import { chartClearSelection, chartPress } from "./chartSelection";
import type { ChartSyncScope } from "./chartSync";
import { chartWindowResetKey, useChartWindow } from "./chartWindow";
import type { RenderChartWindowTrack } from "./windowTrack";
import {
  chartOptionName,
  chartPartPoint,
  useChartInCell,
  useChartTargets,
  type ChartTargetSelection,
} from "./chartTargets";

const useNoPointing = (): null => null;
const NO_TARGETS: readonly ChartTarget[] = [];

/** family 그림 층 — `Customized` 에 element 로 넘겨 다시 그려도 같은 `<g>` 가 남는다 (진입 fade · 세기가 이어진다). */
function FamilySceneLayer({
  attach,
  chartType,
  scene,
  inkOf,
  active,
  guide,
  spotlight,
  grouped,
  emphasis,
}: {
  emphasis: ChartMarkEmphasis;
  /** 가리킨 항목의 무리만 남긴다 (`chartGroupFocusOn`). */
  grouped: boolean;
  attach: (node: SVGGElement | null) => void;
  chartType: string;
  scene: ChartScene;
  inkOf: ChartInkOf;
  /** 가리킴 강조 (`hoverStyle: spotlight` — 레이어를 얹은 직교 차트). 없으면 지금 표시. */
  spotlight?: ChartSceneSpotlight;
  /** 가리킨 대상 (target id) — 차트 hover 흐리기 (`Mark.focus`, sankey · chord) · 강조 (`Mark.brighten`). */
  active: string | null;
  /**
   * 가리킨 막대의 배경 막대 (`ChartTarget.guideBar` — reaviz `GuideBar`, 3단계 D3c). 그림 층 앞 형제로 — 그림 위에
   * 두면 막대를 덮어 흐리게 한다. 층의 자식은 scene mark 와 1:1 그대로 (G3 host 대조).
   */
  guide: ChartTarget["guideBar"] | null;
}) {
  // 흐리기 규칙 · 밝기 filter 는 그림 층 밖 형제 — 층의 자식은 scene mark 와 1:1 (G3 host 대조).
  const focusable = useMemo(
    () =>
      emphasis.on ||
      scene.marks.some((m) => m.kind !== "line" && m.focus !== undefined),
    [scene, emphasis.on],
  );
  // 가리킬 대상이 없으면 (툴팁 · 범위 선택 · 동기화 모두 끔) 강조도 없다 — filter 정의도 내지 않는다.
  const brightenable = useMemo(
    () =>
      !emphasis.on &&
      (scene.targets?.length ?? 0) > 0 &&
      scene.marks.some((m) => m.kind !== "text" && m.brighten),
    [scene, emphasis.on],
  );
  const filterId = `chart-hot-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <>
      {guide ? (
        <g data-chart-guide-bar="">
          {/* 시리즈 막대의 배경 막대 (`RechartsChart` `guideBarShape`) 와 같은 칠 — 격자 색 0.15 (radial column 은
              대상이 준 0.2 — reaviz `RadialGuideBar`). */}
          <path
            d={guide.d}
            fill="var(--chart-grid, currentColor)"
            fillOpacity={guide.opacity ?? CHART_GUIDE_BAR_OPACITY}
          />
        </g>
      ) : null}
      <g
        ref={attach}
        data-chart-family={chartType}
        data-chart-mark-count={scene.marks.length}
      >
        {renderChartScene(
          scene,
          inkOf,
          active,
          brightenable ? filterId : undefined,
          spotlight,
          grouped,
          emphasis,
        )}
      </g>
      {focusable ? <ChartFocusStyle /> : null}
      {spotlight?.pointBlur ? (
        // 가리킴 강조 — 산점도의 나머지 점을 흐리는 filter (시리즈 host 와 같은 것).
        <defs data-chart-point-blur="">
          <ChartPointBlurFilter
            id={spotlight.pointBlur}
            blur={spotlight.values.pointBlur}
            region={{
              x: 0,
              y: 0,
              w: scene.size.width,
              h: scene.size.height,
            }}
          />
        </defs>
      ) : null}
      {brightenable ? (
        <defs data-chart-brighten="">
          <ChartBrightenFilter
            id={filterId}
            region={{
              x: 0,
              y: 0,
              w: scene.size.width,
              h: scene.size.height,
            }}
          />
        </defs>
      ) : null}
    </>
  );
}

export function FamilySceneHost({
  props: given,
  rows,
  size,
  metrics,
  label,
  familyEpoch,
  reducedMotion,
  selectedKeys,
  hiddenSeries,
  selection: picking,
  legendToggle,
  renderWindowTrack,
  syncScope,
  reports,
  source,
}: {
  props: ChartProps;
  rows: readonly ChartRow[];
  size: ChartSize;
  metrics: ChartMetrics;
  label: string;
  /** 로드 · 실패마다 오르는 값 — scene memo 의 키 (메모리 `feedback-memo-key-needs-async-readiness`). */
  familyEpoch: number;
  reducedMotion: boolean;
  /**
   * ADR-327 Phase 2-e — 지금 고른 표식 key (실행 값). scene 은 선택 없이 한 번 풀고 칠만 다시 한다 (HC3) — 강조는 선택이
   * 비었는지만 본다 (칠 규칙 3, Canvas 의 `computeChartScene` 과 같은 그림).
   */
  selectedKeys?: readonly string[];
  /** ADR-327 Phase 3 — 선택 · 실행 (`SeriesRechartsChart` 와 같다 — 사용자 결정 4). */
  selection?: ChartTargetSelection;
  /**
   * ADR-327 Phase 4 — 지금 숨긴 범례 항목 (실행 값 — 범례 토글 · 규칙). 없으면 `props.defaultHiddenSeries` (Canvas 와 같다).
   * 숨김은 scene 을 다시 푼다 (드문 조작 — 시리즈 경로와 같다).
   */
  hiddenSeries?: readonly string[];
  /** ADR-327 Phase 4 — 범례 토글 (`SeriesRechartsChart` 와 같다). */
  legendToggle?: ChartLegendToggle;
  /**
   * ADR-328 Phase 3 — 창 Slider (`Chart.tsx` 가 initial 번들에서 넘긴다 — `SeriesRechartsChart` 와 같다). 레이어가 있는
   * 직교 Chart 가 창 모드에서 범주가 넘칠 때 scene 의 `windowTrack` 자리에 그린다.
   */
  renderWindowTrack?: RenderChartWindowTrack;
  /** ADR-352 Phase 3 — 동기화 묶음의 범위 · 원천 (`Chart` 의 `syncScope`). */
  syncScope?: ChartSyncScope;
  reports?: ChartReports;
  /** ADR-352 Phase 4 — 앞에서 고른 판본의 행이다 (실시간). */
  source?: ChartSourceView;
}) {
  // 같은 내용의 행 재전송은 같은 scene (직렬화 키 — `rowsKey` 선례).
  const ownKey = source?.rowsKey;
  const rowsKey = useMemo(() => ownKey ?? JSON.stringify(rows), [ownKey, rows]);
  // ADR-352 Phase 5 — 들어간 가지는 그림의 입력이다 (숨김 · 구간과 같은 뷰 상태).
  const drill = source?.drill?.view;
  // ADR-352 Phase 6 — 방문자가 옮긴 자리도 같다.
  const visit = source?.visit?.view;
  const props = useMemo(
    () =>
      drill || visit
        ? {
            ...given,
            drill,
            visit,
            // (누르면 옮기는 그림의 key 는 고른 값이 아니라 누른 표식이다 — 값이 같은 두 행이 한 표식이 되지 않게.)
            ...(visit?.press
              ? { idKey: undefined, dataKeys: rows.map((_, i) => `row-${i}`) }
              : {}),
          }
        : given,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rowsKey: 같은 내용의 행 재전송은 같은 장면 (key 는 행 수만 읽는다)
    [given, drill, visit, rowsKey],
  );
  const viewKey = source?.viewKey ?? rowsKey;
  // ADR-306 Phase 6 — candlestick 의 범위 선택 확대 (고른 봉의 행만 — 뷰 상태, 데이터가 바뀌면 풀린다).
  // ADR-328 Phase 3 — 레이어가 있는 직교 종류 (bar · line · area · scatter): 창 · 선택 칠 · 범위 선택이 시리즈 host 의
  //   규칙을 따른다 (창 상태는 같은 hook, 칠은 scene 의 격자 칠 — base 표식은 표식 key 를 싣지 않는다).
  const cartesian = !isFamilyChartType(props.chartType);
  const resetKey = chartWindowResetKey(props, viewKey);
  const { windowStart, windowEnd, setWindow } = useChartWindow(
    resetKey,
    cartesian ? source?.window : undefined,
  );
  const zoom = useChartZoom(
    rows,
    rowsKey,
    cartesian ? resetKey : viewKey,
    props,
    source?.large?.axis,
  );
  const { zoomKey, rowIndexOf: toRow } = zoom;
  const [surfaceEl, setSurfaceEl] = useState<HTMLElement | null>(null);
  const inCell = useChartInCell(surfaceEl);
  const motion = resolveChartAnimation(props);
  // ADR-352 Phase 2 — gauge 는 값이 바뀌면 이전 값에서 새 값으로 이어 돈다.
  const viewRows = useRowTween(
    zoom.viewRows,
    rowsKey,
    (props.chartType === "gauge" || props.chartType === "sparkline") &&
      motion.isAnimationActive &&
      !reducedMotion,
    motion.animationDuration,
    props.chartType === "sparkline",
  );
  // (ADR-327 Decision 4 — the source's row keys follow the rows a zoom keeps: they are parallel.)
  const viewProps = useMemo(() => {
    if (viewRows === rows || !props.dataKeys) return props;
    const keys = props.dataKeys;
    return { ...props, dataKeys: viewRows.map((_, i) => keys[toRow(i)]!) };
  }, [props, rows, viewRows, toRow]);
  const selection = useMemo(
    () => chartPaintSelection(props, selectedKeys),
    [props, selectedKeys],
  );
  // (강조가 있는 Chart 만 — 선택이 비었다 ↔ 생겼다 바뀔 때 강조를 끄고 다시 푼다. 강조가 없으면 선택은 칠만.)
  const dropHighlight =
    !cartesian && selection !== null && viewProps.highlight !== undefined;
  const hiddenKey = JSON.stringify(hiddenSeries ?? null);
  const pickedKey = cartesian ? JSON.stringify(selectedKeys ?? null) : "null";
  const large = source?.large;
  const view = {
    windowStart,
    ...(cartesian && windowEnd !== undefined ? { windowEnd } : {}),
    windowControl: true,
    ...(pickedKey !== "null"
      ? { selectedKeys: JSON.parse(pickedKey) as string[] }
      : {}),
    ...(hiddenKey !== "null"
      ? { hiddenSeries: JSON.parse(hiddenKey) as string[] }
      : {}),
  };
  const drawn = useMemo(
    () =>
      (large?.scene ?? computeChartScene)(
        dropHighlight ? withoutChartHighlight(viewProps) : viewProps,
        viewRows,
        size,
        metrics,
        view,
        zoom.range,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      large,
      viewProps,
      rowsKey,
      props.chartType === "gauge" || props.chartType === "sparkline"
        ? viewRows
        : null,
      zoomKey,
      size,
      metrics,
      familyEpoch,
      dropHighlight,
      hiddenKey,
      cartesian,
      windowStart,
      windowEnd,
      pickedKey,
    ],
  );
  const scene = useMemo(
    () => (cartesian ? drawn : applySceneSelection(drawn, selection)),
    [cartesian, drawn, selection],
  );
  // (대량 파일: 줄인 그림의 대상은 원행이 아니다 — 가리킴은 `large` 가 원행에서 찾는다.)
  const targets = (large ? null : scene.targets) ?? NO_TARGETS;
  const { rowIndexOf } = zoom;
  // (ADR-327 Decision 5 — the drawn targets for `!item` — a computed mark's item. A scene that
  //  drew nothing (수리 검증 2 — every row unplaceable) drew no target.)
  useEffect(() => {
    // (대량 파일은 모든 원행이 고를 수 있는 표식이다 — `rememberChartShown` 의 `whole`.)
    if (!large)
      rememberChartTargets(rows, drawn.empty ? [] : drawn.targets, viewRows);
  }, [rows, viewRows, drawn, large]);
  // 범위 선택 · 동기화는 범주 이름이 있는 target (봉 · 직교 종류의 범주 띠) 에서 — 읽는 종류는 `chartBrushMode` ·
  //   `chartSyncGroup`. 직교 종류는 점 레이어의 대상 (이름 없음) 을 빼고 본다.
  const named = useMemo(
    () =>
      cartesian || props.chartType === "candlestick"
        ? targets.filter((t) => t.key !== undefined)
        : targets,
    [cartesian, props.chartType, targets],
  );
  const keyed = named.length > 0 && named.every((t) => t.key !== undefined);
  const horizontal = cartesian && props.orientation === "horizontal";
  const centers = keyed ? named.map((t) => (horizontal ? t.y : t.x)) : [];
  const first = named[0]?.rect;
  const last = named[named.length - 1]?.rect;
  const band = cartesian
    ? scene.plot
    : keyed && first && last
      ? {
          x: first.x,
          y: first.y,
          w: last.x + last.w - first.x,
          h: first.h,
        }
      : scene.plot;
  const brushMode = keyed ? chartBrushMode(props) : null;
  // 봉을 합쳤으면 (표시 예산) 봉 이름이 행 이름과 1 : 1 이 아니라 확대 (행 걸러내기) 를 할 수 없다. 직교 종류는 띠의 행이
  //   모두 그 띠의 범주일 때 (구간 집계 · 「기타」 가 아닐 때).
  const overview = keyed && zoom.role === "overview";
  const canZoom =
    (brushMode === "zoom" || overview) &&
    (cartesian
      ? named.every((t) =>
          t.rows.every(
            (r) =>
              viewRows[r] !== undefined &&
              rowCategoryLabel(viewRows[r]!, props) === t.key,
          ),
        )
      : named.length === viewRows.length);
  const brush = useChartBrush({
    enabled: (brushMode !== null || overview) && !zoom.panning,
    taken: () => zoom.taken.current,
    centers,
    plot: band,
    horizontal,
    keep: !canZoom,
    onCommit: (range) => {
      if (canZoom && range) zoomToTargets(range);
    },
  });
  // 정한 구간의 행 → 값 (행 번호는 지금 보는 행의 것이다).
  const zoomToTargets = (range: BrushRange) => {
    const own = named
      .slice(range.from, range.to + 1)
      .flatMap((t) => t.rows.map(rowIndexOf));
    if (zoom.axis) zoom.set(chartRowsRange(zoom.axis, own));
  };
  // 개요 — 전체를 그린 채 구간을 음영과 손잡이로.
  const overviewRange = overview
    ? chartRangeIndexes(
        zoom,
        named.map((t) => t.rows),
      )
    : null;
  const bandRange = brush.range ?? overviewRange;
  // 가리킨 대상 (ADR-327 Phase 2 — 두 host 공용). Shift + 화살표 · Enter · Esc 는 범위 선택이 먼저 (확대 중 Esc 는
  //   전체 보기 — ADR-306 Phase 6).
  // ADR-352 Phase 7 — 칸 폭을 고정한 heatmap: 보이는 열의 끝에서 ← · → 는 창을 한 열 옮겨 다음 칸이 보이게 한다 (행 이름은 제자리).
  //   (빈 칸이면 있던 칸을 계속 가리킨다 — 다시 누르면 한 열 더 간다.)
  const wantedCells = useRef<readonly number[]>([]);
  const cellOf = (target: ChartTarget | null | undefined) =>
    Number(target?.id.match(/^cell-(\d+)$/)?.[1]);
  const columns = cartesian ? undefined : scene.windowRange;
  const followCell = (event: KeyboardEvent<HTMLElement>) => {
    const step =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    const cell = cellOf(pointed.target);
    if (!columns || !step || Number.isNaN(cell)) return false;
    // (`end` 는 보이는 마지막 열의 다음이다.)
    const { start, end, n } = columns;
    if (step > 0 ? end >= n : start <= 0) return false;
    const more = targets.some((t) => {
      const at = cellOf(t);
      return (
        Math.floor(at / n) === Math.floor(cell / n) && (at - cell) * step > 0
      );
    });
    if (more) return false;
    event.preventDefault();
    wantedCells.current = [cell + step, cell];
    setWindow(start + step, end + step);
    return true;
  };
  const takesKey = (event: KeyboardEvent<HTMLElement>) => {
    if (brush.swallow(event) || followCell(event)) return true;
    if (event.key === "Escape" && zoom.zoomed && !brush.range) {
      event.preventDefault();
      event.stopPropagation();
      zoom.reset();
      return true;
    }
    if (event.key === "Escape" && source?.visit?.back()) {
      event.preventDefault();
      event.stopPropagation();
      return true;
    }
    if (!brushMode && !overview) return false;
    if (
      event.shiftKey ||
      ((event.key === "Enter" || event.key === "Escape") && brush.range)
    ) {
      brush.handlers.onKeyDown?.(event);
      return true;
    }
    return false;
  };
  const pointed = useChartTargets(
    targets,
    takesKey,
    false,
    false,
    large ? undefined : picking,
    () => brush.range !== null && brush.range !== undefined,
    !large && props.tooltipPin === true && props.showTooltip,
    source?.refind ??
      (columns
        ? (_held, _spot, options, now) => {
            const wanted = wantedCells.current;
            wantedCells.current = [];
            return wanted
              .map((cell) =>
                options.findIndex((o) => cellOf(now[o.target]) === cell),
              )
              .concat(-1)
              .find((at, i) => at >= 0 || i === wanted.length)!;
          }
        : undefined),
  );
  // ADR-352 Phase 4 — 대량 파일: 그린 것이 아니라 원행을 가리킨다. (대량인지는 mount 동안 바뀌지 않는다 — `Chart` 가 나눠
  //   그린다.)
  const useLarge = large?.usePointing ?? useNoPointing;
  const probed = useLarge({
    large: large!,
    props: viewProps,
    scene: drawn,
    range: zoom.range,
    radius: metrics.pointRadius,
    keys: takesKey,
    ...(picking ? { select: picking } : {}),
    ...(selectedKeys ? { selectedKeys } : {}),
    pinnable: props.tooltipPin === true && props.showTooltip,
    press: chartPress,
    clear: chartClearSelection,
    pointerOf: chartPointerPosition,
    nameOf: chartOptionName,
  });
  const field = probed?.field;
  const pointing = probed?.pointing ?? pointed;
  const detail = { props, rows: viewRows, targets: probed?.near ?? targets };
  const live = pointing.index;
  const target = pointing.target;
  const [syncedId, setSyncedId] = useState<string | null>(null);
  // 범위 선택 글자 — scene 의 값 글자와 같은 숫자 형식.
  const formatValue = useMemo(
    () => chartValueFormatter(resolveNumberPresentation(props).numberFormat),
    [props],
  );
  const active = keyed && live !== null ? (targets[live] ?? null) : null;
  // ADR-352 Phase 0R — 가리킨 범주의 활성점 (직교 선 · 면 — 시리즈 host 와 같은 층 · 같은 조건, scene 이 실은 자리).
  const sparkline = props.chartType === "sparkline";
  const grouped = chartGroupFocusOn(props);
  const hoverPoint = chartHoverPointOf(props, chartSpotlightOn(props));
  // 가리킴 강조를 켠 family 종류 (참조 전수 맞춤 2026-12-28) — 흐림 · 다시 긋는 표식 · 안내선 · 배지 · 활성점.
  const emphasized = chartEmphasisOn(props);
  useChartHoverParts(props);
  const hoverPoints =
    props.showTooltip && (hoverPoint !== "none" || emphasized) && target?.points
      ? target.points
      : null;
  // (대량 파일 — 고른 점은 줄인 그림에 없을 수 있어 위에 따로 그린다.)
  const activePoints = probed?.chosen.length
    ? [...(hoverPoints ?? []), ...probed.chosen]
    : hoverPoints;
  const pointMetrics = useMemo(
    () => withChartPropMetrics(metrics, props),
    [metrics, props],
  );
  // ADR-352 Phase 1-C — 가리킴 강조 (레이어를 얹은 직교 line · area · bar — 시리즈 host 와 같은 표시). 가리킨 범주 대상이
  //   있을 때만 흐리고, 가리킨 구간의 계열 선을 다시 긋는다 (`scene.hoverLines`).
  const spotlight =
    (cartesian || sparkline) && chartSpotlightOn(props)
      ? sparkline
        ? {
            ...pointMetrics.spotlight,
            line: pointMetrics.spotlight.restSpark,
            area: pointMetrics.spotlight.restSpark,
          }
        : pointMetrics.spotlight
      : null;
  const emphasis = useMemo(
    () => ({
      on: emphasized,
      grouped,
      rest: CHART_EMPHASIS[props.chartType],
      values: pointMetrics.spotlight,
      stacked: props.chartType === "skyline",
    }),
    [emphasized, grouped, props.chartType, pointMetrics],
  );
  /** 축에 배지를 띄울 대상 (`ChartTarget.pill` = 배지의 세로 가운데). */
  const pilled = emphasized && target?.pill !== undefined ? target : null;
  const bandTarget =
    target && chartBandTargetIndex(target.id) !== null ? target : null;
  const badge =
    pilled ??
    (cartesian &&
    props.showTooltip &&
    chartAxisBadgeOf(props, spotlight !== null).category &&
    !horizontal
      ? bandTarget
      : null);
  // 범주 배지: 칸에 쌓을 범주 이름 전부와 눈금 글자 줄의 가운데 (배지가 그 글자를 대신한다).
  const bandTitles = useMemo(
    () =>
      (scene.targets ?? []).flatMap((own) =>
        chartBandTargetIndex(own.id) === null && own.pill === undefined
          ? []
          : [own.axisLabel ?? own.title],
      ),
    [scene],
  );
  const pillCenter = useMemo(
    () => chartPillCenter(scene.axes, metrics.fontSize),
    [scene, metrics],
  );
  // 가리킴 강조의 안내선 (선 · 면 · 날짜로 묶어 가리키는 산점도) — 점선 대신 양 끝이 흐려지는 실선
  //   (`ChartSpotlightGuide`).
  const guide =
    emphasized && target?.guide && !CHART_GUIDE_TYPES.has(props.chartType)
      ? {
          at: target.x,
          kind: "solid" as const,
          width: 1,
          paint: target.guide.paint,
          plot: {
            ...scene.plot,
            y: target.guide.y0,
            h: target.guide.y1 - target.guide.y0,
          },
        }
      : chartHoverGuide(
          props,
          cartesian ? bandTarget : target,
          spotlight !== null || emphasized,
          scene.plot,
        );
  const spotlightLines = useMemo(() => {
    const lines = scene.hoverLines;
    if (!spotlight || !lines) return null;
    const ci = bandTarget ? chartBandTargetIndex(bandTarget.id) : null;
    let clip = null;
    if (sparkline && live !== null) {
      // 앞 · 뒤 점 사이 (대상 = 그린 점 순서).
      const from = (targets[live - 1] ?? targets[live]!).x;
      const to = (targets[live + 1] ?? targets[live]!).x;
      if (to > from) clip = { x: from, y: 0, w: to - from, h: size.height };
    } else if (ci !== null)
      clip = chartSpotlightClip(targets, ci, horizontal, size);
    return clip ? { lines: lines.map((line) => line.mark), clip } : null;
  }, [
    scene,
    spotlight,
    bandTarget,
    sparkline,
    live,
    targets,
    horizontal,
    size,
  ]);
  const spotId = `chart-spot-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  // 위쪽 고정 툴팁 — 범주가 가로로 놓인 직교 차트의 범주 대상만 (시리즈 host 와 같은 판정 — `chartTooltipOnTop`).
  const tooltipOnTop =
    (cartesian && chartTooltipOnTop(props) && bandTarget !== null) ||
    (pilled !== null && props.tooltipPlacement === "top");
  const synced =
    syncedId === null
      ? null
      : field
        ? field.at(Number(syncedId))
        : (named.find((t) => t.id === syncedId) ?? null);
  const bandMarks = bandRange
    ? {
        range: bandRange,
        centers,
        labels: named.map((t) => t.key ?? ""),
        values: named.map((t) => t.value),
        acrossOf: (k: number) => (horizontal ? named[k].x : named[k].y),
        plot: band,
        horizontal,
        dragging: brush.dragging,
        plain: overview,
        formatValue,
      }
    : null;
  // 키보드로 가리킨 부분의 색 번호 (`ChartShapeFocus`) — 표식이 부분 key 를 싣지 않으면 (radar) 그 계열의 툴팁 줄에서.
  const activePart = grouped ? target?.parts?.[pointing.part ?? -1] : undefined;
  const activeMark = activePart?.selectKey
    ? scene.marks.find((m) => m.selectKeys?.includes(activePart.selectKey!))
    : undefined;
  const activeKey = activeMark
    ? markColorKey(activeMark)
    : target?.entries[activePart?.series ?? -1]?.series;
  const syncCursor = synced
    ? {
        at: horizontal ? synced.y : synced.x,
        plot: band,
        horizontal,
        text: synced.title,
      }
    : null;
  const showsBand =
    synced !== null || (keyed && (brushMode !== null || overview));
  const interaction = [
    ...(guide?.kind === "dashed"
      ? [
          plotLine(guide.plot, !horizontal, guide.at, {
            dash: chartGuideDash(guide.width),
            width: guide.width,
            ...(guide.paint ? { paint: guide.paint } : {}),
          }),
        ]
      : []),
    // (가리킴 강조의 radar — 시리즈 host 와 같다.)
    ...(props.chartType === "radar" && emphasized && pointing.byKeys
      ? chartRadarGuide(target)
      : []),
    // 열 대상 (선 · 흐름 종류) 의 점선 안내선 — Recharts 선 · 면의 `cursor` (`CHART_MARK_LINE`) 와 같은 모양
    //   (사용자 2026-12-01). DOM 만 — scene mark 가 아니다.
    ...(target?.guide && !emphasized && !CHART_GUIDE_TYPES.has(props.chartType)
      ? [
          {
            kind: "line" as const,
            x1: target.x,
            y1: target.guide.y0,
            x2: target.x,
            y2: target.guide.y1,
            role: "axis" as const,
            ...(target.guide.solid ? {} : { dash: CHART_MARK_LINE_DASH }),
            width: CHART_MARK_LINE.strokeWidth,
          },
        ]
      : []),
  ];

  const animation = motion;
  const animate = animation.isAnimationActive && !reducedMotion;
  const marksRef = useRef<SVGGElement | null>(null);
  // 칠 위 글자 (칸 안 이름표) — 렌더 뒤 실제 칠 · 바탕 색으로 검정 · 흰색 (`useChartInks`).
  const inkSpots = useMemo(() => chartInkSpots(scene), [scene]);
  const { inks, attach: attachInkRoot } = useChartInks(inkSpots);
  const shownFor = useRef<string | null>(null);
  const stopCount = useRef<(() => void) | null>(null);
  /** 걸린 진입 animation — 그림 층 fade + 자라는 막대 (`data-chart-grow`). */
  const fade = useRef<Animation[]>([]);
  // 진입 fade — 그림 층 (`<g>`) 이 붙는 순간 한 번. Recharts 는 `Customized` 를 이 컴포넌트의 effect 뒤 commit
  //   에 붙일 수 있어 effect 만으로는 빈 ref 를 보고 끝났다 (2026-11-30 확인 — gauge 는 한 번도 돌지 않고, 그리기
  //   모듈이 늦은 종류는 빈 장면에 걸렸다). 같은 차트가 다시 그려질 때 (크기 · 값 변경) 는 되풀이하지 않는다.
  const ready = !scene.empty && scene.marks.length > 0;
  const { animationDuration, animationBegin, animationEasing } = animation;
  const runEnter = useCallback(
    (node: SVGGElement | null) => {
      if (!node || !animate || !ready || typeof node.animate !== "function")
        return;
      if (shownFor.current === props.chartType) return;
      shownFor.current = props.chartType;
      // 같은 family 안 종류 변경은 그림 층이 그대로라 옛 fade 가 남아 있다 — 새 fade 하나만 둔다 (Codex 판독).
      for (const a of fade.current) a.cancel();
      const timing: KeyframeAnimationOptions = {
        duration: animationDuration,
        delay: animationBegin,
        easing: animationEasing,
        fill: "backwards",
      };
      fade.current = [node.animate([{ opacity: 0 }, { opacity: 1 }], timing)];
      // 자라는 막대 (`RectMark.grow` — bullet 값 막대, reaviz `Bar` 8차 2번) — 같은 시간에 왼쪽 끝부터 가로로.
      //   기준점은 요소 자리 (`transform-box: fill-box` — `svgDecorations` 가 그 요소에 둔다).
      for (const bar of node.querySelectorAll<SVGElement>("[data-chart-grow]"))
        fade.current.push(
          bar.animate(
            [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
            timing,
          ),
        );
    },
    [
      animate,
      ready,
      props.chartType,
      animationDuration,
      animationBegin,
      animationEasing,
    ],
  );
  const attachMarks = useCallback(
    (node: SVGGElement | null) => {
      marksRef.current = node;
      attachInkRoot(node);
      runEnter(node);
    },
    [runEnter, attachInkRoot],
  );
  // 그림 층이 그대로인 채 장면만 준비된 경우 (그리기 모듈 도착 · 데이터 도착).
  useEffect(() => runEnter(marksRef.current));
  // gauge 가운데 숫자 — 진입 animation 과 같은 시간 동안 세어 올린다 (`TextMark.count`, 7차 3번). 세는 글자가
  //   처음 그려질 때 한 번 — family 그리기 모듈은 늦게 올 수 있어 (`familyEpoch`) 첫 렌더에는 글자가 없다.
  const hasCount = useMemo(
    () => scene.marks.some((m) => m.kind === "text" && m.count !== undefined),
    [scene],
  );
  const countedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!animate || !hasCount || countedFor.current === props.chartType) return;
    countedFor.current = props.chartType;
    stopCount.current?.();
    stopCount.current = startChartCount(() => marksRef.current, {
      duration: animation.animationDuration,
      delay: animation.animationBegin,
      format: formatValue,
    });
  });
  // animation 을 끄면 세던 숫자를 바로 마지막 글자로 멈춘다 (Codex 판독 2026-11-30 — 끈 뒤에도 셌다).
  //   걸린 진입 fade 도 같이 멈춘다 (「동작 줄이기」 도 같은 길 — `animate` false, Codex 판독).
  useEffect(() => {
    if (animate) return;
    stopCount.current?.();
    stopCount.current = null;
    for (const a of fade.current) a.cancel();
    fade.current = [];
  }, [animate]);
  useEffect(() => () => stopCount.current?.(), []);

  const chart = (
    <ScatterChart
      width={size.width}
      height={size.height}
      margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
      accessibilityLayer={false}
      aria-label={label}
      style={{ fontSize: metrics.fontSize, overflow: "visible" }}
    >
      <XAxis hide type="number" dataKey="x" domain={[0, size.width]} />
      <YAxis hide type="number" dataKey="y" domain={[size.height, 0]} />
      <Customized
        key="scene"
        // 고정 컴포넌트 (element) — 렌더마다 새 함수를 넘기면 React 가 그림 층을 새 요소로 바꿔 끼워, 방향키 ·
        //   포인터로 가리킬 때마다 진입 fade 가 끊기고 바로 불투명해졌다 (Codex 판독 2026-11-30).
        component={
          <FamilySceneLayer
            attach={attachMarks}
            chartType={props.chartType}
            scene={scene}
            inkOf={(n, alpha) => inks.get(chartInkKey(n, alpha))}
            active={target?.id ?? null}
            guide={target?.guideBar ?? null}
            grouped={grouped}
            emphasis={emphasis}
            {...(spotlight
              ? {
                  spotlight: {
                    target: sparkline ? target : bandTarget,
                    values: spotlight,
                    // 산점도의 점은 가리킨 점이 있으면 흐려진다 (레이어의 띠만 가리킬 때는 그대로).
                    ...(props.chartType === "scatter"
                      ? {
                          pointing: activePoints !== null,
                          pointBlur: `${spotId}-point-blur`,
                        }
                      : {}),
                  },
                }
              : {})}
          />
        }
      />
    </ScatterChart>
  );

  // ADR-327 Phase 4 — 범례 토글 (그림 영역 listbox 밖의 형제). 모두 숨긴 그림 (「No data」 + 흐린 범례) 에도 둔다.
  const toggles =
    legendToggle || scene.legend?.overflow ? (
      <ChartLegendToggles legend={scene.legend} toggle={legendToggle} />
    ) : null;
  // ADR-328 Phase 3 — 창 Slider (scene 이 잡은 자리 · 창 — 시리즈 host 와 같은 Slider, 최소 창은 모델이 맞춘다).
  const track =
    renderWindowTrack && scene.windowTrack && scene.windowRange
      ? renderWindowTrack({
          track: scene.windowTrack,
          start: scene.windowRange.start,
          end: scene.windowRange.end,
          n: scene.windowRange.n,
          // (칸 폭을 고정한 heatmap 의 창은 폭이 정해져 있다 — 어느 손잡이를 옮겨도 창이 움직인다.)
          onChange: cartesian
            ? setWindow
            : (start, end) => {
                const { start: s, end: e, n } = scene.windowRange!;
                const next = Math.max(
                  0,
                  Math.min(n - (e - s), start !== s ? start : end - (e - s)),
                );
                setWindow(next, next + (e - s));
              },
        })
      : null;
  const linked = (
    <ChartLinked
      view={zoom}
      props={props}
      rows={zoom.viewRows}
      {...(field ? { field } : {})}
      targets={keyed ? named : targets}
      target={active ?? (keyed ? null : target)}
      shown={overviewRange}
      onReceive={setSyncedId}
      {...(syncScope ? { scope: syncScope } : {})}
      {...(reports ? { reports } : {})}
    />
  );
  const controls = (
    <ChartRangeControls
      // (빈 그림이 되었다 돌아와도 같은 도구 줄이다 — 열어 둔 표가 닫히지 않는다.)
      key="tools"
      view={zoom}
      props={props}
      size={size}
      metrics={pointMetrics}
      surface={surfaceEl}
      pointOf={chartScenePoint}
      {...(source?.hold ? { hold: source.hold } : {})}
      moment={{
        label,
        props: viewProps,
        rows: viewRows,
        metrics,
        view: {
          ...view,
          ...(selectedKeys ? { selectedKeys } : {}),
        },
        range: zoom.range,
        kit: CHART_EXPORT_KIT,
        early: source?.early,
        ...(large ? { large, field, place: drawn.place } : {}),
      }}
      plot={band}
      horizontal={horizontal}
      {...(overview
        ? {
            overview: {
              centers,
              labels: named.map((t) => t.key ?? ""),
              shown: overviewRange,
              onChange: zoomToTargets,
            },
          }
        : {})}
    />
  );
  const drillBar = source?.drill?.bar({
    scene,
    props,
    size,
    metrics: pointMetrics,
    legend: { hit: hitStyle, note: noteToggle },
  });
  const visitBar = source?.visit?.bar({
    scene,
    props: viewProps,
    rows: viewRows,
    size,
    metrics: pointMetrics,
    surface: surfaceEl,
    pointOf: chartScenePoint,
  });
  // (도구 줄이 「All」 을 가진다 — 없으면 떠 있는 버튼이 모서리에 선다.)
  const resetFloats = zoom.zoomed && !chartRangeToolsOn(props);
  // (옮기는 그림은 가리킬 것이 모두 화면 밖으로 나가도 그림 영역이 남는다 — 없애면 끌기 · 초점이 끊긴다.)
  if (scene.empty || (targets.length === 0 && !field && !source?.visit))
    return (
      <>
        {linked}
        {chart}
        {visitBar}
        {controls}
        {drillBar}
        {toggles}
        {track}
      </>
    );
  return (
    <>
      {linked}
      <div
        ref={setSurfaceEl}
        data-chart-targets=""
        data-chart-echo={spotId}
        tabIndex={0}
        aria-label={label}
        aria-describedby={undefined}
        style={{
          position: "relative",
          width: size.width,
          height: size.height,
          // (그림을 끄는 차트 — 축 글자가 골라지지 않게.)
          ...(brushMode || overview || zoom.panning
            ? { userSelect: "none" as const, WebkitUserSelect: "none" as const }
            : {}),
          ...(visit ? { touchAction: source?.visit?.touch } : {}),
          ...(visit ? { userSelect: "none", WebkitUserSelect: "none" } : {}),
        }}
        {...pointing.listbox}
        onPointerDown={(event) => {
          pointing.handlers.onPointerDown?.(event);
          brush.handlers.onPointerDown?.(event);
        }}
        onPointerUp={(event) => {
          pointing.handlers.onPointerUp?.(event);
          brush.handlers.onPointerUp?.(event);
        }}
        onPointerCancel={brush.handlers.onPointerCancel}
        onLostPointerCapture={brush.handlers.onLostPointerCapture}
        onPointerMove={(event) => {
          brush.handlers.onPointerMove?.(event);
          pointing.handlers.onPointerMove(event);
          if (source?.visit?.track) {
            const { x, y } = chartPointerPosition(event);
            source.visit.track({
              x: x / size.width - 0.5,
              y: y / size.height - 0.5,
            });
          }
        }}
        onPointerLeave={() => {
          pointing.handlers.onPointerLeave();
          source?.visit?.track?.(null);
        }}
        onBlur={pointing.handlers.onBlur}
        // (경로 표시줄에서 온 초점 — 나온 가지에 이어서 선다.)
        {...(source?.drill || inCell
          ? { onFocus: pointing.handlers.onFocus }
          : {})}
        onKeyDown={pointing.handlers.onKeyDown}
      >
        {chart}
        {pointing.options}
        {props.showTooltip ? (
          <ChartLegendEcho
            scope={spotId}
            legend={scene.legend}
            target={target}
            grouped={grouped}
            {...(emphasized && emphasis.rest
              ? { opacity: emphasis.values[emphasis.rest] }
              : {})}
          />
        ) : null}
        {grouped &&
        (props.chartType === "stream" || props.chartType === "radar") ? (
          <ChartShapeFocus
            look={pointMetrics.spotlight}
            scope={spotId}
            keys={[
              ...new Set(scene.marks.flatMap((m) => markColorKey(m) ?? [])),
            ]}
            active={activeKey}
            opacity={emphasis.values[emphasis.rest!]}
            {...(props.chartType === "radar" && targets[0]?.arc
              ? { center: { x: targets[0].arc.cx, y: targets[0].arc.cy } }
              : {})}
            solid={props.shapeGradient === false}
          />
        ) : null}
        {props.hoverStyle === "grow" &&
        CHART_CELL_GROW_TYPES.has(props.chartType) ? (
          <ChartCellGrow scope={spotId} look={pointMetrics.spotlight} />
        ) : null}
        {interaction.length > 0 ||
        (emphasized && target?.lift) ||
        showsBand ||
        activePoints ||
        (guide && guide.kind !== "dashed") ? (
          <svg
            data-chart-interaction=""
            aria-hidden="true"
            width={size.width}
            height={size.height}
            style={{
              fontSize: metrics.fontSize,
              position: "absolute",
              left: 0,
              top: 0,
              pointerEvents: "none",
              overflow: "visible",
            }}
          >
            {showsBand ? (
              <ChartBand
                band={bandMarks}
                cursor={syncCursor}
                line={plotLine}
                render={renderMark}
              />
            ) : null}
            {interaction.map((mark, i) => renderMark(mark, `interaction-${i}`))}
            {emphasized
              ? target?.lift?.map((mark, i) =>
                  renderMark(mark, `lift-${i}`, (n, alpha) =>
                    inks.get(chartInkKey(n, alpha)),
                  ),
                )
              : null}
            {guide && guide.kind !== "dashed" ? (
              <ChartSpotlightGuide
                id={`${spotId}-guide`}
                at={guide.at}
                plot={guide.plot}
                horizontal={horizontal}
                fade={
                  guide.kind === "plain" ? 0 : pointMetrics.spotlight.guideFade
                }
                {...(guide.paint ? { paint: guide.paint } : {})}
                width={guide.width}
                point={guide.kind === "point"}
              />
            ) : null}
            {spotlightLines ? (
              <ChartSpotlightLines
                id={spotId}
                lines={spotlightLines.lines}
                clip={spotlightLines.clip}
              />
            ) : null}
            {activePoints ? (
              <ChartActivePoints
                points={activePoints}
                focus={chartPartPoint(target, pointing.part)}
                // (시리즈 host 와 같은 모양 — `chartActivePointLook`.)
                {...chartActivePointLook(
                  // (막대 값 끝 점의 모양 — 바탕색 테두리, 둘레 원 없음.)
                  emphasized && !sparkline ? "bar" : props.chartType,
                  emphasized ? pointMetrics.spotlight : spotlight,
                  pointMetrics,
                  hoverPoint,
                )}
              />
            ) : null}
          </svg>
        ) : null}
        {badge ? (
          <ChartSpotlightPill
            at={badge.x}
            center={badge.pill ?? pillCenter}
            top={scene.plot.y + scene.plot.h + pointMetrics.spotlight.pillGap}
            text={badge.axisLabel ?? badge.title}
            titles={bandTitles}
            width={size.width}
            height={size.height}
            duration={pointMetrics.spotlight.duration}
            weight={pointMetrics.spotlight.pillWeight}
          />
        ) : null}
        {target && props.showTooltip ? (
          <ChartHoverTooltip
            detail={detail}
            plot={scene.plot}
            horizontal={horizontal}
            pinned={pointing.pin.target !== null}
            target={target}
            size={size}
            {...(tooltipOnTop
              ? {
                  top: scene.plot.y,
                  ...((props.chartType === "bar" || pilled) && target.rect
                    ? {
                        span: {
                          from: target.rect.x,
                          to: target.rect.x + target.rect.w,
                        },
                      }
                    : {}),
                }
              : {})}
          />
        ) : null}
      </div>
      {/* ADR-352 Phase 2 — 고정 버튼 · 대화상자 (그림 영역 listbox 밖의 형제). */}
      <ChartPinButton
        {...detail}
        pin={pointing.pin}
        offset={resetFloats ? 84 : 0}
      />
      {visitBar}
      {controls}
      {drillBar}
      {toggles}
      {track}
    </>
  );
}
