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
import { COMPONENTS_VIEW } from "../originView";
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

describe("Themes Shuffle — shuffleActiveTheme", () => {
  /** [Style, Accent, Tone, Radius] 순서로 고르는 random — 0.99 · 0.99 · 0 · 0.99 = 마지막 Style (X) · pink · slate · xl */
  const picks = () => {
    const values = [0.99, 0.99, 0, 0.99];
    let index = 0;
    return () => values[index++ % values.length]!;
  };
  const preset = (workspace: CatalogWorkspace) =>
    (
      workspace.runtime.graph.getEntry(
        "project:theme:a" as EntryId<"theme">,
      ) as ThemeEntry
    ).preset;

  it("Style · Accent · Tone · Radius 를 한 단계로 쓰고 Undo 한 번에 전부 돌린다", async () => {
    const { workspace, host } = await open();
    try {
      const before = { ...preset(workspace) };
      expect(await host.shuffleActiveTheme(picks())).toBe(true);
      const after = preset(workspace);
      expect(after.designSystem).toBe("formula");
      expect(after.tint).not.toBe(before.tint);
      expect(after.radius).toBe("xl");
      expect(workspace.undo()).toBeTruthy();
      expect({ ...preset(workspace) }).toEqual(before);
    } finally {
      workspace.dispose();
    }
  });

  it("지금과 같은 조합은 만들지 않는다", async () => {
    const { workspace, host } = await open();
    try {
      for (let step = 0; step < 6; step++) {
        const before = JSON.stringify(preset(workspace));
        const beforeSet = named(workspace);
        expect(await host.shuffleActiveTheme(() => 0)).toBe(true);
        expect(
          JSON.stringify(preset(workspace)) !== before ||
            named(workspace) !== beforeSet,
        ).toBe(true);
      }
    } finally {
      workspace.dispose();
    }
  });

  it("뒤에 고른 것이 이긴다 — 준비 중인 Shuffle 은 다른 테마로 옮겨 가면 쓰지 않는다", async () => {
    const { workspace, host } = await open();
    try {
      const before = JSON.stringify(preset(workspace));
      const shuffle = host.shuffleActiveTheme(picks());
      host.setActiveTheme("project:theme:b");
      expect(await shuffle).toBe(false);
      expect(JSON.stringify(preset(workspace))).toBe(before);
    } finally {
      workspace.dispose();
    }
  });
});

describe("Themes 패널 — Components 페이지에서 보기", () => {
  it("openComponentsPage 는 탐색기의 Components 항목과 같은 보기로 연다", async () => {
    const { workspace, host } = await open();
    try {
      expect(workspace.session.getSnapshot().definitionView).toBeUndefined();
      host.openComponentsPage();
      expect(workspace.session.getSnapshot().definitionView).toBe(
        COMPONENTS_VIEW,
      );
    } finally {
      workspace.dispose();
    }
  });
});
