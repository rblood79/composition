import { afterEach, describe, expect, it } from "vitest";
import { S2_DEVICE } from "@composition/rendering";
import type { ComponentRulesTable } from "../../../types/catalog-style.types";
import { DEFAULT_BASE_TYPOGRAPHY } from "../../runtime/fontDefaults";
import {
  resolveThemeSnapshot,
  touchThemeSnapshot,
} from "../../runtime/resolveThemeSnapshot";
import { createThemeDefinition } from "../../../theme/themesCollection";
import {
  getComponentRulesTable,
  resolveComponentRule,
} from "../../resolvers/resolveComponentRule";
import {
  activeComponentRulesTable,
  activeDesignSystemKey,
  derivedFromActiveSet,
  setActiveDesignSystem,
} from "../active";
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";
import type { ActiveDesignSystem, DesignSystemTokens } from "../types";

// ADR-345 Phase 2 (2a) — the active set can be switched, and what reads it follows.

const base = SPECTRUM2_DESIGN_SYSTEM;

/** A probe set: the default table with one type's rule replaced, and token edits. */
function probeSet(
  id: string,
  tokens: Partial<DesignSystemTokens> = {},
  table: Readonly<ComponentRulesTable> = base.table,
): ActiveDesignSystem {
  return {
    id,
    revision: 0,
    tokens: { ...base.tokens, ...tokens },
    table,
    replacedTypes: new Set(),
    contrastPairs: [],
  };
}

afterEach(() => {
  setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
});

describe("ADR-345 switching the active set", () => {
  it("switches the table · key, and returns the set it replaced", () => {
    const badge = { ...base.table.Badge };
    const table = { ...base.table, Badge: badge } as ComponentRulesTable;
    const probe = probeSet("probe-switch", {}, table);
    const previous = setActiveDesignSystem(probe);
    expect(previous).toBe(SPECTRUM2_DESIGN_SYSTEM);
    expect(activeComponentRulesTable()).toBe(table);
    expect(getComponentRulesTable()).toBe(table);
    expect(resolveComponentRule("Badge")).toBe(badge);
    expect(activeDesignSystemKey()).toBe("probe-switch@0");
    setActiveDesignSystem(previous);
    expect(resolveComponentRule("Badge")).toBe(base.table.Badge);
    expect(activeDesignSystemKey()).toBe("spectrum2@0");
  });

  it("makes a derived value again after a switch (and keeps it while the set stays)", () => {
    let runs = 0;
    const count = derivedFromActiveSet((table) => {
      runs += 1;
      return Object.keys(table).length;
    });
    const before = count();
    count();
    expect(runs).toBe(1);
    const { Badge: _dropped, ...rest } = base.table;
    setActiveDesignSystem(
      probeSet("probe-derived", {}, rest as ComponentRulesTable),
    );
    expect(count()).toBe(before - 1);
    expect(runs).toBe(2);
    setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
    expect(count()).toBe(before);
    expect(runs).toBe(3);
  });

  it("refuses a second set object under the same key", () => {
    setActiveDesignSystem(probeSet("probe-key"));
    setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
    expect(() => setActiveDesignSystem(probeSet("probe-key"))).toThrow(
      /raise its revision/,
    );
  });
});

describe("ADR-345 the theme seed follows the active set", () => {
  const theme = createThemeDefinition("t", "t");
  const resolve = () =>
    resolveThemeSnapshot(theme, {
      baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
    });

  it("takes the active set's spacing · control height, for both consumers", () => {
    setActiveDesignSystem(
      probeSet("probe-tokens", {
        spacing: { ...base.tokens.spacing, md: 20 },
        controlHeight: { ...base.tokens.controlHeight, M: 40 },
      }),
    );
    const snapshot = resolve();
    expect(snapshot.spacing.md).toBe(20);
    expect(snapshot.size["height.M"]).toBe(40);
    const desktopVar = (name: string) =>
      snapshot.cssVars.find((entry) => entry.name === name && !entry.isDark)
        ?.value;
    expect(desktopVar("--spacing-md")).toBe("1.25rem");
    expect(desktopVar("--catalog-token-size-height-M")).toBe("40px");
  });

  it("uses S2's touch set when the set has none (user decision 2 — 1.25 · 17)", () => {
    const { devices: _none, ...tokens } = base.tokens;
    setActiveDesignSystem({
      ...probeSet("probe-no-touch"),
      tokens,
    });
    const snapshot = resolve();
    expect(snapshot.device.touch.scale).toBe(S2_DEVICE.touch.scale);
    expect(snapshot.device.touch.fontBase).toBe(S2_DEVICE.touch.fontBase);
    expect([S2_DEVICE.touch.scale, S2_DEVICE.touch.fontBase]).toEqual([
      1.25, 17,
    ]);
  });

  it("touchThemeSnapshot keeps the sizes of the set the snapshot was made from", () => {
    setActiveDesignSystem(
      probeSet("probe-touch-size", {
        controlHeight: { ...base.tokens.controlHeight, M: 40 },
      }),
    );
    const snapshot = resolve();
    setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
    expect(touchThemeSnapshot(snapshot).size["height.M"]).toBe(
      40 * S2_DEVICE.touch.scale,
    );
  });

  it("keeps Toast end padding at 48px on desktop and touch", () => {
    setActiveDesignSystem(
      probeSet("probe-toast", {
        controlHeight: { ...base.tokens.controlHeight, M: 40 },
      }),
    );
    const snapshot = resolve();
    expect(snapshot.size["toast.padding-end"]).toBe(48);
    expect(touchThemeSnapshot(snapshot).size["toast.padding-end"]).toBe(48);
  });
});
