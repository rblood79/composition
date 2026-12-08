/**
 * ADR-336 Phase 2 — the schedule roots' period (F6 · F7): 「a date + a unit → its period · the step
 * before · after」 and 「a period → its title」, one module for the Gantt (UTC wall days, the Gregorian
 * calendar) and the EventCalendar (its calendar system). Pure and light (HC3 — no scene, no
 * geometry): the resolver, presence and the components read it on the first screen.
 *
 * What stays each root's: the calendar's month grid (whole weeks around the month — `monthBounds`),
 * its month step from the month's first day, the Gantt's quarter axis reaching to week edges.
 */
import {
  type CalendarDate,
  DateFormatter,
  startOfWeek,
} from "@internationalized/date";

import { catalogMonthHeading } from "./calendarFormat";

/** RAC's `firstDayOfWeek` values, from Sunday (index = JS weekday). */
export const SCHEDULE_WEEK_DAYS = [
  "sun",
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
] as const;
export type ScheduleWeekDay = (typeof SCHEDULE_WEEK_DAYS)[number];

/** The units both roots step by (Gantt: day … year; EventCalendar: day · N days · week · month). */
export type ScheduleUnit =
  "day" | "days" | "week" | "month" | "quarter" | "year";

/** An authored `firstDayOfWeek` — RAC's day name — else undefined (the locale's). */
export function scheduleWeekDay(value: unknown): ScheduleWeekDay | undefined {
  return SCHEDULE_WEEK_DAYS.find((day) => day === value);
}

/** The first day of the period `date` falls in (`days` = from the date itself). */
export function schedulePeriodStart(
  date: CalendarDate,
  unit: ScheduleUnit,
  locale: string,
  firstDayOfWeek?: ScheduleWeekDay,
): CalendarDate {
  switch (unit) {
    case "day":
    case "days":
      return date;
    case "week":
      return startOfWeek(date, locale, firstDayOfWeek);
    case "month":
      return date.set({ day: 1 });
    case "quarter":
      return date.set({ month: date.month - ((date.month - 1) % 3), day: 1 });
    case "year":
      return date.set({ month: 1, day: 1 });
  }
}

/** `date` moved by `steps` units (`days` = the N of 「N days」). A month keeps the day (clamped). */
export function scheduleShift(
  date: CalendarDate,
  unit: ScheduleUnit,
  steps: number,
  days = 1,
): CalendarDate {
  switch (unit) {
    case "year":
      return date.add({ years: steps });
    case "quarter":
      return date.add({ months: steps * 3 });
    case "month":
      return date.add({ months: steps });
    case "week":
      return date.add({ days: steps * 7 });
    case "days":
      return date.add({ days: steps * days });
    case "day":
      return date.add({ days: steps });
  }
}

/** The period `date` falls in — its first day and the day after its last. */
export function schedulePeriod(
  date: CalendarDate,
  unit: ScheduleUnit,
  locale: string,
  firstDayOfWeek?: ScheduleWeekDay,
  days = 1,
): { start: CalendarDate; end: CalendarDate } {
  const start = schedulePeriodStart(date, unit, locale, firstDayOfWeek);
  return { start, end: scheduleShift(start, unit, 1, days) };
}

/** A range of days' title — 「Nov 22 – 28, 2026」, one day alone 「Nov 25, 2026」 (`end` excluded). */
export function scheduleRangeTitle(
  start: CalendarDate,
  end: CalendarDate,
  locale: string,
): string {
  return new DateFormatter(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).formatRange(start.toDate("UTC"), end.subtract({ days: 1 }).toDate("UTC"));
}

/**
 * A period's title by its unit (ADR-336 사용자 결정 1): a day 「Nov 25, 2026」 · days and a week their
 * range 「Nov 22 – 28, 2026」 · a month 「November 2026」 (its calendar's month) · a quarter
 * 「Oct – Dec 2026」 · a year 「2026」.
 */
export function schedulePeriodTitle(
  unit: ScheduleUnit,
  start: CalendarDate,
  end: CalendarDate,
  locale: string,
): string {
  if (unit === "month") return catalogMonthHeading(start, locale, "UTC");
  if (unit === "day" || unit === "days" || unit === "week")
    return scheduleRangeTitle(start, end, locale);
  const format = new DateFormatter(locale, {
    ...(unit === "year"
      ? { year: "numeric" }
      : { month: "short", year: "numeric" }),
    calendar: start.calendar.identifier,
    timeZone: "UTC",
  });
  return unit === "year"
    ? format.format(start.toDate("UTC"))
    : format.formatRange(
        start.toDate("UTC"),
        end.subtract({ days: 1 }).toDate("UTC"),
      );
}
