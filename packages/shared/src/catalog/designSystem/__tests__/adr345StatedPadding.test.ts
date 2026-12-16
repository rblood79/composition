import { describe, expect, it } from "vitest";
import { hydrateDesignSystem } from "../hydrate";
import { buildDesignSystemLibrary } from "../library";
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";
import { storedRuleOf } from "../authoring";

// ADR-345 Phase 2 (2f · G2 row 2) — a replaced Button's stated vertical padding (a length, 0 included)
// builds its library: the Button's box conditions carry the stated length, not a key with no value
// (the centring reader answers nothing for a stated length — only `"center"` is centred).
const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const base = SPECTRUM2_DESIGN_SYSTEM;

const buttonWith = (paddingY: unknown) => {
  const rule = storedRuleOf("Button") as Record<string, any>;
  rule.sizes.M.paddingY = paddingY;
  const result = hydrateDesignSystem({
    id: `stated-${String(paddingY)}`,
    name: "stated",
    tokens: json(base.tokens),
    rules: { Button: rule },
  });
  if (!result.ok) throw new Error(JSON.stringify(result.rejections));
  return result.set;
};

/** The M-size box condition's vertical padding of the library's Button. */
const buttonPadding = async (paddingY: unknown) => {
  const library = await buildDesignSystemLibrary(buttonWith(paddingY));
  const rules = library.definitions.get("lib:definition:type-Button")
    ?.conditionalRules as
    | { when?: Record<string, unknown>; visual?: { paddingY?: number } }[]
    | undefined;
  return rules
    ?.filter((rule) => rule.when?.size === "M")
    .map((rule) => rule.visual?.paddingY);
};

describe("ADR-345 a replaced Button's stated vertical padding builds its library", () => {
  it("writes a stated 0 and a stated length as they are", async () => {
    expect(new Set(await buttonPadding(0))).toEqual(new Set([0]));
    expect(new Set(await buttonPadding(3))).toEqual(new Set([3]));
  });

  it('centres "center" in the set\'s control height', async () => {
    // (7 for a fill · 5 for an outline — the border takes 2 of the centring room, as the default's)
    expect(new Set(await buttonPadding("center"))).toEqual(new Set([7, 5]));
  });
});
