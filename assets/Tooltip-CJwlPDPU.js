var e=`/* ============================================================
 * AUTO-GENERATED from catalog Tooltip — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: simple
 * ============================================================ */

@layer components {

.react-aria-Tooltip {
  /* Base styles — archetype: simple */
    display: inline-flex;
    align-items: center;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: inline-flex;
  align-items: center;

  /* Default variant */
  background: var(--bg-muted);
  color: var(--fg);
  border: none;

  /* Default size */
  height: auto;
  padding: calc((var(--catalog-token-size-height-S) - var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height) - 2 * var(--border-width-none)) / 2) var(--catalog-token-tooltip-padding-x-M, calc(var(--catalog-token-size-height-S) * 3 / 8));
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-sm);
  line-height: var(--catalog-token-text-xs--line-height);
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-S);
  max-width: 160px;
}

.react-aria-Tooltip:where([data-variant="neutral"]) {
  background: var(--bg-muted);
  color: var(--fg);
}

.react-aria-Tooltip:where([data-variant="neutral"][data-hovered]) {
  background: var(--bg-muted);
}

.react-aria-Tooltip:where([data-variant="neutral"][data-pressed]) {
  background: var(--bg-muted);
}

.react-aria-Tooltip:where([data-variant="informative"]) {
  background: var(--informative-subtle);
  color: var(--fg);
}

.react-aria-Tooltip:where([data-variant="informative"][data-hovered]) {
  background: var(--informative-subtle);
}

.react-aria-Tooltip:where([data-variant="informative"][data-pressed]) {
  background: var(--informative-subtle);
}

.react-aria-Tooltip:where([data-variant="negative"]) {
  background: var(--negative-subtle);
  color: var(--fg);
}

.react-aria-Tooltip:where([data-variant="negative"][data-hovered]) {
  background: var(--negative-subtle);
}

.react-aria-Tooltip:where([data-variant="negative"][data-pressed]) {
  background: var(--negative-subtle);
}

.react-aria-Tooltip[data-size="S"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-S) - var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height) - 2 * var(--border-width-none)) / 2) var(--catalog-token-tooltip-padding-x-S, calc(var(--catalog-token-size-height-S) * 3 / 8));
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-sm);
  line-height: var(--catalog-token-text-xs--line-height);
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-S);
  max-width: 160px;
}

.react-aria-Tooltip[data-size="M"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-S) - var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height) - 2 * var(--border-width-none)) / 2) var(--catalog-token-tooltip-padding-x-M, calc(var(--catalog-token-size-height-S) * 3 / 8));
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-sm);
  line-height: var(--catalog-token-text-xs--line-height);
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-S);
  max-width: 160px;
}

.react-aria-Tooltip[data-size="L"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-S) - var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height) - 2 * var(--border-width-none)) / 2) var(--catalog-token-tooltip-padding-x-L, calc(var(--catalog-token-size-height-S) * 3 / 8));
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-md);
  line-height: var(--catalog-token-text-xs--line-height);
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-S);
  max-width: 160px;
}

.react-aria-Tooltip.react-aria-Tooltip:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Tooltip.react-aria-Tooltip:where([data-disabled]) {
  opacity: 0.38;
  cursor: not-allowed;
  pointer-events: none;
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-Tooltip {
    forced-color-adjust: auto;
  }
}


  .react-aria-Tooltip {
    forced-color-adjust: none;
    outline: none;
    isolation: isolate;
    transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1), opacity 150ms cubic-bezier(0.16, 1, 0.3, 1);
    --tooltip-origin-x: 50%;
    --tooltip-origin-y: 100%;
    --tooltip-translate: translate3d(0, 4px, 0);
    transform-origin: var(--tooltip-origin-x) var(--tooltip-origin-y);
  }

  @media (prefers-reduced-motion: reduce) {
    .react-aria-Tooltip {
      animation: none !important;
      transition: none !important;
    }
  }

  @media (forced-colors: active) {
    .react-aria-Tooltip {
      forced-color-adjust: auto;
    }
  }

  .react-aria-Tooltip[data-entering] {
    will-change: transform, opacity;
    animation: tooltip-enter 150ms cubic-bezier(0.16, 1, 0.3, 1);
  }

  .react-aria-Tooltip[data-exiting] {
    will-change: transform, opacity;
    animation: tooltip-exit 100ms ease-in;
  }

  .react-aria-Tooltip[data-placement="top"] {
    margin-bottom: 8px;
    --origin: translateY(4px);
    --tooltip-translate: translate3d(0, 4px, 0);
    --tooltip-origin-x: 50%;
    --tooltip-origin-y: 100%;
  }

  .react-aria-Tooltip[data-placement="bottom"] {
    margin-top: 8px;
    --origin: translateY(-4px);
    --tooltip-translate: translate3d(0, -4px, 0);
    --tooltip-origin-x: 50%;
    --tooltip-origin-y: 0%;
  }

  .react-aria-Tooltip[data-placement="right"] {
    margin-left: 8px;
    --origin: translateX(-4px);
    --tooltip-translate: translate3d(-4px, 0, 0);
    --tooltip-origin-x: 0%;
    --tooltip-origin-y: 50%;
  }

  .react-aria-Tooltip[data-placement="left"] {
    margin-right: 8px;
    --origin: translateX(4px);
    --tooltip-translate: translate3d(4px, 0, 0);
    --tooltip-origin-x: 100%;
    --tooltip-origin-y: 50%;
  }

  .react-aria-Tooltip .react-aria-OverlayArrow svg {
    display: block;
  }

  .react-aria-Tooltip[data-placement="bottom"] .react-aria-OverlayArrow svg {
    transform: rotate(180deg);
  }

  .react-aria-Tooltip[data-placement="right"] .react-aria-OverlayArrow svg {
    transform: rotate(90deg);
  }

  .react-aria-Tooltip[data-placement="left"] .react-aria-OverlayArrow svg {
    transform: rotate(-90deg);
  }


} /* @layer components */`;export{e as default};