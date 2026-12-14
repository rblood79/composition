/**
 * ADR-345 Phase 3 — the shadcn/ui (Vega) set's component rules, as stored-form patches of the default
 * set's rules (the same objects a project-stored set would carry: JSON, `$length` for a relative length).
 *
 * A replaced rule is a copy of the default rule with the size blocks · state values Vega changes written
 * over it — paint (the colour roles) stays the default's (user decision 6). A copy freezes the default
 * rule's relative lengths (`ofHeight` · `em` getters) into px, so `derive` refuses a copy that still has
 * one outside the slots a patch rewrote (`unpatchedLengthForms`).
 *
 * shadcn → S2 vocabulary (D2 does not change): `size` default · xs · sm · lg → M · XS · S · L (XL has no
 * source: one step above lg); `variant` default · outline · secondary · ghost · destructive · link →
 * the S2 `variant` × `fillStyle` the paint trees already carry (paint is not the set's).
 */
import { derive, px, unpatchedLengthForms, type Rule } from "../authoring";
import type { StoredComponentRule } from "../types";

export { unpatchedLengthForms };

type Step = "XS" | "S" | "M" | "L" | "XL";
const STEPS: readonly Step[] = ["XS", "S", "M", "L", "XL"];

// -- Button (`button` · `toggle` · the action button has no source: it takes the button's) -------

interface ControlSize {
  /** `text-xs` · `text-sm` · `text-base` — the size's font step. */
  readonly font: "xs" | "sm" | "base";
  readonly paddingX: number;
  readonly gap: number;
}
/** Vega `size` blocks: xs `h-6 gap-1 px-2 text-xs` · sm `h-8 gap-1 px-2.5` · default `h-9 gap-1.5 px-2.5` · lg `h-10 gap-1.5 px-2.5`. */
export const SHADCN_BUTTON_SIZES: Readonly<Record<Step, ControlSize>> = {
  XS: { font: "xs", paddingX: 8, gap: 4 },
  S: { font: "sm", paddingX: 10, gap: 4 },
  M: { font: "sm", paddingX: 10, gap: 6 },
  L: { font: "sm", paddingX: 10, gap: 6 },
  // XL: no source — one Tailwind step above lg (h-11 · px-3, a `text-base` line)
  XL: { font: "base", paddingX: 12, gap: 6 },
};

function writeControlSizes(rule: Rule, slots: { iconGap?: boolean }): void {
  for (const step of STEPS) {
    const block = rule.sizes[step] as Rule;
    const spec = SHADCN_BUTTON_SIZES[step];
    block.fontSize = `{typography.text-${spec.font}}`;
    block.lineHeight = `{typography.text-${spec.font}--line-height}`;
    block.borderRadius = "{radius.md}";
    block.paddingX = px(spec.paddingX);
    // (centred over the size's own line: the repository's line heights are S2's, not Tailwind's)
    block.paddingY = "center";
    block.gap = px(spec.gap);
    if (slots.iconGap) block.iconGap = px(spec.gap);
    block.iconSize = `{size.icon.${step}}`;
  }
}

/** The state block's one-line centring formula, over the set's own font step per size. */
function buttonPaddingBlock(): Record<string, unknown> {
  const sizes = Object.fromEntries(
    STEPS.map((step) => {
      const font = SHADCN_BUTTON_SIZES[step].font;
      return [
        step,
        `calc((var(--catalog-token-size-height-${step}) - var(--text-${font}) * var(--text-${font}--line-height) - 2 * var(--catalog-button-border-width)) / 2)`,
      ];
    }),
  );
  return { default: sizes.M, size: sizes };
}

const BUTTON = derive("Button", (rule) => {
  writeControlSizes(rule, { iconGap: true });
  const state = rule.structure.stateStyles as Rule;
  state.paddingTop = buttonPaddingBlock();
  state.paddingBottom = buttonPaddingBlock();
  // Vega's outline button is a 1px edge (`border border-border`); a fill's edge is transparent
  const outline = (tree: Rule) => {
    tree.fillStyle = { outline: "1px" };
  };
  outline(state["--catalog-button-border-width"]);
  outline(state.borderWidth);
});

/** Vega `toggle`: `gap-1 rounded-md text-sm`, `h-8 · h-9 · h-10 min-w-* px-2.5` (xs · xl: the button's). */
export const SHADCN_TOGGLE_GAP = 4;
const TOGGLE_BUTTON = derive("ToggleButton", (rule) => {
  writeControlSizes(rule, {});
  for (const step of STEPS) {
    const block = rule.sizes[step] as Rule;
    block.gap = px(SHADCN_TOGGLE_GAP);
    // (a toggle's `min-w-N` = its height — the default rule already ties it to the height token)
  }
});
const ACTION_BUTTON = derive("ActionButton", (rule) => {
  writeControlSizes(rule, {});
});

// -- Input (`input` · the text area shares the box) -----------------------------------------------

/** Vega `input`: `h-9 rounded-md border px-2.5 py-1 text-base md:text-sm` — the 1px edge is inside the height. */
const INPUT = derive("Input", (rule) => {
  const fonts: Record<Step, "xs" | "sm" | "base"> = {
    XS: "xs",
    S: "sm",
    M: "sm",
    L: "sm",
    XL: "base",
  };
  for (const step of STEPS) {
    const block = rule.sizes[step] as Rule;
    const font = fonts[step];
    block.fontSize = `{typography.text-${font}}`;
    block.lineHeight = `{typography.text-${font}--line-height}`;
    block.borderRadius = "{radius.md}";
    block.borderWidth = "{border.width.thin}";
    block.paddingX = px(10);
    // (the box is the control height: centred over the size's own line, edge included)
    block.paddingY = "center";
  }
});

// -- Badge (`badge`: `h-5 gap-1 rounded-4xl px-2 py-0.5 text-xs`) -------------------------------

/**
 * Vega's badge is one size (M — `h-5` includes the 1px edge: padding = (20 − 16 − 2) / 2); the other steps are
 * one Tailwind step apart (no source).
 */
export const SHADCN_BADGE_SIZES: Readonly<
  Record<
    Step,
    ControlSize & { readonly paddingY: number; readonly minHeight: number }
  >
> = {
  XS: { font: "xs", paddingX: 6, paddingY: 0, gap: 4, minHeight: 18 },
  S: { font: "xs", paddingX: 8, paddingY: 1, gap: 4, minHeight: 20 },
  M: { font: "xs", paddingX: 8, paddingY: 1, gap: 4, minHeight: 20 },
  L: { font: "sm", paddingX: 10, paddingY: 1, gap: 4, minHeight: 24 },
  XL: { font: "base", paddingX: 12, paddingY: 1, gap: 6, minHeight: 28 },
};
const BADGE = derive("Badge", (rule) => {
  for (const step of STEPS) {
    const block = rule.sizes[step] as Rule;
    const spec = SHADCN_BADGE_SIZES[step];
    block.fontSize = `{typography.text-${spec.font}}`;
    block.lineHeight = `{typography.text-${spec.font}--line-height}`;
    block.fontWeight = 500;
    // `rounded-4xl` on a 20px tall box is a pill
    block.borderRadius = "{radius.full}";
    block.minHeight = px(spec.minHeight);
    block.paddingX = px(spec.paddingX);
    // (the badge's minHeight is a length, not a height token: its padding is stated — S2 line 16 at
    //  `text-xs`, 18 at `text-sm`, 24 at `text-base`; the 1px edge is inside the height)
    block.paddingY = px(spec.paddingY);
    block.gap = px(spec.gap);
  }
});

// -- Card (`card`: `rounded-xl py-(--card-spacing) gap-(--card-spacing)`, spacing 6 · `size=sm` 4) ---

/** Vega's `--card-spacing`: default 24, `data-size=sm` 16. S = sm; M = default. */
export const SHADCN_CARD_SIZES: Readonly<Record<string, number>> = {
  S: 16,
  M: 24,
};
const CARD = derive("Card", (rule) => {
  for (const step of ["S", "M"] as const) {
    const block = rule.sizes[step] as Rule;
    block.borderRadius = "{radius.xl}";
    block.paddingX = px(SHADCN_CARD_SIZES[step]);
    block.paddingY = px(SHADCN_CARD_SIZES[step]);
  }
});

// -- Switch (`switch`: default `h-[18.4px] w-[32px]` thumb `size-4` · sm `h-[14px] w-[24px]` thumb `size-3`) ---

/** `track` px · the width as an em of the size's font · the thumb's inset from the track edge (border inside). */
export const SHADCN_SWITCH_SIZES = {
  S: { trackHeight: 14, trackWidthEm: 2, thumbInset: 1 },
  M: { trackHeight: 18.4, trackWidthEm: 32 / 14, thumbInset: 1.2 },
} as const;
const SWITCH = derive("Switch", (rule) => {
  // (the label gap is S2's `text-to-control` — not Vega's; the default's relative form stays)
  for (const step of ["S", "M", "L", "XL"] as const)
    rule.sizes[step].gap = { $length: { em: [10, 14] } };
  const selectors = rule.structure.composition.rootSelectors as Rule;
  const font = { S: "xs", M: "sm" } as const;
  for (const [step, spec] of Object.entries(SHADCN_SWITCH_SIZES)) {
    const indicator = rule.sizes[step].indicator as Rule;
    indicator.trackHeight = spec.trackHeight;
    indicator.trackWidthEm = spec.trackWidthEm;
    indicator.thumbInset = spec.thumbInset;
    indicator.thumbInsetSelected = spec.thumbInset;
    // Vega's track edge is 1px (`border border-transparent`): the Canvas reads it from the size's indicator,
    // the sheet from the size's selector below (the other sizes keep S2's 2px edge and thumb margins)
    indicator.trackBorderWidth = "{border.width.thin}";
    // The Preview · Publish sheet reads the same numbers from these selectors (they are constants of the
    // default rule — the sizes block above is the Canvas's): the track, the thumb and its selected place.
    const root = `&[data-size="${step}"] .react-aria-SwitchButton .indicator`;
    const width = `calc(var(--catalog-token-text-${font[step as "S" | "M"]}) * ${spec.trackWidthEm})`;
    const thumb =
      Math.round((spec.trackHeight - 2 * spec.thumbInset) * 100) / 100;
    selectors[root] = {
      styles: {
        width,
        height: `${spec.trackHeight}px`,
        "border-width": "var(--border-width-thin)",
        "border-radius": "var(--radius-full)",
      },
    };
    // (the track's edge is 1 — the thumb's start margin is its inset less the edge)
    selectors[`${root}::before`] = {
      styles: {
        width: `${thumb}px`,
        height: `${thumb}px`,
        "border-radius": "var(--radius-full)",
        margin: `0 ${spec.thumbInset - 1}px`,
      },
    };
    selectors[
      `&[data-size="${step}"][data-selected] .react-aria-SwitchButton .indicator::before`
    ] = {
      styles: {
        width: `${thumb}px`,
        height: `${thumb}px`,
        translate: `calc(${width} - ${spec.trackHeight}px) 0`,
      },
    };
  }
});

// -- Tabs (`tabs`: trigger `gap-1.5 rounded-md px-2 py-1 text-sm font-medium`, list `gap-1`) ---------

/** Vega's trigger: `px-2 gap-1.5 rounded-md font-medium`; the list's `gap-1` between triggers. */
export const SHADCN_TAB = {
  paddingX: 8,
  gap: 6,
  fontWeight: 500,
  listGap: 4,
} as const;
const TAB = derive("Tab", (rule) => {
  for (const step of ["S", "M", "L"] as const) {
    const block = rule.sizes[step] as Rule;
    block.borderRadius = "{radius.md}";
    block.fontWeight = SHADCN_TAB.fontWeight;
    block.paddingX = px(SHADCN_TAB.paddingX);
    block.gap = px(SHADCN_TAB.gap);
  }
});
const TAB_LIST = derive("TabList", (rule) => {
  rule.densities.compact.gap = SHADCN_TAB.listGap;
  rule.densities.regular.gap = SHADCN_TAB.listGap;
});

export const SHADCN_RULES: Readonly<Record<string, StoredComponentRule>> = {
  Button: BUTTON,
  ToggleButton: TOGGLE_BUTTON,
  ActionButton: ACTION_BUTTON,
  Input: INPUT,
  Badge: BADGE,
  Card: CARD,
  Switch: SWITCH,
  Tab: TAB,
  TabList: TAB_LIST,
};
