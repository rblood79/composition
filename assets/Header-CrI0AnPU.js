var e=`/* ============================================================
 * AUTO-GENERATED from catalog Header — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: simple
 * ============================================================ */

@layer components {

.react-aria-Header {
  /* Base styles — archetype: simple */
    display: inline-flex;
    align-items: center;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  background: var(--bg-inset);
  color: var(--fg);
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  position: sticky;

  /* Default size */
  height: auto;
  padding: calc((var(--catalog-token-size-height-M) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height) - 2 * var(--border-width-none)) / 2) 12px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 700;
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-M);
}

.react-aria-Header[data-size="S"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-S) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height) - 2 * var(--border-width-none)) / 2) 9px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 700;
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-S);
}

.react-aria-Header[data-size="M"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-M) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height) - 2 * var(--border-width-none)) / 2) 12px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 700;
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-M);
}

.react-aria-Header[data-size="L"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-L) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height) - 2 * var(--border-width-none)) / 2) 15px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 700;
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-L);
}

.react-aria-Header[data-size="XL"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-XL) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height) - 2 * var(--border-width-none)) / 2) 18px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 700;
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-XL);
}

.react-aria-Header.react-aria-Header:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-Header {
    forced-color-adjust: auto;
  }
}


  .react-aria-Header .react-aria-Heading {
    margin: 0;
    font-size: var(--catalog-token-text-sm);
    line-height: var(--catalog-token-text-sm--line-height);
    font-weight: 700;
    color: var(--fg);
  }

  .react-aria-Header .react-aria-Text[slot="description"] {
    font-size: var(--catalog-token-text-xs);
    line-height: var(--catalog-token-text-xs--line-height);
    font-weight: 400;
    color: var(--fg-muted);
  }


} /* @layer components */`;export{e as default};