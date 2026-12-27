/** ADR-352 Phase 3 — 구간은 화면 글자가 아니라 값이다 (시각 = epoch · 범주 = 타입을 포함한 key). */
import { describe, expect, it } from "vitest";
import { CHART_DEFAULT_METRICS, CHART_DEFAULT_PROPS } from "../metrics";
import {
  chartRangeAxis,
  chartRangeRows,
  chartRangeSlots,
  chartRowsRange,
  chartSlotRange,
} from "../range";
import { chartLastRange, chartPanRange, chartZoomRange } from "../rangeMoves";
import { chartRangeToolBoxes } from "../rangeTools";
import type { ChartProps, ChartRow } from "../types";

const props = (patch: Partial<ChartProps>) =>
  ({
    ...CHART_DEFAULT_PROPS,
    chartType: "line",
    dimension: "at",
    ...patch,
  }) as ChartProps;
const days = (n: number, from = Date.UTC(2026, 2, 20)): ChartRow[] =>
  Array.from({ length: n }, (_, i) => ({
    at: new Date(from + i * 86_400_000).toISOString().slice(0, 10),
    value: i,
  }));
const time = props({ dimensionScale: "time" });

const rowsIn = (
  axis: ReturnType<typeof chartRangeAxis>,
  rows: readonly ChartRow[],
  range: Parameters<typeof chartRangeRows>[1],
) => chartRangeRows(axis, range).map((r) => rows[r]);

describe("chartRangeAxis", () => {
  it("범주는 타입을 포함한다 — 글자 1 과 숫자 1 은 다르다", () => {
    const axis = chartRangeAxis(
      [{ at: "1" }, { at: 1 }, { at: "1" }],
      props({}),
    );
    expect(axis.scale).toBe("category");
    expect(axis.slots).toEqual(["s:1", "n:1"]);
  });
  it("뒤섞인 숫자 · 날짜도 값으로 구간을 받지만, 고른 칸은 그 범주들이다", () => {
    const rows = [...days(6)].reverse();
    const axis = chartRangeAxis(rows, props({ chartType: "bar" }));
    const from = Date.UTC(2026, 2, 21);
    expect(
      rowsIn(axis, rows, { scale: "time", from, to: from + 86_400_000 }),
    ).toEqual([rows[3], rows[4]]);
    expect(chartRowsRange(axis, [0, 5])).toEqual({
      scale: "category",
      keys: ["s:2026-03-25", "s:2026-03-20"],
    });
    expect(chartRangeAxis([{ at: 1 }, { at: 4 }], props({})).ordered).toBe(
      true,
    );
  });
  it("정렬한 막대에서 고른 두 해 사이의 해는 넣지 않는다", () => {
    const rows = [2020, 2021, 2022, 2023].map((at) => ({ at }));
    const axis = chartRangeAxis(
      rows,
      props({ chartType: "bar", sort: "descending" }),
    );
    expect(rowsIn(axis, rows, chartRowsRange(axis, [0, 3])!)).toEqual([
      rows[0],
      rows[3],
    ]);
  });
  it("범주로 그린 날짜 (막대) 도 순서대로면 시각이다 — 선의 시간 축과 같은 구간을 쓴다", () => {
    expect(chartRangeAxis(days(3), props({ chartType: "bar" })).scale).toBe(
      "time",
    );
  });
  it("시간 축은 DST 가 바뀌는 주에도 하루 = 한 칸 (UTC)", () => {
    const axis = chartRangeAxis(days(20), time);
    const gaps = axis.slots
      .slice(1)
      .map((v, i) => (v as number) - (axis.slots[i] as number));
    expect(new Set(gaps)).toEqual(new Set([86_400_000]));
  });
});

describe("구간 → 행", () => {
  it("양 끝을 포함하고, 겹치지 않으면 비운다 (가까운 값으로 옮기지 않는다)", () => {
    const rows = [days(3)[0]!, days(3)[2]!];
    const axis = chartRangeAxis(rows, time);
    const second = Date.UTC(2026, 2, 21);
    expect(
      rowsIn(axis, rows, { scale: "time", from: second, to: second }),
    ).toEqual([]);
    expect(
      rowsIn(axis, rows, {
        scale: "time",
        from: Date.UTC(2026, 2, 20),
        to: second,
      }),
    ).toEqual([rows[0]]);
  });
  it("같은 달 이름이라도 다른 해의 날짜는 섞이지 않는다", () => {
    const rows = [{ at: "2025-01-05" }, { at: "2026-01-05" }];
    const axis = chartRangeAxis(rows, time);
    expect(rowsIn(axis, rows, chartSlotRange(axis, 1, 1)!)).toEqual([rows[1]]);
  });
  it("정렬한 차트에서 고른 범주만 남긴다 — 원본에서 사이에 낀 범주는 넣지 않는다", () => {
    const rows = ["a", "b", "c", "d"].map((at) => ({ at }));
    const axis = chartRangeAxis(rows, props({}));
    const range = chartRowsRange(axis, [3, 0])!;
    expect(rowsIn(axis, rows, range)).toEqual([rows[0], rows[3]]);
  });
  it("축의 종류가 다르면 구간을 적용하지 않는다", () => {
    const rows = [{ at: "a" }, { at: "b" }];
    const axis = chartRangeAxis(rows, props({}));
    const other = { scale: "time", from: 0, to: 1 } as const;
    expect(chartRangeSlots(axis, other)).toBeNull();
    expect(rowsIn(axis, rows, other)).toEqual([]);
  });
});

describe("확대 · 이동", () => {
  const axis = chartRangeAxis(days(30), time);
  const slots = (range: ReturnType<typeof chartZoomRange>) =>
    range && chartRangeSlots(axis, range);
  it("포인터 자리의 값이 그대로 남는다", () => {
    const left = slots(chartZoomRange(axis, null, 0.5, 0))!;
    const right = slots(chartZoomRange(axis, null, 0.5, 1))!;
    expect(left).toEqual({ from: 0, to: 14 });
    expect(right).toEqual({ from: 15, to: 29 });
  });
  it("값 두 개보다 좁아지지 않고, 전체를 덮으면 풀린다", () => {
    let range = chartZoomRange(axis, null, 0.5, 0.5);
    for (let i = 0; i < 12; i++) range = chartZoomRange(axis, range, 0.5, 0.5);
    const at = slots(range)!;
    expect(at.to - at.from).toBe(1);
    for (let i = 0; i < 12; i++)
      range = range && chartZoomRange(axis, range, 2, 0.5);
    expect(range).toBeNull();
  });
  it("이동은 폭을 지키고 끝에서 멈춘다", () => {
    const range = chartSlotRange(axis, 10, 14)!;
    expect(chartRangeSlots(axis, chartPanRange(axis, range, 100))).toEqual({
      from: 25,
      to: 29,
    });
    expect(chartRangeSlots(axis, chartPanRange(axis, range, -100))).toEqual({
      from: 0,
      to: 4,
    });
    expect(chartPanRange(axis, range, 0.2)).toBe(range);
  });
  it("기간 버튼 — 시간 축은 날, 그 밖은 개수. 전체보다 길면 전체", () => {
    expect(slots(chartLastRange(axis, 7))).toEqual({ from: 23, to: 29 });
    expect(chartLastRange(axis, 90)).toBeNull();
    const rows = ["a", "b", "c"].map((at) => ({ at }));
    const own = chartRangeAxis(rows, props({}));
    expect(chartRangeSlots(own, chartLastRange(own, 2)!)).toEqual({
      from: 1,
      to: 2,
    });
  });
});

describe("도구 줄의 자리", () => {
  it("좁으면 긴 기간 버튼부터 빼고 나머지는 상자 안에 겹치지 않게 선다", () => {
    const size = { width: 260, height: 200 };
    const boxes = chartRangeToolBoxes(
      props({ zoomControls: true, rangePresets: ["7", "30", "90"] }),
      size,
      { ...CHART_DEFAULT_METRICS, padding: 8 },
    );
    expect(boxes.some((b) => b.tool === "all")).toBe(true);
    expect(boxes.filter((b) => b.tool === "preset").length).toBeLessThan(3);
    boxes.forEach((b, i) => {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(size.width);
      if (i > 0)
        expect(b.x).toBeGreaterThanOrEqual(boxes[i - 1]!.x + boxes[i - 1]!.w);
    });
  });
});
