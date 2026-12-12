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
  catalogThemeState,
  catalogThemesView,
  catalogRootTokens,
} from "../../../catalogRuntime/theme";
import { runCatalogCommand } from "../../../catalogRuntime/commandRunner";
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
      if (
        isAdaptiveColorModel(active.preset) &&
        themeAccentHex(catalogRootTokens(graph())) !== undefined
      ) {
        const presetHex = adaptiveAccentHex(accent.tint);
        const local = active.tokens[THEME_ACCENT_TOKEN];
        if (
          accent.tint === active.preset.tint &&
          typeof local?.value === "string" &&
          normalizeThemeRgbHex(local.value) === normalizeThemeRgbHex(presetHex)
        )
          return false;
        return runAll("Edit accent", [
          ...(accent.tint !== active.preset.tint
            ? [
                updateTheme({
                  id: active.id as EntryId<"theme">,
                  preset: presetPatch({ tint: accent.tint }),
                }),
              ]
            : []),
          setThemeToken({
            themeId: active.id as EntryId<"theme">,
            name: THEME_ACCENT_TOKEN,
            value: tokenValue({
              type: "color",
              value: presetHex,
              source: "user-defined",
            }),
            newId: workspace.newId,
          }),
        ]);
      }
      if (active.tokens[THEME_ACCENT_TOKEN] === undefined) {
        return host.setActiveThemePreset({ tint: accent.tint });
      }
      // a custom color → a preset: the tint and dropping the color are one step
      const id = active.id as EntryId<"theme">;
      return runAll("Edit accent", [
        ...(accent.tint !== active.preset.tint
          ? [updateTheme({ id, preset: presetPatch({ tint: accent.tint }) })]
          : []),
        setThemeToken({
          themeId: id,
          name: THEME_ACCENT_TOKEN,
          value: null,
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
