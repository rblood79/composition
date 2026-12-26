/**
 * reaviz 옵션 5단계 D6 (사용자 「Radial Bar 새 종류」 2026-12-02) — `radialColumn` = reaviz `RadialBarChart`: 범주 =
 * 원 둘레 칸, 값 = 안 반지름에서 바깥으로 뻗는 막대. 기하는 reaviz `RadialBar` `getArc` 를 손으로 계산한 리터럴로 둔다.
 */
import { beforeAll, describe, expect, it } from "vitest";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { getChartDescriptor } from "../authoring";
import { categoryFamily } from "../families/category";
import {
  RADIAL_GUIDE_OPACITY,
  radialColumnPath,
  radialColumnWindows,
} from "../families/category/radial";
import { loadChartFamily } from "../families/registry";
import { resolveChartPresentation } from "../presentation";
import { SKIA_PRIMITIVES } from "../../renderers/skiaPrimitives";
import type { ChartProps, ChartRow, ChartScene, PathMark } from "../types";

beforeAll(async () => {
  await loadChartFamily("category");
});

const SIZE = { width: 480, height: 400 };
const props = (patch: Partial<ChartProps> = {}): ChartProps =>
  ({
    ...CHART_DEFAULT_PROPS,
    ...getChartDescriptor("radialColumn").defaults,
    chartType: "radialColumn",
    ...categoryFamily.sampleProps("radialColumn"),
    // 가리킴 대상은 툴팁이 켜져야 싣는다 (`sceneOf` — binding 기본 true).
    showTooltip: true,
    ...patch,
  }) as ChartProps;
const scene = (
  patch: Partial<ChartProps> = {},
  rows: ChartRow[] = categoryFamily.sample("radialColumn"),
): ChartScene =>
  computeChartScene(props(patch), rows, SIZE, CHART_DEFAULT_METRICS);
const bars = (s: ChartScene) =>
  s.marks.filter(
    (m): m is PathMark => m.kind === "path" && m.brighten !== undefined,
  );
/** path 의 `A r r` 반지름 목록. */
const radii = (d: string) =>
  [...d.matchAll(/A (\S+) \S+ 0 0 [01]/g)].map((x) => Number(x[1]));

describe("D6 — 칸 각도 (reaviz scaleBand · scalePoint)", () => {
  it("한 바퀴 — 칸의 시작에서 한 칸 (360 / n), grouped 는 범주 각도를 가운데로", () => {
    expect(radialColumnWindows(4, { start: 0, end: 360 }, false)).toEqual([
      [0, 90],
      [90, 180],
      [180, 270],
      [270, 360],
    ]);
    expect(radialColumnWindows(4, { start: 0, end: 360 }, true)).toEqual([
      [-45, 45],
      [45, 135],
      [135, 225],
      [225, 315],
    ]);
  });

  it("반 바퀴 — scaleBand (reaviz 기본 축 type value): 칸 폭 180 / 4, grouped 도 옮기지 않는다", () => {
    const band = [
      [0, 45],
      [45, 90],
      [90, 135],
      [135, 180],
    ];
    expect(radialColumnWindows(4, { start: 0, end: 180 }, false)).toEqual(band);
    expect(radialColumnWindows(4, { start: 0, end: 180 }, true)).toEqual(band);
  });

  it("칸은 각도 범위 안에서 겹치지 않는다 (범주 수 · 범위 · 거꾸로 범위 · grouped 모두)", () => {
    for (const n of [1, 2, 3, 5, 8, 24])
      for (const [start, end] of [
        [0, 90],
        [30, 300],
        [90, 270],
        [0, 359],
        [180, 0],
        [300, 30],
        [360, 0],
      ])
        for (const grouped of [false, true]) {
          const lo = Math.min(start, end);
          const hi = Math.max(start, end);
          const w = radialColumnWindows(n, { start, end }, grouped);
          expect(w).toHaveLength(n);
          const sorted = [...w].sort((a, b) => a[0] - b[0]);
          sorted.forEach(([a0, a1], k) => {
            expect(a1).toBeGreaterThan(a0);
            // 한 바퀴는 원이 이어져 grouped 가 칸을 가운데로 옮겨도 된다 — 범위는 한 바퀴가 아닐 때만.
            if (hi - lo < 360) {
              expect(a0).toBeGreaterThanOrEqual(lo - 1e-9);
              expect(a1).toBeLessThanOrEqual(hi + 1e-9);
            }
            if (k > 0)
              expect(a0).toBeGreaterThanOrEqual(sorted[k - 1][1] - 1e-9);
          });
        }
  });

  it("한 바퀴 거꾸로 (360 → 0) — 반시계: 첫 범주가 360° 쪽 (d3 scaleBand range [2π, 0])", () => {
    expect(radialColumnWindows(4, { start: 360, end: 0 }, false)).toEqual([
      [270, 360],
      [180, 270],
      [90, 180],
      [0, 90],
    ]);
    // grouped 는 칸 시작 (작은 쪽 끝) 을 가운데로.
    expect(radialColumnWindows(4, { start: 360, end: 0 }, true)[0]).toEqual([
      225, 315,
    ]);
  });

  it("거꾸로 범위 (180 → 0) — 첫 범주가 180° 쪽, 칸은 [작은 각, 큰 각]", () => {
    expect(radialColumnWindows(4, { start: 180, end: 0 }, false)).toEqual([
      [135, 180],
      [90, 135],
      [45, 90],
      [0, 45],
    ]);
  });
});

describe("D6 — 막대 모양 (reaviz RadialBar getArc)", () => {
  it("바큇살 (기본) — 안 호 0 ~ 90°, 바깥 호는 안 호 길이 (5π) 만큼 가운데 22.5 ~ 67.5°", () => {
    expect(radialColumnPath(0, 0, 10, 20, 0, 90, false)).toEqual({
      d: "M 0 -10 A 10 10 0 0 1 10 0 L 18.48 -7.65 A 20 20 0 0 0 7.65 -18.48 Z",
      bbox: { x: 0, y: -18.48, w: 18.48, h: 18.48 },
    });
  });

  it("고리 조각 (curved) — d3 arc padAngle 0.01 · padRadius 10: 안 0.005, 바깥 asin(0.5 sin 0.005) 씩", () => {
    expect(radialColumnPath(0, 0, 10, 20, 0, 90, true).d).toBe(
      "M 0.05 -20 A 20 20 0 0 1 20 -0.05 L 10 -0.05 A 10 10 0 0 0 0.05 -10 Z",
    );
  });

  it("한 칸이 한 바퀴여도 그린다 (호를 반 바퀴씩)", () => {
    const { d } = radialColumnPath(0, 0, 10, 20, 0, 360, true);
    expect(radii(d)).toEqual([20, 20, 10, 10]);
  });
});

describe("D6 — scene", () => {
  it("범주마다 막대 하나, 안 반지름 10px 에서 시작, 가장 큰 값이 원 끝까지", () => {
    const s = scene();
    const b = bars(s);
    expect(b).toHaveLength(8);
    const { cx, cy, r1 } = s.targets![0].arc!;
    // 첫 범주 (12 시 칸의 시작) — 안 호의 시작 점 = 중심 위 10px.
    expect(b[0].d.startsWith(`M ${cx} ${cy - 10} A 10 10`)).toBe(true);
    // Phishing 42 = 가장 큰 값 → 바깥 호 반지름 = 원 반지름.
    expect(radii(b[0].d)).toEqual([10, r1]);
    expect(b.every((m) => radii(m.d)[1] <= r1)).toBe(true);
    expect(s.diagnostics?.some((d) => d.severity === "error") ?? false).toBe(
      false,
    );
  });

  it("gradient 기본 켬 (중심 0.3 → 막대 길이의 80 % 에서 1), 끄면 단색", () => {
    const s = scene();
    const { cx, cy } = s.targets![0].arc!;
    for (const m of bars(s)) {
      const [r0, r1] = radii(m.d);
      const g = m.fillGradient!;
      expect(g).toMatchObject({ shape: "radial", x1: cx, y1: cy, y2: cy });
      expect(g.x2 - cx).toBeCloseTo(r1, 1);
      expect(g.stops.map((p) => p.opacity)).toEqual([0.3, 1]);
      expect(g.stops[0].offset).toBeCloseTo(r0 / r1, 1);
      expect(g.stops[1].offset).toBeCloseTo((r0 + (r1 - r0) * 0.8) / r1, 1);
    }
    expect(
      bars(scene({ shapeGradient: false })).some((m) => m.fillGradient),
    ).toBe(false);
  });

  it("가리킴 — 칸 부채꼴 대상, 막대 밝힘, 값 끝까지의 안내 막대 0.2 (끄면 없음)", () => {
    const s = scene();
    expect(s.targets).toHaveLength(8);
    const t = s.targets![0];
    expect(t.arc).toMatchObject({ r0: 0, a0: 0, a1: Math.PI / 4 });
    expect(t.guideBar?.opacity).toBe(RADIAL_GUIDE_OPACITY);
    expect(radii(t.guideBar!.d)).toEqual([10, t.arc!.r1]);
    expect(bars(s)[0].brighten).toEqual(["cat-0"]);
    expect(scene({ guideBar: false }).targets!.every((x) => !x.guideBar)).toBe(
      true,
    );
  });

  it("curvedBars — 고리 조각 (바깥 호가 칸 폭 거의 전체)", () => {
    const plain = bars(scene())[0];
    const curved = bars(scene({ curvedBars: true }))[0];
    expect(curved.d).not.toBe(plain.d);
    expect(curved.bbox.w).toBeGreaterThan(plain.bbox.w);
  });

  it("안 반지름 50 % · 각도 0 ~ 180", () => {
    const s = scene({ innerRadius: 50, startAngle: 0, endAngle: 180 });
    const r1 = s.targets![0].arc!.r1;
    expect(radii(bars(s)[0].d)[0]).toBeCloseTo(r1 / 2, 1);
    expect(s.targets!.at(-1)!.arc!.a1).toBeCloseTo(Math.PI, 9);
  });

  it("거꾸로 범위 (180 → 0) — 둥근 막대도 그리고, 가리킴 부채꼴은 a0 < a1", () => {
    const s = scene({ startAngle: 180, endAngle: 0, curvedBars: true });
    const b = bars(s);
    expect(b).toHaveLength(8);
    // 바깥 호가 막대 값의 반지름 (사라진 막대는 두 호가 한 점으로 접힌다).
    expect(b.every((m) => m.bbox.w > 1 && m.bbox.h > 1)).toBe(true);
    expect(s.targets!.every((t) => t.arc!.a0 < t.arc!.a1)).toBe(true);
  });

  it("시리즈 둘 — grouped: 범주 × 시리즈 막대, 범례 2", () => {
    const rows: ChartRow[] = ["A", "B", "C"].flatMap((threat, k) => [
      { threat, team: "Red", alerts: 10 + k },
      { threat, team: "Blue", alerts: 20 - k },
    ]);
    const s = scene({ color: "team", showLegend: true }, rows);
    expect(bars(s)).toHaveLength(6);
    expect(new Set(bars(s).map((m) => m.fillSeries)).size).toBe(2);
    expect(s.legend?.items).toHaveLength(2);
    // 첫 범주 칸은 12 시를 가운데로 (−60 ~ 60°) — 두 시리즈가 반씩.
    expect(s.targets![0].arc).toMatchObject({
      a0: (-60 * Math.PI) / 180,
      a1: (60 * Math.PI) / 180,
    });
  });

  it("기준선 — 값 반지름의 원 (지원 종류, 경고 없음)", () => {
    const s = scene({ referenceLines: [{ value: 30, label: "Goal" }] });
    expect(
      s.marks.some((m) => m.kind === "path" && m.role === "reference"),
    ).toBe(true);
    expect(
      resolveChartPresentation(
        props({ referenceLines: [{ value: 30 }] }),
        8,
      ).diagnostics.map((d) => d.code),
    ).not.toContain("referenceLines.unsupportedChartType");
  });
});

describe("D6 — Skia shape", () => {
  it("막대 path 에 fillGradient", () => {
    const shapes = SKIA_PRIMITIVES.chart_scene!({
      props: {
        ...props(),
        data: categoryFamily.sample("radialColumn"),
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
    expect(
      shapes.filter((s) => s.type === "path" && s.fillGradient),
    ).toHaveLength(8);
  });
});
