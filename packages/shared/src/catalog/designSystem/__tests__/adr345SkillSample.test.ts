/**
 * ADR-345 Phase 3 — G3's second sample: a small set made only by following the skill
 * (`.claude/skills/design-system/SKILL.md`: base tokens → type-level rules through `authoring.ts` →
 * `validateDesignSystem`) passes the validator and the generator-side checks. Boxy: no corner
 * anywhere (Vega's neighbour Lyra), controls one Tailwind step shorter, 3 types replaced.
 */
import { describe, expect, it } from "vitest";
import { derive, px } from "../authoring";
import { designSystemContrastIssues } from "../contrastChecks";
import { hydrateDesignSystem } from "../hydrate";
import { designSystemOutputIssues } from "../outputChecks";
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";
import type { DesignSystemDefinition } from "../types";

const base = JSON.parse(JSON.stringify(SPECTRUM2_DESIGN_SYSTEM.tokens));

/** Step 1 — base tokens: the source's numbers under the repository's token names. */
const tokens = {
  ...base,
  radius: Object.fromEntries(
    Object.entries(base.radius as Record<string, number>).map(([name]) => [
      name,
      0,
    ]),
  ),
  controlHeight: { XS: 20, S: 28, M: 32, L: 36, XL: 40 },
};

/** Step 2 — type-level rules: the default rule copied, only the slots the source changes written over it. */
const rules = {
  Button: derive("Button", (rule) => {
    for (const step of ["XS", "S", "M", "L", "XL"]) {
      rule.sizes[step].borderRadius = "{radius.none}";
      rule.sizes[step].paddingX = px(8);
      rule.sizes[step].gap = px(4);
      rule.sizes[step].iconGap = px(4);
      rule.sizes[step].paddingY = "center";
    }
    // (a replaced Button that states its padding takes the default's centring formula out)
    delete rule.structure.stateStyles.paddingTop;
    delete rule.structure.stateStyles.paddingBottom;
  }),
  Badge: derive("Badge", (rule) => {
    for (const step of ["XS", "S", "M", "L", "XL"]) {
      rule.sizes[step].borderRadius = "{radius.none}";
      rule.sizes[step].paddingX = px(6);
      rule.sizes[step].gap = px(4);
    }
  }),
  Card: derive("Card", (rule) => {
    for (const step of ["XS", "S", "M", "L", "XL"])
      rule.sizes[step].borderRadius = "{radius.none}";
  }),
};

const SAMPLE: DesignSystemDefinition = {
  id: "skill-sample",
  name: "skill sample (boxy)",
  tokens,
  rules,
};

describe("the skill's sample set", () => {
  it("is plain JSON and the validator accepts it (3 types)", () => {
    expect(JSON.parse(JSON.stringify(SAMPLE))).toEqual(SAMPLE);
    const result = hydrateDesignSystem(SAMPLE);
    if (!result.ok)
      throw new Error(JSON.stringify(result.rejections.slice(0, 8)));
    expect([...result.set.replacedTypes].sort()).toEqual([
      "Badge",
      "Button",
      "Card",
    ]);
  });

  it("passes the generator-side checks (output · contrast)", async () => {
    const result = hydrateDesignSystem(SAMPLE);
    if (!result.ok) throw new Error("not hydrated");
    expect(designSystemOutputIssues(result.set)).toEqual([]);
    expect(await designSystemContrastIssues(result.set)).toEqual([]);
  });

  it("a rule with a relative length left frozen is refused at authoring time", () => {
    expect(() =>
      derive("Button", (rule) => {
        rule.sizes.M.paddingX = 3; // (the default's `ofHeight` form, written over by a plain number — frozen)
        rule.sizes.XS.paddingX = px(1);
      }),
    ).toThrow(/relative lengths left frozen/);
  });
});
