import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogSideNavBreakpointCollapsed } from "../../../../../../packages/shared/src/catalog/runtime/sideNav";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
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

/** ADR-304 — dashboard: a collapsed panel in `nav` frees its track. */
async function open(presetKey = "dashboard") {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr304dash" as EntryId<"project">,
        name: "ADR304DASH",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `adr304dash-${Math.random()}`),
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
  const command = catalogLayoutPresetCommand(graph, {
    rootId: definition.templateRootId as NodeId,
    presetKey,
    mode: "replace",
    newId: workspace.newId,
  });
  if (command) workspace.execute(command);
  workspace.execute(
    catalogPageCommands.layout(
      project.pageIds[0]!,
      definition.id,
      workspace.newId,
    ),
  );
  return { workspace, rootId: definition.templateRootId as NodeId };
}

/** The `SideNavPanel` records (Canvas · DOM view) of the current root. */
function panels(workspace: CatalogWorkspace) {
  const typeOf = workspace.root.typeOf;
  const pick = (records: ReadonlyMap<string, never>) =>
    [...records.values()].filter(
      (record) => typeOf(record as never) === "SideNavPanel",
    ) as unknown as {
      props: Record<string, unknown>;
      slot?: { name: string };
    }[];
  return {
    canvas: pick(workspace.root.canvasInputs as never),
    dom: pick(workspace.root.domInputs as never),
  };
}

describe("ADR-304 — dashboard nav track follows the panel", () => {
  it("a SideNavPanel in the nav frame: main starts at the panel width, and moves left when the panel is collapsed", async () => {
    const { workspace, rootId } = await open();
    const graph = workspace.runtime.graph;
    const slots = catalogLayoutSlots(graph, rootId);
    expect(slots.map((s) => s.slotName)).toEqual(["header", "nav", "main"]);
    const nav = slots.find((s) => s.slotName === "nav")!;
    const widthOf = (name: string) => {
      const root = workspace.root;
      const rec = [...root.layoutInputs.values()].find(
        (r) => r.slot?.name === name,
      )!;
      return root.getGeometry([rec.id]).get(rec.id)!.width;
    };
    // An empty nav slot keeps a droppable width.
    expect(widthOf("nav")).toBeGreaterThanOrEqual(42);
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: nav.nodeId },
        entries: [
          {
            kind: "node",
            id: "project:node:panel" as NodeId,
            definitionId: "lib:definition:origin-component-sidenavpanel",
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ] as never,
        rootIds: ["project:node:panel" as NodeId],
        newId: workspace.newId,
      }),
    );
    const mainX = () => {
      const root = workspace.root;
      const main = [...root.layoutInputs.values()].find(
        (r) => r.slot?.name === "main",
      )!;
      return root.getGeometry([main.id]).get(main.id)!.x;
    };
    const desktop = mainX();
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: "project:node:panel" as NodeId }],
        props: { isCollapsed: { kind: "set", value: true } },
      }),
    );
    const tablet = mainX();
    expect(desktop).toBeGreaterThan(100);
    expect(tablet).toBeLessThan(desktop);
  });

  it("a SideNavPanel fills the height of the nav frame (S2 `height: full`)", async () => {
    const { workspace, rootId } = await open();
    const nav = catalogLayoutSlots(workspace.runtime.graph, rootId).find(
      (s) => s.slotName === "nav",
    )!;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: nav.nodeId },
        entries: [
          {
            kind: "node",
            id: "project:node:panel" as NodeId,
            definitionId: "lib:definition:origin-component-sidenavpanel",
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ] as never,
        rootIds: ["project:node:panel" as NodeId],
        newId: workspace.newId,
      }),
    );
    const root = workspace.root;
    const heightOf = (match: (r: never) => boolean) => {
      const rec = [...root.layoutInputs.values()].find((r) =>
        match(r as never),
      )!;
      return root.getGeometry([rec.id]).get(rec.id)!.height;
    };
    const frame = heightOf((r: any) => r.slot?.name === "nav");
    const panel = heightOf((r: any) => r.sourceId === "project:node:panel");
    expect(frame).toBeGreaterThan(300);
    expect(panel).toBeCloseTo(frame, 0);
  });
});
