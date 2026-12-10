/**
 * ADR-337 — the Pages system collection: the project's route pages as rows, made when a row source
 * reads them (never stored). The document holds one marked `CollectionEntry` (`system: "pages"`)
 * whose `schema` starts with the fixed system fields and whose `mockData` holds only the values of
 * the user's own columns, keyed by page id. Rows exist because pages exist (Decision 3).
 *
 * One projection (`pagesSystemRows`) for every row source — the Canvas (`fromCollectionEntry`), the
 * Preview · Publish sessions (`catalogRuntimeData`) and the Code view's data file. One write-back
 * (`pagesSystemStoredRows`) for the Builder's data store round trip. The document check
 * (`pagesSystemEntryProblem` · `pagesSystemGraphProblem`) is the last word on every write.
 */
import { catalogRouteParams } from "./routeParams";
import type {
  CatalogDataField,
  CollectionEntry,
  DataCollectionId,
  EntryId,
  PageEntry,
  ProjectEntry,
} from "./types";

type Row = Readonly<Record<string, unknown>>;
interface Reader {
  readonly projectId: string;
  getEntry(id: string): unknown;
}

/** The one id the system collection has (a project has one — Decision 1). */
export const PAGES_SYSTEM_COLLECTION_ID =
  "data:collection:pages" as DataCollectionId;
/** 사용자 결정 2 — its name (fixed). */
const PAGES_SYSTEM_NAME = "Pages";

/** The parent column (a page id — the Data panel picks it as a page, Phase 5). */
export const PAGES_PARENT_FIELD_ID = "f-pages-parentId";

/**
 * Decision 2 · 사용자 결정 1 — the system columns, in order: their fields are stored (fixed ids,
 * so a binding's `fieldMap` · a view · a formula names them as any field), their values never.
 */
const PAGES_SYSTEM_FIELDS: readonly CatalogDataField[] = [
  { id: "f-pages-id", key: "id", type: "string" },
  { id: "f-pages-name", key: "name", type: "string" },
  { id: "f-pages-route", key: "route", type: "string" },
  { id: PAGES_PARENT_FIELD_ID, key: "parentId", type: "string" },
  { id: "f-pages-order", key: "order", type: "number" },
  { id: "f-pages-depth", key: "depth", type: "number" },
  { id: "f-pages-isHome", key: "isHome", type: "boolean" },
  { id: "f-pages-isDynamic", key: "isDynamic", type: "boolean" },
  { id: "f-pages-ancestors", key: "ancestors", type: "array" },
];
/** The row key field (a page id) — `keyField`. */
export const PAGES_SYSTEM_KEY_FIELD = "f-pages-id";
const SYSTEM_KEYS = new Set(PAGES_SYSTEM_FIELDS.map((field) => field.key));
const SYSTEM_IDS = new Set(PAGES_SYSTEM_FIELDS.map((field) => field.id!));
/** A stored row holds its page id and the user's columns — no other system value. */
const STORED_SYSTEM_KEY = "id";

/** Rule 2 — a name a user column cannot take (key or id). */
function pagesSystemReserved(name: string): boolean {
  return SYSTEM_KEYS.has(name) || SYSTEM_IDS.has(name);
}

export function isPagesSystemCollection(
  entry: unknown,
): entry is CollectionEntry & { system: "pages" } {
  return (
    !!entry &&
    typeof entry === "object" &&
    (entry as CollectionEntry).kind === "collection" &&
    (entry as CollectionEntry).system === "pages"
  );
}

/** The marked entry a first write makes (Decision 1) — the user's columns after the system ones. */
export function pagesSystemEntry(
  userFields: readonly CatalogDataField[] = [],
  rows: readonly Row[] = [],
): CollectionEntry {
  return {
    kind: "collection",
    id: PAGES_SYSTEM_COLLECTION_ID,
    name: PAGES_SYSTEM_NAME,
    system: "pages",
    schema: [...PAGES_SYSTEM_FIELDS, ...userFields],
    mockData: rows,
    useMockData: true,
    keyField: PAGES_SYSTEM_KEY_FIELD,
  };
}

/** The route pages in order (component pages are not routes — `componentPageIds`). */
function routePages(reader: Reader): PageEntry[] {
  const project = reader.getEntry(reader.projectId) as ProjectEntry | undefined;
  const out: PageEntry[] = [];
  for (const id of project?.pageIds ?? []) {
    const page = reader.getEntry(id) as PageEntry | undefined;
    if (page?.kind === "page") out.push(page);
  }
  return out;
}

const projectionCache = new WeakMap<
  CollectionEntry,
  {
    pageIds: readonly string[] | undefined;
    pages: readonly PageEntry[];
    signature: string;
    rows: readonly Row[];
  }
>();

/**
 * Decision 2 — the system collection's rows: one per route page in `pageIds` order, the system
 * values from the page (`name` · `route` · `parentId` · order · depth · Home · `:param` route ·
 * the Home-first ancestor chain), the user's values joined by page id. The same pages give the same
 * array (a session's store takes a new array as a new answer): the cache compares the page entries,
 * then the values they project — a page's node edit keeps the rows.
 */
export function pagesSystemRows(
  reader: Reader,
  entry: CollectionEntry,
): readonly Row[] {
  const project = reader.getEntry(reader.projectId) as ProjectEntry | undefined;
  const pages = routePages(reader);
  const cached = projectionCache.get(entry);
  if (
    cached &&
    cached.pageIds === project?.pageIds &&
    cached.pages.length === pages.length &&
    cached.pages.every((page, index) => page === pages[index])
  )
    return cached.rows;
  const signature = JSON.stringify(
    pages.map((page) => [page.id, page.name, page.route, page.parentId ?? ""]),
  );
  if (cached && cached.signature === signature) {
    projectionCache.set(entry, { ...cached, pageIds: project?.pageIds, pages });
    return cached.rows;
  }
  const byId = new Map(pages.map((page) => [page.id as string, page]));
  const homeId = pages[0]?.id;
  const ancestorsOf = (page: PageEntry): string[] => {
    const chain: string[] = [];
    const seen = new Set<string>();
    for (
      let at: PageEntry | undefined = page;
      at && !seen.has(at.id);
      at = at.parentId ? byId.get(at.parentId) : undefined
    ) {
      seen.add(at.id);
      chain.unshift(at.id);
    }
    return chain;
  };
  /**
   * Breadcrumbs start at Home — Home never nests under a page, 사용자 결정 2026-11-11; a chain that
   * already holds Home (a page under Home, Home moved under a page) lists it once.
   */
  const withHome = (chain: string[]): string[] =>
    homeId && !chain.includes(homeId) ? [homeId, ...chain] : chain;
  const stored = new Map<string, Row>();
  for (const row of entry.mockData)
    if (typeof row[STORED_SYSTEM_KEY] === "string")
      stored.set(row[STORED_SYSTEM_KEY] as string, row);
  const rows = pages.map((page, order): Row => {
    // (The parent chain's depth = Navigator's `depthOf`: a top page 0, a page under Home 1.)
    const chain = ancestorsOf(page);
    return {
      ...stored.get(page.id),
      id: page.id,
      name: page.name,
      route: page.route,
      parentId: page.parentId && byId.has(page.parentId) ? page.parentId : "",
      order,
      depth: chain.length - 1,
      isHome: page.id === homeId,
      isDynamic: page.route.split("/").some((part) => part.startsWith(":")),
      ancestors: withHome(chain),
    };
  });
  projectionCache.set(entry, {
    pageIds: project?.pageIds,
    pages,
    signature,
    rows,
  });
  return rows;
}

const rowIndex = new WeakMap<readonly Row[], ReadonlyMap<string, Row>>();
/** The projected rows by page id (one index per rows — every Breadcrumbs of a step reads it). */
function rowsById(rows: readonly Row[]): ReadonlyMap<string, Row> {
  let index = rowIndex.get(rows);
  if (!index)
    rowIndex.set(
      rows,
      (index = new Map(rows.map((row) => [row.id as string, row]))),
    );
  return index;
}

/**
 * Decision 6 — the page a node stands on: its owner chain up to a page; inside an origin (a page
 * layout's template, a component's), the outermost instance on its path leads on (the page its
 * instance stands on — as a record reads its page).
 */
export function pagesSystemNodePage(
  reader: Reader & { ownerOf(id: string): string | undefined },
  nodeId: string,
  instancePath: readonly string[] = [],
): EntryId<"page"> | undefined {
  const seen = new Set<string>();
  let usedPath = false;
  for (let id: string | undefined = nodeId; id && !seen.has(id);) {
    seen.add(id);
    const entry = reader.getEntry(id) as { kind?: string } | undefined;
    if (entry?.kind === "page") return id as EntryId<"page">;
    const owner = reader.ownerOf(id);
    const ownerEntry = owner
      ? (reader.getEntry(owner) as { kind?: string } | undefined)
      : undefined;
    if (ownerEntry?.kind === "definition" && !usedPath && instancePath[0]) {
      usedPath = true;
      id = instancePath[0];
      continue;
    }
    id = owner;
  }
  return undefined;
}

/**
 * Decision 6 — a Breadcrumbs' rows: the page's ancestor chain from Home (its `ancestors`). The page
 * itself is always there, a `:param` page too (the detail page of a CMS). A `:param` page above it
 * is there when the page's own route has every one of its names — its link can be made from the
 * shown path (ADR-339 사용자 결정 3 — by name, so the Canvas lists the same items); else it is left
 * out, as it is from the menus (ADR-337 사용자 결정 1).
 */
export function pagesSystemTrail(
  reader: Reader,
  pageId: string,
): readonly string[] | undefined {
  const entry = reader.getEntry(PAGES_SYSTEM_COLLECTION_ID);
  if (!isPagesSystemCollection(entry)) return undefined;
  const rows = rowsById(pagesSystemRows(reader, entry));
  const names = (id: string) =>
    catalogRouteParams(String(rows.get(id)?.route ?? ""));
  const own = new Set(names(pageId));
  return (rows.get(pageId)?.ancestors as readonly string[] | undefined)?.filter(
    (id) => id === pageId || names(id).every((name) => own.has(name)),
  );
}

/** Rule 1 — a Preview · Publish rule's row edit of Pages is reported (never silent). */
export const PAGES_ROWS_REFUSED =
  "Pages 의 행은 페이지가 정한다 (추가 · 삭제 · 이동 불가)";

/** Rule 3 — a Preview · Publish edit of a Pages row's own column is reported (never silent). */
export const PAGES_CELLS_REFUSED =
  "Pages 의 시스템 열은 페이지가 정한다 (이름 · 경로 · 부모는 Builder 의 페이지 편집에서)";

/** A refusal of the single-source rules (Decision 3): the code and where. */
export interface PagesSystemRefusal {
  readonly code:
    | "PAGES_ROW_ADD"
    | "PAGES_ROW_REMOVE"
    | "PAGES_ROW_ORDER"
    | "PAGES_SYSTEM_CELL"
    | "PAGES_COLUMN_RESERVED"
    | "PAGES_SYSTEM_COLLECTION";
  readonly at: string;
}

const valueEquals = (a: unknown, b: unknown) =>
  a === b || JSON.stringify(a) === JSON.stringify(b);

/**
 * The page's own values a Pages cell edits (Data 패널 — Phase 4): a change to one of these is the
 * page's edit (`updatePage` in the same step), not a stored value. The other system columns are
 * read only.
 */
const PAGES_PAGE_FIELD_KEYS: ReadonlySet<string> = new Set([
  "name",
  "route",
  "parentId",
]);

/** Whether a field is one of the system columns (by its fixed id), and whether its cells edit. */
export function pagesSystemFieldOf(field: {
  readonly id?: string;
  readonly key: string;
}): "page" | "readonly" | undefined {
  if (!field.id || !SYSTEM_IDS.has(field.id)) return undefined;
  return PAGES_PAGE_FIELD_KEYS.has(field.key) ? "page" : "readonly";
}

/** A page's values changed through its Pages row: the fields to write (`parentId: undefined` = top). */
export interface PagesPageEdit {
  readonly pageId: EntryId<"page">;
  readonly fields: {
    name?: string;
    route?: string;
    parentId?: EntryId<"page"> | undefined;
  };
}

/**
 * The Builder's data store round trip: the store holds the projected rows (system values included)
 * and a data change writes its table back. The rows to store: each page's user values (a page with
 * none is not stored). The page's own values (`PAGES_PAGE_FIELD_KEYS`) changed in a row come back as
 * page edits — the caller runs the page command in the same step. A row added or removed, another
 * system value changed — refused (rules 1 · 3).
 */
export function pagesSystemStoredRows(
  reader: Reader,
  entry: CollectionEntry,
  rows: readonly Row[],
):
  | { rows: Row[]; pageEdits: PagesPageEdit[] }
  | { refused: PagesSystemRefusal } {
  const projected = new Map(
    pagesSystemRows(reader, entry).map((row) => [row.id as string, row]),
  );
  const out: Row[] = [];
  const pageEdits: PagesPageEdit[] = [];
  const seen = new Set<string>();
  for (const [index, row] of rows.entries()) {
    const id = row.id;
    const page = typeof id === "string" ? projected.get(id) : undefined;
    if (!page || seen.has(id as string))
      return { refused: { code: "PAGES_ROW_ADD", at: `rows[${index}]` } };
    seen.add(id as string);
    const user: Record<string, unknown> = { id };
    const fields: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(row)) {
      if (key === STORED_SYSTEM_KEY) continue;
      if (SYSTEM_KEYS.has(key)) {
        if (valueEquals(value, page[key])) continue;
        if (!PAGES_PAGE_FIELD_KEYS.has(key))
          return {
            refused: {
              code: "PAGES_SYSTEM_CELL",
              at: `rows[${index}].${key}`,
            },
          };
        // (An emptied parent = a top page; a name · route the page command checks.)
        fields[key] =
          key === "parentId"
            ? value === null || value === undefined || value === ""
              ? undefined
              : String(value)
            : value === null || value === undefined
              ? ""
              : String(value);
        continue;
      }
      if (value !== undefined && value !== null && value !== "")
        user[key] = value;
    }
    if (Object.keys(user).length > 1) out.push(user);
    if (Object.keys(fields).length > 0)
      pageEdits.push({
        pageId: id as EntryId<"page">,
        fields: fields as PagesPageEdit["fields"],
      });
  }
  if (seen.size !== projected.size)
    return { refused: { code: "PAGES_ROW_REMOVE", at: "rows" } };
  // (Rule 4 — the order is `pageIds`': a moved row is refused, not dropped silently. Review Round 3.)
  const order = [...projected.keys()];
  if (rows.some((row, index) => row.id !== order[index]))
    return { refused: { code: "PAGES_ROW_ORDER", at: "rows" } };
  return { rows: out, pageEdits };
}

/**
 * The entry check (rules 2 · 3 and the settings that would replace the rows or their key): the
 * system fields first, unchanged; no user field named like one; each stored row a page id and user
 * values; its own rows (`useMockData`), its own key field, no 「모아서 저장」.
 */
export function pagesSystemEntryProblem(
  entry: CollectionEntry,
): PagesSystemRefusal | undefined {
  if (
    entry.id !== PAGES_SYSTEM_COLLECTION_ID ||
    entry.name !== PAGES_SYSTEM_NAME
  )
    return { code: "PAGES_SYSTEM_COLLECTION", at: "entry.id" };
  if (!entry.useMockData || entry.keyField !== PAGES_SYSTEM_KEY_FIELD)
    return { code: "PAGES_SYSTEM_COLLECTION", at: "entry.useMockData" };
  if (entry.save || entry.executionPolicy)
    return { code: "PAGES_SYSTEM_COLLECTION", at: "entry.save" };
  for (const [index, field] of PAGES_SYSTEM_FIELDS.entries())
    if (!valueEquals(entry.schema[index], field))
      return { code: "PAGES_COLUMN_RESERVED", at: `entry.schema[${index}]` };
  for (const [index, field] of entry.schema.entries()) {
    if (index < PAGES_SYSTEM_FIELDS.length) continue;
    if (
      pagesSystemReserved(field.key) ||
      (field.id !== undefined && pagesSystemReserved(field.id))
    )
      return { code: "PAGES_COLUMN_RESERVED", at: `entry.schema[${index}]` };
  }
  for (const [index, row] of entry.mockData.entries()) {
    if (typeof row[STORED_SYSTEM_KEY] !== "string")
      return { code: "PAGES_ROW_ADD", at: `entry.mockData[${index}]` };
    for (const key of Object.keys(row))
      if (key !== STORED_SYSTEM_KEY && SYSTEM_KEYS.has(key))
        return {
          code: "PAGES_SYSTEM_CELL",
          at: `entry.mockData[${index}].${key}`,
        };
  }
  return undefined;
}

/**
 * The cross-entry check (rules 1 · 5 · Decision 1): one system collection per project; each stored
 * row keyed by a route page (a removed page takes its row in the same step — `removePage`); no
 * endpoint fills it.
 */
export function pagesSystemGraphProblem(
  project: ProjectEntry,
  get: (id: string) => unknown,
): PagesSystemRefusal | undefined {
  let system: CollectionEntry | undefined;
  for (const id of project.collectionIds ?? []) {
    const entry = get(id);
    if (!isPagesSystemCollection(entry)) continue;
    if (system) return { code: "PAGES_SYSTEM_COLLECTION", at: id };
    system = entry;
  }
  if (!system) return undefined;
  const pageIds = new Set<string>(project.pageIds);
  const seen = new Set<string>();
  for (const [index, row] of system.mockData.entries()) {
    const id = row[STORED_SYSTEM_KEY] as string;
    if (!pageIds.has(id) || seen.has(id))
      return { code: "PAGES_ROW_ADD", at: `${system.id}.mockData[${index}]` };
    seen.add(id);
  }
  for (const id of project.endpointIds ?? []) {
    const endpoint = get(id) as { targetCollectionId?: string } | undefined;
    if (endpoint?.targetCollectionId === system.id)
      return { code: "PAGES_SYSTEM_COLLECTION", at: id };
  }
  return undefined;
}

/** Rule 5 — the stored row of a removed page (its user values), if any. */
export function pagesSystemWithoutPage(
  entry: CollectionEntry,
  pageId: EntryId<"page">,
): CollectionEntry | undefined {
  const rows = entry.mockData.filter(
    (row) => row[STORED_SYSTEM_KEY] !== pageId,
  );
  return rows.length === entry.mockData.length
    ? undefined
    : { ...entry, mockData: rows };
}
