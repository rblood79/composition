var e=`/* ============================================================
 * AUTO-GENERATED from catalog GridListItem — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-GridListItem {
  /* Base styles — archetype: default */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: grid;
  position: relative;

  /* Default variant */
  background: transparent;
  color: var(--fg);
  border: var(--border-width-none) solid var(--border);

  /* Default size */
  height: auto;
  padding: var(--spacing-sm) var(--spacing-md);
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-sm--line-height);
  border-width: var(--border-width-none);
  min-height: 40px;
  gap: 2px;
}

.react-aria-GridListItem:where([data-variant="default"]) {
  background: transparent;
}

.react-aria-GridListItem:where([data-variant="default"][data-hovered]) {
  background: var(--bg-muted);
}

.react-aria-GridListItem:where([data-variant="default"][data-pressed]) {
  background: var(--bg-muted);
}

.react-aria-GridListItem:where([data-variant="default"][data-selected]) {
  background: var(--accent-subtle);
}

.react-aria-GridListItem:where([data-variant="quiet"]) {
  background: transparent;
}

.react-aria-GridListItem:where([data-variant="quiet"][data-hovered]) {
  background: var(--bg-muted);
}

.react-aria-GridListItem:where([data-variant="quiet"][data-pressed]) {
  background: var(--neutral-hover);
}

.react-aria-GridListItem:where([data-variant="quiet"][data-selected]) {
  background: transparent;
}

.react-aria-GridListItem:where([data-variant="default"]) {
  color: var(--fg);
}

.react-aria-GridListItem:where([data-variant="default"][data-selected]) {
  color: inherit;
}

.react-aria-GridListItem:where([data-variant="default"][data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-GridListItem:where([data-variant="quiet"]) {
  color: var(--fg);
}

.react-aria-GridListItem:where([data-variant="quiet"][data-selected]) {
  color: inherit;
}

.react-aria-GridListItem:where([data-variant="quiet"][data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-GridListItem:where([data-variant="default"]) {
  border-color: var(--border);
}

.react-aria-GridListItem:where([data-variant="default"][data-selected]) {
  border-color: transparent;
}

.react-aria-GridListItem:where([data-variant="quiet"]) {
  border-color: var(--border);
}

.react-aria-GridListItem:where([data-variant="quiet"][data-selected]) {
  border-color: transparent;
}

.react-aria-GridListItem.react-aria-GridListItem {
  outline: none;
  cursor: default;
}

.react-aria-GridListItem.react-aria-GridListItem:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-inset-offset);
}

.react-aria-GridListItem.react-aria-GridListItem:where([data-disabled]) {
  pointer-events: none;
  cursor: not-allowed;
}

.react-aria-GridListItem.react-aria-GridListItem:where([data-drop-target])::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 5;
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-inset-offset);
  background: var(--accent-subtle);
}

.react-aria-GridListItem.react-aria-GridListItem .react-aria-Button[slot="drag"]:where([data-focus-visible]) {
  border-radius: var(--catalog-token-radius-sm);
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-GridListItem {
    forced-color-adjust: auto;
  }
}


  .react-aria-GridListItem[data-size="M"] .react-aria-Image {
    margin-right: var(--spacing-sm);
  }

  .react-aria-GridListItem[data-size="M"] .react-aria-Icon {
    margin-right: var(--spacing-sm);
  }

  .react-aria-GridListItem[data-size="M"] .react-aria-CheckboxField[slot="selection"] {
    margin-right: var(--spacing-sm);
  }

  .react-aria-GridListItem[data-size="M"] .react-aria-Checkbox[slot="selection"] {
    margin-right: var(--spacing-sm);
  }


  .react-aria-GridListItem {
    grid-template-columns: auto auto minmax(0, 1fr);
    align-items: center;
    column-gap: 0;
    width: 100%;
    border-bottom: 1px solid var(--border);
    -webkit-tap-highlight-color: transparent;
  }

  .react-aria-GridListItem[data-dragging] {
    opacity: 0.6;
  }

  .react-aria-GridListItem[data-href] {
    cursor: pointer;
  }

  .react-aria-GridListItem .react-aria-Image {
    grid-column: 2;
    grid-row: 1 / 3;
    background: var(--bg-muted);
    width: 32px;
    height: 32px;
    border-radius: var(--catalog-token-radius-sm);
    object-fit: cover;
    -webkit-user-drag: none;
    -webkit-touch-callout: none;
  }

  .react-aria-GridListItem .react-aria-Icon {
    grid-column: 2;
    grid-row: 1 / 3;
  }

  .react-aria-GridListItem .react-aria-CheckboxField[slot="selection"] {
    grid-column: 1;
    grid-row: 1 / 3;
  }

  .react-aria-GridListItem .react-aria-Checkbox[slot="selection"] {
    grid-column: 1;
    grid-row: 1 / 3;
  }

  .react-aria-GridListItem .react-aria-Text {
    grid-column: 3;
    color: inherit;
    font-size: inherit;
    line-height: inherit;
  }

  .react-aria-GridListItem .react-aria-Text[slot="description"] {
    grid-row: 2;
    font-size: var(--catalog-token-text-xs);
    line-height: var(--catalog-token-text-xs--line-height);
  }

  .react-aria-GridListItem .react-aria-Button[slot="drag"] {
    all: unset;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--fg);
  }


} /* @layer components */`;export{e as default};