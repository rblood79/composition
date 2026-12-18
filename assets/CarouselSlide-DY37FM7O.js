var e=`/* ============================================================
 * AUTO-GENERATED from catalog CarouselSlide — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-CarouselSlide {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: 100%;
  min-height: 128px;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;

  /* Default variant */
  background: var(--bg-muted);
  color: var(--fg);
  border: none;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-CarouselSlide:where([data-variant="default"]) {
  background: var(--bg-muted);
}


/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-CarouselSlide {
    forced-color-adjust: auto;
  }
}


  .react-aria-CarouselSlide {
    scroll-snap-align: start;
  }


} /* @layer components */`;export{e as default};