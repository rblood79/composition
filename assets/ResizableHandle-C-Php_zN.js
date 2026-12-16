var e=`/* ============================================================
 * AUTO-GENERATED from catalog ResizableHandle — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-ResizableHandle {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: block;
  flex-shrink: 0;
  align-self: stretch;
  flex-grow: 0;

  /* Default variant */
  background: var(--neutral-surface-hover);
  color: var(--fg);
  border: none;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-ResizableHandle:where([data-variant="line"]) {
  background: var(--neutral-surface-hover);
}

.react-aria-ResizableHandle:where([data-variant="pill"]) {
  background: var(--neutral-surface-hover);
}

.react-aria-ResizableHandle.react-aria-ResizableHandle:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-ResizableHandle {
    forced-color-adjust: auto;
  }
}


  .react-aria-ResizableHandle {
    position: relative;
    touch-action: none;
    user-select: none;
  }

  @media (forced-colors: active) {
    .react-aria-ResizableHandle {
      forced-color-adjust: none;
      background: CanvasText !important;
    }
  }

  @media (forced-colors: active) {
    .react-aria-ResizableHandle[aria-disabled="true"] {
      background: GrayText !important;
    }
  }

  .react-aria-ResizableHandle::after {
    content: "";
    position: absolute;
    z-index: 1;
  }

  .react-aria-ResizableHandle[data-orientation="horizontal"]::after {
    inset: 0 -4px;
    cursor: col-resize;
  }

  .react-aria-ResizableHandle[data-orientation="vertical"]::after {
    inset: -4px 0;
    cursor: row-resize;
  }

  .react-aria-ResizableHandle[aria-disabled="true"]::after {
    cursor: default;
  }

  .react-aria-ResizableHandle[data-nested]::after {
    z-index: 0;
  }

  .react-aria-ResizableHandle[data-variant="pill"]::before {
    content: "";
    position: absolute;
    top: 50%;
    left: 50%;
    border-radius: 999px;
    pointer-events: none;
    z-index: 2;
    background: var(--border-hover);
    transition: transform 300ms cubic-bezier(0.32, 0.72, 0, 1), background-color 300ms cubic-bezier(0.32, 0.72, 0, 1);
  }

  @media (forced-colors: active) {
    .react-aria-ResizableHandle[data-variant="pill"]::before {
      forced-color-adjust: none;
      background: CanvasText !important;
    }
  }

  .react-aria-ResizableHandle[data-orientation="horizontal"][data-variant="pill"]::before {
    width: 6px;
    height: 48px;
    transform: translate(-50%, -50%) scale(0.6666666666666666, 0.5);
  }

  .react-aria-ResizableHandle[data-orientation="vertical"][data-variant="pill"]::before {
    width: 48px;
    height: 6px;
    transform: translate(-50%, -50%) scale(0.5, 0.6666666666666666);
  }

  .react-aria-ResizableHandle[data-orientation="horizontal"][data-variant="pill"]:not([aria-disabled="true"]):hover::before {
    transform: translate(-50%, -50%) scale(0.6666666666666666, 0.8333333333333334);
    background: var(--border-hover);
  }

  .react-aria-ResizableHandle[data-orientation="vertical"][data-variant="pill"]:not([aria-disabled="true"]):hover::before {
    transform: translate(-50%, -50%) scale(0.8333333333333334, 0.6666666666666666);
    background: var(--border-hover);
  }

  .react-aria-ResizableHandle[data-orientation="horizontal"][data-variant="pill"][data-pressed]:not([aria-disabled="true"])::before {
    transform: translate(-50%, -50%) scale(1, 1);
    background: var(--accent);
  }

  .react-aria-ResizableHandle[data-orientation="vertical"][data-variant="pill"][data-pressed]:not([aria-disabled="true"])::before {
    transform: translate(-50%, -50%) scale(1, 1);
    background: var(--accent);
  }

  .react-aria-ResizableHandle[data-reduced-motion]::before {
    transition: none;
  }

  .react-aria-ResizableHandle > .resizable-grip {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    border-radius: var(--catalog-token-radius-sm);
    box-sizing: border-box;
    border: 2px solid var(--border-hover);
    pointer-events: none;
    z-index: 2;
  }

  .react-aria-ResizableHandle[data-orientation="horizontal"] > .resizable-grip {
    width: 4px;
    height: 24px;
  }

  .react-aria-ResizableHandle[data-orientation="vertical"] > .resizable-grip {
    width: 24px;
    height: 4px;
  }

  @media (forced-colors: active) {
    .react-aria-ResizableHandle[data-variant="pill"][data-pressed]:not([aria-disabled="true"])::before {
      background: Highlight !important;
    }
  }


} /* @layer components */`;export{e as default};