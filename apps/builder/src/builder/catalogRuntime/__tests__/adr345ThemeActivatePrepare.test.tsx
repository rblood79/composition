import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { preloadChartFamilies } from "./support/chartFamilies";

/**
 * ADR-345 Phase 3 — a theme naming a built-in set this session has not used yet (the project was opened on
 * another theme) is prepared when ANY step makes it the active theme — the workspace asks once per set from
 * the one place a theme is applied (`prepareDesignSystem`), so a theme activated, removed-into or undone-into
 * all reach it. Modules are loaded again after the first session so the registry starts without the set.
 */
beforeAll(preloadChartFamilies);

describe("a theme naming a set this session has not prepared", () => {
  it("is drawn with the default set until the workspace has prepared the set, then draws the theme again", async () => {
    // session 1: a project with theme A (default) and theme B naming shadcn
    const one = await load();
    const { document } = await one.project("themes-a");
    one.dispose();

    // session 2: a new page load — the registry has no shadcn
    vi.resetModules();
    const two = await load();
    expect(two.designSystemAvailability("shadcn")).toBe("missing");
    const asked: string[] = [];
    const workspace = await two.open(document, (id) => {
      asked.push(id);
      return two.ensureBuiltInDesignSystem(id);
    });
    expect(asked).toEqual([]); // (theme A names the default set)
    workspace.execute(two.setActiveTheme({ id: "project:theme:b" as never }));
    expect(asked).toEqual(["shadcn"]);
    // (The set is loaded by a dynamic import — past the 1 s default under a full run's load.)
    await vi.waitFor(
      () => expect(two.designSystemAvailability("shadcn")).toBe("prepared"),
      { timeout: 20_000 },
    );
    // the theme is drawn again with its set (no `designSystemMissing` left)
    await vi.waitFor(() =>
      expect(
        two.catalogBuilderThemeState(workspace.runtime.graph)
          .designSystemMissing,
      ).toBeUndefined(),
    );
    // asked once per set: a second theme step does not ask again
    workspace.execute(two.setActiveTheme({ id: "project:theme:a" as never }));
    workspace.execute(two.setActiveTheme({ id: "project:theme:b" as never }));
    expect(asked).toEqual(["shadcn"]);
    workspace.dispose();
  }, 60_000);
});

async function load() {
  const [
    { CatalogGraph },
    { buildCodeCatalogLibrary },
    commands,
    designSystem,
    registry,
    { newCatalogProjectDocument },
    { CatalogStorage },
    theme,
    { catalogBuilderThemeState },
    { CatalogWorkspace },
    { nodeLayoutEngine },
  ] = await Promise.all([
    import("../../../../../../packages/shared/src/catalog/document/graph"),
    import("../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary"),
    import("../../../../../../packages/shared/src/catalog/commands"),
    import("../designSystem"),
    import("../../../../../../packages/shared/src/catalog/designSystem/registry"),
    import("../project"),
    import("../storage"),
    import("../theme"),
    import("../builderTheme"),
    import("../workspace"),
    import("./support/nodeLayoutEngine"),
  ]);
  const preset = (designSystem?: string) => ({
    ...theme.CATALOG_DEFAULT_THEME_PRESET,
    ...(designSystem ? { designSystem } : {}),
  });
  const entry = (id: string, name: string, ds?: string) =>
    ({
      kind: "theme",
      id,
      name,
      tokenIds: [],
      preset: preset(ds),
    }) as never;
  let live: InstanceType<typeof CatalogWorkspace> | undefined;
  const open = async (
    document: unknown,
    prepareDesignSystem?: (id: string) => Promise<unknown>,
  ) => {
    const library = await buildCodeCatalogLibrary();
    const storage = new CatalogStorage(
      indexedDB,
      `adr345-activate-${Math.random()}`,
    );
    live = new CatalogWorkspace(
      new CatalogGraph(document as never, library),
      storage,
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1000, height: 800 },
        autosaveSchedule: () => {},
        theme: catalogBuilderThemeState,
        ...(prepareDesignSystem ? { prepareDesignSystem } : {}),
      },
    );
    return live;
  };
  return {
    ...commands,
    ...designSystem,
    designSystemAvailability: registry.designSystemAvailability,
    catalogBuilderThemeState,
    open,
    dispose: () => live?.dispose(),
    async project(name: string) {
      const library = await buildCodeCatalogLibrary();
      const document = newCatalogProjectDocument({
        projectId: `project:project:${name}` as never,
        name,
      });
      const workspace = await open(document);
      await designSystem.ensureBuiltInDesignSystem("shadcn");
      workspace.execute(
        commands.createTheme({
          theme: entry("project:theme:a", "A"),
          activate: true,
        }),
      );
      workspace.execute(
        commands.createTheme({
          theme: entry("project:theme:b", "B", "shadcn"),
        }),
      );
      return { document: workspace.runtime.graph.exportDocument(), library };
    },
  };
}
