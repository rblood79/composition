var e=`/* ============================================================
 * AUTO-GENERATED from catalog Checkbox — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: toggle-indicator
 * ============================================================ */

@layer components {

.react-aria-Checkbox {
  /* Base styles — archetype: toggle-indicator */
    display: inline-flex;
    align-items: center;
    cursor: pointer;
    box-sizing: border-box;
    user-select: none;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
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
  line-height: var(--catalog-token-text-base--line-height);
  gap: var(--catalog-token-checkbox-gap-M, calc(var(--catalog-token-text-sm) * 10 / 14));
}

.react-aria-Checkbox:where([data-variant="default"]) {
  color: var(--neutral-content);
}

.react-aria-Checkbox:where([data-variant="default"][data-hovered]) {
  color: var(--neutral-content-hover);
}

.react-aria-Checkbox:where([data-variant="default"][data-focus-visible]) {
  color: var(--neutral-content-hover);
}

.react-aria-Checkbox:where([data-variant="default"][data-pressed]) {
  color: var(--neutral-content-hover);
}

.react-aria-Checkbox:where([data-variant="default"][data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-Checkbox:where([data-variant="emphasized"]) {
  color: var(--neutral-content);
}

.react-aria-Checkbox:where([data-variant="emphasized"][data-hovered]) {
  color: var(--neutral-content-hover);
}

.react-aria-Checkbox:where([data-variant="emphasized"][data-focus-visible]) {
  color: var(--neutral-content-hover);
}

.react-aria-Checkbox:where([data-variant="emphasized"][data-pressed]) {
  color: var(--neutral-content-hover);
}

.react-aria-Checkbox:where([data-variant="emphasized"][data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-Checkbox[data-size="S"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-sm--line-height);
  gap: var(--catalog-token-checkbox-gap-S, calc(var(--catalog-token-text-xs) * 10 / 14));
}

.react-aria-Checkbox[data-size="M"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-base--line-height);
  gap: var(--catalog-token-checkbox-gap-M, calc(var(--catalog-token-text-sm) * 10 / 14));
}

.react-aria-Checkbox[data-size="L"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-lg--line-height);
  gap: var(--catalog-token-checkbox-gap-L, calc(var(--catalog-token-text-base) * 10 / 14));
}

.react-aria-Checkbox[data-size="XL"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-xl--line-height);
  gap: var(--catalog-token-checkbox-gap-XL, calc(var(--catalog-token-text-lg) * 10 / 14));
}

.react-aria-Checkbox.react-aria-Checkbox:where([data-disabled]) {
  cursor: not-allowed;
  color: var(--fg-disabled);
}

.react-aria-Checkbox.react-aria-Checkbox {
  forced-color-adjust: none;
}

@media (forced-colors: active) {
.react-aria-Checkbox.react-aria-Checkbox {
  forced-color-adjust: auto;
}
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton {
  color: var(--neutral-content);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-hovered]) {
  color: var(--neutral-content-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-focus-visible]) {
  color: var(--neutral-content-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-pressed]) {
  color: var(--neutral-content-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton .checkbox {
  border-color: var(--neutral-fill);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-hovered]) .checkbox {
  border-color: var(--neutral-fill-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-focus-visible]) .checkbox {
  border-color: var(--neutral-fill-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-pressed]) .checkbox {
  border-color: var(--neutral-fill-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-invalid]) .checkbox {
  border-color: var(--selection-negative);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-invalid][data-hovered]) .checkbox {
  border-color: var(--selection-negative-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-invalid][data-focus-visible]) .checkbox {
  border-color: var(--selection-negative-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-invalid][data-pressed]) .checkbox {
  border-color: var(--selection-negative-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-disabled]) .checkbox {
  border-color: var(--fg-disabled);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-selected]) .checkbox {
  border-color: transparent;
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-indeterminate]) .checkbox {
  border-color: transparent;
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton .checkbox {
  background: var(--bg);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-selected]) .checkbox {
  background: var(--neutral-fill);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-selected][data-hovered]) .checkbox {
  background: var(--neutral-fill-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-selected][data-focus-visible]) .checkbox {
  background: var(--neutral-fill-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-selected][data-pressed]) .checkbox {
  background: var(--neutral-fill-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-selected][data-emphasized]) .checkbox {
  background: var(--selection-accent);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-selected][data-emphasized][data-hovered]) .checkbox {
  background: var(--selection-accent-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-selected][data-emphasized][data-focus-visible]) .checkbox {
  background: var(--selection-accent-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-selected][data-emphasized][data-pressed]) .checkbox {
  background: var(--selection-accent-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-selected][data-invalid]) .checkbox {
  background: var(--selection-negative);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-selected][data-invalid][data-hovered]) .checkbox {
  background: var(--selection-negative-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-selected][data-invalid][data-focus-visible]) .checkbox {
  background: var(--selection-negative-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-selected][data-invalid][data-pressed]) .checkbox {
  background: var(--selection-negative-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-selected][data-disabled]) .checkbox {
  background: var(--fg-disabled);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-indeterminate]) .checkbox {
  background: var(--neutral-fill);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-indeterminate][data-hovered]) .checkbox {
  background: var(--neutral-fill-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-indeterminate][data-focus-visible]) .checkbox {
  background: var(--neutral-fill-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-indeterminate][data-pressed]) .checkbox {
  background: var(--neutral-fill-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-indeterminate][data-emphasized]) .checkbox {
  background: var(--selection-accent);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-indeterminate][data-emphasized][data-hovered]) .checkbox {
  background: var(--selection-accent-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-indeterminate][data-emphasized][data-focus-visible]) .checkbox {
  background: var(--selection-accent-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-indeterminate][data-emphasized][data-pressed]) .checkbox {
  background: var(--selection-accent-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-indeterminate][data-invalid]) .checkbox {
  background: var(--selection-negative);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-indeterminate][data-invalid][data-hovered]) .checkbox {
  background: var(--selection-negative-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-indeterminate][data-invalid][data-focus-visible]) .checkbox {
  background: var(--selection-negative-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-indeterminate][data-invalid][data-pressed]) .checkbox {
  background: var(--selection-negative-hover);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-indeterminate][data-disabled]) .checkbox {
  background: var(--fg-disabled);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-focus-visible]) .checkbox {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-focus-visible]) .checkbox {
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton .checkbox {
  --checkmark-color: var(--bg);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton .checkbox {
  will-change: transform;
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-pressed]) .checkbox {
  transform: perspective(max(var(--catalog-press-height, 0px), calc(var(--catalog-press-width, 0px) / 3), 24px)) translate3d(0, 0, -2px);
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-selected]) .checkbox svg {
  stroke-dashoffset: 44;
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-indeterminate]) .checkbox svg {
  stroke-dashoffset: 44;
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton .checkbox svg {
  visibility: hidden;
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-selected]) .checkbox svg {
  visibility: visible;
}

.react-aria-Checkbox.react-aria-Checkbox .react-aria-CheckboxButton:where([data-indeterminate]) .checkbox svg {
  visibility: visible;
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-Checkbox[data-size="S"] {
  --cb-button-gap: var(--catalog-token-checkbox-gap-S, calc(var(--catalog-token-text-xs) * 10 / 14));
}

.react-aria-Checkbox[data-size="M"] {
  --cb-button-gap: var(--catalog-token-checkbox-gap-M, calc(var(--catalog-token-text-sm) * 10 / 14));
}

.react-aria-Checkbox[data-size="L"] {
  --cb-button-gap: var(--catalog-token-checkbox-gap-L, calc(var(--catalog-token-text-base) * 10 / 14));
}

.react-aria-Checkbox[data-size="XL"] {
  --cb-button-gap: var(--catalog-token-checkbox-gap-XL, calc(var(--catalog-token-text-lg) * 10 / 14));
}

.react-aria-Checkbox[data-size="S"] {
  --cb-mark-top: calc(calc(var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height)) * 1 / 2 + var(--catalog-token-size-height-sm-S) * -1 / 2);
}

.react-aria-Checkbox[data-size="M"] {
  --cb-mark-top: calc(calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * 1 / 2 + var(--catalog-token-size-height-sm-M) * -1 / 2);
}

.react-aria-Checkbox[data-size="L"] {
  --cb-mark-top: calc(calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)) * 1 / 2 + var(--catalog-token-size-height-sm-L) * -1 / 2);
}

.react-aria-Checkbox[data-size="XL"] {
  --cb-mark-top: calc(calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)) * 1 / 2 + var(--catalog-token-size-height-sm-XL) * -1 / 2);
}

.react-aria-Checkbox .checkbox {
  margin-top: var(--cb-mark-top);
  flex-shrink: 0;
}

.react-aria-Checkbox[data-size="S"] {
  --cb-help-top: calc(var(--catalog-token-size-height-S) * 1 / 1 + calc(var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height)) * -1 / 1 + var(--catalog-token-text-xs) * -10 / 14);
  --cb-help-item-top: calc(var(--catalog-token-text-xs) * -10 / 14 + 1px);
  --cb-help-item-start: calc(var(--catalog-token-size-height-sm-S) * 1 / 1 + var(--catalog-token-text-xs) * 10 / 14);
}

.react-aria-Checkbox[data-size="M"] {
  --cb-help-top: calc(var(--catalog-token-size-height-M) * 1 / 1 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 1 + var(--catalog-token-text-sm) * -10 / 14);
  --cb-help-item-top: calc(var(--catalog-token-text-sm) * -10 / 14 + 1px);
  --cb-help-item-start: calc(var(--catalog-token-size-height-sm-M) * 1 / 1 + var(--catalog-token-text-sm) * 10 / 14);
}

.react-aria-Checkbox[data-size="L"] {
  --cb-help-top: calc(var(--catalog-token-size-height-L) * 1 / 1 + calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)) * -1 / 1 + var(--catalog-token-text-base) * -10 / 14);
  --cb-help-item-top: calc(var(--catalog-token-text-base) * -10 / 14 + 2px);
  --cb-help-item-start: calc(var(--catalog-token-size-height-sm-L) * 1 / 1 + var(--catalog-token-text-base) * 10 / 14);
}

.react-aria-Checkbox[data-size="XL"] {
  --cb-help-top: calc(var(--catalog-token-size-height-XL) * 1 / 1 + calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)) * -1 / 1 + var(--catalog-token-text-lg) * -10 / 14);
  --cb-help-item-top: calc(var(--catalog-token-text-lg) * -10 / 14 + 2px);
  --cb-help-item-start: calc(var(--catalog-token-size-height-sm-XL) * 1 / 1 + var(--catalog-token-text-lg) * 10 / 14);
}

.react-aria-Checkbox > [slot="description"] {
  margin-top: var(--cb-help-top);
}


@media (forced-colors: active) {
  .react-aria-Checkbox {
    forced-color-adjust: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .react-aria-Checkbox {
    transition-duration: 0s !important;
  }
}

  .react-aria-Checkbox .react-aria-CheckboxButton {
    display: inline-flex;
    align-items: flex-start;
    gap: var(--cb-button-gap);
  }


  .react-aria-Checkbox[data-size="S"] .react-aria-CheckboxButton .checkbox {
    width: var(--catalog-token-size-height-sm-S);
    height: var(--catalog-token-size-height-sm-S);
    border-radius: var(--catalog-token-radius-control-sm-s);
  }

  .react-aria-Checkbox[data-size="S"] .react-aria-CheckboxButton .checkbox svg {
    width: var(--catalog-token-size-height-sm-S);
    height: var(--catalog-token-size-height-sm-S);
  }

  .react-aria-Checkbox[data-size="M"] .react-aria-CheckboxButton .checkbox {
    width: var(--catalog-token-size-height-sm-M);
    height: var(--catalog-token-size-height-sm-M);
    border-radius: var(--catalog-token-radius-control-sm-m);
  }

  .react-aria-Checkbox[data-size="M"] .react-aria-CheckboxButton .checkbox svg {
    width: var(--catalog-token-size-height-sm-M);
    height: var(--catalog-token-size-height-sm-M);
  }

  .react-aria-Checkbox[data-size="L"] .react-aria-CheckboxButton .checkbox {
    width: var(--catalog-token-size-height-sm-L);
    height: var(--catalog-token-size-height-sm-L);
    border-radius: var(--catalog-token-radius-control-sm-l);
  }

  .react-aria-Checkbox[data-size="L"] .react-aria-CheckboxButton .checkbox svg {
    width: var(--catalog-token-size-height-sm-L);
    height: var(--catalog-token-size-height-sm-L);
  }

  .react-aria-Checkbox[data-size="XL"] .react-aria-CheckboxButton .checkbox {
    width: var(--catalog-token-size-height-sm-XL);
    height: var(--catalog-token-size-height-sm-XL);
    border-radius: var(--catalog-token-radius-control-sm-xl);
  }

  .react-aria-Checkbox[data-size="XL"] .react-aria-CheckboxButton .checkbox svg {
    width: var(--catalog-token-size-height-sm-XL);
    height: var(--catalog-token-size-height-sm-XL);
  }

  .react-aria-Checkbox {
    position: relative;
    white-space: nowrap;
  }

  .react-aria-Checkbox .react-aria-CheckboxButton .checkbox {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    border-style: solid;
    border-width: var(--border-width-thick);
    transition: all 0.2s ease;
  }

  .react-aria-Checkbox .react-aria-CheckboxButton .checkbox svg {
    fill: none;
    stroke: var(--checkmark-color);
    transition: all 0.2s ease;
  }


} /* @layer components */`;export{e as default};