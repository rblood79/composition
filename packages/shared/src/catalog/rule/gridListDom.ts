/**
 * ADR-345 — what the manual `GridList.css` held for a catalog list · row, as the rules' selector blocks (the
 * sheet's selectors class for class — `&` is the one root class, so the specificity is the sheet's).
 *
 * The list's own box (`GridList`) is the Canvas record's inline style (the rule has no `structure` — `domBinding`
 * `noSheet`), so its few leftover declarations are `partStateStyles` default leaves (`componentRulesTable.ts`);
 * the row (`GridListItem`) has a generated sheet, so its grid · line · slots are these `rootSelectors` and the
 * leading margin is its size block's `sizeSelectors`.
 */
interface Entry {
  readonly styles?: Readonly<Record<string, string>>;
  readonly forcedColors?: Readonly<Record<string, string>>;
}

/**
 * The row's columns (S2 ListView `listitem` `gridTemplateAreas` `checkbox icon label`): the selection checkbox, the
 * leading visual (an Image 32 square · an Icon), the texts. A column nothing stands in is 0 wide — there is no
 * column gap, a leading part's margin is its size block's. The Canvas reads the same (`manualBoxRules.ts`).
 */
export const GRID_LIST_ITEM_COLUMNS = "auto auto minmax(0, 1fr)";
export const GRID_LIST_ITEM_COLUMN = {
  selection: "1",
  visual: "2",
  text: "3",
} as const;

/** The leading parts, each in its column, across both rows. */
const LEADING_SELECTORS = {
  "& .react-aria-Image": GRID_LIST_ITEM_COLUMN.visual,
  "& .react-aria-Icon": GRID_LIST_ITEM_COLUMN.visual,
  '& .react-aria-CheckboxField[slot="selection"]':
    GRID_LIST_ITEM_COLUMN.selection,
  '& .react-aria-Checkbox[slot="selection"]': GRID_LIST_ITEM_COLUMN.selection,
} as const;

/** The child selectors of the leading visual as the size blocks state them (no `&`). */
export const GRID_LIST_ITEM_LEADING_CHILDREN = [
  ".react-aria-Image",
  ".react-aria-Icon",
  '.react-aria-CheckboxField[slot="selection"]',
  '.react-aria-Checkbox[slot="selection"]',
] as const;

/**
 * The S2 ListView row (`listitem`): a grid — the leading parts across both rows, the label over its
 * description (2 apart), a 1px `--border` line under it. Its padding · height are the size block's, its fill
 * (hover · selected) the variant tree's.
 */
export const GRID_LIST_ITEM_ROOT_SELECTORS: Record<string, Entry> = {
  "&": {
    styles: {
      "grid-template-columns": GRID_LIST_ITEM_COLUMNS,
      "align-items": "center",
      "column-gap": "0",
      width: "100%",
      // (the sheet's line — after the variant blocks, so a selected row keeps it: its colour is `--border`)
      "border-bottom": "1px solid var(--border)",
      "-webkit-tap-highlight-color": "transparent",
    },
  },
  // (a dragged row — the state vocabulary has no `isDragging`, so it stays a selector: componentRulesTable.static.test.ts)
  "&[data-dragging]": { styles: { opacity: "0.6" } },
  // (a link row — RAC's `data-href` on the row `div`, not an `[href]` the state vocabulary's `isLink` reads)
  "&[data-href]": { styles: { cursor: "pointer" } },
  ...Object.fromEntries(
    Object.entries(LEADING_SELECTORS).map(
      ([selector, column]): [string, Entry] => [
        selector,
        { styles: { "grid-column": column, "grid-row": "1 / 3" } },
      ],
    ),
  ),
  // (an Image with no source shows the Image rule's placeholder fill — the generated Image sheet is not loaded)
  "& .react-aria-Image": {
    styles: {
      "grid-column": GRID_LIST_ITEM_COLUMN.visual,
      "grid-row": "1 / 3",
      background: "var(--bg-muted)",
      width: "32px",
      height: "32px",
      "border-radius": "var(--radius-sm)",
      "object-fit": "cover",
      "-webkit-user-drag": "none",
      "-webkit-touch-callout": "none",
    },
  },
  // The texts: the label over its description (12), both in the row's colour. (Their one line · wrap is S2
  // ListView `overflowMode` — the item rule's block.)
  "& .react-aria-Text": {
    styles: {
      "grid-column": GRID_LIST_ITEM_COLUMN.text,
      color: "inherit",
      "font-size": "inherit",
      "line-height": "inherit",
    },
  },
  '& .react-aria-Text[slot="description"]': {
    styles: {
      "grid-row": "2",
      "font-size": "var(--text-xs)",
      "line-height": "var(--text-xs--line-height)",
    },
  },
  '& .react-aria-Button[slot="drag"]': {
    styles: {
      all: "unset",
      display: "inline-flex",
      "align-items": "center",
      "justify-content": "center",
      color: "var(--fg)",
    },
  },
};

/** The row's drop-target overlay, as `partStateStyles` leaves (`&%::before` — the condition goes on the root). */
export const GRID_LIST_ITEM_DROP_OVERLAY = {
  content: { isDropTarget: '""' },
  position: { isDropTarget: "absolute" },
  inset: { isDropTarget: "0" },
  zIndex: { isDropTarget: "5" },
  outline: { isDropTarget: "var(--focus-ring-width) solid var(--focus-ring)" },
  outlineOffset: { isDropTarget: "var(--focus-ring-inset-offset)" },
  background: { isDropTarget: "var(--accent-subtle)" },
} as const;
