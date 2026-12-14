import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";
import { preloadChartFamilies } from "./support/chartFamilies";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  ThemeEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { createTheme } from "../../../../../../packages/shared/src/catalog/commands";
import { createCatalogThemesHost } from "../../panels/themes/catalog/catalogThemesHost";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import {
  CATALOG_DEFAULT_THEME_PRESET,
  catalogThemeDesignSystemId,
} from "../theme";
import { catalogBuilderThemeState } from "../builderTheme";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-345 Phase 3 — the Themes panel's Style select (`setActiveThemeDesignSystem`): the latest pick wins
 * over a built-in set still preparing, and a pick writes the theme that was active when it was made.
 */
beforeAll(preloadChartFamilies);

const theme = (id: string, name: string): ThemeEntry => ({
  kind: "theme",
  id: id as EntryId<"theme">,
  name,
  tokenIds: [],
  preset: { ...CATALOG_DEFAULT_THEME_PRESET },
});

async function open() {
  const library = await buildCodeCatalogLibrary();
  const document = newCatalogProjectDocument({
    projectId: "project:project:themes-host" as EntryId<"project">,
    name: "Host",
  });
  const storage = new CatalogStorage(indexedDB, `adr345-host-${Math.random()}`);
  await storage.create(document, library);
  const workspace = new CatalogWorkspace(
    new CatalogGraph(document, library),
    storage,
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
      theme: catalogBuilderThemeState,
    },
  );
  workspace.execute(
    createTheme({ theme: theme("project:theme:a", "A"), activate: true }),
  );
  workspace.execute(createTheme({ theme: theme("project:theme:b", "B") }));
  return { workspace, host: createCatalogThemesHost(workspace) };
}
const named = (workspace: CatalogWorkspace) =>
  catalogThemeDesignSystemId(workspace.runtime.graph);
const themeNamed = (workspace: CatalogWorkspace, id: string) =>
  (workspace.runtime.graph.getEntry(id as EntryId<"theme">) as ThemeEntry)
    .preset.designSystem;

describe("ADR-345 Phase 3 — Style select", () => {
  it("a pick prepares the built-in set and names it in the active theme", async () => {
    const { workspace, host } = await open();
    try {
      expect(await host.setActiveThemeDesignSystem("shadcn")).toBe(true);
      expect(named(workspace)).toBe("shadcn");
      // the same pick again changes nothing; the default set is picked back
      expect(await host.setActiveThemeDesignSystem("shadcn")).toBe(false);
      expect(await host.setActiveThemeDesignSystem("spectrum2")).toBe(true);
      expect(named(workspace)).toBeUndefined(); // (the default set is the absent field)
    } finally {
      workspace.dispose();
    }
  });

  it("the latest pick wins: a set still preparing when another is picked is dropped", async () => {
    const { workspace, host } = await open();
    try {
      await host.setActiveThemeDesignSystem("shadcn");
      await host.setActiveThemeDesignSystem("spectrum2");
      // shadcn is prepared now: a pick and its undoing, made without waiting
      const first = host.setActiveThemeDesignSystem("shadcn");
      const second = host.setActiveThemeDesignSystem("spectrum2");
      expect(await first).toBe(false);
      expect(await second).toBe(false); // (the theme still names the default — nothing to change)
      expect(named(workspace)).toBeUndefined(); // (the default set is the absent field)
    } finally {
      workspace.dispose();
    }
  });

  it("a pick writes the theme that was active when it was made", async () => {
    const { workspace, host } = await open();
    try {
      const pick = host.setActiveThemeDesignSystem("shadcn");
      host.setActiveTheme("project:theme:b");
      expect(await pick).toBe(false);
      expect(themeNamed(workspace, "project:theme:a")).toBeUndefined();
      expect(themeNamed(workspace, "project:theme:b")).toBeUndefined();
    } finally {
      workspace.dispose();
    }
  });
});
