var e=`/* ============================================================
 * AUTO-GENERATED from catalog ListBoxItem — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: simple
 * ============================================================ */

@layer components {

.react-aria-ListBoxItem {
  /* Base styles — archetype: simple */
    display: inline-flex;
    align-items: center;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  position: relative;

  /* Default variant */
  background: transparent;
  color: var(--fg);
  border: none;

  /* Default size */
  height: auto;
  padding: calc((var(--catalog-token-size-height-M) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height) - 2 * var(--border-width-none)) / 2) var(--catalog-token-list-box-item-padding-x-M, calc(var(--catalog-token-size-height-M) * 3 / 8));
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-lg);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 400;
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-M);
  gap: 1px;
  --icon-size: 16px;
}

.react-aria-ListBoxItem:where([data-variant="default"]) {
  background: transparent;
  color: var(--fg);
}

.react-aria-ListBoxItem:where([data-variant="default"][data-hovered]) {
  background: transparent;
}

.react-aria-ListBoxItem:where([data-variant="default"][data-pressed]) {
  background: var(--bg-muted);
}

.react-aria-ListBoxItem:where([data-variant="default"][data-selected]) {
  background: var(--accent);
  color: var(--fg-on-accent);
  border-color: transparent;
}

.react-aria-ListBoxItem:where([data-variant="default"]:is(.react-aria-Popover *)) {
  background: transparent;
  color: var(--fg);
}

.react-aria-ListBoxItem:where([data-variant="default"]:is(.react-aria-Popover *):is([data-focused],[data-focus-within])) {
  background: var(--collection-item-focus);
}

.react-aria-ListBoxItem:where([data-variant="default"]:is(.react-aria-Popover *)[data-disabled]) {
  background: transparent;
}

.react-aria-ListBoxItem:where([data-variant="default"][data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-ListBoxItem[data-size="XS"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-XS) - var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height) - 2 * var(--border-width-none)) / 2) var(--catalog-token-list-box-item-padding-x-XS, calc(var(--catalog-token-size-height-XS) * 3 / 8));
  font-size: var(--catalog-token-text-2xs);
  border-radius: var(--catalog-token-radius-lg);
  line-height: var(--catalog-token-text-2xs--line-height);
  font-weight: 400;
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-XS);
  gap: 1px;
  --icon-size: 16px;
}

.react-aria-ListBoxItem[data-size="S"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-S) - var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height) - 2 * var(--border-width-none)) / 2) var(--catalog-token-list-box-item-padding-x-S, calc(var(--catalog-token-size-height-S) * 3 / 8));
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-lg);
  line-height: var(--catalog-token-text-xs--line-height);
  font-weight: 400;
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-S);
  gap: 1px;
  --icon-size: 16px;
}

.react-aria-ListBoxItem[data-size="M"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-M) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height) - 2 * var(--border-width-none)) / 2) var(--catalog-token-list-box-item-padding-x-M, calc(var(--catalog-token-size-height-M) * 3 / 8));
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-lg);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 400;
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-M);
  gap: 1px;
  --icon-size: 16px;
}

.react-aria-ListBoxItem[data-size="L"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-L) - var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height) - 2 * var(--border-width-none)) / 2) var(--catalog-token-list-box-item-padding-x-L, calc(var(--catalog-token-size-height-L) * 3 / 8));
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-lg);
  line-height: var(--catalog-token-text-base--line-height);
  font-weight: 400;
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-L);
  gap: 1px;
  --icon-size: 16px;
}

.react-aria-ListBoxItem[data-size="XL"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-XL) - var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height) - 2 * var(--border-width-none)) / 2) var(--catalog-token-list-box-item-padding-x-XL, calc(var(--catalog-token-size-height-XL) * 3 / 8));
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-lg);
  line-height: var(--catalog-token-text-lg--line-height);
  font-weight: 400;
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-XL);
  gap: 1px;
  --icon-size: 16px;
}

.react-aria-ListBoxItem.react-aria-ListBoxItem:where(:is(.react-aria-Popover *)[data-size="XS"]) {
  border-radius: var(--catalog-token-radius-sm);
}

.react-aria-ListBoxItem.react-aria-ListBoxItem:where(:is(.react-aria-Popover *)[data-size="S"]) {
  border-radius: var(--catalog-token-radius-control-s);
}

.react-aria-ListBoxItem.react-aria-ListBoxItem:where(:is(.react-aria-Popover *)[data-size="M"]) {
  border-radius: var(--catalog-token-radius-control-m);
}

.react-aria-ListBoxItem.react-aria-ListBoxItem:where(:is(.react-aria-Popover *)[data-size="L"]) {
  border-radius: var(--catalog-token-radius-control-l);
}

.react-aria-ListBoxItem.react-aria-ListBoxItem:where(:is(.react-aria-Popover *)[data-size="XL"]) {
  border-radius: var(--catalog-token-radius-control-xl);
}

.react-aria-ListBoxItem.react-aria-ListBoxItem {
  outline: none;
  cursor: pointer;
}

.react-aria-ListBoxItem.react-aria-ListBoxItem:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-inset-offset);
}

.react-aria-ListBoxItem.react-aria-ListBoxItem:where([data-drop-target]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  background: color-mix(in srgb, var(--accent) 12%, transparent);
}

.react-aria-ListBoxItem.react-aria-ListBoxItem:where([href]) {
  text-decoration: none;
}

.react-aria-ListBoxItem.react-aria-ListBoxItem:where([data-focus-visible][data-selected]) {
  outline-offset: -4px;
}

.react-aria-ListBoxItem.react-aria-ListBoxItem:where([data-focus-visible]:is(.react-aria-Popover *)) {
  outline-offset: var(--focus-ring-offset);
}

.react-aria-ListBoxItem.react-aria-ListBoxItem:where([data-disabled]) {
  pointer-events: none;
  cursor: not-allowed;
}

.react-aria-ListBoxItem.react-aria-ListBoxItem:where(:is(.react-aria-Popover *)) {
  will-change: transform;
  transition: transform 150ms cubic-bezier(0.45, 0, 0.4, 1);
}

.react-aria-ListBoxItem.react-aria-ListBoxItem:where([data-pressed]:is(.react-aria-Popover *)) {
  transform: perspective(max(var(--catalog-press-height, 0px), calc(var(--catalog-press-width, 0px) / 3), 24px)) translate3d(0, 0, -2px);
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-ListBoxItem {
    forced-color-adjust: auto;
  }
}


  .react-aria-ListBoxItem[data-size="XS"] .react-aria-Icon[slot="selection"] {
    width: 16px;
    height: 16px;
    font-size: 16px;
  }

  .react-aria-ListBoxItem[data-size="XS"] .react-aria-Icon[slot="icon"] {
    margin-inline-end: calc(var(--lb-item-font) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch, 0)));
  }

  .react-aria-ListBoxItem[data-size="XS"] .react-aria-Text[slot="label"] {
    font-size: var(--catalog-token-text-2xs);
    line-height: var(--catalog-token-text-2xs--line-height);
    font-weight: 500;
  }

  .react-aria-ListBoxItem[data-size="XS"] .react-aria-Text[slot="description"] {
    font-size: var(--catalog-token-text-2xs);
    line-height: var(--catalog-token-text-2xs--line-height);
  }

  .react-aria-ListBoxItem[data-size="S"] .react-aria-Icon[slot="selection"] {
    width: 16px;
    height: 16px;
    font-size: 16px;
  }

  .react-aria-ListBoxItem[data-size="S"] .react-aria-Icon[slot="icon"] {
    margin-inline-end: calc(var(--lb-item-font) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch, 0)));
  }

  .react-aria-ListBoxItem[data-size="S"] .react-aria-Text[slot="label"] {
    font-size: var(--catalog-token-text-xs);
    line-height: var(--catalog-token-text-xs--line-height);
    font-weight: 500;
  }

  .react-aria-ListBoxItem[data-size="S"] .react-aria-Text[slot="description"] {
    font-size: var(--catalog-token-text-2xs);
    line-height: var(--catalog-token-text-2xs--line-height);
  }

  .react-aria-ListBoxItem[data-size="M"] .react-aria-Icon[slot="selection"] {
    width: 16px;
    height: 16px;
    font-size: 16px;
  }

  .react-aria-ListBoxItem[data-size="M"] .react-aria-Icon[slot="icon"] {
    margin-inline-end: calc(var(--lb-item-font) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch, 0)));
  }

  .react-aria-ListBoxItem[data-size="M"] .react-aria-Text[slot="label"] {
    font-size: var(--catalog-token-text-sm);
    line-height: var(--catalog-token-text-sm--line-height);
    font-weight: 500;
  }

  .react-aria-ListBoxItem[data-size="M"] .react-aria-Text[slot="description"] {
    font-size: var(--catalog-token-text-xs);
    line-height: var(--catalog-token-text-xs--line-height);
  }

  .react-aria-ListBoxItem[data-size="L"] .react-aria-Icon[slot="selection"] {
    width: 19.2px;
    height: 19.2px;
    font-size: 19.2px;
  }

  .react-aria-ListBoxItem[data-size="L"] .react-aria-Icon[slot="icon"] {
    margin-inline-end: calc(var(--lb-item-font) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch, 0)));
  }

  .react-aria-ListBoxItem[data-size="L"] .react-aria-Text[slot="label"] {
    font-size: var(--catalog-token-text-base);
    line-height: var(--catalog-token-text-base--line-height);
    font-weight: 500;
  }

  .react-aria-ListBoxItem[data-size="L"] .react-aria-Text[slot="description"] {
    font-size: var(--catalog-token-text-sm);
    line-height: var(--catalog-token-text-sm--line-height);
  }

  .react-aria-ListBoxItem[data-size="XL"] .react-aria-Icon[slot="selection"] {
    width: 22.4px;
    height: 22.4px;
    font-size: 22.4px;
  }

  .react-aria-ListBoxItem[data-size="XL"] .react-aria-Icon[slot="icon"] {
    margin-inline-end: calc(var(--lb-item-font) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch, 0)));
  }

  .react-aria-ListBoxItem[data-size="XL"] .react-aria-Text[slot="label"] {
    font-size: var(--catalog-token-text-lg);
    line-height: var(--catalog-token-text-lg--line-height);
    font-weight: 500;
  }

  .react-aria-ListBoxItem[data-size="XL"] .react-aria-Text[slot="description"] {
    font-size: var(--catalog-token-text-base);
    line-height: var(--catalog-token-text-base--line-height);
  }


  .react-aria-ListBoxItem {
    transition: all 150ms ease;
    forced-color-adjust: none;
    --lb-item-font: 1em;
    --lb-item-line: 1lh;
  }

  .react-aria-ListBoxItem[data-dragging] {
    opacity: 0.6;
  }

  .react-aria-ListBoxItem [slot="label"] {
    font-weight: 600;
    color: inherit;
  }

  .react-aria-ListBoxItem [slot="description"] {
    font-size: var(--lb-desc-size, var(--catalog-token-text-xs));
    line-height: var(--lb-desc-line-height, var(--catalog-token-text-xs--line-height));
    color: var(--fg-muted);
  }

  .react-aria-ListBoxItem [slot="icon"] {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--lb-icon-size, var(--lb-item-line));
    height: var(--lb-icon-size, var(--lb-item-line));
    color: inherit;
    pointer-events: none;
  }

  .react-aria-ListBoxItem [slot="icon"] > svg {
    width: 100%;
    height: 100%;
  }

  .react-aria-ListBoxItem:not([data-selection-mark]):has(> [slot="icon"]) {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-content: center;
    align-items: center;
    column-gap: 0;
  }

  .react-aria-ListBoxItem:not([data-selection-mark]):has(> [slot="icon"]) > [slot="icon"] {
    grid-area: 1 / 1;
  }

  .react-aria-ListBoxItem:not([data-selection-mark]):has(> [slot="icon"]) > :not([slot="icon"]) {
    grid-column: 2;
  }


} /* @layer components */`;export{e as default};