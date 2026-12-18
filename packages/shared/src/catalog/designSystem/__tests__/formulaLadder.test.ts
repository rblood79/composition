/**
 * The formula set's control ladder (`formula/ladder.ts`): the numbers are recomputed here from the formula
 * written out, pinned as a table, and the properties the set promises are checked on every size ×
 * border width.
 */
import { describe, expect, it } from "vitest";
import { hydrateDesignSystem } from "../hydrate";
import { RESERVED_DESIGN_SYSTEM_IDS } from "../defaultId";
import { FORMULA_DESIGN_SYSTEM, FORMULA_TOKENS } from "../formula";
import {
  FORMULA_SIZES,
  boxPadding,
  controlLadder,
  nestedRadius,
} from "../formula/ladder";

/** desktop font · line height of the S2 ladder (base 14): `round(14 × 1.125ⁿ)` · `s2LineHeight`. */
const DESKTOP = {
  XS: { fs: 11, lh: 14, py: 6, px: 9, h: 26 },
  S: { fs: 12, lh: 16, py: 6, px: 9, h: 28 },
  M: { fs: 14, lh: 18, py: 7, px: 11, h: 32 },
  L: { fs: 16, lh: 20, py: 8, px: 13, h: 36 },
  XL: { fs: 18, lh: 22, py: 9, px: 14, h: 40 },
} as const;
/** touch (font base 17): the same formula over the touch ladder. */
const TOUCH_HEIGHT = { XS: 30, S: 34, M: 40, L: 44, XL: 48 } as const;

describe("formula ladder", () => {
  const desktop = controlLadder();

  it("pins the desktop table (and M is 32)", () => {
    for (const size of FORMULA_SIZES) {
      const want = DESKTOP[size];
      expect(desktop[size]).toMatchObject({
        fontSize: want.fs,
        lineHeight: want.lh,
        py: want.py,
        px: want.px,
        height: want.h,
        gap: want.py,
        icon: want.lh,
        iconMargin: want.py - want.px,
      });
    }
    expect(desktop.M.height).toBe(32);
  });

  it("is the formula, recomputed from the font size", () => {
    for (const size of FORMULA_SIZES) {
      const step = desktop[size];
      expect(step.py).toBe(Math.floor(step.fontSize / 2 + 0.5));
      expect(step.px).toBe(Math.floor((step.fontSize * 11) / 14 + 0.5));
      expect(step.height).toBe(step.lineHeight + 2 * step.py);
      for (const value of [step.py, step.px, step.gap, step.icon, step.height])
        expect(Number.isInteger(value)).toBe(true);
    }
  });

  it("keeps the outer height and width whatever the border (0 · 1 · 2)", () => {
    for (const size of FORMULA_SIZES) {
      const step = desktop[size];
      for (const border of [0, 1, 2]) {
        const pad = boxPadding(step, border);
        expect(pad.y).toBeGreaterThanOrEqual(0);
        expect(pad.x).toBeGreaterThanOrEqual(0);
        expect(step.lineHeight + 2 * pad.y + 2 * border).toBe(step.height);
        expect(2 * pad.x + 2 * border).toBe(2 * step.px);
      }
    }
  });

  it("puts a round icon concentric in a pill (R − py = icon / 2)", () => {
    for (const size of FORMULA_SIZES) {
      const step = desktop[size];
      const pillRadius = step.height / 2;
      expect(pillRadius - step.py).toBe(step.icon / 2);
      // the icon's side: box edge → outer edge = px + margin = py
      expect(step.px + step.iconMargin).toBe(step.py);
    }
  });

  it("gives the inner box of a control S2's `sm` radius (4 · 4 · 5 · 5)", () => {
    // the control corner (7 · 8 · 9 · 10) and the inner box's distance (= py)
    const corner = { S: 7, M: 8, L: 9, XL: 10 } as const;
    const want = { S: 4, M: 4, L: 5, XL: 5 } as const;
    for (const size of ["S", "M", "L", "XL"] as const)
      expect(nestedRadius(corner[size], desktop[size].py)).toBe(want[size]);
    expect(nestedRadius(12, 4)).toBe(8);
    expect(nestedRadius(12, 5)).toBe(7);
    expect(() => nestedRadius(8, 9)).toThrow(RangeError);
  });

  it("solves the touch ladder with the same formula (font base 17)", () => {
    const touch = controlLadder(17);
    for (const size of FORMULA_SIZES) {
      expect(touch[size].height).toBe(TOUCH_HEIGHT[size]);
      expect(touch[size].height).toBe(
        touch[size].lineHeight + 2 * touch[size].py,
      );
    }
  });
});

describe("formula set", () => {
  it("writes the ladder into the control tokens and nothing else of the default's", () => {
    for (const size of FORMULA_SIZES) {
      expect(FORMULA_TOKENS.controlHeight[size]).toBe(DESKTOP[size].h);
      expect(FORMULA_TOKENS.iconSize[size]).toBe(DESKTOP[size].lh);
      // a field's own button · stepper = 1lh (R7)
      expect(FORMULA_TOKENS.fieldButtonSize?.[size]).toBe(DESKTOP[size].lh);
    }
  });

  it("is a valid set and its id is reserved", () => {
    const result = hydrateDesignSystem(FORMULA_DESIGN_SYSTEM);
    expect(result.ok ? [] : result.rejections).toEqual([]);
    expect(RESERVED_DESIGN_SYSTEM_IDS.has(FORMULA_DESIGN_SYSTEM.id)).toBe(true);
  });
});
