var e=`/*
 * ADR-076 §0-2 / ADR-078 Phase 4 — 수동 유지 selector 집합 (Generator 커버 불가)
 *
 * 컨테이너 base 는 \`ListBoxSpec.containerStyles\` 가 emit.
 * ListBoxItem base/size/state 중 Generator emit 가능한 부분은 \`ListBoxItemSpec\` 으로
 * 이관되어 \`generated/ListBox.css\` 내 자식 selector 블록에 inline emit (ADR-078 Phase 2/3).
 *
 * 아래 수동 CSS 는 Generator 현재 능력(단일 selector + state/variant) 범위 밖 (ADR-078 Phase 4):
 *
 *   - ListBoxItem 고유 layout/typography: \`display: flex; flex-direction: column\`,
 *     \`position: relative\`, \`cursor/outline/transition/forced-color-adjust\` (Generator 미모델)
 *   - data-selected / href / dragging state: \`[data-selected]\` 색상, \`[href]\` text-decoration,
 *     \`[data-dragging]\` opacity (Generator state 모델 밖)
 *   - slot 자식 selector: \`[slot="label"]\`, \`[slot="description"]\` (Generator 미지원)
 *   - [data-orientation][data-layout] 복합 attribute: 복합 selector 미지원
 *   - Popover context 부모 selector override: 미지원
 *   - variant 5종 (primary/secondary/tertiary/error/filled): Spec 2종과 불일치 — 별도 ADR
 *   - DnD / virtualized: state/media 미모델
 *   - forced-colors: Generator 가 base @media emit 하므로 중복 제거 후 수동 rule 제거
 *
 * data-empty / Header 는 \`:empty\` / 자식 selector 필요 → 수동 유지 (Section 사이 간격은 catalog
 * ListBox rule 의 \`staticSelectors\` — Canvas 도 같은 값을 읽는다, 2026-10-12)
 */
/* The item's own font and line, as lengths (registered — computed on the item, inherited as px): its
 * icon carries its glyph size as its font, so the icon's \`1em\` · \`1lh\` are not the item's. */
@property --lb-item-font {
  syntax: "<length>";
  inherits: true;
  initial-value: 16px;
}
@property --lb-item-line {
  syntax: "<length>";
  inherits: true;
  initial-value: 20px;
}

@layer components {
  /* ========== ListBox :empty + Header (Generator 커버 불가 — 자식 selector) ========== */
  .react-aria-ListBox {
    /* (Builder 자체 목록만 — 카탈로그 목록의 빈 상태는 작성자의 IllustratedMessage 가 Canvas 와 같은 배치로 그린다, RAC renderEmptyState 2026-10-23.) */

    .react-aria-Header {
      font-size: var(--text-sm);
      font-weight: 700;
      color: var(--fg-muted);
      padding: 0 var(--spacing-md);
      margin-bottom: var(--spacing-xs);
    }
  }

  /* ========== ListBox cssVars (ADR-076 G0 §0-1 / ADR-078 Phase 4) ==========
   * ADR-078 Phase 4 dead var 정리: \`--lb-item-min-height/size/line-height\` 삭제
   *   (ListBoxItemSpec.sizes.md SSOT 로 이관 — Generator emit 이 직접 공급).
   * 잔존 var 는 Generator 가 커버 못하는 cascade override 포인트 전용:
   *   - \`--lb-item-padding\` : Popover context(Select/ComboBox) padding override
   *   - \`--lb-desc-*\`       : \`[slot="description"]\` 자식 selector (slot 미지원)
   *   - \`--lb-accent*\`      : variant 5종 cascade (primary/secondary/tertiary/error)
   */
  .react-aria-ListBox {
    --lb-accent: var(--border);
    --lb-accent-container: var(--accent-subtle);
    --lb-on-accent-container: var(--fg);
    --lb-padding: var(--spacing-xs);
    --lb-gap: var(--spacing-2xs);
    --lb-header-size: var(--text-sm);
    --lb-header-padding: 0 var(--spacing-md);
    --lb-item-padding: var(--spacing) var(--spacing-md);
    --lb-desc-size: var(--text-xs);
    --lb-desc-line-height: var(--text-xs--line-height);
  }

  /* ========== ListBoxItem Styles (ADR-079 — Generator 미커버 잔존) ==========
   * Generator emit 위임:
   *   - padding / border-radius / min-height / font-size / line-height / font-weight / gap
   *   - display / flex-direction / align-items / justify-content (ADR-079 containerStyles 리프팅)
   *   - &[data-hovered] / @media forced-colors (disabled = ListBoxItem rule 의 칠 트리, 2026-11-24)
   * 아래는 Generator 가 emit 하지 않는 잔존 고유 속성만 수동 유지.
   */
  .react-aria-ListBoxItem {
    position: relative;
    outline: none;
    transition: all 150ms ease;
    forced-color-adjust: none;

    /* ADR-297 Phase 3b: a catalog option's cursor is the ListBoxItem rule's state tree (generated).
       Phase 3g: so is its text colour (\`--fg\` at rest, \`--fg-on-accent\` selected) — this sheet loads
       after the generated one, so an unscoped \`color\` here would keep selected text dark on accent. */

    /* ADR-297 Phase 3g: a catalog option's focus ring and selected fill are the ListBoxItem rule's tree
       (generated — accent, as RAC's starter and Canvas; user decision 2026-11-01) — the scoped blocks are
       Builder widgets' (the light \`--lb-accent-container\` fill stays theirs). */

    &[data-selected] {
    }

    &[href] {
      text-decoration: none;
      cursor: pointer;
      -webkit-touch-callout: none;
    }

    &[data-dragging] {
      opacity: 0.6;
    }

    [slot="label"] {
      font-weight: 600;
      color: inherit;
    }

    [slot="description"] {
      font-size: var(--lb-desc-size, var(--text-xs));
      line-height: var(--lb-desc-line-height, var(--text-xs--line-height));
      color: var(--fg-muted);
    }

    /* S2 \`Menu.tsx\` \`icon\` (Picker · ComboBox items — \`listboxItem\`): \`size: '1lh'\` — the item text's
     * line (\`--lb-item-line\`) — and \`marginEnd: 'text-to-visual'\` (\`--lb-item-font\`)
     * (6/14 em, touch 8/17). \`--lb-icon-size\` (ADR-148): an authored icon font size, the renderer's.
     * Canvas: the ListBox part rules (\`manualBoxRules.ts\` \`listBoxItemParts\`). */
    --lb-item-font: 1em;
    --lb-item-line: 1lh;

    [slot="icon"] {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--lb-icon-size, var(--lb-item-line));
      height: var(--lb-icon-size, var(--lb-item-line));
      margin-inline-end: calc(
        var(--lb-item-font) *
          (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch, 0))
      );
      color: inherit;
      pointer-events: none;

      /* ADR-234 Phase 3d — 정적 항목의 icon 자식 (\`.react-aria-Icon[slot="icon"]\` 직계 svg) 은 상자를 채운다. */
      & > svg {
        width: 100%;
        height: 100%;
      }
    }

    /* An item holding an icon (no selection mark — a picker's option's parts are its own Layout) is S2's
     * \`listboxItem\` grid: the icon's column beside the text's, the icon in the label's row, the rows
     * centred (Canvas \`CATALOG_LIST_BOX_ITEM_ICON_GRID\` · \`catalogItemIconGrid\`). */
    &:not([data-selection-mark]):has(> [slot="icon"]) {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      align-content: center;
      align-items: center;
      column-gap: 0;

      & > [slot="icon"] {
        grid-area: 1 / 1;
      }

      & > :not([slot="icon"]) {
        grid-column: 2;
      }
    }

    /* ADR-147: selection-indicator slot — 우측 체크마크(Skia check shape 와 대칭). */
    .listbox-item-check {
      position: absolute;
      right: var(--spacing-md);
      top: 50%;
      transform: translateY(-50%);
      width: 16px;
      height: 16px;
      color: var(--accent);
      pointer-events: none;
    }

    &:has(.listbox-item-check) {
      padding-right: calc(var(--spacing-md) + 16px + 6px);
    }
  }

  /* ========== Horizontal & Grid Layouts ========== */
  .react-aria-ListBox[data-orientation="horizontal"],
  .react-aria-ListBox[data-layout="grid"] {
    flex-direction: row;
    width: fit-content;
    max-width: 100%;
    padding: var(--spacing-xs);

    .react-aria-ListBoxItem {
      position: relative;
      margin: 0;
      padding: var(--spacing-xs);

      & img {
        object-fit: cover;
        aspect-ratio: 1/1;
        max-width: 150px;
        margin-bottom: var(--spacing-xs);
        border-radius: var(--radius-xs);
      }
    }
  }

  /* Grid Layout */
  .react-aria-ListBox[data-layout="grid"] {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: var(--spacing-xs);
    scrollbar-gutter: stable;
  }

  /* Horizontal Grid Layout */
  .react-aria-ListBox[data-layout="grid"][data-orientation="horizontal"] {
    width: 100%;
    max-width: none;
    display: grid;
    grid-auto-flow: column;
    grid-template-rows: 58px 58px;
    grid-template-columns: none;
    grid-auto-columns: 250px;
    max-height: 200px;
    gap: var(--spacing);

    .react-aria-ListBoxItem {
      display: grid;
      grid-template-areas:
        "image ."
        "image title"
        "image description"
        "image .";
      grid-template-columns: auto 1fr;
      grid-template-rows: 1fr auto auto 1fr;
      column-gap: var(--spacing);

      & img {
        width: 50px;
        height: 50px;
        grid-area: image;
        margin-bottom: 0;
      }

      [slot="label"] {
        grid-area: title;
      }

      [slot="description"] {
        grid-area: description;
      }
    }
  }

  /* ========== Drag and Drop Styles ========== */
  .react-aria-DropIndicator[data-drop-target] {
    outline: 1px solid var(--accent);
  }

  .react-aria-ListBox[data-drop-target] {
    outline: 2px solid var(--accent);
    outline-offset: -1px;
    background: color-mix(in srgb, var(--accent) 8%, transparent);
  }

  .react-aria-ListBoxItem[data-drop-target] {
    outline: 2px solid var(--accent);
    background: color-mix(in srgb, var(--accent) 12%, transparent);
  }

  /* ========== Popover Context (ComboBox, Select) ==========
   * Formerly the Builder's own pickers — the builder document now loads its copy from
   * \`apps/builder/src/builder/styles/widgets/\` (ADR-305). A catalog picker's list
   * (its Popover carries \`data-catalog-id\`) is the RAC reference \`.dropdown-listbox\` — the ListBox
   * rule's \`&:is(.react-aria-Popover *)\` block in the generated sheet (2026-10-13). */

  /* ========== Color Variants ========== */
  .react-aria-ListBox[data-variant="primary"] {
    --lb-accent: var(--accent);
    --lb-accent-container: var(--accent-subtle);
    --lb-on-accent-container: var(--fg);
  }

  .react-aria-ListBox[data-variant="secondary"] {
    --lb-accent: var(--bg-inset);
    --lb-accent-container: var(--bg-inset);
    --lb-on-accent-container: var(--fg-emphasis);
  }

  .react-aria-ListBox[data-variant="tertiary"] {
    --lb-accent: var(--color-purple-600);
    --lb-accent-container: var(--color-purple-100);
    --lb-on-accent-container: var(--fg);
  }

  .react-aria-ListBox[data-variant="error"] {
    --lb-accent: var(--negative);
    --lb-accent-container: var(--negative-subtle);
    --lb-on-accent-container: var(--fg);
  }

  .react-aria-ListBox[data-variant="primary"],
  .react-aria-ListBox[data-variant="secondary"],
  .react-aria-ListBox[data-variant="tertiary"],
  .react-aria-ListBox[data-variant="error"] {
    .react-aria-ListBoxItem {
    }
  }

  /* ===== Filled Variant ===== */
  .react-aria-ListBox[data-variant="filled"] {
    background: var(--accent-subtle);
    border-color: transparent;

    .react-aria-ListBoxItem {
      &[data-hovered] {
        background: var(--bg-overlay);
      }
    }
  }

  /* ========== Virtualized ListBox Styles ========== */
  .react-aria-ListBox.virtualized {
    max-height: none;
    contain: strict;
    will-change: scroll-position;
    scrollbar-gutter: stable;
  }

  .react-aria-ListBox.virtualized > div {
    contain: content;
  }

  .react-aria-ListBox.virtualized .react-aria-ListBoxItem {
    box-sizing: border-box;
    will-change: transform;
    backface-visibility: hidden;
  }

  .react-aria-ListBox.virtualized .virtualized-loading,
  .react-aria-ListBox.virtualized .virtualized-error {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    color: var(--fg-muted);
    font-style: italic;
  }

  .react-aria-ListBox.virtualized .virtualized-error {
    color: var(--negative);
  }

  /* ========== Forced Colors Mode (High Contrast) ========== */
  @media (forced-colors: active) {
    .react-aria-ListBox {
      forced-color-adjust: auto;
    }
  }
}
`;export{e as default};