/**
 * ADR-352 Phase 1-C — 선 · 면의 진행축 끝 흐림 (`edgeFade`).
 *
 * 그림 영역의 진행축 두 끝에서 선과 채움이 투명으로 풀린다 (참조 line · area: 0 / 15 / 85 / 100 %). scene 은 계열
 * path 에 `fade` (두 점 + stop) 를 싣고 Canvas 는 칠 shader 에 곱하며 DOM 은 같은 stop 의 mask 를 씌운다 — 그래서 값은
 * 여기 (scene) 에서 고정한다. 미지정은 지금 그림이다 (`adr328Hc1` 의 이전 해시 대조).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { createChartInitialProps } from "../authoring";
import { loadChartFamily } from "../families/registry";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  resolveCategoryBand,
} from "../computeChartScene";
import { chartEdgeFade, gradientAlphaAt } from "../marks/gradientStops";
import { buildSeriesDecor } from "../marks/seriesDecor";
import { linearScale } from "../scales";
import { buildSeriesGrid } from "../series";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  PathFillGradient,
  PathMark,
} from "../types";

const SIZE = { width: 480, height: 280 };
const CATEGORIES = ["A", "B", "C", "D", "E", "F"];
const ROWS: ChartRow[] = CATEGORIES.flatMap((category, i) => [
  { category, value: 10 + i * 4, series: "u" },
  { category, value: 30 - i * 3, series: "v" },
]);
const PLOT = { x: 40, y: 20, w: 400, h: 200 };
const SPAN = CHART_DEFAULT_METRICS.edgeFade;

const scene = (props: Partial<ChartProps>, rows = ROWS): ChartScene =>
  computeChartScene(
    { ...CHART_DEFAULT_PROPS, color: "series", ...props },
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
  );
/** 계열 path (선 = `strokeSeries`, 면 = `fillSeries` + `strokeD`). 점은 `strokeD` · `strokeSeries` 가 없다. */
const seriesPaths = (drawn: ChartScene): PathMark[] =>
  drawn.marks.filter(
    (mark): mark is PathMark =>
      mark.kind === "path" && mark.strokeSeries !== undefined,
  );
const fade = (mode: ChartProps["edgeFade"], extra = {}) =>
  chartEdgeFade({
    edgeFade: mode,
    plot: PLOT,
    orientation: "vertical",
    points: 6,
    span: SPAN,
    minZone: CHART_DEFAULT_METRICS.minPointGap,
    ...extra,
  });

describe("ADR-352 끝 흐림 — stop 과 좌표", () => {
  it("both — 그림 영역 가로 두 끝에서 0 → 1 → 1 → 0 (구간 = rule 비율)", () => {
    const g = fade("both")!;
    expect([g.x1, g.y1, g.x2, g.y2]).toEqual([40, 20, 440, 20]);
    expect(g.stops).toEqual([
      { offset: 0, opacity: 0 },
      { offset: SPAN, opacity: 1 },
      { offset: 1 - SPAN, opacity: 1 },
      { offset: 1, opacity: 0 },
    ]);
    // 자리로 읽은 불투명도 — 왼쪽 끝 0, 구간 끝 1, 가운데 1, 오른쪽 끝 0.
    expect(gradientAlphaAt(g, 40, 100)).toBe(0);
    expect(gradientAlphaAt(g, 40 + 400 * SPAN, 100)).toBeCloseTo(1);
    expect(gradientAlphaAt(g, 40 + (400 * SPAN) / 2, 100)).toBeCloseTo(0.5);
    expect(gradientAlphaAt(g, 240, 100)).toBe(1);
    expect(gradientAlphaAt(g, 440, 100)).toBe(0);
  });

  it("start · end — 한쪽만 풀리고 반대쪽 끝은 그대로다", () => {
    const start = fade("start")!;
    expect(gradientAlphaAt(start, 40, 0)).toBe(0);
    expect(gradientAlphaAt(start, 440, 0)).toBe(1);
    const end = fade("end")!;
    expect(gradientAlphaAt(end, 40, 0)).toBe(1);
    expect(gradientAlphaAt(end, 440, 0)).toBe(0);
  });

  it("가로 차트 — 진행축이 세로라 위 · 아래 끝에서 풀린다", () => {
    const g = fade("both", { orientation: "horizontal" })!;
    expect([g.x1, g.y1, g.x2, g.y2]).toEqual([40, 20, 40, 220]);
  });

  it("흐리지 않는다 — 미지정 · none · 점 둘 이하 · 좁은 그림 영역 · 맞닿는 구간", () => {
    expect(fade(undefined)).toBeUndefined();
    expect(fade("none")).toBeUndefined();
    expect(fade("both", { points: 2 })).toBeUndefined();
    expect(fade("both", { points: 1 })).toBeUndefined();
    // 구간 (폭 × 비율) 이 최소 길이보다 짧다.
    expect(
      fade("both", { plot: { ...PLOT, w: 10 }, minZone: 3 }),
    ).toBeUndefined();
    expect(fade("both", { span: 0.5 })).toBeUndefined();
    expect(fade("both", { span: 0 })).toBeUndefined();
    // 한쪽만이면 절반을 넘는 구간도 그린다.
    expect(fade("start", { span: 0.6 })).toBeDefined();
  });
});

describe("ADR-352 끝 흐림 — scene 의 계열 path", () => {
  it("line — 모든 계열 선이 같은 fade 를 싣고, 미지정이면 키가 없다", () => {
    const off = seriesPaths(scene({ chartType: "line" }));
    expect(off).toHaveLength(2);
    for (const mark of off) expect("fade" in mark).toBe(false);

    const on = seriesPaths(scene({ chartType: "line", edgeFade: "both" }));
    expect(on).toHaveLength(2);
    expect(on[0]!.fade).toBeDefined();
    expect(on[1]!.fade).toEqual(on[0]!.fade);
    // 그림 영역 기준 — 선의 첫 점 · 마지막 점 (끝에서 끝까지) 이 stop 0 자리다.
    const g = on[0]!.fade as PathFillGradient;
    expect(g.x1).toBe(on[0]!.bbox.x);
    expect(g.x2).toBeCloseTo(on[0]!.bbox.x + on[0]!.bbox.w, 1);
    // 기하는 그대로다.
    expect(on.map((m) => m.d)).toEqual(off.map((m) => m.d));
  });

  it("area — 채움과 위 경계선이 한 표식이라 같이 흐려지고, 세로 명암 · 선 gradient 는 그대로 남는다", () => {
    const [mark] = seriesPaths(
      scene({ chartType: "area", edgeFade: "both", lineGradient: true }),
    );
    expect(mark!.fade).toBeDefined();
    expect(mark!.fillGradient).toBeDefined();
    expect(mark!.strokeGradient).toBeDefined();
    expect(mark!.strokeD).toBeDefined();
    // 채움 명암은 세로, 흐림은 가로 — 서로 다른 축이다.
    expect(mark!.fillGradient!.x1).toBe(mark!.fillGradient!.x2);
    expect(mark!.fade!.y1).toBe(mark!.fade!.y2);
  });

  it("점 · 값 글자는 흐려지지 않는다 (끝값이 남는다)", () => {
    const drawn = scene({
      chartType: "line",
      edgeFade: "both",
      showDots: true,
      showValueLabels: true,
    });
    const dots = drawn.marks.filter(
      (mark) =>
        mark.kind === "path" &&
        mark.fillSeries !== undefined &&
        mark.strokeSeries === undefined,
    ) as PathMark[];
    expect(dots.length).toBeGreaterThan(0);
    for (const dot of dots) expect(dot.fade).toBeUndefined();
    expect(drawn.marks.some((mark) => mark.kind === "text")).toBe(true);
  });

  it("점이 둘뿐이면 흐리지 않는다", () => {
    const two = ROWS.filter(
      (row) => row.category === "A" || row.category === "B",
    );
    const marks = seriesPaths(
      scene({ chartType: "line", edgeFade: "both" }, two),
    );
    expect(marks.length).toBeGreaterThan(0);
    for (const mark of marks) expect(mark.fade).toBeUndefined();
  });

  it("bar · scatter 는 읽지 않는다", () => {
    for (const chartType of ["bar", "scatter"] as const)
      expect(
        scene({ chartType, edgeFade: "both" }).marks.some(
          (mark) => mark.kind === "path" && mark.fade,
        ),
      ).toBe(false);
  });
});

describe("ADR-352 끝 흐림 — DOM 이 직접 만드는 계열 path (`buildSeriesDecor`)", () => {
  // DOM 은 선 gradient · 손익 색일 때 scene 의 path 를 받지 않고 같은 builder 로 다시 만든다 — 그 path 에도 같은 값.
  const decor = (props: Partial<ChartProps>, withFade: boolean) => {
    const full = { ...CHART_DEFAULT_PROPS, color: "series", ...props };
    const grid = buildSeriesGrid(ROWS, full, CHART_DEFAULT_METRICS.seriesCount);
    const { band } = resolveCategoryBand(
      undefined,
      grid,
      [PLOT.x, PLOT.x + PLOT.w],
      undefined,
      true,
      0,
    );
    const value = linearScale([0, 40], [PLOT.y + PLOT.h, PLOT.y]);
    return buildSeriesDecor({
      props: full,
      grid,
      band,
      value,
      plot: PLOT,
      stackMode: "none",
      timeScale: null,
      fontSize: 11,
      strokeWidth: 3,
      areaFill: CHART_DEFAULT_METRICS.areaFill,
      ...(withFade ? { fade: fade("both")! } : {}),
    });
  };

  it("선 gradient 로 직접 그리는 선에도 fade 가 실린다", () => {
    const series = decor({ chartType: "line", lineGradient: true }, true)
      .series as PathMark[];
    expect(series).toHaveLength(2);
    for (const mark of series) expect(mark.fade).toEqual(fade("both"));
    const plain = decor({ chartType: "line", lineGradient: true }, false)
      .series as PathMark[];
    for (const mark of plain) expect(mark.fade).toBeUndefined();
  });

  it("직접 그리는 면도 균일 채움 (`shapeGradient: false`) 을 scene 과 같이 읽는다", () => {
    const stops = (shapeGradient: boolean | undefined) =>
      (
        decor({ chartType: "area", lineGradient: true, shapeGradient }, false)
          .series as PathMark[]
      ).map((mark) => mark.fillGradient!.stops.map((stop) => stop.opacity));
    for (const opacities of stops(false))
      expect(new Set(opacities).size).toBe(1);
    for (const opacities of stops(undefined))
      expect(new Set(opacities).size).toBeGreaterThan(1);
  });
});

describe("ADR-352 끝 흐림 — 새 차트", () => {
  it("새 line · area 만 양끝 흐림으로 시작한다 (저장 키의 미지정은 흐림 없음)", () => {
    expect(createChartInitialProps("line").edgeFade).toBe("both");
    expect(createChartInitialProps("area").edgeFade).toBe("both");
    for (const type of ["bar", "scatter", "pie", "radar", "radial"] as const)
      expect("edgeFade" in createChartInitialProps(type)).toBe(false);
  });
});

describe("ADR-352 끝 흐림 — 레이어", () => {
  const rows: ChartRow[] = CATEGORIES.map((category, i) => ({
    category,
    value: 10 + i * 4,
    target: 30 - i,
    low: 2 + i,
  }));
  const layers = [
    { id: "l", type: "line", value: "target" },
    { id: "a", type: "area", value: "value" },
    { id: "r", type: "area", value: "target", valueLow: "low" },
  ] as ChartProps["layers"];
  /** 레이어가 그린 계열 path — 선 · 면 · 범위 띠 (점은 빠진다). */
  const drawn = (chartType: "line" | "area" | "bar", edgeFade?: "both") =>
    computeChartScene(
      { ...CHART_DEFAULT_PROPS, chartType, layers, edgeFade },
      rows,
      SIZE,
      CHART_DEFAULT_METRICS,
    ).marks.filter(
      (mark): mark is PathMark =>
        mark.kind === "path" &&
        (mark.strokeSeries !== undefined || mark.fillSeries !== undefined),
    );

  beforeAll(async () => {
    await loadChartFamily("category");
    await loadChartFamily("layers");
  });

  it.each(["line", "area"] as const)(
    "%s base — 레이어 선 · 면 · 범위 띠도 base 와 같은 stop",
    (chartType) => {
      const paths = drawn(chartType, "both");
      // base 1 + 레이어 3.
      expect(paths.length).toBeGreaterThanOrEqual(4);
      for (const mark of paths) expect(mark.fade).toEqual(paths[0]!.fade);
      expect(paths[0]!.fade).toBeDefined();
      for (const mark of drawn(chartType)) expect("fade" in mark).toBe(false);
    },
  );

  it("끝 흐림을 읽지 않는 base (bar) 의 레이어는 흐리지 않는다", () => {
    for (const mark of drawn("bar", "both")) expect("fade" in mark).toBe(false);
  });
});
