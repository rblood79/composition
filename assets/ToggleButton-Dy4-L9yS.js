var e=`/* ============================================================
 * AUTO-GENERATED from catalog ToggleButton — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: button
 * ============================================================ */

@layer components {

.react-aria-ToggleButton {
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
  height: fit-content;
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  border-style: none;

  /* Default variant */
  background: var(--neutral-surface);
  color: var(--neutral-content);
  border: 0px solid transparent;

  /* Default size */
  padding: calc((var(--catalog-token-size-height-M) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height) - 2 * 0px) / 2) var(--catalog-token-toggle-button-padding-x-M, calc(var(--catalog-token-size-height-M) * 3 / 8));
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-control-m);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 500;
  border-width: 0px;
  min-width: var(--catalog-token-size-height-M);
  min-height: var(--catalog-token-size-height-M);
  gap: var(--catalog-token-toggle-button-gap-M, calc(var(--catalog-token-text-sm) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
  --icon-size: var(--catalog-token-toggle-button-icon-size-M, calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)));
}

.react-aria-ToggleButton:where([data-variant="default"]) {
  background: var(--neutral-surface);
  color: var(--neutral-content);
  border-color: transparent;
}

.react-aria-ToggleButton:where([data-variant="default"][data-hovered]) {
  background: var(--neutral-surface-hover);
  color: var(--neutral-content-hover);
}

.react-aria-ToggleButton:where([data-variant="default"][aria-expanded="true"]) {
  background: var(--neutral-surface-hover);
  color: var(--neutral-content-hover);
}

.react-aria-ToggleButton:where([data-variant="default"][data-pressed]) {
  background: var(--neutral-surface-hover);
  color: var(--neutral-content-hover);
}

.react-aria-ToggleButton:where([data-variant="default"][data-focus-visible]) {
  background: var(--neutral-surface-hover);
  color: var(--neutral-content-hover);
}

.react-aria-ToggleButton:where([data-variant="default"][data-quiet]) {
  background: transparent;
}

.react-aria-ToggleButton:where([data-variant="default"][data-quiet][data-hovered]) {
  background: var(--neutral-surface-hover);
}

.react-aria-ToggleButton:where([data-variant="default"][data-quiet][aria-expanded="true"]) {
  background: var(--neutral-surface-hover);
}

.react-aria-ToggleButton:where([data-variant="default"][data-quiet][data-pressed]) {
  background: var(--neutral-surface-hover);
}

.react-aria-ToggleButton:where([data-variant="default"][data-quiet][data-focus-visible]) {
  background: var(--neutral-surface-hover);
}

.react-aria-ToggleButton:where([data-variant="default"][data-selected]) {
  background: var(--neutral-fill);
  color: var(--on-neutral);
}

.react-aria-ToggleButton:where([data-variant="default"][data-selected][data-hovered]) {
  background: var(--neutral-fill-hover);
}

.react-aria-ToggleButton:where([data-variant="default"][data-selected][aria-expanded="true"]) {
  background: var(--neutral-fill-hover);
}

.react-aria-ToggleButton:where([data-variant="default"][data-selected][data-pressed]) {
  background: var(--neutral-fill-hover);
}

.react-aria-ToggleButton:where([data-variant="default"][data-selected][data-focus-visible]) {
  background: var(--neutral-fill-hover);
}

.react-aria-ToggleButton:where([data-variant="default"][data-selected][data-emphasized]) {
  background: var(--accent-fill);
  color: var(--fg-on-accent-fill);
}

.react-aria-ToggleButton:where([data-variant="default"][data-selected][data-emphasized][data-hovered]) {
  background: var(--accent-fill-hover);
}

.react-aria-ToggleButton:where([data-variant="default"][data-selected][data-emphasized][aria-expanded="true"]) {
  background: var(--accent-fill-hover);
}

.react-aria-ToggleButton:where([data-variant="default"][data-selected][data-emphasized][data-pressed]) {
  background: var(--accent-fill-hover);
}

.react-aria-ToggleButton:where([data-variant="default"][data-selected][data-emphasized][data-focus-visible]) {
  background: var(--accent-fill-hover);
}

.react-aria-ToggleButton:where([data-variant="default"][data-disabled]) {
  background: var(--bg-disabled);
  color: var(--fg-disabled);
}

.react-aria-ToggleButton:where([data-variant="default"][data-disabled][data-quiet]) {
  background: transparent;
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="black"]) {
  background: var(--static-black-100);
  color: var(--color-black);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="black"][data-hovered]) {
  background: var(--static-black-200);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="black"][aria-expanded="true"]) {
  background: var(--static-black-200);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="black"][data-pressed]) {
  background: var(--static-black-200);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="black"][data-focus-visible]) {
  background: var(--static-black-200);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="black"][data-quiet]) {
  background: transparent;
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="black"][data-quiet][data-hovered]) {
  background: var(--static-black-200);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="black"][data-quiet][aria-expanded="true"]) {
  background: var(--static-black-200);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="black"][data-quiet][data-pressed]) {
  background: var(--static-black-200);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="black"][data-quiet][data-focus-visible]) {
  background: var(--static-black-200);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="black"][data-selected]) {
  background: var(--static-black-800);
  color: var(--color-white);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="black"][data-selected][data-hovered]) {
  background: var(--static-black-900);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="black"][data-selected][aria-expanded="true"]) {
  background: var(--static-black-900);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="black"][data-selected][data-pressed]) {
  background: var(--static-black-900);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="black"][data-selected][data-focus-visible]) {
  background: var(--static-black-900);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="black"][data-disabled]) {
  background: var(--static-black-100);
  color: var(--static-black-400);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="black"][data-disabled][data-quiet]) {
  background: transparent;
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="white"]) {
  background: var(--static-white-100);
  color: var(--color-white);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="white"][data-hovered]) {
  background: var(--static-white-200);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="white"][aria-expanded="true"]) {
  background: var(--static-white-200);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="white"][data-pressed]) {
  background: var(--static-white-200);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="white"][data-focus-visible]) {
  background: var(--static-white-200);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="white"][data-quiet]) {
  background: transparent;
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="white"][data-quiet][data-hovered]) {
  background: var(--static-white-200);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="white"][data-quiet][aria-expanded="true"]) {
  background: var(--static-white-200);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="white"][data-quiet][data-pressed]) {
  background: var(--static-white-200);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="white"][data-quiet][data-focus-visible]) {
  background: var(--static-white-200);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="white"][data-selected]) {
  background: var(--static-white-800);
  color: var(--color-black);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="white"][data-selected][data-hovered]) {
  background: var(--static-white-900);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="white"][data-selected][aria-expanded="true"]) {
  background: var(--static-white-900);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="white"][data-selected][data-pressed]) {
  background: var(--static-white-900);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="white"][data-selected][data-focus-visible]) {
  background: var(--static-white-900);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="white"][data-disabled]) {
  background: var(--static-white-100);
  color: var(--static-white-400);
}

.react-aria-ToggleButton:where([data-variant="default"][data-static-color="white"][data-disabled][data-quiet]) {
  background: transparent;
}

@media (forced-colors: active) {
.react-aria-ToggleButton:where([data-variant="default"]) {
  background: ButtonFace;
  color: ButtonText;
}
}

@media (forced-colors: active) {
.react-aria-ToggleButton:where([data-variant="default"][data-selected]) {
  background: Highlight;
  color: HighlightText;
}
}

@media (forced-colors: active) {
.react-aria-ToggleButton:where([data-variant="default"][data-selected][data-disabled]) {
  background: ButtonFace;
}
}

@media (forced-colors: active) {
.react-aria-ToggleButton:where([data-variant="default"][data-disabled]) {
  color: GrayText;
}
}

.react-aria-ToggleButton[data-icon-only] {
  padding: 0;
  aspect-ratio: 1;
}

.react-aria-ToggleButton[data-size="XS"] {
  padding: calc((var(--catalog-token-size-height-XS) - var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height) - 2 * 0px) / 2) var(--catalog-token-toggle-button-padding-x-XS, calc(var(--catalog-token-size-height-XS) * 3 / 8));
  font-size: var(--catalog-token-text-2xs);
  border-radius: var(--catalog-token-radius-control-xs);
  line-height: var(--catalog-token-text-2xs--line-height);
  font-weight: 500;
  border-width: 0px;
  min-width: var(--catalog-token-size-height-XS);
  min-height: var(--catalog-token-size-height-XS);
  gap: var(--catalog-token-toggle-button-gap-XS, calc(var(--catalog-token-text-2xs) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
  --icon-size: var(--catalog-token-toggle-button-icon-size-XS, calc(var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height)));
}

.react-aria-ToggleButton[data-size="S"] {
  padding: calc((var(--catalog-token-size-height-S) - var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height) - 2 * 0px) / 2) var(--catalog-token-toggle-button-padding-x-S, calc(var(--catalog-token-size-height-S) * 3 / 8));
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-control-s);
  line-height: var(--catalog-token-text-xs--line-height);
  font-weight: 500;
  border-width: 0px;
  min-width: var(--catalog-token-size-height-S);
  min-height: var(--catalog-token-size-height-S);
  gap: var(--catalog-token-toggle-button-gap-S, calc(var(--catalog-token-text-xs) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
  --icon-size: var(--catalog-token-toggle-button-icon-size-S, calc(var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height)));
}

.react-aria-ToggleButton[data-size="M"] {
  padding: calc((var(--catalog-token-size-height-M) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height) - 2 * 0px) / 2) var(--catalog-token-toggle-button-padding-x-M, calc(var(--catalog-token-size-height-M) * 3 / 8));
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-control-m);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 500;
  border-width: 0px;
  min-width: var(--catalog-token-size-height-M);
  min-height: var(--catalog-token-size-height-M);
  gap: var(--catalog-token-toggle-button-gap-M, calc(var(--catalog-token-text-sm) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
  --icon-size: var(--catalog-token-toggle-button-icon-size-M, calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)));
}

.react-aria-ToggleButton[data-size="L"] {
  padding: calc((var(--catalog-token-size-height-L) - var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height) - 2 * 0px) / 2) var(--catalog-token-toggle-button-padding-x-L, calc(var(--catalog-token-size-height-L) * 3 / 8));
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-control-l);
  line-height: var(--catalog-token-text-base--line-height);
  font-weight: 500;
  border-width: 0px;
  min-width: var(--catalog-token-size-height-L);
  min-height: var(--catalog-token-size-height-L);
  gap: var(--catalog-token-toggle-button-gap-L, calc(var(--catalog-token-text-base) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
  --icon-size: var(--catalog-token-toggle-button-icon-size-L, calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)));
}

.react-aria-ToggleButton[data-size="XL"] {
  padding: calc((var(--catalog-token-size-height-XL) - var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height) - 2 * 0px) / 2) var(--catalog-token-toggle-button-padding-x-XL, calc(var(--catalog-token-size-height-XL) * 3 / 8));
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-control-xl);
  line-height: var(--catalog-token-text-lg--line-height);
  font-weight: 500;
  border-width: 0px;
  min-width: var(--catalog-token-size-height-XL);
  min-height: var(--catalog-token-size-height-XL);
  gap: var(--catalog-token-toggle-button-gap-XL, calc(var(--catalog-token-text-lg) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
  --icon-size: var(--catalog-token-toggle-button-icon-size-XL, calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)));
}

.react-aria-ToggleButton.react-aria-ToggleButton:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-ToggleButton.react-aria-ToggleButton:where([data-focus-visible][data-static-color="black"]) {
  outline: var(--focus-ring-width) solid var(--color-black);
}

.react-aria-ToggleButton.react-aria-ToggleButton:where([data-focus-visible][data-static-color="white"]) {
  outline: var(--focus-ring-width) solid var(--color-white);
}

.react-aria-ToggleButton.react-aria-ToggleButton {
  will-change: transform;
}

.react-aria-ToggleButton.react-aria-ToggleButton:where([data-pressed]) {
  transform: perspective(max(var(--catalog-press-height, 0px), calc(var(--catalog-press-width, 0px) / 3), 24px)) translate3d(0, 0, -2px);
}

.react-aria-ToggleButton.react-aria-ToggleButton:where([data-disabled]) {
  cursor: not-allowed;
  pointer-events: none;
}

@media (forced-colors: active) {
.react-aria-ToggleButton.react-aria-ToggleButton:where([data-variant="default"]) {
  forced-color-adjust: none;
}
}

@media (forced-colors: active) {
.react-aria-ToggleButton.react-aria-ToggleButton {
  outline-color: Highlight;
}
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-ToggleButton {
    forced-color-adjust: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .react-aria-ToggleButton {
    transition-duration: 0s !important;
  }
}

  .react-aria-ToggleButton .react-aria-Text {
    min-width: 0px;
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
  }


  .react-aria-ToggleButton[data-in-group] {
    flex-shrink: 0;
  }

  .react-aria-ToggleButton[data-justified] {
    flex-grow: 1;
    flex-basis: 0;
  }

  .react-aria-ToggleButton[data-in-group][data-orientation="vertical"] {
    width: 100%;
    aspect-ratio: auto;
  }

  .react-aria-ToggleButton[data-density="compact"] {
    border-radius: 0;
  }

  .react-aria-ToggleButton[data-density="compact"]:first-child {
    border-start-start-radius: var(--action-corner);
  }

  .react-aria-ToggleButton[data-density="compact"]:last-child {
    border-end-end-radius: var(--action-corner);
  }

  .react-aria-ToggleButton[data-density="compact"][data-orientation="horizontal"]:first-child {
    border-end-start-radius: var(--action-corner);
  }

  .react-aria-ToggleButton[data-density="compact"][data-orientation="vertical"]:last-child {
    border-end-start-radius: var(--action-corner);
  }

  .react-aria-ToggleButton[data-density="compact"][data-orientation="horizontal"]:last-child {
    border-start-end-radius: var(--action-corner);
  }

  .react-aria-ToggleButton[data-density="compact"][data-orientation="vertical"]:first-child {
    border-start-end-radius: var(--action-corner);
  }

  .react-aria-ToggleButton[data-size="XS"] {
    --action-corner: var(--catalog-token-radius-control-xs);
  }

  .react-aria-ToggleButton[data-size="S"] {
    --action-corner: var(--catalog-token-radius-control-s);
  }

  .react-aria-ToggleButton[data-size="M"] {
    --action-corner: var(--catalog-token-radius-control-m);
  }

  .react-aria-ToggleButton[data-size="L"] {
    --action-corner: var(--catalog-token-radius-control-l);
  }

  .react-aria-ToggleButton[data-size="XL"] {
    --action-corner: var(--catalog-token-radius-control-xl);
  }


} /* @layer components */`;export{e as default};