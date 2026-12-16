var e=`/* ============================================================
 * AUTO-GENERATED from catalog ToggleButtonGroup — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-ToggleButtonGroup {
  /* Base styles — archetype: default */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);
    width: fit-content;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  height: fit-content;
  display: flex;
  align-items: center;

  /* Default size */
  font-size: var(--catalog-token-text-sm);
  border-radius: 0;
  gap: 8px;
}

.react-aria-ToggleButtonGroup {
  color: var(--fg);
}

.react-aria-ToggleButtonGroup:where([data-static-color="black"]) {
  color: var(--color-black);
}

.react-aria-ToggleButtonGroup:where([data-static-color="black"][data-hovered]) {
  color: var(--color-black);
}

.react-aria-ToggleButtonGroup:where([data-static-color="black"][data-pressed]) {
  color: var(--color-black);
}

.react-aria-ToggleButtonGroup:where([data-static-color="white"]) {
  color: var(--color-white);
}

.react-aria-ToggleButtonGroup:where([data-static-color="white"][data-hovered]) {
  color: var(--color-white);
}

.react-aria-ToggleButtonGroup:where([data-static-color="white"][data-pressed]) {
  color: var(--color-white);
}

.react-aria-ToggleButtonGroup[data-size="XS"] {
  font-size: var(--catalog-token-text-2xs);
  border-radius: 0;
  gap: 4px;
}

.react-aria-ToggleButtonGroup[data-size="S"] {
  font-size: var(--catalog-token-text-xs);
  border-radius: 0;
  gap: 4px;
}

.react-aria-ToggleButtonGroup[data-size="M"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: 0;
  gap: 8px;
}

.react-aria-ToggleButtonGroup[data-size="L"] {
  font-size: var(--catalog-token-text-base);
  border-radius: 0;
  gap: 8px;
}

.react-aria-ToggleButtonGroup[data-size="XL"] {
  font-size: var(--catalog-token-text-lg);
  border-radius: 0;
  gap: 8px;
}

.react-aria-ToggleButtonGroup.react-aria-ToggleButtonGroup:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-ToggleButtonGroup.react-aria-ToggleButtonGroup:where([data-disabled]) {
  opacity: 1;
  cursor: not-allowed;
  pointer-events: none;
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-ToggleButtonGroup[data-size="XS"] {
  --btn-border-radius: var(--catalog-token-radius-sm);
}

.react-aria-ToggleButtonGroup[data-size="S"] {
  --btn-border-radius: var(--catalog-token-radius-control-s);
}

.react-aria-ToggleButtonGroup[data-size="M"] {
  --btn-border-radius: var(--catalog-token-radius-control-m);
}

.react-aria-ToggleButtonGroup[data-size="L"] {
  --btn-border-radius: var(--catalog-token-radius-control-l);
}

.react-aria-ToggleButtonGroup[data-size="XL"] {
  --btn-border-radius: var(--catalog-token-radius-control-xl);
}

.react-aria-ToggleButtonGroup[data-orientation="horizontal"] {
  flex-direction: row;
}

.react-aria-ToggleButtonGroup[data-orientation="vertical"] {
  flex-direction: column;
  width: fit-content;
}

.react-aria-ToggleButtonGroup[data-density="compact"] {
  gap: var(--spacing-2xs);
}


/* ── Indicator Mode ── */
.react-aria-ToggleButtonGroup[data-indicator="true"] {
  --button-color: var(--bg-muted);
}

.react-aria-ToggleButtonGroup[data-indicator="true"] .react-aria-ToggleButton .react-aria-SelectionIndicator {
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: var(--btn-border-radius);
  box-shadow: var(--shadow-sm);
  pointer-events: none;
  opacity: 0;
  transition: opacity 200ms cubic-bezier(0.16, 1, 0.3, 1), translate 200ms cubic-bezier(0.16, 1, 0.3, 1), width 200ms cubic-bezier(0.16, 1, 0.3, 1), height 200ms cubic-bezier(0.16, 1, 0.3, 1);
}

.react-aria-ToggleButtonGroup[data-indicator="true"] .react-aria-ToggleButton[data-selected] .react-aria-SelectionIndicator {
  opacity: 1;
}

.react-aria-ToggleButtonGroup[data-indicator="true"] .react-aria-ToggleButton {
  position: relative;
  z-index: 0;
  background: transparent;
  border-color: transparent;
  border-width: 0;
  color: var(--button-text);
}

@media (prefers-reduced-motion: reduce) {
  .react-aria-ToggleButtonGroup[data-indicator="true"] .react-aria-ToggleButton .react-aria-SelectionIndicator {
    transition: none;
  }
}


@media (forced-colors: active) {
  .react-aria-ToggleButtonGroup {
    forced-color-adjust: auto;
  }
}


  .react-aria-ToggleButtonGroup[data-indicator="true"] .react-aria-ToggleButton {
    will-change: auto;
  }

  .react-aria-ToggleButtonGroup[data-indicator="true"] .react-aria-ToggleButton[data-pressed] {
    transform: none;
  }

  .react-aria-ToggleButtonGroup .react-aria-ToggleButton > span {
    display: inherit;
    min-width: 0px;
    align-items: center;
    justify-content: center;
    gap: inherit;
    transition: transform 150ms cubic-bezier(0.45, 0, 0.4, 1);
    will-change: transform;
  }

  .react-aria-ToggleButtonGroup[data-indicator="true"] .react-aria-ToggleButton[data-pressed] > span {
    transform: perspective(max(var(--catalog-press-height, 0px), calc(var(--catalog-press-width, 0px) / 3), 24px)) translate3d(0, 0, -2px);
  }


} /* @layer components */`;export{e as default};