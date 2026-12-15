import type { FieldEncoding } from "./intake/encoding";
import type {
  CatalogDataField,
  CatalogFieldLimit,
  CatalogFieldLimitPart,
  CatalogFieldRollup,
  CollectionPeriod,
} from "../catalog/document/types";
import {
  registerFieldIds,
  resolveFieldRef,
  resolveTextSourceText,
} from "@composition/rendering";
import { resolveCollectionSnapshot } from "./collectionSnapshot";
import { normalizeDataBinding } from "./normalizeDataBinding";
import { resolveBoundCollection, resolveField } from "./resolveBoundCollection";
/**
 * collection items 단일 계약 (ADR-912 영역 B 연장) — DOM wrapper / Skia projector 공통 source.
 *
 * **배경**: collection items 의 source(static props.items / dataBinding / collections / fallback)가
 * DOM(wrapper 별 `useCollectionData` + ad-hoc 정적 items 분기)과 Skia(`getFlatProjectionRows`)에서
 * 분산 처리되어, 같은 데이터가 두 경로에서 다르게 흐른다(TagGroup `9e84c2707` items 누락 버그의 근원).
 *
 * **본 모듈**: 기존 builder `collectionRowProjectionModel.ts`(import 0 순수 함수)를 `packages/shared`
 * 로 hoist 하여, DOM wrapper(shared)와 Skia projector(builder)가 **동일 row normalizer** 를 소비한다.
 * builder 의 기존 2 경로(`components/collection/` + `components/listbox/`)는 본 모듈을 재export 하는
 * thin alias 로 유지(BC 0, ADR-912 C1 hoist 선례).
 *
 * **계약 분리 (설계 §2-D)**:
 * - `resolveCollectionItems(input)` — **동기 순수 함수**. raw source → `CollectionProjectionRow[]` 정규화
 *   + `sourceKind` 판정. Skia projector 는 canonical props + collections snapshot 을 넘겨 직접 호출.
 * - DOM wrapper 는 직접 호출 금지(shared/service 경계). `useResolvedCollectionItems` hook adapter
 *   (별도 파일, Task 2-A)가 `useCollectionData` 로 async/dataTable 을 해소한 뒤 본 함수로 통과.
 *
 * **RAC 정합**: RAC 가 "collection data source" ↔ "item render adapter" 를 분리하듯, 본 계약은
 * source 통합만 담당하고 render adapt(JSX children / items+render fn / `<Collection>`)는 wrapper.
 *
 * **family 무관 = generic**: readDataBindingRows(collections/dataBinding 3경로) +
 *   readStringField(고정 필드 휴리스틱) + getItem*(Key/Label/Description/Icon/Value/Disabled).
 * **family 차이 = getRows 구현**: ListBox=flat row / GridList=section flatten(kind 분기) /
 *   Table=cell 차원(2D 직교). 차이는 caller 의 getRows 가 흡수, 본 모듈은 공통 primitive 만.
 */

export const COLLECTION_ROW_PROJECTION_WINDOW_LIMIT = 100;

/**
 * ADR-150 A2: 가상화 window 의 viewport 상/하 여유 행 수(overscan).
 * 스크롤 시 window 경계 바로 밖 행을 미리 투영해 빈 영역 노출을 방지한다.
 */
export const DEFAULT_COLLECTION_OVERSCAN = 6;

/**
 * ADR-150 A2: scrollOffset 기반 투영 window — 절대 index `[startIndex, endIndex)`.
 * draw tree 와 hit tree 가 **동일 window** 를 공유하는 단일 소스(R2).
 */
export interface CollectionWindow {
  /** inclusive, >= 0 */
  startIndex: number;
  /** exclusive, <= totalRows */
  endIndex: number;
}

export interface CollectionWindowInput {
  /** window 전 원본 행 전체 수. */
  totalRows: number;
  /** 컨테이너 수직 스크롤 위치(px). */
  scrollTop: number;
  /** 컨테이너 가시 높이(px). */
  viewportHeight: number;
  /** 측정된 template 행 높이(px). `<=0` 이면 측정 실패로 간주 → legacy cap fallback. */
  rowHeight: number;
  /** viewport 상/하 여유 행 수 (기본 `DEFAULT_COLLECTION_OVERSCAN`). */
  overscan?: number;
}

/**
 * ADR-150 A2 (ListBox 선행 proof): scrollOffset + 측정 row height 로 투영 window 산출.
 *
 * window 는 정수 row 경계로 quantize 되므로 overscan slack 안의 스크롤은 window 를 바꾸지
 * 않는다 — scene rebuild 를 row 경계 이동 시점으로만 국한한다(pointer/scroll hot path 무회귀).
 * draw/hit 두 경로가 각자 계산하면 클릭 오배정/유령 row 가 생기므로 본 함수가 단일 소스(R2).
 *
 * `rowHeight<=0`(측정 실패) → legacy 정적 cap `[0, min(total, LIMIT))` 로 격하(R5) —
 * 측정 실패가 대용량 전량 투영으로 폭발하지 않게 한다.
 */
export function resolveCollectionWindow(
  input: CollectionWindowInput,
): CollectionWindow {
  const { totalRows, scrollTop, viewportHeight, rowHeight } = input;
  if (totalRows <= 0) return { startIndex: 0, endIndex: 0 };
  if (rowHeight <= 0) {
    return {
      startIndex: 0,
      endIndex: Math.min(totalRows, COLLECTION_ROW_PROJECTION_WINDOW_LIMIT),
    };
  }
  const overscan = input.overscan ?? DEFAULT_COLLECTION_OVERSCAN;
  const firstVisible = Math.max(0, Math.floor(scrollTop / rowHeight));
  const visibleCount = Math.max(0, Math.ceil(viewportHeight / rowHeight));
  const startIndex = Math.max(0, firstVisible - overscan);
  const endIndex = Math.min(totalRows, firstVisible + visibleCount + overscan);
  return { startIndex, endIndex };
}

/**
 * `number | CollectionWindow` → clamp 된 `[start, end)` 슬라이스 경계.
 * number(legacy cap) 은 `[0, min(limit, total))`, window 는 절대 index 를 total 로 클램프.
 */
function resolveSliceBounds(
  window: number | CollectionWindow,
  total: number,
): { start: number; end: number } {
  if (typeof window === "number") {
    return { start: 0, end: Math.min(Math.max(0, window), total) };
  }
  const start = Math.max(0, Math.min(window.startIndex, total));
  const end = Math.max(start, Math.min(window.endIndex, total));
  return { start, end };
}

/**
 * collections/dataBinding/props.items → window 전 원본 행 배열(정규화 전).
 * `getFlatProjectionRows` / `resolveCollectionItems` 가 source 선택 + totalRows 산출에 공유.
 */
function readSourceRows(
  input: Record<string, unknown> | CollectionProjectionRowsInput | undefined,
): unknown[] {
  const props = isProjectionRowsInput(input) ? input.props : input;
  const dataBindingRows = isProjectionRowsInput(input)
    ? readDataBindingRows(input.dataBinding, input.collections)
    : [];
  if (isProjectionRowsInput(input) && input.dataBinding) return dataBindingRows;
  return Array.isArray(props?.items) ? props.items : [];
}

/**
 * collection data source (collections store entry). dataTable/static/collection 바인딩의
 * row 데이터 출처. ListBox/GridList/Table 공통.
 */
export type CollectionDataSource = {
  actions?: readonly import("./businessAction").BusinessAction[];
  status?: "idle" | "loading" | "success" | "error";
  error?: string | null;
  id?: string;
  mockData?: Record<string, unknown>[];
  name?: string;
  /** ADR-152 Phase 1b: `{#id}` 템플릿 · 차트 `#id` 참조를 위해 resolve 시 색인에 등록. */
  schema?: readonly ({
    id?: string;
    key: string;
    type?: string;
    /** ADR-284 — a reference field's target (`DataField.reference`). */
    reference?: { collectionId: string; keyField: string };
    /** ADR-291 — a computed field's formula (over field ids). */
    formula?: string;
    /** ADR-343 — a related-rows aggregate (derived like a formula). */
    rollup?: CatalogFieldRollup;
    limit?: CatalogFieldLimit;
    limitPart?: CatalogFieldLimitPart;
    /** ADR-313 — how the source carries the field in JSON. */
    encoding?: FieldEncoding;
  } & CatalogFieldMeaning)[];
  runtimeData?: Record<string, unknown>[];
  /**
   * ADR-338 — the rows a reference field pointing here finds its target in, where the collection's
   * own are part of the data (a server's page · a search's answer). `rows` absent = not here yet;
   * `partial` = not every row came (a key found in none of them is not a gone one).
   */
  referenceRows?: { rows?: readonly unknown[]; partial?: boolean };
  useMockData?: boolean;
  /** ADR-313 Decision 6 — the key field's id: an item's key after the binding's `fieldMap.value`. */
  keyField?: string;
  /** ADR-341 Decision 3 — the field (its id) that names a row. */
  titleField?: string;
  /** ADR-343 Decision 4 — the periods (a view's period condition names one). */
  periods?: readonly CollectionPeriod[];
};
/** ADR-341 — the meaning keys a schema field carries (`CatalogDataField`). */
type CatalogFieldMeaning = Pick<
  CatalogDataField,
  | "options"
  | "numberFormat"
  | "unit"
  | "aggregate"
  | "role"
  | "visibility"
  | "filterable"
  | "titleField"
>;

/**
 * collection projected row (ListBoxProjectionRow 일반화).
 *
 * `kind` discriminator: `item`=데이터 행/카드 / `section`=GridList section header(props.items mode 한정).
 * `header`=section 제목(kind:'section' 일 때). 나머지 필드는 item 의 fixed-field 추출값.
 */
export type CollectionProjectionRow = {
  /** ADR-912 C1: GridList section flatten 용. ListBox 는 항상 'item'. */
  kind: "item" | "section";
  /** section header 텍스트 (kind:'section' 일 때만). */
  header?: string;
  description: string | null;
  /** ADR-147: icon slot — lucide icon name (data row field) 또는 null. */
  icon: string | null;
  /**
   * avatar slot — 이미지 URL (data row field) 또는 null (2026-08-21). icon 과 **같은 좌측
   * 슬롯**이라 소비자는 avatar 를 우선한다. 값이 이미지 참조로 읽힐 때만 채워진다
   * (glyph 이름은 icon slot 이 가져감 — `getItemAvatar` / `getItemIcon`).
   */
  avatar: string | null;
  isDisabled: boolean;
  item: unknown;
  itemKey: string;
  label: string;
  rowIndex: number;
  value: string | null;
};

export type CollectionProjectionRowsInput = {
  collections?: readonly CollectionDataSource[];
  dataBinding?: unknown;
  props?: Record<string, unknown>;
};

/**
 * collection source 의 정규화 결과 — DOM wrapper / Skia projector 공통 소비 (설계 §2-C).
 *
 * `sourceKind` 는 render adapter 가 분기 없이 동일 처리하되, 디버깅 보조용.
 * 편집 대상 변환은 본 계약에 포함하지 않는다 — 데이터 행 편집은 템플릿 origin 편집으로 한다
 * (ADR-150 A3', builder `resolveDataRowOriginTarget`).
 */
export interface ResolvedCollectionItems {
  /** 정규화된 item 행 (kind:'item'|'section'). window 적용 시 window 슬라이스만. */
  rows: CollectionProjectionRow[];
  /** source 판정 — 어느 경로에서 rows 가 나왔는지. */
  sourceKind:
    "static-items" | "dataBinding" | "collection" | "fallback" | "empty";
  /** ADR-150 A2: window 적용 전 원본 행 전체 수 (총 content height / scrollbar 산출용). */
  totalRows: number;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function readArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function isProjectionRowsInput(
  value: Record<string, unknown> | CollectionProjectionRowsInput | undefined,
): value is CollectionProjectionRowsInput {
  if (!isRecord(value)) return false;
  return "props" in value || "dataBinding" in value || "collections" in value;
}

/**
 * dataBinding → row 배열. dataTable/static/collection 3경로 (ListBox/GridList/Table 공통).
 * collections store 에서 mockData/runtimeData 선택.
 */
export function readDataBindingRows(
  rawDataBinding: unknown,
  collections: readonly CollectionDataSource[] = [],
): unknown[] {
  // ADR-152 Phase 5: legacy collection 참조 → v2 (DOM useCollectionData 와 같은 normalize)
  const dataBinding = normalizeDataBinding(rawDataBinding);
  if (!isRecord(dataBinding)) return [];

  if (
    dataBinding.source === "dataTable" &&
    typeof dataBinding.name === "string"
  ) {
    const table = resolveBoundCollection(dataBinding, collections);
    if (!table) return [];
    // 렌더용 resolve 지점 — 템플릿 `{#id}` · 차트 `#id` 가 읽을 id → key 색인 등록.
    registerFieldIds(table.schema);
    return resolveCollectionSnapshot(table).data;
  }

  if (dataBinding.type === "collection") {
    const config = isRecord(dataBinding.config) ? dataBinding.config : {};
    if (dataBinding.source === "static") {
      const data = readArray(config.data);
      return data.length > 0 ? data : readArray(config.items);
    }
    const runtimeData = readArray(config.runtimeData);
    if (runtimeData.length > 0) return runtimeData;
  }

  return [];
}

/**
 * ADR-152 Phase 3 — 바인딩 `fieldMap` 의 역할별 **행 key** (id 를 key 로 푼 뒤).
 * `value` = item key/value 컬럼 (선택 키 · `{value}`). label · description · 그림 칸 (Icon
 * `iconName` · Avatar `src`) 은 행 template 의 `{field}` 가 정본이라 없다 (icon 역할은
 * 2026-10-24 삭제 — 항목 필드 절이 모든 컬렉션의 그림 칸을 연결한다). 미지정 역할은 기존 고정
 * 필드 휴리스틱 그대로.
 */
export interface CollectionFieldRoles {
  value?: string;
  /** `useTreeData.getChildren` — the field holding an item's child items (a bound Tree's levels). */
  children?: string;
  /** Flat Tree rows: the field containing the parent item's value/key (null for roots). */
  parentId?: string;
  /**
   * ADR-342 §4.3 — the field saying a row has child rows (a boolean): a server that answers a
   * parent's children says which rows to ask. Read by the tree whose children it answers.
   */
  hasChildren?: string;
  /**
   * ADR-341 Decision 3 — the field an item without a label role is named by: the collection's
   * declared `titleField` only (an undeclared table keeps `getItemLabel`'s order — HC6).
   */
  label?: string;
}

const FIELD_ROLE_KEYS = [
  "value",
  "children",
  "parentId",
  "hasChildren",
] as const;

/**
 * `dataBinding.fieldMap` (fieldId · v1 key) → 행 key. `schema` 가 있으면 `resolveField`
 * (id → key fallback), 없으면 렌더 resolve 지점이 등록한 id 색인 (`resolveFieldRef`) —
 * 둘 다 miss 면 값 자체를 key 로 본다 (v1 key 저장값). fieldMap 이 없거나 비면 undefined.
 *
 * Skia (`getFlatProjectionRows`) 와 DOM (`useResolvedCollectionItems` · 렌더러 보간) 이
 * 같은 함수를 지나야 한 바인딩이 두 leg 에서 같은 컬럼을 읽는다 (G2).
 */
export function resolveFieldRoles(
  dataBinding: unknown,
  schema?: readonly { id?: string; key: string }[],
  keyField?: string,
  /** ADR-341 Decision 3 — the collection's declared title field (its id). */
  titleField?: string,
): CollectionFieldRoles | undefined {
  if (!isRecord(dataBinding)) return undefined;
  // (ADR-313 Decision 6 — an item's key: the binding's `fieldMap.value` → the collection's key field.)
  const keyName = keyField
    ? schema?.find((field) => field.id === keyField)?.key
    : undefined;
  const labelName = titleField
    ? schema?.find((field) => field.id === titleField)?.key
    : undefined;
  const withLabel = (
    roles: CollectionFieldRoles | undefined,
  ): CollectionFieldRoles | undefined =>
    labelName === undefined ? roles : { ...roles, label: labelName };
  if (!isRecord(dataBinding.fieldMap))
    return withLabel(keyName !== undefined ? { value: keyName } : undefined);
  const fieldMap = dataBinding.fieldMap;
  const roles: CollectionFieldRoles = {};
  for (const role of FIELD_ROLE_KEYS) {
    const ref = fieldMap[role];
    if (typeof ref !== "string" || ref.length === 0) continue;
    const key = schema
      ? (resolveField(schema, ref)?.key ?? ref)
      : (resolveFieldRef(`#${ref}`) ?? ref);
    roles[role] = key;
  }
  if (roles.value === undefined && keyName !== undefined) roles.value = keyName;
  return withLabel(
    roles.value !== undefined ||
      roles.children !== undefined ||
      roles.parentId !== undefined
      ? roles
      : undefined,
  );
}

/** binding + collections (Skia 입력) 에서 roles — schema 는 resolve 한 table 의 것. */
function resolveInputFieldRoles(
  input: Record<string, unknown> | CollectionProjectionRowsInput | undefined,
): CollectionFieldRoles | undefined {
  if (!isProjectionRowsInput(input) || !isRecord(input.dataBinding))
    return undefined;
  const table = resolveBoundCollection(
    input.dataBinding,
    input.collections ?? [],
  );
  return resolveFieldRoles(
    input.dataBinding,
    table?.schema,
    table?.keyField,
    table?.titleField,
  );
}

/** 고정 필드 우선순위로 string 값 추출 (number 는 String 변환). */
export function readStringField(
  item: Record<string, unknown>,
  keys: readonly string[],
): string | null {
  for (const key of keys) {
    const value = item[key];
    if (typeof value === "string" && value.length > 0) return value;
    if (typeof value === "number") return String(value);
  }
  return null;
}

export function getItemKey(
  item: unknown,
  index: number,
  roles?: CollectionFieldRoles,
): string {
  if (isRecord(item)) {
    return (
      (roles?.value ? readStringField(item, [roles.value]) : null) ??
      readStringField(item, ["id", "key", "value"]) ??
      `row-${index + 1}`
    );
  }
  return `row-${index + 1}`;
}

export function getItemLabel(
  item: unknown,
  itemKey: string,
  index: number,
): string {
  if (isRecord(item)) {
    return (
      readStringField(item, [
        "label",
        "textValue",
        "children",
        "name",
        "title",
        "value",
      ]) ?? itemKey
    );
  }
  if (typeof item === "string" && item.length > 0) return item;
  return itemKey || `Row ${index + 1}`;
}

export function getItemDescription(item: unknown): string | null {
  if (!isRecord(item)) return null;
  return readStringField(item, ["description", "subtitle", "detail"]);
}

/**
 * 이미지 **참조**로 읽히는 문자열인가 — lucide glyph 이름과 구분하는 판정 (2026-08-21).
 *
 * glyph 이름(`star`, `chevron-right`)에는 경로 구분자도 확장자도 없다. 반대로 URL/경로
 * (`https://…`, `/img/a.png`, `data:image/…`)는 아이콘 이름일 수 없다. 이 구분이 없으면
 * `avatar` 필드에 든 URL 이 icon slot 으로 흘러가 **아무것도 렌더되지 않는 채** 아이콘
 * 폭만 예약된다(기존 동작).
 */
function isImageReference(value: string): boolean {
  if (/^(https?:|data:|blob:)/i.test(value)) return true;
  if (value.includes("/")) return true;
  return /\.(png|jpe?g|gif|webp|svg|avif|bmp|ico)$/i.test(value);
}

/**
 * ADR-147: icon slot 값 — data row field 에서 lucide icon name 추출.
 * label/description 와 동일한 fixed-field 휴리스틱.
 *
 * 2026-08-21: `avatar`/`image` 키는 아이콘 이름 fallback 으로 남기되, 값이 이미지 참조면
 * icon 이 아니라 **avatar slot** 으로 간다(`getItemAvatar`) — 한 값이 두 slot 에 동시에
 * 잡히면 chip 좌측 슬롯 판정과 폭이 어긋난다.
 */
export function getItemIcon(item: unknown): string | null {
  if (!isRecord(item)) return null;
  const raw = readStringField(item, ["icon", "iconName", "avatar", "image"]);
  if (raw == null) return null;
  return isImageReference(raw) ? null : raw;
}

/**
 * avatar slot 값 — data row field 에서 **이미지 URL** 추출 (2026-08-21).
 *
 * icon slot 과 같은 좌측 슬롯을 공유하며(소비자에서 avatar 우선), 값이 이미지 참조로
 * 읽힐 때만 채워진다. glyph 이름이 들어 있으면 여기선 null 이고 icon slot 이 가져간다.
 */
export function getItemAvatar(item: unknown): string | null {
  if (!isRecord(item)) return null;
  const raw = readStringField(item, [
    "avatar",
    "avatarUrl",
    "image",
    "imageUrl",
    "picture",
  ]);
  if (raw == null) return null;
  return isImageReference(raw) ? raw : null;
}

export function getItemValue(
  item: unknown,
  roles?: CollectionFieldRoles,
): string | null {
  if (!isRecord(item)) return null;
  return (
    (roles?.value ? readStringField(item, [roles.value]) : null) ??
    readStringField(item, ["value", "id", "key"])
  );
}

export function getItemDisabled(item: unknown): boolean {
  if (!isRecord(item)) return false;
  return item.isDisabled === true || item.disabled === true;
}

/**
 * data row 1개 → CollectionProjectionRow(kind:'item'). ListBox/GridList item 공통 변환.
 * section 분기는 caller(getGridListProjectionRows)가 kind:'section' 으로 별도 emit.
 */
export function toItemProjectionRow(
  item: unknown,
  rowIndex: number,
  roles?: CollectionFieldRoles,
): CollectionProjectionRow {
  const itemKey = getItemKey(item, rowIndex, roles);
  return {
    kind: "item",
    avatar: getItemAvatar(item),
    description: getItemDescription(item),
    icon: getItemIcon(item),
    isDisabled: getItemDisabled(item),
    item,
    itemKey,
    label:
      (roles?.label && isRecord(item)
        ? readStringField(item, [roles.label])
        : null) ?? getItemLabel(item, itemKey, rowIndex),
    rowIndex,
    value: getItemValue(item, roles),
  };
}

export interface CollectionTreeRow {
  row: CollectionProjectionRow;
  children: CollectionTreeRow[];
  /** This row belongs to a component whose parent chain contains a cycle. */
  cyclic?: true;
}
export type CollectionTreeRows = CollectionTreeRow[] & {
  readonly cycles?: readonly (readonly string[])[];
};

/**
 * Flat adjacency-list rows → tree rows for both the catalog projector and the direct Tree wrapper.
 * Source order is sibling order. Missing/ambiguous parents and cycles stay visible as roots.
 */
export function parentRowsToTree(
  rows: readonly CollectionProjectionRow[],
  parentField: string,
): CollectionTreeRows {
  const nodes: CollectionTreeRow[] = rows.map((row) => ({ row, children: [] }));
  const counts = new Map<string, number>();
  for (const row of rows)
    counts.set(row.itemKey, (counts.get(row.itemKey) ?? 0) + 1);
  const byKey = new Map<string, CollectionTreeRow>();
  for (const node of nodes)
    if (counts.get(node.row.itemKey) === 1) byKey.set(node.row.itemKey, node);

  const parentOf = new Map<CollectionTreeRow, CollectionTreeRow>();
  for (const node of nodes) {
    const item = node.row.item;
    if (!isRecord(item)) continue;
    const value = item[parentField];
    if (typeof value !== "string" && typeof value !== "number") continue;
    const key = String(value);
    if (!key) continue;
    const parent = byKey.get(key);
    if (parent) parentOf.set(node, parent);
  }

  // Break one edge per cycle. Walk parent chains iteratively so deep trees stay stack-safe.
  const cycles: string[][] = [];
  const settled = new Set<CollectionTreeRow>();
  for (const node of nodes) {
    if (settled.has(node)) continue;
    const path: CollectionTreeRow[] = [];
    const position = new Map<CollectionTreeRow, number>();
    let current: CollectionTreeRow | undefined = node;
    while (current && !settled.has(current) && !position.has(current)) {
      position.set(current, path.length);
      path.push(current);
      current = parentOf.get(current);
    }
    if (current && position.has(current)) {
      const cycle = path.slice(position.get(current)!);
      cycles.push([...cycle, current].map((node) => node.row.itemKey));
      path.forEach((node) => {
        node.cyclic = true;
      });
      parentOf.delete(current);
    } else if (current?.cyclic) {
      path.forEach((node) => {
        node.cyclic = true;
      });
    }
    path.forEach((item) => settled.add(item));
  }

  const roots: CollectionTreeRow[] = [];
  for (const node of nodes) {
    const parent = parentOf.get(node);
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  return cycles.length ? Object.assign(roots, { cycles }) : roots;
}

/**
 * collections/dataBinding/props.items → flat item row 배열 (kind:'item' 만, section 없음).
 * ListBox getRows 정본. GridList 는 본 함수 대신 getGridListProjectionRows(section 분기) 사용.
 *
 * `window`: `number`(legacy 정적 cap — `[0, limit)`) 또는 `CollectionWindow`(ADR-150 A2
 * scrollOffset 기반 절대 index `[startIndex, endIndex)`). window 슬라이스여도 각 행의
 * `rowIndex` 는 **절대 index**(post-slice 0 이 아님)로 보존 — selection·위치 offset 정합.
 */
export function getFlatProjectionRows(
  input: Record<string, unknown> | CollectionProjectionRowsInput | undefined,
  window: number | CollectionWindow = COLLECTION_ROW_PROJECTION_WINDOW_LIMIT,
): CollectionProjectionRow[] {
  const sourceRows = readSourceRows(input);
  const { start, end } = resolveSliceBounds(window, sourceRows.length);
  // ADR-152 Phase 3: fieldMap 역할 — DOM `useResolvedCollectionItems` 와 같은 resolver.
  const roles = resolveInputFieldRoles(input);
  return sourceRows
    .slice(start, end)
    .map((item, i) => toItemProjectionRow(item, start + i, roles));
}

/**
 * 단일 계약 진입점 (설계 §2-C) — flat rows + sourceKind 판정.
 *
 * `getFlatProjectionRows` 가 rows 를 산출하고, 본 함수는 어느 source 에서 나왔는지를 추가 판정한다.
 * 판정 우선순위는 `getFlatProjectionRows` 의 source 선택과 동일(dataBinding 우선 → props.items).
 * `dataBinding` 의 dataTable/collection 세부 구분은 `sourceKind` 로 노출(write 라우팅 보조).
 *
 * **순수 함수**: DOM wrapper 직접 호출 금지(§2-D). Skia projector + `useResolvedCollectionItems`
 * hook adapter 만 호출한다.
 */
export function resolveCollectionItems(
  input: Record<string, unknown> | CollectionProjectionRowsInput | undefined,
  window: number | CollectionWindow = COLLECTION_ROW_PROJECTION_WINDOW_LIMIT,
): ResolvedCollectionItems {
  const props = isProjectionRowsInput(input) ? input.props : input;

  let sourceKind: ResolvedCollectionItems["sourceKind"];
  if (isProjectionRowsInput(input) && input.dataBinding) {
    // dataTable/static/collection 세부 — readDataBindingRows 와 동일 판정 로직.
    const dataBinding = isProjectionRowsInput(input) ? input.dataBinding : null;
    sourceKind =
      isRecord(dataBinding) && dataBinding.source === "dataTable"
        ? "collection"
        : "dataBinding";
  } else if (Array.isArray(props?.items) && props.items.length > 0) {
    sourceKind = "static-items";
  } else {
    sourceKind = "empty";
  }

  // totalRows 는 window 전 원본 전체 수 (readSourceRows 와 동일 source 선택).
  const totalRows = readSourceRows(input).length;

  return {
    rows: getFlatProjectionRows(input, window),
    sourceKind,
    totalRows,
  };
}

/**
 * ADR-157: 샘플 투영 밖 나머지 행 메타 — hatch placeholder 높이 산출용.
 *
 * `hiddenRows` = `totalRows − projectedRows` (음수 클램프), `hiddenHeight` = `hiddenRows × rowHeight`.
 * `rowHeight` 는 **caller 주입** — shared 층은 template style 측정 행 높이를 모른다(Layer D resolver
 * `resolveListBoxItemRowHeightFromStyle` 는 builder/specs 소재). scene projector 와 layout
 * `calculateContentHeight` 가 동일 rowHeight resolver 산출값을 주입해야 hatch 높이 ↔ 컨테이너 높이가
 * 정합한다(ADR-907 Layer D 계약, R2). `hiddenRows ≤ 0`(전량 투영 / 비-데이터 collection) → `null`.
 */
export interface CollectionRemainder {
  /** 샘플 window 밖 숨은 행 수 (>0). */
  hiddenRows: number;
  /** 숨은 행 영역의 픽셀 높이 = `hiddenRows × rowHeight` (>=0). */
  hiddenHeight: number;
}

export function resolveCollectionRemainder(
  totalRows: number,
  projectedRows: number,
  rowHeight: number,
): CollectionRemainder | null {
  const hiddenRows = Math.max(0, totalRows - Math.max(0, projectedRows));
  if (hiddenRows <= 0) return null;
  return { hiddenRows, hiddenHeight: hiddenRows * Math.max(0, rowHeight) };
}

// ── 2D collection (Table) — ADR-912 단계 4 C1 ──────────────────────────────
//
// Table 은 flat row(label/description) 가 아니라 columns × rows 2D grid 다. flat 모델과
// **직교**(같은 readDataBindingRows source 를 공유하되 cell 차원만 추가) → BC 0.
// 차이는 본 getTableProjectionRows 가 흡수, 공통 primitive(readDataBindingRows)는 재사용.

/** Table column 정의 (Table.spec TableColumn 동형 — id/label/width). */
export type TableColumnDef = {
  id: string;
  label: string;
  width: number;
};

/**
 * Table projected row(2D). flat row 와 달리 `cells`(columnId→string 값) + `isHeader` 차원을 가진다.
 *
 * `kind:'header'`=컬럼 헤더 행(데이터 무관, label 사용) / `kind:'data'`=데이터 행(cells 사용).
 * `rowIndex` 는 data 행 인덱스(header 는 -1) — striped(짝수/홀수) + selected 시각의 SSOT.
 */
export type TableProjectionRow = {
  kind: "header" | "data";
  /** columnId → 셀 텍스트. header 행은 빈 객체(컬럼 label 은 column.label 에서). */
  cells: Record<string, string>;
  /**
   * columnId → 셀 raw 값 (ADR-159 P5). array/object 필드의 컴포넌트 placeholder
   * 판정(classifyTableCellDisplay) 소스 — `cells` 문자열 축은 BC 로 불변 유지.
   * header 행은 빈 객체.
   */
  rawCells: Record<string, unknown>;
  isSelected: boolean;
  rowIndex: number;
  rowKey: string;
};

// NOTE (2026-06-22): TABLE_DEFAULT_COLUMNS / TABLE_DEFAULT_ROWS (Name/Email/Role +
// John/Jane/Bob 3행) 샘플 fallback 은 제거됨. reference 컴포넌트
// (RAC starter upstream `Table.tsx`)는 columns/items 가 비면 빈 테이블을
// 그대로 그릴 뿐 샘플을 주입하지 않는다 (renderEmptyState 도 Table 엔 미사용).
// CSS preview Table (Table.tsx) 도 빈 데이터 시 빈 테이블을 그리므로, Skia 만 샘플
// 3행을 그리는 것은 reference 위반 + CSS↔Skia 시각 비대칭이었다. fallback 을 빈 배열로
// 두면 resolveDataBoundTableProjection (canvasSceneNode.ts:868) 의 "data 행 0개 →
// null → standalone render.shapes 유지" gating 이 부활하여 양 경로가 빈 테이블로 정합된다.

/** props.columns(TableColumn[]) → TableColumnDef[]. 없으면 빈 배열 (reference 정합 — 샘플 미주입). */
export function readTableColumns(
  props: Record<string, unknown> | undefined,
): TableColumnDef[] {
  const raw = props?.columns;
  if (Array.isArray(raw) && raw.length > 0) {
    return raw.map((col, index) => {
      const record = isRecord(col) ? col : {};
      const id =
        typeof record.id === "string" && record.id.length > 0
          ? record.id
          : `col-${index + 1}`;
      const label =
        typeof record.label === "string" && record.label.length > 0
          ? record.label
          : id;
      const width =
        typeof record.width === "number" && record.width > 0
          ? record.width
          : 100;
      return { id, label, width };
    });
  }
  return [];
}

// ── ADR-241 Phase 1 — 열 원천 = Column 요소 (두 leg 한 reader) ─────────────────────

/** Column 요소 폭 기본값 — Preview TanStack `size` 기본값과 같은 상수. */
export const TABLE_COLUMN_DEFAULT_WIDTH = 150;
/** TanStack `defaultColumnSizing.minSize` — Column 에 `minWidth` 가 없을 때의 하한 (columnDef `minSize: undefined` 는 이 값으로 떨어진다). */
export const TABLE_COLUMN_MIN_WIDTH_FLOOR = 20;

export type TableColumnElementLike = {
  id?: string;
  deleted?: boolean;
  props?: Record<string, unknown>;
};

/**
 * ADR-315 Phase 4 — a resolved Column record's authored place among its header's Columns, as its
 * Table's column projection wrote it (`catalog/resolution/tableColumns.ts`). A Column drawn at
 * another place — a column before it hidden · moved — keeps the key of that place: a Column
 * without a name is `column3` wherever it stands. Only the place: the Column's own `key` · label ·
 * `id` are read as they are now (a key edit is not a structure change — the place stays).
 */
export const CATALOG_COLUMN_PLACE_PROP = "_columnPlace";

/** 데이터 필드 key — `key` · 글자 소문자 · `props.id` · `column<자리+1>` 순 (Preview TableRenderer 의 dataKey 규칙). 자리 = 투영이 적은 작성 자리, 없으면 `index`. */
export function resolveTableColumnKey(
  props: Record<string, unknown> | undefined,
  index: number,
): string {
  const key = props?.key;
  if (typeof key === "string" && key.length > 0) return key;
  if (typeof key === "number") return String(key);
  const text = props?.children;
  if (typeof text === "string" && text.length > 0) return text.toLowerCase();
  const id = props?.id;
  if (typeof id === "string" && id.length > 0) return id;
  const place = props?.[CATALOG_COLUMN_PLACE_PROP];
  return catalogDefaultColumnKey(typeof place === "number" ? place : index);
}
/**
 * The key of a Column that names none (no `key`, no label text, no `id`): its place, from 1 — the
 * name the column commands write (`insertTableColumns`). One function for the reader and the
 * commands (ADR-315 Phase 1 — they were `col${index}` and `column${index + 1}`, so a Table state
 * written under one name pointed at no column under the other).
 */
export function catalogDefaultColumnKey(index: number): string {
  return `column${index + 1}`;
}

/** 유효 열 폭 — `clamp(width ?? 150, minWidth ?? 20, maxWidth)` (TanStack `getSize()` 와 같은 값, 리뷰 r1 m1). */
export function resolveTableColumnEffectiveWidth(
  props: Record<string, unknown> | undefined,
): number {
  const num = (value: unknown): number | undefined =>
    typeof value === "number" && Number.isFinite(value) ? value : undefined;
  const width = num(props?.width) ?? TABLE_COLUMN_DEFAULT_WIDTH;
  const min = num(props?.minWidth) ?? TABLE_COLUMN_MIN_WIDTH_FLOOR;
  const max = num(props?.maxWidth) ?? Number.MAX_SAFE_INTEGER;
  return Math.min(Math.max(min, width), max);
}

/**
 * Column 요소 (해석된 TableHeader 의 자식 — instance 상속 · 자기 열 포함) → 열 정의. 삭제 표시 · Column 밖 type 은 건너뛴다.
 * Canvas projection 과 Preview TableRenderer 가 같이 읽는다 (ADR-241 열 원천 통일).
 */
export function readTableColumnElements(
  columns: readonly (TableColumnElementLike & { type?: string })[],
): TableColumnDef[] {
  return columns
    .filter(
      (col) => col.deleted !== true && (col.type ?? "Column") === "Column",
    )
    .map((col, index) => ({
      id: resolveTableColumnKey(col.props, index),
      label: resolveTextSourceText("Column", col.props),
      width: resolveTableColumnEffectiveWidth(col.props),
    }));
}

/**
 * 데이터 행 1개에서 컬럼별 셀 값 추출. row.cells(Table.spec 구조) 우선, 없으면 row 자체를
 * flat record 로 취급(dataBinding/collections 의 평탄 row 와 호환).
 */
function readRowCells(
  item: unknown,
  columns: readonly TableColumnDef[],
): { cells: Record<string, string>; rawCells: Record<string, unknown> } {
  const record = isRecord(item) ? item : {};
  const cellsSource = isRecord(record.cells) ? record.cells : record;
  const cells: Record<string, string> = {};
  const rawCells: Record<string, unknown> = {};
  for (const col of columns) {
    const value = cellsSource[col.id];
    cells[col.id] =
      value == null ? "" : typeof value === "string" ? value : String(value);
    rawCells[col.id] = value;
  }
  return { cells, rawCells };
}

/**
 * collections/dataBinding/props.rows → TableProjectionRow[](header 1행 + data N행) + totalDataRows.
 *
 * data source: readDataBindingRows(flat 와 동일) → cells 차원 부착. props.columns 가 컬럼 차원.
 * `window`: `number`(legacy 정적 cap `[0, limit)`) 또는 `CollectionWindow`(ADR-150 A2 scrollOffset
 * 기반 절대 index `[startIndex, endIndex)`). **header 행은 항상 1개 포함**(window 무관) 하고 window
 * 은 data 행에만 적용된다. 슬라이스여도 각 data 행의 `rowIndex` 는 절대 index(post-slice 0 아님)로
 * 보존 — striped(짝/홀) + selected 시각 + spacer 절대 위치 정합. `totalDataRows` 는 window 전 원본
 * data 행 전체 수(총 content height / 스크롤바 / trailing spacer 산출용).
 */
export function getTableProjectionRows(
  input: Record<string, unknown> | CollectionProjectionRowsInput | undefined,
  window: number | CollectionWindow = COLLECTION_ROW_PROJECTION_WINDOW_LIMIT,
  /** ADR-241 — Column 요소 열 (`readTableColumnElements`). 1 개 이상이면 정본, 없으면 legacy `props.columns`. */
  elementColumns?: readonly TableColumnDef[],
): {
  columns: TableColumnDef[];
  rows: TableProjectionRow[];
  totalDataRows: number;
} {
  const props = isProjectionRowsInput(input) ? input.props : input;
  const columns =
    elementColumns && elementColumns.length > 0
      ? [...elementColumns]
      : readTableColumns(props);

  const dataBindingRows = isProjectionRowsInput(input)
    ? readDataBindingRows(input.dataBinding, input.collections)
    : [];
  const propRows = Array.isArray(props?.rows) ? props.rows : [];
  // reference 정합 (2026-06-22): 빈 데이터 시 샘플 fallback 미주입 → 빈 배열.
  // data 0행이면 resolveDataBoundTableProjection 이 null 반환(standalone 유지)하여
  // Skia 도 CSS 와 동일하게 빈 테이블을 그린다.
  const sourceRows =
    isProjectionRowsInput(input) && input.dataBinding
      ? dataBindingRows
      : propRows.length > 0
        ? propRows
        : [];

  const headerRow: TableProjectionRow = {
    kind: "header",
    cells: {},
    rawCells: {},
    isSelected: false,
    rowIndex: -1,
    rowKey: "__header__",
  };

  const { start, end } = resolveSliceBounds(window, sourceRows.length);
  const roles = resolveInputFieldRoles(input);
  const dataRows = sourceRows
    .slice(start, end)
    .map((item, i): TableProjectionRow => {
      const rowIndex = start + i;
      const record = isRecord(item) ? item : {};
      const rowKey = getItemKey(item, rowIndex, roles);
      const { cells, rawCells } = readRowCells(item, columns);
      return {
        kind: "data",
        cells,
        rawCells,
        isSelected: record.isSelected === true,
        rowIndex,
        rowKey,
      };
    });

  return {
    columns,
    rows: [headerRow, ...dataRows],
    totalDataRows: sourceRows.length,
  };
}
