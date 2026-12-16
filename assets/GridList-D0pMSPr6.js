var e=`@layer components {
  /* 2026-10-13 (사용자 「gridlist 를 RAC 레퍼런스 테마 기준으로」 · 「이미지 카드로」) — the RAC
   * reference \`GridList.css\` (react-aria.adobe.com/GridList). Only catalog GridLists match these
   * classes: the Builder's own GridList (ApiEndpointList) names its own (\`list-group\` · \`list-item\`).
   * The row's fill · size padding are the catalog GridListItem rule's (generated
   * \`GridListItem.css\`); the Canvas mirrors this sheet in \`manualBoxRules\` (GridList ·
   * GridListItem). Sizes the reference fixes (\`max-height: 500px\` · \`min-height: 100px\`) are the
   * author's, as the ListBox's (2026-07-29 사용자 결정). */

  /* ========== GridList ========== */
  /* 2026-10-25 (사용자 「GridList 를 S2 ListView 처럼 목록 행으로」 — the 10-13 reference image cards
     before): the S2 ListView (\`@react-spectrum/s2\` 1.8.1 \`ListView.tsx\`) — full-width rows in a
     1px border box, radius 8, on the base surface, no padding or gap. \`stack\` (the default) = one
     column, \`grid\` = two equal columns of rows. The Canvas mirrors it in \`manualBoxRules\`. */
  .react-aria-GridList {
    display: grid;
    gap: 0;
    padding: 0;
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    background: var(--bg);
    color: var(--fg);
    width: 100%;
    overflow: auto;
    outline: none;
    forced-color-adjust: none;
    box-sizing: border-box;

    &[data-layout="grid"] {
      &:not([data-orientation="horizontal"]) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    &[data-layout="stack"] {
      grid-template-columns: minmax(0, 1fr);
    }

    /* S2 \`isQuiet\` (its rows carry \`data-variant="quiet"\`): no box — no border, fill or radius. */
    &:has(> .react-aria-GridListItem[data-variant="quiet"]) {
      border: none;
      background: transparent;
      border-radius: 0;
    }

    /* ADR-297 Phase 3g: a catalog list's · row's focus and drop target are the GridList · GridListItem rules'
       trees (generated) — the scoped blocks are Builder widgets'. */

    /* (Builder 자체 목록만 — 카탈로그 목록의 빈 상태는 작성자의 IllustratedMessage 가 Canvas 와 같은 배치로 그린다, RAC renderEmptyState 2026-10-23.) */

    .react-aria-DropIndicator {
      display: none;

      &[data-drop-target] {
        display: block;
        outline: 2px solid var(--accent);
        outline-offset: -1px;
        background: var(--accent-subtle);
        border-radius: var(--radius-lg);
      }
    }

    /* Sections: each a column of the same rows, its header across. */
    > .react-aria-GridListSection {
      display: grid;
      gap: 0;
      width: 100%;
      grid-template-columns: minmax(0, 1fr);

      > .react-aria-GridListHeader {
        grid-column: 1 / -1;
      }
    }
  }

  .react-aria-GridListHeader {
    position: sticky;
    z-index: 2;
    top: calc(var(--spacing-sm) * -1);
    font-size: var(--text-base);
    font-weight: 500;
    background: var(--bg-overlay);
    border: var(--border-width-hairline) solid var(--border);
    border-radius: var(--radius-lg);
    padding: var(--spacing-xs) var(--spacing-lg);
    cursor: default;
    user-select: none;
  }

  /* ========== GridListItem (row) ========== */
  /* The S2 ListView row (\`listitem\`): a grid — the leading visual (Image 32 square · Icon · the
     selection checkbox) across both rows, 8 before the texts; the label over its description,
     2 apart — at least 40 high, padded 8 · 12, a 1px border line under it. Its fill (hover ·
     selected) is the catalog GridListItem rule's (generated \`GridListItem.css\`). */
  .react-aria-GridListItem {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    row-gap: 2px;
    column-gap: 0;
    width: 100%;
    min-height: 40px;
    padding: var(--spacing-sm) var(--spacing-md);
    border-bottom: 1px solid var(--border);
    box-sizing: border-box;
    position: relative;
    outline: none;
    -webkit-tap-highlight-color: transparent;

    /* ADR-297 Phase 3b: a catalog row's cursor is the GridListItem rule's state tree (generated). */

    &[data-href] {
      cursor: pointer;
    }

    &[data-disabled] {
      color: var(--fg-disabled);
    }

    &[data-dragging] {
      opacity: 0.6;
    }

    &[data-drop-target]::before {
      content: "";
      position: absolute;
      inset: 0;
      z-index: 5;
      outline: 2px solid var(--accent);
      outline-offset: -2px;
      background: var(--accent-subtle);
    }

    /* (Descendants — RAC draws the item's children in its \`gridcell\`.) */
    .react-aria-Image,
    .react-aria-Icon,
    .react-aria-CheckboxField[slot="selection"],
    .react-aria-Checkbox[slot="selection"] {
      grid-column: 1;
      grid-row: 1 / 3;
      margin-right: var(--spacing-sm);
    }

    .react-aria-Image {
      /* (An Image with no source shows the Image rule's placeholder fill — \`{color.neutral-subtle}\`,
         as the Canvas paints it; the generated Image sheet is not loaded — inline-style contract.) */
      background: var(--bg-muted);
      width: 32px;
      height: 32px;
      border-radius: var(--radius-sm);
      object-fit: cover;
      -webkit-user-drag: none;
      -webkit-touch-callout: none;
    }

    /* The texts: the label over its description (12), both in the row's color. (Their one line ·
       wrap is S2 ListView \`overflowMode\` — the item rule's block.) */
    .react-aria-Text {
      grid-column: 2;
      color: inherit;
      font-size: inherit;
      line-height: inherit;

      &[slot="description"] {
        grid-row: 2;
        font-size: var(--text-xs);
        line-height: var(--text-xs--line-height);
      }
    }

    .react-aria-Button[slot="drag"] {
      all: unset;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--fg);
    }
  }

  /* ========== Forced Colors Mode (High Contrast) ========== */
  @media (forced-colors: active) {
    .react-aria-GridList {
      forced-color-adjust: auto;
    }
  }
}
`;export{e as default};