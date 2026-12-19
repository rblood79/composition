/**
 * ADR-345 — what the manual `ListBox.css` held for a catalog list · option, as the rules' `rootSelectors` (the
 * sheet's selectors class for class — `&` is the one root class, so the specificity is the sheet's: a catalog
 * node's look is its rule's, and a design system set can replace ListBox · ListBoxItem).
 *
 * The rest of the sheet — the horizontal · grid layouts, the colour variants, the virtualized list, the
 * selection-check slot — no catalog node reaches (the type has no `orientation` · `layout` · `variant` prop):
 * `builder-listbox.css` keeps them for the non-catalog lists, scoped by `:where(:not([data-catalog-id]))`.
 */
/** A `composition.rootSelectors` entry (declarations · forced-colors block). */
interface Entry {
  readonly styles?: Readonly<Record<string, string>>;
  readonly forcedColors?: Readonly<Record<string, string>>;
}

/** The option (`ListBoxItem`): its transition · link · drag look, its label · description · icon slots, the icon's grid. */
export const LISTBOX_ITEM_ROOT_SELECTORS: Record<string, Entry> = {
  "&": {
    styles: {
      transition: "all 150ms ease",
      "forced-color-adjust": "none",
      // The item's own font and line, as lengths (`@property` in `builder-listbox.css` — computed on the item,
      // inherited as px): its icon carries its glyph size as its font, so the icon's `1em` · `1lh` are not the item's.
      "--lb-item-font": "1em",
      "--lb-item-line": "1lh",
    },
  },
  // (a dragged option — the state vocabulary has no `isDragging`, so it stays a selector: componentRulesTable.static.test.ts)
  "&[data-dragging]": { styles: { opacity: "0.6" } },
  '& [slot="label"]': { styles: { "font-weight": "600", color: "inherit" } },
  '& [slot="description"]': {
    styles: {
      "font-size": "var(--lb-desc-size, var(--text-xs))",
      "line-height": "var(--lb-desc-line-height, var(--text-xs--line-height))",
      color: "var(--fg-muted)",
    },
  },
  // S2 `Menu.tsx` `icon` (Picker · ComboBox items — `listboxItem`): `size: '1lh'` — the item text's line
  // (`--lb-item-line`). Its `marginEnd` is the size block's (`sizeSelectors` — `text-to-visual`).
  '& [slot="icon"]': {
    styles: {
      display: "inline-flex",
      "align-items": "center",
      "justify-content": "center",
      width: "var(--lb-icon-size, var(--lb-item-line))",
      height: "var(--lb-icon-size, var(--lb-item-line))",
      color: "inherit",
      "pointer-events": "none",
    },
  },
  // ADR-234 Phase 3d — a static item's icon child (`.react-aria-Icon[slot="icon"]`'s own svg) fills its box.
  '& [slot="icon"] > svg': { styles: { width: "100%", height: "100%" } },
  // An item holding an icon (no selection mark — a picker's option's parts are its own Layout) is S2's
  // `listboxItem` grid: the icon's column beside the text's, the icon in the label's row, the rows centred
  // (Canvas `CATALOG_LIST_BOX_ITEM_ICON_GRID` · `catalogItemIconGrid`).
  '&:not([data-selection-mark]):has(> [slot="icon"])': {
    styles: {
      display: "grid",
      "grid-template-columns": "auto minmax(0, 1fr)",
      "align-content": "center",
      "align-items": "center",
      "column-gap": "0",
    },
  },
  '&:not([data-selection-mark]):has(> [slot="icon"]) > [slot="icon"]': {
    styles: { "grid-area": "1 / 1" },
  },
  '&:not([data-selection-mark]):has(> [slot="icon"]) > :not([slot="icon"])': {
    styles: { "grid-column": "2" },
  },
};

/** The list (`ListBox`): the custom properties its options read, the section header, the drop target, forced colors. */
export const LISTBOX_ROOT_SELECTORS: Record<string, Entry> = {
  // The cascade override points the Generator does not cover: `--lb-desc-*` (the description slot), the
  // accent trio (the Builder lists' variants).
  "&": {
    styles: {
      "--lb-accent": "var(--border)",
      "--lb-accent-container": "var(--accent-subtle)",
      "--lb-on-accent-container": "var(--fg)",
      "--lb-padding": "var(--spacing-xs)",
      "--lb-gap": "var(--spacing-2xs)",
      "--lb-header-size": "var(--text-sm)",
      "--lb-header-padding": "0 var(--spacing-md)",
      "--lb-item-padding": "var(--spacing) var(--spacing-md)",
      "--lb-desc-size": "var(--text-xs)",
      "--lb-desc-line-height": "var(--text-xs--line-height)",
    },
    forcedColors: { "forced-color-adjust": "auto" },
  },
  "& .react-aria-Header": {
    styles: {
      "font-size": "var(--text-sm)",
      "font-weight": "700",
      color: "var(--fg-muted)",
      padding: "0 var(--spacing-md)",
      "margin-bottom": "var(--spacing-xs)",
    },
  },
};
