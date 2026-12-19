var e=`/*
 * What \`ListBox.css\` held that no catalog list · option reaches (2026-12-19, ADR-345 — the sheet's catalog part is
 * the ListBox · ListBoxItem rules' \`rootSelectors\`, \`rule/listBoxDom.ts\`).
 *
 * The catalog ListBox has no \`orientation\` · \`layout\` · \`variant\` prop and draws no \`virtualized\` list, so the
 * horizontal · grid layouts, the colour variants and the virtualized list are the non-catalog lists' (the
 * selectors are scoped \`:where(:not([data-catalog-id]))\`, which keeps their specificity — a catalog node's look
 * is its rule's). The selection-check slot (\`.listbox-item-check\`) is the same.
 */

/* The item's own font and line, as lengths (registered — computed on the item, inherited as px): its
 * icon carries its glyph size as its font, so the icon's \`1em\` · \`1lh\` are not the item's. */
@property --lb-item-font {
  syntax: "<length>";
  inherits: true;
  initial-value: 16px;
}
@property --lb-item-line {
  syntax: "<length>";
  inherits: true;
  initial-value: 20px;
}

@layer components {
  /* ========== The non-catalog list's own base ========== */
  .react-aria-ListBox:where(:not([data-catalog-id])) {
    --lb-accent: var(--border);
    --lb-accent-container: var(--accent-subtle);
    --lb-on-accent-container: var(--fg);
    --lb-padding: var(--spacing-xs);
    --lb-gap: var(--spacing-2xs);
    --lb-header-size: var(--text-sm);
    --lb-header-padding: 0 var(--spacing-md);
    --lb-item-padding: var(--spacing) var(--spacing-md);
    --lb-desc-size: var(--text-xs);
    --lb-desc-line-height: var(--text-xs--line-height);
  }

  /* ADR-147: selection-indicator slot — 우측 체크마크(Skia check shape 와 대칭). */
  .react-aria-ListBoxItem:where(:not([data-catalog-id])) .listbox-item-check {
    position: absolute;
    right: var(--spacing-md);
    top: 50%;
    transform: translateY(-50%);
    width: 16px;
    height: 16px;
    color: var(--accent);
    pointer-events: none;
  }

  .react-aria-ListBoxItem:where(:not([data-catalog-id])):has(
      .listbox-item-check
    ) {
    padding-right: calc(var(--spacing-md) + 16px + 6px);
  }

  /* ========== Horizontal & Grid Layouts ========== */
  .react-aria-ListBox:where(
      :not([data-catalog-id])
    )[data-orientation="horizontal"],
  .react-aria-ListBox:where(:not([data-catalog-id]))[data-layout="grid"] {
    flex-direction: row;
    width: fit-content;
    max-width: 100%;
    padding: var(--spacing-xs);
  }

  .react-aria-ListBox:where(
      :not([data-catalog-id])
    )[data-orientation="horizontal"]
    .react-aria-ListBoxItem:where(:not([data-catalog-id])),
  .react-aria-ListBox:where(:not([data-catalog-id]))[data-layout="grid"]
    .react-aria-ListBoxItem:where(:not([data-catalog-id])) {
    position: relative;
    margin: 0;
    padding: var(--spacing-xs);
  }

  .react-aria-ListBox:where(
      :not([data-catalog-id])
    )[data-orientation="horizontal"]
    .react-aria-ListBoxItem:where(:not([data-catalog-id]))
    img,
  .react-aria-ListBox:where(:not([data-catalog-id]))[data-layout="grid"]
    .react-aria-ListBoxItem:where(:not([data-catalog-id]))
    img {
    object-fit: cover;
    aspect-ratio: 1/1;
    max-width: 150px;
    margin-bottom: var(--spacing-xs);
    border-radius: var(--radius-xs);
  }

  /* Grid Layout */
  .react-aria-ListBox:where(:not([data-catalog-id]))[data-layout="grid"] {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: var(--spacing-xs);
    scrollbar-gutter: stable;
  }

  /* Horizontal Grid Layout */
  .react-aria-ListBox:where(
      :not([data-catalog-id])
    )[data-layout="grid"][data-orientation="horizontal"] {
    width: 100%;
    max-width: none;
    display: grid;
    grid-auto-flow: column;
    grid-template-rows: 58px 58px;
    grid-template-columns: none;
    grid-auto-columns: 250px;
    max-height: 200px;
    gap: var(--spacing);
  }

  .react-aria-ListBox:where(
      :not([data-catalog-id])
    )[data-layout="grid"][data-orientation="horizontal"]
    .react-aria-ListBoxItem:where(:not([data-catalog-id])) {
    display: grid;
    grid-template-areas:
      "image ."
      "image title"
      "image description"
      "image .";
    grid-template-columns: auto 1fr;
    grid-template-rows: 1fr auto auto 1fr;
    column-gap: var(--spacing);
  }

  .react-aria-ListBox:where(
      :not([data-catalog-id])
    )[data-layout="grid"][data-orientation="horizontal"]
    .react-aria-ListBoxItem:where(:not([data-catalog-id]))
    img {
    width: 50px;
    height: 50px;
    grid-area: image;
    margin-bottom: 0;
  }

  .react-aria-ListBox:where(
      :not([data-catalog-id])
    )[data-layout="grid"][data-orientation="horizontal"]
    .react-aria-ListBoxItem:where(:not([data-catalog-id]))
    [slot="label"] {
    grid-area: title;
  }

  .react-aria-ListBox:where(
      :not([data-catalog-id])
    )[data-layout="grid"][data-orientation="horizontal"]
    .react-aria-ListBoxItem:where(:not([data-catalog-id]))
    [slot="description"] {
    grid-area: description;
  }

  /* ========== Drag and Drop Styles ========== */
  .react-aria-DropIndicator[data-drop-target] {
    outline: 1px solid var(--accent);
  }

  /* ========== Color Variants ========== */
  .react-aria-ListBox:where(:not([data-catalog-id]))[data-variant="primary"] {
    --lb-accent: var(--accent);
    --lb-accent-container: var(--accent-subtle);
    --lb-on-accent-container: var(--fg);
  }

  .react-aria-ListBox:where(:not([data-catalog-id]))[data-variant="secondary"] {
    --lb-accent: var(--bg-inset);
    --lb-accent-container: var(--bg-inset);
    --lb-on-accent-container: var(--fg-emphasis);
  }

  .react-aria-ListBox:where(:not([data-catalog-id]))[data-variant="tertiary"] {
    --lb-accent: var(--color-purple-600);
    --lb-accent-container: var(--color-purple-100);
    --lb-on-accent-container: var(--fg);
  }

  .react-aria-ListBox:where(:not([data-catalog-id]))[data-variant="error"] {
    --lb-accent: var(--negative);
    --lb-accent-container: var(--negative-subtle);
    --lb-on-accent-container: var(--fg);
  }

  /* ===== Filled Variant ===== */
  .react-aria-ListBox:where(:not([data-catalog-id]))[data-variant="filled"] {
    background: var(--accent-subtle);
    border-color: transparent;
  }

  .react-aria-ListBox:where(:not([data-catalog-id]))[data-variant="filled"]
    .react-aria-ListBoxItem:where(:not([data-catalog-id]))[data-hovered] {
    background: var(--bg-overlay);
  }

  /* ========== Virtualized ListBox Styles ========== */
  .react-aria-ListBox:where(:not([data-catalog-id])).virtualized {
    max-height: none;
    contain: strict;
    will-change: scroll-position;
    scrollbar-gutter: stable;
  }

  .react-aria-ListBox:where(:not([data-catalog-id])).virtualized > div {
    contain: content;
  }

  .react-aria-ListBox:where(:not([data-catalog-id])).virtualized
    .react-aria-ListBoxItem:where(:not([data-catalog-id])) {
    box-sizing: border-box;
    will-change: transform;
    backface-visibility: hidden;
  }

  .react-aria-ListBox:where(:not([data-catalog-id])).virtualized
    .virtualized-loading,
  .react-aria-ListBox:where(:not([data-catalog-id])).virtualized
    .virtualized-error {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    color: var(--fg-muted);
    font-style: italic;
  }

  .react-aria-ListBox:where(:not([data-catalog-id])).virtualized
    .virtualized-error {
    color: var(--negative);
  }
}
`;export{e as default};