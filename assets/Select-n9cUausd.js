var e=`/* ============================================================
 * AUTO-GENERATED from catalog Select — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-Select {
  /* Base styles — archetype: default */
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    box-sizing: border-box;
    width: 100%;
    color: var(--fg);

  /* Default size */
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-control-m);
  gap: var(--catalog-token-select-gap-M, calc(var(--catalog-token-size-height-M) * 1 / 2 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 2));
}

.react-aria-Select[data-size="XS"] {
  font-size: var(--catalog-token-text-2xs);
  border-radius: var(--catalog-token-radius-xs);
  gap: var(--catalog-token-select-gap-XS, calc(var(--catalog-token-size-height-XS) * 1 / 2 + calc(var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height)) * -1 / 2));
}

.react-aria-Select[data-size="S"] {
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-control-s);
  gap: var(--catalog-token-select-gap-S, calc(var(--catalog-token-size-height-S) * 1 / 2 + calc(var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height)) * -1 / 2));
}

.react-aria-Select[data-size="M"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-control-m);
  gap: var(--catalog-token-select-gap-M, calc(var(--catalog-token-size-height-M) * 1 / 2 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 2));
}

.react-aria-Select[data-size="L"] {
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-control-l);
  gap: var(--catalog-token-select-gap-L, calc(var(--catalog-token-size-height-L) * 1 / 2 + calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)) * -1 / 2));
}

.react-aria-Select[data-size="XL"] {
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-control-xl);
  gap: var(--catalog-token-select-gap-XL, calc(var(--catalog-token-size-height-XL) * 1 / 2 + calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)) * -1 / 2));
}

.react-aria-Select.react-aria-Select:where([data-disabled]) {
  color: var(--fg-picker-disabled);
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-Select[data-size="XS"] {
  --select-btn-pad-start: calc(var(--catalog-token-size-height-XS) * 3 / 8);
  --select-btn-pad-end: 2px;
}

.react-aria-Select[data-size="S"] {
  --select-btn-pad-start: calc(var(--catalog-token-size-height-S) * 3 / 8);
  --select-btn-pad-end: 2px;
}

.react-aria-Select[data-size="M"] {
  --select-btn-pad-start: calc(var(--catalog-token-size-height-M) * 3 / 8);
  --select-btn-pad-end: 8px;
}

.react-aria-Select[data-size="L"] {
  --select-btn-pad-start: calc(var(--catalog-token-size-height-L) * 3 / 8);
  --select-btn-pad-end: 8px;
}

.react-aria-Select[data-size="XL"] {
  --select-btn-pad-start: calc(var(--catalog-token-size-height-XL) * 3 / 8);
  --select-btn-pad-end: 16px;
}

.react-aria-Select .react-aria-Button {
  text-align: left;
  width: 100%;
  min-width: 0;
  padding-left: var(--select-btn-pad-start);
  padding-right: var(--select-btn-pad-end);
  gap: var(--spacing-xs);
}

.react-aria-Select[data-size="XS"] {
  --select-glyph-size: calc(var(--catalog-token-size-unit) * 12 / 1);
}

.react-aria-Select[data-size="S"] {
  --select-glyph-size: calc(var(--catalog-token-size-unit) * 14 / 1);
}

.react-aria-Select[data-size="M"] {
  --select-glyph-size: calc(var(--catalog-token-size-unit) * 16 / 1);
}

.react-aria-Select[data-size="L"] {
  --select-glyph-size: calc(var(--catalog-token-size-unit) * 18 / 1);
}

.react-aria-Select[data-size="XL"] {
  --select-glyph-size: calc(var(--catalog-token-size-unit) * 20 / 1);
}

.react-aria-Select .react-aria-Button .react-aria-Icon svg {
  width: var(--select-glyph-size);
  height: var(--select-glyph-size);
}

.react-aria-Select[data-size="XS"] {
  --select-value-font-size: var(--catalog-token-text-2xs);
}

.react-aria-Select[data-size="S"] {
  --select-value-font-size: var(--catalog-token-text-xs);
}

.react-aria-Select[data-size="M"] {
  --select-value-font-size: var(--catalog-token-text-sm);
}

.react-aria-Select[data-size="L"] {
  --select-value-font-size: var(--catalog-token-text-base);
}

.react-aria-Select[data-size="XL"] {
  --select-value-font-size: var(--catalog-token-text-lg);
}

.react-aria-Select .react-aria-SelectValue {
  font-size: var(--select-value-font-size);
  font-weight: 400;
  flex: 1;
  display: flex;
  text-align: left;
  justify-content: flex-start;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}

.react-aria-Select .react-aria-SelectValue:where([data-placeholder]) {
  font-style: normal;
  color: inherit;
  opacity: 1;
}

.react-aria-Select .react-aria-SelectValue [slot="description"] {
  display: none;
}

.react-aria-Popover[data-trigger="Select"][data-catalog-id] {
  padding: 0;
}

.react-aria-Popover[data-trigger="Select"] {
  width: var(--trigger-width);
  min-width: var(--trigger-width);
  max-height: 300px;
  contain: layout style;
  overflow: auto;
}

.react-aria-Popover[data-trigger="Select"] .react-aria-ListBox {
  border: none;
  background: transparent;
  max-height: none;
  min-height: 24px;
}

.react-aria-Select[data-label-position="side"] {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
}

.react-aria-Select[data-label-position="side"] > :is(.react-aria-Label, .react-aria-FieldLabel) {
  grid-column: 1;
  width: var(--form-label-width);
  align-self: center;
  text-align: var(--form-label-align, start);
  justify-content: var(--form-label-align, start);
}

.react-aria-Select[data-label-position="side"] > :not(.react-aria-Label, .react-aria-FieldLabel, .react-aria-FieldError, [slot="description"]) {
  grid-column: 2;
  min-width: 0;
}

.react-aria-Select[data-label-position="side"] > .react-aria-FieldError {
  grid-column: 2;
}

.react-aria-Select[data-label-position="side"] > [slot="description"] {
  grid-column: 2;
}

.react-aria-Select[data-label-align="end"] {
  --form-label-align: end;
}


@media (forced-colors: active) {
  .react-aria-Select {
    forced-color-adjust: auto;
  }
}


} /* @layer components */`;export{e as default};