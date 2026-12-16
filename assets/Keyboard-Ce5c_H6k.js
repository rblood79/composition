var e=`/* ============================================================
 * AUTO-GENERATED from catalog Keyboard — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: simple
 * ============================================================ */

@layer components {

.react-aria-Keyboard {
  /* Base styles — archetype: simple */
    display: inline-flex;
    align-items: center;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: inline-flex;
  align-items: center;

  /* Default variant */
  color: var(--field-placeholder);
  border: none;

  /* Default size */
  height: 18px;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  line-height: var(--catalog-token-text-sm--line-height);
  border-width: var(--border-width-none);
}

.react-aria-Keyboard:where([data-variant="default"]) {
  color: var(--field-placeholder);
}

.react-aria-Keyboard.react-aria-Keyboard:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-Keyboard {
    forced-color-adjust: auto;
  }
}


  .react-aria-Keyboard {
    font-family: inherit;
  }


} /* @layer components */`;export{e as default};