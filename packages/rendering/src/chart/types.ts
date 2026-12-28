/**
 * ADR-194 — 차트 기하 SSOT 의 타입 정본.
 *
 * `computeChartScene` 은 **순수 함수**다: DOM / CanvasKit / 폰트 측정기 어디에도
 * 의존하지 않고 같은 입력에 항상 같은 `ChartScene` 을 낸다. Builder(Skia) 와
 * Preview/Publish(SVG) 는 이 scene 의 좌표를 **복사만** 한다 — 어느 쪽도 기준이
 * 아니고 기하 함수가 기준이다 (D3 대칭, ssot-hierarchy §1).
 *
 * 색은 **hex 를 싣지 않고 series 인덱스/역할만** 싣는다. theme·dark 전환 시 두
 * consumer 가 각자 catalog rule 에서 같은 토큰을 해소하도록 (ADR-193 정합).
 */

import type { ChartLayer } from "./layers";
import type { LegendEntry } from "./legend";

/**
 * 마크 종류 — RSC `<Bar/>`·`<Line/>`·`<Area/>` 를 노코드 팔레트용 단일 enum 으로 평탄화.
 * `radar`/`radial` 은 극좌표 계열 (ADR-207) — 직교 축 대신 `buildPolarAxes` 를 쓴다.
 */
/** ADR-217 — `scatter` (행 = 점, x 숫자/시간). */
export type SeriesChartType =
  "bar" | "line" | "area" | "pie" | "radar" | "radial" | "scatter";
/**
 * ADR-306 — family 로 그리는 새 종류 27 (breakdown §2.2). 시리즈 격자 (`resolveChartModel`) 를
 * 지나지 않고 family 모듈 (`families/*`, 지연 로드) 이 원본 행을 읽는다.
 */
export type FamilyChartType =
  | "lollipop"
  | "segmented"
  | "waffle"
  | "funnel"
  | "pareto"
  | "waterfall"
  | "sparkline"
  | "marimekko"
  | "stream"
  | "bump"
  | "slope"
  | "skyline"
  | "gauge"
  | "bullet"
  | "dumbbell"
  | "histogram"
  | "box"
  | "beeswarm"
  | "ridgeline"
  | "heatmap"
  | "calendar"
  | "candlestick"
  | "parallel"
  | "treemap"
  | "sunburst"
  | "sankey"
  | "chord"
  | "bubble"
  | "barList"
  | "sonar"
  | "meter"
  | "radialArea"
  | "radialScatter"
  | "radialColumn"
  | "venn"
  | "wordCloud"
  | "map"
  | "ecdf"
  | "hexbin"
  | "density2d"
  | "vectorField"
  | "nodeTree"
  | "nodeLink"
  | "choropleth"
  | "bubbleMap"
  | "routeMap"
  | "globe";
export type ChartType = SeriesChartType | FamilyChartType;
/**
 * ADR-217 P1 — 값 목록 (validator 가 알 수 없는 종류를 진단 `chartType.unsupported` 로 낸다).
 * 유니온에 종류를 더하면 `satisfies` 가 여기도 고치게 한다.
 */
export const SERIES_CHART_TYPES = [
  "bar",
  "line",
  "area",
  "pie",
  "radar",
  "radial",
  "scatter",
] as const satisfies readonly SeriesChartType[];

/** ADR-306 — family 5 (breakdown §2.2 · §4.2) + geo (Map — 2026-12-01). */
export type ChartFamilyId =
  | "category"
  | "kpi"
  | "distribution"
  | "matrix"
  | "network"
  // 2026-12-01 — Map (나라 경계 데이터가 큰 chunk 라 따로).
  | "geo"
  // ADR-352 Phase 6 — 새 종류 10. 기존 묶음에 넣지 않는다: 그 종류를 쓰지 않는 문서가 받지 않게 (ADR-353).
  | "plot"
  | "graph"
  | "atlas"
  // 차트 종류가 아니다 — 직교 · radar 차트에 얹는 표식 레이어의 조립 (레이어가 있는 차트만 받는다, ADR-352 Phase 2).
  | "layers"
  // 이것도 종류가 아니다 — 마지막 값 · 증감 색 · 바탕 무늬 (`marks/live.ts`, 켠 차트만 받는다 — ADR-352 Phase 4).
  | "look"
  // 이것도 — 데이터가 없는 차트의 자리 모양 (`families/skeleton.ts`, 그릴 때만 받는다 — ADR-352 Phase 7).
  | "skeleton"
  // 이것도 — 한 필드로 나눈 작은 차트 여럿 (`families/facets.ts`).
  | "facets"
  // 이것도 — 기본 종류에 얹는 모양 (항목마다의 무늬 · 띠 · 막대 단위 …, `marks/art.ts` — 켠 차트만, ADR-352 Phase 7-B).
  | "art"
  | "dial";

/**
 * ADR-306 — 새 종류 → family. 첫 화면 번들에 드는 것은 이 표와 등록 기구뿐이다 (사용자 결정 2 —
 * 계산 코드 · sample 은 family chunk). `satisfies` 가 종류 누락을 막는다.
 */
export const CHART_FAMILY_OF = {
  lollipop: "category",
  segmented: "category",
  waffle: "category",
  funnel: "category",
  pareto: "category",
  waterfall: "category",
  sparkline: "category",
  marimekko: "category",
  stream: "category",
  bump: "category",
  slope: "category",
  skyline: "category",
  gauge: "kpi",
  bullet: "kpi",
  dumbbell: "kpi",
  histogram: "distribution",
  box: "distribution",
  beeswarm: "distribution",
  ridgeline: "distribution",
  heatmap: "matrix",
  calendar: "matrix",
  candlestick: "matrix",
  parallel: "matrix",
  treemap: "network",
  sunburst: "network",
  sankey: "network",
  chord: "network",
  bubble: "network",
  // 2026-12-01 — reaviz 에만 있던 종류 (사용자 「새 종류 추가」).
  barList: "category",
  sonar: "category",
  meter: "kpi",
  radialArea: "category",
  radialScatter: "category",
  // 5단계 D6 — reaviz `RadialBarChart` (범주 = 원 둘레 칸, 값 = 바깥으로 뻗는 막대 — 우리 radial 과 축이 반대).
  radialColumn: "category",
  venn: "network",
  wordCloud: "network",
  map: "geo",
  // ADR-352 Phase 6.
  ecdf: "plot",
  hexbin: "plot",
  density2d: "plot",
  vectorField: "plot",
  nodeTree: "graph",
  nodeLink: "graph",
  choropleth: "atlas",
  bubbleMap: "atlas",
  routeMap: "atlas",
  globe: "atlas",
} as const satisfies Record<FamilyChartType, ChartFamilyId>;

export const FAMILY_CHART_TYPES = Object.keys(
  CHART_FAMILY_OF,
) as readonly FamilyChartType[];

export const CHART_TYPES: readonly ChartType[] = [
  ...SERIES_CHART_TYPES,
  ...FAMILY_CHART_TYPES,
];

/** 필드로 나눌 수 있는 종류 (`facetField` — ADR-352 Phase 7). */
export const CHART_FACET_TYPES: ReadonlySet<string> = new Set([
  "line",
  "area",
  "bar",
]);

/** ADR-306 — family 로 그리는 새 종류인가 (type guard — 기존 7 의 분기를 좁힌다). */
export function isFamilyChartType(type: unknown): type is FamilyChartType {
  return (
    typeof type === "string" &&
    Object.prototype.hasOwnProperty.call(CHART_FAMILY_OF, type)
  );
}

/** ADR-306 — 새 종류면 그 family, 기존 7 이면 null. */
export function chartFamilyOf(type: unknown): ChartFamilyId | null {
  return isFamilyChartType(type) ? CHART_FAMILY_OF[type] : null;
}

/** radar 격자 모양 (shadcn `chart-radar-grid-circle` 축). */
export type PolarGridType = "polygon" | "circle";

/** 마크 위 레이블에 무엇을 적을지 (shadcn `LabelList dataKey`). */
export type ChartLabelKey = "value" | "category";

/**
 * 레이블 텍스트 생성기. 규칙을 `computeChartScene` 한 곳에 두고 각 마크 빌더는
 * **무엇을 적을지 모른 채** 자리만 정한다 — 빌더마다 분기를 두면 타입 6개에서
 * 규칙이 갈린다 (실제로 pie 만 값을 적고 나머지는 이름을 적는 식).
 */
export type ChartLabelFormatter = (
  categoryIndex: number,
  raw: number,
) => string;

export type ChartOrientation = "vertical" | "horizontal";

/**
 * 선 보간 (Recharts `type` 계열 — shadcn 예제의 축).
 * `monotone` 은 데이터에 없는 봉우리를 만들지 않는 단조 3차, `step` 은 중점 계단.
 */
export type ChartCurve = "linear" | "monotone" | "step";

/**
 * RSC `Bar.type` + shadcn `stacked-expand`. 다중 시리즈에서만 의미가 있다.
 * `expand` 는 범주별 합을 100 으로 정규화해 쌓는다 (비중 비교용).
 */
/** `centered` (ADR-352 Phase 7-B) — 가운데 계열을 0 의 양쪽에 반씩 두고 앞 계열은 왼쪽, 뒤 계열은 오른쪽으로 쌓는다 (bar, 합 = 100 %). */
export type ChartStackType = "stacked" | "dodged" | "expand" | "centered";

/**
 * 색을 무엇으로 가르는가. `series` 는 시리즈별(기본), `category` 는 범주별
 * (shadcn `chart-bar-mixed`). pie 는 구조상 항상 범주별이다.
 */
export type ChartColorBy = "series" | "category";

/** RSC `Legend.position`. */
export type ChartLegendPosition = "bottom" | "top" | "left" | "right";

export type ChartAnimationEasing =
  "linear" | "ease" | "ease-in" | "ease-out" | "ease-in-out";

/** 데이터 행 — dataBinding 이 준 그대로의 임의 레코드. */
export type ChartRow = Readonly<Record<string, unknown>>;

/**
 * ADR-210 — 시리즈를 무엇에서 얻는가.
 * - `group` (기존·미설정): 행의 `color` 필드 값이 시리즈, `metric` 하나가 값.
 * - `columns`: `valueFields` 의 **필드 하나가 시리즈 하나** (wide 표 `{month, desktop, mobile}`).
 *   원본 행을 long 으로 변환해 저장하지 않는다 — 집계에서 필드를 읽는다.
 */
export type ChartDataMode =
  | "group"
  | "columns"
  /** ADR-312 — histogram: 미리 센 구간 (시작 · 끝 · 개수) */
  | "binned"
  /** ADR-312 — bump: 순위 열을 그대로 */
  | "ranked"
  /** ADR-312 — slope: 항목마다 앞 · 뒤 두 값 */
  | "pair"
  /** ADR-352 Phase 6 — vectorField: 방위 · 속력 (없으면 u · v 성분) */
  | "bearing";

/**
 * 시리즈 팔레트 id. `categorical` = rule `chart.series` (Theme Accent 프리셋 전체),
 * `mono` = rule `chart.palettes.mono` (accent 명도 사다리 + neutral). 참조: RSC `Chart.colors`
 * (팔레트 이름). `variant` (상자) · `colorBy` (데이터→색 매핑) 와 다른 축이다.
 */
export type ChartPalette = "categorical" | "mono";
export const CHART_PALETTES: readonly ChartPalette[] = ["categorical", "mono"];
export const CHART_DEFAULT_PALETTE: ChartPalette = "categorical";

/**
 * 시리즈 표시 설정 한 항목. `key` 는 `seriesIdentity()` 가 만드는 identity 문자열
 * (`["group", 그룹값]` / `["field", 필드키]` 의 JSON) 이며 표시명이 아니다. 배열 순서가
 * 시리즈 표시 순서 (stack 누적·dodge 슬롯·legend·tooltip 모두) 다.
 * `label` 이 있으면 빈 문자열도 **명시적 빈 이름**이다 — 속성 부재만 기본 이름이다.
 * `colorToken` 은 팔레트 토큰 이름 (`--chart-series-N`) — 임의 CSS 색을 싣지 않는다.
 */
export interface ChartSeriesConfig {
  key: string;
  label?: string;
  colorToken?: string;
  /** ADR-352 Phase 7-B — 이어지는 둘째 · 셋째 색 (채움이 두 색 이상으로 변한다). */
  colorToken2?: string;
  colorToken3?: string;
  /** 이 항목의 채우기 무늬. */
  pattern?: ChartFillPattern;
  /** 이 계열의 선 두께 px (line · area). */
  lineWidth?: number;
}

/** 숫자 표시 형식. `auto`/미설정은 기존 `formatTick` 문자열 그대로다. */
export type ChartValueFormat = "auto" | "decimal" | "currency" | "percent";
export type ChartValueLocale = "en-US" | "ko-KR";
/** percent 입력 단위 — `ratio` 는 0.25 → 25%, `percentagePoints` 는 25 → 25%. */
export type ChartPercentUnit = "ratio" | "percentagePoints";

export type ChartDiagnosticCode =
  | "measure.aggregate.forbidden"
  | "measure.aggregate.unsupported"
  | "measure.unit.mixed"
  | "measure.unit.unknown"
  | "dataMode.invalid"
  | "valueFields.invalid"
  | "valueFields.empty"
  | "valueFields.duplicate"
  | "seriesConfig.invalid"
  | "seriesConfig.duplicateKey"
  | "seriesConfig.colorToken.invalid"
  | "valueFormat.invalid"
  | "valueLocale.invalid"
  | "valueFractionDigits.invalid"
  | "valueCurrency.missing"
  | "valueCurrency.unsupported"
  | "valuePercentUnit.missing"
  | "valuePercentUnit.invalid"
  | "columns.unsupportedChartType"
  | "columns.colorByCategory"
  // ADR-211 — 표시 예산 진단 (breakdown §2.1 `rows-truncated` · `plot-too-small` · `too-many-series`).
  | "budget.rowsTruncated"
  | "budget.plotTooSmall"
  | "budget.tooManySeries"
  | "budget.overflow.invalid"
  | "budget.overflow.unsupported"
  | "budget.aggregate.invalid"
  | "budget.axis.invalid"
  | "budget.othersLabel.invalid"
  // ADR-216 — 시간축 · 지시자 형식 (breakdown §2.1 · §2.2).
  | "dimensionScale.invalid"
  | "dimensionScale.unsupportedChartType"
  | "dimensionFormat.invalid"
  | "dimensionLabelFormat.invalid"
  // ADR-217 P1 — 알 수 없는 종류 (구버전 throw 대신 설정 오류 scene · rollback 경계).
  | "chartType.unsupported"
  // ADR-217 P2 — 기준선.
  | "referenceLines.invalid"
  | "referenceLines.tooMany"
  | "referenceLines.unsupportedChartType"
  // ADR-217 P4 — 산점도 희소 예산의 솎기 fallback (집계 대신 원본 점, HC9).
  | "budget.thinned"
  | "dimension.parse.failed"
  // ADR-306 — family 입력 (breakdown §4.2 「검증」 단계).
  | "role.missing"
  | "role.notNumeric"
  // ADR-312 Phase 3 — 같은 키의 행에서 합칠 수 없는 역할 (순위 · 구간 경계) 이 갈린다 — 첫 행 값을 쓴다.
  | "rows.duplicate"
  // ADR-327 Decision 4 — 행 key 열 (`idKey`) 의 값이 겹친다: 같은 값의 행은 같이 선택된다 (행 단위 연동 보장 밖).
  | "rows.duplicateKey"
  // ADR-327 Decision 9 · 사용자 결정 2 — 끝을 알 수 없는 응답 (total · 페이지 선언 없음): 받은 행만 그렸다.
  | "rows.incomplete"
  | "valueRange.invalid"
  | "bands.invalid"
  | "rangeFields.invalid"
  | "chartFamily.unavailable"
  // ADR-306 Phase 4 — 그리는 그룹 수 상한 (histogram 2) · 그리지 않은 값 (경계 밖 · log 의 0 이하).
  | "budget.groupsTruncated"
  | "budget.cellsTruncated"
  | "values.excluded"
  // ADR-328 — 레이어 (breakdown §3 — warning, 그 레이어만 뺀다) · 점 표식 솎기 (§6 — 레이어를 빼지 않는다).
  | "layers.invalid"
  | "layers.unsupportedBase"
  | "layers.typeMismatch"
  | "layers.valueMissing"
  | "layers.duplicateId"
  | "layers.tooMany"
  | "budget.pointsThinned"
  // reaviz Venn (2026-12-01) — 배치에 공통 영역이 없는 교집합 (값은 그 원들에 가장 가까운 자리).
  | "venn.areaApproximate"
  // ADR-306 Phase 5 — 흐름의 순환 (sankey — 되돌아가는 연결은 열 계산에서 뺀다).
  | "links.cycle"
  // ADR-352 Phase 2 — 비교 값은 계열 하나 또는 쌓은 막대에서만 뜻이 맞는다.
  | "previous.needsWhole"
  // ADR-352 Phase 6 — 관계 · 공간 입력 (부모가 없는 노드 · 순환 · 모르는 나라 코드 · 범위 밖 좌표 · 격자 해상도).
  | "tree.orphan"
  | "tree.cycle"
  | "geo.unknownCountry"
  | "bandwidth.invalid"
  | "budget.gridCoarse";

/**
 * 표시 설정 진단 (`resolveChartPresentation` 이 만든다). `error` 는 설정 오류 상태 —
 * scene 은 안내 텍스트만 내고 (`ChartScene.empty`) 데이터는 보존한다. `warning` 은
 * first-wins 등으로 렌더는 하되 사용자에게 알린다.
 */
export interface ChartDiagnostic {
  code: ChartDiagnosticCode;
  severity: "error" | "warning";
  message: string;
  /** 문제 값 (중복 키·잘못된 토큰 등). UI 가 해당 항목을 가리킬 때 쓴다. */
  value?: string;
}

export interface ChartProps {
  /** 기존 저장 문서는 미지정 시 정적, 신규 palette 생성은 명시적으로 활성화한다. */
  isAnimationActive?: boolean;
  animationBegin?: number;
  animationDuration?: number;
  animationEasing?: ChartAnimationEasing;
  chartType: ChartType;
  /** 범주 축 필드 키 (RSC `Bar.dimension`). 없으면 기본 열 이름 (`category` — ADR-312 Decision 8) */
  dimension?: string;
  /** 값 축 필드 키 (RSC `Bar.metric`). 없으면 기본 열 이름 (`value`) */
  metric?: string;
  /** 시리즈 분할 필드 키 (RSC `Bar.color`). 없으면 단일 시리즈. */
  color?: string;
  /**
   * ADR-327 Decision 4 — 행 key 열 (React Spectrum Charts `Chart.idKey`). 행 하나가 표식인 형태의 선택 · `!item` 이
   * 이 열의 값을 key 로 읽는다. 없으면 원천의 기본 key (`dataKeys`) → `id` · `key` · `value` 열 → `row-N`.
   */
  idKey?: string;
  /**
   * ADR-327 Decision 4 — 연결된 원천의 행 key (실행 전용 — 문서에 없다): Table 과 같은 기본 순서 (collection 의 key
   * 필드 → `id` · `key` · `value` → `row-N`) 를 행과 나란히. resolver 가 싣는다.
   */
  dataKeys?: readonly string[];
  /**
   * ADR-327 Decision 1 · 13 — 표식 선택 (RAC `selectionMode`). `single` · `multiple` 일 때만 scene 의 대상이 선택
   * key (`ChartTarget.selectKey`) 를 든다 — 없으면 scene 은 지금과 같다 (HC1).
   */
  selectionMode?: "none" | "single" | "multiple";
  /**
   * ADR-327 Phase 2 — 처음 고른 표식 key (RAC `defaultSelectedKeys`). Canvas 는 이 값으로 칠하고, DOM host 는 실행 값
   * (`computeChartScene` 의 `view.selectedKeys`) 의 처음 값으로 쓴다. 선택 밖 표식은 neutral (사용자 결정 3).
   */
  defaultSelectedKeys?: readonly string[];
  /**
   * ADR-327 Phase 2-d — 처음 숨긴 범례 항목 (React Spectrum Charts `hiddenSeries` 의 기본값). 값은 범례 항목 identity —
   * 시리즈 범례는 `seriesIdentity()`, 범주 범례 (`legendColorsByCategory`) 는 `["category", 범주 값]` 의 JSON. Canvas 는
   * 이 값으로, DOM host 는 실행 값 (`ChartModelView.hiddenSeries`) 의 처음 값으로 그린다. 숨긴 항목은 격자에서 빠지고
   * 범례에는 흐리게 남는다.
   */
  defaultHiddenSeries?: readonly string[];
  /** ADR-327 Phase 2-d — 범례 항목을 눌러 숨기기 · 보이기 (React Spectrum Charts `Legend.isToggleable`). 실행은 Phase 4. */
  legendToggle?: boolean;
  /**
   * ADR-327 Decision 13 (Phase 2) — 실행 전용 (문서에 없다): DOM host 가 그 Chart 에 대상이 필요하다고 알린다 (선택을
   * 켰거나 `onAction` 규칙이 있다). 툴팁을 꺼도 scene 이 대상을 낸다 — Canvas 는 주지 않는다.
   */
  interactive?: boolean;
  orientation: ChartOrientation;
  stackType: ChartStackType;
  /** line/area 보간 */
  curve: ChartCurve;
  /** line/area 의 데이터 점 표시 */
  showDots: boolean;
  /** 마크 위 값 레이블 */
  showValueLabels: boolean;
  /** 색을 가르는 축 (bar 전용 — pie 는 항상 범주, line/area 는 시리즈) */
  colorBy: ChartColorBy;
  /**
   * 안쪽 반지름 비율 (0~90%). pie 는 0 보다 크면 도넛, radial 은 첫 링의 시작
   * 반지름이다 (ADR-207 — 극좌표 두 계열이 같은 prop 을 쓴다).
   *
   * 작성값으로 읽는 종류는 radar 뿐이다 (격자 안쪽 경계). pie · radial 은 scene 진입에서 `arcWidth` 가
   * 낸 구멍으로 바뀐다 (`withChartArcHole` — 사용자 결정 2026-11-30).
   */
  innerRadius: number;
  /** radar 격자 모양 (ADR-207) */
  gridType: PolarGridType;
  /**
   * radar 스포크 (중심 → 각 범주 방향의 선). shadcn `PolarGrid radialLines`.
   * `showAxis` 안의 하위 스위치다 — `showAxis=false` 면 레이블과 함께 통째로 사라진다.
   */
  showSpokes: boolean;
  /** 동심 격자 링 개수. 0 이면 값 눈금 개수를 따른다 (shadcn `polarRadius`) */
  gridRings: number;
  /** 가장 바깥 격자 링을 축 토큰으로 채운다 (shadcn `PolarGrid fill`) */
  fillGrid: boolean;
  /** radar 다각형을 채운다. false 면 선만 (shadcn `chart-radar-lines-only`) */
  fillArea: boolean;
  /**
   * radial 값 호가 도는 각도 범위 (도). **12시 = 0, 시계 방향** — Recharts 는
   * 3시=0 반시계라 같은 그림이라도 숫자가 다르다. `endAngle - startAngle` 이
   * 값 상한이 차지하는 각도이며, 0 이하·360 초과는 한 바퀴로 접는다.
   * 반원 게이지 = `{ startAngle: 0, endAngle: 180 }` (shadcn `chart-radial-stacked`).
   */
  startAngle: number;
  endAngle: number;
  /** 마크 위 레이블 내용 — 값 또는 범주명 (shadcn `LabelList dataKey`) */
  labelKey: ChartLabelKey;
  /** 도넛 구멍 안 합계 표시 */
  showTotal: boolean;
  /** hover 툴팁 (Preview/Publish 전용 — Skia 는 정적) */
  showTooltip: boolean;
  showAxis: boolean;
  /** 격자선 — 없음 · 점선 · 실선 (사용자 결정 2026-12-03, 그전 `showGrid` 스위치). 점선 배열은 `ChartMetrics.gridDash`. */
  gridLine: ChartGridLine;
  showLegend: boolean;
  legendPosition: ChartLegendPosition;

  // ── ADR-210 — 전부 선택적. 기존 문서·`CHART_DEFAULT_PROPS` 에는 없고 opt-in 으로만 저장된다.
  /** 시리즈 원천. 미설정 = `group`. */
  dataMode?: ChartDataMode;
  /** `columns` 의 값 필드 순서. 빈 배열은 미완성 설정 (legacy metric 으로 되돌리지 않는다). */
  valueFields?: readonly string[];
  /** 시리즈 이름·팔레트 토큰·순서. 보이지 않는 시리즈의 항목도 휴면 보존한다. */
  seriesConfig?: readonly ChartSeriesConfig[];
  valueFormat?: ChartValueFormat;
  /** 새 format 의 숫자 locale. UI 언어와 연동하지 않는다. 미설정 = en-US. */
  valueLocale?: ChartValueLocale;
  /** 정수 0–6. 명시하면 minimum = maximum. */
  valueFractionDigits?: number;
  /** ISO 4217 코드 (`currency` 필수). 미설정은 진단 — 통화를 추정하지 않는다. */
  valueCurrency?: string;
  /** `percent` 의 raw 입력 단위 (필수). 값 크기로 추론하지 않는다. */
  valuePercentUnit?: ChartPercentUnit;

  // ── ADR-211 — 표시 예산. 평면 키 4개 (P0 계약 보정 — 객체 kind 가 catalog 에 없다),
  //   전부 선택적·직교. 미설정 = `auto` (종류·축별 기본, breakdown §2.4 지원표).
  /** 넘칠 때 무엇을 하는가. `auto` = bar/line/area 범주 창 · pie/radar/radial others. */
  budgetOverflow?: ChartBudgetOverflow;
  /** bucket 집계 통계 (`aggregate` 전용). 표시 형식 `valueFormat` 과 분리된다. */
  budgetAggregate?: ChartBudgetAggregate;
  /** 축 종류 강제. `auto` 는 엄격 ISO-8601 단조일 때만 `ordinal`. */
  budgetAxis?: ChartBudgetAxis;
  /** others 합산 범주의 표시 라벨 (기본 영문 상수 `"Other"`). */
  budgetOthersLabel?: string;
  /**
   * ADR-341 Phase 4 — what the data fields say of folding their values (the resolver writes them from the
   * collection's schema; each entry a JSON text `{ key, blocked?, unitKey?, budget? }`): a blocked field · a
   * unit that is mixed or unknown refuses the grid cell that folds two rows, a field whose default aggregate
   * the budget cannot take refuses the aggregate it would apply. Absent = nothing declared (HC6).
   */
  dataFieldRules?: readonly string[];

  // ── ADR-215 — 시리즈 팔레트 선택. 미설정 = `categorical`. seriesConfig.colorToken 순번은 그대로다.
  palette?: ChartPalette;

  // ── ADR-216 — 시간축 (line/area opt-in). 미설정 = `category` (현행 등간격 · byte 동일).
  /** 범주 축 스케일. `time` 은 `dimension` 문자열을 epoch 으로 파싱해 시간 간격으로 놓는다 (RSC `scaleType`). */
  dimensionScale?: ChartDimensionScale;
  /** `time` 입력 파싱 지시자 (d3-time-format 부분집합, UTC). 미설정 = 엄격 ISO-8601. */
  dimensionFormat?: string;
  /** `time` 축 라벨 지시자 — 있으면 1단, 없으면 RSC 2단 표 (눈금 단위별). */
  dimensionLabelFormat?: string;

  // ── ADR-217 — 값 축 기준선 (RSC `ReferenceLine`). 미설정/빈 배열 = 현행 (byte 동일).
  /** 값 축 위 가로선 (수평 차트는 세로선) — ≤ 4. domain 은 값을 포함하도록 넓어진다 (scene 이 정한다). */
  referenceLines?: readonly ChartReferenceLine[];

  // ── ADR-328 — 레이어: 같은 좌표계에 겹쳐 그리는 표식 목록 (`layers.ts`). 미설정 · 빈 배열 = 현행 (byte 동일).
  /** base (`chartType`) 위에 배열 순서로 겹친다 — ≤ 8, base 와 같은 묶음 (직교 · 극좌표) 의 종류만. */
  layers?: readonly ChartLayer[];

  // ── ADR-306 — family 종류의 역할 · 옵션 (breakdown §2.2). 전부 선택적이고 기존 7 종은 읽지 않는다.
  //   필드 역할은 `dimension` · `metric` 과 같은 field 참조 (`#<fieldId>` 또는 key) 다.
  /** 목표값 필드 (gauge 의 목표 눈금 · bullet 의 목표 표시). */
  goalField?: string;
  /** 구간 경계 필드들 — 작은 것부터 (bullet). */
  rangeFields?: readonly string[];
  /** 이전 값 필드 (dumbbell). */
  startField?: string;
  /** 이후 값 필드 (dumbbell). */
  endField?: string;
  /** 값 축 하한 (gauge 기본 0). */
  valueMin?: number;
  /** 값 축 상한 (gauge 기본 100). 자동 domain 을 쓰지 않는다 — 42 / 100 은 42 % 다. */
  valueMax?: number;
  /** 가운데 숫자 아래 설명 (gauge · donut). */
  centerLabel?: string;
  /** ADR-352 Phase 7 — 이 필드의 값마다 작은 차트 하나 (선 · 면 · 막대). 값 축은 모두 같은 범위다. */
  facetField?: string;
  /** 나눈 차트의 열 수 — 없으면 폭에 맞춘다. */
  facetColumns?: number;
  /** ADR-352 Phase 7 — 가운데 합계의 설명 아래 한 줄 더 (보조 지표). */
  centerNote?: string;
  /** 종류 안의 모양 (값 집합은 종류마다 — gauge: arc · semi · ring · ticks). */
  shape?: ChartShape;
  /**
   * 호 두께 (gauge · pie · radial · sunburst · chord — `arcWidth.ts`). 값이 없으면 종류 기본
   * (`CHART_ARC_WIDTH_DEFAULT`). gauge 의 `ticks` 모양은 읽지 않는다.
   */
  arcWidth?: ChartArcWidth;
  /** `arcWidth: "custom"` 의 두께 — 반지름의 % (1 ~ 100). */
  arcWidthValue?: number;
  /** 구간 경계값 (gauge — valueMin 과 valueMax 사이만 쓴다). 패널 목록 칸의 숫자 글자도 받는다. */
  bands?: readonly (number | string)[];
  /**
   * ADR-352 Phase 4 — 값의 색 = 값이 든 구간 (gauge — `bands` 로 나눈다). `rising` 은 큰 값이, `falling` 은 작은 값이
   * 나쁜 쪽이다. 미지정 = accent.
   */
  bandColors?: "none" | "rising" | "falling";
  /** 행마다 축 범위를 따로 (bullet, 기본 true). */
  independent?: boolean;
  /** 정렬 (dumbbell 기본 descending — 이후 값 순). */
  sort?: ChartSort;
  /** 값 축에 0 포함 (dumbbell, 기본 false). */
  includeZero?: boolean;
  // ── ADR-306 Phase 3 — category family (breakdown §2.2 #10 ~ #21).
  /** 칸 수 (waffle, 기본 100 · 1 ~ 400). */
  cells?: number;
  /** 한 줄 칸 수 (waffle, 기본 10). */
  columns?: number;
  /** 오른쪽 전환율 열 (funnel, 기본 true). */
  showRates?: boolean;
  /** 전환율 기준 (funnel, 기본 previous). */
  rateBase?: ChartRateBase;
  /** 전환율 열 제목 (funnel). */
  rateLabel?: string;
  /**
   * 열 글자 묶음 (값 · 이름 · 전환율) 의 세로 자리 (funnel 깔때기, 기본 middle — reaviz `FunnelAxisLabel`
   * `position`, 2026-12-01).
   */
  stageLabelPosition?: ChartStageLabelPosition;
  /**
   * 깔때기 방향 (funnel — horizontal = reaviz 의 왼쪽 → 오른쪽, vertical = 위 → 아래 역삼각형, 사용자 2026-12-01).
   * 공용 `orientation` 과 따로다 — 그 칸은 binding 기본값 (vertical) 이 모든 종류의 해석 props 에 들어가 방향 없이
   * 저장된 깔때기의 방향을 알 수 없다. 값이 없으면 모양으로 (Area · Layered 가로, 그 밖 세로).
   */
  funnelOrientation?: ChartOrientation;
  /** 누적 기준선 % (pareto, 기본 80). */
  threshold?: number;
  /** 범주 대신 순위 「#1」 (pareto). */
  rankLabels?: boolean;
  /** 「total」 행을 가리는 필드 (waterfall — 값이 `total` 이면 합계 막대). */
  kindField?: string;
  /** 첫 행을 시작 합계로 (waterfall, 기본 true). */
  startTotal?: boolean;
  /** 끝에 누적 합계 막대 (waterfall, 기본 false). */
  endTotal?: boolean;
  /** 막대 사이 연결선 (waterfall, 기본 true). */
  connectors?: boolean;
  /** 최고 · 최저 점 (sparkline). */
  showExtremes?: boolean;
  /** 쌓기 기준선 (stream, 기본 wiggle — Popover `offset` 과 다른 축이라 이름을 나눈다). */
  streamOffset?: ChartStreamOffset;
  /** 계열 순서를 안쪽에서 바깥으로 (stream, 기본 true). */
  reorder?: boolean;
  /** 순위 필드 (bump — 1 이 1 등. 없으면 값으로 순위). */
  rankField?: string;
  /** 양쪽 제목 2 (slope — 없으면 첫 · 끝 시점). */
  periodLabels?: readonly string[];
  /** 앞줄에 쌓을 필드 (skyline). */
  frontFields?: readonly string[];
  /** 칸 폭 대비 뒷줄 깊이 (skyline, 0.1 ~ 0.32 · 기본 0.32). */
  depth?: number;
  /** 뒷벽 눈금 (skyline, 기본 true). */
  wall?: boolean;
  /** 빗금을 그릴 줄 (skyline, 기본 front). */
  texture?: ChartTexture;
  /** 앞줄 ÷ 뒷줄 표시 (skyline, 기본 label). */
  frontRate?: ChartFrontRate;
  // ── ADR-306 Phase 4 — distribution · matrix family (breakdown §2.2 #25 ~ #32).
  //   `threshold` 는 histogram 에서 기준값 (그 값을 넘는 구간이 강조), `sort` 는 ridgeline 에서 중앙값 순.
  /** 사전 집계 행의 구간 시작 필드 (histogram — `countField` 와 같이). */
  binStartField?: string;
  /** 사전 집계 행의 구간 끝 필드 (histogram). */
  binEndField?: string;
  /** 사전 집계 행의 개수 필드 (histogram — 있으면 원시 표본 대신 이 행들을 구간으로 읽는다). */
  countField?: string;
  /** 분위 선 (histogram, 기본 [50, 95]) — 0 ~ 100 숫자 또는 「p95」. 패널 목록 칸의 글자도 받는다. */
  percentiles?: readonly (number | string)[];
  /** 구간 경계 직접 지정 (histogram — 작은 것부터 둘 이상). */
  edges?: readonly (number | string)[];
  /** 구간 폭 (histogram — 경계는 폭의 배수, log 면 쓰지 않는다). */
  binWidth?: number;
  /** 대략의 구간 수 (histogram — 폭은 1 · 2 · 2.5 · 5 × 10ⁿ). */
  bins?: number;
  /** 로그 구간 · 로그 축 (histogram — 0 이하 값은 빼고 진단). */
  log?: boolean;
  /** 밀도 곡선 (histogram 원시 표본만). */
  kde?: boolean;
  /** 이상값 점 (box, 기본 true). */
  outliers?: boolean;
  /** 수염 끝 백분위 [낮은 쪽, 높은 쪽] (box — 없으면 사분위 범위 1.5 배, Tukey). */
  whiskers?: readonly (number | string)[];
  /** 점 · 선의 이름 필드 (beeswarm · parallel). */
  labelField?: string;
  /** 점 반지름 px (beeswarm — 없으면 개수에 맞춘다). */
  dotRadius?: number;
  /** 산점도 — 점 둘레의 고리 (기본 켬). 끄면 단색 점이다 (ADR-352 Phase 7). */
  dotRing?: boolean;
  /** 그룹 중앙값 표시 (beeswarm, 기본 true). */
  showMedian?: boolean;
  /** 곡선이 위로 겹치는 정도 (ridgeline, 기본 1.5 · 0.5 ~ 4). */
  overlap?: number;
  /** 밀도 추정 대역폭 (ridgeline — 없으면 Silverman). */
  bandwidth?: number;
  /** 행 범주 필드 (heatmap — 열은 `dimension`). */
  rowField?: string;
  /** 색 범례 양 끝 이름 2 (heatmap — 없으면 Low · High). */
  legendLabels?: readonly string[];
  /** 주 시작 요일 (calendar — 0 일요일 · 1 월요일, 기본 0). */
  weekStart?: number;
  /**
   * 보기 (calendar — reaviz `CalendarHeatmap` `view`, 7단계 D7): year = 날짜 범위 전체 (기본), month = 가장 이른 날의
   * 달 하나 (요일 이름 없음 · 달 긴 이름). 값이 없으면 year (코드 `??` — binding 기본값은 모든 종류에 들어간다).
   */
  calendarView?: "year" | "month";
  /** 칸 사이 틈 px (calendar, 기본 2.5). */
  cellGap?: number;
  /** 시가 · 고가 · 저가 · 종가 · 거래량 필드 (candlestick — 종가 필수). */
  openField?: string;
  highField?: string;
  lowField?: string;
  volumeField?: string;
  /** 종가 이동평균 기간 (candlestick — 2 이상 · 봉 수 미만 · 앞의 3 개). */
  movingAverages?: readonly (number | string)[];
  /** 작은 값이 위인 축 (parallel — `valueFields` 중). */
  invertFields?: readonly string[];
  // ── ADR-306 Phase 5 — network family (breakdown §2.2 #33 ~ #36) · 기존 9 항목 보강 (§2.1).
  /** 계층 경로 필드 — 위 단계부터 (treemap · sunburst — 마지막 필드가 잎 이름). */
  pathFields?: readonly string[];
  /** 흐름의 출발 · 도착 필드 (sankey · chord). */
  sourceField?: string;
  targetField?: string;
  /** 노드 막대 폭 px (sankey, 기본 10 · 2 ~ 40). */
  nodeWidth?: number;
  /** 같은 열 노드 사이 간격 px (sankey, 기본 14 · 0 ~ 60). */
  nodePadding?: number;
  /** 마디 사이 틈 (도) (chord, 기본 3 · 0 ~ 20 — ztd 는 라디안 0.05). */
  padAngle?: number;
  /**
   * 조각 틈의 반지름 px (pie · donut — reaviz `PieArcSeries` `padRadius`, d3 `arc.padRadius`, 3단계 D4a). 0 보다 크면 틈이
   * 각도가 아니라 너비 (= 2 × 이 값 × sin(틈 각도 / 2)) 로 고정돼 조각 변이 나란하다. 비면 그전처럼 각도 틈.
   */
  padRadius?: number;
  /** 막대 길이 기준 (barList — reaviz `BarList` `type`, 기본 count = 가장 큰 값, percent = 값이 곧 %). */
  barListType?: "count" | "percent";
  /** 이름 자리 (barList — reaviz `BarListSeries` `labelPosition`, 기본 top). */
  itemLabelPosition?: "top" | "start" | "end" | "bottom" | "none";
  /** 값 글자 자리 (barList, 「Show Value Labels」 를 켰을 때 — reaviz `BarListSeries` `valuePosition`, 기본 end). */
  itemValuePosition?: "start" | "end" | "bottom";
  /** 영역 글자 (venn — reaviz `VennLabel` `labelType`: key → sets 「A | B」, value → 크기. 기본 value). */
  vennLabel?: "value" | "sets";
  /**
   * 원 배치 (venn — reaviz `VennDiagram` `type`): size = 넓이 ∝ 크기 (venn.js `layout`, 기본), fixed = 크기와 무관한 고정
   * 모양 (`starEuler` — 집합 1 ~ 5 의 원 · 타원 틀, 모든 영역이 보인다).
   */
  vennLayout?: "size" | "fixed";
  // ── reaviz 프로퍼티 대응 (2026-12-01 — 사용자 「누락된 reaviz prop 추가」). 값이 없으면 종류의 기본 (코드 `??` —
  //   binding 기본값은 모든 종류의 해석 props 에 들어가므로 두지 않는다).
  /** 호 모서리 둥글기 px (gauge — reaviz `RadialGaugeArc` `cornerRadius`, 기본 0). 두께의 반까지. */
  cornerRadius?: number;
  /** 칸 모서리 px (heatmap 기본 2 · calendar 2.5 — reaviz `HeatmapCell` `rx`). */
  cellRadius?: number;
  /** 칸 사이 틈 = 칸 짧은 변의 % (heatmap, 기본 10 · 0 ~ 50 — reaviz `HeatmapSeries` `padding`). */
  cellPadding?: number;
  /** 노드 열 정렬 (sankey, 기본 justify — reaviz `Sankey` `justification`). */
  nodeAlign?: ChartSankeyAlign;
  /** 노드 이름표 자리 (sankey, 기본 outside — reaviz `Sankey` `labelPosition`). */
  nodeLabelPosition?: ChartNodeLabelPosition;
  /** 칸 사이 틈 px (treemap, 기본 2 · 0 ~ 20 — reaviz `TreeMap` `paddingInner`). */
  tilePadding?: number;
  /** 칸 안 글자 가로 자리 (treemap, 기본 start — reaviz `TreeMapLabel` `placement`). */
  tileLabelAlign?: ChartTileLabelAlign;
  /** 막대 모서리 px (bar, 기본 0 — reaviz `Bar` `rx` · `ry`). */
  barRadius?: number;
  /** 막대 모서리 네 방향 px — 있는 방향만 `barRadius` 를 이긴다 (상자의 물리 모서리). */
  barRadiusTopLeft?: number;
  barRadiusTopRight?: number;
  barRadiusBottomRight?: number;
  barRadiusBottomLeft?: number;
  /** 범주 사이 틈 = 칸의 % (bar, 기본 10 · 0 ~ 90 — reaviz `BarSeries` `padding`). */
  barPadding?: number;
  /** 묶음 안 막대 사이 틈 px (bar 나란히, 기본 0 · 0 ~ 40). */
  barGap?: number;
  /**
   * 막대 자리의 값 축 전체 배경 막대 (bar, 기본 false — reaviz `Bar` `guide` · `GuideBar`). radial column 은 기본
   * true (reaviz `RadialBar` `guide` — `RadialGuideBar`, 가리킬 때만 0.2, 5단계 D6).
   */
  guideBar?: boolean;
  /**
   * radial column 막대를 고리 조각으로 (기본 false — reaviz `RadialBar` `curved`: 안 · 바깥 호가 같은 각도, 칸 사이
   * `padAngle` 0.01). 끄면 폭이 일정한 바큇살 (안 호 길이 = 바깥 호 길이, 5단계 D6).
   */
  curvedBars?: boolean;
  /** 막대 값 끝 선 (bar, 기본 false — reaviz `Bar` `rangeLines` · `RangeLines`). */
  rangeLines?: boolean;
  /** 값 끝 선 두께 px (bar, 기본 누적 3 · 그 밖 1 · 1 ~ 10 — reaviz `RangeLines` `strokeWidth`, 3단계 D3a). */
  rangeLineWidth?: number;
  /** 값 끝 선 자리 (bar, 기본 top = 값 쪽 끝 · bottom = 바닥선 쪽 — reaviz `RangeLines` `position`). */
  rangeLinePosition?: "top" | "bottom";
  /**
   * 묶음 사이 틈 px (bar 나란히 · 시리즈 둘 이상, 0 ~ 100 — reaviz `BarSeries` `groupPadding`, 3단계 D3a). 없으면
   * `barPadding` (칸의 %).
   */
  groupPadding?: number;
  /** 막대 값 글자 자리 (bar, 기본 top — reaviz `BarLabel` `position`). */
  valueLabelPosition?: "top" | "center" | "bottom";
  /** 조각 바깥 반지름 ∝ 값 (pie, 기본 false — reaviz `PieArcSeries` `explode`). */
  explode?: boolean;
  /** 작은 조각 (6° 미만) 에도 바깥 이름표 (pie, 기본 false — reaviz `PieArcSeries` `displayAllLabels`). */
  displayAllLabels?: boolean;
  /** 막대 최소 길이 px (bar, 기본 0 — reaviz `Bar` `minHeight` · Recharts `minPointSize`). */
  barMinHeight?: number;
  // ── 직교 축 · 격자 (reaviz `LinearAxis` · `GridlineSeries`, 2단계 D2a 2026-12-01) — bar · line · area · scatter.
  /** 눈금 글자 최대 글자 수 (기본 18 · 0 = 줄이지 않음 — reaviz `LinearAxisTickSeries` `ellipsisLength`). */
  ellipsisLength?: number;
  /** 축선 (기본 true — reaviz `LinearAxis` `axisLine`). `showAxis` 가 꺼지면 같이 꺼진다. */
  axisLine?: boolean;
  /** 눈금선 (기본 true — reaviz `LinearAxisTickSeries` `line`). */
  tickLines?: boolean;
  /** 눈금 글자 (기본 true — reaviz `LinearAxisTickSeries` `label`). 끄면 그 여백도 없다. */
  tickLabels?: boolean;
  /**
   * 눈금 글자를 한쪽 화면 축에만 (ADR-352 — `x` 가로 · `y` 세로, `gridDirection` 과 같은 어휘). 미지정 · `both` = 두
   * 축. `tickLabels: false` 가 우선이다.
   */
  tickLabelAxis?: "both" | "x" | "y";
  /** 격자선 방향 (기본 all — reaviz `Gridline` `direction`: x = x 눈금의 세로선, y = y 눈금의 가로선). */
  gridDirection?: ChartGridDirection;
  /**
   * 격자 끝 흐림 (ADR-352 Phase 1-C — 참조 `.ts-chart__grid` 의 mask). 켜면 가로로 그은 격자선의 좌우 끝이 투명으로
   * 풀린다 (구간 비율은 rule `chart.gridFade`). 세로 격자선은 그대로다. 미지정 · false = 흐림 없음.
   */
  gridFade?: boolean;
  /** 범주 칸 하나 걸러 칠한 띠 (bar, 기본 false — reaviz `GridStripe`). */
  gridStripes?: boolean;
  /** 가로 축 자리 (기본 end = 아래 — reaviz `LinearXAxis` `position`). */
  xAxisPosition?: ChartAxisPosition;
  /** 세로 축 자리 (기본 start = 왼쪽 — reaviz `LinearYAxis` `position`). */
  yAxisPosition?: ChartAxisPosition;
  /** 값 축 눈금 하나당 px (기본 0 = 세로 30 · 가로 75 — reaviz `LinearAxisTickSeries` `tickSize`). */
  tickSpacing?: number;
  /**
   * 값 눈금 수 (ADR-352 — `few` = rule `chart.valueTickLimit` 개를 넘지 않는다, 미지정 · `auto` = 눈금 간격 px 로만).
   * `tickSpacing` 을 적으면 그 값이 이긴다.
   */
  tickDensity?: "auto" | "few";
  /**
   * 범주 X 축 눈금 글자 회전 (기본 auto — reaviz `LinearAxisTickLabel` `rotation`: true = 가장 넓은 글자가 칸을 넘으면
   * -30° 씩, 숫자 = 그 각도). none = 돌리지 않는다 (솎기만), 각도 = 늘 그만큼. 세로 방향 범주 축만 읽는다 (2단계 D2b).
   */
  tickRotation?: ChartTickRotation;
  /**
   * 보조 축 (기본 none — reaviz `secondaryAxis`, 2단계 D2c). 같은 scale 의 축을 반대쪽 변에 하나 더 그린다 (격자
   * 없음): x = 가로 축, y = 세로 축, both = 둘 다. 축 자리가 center 면 반대쪽이 없어 그리지 않는다.
   */
  secondaryAxis?: ChartSecondaryAxis;
  /** sankey 흐름 칠 불투명도 % (기본 32 — reaviz `SankeyLink` `opacity`). */
  linkOpacity?: number;
  /** 지도 투영 (map, 기본 mercator — reaviz `Map` `projection`). */
  projection?: "mercator" | "naturalEarth";
  /** sankey 열 안 노드 순서 (기본 auto — reaviz `Sankey` `nodeSort`). */
  nodeSort?: "auto" | "input" | "value";
  /** treemap 묶음 머리글 높이 px (기본 글자 1.5 줄 — reaviz `TreeMap` `paddingTop`). */
  tilePaddingTop?: number;
  /** treemap 묶음 안쪽 여백 px (기본 0 — reaviz `TreeMap` `paddingOuter`). */
  tilePaddingOuter?: number;
  /** 선 두께 px (line · area, 기본 rule `chart.lineWidth` — reaviz `Line` `strokeWidth`). */
  lineWidth?: number;
  /** 선을 그린다 (radialArea, 기본 true — reaviz `RadialAreaSeries` `line`, null = 끔). */
  showLine?: boolean;
  /** 점 자리 (line · area 의 `showDots` — 전부 · 첫 점 · 끝 점 (reaviz `PointSeries` `show`) · 첫 점과 끝 점). */
  dotPosition?: "all" | "first" | "last" | "ends";
  /** 범위 띠 아래 · 위 경계 필드 (line · area — 값 필드와 같은 순서). */
  lowerFields?: readonly string[];
  upperFields?: readonly string[];
  /** 선 끝에 시리즈 이름 (line · area). */
  endLabels?: boolean;
  // ── ADR-352 Phase 4 — 실시간 화면의 모양 (미지정 = 지금 그림).
  /** 마지막 값을 끝 점 · 가로선 · 숫자로 보인다 (line · area 세로). */
  currentValue?: boolean;
  /** 선 · 면의 색 = 마지막 값이 바로 앞 값보다 오름 · 내림 · 같음 (line · area, 누적 아님 · 강조 시리즈). */
  trendColor?: boolean;
  /** 그림 영역의 바탕 무늬 — 네 변으로 갈수록 옅다 (line · area · bar). */
  plotPattern?: ChartPlotPattern;
  /**
   * 막대 · 면의 채우기 무늬 (bar · area, 기본 solid) — `stripes` 는 45° 빗금 (1px 선 · 4px 간격) 에만 칠이
   * 남는다 (reaviz `Mask` + `Stripes` — 사용자 결정 2026-11-30). 빗금 위 칠은 gradient 그대로.
   */
  fillPattern?: ChartFillPattern;
  /** 선 · 막대 둘레의 같은 색 번짐 (bar · line · area, 기본 false — reaviz `glow` blur 5). */
  glow?: boolean;
  /** 번짐 세기 — Gaussian σ px (기본 5 · 0 ~ 20 — reaviz `Glow` `blur`, 5단계 D5b). */
  glowBlur?: number;
  /** 번짐 가로 · 세로 자리 px (기본 0 · −20 ~ 20 — reaviz `Glow` `x` · `y`, 5단계 D5b). */
  glowX?: number;
  glowY?: number;
  /** 번짐 불투명도 % (기본 100 · 0 ~ 100 — reaviz `Glow` `opacity`, 5단계 D5b). */
  glowOpacity?: number;
  /** 결측 값 너머로 선을 잇는다 (line · area, 기본 false). */
  connectNulls?: boolean;
  /**
   * 선 색을 세로 gradient 로 (line · area 의 선, 기본 false — reaviz `Line` `gradient`: 선 상자 아래 0.3 → 80 % 지점
   * 1, 5단계 D5c).
   */
  lineGradient?: boolean;
  /**
   * 선 · 면의 진행축 끝 흐림 (ADR-352 Phase 1-C — line · area). `start` · `end` · `both` 쪽 끝에서 선과 채움이 투명으로
   * 풀린다 (그림 영역 기준 — 구간 비율은 rule `chart.edgeFade`). 미지정 · `none` = 흐림 없음. 점 · 값 글자 · 활성점은
   * 그대로다.
   */
  edgeFade?: ChartEdgeFade;
  /**
   * 가리킴 표시 방식 (ADR-352 Phase 1-C — line · area · bar · pie). `spotlight` 는 가리킨 것만 선명하게 둔다: 선 · 면은
   * 나머지를 흐리고 가리킨 시점의 앞 · 뒤 관측 사이만 계열색으로 다시 긋고, 막대는 나머지 막대를 흐리고 값 끝에 점을,
   * 원형은 가리킨 조각을 바깥으로 옮기고 나머지 조각을 흐린다. 수치 (불투명도 · 거리 · 전환 시간) 는 rule
   * `chart.spotlight`. 미지정 · `default` = 지금 표시. DOM 전용이다 — Canvas 에는 가리킴이 없다.
   */
  hoverStyle?: ChartHoverStyle;
  /**
   * 툴팁 자리 (ADR-352 Phase 1-C — line · area · bar). `top` 은 가리킨 범주 옆, 그림 영역 위쪽에 고정한다 (포인터의
   * 세로 자리를 따르지 않는다 — 오른쪽 자리가 모자라면 왼쪽으로). 미지정 · `pointer` = 포인터를 따른다.
   */
  tooltipPlacement?: ChartTooltipPlacement;
  // ── ADR-352 Phase 2 — 가리킴 표시의 독립 설정 · 상세 툴팁 · 고정 (DOM 전용 — Canvas 는 읽지 않는다). 미지정 = 지금 표시.
  /**
   * 안내선 (line · area · 날짜로 묶은 scatter) — `solid` 양 끝이 흐려지는 실선, `dashed` 점선, `point` 바닥선에서 가리킨
   * 점까지. 미지정 · `auto` = 가리킴 표시 방식 (`hoverStyle`) 을 따른다.
   */
  guideLine?: ChartGuideLine;
  /** 안내선 두께 px (1 ~ 40, 미지정 1). */
  guideWidth?: number;
  /** 가리킨 점의 모양 (line · area · bar · scatter) — 미지정 · `auto` = 가리킴 표시 방식을 따른다. */
  hoverPoint?: ChartHoverPoint;
  /**
   * 축 배지 (line · area · bar · scatter) — `category` 범주 축, `value` 값 축 (가로선과 함께), `both` 둘 다. 미지정 ·
   * `auto` = 가리킴 강조일 때 범주 배지.
   */
  axisBadge?: ChartAxisBadge;
  /** 툴팁에만 나오는 상세 행 — 그림에 그리지 않는 필드 · 두 필드의 비율. 적은 필드만 읽는다. */
  tooltipFields?: readonly ChartTooltipField[];
  /** 툴팁 줄의 비교 (line · area · bar) — `previousDay` 는 시간축만. */
  tooltipCompare?: ChartTooltipCompare;
  /** 툴팁 줄의 점유율 (보이는 비음수 합 대비). */
  tooltipShare?: boolean;
  /** 상세 고정 — 고정 버튼을 두고, 선택 · 실행이 없는 차트는 표식을 눌러도 고정한다. */
  tooltipPin?: boolean;
  /** 툴팁이 가리킨 자리로 옮겨 가는 방식 — 미지정 · `instant` = 바로. */
  tooltipMotion?: ChartTooltipMotion;
  /** 가운데 합계 자리 (pie · radial) — `active` 가리킨 조각의 값과 이름, `share` 그 비율. 미지정 · `total` = 합계. */
  centerValue?: ChartCenterValue;
  /**
   * 범례 항목 옆의 값 — 계열 (또는 범주) 의 합, radar 는 평균. `share` 는 보이는 항목의 합 대비. Canvas 도 그린다. 미지정 ·
   * `none` = 이름만.
   */
  legendValues?: ChartLegendValues;
  /** 범례 항목 아래의 진행 막대 — 점유율 (radial 은 `valueMax` 에 대한 비율, funnel 은 첫 단계 대비). */
  legendBar?: boolean;
  /** 손익 색 (`signColors`) 의 범례 이름 — 하나라도 적으면 계열 대신 기준값 위 · 아래 두 항목을 낸다. */
  gainLabel?: string;
  lossLabel?: string;
  /** 같은 x 의 사건 주석을 한 이름표 (「첫 이름 +N」) 로 묶는다 — 가리키면 툴팁이 모두 편다. */
  groupEvents?: boolean;
  /** dumbbell 의 값 글자 — 끝 값만 (미지정) · 양 끝 모두. */
  valueLabelEnds?: "end" | "both";
  /** pie 의 범위 — 한 바퀴 (미지정) · 위쪽 반원. */
  pieSpan?: "full" | "half";
  /** 차트 아래 한 줄 안내 — 가리키면 그 대상의 이름 · 값이 대신 선다. 비면 자리도 없다. */
  hintText?: string;
  /**
   * 점 분산 px (scatter, 0 ~ 60) — 같은 x 의 점을 이 폭 안에서 좌우로 벌린다. 값은 그대로고 자리는 행 순서로 정해져 다시
   * 그려도 같다. 가리키기는 벌린 자리에서 가장 가까운 점이다.
   */
  jitter?: number;
  /**
   * 비교 값 필드 (radialColumn · radialArea — 전일 값 등). 이번 값이 없는 범주에 흐린 모양으로 그리고, 마지막 이번 값
   * 뒤에 지금 자리를 가리키는 바늘을 세운다. 툴팁에는 두 값이 나온다.
   */
  previousField?: string;
  /**
   * 값 0 이 이어지는 구간에도 선을 긋는다 (line · 누적 아닌 area 의 선, 기본 true — reaviz `Line` `showZeroStroke`).
   * false 면 그 점 · 앞 점 · 뒤 점이 모두 0 인 점에서 선을 끊는다 (`calculateShowStroke`, 5단계 D5c).
   */
  showZeroStroke?: boolean;
  /**
   * 모양 채우기를 세로 gradient 로 (sunburst · bubble, 기본 false — reaviz `SunburstArc` · `Bubble` `gradient`: 모양
   * 상자 아래 0.3 → 80 % 지점 1, 5단계 D5d). radial column 은 기본 true (reaviz `RadialBar` `gradient`, 5단계 D6).
   */
  shapeGradient?: boolean;
  /** 낱말 사이 여백 px (word cloud, 기본 3 · 0 ~ 20 — reaviz `WordCloud` `padding`, 5단계 D5d). */
  wordPadding?: number;
  /** 점 크기 필드 (scatter — 면적이 값에 비례). */
  sizeField?: string;
  /** 점 반지름 범위 px [작은, 큰] (scatter 의 sizeField, 기본 [3, 18]). */
  sizeRange?: readonly (number | string)[];
  /** 추세선 (scatter — linear 최소제곱). */
  fit?: ChartFit;
  /**
   * 사분면 이름 — 왼쪽 위 · 오른쪽 위 · 왼쪽 아래 · 오른쪽 아래 순서 (scatter, ztd 와 같은 순서). 기준은
   * 값 축 기준선 (`referenceLines` 의 첫 값) 과 x 평균 — ztd 의 `refLines.x` 에 해당하는 x 기준선이 없어서다.
   */
  quadrants?: readonly string[];

  // ── ADR-306 Phase 6 — 공통 상호작용 (사용자 결정 1, breakdown §8). 전부 선택적이고 비면 지금 그림 그대로.
  /**
   * 강조 대상 — 모드 (`max` · `min` · `first` · `last` · `none`) 또는 항목 이름, 여럿이면 합친다 (ztd
   * `highlight` — 판별 함수 · 인덱스는 받지 않는다). 비면 종류의 기본 강조 (family 는 지금과 같고, 시리즈
   * 종류는 강조 없음 — 팔레트 그대로). 시리즈 종류에 주면 강조 밖 시리즈 · 항목은 neutral 색.
   */
  highlight?: readonly string[];
  /** 주석 (line · area · bar · candlestick — 최대 `CHART_ANNOTATIONS_MAX`). 가로 기준선은 `referenceLines`. */
  annotations?: readonly ChartAnnotation[];
  /** 강조 시리즈 (비면 첫 시리즈) 를 `baseline` 위아래 색으로 (line · area, 누적이 아닐 때) — 아래는 neutral. */
  signColors?: boolean;
  /** `signColors` 의 기준값 (비면 0). */
  baseline?: number;
  /** 범위 띠를 그리기 시작하는 곳 — `forecast` 면 예측 주석의 시작 x 부터 (없으면 띠 없음). 비면 처음부터. */
  bandFrom?: ChartBandFrom;
  /** 범위 띠 밖으로 나간 점을 표시한다 (line · area). */
  outside?: boolean;
  /**
   * 범위 선택 (line · area · bar · candlestick) — `select` 는 끌어서 고른 구간의 등락 · 최고 · 최저,
   * `zoom` 은 그 구간으로 확대. Preview · Publish 의 실행 상태이고 저장하지 않는다 (Canvas 는 그대로).
   */
  brush?: ChartBrush;
  /**
   * 같은 이름의 차트 · 표끼리 가리킨 x (표는 행) 를 함께 보인다 (line · area · bar · candlestick · sparkline, Preview ·
   * Publish).
   */
  syncId?: string;

  // ── ADR-352 Phase 3 — 구간 (Preview · Publish 의 실행 상태를 켜는 설정, 비면 지금 그대로).
  /**
   * 같은 `syncId` 끼리 구간을 함께 쓴다 — `detail` 은 그 구간만 그리고, `overview` 는 전체를 그린 채 구간을 음영과 두
   * 손잡이로 보인다.
   */
  syncRange?: ChartSyncRangeRole;
  /** 확대 · 축소 · 이동 버튼과 Ctrl / Cmd + 휠. */
  zoomControls?: boolean;
  /** 기간 버튼 — 마지막에서 거슬러 센 수 (시간 축 = 일, 그 밖 = 개). */
  rangePresets?: readonly string[];
  /** heatmap 의 칸 폭 (px). 열이 넘치면 줄이지 않고 가로로 넘긴다 — 행 이름은 제자리에 남는다. */
  cellWidth?: number;
  // ── ADR-352 Phase 4 — 실시간 (Preview · Publish 의 실행 상태를 켜는 설정, 비면 지금 그대로).
  /** 연결한 데이터가 주기로 바뀔 때 — `latest` 는 받은 최신 결과, `history` 는 받은 것을 쌓은 최근 이력을 보인다. */
  liveMode?: ChartLiveMode;
  /** 이력의 개수 · 기간 (초) 상한 — 먼저 닿는 쪽으로 자른다. */
  liveCount?: number;
  liveSeconds?: number;
  /** 화면을 멈추고 다시 따라가는 버튼. */
  livePause?: boolean;
  // ── ADR-352 Phase 5 — 드릴다운 · 표 · 내보내기 (방문자의 조작을 켜는 설정, 비면 지금 그대로).
  /** 계층 (treemap · sunburst) 의 가지를 눌러 들어가고 경로 표시줄로 돌아온다. */
  drillDown?: boolean;
  /** 한 번에 보이는 단계 수 — 비면 끝까지. */
  drillDepth?: number;
  /** 지금 보는 가지의 하위 가지마다 범례 항목 하나 (드릴다운을 켰으면 누르면 들어간다). */
  branchLegend?: boolean;
  /** 차트와 표를 바꿔 보는 버튼. */
  tableView?: boolean;
  /** 지금 보이는 차트를 파일로 내려받는 버튼. */
  exportAs?: ChartExportAs;
  /** PNG 의 배율 (1 ~ 4, 기본 2). */
  exportScale?: number;
  /** 나눈 차트의 패널이 같이 쓰는 값 축 — 나누는 쪽이 정한다 (저장하지 않는다). */
  valueDomain?: readonly [number, number];
  /** 넘긴 heatmap 의 첫 열 — DOM host 의 뷰 상태 (저장하지 않는다). */
  firstColumn?: number;
  /**
   * 그림이 줄이는 것도 (너무 작은 칸 · 종류 자체의 상한 · 기간 묶음) 모두 대상으로 낸다 — 표가 읽는 장면만
   * (저장하지 않는다).
   */
  everyTarget?: boolean;
  /** 드릴다운의 지금 자리 — DOM host 의 뷰 상태 (저장하지 않는다). */
  drill?: ChartDrillView;
  // ── ADR-352 Phase 6 — 새 종류 10 의 역할 · 설정.
  /** 둘째 좌표 — route map 의 도착지, choropleth 의 표식. */
  longitudeField?: string;
  latitudeField?: string;
  /** 벡터의 동쪽 · 북쪽 성분 (vector field). */
  uField?: string;
  vField?: string;
  /** 향하는 방위 (vector field `bearing` — 북쪽 0°, 시계 방향). */
  directionField?: string;
  /** 칸 하나에 모인 값의 통계 (hexbin — 기본 count, choropleth — 같은 나라의 행이 여럿일 때. 비면 첫 행 + 진단). */
  cellStat?: "count" | "sum" | "mean";
  /** 육각 칸의 반지름 px (hexbin). */
  hexSize?: number;
  /** 색 · 등고선의 단계 수 (hexbin · choropleth · vector field 2 ~ 4, density 2 ~ 16). */
  colorSteps?: number;
  /** 색 단계의 경계값 — 비면 분위로 나눈다 (hexbin · choropleth · vector field). */
  colorEdges?: readonly (number | string)[];
  /** 세로 대역폭 (density — 가로는 `bandwidth`). 비면 표본에서 정한다. */
  bandwidthY?: number;
  treeLayout?: ChartTreeLayout;
  /** 처음에 펴 두는 단계 수 (node tree — 비면 끝까지). */
  openDepth?: number;
  /** 처음에 접어 두는 노드의 key (node tree). */
  collapsedNodes?: readonly string[];
  /** 가지를 눌러 접고 편다 (node tree). */
  nodeToggle?: boolean;
  /** 노드를 끌거나 「노드 이동」 대화상자로 옮긴다 (node link). */
  moveNodes?: boolean;
  mapRegion?: ChartMapRegion;
  /** 위경선 간격 (도). */
  graticule?: "none" | "10" | "20" | "30";
  /** 육지를 육각 점 격자로 그린다 (choropleth). */
  landDots?: boolean;
  /** 확대 · 이동 버튼, Ctrl / Cmd + 휠, 끌기, 지역 눌러 확대. */
  mapZoom?: boolean;
  /** 포인터를 따라 지도가 살짝 기운다 (choropleth — DOM 만). */
  pointerTilt?: boolean;
  /** 빗금으로 칠하는 상태의 이름 (choropleth 의 `color`). */
  stripedSeries?: readonly string[];
  markerShape?: ChartMarkerShape;
  /** 표식의 맥박 (choropleth — DOM 만, 동작 줄이기에서는 멈춘 고리). */
  markerPulse?: boolean;
  /** 끌기 · 버튼으로 돌린다 (globe). */
  globeTurn?: boolean;
  /** 처음 보는 가운데 (globe). */
  centerLongitude?: number;
  centerLatitude?: number;
  /** 좌표의 뜻 (vector field) — `geographic` 은 경위도로 읽고 눈금에 방위를 붙인다. */
  coordinates?: "plain" | "geographic";
  /** 가장 큰 벡터의 화살표 길이 px (vector field). */
  arrowLength?: number;
  /** 방문자가 옮긴 자리 — DOM host 의 뷰 상태 (저장하지 않는다). */
  visit?: ChartVisitView;
  // ── ADR-352 Phase 7-B — P1 로 배정한 예제의 모양 (모두 선택값, 비면 지금 그림).
  /** 값의 표준오차 필드 (line · area — `bandSource: confidence`). */
  errorField?: string;
  /** 면 채움이 옅어지기 시작하는 자리 — 값 쪽 끝에서 바닥선까지의 % (area, 0 ~ 100). 비면 처음부터. */
  areaFade?: number;
  /** 값 쪽 끝의 채움 불투명도 % (area, 0 ~ 100). 비면 rule `chart.areaFill.peak`. */
  areaPeak?: number;
  /** 바닥선의 채움 불투명도 % (area, 0 ~ 100). 비면 rule `chart.areaFill.base`. */
  areaBase?: number;
  /** 선 위쪽을 선에서 멀수록 옅게 칠한다 (line). */
  fillAbove?: boolean;
  /** 값 글자가 겹칠 때 — `auto` 는 막대에서는 돌려 보고 그래도 넘치면 빼고, 선 · 면에서는 위아래로 비켜 보고 겹치면 뺀다 (bar · line · area). */
  valueLabelFit?: "all" | "auto";
  /** 막대를 둥근 사각 단위로 쌓는다 (bar 나란히 · 시리즈마다). */
  barShape?: "solid" | "blocks";
  /** 막대 자리의 값 축 전체에 옅은 바탕 막대를 늘 그린다 (bar). */
  barTrack?: boolean;
  /** 채움이 팔레트의 앞 색에서 뒤 색으로 이어진다 (bar 는 막대 길이 · gauge 는 호 · meter 는 칸을 따라). */
  colorRamp?: boolean;
  /** 점 테두리 px — 점과 고리 사이의 바탕색 띠 (scatter, 0 ~ 8). */
  dotBorder?: number;
  /** 점과 바깥 고리의 간격 px (scatter, 0 ~ 20). 비면 rule 의 고리 비율. */
  ringGap?: number;
  /** 바깥 고리의 두께 px (scatter, 0.5 ~ 8). 비면 기본 선 두께. */
  ringWidth?: number;
  /** 범위 띠를 어디서 얻나 (line · area) — `fields` 는 상 · 하한 열 (기본), `bollinger` 는 이동평균 ± 표준편차, `confidence` 는 오차 열 (`errorField`) 과 신뢰 수준. */
  bandSource?: "fields" | "bollinger" | "confidence";
  /** `bollinger` 의 이동 구간 (점 수, 2 ~ 200 · 기본 20). 앞 구간은 띠가 없다. */
  bandPeriod?: number;
  /** `bollinger` 의 표준편차 배수 (0.5 ~ 5 · 기본 2). */
  bandWidth?: number;
  /** `confidence` 의 신뢰 수준 % (기본 [95]) — 수준마다 띠 하나. */
  confidenceLevels?: readonly (number | string)[];
  /** 띠의 모양 (line) — `whiskers` 는 범주마다 오차 막대이고 범주를 칸 가운데에 둔다. */
  bandShape?: "area" | "whiskers";
  /** 띠의 채움 (line · area) — `gradient` 는 위에서 아래로 옅다. */
  bandFill?: "solid" | "gradient" | "stripes";
  /** 띠의 위 경계선 (line · area, 기본 none). */
  bandUpperLine?: "none" | "solid" | "dashed" | "dotted";
  /** 띠의 아래 경계선 (line · area, 기본 none). */
  bandLowerLine?: "none" | "solid" | "dashed" | "dotted";
  /** `bollinger` 의 가운데 (이동평균) 선 (기본 dashed). */
  bandCenterLine?: "none" | "solid" | "dashed" | "dotted";
  /** 둘째 값 축 (레이어) 의 하한. */
  secondaryMin?: number;
  /** 둘째 값 축 (레이어) 의 상한. */
  secondaryMax?: number;
  /** 항목을 늘어놓는 방향 (dumbbell · beeswarm) — `rows` 는 가로 값 축 (기본), `columns` 는 세로 값 축. 공용 `orientation` 은 기본값 (vertical) 이 모든 종류에 들어가 지금 가로인 종류의 방향을 알 수 없다. */
  itemLayout?: "rows" | "columns";
  /** 값으로 낸 순위의 1위 (bump) — 큰 값 (기본) · 작은 값. */
  rankOrder?: "descending" | "ascending";
  /** 어느 쪽이 좋은 변화인가 — 증감 색의 뜻 (slope · sparkline · line · area). 기본 higher. */
  betterWhen?: "higher" | "lower";
  /** 값을 가리키는 바늘 (gauge). */
  needle?: "none" | "line" | "gradient" | "triangle" | "polygon";
  /** 바늘 끝의 자리 (gauge) — 호의 안쪽 (기본) · 호 위 · 호의 바깥 끝. */
  needleTip?: "inner" | "outer" | "edge";
  /** 바늘 길이 — 반지름의 % (gauge, 5 ~ 100 · 기본 40). */
  needleLength?: number;
  /** 눈금자 (gauge) — 호의 안쪽 · 바깥쪽에 큰 눈금과 작은 눈금. */
  gaugeScale?: "none" | "inside" | "outside";
  /** 눈금자의 숫자 (gauge) — 양 끝 (기본) · 큰 눈금마다. */
  scaleLabels?: "none" | "ends" | "all";
  /** 값까지의 부채꼴 채움 (gauge) — 각도를 따라 · 바깥으로 갈수록 · 빗금. */
  sectorFill?: "none" | "conic" | "radial" | "stripes";
  /** 호 바깥의 가는 진행 고리 (gauge). */
  outerRing?: boolean;
  /** 호 안쪽의 동심 점열 수 (gauge, 0 ~ 8) — 값까지 켜진다. */
  dotRings?: number;
  /** 가운데 숫자를 두르는 원판 (gauge). */
  centerDisc?: boolean;
  /** 마지막 구간 (`bands` 의 끝 경계부터 상한까지) 을 경고색 호로 보인다 (gauge). */
  bandArc?: boolean;
  /** 호 바깥의 비율 눈금 0 · 25 · 50 · 75 · 100 % (radial). */
  angleTicks?: boolean;
  /** 동심선마다의 값 글자 (radar). */
  ringLabels?: boolean;
  /** 비교 값 (`previousField`) 을 채우는 무늬 (radialColumn). */
  previousPattern?: ChartFillPattern;
  /** 분기 사이를 벌리고 제목 (Q1 ~ Q4) 을 단다 (calendar) — 간격만 · 실선 · 점선. */
  quarterSplit?: "none" | "gap" | "solid" | "dashed";
  /** 요일 글자 (calendar) — Mon (기본) · M · 없음. */
  weekdayLabels?: "short" | "narrow" | "none";
  /** 색 범례의 모양 (calendar) — 단계 칸 (기본) · 이어진 띠. */
  legendStyle?: "steps" | "gradient";
  /** 흐름의 색 (sankey) — 출발 → 도착 (기본) · 출발 노드 색 · 도착 노드 색 · 모두 한 색. */
  linkColor?: "gradient" | "source" | "target" | "single";
  /** 노드 이름표의 방향 (sankey). */
  nodeLabelAngle?: "horizontal" | "vertical";
  /** 타일을 나누는 방식 (treemap) — 정사각에 가깝게 (기본) · 반씩 · 한 줄로. */
  tileLayout?: "squarify" | "binary" | "slice";
  /** 칸의 모양 (waffle). */
  cellShape?: "square" | "circle";
  /** 이름 옆 (아래) 의 비율 대신 값을 적는다 (treemap · sunburst). */
  labelAmount?: boolean;
  /** 바깥 고리의 이름을 조각 안에 적는다 (sunburst). */
  labelInside?: boolean;
}

export type ChartTreeLayout = "horizontal" | "vertical" | "radial";
export type ChartMapRegion =
  | "world"
  | "data"
  | "africa"
  | "asia"
  | "europe"
  | "northAmerica"
  | "southAmerica"
  | "oceania";
export type ChartMarkerShape =
  "circle" | "pin" | "square" | "diamond" | "triangle" | "auto";

/** ADR-352 Phase 6 — 방문자가 옮긴 자리. 표 · 내려받기도 이 값을 읽는다. */
export interface ChartVisitView {
  /** 평면 지도 — 배율과 가운데 (경위도). */
  camera?: { zoom: number; longitude: number; latitude: number };
  /** 포인터를 따라 기운 각도 (`pointerTilt`) — 자리 위에 더한다. */
  tilt?: { longitude: number; latitude: number };
  /** 지구본의 가운데. */
  turn?: { longitude: number; latitude: number };
  /** 옮긴 노드의 자리 — 그림 영역의 비율 (0 ~ 1). */
  nodes?: Readonly<Record<string, readonly [number, number]>>;
  /** 접은 노드의 key — 있으면 (비었어도) 처음 접힘 대신 이 값. */
  closed?: readonly string[];
  /** 누르면 접히는 그림이다 (node tree) — 접을 수 없는 노드는 선택 key 를 싣지 않는다. */
  press?: boolean;
}

export type ChartExportAs = "none" | "svg" | "png" | "both";

export interface ChartDrillView {
  /** 보는 가지 — 뿌리에서부터의 이름 (`treePathKey` 와 같은 순서). 비면 전체. */
  path: readonly string[];
  /** 표식을 누르면 들어간다 — 들어갈 수 있는 표식만 key 를 싣는다. */
  press: boolean;
}

export type ChartFit = "none" | "linear";

/** ADR-306 Phase 6 — 주석 종류 (ztd `Annotation.type`, 가로 기준선 `line` 은 `referenceLines` 가 맡는다). */
export type ChartAnnotationType =
  | "band"
  | "event"
  | "forecast"
  | "trend"
  | "weekends"
  // ADR-352 Phase 7-B
  | "deadline"
  | "projection";
export const CHART_ANNOTATION_TYPES: readonly ChartAnnotationType[] = [
  "band",
  "event",
  "forecast",
  "trend",
  "weekends",
  "deadline",
  "projection",
];
export const CHART_ANNOTATIONS_MAX = 8;

/**
 * 주석 한 칸. ztd 의 `x: [a, b]` · `y: [lo, hi]` · `from` 을 평평한 칸으로 (패널 목록 편집):
 * - `band`: `y` ~ `yEnd` (값 구간) 또는 `x` ~ `xEnd` (범주 · 날짜 구간).
 * - `event`: `x` 의 세로 표시 + 이름.
 * - `forecast`: `x` 부터 예측 (선이 파선, 구간 음영).
 * - `trend`: 강조 시리즈의 최소제곱 직선.
 * - `weekends`: 시간 축 (`dimensionScale: time`) 의 주말 음영. 막대는 날짜로 읽히는 범주의 칸.
 * - `deadline`: `x` 부터 끝까지 경고색 구간 + 시작선 + 이름. 오른쪽으로 옅어진다 (ADR-352 Phase 7-B).
 * - `projection`: 마지막 값에서 앞으로 이어 그은 점선. 축이 그만큼 길어진다.
 */
export interface ChartAnnotation {
  type: ChartAnnotationType;
  x?: string;
  xEnd?: string;
  y?: number | string;
  yEnd?: number | string;
  label?: string;
  /** 구간 (`band`) 의 채움 — 비면 옅은 면, `lines` 는 빗금 (ADR-352 Phase 4). */
  pattern?: "lines" | "gradient" | "solid";
  /** 주말 (`weekends`) — 하루가 이보다 좁으면 그리지 않는다 (px). 확대해 읽을 만해지면 선다 (ADR-352 Phase 7). */
  minDayWidth?: number;
  /** `forecast` — 끄면 음영 · 시작선 없이 점선만 (이름은 적었을 때만). */
  shade?: boolean;
  // ADR-352 Phase 7-B.
  /** `trend` · `projection` 의 선 모양 (비면 파선 · 점선). */
  lineType?: ChartLineType;
  /** `trend` 의 색 (`--chart-series-N`). 비면 기준선 색. */
  colorToken?: string;
  /** `trend` 의 양 끝 흐림. */
  fade?: ChartEdgeFade;
  /** `projection` — 마지막 값에서 몇 칸 앞까지 (1 ~ 60, 기본 7). `y` 를 적으면 그 값에 닿고, 비면 지금 추세로 간다. */
  steps?: number;
}

export type ChartPlotPattern = "none" | "lines" | "dots";
export type ChartLiveMode = "none" | "latest" | "history";
export type ChartBandFrom = "start" | "forecast";
export type ChartBrush = "none" | "select" | "zoom";
export type ChartSyncRangeRole = "none" | "detail" | "overview";

export type ChartRateBase = "previous" | "first";
export type ChartStreamOffset = "wiggle" | "silhouette";
export type ChartTexture = "front" | "all" | "none";
/** 막대 · 면 채우기 무늬 (`ChartProps.fillPattern`). */
/** 무늬 — 기하는 `marks/pattern.ts` 하나이고 두 consumer 가 같은 path 를 찍는다. `stripes` 만 45° 빗금 (ADR-194 부터). */
export type ChartMarkPattern =
  | "stripes"
  | "lines"
  | "dots"
  | "grid"
  | "checks"
  | "crosses"
  | "waves"
  | "dashes";
export type ChartFillPattern = "solid" | ChartMarkPattern;
export type ChartFrontRate = "label" | "strip" | "none";

/**
 * 호 두께 (`ChartProps.arcWidth` — 사용자 결정 2026-11-30, 값 · 종류별 뜻은 `arcWidth.ts`). `full` = 구멍
 * 없음 (pie · sunburst), `custom` = `arcWidthValue` (반지름의 %).
 */
export type ChartArcWidth = "full" | "thin" | "medium" | "thick" | "custom";

/** ADR-306 — 종류 안의 모양 (`shape`). rule 의 `variant` (상자) 와 다른 축이다. */
export type ChartShape =
  | "arc"
  | "semi"
  | "ring"
  | "ticks"
  // gauge 자유 각도 (`startAngle` · `endAngle` — reaviz `RadialGauge`, 4단계 D4d)
  | "custom"
  // gauge — 호를 그리지 않는다 (바깥 고리 · 점열 · 바늘만, ADR-352 Phase 7-B)
  | "none"
  // segmented
  | "tall"
  | "thin"
  // sparkline
  | "line"
  | "area"
  | "bar"
  // histogram · radialColumn (bar 와 함께)
  | "dots"
  | "step"
  // box
  | "box"
  | "violin"
  | "both"
  // funnel — 깔때기 셋을 겹친다 (reaviz `FunnelArc` `variant: "layered"`, 2026-12-01)
  | "layered";
/** funnel 열 글자의 세로 자리 (reaviz `FunnelAxisLabel` `position`). */
export type ChartStageLabelPosition =
  "top" | "middle" | "bottom" | "split" | "center";
export type ChartSankeyAlign = "justify" | "left" | "right" | "center";
export type ChartNodeLabelPosition = "outside" | "inside";
export type ChartTileLabelAlign = "start" | "middle" | "end";
export type ChartSort = "none" | "ascending" | "descending";

/** ADR-217 — RSC `ReferenceLineOptions` 의 채택 부분집합 (`value` · `label` · `lineType` · `layer`). */
export interface ChartReferenceLine {
  /** 값 축 좌표 (expand 는 0–100 정규화 단위). 비유한 값은 진단. */
  value: number;
  /** 선 끝 안쪽 라벨 (없으면 선만). */
  label?: string;
  /** 기본 `solid`. */
  lineType?: ChartLineType;
  /** `back` 은 격자 뒤 · 데이터 마크 앞, `front` (기본) 는 데이터 마크 뒤 · 축선 앞. */
  layer?: ChartReferenceLayer;
  /** 선 두께 px (기본 1 · 1 ~ 10 — reaviz `LinearValueMarker` · `RadialValueMarker` `thickness`, 5단계 D5a). */
  thickness?: number;
  /**
   * 어느 축의 값인가 — `y` (기본) 는 값 축 선, `x` 는 x 값의 세로선 (scatter 의 숫자 x 축만 — reaviz
   * `LinearValueMarker` `direction: "vertical"`, 5단계 D5a).
   */
  axis?: ChartReferenceAxis;
}
export type ChartReferenceAxis = "y" | "x";
export type ChartLineType = "solid" | "dashed" | "dotted";
export type ChartReferenceLayer = "back" | "front";

/** ADR-216 — 범주 축 스케일 (RSC `ScaleType` 의 `band` · `time` 에 해당). */
export type ChartDimensionScale = "category" | "time";

/** ADR-211 §2.4 — 넘칠 때의 처리. */
export type ChartBudgetOverflow =
  "auto" | "window" | "aggregate" | "extrema" | "others";
/** ADR-211 §2.4 — bucket 집계 통계. `mean` 은 bucket 안 **범주 값** 의 평균이다. */
export type ChartBudgetAggregate = "sum" | "mean" | "median" | "max" | "min";
/** ADR-211 §2.3 — 범주 축 종류. */
export type ChartBudgetAxis = "auto" | "category" | "ordinal";

export interface ChartSize {
  width: number;
  height: number;
}

/**
 * rule 에서 뽑은 기하용 metric — **토큰이 아니라 해소된 숫자만**.
 * 색 토큰은 여기 오지 않는다 (consumer 가 series 인덱스로 해소).
 */
export interface ChartMetrics {
  /** plot 바깥 여백 */
  padding:
    number | { top: number; right: number; bottom: number; left: number };
  /** tick 글자 크기 — 차트 기본 글자 (글자 mark 의 `fontScale` 기준) */
  fontSize: number;
  /** 범례 글자 크기 — 축 글자보다 한 단계 크다 (reaviz 범례 12 · 축 11, 사용자 결정 2026-11-30) */
  legendFontSize: number;
  /** 기본 선 두께 — 다각형 (radar) · family 선, 점 반지름도 여기서 파생 (`dotRadius`) */
  strokeWidth: number;
  /** 선 · 면 차트의 시리즈 선 두께 (면은 위 경계선) — 사용자 결정 2026-11-29 (2 → 3) */
  lineWidth: number;
  /** 격자선이 점선 (`gridLine: dashed`) 일 때의 패턴 — 사용자 결정 2026-11-29 (reaviz `2 5`) */
  gridDash: readonly number[];
  /** 직교 축 눈금 표시 길이 px (0 = 없음) — 사용자 결정 2026-11-30 (reaviz `LinearAxisTickLine` size 5) */
  tickSize: number;
  /** 직교 축 축선 · 눈금 표시의 투명도 (축 글자는 그대로) — 사용자 결정 2026-11-30 */
  axisOpacity: number;
  /** 산점도 점 반지름 px — 사용자 결정 2026-11-30 (reaviz `ScatterPoint` size 4) */
  pointRadius: number;
  /**
   * 산점도 점의 바깥 고리 (사용자 결정 2026-12-25) — 고리 반지름 = 점 반지름 × 이 값, 두께 = `strokeWidth`, 점과 같은 색.
   * 0 = 고리 없음.
   */
  pointRing: number;
  /** 바깥 고리의 두께 px — 산점도가 적었을 때만 (`ringWidth`), 없으면 `strokeWidth`. */
  ringWidth?: number;
  /**
   * 막대 모서리 기본 px (사용자 결정 2026-12-25 — rule `chart.barRadius` 의 radius 토큰을 푼 값이라 테마의 모서리
   * 단계를 따른다). prop `barRadius` 가 있으면 그 값이 이긴다 (`chartBarStyle`).
   */
  barRadius: number;
  /** 선 · 면 끝 흐림 (`ChartProps.edgeFade`) 의 한쪽 구간 — 그림 영역 진행축 길이 대비 비율 (0 ~ 0.5). */
  edgeFade: number;
  /** 격자 끝 흐림 (`ChartProps.gridFade`) 의 한쪽 구간 — 그림 영역 가로 길이 대비 비율 (0 ~ 0.5). */
  gridFade: number;
  /** `tickDensity: few` 의 값 눈금 상한 개수. */
  valueTickLimit: number;
  /**
   * 면 차트 채움의 세로 명암 (사용자 결정 2026-12-25 — 참조 area: 값 쪽 끝 0.3 → 바닥선 0, 아래로 흐려진다).
   * `peak` = 값 쪽 끝 (바닥선에서 가장 먼 곳) 의 불투명도, `base` = 바닥선의 불투명도. 균일 채움
   * (`shapeGradient: false`) 은 `peak` 한 값이다.
   */
  areaFill: ChartAreaFill;
  /** 가리킴 강조 (`ChartProps.hoverStyle: spotlight`) 의 수치 — DOM 의 가리킴 표시가 읽는다. */
  spotlight: ChartSpotlight;
  /** 팔레트 길이 — series 인덱스 순환(modulo)의 기준 */
  seriesCount: number;
  // ── ADR-211 — 표시 예산 (rule chart 채널, D3 SSOT). 테마 채널이 아니라 상수다 —
  //   P0 실측에서 light/dark 가 같았다 (`docs/adr/evidence/211-p0-spike.md` §1).
  /** bar 슬롯 (막대 + 틈) 최소 폭 px */
  minSlot: number;
  /** line/area 점 간 최소 간격 px */
  minPointGap: number;
  /** pie 조각 최소 호 길이 px (바깥 둘레 기준) */
  minArc: number;
  /** radar 축(스포크) 간 최소 호 길이 px */
  minAxisGap: number;
  /** radial 링 최소 두께 px (`RING_GAP` 포함) */
  minRing: number;
  /** `M` — 차트 하나의 요소 마크 총수 상한 (rect · 조각 · 점 · 링 · dot · 값 라벨) */
  markBudget: number;
  /** `P` — line/area 경로 점 총수 상한 (`S × 그려지는 슬롯`) */
  pointBudget: number;
  /** `R` — 모델 계산에 넣는 원본 행 상한 (두 leg 동일) */
  rowCap: number;
  /** 창 트랙이 플롯 아래에 예약하는 높이 px (두 leg 동일 예약) */
  windowTrackHeight: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type TextAnchor = "start" | "middle" | "end";
export type TextBaseline = "top" | "middle" | "bottom";
/** `reference` (ADR-217) 는 기준선 라벨 — 두 consumer 가 `chart.reference` 토큰으로 쓴다. */
export type TextRole = "tick" | "legend" | "empty" | "value" | "reference";
/** 면 차트 채움 명암의 두 끝 (`ChartMetrics.areaFill`). */
export interface ChartAreaFill {
  peak: number;
  base: number;
}

/**
 * 가리킴 강조의 수치 (`ChartMetrics.spotlight` — rule `chart.spotlight`). 불투명도는 가리킨 것이 있을 때 **나머지** 의 값이다.
 */
/** 가리키지 않은 표식의 불투명도 이름 — 값은 rule `chart.spotlight` (참조의 종류별 실측). */
export type ChartRestKey =
  | "restMark"
  | "restCell"
  | "restPin"
  | "restRank"
  | "restTrail"
  | "restSpark"
  | "restFlow"
  | "restRoute"
  | "restContour"
  | "restRegion";

export interface ChartSpotlight extends Record<ChartRestKey, number> {
  /** 선 (가리킨 구간 밖) 의 불투명도. */
  line: number;
  /** 면의 채움 · 윤곽 (가리킨 구간 밖) 의 불투명도. */
  area: number;
  /** 가리키지 않은 막대의 불투명도. */
  bar: number;
  /** 가리키지 않은 원형 조각의 불투명도. */
  arc: number;
  /** 가리킨 원형 조각이 바깥으로 옮겨 가는 거리 px. */
  arcShift: number;
  /** 옮기는 대신 그만큼 바깥 반지름을 키운다 (`hoverStyle: grow` — host 가 싣는다, rule 값이 아니다). */
  arcGrow?: boolean;
  /** 가리킨 점의 반지름 px. */
  pointRadius: number;
  /** 가리킨 점 둘레의 옅은 원 — 반지름 px · 불투명도. */
  haloRadius: number;
  haloOpacity: number;
  /** 강조가 바뀌는 시간 ms (동작 줄이기에서는 0). */
  duration: number;
  /** 가리킨 범주의 안내선 — 1px 실선이 양 끝에서 이 비율 (그림 영역 교차축) 만큼 흐려진다. */
  guideFade: number;
  /** 막대 값 끝 점의 테두리 굵기 px (바탕색 — 막대 위에서 점이 가려지지 않는다). 선 · 면의 점은 테두리가 없다. */
  barRing: number;
  /** 범주 배지 — 그림 영역 끝 (범주 축 쪽) 과 배지 사이의 틈 px. */
  pillGap: number;
  /** 범주 배지의 글자 굵기. */
  pillWeight: number;
  /** 가리키지 않은 산점도 점의 불투명도 · 흐림 반지름 px (참조 scatter — 점 구름이 옅게 번지고 가리킨 점만 또렷하다). */
  point: number;
  pointBlur: number;
  /** 가리킨 산점도 점의 표식 (점 + 고리) 배율 — 그 위에 `pointRadius` 의 활성점이 선다. */
  pointScale: number;
  /** 가리킨 도형 (radar) 의 배율. */
  shapeScale: number;
  /** 가리킨 도형의 선 굵기 px. */
  shapeStroke: number;
  /** 가리킨 도형 둘레 번짐의 반지름 px. */
  shapeGlow: number;
  /** 균일 채움인 도형을 가리켰을 때의 채움 불투명도. */
  shapeFill: number;
  /** 가리킨 고리 (radial) 의 배율. */
  ringScale: number;
  /** 가리킨 칸 (calendar · heatmap — `hoverStyle: grow`) 의 배율. */
  cellScale: number;
}

/** 가리킴 표시 방식 (`ChartProps.hoverStyle`) — `default` 는 미지정과 같다 (패널의 끄기). */
export type ChartHoverStyle =
  | "default"
  | "spotlight"
  // 원형 — 가리킨 조각을 옮기는 대신 바깥으로 키운다 (ADR-352 Phase 2).
  | "grow";
/** 툴팁 자리 (`ChartProps.tooltipPlacement`) — `pointer` 는 미지정과 같다. */
export type ChartTooltipPlacement = "pointer" | "top";
/** 안내선 (`ChartProps.guideLine`) — `auto` 는 미지정과 같다. */
export type ChartGuideLine =
  "auto" | "none" | "solid" | "plain" | "dashed" | "point";
/** 가리킨 점 (`ChartProps.hoverPoint`) — `auto` 는 미지정과 같다. */
export type ChartHoverPoint = "auto" | "none" | "dot" | "ring";
/** 축 배지 (`ChartProps.axisBadge`) — `auto` 는 미지정과 같다. */
export type ChartAxisBadge = "auto" | "none" | "category" | "value" | "both";
export type ChartTooltipCompare = "none" | "previous" | "previousDay";
export type ChartTooltipMotion = "instant" | "eased" | "spring";
/** 범례 항목의 값 (`ChartProps.legendValues`) — `none` 은 미지정과 같다. */
export type ChartLegendValues = "none" | "value" | "share" | "both";
export type ChartCenterValue = "total" | "active" | "share";
/** 툴팁 상세 행 하나 (`ChartProps.tooltipFields`). */
export interface ChartTooltipField {
  /** 읽는 필드 (`#<fieldId>` 또는 key). */
  field: string;
  /** 이름 (비면 필드 이름). */
  label?: string;
  /** 대상이 여러 행을 덮고 값이 다를 때의 집계. 비면 값이 모두 같을 때만 적는다. */
  aggregate?: "sum" | "mean" | "min" | "max";
  /** 이 필드로 나눈 비율을 적는다. */
  divideBy?: string;
  format?: "auto" | "decimal" | "currency" | "percent";
}

/**
 * 가리킴 강조가 다시 긋는 계열 선 (`ChartScene.hoverLines`) — 그린 선 표식에서 채움 · 끝 흐림을 뺀 것 (면은 위 경계선).
 * 나눠 칠한 선이면 그 조각을 그대로 싣는다 (예측 파선 · 기준값 아래 neutral · 자르기 상자 — 다시 그어도 뜻이 남는다).
 * DOM 이 가리킨 범주의 앞 · 뒤 관측 사이만 잘라 긋는다. scene mark 가 아니다 — Canvas 에는 가리킴이 없다.
 */
export interface ChartHoverLine {
  /** 격자의 계열 자리 (`ChartActivePoint.si` 와 같은 뜻). */
  si: number;
  mark: PathMark;
}

/**
 * 가리킴 강조가 흐리는 base 계열 표식 (`ChartScene.hoverDim`) — `mark` 는 `ChartScene.marks` 의 자리. 선 · 면은 가리킨
 * 범주가 있으면 통째로, 막대 (· 그 값 끝 선) 는 `ci` 가 가리킨 범주가 아닐 때, 산점도의 점 (`point`) 은 가리킨 대상이
 * 있으면 통째로 흐린다 (가리킨 점은 활성 표식이 위에 다시 그린다). 만드는 쪽이 싣는다 — 읽는 쪽이
 * path 글자나 상자 자리로 맞춰 보지 않는다. DOM 전용.
 */
export interface ChartHoverDim {
  mark: number;
  kind: "line" | "area" | "bar" | "point";
  /** 막대의 범주 index (`band-<ci>` 대상과 같은 자리). */
  ci?: number;
}

/** 선 · 면의 끝 흐림 쪽 (`ChartProps.edgeFade`) — 진행축의 시작 · 끝 · 양쪽. `none` 은 미지정과 같다 (패널의 끄기). */
export type ChartEdgeFade = "none" | "start" | "end" | "both";

/** 격자선 모양 — none 은 그리지 않는다, dashed 는 `ChartMetrics.gridDash` (reaviz `Gridline` `strokeDasharray`), solid 는 실선. */
export type ChartGridLine = "none" | "dashed" | "solid";
/** 격자선 방향 — reaviz `Gridline` `direction`. */
export type ChartGridDirection = "all" | "x" | "y";
/** 직교 축 자리 — reaviz `LinearAxis` `position` (가로 축: start 위 · end 아래, 세로 축: start 왼쪽 · end 오른쪽). */
export type ChartAxisPosition = "start" | "end" | "center";
/** 범주 X 축 눈금 글자 회전 — reaviz `LinearAxisTickLabel` `rotation` (auto = true, none = false, 각도 = 숫자). */
export type ChartTickRotation = "auto" | "none" | "30" | "45" | "60" | "90";
/** 보조 축 — reaviz `secondaryAxis` 를 같은 scale 의 반대쪽 축으로 (none · x · y · both). */
export type ChartSecondaryAxis = "none" | "x" | "y" | "both";
/** `reference` (ADR-217) 는 기준선 — `--chart-reference` / rule `chart.reference` 토큰. */
export type LineRole = "axis" | "grid" | "reference";

/**
 * ADR-306 — 시리즈 팔레트 밖의 뜻 있는 색 (breakdown §5.1). rule `Chart.chart` 의 같은 이름 채널을
 * 두 consumer 가 푼다 — DOM `--chart-<role>` · Skia TokenRef. 연속 색은 보간하지 않고 단계 토큰으로.
 */
export type ChartPaintRole =
  | "accent"
  | "neutral"
  | "positive"
  | "negative"
  | "step-0"
  | "step-1"
  | "step-2"
  | "step-3"
  | "step-4"
  /** 칸 안 글자 — accent · neutral 칠 위에서 읽히는 대비 색 (treemap · sunburst). */
  | "on-fill"
  /** 점 둘레 고리 — 선 · 면의 점 테두리 (reaviz `PointSeries` `stroke: rgba(255,255,255,0.5)`, 2026-12-01). */
  | "halo"
  /** 차트 바탕 — 겹친 도형을 가르는 테두리 · 뒤를 가리는 면 (다크 테마에서도 바탕을 따른다). */
  | "surface";
export const CHART_PAINT_ROLES: readonly ChartPaintRole[] = [
  "accent",
  "neutral",
  "positive",
  "negative",
  "step-0",
  "step-1",
  "step-2",
  "step-3",
  "step-4",
  "on-fill",
  "halo",
  "surface",
];

/**
 * ADR-327 Phase 2-e — family 표식이 그리는 선택 단위 (선택을 켠 Chart 만 싣는다 — HC1). 선택 밖이면 scene 단계의 칠
 * (`applySceneSelection`) 이 neutral 로 바꾼다 — 두 consumer 가 같은 scene 표식을 그려 대칭이다 (HC2). Skia · DOM 은 읽지 않는다.
 */
export interface MarkSelection {
  /**
   * 가리킴 강조 (`chartEmphasisOn`) 에서 이 표식이 남는 대상 (`ChartTarget.id`) — 다른 대상을 가리키면 흐린다. 없으면 `focus`,
   * 그것도 없으면 `brighten` 을 읽는다. 강조를 켠 Chart 만 싣는다 (HC1). Skia 는 읽지 않는다 (hover 없음).
   */
  stay?: readonly string[];
  /** 흐릴 때의 불투명도 — `ChartSpotlight` 의 열쇠. 없으면 종류의 값 (`CHART_EMPHASIS`). */
  rest?: ChartRestKey;
  /** 가리킨 표식의 배율 (가운데 기준 가로 · 세로). Skia 는 읽지 않는다. */
  activeScale?: readonly [number, number];
  /**
   * ADR-352 Phase 2 — 이 표식을 가리키는 범례 항목의 번호 (`LegendItem.focusKey`). 색이 아니라 항목으로 잇는 범례 (funnel 단계 ·
   * sankey 노드 · 손익 · calendar 단계) 만 싣는다. DOM 의 범례 흐리기가 읽고 Skia 는 읽지 않는다 (hover 없음).
   */
  legendKey?: number;
  /** 그리는 대상 id — key 는 그 대상의 `selectKey`. 없으면 `brighten` 의 대상. */
  selectTargets?: readonly string[];
  /**
   * 그리는 부분 key (대상 안 부분 — `ChartTargetPart.selectKey`). 선 · 띠처럼 부분 여럿을 잇는 표식은 모두 — 하나라도 고르면
   * 제 색 (칠 규칙 1). 비면 key 없는 표식 (구간으로 묶은 칸) — 선택이 있으면 neutral (규칙 2). `selectTargets` 보다 먼저.
   */
  selectKeys?: readonly string[];
}

export interface RectMark extends MarkSelection {
  kind: "rect";
  /**
   * 범례 hover 흐리기의 색 번호 (DOM `chart-key-N` — `markColorKey`). 역할 색 (`fillPaint`) 칠이라도 시리즈를 따르는 mark
   * (막대 목표의 차이 띠 — 3단계 D3b). Skia 는 읽지 않는다.
   */
  colorKey?: number;
  /**
   * 차트 hover 강조 (reaviz `Bar` · `PieArc` · `TreeMapRect` · `HeatmapCell` 대조, 사용자 2026-11-30) — 이 mark 가
   * 밝아지는 가리킨 대상 (`ChartTarget.id`) 목록. 대상을 가리키는 동안 DOM 이 Recharts 막대 · 호와 같은 밝기 filter
   * (`CHART_ACTIVE_BAR_BRIGHTNESS`) 를 건다. Skia 는 읽지 않는다 (hover 없음).
   */
  brighten?: readonly string[];
  /**
   * 차트 hover 흐리기 (sankey — reaviz 대조, 사용자 2026-11-30) — 이 mark 가 남는 가리킨 대상 (`ChartTarget.id`)
   * 목록. 대상을 가리키는 동안 목록에 없으면 DOM 이 흐린다. 없으면 흐리지 않는다. Skia 는 읽지 않는다 (hover 없음).
   */
  focus?: readonly string[];
  x: number;
  y: number;
  w: number;
  h: number;
  /** 팔레트 인덱스 (이미 seriesCount 로 modulo 됨) */
  seriesIndex: number;
  /** ADR-306 — 있으면 시리즈 팔레트 대신 이 역할 색으로 채운다. */
  fillPaint?: ChartPaintRole;
  /** ADR-306 — 채우기 불투명도 (미지정 1). */
  fillOpacity?: number;
  /**
   * 채우기 gradient (막대 — 사용자 결정 2026-11-29, 면과 같은 값). 있으면 `fillOpacity` 대신 stop 의
   * 불투명도로 채운다. 좌표는 scene px (DOM `userSpaceOnUse` · Skia linear gradient shader).
   */
  fillGradient?: PathFillGradient;
  /** 채우기를 45° 빗금에만 남긴다 (`ChartProps.fillPattern` — 두 consumer 가 같은 빗금 격자: `chartStripeLines`). */
  fillPattern?: ChartMarkPattern;
  /** 칠 둘레 번짐 (`ChartProps.glow` — `CHART_GLOW_SIGMA`). */
  glow?: boolean;
  /** 모서리 반지름 px (막대 `barRadius` · 네 방향 — Skia · DOM 둘 다 `barRectPath`). */
  radius?: number | { tl?: number; tr?: number; br?: number; bl?: number };
  /**
   * 진입 animation 에서 왼쪽 끝부터 가로로 자란다 (bullet 값 막대 — reaviz `Bar`, 8차 2번). DOM 만 움직이고
   * (`data-chart-grow` — family 진입 fade 와 같은 시간), Canvas 는 다 자란 모양이다.
   */
  grow?: "x";
}

/**
 * 두 점 사이 linear gradient — `stops[i].offset` 0 (`x1`,`y1`) ~ 1 (`x2`,`y2`), 마지막 stop 뒤는 그 값 그대로.
 * `shape: "radial"` 이면 (`x1`,`y1`) 중심에서 (`x2`,`y2`) 까지의 거리를 반지름으로 둥글게 (radar 채우기).
 */
export interface PathFillGradient {
  shape?: "radial";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /**
   * `series` 가 있으면 그 stop 의 색 = 팔레트 그 자리 (sankey 흐름 — 출발 → 도착 노드 색, 2026-11-30), `paint` 가
   * 있으면 그 역할 색 (heatmap 범례 띠 — 색 단계 1 → 4, 2026-12-01). 둘 다 없으면 마크의 채우기 색
   * (`fillSeries` · `fillPaint`).
   */
  stops: readonly {
    offset: number;
    opacity: number;
    series?: number;
    paint?: ChartPaintRole;
  }[];
}

export interface PathMark extends MarkSelection {
  kind: "path";
  /** 표식의 맥박 고리 (`markerPulse`) — DOM 이 움직이고 Canvas · 동작 줄이기는 멈춘 고리다. */
  pulse?: true;
  /**
   * 차트 hover 강조 (reaviz `Bar` · `PieArc` · `TreeMapRect` · `HeatmapCell` 대조, 사용자 2026-11-30) — 이 mark 가
   * 밝아지는 가리킨 대상 (`ChartTarget.id`) 목록. 대상을 가리키는 동안 DOM 이 Recharts 막대 · 호와 같은 밝기 filter
   * (`CHART_ACTIVE_BAR_BRIGHTNESS`) 를 건다. Skia 는 읽지 않는다 (hover 없음).
   */
  brighten?: readonly string[];
  /**
   * 차트 hover 흐리기 (sankey — reaviz 대조, 사용자 2026-11-30) — 이 mark 가 남는 가리킨 대상 (`ChartTarget.id`)
   * 목록. 대상을 가리키는 동안 목록에 없으면 DOM 이 흐린다. 없으면 흐리지 않는다. Skia 는 읽지 않는다 (hover 없음).
   */
  focus?: readonly string[];
  /** SVG path data — DOM 은 `<path d>`, Skia 는 `PathShape.d` 로 그대로 소비 */
  d: string;
  /** 컬링·노드 크기용 bbox. `d` 재파싱 금지 — 기하가 이미 좌표를 안다 (ADR-194 R9). */
  bbox: Rect;
  /** 채우기 팔레트 인덱스 (없으면 채우지 않음) */
  fillSeries?: number;
  /**
   * ADR-217 — 시리즈 채우기 불투명도 (미지정 = 현행 0.85). 산점도 점은 1 — Skia 의 시리즈당
   * path 1개 (union) 와 DOM 의 점별 요소는 반투명에서만 합성이 갈린다 (round 1 m3).
   */
  fillOpacity?: number;
  /**
   * 채우기 gradient (면 차트 — 사용자 결정 2026-11-29). 있으면 `fillOpacity` 대신 stop 의 불투명도로
   * 채운다 — 색은 `fillSeries` · `fillPaint` 그대로. 좌표는 `d` 와 같은 scene px (DOM
   * `gradientUnits="userSpaceOnUse"` · Skia linear gradient shader 가 같은 두 점을 쓴다).
   */
  fillGradient?: PathFillGradient;
  /** 채우기를 45° 빗금에만 남긴다 (`RectMark.fillPattern` 과 같다 — 면 차트). */
  fillPattern?: ChartMarkPattern;
  /**
   * 선 gradient (`ChartProps.lineGradient` — 5단계 D5c) — 선 색 (`strokeSeries` · `strokePaint`) 에 stop 의 불투명도.
   * 좌표는 scene px (DOM `userSpaceOnUse` · Skia linear gradient shader). 면이면 위 경계선 (`strokeD`) 에만.
   */
  strokeGradient?: PathFillGradient;
  /**
   * 끝 흐림 (`ChartProps.edgeFade`) — 표식 전체 (채움 + 선) 의 불투명도에 곱하는 stop. 좌표는 scene px (그림 영역의
   * 진행축 두 끝), 색은 읽지 않는다. Skia 는 칠 shader 에 곱하고 DOM 은 같은 두 점의 mask 를 씌운다.
   */
  fade?: PathFillGradient;
  /** 선 둘레 번짐 (`ChartProps.glow` — 선 · 면의 위 경계선, `CHART_GLOW_SIGMA`). */
  glow?: boolean;
  /** 선 팔레트 인덱스 (없으면 긋지 않음) */
  strokeSeries?: number;
  strokeWidth?: number;
  /** 선의 끝 모양 — 없으면 round. 막대의 값 끝 선은 `butt` (곧은 변 밖으로 반 두께 나오지 않는다). */
  strokeCap?: "butt";
  /**
   * 선만 따로 긋는 path (면 차트의 위 경계선). 있으면 `d` 는 채우기만, 선은 이 path 로 긋는다 —
   * 닫힌 `d` 를 그으면 바닥 · 옆 변에도 선이 생긴다.
   */
  strokeD?: string;
  fillRule?: "nonzero" | "evenodd";
  /**
   * 축/격자 역할 (ADR-207). 있으면 두 consumer 가 시리즈 팔레트가 아니라
   * `--chart-grid` / `--chart-axis` 토큰으로 **긋는다** — `LineMark.role` 과 같은 규약.
   */
  role?: LineRole;
  /**
   * 같은 토큰으로 **채운다** (ADR-207 radial 트랙). 선만 그으면 두께 있는 고리가
   * 동심원 2개로 보여 트랙이 아니라 격자처럼 읽힌다 — 트랙은 "여기까지가 100%" 를
   * 나타내는 면이므로 채워야 한다.
   */
  fillRole?: LineRole;
  /** ADR-306 — 역할 색으로 채운다 (`fillSeries` 대신, 불투명도는 `fillOpacity` · 미지정 1). */
  fillPaint?: ChartPaintRole;
  /** ADR-306 — 역할 색으로 긋는다 (`strokeSeries` 대신, 두께는 `strokeWidth` · 미지정 metrics). */
  strokePaint?: ChartPaintRole;
  /** 선 불투명도 (0 ~ 1, 미지정 1) — 점 고리 (`halo` 0.5). Skia `strokeAlpha` · DOM `stroke-opacity`. */
  strokeOpacity?: number;
  /** ADR-306 Phase 6 — 선 파선 (Skia `strokeDasharray` · DOM `stroke-dasharray` 같은 배열). */
  dash?: readonly number[];
  /**
   * ADR-306 Phase 6 — 이 상자 안만 그린다 (손익 색의 기준선 위 · 아래, 예측 구간의 앞 · 뒤 — ztd 의
   * clipPath). Skia 는 `clipRect`, DOM 은 상자 크기의 중첩 `<svg>` (id 없이 자른다).
   */
  clip?: Rect;
  /**
   * 범례 hover 흐리기의 색 번호 — 칠 색이 아닌 mark (원형 바깥 이름표 선) 가 속한 범례 색. DOM 범례 흐리기만
   * 읽는다 (`markColorKey`). Skia 는 읽지 않는다.
   */
  colorKey?: number;
}

export interface TextMark extends MarkSelection {
  kind: "text";
  /**
   * 줄이기 전 글자 (눈금 글자 말줄임 — reaviz `LinearAxisTickLabel` 의 `<title>{fullText}</title>`). 줄였을 때만 있다.
   * DOM 은 `<title>` 로 싣고, Skia 는 읽지 않는다 (hover 없음).
   */
  title?: string;
  /**
   * 회전 각도 (도, SVG `rotate` 와 같은 뜻 — 양수 = 시계 방향). 글자는 `(x, y)` 를 중심으로 돈다 — 범주 X 축 글자
   * (2단계 D2b, reaviz `LinearAxisTickLabel` `angle`). DOM 은 `transform="rotate(angle x y)"`, Skia 는 글자 문단을
   * 같은 점에서 돌려 그린다. 없으면 수평.
   */
  angle?: number;
  /**
   * 범례 hover 흐리기의 색 번호 — 이 글자가 속한 범례 색 (값 라벨 · 원형 이름표 — 사용자 2026-12-01). 범례에서 다른
   * 색을 가리키면 DOM 이 흐린다 (`markColorKey`). Skia 는 읽지 않는다.
   */
  colorKey?: number;
  /**
   * 차트 hover 흐리기 (sankey — reaviz 대조, 사용자 2026-11-30) — 이 mark 가 남는 가리킨 대상 (`ChartTarget.id`)
   * 목록. 대상을 가리키는 동안 목록에 없으면 DOM 이 흐린다. 없으면 흐리지 않는다. Skia 는 읽지 않는다 (hover 없음).
   */
  focus?: readonly string[];
  x: number;
  y: number;
  text: string;
  anchor: TextAnchor;
  baseline: TextBaseline;
  role: TextRole;
  /**
   * 기본 글자 크기 대비 배율 (기본 1). 도넛 가운데 합계처럼 한 글자만 크게
   * 두는 자리에 쓴다 — DOM 은 `em`, Skia 는 metrics.fontSize 곱으로 푼다.
   */
  /**
   * 글자를 시리즈 팔레트 색으로 (word cloud 의 낱말마다 색 — reaviz `WordCloud` `colorScheme`, 2026-12-01). 있으면
   * `paint` · role 색보다 앞선다. Skia = series 토큰, DOM = `--chart-series-N`.
   */
  fillSeries?: number;
  fontScale?: number;
  /** 글자 굵기 (미지정 = 보통). Skia · DOM 같은 값. */
  weight?: 500 | 600 | 700;
  /** ADR-306 Phase 5 — 있으면 `role` 색 대신 이 역할 색 (칸 안 글자 = `on-fill`). */
  paint?: ChartPaintRole;
  /**
   * 글자가 놓인 시리즈 칠 자리 (2026-11-30 — treemap · sunburst 팔레트 칸 안 이름표). 있으면 `paint` · `role`
   * 대신 그 칠의 해석된 색에서 검정 · 흰색 중 대비가 큰 쪽 (`ink.ts` — Skia · DOM 같은 식).
   */
  inkOn?: number;
  /**
   * `inkOn` 의 paint 역할 판 — 시리즈 색이 아니라 역할 색 칠 위 글자 (heatmap 칸의 `step-N`). 두 consumer 가 그
   * 칠의 해석된 색에서 검정 · 흰색을 고른다.
   */
  inkOnPaint?: ChartPaintRole;
  /**
   * `inkOn` 칠의 그 자리 불투명도 (0 ~ 1, 없으면 1) — gradient 로 옅어진 칠 위 글자 (funnel 「Area」 의 열 글자 —
   * 2026-12-01). 두 consumer 가 칠 색의 알파에 이 값을 곱해 바탕 위에 합성한 화면 색으로 검정 · 흰색을 고른다.
   */
  inkAlpha?: number;
  /**
   * 이 글자가 형식화한 수 (gauge 가운데 숫자 — 사용자 결정 2026-11-30 reaviz 대조 7차 3번 `Count`). Preview ·
   * Publish 의 진입 animation 이 `from` 에서 `to` 까지 같은 숫자 형식으로 세어 올린다. Canvas 는 읽지 않는다
   * (`text` = 마지막 값 그대로).
   */
  count?: { from: number; to: number };
}

export interface LineMark extends MarkSelection {
  kind: "line";
  /** 범례 hover 흐리기의 색 번호 (`RectMark.colorKey` 와 같다 — 막대 목표선). Skia 는 읽지 않는다. */
  colorKey?: number;
  /**
   * 차트 hover 강조 (`RectMark.brighten` 과 같다 — 막대선 · 수염 · 심지 · 연결선, 사용자 2026-12-01). DOM 이 같은 밝기
   * filter 를 건다. Skia 는 읽지 않는다.
   */
  brighten?: readonly string[];
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  role: LineRole;
  /** ADR-217 — 파선 패턴 (Skia `strokeDasharray` · DOM `stroke-dasharray` 같은 배열). 없으면 실선. */
  dash?: readonly number[];
  /** ADR-306 — 있으면 `role` 토큰 대신 이 역할 색으로 긋는다. */
  paint?: ChartPaintRole;
  /** ADR-306 — 선 두께 (미지정 1). */
  width?: number;
  /** ADR-306 Phase 6 — 선 불투명도 (미지정 1). */
  opacity?: number;
  /**
   * 끝 흐림 (`ChartProps.gridFade` — 가로 격자선) — 선의 불투명도에 곱하는 stop (`PathMark.fade` 와 같은 뜻). 좌표는
   * scene px (그림 영역의 좌우 두 끝), 색은 읽지 않는다. Skia 는 선 shader 에 곱하고 DOM 은 같은 두 점 · 같은 stop 의
   * 선 gradient 로 긋는다.
   */
  fade?: PathFillGradient;
}

export type Mark = RectMark | PathMark | TextMark | LineMark;

/**
 * 축 종류. 직교 2종 + 극좌표 2종 (ADR-207 가산 확장 — 기존 값의 뜻은 그대로다).
 * `angular` 는 각도 축 (radar 스포크 + 범주 레이블), `radial` 은 반지름 축 (격자).
 */
export type AxisKind = "x" | "y" | "angular" | "radial";

export interface AxisScene {
  axis: AxisKind;
  /** 보조 축 (2단계 D2c — `secondaryAxis`) — 주 축과 같은 눈금을 반대쪽 변에, 격자 없이. 주 축은 없음. */
  secondary?: true;
  /** 축선 (showAxis=false 면 null) */
  line: LineMark | null;
  /**
   * grid 원소 (`gridLine` 이 none 이면 빈 배열).
   *
   * 직교 축은 `LineMark` 와 줄무늬 `RectMark` (`gridStripes`) 를 넣는다. 극좌표 축은 동심 다각형·원을 `PathMark` 로
   * 넣는다 — 이 유니온이 ADR-207 의 존재 이유다 (`LineMark[]` 로는 원을 못 담는다).
   * **유니온을 넓혀도 컴파일러는 소비처 갱신을 요구하지 않는다** (두 consumer 가
   * generic mark 렌더러로 넘긴다 — breakdown F15). 감시자는 스냅샷·parity 다.
   */
  grid: Array<LineMark | PathMark | RectMark>;
  /** tick 레이블 — 폭 초과 시 every-nth 로 솎아낸 뒤의 잔여 (ADR-194 R3) */
  ticks: TextMark[];
  /** 눈금 표시 — 눈금 자리마다 축선 바깥으로 짧은 선 (직교 축만 · 없으면 비어 있거나 미지정). 축선과 같이 그린다. */
  tickMarks?: LineMark[];
}

export interface LegendItem {
  label: string;
  seriesIndex: number;
  swatch: RectMark;
  text: TextMark;
  /** ADR-352 Phase 2 — 이름 뒤의 값 (`legendValues`). */
  value?: TextMark;
  /** ADR-352 Phase 2 — 항목 아래 진행 막대 (`legendBar`) — 바탕 · 채움. */
  bar?: readonly [RectMark, RectMark];
  /** 흐리기 연결 번호 — 색 번호 (`seriesIndex`) 대신 (`MarkSelection.legendKey` 와 짝). */
  focusKey?: number;
  /**
   * 항목을 가리키는 영역 (띠 왼끝 ~ 글자 끝 · 줄 높이) — DOM 범례 hover 가 띠와 글자 사이 빈 곳에서도 이어지게
   * 투명 상자로 받는다 (Skia 는 그리지 않는다).
   */
  hit: Rect;
  /** ADR-327 Phase 2-d — 숨긴 항목 (`hiddenSeries`) — 띠 · 글자를 neutral 로 그렸다. */
  hidden?: boolean;
  /** ADR-327 Phase 4 — 항목 identity (`LegendEntry.id`) — 범례 토글이 숨김 값으로 쓴다. 없으면 토글 대상 아님. */
  id?: string;
}

export interface LegendScene {
  position: ChartLegendPosition;
  items: LegendItem[];
  /** 배정된 상자 안에 안 들어간 항목. 그림과 목록 열기 버튼은 같은 위치를 쓴다. */
  overflow?: { entries: readonly LegendEntry[]; hit: Rect; text: TextMark };
}

/** 툴팁 한 줄 — 색 스와치 + 이름 + 값. */
export interface TooltipEntry {
  label: string;
  /** 팔레트 인덱스 (이미 modulo 됨) */
  colorIndex: number;
  text: string;
  /** ADR-352 Phase 2 — 값 (서식 전) 과 격자의 계열 자리 (`withRaw` 일 때만). */
  raw?: number;
  si?: number;
}

/**
 * 툴팁 히트 단위. bar/line/area 는 밴드 기둥(rect), pie 는 조각(arc) 이다.
 *
 * 히트 기하를 scene 에 싣는 이유: DOM 쪽에서 포인터 → 범주를 다시 계산하면
 * 밴드 규칙(패딩·방향·누적)이 기하와 갈린다. 마크와 같은 함수가 낸 값이라야
 * 툴팁이 가리키는 막대와 실제 막대가 같다.
 */
export interface TooltipBand {
  categoryIndex: number;
  label: string;
  /** 밴드 히트 영역 (pie 는 null) */
  rect: Rect | null;
  /** 조각 각도 범위 — 12시=0, 시계 방향 (pie 전용) */
  arc: { start: number; end: number } | null;
  /** 기준점 — 커서 선/툴팁 위치 */
  anchor: { x: number; y: number };
  /**
   * 반지름 밴드 (ADR-207 radial 전용). 누적 radial 은 같은 각도에 시리즈가
   * 반지름으로 쌓이므로 각도만으로 히트가 안 갈린다 — 링별 반지름 범위가 있어야
   * 어느 범주를 가리키는지 정해진다. 없으면 `TooltipScene.center` 의 범위를 쓴다.
   */
  ring?: { inner: number; outer: number };
  entries: TooltipEntry[];
}

export interface TooltipScene {
  bands: TooltipBand[];
  /** pie 히트 판정용 중심·반지름 (bar/line/area 는 null) */
  center: { x: number; y: number; outer: number; inner: number } | null;
}

/** ADR-352 Phase 4 — 그린 축의 식 (`view.place` 일 때만): 줄이기 전의 원행을 같은 자리 · 같은 글자로 옮긴다. */
export interface ChartPlace {
  along: (position: number) => number;
  across: (value: number) => number;
  formatValue: (value: number) => string;
  pointLabel?: (time: number) => string;
  /** 그린 계열 — 숨긴 것은 없다. */
  series: readonly {
    key: string;
    label: string;
    series: number;
    paint?: ChartPaintRole;
  }[];
}

export interface ChartScene {
  place?: ChartPlace;
  size: ChartSize;
  /** 마크가 그려지는 영역 (축·범례를 뺀 나머지) */
  plot: Rect;
  /** 데이터 마크 (rect/path) */
  marks: Mark[];
  axes: AxisScene[];
  legend: LegendScene | null;
  /**
   * 툴팁 데이터·히트 기하 (showTooltip=false 면 null).
   * **Skia consumer 는 읽지 않는다** — hover 는 D1 상호작용이고 Preview/Publish
   * (DOM) 소유다. Builder 캔버스는 정적 렌더를 유지한다.
   */
  tooltip: TooltipScene | null;
  /**
   * 그릴 데이터가 없는 상태 (행 0 · 값 전부 비수치 · 크기 0).
   * marks 는 안내 텍스트 1개만 담고 axes/legend 는 비어 있다 — 경계 케이스를
   * 예외가 아니라 scene 의 한 상태로 표현한다 (ADR-194 G2 대안).
   */
  empty: boolean;
  /**
   * ADR-210 — 표시 설정 진단 (없으면 생략). `empty` 와 함께 오는 error 는 설정 오류
   * 상태 (`CHART_INVALID_SETTINGS_TEXT`), warning 은 렌더하되 알릴 것 (중복 first-wins 등).
   */
  diagnostics?: readonly ChartDiagnostic[];
  /**
   * ADR-211 — 창 트랙 자리 (창 모드에서 범주가 넘칠 때만). `marks` 끝에 비활성 트랙 마크
   * (`fillRole`) 가 같이 실린다 — DOM leg 는 이 자리에 뷰 상태 Slider 를 얹는다.
   */
  windowTrack?: Rect;
  /** ADR-328 Phase 3 — 그 자리에 Slider 를 얹는 host 가 읽는 창 (`view.windowControl` 일 때만 — 범주 수 `n`). */
  windowRange?: { start: number; end: number; n: number };
  /**
   * ADR-352 Phase 1-C — 가리킴 강조 (`hoverStyle: spotlight`) 가 다시 긋는 계열 선 (line · area 일 때만). DOM 전용 —
   * Canvas 는 읽지 않는다 (`ChartTarget.points` 와 같은 자리).
   */
  hoverLines?: readonly ChartHoverLine[];
  /** ADR-352 Phase 1-C — 가리킴 강조가 흐리는 base 계열 표식 (scene 을 그대로 그리는 host 가 읽는다). DOM 전용. */
  hoverDim?: readonly ChartHoverDim[];
  /**
   * ADR-306 — family 가 아직 로드되지 않았다 (`loadChartFamily`). 상자만 그리고 안내 글자는 없다 —
   * 로드가 끝나면 두 consumer 가 같은 입력으로 다시 계산한다.
   */
  pending?: boolean;
  /**
   * ADR-306 — hover · 키보드 대상 (breakdown §5.2). `id` 는 family 가 정하는 뜻 단위 (점 · 칸 · 노드 ·
   * 행), `rows` 는 원본 행 인덱스. 배열 순서 = 키보드 이동 순서. **Canvas 는 읽지 않는다** (`tooltip` 규약).
   */
  targets?: readonly ChartTarget[];
}

/**
 * ADR-327 Phase 2 — 대상 안의 표식 부분 하나 (범주 × 시리즈 칸). 히트 모양은 그 표식을 그린 builder 의 값 — 막대
 * `rect` · 선 · 면 · radar 의 점 (`x` · `y`) · radial · 누적 pie 의 호 (`arc`, 라디안 — 12 시 = 0 · 시계 방향).
 */
export interface ChartTargetPart {
  selectKey: string;
  /** 격자의 시리즈 자리 (`SeriesGrid.series` 의 index). */
  series: number;
  rect?: Rect;
  x?: number;
  y?: number;
  /** ADR-327 Phase 3 — 점 부분의 그린 반지름 (`ChartMetrics.pointRadius`) — 누르기는 이 둘레 + 여유 안만. */
  r?: number;
  arc?: ChartTarget["arc"];
  /**
   * ADR-328 — 레이어 조합 scene 의 그리기 순서 (조립부가 싣는다). 있으면 hit 판정이 「포인터가 덮은 표식」 끼리 이 값으로
   * 견준다 (점 대상의 `z` 와 같은 줄). 레이어 없는 scene 에는 없다 (HC1).
   */
  z?: number;
  /**
   * 이 부분의 툴팁 줄 — `ChartTarget.entries` 의 자리. 부분 key 로 줄을 찾을 수 없는 대상 (날짜로 묶은 산점도 — key 가
   * 계열 이름이 아니라 행이다) 만 싣는다. 낭독 option 의 이름이 읽는다 (`chartOptionName`).
   */
  entry?: number;
}

/** ADR-352 Phase 0R — 가리킨 범주의 활성점 하나 (`ChartTarget.points`). */
export interface ChartActivePoint {
  x: number;
  y: number;
  /**
   * 팔레트 색 자리 — 이 scene 의 격자가 준 값 (`SeriesGrid.series[].seriesIndex`). scene 을 선택 없이 푼 host
   * (`SeriesRechartsChart` — HC3) 는 `si` 로 자기 칠 격자에서 다시 읽는다 (선택 밖 계열의 선은 neutral 이다).
   */
  series: number;
  /** 격자 안 계열 자리 (`SeriesGrid.series` 의 index). */
  si: number;
  /** 역할 색으로 칠하는 점 (sparkline) — `series` 대신. */
  paint?: ChartPaintRole;
  /**
   * 그 점의 범주 index — 산점도의 점만 싣는다 (행 = 점: 선택 밖 칠이 계열이 아니라 점 단위 `SeriesGrid.unselected[si]`
   * 라 host 가 제 칠 격자에서 이 자리로 다시 읽는다).
   */
  ci?: number;
  /**
   * 그 점의 그린 반지름 — 크기 점 (산점도 `sizeField`) 만 싣는다. 가리킨 점의 표식이 기본 점 (점 + 고리) 이 아니라 이
   * 반지름의 원을 키운 것이다 (`activeDotGlyphPath`).
   */
  r?: number;
}

/** ADR-306 — scene 의 hover 대상 하나. */
export interface ChartTarget {
  id: string;
  /**
   * ADR-328 — 레이어 조합 scene 에서 조립부가 선택 key 를 직접 실은 대상: 낸 표식의 레이어 id (base 의 점은 `""`).
   * `withChartSelectKeys` 가 key 를 덮지 않고, hit 판정이 덮은 점을 채운 모양 (범주 띠 · 부채꼴) 보다 먼저 본다.
   */
  layer?: string;
  /** 툴팁 기준점 */
  x: number;
  y: number;
  /** 히트 영역 — 사각형 (행 띠) 또는 반지름 (점). 둘 다 없으면 기준점 주변 12px. */
  rect?: Rect;
  r?: number;
  /**
   * ADR-306 Phase 5 — 고리 조각 히트 영역 (sunburst 조각 · chord 마디). 라디안 — 12 시 = 0 · 시계 방향.
   * 큰 조각은 가운데 점 둘레 원으로 덮이지 않는다 (live 에서 발견).
   */
  arc?: {
    cx: number;
    cy: number;
    r0: number;
    r1: number;
    a0: number;
    a1: number;
  };
  /**
   * ADR-327 Phase 2 — `arc` 밖의 같은 대상 고리 조각 (누적 pie — 같은 범주를 그린 다른 고리). 모두 이 대상의 히트다 —
   * 대상 하나 = 범주 하나는 그대로, 어느 고리를 가리켜도 그 범주.
   */
  arcs?: readonly NonNullable<ChartTarget["arc"]>[];
  /**
   * 히트 영역 — 채운 모양 (SVG path data, sankey 흐름 띠). 가운데 점 둘레만으로는 긴 띠의 대부분이 잡히지 않는다.
   */
  path?: string;
  /**
   * `path` 를 채운 모양이 아니라 이 굵기 (px) 의 선으로 판정한다 (slope · parallel 의 선 — 둥근 끝). 가운데 점 둘레만
   * 잡으면 선 끝 · 교차 근처에서 다른 선이 맞았다 (사용자 2026-12-01).
   */
  stroke?: number;
  /**
   * `stroke` 대상의 그린 굵기 (px). 포인터가 여러 선의 그린 굵기 안이면 위에 그린 선 (`z`) 이 맞고, 아니면 판정 굵기
   * 안에서 가장 가까운 선이 맞는다 (사용자 2026-12-01 — 화면에 보이는 선).
   */
  strokeWidth?: number;
  /**
   * 그린 점의 반지름 — 점 대상 (beeswarm) 은 그 점, 선 대상 (slope) 은 양 끝의 점. 포인터가 여러 대상의 그린 점 · 선
   * 안이면 위에 그린 대상이 맞는다 (겹친 점 · 포개진 끝점).
   */
  dotR?: number;
  /**
   * ADR-327 Phase 2 — 기준점 판정 거리 (px). 없으면 `r + 12`. 산점도의 점 = 그린 반지름 + 4 (지금 DOM 의 점 hover).
   */
  reach?: number;
  /** 그린 순서 (클수록 위). 없으면 대상 순서 — 그리는 순서가 대상 순서와 다를 때만 (slope · parallel 의 강조 선). */
  z?: number;
  /**
   * 가리키면 DOM 이 이 대상의 x 에 세로 점선 안내선을 `y0` ~ `y1` 로 긋는다 (Recharts 선 · 면의 `cursor` —
   * `CHART_MARK_LINE` 과 같은 모양). 그림 하나가 아니라 범주 열을 가리키는 선 · 흐름 종류 (sparkline · stream · bump).
   * scene mark 가 아니다 — Canvas 에는 hover 가 없다.
   */
  guide?: { y0: number; y1: number; paint?: ChartPaintRole; solid?: true };
  /**
   * 가리킴 강조를 켠 Chart 가 흐린 그림 위에 다시 긋는 표식 (굵어진 선 · 커진 조각 · 시계 바늘). scene mark 가 아니다 — Canvas
   * 에는 hover 가 없다.
   */
  lift?: readonly Mark[];
  /** 가리킴 강조에서 이 대상의 `title` 을 축 자리에 띄우는 배지의 세로 가운데 px (가로로 놓인 범주 축의 family 종류). */
  pill?: number;
  /** ADR-352 Phase 2 — 이 대상이 속한 범례 항목 (`LegendItem.focusKey`) — 없으면 툴팁 줄의 색 번호. */
  legendKeys?: readonly number[];
  /**
   * ADR-352 Phase 0R — 가리키면 DOM 이 이 자리에 활성점을 그린다 (직교 선 · 면의 범주 대상 — 그 범주에 값이 있는 계열마다,
   * 그린 순서). `series` = 팔레트 색 자리 (그 계열의 선 색). 포인터 · 키보드가 정한 대상 하나에서 안내선 · 툴팁과 같이 나오므로
   * 점이 다른 범주에 남지 않고, 선을 나눠 칠해도 (`stroke: none`) 점의 칠이 사라지지 않는다. scene mark 가 아니다 —
   * Canvas 에는 hover 가 없다.
   */
  points?: readonly ChartActivePoint[];
  /**
   * 가리키면 DOM 이 이 path 를 그림 아래에 격자 색 0.15 로 칠한다 (reaviz `GuideBar` — family 막대 종류의 `guideBar`,
   * 3단계 D3c). 막대 자리의 값 축 전체. scene mark 가 아니다 — Canvas 에는 hover 가 없다.
   */
  guideBar?: {
    d: string;
    bbox: Rect;
    /** 칠 불투명도 (없으면 `CHART_GUIDE_BAR_OPACITY` 0.15 — radial column 은 0.2, reaviz `RadialGuideBar` `opacity`). */
    opacity?: number;
  };
  rows: readonly number[];
  /**
   * ADR-306 Phase 6 — 범주 축 종류 (candlestick) 의 범주 이름 · 대표 값 (종가). DOM 의 범위 선택 · 동기화가
   * 읽는다 (Canvas 는 targets 를 읽지 않는다).
   */
  key?: string;
  value?: number;
  /**
   * ADR-327 Decision 3 — 이 대상을 고르는 key (breakdown §3 — 행 · 묶음 · 계산). 없으면 선택 대상이 아니다 (시리즈가
   * 여럿인 띠는 안의 부분이 고른다 — Phase 2). `selectionMode` 가 켜졌을 때만 싣는다 (HC1).
   */
  selectKey?: string;
  /**
   * ADR-328 §6.2 — 이 key 가 선택에 있어도 이 대상은 고른 것이다 (레이어 조합의 점 — 원본 행 key · base 점의 327 key).
   * 칠 (`cartesianLayers`) 과 같은 판정을 listbox option 의 `aria-selected` 가 읽는다. 누르기가 쓰는 key 는 `selectKey`.
   */
  selectedBy?: readonly string[];
  /** ADR-327 Decision 3 — 계산 표식 (histogram 구간) 의 항목 값 — `!item` 이 읽는다. */
  item?: Readonly<Record<string, unknown>>;
  /**
   * ADR-327 Phase 2 (breakdown §3.1) — 대상 안의 표식 부분 (시리즈 여럿인 띠 · 부채꼴 · 고리의 시리즈 칸). 선택을 켠 Chart
   * 에만 싣는다 (HC1). key 가 없는 칸 (집계 bucket · 기타) 은 빠진다. 클릭 · 키보드가 부분을 고르는 것은 Phase 3.
   */
  parts?: readonly ChartTargetPart[];
  /**
   * ADR-352 — 범주 배지 (가리킴 강조) 에 적는 글자: 시간축 대상의 시각을 관측 단위까지 적은 것 (`resolveTimePointLabel`).
   * 배지는 가린 축 눈금 글자를 대신하므로 원본 글자 (`title` — 「2026-08-03」) 가 아니라 축과 같은 표기를 쓴다. 가리킴
   * 강조를 켠 시간축 Chart 에만 싣는다 (HC1) — 없으면 `title`.
   */
  axisLabel?: string;
  /** 툴팁 제목 + 줄 (`label: text`). */
  title: string;
  entries: readonly {
    label: string;
    text: string;
    paint?: ChartPaintRole;
    /** 시리즈 팔레트 색 (paint 가 없을 때). */
    series?: number;
    /** ADR-352 Phase 2 — 값 (서식 전) 과 격자의 계열 자리. 상세 설정을 켠 Chart 만 싣는다 (HC1). */
    raw?: number;
    si?: number;
  }[];
  /** ADR-352 Phase 2 — 시간축 범주의 시각 (epoch). 상세 설정을 켠 Chart 만 싣는다 (HC1). */
  time?: number;
}

// 종류 목록 둘 — binding (첫 화면) 과 계산 코드 (`layout.ts` · `hiddenSeries.ts`) 가 같이 읽는다. 계산 모듈에 두면
// 그 모듈과 import 가 첫 로드에 실린다 (`metrics.ts` 머리말).
/** `includeZero` 가 비면 0 을 넣고 `false` 일 때만 빼는 종류 (패널 기준값 = true — binding `defaultWhen`). */
export const CHART_ZERO_BY_DEFAULT_TYPES = ["line", "area", "scatter"] as const;

/**
 * ADR-327 Phase 4 — family 중 범례 항목을 숨길 수 있는 종류 (시리즈 범례를 그리는 것 — `seriesLegend`). dumbbell 의 두 값
 * 열 범례 · 연속 색 범례 · 범례 없는 종류는 대상이 아니다.
 */
export const CHART_LEGEND_TOGGLE_FAMILY_TYPES: readonly ChartType[] = [
  "marimekko",
  "stream",
  "skyline",
  "radialArea",
  "radialScatter",
  "radialColumn",
  "ecdf",
  "density2d",
  "bubbleMap",
  "routeMap",
];
