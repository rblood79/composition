import { describe, expect, it } from "vitest";
import { catalogBoundRows } from "../dataBinding";
import type { CatalogRowSlices } from "../tableRowSlices";

const schema = ["id", "parent", "kind", "qty"].map((key) => ({
  id: key,
  key,
  type: key === "qty" ? "number" : "string",
}));
const cycle = [
  { id: "A", parent: "B", kind: "cyclic", qty: 2 },
  { id: "B", parent: "A", kind: "cyclic", qty: 7 },
  { id: "C", parent: null, kind: "valid", qty: 11 },
];
const read = (data: unknown[], slices: CatalogRowSlices) =>
  catalogBoundRows(
    {
      collectionId: "tree",
      fieldMap: { parentId: "data:field:parent" },
    } as never,
    [
      { id: "tree", name: "Tree", schema, mockData: data, useMockData: true },
    ] as never,
    "items",
    100,
    0,
    slices,
  )!;

describe("ontology hierarchy cycles", () => {
  it.each(["leaves", "top"] as const)(
    "%s totals stay unknown in both source orders; all rows stay visible",
    (tree) => {
      for (const rows of [cycle, [...cycle].reverse()]) {
        const out = read(rows, {
          tree: { expanded: "all" },
          totals: [{ key: "qty", fn: "sum", tree }],
        });
        expect(out.totals?.qty).toBeNull();
        expect(out.treeCycles?.[0]).toHaveLength(3);
        const keys = out.flatMap((row) => [
          row.key,
          ...(row.children ?? []).map((child) => child.key),
        ]);
        expect(keys.sort()).toEqual(["A", "B", "C"]);
      }
    },
  );
  it("all-row totals do not depend on hierarchy; a valid hierarchy has no warning", () => {
    expect(
      read(cycle, {
        tree: { expanded: "all" },
        totals: [{ key: "qty", fn: "sum", tree: "all" }],
      }).totals?.qty,
    ).toBe(20);
    const valid = cycle.map((row) =>
      row.id === "A" ? { ...row, parent: null } : row,
    );
    const out = read(valid, {
      tree: { expanded: "all" },
      totals: [{ key: "qty", fn: "sum", tree: "leaves" }],
    });
    expect(out.totals?.qty).toBe(18);
    expect(out.treeCycles).toBeUndefined();
  });
  it("grouped hierarchy totals and cyclic group's aggregate remain unknown", () => {
    const out = read(cycle, {
      groups: {
        keys: ["kind"],
        aggregates: [{ key: "qty", fn: "sum", tree: "leaves" }],
        expanded: [],
      },
      totals: [{ key: "qty", fn: "sum", tree: "top" }],
    });
    expect(out.totals?.qty).toBeNull();
    expect(
      out.find((row) => row.values.kind === "cyclic")?.values.qty,
    ).toBeNull();
    expect(out.find((row) => row.values.kind === "valid")?.values.qty).toBe(11);
    expect(out.treeCycles).toHaveLength(1);
  });
  it("self references are cycles too", () => {
    const out = read([{ id: "A", parent: "A", qty: 2 }], {
      tree: { expanded: "all" },
      totals: [{ key: "qty", fn: "sum", tree: "leaves" }],
    });
    expect(out.treeCycles).toEqual([["A", "A"]]);
    expect(out.totals?.qty).toBeNull();
  });
});

it("multiple cycles after a valid row report their paths and do not fabricate parent subtotals", () => {
  const rows = [
    { id: "V", parent: null, qty: 11 },
    { id: "A", parent: "B", qty: null },
    { id: "B", parent: "A", qty: 7 },
    { id: "D", parent: "D", qty: null },
  ];
  const out = read(rows, {
    tree: {
      expanded: "all",
      parentAggregates: [{ key: "qty", fn: "sum", tree: "leaves" }],
    },
  });
  expect(out.treeCycles).toEqual([
    ["A", "B", "A"],
    ["D", "D"],
  ]);
  expect(out.find((row) => row.key === "A")?.values.qty).toBeNull();
  expect(out.find((row) => row.key === "V")?.values.qty).toBe(11);
});
