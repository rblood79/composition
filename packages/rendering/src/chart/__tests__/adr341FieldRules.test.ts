/**
 * ADR-341 Phase 4 · 사용자 결정 12 — what the data fields say of folding: the grid cell (value field ×
 * category × series) that folds two rows or more is refused when its field blocks aggregates or its
 * unit is mixed · unknown; a cell with one row, or rows in other cells, is drawn as it was.
 */
import { describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  resolveChartModel,
} from "../index";
import type { ChartProps, ChartRow } from "../index";

const SIZE = { width: 500, height: 300 };
const props = (overrides: Partial<ChartProps> = {}): ChartProps => ({
  ...CHART_DEFAULT_PROPS,
  chartType: "bar",
  dimension: "x",
  metric: "m",
  color: "s",
  ...overrides,
});
const rule = (r: object) => [JSON.stringify(r)];
const codes = (rows: ChartRow[], p: ChartProps) =>
  resolveChartModel(rows, p, {
    size: SIZE,
    metrics: CHART_DEFAULT_METRICS,
  }).diagnostics.map((d) => d.code);

describe("ADR-341 Phase 4 — blocked measure (집계 금지 · 코드형)", () => {
  const blocked = props({ dataFieldRules: rule({ key: "m", blocked: true }) });
  it("two rows in one cell: refused (not drawn)", () => {
    const rows = [
      { x: "A", s: "X", m: 10 },
      { x: "A", s: "X", m: 20 },
    ];
    expect(codes(rows, blocked)).toEqual(["measure.aggregate.forbidden"]);
    const scene = computeChartScene(blocked, rows, SIZE);
    // (only the settings text — no bar)
    expect(scene.marks.every((mark) => mark.kind === "text")).toBe(true);
  });
  it("one row per cell (other series): drawn", () => {
    const rows = [
      { x: "A", s: "X", m: 10 },
      { x: "A", s: "Y", m: 20 },
    ];
    expect(codes(rows, blocked)).toEqual([]);
    expect(computeChartScene(blocked, rows, SIZE).marks.length).toBeGreaterThan(
      0,
    );
  });
  it("without declared rules: the sum as before (HC6)", () => {
    const rows = [
      { x: "A", s: "X", m: 10 },
      { x: "A", s: "X", m: 20 },
    ];
    expect(codes(rows, props())).toEqual([]);
  });
});

describe("ADR-341 Phase 4 — unit pair (단위 섞임 · 확인 불가)", () => {
  const paired = props({ dataFieldRules: rule({ key: "m", unitKey: "u" }) });
  const cell = (u: unknown, v = 1) => ({ x: "A", s: "X", m: v, u });
  it("one unit in the cell: drawn", () =>
    expect(codes([cell("kg"), cell("kg", 2)], paired)).toEqual([]));
  it("two units: mixed", () =>
    expect(codes([cell("kg"), cell("EA", 2)], paired)).toEqual([
      "measure.unit.mixed",
    ]));
  it("an empty unit with one: unknown", () =>
    expect(codes([cell("kg"), cell(null, 2)], paired)).toEqual([
      "measure.unit.unknown",
    ]));
  it("a single row never folds: drawn whatever its unit", () =>
    expect(codes([cell(null)], paired)).toEqual([]));
});

describe("ADR-341 Phase 4 — the field default aggregate and the budget", () => {
  const many = (n: number): ChartRow[] =>
    Array.from({ length: n }, (_, i) => ({
      x: new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10),
      m: i,
    }));
  it("median is a budget aggregate", () => {
    const model = resolveChartModel(
      [
        { x: "A", m: 1 },
        { x: "B", m: 9 },
        { x: "C", m: 5 },
      ],
      props({ color: undefined, budgetAggregate: "median" }),
      { size: SIZE, metrics: CHART_DEFAULT_METRICS },
    );
    expect(model.presentation.ok).toBe(true);
  });
  it("an unsupported default is refused only when categories really fold", () => {
    const p = props({
      color: undefined,
      dataFieldRules: rule({ key: "m", budget: true }),
    });
    // (few categories: no fold — drawn as it was)
    expect(
      codes(
        [
          { x: "A", m: 1 },
          { x: "B", m: 2 },
        ],
        p,
      ),
    ).toEqual([]);
    // (many categories: the budget aggregates — refused, the Chart's Aggregate must be named)
    const folded = codes(many(600), p);
    expect(folded).toContain("measure.aggregate.unsupported");
    // (a Chart that names its Aggregate overrides the default)
    expect(codes(many(600), { ...p, budgetAggregate: "max" })).not.toContain(
      "measure.aggregate.unsupported",
    );
  });
});

describe("ADR-341 Phase 4 — the budget fold and the layers (판독 수리)", () => {
  const many = (n: number): ChartRow[] =>
    Array.from({ length: n }, (_, i) => ({
      x: new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10),
      m: i,
    }));
  const paired = props({
    color: undefined,
    budgetOverflow: "aggregate",
    dataFieldRules: rule({ key: "m", unitKey: "u" }),
  });
  it.each([
    ["EA", "measure.unit.mixed"],
    [null, "measure.unit.unknown"],
  ])("refuses a kg bucket containing %s and draws no bars", (unit, code) => {
    const rows = many(600).map((row, i) => ({
      ...row,
      u: i % 2 ? "kg" : unit,
    }));
    expect(codes(rows, paired)).toContain(code);
    expect(
      computeChartScene(paired, rows, SIZE).marks.some(
        (mark) => mark.kind === "rect",
      ),
    ).toBe(false);
  });
  it("checks each series independently in the merged bucket", () => {
    const rows = many(600).map((row, i) => ({
      ...row,
      s: i % 2 ? "a" : "b",
      u: i % 2 ? "kg" : "EA",
    }));
    const model = resolveChartModel(
      rows,
      { ...paired, color: "s" },
      { size: SIZE, metrics: CHART_DEFAULT_METRICS },
    );
    expect(model.budget.applied).toBe("aggregate");
    expect(model.presentation.ok).toBe(true);
  });
  it("checks mixed units in the synthetic others category", () => {
    const rows = many(600).map((row, i) => ({
      ...row,
      u: i % 2 ? "kg" : "EA",
    }));
    expect(
      codes(rows, { ...paired, chartType: "pie", budgetOverflow: "others" }),
    ).toContain("measure.unit.mixed");
  });
  it("checks layers in a widened window only where its categories fold", () => {
    const rows = many(600).map((row, i) => ({
      ...row,
      n: 1,
      u: i < 200 || i % 2 ? "kg" : "EA",
    }));
    const windowModel = (start: number, end: number) =>
      resolveChartModel(
        rows,
        {
          ...paired,
          budgetOverflow: "window",
          layers: [{ id: "l", type: "line", value: "n" }],
          dataFieldRules: rule({ key: "n", unitKey: "u" }),
        },
        {
          size: SIZE,
          metrics: CHART_DEFAULT_METRICS,
          windowStart: start,
          windowEnd: end,
        },
      );
    expect(windowModel(10, 130).budget.windowReduced).toBe("aggregate");
    expect(windowModel(300, 420).diagnostics.map((d) => d.code)).toContain(
      "measure.unit.mixed",
    );
  });
  it("a blocked measure is refused when the budget folds categories, whatever the Chart names", () => {
    const p = props({
      color: undefined,
      dataFieldRules: rule({ key: "m", blocked: true }),
    });
    expect(codes(many(5), p)).toEqual([]);
    expect(codes(many(600), p)).toContain("measure.aggregate.forbidden");
    expect(codes(many(600), { ...p, budgetAggregate: "max" })).toContain(
      "measure.aggregate.forbidden",
    );
  });
  it("a layer's value field folds the rows of a category: refused when blocked or mixed", () => {
    const layered = (r: object) =>
      props({
        color: undefined,
        layers: [{ id: "l1", type: "line", value: "n" }],
        dataFieldRules: rule(r),
      });
    const rows = [
      { x: "A", m: 1, n: 5, u: "kg" },
      { x: "A", m: 2, n: 6, u: "EA" },
    ];
    expect(codes(rows, layered({ key: "n", blocked: true }))).toContain(
      "measure.aggregate.forbidden",
    );
    expect(codes(rows, layered({ key: "n", unitKey: "u" }))).toContain(
      "measure.unit.mixed",
    );
    expect(
      codes(
        [
          { x: "A", m: 1, n: 5, u: "kg" },
          { x: "B", m: 2, n: 6, u: "EA" },
        ],
        layered({ key: "n", unitKey: "u" }),
      ),
    ).toEqual([]);
  });
});
