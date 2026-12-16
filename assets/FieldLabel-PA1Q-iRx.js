var e=`/* ============================================================
 * AUTO-GENERATED from catalog FieldLabel — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-FieldLabel {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  gap: var(--spacing-xs);
  width: fit-content;
  display: flex;
  flex-direction: row;
  align-items: center;
  align-self: flex-start;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-FieldLabel.react-aria-FieldLabel:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-FieldLabel {
    forced-color-adjust: auto;
  }
}


  .react-aria-FieldLabel .react-aria-Label {
    color: var(--fg-muted);
  }


} /* @layer components */`;export{e as default};