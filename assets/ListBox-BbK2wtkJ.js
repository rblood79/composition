var e=`/* ============================================================
 * AUTO-GENERATED from catalog ListBox — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: collection
 * ============================================================ */

@layer components {

.react-aria-ListBox {
  /* Base styles — archetype: collection */
    display: flex;
    flex-direction: column;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  background: var(--container-bg, var(--page-background, var(--bg)));
  color: var(--fg);
  border: var(--border-width-hairline) solid var(--border);
  border-radius: var(--catalog-token-radius-xl);
  padding: var(--spacing-xs);
  gap: 0px;
  width: 100%;
  outline: none;
  display: flex;
  flex-direction: column;

  /* Default size */
  height: auto;
  font-size: var(--catalog-token-text-sm);
}

.react-aria-ListBox[data-size="XS"] {
  height: auto;
  font-size: var(--catalog-token-text-2xs);
}

.react-aria-ListBox[data-size="S"] {
  height: auto;
  font-size: var(--catalog-token-text-xs);
}

.react-aria-ListBox[data-size="M"] {
  height: auto;
  font-size: var(--catalog-token-text-sm);
}

.react-aria-ListBox[data-size="L"] {
  height: auto;
  font-size: var(--catalog-token-text-base);
}

.react-aria-ListBox[data-size="XL"] {
  height: auto;
  font-size: var(--catalog-token-text-lg);
}

.react-aria-ListBox.react-aria-ListBox:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-ListBox.react-aria-ListBox:where([data-focus-visible]) {
  outline-offset: var(--focus-ring-offset);
}

.react-aria-ListBox.react-aria-ListBox:where([data-disabled]) {
  opacity: 0.38;
}

.react-aria-ListBox.react-aria-ListBox:where([data-disabled]) {
  cursor: not-allowed;
}

.react-aria-ListBox.react-aria-ListBox:where([data-disabled]) {
  pointer-events: none;
}

.react-aria-ListBox.react-aria-ListBox:where([data-drop-target]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-ListBox.react-aria-ListBox:where([data-drop-target]) {
  outline-offset: -1px;
}

.react-aria-ListBox.react-aria-ListBox:where(:is(.react-aria-Popover *)) {
  display: block;
}

.react-aria-ListBox.react-aria-ListBox:where(:is(.react-aria-Popover *)) {
  overflow: auto;
}

.react-aria-ListBox.react-aria-ListBox:where(:is(.react-aria-Popover *)) {
  border: none;
}

.react-aria-ListBox.react-aria-ListBox:where(:is(.react-aria-Popover *)) {
  padding: var(--spacing-sm);
}

.react-aria-ListBox.react-aria-ListBox:where(:is(.react-aria-Popover *)) {
  background: transparent;
}

.react-aria-ListBox.react-aria-ListBox:where([data-drop-target]) {
  background: color-mix(in srgb, var(--accent) 8%, transparent);
}

.react-aria-ListBox.react-aria-ListBox:where(:is(.react-aria-Popover *)) {
  border-radius: inherit;
}

.react-aria-ListBox.react-aria-ListBox:where(:is(.react-aria-Popover *)[data-empty]) {
  min-height: var(--spacing-2xl);
}

.react-aria-ListBox.react-aria-ListBox:where(:is(.react-aria-Popover *)[data-catalog-id]) {
  --lb-control-h: var(--catalog-token-size-height-M);
}

.react-aria-ListBox.react-aria-ListBox:where(:is(.react-aria-Popover *)[data-catalog-id][data-size="XS"]) {
  --lb-control-h: var(--catalog-token-size-height-XS);
}

.react-aria-ListBox.react-aria-ListBox:where(:is(.react-aria-Popover *)[data-catalog-id][data-size="S"]) {
  --lb-control-h: var(--catalog-token-size-height-S);
}

.react-aria-ListBox.react-aria-ListBox:where(:is(.react-aria-Popover *)[data-catalog-id][data-size="L"]) {
  --lb-control-h: var(--catalog-token-size-height-L);
}

.react-aria-ListBox.react-aria-ListBox:where(:is(.react-aria-Popover *)[data-catalog-id][data-size="XL"]) {
  --lb-control-h: var(--catalog-token-size-height-XL);
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-ListBox {
    forced-color-adjust: auto;
  }
}


  .react-aria-ListBox[data-size="XS"] .react-aria-Separator {
    margin: 5px 7.5px;
  }

  .react-aria-ListBox[data-size="S"] .react-aria-Separator {
    margin: 5px 9px;
  }

  .react-aria-ListBox[data-size="M"] .react-aria-Separator {
    margin: 5px 12px;
  }

  .react-aria-ListBox[data-size="L"] .react-aria-Separator {
    margin: 5px 15px;
  }

  .react-aria-ListBox[data-size="XL"] .react-aria-Separator {
    margin: 5px 18px;
  }


  .react-aria-ListBox {
    --lb-accent: var(--border);
    --lb-accent-container: var(--accent-subtle);
    --lb-on-accent-container: var(--fg);
    --lb-padding: var(--spacing-xs);
    --lb-gap: var(--spacing-2xs);
    --lb-header-size: var(--catalog-token-text-sm);
    --lb-header-padding: 0 var(--spacing-md);
    --lb-item-padding: var(--spacing) var(--spacing-md);
    --lb-desc-size: var(--catalog-token-text-xs);
    --lb-desc-line-height: var(--catalog-token-text-xs--line-height);
  }

  @media (forced-colors: active) {
    .react-aria-ListBox {
      forced-color-adjust: auto;
    }
  }

  .react-aria-ListBox .react-aria-Header {
    font-size: var(--catalog-token-text-sm);
    font-weight: 700;
    color: var(--fg-muted);
    padding: 0 var(--spacing-md);
    margin-bottom: var(--spacing-xs);
  }

  .react-aria-ListBox:not(.react-aria-Popover *) .react-aria-ListBoxItem {
    flex-shrink: 0;
    --listbox-separator: var(--border);
  }

  .react-aria-ListBox:not(.react-aria-Popover *) .react-aria-ListBoxItem:not(:last-child)::after {
    content: '';
    display: block;
    position: absolute;
    bottom: 0;
    inset-inline: calc(var(--spacing-xl) / 2);
    border-bottom: var(--border-width-hairline) solid var(--listbox-separator);
  }

  .react-aria-ListBox:not(.react-aria-Popover *) .react-aria-ListBoxItem[data-selected] {
    --listbox-separator: transparent;
  }

  .react-aria-ListBox:not(.react-aria-Popover *) .react-aria-ListBoxItem[data-selected]:has(+ [data-selected]) {
    --listbox-separator: color-mix(in srgb, var(--fg-on-accent) 30%, transparent);
    border-end-start-radius: 0;
    border-end-end-radius: 0;
  }

  .react-aria-ListBox:not(.react-aria-Popover *) .react-aria-ListBoxItem[data-selected] + [data-selected] {
    border-start-start-radius: 0;
    border-start-end-radius: 0;
  }

  .react-aria-ListBox:not(.react-aria-Popover *) .react-aria-ListBoxItem[data-focus-visible] {
    outline: var(--focus-ring-width) solid var(--focus-ring);
    outline-offset: var(--focus-ring-inset-offset);
    z-index: 2;
  }

  .react-aria-ListBox:not(.react-aria-Popover *) .react-aria-ListBoxItem[data-selected][data-focus-visible] {
    outline-color: var(--fg-on-accent);
    outline-offset: -4px;
  }

  .react-aria-ListBox:not(.react-aria-Popover *) .react-aria-ListBoxItem[data-selected][data-pressed] {
    background: var(--accent-pressed);
  }

  .react-aria-ListBox:not(.react-aria-Popover *) .react-aria-ListBoxItem [slot="label"] {
    font-weight: 500;
    color: inherit;
  }

  .react-aria-ListBox:not(.react-aria-Popover *) .react-aria-ListBoxItem [slot="description"] {
    color: inherit;
  }

  .react-aria-ListBox:not(.react-aria-Popover *) .react-aria-ListBoxItem:not([data-selected]) [slot="description"] {
    color: var(--fg-muted);
  }

  .react-aria-ListBox:not(.react-aria-Popover *) .react-aria-ListBoxItem[data-disabled] [slot="description"] {
    color: var(--fg-disabled);
  }

  .react-aria-ListBox:not(.react-aria-Popover *) .react-aria-ListBoxSection .react-aria-Header {
    display: block;
    position: sticky;
    top: calc(-1 * var(--border-width-hairline));
    z-index: 2;
    margin: 0;
    font-size: var(--catalog-token-text-xs);
    font-weight: 600;
    color: var(--fg);
    padding: var(--spacing-xs) var(--spacing-lg);
    background: var(--bg-overlay);
  }

  .react-aria-ListBox[data-catalog-id]:is(.react-aria-Popover *) .react-aria-ListBoxItem {
    min-height: var(--lb-control-h);
    padding-top: calc((var(--lb-control-h) - 1lh) / 2);
    padding-bottom: calc((var(--lb-control-h) - 1lh) / 2);
  }

  .react-aria-ListBox[data-catalog-id]:is(.react-aria-Popover *) .react-aria-Header {
    box-sizing: border-box;
    min-height: var(--lb-control-h);
    padding: calc((var(--lb-control-h) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) / 2) calc(var(--lb-control-h) * 3 / 8);
    font-size: var(--catalog-token-text-sm);
    line-height: var(--catalog-token-text-sm--line-height);
    font-weight: 700;
    background: transparent;
    border-block: 0;
  }

  .react-aria-ListBox:is(.react-aria-Popover *) .react-aria-ListBoxItem {
    font-weight: 500;
  }

  .react-aria-ListBox:is(.react-aria-Popover *) .react-aria-ListBoxItem:not([data-selection-mark]) {
    padding: calc((var(--spacing-2xl) - 1lh) / 2) var(--spacing-md) calc((var(--spacing-2xl) - 1lh) / 2) var(--spacing-xl);
  }

  .react-aria-ListBox:is(.react-aria-Popover *) .react-aria-ListBoxItem[data-selected]:not([data-selection-mark])::before {
    content: '';
    position: absolute;
    top: 50%;
    left: var(--spacing-xs);
    translate: 0 -50%;
    width: var(--spacing-lg);
    height: var(--spacing-lg);
    background: currentColor;
    mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E") center / contain no-repeat;
  }

  .react-aria-ListBox:is(.react-aria-Popover *) .react-aria-ListBoxItem[data-selection-mark] > .react-aria-Icon:not([slot]) {
    position: absolute;
    top: 50%;
    left: var(--spacing-xs);
    translate: 0 -50%;
    width: var(--spacing-lg);
    height: var(--spacing-lg);
  }

  .react-aria-ListBox:is(.react-aria-Popover *) .react-aria-ListBoxItem [slot="label"] {
    font-weight: 500;
    color: inherit;
  }

  .react-aria-ListBox:is(.react-aria-Popover *) .react-aria-ListBoxItem [slot="description"] {
    color: var(--fg-muted);
  }

  .react-aria-ListBox:is(.react-aria-Popover *) .react-aria-ListBoxItem[data-disabled] [slot="description"] {
    color: var(--fg-disabled);
  }

  .react-aria-ListBox:is(.react-aria-Popover *) .react-aria-Header {
    display: block;
    margin: 0;
    font-size: var(--catalog-token-text-xs);
    font-weight: 600;
    color: var(--fg);
    padding: var(--spacing-xs) var(--spacing-lg) var(--spacing-xs) calc(var(--spacing-xl) + var(--spacing-xs));
    background: var(--bg-overlay);
    border-block: var(--border-width-hairline) solid var(--border);
  }


} /* @layer components */`;export{e as default};