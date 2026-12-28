/**
 * ADR-208 G2 ① — 조건 표 ↔ 소비 경로 차등 오라클.
 *
 * **선언을 선언으로 대조하지 않는다.** binding 의 `visibleWhen` 이 맞는지를 `computeChartScene`
 * 의 코드를 다시 읽어 확인하면 검증자와 설계자가 같은 사람이 된다 (measurement-validity §2 #5).
 * 대신 **값을 바꿔 scene 이 실제로 달라지는지**를 잰다:
 *
 *     { 값을 바꾸면 그 종류의 scene 이 달라지는 prop } ⊆ { 패널에 보이는 prop }
 *
 * 위반 = 사용자가 그림에 영향을 주는 값을 편집할 수단을 못 찾는 상태 (ADR-208 R2). 반대 방향
 * (보이는데 안 달라짐) 은 실패로 치지 않는다 — 데이터·크기에 따라 우연히 같아질 수 있고,
 * 여유 있게 보여 주는 것은 결함이 아니다.
 */
import { beforeAll, describe, expect, it } from "vitest";

import {
  CHART_ARC_WIDTH_CUSTOM_MAX,
  CHART_ARC_WIDTH_CUSTOM_MIN,
  CHART_ARC_WIDTH_TYPES,
  CHART_ARC_WIDTHS,
  CHART_DEFAULT_METRICS,
  CHART_DESCRIPTORS,
  computeChartScene,
  getChartDescriptor,
  SERIES_CHART_TYPES,
  loadChartFamily,
  type ChartProps,
  type ChartRow,
  type ChartType,
  type FamilyChartType,
} from "@composition/rendering";
import { getCatalogEntry } from "@composition/shared";

import { contractDefault, evaluateVisibility } from "./evaluateVisibility";

const CHART_TYPES: ChartType[] = [
  "bar",
  "line",
  "area",
  "pie",
  "radar",
  "radial",
  // 2026-12-01 — 산점도도 같은 오라클 (축 · 격자를 그리는데 칸이 없었고, 숨은 누적 값이 값 축을 바꿨다).
  "scatter",
];

/** 값이 갈리기에 충분한 표본 — 시리즈 2 × 범주 4 (기본 fixture 와 같은 모양). */
const ROWS: ChartRow[] = [
  { category: "Mon", value: 12, series: "A" },
  { category: "Tue", value: 30, series: "A" },
  { category: "Wed", value: 18, series: "A" },
  { category: "Thu", value: 24, series: "A" },
  { category: "Mon", value: 20, series: "B" },
  { category: "Tue", value: 8, series: "B" },
  { category: "Wed", value: 25, series: "B" },
  { category: "Thu", value: 14, series: "B" },
];

/** 산점도 표본 — x 가 숫자여야 그린다 (범주 표본은 x 파싱에 전부 실패한다). */
const SCATTER_ROWS: ChartRow[] = [
  { category: 1, value: 12, series: "A" },
  { category: 2, value: 20, series: "A" },
  { category: 3, value: 8, series: "A" },
  { category: 4, value: 25, series: "A" },
  { category: 1.5, value: 6, series: "B" },
  { category: 2.5, value: 14, series: "B" },
  { category: 3.5, value: 18, series: "B" },
];

const SIZE = { width: 400, height: 300 };

/** binding accepts 의 기본값 = 패널이 보여 주는 baseValue (resolveEditContract.ts:343). */
function acceptsContracts(): Record<
  string,
  { default?: unknown; visibleWhen?: unknown; editorHidden?: boolean }
> {
  const entry = getCatalogEntry("Chart");
  if (entry?.kind !== "primitive") throw new Error("Chart binding 없음");
  return entry.binding.props.accepts as never;
}

function baseProps(chartType: ChartType): ChartProps {
  const props: Record<string, unknown> = { chartType };
  for (const [key, contract] of Object.entries(acceptsContracts())) {
    if (key === "chartType" || contract.default === undefined) continue;
    props[key] = contract.default;
  }
  // 기본값이 **다른 prop 을 가리는** 자리를 열어 둔다 — 오라클이 안 보고 지나치는 축을
  //   줄이는 것이 목적이다. gridLine=none 이면 gridType 이, showLegend=false 면
  //   legendPosition 이, 구멍 없는 pie (호 두께 Full — pie 기본) 면 showTotal 이 아무 반응도 안 한다.
  props.color = "series";
  props.showAxis = true;
  props.gridLine = "dashed";
  props.showLegend = true;
  props.innerRadius = 40;
  props.arcWidth = "medium";
  props.showValueLabels = true;
  return props as unknown as ChartProps;
}

/**
 * prop 하나를 "기본값이 아닌 다른 값" 으로 바꾼 후보들. 하나라도 scene 을 바꾸면 그 prop 은
 * 그 종류에서 **소비된다**.
 */
const ALTERNATIVES: Record<string, unknown[]> = {
  // ADR-352 Phase 7-B — P1 예제의 모양. 띠의 채움 · 선 (띠) · 겹침 피하기 (빽빽한 이름표) · 고리 두께 (고리를 그리는
  //   rule 계산값) 는 이 표본에서 갈리지 않아 `adr352P1Base.test.ts` 가 본다.
  areaFade: [30],
  areaPeak: [80],
  areaBase: [40],
  fillAbove: [true],
  barShape: ["blocks"],
  barTrack: [true],
  colorRamp: [true],
  dotBorder: [3],
  ringGap: [6],
  angleTicks: [true],
  ringLabels: [true],
  orientation: ["horizontal"],
  stackType: ["stacked", "expand"],
  curve: ["monotone", "step"],
  showDots: [true],
  showValueLabels: [false],
  colorBy: ["category"],
  innerRadius: [0, 70],
  // 호 두께 (사용자 결정 2026-11-30) — pie · radial 의 구멍은 이 값에서만 나온다.
  arcWidth: ["thick", "full"],
  gridType: ["circle"],
  // ADR-208 P2 — radar 격자·선 제어. 신규 prop 을 여기 안 넣으면 오라클이 그 축을
  //   아예 못 본다 (조건이 틀려도 조용히 통과).
  showSpokes: [false],
  gridRings: [3],
  fillGrid: [true],
  fillArea: [false],
  // ADR-208 P3 — 각도 범위.
  startAngle: [90],
  endAngle: [180],
  // ADR-208 P4 — 레이블 내용.
  labelKey: ["category"],
  showTotal: [true],
  showAxis: [false],
  showTooltip: [true],
  gridLine: ["none", "solid"],
  showLegend: [false],
  legendPosition: ["right"],
  // ADR-306 Phase 5 — 기존 종류 보강 (§2.1). connectNulls · 띠 · 산점도 역할은 이 표본 (빈 칸 없음 · 띠
  //   필드 없음) 에서 갈리지 않아 아래 전용 검사가 본다.
  sort: ["descending", "ascending"],
  valueMin: [-20],
  valueMax: [100],
  includeZero: [false],
  endLabels: [true],
  centerLabel: ["Center"],
  // ADR-306 Phase 6 — 주석 · 손익 색. 띠 시작 · 띠 밖 점은 띠 필드가 없는 이 표본에서 갈리지 않는다
  //   (전용 검사 — `adr306Interactions.test.ts`), 기준값은 손익 색을 켤 때만 보인다.
  annotations: [[{ type: "band", y: 5, yEnd: 10 }]],
  signColors: [true],
  // 강조 — 범위 선택 · 동기화는 실행 상태라 scene 이 갈리지 않는다 (DOM 전용 검사).
  highlight: [["min"], ["last"]],
  // 2026-12-01 — reaviz 프로퍼티 대응 (막대 · 원형 · 선 · 산점도).
  fillPattern: ["stripes"],
  glow: [true],
  // 5단계 D5c — 선 gradient (scene 표본에 0 구간이 없어 `showZeroStroke` 는 아래 따로 본다).
  lineGradient: [true],
  barRadius: [6],
  barRadiusTopLeft: [6],
  barRadiusTopRight: [6],
  barRadiusBottomRight: [6],
  barRadiusBottomLeft: [6],
  barPadding: [40],
  barGap: [4],
  guideBar: [true],
  rangeLines: [true, false],
  valueLabelPosition: ["center", "bottom"],
  padAngle: [4],
  // 3단계 D4a — pie 틈 반지름 (틈 각도가 있어야 읽힌다 — 기본 틈 0 이면 칸도 숨는다).
  padRadius: [200],
  cornerRadius: [6],
  explode: [true],
  lineWidth: [1],
  dotRadius: [8],
  // 2026-12-01 — reaviz 기본 그리기 대조 (점 자리 — 점을 켰을 때만 보인다).
  dotPosition: ["first", "last"],
  // 2번 묶음 — 막대 최소 길이. pie `displayAllLabels` 는 이 표본에 6° 미만 조각이 없어 갈리지 않는다
  //   (`reavizRound2.test.ts` 가 작은 조각 행으로 잰다).
  barMinHeight: [100],
  // 2단계 D2a — 직교 축 · 격자 (reaviz `LinearAxis` · `GridlineSeries`). 표본 범주 이름이 짧아 말줄임은 2 자로.
  ellipsisLength: [2],
  axisLine: [false],
  tickLines: [false],
  tickLabels: [false],
  gridDirection: ["x", "y"],
  gridStripes: [true],
  xAxisPosition: ["start", "center"],
  yAxisPosition: ["end", "center"],
  tickSpacing: [120],
  tickRotation: ["90"],
  secondaryAxis: ["x", "y", "both"],
  // 3단계 D3a — 막대 묶음 사이 px · 값 끝 선 두께 · 자리 (선이 켜졌을 때만 — 누적 막대는 기본으로 켜짐).
  groupPadding: [24],
  rangeLineWidth: [4],
  rangeLinePosition: ["bottom"],
};

/** scene 이 아니라 Preview · Publish 의 실행 상태가 읽는 prop — 「보이는데 안 읽힘」 검사에서 뺀다. */
//   배경 막대 (`guideBar`) 는 가리킨 범주에만 그린다 (reaviz `GuideBar` `active`, 2026-12-01) — hover 없는 scene 에는
//   없고 DOM 검사가 잰다 (`reavizSeriesProps.browser.test.tsx`).
const DOM_ONLY: ReadonlySet<string> = new Set(["showTooltip", "guideBar"]);

function sceneOf(props: ChartProps): string {
  return JSON.stringify(
    computeChartScene(
      props,
      props.chartType === "scatter" ? SCATTER_ROWS : ROWS,
      SIZE,
      CHART_DEFAULT_METRICS,
    ),
  );
}

/** 값을 바꿨을 때 scene 이 달라지는 prop 집합. */
function consumedBy(chartType: ChartType): Set<string> {
  const base = baseProps(chartType);
  const baseScene = sceneOf(base);
  const consumed = new Set<string>();
  for (const [key, candidates] of Object.entries(ALTERNATIVES)) {
    for (const value of candidates) {
      if (sceneOf({ ...base, [key]: value } as ChartProps) !== baseScene) {
        consumed.add(key);
        break;
      }
    }
  }
  return consumed;
}

/** 그 종류에서 패널에 보이는 prop 집합. */
function visibleFor(chartType: ChartType): Set<string> {
  const contracts = acceptsContracts();
  const conditionValues: Record<string, unknown> = { chartType };
  for (const [key, contract] of Object.entries(contracts)) {
    if (key === "chartType") continue;
    conditionValues[key] = contract.default;
  }
  // baseProps 와 같은 열림 상태 — 두 집합이 다른 전제에서 나오면 비교가 성립하지 않는다.
  conditionValues.showAxis = true;
  conditionValues.gridLine = "dashed";
  conditionValues.showLegend = true;
  conditionValues.innerRadius = 40;
  conditionValues.arcWidth = "medium";
  conditionValues.showValueLabels = true;
  const visible = new Set<string>();
  for (const [key, contract] of Object.entries(contracts)) {
    if (evaluateVisibility(contract.visibleWhen as never, conditionValues)) {
      visible.add(key);
    }
  }
  return visible;
}

// (얹는 모양은 받은 뒤에 그린다 — 받기 전의 빈 상자와 견주면 모두 「소비」 로 보인다.)
beforeAll(async () => {
  await loadChartFamily("art");
});

describe("ADR-208 G2 ① — 소비되는 prop 은 반드시 보인다", () => {
  for (const chartType of CHART_TYPES) {
    it(`${chartType} — 값을 바꿔 scene 이 달라지는 prop 이 전부 패널에 보인다`, () => {
      const consumed = consumedBy(chartType);
      const visible = visibleFor(chartType);
      const hiddenButConsumed = [...consumed].filter((k) => !visible.has(k));
      expect(hiddenButConsumed).toEqual([]);
    });
  }

  /**
   * 반대 방향 — **보이는 prop 이 안 읽히면** 그것도 결함이다 (패널에만 있는 칸). 조건이 없는 prop 도
   * 본다 — 2026-11-16 /fix: 「전 종류 공통」 으로 둔 범례 · 값 이름표 · 범례 자리가 family 21 · 12 · 6 종에서
   * 아무것도 바꾸지 않았는데, 이 검사가 조건 없는 prop 을 건너뛰어 잡지 못했다. 툴팁은 Preview 의 실행
   * 상태라 scene 이 갈리지 않는다 (`DOM_ONLY`).
   */
  for (const chartType of CHART_TYPES) {
    it(`${chartType} — 조건을 단 prop 이 보이면 실제로 읽힌다`, () => {
      const consumed = consumedBy(chartType);
      const contracts = acceptsContracts();
      const visibleButInert = [...visibleFor(chartType)].filter(
        (k) =>
          contracts[k] !== undefined &&
          !DOM_ONLY.has(k) &&
          ALTERNATIVES[k] !== undefined &&
          // (막대의 부호 색은 음수가 있을 때 갈린다 — 이 표본은 모두 양수다.)
          !(chartType === "bar" && k === "signColors") &&
          !consumed.has(k),
      );
      expect(visibleButInert).toEqual([]);
    });
  }

  it("오라클이 공허하지 않다 — 종류마다 소비 prop 이 1개 이상", () => {
    for (const chartType of CHART_TYPES) {
      expect(consumedBy(chartType).size).toBeGreaterThan(0);
    }
  });

  it("조건이 실제로 무언가를 숨긴다 — bar 와 radar 의 노출 집합이 다르다", () => {
    const bar = visibleFor("bar");
    const radar = visibleFor("radar");
    expect(bar.has("gridType")).toBe(false);
    expect(radar.has("gridType")).toBe(true);
    expect([...bar].sort()).not.toEqual([...radar].sort());
  });
});

/**
 * ADR-306 Phase 3 · 4 — category 12 · distribution 4 · matrix 4 종에도 같은 차등 오라클. family 는 표본 행 · 역할 이름으로
 * (시리즈 표본은 그 종류의 역할을 채우지 못한다) 그리고, 패널이 보는 값도 같은 시작 props 다.
 */
const FAMILY_TYPES = CHART_DESCRIPTORS.filter(
  (d) =>
    d.family === "kpi" ||
    d.family === "category" ||
    d.family === "distribution" ||
    d.family === "matrix" ||
    d.family === "network" ||
    d.family === "geo",
).map((d) => d.chartType as FamilyChartType);
const FAMILY_ALTERNATIVES: Record<string, unknown[]> = {
  // ADR-352 Phase 7-B — P1 예제의 모양 · 배치.
  itemLayout: ["columns"],
  rankOrder: ["ascending"],
  needle: ["line"],
  gaugeScale: ["inside", "outside"],
  scaleLabels: ["none"],
  sectorFill: ["conic"],
  outerRing: [true],
  dotRings: [4],
  centerDisc: [true],
  colorRamp: [true],
  quarterSplit: ["gap"],
  weekdayLabels: ["none"],
  legendStyle: ["gradient"],
  linkColor: ["source"],
  nodeLabelAngle: ["vertical"],
  tileLayout: ["slice"],
  cellShape: ["circle"],
  labelAmount: [true],
  labelInside: [true],
  yAxisPosition: ["start"],
  orientation: ["vertical", "horizontal"],
  sort: ["none", "ascending"],
  shape: ["thin", "line", "bar", "dots", "violin", "semi", "ring", "layered"],
  arcWidth: ["medium", "thick"],
  cells: [50],
  columns: [5],
  // gauge (0 ~ 100) 와 candlestick (가격 6 만 대) 의 범위가 달라 후보를 둘 둔다.
  valueMax: [500, 200000],
  showTotal: [false, true],
  centerLabel: ["Center"],
  showRates: [false],
  rateBase: ["first"],
  rateLabel: ["Rate"],
  threshold: [50],
  rankLabels: [true],
  startTotal: [false],
  endTotal: [true],
  connectors: [false],
  showExtremes: [true],
  streamOffset: ["silhouette"],
  reorder: [false],
  curve: ["linear", "step"],
  periodLabels: [["From", "To"]],
  depth: [0.1],
  wall: [false],
  texture: ["none", "all"],
  frontRate: ["strip", "none"],
  showValueLabels: [false, true],
  showLegend: [false, true],
  legendPosition: ["left", "right", "top", "bottom"],
  // Phase 4 — distribution · matrix.
  percentiles: [[50]],
  edges: [[0, 500, 1000, 2000]],
  binWidth: [100],
  bins: [5],
  log: [true],
  kde: [true],
  outliers: [false],
  whiskers: [[5, 95]],
  dotRadius: [2],
  showMedian: [false],
  overlap: [3],
  bandwidth: [5],
  legendLabels: [["Few", "Many"]],
  weekStart: [1],
  // `cellGap` (calendar px 간격) 은 2026-12-01 칸에서 내렸다 — 그리지 않고 받는 키로만 남긴다 (칸 = % `cellPadding`).
  movingAverages: [[10]],
  invertFields: [[]],
  // Phase 5 — network.
  labelKey: ["value"],
  // radial area · scatter 의 안 반지름은 기본 0 이라 0 만으로는 갈리지 않는다 (4단계 D4c).
  innerRadius: [0, 40],
  nodeWidth: [4],
  nodePadding: [40],
  padAngle: [12],
  // 3단계 D4a — Bar List 길이 기준 · 이름 자리 · 값 자리 (값 자리는 「Show Value Labels」 를 켜야 보인다).
  barListType: ["percent"],
  itemLabelPosition: ["start", "none"],
  itemValuePosition: ["bottom", "start"],
  // 4단계 D4b — Venn 배치 · 영역 글자 (작은 영역 글자 `displayAllLabels` 는 표본에서 갈리지 않을 수 있어 전용 행으로 잰다).
  vennLayout: ["fixed"],
  calendarView: ["month"],
  vennLabel: ["sets"],
  // 4단계 D4c — Radial Area 각도 · 면 · 선 · 두께 · 점.
  startAngle: [90],
  endAngle: [180],
  fillArea: [false],
  showLine: [false],
  lineWidth: [4],
  showDots: [true],
  // 2026-12-01 — reaviz FunnelChart · BubbleChart 프로퍼티 (funnel `stageLabelPosition` · 경계선 · glow, bubble 빗금 · glow).
  stageLabelPosition: ["top", "bottom"],
  gridLine: ["none", "solid"],
  glow: [true],
  // 5단계 D5d — sunburst · bubble 모양 gradient · word cloud 낱말 여백.
  // radial column 은 기본 켬 (5단계 D6) — 끄는 값도 본다.
  shapeGradient: [true, false],
  // 5단계 D6 — radial column 막대 모양 (reaviz `RadialBar` `curved`).
  curvedBars: [true],
  wordPadding: [12],
  // sparkline 면 모양은 빗금이 기본 (reaviz `AreaSparklineChart`, 2026-12-01) — 단색도 본다.
  fillPattern: ["stripes", "solid"],
  // 2026-12-01 — reaviz 프로퍼티 대응 (gauge 모서리 · sparkline 곡선 · heatmap · calendar 칸 · sankey · treemap).
  cornerRadius: [8],
  cellPadding: [10],
  // 2026-12-01 — marimekko 값 끝 선 (기본 켬).
  rangeLines: [false],
  // 2026-12-01 2번 묶음 — sankey 흐름 불투명도 · treemap 머리글 · 여백. sankey `nodeSort` 는 표본 행의 세 순서가
  //   같아 (입력 순서 = 큰 값 순서 = 이완 순서) 갈리지 않는다 (`reavizRound2.test.ts` 가 다른 행으로 잰다).
  linkOpacity: [60],
  // 기본 30 (reaviz `TreeMap` `paddingTop`, 2026-12-01).
  tilePaddingTop: [50],
  tilePaddingOuter: [6],
  // 2026-12-01 3번 묶음 — meter 칸 사이 (막대와 나눠 쓰는 키).
  barGap: [4],
  cellRadius: [0, 6],
  nodeAlign: ["left", "right", "center"],
  // 기본 inside (reaviz `Sankey` `labelPosition`, 2026-12-01).
  nodeLabelPosition: ["outside"],
  tilePadding: [8],
  tileLabelAlign: ["middle", "end"],
  // 2026-12-01 — Map 투영 (reaviz `Map` `projection`).
  projection: ["naturalEarth"],
  // Phase 6 — 강조 · 주석 (candlestick).
  highlight: [["min"], ["last"], ["first"]],
  annotations: [[{ type: "band", y: 5, yEnd: 10 }]],
  // 3단계 D3c — family 막대 종류의 공용 Bar 옵션 (pareto · waterfall · histogram · marimekko). 모서리는 얇은 구간에도
  //   깎이지 않게 크게, 최소 길이는 가장 높은 막대보다 길게.
  barRadius: [40],
  barRadiusTopLeft: [40],
  barRadiusTopRight: [40],
  barRadiusBottomRight: [40],
  barRadiusBottomLeft: [40],
  barPadding: [60],
  barMinHeight: [400],
  valueLabelPosition: ["center", "bottom"],
  rangeLineWidth: [8],
  rangeLinePosition: ["bottom"],
};

describe("ADR-306 G2 ① — category · distribution · matrix family: 소비되는 prop 은 보이고, 보이는 조건 prop 은 읽힌다", () => {
  const families = new Map<
    string,
    Awaited<ReturnType<typeof loadChartFamily>>
  >();
  beforeAll(async () => {
    for (const id of [
      "kpi",
      "category",
      "distribution",
      "matrix",
      "network",
      "geo",
      "dial",
      "look",
    ] as const)
      families.set(id, await loadChartFamily(id));
  });
  const familyOf = (chartType: FamilyChartType) =>
    families.get(getChartDescriptor(chartType).family!)!;
  const startOf = (chartType: FamilyChartType): ChartProps => {
    const props: Record<string, unknown> = { chartType };
    for (const [key, contract] of Object.entries(acceptsContracts()))
      if (key !== "chartType" && contract.default !== undefined)
        props[key] = contract.default;
    return {
      ...props,
      ...getChartDescriptor(chartType).defaults,
      ...familyOf(chartType).sampleProps(chartType),
      // (histogram 의 값 글자는 분위선 · 기준선의 이름표다 — 표본은 선 없이 시작한다.)
      ...(chartType === "histogram" ? { percentiles: ["95"] } : {}),
      chartType,
      gridLine: "dashed",
    } as ChartProps;
  };
  // waterfall 표본은 첫 행이 이미 `kind: total` 이라 `startTotal` 이 갈리지 않는다 — 그 축을 보도록
  //   첫 행의 kind 를 비운다 (startTotal 은 kind 가 없는 첫 행만 합계로 만든다). 마지막 행도 같다 — 이미 합계로
  //   끝나는 데이터에는 `endTotal` 이 막대를 더하지 않는다.
  const rowsOf = (chartType: FamilyChartType) =>
    familyOf(chartType)
      .sample(chartType)
      .map((row, i, all) =>
        chartType === "waterfall" && (i === 0 || i === all.length - 1)
          ? { ...row, kind: null, ...(i > 0 ? { value: 10 } : {}) }
          : row,
      );
  const scene = (chartType: FamilyChartType, props: ChartProps) =>
    JSON.stringify(
      computeChartScene(props, rowsOf(chartType), SIZE, CHART_DEFAULT_METRICS),
    );
  const consumed = (chartType: FamilyChartType) => {
    const base = startOf(chartType);
    const baseScene = scene(chartType, base);
    const out = new Set<string>();
    for (const [key, candidates] of Object.entries(FAMILY_ALTERNATIVES))
      for (const value of candidates)
        if (
          scene(chartType, { ...base, [key]: value } as ChartProps) !==
          baseScene
        ) {
          out.add(key);
          break;
        }
    return out;
  };
  const visible = (chartType: FamilyChartType) => {
    const values = startOf(chartType) as unknown as Record<string, unknown>;
    return new Set(
      Object.entries(acceptsContracts())
        .filter(([, contract]) =>
          evaluateVisibility(contract.visibleWhen as never, values),
        )
        .map(([key]) => key),
    );
  };
  for (const chartType of FAMILY_TYPES) {
    it(`${chartType}`, () => {
      const used = consumed(chartType);
      const shown = visible(chartType);
      expect([...used].filter((k) => !shown.has(k))).toEqual([]);
      const contracts = acceptsContracts();
      expect(
        [...shown].filter(
          (k) =>
            contracts[k] !== undefined &&
            !DOM_ONLY.has(k) &&
            FAMILY_ALTERNATIVES[k] !== undefined &&
            !used.has(k),
        ),
      ).toEqual([]);
    });
  }
});

/**
 * ADR-306 Phase 5 판독 (2026-11-16) — boolean 칩은 값이 없을 때 기준값 (`contractDefault`, 없으면 꺼짐)
 * 으로 보이고, 끌 때 기준값이 없으면 값을 지운다 (`GenericFieldRenderer` 칩 묶음). 그래서 **값이 없을 때의
 * 그림 = 기준값 (없으면 false) 일 때의 그림** 이어야 칩 표시가 그림과 맞고, 끄기가 그림을 바꾼다.
 * 위반 사례: line · area · scatter 는 `includeZero` 가 없으면 0 을 넣는데 기준값이 없어 칩은 꺼짐으로
 * 보였고, 꺼도 값이 지워질 뿐이라 0 을 뺄 수 없었다.
 */
describe("ADR-306 — boolean 칩: 값이 없을 때의 그림 = 기준값의 그림", () => {
  for (const chartType of SERIES_CHART_TYPES) {
    it(`${chartType} — 보이는 boolean prop 전부`, () => {
      const contracts = acceptsContracts();
      const base = baseProps(chartType) as unknown as Record<string, unknown>;
      const visible = visibleFor(chartType);
      const mismatched: string[] = [];
      for (const [key, contract] of Object.entries(contracts)) {
        if ((contract as { kind?: string }).kind !== "boolean") continue;
        if (!visible.has(key)) continue;
        // binding `default` 가 있는 키는 해석 props 에 채워져 「값 없음」 으로 그림에 닿지 않는다.
        if (contract.default !== undefined) continue;
        const absent = { ...base };
        delete absent[key];
        const shown =
          contractDefault(contract as never, { ...absent, chartType }) ?? false;
        if (
          sceneOf(absent as unknown as ChartProps) !==
          sceneOf({ ...absent, [key]: shown } as unknown as ChartProps)
        )
          mismatched.push(key);
      }
      expect(mismatched).toEqual([]);
    });
  }
});

/**
 * 2026-11-16 /fix — 같은 종류 안에서 다른 값에 달린 칸: 구멍 없는 pie 는 가운데 글자 · 합계를 그리지 않고,
 * 점 크기 필드가 없는 산점도는 크기 범위가 아무것도 바꾸지 않는다. 그 값이 있을 때만 보인다.
 */
describe("값에 달린 칸 — 그 값이 있을 때만 보인다", () => {
  const shown = (values: Record<string, unknown>) => {
    const contracts = acceptsContracts();
    const current: Record<string, unknown> = {};
    for (const [key, contract] of Object.entries(contracts))
      current[key] = contract.default;
    Object.assign(current, values);
    return new Set(
      Object.entries(contracts)
        .filter(([, contract]) =>
          evaluateVisibility(contract.visibleWhen as never, current),
        )
        .map(([key]) => key),
    );
  };
  it.each(["line", "area"] as const)(
    "%s — 계열 끝 이름은 세로 방향에서만 그린다",
    (chartType) => {
      for (const orientation of [
        "vertical",
        "horizontal",
        undefined,
      ] as const) {
        const props = {
          ...baseProps(chartType),
          orientation: orientation ?? "vertical",
        };
        const scene = (endLabels: boolean) =>
          computeChartScene({ ...props, endLabels }, ROWS, SIZE);
        const visible = shown({ chartType, orientation }).has("endLabels");
        expect(visible).toBe(orientation !== "horizontal");
        if (visible) expect(scene(true)).not.toEqual(scene(false));
        else expect(scene(true)).toEqual(scene(false));
      }
    },
  );
  it.each(["line", "area"])(
    "%s — 양쪽 경계가 모두 있어야 범위 띠 동작을 고른다",
    (chartType) => {
      for (const lowerFields of [undefined, [], ["lo"]])
        for (const upperFields of [undefined, [], ["hi"]]) {
          const on = shown({ chartType, lowerFields, upperFields });
          const both = !!lowerFields?.length && !!upperFields?.length;
          expect(on.has("bandFrom")).toBe(both);
          expect(on.has("outside")).toBe(both);
        }
    },
  );
  it("pie — Center Label · Show Total only with a hole", () => {
    // 구멍 = 호 두께 (`arcWidth`) 가 Full 이 아닐 때 — 값이 없으면 pie 기본 Full. 옛 innerRadius 는 읽지 않는다.
    const solid = shown({ chartType: "pie", innerRadius: 60 });
    const full = shown({ chartType: "pie", arcWidth: "full" });
    const donut = shown({ chartType: "pie", arcWidth: "medium" });
    expect(full.has("centerLabel")).toBe(false);
    expect(solid.has("centerLabel")).toBe(false);
    expect(solid.has("showTotal")).toBe(false);
    expect(donut.has("centerLabel")).toBe(true);
    expect(donut.has("showTotal")).toBe(true);
    // 합계 버튼은 가운데 글자 칸에 얹힌다 — 합계를 꺼도 칸이 남아야 다시 켤 수 있다.
    expect(
      shown({ chartType: "radialColumn", showTotal: false }).has("centerLabel"),
    ).toBe(true);
    // 구멍과 무관한 종류는 그대로 — radial 합계 · gauge 가운데 글자.
    expect(
      shown({ chartType: "radial", innerRadius: 0 }).has("showTotal"),
    ).toBe(true);
    expect(
      shown({ chartType: "gauge", innerRadius: 0 }).has("centerLabel"),
    ).toBe(true);
  });
  it("Arc Width — every value is pickable on every arc type (a type switch leaves no stranded value)", () => {
    const contract = acceptsContracts().arcWidth as unknown as {
      options: { value: string; visibleWhen?: unknown }[];
    };
    const value = acceptsContracts().arcWidthValue as unknown as {
      min: number;
      max: number;
    };
    expect([value.min, value.max]).toEqual([
      CHART_ARC_WIDTH_CUSTOM_MIN,
      CHART_ARC_WIDTH_CUSTOM_MAX,
    ]);
    for (const chartType of CHART_ARC_WIDTH_TYPES) {
      const values = { chartType, shape: "arc" };
      expect(
        contract.options
          .filter((o) => evaluateVisibility(o.visibleWhen as never, values))
          .map((o) => o.value),
        chartType,
      ).toEqual([...CHART_ARC_WIDTHS]);
    }
  });
  // 2026-12-01 — 방향 (funnel 전용 Orientation 칸 `funnelOrientation`) 과 모양 (Area · Layered) 이 따로라 (사용자 「layered 도 분리해서 양쪽 다」) 어느
  //   조합이든 깔때기 칸이 모두 보인다. 모양 칸에 Bar 는 없다 (세로는 Orientation).
  it("funnel — every orientation × shape shows the funnel fields", () => {
    const funnelFields = [
      "funnelOrientation",
      "shape",
      "showValueLabels",
      "curve",
      "gridLine",
      "stageLabelPosition",
      "glow",
    ];
    for (const funnelOrientation of ["horizontal", "vertical", undefined])
      for (const shape of ["area", "layered", undefined]) {
        const on = shown({ chartType: "funnel", funnelOrientation, shape });
        expect(
          funnelFields.filter((k) => !on.has(k)),
          `${funnelOrientation} ${shape}`,
        ).toEqual([]);
        // 공용 Orientation 칸은 funnel 에 없다 (binding 기본값이 방향을 덮는다).
        expect(on.has("orientation")).toBe(false);
      }
    expect(shown({ chartType: "bar" }).has("showValueLabels")).toBe(true);
    expect(shown({ chartType: "line" }).has("curve")).toBe(true);
  });
  it("calendar — Cell Gap (px, 2026-12-01 내린 칸) 은 값이 적혀 있어도 숨김 · Cell Padding (%) 은 늘 보인다", () => {
    // 받는 키로만 남는다 — 패널 (GenericFieldRenderer) 은 `editorHidden` 칸을 그리지 않는다.
    expect(acceptsContracts().cellGap.editorHidden).toBe(true);
    for (const cellGap of [undefined, 0, 3])
      expect(
        shown({ chartType: "calendar", cellGap }).has("cellPadding"),
        String(cellGap),
      ).toBe(true);
  });
  it("meter — Bar Gap stays editable when a stacked Bar's stackType is left behind", () => {
    // 누적 Bar → Meter 로 바꾸면 `stackType: stacked` 가 남는다 — meter 는 그 값을 읽지 않는다 (Codex 판독 2026-12-01).
    expect(
      shown({ chartType: "meter", stackType: "stacked" }).has("barGap"),
    ).toBe(true);
    expect(
      shown({ chartType: "bar", stackType: "stacked" }).has("barGap"),
    ).toBe(false);
    // marimekko 열 사이 (3단계 D3c) 도 같은 함정 — marimekko 는 `stackType` 을 읽지 않는다.
    expect(
      shown({ chartType: "marimekko", stackType: "stacked" }).has("barGap"),
    ).toBe(true);
  });
  // 5단계 D5b — 번짐 세기 · 자리 · 불투명도는 scene 이 아니라 그리기 (Skia `chartScene` · DOM `ChartGlowDefs`) 가 읽어
  //   위 오라클이 잴 수 없다 — 칸 조건을 직접 본다: 번짐을 읽는 종류 · 켰을 때만.
  it("Glow Blur · X · Y · Opacity — only with Glow on, on the types that glow", () => {
    const keys = ["glowBlur", "glowX", "glowY", "glowOpacity"];
    const has = (v: Record<string, unknown>) =>
      keys.map((k) => shown(v).has(k));
    expect(has({ chartType: "bar" })).toEqual([false, false, false, false]);
    expect(has({ chartType: "bar", glow: true })).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect(has({ chartType: "bubble", glow: true })).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect(has({ chartType: "sunburst", glow: true })).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });
  // ADR-352 Phase 1-C — 끝 흐림은 line · area 가 읽는다 (`edgeFade` — 다른 종류에는 칸이 없다).
  it("Edge Fade — line · area only", () => {
    for (const chartType of ["line", "area"])
      expect(shown({ chartType }).has("edgeFade")).toBe(true);
    for (const chartType of ["bar", "scatter", "pie", "radar", "radial"])
      expect(shown({ chartType }).has("edgeFade")).toBe(false);
  });
  // ADR-352 Phase 1-C — 격자 끝 흐림은 직교 4 종이 읽고, 격자선을 켰고 가로선이 있는 방향일 때만 칸을 낸다
  //   (`gridDirection: x` 는 세로선뿐이라 효과가 없다).
  it("Grid Fade — cartesian with a grid that has horizontal lines", () => {
    for (const chartType of ["line", "area", "bar", "scatter"]) {
      expect(shown({ chartType, gridLine: "dashed" }).has("gridFade")).toBe(
        true,
      );
      expect(
        shown({ chartType, gridLine: "dashed", gridDirection: "y" }).has(
          "gridFade",
        ),
      ).toBe(true);
      expect(
        shown({ chartType, gridLine: "dashed", gridDirection: "x" }).has(
          "gridFade",
        ),
      ).toBe(false);
      expect(shown({ chartType, gridLine: "none" }).has("gridFade")).toBe(
        false,
      );
    }
    for (const chartType of ["pie", "radar", "radial"])
      expect(shown({ chartType, gridLine: "dashed" }).has("gridFade")).toBe(
        false,
      );
  });
  // ADR-352 — 종류를 바꿔도 남는 값 (`orientation` · `gridDirection`) 은 그 값을 읽는 종류에서만 칸을 가린다.
  it("Grid Fade — families ignore leftover orientation · gridDirection they do not read", () => {
    const fades = (values: Record<string, unknown>) =>
      shown({ gridLine: "dashed", ...values }).has("gridFade");
    const families = [
      "pareto",
      "marimekko",
      "histogram",
      "box",
      "candlestick",
    ] as const;
    for (const chartType of [...families, "lollipop", "waterfall"])
      expect(fades({ chartType, gridDirection: "x" })).toBe(true);
    for (const chartType of families)
      expect(fades({ chartType, orientation: "horizontal" })).toBe(true);
    // 가로 방향 lollipop · waterfall 은 값 격자가 세로선이다.
    for (const chartType of ["lollipop", "waterfall"])
      expect(fades({ chartType, orientation: "horizontal" })).toBe(false);
    // 직교 차트는 가로 방향이어도 범주 격자선이 가로다.
    expect(fades({ chartType: "bar", orientation: "horizontal" })).toBe(true);
  });
  // ADR-352 — 눈금 글자 축은 직교 4 종에서 축과 눈금 글자를 켰을 때만.
  it("Tick Label Axis — cartesian with tick labels shown", () => {
    for (const chartType of ["line", "area", "bar", "scatter"]) {
      expect(shown({ chartType }).has("tickLabelAxis")).toBe(true);
      for (const off of [{ tickLabels: false }, { showAxis: false }])
        expect(shown({ chartType, ...off }).has("tickLabelAxis")).toBe(false);
    }
    for (const chartType of ["pie", "radar", "radial"])
      expect(shown({ chartType }).has("tickLabelAxis")).toBe(false);
  });
  // ADR-352 — 값 눈금 수는 직교 4 종에서 축 · 격자가 보이고 눈금 간격을 적지 않았을 때만.
  it("Value Ticks — cartesian without an authored tick spacing", () => {
    for (const chartType of ["line", "area", "bar", "scatter"]) {
      expect(shown({ chartType }).has("tickDensity")).toBe(true);
      expect(shown({ chartType, tickSpacing: 0 }).has("tickDensity")).toBe(
        true,
      );
      expect(shown({ chartType, tickSpacing: 40 }).has("tickDensity")).toBe(
        false,
      );
    }
    for (const chartType of ["pie", "radar", "radial"])
      expect(shown({ chartType }).has("tickDensity")).toBe(false);
  });
  // ADR-352 Phase 1-C — 가리킴 표시는 line · area · bar · pie, 툴팁 자리는 범주가 가로로 놓인 line · area · bar 만
  //   (가로 방향 차트는 위쪽에 고정할 수 없다 — 효과 없는 칸을 내지 않는다).
  it("ADR-352 Phase 2 — 쓰이는 때만 보인다: 손익 이름 · 묶기 · 양 끝 값 · 막대 · 반원", () => {
    const has = (props: Record<string, unknown>, key: string) =>
      shown(props).has(key);
    const line = { chartType: "line", showLegend: true, signColors: true };
    expect(has(line, "gainLabel")).toBe(true);
    expect(has({ ...line, signColors: false }, "gainLabel")).toBe(false);
    expect(has({ ...line, showLegend: false }, "lossLabel")).toBe(false);
    expect(has({ chartType: "line" }, "groupEvents")).toBe(false);
    expect(
      has(
        { chartType: "line", annotations: [{ type: "event", x: "a" }] },
        "groupEvents",
      ),
    ).toBe(true);
    const dumbbell = { chartType: "dumbbell", showValueLabels: true };
    expect(has(dumbbell, "valueLabelEnds")).toBe(true);
    expect(has({ ...dumbbell, showValueLabels: false }, "valueLabelEnds")).toBe(
      false,
    );
    for (const chartType of ["funnel", "sankey", "radial"]) {
      expect(has({ chartType, showLegend: true }, "legendBar")).toBe(true);
      expect(has({ chartType, showLegend: false }, "legendBar")).toBe(false);
    }
    expect(has({ chartType: "bar", showLegend: true }, "legendBar")).toBe(
      false,
    );
    expect(has({ chartType: "pie" }, "pieSpan")).toBe(true);
    expect(has({ chartType: "radial" }, "pieSpan")).toBe(false);
    // DOM 에서만 보이는 설정 (안내선 · 안내문의 값 바꾸기) 도 그 종류에만 선다.
    for (const chartType of ["sparkline", "candlestick"])
      expect(has({ chartType, showTooltip: true }, "guideLine")).toBe(true);
    expect(has({ chartType: "bar", showTooltip: true }, "guideLine")).toBe(
      false,
    );
    expect(has({ chartType: "treemap" }, "hintText")).toBe(true);
  });

  it("Hover Style — line · area · bar · pie · scatter · Tooltip Placement — vertical line · area · bar · date-grouped scatter", () => {
    for (const chartType of ["line", "area", "bar", "pie", "scatter"])
      expect(shown({ chartType }).has("hoverStyle")).toBe(true);
    // ADR-352 Phase 2 — 무리만 남기는 종류 · 칸이 커지는 종류 · sparkline 도 읽는다.
    for (const chartType of [
      "radar",
      "radial",
      "waffle",
      "marimekko",
      "funnel",
      "sparkline",
      "calendar",
      "heatmap",
      // 2026-12-28 — 나머지 종류의 강조 (`CHART_EMPHASIS`).
      "treemap",
      "histogram",
      "waterfall",
      "map",
    ])
      expect(shown({ chartType }).has("hoverStyle")).toBe(true);
    // 강조가 없는 종류 · 늘 강조하는 종류는 고를 것이 없다.
    for (const chartType of ["gauge", "sankey", "hexbin", "globe"])
      expect(shown({ chartType }).has("hoverStyle")).toBe(false);
    for (const chartType of ["line", "area", "bar"]) {
      expect(shown({ chartType }).has("tooltipPlacement")).toBe(true);
      expect(
        shown({ chartType, orientation: "vertical" }).has("tooltipPlacement"),
      ).toBe(true);
      expect(
        shown({ chartType, orientation: "horizontal" }).has("tooltipPlacement"),
      ).toBe(false);
    }
    for (const chartType of ["pie", "scatter", "radar", "radial"])
      expect(shown({ chartType }).has("tooltipPlacement")).toBe(false);
    // 산점도는 날짜로 묶어 가리킬 때만 (시간축 + Spotlight) — 점 하나를 가리키는 툴팁은 그 점 옆에 선다.
    const grouped = {
      chartType: "scatter",
      dimensionScale: "time",
      hoverStyle: "spotlight",
    };
    expect(shown(grouped).has("tooltipPlacement")).toBe(true);
    expect(
      shown({ ...grouped, hoverStyle: "default" }).has("tooltipPlacement"),
    ).toBe(false);
    expect(
      shown({ ...grouped, dimensionScale: undefined }).has("tooltipPlacement"),
    ).toBe(false);
    expect(
      shown({ ...grouped, orientation: "horizontal" }).has("tooltipPlacement"),
    ).toBe(false);
    // 레이어를 얹은 산점도는 묶지 않는다 (`chartPointGroupsOn`) — 툴팁이 점 옆에 서므로 효과 없는 칸이다.
    expect(
      shown({
        ...grouped,
        layers: [{ id: "L1", type: "line", value: "plan" }],
      }).has("tooltipPlacement"),
    ).toBe(false);
    expect(shown({ ...grouped, layers: [] }).has("tooltipPlacement")).toBe(
      true,
    );
    // (다른 종류는 그 두 값과 무관하다.)
    expect(
      shown({ chartType: "line", hoverStyle: "default" }).has(
        "tooltipPlacement",
      ),
    ).toBe(true);
  });
  it("Line Gradient · Line Through Zeros — line · area only (Line Through Zeros reads on by default)", () => {
    for (const chartType of ["line", "area"])
      expect(
        ["lineGradient", "showZeroStroke"].map((k) =>
          shown({ chartType }).has(k),
        ),
      ).toEqual([true, true]);
    for (const chartType of ["bar", "scatter", "pie"])
      expect(
        ["lineGradient", "showZeroStroke"].map((k) =>
          shown({ chartType }).has(k),
        ),
      ).toEqual([false, false]);
    const contract = acceptsContracts().showZeroStroke;
    expect(contractDefault(contract as never, { chartType: "line" })).toBe(
      true,
    );
  });
  it("Gradient Fill — sunburst · bubble, Word Spacing — word cloud (기준값 3)", () => {
    for (const chartType of ["sunburst", "bubble"])
      expect(shown({ chartType }).has("shapeGradient"), chartType).toBe(true);
    for (const chartType of ["pie", "treemap", "wordCloud"])
      expect(shown({ chartType }).has("shapeGradient"), chartType).toBe(false);
    expect(shown({ chartType: "wordCloud" }).has("wordPadding")).toBe(true);
    expect(shown({ chartType: "bubble" }).has("wordPadding")).toBe(false);
    expect(
      contractDefault(acceptsContracts().wordPadding as never, {
        chartType: "wordCloud",
      }),
    ).toBe(3);
  });
  it("scatter — Size Range only with a size field", () => {
    expect(shown({ chartType: "scatter" }).has("sizeRange")).toBe(false);
    expect(
      shown({ chartType: "scatter", sizeField: "size" }).has("sizeRange"),
    ).toBe(true);
  });
  it("a solid pie draws the same with or without Center Label · Show Total", () => {
    const base = {
      ...baseProps("pie"),
      arcWidth: "full",
    } as unknown as Record<string, unknown>;
    const plain = sceneOf(base as unknown as ChartProps);
    expect(
      sceneOf({ ...base, centerLabel: "Center" } as unknown as ChartProps),
    ).toBe(plain);
    expect(sceneOf({ ...base, showTotal: true } as unknown as ChartProps)).toBe(
      plain,
    );
  });
});

// 2단계 D2b — 「Label Rotation」 은 범주 X 축만 읽는다. 시간축 (line · area `dimensionScale: time`) · 가로 방향은
//   그림이 바뀌지 않으므로 칸도 숨는다 (위 오라클의 표본은 시간축을 고르지 않아 따로 잰다).
describe("Label Rotation — 범주 X 축에서만 보인다", () => {
  const contract = () => acceptsContracts().tickRotation;
  it("세로 범주 축 = 보임 · 시간축 · 가로 방향 = 숨음", () => {
    const base = { chartType: "line", showAxis: true };
    expect(evaluateVisibility(contract().visibleWhen as never, base)).toBe(
      true,
    );
    expect(
      evaluateVisibility(contract().visibleWhen as never, {
        ...base,
        dimensionScale: "category",
      }),
    ).toBe(true);
    expect(
      evaluateVisibility(contract().visibleWhen as never, {
        ...base,
        dimensionScale: "time",
      }),
    ).toBe(false);
    expect(
      evaluateVisibility(contract().visibleWhen as never, {
        ...base,
        orientation: "horizontal",
      }),
    ).toBe(false);
  });
});
