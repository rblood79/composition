import {
  GANTT_FEATURES,
  type GanttFeature,
  type GanttRowMove,
} from "../runtime/tableState";
import type { CatalogBoundRow, CatalogRowWindowKeys } from "./resolver";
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
  before?: TimelineTask[];
  after?: TimelineTask[];
  summaryRows?: TimelineTask[];
  rows: TimelineTask[];
  zoom?: number;
  offset?: number;
  snapUnits?: number;
  hidden?: import("../runtime/tableState").GanttFeature[];
  treeWidth?: number;
  barLabel?: "inside" | "outside" | "auto";
  timelineLines?: "vertical" | "both" | "none";
  moves?: GanttRowMove[];
  overlapPolicy?: "allow" | "clamp" | "reject";
  holidays?: string[];
  nonWorkingDays?: number[];
  workingDayMoves?: boolean;
  scheduleMode?: "single" | "multiple";
  readOnly?: boolean;
  scale: unknown;
  start: unknown;
  end: unknown;
  timeZone: unknown;
  weekends: boolean;
  today: boolean;
}
const linksByOrder = new WeakMap<object, ReturnType<typeof linkIndex>>();
function linkIndex(ordered: readonly CatalogBoundRow[]) {
  const byKey = new Map<string, CatalogBoundRow>(),
    trackByEvent = new Map<string, string>(),
    successors = new Map<string, string[]>();
  function visit(row: CatalogBoundRow) {
    byKey.set(row.key, row);
    for (const event of row.scheduleEvents ?? [row]) {
      trackByEvent.set(event.key, row.key);
      const predecessors = event.dateAxis?.predecessors;
      if (!Array.isArray(predecessors)) continue;
      for (const predecessor of predecessors) {
        const key = String(predecessor);
        const list = successors.get(key) ?? [];
        list.push(row.key);
        successors.set(key, list);
      }
    }
    row.children?.forEach(visit);
  }
  ordered.forEach(visit);
  return { byKey, successors, trackByEvent };
}
const positions = new WeakMap<object, Map<string, number>>();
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
    color: typeof axis?.color === "string" ? axis.color : undefined,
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
/** 양쪽 중 한 작업만 창에 있으면 반대쪽은 가장자리 바깥의 행으로 둔다. 표 전체의 선을 매번 만들지 않는다. */
function windowPeers(tasks: TimelineTask[], bound: TimelineBoundWindow) {
  const window = (bound.shown as { window?: CatalogRowWindowKeys }).window;
  if (!window && !tasks.some((task) => task.summary)) return;
  let index = linksByOrder.get(bound.ordered);
  if (!index) {
    index = linkIndex(bound.ordered);
    linksByOrder.set(bound.ordered, index);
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
    const row = task.summary && index.byKey.get(task.key);
    if (row) collectChildren(row);
  }
  const summary = summaryRows.length ? { summaryRows } : {};
  if (!window) return summary;
  let order = positions.get(window.keys);
  if (!order) {
    order = new Map(window.keys.map((key, i) => [key, i]));
    positions.set(window.keys, order);
  }
  const peers = new Set<string>();
  const visibleEvents = new Set<string>();
  for (const track of tasks) {
    for (const task of track.events ?? [track]) {
      visibleEvents.add(task.key);
      if (Array.isArray(task.predecessors))
        for (const key of task.predecessors) {
          const peer = index.trackByEvent.get(String(key));
          if (peer) peers.add(peer);
        }
      for (const key of index.successors.get(task.key) ?? []) peers.add(key);
    }
  }
  const before: TimelineTask[] = [],
    after: TimelineTask[] = [];
  for (const key of peers) {
    const row = index.byKey.get(key),
      place = order.get(key);
    if (!row || visible.has(key) || place === undefined) continue;
    const task = taskOf(row);
    for (const event of task.events ?? [task]) {
      if (Array.isArray(event.predecessors))
        event.predecessors = event.predecessors.filter((key) =>
          visibleEvents.has(String(key)),
        );
    }
    (place < window.start ? before : after).push(task);
  }
  return { before, after, ...summary };
}
type Props = Readonly<Record<string, unknown>>;
const GANTT_BAR_LABELS = ["inside", "outside", "auto"] as const;
const GANTT_LINES = ["vertical", "both", "none"] as const;
function ganttEnum<V extends string>(value: unknown, values: readonly V[]) {
  return values.find((item) => item === value);
}
function ganttHidden(value: unknown): GanttFeature[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const hidden = GANTT_FEATURES.filter((feature) => value.includes(feature));
  return hidden.length ? hidden : undefined;
}

/**
 * A Gantt's time axis: its Table's rows read with the Gantt root's props (`axis` — the start
 * values and settings, ADR-334) and the Table state's view.
 */
export function tableTimelineSource<T extends { readonly sourceId?: string }>(
  axis: Props,
  rows: readonly T[],
  propsOf: (node: T) => Props,
  kids: (node: T) => readonly T[],
  typeOf: (node: T) => string,
  columns: readonly string[],
  boundRows?: TimelineBoundWindow,
  state?: import("../runtime/tableState").TableTimelineState,
  expandedKeys?: "all" | readonly string[],
): TimelineTableSource {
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
    ...(boundRows ? windowPeers(tasks, boundRows) : {}),
    // (ADR-334 — the start values are the Gantt root's `default*` props, the view its state.)
    scale: state?.scale ?? axis.defaultScale,
    start: state?.anchor ?? state?.start ?? axis.defaultDate,
    end: state?.end,
    offset: state?.offset,
    zoom:
      state?.zoom ?? Math.max(0.5, Math.min(3, Number(axis.defaultZoom) || 1)),
    barLabel: state?.barLabel ?? ganttEnum(axis.barLabel, GANTT_BAR_LABELS),
    timelineLines:
      state?.timelineLines ?? ganttEnum(axis.timelineLines, GANTT_LINES),
    hidden: state?.hidden ?? ganttHidden(axis.hiddenFeatures),
    moves: state?.moves,
    treeWidth:
      state?.treeWidth ??
      (typeof axis.defaultTreeWidth === "number"
        ? axis.defaultTreeWidth
        : undefined),
    overlapPolicy:
      axis.overlapPolicy === "clamp" || axis.overlapPolicy === "reject"
        ? axis.overlapPolicy
        : "allow",
    scheduleMode: axis.scheduleMode === "single" ? "single" : "multiple",
    workingDayMoves: axis.workingDayMoves === true,
    holidays:
      typeof axis.holidays === "string"
        ? axis.holidays
            .split(/[,\s]+/)
            .filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day))
        : [],
    nonWorkingDays:
      typeof axis.nonWorkingDays === "string"
        ? [
            ...new Set(
              axis.nonWorkingDays
                .split(/[,\s]+/)
                .filter((day) => /^[0-6]$/.test(day))
                .map(Number),
            ),
          ]
        : undefined,
    snapUnits: Math.max(1, Math.round(Number(axis.snapUnits) || 1)),
    readOnly: axis.isReadOnly === true,
    timeZone: axis.timeZone,
    weekends: axis.showWeekends !== false,
    today: axis.showToday !== false,
  };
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
      result.push({
        key,
        values: { label: resource, task: resource, title: resource },
        dateAxis: { title: resource, resource },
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
