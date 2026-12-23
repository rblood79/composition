import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  answerBody,
  answerSuffix,
} from "../../../../scripts/mock-query-server.mjs";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands/fields";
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
  { id: "f-loc", key: "loc", type: "string" },
  { id: "f-kids", key: "kids", type: "boolean" },
  { id: "f-lkids", key: "lkids", type: "boolean" },
];
// (Two hierarchies over one set of rows — assembly: E → P1 · P2; location: E → Q, L → P1. `kids` ·
//  `lkids` say whether a row has children in each.)
const ROWS = [
  { id: "E", name: "Eng", parent: null, loc: null, kids: true, lkids: true },
  { id: "L", name: "Lab", parent: null, loc: null, kids: false, lkids: true },
  { id: "P1", name: "Part1", parent: "E", loc: "L", kids: false, lkids: false },
  {
    id: "P2",
    name: "Part2",
    parent: "E",
    loc: null,
    kids: false,
    lkids: false,
  },
  { id: "Q", name: "Quad", parent: null, loc: "E", kids: false, lkids: false },
];

interface Seen {
  search: string;
  body?: Record<string, any>;
}

/** The location hierarchy's top request waits here while `hold.on`. */
const hold = { on: false, release: () => {} };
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
    if (hold.on && body?.childrenOf?.field === "loc" && !body.childrenOf.parent)
      await new Promise<void>((resolve) => (hold.release = resolve));
    if (body)
      return new Response(
        JSON.stringify({
          ...answerBody(rows, body),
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
        { parentId: "f-parent", hasChildren: "f-kids" },
        { parentId: "f-loc", hasChildren: "f-lkids" },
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

const FIELDS = [{ parentId: "f-parent" }, { parentId: "f-loc" }];

async function openSwitchTable(format?: Record<string, unknown>) {
  const t = await openTable(bodyEndpoint(format));
  const record = t.table();
  t.h.workspace.execute(
    setFields({
      targets: [t.h.workspace.positionOfRecord(record.id)!.target],
      props: { treeFields: { kind: "set", value: FIELDS } },
    }),
  );
  t.h.flush();
  await settle();
  return t;
}

describe("ADR-342 Decision 8 — one Table, several hierarchies", () => {
  it("treeBy asks the other hierarchy's rows; each hierarchy keeps its own open rows and answers", async () => {
    const seen = stubServer();
    const t = await openSwitchTable();
    const asked = () =>
      seen.flatMap((request) =>
        request.body ? [request.body.childrenOf] : [],
      );
    const names = () => t.rows().map((row) => `${row[0]}:${row[2]}`);
    // (The assembly — the binding's: tops E · L · Q — wait, Q has parent null: three tops.)
    expect(names()).toEqual(["1:Eng", "1:Lab", "1:Quad"]);
    await t.set({ expandedKeys: ["E"] });
    expect(names()).toEqual(["1:Eng", "2:Part1", "2:Part2", "1:Lab", "1:Quad"]);
    const before = asked().length;
    // The location hierarchy: its top rows (loc empty: E · L · P2), asked by `loc`.
    await t.set({ treeBy: "loc" });
    expect(asked().slice(before)[0]).toEqual({ field: "loc", parent: null });
    expect(names()).toEqual(["1:Eng", "1:Lab", "1:Part2"]);
    // Its open rows are its own: E is not open here although it is in the assembly.
    await t.set({ expandedKeys: ["E"] });
    expect(asked().slice(-1)[0]).toEqual({ field: "loc", parent: "E" });
    expect(names()).toEqual(["1:Eng", "2:Quad", "1:Lab", "1:Part2"]);
    // Back: the assembly's E is still open, and its answer is not the location's.
    await t.set({ treeBy: "parent" });
    expect(names()).toEqual(["1:Eng", "2:Part1", "2:Part2", "1:Lab", "1:Quad"]);
    expect(t.errors).not.toHaveBeenCalled();
    t.h.view.unmount();
  }, 120_000);

  it("a Table whose rows load whole indexes them by the hierarchy shown (no request names a hierarchy)", async () => {
    const seen = stubServer();
    const t = await openSwitchTable({ kind: "body" });
    expect(seen.every((request) => !request.body?.childrenOf)).toBe(true);
    const names = () => t.rows().map((row) => `${row[0]}:${row[2]}`);
    expect(names()).toEqual(["1:Eng", "1:Lab", "1:Quad"]);
    await t.set({ treeBy: "loc" });
    await t.set({ expandedKeys: ["L", "E"] });
    expect(names()).toEqual(["1:Eng", "2:Quad", "1:Lab", "2:Part1", "1:Part2"]);
    await t.set({ treeBy: "parent" });
    expect(names()).toEqual(["1:Eng", "1:Lab", "1:Quad"]);
    t.h.view.unmount();
  }, 120_000);

  it("a rule's treeBy (the runtime prop · a parent field id) shows that hierarchy; none shows the Table's own", async () => {
    stubServer();
    const t = await openSwitchTable({ kind: "body" });
    const names = () => t.rows().map((row) => `${row[0]}:${row[2]}`);
    act(() => t.h.session.tables.treeTable(t.table().id, "f-loc"));
    await settle();
    expect(names()).toEqual(["1:Eng", "1:Lab", "1:Part2"]);
    act(() => t.h.session.tables.treeTable(t.table().id, undefined));
    await settle();
    expect(names()).toEqual(["1:Eng", "1:Lab", "1:Quad"]);
    t.h.view.unmount();
  }, 120_000);

  it("the rows loaded are another hierarchy's top level until its own answers: no children are asked of them", async () => {
    const seen = stubServer();
    const t = await openSwitchTable();
    const asked = () =>
      seen.flatMap((request) =>
        request.body ? [request.body.childrenOf] : [],
      );
    hold.on = true;
    await t.set({ treeBy: "loc" });
    // (The location's top is on its way: the assembly's rows must not be taken as its top level.)
    await t.set({ expandedKeys: ["L"] });
    expect(
      asked().some((item) => item.field === "loc" && item.parent === "L"),
    ).toBe(false);
    hold.on = false;
    await act(async () => hold.release());
    await settle();
    expect(
      asked().some((item) => item.field === "loc" && item.parent === "L"),
    ).toBe(true);
    expect(t.rows().map((row) => `${row[0]}:${row[2]}`)).toEqual([
      "1:Eng",
      "1:Lab",
      "2:Part1",
      "1:Part2",
    ]);
    hold.on = false;
    t.h.view.unmount();
  }, 120_000);

  it("a hierarchy the Table does not list is not taken into its state", async () => {
    stubServer();
    const t = await openSwitchTable();
    await t.set({ treeBy: "name" });
    expect(t.h.session.tables.tableState(t.table().id).treeBy).toBeUndefined();
    t.h.view.unmount();
  }, 120_000);
});
