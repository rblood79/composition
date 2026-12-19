var e=`/* ============================================================
 * AUTO-GENERATED from catalog MenuItem — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: simple
 * ============================================================ */

@layer components {

.react-aria-MenuItem {
  /* Base styles — archetype: simple */
    display: inline-flex;
    align-items: center;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  display: grid;
  align-items: center;
  grid-template-columns: auto auto minmax(0, 1fr) auto auto;
  column-gap: 0px;
  row-gap: 1px;

  /* Default variant */
  background: transparent;
  color: var(--fg);
  border: none;

  /* Default size */
  height: auto;
  padding: calc((var(--catalog-token-size-height-M) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height) - 2 * var(--border-width-none)) / 2) var(--catalog-token-menu-item-padding-x-M, calc(var(--catalog-token-size-height-M) * 3 / 8));
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-md);
  line-height: var(--catalog-token-text-sm--line-height);
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-M);
}

.react-aria-MenuItem:where([data-variant="default"]) {
  background: transparent;
}

.react-aria-MenuItem:where([data-variant="default"]:is([data-focused],[data-focus-within])) {
  background: var(--collection-item-focus);
}

.react-aria-MenuItem:where([data-variant="default"][data-disabled]) {
  background: transparent;
}

.react-aria-MenuItem[data-size="S"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-S) - var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height) - 2 * var(--border-width-none)) / 2) var(--catalog-token-menu-item-padding-x-S, calc(var(--catalog-token-size-height-S) * 3 / 8));
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-sm);
  line-height: var(--catalog-token-text-xs--line-height);
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-S);
}

.react-aria-MenuItem[data-size="M"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-M) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height) - 2 * var(--border-width-none)) / 2) var(--catalog-token-menu-item-padding-x-M, calc(var(--catalog-token-size-height-M) * 3 / 8));
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-md);
  line-height: var(--catalog-token-text-sm--line-height);
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-M);
}

.react-aria-MenuItem[data-size="L"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-L) - var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height) - 2 * var(--border-width-none)) / 2) var(--catalog-token-menu-item-padding-x-L, calc(var(--catalog-token-size-height-L) * 3 / 8));
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-lg);
  line-height: var(--catalog-token-text-base--line-height);
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-L);
}

.react-aria-MenuItem[data-size="XL"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-XL) - var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height) - 2 * var(--border-width-none)) / 2) var(--catalog-token-menu-item-padding-x-XL, calc(var(--catalog-token-size-height-XL) * 3 / 8));
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-xl);
  line-height: var(--catalog-token-text-lg--line-height);
  border-width: var(--border-width-none);
  min-height: var(--catalog-token-size-height-XL);
}

.react-aria-MenuItem.react-aria-MenuItem {
  background: transparent;
  outline: none;
  will-change: transform;
  transition: transform 150ms cubic-bezier(0.45, 0, 0.4, 1);
}

.react-aria-MenuItem.react-aria-MenuItem:where(:is([data-focused],[data-focus-within])) {
  background: var(--collection-item-focus);
}

.react-aria-MenuItem.react-aria-MenuItem:where([data-disabled]) {
  background: transparent;
  opacity: 0.38;
  cursor: not-allowed;
  pointer-events: none;
}

.react-aria-MenuItem.react-aria-MenuItem:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-MenuItem.react-aria-MenuItem:where([data-pressed]) {
  transform: perspective(max(var(--catalog-press-height, 0px), calc(var(--catalog-press-width, 0px) / 3), 24px)) translate3d(0, 0, -2px);
}

.react-aria-MenuItem.react-aria-MenuItem:where([href]) {
  text-decoration: none;
  color: inherit;
}

.react-aria-MenuItem.react-aria-MenuItem[data-selection-mode="single"]::before {
  content: "";
  flex: none;
  width: 1em;
  text-align: center;
  color: var(--accent-content, var(--accent));
}

.react-aria-MenuItem.react-aria-MenuItem[data-selection-mode="multiple"]::before {
  content: "";
  flex: none;
  width: 1em;
  text-align: center;
  color: var(--accent-content, var(--accent));
}

.react-aria-MenuItem.react-aria-MenuItem[data-selection-mode="multiple"]:where([data-selected])::before {
  content: "✓" / "";
}

.react-aria-MenuItem.react-aria-MenuItem[data-selection-mode="single"]:where([data-selected])::before {
  content: "●" / "";
}

.react-aria-MenuItem.react-aria-MenuItem[data-selection-mark][data-selection-mode]::before {
  display: none;
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-MenuItem {
    forced-color-adjust: auto;
  }
}


  .react-aria-MenuItem .react-aria-Icon[slot="selection"] {
    grid-column: 1;
    grid-row: 1;
  }

  .react-aria-MenuItem .react-aria-Checkbox[slot="selection"] {
    grid-column: 1;
    grid-row: 1;
  }

  .react-aria-MenuItem .react-aria-Icon[slot="icon"] {
    grid-column: 2;
    grid-row: 1;
  }

  .react-aria-MenuItem .react-aria-Text[slot="label"] {
    grid-column: 3;
    grid-row: 1;
  }

  .react-aria-MenuItem .react-aria-Text[slot="description"] {
    grid-column: 3;
    grid-row: 2;
  }

  .react-aria-MenuItem .react-aria-Keyboard {
    grid-column: 4;
    grid-row: 1;
    margin-left: var(--spacing-sm);
  }

  .react-aria-MenuItem .react-aria-Icon[slot="descriptor"] {
    grid-column: 5;
    grid-row: 1;
    margin-left: var(--spacing-sm);
  }


  .react-aria-MenuItem[data-size="S"] .react-aria-Icon[slot="selection"] {
    margin-right: calc(var(--catalog-token-text-xs) * 10 / 14);
  }

  .react-aria-MenuItem[data-size="S"] .react-aria-Checkbox[slot="selection"] {
    margin-right: calc(var(--catalog-token-text-xs) * 10 / 14);
  }

  .react-aria-MenuItem[data-size="S"] .react-aria-Icon[slot="icon"] {
    margin-right: calc(var(--catalog-token-text-xs) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch)));
  }

  .react-aria-MenuItem[data-size="S"] .react-aria-Text[slot="label"] {
    font-size: var(--catalog-token-text-xs);
    line-height: var(--catalog-token-text-xs--line-height);
    font-weight: 500;
  }

  .react-aria-MenuItem[data-size="S"] .react-aria-Text[slot="description"] {
    font-size: var(--catalog-token-text-2xs);
    line-height: var(--catalog-token-text-2xs--line-height);
  }

  .react-aria-MenuItem[data-size="M"] .react-aria-Icon[slot="selection"] {
    margin-right: calc(var(--catalog-token-text-sm) * 10 / 14);
  }

  .react-aria-MenuItem[data-size="M"] .react-aria-Checkbox[slot="selection"] {
    margin-right: calc(var(--catalog-token-text-sm) * 10 / 14);
  }

  .react-aria-MenuItem[data-size="M"] .react-aria-Icon[slot="icon"] {
    margin-right: calc(var(--catalog-token-text-sm) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch)));
  }

  .react-aria-MenuItem[data-size="M"] .react-aria-Text[slot="label"] {
    font-size: var(--catalog-token-text-sm);
    line-height: var(--catalog-token-text-sm--line-height);
    font-weight: 500;
  }

  .react-aria-MenuItem[data-size="M"] .react-aria-Text[slot="description"] {
    font-size: var(--catalog-token-text-xs);
    line-height: var(--catalog-token-text-xs--line-height);
  }

  .react-aria-MenuItem[data-size="L"] .react-aria-Icon[slot="selection"] {
    margin-right: calc(var(--catalog-token-text-base) * 10 / 14);
  }

  .react-aria-MenuItem[data-size="L"] .react-aria-Checkbox[slot="selection"] {
    margin-right: calc(var(--catalog-token-text-base) * 10 / 14);
  }

  .react-aria-MenuItem[data-size="L"] .react-aria-Icon[slot="icon"] {
    margin-right: calc(var(--catalog-token-text-base) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch)));
  }

  .react-aria-MenuItem[data-size="L"] .react-aria-Text[slot="label"] {
    font-size: var(--catalog-token-text-base);
    line-height: var(--catalog-token-text-base--line-height);
    font-weight: 500;
  }

  .react-aria-MenuItem[data-size="L"] .react-aria-Text[slot="description"] {
    font-size: var(--catalog-token-text-sm);
    line-height: var(--catalog-token-text-sm--line-height);
  }

  .react-aria-MenuItem[data-size="XL"] .react-aria-Icon[slot="selection"] {
    margin-right: calc(var(--catalog-token-text-lg) * 10 / 14);
  }

  .react-aria-MenuItem[data-size="XL"] .react-aria-Checkbox[slot="selection"] {
    margin-right: calc(var(--catalog-token-text-lg) * 10 / 14);
  }

  .react-aria-MenuItem[data-size="XL"] .react-aria-Icon[slot="icon"] {
    margin-right: calc(var(--catalog-token-text-lg) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch)));
  }

  .react-aria-MenuItem[data-size="XL"] .react-aria-Text[slot="label"] {
    font-size: var(--catalog-token-text-lg);
    line-height: var(--catalog-token-text-lg--line-height);
    font-weight: 500;
  }

  .react-aria-MenuItem[data-size="XL"] .react-aria-Text[slot="description"] {
    font-size: var(--catalog-token-text-base);
    line-height: var(--catalog-token-text-base--line-height);
  }


} /* @layer components */`;export{e as default};