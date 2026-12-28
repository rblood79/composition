/**
 * ADR-328 Phase 2 — 직교 레이어와 core (모델 · layout · scene) 의 연결. 조립 (값 읽기 · 표식 · 둘째 축 · 대상) 은
 * layers chunk (`families/layers.ts`) 에 있고 여기는 타입과 판정 둘뿐이다 — 레이어 없는
 * Chart 는 이 연결점을 하나도 지나지 않는다 (HC1) 고 첫 화면 번들에 조립 코드가 실리지 않는다 (HC4).
 */
import type { AxesInput } from "./axes";
import type { LegendEntry } from "./legend";
import type { ChartModel } from "./model";
import type { BandScale, LinearScale } from "./scales";
import type { SeriesGrid } from "./series";
import { chartFamilyAvailable, getChartFamily } from "./families/registry";
import { isChartMarkPattern } from "./markPatterns";
import { CHART_FACET_TYPES, SERIES_CHART_TYPES, chartFamilyOf } from "./types";
import type { ChartFamilyId } from "./types";
import type {
  AxisScene,
  ChartDiagnostic,
  ChartMetrics,
  ChartPlace,
  ChartProps,
  ChartRow,
  ChartScene,
  Mark,
  Rect,
} from "./types";

/** ADR-352 Phase 4 — 대량 파일이 scene 에 주는 것: 그린 축의 식으로 원행의 자리 (`ChartPlace`) 를 만든다. */
export type ChartPlaceOf = (at: {
  props: ChartProps;
  grid: SeriesGrid;
  along: ((position: number) => number) | null;
  across: (value: number) => number;
  formatValue: (value: number) => string;
  pointLabel?: (time: number) => string;
}) => ChartPlace | undefined;

/** 레이어가 모델 · layout 에 주는 것 — 값 범위 · 범례 · 범주 배치 · 둘째 값 축. */
export interface ChartLayerModel {
  /** 범례 항목 (base 항목 뒤 — 숨긴 레이어는 `hidden`). */
  legend: readonly LegendEntry[];
  /** 막대 레이어가 있다 — 선 · 면 base 도 칸 배치 (선 · 면 · 점은 칸 가운데). */
  band: boolean;
  /** 그릴 레이어에 유한한 값이 있다 (base 가 비어도 그린다). */
  hasValues: boolean;
  /** 첫째 값 축에 넣을 레이어 값 — 그 격자의 범주마다 (창 · 집계 뒤 격자는 그 묶음의 값). */
  include(grid: SeriesGrid, aggregate: string): readonly number[];
  /**
   * 둘째 값 축 (`axis: "secondary"` 레이어가 있을 때만) — 그 격자 · 눈금 수에서 눈금 글자의 가장 넓은 폭.
   * layout 이 반대 변 여백을 이 폭으로 잡는다.
   */
  second?(grid: SeriesGrid, aggregate: string, tickCount: number): number;
}

/** scene 이 조립부에 넘기는 좌표 — base 가 정한 것 그대로. */
export interface CartesianLayerDraw {
  model: ChartModel;
  /** 그리는 격자 (선택 칠 뒤). */
  grid: SeriesGrid;
  band: BandScale;
  value: LinearScale;
  plot: Rect;
  labelBox: Rect;
  /** base 의 축 입력 — 둘째 값 축을 같은 함수 (`buildAxes`) 로 만든다. */
  axes: AxesInput;
  /** 칠할 선택 (ADR-327 — 없으면 칠하지 않는다). 레이어 표식의 key 는 breakdown §6.2. */
  selected: ReadonlySet<string> | null;
}

type Hover = Pick<ChartScene, "tooltip" | "targets">;

/** 조립부가 그린 것. */
export interface ChartLayerDrawn {
  /** 레이어 표식 — base 표식 뒤 (위), 값 이름표 앞. */
  marks: Mark[];
  /** base 표식 뒤에 그리는 레이어 (`behind`). */
  under?: Mark[];
  /** 둘째 값 축 (없으면 빈 배열). */
  axes: AxisScene[];
  /** 툴팁 격자 — base 시리즈 뒤에 범주 레이어를 시리즈로 이은 것. */
  tipGrid: SeriesGrid;
  /** 그리며 난 진단 (점 솎기). */
  diagnostics: readonly ChartDiagnostic[];
  /** 점 레이어의 대상을 잇는다 (범주 대상 뒤에 그 범주의 점). */
  hover(base: Hover): Hover;
}

/** Phase 4 — radar base 의 좌표 (범주 각도 · 값 반지름 · 원). */
export interface PolarLayerDraw {
  model: ChartModel;
  grid: SeriesGrid;
  /** 범주 k 의 각도 (도 — 12시 0°, 시계 방향). */
  angle: (k: number) => number;
  /** base 의 값 반지름. */
  value: (v: number) => number;
  center: { x: number; y: number; outer: number; inner: number };
  selected: ReadonlySet<string> | null;
}

export interface CartesianLayerPlan {
  diagnostics: readonly ChartDiagnostic[];
  /** 모델 입력 — base 가 쓴 색 자리 수 (시리즈 수) 와 번호를 받아 색을 정하지 않은 레이어의 색을 겹치지 않게 잇는다. */
  model(colorsUsed: number, baseColors: readonly number[]): ChartLayerModel;
  /** 범주 축 range — 연속 축 위의 막대 레이어는 양끝을 막대 반 폭씩 줄인다 (breakdown §5.2). 아니면 그대로. */
  range(
    model: ChartModel,
    range: readonly [number, number],
  ): readonly [number, number];
  /**
   * base 격자의 선택 칠이 읽을 key — 레이어 조합의 base 점 (산점도) 은 `[표식 key, ["base"]]` 로 고르고 원본 행 key 는
   * 그 행의 점 전부다 (breakdown §6.2). 그 밖의 base 는 같은 집합.
   */
  selection(
    selected: ReadonlySet<string>,
    grid: SeriesGrid,
  ): ReadonlySet<string>;
  draw(input: CartesianLayerDraw): ChartLayerDrawn;
  /** radar base — 같은 원 · 각도에 극좌표 표식 (radialArea · radialScatter) 을 그린다. */
  polar(input: PolarLayerDraw): ChartLayerDrawn;
}

export type CartesianLayerHook = (
  props: ChartProps,
  rows: readonly ChartRow[],
  metrics: ChartMetrics,
  hiddenSeries: readonly string[] | undefined,
  /** 앞으로 이으려고 축에만 붙인 범주 이름 (`projection`) — 원본 행이 없다. */
  ahead?: ReadonlySet<string>,
) => CartesianLayerPlan;

/** `layers` 에 항목이 있는가 (틀린 모양도 「있다」 — 조립부가 진단한다). 없음 · 빈 배열은 현행 그대로. */
export function chartHasLayers(props: { layers?: unknown }): boolean {
  const { layers } = props;
  // (`!= null` — 문서 밖에서 온 `null` 도 「없음」 이다, 판독 L1.)
  return layers != null && (layers as { length?: number }).length !== 0;
}

/**
 * 지금 레이어를 받는 base 종류 — `layerGroups.ts` 의 `open` 행과 같다 (`adr328LayerGroups.test.ts` 가 대조). 묶음 표를
 * 첫 화면에 싣지 않으려고 이름만 여기 둔다: 그 밖의 종류에 `layers` 가 있으면 scene 이 `layers.unsupportedBase` 를 낸다.
 */
export const CHART_LAYER_OPEN_BASES: ReadonlySet<string> = new Set([
  "bar",
  "line",
  "area",
  "scatter",
  "radialColumn",
  "radialArea",
  "radialScatter",
  "radar",
  "lollipop",
  "waterfall",
  "box",
  "candlestick",
]);

/** 한 필드로 나눠 그리는 차트인가 (ADR-352 Phase 7 — `families/facets.ts`). */
export const chartFaceted = (props: {
  chartType?: unknown;
  facetField?: unknown;
}): boolean =>
  typeof props.facetField === "string" &&
  props.facetField !== "" &&
  CHART_FACET_TYPES.has(props.chartType as string);

/** 모양을 켠 것으로 보지 않는 값 — 그 밖의 값이 있으면 `art` 가 그린다. */
const ART_OFF: Readonly<Record<string, unknown>> = {
  areaFade: undefined,
  areaPeak: undefined,
  areaBase: undefined,
  dotBorder: undefined,
  ringGap: undefined,
  ringWidth: undefined,
  showLine: true,
  fillAbove: false,
  barTrack: false,
  colorRamp: false,
  angleTicks: false,
  ringLabels: false,
  valueLabelFit: "all",
  barShape: "solid",
  bandSource: "fields",
  bandShape: "area",
  bandFill: "solid",
  bandUpperLine: "none",
  bandLowerLine: "none",
};
const ART_ITEM = ["pattern", "colorToken2", "colorToken3", "lineWidth"];
const some = (
  list: unknown,
  test: (item: Record<string, unknown>) => boolean,
) =>
  Array.isArray(list) &&
  list.some((item) => !!item && typeof item === "object" && test(item));

/**
 * ADR-352 Phase 7-B — 기본 종류에 얹는 모양을 켰는가. 켜면 DOM 도 scene 을 그대로 그린다 (레이어 · 나눈 차트와 같은 길) — 같은
 * 그림을 Recharts 로 다시 만들지 않는다.
 */
export function chartArtNeeded(props: object): boolean {
  const read = props as Readonly<Record<string, unknown>>;
  const type = read.chartType as string;
  if (!(SERIES_CHART_TYPES as readonly string[]).includes(type)) return false;
  return (
    Object.keys(ART_OFF).some(
      (key) => read[key] !== undefined && read[key] !== ART_OFF[key],
    ) ||
    (type === "bar" &&
      (read.stackType === "centered" || read.signColors === true)) ||
    (type === "pie" && read.glow === true) ||
    (isChartMarkPattern(read.fillPattern) &&
      (type === "pie" || read.fillPattern !== "stripes")) ||
    some(
      read.seriesConfig,
      (item) =>
        ART_ITEM.some((key) => item[key] !== undefined) ||
        (typeof item.key === "string" && item.key.startsWith('["sign"')),
    ) ||
    some(
      read.annotations,
      (item) =>
        item.type === "deadline" ||
        item.type === "projection" ||
        (item.type === "weekends" && item.pattern !== undefined) ||
        (item.type === "trend" &&
          ["lineType", "colorToken", "fade"].some(
            (key) => item[key] !== undefined,
          )),
    )
  );
}

/**
 * 이 Chart 를 그리려면 필요한 family chunk — family 종류면 그것, 레이어가 있는 직교 종류면 조립이 든 `layers`.
 * 로드를 거는 곳 (Canvas `ensureChartFamily` · DOM `Chart.tsx`) 이 `chartFamilyOf` 대신 읽는다.
 */
export function chartFamilyNeeded(props: {
  chartType?: unknown;
  layers?: unknown;
  facetField?: unknown;
}): ChartFamilyId | null {
  if (chartFaceted(props)) return "facets";
  return (
    chartFamilyOf(props.chartType) ??
    (chartHasLayers(props) &&
    CHART_LAYER_OPEN_BASES.has(props.chartType as string)
      ? "layers"
      : chartArtNeeded(props)
        ? "art"
        : null)
  );
}

/** 주석을 그리는 종류 — `marks/annotations.ts` 의 `isAnnotatedType` 과 candlestick. */
const CHART_NOTE_TYPES = ["line", "area", "bar", "candlestick"];

/** 마지막 값 · 증감 색 · 구간색 · 바탕 무늬 · 주석 · 범위 띠 · 끝 이름표 · 추세선 · 사분면 가운데 켠 것이 있는가 (`families/look.ts`). */
const chartLookNeeded = (
  props: Pick<
    ChartProps,
    | "currentValue"
    | "trendColor"
    | "plotPattern"
    | "bandColors"
    | "annotations"
    | "endLabels"
    | "lowerFields"
    | "upperFields"
    | "fit"
    | "quadrants"
  > & { chartType?: unknown },
): boolean =>
  props.currentValue === true ||
  props.trendColor === true ||
  (props.plotPattern ?? "none") !== "none" ||
  (props.bandColors ?? "none") !== "none" ||
  // (이 파일은 모든 문서가 처음 받는다 — 주석을 읽는 모듈을 가져오면 차트 계산 전체가 따라온다.)
  (CHART_NOTE_TYPES.includes(props.chartType as string) &&
    Array.isArray(props.annotations) &&
    props.annotations.length > 0) ||
  ((props.chartType === "line" || props.chartType === "area") &&
    (props.endLabels === true ||
      (!!props.lowerFields?.length && !!props.upperFields?.length))) ||
  (props.chartType === "scatter" &&
    (props.fit === "linear" ||
      (Array.isArray(props.quadrants) && props.quadrants.length > 0)));

const DIAL_KEYS = [
  "needle",
  "gaugeScale",
  "sectorFill",
  "outerRing",
  "dotRings",
  "centerDisc",
  "bandArc",
  "glow",
  "colorRamp",
];
/** gauge 의 부품을 켰는가 (`families/gaugeParts.ts`). */
const chartDialNeeded = (props: object): boolean => {
  const read = props as Readonly<Record<string, unknown>>;
  return (
    read.chartType === "gauge" &&
    (read.shape === "none" ||
      (read.scaleLabels ?? "ends") !== "ends" ||
      DIAL_KEYS.some((key) => !!read[key] && read[key] !== "none"))
  );
};

/** 그리기 전에 받을 chunk 전부 — 로드를 거는 두 곳이 읽는다. host 를 고르는 판정은 `chartFamilyNeeded` 다. */
export function chartPartsNeeded(
  props: Parameters<typeof chartFamilyNeeded>[0] &
    Parameters<typeof chartLookNeeded>[0],
): ChartFamilyId[] {
  const family = chartFamilyNeeded(props);
  return [
    ...(family ? [family] : []),
    ...(family !== "layers" &&
    chartHasLayers(props) &&
    CHART_LAYER_OPEN_BASES.has(props.chartType as string)
      ? (["layers"] as const)
      : []),
    ...(chartDialNeeded(props) ? (["dial"] as const) : []),
    ...(family !== "art" && chartArtNeeded(props) ? (["art"] as const) : []),
    ...(chartLookNeeded(props) ? (["look"] as const) : []),
  ];
}

/** 아직 받지 못한 chunk (이 build 에 없는 것은 기다리지 않는다). */
export const chartPartsMissing = (
  props: Parameters<typeof chartPartsNeeded>[0],
): ChartFamilyId[] =>
  chartPartsNeeded(props).filter(
    (id) => chartFamilyAvailable(id) && !getChartFamily(id),
  );
