var e=`/* ============================================================
 * AUTO-GENERATED from catalog Menu — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: collection
 * ============================================================ */

@layer components {

.react-aria-Menu {
  /* Base styles — archetype: collection */
    display: flex;
    flex-direction: column;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  background: var(--container-bg, var(--page-background, var(--bg)));
  color: var(--fg);
  border: var(--border-width-thin) solid var(--border);
  border-radius: var(--catalog-token-radius-md);
  padding: var(--spacing-xs);
  gap: var(--spacing-2xs);
  width: 100%;
  max-height: 300px;
  overflow: auto;
  outline: none;
  display: flex;
  flex-direction: column;

  /* Default size */
  height: auto;
  font-size: var(--catalog-token-text-sm);
  line-height: var(--catalog-token-text-sm--line-height);
}

.react-aria-Menu[data-size="S"] {
  height: auto;
  font-size: var(--catalog-token-text-xs);
  line-height: var(--catalog-token-text-xs--line-height);
}

.react-aria-Menu[data-size="M"] {
  height: auto;
  font-size: var(--catalog-token-text-sm);
  line-height: var(--catalog-token-text-sm--line-height);
}

.react-aria-Menu[data-size="L"] {
  height: auto;
  font-size: var(--catalog-token-text-base);
  line-height: var(--catalog-token-text-base--line-height);
}

.react-aria-Menu[data-size="XL"] {
  height: auto;
  font-size: var(--catalog-token-text-lg);
  line-height: var(--catalog-token-text-lg--line-height);
}

.react-aria-Menu.react-aria-Menu:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Menu.react-aria-Menu:where([data-disabled]) {
  opacity: 0.38;
  cursor: not-allowed;
  pointer-events: none;
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-Popover[data-trigger="MenuTrigger"][data-size] {
  padding: 0;
  width: fit-content;
  max-width: min(calc(var(--catalog-token-size-unit) * 320 / 1), calc(100vw - 24px));
}

.react-aria-Popover[data-trigger="MenuTrigger"][data-size] > .react-aria-Menu {
  background: transparent;
  border: none;
  border-radius: 0;
  box-shadow: none;
  outline: none;
  padding: 8px;
  gap: 0;
}

.react-aria-Popover[data-trigger="SubmenuTrigger"][data-size] {
  padding: 0;
  width: fit-content;
  max-width: min(calc(var(--catalog-token-size-unit) * 320 / 1), calc(100vw - 24px));
}

.react-aria-Popover[data-trigger="SubmenuTrigger"][data-size] > .react-aria-Menu {
  background: transparent;
  border: none;
  border-radius: 0;
  box-shadow: none;
  outline: none;
  padding: 8px;
  gap: 0;
}


@media (forced-colors: active) {
  .react-aria-Menu {
    forced-color-adjust: auto;
  }
}


  .react-aria-Menu[data-size="S"] .react-aria-Separator {
    margin: 5px 9px;
  }

  .react-aria-Menu[data-size="M"] .react-aria-Separator {
    margin: 5px 12px;
  }

  .react-aria-Menu[data-size="L"] .react-aria-Separator {
    margin: 5px 15px;
  }

  .react-aria-Menu[data-size="XL"] .react-aria-Separator {
    margin: 5px 18px;
  }


} /* @layer components */`;export{e as default};