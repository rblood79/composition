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
  layoutContentSlotPath,
} from "../../../../../../packages/shared/src/catalog/commands";
import {
  catalogLayoutPresetCommand,
  catalogLayoutSlots,
} from "../layoutPreset";
import { catalogNewLayoutCommand } from "../layouts";
import { catalogPageCommands, catalogPageContentTarget } from "../pageSettings";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-304 Phase 0 probes — what the code does today with a slot nested in a slot (the inside of a
 * preset applied to a container). Results are recorded in the breakdown §7.
 */
async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr304" as EntryId<"project">,
        name: "ADR304",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `adr304-${Math.random()}`),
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
  const outer = catalogLayoutSlots(graph, rootId)[0]!.nodeId;
  const inner = "project:node:inner" as NodeId;
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: outer },
      entries: [
        {
          kind: "node",
          id: inner,
          definitionId: "lib:definition:type-frame",
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
          slot: { name: "bottom", required: false },
        } as NodeEntry,
      ],
      rootIds: [inner],
      newId: workspace.newId,
    }),
  );
  return { workspace, graph, project, definition, rootId, outer, inner };
}

describe("ADR-304 Phase 0 probes", () => {
  it("P1: catalogLayoutSlots stops at the outer slot (inner one hidden)", async () => {
    const { graph, rootId, outer } = await open();
    expect(catalogLayoutSlots(graph, rootId).map((s) => s.nodeId)).toEqual([
      outer,
    ]);
  });

  it.fails(
    "P2 (RED for Phase 2): the page's default content slot is the innermost one",
    async () => {
      const { graph, definition, outer, inner } = await open();
      const path = layoutContentSlotPath(graph, definition.id);
      // Today: `main` (outer) wins by name — the inner `bottom` is not reached.
      expect(path?.at(-1)).toBe(inner);
      expect(path?.at(-1)).not.toBe(outer);
    },
  );

  it("P3: content in an inner slot survives a preset replace on the root (moveLayoutContent)", async () => {
    const { workspace, graph, project, definition, rootId, inner } =
      await open();
    const [pageId] = project.pageIds;
    const body = (graph.getEntry(pageId!) as unknown as { children: NodeId[] })
      .children[0]!;
    const rootPath = [rootId, ...[]] as TemplateId[];
    void rootPath;
    const outerPath = graph.getEntry(rootId) as NodeEntry;
    const path = [
      rootId as unknown as TemplateId,
      outerPath.children[0] as unknown as TemplateId,
      inner as unknown as TemplateId,
    ];
    workspace.execute(
      catalogPageCommands.layout(pageId!, definition.id, workspace.newId, path),
    );
    const target = catalogPageContentTarget(graph, body);
    if (target?.kind !== "descendant") throw new Error("target");
    const card = "project:node:card" as NodeId;
    workspace.execute(
      insertNodes({
        parent: {
          kind: "descendant",
          ownerId: target.ownerId,
          address: target.address,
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
          } as NodeEntry,
        ],
        rootIds: [card],
        newId: workspace.newId,
      }),
    );
    const command = catalogLayoutPresetCommand(graph, {
      rootId,
      presetKey: "fullscreen",
      mode: "replace",
      newId: workspace.newId,
    });
    workspace.execute(command!);
    const instance = graph.getEntry(body) as NodeEntry;
    const filled = instance.descendantOverrides.flatMap((item) =>
      item.kind === "fillSlot" ? item.childIds : [],
    );
    expect(filled).toContain(card);
  });
});
