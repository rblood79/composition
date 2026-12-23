import { act } from "@testing-library/react";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands/fields";
import { catalogTableTotalsCommand } from "../../../builder/catalogRuntime/tableTotals";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  answerBody,
  answerSuffix,
  answerTreeFilter,
} from "../../../../scripts/mock-query-server.mjs";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";
import { roles, withHierarchies } from "./support/hierarchy";

/**
 * ADR-342 §4.1 · §4.3 — a Table whose server answers a parent's child rows (`childrenOf`). The
 * mock query server is the independent oracle (`mock-query-server.mjs` — it answers the rows whose
 * parent field names the parent, the top level for `null`). Expected requests are written by hand.
 *
 * Hierarchy (parent field → children): E → M1 · M2, M1 → P1, X alone. Rows say whether they have
 * children (`kids`).
 */
afterEach(() => {
  vi.restoreAllMocks();
});

const settle = () =>
  act(async () => {
    for (let i = 0; i < 40; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

const SCHEMA = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-name", key: "name", type: "string" },
  { id: "f-parent", key: "parent", type: "string" },
  { id: "f-kids", key: "kids", type: "boolean" },
  { id: "f-type", key: "type", type: "string" },
  { id: "f-status", key: "status", type: "number" },
];
// (R is a parent holding 100 already, its leaf L holds 100 too: a sum over every level reads 200.)
const ROWS = [
  { id: "R", name: "Root", parent: null, kids: true, type: "t", status: 100 },
  { id: "Q", name: "Quay", parent: null, kids: false, type: "u", status: 50 },
  { id: "L", name: "Leaf", parent: "R", kids: false, type: "t", status: 100 },
];

interface Seen {
  search: string;
  body?: Record<string, any>;
}

function stubServer(
  rows: readonly Record<string, unknown>[] = ROWS,
  treeCount: number | undefined = rows.length,
  /** A server that reads `parentOf=root` as the top level (the reserved value — `childTopValue`). */
  rootIsTop = false,
  /** A server that sends its totals row with the rows (`responseMapping.totalsPath`). */
  serverTotals?:
    | Record<string, unknown>
    | ((url: URL, body?: Record<string, any>) => Record<string, unknown>),
) {
  const totalsFor = (url: URL, body?: Record<string, any>) =>
    serverTotals === undefined
      ? {}
      : {
          totals:
            typeof serverTotals === "function"
              ? serverTotals(url, body)
              : serverTotals,
        };
  const seen: Seen[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    seen.push({ search: decodeURIComponent(url.search), body });
    if (body)
      return new Response(
        JSON.stringify({
          ...(body.childrenOf && body.where
            ? answerTreeFilter(rows, body, {
                key: "id",
                field: "parent",
                kids: "kids",
              })
            : answerBody(rows, body)),
          ...(treeCount !== undefined ? { treeCount } : {}),
          ...totalsFor(url, body),
        }),
        { headers: { "content-type": "application/json" } },
      );
    // (A flat parameter format: the parameter a declaration names says whose children — the rows'
    //  own `parent` field is the hierarchy. `level=top` · no parent parameter = the top level.)
    const params = url.searchParams;
    const named = params.get("parentOf") ?? params.get("parent");
    const top =
      params.get("level") === "top" ||
      !named ||
      (rootIsTop && named === "root");
    const pool = rows.filter((row) => {
      const value = row.parent;
      const none = value === null || value === undefined || value === "";
      return top ? none : String(value) === named;
    });
    const rest = new URLSearchParams(
      [...params].filter(
        ([key]) => key !== "level" && key !== "parentOf" && key !== "parent",
      ),
    );
    const answer = answerSuffix(pool, rest);
    return new Response(
      JSON.stringify({
        items: answer.items,
        total: pool.length,
        ...totalsFor(url),
      }),
      {
        headers: { "content-type": "application/json" },
      },
    );
  });
  return seen;
}

const bodyEndpoint = (
  format: Record<string, unknown> = { kind: "body", childRows: true },
  method = "POST",
  queryParams?: readonly { key: string; value: string }[],
  mapping: Record<string, unknown> = {},
) => ({
  collections: [
    {
      id: "parts",
      name: "Parts",
      schema: SCHEMA,
      keyField: "f-id",
      mockData: [],
      useMockData: false,
    },
  ],
  apiEndpoints: [
    {
      id: "list",
      name: "listParts",
      baseUrl: "https://api.example.test",
      method,
      path: "/parts",
      targetCollection: "Parts",
      ...(queryParams ? { queryParams } : {}),
      querySerialization: { pageSize: 50, ...format },
      responseMapping: {
        dataPath: "items",
        totalPath: "total",
        cursorPath: "cursor",
        keysUnique: true,
        ...mapping,
      },
    },
  ],
});

async function openTable(
  data: Record<string, unknown>,
  fieldMap: Record<string, string> = {
    parentId: "f-parent",
    hasChildren: "f-kids",
    value: "f-id",
  },
  /** A second list reading the same collection with no view (the collection's own load is its). */
  alsoPlainList = false,
) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(
    alsoPlainList ? ["Table", "ListBox"] : ["Table"],
  );
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      variables: [],
      ...withHierarchies(data, [
        { parentId: fieldMap.parentId, hasChildren: fieldMap.hasChildren },
      ]),
    } as never);
  });
  const id = h.ids[0] as NodeId;
  h.workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id }],
      catalogBindingRef({
        source: "dataTable",
        collectionId: "parts",
        name: "Parts",
        fieldMap: roles(fieldMap),
      } as never)!,
    ),
  );
  if (alsoPlainList)
    h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: h.ids[1] as NodeId }],
        catalogBindingRef({
          source: "dataTable",
          collectionId: "parts",
          name: "Parts",
        } as never)!,
      ),
    );
  h.flush();
  await settle();
  const table = () =>
    [...h.session.root!.domInputs.values()].find(
      (record) => record.ruleId === "Table",
    )!;
  /** The body's rows: level · expanded · the first cell's text. */
  const rows = () =>
    [
      ...h.view.container.querySelectorAll(
        'tbody:not([data-empty]) [role="row"]',
      ),
    ].map((row) => [
      row.getAttribute("aria-level"),
      row.getAttribute("aria-expanded"),
      (row.querySelector('[role="rowheader"]')?.textContent ?? "").trim(),
    ]);
  const set = async (patch: Record<string, unknown>) => {
    act(() => h.session.tables.setTableState(table().id, patch));
    await settle();
  };
  return { h, table, rows, set, errors };
}

describe("ADR-342 §4.3 — a hierarchy's totals row the server answers (treeAggregates)", () => {
  const groupRequests = (seen: Seen[]) =>
    seen.flatMap((request) => (request.body?.group ? [request.body] : []));
  async function withTotals(
    format: Record<string, unknown>,
    mapping: Record<string, unknown> = {},
    serverTotals?: Parameters<typeof stubServer>[3],
    method = "POST",
    options: {
      fieldMap?: Record<string, string>;
      alsoPlainList?: boolean;
    } = {},
  ) {
    const seen = stubServer(ROWS, ROWS.length, false, serverTotals);
    const t = await openTable(
      bodyEndpoint(format, method, undefined, mapping),
      options.fieldMap,
      options.alsoPlainList,
    );
    const header = [...t.h.workspace.root.domInputs.values()].find(
      (record) => record.ruleId === "TableHeader",
    )!;
    const status = header.children
      .map((child) => t.h.workspace.root.domInputs.get(child)!)
      .find((record) => record.props.key === "status")!;
    t.h.workspace.execute(
      setFields({
        targets: [t.h.workspace.positionOfRecord(status.id)!.target],
        props: { aggregate: { kind: "set", value: "sum" } },
      }),
    );
    t.h.workspace.execute(
      catalogTableTotalsCommand(
        t.h.workspace.runtime.graph,
        t.h.ids[0] as NodeId,
        true,
        t.h.workspace.newId,
      ),
    );
    t.h.flush();
    await settle();
    const totals = () =>
      [
        ...(t.h.view.container.querySelectorAll(
          'tfoot [role="row"] [role="rowheader"], tfoot [role="row"] [role="gridcell"]',
        ) ?? []),
      ].map((cell) => (cell.textContent ?? "").trim());
    return { seen, t, totals };
  }

  it("declared: the totals request names the scope (leaves) and the parent field — the sum is 150, not 250", async () => {
    const { seen, t, totals } = await withTotals({
      kind: "body",
      childRows: true,
      groupRows: true,
      treeAggregates: true,
    });
    expect(t.h.session.tables.tableSliceServable(t.table().id, "tree")).toEqual(
      { accepts: "whole" },
    );
    const group = groupRequests(seen).at(-1)!.group;
    expect(group.by).toEqual([]);
    expect(group.aggregates).toContainEqual({
      fn: "sum",
      field: "status",
      as: "status",
      tree: { by: "parent", scope: "leaves" },
    });
    // (The leaves are L and Q — R's own 100 is a parent's: 100 + 50.)
    expect(totals().at(-1)).toBe("150");
    t.h.view.unmount();
  }, 120_000);

  it("not declared: the tree loads whole (treeNoTotals) and no request carries a scope", async () => {
    const { seen, t } = await withTotals({
      kind: "body",
      childRows: true,
      groupRows: true,
    });
    expect(t.h.session.tables.tableSliceServable(t.table().id, "tree")).toEqual(
      { accepts: "loaded", reason: "treeNoTotals" },
    );
    expect(
      groupRequests(seen).every((body) =>
        body.group.aggregates.every((entry: any) => !entry.tree),
      ),
    ).toBe(true);
    t.h.view.unmount();
  }, 120_000);
  it("a grouped hierarchy: each group's sum reads its leaves — the group request names the scope, the row count has none (decision 11)", async () => {
    const { seen, t } = await withTotals({
      kind: "body",
      childRows: true,
      groupRows: true,
      treeAggregates: true,
    });
    await t.set({ grouping: ["type"] });
    await settle();
    const level = groupRequests(seen).find((body) => body.group.by.length)!;
    expect(level.group.by).toEqual(["type"]);
    expect(level.group.aggregates).toContainEqual({
      fn: "count",
      as: "groupRowCount",
    });
    expect(level.group.aggregates).toContainEqual({
      fn: "sum",
      field: "status",
      as: "status",
      tree: { by: "parent", scope: "leaves" },
    });
    // (Group "t" holds R (100, a parent) and L (100): its leaves' sum is 100, not 200.)
    const text = t.h.view.container.textContent ?? "";
    expect(text).toContain("t (2)100");
    expect(text).not.toMatch(/200/);
    t.h.view.unmount();
  }, 120_000);

  it("a grouped hierarchy without treeAggregates: the groups load whole and add up here (treeNoGroupScope)", async () => {
    const { seen, t } = await withTotals({
      kind: "body",
      childRows: true,
      groupRows: true,
    });
    await t.set({ grouping: ["type"] });
    await settle();
    expect(
      t.h.session.tables.tableSliceServable(t.table().id, "grouping"),
    ).toEqual({ accepts: "loaded", reason: "treeNoGroupScope" });
    expect(
      groupRequests(seen).every((body) =>
        body.group.aggregates.every((entry: any) => !entry.tree),
      ),
    ).toBe(true);
    t.h.view.unmount();
  }, 120_000);
  it("totalsPath: the response's totals row is the footer — no group request, the tree is still answered by parent", async () => {
    const { seen, t, totals } = await withTotals(
      {
        kind: "suffix",
        childParentParams: { parent: "parentOf" },
        childTopParam: { name: "level", value: "top" },
      },
      { totalsPath: "totals" },
      { status: 150 },
      "GET",
    );
    expect(t.h.session.tables.tableSliceServable(t.table().id, "tree")).toEqual(
      { accepts: "whole" },
    );
    expect(seen.every((request) => !request.body)).toBe(true);
    expect(seen.at(-1)!.search).toBe("?level=top&_page=1&_limit=50");
    expect(totals().at(-1)).toBe("150");
    t.h.view.unmount();
  }, 120_000);

  it("no totalsPath · no treeAggregates: the tree loads whole and the footer is added up here (treeNoTotals)", async () => {
    const { t } = await withTotals(
      {
        kind: "suffix",
        childParentParams: { parent: "parentOf" },
        childTopParam: { name: "level", value: "top" },
      },
      {},
      undefined,
      "GET",
    );
    expect(t.h.session.tables.tableSliceServable(t.table().id, "tree")).toEqual(
      { accepts: "loaded", reason: "treeNoTotals" },
    );
    t.h.view.unmount();
  }, 120_000);
  // (A server's totals row answers the request it came with: the sum of the status of the rows that
  //  request matched — `q` is the search text.)
  const totalsOfRequest = (url: URL) => {
    const q = url.searchParams.get("q");
    return {
      status: ROWS.filter((row) => !q || String(row.name).includes(q)).reduce(
        (sum, row) => sum + Number(row.status),
        0,
      ),
    };
  };
  const flatSearch = {
    format: { kind: "suffix", searchParam: "q" },
    mapping: { totalsPath: "totals" },
  };
  const typedSearch = async (
    t: Awaited<ReturnType<typeof withTotals>>["t"],
    text: string,
  ) => {
    await t.set({ search: text });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 350));
    });
    await settle();
  };

  it("totalsPath + a search the server runs: the footer is the totals of the request that matched the rows", async () => {
    const { t, totals } = await withTotals(
      flatSearch.format,
      flatSearch.mapping,
      totalsOfRequest,
      "GET",
      { fieldMap: { value: "f-id" } },
    );
    expect(totals().at(-1)).toBe("250");
    await typedSearch(t, "Quay");
    expect(totals().at(-1)).toBe("50");
    t.h.view.unmount();
  }, 120_000);

  it("totalsPath + another list reading the collection: the Table's rows are its view's request — the footer is that request's totals, not the collection's own page's", async () => {
    const { t, totals } = await withTotals(
      flatSearch.format,
      flatSearch.mapping,
      totalsOfRequest,
      "GET",
      { fieldMap: { value: "f-id" }, alsoPlainList: true },
    );
    await typedSearch(t, "Quay");
    // (The ListBox still reads every row — the collection's own load stays unfiltered: 250.)
    expect(totals().at(-1)).toBe("50");
    t.h.view.unmount();
  }, 120_000);
});
