import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  catalogLayoutPresetCommand,
  catalogLayoutSlots,
} from "../layoutPreset";
import { catalogNewLayoutCommand } from "../layouts";
import { catalogPageCommands } from "../pageSettings";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/** ADR-304 Phase 4 — the whole flow: app-shell, a preset inside `main`, the page on it, Undo × 2. */
async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr304p4" as EntryId<"project">,
        name: "ADR304P4",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `adr304p4-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1440, height: 900 },
      autosaveSchedule: () => {},
    },
  );
  workspace.execute(catalogNewLayoutCommand("Layout", workspace.newId));
  const graph = workspace.runtime.graph;
  const project = graph.getEntry(graph.projectId);
  if (project?.kind !== "project") throw new Error("project");
  const definition = graph.getEntry(project.definitionIds[0]!);
  if (definition?.kind !== "definition") throw new Error("definition");
  const rootId = definition.templateRootId as NodeId;
  const apply = (target: NodeId, presetKey: string) => {
    const command = catalogLayoutPresetCommand(graph, {
      rootId: target,
      presetKey,
      mode: "replace",
      newId: workspace.newId,
    });
    if (command) workspace.execute(command);
  };
  const names = (container: NodeId) =>
    catalogLayoutSlots(graph, container).map((slot) => slot.slotName);
  return { workspace, graph, project, definition, rootId, apply, names };
}

/** The `main` elements the page draws: Frame records whose element is `main`. */
function mainElements(workspace: CatalogWorkspace): number {
  let count = 0;
  for (const record of workspace.root.domInputs.values())
    if (record.props.elementType === "main") count += 1;
  return count;
}

describe("ADR-304 Phase 4 — the flow", () => {
  it("app-shell → a preset inside `main` → Undo × 2 returns the layout, Redo × 2 returns the nest", async () => {
    const { workspace, rootId, apply, names } = await open();
    const empty = names(rootId);
    apply(rootId, "app-shell");
    const shell = names(rootId);
    expect(shell).toEqual(["header", "nav", "main"]);
    const main = catalogLayoutSlots(workspace.runtime.graph, rootId).find(
      (slot) => slot.slotName === "main",
    )!.nodeId;
    apply(main, "content-index");
    expect(names(main)).toEqual(["header", "section"]);
    workspace.undo();
    expect(names(main)).toEqual([]);
    workspace.undo();
    expect(names(rootId)).toEqual(empty);
    workspace.redo();
    workspace.redo();
    expect(names(rootId)).toEqual(shell);
    expect(names(main)).toEqual(["header", "section"]);
  });

  it("the page draws one `main` element however deep the presets nest", async () => {
    const { workspace, project, definition, rootId, apply, names } =
      await open();
    apply(rootId, "app-shell");
    const main = catalogLayoutSlots(workspace.runtime.graph, rootId).find(
      (slot) => slot.slotName === "main",
    )!.nodeId;
    apply(main, "sidebar-right");
    expect(names(main)).toEqual(["section", "aside"]);
    workspace.execute(
      catalogPageCommands.layout(
        project.pageIds[0]!,
        definition.id,
        workspace.newId,
      ),
    );
    expect(mainElements(workspace)).toBe(1);
  });
});
