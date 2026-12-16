var e=`/* ============================================================
 * AUTO-GENERATED from catalog ActionButton — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: button
 * ============================================================ */

@layer components {

.react-aria-ActionButton {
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
  position: relative;
  border-style: none;

  /* Default variant */
  background: var(--neutral-surface);
  color: var(--neutral-content);
  border: 0px solid transparent;

  /* Default size */
  padding: calc((var(--catalog-token-size-height-M) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height) - 2 * 0px) / 2) var(--catalog-token-action-button-padding-x-M, calc(var(--catalog-token-size-height-M) * 3 / 8));
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-control-m);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 500;
  border-width: 0px;
  min-width: var(--catalog-token-size-height-M);
  min-height: var(--catalog-token-size-height-M);
  gap: var(--catalog-token-action-button-gap-M, calc(var(--catalog-token-text-sm) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
  --icon-size: var(--catalog-token-action-button-icon-size-M, calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)));
}

.react-aria-ActionButton:where([data-variant="default"]) {
  background: var(--neutral-surface);
  color: var(--neutral-content);
  border-color: transparent;
}

.react-aria-ActionButton:where([data-variant="default"][data-hovered]) {
  background: var(--neutral-surface-hover);
  color: var(--neutral-content-hover);
}

.react-aria-ActionButton:where([data-variant="default"][aria-expanded="true"]) {
  background: var(--neutral-surface-hover);
  color: var(--neutral-content-hover);
}

.react-aria-ActionButton:where([data-variant="default"][data-pressed]) {
  background: var(--neutral-surface-hover);
  color: var(--neutral-content-hover);
}

.react-aria-ActionButton:where([data-variant="default"][data-focus-visible]) {
  background: var(--neutral-surface-hover);
  color: var(--neutral-content-hover);
}

.react-aria-ActionButton:where([data-variant="default"][data-quiet]) {
  background: transparent;
}

.react-aria-ActionButton:where([data-variant="default"][data-quiet][data-hovered]) {
  background: var(--neutral-surface-hover);
}

.react-aria-ActionButton:where([data-variant="default"][data-quiet][aria-expanded="true"]) {
  background: var(--neutral-surface-hover);
}

.react-aria-ActionButton:where([data-variant="default"][data-quiet][data-pressed]) {
  background: var(--neutral-surface-hover);
}

.react-aria-ActionButton:where([data-variant="default"][data-quiet][data-focus-visible]) {
  background: var(--neutral-surface-hover);
}

.react-aria-ActionButton:where([data-variant="default"][data-selected]) {
  background: var(--neutral-fill);
  color: var(--on-neutral);
}

.react-aria-ActionButton:where([data-variant="default"][data-selected][data-hovered]) {
  background: var(--neutral-fill-hover);
}

.react-aria-ActionButton:where([data-variant="default"][data-selected][aria-expanded="true"]) {
  background: var(--neutral-fill-hover);
}

.react-aria-ActionButton:where([data-variant="default"][data-selected][data-pressed]) {
  background: var(--neutral-fill-hover);
}

.react-aria-ActionButton:where([data-variant="default"][data-selected][data-focus-visible]) {
  background: var(--neutral-fill-hover);
}

.react-aria-ActionButton:where([data-variant="default"][data-selected][data-emphasized]) {
  background: var(--accent-fill);
  color: var(--fg-on-accent-fill);
}

.react-aria-ActionButton:where([data-variant="default"][data-selected][data-emphasized][data-hovered]) {
  background: var(--accent-fill-hover);
}

.react-aria-ActionButton:where([data-variant="default"][data-selected][data-emphasized][aria-expanded="true"]) {
  background: var(--accent-fill-hover);
}

.react-aria-ActionButton:where([data-variant="default"][data-selected][data-emphasized][data-pressed]) {
  background: var(--accent-fill-hover);
}

.react-aria-ActionButton:where([data-variant="default"][data-selected][data-emphasized][data-focus-visible]) {
  background: var(--accent-fill-hover);
}

.react-aria-ActionButton:where([data-variant="default"][data-disabled]) {
  background: var(--bg-disabled);
  color: var(--fg-disabled);
}

.react-aria-ActionButton:where([data-variant="default"][data-disabled][data-quiet]) {
  background: transparent;
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="black"]) {
  background: var(--static-black-100);
  color: var(--color-black);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="black"][data-hovered]) {
  background: var(--static-black-200);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="black"][aria-expanded="true"]) {
  background: var(--static-black-200);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="black"][data-pressed]) {
  background: var(--static-black-200);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="black"][data-focus-visible]) {
  background: var(--static-black-200);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="black"][data-quiet]) {
  background: transparent;
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="black"][data-quiet][data-hovered]) {
  background: var(--static-black-200);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="black"][data-quiet][aria-expanded="true"]) {
  background: var(--static-black-200);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="black"][data-quiet][data-pressed]) {
  background: var(--static-black-200);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="black"][data-quiet][data-focus-visible]) {
  background: var(--static-black-200);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="black"][data-selected]) {
  background: var(--static-black-800);
  color: var(--color-white);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="black"][data-selected][data-hovered]) {
  background: var(--static-black-900);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="black"][data-selected][aria-expanded="true"]) {
  background: var(--static-black-900);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="black"][data-selected][data-pressed]) {
  background: var(--static-black-900);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="black"][data-selected][data-focus-visible]) {
  background: var(--static-black-900);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="black"][data-disabled]) {
  background: var(--static-black-100);
  color: var(--static-black-400);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="black"][data-disabled][data-quiet]) {
  background: transparent;
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="white"]) {
  background: var(--static-white-100);
  color: var(--color-white);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="white"][data-hovered]) {
  background: var(--static-white-200);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="white"][aria-expanded="true"]) {
  background: var(--static-white-200);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="white"][data-pressed]) {
  background: var(--static-white-200);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="white"][data-focus-visible]) {
  background: var(--static-white-200);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="white"][data-quiet]) {
  background: transparent;
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="white"][data-quiet][data-hovered]) {
  background: var(--static-white-200);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="white"][data-quiet][aria-expanded="true"]) {
  background: var(--static-white-200);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="white"][data-quiet][data-pressed]) {
  background: var(--static-white-200);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="white"][data-quiet][data-focus-visible]) {
  background: var(--static-white-200);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="white"][data-selected]) {
  background: var(--static-white-800);
  color: var(--color-black);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="white"][data-selected][data-hovered]) {
  background: var(--static-white-900);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="white"][data-selected][aria-expanded="true"]) {
  background: var(--static-white-900);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="white"][data-selected][data-pressed]) {
  background: var(--static-white-900);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="white"][data-selected][data-focus-visible]) {
  background: var(--static-white-900);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="white"][data-disabled]) {
  background: var(--static-white-100);
  color: var(--static-white-400);
}

.react-aria-ActionButton:where([data-variant="default"][data-static-color="white"][data-disabled][data-quiet]) {
  background: transparent;
}

@media (forced-colors: active) {
.react-aria-ActionButton:where([data-variant="default"]) {
  background: ButtonFace;
  color: ButtonText;
}
}

@media (forced-colors: active) {
.react-aria-ActionButton:where([data-variant="default"][data-selected]) {
  background: Highlight;
  color: HighlightText;
}
}

@media (forced-colors: active) {
.react-aria-ActionButton:where([data-variant="default"][data-selected][data-disabled]) {
  background: ButtonFace;
}
}

@media (forced-colors: active) {
.react-aria-ActionButton:where([data-variant="default"][data-disabled]) {
  color: GrayText;
}
}

.react-aria-ActionButton[data-icon-only] {
  padding: 0;
  aspect-ratio: 1;
}

.react-aria-ActionButton[data-size="XS"] {
  padding: calc((var(--catalog-token-size-height-XS) - var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height) - 2 * 0px) / 2) var(--catalog-token-action-button-padding-x-XS, calc(var(--catalog-token-size-height-XS) * 3 / 8));
  font-size: var(--catalog-token-text-2xs);
  border-radius: var(--catalog-token-radius-control-xs);
  line-height: var(--catalog-token-text-2xs--line-height);
  font-weight: 500;
  border-width: 0px;
  min-width: var(--catalog-token-size-height-XS);
  min-height: var(--catalog-token-size-height-XS);
  gap: var(--catalog-token-action-button-gap-XS, calc(var(--catalog-token-text-2xs) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
  --icon-size: var(--catalog-token-action-button-icon-size-XS, calc(var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height)));
}

.react-aria-ActionButton[data-size="S"] {
  padding: calc((var(--catalog-token-size-height-S) - var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height) - 2 * 0px) / 2) var(--catalog-token-action-button-padding-x-S, calc(var(--catalog-token-size-height-S) * 3 / 8));
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-control-s);
  line-height: var(--catalog-token-text-xs--line-height);
  font-weight: 500;
  border-width: 0px;
  min-width: var(--catalog-token-size-height-S);
  min-height: var(--catalog-token-size-height-S);
  gap: var(--catalog-token-action-button-gap-S, calc(var(--catalog-token-text-xs) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
  --icon-size: var(--catalog-token-action-button-icon-size-S, calc(var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height)));
}

.react-aria-ActionButton[data-size="M"] {
  padding: calc((var(--catalog-token-size-height-M) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height) - 2 * 0px) / 2) var(--catalog-token-action-button-padding-x-M, calc(var(--catalog-token-size-height-M) * 3 / 8));
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-control-m);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 500;
  border-width: 0px;
  min-width: var(--catalog-token-size-height-M);
  min-height: var(--catalog-token-size-height-M);
  gap: var(--catalog-token-action-button-gap-M, calc(var(--catalog-token-text-sm) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
  --icon-size: var(--catalog-token-action-button-icon-size-M, calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)));
}

.react-aria-ActionButton[data-size="L"] {
  padding: calc((var(--catalog-token-size-height-L) - var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height) - 2 * 0px) / 2) var(--catalog-token-action-button-padding-x-L, calc(var(--catalog-token-size-height-L) * 3 / 8));
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-control-l);
  line-height: var(--catalog-token-text-base--line-height);
  font-weight: 500;
  border-width: 0px;
  min-width: var(--catalog-token-size-height-L);
  min-height: var(--catalog-token-size-height-L);
  gap: var(--catalog-token-action-button-gap-L, calc(var(--catalog-token-text-base) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
  --icon-size: var(--catalog-token-action-button-icon-size-L, calc(var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height)));
}

.react-aria-ActionButton[data-size="XL"] {
  padding: calc((var(--catalog-token-size-height-XL) - var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height) - 2 * 0px) / 2) var(--catalog-token-action-button-padding-x-XL, calc(var(--catalog-token-size-height-XL) * 3 / 8));
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-control-xl);
  line-height: var(--catalog-token-text-lg--line-height);
  font-weight: 500;
  border-width: 0px;
  min-width: var(--catalog-token-size-height-XL);
  min-height: var(--catalog-token-size-height-XL);
  gap: var(--catalog-token-action-button-gap-XL, calc(var(--catalog-token-text-lg) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
  --icon-size: var(--catalog-token-action-button-icon-size-XL, calc(var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height)));
}

.react-aria-ActionButton.react-aria-ActionButton:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-ActionButton.react-aria-ActionButton:where([data-focus-visible][data-static-color="black"]) {
  outline: var(--focus-ring-width) solid var(--color-black);
}

.react-aria-ActionButton.react-aria-ActionButton:where([data-focus-visible][data-static-color="white"]) {
  outline: var(--focus-ring-width) solid var(--color-white);
}

.react-aria-ActionButton.react-aria-ActionButton {
  will-change: transform;
}

.react-aria-ActionButton.react-aria-ActionButton:where([data-pressed]) {
  transform: perspective(max(var(--catalog-press-height, 0px), calc(var(--catalog-press-width, 0px) / 3), 24px)) translate3d(0, 0, -2px);
}

.react-aria-ActionButton.react-aria-ActionButton:where([data-disabled]) {
  cursor: default;
}

@media (forced-colors: active) {
.react-aria-ActionButton.react-aria-ActionButton:where([data-variant="default"]) {
  forced-color-adjust: none;
}
}

@media (forced-colors: active) {
.react-aria-ActionButton.react-aria-ActionButton {
  outline-color: Highlight;
}
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-ActionButton {
    forced-color-adjust: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .react-aria-ActionButton {
    transition-duration: 0s !important;
  }
}

  .react-aria-ActionButton .react-aria-Text {
    min-width: 0px;
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
  }


  .react-aria-ActionButton[data-size="XS"] .react-aria-Badge {
    height: calc(var(--catalog-token-size-unit) * 12 / 1);
    min-height: calc(var(--catalog-token-size-unit) * 12 / 1);
    min-width: calc(var(--catalog-token-size-unit) * 12 / 1);
    padding: 0px;
    border-width: 0px;
    border-radius: calc(var(--catalog-token-size-unit) * 12 / 2);
    font-size: var(--catalog-token-text-2xs);
    line-height: calc(var(--catalog-token-size-unit) * 12 / 1);
    font-weight: 400;
  }

  .react-aria-ActionButton[data-size="XS"] .react-aria-Badge[data-notification="double"] {
    padding: 0px calc(var(--catalog-token-size-unit) * 36 / 8);
  }

  .react-aria-ActionButton[data-size="S"] .react-aria-Badge {
    height: calc(var(--catalog-token-size-unit) * 12 / 1);
    min-height: calc(var(--catalog-token-size-unit) * 12 / 1);
    min-width: calc(var(--catalog-token-size-unit) * 12 / 1);
    padding: 0px;
    border-width: 0px;
    border-radius: calc(var(--catalog-token-size-unit) * 12 / 2);
    font-size: var(--catalog-token-text-2xs);
    line-height: calc(var(--catalog-token-size-unit) * 12 / 1);
    font-weight: 400;
  }

  .react-aria-ActionButton[data-size="S"] .react-aria-Badge[data-notification="double"] {
    padding: 0px calc(var(--catalog-token-size-unit) * 36 / 8);
  }

  .react-aria-ActionButton[data-size="M"] .react-aria-Badge {
    height: calc(calc(var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height)) * 1 / 1);
    min-height: calc(calc(var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height)) * 1 / 1);
    min-width: calc(calc(var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height)) * 1 / 1);
    padding: 0px;
    border-width: 0px;
    border-radius: calc(calc(var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height)) * 1 / 2);
    font-size: var(--catalog-token-text-2xs);
    line-height: calc(calc(var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height)) * 1 / 1);
    font-weight: 400;
  }

  .react-aria-ActionButton[data-size="M"] .react-aria-Badge[data-notification="double"] {
    padding: 0px calc(calc(var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height)) * 3 / 8);
  }

  .react-aria-ActionButton[data-size="L"] .react-aria-Badge {
    height: calc(var(--catalog-token-size-unit) * 16 / 1);
    min-height: calc(var(--catalog-token-size-unit) * 16 / 1);
    min-width: calc(var(--catalog-token-size-unit) * 16 / 1);
    padding: 0px;
    border-width: 0px;
    border-radius: calc(var(--catalog-token-size-unit) * 16 / 2);
    font-size: var(--catalog-token-text-xs);
    line-height: calc(var(--catalog-token-size-unit) * 16 / 1);
    font-weight: 400;
  }

  .react-aria-ActionButton[data-size="L"] .react-aria-Badge[data-notification="double"] {
    padding: 0px calc(var(--catalog-token-size-unit) * 48 / 8);
  }

  .react-aria-ActionButton[data-size="XL"] .react-aria-Badge {
    height: calc(var(--catalog-token-size-unit) * 18 / 1);
    min-height: calc(var(--catalog-token-size-unit) * 18 / 1);
    min-width: calc(var(--catalog-token-size-unit) * 18 / 1);
    padding: 0px;
    border-width: 0px;
    border-radius: calc(var(--catalog-token-size-unit) * 18 / 2);
    font-size: var(--catalog-token-text-sm);
    line-height: calc(var(--catalog-token-size-unit) * 18 / 1);
    font-weight: 400;
  }

  .react-aria-ActionButton[data-size="XL"] .react-aria-Badge[data-notification="double"] {
    padding: 0px calc(var(--catalog-token-size-unit) * 54 / 8);
  }


  .react-aria-ActionButton[data-in-group] {
    flex-shrink: 0;
  }

  .react-aria-ActionButton[data-justified] {
    flex-grow: 1;
    flex-basis: 0;
  }

  .react-aria-ActionButton[data-in-group][data-orientation="vertical"] {
    width: 100%;
    aspect-ratio: auto;
  }

  .react-aria-ActionButton[data-density="compact"] {
    border-radius: 0;
  }

  .react-aria-ActionButton[data-density="compact"]:first-child {
    border-start-start-radius: var(--action-corner);
  }

  .react-aria-ActionButton[data-density="compact"]:last-child {
    border-end-end-radius: var(--action-corner);
  }

  .react-aria-ActionButton[data-density="compact"][data-orientation="horizontal"]:first-child {
    border-end-start-radius: var(--action-corner);
  }

  .react-aria-ActionButton[data-density="compact"][data-orientation="vertical"]:last-child {
    border-end-start-radius: var(--action-corner);
  }

  .react-aria-ActionButton[data-density="compact"][data-orientation="horizontal"]:last-child {
    border-start-end-radius: var(--action-corner);
  }

  .react-aria-ActionButton[data-density="compact"][data-orientation="vertical"]:first-child {
    border-start-end-radius: var(--action-corner);
  }

  .react-aria-ActionButton[data-size="XS"] {
    --action-corner: var(--catalog-token-radius-control-xs);
  }

  .react-aria-ActionButton[data-size="S"] {
    --action-corner: var(--catalog-token-radius-control-s);
  }

  .react-aria-ActionButton[data-size="M"] {
    --action-corner: var(--catalog-token-radius-control-m);
  }

  .react-aria-ActionButton[data-size="L"] {
    --action-corner: var(--catalog-token-radius-control-l);
  }

  .react-aria-ActionButton[data-size="XL"] {
    --action-corner: var(--catalog-token-radius-control-xl);
  }


} /* @layer components */`;export{e as default};