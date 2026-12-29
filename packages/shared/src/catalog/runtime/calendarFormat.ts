import { DateFormatter, type CalendarDate } from "@internationalized/date";

/**
 * `locale` with the Unicode calendar extension RAC reads a calendar system from
 * (`I18nProvider locale="hi-IN-u-ca-indian"`) — one the locale already carries is replaced.
 */
export function catalogLocaleWithCalendar(
  locale: string,
  calendar: unknown,
): string {
  if (typeof calendar !== "string" || !calendar) return locale;
  try {
    return new Intl.Locale(locale, { calendar }).toString();
  } catch {
    return locale;
  }
}

/** The locale RAC formats in: the calendar's own (+ its calendar system), else the environment's. */
export function catalogCalendarLocale(
  input: { locale?: unknown; calendarSystem?: unknown },
  fallbackLocale: string = globalThis.navigator?.language || "en-US",
): string {
  const base =
    typeof input.locale === "string" && input.locale
      ? input.locale
      : fallbackLocale;
  return catalogLocaleWithCalendar(base, input.calendarSystem);
}

/** RAC CalendarHeading의 월 제목. 달력마다 달 이름을 얻을 기준일이 다를 수 있다. */
export function catalogMonthHeading(
  start: CalendarDate,
  locale: string,
  timeZone: string,
): string {
  const display = start.calendar.getFormattableMonth?.(start) ?? start;
  return new DateFormatter(locale, {
    month: "long",
    year: "numeric",
    calendar: start.calendar.identifier,
    timeZone,
  }).format(display.toDate(timeZone));
}
