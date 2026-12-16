var e=`/* ============================================================
 * AUTO-GENERATED from catalog SearchField — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-SearchField {
  /* Base styles — archetype: default */
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    box-sizing: border-box;
    width: 100%;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: flex;

  /* Default size */
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-md);
  gap: var(--catalog-token-search-field-gap-M, calc(var(--catalog-token-size-height-M) * 1 / 2 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 2));
}

.react-aria-SearchField {
  color: var(--fg-muted);
}

.react-aria-SearchField:where([data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-SearchField[data-size="S"] {
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-sm);
  gap: var(--catalog-token-search-field-gap-S, calc(var(--catalog-token-size-height-S) * 1 / 2 + calc(var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height)) * -1 / 2));
}

.react-aria-SearchField[data-size="M"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-md);
  gap: var(--catalog-token-search-field-gap-M, calc(var(--catalog-token-size-height-M) * 1 / 2 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 2));
}

.react-aria-SearchField[data-size="L"] {
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-lg);
  gap: var(--catalog-token-search-field-gap-L, calc(var(--catalog-token-size-height-L) * 1 / 2 + calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)) * -1 / 2));
}

.react-aria-SearchField[data-size="XL"] {
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-xl);
  gap: var(--catalog-token-search-field-gap-XL, calc(var(--catalog-token-size-height-XL) * 1 / 2 + calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)) * -1 / 2));
}

.react-aria-SearchField.react-aria-SearchField {
  color: var(--fg-muted);
}

.react-aria-SearchField.react-aria-SearchField:where([data-disabled]) {
  color: var(--fg-disabled);
  cursor: default;
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-SearchField .react-aria-Input::-webkit-search-cancel-button {
  display: none;
}

.react-aria-SearchField[data-size="XS"] {
  --sf-icon-size: calc(calc(var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height)) * 1 / 1);
}

.react-aria-SearchField[data-size="S"] {
  --sf-icon-size: calc(calc(var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height)) * 1 / 1);
}

.react-aria-SearchField[data-size="M"] {
  --sf-icon-size: calc(calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * 1 / 1);
}

.react-aria-SearchField[data-size="L"] {
  --sf-icon-size: calc(calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)) * 1 / 1);
}

.react-aria-SearchField[data-size="XL"] {
  --sf-icon-size: calc(calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)) * 1 / 1);
}

.react-aria-SearchField .react-aria-Group > .react-aria-Icon {
  flex: 0 0 auto;
  height: auto;
}

.react-aria-SearchField .react-aria-Group > .react-aria-Icon svg {
  width: var(--sf-icon-size);
  height: var(--sf-icon-size);
}

.react-aria-SearchField[data-size="XS"] {
  --sf-cross-size: calc(var(--catalog-token-size-height-XS) * 2 / 5);
}

.react-aria-SearchField[data-size="S"] {
  --sf-cross-size: calc(var(--catalog-token-size-height-S) * 1 / 3);
}

.react-aria-SearchField[data-size="M"] {
  --sf-cross-size: calc(var(--catalog-token-size-height-M) * 1 / 4);
}

.react-aria-SearchField[data-size="L"] {
  --sf-cross-size: calc(var(--catalog-token-size-height-L) * 1 / 4);
}

.react-aria-SearchField[data-size="XL"] {
  --sf-cross-size: calc(var(--catalog-token-size-height-XL) * 1 / 4);
}

.react-aria-SearchField .react-aria-Button .react-aria-Icon svg {
  width: var(--sf-cross-size);
  height: var(--sf-cross-size);
  font-size: var(--sf-cross-size);
}

.react-aria-SearchField[data-size="XS"] {
  --sf-btn-size: calc(var(--catalog-token-size-height-XS) * 1 / 1);
  --sf-btn-height: calc(var(--catalog-token-size-height-XS) * 1 / 1 - 4px);
}

.react-aria-SearchField[data-size="S"] {
  --sf-btn-size: calc(var(--catalog-token-size-height-S) * 1 / 1);
  --sf-btn-height: calc(var(--catalog-token-size-height-S) * 1 / 1 - 4px);
}

.react-aria-SearchField[data-size="M"] {
  --sf-btn-size: calc(var(--catalog-token-size-height-M) * 1 / 1);
  --sf-btn-height: calc(var(--catalog-token-size-height-M) * 1 / 1 - 4px);
}

.react-aria-SearchField[data-size="L"] {
  --sf-btn-size: calc(var(--catalog-token-size-height-L) * 1 / 1);
  --sf-btn-height: calc(var(--catalog-token-size-height-L) * 1 / 1 - 4px);
}

.react-aria-SearchField[data-size="XL"] {
  --sf-btn-size: calc(var(--catalog-token-size-height-XL) * 1 / 1);
  --sf-btn-height: calc(var(--catalog-token-size-height-XL) * 1 / 1 - 4px);
}

.react-aria-SearchField .react-aria-Group > .react-aria-Button {
  flex: 0 0 auto;
  width: var(--sf-btn-size);
  height: var(--sf-btn-height);
  min-height: 0;
  min-width: 0;
}

.react-aria-SearchField[data-label-position="side"] {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
}

.react-aria-SearchField[data-label-position="side"] > :is(.react-aria-Label, .react-aria-FieldLabel) {
  grid-column: 1;
  width: var(--form-label-width);
  align-self: center;
  text-align: var(--form-label-align, start);
  justify-content: var(--form-label-align, start);
}

.react-aria-SearchField[data-label-position="side"] > :not(.react-aria-Label, .react-aria-FieldLabel, .react-aria-FieldError, [slot="description"]) {
  grid-column: 2;
  min-width: 0;
}

.react-aria-SearchField[data-label-position="side"] > .react-aria-FieldError {
  grid-column: 2;
}

.react-aria-SearchField[data-label-position="side"] > [slot="description"] {
  grid-column: 2;
}

.react-aria-SearchField[data-label-align="end"] {
  --form-label-align: end;
}

.react-aria-SearchField[data-empty="true"] .react-aria-Group > .react-aria-Button {
  display: none;
}

.react-aria-SearchField[data-readonly="true"] .react-aria-Group > .react-aria-Button {
  display: none;
}


@media (forced-colors: active) {
  .react-aria-SearchField {
    forced-color-adjust: auto;
  }
}


} /* @layer components */`;export{e as default};