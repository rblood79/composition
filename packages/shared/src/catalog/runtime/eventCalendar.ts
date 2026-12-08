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
  parseDate,
  startOfMonth,
  startOfWeek,
  toCalendar,
  toCalendarDate,
} from "@internationalized/date";

import {
  resolveScheduleTimeZone,
  SCHEDULE_DAY_MS,
  scheduleWallDay,
  type ScheduleSpan,
} from "../../collections/scheduleSpan";
import { catalogCalendarLocale, catalogMonthHeading } from "./calendarFormat";
import { catalogCalendarDayOf } from "./dateValueRead";
import {
  schedulePeriod,
  schedulePeriodStart,
  scheduleRangeTitle,
  scheduleShift,
  scheduleWeekDay,
  type ScheduleUnit,
  type ScheduleWeekDay,
} from "./schedulePeriod";
import type { ScheduleWindowDays } from "./scheduleWindowQuery";

/**
 * The views the model draws — one value per header state (사용자 결정 2026-12-08: the header's period
 * Select · display toggle · 「Resources」 toggle are three controls, the view is their combination):
 * a period (`month` · `week` · `day` · `days`), its list display (`agenda` = a month's list,
 * `agenda-<period>` = the other periods'), the day split by resource (`resource`).
 */
export const CATALOG_EVENT_CALENDAR_VIEWS = [
  "month",
  "week",
  "day",
  "days",
  "resource",
  "agenda",
  "agenda-week",
  "agenda-day",
  "agenda-days",
] as const;
export type CatalogEventCalendarViewKind =
  (typeof CATALOG_EVENT_CALENDAR_VIEWS)[number];

/** The header's period Select's keys — the period a view covers. */
export const CATALOG_EVENT_CALENDAR_PERIODS = [
  "month",
  "week",
  "day",
  "days",
] as const;
export type CatalogEventCalendarPeriodKind =
  (typeof CATALOG_EVENT_CALENDAR_PERIODS)[number];

/** A view's header state: its period, whether it is a list, whether the day splits by resource. */
export interface CatalogEventCalendarViewParts {
  readonly period: CatalogEventCalendarPeriodKind;
  readonly list: boolean;
  readonly resources: boolean;
}

/** The header state a view is (`eventCalendarComposeView`'s inverse). */
export function eventCalendarViewParts(
  view: unknown,
): CatalogEventCalendarViewParts {
  const kind = catalogEventCalendarViewOf(view);
  if (kind === "resource")
    return { period: "day", list: false, resources: true };
  if (kind === "agenda")
    return { period: "month", list: true, resources: false };
  const period = kind.startsWith("agenda-")
    ? (kind.slice(7) as CatalogEventCalendarPeriodKind)
    : (kind as CatalogEventCalendarPeriodKind);
  return { period, list: kind.startsWith("agenda-"), resources: false };
}

/**
 * The view of a header state. 「Resources」 splits a day's time grid only — a list, or another
 * period, ignores it (the toggle is disabled there).
 */
export function eventCalendarComposeView(
  parts: CatalogEventCalendarViewParts,
): CatalogEventCalendarViewKind {
  if (parts.list)
    return parts.period === "month" ? "agenda" : `agenda-${parts.period}`;
  if (parts.resources && parts.period === "day") return "resource";
  return parts.period;
}

/** A list view (`agenda` · `agenda-<period>`) — the days' events in a list, not a grid. */
export function eventCalendarIsList(view: string): boolean {
  return view === "agenda" || view.startsWith("agenda-");
}

/** The view whose window · step a view takes — a list covers its period. */
function periodView(
  view: CatalogEventCalendarViewKind,
): CatalogEventCalendarViewKind {
  return eventCalendarIsList(view) && view !== "agenda"
    ? eventCalendarViewParts(view).period
    : view;
}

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

/** The model's input from an EventCalendar's props — the scene and the period query read the same. */
export function catalogEventCalendarInput(
  props: Readonly<Record<string, unknown>>,
  referenceDate: unknown = props.defaultDate,
  locale: unknown = props.locale,
) {
  return {
    referenceDate,
    timeZone: resolveScheduleTimeZone(props.timeZone),
    firstDayOfWeek: props.firstDayOfWeek,
    calendarSystem: props.calendarSystem,
    daysInView: props.daysInView,
    locale,
  } satisfies CatalogEventCalendarInput;
}

interface Context {
  readonly locale: string;
  readonly firstDayOfWeek?: ScheduleWeekDay;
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
    ...(scheduleWeekDay(input.firstDayOfWeek)
      ? { firstDayOfWeek: scheduleWeekDay(input.firstDayOfWeek) }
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
  view = periodView(view);
  // (ADR-336 — the schedule roots' step; a month from its first day — the calendar's own.)
  if (view !== "month" && view !== "agenda")
    return isoDay(
      scheduleShift(ctx.reference, unitOf(view), step, periodDays(input, view)),
    );
  return isoDay(
    scheduleShift(
      schedulePeriodStart(ctx.reference, "month", ctx.locale),
      "month",
      step,
    ),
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

/** A period view's schedule unit (`resource` is a day split by resource). */
function unitOf(view: CatalogEventCalendarViewKind): ScheduleUnit {
  return view === "week" ? "week" : view === "days" ? "days" : "day";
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
  view = periodView(view);
  if (view === "month") return monthBounds(ctx).window;
  // (ADR-336 — the schedule roots' period: a list's month, a week, a day, N days from the date.)
  const { start, end } = schedulePeriod(
    ctx.reference,
    view === "agenda" ? "month" : unitOf(view),
    ctx.locale,
    ctx.firstDayOfWeek,
    periodDays(input, view),
  );
  return { from: isoDay(start), until: isoDay(end) };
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
  const window = month?.window ?? periodWindow(ctx, input, view);
  return {
    locale: ctx.locale,
    reference: isoDay(ctx.reference),
    month,
    window,
    // (A list's title is its period's — the month, else the days' range.)
    title:
      month?.title ??
      (view === "agenda"
        ? catalogMonthHeading(
            startOfMonth(ctx.reference),
            ctx.locale,
            ctx.timeZone,
          )
        : eventCalendarIsList(view)
          ? eventCalendarRangeTitle(window, ctx.locale)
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
  // Each event goes once into the days it covers (Decision 8 — `scheduleSpanOverlaps` on wall days),
  // in the sorted order, instead of every day filtering every event.
  const byDay = new Map<number, (typeof order)[number][]>();
  for (const event of order) {
    const { wallStart, wallEnd } = event.span;
    const first = scheduleWallDay(wallStart);
    const last = wallEnd === wallStart ? first + 1 : wallEnd;
    for (
      let wall = Math.max(from, first);
      wall < until && wall < last;
      wall += SCHEDULE_DAY_MS
    ) {
      const list = byDay.get(wall);
      if (list) list.push(event);
      else byDay.set(wall, [event]);
    }
  }
  const out: CatalogEventCalendarDayEvents<Row>[] = [];
  for (let wall = from; wall < until; wall += SCHEDULE_DAY_MS) {
    const covering = byDay.get(wall);
    if (covering)
      out.push({
        date: new Date(wall).toISOString().slice(0, 10),
        wall,
        events: covering,
      });
  }
  return out;
}

/** The calendar's words the Canvas and the DOM both draw (`catalogLocalized`). */
export const EVENT_CALENDAR_WORDS = {
  en: {
    empty: "No events",
    unassigned: "Unassigned",
    allDay: "All day",
    more: (count: number) => `+${count} more`,
  },
  ko: {
    empty: "일정 없음",
    unassigned: "미지정",
    allDay: "종일",
    more: (count: number) => `+${count}개 더`,
  },
};

/** A time-grid view's title — its window's first · last day (「Nov 22 – 28, 2026」 · one day alone). */
export function eventCalendarRangeTitle(
  window: { readonly from: string; readonly until: string },
  locale: string,
): string {
  return scheduleRangeTitle(
    parseDate(window.from),
    parseDate(window.until),
    locale,
  );
}

/**
 * The calendar's period title at its start — the scene's (`eventCalendarScene`) without its rows
 * or time grid: the Canvas's period heading reads it on the first screen (2026-12-08 — the header's
 * Calendar heading shows the view's period, as the DOM's heading slot).
 */
export function eventCalendarTitle(
  props: Readonly<Record<string, unknown>>,
  viewKey: string,
  locale?: string,
): string {
  const view = catalogEventCalendarViewOf(viewKey);
  const period = eventCalendarPeriod(
    catalogEventCalendarInput(props, props.defaultDate),
    view,
    locale,
  );
  return view === "month" || eventCalendarIsList(view)
    ? period.title
    : eventCalendarRangeTitle(period.window, period.locale);
}
