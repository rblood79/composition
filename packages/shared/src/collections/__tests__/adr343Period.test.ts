import { describe, expect, it } from "vitest";
import type {
  CollectionPeriod,
  ViewCondition,
} from "../../catalog/document/types";
import { runViewQueries } from "../view/evaluate";

/**
 * ADR-343 Phase 3 — a period read as one half-open span; `validAt` · `overlaps` are one overlap
 * judgment. The expected values are the breakdown §3.1's boundary tables, written by hand.
 */
const SCHEMA = [
  { id: "f-s", key: "start", type: "string" },
  { id: "f-e", key: "end", type: "string" },
];
const PERIOD = (extra: Partial<CollectionPeriod> = {}): CollectionPeriod => ({
  id: "p",
  start: "f-s",
  end: "f-e",
  ...extra,
});
const run = (
  rows: Record<string, unknown>[],
  condition: Partial<ViewCondition>,
  options: {
    period?: Partial<CollectionPeriod>;
    timeZone?: string;
    now?: number;
  } = {},
) => {
  const result = runViewQueries(rows, {
    queries: [
      {
        where: {
          id: "w",
          op: "and",
          items: [
            { id: "c", fields: [], period: "p", op: "validAt", ...condition },
          ],
        },
      },
    ],
    schema: SCHEMA,
    resolve: (value) => ({ value }),
    periods: [PERIOD(options.period)],
    timeZone: options.timeZone ?? "UTC",
    ...(options.now !== undefined ? { now: options.now } : {}),
  });
  return {
    rows: result.rows as Record<string, unknown>[],
    broken: result.broken,
  };
};
const ONE = (start: unknown, end: unknown) => [{ start, end }];

describe("validAt — the boundary table", () => {
  it("a row ending on 12/12 (end included) is valid at 12/12 noon, not at 12/13 00:00", () => {
    const row = ONE("2026-12-01", "2026-12-12");
    const included = { period: { endIncluded: true as const } };
    expect(
      run(row, { value: "2026-12-12T12:00:00Z" }, included).rows,
    ).toHaveLength(1);
    expect(
      run(row, { value: "2026-12-13T00:00:00Z" }, included).rows,
    ).toHaveLength(0);
  });
  it("without `endIncluded` the end day is not valid", () => {
    expect(
      run(ONE("2026-12-01", "2026-12-12"), { value: "2026-12-12T00:00:00Z" })
        .rows,
    ).toHaveLength(0);
  });
  it("a row starting 12/12 09:00 with no end is valid for the date 12/12 (any moment of the day)", () => {
    expect(
      run(ONE("2026-12-12T09:00:00Z", ""), { value: "2026-12-12" }).rows,
    ).toHaveLength(1);
  });
  it("no start and no end is valid at any time", () => {
    expect(run(ONE("", null), { value: "2030-01-01" }).rows).toHaveLength(1);
  });
  it("start = end (and end < start) is never valid", () => {
    expect(
      run(ONE("2026-12-12", "2026-12-12"), { value: "2026-12-12" }).rows,
    ).toHaveLength(0);
    expect(
      run(ONE("2026-12-13", "2026-12-12"), { value: "2026-12-12" }).rows,
    ).toHaveLength(0);
  });
  it("the same row is valid in Seoul and not in UTC (12/11 16:00–17:00Z is 12/12 01:00–02:00 in Seoul)", () => {
    const row = ONE("2026-12-11T16:00:00Z", "2026-12-11T17:00:00Z");
    expect(
      run(row, { value: "2026-12-12" }, { timeZone: "Asia/Seoul" }).rows,
    ).toHaveLength(1);
    expect(
      run(row, { value: "2026-12-12" }, { timeZone: "UTC" }).rows,
    ).toHaveLength(0);
  });
  it("no value reads the session clock: the same rows, noon 11:59 → 12:01 — valid 1 → 0", () => {
    const rows = ONE("2026-12-12T09:00:00Z", "2026-12-12T12:00:00Z");
    const at = (hh: number, mm: number) => Date.UTC(2026, 11, 12, hh, mm);
    expect(
      run(rows, { value: undefined }, { now: at(11, 59) }).rows,
    ).toHaveLength(1);
    expect(
      run(rows, { value: undefined }, { now: at(12, 1) }).rows,
    ).toHaveLength(0);
  });
  it("a period or field that does not exist is broken, not empty", () => {
    const result = run(ONE("2026-12-01", ""), {
      period: "missing",
      value: "2026-12-12",
    });
    expect(result.broken).toEqual(["c"]);
    expect(result.rows).toHaveLength(1);
  });
});

describe("overlaps — [from, to)", () => {
  it("a row ending 12/12 (end included) overlaps [12/12, 12/13); an open end is open", () => {
    const row = ONE("2026-12-01", "2026-12-12");
    const included = { period: { endIncluded: true as const } };
    expect(
      run(
        row,
        { op: "overlaps", value: ["2026-12-12", "2026-12-13"] },
        included,
      ).rows,
    ).toHaveLength(1);
    expect(
      run(row, { op: "overlaps", value: ["2026-12-12", "2026-12-13"] }).rows,
    ).toHaveLength(0);
    expect(
      run(row, { op: "overlaps", value: ["2026-11-01", ""] }).rows,
    ).toHaveLength(1);
    expect(
      run(row, { op: "overlaps", value: ["", "2026-11-30"] }).rows,
    ).toHaveLength(0);
  });
  it("both ends empty asks nothing (the condition is skipped)", () => {
    expect(
      run(ONE("2026-12-01", "2026-12-02"), { op: "overlaps", value: ["", ""] })
        .rows,
    ).toHaveLength(1);
  });
});
