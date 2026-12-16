var e=`/* ============================================================
 * AUTO-GENERATED from catalog Cascader — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-Cascader {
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
  gap: var(--catalog-token-cascader-gap-M, calc(var(--catalog-token-size-height-M) * 1 / 2 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 2));
}

.react-aria-Cascader[data-size="XS"] {
  font-size: var(--catalog-token-text-2xs);
  border-radius: var(--catalog-token-radius-xs);
  gap: var(--catalog-token-cascader-gap-XS, calc(var(--catalog-token-size-height-XS) * 1 / 2 + calc(var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height)) * -1 / 2));
}

.react-aria-Cascader[data-size="S"] {
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-control-s);
  gap: var(--catalog-token-cascader-gap-S, calc(var(--catalog-token-size-height-S) * 1 / 2 + calc(var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height)) * -1 / 2));
}

.react-aria-Cascader[data-size="M"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-control-m);
  gap: var(--catalog-token-cascader-gap-M, calc(var(--catalog-token-size-height-M) * 1 / 2 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 2));
}

.react-aria-Cascader[data-size="L"] {
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-control-l);
  gap: var(--catalog-token-cascader-gap-L, calc(var(--catalog-token-size-height-L) * 1 / 2 + calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)) * -1 / 2));
}

.react-aria-Cascader[data-size="XL"] {
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-control-xl);
  gap: var(--catalog-token-cascader-gap-XL, calc(var(--catalog-token-size-height-XL) * 1 / 2 + calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)) * -1 / 2));
}

.react-aria-Cascader.react-aria-Cascader:where([data-disabled]) {
  color: var(--fg-picker-disabled);
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-Cascader[data-size="XS"] {
  --cascader-btn-pad-start: calc(var(--catalog-token-size-height-XS) * 3 / 8);
  --cascader-btn-pad-end: 2px;
}

.react-aria-Cascader[data-size="S"] {
  --cascader-btn-pad-start: calc(var(--catalog-token-size-height-S) * 3 / 8);
  --cascader-btn-pad-end: 2px;
}

.react-aria-Cascader[data-size="M"] {
  --cascader-btn-pad-start: calc(var(--catalog-token-size-height-M) * 3 / 8);
  --cascader-btn-pad-end: 8px;
}

.react-aria-Cascader[data-size="L"] {
  --cascader-btn-pad-start: calc(var(--catalog-token-size-height-L) * 3 / 8);
  --cascader-btn-pad-end: 8px;
}

.react-aria-Cascader[data-size="XL"] {
  --cascader-btn-pad-start: calc(var(--catalog-token-size-height-XL) * 3 / 8);
  --cascader-btn-pad-end: 16px;
}

.react-aria-Cascader .react-aria-Button {
  text-align: left;
  width: 100%;
  min-width: 0;
  padding-left: var(--cascader-btn-pad-start);
  padding-right: var(--cascader-btn-pad-end);
  gap: var(--spacing-xs);
}

.react-aria-Cascader[data-size="XS"] {
  --cascader-glyph-size: calc(var(--catalog-token-size-unit) * 12 / 1);
}

.react-aria-Cascader[data-size="S"] {
  --cascader-glyph-size: calc(var(--catalog-token-size-unit) * 14 / 1);
}

.react-aria-Cascader[data-size="M"] {
  --cascader-glyph-size: calc(var(--catalog-token-size-unit) * 16 / 1);
}

.react-aria-Cascader[data-size="L"] {
  --cascader-glyph-size: calc(var(--catalog-token-size-unit) * 18 / 1);
}

.react-aria-Cascader[data-size="XL"] {
  --cascader-glyph-size: calc(var(--catalog-token-size-unit) * 20 / 1);
}

.react-aria-Cascader .react-aria-Button .react-aria-Icon svg {
  width: var(--cascader-glyph-size);
  height: var(--cascader-glyph-size);
}

.react-aria-Cascader[data-size="XS"] {
  --cascader-value-font-size: var(--catalog-token-text-2xs);
}

.react-aria-Cascader[data-size="S"] {
  --cascader-value-font-size: var(--catalog-token-text-xs);
}

.react-aria-Cascader[data-size="M"] {
  --cascader-value-font-size: var(--catalog-token-text-sm);
}

.react-aria-Cascader[data-size="L"] {
  --cascader-value-font-size: var(--catalog-token-text-base);
}

.react-aria-Cascader[data-size="XL"] {
  --cascader-value-font-size: var(--catalog-token-text-lg);
}

.react-aria-Cascader .react-aria-SelectValue {
  font-size: var(--cascader-value-font-size);
  font-weight: 400;
  flex: 1;
  display: flex;
  text-align: left;
  justify-content: flex-start;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}

.react-aria-Cascader .react-aria-SelectValue:where([data-placeholder]) {
  font-style: normal;
  color: inherit;
  opacity: 1;
}

.react-aria-Cascader .react-aria-SelectValue [slot="description"] {
  display: none;
}

.react-aria-Popover[data-trigger="Cascader"] {
  width: var(--trigger-width);
  min-width: var(--trigger-width);
  contain: layout style;
  overflow: hidden;
  gap: var(--spacing-sm);
}

.react-aria-Popover[data-trigger="Cascader"] .react-aria-Dialog {
  display: contents;
}

.react-aria-Popover[data-trigger="Cascader"] .react-aria-CascaderItem:where([data-hovered]:not([data-disabled])) {
  background: var(--collection-item-focus);
}

.react-aria-Popover[data-trigger="Cascader"] .react-aria-CascaderItem[data-level] {
  padding-inline-start: calc((var(--tree-item-level, 1) - 1) * var(--spacing-md) + var(--spacing-sm));
}

.react-aria-Popover[data-trigger="Cascader"] .react-aria-CascaderItem .react-aria-Button[slot="chevron"] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  grid-column: 2;
  min-height: 0;
  min-width: 0;
  height: auto;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  outline: none;
}

.react-aria-Popover[data-trigger="Cascader"] .react-aria-CascaderItem[data-expanded] .react-aria-Button[slot="chevron"] .react-aria-Icon {
  transform: rotate(90deg);
}

.react-aria-Popover[data-trigger="Cascader"] [slot="back"][data-cascader-top] {
  display: none !important;
}

.react-aria-Popover[data-trigger="Cascader"] .react-aria-CascaderItem:not([data-has-child-items]) .react-aria-Button[slot="chevron"] {
  visibility: hidden;
}

.react-aria-Popover[data-trigger="Cascader"]:has([data-cascader-results]) :is(.react-aria-Breadcrumbs, [slot="back"]) {
  display: none !important;
}

.react-aria-CascaderItem .react-aria-Text[slot="label"] {
  color: inherit;
}

.react-aria-Cascader[data-label-position="side"] {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
}

.react-aria-Cascader[data-label-position="side"] > :is(.react-aria-Label, .react-aria-FieldLabel) {
  grid-column: 1;
  width: var(--form-label-width);
  align-self: center;
  text-align: var(--form-label-align, start);
  justify-content: var(--form-label-align, start);
}

.react-aria-Cascader[data-label-position="side"] > :not(.react-aria-Label, .react-aria-FieldLabel, .react-aria-FieldError, [slot="description"]) {
  grid-column: 2;
  min-width: 0;
}

.react-aria-Cascader[data-label-position="side"] > .react-aria-FieldError {
  grid-column: 2;
}

.react-aria-Cascader[data-label-position="side"] > [slot="description"] {
  grid-column: 2;
}

.react-aria-Cascader[data-label-align="end"] {
  --form-label-align: end;
}


@media (forced-colors: active) {
  .react-aria-Cascader {
    forced-color-adjust: auto;
  }
}


} /* @layer components */`;export{e as default};