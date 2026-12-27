/**
 * ADR-142 family ⑤(Tree·Table) — Table primitive 의 `PrimitiveBinding`.
 *
 * inventory(§2-1) RAC-controller-backed primitive. DOM 은 `domRegistry.tsx` `CatalogTable` (RAC Table)
 * 이 노드 트리 (`TableHeader > Column…` + `TableBody > Row > Cell…`) 를 그린다 (ADR-256 Phase 5i).
 *
 * **Skia generic 전환 (skiaLegacy 제거, ADR-912 단계 4 C1 2026-06-03)**: DOM/Inspector·Skia 모두
 * catalog generic. 바인딩된 Table 은 TableBody 의 Row 템플릿 (`repeat` 표시 — ADR-310 Phase 4)
 * 을 데이터 행마다 반복한다 (resolver `boundTableRows` 가 정렬 · 고정 높이 자르기) — Canvas 와
 * Preview 가 같은 해석 결과를 그린다 (Preview 의 행 = `catalogBoundRows`).
 */

import {
  S2_HIDDEN_COLLECTION_ACCEPTS,
  S2_HIDDEN_KEYBOARD_NAVIGATION_ACCEPTS,
} from "./s2RacProps";
import type { PrimitiveBinding } from "../types";
import { LOADING_STATE_PROP } from "./loadingStateProps";
import { DISABLED_KEYS_PROP } from "./disabledKeysProp";

export const tableBinding: PrimitiveBinding = {
  source: {
    kind: "internal",
    renderer: "table",
  },
  props: {
    accepts: {
      // S2 체크리스트 §9 숨김 (2026-11-24) — 받기만, RAC 로 (`s2RacProps.ts`).
      ...S2_HIDDEN_COLLECTION_ACCEPTS,
      ...S2_HIDDEN_KEYBOARD_NAVIGATION_ACCEPTS,

      // ADR-308 Phase 1: the group's selection (S2 · RAC) — accepted; the panel offers it in Phase 2.
      selectedKeys: {
        editorHidden: true,
        kind: "selection-keys",
        label: "Selected items",
        section: "value",
      },
      // ADR-308 Phase 2: the group's selection — its items as a check list (사용자 결정 3).
      defaultSelectedKeys: {
        kind: "selection-keys",
        label: "Selected items",
        section: "selection",
      },
      dataBinding: {
        kind: "binding",
        label: "Data source",
        section: "collection",
      },
      // S2 TableView `loadingState` (`useAsyncList.loadingState`) — derived, not authored.
      loadingState: LOADING_STATE_PROP,
      // (No `size`: S2 TableView has no size axis — its cells take `controlFont()` and the row
      //   height is `density`. ADR-295 후속 C1 (2026-10-31, 사용자 「Table S/M/L 크기 축 제거」)
      //   removed the S · M · L the Table carried.)
      // S2 1.8.0 Table `isQuiet` (2026-10-10): 바깥 틀 없음 — 배경 · 테두리 색을 지우고
      //   radius 0 (rule fill.quiet + containerVariants.quiet; DOM 은 Table.css [data-quiet]).
      isQuiet: { kind: "boolean", label: "Quiet", section: "appearance" },
      // S2 1.8.0 Table `density` (2026-10-10): 안의 Column · Cell 로 전파돼 (resolver
      //   `CATALOG_DENSITY_PROPAGATION`) 그들의 densities 채널이 paddingY 를 바꾼다
      //   (행 높이 compact 32 · regular 40 · spacious 48).
      density: {
        kind: "enum",
        label: "Density",
        section: "appearance",
        default: "regular",
        options: [
          { value: "compact", label: "Compact" },
          { value: "regular", label: "Regular" },
          { value: "spacious", label: "Spacious" },
        ],
      },
      // S2 `disabledKeys` (부록 D.3 2단계, 2026-11-23) — its items' keys, a check list; a bound one
      //   also by a data field (the binding's `fieldMap.disabled`).
      disabledKeys: DISABLED_KEYS_PROP,
      selectionMode: {
        kind: "enum",
        label: "Selection Mode",
        section: "selection",
        default: "none",
        options: [
          { value: "none", label: "None" },
          { value: "single", label: "Single" },
          { value: "multiple", label: "Multiple" },
        ],
      },
      // S2 TableView `disallowEmptySelection` (2026-10-28 — the other collections' binding has it;
      //   the design-data diff report found Table alone without). `CatalogTable` passes it to RAC's
      //   Table; the rules' `clearSelection` · `deselectItem` guard reads it (`constraints.ts`).
      disallowEmptySelection: {
        kind: "boolean",
        label: "Disallow Empty Selection",
        section: "selection",
      },
      // ADR-315 사용자 결정 1 (2026-11-20 「표마다 켜는 스위치」 — default off): a published
      //   Table keeps what its user changed (the sort, and its columns' hiding · order · pinning ·
      //   widths as those arrive) in that browser — `catalogTableStateRemembered`. The Builder's
      //   Preview never keeps it. A composition extension (`d2Provenance.ts`).
      rememberState: {
        kind: "boolean",
        label: "Remember state",
        section: "state",
      },
      // ADR-315 Phase 2 — the Table's sort options (breakdown §6 「Sorting」; composition
      //   extensions — `d2Provenance.ts`; all off = the Table as it was). `allowsMultiSort`: a
      //   Shift press on a header adds that Column to the sort (TanStack `enableMultiSort`), up to
      //   `maxSortColumns` (`maxMultiSortColCount`; absent = any number). `allowsUnsorted`: a
      //   Column's press cycle ends at no sort (`enableSortingRemoval`; off = RAC's two states).
      //   A Table whose rows' request cannot carry a sort list stays at one sort
      //   (`catalogTableSliceServable`).
      allowsMultiSort: {
        kind: "boolean",
        label: "Multi-column sort",
        section: "sort",
      },
      maxSortColumns: {
        kind: "number",
        label: "Max sort columns",
        section: "sort",
        min: 1,
        step: 1,
        visibleWhen: { key: "allowsMultiSort", equals: true },
      },
      allowsUnsorted: {
        kind: "boolean",
        label: "Allow unsorted",
        section: "sort",
      },
      // ADR-315 Phase 3 — the Table's search (breakdown §6 「Search」; composition extensions —
      //   `d2Provenance.ts`). `searchText`: the text its rows are searched by — every searchable
      //   Column's field (`allowsSearching`), TanStack `globalFilter`. The authored value is what
      //   the Table starts with; a rule's 「Search text」 Do (a SearchField's `onChange`) writes
      //   the Preview's — the Table state `search`, never the document. `searchMatch`: 「포함」 or
      //   graded fuzzy matches (사용자 결정 2 — 표마다 선택, `collections/view/fuzzy.ts`); a Table
      //   whose server answers its search is 「포함」 there.
      searchText: {
        kind: "string",
        label: "Search text",
        section: "sort",
      },
      searchMatch: {
        kind: "enum",
        label: "Search match",
        section: "sort",
        default: "contains",
        options: [
          { value: "contains", label: "Contains" },
          { value: "fuzzy", label: "Fuzzy" },
        ],
      },
      // ADR-315 Phase 4 — the end user may move columns (breakdown §6 「Columns」 — 「Reorder
      //   columns」, a composition extension, default off): every data Column's menu moves it
      //   left · right (사용자 결정 3 — and its header drags). The order is the Table state's
      //   `columnOrder`, never the document.
      allowsColumnReordering: {
        kind: "boolean",
        label: "Reorder columns",
        section: "rows",
      },
      // ADR-315 Phase 5 증분 5f — the end user may pin rows (breakdown §6 「Rows」 — 「Row
      //   pinning」, TanStack `enableRowPinning`, a composition extension, default off): each data
      //   row's menu pins it to the top · the bottom, where it stays while the Table scrolls. The
      //   pinned rows are the Table state's `pinnedRows`, never the document. `keepPinnedRows`: a
      //   pinned row the search · filters leave out stays (TanStack `keepPinnedRows` — off here,
      //   breakdown §4.4).
      allowsRowPinning: {
        kind: "boolean",
        label: "Row pinning",
        section: "rows",
      },
      // ADR-315 Phase 6 — the end user selects ranges of cells (breakdown §5.6 — a spreadsheet's
      //   selection: drag · Shift · Ctrl/Cmd, Shift + arrow keys, Ctrl/Cmd + A, Esc) and copies them
      //   (Ctrl/Cmd + C — tab-separated text); a composition extension (S2 TableView selects rows
      //   only), default off. Not with row selection (사용자 결정 5 — `aria-selected` · Shift mean
      //   one thing): only while 「Selection Mode」 is None — a row selection turns it off and hides
      //   it. The ranges are the Preview's runtime state, never the document.
      // ADR-352 Phase 3 — the Charts of the same 「Sync Group」 reading the same records: the row pointed at and the
      //   Chart's mark are shown together (Preview · Publish — run state, never the document).
      syncId: {
        kind: "string",
        label: "Sync Group",
        section: "interaction",
      },
      allowsCellSelection: {
        kind: "boolean",
        label: "Cell selection",
        section: "selection",
        visibleWhen: {
          any: [
            { key: "selectionMode", equals: "none" },
            { key: "selectionMode", truthy: false },
          ],
        },
      },
      // ADR-317 Phase 2 — the end user pastes into the selected cells (Ctrl/Cmd + V — Excel ·
      //   Sheets · the Table's own copy), cuts (Ctrl/Cmd + X) and clears them (Delete · Backspace —
      //   사용자 결정 3); only the 「Editable」 Columns' data cells are written (the rest are
      //   counted in its status region), through the session's several-cell write. A composition
      //   extension (S2 TableView has none), default off; shown with 「Cell selection」 on.
      allowsPasting: {
        kind: "boolean",
        label: "Paste",
        section: "rows",
        visibleWhen: { key: "allowsCellSelection", equals: true },
      },
      // ADR-317 Phase 3 — the end user drags the fill handle (the last range's bottom-right corner)
      //   down · up · right · left, or presses Ctrl/Cmd + D (사용자 결정 2), to copy the range's
      //   values into the cells it reaches (사용자 결정 5 — a copy, no series); the 「Editable」
      //   Columns' data cells only, one several-cell write. A composition extension, default off;
      //   shown with 「Cell selection」 on.
      allowsFilling: {
        kind: "boolean",
        label: "Fill handle",
        section: "rows",
        visibleWhen: { key: "allowsCellSelection", equals: true },
      },
      // ADR-317 Phase 4 — the rows the viewer changed (paste · fill · an Editable cell · a rule's
      //   append · update) and not saved yet show a mark: 「new」 · 「edited」 on the row, the changed
      //   cells (사용자 결정 6 — gone when a save of them succeeds · a reload). The Preview's edit
      //   record (never the document) — a composition extension (S2 TableView has none), default off.
      showEditMarks: {
        kind: "boolean",
        label: "Edit marks",
        section: "rows",
      },
      keepPinnedRows: {
        kind: "boolean",
        label: "Keep pinned rows",
        section: "rows",
        visibleWhen: { key: "allowsRowPinning", equals: true },
      },
      // ADR-315 Phase 4 증분 4d — the columns the Table shows (Column keys) as a rule's Do writes
      //   them (「Show column」 · 「Hide column」 · 「Set shown columns」 — `concepts/tableColumns.ts`):
      //   the Preview's Table state `hiddenColumns`, never the document. Do-only (`editorHidden`) —
      //   the author's start is each Column's 「Hidden by default」.
      visibleColumns: {
        editorHidden: true,
        kind: "selection-keys",
        label: "Shown columns",
        section: "state",
      },
      // ADR-257 Phase 3 — S2 `selectionStyle` (default checkbox): highlight selects a row by its
      //   background (RAC `selectionBehavior="replace"`) and the selection checkbox column is
      //   not there (`catalogTableSelectionPartHidden`).
      selectionStyle: {
        kind: "enum",
        label: "Selection Style",
        section: "selection",
        default: "checkbox",
        options: [
          { value: "checkbox", label: "Checkbox" },
          { value: "highlight", label: "Highlight" },
        ],
      },
      // ADR-257 Phase 3 — S2 `overflowMode` (default truncate): the cells' text on one line with
      //   an ellipsis, or wrapped (the row grows). Carried to the Columns · Cells (resolver).
      overflowMode: {
        kind: "enum",
        label: "Overflow",
        section: "appearance",
        default: "truncate",
        options: [
          { value: "truncate", label: "Truncate" },
          { value: "wrap", label: "Wrap" },
        ],
      },
      // ADR-317 Phase 5 — striped rows (사용자 결정 2026-11-26 「composition 확장으로 유지」 — S2
      //   TableView has none, its guideline says 「Don't use zebra stripes」; default off): every
      //   second data row in the order shown (sorted · grouped · windowed — never `:nth-child`,
      //   a virtual Table's DOM rows are a reused window) takes `{color.table-stripe}`. The Canvas
      //   and the DOM read one derived mark (`CatalogBoundRow.stripe` — `catalogStripedRows`).
      isStriped: {
        kind: "boolean",
        label: "Striped rows",
        section: "appearance",
      },
      // ADR-342 Decision 1 — over a hierarchy (a Table whose rows have child rows): which rows the
      //   totals row · group aggregates read, for the Columns that do not say (a composition
      //   extension; default the bottom rows only — 사용자 결정 1). A Column's own `treeTotals` wins.
      treeTotals: {
        kind: "enum",
        label: "Total over",
        section: "state",
        default: "leaves",
        options: [
          { value: "leaves", label: "Bottom rows only" },
          { value: "top", label: "Top rows only" },
          { value: "all", label: "Every level" },
        ],
      },
      // ADR-342 Decision 2 — a parent row's empty cell of a Column with an aggregate shows that
      //   aggregate of its branch, marked as a reference (display only; the server's value stays;
      //   a composition extension, default off — 사용자 결정 4).
      showParentAggregates: {
        kind: "boolean",
        label: "Sub-aggregates in empty parent cells",
        section: "state",
      },
      // ADR-342 Decision 8 (사용자 결정 7) — the hierarchies one Table may be shown by (a composition
      //   extension): each entry names a hierarchy field of the collection (`parentId`) — its name
      //   and 「has children」 field are the declaration's (ADR-351). The Collection section edits
      //   the list. `treeBy`: the parent field the Table starts with (none = its binding's); the
      //   viewer's choice is the Table state `treeBy` (a rule's 「Tree by」 Do · a variable), each
      //   hierarchy keeping its own open rows.
      treeFields: {
        kind: "items-manager",
        label: "Hierarchies",
        section: "state",
        editorHidden: true,
        itemsManager: {
          itemsKey: "treeFields",
          itemTypeName: "TreeField",
          defaultItem: { parentId: "" },
          itemSchema: [
            { key: "parentId", type: "string", label: "Parent field" },
          ],
          labelKey: "parentId",
        },
      },
      treeBy: {
        kind: "string",
        label: "Hierarchy",
        section: "state",
        // (The Collection section picks it; a rule's 「Hierarchy」 Do writes it.)
        editorHidden: true,
        keepsCapabilities: true,
      },
      // (No height props — 사용자 결정 2026-11-19: the Table's height is its Styles height, as S2
      //  takes it by `styles`. The `heightMode` · `height` props are gone: only "fixed" was ever
      //  read, and an authored Styles height already won over `height`. The origin template
      //  carries the default 400 — `component-table` `visual.height`.)
    },
    toRacProps: "default",
  },
};
