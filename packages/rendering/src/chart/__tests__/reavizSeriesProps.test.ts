/**
 * reaviz 프로퍼티 대응 — 시리즈 종류 (2026-12-01, 사용자 「누락된 reaviz prop 추가」). scene 이 prop 을 읽어 그림이
 * 바뀌는지와 그 값을 잰다. DOM (Recharts) 쪽은 같은 함수를 부른다 (`chartBarStyle` · `chartBarSlots` · `barRectPath` ·
 * `chartPieShape` · `roundedSlicePath` · `withChartPropMetrics`) — 브라우저 대조는 `reavizSeriesProps.browser.test.tsx`.
 */
import { describe, expect, it } from "vitest";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  withChartPropMetrics,
} from "../computeChartScene";
import {
  CHART_GUIDE_BAR_OPACITY,
  barRectPath,
  chartBarPadding,
  chartBarSlots,
  chartBarStyle,
} from "../marks/bar";
import { chartPieShape, pieSliceOuter } from "../marks/pie";
import type { ChartProps, ChartRow, ChartScene, Mark } from "../types";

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
const bars = (s: ChartScene) =>
  s.marks.filter((m) => m.kind === "rect" && m.fillGradient) as RectMark[];
const paths = (s: ChartScene) =>
  s.marks.filter((m) => m.kind === "path") as PathMark[];

describe("bar — reaviz Bar · BarSeries · BarLabel", () => {
  it("기본값 = 그전 그림 (모서리 0 · 틈 10 % · 묶음 안 틈 0 · 배경 · 끝 선 없음 · 글자 위)", () => {
    expect(chartBarStyle({}, { barRadius: 0 })).toEqual({
      radius: 0,
      gap: 0,
      guide: false,
      rangeLines: false,
      rangeLineWidth: 1,
      rangeLinePosition: "top",
      labelPosition: "top",
      minHeight: 0,
      corners: 0,
      // ADR-352 Phase 1-B — 미지정은 세로 명암 그대로 (`shapeGradient: false` 일 때만 균일 채움).
      uniformFill: false,
    });
    expect(chartBarPadding({ chartType: "bar" })).toBeCloseTo(0.1, 10);
    // 막대가 아닌 종류는 barPadding 을 읽지 않는다.
    expect(chartBarPadding({ chartType: "line", barPadding: 50 })).toBe(0.1);
    expect(barRectPath(1, 2, 3, 4)).toBe("M 1,2 h 3 v 4 h -3 Z");
  });
  it("barRadius — 막대 mark 에 모서리 · 상자 path 가 둥근 모서리 (폭 · 높이 반이 상한)", () => {
    const b = bars(scene({ chartType: "bar", barRadius: 6 }));
    expect(b.length).toBe(6);
    expect(b.every((m) => m.radius === 6)).toBe(true);
    expect(barRectPath(0, 0, 10, 40, 6)).toMatch(/a 5,5 /);
    expect(barRectPath(0, 0, 10, 40, 0)).not.toMatch(/a /);
    // 음수 높이 (Recharts 음수 막대) 도 같은 상자.
    expect(barRectPath(0, 40, 10, -40, 3)).toBe(barRectPath(0, 0, 10, 40, 3));
  });
  it("barPadding — 범주 사이 틈이 넓으면 막대가 좁다", () => {
    const base = bars(scene({ chartType: "bar" }));
    const wide = bars(scene({ chartType: "bar", barPadding: 50 }));
    expect(wide[0].w).toBeLessThan(base[0].w);
    // 칸 가운데는 그대로.
    expect(wide[0].x + wide[0].w).toBeLessThanOrEqual(
      base[0].x + base[0].w * 2,
    );
  });
  it("barGap — 나란히 막대 사이 틈 (Recharts barGap 과 같은 분배) · 너무 좁으면 버린다", () => {
    expect(chartBarSlots(100, 2, 10)).toEqual({ size: 45, gap: 10 });
    expect(chartBarSlots(10, 4, 5)).toEqual({ size: 2.5, gap: 0 });
    const b = bars(scene({ chartType: "bar", barGap: 6 }));
    const mon = b.slice(0, 2).sort((p, q) => p.x - q.x);
    expect(mon[1].x - (mon[0].x + mon[0].w)).toBeCloseTo(6, 1);
  });
  it("guideBar — 가리킨 범주에만 (reaviz `GuideBar` `active`, 2026-12-01) — hover 없는 Canvas scene 에는 없다", () => {
    const s = scene({ chartType: "bar", guideBar: true });
    expect(paths(s).filter((m) => m.fillRole === "grid")).toHaveLength(0);
    expect(CHART_GUIDE_BAR_OPACITY).toBe(0.15);
  });
  it("rangeLines — 값 끝 선 (막대 색 · 나란히 1px · 누적 3px)", () => {
    const s = scene({ chartType: "bar", rangeLines: true });
    const lines = paths(s).filter((m) => m.strokeSeries !== undefined);
    expect(lines).toHaveLength(6);
    expect(lines.every((m) => m.strokeWidth === 1)).toBe(true);
    // 세로 양수 막대의 끝 = 막대 위 변 안쪽 띠 (reaviz `RangeLines` — 두께 1 의 가운데 = 위 변 + 0.5, 3단계 D3a).
    const b = bars(s)[0];
    expect(lines[0].d).toBe(
      `M ${b.x} ${b.y + 0.5} L ${b.x + b.w} ${b.y + 0.5}`,
    );
    const st = paths(
      scene({ chartType: "bar", stackType: "stacked", rangeLines: true }),
    ).filter((m) => m.strokeSeries !== undefined);
    expect(st.every((m) => m.strokeWidth === 3)).toBe(true);
  });
  it("valueLabelPosition — center 는 막대 가운데, bottom 은 바닥선 쪽 안", () => {
    const at = (position: "top" | "center" | "bottom") => {
      const s = scene({
        chartType: "bar",
        showValueLabels: true,
        valueLabelPosition: position,
      });
      const b = bars(s).find((m) => m.h > 60)!;
      const label = s.marks.find(
        (m) =>
          m.kind === "text" &&
          m.role === "value" &&
          Math.abs(m.x - (b.x + b.w / 2)) < 1,
      ) as Extract<Mark, { kind: "text" }>;
      return { b, label };
    };
    const top = at("top");
    expect(top.label.y).toBeLessThan(top.b.y);
    const center = at("center");
    expect(center.label.y).toBeCloseTo(center.b.y + center.b.h / 2, 1);
    const bottom = at("bottom");
    expect(bottom.label.y).toBeCloseTo(bottom.b.y + bottom.b.h - 2, 1);
  });
});

describe("pie — reaviz PieArcSeries", () => {
  const single = ROWS.filter((r) => r.series === "A");
  const slices = (s: ChartScene) =>
    paths(s).filter((m) => m.fillSeries !== undefined);
  it("padAngle — 조각 사이 틈 (Recharts paddingAngle 분배: 조각 수만큼 빼고 나눔)", () => {
    const s = scene({ chartType: "pie", padAngle: 6 }, single);
    const plain = scene({ chartType: "pie" }, single);
    expect(slices(s).map((m) => m.d)).not.toEqual(
      slices(plain).map((m) => m.d),
    );
    expect(chartPieShape({ padAngle: 6 }).padAngle).toBe(6);
    expect(chartPieShape({ padAngle: 99 }).padAngle).toBe(20);
  });
  it("cornerRadius — 조각마다 둥근 모서리 호 (A r r)", () => {
    const s = scene({ chartType: "pie", cornerRadius: 5, padAngle: 2 }, single);
    for (const m of slices(s)) expect(m.d).toMatch(/A 5 5 /);
  });
  it("explode — 조각 바깥 반지름 ∝ 값 (가장 큰 값 = 원 반지름)", () => {
    expect(pieSliceOuter(100, 0, 15, 30, true)).toBe(50);
    expect(pieSliceOuter(100, 40, 15, 30, true)).toBe(70);
    expect(pieSliceOuter(100, 0, 15, 30, false)).toBe(100);
    const plain = slices(scene({ chartType: "pie" }, single));
    const ex = slices(scene({ chartType: "pie", explode: true }, single));
    expect(ex.map((m) => m.d)).not.toEqual(plain.map((m) => m.d));
  });
});

describe("line · area · scatter — reaviz Line · ScatterPoint", () => {
  it("lineWidth — 시리즈 선 두께 (rule 값 대신) · 값 없으면 같은 metrics 객체", () => {
    expect(
      withChartPropMetrics(CHART_DEFAULT_METRICS, {
        chartType: "line",
      }),
    ).toBe(CHART_DEFAULT_METRICS);
    const s = scene({ chartType: "line", lineWidth: 1.5 });
    const lines = paths(s).filter((m) => m.strokeSeries !== undefined);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((m) => m.strokeWidth === 1.5)).toBe(true);
    expect(
      withChartPropMetrics(CHART_DEFAULT_METRICS, {
        chartType: "area",
        lineWidth: 99,
      }).lineWidth,
    ).toBe(12);
  });
  const scatterRows: ChartRow[] = [
    { category: 1, value: 12, series: "A" },
    { category: 2, value: 20, series: "A" },
    { category: 3, value: 8, series: "A" },
  ];
  it("scatter dotRadius · glow — 점 반지름 · 번짐 (beeswarm 과 같은 키는 산점도만 metrics 로)", () => {
    const dots = (s: ChartScene) =>
      paths(s).filter((m) => m.fillSeries !== undefined);
    const base = dots(scene({ chartType: "scatter" }, scatterRows));
    const big = dots(
      scene({ chartType: "scatter", dotRadius: 9 }, scatterRows),
    );
    expect(big[0].d).not.toBe(base[0].d);
    expect(big[0].d).toMatch(/9/);
    const glow = dots(scene({ chartType: "scatter", glow: true }, scatterRows));
    expect(glow.every((m) => m.glow === true)).toBe(true);
    expect(base.some((m) => m.glow)).toBe(false);
    // 산점도가 아니면 dotRadius 가 metrics 를 바꾸지 않는다.
    expect(
      withChartPropMetrics(CHART_DEFAULT_METRICS, {
        chartType: "line",
        dotRadius: 9,
      }),
    ).toBe(CHART_DEFAULT_METRICS);
  });
});
