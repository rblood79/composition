var e=`/* ============================================================
 * AUTO-GENERATED from catalog Meter — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: progress
 * ============================================================ */

@layer components {

.react-aria-Meter {
  /* Base styles — archetype: progress */
    display: grid;
    box-sizing: border-box;
    box-sizing: border-box;
    row-gap: var(--spacing-xs);
    column-gap: var(--spacing-md);
    width: 100%;
    color: var(--fg);
    font-size: var(--catalog-token-text-sm);
    --fill-color: var(--informative-visual);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: grid;
  grid-template-areas: "label value" "bar bar";
  grid-template-columns: 1fr auto;

  /* Default size */
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-sm);
  line-height: var(--catalog-token-text-sm--line-height);
  min-width: var(--catalog-token-size-bar-min-width);
  max-width: calc(var(--catalog-token-size-unit) * 768 / 1);
  gap: 4px;
  column-gap: 12px;
}

.react-aria-Meter {
  color: var(--fg);
}

.react-aria-Meter:where([data-static-color="black"]) {
  color: var(--color-black);
}

.react-aria-Meter:where([data-static-color="black"][data-hovered]) {
  color: var(--color-black);
}

.react-aria-Meter:where([data-static-color="black"][data-pressed]) {
  color: var(--color-black);
}

.react-aria-Meter:where([data-static-color="white"]) {
  color: var(--color-white);
}

.react-aria-Meter:where([data-static-color="white"][data-hovered]) {
  color: var(--color-white);
}

.react-aria-Meter:where([data-static-color="white"][data-pressed]) {
  color: var(--color-white);
}

.react-aria-Meter:where([data-variant="positive"]) {
  color: var(--fg);
}

.react-aria-Meter:where([data-variant="positive"][data-static-color="black"]) {
  color: var(--color-black);
}

.react-aria-Meter:where([data-variant="positive"][data-static-color="black"][data-hovered]) {
  color: var(--color-black);
}

.react-aria-Meter:where([data-variant="positive"][data-static-color="black"][data-pressed]) {
  color: var(--color-black);
}

.react-aria-Meter:where([data-variant="positive"][data-static-color="white"]) {
  color: var(--color-white);
}

.react-aria-Meter:where([data-variant="positive"][data-static-color="white"][data-hovered]) {
  color: var(--color-white);
}

.react-aria-Meter:where([data-variant="positive"][data-static-color="white"][data-pressed]) {
  color: var(--color-white);
}

.react-aria-Meter:where([data-variant="notice"]) {
  color: var(--fg);
}

.react-aria-Meter:where([data-variant="notice"][data-static-color="black"]) {
  color: var(--color-black);
}

.react-aria-Meter:where([data-variant="notice"][data-static-color="black"][data-hovered]) {
  color: var(--color-black);
}

.react-aria-Meter:where([data-variant="notice"][data-static-color="black"][data-pressed]) {
  color: var(--color-black);
}

.react-aria-Meter:where([data-variant="notice"][data-static-color="white"]) {
  color: var(--color-white);
}

.react-aria-Meter:where([data-variant="notice"][data-static-color="white"][data-hovered]) {
  color: var(--color-white);
}

.react-aria-Meter:where([data-variant="notice"][data-static-color="white"][data-pressed]) {
  color: var(--color-white);
}

.react-aria-Meter:where([data-variant="negative"]) {
  color: var(--fg);
}

.react-aria-Meter:where([data-variant="negative"][data-static-color="black"]) {
  color: var(--color-black);
}

.react-aria-Meter:where([data-variant="negative"][data-static-color="black"][data-hovered]) {
  color: var(--color-black);
}

.react-aria-Meter:where([data-variant="negative"][data-static-color="black"][data-pressed]) {
  color: var(--color-black);
}

.react-aria-Meter:where([data-variant="negative"][data-static-color="white"]) {
  color: var(--color-white);
}

.react-aria-Meter:where([data-variant="negative"][data-static-color="white"][data-hovered]) {
  color: var(--color-white);
}

.react-aria-Meter:where([data-variant="negative"][data-static-color="white"][data-pressed]) {
  color: var(--color-white);
}

.react-aria-Meter[data-size="S"] {
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-sm);
  line-height: var(--catalog-token-text-xs--line-height);
  min-width: var(--catalog-token-size-bar-min-width);
  max-width: calc(var(--catalog-token-size-unit) * 768 / 1);
  gap: 4px;
  column-gap: 12px;
}

.react-aria-Meter[data-size="M"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-sm);
  line-height: var(--catalog-token-text-sm--line-height);
  min-width: var(--catalog-token-size-bar-min-width);
  max-width: calc(var(--catalog-token-size-unit) * 768 / 1);
  gap: 4px;
  column-gap: 12px;
}

.react-aria-Meter[data-size="L"] {
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-md);
  line-height: var(--catalog-token-text-base--line-height);
  min-width: var(--catalog-token-size-bar-min-width);
  max-width: calc(var(--catalog-token-size-unit) * 768 / 1);
  gap: 4px;
  column-gap: 12px;
}

.react-aria-Meter[data-size="XL"] {
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-lg);
  line-height: var(--catalog-token-text-lg--line-height);
  min-width: var(--catalog-token-size-bar-min-width);
  max-width: calc(var(--catalog-token-size-unit) * 768 / 1);
  gap: 4px;
  column-gap: 12px;
}

.react-aria-Meter.react-aria-Meter:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Meter.react-aria-Meter:where([data-disabled]) {
  opacity: 0.38;
  cursor: not-allowed;
  pointer-events: none;
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-Meter[data-label-position="side"] {
  display: flex;
  flex-direction: row;
  align-items: center;
}

.react-aria-Meter[data-label-position="side"] .bar {
  order: 1;
  flex: 1;
}

.react-aria-Meter[data-label-position="side"] .value {
  order: 2;
}

.react-aria-Meter[data-variant="informative"] {
  --fill-color: var(--informative-visual);
}

.react-aria-Meter[data-variant="positive"] {
  --fill-color: var(--positive-visual);
}

.react-aria-Meter[data-variant="notice"] {
  --fill-color: var(--notice-visual);
}

.react-aria-Meter[data-variant="negative"] {
  --fill-color: var(--negative-visual);
}

.react-aria-Meter[data-disabled="true"] {
  opacity: 0.38;
  cursor: not-allowed;
  pointer-events: none;
}


@media (forced-colors: active) {
  .react-aria-Meter {
    forced-color-adjust: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .react-aria-Meter {
    transition-duration: 0s !important;
  }
}

  .react-aria-Meter .react-aria-Label {
    grid-area: label;
    white-space: nowrap;
  }

  .react-aria-Meter .value {
    grid-area: value;
    font-size: var(--catalog-token-text-sm);
    color: var(--fg-muted);
    white-space: nowrap;
  }

  .react-aria-Meter .bar {
    grid-area: bar;
    box-shadow: var(--inset-shadow-xs);
    forced-color-adjust: none;
    height: calc(var(--catalog-token-size-unit) * 6 / 1);
    border-radius: var(--catalog-token-radius-sm);
    overflow: hidden;
    background: var(--bg-muted);
  }

  .react-aria-Meter .fill {
    background: var(--fill-color);
    height: 100%;
    transition: width 200ms ease-out;
    forced-color-adjust: auto;
  }


  .react-aria-Meter[data-size="S"] .bar {
    height: calc(var(--catalog-token-size-unit) * 4 / 1);
    border-radius: var(--catalog-token-radius-sm);
  }

  .react-aria-Meter[data-size="S"] .value {
    font-size: var(--catalog-token-text-xs);
  }

  .react-aria-Meter[data-size="M"] .bar {
    height: calc(var(--catalog-token-size-unit) * 6 / 1);
    border-radius: var(--catalog-token-radius-sm);
  }

  .react-aria-Meter[data-size="M"] .value {
    font-size: var(--catalog-token-text-sm);
  }

  .react-aria-Meter[data-size="L"] .bar {
    height: calc(var(--catalog-token-size-unit) * 8 / 1);
    border-radius: var(--catalog-token-radius-lg);
  }

  .react-aria-Meter[data-size="L"] .value {
    font-size: var(--catalog-token-text-base);
  }

  .react-aria-Meter[data-size="XL"] .bar {
    height: calc(var(--catalog-token-size-unit) * 10 / 1);
    border-radius: var(--catalog-token-radius-lg);
  }

  .react-aria-Meter[data-size="XL"] .value {
    font-size: var(--catalog-token-text-lg);
  }


  .react-aria-Meter[data-static-color="white"] {
    --fill-color: var(--static-white-900);
    color: var(--color-white);
  }

  .react-aria-Meter[data-static-color="white"] .bar {
    background: var(--static-white-300);
  }

  .react-aria-Meter[data-static-color="white"] :is(.react-aria-Label, .value) {
    color: var(--color-white);
  }

  .react-aria-Meter[data-static-color="black"] {
    --fill-color: var(--static-black-900);
    color: var(--color-black);
  }

  .react-aria-Meter[data-static-color="black"] .bar {
    background: var(--static-black-300);
  }

  .react-aria-Meter[data-static-color="black"] :is(.react-aria-Label, .value) {
    color: var(--color-black);
  }


} /* @layer components */`;export{e as default};