import "fake-indexeddb/auto";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { preloadChartFamilies } from "./support/chartFamilies";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/library";
import type {
  EntryId,
  NodeEntry,
  NodeId,
  ThemeEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  createTheme,
  insertNodes,
  setActiveTheme,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import {
  composeOver,
  type CatalogCommand,
} from "../../../../../../packages/shared/src/catalog/commands/compose";
import {
  activeDesignSystem,
  setActiveDesignSystem,
} from "../../../../../../packages/shared/src/catalog/designSystem/active";
import {
  buildDesignSystemLibrary,
  libraryDesignSystem,
  prepareDesignSystemLibrary,
} from "../../../../../../packages/shared/src/catalog/designSystem/library";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../../../../../packages/shared/src/catalog/designSystem/spectrum2";
import type { ActiveDesignSystem } from "../../../../../../packages/shared/src/catalog/designSystem/types";
import type { ComponentRulesTable } from "../../../../../../packages/shared/src/types/catalog-style.types";
import {
  DesignSystemNotPreparedError,
  installDesignSystemTheme,
} from "../../../../../../packages/shared/src/catalog/runtime/designSystemInstall";
import {
  installedThemeSnapshot,
  installThemeMaps,
} from "../../../../../../packages/shared/src/catalog/runtime/themeMaps";
import { loadThemeLadders } from "../../../../../../packages/shared/src/catalog/runtime/themeLadders";
import { catalogBuilderThemeState } from "../builderTheme";
import { CatalogStepAbortedError } from "../controller";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import {
  CATALOG_DEFAULT_THEME_PRESET,
  catalogActiveTheme,
  catalogThemeState,
} from "../theme";
import { CatalogWorkspace, type CatalogWorkspaceOptions } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-345 Phase 2 (2c) — a theme naming another design system set switches the session: the active
 * set, the token maps and the graph's code library change in one step, a failed step puts all three
 * back, and "no theme" is the default set.
 */
const BODY = "project:node:home-body" as NodeId;
const BUTTON = "project:node:button" as NodeId;
const BUTTON_DEFINITION = "lib:definition:type-Button" as const;
const PROBE_THEME = "project:theme:probe" as EntryId<"theme">;
const BASE_THEME = "project:theme:baseline" as EntryId<"theme">;

const base = SPECTRUM2_DESIGN_SYSTEM;
const button = base.table.Button!;
/** A set with a replaced Button (M side padding 30) and control M 40. */
const probe: ActiveDesignSystem = {
  id: "probe-session",
  revision: 0,
  tokens: {
    ...base.tokens,
    controlHeight: { ...base.tokens.controlHeight, M: 40 },
  },
  table: {
    ...base.table,
    Button: {
      ...button,
      sizes: {
        ...button.sizes,
        M: { ...button.sizes!.M!, paddingX: 30 },
      },
    },
  } as ComponentRulesTable,
  replacedTypes: new Set(["Button"]),
  contrastPairs: [],
};

/** The probe theme names the probe set (2c has no theme field — 2d). */
const namedSet = (graph: CatalogGraph) =>
  catalogActiveTheme(graph)?.id === PROBE_THEME ? probe : base;

const opened: CatalogWorkspace[] = [];
afterEach(() => {
  opened.splice(0).forEach((w) => w.dispose());
  setActiveDesignSystem(base);
  installThemeMaps(null);
  vi.restoreAllMocks();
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

async function open(options: Partial<CatalogWorkspaceOptions> = {}) {
  const library = await buildCodeCatalogLibrary();
  const document = newCatalogProjectDocument({
    projectId: "project:project:adr345-session",
    name: "Session",
  });
  const storage = new CatalogStorage(
    indexedDB,
    `adr345-session-${Math.random()}`,
  );
  await storage.create(document, library);
  const engine = await nodeLayoutEngine();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(document, library),
    storage,
    {
      engine,
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
      theme: (graph) => catalogThemeState(graph, namedSet(graph)),
      ...options,
    },
  );
  opened.push(workspace);
  const node: NodeEntry = {
    kind: "node",
    id: BUTTON,
    definitionId: BUTTON_DEFINITION,
    children: [],
    props: { variant: { kind: "set", value: "accent" } },
    visual: {},
    sizing: {},
    descendantOverrides: [],
  };
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [node],
      rootIds: [BUTTON],
      newId: workspace.newId,
    }),
  );
  workspace.execute(createTheme({ theme: theme(BASE_THEME), activate: true }));
  workspace.execute(createTheme({ theme: theme(PROBE_THEME) }));
  const box = () => {
    const record = workspace.root.recordsOfSource(BUTTON)[0]!;
    return workspace.root.getGeometry([record]).get(record);
  };
  return { workspace, engine, library, storage, box };
}

describe("ADR-345 2c — set switch in the session", () => {
  it("a theme naming a prepared set switches the set, the token maps and the library together; undo returns", async () => {
    const { workspace, library, box } = await open();
    const graph = workspace.runtime.graph;
    await prepareDesignSystemLibrary(probe);
    const before = box();
    expect(before?.height).toBe(32);

    workspace.execute(setActiveTheme({ id: PROBE_THEME }));
    expect(activeDesignSystem()).toBe(probe);
    expect(libraryDesignSystem(graph.codeLibrary)).toBe(probe);
    expect(graph.codeLibrary).not.toBe(library);
    expect(graph.codeLibrary.definitions.get(BUTTON_DEFINITION)).not.toEqual(
      library.definitions.get(BUTTON_DEFINITION),
    );
    const switched = box();
    expect(switched?.height).toBe(40);
    expect(switched!.width).toBeGreaterThan(before!.width);

    workspace.undo();
    expect(activeDesignSystem()).toBe(base);
    expect(graph.codeLibrary).toBe(library);
    expect(box()).toEqual(before);

    workspace.redo();
    expect(activeDesignSystem()).toBe(probe);
    expect(box()).toEqual(switched);
  });

  it("a failed switch puts back the library, its dependents, the active set, the token maps and the root", async () => {
    const { workspace, engine, library, box } = await open();
    const graph = workspace.runtime.graph;
    await prepareDesignSystemLibrary(probe);
    const exported = graph.exportDocument();
    const forked = graph.library;
    const dependents = graph.collectAffectedIds(["lib:definition:type-Button"]);
    const root = workspace.root;
    const geometry = box();
    const snapshot = installedThemeSnapshot();
    vi.spyOn(engine, "computeLayout").mockImplementationOnce(() => {
      throw new Error("SET_LAYOUT_FAILED");
    });
    const change: CatalogCommand = (reader) =>
      composeOver(reader, "Set and width", [
        setActiveTheme({ id: PROBE_THEME }),
        setFields({
          targets: [{ kind: "node", id: BUTTON }],
          sizing: { width: { kind: "set", value: 240 } },
        }),
      ]);
    expect(() => workspace.execute(change)).toThrow(CatalogStepAbortedError);
    expect(graph.exportDocument()).toEqual(exported);
    expect(graph.codeLibrary).toBe(library);
    expect(graph.library).toBe(forked);
    expect(graph.collectAffectedIds(["lib:definition:type-Button"])).toEqual(
      dependents,
    );
    expect(activeDesignSystem()).toBe(base);
    expect(installedThemeSnapshot()).toEqual(snapshot);
    expect(workspace.root).toBe(root);
    expect(box()).toEqual(geometry);
    // A retry switches.
    workspace.execute(change);
    expect(activeDesignSystem()).toBe(probe);
  });

  it("the Builder refuses a theme naming a set it has not prepared (the step rolls back)", async () => {
    const unprepared: ActiveDesignSystem = { ...probe, id: "probe-unprepared" };
    const { workspace, library, box } = await open({
      theme: (graph) =>
        catalogBuilderThemeState(
          graph,
          catalogActiveTheme(graph)?.id === PROBE_THEME ? unprepared : base,
        ),
    });
    const graph = workspace.runtime.graph;
    const geometry = box();
    let thrown: unknown;
    try {
      workspace.execute(setActiveTheme({ id: PROBE_THEME }));
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(CatalogStepAbortedError);
    expect(
      String((thrown as Error).cause ?? (thrown as Error).message),
    ).toMatch(/probe-unprepared@0 is not prepared/);
    expect(catalogActiveTheme(graph)?.id).toBe(BASE_THEME);
    expect(graph.codeLibrary).toBe(library);
    expect(activeDesignSystem()).toBe(base);
    expect(box()).toEqual(geometry);
  });

  it("a theme naming a set that is not prepared is drawn with the graph's set and says which it waits for", async () => {
    const { workspace } = await open();
    const graph = workspace.runtime.graph;
    const waiting: ActiveDesignSystem = { ...probe, id: "probe-waiting" };
    const state = catalogThemeState(graph, waiting);
    expect(state.designSystem).toBe(base);
    expect(state.designSystemPending).toBe(waiting);
    expect(state.key).toContain("design-system-pending:probe-waiting@0");
    await prepareDesignSystemLibrary(waiting);
    const ready = catalogThemeState(graph, waiting);
    expect(ready.designSystem).toBe(waiting);
    expect(ready.designSystemPending).toBeUndefined();
    expect(ready.key).not.toBe(state.key);
  });

  it("no theme is the default set: a null install is refused with another set, and returning installs S2", async () => {
    const { workspace, library } = await open();
    const graph = workspace.runtime.graph;
    await prepareDesignSystemLibrary(probe);
    expect(() => installDesignSystemTheme(graph, probe, null)).toThrow(
      /no theme is the default set/,
    );
    expect(activeDesignSystem()).toBe(base);
    workspace.execute(setActiveTheme({ id: PROBE_THEME }));
    expect(activeDesignSystem()).toBe(probe);
    workspace.execute(setActiveTheme({ id: BASE_THEME }));
    expect(activeDesignSystem()).toBe(base);
    expect(graph.codeLibrary).toBe(library);
    installDesignSystemTheme(graph, base, null);
    expect(installedThemeSnapshot()).toBeNull();
    expect(activeDesignSystem()).toBe(base);
  });
});

describe("ADR-345 2c — a set's library", () => {
  it("the default set's library is the code library; another set's build leaves no trace", async () => {
    const code = await buildCodeCatalogLibrary();
    const defaultSet = await buildDesignSystemLibrary(base);
    expect(defaultSet.revision).toBe(code.revision);
    const snapshot = installedThemeSnapshot();
    const probed = await buildDesignSystemLibrary(probe);
    expect(probed.revision).not.toBe(code.revision);
    // (Button freezes its rule's boxes into its definition — the replaced M padding.)
    expect(probed.definitions.get(BUTTON_DEFINITION)).not.toEqual(
      code.definitions.get(BUTTON_DEFINITION),
    );
    expect(activeDesignSystem()).toBe(base);
    expect(installedThemeSnapshot()).toBe(snapshot);
    // (No memo read under the probe's values survives into the next default build.)
    expect((await buildCodeCatalogLibrary()).revision).toBe(code.revision);
  });

  it("a graph refuses a library that changes ids or the contract", async () => {
    const library = await buildCodeCatalogLibrary();
    const document = newCatalogProjectDocument({
      projectId: "project:project:adr345-ids",
      name: "Ids",
    });
    const graph = new CatalogGraph(document, library);
    const definitions = new Map(library.definitions);
    definitions.delete([...definitions.keys()][0]!);
    expect(() => graph.replaceCodeLibrary({ ...library, definitions })).toThrow(
      /library/,
    );
    expect(() =>
      graph.replaceCodeLibrary({
        ...library,
        contractVersion: 0 as never,
      }),
    ).toThrow();
    expect(graph.codeLibrary).toBe(library);
  });

  it("a replaced library's template dependents are indexed again", async () => {
    const library = await buildCodeCatalogLibrary();
    const graph = new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr345-dependents",
        name: "Dependents",
      }),
      library,
    );
    const target = "lib:definition:type-Badge";
    const owner = [...library.definitions.values()].find(
      (definition) =>
        definition.templateRootId &&
        !graph.collectAffectedIds([target]).has(definition.id) &&
        library.templates.get(definition.templateRootId as never)?.children
          .length === 0,
    )!;
    expect(owner).toBeDefined();
    const ownerRoot = library.templates.get(owner.templateRootId as never)!;
    // The owner's template root is drawn by another definition now.
    const templates = new Map(library.templates);
    templates.set(ownerRoot.id, { ...ownerRoot, definitionId: target });
    graph.replaceCodeLibrary(
      buildCatalogLibrary({
        contractVersion: library.contractVersion,
        revision: "dependents",
        definitions: [...library.definitions.values()],
        templates: [...templates.values()],
        tokens: [...library.tokens.values()],
        bindingIds: [...library.execution.bindingIds],
        rules: Object.fromEntries(library.rules),
        triggerIds: [...library.execution.triggerIds],
        capabilityIds: [...library.execution.capabilityIds],
        actionOpCodes: [...library.execution.actionOpCodes],
      }),
    );
    expect(graph.collectAffectedIds([target]).has(owner.id)).toBe(true);
  });
});
