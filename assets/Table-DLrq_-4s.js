var e=`@layer components {
  /* ========== Base Table Styles ========== */
  .react-aria-Table {
    padding: 0;
    border: 1px solid var(--border);
    border-radius: var(--border-radius);
    /* ADR-912 C2: Skia rule fill {color.base}=--bg 와 정합 (기존 --bg-raised drift 해소). */
    background: var(--bg);
    color: var(--fg);
    outline: none;
    border-spacing: 0;
    min-height: 40px;
    align-self: start;
    width: 100%;
    max-width: 100%;
    word-break: break-word;
    forced-color-adjust: none;
    overflow: hidden;

    /* 기본 variant 변수 */
    --tbl-accent: var(--accent);
    /* ADR-909 후속 (2026-06-22): 선택행 = reference(react-aria-starter Table.css
       [data-selected]) = filled accent + 흰 전경.
       M3 --color-primary-* (css-tokens.md 금지) → --accent / --fg-on-accent.
       Skia(canvasSceneNode rowBg {color.accent}) 와 D3 symmetric. */
    --tbl-selected-bg: var(--accent);
    --tbl-selected-color: var(--fg-on-accent);

    /* 기본 Checkbox 변수 */
    --tbl-cb-selected: var(--accent);
    --tbl-cb-checkmark: var(--fg-on-accent);
    --tbl-cb-bg: var(--color-primary-100);
    --tbl-cb-selected-on: var(--color-primary-900);
    --tbl-cb-checkmark-on: var(--color-primary-100);

    table {
      display: grid;
    }

    /* ADR-297 Phase 3g: a catalog table's, rows' and cells' states are the Table rule's tree (generated
       \`Table.css\` — state blocks only); the scoped blocks in this sheet are Builder widgets'. */
  }

  /* ========== Node tree Table (ADR-256 Phase 5i) ==========
     The catalog Table's RAC \`<table data-node-table>\` (no virtualizer). Its parts carry their
     catalog box inline (the Canvas reads the same rule values); the sheet lays the header row out
     and leaves the data table's absolute rows, separators and header paint below to that one. */
  .react-aria-Table[data-node-table] {
    overflow: auto;

    /* The header stays at the top while the rows scroll (S2 TableView) and covers them with the
       table's own background — a page of 20 rows in a 400 Table scrolls inside it (2026-11-19).
       At rest it looks as before (the Canvas draws no header background of its own). A virtual
       Table's header has no height of its own (its row is absolute) — RAC's two unclassed wrappers
       (the content box, then the sticky header box) pass the background on, and the header box
       covers the rows: the header's words sat on the first row's (live, 2026-11-19). */
    > [role="presentation"],
    > [role="presentation"]
      > [role="presentation"]:has(> .react-aria-TableHeader) {
      background: inherit;
    }

    .react-aria-TableHeader {
      background: inherit;
      color: inherit;
      position: sticky;
      top: 0;
      z-index: 1;

      /* ADR-257: the header row is a grid on the Columns' shared tracks — the TableHeader node
         carries them (\`--table-column-tracks\`, \`catalogDomStyle\`), every Row has the same. */
      > tr {
        display: grid;
        grid-template-columns: var(--table-column-tracks, none);
        flex: 1 1 auto;
        min-width: 0;
      }
    }

    .react-aria-TableHeader .react-aria-Column,
    .react-aria-Cell {
      border: none;
    }

    .react-aria-TableBody .react-aria-Row {
      position: static;
      border-bottom: none;
    }

    /* ADR-295 후속 — S2 / RAC drag column (a draggable Table — \`catalogTableDragPart\`): the header
       cell has no padding (S2 \`selectAllCheckboxColumn\` without a checkbox), each row's cell 4px at
       both ends with RAC's drag Button centred — S2 \`DragHandleButton\`, shown only while the row has
       keyboard focus (\`useVisuallyHidden\` otherwise). Its 10 × 22 box is inline (device-scaled). The
       Canvas draws the column as an empty cell. */
    .react-aria-Column[data-drag-column] {
      padding: 0;
    }

    .react-aria-Cell[data-drag-cell] {
      display: flex;
      align-items: center;
      padding: 0 4px;
      overflow: visible;

      > .catalog-drag-handle {
        all: unset;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: center;
        color: inherit;
        border-radius: 4px;
        cursor: grab;
      }

      &:not([data-focus-visible-within-row]) > .catalog-drag-handle {
        position: absolute;
        width: 1px !important;
        height: 1px !important;
        margin: -1px;
        overflow: hidden;
        clip: rect(0 0 0 0);
        clip-path: inset(50%);
        white-space: nowrap;
      }
    }

    /* ADR-315 Phase 4 — pinned columns (\`catalogProjectTableColumns\` marks the Column · Cells:
       \`data-pinned\` · \`data-pinned-at\`). A Table drawn without the \`Virtualizer\`: each one is
       sticky past the pinned columns before it (\`--table-pin-at\` — the Table measures their widths,
       \`CatalogTablePinMeasure\`) and covers the cells scrolling under it with its row's background (a
       row that draws none takes the Table's — zero specificity: a row's own state paint wins). */
    .react-aria-TableHeader > tr > [data-pinned],
    .react-aria-Row > [data-pinned] {
      position: sticky;
      z-index: 1;
      background-color: inherit;
    }

    .react-aria-TableHeader > tr > [data-pinned="start"],
    .react-aria-Row > [data-pinned="start"] {
      inset-inline-start: var(--table-pin-at, 0px);
    }

    .react-aria-TableHeader > tr > [data-pinned="end"],
    .react-aria-Row > [data-pinned="end"] {
      inset-inline-end: var(--table-pin-at, 0px);
    }

    :where(&[data-pinned-columns])
      :where(
        .react-aria-TableHeader > tr,
        .react-aria-TableBody,
        .react-aria-Row,
        [role="presentation"],
        [role="row"]
      ) {
      background-color: inherit;
    }

    /* A sticky box stays inside its parent's box: a row has to be as wide as its tracks, or a
       pinned cell leaves with the row's box once the Table scrolls past it (live, 2026-11-20 —
       a row was the scroll box's width, its cells past it). Px tracks make it that wide; \`fr\`
       tracks keep it at the Table's width. */
    :where(&[data-pinned-columns]) :where(.react-aria-Row) {
      min-width: min-content;
    }

    /* (The header row's own \`min-width: 0\` — above — is for a Table without pinned columns.) */
    &[data-pinned-columns] .react-aria-TableHeader > tr {
      min-width: min-content;
    }

    /* In the \`Virtualizer\` the header row is no \`tr\` under the header: it takes the Columns'
       tracks here (a pinned Table's — its box is then the tracks' width, and its end side has a
       track to stand on, below). */
    &[data-pinned-columns]
      .react-aria-TableHeader
      [role="row"]:has(> [role="presentation"] > [data-pinned]) {
      display: grid;
      grid-template-columns: var(--table-column-tracks, none);
      min-width: min-content;
    }

    /* In the \`Virtualizer\` RAC's \`TableLayout\` makes a pinned cell's wrapper sticky
       (\`CatalogTableLayout.isStickyColumn\`) and gives it \`left\` — the start side stands at its own
       place. The end side is given \`right\` here. A sticky box is pulled from where it stands, so
       it has to stand at its own column: the row is a grid on the Columns' tracks (a Row's own
       style · the header row above), and the wrapper is put on its track from the end (live,
       2026-11-20: left to the grid's flow it stood on the first free track, and stopped following
       once the Table scrolled past it). */
    /* (RAC stacks the header's cells the first one on top — \`zIndex\` falls column by column: a
       pinned one stands over the cells scrolling under it whichever column it is. Live,
       2026-11-20: the last column pinned at the end was drawn under the one before it.) */
    &[data-pinned-columns]
      [role="row"]
      > [role="presentation"]:has(> [data-pinned]) {
      z-index: 1000 !important;
    }

    &[data-pinned-columns]
      [role="row"]
      > [role="presentation"]:has(> [data-pinned="end"]) {
      left: auto !important;
      right: 0;
      grid-row: 1;
      grid-column: -2 / -1;
    }

    &[data-pinned-columns]
      [role="row"]
      > [role="presentation"]:has(> [data-pinned="end"][data-pinned-at="1"]) {
      right: var(--table-pin-end-1, 0px);
      grid-column: -3 / -2;
    }

    &[data-pinned-columns]
      [role="row"]
      > [role="presentation"]:has(> [data-pinned="end"][data-pinned-at="2"]) {
      right: var(--table-pin-end-2, 0px);
      grid-column: -4 / -3;
    }

    &[data-pinned-columns]
      [role="row"]
      > [role="presentation"]:has(> [data-pinned="end"][data-pinned-at="3"]) {
      right: var(--table-pin-end-3, 0px);
      grid-column: -5 / -4;
    }

    /* In the \`Virtualizer\` RAC sizes a wrapper around each cell and around the header: the cell fills
       its row (as the plain Table's grid stretches it — a short cell beside a wrapped one kept its own
       height, its background and borders with it), and the header has its row's height (its row is
       absolute — at height 0 its background was not drawn). RAC measures the wrapper at height auto,
       where 100% is auto: a row still shrinks with its text. */
    [role="presentation"] > :is(.react-aria-Cell, .react-aria-TableHeader) {
      height: 100%;
    }

    /* (In the \`Virtualizer\` the boxes between the Table and a cell are RAC's wrappers — each
       passes the Table's background on, above: a pinned cell with none of its own let the cells
       scrolling under it show through, live 2026-11-20.) */
    [role="presentation"] > [data-pinned] {
      background-color: inherit;
    }
  }

  /* ADR-257 Phase 4 — S2 Column \`allowsResizing\`: RAC's \`ResizableTableContainer\` is the Table's
     box (its border, background, height and scroll — \`CatalogTable\`), the table inside lays the
     rows out at RAC's column widths. The values are \`.react-aria-Table\`'s. */
  .react-aria-ResizableTableContainer[data-node-table-container] {
    box-sizing: border-box;
    border: 1px solid var(--border);
    border-radius: var(--border-radius);
    background: var(--bg);
    color: var(--fg);
    min-height: 40px;
    align-self: start;
    width: 100%;
    max-width: 100%;
    overflow: auto;
    word-break: break-word;
    forced-color-adjust: none;
  }

  /* The resizer in RAC's container — a resizable Table's (ADR-257 Phase 4; ADR-277 — the table is
     one type). */
  .react-aria-ResizableTableContainer[data-node-table-container] {
    .react-aria-Column {
      position: relative;
    }

    /* S2's resizer: a 12px handle over the column's end edge, shown while the column is hovered,
       focused or resizing — a 1px line (2px while dragging, the informative color). */
    .react-aria-ColumnResizer {
      position: absolute;
      top: 0;
      inset-inline-end: -6px;
      width: 12px;
      height: 100%;
      display: none;
      z-index: 1;
      background: none;
      border: none;
      cursor: col-resize;
      touch-action: none;
      outline: none;

      &::before {
        content: "";
        position: absolute;
        inset-inline-start: 6px;
        top: 0;
        width: 1px;
        height: 100%;
        background: var(--border-hover);
      }

      &[data-resizing]::before {
        width: 2px;
        background: var(--informative);
      }
    }

    .react-aria-Column:hover .react-aria-ColumnResizer,
    .react-aria-ColumnResizer[data-resizing] {
      display: block;
    }
  }

  /* A dragged Gantt row's preview: the task alone (S2 DragPreview — 200 wide, 40 min, an
     accent border on the lightest layer, the control font, one truncated line). */
  .gantt-row-drag-preview {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    width: 200px;
    min-height: 40px;
    padding: 8px 12px;
    background: var(--bg);
    color: var(--fg);
    border: 1px solid var(--accent);
    border-radius: var(--radius-md);

    & > span {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  /* ADR-315 Phase 4 증분 5 — a header drag (a Table that reorders): the handle over the header's
     start padding, shown while the header is hovered, the handle focused or dragging (focusable
     at rest — a keyboard drag starts on it). While a column drags, each header it may drop on is
     covered by a drop target; the target under it draws a 2px line at the edge the column takes. */
  .catalog-column-drag-handle,
  .catalog-row-drag-handle {
    position: absolute;
    inset-block: 0;
    inset-inline-start: 0;
    width: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1;
    color: var(--fg-muted);
    cursor: grab;
    touch-action: none;
    opacity: 0;
    outline: none;

    &:focus-visible {
      opacity: 1;
      box-shadow: inset 0 0 0 2px var(--focus-ring);
      border-radius: 4px;
    }

    &[data-dragging] {
      opacity: 1;
      cursor: grabbing;
    }
  }

  .catalog-row-drag-handle {
    inset-inline-start: -14px;
    padding: 0;
    border: 0;
    background: transparent;
  }

  /* (\`1lh\` = the chevron's square before the name — the cell's line, so the handle takes the
     cell's font: a \`<button>\`'s own line is the UA's.) */
  .table-tree-cell [data-gantt-row-key] > .catalog-row-drag-handle {
    font-size: inherit;
    line-height: inherit;
    inset-inline-start: auto;
    inset-inline-end: calc(100% + 1lh + 4px);
  }

  .react-aria-Cell:hover .catalog-row-drag-handle,
  .react-aria-Column:hover > .catalog-column-drag-handle {
    opacity: 1;
  }

  .catalog-column-drop {
    position: absolute;
    inset: 0;
    z-index: 2;
    outline: none;

    &[data-drop-target]::before {
      content: "";
      position: absolute;
      inset-block: 0;
      width: 2px;
      background: var(--informative);
    }

    &[data-drop-edge="start"]::before {
      inset-inline-start: 0;
    }

    &[data-drop-edge="end"]::before {
      inset-inline-end: 0;
    }
  }

  /* ========== Virtual Scrolling ========== */
  .react-aria-TableVirtualizer {
    overflow: auto;
    position: relative;
    overflow-anchor: none;
  }

  .react-aria-Sticky {
    display: grid;
    position: sticky;
    top: 0px;
    z-index: 1;
  }

  /* ========== Table Header ========== */
  .react-aria-TableHeader {
    font-size: var(--text-base);
    color: var(--fg-muted);
    background: var(--bg-inset);

    & tr:last-child .react-aria-Column {
      border-bottom: 1px solid var(--border-hover);
      cursor: default;
    }

    .react-aria-Column {
      border-right: 1px solid var(--border-hover);

      &:last-child {
        border-right: none;
      }

      .cursor-pointer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--spacing-sm);
      }
    }

    .column-group-header {
      display: flex;
      align-items: center;
    }
  }

  /* ========== Column Resizer ========== */
  .react-aria-Resizable {
    .react-aria-ColumnResizer {
      position: absolute;
      right: 0;
      top: 10%;
      bottom: 10%;
      width: 4px;
      background-color: var(--accent);
      height: 80%;
      flex: 0 0 auto;
      touch-action: none;
      box-sizing: border-box;
      border: 4px;
      border-style: none solid;
      border-color: transparent;
      background-clip: content-box;
      cursor: col-resize;

      &[data-resizing] {
        border-color: var(--accent);
        background-color: transparent;
      }
    }
  }

  /* ========== Row Styles ========== */
  .react-aria-Row {
    display: flex;
    outline: none;
    cursor: default;
    color: var(--fg);
    font-size: var(--text-base);
    position: relative;
    transform: scale(1);

    /* Spectrum: 행 hover 상시 피드백 (2026-08-21) — catalog TableRow
       fill.default.hover {color.neutral-subtle} 미러. selected/pressed 가
       이기도록 선행 선언 (동일 특이도, 후행 우선). */

    /* S2 Row isDisabled — the Row rule's disabled opacity (catalog, Canvas reads the same).
       (A 38% text color under it dimmed the text twice — 14% — 2026-10-09.) */
    &[data-disabled] {
      opacity: 0.38;
    }
  }

  /* ========== Cell and Column Styles ========== */
  .react-aria-Cell,
  .react-aria-Column {
    padding: var(--spacing) var(--spacing-md);
    text-align: left;
    outline: none;
    position: relative;

    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;

    border-right: 1px solid var(--border);

    &:last-child {
      border-right: none;
    }
  }

  /* (No corner of its own — the Cell rule has none. A first · last child corner bent every end line
     of a virtual Table: each cell is its wrapper's only child, 2026-12-24.) */
  .react-aria-Cell {
    transform: translateZ(0);
  }

  /* ========== Selection Joining (Adjacent Selected Rows) ========== */
  @supports selector(:has(.foo)) {
  }

  /* ========== Checkbox Integration ========== */
  :where(.react-aria-Row) .react-aria-Checkbox {
    --selected-color: var(--tbl-cb-selected);
    --selected-color-pressed: var(--tbl-cb-selected);
    --checkmark-color: var(--tbl-cb-checkmark);
    --background-color: var(--tbl-cb-bg);
  }

  /* ========== Link Rows ========== */
  .react-aria-Row[data-href] {
    cursor: pointer;
  }

  /* ========== Table Body ========== */
  .react-aria-TableBody {
    position: relative;

    /* S2 TableView empty body (S2 체크리스트 부록 D.3 2단계, 2026-11-23): RAC's row · cell around
       \`renderEmptyState\` are no boxes — the IllustratedMessage is the body's flex item, as on the
       Canvas (its node is the TableBody's child). RAC does the same for a virtualized table. */
    &[data-empty][data-catalog-id] > [role="row"],
    &[data-empty][data-catalog-id] > [role="row"] > [role="rowheader"] {
      display: contents;
    }

    /* (The Builder's own tables — a document Table's empty body is its IllustratedMessage, S2.) */
    &[data-empty]:not([data-catalog-id]) {
      text-align: center;
      font-style: italic;
      color: var(--fg-muted);
    }

    .react-aria-Row {
      position: absolute;
      display: flex;
      align-items: stretch;
      width: 100%;
      top: 0;
      left: 0;
      border-bottom: 1px solid var(--border);
    }
  }

  /* ========== Drag and Drop ========== */
  .react-aria-Row {
    &[data-dragging] {
      opacity: 0.6;
      transform: translateZ(0);
    }

    /* (Not the Gantt task cell's grip — its own rule places and hides it, 2026-12-03.) */
    [slot="drag"]:not(.catalog-row-drag-handle) {
      all: unset;
      width: 15px;
      text-align: center;
      color: var(--fg-muted);
      cursor: grab;

      &:active {
        cursor: grabbing;
      }
    }
  }

  .react-aria-DropIndicator[data-drop-target] {
    outline: 1px solid var(--accent);
    transform: translateZ(0);
  }

  /* ========== Cell Images ========== */
  .react-aria-Cell img {
    height: 40px;
    width: 40px;
    object-fit: cover;
    display: block;
  }

  /* ========== Pagination Styles ========== */
  /* The Table's own page bar (\`table-pagination\`) — not the standalone Pagination component. */
  .react-aria-Pagination.table-pagination {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: var(--spacing-sm);
    font-size: var(--text-sm);
  }

  .react-aria-PageSizeSelector {
    display: flex;
    align-items: center;
    gap: var(--spacing-sm);
  }

  .react-aria-PageSizeLabel {
    color: var(--fg-muted);
    white-space: nowrap;
  }

  .react-aria-PageSizeSelect {
    background-color: var(--bg-inset);
    color: var(--fg);

    /* (the shared data Table's pagination — Builder widgets; a catalog Table has none) */
  }

  .react-aria-PageSizeText {
    color: var(--fg-muted);
    white-space: nowrap;
  }

  .react-aria-PageNavigation {
    display: flex;
    align-items: center;
    gap: var(--spacing-xs);
  }

  .react-aria-PageNumbers {
    display: flex;
    align-items: center;
    gap: var(--spacing-xs);
  }

  .react-aria-PageButton {
    cursor: pointer;
    transition: all 150ms ease;
    min-width: 36px;
    height: 36px;
    padding: 0 var(--spacing-sm);
    display: flex;
    align-items: center;
    justify-content: center;

    &:hover:not(:disabled) {
      background-color: color-mix(in srgb, var(--accent) 12%, transparent);
    }

    &:disabled {
      opacity: 0.38;
      cursor: not-allowed;
    }

    &.active {
      background-color: var(--color-primary-100);
      color: var(--color-primary-900);
    }

    &.active:hover {
      background-color: color-mix(
        in srgb,
        var(--color-primary-900) 8%,
        var(--color-primary-100)
      );
    }
  }

  .react-aria-GoToPage {
    display: flex;
    align-items: center;
    gap: var(--spacing-xs);
  }

  .react-aria-GoToPageLabel {
    white-space: nowrap;
    color: var(--fg-muted);
  }

  .react-aria-GoToPageInput {
    width: 48px;
    text-align: center;
    background-color: var(--bg-inset);
    color: var(--fg);
  }

  .react-aria-GoToPageButton:hover:not(:disabled) {
    background-color: color-mix(in srgb, var(--accent) 12%, transparent);
  }

  .react-aria-GoToPageButton:disabled {
    opacity: 0.38;
    cursor: not-allowed;
  }

  .react-aria-PageInfo {
    color: var(--fg-muted);
    white-space: nowrap;
    font-size: var(--text-xs);
  }

  .react-aria-LoadingText {
    font-size: var(--text-sm);
    color: var(--fg-muted);
    font-style: italic;
  }

  /* ========== Color Variants ========== */
  .react-aria-Table[data-variant="secondary"] {
    --tbl-accent: var(--bg-inset);
    --tbl-selected-bg: var(--bg-inset);
    --tbl-selected-color: var(--fg-emphasis);
    --tbl-cb-selected: var(--bg-inset);
    --tbl-cb-checkmark: var(--color-white);
    --tbl-cb-bg: var(--bg-inset);
    --tbl-cb-selected-on: var(--fg-emphasis);
    --tbl-cb-checkmark-on: var(--bg-inset);
  }

  /* tertiary — named hue semantic var (ADR-193 후속): --hue-purple(-subtle) 은 light 600/100, dark 500/900.
   * subtle 위 텍스트는 named hue 에 -strong 행이 없어 base hue (Badge/InlineAlert subtle 텍스트와 같은 규약). */
  .react-aria-Table[data-variant="tertiary"] {
    --tbl-accent: var(--hue-purple);
    --tbl-selected-bg: var(--hue-purple-subtle);
    --tbl-selected-color: var(--hue-purple);
    --tbl-cb-selected: var(--hue-purple);
    --tbl-cb-checkmark: var(--color-white);
    --tbl-cb-bg: var(--hue-purple-subtle);
    --tbl-cb-selected-on: var(--hue-purple);
    --tbl-cb-checkmark-on: var(--hue-purple-subtle);
  }

  /* error — status semantic var (ADR-193 후속): --negative-subtle light red-100 / dark red-900,
   * --negative-strong (subtle 위 텍스트) light red-900 / dark red-200. */
  .react-aria-Table[data-variant="error"] {
    --tbl-accent: var(--negative);
    --tbl-selected-bg: var(--negative-subtle);
    --tbl-selected-color: var(--negative-strong);
    --tbl-cb-selected: var(--negative);
    --tbl-cb-checkmark: var(--color-white);
    --tbl-cb-bg: var(--negative-subtle);
    --tbl-cb-selected-on: var(--negative-strong);
    --tbl-cb-checkmark-on: var(--negative-subtle);
  }

  .react-aria-Table[data-variant="primary"],
  .react-aria-Table[data-variant="secondary"],
  .react-aria-Table[data-variant="tertiary"],
  .react-aria-Table[data-variant="error"] {
    border-color: var(--tbl-accent);

    .react-aria-TableHeader {
      .react-aria-Column {
        border-color: var(--tbl-accent);
        opacity: 0.12;
      }

      & tr:last-child .react-aria-Column {
        border-color: var(--tbl-accent);
      }
    }

    .react-aria-Resizable .react-aria-ColumnResizer {
      background-color: var(--tbl-accent);

      &[data-resizing] {
        border-color: var(--tbl-accent);
      }
    }

    .react-aria-DropIndicator[data-drop-target] {
      outline-color: var(--tbl-accent);
    }

    &[data-drop-target] {
      outline-color: var(--tbl-accent);
      background: color-mix(in srgb, var(--tbl-accent) 8%, transparent);
    }

    .react-aria-Row[data-drop-target] {
      outline-color: var(--tbl-accent);
      background: color-mix(in srgb, var(--tbl-accent) 12%, transparent);
    }

    .react-aria-PageButton {
      &:hover:not(:disabled) {
        background-color: color-mix(
          in srgb,
          var(--tbl-accent) 12%,
          transparent
        );
      }

      &.active {
        background-color: var(--tbl-selected-bg);
        color: var(--tbl-selected-color);
      }
    }
  }

  /* ===== Filled Variant ===== */
  .react-aria-Table[data-variant="filled"] {
    background: var(--accent-subtle);
    border-color: transparent;

    .react-aria-TableHeader {
      background: var(--accent-subtle);
    }

    .react-aria-Row {
      &[data-pressed] {
        background: var(--bg-overlay);
      }
    }
  }

  /* (Size Variants 없음 — S2 TableView 에 size 축이 없다. ADR-295 후속 C1, 2026-10-31. 글자 · 여백은
     Table · Column · Cell rule 의 inline 값, 칸 이미지는 위 base 40.) */

  /* ========== Forced Colors Mode (High Contrast) ========== */
  @media (forced-colors: active) {
    .react-aria-Table {
      forced-color-adjust: auto;
    }
  }
}

/* ADR-159 P5: array 셀 TagGroup placeholder — 셀 한 줄 유지 (칩 수는 cap + "+N" 로 제한) */
.react-aria-Cell .table-cell-tag-group .react-aria-TagList {
  flex-wrap: nowrap;
  gap: 4px;
}

/* S2 1.8.0 isQuiet (2026-10-10): 바깥 틀 없음 — 값의 정본은 catalog Table rule (fill.quiet +
   containerVariants.quiet, Canvas 가 같은 값을 rule 집행기에서 읽는다). 테두리는 색만 지워
   기하(1px border-box 높이)를 유지한다 (S2 는 width 0). variant 블록과 같은 특이도라 뒤에 둔다. */
@layer components {
  .react-aria-Table[data-quiet] {
    border-color: transparent;
    border-radius: 0;
    background: transparent;
  }
}

/* ADR-257 Phase 3 — S2 \`selectionStyle="highlight"\` (RAC \`selectionBehavior="replace"\`, 사용자 결정 6
   「S2 대로」): a selected row is a light accent wash with its text unchanged, and each run of
   selected rows has one accent outline (S2 \`TableView.tsx\` — \`rowBackgroundColor.selectionStyle
   .highlight.isSelected\` \`color-mix(gray-25, blue-900 10%)\`, hovered 15%, and
   \`highlightSelectionBorder\`). Selection is Preview runtime state — the Canvas draws none. */
@layer components {
}

/* ADR-315 Phase 5 — a grouped · nested row's cell in the Table's \`treeColumn\` (RAC expandable
   rows — \`CatalogTableCell\`): the level's indent, then the expand button (RAC's
   \`Button slot="chevron"\`, its name 「Expand」 · 「Collapse」 RAC's) or a blank of its size, then
   the cell's content. S2 TableView's tree cell: 16 per level, the chevron one \`1lh\` square. */
@layer components {
  .react-aria-Cell .table-tree-cell {
    display: flex;
    align-items: center;
    gap: 4px;
    min-width: 0;
    padding-inline-start: calc(var(--table-tree-level, 0) * 16px);
  }
  /* The cell's words after the button · a Gantt task's name: the box that cuts them with 「…」 (the
     cell's own \`text-overflow\` reads its own lines, not a flex line's). One axis: what stands over
     its top · bottom edge (a focus ring) is the cell's to cut, and its sides keep a ring's room (4 —
     S2 \`cellContent\`). What the row says after the words (a save's verdict, a failed branch) is in
     it too: beside it, a note that does not shrink took the whole width from the name. */
  .react-aria-Cell .table-tree-text {
    flex: 1 1 auto;
    min-width: 0;
    padding-inline: 4px;
    margin-inline: -4px;
    overflow-x: clip;
    text-overflow: ellipsis;
    & > :is([role="status"], [data-edit-note]) {
      margin-inline-start: 4px;
    }
  }
  /* (A Gantt task's name cuts itself: its reorder grip stands before this box.) */
  .react-aria-Cell .table-tree-text:has(> [data-gantt-row-key]) {
    display: flex;
    align-items: center;
    padding-inline: 0;
    margin-inline: 0;
    overflow-x: visible;
    & > [data-gantt-row-key] {
      flex: 1 0 auto;
      max-width: 100%;
    }
  }
  .react-aria-Cell .table-tree-chevron {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    /* The cell's font, so \`1lh\` is the cell's line (18) and the glyph its \`1em\` (14): a \`<button>\`
       keeps the UA's own size (13.33 · normal) — its square was 16 where a leaf row's blank
       \`<span>\` is 18, and a parent row's name began 2px before its siblings' (2026-12-24). */
    font-size: inherit;
    line-height: inherit;
    inline-size: 1lh;
    block-size: 1lh;
    padding: 0;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: inherit;
    outline: none;
    &[data-focus-visible] {
      outline: 2px solid var(--focus-ring);
      outline-offset: -2px;
    }
    & svg:dir(rtl) {
      scale: -1 1;
    }
  }
  /* (Descendant, not child: a virtual Table wraps each cell — RAC draws nested rows as siblings.) */
  .react-aria-Row[data-expanded] .react-aria-Cell .table-tree-chevron svg {
    rotate: 90deg;
  }
  .react-aria-Row:dir(rtl)[data-expanded]
    .react-aria-Cell
    .table-tree-chevron
    svg {
    rotate: -90deg;
  }
}

/* ADR-315 Phase 5 증분 5f — pinned rows (the Table state's \`pinnedRows\` — the Row record's
   \`data-pinned-row\`): each stays in view while the Table scrolls — a top one under the sticky header
   and the top rows before it, a bottom one over the bottom rows after it (\`--table-row-pin-at\` —
   the pinned rows measure it, \`CatalogTableRowPinMeasure\`). It covers the rows scrolling under it
   with its row's background (a row that draws none takes the Table's). */
@layer components {
  .react-aria-Table[data-node-table] {
    .react-aria-TableBody > .react-aria-Row[data-pinned-row] {
      position: sticky;
      z-index: 1;
    }
    .react-aria-TableBody > .react-aria-Row[data-pinned-row="top"] {
      top: var(--table-row-pin-at, 0px);
    }
    .react-aria-TableBody > .react-aria-Row[data-pinned-row="bottom"] {
      bottom: var(--table-row-pin-at, 0px);
    }
    :where(&[data-pinned-rows])
      :where(
        .react-aria-TableBody,
        .react-aria-Row,
        [role="presentation"],
        [role="rowgroup"],
        [role="row"]
      ) {
      background-color: inherit;
    }

    /* A focused row · cell scrolls clear of what stands over the rows — the sticky header, the
       pinned rows and columns (\`tableScrollCover.ts\` measures them). The header and the
       pinned ones stand over the rows: they take none of the block's, and the header's cells take
       the pinned columns'. */
    .react-aria-Row:not([data-pinned-row]),
    .react-aria-Row:not([data-pinned-row]) > .react-aria-Cell,
    .react-aria-Row:not([data-pinned-row])
      > [role="presentation"]
      > .react-aria-Cell {
      scroll-margin-block: var(--table-cover-top, 0px)
        var(--table-cover-bottom, 0px);
    }
    .react-aria-Cell:not([data-pinned]),
    .react-aria-Column:not([data-pinned]) {
      scroll-margin-inline: var(--table-cover-start, 0px)
        var(--table-cover-end, 0px);
    }

    /* A windowed row without its cells yet (\`catalogWindowRowPending\`) is as tall as the place the
       \`Virtualizer\` gives it: RAC scrolls to the row's own box, and one of no height left the last
       row under the edge (End). */
    .react-aria-Row[data-row-pending] {
      box-sizing: border-box;
      block-size: 100%;
    }

    /* In the \`Virtualizer\` RAC's \`TableLayout\` makes a pinned row's wrapper sticky at its own
       place (\`CatalogTableLayout\` — Phase 0 S3): the body is a column whose blank (\`::before\`)
       stands between the top rows and the bottom ones, so a bottom row stands at the body's end —
       a sticky box is pulled from where it stands — and sticks to the scroll box's bottom. */
    &[data-pinned-rows]
      [role="rowgroup"]:has(> [role="presentation"] > [data-pinned-row]) {
      display: flex;
      flex-direction: column;
      /* (A sticky box moves inside its parent only: the body fills RAC's row group box — every
         row's height — where it was as tall as its in-flow rows, the pinned ones: live, 2026-11-21.) */
      block-size: 100%;
    }
    &[data-pinned-rows]
      [role="rowgroup"]:has(
        > [role="presentation"] > [data-pinned-row="bottom"]
      )::before {
      content: "";
      flex: 1 1 auto;
      order: 1;
    }
    &[data-pinned-rows]
      [role="rowgroup"]
      > [role="presentation"]:has(> [data-pinned-row="bottom"]) {
      order: 2;
      top: auto !important;
      bottom: var(--table-row-pin-at, 0px);
    }
  }

  /* A pinnable row's menu at its last cell's end (\`CatalogRowPinMenu\`): drawn on the row's hover ·
     focus and on a pinned row (its pin mark) — at rest not drawn, as the Builder's Canvas. */
  .react-aria-Table[data-row-pinning]
    .react-aria-Cell:has(> .table-row-pin-button):not([data-pinned]) {
    position: relative;
  }
  .react-aria-Cell .table-row-pin-button {
    position: absolute;
    inset-inline-end: 4px;
    top: 50%;
    translate: 0 -50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    inline-size: 24px;
    block-size: 24px;
    padding: 0;
    border: 0;
    border-radius: 4px;
    background: var(--bg-inset);
    color: inherit;
    opacity: 0;
    outline: none;
    &[data-pinned-side="top"],
    &[data-pinned-side="bottom"],
    &[aria-expanded="true"],
    &[data-focus-visible] {
      opacity: 1;
    }
    &[data-focus-visible] {
      outline: 2px solid var(--focus-ring);
      outline-offset: -2px;
    }
  }
  .react-aria-Row:is(:hover, :focus-within) .table-row-pin-button {
    opacity: 1;
  }
}

@layer components {
  /* A Gantt row's keyboard focus ring (사용자 요청 2026-12-04): the Row's own outline (the Table
     part rule's \`isFocusVisible\` 2px, -2px) sits under its cells — the pinned task cell and the
     timeline cell paint over it but its bottom edge. The same 2px line goes over each of the row's
     painted layers instead (its direct children — the pinned and the scrolling part): top · bottom
     on both, the start on the first, the end on the last. (A row of a plain Table
     keeps its outline.) */
  .react-aria-Row[data-focus-visible]:has([data-gantt-track]) > *::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 100;
    pointer-events: none;
    border-block: 2px solid var(--accent);
  }
  .react-aria-Row[data-focus-visible]:has([data-gantt-track])
    > *:first-child::after {
    border-inline-start: 2px solid var(--accent);
  }
  .react-aria-Row[data-focus-visible]:has([data-gantt-track])
    > *:last-child::after {
    border-inline-end: 2px solid var(--accent);
  }

  [data-gantt-hit-area] {
    position: absolute;
    inset-block: 0;
    display: grid;
    justify-items: center;
    overflow: clip;
    cursor: ew-resize;
  }
  [data-gantt-handle] {
    width: 2px;
    visibility: hidden;
  }
  [data-gantt-handle="start"] {
    justify-self: left;
  }
  [data-gantt-handle="end"] {
    justify-self: right;
  }
  [data-gantt-bar="task"][data-hovered]
    > [data-gantt-hit-area]:hover
    > [data-gantt-handle] {
    visibility: visible;
  }
}

/* RAC's column resize cursor overlay (\`ColumnResizer\` — a fixed \`div\` in \`body\` with the resizer's
   cursor, mounted while a mouse drag resizes) has no z-index: the sticky header's cells stood over it
   and the pointer over the header row showed their cursor, not the resize one (2026-12-05 user
   report). It goes over everything — nothing else is used while the drag holds the pointer. */
@layer components {
  body > [data-testid="cursor-overlay"] {
    z-index: 2147483647;
  }
}

/* A Gantt's body grid and today line (2026-12-05 — 사용자 「::after 로 세로 라인을 … 1개로 전체 높이 만큼」,
   ReUI Gantt's timeline backdrop): drawn once by the RAC Table's body box — the virtualizer's content
   (as tall as every row) or the \`tbody\` — not per row. The header's time axis gives the layers as the
   Table's variables (\`tableTimelineColumn.components.tsx\` \`useGanttBodyLayers\` — the axis' box, the
   today line \`GANTT_TODAY\` on top of the grid \`ganttTrackBackground\`).
   Over the rows' paint (a stripe, a hover, a selection, a row line \`both\` — as the Canvas, whose cells
   draw after their row), under the cells (the bars, the links, a group row's cell line) and the pinned
   cells: the rows here are no stacking contexts (RAC's virtual row box sets \`z-index: 0\` and layout
   containment; the Row rule's \`transform\`), so the layer at \`z-index: 0\` — last in the tree — paints
   after them and the cell boxes (\`z-index\` 1 · 1000) after it. */
@layer components {
  /* (Virtual — RAC's row box: no stacking context — its size containment stays. A pinned row keeps
     its own: it stays over the rows scrolling under it, and over the layer.) */
  .react-aria-Table[data-gantt-body]:not([data-pinned-rows])
    .react-aria-TableBody
    > [role="presentation"],
  .react-aria-Table[data-gantt-body][data-pinned-rows]
    .react-aria-TableBody
    > [role="presentation"]:not(:has(> .react-aria-Row[data-pinned-row])) {
    z-index: auto !important;
    contain: size style !important;
  }

  .react-aria-Table[data-gantt-body]
    .react-aria-TableBody
    .react-aria-Row:not([data-pinned-row]) {
    transform: none;
  }

  /* (A pinned row over the other rows' pinned cells — they are no longer held in their rows: RAC's
     pinned column box is \`z-index: 1000\`; the body box holds them all, under the header.) */
  .react-aria-Table[data-gantt-body][data-pinned-rows]
    .react-aria-TableBody
    > [role="presentation"]:has(> .react-aria-Row[data-pinned-row]) {
    z-index: 1001 !important;
  }

  .react-aria-Table[data-gantt-body]
    > .react-aria-TableBody
    > .react-aria-Row[data-pinned-row] {
    z-index: 2;
  }

  /* (The time axis' cell and its box draw no paint of their own — with pinned columns every box takes
     its row's: a stripe, a hover — over the layer.) */
  .react-aria-Table[data-gantt-body]
    .react-aria-Row
    > [role="presentation"]:has(> .react-aria-Cell > [data-gantt-part="cell"]),
  .react-aria-Table[data-gantt-body]
    .react-aria-Cell:has(> [data-gantt-part="cell"]) {
    background: none;
  }

  /* (「Show more」 · 「Pages」 — RAC's \`table\`: the body box is the \`tbody\`.) */
  .react-aria-Table[data-gantt-body] > .react-aria-TableBody {
    position: relative;
  }

  /* (Virtual — RAC's virtualizer content.) */
  .react-aria-Table[data-gantt-body]
    > [role="presentation"]
    > [role="presentation"]:has(> .react-aria-TableBody),
  .react-aria-Table[data-gantt-body] > .react-aria-TableBody {
    isolation: isolate;

    &::after {
      content: "";
      position: absolute;
      inset-block: 0;
      inset-inline-start: var(--gantt-axis-left, 0px);
      /* (The axis' own width — Start · End columns may follow it.) */
      width: var(--gantt-axis-width, 0px);
      z-index: 0;
      pointer-events: none;
      background-image: var(--gantt-grid-image, none);
      background-size: var(--gantt-grid-size, auto);
      background-position: var(--gantt-grid-position, 0 0);
      background-repeat: no-repeat;
    }
  }
}
`;export{e as default};