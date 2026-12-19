var e=`/* ============================================================
 * AUTO-GENERATED from catalog Dialog — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-Dialog {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: 310px;
  max-width: 100%;
  overflow: auto;
  display: flex;
  flex-direction: column;
  position: relative;

  /* Default variant */
  background: var(--bg-inset);
  color: var(--fg);
  border: none;

  /* Default size */
  height: auto;
  padding: 32px 32px;
  font-size: var(--catalog-token-text-base);
  border-radius: 16px;
  gap: 16px;
}

.react-aria-Dialog:where([data-variant="default"]) {
  background: var(--bg-inset);
  color: var(--fg);
}

.react-aria-Dialog[data-size="XS"] {
  height: auto;
  padding: 32px 32px;
  font-size: var(--catalog-token-text-sm);
  border-radius: 16px;
  gap: 16px;
}

.react-aria-Dialog[data-size="S"] {
  height: auto;
  padding: 32px 32px;
  font-size: var(--catalog-token-text-base);
  border-radius: 16px;
  gap: 16px;
}

.react-aria-Dialog[data-size="M"] {
  height: auto;
  padding: 32px 32px;
  font-size: var(--catalog-token-text-base);
  border-radius: 16px;
  gap: 16px;
}

.react-aria-Dialog[data-size="L"] {
  height: auto;
  padding: 32px 32px;
  font-size: var(--catalog-token-text-lg);
  border-radius: 16px;
  gap: 16px;
}

.react-aria-Dialog[data-size="XL"] {
  height: auto;
  padding: 32px 32px;
  font-size: var(--catalog-token-text-xl);
  border-radius: 16px;
  gap: 16px;
}

.react-aria-Dialog.react-aria-Dialog:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-Dialog[data-padding="none"] {
  padding: 0;
}


@media (forced-colors: active) {
  .react-aria-Dialog {
    forced-color-adjust: auto;
  }
}


  .react-aria-Dialog > .react-aria-ButtonGroup {
    margin-top: var(--spacing-lg);
    margin-left: auto;
  }


  .react-aria-Dialog[data-size="XS"] > .react-aria-ButtonGroup {
    margin-top: var(--spacing-lg);
  }

  .react-aria-Dialog[data-size="S"] > .react-aria-ButtonGroup {
    margin-top: var(--spacing-lg);
  }

  .react-aria-Dialog[data-size="M"] > .react-aria-ButtonGroup {
    margin-top: var(--spacing-lg);
  }

  .react-aria-Dialog[data-size="L"] > .react-aria-ButtonGroup {
    margin-top: var(--spacing-lg);
  }

  .react-aria-Dialog[data-size="XL"] > .react-aria-ButtonGroup {
    margin-top: var(--spacing-lg);
  }


  .react-aria-Dialog {
    outline: none;
    max-height: inherit;
  }

  .react-aria-Dialog > .dialog-close-button {
    position: absolute;
    top: 12px;
    right: 12px;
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

  .react-aria-Dialog > .dialog-close-button[data-pressed] {
    transform: perspective(max(var(--catalog-press-height, 0px), calc(var(--catalog-press-width, 0px) / 3), 24px)) translate3d(0, 0, -2px);
  }

  .react-aria-Dialog > .dialog-close-button svg {
    width: 12px;
    height: 12px;
  }

  .react-aria-Dialog > .dialog-close-button:is([data-hovered], [data-pressed], [data-focus-visible]) {
    background: var(--neutral-surface-hover);
  }

  .react-aria-Dialog > .dialog-close-button[data-focus-visible] {
    outline: var(--focus-ring-width) solid var(--focus-ring);
    outline-offset: var(--focus-ring-offset);
  }


} /* @layer components */`;export{e as default};