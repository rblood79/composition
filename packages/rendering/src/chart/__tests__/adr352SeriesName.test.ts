import { describe, expect, it } from "vitest";
import { buildSeriesGrid, seriesLabel } from "../series";
import { CHART_DEFAULT_PROPS } from "../authoring";
import { seriesHighlight } from "../highlightGrid";

// ADR-352 — 계열 칸이 없는 차트의 툴팁 · 범례 이름은 값 열 이름이다 (「series」 가 아니다).
describe("계열 칸이 없는 시리즈의 이름", () => {
  const names = (rows: Record<string, unknown>[], color?: string) =>
    buildSeriesGrid(
      rows,
      { ...CHART_DEFAULT_PROPS, dimension: "day", metric: "price", color },
      5,
    ).series.map((s) => seriesLabel(s));

  it("계열 칸이 없으면 값 열 이름", () => {
    expect(names([{ day: "Mon", price: 1 }])).toEqual(["price"]);
    expect(names([{ day: "Mon", price: 1 }], "")).toEqual(["price"]);
  });

  it("계열 값이 있으면 그 값, 빈 칸의 묶음은 값 열 이름이 아니다", () => {
    expect(
      names(
        [
          { day: "Mon", price: 1, side: "A" },
          { day: "Mon", price: 2, side: "" },
        ],
        "side",
      ),
    ).toEqual(["A", "series"]);
  });

  it("옛 이름으로 적은 강조는 하나뿐인 시리즈를 흐리게 하지 않는다", () => {
    const grid = buildSeriesGrid(
      [{ day: "Mon", price: 1 }],
      { ...CHART_DEFAULT_PROPS, dimension: "day", metric: "price" },
      5,
    );
    expect([...seriesHighlight(["series"], grid, "none")]).toEqual([0]);
    expect([...seriesHighlight(undefined, grid, "none")]).toEqual([]);
    expect([...seriesHighlight(["none"], grid, "none")]).toEqual([]);
  });
});
