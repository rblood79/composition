var e=`/* ============================================================
 * AUTO-GENERATED from catalog Input — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: input-base
 * ============================================================ */

@layer components {

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox) {
  /* Base styles — archetype: input-base */
    display: flex;
    align-items: center;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: 100%;
  display: block;

  /* Default variant */
  background: var(--bg);
  color: var(--neutral-content);
  border: var(--border-width-thick) solid var(--neutral-outline);

  /* Default size */
  height: auto;
  padding: calc((var(--catalog-token-size-height-M) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height) - 2 * var(--border-width-thick)) / 2) var(--catalog-token-input-padding-x-M, calc(var(--catalog-token-size-height-M) * 3 / 8));
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-control-m);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 400;
  border-width: var(--border-width-thick);
  min-height: var(--catalog-token-size-height-M);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="default"]) {
  background: var(--bg);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="accent"]) {
  background: var(--bg);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="negative"]) {
  background: var(--bg);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="default"]) {
  color: var(--neutral-content);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="default"][data-hovered]) {
  color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="default"][data-pressed]) {
  color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="default"][data-focus-visible]) {
  color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="default"][data-disabled]) {
  color: var(--fg-disabled);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="accent"]) {
  color: var(--neutral-content);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="accent"][data-hovered]) {
  color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="accent"][data-pressed]) {
  color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="accent"][data-focus-visible]) {
  color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="accent"][data-disabled]) {
  color: var(--fg-disabled);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="negative"]) {
  color: var(--neutral-content);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="negative"][data-hovered]) {
  color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="negative"][data-pressed]) {
  color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="negative"][data-focus-visible]) {
  color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="negative"][data-disabled]) {
  color: var(--fg-disabled);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="default"]) {
  border-color: var(--neutral-outline);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="default"][data-hovered]) {
  border-color: var(--neutral-outline-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="default"][data-pressed]) {
  border-color: var(--neutral-outline-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="default"][data-invalid]) {
  border-color: var(--selection-negative);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="default"][data-invalid][data-hovered]) {
  border-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="default"][data-invalid][data-pressed]) {
  border-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="default"]:is([data-focused],[data-focus-within])) {
  border-color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="default"]:is([data-focused],[data-focus-within])[data-invalid]) {
  border-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="default"][data-focus-within]) {
  border-color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="default"][data-focus-within][data-invalid]) {
  border-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="default"][data-disabled]) {
  border-color: var(--fg-disabled);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="accent"]) {
  border-color: var(--accent-content);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="accent"][data-hovered]) {
  border-color: var(--neutral-outline-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="accent"][data-pressed]) {
  border-color: var(--neutral-outline-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="accent"][data-invalid]) {
  border-color: var(--selection-negative);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="accent"][data-invalid][data-hovered]) {
  border-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="accent"][data-invalid][data-pressed]) {
  border-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="accent"]:is([data-focused],[data-focus-within])) {
  border-color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="accent"]:is([data-focused],[data-focus-within])[data-invalid]) {
  border-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="accent"][data-focus-within]) {
  border-color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="accent"][data-focus-within][data-invalid]) {
  border-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="accent"][data-disabled]) {
  border-color: var(--fg-disabled);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="negative"]) {
  border-color: var(--selection-negative);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="negative"][data-hovered]) {
  border-color: var(--neutral-outline-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="negative"][data-pressed]) {
  border-color: var(--neutral-outline-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="negative"][data-invalid]) {
  border-color: var(--selection-negative);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="negative"][data-invalid][data-hovered]) {
  border-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="negative"][data-invalid][data-pressed]) {
  border-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="negative"]:is([data-focused],[data-focus-within])) {
  border-color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="negative"]:is([data-focused],[data-focus-within])[data-invalid]) {
  border-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="negative"][data-focus-within]) {
  border-color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="negative"][data-focus-within][data-invalid]) {
  border-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-variant="negative"][data-disabled]) {
  border-color: var(--fg-disabled);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox)[data-size="XS"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-XS) - var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height) - 2 * var(--border-width-thick)) / 2) var(--catalog-token-input-padding-x-XS, calc(var(--catalog-token-size-height-XS) * 3 / 8));
  font-size: var(--catalog-token-text-2xs);
  border-radius: var(--catalog-token-radius-xs);
  line-height: var(--catalog-token-text-2xs--line-height);
  font-weight: 400;
  border-width: var(--border-width-thick);
  min-height: var(--catalog-token-size-height-XS);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox)[data-size="S"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-S) - var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height) - 2 * var(--border-width-thick)) / 2) var(--catalog-token-input-padding-x-S, calc(var(--catalog-token-size-height-S) * 3 / 8));
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-control-s);
  line-height: var(--catalog-token-text-xs--line-height);
  font-weight: 400;
  border-width: var(--border-width-thick);
  min-height: var(--catalog-token-size-height-S);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox)[data-size="M"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-M) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height) - 2 * var(--border-width-thick)) / 2) var(--catalog-token-input-padding-x-M, calc(var(--catalog-token-size-height-M) * 3 / 8));
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-control-m);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 400;
  border-width: var(--border-width-thick);
  min-height: var(--catalog-token-size-height-M);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox)[data-size="L"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-L) - var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height) - 2 * var(--border-width-thick)) / 2) var(--catalog-token-input-padding-x-L, calc(var(--catalog-token-size-height-L) * 3 / 8));
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-control-l);
  line-height: var(--catalog-token-text-base--line-height);
  font-weight: 400;
  border-width: var(--border-width-thick);
  min-height: var(--catalog-token-size-height-L);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox)[data-size="XL"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-XL) - var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height) - 2 * var(--border-width-thick)) / 2) var(--catalog-token-input-padding-x-XL, calc(var(--catalog-token-size-height-XL) * 3 / 8));
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-control-xl);
  line-height: var(--catalog-token-text-lg--line-height);
  font-weight: 400;
  border-width: var(--border-width-thick);
  min-height: var(--catalog-token-size-height-XL);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-focus-visible]) {
  outline-offset: var(--focus-ring-offset);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox) {
  cursor: text;
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-disabled]) {
  cursor: default;
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox) {
  color: var(--neutral-content);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-hovered]) {
  color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-pressed]) {
  color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-focus-visible]) {
  color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-disabled]) {
  color: var(--fg-disabled);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-quiet]) {
  background: transparent;
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-hovered]) {
  border-color: var(--neutral-outline-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-pressed]) {
  border-color: var(--neutral-outline-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-invalid]) {
  border-color: var(--selection-negative);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-invalid][data-hovered]) {
  border-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-invalid][data-pressed]) {
  border-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where(:is([data-focused],[data-focus-within])) {
  border-color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where(:is([data-focused],[data-focus-within])[data-invalid]) {
  border-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-focus-within]) {
  border-color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-focus-within][data-invalid]) {
  border-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-disabled]) {
  border-color: var(--fg-disabled);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-quiet]) {
  border-color: transparent;
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-quiet]) {
  box-shadow: none;
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-quiet]) {
  border-radius: 0;
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-quiet]) {
  border-bottom: 1px solid var(--neutral-outline);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-quiet]) {
  border-bottom-color: var(--neutral-outline);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-quiet][data-hovered]) {
  border-bottom-color: var(--neutral-outline-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-quiet][data-pressed]) {
  border-bottom-color: var(--neutral-outline-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-quiet][data-invalid]) {
  border-bottom-color: var(--selection-negative);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-quiet][data-invalid][data-hovered]) {
  border-bottom-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-quiet][data-invalid][data-pressed]) {
  border-bottom-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-quiet]:is([data-focused],[data-focus-within])) {
  border-bottom-color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-quiet]:is([data-focused],[data-focus-within])[data-invalid]) {
  border-bottom-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-quiet][data-focus-within]) {
  border-bottom-color: var(--neutral-content-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-quiet][data-focus-within][data-invalid]) {
  border-bottom-color: var(--selection-negative-hover);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where([data-quiet][data-disabled]) {
  border-bottom-color: var(--fg-disabled);
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where(:is(:-webkit-autofill, :-webkit-autofill:hover, :-webkit-autofill:focus)) {
  -webkit-text-fill-color: var(--fg) !important;
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where(:is(:-webkit-autofill, :-webkit-autofill:hover, :-webkit-autofill:focus)) {
  -webkit-box-shadow: 0 0 0 1000px var(--bg-inset) inset !important;
}

:is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):where(:is(:-webkit-autofill, :-webkit-autofill:hover, :-webkit-autofill:focus)) {
  caret-color: var(--fg);
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  :is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox) {
    forced-color-adjust: auto;
  }
}


  :is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox)::placeholder {
    color: var(--field-placeholder);
    opacity: 1;
  }

  :is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox)[data-authored-color]::placeholder {
    color: inherit;
  }

  :is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox) {
    margin: 0;
    font-family: inherit;
    transition: border-color 200ms ease, color 200ms ease;
  }

  :is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(input) {
    text-overflow: ellipsis;
  }

  :is(.react-aria-Input, .react-aria-TextArea, .react-aria-FieldBox):is(textarea) {
    resize: none;
    overflow: auto;
  }


} /* @layer components */`;export{e as default};