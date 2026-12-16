var e=`/* ============================================================
 * AUTO-GENERATED from catalog ProgressBarTrack — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: progress
 * ============================================================ */

@layer components {

.react-aria-ProgressBarTrack {
  /* Base styles — archetype: progress */
    display: grid;
    grid-template-areas: "label value" "track track";
    grid-template-columns: 1fr auto;
    box-sizing: border-box;

    .react-aria-Label { grid-area: label; }
    [slot="value"] { grid-area: value; }
    .bar { grid-area: track; }

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: grid;

  /* Default variant */
  background: var(--accent-subtle);
  color: var(--fg);
  border: none;

  /* Default size */
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-sm);
}

.react-aria-ProgressBarTrack:where([data-variant="default"]) {
  background: var(--accent-subtle);
  color: var(--fg);
}

.react-aria-ProgressBarTrack:where([data-variant="default"][data-hovered]) {
  background: var(--accent-subtle);
}

.react-aria-ProgressBarTrack:where([data-variant="default"][data-pressed]) {
  background: var(--accent-subtle);
}

.react-aria-ProgressBarTrack:where([data-variant="default"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-black);
}

.react-aria-ProgressBarTrack:where([data-variant="default"][data-static-color="black"][data-hovered]) {
  background: var(--color-black);
  color: var(--color-black);
}

.react-aria-ProgressBarTrack:where([data-variant="default"][data-static-color="black"][data-pressed]) {
  background: var(--color-black);
  color: var(--color-black);
}

.react-aria-ProgressBarTrack:where([data-variant="default"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-white);
}

.react-aria-ProgressBarTrack:where([data-variant="default"][data-static-color="white"][data-hovered]) {
  background: var(--color-white);
  color: var(--color-white);
}

.react-aria-ProgressBarTrack:where([data-variant="default"][data-static-color="white"][data-pressed]) {
  background: var(--color-white);
  color: var(--color-white);
}

.react-aria-ProgressBarTrack[data-size="S"] {
  padding: 0px 0px;
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-sm);
}

.react-aria-ProgressBarTrack[data-size="M"] {
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-sm);
}

.react-aria-ProgressBarTrack[data-size="L"] {
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-lg);
}

.react-aria-ProgressBarTrack[data-size="XL"] {
  padding: 0px 0px;
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-lg);
}

.react-aria-ProgressBarTrack.react-aria-ProgressBarTrack:where([data-disabled]) {
  opacity: 0.38;
  pointer-events: none;
}

@media (forced-colors: active) {
  .react-aria-ProgressBarTrack {
    forced-color-adjust: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .react-aria-ProgressBarTrack {
    transition-duration: 0s !important;
  }
}

} /* @layer components */`;export{e as default};