/**
 * The formula set's A-group rules (`formula/rules.ts`): every stated length is the ladder's, read back from
 * the set's final table (the numbers a Canvas · generated CSS consumer reads), and a control box keeps its
 * outer size whatever the border.
 */
import { describe, expect, it } from "vitest";
import { hydrateDesignSystem } from "../hydrate";
import { FORMULA_DESIGN_SYSTEM } from "../formula";
import { FORMULA_SIZES, controlLadder } from "../formula/ladder";
import { FORMULA_RULES, sizeBorder } from "../formula/rules";

const result = hydrateDesignSystem(FORMULA_DESIGN_SYSTEM);
const table = (result.ok ? result.set.table : {}) as unknown as Record<
  string,
  { sizes: Record<string, Record<string, unknown>> }
>;
const ladder = controlLadder();

/** type → the keys its size blocks state, and the border the horizontal padding is taken from. */
const A_GROUP = {
  Button: { gap: true, iconGap: true, border: 0 },
  LinkButton: { gap: true, iconGap: true, border: 0 },
  ActionButton: { gap: true, iconGap: undefined, border: undefined },
  ToggleButton: { gap: true, iconGap: undefined, border: undefined },
  Badge: { gap: true, iconGap: undefined, border: undefined },
  Input: { gap: false, iconGap: undefined, border: undefined },
  DateInput: { gap: false, iconGap: undefined, border: undefined },
} as const;

describe("formula set · A group rules", () => {
  it("hydrates (the validator accepts every replaced rule)", () => {
    expect(result.ok ? [] : result.rejections).toEqual([]);
    expect(Object.keys(FORMULA_RULES).sort()).toEqual(
      Object.keys(A_GROUP).sort(),
    );
  });

  for (const [type, spec] of Object.entries(A_GROUP)) {
    it(`${type}: paddingX = px − border · gap = py, each size`, () => {
      for (const size of FORMULA_SIZES) {
        const block = table[type]!.sizes[size]!;
        const step = ladder[size];
        const border = spec.border ?? sizeBorder(block as never);
        expect(block.paddingX).toBe(step.px - border);
        if (spec.gap) expect(block.gap).toBe(step.gap);
        if (spec.iconGap) expect(block.iconGap).toBe(step.gap);
      }
    });
  }

  it("keeps the outer width: padding + the block's own border = px (ActionButton · ToggleButton 0, Badge 1, the field box 2)", () => {
    const BORDER = {
      ActionButton: 0,
      ToggleButton: 0,
      Badge: 1,
      Input: 2,
      DateInput: 2,
    } as const;
    for (const [type, border] of Object.entries(BORDER)) {
      for (const size of FORMULA_SIZES) {
        const block = table[type]!.sizes[size]!;
        expect(sizeBorder(block as never)).toBe(border);
        expect((block.paddingX as number) + border).toBe(ladder[size].px);
      }
    }
  });
});
