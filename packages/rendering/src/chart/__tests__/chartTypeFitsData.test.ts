import { describe, expect, it } from "vitest";
import { CHART_TYPE_DESCRIPTORS } from "../authoring";
import { chartTypeFitsData } from "../roles";
import type { ChartProps, ChartRow } from "../types";

const ROWS: ChartRow[] = [
  { category: "Mon", value: 12, series: "A" },
  { category: "Tue", value: 30, series: "A" },
  { category: "Mon", value: 20, series: "B" },
  { category: "Tue", value: 8, series: "B" },
];
const fitting = (props: Partial<ChartProps>, rows: ChartRow[] = ROWS) =>
  CHART_TYPE_DESCRIPTORS.map((d) => d.chartType).filter((type) =>
    chartTypeFitsData({ chartType: "bar", ...props } as ChartProps, rows, type),
  );

describe("지금 데이터로 바꿀 수 있는 차트 종류", () => {
  it("범주 · 값 · 계열 — 범주 × 값 종류만", () => {
    const types = fitting({});
    expect(types).toEqual(
      expect.arrayContaining([
        "bar",
        "line",
        "area",
        "pie",
        "radar",
        "lollipop",
        "funnel",
        "barList",
        "treemap",
        "marimekko",
      ]),
    );
    for (const type of [
      "scatter",
      "map",
      "histogram",
      "box",
      "sankey",
      "chord",
      "heatmap",
      "calendar",
      "candlestick",
      "parallel",
      "dumbbell",
    ])
      expect(types).not.toContain(type);
  });

  it("계열이 없으면 계열이 필요한 종류는 빠진다", () => {
    const rows = ROWS.map(({ series: _series, ...row }) => row) as ChartRow[];
    expect(fitting({}, rows)).not.toContain("marimekko");
    expect(fitting({}, rows)).toContain("pie");
  });

  it("값 열 여러 개 (columns) — 그 형태를 받는 종류만", () => {
    const rows: ChartRow[] = [{ category: "Mon", a: 1, b: 2 }];
    const types = fitting(
      { dataMode: "columns", valueFields: ["a", "b"] },
      rows,
    );
    expect(types).toContain("line");
    expect(types).not.toContain("pie");
  });

  it("출발 · 도착 데이터면 생키 · 코드", () => {
    const rows: ChartRow[] = [{ source: "a", target: "b", value: 1 }];
    expect(fitting({ chartType: "sankey" }, rows)).toEqual(
      expect.arrayContaining(["sankey", "chord"]),
    );
  });
});
