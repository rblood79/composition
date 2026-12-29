var e=`/* ============================================================
 * AUTO-GENERATED from catalog Disclosure — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-Disclosure {
  /* Base styles — archetype: default */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);
    display: block;
    border-top: 1px solid var(--border);
    border-bottom: 1px solid var(--border);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: 100%;
  display: block;

  /* Default size */
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-base--line-height);
}

.react-aria-Disclosure[data-size="S"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-sm--line-height);
}

.react-aria-Disclosure[data-size="M"] {
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-base--line-height);
}

.react-aria-Disclosure[data-size="L"] {
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-lg--line-height);
}

.react-aria-Disclosure[data-size="XL"] {
  font-size: var(--catalog-token-text-xl);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-xl--line-height);
}

.react-aria-Disclosure.react-aria-Disclosure:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Disclosure.react-aria-Disclosure:where([data-disabled]) {
  cursor: not-allowed;
  pointer-events: none;
}

.react-aria-Disclosure.react-aria-Disclosure:where([data-quiet]) {
  border-top-width: 0;
  border-bottom-width: 0;
}

.react-aria-Disclosure.react-aria-Disclosure:where([data-in-group]:not(:last-child)) {
  border-bottom-width: 0;
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-Disclosure[data-size="S"] {
  --disclosure-trigger-px-compact: calc(var(--catalog-token-size-unit) * 54 / 8 - 1px);
  --disclosure-trigger-inset-compact: calc(var(--catalog-token-size-unit) * 54 / 8 - 1px);
  --disclosure-trigger-h-compact: calc(var(--catalog-token-size-unit) * 18 / 1);
  --disclosure-trigger-py-compact: calc(var(--catalog-token-size-unit) * 18 / 2 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 2);
  --disclosure-trigger-px: calc(var(--catalog-token-size-unit) * 72 / 8 - 1px);
  --disclosure-trigger-inset: calc(var(--catalog-token-size-unit) * 72 / 8 - 1px);
  --disclosure-trigger-h: calc(var(--catalog-token-size-unit) * 24 / 1);
  --disclosure-trigger-py: calc(var(--catalog-token-size-unit) * 24 / 2 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 2);
  --disclosure-trigger-px-spacious: calc(var(--catalog-token-size-unit) * 96 / 8 - 1px);
  --disclosure-trigger-inset-spacious: calc(var(--catalog-token-size-unit) * 96 / 8 - 1px);
  --disclosure-trigger-h-spacious: calc(var(--catalog-token-size-unit) * 32 / 1);
  --disclosure-trigger-py-spacious: calc(var(--catalog-token-size-unit) * 32 / 2 + calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) * -1 / 2);
}

.react-aria-Disclosure[data-size="M"] {
  --disclosure-trigger-px-compact: calc(var(--catalog-token-size-unit) * 72 / 8 - 1px);
  --disclosure-trigger-inset-compact: calc(var(--catalog-token-size-unit) * 72 / 8 - 1px);
  --disclosure-trigger-h-compact: calc(var(--catalog-token-size-unit) * 24 / 1);
  --disclosure-trigger-py-compact: calc(var(--catalog-token-size-unit) * 24 / 2 + calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)) * -1 / 2);
  --disclosure-trigger-px: calc(var(--catalog-token-size-unit) * 96 / 8 - 1px);
  --disclosure-trigger-inset: calc(var(--catalog-token-size-unit) * 96 / 8 - 1px);
  --disclosure-trigger-h: calc(var(--catalog-token-size-unit) * 32 / 1);
  --disclosure-trigger-py: calc(var(--catalog-token-size-unit) * 32 / 2 + calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)) * -1 / 2);
  --disclosure-trigger-px-spacious: calc(var(--catalog-token-size-unit) * 120 / 8 - 1px);
  --disclosure-trigger-inset-spacious: calc(var(--catalog-token-size-unit) * 120 / 8 - 1px);
  --disclosure-trigger-h-spacious: calc(var(--catalog-token-size-unit) * 40 / 1);
  --disclosure-trigger-py-spacious: calc(var(--catalog-token-size-unit) * 40 / 2 + calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)) * -1 / 2);
}

.react-aria-Disclosure[data-size="L"] {
  --disclosure-trigger-px-compact: calc(var(--catalog-token-size-unit) * 96 / 8 - 1px);
  --disclosure-trigger-inset-compact: calc(var(--catalog-token-size-unit) * 96 / 8 - 1px);
  --disclosure-trigger-h-compact: calc(var(--catalog-token-size-unit) * 32 / 1);
  --disclosure-trigger-py-compact: calc(var(--catalog-token-size-unit) * 32 / 2 + calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)) * -1 / 2);
  --disclosure-trigger-px: calc(var(--catalog-token-size-unit) * 120 / 8 - 1px);
  --disclosure-trigger-inset: calc(var(--catalog-token-size-unit) * 120 / 8 - 1px);
  --disclosure-trigger-h: calc(var(--catalog-token-size-unit) * 40 / 1);
  --disclosure-trigger-py: calc(var(--catalog-token-size-unit) * 40 / 2 + calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)) * -1 / 2);
  --disclosure-trigger-px-spacious: calc(var(--catalog-token-size-unit) * 144 / 8 - 1px);
  --disclosure-trigger-inset-spacious: calc(var(--catalog-token-size-unit) * 144 / 8 - 1px);
  --disclosure-trigger-h-spacious: calc(var(--catalog-token-size-unit) * 48 / 1);
  --disclosure-trigger-py-spacious: calc(var(--catalog-token-size-unit) * 48 / 2 + calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)) * -1 / 2);
}

.react-aria-Disclosure[data-size="XL"] {
  --disclosure-trigger-px-compact: calc(var(--catalog-token-size-unit) * 120 / 8 - 1px);
  --disclosure-trigger-inset-compact: calc(var(--catalog-token-size-unit) * 120 / 8 - 1px);
  --disclosure-trigger-h-compact: calc(var(--catalog-token-size-unit) * 40 / 1);
  --disclosure-trigger-py-compact: calc(var(--catalog-token-size-unit) * 40 / 2 + calc(var(--catalog-token-text-xl) * var(--catalog-token-text-xl--line-height)) * -1 / 2);
  --disclosure-trigger-px: calc(var(--catalog-token-size-unit) * 144 / 8 - 1px);
  --disclosure-trigger-inset: calc(var(--catalog-token-size-unit) * 144 / 8 - 1px);
  --disclosure-trigger-h: calc(var(--catalog-token-size-unit) * 48 / 1);
  --disclosure-trigger-py: calc(var(--catalog-token-size-unit) * 48 / 2 + calc(var(--catalog-token-text-xl) * var(--catalog-token-text-xl--line-height)) * -1 / 2);
  --disclosure-trigger-px-spacious: calc(var(--catalog-token-size-unit) * 168 / 8 - 1px);
  --disclosure-trigger-inset-spacious: calc(var(--catalog-token-size-unit) * 168 / 8 - 1px);
  --disclosure-trigger-h-spacious: calc(var(--catalog-token-size-unit) * 56 / 1);
  --disclosure-trigger-py-spacious: calc(var(--catalog-token-size-unit) * 56 / 2 + calc(var(--catalog-token-text-xl) * var(--catalog-token-text-xl--line-height)) * -1 / 2);
}

.react-aria-Disclosure[data-density="compact"] .react-aria-Button[slot='trigger'] {
  min-height: var(--disclosure-trigger-h-compact);
  padding-left: var(--disclosure-trigger-inset-compact, var(--spacing-md));
  padding-right: var(--disclosure-trigger-px-compact, var(--spacing-md));
  gap: var(--disclosure-trigger-inset-compact, var(--spacing-xs));
  padding-top: var(--disclosure-trigger-py-compact);
  padding-bottom: var(--disclosure-trigger-py-compact);
}

.react-aria-Disclosure[data-density="spacious"] .react-aria-Button[slot='trigger'] {
  min-height: var(--disclosure-trigger-h-spacious);
  padding-left: var(--disclosure-trigger-inset-spacious, var(--spacing-md));
  padding-right: var(--disclosure-trigger-px-spacious, var(--spacing-md));
  gap: var(--disclosure-trigger-inset-spacious, var(--spacing-xs));
  padding-top: var(--disclosure-trigger-py-spacious);
  padding-bottom: var(--disclosure-trigger-py-spacious);
}

.react-aria-Disclosure[data-quiet="true"] .react-aria-Button[slot='trigger'] {
  border-radius: var(--catalog-token-radius-md);
}


@media (forced-colors: active) {
  .react-aria-Disclosure {
    forced-color-adjust: auto;
  }
}


  .react-aria-Disclosure .react-aria-DisclosureHeader {
    font-size: inherit;
  }

  .react-aria-Disclosure .react-aria-Heading {
    margin: 0;
    flex-grow: 1;
    min-width: 0;
  }

  .react-aria-Disclosure .react-aria-Button[slot='trigger'] {
    background: none;
    border: none;
    box-shadow: none;
    width: 100%;
    color: var(--fg);
    font-weight: 700;
    display: flex;
    align-items: center;
    text-align: start;
    justify-content: flex-start;
    gap: var(--disclosure-trigger-inset, var(--spacing-xs));
    min-height: var(--disclosure-trigger-h);
    padding: var(--disclosure-trigger-py) var(--disclosure-trigger-px, var(--spacing-md)) var(--disclosure-trigger-py) var(--disclosure-trigger-inset, var(--spacing-md));
    border-radius: 0;
    transition: all 200ms;
    outline: none;
  }

  .react-aria-Disclosure .react-aria-Button[slot='trigger'] > .react-aria-Text {
    font-size: inherit;
    line-height: inherit;
    color: inherit;
  }

  .react-aria-Disclosure .react-aria-Button[slot='trigger'][data-hovered] {
    background: var(--bg-muted);
    color: var(--fg-emphasis);
  }

  .react-aria-Disclosure .react-aria-Button[slot='trigger'][data-pressed] {
    background: var(--bg-muted);
  }

  .react-aria-Disclosure .react-aria-Button[slot='trigger'][data-focus-visible] {
    outline: var(--focus-ring-width) solid var(--focus-ring);
    border-radius: var(--catalog-token-radius-md);
  }

  .react-aria-Disclosure .react-aria-Button[slot='trigger'][data-disabled] {
    color: var(--fg-disabled);
  }

  .react-aria-Disclosure .react-aria-Button[slot='trigger'] > .react-aria-Icon {
    flex-shrink: 0;
  }

  .react-aria-Disclosure .react-aria-Button[slot='trigger'] .react-aria-Icon svg {
    rotate: 0deg;
    transition: rotate 200ms;
  }

  .react-aria-Disclosure .react-aria-Button[slot='trigger'][aria-expanded='true'] .react-aria-Icon[data-icon='chevron-right'] svg {
    rotate: 90deg;
  }

  .react-aria-Disclosure .react-aria-DisclosurePanel > div {
    padding: 8px 9px 16px;
    color: var(--fg);
    font-size: var(--catalog-token-text-base);
    line-height: var(--catalog-token-text-base--line-height);
  }

  .react-aria-Disclosure .react-aria-DisclosurePanel > div > .react-aria-Text {
    font-size: inherit;
    line-height: inherit;
    color: inherit;
  }


  .react-aria-Disclosure[data-size="S"] .react-aria-Button[slot='trigger'] {
    font-size: var(--catalog-token-text-sm);
    line-height: var(--catalog-token-text-sm--line-height);
  }

  .react-aria-Disclosure[data-size="S"] .react-aria-DisclosurePanel > div {
    padding-left: 8px;
    padding-right: 8px;
  }

  .react-aria-Disclosure[data-size="M"] .react-aria-Button[slot='trigger'] {
    font-size: var(--catalog-token-text-base);
    line-height: var(--catalog-token-text-base--line-height);
  }

  .react-aria-Disclosure[data-size="L"] .react-aria-Button[slot='trigger'] {
    font-size: var(--catalog-token-text-lg);
    line-height: var(--catalog-token-text-lg--line-height);
  }

  .react-aria-Disclosure[data-size="L"] .react-aria-DisclosurePanel > div {
    padding-left: 12px;
    padding-right: 12px;
  }

  .react-aria-Disclosure[data-size="XL"] .react-aria-Button[slot='trigger'] {
    font-size: var(--catalog-token-text-xl);
    line-height: var(--catalog-token-text-xl--line-height);
  }

  .react-aria-Disclosure[data-size="XL"] .react-aria-DisclosurePanel > div {
    padding-left: 15px;
    padding-right: 15px;
  }


  .react-aria-Disclosure .react-aria-DisclosurePanel {
    height: var(--disclosure-panel-height, auto);
    overflow: clip;
    transition: height 150ms cubic-bezier(0.45, 0, 0.4, 1);
  }

  @media (prefers-reduced-motion: reduce) {
    .react-aria-Disclosure .react-aria-DisclosurePanel {
      transition: none;
    }
  }


} /* @layer components */`;export{e as default};