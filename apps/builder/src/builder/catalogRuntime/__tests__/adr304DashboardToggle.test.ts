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
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/** Dashboard preset — the header's toggle Button is wired to the nav panel from the start. */
async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr304toggle" as EntryId<"project">,
        name: "ADR304TOGGLE",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `adr304toggle-${Math.random()}`),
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
  const apply = (presetKey: string, mode: "replace" | "merge" = "replace") => {
    const command = catalogLayoutPresetCommand(graph, {
      rootId,
      presetKey,
      mode,
      newId: workspace.newId,
    });
    if (command) workspace.execute(command);
  };
  const interactions = () => {
    const p = graph.getEntry(graph.projectId);
    if (p?.kind !== "project") throw new Error("project");
    return p.interactionIds.map((id) => graph.getEntry(id)!) as unknown as {
      ownerId: NodeId;
      trigger: string;
      actions: {
        opcode: string;
        target: { nodeId: NodeId };
        capabilityId: string;
      }[];
    }[];
  };
  const childAt = (slotName: string, index: number) => {
    const slot = catalogLayoutSlots(graph, rootId).find(
      (s) => s.slotName === slotName,
    )!;
    return (graph.getEntry(slot.nodeId) as unknown as { children: NodeId[] })
      .children[index]!;
  };
  const child = (slotName: string) => {
    const slot = catalogLayoutSlots(graph, rootId).find(
      (s) => s.slotName === slotName,
    )!;
    return (graph.getEntry(slot.nodeId) as unknown as { children: NodeId[] })
      .children[0]!;
  };
  return { workspace, graph, rootId, apply, interactions, child, childAt };
}

describe("dashboard preset — header toggle Button", () => {
  it("puts a Button in header and a SideNavPanel in nav, with onPress → toggleCollapse on that panel", async () => {
    const { graph, apply, interactions, child, childAt } = await open();
    apply("dashboard");
    // header: the toggle Button, then Breadcrumbs beside it (shadcn sidebar-07).
    expect(graph.getEntry(childAt("header", 1))).toMatchObject({
      definitionId: "lib:definition:origin-component-breadcrumbs",
    });
    const button = child("header");
    const panel = child("nav");
    expect(graph.getEntry(button)).toMatchObject({
      definitionId: "lib:definition:origin-component-button",
      metadata: { ariaLabel: "Toggle sidebar" },
    });
    expect(graph.getEntry(panel)).toMatchObject({
      definitionId: "lib:definition:origin-component-sidenavpanel",
    });
    expect(interactions()).toMatchObject([
      {
        ownerId: button,
        trigger: "onPress",
        actions: [
          {
            opcode: "capability",
            target: { nodeId: panel },
            capabilityId: "toggleCollapse",
          },
        ],
      },
    ]);
  });

  it("Undo removes the content and the event with the preset; Redo brings them back", async () => {
    const { workspace, apply, interactions, names } = await open().then(
      (o) => ({
        ...o,
        names: () =>
          catalogLayoutSlots(o.graph, o.rootId).map((s) => s.slotName),
      }),
    );
    const before = names();
    apply("dashboard");
    expect(interactions()).toHaveLength(1);
    workspace.undo();
    expect(interactions()).toHaveLength(0);
    expect(names()).toEqual(before);
    workspace.redo();
    expect(interactions()).toHaveLength(1);
    expect(names()).toEqual(["header", "nav", "main"]);
  });

  it("switching to a preset without the wire (replace) leaves no event behind", async () => {
    const { apply, interactions } = await open();
    apply("dashboard");
    apply("sidebar-left");
    expect(interactions()).toHaveLength(0);
  });

  it("merge over a layout that already has header and nav adds no event", async () => {
    const { apply, interactions } = await open();
    apply("app-header");
    apply("dashboard", "merge");
    expect(interactions()).toHaveLength(0);
  });
});
