var e=`/* ============================================================
 * AUTO-GENERATED from catalog Chart — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: text
 * ============================================================ */

@layer components {

.react-aria-Chart {
  /* Base styles — archetype: text */
    display: block;
    width: 100%;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: 100%;
  min-width: min(320px, 100%);
  aspect-ratio: 16 / 9;
  display: block;
  contain: inline-size;
  contain-intrinsic-width: 294px;

  /* Default variant */
  background: var(--bg-overlay);
  color: var(--fg);
  border: var(--border-width-thin) solid var(--border);

  /* Default size */
  height: auto;
  padding: 12px 12px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-md);
}

.react-aria-Chart:where([data-variant="default"]) {
  background: var(--bg-overlay);
  color: var(--fg);
  border-color: var(--border);
}

.react-aria-Chart:where([data-variant="default"][data-hovered]) {
  background: var(--bg-overlay);
}

.react-aria-Chart:where([data-variant="default"][data-pressed]) {
  background: var(--bg-overlay);
}


.react-aria-Chart {
  --chart-series-1: var(--chart-categorical-1);
  --chart-series-2: var(--chart-categorical-2);
  --chart-series-3: var(--chart-categorical-3);
  --chart-series-4: var(--chart-categorical-4);
  --chart-series-5: var(--chart-categorical-5);
  --chart-series-6: var(--chart-categorical-6);
  --chart-series-7: var(--chart-categorical-7);
  --chart-series-8: var(--chart-categorical-8);
  --chart-series-9: var(--chart-categorical-9);
  --chart-series-10: var(--chart-categorical-10);
  --chart-axis: var(--chart-muted);
  --chart-grid: var(--border);
  --chart-others: var(--fg-muted);
  --chart-reference: var(--fg);
  --chart-paint-accent: var(--chart-accent-1);
  --chart-paint-neutral: var(--fg-muted);
  --chart-paint-positive: var(--positive);
  --chart-paint-negative: var(--negative);
  --chart-paint-step-0: var(--bg-muted);
  --chart-paint-step-1: var(--chart-accent-4);
  --chart-paint-step-2: var(--chart-accent-3);
  --chart-paint-step-3: var(--chart-accent-2);
  --chart-paint-step-4: var(--chart-accent-1);
  --chart-paint-on-fill: var(--on-neutral);
  --chart-paint-halo: var(--color-white);
  --chart-paint-surface: var(--bg-overlay);
  --chart-stroke-width: 2px;
  --chart-tooltip-bg: var(--bg-muted);
  --chart-tooltip-border: var(--border);
  --chart-tooltip-text: var(--fg);
  --chart-tooltip-radius: var(--catalog-token-radius-md);
  --chart-tooltip-padding: calc(var(--catalog-token-size-height-S) * 1 / 2 + calc(var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height)) * -1 / 2) calc(var(--catalog-token-size-height-S) * 3 / 8);
  --chart-tooltip-font-size: var(--catalog-token-text-xs);
  --chart-tooltip-line-height: var(--catalog-token-text-xs--line-height);
  --chart-tooltip-title-font-size: var(--catalog-token-text-sm);
  --chart-tooltip-title-line-height: var(--catalog-token-text-sm--line-height);
  --chart-pill-bg: var(--fg);
  --chart-pill-text: var(--bg);
  --chart-pill-radius: var(--catalog-token-radius-full);
  --chart-pill-height: calc(var(--catalog-token-size-height-M) * 1 / 1);
  --chart-pill-padding-x: calc(var(--catalog-token-size-height-M) * 1 / 2);
  --chart-pill-padding-y: calc(var(--catalog-token-size-height-M) * 1 / 8);
  --chart-pill-font-size: var(--catalog-token-text-sm);
  --chart-pill-line-height: var(--catalog-token-text-sm--line-height);
  --chart-pill-shadow: var(--shadow-lg);
  --chart-spotlight-ring: var(--bg-overlay);
}

.react-aria-Chart[data-palette="mono"] {
  --chart-series-1: var(--chart-accent-1);
  --chart-series-2: var(--chart-accent-2);
  --chart-series-3: var(--chart-accent-3);
  --chart-series-4: var(--chart-accent-4);
  --chart-series-5: var(--fg-muted);
  --chart-series-6: var(--chart-neutral);
  --chart-series-7: var(--hue-silver);
  --chart-series-8: var(--border);
  --chart-series-9: var(--chart-accent-5);
  --chart-series-10: var(--fg);
  --chart-series-11: var(--chart-accent-6);
  --chart-series-12: var(--chart-accent-7);
}

.react-aria-Chart.react-aria-Chart:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

@media (forced-colors: active) {
  .react-aria-Chart {
    forced-color-adjust: auto;
  }
}


} /* @layer components */`;export{e as default};