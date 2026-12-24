/**
 * ADR-345 — what the manual `Tree.css` held for a catalog tree · row, as the Tree rule's `partStateStyles` (the rule
 * has no `structure`: its box is the Canvas record's inline style — `domBinding` `noSheet` — so the sheet's leftover
 * declarations are `default` leaves of the state trees, ahead of the state leaves they were ahead of).
 *
 * The row's gap · padding · minimum height are leaves of the one key `TREE_ROW_KEY`: the Canvas row box
 * (`manualBoxRules` TreeItem) reads them there, so a design system set that writes them moves both consumers.
 *
 * Dropped with the sheet: the `.primary` · `.secondary` · `.tertiary` and `.sm` · `.md` · `.lg` classes (a catalog
 * tree takes no `className`), and the `@supports not (color-mix)` fallbacks (Safari < 16.2).
 */
import { scaledLengthRef } from "@composition/rendering";

import type { ComponentRuleStateStyles } from "../../types/catalog-style.types";

type Trees = Readonly<Record<string, ComponentRuleStateStyles>>;

/** The key the row's box leaves sit at — `manualBoxRules` reads them here. */
export const TREE_ROW_KEY = "& .react-aria-TreeItem%";
/**
 * The row's corner — S2 TreeView `borderRadius: 'sm'`. One step for the sheet's variable and the
 * Canvas row's token (the TreeItem rule's sizes): the Canvas row was square (`{radius.none}`), so
 * a selected row's corners and the joins between two rows never drew there — 2026-12-24.
 */
const TREE_ROW_RADIUS_STEP = "sm";
export const TREE_ROW_RADIUS = `{radius.${TREE_ROW_RADIUS_STEP}}` as const;

const CHEVRON = '& .react-aria-TreeItem .react-aria-Button[slot="chevron"]';
const ROW_HOVER = "color-mix(in srgb, var(--fg-emphasis) 7%, var(--bg))";

export const TREE_PART_STATE_STYLES: Trees = {
  "&%": {
    color: { default: "var(--fg)" },
    borderStyle: { default: "solid" },
    borderColor: { default: "var(--border)" },
    boxSizing: { default: "border-box" },
    maxHeight: { default: "100%" },
    forcedColorAdjust: { default: "none", forcedColors: "auto" },
    background: {
      isDropTarget: "color-mix(in srgb, var(--accent) 8%, transparent)",
    },
    outline: {
      default: "none",
      isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
      isDropTarget: "var(--focus-ring-width) solid var(--focus-ring)",
    },
    // S2 `TreeView.tsx:194-195` `focusRing()` then `outlineOffset: -2` — inside, visible in an
    //   overflow-hidden container.
    outlineOffset: {
      isFocusVisible: "var(--focus-ring-inset-offset)",
      isDropTarget: "-1px",
    },
  },
  // (what a drop indicator's margin reads: the selection checkbox · the drag handle columns)
  '&[data-selection-mode="multiple"]%': {
    "--checkbox-width": { default: "20px" },
  },
  "&[data-allows-dragging]%": {
    "--drag-button-width": { default: "23px" },
  },
  [TREE_ROW_KEY]: {
    // The S2 TreeView row (`TreeView.tsx` — 40 high, ADR-295 Phase 3c-3c): its box. Gap · padding are the spacing
    //   steps (a theme's spacing axis reaches the rows); the height is S2's sizing 40 (touch × 1.25).
    display: { default: "flex" },
    width: { default: "100%" },
    boxSizing: { default: "border-box" },
    alignItems: { default: "center" },
    gap: { default: "var(--spacing-2xs)" },
    minHeight: { default: scaledLengthRef(40) },
    padding: { default: "var(--spacing-xs) var(--spacing-sm)" },
    "--padding": { default: "var(--spacing)" },
    borderRadius: { default: `var(--radius-${TREE_ROW_RADIUS_STEP})` },
    position: { default: "relative" },
    transform: { default: "translateZ(0)" },
    transition: { default: "background 200ms, color 200ms" },
    fontSize: { default: "var(--text-base)" },
    forcedColorAdjust: { forcedColors: "auto" },
    // S2 `TreeView.tsx:304` `rowBackgroundColor` — `colorMix('gray-25', 'gray-900', 7)` hovered
    //   and pressed (`gray-25` = `{color.base}` · `gray-900` = `--fg-emphasis`).
    background: {
      isHovered: ROW_HOVER,
      isPressed: ROW_HOVER,
      isSelected: "var(--accent-subtle)",
      isDropTarget: "color-mix(in srgb, var(--accent) 8%, transparent)",
      forcedColors: { isSelected: "Highlight" },
    },
    color: {
      default: "var(--fg)",
      isSelected: "var(--fg-on-accent)",
      // (2026-11-23: S2 `gray-400` = `{color.disabled-content}` — the TreeItem rule's, the Canvas's;
      //  a `color-mix` of `--fg` drew the DOM chevron 38% `--fg`.)
      isDisabled: "var(--fg-disabled)",
      forcedColors: { isSelected: "HighlightText" },
    },
    cursor: { default: "pointer", isDisabled: "not-allowed" },
    pointerEvents: { isDisabled: "none" },
    outline: {
      default: "none",
      isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
      isDropTarget: "var(--focus-ring-width) solid var(--focus-ring)",
    },
    outlineOffset: {
      isFocusVisible: {
        default: "var(--focus-ring-inset-offset)",
        isSelected: "-4px",
      },
    },
    outlineColor: { forcedColors: { isFocusVisible: "Highlight" } },
  },
  // (a row that can be dragged starts closer to its handle; a dragged one dims — the state vocabulary has no
  //  `isDragging`, so the attribute stays in the key)
  "& .react-aria-TreeItem[data-allows-dragging]%": {
    paddingLeft: { default: "var(--spacing-2xs)" },
  },
  "& .react-aria-TreeItem[data-dragging]%": {
    opacity: { default: "0.6" },
  },
  // The chevron button: a bare box around the glyph (`all: unset`), the level indent before it — S2 TreeView's
  //   `level-padding` column, `(level − 1) × --indent` (16px): the box grows by it and the S2 `expandButton` 40px
  //   area stays (border-box — the Canvas's `catalogTreeChevronLayout` box). Desktop numbers: the catalog DOM
  //   writes the device formula inline (touch × 1.25, `treeChevronSheetBox`). Ahead of the row's Button blocks
  //   below so their state colours stay later.
  [`${CHEVRON}%`]: {
    all: { default: "unset" },
    display: { default: "flex" },
    visibility: { default: "hidden" },
    alignItems: { default: "center" },
    justifyContent: { default: "center" },
    width: {
      default: "calc(40px + (var(--tree-item-level) - 1) * 16px)",
    },
    height: { default: "100%" },
    paddingLeft: { default: "calc((var(--tree-item-level) - 1) * 16px)" },
    // Keeps its width beside the full-width label (4e-11).
    flexShrink: { default: "0" },
    cursor: { default: "pointer" },
  },
  // ADR-256 Phase 5h — the glyph is an Icon node (`div.react-aria-Icon > svg`): its box is the svg's, as the
  //   Canvas sizes the Icon.
  [`${CHEVRON} .react-aria-Icon%`]: {
    height: { default: "auto" },
  },
  [`${CHEVRON} svg%`]: {
    rotate: { default: "0deg" },
    transition: { default: "rotate 200ms" },
    width: { default: "16px" },
    height: { default: "16px" },
    fill: { default: "none" },
    stroke: { default: "currentColor" },
    strokeWidth: { default: "2px" },
  },
  [`& .react-aria-TreeItem[data-has-child-items] .react-aria-Button[slot="chevron"]%`]:
    {
      visibility: { default: "visible" },
    },
  // The expanded item turns its chevron glyph only — the Canvas draws the turned glyph (`chevron-right` →
  //   `chevron-down`), so a replaced Icon keeps its glyph on both (ADR-256 Phase 8, as the Disclosure trigger's).
  [`& .react-aria-TreeItem[data-expanded] .react-aria-Button[slot="chevron"] .react-aria-Icon[data-icon="chevron-right"] svg%`]:
    {
      rotate: { default: "90deg" },
    },
  "& .react-aria-TreeItem% .react-aria-Button": {
    color: { isSelected: "var(--fg-on-accent)" },
  },
  // The row's own action button (a slot-less Button at the row's end).
  "& .react-aria-TreeItem .react-aria-Button:not([slot])%": {
    marginLeft: { default: "auto" },
    background: {
      default: "transparent",
      isHovered: "color-mix(in srgb, var(--fg) 8%, transparent)",
      isPressed: "color-mix(in srgb, var(--fg) 12%, transparent)",
    },
    border: { default: "none" },
    padding: { default: "var(--spacing-xs)" },
    borderRadius: { default: "var(--radius-xs)" },
    transition: { default: "background 200ms" },
    cursor: { default: "pointer" },
  },
  // (2026-11-23: a disabled row's label — S2 `gray-400` reaches the row's text; the Text keeps
  //  its own `--fg` otherwise. The Canvas: `catalogDisabledTreeItemLabelItem`.)
  "& .react-aria-TreeItem% .react-aria-Text": {
    color: { isDisabled: "var(--fg-disabled)" },
  },
  // (S2 `expandButton` `isDisabled: disabled` — the chevron glyph; its Icon keeps its own `--fg`
  //  otherwise. The Canvas: the TreeItem rule's `isDisabled` paint, `catalogTreeChevronGlyphItem`.)
  '& .react-aria-TreeItem% .react-aria-Button[slot="chevron"] .react-aria-Icon':
    {
      color: { isDisabled: "var(--fg-disabled)" },
    },
  '& .react-aria-TreeItem [slot="drag"]%': {
    all: { default: "unset" },
    width: { default: "15px" },
    textAlign: { default: "center" },
    // (S2 `dnd-utils.tsx` `dragButton` `borderRadius: 'sm'`.)
    borderRadius: { isFocusVisible: "var(--radius-xs)" },
    outline: {
      isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
    },
  },
  // The selection checkbox in a row: the colours the tree gives it, no padding, no shrink.
  "& .react-aria-TreeItem .react-aria-Checkbox%": {
    "--selected-color": { default: "var(--accent)" },
    "--selected-color-pressed": { default: "var(--accent)" },
    "--checkmark-color": { default: "var(--fg-on-accent)" },
    "--background-color": { default: "var(--accent-subtle)" },
  },
  '& .react-aria-TreeItem .react-aria-Checkbox[slot="selection"]%': {
    padding: { default: "0" },
    flexShrink: { default: "0" },
  },
  // (선택이 이어진 항목끼리 모서리를 붙인다)
  "& .react-aria-TreeItem%:has(+ [data-selected])": {
    borderEndStartRadius: { isSelected: "0" },
    borderEndEndRadius: { isSelected: "0" },
  },
  "& .react-aria-TreeItem[data-selected] + .react-aria-TreeItem%": {
    borderStartStartRadius: { isSelected: "0" },
    borderStartEndRadius: { isSelected: "0" },
  },
  // A drop indicator beside a row: inset by the columns before the label.
  "& .react-aria-DropIndicator%": {
    outline: {
      isDropTarget: "var(--focus-ring-width) solid var(--focus-ring)",
    },
    marginLeft: {
      isDropTarget:
        "calc(8px + var(--checkbox-width, 0px) + var(--drag-button-width, 0px) + 46px + (var(--tree-item-level) - 1) * 16px)",
    },
  },
};
