import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type { EntryId } from "../../../../../../packages/shared/src/catalog/document/types";
import {
  catalogComponentPageStored,
  catalogComponentsPageEntries,
} from "../componentsPage";
import { catalogBuiltinOrigins } from "../layouts";
import {
  COMPONENTS_VIEW,
  originInstanceId,
  originSampleId,
} from "../originView";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * A Library card draws no filled instance beside its origin (user 2026-10-25 「instance 제거」,
 * 2026-11-27 「opt-in 으로」): every origin with a filled slot — not only a named list. **Why**:
 * the 10-25 removal was a list of names, so origins added after it (ActionBar · StepList ·
 * Stepper · SegmentedControl · SelectBoxGroup · ResizablePanelGroup · FilterBar …) drew it again.
 */
describe("Library card — origin without a filled instance", () => {
  it("keeps the chosen origin selected as the first Library view is stored and unlocked", async () => {
    const graph = new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:first-library",
        name: "First Library",
      }),
      await buildCodeCatalogLibrary(),
    );
    const workspace = new CatalogWorkspace(
      graph,
      new CatalogStorage(indexedDB, "first-library"),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1920, height: 1080 },
        autosaveSchedule: () => {},
      },
    );
    const list = "lib:definition:origin-component-steplist";
    const selection = () => workspace.session.getSnapshot().selection;
    workspace.showDefinition(list);
    await vi.waitFor(
      () =>
        expect(catalogComponentPageStored(graph, COMPONENTS_VIEW)).toBe(true),
      { timeout: 10000 },
    );
    const sample = workspace.itemsOfNode(originSampleId(list));
    expect(sample).toHaveLength(1);
    expect(selection()).toEqual(sample);
    workspace.setLibraryUnlocked(true);
    expect(selection()).toEqual(
      workspace.libraryOriginItems(
        graph.getDefinitionOverride(list)!.templateRootId!,
      ),
    );
    workspace.setLibraryUnlocked(false);
    expect(selection()).toEqual(sample);
    workspace.dispose();
  }, 30000);

  it("draws no `instance` cell for any built-in origin", async () => {
    const library = await buildCodeCatalogLibrary();
    const graph = new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:origin-only" as EntryId<"project">,
        name: "Origin only",
      }),
      library,
    );
    const entries = catalogComponentsPageEntries(graph);
    const origins = catalogBuiltinOrigins(library);
    // (The page is built: each origin's ◆ sample is there.)
    expect(
      origins.filter((origin) => entries.has(originSampleId(origin.id))),
    ).toHaveLength(origins.length);
    expect(
      origins
        .filter((origin) =>
          entries.has(originInstanceId(origin.id, "instance")),
        )
        .map((origin) => origin.name),
    ).toEqual([]);
  }, 60_000);
});
