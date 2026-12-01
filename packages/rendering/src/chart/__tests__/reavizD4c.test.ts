/**
 * reaviz 옵션 4단계 D4c (사용자 2026-12-01 「기본값과 옵션까지 둘다」) — Radial Area (`RadialAreaChart` `startAngle` ·
 * `endAngle` · `innerRadius`, `RadialAreaSeries` `area` · `line` · `symbols` · `valueMarkers`, `RadialLine` `strokeWidth`)
 * 와 Radial Scatter (`innerRadius` · `RadialScatterPoint` `size` · `valueMarkers`). 기대값은 리터럴로 둔다.
 */
import { beforeAll, describe, expect, it } from "vitest";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { getChartDescriptor } from "../authoring";
import { categoryFamily } from "../families/category";
import { radialAngles } from "../families/category/radial";
import { loadChartFamily } from "../families/registry";
import type { ChartProps, ChartScene, FamilyChartType, Mark } from "../types";

type PathMark = Extract<Mark, { kind: "path" }>;
type TextMark = Extract<Mark, { kind: "text" }>;

beforeAll(async () => {
  await loadChartFamily("category");
});

const SIZE = { width: 480, height: 360 };
const scene = (
  type: FamilyChartType,
  patch: Partial<ChartProps> = {},
): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor(type).defaults,
      chartType: type,
      ...categoryFamily.sampleProps(type),
      showTooltip: true,
      ...patch,
    } as ChartProps,
    categoryFamily.sample(type),
    SIZE,
    CHART_DEFAULT_METRICS,
  );
const area = (patch: Partial<ChartProps> = {}) => scene("radialArea", patch);
const scatter = (patch: Partial<ChartProps> = {}) =>
  scene("radialScatter", patch);
/** 데이터 면 · 선 (격자 · 기준선 · 점이 아닌 path). */
const curves = (s: ChartScene) =>
  s.marks.filter(
    (m) =>
      m.kind === "path" &&
      m.role === undefined &&
      !(m.bbox && m.bbox.w <= 20 && m.bbox.h <= 20),
  ) as PathMark[];
const dots = (s: ChartScene) =>
  s.marks.filter(
    (m) =>
      m.kind === "path" &&
      m.role === undefined &&
      m.fillOpacity === 1 &&
      m.bbox !== undefined &&
      m.bbox.w <= 20,
  ) as PathMark[];
const centreOf = (s: ChartScene) => {
  const arc = s.targets!.find((t) => t.arc)?.arc;
  if (arc) return { x: arc.cx, y: arc.cy, outer: arc.r1 };
  return null;
};
const references = (s: ChartScene) =>
  s.marks.filter(
    (m) => m.kind === "path" && m.role === "reference",
  ) as PathMark[];

describe("D4c — 범주 각도 (reaviz getXScale)", () => {
  it("한 바퀴 = band 시작 · 아니면 point 양 끝 · 하나면 가운데", () => {
    const full = radialAngles(4, { start: 0, end: 360 });
    expect([0, 1, 2, 3].map(full.angleOf)).toEqual([0, 90, 180, 270]);
    expect(full.step).toBe(90);
    const half = radialAngles(3, { start: 90, end: 270 });
    expect([0, 1, 2].map(half.angleOf)).toEqual([90, 180, 270]);
    expect(radialAngles(1, { start: 0, end: 180 }).angleOf(0)).toBe(90);
  });

  it("Radial Area 시작 90 · 끝 270 — 첫 범주 툴팁 자리가 3 시, 칸 폭 = 이웃 간격", () => {
    const s = area({ startAngle: 90, endAngle: 270 });
    const c = centreOf(s)!;
    const first = s.targets![0];
    expect(first.x).toBeGreaterThan(c.x + c.outer - 1);
    expect(first.y).toBeCloseTo(c.y, 0);
    const n = s.targets!.length;
    const step = (180 / (n - 1)) * (Math.PI / 180);
    expect(first.arc!.a1 - first.arc!.a0).toBeCloseTo(step, 6);
  });
});

describe("D4c — Radial Area 면 · 선 · 두께 · 점", () => {
  it("기본 = 면 + 선 2px", () => {
    const c = curves(area());
    expect(c.length).toBeGreaterThan(0);
    expect(c.every((m) => m.fillSeries !== undefined)).toBe(true);
    expect(c.every((m) => m.strokeWidth === 2)).toBe(true);
  });

  it("fillArea false = 선만 · showLine false = 면만 · 둘 다 끄면 없음", () => {
    const lines = curves(area({ fillArea: false }));
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((m) => m.fillSeries === undefined)).toBe(true);
    expect(lines.every((m) => m.strokeSeries !== undefined)).toBe(true);
    const fills = curves(area({ showLine: false }));
    expect(fills.every((m) => m.strokeSeries === undefined)).toBe(true);
    expect(fills.every((m) => m.fillSeries !== undefined)).toBe(true);
    expect(curves(area({ fillArea: false, showLine: false }))).toEqual([]);
  });

  it("lineWidth 5", () => {
    expect(
      curves(area({ lineWidth: 5 })).every((m) => m.strokeWidth === 5),
    ).toBe(true);
  });

  it("showDots — 범주 × 시리즈 점 (반지름 3) · dotPosition first 면 시리즈마다 하나", () => {
    const s = area({ showDots: true });
    const n = s.targets!.length;
    const series = curves(s).length;
    expect(dots(s)).toHaveLength(n * series);
    expect(dots(s).every((m) => m.bbox!.w === 6)).toBe(true);
    expect(dots(area({ showDots: true, dotPosition: "first" }))).toHaveLength(
      series,
    );
    expect(dots(area())).toEqual([]);
  });

  it("innerRadius 50 — 값 점이 반지름의 반 안으로 들어오지 않는다", () => {
    const s = area({ innerRadius: 50, showDots: true });
    const c = centreOf(s)!;
    const r = dots(s).map((m) =>
      Math.hypot(m.bbox!.x + 3 - c.x, m.bbox!.y + 3 - c.y),
    );
    expect(Math.min(...r)).toBeGreaterThanOrEqual(c.outer / 2 - 0.05);
    const plain = area({ showDots: true });
    const c0 = centreOf(plain)!;
    const r0 = dots(plain).map((m) =>
      Math.hypot(m.bbox!.x + 3 - c0.x, m.bbox!.y + 3 - c0.y),
    );
    expect(Math.min(...r0)).toBeLessThan(Math.min(...r) - 1);
  });
});

describe("D4c — 기준선 (valueMarkers → referenceLines)", () => {
  it("Radial Area — 값 반지름의 원 + 이름표, 값이 범위 밖이면 범위를 넓힌다", () => {
    const s = area({
      referenceLines: [{ value: 1000, label: "Goal", lineType: "dashed" }],
    });
    const refs = references(s);
    expect(refs).toHaveLength(1);
    expect(refs[0].dash).toBeDefined();
    const c = centreOf(s)!;
    // 1000 이 가장 큰 값이면 바깥 원.
    expect(refs[0].bbox!.w / 2).toBeCloseTo(c.outer, 0);
    expect(
      s.marks.some((m) => m.kind === "text" && (m as TextMark).text === "Goal"),
    ).toBe(true);
  });

  it("Radial Scatter — 기준선 · 점 크기 · 안 반지름", () => {
    const s = scatter({
      referenceLines: [{ value: 0 }, { value: 50 }],
      dotRadius: 6,
    });
    expect(references(s).length).toBeGreaterThanOrEqual(1);
    const pts = s.marks.filter(
      (m) => m.kind === "path" && (m as PathMark).brighten,
    ) as PathMark[];
    expect(pts.every((m) => m.bbox!.w === 12)).toBe(true);
    expect(s.targets!.every((t) => t.dotR === 6)).toBe(true);
    const base = scatter();
    expect(
      (
        base.marks.find(
          (m) => m.kind === "path" && (m as PathMark).brighten,
        ) as PathMark
      ).bbox!.w,
    ).toBe(6);
  });

  it("Radial Scatter innerRadius 60 — 점이 바깥 반지름의 60 % 안으로 들어오지 않는다", () => {
    const s = scatter({ innerRadius: 60 });
    const rings = s.marks.filter(
      (m) => m.kind === "path" && m.role === "grid",
    ) as PathMark[];
    const outer = Math.max(...rings.map((m) => m.bbox!.w / 2));
    const cx = rings[0].bbox!.x + rings[0].bbox!.w / 2;
    const cy = rings[0].bbox!.y + rings[0].bbox!.h / 2;
    const pts = s.marks.filter(
      (m) => m.kind === "path" && (m as PathMark).brighten,
    ) as PathMark[];
    const r = pts.map((m) =>
      Math.hypot(m.bbox!.x + 3 - cx, m.bbox!.y + 3 - cy),
    );
    expect(Math.min(...r)).toBeGreaterThanOrEqual(outer * 0.6 - 0.05);
  });
});
