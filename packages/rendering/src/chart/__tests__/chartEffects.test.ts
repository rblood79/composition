/**
 * 막대 · 면 · 선 효과 (reaviz `Stripes` · `Glow` — 사용자 결정 2026-11-30). scene 이 효과를 시리즈 마크에 싣고
 * (`withChartEffects`), Skia primitive 가 그것을 PathShape 의 `fillPattern` · `glow` 로 넘긴다 — 면은 채우기에
 * 빗금, 위 경계선에 번짐. 빗금 자리 (`chartStripeLines`) 는 DOM 의 SVG pattern 과 같은 격자다.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { loadChartFamily } from "../families/registry";
import { SKIA_PRIMITIVES } from "../../renderers/skiaPrimitives";
import { CHART_DEFAULT_PROPS, computeChartScene } from "../computeChartScene";
import {
  CHART_GLOW_SIGMA,
  chartGlow,
  chartGlowPad,
  CHART_STRIPE_SPACING,
  CHART_STRIPE_WIDTH,
  chartStripeLines,
} from "../marks/effects";
import type { ChartProps, ChartRow, Mark } from "../types";

const ROWS: ChartRow[] = [
  { category: "Mon", value: 12, series: "A" },
  { category: "Tue", value: -8, series: "A" },
  { category: "Wed", value: 18, series: "A" },
  { category: "Mon", value: 5, series: "B" },
  { category: "Tue", value: 9, series: "B" },
  { category: "Wed", value: 4, series: "B" },
];
const SIZE = { width: 480, height: 270 };
const props = (patch: Partial<ChartProps>): ChartProps => ({
  ...CHART_DEFAULT_PROPS,
  color: "series",
  ...patch,
});

/** reaviz `Glow` 기본 — σ `CHART_GLOW_SIGMA` · 자리 0 · 불투명도 1. */
const GLOW_DEFAULT = { sigma: CHART_GLOW_SIGMA, dx: 0, dy: 0, opacity: 1 };

// (주석의 그림은 주석을 단 차트만 받는 묶음이다.)
beforeAll(async () => {
  await loadChartFamily("look");
});

describe("scene — 효과는 시리즈 마크에만", () => {
  it("막대: 빗금 · 번짐이 gradient 막대 전부에, 끄면 어디에도 없다", () => {
    const on = computeChartScene(
      props({
        chartType: "bar",
        fillPattern: "stripes",
        glow: true,
        showValueLabels: true,
      }),
      ROWS,
      SIZE,
    );
    const rects = on.marks.filter(
      (m): m is Extract<Mark, { kind: "rect" }> => m.kind === "rect",
    );
    expect(rects.length).toBe(6);
    for (const r of rects) {
      expect(r.fillPattern).toBe("stripes");
      expect(r.glow).toBe(true);
    }
    // 값 라벨 · 격자는 그대로.
    for (const m of on.marks)
      if (m.kind === "text") expect(m).not.toHaveProperty("glow");
    const off = computeChartScene(props({ chartType: "bar" }), ROWS, SIZE);
    for (const m of off.marks) {
      expect(m).not.toHaveProperty("fillPattern");
      expect(m).not.toHaveProperty("glow");
    }
  });

  it("면: 채우기에 빗금 · 위 경계선에 번짐 / 선: 번짐만", () => {
    const area = computeChartScene(
      props({ chartType: "area", fillPattern: "stripes", glow: true }),
      ROWS,
      SIZE,
    );
    const fills = area.marks.filter(
      (m): m is Extract<Mark, { kind: "path" }> =>
        m.kind === "path" && m.fillGradient !== undefined,
    );
    expect(fills).toHaveLength(2);
    for (const f of fills) {
      expect(f.fillPattern).toBe("stripes");
      expect(f.glow).toBe(true);
    }
    const line = computeChartScene(
      props({ chartType: "line", fillPattern: "stripes", glow: true }),
      ROWS,
      SIZE,
    );
    const strokes = line.marks.filter(
      (m): m is Extract<Mark, { kind: "path" }> =>
        m.kind === "path" && m.strokeSeries !== undefined,
    );
    expect(strokes).toHaveLength(2);
    for (const s of strokes) {
      expect(s.glow).toBe(true);
      expect(s).not.toHaveProperty("fillPattern");
    }
  });
});

describe("나눠 칠한 시리즈 (예측 주석) 도 효과를 싣는다", () => {
  it("선 + 예측 — 시리즈 선 조각 (실선 · 파선) 모두 번짐", () => {
    const scene = computeChartScene(
      props({
        chartType: "line",
        glow: true,
        annotations: [{ type: "forecast", x: "Tue" }],
      }),
      ROWS,
      SIZE,
    );
    const lines = scene.marks.filter(
      (m): m is Extract<Mark, { kind: "path" }> =>
        m.kind === "path" &&
        m.role === undefined &&
        (m.strokeSeries !== undefined || m.strokePaint !== undefined),
    );
    // 시리즈 2 × (예측 앞 · 뒤) — 나눠 칠한 선이 시리즈 path 를 대신한다.
    expect(lines.length).toBeGreaterThanOrEqual(4);
    expect(lines.some((m) => m.dash !== undefined)).toBe(true);
    for (const m of lines) expect(m.glow).toBe(true);
  });

  it("면 + 예측 — 나눠 칠한 채우기에 빗금", () => {
    const scene = computeChartScene(
      props({
        chartType: "area",
        fillPattern: "stripes",
        annotations: [{ type: "forecast", x: "Tue" }],
      }),
      ROWS,
      SIZE,
    );
    const fills = scene.marks.filter(
      (m): m is Extract<Mark, { kind: "path" }> =>
        m.kind === "path" && m.fillGradient !== undefined,
    );
    expect(fills.length).toBeGreaterThanOrEqual(2);
    for (const f of fills) expect(f.fillPattern).toBe("stripes");
  });
});

describe("Skia — PathShape 의 빗금 · 번짐", () => {
  const draw = (patch: Partial<ChartProps>) =>
    SKIA_PRIMITIVES.chart_scene!({
      props: {
        ...props(patch),
        data: ROWS,
        _containerWidth: SIZE.width,
        _containerHeight: SIZE.height,
        _chartRule: {
          series: ["{color.a}", "{color.b}"],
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

  it("막대 path 에 fillPattern · glow (번짐 px = CHART_GLOW_SIGMA)", () => {
    const bars = draw({
      chartType: "bar",
      fillPattern: "stripes",
      glow: true,
    }).filter((s) => s.type === "path" && s.fillGradient);
    expect(bars).toHaveLength(6);
    for (const b of bars) {
      expect(b.fillPattern).toBe("stripes");
      expect(b.glow).toEqual(GLOW_DEFAULT);
    }
  });

  // 5단계 D5b — 번짐 세기 · 자리 · 불투명도 (reaviz `Glow` `blur` · `x` · `y` · `opacity`).
  it("번짐 값 — glowBlur · glowX · glowY · glowOpacity 가 shape 에, 노드 extent 는 3σ + 자리만큼 넓다", () => {
    const shapes = draw({
      chartType: "bar",
      glow: true,
      glowBlur: 8,
      glowX: 3,
      glowY: -4,
      glowOpacity: 40,
    }).filter((s) => s.type === "path" && s.fillGradient);
    expect(shapes).toHaveLength(6);
    for (const b of shapes)
      expect(b.glow).toEqual({ sigma: 8, dx: 3, dy: -4, opacity: 0.4 });
    const plain = draw({ chartType: "bar", glow: true }).filter(
      (s) => s.type === "path" && s.fillGradient,
    );
    // 같은 막대의 extent 차이 = (8 · 3 + 4) − 5 · 3 = 13.
    expect(
      (shapes[0].width as number) - (plain[0].width as number),
    ).toBeCloseTo(13, 5);
  });

  it("chartGlow — 기본 reaviz (5 · 0 · 0 · 1), 범위를 자른다", () => {
    expect(chartGlow({})).toEqual(GLOW_DEFAULT);
    expect(
      chartGlow({ glowBlur: 99, glowX: -50, glowY: 50, glowOpacity: 150 }),
    ).toEqual({ sigma: 20, dx: -20, dy: 20, opacity: 1 });
    expect(chartGlowPad({ sigma: 4, dx: -6, dy: 2, opacity: 1 })).toBe(18);
  });

  it("면은 채우기 shape 에 빗금만, 위 경계선 shape 에 번짐만", () => {
    const paths = draw({
      chartType: "area",
      fillPattern: "stripes",
      glow: true,
    }).filter((s) => s.type === "path");
    const fills = paths.filter((s) => s.fillGradient);
    const strokes = paths.filter((s) => s.stroke && !s.fill);
    expect(fills).toHaveLength(2);
    expect(strokes.length).toBeGreaterThanOrEqual(2);
    for (const f of fills) {
      expect(f.fillPattern).toBe("stripes");
      expect(f).not.toHaveProperty("glow");
    }
    for (const s of strokes.slice(0, 2)) {
      expect(s.glow).toEqual(GLOW_DEFAULT);
      expect(s).not.toHaveProperty("fillPattern");
    }
  });
});

describe("chartStripeLines — SVG pattern 과 같은 격자", () => {
  it("모든 선이 (x + y) / √2 ≡ 폭 / 2 (mod 간격) 이고 상자를 위아래로 덮는다", () => {
    const box = { x: 13, y: 7, w: 40, h: 25 };
    const lines = chartStripeLines(box);
    expect(lines.length).toBeGreaterThan(0);
    for (const [x1, y1, x2, y2] of lines) {
      const c = (x1 + y1) / Math.SQRT2;
      expect(Math.abs((x2 + y2) / Math.SQRT2 - c)).toBeLessThan(1e-9);
      const phase =
        (((c - CHART_STRIPE_WIDTH / 2) % CHART_STRIPE_SPACING) +
          CHART_STRIPE_SPACING) %
        CHART_STRIPE_SPACING;
      expect(Math.min(phase, CHART_STRIPE_SPACING - phase)).toBeLessThan(1e-6);
      expect(y1).toBeLessThan(box.y);
      expect(y2).toBeGreaterThan(box.y + box.h);
    }
    // 상자의 네 모서리를 지나는 c 가 모두 선 범위 안.
    const cs = lines.map(([x, y]) => x + y);
    expect(Math.min(...cs)).toBeLessThanOrEqual(box.x + box.y);
    expect(Math.max(...cs)).toBeGreaterThanOrEqual(
      box.x + box.w + box.y + box.h,
    );
  });
});
