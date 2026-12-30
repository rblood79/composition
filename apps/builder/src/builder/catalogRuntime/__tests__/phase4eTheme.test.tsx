import "fake-indexeddb/auto";
import { lightColors, resolveToken, typography } from "@composition/rendering";
import { beforeAll, afterEach, describe, expect, it, vi } from "vitest";
import { preloadChartFamilies } from "./support/chartFamilies";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeEntry,
  NodeId,
  ProjectEntry,
  ThemeEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  createTheme,
  insertNodes,
  setActiveTheme,
  setFields,
  setThemeToken,
  setSiteSettings,
  updateTheme,
} from "../../../../../../packages/shared/src/catalog/commands";
import { renderHook } from "@testing-library/react";
import { installThemeMaps } from "../../../../../../packages/shared/src/catalog/runtime/themeMaps";
import { createCatalogThemesHost } from "../../panels/themes/catalog/catalogThemesHost";
import { catalogAuthoredVisual, catalogLibraryVisual } from "../libraryVisual";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import {
  CATALOG_DEFAULT_THEME_PRESET,
  catalogThemeState,
  catalogThemesView,
} from "../theme";
import { CatalogWorkspace } from "../workspace";
import {
  COMPONENTS_VIEW,
  ORIGIN_VIEW_NODE,
  componentPageNodeId,
} from "../originView";
import type { CatalogTextMeasure } from "../compositionRoot";
import {
  composeOver,
  type CatalogCommand,
} from "../../../../../../packages/shared/src/catalog/commands/compose";
import { CatalogStepAbortedError, CatalogSubscriberError } from "../controller";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";
import { withoutThemes } from "./support/olderProject";

/**
 * ADR-248 Phase 4e-4d-4 Themes: the active theme reaches resolution — its preset and tokens are
 * installed into the token maps, library token values are read again in the root's color mode,
 * and a theme step (and its undo) builds a new root. A project without a theme applies the default
 * preset (the Preview CSS's `--tint` default, not the build-time literal).
 */
const BODY = "project:node:home-body" as NodeId;
const BUTTON = "project:node:button" as NodeId;
const PRIMARY = "project:node:primary" as NodeId;
const THEME = "project:theme:t1" as EntryId<"theme">;
const read = (ref: string, mode: "light" | "dark") =>
  resolveToken(ref as `{color.${string}}`, mode) as string;

afterEach(() => installThemeMaps(null));

it("사이트 locale의 조판 언어와 기본 서체 (언어가 달라도 하나)· 명시 서체·Undo를 측정에 전달한다", async () => {
  const measure = vi.fn<CatalogTextMeasure>((_text, font) => ({
    width: 80,
    height: font.fontSize * 1.5,
    minWidth: 80,
  }));
  const { workspace } = await open(measure);
  workspace.execute(
    setFields({
      targets: [{ kind: "node", id: BUTTON }],
      props: { children: { kind: "set", value: "한글 글꼴" } },
    }),
  );
  workspace.execute(setSiteSettings({ patch: { lang: "ja-JP" } }));
  expect(
    measure.mock.calls.some(
      ([, font]) =>
        font.locale === "ja-JP" &&
        (font.fontFamily ?? "Pretendard").startsWith("Pretendard"),
    ),
  ).toBe(true);
  workspace.execute(
    setFields({
      targets: [{ kind: "node", id: BUTTON }],
      visual: { fontFamily: { kind: "set", value: "Inter" } },
    }),
  );
  expect(measure.mock.calls.at(-1)?.[1].fontFamily).toBe("Inter");
  measure.mockClear();
  workspace.undo();
  // Undo에서 이미 측정한 기본 서체의 캐시를 재사용하므로 재측정도 함께 확인한다.
  workspace.refreshFonts();
  expect(
    measure.mock.calls.some(
      ([text, font]) =>
        text === "한글 글꼴" &&
        font.locale === "ja-JP" &&
        (font.fontFamily ?? "Pretendard").startsWith("Pretendard"),
    ),
  ).toBe(true);
  workspace.undo();
  expect(workspace.root.siteLocale()).toBeUndefined();
});

async function open(
  textMeasure?: CatalogTextMeasure,
  options: { olderProject?: boolean } = {},
) {
  const library = await buildCodeCatalogLibrary();
  const created = newCatalogProjectDocument({
    projectId: "project:project:theme" as EntryId<"project">,
    name: "Theme",
  });
  const document = options.olderProject ? withoutThemes(created) : created;
  const storage = new CatalogStorage(
    indexedDB,
    `adr248-phase4e-theme-${Math.random()}`,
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
      theme: catalogThemeState,
      textMeasure,
    },
  );
  const button: NodeEntry = {
    kind: "node",
    id: BUTTON,
    definitionId: "lib:definition:type-Button",
    children: [],
    props: { variant: { kind: "set", value: "accent" } },
    visual: {},
    sizing: {},
    descendantOverrides: [],
  };
  // The default (primary) variant: its fill is `{color.neutral}`, which dark mode changes.
  const primary: NodeEntry = { ...button, id: PRIMARY, props: {} };
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [button, primary],
      rootIds: [BUTTON, PRIMARY],
      newId: workspace.newId,
    }),
  );
  const fillOf = (id: NodeId) => () => {
    const record = workspace.root.recordsOfSource(id)[0];
    return workspace.root.domInputs.get(record)?.visual.fill;
  };
  const fill = fillOf(BUTTON);
  // The accent variant's fill is built from `{color.accent-fill}` (S2 accent Button fill — the
  // `{color.accent}` role differs from it in dark mode, `3ca03f661`).
  return {
    engine,
    storage,
    library,
    workspace,
    fill,
    primaryFill: fillOf(PRIMARY),
    fillRef: "{color.accent-fill}",
  };
}

const theme = (preset: Partial<ThemeEntry["preset"]> = {}): ThemeEntry => ({
  kind: "theme",
  id: THEME,
  name: "Brand",
  tokenIds: [],
  preset: { ...CATALOG_DEFAULT_THEME_PRESET, ...preset },
});

function prepareThemeSwitch(
  workspace: CatalogWorkspace,
  preset: Partial<ThemeEntry["preset"]>,
) {
  workspace.execute(
    createTheme({
      theme: { ...theme(), id: "project:theme:baseline" as EntryId<"theme"> },
      activate: true,
    }),
  );
  workspace.execute(createTheme({ theme: theme(preset) }));
}

// ADR-306 — the Library page stores its Chart type cards once the families are loaded.
beforeAll(preloadChartFamilies);

describe("ADR-248 Phase 4e-4d-4 Themes", () => {
  it("테마의 sans 토큰을 글자 크기로 변환하지 않고 Library를 생성·재개방한다", async () => {
    const { workspace } = await open();
    const graph = workspace.runtime.graph;
    try {
      createCatalogThemesHost(workspace).setActiveThemeBaseTypography({
        fontFamily: "Noto Serif KR, serif",
      });
      expect(Reflect.get(typography, "sans")).toBe("Noto Serif KR, serif");
      workspace.showDefinition(COMPONENTS_VIEW);
      // (No Typography card — user 2026-11-27: the `sans` font string is never read as a size.)
      expect(
        graph.getEntry(
          componentPageNodeId(
            `${ORIGIN_VIEW_NODE}/theme/typography/card` as NodeId,
          ),
        ),
      ).toBeUndefined();
      workspace.showDefinition(undefined);
      workspace.showDefinition(COMPONENTS_VIEW);
    } finally {
      workspace.dispose();
    }
  });

  it("reuses unchanged text metrics across themes and invalidates them on font refresh", async () => {
    const measure = vi.fn<CatalogTextMeasure>(() => ({
      width: 60,
      height: 20,
    }));
    const { workspace } = await open(measure);
    const textId = "project:node:measured-text" as NodeId;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id: textId,
            definitionId: "lib:definition:text",
            children: [],
            props: { children: { kind: "set", value: "Same text" } },
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: [textId],
        newId: workspace.newId,
      }),
    );
    prepareThemeSwitch(workspace, { tint: "red" });
    expect(measure.mock.calls.length).toBeGreaterThan(0);
    measure.mockClear();
    workspace.execute(setActiveTheme({ id: THEME }));
    expect(measure).not.toHaveBeenCalled();
    workspace.refreshFonts();
    expect(measure.mock.calls.length).toBeGreaterThan(0);
  });

  it("a compound theme and node edit is consumed together and undone together", async () => {
    const { workspace } = await open();
    prepareThemeSwitch(workspace, { tint: "red", radius: "xl" });
    const target = workspace.positionOfRecord(
      workspace.root.recordsOfSource(BUTTON)[0],
    )!.target;
    workspace.execute((reader) =>
      composeOver(reader, "Theme and width", [
        setActiveTheme({ id: THEME }),
        setFields({
          targets: [target],
          sizing: { width: { kind: "set", value: 240 } },
        }),
      ]),
    );
    const record = () =>
      workspace.root.domInputs.get(workspace.root.recordsOfSource(BUTTON)[0])!;
    expect(record().sizing.width).toBe(240);
    expect(record().visual.fill).toBe(read("{color.accent}", "light"));
    workspace.undo();
    expect(record().sizing.width).not.toBe(240);
    workspace.redo();
    expect(record().sizing.width).toBe(240);
  });

  it("switch/undo/redo consume the new theme once, before publication, and persist it", async () => {
    const { workspace, engine, storage, library, fill } = await open();
    prepareThemeSwitch(workspace, { tint: "red", radius: "xl" });
    workspace.runtime.clearHistory();
    await workspace.runtime.save();
    const compute = vi.spyOn(engine, "computeLayout");
    const steps: unknown[] = [];
    workspace.runtime.subscribeSteps(() => steps.push(fill()));
    const roots = vi.fn();
    workspace.subscribeRoot(roots);
    const before = fill();
    for (const action of [
      () => workspace.execute(setActiveTheme({ id: THEME })),
      () => workspace.undo(),
      () => workspace.redo(),
    ]) {
      compute.mockClear();
      action();
      // A fresh root reads the new tokens; identical complete engine inputs reuse geometry.
      expect(compute).not.toHaveBeenCalled();
      expect(steps.at(-1)).toBe(fill());
      expect(fill()).toBe(read("{color.accent}", "light"));
    }
    expect(fill()).not.toBe(before);
    expect(roots).toHaveBeenCalledTimes(3);
    expect(workspace.runtime.historyDepth).toEqual({ undo: 1, redo: 0 });
    await workspace.runtime.save();
    const loaded = await storage.load(
      workspace.runtime.graph.projectId,
      library,
    );
    expect(loaded.entries[loaded.projectId]).toMatchObject({
      activeThemeId: THEME,
    });
  });

  it("a failed themed build restores graph, root, tokens, history, save queue and geometry", async () => {
    const { workspace, engine, fill, storage, library } = await open();
    prepareThemeSwitch(workspace, { darkMode: "dark", tint: "red" });
    await workspace.runtime.save();
    const graph = workspace.runtime.graph;
    const before = graph.exportDocument();
    const root = workspace.root;
    const geometry = root.getGeometry(root.canvasInputs.keys());
    const color = fill();
    const history = workspace.runtime.historyDepth;
    const roots = vi.fn();
    const steps = vi.fn();
    workspace.subscribeRoot(roots);
    workspace.runtime.subscribeSteps(steps);
    vi.spyOn(engine, "computeLayout").mockImplementationOnce(() => {
      throw new Error("THEME_LAYOUT_FAILED");
    });
    // An actual box change exercises the rebuild failure, rather than an exact-input reuse.
    const changeTheme: CatalogCommand = (reader) =>
      composeOver(reader, "Theme and width", [
        setActiveTheme({ id: THEME }),
        setFields({
          targets: [{ kind: "node", id: BUTTON }],
          sizing: { width: { kind: "set", value: 240 } },
        }),
      ]);
    expect(() => workspace.execute(changeTheme)).toThrow(
      CatalogStepAbortedError,
    );
    expect(graph.exportDocument()).toEqual(before);
    expect(workspace.root).toBe(root);
    expect(fill()).toBe(color);
    expect(read("{color.accent}", "light")).toBe(color);
    expect(root.getGeometry(root.canvasInputs.keys())).toEqual(geometry);
    expect(workspace.runtime.pendingCount).toBe(0);
    expect(workspace.runtime.historyDepth).toEqual(history);
    expect(roots).not.toHaveBeenCalled();
    expect(steps).not.toHaveBeenCalled();
    await workspace.runtime.save();
    expect(await storage.load(graph.projectId, library)).toEqual(before);
    // A retry must not keep the failed theme key or the old root's revision.
    workspace.execute(changeTheme);
    expect(workspace.root.colorMode).toBe("dark");
  });

  it("a throwing root subscriber leaves the themed step committed and calls every subscriber", async () => {
    const { workspace, fill } = await open();
    prepareThemeSwitch(workspace, { tint: "red" });
    const revision = workspace.runtime.graph.revision;
    const after = vi.fn();
    workspace.subscribeRoot(() => {
      throw new Error("ROOT_LISTENER_FAILED");
    });
    workspace.subscribeRoot(after);
    expect(() => workspace.execute(setActiveTheme({ id: THEME }))).toThrow(
      CatalogSubscriberError,
    );
    expect(after).toHaveBeenCalledOnce();
    expect(workspace.runtime.graph.revision).toBe(revision + 1);
    expect(fill()).toBe(read("{color.accent}", "light"));
    expect(fill()).not.toBeUndefined();
  });

  it("a library token keeps the theme token it was read from", async () => {
    const library = await buildCodeCatalogLibrary();
    const token = [...library.tokens.values()].find(
      (item) => item.ref === "{color.accent}",
    );
    expect(token?.value).toBe(read("{color.accent}", "light"));
  });

  it("no theme applies the default preset (ADR-302: the Spectrum seed — the build literal)", async () => {
    const literal = read("{color.accent}", "light");
    const { workspace, fill, fillRef } = await open(undefined, {
      olderProject: true,
    });
    expect(workspace.root.colorMode).toBe("light");
    expect(fill()).toBe(read(fillRef, "light"));
    // ADR-302 (`ca2be22b3` · `067eaca9e`): the default preset (blue · neutral) installs the Spectrum
    // ladder seed itself, so the applied accent is the build literal (Spectrum blue-800) — the old
    // Tailwind tint derivation (#3660f0) is gone.
    const derived = read("{color.accent}", "light");
    expect(derived).toBe(literal);
    expect(derived).toBe("#3b63fb");
    expect(catalogThemesView(workspace.runtime.graph)).toMatchObject({
      active: "catalog:theme:default",
      order: ["catalog:theme:default"],
    });
  });

  it("activating a dark theme builds a dark root; its tint and tokens reach the drawn values; undo restores", async () => {
    const { workspace, fill, primaryFill, fillRef } = await open();
    const defaultFill = fill();
    const lightNeutral = primaryFill();
    const defaultAccent = read("{color.accent}", "light");
    const before = workspace.root;
    workspace.execute(
      createTheme({ theme: theme({ darkMode: "dark" }), activate: true }),
    );
    expect(workspace.root).not.toBe(before);
    expect(workspace.root.colorMode).toBe("dark");
    expect(fill()).toBe(read(fillRef, "dark"));
    expect(primaryFill()).toBe(read("{color.neutral}", "dark"));
    expect(primaryFill()).not.toBe(lightNeutral);

    // The tint reaches the maps; the fill follows its token in light mode.
    workspace.execute(
      updateTheme({ id: THEME, preset: { darkMode: "light", tint: "red" } }),
    );
    expect(workspace.root.colorMode).toBe("light");
    const red = fill();
    expect(red).toBe(read(fillRef, "light"));
    expect(red).not.toBe(defaultFill);

    // A theme `color.accent` token replaces the tint (the accent derived from that hex).
    workspace.execute(
      setThemeToken({
        themeId: THEME,
        name: "color.accent",
        value: { tokenType: "color", value: "#00aa00" },
        newId: workspace.newId,
      }),
    );
    expect(fill()).toBe(read(fillRef, "light"));
    expect(fill()).not.toBe(red);

    workspace.undo();
    expect(fill()).toBe(red);
    workspace.undo();
    workspace.undo();
    expect(workspace.root.colorMode).toBe("light");
    expect(fill()).toBe(defaultFill);
    expect(primaryFill()).toBe(lightNeutral);
    expect(lightColors.accent).toBe(defaultAccent);
  });

  it("a rule-backed node's definition values stay unauthored in a dark red xl theme", async () => {
    const { workspace } = await open();
    const card = "project:node:card" as NodeId;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id: card,
            definitionId: "lib:definition:type-Card",
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: [card],
        newId: workspace.newId,
      }),
    );
    workspace.execute(
      createTheme({
        theme: theme({ darkMode: "dark", tint: "red", radius: "xl" }),
        activate: true,
      }),
    );
    const record = workspace.root.domInputs.get(
      workspace.root.recordsOfSource(card)[0],
    )!;
    expect(record.ruleId).toBeTruthy();
    // Its radius token reads the xl scale (20 = lg 10 × 2, ADR-295; the build-time value is 10),
    // and the definition value the executor compares against reads it the same way.
    expect(record.visual.radius).toBe(20);
    expect(catalogLibraryVisual(workspace.root, record).radius).toBe(20);
    // (With its resting conditional rules — S2 체크리스트 §9.3 6-7: a Card's size width 240 is one.)
    expect(catalogAuthoredVisual(workspace.root, record, true)).toEqual({});
  });

  it("a step that does not touch the theme keeps the root", async () => {
    const { workspace } = await open();
    workspace.execute(createTheme({ theme: theme(), activate: true }));
    const root = workspace.root;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id: "project:node:second" as NodeId,
            definitionId: "lib:definition:type-Button",
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: ["project:node:second" as NodeId],
        newId: workspace.newId,
      }),
    );
    expect(workspace.root).toBe(root);
  });
});

describe("ADR-248 Phase 4e-4d-4 Themes panel host", () => {
  const project = (workspace: CatalogWorkspace) =>
    workspace.runtime.graph.getEntry(workspace.projectId) as ProjectEntry;

  it("the first edit of the virtual default theme creates an active theme with it (one step)", async () => {
    const { workspace } = await open(undefined, { olderProject: true });
    const host = createCatalogThemesHost(workspace);
    const graph = workspace.runtime.graph;
    const { result, rerender } = renderHook(() => ({
      themes: host.useThemes(),
      preset: host.useActivePreset(),
      typography: host.useBaseTypography(),
    }));
    expect(result.current.preset).toMatchObject({
      tint: "blue",
      radiusScale: "md",
    });
    expect(result.current.typography.fontSize).toBe(16);
    // Nothing to change: no step.
    const revision = graph.revision;
    expect(host.setActiveThemePreset({ tint: "blue" })).toBe(false);
    expect(host.removeTheme(result.current.themes!.active)).toBe(false);
    expect(graph.revision).toBe(revision);

    expect(host.setActiveThemePreset({ tint: "red", radiusScale: "lg" })).toBe(
      true,
    );
    expect(graph.revision).toBe(revision + 1);
    rerender();
    const [id] = project(workspace).themeIds;
    expect(project(workspace).activeThemeId).toBe(id);
    expect(result.current.themes!.active).toBe(id);
    expect(result.current.preset).toMatchObject({
      tint: "red",
      radiusScale: "lg",
      neutral: "neutral",
    });
    expect(graph.getEntry(id as EntryId<"theme">)).toMatchObject({
      preset: { tint: "red", radius: "lg" },
    });
    workspace.undo();
    expect(project(workspace).themeIds).toEqual([]);
  });

  it("선택한 팔레트는 활성 테마에 즉시 저장되고 변경·해제·복원은 한 번씩 기록된다", async () => {
    const { workspace, library, storage } = await open(undefined, {
      olderProject: true,
    });
    const graph = workspace.runtime.graph;
    const host = createCatalogThemesHost(workspace);
    const active = (source = graph) => {
      const themes = catalogThemesView(source);
      return themes.items[themes.active]!;
    };
    const first = {
      name: "Counterpoint",
      colors: ["#3660f0", "#875630", "#3150af", "#ffd787", "#804573"],
    } as const;
    const second = { ...first, name: "One Material" } as const;

    expect(host.setActiveThemePalette(null)).toBe(false);
    workspace.runtime.clearHistory();
    expect(host.setActiveThemePalette(first)).toBe(true);
    expect(workspace.runtime.historyDepth.undo).toBe(1);
    expect(active().preset.suggestedPalette).toEqual(first);
    expect(host.setActiveThemePalette(structuredClone(first))).toBe(false);
    workspace.undo();
    expect(project(workspace).themeIds).toEqual([]);
    workspace.redo();
    expect(host.setActiveThemePreset({ neutral: "mist" })).toBe(true);
    expect(active().preset.suggestedPalette).toEqual(first);
    expect(host.setActiveThemeAccent({ tint: "blue" })).toBe(false);
    expect(host.setActiveThemePalette(second)).toBe(true);
    expect(active().preset.suggestedPalette).toEqual(second);
    expect(host.setActiveThemePalette(null)).toBe(true);
    expect(active().preset.suggestedPalette).toBeUndefined();
    workspace.undo();
    expect(active().preset.suggestedPalette).toEqual(second);
    workspace.undo();
    expect(active().preset.suggestedPalette).toEqual(first);
    expect(host.addThemeFromActive("Copy")).toEqual(active().id);
    expect(active().preset.suggestedPalette).toEqual(first);

    await workspace.runtime.save();
    const restored = new CatalogGraph(
      await storage.load(graph.projectId, library),
      library,
    );
    expect(active(restored).preset.suggestedPalette).toEqual(first);
    expect(
      catalogThemeState(restored).snapshot().preset.suggestedPalette,
    ).toEqual(first);
    const revision = graph.revision;
    expect(host.setActiveThemeAccent({ hex: "#FF5A1F" })).toBe(true);
    expect(graph.revision).toBe(revision + 1);
    expect(active().preset.suggestedPalette).toBeUndefined();
    workspace.undo();
    expect(active().preset.suggestedPalette).toEqual(first);
    expect(active().tokens["color.accent"]).toBeUndefined();
    host.setActiveThemeAccent({ tint: "green" });
    expect(active().preset.suggestedPalette).toBeUndefined();
  });

  it("실제 Accent 견본과 팔레트는 루트 및 테마 토큰의 우선순위를 따른다", async () => {
    const { workspace } = await open();
    const graph = workspace.runtime.graph;
    const host = createCatalogThemesHost(workspace);
    const id = "project:token:root-accent" as EntryId<"token">;
    workspace.execute(() => ({
      label: "Root accent",
      ops: [
        {
          kind: "put",
          entry: {
            kind: "token",
            id,
            name: "color.accent",
            tokenType: "color",
            value: "#AbC",
            source: "user-defined",
          },
        },
        { kind: "put", entry: { ...project(workspace), tokenIds: [id] } },
      ],
    }));
    const { result, rerender } = renderHook(() => host.useEffectiveAccentHex());
    expect(result.current).toBe("#aabbcc");
    host.setActiveThemePalette({
      name: "Neighboring",
      colors: ["#aabbcc", "#223344", "#445566", "#667788", "#99aabb"],
    });
    const themes = catalogThemesView(graph);
    const original = themes.items[themes.active]!.preset.suggestedPalette;
    host.setThemeToken(themes.active, "color.accent", {
      type: "color",
      value: "#EF6",
      source: "user-defined",
    });
    rerender();
    expect(result.current).toBe("#eeff66");
    expect(
      catalogThemesView(graph).items[themes.active]!.preset.suggestedPalette,
    ).toBeUndefined();
    workspace.undo();
    rerender();
    expect(result.current).toBe("#aabbcc");
    expect(
      catalogThemesView(graph).items[themes.active]!.preset.suggestedPalette,
    ).toEqual(original);
  });

  it("custom accent (2026-11-10): a hex is the theme's `color.accent`; a preset drops it in one step", async () => {
    const { workspace } = await open();
    const host = createCatalogThemesHost(workspace);
    const graph = workspace.runtime.graph;
    const active = () => {
      const themes = catalogThemesView(graph);
      return themes.items[themes.active]!;
    };
    const revision = graph.revision;
    // the virtual default theme: the first edit makes a real active theme holding the color
    expect(host.setActiveThemeAccent({ hex: "#FF5A1F" })).toBe(true);
    expect(graph.revision).toBe(revision + 1);
    expect(active().tokens["color.accent"]).toMatchObject({
      type: "color",
      value: "#FF5A1F",
    });
    // same color again: no step
    expect(host.setActiveThemeAccent({ hex: "#FF5A1F" })).toBe(false);
    // a preset: tint + the color dropped — one step
    expect(host.setActiveThemeAccent({ tint: "green" })).toBe(true);
    expect(graph.revision).toBe(revision + 2);
    expect(active().tokens["color.accent"]).toBeUndefined();
    expect(active().preset.tint).toBe("green");
    workspace.undo();
    expect(active().tokens["color.accent"]?.value).toBe("#FF5A1F");
    expect(active().preset.tint).toBe("blue");
    // the preset the theme already has: only the color goes
    expect(host.setActiveThemeAccent({ tint: "blue" })).toBe(true);
    expect(active().tokens["color.accent"]).toBeUndefined();
  });

  it("list actions: duplicate (the virtual theme too, one step) · activate · rename · remove", async () => {
    const { workspace } = await open();
    const host = createCatalogThemesHost(workspace);
    const graph = workspace.runtime.graph;
    const revision = graph.revision;
    const copy = host.addThemeFromActive();
    expect(graph.revision).toBe(revision + 1);
    const [base, second] = project(workspace).themeIds;
    expect(second).toBe(copy);
    expect(project(workspace).activeThemeId).toBe(copy);
    expect(graph.getEntry(copy as EntryId<"theme">)).toMatchObject({
      name: "Default copy",
    });

    host.setThemeToken(copy!, "color.accent", {
      type: "color",
      value: "#00aa00",
      source: "spec-token",
    });
    const third = host.addThemeFromActive("Third");
    const thirdTheme = graph.getEntry(third as EntryId<"theme">) as ThemeEntry;
    expect(thirdTheme.name).toBe("Third");
    expect(thirdTheme.tokenIds).toHaveLength(1);

    expect(host.setActiveTheme(base!)).toBe(true);
    expect(project(workspace).activeThemeId).toBe(base);
    expect(host.renameTheme(base!, "  Brand ")).toBe(true);
    expect(graph.getEntry(base as EntryId<"theme">)).toMatchObject({
      name: "Brand",
    });
    expect(host.renameTheme(base!, "Brand")).toBe(false);
    expect(host.removeTheme(base!)).toBe(true);
    expect(project(workspace).themeIds).toEqual([copy, third]);
    expect(project(workspace).activeThemeId).toBe(copy);
  });

  it("token overrides and base typography: add · change · drop; a seed value drops the override", async () => {
    const { workspace } = await open(undefined, { olderProject: true });
    const host = createCatalogThemesHost(workspace);
    const graph = workspace.runtime.graph;
    // On the virtual theme: a new theme holding the token.
    expect(
      host.setThemeToken("catalog:theme:default", "radius.md", {
        type: "number",
        value: 9,
        source: "spec-token",
      }),
    ).toBe(true);
    const [id] = project(workspace).themeIds;
    const theme = () => graph.getEntry(id as EntryId<"theme">) as ThemeEntry;
    expect(theme().tokenIds).toHaveLength(1);
    host.setThemeToken(id!, "radius.md", {
      type: "number",
      value: 10,
      source: "spec-token",
    });
    expect(graph.getEntry(theme().tokenIds[0]!)).toMatchObject({
      name: "radius.md",
      tokenType: "number",
      value: 10,
    });
    host.setThemeToken(id!, "radius.md", null);
    expect(theme().tokenIds).toEqual([]);
    expect(project(workspace).tokenIds).toEqual([]);

    const revision = graph.revision;
    host.setActiveThemeBaseTypography({ fontSize: 18, lineHeight: 1.6 });
    expect(graph.revision).toBe(revision + 1);
    const { result } = renderHook(() => host.useBaseTypography());
    expect(result.current).toMatchObject({ fontSize: 18, lineHeight: 1.6 });
    host.setActiveThemeBaseTypography({ fontSize: 16 });
    expect(
      theme().tokenIds.map(
        (token) => (graph.getEntry(token) as { name: string }).name,
      ),
    ).toEqual(["typography.base-line-height"]);
  });
});

describe("ADR-344 Phase 3 Themes panel host — adaptive-v1", () => {
  const activeTheme = (workspace: CatalogWorkspace) => {
    const themes = catalogThemesView(workspace.runtime.graph);
    return themes.items[themes.active]!;
  };

  it("해석된 자동값 · 경고를 읽는다 — 기존 모델 테마는 null", async () => {
    const { workspace } = await open(undefined, { olderProject: true });
    const host = createCatalogThemesHost(workspace);
    const { result, rerender } = renderHook(() =>
      host.useActiveThemeResolved(),
    );
    // 가상 테마 (기존 모델)
    expect(result.current).toBeNull();
    workspace.execute(
      createTheme({
        theme: theme({ colorModel: "adaptive-v1", tint: "green" }),
        activate: true,
      }),
    );
    rerender();
    // Green + Neutral Light: 원색 유지 · 전경 검정 (breakdown 표)
    expect(result.current?.light["accent-fill"]).toBe("#00965e");
    expect(result.current?.light["on-accent-fill"]).toBe("#000000");
    expect(
      result.current?.warnings.filter((w) => w.startsWith("ADR-344")),
    ).toEqual([]);
  });

  it("루트에 Accent 가 있어도 프리셋 클릭은 그 원색을 이 테마의 Custom 으로 명시한다 (한 단계)", async () => {
    const { workspace } = await open();
    const graph = workspace.runtime.graph;
    const host = createCatalogThemesHost(workspace);
    const rootToken = "project:token:root-accent" as EntryId<"token">;
    const projectEntry = graph.getEntry(workspace.projectId) as ProjectEntry;
    workspace.execute(() => ({
      label: "Root accent",
      ops: [
        {
          kind: "put",
          entry: {
            kind: "token",
            id: rootToken,
            name: "color.accent",
            tokenType: "color",
            value: "#112233",
            source: "user-defined",
          },
        },
        { kind: "put", entry: { ...projectEntry, tokenIds: [rootToken] } },
      ],
    }));
    workspace.execute(
      createTheme({
        theme: theme({ colorModel: "adaptive-v1" }),
        activate: true,
      }),
    );
    const revision = graph.revision;
    expect(host.setActiveThemeAccent({ tint: "orange" })).toBe(true);
    expect(graph.revision).toBe(revision + 1);
    expect(activeTheme(workspace).tokens["color.accent"]?.value).toBe(
      "#E87722",
    );
    expect(activeTheme(workspace).preset.tint).toBe("orange");
    // 루트는 건드리지 않는다
    expect((graph.getEntry(rootToken) as { value: unknown }).value).toBe(
      "#112233",
    );
    workspace.undo();
    expect(activeTheme(workspace).tokens["color.accent"]).toBeUndefined();
    expect(activeTheme(workspace).preset.tint).toBe("blue");
  });

  it("루트 Accent 위의 두 번째 프리셋 클릭도 지역 Custom 을 유지한다 (같은 견본은 변경 없음, 다른 견본은 교체)", async () => {
    const { workspace } = await open();
    const graph = workspace.runtime.graph;
    const host = createCatalogThemesHost(workspace);
    const rootToken = "project:token:root-accent2" as EntryId<"token">;
    const projectEntry = graph.getEntry(workspace.projectId) as ProjectEntry;
    workspace.execute(() => ({
      label: "Root accent",
      ops: [
        {
          kind: "put",
          entry: {
            kind: "token",
            id: rootToken,
            name: "color.accent",
            tokenType: "color",
            value: "#112233",
            source: "user-defined",
          },
        },
        { kind: "put", entry: { ...projectEntry, tokenIds: [rootToken] } },
      ],
    }));
    workspace.execute(
      createTheme({
        theme: theme({ colorModel: "adaptive-v1" }),
        activate: true,
      }),
    );
    expect(host.setActiveThemeAccent({ tint: "orange" })).toBe(true);
    // 같은 견본을 다시 누르면 변경 없음 — 지역 값이 지워져 루트 색이 나오지 않는다
    const revision = graph.revision;
    expect(host.setActiveThemeAccent({ tint: "orange" })).toBe(false);
    expect(graph.revision).toBe(revision);
    expect(activeTheme(workspace).tokens["color.accent"]?.value).toBe(
      "#E87722",
    );
    // 다른 견본은 지역 값을 그 견본의 원색으로 바꾼다
    expect(host.setActiveThemeAccent({ tint: "green" })).toBe(true);
    expect(activeTheme(workspace).preset.tint).toBe("green");
    expect(
      String(
        activeTheme(workspace).tokens["color.accent"]?.value,
      ).toLowerCase(),
    ).not.toBe("#112233");
    expect(activeTheme(workspace).tokens["color.accent"]).toBeDefined();
  });

  it("기존 모델은 루트 Accent 위의 프리셋 클릭이 tint 만 바꾼다 (변경 없음)", async () => {
    const { workspace } = await open();
    const graph = workspace.runtime.graph;
    const host = createCatalogThemesHost(workspace);
    const rootToken = "project:token:root-accent" as EntryId<"token">;
    const projectEntry = graph.getEntry(workspace.projectId) as ProjectEntry;
    workspace.execute(() => ({
      label: "Root accent",
      ops: [
        {
          kind: "put",
          entry: {
            kind: "token",
            id: rootToken,
            name: "color.accent",
            tokenType: "color",
            value: "#112233",
            source: "user-defined",
          },
        },
        { kind: "put", entry: { ...projectEntry, tokenIds: [rootToken] } },
      ],
    }));
    workspace.execute(createTheme({ theme: theme(), activate: true }));
    expect(host.setActiveThemeAccent({ tint: "orange" })).toBe(true);
    expect(activeTheme(workspace).tokens["color.accent"]).toBeUndefined();
    expect(activeTheme(workspace).preset.tint).toBe("orange");
  });

  it("색 입력은 자동값과 같아도 저장되고 목록에서 지워야 자동값으로 돌아간다", async () => {
    const { workspace } = await open();
    const host = createCatalogThemesHost(workspace);
    workspace.execute(
      createTheme({
        theme: theme({ colorModel: "adaptive-v1", tint: "green" }),
        activate: true,
      }),
    );
    const white = {
      type: "color" as const,
      value: "#ffffff",
      source: "spec-token" as const,
    };
    // 새 모델에서 패널이 만드는 entry (자동값과 같아도 null 이 아니다)
    expect(host.setThemeToken(THEME, "color.on-accent", white)).toBe(true);
    expect(activeTheme(workspace).tokens["color.on-accent"]?.value).toBe(
      "#ffffff",
    );
    // Accent 를 바꿔도 그 값이 이긴다
    expect(host.setActiveThemeAccent({ tint: "blue" })).toBe(true);
    expect(activeTheme(workspace).tokens["color.on-accent"]?.value).toBe(
      "#ffffff",
    );
    expect(host.setThemeToken(THEME, "color.on-accent", null)).toBe(true);
    expect(activeTheme(workspace).tokens["color.on-accent"]).toBeUndefined();
  });
});
