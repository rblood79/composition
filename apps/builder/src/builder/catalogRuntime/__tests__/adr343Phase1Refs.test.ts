import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  CollectionEntry,
  DataCollectionId,
  EntryId,
  NodeEntry,
  NodeId,
  ViewConditionGroup,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  addCollection,
  createPage,
  insertNodes,
} from "../../../../../../packages/shared/src/catalog/commands";
import {
  formatRuleValueRef,
  parseRuleValueRef,
  resolveRuleValue,
} from "../../../../../../packages/shared/src/interactions/valueRef";
import { catalogBindingQuery } from "../../../../../../packages/shared/src/catalog/runtime/viewQuery";
import { catalogCollectionTables } from "../catalogDataStore";
import { catalogBoundRows } from "../dataBinding";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-343 Phase 1 (G1) — a view's condition value reads the shown route (`!params.<name>`) and the
 * item around the list (`!row.<fieldId>`). Expected rows are written by hand from the two small
 * tables below: Engines e1 · e2, Parts (`engine` points at the engine's `id`) p1 p2 → e1, p3 → e2.
 */
const PAGE = "project:page:engine" as EntryId<"page">;
const PAGE_BODY = "project:node:engine-body" as NodeId;
const KEYED = "project:node:engine-keyed" as NodeId;
const PARTS_LIST = "project:node:parts-list" as NodeId;
const ENGINES = "data:collection:engines" as DataCollectionId;
const PARTS = "data:collection:parts" as DataCollectionId;

const engines: CollectionEntry = {
  kind: "collection",
  id: ENGINES,
  name: "Engines",
  schema: [
    { id: "f-eid", key: "id", type: "string" },
    { id: "f-ename", key: "name", type: "string" },
  ],
  mockData: [
    { id: "e1", name: "Alpha" },
    { id: "e2", name: "Beta" },
  ],
  useMockData: true,
};
const parts: CollectionEntry = {
  kind: "collection",
  id: PARTS,
  name: "Parts",
  schema: [
    { id: "f-pid", key: "id", type: "string" },
    { id: "f-pengine", key: "engine", type: "string" },
  ],
  mockData: [
    { id: "p1", engine: "e1" },
    { id: "p2", engine: "e1" },
    { id: "p3", engine: "e2" },
  ],
  useMockData: true,
};
const whereEngine = (value: string): ViewConditionGroup => ({
  id: "where",
  op: "and",
  items: [
    {
      id: "c",
      fields: [["data:field:f-pengine"]],
      op: "equals",
      value,
    },
  ],
});

describe("ADR-343 Phase 1 — the reference's grammar", () => {
  it("`!params` · `!row` parse and print back; a rule reads a param and never a row", () => {
    expect(parseRuleValueRef("!params.id")).toEqual({
      from: "params",
      name: "id",
      path: [],
    });
    expect(parseRuleValueRef("!row.f-eid.f-name")).toEqual({
      from: "row",
      field: "f-eid",
      path: ["f-name"],
    });
    for (const text of ["!params.id", "!row.f-eid", "!row.f-eid.f-name"])
      expect(formatRuleValueRef(parseRuleValueRef(text)!)).toBe(text);
    expect(resolveRuleValue("!params.id", { params: { id: "e1" } })).toEqual({
      ok: true,
      value: "e1",
    });
    expect(resolveRuleValue("!params.id", {}).ok).toBe(false);
    expect(resolveRuleValue("!row.f-eid", {}).ok).toBe(false);
  });
});

async function site() {
  const library = await buildCodeCatalogLibrary();
  const graph = new CatalogGraph(
    newCatalogProjectDocument({
      projectId: "project:project:phase1" as EntryId<"project">,
      name: "p",
    }),
    library,
  );
  const workspace = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, `phase1-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      root: {
        rows: (b, k) => catalogBoundRows(b, catalogCollectionTables(graph), k),
      },
    },
  );
  const home = graph.getEntry("project:node:home-body") as NodeEntry;
  workspace.execute(addCollection({ entry: engines }));
  workspace.execute(addCollection({ entry: parts }));
  workspace.execute(
    createPage({
      page: {
        kind: "page",
        id: PAGE,
        route: "/engines/:id",
        name: "Engine",
        children: [PAGE_BODY],
      },
      entries: [
        { ...home, id: PAGE_BODY, children: [], descendantOverrides: [] },
      ],
    }),
  );
  const insertAt = (
    parent: NodeId,
    entry: Partial<NodeEntry> & { id: NodeId },
  ) =>
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: parent },
        entries: [
          {
            kind: "node",
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
            ...entry,
          } as NodeEntry,
        ],
        rootIds: [entry.id],
        newId: workspace.newId,
      }),
    );
  const insert = (entry: Partial<NodeEntry> & { id: NodeId }) =>
    insertAt(PAGE_BODY, entry);
  // The page's one-item binding: the page shows an engine (a detail page — ADR-339).
  insert({
    id: KEYED,
    definitionId: catalogPaletteDefinitionId(library, "frame"),
    binding: { collectionId: ENGINES, fieldMap: {}, key: "{{ params.id }}" },
  });
  insert({
    id: PARTS_LIST,
    definitionId: catalogPaletteDefinitionId(library, "GridList"),
  });
  const bindParts = (view: ViewConditionGroup) =>
    workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: PARTS_LIST }],
        {
          collectionId: PARTS,
          fieldMap: {},
          view: { where: view },
        } as never,
        workspace.newId,
      ),
    );
  const shownParts = () =>
    [...workspace.root.domInputs.values()]
      .filter(
        (record) =>
          record.rowIndex !== undefined && record.sourceId !== undefined,
      )
      .map((record) => record.rowIndex)
      .sort();
  return { workspace, graph, library, insertAt, bindParts, shownParts };
}

describe("ADR-343 Phase 1 — the Canvas (사용자 결정 2: 표본 항목으로 거름)", () => {
  it("a detail page's `!params` reads its sample item (the first engine); the list follows it", async () => {
    const h = await site();
    h.bindParts(whereEngine("!params.id"));
    // The sample engine is e1: p1 · p2 (not p3).
    expect(h.shownParts()).toEqual([0, 1]);
  });

  it("`!row` with no row around reads the detail page's item (the sample engine on the Canvas)", async () => {
    const h = await site();
    h.bindParts(whereEngine("!row.f-eid"));
    expect(h.shownParts()).toEqual([0, 1]);
  });

  it("a page that is no detail page has no sample: the condition is skipped and the query says so", async () => {
    const h = await site();
    const query = catalogBindingQuery(
      h.graph,
      {
        collectionId: PARTS,
        fieldMap: {},
        view: { where: whereEngine("!params.id") },
      },
      "project:node:home-body" as NodeId,
      undefined,
      undefined,
      undefined,
      undefined,
      () => undefined,
    );
    expect(query?.values).toEqual({});
    expect(query?.sampled).toEqual({ read: [], skipped: ["!params.id"] });
  });
});

describe("ADR-343 Phase 1 — the Preview (a route is there)", () => {
  it("`!params` reads the route's value, names the `params` root, and a path into it follows", async () => {
    const h = await site();
    const binding = {
      collectionId: PARTS,
      fieldMap: {},
      view: { where: whereEngine("!params.id") },
    };
    const read = (id: string) =>
      catalogBindingQuery(h.graph, binding, PARTS_LIST, {
        projectVariables: () => [],
        params: () => ({ id }),
      });
    expect(read("e2")?.values).toEqual({ "!params.id": "e2" });
    expect(read("e2")?.names).toEqual(["params"]);
    // The rows the route reads: e2 owns p3 only.
    const rowsFor = (id: string) =>
      catalogBoundRows(
        { ...binding, query: read(id) } as never,
        catalogCollectionTables(h.graph),
      )!.map((row) => row.key);
    expect(rowsFor("e1")).toEqual(["p1", "p2"]);
    expect(rowsFor("e2")).toEqual(["p3"]);
    // No such param on this route: skipped, not an empty list (the view is broken, not empty).
    const none = catalogBindingQuery(h.graph, binding, PARTS_LIST, {
      projectVariables: () => [],
      params: () => ({ other: "x" }),
    });
    expect(none?.values).toEqual({});
  });

  it("`!row` reads the item around the list: two outer rows, two lists", async () => {
    const h = await site();
    const binding = {
      collectionId: PARTS,
      fieldMap: {},
      view: { where: whereEngine("!row.f-eid") },
    };
    const rowsAround = (id: string) =>
      catalogBoundRows(
        {
          ...binding,
          query: catalogBindingQuery(
            h.graph,
            binding,
            PARTS_LIST,
            undefined,
            undefined,
            undefined,
            { values: { id } },
          ),
        } as never,
        catalogCollectionTables(h.graph),
      )!.map((row) => row.key);
    expect(rowsAround("e1")).toEqual(["p1", "p2"]);
    expect(rowsAround("e2")).toEqual(["p3"]);
  });
});

describe("ADR-343 Phase 1 — a list inside a repeated row reads that row", () => {
  it("each engine row's nested parts list holds that engine's parts", async () => {
    const h = await site();
    const OUTER = "project:node:engines-list" as NodeId;
    const INNER = "project:node:inner-parts" as NodeId;
    h.insertAt(PAGE_BODY, {
      id: OUTER,
      definitionId: catalogPaletteDefinitionId(h.library, "GridList"),
    });
    h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: OUTER }],
        { collectionId: ENGINES, fieldMap: {} } as never,
        h.workspace.newId,
      ),
    );
    const item = (
      (h.graph.getEntry(OUTER) as NodeEntry).descendantOverrides.find(
        (override) => override.kind === "fillSlot",
      ) as { childIds: readonly NodeId[] }
    ).childIds.find(
      (id) => (h.graph.getEntry(id) as NodeEntry).repeat === true,
    );
    expect(item).toBeDefined();
    h.insertAt(item!, {
      id: INNER,
      definitionId: catalogPaletteDefinitionId(h.library, "GridList"),
    });
    h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: INNER }],
        {
          collectionId: PARTS,
          fieldMap: {},
          view: { where: whereEngine("!row.f-eid") },
        } as never,
        h.workspace.newId,
      ),
    );
    const inner = [...h.workspace.root.domInputs.values()].filter(
      (record) => record.sourceId === INNER,
    );
    // Two inner lists, one per engine row; each holds the parts of the engine around it.
    const keysOf = (record: (typeof inner)[number]) =>
      record.children
        .map((id) => h.workspace.root.domInputs.get(id))
        .filter((child) => child?.rowIndex !== undefined)
        .map((child) => String(child!.props.id));
    expect(inner.map(keysOf)).toEqual([["p1", "p2"], ["p3"]]);
  });
});
