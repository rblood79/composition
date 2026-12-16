var e=`/* ============================================================
 * AUTO-GENERATED from catalog Breadcrumb — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: simple
 * ============================================================ */

@layer components {

.react-aria-Breadcrumb {
  /* Base styles — archetype: simple */
    display: inline-flex;
    align-items: center;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;

  /* Default variant */
  background: var(--container-bg, var(--page-background, var(--bg)));
  color: var(--fg-muted);
  border: none;

  /* Default size */
  height: 32px;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  gap: var(--catalog-token-breadcrumb-gap-M, calc(var(--catalog-token-text-sm) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
  --icon-size: calc(var(--catalog-token-size-unit) * 10 / 1);
}

.react-aria-Breadcrumb:where([data-variant="default"]) {
  background: var(--container-bg, var(--page-background, var(--bg)));
  color: var(--fg-muted);
}

.react-aria-Breadcrumb:where([data-variant="default"][data-hovered]) {
  background: var(--container-bg, var(--page-background, var(--bg)));
}

.react-aria-Breadcrumb:where([data-variant="default"][data-pressed]) {
  background: var(--container-bg, var(--page-background, var(--bg)));
}

.react-aria-Breadcrumb:where([data-variant="default"][data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-Breadcrumb[data-size="S"] {
  height: 24px;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-none);
  gap: var(--catalog-token-breadcrumb-gap-S, calc(var(--catalog-token-text-xs) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
  --icon-size: calc(var(--catalog-token-size-unit) * 10 / 1);
}

.react-aria-Breadcrumb[data-size="M"] {
  height: 32px;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  gap: var(--catalog-token-breadcrumb-gap-M, calc(var(--catalog-token-text-sm) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
  --icon-size: calc(var(--catalog-token-size-unit) * 10 / 1);
}

.react-aria-Breadcrumb[data-size="L"] {
  height: 40px;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
  gap: var(--catalog-token-breadcrumb-gap-L, calc(var(--catalog-token-text-base) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
  --icon-size: calc(var(--catalog-token-size-unit) * 10 / 1);
}

.react-aria-Breadcrumb.react-aria-Breadcrumb:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Breadcrumb.react-aria-Breadcrumb:where([data-disabled]) {
  pointer-events: none;
}

@media (forced-colors: active) {
  .react-aria-Breadcrumb {
    forced-color-adjust: auto;
  }
}


} /* @layer components */`;export{e as default};