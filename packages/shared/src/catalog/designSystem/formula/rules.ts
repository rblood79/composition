/**
 * ADR-345 — the formula set's rules for the A group (a control box: Button · LinkButton · ActionButton ·
 * ToggleButton · Badge) and the field box (Input · DateInput). Each is the default rule's copy (`derive`) with the length slots a size block
 * states written from the ladder (`ladder.ts`) — nothing here is a per-size number of its own.
 *
 *   paddingX = px − border        paddingY = "center" (the set's height token: (H − lh − 2·border) / 2)
 *   gap · iconGap = py            icon = the size's line height (the default rule already reads it)
 *
 * The border is the box's own (`{border.width.thin}` on Tag · Badge · ActionButton · ToggleButton): `px` and
 * `py` are distances to the outer edge, so the box's height and width stay at `H` and `px·2 + content`.
 *
 * Tag is not here: a set may not replace it (V1 `manual-sheet` — `TagGroup.css` paints the chip's padding from
 * `{spacing.xs}` · `{spacing.md}`, not from the rule). Its declarations move into the rule first (ADR-345
 * user decision 1), then the type leaves `MANUAL_SHEET_TYPES` and this file gets its entry.
 *
 * Button · LinkButton: the border depends on the variant (fill 0 · outline 2 — `BUTTON_BORDER_WIDTH`), so the
 * size block's `paddingX` can only be the fill's: an outline Button is 2 × 2px wider (the default set's too — 74.44
 * vs 78.44 at M). Taking the border off the horizontal padding needs a Canvas consumer that is not there yet
 * (see `.agent/memory/formula-control-ladder.md`, phase 3).
 */
import { S2_BORDER_WIDTH_TOKENS } from "@composition/rendering";
import { derive, px, type Rule } from "../authoring";
import type { StoredComponentRule } from "../types";
import { FORMULA_SIZES, controlLadder, type FormulaSize } from "./ladder";

const ladder = controlLadder();
const BORDERS = S2_BORDER_WIDTH_TOKENS as unknown as Readonly<
  Record<string, number>
>;

/** The border width of a size block as desktop px (`{border.width.<name>}` of the default tokens · a number · none). */
export function sizeBorder(block: Rule): number {
  const value = block.borderWidth;
  if (typeof value === "number") return value;
  const name = /^\{border\.width\.([a-z0-9-]+)\}$/.exec(String(value))?.[1];
  return name ? (BORDERS[name] ?? 0) : 0;
}

interface Slots {
  /** The size blocks carry a text ↔ icon gap. */
  readonly gap?: boolean;
  readonly iconGap?: boolean;
  /** A border the block does not state (Button: the fill variant's). */
  readonly border?: number;
}

function writeControl(rule: Rule, slots: Slots): void {
  for (const size of FORMULA_SIZES) {
    const block = rule.sizes[size] as Rule | undefined;
    if (!block) continue;
    const step = ladder[size as FormulaSize];
    const border = slots.border ?? sizeBorder(block);
    block.paddingX = px(step.px - border);
    block.paddingY = "center";
    if (slots.gap) block.gap = px(step.gap);
    if (slots.iconGap) block.iconGap = px(step.gap);
  }
}

const BUTTON = (type: "Button" | "LinkButton") =>
  derive(type, (rule) =>
    writeControl(rule, { gap: true, iconGap: true, border: 0 }),
  );
const ACTION = (type: "ActionButton" | "ToggleButton") =>
  derive(type, (rule) => writeControl(rule, { gap: true }));

/**
 * The B group's box: `Input` is the rule a field's box reads (a TextField · TextArea · NumberField · ComboBox ·
 * DatePicker … `Group` takes its fill · edge · size — `FieldBox`), and `DateInput` its date field's. Their size
 * blocks carry the S2 control height token and a thick (2px) edge, so the vertical padding is already
 * `py − 2` from the set's height; the horizontal one is `px − 2`.
 */
const FIELD_BOX = (type: "Input" | "DateInput") =>
  derive(type, (rule) => writeControl(rule, {}));

export const FORMULA_RULES: Readonly<Record<string, StoredComponentRule>> = {
  Input: FIELD_BOX("Input"),
  DateInput: FIELD_BOX("DateInput"),
  Button: BUTTON("Button"),
  LinkButton: BUTTON("LinkButton"),
  ActionButton: ACTION("ActionButton"),
  ToggleButton: ACTION("ToggleButton"),
  Badge: derive("Badge", (rule) => writeControl(rule, { gap: true })),
};
