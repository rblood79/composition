/**
 * ADR-323 Phase 3 — what an EventCalendar's month view and agenda show (breakdown §5.4): the
 * reference date, the month's title, the whole weeks the month grid shows (with the days outside
 * the month — an event calendar draws their events too), the visible window those days make
 * (`scheduleWindowQuery.ts` reads it), the step of 「이전 · 다음 · 오늘」, and the days' event lists
 * (the agenda's sections, a picked day's list). Pure — the Canvas (the start values) and the DOM
 * (the run's reference date and view) read the same functions. The month's line assignment and
 * 「+N」 are the lazy geometry's (`@composition/rendering/schedule/timeGrid` `layoutScheduleDayBands`
 * — it takes `days`).
 *
 * Dates follow the component's calendar system and locale (`dateLocaleProps.ts` — RAC's
 * `I18nProvider` locale with `-u-ca-`): the grid is that calendar's month; each day also carries its
 * Gregorian ISO day (`date` — the window, the rows' values) and its wall day (`wall` — UTC ms of
 * that day, the geometry's clock, `scheduleSpan.ts`). The reference date is the authored
 * `defaultDate`, else today in the component's zone (사용자 결정 7).
 */
import {
  type CalendarDate,
  createCalendar,
  DateFormatter,
  fromAbsolute,
  getWeeksInMonth,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  toCalendar,
  toCalendarDate,
} from "@internationalized/date";

import {
  SCHEDULE_DAY_MS,
  type ScheduleSpan,
} from "../../collections/scheduleSpan";
import { catalogCalendarLocale, catalogMonthHeading } from "./calendarFormat";
import { catalogCalendarDayOf } from "./dateValueRead";
import type { ScheduleWindowDays } from "./scheduleWindowQuery";

type DayName = "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat";
const DAY_NAMES: readonly string[] = [
  "sun",
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
];

export const CATALOG_EVENT_CALENDAR_VIEWS = [
  "month",
  "week",
  "day",
  "days",
  "resource",
  "agenda",
] as const;
export type CatalogEventCalendarViewKind =
  (typeof CATALOG_EVENT_CALENDAR_VIEWS)[number];

export function catalogEventCalendarViewOf(
  key: unknown,
): CatalogEventCalendarViewKind {
  return CATALOG_EVENT_CALENDAR_VIEWS.find((view) => view === key) ?? "month";
}

/** The props the model reads (the EventCalendar's — the zone already resolved). */
export interface CatalogEventCalendarInput {
  /** The authored start date (`defaultDate`), or the run's reference date — an ISO day. */
  readonly referenceDate?: unknown;
  readonly locale?: unknown;
  readonly calendarSystem?: unknown;
  readonly firstDayOfWeek?: unknown;
  readonly daysInView?: unknown;
  /** `resolveScheduleTimeZone` of the component's `timeZone`. */
  readonly timeZone: string;
}

interface Context {
  readonly locale: string;
  readonly firstDayOfWeek?: DayName;
  readonly reference: CalendarDate;
  readonly today: CalendarDate;
  readonly timeZone: string;
}

const GREGORIAN = createCalendar("gregory");

function context(
  input: CatalogEventCalendarInput,
  fallbackLocale?: string,
  now?: Date,
): Context {
  let formatter: DateFormatter;
  try {
    formatter = new DateFormatter(catalogCalendarLocale(input, fallbackLocale));
  } catch {
    formatter = new DateFormatter("en-US");
  }
  const { locale, calendar: system } = formatter.resolvedOptions();
  const calendar = createCalendar(
    system as Parameters<typeof createCalendar>[0],
  );
  const today = toCalendar(
    toCalendarDate(fromAbsolute((now ?? new Date()).getTime(), input.timeZone)),
    calendar,
  );
  const authored = catalogCalendarDayOf(input.referenceDate);
  return {
    locale,
    ...(typeof input.firstDayOfWeek === "string" &&
    DAY_NAMES.includes(input.firstDayOfWeek)
      ? { firstDayOfWeek: input.firstDayOfWeek as DayName }
      : {}),
    reference: authored ? toCalendar(authored, calendar) : today,
    today,
    timeZone: input.timeZone,
  };
}

/** A date's Gregorian ISO day (`YYYY-MM-DD`). */
function isoDay(date: CalendarDate): string {
  return toCalendar(date, GREGORIAN).toString();
}

/** A date's wall day — UTC ms of its Gregorian day (`scheduleSpan.ts` — the geometry's clock). */
function wallDay(date: CalendarDate): number {
  const day = toCalendar(date, GREGORIAN);
  return new Date(0).setUTCFullYear(day.year, day.month - 1, day.day);
}

/** The reference date as an ISO day (the run's state starts from it). */
export function catalogEventCalendarReference(
  input: CatalogEventCalendarInput,
  now?: Date,
): string {
  return isoDay(context(input, undefined, now).reference);
}

/**
 * 「이전 · 다음」 — the reference date a month (`step` = −1 · +1) away (both views show a month), or
 * today (`step` = 0 — 「오늘」), as an ISO day.
 */
export function catalogEventCalendarStep(
  input: CatalogEventCalendarInput,
  step: -1 | 0 | 1,
  now?: Date,
  view: CatalogEventCalendarViewKind = "month",
): string {
  const ctx = context(input, undefined, now);
  if (step === 0) return isoDay(ctx.today);
  if (view !== "month" && view !== "agenda")
    return isoDay(ctx.reference.add({ days: step * periodDays(input, view) }));
  return isoDay(startOfMonth(ctx.reference).add({ months: step }));
}

/** The title of the period shown — the reference month (RAC's `CalendarHeading` text). */
export function catalogEventCalendarTitle(
  input: CatalogEventCalendarInput,
  fallbackLocale?: string,
  now?: Date,
): string {
  const ctx = context(input, fallbackLocale, now);
  return catalogMonthHeading(
    startOfMonth(ctx.reference),
    ctx.locale,
    ctx.timeZone,
  );
}

export interface CatalogEventCalendarDay {
  /** The Gregorian ISO day. */
  readonly date: string;
  /** The day's number in the component's calendar. */
  readonly day: string;
  /** UTC ms of the day (the geometry's `days`). */
  readonly wall: number;
  /** Outside the reference month (a leading · trailing day of the first · last week). */
  readonly outside: boolean;
  readonly today: boolean;
}

export interface CatalogEventCalendarMonth {
  readonly locale: string;
  readonly title: string;
  /** The weekday names from the week's first day (`short`). */
  readonly weekdays: readonly string[];
  /** Week rows of 7 days — the whole weeks covering the month (the locale's week count). */
  readonly weeks: readonly (readonly CatalogEventCalendarDay[])[];
  /** The days the grid shows: its first day to the day after its last. */
  readonly window: ScheduleWindowDays;
}

function monthBounds(ctx: Context) {
  const first = startOfMonth(ctx.reference);
  const count = getWeeksInMonth(first, ctx.locale, ctx.firstDayOfWeek);
  const start = startOfWeek(first, ctx.locale, ctx.firstDayOfWeek);
  const until = start.add({ days: count * 7 });
  return {
    first,
    count,
    start,
    window: { from: isoDay(start), until: isoDay(until) },
  };
}

export function eventCalendarSlotMinutes(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(1440, Math.max(1, Math.trunc(value)))
    : 30;
}

function periodDays(
  input: CatalogEventCalendarInput,
  view: CatalogEventCalendarViewKind,
): number {
  if (view === "week") return 7;
  if (view !== "days") return 1;
  const count = input.daysInView;
  return typeof count === "number" && Number.isFinite(count)
    ? Math.min(31, Math.max(1, Math.trunc(count)))
    : 3;
}

/** 조회와 배치가 공유하는 날짜 경계. 자원 열은 같은 하루를 나눠 쓴다. */
export function catalogEventCalendarWindow(
  input: CatalogEventCalendarInput,
  view: CatalogEventCalendarViewKind,
  now?: Date,
): ScheduleWindowDays {
  return periodWindow(context(input, undefined, now), input, view);
}

function periodWindow(
  ctx: Context,
  input: CatalogEventCalendarInput,
  view: CatalogEventCalendarViewKind,
): ScheduleWindowDays {
  if (view === "month") return monthBounds(ctx).window;
  if (view === "agenda") {
    const start = startOfMonth(ctx.reference);
    return { from: isoDay(start), until: isoDay(start.add({ months: 1 })) };
  }
  if (view === "week") {
    const start = startOfWeek(ctx.reference, ctx.locale, ctx.firstDayOfWeek);
    return { from: isoDay(start), until: isoDay(start.add({ weeks: 1 })) };
  }
  return {
    from: isoDay(ctx.reference),
    until: isoDay(ctx.reference.add({ days: periodDays(input, view) })),
  };
}

/**
 * The month view: the reference month's weeks (`getWeeksInMonth` from `startOfWeek` of its first
 * day — RAC's `CalendarGrid` rows), every cell a date (RAC hides the outside ones in a date picker;
 * an event calendar shows them, dimmed, with their events).
 */
export function catalogEventCalendarMonth(
  input: CatalogEventCalendarInput,
  fallbackLocale?: string,
  now?: Date,
): CatalogEventCalendarMonth {
  return monthOf(context(input, fallbackLocale, now));
}

/** 시간 보기에는 월 셀이 필요 없다. 날짜·locale·기간은 같은 기준일에서 읽는다. */
export function eventCalendarPeriod(
  input: CatalogEventCalendarInput,
  view: CatalogEventCalendarViewKind,
  locale?: string,
  now?: Date,
) {
  const ctx = context(input, locale, now);
  const month = view === "month" ? monthOf(ctx) : undefined;
  return {
    locale: ctx.locale,
    reference: isoDay(ctx.reference),
    month,
    window: month?.window ?? periodWindow(ctx, input, view),
    title:
      month?.title ??
      (view === "agenda"
        ? catalogMonthHeading(
            startOfMonth(ctx.reference),
            ctx.locale,
            ctx.timeZone,
          )
        : ""),
  };
}

function monthOf(ctx: Context): CatalogEventCalendarMonth {
  const { first, count, start, window } = monthBounds(ctx);
  const weekday = new DateFormatter(ctx.locale, {
    weekday: "short",
    timeZone: ctx.timeZone,
  });
  const weekdays = Array.from({ length: 7 }, (_, index) =>
    weekday.format(start.add({ days: index }).toDate(ctx.timeZone)),
  );
  const weeks: CatalogEventCalendarDay[][] = [];
  for (let week = 0; week < count; week++) {
    const row: CatalogEventCalendarDay[] = [];
    for (let column = 0; column < 7; column++) {
      const date = start.add({ days: week * 7 + column });
      row.push({
        date: isoDay(date),
        day: String(date.day),
        wall: wallDay(date),
        outside: !isSameMonth(date, first),
        today: isSameDay(date, ctx.today),
      });
    }
    weeks.push(row);
  }
  return {
    locale: ctx.locale,
    title: catalogMonthHeading(first, ctx.locale, ctx.timeZone),
    weekdays,
    weeks,
    window,
  };
}

/** The agenda's window — the reference month (its first day to the next month's). */
export function catalogEventCalendarAgendaWindow(
  input: CatalogEventCalendarInput,
  now?: Date,
): ScheduleWindowDays {
  return catalogEventCalendarWindow(input, "agenda", now);
}

export interface CatalogEventCalendarDayEvents<Row> {
  readonly date: string;
  readonly wall: number;
  readonly events: readonly {
    readonly row: Row;
    readonly span: ScheduleSpan;
  }[];
}

/**
 * The days of `window` that have events, each with the events covering it (wall days — a span
 * over several days is in each of them; a zero-length one on its moment's day): all-day first,
 * then by start instant, then the longer first, then the order given. The agenda's sections and a
 * picked day's list (`window` of that one day).
 */
export function catalogEventCalendarDayEvents<Row>(
  events: readonly { readonly row: Row; readonly span: ScheduleSpan }[],
  window: ScheduleWindowDays,
): CatalogEventCalendarDayEvents<Row>[] {
  const from = Date.parse(`${window.from}T00:00:00Z`);
  const until = Date.parse(`${window.until}T00:00:00Z`);
  const order = events
    .map((event, index) => ({ event, index }))
    .sort(
      (a, b) =>
        Number(b.event.span.allDay) - Number(a.event.span.allDay) ||
        a.event.span.start - b.event.span.start ||
        b.event.span.end -
          b.event.span.start -
          (a.event.span.end - a.event.span.start) ||
        a.index - b.index,
    )
    .map(({ event }) => event);
  const out: CatalogEventCalendarDayEvents<Row>[] = [];
  for (let wall = from; wall < until; wall += SCHEDULE_DAY_MS) {
    const end = wall + SCHEDULE_DAY_MS;
    const covering = order.filter(({ span }) =>
      span.wallEnd === span.wallStart
        ? span.wallStart >= wall && span.wallStart < end
        : span.wallStart < end && span.wallEnd > wall,
    );
    if (covering.length)
      out.push({
        date: new Date(wall).toISOString().slice(0, 10),
        wall,
        events: covering,
      });
  }
  return out;
}
