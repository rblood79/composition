import { act } from "@testing-library/react";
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
  { id: "f-status", key: "status", type: "string" },
];
// (R is not a match · its child C is: a per-level WHERE would never reach C. Z has no match below.)
const ROWS = [
  { id: "R", name: "Root", parent: null, kids: true, type: "t", status: "s" },
  { id: "Z", name: "Zed", parent: null, kids: true, type: "t", status: "s" },
  {
    id: "C",
    name: "BadPart",
    parent: "R",
    kids: false,
    type: "t",
    status: "s",
  },
  { id: "D", name: "Dull", parent: "R", kids: false, type: "t", status: "s" },
  { id: "Y", name: "Yard", parent: "Z", kids: false, type: "t", status: "s" },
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
) {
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
      JSON.stringify({ items: answer.items, total: pool.length }),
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

describe("ADR-342 §4.2 — a condition on a server-run tree (treeFilter)", () => {
  /** A search waits 300 ms for its request (the newest text wins). */
  const typed = () =>
    act(async () => {
      await new Promise((r) => setTimeout(r, 350));
    });
  const asked = (seen: Seen[]) =>
    seen.flatMap((request) => (request.body ? [request.body] : []));

  it("treeFilter declared: the search rides every level's request — the match's ancestor shows, the rest does not", async () => {
    const seen = stubServer();
    const t = await openTable(
      bodyEndpoint({ kind: "body", childRows: true, treeFilter: true }),
    );
    expect(
      t.h.session.tables.tableSliceServable(t.table().id, "search"),
    ).toEqual({ accepts: "whole" });
    expect(t.rows().map((row) => row[2])).toEqual(["Root", "Zed"]);
    await t.set({ search: "Bad" });
    await typed();
    await settle();
    // The top level's request names the condition beside childrenOf (the server keeps R only: its
    // child C matches). Z is gone, R says it has children.
    const last = asked(seen).at(-1)!;
    expect(last.childrenOf).toEqual({ field: "parent", parent: null });
    expect(last.where).toBeTruthy();
    expect(t.rows()).toEqual([["1", "false", "Root"]]);
    // Open R: the children request carries the same condition — D (no match) is not there.
    await t.set({ expandedKeys: ["R"] });
    const child = asked(seen).at(-1)!;
    expect(child.childrenOf).toEqual({ field: "parent", parent: "R" });
    expect(child.where).toEqual(last.where);
    expect(t.rows().map((row) => `${row[0]}:${row[2]}`)).toEqual([
      "1:Root",
      "2:BadPart",
    ]);
    // Clearing the search asks the unfiltered levels again, and the held answers of the filtered
    // query are not shown for them.
    await t.set({ search: "" });
    await typed();
    await settle();
    expect(t.rows().map((row) => `${row[0]}:${row[2]}`)).toEqual([
      "1:Root",
      "2:BadPart",
      "2:Dull",
      "1:Zed",
    ]);
    expect(asked(seen).at(-1)!.where).toBeUndefined();
    t.h.view.unmount();
  }, 120_000);

  it("no treeFilter: the search is not accepted by the server-run tree (treeNoFilter)", async () => {
    const seen = stubServer();
    const t = await openTable(bodyEndpoint());
    expect(
      t.h.session.tables.tableSliceServable(t.table().id, "search"),
    ).toEqual({ accepts: "none", reason: "treeNoFilter" });
    expect(asked(seen).every((request) => !request.where)).toBe(true);
    t.h.view.unmount();
  }, 120_000);
  it("the sort rides every level's request — the top and a parent's children (the siblings' order is the server's)", async () => {
    const seen = stubServer();
    const t = await openTable(
      bodyEndpoint({ kind: "body", childRows: true, treeFilter: true }),
    );
    await t.set({ sort: [{ column: "name", direction: "descending" }] });
    await t.set({ expandedKeys: ["R"] });
    const levels = asked(seen).filter((body) => body.childrenOf);
    const top = levels
      .filter((body) => body.childrenOf.parent === null)
      .at(-1)!;
    const child = levels
      .filter((body) => body.childrenOf.parent === "R")
      .at(-1)!;
    expect(top.sort).toEqual({ field: "name", direction: "descending" });
    expect(child.sort).toEqual({ field: "name", direction: "descending" });
    // (Zed before Root at the top; Leaf-like order under R is the server's: Dull before BadPart.)
    expect(t.rows().map((row) => row[2])).toEqual([
      "Zed",
      "Root",
      "Dull",
      "BadPart",
    ]);
    t.h.view.unmount();
  }, 120_000);
});
