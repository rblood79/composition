var e=`/* ============================================================
 * AUTO-GENERATED from catalog DateRangePicker — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-DateRangePicker {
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
  gap: var(--catalog-token-date-range-picker-gap-M, calc(var(--catalog-token-size-height-M) * 1 / 2 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 2));
}

.react-aria-DateRangePicker {
  color: var(--fg-muted);
}

.react-aria-DateRangePicker:where([data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-DateRangePicker[data-size="XS"] {
  font-size: var(--catalog-token-text-2xs);
  border-radius: var(--catalog-token-radius-xs);
  gap: var(--catalog-token-date-range-picker-gap-XS, calc(var(--catalog-token-size-height-XS) * 1 / 2 + calc(var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height)) * -1 / 2));
}

.react-aria-DateRangePicker[data-size="S"] {
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-control-s);
  gap: var(--catalog-token-date-range-picker-gap-S, calc(var(--catalog-token-size-height-S) * 1 / 2 + calc(var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height)) * -1 / 2));
}

.react-aria-DateRangePicker[data-size="M"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-control-m);
  gap: var(--catalog-token-date-range-picker-gap-M, calc(var(--catalog-token-size-height-M) * 1 / 2 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 2));
}

.react-aria-DateRangePicker[data-size="L"] {
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-control-l);
  gap: var(--catalog-token-date-range-picker-gap-L, calc(var(--catalog-token-size-height-L) * 1 / 2 + calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)) * -1 / 2));
}

.react-aria-DateRangePicker[data-size="XL"] {
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-control-xl);
  gap: var(--catalog-token-date-range-picker-gap-XL, calc(var(--catalog-token-size-height-XL) * 1 / 2 + calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)) * -1 / 2));
}


/* ── Tier 2: Composite Delegation ── */

.react-aria-DateRangePicker .react-aria-Group:where([data-focus-within]:has(.react-aria-Button[data-focused])) {
  border-color: var(--neutral-outline);
}

.react-aria-DateRangePicker .react-aria-Group:where([data-focus-within][data-invalid]:has(.react-aria-Button[data-focused])) {
  border-color: var(--selection-negative);
}

.react-aria-DateRangePicker .react-aria-Group:where([data-focus-visible]:has(.react-aria-Button[data-focused])) {
  outline: none;
}

.react-aria-DateRangePicker[data-size="XS"] {
  --drp-dash-font-size: var(--catalog-token-text-2xs);
}

.react-aria-DateRangePicker[data-size="S"] {
  --drp-dash-font-size: var(--catalog-token-text-xs);
}

.react-aria-DateRangePicker[data-size="M"] {
  --drp-dash-font-size: var(--catalog-token-text-sm);
}

.react-aria-DateRangePicker[data-size="L"] {
  --drp-dash-font-size: var(--catalog-token-text-base);
}

.react-aria-DateRangePicker[data-size="XL"] {
  --drp-dash-font-size: var(--catalog-token-text-lg);
}

.react-aria-DateRangePicker .react-aria-Group > .react-aria-Text {
  flex: 0 0 auto;
  width: auto;
  padding: 0 2px;
  font-size: var(--drp-dash-font-size);
}

.react-aria-DateRangePicker[data-size="XS"] {
  --drp-btn-size: var(--catalog-token-size-field-button-XS);
}

.react-aria-DateRangePicker[data-size="S"] {
  --drp-btn-size: var(--catalog-token-size-field-button-S);
}

.react-aria-DateRangePicker[data-size="M"] {
  --drp-btn-size: var(--catalog-token-size-field-button-M);
}

.react-aria-DateRangePicker[data-size="L"] {
  --drp-btn-size: var(--catalog-token-size-field-button-L);
}

.react-aria-DateRangePicker[data-size="XL"] {
  --drp-btn-size: var(--catalog-token-size-field-button-XL);
}

.react-aria-DateRangePicker .react-aria-Button {
  flex: 0 0 auto;
  width: var(--drp-btn-size);
  height: var(--drp-btn-size);
  min-height: 0;
  min-width: 0;
}

.react-aria-DateRangePicker[data-size="XS"] {
  --drp-glyph-size: calc(var(--catalog-token-size-unit) * 12 / 1);
}

.react-aria-DateRangePicker[data-size="S"] {
  --drp-glyph-size: calc(var(--catalog-token-size-unit) * 14 / 1);
}

.react-aria-DateRangePicker[data-size="M"] {
  --drp-glyph-size: calc(var(--catalog-token-size-unit) * 16 / 1);
}

.react-aria-DateRangePicker[data-size="L"] {
  --drp-glyph-size: calc(var(--catalog-token-size-unit) * 18 / 1);
}

.react-aria-DateRangePicker[data-size="XL"] {
  --drp-glyph-size: calc(var(--catalog-token-size-unit) * 20 / 1);
}

.react-aria-DateRangePicker .react-aria-Button .react-aria-Icon svg {
  width: var(--drp-glyph-size);
  height: var(--drp-glyph-size);
}

.react-aria-Popover[data-trigger="DateRangePicker"] {
  width: fit-content;
  max-width: unset;
}

.react-aria-Popover[data-trigger="DateRangePicker"] .react-aria-RangeCalendar {
  background: transparent;
  border: none;
  padding: 0;
}

.react-aria-DateRangePicker-start-time {
  width: 100%;
}

.react-aria-DateRangePicker-end-time {
  width: 100%;
}

.react-aria-DateRangePicker[data-label-position="side"] {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
}

.react-aria-DateRangePicker[data-label-position="side"] > :is(.react-aria-Label, .react-aria-FieldLabel) {
  grid-column: 1;
  width: var(--form-label-width);
  align-self: center;
  text-align: var(--form-label-align, start);
  justify-content: var(--form-label-align, start);
}

.react-aria-DateRangePicker[data-label-position="side"] > :not(.react-aria-Label, .react-aria-FieldLabel, .react-aria-FieldError, [slot="description"]) {
  grid-column: 2;
  min-width: 0;
}

.react-aria-DateRangePicker[data-label-position="side"] > .react-aria-FieldError {
  grid-column: 2;
}

.react-aria-DateRangePicker[data-label-position="side"] > [slot="description"] {
  grid-column: 2;
}

.react-aria-DateRangePicker[data-label-align="end"] {
  --form-label-align: end;
}


@media (forced-colors: active) {
  .react-aria-DateRangePicker {
    forced-color-adjust: auto;
  }
}


} /* @layer components */`;export{e as default};