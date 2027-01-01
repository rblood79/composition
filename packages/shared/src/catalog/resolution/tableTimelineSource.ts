import {
  GANTT_BAR_LABELS,
  GANTT_FEATURES,
  GANTT_TIMELINE_LINES,
  type GanttFeature,
  type GanttRowMove,
} from "../runtime/tableState";
import type { CatalogBoundRow } from "./resolver";
import {
  catalogUnavailableDatesFit,
  type CatalogUnavailableDate,
} from "../document/unavailableDates";
/** A Table's projected rows in its visible order. Geometry is read by the lazy renderers. */
export interface TimelineTask {
  storeKey?: string;
  key: string;
  title: string;
  start: unknown;
  end?: unknown;
  progress?: unknown;
  predecessors?: unknown;
  color?: string;
  resource?: string;
  events?: TimelineTask[];
  baselineStart?: unknown;
  baselineEnd?: unknown;
  readOnly?: boolean;
  draggable?: boolean;
  resizable?: boolean;
  recurrence?: string;
  recurringEventId?: string;
  originalStart?: unknown;
  excludedStarts?: readonly unknown[];
  parentKey?: string;
  summary?: boolean;
}
export interface TimelineBoundWindow {
  readonly shown: readonly CatalogBoundRow[];
  readonly ordered: readonly CatalogBoundRow[];
}
export interface TimelineTableSource {
  summaryRows?: TimelineTask[];
  rows: TimelineTask[];
  zoom?: number;
  offset?: number;
  snapUnits?: number;
  hidden?: import("../runtime/tableState").GanttFeature[];
  barLabel?: "inside" | "outside" | "auto";
  timelineLines?: "vertical" | "both" | "none";
  /** 2026-12-06 — the list boundary's handle (the Gantt root's 「Handle: Line | Pill」). */
  handleVariant?: "line" | "pill";
  moves?: GanttRowMove[];
  overlapPolicy?: "allow" | "clamp" | "reject";
  holidays?: CatalogUnavailableDate[];
  nonWorkingDays?: number[];
  workingDayMoves?: boolean;
  scheduleMode?: "single" | "multiple";
  readOnly?: boolean;
  scale: unknown;
  start: unknown;
  end: unknown;
  timeZone: unknown;
  /** ADR-336 사용자 결정 2 — the Gantt root's `firstDayOfWeek` (unset = the locale's). */
  firstDayOfWeek?: unknown;
  weekends: boolean;
  today: boolean;
}
const rowsByOrder = new WeakMap<object, Map<string, CatalogBoundRow>>();
function rowIndex(ordered: readonly CatalogBoundRow[]) {
  const byKey = new Map<string, CatalogBoundRow>();
  function visit(row: CatalogBoundRow) {
    byKey.set(row.key, row);
    row.children?.forEach(visit);
  }
  ordered.forEach(visit);
  return byKey;
}
function taskOf(row: CatalogBoundRow, parentKey?: string): TimelineTask {
  const axis = row.dateAxis;
  return {
    key: row.key,
    storeKey: row.scheduleStoreKey,
    parentKey,
    summary: row.tree?.parent || !!row.group,
    title: String(axis?.title ?? row.values.label ?? row.key),
    start: axis?.start,
    end: axis?.end,
    progress: axis?.progress,
    // (ADR-341 — a choice color role: its Badge variant; Timeline's status stays raw on the axis.)
    color:
      typeof (row.scheduleColor ?? axis?.color) === "string"
        ? ((row.scheduleColor ?? axis?.color) as string)
        : undefined,
    resource: typeof axis?.resource === "string" ? axis.resource : undefined,
    events: row.scheduleEvents?.map((event) => taskOf(event, parentKey)),
    baselineStart: axis?.baselineStart,
    baselineEnd: axis?.baselineEnd,
    readOnly: axis?.readOnly === true,
    draggable: axis?.draggable !== false,
    resizable: axis?.resizable !== false,
    recurrence:
      typeof axis?.recurrence === "string" ? axis.recurrence : undefined,
    recurringEventId:
      typeof axis?.recurringEventId === "string"
        ? axis.recurringEventId
        : undefined,
    originalStart: axis?.originalStart,
    excludedStarts: row.scheduleExcludedStarts,
    predecessors: axis?.predecessors,
  };
}
/**
 * A summary row's children that are not drawn (a collapsed tree's) — its span reads them. (ADR-334
 * Phase 4 — the axis reads every row shown, never a window's: `ganttAxisRows`.)
 */
function summaryChildren(tasks: TimelineTask[], bound: TimelineBoundWindow) {
  if (!tasks.some((task) => task.summary)) return;
  let byKey = rowsByOrder.get(bound.ordered);
  if (!byKey) {
    byKey = rowIndex(bound.ordered);
    rowsByOrder.set(bound.ordered, byKey);
  }
  const visible = new Map(tasks.map((task) => [task.key, task]));
  const summaryRows: TimelineTask[] = [];
  const visited = new Set<string>();
  function collectChildren(parent: CatalogBoundRow) {
    if (visited.has(parent.key)) return;
    visited.add(parent.key);
    for (const child of parent.scheduleChildren ?? parent.children ?? []) {
      if (child.placeholder || child.detail) continue;
      const drawn = visible.get(child.key);
      if (drawn) drawn.parentKey = parent.key;
      else summaryRows.push(taskOf(child, parent.key));
      collectChildren(child);
    }
  }
  for (const task of tasks) {
    const row = task.summary && byKey.get(task.key);
    if (row) collectChildren(row);
  }
  return summaryRows.length ? { summaryRows } : undefined;
}
type Props = Readonly<Record<string, unknown>>;
/**
 * The Gantt root's 「Unavailable dates」 (`nonWorkingDays` — the Calendar's same value: weekdays ·
 * days · periods, `unavailableDates.ts`) as the schedule's off weekdays and holidays. A period
 * stays a period (`ganttHolidayThrough` compares it). No weekdays = the default weekend
 * (`tableTimelineDates.ts`).
 */
function ganttNonWorkingDays(value: unknown): {
  holidays: CatalogUnavailableDate[];
  nonWorkingDays?: number[];
} {
  if (!catalogUnavailableDatesFit(value)) return { holidays: [] };
  return {
    holidays: [...(value.dates ?? [])],
    ...(value.weekdays?.length ? { nonWorkingDays: [...value.weekdays] } : {}),
  };
}

function ganttEnum<V extends string>(value: unknown, values: readonly V[]) {
  return values.find((item) => item === value);
}
function ganttHidden(value: unknown): GanttFeature[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const hidden = GANTT_FEATURES.filter((feature) => value.includes(feature));
  return hidden.length ? hidden : undefined;
}

/** A Gantt time axis' view — its Table state's, else the Gantt root's start values (ADR-334). */
export type TimelineAxisView = Pick<
  TimelineTableSource,
  | "scale"
  | "start"
  | "end"
  | "offset"
  | "zoom"
  | "barLabel"
  | "timelineLines"
  | "handleVariant"
  | "hidden"
  | "moves"
>;
/** A Gantt time axis without its view: the tasks and the Gantt root's settings. */
export type TimelineAxisTasks = Omit<
  TimelineTableSource,
  keyof TimelineAxisView
>;

/**
 * A Gantt's time axis tasks: its Table's rows read with the Gantt root's props (`axis` — its
 * settings, ADR-334). The view is apart (`tableTimelineView`): a view write (the tree's width, the
 * scale) leaves the tasks — and their text on the record — as they were.
 */
export function tableTimelineTasks<T extends { readonly sourceId?: string }>(
  axis: Props,
  rows: readonly T[],
  propsOf: (node: T) => Props,
  kids: (node: T) => readonly T[],
  typeOf: (node: T) => string,
  columns: readonly string[],
  boundRows?: TimelineBoundWindow,
  expandedKeys?: "all" | readonly string[],
): TimelineAxisTasks {
  const index = (key: string, fallback: number) => {
    const i = columns.indexOf(key);
    return i < 0 ? fallback : i;
  };
  const tasks: TimelineTask[] = [];
  const summaryRows: TimelineTask[] = [];
  const open = Array.isArray(expandedKeys) ? new Set(expandedKeys) : undefined;
  function add(row: T, parentKey?: string, visible = true) {
    const p = propsOf(row),
      children = kids(row),
      key = String(p.id ?? row.sourceId ?? tasks.length);
    const values = children
      .filter((node) => typeOf(node) === "Cell")
      .map((node) => propsOf(node).children);
    const childRows = children.filter((node) => typeOf(node) === "Row");
    (visible ? tasks : summaryRows).push({
      key,
      parentKey,
      ...(childRows.length ? { summary: true } : {}),
      ...(typeof p.catalogGanttColor === "string"
        ? { color: p.catalogGanttColor }
        : {}),
      title: String(values[index("task", 0)] ?? key),
      start: values[index("start", 1)],
      end: values[index("end", 2)],
      progress: values[index("timeline", 3)],
    });
    for (const child of childRows)
      add(child, key, visible && (!open || open.has(key)));
  }
  function addBound(row: CatalogBoundRow, parentKey?: string) {
    if (row.placeholder || row.detail) return;
    tasks.push(taskOf(row, parentKey));
    for (const child of row.children ?? []) addBound(child, row.key);
  }
  if (boundRows) {
    // 겹친 창의 Row 레코드는 Table이 보존하므로, 시간축도 같은 창의 원래 데이터를 읽는다.
    const parents: string[] = [];
    for (const row of boundRows.shown) {
      const depth = row.tree?.depth ?? row.group?.depth ?? 0;
      addBound(row, parents[depth - 1]);
      parents[depth] = row.key;
    }
  } else for (const row of rows) add(row);
  return {
    rows: tasks,
    ...(summaryRows.length ? { summaryRows } : {}),
    ...(boundRows ? summaryChildren(tasks, boundRows) : {}),
    overlapPolicy:
      axis.overlapPolicy === "clamp" || axis.overlapPolicy === "reject"
        ? axis.overlapPolicy
        : "allow",
    scheduleMode: axis.scheduleMode === "single" ? "single" : "multiple",
    workingDayMoves: axis.workingDayMoves === true,
    ...ganttNonWorkingDays(axis.nonWorkingDays),
    snapUnits: Math.max(1, Math.round(Number(axis.snapUnits) || 1)),
    readOnly: axis.isReadOnly === true,
    timeZone: axis.timeZone,
    ...(axis.firstDayOfWeek ? { firstDayOfWeek: axis.firstDayOfWeek } : {}),
    weekends: axis.showWeekends !== false,
    today: axis.showToday !== false,
  };
}

/** A Gantt time axis' view: its Table state's (`state`), else the Gantt root's `default*` props. */
export function tableTimelineView(
  axis: Props,
  state?: import("../runtime/tableState").TableTimelineState,
): TimelineAxisView {
  return {
    scale: state?.scale ?? axis.defaultScale,
    start: state?.anchor ?? state?.start ?? axis.defaultDate,
    end: state?.end,
    offset: state?.offset,
    zoom:
      state?.zoom ?? Math.max(0.5, Math.min(3, Number(axis.defaultZoom) || 1)),
    barLabel: state?.barLabel ?? ganttEnum(axis.barLabel, GANTT_BAR_LABELS),
    timelineLines:
      state?.timelineLines ??
      ganttEnum(axis.timelineLines, GANTT_TIMELINE_LINES),
    ...(axis.handleVariant === "pill"
      ? { handleVariant: "pill" as const }
      : {}),
    hidden: state?.hidden ?? ganttHidden(axis.hiddenFeatures),
    moves: state?.moves,
  };
}

/**
 * The parsed tasks of a Gantt Table record (`catalogTimelineSource`): each record's props hold
 * theirs (any number of Gantts drawn again parse nothing), and a record's new props — a view write
 * — find the parse of the same text (`tableColumns` keeps the text while the rows and settings are
 * the same) among the few last ones, most recent last: the 5,000 tasks are not parsed again.
 */
const TASKS_BY_PROPS = new WeakMap<object, TimelineTableSource>();
const TASK_TEXTS = new Map<string, TimelineTableSource>();
const TASK_TEXTS_KEPT = 8;
/**
 * A Gantt Table record's axis tasks — without its view (`catalogTimelineSourceOf` has both).
 * (A text that holds the view too — a test's record — reads as it is.)
 */
export function catalogTimelineTasksOf(
  props: Readonly<Record<string, unknown>>,
): TimelineTableSource | undefined {
  const held = TASKS_BY_PROPS.get(props);
  if (held) return held;
  const text = props.catalogTimelineSource;
  if (typeof text !== "string") return undefined;
  let parsed = TASK_TEXTS.get(text);
  if (parsed) TASK_TEXTS.delete(text);
  else parsed = JSON.parse(text) as TimelineTableSource;
  TASK_TEXTS.set(text, parsed);
  if (TASK_TEXTS.size > TASK_TEXTS_KEPT)
    TASK_TEXTS.delete(TASK_TEXTS.keys().next().value!);
  TASKS_BY_PROPS.set(props, parsed);
  return parsed;
}
const VIEWS = new WeakMap<object, Partial<TimelineAxisView>>();
/** A Gantt Table record's axis view (`catalogTimelineView`) — `undefined` when it has none. */
export function catalogTimelineViewOf(
  props: Readonly<Record<string, unknown>>,
): Partial<TimelineAxisView> | undefined {
  const text = props.catalogTimelineView;
  if (typeof text !== "string") return undefined;
  let view = VIEWS.get(props);
  if (!view) VIEWS.set(props, (view = JSON.parse(text) as TimelineAxisView));
  return view;
}
const SOURCES = new WeakMap<object, TimelineTableSource>();
/** A Gantt Table record's time axis: its tasks with its view. */
export function catalogTimelineSourceOf(
  props: Readonly<Record<string, unknown>>,
): TimelineTableSource | undefined {
  const held = SOURCES.get(props);
  if (held) return held;
  const tasks = catalogTimelineTasksOf(props);
  if (!tasks) return undefined;
  const view = catalogTimelineViewOf(props);
  const source = view ? { ...tasks, ...view } : tasks;
  SOURCES.set(props, source);
  return source;
}

export function isGanttPart(props: Readonly<Record<string, unknown>>) {
  return typeof props.catalogTimelinePart === "string";
}
/** Part → Row/TableHeader → Table. Nested data rows use the same ancestor walk. */
export function timelineOwner<
  T extends {
    parentId: string;
    children: readonly string[];
    props: Readonly<Record<string, unknown>>;
  },
>(part: T, get: (id: string) => T | undefined) {
  for (let owner = get(part.parentId); owner; owner = get(owner.parentId))
    if (typeof owner.props.catalogTimelineSource === "string") return owner;
}

const resourceRows = new WeakMap<
  readonly CatalogBoundRow[],
  { scope: string; rows: readonly CatalogBoundRow[] }
>();

/** Group schedules before the Table takes its row window, keeping each event's own store identity. */
export function ganttResourceRows(
  rows: readonly CatalogBoundRow[],
  scope = "",
): readonly CatalogBoundRow[] {
  const cached = resourceRows.get(rows);
  if (cached?.scope === scope) return cached.rows;
  const exceptions = new Map<string, CatalogBoundRow[]>();
  const seriesByKey = new Map(
    rows.filter((row) => row.dateAxis?.recurrence).map((row) => [row.key, row]),
  );
  for (const row of rows) {
    const series = row.dateAxis?.recurringEventId;
    if (typeof series !== "string" || !seriesByKey.has(series)) continue;
    const items = exceptions.get(series) ?? [];
    items.push(row);
    exceptions.set(series, items);
  }
  if (
    !exceptions.size &&
    !rows.some((row) => row.children?.length || row.dateAxis?.resource != null)
  ) {
    resourceRows.set(rows, { scope, rows });
    return rows;
  }
  const tracks = new Map<string, CatalogBoundRow[]>();
  const keys = new Set(rows.map((row) => row.key));
  const result: CatalogBoundRow[] = [];
  for (const row of rows) {
    const series = row.dateAxis?.recurringEventId;
    const original =
      typeof series === "string" ? seriesByKey.get(series) : undefined;
    const raw = row.dateAxis?.resource ?? original?.dateAxis?.resource;
    const resource =
      typeof raw === "string" || typeof raw === "number"
        ? String(raw)
        : undefined;
    if (!resource || row.children?.length || row.group || row.tree?.parent) {
      if (!resource && typeof series === "string" && exceptions.has(series))
        continue;
      const children =
        row.children &&
        ganttResourceRows(
          row.children,
          scope + "/" + encodeURIComponent(row.key),
        );
      const overrides = exceptions.get(row.key);
      const source = overrides
        ? {
            ...row,
            scheduleExcludedStarts: overrides.map(
              (event) => event.dateAxis?.originalStart,
            ),
          }
        : row;
      result.push(
        overrides || children !== row.children
          ? {
              ...row,
              children,
              ...(overrides
                ? {
                    scheduleEvents: [
                      source,
                      ...overrides.filter((event) => !event.dateAxis?.resource),
                    ],
                  }
                : {}),
            }
          : row,
      );
      continue;
    }
    let events = tracks.get(resource);
    if (!events) {
      events = [];
      tracks.set(resource, events);
      let key =
        "gantt-resource:" +
        (scope ? scope + "/" + encodeURIComponent(resource) : resource);
      while (keys.has(key)) key = "_" + key;
      keys.add(key);
      // (Grouped by the stored value — two people may share a name — and named by the shown one.)
      const named = row.dateAxis?.resource != null ? row : original;
      const name = named?.scheduleResourceLabel ?? resource;
      result.push({
        key,
        values: { label: name, task: name, title: name },
        dateAxis: { title: name, resource },
        scheduleEvents: events,
      });
    }
    const overrides = exceptions.get(row.key);
    events.push(
      overrides
        ? {
            ...row,
            scheduleExcludedStarts: overrides.map(
              (event) => event.dateAxis?.originalStart,
            ),
          }
        : row,
    );
  }
  resourceRows.set(rows, { scope, rows: result });
  return result;
}

/** Move whole subtrees at the target row's depth. Dropping a parent among its descendants is a no-op. */
export function orderGanttHierarchy<T>(
  rows: readonly T[],
  moves: readonly GanttRowMove[],
  keyOf: (row: T) => string,
  childrenOf: (row: T) => readonly T[],
  rebuild: (row: T, children: readonly T[], depth: number) => T,
) {
  type Entry = { row: T; parent?: Entry; children: Entry[] };
  const byKey = new Map<string, Entry>();
  function index(row: T, parent?: Entry): Entry {
    const entry: Entry = { row, parent, children: [] };
    byKey.set(keyOf(row), entry);
    entry.children = childrenOf(row).map((child) => index(child, entry));
    return entry;
  }
  const roots = rows.map((row) => index(row));
  for (const move of moves) {
    const source = byKey.get(move.key),
      target = byKey.get(move.before);
    if (!source || !target || source === target) continue;
    let ancestor = target.parent;
    while (ancestor && ancestor !== source) ancestor = ancestor.parent;
    if (ancestor === source) continue;
    const old = source.parent?.children ?? roots;
    old.splice(old.indexOf(source), 1);
    if (move.into === true) {
      target.children.push(source);
      source.parent = target;
      continue;
    }
    const next = target.parent?.children ?? roots;
    next.splice(next.indexOf(target) + Number(move.after === true), 0, source);
    source.parent = target.parent;
  }
  function flatten(entry: Entry, depth: number): T {
    return rebuild(
      entry.row,
      entry.children.map((child) => flatten(child, depth + 1)),
      depth,
    );
  }
  return roots.map((entry) => flatten(entry, 0));
}

const orderedTrees = new WeakMap<
  readonly CatalogBoundRow[],
  { moves: readonly GanttRowMove[]; rows: readonly CatalogBoundRow[] }
>();
export function orderGanttTree(
  rows: readonly CatalogBoundRow[],
  moves: readonly GanttRowMove[] | undefined,
): readonly CatalogBoundRow[] {
  if (!moves?.length) return rows;
  const previous = orderedTrees.get(rows);
  if (
    previous &&
    (previous.moves === moves ||
      (moves.length === previous.moves.length &&
        moves.every(
          (move, i) =>
            move.key === previous.moves[i]?.key &&
            move.before === previous.moves[i]?.before &&
            move.after === previous.moves[i]?.after &&
            move.into === previous.moves[i]?.into,
        )))
  )
    return previous.rows;
  const ordered = orderGanttHierarchy(
    rows,
    moves,
    (row) => row.key,
    (row) => row.children ?? [],
    (row, children, depth) => {
      const previous = row.children ?? [];
      const same =
        previous.length === children.length &&
        children.every((child, index) => previous[index] === child);
      if (
        same &&
        (!row.tree || row.tree.depth === depth) &&
        (!row.group || row.group.depth === depth)
      )
        return row;
      // (A closed group holds its rows for its summary only — a row moved into it stays hidden.)
      if (row.scheduleChildren && !previous.length && children.length)
        return {
          ...row,
          scheduleChildren: [...row.scheduleChildren, ...children],
        };
      return {
        ...row,
        children: children.length ? children : undefined,
        ...(row.tree
          ? {
              tree: {
                ...row.tree,
                depth,
                parent: !!children.length || !!row.scheduleChildren?.length,
              },
            }
          : {}),
        ...(row.group ? { group: { ...row.group, depth } } : {}),
      };
    },
  );
  orderedTrees.set(rows, { moves, rows: ordered });
  return ordered;
}
