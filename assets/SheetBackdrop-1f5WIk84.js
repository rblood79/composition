var e=`/* ============================================================
 * AUTO-GENERATED from catalog SheetBackdrop — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-SheetBackdrop {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: flex;
  flex-direction: column;

  /* Default variant */
  background: var(--overlay-backdrop);
  color: var(--fg);
  border: none;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-sm--line-height);
}

.react-aria-SheetBackdrop:where([data-variant="default"]) {
  background: var(--overlay-backdrop);
}


/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-SheetBackdrop {
    forced-color-adjust: auto;
  }
}


  .react-aria-SheetBackdrop {
    transition: opacity 250ms;
  }

  .react-aria-SheetBackdrop[data-entering] {
    opacity: 0;
  }


} /* @layer components */`;export{e as default};