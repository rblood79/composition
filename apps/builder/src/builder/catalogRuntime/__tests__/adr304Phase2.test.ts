import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeEntry,
  NodeId,
  TemplateId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  insertNodes,
  layoutContainerOf,
  layoutContentSlotPath,
  layoutHasOtherMain,
} from "../../../../../../packages/shared/src/catalog/commands";
import {
  catalogAppliedPreset,
  catalogLayoutPresetCommand,
  catalogLayoutSlots,
} from "../layoutPreset";
import { catalogNewLayoutCommand } from "../layouts";
import { catalogPageCommands, catalogPageLayoutSlots } from "../pageSettings";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/** ADR-304 Phase 2 — a preset applied inside a content area of a layout. */
async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr304p2" as EntryId<"project">,
        name: "ADR304P2",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `adr304p2-${Math.random()}`),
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
  const apply = (
    target: NodeId,
    presetKey: string,
    mode: "replace" | "merge" = "replace",
  ) => {
    const command = catalogLayoutPresetCommand(graph, {
      rootId: target,
      presetKey,
      mode,
      newId: workspace.newId,
    });
    if (command) workspace.execute(command);
    return command;
  };
  const slotNamed = (container: NodeId, name: string) =>
    catalogLayoutSlots(graph, container).find((s) => s.slotName === name)!
      .nodeId;
  return {
    workspace,
    graph,
    project,
    definition,
    rootId,
    node,
    apply,
    slotNamed,
  };
}

describe("ADR-304 Phase 2 — container-level presets", () => {
  it("layoutContainerOf: the root is the frame, a Frame slot is a content area, other nodes are not", async () => {
    const { graph, definition, rootId, apply, slotNamed } = await open();
    apply(rootId, "sidebar-right");
    const aside = slotNamed(rootId, "aside");
    expect(layoutContainerOf(graph, rootId)).toEqual({
      definitionId: definition.id,
      isRoot: true,
    });
    expect(layoutContainerOf(graph, aside)).toEqual({
      definitionId: definition.id,
      isRoot: false,
    });
    expect(layoutContainerOf(graph, "project:node:nope" as NodeId)).toBe(
      undefined,
    );
    // A page body is not a layout container.
    const project = graph.getEntry(graph.projectId) as unknown as {
      pageIds: string[];
    };
    const page = graph.getEntry(project.pageIds[0]!) as unknown as {
      children: NodeId[];
    };
    expect(layoutContainerOf(graph, page.children[0]!)).toBe(undefined);
  });

  it("a content preset applies inside a slot; a second replace there works (was NOT_A_LAYOUT)", async () => {
    const { workspace, graph, rootId, apply, slotNamed } = await open();
    const main = slotNamed(rootId, "main");
    expect(apply(main, "content-index")).toBeDefined();
    // The container is the layout's `main`: a `main` inside it would nest, so it is a `section`.
    expect(catalogLayoutSlots(graph, main).map((s) => s.slotName)).toEqual([
      "header",
      "section",
    ]);
    // The same container again — `ownerOf(main)` is a template node, the layout comes from layoutContainerOf.
    expect(() => apply(main, "content-single")).not.toThrow();
    expect(catalogLayoutSlots(graph, main).map((s) => s.slotName)).toEqual([
      "section",
    ]);
    expect(workspace.runtime.historyDepth.undo).toBeGreaterThan(0);
  });

  it("a frame-scope preset does not apply inside a content area", async () => {
    const { rootId, apply, slotNamed } = await open();
    const main = slotNamed(rootId, "main");
    expect(apply(main, "app-shell")).toBeUndefined();
    expect(apply(main, "holy-grail")).toBeUndefined();
  });

  it("R6: with another `main` in the layout the preset's main becomes a section (name and element)", async () => {
    const { graph, definition, rootId, node, apply, slotNamed } = await open();
    apply(rootId, "sidebar-right");
    const aside = slotNamed(rootId, "aside");
    expect(layoutHasOtherMain(graph, definition.id, aside)).toBe(true);
    apply(aside, "content-single");
    const [inner] = catalogLayoutSlots(graph, aside);
    expect(inner!.slotName).toBe("section");
    expect(node(inner!.nodeId).props.elementType).toEqual({
      kind: "set",
      value: "section",
    });
    // The marked preset follows the same conversion.
    expect(
      catalogAppliedPreset(catalogLayoutSlots(graph, aside), {
        otherMain: true,
      }),
    ).toBe("content-single");
  });

  it("R6: a layout's only main is the container itself — the inner preset's main is a section there; a div container keeps main", async () => {
    const { graph, definition, rootId, apply, slotNamed } = await open();
    apply(rootId, "content-index");
    // The container's own direct slots are not "another" main …
    const header = slotNamed(rootId, "header");
    expect(layoutHasOtherMain(graph, definition.id, header)).toBe(true);
    // … but a container that is the `main` slot itself is one: a main inside it would be nested.
    const main = slotNamed(rootId, "main");
    expect(layoutHasOtherMain(graph, definition.id, main)).toBe(true);
    apply(main, "content-index");
    expect(
      catalogLayoutSlots(graph, main).map((slot) => slot.slotName),
    ).toEqual(["header", "section"]);
    // With no main anywhere (a layout of div slots) the inner preset keeps its main.
    const { graph: g2, definition: d2, rootId: r2, apply: a2 } = await open();
    a2(r2, "content-index");
    expect(layoutHasOtherMain(g2, d2.id, r2)).toBe(false);
  });

  it("R1: the page's content fills the innermost slot; Page Properties name it by its path", async () => {
    const { workspace, graph, project, definition, rootId, apply, slotNamed } =
      await open();
    const main = slotNamed(rootId, "main");
    apply(main, "content-index");
    const inner = slotNamed(main, "section");
    expect(layoutContentSlotPath(graph, definition.id)!.at(-1)).toBe(inner);
    const [pageId] = project.pageIds;
    workspace.execute(
      catalogPageCommands.layout(pageId!, definition.id, workspace.newId),
    );
    const names = catalogPageLayoutSlots(graph, pageId!)!.slots.map(
      (slot) => slot.name,
    );
    expect(names).toContain("main ▸ section");
    expect(names).toContain("main ▸ header");
  });

  it("R2: releasing a layout returns outer-slot content before the content of the slots inside", async () => {
    const { workspace, graph, project, definition, rootId, apply, slotNamed } =
      await open();
    const main = slotNamed(rootId, "main");
    apply(main, "content-index");
    const [pageId] = project.pageIds;
    const page = () =>
      graph.getEntry(pageId!) as unknown as { children: NodeId[] };
    const body = page().children[0]!;
    const innerSlots = catalogLayoutSlots(graph, main);
    const pathTo = (slot: NodeId) =>
      [rootId, main, slot] as unknown as TemplateId[];
    const card = (id: string) =>
      ({
        kind: "node",
        id,
        definitionId: "lib:definition:type-frame",
        children: [],
        props: {},
        visual: {},
        sizing: {},
        descendantOverrides: [],
      }) as unknown as NodeEntry;
    workspace.execute(
      catalogPageCommands.layout(
        pageId!,
        definition.id,
        workspace.newId,
        pathTo(innerSlots[1]!.nodeId),
      ),
    );
    // Content in the inner `main`, then in the inner `header` (slot order: header, main).
    for (const [id, slot] of [
      ["project:node:a", innerSlots[1]!.nodeId],
      ["project:node:b", innerSlots[0]!.nodeId],
    ] as const) {
      workspace.execute(
        insertNodes({
          parent: {
            kind: "descendant",
            ownerId: body,
            address: { instances: [body], templatePath: pathTo(slot) },
          },
          entries: [card(id)],
          rootIds: [id as NodeId],
          newId: workspace.newId,
        }),
      );
    }
    workspace.execute(
      catalogPageCommands.layout(pageId!, undefined, workspace.newId),
    );
    const released = (graph.getEntry(body) as NodeEntry).children;
    // header (b) before main (a) — template order within the inner level.
    expect(released.indexOf("project:node:b" as NodeId)).toBeLessThan(
      released.indexOf("project:node:a" as NodeId),
    );
  });
});
