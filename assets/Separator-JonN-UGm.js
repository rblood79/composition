var e=`/* ============================================================
 * AUTO-GENERATED from catalog Separator — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: simple
 * ============================================================ */

@layer components {

.react-aria-Separator {
  /* Base styles — archetype: simple */
    display: inline-flex;
    align-items: center;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: block;
  flex-shrink: 0;
  align-self: stretch;
  flex-grow: 0;
  margin: 0;
  border-style: none;

  /* Default variant */
  background: var(--neutral-surface-hover);
  color: var(--fg);
  border: none;

  /* Default size */
  height: 2px;
  padding: 0px 0px;
  border-radius: var(--catalog-token-radius-full);
  border-width: 0px;
}

.react-aria-Separator:where([data-variant="default"]) {
  background: var(--neutral-surface-hover);
}

.react-aria-Separator:where([data-variant="default"][data-size="L"]) {
  background: var(--neutral-content);
}

.react-aria-Separator:where([data-variant="default"][data-static-color="white"]) {
  background: var(--static-white-200);
}

.react-aria-Separator:where([data-variant="default"][data-static-color="white"][data-size="L"]) {
  background: var(--static-white-800);
}

.react-aria-Separator:where([data-variant="default"][data-static-color="black"]) {
  background: var(--static-black-200);
}

.react-aria-Separator:where([data-variant="default"][data-static-color="black"][data-size="L"]) {
  background: var(--static-black-800);
}

.react-aria-Separator[data-size="S"] {
  height: 1px;
  padding: 0px 0px;
  border-radius: var(--catalog-token-radius-full);
  border-width: 0px;
}

.react-aria-Separator[data-size="M"] {
  height: 2px;
  padding: 0px 0px;
  border-radius: var(--catalog-token-radius-full);
  border-width: 0px;
}

.react-aria-Separator[data-size="L"] {
  height: 4px;
  padding: 0px 0px;
  border-radius: var(--catalog-token-radius-full);
  border-width: 0px;
}


@media (forced-colors: active) {
  .react-aria-Separator {
    forced-color-adjust: auto;
  }
}


} /* @layer components */`;export{e as default};