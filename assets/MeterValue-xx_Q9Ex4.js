var e=`/* ============================================================
 * AUTO-GENERATED from catalog MeterValue — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: progress
 * ============================================================ */

@layer components {

.react-aria-MeterValue {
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
  background: transparent;
  color: var(--fg-muted);
  border: none;

  /* Default size */
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-sm--line-height);
}

.react-aria-MeterValue:where([data-variant="informative"]) {
  background: transparent;
  color: var(--fg-muted);
}

.react-aria-MeterValue:where([data-variant="informative"][data-hovered]) {
  background: transparent;
}

.react-aria-MeterValue:where([data-variant="informative"][data-pressed]) {
  background: transparent;
}

.react-aria-MeterValue:where([data-variant="informative"][data-static-color="black"]) {
  background: transparent;
  color: var(--color-black);
}

.react-aria-MeterValue:where([data-variant="informative"][data-static-color="black"][data-hovered]) {
  background: transparent;
  color: var(--color-black);
}

.react-aria-MeterValue:where([data-variant="informative"][data-static-color="black"][data-pressed]) {
  background: transparent;
  color: var(--color-black);
}

.react-aria-MeterValue:where([data-variant="informative"][data-static-color="white"]) {
  background: transparent;
  color: var(--color-white);
}

.react-aria-MeterValue:where([data-variant="informative"][data-static-color="white"][data-hovered]) {
  background: transparent;
  color: var(--color-white);
}

.react-aria-MeterValue:where([data-variant="informative"][data-static-color="white"][data-pressed]) {
  background: transparent;
  color: var(--color-white);
}

.react-aria-MeterValue:where([data-variant="positive"]) {
  background: transparent;
  color: var(--fg-muted);
}

.react-aria-MeterValue:where([data-variant="positive"][data-hovered]) {
  background: transparent;
}

.react-aria-MeterValue:where([data-variant="positive"][data-pressed]) {
  background: transparent;
}

.react-aria-MeterValue:where([data-variant="positive"][data-static-color="black"]) {
  background: transparent;
  color: var(--color-black);
}

.react-aria-MeterValue:where([data-variant="positive"][data-static-color="black"][data-hovered]) {
  background: transparent;
  color: var(--color-black);
}

.react-aria-MeterValue:where([data-variant="positive"][data-static-color="black"][data-pressed]) {
  background: transparent;
  color: var(--color-black);
}

.react-aria-MeterValue:where([data-variant="positive"][data-static-color="white"]) {
  background: transparent;
  color: var(--color-white);
}

.react-aria-MeterValue:where([data-variant="positive"][data-static-color="white"][data-hovered]) {
  background: transparent;
  color: var(--color-white);
}

.react-aria-MeterValue:where([data-variant="positive"][data-static-color="white"][data-pressed]) {
  background: transparent;
  color: var(--color-white);
}

.react-aria-MeterValue:where([data-variant="notice"]) {
  background: transparent;
  color: var(--fg-muted);
}

.react-aria-MeterValue:where([data-variant="notice"][data-hovered]) {
  background: transparent;
}

.react-aria-MeterValue:where([data-variant="notice"][data-pressed]) {
  background: transparent;
}

.react-aria-MeterValue:where([data-variant="notice"][data-static-color="black"]) {
  background: transparent;
  color: var(--color-black);
}

.react-aria-MeterValue:where([data-variant="notice"][data-static-color="black"][data-hovered]) {
  background: transparent;
  color: var(--color-black);
}

.react-aria-MeterValue:where([data-variant="notice"][data-static-color="black"][data-pressed]) {
  background: transparent;
  color: var(--color-black);
}

.react-aria-MeterValue:where([data-variant="notice"][data-static-color="white"]) {
  background: transparent;
  color: var(--color-white);
}

.react-aria-MeterValue:where([data-variant="notice"][data-static-color="white"][data-hovered]) {
  background: transparent;
  color: var(--color-white);
}

.react-aria-MeterValue:where([data-variant="notice"][data-static-color="white"][data-pressed]) {
  background: transparent;
  color: var(--color-white);
}

.react-aria-MeterValue:where([data-variant="negative"]) {
  background: transparent;
  color: var(--fg-muted);
}

.react-aria-MeterValue:where([data-variant="negative"][data-hovered]) {
  background: transparent;
}

.react-aria-MeterValue:where([data-variant="negative"][data-pressed]) {
  background: transparent;
}

.react-aria-MeterValue:where([data-variant="negative"][data-static-color="black"]) {
  background: transparent;
  color: var(--color-black);
}

.react-aria-MeterValue:where([data-variant="negative"][data-static-color="black"][data-hovered]) {
  background: transparent;
  color: var(--color-black);
}

.react-aria-MeterValue:where([data-variant="negative"][data-static-color="black"][data-pressed]) {
  background: transparent;
  color: var(--color-black);
}

.react-aria-MeterValue:where([data-variant="negative"][data-static-color="white"]) {
  background: transparent;
  color: var(--color-white);
}

.react-aria-MeterValue:where([data-variant="negative"][data-static-color="white"][data-hovered]) {
  background: transparent;
  color: var(--color-white);
}

.react-aria-MeterValue:where([data-variant="negative"][data-static-color="white"][data-pressed]) {
  background: transparent;
  color: var(--color-white);
}

.react-aria-MeterValue[data-size="S"] {
  padding: 0px 0px;
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-xs--line-height);
}

.react-aria-MeterValue[data-size="M"] {
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-sm--line-height);
}

.react-aria-MeterValue[data-size="L"] {
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-base--line-height);
}

.react-aria-MeterValue[data-size="XL"] {
  padding: 0px 0px;
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-lg--line-height);
}


@media (forced-colors: active) {
  .react-aria-MeterValue {
    forced-color-adjust: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .react-aria-MeterValue {
    transition-duration: 0s !important;
  }
}

} /* @layer components */`;export{e as default};