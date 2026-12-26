/**
 * reaviz 옵션 7단계 D7 (사용자 「시작해」 2026-12-02) — calendar 월 보기 = reaviz `CalendarHeatmap` `view="month"`: 해
 * 보기와 같은 칸 배치 (주 = 열 · 요일 = 행) 에 가장 이른 날의 달 하나, 요일 이름 없음, 달 긴 이름 하나. reaviz 와 다르게
 * 둔 것 (주 수 4 ~ 6 · 이웃 달 날 빼기 · 그 달 값으로 색 단계) 은 `calendarModel` 머리말.
 */
import { beforeAll, describe, expect, it } from "vitest";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { getChartDescriptor, getChartPresetId } from "../authoring";
import { matrixFamily } from "../families/matrix";
import { loadChartFamily } from "../families/registry";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  PathMark,
  TextMark,
} from "../types";

beforeAll(async () => {
  await loadChartFamily("matrix");
});

const SIZE = { width: 480, height: 320 };
const props = (patch: Partial<ChartProps> = {}): ChartProps =>
  ({
    ...CHART_DEFAULT_PROPS,
    ...getChartDescriptor("calendar").defaults,
    chartType: "calendar",
    ...matrixFamily.sampleProps("calendar"),
    showTooltip: true,
    ...patch,
  }) as ChartProps;
const scene = (
  patch: Partial<ChartProps> = {},
  rows: ChartRow[] = matrixFamily.sample("calendar"),
): ChartScene =>
  computeChartScene(props(patch), rows, SIZE, CHART_DEFAULT_METRICS);
const ids = (s: ChartScene) => (s.targets ?? []).map((t) => t.id);
const ticks = (s: ChartScene) =>
  s.marks.filter((m): m is TextMark => m.kind === "text").map((m) => m.text);
/** 칸 열 (주) 수 = 가리킴 칸의 서로 다른 x. */
const columns = (s: ChartScene) =>
  new Set((s.targets ?? []).map((t) => t.rect?.x)).size;
const rowsOf = (s: ChartScene) =>
  new Set((s.targets ?? []).map((t) => t.rect?.y)).size;
const paintOf = (s: ChartScene, id: string) =>
  s.marks.find(
    (m): m is PathMark => m.kind === "path" && m.brighten?.[0] === id,
  )?.fillPaint;
const days = (from: string, n: number, v = 1): ChartRow[] =>
  Array.from({ length: n }, (_, i) => ({
    date: new Date(Date.parse(`${from}T00:00:00Z`) + i * 86_400_000)
      .toISOString()
      .slice(0, 10),
    commits: v,
  }));

describe('D7 — calendar 월 보기 (reaviz `CalendarHeatmap` `view="month"`)', () => {
  it("표본 (2025-01-01 수요일 ~ 6 달) — 1 월 31 칸 · 5 주 × 7 요일 · 달 긴 이름 하나 · 요일 이름 셋", () => {
    const s = scene({ calendarView: "month" });
    const id = ids(s);
    expect(id).toHaveLength(31);
    expect(id[0]).toBe("day-2025-01-01");
    expect(id[30]).toBe("day-2025-01-31");
    expect(columns(s)).toBe(5);
    expect(rowsOf(s)).toBe(7);
    expect(ticks(s)).toEqual(["January", "Mon", "Wed", "Fri"]);
  });

  it("해 보기 (기본) 는 그대로 — 182 일 · 짧은 달 이름 · Mon/Wed/Fri", () => {
    const s = scene();
    expect(ids(s)).toHaveLength(182);
    expect(ticks(s)).toEqual(
      expect.arrayContaining(["Jan", "Jun", "Mon", "Wed", "Fri"]),
    );
    expect(ticks(s)).not.toContain("January");
  });

  it("6 주에 걸치는 달 (2025-03 — 1 일 토요일, 일요일 시작) 은 끝 날까지 6 주 (reaviz 는 5 주 고정이라 30 · 31 일이 빠진다)", () => {
    const s = scene({ calendarView: "month" }, days("2025-03-01", 31));
    expect(columns(s)).toBe(6);
    expect(ids(s)).toContain("day-2025-03-31");
  });

  it("4 주로 끝나는 달 (2026-02 — 1 일 일요일 · 28 일) 은 4 주", () => {
    const s = scene({ calendarView: "month" }, days("2026-02-01", 28));
    expect(columns(s)).toBe(4);
    expect(ids(s)).toHaveLength(28);
  });

  it("월요일 시작 — 2025-01-01 (수요일) 은 둘째 행 (일요일 시작은 넷째 행)", () => {
    const rowIndex = (s: ChartScene) => {
      const ys = [...new Set((s.targets ?? []).map((t) => t.rect!.y))].sort(
        (a, b) => a - b,
      );
      return ys.indexOf(
        s.targets!.find((t) => t.id === "day-2025-01-01")!.rect!.y,
      );
    };
    expect(rowIndex(scene({ calendarView: "month" }))).toBe(3);
    expect(rowIndex(scene({ calendarView: "month", weekStart: 1 }))).toBe(2);
  });

  it("이웃 달 날은 같은 주 칸에 있어도 그리지 · 가리키지 않는다 (reaviz 는 칠한다)", () => {
    const rows = [...days("2025-01-30", 2, 3), ...days("2025-02-01", 1, 9)];
    const s = scene({ calendarView: "month" }, rows);
    expect(ids(s)).not.toContain("day-2025-02-01");
    expect(paintOf(s, "day-2025-02-01")).toBeUndefined();
  });

  it("색 단계는 보이는 달의 값으로 — 1 월 최댓값 4 는 2 월에 100 이 있어도 가장 진한 단계", () => {
    const rows = [
      { date: "2025-01-10", commits: 4 },
      { date: "2025-01-11", commits: 1 },
      { date: "2025-02-10", commits: 100 },
    ];
    expect(
      paintOf(scene({ calendarView: "month" }, rows), "day-2025-01-10"),
    ).toBe("step-4");
    // 해 보기는 두 달을 같이 잰다 — 4 / 100 은 첫 단계.
    expect(paintOf(scene({}, rows), "day-2025-01-10")).toBe("step-1");
  });

  it("highlight 는 보이는 달의 날에서 찾는다 — 다른 달 날짜는 테두리 없음", () => {
    const outline = (s: ChartScene) =>
      s.marks.filter((m) => m.kind === "path" && m.role === "axis").length;
    expect(
      outline(scene({ calendarView: "month", highlight: "2025-01-15" })),
    ).toBe(1);
    expect(
      outline(scene({ calendarView: "month", highlight: "2025-02-15" })),
    ).toBe(0);
  });

  it("프리셋 — 「Month」 와 「Sunday Start」 가 배타 · 키 없는 저장 차트는 Sunday Start (해 보기)", () => {
    const d = getChartDescriptor("calendar");
    expect(d.presets.map((p) => [p.id, p.patch])).toEqual([
      ["default", { weekStart: 0, calendarView: "year", showLegend: false }],
      ["monday", { weekStart: 1, calendarView: "year", showLegend: false }],
      ["month", { weekStart: 0, calendarView: "month", showLegend: false }],
    ]);
    expect(d.options).toContain("calendarView");
    expect(
      getChartPresetId("calendar", { weekStart: 0, showLegend: false }),
    ).toBe("default");
    expect(
      getChartPresetId("calendar", {
        weekStart: 0,
        showLegend: false,
        calendarView: "month",
      }),
    ).toBe("month");
    expect(
      getChartPresetId("calendar", {
        weekStart: 1,
        showLegend: false,
        calendarView: "month",
      }),
    ).toBe("custom");
  });
});
