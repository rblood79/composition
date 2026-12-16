/**
 * DataGrid — ADR-212 Phase 2 (게이트 G1). 테이블 편집기의 행 격자.
 *
 * - D1: RAC `Table` (`role=grid`, `keyboardNavigationBehavior="tab"` — 격자 전체가 tab stop 1개,
 *   Arrow 로 셀 이동) + `Virtualizer`/`TableLayout` (행 높이 고정, `aria-rowcount/colcount` 는 RAC).
 * - 셀 편집은 자체 구현: 셀 포커스 → Enter / F2 / 타이핑 → `<input>` (짧은 값) 또는 Popover
 *   (JSON · 날짜 · 긴 값, `resolveCellEditorKind`). 키 라우팅은 `resolveGridKey` 한 표 (R1) —
 *   편집 중엔 `state.setKeyboardNavigationDisabled(true)` 로 RAC 셀 이동을 끄고 input 이 키를 갖는다.
 * - 모든 쓰기는 `applyDataChange` (`set_cell` · `insert_rows` · `remove_rows` · `replace_rows` ·
 *   헤더 `+` 인라인 입력·붙여넣기의 `add_field`) — HC1. undo 는 152 History data entry.
 * - 새 필드: 헤더 행 끝의 `+` → 그 자리 인라인 `<input>` (Enter=생성 add_field string, Esc=취소,
 *   생성 후 입력 유지해 연속 추가). `+` 는 격자 열이 아니라 스크롤 컨테이너 위의 **슬롯**
 *   (`.datagrid-add-field-slot`) — 마지막 열 오른쪽에 붙되 열이 뷰포트를 넘치면 오른쪽 가장자리에
 *   고정된다 (Airtable 어법 + 좁은 스냅 패널에서도 항상 보이는 가시성). 격자의 aria-colcount 는
 *   실제 열만 센다. 팝오버·모달 없음 (HC2).
 * - 컬럼 정보 수정은 빈도별 3단 (인지 > 회상 · 행위의 자리 = 결과의 자리 · 가시성):
 *   헤더 더블클릭 / 라벨 포커스 + F2 → 그 자리 인라인 rename (`update_field { key }`, 행 이전은
 *   적용기) · 헤더 타입 아이콘 클릭 → 필드 패널이 타입 목록에 포커스된 채 열림 · 라벨 클릭 /
 *   Enter / hover 로 드러나는 `⌄` → 필드 패널 전체. 아이콘·`⌄` 는 tab 순서 밖 (격자 tab stop 유지).
 * - 붙여넣기 (⌘V, 셀 포커스): `planGridPaste` → 넘치는 열은 `ConfirmDialog` "새 필드로 추가?".
 *   파싱 실패 셀은 null + `data-invalid` (0 으로 바꾸지 않음).
 */

import { isDerivedField } from "../../../../../../../packages/shared/src/collections/derivedField";
import type {
  DataField,
  DataTable,
} from "../../../../types/builder/data.types";

import { ACTION_ICONS } from "../../../config/actionIcons";
import { pagesSystemFieldOf } from "../../../../../../../packages/shared/src/catalog/document/pagesSystem";
import { resolveCollectionSnapshot } from "../../../../../../../packages/shared/src/collections/collectionSnapshot";
import { fieldReferenceOf } from "../../../../../../../packages/shared/src/collections/fieldReference";
import { collectionTitleFieldOf } from "../../../../../../../packages/shared/src/collections/fieldMeaning";
import { resolveField } from "../../../../../../../packages/shared/src/collections/resolveBoundCollection";
import {
  viewRunSchema,
  viewTargetMatch,
} from "../../../../../../../packages/shared/src/collections/view/evaluate";

import { type CellEditorKind } from "./cellValue";

import "./DataGrid.css";

export const AddIcon = ACTION_ICONS.add;

/** ADR-289 — the selection bar's Copy ▾ (the registry's copy, shared with the inspector). */
export const CopyIcon = ACTION_ICONS.copy;

export const DeleteIcon = ACTION_ICONS.delete;

export const GRID_ROW_HEIGHT = 28;

export const SELECT_COLUMN = "__select";

/** The select column — the checkbox and (ADR-289) the row's ↗ Open row button. */
export const SELECT_COLUMN_WIDTH = 56;

/** 새 필드 슬롯 폭 — 버튼 / 인라인 입력 */
export const ADD_SLOT_WIDTH = 36;

export const ADD_SLOT_INPUT_WIDTH = 160;

/** `id` 필드는 행 정체 — 격자에서 고치지 않는다 (aria-readonly). */
/**
 * 가로 스크롤러 — 가상화면 Table 자신 (Virtualizer 가 스크롤), 아니면 `.datagrid-scroll` 컨테이너.
 * 둘 중 하나라도 없으면 (마운트 전) null.
 */
export function resolveScroller(
  root: HTMLElement,
  virtualized: boolean,
): { scroller: HTMLElement; table: HTMLElement } | null {
  const container = root.querySelector<HTMLElement>(".datagrid-scroll");
  const table = root.querySelector<HTMLElement>('[role="grid"]');
  if (!container || !table) return null;
  return { scroller: virtualized ? table : container, table };
}

/**
 * `id` and a computed column (ADR-291 사용자 결정 5 — its cells are the formula's), and a Pages
 * system column other than the page's own name · route · parent (ADR-337 — its value is the page's
 * shape: order · depth · Home · `:param` · ancestors).
 */
export function isReadonlyField(field: DataField): boolean {
  return (
    field.key === "id" ||
    isDerivedField(field) ||
    pagesSystemFieldOf(field) === "readonly"
  );
}

/** ADR-337 — a Pages system column: its name · type are fixed and it is not deleted. */
export function isSystemField(table: DataTable, field: DataField): boolean {
  return table.system === "pages" && pagesSystemFieldOf(field) !== undefined;
}

/** A page id → its name, per Pages rows array (every page cell of a grid reads one index). */
const pageNames = new WeakMap<object, ReadonlyMap<unknown, unknown>>();
export function pageNameOf(
  pages: readonly Record<string, unknown>[] | undefined,
  id: string,
): unknown {
  if (!pages) return undefined;
  let names = pageNames.get(pages);
  if (!names)
    pageNames.set(
      pages,
      (names = new Map(pages.map((row) => [row.id, row.name]))),
    );
  return names.get(id);
}

/**
 * ADR-338 사용자 결정 4 — a reference cell's target row by the key the cell holds, found by the one rule
 * the lists read (ADR-347 — `viewTargetMatch`): what names it (the target's title field — ADR-341
 * Decision 3, `collectionTitleFieldOf`), `missing` when no row holds the key, `ambiguous` = the rows
 * holding it when more than one does (the cell names none of them). The target has no title field,
 * or its rows are not here yet (an endpoint's): the cell shows its key.
 */
type ReferenceName = { name: string; missing: boolean; ambiguous: number };

/** One answer per collections · field · key: a cell's selectors (name · missing · ambiguous) read it once per store update. */
const referenceNames = new WeakMap<
  ReadonlyMap<string, DataTable>,
  WeakMap<DataField, Map<string, ReferenceName>>
>();

export function referenceNameOf(
  collections: ReadonlyMap<string, DataTable>,
  field: DataField,
  key: string,
): ReferenceName {
  let byField = referenceNames.get(collections);
  if (!byField) referenceNames.set(collections, (byField = new WeakMap()));
  let byKey = byField.get(field);
  if (!byKey) byField.set(field, (byKey = new Map()));
  let answer = byKey.get(key);
  if (!answer)
    byKey.set(key, (answer = readReferenceName(collections, field, key)));
  return answer;
}

function readReferenceName(
  collections: ReadonlyMap<string, DataTable>,
  field: DataField,
  key: string,
): ReferenceName {
  const shown = { name: key, missing: false, ambiguous: 0 };
  const reference = fieldReferenceOf(field);
  const target = reference && collections.get(reference.collectionId);
  if (!target) return shown;
  // (ADR-341 Decision 3 · 사용자 결정 2 — the target table's title field, not its first text field:
  //  ADR-338 사용자 결정 4 changed.)
  const keyField = resolveField(target.schema, reference.keyField);
  const nameField = collectionTitleFieldOf(target, keyField?.id);
  const { data, status } = resolveCollectionSnapshot(target);
  if (!keyField || status !== "success") return shown;
  if (!target.useMockData && !target.runtimeData) return shown;
  const match = viewTargetMatch(
    { rows: data, schema: viewRunSchema(target.schema) },
    keyField.id ?? reference.keyField,
  )?.(key);
  if (!match || match.kind === "missing")
    return { name: key, missing: true, ambiguous: 0 };
  if (match.kind === "ambiguous")
    return { name: key, missing: false, ambiguous: match.rows };
  if (match.kind !== "row") return shown;
  const name = nameField
    ? (match.row as Record<string, unknown>)[nameField.key]
    : undefined;
  return name === null || name === undefined || name === ""
    ? shown
    : { name: String(name), missing: false, ambiguous: 0 };
}

/**
 * ADR-347 — how many rows hold each key of a field (an empty key is no row's — counted apart). The
 * key state, the key choices and the reference picker count through this.
 */
export function keyCountsOf(
  rows: readonly Record<string, unknown>[],
  key: string,
): { empty: number; counts: Map<string, number> } {
  let empty = 0;
  const counts = new Map<string, number>();
  for (const row of rows) {
    const value = row[key];
    if (value === undefined || value === null || value === "") empty += 1;
    else counts.set(String(value), (counts.get(String(value)) ?? 0) + 1);
  }
  return { empty, counts };
}

const sharedKeys = (counts: ReadonlyMap<string, number>): number => {
  let shared = 0;
  for (const count of counts.values()) if (count > 1) shared += 1;
  return shared;
};

/**
 * ADR-347 Decision 4 — the declared key field's state over the rows received (the key a reference's
 * target is found by): the rows with an empty key, and the keys more than one row holds. Undefined =
 * no declared key field, or no rows here.
 */
export function collectionKeyState(
  table: DataTable,
): { empty: number; shared: number; received: boolean } | undefined {
  const key = table.keyField
    ? table.schema.find((field) => field.id === table.keyField)
    : undefined;
  const { data, status } = resolveCollectionSnapshot(table);
  if (!key || status !== "success" || !data.length) return undefined;
  const { empty, counts } = keyCountsOf(data, key.key);
  const shared = sharedKeys(counts);
  // (An API's rows are the ones received — the server's whole table is not proven by them.)
  return { empty, shared, received: !table.useMockData };
}

/**
 * ADR-347 Decision 3 — the fields a reference may find its target's rows by: the target's plain
 * fields (no computed · rollup · limit field, no reference field), the declared key first marked
 * `declared`, each with the values more than one received row holds (`shared`). `initial` = the
 * field a new reference takes: the declared key, else `id`, else the first choice.
 */
export function referenceKeyChoices(target: DataTable): {
  readonly initial: string | undefined;
  readonly choices: readonly {
    readonly id: string;
    readonly key: string;
    readonly declared: boolean;
    readonly shared: number;
  }[];
} {
  const { data, status } = resolveCollectionSnapshot(target);
  const rows = status === "success" ? data : [];
  const plain = plainKeyFields(target);
  const choices = plain
    .map((field) => ({
      id: field.id!,
      key: field.key,
      declared: field.id === target.keyField,
      shared: sharedKeys(keyCountsOf(rows, field.key).counts),
    }))
    .sort((a, b) => Number(b.declared) - Number(a.declared));
  return { initial: referenceKeyInitial(target), choices };
}

const plainKeyFields = (target: DataTable) =>
  target.schema.filter(
    (field) => !!field.id && !isDerivedField(field) && !fieldReferenceOf(field),
  );

/** The field a new reference to `target` takes (`referenceKeyChoices` `initial`) — the schema alone. */
export function referenceKeyInitial(target: DataTable): string | undefined {
  const plain = plainKeyFields(target);
  return (
    plain.find((field) => field.id === target.keyField)?.id ??
    plain.find((field) => field.key === "id")?.id ??
    plain[0]?.id
  );
}

export interface CellCoord {
  rowIndex: number;
  key: string;
}

export interface EditingState extends CellCoord {
  kind: CellEditorKind;
  initialDraft?: string;
}

export type CommitMove = "down" | "up" | "right" | "left" | "none";

export interface DataGridProps {
  table: DataTable;
  /** false = Virtualizer 없이 (jsdom 테스트 — 뷰포트 크기가 0 이라 가상 행이 안 그려진다) */
  virtualized?: boolean;
}

export function cellId(coord: CellCoord): string {
  return `${coord.rowIndex}:${coord.key}`;
}

export function coordOf(el: Element | null): CellCoord | null {
  const cell = el?.closest<HTMLElement>("[data-row-index][data-field-key]");
  if (!cell) return null;
  const rowIndex = Number(cell.dataset.rowIndex);
  const key = cell.dataset.fieldKey ?? "";
  return Number.isInteger(rowIndex) && key !== "" ? { rowIndex, key } : null;
}

export function nextRowId(
  rows: readonly Record<string, unknown>[],
  type: string,
) {
  if (type === "number") {
    let max = 0;
    for (const row of rows) {
      const v = row.id;
      if (typeof v === "number" && v > max) max = v;
    }
    return max + 1;
  }
  // Past the row count and every `row_N` in use: deleting a row must not hand out an id again.
  const ids = new Set(rows.map((row) => String(row.id)));
  let n = rows.length;
  for (const id of ids) {
    const match = /^row_(\d+)$/.exec(id);
    if (match) n = Math.max(n, Number(match[1]));
  }
  do n += 1;
  while (ids.has(`row_${n}`));
  return `row_${n}`;
}

// ============================================
// 열 헤더 — 타입 아이콘 · 라벨 (클릭 = 패널, 더블클릭/F2 = 인라인 rename) · ⌄ (hover 로 드러남)
// ============================================

export interface ColumnHeadProps {
  field: DataField;
  labelId: string;
  renaming: boolean;
  t: (
    key: string,
    params?: Record<string, string | number | boolean>,
  ) => string;
  /** ADR-288 — the column's editor is a popover under the head; it needs the table's data. */
  table: DataTable;
  onStartRename: () => void;
  onCancelRename: () => void;
  onCommitRename: (raw: string) => void;
  /** The column ⌄ menu (Supabase 어법) — a view sort on this column, or none. */
  sortDirection: "ascending" | "descending" | null;
  onSort: (direction: "ascending" | "descending" | null) => void;
  /** Frozen = pinned to the left edge while the grid scrolls sideways (view state). */
  frozen: boolean;
  onToggleFreeze: () => void;
}

export interface ColumnRenameInputProps {
  columnKey: string;
  label: string;
  onCommit: (raw: string) => void;
  onCancel: () => void;
}

// ============================================
// 셀
// ============================================

export interface DataGridCellProps {
  provenance?: import("../../../../../../../packages/shared/src/collections/cellProvenance").CellProvenance;
  rowIndex: number;
  field: DataField;
  /** `value` 라는 이름은 못 쓴다 — RAC Collection 이 렌더한 요소에 `value={item}` 을 덮어쓴다 */
  cellValue: unknown;
  headerId: string;
  editing: EditingState | null;
  invalid: boolean;
  onStartEdit: (coord: CellCoord, initialDraft?: string) => void;
  onCommit: (
    coord: CellCoord,
    raw: string,
    move: CommitMove,
  ) => Promise<boolean>;
  onCancel: (focus: CellCoord | null) => void;
  /** Pinned column (`"last"` = the pinned group's right edge). */
  frozen?: "true" | "last";
  /** ADR-291 — a computed cell whose formula failed on this row (the error's name). */
  formulaError?: string;
  hint: (
    key: string,
    params?: Record<string, string | number | boolean>,
  ) => string;
}

export interface CellEditorProps {
  coord: CellCoord;
  field: DataField;
  original: string;
  headerId: string;
  onCommit: (
    coord: CellCoord,
    raw: string,
    move: CommitMove,
  ) => Promise<boolean>;
  onCancel: (focus: CellCoord | null) => void;
}
