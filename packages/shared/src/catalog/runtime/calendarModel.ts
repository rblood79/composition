import { catalogCalendarLocale, catalogMonthHeading } from "./calendarFormat";
export { catalogCalendarLocale } from "./calendarFormat";
/**
 * ADR-256 Phase 9 — what a Calendar · RangeCalendar shows, for the Canvas: its visible range, each
 * month block's heading and each grid's weekday row and week rows. The DOM is RAC itself; this is
 * the same date arithmetic on the same `@internationalized/date` calls, as the installed RAC 1.21.0
 * does it without a user's focus change:
 *
 * - visible range: `useCalendarState` — focused = `defaultFocusedValue` ?? `defaultValue` ?? today
 *   (constrained to min/max), start = `selectionAlignment` (`alignCenter` by default · `alignStart` ·
 *   `alignEnd`), end = start
 *   + `visibleDuration` − 1 day (`react-stately/.../calendar/useCalendarState.mjs` · `utils.mjs`);
 * - a grid at month offset `i`: rows = `getWeeksInMonth` (`weeksInMonth` · the locale's count, or
 *   the weeks/days the duration shows), each row `getDatesInWeek` — a full week from
 *   `startOfWeek(…, firstDayOfWeek)` with `null` before the calendar's first day, or the first
 *   `days` dates when fewer than 7 days show (`useCalendarState.mjs:300-332`);
 * - weekday row: `useCalendarGrid` — narrow names from the week's first day, or the shown days
 *   (`react-aria/.../calendar/useCalendarGrid.mjs:81-105`);
 * - heading: `useCalendarHeading` — the month (long month · numeric year) at the block's offset, or
 *   the day range for a days/weeks view (`useCalendarHeading.mjs`).
 *
 * A cell outside its grid's month (month view) is hidden in the DOM (`CalendarCommon.css`
 * `[data-outside-month] { display: none }`) — here an empty cell.
 */
import { scheduleWeekDay, type ScheduleWeekDay } from "./schedulePeriod";
import {
  type CalendarDate,
  createCalendar,
  DateFormatter,
  endOfMonth,
  getDayOfWeek,
  getWeeksInMonth,
  isSameDay,
  isSameMonth,
  maxDate,
  minDate,
  startOfMonth,
  startOfWeek,
  toCalendar,
  today as todayIn,
  toCalendarDate,
  type DateValue,
} from "@internationalized/date";
import { catalogCalendarDurationFits } from "../document/valueType";
import {
  catalogCalendarDayOf,
  catalogCalendarValue,
  catalogDateRange,
} from "./dateValueRead";

type DayName = ScheduleWeekDay;

interface Duration {
  days?: number;
  weeks?: number;
  months?: number;
}

/** A Calendar's · RangeCalendar's authored `visibleDuration`, else RAC's default (one month). */
export function catalogCalendarDuration(value: unknown): Duration {
  return catalogCalendarDurationFits(value) ? { ...value } : { months: 1 };
}

/** How many month blocks a calendar shows (`visibleDuration.months`; a days/weeks view: one). */
export function catalogCalendarMonthCount(value: unknown): number {
  return catalogCalendarDuration(value).months ?? 1;
}

/** The props the model reads (the calendar node's, its picker's `firstDayOfWeek` folded in). */
export interface CatalogCalendarModelInput {
  readonly visibleDuration?: unknown;
  /** S2 · RAC `selectionAlignment` — where the focused date sits in the visible months (center). */
  readonly selectionAlignment?: unknown;
  readonly weeksInMonth?: unknown;
  readonly firstDayOfWeek?: unknown;
  readonly locale?: unknown;
  readonly calendarSystem?: unknown;
  readonly defaultValue?: unknown;
  readonly defaultFocusedValue?: unknown;
  readonly minValue?: unknown;
  readonly maxValue?: unknown;
  /**
   * ADR-309 Decision 4 — the calendar's start value (a picker's calendar: the picker's): its
   * selected cells and, after `defaultFocusedValue`, the month it opens on (RAC
   * `useCalendarState` — a list's first date, a range's start).
   */
  readonly value?: unknown;
  /** A Calendar's `selectionMode` (`multiple` — a list of dates). */
  readonly selectionMode?: unknown;
  /** A RangeCalendar's (`{start, end}` — its ends and the days between). */
  readonly range?: boolean;
  /**
   * S2 `isDateUnavailable` from data (부록 D.3 2단계) — the calendar's (a picker's: the picker's)
   * test (`catalogUnavailableDateTest`): RAC's `data-unavailable` cells, never selected.
   */
  readonly isDateUnavailable?: (date: CalendarDate) => boolean;
  /** The calendar's `isDisabled` (a picker's: the picker's): no day is selectable or shown selected. */
  readonly isDisabled?: boolean;
  /** The calendar's authored `isInvalid` (a picker's: the picker's). */
  readonly isInvalid?: unknown;
}

/** ADR-309 — a selected cell as RAC marks it (`data-selected` · `-selection-start` · `-end`). */
export type CatalogCalendarCellSelection =
  "selected" | "start" | "end" | "startEnd" | "middle";

/** One grid: weekday names and week rows (a cell is its day number, or `""` for an empty one). */
export interface CatalogCalendarGridModel {
  readonly weekdays: readonly string[];
  readonly rows: readonly (readonly string[])[];
  /** `[row, column]` of today's cell, when shown. */
  readonly today?: readonly [number, number];
  /** ADR-309 — the selected cells shown: `[row, column, how]`. */
  readonly selected?: readonly (readonly [
    number,
    number,
    CatalogCalendarCellSelection,
  ])[];
  /**
   * ADR-309 — the cells RAC disables (outside Min · Max, or every one of a disabled calendar —
   * `data-disabled`): `[row, column]`.
   */
  readonly disabled?: readonly (readonly [number, number])[];
  /** S2 `isDateUnavailable` — the cells RAC marks unavailable (`data-unavailable`): `[row, column]`. */
  readonly unavailable?: readonly (readonly [number, number])[];
  /**
   * RAC's invalid value (`isValueInvalid` — `isInvalid`, or the value on an unavailable day · past
   * Min · Max; a range's start · end): its selected cells are invalid (`data-invalid`).
   */
  readonly invalid?: true;
}

interface CalendarContext {
  locale: string;
  duration: Duration;
  firstDayOfWeek?: DayName;
  weeksInMonth?: number;
  start: CalendarDate;
  end: CalendarDate;
  today: CalendarDate;
  /** RAC's focused date (the month · year pickers' value). */
  focused: CalendarDate;
  timeZone: string;
  /** ADR-309 — the selected days (single · multiple) or the range's ends, in the calendar. */
  selected: readonly CalendarDate[];
  range?: { start: CalendarDate; end: CalendarDate };
  min?: CalendarDate;
  max?: CalendarDate;
  unavailable?: (date: CalendarDate) => boolean;
  isDisabled: boolean;
  /** RAC `isValueInvalid` — the value's cells show selected · invalid, unavailable or not. */
  valueInvalid: boolean;
}

/**
 * An authored ISO date as RAC's `CalendarDate`, else undefined — ADR-309 Decision 3: the DOM's
 * reader (`parseDateValue` — surrounding spaces read, trailing junk not, an instant's day in UTC as
 * the DOM shows it), the date's day.
 */
export function catalogParseCalendarDay(
  value: unknown,
): CalendarDate | undefined {
  return catalogCalendarDayOf(value);
}

function constrain(
  date: CalendarDate,
  min?: CalendarDate,
  max?: CalendarDate,
): CalendarDate {
  let out = date;
  if (min) out = maxDate(out, min) as CalendarDate;
  if (max) out = minDate(out, max) as CalendarDate;
  return out;
}

/** `utils.mjs` `alignStart`. */
function alignStart(
  date: CalendarDate,
  duration: Duration,
  locale: string,
  min?: CalendarDate,
  max?: CalendarDate,
): CalendarDate {
  let aligned = date;
  if (duration.months) aligned = startOfMonth(date);
  else if (duration.weeks || (duration.days && duration.days > 7))
    aligned = startOfWeek(date, locale);
  return constrainStart(date, aligned, duration, locale, min, max);
}

/** `utils.mjs` `alignEnd`. */
function alignEnd(
  date: CalendarDate,
  duration: Duration,
  locale: string,
  min?: CalendarDate,
  max?: CalendarDate,
): CalendarDate {
  const d = { ...duration };
  if (d.days) d.days--;
  else if (d.weeks) d.weeks--;
  else if (d.months) d.months--;
  const aligned = alignStart(date, duration, locale).subtract(d);
  return constrainStart(date, aligned, duration, locale, min, max);
}

/** `utils.mjs` `constrainStart`. */
function constrainStart(
  date: CalendarDate,
  aligned: CalendarDate,
  duration: Duration,
  locale: string,
  min?: CalendarDate,
  max?: CalendarDate,
): CalendarDate {
  let out = aligned;
  if (min && date.compare(min) >= 0) {
    const next = maxDate(out, alignStart(min, duration, locale));
    if (next) out = next as CalendarDate;
  }
  if (max && date.compare(max) <= 0) {
    const next = minDate(out, alignEnd(max, duration, locale));
    if (next) out = next as CalendarDate;
  }
  return out;
}

/** `utils.mjs` `alignCenter` (RAC's default `selectionAlignment`). */
function alignCenter(
  date: CalendarDate,
  duration: Duration,
  locale: string,
  min?: CalendarDate,
  max?: CalendarDate,
): CalendarDate {
  const half: Duration = {};
  for (const key of ["days", "weeks", "months"] as const) {
    const count = duration[key];
    if (count === undefined) continue;
    let value = Math.floor(count / 2);
    if (value > 0 && count % 2 === 0) value--;
    half[key] = value;
  }
  const aligned = alignStart(date, duration, locale).subtract(half);
  return constrainStart(date, aligned, duration, locale, min, max);
}

function context(
  input: CatalogCalendarModelInput,
  fallbackLocale: string | undefined,
  now: Date | undefined,
): CalendarContext {
  const locale = catalogCalendarLocale(input, fallbackLocale);
  let formatter: DateFormatter;
  try {
    formatter = new DateFormatter(locale);
  } catch {
    formatter = new DateFormatter("en-US");
  }
  const options = formatter.resolvedOptions();
  const calendar = createCalendar(
    options.calendar as Parameters<typeof createCalendar>[0],
  );
  const timeZone = options.timeZone;
  const today = toCalendar(
    now
      ? (todayIn(timeZone).set({
          year: now.getFullYear(),
          month: now.getMonth() + 1,
          day: now.getDate(),
        }) as CalendarDate)
      : todayIn(timeZone),
    calendar,
  ) as CalendarDate;
  const min = catalogParseCalendarDay(input.minValue);
  const max = catalogParseCalendarDay(input.maxValue);
  const inCalendar = (date: CalendarDate | undefined) =>
    date ? (toCalendar(date, calendar) as CalendarDate) : undefined;
  // ADR-309 — the value's days: a range's ends, else the date (or a multiple's dates).
  const rangeValue = input.range ? catalogDateRange(input.value) : null;
  const range = rangeValue
    ? {
        start: inCalendar(toCalendarDate(rangeValue.start))!,
        end: inCalendar(toCalendarDate(rangeValue.end))!,
      }
    : undefined;
  const values = input.range
    ? []
    : ((): CalendarDate[] => {
        const read = catalogCalendarValue(
          input.value ?? input.defaultValue,
          input.selectionMode,
        );
        return (Array.isArray(read) ? read : read ? [read] : []).map((date) =>
          inCalendar(toCalendarDate(date as DateValue))!,
        );
      })();
  const first = range?.start ?? values[0];
  const focused = constrain(
    inCalendar(catalogParseCalendarDay(input.defaultFocusedValue)) ??
      first ??
      today,
    inCalendar(min),
    inCalendar(max),
  );
  const duration = catalogCalendarDuration(input.visibleDuration);
  // (RAC `useCalendarState`: `start` → `alignStart`, `end` → `alignEnd`, else `alignCenter`.)
  const align =
    input.selectionAlignment === "start"
      ? alignStart
      : input.selectionAlignment === "end"
        ? alignEnd
        : alignCenter;
  const start = align(
    focused,
    duration,
    locale,
    inCalendar(min),
    inCalendar(max),
  );
  const span: Duration = { ...duration };
  if (span.days) span.days--;
  else span.days = -1;
  const end = start.add(span);
  const day = scheduleWeekDay(input.firstDayOfWeek);
  const weeks = input.weeksInMonth;
  return {
    locale,
    duration,
    firstDayOfWeek: day,
    weeksInMonth:
      typeof weeks === "number" && Number.isSafeInteger(weeks) && weeks >= 1
        ? weeks
        : undefined,
    start,
    end,
    today,
    focused,
    timeZone,
    selected: values,
    ...(range ? { range } : {}),
    ...(min ? { min: inCalendar(min) } : {}),
    ...(max ? { max: inCalendar(max) } : {}),
    ...(input.isDateUnavailable
      ? { unavailable: input.isDateUnavailable }
      : {}),
    isDisabled: input.isDisabled === true,
    // RAC `useCalendarState` · `useRangeCalendarState` `isValueInvalid`: the authored flag, or a
    // value day (a range's start · end) unavailable or past Min · Max.
    valueInvalid:
      input.isInvalid === true ||
      (range ? [range.start, range.end] : values).some(
        (day) =>
          !!input.isDateUnavailable?.(day) ||
          (!!min && day.compare(inCalendar(min)!) < 0) ||
          (!!max && day.compare(inCalendar(max)!) > 0),
      ),
  };
}

/**
 * ADR-309 — how RAC marks a shown cell's day (`useCalendarCell`): selected when the value holds it
 * and the cell is neither disabled (the calendar, or outside Min · Max) nor unavailable (`useCalendarState`
 * `isSelected`); a range's start · end · days between.
 */
function cellDisabled(ctx: CalendarContext, date: CalendarDate): boolean {
  return ctx.isDisabled || outsideBounds(ctx, date);
}

function outsideBounds(ctx: CalendarContext, date: CalendarDate): boolean {
  return !!(
    (ctx.min && date.compare(ctx.min) < 0) ||
    (ctx.max && date.compare(ctx.max) > 0)
  );
}

/** RAC's `isValueInvalid` of a calendar (what S2 shows its error text on): authored, or its value's. */
export function catalogCalendarValueInvalid(
  input: CatalogCalendarModelInput,
): boolean {
  return context(input, undefined, undefined).valueInvalid;
}

/**
 * Whether RAC disables the calendar's previous · next Button (`useCalendarBase`): the calendar is
 * disabled, or the day past that edge of the visible range is outside Min · Max (or past the end of the
 * calendar system).
 */
export function catalogCalendarNavDisabled(
  input: CatalogCalendarModelInput,
  slot: "previous" | "next",
  fallbackLocale?: string,
  now?: Date,
): boolean {
  if (input.isDisabled) return true;
  const ctx = context(input, fallbackLocale, now);
  const edge = slot === "previous" ? ctx.start : ctx.end;
  const past = edge.add({ days: slot === "previous" ? -1 : 1 });
  return isSameDay(past, edge) || outsideBounds(ctx, past);
}

function cellSelection(
  ctx: CalendarContext,
  date: CalendarDate,
): CatalogCalendarCellSelection | undefined {
  if (cellDisabled(ctx, date)) return undefined;
  // (RAC `useCalendarCell`: an invalid value's cells are selected — an unavailable one too.)
  if (!ctx.valueInvalid && ctx.unavailable?.(date)) return undefined;
  if (ctx.range) {
    const { start, end } = ctx.range;
    if (date.compare(start) < 0 || date.compare(end) > 0) return undefined;
    const isStart = isSameDay(date, start);
    const isEnd = isSameDay(date, end);
    return isStart && isEnd
      ? "startEnd"
      : isStart
        ? "start"
        : isEnd
          ? "end"
          : "middle";
  }
  return ctx.selected.some((day) => isSameDay(day, date))
    ? "selected"
    : undefined;
}

/**
 * RAC's visible-range title (`useVisibleRangeDescription` — what RAC Calendar puts in its `Heading`
 * without an offset): one month, a month range when whole months show, else the day range.
 */
export function catalogCalendarRangeTitle(
  input: CatalogCalendarModelInput,
  fallbackLocale?: string,
  now?: Date,
): string {
  const ctx = context(input, fallbackLocale, now);
  const { start, end, timeZone, locale } = ctx;
  const options = {
    calendar: start.calendar.identifier,
    timeZone,
  };
  if (isSameDay(start, startOfMonth(start))) {
    const months = new DateFormatter(locale, {
      ...options,
      month: "long",
      year: "numeric",
    });
    const startMonth = start.calendar.getFormattableMonth
      ? start.calendar.getFormattableMonth(start)
      : start;
    const endMonth = end.calendar.getFormattableMonth
      ? end.calendar.getFormattableMonth(end)
      : end;
    if (isSameDay(end, endOfMonth(start)))
      return months.format(startMonth.toDate(timeZone));
    if (isSameDay(end, endOfMonth(end)))
      return months.formatRange(
        startMonth.toDate(timeZone),
        endMonth.toDate(timeZone),
      );
  }
  return new DateFormatter(locale, {
    ...options,
    month: "long",
    year: "numeric",
    day: "numeric",
  }).formatRange(start.toDate(timeZone), end.toDate(timeZone));
}

/** RAC's `CalendarHeading` text at month offset `offset` (`useCalendarHeading`). */
export function catalogCalendarHeading(
  input: CatalogCalendarModelInput,
  offset = 0,
  fallbackLocale?: string,
  now?: Date,
): string {
  const ctx = context(input, fallbackLocale, now);
  const isDays = !!(ctx.duration.days || ctx.duration.weeks);
  const start = offset ? ctx.start.add({ months: offset }) : ctx.start;
  if (!isDays) return catalogMonthHeading(start, ctx.locale, ctx.timeZone);
  return new DateFormatter(ctx.locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    calendar: start.calendar.identifier,
    timeZone: ctx.timeZone,
  }).formatRange(start.toDate(ctx.timeZone), ctx.end.toDate(ctx.timeZone));
}

/** RAC's `CalendarGrid` at month offset `offset`: weekday names and the week rows' day numbers. */
export function catalogCalendarGrid(
  input: CatalogCalendarModelInput,
  offset = 0,
  fallbackLocale?: string,
  now?: Date,
): CatalogCalendarGridModel {
  const ctx = context(input, fallbackLocale, now);
  const { duration, locale, firstDayOfWeek } = ctx;
  const start = offset ? ctx.start.add({ months: offset }) : ctx.start;
  const isDayView = !!(duration.days && duration.days < 7);
  const dayFormatter = new DateFormatter(locale, {
    weekday: "narrow",
    timeZone: ctx.timeZone,
  });
  const weekStart = isDayView
    ? start
    : startOfWeek(ctx.today, locale, firstDayOfWeek);
  const weekdays = Array.from(
    { length: isDayView ? duration.days! : 7 },
    (_, index) =>
      dayFormatter.format(weekStart.add({ days: index }).toDate(ctx.timeZone)),
  );
  let weeks =
    ctx.weeksInMonth ?? getWeeksInMonth(start, locale, firstDayOfWeek);
  if (duration.weeks || duration.days) {
    weeks = duration.weeks ?? 0;
    if (duration.days) weeks += Math.ceil(duration.days / 7);
  }
  const outsideMonth = (date: CalendarDate) =>
    !(duration.days || duration.weeks) && !isSameMonth(start, date);
  const rows: string[][] = [];
  let todayCell: [number, number] | undefined;
  const selected: [number, number, CatalogCalendarCellSelection][] = [];
  const disabled: [number, number][] = [];
  const unavailable: [number, number][] = [];
  for (let week = 0; week < weeks; week++) {
    let date: CalendarDate | null = start.add({ weeks: week });
    const days = isDayView ? duration.days! : 7;
    const cells: (CalendarDate | null)[] = [];
    if (days === 7) {
      date = startOfWeek(date, locale, firstDayOfWeek);
      const before = getDayOfWeek(date, locale, firstDayOfWeek);
      for (let i = 0; i < before; i++) cells.push(null);
    }
    while (cells.length < days && date) {
      cells.push(date);
      const next: CalendarDate = date.add({ days: 1 });
      if (isSameDay(date, next)) break;
      date = next;
    }
    while (cells.length < days) cells.push(null);
    rows.push(
      cells.map((cell, column) => {
        if (!cell || outsideMonth(cell)) return "";
        if (isSameDay(cell, ctx.today)) todayCell = [week, column];
        const how = cellSelection(ctx, cell);
        if (how) selected.push([week, column, how]);
        if (cellDisabled(ctx, cell)) disabled.push([week, column]);
        // (RAC `useCalendarCell`: `isCellUnavailable` whether or not the cell is disabled.)
        if (ctx.unavailable?.(cell)) unavailable.push([week, column]);
        return String(cell.day);
      }),
    );
  }
  return {
    weekdays,
    rows,
    today: todayCell,
    ...(selected.length ? { selected } : {}),
    ...(disabled.length ? { disabled } : {}),
    ...(unavailable.length ? { unavailable } : {}),
    ...(ctx.valueInvalid && selected.length ? { invalid: true as const } : {}),
  };
}

const MONTH_PICKER_FORMATS = [
  "numeric",
  "2-digit",
  "long",
  "short",
  "narrow",
] as const;
export type CatalogCalendarMonthPickerFormat =
  (typeof MONTH_PICKER_FORMATS)[number];

/** RAC `CalendarMonthPicker` `format` — one of RAC's month forms, else unset (RAC's `short`). */
export function catalogCalendarMonthPickerFormat(
  value: unknown,
): CatalogCalendarMonthPickerFormat | undefined {
  return MONTH_PICKER_FORMATS.find((format) => format === value);
}

/** RAC `CalendarYearPicker` `visibleYears` — a whole count ≥ 1, else unset (RAC's 20). */
export function catalogCalendarVisibleYears(
  value: unknown,
): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1
    ? value
    : undefined;
}

/**
 * Whether the calendar's locale writes the year before the month (its year-month pattern —
 * `ko` · `ja` · `zh` 「2026년 10월」, `en` · `de` 「October 2026」).
 */
export function catalogCalendarYearFirst(
  input: CatalogCalendarModelInput,
  fallbackLocale?: string,
): boolean {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat(
      catalogCalendarLocale(input, fallbackLocale),
      { year: "numeric", month: "long" },
    ).formatToParts(new Date(2020, 0, 15));
  } catch {
    return false;
  }
  const year = parts.findIndex((part) => part.type === "year");
  const month = parts.findIndex((part) => part.type === "month");
  return year >= 0 && month >= 0 && year < month;
}

/**
 * A calendar header's children with its month · year pickers in the locale's order (composition
 * extension — RAC renders them in source order): the two pickers trade places when the source
 * order differs from the locale's; `undefined` when it already matches or a picker is missing.
 * Canvas (engine child order) and DOM (render order) read the same list (`_childOrder`).
 */
export function catalogCalendarHeaderOrder(
  children: readonly string[],
  typeOf: (id: string) => string | undefined,
  yearFirst: boolean,
): readonly string[] | undefined {
  const month = children.findIndex(
    (id) => typeOf(id) === "CalendarMonthPicker",
  );
  const year = children.findIndex((id) => typeOf(id) === "CalendarYearPicker");
  if (month < 0 || year < 0 || year < month === yearFirst) return undefined;
  const order = [...children];
  order[month] = children[year]!;
  order[year] = children[month]!;
  return order;
}

/** A record's `_childOrder` (the order its children show in), when it has one. */
export function catalogChildOrder(
  derivedProps: Readonly<Record<string, unknown>> | undefined,
): readonly string[] | undefined {
  const value = derivedProps?._childOrder;
  if (typeof value !== "string") return undefined;
  try {
    const order: unknown = JSON.parse(value);
    return Array.isArray(order) && order.every((id) => typeof id === "string")
      ? (order as string[])
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * RAC's month · year picker value text (`useCalendarMonthPicker` — the focused date's month in the
 * picker's `format`, `short` when unset; `useCalendarYearPicker` — its year, `numeric` with the BC
 * era where it applies): what the picker's Select shows as its value.
 */
export function catalogCalendarPickerText(
  input: CatalogCalendarModelInput,
  picker: "month" | "year",
  fallbackLocale?: string,
  now?: Date,
  monthFormat?: unknown,
): string {
  const ctx = context(input, fallbackLocale, now);
  const date = ctx.focused;
  if (picker === "month") {
    const display = date.calendar.getFormattableMonth
      ? date.calendar.getFormattableMonth(date)
      : date;
    return new DateFormatter(ctx.locale, {
      month: catalogCalendarMonthPickerFormat(monthFormat) ?? "short",
      calendar: date.calendar.identifier,
      timeZone: ctx.timeZone,
    }).format(display.toDate(ctx.timeZone));
  }
  return new DateFormatter(ctx.locale, {
    year: "numeric",
    era:
      date.calendar.identifier === "gregory" && date.era === "BC"
        ? "short"
        : undefined,
    calendar: date.calendar.identifier,
    timeZone: ctx.timeZone,
  }).format(date.toDate(ctx.timeZone));
}
