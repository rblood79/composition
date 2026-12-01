/**
 * reaviz 막대 옵션 3단계 D3b (사용자 2026-12-01 「기본값과 옵션까지 둘다」) — 막대 목표 표시 (reaviz `Bar` `targetMarker` ·
 * `BarTargetMarker`, 데이터의 `target` → 역할 `goalField`). 기대값은 리터럴로 둔다.
 */
import { describe, expect, it } from "vitest";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { aggregateBuckets, groupOthers } from "../budget";
import { CHART_FORMS } from "../roles";
import type { SeriesGrid } from "../series";
import type { ChartProps, ChartRow, ChartScene, Mark } from "../types";

const ROWS: ChartRow[] = [
  { category: "Mon", value: 60, goal: 80, series: "A" },
  { category: "Tue", value: 90, goal: 70, series: "A" },
  { category: "Wed", value: 75, goal: 75, series: "A" },
];
const SIZE = { width: 480, height: 300 };
const scene = (patch: Partial<ChartProps>, rows = ROWS): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      chartType: "bar",
      isAnimationActive: false,
      goalField: "goal",
      ...patch,
    } as ChartProps,
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
  );
type RectMark = Extract<Mark, { kind: "rect" }>;
type LineMark = Extract<Mark, { kind: "line" }>;
const bars = (s: ChartScene) =>
  (
    s.marks.filter((m) => m.kind === "rect" && m.fillGradient) as RectMark[]
  ).sort((a, b) => a.x - b.x);
const targets = (s: ChartScene) =>
  s.marks.filter(
    (m) => m.kind === "line" && m.role === "reference" && m.width === 2,
  ) as LineMark[];
const deltas = (s: ChartScene) =>
  s.marks.filter(
    (m) => m.kind === "rect" && m.fillPaint !== undefined && !m.fillGradient,
  ) as RectMark[];
const valueTicks = (s: ChartScene): string[] =>
  s.axes
    .flatMap((a) => a.ticks)
    .filter((t) => t.kind === "text" && t.role === "tick")
    .map((t) => (t as Extract<Mark, { kind: "text" }>).text);

describe("D3b — 막대 목표 표시 (goalField)", () => {
  it("목표선 — 막대 폭 · 2px · 기준선 역할, 목표 자리", () => {
    const s = scene({});
    const b = bars(s);
    const t = targets(s).sort((p, q) => p.x1 - q.x1);
    expect(t).toHaveLength(3);
    t.forEach((line, i) => {
      expect(line.x1).toBeCloseTo(b[i].x, 1);
      expect(line.x2).toBeCloseTo(b[i].x + b[i].w, 1);
      expect(line.y1).toBe(line.y2);
    });
    // 같은 값 (Wed 75 = 목표 75) 의 목표선은 막대 위 변.
    expect(t[2].y1).toBeCloseTo(b[2].y, 1);
    // 목표 80 은 값 60 막대 위 끝보다 위 (작은 y).
    expect(t[0].y1).toBeLessThan(b[0].y);
  });

  it("차이 띠 — 막대 가운데 1px, 못 미침 negative · 넘음 positive · 같으면 없음", () => {
    const s = scene({});
    const b = bars(s);
    const d = deltas(s).sort((p, q) => p.x - q.x);
    expect(d).toHaveLength(2);
    expect(d[0].w).toBe(1);
    expect(d[0].x + 0.5).toBeCloseTo(b[0].x + b[0].w / 2, 1);
    expect(d[0].fillPaint).toBe("negative");
    // 위 끝 = 목표 자리, 아래 끝 = 막대 위 변.
    expect(d[0].y).toBeCloseTo(targets(s).sort((p, q) => p.x1 - q.x1)[0].y1, 1);
    expect(d[0].y + d[0].h).toBeCloseTo(b[0].y, 1);
    expect(d[1].fillPaint).toBe("positive");
  });

  it("값 축은 목표까지 — 목표 200 이면 축 끝 200", () => {
    const rows = ROWS.map((r, i) => (i === 0 ? { ...r, target: 200 } : r));
    expect(valueTicks(scene({ goalField: "target" }, rows))).toContain("200");
    // 역할 기본 열 (`goal`) 이 없는 행 — 목표 없음.
    expect(valueTicks(scene({ goalField: undefined }, rows))).not.toContain(
      "200",
    );
  });

  it("가로 막대 — 목표선이 세로 (막대 높이)", () => {
    const s = scene({ orientation: "horizontal" });
    const t = targets(s);
    expect(t).toHaveLength(3);
    expect(t.every((l) => l.x1 === l.x2 && l.y2 > l.y1)).toBe(true);
    const d = deltas(s);
    expect(d.every((r) => r.h === 1)).toBe(true);
  });

  it("누적 · 목표 열이 없으면 그리지 않는다 · 비면 역할 기본 열 goal 을 읽는다 (ADR-312)", () => {
    const two: ChartRow[] = [
      ...ROWS,
      { category: "Mon", value: 40, goal: 50, series: "B" },
    ];
    expect(
      targets(scene({ color: "series", stackType: "stacked" }, two)),
    ).toHaveLength(0);
    expect(targets(scene({ color: "series" }, two))).toHaveLength(4);
    const plain = ROWS.map(({ goal: _goal, ...r }) => r);
    expect(targets(scene({ goalField: undefined }, plain))).toHaveLength(0);
    expect(targets(scene({ goalField: undefined }))).toHaveLength(3);
  });

  it("두 시리즈 — 시리즈마다 자기 막대 칸에", () => {
    const rows: ChartRow[] = [
      ...ROWS,
      { category: "Mon", value: 40, goal: 50, series: "B" },
    ];
    const s = scene({ color: "series" }, rows);
    const t = targets(s).sort((p, q) => p.x1 - q.x1);
    const b = bars(s);
    expect(t).toHaveLength(4);
    // Mon 의 두 막대 = 첫 둘, 목표선 둘도 그 둘의 칸.
    expect(t[0].x1).toBeCloseTo(b[0].x, 1);
    expect(t[1].x1).toBeCloseTo(b[1].x, 1);
  });

  it("툴팁 — 시리즈 줄 뒤 Target 줄", () => {
    const s = scene({ showTooltip: true });
    const band = s.tooltip!.bands.find((x) => x.label === "Mon")!;
    expect(band.entries.map((e) => [e.label, e.text])).toEqual([
      ["A", "60"],
      ["Target", "80"],
    ]);
  });

  it("역할 — 막대 group 형태만 목표 칸 (radar · columns 는 없다)", () => {
    const has = (forms: (typeof CHART_FORMS)["bar"]) =>
      forms.map((f) => f.roles.some((r) => r.role === "goalField"));
    expect(has(CHART_FORMS.bar)).toEqual([true, false]);
    expect(has(CHART_FORMS.radar)).toEqual([false, false]);
  });
});

// Codex 종료 판독 (2026-12-01) — 합산 · 누적에서의 목표.
describe("D3b 판독 수리 — 합산한 막대의 목표 · 누적 막대의 툴팁", () => {
  const grid = (): SeriesGrid => ({
    categories: ["a", "b", "c", "d"],
    hasValues: true,
    series: [
      {
        key: "A",
        id: "A",
        seriesIndex: 0,
        values: new Map([
          [0, 10],
          [1, 20],
          [2, 30],
          [3, 40],
        ]),
        extras: {
          goal: new Map([
            [0, 1],
            [1, 2],
            [2, 3],
            [3, 4],
          ]),
        },
      },
    ],
  });

  it("구간 집계 (sum · mean) — 목표도 같은 통계로", () => {
    expect([
      ...aggregateBuckets(grid(), 2, "sum").series[0].extras!.goal!.entries(),
    ]).toEqual([
      [0, 3],
      [1, 7],
    ]);
    expect([
      ...aggregateBuckets(grid(), 2, "mean").series[0].extras!.goal!.entries(),
    ]).toEqual([
      [0, 1.5],
      [1, 3.5],
    ]);
  });

  it("「기타」 범주 — 목표도 더한다", () => {
    const r = groupOthers(grid(), 3, "Others");
    const goal = r.series[0].extras!.goal!;
    expect(goal.get(r.othersIndex!)).toBe(
      // 남은 둘 = 값이 큰 d (40) · c (30) 를 빼고 기타 = a + b (1 + 2).
      3,
    );
  });

  it("누적 막대는 목표 표시가 없으니 툴팁 목표 줄도 없다", () => {
    const two: ChartRow[] = [
      ...ROWS,
      { category: "Mon", value: 40, goal: 50, series: "B" },
    ];
    const s = scene(
      { color: "series", stackType: "stacked", showTooltip: true },
      two,
    );
    const labels = s.tooltip!.bands.flatMap((b) =>
      b.entries.map((e) => e.label),
    );
    expect(labels.some((l) => l.includes("Target"))).toBe(false);
    const dodged = scene({ color: "series", showTooltip: true }, two);
    expect(
      dodged.tooltip!.bands.flatMap((b) => b.entries.map((e) => e.label)),
    ).toContain("A · Target");
  });
});
