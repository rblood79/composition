var e=`/* ============================================================
 * AUTO-GENERATED from catalog SelectBoxGroup — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-SelectBoxGroup {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: 100%;
  height: fit-content;
  display: grid;
  justify-content: center;

  /* Default size */
  gap: 24px;
}

.react-aria-SelectBoxGroup {
  color: var(--fg);
}


/* ── Tier 2: Composite Delegation ── */

.react-aria-SelectBoxGroup[data-orientation="vertical"] {
  grid-template-columns: repeat(auto-fit, minmax(calc(var(--catalog-token-size-unit) * 144 / 1), min(calc(var(--catalog-token-size-unit) * 170 / 1), 100%)));
}

.react-aria-SelectBoxGroup[data-orientation="horizontal"] {
  grid-template-columns: repeat(auto-fit, minmax(calc(var(--catalog-token-size-unit) * 188 / 1), min(calc(var(--catalog-token-size-unit) * 368 / 1), 100%)));
}


@media (forced-colors: active) {
  .react-aria-SelectBoxGroup {
    forced-color-adjust: auto;
  }
}


  .react-aria-SelectBoxGroup[data-selection-mode="single"] [slot="selection"] {
    display: none;
  }


} /* @layer components */`;export{e as default};