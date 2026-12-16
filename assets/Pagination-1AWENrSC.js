var e=`/* ============================================================
 * AUTO-GENERATED from catalog Pagination — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-Pagination {
  /* Base styles — archetype: default */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: fit-content;
  height: fit-content;
  display: flex;
  align-items: center;

  /* Default variant */
  background: transparent;
  color: var(--fg);
  border: none;

  /* Default size */
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: 0;
  gap: 8px;
}

.react-aria-Pagination:where([data-variant="default"]) {
  background: transparent;
  color: var(--fg);
}

.react-aria-Pagination:where([data-variant="default"][data-hovered]) {
  background: transparent;
}

.react-aria-Pagination:where([data-variant="default"][data-pressed]) {
  background: transparent;
}

.react-aria-Pagination[data-size="XS"] {
  padding: 0px 0px;
  font-size: var(--catalog-token-text-2xs);
  border-radius: 0;
  gap: 4px;
}

.react-aria-Pagination[data-size="S"] {
  padding: 0px 0px;
  font-size: var(--catalog-token-text-xs);
  border-radius: 0;
  gap: 4px;
}

.react-aria-Pagination[data-size="M"] {
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: 0;
  gap: 8px;
}

.react-aria-Pagination[data-size="L"] {
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: 0;
  gap: 8px;
}

.react-aria-Pagination[data-size="XL"] {
  padding: 0px 0px;
  font-size: var(--catalog-token-text-lg);
  border-radius: 0;
  gap: 8px;
}


/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-Pagination {
    forced-color-adjust: auto;
  }
}


} /* @layer components */`;export{e as default};