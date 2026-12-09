import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogSideNavBreakpointCollapsed } from "../../../../../../packages/shared/src/catalog/runtime/sideNav";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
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

/** ADR-304 Phase 3 — the App frame's `nav` panel folds at tablet, one reading for both consumers. */
async function open(presetKey = "app-shell") {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr304p3" as EntryId<"project">,
        name: "ADR304P3",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `adr304p3-${Math.random()}`),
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

describe("ADR-304 Phase 3 — tablet collapse of the nav slot", () => {
  it("the decision is tablet · slot `nav` · nothing authored", () => {
    const fold = catalogSideNavBreakpointCollapsed;
    expect(fold({}, "nav", "tablet")).toBe(true);
    expect(fold({}, "nav", "desktop")).toBe(false);
    expect(fold({}, "nav", "mobile")).toBe(false);
    expect(fold({}, "aside", "tablet")).toBe(false);
    expect(fold({}, undefined, "tablet")).toBe(false);
    expect(fold({ isCollapsed: false }, "nav", "tablet")).toBe(false);
    expect(fold({ defaultCollapsed: false }, "nav", "tablet")).toBe(false);
  });

  it("the panel in the nav slot folds at tablet in the Canvas and the DOM record", async () => {
    const { workspace } = await open();
    const desktop = panels(workspace);
    expect(desktop.canvas.length).toBeGreaterThan(0);
    expect(desktop.canvas.every((p) => p.props.isCollapsed !== true)).toBe(
      true,
    );
    workspace.setBreakpoint("tablet");
    const tablet = panels(workspace);
    expect(tablet.canvas.map((p) => p.slot?.name)).toContain("nav");
    expect(tablet.canvas.every((p) => p.props.isCollapsed === true)).toBe(true);
    expect(tablet.dom.every((p) => p.props.isCollapsed === true)).toBe(true);
    workspace.setBreakpoint("desktop");
    expect(
      panels(workspace).canvas.every((p) => p.props.isCollapsed !== true),
    ).toBe(true);
  });

  it("an authored isCollapsed wins over the breakpoint (false stays open at tablet)", async () => {
    const { workspace, rootId } = await open();
    const graph = workspace.runtime.graph;
    const nav = catalogLayoutSlots(graph, rootId).find(
      (slot) => slot.slotName === "nav",
    )!;
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: nav.nodeId }],
        props: { isCollapsed: { kind: "set", value: false } },
      }),
    );
    workspace.setBreakpoint("tablet");
    const own = panels(workspace).canvas.filter((p) => p.slot?.name === "nav");
    expect(own.length).toBe(1);
    expect(own[0]!.props.isCollapsed).toBe(false);
  });

  it("an edit of the panel at tablet keeps the fold (incremental rebuild path)", async () => {
    const { workspace, rootId } = await open();
    const nav = catalogLayoutSlots(workspace.runtime.graph, rootId).find(
      (slot) => slot.slotName === "nav",
    )!;
    workspace.setBreakpoint("tablet");
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: nav.nodeId }],
        props: { "aria-label": { kind: "set", value: "Main" } },
      }),
    );
    const after = panels(workspace);
    expect(after.canvas.every((p) => p.props["aria-label"] === "Main")).toBe(
      true,
    );
    expect(after.canvas.every((p) => p.props.isCollapsed === true)).toBe(true);
    expect(after.dom.every((p) => p.props.isCollapsed === true)).toBe(true);
  });

  it("a panel that is not the nav slot itself (hand-placed in a Frame) does not fold", async () => {
    const { workspace } = await open("app-header");
    workspace.setBreakpoint("tablet");
    expect(
      panels(workspace).canvas.every((p) => p.props.isCollapsed !== true),
    ).toBe(true);
  });
});
