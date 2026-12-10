/**
 * 범주색 Chart (pie · 시리즈 하나인 radial · `colorBy: "category"` 막대) 의 범주별 색 — `seriesConfig` 의
 * `["category", 범주 값]` 항목 (`chartCategoryIdentity` — 범례 숨김과 같은 identity).
 *
 * 불변식:
 * 1. 지정한 범주만 그 팔레트 색 — 마크 · 범례가 같은 번호. 나머지 범주는 지정 전 색 그대로.
 * 2. 색은 자리가 아니라 범주 이름을 따른다 — 정렬 · 숨김 · 창 · 「기타」 묶음을 지나도 같은 색.
 * 3. 두 범주에 같은 색을 줄 수 있고, 다른 범주를 숨겨도 그대로다.
 * 4. neutral (강조 밖 · 「기타」) 이 지정 색보다 앞선다.
 * 5. 시리즈 색 Chart 는 범주 항목을 읽지 않는다 — 설정 오류도 아니다 (종류를 바꿔도 남는 휴면 설정).
 */
import { describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { CHART_OTHERS_COLOR_INDEX, categoryColorIndex } from "../budget";
import { resolveChartModel } from "../model";
import { chartCategoryIdentity as cat } from "../presentation";
import { chartCategoryColorItems } from "../categoryColors";
import type { ChartProps, ChartRow } from "../types";

const SIZE = { width: 400, height: 300 };
const P = (patch: Partial<ChartProps>): ChartProps =>
  ({
    ...CHART_DEFAULT_PROPS,
    color: undefined,
    showLegend: true,
    isAnimationActive: false,
    ...patch,
  }) as ChartProps;
const ROWS: ChartRow[] = [
  { category: "A", value: 3 },
  { category: "B", value: 9 },
  { category: "C", value: 6 },
  { category: "D", value: 1 },
];
const set = (...pairs: [string, number][]) =>
  pairs.map(([name, n]) => ({
    key: cat(name),
    colorToken: `--chart-series-${n}`,
  }));
const TYPES: [string, Partial<ChartProps>][] = [
  ["pie", { chartType: "pie" }],
  ["radial", { chartType: "radial" }],
  ["bar", { chartType: "bar", colorBy: "category" }],
];
const model = (
  props: ChartProps,
  rows: readonly ChartRow[] = ROWS,
  view: Record<string, unknown> = {},
) =>
  resolveChartModel(rows, props, {
    size: SIZE,
    metrics: CHART_DEFAULT_METRICS,
    ...view,
  });
const drawn = (m: ReturnType<typeof model>) =>
  Object.fromEntries(
    m.visible.categories.map((name, ci) => [
      name,
      categoryColorIndex(ci, CHART_DEFAULT_METRICS.seriesCount, m.visible),
    ]),
  );
const legend = (m: ReturnType<typeof model>) =>
  Object.fromEntries(
    m.layout.legendEntries.map((entry) => [entry.label, entry.colorIndex]),
  );

describe.each(TYPES)("category colors — %s", (_name, type) => {
  it("1 · the set category takes its palette color in marks and legend, the rest keep theirs", () => {
    const props = P({ ...type, seriesConfig: set(["B", 6]) });
    const m = model(props);
    expect(m.presentation.ok).toBe(true);
    expect(drawn(m)).toEqual({ A: 0, B: 5, C: 2, D: 3 });
    expect(legend(m)).toEqual({ A: 0, B: 5, C: 2, D: 3 });
    const scene = computeChartScene(props, ROWS, SIZE, CHART_DEFAULT_METRICS);
    expect(JSON.stringify(scene.marks)).toMatch(/"(seriesIndex|fillSeries)":5/);
  });

  it("3 · two categories share a color and keep it when another is hidden", () => {
    const m = model(
      P({
        ...type,
        seriesConfig: set(["B", 6], ["D", 6]),
        defaultHiddenSeries: [cat("A")],
      }),
    );
    expect(drawn(m)).toEqual({ B: 5, C: 2, D: 5 });
    expect(legend(m)).toMatchObject({ B: 5, C: 2, D: 5 });
  });

  it("4 · a category out of the highlight stays neutral", () => {
    const m = model(
      P({ ...type, seriesConfig: set(["B", 6]), highlight: ["A"] } as never),
    );
    expect(drawn(m).B).toBe(CHART_OTHERS_COLOR_INDEX);
  });

  it("an unset config leaves the scene as it is", () => {
    const run = (props: ChartProps) =>
      computeChartScene(props, ROWS, SIZE, CHART_DEFAULT_METRICS);
    expect(run(P({ ...type, seriesConfig: [] }))).toEqual(run(P(type)));
  });
});

describe("category colors — follow the name", () => {
  it.each(["pie", "bar"] as const)("2 · sorted %s", (chartType) => {
    const m = model(
      P({
        chartType,
        colorBy: "category",
        sort: "descending",
        seriesConfig: set(["B", 6]),
      }),
    );
    expect(m.visible.categories).toEqual(["B", "C", "A", "D"]);
    expect(drawn(m)).toEqual({ B: 5, C: 1, A: 2, D: 3 });
  });

  const many: ChartRow[] = Array.from({ length: 200 }, (_, i) => ({
    category: `C${i}`,
    value: 200 - i,
  }));
  it("2 · a windowed bar — the category keeps its color wherever the window starts", () => {
    const props = P({
      chartType: "bar",
      colorBy: "category",
      budgetOverflow: "window",
      seriesConfig: set(["C12", 6]),
    });
    for (const windowStart of [5, 9, 12]) {
      const m = model(props, many, { windowStart });
      expect(m.visible.categories.length).toBeLessThan(200);
      expect(drawn(m).C12, `start ${windowStart}`).toBe(5);
    }
  });

  it("2 · 4 · a pie's others stay neutral, a kept slice has its color", () => {
    const m = model(
      P({
        chartType: "pie",
        budgetOverflow: "others",
        seriesConfig: set(["C1", 6]),
      }),
      many,
    );
    const { othersIndex } = m.transformed;
    expect(othersIndex).toBeDefined();
    expect(drawn(m).C1).toBe(5);
    expect(legend(m).C1).toBe(5);
    expect(categoryColorIndex(othersIndex!, 8, m.transformed)).toBe(
      CHART_OTHERS_COLOR_INDEX,
    );
  });

  it("5 · a chart colored by series ignores category entries — no error, same scene", () => {
    const run = (props: ChartProps) =>
      computeChartScene(props, ROWS, SIZE, CHART_DEFAULT_METRICS);
    const plain = P({ chartType: "bar" });
    const withEntries = P({ chartType: "bar", seriesConfig: set(["B", 6]) });
    expect(model(withEntries).presentation.ok).toBe(true);
    expect(run(withEntries).marks).toEqual(run(plain).marks);
  });
});

describe("chartCategoryColorItems — the panel's list", () => {
  it("lists the drawn order with each default color, only for charts colored by category", () => {
    expect(
      chartCategoryColorItems(
        P({ chartType: "pie", sort: "descending" }),
        ROWS,
        8,
      )?.map((item) => [item.id, item.label, item.seriesIndex]),
    ).toEqual([
      [cat("B"), "B", 0],
      [cat("C"), "C", 1],
      [cat("A"), "A", 2],
      [cat("D"), "D", 3],
    ]);
    expect(
      chartCategoryColorItems(P({ chartType: "bar" }), ROWS, 8),
    ).toBeNull();
    const two = ROWS.map((row, i) => ({ ...row, s: i % 2 ? "x" : "y" }));
    expect(
      chartCategoryColorItems(P({ chartType: "radial", color: "s" }), two, 8),
    ).toBeNull();
  });
});
