var e=`/* ============================================================
 * AUTO-GENERATED from catalog ColorSwatchPicker — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-ColorSwatchPicker {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  gap: var(--spacing-xs);
  display: flex;
  flex-wrap: wrap;

  /* Default size */
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-lg);
  --icon-size: calc(var(--catalog-token-size-unit) * 32 / 1);
}

.react-aria-ColorSwatchPicker {
  color: var(--fg);
}

.react-aria-ColorSwatchPicker[data-size="XS"] {
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-sm);
  --icon-size: calc(var(--catalog-token-size-unit) * 16 / 1);
}

.react-aria-ColorSwatchPicker[data-size="S"] {
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-md);
  --icon-size: calc(var(--catalog-token-size-unit) * 24 / 1);
}

.react-aria-ColorSwatchPicker[data-size="M"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-lg);
  --icon-size: calc(var(--catalog-token-size-unit) * 32 / 1);
}

.react-aria-ColorSwatchPicker[data-size="L"] {
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-xl);
  --icon-size: calc(var(--catalog-token-size-unit) * 40 / 1);
}

.react-aria-ColorSwatchPicker.react-aria-ColorSwatchPicker .react-aria-ColorSwatchPickerItem:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-ColorSwatchPicker.react-aria-ColorSwatchPicker .react-aria-ColorSwatchPickerItem:where([data-disabled]) {
  opacity: 0.2;
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-ColorSwatchPicker[data-density="compact"] {
  gap: var(--spacing-2xs);
}

.react-aria-ColorSwatchPicker[data-density="spacious"] {
  gap: 6px;
}


@media (forced-colors: active) {
  .react-aria-ColorSwatchPicker {
    forced-color-adjust: auto;
  }
}


} /* @layer components */`;export{e as default};