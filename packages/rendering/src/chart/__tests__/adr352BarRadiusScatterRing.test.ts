/**
 * ADR-352 Phase 1 (사용자 결정 2026-12-25) — rule 이 가진 두 기본 모양.
 *
 * - 막대 모서리: prop `barRadius` 가 없으면 rule `chart.barRadius` (radius 토큰 — 테마의 모서리 단계를 따른다).
 * - 산점도 점: 점 + 바깥 고리 한 쌍 (rule `chart.pointRing` — 고리 반지름 = 점 반지름 × 배율, 두께 `strokeWidth`).
 *
 * 두 값 모두 `ChartMetrics` 로 장면에 들어온다 — Canvas · DOM 이 같은 metrics 를 읽으므로 여기 (scene) 에서 고정한다.
 * rule 채널이 없는 기본 metrics 는 둘 다 0 이다 (모서리 · 고리 없음 — 다른 테스트의 그림이 그대로다).
 */
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { radius } from "../../primitives/radius";
import { SKIA_PRIMITIVES } from "../../renderers/skiaPrimitives";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { familyBarStyle } from "../families/category/common";
import { barRangeLine, chartBarStyle } from "../marks/bar";
import { buildDotMarks, chartDotRing } from "../marks/dots";
import { resolveChartMetrics } from "../metrics";
import { getChartFamily, loadChartFamily } from "../families/registry";
import type {
  ChartMetrics,
  ChartProps,
  ChartRow,
  ChartScene,
  PathMark,
  RectMark,
} from "../types";

// 레이어를 얹은 차트는 category family 모듈이 그린다 (code split — 먼저 불러 둔다).
beforeAll(async () => {
  await loadChartFamily("category");
  await loadChartFamily("layers");
});

const SIZE = { width: 320, height: 200 };
const ROWS: ChartRow[] = [
  { category: "A", value: 10, series: "u" },
  { category: "B", value: 30, series: "u" },
  { category: "C", value: 20, series: "u" },
  { category: "A", value: 5, series: "v" },
  { category: "B", value: 15, series: "v" },
  { category: "C", value: 25, series: "v" },
];
const CHANNEL = { series: [], axis: "", grid: "" };

/** 산점도는 x 가 숫자다 — 같은 값에 범주만 1 · 2 · 3 으로. */
const XY_ROWS: ChartRow[] = ROWS.map((row) => ({
  ...row,
  category: "ABC".indexOf(String(row.category)) + 1,
}));

const scene = (
  props: Partial<ChartProps>,
  metrics: Partial<ChartMetrics> = {},
): ChartScene =>
  computeChartScene(
    { ...CHART_DEFAULT_PROPS, color: "series", ...props },
    props.chartType === "scatter" ? XY_ROWS : ROWS,
    SIZE,
    { ...CHART_DEFAULT_METRICS, ...metrics },
  );
const bars = (drawn: ChartScene): RectMark[] =>
  drawn.marks.filter((mark): mark is RectMark => mark.kind === "rect");

describe("ADR-352 막대 모서리 — rule 기본값", () => {
  const original = radius.sm;
  afterEach(() => {
    radius.sm = original;
  });

  it("rule 의 radius 토큰을 px 로 풀고, 설치된 맵 (테마의 모서리 단계) 이 바뀌면 따라간다", () => {
    const channel = { ...CHANNEL, barRadius: "{radius.sm}" };
    expect(resolveChartMetrics(channel).barRadius).toBe(original);
    expect(original).toBeGreaterThan(0);
    radius.sm = 2;
    expect(resolveChartMetrics(channel).barRadius).toBe(2);
    radius.sm = 0;
    expect(resolveChartMetrics(channel).barRadius).toBe(0);
  });

  it("rule 채널이 없으면 0 — px 숫자도 받는다", () => {
    expect(resolveChartMetrics(undefined).barRadius).toBe(0);
    expect(resolveChartMetrics({ ...CHANNEL, barRadius: 6 }).barRadius).toBe(6);
  });

  it("prop 이 없으면 rule 값, 있으면 prop (0 도 — 직각을 고른 문서는 직각으로 남는다)", () => {
    expect(chartBarStyle({}, { barRadius: 4 })).toMatchObject({
      radius: 4,
      corners: 4,
    });
    expect(chartBarStyle({ barRadius: 0 }, { barRadius: 4 }).radius).toBe(0);
    expect(chartBarStyle({ barRadius: 12 }, { barRadius: 4 }).radius).toBe(12);
    // 네 방향 값이 없는 모서리는 rule 값으로 채운다.
    expect(
      chartBarStyle({ barRadiusTopLeft: 9 }, { barRadius: 4 }).corners,
    ).toEqual({ tl: 9, tr: 4, br: 4, bl: 4 });
  });

  it("bar scene — rule 값이 막대 표식의 모서리가 된다", () => {
    const square = bars(scene({ chartType: "bar" }));
    expect(square).toHaveLength(6);
    for (const mark of square) expect(mark.radius).toBeUndefined();
    const round = bars(scene({ chartType: "bar" }, { barRadius: 4 }));
    for (const mark of round) expect(mark.radius).toBe(4);
    // 기하는 그대로다 — 모서리만.
    expect(round.map((m) => [m.x, m.y, m.w, m.h])).toEqual(
      square.map((m) => [m.x, m.y, m.w, m.h]),
    );
    const authored = bars(
      scene({ chartType: "bar", barRadius: 0 }, { barRadius: 4 }),
    );
    for (const mark of authored) expect(mark.radius).toBeUndefined();
  });

  it("family 막대 (histogram · waterfall …) 도 같은 값을 읽는다", () => {
    const props = {
      ...CHART_DEFAULT_PROPS,
      chartType: "histogram",
    } as ChartProps;
    expect(familyBarStyle(props, { barRadius: 4 }).radius).toBe(4);
    expect(
      familyBarStyle({ ...props, barRadius: 0 }, { barRadius: 4 }).radius,
    ).toBe(0);
  });
});

// 독립 확인 (2026-12-25) — 칸마다 네 모서리를 둥글리면 쌓은 칸 사이에 홈이 생기고 값 끝 선이 둥근 윤곽 밖으로 나왔다.
describe("ADR-352 쌓은 막대 — 묶음의 바깥 끝만 둥글다", () => {
  const RULE = { barRadius: 4 };
  const radii = (drawn: ChartScene) => bars(drawn).map((mark) => mark.radius);

  it("세로 누적 — 아래 칸은 바닥 쪽, 위 칸은 값 쪽 모서리만", () => {
    const drawn = scene({ chartType: "bar", stackType: "stacked" }, RULE);
    // 범주 셋 × 계열 둘 (u 가 아래, v 가 위).
    expect(radii(drawn)).toEqual(
      [0, 1, 2].flatMap(() => [
        { tl: 0, tr: 0, bl: 4, br: 4 },
        { tl: 4, tr: 4, bl: 0, br: 0 },
      ]),
    );
  });

  it("가로 누적 — 시작 칸은 왼쪽, 끝 칸은 오른쪽 모서리만", () => {
    const drawn = scene(
      { chartType: "bar", stackType: "stacked", orientation: "horizontal" },
      RULE,
    );
    expect(radii(drawn).slice(0, 2)).toEqual([
      { tl: 4, bl: 4, tr: 0, br: 0 },
      { tl: 0, bl: 0, tr: 4, br: 4 },
    ]);
  });

  it("가운데 칸은 직각이고, 칸이 하나뿐인 묶음은 네 모서리가 다 둥글다", () => {
    const three: ChartRow[] = [
      ...ROWS.filter((row) => row.category === "A"),
      { category: "A", value: 7, series: "w" },
      { category: "B", value: 9, series: "u" },
    ];
    const drawn = computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        color: "series",
        chartType: "bar",
        stackType: "stacked",
      },
      three,
      SIZE,
      { ...CHART_DEFAULT_METRICS, ...RULE },
    );
    expect(radii(drawn)).toEqual([
      { tl: 0, tr: 0, bl: 4, br: 4 },
      undefined,
      { tl: 4, tr: 4, bl: 0, br: 0 },
      4,
    ]);
  });

  it("양수 · 음수가 섞인 묶음 — 0 에 닿은 안쪽 끝은 직각, 양 바깥 끝만 둥글다", () => {
    const mixed: ChartRow[] = [
      { category: "A", value: 10, series: "u" },
      { category: "A", value: -6, series: "v" },
    ];
    const drawn = computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        color: "series",
        chartType: "bar",
        stackType: "stacked",
      },
      mixed,
      SIZE,
      { ...CHART_DEFAULT_METRICS, ...RULE },
    );
    expect(radii(drawn)).toEqual([
      { tl: 4, tr: 4, bl: 0, br: 0 },
      { tl: 0, tr: 0, bl: 4, br: 4 },
    ]);
  });

  it("값 끝 선은 둥근 모서리 구간을 긋지 않는다 — 곧은 부분만", () => {
    const box = { x: 10, y: 20, w: 40, h: 60 };
    // 직각이면 변 전체 (그전 그대로).
    expect(barRangeLine(box, "vertical", 80, 3).d).toBe("M 10 21.5 L 50 21.5");
    // 위 모서리가 4 면 양 끝에서 4 씩 들어온다.
    expect(
      barRangeLine(box, "vertical", 80, 3, "top", { tl: 4, tr: 4 }).d,
    ).toBe("M 14 21.5 L 46 21.5");
    // 반대쪽 (바닥선 쪽) 선은 그 변의 모서리를 읽는다 — 직각이면 그대로.
    expect(
      barRangeLine(box, "vertical", 80, 3, "bottom", { tl: 4, tr: 4 }).d,
    ).toBe("M 10 78.5 L 50 78.5");
    // 가로 막대 — 값 끝이 오른쪽 변.
    expect(
      barRangeLine({ x: 0, y: 0, w: 60, h: 20 }, "horizontal", 0, 3, "top", 6)
        .d,
    ).toBe("M 58.5 6 L 58.5 14");
    // 알약 모양 (모서리가 변을 다 차지) 은 긋지 않는다.
    expect(
      barRangeLine({ x: 0, y: 0, w: 8, h: 40 }, "vertical", 40, 3, "top", 4).d,
    ).toBe("");
    // scene — 누적 막대의 위 칸 (값 끝이 둥근 칸) 의 선이 칸 폭보다 양쪽 4 씩 짧다.
    const drawn = scene({ chartType: "bar", stackType: "stacked" }, RULE);
    const top = bars(drawn)[1]!;
    const line = drawn.marks.find(
      (mark): mark is PathMark =>
        mark.kind === "path" &&
        mark.strokeSeries === top.seriesIndex &&
        mark.bbox.x === top.x &&
        mark.bbox.y === top.y,
    )!;
    const [, from, , to] = /M ([\d.]+) [\d.]+ L ([\d.]+)/
      .exec(line.d)!
      .flatMap((v, i) => (i === 0 ? [] : [0, Number(v)]));
    expect(from).toBeCloseTo(top.x + 4, 1);
    expect(to).toBeCloseTo(top.x + top.w - 4, 1);
  });
});

describe("ADR-352 산점도 점 — 바깥 고리", () => {
  // 독립 확인 (2026-12-25) — Dot Radius 6 이상이면 고리가 여백을 넘어 Publish 에서만 잘렸다 (Canvas 는 상자 밖까지).
  it("고리가 여백을 넘으면 그만큼 여백이 넓어진다 — 그림 영역 끝의 점도 요소 상자 안", () => {
    const plain = scene({ chartType: "scatter", dotRadius: 9 });
    const ringed = scene(
      { chartType: "scatter", dotRadius: 9 },
      { pointRing: 2 },
    );
    // 고리 바깥 끝 = 9 × 2 + 두께 2 의 절반 = 19 (기본 여백 12).
    expect(ringed.plot.x + ringed.plot.w).toBeLessThanOrEqual(SIZE.width - 19);
    expect(ringed.plot.y).toBeGreaterThanOrEqual(19);
    expect(plain.plot.y).toBeLessThan(19);
    for (const mark of ringed.marks) {
      if (mark.kind !== "path" || mark.fillSeries === undefined) continue;
      expect(mark.bbox.x).toBeGreaterThanOrEqual(0);
      expect(mark.bbox.y).toBeGreaterThanOrEqual(0);
      expect(mark.bbox.x + mark.bbox.w).toBeLessThanOrEqual(SIZE.width);
      expect(mark.bbox.y + mark.bbox.h).toBeLessThanOrEqual(SIZE.height);
    }
    // 기본 점 (4 → 고리 끝 9) 은 여백 안이라 그림 영역이 그대로다.
    expect(scene({ chartType: "scatter" }, { pointRing: 2 }).plot).toEqual(
      scene({ chartType: "scatter" }).plot,
    );
  });

  const RING = { pointRadius: 4, pointRing: 2, strokeWidth: 2 };
  const subpaths = (mark: PathMark) => mark.d.match(/M /g)?.length ?? 0;
  const dots = (drawn: ChartScene): PathMark[] =>
    drawn.marks.filter(
      (mark): mark is PathMark =>
        mark.kind === "path" && mark.fillSeries !== undefined,
    );

  it("고리 = 점 반지름 × 배율 · 두께 strokeWidth — 점에 닿는 배율 · 0 은 고리 없음", () => {
    expect(chartDotRing(RING)).toEqual({ radius: 8, width: 2 });
    expect(chartDotRing({ ...RING, pointRing: 0 })).toBeUndefined();
    // 고리 안쪽 끝 (4.4 − 1 = 3.4) 이 점 (4) 안이다.
    expect(chartDotRing({ ...RING, pointRing: 1.1 })).toBeUndefined();
    // 점 크기를 바꾸면 고리가 따라 커진다.
    expect(chartDotRing({ ...RING, pointRadius: 6 })).toEqual({
      radius: 12,
      width: 2,
    });
  });

  it("점마다 subpath 셋 (점 · 고리 바깥 원 · 반대로 감는 안쪽 원) — 채움 하나라 그리는 경로가 그대로다", () => {
    const points = [
      { x: 50, y: 50 },
      { x: 100, y: 80 },
    ];
    const plain = buildDotMarks(points, 0, 4, 1)!;
    const ringed = buildDotMarks(points, 0, 4, 1, { radius: 8, width: 2 })!;
    expect(subpaths(plain)).toBe(2);
    expect(subpaths(ringed)).toBe(6);
    expect(ringed.d.startsWith(plain.d.split(" M ")[0]!)).toBe(true);
    // 안쪽 원만 반시계 방향 (sweep 0) — nonzero 채움에서 두 원 사이만 남는다.
    expect(ringed.d.match(/ 0 1 0 /g)).toHaveLength(4);
    expect(ringed.d.match(/ 0 1 1 /g)).toHaveLength(8);
    expect(ringed.fillSeries).toBe(0);
    expect(ringed.strokeSeries).toBeUndefined();
    // bbox 는 고리 바깥 끝 (8 + 1) 까지.
    expect(ringed.bbox).toEqual({ x: 41, y: 41, w: 68, h: 48 });
    expect(plain.bbox).toEqual({ x: 46, y: 46, w: 58, h: 38 });
  });

  it("scatter scene — rule 배율이 있으면 모든 점이 고리와 한 쌍이고, 없으면 점만이다", () => {
    const plain = dots(scene({ chartType: "scatter" }));
    expect(plain).toHaveLength(2);
    for (const mark of plain) expect(subpaths(mark)).toBe(3);
    const ringed = dots(scene({ chartType: "scatter" }, { pointRing: 2 }));
    expect(ringed).toHaveLength(2);
    for (const mark of ringed) expect(subpaths(mark)).toBe(9);
    // 점 크기 prop (`dotRadius`) 을 주면 고리도 그 점을 따른다 — 6 × 2 = 12, 바깥 끝 13.
    const big = dots(
      scene({ chartType: "scatter", dotRadius: 6 }, { pointRing: 2 }),
    );
    expect(big[0]!.d).toContain("A 13 13 0 1 1");
  });

  // 판독 M2 (2026-12-25) — 레이어의 산점도 점이 고리를 읽지 않아 한 차트 안에서 base 와 모양이 갈렸다.
  it("레이어의 산점도 점도 고리와 한 쌍이다 — 직교 host · family host", () => {
    const layers = [
      { id: "L1", type: "scatter", value: "value" },
    ] as ChartProps["layers"];
    const count = (drawn: ChartScene, own: (mark: PathMark) => boolean) =>
      dots(drawn)
        .filter(own)
        .reduce((sum, mark) => sum + subpaths(mark), 0);
    // 직교 (bar base — 막대는 rect 라 path 점은 레이어뿐이다. 레이어 host 는 범주당 한 행을 읽는다).
    const cartesian = (metrics: Partial<ChartMetrics> = {}) =>
      computeChartScene(
        { ...CHART_DEFAULT_PROPS, chartType: "bar", layers },
        ROWS.slice(0, 3),
        SIZE,
        { ...CHART_DEFAULT_METRICS, ...metrics },
      );
    const all = () => true;
    const plain = count(cartesian(), all);
    expect(plain).toBeGreaterThan(0);
    expect(count(cartesian({ pointRing: 2 }), all)).toBe(plain * 3);
    // family host (waterfall) — 레이어 점은 `brighten` 에 `<레이어 id>:pt-<n>` 을 싣는다.
    const layerDot = (mark: PathMark) =>
      (mark as { brighten?: string[] }).brighten?.[0]?.startsWith("L1:pt-") ===
      true;
    const family = (metrics: Partial<ChartMetrics> = {}) =>
      computeChartScene(
        {
          ...CHART_DEFAULT_PROPS,
          chartType: "waterfall",
          dimension: "category",
          metric: "value",
          layers,
        },
        ROWS.slice(0, 3),
        SIZE,
        { ...CHART_DEFAULT_METRICS, ...metrics },
      );
    const familyPlain = count(family(), layerDot);
    expect(familyPlain).toBeGreaterThan(0);
    expect(count(family({ pointRing: 2 }), layerDot)).toBe(familyPlain * 3);
  });

  it("선 · 면의 점 (`showDots`) 도 산점도와 같은 고리", () => {
    const drawn = scene(
      { chartType: "line", showDots: true },
      { pointRing: 2 },
    );
    for (const mark of dots(drawn)) expect(subpaths(mark)).toBe(9);
  });
});

describe("ADR-352 막대 모서리 — sparkline 막대도 테마를 따른다", () => {
  beforeAll(async () => {
    await loadChartFamily("category");
    await loadChartFamily("layers");
  });

  /** 첫 막대 path 의 모서리 반지름 (path 의 호 · 곡선이 없으면 0). */
  const corner = (barRadius: number): boolean => {
    const family = getChartFamily("category")!;
    const drawn = computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        ...family.sampleProps("sparkline"),
        chartType: "sparkline",
        shape: "bar",
      },
      family.sample("sparkline"),
      { width: 480, height: 200 },
      { ...CHART_DEFAULT_METRICS, barRadius },
    );
    const paths = drawn.marks.filter(
      (mark): mark is PathMark => mark.kind === "path",
    );
    expect(paths.length).toBeGreaterThan(5);
    return paths.some((mark) => /[AQC]/.test(mark.d));
  };

  it("테마 모서리 0 이면 직각, 0 보다 크면 둥글다", () => {
    expect(corner(0)).toBe(false);
    expect(corner(4)).toBe(true);
  });
});

describe("ADR-352 누적 막대의 값 끝 선 — 끝 모양은 평평하다", () => {
  const props: Partial<ChartProps> = {
    chartType: "bar",
    stackType: "stacked",
    color: "series",
  };

  it("scene 의 값 끝 선 표식이 butt 를 싣고, Canvas 도형도 butt 다 (DOM 막대 host 와 같은 끝)", () => {
    const drawn = scene(props);
    const ends = drawn.marks.filter(
      (mark): mark is PathMark =>
        mark.kind === "path" && mark.strokeSeries !== undefined,
    );
    expect(ends.length).toBeGreaterThan(0);
    for (const mark of ends) expect(mark.strokeCap).toBe("butt");
    const shapes = SKIA_PRIMITIVES.chart_scene!({
      props: {
        ...CHART_DEFAULT_PROPS,
        ...props,
        data: ROWS,
        _containerWidth: SIZE.width,
        _containerHeight: SIZE.height,
      },
      size: { height: SIZE.height } as never,
      visual: undefined,
      paint: {} as never,
      style: undefined,
    })!;
    const strokes = shapes.filter(
      (shape) => shape.type === "path" && shape.stroke !== undefined,
    );
    expect(strokes.length).toBe(ends.length);
    for (const shape of strokes)
      expect((shape as { strokeCap?: string }).strokeCap).toBe("butt");
  });
});
