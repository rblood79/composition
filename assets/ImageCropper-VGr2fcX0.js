var e=`/* ============================================================
 * AUTO-GENERATED from catalog ImageCropper — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-ImageCropper {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  gap: var(--spacing-sm);
  width: 100%;
  max-width: 360px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
}


/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-ImageCropper {
    forced-color-adjust: auto;
  }
}


  .react-aria-ImageCropper > .react-aria-ImageCropper-preview {
    max-width: 100%;
    height: auto;
  }

  .react-aria-ImageCropper > .react-aria-Slider {
    width: 100%;
  }

  .react-aria-ImageCropper > .react-aria-ImageCropper-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-sm);
  }


} /* @layer components */`;export{e as default};