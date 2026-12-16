var e=`/* ============================================================
 * AUTO-GENERATED from catalog SliderTrackBar — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-SliderTrackBar {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: 100%;
  display: block;
  position: relative;

  /* Default variant */
  background: var(--neutral-outline);
  color: var(--fg);
  border: none;

  /* Default size */
  height: calc(var(--catalog-token-size-unit) * 4 / 1);
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-full);
}

.react-aria-SliderTrackBar:where([data-variant="default"]) {
  background: var(--neutral-outline);
  color: var(--fg);
}

.react-aria-SliderTrackBar:where([data-variant="default"][data-disabled]) {
  background: var(--bg-disabled);
}

@media (forced-colors: active) {
.react-aria-SliderTrackBar:where([data-variant="default"]) {
  background: ButtonFace;
}
}

.react-aria-SliderTrackBar[data-size="S"] {
  height: calc(var(--catalog-token-size-unit) * 4 / 1);
  padding: 0px 0px;
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-full);
}

.react-aria-SliderTrackBar[data-size="M"] {
  height: calc(var(--catalog-token-size-unit) * 4 / 1);
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-full);
}

.react-aria-SliderTrackBar[data-size="L"] {
  height: calc(var(--catalog-token-size-unit) * 4 / 1);
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-full);
}

.react-aria-SliderTrackBar[data-size="XL"] {
  height: calc(var(--catalog-token-size-unit) * 4 / 1);
  padding: 0px 0px;
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-full);
}


/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-SliderTrackBar {
    forced-color-adjust: auto;
  }
}


  @media (forced-colors: active) {
    .react-aria-SliderTrackBar {
      outline: 0.5px solid ButtonText;
      outline-offset: -0.5px;
    }
  }

  @media (forced-colors: active) {
    .react-aria-SliderTrackBar[data-disabled] {
      outline-color: GrayText;
    }
  }


} /* @layer components */`;export{e as default};