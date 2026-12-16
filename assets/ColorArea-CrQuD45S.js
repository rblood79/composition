var e=`/* ============================================================
 * AUTO-GENERATED from catalog ColorArea — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-ColorArea {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);
    width: calc(var(--catalog-token-size-unit) * 192 / 1);
    height: calc(var(--catalog-token-size-unit) * 192 / 1);
    min-width: calc(var(--catalog-token-size-unit) * 64 / 1);
    min-height: calc(var(--catalog-token-size-unit) * 64 / 1);
    border-radius: var(--catalog-token-radius-md);
    flex-shrink: 0;
    contain: layout style;
    touch-action: none;

  /* Default size */
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-md);
  --icon-size: 18px;
}

.react-aria-ColorArea[data-size="S"] {
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-sm);
  --icon-size: 14px;
}

.react-aria-ColorArea[data-size="M"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-md);
  --icon-size: 18px;
}

.react-aria-ColorArea[data-size="L"] {
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-lg);
  --icon-size: 22px;
}

.react-aria-ColorArea.react-aria-ColorArea:where([data-disabled]) {
  background: var(--bg-disabled) !important;
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-ColorArea {
    forced-color-adjust: auto;
  }
}


  .react-aria-ColorArea[data-disabled] .react-aria-ColorThumb {
    background: var(--bg-disabled) !important;
    border-color: var(--border-disabled);
  }


} /* @layer components */`;export{e as default};