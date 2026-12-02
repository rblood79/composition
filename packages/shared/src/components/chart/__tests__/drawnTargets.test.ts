/**
 * ADR-327 Phase 2 — a zoomed Chart draws from some of its rows: a target's row numbers point into
 * the drawn rows and are turned to numbers in the rows given (`!item` reads those).
 */
import { describe, expect, it } from "vitest";
import type { ChartRow, ChartTarget } from "@composition/rendering";
import { chartDrawnTargets, rememberChartTargets } from "../drawnTargets";

const target = (rows: number[]): ChartTarget =>
  ({ id: "band-0", x: 0, y: 0, rows, title: "", entries: [] }) as ChartTarget;

describe("rememberChartTargets", () => {
  const rows: ChartRow[] = [{ c: "a" }, { c: "b" }, { c: "c" }, { c: "d" }];

  it("rows drawn as given — target rows kept", () => {
    rememberChartTargets(rows, [target([1, 3])]);
    expect(chartDrawnTargets(rows)?.[0]?.rows).toEqual([1, 3]);
  });

  it("zoomed — drawn rows [c, d] → row numbers in the rows given (2, 3)", () => {
    const drawnFrom = rows.slice(2);
    rememberChartTargets(rows, [target([0]), target([1])], drawnFrom);
    expect(chartDrawnTargets(rows)?.map((t) => t.rows)).toEqual([[2], [3]]);
  });

  it("undefined targets forget the rows", () => {
    rememberChartTargets(rows, undefined);
    expect(chartDrawnTargets(rows)).toBeUndefined();
  });
});
