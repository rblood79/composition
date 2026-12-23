/**
 * ADR-337 Decision 5 (사용자 결정 4) — the 「Page」 field type: a cell holds a page id. A view reads
 * it as a reference to the Pages system collection (`[menu, name]` — `fieldReferenceOf`), and the row
 * reader (`referenceCells.ts`) writes the page's `name` · `route` beside it on copies of the rows (`<key>.name` ·
 * `<key>.route` — what a `{menu.route}` template reads), never stored. A row whose page is gone
 * leaves the list and is counted (「대상 없음」 — never a silent pass); an empty cell stays.
 */
import {
  PAGES_PARENT_FIELD_ID,
  PAGES_SYSTEM_COLLECTION_ID,
  PAGES_SYSTEM_KEY_FIELD,
} from "../catalog/document/pagesSystem";

/** The field type's name (`DataField.type`). */
export const PAGE_FIELD_TYPE = "page";
/** The Pages system collection a page field reads. */
export const PAGE_FIELD_REFERENCE: Readonly<{
  collectionId: string;
  keyField: string;
}> = Object.freeze({
  collectionId: PAGES_SYSTEM_COLLECTION_ID,
  keyField: PAGES_SYSTEM_KEY_FIELD,
});
/**
 * ADR-351 Decision 9 — the Pages collection's own parent: the system reads it as a hierarchy
 * (nothing is stored). A page's cycle is refused at commit (`PAGE_PARENT_CYCLE`).
 */
export const PAGE_PARENT_REFERENCE = Object.freeze({
  ...PAGE_FIELD_REFERENCE,
  hierarchy: Object.freeze({ name: "Pages", kind: "containment" as const }),
});
/** The Pages system collection's data id (a data source's · the data store's `id`). */
export const PAGES_DATA_ID = PAGES_SYSTEM_COLLECTION_ID.slice(
  "data:collection:".length,
);
/** The page values a page field carries beside it (`<key>.<value>`). */
export const PAGE_FIELD_VALUES = ["name", "route"] as const;

/**
 * Whether a field's cells hold a page id: a 「Page」 column, or the Pages collection's own parent —
 * known by its fixed id (its stored type stays `string`: the entry check compares the stored system
 * columns as they are, so another type would refuse every document saved before).
 */
export const isPageField = (field: {
  readonly id?: string;
  readonly type?: string;
}): boolean =>
  field.type === PAGE_FIELD_TYPE || field.id === PAGES_PARENT_FIELD_ID;
