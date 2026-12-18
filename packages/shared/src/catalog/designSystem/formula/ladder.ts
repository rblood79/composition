/**
 * ADR-345 — the control ladder of the formula set: every size-dependent length of a single-line control
 * (padding · gap · icon · height · inner radius) computed from its font size, with no per-size value.
 *
 * Input: a size's font size `fs` and line height `lh` (the S2 ladder — `s2FontSize` · `s2LineHeight`).
 *
 *   py   = round(fs / 2)             the content's distance to the box's OUTER edge (border included)
 *   px   = round(fs × 11 / 14)       = py + 4/14 em — the glyph's top side bearing, as seen from the side
 *   gap  = py                        text ↔ icon, and an icon ↔ the edge it sits at
 *   icon = lh                        `1lh` — a filled round icon then keeps `py` to the top · bottom · side
 *   H    = lh + 2·py                 a one-line control's height (M: 14 / 18 → 32)
 *
 * `padding = py − border` (and `px − border`): the border is inside the outer distance, so a box's height
 * and width do not move with its border width (fill 0 · outline 1 · a field's 2).
 *
 * Every length is rounded to 1px once, here; a rule writes the result (`px(n)`) and a consumer never
 * recomputes (the engine's `em` form reads a 16 base — task-state, 2026-12). The numbers of this module are
 * pinned by `__tests__/formulaLadder.test.ts`, which recomputes them from the formula.
 */
import {
  S2_FONT_RATIO,
  S2_FONT_SIZE_BASE,
  TYPOGRAPHY_STEPS,
  s2FontSize,
  s2LineHeight,
} from "@composition/rendering";

export const FORMULA_SIZES = ["XS", "S", "M", "L", "XL"] as const;
export type FormulaSize = (typeof FORMULA_SIZES)[number];

/** The font step each control size reads (the S2 ui ladder: `text-2xs` … `text-lg`). */
export const FORMULA_FONT_STEP: Readonly<
  Record<FormulaSize, keyof typeof TYPOGRAPHY_STEPS>
> = {
  XS: "text-2xs",
  S: "text-xs",
  M: "text-sm",
  L: "text-base",
  XL: "text-lg",
};

/** `py` per em of font size. */
export const FORMULA_PY_PER_EM = 1 / 2;
/** `px` per em of font size (`py` + 4/14 em). */
export const FORMULA_PX_PER_EM = 11 / 14;

/** Round half up to 1px (CSS `round(nearest, 1px)`, JS `Math.round` for the positive values used here). */
export const roundPx = (value: number): number => Math.floor(value + 0.5);

export interface ControlStep {
  readonly fontSize: number;
  readonly lineHeight: number;
  /** Content → outer edge, vertical. */
  readonly py: number;
  /** Content → outer edge, horizontal. */
  readonly px: number;
  /** Text ↔ icon gap (= `py`). */
  readonly gap: number;
  /** Icon box (= the line height). */
  readonly icon: number;
  /** An icon's margin on the side it sits at: `py − px` (negative). */
  readonly iconMargin: number;
  /** A one-line control's height, border included. */
  readonly height: number;
}

export function controlStep(fontSize: number, lineHeight: number): ControlStep {
  const py = roundPx(fontSize * FORMULA_PY_PER_EM);
  const px = roundPx(fontSize * FORMULA_PX_PER_EM);
  return {
    fontSize,
    lineHeight,
    py,
    px,
    gap: py,
    icon: lineHeight,
    iconMargin: py - px,
    height: lineHeight + 2 * py,
  };
}

/** The ladder of one font base (`14` desktop, `17` touch) — XS … XL. */
export function controlLadder(
  base: number = S2_FONT_SIZE_BASE,
  ratio: number = S2_FONT_RATIO,
): Readonly<Record<FormulaSize, ControlStep>> {
  const out = {} as Record<FormulaSize, ControlStep>;
  for (const size of FORMULA_SIZES) {
    const fontSize = s2FontSize(
      TYPOGRAPHY_STEPS[FORMULA_FONT_STEP[size]],
      base,
      ratio,
    );
    out[size] = controlStep(fontSize, s2LineHeight(fontSize));
  }
  return out;
}

/**
 * The CSS padding of a box whose content sits `py` · `px` from its outer edge, with `border` inside that
 * distance. A distance smaller than the border (a thick border on a tiny box) clamps to 0 — the box then
 * grows by the difference; `formulaLadder.test.ts` checks that no size of the ladder reaches it.
 */
export function boxPadding(
  step: Pick<ControlStep, "py" | "px">,
  border: number,
): { readonly y: number; readonly x: number } {
  return { y: Math.max(0, step.py - border), x: Math.max(0, step.px - border) };
}

/**
 * The radius of a box that sits `distance` inside a box of radius `outer` (a field's inner button, a round
 * icon in a pill): concentric (`outer − distance`) up to half the outer radius, then flat at half of it —
 * a plain concentric radius would reach 0 at `distance = outer`. Known domain: `distance` ≤ `outer`
 * (the flat part ends near 1.25 × `outer`, where the shape rises toward the box's own radius — not
 * needed by a control, whose inner boxes sit `py` ≈ `outer` away; outside the domain this throws).
 */
export function nestedRadius(outer: number, distance: number): number {
  if (distance > outer)
    throw new RangeError(
      `nestedRadius: distance ${distance} is past the known domain (≤ outer radius ${outer})`,
    );
  return Math.max(outer - distance, roundPx(outer / 2));
}
