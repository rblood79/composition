var e=`/* ============================================================
 * AUTO-GENERATED from catalog SideNavItem — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-SideNavItem {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  gap: 6px;
  display: flex;
  flex-direction: column;

  /* Default variant */
  background: transparent;
  color: var(--fg-muted);
  border: none;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-sm);
  line-height: var(--catalog-token-text-sm--line-height);
  min-height: calc(var(--catalog-token-size-unit) * 32 / 1);
}

.react-aria-SideNavItem:where([data-variant="default"]) {
  background: transparent;
  color: var(--fg-muted);
}

.react-aria-SideNavItem:where([data-variant="default"]:is([data-current], [data-current-ancestor]:not([data-expanded]))) {
  color: var(--fg);
}

.react-aria-SideNavItem:where([data-variant="default"][data-disabled]) {
  color: var(--border-hover);
}

.react-aria-SideNavItem.react-aria-SideNavItem:where(:is([data-current], [data-current-ancestor]:not([data-expanded]))) {
  font-weight: 700;
}

.react-aria-SideNavItem.react-aria-SideNavItem:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-inset-offset);
}

.react-aria-SideNavItem.react-aria-SideNavItem:where([data-hovered])::before {
  display: block;
  background: var(--border-hover);
}

.react-aria-SideNavItem.react-aria-SideNavItem:where(:is([data-current], [data-current-ancestor]:not([data-expanded])))::before {
  display: block;
  background: var(--fg);
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-SideNavItem {
    forced-color-adjust: auto;
  }
}


  .react-aria-SideNavItem {
    position: relative;
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 0;
    padding-inline-start: calc(calc(var(--catalog-token-size-unit) * 12 / 1) + (var(--tree-item-level, 1) - 1) * var(--indent));
    padding-inline-end: 4px;
    min-height: calc(var(--catalog-token-size-unit) * 32 / 1);
    width: 100%;
    box-sizing: border-box;
    outline: none;
    cursor: default;
  }

  .react-aria-SideNavItem::before {
    content: "";
    position: absolute;
    display: none;
    width: calc(var(--catalog-token-size-unit) * 2 / 1);
    height: calc(var(--catalog-token-size-unit) * 18 / 1);
    top: 50%;
    transform: translateY(-50%);
    inset-inline-start: calc((var(--tree-item-level, 1) - 1) * var(--indent, 16px) + 4px);
    border-radius: var(--catalog-token-radius-full);
  }

  .react-aria-SideNavItem > [role=gridcell] > .react-aria-Icon {
    flex-shrink: 0;
    margin-inline-end: calc(var(--catalog-token-text-sm) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch)));
  }

  .react-aria-SideNavItem .react-aria-Text {
    color: inherit;
    font-size: inherit;
    font-weight: inherit;
    line-height: inherit;
  }

  .react-aria-SideNavItem > [role=gridcell] > .react-aria-SideNavItemLink {
    flex-grow: 1;
    min-width: 0px;
  }

  .react-aria-SideNavItem > [role=gridcell] > .react-aria-Text {
    flex-grow: 1;
    min-width: 0px;
  }

  .react-aria-SideNavItem > [role=gridcell] > .react-aria-Button[slot="chevron"] {
    all: unset;
    display: flex;
    align-items: center;
    justify-content: center;
    width: calc(var(--catalog-token-size-unit) * 32 / 1);
    height: calc(var(--catalog-token-size-unit) * 32 / 1);
    flex-shrink: 0;
    color: inherit;
    cursor: default;
  }

  .react-aria-SideNavItem:not([data-has-child-items]) > [role=gridcell] > .react-aria-Button[slot="chevron"] {
    visibility: hidden;
  }

  .react-aria-SideNavItem[data-expanded] > [role=gridcell] > .react-aria-Button[slot="chevron"] .react-aria-Icon {
    transform: rotate(90deg);
  }


} /* @layer components */`;export{e as default};