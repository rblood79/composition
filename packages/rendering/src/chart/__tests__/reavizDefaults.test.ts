/**
 * reaviz 기본 그리기 대조 (2026-12-01, 사용자 「추천 순서대로」 1번 묶음) — 누적 막대 · marimekko 칸 gradient
 * (5 % 0.1 → 90 % 0.7) · 값 끝 선 3px 기본 · marimekko 열 틈 10 · heatmap 칸 간격 30 % · 선 · 면 점 자리 (첫 · 끝).
 * DOM (Recharts) 대조는 `reavizSeriesProps.browser.test.tsx`.
 */
import { describe, expect, it } from "vitest";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { getChartDescriptor } from "../authoring";
import { categoryFamily } from "../families/category";
import { loadChartFamily } from "../families/registry";
import { chartBarStyle, stackedBarGradient } from "../marks/bar";
import { chartDotPosition, dotsAt } from "../marks/dots";
import type { ChartProps, ChartRow, ChartScene, Mark } from "../types";
import { beforeAll } from "vitest";

const ROWS: ChartRow[] = [
  { category: "Mon", value: 12, series: "A" },
  { category: "Tue", value: 30, series: "A" },
  { category: "Wed", value: 18, series: "A" },
  { category: "Mon", value: 20, series: "B" },
  { category: "Tue", value: 8, series: "B" },
  { category: "Wed", value: 25, series: "B" },
];
const SIZE = { width: 480, height: 300 };
const scene = (patch: Partial<ChartProps>, rows = ROWS): ChartScene =>
  computeChartScene(
    { ...CHART_DEFAULT_PROPS, ...patch } as ChartProps,
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
  );
type RectMark = Extract<Mark, { kind: "rect" }>;
type PathMark = Extract<Mark, { kind: "path" }>;

beforeAll(async () => {
  await loadChartFamily("category");
});

describe("누적 막대 — reaviz StackedBarSeries", () => {
  it("값 끝 선은 누적이면 값이 없을 때 켜짐 · 끄면 꺼짐 · 나란히는 꺼짐", () => {
    expect(chartBarStyle({ stackType: "stacked" }).rangeLines).toBe(true);
    expect(chartBarStyle({ stackType: "expand" }).rangeLines).toBe(true);
    expect(chartBarStyle({ stackType: "dodged" }).rangeLines).toBe(false);
    expect(chartBarStyle({}).rangeLines).toBe(false);
    expect(
      chartBarStyle({ stackType: "stacked", rangeLines: false }).rangeLines,
    ).toBe(false);
  });
  it("칸 gradient — 바닥선 쪽 끝에서 시작 (음수 칸은 위 · 가로는 왼쪽 · 음수 가로는 오른쪽)", () => {
    const box = { x: 10, y: 20, w: 30, h: 40 };
    const stops = [
      { offset: 0.05, opacity: 0.1 },
      { offset: 0.9, opacity: 0.7 },
    ];
    expect(stackedBarGradient(box, "vertical", 60)).toEqual({
      x1: 10,
      y1: 60,
      x2: 10,
      y2: 20,
      stops,
    });
    expect(stackedBarGradient(box, "vertical", 20)).toEqual({
      x1: 10,
      y1: 20,
      x2: 10,
      y2: 60,
      stops,
    });
    expect(stackedBarGradient(box, "horizontal", 10)).toEqual({
      x1: 10,
      y1: 20,
      x2: 40,
      y2: 20,
      stops,
    });
    expect(stackedBarGradient(box, "horizontal", 40)).toEqual({
      x1: 40,
      y1: 20,
      x2: 10,
      y2: 20,
      stops,
    });
  });
});

describe("marimekko — reaviz MarimekkoBarSeries", () => {
  const props = () =>
    ({
      ...getChartDescriptor("marimekko").defaults,
      chartType: "marimekko",
      ...categoryFamily.sampleProps("marimekko"),
    }) as Partial<ChartProps>;
  const rows = () => categoryFamily.sample("marimekko");
  it("열 틈 10 · 칸 gradient · 칸 위 값 끝 선 3px (rangeLines false 로 끔)", () => {
    const s = scene(props(), rows());
    const cells = s.marks.filter((m) => m.kind === "rect") as RectMark[];
    expect(cells.length).toBeGreaterThan(3);
    for (const c of cells)
      expect(c.fillGradient?.stops).toEqual([
        { offset: 0.05, opacity: 0.1 },
        { offset: 0.9, opacity: 0.7 },
      ]);
    // 열 사이 틈 = 10 (다른 x 의 두 칸).
    const xs = [...new Set(cells.map((c) => c.x))].sort((a, b) => a - b);
    const first = cells.find((c) => c.x === xs[0])!;
    expect(xs[1] - (first.x + first.w)).toBeCloseTo(10, 1);
    // 같은 열의 칸은 붙어 있다 (그전 1px 틈 없음).
    const col = cells.filter((c) => c.x === xs[0]).sort((a, b) => a.y - b.y);
    expect(col[0].y + col[0].h).toBeCloseTo(col[1].y, 1);
    const lines = s.marks.filter(
      (m) => m.kind === "path" && m.strokeSeries !== undefined,
    ) as PathMark[];
    expect(lines).toHaveLength(cells.length);
    expect(lines.every((m) => m.strokeWidth === 3)).toBe(true);
    const off = scene({ ...props(), rangeLines: false }, rows());
    expect(
      off.marks.some((m) => m.kind === "path" && m.strokeSeries !== undefined),
    ).toBe(false);
  });
});

describe("선 · 면 점 자리 — reaviz PointSeries show first · last", () => {
  it("chartDotPosition 은 line · area 만 · dotsAt 은 첫 · 끝 하나", () => {
    expect(chartDotPosition({ chartType: "line", dotPosition: "first" })).toBe(
      "first",
    );
    expect(chartDotPosition({ chartType: "radar", dotPosition: "last" })).toBe(
      "all",
    );
    expect(dotsAt([1, 2, 3], "first")).toEqual([1]);
    expect(dotsAt([1, 2, 3], "last")).toEqual([3]);
    expect(dotsAt([1, 2, 3], "all")).toEqual([1, 2, 3]);
    expect(dotsAt([], "last")).toEqual([]);
  });
  it.each(["line", "area"] as const)(
    "%s — 시리즈마다 점 하나 (첫 범주 · 끝 범주 자리)",
    (chartType) => {
      const dots = (s: ChartScene) =>
        (s.marks as PathMark[]).filter(
          (m) =>
            m.kind === "path" &&
            m.fillSeries !== undefined &&
            m.d.split("M").length - 1 >= 1 &&
            /A/.test(m.d) &&
            !m.fillGradient,
        );
      const all = dots(scene({ chartType, showDots: true }));
      const first = dots(
        scene({ chartType, showDots: true, dotPosition: "first" }),
      );
      const last = dots(
        scene({ chartType, showDots: true, dotPosition: "last" }),
      );
      expect(all).toHaveLength(2);
      for (const set of [first, last]) {
        expect(set).toHaveLength(2);
        for (const m of set) expect(m.d.split("M").length - 1).toBe(1);
      }
      // 첫 점은 가장 왼쪽 · 끝 점은 가장 오른쪽.
      expect(first[0].bbox.x).toBe(all[0].bbox.x);
      expect(last[0].bbox.x + last[0].bbox.w).toBe(
        all[0].bbox.x + all[0].bbox.w,
      );
      // 점을 끄면 자리 값은 그림을 바꾸지 않는다.
      expect(
        dots(scene({ chartType, showDots: false, dotPosition: "last" })),
      ).toHaveLength(0);
    },
  );
});
