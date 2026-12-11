import { catalogCanvasNodeData } from "../canvasBinding";
import { catalogHasDisplayedLayout } from "../../../../../../packages/shared/src/catalog/runtime/layoutParticipation";
import { CatalogCanvasScene } from "../canvasScene";
import "fake-indexeddb/auto";
import { createCatalogStylesHost } from "../../panels/styles/catalog/catalogStylesHost";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import {
  APP_HEADER_NAVIGATION_DEFINITION_ID,
  APP_HEADER_SEARCH_DEFINITION_ID,
} from "../../../../../../packages/shared/src/catalog/document/appHeaderOrigins";
import {
  createComponent,
  detachInstances,
  insertNodes,
  setFields,
  setWholeField,
} from "../../../../../../packages/shared/src/catalog/commands";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  APP_HEADER_NAVIGATION_ORIGIN_ID,
  APP_HEADER_SEARCH_ORIGIN_ID,
  LAYOUT_PRESETS,
  PRESET_ORDER,
} from "../../panels/properties/editors/LayoutPresetSelector/presetDefinitions";
import { catalogStyleWritesOf } from "../styleFields";
import { catalogPageCommands } from "../pageSettings";
import { catalogLandmarkOf } from "../../../../../../packages/shared/src/catalog/runtime/landmarks";
import { definitionTypeName } from "../../../../../../packages/shared/src/catalog/commands/context";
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

/** ADR-340 Phase 1 — the App header origins and the App frame surface. */
async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr340p1" as EntryId<"project">,
        name: "ADR340P1",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `adr340p1-${Math.random()}`),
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

/** `preset` on the layout, with the first page using it. */
async function openOnPage(preset: string) {
  const { workspace, graph, apply } = await open();
  apply(preset);
  const project = graph.getEntry(graph.projectId);
  if (project?.kind !== "project") throw new Error("project");
  workspace.execute(
    catalogPageCommands.layout(
      project.pageIds[0]!,
      project.definitionIds[0]!,
      workspace.newId,
    ),
  );
  return workspace;
}

/** Every node of `type` the header owns, in its slot fills and below. */
function ownedOfType(
  graph: Awaited<ReturnType<typeof open>>["graph"],
  from: NodeId,
  type: string,
): NodeEntry[] {
  const found: NodeEntry[] = [];
  const walk = (id: NodeId) => {
    const entry = graph.getEntry(id);
    if (entry?.kind !== "node") return;
    if (definitionTypeName(graph, entry.definitionId) === type)
      found.push(entry);
    entry.children.forEach(walk);
    for (const override of entry.descendantOverrides)
      if (override.kind === "fillSlot")
        override.childIds.forEach((child) => walk(child as NodeId));
  };
  walk(from);
  return found;
}

describe("ADR-340 Phase 2 — header actions, phone menu, Pages", () => {
  it("the phone menu's SideNav is connected to Pages, like the side's", async () => {
    const { apply, slots, graph } = await open();
    for (const key of ["app-header", "app-shell"]) {
      apply(key);
      const [menu] = ownedOfType(graph, slots()[0]!.nodeId, "SideNav");
      expect(menu?.binding?.collectionId, key).toBe("data:collection:pages");
    }
  });

  it("app-header's Nav lists the top-level pages (decision 2)", async () => {
    const { apply, slots, graph } = await open();
    apply("app-header");
    const [nav] = ownedOfType(graph, slots()[0]!.nodeId, "Nav");
    expect(nav?.binding?.collectionId).toBe("data:collection:pages");
    expect(JSON.stringify(nav?.binding?.view)).toContain("pages-top-level");
  });
});

describe("ADR-340 Phase 1 — App frame presets", () => {
  it("the header origin ids the presets name are the ids the library defines", () => {
    expect(APP_HEADER_NAVIGATION_ORIGIN_ID).toBe(
      APP_HEADER_NAVIGATION_DEFINITION_ID,
    );
    expect(APP_HEADER_SEARCH_ORIGIN_ID).toBe(APP_HEADER_SEARCH_DEFINITION_ID);
  });

  it("app-header carries the page links in its header, the shells do not (one navigation)", async () => {
    const { apply, slots } = await open();
    apply("app-header");
    expect(slots()[0]!.definitionId).toBe(APP_HEADER_NAVIGATION_DEFINITION_ID);
    for (const key of ["app-shell", "app-shell-end"]) {
      apply(key);
      expect(slots()[0]!.definitionId).toBe(APP_HEADER_SEARCH_DEFINITION_ID);
      expect(catalogAppliedPreset(slots())).toBe(key);
    }
  });

  it("a placed header owns only what a slot or a list holds — its other parts stay the origin's", async () => {
    const { apply, slots, node } = await open();
    const owned = () =>
      node(slots()[0]!.nodeId)
        .descendantOverrides.flatMap((override) =>
          override.kind === "fillSlot"
            ? [
                override.address.templatePath
                  .at(-1)!
                  .replace(/^lib:template:component-appheader--/, ""),
              ]
            : [],
        )
        .sort();
    const lists = (root: string) => [
      `${root}__account__menu`,
      `${root}__notifications__items`,
      `${root}__more__menu`,
      `${root}__phone-menu__menu`,
    ];
    apply("app-header");
    expect(owned()).toEqual(
      [...lists("navigation"), "navigation__navigation"].sort(),
    );
    apply("app-shell");
    expect(owned()).toEqual(lists("search").sort());
  });

  it("what a width hides is not drawn on the Canvas (display: none — and all under it)", async () => {
    const workspace = await openOnPage("app-shell");
    for (const breakpoint of [
      "desktop",
      "tablet",
      "mobile",
      "desktop",
    ] as const) {
      workspace.setBreakpoint(breakpoint);
      const root = workspace.root;
      const records = root.canvasInputs;
      const laidOut = [...records.keys()].filter((id) =>
        root.getGeometry([id]).get(id),
      );
      const hidden = laidOut.filter(
        (id) => !catalogHasDisplayedLayout(records.get(id)!, records),
      );
      expect(hidden.length, breakpoint).toBeGreaterThan(0);
      expect(
        hidden.filter((id) => catalogCanvasNodeData(root, id).visible),
        breakpoint,
      ).toEqual([]);
    }
  });

  it("on a phone the header's actions stay at the end (the hidden search leaves its column)", async () => {
    for (const preset of ["app-header", "app-shell", "app-shell-end"]) {
      const workspace = await openOnPage(preset);
      workspace.setBreakpoint("mobile");
      const root = workspace.root;
      const end = [...root.canvasInputs.keys()].find((id) =>
        /__end$/.test(id),
      )!;
      const header = root.canvasInputs.get(end)!.parentId;
      const boxes = root.getGeometry([end, header]);
      const box = boxes.get(end)!;
      expect(Math.round(box.x + box.width), preset).toBe(
        Math.round(boxes.get(header)!.width) - 16,
      );
    }
  });

  it("the Visibility switches show and hide a header part at every width", async () => {
    const workspace = await openOnPage("app-shell");
    const host = createCatalogStylesHost(workspace);
    const idOf = (suffix: string) =>
      [...workspace.root.canvasInputs.keys()].find(
        (id) => id.includes("::") && id.endsWith(suffix),
      )!;
    const menu = idOf("__phone-menu__trigger");
    const primary = idOf("__primary");
    const widths = ["desktop", "tablet", "mobile"] as const;
    const shown = (id: string) =>
      widths.map((breakpoint) => {
        workspace.setBreakpoint(breakpoint);
        const record = workspace.root.canvasInputs.get(id);
        return !!record && record.layout.display !== "none";
      });
    // (Selected once — a part the switches have just hidden stays selected, so it comes back.)
    const select = (id: string) => {
      workspace.setBreakpoint("mobile");
      if (!workspace.root.canvasInputs.has(id))
        workspace.setBreakpoint("desktop");
      workspace.selectRecords([id]);
    };
    const toggle = (breakpoint: (typeof widths)[number], visible: boolean) =>
      host.setResponsiveVisibility(breakpoint, visible);
    const displayWrites = () =>
      JSON.stringify(workspace.runtime.graph.exportDocument()).split(
        '"display":',
      ).length;
    const before = displayWrites();
    expect(shown(menu)).toEqual([false, false, true]);
    // Shown on the desktop: the narrower widths follow it.
    select(menu);
    toggle("desktop", true);
    expect(shown(menu)).toEqual([true, true, true]);
    toggle("desktop", false);
    expect(shown(menu)).toEqual([false, false, false]);
    expect(workspace.session.getSnapshot().selection).toHaveLength(1);
    // Selected but not shown: no selection box, size label or handles on the Canvas.
    const scene = () => new CatalogCanvasScene(workspace.root);
    expect(scene().selectionBounds(menu)).toBeUndefined();
    expect(scene().selectionHitBounds(menu)).toBeUndefined();
    toggle("mobile", true);
    expect(shown(menu)).toEqual([false, false, true]);
    workspace.setBreakpoint("mobile");
    expect(scene().selectionBounds(menu)).toBeDefined();
    // A part the origin hides on a phone comes back there.
    expect(shown(primary)).toEqual([true, true, false]);
    select(primary);
    toggle("mobile", true);
    expect(shown(primary)).toEqual([true, true, true]);
    // The switches write `visibility` only: no `display` is added to any element.
    expect(displayWrites()).toBe(before);
    // Shown on the desktop, a phone-only part takes the display it has on a phone.
    select(menu);
    toggle("desktop", true);
    workspace.setBreakpoint("desktop");
    expect(workspace.root.canvasInputs.get(menu)!.layout.display).toBe("flex");
    expect(workspace.root.domInputs.get(menu)!.layout.display).toBe("flex");
  });

  it("an instance switched on shows a component its origin root hides, also once detached", async () => {
    const { workspace, graph } = await open();
    const project = graph.getEntry(graph.projectId);
    if (project?.kind !== "project") throw new Error("project");
    const page = graph.getEntry(project.pageIds[0]!);
    if (page?.kind !== "page") throw new Error("page");
    const box = "project:node:box" as NodeId;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: page.children[0] as NodeId },
        entries: [
          {
            kind: "node",
            id: box,
            definitionId: "lib:definition:type-frame",
            children: [],
            props: {},
            visual: {},
            sizing: {},
            layout: { display: { kind: "set", value: "none" } },
            descendantOverrides: [],
          } as unknown as NodeEntry,
        ],
        rootIds: [box],
        newId: workspace.newId,
      }),
    );
    const instance = workspace.execute(
      createComponent({ id: box, name: "Box", newId: workspace.newId }),
    ).plan.selectAfter![0]! as NodeId;
    // (An instance collapses into its origin root: the drawn record has the root's layout.)
    const display = (id: NodeId) => {
      const record = [...workspace.root.canvasInputs.values()].find(
        (item) => item.sourceId === id,
      );
      return record?.layout.display;
    };
    expect(display(instance)).toBe("none");
    workspace.execute(
      setWholeField({
        targets: [{ kind: "node", id: instance }],
        field: "visibility",
        value: { desktop: true },
      }),
    );
    expect(display(instance)).not.toBe("none");
    const detached = workspace.execute(
      detachInstances({ ids: [instance], newId: workspace.newId }),
    ).plan.selectAfter![0]! as NodeId;
    expect(display(detached)).not.toBe("none");
  });

  it("app-shell on the Canvas: the header is 56 high, the side is a viewport high from the top", async () => {
    const { workspace, apply, slots } = await open();
    apply("app-shell");
    const graph = workspace.runtime.graph;
    const project = graph.getEntry(graph.projectId);
    if (project?.kind !== "project") throw new Error("project");
    workspace.execute(
      catalogPageCommands.layout(
        project.pageIds[0]!,
        project.definitionIds[0]!,
        workspace.newId,
      ),
    );
    const root = workspace.root;
    const records = [...root.canvasInputs.values()];
    const of = (source: string) => {
      const record = records.find(
        (r) => r.sourceId === source && root.getGeometry([r.id]).get(r.id),
      )!;
      return root.getGeometry([record.id]).get(record.id)!;
    };
    const [header, nav, main] = slots().map((slot) => of(slot.nodeId));
    expect(header).toMatchObject({ x: 0, y: 0, width: 1920, height: 56 });
    expect(nav).toMatchObject({ x: 0, y: 0, width: 200, height: 900 });
    expect(main).toMatchObject({ x: 200, y: 56 });
  });

  it("the side stays on screen while the page scrolls, and the frame lets it", () => {
    for (const key of ["app-shell", "app-shell-end"]) {
      const preset = LAYOUT_PRESETS[key]!;
      expect(preset.containerStyle?.overflow).toBe("visible");
      expect(
        preset.slots.find((slot) => slot.name === "nav")!.defaultStyle,
      ).toMatchObject({
        position: "sticky",
        top: 0,
        height: "100vh",
        paddingTop: 56,
      });
      expect(
        preset.slots.find((slot) => slot.name === "header")!.defaultStyle,
      ).toMatchObject({ position: "sticky", top: 0, zIndex: 2 });
    }
  });

  it("the frame is painted, and a preset without a surface takes its own paint back", async () => {
    const { apply, rootId, node } = await open();
    apply("app-shell");
    expect(node(rootId).visual.overflow).toEqual({
      kind: "set",
      value: "visible",
    });
    expect(node(rootId).visual.backgroundColor).toEqual({
      kind: "set",
      value: { kind: "token", tokenId: "lib:token:color_layer-1" },
    });
    apply("holy-grail");
    expect(node(rootId).visual.backgroundColor).toBeUndefined();
    expect(node(rootId).visual.overflow).toBeUndefined();
  });

  it("a color the author set on the frame survives a preset switch", async () => {
    const { workspace, apply, rootId, node } = await open();
    apply("app-shell");
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: rootId }],
        ...catalogStyleWritesOf({ backgroundColor: "#ff0000" }),
      } as Parameters<typeof setFields>[0]),
    );
    apply("holy-grail");
    expect(node(rootId).visual.backgroundColor).toEqual({
      kind: "set",
      value: "#ff0000",
    });
  });

  it("a value the author set on a bare frame stays, also one some preset writes", async () => {
    const { workspace, apply, rootId, node } = await open();
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: rootId }],
        ...catalogStyleWritesOf({ gap: 16 }),
      } as Parameters<typeof setFields>[0]),
    );
    apply("content-index");
    expect(node(rootId).visual.gap).toEqual({ kind: "set", value: 16 });
  });

  it("no content preset writes a gap, and Basic is gone", () => {
    const content = Object.values(LAYOUT_PRESETS).filter(
      (preset) => preset.category === "content",
    );
    expect(content.map((preset) => preset.id)).toEqual([
      "content-single",
      "content-index",
      "content-dashboard",
      "content-supporting",
      "content-list-detail",
      "content-feed",
      "content-settings",
      "content-centered",
    ]);
    for (const preset of content) {
      expect(preset.containerStyle).not.toHaveProperty("gap");
      for (const slot of preset.slots)
        expect(slot.defaultStyle ?? {}).not.toHaveProperty("gap");
    }
    expect(
      PRESET_ORDER.some((key) => /^(fullscreen|vertical-)/.test(key)),
    ).toBe(false);
  });

  it("app-shell-sub: rail · sub card · main in three columns, the card hidden on a phone", async () => {
    const { apply, slots, node } = await open();
    apply("app-shell-sub");
    expect(slots().map((slot) => slot.slotName)).toEqual([
      "header",
      "nav",
      "sub",
      "main",
    ]);
    const preset = LAYOUT_PRESETS["app-shell-sub"]!;
    expect(preset.containerStyle?.gridTemplateColumns).toBe("auto auto 1fr");
    expect(
      preset.slots.find((slot) => slot.name === "sub")!.responsiveStyle?.mobile,
    ).toEqual({ display: "none" });
    // (The card's SideNav comes connected to Pages like the rail's.)
    const sub = node(slots()[2]!.nodeId);
    const side = node(sub.children[0]!);
    expect(side.binding?.collectionId).toBe("data:collection:pages");
  });

  it("the main card is base with radius 16, and no layout preset writes a margin", () => {
    for (const key of ["app-header", "app-shell", "app-shell-end"]) {
      const main = LAYOUT_PRESETS[key]!.slots.find((s) => s.name === "main")!;
      expect(main.defaultStyle).toMatchObject({
        backgroundColor: "var(--bg)",
        borderRadius: "var(--radius-xl)",
      });
    }
    expect(JSON.stringify(LAYOUT_PRESETS)).not.toMatch(/"margin/);
  });
});

describe("ADR-340 Phase 3 — Content area presets", () => {
  async function inMain() {
    const harness = await open();
    harness.apply("app-shell");
    const main = harness.slots()[2]!.nodeId;
    const applyIn = (presetKey: string) =>
      harness.workspace.execute(
        catalogLayoutPresetCommand(harness.graph, {
          rootId: main,
          presetKey,
          mode: "replace",
          newId: harness.workspace.newId,
        })!,
      );
    const inner = () => catalogLayoutSlots(harness.graph, main);
    const elements = () =>
      inner().map((slot) => {
        const entry = harness.node(slot.nodeId);
        return [
          slot.slotName,
          (entry.props.elementType as { value?: unknown })?.value,
          entry.metadata?.ariaLabel,
        ];
      });
    return { ...harness, main, applyIn, inner, elements };
  }
  const applied = (slots: ReturnType<typeof catalogLayoutSlots>) =>
    catalogAppliedPreset(slots, { otherMain: true });

  it("applies inside main with no second main, named areas, each preset recognized", async () => {
    const { applyIn, inner, elements } = await inMain();
    for (const key of [
      "content-single",
      "content-index",
      "content-dashboard",
      "content-supporting",
      "content-list-detail",
      "content-feed",
      "content-settings",
      "content-centered",
    ]) {
      applyIn(key);
      expect(applied(inner()), key).toBe(key);
      for (const [name, element, label] of elements()) {
        expect(element, `${key} ${name}`).not.toBe("main");
        expect(label, `${key} ${name}`).toBeTruthy();
      }
    }
    applyIn("content-index");
    expect(elements().map(([name, element]) => [name, element])).toEqual([
      ["header", "section"],
      ["section", "section"],
    ]);
  });

  it("another preset takes back the card values the category wrote, not the author's", async () => {
    const { workspace, applyIn, main, node } = await inMain();
    applyIn("content-settings");
    expect(node(main).visual.backgroundColor).toEqual({
      kind: "set",
      value: "transparent",
    });
    // (No content preset writes a gap — the areas touch.)
    expect(node(main).visual.gap).toBeUndefined();
    applyIn("sidebar-right");
    expect(node(main).visual.radius).toBeUndefined();
    expect(node(main).visual.backgroundColor).toBeUndefined();
    applyIn("content-single");
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: main }],
        ...catalogStyleWritesOf({ gap: 24 }),
      } as Parameters<typeof setFields>[0]),
    );
    applyIn("content-index");
    expect(node(main).visual.gap).toEqual({ kind: "set", value: 24 });
  });
});

describe("ADR-340 Phase 4 — layout landmarks", () => {
  it("the layout's slots are the landmarks, and one with no box at this width is not", async () => {
    const { workspace, apply, graph } = await open();
    apply("app-shell");
    const project = graph.getEntry(graph.projectId);
    if (project?.kind !== "project") throw new Error("project");
    workspace.execute(
      catalogPageCommands.layout(
        project.pageIds[0]!,
        project.definitionIds[0]!,
        workspace.newId,
      ),
    );
    const roles = () =>
      [...workspace.root.domInputs.values()]
        .map((record) => catalogLandmarkOf(workspace.root, record)?.role)
        .filter(Boolean)
        .sort();
    expect(roles()).toEqual(["banner", "main", "region"]);
    workspace.setBreakpoint("mobile");
    expect(roles()).toEqual(["banner", "main"]);

    // A slot of a component the page uses is not a layout slot, whatever its element.
    workspace.setBreakpoint("desktop");
    const headerSlots = [...workspace.root.domInputs.values()].filter(
      (record) => record.slot?.name === "Start" || record.slot?.name === "End",
    );
    expect(headerSlots.length).toBeGreaterThan(0);
    for (const record of headerSlots)
      expect(
        catalogLandmarkOf(workspace.root, {
          ...record,
          props: { ...record.props, elementType: "nav" },
        }),
        record.slot!.name,
      ).toBeUndefined();
  });
});
