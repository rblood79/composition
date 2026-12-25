/**
 * ADR-352 Phase 0R — 직교 선 · 면의 범주 대상이 싣는 활성점 자리 (`ChartTarget.points`).
 *
 * DOM host 두 곳이 이 값 하나로 활성점을 그린다 (hover · 키보드가 정한 대상에서). 기대 자리는 같은 scene 이 그린 선 · 면
 * path 의 꼭짓점이다 (`curve: "linear"` — 꼭짓점 = 값 자리): 점이 그린 표식 위에 있어야 한다.
 */
import { describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { seriesIdentity } from "../presentation";
import type { ChartProps, ChartRow, ChartScene, PathMark } from "../types";

const SIZE = { width: 300, height: 200 };
const ROWS: ChartRow[] = [
  { category: "A", value: 10, series: "u" },
  { category: "B", value: 30, series: "u" },
  { category: "C", value: 0, series: "u" },
  { category: "A", value: 5, series: "v" },
  // (v 는 B 가 비어 있다.)
  { category: "C", value: 25, series: "v" },
];

const scene = (
  props: Partial<ChartProps>,
  view?: Parameters<typeof computeChartScene>[4],
): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      chartType: "line",
      curve: "linear",
      color: "series",
      showTooltip: true,
      ...props,
    },
    ROWS,
    SIZE,
    CHART_DEFAULT_METRICS,
    view,
  );

/** 그 계열의 선 (면의 위 경계 포함) path 꼭짓점 — 면은 위 경계가 앞쪽 subpath 다. */
const vertices = (drawn: ChartScene, series: number) =>
  drawn.marks
    .filter(
      (m): m is PathMark =>
        m.kind === "path" && (m as PathMark).strokeSeries === series,
    )
    .flatMap((m) =>
      Array.from(m.d.matchAll(/[ML] (-?[\d.]+) (-?[\d.]+)/g)).map((p) => ({
        x: Number(p[1]),
        y: Number(p[2]),
      })),
    );
const onPath = (
  drawn: ChartScene,
  point: { x: number; y: number; series: number },
) =>
  vertices(drawn, point.series).some(
    (v) => Math.abs(v.x - point.x) < 0.01 && Math.abs(v.y - point.y) < 0.01,
  );
const pointsOf = (drawn: ChartScene) =>
  (drawn.targets ?? []).map((t) => t.points ?? []);

describe("ADR-352 Phase 0R — ChartTarget.points", () => {
  it("line — 범주마다 값이 있는 계열의 점, 계열 순서, 그린 선 위", () => {
    const drawn = scene({});
    const points = pointsOf(drawn);
    expect(points.map((own) => own.map((p) => p.series))).toEqual([
      [0, 1],
      [0],
      [0, 1],
    ]);
    for (const own of points)
      for (const point of own) expect(onPath(drawn, point)).toBe(true);
    // 대상의 x 가 점의 x (세로 방향 — 안내선과 같은 자리).
    drawn.targets!.forEach((target) =>
      target.points!.forEach((point) => expect(point.x).toBe(target.x)),
    );
    // 실제 0 은 점이 있다 — 값 축의 0 자리 (가장 아래).
    const zero = points[2]![0]!;
    expect(zero.y).toBe(Math.max(...points.flat().map((p) => p.y)));
  });

  it("가로 line — 점의 y 가 범주 자리, x 가 값 자리", () => {
    const drawn = scene({ orientation: "horizontal" });
    drawn.targets!.forEach((target) =>
      target.points!.forEach((point) => {
        expect(point.y).toBe(target.y);
        expect(onPath(drawn, point)).toBe(true);
      }),
    );
    expect(pointsOf(drawn).map((own) => own.length)).toEqual([2, 1, 2]);
  });

  it("누적 area — 점이 쌓인 윗선 위 (값 자리가 아니라 그린 자리)", () => {
    const flat = scene({ chartType: "area" });
    const stacked = scene({ chartType: "area", stackType: "stacked" });
    for (const drawn of [flat, stacked])
      for (const own of pointsOf(drawn))
        for (const point of own) expect(onPath(drawn, point)).toBe(true);
    // 둘째 계열은 첫 계열 위에 쌓인다 — 범주 A 에서 누적 점이 겹치지 않은 점보다 위.
    expect(pointsOf(stacked)[0]![1]!.y).toBeLessThan(pointsOf(flat)[0]![1]!.y);
  });

  it("숨긴 계열은 점이 없다", () => {
    const drawn = scene({}, { hiddenSeries: [seriesIdentity("group", "u")] });
    const points = pointsOf(drawn);
    expect(points.flat().length).toBeGreaterThan(0);
    for (const own of points) expect(own.length).toBeLessThanOrEqual(1);
    expect(points.map((own) => own.length)).toEqual(
      drawn.targets!.map((t) => (t.title === "B" ? 0 : 1)),
    );
  });

  it("선 · 면이 아니면 싣지 않는다 — bar · scatter · pie", () => {
    for (const chartType of ["bar", "scatter", "pie"] as const)
      expect(
        pointsOf(scene({ chartType })).some((own) => own.length > 0),
        chartType,
      ).toBe(false);
  });

  it("대상을 내지 않는 scene 은 모으지 않는다", () => {
    const drawn = scene({ showTooltip: false });
    expect(drawn.targets).toBeUndefined();
  });

  it("선을 나눠 칠해도 (lineGradient · showZeroStroke 끔) 점 자리 · 색 자리는 같다", () => {
    const plain = pointsOf(scene({}));
    expect(pointsOf(scene({ lineGradient: true }))).toEqual(plain);
    expect(pointsOf(scene({ showZeroStroke: false }))).toEqual(plain);
  });
});
