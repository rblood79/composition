var e=`/* ============================================================
 * AUTO-GENERATED from catalog DropZone — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: simple
 * ============================================================ */

@layer components {

.react-aria-DropZone {
  /* Base styles — archetype: simple */
    display: inline-flex;
    align-items: center;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: inline-flex;
  align-items: center;

  /* Default variant */
  background: var(--container-bg, var(--page-background, var(--bg)));
  color: var(--fg-muted);
  border: var(--border-width-thick) dashed var(--border);

  /* Default size */
  height: auto;
  padding: 24px 24px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-lg);
  border-width: var(--border-width-thick);
  gap: 12px;
}

.react-aria-DropZone:where([data-variant="default"]) {
  background: var(--container-bg, var(--page-background, var(--bg)));
  color: var(--fg-muted);
  border-color: var(--border);
}

.react-aria-DropZone:where([data-variant="default"][data-hovered]) {
  background: var(--bg-inset);
  color: var(--accent-content);
  border-color: var(--accent-content);
}

.react-aria-DropZone[data-size="S"] {
  height: auto;
  padding: 24px 24px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-md);
  border-width: var(--border-width-thick);
  gap: 12px;
}

.react-aria-DropZone[data-size="M"] {
  height: auto;
  padding: 24px 24px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-lg);
  border-width: var(--border-width-thick);
  gap: 12px;
}

.react-aria-DropZone[data-size="L"] {
  height: auto;
  padding: 24px 24px;
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-xl);
  border-width: var(--border-width-thick);
  gap: 12px;
}

.react-aria-DropZone.react-aria-DropZone:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-DropZone.react-aria-DropZone:where([data-disabled]) {
  opacity: 0.38;
  cursor: not-allowed;
  pointer-events: none;
}

.react-aria-DropZone.react-aria-DropZone:where([data-drop-target]) {
  background: var(--bg-inset);
  color: var(--accent-content);
  border-style: solid;
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-DropZone {
    forced-color-adjust: auto;
  }
}


  .react-aria-DropZone {
    position: relative;
  }

  .react-aria-DropZone .dropzone-replace {
    display: none;
  }

  .react-aria-DropZone[data-drop-target] .react-aria-Illustration {
    color: var(--accent-content);
  }

  .react-aria-DropZone[data-drop-target] .dropzone-replace {
    display: flex;
    position: absolute;
    inset: 0;
    align-items: center;
    justify-content: center;
    background: var(--bg-overlay);
    color: var(--accent-content);
    font-weight: 700;
    border-radius: inherit;
  }


} /* @layer components */`;export{e as default};