var e=`/**
 * Material Design 3 Tree Styles
 *
 * M3 Variants: primary, secondary, tertiary
 * Sizes: sm, md, lg
 *
 * Reference: https://m3.material.io/components
 */

@layer components {
  /* ========== Base Tree Container ========== */
  /* Public Tree styles are opt-in. Builder authoring trees use raw RAC classes and
 * must not inherit this component surface. */
  .react-aria-Tree:where([data-composition-tree]) {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2xs);
    /* No overflow (user 2026-11-13, as the catalog Tree rule): \`auto\` made a flex item's automatic
       minimum 0, so a fixed-height column flex parent squeezed the tree. Scrolling is authored. */
    padding: var(--spacing);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    /* S2 TreeView paints no background (the catalog Tree rule's tree — ADR-297 후속 ②, \`--bg-raised\`
       before: the Canvas drew the rule's base). */
    background: transparent;
    color: var(--fg);
    forced-color-adjust: none;
    outline: none;
    width: 100%;
    max-height: 100%;
    box-sizing: border-box;

    /* (Builder 자체 목록만 — 카탈로그 목록의 빈 상태는 작성자의 IllustratedMessage 가 Canvas 와 같은 배치로 그린다, RAC renderEmptyState 2026-10-23.) */

    &[data-selection-mode="multiple"] {
      --checkbox-width: 20px;
    }

    &[data-allows-dragging] {
      --drag-button-width: 23px;
    }

    &[data-drop-target] {
      outline: 2px solid var(--accent);
      outline-offset: -1px;
      background: color-mix(in srgb, var(--accent) 8%, transparent);
    }
  }

  /* ========== Base TreeItem ========== */
  :where(.react-aria-Tree[data-composition-tree]) .react-aria-TreeItem {
    display: flex;
    /* Its list's width (user 2026-10-25 「treeItem(origin) 에 width:100%」). */
    width: 100%;
    box-sizing: border-box;
    align-items: center;
    gap: var(--spacing-2xs);
    /* S2 TreeView 행 40 (\`TreeView.tsx\` — ADR-295 Phase 3c-3c, 전 32). 터치 × 1.25 는 catalog 행의 inline 기기 식
       (\`manualBoxRules\` TreeItem \`scaledLengthRef(40)\` — 수동 시트는 \`--catalog-token-*\` 를 읽지 않는다, ADR-295 후속). */
    min-height: 40px;
    padding: var(--spacing-xs) var(--spacing-sm);
    --padding: var(--spacing);
    border-radius: var(--radius-sm);
    outline: none;
    cursor: pointer;
    color: var(--fg);
    font-size: var(--text-base);
    position: relative;
    transform: translateZ(0);
    transition:
      background 200ms,
      color 200ms;

    /* Chevron button */
    .react-aria-Button[slot="chevron"] {
      all: unset;
      display: flex;
      visibility: hidden;
      align-items: center;
      justify-content: center;
      /* The level indent before the glyph — S2 TreeView's \`level-padding\` column,
         \`(level − 1) × --indent\` (16px): the box grows by it and the S2 \`expandButton\` 40px area
         stays (border-box — the Canvas's \`catalogTreeChevronLayout\` box). Desktop numbers: the
         catalog DOM writes the device formula inline (touch × 1.25, \`treeChevronSheetBox\`). */
      width: calc(40px + (var(--tree-item-level) - 1) * 16px);
      height: 100%;
      padding-left: calc((var(--tree-item-level) - 1) * 16px);
      /* Keeps its width beside the full-width label (4e-11). */
      flex-shrink: 0;
      cursor: pointer;

      /* ADR-256 Phase 5h — the glyph is an Icon node (\`div.react-aria-Icon > svg\`): its box is
         the svg's, as the Canvas sizes the Icon. */
      .react-aria-Icon {
        height: auto;
      }
      svg {
        rotate: 0deg;
        transition: rotate 200ms;
        width: 16px;
        height: 16px;
        fill: none;
        stroke: currentColor;
        stroke-width: 2px;
      }
    }

    &[data-has-child-items] .react-aria-Button[slot="chevron"] {
      visibility: visible;
    }

    /* The expanded item turns its chevron glyph only — the Canvas draws the turned glyph
       (\`chevron-right\` → \`chevron-down\`), so a replaced Icon keeps its glyph on both
       (ADR-256 Phase 8 판독 범위 밖 수리, as the Disclosure trigger's). */
    &[data-expanded]
      .react-aria-Button[slot="chevron"]
      .react-aria-Icon[data-icon="chevron-right"]
      svg {
      rotate: 90deg;
    }

    /* Focus state — ADR-297 Phase 3g: a catalog item's states are the Tree rule's tree (generated
       \`Tree.css\` — state blocks only); the scoped blocks are Builder widgets'. */

    /* Hover state */

    /* Pressed state */

    /* Selected state */

    /* Disabled state */

    /* Info button */
    .react-aria-Button:not([slot]) {
      margin-left: auto;
      background: transparent;
      border: none;
      padding: var(--spacing-xs);
      border-radius: var(--radius-xs);
      transition: background 200ms;
      cursor: pointer;

      &[data-hovered] {
        background: color-mix(in srgb, var(--fg) 8%, transparent);
      }

      &[data-pressed] {
        background: color-mix(in srgb, var(--fg) 12%, transparent);
      }
    }

    /* Drag handle */
    &[data-href] {
      cursor: pointer;
    }

    &[data-allows-dragging] {
      padding-left: var(--spacing-2xs);
    }

    &[data-dragging] {
      opacity: 0.6;
    }

    [slot="drag"] {
      all: unset;
      width: 15px;
      text-align: center;
    }
  }

  /* Join selected items if :has selector is supported */
  @supports selector(:has(.foo)) {
    .react-aria-Tree:where([data-composition-tree]) {
      gap: 0;
    }
  }

  /* Checkbox styling within Tree */
  :where(.react-aria-Tree[data-composition-tree])
    :where(.react-aria-TreeItem)
    .react-aria-Checkbox {
    --selected-color: var(--accent);
    --selected-color-pressed: var(--accent);
    --checkmark-color: var(--fg-on-accent);
    --background-color: var(--accent-subtle);
  }

  :where(.react-aria-Tree[data-composition-tree])
    .react-aria-TreeItem
    .react-aria-Checkbox[slot="selection"] {
    padding: 0;
    flex-shrink: 0;
  }

  /* Drop indicator */
  :where(.react-aria-Tree[data-composition-tree]) .react-aria-DropIndicator {
    &[data-drop-target] {
      outline: 1px solid var(--accent);
      margin-left: calc(
        8px + var(--checkbox-width, 0px) + var(--drag-button-width, 0px) +
          46px + (var(--tree-item-level) - 1) * 16px
      );
    }
  }

  /* ========== M3 Variant Colors ========== */

  /* ===== Primary Variant ===== */
  .react-aria-Tree:where([data-composition-tree]).primary {
    border-color: var(--border);

    &[data-drop-target] {
      outline-color: var(--accent);
      background: color-mix(in srgb, var(--accent) 8%, transparent);
    }
  }

  .react-aria-Tree:where([data-composition-tree]).primary .react-aria-TreeItem {
    &[data-drop-target] {
      outline-color: var(--accent);
      background: color-mix(in srgb, var(--accent) 8%, transparent);
    }
  }

  .react-aria-Tree:where([data-composition-tree]).primary
    .react-aria-DropIndicator[data-drop-target] {
    outline-color: var(--accent);
  }

  /* ===== Secondary Variant ===== */
  .react-aria-Tree:where([data-composition-tree]).secondary {
    border-color: var(--border);

    &[data-drop-target] {
      outline-color: var(--bg-inset);
      background: color-mix(in srgb, var(--bg-inset) 8%, transparent);
    }
  }

  .react-aria-Tree:where([data-composition-tree]).secondary
    .react-aria-TreeItem {
    &[data-drop-target] {
      outline-color: var(--bg-inset);
      background: color-mix(in srgb, var(--bg-inset) 8%, transparent);
    }
  }

  .react-aria-Tree:where([data-composition-tree]).secondary
    .react-aria-DropIndicator[data-drop-target] {
    outline-color: var(--bg-inset);
  }

  /* ===== Tertiary Variant ===== */
  .react-aria-Tree:where([data-composition-tree]).tertiary {
    border-color: var(--border);

    &[data-drop-target] {
      outline-color: var(--color-purple-600);
      background: color-mix(in srgb, var(--color-purple-600) 8%, transparent);
    }
  }

  .react-aria-Tree:where([data-composition-tree]).tertiary
    .react-aria-TreeItem {
    &[data-drop-target] {
      outline-color: var(--color-purple-600);
      background: color-mix(in srgb, var(--color-purple-600) 8%, transparent);
    }
  }

  .react-aria-Tree:where([data-composition-tree]).tertiary
    .react-aria-DropIndicator[data-drop-target] {
    outline-color: var(--color-purple-600);
  }

  /* ========== Size Variants ========== */

  /* ===== Small Size ===== */
  .react-aria-Tree:where([data-composition-tree]).sm {
    padding: var(--spacing-sm);
    gap: 1px;
  }

  .react-aria-Tree:where([data-composition-tree]).sm .react-aria-TreeItem {
    min-height: 28px;
    padding: var(--spacing-2xs) var(--spacing-xs);
    font-size: var(--text-xs);

    .react-aria-Button[slot="chevron"] {
      width: 16px;

      svg {
        width: 12px;
        height: 12px;
      }
    }
  }

  /* ===== Medium Size (Default) ===== */
  .react-aria-Tree:where([data-composition-tree]).md {
    padding: var(--spacing);
    gap: var(--spacing-2xs);
  }

  .react-aria-Tree:where([data-composition-tree]).md .react-aria-TreeItem {
    min-height: 32px;
    padding: var(--spacing-xs) var(--spacing-sm);
    font-size: var(--text-base);

    .react-aria-Button[slot="chevron"] {
      width: 20px;

      svg {
        width: 16px;
        height: 16px;
      }
    }
  }

  /* ===== Large Size ===== */
  .react-aria-Tree:where([data-composition-tree]).lg {
    padding: var(--spacing-md);
    gap: var(--spacing-xs);
  }

  .react-aria-Tree:where([data-composition-tree]).lg .react-aria-TreeItem {
    min-height: 40px;
    padding: var(--spacing-sm) var(--spacing);
    font-size: var(--text-base);

    .react-aria-Button[slot="chevron"] {
      width: 24px;

      svg {
        width: 20px;
        height: 20px;
      }
    }
  }

  /* ========== Dark Mode Compatibility ========== */
  /* M3 tokens automatically handle dark mode via [data-theme="dark"]
   * No additional CSS needed - tokens adapt automatically
   */

  /* ========== Browser Fallbacks ========== */
  /* For browsers that don't support color-mix() (Safari < 16.2) */
  @supports not (color: color-mix(in srgb, red 50%, blue)) {
    :where(.react-aria-Tree[data-composition-tree]) .react-aria-TreeItem {
      &[data-hovered] {
        background: rgba(0, 0, 0, 0.08);
      }

      &[data-pressed] {
        background: rgba(0, 0, 0, 0.12);
      }

      &[data-disabled] {
        opacity: 0.38;
      }
    }

    .react-aria-Tree:where([data-composition-tree])[data-drop-target] {
      background: rgba(0, 0, 0, 0.08);
    }

    [data-theme="dark"]
      :where(.react-aria-Tree[data-composition-tree])
      .react-aria-TreeItem {
      &[data-hovered] {
        background: rgba(255, 255, 255, 0.08);
      }

      &[data-pressed] {
        background: rgba(255, 255, 255, 0.12);
      }
    }

    [data-theme="dark"]
      .react-aria-Tree:where([data-composition-tree])[data-drop-target] {
      background: rgba(255, 255, 255, 0.08);
    }
  }

  /* ========== Forced Colors Mode (High Contrast) ========== */
  @media (forced-colors: active) {
    .react-aria-Tree:where([data-composition-tree]),
    :where(.react-aria-Tree[data-composition-tree]) .react-aria-TreeItem {
      forced-color-adjust: auto;
    }
  }
}
`;export{e as default};