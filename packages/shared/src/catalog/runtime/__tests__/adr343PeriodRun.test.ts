import { afterEach, describe, expect, it, vi } from "vitest";
import { catalogBoundRows } from "../dataBinding";
import { viewShiftDay } from "../../../collections/view/comparison";

/**
 * ADR-343 Phase 3 (G3) — a binding view reads one clock, at the grain it needs: the result is the
 * same until the grain turns (a day · the reference instant) and then it is not. Expected rows are
 * written by hand from the small tables below.
 */
const SCHEMA = [
  { id: "m-id", key: "id", type: "string" },
  { id: "m-from", key: "from", type: "string" },
  { id: "m-to", key: "to", type: "string" },
  { id: "m-due", key: "due", type: "date" },
];
const rowsOf = (rows: Record<string, unknown>[]) => rows;
const sourceOf = (rows: Record<string, unknown>[]) => [
  {
    id: "mounts",
    name: "Mounts",
    schema: SCHEMA as never,
    mockData: rows as never,
    useMockData: true,
    periods: [{ id: "mount", start: "m-from", end: "m-to" }],
  },
];
const binding = (items: unknown[], now?: number, op: "and" | "or" = "and") => ({
  collectionId: "data:collection:mounts" as const,
  fieldMap: {},
  query: {
    queries: [{ where: { id: "w", op, items } }],
    values: {},
    names: [],
    ...(now !== undefined ? { now } : {}),
  },
});
const ids = (ref: unknown, sources: ReturnType<typeof sourceOf>) =>
  catalogBoundRows(ref as never, sources as never)!.map((row) => row.values.id);
const validNow = {
  id: "c",
  fields: [],
  period: "mount",
  op: "validAt",
};
const at = (day: number, hh: number, mm: number) =>
  Date.UTC(2026, 11, day, hh, mm);

describe("the reference instant — 같은 날 만료", () => {
  // The same source array both reads (the memo is keyed by the rows array).
  const sources = sourceOf(
    rowsOf([
      { id: "a", from: "2026-12-12T09:00:00Z", to: "2026-12-12T12:00:00Z" },
      { id: "b", from: "2026-12-01", to: "" },
    ]),
  );
  it("a value-less validAt at 11:59 holds both rows, at 12:01 only the open one", () => {
    expect(ids(binding([validNow], at(12, 11, 59)), sources)).toEqual([
      "a",
      "b",
    ]);
    expect(ids(binding([validNow], at(12, 12, 1)), sources)).toEqual(["b"]);
  });
  it("the same instant is the same answer (the memo holds it)", () => {
    const first = catalogBoundRows(
      binding([validNow], at(12, 11, 59)) as never,
      sources as never,
    );
    const again = catalogBoundRows(
      binding([validNow], at(12, 11, 59)) as never,
      sources as never,
    );
    expect(again!.map((row) => row.values.id)).toEqual(
      first!.map((row) => row.values.id),
    );
  });
});

describe("overlaps — empty windows", () => {
  const sources = sourceOf([{ id: "open", from: "2000-01-01", to: "" }]);
  const matches = (from: string, to: string) =>
    ids(binding([{ ...validNow, op: "overlaps", value: [from, to] }]), sources);
  it("matches no rows at equal ends", () => {
    expect(matches("2001-01-01", "2001-01-01")).toEqual([]);
  });
  it("matches no rows with inverted ends", () => {
    expect(matches("2002-01-01", "2001-01-01")).toEqual([]);
  });
  it("keeps an open-ended range", () => {
    expect(matches("2002-01-01", "")).toEqual(["open"]);
  });
});

describe("the reference day can be a variable (a DatePicker's value)", () => {
  const sources = sourceOf(
    rowsOf([
      { id: "a", from: "2026-01-01", to: "2026-06-30" },
      { id: "b", from: "2026-07-01", to: "" },
    ]),
  );
  const asOf = (value: string) => ({
    collectionId: "data:collection:mounts" as const,
    fieldMap: {},
    query: {
      queries: [
        {
          where: {
            id: "w",
            op: "and" as const,
            items: [{ ...validNow, value: "!var.asof" }],
          },
        },
      ],
      values: { "!var.asof": value },
      names: ["asof"],
    },
  });
  it("the day the variable holds decides — 03-01 holds a, 08-01 holds b; an empty one is 「now」", () => {
    expect(ids(asOf("2026-03-01"), sources)).toEqual(["a"]);
    expect(ids(asOf("2026-08-01"), sources)).toEqual(["b"]);
    // (A cleared picker reads as 「now」 — the open-ended row is valid today.)
    expect(ids(asOf(""), sources)).toEqual(["b"]);
  });
});

describe("the viewer's day — three readers, one date", () => {
  afterEach(() => vi.useRealTimers());
  const rows = rowsOf([
    { id: "past", due: "2026-12-10" },
    { id: "today", due: "2026-12-12" },
    { id: "soon", due: "2026-12-20" },
    { id: "later", due: "2027-02-01" },
  ]);
  const dueFilter = (op: string, value: unknown, unit?: string) => ({
    id: "c",
    fields: [["data:field:m-due"]],
    op,
    value,
    ...(unit ? { unit } : {}),
  });
  const read = (now: number, ...items: unknown[]) =>
    ids(binding(items, now), sourceOf(rows));

  it("`@today` · `withinLast` · `withinNext` all read the day of the reference instant", () => {
    const now = at(12, 12, 0);
    expect(read(now, dueFilter("equals", "@today"))).toEqual(["today"]);
    expect(read(now, dueFilter("withinLast", 3, "day"))).toEqual([
      "past",
      "today",
    ]);
    expect(read(now, dueFilter("withinNext", 10, "day"))).toEqual([
      "today",
      "soon",
    ]);
  });
  it("another day, another answer — the day grain is in the memo key", () => {
    expect(read(at(12, 12, 0), dueFilter("withinNext", 2, "day"))).toEqual([
      "today",
    ]);
    expect(read(at(19, 12, 0), dueFilter("withinNext", 2, "day"))).toEqual([
      "soon",
    ]);
  });
  it("a view that reads no clock keeps its result across days", () => {
    const sources = sourceOf(rows);
    const view = (now: number) =>
      binding([dueFilter("equals", "2026-12-12")], now);
    const first = catalogBoundRows(
      view(at(12, 1, 0)) as never,
      sources as never,
    )!;
    const later = catalogBoundRows(
      view(at(15, 1, 0)) as never,
      sources as never,
    )!;
    expect(later.map((row) => row.values.id)).toEqual(
      first.map((row) => row.values.id),
    );
  });
});

describe("withinNext · months and years are the calendar's (사용자 결정 5)", () => {
  it("a month and a year step on the calendar, the day clamped to the month's last", () => {
    expect(viewShiftDay("2026-01-31", "month", 1)).toBe("2026-02-28");
    expect(viewShiftDay("2028-02-29", "year", 1)).toBe("2029-02-28");
    expect(viewShiftDay("2026-12-12", "month", -12)).toBe("2025-12-12");
    expect(viewShiftDay("2026-12-12", "week", 2)).toBe("2026-12-26");
    // 30 days later is not a month later: the old fixed-length reading differed by days.
    expect(viewShiftDay("2026-01-01", "month", 1)).toBe("2026-02-01");
  });
});
