var e=`/* ============================================================
 * AUTO-GENERATED from catalog Switch — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: toggle-indicator
 * ============================================================ */

@layer components {

.react-aria-Switch {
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
  position: relative;

  /* Default variant */
  color: var(--neutral-content);
  border: none;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-full);
  line-height: var(--catalog-token-text-sm--line-height);
  gap: var(--catalog-token-switch-gap-M, calc(var(--catalog-token-text-sm) * 10 / 14));
}

.react-aria-Switch:where([data-variant="default"]) {
  color: var(--neutral-content);
}

.react-aria-Switch:where([data-variant="default"][data-hovered]) {
  color: var(--neutral-content-hover);
}

.react-aria-Switch:where([data-variant="default"][data-focus-visible]) {
  color: var(--neutral-content-hover);
}

.react-aria-Switch:where([data-variant="default"][data-pressed]) {
  color: var(--neutral-content-hover);
}

.react-aria-Switch:where([data-variant="default"][data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-Switch:where([data-variant="emphasized"]) {
  color: var(--neutral-content);
}

.react-aria-Switch:where([data-variant="emphasized"][data-hovered]) {
  color: var(--neutral-content-hover);
}

.react-aria-Switch:where([data-variant="emphasized"][data-focus-visible]) {
  color: var(--neutral-content-hover);
}

.react-aria-Switch:where([data-variant="emphasized"][data-pressed]) {
  color: var(--neutral-content-hover);
}

.react-aria-Switch:where([data-variant="emphasized"][data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-Switch[data-size="S"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-full);
  line-height: var(--catalog-token-text-xs--line-height);
  gap: var(--catalog-token-switch-gap-S, calc(var(--catalog-token-text-xs) * 10 / 14));
}

.react-aria-Switch[data-size="M"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-full);
  line-height: var(--catalog-token-text-sm--line-height);
  gap: var(--catalog-token-switch-gap-M, calc(var(--catalog-token-text-sm) * 10 / 14));
}

.react-aria-Switch[data-size="L"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-full);
  line-height: var(--catalog-token-text-base--line-height);
  gap: var(--catalog-token-switch-gap-L, calc(var(--catalog-token-text-base) * 10 / 14));
}

.react-aria-Switch[data-size="XL"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-full);
  line-height: var(--catalog-token-text-lg--line-height);
  gap: var(--catalog-token-switch-gap-XL, calc(var(--catalog-token-text-lg) * 10 / 14));
}

.react-aria-Switch.react-aria-Switch:where([data-disabled]) {
  cursor: not-allowed;
}

.react-aria-Switch.react-aria-Switch {
  forced-color-adjust: none;
}

@media (forced-colors: active) {
.react-aria-Switch.react-aria-Switch {
  forced-color-adjust: auto;
}
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton {
  color: var(--neutral-content);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-hovered]) {
  color: var(--neutral-content-hover);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-focus-visible]) {
  color: var(--neutral-content-hover);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-pressed]) {
  color: var(--neutral-content-hover);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton .indicator {
  border-color: var(--neutral-fill);
  background: var(--bg);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-hovered]) .indicator {
  border-color: var(--neutral-fill-hover);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-focus-visible]) .indicator {
  border-color: var(--neutral-fill-hover);
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-pressed]) .indicator {
  border-color: var(--neutral-fill-hover);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-disabled]) .indicator {
  border-color: var(--fg-disabled);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-selected]) .indicator {
  border-color: transparent;
  background: var(--neutral-fill);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-selected][data-hovered]) .indicator {
  background: var(--neutral-fill-hover);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-selected][data-focus-visible]) .indicator {
  background: var(--neutral-fill-hover);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-selected][data-pressed]) .indicator {
  background: var(--neutral-fill-hover);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-selected][data-emphasized]) .indicator {
  background: var(--selection-accent);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-selected][data-emphasized][data-hovered]) .indicator {
  background: var(--selection-accent-hover);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-selected][data-emphasized][data-focus-visible]) .indicator {
  background: var(--selection-accent-hover);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-selected][data-emphasized][data-pressed]) .indicator {
  background: var(--selection-accent-hover);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-selected][data-disabled]) .indicator {
  background: var(--fg-disabled);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton .indicator::before {
  background: var(--neutral-fill);
  transform-origin: center;
  will-change: transform;
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-hovered]) .indicator::before {
  background: var(--neutral-fill-hover);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-focus-visible]) .indicator::before {
  background: var(--neutral-fill-hover);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-pressed]) .indicator::before {
  background: var(--neutral-fill-hover);
  transform: perspective(max(var(--catalog-press-height, 0px), calc(var(--catalog-press-width, 0px) / 3), 24px)) translate3d(0, 0, -2px);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-disabled]) .indicator::before {
  background: var(--fg-disabled);
}

.react-aria-Switch.react-aria-Switch .react-aria-SwitchButton:where([data-selected]) .indicator::before {
  background: var(--bg);
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-Switch[data-size="S"] {
  --sw-button-gap: var(--catalog-token-switch-gap-S, calc(var(--catalog-token-text-xs) * 10 / 14));
}

.react-aria-Switch[data-size="M"] {
  --sw-button-gap: var(--catalog-token-switch-gap-M, calc(var(--catalog-token-text-sm) * 10 / 14));
}

.react-aria-Switch[data-size="L"] {
  --sw-button-gap: var(--catalog-token-switch-gap-L, calc(var(--catalog-token-text-base) * 10 / 14));
}

.react-aria-Switch[data-size="XL"] {
  --sw-button-gap: var(--catalog-token-switch-gap-XL, calc(var(--catalog-token-text-lg) * 10 / 14));
}

.react-aria-Switch[data-size="S"] {
  --sw-mark-top: calc(calc(var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height)) * 1 / 2 + var(--catalog-token-size-height-sm-S) * -1 / 2);
}

.react-aria-Switch[data-size="M"] {
  --sw-mark-top: calc(calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * 1 / 2 + var(--catalog-token-size-height-sm-M) * -1 / 2);
}

.react-aria-Switch[data-size="L"] {
  --sw-mark-top: calc(calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)) * 1 / 2 + var(--catalog-token-size-height-sm-L) * -1 / 2);
}

.react-aria-Switch[data-size="XL"] {
  --sw-mark-top: calc(calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)) * 1 / 2 + var(--catalog-token-size-height-sm-XL) * -1 / 2);
}

.react-aria-Switch .indicator {
  margin-top: var(--sw-mark-top);
  flex-shrink: 0;
}

.react-aria-Switch[data-size="S"] {
  --sw-help-top: calc(var(--catalog-token-size-height-S) * 1 / 1 + calc(var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height)) * -1 / 1 + var(--catalog-token-text-xs) * -10 / 14);
}

.react-aria-Switch[data-size="M"] {
  --sw-help-top: calc(var(--catalog-token-size-height-M) * 1 / 1 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 1 + var(--catalog-token-text-sm) * -10 / 14);
}

.react-aria-Switch[data-size="L"] {
  --sw-help-top: calc(var(--catalog-token-size-height-L) * 1 / 1 + calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)) * -1 / 1 + var(--catalog-token-text-base) * -10 / 14);
}

.react-aria-Switch[data-size="XL"] {
  --sw-help-top: calc(var(--catalog-token-size-height-XL) * 1 / 1 + calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)) * -1 / 1 + var(--catalog-token-text-lg) * -10 / 14);
}

.react-aria-Switch > [slot="description"] {
  margin-top: var(--sw-help-top);
}


@media (forced-colors: active) {
  .react-aria-Switch {
    forced-color-adjust: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .react-aria-Switch {
    transition-duration: 0s !important;
  }
}

  .react-aria-Switch .react-aria-SwitchButton {
    display: inline-flex;
    align-items: flex-start;
    gap: var(--sw-button-gap);
  }


  .react-aria-Switch[data-size="S"] .react-aria-SwitchButton .indicator {
    width: calc(var(--catalog-token-text-xs) * 26 / 14);
    height: var(--catalog-token-size-height-sm-S);
    border-radius: var(--catalog-token-radius-full);
  }

  .react-aria-Switch[data-size="S"] .react-aria-SwitchButton .indicator::before {
    width: calc(var(--catalog-token-size-height-sm-S) - 8px);
    height: calc(var(--catalog-token-size-height-sm-S) - 8px);
    border-radius: var(--catalog-token-radius-full);
    margin: 0 2px;
  }

  .react-aria-Switch[data-size="S"][data-selected] .react-aria-SwitchButton .indicator::before {
    width: calc(var(--catalog-token-size-height-sm-S) - 6px);
    height: calc(var(--catalog-token-size-height-sm-S) - 6px);
    translate: calc(calc(var(--catalog-token-text-xs) * 26 / 14) - var(--catalog-token-size-height-sm-S) - 1px) 0;
  }

  .react-aria-Switch[data-size="M"] .react-aria-SwitchButton .indicator {
    width: calc(var(--catalog-token-text-sm) * 26 / 14);
    height: var(--catalog-token-size-height-sm-M);
    border-radius: var(--catalog-token-radius-full);
  }

  .react-aria-Switch[data-size="M"] .react-aria-SwitchButton .indicator::before {
    width: calc(var(--catalog-token-size-height-sm-M) - 8px);
    height: calc(var(--catalog-token-size-height-sm-M) - 8px);
    border-radius: var(--catalog-token-radius-full);
    margin: 0 2px;
  }

  .react-aria-Switch[data-size="M"][data-selected] .react-aria-SwitchButton .indicator::before {
    width: calc(var(--catalog-token-size-height-sm-M) - 6px);
    height: calc(var(--catalog-token-size-height-sm-M) - 6px);
    translate: calc(calc(var(--catalog-token-text-sm) * 26 / 14) - var(--catalog-token-size-height-sm-M) - 1px) 0;
  }

  .react-aria-Switch[data-size="L"] .react-aria-SwitchButton .indicator {
    width: calc(var(--catalog-token-text-base) * 26 / 14);
    height: var(--catalog-token-size-height-sm-L);
    border-radius: var(--catalog-token-radius-full);
  }

  .react-aria-Switch[data-size="L"] .react-aria-SwitchButton .indicator::before {
    width: calc(var(--catalog-token-size-height-sm-L) - 8px);
    height: calc(var(--catalog-token-size-height-sm-L) - 8px);
    border-radius: var(--catalog-token-radius-full);
    margin: 0 2px;
  }

  .react-aria-Switch[data-size="L"][data-selected] .react-aria-SwitchButton .indicator::before {
    width: calc(var(--catalog-token-size-height-sm-L) - 6px);
    height: calc(var(--catalog-token-size-height-sm-L) - 6px);
    translate: calc(calc(var(--catalog-token-text-base) * 26 / 14) - var(--catalog-token-size-height-sm-L) - 1px) 0;
  }

  .react-aria-Switch[data-size="XL"] .react-aria-SwitchButton .indicator {
    width: calc(var(--catalog-token-text-lg) * 26 / 14);
    height: var(--catalog-token-size-height-sm-XL);
    border-radius: var(--catalog-token-radius-full);
  }

  .react-aria-Switch[data-size="XL"] .react-aria-SwitchButton .indicator::before {
    width: calc(var(--catalog-token-size-height-sm-XL) - 8px);
    height: calc(var(--catalog-token-size-height-sm-XL) - 8px);
    border-radius: var(--catalog-token-radius-full);
    margin: 0 2px;
  }

  .react-aria-Switch[data-size="XL"][data-selected] .react-aria-SwitchButton .indicator::before {
    width: calc(var(--catalog-token-size-height-sm-XL) - 6px);
    height: calc(var(--catalog-token-size-height-sm-XL) - 6px);
    translate: calc(calc(var(--catalog-token-text-lg) * 26 / 14) - var(--catalog-token-size-height-sm-XL) - 1px) 0;
  }

  .react-aria-Switch .react-aria-SwitchButton .indicator {
    display: flex;
    align-items: center;
    border-style: solid;
    border-width: var(--border-width-thick);
    transition: all 200ms;
  }

  .react-aria-Switch .react-aria-SwitchButton .indicator::before {
    content: "";
    display: block;
    transition: all 200ms;
  }


} /* @layer components */`;export{e as default};