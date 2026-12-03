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
import type { TimelineTableSource } from "../resolution/tableTimelineSource";

import { timelineLineSegments } from "./tableTimelineLinks";
import type { TimelineTask } from "../resolution/tableTimelineSource";
export type GanttEdits = Readonly<Record<string, Partial<TimelineTask>>>;
/** The axis view a running Gantt's cells draw (its table state) over the record's. */
export type GanttView = { readonly offset?: number; readonly zoom?: number };
const sources = new WeakMap<object, TimelineTableSource>();
type Laid = {
  day: number;
  locale: string;
  edits?: GanttEdits;
  offset?: number;
  zoom?: number;
  scene: ReturnType<typeof layout>;
};
// A few views a source: the live one every cell of a wheel step shares, the record's (a tree row).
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
  const visible = source.rows.map(currentTask);
  const tracks =
    source.before?.length || source.after?.length
      ? [
          ...(source.before ?? []).map(currentTask),
          ...visible,
          ...(source.after ?? []).map(currentTask),
        ]
      : visible;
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
      const timed = readScheduleInstant(task.start, zone)?.dateOnly === false;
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
  const marker =
    dateAxisX(axis, scale === "day" ? now : scheduleWallDayStart(day, zone)) /
    axis.width;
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
      ...(source.treeWidth !== undefined
        ? { treeWidth: source.treeWidth }
        : {}),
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

/** 표마다 한 번 계산한다. DOM의 가변 열 너비와 Canvas의 px 사각형은 같은 비율을 사용한다. */
export function tableTimelineScene(
  props: Readonly<Record<string, unknown>>,
  locale = globalThis.navigator?.language || "en-US",
  now = Date.now(),
  edits?: GanttEdits,
  view?: GanttView,
) {
  const encoded = props.catalogTimelineSource;
  if (typeof encoded !== "string") return undefined;
  const zone = resolveScheduleTimeZone(props.catalogTimelineZone);
  let parsed = sources.get(props);
  if (!parsed) {
    parsed = JSON.parse(encoded) as TimelineTableSource;
    sources.set(props, parsed);
  }
  const offset = view ? view.offset : parsed.offset;
  const zoom = view?.zoom ?? parsed.zoom;
  const day = (scale: string) =>
    scale === "day"
      ? Math.floor(now / 60_000)
      : scheduleWallDay(scheduleWallOf(now, zone));
  const laid = memory.get(parsed) ?? [];
  const hit = laid.findIndex(
    (entry) =>
      entry.offset === offset &&
      entry.zoom === zoom &&
      entry.locale === locale &&
      entry.edits === edits &&
      entry.day === day(entry.scene.scale),
  );
  // (Most recent first: the record's view a toolbar keeps asking for stays while a pan's views pass.)
  if (hit >= 0) {
    const [entry] = laid.splice(hit, 1);
    laid.unshift(entry!);
    return entry!.scene;
  }
  const scene = layout(
    offset === parsed.offset && zoom === parsed.zoom
      ? parsed
      : { ...parsed, offset, zoom },
    now,
    zone,
    locale,
    edits,
  );
  laid.unshift({ day: day(scene.scale), locale, edits, offset, zoom, scene });
  memory.set(parsed, laid.slice(0, LAID_KEPT));
  return scene;
}
