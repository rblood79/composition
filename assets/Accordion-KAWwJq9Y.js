var e=`/* ============================================================
 * AUTO-GENERATED from catalog Accordion — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-Accordion {
  /* Base styles — archetype: default */
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    box-sizing: border-box;
    width: 100%;
    font-size: var(--catalog-token-text-base);
    border-radius: var(--catalog-token-radius-md);

  /* Default size */
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-md);
  border-width: var(--border-width-none);
}

.react-aria-Accordion {
  color: var(--fg);
}

.react-aria-Accordion[data-size="S"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-md);
  border-width: var(--border-width-none);
}

.react-aria-Accordion[data-size="M"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-md);
  border-width: var(--border-width-none);
}

.react-aria-Accordion[data-size="L"] {
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-lg);
  border-width: var(--border-width-none);
}

.react-aria-Accordion[data-size="XL"] {
  font-size: var(--catalog-token-text-xl);
  border-radius: var(--catalog-token-radius-lg);
  border-width: var(--border-width-none);
}

.react-aria-Accordion.react-aria-Accordion:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Accordion.react-aria-Accordion:where([data-disabled]) {
  opacity: 0.38;
  cursor: not-allowed;
  pointer-events: none;
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-Accordion {
    forced-color-adjust: auto;
  }
}


} /* @layer components */`;export{e as default};