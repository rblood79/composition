import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { catalogReferenceCountCommand } from "../viewAuthoring";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  CollectionEntry,
  DataCollectionId,
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  addCollection,
  createPage,
  insertNodes,
} from "../../../../../../packages/shared/src/catalog/commands";
import { catalogBindingQuery } from "../../../../../../packages/shared/src/catalog/runtime/viewQuery";
import { catalogBindingRef } from "../../../../../../packages/shared/src/catalog/runtime/dataBinding";
import { catalogCollectionTables } from "../catalogDataStore";
import { catalogBoundRows } from "../dataBinding";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-347 G1 (리뷰 Round 1 h1) — the relations a document already stores, read without an edit: a
 * related list (`equals` `!row.<key>`, written by 「관련 항목」) and 「참조하는 행 수」 (a view grouped by the
 * reference, a Text keyed by `{id}`). Written by hand: Engines e1 Alpha · e1 Alpha twin · e2 Beta (the
 * key `e1` is two rows'), Parts p1 p2 → e1, p3 → e2. A generic condition keeps its rows.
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
    { id: "e1", name: "Alpha twin" },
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
    { id: "f-pname", key: "name", type: "string" },
    {
      id: "f-pengine",
      key: "engine",
      type: "reference",
      reference: { collectionId: "engines", keyField: "f-eid" },
    },
  ],
  mockData: [
    { id: "p1", name: "Bolt", engine: "e1" },
    { id: "p2", name: "Nut", engine: "e1" },
    { id: "p3", name: "Gear", engine: "e2" },
  ],
  useMockData: true,
};

async function site(
  options: { rowsOf?: (id: string) => unknown[] | undefined } = {},
) {
  const library = await buildCodeCatalogLibrary();
  const graph = new CatalogGraph(
    newCatalogProjectDocument({
      projectId: "project:project:adr347" as EntryId<"project">,
      name: "p",
    }),
    library,
  );
  const workspace = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, `adr347-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      root: {
        rows: (b, k) =>
          catalogBoundRows(
            b,
            catalogCollectionTables(graph).map((table) => {
              const rows = options.rowsOf?.(table.id);
              return rows
                ? { ...table, mockData: rows as never, useMockData: true }
                : table;
            }),
            k,
          ),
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
  insertAt(PAGE_BODY, {
    id: KEYED,
    definitionId: catalogPaletteDefinitionId(library, "frame"),
    binding: { collectionId: ENGINES, fieldMap: {}, key: "{{ params.id }}" },
  });
  insertAt(PAGE_BODY, {
    id: PARTS_LIST,
    definitionId: catalogPaletteDefinitionId(library, "GridList"),
  });
  const shownParts = () =>
    [...workspace.root.domInputs.values()]
      .filter(
        (record) =>
          record.rowIndex !== undefined && record.sourceId !== undefined,
      )
      .map((record) => record.rowIndex)
      .sort();
  return { workspace, graph, library, insertAt, shownParts };
}

const OUTER = "project:node:engines-list" as NodeId;
const INNER = "project:node:inner-parts" as NodeId;

async function engineList() {
  const h = await site();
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
  ).childIds.find((id) => (h.graph.getEntry(id) as NodeEntry).repeat === true);
  return { ...h, item: item! };
}
/** The row indexes each outer row's inner list shows, in the outer rows' order. */
const innerRows = (h: Awaited<ReturnType<typeof engineList>>) =>
  [...h.workspace.root.domInputs.values()]
    .filter((record) => record.sourceId === INNER)
    .map((record) =>
      record.children
        .map((id) => h.workspace.root.domInputs.get(id))
        .filter((child) => child?.rowIndex !== undefined)
        .map((child) => child!.rowIndex),
    );

describe("ADR-347 — a related list stored by 「관련 항목」", () => {
  it("an engine whose key is two rows' lists no part; one row's key lists its own", async () => {
    const h = await engineList();
    h.insertAt(h.item, {
      id: INNER,
      definitionId: catalogPaletteDefinitionId(h.library, "GridList"),
    });
    h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: INNER }],
        catalogBindingRef({
          source: "dataTable",
          collectionId: "parts",
          name: "Parts",
          related: { fieldId: "f-pengine", rowFieldId: "f-eid" },
        })!,
        h.workspace.newId,
      ),
    );
    // (Alpha · Alpha twin share e1 — no part is either's; Beta has p3. Before: [0, 1] · [0, 1] · [0] — row indexes in each list.)
    expect(innerRows(h)).toEqual([[], [], [0]]);
  });

  it("a user's own condition on the same field keeps its rows (it is no relation)", async () => {
    const h = await engineList();
    h.insertAt(h.item, {
      id: INNER,
      definitionId: catalogPaletteDefinitionId(h.library, "GridList"),
    });
    h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: INNER }],
        {
          collectionId: PARTS,
          fieldMap: {},
          view: {
            where: {
              id: "where",
              op: "and",
              items: [
                {
                  id: "mine",
                  fields: [["data:field:f-pengine"]],
                  op: "equals",
                  value: "e1",
                },
              ],
            },
          },
        } as never,
        h.workspace.newId,
      ),
    );
    expect(innerRows(h)).toEqual([
      [0, 1],
      [0, 1],
      [0, 1],
    ]);
  });
});

describe("ADR-347 — 「참조하는 행 수」 stored by its command", () => {
  it("an engine whose key is two rows' shows no count; one row's key its own", async () => {
    const h = await engineList();
    h.workspace.execute(
      catalogReferenceCountCommand(
        h.graph,
        {
          listId: OUTER,
          from: {
            collectionId: "parts",
            collectionName: "Parts",
            field: { id: "f-pengine", key: "engine", type: "reference" },
          },
          keyField: { id: "f-eid", key: "id" },
          text: "parts {count}",
        },
        h.workspace.newId,
      ).command,
    );
    const texts = [...h.workspace.root.domInputs.values()]
      .filter((record) => typeof record.props?.children === "string")
      .map((record) => String(record.props.children))
      .filter((text) => text.startsWith("parts"));
    // (Before: parts 2 · parts 2 · parts 1.)
    expect(texts).toEqual(["parts ", "parts ", "parts 1"]);
  });
});
