var e=`/* ============================================================
 * AUTO-GENERATED from catalog Tab — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-Tab {
  /* Base styles — archetype: default */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: flex-start;
  position: relative;

  /* Default size */
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-sm);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 400;
  gap: var(--catalog-token-tab-gap-M, calc(var(--catalog-token-text-sm) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
}

.react-aria-Tab {
  color: var(--fg-muted);
}

.react-aria-Tab:where([data-hovered]) {
  color: var(--fg);
}

.react-aria-Tab:where([data-focus-visible]) {
  color: var(--fg);
}

.react-aria-Tab:where([data-pressed]) {
  color: var(--fg);
}

.react-aria-Tab:where([data-selected]) {
  color: var(--fg);
}

.react-aria-Tab:where([data-selected][data-hovered]) {
  color: var(--neutral-content-hover);
}

.react-aria-Tab:where([data-selected][data-focus-visible]) {
  color: var(--neutral-content-hover);
}

.react-aria-Tab:where([data-selected][data-pressed]) {
  color: var(--neutral-content-hover);
}

.react-aria-Tab:where([data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-Tab[data-size="S"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-sm);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 400;
  gap: var(--catalog-token-tab-gap-S, calc(var(--catalog-token-text-sm) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
}

.react-aria-Tab[data-size="M"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-sm);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 400;
  gap: var(--catalog-token-tab-gap-M, calc(var(--catalog-token-text-sm) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
}

.react-aria-Tab[data-size="L"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-sm);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 400;
  gap: var(--catalog-token-tab-gap-L, calc(var(--catalog-token-text-sm) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
}

.react-aria-Tab.react-aria-Tab:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Tab.react-aria-Tab {
  cursor: default;
}

.react-aria-Tab.react-aria-Tab:where([href]) {
  text-decoration: none;
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-Tab[data-density="compact"] {
  height: calc(var(--catalog-token-size-unit) * 32 / 1);
}

.react-aria-Tab[data-density="regular"] {
  height: calc(var(--catalog-token-size-unit) * 48 / 1);
}

.react-aria-Tab[data-orientation="vertical"] {
  height: auto;
  min-height: calc(var(--catalog-token-size-unit) * 48 / 1);
}

.react-aria-Tab[data-orientation="vertical"][data-density="compact"] {
  min-height: calc(var(--catalog-token-size-unit) * 32 / 1);
}

.react-aria-Tab[data-label-behavior="hide"] {
  padding-inline: calc(var(--catalog-token-size-unit) * 6 / 1);
}

.react-aria-Tab[data-label-behavior="hide"] > .react-aria-Text {
  display: none;
}


@media (forced-colors: active) {
  .react-aria-Tab {
    forced-color-adjust: auto;
  }
}


  .react-aria-Tab {
    user-select: none;
    transition: background 0.15s ease, border-color 0.15s ease, transform 0.15s ease;
  }

  .react-aria-Tab .react-aria-SelectionIndicator {
    position: absolute;
    border-radius: var(--catalog-token-radius-full);
    pointer-events: none;
    transition: translate 200ms cubic-bezier(0.16, 1, 0.3, 1), width 200ms cubic-bezier(0.16, 1, 0.3, 1), height 200ms cubic-bezier(0.16, 1, 0.3, 1);
  }

  @media (prefers-reduced-motion: reduce) {
    .react-aria-Tab .react-aria-SelectionIndicator {
      transition: none;
    }
  }

  @media (forced-colors: active) {
    .react-aria-Tab .react-aria-SelectionIndicator {
      forced-color-adjust: none;
      background: Highlight;
    }
  }

  @media (forced-colors: active) {
    .react-aria-Tab[data-disabled] .react-aria-SelectionIndicator {
      background: GrayText;
    }
  }

  .react-aria-Tab .react-aria-Text.react-aria-Text {
    font-size: inherit;
    font-weight: inherit;
    line-height: inherit;
    color: inherit;
  }


} /* @layer components */`;export{e as default};