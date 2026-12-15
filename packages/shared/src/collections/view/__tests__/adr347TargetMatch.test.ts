import { describe, expect, it } from "vitest";
import {
  runViewQueries,
  viewFieldOf,
  viewTargetMatch,
  type ViewRunCollection,
} from "../evaluate";

/**
 * ADR-347 Decision 1 (Phase 1) — what a reference's value finds among a target's rows: one row, none,
 * not here yet, or more than one. Written by hand from the small table below (code `A` twice, `1` a
 * number, `B` once, one row with an empty code).
 */
const SCHEMA = [
  { id: "w-code", key: "code", type: "string" },
  { id: "w-name", key: "name", type: "string" },
];
const ROWS = [
  { code: "A", name: "North" },
  { code: "A", name: "South" },
  { code: 1, name: "Number one" },
  { code: "B", name: "Bay" },
  { code: "", name: "No code" },
];
const target = (more: Partial<ViewRunCollection> = {}): ViewRunCollection => ({
  rows: ROWS,
  schema: SCHEMA,
  ...more,
});

describe("ADR-347 Decision 1 — viewTargetMatch", () => {
  it("answers one of four kinds", () => {
    const match = viewTargetMatch(target(), "data:field:w-code")!;
    expect(match("B")).toEqual({ kind: "row", row: ROWS[3] });
    expect(match("A")).toEqual({ kind: "ambiguous", rows: 2 });
    expect(match("Z")).toEqual({ kind: "missing" });
    expect(viewTargetMatch(target({ loaded: false }), "w-code")!("A")).toEqual({
      kind: "pending",
    });
  });

  it('compares as text (1 = "1"); an empty value finds none, an empty key is no row\'s', () => {
    const match = viewTargetMatch(target(), "w-code")!;
    expect(match("1")).toEqual({ kind: "row", row: ROWS[2] });
    expect(match(1)).toEqual({ kind: "row", row: ROWS[2] });
    for (const empty of ["", null, undefined])
      expect(match(empty)).toEqual({ kind: "missing" });
  });

  it("counts every row holding a key; a target without the key field has no answer", () => {
    const three = target({ rows: [...ROWS, { code: "A", name: "East" }] });
    expect(viewTargetMatch(three, "w-code")!("A")).toEqual({
      kind: "ambiguous",
      rows: 3,
    });
    expect(viewTargetMatch(target(), "w-gone")).toBeUndefined();
  });

  it("a target that came in part answers from the rows it has (Decision 1 — partial)", () => {
    const part = target({ partial: true, rows: [ROWS[0]!, ROWS[3]!] });
    const match = viewTargetMatch(part, "w-code")!;
    expect(match("A")).toEqual({ kind: "row", row: ROWS[0] });
    expect(match("Z")).toEqual({ kind: "missing" });
    const both = target({ partial: true });
    expect(viewTargetMatch(both, "w-code")!("A").kind).toBe("ambiguous");
  });
});

describe("ADR-347 Decision 2 — a view's path through an ambiguous key", () => {
  const RECEIPTS = [
    {
      id: "r-wh",
      key: "wh",
      type: "reference",
      reference: { collectionId: "warehouses", keyField: "w-code" },
    },
  ];
  const references = (id: string) =>
    id === "warehouses" ? target() : undefined;

  it("reads no target value — compares as an empty value, matching neither row's name", () => {
    const field = viewFieldOf(
      ["data:field:r-wh", "data:field:w-name"],
      RECEIPTS,
      references,
    )!;
    expect(field.read!({ wh: "A" })).toBeUndefined();
    expect(field.read!({ wh: "B" })).toBe("Bay");
    const named = (name: string) =>
      runViewQueries([{ wh: "A" }, { wh: "B" }], {
        queries: [
          {
            where: {
              id: "w",
              op: "and",
              items: [
                {
                  id: "c",
                  fields: [["data:field:r-wh", "data:field:w-name"]],
                  op: "equals",
                  value: name,
                },
              ],
            },
          },
        ],
        schema: RECEIPTS,
        references,
        resolve: (value: unknown) => ({ value }),
      } as never).rows;
    // (Code A is neither North's nor South's — it matches neither name.)
    expect(named("North")).toEqual([]);
    expect(named("South")).toEqual([]);
    expect(named("Bay")).toEqual([{ wh: "B" }]);
  });
});
