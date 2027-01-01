import { DateFormatter, isWeekend, parseDate } from "@internationalized/date";
import {
  layoutScheduleDayBands,
  layoutScheduleTimeGrid,
  type ScheduleGridEvent,
} from "@composition/rendering/schedule/timeGrid";
import {
  SCHEDULE_DAY_MS,
  scheduleGridEventOf,
  scheduleWallDay,
  scheduleWallOf,
  type ScheduleSpan,
} from "../../collections/scheduleSpan";
import {
  EVENT_CALENDAR_WORDS,
  eventCalendarRangeTitle,
  eventCalendarSlotMinutes,
} from "./eventCalendar";
import { catalogLocalized } from "./localizedStrings";
import type { EventCalendarLayout } from "../rule/eventCalendarMetrics";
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

/** 시각 글자 하나 — 가로선과 같은 간격 (`ruleMinutes`) 이다. 첫 눈금의 `label` 은 비어 있다. */
type Tick = { minute: number; label: string };
/**
 * 시각 글자 · 가로선의 간격 (분): 정시마다 (ReUI), 칸이 한 시간보다 길면 칸마다. 칸 길이와 따로
 * 잡는다 — 60 의 약수가 아닌 칸 (45분) 에서도 글자가 빠지지 않는다.
 */
const ruleMinutesOf = (slotMinutes: number) => Math.max(60, slotMinutes);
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
  const hour = new DateFormatter(locale, { hour: "numeric", timeZone: "UTC" });
  const clock = new DateFormatter(locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
  const ticks: Tick[] = [];
  for (let minute = start; minute < end; minute += ruleMinutesOf(slotMinutes)) {
    const at = new Date(minute * 60_000);
    ticks.push({
      minute: minute - start,
      // 첫 눈금의 글자는 종일 행과 겹쳐 내지 않는다.
      label: minute === start ? "" : (minute % 60 ? clock : hour).format(at),
    });
  }
  axes.set(props, { locale, start, end, slotMinutes, ticks });
  return ticks;
}

/** 좌표는 하루의 보이는 시작부터의 분이다. Canvas와 RAC의 같은 열에서 같은 분을 그린다. */
export function eventCalendarTimeGrid(input: TimeGridInput) {
  const { rows, window, props, locale } = input;
  // 열 제목 = 요일 + 날짜 (ReUI 「Mon 6」) — 달은 기간 제목이 갖는다.
  const weekday = new DateFormatter(locale, {
    weekday: "short",
    timeZone: "UTC",
  });
  const dayOfMonth = new DateFormatter(locale, {
    day: "numeric",
    timeZone: "UTC",
  });
  const clock = new DateFormatter(locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
  const from = Date.parse(window.from + "T00:00:00Z");
  const until = Date.parse(window.until + "T00:00:00Z");
  const title = eventCalendarRangeTitle(window, locale);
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
  const spans = new Map(rows.map(({ row, span }) => [row.key, span]));
  /** 시간 일정 chip 의 둘째 줄 — 「9:00 – 10:00 AM」. */
  const timeOf = (key: string) => {
    const span = spans.get(key)!;
    return clock.formatRange(new Date(span.wallStart), new Date(span.wallEnd));
  };
  const buckets = new Map<string, ScheduleGridEvent[]>();
  for (const { row, span } of rows) {
    const resource = input.resources ? String(row.resource ?? "") : "";
    const list = buckets.get(resource) ?? [];
    list.push(scheduleGridEventOf(row.key, span));
    buckets.set(resource, list);
  }
  if (!buckets.size) buckets.set("", []);
  const names = new Map<string, string>();
  if (input.resources)
    for (const { row } of rows)
      if (row.resourceLabel)
        names.set(String(row.resource ?? ""), row.resourceLabel);
  const columns = [...buckets].flatMap(([resource, events]) => {
    const layout = layoutScheduleTimeGrid(events, {
      days: dates,
      dayStartMinutes: start,
      dayEndMinutes: end,
    });
    const banded = new Set(layout.banded);
    // 종일 · 여러 날 일정은 열을 가로질러 한 띠다 (월 격자와 같은 줄 배정).
    const bands = layoutScheduleDayBands(
      events.filter((event) => banded.has(event.key)),
      { days: dates, rowLength: Math.max(1, dates.length) },
    );
    // The layout's items by column, once — not every column filtering every item.
    const byColumn = <T extends { dayIndex: number; key: string }>(
      list: readonly T[],
    ) => {
      const out = dates.map(
        () => [] as (T & { row: CalendarEventRow; time: string })[],
      );
      for (const item of list)
        out[item.dayIndex]?.push({
          ...item,
          row: byKey.get(item.key)!,
          time: timeOf(item.key),
        });
      return out;
    };
    const items = byColumn(layout.items);
    const hidden = byColumn(layout.hidden);
    return dates.map((wall, index) => {
      const day = new Date(wall);
      const date = day.toISOString().slice(0, 10);
      const label = weekday.format(day) + " " + dayOfMonth.format(day);
      return {
        wall,
        resource: input.resources ? resource : undefined,
        date,
        today: nowDay === wall,
        weekend: isWeekend(parseDate(date), locale),
        lines: bands.lines[0] ?? 0,
        label: input.resources
          ? names.get(resource) ||
            resource ||
            catalogLocalized(EVENT_CALENDAR_WORDS, locale).unassigned
          : label,
        items: items[index]!,
        // 이 열에서 시작하는 띠 — 버튼 하나가 `span` 열을 덮는다.
        allDay: bands.bands
          .filter((band) => band.startIndex === index)
          .map((band) => ({ ...band, row: byKey.get(band.key)! })),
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

/**
 * 공용 머리·종일 행·시간 눈금 치수. 열의 가로 폭은 남은 영역을 균등 분할한다.
 * 위에서부터: 열 제목 행 (`head`) → 종일 행 (늘 한 줄 이상 — ReUI 「All day」) → 시간 격자 (`top` 부터).
 * 한 칸 (`slotMinutes`) 이 chip 한 줄 높이다.
 */
export function eventCalendarTimeGridMetrics(
  grid: CalendarTimeGrid,
  layout: EventCalendarLayout,
) {
  const bandLines = Math.max(0, ...grid.columns.map((column) => column.lines));
  const hidden = grid.columns.some((column) => column.hidden.length);
  const lanes = Math.max(1, bandLines + (hidden ? 1 : 0));
  const head = layout.head;
  const top = head + layout.top + lanes * layout.lane + 4;
  const minute = layout.lane / Math.min(60, grid.slotMinutes);
  return {
    gutter: layout.gutter,
    head,
    /** 종일 띠의 첫 줄 · 넘친 일정 글자 줄의 위치. */
    bandTop: head + layout.top,
    hiddenTop: head + layout.top + bandLines * layout.lane,
    top,
    minute,
    /** 가로선의 간격 (분) — 시각 글자 (`ticks`) 와 같다. */
    ruleMinutes: ruleMinutesOf(grid.slotMinutes),
    height: top + grid.minutes * minute,
  };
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
