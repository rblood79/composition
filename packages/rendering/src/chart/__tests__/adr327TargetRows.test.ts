/**
 * ADR-327 Phase 2 — 기존 7 종류의 대상이 담는 원본 행 (`ChartTarget.rows` ← 격자의 `rowsAt`). Phase 1 의 `!item` 이
 * 이 행을 읽는다 (`rememberChartTargets`). 격자를 바꾸는 모든 단계 (창 · 집계 bucket · 극값 · others · 시간 집계 · 정렬 ·
 * columns) 를 지나도 두 불변식이 선다:
 *
 * 1. 한 행은 대상 하나에만 든다.
 * 2. 범주를 버리지 않는 변환 (집계 · others · 정렬 · columns) 이면 대상의 행을 합치면 값이 있는 모든 행이다. 창 · 극값은
 *    보이는 범주의 행만 — 그 대상의 행은 모두 그 범주 이름의 행이다.
 */
import { describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import type { ChartProps, ChartRow, ChartTarget } from "../types";

const SIZE = { width: 400, height: 240 };
/** 예산이 빨리 넘치게 — 한 칸 · 점 간격 · 조각 각도를 크게 (규모만 바꾼다). */
const TIGHT = {
  ...CHART_DEFAULT_METRICS,
  minSlot: 40,
  minPointGap: 40,
  minArc: 40,
};
const P = (patch: Partial<ChartProps>): ChartProps =>
  ({ ...CHART_DEFAULT_PROPS, showTooltip: true, ...patch }) as ChartProps;

/** 범주 `c00 … c{n-1}` · 시리즈 둘 (`a` · `b`) — 행 순서는 범주 순서와 섞는다 (rowsAt 이 행 번호를 지키는지). */
function longRows(n: number): ChartRow[] {
  const rows: ChartRow[] = [];
  for (let i = 0; i < n; i++) {
    const c = `c${String((i * 7) % n).padStart(2, "0")}`;
    rows.push({ category: c, value: i + 1, series: "a" });
    rows.push({ category: c, value: (i % 5) + 2, series: "b" });
  }
  return rows;
}

function targetsOf(
  props: ChartProps,
  rows: ChartRow[],
  view?: { windowStart?: number; windowEnd?: number },
  metrics = TIGHT,
): ChartTarget[] {
  const scene = computeChartScene(props, rows, SIZE, metrics, view);
  expect(scene.empty).toBeFalsy();
  return [...(scene.targets ?? [])];
}

function expectDisjoint(targets: readonly ChartTarget[]): Set<number> {
  const seen = new Set<number>();
  for (const t of targets)
    for (const r of t.rows) {
      expect(seen.has(r), `row ${r} in two targets`).toBe(false);
      seen.add(r);
    }
  return seen;
}

const all = (rows: readonly ChartRow[]) => rows.map((_, i) => i);
const sorted = (s: Set<number>) => [...s].sort((a, b) => a - b);

describe("ADR-327 Phase 2 — a target's rows are its category's source rows", () => {
  it("plain bar (no budget) — every row in exactly one target, each by its category", () => {
    const rows = longRows(6);
    const targets = targetsOf(
      P({ color: "series" }),
      rows,
      undefined,
      CHART_DEFAULT_METRICS,
    );
    expect(targets).toHaveLength(6);
    expect(sorted(expectDisjoint(targets))).toEqual(all(rows));
    for (const t of targets)
      for (const r of t.rows) expect(rows[r]!.category).toBe(t.key);
  });

  it("sort descending — rows follow their category, not the drawn position", () => {
    const rows = longRows(6);
    const targets = targetsOf(
      P({ color: "series", sort: "descending" }),
      rows,
      undefined,
      CHART_DEFAULT_METRICS,
    );
    expect(sorted(expectDisjoint(targets))).toEqual(all(rows));
    for (const t of targets)
      for (const r of t.rows) expect(rows[r]!.category).toBe(t.key);
  });

  it("aggregate buckets — a bucket holds every row of its categories; nothing is lost", () => {
    const rows = longRows(60);
    const targets = targetsOf(
      P({ color: "series", budgetOverflow: "aggregate" }),
      rows,
    );
    expect(targets.length).toBeLessThan(60);
    expect(sorted(expectDisjoint(targets))).toEqual(all(rows));
  });

  it("others (pie) — the others slice holds every row it sums", () => {
    const rows = longRows(30).filter((r) => r.series === "a");
    const targets = targetsOf(
      P({ chartType: "pie", color: undefined, budgetOverflow: "others" }),
      rows,
    );
    expect(targets.length).toBeLessThan(30);
    expect(sorted(expectDisjoint(targets))).toEqual(all(rows));
  });

  it("window (line) — only the window's categories, each target its own category's rows", () => {
    const rows = longRows(60);
    const props = P({
      chartType: "line",
      color: "series",
      budgetOverflow: "window",
    });
    const targets = targetsOf(props, rows, { windowStart: 10 });
    expect(targets.length).toBeLessThan(60);
    const seen = expectDisjoint(targets);
    expect(seen.size).toBe(targets.length * 2);
    for (const t of targets)
      for (const r of t.rows) expect(rows[r]!.category).toBe(t.key);
    // 창이 10 에서 시작 — 첫 범주는 c10.
    expect(targets[0]!.key).toBe("c10");
  });

  it("extrema (line) — kept categories carry their own rows", () => {
    const rows = longRows(60);
    const targets = targetsOf(
      P({ chartType: "line", color: "series", budgetOverflow: "extrema" }),
      rows,
    );
    expect(targets.length).toBeLessThan(60);
    expectDisjoint(targets);
    for (const t of targets) {
      expect(t.rows.length).toBe(2);
      for (const r of t.rows) expect(rows[r]!.category).toBe(t.key);
    }
  });

  it("time aggregate (line, time axis) — every dated row lands in one bucket", () => {
    const rows: ChartRow[] = [];
    for (let d = 0; d < 120; d++) {
      const day = new Date(Date.UTC(2024, 0, 1 + ((d * 37) % 120)))
        .toISOString()
        .slice(0, 10);
      rows.push({ category: day, value: d + 1 });
    }
    const targets = targetsOf(
      P({
        chartType: "line",
        color: undefined,
        dimensionScale: "time",
        budgetOverflow: "aggregate",
      }),
      rows,
    );
    expect(targets.length).toBeLessThan(120);
    expect(sorted(expectDisjoint(targets))).toEqual(all(rows));
  });

  it("time axis (no budget) — targets in time order hold their own date's row (position sort)", () => {
    const rows: ChartRow[] = [];
    for (let d = 0; d < 10; d++) {
      const day = new Date(Date.UTC(2024, 0, 1 + ((d * 7) % 10)))
        .toISOString()
        .slice(0, 10);
      rows.push({ category: day, value: d + 1 });
    }
    const targets = targetsOf(
      P({ chartType: "line", color: undefined, dimensionScale: "time" }),
      rows,
      undefined,
      CHART_DEFAULT_METRICS,
    );
    expect(sorted(expectDisjoint(targets))).toEqual(all(rows));
    // 대상은 시간 순서 — 각 대상의 행 날짜도 그 순서다 (행 순서는 섞여 있다).
    const dates = targets.map((t) => String(rows[t.rows[0]!]!.category));
    expect(dates).toEqual([...dates].sort());
    expect(new Set(dates).size).toBe(10);
  });

  it("columns (wide rows) — one row per category, both value columns in it", () => {
    const rows: ChartRow[] = ["Mon", "Tue", "Wed", "Thu"].map((day, i) => ({
      day,
      desktop: 10 + i,
      mobile: 20 + i,
    }));
    const targets = targetsOf(
      P({
        chartType: "area",
        dimension: "day",
        dataMode: "columns",
        valueFields: ["desktop", "mobile"],
        color: undefined,
      }),
      rows,
    );
    expect(targets.map((t) => t.rows)).toEqual([[0], [1], [2], [3]]);
  });
});
