/**
 * ADR-337 Decision 5 (사용자 결정 4) — the 「Page」 field type: a cell holds a page id. A view reads
 * it as a reference to the Pages system collection (`[menu, name]` — `viewRunSchema`), and the row
 * reader writes the page's `name` · `route` beside it on copies of the rows (`<key>.name` ·
 * `<key>.route` — what a `{menu.route}` template reads), never stored. A row whose page is gone
 * leaves the list and is counted (「대상 없음」 — never a silent pass); an empty cell stays.
 */
import { computedCopyOf } from "./formula/compute";
import {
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
/** The Pages system collection's data id (a data source's · the data store's `id`). */
export const PAGES_DATA_ID = PAGES_SYSTEM_COLLECTION_ID.slice(
  "data:collection:".length,
);
/** The page values a page field carries beside it (`<key>.<value>`). */
const PAGE_FIELD_VALUES = ["name", "route"] as const;

interface PageFieldLike {
  readonly key: string;
  readonly type?: string;
}
export const isPageField = (field: { readonly type?: string }): boolean =>
  field.type === PAGE_FIELD_TYPE;

export interface PageCells {
  /** The rows with the page values beside each page field (the rows whose page is gone left out). */
  readonly rows: readonly unknown[];
  /** The rows left out: a page field names a page that is not there. */
  readonly missing: number;
}

const EMPTY = (value: unknown) =>
  value === undefined || value === null || value === "";

const cache = new WeakMap<
  readonly unknown[],
  Map<string, { pages: readonly unknown[]; result: PageCells }>
>();

/**
 * The rows as a list reads them (the same array while the rows · the pages · the fields stay — a
 * view's memo keys on the rows). `undefined` = the schema has no page field (read the rows as they are).
 */
export function withPageCells(
  rows: readonly unknown[],
  schema: readonly PageFieldLike[] | undefined,
  pages: readonly unknown[],
): PageCells | undefined {
  const fields = (schema ?? []).filter(isPageField);
  if (!fields.length) return undefined;
  const signature = JSON.stringify(fields.map((field) => field.key));
  let held = cache.get(rows);
  const before = held?.get(signature);
  if (before && before.pages === pages) return before.result;
  const byId = new Map<string, Record<string, unknown>>();
  for (const page of pages)
    if (page && typeof page === "object") {
      const id = (page as Record<string, unknown>).id;
      if (typeof id === "string") byId.set(id, page as Record<string, unknown>);
    }
  let missing = 0;
  const out: unknown[] = [];
  for (const row of rows) {
    if (row === null || typeof row !== "object") {
      out.push(row);
      continue;
    }
    const record = row as Record<string, unknown>;
    let copy: Record<string, unknown> | undefined;
    let gone = false;
    for (const field of fields) {
      const value = record[field.key];
      if (EMPTY(value)) continue;
      const page = byId.get(String(value));
      if (!page) {
        gone = true;
        break;
      }
      copy ??= computedCopyOf(record, { ...record });
      for (const name of PAGE_FIELD_VALUES)
        copy[`${field.key}.${name}`] = page[name];
    }
    if (gone) missing += 1;
    else out.push(copy ?? row);
  }
  const result: PageCells = { rows: out, missing };
  if (!held) cache.set(rows, (held = new Map()));
  held.set(signature, { pages, result });
  return result;
}
