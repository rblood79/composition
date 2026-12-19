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
    isolation: isolate;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    --popover-origin-x: 50%;
    --popover-origin-y: 0%;
    transform-origin: var(--popover-origin-x) var(--popover-origin-y);
    max-width: calc(100vw - 24px);
  }

  @media (prefers-reduced-motion: reduce) {
    .react-aria-Popover {
      animation: none !important;
      transition: none !important;
    }
  }

  .react-aria-Popover .react-aria-OverlayArrow svg {
    display: block;
  }

  .react-aria-Popover[data-entering] {
    will-change: transform, opacity;
  }

  .react-aria-Popover[data-exiting] {
    will-change: transform, opacity;
  }

  .react-aria-Popover[data-open] {
    opacity: 1;
  }

  .react-aria-Popover[data-placement="top"] {
    --origin: translateY(8px);
    --popover-offset-y: var(--spacing-sm);
    --popover-origin-x: 50%;
    --popover-origin-y: 100%;
  }

  .react-aria-Popover[data-placement="bottom"] {
    --origin: translateY(-8px);
    --popover-offset-y: -8px;
    --popover-origin-x: 50%;
    --popover-origin-y: 0%;
  }

  .react-aria-Popover[data-placement="right"] {
    --origin: translateX(-8px);
    --popover-offset-y: 0;
    --popover-origin-x: 0%;
    --popover-origin-y: 50%;
  }

  .react-aria-Popover[data-placement="left"] {
    --origin: translateX(8px);
    --popover-offset-y: 0;
    --popover-origin-x: 100%;
    --popover-origin-y: 50%;
  }

  .react-aria-Popover[data-placement="top"]:has(.react-aria-OverlayArrow) {
    margin-bottom: 6px;
  }

  .react-aria-Popover[data-placement="bottom"]:has(.react-aria-OverlayArrow) {
    margin-top: 6px;
  }

  .react-aria-Popover[data-placement="right"]:has(.react-aria-OverlayArrow) {
    margin-left: 6px;
  }

  .react-aria-Popover[data-placement="left"]:has(.react-aria-OverlayArrow) {
    margin-right: 6px;
  }

  .react-aria-Popover[data-placement="bottom"] .react-aria-OverlayArrow svg {
    transform: rotate(180deg);
  }

  .react-aria-Popover[data-placement="right"] .react-aria-OverlayArrow svg {
    transform: rotate(90deg);
  }

  .react-aria-Popover[data-placement="left"] .react-aria-OverlayArrow svg {
    transform: rotate(-90deg);
  }

  .react-aria-Popover[data-size="S"] {
    font-size: var(--catalog-token-text-sm);
  }

  .react-aria-Popover[data-size="M"] {
    font-size: var(--catalog-token-text-base);
  }

  .react-aria-Popover[data-size="L"] {
    font-size: var(--catalog-token-text-lg);
  }

  .react-aria-Popover[data-catalog-id] {
    transition: opacity 200ms, translate 200ms;
  }

  @media (prefers-reduced-motion: reduce) {
    .react-aria-Popover[data-catalog-id] {
      animation: none !important;
      transition: none !important;
      translate: none;
    }
  }

  .react-aria-Popover[data-catalog-id][data-entering] {
    animation: catalog-popover-enter 200ms ease-out;
  }

  .react-aria-Popover[data-catalog-id][data-exiting] {
    animation: catalog-popover-exit 200ms ease-in;
    pointer-events: none;
  }

  .react-aria-Popover[data-catalog-id][data-placement="top"] {
    --popover-s2-y: 4px;
  }

  .react-aria-Popover[data-catalog-id][data-placement="bottom"] {
    --popover-s2-y: -4px;
  }

  .react-aria-Popover[data-catalog-id][data-placement="left"] {
    --popover-s2-x: 4px;
  }

  .react-aria-Popover[data-catalog-id][data-placement="right"] {
    --popover-s2-x: -4px;
  }

  .react-aria-Popover[data-catalog-id][data-trigger="SubmenuTrigger"] {
    --popover-s2-x: 0;
    --popover-s2-y: 0;
  }

  .react-aria-Popover[data-catalog-id] .react-aria-OverlayArrow svg {
    fill: var(--popover-background);
    stroke: var(--popover-outline);
    stroke-width: 1px;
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