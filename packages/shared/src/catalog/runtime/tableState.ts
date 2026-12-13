/**
 * ADR-315 — a Table instance's grid state: one closed shape for every slice (sort · search ·
 * column filters · grouping / hidden · ordered · pinned columns · widths / expanded · pinned ·
 * selected rows · page / cell ranges), and the rules between the slices in one place (breakdown
 * §4.4). Columns are named by their Column key (`resolveTableColumnKey`), rows by their item key.
 *
 * A slice that is absent is the authored default: the document says what a Table starts with, the
 * session holds what its user changed (never saved — ADR-257 · 287), and a Table whose author turned
 * 「Remember state」 on keeps `catalogTableStateRemembered` in the browser (사용자 결정 1, 2026-11-20).
 */
import type { ViewConditionGroup } from "../document/types";
import {
  catalogFilterTreeRead,
  type CatalogColumnFilterCondition,
} from "./filterScope";
import type { CatalogSortDirection } from "./tableSort";

/** One entry of the sort list — RAC's `SortDescriptor` shape, its column a Column key. */
export interface CatalogTableSortItem {
  readonly column: string;
  readonly direction: CatalogSortDirection;
}
/** A cell: its row's item key and its column's Column key. */
export interface CatalogTableCell {
  readonly row: string;
  readonly column: string;
}
/**
 * A column filter as its Column's menu · dialog read and write it: a condition on that Column's
 * field — the comparison, its value and how it compares (a view condition without its id and
 * fields: the Column names the field). In the state it is the filter tree's root condition of that
 * Column (`catalogFilterColumnCondition` — ADR-320 Decision 1).
 */
export interface CatalogTableColumnFilter {
  readonly column: string;
  readonly condition: CatalogColumnFilterCondition;
}
export const GANTT_FEATURES = [
  "summary",
  "dependencies",
  "baseline",
  "indicators",
  "labels",
  "grid",
  "pan",
  "move",
  "resize",
  "create",
  "today",
  "weekends",
  "reorder",
  "zoomControl",
  "hints",
  "infinite",
] as const;
export type GanttFeature = (typeof GANTT_FEATURES)[number];
/** The Gantt's bar label places and grid lines (its root props and its view). */
export const GANTT_BAR_LABELS = ["inside", "outside", "auto"] as const;
export const GANTT_TIMELINE_LINES = ["vertical", "both", "none"] as const;
const isOneOf = <V extends string>(
  values: readonly V[],
  value: unknown,
): value is V => values.includes(value as V);
export interface GanttRowMove {
  key: string;
  /** The row it lands beside — or, `into`, the group row it goes into. */
  before: string;
  after?: boolean;
  /** Last among `before`'s children (a drop on a group row — RAC `dropPosition: "on"`). */
  into?: boolean;
}
export interface TableTimelineState {
  scale: (typeof TABLE_TIMELINE_SCALES)[number];
  hidden?: GanttFeature[];
  moves?: GanttRowMove[];
  barLabel?: (typeof GANTT_BAR_LABELS)[number];
  timelineLines?: (typeof GANTT_TIMELINE_LINES)[number];
  anchor?: string;
  /** Elapsed milliseconds scrolled from the period start. */
  offset?: number;
  start: string;
  end: string;
  zoom: number;
}
/** The Gantt time axis units (the geometry's `DATE_AXIS_SCALES` — this module stays off its chunk). */
export const TABLE_TIMELINE_SCALES = [
  "day",
  "week",
  "month",
  "quarter",
  "year",
] as const;
export const TIMELINE_ZOOM_MIN = 0.5;
const TIMELINE_ZOOM_MAX = 3,
  TIMELINE_ZOOM_STEP = 0.25;
const clampTimelineZoom = (zoom: number) =>
  Math.max(TIMELINE_ZOOM_MIN, Math.min(TIMELINE_ZOOM_MAX, zoom));
/** One zoom step in (`+1`) or out (`-1`) — the wheel and the menu. */
export const tableTimelineZoomStep = (zoom: number, direction: 1 | -1) =>
  clampTimelineZoom(zoom + direction * TIMELINE_ZOOM_STEP);

/**
 * Whether a timeline write only moves or zooms the axis (its `offset` · `zoom`): the timeline cells
 * draw it from the state (`useGanttScene`), the Table's columns stay. A first write (no state yet)
 * is not one — the record's axis was read from the author's values.
 */
export function catalogTimelineViewOnly(
  before: TableTimelineState | undefined,
  after: TableTimelineState | undefined,
): boolean {
  if (!before || !after || before === after) return false;
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const key of keys) {
    if (key === "offset" || key === "zoom") continue;
    const a = before[key as keyof TableTimelineState];
    const b = after[key as keyof TableTimelineState];
    if (a !== b && JSON.stringify(a) !== JSON.stringify(b)) return false;
  }
  return true;
}

/** A Gregorian `YYYY-MM-DD` day as a timeline's view keeps it — else `undefined`. */
export function catalogTimelineDay(value: unknown): string | undefined {
  return typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
    ? value
    : undefined;
}

export interface CatalogTableState {
  /** Tasks entered in an unbound running Gantt, scoped to this session like its schedule edits. */
  readonly ganttTasks?: readonly GanttTaskItem[];
  readonly timeline?: TableTimelineState;
  // data slices — translated into the view query (breakdown §4.3)
  readonly sort?: readonly CatalogTableSortItem[];
  readonly search?: string;
  /**
   * ADR-320 Decision 1 — the Table's run-time filter: one condition tree (a view's condition
   * group, the root an `and`). A Column's filter is the root's condition of that Column; a filter
   * bar edits the same tree (`filterScope.ts`).
   */
  readonly filters?: ViewConditionGroup;
  readonly grouping?: readonly string[];
  /**
   * ADR-342 Decision 8 — the hierarchy the rows are shown by: the parent field's key of a
   * `treeFields` entry (absent = the Table's own — its authored `treeBy`, else its binding's). A
   * data slice: another hierarchy is another request, other rows.
   */
  readonly treeBy?: string;
  /**
   * ADR-342 Decision 8 — the open rows of the hierarchies not shown now, by their parent field's
   * key (`""` = the Table's own): what `expandedKeys` held when the hierarchy was left, given back
   * when it is shown again (each hierarchy keeps its own).
   */
  readonly treeOpen?: Readonly<Record<string, "all" | readonly string[]>>;
  // column slices — applied at the resolver's column projection (breakdown §4.5)
  readonly hiddenColumns?: readonly string[];
  readonly columnOrder?: readonly string[];
  readonly pinnedColumns?: {
    readonly start: readonly string[];
    readonly end: readonly string[];
  };
  readonly columnWidths?: Readonly<Record<string, number>>;
  // row slices
  readonly expandedKeys?: "all" | readonly string[];
  readonly pinnedRows?: {
    readonly top: readonly string[];
    readonly bottom: readonly string[];
  };
  readonly selectedKeys?: "all" | readonly string[];
  readonly page?: number;
  // cell slice
  readonly cellRanges?: readonly {
    readonly anchor: CatalogTableCell;
    readonly focus: CatalogTableCell;
  }[];
}
export interface GanttTaskItem {
  readonly color?: string;
  key: string;
  title: string;
  parent?: string;
}

/** A Table record without state (every slice the authored default). */
export const CATALOG_NO_TABLE_STATE: CatalogTableState = Object.freeze({});
export type CatalogTableStateSlice = keyof CatalogTableState;
/**
 * A Table record's state as its session holds it (absent = the authored defaults). The one reader
 * the resolver · the DOM take of the Preview's Table state (it was `tableSort` — ADR-257 Phase 4).
 */
export type CatalogTableStateSource = (
  tableId: string,
) => CatalogTableState | undefined;

/** The slices the view query is made of: one of them changing reads the rows again. */
export const CATALOG_TABLE_DATA_SLICES = [
  "sort",
  "search",
  "filters",
  "grouping",
  "treeBy",
] as const satisfies readonly CatalogTableStateSlice[];
/** The slices the column projection reads — never an input of the view query (ADR-315 HC4). */
export const CATALOG_TABLE_COLUMN_SLICES = [
  "hiddenColumns",
  "columnOrder",
  "pinnedColumns",
  "columnWidths",
  "timeline",
] as const satisfies readonly CatalogTableStateSlice[];
/** What a browser keeps of a Table with 「Remember state」: its columns and its sort. */
const REMEMBERED_SLICES = [
  "sort",
  ...CATALOG_TABLE_COLUMN_SLICES,
] as const satisfies readonly CatalogTableStateSlice[];

/** What the rules read of a Table: its authored columns and the switches its author set. */
export interface CatalogTableShape {
  /** An empty expansion is an explicit collapse of the initially open authored Gantt groups. */
  readonly expandsGroupsByDefault?: boolean;
  /** The authored Columns in document order, by Column key. */
  readonly columns: readonly {
    readonly key: string;
    /** RAC `isRowHeader` — a Table keeps one in view (RAC throws without). */
    readonly rowHeader?: boolean;
    /**
     * ADR-315 Phase 4 — the author's defaults (a Column's `defaultHidden` · `defaultPinned`): the
     * columns a state without that slice shows. A slice equal to them is no slice, and an empty
     * list over them is one (「show every column」 — the author hid some).
     */
    readonly hidden?: boolean;
    readonly pinned?: "start" | "end";
    /** ADR-315 Phase 5 — the author groups by it (`defaultGrouped`). */
    readonly grouped?: boolean;
  }[];
  /** Whether the Table sorts by more than one column (absent = one). */
  readonly multiSort?: boolean;
  /** The most columns a multi-column sort holds (absent = no limit). */
  readonly maxSortColumns?: number;
  /**
   * `false` = the Table takes no search: its rows' request cannot carry one (breakdown §4.3.1 —
   * `catalogTableSliceServable`). Absent = it does.
   */
  readonly search?: boolean;
  /**
   * ADR-342 Decision 6 — `false` = the Table takes no sort: its rows' request names none
   * (`sortStyle: none` — `catalogTableSliceServable` `suffixNoSort`). Absent = it does.
   */
  readonly sort?: boolean;
  /**
   * ADR-320 Decision 4 — what of a filter tree the Table takes: the tree with the root items its
   * rows' request cannot carry left out (judged where the tree is assigned — a write, a press and
   * a restored tree alike). Absent = the whole tree.
   */
  readonly judgeFilters?: (tree: ViewConditionGroup) => ViewConditionGroup;
  /**
   * ADR-315 Phase 5 증분 5g — `false` = the Table pins no row: its rows are a server's pages and
   * the endpoint names no request by key (`catalogTableSliceServable` 「pins」 — §4.3.1). Absent =
   * it does.
   */
  readonly rowPins?: boolean;
  /**
   * ADR-342 Decision 8 — the parent fields (keys) the Table may be shown by (`treeFields`), and the
   * one it shows with no `treeBy` (its authored one, else its binding's — `""` when none).
   */
  readonly treeFields?: readonly string[];
  readonly treeDefault?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const strings = (value: unknown): string[] | undefined =>
  Array.isArray(value) && value.every((item) => typeof item === "string")
    ? [...new Set(value as string[])]
    : undefined;
const same = (a: unknown, b: unknown) =>
  a === b || JSON.stringify(a) === JSON.stringify(b);
/** The keys of the Columns authored with `authored` (the default a slice stands in for). */
export const catalogTableAuthoredKeys = (
  shape: CatalogTableShape,
  authored: (column: CatalogTableShape["columns"][number]) => boolean,
): string[] => shape.columns.filter(authored).map((column) => column.key);

/** A sort list as the Table takes it: its own columns, one entry a column, within its limit. */
function sortOf(
  value: unknown,
  has: (key: string) => boolean,
  shape: CatalogTableShape,
): CatalogTableSortItem[] | undefined {
  if (!Array.isArray(value)) return undefined;
  // (A column named again: its later entry, at its first place — a Map keeps the first place.)
  const byColumn = new Map<string, CatalogTableSortItem>();
  for (const item of value) {
    if (!isRecord(item)) return undefined;
    const { column, direction } = item;
    if (typeof column !== "string") return undefined;
    if (direction !== "ascending" && direction !== "descending")
      return undefined;
    if (has(column)) byColumn.set(column, { column, direction });
  }
  const out = [...byColumn.values()];
  // (One column: the last one written — a click on another header replaces the sort.)
  if (!shape.multiSort) return out.slice(-1);
  return shape.maxSortColumns && shape.maxSortColumns > 0
    ? out.slice(0, shape.maxSortColumns)
    : out;
}
const keysOf = (value: unknown): "all" | string[] | undefined =>
  value === "all" ? "all" : strings(value);
function cellOf(value: unknown): CatalogTableCell | undefined {
  if (!isRecord(value)) return undefined;
  const { row, column } = value;
  return typeof row === "string" && typeof column === "string"
    ? { row, column }
    : undefined;
}

/**
 * One slice's value as the Table holds it — `undefined` = not a value of that slice (nothing is
 * written), `null` = the slice is empty (it is removed: absent is the authored default).
 */
function sliceOf(
  slice: CatalogTableStateSlice,
  value: unknown,
  shape: CatalogTableShape,
): unknown {
  const has = (key: string) =>
    shape.columns.some((column) => column.key === key);
  const columns = (list: unknown) => strings(list)?.filter(has);
  switch (slice) {
    case "ganttTasks":
      if (!shape.expandsGroupsByDefault || !Array.isArray(value)) return;
      return value.every(
        (task) =>
          isRecord(task) &&
          typeof task.key === "string" &&
          (task.color === undefined || typeof task.color === "string") &&
          typeof task.title === "string" &&
          task.title.trim() &&
          (task.parent === undefined || typeof task.parent === "string"),
      )
        ? value
        : undefined;
    case "sort": {
      // (A Table whose request carries no sort holds none — a press, a write, a restored one alike.)
      if (shape.sort === false) return Array.isArray(value) ? null : undefined;
      const sort = sortOf(value, has, shape);
      return sort && (sort.length ? sort : null);
    }
    case "search":
      // (A Table whose request carries no search holds none.)
      return typeof value === "string"
        ? shape.search === false
          ? null
          : value || null
        : undefined;
    case "filters": {
      const tree = catalogFilterTreeRead(value);
      if (!tree) return tree;
      // (What the Table's rows' request cannot carry is not held — Decision 4.)
      const accepted = shape.judgeFilters ? shape.judgeFilters(tree) : tree;
      return accepted.items.length ? accepted : null;
    }
    case "grouping": {
      const list = columns(value);
      if (!list) return undefined;
      // (ADR-315 Phase 5 — the authored grouping is what no slice shows: the same list is no
      //  slice, and an empty list over an authored one is one — 「not grouped」.)
      return same(
        list,
        catalogTableAuthoredKeys(shape, (column) => !!column.grouped),
      )
        ? null
        : list;
    }
    case "columnOrder": {
      const list = columns(value);
      return list && (list.length ? list : null);
    }
    case "hiddenColumns": {
      const list = columns(value);
      if (!list) return undefined;
      // (RAC throws on a Table without a row header column: the last one stays in view.)
      const headers = shape.columns.filter((column) => column.rowHeader);
      const hidden = new Set(list);
      if (headers.length && headers.every((column) => hidden.has(column.key)))
        hidden.delete(headers.at(-1)!.key);
      const out = list.filter((key) => hidden.has(key));
      // (The authored hidden Columns are what no slice shows: the same list is no slice.)
      const authored = catalogTableAuthoredKeys(
        shape,
        (column) => !!column.hidden,
      );
      return authored.length === out.length &&
        authored.every((key) => hidden.has(key))
        ? null
        : out;
    }
    case "pinnedColumns": {
      if (!isRecord(value)) return undefined;
      const start = columns(value.start) ?? [];
      // (A column is pinned at one side: the start side's.)
      const end = (columns(value.end) ?? []).filter(
        (key) => !start.includes(key),
      );
      // (The authored pinned Columns are what no slice shows: the same sides are no slice.)
      const authored = (side: "start" | "end") =>
        catalogTableAuthoredKeys(shape, (column) => column.pinned === side);
      return same(start, authored("start")) && same(end, authored("end"))
        ? null
        : { start, end };
    }
    case "timeline": {
      if (!isRecord(value)) return;
      const { scale, start, end, zoom } = value;
      const validDay = (v: unknown): v is string =>
        catalogTimelineDay(v) !== undefined;
      if (
        !(TABLE_TIMELINE_SCALES as readonly string[]).includes(String(scale)) ||
        !validDay(start) ||
        !validDay(end) ||
        end <= start ||
        typeof zoom !== "number" ||
        !Number.isFinite(zoom)
      )
        return;
      const anchor = value.anchor;
      if (anchor !== undefined && !validDay(anchor)) return;
      const offset = value.offset;
      if (offset !== undefined) {
        if (typeof offset !== "number" || !Number.isFinite(offset)) return;
        const year = new Date(Date.parse(start) + offset).getUTCFullYear();
        if (!(year >= 1 && year <= 9999)) return;
      }
      const hidden = value.hidden;
      return {
        scale,
        start,
        end,
        ...(isOneOf(GANTT_BAR_LABELS, value.barLabel)
          ? { barLabel: value.barLabel }
          : {}),
        ...(isOneOf(GANTT_TIMELINE_LINES, value.timelineLines)
          ? { timelineLines: value.timelineLines }
          : {}),
        ...(Array.isArray(hidden)
          ? { hidden: GANTT_FEATURES.filter((k) => hidden.includes(k)) }
          : {}),
        ...(Array.isArray(value.moves)
          ? {
              moves: value.moves.filter(
                (m): m is GanttRowMove =>
                  isRecord(m) &&
                  typeof m.key === "string" &&
                  typeof m.before === "string" &&
                  (m.after === undefined || typeof m.after === "boolean") &&
                  (m.into === undefined || typeof m.into === "boolean") &&
                  m.key !== m.before,
              ),
            }
          : {}),
        zoom: clampTimelineZoom(zoom),
        ...(anchor ? { anchor } : {}),
        ...(offset !== undefined ? { offset } : {}),
      };
    }
    case "columnWidths": {
      if (!isRecord(value)) return undefined;
      const out: Record<string, number> = {};
      for (const [key, width] of Object.entries(value))
        if (
          has(key) &&
          typeof width === "number" &&
          Number.isFinite(width) &&
          width > 0
        )
          out[key] = width;
      return Object.keys(out).length ? out : null;
    }
    case "treeBy": {
      // (Only a hierarchy the Table lists; the one it shows without a slice is no slice.)
      if (typeof value !== "string" || !shape.treeFields?.includes(value))
        return undefined;
      return value === shape.treeDefault ? null : value;
    }
    case "expandedKeys":
    case "selectedKeys": {
      const keys = keysOf(value);
      if (slice === "expandedKeys" && shape.expandsGroupsByDefault) return keys;
      return keys === undefined ? undefined : keys.length ? keys : null;
    }
    case "pinnedRows": {
      if (!isRecord(value)) return undefined;
      // (A Table whose rows' request cannot ask for rows by key pins none.)
      if (shape.rowPins === false) return null;
      const top = strings(value.top) ?? [];
      const bottom = (strings(value.bottom) ?? []).filter(
        (key) => !top.includes(key),
      );
      return top.length || bottom.length ? { top, bottom } : null;
    }
    case "page":
      return typeof value === "number" && Number.isInteger(value) && value >= 1
        ? value === 1
          ? null
          : value
        : undefined;
    case "cellRanges": {
      if (!Array.isArray(value)) return undefined;
      const out = [];
      for (const item of value) {
        if (!isRecord(item)) return undefined;
        const anchor = cellOf(item.anchor);
        const focus = cellOf(item.focus);
        if (!anchor || !focus || !has(anchor.column) || !has(focus.column))
          continue;
        out.push({ anchor, focus });
      }
      return out.length ? out : null;
    }
  }
}

const SLICES = [
  "ganttTasks",
  ...CATALOG_TABLE_DATA_SLICES,
  ...CATALOG_TABLE_COLUMN_SLICES,
  "expandedKeys",
  "pinnedRows",
  "selectedKeys",
  "page",
  "cellRanges",
] as const satisfies readonly CatalogTableStateSlice[];

/**
 * The state after `patch` is written over it — the rules between slices (breakdown §4.4):
 * a column the Table does not have is dropped, an emptied slice is removed, and a data slice
 * changing goes back to the first page (unless the patch writes a page itself). The same state
 * comes back when nothing changes.
 */
export function catalogTableStateWith(
  state: CatalogTableState,
  patch: Readonly<Record<string, unknown>>,
  shape: CatalogTableShape,
): CatalogTableState {
  const next: Record<string, unknown> = { ...state };
  let changed = false;
  let data = false;
  for (const slice of SLICES) {
    if (!Object.prototype.hasOwnProperty.call(patch, slice)) continue;
    const value = sliceOf(slice, patch[slice], shape);
    if (value === undefined) continue;
    const before = (state as Record<string, unknown>)[slice];
    if (value === null ? before === undefined : same(before, value)) continue;
    if (value === null) delete next[slice];
    else next[slice] = value;
    changed = true;
    if ((CATALOG_TABLE_DATA_SLICES as readonly string[]).includes(slice))
      data = true;
  }
  // (ADR-342 Decision 8 — another hierarchy: the open rows each hierarchy had stay with it.)
  if (
    next.treeBy !== state.treeBy &&
    !Object.prototype.hasOwnProperty.call(patch, "expandedKeys")
  ) {
    const own = shape.treeDefault ?? "";
    const left = state.treeBy ?? own;
    const shown = (next.treeBy as string | undefined) ?? own;
    const open: Record<string, "all" | readonly string[]> = {
      ...state.treeOpen,
    };
    if (state.expandedKeys !== undefined) open[left] = state.expandedKeys;
    const back = open[shown];
    delete open[shown];
    if (back !== undefined) next.expandedKeys = back;
    else delete next.expandedKeys;
    if (Object.keys(open).length) next.treeOpen = open;
    else delete next.treeOpen;
    changed = true;
  }
  if (
    data &&
    next.page !== undefined &&
    !Object.prototype.hasOwnProperty.call(patch, "page")
  )
    delete next.page;
  return changed ? (next as CatalogTableState) : state;
}

/** A value from outside the session (the browser's memory · a rule's value) as a state. */
export function catalogTableStateRead(
  value: unknown,
  shape: CatalogTableShape,
): CatalogTableState {
  return isRecord(value) ? catalogTableStateWith({}, value, shape) : {};
}

/** What a browser keeps of the state: the column slices and the sort (breakdown §4.2). */
export function catalogTableStateRemembered(
  state: CatalogTableState,
): CatalogTableState {
  const out: Record<string, unknown> = {};
  for (const slice of REMEMBERED_SLICES)
    if (state[slice] !== undefined) out[slice] = state[slice];
  return out as CatalogTableState;
}

/** The browser key of a project's remembered Table states (`{ [table record id]: state }`). */
export const CATALOG_TABLE_STATE_STORAGE_PREFIX = "composition:table-state:v1:";
/** A browser storage as the remembered states read it (`localStorage`'s shape). */
export interface CatalogTableStateStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * A project's remembered Table states as stored — `{}` for no storage, no entry, or a value that
 * is not an object (each Table's value is read through `catalogTableStateRead` by its reader).
 */
export function catalogStoredTableStates(
  storage: CatalogTableStateStorage | null | undefined,
  projectId: string,
): Record<string, unknown> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(
      `${CATALOG_TABLE_STATE_STORAGE_PREFIX}${projectId}`,
    );
    const value: unknown = raw ? JSON.parse(raw) : undefined;
    return isRecord(value) ? value : {};
  } catch {
    return {};
  }
}
/** Stores a project's remembered Table states (none left = the key is removed). */
export function catalogStoreTableStates(
  storage: CatalogTableStateStorage,
  projectId: string,
  states: Readonly<Record<string, unknown>>,
): void {
  const key = `${CATALOG_TABLE_STATE_STORAGE_PREFIX}${projectId}`;
  try {
    if (Object.keys(states).length)
      storage.setItem(key, JSON.stringify(states));
    else storage.removeItem(key);
  } catch {
    // (A full · blocked storage: the state stays the session's.)
  }
}
