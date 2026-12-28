/**
 * ADR-352 Phase 1-C — 가리킴 표시 (`hoverStyle` · `tooltipPlacement`) 를 읽는 종류와 그 판정. 옵션 목록 (`authoring.ts`
 * `withCommonOptions`) · scene (`computeChartScene`) · 두 DOM host 가 이 파일 하나를 읽는다.
 *
 * 두 키는 새 차트에만 싣는 값이라 (`initial`) 종류를 바꿔도 문서에 남는다 (숨은 값은 보존 — 되돌아오면 복원). 그래서
 * 읽는 쪽이 종류를 확인한다 — 키만 보면 대상이 아닌 종류 (radial · radar …) 에 적용된다.
 */
import type { ChartProps, ChartRestKey, ChartType } from "./types";

/** `hoverStyle` 을 읽는 종류 — 직교 line · area · bar · scatter 와 pie (donut 은 pie 의 프리셋). */
export const CHART_HOVER_STYLE_TYPES: ReadonlySet<ChartType> = new Set([
  "line",
  "area",
  "bar",
  "pie",
  "scatter",
  "sparkline",
]);

/**
 * 가리킨 항목의 무리만 남기는 종류 (ADR-352 Phase 2 — `hoverStyle: spotlight`): 다른 계열 · 고리 · 단계를 흐린다. 위 표와 따로
 * 두는 까닭은 활성점 · 안내선 · 밝기 (`chartSpotlightOn`) 를 쓰지 않기 때문이다.
 */
export const CHART_GROUP_FOCUS_TYPES: ReadonlySet<ChartType> = new Set([
  "radar",
  "radial",
  "waffle",
  "marimekko",
  // (범례를 끈 stream 도 띠에 계열 표시를 달아야 `ChartShapeFocus` 가 가리킨 띠를 찾는다.)
  "stream",
]);
/**
 * 가리킴 강조를 읽는 family 종류와 나머지의 불투명도 (참조 전수 측정 2026-12-28). 새 차트는 모두 강조로 시작한다
 * (`authoring.ts` `withCommonInitial`). 표식은 `stay` ?? `focus` ?? `brighten` 의 대상에서만 남는다.
 */
export const CHART_EMPHASIS: Readonly<
  Partial<Record<ChartType, ChartRestKey>>
> = {
  histogram: "restMark",
  box: "restMark",
  ridgeline: "restMark",
  beeswarm: "restMark",
  lollipop: "restMark",
  dumbbell: "restMark",
  waterfall: "restMark",
  candlestick: "restMark",
  skyline: "restMark",
  barList: "restMark",
  pareto: "restMark",
  heatmap: "restMark",
  calendar: "restMark",
  vectorField: "restMark",
  radar: "restMark",
  radialColumn: "restMark",
  radialArea: "restMark",
  treemap: "restCell",
  funnel: "restCell",
  stream: "restCell",
  waffle: "restCell",
  marimekko: "restCell",
  nodeTree: "restCell",
  nodeLink: "restCell",
  sankey: "restCell",
  radial: "restPin",
  hexbin: "restPin",
  density2d: "restPin",
  bubbleMap: "restPin",
  globe: "restPin",
  bump: "restRank",
  slope: "restRank",
  sunburst: "restTrail",
  sparkline: "restSpark",
  routeMap: "restRoute",
  map: "restRegion",
  choropleth: "restRegion",
};
/** 고르는 칸 없이 늘 강조하는 종류 — 표식이 `focus` 를 실어 처음부터 나머지를 흐린다 (관계 · 지도 · 평면 분포). */
export const CHART_ALWAYS_EMPHASIS: ReadonlySet<ChartType> = new Set([
  "sankey",
  "hexbin",
  "density2d",
  "vectorField",
  "nodeTree",
  "nodeLink",
  "choropleth",
  "bubbleMap",
  "routeMap",
  "globe",
]);
/** 가리킴 강조를 켠 family 차트인가 — scene (`stay` · `lift` · `pill`) 과 DOM host 가 같이 읽는다. */
export const chartEmphasisOn = (
  props: Pick<ChartProps, "chartType" | "hoverStyle" | "showTooltip">,
): boolean =>
  props.showTooltip === true &&
  (CHART_ALWAYS_EMPHASIS.has(props.chartType) ||
    (props.hoverStyle === "spotlight" &&
      CHART_EMPHASIS[props.chartType] !== undefined));
/** 가리킨 칸이 커지는 종류 (`hoverStyle: grow`). */
export const CHART_CELL_GROW_TYPES: ReadonlySet<ChartType> = new Set([
  "calendar",
  "heatmap",
]);

export const chartGroupFocusOn = (
  props: Pick<ChartProps, "chartType" | "hoverStyle" | "showTooltip">,
): boolean =>
  props.hoverStyle === "spotlight" &&
  props.showTooltip === true &&
  CHART_GROUP_FOCUS_TYPES.has(props.chartType);

/** `hoverStyle` 을 읽는 종류 전부 — 패널 칸의 목록. */
export const chartReadsHoverStyle = (type: ChartType): boolean =>
  CHART_HOVER_STYLE_TYPES.has(type) ||
  (CHART_EMPHASIS[type] !== undefined && !CHART_ALWAYS_EMPHASIS.has(type));

/**
 * `tooltipPlacement` 를 읽는 종류 — 범주 띠가 있는 직교 line · area · bar 와, 날짜로 묶어 가리키는 scatter
 * (`chartPointGroupsOn` — 점 하나를 가리키는 scatter 의 툴팁은 포인터 옆 그대로다).
 */
export const CHART_TOOLTIP_PLACEMENT_TYPES: ReadonlySet<ChartType> = new Set([
  "line",
  "area",
  "bar",
  "scatter",
]);

/** 배지를 축에 띄우는 family 종류 — 툴팁을 위쪽에 고정할 수 있다 (`ChartTarget.pill` 을 실은 대상에서만). */
export const CHART_PILL_FAMILY: ReadonlySet<ChartType> = new Set([
  "waterfall",
  "candlestick",
  "pareto",
  "skyline",
  "lollipop",
]);

/**
 * 가리킴 강조를 그리는가 — 읽는 종류이고 `spotlight` 이며 툴팁을 켰을 때. 가리킴 표시 (활성점 · 안내선 · 밝기) 는 툴팁을
 * 켠 Chart 의 것이다 — 선택 · 범위 선택만 켠 Chart 도 대상을 내므로 (`chartPropsWantTargets`) 키만 보면 흐림만 걸린다.
 */
export function chartSpotlightOn(
  props: Pick<ChartProps, "chartType" | "hoverStyle" | "showTooltip">,
): boolean {
  return (
    (props.hoverStyle === "spotlight" ||
      (props.hoverStyle === "grow" && props.chartType === "pie")) &&
    props.showTooltip === true &&
    CHART_HOVER_STYLE_TYPES.has(props.chartType)
  );
}

/**
 * 산점도의 날짜 묶음 (ADR-352 — 사용자 결정 2026-12-25 「scatter 도 shadcn 과 같게 날짜 묶음으로」, breakdown §4 「Scatter 의
 * 날짜별 비교」 를 Phase 1-C 로 당겼다): 가리킴 강조를 켠 **시간축** 산점도는 점 하나가 아니라 같은 시각의 점들을 한
 * 대상으로 가리킨다 — 안내선 · 날짜 배지 · 그 날짜의 계열 값이 같이 나온다 (참조 `scatter-default`).
 *
 * 묶지 않는 경우 (점 하나 그대로 — 가리킨 점의 표식만 커진다):
 * - 숫자 x 축 — 가까운 x 로 묶으면 점 구름에서 포인터 밑의 점이 아니라 x 가 조금 더 가까운 다른 점이 잡힌다.
 * - 레이어를 얹은 산점도 — 범주 레이어가 같은 자리에 자기 띠 대상을 내고 (`cartesianLayers` `hover`), base 점의 선택
 *   key 가 레이어 조합의 것 (`[표식 key, ["base"]]` — ADR-328 §6.2) 이라 날짜 대상과 합치려면 그 규약을 같이 바꿔야 한다.
 * - 미지정 · `default` — 지금 표시. 기존 저장본은 그대로다.
 */
export function chartPointGroupsOn(
  props: Pick<
    ChartProps,
    | "chartType"
    | "hoverStyle"
    | "showTooltip"
    | "dimensionScale"
    | "layers"
    | "jitter"
  >,
): boolean {
  return (
    props.chartType === "scatter" &&
    // (벌린 점은 한 시각에 모여 있지 않다 — 가장 가까운 점 하나를 가리킨다.)
    chartJitter(props) === undefined &&
    props.dimensionScale === "time" &&
    !(props.layers && props.layers.length > 0) &&
    chartSpotlightOn(props)
  );
}

/**
 * 툴팁을 그림 영역 위쪽에 고정하는가 — 읽는 종류이고 `top` 이며 범주가 가로로 놓였을 때 (가로 방향 차트는 범주가 세로로
 * 놓여 위쪽 한 줄에 둘 수 없다 — 포인터를 따른다). scatter 는 날짜로 묶어 가리킬 때만 — 점 하나를 가리키는 툴팁은 그 점
 * 옆에 선다.
 */
export function chartTooltipOnTop(
  props: Pick<
    ChartProps,
    | "chartType"
    | "tooltipPlacement"
    | "orientation"
    | "hoverStyle"
    | "showTooltip"
    | "dimensionScale"
    | "layers"
    | "jitter"
  >,
): boolean {
  return (
    props.tooltipPlacement === "top" &&
    props.orientation !== "horizontal" &&
    CHART_TOOLTIP_PLACEMENT_TYPES.has(props.chartType) &&
    (props.chartType !== "scatter" || chartPointGroupsOn(props))
  );
}

// ── ADR-352 Phase 2 — 가리킴 표시의 독립 설정 · 상세 툴팁 ──────────────────────────────

/** 안내선 (`guideLine` · `guideWidth`) 을 읽는 종류 — scatter 는 날짜로 묶어 가리킬 때만 (`chartPointGroupsOn`). */
export const CHART_GUIDE_TYPES: ReadonlySet<ChartType> = new Set([
  "line",
  "area",
  "scatter",
  "sparkline",
  "candlestick",
]);
/** 축 배지를 읽는 종류 (`axisBadge`). */
export const CHART_AXIS_BADGE_TYPES = CHART_TOOLTIP_PLACEMENT_TYPES;
/** 가리킨 점을 읽는 종류 (`hoverPoint`). */
export const CHART_HOVER_POINT_TYPES: ReadonlySet<ChartType> = new Set([
  ...CHART_TOOLTIP_PLACEMENT_TYPES,
  "sparkline",
]);
/** 비교 (`tooltipCompare`) 를 읽는 종류 — 범주에 순서가 있는 직교 시리즈. */
export const CHART_COMPARE_TYPES: ReadonlySet<ChartType> = new Set([
  "line",
  "area",
  "bar",
  "sparkline",
]);
/** 점유율 (`tooltipShare`) 을 읽는 종류 — 값이 대상 줄에 실리는 시리즈 종류. */
export const CHART_SHARE_TYPES: ReadonlySet<ChartType> = new Set([
  "line",
  "area",
  "bar",
  "pie",
  "radial",
]);
/** 가운데 활성 값 (`centerValue`) 을 읽는 종류. */
export const CHART_CENTER_VALUE_TYPES: ReadonlySet<ChartType> = new Set([
  "pie",
  "radial",
  "radialColumn",
  "radialArea",
]);

/** 안내선 모양 — 고른 값, 없으면 가리킴 표시 방식 (강조 = 실선 · 아니면 점선). */
export function chartGuideOf(
  props: Pick<ChartProps, "guideLine">,
  spotlight: boolean,
): "none" | "solid" | "plain" | "dashed" | "point" {
  const own = props.guideLine;
  return own && own !== "auto" ? own : spotlight ? "solid" : "dashed";
}

/** 축 배지 — 고른 값, 없으면 가리킴 강조일 때 범주 배지. */
export function chartAxisBadgeOf(
  props: Pick<ChartProps, "chartType" | "axisBadge">,
  spotlight: boolean,
): { category: boolean; value: boolean } {
  const own = CHART_AXIS_BADGE_TYPES.has(props.chartType)
    ? props.axisBadge
    : undefined;
  if (!own || own === "auto") return { category: spotlight, value: false };
  return {
    category: own === "category" || own === "both",
    value: own === "value" || own === "both",
  };
}

/**
 * 가리킨 점의 모양 — 고른 값, 없으면 지금 표시 (선 · 면은 늘, 막대 · 산점도는 가리킴 강조일 때만). `look` 은 host 의 기존
 * 모양 (`chartActivePointLook`).
 */
export function chartHoverPointOf(
  props: Pick<ChartProps, "chartType" | "hoverPoint">,
  spotlight: boolean,
): "none" | "dot" | "ring" | "look" {
  const own = CHART_HOVER_POINT_TYPES.has(props.chartType)
    ? props.hoverPoint
    : undefined;
  if (own && own !== "auto") return own;
  if (props.chartType === "ecdf" || props.chartType === "density2d")
    return "dot";
  return spotlight || props.chartType === "line" || props.chartType === "area"
    ? "look"
    : "none";
}

/** 막대 · 산점도의 대상에 활성점 자리를 싣는가 — 점을 그리거나 값 배지가 그 자리를 읽을 때. */
export function chartPointsWanted(
  props: Pick<ChartProps, "chartType" | "hoverPoint" | "axisBadge">,
  spotlight: boolean,
): boolean {
  return (
    spotlight ||
    chartHoverPointOf(props, spotlight) !== "none" ||
    chartAxisBadgeOf(props, spotlight).value
  );
}

type DetailProps = Pick<
  ChartProps,
  | "chartType"
  | "showTooltip"
  | "axisBadge"
  | "tooltipFields"
  | "tooltipCompare"
  | "tooltipShare"
  | "tooltipPin"
  | "tooltipMotion"
  | "centerValue"
  | "groupEvents"
  | "hintText"
>;

/**
 * 상세 chunk 가 필요한 차트인가 — 상세 행 · 비교 · 점유율 · 고정 · 이동 방식 · 값 배지 중 하나를 켰고 툴팁을 켰을 때. scene 은
 * 이 차트의 대상에만 서식 전 값과 시각을 싣는다. 나머지 차트는 지금 툴팁 그대로고 상세 코드를 받지 않는다.
 */
export function chartDetailOn(props: DetailProps): boolean {
  const { chartType: type } = props;
  return (
    props.showTooltip === true &&
    ((props.tooltipFields?.length ?? 0) > 0 ||
      props.tooltipPin === true ||
      props.groupEvents === true ||
      !!props.hintText ||
      (props.tooltipMotion !== undefined &&
        props.tooltipMotion !== "instant") ||
      (props.tooltipShare === true && CHART_SHARE_TYPES.has(type)) ||
      (props.tooltipCompare !== undefined &&
        props.tooltipCompare !== "none" &&
        CHART_COMPARE_TYPES.has(type)) ||
      (props.centerValue !== undefined &&
        props.centerValue !== "total" &&
        CHART_CENTER_VALUE_TYPES.has(type)) ||
      chartAxisBadgeOf(props, false).value)
  );
}

/** 범례 값 (`legendValues`) 을 읽는 종류 — 항목의 합이 뜻을 갖는 범례 (레이어 항목 · 값 열 범례는 값이 없다). */
export const CHART_LEGEND_VALUE_TYPES: ReadonlySet<ChartType> = new Set([
  "line",
  "area",
  "bar",
  "pie",
  "radar",
  "radial",
  "waffle",
  "marimekko",
  "funnel",
  "sankey",
  "dumbbell",
  "nodeLink",
]);
/** 범례 진행 막대 (`legendBar`) 를 읽는 종류 — 비율이 뜻을 갖는 범례. */
export const CHART_LEGEND_BAR_TYPES: ReadonlySet<ChartType> = new Set([
  "pie",
  "radial",
  "waffle",
  "marimekko",
  "funnel",
  "sankey",
]);

/** 점 분산 px (`jitter`) — 산점도만, 0 ~ 60. 없으면 undefined. */
export function chartJitter(
  props: Pick<ChartProps, "chartType" | "jitter">,
): number | undefined {
  const own = props.jitter;
  return props.chartType === "scatter" &&
    typeof own === "number" &&
    Number.isFinite(own) &&
    own > 0
    ? Math.min(60, own)
    : undefined;
}
