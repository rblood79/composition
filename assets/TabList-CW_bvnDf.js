var e=`/* ============================================================
 * AUTO-GENERATED from catalog TabList — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-TabList {
  /* Base styles — archetype: default */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: flex;
  flex-direction: row;
  flex-shrink: 0;
  align-items: stretch;

  /* Default size */
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-TabList[data-size="S"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-TabList[data-size="M"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-TabList[data-size="L"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
}


/* ── Tier 2: Composite Delegation ── */

.react-aria-TabList[data-label-behavior="hide"] {
  gap: var(--spacing-xl);
}

.react-aria-TabList[data-label-behavior="hide"][data-density="compact"] {
  gap: var(--spacing-lg);
}

.react-aria-TabList[data-orientation="vertical"] {
  flex-direction: column;
  gap: 0px;
  margin-inline-start: var(--spacing-md);
  margin-inline-end: 20px;
}

.react-aria-TabList[data-density="compact"] {
  gap: 24px;
}

.react-aria-TabList[data-density="regular"] {
  gap: 32px;
}


@media (forced-colors: active) {
  .react-aria-TabList {
    forced-color-adjust: auto;
  }
}


  .react-aria-TabList[data-orientation="horizontal"] .react-aria-Tab .react-aria-SelectionIndicator {
    left: 0px;
    bottom: 0px;
    width: 100%;
    height: 2px;
  }

  .react-aria-TabList[data-orientation="vertical"] .react-aria-Tab .react-aria-SelectionIndicator {
    top: 0px;
    left: -12px;
    width: 2px;
    height: 100%;
  }


} /* @layer components */`;export{e as default};