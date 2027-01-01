/**
 * ADR-286 — the data definitions as the Builder's first screen reads them: the Canvas's bound rows
 * (`catalogCollectionTables`) and `{{ }}` env (`catalogProjectVariableDefs`) straight from the
 * document. The store projection and its write path (`catalogDataStore.ts`) load after the first
 * paint — nothing here writes.
 */
import type { VariableDef } from "@composition/shared";
import type {
  CatalogReader,
  CollectionEntry,
  DataEntry,
  NodeEntry,
  ProjectEntry,
  ProjectVariableEntry,
} from "../../../../../packages/shared/src/catalog/document/types";
import {
  catalogRowDisplaySize,
  type NodeId,
} from "../../../../../packages/shared/src/catalog/document/types";
import type {
  CatalogBoundRow,
  CatalogBoundRows,
  CatalogRowBinding,
} from "../../../../../packages/shared/src/catalog/resolution/resolver";
import { definitionTypeName } from "../../../../../packages/shared/src/catalog/commands/context";
import {
  cascaderBranchKeys,
  cascaderLevelHierarchy,
  cascaderLoadsLevels,
  collectionRowKeyOf,
} from "../../../../../packages/shared/src/catalog/runtime/cascaderLevels";
import {
  catalogBoundRows,
  catalogRowListMeta,
} from "../../../../../packages/shared/src/catalog/runtime/dataBinding";
import { catalogEventCalendarWindow } from "../../../../../packages/shared/src/catalog/runtime/eventCalendar";
import {
  scheduleShiftDay,
  scheduleStoredDay,
  scheduleStoredDayFilter,
} from "../../../../../packages/shared/src/catalog/runtime/scheduleWindowQuery";
import type { ApiEndpointDefinition } from "../../../../../packages/shared/src/types/collection.types";
import {
  collectionHierarchies,
  fieldMapOf,
} from "../../../../../packages/shared/src/collections/hierarchy";
import { runtimeRowsWhole } from "../panels/datatable/utils/runtimeReadBasis";
import type { CatalogRowSlices } from "../../../../../packages/shared/src/catalog/runtime/tableRowSlices";
import type { DataField, DataTable } from "../../types/builder/data.types";
import { useDataStore } from "../stores/data";
import {
  isPagesSystemCollection,
  pagesSystemEntry,
  pagesSystemRows,
} from "../../../../../packages/shared/src/catalog/document/pagesSystem";

export const COLLECTION = "data:collection:";
export const ENDPOINT = "data:endpoint:";
export const API_SERVER = "data:apiServer:";
export const VARIABLE = "data:variable:";
type Row = Record<string, unknown>;
export type Reader = Pick<CatalogReader, "projectId" | "getEntry">;

export const rawId = (id: string, prefix: string) =>
  id.startsWith(prefix) ? id.slice(prefix.length) : id;
/** The store's project id: the route id of the catalog project. */
export const catalogDataProjectId = (reader: Pick<Reader, "projectId">) =>
  rawId(reader.projectId, "project:project:");

/**
 * Entry → table, one object per (entry, API rows, Pages rows) so unchanged collections keep
 * identity. ADR-337 — the Pages system collection's rows are the pages' (`pagesSystemRows` — the
 * same pages, the same array), read through `reader`.
 */
const tableCache = new WeakMap<
  CollectionEntry,
  {
    projectId: string;
    runtime: Row[] | undefined;
    partial: boolean;
    rows: readonly unknown[];
    table: DataTable;
  }
>();
export function fromCollectionEntry(
  entry: CollectionEntry,
  projectId: string,
  runtime?: Row[],
  reader?: Pick<Reader, "projectId" | "getEntry">,
  /**
   * ADR-351 Decision 7 — the API rows of a hierarchy that are not known to be every row: a child
   * rollup reads them as unknown, as the Preview does (`hierarchyRowsWhole`).
   */
  partial = false,
): DataTable {
  const rows =
    isPagesSystemCollection(entry) && reader
      ? pagesSystemRows(reader, entry)
      : entry.mockData;
  const cached = tableCache.get(entry);
  if (
    cached &&
    cached.projectId === projectId &&
    cached.runtime === runtime &&
    cached.partial === partial &&
    cached.rows === rows
  )
    return cached.table;
  const table: DataTable = {
    id: rawId(entry.id, COLLECTION),
    name: entry.name,
    project_id: projectId,
    ...(entry.description !== undefined
      ? { description: entry.description }
      : {}),
    schema: entry.schema as unknown as DataField[],
    mockData: rows as Row[],
    ...(runtime ? { runtimeData: runtime } : {}),
    ...(partial ? { referenceRows: { rows: runtime, partial } } : {}),
    useMockData: entry.useMockData,
    ...(entry.keyField !== undefined ? { keyField: entry.keyField } : {}),
    ...(entry.titleField !== undefined ? { titleField: entry.titleField } : {}),
    ...(entry.periods?.length ? { periods: [...entry.periods] } : {}),
    ...(entry.actions?.length ? { actions: [...entry.actions] } : {}),
    ...(entry.executionPolicy
      ? { executionPolicy: { ...entry.executionPolicy } }
      : {}),
    ...(entry.save ? { save: entry.save } : {}),
    ...(entry.system ? { system: entry.system } : {}),
  };
  tableCache.set(entry, { projectId, runtime, partial, rows, table });
  return table;
}

/**
 * ADR-337 Decision 1 — a project without the marked entry reads an empty Pages collection (its
 * rows the pages): the entry is made by the first write that needs it (a user column · a binding).
 * One virtual entry per project (the same pages give the same table).
 */
const virtualPages = new WeakMap<object, CollectionEntry>();
function pagesCollectionOf(reader: Reader): CollectionEntry | undefined {
  const project = reader.getEntry(reader.projectId) as ProjectEntry | undefined;
  if (!project) return undefined;
  let entry = virtualPages.get(project.pageIds);
  if (!entry) virtualPages.set(project.pageIds, (entry = pagesSystemEntry()));
  return entry;
}

export function entriesOf<K extends DataEntry["kind"]>(
  reader: Reader,
  kind: K,
): Extract<DataEntry, { kind: K }>[] {
  const project = reader.getEntry(reader.projectId) as ProjectEntry | undefined;
  const ids =
    kind === "collection"
      ? project?.collectionIds
      : kind === "endpoint"
        ? project?.endpointIds
        : kind === "apiServer"
          ? project?.apiServerIds
          : project?.projectVariableIds;
  const out: Extract<DataEntry, { kind: K }>[] = [];
  for (const id of ids ?? []) {
    const entry = reader.getEntry(id) as DataEntry | undefined;
    if (entry?.kind === kind)
      out.push(entry as Extract<DataEntry, { kind: K }>);
  }
  return out;
}

/** The document's collections as the store's tables (API rows from `runtime`). */
export function catalogCollectionTables(
  reader: Reader,
  runtime: ReadonlyMap<string, Row[]> = useDataStore.getState().runtimeRows,
  /**
   * ADR-337 Decision 1 — list the Pages collection even before a write made its entry (the data
   * store: the Data panel · Data source · AI pick from it). Row readers (Canvas · Code view) read
   * the document's entries only — nothing binds to an entry that does not exist.
   */
  options: {
    virtualPages?: boolean;
    /** Mark the API rows of a hierarchy not known to be every row (the Canvas's rows). */
    markPartial?: boolean;
  } = {},
): DataTable[] {
  const projectId = catalogDataProjectId(reader);
  const entries = entriesOf(reader, "collection");
  // ADR-337 사용자 결정 2 — the Pages collection first.
  const pages =
    entries.find(isPagesSystemCollection) ??
    (options.virtualPages ? pagesCollectionOf(reader) : undefined);
  return [
    ...(pages ? [pages] : []),
    ...entries.filter((entry) => !isPagesSystemCollection(entry)),
  ].map((entry) => {
    const id = rawId(entry.id, COLLECTION);
    const rows = runtime.get(id);
    return fromCollectionEntry(
      entry,
      projectId,
      rows,
      reader,
      !!options.markPartial &&
        !!rows &&
        !entry.useMockData &&
        collectionHierarchies(entry.schema).length > 0 &&
        !runtimeRowsWhole(useDataStore.getState(), id),
    );
  });
}

/**
 * The Canvas's rows of a bound node (the root's `rows`): the document's collections with the API
 * rows the store caches. A paged list (`rowDisplay` `pages`) reads its first page — `size` rows,
 * and that page is all the Canvas counts (its height sample is taken of the page, no 「+N more」
 * for the later pages). Before (2026-11-19 사용자 보고 — Compare Mode): the Preview drew 「Rows per
 * page」 rows and the Canvas drew every row its height held.
 *
 * ADR-315 Phase 5 — `slices`: a Table its author groups (a Column's 「Grouped」) reads its rows
 * grouped (the resolver asks — `tableRowSlices`); the Canvas has no Table state, so nothing else.
 */
export function catalogBuilderBoundRows(
  reader: CatalogReader,
  binding: CatalogRowBinding,
  kind?: "items" | "records",
  ownerId?: NodeId,
  slices?: CatalogRowSlices,
): CatalogBoundRows | undefined {
  const tables = catalogCollectionTables(reader, undefined, {
    markPartial: true,
  });
  // (ADR-351 Decision 5 — the Canvas has no Table state: it shows the authored 「Hierarchy」, as the
  //  Preview does when it opens.)
  if (slices?.treeBy)
    binding = {
      ...binding,
      fieldMap: fieldMapOf(
        tables.find(
          (table) => table.id === rawId(binding.collectionId, COLLECTION),
        )?.schema,
        binding.fieldMap,
        slices.treeBy,
      ),
    };
  const owner = ownerId ? reader.getEntry(ownerId) : undefined;
  // (The display as the Preview reads it — a Gantt's Table is virtual by default, `rowDisplay`.)
  const display = owner?.kind === "node" ? owner.rowDisplay : undefined;
  const levels =
    owner?.kind === "node" && kind !== "records"
      ? cascaderLevelsRead(reader, owner, binding, tables)
      : undefined;
  if (levels)
    return withLevelBranches(
      catalogBoundRows(
        binding,
        tables,
        kind,
        undefined,
        undefined,
        slices,
        true,
      ),
      levels,
    );
  if (binding.opensOn && kind !== "records")
    return calendarRowsAround(
      binding.opensOn.date,
      catalogBoundRows(
        binding,
        tables,
        kind,
        Number.MAX_SAFE_INTEGER,
        undefined,
        slices,
      ),
    );
  // (A virtual-scrolled list reads every row, as the Preview does: the `Virtualizer` lays out every
  //  row's height — the sample's area below is that tall, 2026-12-03 Codex 종료 리뷰: a 200-row Gantt
  //  was 4,196 on the Canvas, 8,296 in the Preview, cut at the 「더 보기」 window.)
  if (display?.mode !== "pages" || kind === "records")
    return catalogBoundRows(
      binding,
      tables,
      kind,
      display?.mode === "virtual" && kind !== "records"
        ? Number.MAX_SAFE_INTEGER
        : undefined,
      undefined,
      slices,
    );
  const page = catalogBoundRows(
    binding,
    tables,
    kind,
    catalogRowDisplaySize(display),
    0,
    slices,
  );
  return page ? Object.assign(page, { total: page.length }) : page;
}

/**
 * The farthest a calendar's view reaches from the date it opens on: a month grid's whole weeks
 * (31 + 6 days either way) or 31 days in view — a day more for the zone the date is read in. Every
 * view is inside it, so switching the header's controls reads nothing again.
 */
const CALENDAR_REACH_DAYS = 40;

/**
 * An EventCalendar's Canvas rows: the events near the date it opens on, whatever their place in the
 * collection. The display window (the first 100 rows) left the days of the later ones empty, where
 * the Preview reads the period's events out of every row (`eventCalendarLocal.ts`).
 */
function calendarRowsAround(
  date: unknown,
  rows: CatalogBoundRows | undefined,
): CatalogBoundRows | undefined {
  if (!rows) return rows;
  const { from, until } = catalogEventCalendarWindow(
    { referenceDate: date, timeZone: "UTC" },
    "day",
  );
  const mayShow = scheduleStoredDayFilter(
    {
      from: scheduleShiftDay(from, -CALENDAR_REACH_DAYS),
      until: scheduleShiftDay(until, CALENDAR_REACH_DAYS),
    },
    1440,
  );
  const near = rows.filter(({ dateAxis }) =>
    mayShow(
      scheduleStoredDay(dateAxis?.start),
      scheduleStoredDay(dateAxis?.end),
      // (No `end` role is not 「no end」: the event's own template may read one.)
      !!dateAxis && "end" in dateAxis && dateAxis.end == null,
    ),
  );
  return Object.assign(near, catalogRowListMeta(rows), { total: near.length });
}

/**
 * ADR-326 §4.7 (4) — a Cascader (or a level item with its own table) whose levels load one by one
 * (`cascaderLoadsLevels` — the Preview session's question): the rows are read as the Preview reads
 * them (`remoteLevels` — each row's level key is the collection's), and the branches whose level is
 * not loaded are the session's answer with no level loaded (`cascaderBranchKeys`) — a Preview that
 * just opened. Undefined for any other owner · collection.
 */
function cascaderLevelsRead(
  reader: CatalogReader,
  owner: NodeEntry,
  binding: CatalogRowBinding,
  tables: readonly DataTable[],
): ReadonlySet<string> | undefined {
  const collectionId = rawId(binding.collectionId, COLLECTION);
  const table = tables.find((item) => item.id === collectionId);
  const endpoint = entriesOf(reader, "endpoint").find(
    (entry) => entry.targetCollectionId === binding.collectionId,
  );
  if (
    !cascaderLoadsLevels(
      table,
      endpoint as unknown as ApiEndpointDefinition | undefined,
    )
  )
    return undefined;
  const type = definitionTypeName(reader, owner.definitionId);
  if (type !== "Cascader" && type !== "CascaderItem") return undefined;
  const hierarchy = cascaderLevelHierarchy(
    table,
    endpoint as unknown as ApiEndpointDefinition | undefined,
    binding.fieldMap,
  );
  if (!hierarchy) return undefined;
  return cascaderBranchKeys(
    table!.runtimeData ?? table!.mockData ?? [],
    collectionRowKeyOf(table),
    hierarchy.childFlag?.key,
  );
}

/** A row without child rows whose level key is a branch not loaded: marked (`levelBranch`). */
function withLevelBranches(
  rows: CatalogBoundRows | undefined,
  branches: ReadonlySet<string>,
): CatalogBoundRows | undefined {
  if (!rows || !branches.size) return rows;
  const mark = (row: CatalogBoundRow): CatalogBoundRow =>
    row.children?.length
      ? { ...row, children: row.children.map(mark) }
      : branches.has(row.levelKey ?? row.key)
        ? { ...row, levelBranch: true }
        : row;
  return Object.assign(rows.map(mark), catalogRowListMeta(rows));
}

/** The project variables as `VariableDef` (the `{{ }}` env — Canvas defaults, ADR-214). */
const defsCache = new WeakMap<
  object,
  { entries: ProjectVariableEntry[]; defs: VariableDef[] }
>();
export function catalogProjectVariableDefs(reader: Reader): VariableDef[] {
  const project = reader.getEntry(reader.projectId) as object | undefined;
  const entries = entriesOf(reader, "projectVariable");
  const cached = project ? defsCache.get(project) : undefined;
  // (Same entries → the same array: the scene's memo stays.)
  if (
    cached &&
    cached.entries.length === entries.length &&
    cached.entries.every((entry, index) => entry === entries[index])
  )
    return cached.defs;
  const defs = entries.map((entry) => ({
    id: rawId(entry.id, VARIABLE),
    name: entry.name,
    type: entry.valueType,
    ...(entry.defaultValue !== undefined
      ? { defaultValue: entry.defaultValue }
      : {}),
    ...(entry.persist ? { persist: true } : {}),
  })) as VariableDef[];
  if (project) defsCache.set(project, { entries, defs });
  return defs;
}
