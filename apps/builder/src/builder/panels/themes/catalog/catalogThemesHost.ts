import {
  BASE_TYPOGRAPHY_TOKEN_KEYS,
  isAdaptiveColorModel,
  type ThemePreset as StoreThemePreset,
  type ThemesCollection,
  type TokensSnapshotEntry,
} from "@composition/shared";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  createTheme,
  duplicateTheme,
  removeTheme,
  setActiveTheme,
  setThemeToken,
  updateTheme,
} from "../../../../../../../packages/shared/src/catalog/commands";
import {
  composeCommands,
  type CatalogCommand,
} from "../../../../../../../packages/shared/src/catalog/commands/compose";
import type {
  EntryId,
  ThemeEntry,
  ThemePreset,
  TokenEntry,
  TokenType,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import {
  CATALOG_DEFAULT_THEME_PRESET,
  CATALOG_VIRTUAL_THEME_ID,
  catalogThemeDesignSystemId,
  catalogThemeState,
  catalogThemesView,
  catalogRootTokens,
} from "../../../catalogRuntime/theme";
import { runCatalogCommand } from "../../../catalogRuntime/commandRunner";
import { COMPONENTS_VIEW } from "../../../catalogRuntime/originView";
import { openCatalogDefinition } from "../../../catalogRuntime/openView";
import {
  BUILT_IN_DESIGN_SYSTEMS,
  builderDesignSystemSettled,
  ensureBuiltInDesignSystem,
  syncStoredDesignSystems,
} from "../../../catalogRuntime/designSystem";
import { useCatalogStepReading } from "../../../catalogRuntime/react.runtime";
import { createStoredDesignSystemOps } from "../../../catalogRuntime/storedDesignSystemOps";
import { DEFAULT_DESIGN_SYSTEM_ID } from "../../../../../../../packages/shared/src/catalog/designSystem/defaultId";
import type { CatalogWorkspace } from "../../../catalogRuntime/workspace";
import {
  DEFAULT_BASE_TYPOGRAPHY,
  type BaseTypography,
} from "../../../fonts/customFonts";
import type { ThemesHost } from "../themesHostContext";
import { sameAppliedThemePalette } from "../../../../../../../packages/shared/src/theme/appliedThemePalette";
import { normalizeThemeRgbHex } from "../../../../../../../packages/shared/src/catalog/runtime/oklchToHex";
import {
  THEME_ACCENT_TOKEN,
  onThemeLaddersLoaded,
  themeAccentHex,
  themeLadderModule,
} from "../../../../../../../packages/shared/src/catalog/runtime/themeLadders";
import { adaptiveAccentHex } from "../../../../../../../packages/shared/src/catalog/runtime/accentPresets";
import { TINT_PRESETS } from "../../../../utils/theme/tintToSkiaColors";
import { NEUTRAL_PRESETS } from "../../../../utils/theme/neutralToSkiaColors";
import { THEME_RADIUS_SCALES, pickShuffle } from "../themeShuffle";

/** The panel's preset patch (old `radiusScale`) as the catalog preset's (`radius`). */
function presetPatch(patch: Partial<StoreThemePreset>): Partial<ThemePreset> {
  return {
    ...(patch.suggestedPalette !== undefined && {
      suggestedPalette: patch.suggestedPalette,
    }),
    ...(patch.tint ? { tint: patch.tint as ThemePreset["tint"] } : {}),
    ...(patch.neutral
      ? { neutral: patch.neutral as ThemePreset["neutral"] }
      : {}),
    ...(patch.radiusScale
      ? { radius: patch.radiusScale as ThemePreset["radius"] }
      : {}),
    ...(patch.darkMode
      ? { darkMode: patch.darkMode as ThemePreset["darkMode"] }
      : {}),
  };
}

/** A panel token entry as a catalog token value (`number` keeps its type). */
function tokenValue(entry: TokensSnapshotEntry): {
  tokenType: TokenType;
  value: TokenEntry["value"];
} {
  return { tokenType: entry.type, value: entry.value };
}

/**
 * ADR-248 Phase 4e-4d-4: the Themes panel over the catalog workspace — the project's themes read
 * in the old collection shape (`catalogThemesView`, a project without one shows the virtual
 * default theme) and each write one command: a write to the virtual theme creates a real theme
 * with that edit (one step, active). Applying the theme (token maps · color mode · new root) is
 * the workspace's (`catalogThemeState`).
 */
export function createCatalogThemesHost(
  workspace: CatalogWorkspace,
): ThemesHost {
  const graph = () => workspace.runtime.graph;
  const view = () => catalogThemesView(graph());
  const effectiveAccentHex = (themes: ThemesCollection) =>
    normalizeThemeRgbHex(
      themeAccentHex({
        ...catalogRootTokens(graph()),
        ...themes.items[themes.active]?.tokens,
      }),
    );
  const isVirtual = (id: string) => id === CATALOG_VIRTUAL_THEME_ID;
  /** The Style select's latest pick (an earlier one still preparing is dropped when it settles). */
  let designSystemRequest = 0;
  /** ADR-345 Phase 4 — the stored sets' writes (the panel and the agent command share them). */
  const stored = createStoredDesignSystemOps(workspace);
  const run = (command: CatalogCommand): boolean => {
    const before = graph().revision;
    return runCatalogCommand(workspace, command) && graph().revision !== before;
  };
  /** Several commands as one step, each reading the state the ones before it leave. */
  const runAll = (label: string, commands: readonly CatalogCommand[]) =>
    run(() => composeCommands(graph(), label, commands));
  /** A new theme entry (the virtual default's preset unless given). */
  const newTheme = (
    name: string,
    preset: Partial<ThemePreset> = {},
    tokenIds: EntryId<"token">[] = [],
  ): ThemeEntry => ({
    kind: "theme",
    id: workspace.newId("theme") as EntryId<"theme">,
    name,
    tokenIds,
    preset: { ...CATALOG_DEFAULT_THEME_PRESET, ...preset },
  });
  const newToken = (name: string, entry: TokensSnapshotEntry): TokenEntry => ({
    kind: "token",
    id: workspace.newId("token") as EntryId<"token">,
    name,
    ...tokenValue(entry),
    source: "user-defined",
  });
  /** Token edits on the active theme, or (no theme yet) a new active theme holding them. */
  const writeTokens = (
    themeId: string,
    edits: readonly [string, TokensSnapshotEntry | null][],
    label: string,
  ): boolean => {
    const theme = view().items[themeId];
    if (!theme) return false;
    const changed = edits.filter(([key, entry]) => {
      const current = theme.tokens[key];
      return entry
        ? current?.type !== entry.type || current?.value !== entry.value
        : current !== undefined;
    });
    if (!changed.length) return false;
    if (isVirtual(themeId)) {
      const tokens = changed.flatMap(([key, entry]) =>
        entry ? [newToken(key, entry)] : [],
      );
      if (!tokens.length) return false;
      return run(
        createTheme({
          theme: newTheme(
            theme.name,
            {},
            tokens.map((token) => token.id),
          ),
          tokens,
          activate: true,
          label,
        }),
      );
    }
    const commands = changed.map(([key, entry]) =>
      setThemeToken({
        themeId: themeId as EntryId<"theme">,
        name: key,
        value: entry ? tokenValue(entry) : null,
        newId: workspace.newId,
      }),
    );
    return runAll(label, commands);
  };

  const host: ThemesHost = {
    useThemes() {
      const subscribe = useCallback(
        (notify: () => void) => workspace.runtime.subscribeSteps(notify),
        [],
      );
      const revision = useSyncExternalStore(subscribe, () => graph().revision);

      return useMemo(view, [revision]);
    },
    useEffectiveAccentHex() {
      const themes = host.useThemes() as ThemesCollection;
      return useMemo(() => effectiveAccentHex(themes), [themes]);
    },
    useActiveThemeResolved() {
      const themes = host.useThemes() as ThemesCollection;
      // 생성 모듈이 로드되면 같은 테마의 최종 값이 달라진다 — 다시 읽는다
      const loaded = useSyncExternalStore(
        onThemeLaddersLoaded,
        themeLadderModule,
      );
      const activePreset = themes.items[themes.active]?.preset;
      const adaptive = activePreset
        ? isAdaptiveColorModel(activePreset)
        : false;
      // 테마가 읽는 값 (활성 테마 · preset · 토큰 · 루트 토큰) 의 key 가 같으면 다시 해석하지 않는다 —
      //   무관한 편집 step 마다 `themes` 객체가 새로 만들어져도 해석 비용은 들지 않는다.
      const state = adaptive ? catalogThemeState(graph()) : null;
      const key = state?.key;
      return useMemo(() => {
        if (!state) return null;
        const { colors, warnings } = state.snapshot();
        return { light: colors.light, dark: colors.dark, warnings };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- key 가 state 의 입력 전부를 담는다
      }, [key, loaded]);
    },
    useActiveDesignSystem() {
      const subscribe = useCallback(
        (notify: () => void) => workspace.runtime.subscribeSteps(notify),
        [],
      );
      return useSyncExternalStore(
        subscribe,
        () => catalogThemeDesignSystemId(graph()) ?? DEFAULT_DESIGN_SYSTEM_ID,
      );
    },
    async setActiveThemeDesignSystem(id) {
      // (the latest pick wins: a set still preparing when another is picked is dropped, and a pick
      //  writes the theme that was active when it was made)
      const request = ++designSystemRequest;
      const themeId = view().active;
      const current =
        catalogThemeDesignSystemId(graph()) ?? DEFAULT_DESIGN_SYSTEM_ID;
      if (id === current) return false;
      // (a built-in set is prepared before a theme may name it — the command refuses an unprepared one)
      try {
        await ensureBuiltInDesignSystem(id);
        // (a stored set is registered and prepared as the document opens — wait for it to settle)
        await syncStoredDesignSystems(graph());
        await builderDesignSystemSettled(id);
      } catch {
        return false;
      }
      const themes = view();
      if (request !== designSystemRequest || themes.active !== themeId)
        return false;
      const active = themes.items[themes.active];
      if (!active) return false;
      const preset = { designSystem: id } as Partial<ThemePreset>;
      if (isVirtual(active.id))
        return run(
          createTheme({
            theme: newTheme(active.name, preset),
            activate: true,
            label: "Edit theme",
          }),
        );
      return run(updateTheme({ id: active.id as EntryId<"theme">, preset }));
    },
    openComponentsPage() {
      openCatalogDefinition(workspace, COMPONENTS_VIEW);
    },
    async shuffleActiveTheme(random = Math.random) {
      // (shares the Style select's request counter: the latest of a pick or a shuffle wins)
      const request = ++designSystemRequest;
      const themeId = view().active;
      const before = view().items[themeId];
      if (!before) return false;
      const currentSet =
        catalogThemeDesignSystemId(graph()) ?? DEFAULT_DESIGN_SYSTEM_ID;
      const choice = pickShuffle(
        {
          designSystem: currentSet,
          tint: before.preset.tint,
          neutral: before.preset.neutral,
          radiusScale: before.preset.radiusScale,
        },
        {
          designSystems: [
            ...BUILT_IN_DESIGN_SYSTEMS.map((set) => set.id),
            ...stored.entries().map((entry) => entry.definition.id),
          ],
          tints: Object.keys(TINT_PRESETS),
          neutrals: NEUTRAL_PRESETS,
          radii: THEME_RADIUS_SCALES,
        },
        random,
      );
      const setChanged = choice.designSystem !== currentSet;
      if (setChanged) {
        // (prepared before anything is written — a refused set leaves the theme as it was)
        try {
          await ensureBuiltInDesignSystem(choice.designSystem);
          await syncStoredDesignSystems(graph());
          await builderDesignSystemSettled(choice.designSystem);
        } catch {
          return false;
        }
      }
      const themes = view();
      if (request !== designSystemRequest || themes.active !== themeId)
        return false;
      const active = themes.items[themes.active];
      if (!active) return false;
      const preset = {
        ...presetPatch({
          tint: choice.tint,
          neutral: choice.neutral,
          radiusScale: choice.radiusScale,
        }),
        ...(setChanged ? { designSystem: choice.designSystem } : {}),
      } as Partial<ThemePreset>;
      // A preset accent replaces a custom one (ADR-302); under a pinned root accent (ADR-344) the
      // preset's own color is written as this theme's Custom — the same rule as picking a tint.
      const pinned =
        isAdaptiveColorModel(active.preset) &&
        themeAccentHex(catalogRootTokens(graph())) !== undefined;
      const pinnedHex = pinned ? adaptiveAccentHex(choice.tint) : undefined;
      const hasLocalAccent = active.tokens[THEME_ACCENT_TOKEN] !== undefined;
      if (isVirtual(active.id)) {
        const accentToken = pinnedHex
          ? [
              newToken(THEME_ACCENT_TOKEN, {
                type: "color",
                value: pinnedHex,
                source: "user-defined",
              }),
            ]
          : [];
        return run(
          createTheme({
            theme: newTheme(
              active.name,
              preset,
              accentToken.map((token) => token.id),
            ),
            tokens: accentToken,
            activate: true,
            label: "Shuffle theme",
          }),
        );
      }
      const id = active.id as EntryId<"theme">;
      return runAll("Shuffle theme", [
        updateTheme({ id, preset }),
        ...(pinnedHex || hasLocalAccent
          ? [
              setThemeToken({
                themeId: id,
                name: THEME_ACCENT_TOKEN,
                value: pinnedHex
                  ? tokenValue({
                      type: "color",
                      value: pinnedHex,
                      source: "user-defined",
                    })
                  : null,
                newId: workspace.newId,
              }),
            ]
          : []),
      ]);
    },
    useStoredDesignSystems() {
      return useCatalogStepReading(workspace, () =>
        stored.entries().map((entry) => ({
          entryId: entry.id,
          setId: entry.definition.id,
          name: entry.definition.name,
          tokens: entry.definition.tokens,
        })),
      );
    },
    addStoredDesignSystem: (source) => stored.add(source),
    importStoredDesignSystem: (text) => stored.importText(text),
    renameStoredDesignSystem: (entryId, name) => stored.rename(entryId, name),
    setStoredDesignSystemToken: (entryId, path, value) =>
      stored.setToken(entryId, path, value),
    removeStoredDesignSystem: (entryId) => stored.remove(entryId),
    useActivePreset() {
      const themes = host.useThemes() as ThemesCollection;
      return themes.items[themes.active]!.preset;
    },
    useBaseTypography() {
      const themes = host.useThemes() as ThemesCollection;
      const tokens = themes.items[themes.active]!.tokens;
      return useMemo(() => {
        const family = tokens[BASE_TYPOGRAPHY_TOKEN_KEYS.fontFamily]?.value;
        const size = tokens[BASE_TYPOGRAPHY_TOKEN_KEYS.fontSize]?.value;
        const lineHeight = tokens[BASE_TYPOGRAPHY_TOKEN_KEYS.lineHeight]?.value;
        return {
          fontFamily:
            typeof family === "string"
              ? family
              : DEFAULT_BASE_TYPOGRAPHY.fontFamily,
          fontSize:
            typeof size === "number" ? size : DEFAULT_BASE_TYPOGRAPHY.fontSize,
          lineHeight:
            typeof lineHeight === "number"
              ? lineHeight
              : DEFAULT_BASE_TYPOGRAPHY.lineHeight,
        };
      }, [tokens]);
    },
    addThemeFromActive(name) {
      const themes = view();
      const source = themes.items[themes.active];
      if (!source) return null;
      const copyName = name ?? `${source.name} copy`;
      if (isVirtual(source.id)) {
        // The default theme and its copy (active) — one step.
        const copy = newTheme(copyName);
        const ok = runAll("Duplicate theme", [
          createTheme({ theme: newTheme(source.name) }),
          createTheme({ theme: copy, activate: true }),
        ]);
        return ok ? copy.id : null;
      }
      const before = new Set(themes.order);
      const ok = run(
        duplicateTheme({
          id: source.id as EntryId<"theme">,
          name: copyName,
          newId: workspace.newId,
          activate: true,
        }),
      );
      return ok ? (view().order.find((id) => !before.has(id)) ?? null) : null;
    },
    removeTheme(id) {
      if (isVirtual(id) || view().order.length <= 1) return false;
      return run(removeTheme({ id: id as EntryId<"theme"> }));
    },
    renameTheme(id, name) {
      const theme = view().items[id];
      const next = name.trim();
      if (!theme || !next || next === theme.name) return false;
      if (isVirtual(id))
        return run(
          createTheme({
            theme: newTheme(next),
            activate: true,
            label: "Rename",
          }),
        );
      return run(updateTheme({ id: id as EntryId<"theme">, name: next }));
    },
    setActiveTheme(id) {
      const themes = view();
      if (isVirtual(id) || themes.active === id || !themes.items[id])
        return false;
      return run(setActiveTheme({ id: id as EntryId<"theme"> }));
    },
    setActiveThemePalette(palette) {
      return host.setActiveThemePreset({ suggestedPalette: palette });
    },
    setActiveThemePreset(patch) {
      const themes = view();
      const active = themes.items[themes.active];
      if (!active) return false;
      const next = presetPatch(patch);
      const current = presetPatch(active.preset);
      if (
        (Object.keys(next) as (keyof ThemePreset)[]).every((key) =>
          key === "suggestedPalette"
            ? sameAppliedThemePalette(next[key], current[key])
            : next[key] === current[key],
        )
      )
        return false;
      if (isVirtual(active.id))
        return run(
          createTheme({
            theme: newTheme(active.name, next),
            activate: true,
            label: "Edit theme",
          }),
        );
      return run(
        updateTheme({ id: active.id as EntryId<"theme">, preset: next }),
      );
    },
    setActiveThemeAccent(accent) {
      const themes = view();
      const active = themes.items[themes.active];
      if (!active) return false;
      if (
        "hex" in accent &&
        effectiveAccentHex(themes) === normalizeThemeRgbHex(accent.hex)
      )
        return false;
      if ("hex" in accent)
        return writeTokens(
          themes.active,
          [
            [
              THEME_ACCENT_TOKEN,
              { type: "color", value: accent.hex, source: "user-defined" },
            ],
          ],
          "Edit accent",
        );
      // ADR-344 — 루트의 `color.accent` 는 이 테마의 tint 를 덮는다. 새 모델에서는 프리셋 클릭이 보이지 않는 채로
      //   끝나지 않도록 그 프리셋의 원색을 이 테마의 Custom 으로 명시한다 (루트는 건드리지 않는다).
      //   지역 Custom 이 이미 있어도 같다 — 두 번째 클릭이 지역 값을 지워 루트 색이 다시 나오면 안 된다.
      const pinned =
        isAdaptiveColorModel(active.preset) &&
        themeAccentHex(catalogRootTokens(graph())) !== undefined;
      const local = active.tokens[THEME_ACCENT_TOKEN];
      if (!pinned && local === undefined)
        return host.setActiveThemePreset({ tint: accent.tint });
      const presetHex = pinned ? adaptiveAccentHex(accent.tint) : undefined;
      if (
        presetHex &&
        accent.tint === active.preset.tint &&
        typeof local?.value === "string" &&
        normalizeThemeRgbHex(local.value) === normalizeThemeRgbHex(presetHex)
      )
        return false;
      // 프리셋 클릭 = tint 와 지역 accent 토큰이 한 step — 고정이면 그 원색을 Custom 으로, 아니면 Custom 을 지운다.
      const id = active.id as EntryId<"theme">;
      return runAll("Edit accent", [
        ...(accent.tint !== active.preset.tint
          ? [updateTheme({ id, preset: presetPatch({ tint: accent.tint }) })]
          : []),
        setThemeToken({
          themeId: id,
          name: THEME_ACCENT_TOKEN,
          value: presetHex
            ? tokenValue({
                type: "color",
                value: presetHex,
                source: "user-defined",
              })
            : null,
          newId: workspace.newId,
        }),
      ]);
    },
    setThemeToken(id, key, entry) {
      return writeTokens(id, [[key, entry]], "Edit token");
    },
    setActiveThemeBaseTypography(patch: Partial<BaseTypography>) {
      const themes = view();
      // A value equal to the seed drops the override (the old delta rule, ADR-143).
      const edit = (
        key: string,
        value: string | number | undefined,
        seed: string | number,
        type: "string" | "number",
      ): [string, TokensSnapshotEntry | null][] =>
        value === undefined
          ? []
          : [
              [
                key,
                value === seed ? null : { type, value, source: "user-defined" },
              ],
            ];
      return writeTokens(
        themes.active,
        [
          ...edit(
            BASE_TYPOGRAPHY_TOKEN_KEYS.fontFamily,
            patch.fontFamily,
            DEFAULT_BASE_TYPOGRAPHY.fontFamily,
            "string",
          ),
          ...edit(
            BASE_TYPOGRAPHY_TOKEN_KEYS.fontSize,
            patch.fontSize,
            DEFAULT_BASE_TYPOGRAPHY.fontSize,
            "number",
          ),
          ...edit(
            BASE_TYPOGRAPHY_TOKEN_KEYS.lineHeight,
            patch.lineHeight,
            DEFAULT_BASE_TYPOGRAPHY.lineHeight,
            "number",
          ),
        ],
        "Edit typography",
      );
    },
  };
  return host;
}
