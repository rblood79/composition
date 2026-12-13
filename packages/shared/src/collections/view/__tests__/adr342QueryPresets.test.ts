/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ViewQuery } from "../../../catalog/document/types";
import { loadCollectionEndpoint } from "../../executeCollectionEndpoint";
import {
  viewRunReferences,
  viewRunSchema,
  type ViewRunField,
} from "../evaluate";
import {
  applyQueryPreset,
  queryPresetMapping,
  queryPresetParams,
  queryPresetOfOperation,
  queryPresetSuggestions,
  QUERY_PRESET_IDS,
} from "../queryPresets";
import {
  serializeViewQueries,
  viewQueryLimits,
  type EndpointQuerySerialization,
} from "../serialize";
import type { ApiEndpointDefinition } from "../../../types/collection.types";

/**
 * ADR-342 Phase 2 — server-kind presets and the query format's new settings (`sortStyle` ·
 * `pageBase` · `referencePaths` · `listStyle` · `oneOfLimit` · the last page). Every expected
 * request is written by hand (Spring Data web support: `page` from 0, `sort=property,dir` once per
 * sort; eGovFrame `ComDefaultVO`: `pageIndex` from 1 · `pageUnit`).
 */
afterEach(() => vi.unstubAllGlobals());

const SCHEMA: ViewRunField[] = [
  { id: "f-status", key: "status", type: "string" },
  { id: "f-team", key: "team", type: "string" },
  { id: "f-score", key: "score", type: "number" },
  { id: "f-teamref", key: "teamRef", type: "string" },
];
const run = (
  format: EndpointQuerySerialization,
  query: ViewQuery,
  cursor?: string,
  extra: Record<string, unknown> = {},
) =>
  serializeViewQueries(
    format,
    {
      queries: [query],
      schema: SCHEMA,
      resolve: (value) => ({ value }),
      ...extra,
    },
    format.kind === "body" ? "POST" : "GET",
    cursor ? { cursor } : undefined,
  );
const cond = (op: "equals" | "oneOf", value: string | string[]): ViewQuery => ({
  where: {
    id: "w",
    op: "and",
    items: [{ id: "c", fields: [["data:field:f-status"]], op, value }],
  },
});
const sorted: ViewQuery = {
  where: { id: "w", op: "and", items: [] },
  sort: [
    { field: ["data:field:f-team"], direction: "ascending" },
    { field: ["data:field:f-score"], direction: "descending" },
  ],
};
const many = (count: number) =>
  Array.from({ length: count }, (_, i) => `s${i}`);
const spring = applyQueryPreset({ kind: "none" }, "springPageable");

describe("ADR-342 Decision 6 — presets write the settings", () => {
  it("json-server: no new setting — the request is today's (HC5)", () => {
    const { querySerialization } = applyQueryPreset(
      {
        kind: "suffix",
        pageSize: 5,
        sortParam: "s",
        suffixes: { equals: "_eq" },
      },
      "jsonServer",
    );
    expect(querySerialization).toEqual({
      kind: "suffix",
      pageSize: 5,
      preset: "jsonServer",
    });
  });
  it("Spring Data: filter comparisons stay empty, `suffixes: {}` is an object (not undefined)", () => {
    expect(spring.querySerialization.suffixes).toEqual({});
    expect(spring.querySerialization).toMatchObject({
      kind: "suffix",
      oneOfLimit: 100,
      sortStyle: "joined",
      sortParam: "sort",
      pageParam: "page",
      limitParam: "size",
      pageBase: 0,
      pageSize: 20,
      preset: "springPageable",
    });
    expect(spring.paths).toEqual({
      dataPath: "content",
      totalPath: "totalElements",
      lastPath: "last",
      cursorPath: "",
    });
  });
  it("a switch leaves nothing of another kind behind", () => {
    const toEgov = applyQueryPreset(
      spring.querySerialization,
      "egov",
    ).querySerialization;
    expect(toEgov).not.toHaveProperty("sortParam");
    expect(toEgov).toMatchObject({ sortStyle: "none", pageParam: "pageIndex" });
    const back = applyQueryPreset(toEgov, "jsonServer").querySerialization;
    // (The page size is the author's — it stays.)
    expect(back).toEqual({
      kind: "suffix",
      pageSize: 10,
      preset: "jsonServer",
    });
  });
  it("every preset id is in the table", () => {
    for (const id of QUERY_PRESET_IDS)
      expect(
        applyQueryPreset({ kind: "none" }, id).querySerialization.preset,
      ).toBe(id);
  });
});

describe("ADR-342 — requests of the presets", () => {
  it("selecting Spring after import removes blank paging placeholders only", () => {
    const params = ["page", "size", "sort", "status"].map((key) => ({
      key,
      value: "",
    }));
    const authored = { key: "sort", value: "{{ sortDescriptor }}" };
    expect(
      queryPresetParams([...params, authored], spring.querySerialization),
    ).toEqual([{ key: "status", value: "" }, authored]);
  });
  it("Spring: two sorts are `sort=team,asc&sort=score,desc`, the first page is `page=0&size=20`", () => {
    expect(run(spring.querySerialization, sorted)).toEqual({
      params: [
        ["sort", "team,asc"],
        ["sort", "score,desc"],
        ["page", "0"],
        ["size", "20"],
      ],
      warnings: [],
    });
  });
  it("Spring: the second page is `page=1` (0-based) — the cursor carries the number sent", () => {
    expect(
      run(spring.querySerialization, sorted, "1").params.slice(-2),
    ).toEqual([
      ["page", "1"],
      ["size", "20"],
    ]);
  });
  it("Spring: a preset alone sends no condition (`status=OPEN` is a stock controller's no-op) — reported", () => {
    expect(run(spring.querySerialization, cond("equals", "OPEN"))).toEqual({
      load: "all",
      params: [
        ["page", "0"],
        ["size", "20"],
      ],
      warnings: [
        { code: "COMPARISON", conditionId: "c", comparison: "equals" },
      ],
    });
    expect(
      viewQueryLimits(spring.querySerialization, {
        queries: [cond("equals", "OPEN")],
        schema: SCHEMA,
      }),
    ).toEqual([{ code: "COMPARISON", conditionId: "c", comparison: "equals" }]);
  });
  it("eGovFrame: `pageIndex=2&pageUnit=10`, no sort parameter (reported), no search parameter", () => {
    const egov = applyQueryPreset({ kind: "none" }, "egov").querySerialization;
    expect(run(egov, sorted, "2")).toEqual({
      params: [
        ["pageIndex", "2"],
        ["pageUnit", "10"],
      ],
      warnings: [{ code: "SORT_UNSENT" }],
    });
    expect(
      viewQueryLimits(egov, { queries: [sorted], schema: SCHEMA }),
    ).toEqual([{ code: "SORT_UNSENT" }]);
  });
  it("switching the server kind takes the old kind's response paths away (unless the author changed them)", () => {
    const spring = applyQueryPreset({ kind: "none" }, "springPageable");
    expect(spring.querySerialization.preset).toBe("springPageable");
    const mapping = {
      dataPath: "content",
      totalPath: "totalElements",
      lastPath: "last",
      cursorPath: "",
    };
    // json-server answers a bare array: Spring's `content` left behind would read no row.
    expect(queryPresetMapping(mapping, "springPageable", "jsonServer")).toEqual(
      {
        cursorPath: "",
      },
    );
    // A path the author wrote themselves stays.
    expect(
      queryPresetMapping(
        { ...mapping, dataPath: "data.items" },
        "springPageable",
        "jsonServer",
      ).dataPath,
    ).toBe("data.items");
    // No previous kind: only what the new kind sets.
    expect(
      queryPresetMapping({ dataPath: "rows" }, undefined, "springPageable"),
    ).toEqual({
      dataPath: "content",
      totalPath: "totalElements",
      lastPath: "last",
    });
  });

  it("`referencePaths: dot`: a field through a reference is sent as `teamId.name=A`; without it the condition is reported, not sent", () => {
    const teams = {
      id: "teams",
      schema: [
        { id: "f-tid", key: "id", type: "string" },
        { id: "f-tname", key: "name", type: "string" },
      ],
      mockData: [{ id: "t1", name: "A" }],
      useMockData: true,
    };
    const schema = viewRunSchema([
      { id: "f-status", key: "status", type: "string" },
      {
        id: "f-team",
        key: "teamId",
        type: "reference",
        reference: { collectionId: "teams", keyField: "f-tid" },
      },
    ]);
    const query: ViewQuery = {
      where: {
        id: "w",
        op: "and",
        items: [
          {
            id: "c",
            fields: [["data:field:f-team", "data:field:f-tname"]],
            op: "equals",
            value: "A",
          },
        ],
      },
    };
    const input = {
      queries: [query],
      schema,
      resolve: (value: unknown) => ({ value }),
      references: viewRunReferences([teams]),
    };
    const base = { kind: "suffix" as const, suffixes: { equals: "" } };
    const dotted = serializeViewQueries(
      { ...base, referencePaths: "dot" },
      input,
      "GET",
    );
    expect(dotted.params).toEqual([["teamId.name", "A"]]);
    expect(dotted.warnings).toEqual([]);
    const plain = serializeViewQueries(base, input, "GET");
    expect(plain.params).toEqual([]);
    expect(plain.warnings).toHaveLength(1);
  });

  it("Querydsl suggestions: 「equals」 + a dotted reference path → `team.name=A` ", () => {
    const suggestions = queryPresetSuggestions("springQuerydsl");
    const turnedOn = suggestions.reduce(
      (format, item) => ({ ...format, ...item.patch }),
      applyQueryPreset({ kind: "none" }, "springQuerydsl").querySerialization,
    );
    expect(turnedOn.suffixes).toEqual({ equals: "", oneOf: "" });
    expect(queryPresetSuggestions("springPageable")).toEqual([]);
    expect(queryPresetSuggestions("egov")[0]!.patch).toEqual({
      searchParam: "searchKeyword",
    });
  });
});

describe("ADR-342 — new settings", () => {
  it("`oneOfLimit`: the limit itself is sent, one past it is not (Spring 100) — reported, no parameter", () => {
    const at = run(spring.querySerialization, {
      ...cond("oneOf", many(100)),
    }).params.filter(([key]) => key === "status");
    // (`suffixes: {}` carries no 「oneOf」 — the limit is judged only for a comparison that is sent.)
    expect(at).toEqual([]);
    const querydsl = {
      ...spring.querySerialization,
      suffixes: { oneOf: "" },
    };
    expect(
      run(querydsl, cond("oneOf", many(100))).params.filter(
        ([key]) => key === "status",
      ),
    ).toHaveLength(100);
    const over = run(querydsl, cond("oneOf", many(101)));
    expect(over.load).toBe("all");
    expect(over.params.filter(([key]) => key === "status")).toEqual([]);
    expect(over.warnings).toEqual([{ code: "ONE_OF_LIMIT", conditionId: "c" }]);
  });
  it("an oversized list cannot leave an unfiltered aggregate or narrow an OR", () => {
    const query = cond("oneOf", ["A", "B"]);
    query.where.op = "or";
    query.where.items = [
      ...query.where.items,
      { ...cond("equals", "C").where.items[0]!, id: "other" },
    ];
    const over = run(
      { kind: "body", oneOfLimit: 1, pageSize: 20 },
      {
        ...query,
        aggregates: [{ fn: "count", as: "count" }],
      },
      "next",
    );
    expect(over.load).toBe("all");
    expect(over.body).toEqual({
      page: { limit: 20, cursor: "next" },
      total: true,
    });
  });
  it("`oneOfLimit` on a body (1,000): 1,000 is sent, 1,001 is not", () => {
    const body = applyQueryPreset(
      { kind: "none" },
      "jsonBody",
    ).querySerialization;
    const sent = run(body, cond("oneOf", many(1000)));
    expect(sent.warnings).toEqual([]);
    expect(
      (sent.body as { where: { items: { value: unknown[] }[] } }).where
        .items[0]!.value,
    ).toHaveLength(1000);
    const over = run(body, cond("oneOf", many(1001)));
    expect(over.warnings).toEqual([{ code: "ONE_OF_LIMIT", conditionId: "c" }]);
    expect(
      (over.body as { where?: { items: unknown[] } }).where?.items ?? [],
    ).toEqual([]);
  });
  it("no `oneOfLimit` declared: no limit — 101 `suffix` values go (HC5)", () => {
    expect(
      run({ kind: "suffix" }, cond("oneOf", many(101))).params.filter(
        ([key]) => key === "status",
      ),
    ).toHaveLength(101);
  });
  it("`listStyle: comma`: one parameter holding the list", () => {
    expect(
      run({ kind: "suffix", listStyle: "comma" }, cond("oneOf", ["a", "b"]))
        .params,
    ).toEqual([["status", "a,b"]]);
  });
  it("`sortStyle: joined` on a json-server-named format: the entries in order, `sort` by default", () => {
    expect(run({ kind: "suffix", sortStyle: "joined" }, sorted).params).toEqual(
      [
        ["sort", "team,asc"],
        ["sort", "score,desc"],
      ],
    );
  });
  it("`pageBase` 0 on a json-server-named format: the first page is `_page=0`", () => {
    expect(
      run({ kind: "suffix", pageSize: 5, pageBase: 0 }, sorted).params.slice(
        -2,
      ),
    ).toEqual([
      ["_page", "0"],
      ["_limit", "5"],
    ]);
  });
});

describe("ADR-342 — the response says whether a next page is", () => {
  const endpoint = (
    mapping: Record<string, string>,
    format: EndpointQuerySerialization,
  ): ApiEndpointDefinition => ({
    id: "ep",
    name: "rows",
    baseUrl: "http://mock",
    path: "/rows",
    method: "GET",
    responseMapping: { dataPath: "content", ...mapping },
    querySerialization: format,
  });
  const answer = (body: unknown) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(body))),
    );
  const load = (ep: ApiEndpointDefinition, cursor?: string) =>
    loadCollectionEndpoint(ep, new AbortController().signal, undefined, cursor);
  const format: EndpointQuerySerialization = {
    kind: "suffix",
    pageSize: 2,
    pageBase: 0,
  };
  it.each([{ last: false }, { more: true }])(
    "explicit next on a short page: %o",
    async (signal) => {
      answer({ content: [1], ...signal });
      const ep = endpoint({ lastPath: "last", hasNextPath: "more" }, format);
      expect((await load(ep)).cursor).toBe("1");
    },
  );
  it("a full page with `last: true` has no next; with `last: false` the next is page + 1 (0-based: 1)", async () => {
    const ep = endpoint({ lastPath: "last" }, format);
    answer({ content: [1, 2], last: true });
    expect((await load(ep)).cursor).toBeUndefined();
    answer({ content: [1, 2], last: false });
    expect((await load(ep)).cursor).toBe("1");
    expect((await load(ep, "1")).cursor).toBe("2");
  });
  it("`hasNextPath` false ends it; neither path: a full page has a next (today)", async () => {
    answer({ content: [1, 2], more: false });
    expect(
      (await load(endpoint({ hasNextPath: "more" }, format))).cursor,
    ).toBeUndefined();
    answer({ content: [1, 2] });
    expect((await load(endpoint({}, format))).cursor).toBe("1");
    answer({ content: [1] });
    expect((await load(endpoint({}, format))).cursor).toBeUndefined();
  });
  it("a 1-based endpoint (default): the first page's next is 2, as before", async () => {
    answer({ content: [1, 2] });
    expect(
      (await load(endpoint({}, { kind: "suffix", pageSize: 2 }))).cursor,
    ).toBe("2");
  });
});

describe("ADR-342 — an OpenAPI operation suggests the server kind", () => {
  it("page + size + a `Page` response → Spring Data with its paths", () => {
    expect(
      queryPresetOfOperation({
        queryParams: ["page", "size", "sort"],
        responseKeys: ["content", "totalElements", "last"],
      }),
    ).toEqual({
      id: "springPageable",
      paths: { totalPath: "totalElements", lastPath: "last" },
    });
  });
  it("a `Slice` response (`content` + `last`, no total): `lastPath` only", () => {
    expect(
      queryPresetOfOperation({
        queryParams: ["page", "size"],
        responseKeys: ["content", "last"],
      })?.paths,
    ).toEqual({ lastPath: "last" });
  });
  it("`page.totalElements` (PagedModel)", () => {
    expect(
      queryPresetOfOperation({
        queryParams: ["page", "size"],
        responseKeys: ["content", "page"],
      })?.paths.totalPath,
    ).toBe("page.totalElements");
  });
  it("pageIndex + pageUnit → eGovFrame; anything else → no suggestion", () => {
    expect(
      queryPresetOfOperation({ queryParams: ["pageIndex", "pageUnit"] })?.id,
    ).toBe("egov");
    expect(
      queryPresetOfOperation({ queryParams: ["q", "limit"] }),
    ).toBeUndefined();
  });
});
