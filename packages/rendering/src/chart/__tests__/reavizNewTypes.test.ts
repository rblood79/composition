/**
 * reaviz 에만 있던 종류 (2026-12-01, 사용자 「새 종류 추가」) — scene 이 reaviz 의 그리기 값을 따르는지 잰다. family
 * 종류라 Canvas · DOM 은 이 scene 하나를 그린다 (DOM host 대조는 `adr306*Host.browser.test.tsx`).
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
  BAR_LIST_BAR,
  BAR_LIST_ITEM_GAP,
  BAR_LIST_ROW_GAP,
  BAR_LIST_TRACK,
  barListPercent,
} from "../families/category/barList";
import { kpiFamily } from "../families/kpi";
import { networkFamily } from "../families/network";
import {
  circleOverlap,
  distanceForOverlap,
  vennLayout,
} from "../families/network/venn";
import {
  layoutWords,
  WORD_CLOUD_MAX_WORDS,
} from "../families/network/wordCloud";
import { METER_GAP, METER_HEIGHT, meterTicks } from "../families/meter";
import { loadChartFamily } from "../families/registry";
import type { ChartFamily } from "../families/types";
import type { ChartProps, ChartScene, FamilyChartType, Mark } from "../types";

const SIZE = { width: 480, height: 300 };
const sceneOf = (
  family: ChartFamily,
  type: FamilyChartType,
  patch: Partial<ChartProps> = {},
  size = SIZE,
): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor(type).defaults,
      chartType: type,
      ...family.sampleProps(type),
      showTooltip: true,
      ...patch,
    } as ChartProps,
    family.sample(type),
    size,
    CHART_DEFAULT_METRICS,
  );
type RectMark = Extract<Mark, { kind: "rect" }>;
type PathMark = Extract<Mark, { kind: "path" }>;
type TextMark = Extract<Mark, { kind: "text" }>;

beforeAll(async () => {
  await Promise.all([
    loadChartFamily("category"),
    loadChartFamily("kpi"),
    loadChartFamily("network"),
  ]);
});

describe("Bar List — reaviz BarList · BarListSeries", () => {
  const scene = (patch: Partial<ChartProps> = {}) =>
    sceneOf(categoryFamily, "barList", patch);
  it("막대 길이 = 값 / 가장 큰 값 (정수 %) · 큰 값부터 · 한 계열 색", () => {
    expect(barListPercent(50, 200)).toBe(25);
    expect(barListPercent(1, 3)).toBe(33);
    expect(barListPercent(-4, 10)).toBe(0);
    // 값 글자를 끈 배치 (새 차트는 켠다 — ADR-352 G-Visual).
    const s = scene({ showValueLabels: false });
    const bars = s.marks.filter((m) => m.kind === "rect") as RectMark[];
    const rows = categoryFamily.sample("barList");
    expect(bars).toHaveLength(rows.length);
    // 가장 큰 값 = 전체 폭, 나머지 = 반올림한 %.
    const full = bars[0].w;
    expect(full).toBeCloseTo(s.plot.w, 0);
    const values = rows.map((r) => r.visits as number).sort((a, b) => b - a);
    bars.forEach((b, i) =>
      expect(b.w).toBeCloseTo(
        (barListPercent(values[i], values[0]) / 100) * full,
        1,
      ),
    );
    expect(bars.map((b) => b.seriesIndex)).toEqual(bars.map(() => 0));
    // 막대 두께 5 · 항목 간격 = 이름 줄 + 3 + 10 + 5.
    expect(bars.every((b) => b.h === BAR_LIST_BAR)).toBe(true);
    const step = bars[1].y - bars[0].y;
    expect(step).toBeCloseTo(
      CHART_DEFAULT_METRICS.fontSize * 1.25 +
        BAR_LIST_ROW_GAP +
        BAR_LIST_TRACK +
        BAR_LIST_ITEM_GAP,
      5,
    );
    // 이름 = 막대 위 줄 · 왼쪽 정렬, 끄면 값 글자 없음 (reaviz `valuePosition: none`).
    const texts = s.marks.filter((m) => m.kind === "text") as TextMark[];
    expect(texts.filter((t) => t.role === "value")).toHaveLength(0);
    expect(texts.every((t) => t.anchor === "start")).toBe(true);
  });
  it("값 칸 (showValueLabels) · 정렬 (sort) · 강조 (highlight)", () => {
    const withValues = scene({ showValueLabels: true });
    const values = (withValues.marks as TextMark[]).filter(
      (m) => m.kind === "text" && m.role === "value",
    );
    expect(values).toHaveLength(categoryFamily.sample("barList").length);
    // 막대는 값 칸 (50 + 5) 만큼 짧다.
    const bars = (s: ChartScene) =>
      s.marks.filter((m) => m.kind === "rect") as RectMark[];
    expect(bars(withValues)[0].w).toBeCloseTo(withValues.plot.w - 55, 1);
    const asc = bars(scene({ sort: "ascending" }));
    expect(asc[0].w).toBeLessThan(asc[asc.length - 1].w);
    const hi = bars(scene({ highlight: ["/docs"] }));
    // (고른 것만 색, 나머지는 neutral.)
    expect(hi.filter((b) => b.seriesIndex === -1)).toHaveLength(hi.length - 1);
  });
  it("넘치는 항목은 앞 항목만 + 진단", () => {
    const s = sceneOf(
      categoryFamily,
      "barList",
      {},
      { width: 300, height: 60 },
    );
    expect(s.marks.filter((m) => m.kind === "rect").length).toBeLessThan(
      categoryFamily.sample("barList").length,
    );
    expect(s.diagnostics?.some((d) => d.code === "budget.rowsTruncated")).toBe(
      true,
    );
  });
});

describe("Meter — reaviz Meter · MeterColumn", () => {
  const scene = (patch: Partial<ChartProps> = {}) =>
    sceneOf(kpiFamily, "meter", patch);
  const cols = (s: ChartScene) =>
    s.marks.filter((m) => m.kind === "path") as PathMark[];
  it("칸 = d3 ticks(columns) (0 ~ 100, 10 → 11 칸) · 눈금 ≤ 값이면 켜짐 · 칸 사이 15 · 높이 32", () => {
    expect(meterTicks(0, 100, 10)).toEqual([
      0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100,
    ]);
    const s = scene();
    const c = cols(s);
    expect(c).toHaveLength(11);
    // 표본 값 64 → 0 ~ 60 의 7 칸이 켜짐.
    expect(c.filter((m) => m.fillSeries === 0)).toHaveLength(7);
    expect(c.filter((m) => m.fillRole === "grid")).toHaveLength(4);
    expect(c[1].bbox.x - (c[0].bbox.x + c[0].bbox.w)).toBeCloseTo(METER_GAP, 1);
    expect(c[0].bbox.h).toBe(METER_HEIGHT);
    // 세로 가운데.
    expect(c[0].bbox.y + c[0].bbox.h / 2).toBeCloseTo(
      s.plot.y + s.plot.h / 2,
      1,
    );
  });
  it("columns · barGap · 범위가 칸을 바꾼다", () => {
    expect(cols(scene({ columns: 20 }))).toHaveLength(21);
    const tight = cols(scene({ barGap: 2 }));
    expect(tight[1].bbox.x - (tight[0].bbox.x + tight[0].bbox.w)).toBeCloseTo(
      2,
      1,
    );
    // 범위 0 ~ 200 이면 64 는 0, 20, 40, 60 의 4 칸.
    expect(
      cols(scene({ valueMax: 200 })).filter((m) => m.fillSeries === 0),
    ).toHaveLength(4);
  });
});

describe("Sonar — reaviz SonarChart (stackedDiverging)", () => {
  const scene = (patch: Partial<ChartProps> = {}) =>
    sceneOf(categoryFamily, "sonar", patch);
  it("첫 시리즈는 위 · 둘째는 아래 · 1px 막대 · 한 색 · 가운데 쪽이 옅은 gradient", () => {
    const s = scene();
    const bars = s.marks.filter((m) => m.kind === "rect") as RectMark[];
    expect(bars).toHaveLength(80);
    expect(bars.every((b) => b.w === 1 && b.seriesIndex === 0)).toBe(true);
    // 가운데 선 = 위 막대의 아래 끝 = 아래 막대의 위 끝.
    const up = bars.filter((_, i) => i % 2 === 0);
    const down = bars.filter((_, i) => i % 2 === 1);
    const zero = up[0].y + up[0].h;
    expect(up.every((b) => Math.abs(b.y + b.h - zero) < 0.02)).toBe(true);
    expect(down.every((b) => Math.abs(b.y - zero) < 0.02)).toBe(true);
    expect(up[0].fillGradient?.stops).toEqual([
      { offset: 0.05, opacity: 0.7 },
      { offset: 0.9, opacity: 1 },
    ]);
    expect(down[0].fillGradient?.stops).toEqual([
      { offset: 0.05, opacity: 1 },
      { offset: 0.9, opacity: 0.7 },
    ]);
    // 축 · 격자 없음.
    expect(s.axes).toHaveLength(0);
  });
});

describe("Radial Area · Radial Scatter — reaviz RadialAreaChart · RadialScatterPlot", () => {
  it("넓이 비례 반지름 (sqrt) · 값 범위 [0, max] (음수면 [−m, m]) · 고리 13 개 (10 ~ 바깥)", async () => {
    const { radialValueScale, radialDomain, radialAxisRings } =
      await import("../families/category/radial");
    const y = radialValueScale([0, 100], 0, 100);
    expect(y(0)).toBe(0);
    expect(y(25)).toBeCloseTo(50, 6);
    expect(y(100)).toBeCloseTo(100, 6);
    expect(radialDomain([3, 9])).toEqual([0, 9]);
    expect(radialDomain([-4, 2])).toEqual([-4, 4]);
    const rings = radialAxisRings(130);
    expect(rings).toHaveLength(13);
    expect(rings[0]).toBe(10);
    expect(rings[12]).toBeCloseTo(130, 6);
  });
  it("Radial Area — 시리즈마다 닫힌 곡선 면 · 선 2 · 둥근 gradient, 점선 고리 · 범주 이름", () => {
    const s = sceneOf(categoryFamily, "radialArea");
    const areas = (s.marks as PathMark[]).filter(
      (m) => m.kind === "path" && m.fillGradient?.shape === "radial",
    );
    expect(areas).toHaveLength(2);
    for (const a of areas) {
      expect(a.d.endsWith("Z")).toBe(true);
      expect(a.d).toMatch(/ C /);
      expect(a.strokeWidth).toBe(2);
      expect(a.fillGradient?.stops).toEqual([
        { offset: 0, opacity: 0.2 },
        { offset: 0.8, opacity: 0.7 },
      ]);
    }
    const rings = (s.marks as PathMark[]).filter(
      (m) => m.kind === "path" && m.role === "grid",
    );
    expect(rings).toHaveLength(13);
    expect(rings.every((r) => JSON.stringify(r.dash) === "[1,4]")).toBe(true);
    // 24 범주 → 이름 12 개 (하나 걸러).
    const names = (s.marks as TextMark[]).filter(
      (m) => m.kind === "text" && m.role === "tick",
    );
    expect(names).toHaveLength(12);
    // linear 프리셋 = 꺾은선.
    const linear = (
      sceneOf(categoryFamily, "radialArea", { curve: "linear" })
        .marks as PathMark[]
    ).filter((m) => m.kind === "path" && m.fillGradient?.shape === "radial");
    expect(linear[0].d).not.toMatch(/ C /);
    // 축을 끄면 고리 · 이름 없음.
    const bare = sceneOf(categoryFamily, "radialArea", { showAxis: false });
    expect(bare.marks.some((m) => m.kind === "text")).toBe(false);
  });
  it("Radial Scatter — 행마다 반지름 3 점 · 시리즈 색 · 히트 = 그린 점", () => {
    const s = sceneOf(categoryFamily, "radialScatter");
    const dots = (s.marks as PathMark[]).filter(
      (m) => m.kind === "path" && m.fillSeries !== undefined,
    );
    expect(dots).toHaveLength(categoryFamily.sample("radialScatter").length);
    expect(dots.every((d) => d.bbox.w === 6)).toBe(true);
    expect(new Set(dots.map((d) => d.fillSeries)).size).toBe(2);
    expect(s.targets?.every((t) => t.dotR === 3)).toBe(true);
  });
});

describe("Venn — reaviz VennDiagram (venn.js 거리 · 넓이)", () => {
  it("겹친 넓이 공식 · 거리 이분 탐색 (venn.js circleOverlap · distanceFromIntersectArea)", () => {
    expect(circleOverlap(1, 1, 2)).toBe(0);
    expect(circleOverlap(1, 2, 0.5)).toBeCloseTo(Math.PI, 10);
    const d = distanceForOverlap(10, 8, 50);
    expect(circleOverlap(10, 8, d)).toBeCloseTo(50, 6);
    expect(distanceForOverlap(3, 4, 0)).toBe(7);
  });
  it("세 집합 — 원 넓이 ∝ 크기 · 두 원 사이 겹친 넓이 = 교집합 크기", () => {
    const size = new Map([
      ["A", 120],
      ["B", 90],
      ["C", 60],
    ]);
    const key = (a: string, b: string) => [a, b].sort().join("\u0000");
    const pairs = new Map([
      [key("A", "B"), 35],
      [key("A", "C"), 20],
      [key("B", "C"), 15],
    ]);
    const c = vennLayout(["A", "B", "C"], size, pairs);
    expect(Math.PI * c[0].r ** 2).toBeCloseTo(120, 6);
    const overlap = (i: number, j: number) =>
      circleOverlap(
        c[i].r,
        c[j].r,
        Math.hypot(c[i].x - c[j].x, c[i].y - c[j].y),
      );
    expect(overlap(0, 1)).toBeCloseTo(35, 4);
    expect(overlap(0, 2)).toBeCloseTo(20, 4);
    expect(overlap(1, 2)).toBeCloseTo(15, 4);
  });
  it("scene — 집합마다 원 (칠 0.6 · 테두리 3) · 바깥 이름 · 영역 값 7 · 무작위 없음 (같은 입력 = 같은 그림)", () => {
    const s = sceneOf(networkFamily, "venn");
    const circles = (s.marks as PathMark[]).filter((m) => m.kind === "path");
    expect(circles).toHaveLength(3);
    // 집합마다 팔레트 색 (reaviz `getColor(index)`).
    expect(circles.map((c) => c.fillSeries)).toEqual([0, 1, 2]);
    for (const c of circles) {
      expect(c.strokeWidth).toBe(3);
      expect(c.fillGradient?.stops.at(-1)?.opacity).toBe(0.6);
    }
    const texts = s.marks.filter((m) => m.kind === "text") as TextMark[];
    expect(texts.filter((t) => t.role === "legend").map((t) => t.text)).toEqual(
      ["Email", "Chat", "Phone"],
    );
    expect(texts.filter((t) => t.role === "value")).toHaveLength(7);
    expect(JSON.stringify(sceneOf(networkFamily, "venn"))).toBe(
      JSON.stringify(s),
    );
  });
});

describe("Word Cloud — reaviz WordCloud (d3-cloud 나선)", () => {
  it("큰 낱말이 가운데 · 글자 크기 12 ~ 50 비례 · 낱말 상자끼리 겹치지 않음", () => {
    const words = layoutWords(
      [
        { row: 0, text: "Alpha", value: 10 },
        { row: 1, text: "Beta", value: 5 },
        { row: 2, text: "Gamma", value: 2 },
      ],
      400,
      300,
      (v) => 12 + (38 * v) / 10,
    );
    expect(words).toHaveLength(3);
    expect(words[0].text).toBe("Alpha");
    expect(words[0].x).toBeCloseTo(200, 6);
    expect(words[0].y).toBeCloseTo(150, 6);
    expect(words[0].size).toBe(50);
    for (let i = 0; i < words.length; i++)
      for (let j = i + 1; j < words.length; j++) {
        const a = words[i];
        const b = words[j];
        const overlap =
          Math.abs(a.x - b.x) * 2 < a.w + b.w &&
          Math.abs(a.y - b.y) * 2 < a.h + b.h;
        expect(overlap).toBe(false);
      }
  });
  it("scene — 낱말마다 팔레트 색 글자 · 크기 비례 · 들어가지 않는 낱말은 빼고 진단", () => {
    const s = sceneOf(networkFamily, "wordCloud");
    const texts = s.marks as TextMark[];
    expect(texts.length).toBeGreaterThan(10);
    expect(texts.every((t) => t.fillSeries !== undefined)).toBe(true);
    const big = texts.find((t) => t.text === "Fast")!;
    const small = texts.find((t) => t.text === "Updates");
    expect(big.fontScale).toBeGreaterThan(small?.fontScale ?? 0);
    const tiny = sceneOf(
      networkFamily,
      "wordCloud",
      {},
      { width: 160, height: 90 },
    );
    expect(
      tiny.diagnostics?.some((d) => d.code === "budget.rowsTruncated"),
    ).toBe(true);
  });
});

describe("Word Cloud — 큰 표", () => {
  it("5,000 행이어도 큰 값 200 낱말만 놓아 본다 (진단) · 빨리 끝난다", () => {
    const rows = Array.from({ length: 5000 }, (_, i) => ({
      word: `w${i}`,
      mentions: ((i * 7919) % 5000) + 1,
    }));
    const started = performance.now();
    const s = computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        chartType: "wordCloud",
        dimension: "word",
        metric: "mentions",
      } as ChartProps,
      rows,
      SIZE,
      CHART_DEFAULT_METRICS,
    );
    const ms = performance.now() - started;
    expect(
      s.diagnostics?.some(
        (d) => d.code === "budget.rowsTruncated" && d.value === "5000",
      ),
    ).toBe(true);
    const words = s.marks.filter((m) => m.kind === "text") as TextMark[];
    expect(words.length).toBeLessThanOrEqual(WORD_CLOUD_MAX_WORDS);
    // 가장 큰 값 (5000) 낱말은 남는다.
    const top = rows.find((r) => r.mentions === 5000)!.word;
    expect(words.some((w) => w.text === top)).toBe(true);
    expect(ms).toBeLessThan(1500);
  });
});
