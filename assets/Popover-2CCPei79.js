var e=`/* ============================================================
 * AUTO-GENERATED from catalog Popover — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: overlay
 * ============================================================ */

@layer components {

.react-aria-Popover {
  /* Base styles — archetype: overlay */
    position: fixed;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  box-shadow: var(--shadow-md);
  max-width: 100%;
  outline: 1px solid var(--popover-outline);
  display: flex;
  flex-direction: column;

  /* Default variant */
  background: var(--bg-inset);
  color: var(--fg);
  border: 0px solid transparent;

  /* Default size */
  height: auto;
  padding: 8px 8px;
  border-radius: var(--catalog-token-radius-lg);
  border-width: 0px;
  width: 416px;
}

.react-aria-Popover:where([data-variant="accent"]) {
  background: var(--bg-inset);
  color: var(--fg);
  border-color: var(--accent-content);
}

.react-aria-Popover:where([data-variant="neutral"]) {
  background: var(--bg-inset);
  color: var(--fg);
  border-color: var(--bg-muted);
}

.react-aria-Popover:where([data-variant="surface"]) {
  background: var(--bg-inset);
  color: var(--fg);
  border-color: transparent;
}

.react-aria-Popover[data-size="S"] {
  height: auto;
  padding: 8px 8px;
  border-radius: var(--catalog-token-radius-lg);
  border-width: 0px;
  width: 336px;
}

.react-aria-Popover[data-size="M"] {
  height: auto;
  padding: 8px 8px;
  border-radius: var(--catalog-token-radius-lg);
  border-width: 0px;
  width: 416px;
}

.react-aria-Popover[data-size="L"] {
  height: auto;
  padding: 8px 8px;
  border-radius: var(--catalog-token-radius-lg);
  border-width: 0px;
  width: 576px;
}


/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-Popover {
    forced-color-adjust: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .react-aria-Popover {
    transition-duration: 0s !important;
  }
}

  .react-aria-Popover {
    max-width: calc(100vw - 24px);
  }

  .react-aria-Popover > .catalog-edit-cell-body {
    padding: 8px;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--spacing-lg);
    width: 100%;
  }

  .react-aria-Popover > .catalog-edit-cell-body > .react-aria-Form {
    flex: 1 1 auto;
    min-width: 0;
  }

  .react-aria-Popover .catalog-edit-cell-actions {
    display: flex;
    flex-shrink: 0;
  }

  .react-aria-Popover .catalog-edit-cell-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--catalog-token-size-height-M);
    height: var(--catalog-token-size-height-M);
    padding: 0;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: inherit;
    outline: none;
  }

  .react-aria-Popover .catalog-edit-cell-button:is([data-hovered], [data-pressed], [data-focus-visible]) {
    background: var(--neutral-surface-hover);
  }

  .react-aria-Popover .catalog-edit-cell-button[data-focus-visible] {
    outline: var(--focus-ring-width) solid var(--focus-ring);
    outline-offset: var(--focus-ring-offset);
  }


} /* @layer components */`;export{e as default};