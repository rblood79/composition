import { describe, expect, it } from "vitest";
import { catalogBoundRows } from "../dataBinding";
import { limitLevelOptions } from "../../../collections/limitLevel";

/**
 * ADR-342 §4.3 · ADR-343 Decision 6 · 8 — the rows that arrive apart from the collection's (a server's
 * children by parent · its pinned rows) carry the same derived cells as its own rows, and a value the
 * server put on a row stands for a rollup and a limit part alike. Locations W (top) · S (W's child), each
 * used 85 of 100 with a caution at 80 %; Packages: one at W, two at S. Expected values by hand.
 */
const part = (key: string, which: "level" | "remaining") => ({
  id: key,
  key,
  type: which === "level" ? "string" : "number",
  limitPart: { of: "qty", part: which },
  ...(which === "level" ? { options: limitLevelOptions() } : {}),
});
const W = { id: "W", parent: null, hasKids: true, qty: 85 };
const S = { id: "S", parent: "W", hasKids: false, qty: 85 };
const locations = (rows: unknown[]) => ({
  id: "locations",
  name: "Locations",
  keyField: "id",
  useMockData: false,
  status: "success",
  runtimeData: rows,
  mockData: [],
  schema: [
    { id: "id", key: "id", type: "string" },
    { id: "parent", key: "parent", type: "string" },
    { id: "hasKids", key: "hasKids", type: "boolean" },
    {
      id: "qty",
      key: "qty",
      type: "number",
      limit: { max: 100, warn: { at: 80, as: "percent" } },
    },
    part("left", "remaining"),
    part("level", "level"),
    {
      id: "count",
      key: "count",
      type: "number",
      rollup: { from: { collectionId: "packages", field: "loc" }, fn: "count" },
    },
  ],
});
const PACKAGES = {
  id: "packages",
  name: "Packages",
  keyField: "id",
  useMockData: true,
  schema: [
    { id: "id", key: "id", type: "string" },
    {
      id: "loc",
      key: "loc",
      type: "reference",
      reference: { collectionId: "locations", keyField: "id" },
    },
  ],
  mockData: [
    { id: "1", loc: "W" },
    { id: "2", loc: "S" },
    { id: "3", loc: "S" },
  ],
};
const fieldMap = {
  parentId: "data:field:parent",
  hasChildren: "data:field:hasKids",
  value: "data:field:id",
};
const cells = (row: { values: Record<string, unknown> }) => {
  const { qty, left, level, count } = row.values;
  return [qty, left, level, count];
};
/** The whole tree in one answer: W with S beside it. */
function whole(child: Record<string, unknown>) {
  const out = catalogBoundRows(
    { collectionId: "locations", fieldMap } as never,
    [locations([W, child]), PACKAGES] as never,
    "items",
    100,
    0,
    { tree: { expanded: "all" } } as never,
  )!;
  return [cells(out[0]!), cells(out[0]!.children![0]!)];
}
/** A server's children by parent: W answered, S arrives under it apart. */
function lazy(child: Record<string, unknown>) {
  const out = catalogBoundRows(
    {
      collectionId: "locations",
      fieldMap,
      query: {
        queries: [],
        values: {},
        names: [],
        served: { complete: true, total: 1, state: true },
      },
    } as never,
    [locations([W]), PACKAGES] as never,
    "items",
    100,
    0,
    {
      tree: {
        expanded: "all",
        served: { children: new Map([["W", [child]]]) },
      },
    } as never,
  )!;
  return [cells(out[0]!), cells(out[0]!.children![0]!)];
}

describe("ADR-342 · 343 — a server's child rows carry the derived cells", () => {
  it("an arrived child reads its rollup and limit parts as a whole-tree child does", () => {
    const expected = [
      [85, 15, "warn", 1],
      [85, 15, "warn", 2],
    ];
    expect(whole(S)).toEqual(expected);
    expect(lazy(S)).toEqual(expected);
  });
  it("a value the server put on a row stands for a rollup and a limit part — on both paths", () => {
    const given = { ...S, left: 8, level: "action", count: 9 };
    const expected = [
      [85, 15, "warn", 1],
      [85, 8, "action", 9],
    ];
    expect(whole(given)).toEqual(expected);
    expect(lazy(given)).toEqual(expected);
  });
  it("a server's null · 0 are its values; an absent key is read here", () => {
    const given = { ...S, left: 0, level: null };
    expect(lazy(given)[1]).toEqual([85, 0, null, 2]);
    expect(whole(given)[1]).toEqual([85, 0, null, 2]);
  });
});

describe("ADR-315 · 343 — a server's pinned rows carry the derived cells", () => {
  it("a pinned row reads its rollup and limit parts", () => {
    const out = catalogBoundRows(
      {
        collectionId: "locations",
        fieldMap: { value: "data:field:id" },
      } as never,
      [locations([W]), PACKAGES] as never,
      "items",
      100,
      0,
      { pins: { top: ["S"], bottom: [], rows: [S] } } as never,
    )!;
    const pinned = out.find((row) => row.values.id === "S");
    expect(pinned && cells(pinned)).toEqual([85, 15, "warn", 2]);
  });
});

describe("ADR-343 — a rollup over an API child's grade reads the grade its server gave", () => {
  it("the parent's most urgent grade follows the child's served grade", () => {
    const sites = {
      id: "sites",
      name: "Sites",
      keyField: "id",
      useMockData: true,
      schema: [
        { id: "id", key: "id", type: "string" },
        {
          id: "worst",
          key: "worst",
          type: "string",
          options: limitLevelOptions(),
          rollup: {
            from: { collectionId: "locations", field: "site" },
            fn: "max",
            field: "level",
          },
        },
      ],
      mockData: [{ id: "A" }],
    };
    const child = locations([{ ...S, site: "A", level: "action" }]);
    const located = {
      ...child,
      schema: [
        ...child.schema,
        {
          id: "site",
          key: "site",
          type: "reference",
          reference: { collectionId: "sites", keyField: "id" },
        },
      ],
    };
    const out = catalogBoundRows(
      { collectionId: "sites", fieldMap: {} } as never,
      [sites, located, PACKAGES] as never,
    )!;
    expect(out[0]!.values.worst).toBe("action");
  });
});
