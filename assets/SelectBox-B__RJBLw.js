var e=`/* ============================================================
 * AUTO-GENERATED from catalog SelectBox — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-SelectBox {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  position: relative;
  border-style: solid;

  /* Default variant */
  background: var(--bg-inset);
  color: var(--fg);
  border: var(--border-width-thick) solid transparent;

  /* Default size */
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-lg);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 400;
  border-width: var(--border-width-thick);
  gap: 8px;
}

.react-aria-SelectBox:where([data-variant="default"]) {
  background: var(--bg-inset);
}

.react-aria-SelectBox:where([data-variant="default"][data-disabled]) {
  background: var(--bg-disabled);
}

.react-aria-SelectBox:where([data-variant="default"]) {
  color: var(--fg);
}

.react-aria-SelectBox:where([data-variant="default"][data-disabled]) {
  color: var(--bg-disabled);
}

.react-aria-SelectBox:where([data-variant="default"]) {
  border-color: transparent;
}

.react-aria-SelectBox:where([data-variant="default"][data-selected]) {
  border-color: var(--fg);
}

.react-aria-SelectBox:where([data-variant="default"][data-disabled]) {
  border-color: transparent;
}

.react-aria-SelectBox.react-aria-SelectBox {
  box-shadow: var(--shadow-sm);
}

.react-aria-SelectBox.react-aria-SelectBox:where([data-hovered]) {
  box-shadow: var(--shadow-md);
}

.react-aria-SelectBox.react-aria-SelectBox:where([data-selected]) {
  box-shadow: var(--shadow-md);
}

.react-aria-SelectBox.react-aria-SelectBox:where([data-disabled]) {
  box-shadow: none;
}

.react-aria-SelectBox.react-aria-SelectBox:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-SelectBox[data-orientation="vertical"] {
  width: calc(var(--catalog-token-size-unit) * 170 / 1);
  height: calc(var(--catalog-token-size-unit) * 170 / 1);
  min-width: calc(var(--catalog-token-size-unit) * 144 / 1);
  min-height: calc(var(--catalog-token-size-unit) * 144 / 1);
  max-width: min(100%, calc(var(--catalog-token-size-unit) * 170 / 1));
  max-height: calc(var(--catalog-token-size-unit) * 170 / 1);
  padding: 24px;
  flex-direction: column;
  justify-content: center;
}

.react-aria-SelectBox[data-orientation="vertical"] > [slot="label"] {
  text-align: center;
}

.react-aria-SelectBox[data-orientation="horizontal"] {
  width: calc(var(--catalog-token-size-unit) * 368 / 1);
  height: auto;
  min-width: calc(var(--catalog-token-size-unit) * 188 / 1);
  min-height: calc(var(--catalog-token-size-unit) * 80 / 1);
  max-width: min(100%, calc(var(--catalog-token-size-unit) * 480 / 1));
  max-height: calc(var(--catalog-token-size-unit) * 240 / 1);
  padding-top: 16px;
  padding-bottom: 16px;
  padding-left: 32px;
  padding-right: 24px;
  display: grid;
  grid-template-columns: min-content 10px minmax(0, 1fr);
  grid-template-rows: min-content 2px min-content;
  grid-auto-rows: 1fr;
  gap: 0px;
  justify-content: flex-start;
}

.react-aria-SelectBox[data-orientation="horizontal"] > [slot="illustration"] {
  grid-column: 1;
  grid-row: 1 / 3;
  align-self: center;
  justify-self: center;
}

.react-aria-SelectBox[data-orientation="horizontal"] > [slot="label"] {
  grid-column: 3;
  grid-row: 1;
  align-self: center;
  justify-self: start;
  text-align: start;
  font-weight: 700;
}

.react-aria-SelectBox[data-orientation="horizontal"] > [slot="description"] {
  grid-column: 3;
  grid-row: 2;
  align-self: center;
  text-align: start;
}

.react-aria-SelectBox[data-orientation="horizontal"]:has([slot="label"]):not(:has([slot="description"])) > [slot="illustration"] {
  grid-row: 1 / 2;
}

.react-aria-SelectBox[data-orientation="horizontal"]:not(:has([slot="illustration"])) {
  grid-template-rows: min-content;
}


@media (forced-colors: active) {
  .react-aria-SelectBox {
    forced-color-adjust: auto;
  }
}


  .react-aria-SelectBox > .react-aria-Text.react-aria-Text {
    font-size: inherit;
    line-height: inherit;
  }

  .react-aria-SelectBox[data-orientation="vertical"] [slot="description"] {
    display: none;
  }

  .react-aria-SelectBox[data-disabled] [slot="selection"] {
    display: none;
  }


} /* @layer components */`;export{e as default};