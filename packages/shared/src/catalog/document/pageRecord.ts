/**
 * ADR-339 — the item a detail page shows (`/blog/:id`): which collection, which field names the
 * item, and which route param finds the row. One function answers (`catalogPageRecordOf` — HC2):
 * the stored values (`PageEntry.record`) first, the empty ones from the page's single-item bindings
 * (`{{ params.<name> }}`). Nothing else reads `record` but the document checks and the commands
 * (`adr339OneJudge.static.test.ts`).
 */
import { resolveField } from "../../collections/resolveBoundCollection";
import { ownedChildren } from "./ownedChildren";
import { catalogRouteParams } from "./routeParams";
import { isPagesSystemCollection } from "./pagesSystem";
import type {
  CatalogEntry,
  CatalogPageRecord,
  CollectionEntry,
  DataCollectionId,
  DataFieldId,
  NodeEntry,
  PageEntry,
} from "./types";

interface Reader {
  getEntry(id: string): unknown;
}

export { catalogRouteParams };

/**
 * A stored declaration after a route edit (Decision 1): a param the route no longer has is cleared,
 * a route with no `:name` left clears the whole declaration.
 */
export function catalogPageRecordForRoute(
  record: CatalogPageRecord,
  route: string,
): CatalogPageRecord | undefined {
  const params = catalogRouteParams(route);
  if (!params.length) return undefined;
  if (record.param === undefined || params.includes(record.param))
    return record;
  const { param: _gone, ...rest } = record;
  return Object.keys(rest).length ? rest : undefined;
}

export interface CatalogPageItem {
  collectionId: DataCollectionId;
  /** The route param whose value finds the row. */
  param: string;
  /** The field the value is looked up in — absent when the rows have no key field of their own. */
  keyFieldId?: DataFieldId;
  titleFieldId: DataFieldId;
}

/** The schema field a stored reference (`data:field:<id>` or a bare id) names. */
export const catalogRecordField = (
  schema: CollectionEntry["schema"],
  ref: string | undefined,
) => resolveField(schema, ref?.replace(/^data:field:/, ""));

const fieldRef = (
  collection: CollectionEntry,
  ref: string | undefined,
): DataFieldId | undefined => {
  const id = catalogRecordField(collection.schema, ref)?.id;
  return id ? `data:field:${id}` : undefined;
};

/** The collection's own key field (ADR-313 — `keyField`, else a field named id · key · value). */
const ownKeyField = (collection: CollectionEntry): DataFieldId | undefined =>
  fieldRef(collection, collection.keyField) ??
  fieldRef(
    collection,
    ["id", "key", "value"]
      .map((key) => collection.schema.find((field) => field.key === key))
      .find(Boolean)?.id,
  );

/** `title` → `name` → `label` → the first text field that is not the key. */
function autoTitleField(
  collection: CollectionEntry,
  keyFieldId: DataFieldId | undefined,
): DataFieldId | undefined {
  const named = ["title", "name", "label"]
    .map((key) => collection.schema.find((field) => field.key === key))
    .find((field) => field?.id);
  const text =
    named ??
    collection.schema.find(
      (field) =>
        field.id &&
        (field.type ?? "string") === "string" &&
        !field.format &&
        fieldRef(collection, field.id) !== keyFieldId,
    );
  return fieldRef(collection, text?.id);
}

const PARAM_KEY = /^\{\{\s*params\.([A-Za-z_$][\w$]*)\s*\}\}$/;

const collectionOf = (
  reader: Reader,
  id: string,
): CollectionEntry | undefined => {
  const entry = reader.getEntry(id) as CatalogEntry | undefined;
  return entry?.kind === "collection" && !isPagesSystemCollection(entry)
    ? entry
    : undefined;
};

interface Selection {
  collection: CollectionEntry;
  param: string;
  keyFieldId: DataFieldId | undefined;
}

/** The single-item bindings of the page's own nodes (slot contents included, templates not). */
function selections(reader: Reader, page: PageEntry): Selection[] {
  const params = new Set(catalogRouteParams(page.route));
  const found = new Map<string, Selection>();
  const queue: string[] = [...page.children];
  while (queue.length) {
    const node = reader.getEntry(queue.pop()!) as NodeEntry | undefined;
    if (node?.kind !== "node") continue;
    queue.push(...ownedChildren(node));
    const binding = node.binding;
    const param = binding?.key
      ? PARAM_KEY.exec(binding.key.trim())?.[1]
      : undefined;
    if (!binding || !param || !params.has(param)) continue;
    const collection = collectionOf(reader, binding.collectionId);
    if (!collection) continue;
    const keyFieldId =
      fieldRef(collection, binding.fieldMap.value) ?? ownKeyField(collection);
    found.set(`${collection.id}\u0000${param}\u0000${keyFieldId ?? ""}`, {
      collection,
      param,
      keyFieldId,
    });
  }
  return [...found.values()];
}

/**
 * The item the page shows, or undefined (the page has no `:name`, nothing names a collection, two
 * bindings disagree, or the collection has no field that can name an item).
 */
export function catalogPageRecordOf(
  reader: Reader,
  pageId: string,
): CatalogPageItem | undefined {
  const page = reader.getEntry(pageId) as PageEntry | undefined;
  return page?.kind === "page"
    ? itemOf(reader, page, page.record ?? {})
    : undefined;
}

/**
 * Page Settings' reading: what the page stores, and what each control gets with its own value empty
 * (the placeholder 「Auto: …」). Undefined = the route has no `:name` — no control.
 */
export function catalogPageItemChoices(
  reader: Reader,
  pageId: string,
):
  | {
      stored: CatalogPageRecord;
      collectionId?: DataCollectionId;
      autoCollectionId?: DataCollectionId;
      autoTitleFieldId?: DataFieldId;
    }
  | undefined {
  const page = reader.getEntry(pageId) as PageEntry | undefined;
  if (page?.kind !== "page" || !catalogRouteParams(page.route).length)
    return undefined;
  const stored = page.record ?? {};
  const {
    collectionId: _collection,
    titleFieldId: _title,
    keyFieldId: _key,
    ...rest
  } = stored;
  const { titleFieldId: _shown, ...untitled } = stored;
  const auto = itemOf(reader, page, rest);
  const titled = itemOf(reader, page, untitled);
  const collectionId = stored.collectionId ?? auto?.collectionId;
  return {
    stored,
    ...(collectionId ? { collectionId } : {}),
    ...(auto ? { autoCollectionId: auto.collectionId } : {}),
    ...(titled ? { autoTitleFieldId: titled.titleFieldId } : {}),
  };
}

function itemOf(
  reader: Reader,
  page: PageEntry,
  stored: CatalogPageRecord,
): CatalogPageItem | undefined {
  const params = catalogRouteParams(page.route);
  if (!params.length) return undefined;
  const named = stored.collectionId
    ? collectionOf(reader, stored.collectionId)
    : undefined;
  if (stored.collectionId && !named) return undefined;
  const candidates = selections(reader, page).filter(
    (item) =>
      (!named || item.collection.id === named.id) &&
      (!stored.param || item.param === stored.param) &&
      (!stored.keyFieldId ||
        item.keyFieldId === fieldRef(item.collection, stored.keyFieldId)),
  );
  // Two different selections are ambiguous — never replaced by a default.
  if (candidates.length > 1) return undefined;
  const [found] = candidates;
  const collection = found?.collection ?? named;
  if (!collection) return undefined;
  const keyFieldId =
    fieldRef(collection, stored.keyFieldId) ??
    (found ? found.keyFieldId : ownKeyField(collection));
  const titleFieldId =
    fieldRef(collection, stored.titleFieldId) ??
    autoTitleField(collection, keyFieldId);
  if (!titleFieldId) return undefined;
  return {
    collectionId: collection.id,
    param: stored.param ?? found?.param ?? params.at(-1)!,
    ...(keyFieldId ? { keyFieldId } : {}),
    titleFieldId,
  };
}
