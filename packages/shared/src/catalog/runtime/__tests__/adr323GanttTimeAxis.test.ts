import { describe, expect, it } from "vitest";
import { GANTT_HOUR_TICK_WIDTH, ganttTickText } from "../../rule/tableTimeline";
import {
  ganttDayTrackWidth,
  ganttTimeAxis,
  ganttTimelineTrackShifts,
} from "../tableTimelineDates";
import { tableTimelineScene } from "../tableTimelineScene";
import { dragGanttDraft, ganttDraft } from "../tableTimelineEditing";
import type { DateAxisScale } from "@composition/rendering/schedule/dateAxis";

const DAY = 86_400_000;
const axisAt = (
  scale: DateAxisScale,
  date: string,
  zone = "UTC",
  locale = "en-US",
) => ganttTimeAxis(scale, Date.parse(date), 1, 0, zone, locale);

describe("ReUI의 달력 기간과 눈금", () => {
  it.each([
    ["day", "2028-02-29", "2028-03-01", 24],
    ["week", "2028-02-27", "2028-03-05", 7],
    ["month", "2028-02-01", "2028-03-01", 29],
    ["quarter", "2027-12-26", "2028-04-02", 14],
    ["year", "2028-01-01", "2029-01-01", 12],
  ] as const)("%s의 양 끝과 작은 눈금", (scale, first, last, count) => {
    const { axis, minor } = axisAt(scale, "2028-02-29");
    expect([axis.start, axis.end]).toEqual([
      Date.parse(first),
      Date.parse(last),
    ]);
    expect(minor).toHaveLength(count);
    expect(minor.reduce((total, t) => total + t.width, 0)).toBeCloseTo(1);
  });
  it.each([
    ["UTC", "2026-10-04", "11:00"],
    ["Australia/Lord_Howe", "2026-10-04", "11:30"],
  ])(
    "최대 축소와 가로 이동에서도 %s의 시간 눈금은 HH:mm을 보존한다",
    (zone, date, label) => {
      const anchor = Date.parse(date);
      for (const offset of [0, 57 * 60_000]) {
        const track = ganttDayTrackWidth(
          anchor,
          offset,
          zone,
          GANTT_HOUR_TICK_WIDTH,
        );
        const { minor } = ganttTimeAxis(
          "day",
          anchor,
          0.5,
          offset,
          zone,
          "ko-KR",
        );
        const shown = minor.map((tick) =>
          ganttTickText(tick, tick.width * track),
        );
        expect(shown).toContain(label);
        for (const [i, tick] of minor.entries()) {
          expect(tick.label).toMatch(/^\d{2}:\d{2}$/);
          if (!shown[i]) expect(tick.clippedHour).toBe(true);
          else {
            expect(shown[i]).toBe(tick.label);
            expect(tick.width * track).toBeGreaterThanOrEqual(
              GANTT_HOUR_TICK_WIDTH - 0.01,
            );
          }
        }
      }
    },
  );
  it("하루 축을 30분 시계 변경일로 옮길 때만 시간축 열의 최소 너비가 바뀐다", () => {
    const view = {
      scale: "day",
      start: "2026-10-01",
      end: "2026-10-02",
      zoom: 0.5,
    } as const;
    const pan = (offset: number, zone: string) =>
      ganttTimelineTrackShifts(
        { ...view, offset: 0 },
        { ...view, offset },
        zone,
      );
    expect(pan(3_600_000, "Australia/Lord_Howe")).toBe(false);
    expect(pan(3 * DAY, "Australia/Lord_Howe")).toBe(true);
    expect(pan(3 * DAY, "UTC")).toBe(false);
    expect(
      ganttTimelineTrackShifts(
        { ...view, scale: "week", offset: 0 },
        { ...view, scale: "week", offset: 3 * DAY },
        "Australia/Lord_Howe",
      ),
    ).toBe(false);
  });
  it("실행 중 이동한 view 로 그리고, 기록의 view 는 이동하는 동안 같은 scene 으로 남는다", () => {
    const props = {
      catalogTimelineZone: "UTC",
      catalogTimelineSource: JSON.stringify({
        scale: "week",
        start: "2026-11-22",
        rows: [],
      }),
    };
    const now = Date.parse("2026-11-24T12:00:00Z");
    const recorded = tableTimelineScene(props, "en-US", now);
    for (let step = 1; step <= 6; step++) {
      const moved = tableTimelineScene(props, "en-US", now, undefined, {
        offset: step * DAY,
        zoom: 1,
      });
      expect(moved!.view.offset).toBe(step * DAY);
      expect(tableTimelineScene(props, "en-US", now)).toBe(recorded);
    }
  });
  it("주 시작, 월 길이, 분기 머리글을 달력에서 구한다", () => {
    expect(axisAt("week", "2028-02-29", "UTC", "de-DE").axis.start).toBe(
      Date.parse("2028-02-28"),
    );
    const year = axisAt("year", "2028-02-29");
    expect(year.major.map((t) => t.label)).toEqual([
      "Q1 2028",
      "Q2 2028",
      "Q3 2028",
      "Q4 2028",
    ]);
    expect(year.minor[0]!.width / year.minor[1]!.width).toBeCloseTo(31 / 29);
    expect(axisAt("quarter", "2028-02-29").major.map((t) => t.label)).toEqual([
      "December",
      "January",
      "February",
      "March",
    ]);
  });
  it("뉴욕 DST 전환일은 실제 23·25시간이며 빠지거나 반복된 시각을 눈금에 반영한다", () => {
    const spring = axisAt("day", "2026-03-08", "America/New_York");
    const fall = axisAt("day", "2026-11-01", "America/New_York");
    expect(spring.minor.map((t) => t.compact)).not.toContain("02:00");
    expect(fall.minor.filter((t) => t.compact === "01:00")).toHaveLength(2);
    expect([spring.minor.length, fall.minor.length]).toEqual([23, 25]);
    const skipped = axisAt("day", "2011-12-30", "Pacific/Apia");
    expect(skipped.axis.start).toBe(Date.parse("2011-12-30T10:00Z"));
    expect(skipped.minor).toHaveLength(24);
  });
});

function drag(
  scale: DateAxisScale,
  anchor: string,
  start: string,
  end: string | undefined,
  delta: number,
  zone = "UTC",
  mode: "move" | "start" | "end" = "move",
) {
  const task = { key: "t", title: "Task", start, end };
  const scene = tableTimelineScene(
    {
      catalogTimelineZone: zone,
      catalogTimelineSource: JSON.stringify({
        scale,
        start: anchor,
        rows: [task],
      }),
    },
    "en-US",
  )!;
  return dragGanttDraft(
    scene,
    scene.bars.get("t")!,
    ganttDraft(task, zone)!,
    mode,
    delta,
    scene.axis.end - scene.axis.start,
  );
}
describe("ReUI의 이동·리사이즈 스냅", () => {
  it.each(["week", "month", "quarter", "year"] as const)(
    "%s 보기에서 월말의 이틀과 마일스톤을 보존한다",
    (scale) => {
      expect(
        drag(scale, "2027-01-29", "2027-01-29", "2027-01-31", 30 * DAY),
      ).toMatchObject({ start: "2027-02-28", end: "2027-03-02" });
      expect(
        drag(scale, "2027-01-29", "2027-01-29", "2027-01-29", DAY),
      ).toMatchObject({ start: "2027-01-30", end: "2027-01-30" });
      expect(drag(scale, "2027-01-29", "2027-01-29", undefined, DAY).end).toBe(
        "",
      );
    },
  );
  it("날짜 전용 작업과 마일스톤도 일 보기에서는 15분씩 이동한다", () => {
    expect(
      drag("day", "2027-01-29", "2027-01-29", "2027-01-31", 15 * 60_000),
    ).toMatchObject({
      start: "2027-01-29T00:15:00",
      end: "2027-01-31T00:15:00",
    });
    expect(
      drag("day", "2027-01-29", "2027-01-29", undefined, 15 * 60_000),
    ).toMatchObject({ start: "2027-01-29T00:15:00", end: "" });
    expect(
      drag("day", "2027-01-29", "2027-01-29", "2027-01-31", DAY),
    ).toMatchObject({ start: "2027-01-30", end: "2027-02-01" });
  });
  it("일 보기를 15분에 맞추며 시각 작업의 실제 길이를 유지한다", () => {
    expect(
      drag(
        "day",
        "2027-01-29",
        "2027-01-29T09:07Z",
        "2027-01-29T10:32Z",
        11 * 60_000,
      ),
    ).toMatchObject({
      start: "2027-01-29T09:15:00",
      end: "2027-01-29T10:40:00",
    });
    expect(
      drag(
        "day",
        "2027-01-29",
        "2027-01-29T09:00Z",
        "2027-01-29T10:30Z",
        -2 * 3_600_000,
        "UTC",
        "end",
      ).end,
    ).toBe("2027-01-29T09:15:00");
  });
  it("날짜 스냅의 양 끝은 자정, DST를 넘긴 종일 작업은 이틀, 시각 작업은 원래 경과시간이다", () => {
    const zone = "America/New_York";
    expect(
      drag("month", "2026-03-01", "2026-03-06", "2026-03-08", DAY, zone),
    ).toMatchObject({ start: "2026-03-07", end: "2026-03-09" });
    expect(
      drag(
        "month",
        "2026-03-01",
        "2026-03-06T08:00",
        "2026-03-07T10:00",
        2 * DAY,
        zone,
      ),
    ).toMatchObject({
      start: "2026-03-08T00:00:00",
      end: "2026-03-09T03:00:00",
    });
    expect(
      drag(
        "month",
        "2026-03-01",
        "2026-03-06",
        "2026-03-09",
        8 * DAY,
        zone,
        "start",
      ).start,
    ).toBe("2026-03-08");
  });
  it("되풀이되는 01시로 이동해도 두 번째 오프셋과 밀리초를 보존한다", () => {
    const draft = drag(
      "day",
      "2026-11-01",
      "2026-11-01T01:15-04:00",
      "2026-11-01T01:30:00.500-04:00",
      3_600_000,
      "America/New_York",
    );
    expect(draft.instants).toEqual({
      start: Date.parse("2026-11-01T01:15-05:00"),
      end: Date.parse("2026-11-01T01:30:00.500-05:00"),
    });
  });
});
