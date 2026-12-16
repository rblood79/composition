import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import {
  LAYOUT_PRESETS,
  PRESET_ORDER,
} from "../../panels/properties/editors/LayoutPresetSelector/presetDefinitions";
import {
  catalogAppliedPreset,
  catalogLayoutPresetCommand,
  catalogLayoutSlots,
} from "../layoutPreset";
import { catalogNewLayoutCommand } from "../layouts";
import { catalogSlotCommands } from "../slots";
import {
  catalogMoveToSlotItems,
  catalogPageCommands,
  catalogPageContentTarget,
  catalogPageLayoutSlots,
} from "../pageSettings";
import { catalogParentOfNode } from "../insertParent";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-248 Phase 4e-6-37: Layout Preset over a catalog layout — one step that sets the body's
 * container layout (clearing the keys a preset owns, at every breakpoint layer) and puts one
 * declared frame per preset slot under it; replace removes the existing slots, merge adds the new
 * names only.
 */
async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:preset" as EntryId<"project">,
        name: "Preset",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `adr248-preset-${Math.random()}`),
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
  const node = (id: NodeId) => graph.getEntry(id) as NodeEntry;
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
  return { workspace, graph, rootId, node, apply, slots };
}
const set = (value: unknown) => ({ kind: "set", value });

describe("ADR-248 Phase 4e-6-37 Layout Preset", () => {
  it("creates the same body and main slot as applying Single, in one step", async () => {
    const { workspace, rootId, node, apply, slots } = await open();
    try {
      const snapshot = () => {
        const { visual, layout, sizing } = node(rootId);
        const main = node(slots()[0]!.nodeId);
        return {
          visual,
          layout,
          sizing,
          main: {
            ...main,
            id: undefined,
            metadata: { ...main.metadata, htmlId: undefined },
          },
        };
      };
      const initial = snapshot();
      expect(catalogAppliedPreset(slots())).toBe("content-single");
      expect(initial.main.slot).toEqual({ name: "main", required: true });
      workspace.undo();
      expect(workspace.runtime.graph.getEntry(rootId)).toBeUndefined();
      workspace.redo();
      expect(snapshot()).toEqual(initial);
      apply("content-single");
      expect(snapshot()).toEqual(initial);
    } finally {
      workspace.dispose();
    }
  });

  it("replace: the body takes the container layout and one declared frame per slot", async () => {
    const { workspace, rootId, node, apply, slots } = await open();
    // The new layout's Content slot holds an element: replace removes it with the slot.
    const [content] = slots();
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: content!.nodeId },
        entries: [
          {
            kind: "node",
            id: "project:node:inside" as NodeId,
            definitionId: "lib:definition:heading",
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: ["project:node:inside" as NodeId],
        newId: workspace.newId,
      }),
    );
    expect(slots()).toMatchObject([{ slotName: "main", childCount: 1 }]);
    const steps = workspace.history.getSnapshot().applied;

    // The body stays selected: the step selects no new slot.
    const plan = catalogLayoutPresetCommand(workspace.runtime.graph, {
      rootId,
      presetKey: "holy-grail",
      mode: "replace",
      newId: workspace.newId,
    })!(workspace.runtime.graph);
    expect(plan.selectAfter).toBeUndefined();
    apply("holy-grail");
    expect(workspace.history.getSnapshot()).toMatchObject({
      applied: steps + 1,
      labels: expect.arrayContaining(["Apply layout preset"]),
    });
    expect(slots().map((slot) => slot.slotName)).toEqual([
      "header",
      "nav",
      "main",
      "aside",
      "footer",
    ]);
    expect(workspace.runtime.graph.getEntry("project:node:inside")).toBe(
      undefined,
    );
    const body = node(rootId);
    expect(body.layout).toMatchObject({
      display: set("grid"),
      gridTemplateColumns: set("200px 1fr 200px"),
    });
    // Mobile stacks the slots (the preset's container override).
    expect(body.responsive?.mobile?.layout).toMatchObject({
      display: set("flex"),
      flexDirection: set("column"),
    });
    const nav = node(slots()[1]!.nodeId);
    expect(nav).toMatchObject({
      name: "Nav",
      slot: { name: "nav" },
      layout: { gridColumnStart: set("1"), gridRowStart: set("2") },
    });
    expect(nav.layout).not.toHaveProperty("gridArea");
    expect(catalogAppliedPreset(slots())).toBe("holy-grail");
  });

  it("switching presets clears the keys the previous one owned; merge adds new slot names only", async () => {
    const { rootId, node, apply, slots } = await open();
    apply("holy-grail");
    apply("content-index");
    const body = node(rootId);
    expect(body.layout?.display).toEqual(set("flex"));
    expect(body.layout?.flexDirection).toEqual(set("column"));
    expect(body.layout).not.toHaveProperty("gridTemplateColumns");
    expect(body.responsive?.mobile?.layout ?? {}).not.toHaveProperty("display");
    expect(slots().map((slot) => slot.slotName)).toEqual(["header", "main"]);
    // The flexible content slot is `flex: 1` as longhands.
    expect(node(slots()[1]!.nodeId).layout).toMatchObject({
      flexGrow: set("1"),
    });

    apply("holy-grail", "merge");
    expect(slots().map((slot) => slot.slotName)).toEqual([
      "header",
      "main",
      "nav",
      "aside",
      "footer",
    ]);
    // Nothing new to add: no step.
    expect(apply("content-index", "merge")).toBeUndefined();
  });

  it("each slot is named after the HTML element it is", async () => {
    const { node, apply, slots } = await open();
    const check = (key?: string) => {
      for (const slot of slots()) {
        // An origin instance (Nav · SideNavPanel — ADR-304) has its own element.
        if (slot.definitionId !== "lib:definition:type-frame") continue;
        // (ADR-340 — a preset may give two slots one element: `element` over the name.)
        const element = key
          ? LAYOUT_PRESETS[key]!.slots.find((s) => s.name === slot.slotName)
              ?.element
          : undefined;
        expect(node(slot.nodeId).props.elementType).toEqual(
          set(element ?? slot.slotName),
        );
      }
    };
    // A new layout's slot is the page's main content.
    expect(slots().map((slot) => slot.slotName)).toEqual(["main"]);
    check();
    for (const key of PRESET_ORDER) {
      apply(key);
      check(key);
    }
  });

  it("every preset applies and is the one marked applied", async () => {
    const { apply, slots } = await open();
    for (const key of PRESET_ORDER) {
      expect(apply(key)).toBeDefined();
      expect(catalogAppliedPreset(slots())).toBe(key);
    }
  });

  // The applied mark tells presets apart by the slots' (name · origin · display).
  it("presets differ in the slots' (name, origin, display) signature", () => {
    const shapes = Object.values(LAYOUT_PRESETS).map((preset) =>
      JSON.stringify(
        preset.slots.map((slot) => [
          slot.name,
          slot.instanceOf ?? "frame",
          slot.defaultStyle?.display ?? null,
        ]),
      ),
    );
    expect(new Set(shapes).size).toBe(Object.keys(LAYOUT_PRESETS).length);
  });

  it("a slot declared by hand in a layout is named after its frame's element", async () => {
    const { workspace, rootId, node, slots } = await open();
    const frame = (id: string, elementType?: string) => {
      const nodeId = `project:node:${id}` as NodeId;
      workspace.execute(
        insertNodes({
          parent: { kind: "node", id: rootId },
          entries: [
            {
              kind: "node",
              id: nodeId,
              definitionId: "lib:definition:type-frame",
              children: [],
              props: elementType
                ? { elementType: { kind: "set", value: elementType } }
                : {},
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
          rootIds: [nodeId],
          newId: workspace.newId,
        }),
      );
      return nodeId;
    };
    const declare = (id: NodeId) => {
      workspace.execute(catalogSlotCommands.add(id));
      return [node(id).slot?.name, node(id).props.elementType];
    };
    // A tag the author chose names the slot.
    expect(declare(frame("a", "header"))).toEqual(["header", set("header")]);
    // The layout has its `main` already: another one would be a second <main>.
    expect(declare(frame("b"))).toEqual(["section", set("section")]);
    workspace.execute(
      catalogSlotCommands.declare(slots()[0]!.nodeId, undefined),
    );
    const [first] = (node(rootId).children as NodeId[]).filter(
      (id) => !node(id).slot,
    );
    // That frame is still a <main> element.
    expect(node(first!).props.elementType).toEqual(set("main"));
    expect(declare(first!)).toEqual(["main", set("main")]);
  });

  it("a page using a layout with several slots chooses the slot its content fills", async () => {
    const { workspace, graph, apply } = await open();
    apply("holy-grail");
    const project = graph.getEntry(graph.projectId);
    if (project?.kind !== "project") throw new Error("project");
    const [pageId] = project.pageIds;
    const page = () => graph.getEntry(pageId!);
    // The page body (one root) becomes the layout's instance.
    const body = (page() as unknown as { children: NodeId[] }).children[0]!;
    workspace.execute(
      catalogPageCommands.layout(
        pageId!,
        project.definitionIds[0] as never,
        workspace.newId,
      ),
    );
    const choice = () => catalogPageLayoutSlots(graph, pageId!)!;
    const nameOf = (path: string | undefined) =>
      choice().slots.find((slot) => slot.path.join() === path)?.name;
    expect(choice().slots.map((slot) => slot.name)).toEqual([
      "header",
      "nav",
      "main",
      "aside",
      "footer",
    ]);
    // The content slot by default (its role), not the first slot.
    expect(nameOf(choice().current)).toBe("main");
    const header = choice().slots.find((slot) => slot.name === "header")!;
    workspace.execute(
      catalogPageCommands.layout(
        pageId!,
        project.definitionIds[0] as never,
        workspace.newId,
        header.path,
      ),
    );
    expect(nameOf(choice().current)).toBe("header");
    // The page body itself is the instance; the chosen slot holds its content (none yet).
    expect((page() as unknown as { children: NodeId[] }).children).toEqual([
      body,
    ]);
    const instance = graph.getEntry(body) as NodeEntry;
    expect(instance.descendantOverrides).toMatchObject([
      { kind: "fillSlot", childIds: [] },
    ]);
  });

  // The old per-element Target Slot, as a move (user 2026-10-19 — "Move to slot ▸").
  it("Move to slot lists the layout's other slots and moves the selection to one in a step", async () => {
    const { workspace, graph, apply } = await open();
    apply("holy-grail");
    const project = graph.getEntry(graph.projectId);
    if (project?.kind !== "project") throw new Error("project");
    const [pageId] = project.pageIds;
    const body = (graph.getEntry(pageId!) as unknown as { children: NodeId[] })
      .children[0]!;
    workspace.execute(
      catalogPageCommands.layout(
        pageId!,
        project.definitionIds[0] as never,
        workspace.newId,
      ),
    );
    const content = catalogPageContentTarget(graph, body);
    if (content?.kind !== "descendant") throw new Error("content slot");
    const card = "project:node:card" as NodeId;
    workspace.execute(
      insertNodes({
        parent: {
          kind: "descendant",
          ownerId: content.ownerId,
          address: content.address,
        },
        entries: [
          {
            kind: "node",
            id: card,
            definitionId: "lib:definition:type-frame",
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: [card],
        newId: workspace.newId,
      }),
    );
    const names = () =>
      catalogMoveToSlotItems(graph, [card], workspace.newId).map(
        (item) => item.name,
      );
    expect(names()).toEqual(["header", "nav", "aside", "footer"]);
    const depth = workspace.runtime.historyDepth.undo;
    workspace.execute(
      catalogMoveToSlotItems(graph, [card], workspace.newId).find(
        (item) => item.name === "header",
      )!.command,
    );
    expect(workspace.runtime.historyDepth.undo).toBe(depth + 1);
    const header = catalogPageLayoutSlots(graph, pageId!)!.slots.find(
      (slot) => slot.name === "header",
    )!;
    expect(catalogParentOfNode(graph, card)).toMatchObject({
      kind: "descendant",
      ownerId: body,
      address: { templatePath: header.path },
    });
    expect(names()).toEqual(["nav", "main", "aside", "footer"]);
    // The layout instance itself, and a page without a layout, offer nothing.
    expect(catalogMoveToSlotItems(graph, [body], workspace.newId)).toEqual([]);
    workspace.undo();
    workspace.undo();
    workspace.undo();
    expect(catalogMoveToSlotItems(graph, [body], workspace.newId)).toEqual([]);
  });

  // A page's content lives in the layout's slots: changing the layout must not take it along.
  async function pageInLayout() {
    const ctx = await open();
    const { workspace, graph, apply } = ctx;
    apply("holy-grail");
    const project = graph.getEntry(graph.projectId);
    if (project?.kind !== "project") throw new Error("project");
    const [pageId] = project.pageIds;
    const definitionId = project.definitionIds[0] as EntryId<"definition">;
    const body = (graph.getEntry(pageId!) as unknown as { children: NodeId[] })
      .children[0]!;
    workspace.execute(
      catalogPageCommands.layout(pageId!, definitionId, workspace.newId),
    );
    const put = (slotName: string, id: string) => {
      const slot = catalogPageLayoutSlots(graph, pageId!)!.slots.find(
        (item) => item.name === slotName,
      )!;
      const nodeId = `project:node:${id}` as NodeId;
      workspace.execute(
        insertNodes({
          parent: {
            kind: "descendant",
            ownerId: body,
            address: { instances: [body], templatePath: [...slot.path] },
          },
          entries: [
            {
              kind: "node",
              id: nodeId,
              definitionId: "lib:definition:heading",
              children: [],
              props: {},
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
          rootIds: [nodeId],
          newId: workspace.newId,
        }),
      );
      return nodeId;
    };
    const slotOf = (id: NodeId) => {
      const parent = catalogParentOfNode(graph, id);
      if (parent?.kind !== "descendant") return undefined;
      return catalogPageLayoutSlots(graph, pageId!)!.slots.find(
        (item) => item.path.join() === parent.address.templatePath.join(),
      )?.name;
    };
    return { ...ctx, pageId: pageId!, definitionId, put, slotOf };
  }

  it("replacing the preset of a used layout keeps the page's content", async () => {
    const { graph, apply, put, slotOf, workspace } = await pageInLayout();
    const kept = put("header", "in-header");
    const moved = put("aside", "in-aside");
    const main = put("main", "in-main");
    apply("content-index");
    expect(graph.getEntry(kept)).toBeDefined();
    expect(graph.getEntry(moved)).toBeDefined();
    expect(graph.getEntry(main)).toBeDefined();
    // The slot of the same name; content of a slot that is gone goes to the content slot.
    expect([kept, moved, main].map(slotOf)).toEqual(["header", "main", "main"]);
    workspace.undo();
    expect([kept, moved, main].map(slotOf)).toEqual([
      "header",
      "aside",
      "main",
    ]);
  });

  it("switching a page to another layout keeps the page's content", async () => {
    const { graph, pageId, put, slotOf, workspace } = await pageInLayout();
    const kept = put("header", "in-header");
    const main = put("main", "in-main");
    workspace.execute(catalogNewLayoutCommand("Other", workspace.newId));
    const project = graph.getEntry(graph.projectId);
    if (project?.kind !== "project") throw new Error("project");
    workspace.execute(
      catalogPageCommands.layout(
        pageId,
        project.definitionIds[1] as EntryId<"definition">,
        workspace.newId,
      ),
    );
    expect(graph.getEntry(kept)).toBeDefined();
    expect(graph.getEntry(main)).toBeDefined();
    expect([kept, main].map(slotOf)).toEqual(["main", "main"]);
  });
});
