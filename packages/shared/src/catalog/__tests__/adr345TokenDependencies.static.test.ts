/**
 * ADR-345 Phase 1 (G1 · §3.1 · V11) — a design system set's base tokens reach both consumers. A
 * candidate set changes every family; its snapshot must write the new value for the DOM and, once
 * installed, `resolveToken` must give the Canvas the same px. Oracle: the candidate's own numbers
 * (and the S2 step formula for typography), not the code tables.
 */
import { afterEach, describe, expect, it } from "vitest";
import { resolveToken, type TokenRef } from "@composition/rendering";
import { SPECTRUM2_DESIGN_SYSTEM } from "../designSystem/spectrum2";
import {
  DESIGN_SYSTEM_TOKEN_DEPENDENCIES,
  DESIGN_SYSTEM_TOKENS_NOT_REACHING,
} from "../designSystem/tokenDependencies";
import type {
  ActiveDesignSystem,
  DesignSystemTokens,
} from "../designSystem/types";
import { DEFAULT_BASE_TYPOGRAPHY } from "../runtime/fontDefaults";
import { resolveThemeSnapshot } from "../runtime/resolveThemeSnapshot";
import { installThemeMaps } from "../runtime/themeMaps";
import {
  createThemeDefinition,
  DEFAULT_THEME_PRESET,
} from "../../theme/themesCollection";

const base = SPECTRUM2_DESIGN_SYSTEM.tokens;
/** Every sample key of the families moved off the default value. */
const CANDIDATE_VALUES: Record<string, number | string> = {
  spacing: 20,
  radius: 6,
  controlHeight: 40,
  iconSize: 24,
  fieldButtonSize: 28,
  controlHeightSm: 22,
  typography: 15,
  borderWidth: 2,
  shadows: "0 1px 2px rgba(0, 0, 0, 0.1)",
};
const candidateTokens: DesignSystemTokens = {
  ...base,
  spacing: { ...base.spacing, md: CANDIDATE_VALUES.spacing as number },
  radius: { ...base.radius, md: CANDIDATE_VALUES.radius as number },
  controlHeight: {
    ...base.controlHeight,
    M: CANDIDATE_VALUES.controlHeight as number,
  },
  iconSize: { ...base.iconSize, M: CANDIDATE_VALUES.iconSize as number },
  fieldButtonSize: {
    ...base.fieldButtonSize,
    M: CANDIDATE_VALUES.fieldButtonSize as number,
  },
  controlHeightSm: {
    ...base.controlHeightSm,
    M: CANDIDATE_VALUES.controlHeightSm as number,
  },
  typography: {
    ...base.typography,
    base: CANDIDATE_VALUES.typography as number,
  },
  borderWidth: {
    ...base.borderWidth,
    thin: CANDIDATE_VALUES.borderWidth as number,
  },
  shadows: {
    ...base.shadows,
    light: { ...base.shadows.light, md: CANDIDATE_VALUES.shadows as string },
  },
};
const CANDIDATE: ActiveDesignSystem = {
  ...SPECTRUM2_DESIGN_SYSTEM,
  id: "candidate",
  tokens: candidateTokens,
};

afterEach(() => installThemeMaps(null));

describe("ADR-345 token dependency table", () => {
  it("names every family of the set's tokens — reaching both consumers, or listed with its Phase", () => {
    const families = Object.keys(base).sort();
    const named = [
      ...DESIGN_SYSTEM_TOKEN_DEPENDENCIES.map((entry) => entry.family),
      ...Object.keys(DESIGN_SYSTEM_TOKENS_NOT_REACHING),
    ].sort();
    expect(named).toEqual(families);
  });

  for (const entry of DESIGN_SYSTEM_TOKEN_DEPENDENCIES)
    it(`${entry.family}: a candidate's value reaches the DOM variable and the Canvas token`, () => {
      const px = CANDIDATE_VALUES[entry.family]!;
      expect(px).toBeDefined();
      const domValue = entry.sample.domValue as (
        value: number | string,
      ) => string;
      // (radius at the default preset `md` — factor 1)
      const theme = createThemeDefinition("t", "t", DEFAULT_THEME_PRESET);
      const snapshot = resolveThemeSnapshot(theme, {
        baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
        designSystem: CANDIDATE,
      });
      const dom = snapshot.cssVars.find(
        (v) => v.name === entry.sample.domVar && !v.isDark,
      );
      expect([entry.sample.domVar, dom?.value]).toEqual([
        entry.sample.domVar,
        domValue(px),
      ]);
      installThemeMaps(snapshot);
      expect([
        entry.sample.ref,
        resolveToken(entry.sample.ref as TokenRef),
      ]).toEqual([entry.sample.ref, px]);
    });

  it("the radius preset scales the set's radius, not the default's", () => {
    const theme = createThemeDefinition("t", "t", {
      ...DEFAULT_THEME_PRESET,
      radiusScale: "lg",
    });
    const snapshot = resolveThemeSnapshot(theme, {
      baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
      designSystem: CANDIDATE,
    });
    expect(snapshot.radius.md).toBe(
      Math.round((CANDIDATE_VALUES.radius as number) * 1.5),
    );
  });

  it("the touch set starts from the set's typography base and steps", () => {
    const snapshot = resolveThemeSnapshot(createThemeDefinition("t", "t"), {
      baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
      designSystem: CANDIDATE,
    });
    // desktop = the candidate base; touch keeps S2's touch font base (17) at step 0
    expect(snapshot.device.desktop.fontBase).toBe(CANDIDATE_VALUES.typography);
    expect(snapshot.device.touch.typography["text-sm"]).toBe(17);
  });
});
