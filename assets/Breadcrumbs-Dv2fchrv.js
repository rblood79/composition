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

.react-aria-Breadcrumbs.react-aria-Breadcrumbs .breadcrumb-link:where([data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-Breadcrumbs.react-aria-Breadcrumbs .breadcrumb-link:where([data-disabled]) {
  cursor: default;
}

.react-aria-Breadcrumbs.react-aria-Breadcrumbs .breadcrumb-link:where([data-hovered]) {
  text-decoration: underline;
}

.react-aria-Breadcrumbs.react-aria-Breadcrumbs .breadcrumb-link:where([data-disabled]) {
  text-decoration: none;
}

.react-aria-Breadcrumbs.react-aria-Breadcrumbs .breadcrumb-link:where([data-focus-visible]) {
  text-decoration: underline;
}

.react-aria-Breadcrumbs.react-aria-Breadcrumbs .breadcrumb-link:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-Breadcrumbs.react-aria-Breadcrumbs .breadcrumb-link:where([data-focus-visible]) {
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Breadcrumbs.react-aria-Breadcrumbs .react-aria-Breadcrumb > .react-aria-Link:where([data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-Breadcrumbs.react-aria-Breadcrumbs .react-aria-Breadcrumb > .react-aria-Link:where([data-disabled]) {
  cursor: default;
}

.react-aria-Breadcrumbs.react-aria-Breadcrumbs .react-aria-Breadcrumb > .react-aria-Link:where([data-hovered]) {
  text-decoration: underline;
}

.react-aria-Breadcrumbs.react-aria-Breadcrumbs .react-aria-Breadcrumb > .react-aria-Link:where([data-disabled]) {
  text-decoration: none;
}

.react-aria-Breadcrumbs.react-aria-Breadcrumbs .react-aria-Breadcrumb > .react-aria-Link:where([data-focus-visible]) {
  text-decoration: underline;
}

.react-aria-Breadcrumbs.react-aria-Breadcrumbs .react-aria-Breadcrumb > .react-aria-Link:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-Breadcrumbs.react-aria-Breadcrumbs .react-aria-Breadcrumb > .react-aria-Link:where([data-focus-visible]) {
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Breadcrumbs.react-aria-Breadcrumbs .react-aria-Breadcrumb > .react-aria-Link:where([data-disabled]) {
  opacity: 1;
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


  .react-aria-Breadcrumbs[data-size="S"] > .react-aria-Breadcrumb {
    gap: calc(1em * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch, 0)));
  }

  .react-aria-Breadcrumbs[data-size="M"] > .react-aria-Breadcrumb {
    gap: calc(1em * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch, 0)));
  }

  .react-aria-Breadcrumbs[data-size="L"] > .react-aria-Breadcrumb {
    gap: calc(1em * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch, 0)));
  }


  .react-aria-Breadcrumbs {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  @media (forced-colors: active) {
    .react-aria-Breadcrumbs {
      forced-color-adjust: auto;
    }
  }

  .react-aria-Breadcrumbs .react-aria-Breadcrumb {
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
    gap: calc(1em * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch, 0)));
  }

  .react-aria-Breadcrumbs .react-aria-Breadcrumb > .react-aria-Icon {
    display: inline-flex;
    width: calc(var(--catalog-token-size-unit, 1px) * 10);
    height: calc(var(--catalog-token-size-unit, 1px) * 10);
    color: var(--fg);
  }

  .react-aria-Breadcrumbs .react-aria-Breadcrumb > .react-aria-Icon svg {
    width: 100%;
    height: 100%;
  }

  .react-aria-Breadcrumbs .react-aria-Breadcrumb > .react-aria-Link {
    font-size: inherit;
    line-height: var(--catalog-token-text-sm--line-height);
    font-family: inherit;
    position: relative;
    color: var(--fg-muted);
    text-decoration: none;
    border-radius: var(--catalog-token-radius-sm);
    outline: none;
    cursor: pointer;
    transition: color 150ms;
  }

  .react-aria-Breadcrumbs .breadcrumb-link {
    font-size: inherit;
    line-height: var(--catalog-token-text-sm--line-height);
    font-family: inherit;
    position: relative;
    color: var(--fg-muted);
    text-decoration: none;
    border-radius: var(--catalog-token-radius-sm);
    outline: none;
    cursor: pointer;
    transition: color 150ms;
    display: inline-flex;
    align-items: center;
    gap: inherit;
  }

  .react-aria-Breadcrumbs .breadcrumb-current {
    font-size: inherit;
    line-height: var(--catalog-token-text-sm--line-height);
    font-family: inherit;
    display: inline-flex;
    align-items: center;
    gap: inherit;
    color: var(--fg);
    font-weight: 700;
  }

  .react-aria-Breadcrumbs :is(.breadcrumb-link, .breadcrumb-current, .react-aria-Breadcrumb > .react-aria-Link) .react-aria-Text {
    font-size: inherit;
    font-weight: inherit;
    line-height: inherit;
    color: inherit;
  }

  .react-aria-Breadcrumbs[data-disabled] :is(.breadcrumb-link, .react-aria-Breadcrumb > .react-aria-Link) {
    pointer-events: none;
  }


} /* @layer components */`;export{e as default};