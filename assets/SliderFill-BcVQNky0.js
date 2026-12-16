var e=`/* ============================================================
 * AUTO-GENERATED from catalog SliderFill — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-SliderFill {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Default variant */
  background: var(--fg-muted);
  color: var(--fg);
  border: none;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-full);
}

.react-aria-SliderFill:where([data-variant="default"]) {
  background: var(--fg-muted);
  color: var(--fg);
}

.react-aria-SliderFill:where([data-variant="default"][data-disabled]) {
  background: var(--bg-disabled);
}

@media (forced-colors: active) {
.react-aria-SliderFill:where([data-variant="default"]) {
  background: Highlight;
}
}

@media (forced-colors: active) {
.react-aria-SliderFill:where([data-variant="default"][data-disabled]) {
  background: GrayText;
}
}

.react-aria-SliderFill:where([data-variant="emphasized"]) {
  background: var(--accent-content);
  color: var(--fg);
}

.react-aria-SliderFill:where([data-variant="emphasized"][data-disabled]) {
  background: var(--bg-disabled);
}

@media (forced-colors: active) {
.react-aria-SliderFill:where([data-variant="emphasized"]) {
  background: Highlight;
}
}

@media (forced-colors: active) {
.react-aria-SliderFill:where([data-variant="emphasized"][data-disabled]) {
  background: GrayText;
}
}

.react-aria-SliderFill[data-size="S"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-full);
}

.react-aria-SliderFill[data-size="M"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-full);
}

.react-aria-SliderFill[data-size="L"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-full);
}

.react-aria-SliderFill[data-size="XL"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-full);
}

.react-aria-SliderFill.react-aria-SliderFill:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-SliderFill {
    forced-color-adjust: auto;
  }
}


  @media (forced-colors: active) {
    .react-aria-SliderFill {
      outline: 0.5px solid ButtonText;
      outline-offset: -0.5px;
    }
  }

  @media (forced-colors: active) {
    .react-aria-SliderFill[data-disabled] {
      outline-color: GrayText;
    }
  }


} /* @layer components */`;export{e as default};