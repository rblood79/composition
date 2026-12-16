var e=`/* ============================================================
 * AUTO-GENERATED from catalog FieldError — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: simple
 * ============================================================ */

@layer components {

.react-aria-FieldError {
  /* Base styles — archetype: simple */
    display: inline-flex;
    align-items: center;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: inline-flex;
  align-items: center;

  /* Default variant */
  background: transparent;
  color: var(--selection-negative);
  border: none;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-sm--line-height);
}

.react-aria-FieldError:where([data-variant="default"]) {
  background: transparent;
  color: var(--selection-negative);
}

.react-aria-FieldError:where([data-variant="default"][data-hovered]) {
  background: transparent;
}

.react-aria-FieldError:where([data-variant="default"][data-pressed]) {
  background: transparent;
}

.react-aria-FieldError:where([data-variant="default"][data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-FieldError[data-size="XS"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-2xs);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-2xs--line-height);
}

.react-aria-FieldError[data-size="S"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-xs--line-height);
}

.react-aria-FieldError[data-size="M"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-sm--line-height);
}

.react-aria-FieldError[data-size="L"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-base--line-height);
}

.react-aria-FieldError[data-size="XL"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-lg--line-height);
}


@media (forced-colors: active) {
  .react-aria-FieldError {
    forced-color-adjust: auto;
  }
}


} /* @layer components */`;export{e as default};