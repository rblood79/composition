var e=`/* ============================================================
 * AUTO-GENERATED from catalog SideNavItemLink — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-SideNavItemLink {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  min-width: 0px;
  display: flex;
  flex-direction: row;
  align-items: center;

  /* Default variant */
  color: var(--fg);
  border: none;

  /* Default size */
  height: auto;
  padding: 0px 0px;
}

.react-aria-SideNavItemLink.react-aria-SideNavItemLink:where([data-disabled]) {
  cursor: default;
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-SideNavItemLink {
    forced-color-adjust: auto;
  }
}


  .react-aria-SideNavItemLink > .react-aria-Icon {
    flex-shrink: 0;
    margin-inline-end: calc(var(--catalog-token-text-sm) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch)));
  }

  .react-aria-SideNavItemLink > .react-aria-Text {
    flex-grow: 1;
    min-width: 0px;
  }


  .react-aria-SideNavItemLink {
    text-decoration: none;
    color: inherit;
    outline: none;
    cursor: pointer;
  }


} /* @layer components */`;export{e as default};