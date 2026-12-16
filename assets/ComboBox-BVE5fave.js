var e=`/* ============================================================
 * AUTO-GENERATED from catalog ComboBox — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-ComboBox {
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
  gap: var(--catalog-token-combo-box-gap-M, calc(var(--catalog-token-size-height-M) * 1 / 2 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 2));
}

.react-aria-ComboBox {
  color: var(--fg-muted);
}

.react-aria-ComboBox:where([data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-ComboBox[data-size="XS"] {
  font-size: var(--catalog-token-text-2xs);
  border-radius: var(--catalog-token-radius-xs);
  gap: var(--catalog-token-combo-box-gap-XS, calc(var(--catalog-token-size-height-XS) * 1 / 2 + calc(var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height)) * -1 / 2));
}

.react-aria-ComboBox[data-size="S"] {
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-control-s);
  gap: var(--catalog-token-combo-box-gap-S, calc(var(--catalog-token-size-height-S) * 1 / 2 + calc(var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height)) * -1 / 2));
}

.react-aria-ComboBox[data-size="M"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-control-m);
  gap: var(--catalog-token-combo-box-gap-M, calc(var(--catalog-token-size-height-M) * 1 / 2 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 2));
}

.react-aria-ComboBox[data-size="L"] {
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-control-l);
  gap: var(--catalog-token-combo-box-gap-L, calc(var(--catalog-token-size-height-L) * 1 / 2 + calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)) * -1 / 2));
}

.react-aria-ComboBox[data-size="XL"] {
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-control-xl);
  gap: var(--catalog-token-combo-box-gap-XL, calc(var(--catalog-token-size-height-XL) * 1 / 2 + calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)) * -1 / 2));
}

.react-aria-ComboBox.react-aria-ComboBox {
  color: var(--fg-muted);
}

.react-aria-ComboBox.react-aria-ComboBox:where([data-disabled]) {
  color: var(--fg-disabled);
  cursor: default;
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-ComboBox[data-size="XS"] {
  --combo-btn-size: var(--catalog-token-size-field-button-XS);
}

.react-aria-ComboBox[data-size="S"] {
  --combo-btn-size: var(--catalog-token-size-field-button-S);
}

.react-aria-ComboBox[data-size="M"] {
  --combo-btn-size: var(--catalog-token-size-field-button-M);
}

.react-aria-ComboBox[data-size="L"] {
  --combo-btn-size: var(--catalog-token-size-field-button-L);
}

.react-aria-ComboBox[data-size="XL"] {
  --combo-btn-size: var(--catalog-token-size-field-button-XL);
}

.react-aria-ComboBox .react-aria-Button {
  flex: 0 0 auto;
  width: var(--combo-btn-size);
  height: var(--combo-btn-size);
  min-height: 0;
  min-width: 0;
}

.react-aria-ComboBox[data-size="XS"] {
  --combo-glyph-size: calc(var(--catalog-token-size-unit) * 12 / 1);
}

.react-aria-ComboBox[data-size="S"] {
  --combo-glyph-size: calc(var(--catalog-token-size-unit) * 14 / 1);
}

.react-aria-ComboBox[data-size="M"] {
  --combo-glyph-size: calc(var(--catalog-token-size-unit) * 16 / 1);
}

.react-aria-ComboBox[data-size="L"] {
  --combo-glyph-size: calc(var(--catalog-token-size-unit) * 18 / 1);
}

.react-aria-ComboBox[data-size="XL"] {
  --combo-glyph-size: calc(var(--catalog-token-size-unit) * 20 / 1);
}

.react-aria-ComboBox .react-aria-Button .react-aria-Icon svg {
  width: var(--combo-glyph-size);
  height: var(--combo-glyph-size);
}

.react-aria-Popover[data-trigger="ComboBox"][data-catalog-id] {
  padding: 0;
}

.react-aria-Popover[data-trigger="ComboBox"] {
  width: var(--trigger-width);
  max-width: none;
  max-height: 300px;
  overflow: auto;
  box-sizing: border-box;
  contain: layout style;
}

.react-aria-Popover[data-trigger="ComboBox"] .react-aria-ListBox {
  border: none;
  background: transparent;
  max-height: none;
  min-height: 24px;
}

.react-aria-ComboBox[data-label-position="side"] {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
}

.react-aria-ComboBox[data-label-position="side"] > :is(.react-aria-Label, .react-aria-FieldLabel) {
  grid-column: 1;
  width: var(--form-label-width);
  align-self: center;
  text-align: var(--form-label-align, start);
  justify-content: var(--form-label-align, start);
}

.react-aria-ComboBox[data-label-position="side"] > :not(.react-aria-Label, .react-aria-FieldLabel, .react-aria-FieldError, [slot="description"]) {
  grid-column: 2;
  min-width: 0;
}

.react-aria-ComboBox[data-label-position="side"] > .react-aria-FieldError {
  grid-column: 2;
}

.react-aria-ComboBox[data-label-position="side"] > [slot="description"] {
  grid-column: 2;
}

.react-aria-ComboBox[data-label-align="end"] {
  --form-label-align: end;
}


@media (forced-colors: active) {
  .react-aria-ComboBox {
    forced-color-adjust: auto;
  }
}


  .react-aria-ComboBox :is(.react-aria-Text[slot="prefix"], .react-aria-Icon[slot="prefix"]) {
    color: var(--field-placeholder);
    flex-shrink: 0;
  }

  .react-aria-ComboBox .react-aria-Text[slot="prefix"] {
    width: auto;
  }


  .react-aria-ComboBox[data-size="XS"] .react-aria-Text[slot="prefix"] {
    font-size: var(--catalog-token-text-2xs);
    line-height: var(--catalog-token-text-2xs--line-height);
  }

  .react-aria-ComboBox[data-size="S"] .react-aria-Text[slot="prefix"] {
    font-size: var(--catalog-token-text-xs);
    line-height: var(--catalog-token-text-xs--line-height);
  }

  .react-aria-ComboBox[data-size="M"] .react-aria-Text[slot="prefix"] {
    font-size: var(--catalog-token-text-sm);
    line-height: var(--catalog-token-text-sm--line-height);
  }

  .react-aria-ComboBox[data-size="L"] .react-aria-Text[slot="prefix"] {
    font-size: var(--catalog-token-text-base);
    line-height: var(--catalog-token-text-base--line-height);
  }

  .react-aria-ComboBox[data-size="XL"] .react-aria-Text[slot="prefix"] {
    font-size: var(--catalog-token-text-lg);
    line-height: var(--catalog-token-text-lg--line-height);
  }


} /* @layer components */`;export{e as default};