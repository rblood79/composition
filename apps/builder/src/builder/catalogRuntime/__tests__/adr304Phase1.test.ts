import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { SIDE_NAV_PANEL_END_DEFINITION_ID } from "../../../../../../packages/shared/src/catalog/document/sideNavPanelEndOrigins";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  LAYOUT_PRESETS,
  PRESET_ORDER,
  SIDE_NAV_PANEL_END_ORIGIN_ID,
} from "../../panels/properties/editors/LayoutPresetSelector/presetDefinitions";
import { PRESET_RESPONSIVE_OWNED_KEYS } from "../../panels/properties/editors/LayoutPresetSelector/presetStyle";
import {
  catalogAppliedPreset,
  catalogLayoutPresetCommand,
  catalogLayoutSlots,
} from "../layoutPreset";
import { catalogNewLayoutCommand } from "../layouts";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/** ADR-304 Phase 1 — the preset model: instance slots, scope, the signature, the responsive keys. */
async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr304p1" as EntryId<"project">,
        name: "ADR304P1",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `adr304p1-${Math.random()}`),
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
    return command;
  };
  const slots = () => catalogLayoutSlots(graph, rootId);
  const node = (id: NodeId) => graph.getEntry(id) as NodeEntry;
  return { workspace, graph, rootId, apply, slots, node };
}

describe("ADR-304 Phase 1 — preset model", () => {
  it("the End origin id the preset names is the id the library defines", () => {
    expect(SIDE_NAV_PANEL_END_ORIGIN_ID).toBe(SIDE_NAV_PANEL_END_DEFINITION_ID);
  });

  it("app-shell puts an App header and a SideNavPanel instance in the slots (instance slots pass validation)", async () => {
    const { apply, slots, node } = await open();
    expect(apply("app-shell")).toBeDefined();
    const list = slots();
    expect(list.map((slot) => [slot.slotName, slot.definitionId])).toEqual([
      ["header", "lib:definition:origin-component-appheader--search"],
      ["nav", "lib:definition:origin-component-sidenavpanel"],
      ["main", "lib:definition:type-frame"],
    ]);
    // The slot declaration is on the instance, a Frame slot keeps its element.
    expect(node(list[1]!.nodeId).slot).toEqual({
      name: "nav",
      required: false,
    });
    expect(node(list[2]!.nodeId).props.elementType).toEqual({
      kind: "set",
      value: "main",
    });
    // The SideNavPanel instance owns its default content (the nav, its items, the collapse button):
    // `fillSlot` overrides, not children — G0's remaining item.
    const fills = node(list[1]!.nodeId).descendantOverrides.length;
    console.info(
      "ADR-304 P1: SideNavPanel instance descendantOverrides =",
      fills,
    );
    expect(fills).toBeGreaterThan(0);
  });

  it("every preset is the one marked applied, app-shell vs app-shell-end included", async () => {
    const { apply, slots } = await open();
    for (const key of Object.keys(LAYOUT_PRESETS)) {
      expect(apply(key)).toBeDefined();
      expect(catalogAppliedPreset(slots())).toBe(key);
    }
  });

  it("app-shell-end puts the End origin in nav", async () => {
    const { apply, slots } = await open();
    apply("app-shell-end");
    expect(slots()[1]!.definitionId).toBe(SIDE_NAV_PANEL_END_DEFINITION_ID);
  });

  it("a header + content layout of Frames is content-index, not app-header", async () => {
    const { apply, slots } = await open();
    apply("content-index");
    expect(catalogAppliedPreset(slots())).toBe("content-index");
  });

  it("the app-shell grid is auto 1fr — no fixed side column", () => {
    const shell = LAYOUT_PRESETS["app-shell"]!;
    expect(shell.containerStyle?.gridTemplateColumns).toBe("auto 1fr");
    expect(shell.responsiveContainerStyle).toBeUndefined();
    const nav = shell.slots.find((slot) => slot.name === "nav")!;
    expect(nav.defaultStyle?.width).toBe("200px");
    expect(nav.responsiveStyle?.mobile).toEqual({ display: "none" });
  });

  it("scope: the content-area presets are the eight of ADR-340 plus two navigation ones, the rest are frame", () => {
    const content = Object.values(LAYOUT_PRESETS)
      .filter((preset) => preset.scope === "content")
      .map((preset) => preset.id)
      .sort();
    expect(content).toEqual(
      [
        "content-centered",
        "content-dashboard",
        "content-feed",
        "content-index",
        "content-list-detail",
        "content-settings",
        "content-single",
        "content-supporting",
        "dashboard-widgets",
        "sidebar-right",
      ].sort(),
    );
    // The App frame presets lead the order.
    expect(PRESET_ORDER.slice(0, 4)).toEqual([
      "app-header",
      "app-shell",
      "app-shell-end",
      "app-shell-sub",
    ]);
  });

  it("the responsive cleaning keys are the container axis only (m1)", () => {
    expect([...PRESET_RESPONSIVE_OWNED_KEYS].sort()).toEqual(
      [
        "display",
        "flexDirection",
        // (`gridAutoRows` — a responsive-eligible Layout key since 2026-12-16, so a preset's responsive
        // cleaning owns it as it owns the template tracks.)
        "gridAutoRows",
        "gridTemplateAreas",
        "gridTemplateColumns",
        "gridTemplateRows",
      ].sort(),
    );
  });

  it("applying a preset at a tablet layer does not clear the item-axis lines an outer preset gave", async () => {
    const { workspace, graph, rootId, apply, slots, node } = await open();
    apply("dashboard-widgets");
    const aside = slots().find((slot) => slot.slotName === "aside");
    expect(aside).toBeDefined();
    const before = node(aside!.nodeId).responsive?.tablet?.layout;
    expect(before).toBeDefined();
    const command = catalogLayoutPresetCommand(graph, {
      rootId: aside!.nodeId,
      presetKey: "content-index",
      mode: "merge",
      newId: workspace.newId,
    });
    if (command) workspace.execute(command);
    expect(node(aside!.nodeId).responsive?.tablet?.layout).toMatchObject(
      before as object,
    );
    expect(rootId).toBeDefined();
  });
});
