/**
 * ADR-306 Phase 6 — 범위 선택 (`brush`) · 동기화 (`syncId`) 를 읽는 종류. `authoring.ts` 에서 옮겼다 (ADR-327 Phase 2 —
 * scene 이 대상을 낼지 판정할 때 읽는데, `authoring.ts` 는 `computeChartScene` 을 import 해 순환이 된다).
 */
import type { ChartProps, ChartType } from "./types";

export const CHART_BRUSH_TYPES: ReadonlySet<ChartType> = new Set([
  "line",
  "area",
  "bar",
  "candlestick",
]);

/** 동기화 묶음을 읽는 종류 — 범위 선택의 네 종류와 sparkline (활성 값 · 구간을 받는다, ADR-352 Phase 3). */
export const CHART_SYNC_TYPES: ReadonlySet<ChartType> = new Set([
  ...CHART_BRUSH_TYPES,
  "sparkline",
]);

/** 범위 선택 방식 — 읽는 종류 (`brush` 옵션이 있는 종류) 이고 select · zoom 일 때만, 아니면 null. */
export function chartBrushMode(
  props: Pick<ChartProps, "chartType" | "brush">,
): "select" | "zoom" | null {
  return CHART_BRUSH_TYPES.has(props.chartType) &&
    (props.brush === "select" || props.brush === "zoom")
    ? props.brush
    : null;
}

/** 동기화 묶음 이름 — 읽는 종류이고 비어 있지 않을 때만, 아니면 "". */
export function chartSyncGroup(
  props: Pick<ChartProps, "chartType" | "syncId">,
): string {
  return CHART_SYNC_TYPES.has(props.chartType) &&
    typeof props.syncId === "string" &&
    props.syncId.trim() !== ""
    ? props.syncId
    : "";
}

/** 구간을 함께 쓰는 방식 — 묶음이 있을 때만. sparkline 은 받기만 한다 (개요가 되지 않는다). */
export function chartSyncRangeRole(
  props: Pick<ChartProps, "chartType" | "syncId" | "syncRange">,
): "detail" | "overview" | null {
  const role = props.syncRange;
  if (chartSyncGroup(props) === "") return null;
  return role === "detail" ||
    (role === "overview" && CHART_BRUSH_TYPES.has(props.chartType))
    ? role
    : null;
}

/** ADR-352 Phase 4 — 실시간 (주기로 바뀌는 데이터) 을 읽는 종류. 이력은 진행축이 있는 종류만 쌓는다. */
export const CHART_HISTORY_TYPES: ReadonlySet<ChartType> = new Set([
  ...CHART_SYNC_TYPES,
  "scatter",
]);
export const CHART_LIVE_TYPES: ReadonlySet<ChartType> = new Set([
  ...CHART_HISTORY_TYPES,
  "gauge",
]);

export function chartLiveMode(
  props: Pick<ChartProps, "chartType" | "liveMode">,
): "latest" | "history" | null {
  const mode = props.liveMode;
  if (!CHART_LIVE_TYPES.has(props.chartType)) return null;
  return mode === "history" && !CHART_HISTORY_TYPES.has(props.chartType)
    ? "latest"
    : mode === "latest" || mode === "history"
      ? mode
      : null;
}

/** 멈춤 버튼을 그리는가. */
export const chartHoldOn = (
  props: Pick<ChartProps, "chartType" | "liveMode" | "livePause">,
): boolean => props.livePause === true && chartLiveMode(props) !== null;

/** 도구 줄의 높이 (버튼 24 + 그림과의 간격 8). */
export const CHART_RANGE_TOOLS_ROW = 32;

/** 구간 도구 줄 (확대 · 이동 · 기간 버튼) 을 그리는가. */
export function chartRangeToolsOn(
  props: Pick<ChartProps, "chartType" | "zoomControls" | "rangePresets">,
): boolean {
  return (
    CHART_BRUSH_TYPES.has(props.chartType) &&
    (props.zoomControls === true || !!props.rangePresets?.length)
  );
}

/** ADR-352 Phase 5 — 가지로 들어가는 종류 (계층). */
export const CHART_DRILL_TYPES: ReadonlySet<ChartType> = new Set([
  "treemap",
  "sunburst",
]);

export const chartDrillOn = (
  props: Pick<ChartProps, "chartType" | "drillDown">,
): boolean =>
  props.drillDown === true && CHART_DRILL_TYPES.has(props.chartType);

/** ADR-352 Phase 6 — 방문자가 그림을 옮기는 방식: 지도 확대 · 이동, 지구본 돌리기, 노드 이동, 가지 접기. */
export type ChartVisitMode = "map" | "turn" | "nodes" | "tree";
export function chartVisitMode(
  props: Pick<
    ChartProps,
    "chartType" | "mapZoom" | "globeTurn" | "moveNodes" | "nodeToggle"
  >,
): ChartVisitMode | null {
  switch (props.chartType) {
    case "choropleth":
    case "bubbleMap":
    case "routeMap":
      return props.mapZoom === true ? "map" : null;
    case "globe":
      return props.globeTurn === true ? "turn" : null;
    case "nodeLink":
      return props.moveNodes === true ? "nodes" : null;
    case "nodeTree":
      return props.nodeToggle === true ? "tree" : null;
    default:
      return null;
  }
}

/** 방문자 겹이 필요한가 — 옮기는 방식이 있거나 움직이는 효과를 켰다 (`chart/explore/ChartVisit.tsx`). */
export const chartVisitOn = (
  props: Parameters<typeof chartVisitMode>[0] &
    Pick<ChartProps, "pointerTilt" | "markerPulse">,
): boolean =>
  chartVisitMode(props) !== null ||
  (props.chartType === "choropleth" &&
    (props.pointerTilt === true || props.markerPulse === true));

/** 내려받기 버튼의 형식 — 버튼 순서. */
export const chartExportFormats = ({
  exportAs: as,
}: Pick<ChartProps, "exportAs">): readonly ("svg" | "png")[] =>
  as === "both" ? ["svg", "png"] : as === "svg" || as === "png" ? [as] : [];

/** 도구 줄이 읽는 설정. */
export type ChartToolProps = Pick<
  ChartProps,
  | "chartType"
  | "zoomControls"
  | "rangePresets"
  | "liveMode"
  | "livePause"
  | "drillDown"
  | "tableView"
  | "exportAs"
  | "mapZoom"
  | "globeTurn"
  | "moveNodes"
  | "nodeToggle"
>;

/** 그림 위 도구 줄 — 구간 도구 · 멈춤 · 경로 표시줄 · 표 · 내려받기. */
export const chartToolsOn = (props: ChartToolProps): boolean =>
  chartRangeToolsOn(props) ||
  chartHoldOn(props) ||
  chartDrillOn(props) ||
  chartVisitMode(props) !== null ||
  props.tableView === true ||
  chartExportFormats(props).length > 0;

/**
 * ADR-327 Phase 2 (breakdown §5 「대상 생성 조건」) — scene 이 hover · 키보드 · 선택 대상 (`ChartScene.targets`) 을 내는가:
 * 툴팁 · 선택 · 규칙 (`interactive` — DOM host 가 준다) · 범위 선택 · 동기화. 종류마다 더하는 조건 (bar 배경 막대 ·
 * family 의 focus 표식) 은 그 자리에서 더한다. Canvas 는 대상을 읽지 않는다.
 */
export function chartPropsWantTargets(
  props: Pick<
    ChartProps,
    | "chartType"
    | "showTooltip"
    | "interactive"
    | "selectionMode"
    | "brush"
    | "syncId"
    | "zoomControls"
    | "rangePresets"
    | "drillDown"
    | "mapZoom"
    | "globeTurn"
    | "moveNodes"
    | "nodeToggle"
  >,
): boolean {
  return (
    props.showTooltip ||
    chartDrillOn(props) ||
    chartVisitMode(props) !== null ||
    chartRangeToolsOn(props) ||
    props.interactive === true ||
    props.selectionMode === "single" ||
    props.selectionMode === "multiple" ||
    chartBrushMode(props) !== null ||
    chartSyncGroup(props) !== ""
  );
}
