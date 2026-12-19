/**
 * ADR-345 — the formula set (display name "X"): the default set's names · vocabulary · rules with the
 * control sizes computed from the font size (`ladder.ts`), not stated per size.
 *
 * Tokens (`controlHeight` = the ladder's height, `iconSize` = its line height): a control whose size block
 * reads `{size.height.<S>}` and centres its line gets `py − border` vertically from the set's height.
 * Rules (`rules.ts`): the A group (a control box) writes its horizontal padding · gap from the ladder.
 * Every other type is the default set's — fields, indicators and containers follow in later phases.
 */
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";
import { FORMULA_DESIGN_SYSTEM_ID } from "../defaultId";
import type { DesignSystemDefinition, DesignSystemTokens } from "../types";
import { FORMULA_SIZES, controlLadder } from "./ladder";
import { FORMULA_RULES } from "./rules";

const base = SPECTRUM2_DESIGN_SYSTEM.tokens;
const ladder = controlLadder();

export const FORMULA_TOKENS: DesignSystemTokens = {
  ...JSON.parse(JSON.stringify(base)),
  controlHeight: Object.fromEntries(
    FORMULA_SIZES.map((size) => [size, ladder[size].height]),
  ),
  iconSize: Object.fromEntries(
    FORMULA_SIZES.map((size) => [size, ladder[size].icon]),
  ),
  // a field's own button · stepper = `1lh` (R7): the same square as the icon step, `py` from the box's edge
  fieldButtonSize: Object.fromEntries(
    FORMULA_SIZES.map((size) => [size, ladder[size].icon]),
  ),
  // a toggle's indicator (Checkbox box · Radio ring · Switch track) is its row's icon: `1lh`
  controlHeightSm: Object.fromEntries(
    FORMULA_SIZES.filter((size) => size in base.controlHeightSm!).map(
      (size) => [size, ladder[size].icon],
    ),
  ),
};

export const FORMULA_DESIGN_SYSTEM: DesignSystemDefinition = {
  id: FORMULA_DESIGN_SYSTEM_ID,
  name: "X",
  tokens: FORMULA_TOKENS,
  rules: FORMULA_RULES,
};
