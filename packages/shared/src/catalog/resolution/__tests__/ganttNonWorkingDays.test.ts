import { describe, expect, it } from "vitest";
import { calendarBinding } from "../../bindings/Calendar.binding";
import { ganttBinding } from "../../bindings/Gantt.binding";
import { tableTimelineTasks } from "../tableTimelineSource";

// 2026-12-05 user 「value section은 calendar 의 value section과 중복 내용들이 많은데 공통화」 →
// 「진행」: a Gantt's non-working days are one Calendar-shaped value (`{weekdays, dates}` — the
// Calendar's 「Unavailable dates」 field), not two text fields.
const read = (nonWorkingDays: unknown) =>
  tableTimelineTasks(
    { nonWorkingDays },
    [],
    () => ({}),
    () => [],
    () => "",
    [],
  );

describe("Gantt 「Unavailable dates」", () => {
  it("the field's label is the Calendar's — 「label 통일」 (사용자 2026-12-06)", () => {
    const gantt = ganttBinding.props.accepts.nonWorkingDays as { label?: string };
    const calendar = calendarBinding.props.accepts.isDateUnavailable as {
      label?: string;
    };
    expect(gantt.label).toBe(calendar.label);
  });

  it("요일과 날짜 · 기간을 일정 계산의 쉬는 요일 · 휴일로 읽는다", () => {
    const source = read({
      weekdays: [0, 6],
      dates: ["2026-12-25", { start: "2026-12-30", end: "2027-01-01" }],
    });
    expect(source.nonWorkingDays).toEqual([0, 6]);
    // (A period stays a period — compared, never spread into its days.)
    expect(source.holidays).toEqual([
      "2026-12-25",
      { start: "2026-12-30", end: "2027-01-01" },
    ]);
  });

  it("날짜만 있으면 쉬는 요일은 기본 (주말) 그대로, 모양이 맞지 않는 값은 없는 것", () => {
    const dates = read({ dates: ["2026-12-25"] });
    expect(dates.nonWorkingDays).toBeUndefined();
    expect(dates.holidays).toEqual(["2026-12-25"]);
    const text = read("0,6");
    expect(text.nonWorkingDays).toBeUndefined();
    expect(text.holidays).toEqual([]);
  });
});
