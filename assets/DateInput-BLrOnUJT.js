var e=`/* ============================================================
 * AUTO-GENERATED from catalog DateInput — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: input-base
 * ============================================================ */

@layer components {

.react-aria-DateInput {
  /* Base styles — archetype: input-base */
    display: flex;
    align-items: center;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: 100%;
  display: inline-flex;

  /* Default variant */
  background: var(--bg);
  color: var(--neutral-content);
  border: var(--border-width-thick) solid var(--neutral-outline);

  /* Default size */
  height: auto;
  padding: calc((var(--catalog-token-size-height-M) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height) - 2 * var(--border-width-thick)) / 2) var(--catalog-token-date-input-padding-x-M, calc(var(--catalog-token-size-height-M) * 3 / 8));
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-control-m);
  line-height: var(--catalog-token-text-sm--line-height);
  border-width: var(--border-width-thick);
  min-height: var(--catalog-token-size-height-M);
}

.react-aria-DateInput:where([data-variant="default"]) {
  background: var(--bg);
}

.react-aria-DateInput:where([data-variant="accent"]) {
  background: var(--bg);
}

.react-aria-DateInput:where([data-variant="negative"]) {
  background: var(--bg);
}

.react-aria-DateInput:where([data-variant="default"]) {
  color: var(--neutral-content);
}

.react-aria-DateInput:where([data-variant="default"][data-hovered]) {
  color: var(--neutral-content-hover);
}

.react-aria-DateInput:where([data-variant="default"][data-pressed]) {
  color: var(--neutral-content-hover);
}

.react-aria-DateInput:where([data-variant="default"][data-focus-visible]) {
  color: var(--neutral-content-hover);
}

.react-aria-DateInput:where([data-variant="default"][data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-DateInput:where([data-variant="accent"]) {
  color: var(--neutral-content);
}

.react-aria-DateInput:where([data-variant="accent"][data-hovered]) {
  color: var(--neutral-content-hover);
}

.react-aria-DateInput:where([data-variant="accent"][data-pressed]) {
  color: var(--neutral-content-hover);
}

.react-aria-DateInput:where([data-variant="accent"][data-focus-visible]) {
  color: var(--neutral-content-hover);
}

.react-aria-DateInput:where([data-variant="accent"][data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-DateInput:where([data-variant="negative"]) {
  color: var(--neutral-content);
}

.react-aria-DateInput:where([data-variant="negative"][data-hovered]) {
  color: var(--neutral-content-hover);
}

.react-aria-DateInput:where([data-variant="negative"][data-pressed]) {
  color: var(--neutral-content-hover);
}

.react-aria-DateInput:where([data-variant="negative"][data-focus-visible]) {
  color: var(--neutral-content-hover);
}

.react-aria-DateInput:where([data-variant="negative"][data-disabled]) {
  color: var(--fg-disabled);
}

.react-aria-DateInput:where([data-variant="default"]) {
  border-color: var(--neutral-outline);
}

.react-aria-DateInput:where([data-variant="default"][data-hovered]) {
  border-color: var(--neutral-outline-hover);
}

.react-aria-DateInput:where([data-variant="default"][data-pressed]) {
  border-color: var(--neutral-outline-hover);
}

.react-aria-DateInput:where([data-variant="default"][data-invalid]) {
  border-color: var(--selection-negative);
}

.react-aria-DateInput:where([data-variant="default"][data-invalid][data-hovered]) {
  border-color: var(--selection-negative-hover);
}

.react-aria-DateInput:where([data-variant="default"][data-invalid][data-pressed]) {
  border-color: var(--selection-negative-hover);
}

.react-aria-DateInput:where([data-variant="default"]:is([data-focused],[data-focus-within])) {
  border-color: var(--neutral-content-hover);
}

.react-aria-DateInput:where([data-variant="default"]:is([data-focused],[data-focus-within])[data-invalid]) {
  border-color: var(--selection-negative-hover);
}

.react-aria-DateInput:where([data-variant="default"][data-focus-within]) {
  border-color: var(--neutral-content-hover);
}

.react-aria-DateInput:where([data-variant="default"][data-focus-within][data-invalid]) {
  border-color: var(--selection-negative-hover);
}

.react-aria-DateInput:where([data-variant="default"][data-disabled]) {
  border-color: var(--fg-disabled);
}

.react-aria-DateInput:where([data-variant="accent"]) {
  border-color: var(--accent-content);
}

.react-aria-DateInput:where([data-variant="accent"][data-hovered]) {
  border-color: var(--neutral-outline-hover);
}

.react-aria-DateInput:where([data-variant="accent"][data-pressed]) {
  border-color: var(--neutral-outline-hover);
}

.react-aria-DateInput:where([data-variant="accent"][data-invalid]) {
  border-color: var(--selection-negative);
}

.react-aria-DateInput:where([data-variant="accent"][data-invalid][data-hovered]) {
  border-color: var(--selection-negative-hover);
}

.react-aria-DateInput:where([data-variant="accent"][data-invalid][data-pressed]) {
  border-color: var(--selection-negative-hover);
}

.react-aria-DateInput:where([data-variant="accent"]:is([data-focused],[data-focus-within])) {
  border-color: var(--neutral-content-hover);
}

.react-aria-DateInput:where([data-variant="accent"]:is([data-focused],[data-focus-within])[data-invalid]) {
  border-color: var(--selection-negative-hover);
}

.react-aria-DateInput:where([data-variant="accent"][data-focus-within]) {
  border-color: var(--neutral-content-hover);
}

.react-aria-DateInput:where([data-variant="accent"][data-focus-within][data-invalid]) {
  border-color: var(--selection-negative-hover);
}

.react-aria-DateInput:where([data-variant="accent"][data-disabled]) {
  border-color: var(--fg-disabled);
}

.react-aria-DateInput:where([data-variant="negative"]) {
  border-color: var(--selection-negative);
}

.react-aria-DateInput:where([data-variant="negative"][data-hovered]) {
  border-color: var(--neutral-outline-hover);
}

.react-aria-DateInput:where([data-variant="negative"][data-pressed]) {
  border-color: var(--neutral-outline-hover);
}

.react-aria-DateInput:where([data-variant="negative"][data-invalid]) {
  border-color: var(--selection-negative);
}

.react-aria-DateInput:where([data-variant="negative"][data-invalid][data-hovered]) {
  border-color: var(--selection-negative-hover);
}

.react-aria-DateInput:where([data-variant="negative"][data-invalid][data-pressed]) {
  border-color: var(--selection-negative-hover);
}

.react-aria-DateInput:where([data-variant="negative"]:is([data-focused],[data-focus-within])) {
  border-color: var(--neutral-content-hover);
}

.react-aria-DateInput:where([data-variant="negative"]:is([data-focused],[data-focus-within])[data-invalid]) {
  border-color: var(--selection-negative-hover);
}

.react-aria-DateInput:where([data-variant="negative"][data-focus-within]) {
  border-color: var(--neutral-content-hover);
}

.react-aria-DateInput:where([data-variant="negative"][data-focus-within][data-invalid]) {
  border-color: var(--selection-negative-hover);
}

.react-aria-DateInput:where([data-variant="negative"][data-disabled]) {
  border-color: var(--fg-disabled);
}

.react-aria-DateInput[data-size="XS"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-XS) - var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height) - 2 * var(--border-width-thick)) / 2) var(--catalog-token-date-input-padding-x-XS, calc(var(--catalog-token-size-height-XS) * 3 / 8));
  font-size: var(--catalog-token-text-2xs);
  border-radius: var(--catalog-token-radius-xs);
  line-height: var(--catalog-token-text-2xs--line-height);
  border-width: var(--border-width-thick);
  min-height: var(--catalog-token-size-height-XS);
}

.react-aria-DateInput[data-size="S"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-S) - var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height) - 2 * var(--border-width-thick)) / 2) var(--catalog-token-date-input-padding-x-S, calc(var(--catalog-token-size-height-S) * 3 / 8));
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-control-s);
  line-height: var(--catalog-token-text-xs--line-height);
  border-width: var(--border-width-thick);
  min-height: var(--catalog-token-size-height-S);
}

.react-aria-DateInput[data-size="M"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-M) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height) - 2 * var(--border-width-thick)) / 2) var(--catalog-token-date-input-padding-x-M, calc(var(--catalog-token-size-height-M) * 3 / 8));
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-control-m);
  line-height: var(--catalog-token-text-sm--line-height);
  border-width: var(--border-width-thick);
  min-height: var(--catalog-token-size-height-M);
}

.react-aria-DateInput[data-size="L"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-L) - var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height) - 2 * var(--border-width-thick)) / 2) var(--catalog-token-date-input-padding-x-L, calc(var(--catalog-token-size-height-L) * 3 / 8));
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-control-l);
  line-height: var(--catalog-token-text-base--line-height);
  border-width: var(--border-width-thick);
  min-height: var(--catalog-token-size-height-L);
}

.react-aria-DateInput[data-size="XL"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-XL) - var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height) - 2 * var(--border-width-thick)) / 2) var(--catalog-token-date-input-padding-x-XL, calc(var(--catalog-token-size-height-XL) * 3 / 8));
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-control-xl);
  line-height: var(--catalog-token-text-lg--line-height);
  border-width: var(--border-width-thick);
  min-height: var(--catalog-token-size-height-XL);
}

.react-aria-DateInput.react-aria-DateInput:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-DateInput.react-aria-DateInput:where([data-focus-visible]) {
  outline-offset: var(--focus-ring-offset);
}

.react-aria-DateInput.react-aria-DateInput:where([data-disabled]) {
  opacity: 1;
}

.react-aria-DateInput.react-aria-DateInput:where([data-disabled]) {
  cursor: not-allowed;
}

.react-aria-DateInput.react-aria-DateInput:where([data-disabled]) {
  pointer-events: none;
}

.react-aria-DateInput.react-aria-DateInput:where([data-quiet]) {
  background: transparent;
}

.react-aria-DateInput.react-aria-DateInput:where([data-hovered]) {
  border-color: var(--neutral-outline-hover);
}

.react-aria-DateInput.react-aria-DateInput:where([data-pressed]) {
  border-color: var(--neutral-outline-hover);
}

.react-aria-DateInput.react-aria-DateInput:where([data-invalid]) {
  border-color: var(--selection-negative);
}

.react-aria-DateInput.react-aria-DateInput:where([data-invalid][data-hovered]) {
  border-color: var(--selection-negative-hover);
}

.react-aria-DateInput.react-aria-DateInput:where([data-invalid][data-pressed]) {
  border-color: var(--selection-negative-hover);
}

.react-aria-DateInput.react-aria-DateInput:where(:is([data-focused],[data-focus-within])) {
  border-color: var(--neutral-content-hover);
}

.react-aria-DateInput.react-aria-DateInput:where(:is([data-focused],[data-focus-within])[data-invalid]) {
  border-color: var(--selection-negative-hover);
}

.react-aria-DateInput.react-aria-DateInput:where([data-focus-within]) {
  border-color: var(--neutral-content-hover);
}

.react-aria-DateInput.react-aria-DateInput:where([data-focus-within][data-invalid]) {
  border-color: var(--selection-negative-hover);
}

.react-aria-DateInput.react-aria-DateInput:where([data-disabled]) {
  border-color: var(--fg-disabled);
}

.react-aria-DateInput.react-aria-DateInput:where([data-quiet]) {
  border-color: transparent;
}

.react-aria-DateInput.react-aria-DateInput:where([data-quiet]) {
  box-shadow: none;
}

.react-aria-DateInput.react-aria-DateInput:where([data-quiet]) {
  border-radius: 0;
}

.react-aria-DateInput.react-aria-DateInput:where([data-quiet]) {
  border-bottom: 1px solid var(--neutral-outline);
}

.react-aria-DateInput.react-aria-DateInput:where([data-quiet]) {
  border-bottom-color: var(--neutral-outline);
}

.react-aria-DateInput.react-aria-DateInput:where([data-quiet][data-hovered]) {
  border-bottom-color: var(--neutral-outline-hover);
}

.react-aria-DateInput.react-aria-DateInput:where([data-quiet][data-pressed]) {
  border-bottom-color: var(--neutral-outline-hover);
}

.react-aria-DateInput.react-aria-DateInput:where([data-quiet][data-invalid]) {
  border-bottom-color: var(--selection-negative);
}

.react-aria-DateInput.react-aria-DateInput:where([data-quiet][data-invalid][data-hovered]) {
  border-bottom-color: var(--selection-negative-hover);
}

.react-aria-DateInput.react-aria-DateInput:where([data-quiet][data-invalid][data-pressed]) {
  border-bottom-color: var(--selection-negative-hover);
}

.react-aria-DateInput.react-aria-DateInput:where([data-quiet]:is([data-focused],[data-focus-within])) {
  border-bottom-color: var(--neutral-content-hover);
}

.react-aria-DateInput.react-aria-DateInput:where([data-quiet]:is([data-focused],[data-focus-within])[data-invalid]) {
  border-bottom-color: var(--selection-negative-hover);
}

.react-aria-DateInput.react-aria-DateInput:where([data-quiet][data-focus-within]) {
  border-bottom-color: var(--neutral-content-hover);
}

.react-aria-DateInput.react-aria-DateInput:where([data-quiet][data-focus-within][data-invalid]) {
  border-bottom-color: var(--selection-negative-hover);
}

.react-aria-DateInput.react-aria-DateInput:where([data-quiet][data-disabled]) {
  border-bottom-color: var(--fg-disabled);
}

/* ── Tier 2: Composite Delegation ── */

.react-aria-DateInput .react-aria-DateSegment {
  padding: 2px 2px;
  margin-block: -2px;
  border: none;
  background: transparent;
  height: auto;
  font-variant-numeric: tabular-nums;
  text-align: end;
  color: var(--fg);
  border-radius: var(--catalog-token-radius-xs);
  transition: all 150ms ease;
}

.react-aria-DateInput .react-aria-DateSegment:where([data-type="literal"]) {
  padding: 2px 0;
}

.react-aria-DateInput .react-aria-DateSegment:where([data-placeholder]) {
  color: var(--fg-muted);
  opacity: 0.6;
}

.react-aria-DateInput .react-aria-DateSegment:where(:focus) {
  color: var(--fg);
  background: var(--accent-subtle);
  outline: none;
  border-radius: var(--catalog-token-radius-xs);
  caret-color: transparent;
}

.react-aria-DateInput .react-aria-DateSegment:where([data-invalid]) {
  color: var(--negative);
}

.react-aria-DateInput .react-aria-DateSegment:where([data-invalid]:focus) {
  background: var(--negative);
  color: var(--color-white);
}

.react-aria-DateInput .react-aria-DateSegment:where([data-disabled]) {
  color: var(--fg-disabled);
  cursor: not-allowed;
}


@media (forced-colors: active) {
  .react-aria-DateInput {
    forced-color-adjust: auto;
  }
}


  .react-aria-DateInput {
    white-space: nowrap;
    forced-color-adjust: none;
    transition: border-color 200ms ease, color 200ms ease;
  }


} /* @layer components */`;export{e as default};