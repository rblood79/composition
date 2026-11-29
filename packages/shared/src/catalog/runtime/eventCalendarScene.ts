import { DateFormatter } from "@internationalized/date";
import { layoutScheduleDayBands } from "@composition/rendering/schedule/timeGrid";
import { resolveScheduleTimeZone } from "../../collections/scheduleSpan";
import { EVENT_CALENDAR_METRICS } from "../rule/eventCalendarMetrics";
import {
  eventCalendarPeriod,
  eventCalendarSlotMinutes,
  catalogEventCalendarDayEvents,
  catalogEventCalendarViewOf,
} from "./eventCalendar";
import { eventCalendarTimeGrid } from "./eventCalendarTimeGrid";
import { scheduleRowsInWindow } from "./scheduleWindowQuery";
import type { LocalCalendarRows } from "./eventCalendarLocal";
import type { EventCalendarSource } from "./eventCalendarSource";

/** 정밀 거르기와 여러 날에 걸친 띠의 줄 배정을 거친 화면. 월 셀과 목록은 같은 행을 가리킨다. */
export function eventCalendarScene(
  source: EventCalendarSource,
  referenceDate?: string,
  viewKey?: string,
  now?: Date,
  local?: LocalCalendarRows,
) {
  const props = source.props;
  const timeZone = resolveScheduleTimeZone(props.timeZone);
  const input = {
    locale: props.locale,
    firstDayOfWeek: props.firstDayOfWeek,
    calendarSystem: props.calendarSystem,
    referenceDate: referenceDate ?? props.defaultDate,
    timeZone,
    daysInView: props.daysInView,
    showAgenda: props.showAgenda === true,
  };
  const view = catalogEventCalendarViewOf(viewKey ?? source.view);
  const { reference, month, locale, window, title } = eventCalendarPeriod(
    input,
    view,
    source.locale,
    now,
  );
  const duration = eventCalendarSlotMinutes(props.slotDuration);
  const authored = source.rows.length
    ? scheduleRowsInWindow(source.rows, (row) => row, window, {
        timeZone,
        defaultDurationMinutes: duration,
      })
    : undefined;
  const indexed = local?.inWindow(window, timeZone, duration);
  const rows =
    authored && indexed
      ? [...authored.rows, ...indexed.rows]
      : (indexed?.rows ?? authored?.rows ?? []);
  const refused = { ...authored?.refused };
  if (indexed)
    for (const reason of Object.keys(
      indexed.refused,
    ) as (keyof typeof refused)[])
      refused[reason] = (refused[reason] ?? 0) + indexed.refused[reason]!;
  const timeGrid =
    view === "month" || view === "agenda"
      ? undefined
      : eventCalendarTimeGrid({
          rows,
          window,
          locale,
          timeZone,
          resources: view === "resource",
          props,
          now: now ?? new Date(),
        });
  const maxLines = Math.max(1, Math.floor(Number(props.maxEventLines) || 3));
  const days = month?.weeks.flat() ?? [];
  const grid =
    view === "month"
      ? layoutScheduleDayBands(
          rows.map(({ row, span }) => ({
            key: row.key,
            start: span.wallStart,
            end: span.wallEnd,
            allDay: span.allDay,
            startInstant: span.start,
            endInstant: span.end,
          })),
          { days: days.map((day) => day.wall), rowLength: 7, maxLines },
        )
      : undefined;
  const cells = days.map((day) => ({
    ...day,
    lines: [] as { line: number; key: string; text: string; color?: string }[],
    more: 0,
  }));
  const byKey = grid && new Map(rows.map(({ row }) => [row.key, row]));
  for (const band of grid?.bands ?? []) {
    const row = byKey!.get(band.key)!;
    for (let i = band.startIndex; i < band.startIndex + band.span; i++)
      cells[i]!.lines.push({
        line: band.line,
        key: row.key,
        text: row.label,
        color: row.color,
      });
  }
  grid?.more.forEach((count, index) => {
    cells[index]!.more = count;
  });
  const date = new DateFormatter(locale, {
    dateStyle: "full",
    timeZone: "UTC",
  });
  const agenda = (
    view === "month" || view === "agenda" || input.showAgenda
      ? catalogEventCalendarDayEvents(rows, window)
      : []
  ).map((day) => ({
    ...day,
    title: date.format(new Date(day.wall)),
  }));
  const metrics =
    EVENT_CALENDAR_METRICS[
      props.size === "S" || props.size === "L" ? props.size : "M"
    ];
  return {
    input,
    reference,
    view,
    timeGrid,
    gridFraction: timeGrid && input.showAgenda ? 2 / 3 : 1,
    title: timeGrid?.title ?? title,
    window,
    month,
    cells,
    agenda,
    maxLines,
    locale,
    metrics,
    refused,
  };
}
export type EventCalendarScene = ReturnType<typeof eventCalendarScene>;

export function eventCalendarCellHeight(
  scene: EventCalendarScene,
  height: number,
) {
  return Math.max(
    scene.metrics.line * (scene.maxLines + 1),
    (height - scene.metrics.line) / (scene.month?.weeks.length ?? 1),
  );
}
