/**
 * ADR-351 G7 · Decision 8 — a column that folds each row's own children is not added up again over
 * the hierarchy: A over B over C, each row's child count `[1, 1, 0]`. Hand-written expectations.
 */
import { describe, expect, it } from "vitest";
import { catalogBoundRows } from "../dataBinding";
import type { CatalogRowSlices } from "../tableRowSlices";

const REASON = "Already totals its children";
const count = {
  id: "f-count",
  key: "count",
  type: "number",
  rollup: { from: { collectionId: "parts", field: "f-parent" }, fn: "count" },
};
const parent = {
  id: "f-parent",
  key: "parent",
  type: "string",
  reference: {
    collectionId: "parts",
    keyField: "f-id",
    hierarchy: { name: "Assembly", kind: "containment" },
  },
};
/** Another table's rows folded per part: 2 · 3 · 4 orders. */
const orders = {
  id: "f-orders",
  key: "orders",
  type: "number",
  rollup: { from: { collectionId: "orders", field: "o-part" }, fn: "count" },
};
const schema = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-kind", key: "kind", type: "string" },
  parent,
  count,
  orders,
];
const collections = [
  {
    id: "parts",
    name: "Parts",
    keyField: "f-id",
    schema,
    useMockData: true,
    mockData: [
      { id: "A", kind: "k", parent: null },
      { id: "B", kind: "k", parent: "A" },
      { id: "C", kind: "k", parent: "B" },
    ],
  },
  {
    id: "orders",
    name: "Orders",
    schema: [
      { id: "o-id", key: "id", type: "string" },
      {
        id: "o-part",
        key: "part",
        type: "reference",
        reference: { collectionId: "parts", keyField: "f-id" },
      },
    ],
    useMockData: true,
    mockData: ["A", "A", "B", "B", "B", "C", "C", "C", "C"].map(
      (part, index) => ({ id: `o${index}`, part }),
    ),
  },
] as never;
const read = (slices: CatalogRowSlices, tree = true) =>
  catalogBoundRows(
    {
      collectionId: "parts",
      fieldMap: tree ? { parentId: "data:field:f-parent" } : {},
    } as never,
    collections,
    "items",
    100,
    0,
    slices,
  )!;
const spec = (field: typeof count, fn: string, tree?: string) =>
  ({
    key: field.key,
    fn,
    field,
    fields: schema,
    ...(tree ? { tree } : {}),
  }) as never;

describe("ADR-351 G7 — a hierarchy's totals of its own children's rollup", () => {
  it("the cells themselves are each row's own count", () => {
    const rows = read({ tree: { expanded: "all" } });
    expect(rows[0]!.values.count).toBe(1);
    expect(rows[0]!.children![0]!.values.count).toBe(1);
    expect(rows[0]!.children![0]!.children![0]!.values.count).toBe(0);
  });
  it.each(["all", "leaves", "top"])("scope %s", (scope) => {
    const total = (field: typeof count, fn: string) =>
      read({ tree: { expanded: "all" }, totals: [spec(field, fn, scope)] })
        .totals?.[field.key];
    for (const fn of ["sum", "mean", "median"])
      expect(total(count, fn), fn).toBe(REASON);
    // (A least · most is one row's own value, a count counts rows: still true.)
    expect(total(count, "max")).toBe({ all: 1, leaves: 0, top: 1 }[scope]);
    // (Another table's rows are not in the tree: they add up.)
    expect(total(orders as never, "sum")).toBe(
      { all: 9, leaves: 4, top: 2 }[scope],
    );
  });
  it("a grouped hierarchy's group and an empty parent cell say the same", () => {
    const grouped = read({
      groups: {
        keys: ["kind"],
        aggregates: [spec(count, "sum", "leaves")],
        expanded: [],
      },
    });
    expect(grouped[0]!.values.count).toBe(REASON);
  });
  it("a flat table (no hierarchy shown) adds the column up as before", () => {
    expect(read({ totals: [spec(count, "sum")] }, false).totals?.count).toBe(2);
  });
});
