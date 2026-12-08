/**
 * ADR-336 Phase 4 (F11 · 사용자 결정 5) — a schedule editor's date texts ↔ its date inputs, one set
 * for both roots: the period DateRangePicker shows a day range's end inclusive (the row keeps it
 * exclusive — the day after), the all-day Switch turns the texts into dates (an end not after the
 * start → the next day) or into times (midnight). Texts only — no date library: the Canvas's dialog
 * sample reads them too (a picker's value there is its text).
 */
import { SCHEDULE_DAY_MS as DAY } from "../../collections/scheduleSpan";

/** A day text moved by `days` (`YYYY-MM-DD`). */
function shiftDay(text: string, days: number): string {
  const at = Date.parse(`${text.slice(0, 10)}T00:00:00Z`);
  return Number.isFinite(at)
    ? new Date(at + days * DAY).toISOString().slice(0, 10)
    : text;
}

/** A draft is all-day when its start (and its end, if any) is a date without a time. */
export const scheduleDraftAllDay = (start: string, end?: string) =>
  start.length === 10 && (!end || end.length === 10);

/** The period picker's end: a day range's last day (the stored end is the day after). */
export const schedulePeriodEnd = (end: string, allDay: boolean) =>
  allDay && end ? shiftDay(end, -1) : end;

/** The stored end of a picked period: a day range's day after its last day. */
export const scheduleStoredEnd = (end: string, allDay: boolean) =>
  allDay && end ? shiftDay(end, 1) : end;

/**
 * The texts when the all-day Switch turns: dates (an end not after the start → the next day) or
 * times at midnight (`YYYY-MM-DDT00:00`). An empty text stays empty.
 */
export function scheduleAllDayTexts(
  start: string,
  end: string,
  allDay: boolean,
): { start: string; end: string } {
  if (allDay) {
    const from = start.slice(0, 10);
    let to = end.slice(0, 10);
    if (from && to && to <= from) to = shiftDay(from, 1);
    return { start: from, end: to };
  }
  const time = (text: string) => (text.length === 10 ? `${text}T00:00` : text);
  return { start: time(start), end: time(end) };
}
