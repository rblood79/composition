import "fake-indexeddb/auto";
import { beforeAll, expect, it, vi } from "vitest";
import { updatePage } from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { COMPONENTS_VIEW, PROJECT_COMPONENTS_VIEW } from "../originView";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";
import { preloadChartFamilies } from "./support/chartFamilies";

beforeAll(preloadChartFamilies);
async function open() {
  const graph = new CatalogGraph(
    newCatalogProjectDocument({
      projectId: "project:project:library-fast",
      name: "Library",
    }),
    await buildCodeCatalogLibrary(),
  );
  const engine = await nodeLayoutEngine();
  const w = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, "library-fast-" + Math.random()),
    {
      engine,
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  w.showDefinition(COMPONENTS_VIEW);
  return { w, graph, engine };
}
it("publishes one current root without updating the obsolete tree on unlock and lock", async () => {
  const { w, graph } = await open();
  try {
    const revisions: number[] = [];
    w.subscribeRoot(() => revisions.push(w.root.metrics.revision));
    for (const unlocked of [true, false]) {
      const before = w.root;
      const revision = graph.revision;
      w.setLibraryUnlocked(unlocked);
      expect(w.root === before).toBe(false);
      expect(before.metrics.revision).toBe(revision);
      expect(w.root.metrics.revision).toBe(revision + 1);
      expect(revisions.splice(0)).toEqual([revision + 1]);
      expect(w.isLibraryUnlocked).toBe(unlocked);
    }
  } finally {
    w.dispose();
  }
});
it("rolls the unlock back when the replacement cannot be laid out", async () => {
  const { w, graph, engine } = await open();
  try {
    const before = w.root,
      revision = graph.revision,
      frames = [...before.pageFrameRects()];
    const change = vi.fn();
    w.subscribeRoot(change);
    vi.spyOn(engine, "clear").mockImplementationOnce(() => {
      throw Error("engine unavailable");
    });
    expect(() => w.setLibraryUnlocked(true)).toThrow();
    expect(graph.revision).toBe(revision);
    expect(w.isLibraryUnlocked).toBe(false);
    expect(w.root === before).toBe(true);
    expect([...before.pageFrameRects()]).toEqual(frames);
    expect(change).not.toHaveBeenCalled();
    w.setLibraryUnlocked(true);
    expect(w.isLibraryUnlocked).toBe(true);
  } finally {
    w.dispose();
  }
});
it("resumes the same resolved frames across Pages and Local", async () => {
  const { w } = await open();
  try {
    const initial = w.root,
      frames = [...initial.pageFrameRects()];
    w.showDefinition(undefined);
    w.showDefinition(PROJECT_COMPONENTS_VIEW);
    expect(w.root === initial).toBe(true);
    expect([...w.root.pageFrameRects()]).toEqual(frames);
    w.showDefinition(COMPONENTS_VIEW);
    w.setLibraryUnlocked(true);
    expect(w.isLibraryUnlocked).toBe(true);
    w.undo();
    expect(w.isLibraryUnlocked).toBe(false);
  } finally {
    w.dispose();
  }
});
it.each(["refreshFonts", "refreshState", "refreshRows"] as const)(
  "discards hidden frames after %s",
  async (method) => {
    const { w } = await open();
    try {
      const initial = w.root;
      w.showDefinition(undefined);
      w[method]();
      w.showDefinition(COMPONENTS_VIEW);
      expect(w.root === initial).toBe(false);
    } finally {
      w.dispose();
    }
  },
);

it("rebuilds Components after editing the document on Pages", async () => {
  const { w, graph } = await open();
  try {
    const initial = w.root;
    w.showDefinition(undefined);
    w.execute(
      updatePage({
        id: w.session.getSnapshot().pageId!,
        fields: { name: "Edited Home" },
      }),
    );
    w.showDefinition(COMPONENTS_VIEW);
    expect(w.root === initial).toBe(false);
    expect(w.root.metrics.revision).toBe(graph.revision);
  } finally {
    w.dispose();
  }
});
