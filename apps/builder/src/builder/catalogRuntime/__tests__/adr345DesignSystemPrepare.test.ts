import "fake-indexeddb/auto";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { preloadChartFamilies } from "./support/chartFamilies";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  ThemeEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  createTheme,
  setActiveTheme,
  updateTheme,
} from "../../../../../../packages/shared/src/catalog/commands";
import {
  activeDesignSystem,
  setActiveDesignSystem,
} from "../../../../../../packages/shared/src/catalog/designSystem/active";
import { designSystemBundleCss } from "../../../../../../packages/shared/src/catalog/designSystem/bundleCss";
import {
  libraryDesignSystem,
  preparedDesignSystemLibrary,
} from "../../../../../../packages/shared/src/catalog/designSystem/library";
import {
  designSystemAvailability,
  designSystemById,
  registerHydratedDesignSystem,
} from "../../../../../../packages/shared/src/catalog/designSystem/registry";
import { registerDesignSystem } from "../../../../../../packages/shared/src/catalog/designSystem/register";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../../../../../packages/shared/src/catalog/designSystem/spectrum2";
import type { ActiveDesignSystem } from "../../../../../../packages/shared/src/catalog/designSystem/types";
import type { ComponentRulesTable } from "../../../../../../packages/shared/src/types/catalog-style.types";
import { CatalogPreviewSession } from "../../../../../../packages/shared/src/catalog/runtime/catalogPreviewSession";
import { installThemeMaps } from "../../../../../../packages/shared/src/catalog/runtime/themeMaps";
import { loadThemeLadders } from "../../../../../../packages/shared/src/catalog/runtime/themeLadders";
import {
  DesignSystemRefusedError,
  onBuilderDesignSystemPrepared,
  builderDesignSystemSettled,
  prepareBuilderDesignSystem,
  preparedBuilderDesignSystems,
  registerBuilderDesignSystem,
} from "../designSystem";
import { NullLayoutEngine } from "../nullLayoutEngine";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import {
  CATALOG_DEFAULT_THEME_PRESET,
  catalogActiveTheme,
  catalogThemeState,
} from "../theme";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-345 Phase 2 (2c) — the Builder prepares a set before a theme may name it (generator-side
 * checks → bundle CSS → library), refuses one that fails its checks, and hands prepared sets to the
 * Preview before its snapshot; the Preview hydrates the set and draws a theme naming it once its
 * library is ready.
 */
const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const base = SPECTRUM2_DESIGN_SYSTEM;
const table = base.table as unknown as Record<string, any>;
const PROBE_THEME = "project:theme:probe" as EntryId<"theme">;

/** A stored set: control M 40 (a token set — no rule replaced). */
function stored(id: string) {
  return {
    id,
    name: id,
    tokens: {
      ...json(base.tokens),
      controlHeight: { ...base.tokens.controlHeight, M: 40 },
    },
    rules: {},
  };
}

afterEach(() => {
  setActiveDesignSystem(base);
  installThemeMaps(null);
});
beforeAll(async () => {
  await preloadChartFamilies();
  await loadThemeLadders();
});

const theme = (id: EntryId<"theme">): ThemeEntry => ({
  kind: "theme",
  id,
  name: id,
  tokenIds: [],
  preset: { ...CATALOG_DEFAULT_THEME_PRESET },
});

describe("ADR-345 2c — preparing a set in the Builder", () => {
  it("refuses a set whose checks fail: no bundle, no library", async () => {
    const rule = json(table.DateField);
    rule.structure.composition = {
      ...rule.structure.composition,
      delegation: undefined,
    };
    const broken: ActiveDesignSystem = {
      id: "probe-refused",
      revision: 0,
      tokens: base.tokens,
      table: { ...base.table, DateField: rule } as ComponentRulesTable,
      replacedTypes: new Set(["DateField"]),
      contrastPairs: [],
    };
    const failure = await prepareBuilderDesignSystem(broken, {}).catch(
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(DesignSystemRefusedError);
    expect((failure as DesignSystemRefusedError).rejections[0]?.check).toBe(
      "V12",
    );
    expect(preparedDesignSystemLibrary(broken)).toBeUndefined();
    expect(designSystemBundleCss(broken)).toBeUndefined();
    expect(preparedBuilderDesignSystems().some((p) => p.set === broken)).toBe(
      false,
    );
  });

  it("prepares a registered set (bundle, then library) and the Preview gets it before its snapshot", async () => {
    const heard: string[] = [];
    const stop = onBuilderDesignSystemPrepared((p) => heard.push(p.set.id));
    const set = await registerBuilderDesignSystem(stored("probe-prepare"));
    stop();
    expect(heard).toEqual(["probe-prepare"]);
    expect(designSystemBundleCss(set)).toBeTypeOf("string");
    expect(preparedDesignSystemLibrary(set)).toBeDefined();
    expect(libraryDesignSystem(preparedDesignSystemLibrary(set)!)).toBe(set);

    const library = await buildCodeCatalogLibrary();
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:adr345-prepare" as EntryId<"project">,
          name: "Prepare",
        }),
        library,
      ),
      new CatalogStorage(indexedDB, `adr345-prepare-${Math.random()}`),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1000, height: 800 },
        autosaveSchedule: () => {},
        theme: catalogThemeState,
      },
    );
    workspace.execute(
      createTheme({
        theme: theme("project:theme:base" as EntryId<"theme">),
        activate: true,
      }),
    );
    workspace.execute(createTheme({ theme: theme(PROBE_THEME) }));
    const posted: string[] = [];
    const channel = workspace.attachPreview({
      post: (message) => posted.push(message.type),
    });
    channel.onReady();
    const first = posted.indexOf("CATALOG_SNAPSHOT");
    expect(posted.slice(0, first)).toContain("CATALOG_DESIGN_SYSTEM");
    // A set is sent once per Preview document; a new document gets it again.
    posted.length = 0;
    channel.onPreviewMessage({
      type: "CATALOG_SNAPSHOT_REQUEST",
      version: 1,
      haveRevision: null,
    });
    expect(posted).not.toContain("CATALOG_DESIGN_SYSTEM");
    channel.onReady();
    expect(posted).toContain("CATALOG_DESIGN_SYSTEM");

    // 2d — the theme's field names the prepared set.
    workspace.execute(
      updateTheme({ id: PROBE_THEME, preset: { designSystem: set.id } }),
    );
    workspace.execute(setActiveTheme({ id: PROBE_THEME }));
    expect(activeDesignSystem()).toBe(set);
    workspace.dispose();
  });
});

describe("ADR-345 2d — opening a project waits for its theme's set", () => {
  it("settles once the set being prepared is prepared · refused (an unknown id does not wait)", async () => {
    const definition = stored("probe-2d-settle");
    const registered = registerDesignSystem(definition);
    if (!registered.ok) throw new Error("probe");
    const running = prepareBuilderDesignSystem(registered.set, definition);
    expect(designSystemAvailability("probe-2d-settle")).toBe("preparing");
    await builderDesignSystemSettled("probe-2d-settle");
    expect(designSystemAvailability("probe-2d-settle")).toBe("prepared");
    await running;
    await builderDesignSystemSettled("probe-2d-nowhere");
    await builderDesignSystemSettled(undefined);
    // A refused set settles as refused — drawn with the default set where a document names it.
    const rule = json(table.DateField);
    rule.structure.composition = {
      ...rule.structure.composition,
      delegation: undefined,
    };
    const broken: ActiveDesignSystem = {
      id: "probe-2d-refused",
      revision: 0,
      tokens: base.tokens,
      table: { ...base.table, DateField: rule } as ComponentRulesTable,
      replacedTypes: new Set(["DateField"]),
      contrastPairs: [],
    };
    registerHydratedDesignSystem(broken);
    const refusing = prepareBuilderDesignSystem(broken, {}).catch(
      () => "refused",
    );
    await builderDesignSystemSettled("probe-2d-refused");
    expect(await refusing).toBe("refused");
    expect(designSystemAvailability("probe-2d-refused")).toBe("refused");
  });
});

describe("ADR-345 2c — the Preview receives a set", () => {
  it("hydrates it, keeps its bundle, and draws a theme naming it once its library is ready", async () => {
    const library = await buildCodeCatalogLibrary();
    const definition = stored("probe-preview");
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:adr345-preview" as EntryId<"project">,
          name: "Preview",
        }),
        library,
      ),
      new CatalogStorage(indexedDB, `adr345-preview-${Math.random()}`),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1000, height: 800 },
        autosaveSchedule: () => {},
      },
    );
    workspace.execute(
      createTheme({ theme: theme(PROBE_THEME), activate: true }),
    );
    const applied: (string | undefined)[] = [];
    const session = new CatalogPreviewSession(library, {
      requestSnapshot: () => {},
      engine: () => new NullLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      stateStorage: null,
      theme: catalogThemeState,
      applyTheme: (state) => applied.push(state.designSystem?.id),
    });
    // 2d — the theme names the set by its field (the Builder sends a prepared set before the
    //   snapshot; here the snapshot comes first: the Preview validates it without the set).
    const document = workspace.runtime.graph.exportDocument();
    const probeTheme = document.entries[PROBE_THEME] as ThemeEntry;
    session.receive(
      structuredClone({
        type: "CATALOG_SNAPSHOT",
        version: 1,
        projectId: workspace.runtime.graph.projectId,
        revision: workspace.runtime.graph.revision,
        document: {
          ...document,
          entries: {
            ...document.entries,
            [PROBE_THEME]: {
              ...probeTheme,
              preset: { ...probeTheme.preset, designSystem: "probe-preview" },
            },
          },
        },
      }),
    );
    // Not here yet: drawn with the default set, the key says which id it stands for.
    expect(applied.at(-1)).toBe("spectrum2");
    expect(
      session.receive({
        type: "CATALOG_DESIGN_SYSTEM",
        version: 1,
        definition: json(definition),
        css: ".probe{}",
      }).kind,
    ).toBe("ignored");
    // Hydrated, its bundle kept, its library built — then the theme is applied again with it.
    await expect.poll(() => applied.at(-1)).toBe("probe-preview");
    const set = designSystemById("probe-preview")!;
    expect(designSystemBundleCss(set)).toBe(".probe{}");
    expect(activeDesignSystem()).toBe(set);
    expect(libraryDesignSystem(session.graph!.codeLibrary)).toBe(set);
    // A refused stored form registers nothing (the validator loads with the first set).
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    await session.receiveDesignSystem({
      type: "CATALOG_DESIGN_SYSTEM",
      version: 1,
      definition: { id: "probe-bad", name: "Bad", tokens: {}, rules: {} },
      css: "",
    });
    expect(designSystemById("probe-bad")).toBeUndefined();
    expect(String(errors.mock.calls[0]?.[0])).toMatch(/refused/);
    errors.mockRestore();
    session.dispose();
    workspace.dispose();
  });
});

describe("ADR-345 2c — a failed install is tried again", () => {
  it("the Preview keeps the key of the theme it installed, not of one whose install threw", async () => {
    const library = await buildCodeCatalogLibrary();
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:adr345-retry" as EntryId<"project">,
          name: "Retry",
        }),
        library,
      ),
      new CatalogStorage(indexedDB, `adr345-retry-${Math.random()}`),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1000, height: 800 },
        autosaveSchedule: () => {},
      },
    );
    let failures = 0;
    let installs = 0;
    const session = new CatalogPreviewSession(library, {
      requestSnapshot: () => {},
      engine: () => new NullLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      stateStorage: null,
      theme: (graph) => {
        const state = catalogThemeState(graph);
        return {
          ...state,
          install: () => {
            if (failures-- > 0) throw new Error("INSTALL_FAILED");
            installs += 1;
            state.install();
          },
        };
      },
    });
    const channel = workspace.attachPreview({
      post: (message) => session.receive(structuredClone(message)),
    });
    channel.onReady();
    expect(installs).toBe(1);
    // A theme change whose install throws (a set switch can)…
    failures = 1;
    expect(() =>
      workspace.execute(
        createTheme({
          theme: theme("project:theme:other" as EntryId<"theme">),
          activate: true,
        }),
      ),
    ).toThrow();
    expect(installs).toBe(1);
    // …is installed on the next document step: its key was not kept as the installed one.
    workspace.execute(
      createTheme({ theme: theme("project:theme:third" as EntryId<"theme">) }),
    );
    expect(installs).toBe(2);
    session.dispose();
    workspace.dispose();
  });
});

describe("ADR-345 Phase 3 — the built-in shadcn set", () => {
  it("is prepared once (checks · bundle CSS · library) and the default set and unknown ids are not built in", async () => {
    const { ensureBuiltInDesignSystem } = await import("../designSystem");
    expect(await ensureBuiltInDesignSystem(undefined)).toBeUndefined();
    expect(await ensureBuiltInDesignSystem("spectrum2")).toBeUndefined();
    expect(await ensureBuiltInDesignSystem("no-such-set")).toBeUndefined();
    const set = await ensureBuiltInDesignSystem("shadcn");
    expect(set?.id).toBe("shadcn");
    expect(await ensureBuiltInDesignSystem("shadcn")).toBe(set);
    expect(designSystemAvailability("shadcn")).toBe("prepared");
    expect(designSystemBundleCss(set!)).toBeTypeOf("string"); // (the CSS text itself: G3 browser file — vitest drops raw CSS)
    expect(preparedDesignSystemLibrary(set!)).toBeDefined();
  }, 60_000);
});
