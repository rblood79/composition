var e=`/* ============================================================
 * AUTO-GENERATED from catalog Card — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-Card {
  /* Base styles — archetype: default */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  overflow: clip;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;

  /* Default variant */
  background: var(--bg-elevated);
  color: var(--fg);
  border: var(--border-width-thin) solid transparent;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-lg);
  border-width: var(--border-width-thin);
}

.react-aria-Card:where([data-variant="primary"]) {
  background: var(--bg-elevated);
}

.react-aria-Card:where([data-variant="secondary"]) {
  background: var(--bg-overlay);
}

.react-aria-Card:where([data-variant="tertiary"]) {
  background: transparent;
}

.react-aria-Card:where([data-variant="quiet"]) {
  background: transparent;
}

.react-aria-Card:where([data-variant="primary"]) {
  color: var(--fg);
}

.react-aria-Card:where([data-variant="secondary"]) {
  color: var(--fg);
}

.react-aria-Card:where([data-variant="tertiary"]) {
  color: var(--fg);
}

.react-aria-Card:where([data-variant="quiet"]) {
  color: var(--fg);
}

.react-aria-Card:where([data-variant="primary"]) {
  border-color: transparent;
}

.react-aria-Card:where([data-variant="secondary"]) {
  border-color: transparent;
}

.react-aria-Card:where([data-variant="tertiary"]) {
  border-color: var(--neutral-surface);
}

.react-aria-Card:where([data-variant="tertiary"][data-hovered]) {
  border-color: var(--neutral-surface-hover);
}

.react-aria-Card:where([data-variant="tertiary"][data-focus-visible]) {
  border-color: var(--neutral-surface-hover);
}

.react-aria-Card:where([data-variant="tertiary"][data-selected]) {
  border-color: transparent;
}

.react-aria-Card:where([data-variant="quiet"]) {
  border-color: transparent;
}

.react-aria-Card[data-size="XS"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-sm);
  border-width: var(--border-width-thin);
}

.react-aria-Card[data-size="S"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-md);
  border-width: var(--border-width-thin);
}

.react-aria-Card[data-size="M"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-lg);
  border-width: var(--border-width-thin);
}

.react-aria-Card[data-size="L"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-xl);
  border-width: var(--border-width-thin);
}

.react-aria-Card[data-size="XL"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-xl);
  border-width: var(--border-width-thin);
}

.react-aria-Card.react-aria-Card:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-Card.react-aria-Card:where([data-focus-visible]) {
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Card.react-aria-Card:where([data-disabled]) {
  opacity: 0.38;
}

.react-aria-Card.react-aria-Card {
  cursor: pointer;
}

.react-aria-Card.react-aria-Card:where([data-disabled]) {
  cursor: not-allowed;
}

.react-aria-Card.react-aria-Card:where([data-disabled]) {
  pointer-events: none;
}

.react-aria-Card.react-aria-Card {
  will-change: transform;
}

.react-aria-Card.react-aria-Card:where([data-variant="quiet"]) {
  will-change: auto;
}

.react-aria-Card.react-aria-Card:where([data-pressed]) {
  transform: perspective(max(var(--catalog-press-height, 0px), calc(var(--catalog-press-width, 0px) / 3), 24px)) translate3d(0, 0, -2px);
}

.react-aria-Card.react-aria-Card:where([data-pressed][data-variant="quiet"]) {
  transform: none;
}

.react-aria-Card.react-aria-Card {
  transition: transform 150ms cubic-bezier(0.45, 0, 0.4, 1);
}

.react-aria-Card.react-aria-Card {
  box-shadow: var(--shadow-sm);
}

.react-aria-Card.react-aria-Card:where([data-hovered]) {
  box-shadow: var(--shadow-md);
}

.react-aria-Card.react-aria-Card:where([data-focus-visible]) {
  box-shadow: var(--shadow-md);
}

.react-aria-Card.react-aria-Card:where([data-selected]) {
  box-shadow: var(--shadow-md);
}

.react-aria-Card.react-aria-Card:where([data-variant="tertiary"]) {
  box-shadow: none;
}

.react-aria-Card.react-aria-Card:where([data-variant="quiet"]) {
  box-shadow: none;
}

.react-aria-Card.react-aria-Card:where([data-variant="quiet"]) .react-aria-CardPreview {
  will-change: transform;
  transition: transform 150ms cubic-bezier(0.45, 0, 0.4, 1);
}

.react-aria-Card.react-aria-Card:where([data-variant="quiet"][data-pressed]) .react-aria-CardPreview {
  transform: perspective(max(var(--catalog-press-height, 0px), calc(var(--catalog-press-width, 0px) / 3), 24px)) translate3d(0, 0, -2px);
}

.react-aria-Card.react-aria-Card:where([data-variant="quiet"][data-hovered]) .react-aria-CardPreview {
  box-shadow: var(--shadow-md);
}

.react-aria-Card.react-aria-Card:where([data-variant="quiet"][data-focus-visible]) .react-aria-CardPreview {
  box-shadow: var(--shadow-md);
}

.react-aria-Card.react-aria-Card:where([data-variant="quiet"][data-selected]) .react-aria-CardPreview {
  box-shadow: var(--shadow-md);
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-Card[data-size="XS"] {
  width: calc(var(--catalog-token-size-unit) * 112 / 1);
}

.react-aria-Card[data-size="S"] {
  width: calc(var(--catalog-token-size-unit) * 192 / 1);
}

.react-aria-Card[data-size="M"] {
  width: calc(var(--catalog-token-size-unit) * 240 / 1);
}

.react-aria-Card[data-size="L"] {
  width: calc(var(--catalog-token-size-unit) * 320 / 1);
}

.react-aria-Card[data-size="XL"] {
  width: calc(var(--catalog-token-size-unit) * 400 / 1);
}

.react-aria-Card[data-variant="quiet"] {
  overflow: visible;
}


@media (forced-colors: active) {
  .react-aria-Card {
    forced-color-adjust: auto;
  }
}


  .react-aria-Card > .react-aria-Content {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: var(--spacing-sm);
  }

  .react-aria-Card > .react-aria-Footer {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: flex-end;
    gap: var(--spacing-sm);
  }

  .react-aria-Card .react-aria-Text[slot="title"] {
    font-weight: 700;
  }

  .react-aria-Card > .react-aria-Image[slot="thumbnail"] {
    border-radius: var(--catalog-token-radius-md);
  }

  .react-aria-Card .react-aria-Text[slot="description"] {
    font-weight: 400;
  }


  .react-aria-Card[data-size="XS"] > .react-aria-Content {
    gap: var(--spacing-sm);
  }

  .react-aria-Card[data-size="XS"] > .react-aria-Footer {
    gap: var(--spacing-sm);
  }

  .react-aria-Card[data-size="XS"] .react-aria-Text[slot="title"] {
    font-size: 12px;
  }

  .react-aria-Card[data-size="XS"] .react-aria-Text[slot="description"] {
    font-size: 11px;
  }

  .react-aria-Card[data-size="XS"] > .react-aria-Image[slot="thumbnail"] {
    width: calc(var(--catalog-token-size-unit) * 24 / 1);
    height: calc(var(--catalog-token-size-unit) * 24 / 1);
    border-radius: var(--catalog-token-radius-sm);
  }

  .react-aria-Card[data-size="S"] > .react-aria-Content {
    gap: var(--spacing-sm);
  }

  .react-aria-Card[data-size="S"] > .react-aria-Footer {
    gap: var(--spacing-sm);
  }

  .react-aria-Card[data-size="S"] .react-aria-Text[slot="title"] {
    font-size: 12px;
  }

  .react-aria-Card[data-size="S"] .react-aria-Text[slot="description"] {
    font-size: 11px;
  }

  .react-aria-Card[data-size="S"] > .react-aria-Image[slot="thumbnail"] {
    width: calc(var(--catalog-token-size-unit) * 36 / 1);
    height: calc(var(--catalog-token-size-unit) * 36 / 1);
    border-radius: var(--catalog-token-radius-sm);
  }

  .react-aria-Card[data-size="M"] > .react-aria-Content {
    gap: var(--spacing-sm);
  }

  .react-aria-Card[data-size="M"] > .react-aria-Footer {
    gap: var(--spacing-sm);
  }

  .react-aria-Card[data-size="M"] .react-aria-Text[slot="title"] {
    font-size: 14px;
  }

  .react-aria-Card[data-size="M"] .react-aria-Text[slot="description"] {
    font-size: 12px;
  }

  .react-aria-Card[data-size="M"] > .react-aria-Image[slot="thumbnail"] {
    width: calc(var(--catalog-token-size-unit) * 40 / 1);
    height: calc(var(--catalog-token-size-unit) * 40 / 1);
  }

  .react-aria-Card[data-size="L"] > .react-aria-Content {
    gap: var(--spacing-sm);
  }

  .react-aria-Card[data-size="L"] > .react-aria-Footer {
    gap: var(--spacing-sm);
  }

  .react-aria-Card[data-size="L"] .react-aria-Text[slot="title"] {
    font-size: 16px;
  }

  .react-aria-Card[data-size="L"] .react-aria-Text[slot="description"] {
    font-size: 14px;
  }

  .react-aria-Card[data-size="L"] > .react-aria-Image[slot="thumbnail"] {
    width: calc(var(--catalog-token-size-unit) * 44 / 1);
    height: calc(var(--catalog-token-size-unit) * 44 / 1);
  }

  .react-aria-Card[data-size="XL"] > .react-aria-Content {
    gap: var(--spacing-sm);
  }

  .react-aria-Card[data-size="XL"] > .react-aria-Footer {
    gap: var(--spacing-sm);
  }

  .react-aria-Card[data-size="XL"] .react-aria-Text[slot="title"] {
    font-size: 18px;
  }

  .react-aria-Card[data-size="XL"] .react-aria-Text[slot="description"] {
    font-size: 16px;
  }

  .react-aria-Card[data-size="XL"] > .react-aria-Image[slot="thumbnail"] {
    width: calc(var(--catalog-token-size-unit) * 56 / 1);
    height: calc(var(--catalog-token-size-unit) * 56 / 1);
  }


  .react-aria-Card {
    text-decoration: none;
  }


} /* @layer components */`;export{e as default};