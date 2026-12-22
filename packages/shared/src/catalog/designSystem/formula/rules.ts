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
 * Button · LinkButton: the border depends on the variant (fill 0 · outline 2 — `BUTTON_BORDER_WIDTH`), so the
 * size block's `paddingX` is the padding inside the border (`px`, the fill's outer distance) and an outline Button
 * is its border wider — as in S2 (`pill` padding whatever the border) and as an authored padding is. A height is
 * fixed, so it takes the border in; a content-sized width adds it (user decision 2026-12-22 — one meaning of
 * padding, the rule's and a written one alike).
 */
import {
  S2_BORDER_WIDTH_TOKENS,
  S2_FONT_RATIO,
  S2_FONT_SIZE_BASE,
  TYPOGRAPHY_STEPS,
  s2FontSize,
  s2LineHeight,
  scaledLengthRef,
} from "@composition/rendering";
import { FIELD_DEFAULT_WIDTHS } from "../../rule/fieldWidth";
import { OTP_CELL } from "../../rule/otpInput";
import { derive, px, type Rule } from "../authoring";
import type { StoredComponentRule } from "../types";
import {
  tagChipSizeStyles,
  tagGlyphSizeStyles,
  tagListSizeStyles,
  TAG_CHIP_STEPS,
  type TagSize,
} from "../../rule/tagGroupDom";
import {
  FORMULA_SIZES,
  controlLadder,
  controlStep,
  type FormulaSize,
} from "./ladder";
import {
  TOGGLE_FONT,
  TOGGLE_SIZES,
  toggleHelpVariables,
} from "../../rule/toggleLayout";
import { TREE_ROW_KEY } from "../../rule/treeDom";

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

/**
 * Select · Cascader (its closed field is the Select rule's copy, variables renamed): the trigger is the Button origin the field only places (`delegation[".react-aria-Button"]`), so the
 * trigger's start and end padding are the delegation's variables — written from the ladder like the other
 * boxes — and its value ↔ chevron gap is the Button rule's (`py`; the default's `gap: var(--spacing-xs)` bridge
 * is dropped). The trigger has no border of its own (the field box is the group's), so the start is `px`; the
 * end is `py` (the chevron's box is one line high, `px + (py − px)`). The Canvas reads the same variables (`rulePartRules`), so the two consumers move together.
 */
const SELECT = (type: "Select" | "Cascader", prefix: "select" | "cascader") =>
  derive(type, (rule) => {
    const trigger = (
      rule.structure.composition.delegation as Array<{
        childSelector: string;
        variables?: Record<string, Record<string, string>>;
        bridges?: Record<string, string>;
      }>
    ).find((entry) => entry.childSelector === ".react-aria-Button");
    if (!trigger?.variables || !trigger.bridges)
      throw new Error(`${type}: the trigger delegation is missing`);
    for (const size of FORMULA_SIZES) {
      const variables = trigger.variables[size];
      if (!variables) continue;
      const step = ladder[size as FormulaSize];
      variables[`--${prefix}-btn-pad-start`] = scaledLengthRef(step.px);
      variables[`--${prefix}-btn-pad-end`] = scaledLengthRef(step.py);
      // the root's label ↔ field gap (the default's `centerPadding` — the height's slack / 2 = `py`)
      (rule.sizes[size] as Rule).gap = px(step.gap);
    }
    // the value ↔ chevron gap: not the field's — the trigger takes the Button rule's size gap (= `py` here)
    delete trigger.bridges.gap;
  });

/**
 * A side label beside a multi-line box (a TextArea, a TokenField) lines up with the box's first line, which
 * sits `py` from the box's top: the label's `margin-top` is `py`. The default's values are S2's, stated for
 * S2's heights (they stay with those heights unless a set writes them — both consumers read the variable).
 */
const writeSideLabelOffset = (rule: Rule) => {
  const sizes = (
    rule.structure as {
      composition: {
        containerVariants: { size: Record<string, { styles: Rule }> };
      };
    }
  ).composition.containerVariants.size;
  for (const size of FORMULA_SIZES) {
    const block = sizes[size];
    if (block)
      block.styles["--tf-side-label-offset"] = scaledLengthRef(
        ladder[size as FormulaSize].py,
      );
  }
};

/**
 * A toggle (Checkbox · Radio · Switch): its indicator is the row's icon — `1lh` (the set's `controlHeightSm`,
 * which the box · ring · track and their thumbs read) — and the indicator ↔ label gap is `py` (= 1/2 em, the
 * form S2 states its 10/14 em in; the help text's place follows it). A Switch's track is `H` wide by `1lh`
 * high; its thumb insets and a Radio's 4 dot stay S2's (the dot is `lh − 2·py` at every size already).
 */
const PY_GAP = [1, 2] as const;
const TOGGLE = (type: "Checkbox" | "Radio" | "Switch") =>
  derive(type, (rule) => {
    const prefix = { Checkbox: "cb", Radio: "radio", Switch: "sw" }[type];
    const delegation = rule.structure.composition.delegation as Array<{
      variables?: Record<string, Record<string, string>>;
    }>;
    const help = delegation.find(
      (entry) => entry.variables?.M?.[`--${prefix}-help-top`],
    );
    if (!help?.variables) throw new Error(`${type}: no help text variables`);
    for (const size of TOGGLE_SIZES) {
      (rule.sizes[size] as Rule).gap = { $length: { em: [...PY_GAP] } };
      Object.assign(
        help.variables[size]!,
        toggleHelpVariables(prefix, size, type === "Radio" ? "item" : "field", {
          gap: PY_GAP,
          groupItem: type === "Checkbox",
        }),
      );
    }
    if (type === "Switch") writeSwitchTrack(rule);
  });

/** The Switch track `H` wide: the Canvas reads `trackWidthEm`, the sheet the root selectors' width. */
const writeSwitchTrack = (rule: Rule) => {
  const root = (
    rule.structure as {
      composition: { rootSelectors: Record<string, { styles: Rule }> };
    }
  ).composition.rootSelectors;
  for (const size of TOGGLE_SIZES) {
    const { height, fontSize } = ladder[size];
    (rule.sizes[size] as { indicator: Rule }).indicator.trackWidthEm =
      height / fontSize;
    const width = `calc(var(--catalog-token-${TOGGLE_FONT[size]}) * ${height} / ${fontSize})`;
    const track = `&[data-size="${size}"] .react-aria-SwitchButton .indicator`;
    const selected = `&[data-size="${size}"][data-selected] .react-aria-SwitchButton .indicator::before`;
    const thumb = root[selected]!.styles;
    root[track]!.styles.width = width;
    thumb.translate = String(thumb.translate).replace(
      `calc(var(--catalog-token-${TOGGLE_FONT[size]}) * 26 / 14)`,
      width,
    );
  }
};
/** A toggle group: its label ↔ items gap is a field's (`py`); the items are already `H` apart (`2·py`). */
const TOGGLE_GROUP = (type: "CheckboxGroup" | "RadioGroup") =>
  derive(type, (rule) => {
    for (const size of TOGGLE_SIZES)
      (rule.sizes[size] as Rule).gap = px(ladder[size].py);
  });

/**
 * A button group: two sibling buttons stand the set's sibling gap apart, `py` of the buttons' font (ButtonGroup ·
 * ActionButtonGroup · ToggleButtonGroup — one rule). The compact density's 2 is a joined seam, outside the formula.
 */
const BUTTON_GROUP = (
  type: "ButtonGroup" | "ActionButtonGroup" | "ToggleButtonGroup",
) =>
  derive(type, (rule) => {
    for (const size of FORMULA_SIZES)
      (rule.sizes[size] as Rule).gap = px(ladder[size as FormulaSize].gap);
  });

/**
 * A list section's title starts where its items' labels start (`px` of the item's size step). Its height is the
 * control height (a token) and it centres its line in it, so the vertical length is already the set's.
 */
const HEADER = () =>
  derive("Header", (rule) => {
    for (const size of ["S", "M", "L", "XL"] as const)
      (rule.sizes[size] as Rule).paddingX = px(ladder[size].px);
  });

/**
 * The filter bar: its items stand the set's sibling gap apart (`py`); a chip is the bar's control height around
 * buttons one size below, so its own vertical padding is half the difference less its border (the inline padding 2
 * stays — the quiet buttons bring their own).
 */
const FILTER_SIZES = [
  ["S", "XS"],
  ["M", "S"],
  ["L", "M"],
] as const;
const FILTER_BAR = () =>
  derive("FilterBar", (rule) => {
    const sizeSelectors = (
      rule.structure as {
        composition: {
          sizeSelectors: Record<string, Record<string, Record<string, string>>>;
        };
      }
    ).composition.sizeSelectors;
    for (const [size] of FILTER_SIZES) {
      (rule.sizes[size] as Rule).gap = px(ladder[size].gap);
      // the chips inside their frame stand as far apart as the bar's other items
      sizeSelectors[size]!["> div"]!.gap = scaledLengthRef(ladder[size].gap);
    }
  });
const FILTER_CHIP = () =>
  derive("FilterChip", (rule) => {
    for (const [size, below] of FILTER_SIZES) {
      const block = rule.sizes[size] as Rule;
      block.paddingY = px(
        (ladder[size].height - ladder[below].height) / 2 - sizeBorder(block),
      );
    }
  });

/**
 * The window types. A Tooltip is a one-line control of its own text (`text-xs` at every size — the S step).
 * A Popover holds boxes (a list · a row of controls): `py` around them, the sibling distance. A Dialog is a
 * window around controls: the control height `H` on every side and `H / 2` between its parts (M: 32 · 16, the
 * S2 values), so its footer — the gap and as much again — stands `H` under the content.
 */
const TOOLTIP = () =>
  derive("Tooltip", (rule) => {
    for (const size of ["S", "M", "L"] as const) {
      const block = rule.sizes[size] as Rule;
      block.paddingX = px(ladder.S.px - sizeBorder(block));
      block.paddingY = "center";
    }
  });
const POPOVER = () =>
  derive("Popover", (rule) => {
    for (const size of ["S", "M", "L"] as const) {
      const block = rule.sizes[size] as Rule;
      block.paddingX = px(ladder[size].py);
      block.paddingY = px(ladder[size].py);
    }
  });
const DIALOG = () =>
  derive("Dialog", (rule) => {
    const sizeSelectors = (
      rule.structure as {
        composition: {
          sizeSelectors: Record<string, Record<string, Record<string, string>>>;
        };
      }
    ).composition.sizeSelectors;
    for (const size of FORMULA_SIZES) {
      const block = rule.sizes[size] as Rule;
      const { height } = ladder[size];
      block.paddingX = px(height);
      block.paddingY = px(height);
      block.gap = px(height / 2);
      sizeSelectors[size]!["> .react-aria-ButtonGroup"]!["margin-top"] =
        scaledLengthRef(height / 2);
    }
  });

/**
 * The status types. An InlineAlert is a box of parts: `H / 2` from its outer edge (the variant's 1px border inside
 * that distance — the size blocks state none) and `py` between its title and body; its 20px variant icon is S2's
 * own glyph, not the size's (the title keeps the same clearance). A StatusLight's dot stands `py` from its text.
 * A ProgressBar · Meter: the label ↔ bar and the side columns stand `py` apart, the label ↔ thumb distance of a
 * slider. The bar's thickness (4 · 6 · 8 · 10) and the dot (8 · 10 · 12 · 14) are graphics, not the formula's —
 * the slider track's precedent.
 */
const ALERT_BORDER = BORDERS.thin!;
const INLINE_ALERT = () =>
  derive("InlineAlert", (rule) => {
    for (const size of ["S", "M", "L"] as const) {
      const block = rule.sizes[size] as Rule;
      const { height, py } = ladder[size];
      block.paddingX = px(height / 2 - ALERT_BORDER);
      block.paddingY = px(height / 2 - ALERT_BORDER);
      block.gap = px(py);
    }
  });
const STATUS_LIGHT = () =>
  derive("StatusLight", (rule) => {
    for (const size of ["S", "M", "L", "XL"] as const) {
      const block = rule.sizes[size] as Rule;
      const dot = (block.indicator as Rule).dotSize as number;
      block.gap = px(ladder[size].gap);
      (block.indicator as Rule).dotSize = px(dot);
    }
  });
const BAR = (type: "ProgressBar" | "Meter") =>
  derive(type, (rule) => {
    for (const size of ["S", "M", "L", "XL"] as const) {
      const block = rule.sizes[size] as Rule;
      const { height, maxWidth } = block as {
        height: number;
        maxWidth: number;
      };
      block.height = px(height);
      block.maxWidth = px(maxWidth);
      block.gap = px(ladder[size].gap);
      block.columnGap = px(ladder[size].gap);
    }
  });

/**
 * A Toast is one control row around its close button (M): the close button's `py` from the box, the text `px`
 * from the start edge, the variant icon and the parts `py` — so its height is `H + 2·py`. The placed box's end
 * padding is the close button's room (`py + H + py`), its start with an icon `py + 1lh + py` — both written over
 * the control · icon tokens, so they grow with those on a touch device. The app's toast region reads the same
 * slots.
 */
const TOAST = () =>
  derive("Toast", (rule) => {
    const { py, px: textStart, height } = ladder.M;
    const block = rule.sizes.M as Rule;
    block.toastEdge = {
      block: px(py),
      start: px(textStart),
      iconStart: px(py),
      end: px(py),
      room: "control",
      iconGap: px(py),
      rowGap: px(py),
    };
    block.gap = px(py);
    block.minHeight = px(height + 2 * py);
    block.maxWidth = px(block.maxWidth as number);

    // the placed box
    const room = `{length.size.unit*${2 * py}/1+size.height.M*1/1}`;
    const iconStart = `{length.size.unit*${2 * py}/1+size.icon.M*1/1}`;
    const edge = scaledLengthRef(py);
    const start = scaledLengthRef(textStart);
    const shapes = rule as unknown as {
      containerStyles?: Record<string, string>;
      containerVariants: {
        variant: { neutral: { styles: Record<string, string> } };
      };
      structure: {
        containerStyles?: Record<string, string>;
        stateStyles: {
          padding: { variant: Record<string, string> };
          paddingLeft: { variant: { neutral: string } };
        };
        composition: {
          rootSelectors: Record<string, { styles: Record<string, string> }>;
        };
      };
    };
    for (const styles of [
      shapes.containerStyles,
      shapes.structure.containerStyles,
    ])
      if (styles)
        Object.assign(styles, {
          paddingTop: edge,
          paddingRight: room,
          paddingBottom: edge,
          paddingLeft: iconStart,
        });
    shapes.containerVariants.variant.neutral.styles["padding-left"] = start;
    const padding = shapes.structure.stateStyles.padding.variant;
    for (const variant of Object.keys(padding))
      padding[variant] = `${edge} ${room} ${edge} ${iconStart}`;
    shapes.structure.stateStyles.paddingLeft.variant.neutral = start;
    const selectors = shapes.structure.composition.rootSelectors;
    selectors["& > .toast-variant-icon"]!.styles.left = edge;
    selectors["& > .toast-close-button"]!.styles.right = edge;
  });

/**
 * The containers. A box of parts keeps `H / 2` from its outer edge and `py` between its parts (InlineAlert's
 * rule): a Card's section padding (`cardSpacing`; compact · spacious take the control heights 8 less and more, the
 * density step) with its Footer's actions `py` apart (its Content's title ↔ description stays the default's 8 at
 * every size — user decision 2026-12-13, kept here 2026-12-20), and a DropZone (the 2px edge inside the distance). A Form stacks blocks that already hold their own parts `py` apart, so its fields
 * stand `H / 2` from each other (the Dialog's distance between parts). A Sheet's content is a window: the Dialog
 * rule at its one size. An Accordion states no length — its rows are Disclosures.
 */
const CARD = () =>
  derive("Card", (rule) => {
    const sizeSelectors = (
      rule.structure as {
        composition: {
          sizeSelectors: Record<string, Record<string, Record<string, string>>>;
        };
      }
    ).composition.sizeSelectors;
    for (const size of FORMULA_SIZES) {
      const block = rule.sizes[size] as Rule;
      const { height, py } = ladder[size];
      block.cardSpacing = px(height / 2);
      block.densitySpacing = {
        compact: px((height - 8) / 2),
        spacious: px((height + 8) / 2),
      };
      sizeSelectors[size]!["> .react-aria-Footer"]!.gap = scaledLengthRef(py);
    }
    // the palette's M presets follow the ladder too (`density`), not the default's fixed section padding
    delete rule.presetSpacing;
  });
const DROP_ZONE = () =>
  derive("DropZone", (rule) => {
    for (const size of ["S", "M", "L"] as const) {
      const block = rule.sizes[size] as Rule;
      const { height, py } = ladder[size];
      block.paddingX = px(height / 2 - sizeBorder(block));
      block.paddingY = px(height / 2 - sizeBorder(block));
      block.gap = px(py);
    }
  });
const FORM = () =>
  derive("Form", (rule) => {
    for (const size of ["S", "M", "L", "XL"] as const)
      (rule.sizes[size] as Rule).gap = px(ladder[size].height / 2);
  });
const SHEET_CONTENT = () =>
  derive("SheetContent", (rule) => {
    const block = rule.sizes.M as Rule;
    const { height } = ladder.M;
    block.paddingX = px(height);
    block.paddingY = px(height);
    block.gap = px(height / 2);
    (
      rule.structure as {
        composition: {
          staticSelectors: Record<string, Record<string, string>>;
        };
      }
    ).composition.staticSelectors["> .react-aria-ButtonGroup"]!["margin-top"] =
      scaledLengthRef(height / 2);
  });

/**
 * The rest with a fixed length. An ActionBar is a box of parts (the alert's rule): `H / 2` to what it holds,
 * `py` between. A SelectBoxGroup's cards and a FileUpload's blocks each hold their own parts `py` apart, so
 * they stand `H / 2` from each other. A Step's and a Timeline item's marker stands `py` from the text (the
 * size's font is the ladder's step of the same name). Code and Kbd are boxes around their own text, one font
 * step above a control's of the same size name, so their side distance is the `py` of THEIR font (the border
 * inside it); their heights are the default's.
 */
const ACTION_BAR = () =>
  derive("ActionBar", (rule) => {
    const block = rule.sizes.M as Rule;
    const { height, py } = ladder.M;
    (
      rule.structure as {
        composition: {
          staticSelectors: Record<string, Record<string, string>>;
        };
      }
    ).composition.staticSelectors["> div:not(.react-aria-ActionButtonGroup)"]![
      "column-gap"
    ] = scaledLengthRef(py);
    block.paddingX = px(height / 2);
    block.paddingY = px(height / 2);
    block.gap = px(py);
  });
const BLOCK_STACK = (type: "SelectBoxGroup" | "FileUpload") =>
  derive(type, (rule) => {
    (rule.sizes.M as Rule).gap = px(ladder.M.height / 2);
  });
const MARKER_GAP = (type: "Step" | "TimelineItem") =>
  derive(type, (rule) => {
    for (const size of FORMULA_SIZES) {
      const block = rule.sizes[size] as Rule | undefined;
      if (!block) continue;
      const { py, height } = ladder[size as FormulaSize];
      block.iconGap = px(py);
      // the end room: a Step's text ↔ the next step (siblings), a Timeline item ↔ the next (blocks)
      block.spacing = px(type === "Step" ? py : height / 2);
      // the line's gap to the mark and its minimum keep the default's px on a desktop, as device lengths — a
      // touch device grows them with the text (the mark is a fixed graphic)
      block.trackGap = px(Number(block.trackGap));
      block.minTrack = px(Number(block.minTrack));
    }
    if (type === "TimelineItem") {
      // the title · date · description stack keeps the default's 2 — as a device length
      const gap = scaledLengthRef(
        Number.parseFloat((rule.containerStyles as Rule).gap),
      );
      (rule.containerStyles as Rule).gap = gap;
      (rule.structure as { containerStyles: Rule }).containerStyles.gap = gap;
    }
  });
const OWN_TEXT_BOX = (type: "Code" | "Kbd") =>
  derive(type, (rule) => {
    for (const size of ["XS", "S", "M", "L"] as const) {
      const block = rule.sizes[size] as Rule;
      const font = /^\{typography\.([a-z0-9-]+)\}$/.exec(
        String(block.fontSize),
      )?.[1] as keyof typeof TYPOGRAPHY_STEPS | undefined;
      if (!font) throw new Error(`${type}: no font step at ${size}`);
      const fontSize = s2FontSize(
        TYPOGRAPHY_STEPS[font],
        S2_FONT_SIZE_BASE,
        S2_FONT_RATIO,
      );
      const { py } = controlStep(fontSize, s2LineHeight(fontSize));
      block.paddingX = px(py - sizeBorder(block));
    }
  });

/**
 * A calendar is one size (M — RAC · S2 take none). A day cell is a one-line control: its side is `H`, and the
 * header's nav Buttons and weekday row take the same (`iconSize` is the grid's slot — the cell is `iconSize + 4`).
 * The header row stands `py` over the grid, the sibling distance. The gap between two months is the origin's
 * (`ORIGIN_SPACING`).
 */
const CALENDAR = (type: "Calendar" | "RangeCalendar") =>
  derive(type, (rule) => {
    (rule.sizes.M as Rule).gap = px(ladder.M.py);
  });
const CALENDAR_GRID = () =>
  derive("CalendarGrid", (rule) => {
    (rule.sizes.M as Rule).iconSize = px(ladder.M.height - 4);
  });

/**
 * A slider: its track box is a control (`H`), its thumb the box's filled icon (`1lh` — `py` to the track box's
 * top and bottom), the 4 bar a line outside the formula. A thumb at either end hangs half its width past the
 * track, so the gap between the track and what stands beside it (a side label · the value · the number field)
 * is `H / 2` = that half + `py`: the label ↔ thumb distance is `py`.
 */
const SLIDER_SIZES = ["S", "M", "L", "XL"] as const;
const SLIDER = (type: "Slider" | "RangeSlider") =>
  derive(type, (rule) => {
    for (const size of SLIDER_SIZES) {
      const block = rule.sizes[size] as Rule;
      const step = ladder[size];
      block.height = px(4);
      block.columnGap = px(step.height / 2);
      const indicator = block.indicator as Rule;
      indicator.trackHeight = px(4);
      indicator.thumbSize = px(step.icon);
    }
  });
const SLIDER_TRACK = () =>
  derive("SliderTrack", (rule) => {
    for (const size of SLIDER_SIZES) {
      const block = rule.sizes[size] as Rule;
      block.height = px(ladder[size].height);
      block.thumbSize = px(ladder[size].icon);
    }
  });
const SLIDER_THUMB = () =>
  derive("SliderThumb", (rule) => {
    for (const size of SLIDER_SIZES)
      (rule.sizes[size] as Rule).height = px(ladder[size].icon);
  });
const SLIDER_FIELD_INPUT = () =>
  derive("SliderFieldInput", (rule) => {
    for (const size of SLIDER_SIZES)
      (rule.sizes[size] as Rule).gap = px(ladder[size].height / 2);
  });

/**
 * The navigation rows. A SideNav row is a tree row: `H` high, `px` to its content at the start, the icon ↔ label
 * gap `py`; its end is the chevron button's (a square of the row's height, so the glyph sits `py` from the edge
 * with no row padding after it). The level indent 16 and the current marker stay S2's. The row's box is stated
 * twice — the DOM's root selectors and the Canvas's content frame — so both are written here.
 */
const SIDE_NAV_ROW = () => {
  const step = ladder.M;
  return {
    SideNavItem: derive("SideNavItem", (rule) => {
      (rule.sizes.M as Rule).minHeight = px(step.height);
      const root = (
        rule.structure as {
          composition: { rootSelectors: Record<string, { styles: Rule }> };
        }
      ).composition.rootSelectors;
      const row = root["&"]!.styles;
      row["padding-inline-start"] = String(row["padding-inline-start"]).replace(
        scaledLengthRef(12),
        scaledLengthRef(step.px),
      );
      row["padding-inline-end"] = "0px";
      row["min-height"] = scaledLengthRef(step.height);
      root["& > [role=gridcell] > .react-aria-Icon"]!.styles[
        "margin-inline-end"
      ] = scaledLengthRef(step.gap);
    }),
    SideNavItemContent: derive("SideNavItemContent", (rule) => {
      const box = (rule.structure as { containerStyles: Rule }).containerStyles;
      box.minHeight = scaledLengthRef(step.height);
      box.paddingLeft = scaledLengthRef(step.px);
      box.paddingRight = "0px";
    }),
    SideNavItemLink: derive("SideNavItemLink", (rule) => {
      (
        rule.structure as {
          composition: { staticSelectors: Record<string, Rule> };
        }
      ).composition.staticSelectors["> .react-aria-Icon"]![
        "margin-inline-end"
      ] = scaledLengthRef(step.gap);
    }),
  };
};
/** A Nav's links are bare text: the gap between two of them is the set's sibling gap, `py` of the link's font. */
const NAV = () =>
  derive("Nav", (rule) => {
    for (const size of ["S", "M", "L"] as const)
      (rule.sizes[size] as Rule).gap = px(ladder[size].gap);
  });
/**
 * A Disclosure's title row, from its trigger's font (one step over a control's): regular = `H`, compact and
 * spacious 8 less and more (S2's density step). The horizontal lengths are the font's alone, so they do not move
 * with the density: the chevron side (its start and the chevron ↔ title gap) `py`, the end `px`.
 */
const DISCLOSURE_FONT = {
  S: "text-sm",
  M: "text-base",
  L: "text-lg",
  XL: "text-xl",
} as const;
const DISCLOSURE_DENSITY = { "-compact": -8, "": 0, "-spacious": 8 } as const;
const DISCLOSURE = () =>
  derive("Disclosure", (rule) => {
    const variants = (
      rule.structure as {
        composition: {
          containerVariants: { size: Record<string, { styles: Rule }> };
        };
      }
    ).composition.containerVariants.size;
    for (const [size, font] of Object.entries(DISCLOSURE_FONT)) {
      const fontSize = s2FontSize(
        TYPOGRAPHY_STEPS[font],
        S2_FONT_SIZE_BASE,
        S2_FONT_RATIO,
      );
      const step = controlStep(fontSize, s2LineHeight(fontSize));
      const styles = variants[size]!.styles;
      for (const [suffix, offset] of Object.entries(DISCLOSURE_DENSITY)) {
        const height = step.height + offset;
        styles[`--disclosure-trigger-h${suffix}`] = scaledLengthRef(height);
        styles[`--disclosure-trigger-py${suffix}`] =
          `{length.size.unit*${height}/2+typography.${font}--line-height*-1/2}`;
        styles[`--disclosure-trigger-px${suffix}`] = scaledLengthRef(step.px);
        styles[`--disclosure-trigger-inset${suffix}`] = scaledLengthRef(
          step.py,
        );
      }
    }
  });

/**
 * The field box's end: a field that has a control after its Input (a stepper · a button · a clear button) boxes
 * `end = py − border` (the control's box sits `py` from the box's outer edge, the border being the field box's
 * thick 2) and the row gap between Input and control is `py` — the one rule for NumberField · ComboBox ·
 * DatePicker · DateRangePicker · SearchField · a TextField's password button. (The default set's values are S2's
 * per field and per size — `boxEnd` · `boxGap` of each rule.)
 */
const FIELD_BORDER = BORDERS.thick ?? 2;
const END_CONTROL = (type: string, endControl = true) =>
  derive(type, (rule) => {
    if (type === "TextField") writeSideLabelOffset(rule);
    for (const size of FORMULA_SIZES) {
      const block = rule.sizes[size] as Rule | undefined;
      if (!block) continue;
      const step = ladder[size as FormulaSize];
      // (the field's default width is the default set's — a layout width, not a step of the ladder)
      if ("boxWidth" in block)
        block.boxWidth = px(FIELD_DEFAULT_WIDTHS[size as FormulaSize]);
      if (endControl) {
        block.boxEnd = px(step.py - FIELD_BORDER);
        block.boxGap = px(step.gap);
      }
      // the root's label ↔ field gap (the default's `centerPadding` — the height's slack / 2 = `py`)
      if ("gap" in block) block.gap = px(step.gap);
      // the multi-line box's top · bottom = the one-line Input's centring, over the device tokens
      if (type === "TextArea") block.boxPaddingY = "center";
    }
  });

/**
 * SegmentedControl: an item is a Button box (S2 `SegmentedControlItem` = an ActionButton without a border), so it takes
 * the Button's ladder at the one size the control has (M): the height `H`, `paddingX = px`, `gap = py` (the
 * default's `scaled(32)` · `scaled(12)` are S2's constants).
 */
const SEGMENTED_ITEM = () =>
  derive("SegmentedControlItem", (rule) => {
    for (const size of FORMULA_SIZES) {
      const block = rule.sizes[size] as Rule | undefined;
      if (!block) continue;
      const step = ladder[size as FormulaSize];
      block.height = px(step.height);
      block.paddingX = px(step.px);
      block.gap = px(step.gap);
    }
  });

/**
 * Tab: a Tabs' text is one step (`text-sm`, S2 has no tab size), so the whole tab reads the ladder's M step: the
 * item's height is `H` in the compact density and `H + 2·py` in the regular one (`py` more above and below the
 * line — the same vertical min-height in a vertical list), the icon ↔ label gap is `py`, and a tab whose label is
 * hidden (icon only) keeps `py` on each side (`(H − icon) / 2`). The density · orientation · label-behavior blocks
 * state their lengths as the default rule does there — a length ref (`scaledLengthRef`), not a size block's `$length`.
 */
const TAB = () =>
  derive("Tab", (rule) => {
    const step = ladder.M;
    const compact = scaledLengthRef(step.height);
    const regular = scaledLengthRef(step.height + 2 * step.py);
    for (const size of ["S", "M", "L"]) {
      const block = rule.sizes[size] as Rule | undefined;
      if (block) block.gap = px(step.gap);
    }
    const variants = (
      rule.structure as { composition: { containerVariants: Rule } }
    ).composition.containerVariants as unknown as {
      density: Record<"compact" | "regular", { styles: Rule }>;
      orientation: {
        vertical: { styles: Rule; nested: Array<{ styles: Rule }> };
      };
      "label-behavior": { hide: { styles: Rule } };
    };
    variants.density.compact.styles.height = compact;
    variants.density.regular.styles.height = regular;
    variants.orientation.vertical.styles["min-height"] = regular;
    variants.orientation.vertical.nested[0]!.styles["min-height"] = compact;
    variants["label-behavior"].hide.styles["padding-inline"] = scaledLengthRef(
      step.py,
    );
  });

/**
 * OtpInput: the cells' text is fixed at 16 (`OTP_CELL.fontSize` — S2 has no size of its own for it), so the ladder
 * step whose font is 16 (L) gives the row: a cell is a square `H` high (`lh + 2·py`, 20 + 16 = 36), `py` between
 * cells. The control's height and the cells' gap are the rule's `staticSelectors` (the sheet and the Canvas read the
 * same entries — `runtime/otpCell.ts`); the cell's own font, border and radius stay the default's.
 */
const OTP_INPUT = () =>
  derive("OtpInput", (rule) => {
    const step = FORMULA_SIZES.map((size) => ladder[size]).find(
      (candidate) => candidate.fontSize === OTP_CELL.fontSize,
    );
    if (!step)
      throw new Error(`OtpInput: no ladder step has font ${OTP_CELL.fontSize}`);
    const selectors = (
      rule.structure as {
        composition: {
          staticSelectors: Record<string, Record<string, string>>;
        };
      }
    ).composition.staticSelectors;
    selectors["& [data-otp-control]"]!.height = scaledLengthRef(step.height);
    selectors["& [data-otp-cells]"]!.gap = scaledLengthRef(step.gap);
  });

/**
 * Token (a chip inside a TokenField's box): the chip is the field's end-control height — one line, `1lh`
 * (`fieldButtonSize`), border included — so it keeps `py` from the field box's outer edge like the buttons after
 * the input. Its text line is two borders shorter (`lh − 2·border`) to centre the glyph in the border box, and
 * its side padding is the control box's `px − border`. A `display: inline` chip has no height, so the set states
 * `inline-block` (the default rule's value stays).
 */
const TOKEN = () =>
  derive("Token", (rule) => {
    for (const size of FORMULA_SIZES) {
      const block = rule.sizes[size] as Rule | undefined;
      if (!block) continue;
      const step = ladder[size as FormulaSize];
      const border = sizeBorder(block);
      block.height = px(step.icon);
      block.paddingX = px(step.px - border);
      // (a length as the height is, so the word stays centred when a touch device grows the chip)
      block.lineHeight = px(step.lineHeight - 2 * border);
    }
    (
      rule.structure as { containerStyles: Record<string, string> }
    ).containerStyles.display = "inline-block";
  });

/**
 * A menu item (MenuItem · a Cascader row, which is the MenuItem rule's copy): S2 `menuitem` is a control box with no
 * border, so it takes the ladder as the Button does — the height token `H` as its minimum with the line centred
 * (`paddingY "center"`), `paddingX = px`, and the gap between a leading selection mark · icon and the label is `py`.
 */
const MENU_ITEM = (type: "MenuItem" | "CascaderItem") =>
  derive(type, (rule) => {
    writeControl(rule, {});
    const sizeSelectors = (
      rule.structure as {
        composition: {
          sizeSelectors: Record<string, Record<string, Record<string, string>>>;
        };
      }
    ).composition.sizeSelectors;
    for (const size of FORMULA_SIZES) {
      const selectors = sizeSelectors[size];
      if (!selectors) continue;
      const gap = scaledLengthRef(ladder[size as FormulaSize].gap);
      for (const selector of [
        '.react-aria-Icon[slot="selection"]',
        '.react-aria-Checkbox[slot="selection"]',
        '.react-aria-Icon[slot="icon"]',
      ])
        selectors[selector]!["margin-right"] = gap;
    }
  });

/**
 * A list option (ListBoxItem — a Select · ComboBox list's rows): S2 `listboxItem` is a menu item's control box, so the
 * ladder reads the same: `paddingX = px`, the line centred in the height token `H`, and the selection mark · icon
 * are one line (`1lh`) with `py` between them and the label. (The label ↔ description row gap stays S2's.)
 */
const LIST_BOX_ITEM = () =>
  derive("ListBoxItem", (rule) => {
    writeControl(rule, {});
    const sizeSelectors = (
      rule.structure as {
        composition: {
          sizeSelectors: Record<string, Record<string, Record<string, string>>>;
        };
      }
    ).composition.sizeSelectors;
    for (const size of FORMULA_SIZES) {
      const block = rule.sizes[size] as Rule | undefined;
      const selectors = sizeSelectors[size];
      if (!block || !selectors) continue;
      const step = ladder[size as FormulaSize];
      block.iconSize = px(step.icon);
      const mark = selectors['.react-aria-Icon[slot="selection"]']!;
      mark.width = scaledLengthRef(step.icon);
      mark.height = scaledLengthRef(step.icon);
      mark["font-size"] = scaledLengthRef(step.icon);
      selectors['.react-aria-Icon[slot="icon"]']!["margin-inline-end"] =
        scaledLengthRef(step.gap);
    }
  });

/**
 * A list row (GridListItem — S2 ListView `listitem`, a two-line row: label over description, a leading visual): its
 * size block has the one M size (the row's font is `text-sm`, the ladder's M step). The row is a control box with no
 * side border, so `paddingX = px`, `paddingY = py`, and its minimum height is the ladder's `H` (the S2 40 is not a
 * ladder height); the leading visual (Image · Icon · the selection checkbox) sits `py` before the texts. The 1px
 * line under the row is a separator, outside the formula (a one-line row is `H + 1`). The 32px image stays S2's.
 */
const GRID_LIST_ITEM = () =>
  derive("GridListItem", (rule) => {
    const block = rule.sizes.M as Rule | undefined;
    const sizeSelectors = (
      rule.structure as {
        composition: {
          sizeSelectors: Record<string, Record<string, Record<string, string>>>;
        };
      }
    ).composition.sizeSelectors;
    const selectors = sizeSelectors.M;
    if (!block || !selectors) throw new Error("GridListItem: no M size");
    const step = ladder.M;
    block.paddingX = px(step.px);
    block.paddingY = px(step.py);
    block.minHeight = px(step.height);
    for (const selector of Object.keys(selectors))
      selectors[selector]!["margin-right"] = scaledLengthRef(step.gap);
  });

/**
 * A table (ADR-256 Phase 5i): its header cell and its cell are control boxes with no side border, so
 * `paddingX = px` and `paddingY = py`. A row is `H` in the regular density (as the other collection rows) and
 * 8 less · more in compact · spacious (the density step, as a Disclosure's). The selection column stays 40
 * (`2·px + icon`). Heights are S2 sizing lengths (× 1.25 on touch, as the default's).
 */
const TABLE_DENSITY = { compact: -8, regular: 0, spacious: 8 } as const;
/** A box's four paddings — the rule's `containerStyles` states what its size block does. */
const writeBoxPadding = (rule: StoredComponentRule, y: number) => {
  const styles = rule.containerStyles as unknown as Rule;
  styles.paddingTop = scaledLengthRef(y);
  styles.paddingBottom = scaledLengthRef(y);
  styles.paddingLeft = scaledLengthRef(ladder.M.px);
  styles.paddingRight = scaledLengthRef(ladder.M.px);
};
const TABLE_COLUMN = () =>
  derive("Column", (rule) => {
    const block = rule.sizes.M as Rule;
    block.paddingX = px(ladder.M.px);
    block.paddingY = px(ladder.M.py);
    block.minHeight = px(ladder.M.height);
    writeBoxPadding(rule, ladder.M.py);
  });
const TABLE_CELL = () =>
  derive("Cell", (rule) => {
    const block = rule.sizes.M as Rule;
    block.paddingX = px(ladder.M.px);
    block.paddingY = px(ladder.M.py);
    const densities = rule.densities as unknown as Record<string, Rule>;
    for (const [density, offset] of Object.entries(TABLE_DENSITY)) {
      const height = ladder.M.height + offset;
      densities[density]!.paddingY = px((height - ladder.M.lineHeight) / 2);
      densities[density]!.minHeight = px(height);
    }
    writeBoxPadding(rule, ladder.M.py);
  });

/**
 * A tree row (TreeItem — S2 TreeView `treeRow`, one line: the chevron column · the selection checkbox · the label): a
 * control box with no border, so its padding is `(py, px)`, its minimum height the ladder's `H` (the S2 40 is not a
 * ladder height) and its gap `py`. The row's box is the Tree rule's `partStateStyles` row leaves (the Canvas row
 * reads the same leaves), and a row has one size — the ladder's M step. The chevron column's 40 and the level indent
 * 16 stay S2's (the chevron is an owner-composed part with its own box).
 */
const TREE = () =>
  derive("Tree", (rule) => {
    const row = (
      rule.partStateStyles as Record<
        string,
        Record<string, { default?: string }>
      >
    )[TREE_ROW_KEY];
    if (!row) throw new Error("Tree: no row leaves");
    const step = ladder.M;
    row.padding = {
      default: `${scaledLengthRef(step.py)} ${scaledLengthRef(step.px)}`,
    };
    row.gap = { default: scaledLengthRef(step.gap) };
    row.minHeight = { default: scaledLengthRef(step.height) };
    // (the tree box's own size blocks state S2's 40 as a relative length — a set restates it as the desktop number)
    for (const size of ["S", "M", "L"])
      (rule.sizes[size] as Rule).height = px(40);
  });

/**
 * Breadcrumbs: the separator chevron is the crumb's icon, so both distances beside it are `py` — label ↔ chevron
 * (the Breadcrumb rule's `gap`; the DOM's slot is the Breadcrumbs `sizeSelectors`) and chevron ↔ next label (the
 * trail's `gap`), and the trail's start margin with it (S2 gives the two the same length). The row's height is the
 * size block's `{size.height.<S>}`, the set's `H` already. The chevron stays S2's 10: it is a UI glyph drawn to
 * its box's edges, not an icon with its own inset that `1lh` would size.
 */
const CRUMB_SIZES = ["S", "M", "L"] as const;
const BREADCRUMB = () =>
  derive("Breadcrumb", (rule) => {
    for (const size of CRUMB_SIZES) {
      const block = rule.sizes[size] as Rule;
      block.gap = px(ladder[size].gap);
      block.iconSize = px(10);
    }
  });
const BREADCRUMBS = () =>
  derive("Breadcrumbs", (rule) => {
    const composition = (
      rule.structure as {
        composition: {
          containerVariants: { size: Record<string, { styles: Rule }> };
          sizeSelectors: Record<string, Record<string, Rule>>;
        };
      }
    ).composition;
    for (const size of CRUMB_SIZES) {
      const step = ladder[size];
      (rule.sizes[size] as Rule).gap = px(step.gap);
      composition.containerVariants.size[size]!.styles["margin-inline-start"] =
        scaledLengthRef(step.py);
      composition.sizeSelectors[size]!["> .react-aria-Breadcrumb"]!.gap =
        scaledLengthRef(step.gap);
    }
  });

/**
 * The Tag family: a chip is a control box with a 1px edge, so its padding is `(py, px) − 1` (the Tag rule, which
 * the Canvas and the catalog node's inline style read), the same numbers as the DOM's chip blocks (the TagGroup
 * rule's `partStateStyles` — the visible chip, the maxRows mirror, the "show all" button) — one ladder, written
 * into both (the leading icon · avatar are `1lh`; the remove button a one-line round box around an X two paddings
 * smaller). A chip with a remove button ends `py − 1` before its edge (the 18px button box sits `py` from the
 * top, bottom and end edges); the gap between chips is `py` (the TagList rule · the list wrapper's block).
 */
const TAG_BORDER = BORDERS.thin ?? 1;
/** The remove button's X sits in a 2px padding inside the button box (the sheet's `.tag-remove-btn`). */
const TAG_REMOVE_PADDING = 2;
const TAG = () =>
  derive("Tag", (rule) => {
    writeControl(rule, {});
    // what the Canvas draws on a data-driven chip, as the sheet states them (`tagGlyphSizeStyles`): the remove X is the
    // button box (one line) less its padding; a leading icon and avatar are one line, `gap` from the label
    for (const size of FORMULA_SIZES) {
      const block = rule.sizes[size] as Rule | undefined;
      if (!block) continue;
      const step = ladder[size as FormulaSize];
      block.iconSize = px(step.icon - 2 * TAG_REMOVE_PADDING);
      block.leadingIconSize = px(step.icon);
      block.leadingAvatarSize = px(step.icon);
      block.leadingGap = px(step.gap);
    }
  });
const TAG_GROUP = () =>
  derive("TagGroup", (rule) => {
    const parts = rule.partStateStyles as Record<
      string,
      Record<string, string>
    >;
    for (const size of FORMULA_SIZES) {
      const step = ladder[size as FormulaSize];
      const block = {
        ...TAG_CHIP_STEPS[size as TagSize],
        padding: `${scaledLengthRef(step.py - TAG_BORDER)} ${scaledLengthRef(step.px - TAG_BORDER)}`,
        removingEnd: scaledLengthRef(step.py - TAG_BORDER),
      };
      for (const [selector, styles] of Object.entries({
        ...tagChipSizeStyles(size as TagSize, block),
        // the slot glyphs: a leading icon and avatar are one line (`1lh`, like every icon of the set); the remove
        // button is a one-line round box (`py` from the chip's top, bottom and end edge) around an X that is
        // that box less its padding
        ...tagGlyphSizeStyles(size as TagSize, {
          icon: scaledLengthRef(step.icon),
          avatar: scaledLengthRef(step.icon),
          removeBox: scaledLengthRef(step.icon),
          removeRadius: scaledLengthRef(step.icon / 2),
          removeGlyph: scaledLengthRef(step.icon - 2 * TAG_REMOVE_PADDING),
          leadingGap: scaledLengthRef(step.gap),
        }),
        ...tagListSizeStyles(size as TagSize, {
          minHeight: scaledLengthRef(step.height),
          gap: scaledLengthRef(step.gap),
        }),
      })) {
        const target = parts[selector];
        if (!target) throw new Error(`TagGroup: no block ${selector}`);
        Object.assign(target, styles);
      }
    }
  });
const TAG_LIST = () =>
  derive("TagList", (rule) => {
    for (const size of FORMULA_SIZES) {
      const block = rule.sizes[size] as Rule | undefined;
      if (block) block.gap = px(ladder[size as FormulaSize].gap);
    }
  });

const RULES: Readonly<Record<string, StoredComponentRule>> = {
  Input: FIELD_BOX("Input"),
  DateInput: FIELD_BOX("DateInput"),
  Button: BUTTON("Button"),
  LinkButton: BUTTON("LinkButton"),
  ActionButton: ACTION("ActionButton"),
  ToggleButton: ACTION("ToggleButton"),
  ButtonGroup: BUTTON_GROUP("ButtonGroup"),
  ActionButtonGroup: BUTTON_GROUP("ActionButtonGroup"),
  ToggleButtonGroup: BUTTON_GROUP("ToggleButtonGroup"),
  SegmentedControlItem: SEGMENTED_ITEM(),
  Tab: TAB(),
  OtpInput: OTP_INPUT(),
  Token: TOKEN(),
  ListBoxItem: LIST_BOX_ITEM(),
  GridListItem: GRID_LIST_ITEM(),
  Tree: TREE(),
  ...SIDE_NAV_ROW(),
  Nav: NAV(),
  Header: HEADER(),
  InlineAlert: INLINE_ALERT(),
  StatusLight: STATUS_LIGHT(),
  ProgressBar: BAR("ProgressBar"),
  Meter: BAR("Meter"),
  Toast: TOAST(),
  FilterBar: FILTER_BAR(),
  FilterChip: FILTER_CHIP(),
  Tooltip: TOOLTIP(),
  Popover: POPOVER(),
  Dialog: DIALOG(),
  Card: CARD(),
  DropZone: DROP_ZONE(),
  Form: FORM(),
  SheetContent: SHEET_CONTENT(),
  ActionBar: ACTION_BAR(),
  SelectBoxGroup: BLOCK_STACK("SelectBoxGroup"),
  FileUpload: BLOCK_STACK("FileUpload"),
  Step: MARKER_GAP("Step"),
  TimelineItem: MARKER_GAP("TimelineItem"),
  Code: OWN_TEXT_BOX("Code"),
  Kbd: OWN_TEXT_BOX("Kbd"),
  Disclosure: DISCLOSURE(),
  Calendar: CALENDAR("Calendar"),
  RangeCalendar: CALENDAR("RangeCalendar"),
  CalendarGrid: CALENDAR_GRID(),
  Column: TABLE_COLUMN(),
  Cell: TABLE_CELL(),
  Slider: SLIDER("Slider"),
  RangeSlider: SLIDER("RangeSlider"),
  SliderTrack: SLIDER_TRACK(),
  SliderThumb: SLIDER_THUMB(),
  SliderFieldInput: SLIDER_FIELD_INPUT(),
  Checkbox: TOGGLE("Checkbox"),
  Radio: TOGGLE("Radio"),
  Switch: TOGGLE("Switch"),
  CheckboxGroup: TOGGLE_GROUP("CheckboxGroup"),
  RadioGroup: TOGGLE_GROUP("RadioGroup"),
  Breadcrumbs: BREADCRUMBS(),
  Breadcrumb: BREADCRUMB(),
  MenuItem: MENU_ITEM("MenuItem"),
  CascaderItem: MENU_ITEM("CascaderItem"),
  Select: SELECT("Select", "select"),
  Cascader: SELECT("Cascader", "cascader"),
  Tag: TAG(),
  TagGroup: TAG_GROUP(),
  TagList: TAG_LIST(),
  NumberField: END_CONTROL("NumberField"),
  ComboBox: END_CONTROL("ComboBox"),
  DatePicker: END_CONTROL("DatePicker"),
  DateRangePicker: END_CONTROL("DateRangePicker"),
  SearchField: END_CONTROL("SearchField"),
  TextField: END_CONTROL("TextField"),
  // (TextField · TextArea share a DOM root class — a set replaces them together, V9; a TextArea has no end control)
  TextArea: END_CONTROL("TextArea", false),
  TokenField: derive("TokenField", (rule) => {
    writeSideLabelOffset(rule);
    // (the label ↔ field gap — the default's `centerPadding` already reads `py` from the set's height)
    for (const size of FORMULA_SIZES) {
      const block = rule.sizes[size] as Rule | undefined;
      if (!block) continue;
      block.gap = px(ladder[size as FormulaSize].gap);
      // (as a TextArea's box)
      block.boxPaddingY = "center";
    }
  }),
  Badge: derive("Badge", (rule) => writeControl(rule, { gap: true })),
};

/**
 * The spacing of the library origins (`originSpacing` — what a template node would otherwise state): a popup
 * or a dialog's parts stand `H / 2` from its edge and from each other (the containers' rule), the siblings
 * inside one `py`. The one size these templates have is M.
 */
const HALF = scaledLengthRef(ladder.M.height / 2);
const PY = scaledLengthRef(ladder.M.py);
const sides = (block: string, inline: string = block) => ({
  paddingTop: block,
  paddingRight: inline,
  paddingBottom: block,
  paddingLeft: inline,
});
const ORIGIN_SPACING: Readonly<
  Record<string, Readonly<Record<string, Readonly<Record<string, string>>>>>
> = {
  DatePicker: {
    "component-datepicker__dialog": sides(HALF),
    "component-datepicker__time": { gap: HALF },
  },
  DateRangePicker: {
    "component-daterangepicker__dialog": sides(HALF),
    "component-daterangepicker__time": { gap: HALF, marginTop: HALF },
  },
  // (each month's heading group stands over its grid — the header row's gap is the months')
  Calendar: {
    "component-calendar__months": { gap: HALF },
    "component-calendar__header": { gap: HALF },
  },
  RangeCalendar: {
    "component-rangecalendar__months": { gap: HALF },
    "component-rangecalendar__header": { gap: HALF },
  },
  FilterBar: {
    "component-filterbar__builderdialog__dialog": {
      paddingX: HALF,
      paddingY: HALF,
    },
    "component-filterbar__builderdialog__body": { gap: PY },
  },
  FilterChip: { "component-filterchip__field": { paddingLeft: PY } },
  Dialog: {
    "column-filter__dialog": { paddingX: HALF, paddingY: HALF },
    "component-dialog__actions-region": { columnGap: PY },
    "component-customdialog__body": { rowGap: PY },
    "component-fullscreendialog__dialog": { gap: HALF },
    "component-fullscreendialog__header": { columnGap: HALF, rowGap: PY },
  },
  Form: {
    "column-filter__form": { gap: HALF },
    "column-filter__range-fields": { gap: PY },
  },
  Popover: {
    "component-popover__content-region": { rowGap: PY },
    "component-previewtrigger__content-region": { rowGap: PY },
    "component-appheader--navigation__info__content": { rowGap: PY },
    "component-appheader--navigation__notifications__content": { rowGap: PY },
    "component-appheader--search__info__content": { rowGap: PY },
    "component-appheader--search__notifications__content": { rowGap: PY },
    "component-table__cell-editor__body": {
      paddingX: PY,
      paddingY: PY,
      gap: HALF,
    },
    "component-gantt__cell-editor__body": {
      paddingX: PY,
      paddingY: PY,
      gap: HALF,
    },
    "component-contextualhelp__body": sides(HALF),
  },
  Toast: { "component-toast__body": { columnGap: HALF, rowGap: PY } },
  Card: { "component-assetcard__content": { columnGap: PY } },
  SheetContent: {
    "component-appheader--navigation__phone-menu__content": sides(HALF, PY),
    "component-appheader--search__phone-menu__content": sides(HALF, PY),
  },
  Nav: {
    "component-navigation-menu": { columnGap: PY },
    "component-navigation-menu__disclosure__panel": {
      columnGap: PY,
      rowGap: PY,
    },
    "component-navigation-menu__resources__panel": {
      columnGap: PY,
      rowGap: PY,
    },
  },
  SegmentedControlItem: {
    "component-segmentedcontrolitem__content": { gap: PY },
  },
  Cascader: { "component-cascader__head": { columnGap: PY } },
  ListBoxItem: {
    "gantt-nav__create__modal__choice": { paddingY: PY },
    "gantt-task-editor__choice": { paddingY: PY },
  },
};

export const FORMULA_RULES: Readonly<Record<string, StoredComponentRule>> = {
  ...RULES,
  ...Object.fromEntries(
    Object.entries(ORIGIN_SPACING).map(([type, originSpacing]) => [
      type,
      { ...RULES[type]!, originSpacing },
    ]),
  ),
};
