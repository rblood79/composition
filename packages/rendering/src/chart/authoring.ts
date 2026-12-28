import { CHART_ARC_WIDTH_DEFAULT, isChartArcWidthType } from "./arcWidth";
import { CHART_DEFAULT_PROPS } from "./metrics";
import { CHART_GRID_FADE_FAMILY } from "./gridFadeKinds";
import { CHART_PILL_FAMILY, chartReadsHoverStyle } from "./hoverKinds";
import {
  chartFunnelOrientation,
  chartKindOf,
  LEGEND_FAMILY,
} from "./chartKinds";
import type { ChartProps, ChartType, ChartRow, ChartFamilyId } from "./types";
import { chartFamilyOf, isFamilyChartType } from "./types";
import { getChartFamily, loadChartFamily } from "./families/registry";
import { standardizeChartSample, CHART_ROLE_DEFS, chartForms } from "./roles";
import type { ChartForm } from "./roles";
// (읽는 쪽 이름은 `chartKinds.ts` — 여기서는 새로 만들 때의 값만 낸다.)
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

/** pie · donut 새 차트 — 이름은 범례가 맡는다 (참조 `pie-center`). 이름표를 켜면 조각 이름. */
/**
 * 새 차트는 범례를 켜고 시작한다 (사용자 결정 2026-12-26). 프리셋 값에는 넣지 않는다 — 범례를 끈 저장 차트가
 * 「Custom」 으로 읽히지 않는다.
 */
const LEGEND_INITIAL: VisualPatch = { showLegend: true };
const PIE_INITIAL: VisualPatch = {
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
  icon: string,
  searchLabels: string[],
  defaults: VisualPatch,
  extras: Array<[string, string, VisualPatch]>,
  defaultLabel = "Default",
  paletteId = `chart-${chartType}`,
  /** 같은 종류의 둘째 행만 — 첫 행의 이름은 종류표. */
  ownLabel?: string,
): ChartDescriptor {
  const { label, options } = chartKindOf(chartType);
  return {
    paletteId,
    chartType,
    family: chartFamilyOf(chartType),
    forms: chartForms(chartType),
    options,
    label: ownLabel ?? label,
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

const cartesian = {
  orientation: "vertical",
  stackType: "dodged",
  showAxis: true,
  gridLine: "dashed",
} as const;
const { stackType: _lineIgnoresStack, ...lineCartesian } = cartesian;
const TOP_LEGEND_FAMILY: ReadonlySet<ChartType> = new Set(
  [...LEGEND_FAMILY].filter(
    // (funnel · sankey · calendar 는 ADR-352 Phase 2 에서 범례가 생겼다 — 기본 자리 (아래) 그대로.)
    // (ADR-352 Phase 6 의 종류도 참조처럼 아래다.)
    (type) =>
      ![
        "segmented",
        "funnel",
        "waffle",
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
      ].includes(type),
  ),
);

/** 새로 만들 때만 싣는 공통 값 (받는 옵션은 `chartKinds.ts`). */
function withCommonInitial(row: ChartDescriptor): ChartDescriptor {
  // 범례를 위에 그리던 종류는 새로 만들 때 위로 둔다 (ztd 와 같은 자리 — 프리셋 판정에는 쓰지 않는다).
  //   segmented 의 목록은 막대 아래 (기본 bottom) 그대로다.
  if (TOP_LEGEND_FAMILY.has(row.chartType))
    row = withInitial(row, { ...row.initial, legendPosition: "top" });
  if (CHART_GRID_FADE_FAMILY.has(row.chartType))
    row = withInitial(row, { ...row.initial, ...GRID_FADE_INITIAL });
  // 가리킴 강조를 읽는 종류는 강조로 시작한다 (사용자 결정 2026-12-28 — 참조의 모든 종류).
  if (chartReadsHoverStyle(row.chartType) && !row.initial?.hoverStyle)
    row = withInitial(row, {
      ...row.initial,
      ...(CHART_PILL_FAMILY.has(row.chartType)
        ? SPOTLIGHT_TOP_INITIAL
        : SPOTLIGHT_INITIAL),
    });
  return row;
}

export const CHART_DESCRIPTORS: readonly ChartDescriptor[] = [
  withInitial(
    descriptor(
      "area",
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
    ),
    PIE_INITIAL,
  ),
  // ADR-306 Phase 5 — 제공 항목 donut (§2.1 #05): pie 의 프리셋 행 (같은 chartType · 다른 기본값).
  withInitial(
    descriptor(
      "pie",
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
      "chart-donut",
      "Donut Chart",
    ),
    { ...PIE_INITIAL, centerValue: "active" },
  ),
  // 새 radar · radial area 는 균일 채움 — 겹친 면 아래 계열과 격자가 읽힌다 (ADR-352 G-Visual).
  withInitial(
    descriptor(
      "radar",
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
    ),
    // (동심선의 값 — 참조 `radar-default`.)
    { shapeGradient: false, ringLabels: true },
  ),
  // ADR-306 Phase 5 — 제공 항목 radialBar (§2.1 #07) 는 이 행이다: 새로 만드는 차트는 상한 100 (진행률 —
  //   `initial`), 기존 저장본은 `valueMax` 가 없어 자동 domain 그대로이고 프리셋 표시도 그대로다.
  withInitial(
    descriptor(
      "radial",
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
    ),
    // (가운데 합계 — 「Total」 프리셋과 같다. 가리키면 그 고리의 값 — 참조 `ring-default`.)
    { valueMax: 100, showTotal: true, centerValue: "active" },
  ),
  // ADR-217 — 산점도: 행 = 점, x 숫자 (미설정 = linear) 또는 시간. 프리셋 없음.
  withInitial(
    descriptor(
      "scatter",
      "ScatterChart",
      ["산점도", "분포", "점", "散布"],
      { ...cartesian, showDots: true },
      [],
      "Default",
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
    "Bubbles",
    ["버블", "거품", "원 채우기", "バブル"],
    { sort: "none", showValueLabels: true, showLegend: false },
    [["sorted", "Largest First", { sort: "descending" }]],
    "Data Order",
  ),
  // Venn · Word Cloud — reaviz 에만 있던 종류 (network family — 2026-12-01).
  descriptor(
    "venn",
    "Blend",
    ["벤", "벤 다이어그램", "교집합", "ベン図"],
    { showValueLabels: true, showLegend: false },
    [["plain", "No Values", { showValueLabels: false }]],
    "Default",
  ),
  descriptor(
    "wordCloud",
    "LetterText",
    ["워드 클라우드", "낱말 구름", "키워드", "ワードクラウド"],
    { showLegend: false },
    [],
    "Default",
  ),
  // Map — reaviz 에만 있던 종류 (geo family — 2026-12-01). 나라 경계는 world-atlas 110m (geo chunk).
  withInitial(
    descriptor(
      "map",
      "Earth",
      ["지도", "세계 지도", "위치", "地図"],
      // 기본 프리셋도 투영을 싣는다 — 없으면 Natural Earth 가 Mercator (기본) 로 판정되고 기본을 다시 골라도 돌아오지
      //   않는다 (Codex 판독 2026-12-01).
      { showLegend: false, projection: "mercator" },
      [["naturalEarth", "Natural Earth", { projection: "naturalEarth" }]],
      "Mercator",
    ),
    // (표식의 이름 — ADR-352 Phase 6. 저장된 지도는 그대로다.)
    { showValueLabels: true, dotRadius: 5 },
  ),
  // ── ADR-306 kpi family (Phase 2). 계산 · sample 은 family chunk (`families/kpi.ts`). ──
  // 가운데 숫자 세기 = 1 초 (reaviz `Count` `duration` 1 — 사용자 결정 2026-12-01). 세기는 진입 animation 시간을
  //   따르므로 새 gauge 의 시간만 1000 으로 싣는다 (`initial` — 저장된 gauge 는 저장값 그대로, 패널에서 바꾼다).
  withInitial(
    descriptor(
      "gauge",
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
    ),
    { animationDuration: 1000 },
  ),
  descriptor(
    "bullet",
    "ChartBarDecreasing",
    ["불릿", "목표 대비", "KPI", "ブレット"],
    { independent: true, showAxis: false, gridLine: "none", showLegend: false },
    [["shared", "Shared Scale", { independent: false }]],
    "Default",
  ),
  descriptor(
    "dumbbell",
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
  ),
  // Meter — 칸 진행 막대 (reaviz `Meter` — 사용자 「새 종류 추가」 2026-12-01). 값 모델은 gauge 와 같다.
  withInitial(
    descriptor(
      "meter",
      "BatteryMedium",
      ["미터", "진행", "칸 막대", "メーター"],
      // 칸 수 10 = reaviz `Meter` `columns` 기본 — 기본 프리셋에 실어야 Fine (20) 과 갈린다.
      { showAxis: false, gridLine: "none", showLegend: false, columns: 10 },
      [["fine", "Fine", { columns: 20 }]],
      "Default",
    ),
    // (값과 이름 — ADR-352 Phase 7. 저장된 미터는 칸만 그대로다.)
    { showValueLabels: true },
  ),
  // ── ADR-306 category family (Phase 3). 계산 · sample 은 family chunk (`families/category/`). ──
  descriptor(
    "lollipop",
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
  ),
  descriptor(
    "segmented",
    "ChartBarStacked",
    ["비율 막대", "구성비", "100%", "セグメント"],
    { shape: "tall", sort: "descending", showLegend: true },
    [
      ["thin", "Thin", { shape: "thin" }],
      ["bar-only", "Bar Only", { showLegend: false }],
    ],
    "Default",
  ),
  withInitial(
    descriptor(
      "waffle",
      "Grid2x2",
      ["와플", "100칸", "비율", "ワッフル"],
      { cells: 100, columns: 10, showTotal: true },
      [["grid-only", "Grid Only", { showTotal: false }]],
      "Default",
    ),
    // (오른쪽 값 목록이 큰 백분율을 대신한다 — 참조 waffle.)
    {
      ...LEGEND_INITIAL,
      legendPosition: "right",
      legendValues: "value",
      showTotal: false,
    },
  ),
  withInitial(
    descriptor(
      "funnel",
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
    ),
    // (한 색의 겹 — 참조 funnel.)
    { shape: "layered" },
  ),
  descriptor(
    "pareto",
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
  ),
  descriptor(
    "waterfall",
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
  ),
  // 곡선 기본 (reaviz `SparklineChart` `interpolation="smooth"`) 은 새로 만들 때만 싣는다 (`initial`) — 프리셋 patch 에
  //   넣으면 `curve` 가 없던 저장본이 모두 「Custom」 으로 보인다.
  withInitial(
    descriptor(
      "sparkline",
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
        ["plain", "No Values", { showTotal: false }],
      ],
      "Area",
    ),
    // (끝 값 글자 · 끝 점 없이 — 참조 `sparkline-area`.)
    { curve: "monotone", showTotal: false },
  ),
  // Bar List — 이름 + 가로 막대 목록 (reaviz `BarList` — 사용자 「새 종류 추가」 2026-12-01).
  withInitial(
    descriptor(
      "barList",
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
    ),
    // (이름이 왼쪽인 굵은 막대 — 참조 bar-sources.)
    { itemLabelPosition: "start" },
  ),
  // Radial Area · Radial Scatter — 원 둘레가 범주 축 (reaviz `RadialAreaChart` · `RadialScatterPlot` — 2026-12-01).
  withInitial(
    descriptor(
      "radialArea",
      "Sun",
      ["방사형 영역", "원형 면", "24시간", "ラジアルエリア"],
      { curve: "monotone", showAxis: true, showLegend: true },
      [["linear", "Linear", { curve: "linear" }]],
      "Smooth",
    ),
    // (가운데 합계 · 가리킨 시각의 값 — 참조 `radial-area-clock`.)
    {
      shapeGradient: false,
      lineWidth: 1.5,
      showTotal: true,
      centerValue: "active",
    },
  ),
  descriptor(
    "radialScatter",
    "Target",
    ["방사형 산점도", "원형 점", "시간대 분포", "ラジアル散布"],
    { showAxis: true, showLegend: true },
    [],
    "Default",
  ),
  // Radial Column — 범주 = 원 둘레 칸, 값 = 바깥으로 뻗는 막대 (reaviz `RadialBarChart` — 5단계 D6). 우리 `radial`
  //   (값 = 고리의 호) 과 축이 반대다.
  withInitial(
    descriptor(
      "radialColumn",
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
    ),
    // (점열 + 가운데 합계 — 「Dots」 프리셋과 같다, 참조 `radial-default`.)
    {
      ...LEGEND_INITIAL,
      shape: "dots",
      showTotal: true,
      centerValue: "active",
    },
  ),
  // Sonar — 가운데에서 위 · 아래로 갈라지는 얇은 막대 (reaviz `SonarChart` — 2026-12-01).
  descriptor(
    "sonar",
    "AudioWaveform",
    ["소나", "양방향", "들어옴 나감", "ソナー"],
    { showAxis: false, gridLine: "none", showLegend: false },
    [],
    "Default",
  ),
  withInitial(
    descriptor(
      "marimekko",
      "Columns3",
      ["마리메코", "모자이크", "두 비율", "マリメッコ"],
      { showLegend: true, gridLine: "dashed" },
      [],
      "Default",
    ),
    // (칸의 백분율 — ADR-352 Phase 7. 칸은 2px 로 붙고 끝 선이 없다 — 참조 marimekko.)
    { showValueLabels: true, rangeLines: false, barGap: 2 },
  ),
  withInitial(
    descriptor(
      "stream",
      "Waves",
      ["스트림", "흐름", "누적 영역", "ストリーム"],
      {
        streamOffset: "wiggle",
        reorder: true,
        curve: "monotone",
        showLegend: true,
      },
      [
        ["silhouette", "Silhouette", { streamOffset: "silhouette" }],
        ["plain", "No Legend", { showLegend: false }],
      ],
      "Wiggle",
    ),
    // (이름은 띠 안에 있다 — 참조 `stream-default`.)
    { showLegend: false },
  ),
  descriptor(
    "bump",
    "TrendingUpDown",
    ["범프", "순위 변화", "랭킹", "バンプ"],
    { showValueLabels: true, showLegend: false },
    [],
    "Default",
  ),
  descriptor(
    "slope",
    "TrendingUp",
    ["슬로프", "두 시점", "전후", "スロープ"],
    { showValueLabels: true, showLegend: false },
    [],
    "Default",
  ),
  descriptor(
    "skyline",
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
  ),
  // ── ADR-306 distribution family (Phase 4). 계산 · sample 은 family chunk (`families/distribution/`). ──
  descriptor(
    "histogram",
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
  ),
  withInitial(
    descriptor(
      "box",
      "SlidersVertical",
      ["박스 플롯", "상자 수염", "바이올린", "箱ひげ図"],
      { shape: "box", outliers: true, includeZero: false, showLegend: false },
      [
        ["violin", "Violin", { shape: "violin" }],
        ["both", "Box + Violin", { shape: "both" }],
      ],
      "Box",
    ),
    { gridLine: "dashed" },
  ),
  withInitial(
    descriptor(
      "beeswarm",
      "GripHorizontal",
      ["비스웜", "점 분포", "벌떼", "ビースウォーム"],
      { showMedian: true, showLegend: false },
      [["dots", "Dots Only", { showMedian: false }]],
      "Default",
    ),
    // (중앙값 선 없이 시작한다 — 참조.)
    { gridLine: "dashed", showMedian: false },
  ),
  withInitial(
    descriptor(
      "ridgeline",
      "ChartSpline",
      ["릿지라인", "밀도 곡선", "분포 비교", "リッジライン"],
      { overlap: 1.5, sort: "none", showLegend: false },
      [["median", "By Median", { sort: "ascending" }]],
      "Data Order",
    ),
    { gridLine: "dashed" },
  ),
  // ── ADR-306 matrix family (Phase 4). 계산 · sample 은 family chunk (`families/matrix/`). ──
  descriptor(
    "heatmap",
    "Grid3x3",
    ["히트맵", "격자 색", "요일 시간", "ヒートマップ"],
    { showLegend: true, showValueLabels: false },
    [["values", "Values", { showValueLabels: true }]],
    "Default",
  ),
  withInitial(
    descriptor(
      "calendar",
      "CalendarDays",
      ["캘린더 히트맵", "잔디", "일별 활동", "カレンダー"],
      // `calendarView` 를 defaults 에 둬야 프리셋이 서로 배타다 (없으면 월 보기 차트가 「Sunday Start」 로 읽히고, 그 프리셋을
      //   골라도 해 보기로 돌아오지 않는다). 키가 없는 저장 차트는 `getChartPresetId` 가 year 로 읽는다.
      { weekStart: 0, calendarView: "year" },
      [
        ["monday", "Monday Start", { weekStart: 1 }],
        // reaviz `CalendarHeatmap` `view="month"` (7단계 D7).
        ["month", "Month", { calendarView: "month" }],
      ],
      "Sunday Start",
    ),
    // (범위 범례 — ADR-352 Phase 7. 범례를 끈 저장 달력도 같은 프리셋으로 읽힌다.)
    { showLegend: true, legendLabels: ["Less", "More"] },
  ),
  withInitial(
    descriptor(
      "candlestick",
      "ChartCandlestick",
      ["캔들", "봉 차트", "주가", "ローソク足"],
      { gridLine: "dashed", showLegend: false },
      [],
      "Default",
    ),
    // (가격 축은 왼쪽, 거래량은 고를 때 — 참조. 이름이 같은 열이 있으면 읽히므로 빈 값을 적는다.)
    { yAxisPosition: "start", volumeField: "" },
  ),
  descriptor(
    "parallel",
    "ChartNoAxesCombined",
    ["평행 좌표", "다차원 비교", "사양 비교", "平行座標"],
    { showValueLabels: true, showLegend: false },
    [],
    "Default",
  ),
  // ── ADR-306 network family (Phase 5). 계산 · sample 은 family chunk (`families/network/`). ──
  // (새 treemap · sunburst · sankey 의 시작 값 = 참조의 기본 모양 — 사용자 결정 2026-12-28.)
  withInitial(
    descriptor(
      "treemap",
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
    ),
    {
      labelAmount: true,
      tilePadding: 3,
      tilePaddingTop: 21,
      tilePaddingOuter: 3,
    },
  ),
  withInitial(
    descriptor(
      "sunburst",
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
    ),
    { arcWidth: "full", labelInside: true },
  ),
  withInitial(
    descriptor(
      "sankey",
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
    ),
    { nodeLabelPosition: "outside", linkOpacity: 50 },
  ),
  descriptor(
    "chord",
    "Orbit",
    ["코드 다이어그램", "주고받음", "관계", "コード"],
    { padAngle: 3, showValueLabels: true, showLegend: false },
    [["tight", "No Gaps", { padAngle: 0 }]],
    "Default",
  ),
  // ── ADR-352 Phase 6 — 통계 3 · 벡터 (`families/plot/`).
  withInitial(
    descriptor(
      "ecdf",
      "Percent",
      ["누적 분포", "누적 확률", "분위", "累積分布"],
      { fillArea: true, gridLine: "dashed", showLegend: false },
      [["lines", "Lines Only", { fillArea: false }]],
      "Area",
    ),
    { percentiles: ["50", "90"], showAxis: true },
  ),
  withInitial(
    descriptor(
      "hexbin",
      "Hexagon",
      ["육각 격자", "헥스빈", "밀집", "六角"],
      { cellStat: "count", gridLine: "dashed", showLegend: true },
      [["average", "Average", { cellStat: "mean" }]],
      "Count",
    ),
    { legendPosition: "bottom", showAxis: true },
  ),
  descriptor(
    "density2d",
    "Droplets",
    ["2차원 밀도", "등고선", "밀도 지도", "密度"],
    {
      showDots: true,
      showAxis: true,
      gridLine: "dashed",
      colorSteps: 6,
      showLegend: false,
    },
    [
      [
        "contours",
        "Contours Only",
        { showDots: false, showAxis: false, gridLine: "none", colorSteps: 12 },
      ],
    ],
    "With Points",
  ),
  withInitial(
    descriptor(
      "vectorField",
      "Wind",
      ["벡터장", "바람", "풍향 풍속", "ベクトル場"],
      { gridLine: "dashed", showLegend: true },
      [["plain", "No Legend", { showLegend: false }]],
      "Default",
    ),
    { legendPosition: "bottom", showAxis: true },
  ),
  // ── ADR-352 Phase 6 — 관계 2 (`families/graph/`).
  withInitial(
    descriptor(
      "nodeTree",
      "Network",
      ["트리", "계층도", "구성 트리", "ツリー"],
      { treeLayout: "horizontal", showLegend: false },
      [
        ["vertical", "Vertical", { treeLayout: "vertical" }],
        ["radial", "Radial", { treeLayout: "radial" }],
      ],
      "Horizontal",
    ),
    { showValueLabels: true, nodeToggle: true },
  ),
  withInitial(
    descriptor(
      "nodeLink",
      "Waypoints",
      ["네트워크", "관계망", "연결", "ネットワーク"],
      { showLegend: false, legendPosition: "bottom", legendValues: "none" },
      [
        [
          "legend",
          "Group Legend",
          { showLegend: true, legendPosition: "right", legendValues: "value" },
        ],
      ],
      "Default",
    ),
    { showValueLabels: true, moveNodes: true },
  ),
  // ── ADR-352 Phase 6 — 공간 4 (`families/atlas/`). 나라 경계는 map 과 같은 데이터다.
  withInitial(
    descriptor(
      "choropleth",
      "MapPinned",
      ["단계 구분도", "나라별 색", "세계 지도 색", "階級区分図"],
      { landDots: false, graticule: "none" },
      [
        ["graticule", "Graticule", { graticule: "10" }],
        ["dots", "Dot Grid", { landDots: true }],
      ],
      "Default",
    ),
    {
      projection: "mercator",
      showLegend: true,
      legendPosition: "bottom",
      showValueLabels: true,
      mapZoom: true,
    },
  ),
  withInitial(
    descriptor(
      "bubbleMap",
      "MapPin",
      ["버블 지도", "크기 지도", "지점 규모", "バブルマップ"],
      { mapRegion: "world", graticule: "20" },
      [["region", "Fit to Data", { mapRegion: "data", graticule: "none" }]],
      "World",
    ),
    {
      projection: "naturalEarth",
      showLegend: true,
      legendPosition: "bottom",
      showValueLabels: false,
    },
  ),
  withInitial(
    descriptor(
      "routeMap",
      "Route",
      ["경로 지도", "항로", "노선", "ルートマップ"],
      { mapRegion: "world", graticule: "20" },
      [["region", "Fit to Data", { mapRegion: "data", graticule: "none" }]],
      "World",
    ),
    {
      projection: "naturalEarth",
      showLegend: false,
      legendPosition: "bottom",
      showValueLabels: false,
    },
  ),
  withInitial(
    descriptor(
      "globe",
      "Globe",
      ["지구본", "구", "세계", "地球儀"],
      { graticule: "none" },
      [["graticule", "Graticule", { graticule: "20" }]],
      "Default",
    ),
    { showLegend: false, showValueLabels: false, globeTurn: true },
  ),
].map(withCommonInitial);

/**
 * ADR-306 Phase 5 — 종류마다 첫 행 (프리셋 행 donut 을 뺀 것). 종류 선택지 ·
 * 종류 수를 세는 곳이 읽는다 — 팔레트 · 생성은 `CHART_DESCRIPTORS` (제공 항목 36).
 */
export const CHART_TYPE_DESCRIPTORS: readonly ChartDescriptor[] =
  CHART_DESCRIPTORS.filter((d) => d.paletteId === `chart-${d.chartType}`);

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
