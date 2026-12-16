var e=`/* ============================================================
 * AUTO-GENERATED from catalog CheckboxGroup — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-CheckboxGroup {
  /* Base styles — archetype: default */
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    box-sizing: border-box;
    color: var(--fg);
    --cb-items-gap: calc(var(--catalog-token-size-height-M) * 1 / 1 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 1);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: flex;

  /* Default size */
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
  gap: 12px;
}

.react-aria-CheckboxGroup {
  color: var(--fg-muted);
}

.react-aria-CheckboxGroup:where([data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-CheckboxGroup[data-size="S"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  gap: 8px;
}

.react-aria-CheckboxGroup[data-size="M"] {
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
  gap: 12px;
}

.react-aria-CheckboxGroup[data-size="L"] {
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-none);
  gap: 16px;
}

.react-aria-CheckboxGroup[data-size="XL"] {
  font-size: var(--catalog-token-text-xl);
  border-radius: var(--catalog-token-radius-none);
  gap: 20px;
}

.react-aria-CheckboxGroup.react-aria-CheckboxGroup {
  color: var(--fg-muted);
}

.react-aria-CheckboxGroup.react-aria-CheckboxGroup:where([data-disabled]) {
  color: var(--fg-disabled);
  cursor: default;
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-CheckboxGroup[data-size="S"] {
  --cb-items-gap: calc(var(--catalog-token-size-height-S) * 1 / 1 + calc(var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height)) * -1 / 1);
}

.react-aria-CheckboxGroup[data-size="L"] {
  --cb-items-gap: calc(var(--catalog-token-size-height-L) * 1 / 1 + calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)) * -1 / 1);
}

.react-aria-CheckboxGroup[data-size="XL"] {
  --cb-items-gap: calc(var(--catalog-token-size-height-XL) * 1 / 1 + calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)) * -1 / 1);
}

.react-aria-CheckboxGroup[data-label-position="side"] {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
}

.react-aria-CheckboxGroup[data-label-position="side"] > :is(.react-aria-Label, .react-aria-FieldLabel) {
  grid-column: 1;
  width: var(--form-label-width);
  text-align: var(--form-label-align, start);
  justify-content: var(--form-label-align, start);
}

.react-aria-CheckboxGroup[data-label-position="side"] > :not(.react-aria-Label, .react-aria-FieldLabel, .react-aria-FieldError, [slot="description"]) {
  grid-column: 2;
  min-width: 0;
}

.react-aria-CheckboxGroup[data-label-position="side"] > .react-aria-FieldError {
  grid-column: 2;
}

.react-aria-CheckboxGroup[data-label-position="side"] > [slot="description"] {
  grid-column: 2;
}

.react-aria-CheckboxGroup[data-label-align="end"] {
  --form-label-align: end;
}

.react-aria-CheckboxGroup[data-orientation="vertical"] .checkbox-items {
  display: flex;
  flex-direction: column;
  gap: var(--cb-items-gap);
}

.react-aria-CheckboxGroup[data-orientation="horizontal"] .checkbox-items {
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
  row-gap: var(--cb-items-gap);
  column-gap: var(--spacing-lg);
}


@media (forced-colors: active) {
  .react-aria-CheckboxGroup {
    forced-color-adjust: auto;
  }
}


  .react-aria-CheckboxGroup[data-size="S"] .react-aria-Checkbox {
    font-size: var(--catalog-token-text-sm);
    line-height: var(--catalog-token-text-xs--line-height);
  }

  .react-aria-CheckboxGroup[data-size="M"] .react-aria-Checkbox {
    font-size: var(--catalog-token-text-base);
    line-height: var(--catalog-token-text-sm--line-height);
  }

  .react-aria-CheckboxGroup[data-size="L"] .react-aria-Checkbox {
    font-size: var(--catalog-token-text-lg);
    line-height: var(--catalog-token-text-base--line-height);
  }

  .react-aria-CheckboxGroup[data-size="XL"] .react-aria-Checkbox {
    font-size: var(--catalog-token-text-xl);
    line-height: var(--catalog-token-text-lg--line-height);
  }


} /* @layer components */`;export{e as default};