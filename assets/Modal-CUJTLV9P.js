var e=`/* ============================================================
 * AUTO-GENERATED from catalog Modal — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: overlay
 * ============================================================ */

@layer components {

.react-aria-Modal {
  /* Base styles — archetype: overlay */
    position: fixed;
    box-sizing: border-box;

  /* Default variant */
  background: var(--bg-inset);
  color: var(--fg);
  border: none;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-xl);
  gap: 8px;
}

.react-aria-Modal:where([data-variant="default"]) {
  background: var(--bg-inset);
  color: var(--fg);
}

.react-aria-Modal.react-aria-Modal:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Modal.react-aria-Modal:where([data-dialog-trigger]) {
  position: relative;
  max-height: 90vh;
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-Modal[data-size="S"] {
  width: calc(var(--catalog-token-size-unit) * 400 / 1);
  max-width: 90vw;
  max-height: 90vh;
}

.react-aria-Modal[data-size="S"] > .react-aria-Dialog {
  width: 100%;
}

.react-aria-Modal[data-size="M"] {
  width: calc(var(--catalog-token-size-unit) * 480 / 1);
  max-width: 90vw;
  max-height: 90vh;
}

.react-aria-Modal[data-size="M"] > .react-aria-Dialog {
  width: 100%;
}

.react-aria-Modal[data-size="L"] {
  width: calc(var(--catalog-token-size-unit) * 640 / 1);
  max-width: 90vw;
  max-height: 90vh;
}

.react-aria-Modal[data-size="L"] > .react-aria-Dialog {
  width: 100%;
}

.react-aria-Modal[data-size="XL"] {
  width: calc(var(--catalog-token-size-unit) * 960 / 1);
  max-width: 90vw;
  max-height: 90vh;
}

.react-aria-Modal[data-size="XL"] > .react-aria-Dialog {
  width: 100%;
}

.react-aria-Modal[data-size="fullscreen"] {
  width: calc(100% - 40px);
  height: calc(100% - 40px);
  max-width: none;
  max-height: none;
}

.react-aria-Modal[data-size="fullscreen"] > .react-aria-Dialog {
  width: 100%;
  height: 100%;
}

.react-aria-Modal[data-size="fullscreenTakeover"] {
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  border-radius: 0;
}

.react-aria-Modal[data-size="fullscreenTakeover"] > .react-aria-Dialog {
  width: 100%;
  height: 100%;
  border-radius: 0;
}


@media (forced-colors: active) {
  .react-aria-Modal {
    forced-color-adjust: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .react-aria-Modal {
    transition-duration: 0s !important;
  }
}

} /* @layer components */`;export{e as default};