import { afterEach, describe, expect, it, vi } from "vitest";
import type { ViewQuery } from "../../../catalog/document/types";
import { loadCollectionEndpoint } from "../../executeCollectionEndpoint";
import type { ViewRunField } from "../evaluate";
import {
  serializeViewQueries,
  type EndpointQuerySerialization,
} from "../serialize";

/**
 * ADR-342 Phase 4 (breakdown §4.3 · §4.5) — what a request carries for a hierarchy's totals · a
 * quantity's unit · the 「as of」 moment, and what a response gives back. Every expected request is
 * written by hand from the breakdown's tables — never read from the serializer.
 */
const SCHEMA: ViewRunField[] = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-parent", key: "parentId", type: "string" },
  { id: "f-status", key: "status", type: "string" },
  { id: "f-weight", key: "weight", type: "number" },
  { id: "f-unit", key: "unit", type: "string" },
];
const path = (id: string) => [`data:field:${id}`] as never;
const grouped = (aggregates: ViewQuery["aggregates"]): ViewQuery => ({
  where: { id: "g", op: "and", items: [] },
  groupBy: [],
  aggregates,
});
const run = (
  format: EndpointQuerySerialization,
  query: ViewQuery,
  items?: Parameters<typeof serializeViewQueries>[4],
) =>
  serializeViewQueries(
    format,
    { queries: [query], schema: SCHEMA, resolve: (value) => ({ value }) },
    format.kind === "body" ? "POST" : "GET",
    undefined,
    items,
  );
const leaves = { by: path("f-parent"), scope: "leaves" as const };

describe("ADR-342 §4.3 — an aggregate over a hierarchy's scope", () => {
  const query = grouped([
    { fn: "count", as: "groupRowCount" },
    {
      fn: "sum",
      field: path("f-weight"),
      as: "weight",
      tree: leaves,
    },
  ]);
  it("treeAggregates declared: the body names the scope beside the aggregate — the row count has none", () => {
    const result = run({ kind: "body", treeAggregates: true }, query);
    expect(result.warnings).toEqual([]);
    expect(result.load).toBeUndefined();
    expect(result.body).toMatchObject({
      group: {
        by: [],
        aggregates: [
          { fn: "count", as: "groupRowCount" },
          {
            fn: "sum",
            field: "weight",
            as: "weight",
            tree: { by: "parentId", scope: "leaves" },
          },
        ],
      },
    });
  });
  it("not declared: the scope would be dropped — the grouping is not sent, every row loads (AGGREGATE)", () => {
    const result = run({ kind: "body" }, query);
    expect(result.warnings).toEqual([
      { code: "AGGREGATE", aggregate: "weight" },
    ]);
    expect(result.load).toBe("all");
    expect(result.body?.group).toBeUndefined();
  });
  it("no scoped aggregate: the request is the one it always was (HC5)", () => {
    const plain = grouped([
      { fn: "sum", field: path("f-weight"), as: "weight" },
    ]);
    const result = run({ kind: "body" }, plain);
    expect(result.body?.group).toEqual({
      by: [],
      aggregates: [{ fn: "sum", field: "weight", as: "weight" }],
    });
    expect(result.warnings).toEqual([]);
  });
});

describe("ADR-342 §4.3 — a unit field's companion aggregates", () => {
  const unit = path("f-unit");
  const query = grouped([
    { fn: "sum", field: path("f-weight"), as: "weight" },
    { fn: "uniqueCount", field: unit, as: "unitCount:weight" },
    { fn: "min", field: unit, as: "unitMin:weight" },
    { fn: "valueCount", field: unit, as: "unitValues:weight" },
    { fn: "count", as: "groupRowCount" },
  ]);
  it("unitStates declared: all of them go, by name", () => {
    const result = run({ kind: "body", unitStates: true }, query);
    expect(result.warnings).toEqual([]);
    expect(
      (
        result.body as { group: { aggregates: { as: string }[] } }
      ).group.aggregates.map((entry) => entry.as),
    ).toEqual([
      "weight",
      "unitCount:weight",
      "unitMin:weight",
      "unitValues:weight",
      "groupRowCount",
    ]);
  });
  it("only extendedAggregates declared: the companions do not go — it says nothing of empty units", () => {
    const result = run({ kind: "body", extendedAggregates: true }, query);
    expect(result.load).toBe("all");
    expect(result.warnings.map((warning) => warning.aggregate)).toEqual([
      "unitCount:weight",
      "unitMin:weight",
      "unitValues:weight",
    ]);
  });
  it("valueCount alone, with no unitStates: not a contract any endpoint has — not sent", () => {
    const result = run(
      { kind: "body", extendedAggregates: true },
      grouped([{ fn: "valueCount", field: unit, as: "n" }]),
    );
    expect(result.warnings).toEqual([{ code: "AGGREGATE", aggregate: "n" }]);
  });
});

describe("ADR-342 §4.5 — the 「as of」 moment", () => {
  const empty: ViewQuery = { where: { id: "w", op: "and", items: [] } };
  it("asOfParam named: the same text rides every request of the table (main · children)", () => {
    const format: EndpointQuerySerialization = {
      kind: "suffix",
      asOfParam: "asOf",
      childParentParams: { parentId: "parentOf" },
    };
    const main = run(format, empty, { asOf: "20261212" });
    const child = run(format, empty, {
      asOf: "20261212",
      childrenOf: { field: "parentId", parent: "R", keyField: "id" },
    });
    expect(main.params).toContainEqual(["asOf", "20261212"]);
    expect(child.params).toContainEqual(["asOf", "20261212"]);
    expect(child.params).toContainEqual(["parentOf", "R"]);
  });
  it("no asOfParam, or no moment: no parameter (HC5)", () => {
    expect(run({ kind: "suffix" }, empty, { asOf: "x" }).params).toEqual([]);
    expect(run({ kind: "suffix", asOfParam: "asOf" }, empty).params).toEqual(
      [],
    );
  });
});

describe("ADR-342 — what the response gives back", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  const answer = (payload: unknown, mapping: Record<string, unknown>) => {
    vi.stubGlobal("window", {
      location: { href: "https://app.example.test/" },
    });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(payload), {
        headers: { "content-type": "application/json" },
      }),
    );
    return loadCollectionEndpoint(
      {
        id: "e",
        name: "e",
        baseUrl: "https://api.example.test",
        method: "GET",
        path: "/p",
        responseMapping: { dataPath: "items", ...mapping },
      } as never,
      new AbortController().signal,
    );
  };
  it("totalsPath: the object by Column key — a list or text is no totals row", async () => {
    expect(
      (
        await answer(
          { items: [], totals: { weight: 1200, unit: "kg" } },
          { totalsPath: "totals" },
        )
      ).totals,
    ).toEqual({ weight: 1200, unit: "kg" });
    expect(
      (await answer({ items: [], totals: [1, 2] }, { totalsPath: "totals" }))
        .totals,
    ).toBeUndefined();
    expect(
      (await answer({ items: [], totals: "x" }, { totalsPath: "totals" }))
        .totals,
    ).toBeUndefined();
    expect((await answer({ items: [] }, {})).totals).toBeUndefined();
  });
  it("serverTimePath: the server's clock as text — a number as its digits, nothing else", async () => {
    expect(
      (
        await answer(
          { items: [], now: "2026-12-12T09:00:00Z" },
          { serverTimePath: "now" },
        )
      ).serverTime,
    ).toBe("2026-12-12T09:00:00Z");
    expect(
      (
        await answer(
          { items: [], now: 1765530000000 },
          { serverTimePath: "now" },
        )
      ).serverTime,
    ).toBe("1765530000000");
    expect(
      (await answer({ items: [], now: null }, { serverTimePath: "now" }))
        .serverTime,
    ).toBeUndefined();
  });
});
