var e=`/* ============================================================
 * AUTO-GENERATED from catalog FileUpload — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: text
 * ============================================================ */

@layer components {

.react-aria-FileUpload {
  /* Base styles — archetype: text */
    display: block;
    width: 100%;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: 100%;
  display: flex;
  flex-direction: column;

  /* Default variant */
  background: transparent;
  color: var(--fg);
  border: none;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
  gap: 12px;
}

.react-aria-FileUpload:where([data-variant="default"]) {
  background: transparent;
  color: var(--fg);
}

.react-aria-FileUpload.react-aria-FileUpload:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-FileUpload {
    forced-color-adjust: auto;
  }
}


  .react-aria-FileUpload > .react-aria-FileUpload-list {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-md);
    width: 100%;
  }

  .react-aria-FileUpload .react-aria-FileUpload-item {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-sm);
    border-radius: var(--catalog-token-radius-sm);
    outline: none;
  }

  .react-aria-FileUpload .react-aria-FileUpload-item[data-focus-visible] {
    outline: var(--focus-ring-width) solid var(--focus-ring);
    outline-offset: var(--focus-ring-offset);
  }

  .react-aria-FileUpload .react-aria-FileUpload-row {
    display: flex;
    align-items: center;
    gap: var(--spacing-md);
  }

  .react-aria-FileUpload .react-aria-FileUpload-row > .react-aria-ProgressBar {
    flex: 1 1 0;
    min-width: 0px;
  }

  .react-aria-FileUpload .react-aria-FileUpload-thumb {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    object-fit: cover;
    border-radius: var(--catalog-token-radius-sm);
  }


} /* @layer components */`;export{e as default};