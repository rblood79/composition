var e=`/* ============================================================
 * AUTO-GENERATED from catalog TabPanel — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-TabPanel {
  /* Base styles — archetype: default */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  min-height: 0px;
  display: block;
  flex-grow: 1;
  margin-top: 4px;

  /* Default variant */
  background: transparent;
  color: var(--neutral-content);
  border: none;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-TabPanel:where([data-variant="default"]) {
  background: transparent;
  color: var(--neutral-content);
}

.react-aria-TabPanel:where([data-variant="default"][data-hovered]) {
  background: transparent;
}

.react-aria-TabPanel:where([data-variant="default"][data-pressed]) {
  background: transparent;
}

.react-aria-TabPanel[data-size="S"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-TabPanel[data-size="M"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-TabPanel[data-size="L"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-TabPanel.react-aria-TabPanel:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

@media (forced-colors: active) {
  .react-aria-TabPanel {
    forced-color-adjust: auto;
  }
}


} /* @layer components */`;export{e as default};