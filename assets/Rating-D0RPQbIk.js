var e=`/* ============================================================
 * AUTO-GENERATED from catalog Rating — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-Rating {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  gap: 4px;
  display: flex;
  flex-shrink: 0;
  align-items: center;

  /* Default variant */
  color: var(--fg);
  border: none;

  /* Default size */
  height: 32px;
  padding: 0px 0px;
  border-radius: var(--catalog-token-radius-md);
  width: 106px;
}

.react-aria-Rating[data-size="S"] {
  height: 24px;
  padding: 0px 0px;
  border-radius: 7px;
  width: 96px;
}

.react-aria-Rating[data-size="M"] {
  height: 32px;
  padding: 0px 0px;
  border-radius: var(--catalog-token-radius-md);
  width: 106px;
}


/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-Rating {
    forced-color-adjust: auto;
  }
}


  .react-aria-Rating .rating-star {
    position: relative;
    display: block;
    flex-shrink: 0;
  }

  .react-aria-Rating .rating-star > svg {
    position: absolute;
    inset: 0;
    display: block;
  }

  .react-aria-Rating .rating-star[data-fill="full"] > .rating-star-outline {
    display: none;
  }

  .react-aria-Rating .rating-star[data-fill="empty"] > .rating-star-filled {
    display: none;
  }

  .react-aria-Rating .rating-star[data-fill="half"] > .rating-star-filled {
    clip-path: inset(0 50% 0 0);
  }

  .react-aria-Rating > .rating-track {
    position: relative;
    display: flex;
    gap: inherit;
    box-sizing: border-box;
    flex-shrink: 0;
    pointer-events: none;
  }

  .react-aria-Rating:not([data-disabled]) .rating-track > * {
    pointer-events: auto;
    cursor: pointer;
  }

  .react-aria-Rating .rating-thumb {
    position: absolute;
    width: 0;
    height: 100%;
  }

  .react-aria-Rating:has(.rating-thumb[data-focus-visible]) {
    outline: var(--focus-ring-width) solid var(--focus-ring);
    outline-offset: var(--focus-ring-offset);
  }

  .react-aria-Rating:not([data-disabled]) .rating-track:has(:hover) .rating-star-filled {
    display: block;
    clip-path: none;
  }

  .react-aria-Rating:not([data-disabled]) .rating-track:has(:hover) .rating-star-outline {
    display: none;
  }

  .react-aria-Rating:not([data-disabled]) .rating-star:hover ~ * > .rating-star-filled {
    display: none;
  }

  .react-aria-Rating:not([data-disabled]) .rating-star:hover ~ * > .rating-star-outline {
    display: block;
  }


} /* @layer components */`;export{e as default};