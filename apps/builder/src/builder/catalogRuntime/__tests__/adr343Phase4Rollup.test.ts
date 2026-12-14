import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  CatalogDataField,
  CollectionEntry,
  DataCollectionId,
  EntryId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { addCollection } from "../../../../../../packages/shared/src/catalog/commands";
import { isReadonlyField } from "../../panels/datatable/grid/DataGrid.runtime";
import { catalogCollectionTables } from "../catalogDataStore";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-343 Phase 4 (G4) — a rollup field in the document: its shape and its cross-collection
 * definition are checked where a step changes a collection; the Data panel reads it as derived.
 */
const ENGINES = "data:collection:engines" as DataCollectionId;
const PARTS = "data:collection:parts" as DataCollectionId;
const engines = (extra: readonly CatalogDataField[] = []): CollectionEntry => ({
  kind: "collection",
  id: ENGINES,
  name: "Engines",
  schema: [{ id: "e-id", key: "id", type: "string" }, ...extra],
  mockData: [{ id: "e1" }],
  useMockData: true,
});
const parts: CollectionEntry = {
  kind: "collection",
  id: PARTS,
  name: "Parts",
  schema: [
    { id: "p-id", key: "id", type: "string" },
    {
      id: "p-engine",
      key: "engine",
      type: "reference",
      reference: { collectionId: "engines", keyField: "e-id" },
    },
    { id: "p-qty", key: "qty", type: "number" },
    { id: "p-total", key: "total", type: "number", rollup: undefined },
  ]
    .map((field) =>
      field.rollup === undefined ? { ...field, rollup: undefined } : field,
    )
    .map(({ rollup: _drop, ...field }) => field) as CatalogDataField[],
  mockData: [{ id: "p1", engine: "e1", qty: 2 }],
  useMockData: true,
  periods: [{ id: "life", start: "p-id", end: "p-qty" }],
};
const sum = (overrides: Record<string, unknown> = {}): CatalogDataField => ({
  id: "e-sum",
  key: "qtySum",
  type: "number",
  rollup: {
    from: { collectionId: "parts", field: "p-engine" },
    fn: "sum",
    field: "p-qty",
    ...overrides,
  },
});

async function workspace() {
  const library = await buildCodeCatalogLibrary();
  const graph = new CatalogGraph(
    newCatalogProjectDocument({
      projectId: "project:project:phase4" as EntryId<"project">,
      name: "p",
    }),
    library,
  );
  const ws = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, `phase4-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  ws.execute(addCollection({ entry: parts }));
  return { ws, graph };
}

describe("ADR-343 Phase 4 — a rollup field's definition (document validation)", () => {
  it("a well-formed rollup is kept and the runtime table carries it", async () => {
    const { ws, graph } = await workspace();
    ws.execute(addCollection({ entry: engines([sum()]) }));
    const stored = graph.getEntry(ENGINES) as CollectionEntry;
    expect(
      stored.schema.find((field) => field.id === "e-sum")?.rollup?.fn,
    ).toBe("sum");
    const table = catalogCollectionTables(graph).find(
      (item) => item.id === "engines",
    );
    expect(
      table?.schema.find((field) => field.key === "qtySum")?.rollup?.fn,
    ).toBe("sum");
  });

  it.each([
    [
      "a collection that is not there",
      sum({ from: { collectionId: "nowhere", field: "p-engine" } }),
      /ROLLUP_TARGET_MISSING|rollup/,
    ],
    [
      "a field that is no reference to this collection",
      sum({ from: { collectionId: "parts", field: "p-id" } }),
      /rollup/,
    ],
    [
      "an input field the other collection does not have",
      sum({ field: "p-nope" }),
      /rollup\.field/,
    ],
    [
      "a `where` through a reference path",
      sum({
        where: {
          id: "w",
          op: "and",
          items: [
            {
              id: "c",
              fields: [["data:field:p-engine", "data:field:e-id"]],
              op: "equals",
              value: "x",
            },
          ],
        },
      }),
      /where/,
    ],
    [
      "a `where` value that is a reference",
      sum({
        where: {
          id: "w",
          op: "and",
          items: [
            {
              id: "c",
              fields: [["data:field:p-qty"]],
              op: "equals",
              value: "!var.x",
            },
          ],
        },
      }),
      /where/,
    ],
    [
      "a period the other collection does not declare",
      sum({ period: "nope" }),
      /rollup\.period/,
    ],
    [
      "a field both computed and aggregated",
      { ...sum(), formula: "1" },
      /rollup/,
    ],
  ])("refuses %s", async (_name, field, at) => {
    const { ws } = await workspace();
    expect(() =>
      ws.execute(
        addCollection({ entry: engines([field as CatalogDataField]) }),
      ),
    ).toThrow(at);
  });

  it("refuses an aggregate of an aggregate: Grands read Orders' `total`, itself Lines' rollup (3 levels)", async () => {
    const library = await buildCodeCatalogLibrary();
    const graph = new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:phase4b" as EntryId<"project">,
        name: "p",
      }),
      library,
    );
    const ws = new CatalogWorkspace(
      graph,
      new CatalogStorage(indexedDB, `phase4b-${Math.random()}`),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1200, height: 800 },
        autosaveSchedule: () => {},
      },
    );
    const entry = (
      id: string,
      schema: CatalogDataField[],
    ): CollectionEntry => ({
      kind: "collection",
      id: `data:collection:${id}` as DataCollectionId,
      name: id,
      schema,
      mockData: [],
      useMockData: true,
    });
    ws.execute(
      addCollection({
        entry: entry("lines", [
          { id: "l-id", key: "id", type: "string" },
          {
            id: "l-order",
            key: "order",
            type: "reference",
            reference: { collectionId: "orders", keyField: "o-id" },
          },
          { id: "l-qty", key: "qty", type: "number" },
        ]),
      }),
    );
    ws.execute(
      addCollection({
        entry: entry("orders", [
          { id: "o-id", key: "id", type: "string" },
          {
            id: "o-grand",
            key: "grand",
            type: "reference",
            reference: { collectionId: "grands", keyField: "g-id" },
          },
          {
            id: "o-total",
            key: "total",
            type: "number",
            rollup: {
              from: { collectionId: "lines", field: "l-order" },
              fn: "sum",
              field: "l-qty",
            },
          },
        ]),
      }),
    );
    expect(() =>
      ws.execute(
        addCollection({
          entry: entry("grands", [
            { id: "g-id", key: "id", type: "string" },
            {
              id: "g-sum",
              key: "sum",
              type: "number",
              rollup: {
                from: { collectionId: "orders", field: "o-grand" },
                fn: "sum",
                field: "o-total",
              },
            },
          ]),
        }),
      ),
    ).toThrow(/rollup\.field/);
  });
});

describe("ADR-343 Phase 4 — the Data panel reads a rollup as derived", () => {
  it("a rollup column is read-only like a computed one", () => {
    expect(
      isReadonlyField({
        key: "total",
        type: "number",
        rollup: sum().rollup,
      } as never),
    ).toBe(true);
    expect(
      isReadonlyField({ key: "total", type: "number", formula: "1" } as never),
    ).toBe(true);
    expect(isReadonlyField({ key: "total", type: "number" } as never)).toBe(
      false,
    );
  });
});
