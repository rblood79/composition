/**
 * The specs token maps a resolved theme is installed into (ADR-227 Phase 2 step 1) — Skia paint,
 * layout, text measure and the catalog library token reads (`catalogTokenValue`) read these maps
 * through `resolveToken`.
 *
 * The code catalog's own values are copied at module load (before any install): `null` puts them
 * back (a project without a theme), and every install starts from them so no key of an earlier
 * theme remains.
 */
import {
  borderWidth,
  darkColors,
  darkShadows,
  lightColors,
  lightShadows,
  radius,
  size,
  spacing,
  typography,
} from "@composition/rendering";
import { SPECTRUM2_DESIGN_SYSTEM } from "../designSystem/spectrum2";
import { DEFAULT_BASE_TYPOGRAPHY } from "./fontDefaults";
import type { ResolvedThemeSnapshot } from "./resolveThemeSnapshot";

type TokenMap = Record<string, unknown>;

const MAPS = {
  lightColors: lightColors as unknown as TokenMap,
  darkColors: darkColors as unknown as TokenMap,
  typography: typography as unknown as TokenMap,
  radius: radius as unknown as TokenMap,
  borderWidth: borderWidth as unknown as TokenMap,
  size: size as unknown as TokenMap,
  // ADR-345 Phase 1: `{spacing.*}` — installed like the other tables (it used to be outside the maps).
  spacing: spacing as unknown as TokenMap,
  lightShadows: lightShadows as unknown as TokenMap,
  darkShadows: darkShadows as unknown as TokenMap,
};
type MapName = keyof typeof MAPS;

const CODE_VALUES = {
  ...Object.fromEntries(
    Object.entries(MAPS).map(([name, map]) => [name, { ...map }]),
  ),
  // The default design system set's spacing is the seed (ADR-345 — one seed, not a second copy).
  spacing: SPECTRUM2_DESIGN_SYSTEM.tokens.spacing,
} as Record<MapName, Readonly<TokenMap>>;

function replace(name: MapName, source: Readonly<TokenMap> = {}): void {
  const target = MAPS[name];
  for (const key of Object.keys(target))
    if (!(key in CODE_VALUES[name])) delete target[key];
  Object.assign(target, CODE_VALUES[name], source);
}

/**
 * The installed theme's base font family when the theme sets one (`base-font-family`), else
 * undefined (each text consumer keeps its default). The Preview's root inherits the same value.
 */
let baseFontFamily: string | undefined;
export function installedBaseFontFamily(): string | undefined {
  return baseFontFamily;
}

/**
 * The installed theme's base font size and line height (the DOM root's — every box inherits them
 * unless it declares its own), else the code defaults (ADR-056 `DEFAULT_BASE_TYPOGRAPHY`).
 */
let baseText: { fontSize: number; lineHeight: number } = {
  fontSize: DEFAULT_BASE_TYPOGRAPHY.fontSize,
  lineHeight: DEFAULT_BASE_TYPOGRAPHY.lineHeight,
};
export function installedBaseText(): { fontSize: number; lineHeight: number } {
  return baseText;
}

let touchTypography: Readonly<Record<string, number | string>> | undefined;
/**
 * 설치된 테마의 터치 벌 typography (글자 px · 줄 px — resolver 가 `touchCssVars` 를 만든 같은 표). Canvas 는
 * 읽지 않는다 — DOM 이 터치 값으로 바뀌는 비율을 숫자로 낼 때 쓴다 (`catalogDeviceLineTokenRatioCss`).
 */
export function installedTouchTypography():
  Readonly<Record<string, number | string>> | undefined {
  return touchTypography;
}

let explicitTypography: Readonly<Record<string, number | string>> = {};
/** Theme의 명시 typography 값. Seed와 같은 값도 명시 값으로 취급한다. */
export function installedTypographyOverride(
  key: string,
): number | string | undefined {
  return explicitTypography[key];
}

// Canvas의 상태 outline도 DOM에 내보낸 focus 변수와 같은 값을 읽는다.
let focusVars: ResolvedThemeSnapshot["cssVars"] = [];
export function installedFocusRingCss(
  name: string,
  mode: "light" | "dark",
): string {
  const authored = focusVars.find(
    (entry) => entry.name === name && entry.isDark === (mode === "dark"),
  );
  if (authored) return authored.value;
  if (name === "--focus-ring")
    return mode === "dark"
      ? darkColors["focus-ring"]
      : lightColors["focus-ring"];
  return "2px";
}

let installedMapsRevision = 0;
/** Every install replaces the mutable token maps, including reinstalling a mutated snapshot. */
export function installedThemeMapsRevision(): number {
  return installedMapsRevision;
}

let installedSnapshot: ResolvedThemeSnapshot | null = null;
/**
 * The snapshot installed last (`null` = the code catalog's values) — ADR-345: a set's library is
 * built under that set's values and the installed theme is put back after.
 */
export function installedThemeSnapshot(): ResolvedThemeSnapshot | null {
  return installedSnapshot;
}

/** Install a resolved theme into the specs maps, or the code catalog's values for `null`. */
export function installThemeMaps(snapshot: ResolvedThemeSnapshot | null): void {
  installedSnapshot = snapshot;
  explicitTypography = snapshot?.explicitTypography ?? {};
  touchTypography = snapshot?.device.touch.typography;
  focusVars =
    snapshot?.cssVars.filter((entry) =>
      entry.name.startsWith("--focus-ring"),
    ) ?? [];
  baseText = {
    fontSize: snapshot?.base.fontSize ?? DEFAULT_BASE_TYPOGRAPHY.fontSize,
    lineHeight: snapshot?.base.lineHeight ?? DEFAULT_BASE_TYPOGRAPHY.lineHeight,
  };
  const family = snapshot?.typography.sans ?? snapshot?.base.fontFamily;
  baseFontFamily =
    typeof family === "string" && family !== DEFAULT_BASE_TYPOGRAPHY.fontFamily
      ? family
      : undefined;
  replace("lightColors", snapshot?.colors.light);
  replace("darkColors", snapshot?.colors.dark);
  replace("typography", snapshot?.typography);
  replace("radius", snapshot?.radius);
  replace("borderWidth", snapshot?.border);
  replace("size", snapshot?.size);
  replace("spacing", snapshot?.spacing);
  replace("lightShadows", snapshot?.shadows.light);
  replace("darkShadows", snapshot?.shadows.dark);
  installedMapsRevision += 1;
}
