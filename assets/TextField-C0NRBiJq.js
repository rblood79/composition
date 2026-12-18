var e=`/* ============================================================
 * AUTO-GENERATED from catalog TextField — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-TextField {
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
  border-radius: var(--catalog-token-radius-control-m);
  gap: var(--catalog-token-text-field-gap-M, calc(var(--catalog-token-size-height-M) * 1 / 2 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 2));
}

.react-aria-TextField {
  color: var(--fg-muted);
}

.react-aria-TextField:where([data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-TextField[data-size="XS"] {
  font-size: var(--catalog-token-text-2xs);
  border-radius: var(--catalog-token-radius-sm);
  gap: var(--catalog-token-text-field-gap-XS, calc(var(--catalog-token-size-height-XS) * 1 / 2 + calc(var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height)) * -1 / 2));
}

.react-aria-TextField[data-size="S"] {
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-control-s);
  gap: var(--catalog-token-text-field-gap-S, calc(var(--catalog-token-size-height-S) * 1 / 2 + calc(var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height)) * -1 / 2));
}

.react-aria-TextField[data-size="M"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-control-m);
  gap: var(--catalog-token-text-field-gap-M, calc(var(--catalog-token-size-height-M) * 1 / 2 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 2));
}

.react-aria-TextField[data-size="L"] {
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-control-l);
  gap: var(--catalog-token-text-field-gap-L, calc(var(--catalog-token-size-height-L) * 1 / 2 + calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)) * -1 / 2));
}

.react-aria-TextField[data-size="XL"] {
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-control-xl);
  gap: var(--catalog-token-text-field-gap-XL, calc(var(--catalog-token-size-height-XL) * 1 / 2 + calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)) * -1 / 2));
}

.react-aria-TextField.react-aria-TextField {
  color: var(--fg-muted);
}

.react-aria-TextField.react-aria-TextField:where([data-disabled]) {
  color: var(--fg-disabled);
  cursor: default;
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-TextField[data-size="XS"] {
  --tf-btn-size: var(--catalog-token-size-field-button-XS);
}

.react-aria-TextField[data-size="S"] {
  --tf-btn-size: var(--catalog-token-size-field-button-S);
}

.react-aria-TextField[data-size="M"] {
  --tf-btn-size: var(--catalog-token-size-field-button-M);
}

.react-aria-TextField[data-size="L"] {
  --tf-btn-size: var(--catalog-token-size-field-button-L);
}

.react-aria-TextField[data-size="XL"] {
  --tf-btn-size: var(--catalog-token-size-field-button-XL);
}

.react-aria-TextField .react-aria-Button {
  flex: 0 0 auto;
  width: var(--tf-btn-size);
  height: var(--tf-btn-size);
  min-height: 0;
  min-width: 0;
}

.react-aria-TextField[data-size="XS"] {
  --tf-glyph-size: calc(var(--catalog-token-size-unit) * 12 / 1);
}

.react-aria-TextField[data-size="S"] {
  --tf-glyph-size: calc(var(--catalog-token-size-unit) * 14 / 1);
}

.react-aria-TextField[data-size="M"] {
  --tf-glyph-size: calc(var(--catalog-token-size-unit) * 16 / 1);
}

.react-aria-TextField[data-size="L"] {
  --tf-glyph-size: calc(var(--catalog-token-size-unit) * 18 / 1);
}

.react-aria-TextField[data-size="XL"] {
  --tf-glyph-size: calc(var(--catalog-token-size-unit) * 20 / 1);
}

.react-aria-TextField .react-aria-Button .react-aria-Icon svg {
  width: var(--tf-glyph-size);
  height: var(--tf-glyph-size);
}

.react-aria-TextField[data-size="S"] {
  --tf-side-label-offset: var(--catalog-token-field-side-label-offset-S, 4px);
}

.react-aria-TextField[data-size="M"] {
  --tf-side-label-offset: var(--catalog-token-field-side-label-offset-M, 7px);
}

.react-aria-TextField[data-size="L"] {
  --tf-side-label-offset: var(--catalog-token-field-side-label-offset-L, 10px);
}

.react-aria-TextField[data-size="XL"] {
  --tf-side-label-offset: var(--catalog-token-field-side-label-offset-XL, 13px);
}

.react-aria-TextField[data-label-position="side"] {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
}

.react-aria-TextField[data-label-position="side"] > :is(.react-aria-Label, .react-aria-FieldLabel) {
  grid-column: 1;
  width: var(--form-label-width);
  align-self: center;
  text-align: var(--form-label-align, start);
  justify-content: var(--form-label-align, start);
}

.react-aria-TextField[data-label-position="side"] > :is(.react-aria-Label, .react-aria-FieldLabel):has(~ .react-aria-TextArea, ~ .react-aria-FieldBox > .react-aria-TextArea) {
  align-self: start;
  margin-top: var(--tf-side-label-offset);
}

.react-aria-TextField[data-label-position="side"] > :not(.react-aria-Label, .react-aria-FieldLabel, .react-aria-FieldError, [slot="description"]) {
  grid-column: 2;
  min-width: 0;
}

.react-aria-TextField[data-label-position="side"] > .react-aria-FieldError {
  grid-column: 2;
}

.react-aria-TextField[data-label-position="side"] > [slot="description"] {
  grid-column: 2;
}

.react-aria-TextField[data-label-align="end"] {
  --form-label-align: end;
}


@media (forced-colors: active) {
  .react-aria-TextField {
    forced-color-adjust: auto;
  }
}


  .react-aria-TextField :is(.react-aria-Text[slot="prefix"], .react-aria-Icon[slot="prefix"]) {
    color: var(--field-placeholder);
    flex-shrink: 0;
  }

  .react-aria-TextField .react-aria-Text[slot="prefix"] {
    width: auto;
  }


  .react-aria-TextField[data-size="XS"] .react-aria-Text[slot="prefix"] {
    font-size: var(--catalog-token-text-2xs);
    line-height: var(--catalog-token-text-2xs--line-height);
  }

  .react-aria-TextField[data-size="S"] .react-aria-Text[slot="prefix"] {
    font-size: var(--catalog-token-text-xs);
    line-height: var(--catalog-token-text-xs--line-height);
  }

  .react-aria-TextField[data-size="M"] .react-aria-Text[slot="prefix"] {
    font-size: var(--catalog-token-text-sm);
    line-height: var(--catalog-token-text-sm--line-height);
  }

  .react-aria-TextField[data-size="L"] .react-aria-Text[slot="prefix"] {
    font-size: var(--catalog-token-text-base);
    line-height: var(--catalog-token-text-base--line-height);
  }

  .react-aria-TextField[data-size="XL"] .react-aria-Text[slot="prefix"] {
    font-size: var(--catalog-token-text-lg);
    line-height: var(--catalog-token-text-lg--line-height);
  }


} /* @layer components */`;export{e as default};