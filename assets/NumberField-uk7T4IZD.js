var e=`/* ============================================================
 * AUTO-GENERATED from catalog NumberField — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-NumberField {
  /* Base styles — archetype: default */
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    box-sizing: border-box;
    width: 100%;
    color: var(--fg);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: flex;

  /* Default size */
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-control-m);
  gap: var(--catalog-token-number-field-gap-M, calc(var(--catalog-token-size-height-M) * 1 / 2 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 2));
}

.react-aria-NumberField {
  color: var(--fg-muted);
}

.react-aria-NumberField:where([data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-NumberField[data-size="XS"] {
  font-size: var(--catalog-token-text-2xs);
  border-radius: var(--catalog-token-radius-xs);
  gap: var(--catalog-token-number-field-gap-XS, calc(var(--catalog-token-size-height-XS) * 1 / 2 + calc(var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height)) * -1 / 2));
}

.react-aria-NumberField[data-size="S"] {
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-control-s);
  gap: var(--catalog-token-number-field-gap-S, calc(var(--catalog-token-size-height-S) * 1 / 2 + calc(var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height)) * -1 / 2));
}

.react-aria-NumberField[data-size="M"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-control-m);
  gap: var(--catalog-token-number-field-gap-M, calc(var(--catalog-token-size-height-M) * 1 / 2 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 2));
}

.react-aria-NumberField[data-size="L"] {
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-control-l);
  gap: var(--catalog-token-number-field-gap-L, calc(var(--catalog-token-size-height-L) * 1 / 2 + calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)) * -1 / 2));
}

.react-aria-NumberField[data-size="XL"] {
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-control-xl);
  gap: var(--catalog-token-number-field-gap-XL, calc(var(--catalog-token-size-height-XL) * 1 / 2 + calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)) * -1 / 2));
}

.react-aria-NumberField.react-aria-NumberField {
  color: var(--fg-muted);
}

.react-aria-NumberField.react-aria-NumberField:where([data-disabled]) {
  color: var(--fg-disabled);
  cursor: default;
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-NumberField[data-size="XS"] {
  --nf-btn-size: var(--catalog-token-size-field-button-XS);
}

.react-aria-NumberField[data-size="S"] {
  --nf-btn-size: var(--catalog-token-size-field-button-S);
}

.react-aria-NumberField[data-size="M"] {
  --nf-btn-size: var(--catalog-token-size-field-button-M);
}

.react-aria-NumberField[data-size="L"] {
  --nf-btn-size: var(--catalog-token-size-field-button-L);
}

.react-aria-NumberField[data-size="XL"] {
  --nf-btn-size: var(--catalog-token-size-field-button-XL);
}

.react-aria-NumberField .react-aria-Button {
  flex: 0 0 auto;
  width: var(--nf-btn-size);
  height: var(--nf-btn-size);
  min-height: 0;
  min-width: 0;
}

.react-aria-NumberField[data-label-position="side"] {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
}

.react-aria-NumberField[data-label-position="side"] > :is(.react-aria-Label, .react-aria-FieldLabel) {
  grid-column: 1;
  width: var(--form-label-width);
  align-self: center;
  text-align: var(--form-label-align, start);
  justify-content: var(--form-label-align, start);
}

.react-aria-NumberField[data-label-position="side"] > :not(.react-aria-Label, .react-aria-FieldLabel, .react-aria-FieldError, [slot="description"]) {
  grid-column: 2;
  min-width: 0;
}

.react-aria-NumberField[data-label-position="side"] > .react-aria-FieldError {
  grid-column: 2;
}

.react-aria-NumberField[data-label-position="side"] > [slot="description"] {
  grid-column: 2;
}

.react-aria-NumberField[data-label-align="end"] {
  --form-label-align: end;
}


@media (forced-colors: active) {
  .react-aria-NumberField {
    forced-color-adjust: auto;
  }
}


  .react-aria-NumberField :is(.react-aria-Text[slot="prefix"], .react-aria-Icon[slot="prefix"]) {
    color: var(--field-placeholder);
    flex-shrink: 0;
  }

  .react-aria-NumberField .react-aria-Text[slot="prefix"] {
    width: auto;
  }


  .react-aria-NumberField[data-size="XS"] .react-aria-Text[slot="prefix"] {
    font-size: var(--catalog-token-text-2xs);
    line-height: var(--catalog-token-text-2xs--line-height);
  }

  .react-aria-NumberField[data-size="S"] .react-aria-Text[slot="prefix"] {
    font-size: var(--catalog-token-text-xs);
    line-height: var(--catalog-token-text-xs--line-height);
  }

  .react-aria-NumberField[data-size="M"] .react-aria-Text[slot="prefix"] {
    font-size: var(--catalog-token-text-sm);
    line-height: var(--catalog-token-text-sm--line-height);
  }

  .react-aria-NumberField[data-size="L"] .react-aria-Text[slot="prefix"] {
    font-size: var(--catalog-token-text-base);
    line-height: var(--catalog-token-text-base--line-height);
  }

  .react-aria-NumberField[data-size="XL"] .react-aria-Text[slot="prefix"] {
    font-size: var(--catalog-token-text-lg);
    line-height: var(--catalog-token-text-lg--line-height);
  }


} /* @layer components */`;export{e as default};