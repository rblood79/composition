var e=`/* ============================================================
 * AUTO-GENERATED from catalog FilterBar — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-FilterBar {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;

  /* Default variant */
  color: var(--fg);
  border: none;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  gap: 8px;
}

.react-aria-FilterBar[data-size="S"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-none);
  gap: 4px;
}

.react-aria-FilterBar[data-size="M"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  gap: 8px;
}

.react-aria-FilterBar[data-size="L"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
  gap: 8px;
}


/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-FilterBar {
    forced-color-adjust: auto;
  }
}


  .react-aria-FilterBar[data-size="S"] > div {
    gap: var(--spacing-sm);
  }

  .react-aria-FilterBar[data-size="M"] > div {
    gap: var(--spacing-sm);
  }

  .react-aria-FilterBar[data-size="L"] > div {
    gap: var(--spacing-sm);
  }


} /* @layer components */`;export{e as default};