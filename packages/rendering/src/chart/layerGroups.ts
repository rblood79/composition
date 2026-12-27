/**
 * ADR-328 — Chart 레이어의 묶음 표 (Decision 2 · breakdown §4). 44 종류마다 「base 가 될 수 있는가 · 받는 레이어 종류」
 * 또는 「받지 않는 이유」 를 적는다 — 이 표 하나가 scene (검증 · 진단) 과 패널 (Layers 구획을 보일지) 의 정본이다.
 *
 * 묶음은 둘이고 섞지 않는다: 직교 (범주 × 값) 와 극좌표 (범주 각도 × 값 반지름). `open` 은 그 묶음의 조립이 구현돼
 * 지금 레이어를 받는가 (Phase 마다 연다) — 닫힌 행은 표의 계획이고 scene 은 `layers.unsupportedBase` 로 다룬다.
 */
import type { ChartType } from "./types";

export type ChartLayerGroup = "cartesian" | "polar";

/** 레이어가 될 수 있는 표식 종류 — 직교 4 + 극좌표 3. */
export const CHART_LAYER_TYPES = [
  "bar",
  "line",
  "area",
  "scatter",
  "radialColumn",
  "radialArea",
  "radialScatter",
] as const satisfies readonly ChartType[];
export type ChartLayerType = (typeof CHART_LAYER_TYPES)[number];

/** 레이어 종류의 묶음. */
export const CHART_LAYER_GROUP_OF: Record<ChartLayerType, ChartLayerGroup> = {
  bar: "cartesian",
  line: "cartesian",
  area: "cartesian",
  scatter: "cartesian",
  radialColumn: "polar",
  radialArea: "polar",
  radialScatter: "polar",
};

/** 레이어를 받지 않는 이유 (breakdown §4 의 두 번째 표). */
export type ChartLayerExclusion =
  /** 값 축이 없다 (비율 · 면적 · 고유 배치) */
  | "noValueAxis"
  /** 범주 축이 행에서 계산된 구간이다 */
  | "derivedCategories"
  /** 값 축이 절대값이 아니다 (기준선 이동 · 순위) */
  | "relativeValueAxis"
  /** 칸 폭이 값에 비례한다 */
  | "valueSizedBands"
  /** 분포 표식 (행과 1:1 이 아니다) */
  | "distribution"
  /** 축이 범주 × 범주 또는 여러 개다 */
  | "otherAxes"
  /** 값 하나이거나 축을 그리지 않는다 */
  | "noAxes"
  /** 한 종류 안에 조합이 고정돼 있다 */
  | "fixedCombination"
  /** 범주가 반지름 · 값이 각도다 (radialColumn 과 축이 반대) */
  | "invertedPolar"
  /** 지리 좌표 */
  | "geo";

export type ChartLayerBase =
  | {
      group: ChartLayerGroup;
      /** 받는 레이어 종류 (같은 묶음 안에서). */
      layers: readonly ChartLayerType[];
      /** 여는 Phase (breakdown §4). */
      phase: 1 | 2 | 4;
      /** 지금 레이어를 받는가. */
      open: boolean;
    }
  | { excluded: ChartLayerExclusion };

const CARTESIAN_ALL = ["bar", "line", "area", "scatter"] as const;
/** 연속 x (칸이 없다) — bar 는 받지 않는다. */
const CARTESIAN_CONTINUOUS = ["line", "area", "scatter"] as const;
const POLAR_ALL = ["radialColumn", "radialArea", "radialScatter"] as const;
/** 직교 family — 선 · 점만 (면 · 막대는 base 의 칸 · 바닥선과 겹쳐 받지 않는다 — Phase 4 판정). */
const CARTESIAN_FAMILY = ["line", "scatter"] as const;
const no = (excluded: ChartLayerExclusion): ChartLayerBase => ({ excluded });

export const CHART_LAYER_BASES = {
  // 직교 (범주 × 값) — Phase 2.
  bar: { group: "cartesian", layers: CARTESIAN_ALL, phase: 2, open: true },
  line: { group: "cartesian", layers: CARTESIAN_ALL, phase: 2, open: true },
  area: { group: "cartesian", layers: CARTESIAN_ALL, phase: 2, open: true },
  scatter: {
    group: "cartesian",
    layers: CARTESIAN_CONTINUOUS,
    phase: 2,
    open: true,
  },
  // 극좌표 (범주 각도 × 값) — Phase 1.
  radialColumn: { group: "polar", layers: POLAR_ALL, phase: 1, open: true },
  radialArea: { group: "polar", layers: POLAR_ALL, phase: 1, open: true },
  radialScatter: { group: "polar", layers: POLAR_ALL, phase: 1, open: true },
  // 직교 family (범주 band × 값 linear 를 코드로 확인 — Phase 0) — Phase 4 (`families/category/familyLayers.ts`).
  lollipop: {
    group: "cartesian",
    layers: CARTESIAN_FAMILY,
    phase: 4,
    open: true,
  },
  waterfall: {
    group: "cartesian",
    layers: CARTESIAN_FAMILY,
    phase: 4,
    open: true,
  },
  candlestick: {
    group: "cartesian",
    layers: CARTESIAN_FAMILY,
    phase: 4,
    open: true,
  },
  box: { group: "cartesian", layers: CARTESIAN_FAMILY, phase: 4, open: true },
  // radar (다각형 격자 — 범주 각도 × 값 반지름) — Phase 4. 조립은 직교 base 와 같은 연결점 (`CartesianLayerPlan.polar`).
  radar: {
    group: "polar",
    layers: ["radialArea", "radialScatter"],
    phase: 4,
    open: true,
  },
  // 받지 않는 종류.
  // (Phase 4 판정 — pareto 의 값 축은 누적 비중 0 ~ 100 % 라 원래 값의 레이어가 놓일 축이 없다. dumbbell 은 두 값과
  //   연결선이 한 종류 안에 고정돼 있고 행 표 배치 (kpi family) 다.)
  pareto: no("relativeValueAxis"),
  dumbbell: no("fixedCombination"),
  pie: no("noValueAxis"),
  segmented: no("noValueAxis"),
  waffle: no("noValueAxis"),
  funnel: no("noValueAxis"),
  barList: no("noValueAxis"),
  treemap: no("noValueAxis"),
  sunburst: no("noValueAxis"),
  sankey: no("noValueAxis"),
  chord: no("noValueAxis"),
  bubble: no("noValueAxis"),
  venn: no("noValueAxis"),
  wordCloud: no("noValueAxis"),
  histogram: no("derivedCategories"),
  stream: no("relativeValueAxis"),
  bump: no("relativeValueAxis"),
  slope: no("relativeValueAxis"),
  marimekko: no("valueSizedBands"),
  skyline: no("valueSizedBands"),
  beeswarm: no("distribution"),
  ridgeline: no("distribution"),
  heatmap: no("otherAxes"),
  calendar: no("otherAxes"),
  parallel: no("otherAxes"),
  gauge: no("noAxes"),
  meter: no("noAxes"),
  sparkline: no("noAxes"),
  sonar: no("noAxes"),
  bullet: no("fixedCombination"),
  radial: no("invertedPolar"),
  map: no("geo"),
  ecdf: no("distribution"),
  hexbin: no("distribution"),
  density2d: no("distribution"),
  vectorField: no("otherAxes"),
  nodeTree: no("noAxes"),
  nodeLink: no("noAxes"),
  choropleth: no("geo"),
  bubbleMap: no("geo"),
  routeMap: no("geo"),
  globe: no("geo"),
} as const satisfies Record<ChartType, ChartLayerBase>;

/** 이 종류가 지금 레이어를 받는 base 인가 — 받으면 그 묶음과 레이어 종류, 아니면 null. */
export function chartLayerBase(
  type: unknown,
): { group: ChartLayerGroup; layers: readonly ChartLayerType[] } | null {
  if (
    typeof type !== "string" ||
    !Object.prototype.hasOwnProperty.call(CHART_LAYER_BASES, type)
  )
    return null;
  const row: ChartLayerBase = CHART_LAYER_BASES[type as ChartType];
  return "excluded" in row || !row.open
    ? null
    : { group: row.group, layers: row.layers };
}
