/**
 * ADR-323 Phase 3 — the EventCalendar's month · agenda model against written days (a 2026 wall
 * calendar: 11-01 is a Sunday, 11-30 a Monday), not the module's own output.
 */
import { describe, expect, it } from "vitest";

import { readScheduleSpan } from "../../../collections/scheduleSpan";
import {
  EVENT_CALENDAR_CHIP,
  EVENT_CALENDAR_OFF_DAY_OPACITY,
} from "../../rule/eventCalendarMetrics";
import { GANTT_BAR_OPACITY } from "../../rule/ganttBarColors";
import { GANTT_METRICS, GANTT_OFF_DAY } from "../../rule/tableTimeline";
import {
  catalogEventCalendarDayEvents,
  catalogEventCalendarStep,
  catalogEventCalendarViewOf,
  catalogEventCalendarWindow,
  eventCalendarPeriod,
  type CatalogEventCalendarInput,
} from "../eventCalendar";
import {
  eventCalendarTimeGrid,
  scheduleEventSlots,
} from "../eventCalendarTimeGrid";

const NOW = new Date("2026-11-28T03:00:00Z");
const reference = (input: CatalogEventCalendarInput, now?: Date) =>
  eventCalendarPeriod(input, "month", undefined, now).reference;
const monthOf = (
  input: CatalogEventCalendarInput,
  locale?: string,
  now?: Date,
) => eventCalendarPeriod(input, "month", locale, now).month!;
const seoul = (
  extra: Partial<CatalogEventCalendarInput> = {},
): CatalogEventCalendarInput => ({
  timeZone: "Asia/Seoul",
  locale: "en-US",
  ...extra,
});

describe("reference date · step", () => {
  it("no defaultDate = today in the component's zone (Seoul 11-28, −12:00 11-27)", () => {
    expect(reference(seoul(), NOW)).toBe("2026-11-28");
    expect(reference({ timeZone: "Etc/GMT+12" }, NOW)).toBe("2026-11-27");
    expect(reference(seoul({ referenceDate: "2027-02-14" }), NOW)).toBe(
      "2027-02-14",
    );
  });
  it("previous · next = the first of the month before · after, today = today", () => {
    const input = seoul({ referenceDate: "2026-01-31" });
    expect(catalogEventCalendarStep(input, 1, NOW)).toBe("2026-02-01");
    expect(catalogEventCalendarStep(input, -1, NOW)).toBe("2025-12-01");
    expect(catalogEventCalendarStep(input, 0, NOW)).toBe("2026-11-28");
  });
  it("지원하는 보기 키를 보존하고 알 수 없는 키는 월로 연다", () => {
    expect(catalogEventCalendarViewOf("agenda")).toBe("agenda");
    expect(catalogEventCalendarViewOf("week")).toBe("week");
    expect(catalogEventCalendarViewOf("unknown")).toBe("month");
    expect(catalogEventCalendarViewOf(undefined)).toBe("month");
  });
});

describe("시간 격자의 조회 기간", () => {
  it("주의 첫날 설정과 연도 경계를 따른다", () => {
    const input = seoul({ referenceDate: "2027-01-01", firstDayOfWeek: "mon" });
    expect(catalogEventCalendarWindow(input, "week")).toEqual({
      from: "2026-12-28",
      until: "2027-01-04",
    });
    expect(
      catalogEventCalendarWindow({ ...input, firstDayOfWeek: "sun" }, "week"),
    ).toEqual({ from: "2026-12-27", until: "2027-01-03" });
  });
  it("일·자원 열은 서머타임이 끝나는 날에도 현지 자정에서 다음 자정까지를 사용한다", () => {
    const input = { timeZone: "America/New_York" };
    const now = new Date("2026-11-02T04:30:00Z");
    for (const view of ["day", "resource"] as const)
      expect(catalogEventCalendarWindow(input, view, now)).toEqual({
        from: "2026-11-01",
        until: "2026-11-02",
      });
  });
  it.each([
    [undefined, "2028-03-02"],
    [2, "2028-03-01"],
    [0, "2028-02-29"],
    [90, "2028-03-30"],
  ] as const)(
    "여러 날 보기의 길이 %s와 윤일을 반영한다",
    (daysInView, until) => {
      const input = seoul({
        referenceDate: "2028-02-28",
        daysInView,
        locale: "fa-IR",
      });
      expect(catalogEventCalendarWindow(input, "days")).toEqual({
        from: "2028-02-28",
        until,
      });
    },
  );
});

describe("eventCalendarPeriod — month", () => {
  it("en-US (weeks from Sunday): 5 weeks 11-01 ~ 12-05, outside days and today marked", () => {
    const month = monthOf(seoul(), undefined, NOW);
    expect(month.title).toBe("November 2026");
    expect(month.weekdays).toEqual([
      "Sun",
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
    ]);
    expect(month.weeks).toHaveLength(5);
    expect(month.weeks[0]![0]!.date).toBe("2026-11-01");
    expect(month.weeks[4]!.map((day) => day.day)).toEqual([
      "29",
      "30",
      "1",
      "2",
      "3",
      "4",
      "5",
    ]);
    expect(month.weeks[4]!.map((day) => day.outside)).toEqual([
      false,
      false,
      true,
      true,
      true,
      true,
      true,
    ]);
    expect(month.weeks.flat().filter((day) => day.today)).toEqual([
      expect.objectContaining({ date: "2026-11-28" }),
    ]);
    expect(month.weeks[0]![0]!.wall).toBe(Date.UTC(2026, 10, 1));
    expect(month.window).toEqual({ from: "2026-11-01", until: "2026-12-06" });
  });
  it("weeks from Monday: 6 weeks 10-26 ~ 12-06", () => {
    const month = monthOf(seoul({ firstDayOfWeek: "mon" }), undefined, NOW);
    expect(month.weekdays[0]).toBe("Mon");
    expect(month.weeks).toHaveLength(6);
    expect(month.weeks[0]![0]).toMatchObject({
      date: "2026-10-26",
      outside: true,
    });
    expect(month.window).toEqual({ from: "2026-10-26", until: "2026-12-07" });
  });
  it("ko-KR: the title and the weekday names are the locale's", () => {
    const month = monthOf(seoul({ locale: "ko-KR" }), undefined, NOW);
    expect(month.title).toBe("2026년 11월");
    expect(month.weekdays).toEqual(["일", "월", "화", "수", "목", "금", "토"]);
  });
  it("a calendar system: the same days, that calendar's year in the title", () => {
    const input = seoul({ calendarSystem: "buddhist" });
    expect(monthOf(input, undefined, NOW).title).toContain("2569");
    expect(monthOf(input, undefined, NOW).window).toEqual({
      from: "2026-11-01",
      until: "2026-12-06",
    });
  });
  it("fa-IR의 기본 달력인 페르시아력으로 월과 조회 경계를 맞춘다", () => {
    const input = seoul({ locale: "fa-IR", referenceDate: "2026-11-23" });
    expect(catalogEventCalendarWindow(input, "agenda", NOW)).toEqual({
      from: "2026-11-22",
      until: "2026-12-22",
    });
  });
  it("the agenda shows the reference month", () => {
    expect(catalogEventCalendarWindow(seoul(), "agenda", NOW)).toEqual({
      from: "2026-11-01",
      until: "2026-12-01",
    });
  });
});

describe("catalogEventCalendarDayEvents", () => {
  const span = (start: string, end?: string) => {
    const read = readScheduleSpan(
      { start, end },
      { timeZone: "Asia/Seoul", defaultDurationMinutes: 30 },
    );
    if (!read.ok) throw new Error(read.reason);
    return read.span;
  };
  const events = [
    { row: "late", span: span("2026-11-23T15:00:00+09:00") },
    { row: "early", span: span("2026-11-23T09:00:00+09:00") },
    { row: "trip", span: span("2026-11-22", "2026-11-25") },
    {
      row: "overnight",
      span: span("2026-11-24T23:00:00+09:00", "2026-11-25T01:00:00+09:00"),
    },
    { row: "day", span: span("2026-11-23") },
    // (On 11-25 the overnight event began the day before — the all-day one still comes first.)
    { row: "holiday", span: span("2026-11-25") },
  ];
  it("days with events, each covering event: all-day first (longer first), then by start", () => {
    const days = catalogEventCalendarDayEvents(events, {
      from: "2026-11-23",
      until: "2026-11-27",
    });
    expect(
      days.map(({ date, events }) => [date, events.map(({ row }) => row)]),
    ).toEqual([
      ["2026-11-23", ["trip", "day", "early", "late"]],
      ["2026-11-24", ["trip", "overnight"]],
      ["2026-11-25", ["holiday", "overnight"]],
    ]);
  });
});

describe("일정 Button 자리 (React key)", () => {
  const slots = (prev: [string, number][] | undefined, keys: string[]) => [
    ...scheduleEventSlots(prev && new Map(prev), keys),
  ];
  it("처음에는 순서대로 0부터 준다", () => {
    expect(slots(undefined, ["a", "b", "c"])).toEqual([
      ["a", 0],
      ["b", 1],
      ["c", 2],
    ]);
  });
  it("일정이 전부 바뀌면 앞 자리부터 순서대로 다시 쓴다 (주 넘기기 — 요소 이동 없음)", () => {
    const prev: [string, number][] = [
      ["a", 0],
      ["b", 1],
      ["c", 2],
    ];
    expect(slots(prev, ["x", "y"])).toEqual([
      ["x", 0],
      ["y", 1],
    ]);
    expect(slots(prev, ["w", "x", "y", "z"])).toEqual([
      ["w", 0],
      ["x", 1],
      ["y", 2],
      ["z", 3],
    ]);
  });
  it("남은 일정은 순서가 바뀌어도 자기 자리를 지키고, 새 일정은 빈 자리 중 가장 앞을 받는다", () => {
    const prev: [string, number][] = [
      ["a", 0],
      ["b", 1],
      ["c", 2],
    ];
    expect(slots(prev, ["c", "x", "a", "y"])).toEqual([
      ["c", 2],
      ["x", 1],
      ["a", 0],
      ["y", 3],
    ]);
  });
});

describe("시간 격자의 시각 눈금", () => {
  const labels = (slotDuration: number, dayStartHour = 9, dayEndHour = 17) =>
    eventCalendarTimeGrid({
      rows: [],
      window: { from: "2026-11-23", until: "2026-11-24" },
      locale: "en-US",
      timeZone: "UTC",
      resources: false,
      props: { slotDuration, dayStartHour, dayEndHour },
      now: new Date("2026-11-23T00:00:00Z"),
    }).ticks.map((tick) => [tick.minute, tick.label]);

  // 눈금 글자는 칸 길이와 따로 정시마다 선다 — 60 의 약수가 아닌 칸 (45분) 에서도 빠지지 않는다.
  it.each([15, 30, 45, 60])("칸 %i분: 정시마다 글자", (slot) => {
    expect(labels(slot)).toEqual([
      [0, ""], // 첫 눈금은 종일 행과 겹쳐 글자를 내지 않는다
      [60, "10 AM"],
      [120, "11 AM"],
      [180, "12 PM"],
      [240, "1 PM"],
      [300, "2 PM"],
      [360, "3 PM"],
      [420, "4 PM"],
    ]);
  });

  it("한 시간보다 긴 칸은 칸마다 — 정시가 아니면 분까지", () => {
    expect(labels(90, 9, 15)).toEqual([
      [0, ""],
      [90, "10:30 AM"],
      [180, "12 PM"],
      [270, "1:30 PM"],
    ]);
  });
});

// 일정 chip 의 칠 · 주말 바탕은 Gantt 작업 막대 · 주말 본문과 같은 값이다 (rule 은 색 표를 import 하지
// 못해 칠 값만 적어 둔다 — 여기서 대조).
describe("일정 chip = Gantt 작업 막대의 칠", () => {
  it("칠 · 모서리 단계 · 주말 바탕", () => {
    expect(EVENT_CALENDAR_CHIP.tint).toBe(GANTT_BAR_OPACITY.base);
    expect(EVENT_CALENDAR_CHIP.radius).toBe(GANTT_METRICS.taskRadius);
    expect(EVENT_CALENDAR_OFF_DAY_OPACITY).toBe(GANTT_OFF_DAY.bodyOpacity);
  });
});
