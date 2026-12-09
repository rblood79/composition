import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { GROUP_REPEAT_ITEMS } from "../../../../../../packages/shared/src/catalog/document/collectionItems";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { createCatalogQuickConnectHost } from "../../panels/datatable/usage/catalogQuickConnectHost";
import { useDataStore } from "../../stores/data";
import {
  bindCatalogDataStore,
  catalogCollectionTables,
} from "../catalogDataStore";
import { catalogBoundRows } from "../dataBinding";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
import { catalogPaletteInsertCommand } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

async function open(type: string) {
  const graph = new CatalogGraph(
    newCatalogProjectDocument({
      projectId: "project:project:preset-qc" as EntryId<"project">,
      name: "Preset QC",
    }),
    await buildCodeCatalogLibrary(),
  );
  const workspace = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, `preset-qc-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      root: {
        rows: (binding, key) =>
          catalogBoundRows(binding, catalogCollectionTables(graph), key),
      },
    },
  );
  useDataStore.getState().reset();
  bindCatalogDataStore(workspace);
  const command = catalogPaletteInsertCommand(
    {
      graph: workspace.runtime.graph,
      get records() {
        return workspace.root.domInputs;
      },
      selection: () => [],
      itemOfRecord: (id) => workspace.itemOfRecord(id),
      pageContent: () => ({
        kind: "node",
        id: "project:node:home-body" as NodeId,
      }),
      newId: workspace.newId,
    },
    type,
  )!;
  const id = workspace.execute(command).plan.selectAfter![0] as NodeId;
  const host = createCatalogQuickConnectHost(
    workspace,
    {
      apply: (change, options) =>
        useDataStore.getState().applyDataChange(change, options),
      collection: (id) => useDataStore.getState().collections.get(id),
    },
    (name) => name,
  );
  return { workspace, host, id };
}

function links(workspace: CatalogWorkspace, id: NodeId) {
  const out: { id: string; text: unknown }[] = [];
  const walk = (identity: string) => {
    const r = workspace.root.canvasInputs.get(identity);
    if (!r) return;
    if (r.ruleId === "Link") out.push({ id: identity, text: r.props.children });
    for (const child of r.children) walk(child);
  };
  walk(workspace.root.recordsOfSource(id)[0]!);
  return out;
}

// Nav repetition is supplied by ADR-337. Keep this regression active when that
// capability is present without pulling the independent migration into this fix.
describe.skipIf(GROUP_REPEAT_ITEMS.Link !== "Nav")(
  "preset Nav row labels",
  () => {
    it.each([false, true])(
      "uses each row label and preserves authored field bindings (%s)",
      async (authored) => {
        const { workspace, host, id } = await open("Nav");
        if (authored) {
          const target = workspace.itemOfRecord(
            links(workspace, id)[0]!.id,
          )!.target;
          workspace.execute(
            setFields({
              targets: [target],
              props: { children: { kind: "set", value: "Code {slug}" } },
            }),
          );
        }
        const target = host.capture(workspace.root.recordsOfSource(id)[0]!)!;
        await host.execute({
          projectId: "preset-qc",
          target,
          input: {
            project_id: "preset-qc",
            name: "Categories",
            schema: [
              { key: "id", type: "string" },
              { key: "name", type: "string" },
              { key: "slug", type: "string" },
            ],
            mockData: [
              { id: "cat-1", name: "Books", slug: "books" },
              { id: "cat-2", name: "Music", slug: "music" },
            ],
            useMockData: true,
          },
        });
        expect(links(workspace, id).map((r) => r.text)).toEqual(
          authored ? ["Code books", "Code music"] : ["Books", "Music"],
        );
      },
    );
  },
);
