import { CHART_ARC_WIDTH_DEFAULT, isChartArcWidthType } from "./arcWidth";
import { CHART_DEFAULT_PROPS } from "./metrics";
import { CHART_BRUSH_TYPES } from "./brushKinds";
import { CHART_GRID_FADE_FAMILY } from "./gridFadeKinds";
import {
  CHART_HOVER_STYLE_TYPES,
  CHART_TOOLTIP_PLACEMENT_TYPES,
} from "./hoverKinds";

export { chartBrushMode, chartSyncGroup } from "./brushKinds";
import type {
  ChartProps,
  ChartType,
  ChartRow,
  ChartAnimationEasing,
  ChartFamilyId,
  ChartOrientation,
} from "./types";
import { chartFamilyOf, isFamilyChartType } from "./types";
import { getChartFamily, loadChartFamily } from "./families/registry";
import {
  standardizeChartSample,
  CHART_ROLE_DEFS,
  CHART_ROLE_KEYS,
  chartForms,
  chartTypeHasForm,
  chartTypesUsingRole,
} from "./roles";
import type { ChartForm } from "./roles";
// (타입만 — 레이어 모듈의 값은 첫 화면 번들에 싣지 않는다, ADR-328 HC4.)
import type { ChartLayer } from "./layers";

/**
 * 프리셋/종류 변경 patch — **시각 props 만**. ADR-210 의 표시 설정 (모드·필드·시리즈·
 * 형식) 은 프리셋이 덮어쓰지 않는다 (breakdown §2.3 4).
 */
type VisualPatch = Partial<
  Omit<
    ChartProps,
    | "dataMode"
    | "valueFields"
    | "seriesConfig"
    | "valueFormat"
    | "valueLocale"
    | "valueFractionDigits"
    | "valueCurrency"
    | "valuePercentUnit"
  >
>;
export interface ChartPreset {
  id: string;
  label: string;
  /**
   * 고르면 쓰는 값. `layers` (ADR-328 Decision 15) 는 모든 프리셋에 있다 — 레이어 없는 프리셋은 `undefined` (지운다).
   * 레이어 프리셋의 값 필드는 비어 있다: Chart 마다 다르므로 고를 때 채운다 (`chartPresetPatch`).
   */
  patch: VisualPatch;
}
export interface ChartDescriptor {
  paletteId: string;
  chartType: ChartType;
  /** ADR-306 — null = 시리즈 격자 종류 (기존 7). */
  family: ChartFamilyId | null;
  /**
   * ADR-312 — 입력 형태 (역할 집합). 기존 9 항목 포함 36 항목 전부 역할 표 (`roles.ts`) 에서 — 형태가 둘
   * 이상이면 `dataMode` 가 고른다.
   */
  forms: readonly ChartForm[];
  /** ADR-306 — 모양 · 옵션 prop (패널 Content). 전달 목록에 들어간다. */
  options: readonly (keyof ChartProps & string)[];
  label: string;
  icon: string;
  searchLabels: readonly string[];
  defaults: VisualPatch;
  /** ADR-306 Phase 5 — 새로 만들 때만 싣는 값 (프리셋 판정에 쓰지 않는다 — 기존 저장본의 표시 유지). */
  initial?: VisualPatch;
  presets: readonly ChartPreset[];
}

function withInitial(
  row: ChartDescriptor,
  initial: VisualPatch,
): ChartDescriptor {
  return { ...row, initial };
}

/** pie · donut 새 차트 — 바깥 이름표 켜기 · 조각 이름 (reaviz `PieChart` 기본, 2026-12-01). */
/**
 * 새 차트는 범례를 켜고 시작한다 (사용자 결정 2026-12-26). 프리셋 값에는 넣지 않는다 — 범례를 끈 저장 차트가
 * 「Custom」 으로 읽히지 않는다.
 */
const LEGEND_INITIAL: VisualPatch = { showLegend: true };
const PIE_INITIAL: VisualPatch = {
  showValueLabels: true,
  labelKey: "category",
  // ADR-352 Phase 1-C — 가리킨 조각만 선명하게 (바깥으로 옮기고 나머지를 흐린다).
  hoverStyle: "spotlight",
};

/**
 * line · area 새 차트 — 진행축 양끝 흐림 (ADR-352 Phase 1-C, 사용자 결정 2026-12-25: 참조 line · area 의 가장 큰
 * 차이). 저장 키 `edgeFade` 의 미지정은 흐림 없음이라 기존 저장본은 그대로다 — 새로 만들 때만 싣는다.
 */
const EDGE_FADE_INITIAL: VisualPatch = { edgeFade: "both" };

/**
 * 직교 4 종 (line · area · bar · scatter) 새 차트 — 가로 격자선의 좌우 끝 흐림 (ADR-352 Phase 1-C, 사용자 결정
 * 2026-12-25 「shadcn 과 동일하게」: 참조는 격자가 있는 모든 차트에 건다). 저장 키 `gridFade` 의 미지정은 흐림 없음이라
 * 기존 저장본은 그대로다 — 새로 만들 때만 싣는다.
 */
const GRID_FADE_INITIAL: VisualPatch = { gridFade: true };

/**
 * 새 직교 축 차트의 값 눈금 상한 (사용자 결정 2026-12-26 — 삽입 크기에서 31 개였다). 저장 키 `tickDensity` 의 미지정은
 * 눈금 간격 px 로만이라 기존 저장본은 그대로다 — 새로 만들 때만 싣는다.
 */
const TICK_DENSITY_INITIAL: VisualPatch = { tickDensity: "few" };

/**
 * 새 차트의 가리킴 표시 (ADR-352 Phase 1-C — 참조의 마우스 오버: 가리킨 것만 선명, 툴팁은 위쪽 고정). 저장 키
 * `hoverStyle` · `tooltipPlacement` 의 미지정은 지금 표시라 기존 저장본은 그대로다 — 새로 만들 때만 싣는다.
 */
const SPOTLIGHT_INITIAL: VisualPatch = { hoverStyle: "spotlight" };
const SPOTLIGHT_TOP_INITIAL: VisualPatch = {
  ...SPOTLIGHT_INITIAL,
  tooltipPlacement: "top",
};

/** 레이어 프리셋의 항목 — 값 필드는 비워 둔다 (`chartPresetPatch` 가 채운다). */
const PRESET_LAYER = (id: string, type: ChartLayer["type"]) =>
  ({ id, type, value: "" }) as ChartLayer;

function descriptor(
  chartType: ChartType,
  label: string,
  icon: string,
  searchLabels: string[],
  defaults: VisualPatch,
  extras: Array<[string, string, VisualPatch]>,
  defaultLabel = "Default",
  options: readonly (keyof ChartProps & string)[] = [],
  paletteId = `chart-${chartType}`,
): ChartDescriptor {
  return {
    paletteId,
    chartType,
    family: chartFamilyOf(chartType),
    forms: chartForms(chartType),
    options,
    label,
    icon,
    searchLabels,
    defaults,
    presets: [
      {
        id: "default",
        label: defaultLabel,
        patch: { ...defaults, layers: undefined },
      },
      ...extras.map(([id, name, patch]) => ({
        id,
        label: name,
        patch: { ...defaults, layers: undefined, ...patch },
      })),
    ],
  };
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
  "valueMin",
  "valueMax",
  "includeZero",
  "connectNulls",
  "endLabels",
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

const cartesian = {
  orientation: "vertical",
  stackType: "dodged",
  showAxis: true,
  gridLine: "dashed",
} as const;
const { stackType: _lineIgnoresStack, ...lineCartesian } = cartesian;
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
]);
/**
 * 범례 · 값 이름표를 그리는 family 종류 (2026-11-16 /fix). 시리즈 7 종은 전부 읽어 여기 적지 않는다 (binding
 * `visibleWhen` 이 시리즈 종류를 따로 더한다). 나머지 family 는 그리지 않는다 — 기본값도 `showLegend: false` 다.
 * 범례를 그리는 종류는 자리 (`legendPosition`) 도 읽는다 (`placeLegend`).
 */
const LEGEND_FAMILY: ReadonlySet<ChartType> = new Set([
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
]);
const TOP_LEGEND_FAMILY: ReadonlySet<ChartType> = new Set(
  [...LEGEND_FAMILY].filter((type) => type !== "segmented"),
);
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
]);

function withCommonOptions(row: ChartDescriptor): ChartDescriptor {
  const extra: (keyof ChartProps & string)[] = [
    ...(GRID_FAMILY.has(row.chartType) ? (["gridLine"] as const) : []),
    ...(CHART_GRID_FADE_FAMILY.has(row.chartType)
      ? (["gridFade"] as const)
      : []),
    ...(NO_HIGHLIGHT.has(row.chartType) ? [] : ["highlight" as const]),
    ...(CHART_BRUSH_TYPES.has(row.chartType)
      ? (["brush", "syncId"] as const)
      : []),
    // ADR-352 Phase 1-C — 가리킴 표시 · 툴팁 자리 (미지정 = 지금 표시). 읽는 종류는 `hoverKinds.ts` 한 곳 — scene ·
    //   DOM host 의 판정과 같은 목록이다.
    ...(CHART_HOVER_STYLE_TYPES.has(row.chartType)
      ? (["hoverStyle"] as const)
      : []),
    ...(CHART_TOOLTIP_PLACEMENT_TYPES.has(row.chartType)
      ? (["tooltipPlacement"] as const)
      : []),
    ...(LEGEND_FAMILY.has(row.chartType)
      ? (["showLegend", "legendPosition"] as const)
      : []),
    ...(VALUE_LABEL_FAMILY.has(row.chartType)
      ? (["showValueLabels"] as const)
      : []),
  ];
  // 범례를 위에 그리던 종류는 새로 만들 때 위로 둔다 (ztd 와 같은 자리 — 프리셋 판정에는 쓰지 않는다).
  //   segmented 의 목록은 막대 아래 (기본 bottom) 그대로다.
  if (TOP_LEGEND_FAMILY.has(row.chartType))
    row = withInitial(row, { ...row.initial, legendPosition: "top" });
  if (CHART_GRID_FADE_FAMILY.has(row.chartType))
    row = withInitial(row, { ...row.initial, ...GRID_FADE_INITIAL });
  return extra.length === 0
    ? row
    : { ...row, options: [...row.options, ...extra] };
}

export const CHART_DESCRIPTORS: readonly ChartDescriptor[] = [
  withInitial(
    descriptor(
      "area",
      "Area Chart",
      "ChartArea",
      ["영역", "영역 차트", "面積"],
      { ...cartesian, curve: "monotone", showDots: false },
      [
        ["linear", "Linear", { curve: "linear" }],
        ["step", "Step", { curve: "step" }],
        ["stacked", "Stacked", { stackType: "stacked" }],
        ["expand", "Stacked 100%", { stackType: "expand" }],
      ],
      "Default",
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
    {
      ...EDGE_FADE_INITIAL,
      ...GRID_FADE_INITIAL,
      ...SPOTLIGHT_TOP_INITIAL,
      ...TICK_DENSITY_INITIAL,
    },
  ),
  withInitial(
    descriptor(
      "bar",
      "Bar Chart",
      "BarChart3",
      ["막대", "막대 차트", "棒"],
      { ...cartesian, colorBy: "series" },
      [
        ["horizontal", "Horizontal", { orientation: "horizontal" }],
        ["stacked", "Stacked", { stackType: "stacked" }],
        ["expand", "Stacked 100%", { stackType: "expand" }],
        // ADR-328 Decision 15 — 막대 위에 선 (범주마다 값의 합). 값 필드는 고를 때 Chart 의 것으로.
        ["bar-line", "Bar + Line", { layers: [PRESET_LAYER("L1", "line")] }],
      ],
      "Default",
      [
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
      ],
    ),
    {
      ...GRID_FADE_INITIAL,
      ...SPOTLIGHT_TOP_INITIAL,
      ...TICK_DENSITY_INITIAL,
    },
  ),
  withInitial(
    descriptor(
      "line",
      "Line Chart",
      "ChartLine",
      ["선", "선 차트", "꺾은선", "折れ線"],
      // `stackType` 은 빼고 둔다 — line 은 읽지 않는다 (layout.ts 누적 모드). 프리셋 patch 에 있으면 숨은
      //   저장값이 「Custom」 판정을 만들고 프리셋 적용이 그 값을 덮어쓴다. 새 차트는 `chartCreateBase` 가 채운다.
      { ...lineCartesian, curve: "monotone", showDots: false },
      [
        ["linear", "Linear", { curve: "linear" }],
        ["step", "Step", { curve: "step" }],
        ["dots", "Dots", { showDots: true }],
      ],
      "Default",
      [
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
      ],
    ),
    {
      ...EDGE_FADE_INITIAL,
      ...GRID_FADE_INITIAL,
      ...SPOTLIGHT_TOP_INITIAL,
      ...TICK_DENSITY_INITIAL,
    },
  ),
  // 바깥 이름표 = 조각 이름 (reaviz `PieArcSeries` `label={<PieArcLabel />}` · 글자 = key — 2026-12-01 기본값
  //   맞추기). 켜기 · 내용의 기본값은 모든 종류가 같이 쓰므로 (binding) 새 차트에만 싣는다 (`initial`).
  withInitial(
    descriptor(
      "pie",
      "Pie Chart",
      "ChartPie",
      ["원형", "파이", "도넛", "円"],
      {
        // 호 두께 (`arcWidth.ts`) — Full = 구멍 없음, 도넛 = Medium (반지름의 40 % — 그전 구멍 60 %).
        arcWidth: "full",
        stackType: "dodged",
        showTotal: false,
        showAxis: false,
        gridLine: "none",
      },
      [
        ["donut", "Donut", { arcWidth: "medium" }],
        ["donut-total", "Donut Total", { arcWidth: "medium", showTotal: true }],
      ],
      "Default",
      PIE_OPTIONS,
    ),
    PIE_INITIAL,
  ),
  // ADR-306 Phase 5 — 제공 항목 donut (§2.1 #05): pie 의 프리셋 행 (같은 chartType · 다른 기본값).
  withInitial(
    descriptor(
      "pie",
      "Donut Chart",
      "Donut",
      ["도넛", "도넛 차트", "합계 가운데", "ドーナツ"],
      {
        arcWidth: "medium",
        stackType: "dodged",
        showTotal: true,
        centerLabel: "Total",
        showAxis: false,
        gridLine: "none",
      },
      [],
      "Default",
      PIE_OPTIONS,
      "chart-donut",
    ),
    PIE_INITIAL,
  ),
  // 새 radar · radial area 는 균일 채움 — 겹친 면 아래 계열과 격자가 읽힌다 (ADR-352 G-Visual).
  withInitial(
    descriptor(
      "radar",
      "Radar Chart",
      "Radar",
      ["방사형", "레이더", "レーダー"],
      {
        gridType: "polygon",
        showAxis: true,
        gridLine: "dashed",
        showSpokes: true,
        gridRings: 0,
        fillGrid: false,
        fillArea: true,
        // 꼭짓점 점 · 곧은 변 (ADR-352 — 참조 `radar-default`. 곡선은 축 사이에 없는 값을 그린다).
        showDots: true,
        curve: "linear",
        innerRadius: 0,
      },
      [
        ["circle", "Circle", { gridType: "circle" }],
        ["lines", "Lines Only", { fillArea: false }],
      ],
      "Polygon",
      // Curve — Monotone 이면 닫힌 곡선 (`radarPath`), 그 밖 (Linear · Step) 은 다각형.
      //   `shapeGradient` — 면 채움의 명암 끄기 (ADR-352 Phase 1-B: `false` = 균일 채움, 미지정 = 지금 명암).
      ["valueMax", "curve", "shapeGradient"],
    ),
    { shapeGradient: false },
  ),
  // ADR-306 Phase 5 — 제공 항목 radialBar (§2.1 #07) 는 이 행이다: 새로 만드는 차트는 상한 100 (진행률 —
  //   `initial`), 기존 저장본은 `valueMax` 가 없어 자동 domain 그대로이고 프리셋 표시도 그대로다.
  withInitial(
    descriptor(
      "radial",
      "Radial Chart",
      "Gauge",
      ["라디얼", "반원", "게이지", "放射状"],
      {
        startAngle: 0,
        endAngle: 360,
        // 링은 바깥쪽 띠에 얇게 (reaviz `StackedRadialGauge` — 사용자 결정 2026-11-30): 띠 = 반지름의
        //   40 % (`arcWidth` Medium — 그전 `innerRadius` 60).
        arcWidth: "medium",
        stackType: "dodged",
        showTotal: false,
        showAxis: false,
        gridLine: "none",
      },
      [
        ["stacked", "Stacked", { stackType: "stacked" }],
        ["half", "Half", { startAngle: -90, endAngle: 90 }],
        ["total", "Total", { showTotal: true }],
      ],
      "Default",
      ["valueMax", ...ARC_WIDTH_OPTIONS],
    ),
    { valueMax: 100 },
  ),
  // ADR-217 — 산점도: 행 = 점, x 숫자 (미설정 = linear) 또는 시간. 프리셋 없음.
  withInitial(
    descriptor(
      "scatter",
      "Scatter Chart",
      "ScatterChart",
      ["산점도", "분포", "점", "散布"],
      { ...cartesian, showDots: true },
      [],
      "Default",
      SCATTER_OPTIONS,
    ),
    // 가리킴 강조로 시작한다 (사용자 결정 2026-12-25 「scatter 도 shadcn 과 같게 날짜 묶음으로」) — x 가 시간이면 날짜
    //   묶음 (`chartPointGroupsOn`), 숫자면 가리킨 점 하나의 표식이 커진다. 표본 데이터가 날짜라 시간 스케일로 시작한다
    //   (사용자 요청 2026-12-25 — 놓자마자 날짜 묶음이 보인다. 데이터를 연결하면 `reconcileChartRoles` 가 스케일을 원천의 열에 맞춘다).
    {
      ...GRID_FADE_INITIAL,
      ...SPOTLIGHT_TOP_INITIAL,
      ...TICK_DENSITY_INITIAL,
      dimensionScale: "time" as const,
    },
  ),
  // bubble — 원 채우기 (reaviz `BubbleChart` — 사용자 결정 2026-12-01). 그전에는 scatter 의 프리셋 행 (ADR-306
  //   §2.1 #09 — 점 크기 필드) 이라 산점도와 같은 그림이었다. 저장된 그 차트는 scatter 그대로다.
  descriptor(
    "bubble",
    "Bubble Chart",
    "Bubbles",
    ["버블", "거품", "원 채우기", "バブル"],
    { sort: "none", showValueLabels: true, showLegend: false },
    [["sorted", "Largest First", { sort: "descending" }]],
    "Data Order",
    // reaviz `Bubble` 의 `mask` (빗금) · `glow` → `fillPattern` · `glow`.
    // reaviz `Bubble` `gradient` (5단계 D5d).
    ["sort", "fillPattern", ...GLOW_OPTIONS, "shapeGradient"],
  ),
  // Venn · Word Cloud — reaviz 에만 있던 종류 (network family — 2026-12-01).
  descriptor(
    "venn",
    "Venn Diagram",
    "Blend",
    ["벤", "벤 다이어그램", "교집합", "ベン図"],
    { showValueLabels: true, showLegend: false },
    [["plain", "No Values", { showValueLabels: false }]],
    "Default",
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
  descriptor(
    "wordCloud",
    "Word Cloud",
    "LetterText",
    ["워드 클라우드", "낱말 구름", "키워드", "ワードクラウド"],
    { showLegend: false },
    [],
    "Default",
    // reaviz `WordCloud` `padding` (5단계 D5d).
    ["wordPadding"],
  ),
  // Map — reaviz 에만 있던 종류 (geo family — 2026-12-01). 나라 경계는 world-atlas 110m (geo chunk).
  descriptor(
    "map",
    "Map",
    "Earth",
    ["지도", "세계 지도", "위치", "地図"],
    // 기본 프리셋도 투영을 싣는다 — 없으면 Natural Earth 가 Mercator (기본) 로 판정되고 기본을 다시 골라도 돌아오지
    //   않는다 (Codex 판독 2026-12-01).
    { showLegend: false, projection: "mercator" },
    [["naturalEarth", "Natural Earth", { projection: "naturalEarth" }]],
    "Mercator",
    // reaviz `Map` `projection` · `MapMarker` `size`.
    ["projection", "dotRadius"],
  ),
  // ── ADR-306 kpi family (Phase 2). 계산 · sample 은 family chunk (`families/kpi.ts`). ──
  // 가운데 숫자 세기 = 1 초 (reaviz `Count` `duration` 1 — 사용자 결정 2026-12-01). 세기는 진입 animation 시간을
  //   따르므로 새 gauge 의 시간만 1000 으로 싣는다 (`initial` — 저장된 gauge 는 저장값 그대로, 패널에서 바꾼다).
  withInitial(
    descriptor(
      "gauge",
      "Gauge",
      "Gauge",
      ["게이지", "계기", "KPI", "ゲージ"],
      // `arcWidth` 는 여기 두지 않는다 — 프리셋 patch 에 실리면 모양 프리셋 (Semicircle · Ring) 적용이 고른
      //   두께를 덮어쓴다. 기본 Thin 은 `arcWidth.ts` 의 종류 기본 (패널 기준값도 같은 표).
      // 기본 모양 = Ring (reaviz `RadialGauge` 한 바퀴 — 2026-12-01 기본값 맞추기, 그전 Arc 240°).
      { shape: "ring", showAxis: false, gridLine: "none", showLegend: false },
      [
        ["arc", "Arc", { shape: "arc" }],
        ["semi", "Semicircle", { shape: "semi" }],
        ["ticks", "Ticks", { shape: "ticks" }],
      ],
      "Ring",
      [
        "valueMin",
        "valueMax",
        "centerLabel",
        "shape",
        ...ARC_WIDTH_OPTIONS,
        "bands",
        // reaviz `RadialGaugeArc` `cornerRadius` (2026-12-01).
        "cornerRadius",
        // reaviz `RadialGauge` `startAngle` · `endAngle` — 모양 Custom Angle 일 때 (4단계 D4d).
        "startAngle",
        "endAngle",
      ],
    ),
    { animationDuration: 1000 },
  ),
  descriptor(
    "bullet",
    "Bullet Chart",
    "ChartBarDecreasing",
    ["불릿", "목표 대비", "KPI", "ブレット"],
    { independent: true, showAxis: false, gridLine: "none", showLegend: false },
    [["shared", "Shared Scale", { independent: false }]],
    "Default",
    ["independent"],
  ),
  descriptor(
    "dumbbell",
    "Dumbbell Chart",
    "ChartNoAxesGantt",
    ["덤벨", "전후 비교", "차이", "ダンベル"],
    {
      sort: "descending",
      includeZero: false,
      showAxis: true,
      gridLine: "dashed",
      showLegend: true,
    },
    [["unsorted", "Data Order", { sort: "none" }]],
    "Default",
    ["sort", "includeZero"],
  ),
  // Meter — 칸 진행 막대 (reaviz `Meter` — 사용자 「새 종류 추가」 2026-12-01). 값 모델은 gauge 와 같다.
  descriptor(
    "meter",
    "Meter",
    "BatteryMedium",
    ["미터", "진행", "칸 막대", "メーター"],
    // 칸 수 10 = reaviz `Meter` `columns` 기본 — 기본 프리셋에 실어야 Fine (20) 과 갈린다.
    { showAxis: false, gridLine: "none", showLegend: false, columns: 10 },
    [["fine", "Fine", { columns: 20 }]],
    "Default",
    // reaviz `Meter` `min` · `max` · `columns` · `gap` → `valueMin` · `valueMax` · `columns` · `barGap`.
    ["valueMin", "valueMax", "columns", "barGap"],
  ),
  // ── ADR-306 category family (Phase 3). 계산 · sample 은 family chunk (`families/category/`). ──
  descriptor(
    "lollipop",
    "Lollipop Chart",
    "ChartBarBig",
    ["롤리팝", "막대 대신 점", "순위", "ロリポップ"],
    {
      orientation: "horizontal",
      sort: "descending",
      showValueLabels: true,
      showAxis: false,
      gridLine: "dashed",
      showLegend: false,
    },
    [
      ["vertical", "Vertical", { orientation: "vertical" }],
      ["unsorted", "Data Order", { sort: "none" }],
    ],
    "Default",
    ["orientation", "sort"],
  ),
  descriptor(
    "segmented",
    "Segmented Bar",
    "ChartBarStacked",
    ["비율 막대", "구성비", "100%", "セグメント"],
    { shape: "tall", sort: "descending", showLegend: true },
    [
      ["thin", "Thin", { shape: "thin" }],
      ["bar-only", "Bar Only", { showLegend: false }],
    ],
    "Default",
    ["shape", "sort"],
  ),
  withInitial(
    descriptor(
      "waffle",
      "Waffle Chart",
      "Grid2x2",
      ["와플", "100칸", "비율", "ワッフル"],
      { cells: 100, columns: 10, showTotal: true },
      [["grid-only", "Grid Only", { showTotal: false }]],
      "Default",
      ["cells", "columns", "valueMax", "showTotal", "centerLabel"],
    ),
    LEGEND_INITIAL,
  ),
  descriptor(
    "funnel",
    "Funnel Chart",
    "Funnel",
    ["퍼널", "전환", "이탈", "ファネル"],
    // 기본 = reaviz `FunnelChart` (가로 깔때기 — 사용자 결정 2026-12-01). 방향 (`funnelOrientation`) 과 모양
    //   (`shape` — Area · Layered) 은 따로 고른다 (사용자 2026-12-01 「layered 도 분리해서 양쪽 다」): 세로 = 같은 면을
    //   돌린 역삼각형 (프리셋 「Vertical」 — lollipop 과 같은 방식). 방향 값이 없는 저장본은 모양으로 (Area ·
    //   Layered 가로, 그전 막대 깔때기 세로) — 공용 `orientation` 은 binding 기본값이 있어 쓰지 않는다. reaviz 프로퍼티 → prop: `interpolation` → `curve` (smooth = monotone) ·
    //   `variant: "layered"` → `shape: "layered"` · 경계선 → `gridLine` · `showValue` → `showValueLabels` ·
    //   `position` → `stageLabelPosition` · `glow` → `glow` (`funnelFlowScene`).
    {
      showRates: true,
      rateBase: "previous",
      showLegend: false,
      funnelOrientation: "horizontal",
      shape: "area",
      curve: "monotone",
      // 단계 경계선은 값 격자가 아니라 구분선 — 실선이 기본 (reaviz `FunnelAxisLine`).
      gridLine: "solid",
      showValueLabels: true,
      stageLabelPosition: "split",
    },
    [
      ["first", "vs. First Step", { rateBase: "first" }],
      ["layered", "Layered", { shape: "layered" }],
      ["vertical", "Vertical", { funnelOrientation: "vertical" }],
    ],
    "Default",
    [
      "showRates",
      "rateBase",
      "rateLabel",
      "funnelOrientation",
      "shape",
      "curve",
      "gridLine",
      "stageLabelPosition",
      ...GLOW_OPTIONS,
    ],
  ),
  descriptor(
    "pareto",
    "Pareto Chart",
    "ChartColumnDecreasing",
    ["파레토", "80/20", "누적", "パレート"],
    {
      threshold: 80,
      sort: "descending",
      rankLabels: false,
      showValueLabels: true,
      gridLine: "dashed",
      showLegend: false,
    },
    [["ranks", "Rank Labels", { rankLabels: true }]],
    "Default",
    ["threshold", "sort", "rankLabels", ...FAMILY_BAR_OPTIONS, "barPadding"],
  ),
  descriptor(
    "waterfall",
    "Waterfall Chart",
    "ChartColumnBig",
    ["폭포", "증감", "브리지", "ウォーターフォール"],
    {
      startTotal: true,
      endTotal: false,
      connectors: true,
      showValueLabels: true,
      gridLine: "dashed",
      showLegend: false,
    },
    [["end-total", "End Total", { endTotal: true }]],
    "Default",
    [
      "startTotal",
      "endTotal",
      "connectors",
      ...FAMILY_BAR_OPTIONS,
      "barPadding",
      "valueLabelPosition",
      // 3단계 D3d — 가로 방향 (reaviz `Bar` `layout`). 기본값에 넣지 않는다 — 저장본 · 새 차트 모두 세로.
      "orientation",
    ],
  ),
  // 곡선 기본 (reaviz `SparklineChart` `interpolation="smooth"`) 은 새로 만들 때만 싣는다 (`initial`) — 프리셋 patch 에
  //   넣으면 `curve` 가 없던 저장본이 모두 「Custom」 으로 보인다.
  withInitial(
    descriptor(
      "sparkline",
      "Sparkline",
      "Activity",
      ["스파크라인", "추세", "작은 선", "スパークライン"],
      {
        shape: "area",
        showTotal: true,
        showExtremes: false,
        showAxis: false,
        gridLine: "none",
        showLegend: false,
      },
      [
        ["line", "Line", { shape: "line" }],
        ["bar", "Bar", { shape: "bar" }],
      ],
      "Area",
      // reaviz `SparklineChart` · `AreaSparklineChart`: `interpolation` → `curve`, 면 빗금 `mask` → `fillPattern`, `glow`.
      [
        "shape",
        "showTotal",
        "showExtremes",
        "curve",
        "fillPattern",
        ...GLOW_OPTIONS,
      ],
    ),
    { curve: "monotone" },
  ),
  // Bar List — 이름 + 가로 막대 목록 (reaviz `BarList` — 사용자 「새 종류 추가」 2026-12-01).
  descriptor(
    "barList",
    "Bar List",
    "ChartBar",
    ["바 리스트", "막대 목록", "순위 목록", "バーリスト"],
    {
      sort: "descending",
      // 값이 없으면 크기를 읽을 수 없다 (ADR-352 G-Visual).
      showValueLabels: true,
      itemLabelPosition: "top",
      showAxis: false,
      gridLine: "none",
      showLegend: false,
    },
    [
      ["inline", "Inline", { itemLabelPosition: "start" }],
      ["unsorted", "Data Order", { sort: "none" }],
    ],
    "Default",
    // reaviz `BarList` `sortDirection` → `sort` · `type` → `barListType`, `BarListSeries` `labelPosition` →
    //   `itemLabelPosition` · `valuePosition` (none = `showValueLabels` 꺼짐) → `itemValuePosition` (3단계 D4a).
    ["sort", "barListType", "itemLabelPosition", "itemValuePosition"],
  ),
  // Radial Area · Radial Scatter — 원 둘레가 범주 축 (reaviz `RadialAreaChart` · `RadialScatterPlot` — 2026-12-01).
  withInitial(
    descriptor(
      "radialArea",
      "Radial Area Chart",
      "Sun",
      ["방사형 영역", "원형 면", "24시간", "ラジアルエリア"],
      { curve: "monotone", showAxis: true, showLegend: true },
      [["linear", "Linear", { curve: "linear" }]],
      "Smooth",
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
      ],
    ),
    { shapeGradient: false },
  ),
  descriptor(
    "radialScatter",
    "Radial Scatter Plot",
    "Target",
    ["방사형 산점도", "원형 점", "시간대 분포", "ラジアル散布"],
    { showAxis: true, showLegend: true },
    [],
    "Default",
    // reaviz `RadialScatterPlot` `innerRadius` · `RadialScatterPoint` `size` · `valueMarkers` (4단계 D4c).
    ["innerRadius", "dotRadius", "referenceLines"],
  ),
  // Radial Column — 범주 = 원 둘레 칸, 값 = 바깥으로 뻗는 막대 (reaviz `RadialBarChart` — 5단계 D6). 우리 `radial`
  //   (값 = 고리의 호) 과 축이 반대다.
  withInitial(
    descriptor(
      "radialColumn",
      "Radial Bar Chart",
      "Flower",
      ["방사형 막대", "원형 막대", "바큇살", "ラジアルバー"],
      {
        showAxis: true,
        curvedBars: false,
        shape: "bar",
        showTotal: false,
      },
      [
        // 점열 + 중앙 합계 (ADR-352 — shadcn `radial-default`).
        ["dots", "Dots", { shape: "dots", showTotal: true }],
        ["curved", "Curved", { curvedBars: true }],
        // ADR-328 Decision 15 — 막대 안쪽에 면 (가운데 ~ 45 %), 막대 끝에 점.
        [
          "hud",
          "Radial HUD",
          {
            layers: [
              { ...PRESET_LAYER("L1", "radialArea"), radius: [0, 45] },
              PRESET_LAYER("L2", "radialScatter"),
            ],
          },
        ],
      ],
      "Default",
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
        "curvedBars",
        "shapeGradient",
        "guideBar",
        "referenceLines",
      ],
    ),
    LEGEND_INITIAL,
  ),
  // Sonar — 가운데에서 위 · 아래로 갈라지는 얇은 막대 (reaviz `SonarChart` — 2026-12-01).
  descriptor(
    "sonar",
    "Sonar Chart",
    "AudioWaveform",
    ["소나", "양방향", "들어옴 나감", "ソナー"],
    { showAxis: false, gridLine: "none", showLegend: false },
    [],
    "Default",
    [],
  ),
  descriptor(
    "marimekko",
    "Marimekko Chart",
    "Columns3",
    ["마리메코", "모자이크", "두 비율", "マリメッコ"],
    { showLegend: true, gridLine: "dashed" },
    [],
    "Default",
    // reaviz `MarimekkoBarSeries` `rangeLines` (기본 켬 — 값이 없으면 그린다, binding `defaultWhen`).
    [
      "rangeLines",
      "rangeLineWidth",
      "rangeLinePosition",
      ...FAMILY_BAR_OPTIONS.filter((k) => k !== "barMinHeight"),
      "barGap",
    ],
  ),
  descriptor(
    "stream",
    "Streamgraph",
    "Waves",
    ["스트림", "흐름", "누적 영역", "ストリーム"],
    {
      streamOffset: "wiggle",
      reorder: true,
      curve: "monotone",
      showLegend: true,
    },
    [["silhouette", "Silhouette", { streamOffset: "silhouette" }]],
    "Wiggle",
    ["streamOffset", "reorder", "curve"],
  ),
  descriptor(
    "bump",
    "Bump Chart",
    "TrendingUpDown",
    ["범프", "순위 변화", "랭킹", "バンプ"],
    { showValueLabels: true, showLegend: false },
    [],
    "Default",
    [],
  ),
  descriptor(
    "slope",
    "Slope Chart",
    "TrendingUp",
    ["슬로프", "두 시점", "전후", "スロープ"],
    { showValueLabels: true, showLegend: false },
    [],
    "Default",
    ["periodLabels"],
  ),
  descriptor(
    "skyline",
    "Skyline",
    "Building2",
    ["스카이라인", "입체 누적", "앞줄 뒷줄", "スカイライン"],
    {
      depth: 0.32,
      wall: true,
      texture: "front",
      frontRate: "label",
      showValueLabels: true,
      showLegend: true,
    },
    [
      ["strip", "Rate Strip", { frontRate: "strip" }],
      ["flat", "No Texture", { texture: "none" }],
    ],
    "Default",
    ["depth", "wall", "texture", "frontRate"],
  ),
  // ── ADR-306 distribution family (Phase 4). 계산 · sample 은 family chunk (`families/distribution/`). ──
  descriptor(
    "histogram",
    "Histogram",
    "ChartColumnIncreasing",
    ["히스토그램", "분포", "구간", "ヒストグラム"],
    {
      shape: "bar",
      showValueLabels: true,
      showAxis: true,
      gridLine: "dashed",
      showLegend: false,
    },
    [
      ["dots", "Dots", { shape: "dots" }],
      ["step", "Step", { shape: "step" }],
    ],
    "Bars",
    [
      "shape",
      "percentiles",
      "threshold",
      "edges",
      "binWidth",
      "bins",
      "log",
      "kde",
      ...FAMILY_BAR_OPTIONS,
    ],
  ),
  descriptor(
    "box",
    "Box Plot",
    "SlidersVertical",
    ["박스 플롯", "상자 수염", "바이올린", "箱ひげ図"],
    { shape: "box", outliers: true, includeZero: false, showLegend: false },
    [
      ["violin", "Violin", { shape: "violin" }],
      ["both", "Box + Violin", { shape: "both" }],
    ],
    "Box",
    ["shape", "outliers", "whiskers", "includeZero"],
  ),
  descriptor(
    "beeswarm",
    "Beeswarm",
    "GripHorizontal",
    ["비스웜", "점 분포", "벌떼", "ビースウォーム"],
    { showMedian: true, showLegend: false },
    [],
    "Default",
    ["dotRadius", "showMedian"],
  ),
  descriptor(
    "ridgeline",
    "Ridgeline",
    "ChartSpline",
    ["릿지라인", "밀도 곡선", "분포 비교", "リッジライン"],
    { overlap: 1.5, sort: "none", showLegend: false },
    [["median", "By Median", { sort: "ascending" }]],
    "Data Order",
    ["overlap", "bandwidth", "sort"],
  ),
  // ── ADR-306 matrix family (Phase 4). 계산 · sample 은 family chunk (`families/matrix/`). ──
  descriptor(
    "heatmap",
    "Heatmap",
    "Grid3x3",
    ["히트맵", "격자 색", "요일 시간", "ヒートマップ"],
    { showLegend: true, showValueLabels: false },
    [["values", "Values", { showValueLabels: true }]],
    "Default",
    // reaviz `HeatmapSeries` `padding` · `HeatmapCell` `rx` → `cellPadding` (%) · `cellRadius` (px).
    ["legendLabels", "cellPadding", "cellRadius"],
  ),
  descriptor(
    "calendar",
    "Calendar Heatmap",
    "CalendarDays",
    ["캘린더 히트맵", "잔디", "일별 활동", "カレンダー"],
    // `calendarView` 를 defaults 에 둬야 프리셋이 서로 배타다 (없으면 월 보기 차트가 「Sunday Start」 로 읽히고, 그 프리셋을
    //   골라도 해 보기로 돌아오지 않는다). 키가 없는 저장 차트는 `getChartPresetId` 가 year 로 읽는다.
    { weekStart: 0, calendarView: "year", showLegend: false },
    [
      ["monday", "Monday Start", { weekStart: 1 }],
      // reaviz `CalendarHeatmap` `view="month"` (7단계 D7).
      ["month", "Month", { calendarView: "month" }],
    ],
    "Sunday Start",
    // 칸 간격 = `cellPadding` (%) — reaviz `CalendarHeatmap` `padding` 0.3 (2026-12-01). 그전 px `cellGap` 은 그리지
    //   않는다 — 목록에 남기는 것은 저장된 문서가 그 키로 열리게 하려는 것 (binding accepts = 이 목록, 칸은 숨김).
    ["weekStart", "calendarView", "cellPadding", "cellRadius", "cellGap"],
  ),
  descriptor(
    "candlestick",
    "Candlestick",
    "ChartCandlestick",
    ["캔들", "봉 차트", "주가", "ローソク足"],
    { gridLine: "dashed", showLegend: false },
    [],
    "Default",
    ["movingAverages", "valueMin", "valueMax", ...ANNOTATION_OPTIONS],
  ),
  descriptor(
    "parallel",
    "Parallel Coordinates",
    "ChartNoAxesCombined",
    ["평행 좌표", "다차원 비교", "사양 비교", "平行座標"],
    { showValueLabels: true, showLegend: false },
    [],
    "Default",
    [],
  ),
  // ── ADR-306 network family (Phase 5). 계산 · sample 은 family chunk (`families/network/`). ──
  descriptor(
    "treemap",
    "Treemap",
    "LayoutDashboard",
    ["트리맵", "면적 비율", "계층", "ツリーマップ"],
    {
      sort: "descending",
      labelKey: "category",
      showValueLabels: true,
      showLegend: false,
    },
    [
      ["share", "Share Only", { labelKey: "value" }],
      ["unsorted", "Data Order", { sort: "none" }],
    ],
    "Default",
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
  descriptor(
    "sunburst",
    "Sunburst",
    "CircleDotDashed",
    ["선버스트", "원형 계층", "고리", "サンバースト"],
    {
      sort: "none",
      arcWidth: "thick",
      showValueLabels: true,
      showLegend: false,
    },
    [
      ["pie", "No Hole", { arcWidth: "full" }],
      ["sorted", "Largest First", { sort: "descending" }],
    ],
    "Default",
    // reaviz `SunburstArc` `gradient` (5단계 D5d).
    [...ARC_WIDTH_OPTIONS, "sort", "shapeGradient"],
  ),
  descriptor(
    "sankey",
    "Sankey Diagram",
    "GitFork",
    ["생키", "흐름", "유입 경로", "サンキー"],
    {
      // reaviz `Sankey` 기본 (2026-12-01 기본값 맞추기 — `links.ts` `SANKEY_NODE_*` 와 같은 값).
      nodeWidth: 15,
      nodePadding: 10,
      showValueLabels: true,
      showLegend: false,
    },
    [["thin", "Thin Nodes", { nodeWidth: 4 }]],
    "Default",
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
  descriptor(
    "chord",
    "Chord Diagram",
    "Orbit",
    ["코드 다이어그램", "주고받음", "관계", "コード"],
    { padAngle: 3, showValueLabels: true, showLegend: false },
    [["tight", "No Gaps", { padAngle: 0 }]],
    "Default",
    ["padAngle", ...ARC_WIDTH_OPTIONS],
  ),
].map(withCommonOptions);

/**
 * ADR-306 Phase 5 — 종류마다 첫 행 (프리셋 행 donut 을 뺀 것). 종류 선택지 ·
 * 종류 수를 세는 곳이 읽는다 — 팔레트 · 생성은 `CHART_DESCRIPTORS` (제공 항목 36).
 */
export const CHART_TYPE_DESCRIPTORS: readonly ChartDescriptor[] =
  CHART_DESCRIPTORS.filter((d) => d.paletteId === `chart-${d.chartType}`);

/** 이 종류가 이 prop 을 읽는가 (역할 — 어느 형태에서든 · 옵션). */
export function chartTypesReading(
  prop: keyof ChartProps & string,
): ChartType[] {
  const byRole = new Set<string>(chartTypesUsingRole(prop));
  return CHART_TYPE_DESCRIPTORS.filter(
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
    ...CHART_DESCRIPTORS.flatMap((d) => d.options),
    // ADR-328 — 레이어 목록 (역할도 descriptor 옵션도 아니다 — 묶음 표 `layerGroups.ts` 가 받는 종류를 정한다).
    "layers" as const,
  ]),
].filter((key) => !EXISTING_PROP_KEYS.has(key));

/** ADR-306 — 패널의 필드 지정 칸으로 승격되는 역할 prop (field 하나짜리 — 역할 표 순서). */
export const CHART_FIELD_ROLE_KEYS: readonly string[] = CHART_ROLE_DEFS.filter(
  (def) => def.kind === "field",
).map((def) => def.key);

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

/**
 * Shape 를 쓰는 patch 에 지금 그려진 방향을 같이 싣는다 — 방향 값이 없는 funnel 은 방향을 모양에서 읽어, 세로
 * 저장본의 Shape 만 Layered 로 바꿔도 가로로 누웠다 (Codex 판독 2026-12-01). 방향이 이미 있거나 patch 가 방향을
 * 쓰면 그대로.
 */
export function pinFunnelOrientation(
  patch: Readonly<Record<string, unknown>>,
  read: (key: string) => unknown,
): Record<string, unknown> {
  if (
    !("shape" in patch) ||
    "funnelOrientation" in patch ||
    read("chartType") !== "funnel" ||
    read("funnelOrientation") !== undefined
  )
    return { ...patch };
  return {
    ...patch,
    funnelOrientation: chartFunnelOrientation({ shape: read("shape") }),
  };
}

export function getChartDescriptor(type: unknown): ChartDescriptor {
  return (
    CHART_DESCRIPTORS.find(
      (d) => d.chartType === type || d.paletteId === type,
    ) ?? CHART_DESCRIPTORS[1]
  );
}

/** 레이어 항목에서 값 필드를 뺀 모양 (프리셋 판정 — 값 필드는 Chart 마다 다르다). */
const layerShape = (layer: unknown): string => {
  if (!layer || typeof layer !== "object") return String(layer);
  const { value: _value, ...rest } = layer as Record<string, unknown>;
  return JSON.stringify(
    Object.entries(rest).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
};
const sameLayers = (preset: unknown, own: unknown): boolean => {
  const a = Array.isArray(preset) ? preset : [];
  const b = Array.isArray(own) ? own : [];
  return (
    a.length === b.length &&
    a.every((layer, i) => layerShape(layer) === layerShape(b[i]))
  );
};

/**
 * 프리셋을 고를 때 쓰는 patch — 레이어 프리셋 (ADR-328 Decision 15) 의 빈 값 필드를 그 Chart 의 값 필드로 채운다
 * (값 열 여러 개면 첫 값 열, 없으면 역할의 기본 열). 레이어 없는 프리셋은 patch 그대로.
 */
export function chartPresetPatch(
  preset: ChartPreset,
  props: { metric?: unknown; dataMode?: unknown; valueFields?: unknown },
): ChartPreset["patch"] {
  const layers = preset.patch.layers;
  if (!layers) return preset.patch;
  const fallback = CHART_ROLE_DEFS.find(
    (def) => def.key === "metric",
  )?.defaultField;
  // 값 열 여러 개 (columns) 인 Chart 는 `metric` 을 쓰지 않는다 — 첫 값 열.
  const own =
    props.dataMode === "columns" && Array.isArray(props.valueFields)
      ? props.valueFields[0]
      : props.metric;
  const metric =
    typeof own === "string" && own !== ""
      ? own
      : typeof fallback === "string"
        ? fallback
        : "value";
  return {
    ...preset.patch,
    layers: layers.map((layer) =>
      layer.value === "" ? { ...layer, value: metric } : layer,
    ),
  };
}

export function getChartPresetId(
  type: ChartType,
  props: Partial<ChartProps>,
): string {
  // `arcWidth` 가 없는 차트는 그 종류의 기본 두께로 읽는다 (scene 과 같은 표) — 값이 없다는 이유로
  //   「Custom」 이 되지 않는다.
  const effective = {
    ...CHART_DEFAULT_PROPS,
    ...props,
    // 기존 Radial Bar 는 curvedBars 가 없으면 곧은 막대다 (radialColumnScene).
    curvedBars: props.curvedBars ?? false,
    ...(type === "radialColumn" ? { shape: props.shape ?? "bar" } : {}),
    ...(isChartArcWidthType(type)
      ? { arcWidth: props.arcWidth ?? CHART_ARC_WIDTH_DEFAULT[type] }
      : {}),
    // calendar 보기 — 7단계 D7 전에 저장된 차트는 키가 없다 (scene 은 `"month"` 가 아니면 해 보기).
    ...(type === "calendar"
      ? { calendarView: props.calendarView ?? "year" }
      : {}),
  };
  return (
    getChartDescriptor(type).presets.find((p) =>
      Object.entries(p.patch).every(([key, value]) =>
        key === "layers"
          ? sameLayers(value, effective.layers)
          : effective[key as keyof ChartProps] === value,
      ),
    )?.id ?? "custom"
  );
}

const legacySample: readonly ChartRow[] = [
  { category: "Mon", value: 12, series: "A" },
  { category: "Tue", value: 30, series: "A" },
  { category: "Wed", value: 18, series: "A" },
  { category: "Thu", value: 24, series: "A" },
  { category: "Mon", value: 20, series: "B" },
  { category: "Tue", value: 8, series: "B" },
  { category: "Wed", value: 25, series: "B" },
  { category: "Thu", value: 14, series: "B" },
];

/**
 * ADR-217 · 352 — 산점도 sample: 주 단위 날짜 8 시점 × 시리즈 2 (두 시리즈가 같은 날짜를 갖는다 — 가리키면 한 날짜의
 * 점이 묶인다, `chartPointGroupsOn`). 새 산점도의 `dimensionScale: "time"` 과 짝이다. ADR-312 결정 3 — 열 이름은 역할의
 * 기본 열 이름 (X = `category`, Y = `value`).
 */
const scatterSample: readonly ChartRow[] = [
  { category: "2026-05-04", value: 12, series: "A" },
  { category: "2026-05-11", value: 20, series: "A" },
  { category: "2026-05-18", value: 8, series: "A" },
  { category: "2026-05-25", value: 25, series: "A" },
  { category: "2026-06-01", value: 17, series: "A" },
  { category: "2026-06-08", value: 28, series: "A" },
  { category: "2026-06-15", value: 22, series: "A" },
  { category: "2026-06-22", value: 31, series: "A" },
  { category: "2026-05-04", value: 6, series: "B" },
  { category: "2026-05-11", value: 14, series: "B" },
  { category: "2026-05-18", value: 18, series: "B" },
  { category: "2026-05-25", value: 11, series: "B" },
  { category: "2026-06-01", value: 24, series: "B" },
  { category: "2026-06-08", value: 16, series: "B" },
  { category: "2026-06-15", value: 30, series: "B" },
  { category: "2026-06-22", value: 19, series: "B" },
];

/**
 * Chart 직접 생성은 기존 bar 기본값, palette 생성은 종류별 기본값을 원자적으로 준다. `paletteId` 는
 * 제공 항목 (ADR-306 Phase 5 — donut · radialBar 는 같은 chartType 의 다른 기본값 행).
 */
/**
 * 생성 props 의 바탕 — 렌더 기본값에서 역할 값 (`dimension` · `metric`) 을 뺀 것. ADR-312 Decision 8 — 원본
 * template 은 역할 값을 들지 않는다 (값이 없는 역할은 기본 열 이름으로 읽힌다). 들면 연결한 원천에 그 열이 없을 때
 * 모든 instance 가 없는 열을 물려받는다.
 */
function chartCreateBase(): Omit<ChartProps, "dimension" | "metric"> {
  const base: Partial<ChartProps> = { ...CHART_DEFAULT_PROPS };
  delete base.dimension;
  delete base.metric;
  return base as Omit<ChartProps, "dimension" | "metric">;
}

export function createChartInitialProps(
  chartType?: ChartType,
  paletteId?: string,
): Omit<ChartProps, "dimension" | "metric"> &
  Partial<Pick<ChartProps, "dimension" | "metric">> & {
    data: ChartRow[];
  } {
  const row =
    paletteId !== undefined
      ? (CHART_DESCRIPTORS.find((d) => d.paletteId === paletteId) ??
        getChartDescriptor(chartType))
      : getChartDescriptor(chartType);
  // ADR-306 — family 종류의 sample 행 · 역할 이름은 family chunk 에 있다 (첫 화면 번들 밖). 생성 경로가
  //   명령 실행 전에 `loadChartFamily` → `sample` · `sampleProps` 로 채운다 (breakdown §4.4).
  if (isFamilyChartType(chartType))
    return {
      ...chartCreateBase(),
      showTooltip: true,
      isAnimationActive: true,
      animationBegin: 0,
      animationDuration: 600,
      animationEasing: "ease-out" as const,
      // 종류의 새 차트 전용 값이 위 공통 값을 이긴다 (gauge 의 `animationDuration` 1000).
      ...row.defaults,
      ...row.initial,
      chartType,
      data: [],
    };
  const fresh = chartType !== undefined;
  const single = chartType === "pie" || chartType === "radial";
  const scatter = chartType === "scatter";
  return {
    ...chartCreateBase(),
    showLegend: true,
    // ADR-312 — 역할 값은 쓰지 않는다: 기본 열 이름 (`category` · `value` · `series` · `size`) 으로 읽힌다.
    ...(fresh
      ? {
          ...row.defaults,
          ...row.initial,
          chartType,
          showTooltip: true,
          isAnimationActive: true,
          animationBegin: 0,
          animationDuration: 600,
          animationEasing: "ease-out" as const,
        }
      : {}),
    data: (scatter ? scatterSample : legacySample)
      .filter((row) => !single || row.series === "A")
      .map((row) => ({ ...row })),
  };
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

/**
 * ADR-306 (R5) — 생성 경로: family 종류는 sample 행 · 역할 이름을 family chunk 에서 받아 initialProps
 * 를 완성한다. **명령 실행 앞에서** 기다린다 — 명령 · store action 은 동기 그대로 (breakdown §4.4).
 * 기존 7 종은 그대로 돌려준다.
 */
export function chartCreationNeedsFamily(
  initialProps: Readonly<Record<string, unknown>> | undefined,
): boolean {
  return (
    isFamilyChartType(initialProps?.chartType) &&
    !(Array.isArray(initialProps?.data) && initialProps.data.length > 0)
  );
}

function withFamilySample(
  initialProps: Readonly<Record<string, unknown>>,
  family: {
    sample: (t: never) => readonly ChartRow[];
    sampleProps: (t: never) => Partial<ChartProps>;
  },
): Record<string, unknown> {
  const type = initialProps.chartType as ChartType;
  // ADR-312 결정 3 — 표본 열은 역할의 기본 열 이름, 그렇게 읽히는 역할 값은 쓰지 않는다 (목록 역할만 남는다).
  const sample = standardizeChartSample(
    type,
    family.sample(type as never),
    family.sampleProps(type as never),
  );
  return {
    ...initialProps,
    ...sample.props,
    data: sample.rows,
  };
}

export async function completeChartCreationProps(
  initialProps: Readonly<Record<string, unknown>>,
): Promise<Record<string, unknown>> {
  if (!chartCreationNeedsFamily(initialProps)) return { ...initialProps };
  const family = await loadChartFamily(chartFamilyOf(initialProps.chartType)!);
  return withFamilySample(initialProps, family);
}

/** 동기판 — family 가 이미 로드됐을 때만 채운다 (Library 표본처럼 기다릴 수 없는 곳). */
/**
 * ADR-328 Decision 15 — 레이어 프리셋의 표본 (Library 카드): 그 종류의 새 차트에 프리셋을 고른 props. family 종류의
 * 표본 행은 family 가 올라온 뒤에 있다 (`completeChartCreationPropsSync` 와 같다 — 그 전에는 행 없는 차트).
 */
export function chartLayerPresetSamples(): {
  key: string;
  label: string;
  props: Record<string, unknown>;
}[] {
  return CHART_DESCRIPTORS.flatMap((row) =>
    row.presets
      .filter((preset) => preset.patch.layers !== undefined)
      .map((preset) => {
        const created = completeChartCreationPropsSync(
          createChartInitialProps(row.chartType, row.paletteId),
        );
        return {
          key: `${row.paletteId}/${preset.id}`,
          label: preset.label,
          props: { ...created, ...chartPresetPatch(preset, created) },
        };
      }),
  );
}

export function completeChartCreationPropsSync(
  initialProps: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  if (!chartCreationNeedsFamily(initialProps)) return { ...initialProps };
  const family = getChartFamily(chartFamilyOf(initialProps.chartType)!);
  return family ? withFamilySample(initialProps, family) : { ...initialProps };
}
