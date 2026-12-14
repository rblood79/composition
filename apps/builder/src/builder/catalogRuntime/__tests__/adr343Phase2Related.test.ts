import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import * as comparison from "../../../../../../packages/shared/src/collections/view/comparison";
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
import { relatedCollectionsOf } from "../../../../../../packages/shared/src/collections/relatedCollections";
import { catalogCollectionTables } from "../catalogDataStore";
import { catalogBoundRows } from "../dataBinding";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-343 Phase 2 (G2) — the related list: 「관련 항목」 connects a list to the collection whose
 * reference points at the item around it (one command, one Undo), a related list inside a repeated
 * row reads the child table once, and a reference holds one value per cell. Expected rows are
 * written by hand: Engines e1 · e2, Parts p1 p2 → e1, p3 → e2 (`engine` is a reference to `id`).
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
      projectId: "project:project:phase2" as EntryId<"project">,
      name: "p",
    }),
    library,
  );
  const workspace = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, `phase2-${Math.random()}`),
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

const schemas = (graph: CatalogGraph) =>
  catalogCollectionTables(graph).map((table) => ({
    id: table.id,
    name: table.name,
    schema: table.schema as never,
  }));

describe("ADR-343 Phase 2 — the related lists of a collection", () => {
  it("lists the referencing fields, named by `inverseLabel`, the collection, or collection · field", async () => {
    const h = await site();
    const engine = schemas(h.graph).find((table) => table.id === "engines")!;
    expect(relatedCollectionsOf(schemas(h.graph), engine)).toEqual([
      {
        collectionId: "parts",
        collectionName: "Parts",
        field: { id: "f-pengine", key: "engine" },
        keyFieldId: "f-eid",
        name: "Parts",
      },
    ]);
    const withLabel = schemas(h.graph).map((table) =>
      table.id === "parts"
        ? {
            ...table,
            schema: (table.schema as never as { id: string }[]).map((field) =>
              field.id === "f-pengine"
                ? {
                    ...field,
                    reference: {
                      collectionId: "engines",
                      keyField: "f-eid",
                      inverseLabel: "부품",
                    },
                  }
                : field,
            ),
          }
        : table,
    );
    expect(
      relatedCollectionsOf(withLabel as never, engine as never).map(
        (item) => item.name,
      ),
    ).toEqual(["부품"]);
    // Two references to the target from one collection are told apart by their field.
    const twice = [
      ...schemas(h.graph),
      {
        id: "swaps",
        name: "Swaps",
        schema: [
          {
            id: "f-a",
            key: "from",
            label: "From",
            type: "reference",
            reference: { collectionId: "engines", keyField: "f-eid" },
          },
          {
            id: "f-b",
            key: "to",
            label: "To",
            type: "reference",
            reference: { collectionId: "engines", keyField: "f-eid" },
          },
        ] as never,
      },
    ];
    expect(
      relatedCollectionsOf(twice as never, engine as never).map(
        (item) => item.name,
      ),
    ).toEqual(["Parts", "Swaps · From", "Swaps · To"]);
  });
});

describe("ADR-343 Phase 2 — 「관련 항목」 is one command", () => {
  it("connects the list with 「that field = the item around」, in one step the Undo takes back", async () => {
    const h = await site();
    const ref = catalogBindingRef({
      source: "dataTable",
      collectionId: "parts",
      name: "Parts",
      related: { fieldId: "f-pengine", rowFieldId: "f-eid" },
    });
    h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: PARTS_LIST }],
        ref!,
        h.workspace.newId,
      ),
    );
    const binding = (h.graph.getEntry(PARTS_LIST) as NodeEntry).binding!;
    expect(binding.collectionId).toBe(PARTS);
    expect(binding.view?.where.items).toEqual([
      {
        id: "related",
        fields: [["data:field:f-pengine"]],
        op: "equals",
        value: "!row.f-eid",
      },
    ]);
    // The detail page's sample item is e1: its parts (not p3). Nothing else is stored.
    expect(h.shownParts()).toEqual([0, 1]);
    expect(JSON.stringify(h.graph.getEntry(PARTS_LIST))).not.toContain(
      '"related":{',
    );
    h.workspace.undo();
    expect((h.graph.getEntry(PARTS_LIST) as NodeEntry).binding).toBeUndefined();
  });
});

describe("ADR-343 Phase 2 — a reference holds one value per cell", () => {
  it("refuses a reference on a nested field (an array's child) and keeps `inverseLabel`", async () => {
    const h = await site();
    const nested: CollectionEntry = {
      kind: "collection",
      id: "data:collection:nested" as DataCollectionId,
      name: "Nested",
      schema: [
        {
          id: "f-list",
          key: "list",
          type: "array",
          children: [
            {
              id: "f-inner",
              key: "inner",
              type: "reference",
              reference: { collectionId: "engines", keyField: "f-eid" },
            },
          ],
        },
      ],
      mockData: [],
      useMockData: true,
    };
    expect(() => h.workspace.execute(addCollection({ entry: nested }))).toThrow(
      /children\[0\]\.reference/,
    );
    const labelled: CollectionEntry = {
      ...nested,
      id: "data:collection:labelled" as DataCollectionId,
      schema: [
        {
          id: "f-ref",
          key: "ref",
          type: "reference",
          reference: {
            collectionId: "engines",
            keyField: "f-eid",
            inverseLabel: "관련",
          },
        },
      ],
    };
    h.workspace.execute(addCollection({ entry: labelled }));
    const saved = h.graph.getEntry(
      "data:collection:labelled" as never,
    ) as CollectionEntry;
    expect(saved.schema[0]!.reference).toEqual({
      collectionId: "engines",
      keyField: "f-eid",
      inverseLabel: "관련",
    });
  });
});

describe("ADR-343 Phase 2 — a related list in a repeated row reads the child table once", () => {
  it("100 engine rows × 1,000 parts: each row's list holds its 10 parts, the parts are read about once", async () => {
    const ENGINE_COUNT = 100;
    const PART_COUNT = 1000;
    const counted = Array.from({ length: PART_COUNT }, (_, at) => ({
      id: `p${at}`,
      engine: `e${at % ENGINE_COUNT}`,
    }));
    const manyEngines = Array.from({ length: ENGINE_COUNT }, (_, at) => ({
      id: `e${at}`,
      name: `Engine ${at}`,
    }));
    const h = await site({
      rowsOf: (id) =>
        id === "parts" ? counted : id === "engines" ? manyEngines : undefined,
    });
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
    h.insertAt(item!, {
      id: INNER,
      definitionId: catalogPaletteDefinitionId(h.library, "GridList"),
    });
    const judged = vi.spyOn(comparison, "viewCompare");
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
    const inner = [...h.workspace.root.domInputs.values()].filter(
      (record) => record.sourceId === INNER,
    );
    expect(inner).toHaveLength(ENGINE_COUNT);
    for (const record of inner) {
      const keys = record.children
        .map((id) => h.workspace.root.domInputs.get(id))
        .filter((child) => child?.rowIndex !== undefined)
        .map((child) => child!.rowIndex);
      expect(keys).toHaveLength(PART_COUNT / ENGINE_COUNT);
    }
    // The 10 candidates each list judges (the index finds them) — not every part for every list.
    expect(judged.mock.calls.length).toBeLessThan(PART_COUNT * 3);
    judged.mockRestore();
  });
});

describe("ADR-343 Phase 2 — a relation row crosses to the other side (reverse 1 + forward 1)", () => {
  it("the engine's related Mounts each show the part they point at (a reference cell)", async () => {
    const mounts: CollectionEntry = {
      kind: "collection",
      id: "data:collection:mounts" as DataCollectionId,
      name: "Mounts",
      schema: [
        { id: "f-mid", key: "id", type: "string" },
        {
          id: "f-mengine",
          key: "engine",
          type: "reference",
          reference: { collectionId: "engines", keyField: "f-eid" },
        },
        {
          id: "f-mpart",
          key: "part",
          type: "reference",
          reference: { collectionId: "parts", keyField: "f-pid" },
        },
      ],
      mockData: [
        { id: "m1", engine: "e1", part: "p1" },
        { id: "m2", engine: "e1", part: "p2" },
        { id: "m3", engine: "e2", part: "p3" },
      ],
      useMockData: true,
    };
    const h = await site();
    h.workspace.execute(addCollection({ entry: mounts }));
    const tables = catalogCollectionTables(h.graph);
    const ref = catalogBindingRef({
      source: "dataTable",
      collectionId: "mounts",
      name: "Mounts",
      related: { fieldId: "f-mengine", rowFieldId: "f-eid" },
    })!;
    const rowsOf = (engineId: string) =>
      catalogBoundRows(
        {
          ...ref,
          query: catalogBindingQuery(
            h.graph,
            ref,
            PARTS_LIST,
            undefined,
            undefined,
            undefined,
            { values: { id: engineId } },
          ),
        } as never,
        tables,
      )!;
    const e1 = rowsOf("e1");
    expect(e1.map((row) => row.key)).toEqual(["m1", "m2"]);
    // Forward one step: the part each mount points at, through the reference cell.
    expect(e1.map((row) => row.values["part.name"])).toEqual(["Bolt", "Nut"]);
    expect(rowsOf("e2").map((row) => row.values["part.name"])).toEqual([
      "Gear",
    ]);
  });
});
