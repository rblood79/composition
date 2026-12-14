import { describe, expect, it } from "vitest";
import { DEFAULT_BASE_TYPOGRAPHY } from "../../runtime/fontDefaults";
import { resolveThemeSnapshot } from "../../runtime/resolveThemeSnapshot";
import { createThemeDefinition } from "../../../theme/themesCollection";
import { DESIGN_SYSTEM_TOKENS_NOT_REACHING } from "../tokenDependencies";
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";
import type { ActiveDesignSystem } from "../types";
import { validateDesignSystem } from "../validate";

// ADR-345 Phase 2 (2e) — a set's own shadows reach the DOM: the snapshot writes `--shadow-<key>` for the
// keys that differ from the default set (per mode), beside the Canvas map it already seeds. The default
// set writes none (the static `preview-system.css` values are the default set's).
const OWN_MD_LIGHT = "0 1px 2px rgba(0, 0, 0, 0.1)";
const OWN_MD_DARK = "0 1px 2px rgba(0, 0, 0, 0.3)";

const withShadows: ActiveDesignSystem = {
  ...SPECTRUM2_DESIGN_SYSTEM,
  id: "probe-shadows",
  revision: 1,
  tokens: {
    ...SPECTRUM2_DESIGN_SYSTEM.tokens,
    shadows: {
      light: {
        ...SPECTRUM2_DESIGN_SYSTEM.tokens.shadows.light,
        md: OWN_MD_LIGHT,
      },
      dark: { ...SPECTRUM2_DESIGN_SYSTEM.tokens.shadows.dark, md: OWN_MD_DARK },
    },
  },
};

const snapshotOf = (
  designSystem: ActiveDesignSystem,
  delta: Record<string, unknown> = {},
) => {
  const theme = createThemeDefinition("t", "t");
  return resolveThemeSnapshot(
    { ...theme, tokens: { ...theme.tokens, ...delta } } as typeof theme,
    { baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY, designSystem },
  );
};
const shadowVars = (snapshot: ReturnType<typeof snapshotOf>) =>
  snapshot.cssVars.filter((v) => v.name.startsWith("--shadow-"));

describe("ADR-345 a set's shadows reach both consumers", () => {
  it("the default set writes no --shadow-* (the static sheet's values are its own)", () => {
    expect(shadowVars(snapshotOf(SPECTRUM2_DESIGN_SYSTEM))).toEqual([]);
  });

  it("another set writes the keys it changes, light and dark, and seeds the Canvas map with them", () => {
    const snapshot = snapshotOf(withShadows);
    expect(shadowVars(snapshot)).toEqual([
      { name: "--shadow-md", value: OWN_MD_LIGHT, isDark: false, color: false },
      { name: "--shadow-md", value: OWN_MD_DARK, isDark: true, color: false },
    ]);
    expect(snapshot.shadows.light.md).toBe(OWN_MD_LIGHT);
    expect(snapshot.shadows.dark.md).toBe(OWN_MD_DARK);
  });

  it("a theme's shadow delta still wins over the set's", () => {
    const own = "0 0 4px rgba(0, 0, 0, 0.2)";
    const snapshot = snapshotOf(withShadows, { "shadow.md": { value: own } });
    expect(shadowVars(snapshot).map((v) => v.value)).toEqual([own, own]);
  });

  it("the validator takes a set's own shadows (no V11 refusal) and the family reaches", () => {
    expect(DESIGN_SYSTEM_TOKENS_NOT_REACHING.shadows).toBeUndefined();
    const definition = JSON.parse(
      JSON.stringify({
        id: "probe-shadows",
        name: "probe",
        tokens: withShadows.tokens,
        rules: {},
      }),
    );
    expect(validateDesignSystem(definition)).toEqual([]);
  });
});
