import { CHART_FACET_TYPES } from "./types";
/**
 * 차트 종류표 — 이름과 받는 옵션. 그리는 쪽 (Canvas · Preview · Publish) 과 binding 이 읽는 것만 둔다. 새 차트를 만들
 * 때만 쓰는 값 (아이콘 · 검색어 · 기본값 · 프리셋 · 표본) 은 `authoring.ts` 이고 Publish 는 그 파일을 받지 않는다
 * (ADR-353 크기 한도 — 게이트 `chartKinds.test.ts`).
 */
import {
  CHART_BRUSH_TYPES,
  CHART_HISTORY_TYPES,
  CHART_LIVE_TYPES,
  CHART_SYNC_TYPES,
  CHART_DRILL_TYPES,
} from "./brushKinds";
import { CHART_GRID_FADE_FAMILY } from "./gridFadeKinds";
import {
  CHART_AXIS_BADGE_TYPES,
  CHART_CENTER_VALUE_TYPES,
  CHART_COMPARE_TYPES,
  CHART_GUIDE_TYPES,
  CHART_HOVER_POINT_TYPES,
  CHART_LEGEND_BAR_TYPES,
  CHART_LEGEND_VALUE_TYPES,
  CHART_SHARE_TYPES,
  CHART_PILL_FAMILY,
  CHART_TOOLTIP_PLACEMENT_TYPES,
  chartReadsHoverStyle,
} from "./hoverKinds";
import { CHART_DEFAULT_PROPS } from "./metrics";
import {
  CHART_ROLE_DEFS,
  CHART_ROLE_KEYS,
  chartTypeHasForm,
  chartTypesUsingRole,
} from "./roles";
import type {
  ChartAnimationEasing,
  ChartOrientation,
  ChartProps,
  ChartType,
} from "./types";

export {
  chartBrushMode,
  chartDrillOn,
  chartExportFormats,
  chartHoldOn,
  chartLiveMode,
  chartRangeToolsOn,
  chartToolsOn,
  chartVisitMode,
  chartVisitOn,
  chartSyncGroup,
  chartSyncRangeRole,
  CHART_RANGE_TOOLS_ROW,
} from "./brushKinds";

export interface ChartKind {
  chartType: ChartType;
  /** 영어 이름 (한국어는 그리는 쪽의 표). */
  label: string;
  /** ADR-306 — 모양 · 옵션 prop (패널 Content). 전달 목록에 들어간다. */
  options: readonly (keyof ChartProps & string)[];
}

// ── ADR-306 Phase 5 — 기존 9 항목 보강 (breakdown §2.1). 시리즈 7 종의 새 옵션 (역할은 `roles.ts`).
// ADR-306 Phase 6 — 공통 상호작용 (사용자 결정 1): 주석 (line · area · bar · candlestick), 손익 색 ·
//   띠 시작 · 띠 밖 점 (line · area).
const ANNOTATION_OPTIONS: readonly (keyof ChartProps & string)[] = [
  "annotations",
];

/**
 * 번짐 켜짐 + 세기 · 자리 · 불투명도 (5단계 D5b — reaviz `Glow` 의 `blur` · `x` · `y` · `opacity`). 번짐을 받는 종류는
 * 넷을 같이 읽는다 (Skia `chartScene` · DOM `ChartGlowDefs` 가 `chartGlow` 하나로).
 */
const GLOW_OPTIONS: readonly (keyof ChartProps & string)[] = [
  "glow",
  "glowBlur",
  "glowX",
  "glowY",
  "glowOpacity",
];

/** 막대 모서리 네 방향 — `barRadius` 를 읽는 종류가 같이 읽는다. */
const BAR_CORNER_OPTIONS: readonly (keyof ChartProps & string)[] = [
  "barRadiusTopLeft",
  "barRadiusTopRight",
  "barRadiusBottomRight",
  "barRadiusBottomLeft",
];

/**
 * family 막대 종류 (pareto · waterfall · histogram · marimekko) 의 공용 Bar 옵션 (3단계 D3c — reaviz 는 이 종류들도 같은
 * `Bar` 를 쓴다: `rx` · `minHeight` · `mask` · `glow` · `guide`). 범주 틈 · 값 글자 자리는 그 종류가 그리는 것만 따로.
 */
const FAMILY_BAR_OPTIONS: readonly (keyof ChartProps & string)[] = [
  "barRadius",
  ...BAR_CORNER_OPTIONS,
  "barMinHeight",
  "fillPattern",
  ...GLOW_OPTIONS,
  "guideBar",
];

const LINE_OPTIONS: readonly (keyof ChartProps & string)[] = [
  "facetColumns",
  "valueMin",
  "valueMax",
  "includeZero",
  "connectNulls",
  "endLabels",
  "currentValue",
  "trendColor",
  ...ANNOTATION_OPTIONS,
  "signColors",
  "baseline",
  "bandFrom",
  "outside",
];

/**
 * 직교 축 · 격자 (2단계 D2a 2026-12-01 — reaviz `LinearAxis` · `LinearAxisTickSeries` · `GridlineSeries`). 공용 축
 * (`axes.ts` · `layout.ts`) 을 쓰는 4 종 (bar · line · area · scatter). 줄무늬 (`gridStripes`) 는 칸 폭이 있는 bar 만.
 */
const AXIS_OPTIONS: readonly (keyof ChartProps & string)[] = [
  "ellipsisLength",
  "axisLine",
  "tickLines",
  "tickLabels",
  // ADR-352 — 눈금 글자를 한쪽 축에만 (미지정 = 두 축).
  "tickLabelAxis",
  "gridDirection",
  // ADR-352 Phase 1-C — 가로 격자선의 좌우 끝 흐림 (미지정 = 없음).
  "gridFade",
  "xAxisPosition",
  "yAxisPosition",
  "tickSpacing",
  // ADR-352 — 값 눈금 상한 (미지정 = 눈금 간격 px 로만).
  "tickDensity",
  // reaviz `LinearAxisTickLabel` `rotation` (2단계 D2b) — 범주 X 축 글자.
  "tickRotation",
  // reaviz `secondaryAxis` (2단계 D2c) — 같은 축을 반대쪽 변에 하나 더.
  "secondaryAxis",
];

/** 호 두께 (`arcWidth.ts` — gauge · pie · radial · sunburst · chord 공통). */
const ARC_WIDTH_OPTIONS: readonly (keyof ChartProps & string)[] = [
  "arcWidth",
  "arcWidthValue",
];

const PIE_OPTIONS: readonly (keyof ChartProps & string)[] = [
  "sort",
  "centerLabel",
  "centerNote",
  ...ARC_WIDTH_OPTIONS,
  // reaviz `PieArcSeries` `padAngle` · `cornerRadius` · `explode` (2026-12-01).
  "padAngle",
  // reaviz `PieArcSeries` `padRadius` (3단계 D4a).
  "padRadius",
  "cornerRadius",
  "explode",
  // reaviz `PieArcSeries` `displayAllLabels` (2026-12-01 2번 묶음).
  "displayAllLabels",
];

const SCATTER_OPTIONS: readonly (keyof ChartProps & string)[] = [
  "sizeRange",
  "dotRing",
  "includeZero",
  "fit",
  "quadrants",
  // reaviz `ScatterPoint` `size` · `glow` (2026-12-01).
  "dotRadius",
  ...GLOW_OPTIONS,
  // 말줄임 · 회전은 범주 글자만 — 산점도 x 는 늘 숫자 · 시간 축이다 (`presentation.ts` 범주 → linear).
  ...AXIS_OPTIONS.filter(
    (key) => key !== "ellipsisLength" && key !== "tickRotation",
  ),
];

/** ADR-352 Phase 6 — 값을 색 단계로 나누는 종류 · 평면 지도의 공용 옵션. */
const STEP_OPTIONS: readonly (keyof ChartProps & string)[] = [
  "colorSteps",
  "colorEdges",
];
/** 색 단계 수의 상한 — 색을 칠하는 종류는 단계 역할 넷, 등고선은 선의 수다. 그림과 패널이 같이 쓴다. */
export const chartColorStepsMax = (type: ChartProps["chartType"]) =>
  type === "density2d" ? 16 : 4;
const FLAT_MAP_OPTIONS: readonly (keyof ChartProps & string)[] = [
  "projection",
  "mapRegion",
  "graticule",
  "mapZoom",
];

/**
 * ADR-306 Phase 6 — 공통 옵션: 강조 (`highlight`) 는 강조할 항목이 있는 종류 전부 (gauge 는 값 하나라 없다
 * — ztd 도 없다). 범위 선택 · 동기화는 범주 축이 있는 line · area · bar · candlestick (실행 상태라 scene
 * 은 그대로 — 패널에 보이고 Preview · Publish 가 읽는다).
 */
// meter 도 값 하나, sonar 는 한 색 막대 (reaviz `SonarChart` — 강조할 항목 없음, 2026-12-01).
const NO_HIGHLIGHT: ReadonlySet<ChartType> = new Set([
  "gauge",
  "meter",
  "sonar",
  "radialScatter",
  // reaviz `RadialBarSeries` 도 강조가 없다 (한 시리즈 = 한 색, 5단계 D6).
  "radialColumn",
  "venn",
  // 표시점은 한 색 (reaviz `MapMarker` — 강조할 항목 없음).
  "map",
  // ADR-352 Phase 6 — 강조는 가리킴이 한다.
  "ecdf",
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

/**
 * 범례 · 값 이름표를 그리는 family 종류 (2026-11-16 /fix). 시리즈 7 종은 전부 읽어 여기 적지 않는다 (binding
 * `visibleWhen` 이 시리즈 종류를 따로 더한다). 나머지 family 는 그리지 않는다 — 기본값도 `showLegend: false` 다.
 * 범례를 그리는 종류는 자리 (`legendPosition`) 도 읽는다 (`placeLegend`).
 */
export const LEGEND_FAMILY: ReadonlySet<ChartType> = new Set([
  // `color` 로 나눈 묶음 (ADR-352 Phase 7-B).
  "box",
  "beeswarm",
  // 묶음이 둘일 때의 이름 (ADR-352 Phase 7).
  "histogram",
  "radialArea",
  "radialScatter",
  "radialColumn",
  "dumbbell",
  "segmented",
  "marimekko",
  "stream",
  "skyline",
  "heatmap",
  "waffle",
  "funnel",
  "sankey",
  "calendar",
  "ecdf",
  "hexbin",
  "density2d",
  "vectorField",
  "nodeLink",
  "choropleth",
  "bubbleMap",
  "routeMap",
  "globe",
]);

const VALUE_LABEL_FAMILY: ReadonlySet<ChartType> = new Set([
  "gauge",
  "dumbbell",
  "lollipop",
  "pareto",
  "waterfall",
  "bump",
  "slope",
  "skyline",
  "histogram",
  "heatmap",
  "parallel",
  "treemap",
  "sunburst",
  "sankey",
  "chord",
  "bubble",
  // 열 값 글자 (reaviz `FunnelAxisLabel` `showValue`).
  "funnel",
  // 값 칸 (reaviz `BarListSeries` `valuePosition`).
  "barList",
  // 영역 값 (reaviz `VennLabel`).
  "venn",
  // 표식 · 노드의 이름.
  "map",
  "nodeTree",
  "nodeLink",
  "vectorField",
  "choropleth",
  "bubbleMap",
  "routeMap",
  "globe",
  // ADR-352 Phase 7 — 칸의 백분율 · 이름과 값.
  "marimekko",
  "meter",
]);

/**
 * 격자 (`gridLine`) 를 읽는 family 종류 — 패널 「Grid」 칸이 보인다 (2026-12-01 차등 오라클에 격자 후보를 넣자
 * 그리는데 칸이 없던 9 종이 드러났다). funnel 은 자기 options 로 (단계 경계선).
 */
const GRID_FAMILY: ReadonlySet<ChartType> = new Set([
  "lollipop",
  "pareto",
  "waterfall",
  "marimekko",
  "histogram",
  "box",
  "beeswarm",
  "ridgeline",
  "candlestick",
  "ecdf",
  "hexbin",
  "density2d",
  "vectorField",
]);

function commonOptions(
  row: Pick<ChartKind, "chartType" | "options">,
): (keyof ChartProps & string)[] {
  return [
    ...(GRID_FAMILY.has(row.chartType) ? (["gridLine"] as const) : []),
    ...(CHART_GRID_FADE_FAMILY.has(row.chartType)
      ? (["gridFade"] as const)
      : []),
    ...(NO_HIGHLIGHT.has(row.chartType) ? [] : ["highlight" as const]),
    ...(CHART_BRUSH_TYPES.has(row.chartType)
      ? (["brush", "zoomControls", "rangePresets"] as const)
      : []),
    ...(CHART_SYNC_TYPES.has(row.chartType)
      ? (["syncId", "syncRange"] as const)
      : []),
    // ADR-352 Phase 4 — 실시간 · 바탕 무늬.
    ...(CHART_LIVE_TYPES.has(row.chartType)
      ? (["liveMode", "livePause"] as const)
      : []),
    ...(CHART_HISTORY_TYPES.has(row.chartType)
      ? (["liveCount", "liveSeconds"] as const)
      : []),
    ...(["line", "area", "bar", "choropleth"].includes(row.chartType)
      ? (["plotPattern"] as const)
      : []),
    ...(row.chartType === "heatmap" ? (["cellWidth"] as const) : []),
    // ADR-352 Phase 1-C — 가리킴 표시 · 툴팁 자리 (미지정 = 지금 표시). 읽는 종류는 `hoverKinds.ts` 한 곳 — scene ·
    //   DOM host 의 판정과 같은 목록이다.
    ...(chartReadsHoverStyle(row.chartType) ? (["hoverStyle"] as const) : []),
    ...(CHART_TOOLTIP_PLACEMENT_TYPES.has(row.chartType) ||
    CHART_PILL_FAMILY.has(row.chartType)
      ? (["tooltipPlacement"] as const)
      : []),
    // ADR-352 Phase 2 — 가리킴 표시의 독립 설정 · 상세 툴팁 (미지정 = 지금 표시).
    ...(CHART_GUIDE_TYPES.has(row.chartType)
      ? (["guideLine", "guideWidth"] as const)
      : []),
    ...(CHART_HOVER_POINT_TYPES.has(row.chartType)
      ? (["hoverPoint"] as const)
      : []),
    ...(CHART_AXIS_BADGE_TYPES.has(row.chartType)
      ? (["axisBadge"] as const)
      : []),
    ...(CHART_COMPARE_TYPES.has(row.chartType)
      ? (["tooltipCompare"] as const)
      : []),
    ...(CHART_SHARE_TYPES.has(row.chartType)
      ? (["tooltipShare"] as const)
      : []),
    ...(CHART_CENTER_VALUE_TYPES.has(row.chartType)
      ? (["centerValue"] as const)
      : []),
    ...(row.chartType === "scatter" ? (["jitter"] as const) : []),
    ...(CHART_LEGEND_VALUE_TYPES.has(row.chartType)
      ? (["legendValues"] as const)
      : []),
    ...(CHART_LEGEND_BAR_TYPES.has(row.chartType)
      ? (["legendBar"] as const)
      : []),
    ...(row.chartType === "line" || row.chartType === "area"
      ? (["gainLabel", "lossLabel"] as const)
      : []),
    ...(row.options.includes("annotations") ? (["groupEvents"] as const) : []),
    ...(row.chartType === "dumbbell" ? (["valueLabelEnds"] as const) : []),
    ...(row.chartType === "pie" ? (["pieSpan"] as const) : []),
    "hintText",
    "tooltipFields",
    "tooltipPin",
    "tooltipMotion",
    // ADR-352 Phase 5 — 표 · 내려받기는 모든 종류, 드릴다운은 계층만.
    "tableView",
    "exportAs",
    "exportScale",
    ...(CHART_DRILL_TYPES.has(row.chartType)
      ? ([
          "drillDown",
          "drillDepth",
          "branchLegend",
          "legendPosition",
          "legendValues",
        ] as const)
      : []),
    ...(LEGEND_FAMILY.has(row.chartType)
      ? (["showLegend", "legendPosition"] as const)
      : []),
    ...(VALUE_LABEL_FAMILY.has(row.chartType)
      ? (["showValueLabels"] as const)
      : []),
  ];
}

/**
 * ADR-352 Phase 7-B — P1 로 배정한 예제의 모양 설정. 종류마다 읽는 것만 (비면 지금 그림).
 */
const SHAPE_OPTIONS: Partial<
  Record<ChartType, readonly (keyof ChartProps & string)[]>
> = {
  area: [
    "areaFade",
    "areaPeak",
    "areaBase",
    "valueLabelFit",
    "bandSource",
    "bandPeriod",
    "bandWidth",
    "confidenceLevels",
    "bandFill",
    "bandUpperLine",
    "bandLowerLine",
    "bandCenterLine",
    "secondaryMin",
    "secondaryMax",
    "betterWhen",
    "showLine",
  ],
  bar: [
    "valueLabelFit",
    "barShape",
    "barTrack",
    "colorRamp",
    "secondaryMin",
    "secondaryMax",
    "signColors",
    "baseline",
  ],
  beeswarm: ["itemLayout"],
  box: ["orientation"],
  bump: ["rankOrder"],
  calendar: ["quarterSplit", "weekdayLabels", "legendStyle"],
  candlestick: ["tickLabelAxis", "barPadding", "yAxisPosition"],
  dumbbell: ["itemLayout", "guideBar"],
  funnel: ["gridStripes"],
  gauge: [
    "colorRamp",
    "needle",
    "needleTip",
    "needleLength",
    "gaugeScale",
    "scaleLabels",
    "sectorFill",
    "outerRing",
    "dotRings",
    "centerDisc",
    "bandArc",
    ...GLOW_OPTIONS,
  ],
  histogram: ["stackType"],
  line: [
    "fillAbove",
    "valueLabelFit",
    "bandSource",
    "bandPeriod",
    "bandWidth",
    "confidenceLevels",
    "bandShape",
    "bandFill",
    "bandUpperLine",
    "bandLowerLine",
    "bandCenterLine",
    "secondaryMin",
    "secondaryMax",
    "betterWhen",
    "showLine",
  ],
  meter: ["colorRamp"],
  pie: ["fillPattern", ...GLOW_OPTIONS],
  radar: ["ringLabels", "showLine"],
  radial: ["angleTicks"],
  radialColumn: ["previousPattern"],
  sankey: ["linkColor", "nodeLabelAngle"],
  scatter: [
    "dotBorder",
    "ringGap",
    "ringWidth",
    "secondaryMin",
    "secondaryMax",
  ],
  slope: ["betterWhen"],
  sparkline: ["betterWhen", "shapeGradient"],
  treemap: ["tileLayout", "labelAmount"],
  sunburst: ["labelAmount", "labelInside"],
  waffle: ["cellShape"],
};

function kind(
  chartType: ChartType,
  label: string,
  options: readonly (keyof ChartProps & string)[],
): ChartKind {
  return {
    chartType,
    label,
    options: [
      ...options,
      ...(SHAPE_OPTIONS[chartType] ?? []),
      ...commonOptions({ chartType, options }),
    ],
  };
}

/** 종류마다 한 행 — 순서가 종류 선택지의 순서다. */
export const CHART_KINDS: readonly ChartKind[] = [
  kind(
    "area",
    "Area Chart",
    // reaviz `Line` `strokeWidth` → `lineWidth` (2026-12-01).
    [
      ...LINE_OPTIONS,
      "fillPattern",
      ...GLOW_OPTIONS,
      "lineWidth",
      "dotPosition",
      // 5단계 D5c — reaviz `Line` `gradient` · `showZeroStroke`.
      "lineGradient",
      "showZeroStroke",
      // ADR-352 Phase 1-B — 면 채움의 세로 명암 끄기 (`false` = 균일 채움, 미지정 = 지금 명암).
      "shapeGradient",
      // ADR-352 Phase 1-C — 진행축 끝 흐림 (미지정 = 없음).
      "edgeFade",
      ...AXIS_OPTIONS,
    ],
  ),
  kind("bar", "Bar Chart", [
    "facetColumns",
    "sort",
    ...ANNOTATION_OPTIONS,
    "fillPattern",
    ...GLOW_OPTIONS,
    // reaviz `Bar` · `BarSeries` · `BarLabel` (2026-12-01 — `chartBarStyle`).
    "barRadius",
    ...BAR_CORNER_OPTIONS,
    "barPadding",
    "barGap",
    "guideBar",
    "rangeLines",
    "valueLabelPosition",
    // reaviz `Bar` `minHeight` (2026-12-01 2번 묶음 — Recharts `minPointSize`).
    "barMinHeight",
    // 3단계 D3a — reaviz `LinearAxis` `domain` · `BarSeries` `groupPadding` · `RangeLines` `strokeWidth` · `position`.
    "valueMin",
    "valueMax",
    "groupPadding",
    "rangeLineWidth",
    "rangeLinePosition",
    // ADR-352 Phase 1-B — 막대 채움의 세로 명암 끄기 (`false` = 균일 채움, 미지정 = 지금 명암).
    "shapeGradient",
    ...AXIS_OPTIONS,
    "gridStripes",
  ]),
  kind("line", "Line Chart", [
    ...LINE_OPTIONS,
    ...GLOW_OPTIONS,
    "lineWidth",
    "dotPosition",
    // 5단계 D5c — reaviz `Line` `gradient` · `showZeroStroke`.
    "lineGradient",
    "showZeroStroke",
    // ADR-352 Phase 1-C — 진행축 끝 흐림 (미지정 = 없음).
    "edgeFade",
    ...AXIS_OPTIONS,
  ]),
  kind("pie", "Pie Chart", PIE_OPTIONS),
  kind(
    "radar",
    "Radar Chart",
    // Curve — Monotone 이면 닫힌 곡선 (`radarPath`), 그 밖 (Linear · Step) 은 다각형.
    //   `shapeGradient` — 면 채움의 명암 끄기 (ADR-352 Phase 1-B: `false` = 균일 채움, 미지정 = 지금 명암).
    ["valueMax", "curve", "shapeGradient"],
  ),
  kind("radial", "Radial Chart", [
    "valueMax",
    "centerLabel",
    "centerNote",
    "cornerRadius",
    ...ARC_WIDTH_OPTIONS,
  ]),
  kind("scatter", "Scatter Chart", SCATTER_OPTIONS),
  kind(
    "bubble",
    "Bubble Chart",
    // reaviz `Bubble` 의 `mask` (빗금) · `glow` → `fillPattern` · `glow`.
    // reaviz `Bubble` `gradient` (5단계 D5d).
    ["sort", "fillPattern", ...GLOW_OPTIONS, "shapeGradient"],
  ),
  kind(
    "venn",
    "Venn Diagram",
    // reaviz `VennDiagram` `type` (venn · starEuler) → `vennLayout`, `VennLabel` `labelType` · `showAll` → `vennLabel` ·
    //   `displayAllLabels`, `VennArc` `mask` · `glow` → `fillPattern` · `glow` (4단계 D4b).
    [
      "vennLayout",
      "vennLabel",
      "displayAllLabels",
      "fillPattern",
      ...GLOW_OPTIONS,
    ],
  ),
  kind(
    "wordCloud",
    "Word Cloud",
    // reaviz `WordCloud` `padding` (5단계 D5d).
    ["wordPadding"],
  ),
  kind(
    "map",
    "Map",
    // reaviz `Map` `projection` · `MapMarker` `size`.
    ["projection", "dotRadius"],
  ),
  kind("gauge", "Gauge", [
    "valueMin",
    "valueMax",
    "centerLabel",
    "shape",
    ...ARC_WIDTH_OPTIONS,
    "bands",
    "bandColors",
    // reaviz `RadialGaugeArc` `cornerRadius` (2026-12-01).
    "cornerRadius",
    // reaviz `RadialGauge` `startAngle` · `endAngle` — 모양 Custom Angle 일 때 (4단계 D4d).
    "startAngle",
    "endAngle",
  ]),
  kind("bullet", "Bullet Chart", ["independent"]),
  kind("dumbbell", "Dumbbell Chart", ["sort", "includeZero"]),
  kind(
    "meter",
    "Meter",
    // reaviz `Meter` `min` · `max` · `columns` · `gap` → `valueMin` · `valueMax` · `columns` · `barGap`.
    ["valueMin", "valueMax", "columns", "barGap"],
  ),
  kind("lollipop", "Lollipop Chart", ["orientation", "sort"]),
  kind("segmented", "Segmented Bar", ["shape", "sort"]),
  kind("waffle", "Waffle Chart", [
    "cells",
    "columns",
    "valueMax",
    "showTotal",
    "centerLabel",
  ]),
  kind("funnel", "Funnel Chart", [
    "showRates",
    "rateBase",
    "rateLabel",
    "funnelOrientation",
    "shape",
    "curve",
    "gridLine",
    "stageLabelPosition",
    ...GLOW_OPTIONS,
  ]),
  kind("pareto", "Pareto Chart", [
    "threshold",
    "sort",
    "rankLabels",
    ...FAMILY_BAR_OPTIONS,
    "barPadding",
  ]),
  kind("waterfall", "Waterfall Chart", [
    "startTotal",
    "endTotal",
    "connectors",
    ...FAMILY_BAR_OPTIONS,
    "barPadding",
    "valueLabelPosition",
    // 3단계 D3d — 가로 방향 (reaviz `Bar` `layout`). 기본값에 넣지 않는다 — 저장본 · 새 차트 모두 세로.
    "orientation",
  ]),
  kind(
    "sparkline",
    "Sparkline",
    // reaviz `SparklineChart` · `AreaSparklineChart`: `interpolation` → `curve`, 면 빗금 `mask` → `fillPattern`, `glow`.
    [
      "shape",
      "showTotal",
      "showExtremes",
      "curve",
      "trendColor",
      "signColors",
      "fillPattern",
      ...GLOW_OPTIONS,
    ],
  ),
  kind(
    "barList",
    "Bar List",
    // reaviz `BarList` `sortDirection` → `sort` · `type` → `barListType`, `BarListSeries` `labelPosition` →
    //   `itemLabelPosition` · `valuePosition` (none = `showValueLabels` 꺼짐) → `itemValuePosition` (3단계 D4a).
    ["sort", "barListType", "itemLabelPosition", "itemValuePosition"],
  ),
  kind(
    "radialArea",
    "Radial Area Chart",
    // reaviz `interpolation` (smooth · linear) → `curve`, `startAngle` · `endAngle` · `innerRadius`, `RadialAreaSeries` 의
    //   `area` · `line` · `symbols` · `valueMarkers` → `fillArea` · `showLine` · `lineWidth` · `showDots` · `dotPosition` ·
    //   `referenceLines` (4단계 D4c).
    [
      "curve",
      "shapeGradient",
      "startAngle",
      "endAngle",
      "innerRadius",
      "fillArea",
      "showLine",
      "lineWidth",
      "showDots",
      "dotPosition",
      "referenceLines",
      // ADR-352 Phase 2 — 가운데 합계 · 설명 (radial column 과 같다).
      "showTotal",
      "centerLabel",
      "centerNote",
    ],
  ),
  kind(
    "radialScatter",
    "Radial Scatter Plot",
    // reaviz `RadialScatterPlot` `innerRadius` · `RadialScatterPoint` `size` · `valueMarkers` (4단계 D4c).
    ["innerRadius", "dotRadius", "referenceLines"],
  ),
  kind(
    "radialColumn",
    "Radial Bar Chart",
    // reaviz `RadialBarChart` `innerRadius` · `startAngle` · `endAngle`, `RadialBar` `curved` · `gradient` · `guide`,
    //   `RadialBarSeries` `valueMarkers` → `innerRadius` · `startAngle` · `endAngle` · `curvedBars` · `shapeGradient` ·
    //   `guideBar` · `referenceLines`.
    [
      "innerRadius",
      "startAngle",
      "endAngle",
      "shape",
      "showTotal",
      "centerLabel",
      "centerNote",
      "curvedBars",
      "shapeGradient",
      "guideBar",
      "referenceLines",
    ],
  ),
  kind("sonar", "Sonar Chart", []),
  kind(
    "marimekko",
    "Marimekko Chart",
    // reaviz `MarimekkoBarSeries` `rangeLines` (기본 켬 — 값이 없으면 그린다, binding `defaultWhen`).
    [
      "rangeLines",
      "rangeLineWidth",
      "rangeLinePosition",
      ...FAMILY_BAR_OPTIONS.filter((k) => k !== "barMinHeight"),
      "barGap",
    ],
  ),
  kind("stream", "Streamgraph", ["streamOffset", "reorder", "curve"]),
  kind("bump", "Bump Chart", []),
  kind("slope", "Slope Chart", ["periodLabels"]),
  kind("skyline", "Skyline", ["depth", "wall", "texture", "frontRate"]),
  kind("histogram", "Histogram", [
    "shape",
    "percentiles",
    "threshold",
    "edges",
    "binWidth",
    "bins",
    "log",
    "kde",
    ...FAMILY_BAR_OPTIONS,
  ]),
  kind("box", "Box Plot", ["shape", "outliers", "whiskers", "includeZero"]),
  kind("beeswarm", "Beeswarm", ["dotRadius", "showMedian"]),
  kind("ridgeline", "Ridgeline", ["overlap", "bandwidth", "sort"]),
  kind(
    "heatmap",
    "Heatmap",
    // reaviz `HeatmapSeries` `padding` · `HeatmapCell` `rx` → `cellPadding` (%) · `cellRadius` (px).
    ["legendLabels", "cellPadding", "cellRadius"],
  ),
  kind(
    "calendar",
    "Calendar Heatmap",
    // 칸 간격 = `cellPadding` (%) — reaviz `CalendarHeatmap` `padding` 0.3 (2026-12-01). 그전 px `cellGap` 은 그리지
    //   않는다 — 목록에 남기는 것은 저장된 문서가 그 키로 열리게 하려는 것 (binding accepts = 이 목록, 칸은 숨김).
    [
      "weekStart",
      "calendarView",
      "legendLabels",
      "cellPadding",
      "cellRadius",
      "cellGap",
    ],
  ),
  kind("candlestick", "Candlestick", [
    "movingAverages",
    "valueMin",
    "valueMax",
    "shapeGradient",
    ...ANNOTATION_OPTIONS,
  ]),
  kind("parallel", "Parallel Coordinates", []),
  kind(
    "treemap",
    "Treemap",
    // reaviz `TreeMap` `paddingInner` · `TreeMapLabel` `placement` → `tilePadding` · `tileLabelAlign`.
    // reaviz `TreeMap` `paddingTop` · `paddingOuter` (2026-12-01 2번 묶음).
    [
      "labelKey",
      "sort",
      "tilePadding",
      "tileLabelAlign",
      "tilePaddingTop",
      "tilePaddingOuter",
    ],
  ),
  kind(
    "sunburst",
    "Sunburst",
    // reaviz `SunburstArc` `gradient` (5단계 D5d).
    [...ARC_WIDTH_OPTIONS, "sort", "shapeGradient"],
  ),
  kind(
    "sankey",
    "Sankey Diagram",
    // reaviz `Sankey` `justification` · `labelPosition` → `nodeAlign` · `nodeLabelPosition`.
    // reaviz `SankeyLink` `opacity` · `Sankey` `nodeSort` (2026-12-01 2번 묶음).
    [
      "nodeWidth",
      "nodePadding",
      "nodeAlign",
      "nodeLabelPosition",
      "linkOpacity",
      "nodeSort",
    ],
  ),
  kind("chord", "Chord Diagram", ["padAngle", ...ARC_WIDTH_OPTIONS]),
  // ── ADR-352 Phase 6.
  kind("ecdf", "ECDF Chart", ["percentiles", "fillArea", "lineWidth"]),
  kind("hexbin", "Hexbin Chart", ["cellStat", "hexSize", ...STEP_OPTIONS]),
  kind("density2d", "2D Density Chart", [
    "colorSteps",
    "bandwidth",
    "bandwidthY",
    "showDots",
    "dotRadius",
  ]),
  kind("vectorField", "Vector Field", [
    "coordinates",
    "arrowLength",
    ...STEP_OPTIONS,
  ]),
  kind("nodeTree", "Tree Chart", [
    "treeLayout",
    "openDepth",
    "collapsedNodes",
    "nodeToggle",
  ]),
  kind("nodeLink", "Network Chart", ["moveNodes", "sizeRange", "linkOpacity"]),
  kind("choropleth", "Choropleth Map", [
    ...FLAT_MAP_OPTIONS,
    "cellStat",
    ...STEP_OPTIONS,
    "stripedSeries",
    "landDots",
    "pointerTilt",
    "markerShape",
    "markerPulse",
    "dotRadius",
  ]),
  kind("bubbleMap", "Bubble Map", [...FLAT_MAP_OPTIONS, "sizeRange"]),
  kind("routeMap", "Route Map", [
    ...FLAT_MAP_OPTIONS,
    "sizeRange",
    "dotRadius",
  ]),
  kind("globe", "Globe", [
    "globeTurn",
    "centerLongitude",
    "centerLatitude",
    "graticule",
    "sizeRange",
    "dotRadius",
  ]),
];

/** 모르는 종류는 bar 로 읽는다. */
export function chartKindOf(type: unknown): ChartKind {
  return CHART_KINDS.find((row) => row.chartType === type) ?? CHART_KINDS[1];
}

/** 이 종류가 이 prop 을 읽는가 (역할 — 어느 형태에서든 · 옵션). */
export function chartTypesReading(
  prop: keyof ChartProps & string,
): ChartType[] {
  const byRole = new Set<string>(chartTypesUsingRole(prop));
  return CHART_KINDS.filter(
    (d) => byRole.has(d.chartType) || d.options.includes(prop),
  ).map((d) => d.chartType);
}

/** columns 형태 (값 필드 목록) 를 받는 종류인가 (ADR-312 — 형태 표에서). */
export function chartTypeAcceptsColumns(type: unknown): boolean {
  return chartTypeHasForm(type, "columns");
}

/**
 * ADR-306 — family 종류의 새 prop 전부 (역할 표 + 옵션 — ADR-306 전부터 시리즈 경로가 싣던 prop 제외).
 * binding `propPassthrough` · DOM destructure · Skia allowlist 세 곳이 이 목록 하나를 읽는다 (R2).
 */
const EXISTING_PROP_KEYS: ReadonlySet<string> = new Set([
  ...Object.keys(CHART_DEFAULT_PROPS),
  "color",
  "dataMode",
  "valueFields",
]);

export const CHART_FAMILY_PROP_KEYS: readonly (keyof ChartProps & string)[] = [
  ...new Set([
    ...CHART_ROLE_KEYS,
    ...CHART_KINDS.flatMap((d) => d.options),
    // ADR-328 — 레이어 목록 (역할도 descriptor 옵션도 아니다 — 묶음 표 `layerGroups.ts` 가 받는 종류를 정한다).
    "layers" as const,
  ]),
].filter((key) => !EXISTING_PROP_KEYS.has(key));

/** ADR-306 — 패널의 필드 지정 칸으로 승격되는 역할 prop (field 하나짜리 — 역할 표 순서). */
export const CHART_FIELD_ROLE_KEYS: readonly string[] = CHART_ROLE_DEFS.filter(
  (def) => def.kind === "field",
).map((def) => def.key);

/** 나눈 차트가 받지 않는 것 — 그림 영역 하나를 전제한 구간 · 겹침 · 선택. */
const NOT_FACETED = [
  "layers",
  "brush",
  "zoomControls",
  "rangePresets",
  "syncRange",
  "selectionMode",
  "legendToggle",
  "budgetOverflow",
] as const;

/** ADR-306 — family props 만 골라낸다 (DOM · Skia 전달 — 미설정 키는 싣지 않는다). */
export function pickChartFamilyProps(
  props: Readonly<Record<string, unknown>>,
): Partial<ChartProps> {
  const out: Record<string, unknown> = {};
  for (const key of CHART_FAMILY_PROP_KEYS)
    if (props[key] !== undefined) out[key] = props[key];
  return out as Partial<ChartProps>;
}

/**
 * 나눈 차트 (`facetField`) 가 받지 않는 설정을 뺀 props — 두 consumer 가 읽기 전에 한 번 부른다. 데이터 파일의 차트는 나누지
 * 않는다 (원행을 가리키는 자리가 그림 영역 하나다). 나누지 않는 차트는 같은 객체다.
 */
export function chartFacetProps<T extends object>(props: T): T {
  const read = props as Readonly<Record<string, unknown>>;
  if (!read.facetField || !CHART_FACET_TYPES.has(read.chartType as string))
    return props;
  const out: Record<string, unknown> = { ...read };
  for (const key of read.dataAsset ? ["facetField"] : NOT_FACETED)
    delete out[key];
  return out as T;
}

/**
 * funnel 의 그려지는 방향 — `funnelOrientation` 이 있으면 그 값, 없으면 저장본의 모양으로 (Area · Layered 가로,
 * 그 밖 — 모양 값 없음 · 그전 막대 — 세로). 그리기 (`funnelFlowScene`) 와 패널 쓰기 (`pinFunnelOrientation`) 가
 * 같이 읽는다.
 */
export function chartFunnelOrientation(
  props: Readonly<{ shape?: unknown; funnelOrientation?: unknown }>,
): ChartOrientation {
  if (
    props.funnelOrientation === "horizontal" ||
    props.funnelOrientation === "vertical"
  )
    return props.funnelOrientation;
  return props.shape === "area" || props.shape === "layered"
    ? "horizontal"
    : "vertical";
}

export function resolveChartAnimation(
  props: Partial<ChartProps>,
): Required<
  Pick<
    ChartProps,
    | "isAnimationActive"
    | "animationBegin"
    | "animationDuration"
    | "animationEasing"
  >
> {
  const duration = (value: unknown, fallback: number): number =>
    typeof value === "number" && Number.isFinite(value) && value >= 0
      ? value
      : fallback;
  const easings: readonly ChartAnimationEasing[] = [
    "linear",
    "ease",
    "ease-in",
    "ease-out",
    "ease-in-out",
  ];
  return {
    isAnimationActive: props.isAnimationActive === true,
    animationBegin: duration(props.animationBegin, 0),
    animationDuration: duration(props.animationDuration, 600),
    animationEasing: easings.includes(props.animationEasing!)
      ? props.animationEasing!
      : "ease-out",
  };
}
