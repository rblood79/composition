/**
 * ADR-345 Phase 2 · 2b — a design system set's components bundle CSS, from its final table.
 *
 * The Preview · Publish bundle (`components/styles/index.css`) interleaves generated sheets with manual
 * ones in one `@layer components`, so the import order is the priority (G0 확인 1): a set's sheets are
 * not appended — the same order is kept and only the generated sheets are made from the set. The order
 * is read from `index.css` itself (no second list), and a generated file it does not import stays
 * unloaded for every set.
 *
 * Builder and tests only: this module runs the CSS generator (`generateCSS`) — the Preview · Publish
 * bundles get the resulting CSS, never this module (`scripts/codex/design-system-bundle-gate.mjs`). No
 * Node module and no bundler query here: the manual files come through a reader the caller gives
 * (`fs` in the build script and tests, a raw import map in the Builder).
 */
import {
  CATALOG_TOKEN_VAR_PREFIX,
  generateCSS,
  tokenToCSSVar,
  type TokenRef,
} from "@composition/rendering";
import { createThemeDefinition } from "../../theme/themesCollection";
import { catalogSkeletonStylesheet } from "../rule/skeletonLook";
import { DEFAULT_BASE_TYPOGRAPHY } from "../runtime/fontDefaults";
import { resolveThemeSnapshot } from "../runtime/resolveThemeSnapshot";
import { catalogStateStylesheet } from "../runtime/stateStyles";
import { catalogTouchVarsCss } from "../runtime/themeVarsCss";
import { catalogCssInputs, type CatalogCssInputs } from "./cssInputs";
import { DEFAULT_DESIGN_SYSTEM_ID } from "./spectrum2";
import type { ActiveDesignSystem } from "./types";

/** The generated sheets' folder, relative to `components/styles/` (where `index.css` stands). */
export const GENERATED_SHEET_DIR = "./generated/";
/** The theme seed sheet's path, relative to `components/styles/`. */
export const THEME_SEED_SHEET = "./theme/generated/theme-seed.generated.css";

/** One `@import` of the bundle, in order: a sheet the set makes, or a file read as it stands. */
export type ComponentsBundleEntry =
  | { readonly kind: "generated"; readonly name: string }
  | { readonly kind: "theme-seed" }
  | { readonly kind: "file"; readonly path: string };

const IMPORT = /^@import\s+"([^"]+)"\s*;[^\n]*$/gm;

/** The bundle's entries in `index.css`'s import order (top-level imports only — a file's own are its own). */
export function componentsBundleOrder(
  indexCss: string,
): ComponentsBundleEntry[] {
  return [...indexCss.matchAll(IMPORT)].map(([, path]) => {
    if (path === THEME_SEED_SHEET) return { kind: "theme-seed" };
    if (path.startsWith(GENERATED_SHEET_DIR) && path.endsWith(".css")) {
      const name = path.slice(GENERATED_SHEET_DIR.length, -4);
      if (!name.includes("/")) return { kind: "generated", name };
    }
    return { kind: "file", path };
  });
}

// (a set is frozen and one object per `<id>@<revision>` — the output checks · the bundle · the
//   Builder's preparation of one edit all ask for the same inputs and sheets)
const inputsOf = new WeakMap<ActiveDesignSystem, CatalogCssInputs>();
const sheetsOf = new WeakMap<ActiveDesignSystem, ReadonlyMap<string, string>>();

/** The generator's inputs for `set` (the default set's checks and bytes when it is the default). */
export function designSystemCssInputs(
  set: ActiveDesignSystem,
  options: { log?: (message: string) => void } = {},
): CatalogCssInputs {
  const cached = options.log ? undefined : inputsOf.get(set);
  if (cached) return cached;
  const inputs = catalogCssInputs(set.table, {
    log: options.log,
    ...(set.id === DEFAULT_DESIGN_SYSTEM_ID
      ? {}
      : { set: { replacedTypes: set.replacedTypes } }),
  });
  if (!options.log) inputsOf.set(set, inputs);
  return inputs;
}

/**
 * Every generated sheet of `set` by file name (`Button` → `generated/Button.css`): the shared state
 * and skeleton sheets, the state-only sheets, then one per virtual spec (a spec that generates
 * nothing — `skipCSSGeneration` without state blocks — has none). Throws where the generator does
 * (V12 refuses the set before it gets here).
 */
export function designSystemGeneratedSheets(
  set: ActiveDesignSystem,
  options: { log?: (message: string) => void } = {},
): Map<string, string> {
  const cached = options.log ? undefined : sheetsOf.get(set);
  if (cached) return new Map(cached);
  const inputs = designSystemCssInputs(set, options);
  const sheets = new Map<string, string>([
    ["CatalogStates", catalogStateStylesheet()],
    // ADR-314 — S2 Skeleton 로딩 모양 (`catalog/rule/skeletonLook.ts`).
    ["CatalogSkeleton", catalogSkeletonStylesheet()],
  ]);
  for (const { name, css } of inputs.stateOnlySheets()) sheets.set(name, css);
  for (const spec of inputs.buildVirtualSpecs()) {
    const css = generateCSS(
      spec,
      inputs.variantPaintCssFor(spec.name),
      inputs.stateStylesCssFor(spec.name),
      inputs.variantPaintCssFor(spec.name, new Set(["color"])),
    );
    if (css !== null) sheets.set(spec.name, css);
  }
  if (!options.log) sheetsOf.set(set, new Map(sheets));
  return sheets;
}

/**
 * ADR-295 Decision 8 · 9 (R8) — the Preview · Publish first-frame `--catalog-token-*` (the default
 * theme's resolver values, desktop and touch) of `set`: the theme variables (`#runtime-theme-vars`)
 * win once they load. Unformatted (the build script formats the file it writes).
 */
export function designSystemThemeSeedCss(set: ActiveDesignSystem): string {
  const snapshot = resolveThemeSnapshot(
    createThemeDefinition("theme-seed", "Theme seed"),
    { baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY, designSystem: set },
  );
  const lines = (touch: boolean) =>
    (touch ? snapshot.touchCssVars : snapshot.cssVars.filter((v) => !v.isDark))
      .filter((v) => v.name.startsWith(CATALOG_TOKEN_VAR_PREFIX))
      .map((v) => `  ${v.name}: ${v.value};`)
      .join("\n");
  const pickerVars = (dark: boolean) =>
    Object.entries(dark ? snapshot.colors.dark : snapshot.colors.light)
      .filter(([key]) => key.startsWith("picker-"))
      .map(
        ([key, value]) =>
          `  ${tokenToCSSVar(`{color.${key}}` as TokenRef).slice(4, -1)}: ${value};`,
      )
      .join("\n");
  return [
    "/* AUTO-GENERATED by packages/rendering/scripts/generate-css.ts — DO NOT EDIT MANUALLY",
    " * ADR-295: 기본 테마의 사용자 컴포넌트 치수 토큰 (resolveThemeSnapshot). Preview · Publish 전용 —",
    " * 테마 변수가 실리면 그 값이 이긴다. 빌더 문서는 이 시트를 싣지 않는다 (ADR-305). */",
    "",
    "@layer preview-system {",
    `:root {\n${lines(false)}\n${pickerVars(false)}\n}`,
    `[data-theme="dark"] {\n${pickerVars(true)}\n}`,
    catalogTouchVarsCss(lines(true)).trimEnd(),
    "}",
    "",
  ].join("\n");
}

/** `path` (as an `@import` writes it) from the file at `from` — both relative to `components/styles/`. */
function joinPath(from: string, path: string): string {
  const parts = from.split("/").slice(0, -1);
  for (const part of path.split("/")) {
    if (part === "." || part === "") continue;
    if (part === ".." && parts.length > 0 && parts.at(-1) !== "..") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
}

/**
 * The whole components bundle of `set` as one stylesheet — `index.css` with every import inlined in
 * place (a file imported twice is inlined once, where it first comes — as the bundler does), the
 * generated sheets and the theme seed made from `set`. `read(path)` returns a file's text by its path
 * relative to `components/styles/` (`index.css`, `Button.css`, `../theme-preview.css`).
 */
export function designSystemComponentsCss(
  set: ActiveDesignSystem,
  read: (path: string) => string,
  options: {
    /** The generated sheets already made (`designSystemGeneratedSheets`). */
    sheets?: ReadonlyMap<string, string>;
    /** The theme seed sheet's text (default: `designSystemThemeSeedCss(set)`, unformatted). */
    themeSeed?: string;
  } = {},
): string {
  const sheets = options.sheets ?? designSystemGeneratedSheets(set);
  const seen = new Set<string>();
  const inline = (file: string, text: string): string =>
    text.replace(IMPORT, (_line, path: string) => {
      const target = joinPath(file, path);
      if (seen.has(target)) return "";
      seen.add(target);
      if (file === "index.css") {
        const [entry] = componentsBundleOrder(`@import "${path}";`);
        if (entry?.kind === "theme-seed")
          return options.themeSeed ?? designSystemThemeSeedCss(set);
        if (entry?.kind === "generated") return sheets.get(entry.name) ?? "";
      }
      return inline(target, read(target));
    });
  return inline("index.css", read("index.css"));
}
