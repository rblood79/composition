var e=`/* ============================================================
 * AUTO-GENERATED from catalog LabeledValue — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-LabeledValue {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  height: fit-content;
  display: grid;
  align-items: baseline;
  grid-template-columns: minmax(0, 1fr);

  /* Default size */
  font-size: var(--catalog-token-text-sm);
  line-height: var(--catalog-token-text-sm--line-height);
}

.react-aria-LabeledValue {
  color: var(--fg-muted);
}

.react-aria-LabeledValue:where([data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-LabeledValue[data-size="S"] {
  font-size: var(--catalog-token-text-xs);
  line-height: var(--catalog-token-text-xs--line-height);
}

.react-aria-LabeledValue[data-size="M"] {
  font-size: var(--catalog-token-text-sm);
  line-height: var(--catalog-token-text-sm--line-height);
}

.react-aria-LabeledValue[data-size="L"] {
  font-size: var(--catalog-token-text-base);
  line-height: var(--catalog-token-text-base--line-height);
}

.react-aria-LabeledValue[data-size="XL"] {
  font-size: var(--catalog-token-text-lg);
  line-height: var(--catalog-token-text-lg--line-height);
}


/* ── Tier 2: Composite Delegation ── */

.react-aria-LabeledValue[data-label-position="side"] {
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: var(--spacing-md);
}

.react-aria-LabeledValue[data-label-position="top"] {
  grid-template-columns: minmax(0, 1fr);
}


@media (forced-colors: active) {
  .react-aria-LabeledValue {
    forced-color-adjust: auto;
  }
}


  .react-aria-LabeledValue[data-size="S"] > .react-aria-Text[slot="value"] {
    contain: inline-size;
    contain-intrinsic-width: calc(var(--catalog-token-size-unit) * 192 / 1);
  }

  .react-aria-LabeledValue[data-size="M"] > .react-aria-Text[slot="value"] {
    contain: inline-size;
    contain-intrinsic-width: calc(var(--catalog-token-size-unit) * 208 / 1);
  }

  .react-aria-LabeledValue[data-size="L"] > .react-aria-Text[slot="value"] {
    contain: inline-size;
    contain-intrinsic-width: calc(var(--catalog-token-size-unit) * 224 / 1);
  }

  .react-aria-LabeledValue[data-size="XL"] > .react-aria-Text[slot="value"] {
    contain: inline-size;
    contain-intrinsic-width: calc(var(--catalog-token-size-unit) * 240 / 1);
  }


  .react-aria-LabeledValue > .react-aria-Text {
    font-size: inherit;
    line-height: inherit;
  }


} /* @layer components */`;export{e as default};