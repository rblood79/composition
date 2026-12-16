var e=`/* ============================================================
 * AUTO-GENERATED from catalog Icon — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: simple
 * ============================================================ */

@layer components {

.react-aria-Icon {
  /* Base styles — archetype: simple */
    display: inline-flex;
    align-items: center;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: inline-flex;
  align-items: center;

  /* Default variant */
  background: transparent;
  color: var(--fg);
  border: none;

  /* Default size */
  height: 18px;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-2xl);
  border-radius: var(--catalog-token-radius-none);
  --icon-size: var(--catalog-token-icon-icon-size-M, var(--catalog-token-size-icon-M));
}

.react-aria-Icon:where([data-variant="default"]) {
  background: transparent;
  color: var(--fg);
}

.react-aria-Icon:where([data-variant="default"][data-hovered]) {
  background: transparent;
}

.react-aria-Icon:where([data-variant="default"][data-pressed]) {
  background: transparent;
}

.react-aria-Icon:where([data-variant="default"][data-search-field-part]) {
  color: var(--neutral-content);
}

.react-aria-Icon:where([data-variant="default"][data-search-field-part][data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-Icon[data-size="XS"] {
  height: 14px;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
  --icon-size: var(--catalog-token-icon-icon-size-XS, var(--catalog-token-size-icon-XS));
}

.react-aria-Icon[data-size="S"] {
  height: 16px;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-none);
  --icon-size: var(--catalog-token-icon-icon-size-S, var(--catalog-token-size-icon-S));
}

.react-aria-Icon[data-size="M"] {
  height: 18px;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-2xl);
  border-radius: var(--catalog-token-radius-none);
  --icon-size: var(--catalog-token-icon-icon-size-M, var(--catalog-token-size-icon-M));
}

.react-aria-Icon[data-size="L"] {
  height: 20px;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-4xl);
  border-radius: var(--catalog-token-radius-none);
  --icon-size: var(--catalog-token-icon-icon-size-L, var(--catalog-token-size-icon-L));
}

.react-aria-Icon[data-size="XL"] {
  height: 22px;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-5xl);
  border-radius: var(--catalog-token-radius-none);
  --icon-size: var(--catalog-token-icon-icon-size-XL, var(--catalog-token-size-icon-XL));
}

.react-aria-Icon.react-aria-Icon:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Icon.react-aria-Icon:where([data-disabled]) {
  opacity: 0.38;
  cursor: not-allowed;
  pointer-events: none;
}

@media (forced-colors: active) {
  .react-aria-Icon {
    forced-color-adjust: auto;
  }
}


} /* @layer components */`;export{e as default};