import { DateFormatter, isWeekend, parseDate } from "@internationalized/date";
import {
  layoutScheduleTimeGrid,
  type ScheduleGridEvent,
} from "@composition/rendering/schedule/timeGrid";
import {
  SCHEDULE_DAY_MS,
  scheduleGridEventOf,
  scheduleSpanOverlaps,
  scheduleWallDay,
  scheduleWallOf,
  type ScheduleSpan,
} from "../../collections/scheduleSpan";
import {
  EVENT_CALENDAR_WORDS,
  eventCalendarSlotMinutes,
} from "./eventCalendar";
import { catalogLocalized } from "./localizedStrings";
import type { CalendarEventRow } from "./eventCalendarSource";
import type { ScheduleWindowDays } from "./scheduleWindowQuery";

interface TimeGridInput {
  rows: readonly { row: CalendarEventRow; span: ScheduleSpan }[];
  window: ScheduleWindowDays;
  locale: string;
  timeZone: string;
  resources: boolean;
  props: Readonly<Record<string, unknown>>;
  now: Date;
}

type Tick = { minute: number; label: string };
const axes = new WeakMap<
  TimeGridInput["props"],
  {
    locale: string;
    start: number;
    end: number;
    slotMinutes: number;
    ticks: Tick[];
  }
>();

// 주가 바뀌어도 같은 시간축은 같은 표시 문자열을 쓴다. 다른 locale이나 간격에는 새 축을 만든다.
function timeTicks(
  props: TimeGridInput["props"],
  locale: string,
  start: number,
  end: number,
  slotMinutes: number,
) {
  const old = axes.get(props);
  if (
    old &&
    old.locale === locale &&
    old.start === start &&
    old.end === end &&
    old.slotMinutes === slotMinutes
  )
    return old.ticks;
  const clock = new DateFormatter(locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
  const ticks: Tick[] = [];
  for (let minute = start; minute < end; minute += slotMinutes) {
    ticks.push({
      minute: minute - start,
      label: clock.format(new Date(minute * 60_000)),
    });
  }
  axes.set(props, { locale, start, end, slotMinutes, ticks });
  return ticks;
}

/** 좌표는 하루의 보이는 시작부터의 분이다. Canvas와 RAC의 같은 열에서 같은 분을 그린다. */
export function eventCalendarTimeGrid(input: TimeGridInput) {
  const { rows, window, props, locale } = input;
  const dateLabel = new DateFormatter(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const periodLabel = new DateFormatter(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  const from = Date.parse(window.from + "T00:00:00Z");
  const until = Date.parse(window.until + "T00:00:00Z");
  const title = periodLabel.formatRange(
    new Date(from),
    new Date(until - SCHEDULE_DAY_MS),
  );
  const dates: number[] = [];
  for (let wall = from; wall < until; wall += SCHEDULE_DAY_MS) {
    const iso = new Date(wall).toISOString().slice(0, 10);
    if (props.showWeekends !== false || !isWeekend(parseDate(iso), locale))
      dates.push(wall);
  }

  function hours(value: unknown, fallback: number, min: number, max: number) {
    return typeof value === "number" && Number.isFinite(value)
      ? Math.min(max, Math.max(min, Math.trunc(value)))
      : fallback;
  }
  const start = hours(props.dayStartHour, 0, 0, 23) * 60;
  const end = hours(props.dayEndHour, 24, start / 60 + 1, 24) * 60;
  const slotMinutes = eventCalendarSlotMinutes(props.slotDuration);
  const ticks = timeTicks(props, locale, start, end, slotMinutes);
  const wallNow = scheduleWallOf(input.now.getTime(), input.timeZone);
  const nowDay = scheduleWallDay(wallNow);
  const nowMinute = (wallNow - nowDay) / 60_000;
  const byKey = new Map(rows.map(({ row }) => [row.key, row]));
  const buckets = new Map<string, ScheduleGridEvent[]>();
  for (const { row, span } of rows) {
    const resource = input.resources ? String(row.resource ?? "") : "";
    const list = buckets.get(resource) ?? [];
    list.push(scheduleGridEventOf(row.key, span));
    buckets.set(resource, list);
  }
  if (!buckets.size) buckets.set("", []);
  const columns = [...buckets].flatMap(([resource, events]) => {
    const layout = layoutScheduleTimeGrid(events, {
      days: dates,
      dayStartMinutes: start,
      dayEndMinutes: end,
    });
    const banded = new Set(layout.banded);
    const bandedEvents = events.filter((event) => banded.has(event.key));
    // The layout's items by column, once — not every column filtering every item.
    const byColumn = <T extends { dayIndex: number; key: string }>(
      list: readonly T[],
    ) => {
      const out = dates.map(() => [] as (T & { row: CalendarEventRow })[]);
      for (const item of list)
        out[item.dayIndex]?.push({ ...item, row: byKey.get(item.key)! });
      return out;
    };
    const items = byColumn(layout.items);
    const hidden = byColumn(layout.hidden);
    return dates.map((wall, index) => {
      const day = new Date(wall);
      const label = dateLabel.format(day);
      return {
        wall,
        resource: input.resources ? resource : undefined,
        date: day.toISOString().slice(0, 10),
        label: input.resources
          ? resource ||
            catalogLocalized(EVENT_CALENDAR_WORDS, locale).unassigned
          : label,
        items: items[index]!,
        allDay: bandedEvents
          .filter((event) =>
            scheduleSpanOverlaps(event, {
              start: wall,
              end: wall + SCHEDULE_DAY_MS,
            }),
          )
          .map((event) => byKey.get(event.key)!),
        hidden: hidden[index]!,
        nowMinute:
          nowDay === wall && nowMinute >= start && nowMinute < end
            ? nowMinute - start
            : undefined,
      };
    });
  });
  return { title, columns, minutes: end - start, start, slotMinutes, ticks };
}

export type CalendarTimeGrid = ReturnType<typeof eventCalendarTimeGrid>;

/** 공용 머리·종일 행·시간 눈금 치수. 열의 가로 폭은 남은 영역을 균등 분할한다. */
export function eventCalendarTimeGridMetrics(
  grid: CalendarTimeGrid,
  font: number,
  line: number,
) {
  const bandLines = Math.max(
    0,
    ...grid.columns.map(
      (column) => column.allDay.length + (column.hidden.length ? 1 : 0),
    ),
  );
  const top = line * (1 + bandLines);
  const minute = line / Math.min(60, grid.slotMinutes);
  return { gutter: font * 5, top, minute, height: top + grid.minutes * minute };
}

/**
 * 한 열의 일정 Button이 쓸 React key. 남은 일정은 자기 자리를 지켜 요소와 focus가 그대로이고,
 * 새 일정은 빈 자리 중 가장 앞을 받아 주를 넘길 때 사라진 일정의 Button을 다시 쓴다.
 */
export function scheduleEventSlots(
  prev: ReadonlyMap<string, number> | undefined,
  keys: readonly string[],
): Map<string, number> {
  const taken = new Set<number>();
  for (const key of keys) {
    const slot = prev?.get(key);
    if (slot !== undefined) taken.add(slot);
  }
  const next = new Map<string, number>();
  let free = 0;
  for (const key of keys) {
    let slot = prev?.get(key);
    if (slot === undefined) {
      while (taken.has(free)) free++;
      slot = free++;
    }
    next.set(key, slot);
  }
  return next;
}
