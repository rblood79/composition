var e=`/* ============================================================
 * AUTO-GENERATED from catalog SliderTrack — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: slider
 * ============================================================ */

@layer components {

.react-aria-SliderTrack {
  /* Base styles — archetype: slider */
    display: grid;
    grid-template-areas: "label" "input";
    grid-template-columns: 1fr;
    box-sizing: border-box;

    .react-aria-SliderThumb {
      top: 50%;
      border-radius: var(--catalog-token-radius-full);
      background: var(--bg);
      border: 2px solid var(--fg);
      box-sizing: border-box;
    }
    .react-aria-SliderThumb:is([data-hovered], [data-dragging]) { border-color: var(--neutral-content-hover); }
    .react-aria-SliderThumb[data-disabled] { border-color: var(--border-disabled); }

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: 100%;
  display: flex;
  align-items: center;
  position: relative;

  /* Default variant */
  background: transparent;
  color: var(--fg);
  border: none;

  /* Default size */
  height: calc(var(--catalog-token-size-unit) * 32 / 1);
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-SliderTrack:where([data-variant="default"]) {
  background: transparent;
  color: var(--fg);
}

.react-aria-SliderTrack[data-size="S"] {
  height: calc(var(--catalog-token-size-unit) * 24 / 1);
  padding: 0px 0px;
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-SliderTrack[data-size="M"] {
  height: calc(var(--catalog-token-size-unit) * 32 / 1);
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-SliderTrack[data-size="L"] {
  height: calc(var(--catalog-token-size-unit) * 40 / 1);
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-SliderTrack[data-size="XL"] {
  height: calc(var(--catalog-token-size-unit) * 48 / 1);
  padding: 0px 0px;
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-SliderTrack.react-aria-SliderTrack:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-SliderTrack {
    forced-color-adjust: auto;
  }
}


} /* @layer components */`;export{e as default};