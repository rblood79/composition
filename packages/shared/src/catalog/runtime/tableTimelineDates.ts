import {
  CalendarDate,
  DateFormatter,
  getDayOfWeek,
  isWeekend,
} from "@internationalized/date";
import type { DateAxisScale } from "@composition/rendering/schedule/dateAxis";
import {
  readScheduleInstant,
  scheduleWallDay,
  scheduleWallDayStart,
  scheduleWallOf,
  SCHEDULE_DAY_MS as DAY,
} from "../../collections/scheduleSpan";

import { GANTT_HOUR_TICK_WIDTH } from "../rule/tableTimeline";
import { TIMELINE_ZOOM_MIN, type TableTimelineState } from "./tableState";
import {
  SCHEDULE_WEEK_DAYS,
  schedulePeriodStart,
  schedulePeriodTitle,
  scheduleShift,
  scheduleWeekDay,
} from "./schedulePeriod";
// (The scales — the Gantt component reads them with its period model, ADR-335 Phase 3.)
export { TABLE_TIMELINE_SCALES } from "./tableState";
import type { CatalogUnavailableDate } from "../document/unavailableDates";

const HOUR = 3_600_000;
const sunday = new CalendarDate(2024, 1, 7);

function calendarDay(wall: number) {
  const date = new Date(wall);
  return new CalendarDate(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
  );
}

function wallOfDay(date: CalendarDate) {
  return new Date(0).setUTCFullYear(date.year, date.month - 1, date.day);
}

export const timelineDayText = (wall: number) =>
  new Date(wall).toISOString().slice(0, 10);

/** A Gantt's holidays — its 「Unavailable dates」 days and periods (ISO days, both ends in). */
export type GanttHolidays = readonly CatalogUnavailableDate[];

/**
 * The last holiday day (a wall day) of the holidays `wall` falls in — a period's end, a day itself —
 * or undefined when `wall` is no holiday. A period is compared, never spread into its days (a
 * period of centuries stalled the schedule — Codex 종료 리뷰 2026-12-05).
 */
export function ganttHolidayThrough(
  holidays: GanttHolidays,
  wall: number,
): number | undefined {
  const day = timelineDayText(wall);
  let through: string | undefined;
  for (const entry of holidays) {
    const end =
      typeof entry === "string"
        ? entry === day
          ? entry
          : undefined
        : entry.start <= day && day <= entry.end
          ? entry.end
          : undefined;
    if (end !== undefined && (through === undefined || end > through))
      through = end;
  }
  return through === undefined ? undefined : Date.parse(`${through}T00:00:00Z`);
}

export function shiftTimelineWall(
  wall: number,
  scale: DateAxisScale,
  steps: number,
) {
  return wallOfDay(scheduleShift(calendarDay(wall), scale, steps));
}

/** The week's first day from the Gantt's `firstDayOfWeek`, else its locale's (0 = Sunday). */
export function ganttFirstDay(locale: string, firstDayOfWeek?: unknown) {
  const authored = scheduleWeekDay(firstDayOfWeek);
  return authored
    ? SCHEDULE_WEEK_DAYS.indexOf(authored)
    : (7 - getDayOfWeek(sunday, locale)) % 7;
}

// (ADR-336 — the period is the schedule roots' shared one: the wall day as a Gregorian date.)
function periodStart(wall: number, scale: DateAxisScale, firstDay: number) {
  return wallOfDay(
    schedulePeriodStart(
      calendarDay(scheduleWallDay(wall)),
      scale,
      "en-US",
      SCHEDULE_WEEK_DAYS[firstDay],
    ),
  );
}

export function ganttPeriod(
  scale: DateAxisScale,
  anchor: number,
  firstDay: number,
) {
  const start = periodStart(anchor, scale, firstDay);
  return { start, end: shiftTimelineWall(start, scale, 1) };
}

/**
 * A Gantt period's title (ADR-336 사용자 결정 1 — the scale's: a day · a week's range · a month · a
 * quarter · a year), `start` · `end` its wall days (`ganttPeriod`).
 */
export function ganttPeriodTitle(
  scale: DateAxisScale,
  start: number,
  end: number,
  locale: string,
) {
  return schedulePeriodTitle(
    scale,
    calendarDay(start),
    calendarDay(end),
    locale,
  );
}

/**
 * The title of the axis a Gantt shows — the scale's period its middle falls in (ADR-336 사용자 결정
 * 1: the step 「이전 · 다음」 take; a wheel pan still moves it). The toolbar's heading on the Canvas
 * and in the run read it.
 */
export function ganttAxisTitle(
  scale: DateAxisScale,
  axis: { readonly start: number; readonly end: number },
  zone: string,
  firstDay: number,
  locale: string,
) {
  const middle = scheduleWallOf((axis.start + axis.end) / 2, zone);
  const { start, end } = ganttPeriod(scale, middle, firstDay);
  return ganttPeriodTitle(scale, start, end, locale);
}

export function ganttAxisAnchor(
  start: unknown,
  end: unknown,
  zone: string,
  now: number,
) {
  const first = readScheduleInstant(start, zone);
  if (first) return first.wall;
  const last = readScheduleInstant(end, zone);
  return last ? last.wall - DAY : scheduleWallDay(scheduleWallOf(now, zone));
}

/** Keep the track stable across zoom steps. A 30-minute clock change can leave
 * a shorter final interval between the last hourly tick and local midnight. */
export function ganttDayTrackWidth(
  anchor: number,
  offset: number | undefined,
  zone: string,
  tickWidth: number,
) {
  const { axis } = ganttAxisWindow(
    "day",
    anchor,
    TIMELINE_ZOOM_MIN,
    offset,
    zone,
    "en-US",
  );
  const length = axis.end - axis.start;
  let shortest = HOUR;
  const first = scheduleWallDay(scheduleWallOf(axis.start, zone));
  const last = scheduleWallDay(scheduleWallOf(axis.end - 1, zone));
  let from = scheduleWallDayStart(first, zone);
  for (let day = first; day <= last; day += DAY) {
    const to = scheduleWallDayStart(day + DAY, zone);
    shortest = Math.min(shortest, (to - from) % HOUR || HOUR);
    from = to;
  }
  return Math.ceil((length / shortest) * tickWidth);
}

/**
 * Whether moving a day axis changes its column's minimum width (`ganttDayTrackWidth` — a 30-minute
 * clock change entering or leaving the window). A pan · zoom redraws the timeline cells only; the
 * Table's columns are projected again just when this is true.
 */
export function ganttTimelineTrackShifts(
  before: TableTimelineState,
  after: TableTimelineState,
  zone: string,
): boolean {
  if (after.scale !== "day") return false;
  const anchor = ganttAxisAnchor(
    after.anchor ?? after.start,
    after.end,
    zone,
    Date.now(),
  );
  return (
    ganttDayTrackWidth(anchor, before.offset, zone, GANTT_HOUR_TICK_WIDTH) !==
    ganttDayTrackWidth(anchor, after.offset, zone, GANTT_HOUR_TICK_WIDTH)
  );
}

/** Navigation follows the anchor's calendar. Ticks, bars and pointer distances follow elapsed time. */
export function ganttAxisWindow(
  scale: DateAxisScale,
  anchor: number,
  zoom: number,
  offset: number | undefined,
  zone: string,
  locale: string,
  bounded = false,
  firstDayOfWeek?: unknown,
) {
  const firstDay = ganttFirstDay(locale, firstDayOfWeek);
  const weekStart = (wall: number) => periodStart(wall, "week", firstDay);
  // Some IANA zones have skipped a whole civil date. Resolve its real local day first.
  const anchorMidnight = scheduleWallDayStart(scheduleWallDay(anchor), zone);
  const { start: activeStart, end: activeEnd } = ganttPeriod(
    scale,
    scheduleWallOf(anchorMidnight, zone),
    firstDay,
  );
  const first = scale === "quarter" ? weekStart(activeStart) : activeStart;
  const last = scale === "quarter" ? weekStart(activeEnd + 6 * DAY) : activeEnd;
  const origin = scheduleWallDayStart(first, zone);
  const duration = scheduleWallDayStart(last, zone) - origin;
  const length = duration / zoom;
  const focus = anchorMidnight + 12 * HOUR;
  const initialOffset = Math.max(
    0,
    Math.min(duration - length, focus - origin - length / 2),
  );
  const requested = offset ?? initialOffset;
  const start =
    origin +
    (bounded
      ? Math.max(0, Math.min(Math.max(0, duration - length), requested))
      : requested);
  const end = start + length;
  const axis = { start, end, width: 1 };
  return {
    axis,
    activeStart,
    activeEnd,
    firstDay,
    duration,
    offset: start - origin,
  };
}

/** Navigation follows the anchor's calendar. Ticks, bars and pointer distances follow elapsed time. */
export function ganttTimeAxis(
  scale: DateAxisScale,
  anchor: number,
  zoom: number,
  offset: number | undefined,
  zone: string,
  locale: string,
  nonWorkingDays?: readonly number[],
  holidays: GanttHolidays = [],
  bounded = false,
  firstDayOfWeek?: unknown,
) {
  const window = ganttAxisWindow(
    scale,
    anchor,
    zoom,
    offset,
    zone,
    locale,
    bounded,
    firstDayOfWeek,
  );
  const { axis, firstDay } = window;
  const { start, end } = axis;
  const weekStart = (wall: number) => periodStart(wall, "week", firstDay);
  const offDays =
    nonWorkingDays ??
    Array.from({ length: 7 }, (_, i) => i).filter((i) =>
      isWeekend(sunday.add({ days: i }), locale),
    );
  const fraction = (instant: number) => (instant - start) / (end - start);
  const format = (options: Intl.DateTimeFormatOptions) =>
    new DateFormatter(locale, { ...options, timeZone: zone });
  const month = format({ month: "long" });
  const local = new Intl.Locale(locale) as Intl.Locale & {
    getWeekInfo?: () => { minimalDays: number };
    weekInfo?: { minimalDays: number };
  };
  const minDays = (local.getWeekInfo?.() ?? local.weekInfo)?.minimalDays;
  const weekName = new Intl.DisplayNames(locale, { type: "dateTimeField" }).of(
    "weekOfYear",
  );
  function weekLabel(group: number) {
    const startDate = new Date(scheduleWallDayStart(group, zone));
    const endDate = new Date(scheduleWallDayStart(group + 6 * DAY, zone));
    const range = dayLabel.formatRange(startDate, endDate);
    if (!minDays || !weekName) return range;
    const weekOne = (year: number) =>
      weekStart(wallOfDay(new CalendarDate(year, 1, minDays)));
    const year = new Date(group + (7 - minDays) * DAY).getUTCFullYear();
    const n = 1 + Math.round((group - weekOne(year)) / (7 * DAY));
    return weekName + " " + n + " · " + range;
  }
  const dayLabel = format({ month: "short", day: "numeric" });
  const yearLabel = format({ year: "numeric" });
  const lower =
    scale === "day"
      ? new DateFormatter("en-GB", {
          timeZone: zone,
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
          numberingSystem: "latn",
        })
      : format(
          scale === "year"
            ? { month: "short" }
            : scale === "quarter"
              ? { month: "short", day: "numeric" }
              : { weekday: "short", day: "numeric" },
        );
  const compact = format({ day: "numeric" });
  const dayTitle = format({
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  type Tick = {
    x: number;
    width: number;
    label: string;
    compact: string;
    clippedHour?: boolean;
    /**
     * A unit cell's whole extent (a second header row tick — 0 ~ 1, past the edges when the view
     * cuts it): its label box keeps the unit's width and the view cuts it, as ReUI's Gantt
     * (2026-12-05 user 「마지막 셀 width 가 다른 셀처럼 고정」). `x` · `width` stay the shown part —
     * the lines.
     */
    cell?: { x: number; width: number };
  };
  const major: Tick[] = [],
    minor: Tick[] = [];
  const weekends: { x: number; width: number }[] = [];
  const unit =
    scale === "year" ? "month" : scale === "quarter" ? "week" : "day";
  let cursor = periodStart(scheduleWallOf(start, zone), unit, firstDay);
  const upperUnit = {
    day: "day",
    week: "week",
    month: "week",
    quarter: "month",
    year: "quarter",
  } as const;
  let previousGroup: number | undefined;
  let from = scheduleWallDayStart(cursor, zone);
  while (from < end) {
    const next = shiftTimelineWall(cursor, unit, 1);
    if (next <= cursor) break;
    const to = scheduleWallDayStart(next, zone);
    const weekend =
      unit === "day" &&
      (offDays.includes(new Date(cursor).getUTCDay()) ||
        ganttHolidayThrough(holidays, cursor) !== undefined);
    const x = Math.max(0, fraction(from)),
      right = Math.min(1, fraction(to));
    if (right > x) {
      if (weekend) weekends.push({ x, width: right - x });
      const group = periodStart(cursor, upperUnit[scale], firstDay);
      if (previousGroup === group) {
        const tick = major[major.length - 1]!;
        tick.width = right - tick.x;
      } else {
        const instant = scheduleWallDayStart(group, zone);
        const label =
          scale === "day"
            ? dayTitle.format(new Date(instant))
            : scale === "year"
              ? "Q" +
                (1 + Math.floor(new Date(group).getUTCMonth() / 3)) +
                " " +
                yearLabel.format(new Date(instant))
              : scale === "quarter"
                ? month.format(new Date(instant))
                : weekLabel(group);
        major.push({ x, width: right - x, label, compact: label });
        previousGroup = group;
      }
      // Walk real hours so a DST fold has two ticks and a gap has none.
      const step = scale === "day" ? HOUR : to - from;
      for (let at = from; at < to; at += step) {
        const left = Math.max(0, fraction(at));
        const stop = Math.min(1, fraction(Math.min(to, at + step)));
        if (stop > left) {
          const label = lower.format(new Date(at));
          minor.push({
            ...(scale === "day" && (at < start || Math.min(to, at + step) > end)
              ? { clippedHour: true }
              : {}),
            x: left,
            width: stop - left,
            cell: {
              x: fraction(at),
              width: fraction(Math.min(to, at + step)) - fraction(at),
            },
            label,
            compact:
              scale !== "day" && unit === "day"
                ? compact.format(new Date(at))
                : label,
          });
        }
      }
    }
    cursor = next;
    from = to;
  }
  return {
    offDays,
    major,
    minor,
    weekends,
    ...window,
  };
}
