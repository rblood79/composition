var e=`/* ============================================================
 * AUTO-GENERATED from catalog Radio — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: toggle-indicator
 * ============================================================ */

@layer components {

.react-aria-Radio {
  /* Base styles — archetype: toggle-indicator */
    display: inline-flex;
    align-items: center;
    cursor: pointer;
    box-sizing: border-box;
    user-select: none;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: fit-content;
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;

  /* Default variant */
  color: var(--neutral-content);
  border: none;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  gap: var(--catalog-token-radio-gap-M, calc(var(--catalog-token-text-sm) * 10 / 14));
}

.react-aria-Radio:where([data-variant="default"]) {
  color: var(--neutral-content);
}

.react-aria-Radio:where([data-variant="default"][data-hovered]) {
  color: var(--neutral-content-hover);
}

.react-aria-Radio:where([data-variant="default"][data-focus-visible]) {
  color: var(--neutral-content-hover);
}

.react-aria-Radio:where([data-variant="default"][data-pressed]) {
  color: var(--neutral-content-hover);
}

.react-aria-Radio:where([data-variant="default"][data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-Radio:where([data-variant="emphasized"]) {
  color: var(--neutral-content);
}

.react-aria-Radio:where([data-variant="emphasized"][data-hovered]) {
  color: var(--neutral-content-hover);
}

.react-aria-Radio:where([data-variant="emphasized"][data-focus-visible]) {
  color: var(--neutral-content-hover);
}

.react-aria-Radio:where([data-variant="emphasized"][data-pressed]) {
  color: var(--neutral-content-hover);
}

.react-aria-Radio:where([data-variant="emphasized"][data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-Radio[data-size="S"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-none);
  gap: var(--catalog-token-radio-gap-S, calc(var(--catalog-token-text-xs) * 10 / 14));
}

.react-aria-Radio[data-size="M"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  gap: var(--catalog-token-radio-gap-M, calc(var(--catalog-token-text-sm) * 10 / 14));
}

.react-aria-Radio[data-size="L"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
  gap: var(--catalog-token-radio-gap-L, calc(var(--catalog-token-text-base) * 10 / 14));
}

.react-aria-Radio[data-size="XL"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-none);
  gap: var(--catalog-token-radio-gap-XL, calc(var(--catalog-token-text-lg) * 10 / 14));
}

.react-aria-Radio.react-aria-Radio:where([data-disabled]) {
  cursor: not-allowed;
}

.react-aria-Radio.react-aria-Radio {
  forced-color-adjust: none;
}

@media (forced-colors: active) {
.react-aria-Radio.react-aria-Radio {
  forced-color-adjust: auto;
}
}

.react-aria-Radio.react-aria-Radio .react-aria-RadioButton {
  color: var(--neutral-content);
}

.react-aria-Radio.react-aria-Radio .react-aria-RadioButton:where([data-hovered]) {
  color: var(--neutral-content-hover);
}

.react-aria-Radio.react-aria-Radio .react-aria-RadioButton:where([data-focus-visible]) {
  color: var(--neutral-content-hover);
}

.react-aria-Radio.react-aria-Radio .react-aria-RadioButton:where([data-pressed]) {
  color: var(--neutral-content-hover);
}

.react-aria-Radio.react-aria-Radio .react-aria-RadioButton:where([data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-Radio.react-aria-Radio .react-aria-RadioButton .indicator {
  border-color: var(--neutral-fill);
  background: var(--bg);
  will-change: transform;
}

.react-aria-Radio.react-aria-Radio .react-aria-RadioButton:where([data-hovered]) .indicator {
  border-color: var(--neutral-fill-hover);
}

.react-aria-Radio.react-aria-Radio .react-aria-RadioButton:where([data-focus-visible]) .indicator {
  border-color: var(--neutral-fill-hover);
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Radio.react-aria-Radio .react-aria-RadioButton:where([data-pressed]) .indicator {
  border-color: var(--neutral-fill-hover);
  transform: perspective(max(var(--catalog-press-height, 0px), calc(var(--catalog-press-width, 0px) / 3), 24px)) translate3d(0, 0, -2px);
}

.react-aria-Radio.react-aria-Radio .react-aria-RadioButton:where([data-selected][data-emphasized]) .indicator {
  border-color: var(--selection-accent);
}

.react-aria-Radio.react-aria-Radio .react-aria-RadioButton:where([data-selected][data-emphasized][data-hovered]) .indicator {
  border-color: var(--selection-accent-hover);
}

.react-aria-Radio.react-aria-Radio .react-aria-RadioButton:where([data-selected][data-emphasized][data-focus-visible]) .indicator {
  border-color: var(--selection-accent-hover);
}

.react-aria-Radio.react-aria-Radio .react-aria-RadioButton:where([data-selected][data-emphasized][data-pressed]) .indicator {
  border-color: var(--selection-accent-hover);
}

.react-aria-Radio.react-aria-Radio .react-aria-RadioButton:where([data-invalid]) .indicator {
  border-color: var(--selection-negative);
}

.react-aria-Radio.react-aria-Radio .react-aria-RadioButton:where([data-invalid][data-hovered]) .indicator {
  border-color: var(--selection-negative-hover);
}

.react-aria-Radio.react-aria-Radio .react-aria-RadioButton:where([data-invalid][data-focus-visible]) .indicator {
  border-color: var(--selection-negative-hover);
}

.react-aria-Radio.react-aria-Radio .react-aria-RadioButton:where([data-invalid][data-pressed]) .indicator {
  border-color: var(--selection-negative-hover);
}

.react-aria-Radio.react-aria-Radio .react-aria-RadioButton:where([data-disabled]) .indicator {
  border-color: var(--fg-disabled);
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-Radio[data-size="S"] {
  --radio-button-gap: var(--catalog-token-radio-gap-S, calc(var(--catalog-token-text-xs) * 10 / 14));
}

.react-aria-Radio[data-size="M"] {
  --radio-button-gap: var(--catalog-token-radio-gap-M, calc(var(--catalog-token-text-sm) * 10 / 14));
}

.react-aria-Radio[data-size="L"] {
  --radio-button-gap: var(--catalog-token-radio-gap-L, calc(var(--catalog-token-text-base) * 10 / 14));
}

.react-aria-Radio[data-size="XL"] {
  --radio-button-gap: var(--catalog-token-radio-gap-XL, calc(var(--catalog-token-text-lg) * 10 / 14));
}

.react-aria-Radio[data-size="S"] {
  --radio-mark-top: calc(calc(var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height)) * 1 / 2 + var(--catalog-token-size-height-sm-S) * -1 / 2);
}

.react-aria-Radio[data-size="M"] {
  --radio-mark-top: calc(calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * 1 / 2 + var(--catalog-token-size-height-sm-M) * -1 / 2);
}

.react-aria-Radio[data-size="L"] {
  --radio-mark-top: calc(calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)) * 1 / 2 + var(--catalog-token-size-height-sm-L) * -1 / 2);
}

.react-aria-Radio[data-size="XL"] {
  --radio-mark-top: calc(calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)) * 1 / 2 + var(--catalog-token-size-height-sm-XL) * -1 / 2);
}

.react-aria-Radio .indicator {
  margin-top: var(--radio-mark-top);
  flex-shrink: 0;
}

.react-aria-Radio[data-size="S"] {
  --radio-help-top: calc(var(--catalog-token-text-xs) * -10 / 14 + 1px);
  --radio-help-start: calc(var(--catalog-token-size-height-sm-S) * 1 / 1 + var(--catalog-token-text-xs) * 10 / 14);
}

.react-aria-Radio[data-size="M"] {
  --radio-help-top: calc(var(--catalog-token-text-sm) * -10 / 14 + 1px);
  --radio-help-start: calc(var(--catalog-token-size-height-sm-M) * 1 / 1 + var(--catalog-token-text-sm) * 10 / 14);
}

.react-aria-Radio[data-size="L"] {
  --radio-help-top: calc(var(--catalog-token-text-base) * -10 / 14 + 2px);
  --radio-help-start: calc(var(--catalog-token-size-height-sm-L) * 1 / 1 + var(--catalog-token-text-base) * 10 / 14);
}

.react-aria-Radio[data-size="XL"] {
  --radio-help-top: calc(var(--catalog-token-text-lg) * -10 / 14 + 2px);
  --radio-help-start: calc(var(--catalog-token-size-height-sm-XL) * 1 / 1 + var(--catalog-token-text-lg) * 10 / 14);
}

.react-aria-Radio > [slot="description"] {
  margin-top: var(--radio-help-top);
  margin-left: var(--radio-help-start);
}


@media (forced-colors: active) {
  .react-aria-Radio {
    forced-color-adjust: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .react-aria-Radio {
    transition-duration: 0s !important;
  }
}

  .react-aria-Radio .react-aria-RadioButton {
    display: inline-flex;
    align-items: flex-start;
    gap: var(--radio-button-gap);
  }


  .react-aria-Radio[data-size="S"] .react-aria-RadioButton .indicator {
    width: var(--catalog-token-size-height-sm-S);
    height: var(--catalog-token-size-height-sm-S);
    border-radius: var(--catalog-token-radius-full);
  }

  .react-aria-Radio[data-size="S"][data-selected] .react-aria-RadioButton .indicator {
    border-width: calc((var(--catalog-token-size-height-sm-S) - 4px) / 2);
  }

  .react-aria-Radio[data-size="M"] .react-aria-RadioButton .indicator {
    width: var(--catalog-token-size-height-sm-M);
    height: var(--catalog-token-size-height-sm-M);
    border-radius: var(--catalog-token-radius-full);
  }

  .react-aria-Radio[data-size="M"][data-selected] .react-aria-RadioButton .indicator {
    border-width: calc((var(--catalog-token-size-height-sm-M) - 4px) / 2);
  }

  .react-aria-Radio[data-size="L"] .react-aria-RadioButton .indicator {
    width: var(--catalog-token-size-height-sm-L);
    height: var(--catalog-token-size-height-sm-L);
    border-radius: var(--catalog-token-radius-full);
  }

  .react-aria-Radio[data-size="L"][data-selected] .react-aria-RadioButton .indicator {
    border-width: calc((var(--catalog-token-size-height-sm-L) - 4px) / 2);
  }

  .react-aria-Radio[data-size="XL"] .react-aria-RadioButton .indicator {
    width: var(--catalog-token-size-height-sm-XL);
    height: var(--catalog-token-size-height-sm-XL);
    border-radius: var(--catalog-token-radius-full);
  }

  .react-aria-Radio[data-size="XL"][data-selected] .react-aria-RadioButton .indicator {
    border-width: calc((var(--catalog-token-size-height-sm-XL) - 4px) / 2);
  }

  .react-aria-Radio {
    position: relative;
    line-height: var(--catalog-token-text-base--line-height);
  }

  .react-aria-Radio .react-aria-RadioButton .indicator {
    display: block;
    flex-shrink: 0;
    box-sizing: border-box;
    border-style: solid;
    border-width: var(--border-width-thick);
    transition: all 0.2s ease;
  }


} /* @layer components */`;export{e as default};