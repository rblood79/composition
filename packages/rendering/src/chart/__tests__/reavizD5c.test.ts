/**
 * reaviz 옵션 5단계 D5c (사용자 2026-12-01 「기본값과 옵션까지 둘다」) — 선 gradient (reaviz `Line` `gradient` —
 * `<Gradient />` 기본 세로 0 % 0.3 → 80 % 1) 와 값 0 구간 끊기 (`Line` `showZeroStroke` · `calculateShowStroke`).
 * 기대값은 리터럴로 둔다.
 */
import { describe, expect, it } from "vitest";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { zeroStrokeRuns } from "../marks/line";
import { seriesOwnStroke } from "../marks/seriesDecor";
import { SKIA_PRIMITIVES } from "../../renderers/skiaPrimitives";
import type { ChartProps, ChartRow, ChartScene, PathMark } from "../types";

const SIZE = { width: 400, height: 300 };
const VALUES = [5, 0, 0, 0, 5, 0, 0, 5];
const ROWS: ChartRow[] = VALUES.map((value, i) => ({
  category: `c${i}`,
  value,
}));
const scene = (patch: Partial<ChartProps>, rows = ROWS): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      chartType: "line",
      dimension: "category",
      metric: "value",
      showLegend: false,
      ...patch,
    } as ChartProps,
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
  );
const seriesPath = (s: ChartScene) =>
  s.marks.find(
    (m): m is PathMark =>
      m.kind === "path" && m.role === undefined && m.strokeSeries !== undefined,
  )!;
/** 하위 path 수 (`M` 명령 수). */
const subpaths = (d: string) => (d.match(/M/g) ?? []).length;

describe("D5c — 값 0 구간 끊기 (reaviz calculateShowStroke)", () => {
  it("zeroStrokeRuns — 그 점 · 앞 · 뒤 중 하나라도 0 이 아니면 긋는다", () => {
    const runs = (v: number[]) =>
      zeroStrokeRuns(v.map((raw) => ({ raw }))).map((r) => r.map((p) => p.raw));
    expect(runs([5, 0, 0, 5])).toEqual([[5, 0, 0, 5]]);
    expect(runs([5, 0, 0, 0, 5])).toEqual([
      [5, 0],
      [0, 5],
    ]);
    expect(runs([0, 0, 0])).toEqual([]);
    expect(runs([0, 0, 3])).toEqual([[0, 3]]);
  });

  it("line — 끄면 0 이 셋 이어진 곳에서 끊기고 (둘은 잇는다), 기본은 한 줄", () => {
    // 5 0 0 0 5 0 0 5 → [5 0] [0 5 0 0 5] — 두 하위 path.
    expect(subpaths(seriesPath(scene({ showZeroStroke: false })).d)).toBe(2);
    expect(subpaths(seriesPath(scene({})).d)).toBe(1);
  });

  it("값 없는 칸을 이어도 (connectNulls) 0 구간은 끊긴다", () => {
    const rows: ChartRow[] = [
      { category: "a", value: 5 },
      { category: "b", value: null },
      { category: "c", value: 0 },
      { category: "d", value: 0 },
      { category: "e", value: 0 },
      { category: "f", value: 5 },
    ];
    expect(
      subpaths(
        seriesPath(scene({ connectNulls: true, showZeroStroke: false }, rows))
          .d,
      ),
    ).toBe(2);
    expect(subpaths(seriesPath(scene({ connectNulls: true }, rows)).d)).toBe(1);
  });

  it("area — 위 경계선만 끊고 채우기는 그대로, 누적 면은 읽지 않는다", () => {
    const plain = seriesPath(scene({ chartType: "area" }));
    const broken = seriesPath(
      scene({ chartType: "area", showZeroStroke: false }),
    );
    expect(broken.d).toBe(plain.d);
    expect(subpaths(broken.strokeD!)).toBe(2);
    expect(subpaths(plain.strokeD!)).toBe(1);
    // 누적은 시리즈 둘 이상 (하나면 누적할 것이 없어 stackMode none — 위처럼 끊는다).
    const two: ChartRow[] = [
      ...ROWS.map((r) => ({ ...r, series: "A" })),
      ...ROWS.map((r) => ({ ...r, series: "B" })),
    ];
    const stacked = (patch: Partial<ChartProps>) =>
      seriesPath(
        scene(
          {
            chartType: "area",
            stackType: "stacked",
            color: "series",
            ...patch,
          },
          two,
        ),
      ).strokeD;
    expect(stacked({ showZeroStroke: false })).toBe(stacked({}));
  });
});

describe("D5c — 선 gradient (reaviz Line gradient)", () => {
  it("line — 선 상자 아래 → 위 세로, 0 % 0.3 → 80 % 1", () => {
    const m = seriesPath(scene({ lineGradient: true }));
    expect(m.strokeGradient).toEqual({
      x1: m.bbox.x,
      y1: m.bbox.y + m.bbox.h,
      x2: m.bbox.x,
      y2: m.bbox.y,
      stops: [
        { offset: 0, opacity: 0.3 },
        { offset: 0.8, opacity: 1 },
      ],
    });
    expect(seriesPath(scene({})).strokeGradient).toBeUndefined();
  });

  it("납작한 선 (값이 모두 같다) — 그림 영역 높이를 쓴다 (선이 사라지지 않게)", () => {
    const flat = scene(
      { lineGradient: true },
      ["a", "b", "c"].map((category) => ({ category, value: 7 })),
    );
    const g = seriesPath(flat).strokeGradient!;
    expect([g.y1, g.y2]).toEqual([flat.plot.y + flat.plot.h, flat.plot.y]);
  });

  it("area — 선 gradient 는 위 경계선의 상자 (면 바닥이 아니다 — 값이 몰린 [90, 100])", () => {
    const rows: ChartRow[] = [
      { category: "a", value: 90 },
      { category: "b", value: 100 },
    ];
    const s = scene({ chartType: "area", lineGradient: true }, rows);
    const m = seriesPath(s);
    const g = m.strokeGradient!;
    // 아래 끝 = 값 90 의 화면 y, 위 끝 = 값 100 의 화면 y — 면 바닥 (그림 영역 아래) 보다 위.
    expect(g.y1).toBeLessThan(s.plot.y + s.plot.h - 20);
    expect(g.y1).toBeGreaterThan(g.y2);
    expect(g.y1 - g.y2).toBeLessThan(m.bbox.h - 20);
  });

  it("area — 위 경계선에 gradient (채우기 gradient 와 따로)", () => {
    const m = seriesPath(scene({ chartType: "area", lineGradient: true }));
    expect(m.strokeGradient?.stops).toEqual([
      { offset: 0, opacity: 0.3 },
      { offset: 0.8, opacity: 1 },
    ]);
    expect(m.fillGradient).toBeDefined();
  });

  it("Skia shape — 선 shape 에 strokeGradient, 면은 선 shape 에만 (채우기 shape 에는 없음)", () => {
    const draw = (patch: Partial<ChartProps>) =>
      SKIA_PRIMITIVES.chart_scene!({
        props: {
          ...CHART_DEFAULT_PROPS,
          chartType: "line",
          dimension: "category",
          metric: "value",
          showLegend: false,
          ...patch,
          data: ROWS,
          _containerWidth: SIZE.width,
          _containerHeight: SIZE.height,
          _chartRule: {
            series: ["{color.a}"],
            axis: "{color.axis}",
            grid: "{color.grid}",
            metrics: { padding: 12, fontSize: 11 },
          },
        },
        size: { height: SIZE.height } as never,
        visual: undefined,
        paint: {
          backgroundColor: "{color.layer-1}",
          color: "{color.neutral}",
        } as never,
        style: undefined,
      }) as Array<Record<string, unknown>>;
    const lines = draw({ lineGradient: true }).filter(
      (s) => s.type === "path" && s.strokeGradient,
    );
    expect(lines).toHaveLength(1);
    expect(lines[0].strokeGradient).toMatchObject({
      stops: [
        { offset: 0, alpha: 0.3 },
        { offset: 0.8, alpha: 1 },
      ],
    });
    const area = draw({ chartType: "area", lineGradient: true }).filter(
      (s) => s.type === "path",
    );
    const fill = area.find((s) => s.fillGradient)!;
    expect(fill).not.toHaveProperty("strokeGradient");
    expect(area.some((s) => s.stroke && s.strokeGradient && !s.fill)).toBe(
      true,
    );
  });
});

describe("D5c — DOM 이 scene path 를 그리는 조건 (seriesOwnStroke)", () => {
  it("line · area 에서 gradient 이거나 0 구간을 끊을 때만", () => {
    expect(seriesOwnStroke({ chartType: "line", lineGradient: true })).toBe(
      true,
    );
    expect(seriesOwnStroke({ chartType: "area", showZeroStroke: false })).toBe(
      true,
    );
    expect(seriesOwnStroke({ chartType: "line" })).toBe(false);
    expect(seriesOwnStroke({ chartType: "line", showZeroStroke: true })).toBe(
      false,
    );
    expect(seriesOwnStroke({ chartType: "bar", lineGradient: true })).toBe(
      false,
    );
  });
});
