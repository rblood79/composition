var e=`/* ============================================================
 * AUTO-GENERATED from catalog TokenInput — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: text
 * ============================================================ */

@layer components {

.react-aria-TokenInput {
  /* Base styles — archetype: text */
    display: block;
    width: 100%;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: 100%;
  display: block;
  white-space: pre-wrap;
  overflow-wrap: anywhere;

  /* Default variant */
  background: transparent;
  color: var(--neutral-content);
  border: none;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: 0;
  line-height: var(--catalog-token-text-sm--line-height);
}

.react-aria-TokenInput:where([data-variant="default"]) {
  background: transparent;
  color: var(--neutral-content);
}

.react-aria-TokenInput:where([data-variant="default"][data-hovered]) {
  color: var(--neutral-content-hover);
}

.react-aria-TokenInput:where([data-variant="default"][data-pressed]) {
  color: var(--neutral-content-hover);
}

.react-aria-TokenInput:where([data-variant="default"][data-focus-visible]) {
  color: var(--neutral-content-hover);
}

.react-aria-TokenInput:where([data-variant="default"][data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-TokenInput[data-size="S"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-xs);
  border-radius: 0;
  line-height: var(--catalog-token-text-xs--line-height);
}

.react-aria-TokenInput[data-size="M"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: 0;
  line-height: var(--catalog-token-text-sm--line-height);
}

.react-aria-TokenInput[data-size="L"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: 0;
  line-height: var(--catalog-token-text-base--line-height);
}

.react-aria-TokenInput[data-size="XL"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-lg);
  border-radius: 0;
  line-height: var(--catalog-token-text-lg--line-height);
}


/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-TokenInput {
    forced-color-adjust: auto;
  }
}


} /* @layer components */`;export{e as default};