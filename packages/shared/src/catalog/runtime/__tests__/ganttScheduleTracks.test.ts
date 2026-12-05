import { describe, expect, it } from "vitest";
import { ganttDropRange, workingDayMove } from "../ganttDropPolicy";
import { GANTT_VIEW_ONLY, tableTimelineScene } from "../tableTimelineScene";
import { ganttSlot } from "../tableTimelineEditing";
import {
  ganttResourceRows,
  orderGanttTree,
  tableTimelineTasks,
  tableTimelineView,
  type TimelineTask,
  type TimelineTableSource,
} from "../../resolution/tableTimelineSource";
/** A Gantt's axis as its record's readers see it: its tasks with its view. */
const axisSource = (...args: Parameters<typeof tableTimelineTasks>) => ({
  ...tableTimelineTasks(...args),
  ...tableTimelineView(args[0]),
});
const t = (
  key: string,
  start: string,
  end: string,
  extra: Partial<TimelineTask> = {},
) => ({ key, title: key, start, end, ...extra });
function scene(
  rows: TimelineTask[],
  overrides: Partial<TimelineTableSource> = {},
) {
  return tableTimelineScene(
    {
      catalogTimelineZone: "UTC",
      catalogTimelineSource: JSON.stringify({
        scale: "week",
        start: "2026-11-23",
        today: true,
        weekends: true,
        rows,
        ...overrides,
      }),
    },
    "en-US",
    0,
  )!;
}
const ms = Date.parse;
describe("ReUI Radix Gantt 일정 계약", () => {
  it("이전 일정 편집이나 반복 설정이 자식이 생긴 행을 다시 편집 가능한 막대로 만들 수 없다", () => {
    const parent = t("parent", "2026-11-23", "2026-11-25", {
      summary: true,
      recurrence: "FREQ=DAILY;COUNT=3",
    });
    const child = t("child", "2026-11-24", "2026-11-26", {
      parentKey: "parent",
    });
    const edits = {
      parent: {
        summary: false,
        events: [t("older-event", "2026-11-23", "2026-11-24")],
      },
      child: { progress: 75 },
    };
    for (const collapsed of [false, true]) {
      const source = {
        scale: "week",
        start: "2026-11-23",
        rows: collapsed ? [parent] : [parent, child],
        summaryRows: collapsed ? [child] : [],
      };
      const scene = tableTimelineScene(
        {
          catalogTimelineZone: "UTC",
          catalogTimelineSource: JSON.stringify(source),
        },
        "en-US",
        0,
        edits,
      )!;
      expect(scene.byTrack.get("parent")).toEqual(["parent"]);
      expect(scene.bars.get("parent")).toMatchObject({
        kind: "summary",
        task: { progress: 75, start: "2026-11-24T00:00:00.000Z" },
      });
      expect(scene.trackOf.get("parent")?.events).toBeUndefined();
    }
  });
  it("같은 자원의 겹치는 일정만 다른 레인을 쓰고, 저장 키와 계획 대비 차이를 보존한다", () => {
    const a = t("a", "2026-11-23", "2026-11-26", {
      storeKey: "inner-a",
      baselineStart: "2026-11-22",
      baselineEnd: "2026-11-25",
      color: "red",
    });
    const b = t("b", "2026-11-24", "2026-11-25"),
      c = t("c", "2026-11-26", "2026-11-27");
    const read = scene([
      { key: "room", title: "Studio", start: null, events: [a, b, c] },
    ]);
    expect(read.byTrack.get("room")).toEqual(["a", "b", "c"]);
    expect([..."abc"].map((k) => read.bars.get(k)?.lane)).toEqual([0, 1, 0]);
    expect(read.bars.get("a")?.task).toMatchObject({
      color: "red",
      storeKey: "inner-a",
    });
    expect(read.baselines.get("room")?.[0]).toMatchObject({ variance: "late" });
  });
  it("창과 무관한 날짜를 가진 단발 회차가 원래 회차를 대체하고 갱신한 시간에만 나타난다", () => {
    const events = [
      t("series", "2026-11-23T09:00Z", "2026-11-23T10:00Z", {
        recurrence: "FREQ=DAILY;COUNT=3",
      }),
      t("updated", "2026-11-24T12:00Z", "2026-11-24T13:00Z", {
        recurringEventId: "series",
        originalStart: "2026-11-24T09:00Z",
      }),
    ];
    const read = scene([{ key: "room", title: "room", start: null, events }]);
    expect(read.byTrack.get("room")).toHaveLength(3);
    expect(read.byTrack.get("room")).not.toContain(
      "series::2026-11-24T09:00:00.000Z",
    );
    expect(read.bars.get("updated")?.task.start).toBe("2026-11-24T12:00Z");
  });
  it("클램프는 이웃을 뛰어넘지 않고, 거절은 반개방 구간의 끝이 닿는 이동을 허용한다", () => {
    const rows = [
      {
        key: "room",
        title: "room",
        start: null,
        events: [
          t("a", "2026-11-23", "2026-11-24"),
          t("b", "2026-11-25", "2026-11-27"),
        ],
      },
    ];
    const range = (a: string, b: string) => ({ start: ms(a), end: ms(b) });
    expect(
      ganttDropRange(
        scene(rows, { overlapPolicy: "clamp" }),
        "room",
        "a",
        range("2026-11-28", "2026-11-29"),
        "move",
      ),
    ).toEqual(range("2026-11-24", "2026-11-25"));
    const reject = scene(rows, { overlapPolicy: "reject" });
    expect(
      ganttDropRange(
        reject,
        "room",
        "a",
        range("2026-11-25", "2026-11-26"),
        "move",
      ),
    ).toBeUndefined();
    expect(
      ganttDropRange(
        reject,
        "room",
        "a",
        range("2026-11-24", "2026-11-25"),
        "move",
      ),
    ).toEqual(range("2026-11-24", "2026-11-25"));
  });
  // (Codex 종료 리뷰 2026-12-05: a holiday period was spread into its days — one period of
  //  centuries stalled the scene and the move. Now it is compared, never spread.)
  it("휴일 기간은 날짜를 펼치지 않는다 — 수백 년 기간 하나로도 장면 · 이동이 바로 끝난다", () => {
    const began = performance.now();
    const read = scene([], {
      workingDayMoves: true,
      holidays: [
        "2026-11-24",
        { start: "2026-11-26", end: "2026-11-27" },
        { start: "1900-01-01", end: "2026-11-22" },
        { start: "2026-12-07", end: "2900-12-31" },
      ],
    });
    // Mon 23 · Wed 25 work (2 days); Tue 24 · Thu 26 · Fri 27 are holidays, Sat · Sun the
    // weekend: from Tue 24 the move starts Wed 25 and its 2nd day is Mon 30.
    expect(
      workingDayMove(
        read,
        { start: ms("2026-11-23"), end: ms("2026-11-26") },
        ms("2026-11-24"),
      ),
    ).toEqual({ start: ms("2026-11-25"), end: ms("2026-12-01") });
    // Shaded days in the week view: Sun 22 (period · weekend) · Tue 24 · Thu 26 · Fri 27 · Sat 28.
    expect(read.weekends.length).toBe(5);
    expect(performance.now() - began).toBeLessThan(200);
    // (Codex 종료 리뷰 2026-12-05: holidays to the last date left no working day — the move landed
    //  on 9999-01-03, inside the holiday. It is refused.)
    const closed = scene([], {
      workingDayMoves: true,
      holidays: [{ start: "2026-11-24", end: "9999-12-31" }],
    });
    expect(
      workingDayMove(
        closed,
        { start: ms("2026-11-23"), end: ms("2026-11-24") },
        ms("2026-11-24"),
      ),
    ).toBeUndefined();
    // (Codex 종료 리뷰: a one-day bar moved onto the last day ended before it began — its end,
    //  the day after 9999-12-31, has no date. Refused too.)
    expect(
      workingDayMove(
        scene([], { workingDayMoves: true, holidays: [] }),
        { start: ms("2026-11-23"), end: ms("2026-11-24") },
        ms("9999-12-31"),
      ),
    ).toBeUndefined();
  });
  // (2026-12-05 user 「헤더 두번째줄 칸 day, time 표시되는 셀 left, right 마지막 셀 width 가 다른 셀처럼
  //  고정」: a unit cell the view cuts keeps its whole width — its lines stay the shown part.)
  it("보기 끝에 걸린 둘째 줄 칸은 단위 폭 그대로, 선은 보이는 자리", () => {
    const read = scene([], { offset: 12 * 3_600_000 });
    const units = read.minor;
    expect(units.length).toBeGreaterThan(3);
    const whole = units[1]!.cell!.width;
    const first = units[0]!,
      last = units[units.length - 1]!;
    // (Cut at the start: the cell starts before the view, its line at the view's edge.)
    expect(first.cell!.x).toBeLessThan(0);
    expect(first.x).toBe(0);
    expect(first.cell!.width).toBeCloseTo(whole, 9);
    expect(first.width).toBeLessThan(whole);
    // (Cut at the end: the cell runs past the view.)
    expect(last.cell!.x + last.cell!.width).toBeGreaterThan(1);
    expect(last.cell!.width).toBeCloseTo(whole, 9);
    // (A whole cell: the same as its shown part.)
    expect(units[1]!.cell).toEqual({ x: units[1]!.x, width: units[1]!.width });
  });
  // (2026-12-05 user 「reui.io/components/gantt 처럼 today 를 하루 범위내 시간 계산해서 위치를
  //  표시」: a Week · Month view put the line at the day's start — the time of day is its place.)
  it("오늘 선은 모든 보기에서 하루 안의 지금 시각 자리다", () => {
    for (const scale of ["week", "month"] as const) {
      const at = (now: string) =>
        tableTimelineScene(
          {
            catalogTimelineZone: "UTC",
            catalogTimelineSource: JSON.stringify({
              scale,
              start: "2026-11-23",
              today: true,
              rows: [],
            }),
          },
          "en-US",
          ms(now),
        )!.today!;
      const midnight = at("2026-11-25T00:00:00Z");
      const nextDay = at("2026-11-26T00:00:00Z") - midnight;
      expect(at("2026-11-25T18:00:00Z") - midnight, scale).toBeCloseTo(
        nextDay * 0.75,
        6,
      );
    }
  });
  it("휴일·주말 이동은 영업일 수를 유지하고, 빈 행을 거꾸로 끌어도 시작과 끝이 정렬된다", () => {
    const read = scene([], { workingDayMoves: true, holidays: ["2026-11-27"] });
    expect(
      workingDayMove(
        read,
        { start: ms("2026-11-23"), end: ms("2026-11-25") },
        ms("2026-11-27"),
      ),
    ).toEqual({ start: ms("2026-11-30"), end: ms("2026-12-02") });
    expect(ganttSlot(read, 0.52, 0.21, "New")).toMatchObject({
      start: "2026-11-23",
      end: "2026-11-26",
    });
  });
  it("가상 행 창을 자르기 전에 리소스를 합치고 저장된 행 순서를 적용한다", () => {
    const rows = ["a", "b", "c"].map((key, i) => ({
      key,
      values: {},
      scheduleStoreKey: key,
      dateAxis: { resource: i === 1 ? "Ops" : "Studio" },
    }));
    const tracks = ganttResourceRows(rows);
    expect(tracks.map((r) => r.dateAxis?.title)).toEqual(["Studio", "Ops"]);
    expect(tracks[0]?.scheduleEvents?.map((e) => e.scheduleStoreKey)).toEqual([
      "a",
      "c",
    ]);
    expect(
      orderGanttTree(tracks, [{ key: tracks[1]!.key, before: tracks[0]!.key }]),
    ).toEqual([tracks[1], tracks[0]]);
  });
  it("선행 작업의 리소스가 다른 리소스여도 현재 리소스의 의존선을 연결한다 (축은 창이 아니라 보이는 모든 행을 읽는다)", () => {
    const ordered = ganttResourceRows(
      ["a", "b"].map((key, i) => ({
        key,
        values: {},
        dateAxis: {
          title: key,
          resource: i === 0 ? "Studio" : "Ops",
          start: "2026-11-23",
          end: "2026-11-24",
          predecessors: i === 1 ? ["a"] : [],
        },
      })),
    );
    const source = axisSource(
      { defaultScale: "week", defaultDate: "2026-11-23" },
      [],
      () => ({}),
      () => [],
      () => "",
      [],
      { ordered, shown: ordered },
    );
    expect(source.rows[0]?.events?.[0]?.key).toBe("a");
    expect(
      scene(source.rows, source)
        .lines.get(ordered[1]!.key)
        ?.some((line) => line.violated),
    ).toBe(true);
  });
  it("그리는 창만 배치한다 — 창 밖 의존선 상대는 앞 · 뒤에 두고, 보기만 읽는 쪽은 막대를 두지 않는다 (ADR-334 Phase 4)", () => {
    const rows: TimelineTask[] = ["a", "b", "c", "d", "e"].map((key, i) => ({
      key,
      title: key,
      start: `2026-11-2${3 + i}`,
      end: `2026-11-2${4 + i}`,
      predecessors: key === "c" ? ["a"] : key === "e" ? ["c", "b"] : [],
    }));
    const props = {
      catalogTimelineZone: "UTC",
      catalogTimelineSource: JSON.stringify({
        scale: "week",
        start: "2026-11-23",
        rows,
      }),
    };
    const drawn = ["c"];
    const windowed = tableTimelineScene(
      props,
      "en-US",
      0,
      undefined,
      undefined,
      drawn,
    )!;
    // (c's predecessor a before it, its successor e after it — not b · d.)
    expect([...windowed.trackOf.keys()]).toEqual(["a", "c", "e"]);
    // (e's link to b, a row not drawn, is dropped; its link to c stays.)
    expect(windowed.trackOf.get("e")?.predecessors).toEqual(["c"]);
    expect(windowed.lines.get("c")?.length).toBeGreaterThan(0);
    // (The same window is one layout.)
    expect(
      tableTimelineScene(props, "en-US", 0, undefined, undefined, drawn),
    ).toBe(windowed);
    const whole = tableTimelineScene(props, "en-US", 0)!;
    expect(whole.trackOf.size).toBe(5);
    const viewOnly = tableTimelineScene(
      props,
      "en-US",
      0,
      undefined,
      undefined,
      GANTT_VIEW_ONLY,
    )!;
    expect(viewOnly.bars.size).toBe(0);
    expect(viewOnly.view).toEqual(whole.view);
  });
  it("상단 고정 행이 그려져도 창 위의 선행 작업은 창 위에 둔다 (ADR-334 Phase 4)", () => {
    const rows: TimelineTask[] = ["a", "b", "c", "d", "e"].map((key, i) => ({
      key,
      title: key,
      start: `2026-11-2${3 + i}`,
      end: `2026-11-2${4 + i}`,
      predecessors: key === "d" ? ["b"] : [],
    }));
    const props = {
      catalogTimelineZone: "UTC",
      catalogTimelineSource: JSON.stringify({
        scale: "week",
        start: "2026-11-23",
        rows,
      }),
    };
    // (a pinned at the top, the window at d: b sits between them, as in the Table.)
    const scene = tableTimelineScene(props, "en-US", 0, undefined, undefined, [
      "a",
      "d",
    ])!;
    expect([...scene.trackOf.keys()]).toEqual(["a", "b", "d"]);
  });
  it("그리는 요약의 구간은 창 밖 자식까지 읽는다 (ADR-334 Phase 4)", () => {
    const rows: TimelineTask[] = [
      { key: "p", title: "p", start: undefined, summary: true },
      {
        key: "a",
        title: "a",
        parentKey: "p",
        start: "2026-11-23",
        end: "2026-11-24",
      },
      {
        key: "b",
        title: "b",
        parentKey: "p",
        start: "2026-11-25",
        end: "2026-11-28",
      },
    ];
    const props = {
      catalogTimelineZone: "UTC",
      catalogTimelineSource: JSON.stringify({
        scale: "week",
        start: "2026-11-23",
        rows,
      }),
    };
    const whole = tableTimelineScene(props, "en-US", 0)!.bars.get("p")!;
    const drawn = tableTimelineScene(props, "en-US", 0, undefined, undefined, [
      "p",
      "a",
    ])!;
    expect(drawn.bars.get("p")?.width).toBe(whole.width);
    expect(drawn.bars.has("b")).toBe(false);
  });
  it("다른 리소스로 옮긴 반복 회차가 화면 밖에 있어도 같은 회차를 중복 표시하지 않는다", () => {
    const ordered = ganttResourceRows([
      {
        key: "s",
        values: {},
        dateAxis: {
          resource: "A",
          start: "2026-11-23T09:00Z",
          end: "2026-11-23T10:00Z",
          recurrence: "FREQ=DAILY;COUNT=3",
        },
      },
      {
        key: "e",
        values: {},
        dateAxis: {
          resource: "B",
          start: "2026-11-24T12:00Z",
          end: "2026-11-24T13:00Z",
          recurringEventId: "s",
          originalStart: "2026-11-24T09:00Z",
        },
      },
    ]);
    const source = axisSource(
      { defaultScale: "week", defaultDate: "2026-11-23" },
      [],
      () => ({}),
      () => [],
      () => "",
      [],
      { ordered, shown: ordered.slice(0, 1) },
    );
    expect(
      scene(source.rows, source).byTrack.get(ordered[0]!.key),
    ).toHaveLength(2);
  });
  it("같은 부모의 자식 순서를 가상 창 밖까지 유지한다", () => {
    const rows = [
      {
        key: "root",
        values: {},
        children: ["a", "b"].map((key) => ({ key, values: {} })),
      },
    ];
    const moves = [{ key: "b", before: "a" }];
    const result = orderGanttTree(rows, moves);
    expect(result[0]?.children?.map((row) => row.key)).toEqual(["b", "a"]);
    expect(orderGanttTree(rows, [...moves])).toBe(result);
  });
  it("다른 부모 밑으로 옮긴 행과 그 자손의 계층을 보존하고 순환 이동은 취소한다", () => {
    const rows = [
      { key: "a", values: {}, children: [{ key: "x", values: {} }] },
      { key: "b", values: {}, children: [{ key: "y", values: {} }] },
    ];
    const moved = orderGanttTree(rows, [
      { key: "x", before: "y" },
      { key: "b", before: "x" },
    ]);
    expect(moved.map((row) => row.key)).toEqual(["a", "b"]);
    expect(moved[0]?.children).toBeUndefined();
    expect(moved[1]?.children?.map((row) => row.key)).toEqual(["x", "y"]);
  });
});
describe("Gantt 축 읽기 (ADR-334 — 작업과 view 는 따로)", () => {
  it("다른 Gantt 9 개를 그린 뒤에도 바뀌지 않은 record 는 다시 parse · 배치하지 않는다", () => {
    const records = Array.from({ length: 10 }, (_, i) => ({
      catalogTimelineZone: "UTC",
      catalogTimelineSource: JSON.stringify({
        rows: [t(`a${i}`, "2026-11-23", "2026-11-24")],
        scale: "week",
        start: "2026-11-23",
        timeZone: "UTC",
        weekends: true,
        today: true,
      }),
    }));
    const first = records.map((props) => tableTimelineScene(props, "en-US", 0));
    const again = records.map((props) => tableTimelineScene(props, "en-US", 0));
    again.forEach((scene, i) => expect(scene).toBe(first[i]));
  });
});
