import { describe, expect, it } from "vitest";
import { DEFAULT_BASE_TYPOGRAPHY } from "../../runtime/fontDefaults";
import { resolveThemeSnapshot } from "../../runtime/resolveThemeSnapshot";
import { createThemeDefinition } from "../../../theme/themesCollection";
import type { ComponentRulesTable } from "../../../types/catalog-style.types";
import { designSystemContrastIssues } from "../contrastChecks";
import { hydrateDesignSystem } from "../hydrate";
import { designSystemOutputIssues } from "../outputChecks";
import { replacementRefusal } from "../replacement";
import { catalogSharedRootOwner } from "../sharedRoot";
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";
import type { ActiveDesignSystem } from "../types";
import { storedRuleOf } from "../authoring";

// ADR-345 §4 (Phase 2 · 2b) — the generator-side checks: V12 (every sheet generates · targets kept ·
// sizes written), V9 (shared-root output), V5 (contrast in every color model's palette). The oracle is
// the default table: every replaceable rule as its own replacement passes. The refusals are judged on
// the generated CSS text (and the resolved palettes), not on the rule data.

const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const table = SPECTRUM2_DESIGN_SYSTEM.table as unknown as Record<string, any>;
const checks = (found: readonly { check: string; path: string }[]) =>
  found.map((r) => `${r.check} ${r.path}`);

/** A type a set may replace whose DOM root group is replaceable too (the 2a oracle's list). */
const replaceable = Object.keys(table).filter((type) => {
  if (replacementRefusal(type)) return false;
  const owner = catalogSharedRootOwner(type);
  return !owner || !replacementRefusal(owner);
});

/** A runtime set built by hand — the generator-side checks guard what a broken table would emit. */
function rawSet(
  id: string,
  replaced: Record<string, unknown>,
): ActiveDesignSystem {
  return {
    id,
    revision: 0,
    tokens: SPECTRUM2_DESIGN_SYSTEM.tokens,
    table: {
      ...SPECTRUM2_DESIGN_SYSTEM.table,
      ...replaced,
    } as unknown as Readonly<ComponentRulesTable>,
    replacedTypes: new Set(Object.keys(replaced)),
    contrastPairs: [],
  };
}

describe("ADR-345 V12 · V9 — the generated output", () => {
  it("passes every replaceable default rule as its own replacement", () => {
    expect(replaceable.length).toBeGreaterThan(90);
    const result = hydrateDesignSystem({
      id: "output-oracle",
      name: "O",
      tokens: json(SPECTRUM2_DESIGN_SYSTEM.tokens),
      rules: Object.fromEntries(
        replaceable.map((type) => [type, storedRuleOf(type)]),
      ),
    });
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(checks(designSystemOutputIssues(result.set))).toEqual([]);
  });

  it("refuses a table whose CSS does not generate", () => {
    const rule = storedRuleOf("DateField");
    rule.structure.composition = {
      ...rule.structure.composition,
      delegation: undefined,
    };
    const found = designSystemOutputIssues(
      rawSet("output-throw", { DateField: rule }),
    );
    expect(checks(found)).toEqual(["V12 rules"]);
  });

  it("refuses a lost target and a size that writes less than its siblings", () => {
    const input = {
      ...table.Input,
      structure: { ...table.Input.structure, classAliases: [] },
    };
    const field = storedRuleOf("DateField");
    delete field.sizes.S.gap;
    const found = checks(
      designSystemOutputIssues(
        rawSet("output-targets", { Input: input, DateField: field }),
      ),
    );
    expect(found).toContain("V12 rules.Input");
    expect(found).toContain("V12 rules.DateField.sizes.S");
  });

  it("refuses a shared-root member whose common size writes other than the owner's", () => {
    const area = storedRuleOf("TextArea");
    area.sizes.M.fontSize = "{typography.text-xl}";
    const found = designSystemOutputIssues(
      rawSet("output-shared", {
        TextField: storedRuleOf("TextField"),
        TextArea: area,
      }),
    );
    expect(checks(found)).toEqual(["V9 rules.TextArea.sizes.M"]);
  });
});

describe("ADR-345 V5 — contrast in every color model's palette", () => {
  const linkButton = (color: string, background: string) => {
    const rule = storedRuleOf("LinkButton");
    rule.variants.accent.paint.color = color;
    rule.variants.accent.paint.backgroundColor = background;
    return rule;
  };

  it("takes the replaced rules' pairs and passes the default's own", async () => {
    const result = hydrateDesignSystem({
      id: "contrast-same",
      name: "C",
      tokens: json(SPECTRUM2_DESIGN_SYSTEM.tokens),
      rules: { LinkButton: storedRuleOf("LinkButton") },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // (every pair of a self-replacement is the default table's — none kept, no warning)
    expect(result.set.contrastPairs).toEqual([]);
    expect(await designSystemContrastIssues(result.set)).toEqual([]);
  });

  it("refuses a new pair under 4.5 and the theme resolver warns on it", async () => {
    const result = hydrateDesignSystem({
      id: "contrast-low",
      name: "C",
      tokens: json(SPECTRUM2_DESIGN_SYSTEM.tokens),
      rules: { LinkButton: linkButton("{color.layer-1}", "{color.layer-2}") },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const found = await designSystemContrastIssues(result.set);
    expect(checks(found)).toEqual(["V5 rules.LinkButton.variants"]);
    expect(found[0]!.message).toMatch(
      /layer-1 on layer-2 .* in \d+ of \d+ palettes/,
    );
    const { warnings } = resolveThemeSnapshot(createThemeDefinition("t", "T"), {
      baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
      designSystem: result.set,
    });
    expect(
      warnings.some(
        (w) =>
          w.includes("ADR-345 light LinkButton") &&
          w.includes("layer-1 on layer-2"),
      ),
    ).toBe(true);
  });
});
