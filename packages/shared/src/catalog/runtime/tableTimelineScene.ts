import { shiftTimelineWall } from "./tableTimelineDates";
import {
  CalendarDate,
  DateFormatter,
  getDayOfWeek,
  isWeekend,
} from "@internationalized/date";
import {
  createDateAxis,
  dateAxisTicks,
  dateAxisWeekends,
  dateAxisX,
  DATE_AXIS_SCALES,
  layoutDateAxisRows,
  type DateAxisScale,
  type DateAxisRow,
  type DateAxisTick,
} from "@composition/rendering/schedule/dateAxis";
import {
  readScheduleInstant,
  readScheduleSpan,
  resolveScheduleTimeZone,
  scheduleWallOf,
  SCHEDULE_DAY_MS,
} from "../../collections/scheduleSpan";
import type { TimelineTableSource } from "../resolution/tableTimelineSource";

import { timelineLineSegments } from "./tableTimelineLinks";
import type { TimelineTask } from "../resolution/tableTimelineSource";
export type GanttEdits = Readonly<Record<string, Partial<TimelineTask>>>;
const memory = new WeakMap<
  object,
  {
    day: number;
    locale: string;
    edits?: GanttEdits;
    scene: ReturnType<typeof layout>;
  }
>();
const sunday = new CalendarDate(2024, 1, 7);

function layout(
  source: TimelineTableSource,
  day: number,
  zone: string,
  locale: string,
  edits?: GanttEdits,
) {
  const scale = DATE_AXIS_SCALES.includes(source.scale as DateAxisScale)
    ? (source.scale as DateAxisScale)
    : "day";
  const visible = edits
    ? source.rows.map((t) => ({ ...t, ...edits[t.key] }))
    : source.rows;
  const tasks =
    source.before?.length || source.after?.length
      ? [...(source.before ?? []), ...visible, ...(source.after ?? [])]
      : visible;
  const rows: DateAxisRow[] = tasks.map((task) => {
    const result = readScheduleSpan(task, {
      timeZone: zone,
      defaultDurationMinutes: 0,
      keepZeroLength: true,
    });
    return {
      key: task.key,
      parentKey: task.parentKey,
      summary: task.summary,
      progress: Number(task.progress) || 0,
      predecessors: Array.isArray(task.predecessors)
        ? task.predecessors.map(String)
        : undefined,
      ...(result.ok
        ? {
            start: result.span.wallStart,
            end: result.span.wallEnd,
            startInstant: result.span.start,
            endInstant: result.span.end,
          }
        : {}),
    };
  });
  const start =
    readScheduleInstant(source.start, zone)?.wall ??
    readScheduleInstant(visible[0]?.start, zone)?.wall ??
    day;
  const end = readScheduleInstant(source.end, zone)?.wall;
  const baseAxis = createDateAxis({
    scale,
    start,
    end: end !== undefined && end > start ? end : start + 7 * SCHEDULE_DAY_MS,
    firstDayOfWeek: (7 - getDayOfWeek(sunday, locale)) % 7,
    unitWidth: 1,
  });
  const visibleUnits = baseAxis.width / (source.zoom ?? 1);
  const axis =
    visibleUnits === baseAxis.width
      ? baseAxis
      : {
          ...createDateAxis({
            ...baseAxis,
            start: baseAxis.start,
            end: shiftTimelineWall(
              baseAxis.start,
              scale,
              Math.ceil(visibleUnits),
            ),
          }),
          width: visibleUnits,
        };
  const ticks = dateAxisTicks(axis);
  const dateFormat = (options: Intl.DateTimeFormatOptions) =>
    new DateFormatter(locale, { ...options, timeZone: "UTC" });
  const upper = dateFormat(
    scale === "day" || scale === "week"
      ? { month: "short", year: "numeric" }
      : { year: "numeric" },
  );
  const lower = dateFormat(
    scale === "year"
      ? { year: "numeric" }
      : scale === "month"
        ? { month: "short" }
        : scale === "week"
          ? { month: "numeric", day: "numeric" }
          : { day: "numeric" },
  );
  const tick = (tier: "major" | "minor") => (t: DateAxisTick) => ({
    x: t.x / axis.width,
    width: t.width / axis.width,
    label:
      tier === "minor" && scale === "quarter"
        ? "Q" + (1 + Math.floor(new Date(t.start).getUTCMonth() / 3))
        : (tier === "major" ? upper : lower).format(new Date(t.start)),
  });
  const weekDays = Array.from({ length: 7 }, (_, i) => i).filter((i) =>
    isWeekend(sunday.add({ days: i }), locale),
  );
  const result = layoutDateAxisRows(axis, rows, {
    rowHeight: 1,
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
      if (!bar) return [];
      const span = result.spans.get(bar.key)!;
      const raw = tasks[i]!,
        row = rows[i]!;
      const task =
        bar.kind === "summary"
          ? {
              ...raw,
              start: new Date(span.startAt).toISOString(),
              end: new Date(span.endAt).toISOString(),
            }
          : raw;
      const timed = readScheduleInstant(task.start, zone)?.dateOnly === false;
      const format = timed ? dateTime : fullDate;
      const extent = [span.start, span.end];
      const label = [
        task.title,
        ...new Set(extent.map((v) => format.format(new Date(v)))),
        ...(task.progress !== undefined ? [String(row.progress) + "%"] : []),
      ].join(", ");
      return [
        [
          bar.key,
          {
            ...bar,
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
  const marker = dateAxisX(axis, day) / axis.width;
  return {
    bars,
    axis,
    zone,
    scale,
    readOnly: source.readOnly === true,
    snap: source.snapUnits ?? 1,
    view: {
      scale,
      start: new Date(start).toISOString().slice(0, 10),
      end: new Date(end && end > start ? end : start + 7 * SCHEDULE_DAY_MS)
        .toISOString()
        .slice(0, 10),
      zoom: source.zoom ?? 1,
    },
    lines: timelineLineSegments(result.dependencies, rows, axis.width),
    major: ticks.major.map(tick("major")),
    minor: ticks.minor.map(tick("minor")),
    weekends: source.weekends
      ? dateAxisWeekends(axis, weekDays).map((w) => ({
          x: w.x / axis.width,
          width: w.width / axis.width,
        }))
      : [],
    today: source.today && marker >= 0 && marker < 1 ? marker : undefined,
  };
}

/** 표마다 한 번 계산한다. DOM의 가변 열 너비와 Canvas의 px 사각형은 같은 비율을 사용한다. */
export function tableTimelineScene(
  props: Readonly<Record<string, unknown>>,
  locale = globalThis.navigator?.language || "en-US",
  now = Date.now(),
  edits?: GanttEdits,
) {
  const encoded = props.catalogTimelineSource;
  if (typeof encoded !== "string") return undefined;
  const zone = resolveScheduleTimeZone(props.catalogTimelineZone);
  const day =
    Math.floor(scheduleWallOf(now, zone) / SCHEDULE_DAY_MS) * SCHEDULE_DAY_MS;
  const cached = memory.get(props);
  if (
    cached &&
    cached.day === day &&
    cached.locale === locale &&
    cached.edits === edits
  )
    return cached.scene;
  const scene = layout(
    JSON.parse(encoded) as TimelineTableSource,
    day,
    zone,
    locale,
    edits,
  );
  memory.set(props, { day, locale, edits, scene });
  return scene;
}
