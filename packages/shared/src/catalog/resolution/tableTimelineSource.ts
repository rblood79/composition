import type { CatalogBoundRow, CatalogRowWindowKeys } from "./resolver";
/** A Table's projected rows in its visible order. Geometry is read by the lazy renderers. */
export interface TimelineTask {
  key: string;
  title: string;
  start: unknown;
  end?: unknown;
  progress?: unknown;
  predecessors?: unknown;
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
  rows: TimelineTask[];
  zoom?: number;
  snapUnits?: number;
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
    successors = new Map<string, string[]>();
  function visit(row: CatalogBoundRow) {
    byKey.set(row.key, row);
    const predecessors = row.dateAxis?.predecessors;
    if (Array.isArray(predecessors))
      for (const predecessor of predecessors) {
        const key = String(predecessor),
          list = successors.get(key) ?? [];
        list.push(row.key);
        successors.set(key, list);
      }
    row.children?.forEach(visit);
  }
  ordered.forEach(visit);
  return { byKey, successors };
}
const positions = new WeakMap<object, Map<string, number>>();
function taskOf(row: CatalogBoundRow, parentKey?: string): TimelineTask {
  const axis = row.dateAxis;
  return {
    key: row.key,
    parentKey,
    summary: row.tree?.parent || !!row.group,
    title: String(axis?.title ?? row.values.label ?? row.key),
    start: axis?.start,
    end: axis?.end,
    progress: axis?.progress,
    predecessors: axis?.predecessors,
  };
}
/** 양쪽 중 한 작업만 창에 있으면 반대쪽은 가장자리 바깥의 행으로 둔다. 표 전체의 선을 매번 만들지 않는다. */
function windowPeers(tasks: TimelineTask[], bound: TimelineBoundWindow) {
  const window = (bound.shown as { window?: CatalogRowWindowKeys }).window;
  if (!window) return;
  let index = linksByOrder.get(bound.ordered);
  if (!index) {
    index = linkIndex(bound.ordered);
    linksByOrder.set(bound.ordered, index);
  }
  let order = positions.get(window.keys);
  if (!order) {
    order = new Map(window.keys.map((key, i) => [key, i]));
    positions.set(window.keys, order);
  }
  const visible = new Set(tasks.map((t) => t.key)),
    peers = new Set<string>();
  for (const task of tasks) {
    if (Array.isArray(task.predecessors))
      for (const k of task.predecessors) peers.add(String(k));
    for (const k of index.successors.get(task.key) ?? []) peers.add(k);
  }
  const before: TimelineTask[] = [],
    after: TimelineTask[] = [];
  for (const key of peers) {
    const row = index.byKey.get(key),
      place = order.get(key);
    if (!row || visible.has(key) || place === undefined) continue;
    const task = taskOf(row);
    if (Array.isArray(task.predecessors))
      task.predecessors = task.predecessors.filter((k) =>
        visible.has(String(k)),
      );
    (place < window.start ? before : after).push(task);
  }
  return { before, after };
}
type Props = Readonly<Record<string, unknown>>;
export function tableTimelineSource<T extends { readonly sourceId?: string }>(
  axis: Props,
  rows: readonly T[],
  propsOf: (node: T) => Props,
  kids: (node: T) => readonly T[],
  typeOf: (node: T) => string,
  columns: readonly string[],
  boundRows?: TimelineBoundWindow,
  state?: import("../runtime/tableState").TableTimelineState,
): TimelineTableSource {
  const index = (key: string, fallback: number) => {
    const i = columns.indexOf(key);
    return i < 0 ? fallback : i;
  };
  const tasks: TimelineTask[] = [];
  function add(row: T, parentKey?: string) {
    const p = propsOf(row),
      children = kids(row),
      key = String(p.id ?? row.sourceId ?? tasks.length);
    const values = children
      .filter((node) => typeOf(node) === "Cell")
      .map((node) => propsOf(node).children);
    tasks.push({
      key,
      parentKey,
      title: String(values[index("task", 0)] ?? key),
      start: values[index("start", 1)],
      end: values[index("end", 2)],
      progress: values[index("timeline", 3)],
    });
    for (const child of children) if (typeOf(child) === "Row") add(child, key);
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
    ...(boundRows ? windowPeers(tasks, boundRows) : {}),
    scale: state?.scale ?? axis.axisScale,
    start: state?.start ?? axis.axisStart,
    end: state?.end ?? axis.axisEnd,
    zoom: state?.zoom ?? Math.max(0.5, Math.min(3, Number(axis.axisZoom) || 1)),
    snapUnits: Math.max(1, Math.round(Number(axis.snapUnits) || 1)),
    readOnly: axis.isReadOnly === true,
    timeZone: axis.timeZone,
    weekends: axis.showWeekends !== false,
    today: axis.showToday !== false,
  };
}

/** Part → Row/TableHeader → Table. Nested data rows use the same ancestor walk. */
export function timelineOwner<
  T extends { parentId: string; props: Readonly<Record<string, unknown>> },
>(part: T, get: (id: string) => T | undefined) {
  if (typeof part.props.catalogTimelinePart !== "string") return;
  for (let owner = get(part.parentId); owner; owner = get(owner.parentId))
    if (typeof owner.props.catalogTimelineSource === "string") return owner;
}
