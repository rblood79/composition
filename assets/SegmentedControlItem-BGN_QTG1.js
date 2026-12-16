var e=`/* ============================================================
 * AUTO-GENERATED from catalog SegmentedControlItem — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: button
 * ============================================================ */

@layer components {

.react-aria-SegmentedControlItem {
  /* Base styles — archetype: button */
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: fit-content;
    box-sizing: border-box;
    cursor: pointer;
    user-select: none;
    transition: background 0.15s ease, border-color 0.15s ease, transform 0.15s ease;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: fit-content;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  position: relative;
  white-space: nowrap;

  /* Default variant */
  background: transparent;
  color: var(--fg-muted);
  border: none;

  /* Default size */
  height: calc(var(--catalog-token-size-unit) * 32 / 1);
  padding: 0px var(--catalog-token-segmented-control-item-padding-x-M, calc(var(--catalog-token-size-unit) * 12 / 1));
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-control-m);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 400;
  border-width: 0px;
  min-width: var(--catalog-token-size-height-M);
  gap: var(--catalog-token-segmented-control-item-gap-M, calc(var(--catalog-token-text-sm) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
  --icon-size: var(--catalog-token-segmented-control-item-icon-size-M, calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)));
}

.react-aria-SegmentedControlItem:where([data-variant="default"]) {
  background: transparent;
  color: var(--fg-muted);
}

.react-aria-SegmentedControlItem:where([data-variant="default"][data-selected]) {
  color: var(--neutral-content);
}

.react-aria-SegmentedControlItem:where([data-variant="default"][data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-SegmentedControlItem[data-icon-only] {
  padding: 0;
  aspect-ratio: 1;
}

.react-aria-SegmentedControlItem.react-aria-SegmentedControlItem {
  outline: none;
}

.react-aria-SegmentedControlItem.react-aria-SegmentedControlItem:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-SegmentedControlItem.react-aria-SegmentedControlItem:where([data-focus-visible][data-static-color="black"]) {
  outline: var(--focus-ring-width) solid var(--color-black);
}

.react-aria-SegmentedControlItem.react-aria-SegmentedControlItem:where([data-focus-visible][data-static-color="white"]) {
  outline: var(--focus-ring-width) solid var(--color-white);
}

.react-aria-SegmentedControlItem.react-aria-SegmentedControlItem .react-aria-SelectionIndicator {
  border-color: var(--neutral-content-hover);
}

.react-aria-SegmentedControlItem.react-aria-SegmentedControlItem:where([data-disabled]) .react-aria-SelectionIndicator {
  border-color: var(--border-disabled);
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-SegmentedControlItem {
    forced-color-adjust: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .react-aria-SegmentedControlItem {
    transition-duration: 0s !important;
  }
}

  .react-aria-SegmentedControlItem .react-aria-Text {
    min-width: 0px;
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
  }


  .react-aria-SegmentedControlItem {
    z-index: 1;
  }

  .react-aria-SegmentedControlItem[data-selected] {
    z-index: 0;
  }

  .react-aria-SegmentedControlItem > div:not(.react-aria-SelectionIndicator) {
    will-change: transform;
    transition: transform 150ms cubic-bezier(0.45, 0, 0.4, 1);
  }

  @media (prefers-reduced-motion: reduce) {
    .react-aria-SegmentedControlItem > div:not(.react-aria-SelectionIndicator) {
      transition: none;
    }
  }

  .react-aria-SegmentedControlItem[data-pressed] > div:not(.react-aria-SelectionIndicator) {
    transform: perspective(max(var(--catalog-press-height, 0px), calc(var(--catalog-press-width, 0px) / 3), 24px)) translate3d(0, 0, -2px);
  }

  .react-aria-SegmentedControlItem .react-aria-Text {
    position: relative;
    z-index: 1;
    font-size: inherit;
    font-weight: inherit;
    line-height: inherit;
    color: inherit;
  }

  .react-aria-SegmentedControlItem .react-aria-SelectionIndicator {
    contain: strict;
    transition-property: translate, width;
    transition-duration: 200ms;
    transition-timing-function: cubic-bezier(0, 0, 0.4, 1);
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    background: var(--bg);
    border-width: var(--border-width-thick);
    border-style: solid;
    border-radius: var(--catalog-token-radius-lg);
  }

  @media (prefers-reduced-motion: reduce) {
    .react-aria-SegmentedControlItem .react-aria-SelectionIndicator {
      transition: none;
    }
  }


} /* @layer components */`;export{e as default};