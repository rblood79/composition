var e=`/* ============================================================
 * AUTO-GENERATED from catalog Breadcrumbs — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: simple
 * ============================================================ */

@layer components {

.react-aria-Breadcrumbs {
  /* Base styles — archetype: simple */
    display: inline-flex;
    align-items: center;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: center;

  /* Default size */
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  min-height: var(--catalog-token-size-height-M);
  gap: var(--catalog-token-breadcrumbs-gap-M, calc(var(--catalog-token-size-unit) * 6 / 1));
}

.react-aria-Breadcrumbs {
  color: var(--fg-muted);
}

.react-aria-Breadcrumbs:where([data-hovered]) {
  color: var(--fg);
}

.react-aria-Breadcrumbs[data-size="S"] {
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-none);
  min-height: var(--catalog-token-size-height-S);
  gap: var(--catalog-token-breadcrumbs-gap-S, calc(var(--catalog-token-size-unit) * 4 / 1));
}

.react-aria-Breadcrumbs[data-size="M"] {
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  min-height: var(--catalog-token-size-height-M);
  gap: var(--catalog-token-breadcrumbs-gap-M, calc(var(--catalog-token-size-unit) * 6 / 1));
}

.react-aria-Breadcrumbs[data-size="L"] {
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
  min-height: var(--catalog-token-size-height-L);
  gap: var(--catalog-token-breadcrumbs-gap-L, calc(var(--catalog-token-size-unit) * 9 / 1));
}

.react-aria-Breadcrumbs.react-aria-Breadcrumbs:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Breadcrumbs.react-aria-Breadcrumbs:where([data-disabled]) {
  opacity: 1;
  cursor: default;
  pointer-events: auto;
}

.react-aria-Breadcrumbs.react-aria-Breadcrumbs .breadcrumb-link:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
  text-decoration: underline;
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-Breadcrumbs[data-size="S"] {
  margin-inline-start: calc(var(--catalog-token-size-unit) * 4 / 1);
}

.react-aria-Breadcrumbs[data-size="M"] {
  margin-inline-start: calc(var(--catalog-token-size-unit) * 6 / 1);
}

.react-aria-Breadcrumbs[data-size="L"] {
  margin-inline-start: calc(var(--catalog-token-size-unit) * 9 / 1);
}


@media (forced-colors: active) {
  .react-aria-Breadcrumbs {
    forced-color-adjust: auto;
  }
}


} /* @layer components */`;export{e as default};