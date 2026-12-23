import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { answerBody } from "../../../../scripts/mock-query-server.mjs";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";
import { roles, withHierarchies } from "./support/hierarchy";

/**
 * ADR-342 Decision 9 (Phase 5) — a bound Tree is a list a server answers by parent: its rows are the
 * top level, a row that says it has children is expandable (`hasChildItems`) and opening it asks that
 * parent's children. The mock query server is the independent oracle (`answerBody`).
 *
 * Hierarchy: E → M1 · M2, M1 → P1, X alone. Rows say whether they have children (`kids`).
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
];
const ROWS = [
  { id: "E", name: "Eng", parent: null, kids: true },
  { id: "X", name: "Xtra", parent: null, kids: false },
  { id: "M1", name: "Mid1", parent: "E", kids: true },
  { id: "M2", name: "Mid2", parent: "E", kids: false },
  { id: "P1", name: "Part1", parent: "M1", kids: false },
];

/** Answers wait here while `hold.on` — the moment between a chevron and its children. */
const hold = { on: false, release: () => {} };
function stubServer(rows: readonly Record<string, unknown>[] = ROWS) {
  const seen: { search: string; body?: Record<string, any> }[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    seen.push({ search: decodeURIComponent(url.search), body });
    // (No body: the collection's own first load — a plain page of two rows, then its end.)
    if (!body) {
      const at = Number(url.searchParams.get("cursor") ?? 0);
      return new Response(
        JSON.stringify({
          items: rows.slice(at, at + 2),
          total: rows.length,
          ...(at + 2 < rows.length ? { cursor: String(at + 2) } : {}),
        }),
        { headers: { "content-type": "application/json" } },
      );
    }
    if (hold.on && body.childrenOf?.parent)
      await new Promise<void>((resolve) => (hold.release = resolve));
    return new Response(
      JSON.stringify({ ...answerBody(rows, body), treeCount: rows.length }),
      { headers: { "content-type": "application/json" } },
    );
  });
  return seen;
}

const data = (format: Record<string, unknown>) => ({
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
      method: "POST",
      path: "/parts",
      targetCollection: "Parts",
      querySerialization: { pageSize: 2, ...format },
      responseMapping: {
        dataPath: "items",
        totalPath: "total",
        cursorPath: "cursor",
        keysUnique: true,
      },
    },
  ],
});

async function openTree(
  endpoint: Record<string, unknown>,
  fieldMap: Record<string, string> = {
    parentId: "f-parent",
    hasChildren: "f-kids",
    value: "f-id",
  },
) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(["Tree"]);
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      variables: [],
      ...withHierarchies(endpoint, [
        { parentId: fieldMap.parentId, hasChildren: fieldMap.hasChildren },
      ]),
    } as never);
  });
  h.workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id: h.ids[0] as NodeId }],
      catalogBindingRef({
        source: "dataTable",
        collectionId: "parts",
        name: "Parts",
        fieldMap: roles(fieldMap),
      } as never)!,
    ),
  );
  h.flush();
  await settle();
  /** The tree's rows: level · expanded · text. */
  const rows = () =>
    [...h.view.container.querySelectorAll('[role="row"], [role="treeitem"]')]
      .filter((row) => row.getAttribute("aria-level"))
      .map((row) => [
        row.getAttribute("aria-level"),
        row.getAttribute("aria-expanded"),
        (row.textContent ?? "").trim().slice(0, 8),
      ]);
  const open = async (text: string) => {
    const row = [
      ...h.view.container.querySelectorAll('[role="row"], [role="treeitem"]'),
    ].find((item) => (item.textContent ?? "").includes(text))!;
    const chevron = row.querySelector('button[slot="chevron"]') as HTMLElement;
    act(() => chevron.click());
    await settle();
  };
  return { h, rows, open, errors };
}

describe("ADR-342 Decision 9 — a Tree a server answers by parent", () => {
  it("body · childRows: the top level first, a parent's children when its chevron opens", async () => {
    const seen = stubServer();
    const t = await openTree(data({ kind: "body", childRows: true }));
    const asked = () =>
      seen.flatMap((request) =>
        request.body ? [request.body.childrenOf] : [],
      );
    // (Top level only — E and X, with E expandable though its children are on no loaded page.)
    expect(asked()).toEqual([{ field: "parent", parent: null }]);
    expect(t.rows()).toEqual([
      ["1", "false", "Eng"],
      ["1", null, "Xtra"],
    ]);
    await t.open("Eng");
    expect(asked().slice(1)).toEqual([{ field: "parent", parent: "E" }]);
    expect(t.rows().map((row) => `${row[0]}:${row[2]}`)).toEqual([
      "1:Eng",
      "2:Mid1",
      "2:Mid2",
      "1:Xtra",
    ]);
    // M1 says it has children, M2 does not: one more request, for M1.
    await t.open("Mid1");
    expect(asked().slice(2)).toEqual([{ field: "parent", parent: "M1" }]);
    expect(t.rows().map((row) => `${row[0]}:${row[2]}`)).toEqual([
      "1:Eng",
      "2:Mid1",
      "3:Part1",
      "2:Mid2",
      "1:Xtra",
    ]);
    expect(t.errors).not.toHaveBeenCalled();
    t.h.view.unmount();
  }, 120_000);

  it("marks a mismatched child on the Tree parent", async () => {
    stubServer();
    const t = await openTree(data({ kind: "body", childRows: true }));
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({
        items: [{ id: "bad", name: "WrongChild", parent: "X", kids: false }],
        total: 1,
      }),
    );
    await t.open("Eng");
    expect(t.h.view.container.textContent).not.toContain("WrongChild");
    expect(t.h.view.container.textContent).toMatch(/Eng.*(hierarchy|계층)/);
    t.h.view.unmount();
  });

  it("while a parent's children are on their way no empty item is drawn — the stand-in child is hidden", async () => {
    stubServer();
    const t = await openTree(data({ kind: "body", childRows: true }));
    hold.on = true;
    await t.open("Eng");
    const visible = () =>
      [...t.h.view.container.querySelectorAll('[role="row"]')]
        .filter(
          (row) =>
            row.getAttribute("aria-level") &&
            (row as HTMLElement).style.display !== "none",
        )
        .map((row) => (row.textContent ?? "").trim().slice(0, 8));
    expect(visible()).toEqual(["Eng", "Xtra"]);
    hold.on = false;
    await act(async () => hold.release());
    await settle();
    expect(visible()).toEqual(["Eng", "Mid1", "Mid2", "Xtra"]);
    t.h.view.unmount();
  }, 120_000);

  it("no child declaration: every page loads and the tree is built here — a child on a later page is under its parent (HC1, HC5)", async () => {
    const seen = stubServer();
    const t = await openTree(data({ kind: "body" }));
    expect(seen.every((request) => !request.body?.childrenOf)).toBe(true);
    // (Pages of two rows: 5 rows = 3 pages — the pages after the first came, none was left out.)
    expect(seen.length).toBeGreaterThanOrEqual(3);
    expect(t.rows()).toEqual([
      ["1", "false", "Eng"],
      ["1", null, "Xtra"],
    ]);
    await t.open("Eng");
    expect(t.rows().map((row) => `${row[0]}:${row[2]}`)).toEqual([
      "1:Eng",
      "2:Mid1",
      "2:Mid2",
      "1:Xtra",
    ]);
    t.h.view.unmount();
  }, 120_000);
});
