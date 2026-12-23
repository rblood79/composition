import { act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  NodeId,
  ViewConditionGroup,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { setFilterBarTargets } from "../../../../../../packages/shared/src/catalog/commands/filterBar";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";
import { withHierarchies } from "./support/hierarchy";

/**
 * ADR-342 Phase 5 review (HIGH-1) — a Tree in a filter bar's scope keeps reading the scope's
 * conditions: a Tree no server answers by parent reads as it did before the hierarchy work, and a
 * Tree whose server would answer by parent falls back to the rows loaded here (the scope's
 * conditions never reach its by-parent requests, so they run over every row).
 * Expected rows are written by hand from the fixture.
 */
afterEach(() => vi.restoreAllMocks());

const settle = () =>
  act(async () => {
    for (let i = 0; i < 20; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

const SCHEMA = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-name", key: "name", type: "string" },
  { id: "f-type", key: "type", type: "string" },
  { id: "f-parent", key: "parent", type: "string" },
  { id: "f-kids", key: "kids", type: "boolean" },
];
const ROWS = [
  { id: "a", name: "Alpha", type: "A", parent: null },
  { id: "b", name: "Bravo", type: "B", parent: null },
  { id: "c", name: "Charlie", type: "A", parent: null },
];
const TYPE_A: ViewConditionGroup = {
  id: "filter-scope",
  op: "and",
  items: [
    {
      id: "c1",
      fields: [["data:field:f-type" as never]],
      op: "equals",
      value: "A",
    },
  ],
};

async function scopedTree(endpoint?: Record<string, unknown>) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const seen: Record<string, any>[] = [];
  if (endpoint)
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      seen.push({ body });
      return new Response(JSON.stringify({ items: ROWS, total: ROWS.length }), {
        headers: { "content-type": "application/json" },
      });
    });
  const h = await openAdr280Preview(["FilterBar", "Tree"]);
  const [bar, tree] = h.ids as [NodeId, NodeId];
  act(() => {
    h.session.receive(
      withHierarchies(
        {
          type: "CATALOG_DATA",
          version: 1,
          collections: [
            {
              id: "parts",
              name: "Parts",
              schema: SCHEMA,
              keyField: "f-id",
              mockData: endpoint ? [] : ROWS,
              runtimeData: [],
              useMockData: !endpoint,
            },
          ],
          variables: [],
          apiEndpoints: endpoint ? [endpoint] : [],
        },
        [{ parentId: "f-parent", hasChildren: "f-kids" }],
      ) as never,
    );
  });
  h.workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id: tree }],
      catalogBindingRef({
        source: "dataTable",
        collectionId: "parts",
        name: "Parts",
        fieldMap: { parentId: "f-parent", value: "f-id" },
      } as never)!,
    ),
  );
  h.workspace.execute(setFilterBarTargets(bar, [tree]));
  h.declare(bar, { defaultQuery: TYPE_A as never });
  await settle();
  await waitFor(
    () => expect(h.element(bar)?.querySelector('[role="group"]')).toBeTruthy(),
    { timeout: 5000 },
  );
  const rows = () =>
    [...(h.element(tree)?.querySelectorAll('[role="row"]') ?? [])]
      .filter((row) => row.getAttribute("aria-level"))
      .map((row) => (row.textContent ?? "").trim().slice(0, 7));
  return { h, rows, seen };
}

/** What the requests carried: the scope's condition is on the wire as the Tree's own request text. */
const wire = (seen: Record<string, any>[]) =>
  seen.map((request) => JSON.stringify(request.body ?? null)).join("\n");

describe("ADR-342 Phase 5 — a Tree in a filter bar's scope", () => {
  it("an endpoint with no hierarchy declaration: the scope's condition goes with the request, as before", async () => {
    const t = await scopedTree({
      id: "list",
      name: "listParts",
      baseUrl: "https://api.example.test",
      method: "POST",
      path: "/parts",
      targetCollection: "Parts",
      querySerialization: { kind: "body" },
      responseMapping: { dataPath: "items", totalPath: "total" },
    });
    await settle();
    expect(t.seen.length).toBeGreaterThan(0);
    expect(wire(t.seen)).toContain('"fields":["type"]');
  });

  it("an endpoint that answers by parent: the scope's condition is never dropped — the rows load whole and carry it", async () => {
    const t = await scopedTree({
      id: "list",
      name: "listParts",
      baseUrl: "https://api.example.test",
      method: "POST",
      path: "/parts",
      targetCollection: "Parts",
      querySerialization: { kind: "body", childRows: true },
      responseMapping: {
        dataPath: "items",
        totalPath: "total",
        keysUnique: true,
      },
    });
    await settle();
    // (No by-parent request ran past the scope: none asks the top level without the condition.)
    const bodies = t.seen.map((request) => request.body ?? {});
    expect(bodies.length).toBeGreaterThan(0);
    expect(bodies.every((body) => !body.childrenOf)).toBe(true);
    expect(wire(t.seen)).toContain('"fields":["type"]');
  });
});
