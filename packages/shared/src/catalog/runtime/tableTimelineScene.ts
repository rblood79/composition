import { ganttScheduleTracks } from "./ganttScheduleTracks";
import { GANTT_DEFAULT_BAR_LABEL } from "../rule/tableTimeline";
import { DateFormatter } from "@internationalized/date";
import {
  ganttAxisAnchor,
  ganttTimeAxis,
  timelineDayText,
} from "./tableTimelineDates";
import {
  dateAxisX,
  DATE_AXIS_SCALES,
  layoutDateAxisRows,
  type DateAxisScale,
  type DateAxisRow,
} from "@composition/rendering/schedule/dateAxis";
import {
  readScheduleInstant,
  readScheduleSpan,
  resolveScheduleTimeZone,
  scheduleWallDay,
  scheduleWallOf,
  scheduleWallDayStart,
  SCHEDULE_DAY_MS,
} from "../../collections/scheduleSpan";
import {
  catalogTimelineTasksOf,
  catalogTimelineViewOf,
  type TimelineTableSource,
  type TimelineTask,
} from "../resolution/tableTimelineSource";

import { timelineLineSegments } from "./tableTimelineLinks";
export type GanttEdits = Readonly<Record<string, Partial<TimelineTask>>>;
/** The axis view a running Gantt's cells draw (its table state) over the record's. */
export type GanttView = { readonly offset?: number; readonly zoom?: number };
type Laid = {
  /** The minute it was laid at (the today line's place). */
  minute: number;
  viewText: unknown;
  locale: string;
  edits?: GanttEdits;
  offset?: number;
  zoom?: number;
  scene: ReturnType<typeof layout>;
};
// A few views a source (its tasks — the record's view is apart): the live one every cell of a
// wheel step shares, the record's (a tree row).
const memory = new WeakMap<TimelineTableSource, Laid[]>();
const LAID_KEPT = 4;

function layout(
  source: TimelineTableSource,
  now: number,
  zone: string,
  locale: string,
  edits?: GanttEdits,
) {
  const hidden = new Set(source.hidden);
  const scale = DATE_AXIS_SCALES.includes(source.scale as DateAxisScale)
    ? (source.scale as DateAxisScale)
    : "day";
  const day = scheduleWallDay(scheduleWallOf(now, zone));
  // Schedule edits belong to a leaf. The current tree owns its parent and group
  // status, even if a previous edit captured the row before it gained children.
  function currentTask(task: TimelineTask): TimelineTask {
    const edit = edits?.[task.key];
    const row = edit
      ? { ...task, ...edit, parentKey: task.parentKey, summary: task.summary }
      : task;
    return row.summary && (row.events || row.recurrence)
      ? { ...row, events: undefined, recurrence: undefined }
      : row;
  }
  const tracks = source.rows.map(currentTask);
  function axisRow(task: TimelineTask): DateAxisRow {
    const result = readScheduleSpan(task, {
      timeZone: zone,
      defaultDurationMinutes: 0,
      keepZeroLength: true,
    });
    return {
      key: task.key,
      parentKey: task.parentKey,
      summary: task.summary,
      progress: task.progress == null ? undefined : Number(task.progress),
      predecessors: Array.isArray(task.predecessors)
        ? task.predecessors.map(String)
        : undefined,
      ...(result.ok
        ? {
            start: result.span.start,
            end: result.span.end,
          }
        : {}),
    };
  }

  const anchor = ganttAxisAnchor(source.start, source.end, zone, now);
  const zoom = source.zoom ?? 1;
  const {
    axis,
    major,
    minor,
    weekends,
    activeStart,
    activeEnd,
    firstDay,
    offDays,
    duration,
    offset,
  } = ganttTimeAxis(
    scale,
    anchor,
    zoom,
    source.offset,
    zone,
    locale,
    source.nonWorkingDays,
    source.holidays,
    hidden.has("infinite"),
  );
  const dateFormat = (options: Intl.DateTimeFormatOptions) =>
    new DateFormatter(locale, { ...options, timeZone: zone });
  const tasks = ganttScheduleTracks(tracks, axis.start, axis.end, zone);
  const rows = tasks.map(axisRow);
  const trackOf = new Map(tracks.map((task) => [task.key, task]));
  const byTrack = new Map<string, string[]>();
  type Outside = {
    key: string;
    side: "left" | "right";
    anchor: string;
    instant: number;
    title: string;
  };
  const offscreen = new Map<string, Outside[]>();
  const baselines = new Map<
    string,
    {
      x: number;
      width: number;
      milestone: boolean;
      lane: number;
      lanes: number;
      rangeLabel: string;
      variance?: "on-time" | "early" | "late";
    }[]
  >();
  function addBaseline(
    track: string,
    task: TimelineTask,
    lane: number,
    lanes: number,
  ) {
    if (task.recurrence) return;
    const start = readScheduleInstant(task.baselineStart, zone)?.instant;
    const end = readScheduleInstant(task.baselineEnd, zone)?.instant;
    if (
      start == null ||
      end == null ||
      end < start ||
      end < axis.start ||
      start >= axis.end
    )
      return;
    const x = Math.max(0, dateAxisX(axis, start)) / axis.width;
    const right = Math.min(1, dateAxisX(axis, end) / axis.width);
    const actual = readScheduleInstant(task.end, zone)?.instant;
    const items = baselines.get(track) ?? [];
    items.push({
      x,
      width: Math.max(0, right - x),
      milestone: start === end,
      rangeLabel:
        task.title +
        ", " +
        fullDate.formatRange(new Date(start), new Date(end)),
      lane,
      lanes,
      variance:
        actual == null
          ? undefined
          : actual === end
            ? "on-time"
            : actual > end
              ? "late"
              : "early",
    });
    baselines.set(track, items);
  }
  const result = layoutDateAxisRows(axis, rows, {
    rowHeight: 1,
    rowCenter: (index) =>
      tasks[index]!.trackIndex +
      (tasks[index]!.lane + 0.5) / tasks[index]!.lanes,
    summaryRows: source.summaryRows?.map((task) => axisRow(currentTask(task))),
    gap: (8 * axis.width) / 560,
  });
  const fullDate = dateFormat({
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const dateTime = dateFormat({
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const bars = new Map(
    result.bars.flatMap((bar, i) => {
      const raw = tasks[i]!;
      addBaseline(raw.track, raw, raw.lane, raw.lanes);
      if (!bar) {
        const span = result.spans.get(raw.key);
        if (span) {
          const side = span.startAt >= axis.end ? "right" : "left";
          const nearest =
            side === "right"
              ? span.startAt
              : Math.max(span.startAt, span.endAt - 1);
          const chips = offscreen.get(raw.track) ?? [];
          const item = {
            key: raw.key,
            side,
            instant: nearest,
            anchor: timelineDayText(scheduleWallOf(nearest, zone)),
            title: raw.title,
          } as const;
          const index = chips.findIndex((chip) => chip.side === side);
          if (index < 0) chips.push(item);
          else if (
            side === "right"
              ? nearest < chips[index]!.instant
              : nearest > chips[index]!.instant
          )
            chips[index] = item;
          offscreen.set(raw.track, chips);
        }
        return [];
      }
      if (bar.kind === "summary" && hidden.has("summary")) return [];
      const keys = byTrack.get(raw.track) ?? [];
      keys.push(bar.key);
      byTrack.set(raw.track, keys);
      const span = result.spans.get(bar.key)!;

      const task =
        bar.kind === "summary"
          ? {
              ...raw,
              progress: span.hasProgress
                ? Math.round(span.completed / span.weight)
                : undefined,
              start: new Date(span.startAt).toISOString(),
              end: new Date(span.endAt).toISOString(),
            }
          : raw;
      // (A summary's span is its children's: timed when it does not fall on whole days — dates only
      //  are said as dates, as its children's, ADR-335 Phase 3; before, its ISO span read as timed
      //  and its name said 「12:00 AM」.)
      const timed =
        bar.kind === "summary"
          ? scheduleWallOf(span.startAt, zone) % SCHEDULE_DAY_MS !== 0 ||
            scheduleWallOf(span.endAt, zone) % SCHEDULE_DAY_MS !== 0
          : readScheduleInstant(task.start, zone)?.dateOnly === false;
      const format = timed ? dateTime : fullDate;
      const fullStart = bar.clippedStart ? dateAxisX(axis, span.start) : bar.x;
      const fullEnd = bar.clippedEnd
        ? dateAxisX(axis, span.end)
        : bar.x + bar.width;
      const extent = [span.start, span.end];
      const label = [
        task.title,
        ...new Set(extent.map((v) => format.format(new Date(v)))),
        ...(task.progress !== undefined ? [String(task.progress) + "%"] : []),
      ].join(", ");
      return [
        [
          bar.key,
          {
            ...bar,
            lane: raw.lane,
            lanes: raw.lanes,
            fullX: fullStart / axis.width,
            fullWidth: (fullEnd - fullStart) / axis.width,
            x: bar.x / axis.width,
            width: bar.width / axis.width,
            progressWidth: bar.progressWidth / axis.width,
            label,
            task,
          },
        ],
      ] as const;
    }),
  );
  // (Every view: the time of day is the line's place — ReUI Gantt; a Week · Month view put it at
  //  the day's start before, 2026-12-05 user report.)
  const marker = dateAxisX(axis, now) / axis.width;
  return {
    hidden,
    bars,
    byTrack,
    offscreen,
    baselines,
    trackOf,
    tasks,
    axis,
    zone,
    scale,
    readOnly: source.readOnly === true,
    scheduleMode: source.scheduleMode ?? "multiple",
    overlap: source.overlapPolicy ?? "allow",
    nonWorkingDays: offDays,
    holidays: source.holidays ?? [],
    workingDayMoves: source.workingDayMoves === true && offDays.length < 7,
    snap: source.snapUnits ?? 1,
    periodLabel: dateFormat({ month: "long", year: "numeric" }).format(
      new Date((axis.start + axis.end) / 2),
    ),
    todayDate: timelineDayText(day),
    firstDay,
    navigationDate: timelineDayText(
      offset &&
        (scheduleWallDayStart(
          scheduleWallDay(anchor + SCHEDULE_DAY_MS),
          zone,
        ) <= axis.start ||
          scheduleWallDayStart(scheduleWallDay(anchor), zone) >= axis.end)
        ? scheduleWallOf((axis.start + axis.end) / 2, zone)
        : anchor,
    ),
    duration,
    view: {
      barLabel: source.barLabel ?? GANTT_DEFAULT_BAR_LABEL,
      timelineLines: source.timelineLines ?? "vertical",
      scale,
      ...(source.hidden ? { hidden: source.hidden } : {}),
      ...(source.moves ? { moves: source.moves } : {}),
      anchor: timelineDayText(anchor),
      start: timelineDayText(activeStart),
      end: timelineDayText(activeEnd),
      zoom,
      offset,
    },
    lines: timelineLineSegments(
      result.dependencies,
      tracks.map(axisRow),
      axis.width,
    ),
    major,
    minor,
    weekends: source.weekends && !hidden.has("weekends") ? weekends : [],
    today:
      source.today && !hidden.has("today") && marker >= 0 && marker < 1
        ? marker
        : undefined,
  };
}

/**
 * ADR-334 Phase 4 — the tracks a scene lays out (`tableTimelineScene`'s `drawn`): the record's
 * source holds every row shown, so a window move leaves the Table record as it is; a pan · zoom
 * redraws the rows drawn, not every row. Kept: the rows drawn, the tracks one of their tasks
 * links to (before or after them — their links to rows not drawn are dropped) and the collapsed
 * children of a summary drawn. `GANTT_VIEW_ONLY`: no track (the toolbar, a view write).
 */
export const GANTT_VIEW_ONLY: readonly string[] = Object.freeze([]);
// (By source, then by drawn list — the cells' window and the toolbar's none at once.)
const drawnSources = new WeakMap<
  TimelineTableSource,
  WeakMap<readonly string[], TimelineTableSource>
>();
const linkIndexes = new WeakMap<
  TimelineTableSource,
  {
    place: Map<string, number>;
    trackByEvent: Map<string, string>;
    successors: Map<string, string[]>;
    parentOf: Map<string, string | undefined>;
  }
>();
function linkIndexOf(source: TimelineTableSource) {
  let index = linkIndexes.get(source);
  if (index) return index;
  index = {
    place: new Map(),
    trackByEvent: new Map(),
    successors: new Map(),
    parentOf: new Map(
      [...source.rows, ...(source.summaryRows ?? [])].map((task) => [
        task.key,
        task.parentKey,
      ]),
    ),
  };
  source.rows.forEach((track, i) => {
    index!.place.set(track.key, i);
    for (const event of track.events ?? [track]) {
      index!.trackByEvent.set(event.key, track.key);
      if (Array.isArray(event.predecessors))
        for (const key of event.predecessors) {
          const list = index!.successors.get(String(key)) ?? [];
          list.push(track.key);
          index!.successors.set(String(key), list);
        }
    }
  });
  linkIndexes.set(source, index);
  return index;
}
function drawnSource(
  source: TimelineTableSource,
  drawn: readonly string[],
): TimelineTableSource {
  let byDrawn = drawnSources.get(source);
  if (!byDrawn) drawnSources.set(source, (byDrawn = new WeakMap()));
  const held = byDrawn.get(drawn);
  if (held) return held;
  if (!drawn.length) {
    // (`GANTT_VIEW_ONLY` — the view without tracks: no row, so no link index.)
    const empty: TimelineTableSource = {
      ...source,
      rows: [],
      summaryRows: undefined,
    };
    byDrawn.set(drawn, empty);
    return empty;
  }
  const shown = new Set(drawn);
  const index = linkIndexOf(source);
  const visible = drawn.flatMap((key) => {
    const place = index.place.get(key);
    return place === undefined ? [] : [source.rows[place]!];
  });
  const events = new Set<string>();
  const peers = new Set<string>();
  for (const track of visible)
    for (const event of track.events ?? [track]) {
      events.add(event.key);
      if (Array.isArray(event.predecessors))
        for (const key of event.predecessors) {
          const peer = index.trackByEvent.get(String(key));
          if (peer) peers.add(peer);
        }
      for (const key of index.successors.get(event.key) ?? []) peers.add(key);
    }
  const linked = <T extends TimelineTask>(task: T): T =>
    Array.isArray(task.predecessors)
      ? {
          ...task,
          predecessors: task.predecessors.filter((key) =>
            events.has(String(key)),
          ),
        }
      : task;
  // (Each where it is in the rows shown — a pinned row drawn at the top keeps a peer above the
  //  window above it: a link to it goes up, as in the Table.)
  const places = [...shown, ...peers]
    .map((key) => index.place.get(key))
    .filter((place): place is number => place !== undefined)
    .sort((a, b) => a - b);
  const rows = [...new Set(places)].map((place) => {
    const task = source.rows[place]!;
    if (shown.has(task.key)) return task;
    return task.events
      ? { ...linked(task), events: task.events.map(linked) }
      : linked(task);
  });
  // (A summary drawn spans all its children: the ones not drawn — collapsed, or rows past the
  //  window — are its summary rows.)
  const underDrawn = (task: TimelineTask) => {
    let at = task.parentKey;
    while (at !== undefined && !shown.has(at)) at = index.parentOf.get(at);
    return at !== undefined;
  };
  const summaryRows = visible.some((task) => task.summary)
    ? [
        ...source.rows.filter(
          (task) => !shown.has(task.key) && underDrawn(task),
        ),
        ...(source.summaryRows ?? []).filter(underDrawn),
      ]
    : undefined;
  const result: TimelineTableSource = {
    ...source,
    rows,
    summaryRows: summaryRows?.length ? summaryRows : undefined,
  };
  byDrawn.set(drawn, result);
  return result;
}

/** 표마다 한 번 계산한다. DOM의 가변 열 너비와 Canvas의 px 사각형은 같은 비율을 사용한다. */
export function tableTimelineScene(
  props: Readonly<Record<string, unknown>>,
  locale = globalThis.navigator?.language || "en-US",
  now = Date.now(),
  edits?: GanttEdits,
  view?: GanttView,
  drawn?: readonly string[],
) {
  const tasks = catalogTimelineTasksOf(props);
  if (!tasks) return undefined;
  const zone = resolveScheduleTimeZone(props.catalogTimelineZone);
  // (The record's view is apart from its tasks, so the tasks — and the scenes laid over them —
  //  outlive a view write: the view's text keys a scene with the live offset · zoom.)
  const own = catalogTimelineViewOf(props);
  const viewText = props.catalogTimelineView;
  const parsed = drawn ? drawnSource(tasks, drawn) : tasks;
  const offset = view ? view.offset : own ? own.offset : parsed.offset;
  const zoom = view?.zoom ?? own?.zoom ?? parsed.zoom;
  // (The today line moves by the minute in every view.)
  const minute = Math.floor(now / 60_000);
  const laid = memory.get(parsed) ?? [];
  const hit = laid.findIndex(
    (entry) =>
      entry.viewText === viewText &&
      entry.offset === offset &&
      entry.zoom === zoom &&
      entry.locale === locale &&
      entry.edits === edits &&
      entry.minute === minute,
  );
  // (Most recent first: the record's view a toolbar keeps asking for stays while a pan's views pass.)
  if (hit >= 0) {
    const [entry] = laid.splice(hit, 1);
    laid.unshift(entry!);
    return entry!.scene;
  }
  const scene = layout(
    !own && offset === parsed.offset && zoom === parsed.zoom
      ? parsed
      : { ...parsed, ...own, offset, zoom },
    now,
    zone,
    locale,
    edits,
  );
  laid.unshift({
    minute,
    viewText,
    locale,
    edits,
    offset,
    zoom,
    scene,
  });
  memory.set(parsed, laid.slice(0, LAID_KEPT));
  return scene;
}
