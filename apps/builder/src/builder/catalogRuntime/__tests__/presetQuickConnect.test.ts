import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { createCatalogQuickConnectHost } from "../../panels/datatable/usage/catalogQuickConnectHost";
import { useDataStore } from "../../stores/data";
import { bindCatalogDataStore } from "../catalogDataStore";
import { catalogBindingTarget } from "../dataBinding";
import { catalogPaletteInsertCommand } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

async function open(type: string) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:preset-qc" as EntryId<"project">,
        name: "Preset QC",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `preset-qc-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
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

describe("preset create and connect actual document", () => {
  it.each(["Tree", "Gantt", "Timeline", "EventCalendar"])(
    "%s connects typed structural roles without schema IDs",
    async (type) => {
      const { workspace, host, id } = await open(type);
      const target = host.capture(workspace.root.recordsOfSource(id)[0]!)!;
      const table = await host.execute({
        projectId: "preset-qc",
        target,
        input: {
          name: "Projects",
          project_id: "preset-qc",
          keyField: "f-key",
          schema: [
            { id: "f-key", key: "id", type: "string", required: true },
            { key: "name", type: "string" },
            // (ADR-351 — a preset's hierarchy names its own table before it has an id.)
            {
              key: "parentId",
              type: "reference",
              reference: {
                collectionId: "",
                keyField: "f-key",
                hierarchy: { name: "WBS", kind: "containment" },
              },
            },
            { key: "startDate", type: "date" },
            { key: "endDate", type: "date" },
          ],
          mockData: [
            {
              id: "a",
              name: "Project",
              parentId: null,
              startDate: "2026-12-01",
              endDate: "2026-12-05",
            },
          ],
          useMockData: true,
        },
      });
      expect(host.readBack(id, table.id)).toBe(true);
      // Gantt keeps its dedicated task/selection/time-axis columns; only its Table owns the binding.
      if (type === "Gantt") {
        expect(host.planColumns(target)).toBeNull();
        expect(host.precheck(target, "preset-qc")).toEqual({
          ok: false,
          reason: "binding-changed",
        });
      }
      const owner = catalogBindingTarget(workspace.runtime.graph, {
        kind: "node",
        id,
      });
      if (owner.kind !== "node") throw new Error("missing node owner");
      const node = workspace.runtime.graph.getEntry(owner.id);
      if (node?.kind !== "node") throw new Error("missing binding owner");
      const roles = node.binding!.fieldMap;
      const fieldRef = (key: string) =>
        `data:field:${table.schema.find((field) => field.key === key)!.id}`;
      if (type === "Tree" || type === "Gantt")
        expect(roles.parentId).toBe(fieldRef("parentId"));
      if (type !== "Tree") expect(roles.start).toBe(fieldRef("startDate"));
      if (type === "EventCalendar" || type === "Gantt")
        expect(roles.end).toBe(fieldRef("endDate"));
      workspace.undo();
      expect(host.readBack(id, table.id)).toBe(false);
      workspace.redo();
      expect(host.readBack(id, table.id)).toBe(true);
    },
  );
});
