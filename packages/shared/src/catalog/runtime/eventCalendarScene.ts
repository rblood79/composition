import { DateFormatter, isWeekend, parseDate } from "@internationalized/date";
import { layoutScheduleDayBands } from "@composition/rendering/schedule/timeGrid";
import {
  SCHEDULE_DAY_MS,
  scheduleGridEventOf,
} from "../../collections/scheduleSpan";
import {
  EVENT_CALENDAR_METRICS,
  eventCalendarCellMin,
  eventCalendarLayout,
} from "../rule/eventCalendarMetrics";
import {
  catalogEventCalendarInput,
  eventCalendarPeriod,
  eventCalendarSlotMinutes,
  catalogEventCalendarDayEvents,
  catalogEventCalendarViewOf,
  eventCalendarIsList,
  catalogEventCalendarStep,
  EVENT_CALENDAR_WORDS,
} from "./eventCalendar";
import { catalogLocalized } from "./localizedStrings";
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
  const input = {
    ...catalogEventCalendarInput(props, referenceDate ?? props.defaultDate),
    showAgenda: props.showAgenda === true,
  };
  const { timeZone } = input;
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
    view === "month" || eventCalendarIsList(view)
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
          rows.map(({ row, span }) => scheduleGridEventOf(row.key, span)),
          { days: days.map((day) => day.wall), rowLength: 7, maxLines },
        )
      : undefined;
  const words = catalogLocalized(EVENT_CALENDAR_WORDS, locale);
  const clock = new DateFormatter(locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
  const time = (wall: number) => clock.format(new Date(wall));
  const byKey = new Map(rows.map((entry) => [entry.row.key, entry]));
  // 띠 하나 = 한 주 안에서 이어진 조각 (시작 칸에서 `span` 칸을 덮는다 — 칸마다 나누지 않는다).
  const cells = days.map((day) => ({
    ...day,
    weekend: isWeekend(parseDate(day.date), locale),
    bands: [] as {
      key: string;
      line: number;
      span: number;
      continuesBefore: boolean;
      continuesAfter: boolean;
      text: string;
      /** 하루 안의 시간 일정만 — 시작 시각. */
      time?: string;
      color?: string;
    }[],
    more: 0,
    moreText: "",
  }));
  for (const band of grid?.bands ?? []) {
    const { row, span } = byKey.get(band.key)!;
    const single =
      !span.allDay &&
      band.span === 1 &&
      !band.continuesBefore &&
      !band.continuesAfter;
    cells[band.startIndex]!.bands.push({
      key: row.key,
      line: band.line,
      span: band.span,
      continuesBefore: band.continuesBefore,
      continuesAfter: band.continuesAfter,
      text: row.label,
      time: single ? time(span.wallStart) : undefined,
      color: row.color,
    });
  }
  grid?.more.forEach((count, index) => {
    cells[index]!.more = count;
    cells[index]!.moreText = count ? words.more(count) : "";
  });
  const date = new DateFormatter(locale, {
    dateStyle: "full",
    timeZone: "UTC",
  });
  const agenda = (
    view === "month" || eventCalendarIsList(view) || input.showAgenda
      ? catalogEventCalendarDayEvents(rows, window)
      : []
  ).map((day) => ({
    ...day,
    title: date.format(new Date(day.wall)),
    events: day.events.map((event) => {
      // 그 날의 시각 글자 (ReUI agenda): 종일 · 그 날을 다 덮으면 「All day」, 아니면 그 날 안의 시작 · 끝.
      const { wallStart, wallEnd, allDay } = event.span;
      const starts = wallStart >= day.wall;
      const ends = wallEnd <= day.wall + SCHEDULE_DAY_MS;
      return {
        ...event,
        time:
          allDay || (!starts && !ends)
            ? words.allDay
            : starts && ends
              ? clock.formatRange(new Date(wallStart), new Date(wallEnd))
              : starts
                ? time(wallStart)
                : "– " + time(wallEnd),
      };
    }),
  }));
  const metrics =
    EVENT_CALENDAR_METRICS[
      props.size === "S" || props.size === "L" ? props.size : "M"
    ];
  const layout = eventCalendarLayout(metrics);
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
    layout,
    words,
    refused,
    byKey,
    /** An ISO day in words, as the agenda heads it (the day list's name — ADR-335 Phase 2). */
    dayTitle: (day: string) => date.format(new Date(`${day}T00:00:00Z`)),
  };
}
export type EventCalendarScene = ReturnType<typeof eventCalendarScene>;

/** The reference day one period back (`-1`) · on (`1`) · today (`0`) from the scene's, in its view. */
export function eventCalendarSceneStep(
  scene: EventCalendarScene,
  step: -1 | 0 | 1,
): string {
  return catalogEventCalendarStep(scene.input, step, undefined, scene.view);
}

export function eventCalendarCellHeight(
  scene: EventCalendarScene,
  height: number,
) {
  return Math.max(
    eventCalendarCellMin(scene.layout, scene.maxLines),
    (height - scene.layout.head) / (scene.month?.weeks.length ?? 1),
  );
}
