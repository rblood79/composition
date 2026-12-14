/**
 * ADR-343 Decision 4 — a collection's period read as one half-open span `[start, end)` (ms), once,
 * and the two questions a view asks of it: valid at a moment · overlapping a window. Both are
 * `scheduleSpanOverlaps` — the one overlap judgment — over the normalized span; there is no second
 * comparison of an end. Dates and the viewer's wall day come from `scheduleSpan.ts`
 * (`readScheduleInstant` · `scheduleWallDay` · `scheduleWallDayStart`).
 */
import {
  SCHEDULE_DAY_MS,
  readScheduleInstant,
  scheduleSpanOverlaps,
  scheduleWallDay,
  scheduleWallDayStart,
} from "./scheduleSpan";

export interface PeriodSpan {
  /** −∞ = from the beginning. */
  readonly start: number;
  /** +∞ = open-ended. */
  readonly end: number;
}

/** A span a row's period cannot hold: inverted (end < start) or empty (end = start). */
export const PERIOD_EMPTY = "empty" as const;
/** A value that is no date (text that does not read). */
export const PERIOD_UNREADABLE = "unreadable" as const;

const isEmpty = (value: unknown): boolean =>
  value === undefined || value === null || value === "";

/** The first instant of the wall day after the one `wall` is in. */
function nextDayStart(wall: number, timeZone: string): number {
  return scheduleWallDayStart(
    scheduleWallDay(wall) + SCHEDULE_DAY_MS,
    timeZone,
  );
}

/**
 * A row's start · end cells as one span in the viewer's zone. An empty start is the beginning and an
 * empty end is open; `endIncluded` makes the end value's whole day valid. A cell that does not read
 * as a date makes the span unreadable (never valid).
 */
export function periodSpanOf(
  startCell: unknown,
  endCell: unknown,
  options: { endIncluded?: boolean; timeZone: string },
): PeriodSpan | typeof PERIOD_EMPTY | typeof PERIOD_UNREADABLE {
  const { timeZone } = options;
  let start = Number.NEGATIVE_INFINITY;
  let end = Number.POSITIVE_INFINITY;
  if (!isEmpty(startCell)) {
    const read = readScheduleInstant(startCell, timeZone);
    if (!read) return PERIOD_UNREADABLE;
    start = read.instant;
  }
  if (!isEmpty(endCell)) {
    const read = readScheduleInstant(endCell, timeZone);
    if (!read) return PERIOD_UNREADABLE;
    end = options.endIncluded
      ? nextDayStart(read.wall, timeZone)
      : read.instant;
  }
  return end > start ? { start, end } : PERIOD_EMPTY;
}

/** What a condition asks at: a moment (`instant`) or a whole day (a date-only value). */
export type PeriodAt = { readonly instant: number } | { readonly day: number };

/**
 * A condition value as the window it asks at: no value = now; a date-only value = that wall day
 * (`[00:00, next 00:00)` — valid if valid at any moment of it); a time = that instant (`[t, t + 1)`).
 * Undefined = the value does not read.
 */
export function periodWindowOf(
  value: unknown,
  now: number,
  timeZone: string,
): { start: number; end: number } | undefined {
  if (isEmpty(value)) return { start: now, end: now + 1 };
  const read = readScheduleInstant(value, timeZone);
  if (!read) return undefined;
  return read.dateOnly
    ? { start: read.instant, end: nextDayStart(read.wall, timeZone) }
    : { start: read.instant, end: read.instant + 1 };
}

/** An empty or inverted query is an active condition that matches no rows. */
export const periodValidAt = (
  span: PeriodSpan,
  window: { start: number; end: number },
): boolean => window.end > window.start && scheduleSpanOverlaps(span, window);

/**
 * `overlaps` — the window `[from, to)` of two values (an empty end is open: −∞ · +∞) as instants.
 * Undefined = a value does not read.
 */
export function periodRangeOf(
  from: unknown,
  to: unknown,
  timeZone: string,
): { start: number; end: number } | undefined {
  let start = Number.NEGATIVE_INFINITY;
  let end = Number.POSITIVE_INFINITY;
  if (!isEmpty(from)) {
    const read = readScheduleInstant(from, timeZone);
    if (!read) return undefined;
    start = read.instant;
  }
  if (!isEmpty(to)) {
    const read = readScheduleInstant(to, timeZone);
    if (!read) return undefined;
    end = read.instant;
  }
  return { start, end };
}
