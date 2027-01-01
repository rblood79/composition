var e=`/* ============================================================
 * AUTO-GENERATED from catalog RangeSlider — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: slider
 * ============================================================ */

@layer components {

.react-aria-RangeSlider {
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
  display: grid;
  grid-template-areas: "label" "input";
  grid-template-columns: 1fr;

  /* Default size */
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-full);
  line-height: var(--catalog-token-text-sm--line-height);
  column-gap: 16px;
}

.react-aria-RangeSlider {
  color: var(--fg-muted);
}

.react-aria-RangeSlider:where([data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-RangeSlider[data-size="S"] {
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-full);
  line-height: var(--catalog-token-text-xs--line-height);
  column-gap: 16px;
}

.react-aria-RangeSlider[data-size="M"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-full);
  line-height: var(--catalog-token-text-sm--line-height);
  column-gap: 16px;
}

.react-aria-RangeSlider[data-size="L"] {
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-full);
  line-height: var(--catalog-token-text-base--line-height);
  column-gap: 20px;
}

.react-aria-RangeSlider[data-size="XL"] {
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-full);
  line-height: var(--catalog-token-text-lg--line-height);
  column-gap: 24px;
}

.react-aria-RangeSlider.react-aria-RangeSlider .react-aria-SliderThumb:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-RangeSlider.react-aria-RangeSlider .react-aria-SliderThumb {
  will-change: transform;
}

.react-aria-RangeSlider.react-aria-RangeSlider .react-aria-SliderThumb:where([data-dragging]) {
  transform: translate(-50%, -50%) perspective(max(var(--catalog-press-height, 0px), calc(var(--catalog-press-width, 0px) / 3), 24px)) translate3d(0, 0, -2px) !important;
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-RangeSlider[data-label-position="side"] {
  grid-template-areas: "label input";
  grid-template-columns: auto 1fr;
  align-items: center;
}

.react-aria-RangeSlider[data-label-position="side"] .react-aria-SliderLabelContainer {
  display: flex;
  justify-content: var(--form-label-align, start);
}

.react-aria-RangeSlider[data-label-align="end"] {
  --form-label-align: end;
}


@media (forced-colors: active) {
  .react-aria-RangeSlider {
    forced-color-adjust: auto;
  }
}


  .react-aria-RangeSlider[data-size="S"] :is(.react-aria-Label, .react-aria-FieldLabel) {
    font-size: var(--catalog-token-text-xs);
  }

  .react-aria-RangeSlider[data-size="S"] .react-aria-SliderOutput {
    font-size: var(--catalog-token-text-xs);
  }

  .react-aria-RangeSlider[data-size="M"] :is(.react-aria-Label, .react-aria-FieldLabel) {
    font-size: var(--catalog-token-text-sm);
  }

  .react-aria-RangeSlider[data-size="M"] .react-aria-SliderOutput {
    font-size: var(--catalog-token-text-sm);
  }

  .react-aria-RangeSlider[data-size="L"] :is(.react-aria-Label, .react-aria-FieldLabel) {
    font-size: var(--catalog-token-text-base);
  }

  .react-aria-RangeSlider[data-size="L"] .react-aria-SliderOutput {
    font-size: var(--catalog-token-text-base);
  }

  .react-aria-RangeSlider[data-size="XL"] :is(.react-aria-Label, .react-aria-FieldLabel) {
    font-size: var(--catalog-token-text-lg);
  }

  .react-aria-RangeSlider[data-size="XL"] .react-aria-SliderOutput {
    font-size: var(--catalog-token-text-lg);
  }


  .react-aria-RangeSlider[data-size="S"] .react-aria-SliderThumb { width: calc(var(--catalog-token-size-unit) * 18 / 1); height: calc(var(--catalog-token-size-unit) * 18 / 1); }

  .react-aria-RangeSlider[data-size="M"] .react-aria-SliderThumb { width: calc(var(--catalog-token-size-unit) * 20 / 1); height: calc(var(--catalog-token-size-unit) * 20 / 1); }

  .react-aria-RangeSlider[data-size="L"] .react-aria-SliderThumb { width: calc(var(--catalog-token-size-unit) * 22 / 1); height: calc(var(--catalog-token-size-unit) * 22 / 1); }

  .react-aria-RangeSlider[data-size="XL"] .react-aria-SliderThumb { width: calc(var(--catalog-token-size-unit) * 24 / 1); height: calc(var(--catalog-token-size-unit) * 24 / 1); }


} /* @layer components */`;export{e as default};