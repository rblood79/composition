var e=`/* ============================================================
 * AUTO-GENERATED from catalog Toolbar — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-Toolbar {
  /* Base styles — archetype: default */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-sm);
    width: fit-content;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: fit-content;
  height: fit-content;
  display: flex;
  align-items: center;

  /* Default size */
  font-size: var(--catalog-token-text-sm);
  border-radius: 0;
  gap: 8px;
}

.react-aria-Toolbar {
  color: var(--fg);
}

.react-aria-Toolbar[data-size="XS"] {
  font-size: var(--catalog-token-text-2xs);
  border-radius: 0;
  gap: 4px;
}

.react-aria-Toolbar[data-size="S"] {
  font-size: var(--catalog-token-text-xs);
  border-radius: 0;
  gap: 4px;
}

.react-aria-Toolbar[data-size="M"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: 0;
  gap: 8px;
}

.react-aria-Toolbar[data-size="L"] {
  font-size: var(--catalog-token-text-base);
  border-radius: 0;
  gap: 8px;
}

.react-aria-Toolbar[data-size="XL"] {
  font-size: var(--catalog-token-text-lg);
  border-radius: 0;
  gap: 8px;
}


/* ── Tier 2: Composite Delegation ── */

.react-aria-Toolbar[data-orientation="horizontal"] {
  flex-direction: row;
}

.react-aria-Toolbar[data-orientation="vertical"] {
  flex-direction: column;
  align-items: start;
}

.react-aria-Toolbar[data-density="compact"] {
  gap: var(--spacing-2xs);
}


@media (forced-colors: active) {
  .react-aria-Toolbar {
    forced-color-adjust: auto;
  }
}


  .react-aria-Toolbar .react-aria-Group {
    display: contents;
  }


} /* @layer components */`;export{e as default};