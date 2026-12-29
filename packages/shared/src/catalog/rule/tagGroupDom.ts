/**
 * ADR-345 2e-2 — what the manual sheet `TagGroup.css` held for the Tag family, as the TagGroup rule's
 * `partStateStyles` (a generated sheet of blocks under the doubled root class — no `structure`, so no
 * base-box emission). The chip · the chip list · its measuring mirror · the "show all" button · the leading
 * slots · the remove button are all DOM; the Canvas draws a Tag from the Tag rule (`manualBoxRules` reads the
 * same values from the active rule — `catalogTagChip`).
 *
 * The per-size chip block (`& [data-tag-size="M"] .react-aria-Tag` · the mirror's `.react-aria-TagList[...]`
 * · `.tag-show-all-btn`) is one function of a size step (`tagChipSizeStyles`), so a design system set writes
 * the same keys from its own ladder (`designSystem/formula/rules.ts`).
 *
 * Specificity: an attribute that was in a sheet selector at 0-1-0 stays at 0-1-0 here (`:where()`), so the
 * generated state blocks (`[data-selected]` · `[data-focus-visible]` — the Tag rule's `isSelected` · …) keep
 * winning by source order as before.
 */
import type { ComponentRuleStateStyles } from "../../types/catalog-style.types";

/** The chip's per-size lengths — a spacing / typography / radius token ref (`var(--…)`) or a length. */
export interface TagChipStep {
  /** `padding` shorthand (`<y> <x>`). */
  readonly padding: string;
  readonly fontSize: string;
  readonly lineHeight: string;
  readonly radius: string;
  /** `padding-right` of a chip with a remove button (`[data-allows-removing]`). */
  readonly removingEnd: string;
}

export const TAG_SIZES = ["XS", "S", "M", "L", "XL"] as const;
export type TagSize = (typeof TAG_SIZES)[number];

/** The sheet's own steps (the S2 ladder: `{spacing.*}` · `{typography.*}` · `{radius.*}`). */
export const TAG_CHIP_STEPS: Readonly<Record<TagSize, TagChipStep>> = {
  XS: {
    padding: "var(--spacing-3xs) var(--spacing-xs)",
    fontSize: "var(--text-2xs)",
    lineHeight: "var(--text-2xs--line-height)",
    radius: "var(--radius-sm)",
    removingEnd: "var(--spacing-3xs)",
  },
  S: {
    padding: "var(--spacing-2xs) var(--spacing-sm)",
    fontSize: "var(--text-xs)",
    lineHeight: "var(--text-xs--line-height)",
    radius: "var(--radius-sm)",
    removingEnd: "var(--spacing-2xs)",
  },
  M: {
    padding: "var(--spacing-xs) var(--spacing-md)",
    fontSize: "var(--text-sm)",
    lineHeight: "var(--text-sm--line-height)",
    radius: "var(--radius-md)",
    removingEnd: "var(--spacing-xs)",
  },
  L: {
    padding: "var(--spacing-sm) var(--spacing-lg)",
    fontSize: "var(--text-base)",
    lineHeight: "var(--text-base--line-height)",
    radius: "var(--radius-lg)",
    removingEnd: "var(--spacing-sm)",
  },
  XL: {
    padding: "var(--spacing-md) var(--spacing-xl)",
    fontSize: "var(--text-lg)",
    lineHeight: "var(--text-lg--line-height)",
    radius: "var(--radius-lg)",
    removingEnd: "var(--spacing-md)",
  },
};

type Styles = ComponentRuleStateStyles;

/** The chip's slot glyphs at a size: the leading icon · avatar, the remove button's box and its X (px). */
export interface TagGlyphStep {
  /** A px number, or a length (a design system set writes a length ref). */
  readonly icon: number | string;
  readonly avatar: number | string;
  readonly removeBox: number | string;
  /** Half of `removeBox` — stated when the box is not a number. */
  readonly removeRadius?: string;
  readonly removeGlyph: number | string;
  /** The gap from a leading icon · avatar to the label (a length) — S2 `spacing-xs`. */
  readonly leadingGap: string;
}
/** The sheet's own glyphs — one size for every group size (S2: icon 14 · avatar 16 · remove 18 around a 14 X). */
export const TAG_GLYPH_STEP: TagGlyphStep = {
  icon: 14,
  avatar: 16,
  removeBox: 18,
  removeGlyph: 14,
  leadingGap: "var(--spacing-xs)",
};

/** The size-dependent glyph blocks of one group size (leading icon · avatar · remove button · its X). */
export function tagGlyphSizeStyles(
  size: TagSize,
  glyph: TagGlyphStep,
): Record<string, Styles> {
  const at = `&:where([data-tag-size="${size}"])`;
  // (a number is px; a set writes a length ref — `scaledLengthRef(n)`)
  const length = (n: number | string) => (typeof n === "number" ? `${n}px` : n);
  const box = (n: number | string) => ({
    width: length(n),
    height: length(n),
  });
  return {
    [`${at} .react-aria-Tag > .react-aria-Icon[slot="icon"]`]: box(glyph.icon),
    [`${at} .react-aria-Tag .tag-leading-icon`]: {
      ...box(glyph.icon),
      "font-size": length(glyph.icon),
      "margin-right": glyph.leadingGap,
    },
    [`${at} .react-aria-Tag > .react-aria-Avatar[slot="avatar"]`]: box(
      glyph.avatar,
    ),
    [`${at} .react-aria-Tag .tag-leading-avatar`]: {
      ...box(glyph.avatar),
      "margin-right": glyph.leadingGap,
    },
    // (the remove button: a round box — the Canvas draws it from this block too, `manualBoxRules`)
    [`${at} .react-aria-Tag .react-aria-Button[slot="remove"]`]: {
      ...box(glyph.removeBox),
      "border-radius": length(
        glyph.removeRadius ?? Number(glyph.removeBox) / 2,
      ),
    },
    [`${at} .react-aria-Tag .tag-remove-btn svg`]: box(glyph.removeGlyph),
  };
}

/** The label's font size per group size (`--label-font-size`, read by the label part). */
const LABEL_FONT_SIZE: Readonly<Record<TagSize, string>> = {
  XS: "var(--text-2xs)",
  S: "var(--text-xs)",
  M: "var(--text-sm)",
  L: "var(--text-base)",
  XL: "var(--text-lg)",
};

/** The chip list wrapper's minimum height per group size (XS · XL take the base `30px`). */
const LIST_MIN_HEIGHT: Readonly<Record<TagSize, string>> = {
  XS: "30px",
  S: "22px",
  M: "30px",
  L: "42px",
  XL: "30px",
};
/** The chip ↔ chip gap of the list wrapper (every size — the TagList rule's `gap`). */
const LIST_GAP = "var(--spacing-sm)";

/** The chip list wrapper's size block — minimum height and the gap between chips. */
export function tagListSizeStyles(
  size: TagSize,
  list: { readonly minHeight: string; readonly gap: string },
): Record<string, Styles> {
  return {
    [`&:where([data-tag-size="${size}"]) .tag-list-wrapper`]: {
      "min-height": list.minHeight,
      gap: list.gap,
    },
  };
}

/**
 * The size-dependent blocks of one group size — the chip (visible list and the maxRows mirror), the chip with a
 * remove button, the "show all" button.
 */
export function tagChipSizeStyles(
  size: TagSize,
  step: TagChipStep,
): Record<string, Styles> {
  const chip: Styles = {
    padding: step.padding,
    "font-size": step.fontSize,
    "line-height": step.lineHeight,
    "border-radius": step.radius,
  };
  return {
    // (the visible chips and the mirror's — the mirror is a sibling list outside the TagGroup's own element)
    [`&:where([data-tag-size="${size}"]) .react-aria-Tag`]: chip,
    [`& .react-aria-TagList:where([data-tag-size="${size}"]) .react-aria-Tag`]:
      chip,
    [`&:where([data-tag-size="${size}"]) .react-aria-Tag[data-allows-removing]`]:
      { "padding-right": step.removingEnd },
    [`& .react-aria-TagList:where([data-tag-size="${size}"]) .react-aria-Tag[data-allows-removing]`]:
      { "padding-right": step.removingEnd },
    [`&:where([data-tag-size="${size}"]) .tag-show-all-btn`]: chip,
  };
}

/** The side label's grid (`labelPosition: side` — S2 `field()`): one block for the sheet and the Canvas. */
export const TAG_GROUP_SIDE = {
  root: {
    display: "grid",
    "grid-template-columns": "auto minmax(0, 1fr)",
    "align-items": "start",
  },
  // (Its text's width, or a side Form's shared label column — as the other fields'.)
  label: {
    "grid-column": "1",
    width: "var(--form-label-width)",
    "text-align": "var(--form-label-align, start)",
    "justify-content": "var(--form-label-align, start)",
  },
  content: { "grid-column": "2", "min-width": "0" },
} satisfies Record<string, Record<string, string>>;

/** The Tag family's DOM styles at the sheet's S2 steps. */
export function tagGroupDomStyles(
  steps: Readonly<Record<TagSize, TagChipStep>> = TAG_CHIP_STEPS,
  glyphSteps: Readonly<Record<TagSize, TagGlyphStep>> = {
    XS: TAG_GLYPH_STEP,
    S: TAG_GLYPH_STEP,
    M: TAG_GLYPH_STEP,
    L: TAG_GLYPH_STEP,
    XL: TAG_GLYPH_STEP,
  },
): Record<string, Styles> {
  const sized: Record<string, Styles> = {};
  for (const size of TAG_SIZES) {
    Object.assign(sized, tagChipSizeStyles(size, steps[size]));
  }
  // (after the slot blocks below: a per-size glyph block has the base block's specificity, so source order decides)
  const glyphs: Record<string, Styles> = {};
  for (const size of TAG_SIZES)
    Object.assign(glyphs, tagGlyphSizeStyles(size, glyphSteps[size]));
  const labels: Record<string, Styles> = {};
  for (const size of TAG_SIZES)
    labels[`&:where([data-tag-size="${size}"])`] = {
      "--label-font-size": LABEL_FONT_SIZE[size],
    };
  const lists: Record<string, Styles> = {};
  for (const size of TAG_SIZES)
    Object.assign(
      lists,
      tagListSizeStyles(size, {
        minHeight: LIST_MIN_HEIGHT[size],
        gap: LIST_GAP,
      }),
    );
  return {
    // ── the group: the side label — S2 `field()`'s grid (the Canvas reads the rule's `containerVariants`): the
    //  label is its text's width; the chips (their box is `.tag-list-wrapper` — RAC's TagList is
    //  `display: contents`), the description and the error message share the second column ──
    '&:where([data-label-position="side"])': TAG_GROUP_SIDE.root,
    '&:where([data-label-position="side"]) > :is(.react-aria-Label, .react-aria-FieldLabel)':
      TAG_GROUP_SIDE.label,
    '&:where([data-label-position="side"]) > :not(.react-aria-Label, .react-aria-FieldLabel)':
      TAG_GROUP_SIDE.content,
    '&:where([data-label-align="end"])': { "--form-label-align": "end" },
    ...labels,
    // ── the chip list ──
    "& .react-aria-TagList": { display: "contents" },
    "& .tag-list-wrapper": {
      display: "flex",
      "flex-wrap": "wrap",
      // chip ↔ chip gap = the TagList rule's (S2 Tag `margin: 4` both sides)
      gap: "var(--spacing-sm)",
      "align-items": "center",
      height: "100%",
      "min-height": "30px",
    },
    ...lists,
    // ── the chip ──
    "& .react-aria-Tag": {
      "--tag-color": "var(--bg-overlay)",
      "--tag-text": "var(--fg)",
      "--tag-border": "var(--border)",
      color: "var(--tag-text)",
      background: "var(--tag-color)",
      border: "var(--border-width-thin) solid var(--tag-border)",
      "forced-color-adjust": "none",
      "border-radius": "var(--radius-md)",
      padding: "var(--spacing-xs) var(--spacing-md)",
      "font-size": "var(--text-sm)",
      "line-height": "var(--text-sm--line-height)",
      outline: "none",
      cursor: "default",
      display: "flex",
      "align-items": "center",
      "white-space": "nowrap",
      transition: "all 200ms",
    },
    "& .react-aria-Tag:first-child": {
      display: "flex",
      "flex-direction": "row",
    },
    "& .react-aria-Tag[data-allows-removing]": {
      "padding-right": "var(--spacing-xs)",
    },
    "& .react-aria-Tag .react-aria-Text.react-aria-Text": {
      "font-size": "inherit",
      "font-weight": "inherit",
      "line-height": "inherit",
      color: "inherit",
    },
    "& .react-aria-Tag[data-href]": {
      "text-decoration": "none",
      cursor: "pointer",
    },
    // (the group's `variant` — the parent-delegated chip colours)
    '&:where([data-tag-variant="primary"]) .react-aria-Tag': {
      "--tag-color": "var(--accent)",
      "--tag-text": "var(--fg-on-accent)",
      "--tag-border": "var(--accent)",
    },
    '&:where([data-tag-variant="secondary"]) .react-aria-Tag': {
      "--tag-color": "var(--bg-inset)",
      "--tag-text": "var(--color-white)",
      "--tag-border": "var(--border)",
    },
    '&:where([data-tag-variant="tertiary"]) .react-aria-Tag': {
      "--tag-color": "var(--color-purple-600)",
      "--tag-text": "var(--color-white)",
      "--tag-border": "var(--color-purple-600)",
    },
    '&:where([data-tag-variant="error"]) .react-aria-Tag': {
      "--tag-color": "var(--negative)",
      "--tag-text": "var(--color-white)",
      "--tag-border": "var(--negative)",
    },
    '&:where([data-tag-variant="surface"]) .react-aria-Tag': {
      "--tag-color": "var(--accent-subtle)",
      "--tag-text": "var(--fg)",
      "--tag-border": "var(--border)",
    },
    ...sized,
    // ── the chip's slots ──
    "& .react-aria-Tag .tag-leading-icon": {
      display: "inline-flex",
      "align-items": "center",
      "justify-content": "center",
      width: "14px",
      height: "14px",
      "font-size": "14px",
      "margin-right": "var(--spacing-xs)",
      "flex-shrink": "0",
      color: "inherit",
      "pointer-events": "none",
    },
    '& .react-aria-Tag > .react-aria-Icon[slot="icon"]': {
      display: "inline-flex",
      "align-items": "center",
      "justify-content": "center",
      width: "14px",
      height: "14px",
      "flex-shrink": "0",
      color: "inherit",
    },
    '& .react-aria-Tag > .react-aria-Icon[slot="icon"] > svg': {
      width: "100%",
      height: "100%",
    },
    '& .react-aria-Tag > .react-aria-Avatar[slot="avatar"]': {
      width: "16px",
      height: "16px",
      "flex-shrink": "0",
    },
    "& .react-aria-Tag .tag-leading-avatar": {
      width: "16px",
      height: "16px",
      "border-radius": "50%",
      "object-fit": "cover",
      "margin-right": "var(--spacing-xs)",
      "flex-shrink": "0",
      "pointer-events": "none",
      "background-color": "var(--bg-muted)",
    },
    "& .react-aria-Tag .tag-remove-btn": {
      background: "none",
      border: "none",
      padding: "var(--spacing-2xs)",
      "margin-left": "var(--spacing-2xs)",
      color: "var(--fg-base)",
      outline: "none",
      "font-size": "var(--text-sm)",
      "border-radius": "100%",
      "aspect-ratio": "1/1",
      height: "100%",
      cursor: "pointer",
    },
    '& .react-aria-Tag .react-aria-Button[slot="remove"]': {
      "flex-shrink": "0",
      color: "inherit",
    },
    ...glyphs,
    // ── the "show all" button (maxRows) ──
    "& .tag-show-all-btn": {
      width: "fit-content",
      background: "none",
      border: "var(--border-width-thin) solid transparent",
      "border-radius": "var(--radius-md)",
      padding: "var(--spacing-xs) var(--spacing-md)",
      "font-size": "var(--text-sm)",
      "line-height": "var(--text-sm--line-height)",
      color: "var(--accent-content)",
      cursor: "pointer",
      outline: "none",
      display: "flex",
      "align-items": "center",
      "white-space": "nowrap",
      transition: "all 200ms",
    },
    // ── the group's description · error ──
    '& [slot="description"]': { "font-size": "var(--text-sm)" },
    '& [slot="errorMessage"]': {
      "font-size": "var(--text-sm)",
      color: "var(--negative)",
    },
  };
}
