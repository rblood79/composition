var e=`/* ============================================================
 * AUTO-GENERATED from catalog CardPreview — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: simple
 * ============================================================ */

@layer components {

.react-aria-CardPreview {
  /* Base styles — archetype: simple */
    display: inline-flex;
    align-items: center;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: 100%;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: stretch;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-CardPreview[data-size="XS"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-CardPreview[data-size="S"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-CardPreview[data-size="M"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-CardPreview[data-size="L"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-CardPreview[data-size="XL"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-CardPreview.react-aria-CardPreview:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-CardPreview[data-card-radius="sm"] {
  border-radius: var(--catalog-token-radius-sm);
}

.react-aria-CardPreview[data-card-radius="md"] {
  border-radius: var(--catalog-token-radius-md);
}

.react-aria-CardPreview[data-card-radius="lg"] {
  border-radius: var(--catalog-token-radius-lg);
}

.react-aria-CardPreview[data-card-radius="xl"] {
  border-radius: var(--catalog-token-radius-xl);
}


@media (forced-colors: active) {
  .react-aria-CardPreview {
    forced-color-adjust: auto;
  }
}


} /* @layer components */`;export{e as default};