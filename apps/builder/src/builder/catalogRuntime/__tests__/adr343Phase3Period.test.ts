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
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  addCollection,
  createPage,
  insertNodes,
} from "../../../../../../packages/shared/src/catalog/commands";
import { collectionUpdateToOps } from "../../stores/utils/dataChangeDiff";
import { catalogCollectionTables } from "../catalogDataStore";
import { catalogBoundRows } from "../dataBinding";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import {
  catalogFilterConnections,
  catalogPeriodConditionCommand,
  catalogPeriodConditions,
} from "../viewAuthoring";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-343 Phase 3 (G3) — periods in the document: declared once on the collection, validated, run by
 * the one evaluator, and edited as a list's 「현재 유효만」. Dates are far from now (2000 · 2099) so
 * the real clock the Canvas reads cannot change a verdict.
 */
const PAGE = "project:page:mounts" as EntryId<"page">;
const BODY = "project:node:mounts-body" as NodeId;
const LIST = "project:node:mounts-list" as NodeId;
const MOUNTS = "data:collection:mounts" as DataCollectionId;
const mounts = (extra: Partial<CollectionEntry> = {}): CollectionEntry => ({
  kind: "collection",
  id: MOUNTS,
  name: "Mounts",
  schema: [
    { id: "f-id", key: "id", type: "string" },
    { id: "f-from", key: "from", type: "string" },
    { id: "f-to", key: "to", type: "string" },
  ],
  mockData: [
    { id: "now", from: "2000-01-01", to: "" },
    { id: "ended", from: "2000-01-01", to: "2001-01-01" },
    { id: "future", from: "2099-01-01", to: "" },
  ],
  useMockData: true,
  periods: [{ id: "mount", start: "f-from", end: "f-to", label: "장착" }],
  ...extra,
});

async function site(entry: CollectionEntry = mounts()) {
  const library = await buildCodeCatalogLibrary();
  const graph = new CatalogGraph(
    newCatalogProjectDocument({
      projectId: "project:project:phase3" as EntryId<"project">,
      name: "p",
    }),
    library,
  );
  const workspace = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, `phase3-${Math.random()}`),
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
  workspace.execute(addCollection({ entry }));
  workspace.execute(
    createPage({
      page: {
        kind: "page",
        id: PAGE,
        route: "/mounts",
        name: "Mounts",
        children: [BODY],
      },
      entries: [{ ...home, id: BODY, children: [], descendantOverrides: [] }],
    }),
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: LIST,
          definitionId: catalogPaletteDefinitionId(library, "GridList"),
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
          binding: { collectionId: MOUNTS, fieldMap: {} },
        } as NodeEntry,
      ],
      rootIds: [LIST],
      newId: workspace.newId,
    }),
  );
  const shown = () =>
    [...workspace.root.domInputs.values()]
      .filter(
        (record) =>
          record.rowIndex !== undefined && record.sourceId !== undefined,
      )
      .map((record) => record.rowIndex)
      .sort();
  return { workspace, graph, shown };
}

describe("ADR-343 Phase 3 — the collection's periods (document validation)", () => {
  it("keeps valid periods through the document and the runtime table projection", async () => {
    const h = await site();
    const entry = h.graph.getEntry(MOUNTS) as CollectionEntry;
    expect(entry.periods).toEqual([
      { id: "mount", start: "f-from", end: "f-to", label: "장착" },
    ]);
    const table = catalogCollectionTables(h.graph).find(
      (t) => t.id === "mounts",
    );
    expect(table?.periods?.[0]?.id).toBe("mount");
  });

  it.each([
    [
      "a period field that is not in the schema",
      [{ id: "p", start: "f-nope", end: "f-to" }],
      /periods\[0\]\.start/,
    ],
    [
      "two periods with one id",
      [
        { id: "p", start: "f-from", end: "f-to" },
        { id: "p", start: "f-from", end: "f-to" },
      ],
      /periods\[1\]\.id/,
    ],
    [
      "two `asOfServer` periods",
      [
        { id: "a", start: "f-from", end: "f-to", asOfServer: true },
        { id: "b", start: "f-from", end: "f-to", asOfServer: true },
      ],
      /entry\.periods/,
    ],
    [
      "a flag that is not `true`",
      [{ id: "p", start: "f-from", end: "f-to", endIncluded: false }],
      /endIncluded/,
    ],
  ])("refuses %s", async (_name, periods, at) => {
    const h = await site(
      mounts({ id: "data:collection:other" as DataCollectionId }),
    );
    expect(() =>
      h.workspace.execute(
        addCollection({
          entry: mounts({
            id: "data:collection:bad" as DataCollectionId,
            periods: periods as never,
          }),
        }),
      ),
    ).toThrow(at);
  });

  it("the diff writes the periods as one update_collection (null clears)", async () => {
    const h = await site();
    const table = catalogCollectionTables(h.graph).find(
      (t) => t.id === "mounts",
    )!;
    const ops = collectionUpdateToOps(table as never, {
      periods: [{ id: "p2", start: "f-from", end: "f-to" }],
    });
    expect(ops.ops).toEqual([
      {
        op: "update_collection",
        collectionId: "mounts",
        patch: { periods: [{ id: "p2", start: "f-from", end: "f-to" }] },
      },
    ]);
    expect(
      collectionUpdateToOps(table as never, { periods: null }).ops,
    ).toEqual([
      {
        op: "update_collection",
        collectionId: "mounts",
        patch: { periods: null },
      },
    ]);
  });
});

describe("ADR-343 Phase 3 — 「현재 유효만」 on a list", () => {
  it("one step adds the period condition; the list shows the rows valid now; Undo takes it back", async () => {
    const h = await site();
    expect(h.shown()).toEqual([0, 1, 2]);
    const { command, created } = catalogPeriodConditionCommand(
      h.graph,
      { listId: LIST, period: "mount" },
      h.workspace.newId,
    );
    h.workspace.execute(command);
    const [condition] = catalogPeriodConditions(h.graph, LIST);
    expect(condition).toMatchObject({
      id: created.conditionId,
      period: "mount",
      op: "validAt",
      fields: [],
    });
    expect("value" in condition!).toBe(false);
    // 2000– (open end) is valid now; the ended one and the one starting in 2099 are not.
    expect(h.shown()).toEqual([0]);
    // The period condition is no 「connection」 (it has no field · control).
    expect(catalogFilterConnections(h.graph, LIST)).toEqual([]);
    h.workspace.undo();
    expect(catalogPeriodConditions(h.graph, LIST)).toEqual([]);
    expect(h.shown()).toEqual([0, 1, 2]);
  });

  it("a date as the reference day reads that day: 2000-06-01 holds `now` and `ended`", async () => {
    const h = await site();
    h.workspace.execute(
      catalogPeriodConditionCommand(
        h.graph,
        { listId: LIST, period: "mount", value: "2000-06-01" },
        h.workspace.newId,
      ).command,
    );
    expect(h.shown()).toEqual([0, 1]);
  });
});
