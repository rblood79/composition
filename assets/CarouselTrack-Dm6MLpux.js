var e=`/* ============================================================
 * AUTO-GENERATED from catalog CarouselTrack — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-CarouselTrack {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: 100%;
  overflow: auto;
  display: flex;
  flex-direction: row;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
}


/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-CarouselTrack {
    forced-color-adjust: auto;
  }
}


  .react-aria-CarouselTrack {
    scroll-snap-type: x mandatory;
  }


} /* @layer components */`;export{e as default};