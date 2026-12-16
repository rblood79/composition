var e=`/* ============================================================
 * AUTO-GENERATED from catalog ColorThumb — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-ColorThumb {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);
    border: 2px solid var(--color-white);
    outline: 1px solid rgb(0 0 0 / 0.42);
    width: calc(var(--catalog-token-size-unit) * 16 / 1);
    height: calc(var(--catalog-token-size-unit) * 16 / 1);
    border-radius: 50%;
    box-sizing: border-box;
    will-change: transform;

  /* Default size */
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-full);
}

.react-aria-ColorThumb.react-aria-ColorThumb:where([data-focus-visible]) {
  width: calc(var(--catalog-token-size-unit) * 32 / 1);
  height: calc(var(--catalog-token-size-unit) * 32 / 1);
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-ColorThumb {
    forced-color-adjust: auto;
  }
}


} /* @layer components */`;export{e as default};