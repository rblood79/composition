/**
 * reaviz 기본값 맞추기 (2026-12-01, 사용자 「기본값과 옵션까지 둘다」) — 원본 reaviz 16.2.2 의 기본값으로 바꾼 것들.
 * 다른 파일에서 이미 잰 것 (sankey inside · treemap 30 · 5 · 5 · calendar 30 % · gauge Ring · sparkline · guideBar ·
 * radar 기준선 원) 은 그 파일에 있다. 여기는 그 밖의 행.
 */
import { beforeAll, describe, expect, it } from "vitest";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { createChartInitialProps, getChartDescriptor } from "../authoring";
import { categoryFamily } from "../families/category";
import { distributionFamily } from "../families/distribution";
import { networkFamily } from "../families/network";
import {
  SANKEY_NODE_PADDING,
  SANKEY_NODE_WIDTH,
} from "../families/network/links";
import { loadChartFamily } from "../families/registry";
import { LEGEND_ROW_GAP, legendExtent } from "../legend";
import { BAR_LABEL_PADDING, barValueLabel } from "../marks/bar";
import { CHART_DOT_HALO } from "../marks/dots";
import { CHART_PAINT_FALLBACK_TOKENS } from "../paint";
import { radarLinearValue, radiusScale } from "../polar";
import { RADAR_RINGS } from "../polarAxes";
import type {
  ChartFamily,
  ChartProps,
  ChartRow,
  ChartScene,
  FamilyChartType,
  Mark,
} from "../types";

type PathMark = Extract<Mark, { kind: "path" }>;
const SIZE = { width: 480, height: 300 };
const scene = (patch: Partial<ChartProps>, rows: ChartRow[]): ChartScene =>
  computeChartScene(
    { ...CHART_DEFAULT_PROPS, ...patch } as ChartProps,
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
  );
const familyScene = (
  fam: ChartFamily,
  type: FamilyChartType,
  patch: Partial<ChartProps> = {},
) =>
  scene(
    {
      ...getChartDescriptor(type).defaults,
      chartType: type,
      ...fam.sampleProps(type),
      ...patch,
    },
    fam.sample(type) as ChartRow[],
  );
const rows: ChartRow[] = [
  { category: "A", value: 10, series: "s" },
  { category: "B", value: 40, series: "s" },
  { category: "C", value: 25, series: "s" },
  { category: "D", value: 90, series: "s" },
  { category: "E", value: 60, series: "s" },
];
const paths = (s: ChartScene) =>
  s.marks.filter((m): m is PathMark => m.kind === "path");

beforeAll(async () => {
  await Promise.all([
    loadChartFamily("category"),
    loadChartFamily("distribution"),
    loadChartFamily("network"),
  ]);
});

describe("선 · 면 점 — reaviz `PointSeries` (반지름 4 · 흰 0.5 고리 1px)", () => {
  for (const chartType of ["line", "area"] as const)
    it(chartType, () => {
      const dots = paths(scene({ chartType, showDots: true }, rows)).filter(
        (m) => m.strokePaint === "halo",
      );
      expect(dots).toHaveLength(1);
      const [dot] = dots;
      expect(dot.strokeWidth).toBe(CHART_DOT_HALO.width);
      expect(dot.strokeOpacity).toBe(0.5);
      // 원 반지름 = 4 (원 path 의 `A r r`).
      expect(/A ([\d.]+) /.exec(dot.d)?.[1]).toBe("4");
      expect(CHART_PAINT_FALLBACK_TOKENS.halo).toBe("{color.white}");
    });
});

describe("radar — 넓이 비례 반지름 · 고르게 나눈 고리 5 (reaviz `RadarChart`)", () => {
  it("값 25 / 100 → 반지름 절반 (√0.25) · Recharts 선형 축 값 = 50", () => {
    expect(radiusScale([0, 100], [0, 80], "area")(25)).toBe(40);
    expect(radiusScale([0, 100], [0, 80])(25)).toBe(20);
    expect(radarLinearValue(25, [0, 100], [0, 80])).toBeCloseTo(50, 9);
    expect(radarLinearValue(100, [0, 100], [0, 80])).toBeCloseTo(100, 9);
  });
  it("scene — 꼭짓점이 넓이 비례 자리 · 격자 고리 5 개가 고르게", () => {
    const s = scene(
      {
        ...getChartDescriptor("radar").defaults,
        chartType: "radar",
        showDots: true,
        valueMax: 100,
      },
      rows,
    );
    const rings = s.axes
      .flatMap((a) => a.grid)
      .filter((m): m is PathMark => m.kind === "path");
    expect(rings).toHaveLength(5);
    expect(RADAR_RINGS).toBe(5);
    // 첫 범주 (12 시) 값 10 / 100 → 반지름 = 바깥 × √0.1 (선형이면 × 0.1).
    const outer = Math.max(...rings.map((r) => r.bbox.w)) / 2;
    const cy = rings[0].bbox.y + rings[0].bbox.h / 2;
    const dot = paths(s).find(
      (m) => m.fillSeries !== undefined && /A /.test(m.d) && !m.fillGradient,
    )!;
    const firstY = dot.bbox.y + Number(/A ([\d.]+) /.exec(dot.d)![1]);
    expect(cy - firstY).toBeCloseTo(outer * Math.sqrt(0.1), 0);
    const widths = rings.map((r) => r.bbox.w);
    for (let k = 1; k < widths.length; k++)
      expect(widths[k] - widths[k - 1]).toBeCloseTo(widths[0], 0);
  });
});

describe("값 라벨 · 범례", () => {
  it("막대 끝 밖 값 라벨 ↔ 막대 = 5 (reaviz `BarLabel` `padding`)", () => {
    expect(BAR_LABEL_PADDING).toBe(5);
    const up = barValueLabel(
      { x: 10, y: 100, w: 20, h: 50 },
      "50",
      50,
      "vertical",
      false,
      11,
    )!;
    expect(up.y).toBe(95);
    const right = barValueLabel(
      { x: 10, y: 100, w: 20, h: 50 },
      "50",
      50,
      "horizontal",
      false,
      11,
    )!;
    expect(right.x).toBe(35);
  });
  it("범례 줄 사이 16 (reaviz `.entry { padding: 8px }`)", () => {
    expect(LEGEND_ROW_GAP).toBe(16);
    const entries = Array.from({ length: 6 }, (_, k) => ({
      label: `Series ${k}`,
      colorIndex: k,
    }));
    // 한 줄에 둘 (항목 ≈ 73 + 사이 16) → 세 줄 = 줄 높이 12 × 3 + 줄 사이 16 × 2 + 차트 쪽 16.
    expect(legendExtent(entries, "top", 170, 12)).toBe(12 * 3 + 16 * 2 + 16);
  });
});

describe("family 막대 — reaviz `Bar` `rx` 0 · `BarSeries` `padding` 0.1", () => {
  const corners = (s: ChartScene) =>
    paths(s).filter((m) => m.fillGradient && /A/.test(m.d));
  it("pareto · waterfall — 모서리 0 · 막대 / 칸 = 0.9", () => {
    for (const type of ["pareto", "waterfall"] as const) {
      const s = familyScene(categoryFamily, type);
      const bars = paths(s).filter((m) => m.fillGradient);
      expect(bars.length).toBeGreaterThan(1);
      expect(corners(s)).toHaveLength(0);
      const xs = bars.map((b) => b.bbox.x).sort((a, b) => a - b);
      const step = xs[1] - xs[0];
      expect(bars[0].bbox.w / step).toBeCloseTo(0.9, 2);
    }
  });
  it("histogram — 모서리 0 (구간 사이 1px 은 reaviz 와 같다)", () => {
    const s = familyScene(distributionFamily, "histogram");
    expect(paths(s).filter((m) => m.fillGradient).length).toBeGreaterThan(1);
    expect(corners(s)).toHaveLength(0);
  });
});

describe("treemap — reaviz `TreeMap` 틈 5 · 머리글 30 · 묶음 여백 5", () => {
  it("값 없는 treemap = 세 값을 적은 treemap", () => {
    const plain = JSON.stringify(familyScene(networkFamily, "treemap").marks);
    expect(
      JSON.stringify(
        familyScene(networkFamily, "treemap", {
          tilePadding: 5,
          tilePaddingTop: 30,
          tilePaddingOuter: 5,
        }).marks,
      ),
    ).toBe(plain);
    expect(
      JSON.stringify(
        familyScene(networkFamily, "treemap", { tilePaddingTop: 17 }).marks,
      ),
    ).not.toBe(plain);
  });
});

describe("새 차트 기본값", () => {
  it("sankey 노드 폭 15 · 간격 10", () => {
    expect(SANKEY_NODE_WIDTH).toBe(15);
    expect(SANKEY_NODE_PADDING).toBe(10);
    expect(getChartDescriptor("sankey").defaults).toMatchObject({
      nodeWidth: 15,
      nodePadding: 10,
    });
    // 값 없는 sankey 도 15 (노드 폭).
    const s = familyScene(networkFamily, "sankey", {
      nodeWidth: undefined,
      nodePadding: undefined,
    });
    const node = s.marks.find((m) => m.kind === "rect") as Extract<
      Mark,
      { kind: "rect" }
    >;
    expect(node.w).toBe(15);
  });
  it("pie · donut — 바깥 이름표 켜짐 · 조각 이름 (프리셋 판정에는 들지 않는다)", () => {
    for (const paletteId of ["chart-pie", "chart-donut"]) {
      const p = createChartInitialProps("pie", paletteId) as ChartProps;
      expect(p.showValueLabels).toBe(true);
      expect(p.labelKey).toBe("category");
    }
    for (const preset of getChartDescriptor("pie").presets)
      expect(Object.keys(preset.patch)).not.toContain("showValueLabels");
  });
});
