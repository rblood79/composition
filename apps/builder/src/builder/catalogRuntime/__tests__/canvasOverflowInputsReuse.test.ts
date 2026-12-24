import "fake-indexeddb/auto";
import { afterEach, expect, it, vi } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogCanvasScene } from "../canvasScene";
import { CatalogWorkspace } from "../workspace";
import { CatalogStorage } from "../storage";
import { newCatalogProjectDocument } from "../project";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";
import { scrollNodeOf } from "../../workspace/canvas/skia/propertyNodes";
const BODY = "project:node:home-body" as NodeId;
const BOX = "project:node:reuse-box" as NodeId;
const CHILD = "project:node:reuse-child" as NodeId;
afterEach(() => vi.restoreAllMocks());
async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:overflow-reuse" as EntryId<"project">,
        name: "Overflow reads",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `overflow-reuse-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  const node = (
    id: NodeId,
    height: number,
    children: NodeId[] = [],
  ): NodeEntry => ({
    kind: "node",
    id,
    definitionId: "lib:definition:type-frame",
    children,
    props: {},
    visual: { overflow: { kind: "set", value: "auto" } },
    sizing: {
      width: { kind: "set", value: 200 },
      height: { kind: "set", value: height },
    },
    descendantOverrides: [],
  });
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [node(BOX, 100, [CHILD]), node(CHILD, 300)],
      rootIds: [BOX],
      newId: workspace.newId,
    }),
  );
  return workspace;
}
it("overflow traversal reuses the root's live Map across steps and binds a new Map on root replacement", async () => {
  const workspace = await open();
  const firstRoot = workspace.root,
    firstMap = firstRoot.canvasInputs;
  let traversalGetterReads = 0;
  vi.spyOn(firstRoot, "canvasInputs", "get").mockImplementation(() => {
    if (new Error().stack?.includes("canvasOverflow.ts"))
      traversalGetterReads++;
    return firstMap;
  });
  const scene = new CatalogCanvasScene(firstRoot);
  const box = workspace.root.recordsOfSource(BOX)[0]!;
  // (The traversal's result: the box's scroll range — its bar shows only while it scrolls.)
  const scrolls = () => scene.scrollable(box);
  const resize = (height: number) =>
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: CHILD }],
        sizing: { height: { kind: "set", value: height } },
      }),
    );
  try {
    expect(scrolls()).toBe(true);
    resize(50);
    scene.sync();
    expect(workspace.root).toBe(firstRoot);
    expect(workspace.root.canvasInputs).toBe(firstMap);
    expect(scrolls()).toBe(false);
    workspace.undo();
    scene.sync();
    expect(scrolls()).toBe(true);
    expect(traversalGetterReads).toBe(0);
    workspace.setBreakpoint("mobile");
    expect(workspace.root).not.toBe(firstRoot);
    expect(workspace.root.canvasInputs).not.toBe(firstMap);
    scene.replaceRoot(workspace.root);
    resize(50);
    scene.sync();
    expect(scrolls()).toBe(false);
    workspace.undo();
    scene.sync();
    expect(scrolls()).toBe(true);
    expect(scene.scrollBy(box, 0, 20)).toBe(true);
    scene.sync();
    expect(scrollNodeOf(box)?.scrollTop).toBe(20);
    // (its thumb: 100 of 300 — 33 px, painted 2 px shorter at each end)
    expect(scrollNodeOf(box)?.bar?.scrollbar.vertical?.height).toBe(29);
  } finally {
    scene.dispose();
    workspace.dispose();
  }
});
