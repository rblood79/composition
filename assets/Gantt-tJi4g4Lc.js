var e=`/* ============================================================
 * AUTO-GENERATED from catalog Gantt — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-Gantt {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: flex;
  flex-direction: column;
  align-items: stretch;

  /* Default variant */
  color: var(--fg);
  border: none;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-Gantt[data-size="S"] {
  height: auto;
  padding: 0px 0px;
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-Gantt[data-size="M"] {
  height: auto;
  padding: 0px 0px;
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-Gantt[data-size="L"] {
  height: auto;
  padding: 0px 0px;
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-Gantt[data-size="XL"] {
  height: auto;
  padding: 0px 0px;
  border-radius: var(--catalog-token-radius-none);
}


/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-Gantt {
    forced-color-adjust: auto;
  }
}


  .react-aria-Gantt {
    position: relative;
  }

  .react-aria-Gantt > .gantt-list-resizer {
    position: absolute;
    width: 12px;
    transform: translateX(-100%);
    z-index: 1002;
  }

  .react-aria-Gantt > .gantt-list-resizer .react-aria-ColumnResizer {
    position: absolute;
    inset: 0;
    background: none;
    border: none;
    outline: none;
    cursor: col-resize;
    touch-action: none;
  }

  .react-aria-Gantt > .gantt-list-resizer .react-aria-ColumnResizer::before {
    content: "";
    position: absolute;
    top: 0;
    inset-inline-end: 0;
    width: 1px;
    height: 100%;
    background: var(--border-hover);
    opacity: 0;
    pointer-events: none;
  }

  .react-aria-Gantt > .gantt-list-resizer .react-aria-ColumnResizer:is([data-hovered], :active, [data-resizing])::before {
    opacity: 1;
  }

  .react-aria-Gantt > .gantt-list-resizer .react-aria-ColumnResizer[data-resizing]::before {
    width: 2px;
    background: var(--informative);
  }

  .react-aria-Gantt > .gantt-list-resizer .react-aria-ColumnResizer[data-focus-visible] {
    outline: var(--focus-ring-width) solid var(--focus-ring);
    outline-offset: var(--focus-ring-inset-offset);
  }

  .react-aria-Gantt[data-handle-variant="pill"] > .gantt-list-resizer .react-aria-ColumnResizer::before {
    inset-inline-end: auto;
    left: 100%;
    top: calc(50% + var(--gantt-resizer-header, 0px) / 2);
    width: 6px;
    height: 48px;
    border-radius: 999px;
    opacity: 1;
    transform: translate(-50%, -50%) scale(0.6666666666666666, 0.5);
    background: var(--border-hover);
  }

  .react-aria-Gantt[data-handle-variant="pill"] > .gantt-list-resizer .react-aria-ColumnResizer[data-hovered]::before {
    transform: translate(-50%, -50%) scale(0.6666666666666666, 0.8333333333333334);
    background: var(--border-hover);
  }

  .react-aria-Gantt[data-handle-variant="pill"] > .gantt-list-resizer .react-aria-ColumnResizer:is(:active, [data-resizing])::before {
    transform: translate(-50%, -50%) scale(1, 1);
    background: var(--accent);
    width: 6px;
  }

  .react-aria-Gantt :is([data-gantt-bar], [data-gantt-outside-label], [data-gantt-row-key], [data-gantt-baseline], [data-gantt-link]) {
    transition: opacity 120ms ease-out;
  }

  @media (prefers-reduced-motion: reduce) {
    .react-aria-Gantt :is([data-gantt-bar], [data-gantt-outside-label], [data-gantt-row-key], [data-gantt-baseline], [data-gantt-link]) {
      transition: none;
    }
  }

  .react-aria-Gantt [data-gantt-body]:not([data-gantt-dragging]):is([data-gantt-active], :has(.react-aria-Row[data-hovered] [data-gantt-bar="summary"]:hover)) [data-gantt-bar]:not([data-gantt-lit], [data-gantt-bar="summary"]:hover) {
    opacity: 0.3;
  }

  .react-aria-Gantt [data-gantt-body]:not([data-gantt-dragging]):is([data-gantt-active], :has(.react-aria-Row[data-hovered] [data-gantt-bar="summary"]:hover)) [data-gantt-bar]:not([data-gantt-lit]) + [data-gantt-outside-label] {
    opacity: 0.3;
  }

  .react-aria-Gantt [data-gantt-body]:not([data-gantt-dragging]):is([data-gantt-active], :has(.react-aria-Row[data-hovered] [data-gantt-bar="summary"]:hover)) .react-aria-Row:not(:has([data-gantt-bar][data-gantt-lit], [data-gantt-bar="summary"]:hover)) :is([data-gantt-row-key], [data-gantt-baseline]) {
    opacity: 0.3;
  }

  .react-aria-Gantt [data-gantt-body]:not([data-gantt-dragging]):is([data-gantt-active], :has(.react-aria-Row[data-hovered] [data-gantt-bar="summary"]:hover)) [data-gantt-link]:not([data-gantt-lit]) {
    opacity: 0.18;
  }

  .react-aria-Gantt [data-gantt-body]:not([data-gantt-dragging]) [data-gantt-link][data-gantt-lit] {
    color: var(--fg-muted);
    --gantt-link: calc(var(--border-width-thin) * 1.5);
  }


} /* @layer components */`;export{e as default};