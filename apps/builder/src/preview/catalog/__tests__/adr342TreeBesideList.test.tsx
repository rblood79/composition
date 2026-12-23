import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { answerBody } from "../../../../scripts/mock-query-server.mjs";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";
import { roles, withHierarchies } from "./support/hierarchy";

/**
 * ADR-342 §4.3 · ADR-325 Decision 6 (user decision 2026-12-14) — a Tree a server answers by parent
 * keeps asking by parent when another list reads the same collection: its top level is a request of
 * its own (a view list), the other list reads the collection's own load. Neither takes the other's
 * rows: the plain list never sees the top level alone as the whole (ADR-342 판독 H1), the Tree never
 * builds its hierarchy from the plain list's page.
 *
 * Hierarchy (parent): E → M1 · M2, M1 → P1, X alone. Location (loc): R → E · X. The rows are listed so
 * that a plain page of two (E · M1) is not the top level. The mock query server is the oracle.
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
  { id: "f-loc", key: "loc", type: "string" },
  { id: "f-lkids", key: "lkids", type: "boolean" },
];
const ROWS = [
  { id: "E", name: "Eng", parent: null, kids: true, loc: "R", lkids: false },
  { id: "M1", name: "Mid1", parent: "E", kids: true, loc: null, lkids: false },
  { id: "X", name: "Xtra", parent: null, kids: false, loc: "R", lkids: false },
  { id: "M2", name: "Mid2", parent: "E", kids: false, loc: null, lkids: false },
  {
    id: "P1",
    name: "Part1",
    parent: "M1",
    kids: false,
    loc: null,
    lkids: false,
  },
  { id: "R", name: "Room", parent: null, kids: false, loc: null, lkids: true },
];

/** A server that pages a plain load by two (with a cursor) and answers `childrenOf` by parent (a level whole). */
function stubServer() {
  const asked: unknown[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    if (!body?.childrenOf) {
      asked.push("plain");
      const at = Number(url.searchParams.get("cursor") ?? 0);
      return Response.json({
        items: ROWS.slice(at, at + 2),
        total: ROWS.length,
        ...(at + 2 < ROWS.length ? { cursor: String(at + 2) } : {}),
      });
    }
    asked.push({
      field: body.childrenOf.field,
      parent: body.childrenOf.parent,
    });
    return Response.json({ ...answerBody(ROWS, body), treeCount: ROWS.length });
  });
  return asked;
}

const data = (
  responseMapping: Record<string, unknown>,
  builderRows?: readonly unknown[],
) => ({
  collections: [
    {
      id: "parts",
      name: "Parts",
      schema: SCHEMA,
      keyField: "f-id",
      mockData: [],
      ...(builderRows ? { runtimeData: builderRows } : {}),
      useMockData: false,
    },
  ],
  apiEndpoints: [
    {
      id: "list",
      name: "listParts",
      baseUrl: "https://api.example.test",
      method: "POST",
      path: "/parts",
      targetCollection: "Parts",
      querySerialization: { kind: "body", pageSize: 10, childRows: true },
      responseMapping: {
        dataPath: "items",
        keysUnique: true,
        ...responseMapping,
      },
    },
  ],
});
/** A server's own load that pages (the session's to load). */
const SESSION_LOADED = { totalPath: "total", cursorPath: "cursor" };

async function open(
  endpoint: Record<string, unknown>,
  /** The second reader: a plain list, or a Tree of the location hierarchy. */
  second: "list" | "locTree",
) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(
    second === "list" ? ["Tree", "GridList"] : ["Tree", "Tree"],
  );
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      variables: [],
      ...withHierarchies(endpoint, [
        { parentId: "f-parent", hasChildren: "f-kids" },
        { parentId: "f-loc", hasChildren: "f-lkids" },
      ]),
    } as never);
  });
  const [tree, other] = h.ids as [NodeId, NodeId];
  const bind = (id: NodeId, fieldMap: Record<string, string>) =>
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
  bind(tree, { parentId: "f-parent", hasChildren: "f-kids", value: "f-id" });
  bind(
    other,
    second === "list"
      ? { value: "f-id", label: "f-name" }
      : { parentId: "f-loc", hasChildren: "f-lkids", value: "f-id" },
  );
  h.flush();
  await settle();
  /** A tree's rows: level · expanded · text. */
  const treeRows = (id: NodeId) =>
    [
      ...h.view.container.querySelectorAll(
        `[data-catalog-id*="${id}"] [role="row"]`,
      ),
    ]
      .filter(
        (row) =>
          row.getAttribute("aria-level") &&
          (row as HTMLElement).style.display !== "none",
      )
      .map((row) =>
        [
          row.getAttribute("aria-level"),
          row.getAttribute("aria-expanded"),
          (row.textContent ?? "").trim().slice(0, 5),
        ].join(":"),
      );
  const listRows = () =>
    [
      ...h.view.container.querySelectorAll(
        `[data-catalog-id*="${other}"] [role="row"]`,
      ),
    ]
      .map((row) => (row.textContent ?? "").trim())
      .filter((text) => text && !text.startsWith("Load"));
  const expand = async (id: NodeId, text: string) => {
    const row = [
      ...h.view.container.querySelectorAll(
        `[data-catalog-id*="${id}"] [role="row"]`,
      ),
    ].find((item) => (item.textContent ?? "").includes(text))!;
    act(() =>
      (row.querySelector('button[slot="chevron"]') as HTMLElement).click(),
    );
    await settle();
  };
  return { h, tree, other, treeRows, listRows, expand };
}

describe("ADR-342 · 325 — a served Tree beside another reader of the same collection", () => {
  it("a session-loaded endpoint: the plain list reads its own page, the Tree asks its top level and a parent's children", async () => {
    const asked = stubServer();
    const t = await open(data(SESSION_LOADED), "list");
    // The plain list: the collection's own first page (E · M1) — never the Tree's top level.
    expect(t.listRows()).toEqual(["Eng", "Mid1"]);
    // The Tree: its own top request; E says it has children.
    expect(asked).toContainEqual({
      field: "parent",
      parent: null,
    });
    expect(t.treeRows(t.tree)).toEqual(["1:false:Eng", "1::Xtra", "1::Room"]);
    await t.expand(t.tree, "Eng");
    expect(asked).toContainEqual({
      field: "parent",
      parent: "E",
    });
    expect(t.treeRows(t.tree)).toEqual([
      "1:true:Eng",
      "2:false:Mid1",
      "2::Mid2",
      "1::Xtra",
      "1::Room",
    ]);
    expect(t.listRows()).toEqual(["Eng", "Mid1"]);
    t.h.view.unmount();
  }, 120_000);

  it("a Builder-loaded endpoint (every row the Builder sent): the list shows them all, the Tree still asks by parent", async () => {
    const asked = stubServer();
    const t = await open(data({ totalPath: "total" }, ROWS), "list");
    expect(t.listRows()).toEqual(ROWS.map((row) => row.name));
    expect(t.treeRows(t.tree)).toEqual(["1:false:Eng", "1::Xtra", "1::Room"]);
    await t.expand(t.tree, "Eng");
    expect(asked).toContainEqual({
      field: "parent",
      parent: "E",
    });
    expect(t.treeRows(t.tree)).toEqual([
      "1:true:Eng",
      "2:false:Mid1",
      "2::Mid2",
      "1::Xtra",
      "1::Room",
    ]);
    t.h.view.unmount();
  }, 120_000);

  it("two hierarchies of one collection: each Tree asks its own top level and shows its own rows", async () => {
    const asked = stubServer();
    const t = await open(data(SESSION_LOADED), "locTree");
    expect(asked).toContainEqual({
      field: "parent",
      parent: null,
    });
    expect(asked).toContainEqual({
      field: "loc",
      parent: null,
    });
    // parent: E · X · R are tops (R has no parent); loc: M1 · M2 · P1 · R have no location.
    expect(t.treeRows(t.tree)).toEqual(["1:false:Eng", "1::Xtra", "1::Room"]);
    expect(t.treeRows(t.other)).toEqual([
      "1::Mid1",
      "1::Mid2",
      "1::Part1",
      "1:false:Room",
    ]);
    t.h.view.unmount();
  }, 120_000);
});
