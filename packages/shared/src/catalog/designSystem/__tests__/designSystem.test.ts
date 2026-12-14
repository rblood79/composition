import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  S2_CONTROL_HEIGHT,
  S2_DEVICE,
  S2_FONT_RATIO,
  S2_FONT_SIZE_BASE,
  S2_ICON_SIZE,
  TYPOGRAPHY_STEPS,
  resolveToken,
  type TokenRef,
} from "@composition/rendering";
import { DEFAULT_BASE_TYPOGRAPHY } from "../../runtime/fontDefaults";
import { resolveThemeSnapshot } from "../../runtime/resolveThemeSnapshot";
import { installThemeMaps } from "../../runtime/themeMaps";
import { createThemeDefinition } from "../../../theme/themesCollection";
import { COMPONENT_RULES_TABLE } from "../../generated/componentRulesTable";
import { getComponentRulesTable } from "../../resolvers/resolveComponentRule";
import {
  activeComponentRulesTable,
  activeDesignSystem,
  activeDesignSystemKey,
} from "../active";
import {
  DEFAULT_DESIGN_SYSTEM_ID,
  SPECTRUM2_DESIGN_SYSTEM,
} from "../spectrum2";

// ADR-345 Phase 1 — S2 is the default design system set; naming it changes nothing.
describe("ADR-345 default design system set (spectrum2)", () => {
  it("is the active set, and its table is the build-time rule table itself", () => {
    expect(DEFAULT_DESIGN_SYSTEM_ID).toBe("spectrum2");
    expect(activeDesignSystem()).toBe(SPECTRUM2_DESIGN_SYSTEM);
    expect(activeComponentRulesTable()).toBe(COMPONENT_RULES_TABLE);
    expect(getComponentRulesTable()).toBe(COMPONENT_RULES_TABLE);
    expect(activeDesignSystemKey()).toBe("spectrum2@0");
  });

  it("starts its tokens from the S2 values the code already holds", () => {
    const { tokens } = SPECTRUM2_DESIGN_SYSTEM;
    expect(tokens.controlHeight).toEqual(S2_CONTROL_HEIGHT);
    expect(tokens.iconSize).toEqual(S2_ICON_SIZE);
    expect(tokens.typography).toEqual({
      base: S2_FONT_SIZE_BASE,
      ratio: S2_FONT_RATIO,
      steps: TYPOGRAPHY_STEPS,
    });
    expect(tokens.devices?.touch).toEqual(S2_DEVICE.touch);
    expect(tokens.spacing).toEqual({
      "2xs": 2,
      xs: 4,
      sm: 8,
      md: 12,
      lg: 16,
      xl: 24,
      "2xl": 32,
      "3xl": 40,
      "4xl": 48,
    });
    expect(Object.isFrozen(tokens.spacing)).toBe(true);
  });
});

// ADR-345 Phase 1 — `{spacing.*}` is installed with the theme like the other tables, and the DOM gets
// the same rem values the static sheet states (oracle: `theme/shared-tokens.css`, not the code table).
describe("ADR-345 spacing install path", () => {
  const sheet = readFileSync(
    new URL(
      "../../../components/styles/theme/shared-tokens.css",
      import.meta.url,
    ),
    "utf8",
  );
  const staticValue = (name: string) =>
    sheet.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1]?.trim();

  it("writes --spacing-* at the values of the static sheet", () => {
    const snapshot = resolveThemeSnapshot(createThemeDefinition("t", "t"), {
      baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
    });
    const vars = snapshot.cssVars.filter(
      (entry) => entry.name.startsWith("--spacing-") && !entry.isDark,
    );
    expect(vars.map((entry) => entry.name).sort()).toEqual(
      Object.keys(SPECTRUM2_DESIGN_SYSTEM.tokens.spacing)
        .map((key) => `--spacing-${key}`)
        .sort(),
    );
    for (const entry of vars)
      expect([entry.name, entry.value]).toEqual([
        entry.name,
        staticValue(entry.name),
      ]);
  });

  it("installs the snapshot's table for the Canvas and puts the set's back with null", () => {
    const snapshot = resolveThemeSnapshot(createThemeDefinition("t", "t"), {
      baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
    });
    expect(resolveToken("{spacing.md}" as TokenRef)).toBe(12);
    try {
      installThemeMaps({
        ...snapshot,
        spacing: { ...snapshot.spacing, md: 20 },
      });
      expect(resolveToken("{spacing.md}" as TokenRef)).toBe(20);
    } finally {
      installThemeMaps(null);
    }
    expect(resolveToken("{spacing.md}" as TokenRef)).toBe(12);
  });
});
