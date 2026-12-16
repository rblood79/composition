var e=`/* ============================================================
 * AUTO-GENERATED from catalog Toast — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: alert
 * ============================================================ */

@layer components {

.react-aria-Toast {
  /* Base styles — archetype: alert */
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    box-sizing: border-box;
    width: 100%;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  box-shadow: var(--shadow-md);
  width: fit-content;
  display: flex;
  flex-direction: row;
  align-items: center;
  position: relative;
  box-sizing: border-box;
  padding-top: 12px;
  padding-right: var(--catalog-token-size-toast-padding-end);
  padding-bottom: 12px;
  padding-left: var(--catalog-token-size-toast-padding-start-icon);

  /* Default variant */
  background: var(--informative-background);
  color: var(--color-white);
  border: var(--border-width-none) solid var(--informative);

  /* Default size */
  height: auto;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-lg);
  border-width: var(--border-width-none);
  min-height: calc(var(--catalog-token-size-unit) * 56 / 1);
  max-width: calc(var(--catalog-token-size-unit) * 336 / 1);
  gap: 24px;
  --icon-size: var(--catalog-token-toast-icon-size-M, var(--catalog-token-size-icon-M));
}

.react-aria-Toast:where([data-variant="neutral"]) {
  background: var(--fg-muted);
  color: var(--color-white);
  border-color: var(--fg-muted);
}

.react-aria-Toast:where([data-variant="neutral"][data-hovered]) {
  background: var(--fg-muted);
}

.react-aria-Toast:where([data-variant="neutral"][data-pressed]) {
  background: var(--fg-muted);
}

.react-aria-Toast:where([data-variant="info"]) {
  background: var(--informative-background);
  color: var(--color-white);
  border-color: var(--informative);
}

.react-aria-Toast:where([data-variant="info"][data-hovered]) {
  background: var(--informative-background);
}

.react-aria-Toast:where([data-variant="info"][data-pressed]) {
  background: var(--informative-background);
}

.react-aria-Toast:where([data-variant="positive"]) {
  background: var(--positive-background);
  color: var(--color-white);
  border-color: var(--positive);
}

.react-aria-Toast:where([data-variant="positive"][data-hovered]) {
  background: var(--positive-background);
}

.react-aria-Toast:where([data-variant="positive"][data-pressed]) {
  background: var(--positive-background);
}

.react-aria-Toast:where([data-variant="negative"]) {
  background: var(--negative-background);
  color: var(--color-white);
  border-color: var(--negative);
}

.react-aria-Toast:where([data-variant="negative"][data-hovered]) {
  background: var(--negative-background);
}

.react-aria-Toast:where([data-variant="negative"][data-pressed]) {
  background: var(--negative-background);
}

.react-aria-Toast.react-aria-Toast:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Toast.react-aria-Toast:where([data-disabled]) {
  opacity: 0.38;
  cursor: not-allowed;
  pointer-events: none;
}

.react-aria-Toast.react-aria-Toast:where([data-variant="neutral"]) {
  padding: 12px var(--catalog-token-size-toast-padding-end) 12px var(--catalog-token-size-toast-padding-start-icon);
  padding-left: 16px;
}

.react-aria-Toast.react-aria-Toast:where([data-variant="info"]) {
  padding: 12px var(--catalog-token-size-toast-padding-end) 12px var(--catalog-token-size-toast-padding-start-icon);
}

.react-aria-Toast.react-aria-Toast:where([data-variant="positive"]) {
  padding: 12px var(--catalog-token-size-toast-padding-end) 12px var(--catalog-token-size-toast-padding-start-icon);
}

.react-aria-Toast.react-aria-Toast:where([data-variant="negative"]) {
  padding: 12px var(--catalog-token-size-toast-padding-end) 12px var(--catalog-token-size-toast-padding-start-icon);
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-Toast {
    forced-color-adjust: auto;
  }
}


  @media (forced-colors: active) {
    .react-aria-Toast {
      outline: 1px solid CanvasText;
      outline-offset: -1px;
    }
  }

  .react-aria-Toast > .toast-variant-icon {
    position: absolute;
    left: 16px;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    color: inherit;
    pointer-events: none;
  }

  .react-aria-Toast > .toast-variant-icon svg {
    width: var(--catalog-token-size-icon-M);
    height: var(--catalog-token-size-icon-M);
  }

  .react-aria-Toast > .toast-close-button {
    position: absolute;
    right: 8px;
    top: 50%;
    transform: translateY(-50%);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--catalog-token-size-height-M);
    height: var(--catalog-token-size-height-M);
    padding: 0;
    border: none;
    border-radius: var(--catalog-token-radius-full);
    background: transparent;
    color: inherit;
    outline: none;
    transition: background-color 130ms ease-in-out, transform 150ms cubic-bezier(0.45, 0, 0.4, 1);
    will-change: transform;
  }

  .react-aria-Toast > .toast-close-button[data-pressed] {
    transform: translateY(-50%) perspective(max(var(--catalog-press-height, 0px), calc(var(--catalog-press-width, 0px) / 3), 24px)) translate3d(0, 0, -2px);
  }

  .react-aria-Toast > .toast-close-button svg {
    width: 12px;
    height: 12px;
  }

  .react-aria-Toast > .toast-close-button:is([data-hovered], [data-pressed], [data-focus-visible]) {
    background: var(--static-white-200);
  }

  .react-aria-Toast > .toast-close-button[data-focus-visible] {
    outline: var(--focus-ring-width) solid white;
    outline-offset: var(--focus-ring-offset);
  }


} /* @layer components */`;export{e as default};