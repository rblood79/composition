/** ADR-339 — what a page's item declaration may name (the document's last line). */
import { catalogRecordField, catalogRouteParams } from "./pageRecord";
import { isPagesSystemCollection } from "./pagesSystem";
import type { CatalogEntry, PageEntry } from "./types";

export function catalogPageRecordProblem(
  page: PageEntry,
  get: (id: string) => CatalogEntry | undefined,
): string | undefined {
  const record = page.record;
  if (!record) return undefined;
  const params = catalogRouteParams(page.route);
  if (!params.length) return "PAGE_RECORD_ROUTE";
  if (record.param !== undefined && !params.includes(record.param))
    return "PAGE_RECORD_PARAM";
  if (!record.collectionId) return undefined;
  const collection = get(record.collectionId);
  if (collection?.kind !== "collection" || isPagesSystemCollection(collection))
    return "PAGE_RECORD_COLLECTION";
  for (const field of [record.titleFieldId, record.keyFieldId])
    if (field && !catalogRecordField(collection.schema, field))
      return "PAGE_RECORD_FIELD";
  return undefined;
}
