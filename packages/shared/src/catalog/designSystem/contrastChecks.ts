/**
 * ADR-345 V5 — a set's (glyph · face) pairs (`ActiveDesignSystem.contrastPairs`, its replaced rules')
 * at 4.5 in every palette a theme can pick: both color models (the ADR-302 ladder — no `colorModel` —
 * and `adaptive-v1`, ADR-344) × every tint × every tone preset × light · dark. Judged on the final
 * color values, not the role names (`on-accent` × `accent-fill` passes in one model only).
 *
 * A pair the default table already has (the same glyph role on the same face role) passes: the default
 * set ships it and `adr302HubRules` keeps its known debt — the same principle as the validator's
 * "a value equal to the default's passes" (`hydrateDesignSystem` keeps only the new pairs; the filter
 * here also guards a set built by hand). A value that is not an opaque 6-digit HEX is refused for a
 * new pair (no backdrop to measure it on — `adaptiveContrast` never assumes it opaque either).
 *
 * Builder and tests only: the palettes need the generated ladders (`loadThemeLadders` — a lazy chunk).
 */
import { createThemeDefinition } from "../../theme/themesCollection";
import { NEUTRAL_PRESETS } from "../document/types";
import { contrastRatio, relativeLuminance } from "../runtime/accentContrast";
import { DEFAULT_BASE_TYPOGRAPHY } from "../runtime/fontDefaults";
import { resolveThemeSnapshot } from "../runtime/resolveThemeSnapshot";
import { loadThemeLadders } from "../runtime/themeLadders";
import { TINT_PRESETS } from "../runtime/tintToSkiaColors";
import { defaultPairKeys, pairKey } from "./contrastPairs";
import type { ActiveDesignSystem, ContrastPair } from "./types";
import type { DesignSystemRejection } from "./validate";

interface Palette {
  readonly name: string;
  readonly colors: Readonly<Record<string, string>>;
}

let palettes: readonly Palette[] | undefined;

/** Every (model × tint × tone × mode) final color map — made once (after the ladders load). */
function allPalettes(): readonly Palette[] {
  if (palettes) return palettes;
  const out: Palette[] = [];
  for (const model of [undefined, "adaptive-v1"] as const)
    for (const tint of Object.keys(TINT_PRESETS))
      for (const neutral of NEUTRAL_PRESETS) {
        const theme = createThemeDefinition("v5", "V5");
        theme.preset = { ...theme.preset, tint, neutral };
        if (model) theme.preset.colorModel = model;
        const { colors } = resolveThemeSnapshot(theme, {
          baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
        });
        const label = `${model ?? "ADR-302"} ${tint}/${neutral}`;
        out.push({ name: `${label} light`, colors: colors.light });
        out.push({ name: `${label} dark`, colors: colors.dark });
      }
  palettes = out;
  return out;
}

const opaque = (value: string | undefined) =>
  value !== undefined && Number.isFinite(relativeLuminance(value));

/** The V5 reasons `set` is refused — empty = every new pair reads at 4.5 everywhere. */
export async function designSystemContrastIssues(
  set: ActiveDesignSystem,
): Promise<DesignSystemRejection[]> {
  const known = defaultPairKeys();
  return contrastPairIssues(
    set.contrastPairs.filter((pair) => !known.has(pairKey(pair))),
  );
}

/**
 * The pairs of `pairs` under 4.5 in some palette — every pair, none taken as known (the default table's
 * own pairs are judged here by `adr348ContrastFace`, which `adr302HubRules` once covered in part).
 */
export async function contrastPairIssues(
  pairs: readonly ContrastPair[],
): Promise<DesignSystemRejection[]> {
  if (pairs.length === 0) return [];
  await loadThemeLadders();
  const out: DesignSystemRejection[] = [];
  for (const pair of pairs) {
    const failing = allPalettes().filter(({ colors }) => {
      const fg = colors[pair.foreground];
      const bg = colors[pair.background];
      return !opaque(fg) || !opaque(bg) || contrastRatio(fg!, bg!) < 4.5;
    });
    if (failing.length === 0) continue;
    const first = failing[0]!;
    const fg = first.colors[pair.foreground];
    const bg = first.colors[pair.background];
    out.push({
      check: "V5",
      path: `rules.${pair.type}.variants`,
      message: `${pair.foreground} on ${pair.background} (${pair.state}) is under 4.5 in ${failing.length} of ${allPalettes().length} palettes — first ${first.name}: ${
        opaque(fg) && opaque(bg)
          ? contrastRatio(fg!, bg!).toFixed(2)
          : `not measurable (${fg ?? "none"} · ${bg ?? "none"})`
      }`,
    });
  }
  return out;
}
