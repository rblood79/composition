/**
 * ADR-328 G0 — 레이어 묶음 표 (breakdown §4) 를 54 종류로 고정한다. 종류를 더하면 `CHART_LAYER_BASES` 의 `satisfies` 가
 * 컴파일에서, 이 표가 테스트에서 고치게 한다. 기대 값은 breakdown §4 의 손 표다 (코드에서 읽지 않는다).
 *
 * 직교 family 후보의 축 구조 (Phase 0 대조 — 코드 판독):
 * - lollipop: `bandLayout` (범주) × `linearScale(model.domain)` (값) — 세로 · 가로 (`families/category/bars.ts`).
 * - waterfall: `bandLayout` × `linearScale(model.domain)` — 값은 누적 합 (`bars.ts`).
 * - pareto: `bandLayout` × `linearScale([0, 100])` — 값 축이 비중 % 다 (원본 값의 축이 없다) → Phase 4 판정: 받지 않는다.
 * - box: `bandLayout` × `linearScale(model.domain)` — 범주마다 표본 여럿 (`distribution/spread.ts`).
 * - candlestick: 등간격 칸 (`step`) × `linearScale(dom)` — 봉을 합치면 범주가 구간이 된다 (`matrix/price.ts`).
 * - dumbbell: 행 (범주) × 가로 값 축 (`kpi.ts`) — 두 값 + 연결선이 고정 조합 → Phase 4 판정: 받지 않는다.
 */
import { describe, expect, it } from "vitest";
import {
  CHART_LAYER_BASES,
  CHART_LAYER_GROUP_OF,
  CHART_LAYER_TYPES,
  chartLayerBase,
  type ChartLayerBase,
} from "../layerGroups";
import { CHART_LAYER_OPEN_BASES } from "../layerModel";
import { CHART_TYPES } from "../types";

type Row = ChartLayerBase;
const rowOf = (type: string): Row =>
  (CHART_LAYER_BASES as Record<string, Row>)[type]!;

/** breakdown §4 — 묶음 · 받는 레이어 · 여는 Phase. */
const BASES: Record<string, [string, string, number]> = {
  bar: ["cartesian", "bar line area scatter", 2],
  line: ["cartesian", "bar line area scatter", 2],
  area: ["cartesian", "bar line area scatter", 2],
  scatter: ["cartesian", "line area scatter", 2],
  radialColumn: ["polar", "radialColumn radialArea radialScatter", 1],
  radialArea: ["polar", "radialColumn radialArea radialScatter", 1],
  radialScatter: ["polar", "radialColumn radialArea radialScatter", 1],
  lollipop: ["cartesian", "line scatter", 4],
  waterfall: ["cartesian", "line scatter", 4],
  candlestick: ["cartesian", "line scatter", 4],
  box: ["cartesian", "line scatter", 4],
  radar: ["polar", "radialArea radialScatter", 4],
};

/** breakdown §4 — 받지 않는 종류와 이유. */
const EXCLUDED: Record<string, string> = {
  noValueAxis:
    "pie segmented waffle funnel barList treemap sunburst sankey chord bubble venn wordCloud",
  derivedCategories: "histogram",
  relativeValueAxis: "stream bump slope pareto",
  valueSizedBands: "marimekko skyline",
  distribution: "beeswarm ridgeline ecdf hexbin density2d",
  otherAxes: "heatmap calendar parallel vectorField",
  noAxes: "gauge meter sparkline sonar nodeTree nodeLink",
  fixedCombination: "bullet dumbbell",
  invertedPolar: "radial",
  geo: "map choropleth bubbleMap routeMap globe",
};

/** 지금 레이어를 받는 base (Phase 마다 연다 — 이 줄을 같이 고친다). */
const OPEN: readonly string[] = [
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
];

describe("ADR-328 G0 — 묶음 표 (54 종류)", () => {
  it("표의 종류 = 제공 종류 54 (빠짐 · 남음 없음)", () => {
    expect(CHART_TYPES).toHaveLength(54);
    expect(Object.keys(CHART_LAYER_BASES).sort()).toEqual(
      [...CHART_TYPES].sort(),
    );
    const listed = [
      ...Object.keys(BASES),
      ...Object.values(EXCLUDED).flatMap((list) => list.split(" ")),
    ];
    expect(listed.sort()).toEqual([...CHART_TYPES].sort());
  });

  it("base 12 — 묶음 · 받는 레이어 · 여는 Phase", () => {
    for (const [type, [group, layers, phase]] of Object.entries(BASES)) {
      const row = rowOf(type);
      if ("excluded" in row) throw new Error(`${type} is excluded`);
      expect([type, row.group, row.layers.join(" "), row.phase]).toEqual([
        type,
        group,
        layers,
        phase,
      ]);
    }
  });

  it("받지 않는 32 — 이유", () => {
    for (const [reason, list] of Object.entries(EXCLUDED))
      for (const type of list.split(" "))
        expect([type, rowOf(type)]).toEqual([type, { excluded: reason }]);
  });

  it("레이어는 base 와 같은 묶음의 종류만 (섞지 않는다 — Decision 2)", () => {
    expect([...CHART_LAYER_TYPES].sort()).toEqual(
      Object.keys(CHART_LAYER_GROUP_OF).sort(),
    );
    for (const type of Object.keys(BASES)) {
      const row = rowOf(type);
      if ("excluded" in row) continue;
      for (const layer of row.layers)
        expect([type, layer, CHART_LAYER_GROUP_OF[layer]]).toEqual([
          type,
          layer,
          row.group,
        ]);
    }
    // 연속 x (산점) base 는 칸이 없어 bar 레이어를 받지 않는다.
    const scatter = rowOf("scatter");
    expect("layers" in scatter && scatter.layers.includes("bar")).toBe(false);
  });

  it("열린 base 만 레이어를 받는다 (`chartLayerBase`)", () => {
    const open = CHART_TYPES.filter((type) => chartLayerBase(type) !== null);
    expect([...open].sort()).toEqual([...OPEN].sort());
    expect(chartLayerBase("nope")).toBeNull();
    expect(chartLayerBase(undefined)).toBeNull();
  });

  it("scene 의 「지금 레이어를 받는 종류」 이름표 (`CHART_LAYER_OPEN_BASES` — 첫 화면 번들) 가 표의 열린 행과 같다", () => {
    expect([...CHART_LAYER_OPEN_BASES].sort()).toEqual([...OPEN].sort());
  });
});
