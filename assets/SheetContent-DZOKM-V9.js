var e=`/* ============================================================
 * AUTO-GENERATED from catalog SheetContent — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-SheetContent {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  overflow: auto;
  outline: none;
  display: flex;
  flex-direction: column;

  /* Default size */
  height: auto;
  padding: 32px 32px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-sm--line-height);
  gap: 16px;
}


/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-SheetContent {
    forced-color-adjust: auto;
  }
}


  .react-aria-SheetContent > .react-aria-ButtonGroup {
    margin-left: auto;
    margin-top: var(--spacing-lg);
  }


} /* @layer components */`;export{e as default};