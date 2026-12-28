/**
 * ADR-306 G4 — distribution · matrix family 손계산 fixture (breakdown §7.1 · 외부 oracle) + 진단 · 예산 ·
 * 크기 표.
 *
 * 수치는 ztd-charts 0.5.0 (`3c4376c`) 식을 손으로 푼 값이다 — 코드 출력으로 만들지 않았다:
 * - box · histogram: 그룹 A 표본 [1, 9] → n 2 · 중앙값 5 (격자 합산이면 10).
 * - quantileSorted [1, 2, 3, 4] 의 0.25 → (4 − 1) × 0.25 = 0.75 → 1 + 0.75 × 1 = 1.75 (numpy linear).
 * - boxStats Tukey [1, 2, 3, 4, 100]: q1 2 · q3 4 · iqr 2 → 울타리 [−1, 7] → 수염 1 · 4 · 이상값 [100].
 * - binEdges [1 … 5]: 30 개 미만 Sturges ⌈log₂ 5⌉ + 1 = 4 구간 → 폭 4 / 4 = 1 → [1, 2, 3, 4, 5] ·
 *   개수 [1, 1, 1, 2] (마지막 구간만 끝값 포함).
 * - dotUnit(120, 25): 1 → 120 · 2 → 60 · 5 → 24 ≤ 25 → 5.
 * - histogram 경계 [0, 250, 500, 750] · 값 [100, 200, 300, 500, 600] → [2, 1, 2] · 기준 400 이 둘째 구간의
 *   (400 − 250) / 250 = 0.6 자리 → 넘은 몫 0.4.
 * - 사전 집계 [0, 10) 3 · [20, 30) 1 → 사이 빈 구간 [10, 20) 0 을 채운다 · p50 = 목표 2 → 첫 구간 안
 *   2 / 3 → 6.667.
 * - candlestick 같은 기간 (10, 14, 8, 12) · (12, 18, 11, 15) 를 합치면 (10, 18, 8, 15) · 거래량 합.
 * - 이동평균 [1, 2, 3, 4] 기간 2 → [NaN, 1.5, 2.5, 3.5].
 * - calendar: 2024-02-29 은 목요일 (UTC 4). 첫 날 2024-02-26 (월) — 주 시작 0 이면 그 주 일요일
 *   02-25 부터 → 02-29 는 0 주 · 요일 4, 주 시작 1 이면 02-26 부터 → 0 주 · 요일 3. 2023-02-29 는 없는 날.
 * - heatmap 단계: 비율 0 → 1 · 0.5 → 3 · 1 → 4, 같은 칸 두 행은 합산.
 */
import { describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
} from "../../computeChartScene";
import { getChartDescriptor } from "../../authoring";
import { captureHighlightCandidates } from "../../highlight";
import type { ChartProps, ChartRow, ChartScene, Mark } from "../../types";
import { categoryContext } from "../category/common";
import { distributionFamily, DISTRIBUTION_TYPES } from "../distribution";
import {
  histogramModel,
  histogramQuantile,
  pastShare,
} from "../distribution/histogram";
import { boxModel, ridgelineModel } from "../distribution/spread";
import { matrixFamily, MATRIX_TYPES } from "../matrix";
import {
  calendarModel,
  calendarStep,
  heatmapModel,
  stepOf,
  utcDay,
} from "../matrix/grid";
import { parallelModel } from "../matrix/parallel";
import {
  type Candle,
  candlestickModel,
  maPeriods,
  mergeCandles,
  movingAverage,
} from "../matrix/price";
import {
  beeswarm,
  binCounts,
  binEdges,
  binIndex,
  boxStats,
  dotUnit,
  kde,
  quantileSorted,
} from "../stats";

type Type = (typeof DISTRIBUTION_TYPES)[number] | (typeof MATRIX_TYPES)[number];
const TYPES: readonly Type[] = [...DISTRIBUTION_TYPES, ...MATRIX_TYPES];
const familyOf = (type: Type) =>
  (DISTRIBUTION_TYPES as readonly string[]).includes(type)
    ? distributionFamily
    : matrixFamily;
const SIZE = { width: 640, height: 360 };
const props = (patch: Partial<ChartProps>): ChartProps => ({
  ...CHART_DEFAULT_PROPS,
  ...patch,
});
const sampled = (type: Type, patch: Partial<ChartProps> = {}) => ({
  props: props({
    ...getChartDescriptor(type).defaults,
    chartType: type,
    showTooltip: true,
    ...familyOf(type).sampleProps(type),
    ...patch,
  }),
  rows: familyOf(type).sample(type),
});
const ctxOf = (type: Type, patch: Partial<ChartProps>, rows: ChartRow[]) =>
  categoryContext(
    sampled(type, patch).props,
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
    false,
  );
const sceneOf = (
  type: Type,
  patch: Partial<ChartProps> = {},
  rows?: ChartRow[],
  size = SIZE,
): ChartScene => {
  const s = sampled(type, patch);
  return familyOf(type).buildScene(
    s.props,
    rows ?? s.rows,
    size,
    CHART_DEFAULT_METRICS,
  );
};

function finiteScene(scene: ChartScene): string[] {
  const bad: string[] = [];
  const check = (mark: Mark, where: string) => {
    for (const [key, value] of Object.entries(mark)) {
      if (typeof value === "number" && !Number.isFinite(value))
        bad.push(`${where}.${key}`);
      if (
        key === "d" &&
        typeof value === "string" &&
        /NaN|Infinity/.test(value)
      )
        bad.push(`${where}.d`);
      if (key === "bbox" && value && typeof value === "object")
        for (const [bk, bv] of Object.entries(value))
          if (typeof bv === "number" && !Number.isFinite(bv))
            bad.push(`${where}.bbox.${bk}`);
    }
  };
  scene.marks.forEach((m, i) => check(m, `marks[${i}]`));
  scene.axes.forEach((a, i) => {
    a.grid.forEach((m, j) => check(m, `axes[${i}].grid[${j}]`));
    a.ticks.forEach((m, j) => check(m, `axes[${i}].ticks[${j}]`));
  });
  for (const t of scene.targets ?? [])
    if (![t.x, t.y].every(Number.isFinite)) bad.push(`target ${t.id}`);
  return bad;
}

describe("ADR-306 G4 — 분포 통계 (손계산)", () => {
  it("quantileSorted · boxStats (Tukey · 백분위 수염)", () => {
    expect(quantileSorted([1, 2, 3, 4], 0.25)).toBeCloseTo(1.75, 9);
    const st = boxStats([1, 2, 3, 4, 100]);
    expect([st.q1, st.median, st.q3, st.lo, st.hi]).toEqual([2, 3, 4, 1, 4]);
    expect(st.outliers).toEqual([100]);
    const pct = boxStats([1, 2, 3, 4, 5], [25, 75]);
    expect([pct.lo, pct.hi]).toEqual([2, 4]);
    expect(pct.outliers).toEqual([1, 5]);
  });

  it("binEdges (Sturges) · binIndex (마지막 구간만 끝 포함) · binCounts · dotUnit", () => {
    const edges = binEdges([1, 2, 3, 4, 5]);
    expect(edges).toEqual([1, 2, 3, 4, 5]);
    expect(binCounts([1, 2, 3, 4, 5], edges).counts).toEqual([1, 1, 1, 2]);
    expect(binIndex([0, 10, 20], 20)).toBe(1);
    expect(binIndex([0, 10, 20], 10)).toBe(1);
    expect(binIndex([0, 10, 20], -1)).toBe(-1);
    expect(dotUnit(120, 25)).toBe(5);
    expect(dotUnit(10, 25)).toBe(1);
  });

  it("kde 는 밀도 (넓은 격자 위 적분 ≈ 1) · beeswarm 은 원이 겹치지 않는다", () => {
    const xs = Array.from({ length: 2201 }, (_, k) => -10 + k * 0.01);
    const dens = kde([0, 1, 2], xs);
    expect(dens.reduce((a, b) => a + b, 0) * 0.01).toBeCloseTo(1, 3);
    const ys = beeswarm([100, 100, 100, 100, 100], 3);
    const sorted = [...ys].sort((a, b) => a - b);
    for (let k = 1; k < sorted.length; k++)
      expect(sorted[k] - sorted[k - 1]).toBeGreaterThanOrEqual(7.2 - 1e-3);
  });
});

describe("ADR-306 G4 — distribution 모델 (손계산)", () => {
  const twoValues: ChartRow[] = [
    { g: "A", v: 1 },
    { g: "A", v: 9 },
  ];
  it("box — 그룹 A [1, 9] → n 2 · 중앙값 5 (격자 합산 아님)", () => {
    const model = boxModel(
      ctxOf("box", { dimension: "g", metric: "v" }, twoValues),
    )!;
    expect(model.groups[0].stats.n).toBe(2);
    expect(model.groups[0].stats.median).toBe(5);
  });

  it("histogram — 같은 표본의 p50 = 5 · 경계 지정 개수 · 기준이 걸친 구간의 몫", () => {
    const m = histogramModel(
      ctxOf("histogram", { metric: "v", color: undefined }, twoValues),
    )!;
    expect(histogramQuantile(m, 0, 50)).toBe(5);
    const rows = [100, 200, 300, 500, 600].map((ms) => ({ ms }));
    const edged = histogramModel(
      ctxOf("histogram", { edges: [0, 250, 500, 750], threshold: 400 }, rows),
    )!;
    expect(edged.bins.map((b) => b.counts[0])).toEqual([2, 1, 2]);
    expect(pastShare(edged.bins[1], 400, false)).toBeCloseTo(0.4, 9);
    expect(pastShare(edged.bins[2], 400, false)).toBe(1);
    // 기준이 걸친 구간은 두 색 (계열 색 + accent), 넘은 구간은 accent 하나.
    const scene = sceneOf(
      "histogram",
      { edges: [0, 250, 500, 750], threshold: 400 },
      rows,
    );
    const fills = scene.marks.filter(
      (mk) => mk.kind === "path" && mk.brighten,
    ) as Extract<Mark, { kind: "path" }>[];
    expect(fills.map((mk) => mk.fillPaint ?? mk.fillSeries)).toEqual([
      0,
      0,
      "accent",
      "accent",
    ]);
  });

  it("histogram 사전 집계 — 빈 구간 채움 · 구간 안 어림 분위", () => {
    const rows = [
      { a: 0, b: 10, n: 3 },
      { a: 20, b: 30, n: 1 },
    ];
    const m = histogramModel(
      ctxOf(
        "histogram",
        {
          dataMode: "binned",
          binStartField: "a",
          binEndField: "b",
          countField: "n",
        },
        rows,
      ),
    )!;
    expect(m.binned).toBe(true);
    expect(m.bins.map((b) => [b.x0, b.x1, b.counts[0]])).toEqual([
      [0, 10, 3],
      [10, 20, 0],
      [20, 30, 1],
    ]);
    expect(histogramQuantile(m, 0, 50)).toBeCloseTo(20 / 3, 9);
  });

  it("histogram — 그룹이 셋이면 앞의 둘만 + budget.groupsTruncated", () => {
    const rows = ["a", "b", "c"].flatMap((g) =>
      [1, 2, 3].map((v) => ({ g, v })),
    );
    const scene = sceneOf("histogram", { metric: "v", color: "g" }, rows);
    expect(
      scene.diagnostics?.some((d) => d.code === "budget.groupsTruncated"),
    ).toBe(true);
  });

  it("ridgeline — sort ascending 은 중앙값 오름차순 (ztd `median`)", () => {
    const rows = [
      ...[5, 6, 7].map((v) => ({ g: "mid", v })),
      ...[1, 2, 3].map((v) => ({ g: "low", v })),
      ...[9, 10, 11].map((v) => ({ g: "high", v })),
    ];
    const order = (sort: ChartProps["sort"]) =>
      ridgelineModel(
        ctxOf("ridgeline", { dimension: "g", metric: "v", sort }, rows),
      )!.ridges.map((r) => r.name);
    expect(order("none")).toEqual(["mid", "low", "high"]);
    expect(order("ascending")).toEqual(["low", "mid", "high"]);
    expect(order("descending")).toEqual(["high", "mid", "low"]);
  });

  it("분포 통계는 원본 전체 — rowCap 을 넘어도 잘린 표본으로 중앙값을 내지 않는다", () => {
    const n = CHART_DEFAULT_METRICS.rowCap + 10;
    const rows = Array.from({ length: n }, (_, i) => ({
      g: "A",
      v: i < CHART_DEFAULT_METRICS.rowCap ? 0 : 1000,
    }));
    const ctx = categoryContext(
      sampled("box", { dimension: "g", metric: "v" }).props,
      rows,
      SIZE,
      CHART_DEFAULT_METRICS,
      false,
    );
    expect(boxModel(ctx)!.groups[0].stats.n).toBe(n);
    const scene = sceneOf("box", { dimension: "g", metric: "v" }, rows);
    expect(
      scene.diagnostics?.some((d) => d.code === "budget.rowsTruncated"),
    ).not.toBe(true);
  });
});

describe("ADR-306 G4 — matrix 모델 (손계산)", () => {
  it("candlestick — 합치기 (10,18,8,15) · 거래량 합 · 이동평균 · 기간 거름", () => {
    const c = (
      o: number,
      h: number,
      l: number,
      cl: number,
      v: number,
      i: number,
    ): Candle => ({
      i,
      span: 1,
      label: `d${i}`,
      o,
      h,
      l,
      c: cl,
      v,
      rows: [i],
    });
    const merged = mergeCandles(
      [c(10, 14, 8, 12, 100, 0), c(12, 18, 11, 15, 50, 1)],
      1.9,
    );
    // max < 2 면 합치지 않는다 (ztd) — 상한 1 은 2 로 본다.
    expect(merged).toHaveLength(2);
    const [q] = mergeCandles(
      [
        c(10, 14, 8, 12, 100, 0),
        c(12, 18, 11, 15, 50, 1),
        c(1, 1, 1, 1, 1, 2),
        c(1, 1, 1, 1, 1, 3),
      ],
      2,
    );
    expect([q.o, q.h, q.l, q.c, q.v, q.span]).toEqual([10, 18, 8, 15, 150, 2]);
    expect(movingAverage([1, 2, 3, 4], 2)).toEqual([NaN, 1.5, 2.5, 3.5]);
    expect(maPeriods([1, 5, 20, 30, 2], 10)).toEqual([5, 2]);
  });

  it("calendar — 윤일 칸 위치 (주 시작 0 / 1) · 없는 날 거부 · UTC", () => {
    expect(utcDay("2024-02-29")).toBe(Date.UTC(2024, 1, 29));
    expect(utcDay("2023-02-29")).toBeNull();
    const rows = [
      { date: "2024-02-26", n: 1 },
      { date: "2024-02-29", n: 3 },
    ];
    const at = (weekStart: number) =>
      calendarModel(
        ctxOf("calendar", { dimension: "date", metric: "n", weekStart }, rows),
      )!.days.find((d) => d.t === Date.UTC(2024, 1, 29))!;
    expect([at(0).week, at(0).wd]).toEqual([0, 4]);
    expect([at(1).week, at(1).wd]).toEqual([0, 3]);
    const model = calendarModel(
      ctxOf("calendar", { dimension: "date", metric: "n" }, rows),
    )!;
    expect(calendarStep(model, 0)).toBe("step-0");
    expect(calendarStep(model, 3)).toBe("step-4");
  });

  it("heatmap — 같은 칸 합산 · 단계 4 등분", () => {
    const rows = [
      { x: "a", y: "r", v: 2 },
      { x: "a", y: "r", v: 3 },
      { x: "b", y: "r", v: 1 },
    ];
    const m = heatmapModel(
      ctxOf("heatmap", { dimension: "x", rowField: "y", metric: "v" }, rows),
    )!;
    expect(m.cells.get(0)).toEqual({ value: 5, rows: [0, 1] });
    expect(m.cells.get(1)).toEqual({ value: 1, rows: [2] });
    expect([stepOf(0), stepOf(0.5), stepOf(1)]).toEqual([
      "step-1",
      "step-3",
      "step-4",
    ]);
  });

  // reaviz 대조 8차 1번 (사용자 결정 2026-11-30) — reaviz `HeatmapSeries` 의 칸: 띠 간격 10 % (`padding 0.1`) ·
  //   모서리 2 (`rx · ry`) · 빈 칸도 옅은 칠 (`emptyColor`). 간격은 칸의 짧은 변 기준 하나로 가로 · 세로가 같다.
  it("heatmap 칸 — 간격 = 짧은 변의 30 % (reaviz `Heatmap` 기본 series — 2026-12-01, 8차 10 % 대체) · 모서리 2 · 빈 칸은 step-0 (대상 없음)", () => {
    const rows = [
      { x: "a", y: "r", v: 1 },
      { x: "b", y: "r", v: 2 },
      { x: "c", y: "r", v: 3 },
      { x: "a", y: "s", v: 4 },
      { x: "b", y: "s", v: 5 },
      // (c, s) 는 값 없음 — 빈 칸.
    ];
    const scene = sceneOf(
      "heatmap",
      { dimension: "x", rowField: "y", metric: "v", showLegend: false },
      rows,
    );
    const cells = scene.marks.filter(
      (m): m is Extract<Mark, { kind: "path" }> =>
        m.kind === "path" && typeof m.fillPaint === "string",
    );
    expect(cells).toHaveLength(6);
    expect(cells.filter((c) => c.fillPaint === "step-0")).toHaveLength(1);
    expect(scene.targets).toHaveLength(5);
    const [a, b] = cells;
    const s = cells.find((c) => c.bbox.y > a.bbox.y)!;
    const cw = b.bbox.x - a.bbox.x;
    const ch = s.bbox.y - a.bbox.y;
    const gap = Math.min(cw, ch) * 0.3;
    expect(cw - a.bbox.w).toBeCloseTo(gap, 1);
    expect(ch - a.bbox.h).toBeCloseTo(gap, 1);
    for (const c of cells) expect(c.d).toMatch(/A2,2 /);
    // 빈 칸 = 마지막 열 · 둘째 줄 자리.
    const empty = cells.find((c) => c.fillPaint === "step-0")!;
    expect(empty.bbox.x).toBeCloseTo(a.bbox.x + 2 * cw, 1);
    expect(empty.bbox.y).toBeCloseTo(s.bbox.y, 1);
  });

  it("heatmap 범례 — 색 단계를 잇는 gradient 띠 하나 · 양 끝 글자 = 색 범위의 최솟값 · 최댓값 (reaviz `SequentialLegend`, 2026-12-01)", () => {
    const rows = [
      { x: "a", y: "r", v: 3 },
      { x: "b", y: "r", v: 12 },
      { x: "a", y: "s", v: 40 },
      { x: "b", y: "s", v: 25 },
    ];
    const read = (patch: Partial<ChartProps>) => {
      const scene = sceneOf(
        "heatmap",
        { dimension: "x", rowField: "y", metric: "v", ...patch },
        rows,
      );
      const bands = scene.marks.filter(
        (m): m is Extract<Mark, { kind: "path" }> =>
          m.kind === "path" &&
          m.fillGradient?.stops.some((stop) => stop.paint) === true,
      );
      const labels = scene.marks.filter(
        (m): m is Extract<Mark, { kind: "text" }> =>
          m.kind === "text" && m.role === "legend",
      );
      return { scene, bands, labels };
    };
    // 세로 (오른쪽) — 띠 폭 25 · 모서리 2 · 위가 많음 (단계 4 → 1), 범례 자리 높이를 글자 두 줄만 빼고 다 쓴다.
    const side = read({ legendPosition: "right" });
    expect(side.bands).toHaveLength(1);
    const [v] = side.bands;
    expect(v.bbox.w).toBe(25);
    expect(v.d).toMatch(/A2,2 /);
    expect(v.fillGradient!.stops.map((stop) => stop.paint)).toEqual([
      "step-4",
      "step-3",
      "step-2",
      "step-1",
    ]);
    expect(v.fillGradient!.stops.map((stop) => stop.offset)).toEqual([
      0, 0.33, 0.67, 1,
    ]);
    expect(v.fillGradient!.x1).toBe(v.fillGradient!.x2);
    expect(v.fillGradient!.y1).toBe(v.bbox.y);
    expect(v.fillGradient!.y2).toBeCloseTo(v.bbox.y + v.bbox.h, 1);
    // SIZE 높이 − 위아래 여백 12 − 글자 줄 (12 + 10) 둘.
    expect(v.bbox.h).toBeCloseTo(SIZE.height - 24 - 44, 1);
    // 그전 견본 4 칸 (rect) 은 없다.
    expect(side.scene.marks.filter((m) => m.kind === "rect")).toHaveLength(0);
    // 글자 — 위 = 최댓값, 아래 = 최솟값 (그전 High · Low).
    const [top, bottom] = [...side.labels].sort((a, b) => a.y - b.y);
    expect([top.text, bottom.text]).toEqual(["40", "3"]);
    // 가로 (위) — 띠가 두 글자 사이 폭을 채우고 오른쪽이 많음.
    const above = read({ legendPosition: "top" });
    const [h] = above.bands;
    const [lo, hi] = [...above.labels].sort((a, b) => a.x - b.x);
    expect([lo.text, hi.text]).toEqual(["3", "40"]);
    expect(h.bbox.h).toBe(12);
    expect(h.fillGradient!.y1).toBe(h.fillGradient!.y2);
    expect(h.fillGradient!.x1).toBeCloseTo(h.bbox.x + h.bbox.w, 1);
    expect(h.fillGradient!.x2).toBe(h.bbox.x);
    expect(h.bbox.w).toBeGreaterThan(SIZE.width * 0.6);
    // 작성한 이름이 있으면 그 이름.
    expect(
      read({ legendLabels: ["Few", "Many"] })
        .labels.map((t) => t.text)
        .sort(),
    ).toEqual(["Few", "Many"]);
  });

  // Codex 판독 — 희소한 표 (이름 수백 × 수백, 값은 대각선만) 에서 빈 칸마다 path 를 만들면 그림이 수만 개로 늘었다.
  it("heatmap 빈 칸 — 값 있는 칸보다 많으면 (상한 400) 그리지 않는다 · 그림 수가 값 칸 수를 따라간다", () => {
    const diagonal = Array.from({ length: 200 }, (_, i) => ({
      x: `c${i}`,
      y: `r${i}`,
      v: i + 1,
    }));
    const scene = sceneOf(
      "heatmap",
      { dimension: "x", rowField: "y", metric: "v", showLegend: false },
      diagonal,
    );
    const cells = scene.marks.filter(
      (m) => m.kind === "path" && typeof m.fillPaint === "string",
    );
    expect(cells.length).toBeLessThanOrEqual(200);
    expect(cells.some((c) => c.fillPaint === "step-0")).toBe(false);
  });

  it("희소 heatmap — 대각선 512칸만 저장하고, 실제 표시한 칸을 진단한다", () => {
    const patch = {
      dimension: "x",
      rowField: "y",
      metric: "v",
      showLegend: false,
    };
    const rows = Array.from({ length: 512 }, (_, i) => ({
      x: `x${i}`,
      y: `y${i}`,
      v: i + 1,
    }));
    // 마지막 값은 화면 밖이지만 전체 통계에 들어가고, 같은 좌표의 행은 한 칸이다.
    rows.push({ x: "x511", y: "y511", v: 1 });
    const scene = sceneOf("heatmap", patch, rows);
    const shown = scene.targets!.length;
    expect(shown).toBeGreaterThan(1);
    expect(shown).toBeLessThan(512);
    expect(scene.targets![1]).toMatchObject({ id: "cell-513", rows: [1] });
    expect(scene.diagnostics).toEqual([
      {
        code: "budget.cellsTruncated",
        severity: "warning",
        message: `showing ${shown} of 512 populated cells`,
        value: "512",
      },
    ]);
    const m = heatmapModel(ctxOf("heatmap", patch, rows))!;
    expect(m.cells.size).toBe(512);
    expect(m.cells.get(512 * 512 - 1)).toEqual({
      value: 513,
      rows: [511, 512],
    });
    expect([m.min, m.top, m.max]).toEqual([1, 487, 513]);
  });

  it("heatmap — 빈칸을 강조 후보에서 빼고 행 우선 순서·원본 행 번호를 유지한다", () => {
    const patch = {
      dimension: "x",
      rowField: "y",
      metric: "v",
      showLegend: false,
    };
    const rows = [
      { x: "a", y: "r", v: null },
      { x: "b", y: "s", v: 0 },
      { x: "c", y: "r", v: 4 },
      { x: "a", y: "r", v: 4 },
      { x: "d", y: "s", v: null },
    ];
    const candidates = captureHighlightCandidates(() =>
      sceneOf("heatmap", patch, rows),
    );
    expect(candidates?.labels).toEqual(["a|r", "c|r", "b|s"]);
    const scene = sceneOf("heatmap", patch, rows);
    expect(scene.diagnostics).toBeUndefined();
    expect(scene.targets?.map((t) => [t.id, t.rows])).toEqual([
      ["cell-0", [0, 3]],
      ["cell-2", [2]],
      ["cell-5", [1]],
    ]);
    const outlined = (s: ChartScene) =>
      s.marks.find(
        (m): m is Extract<Mark, { kind: "path" }> =>
          m.kind === "path" && m.role === "axis",
      )?.bbox;
    expect(outlined(scene)).toBeUndefined();
    const top = sceneOf("heatmap", { ...patch, highlight: ["max"] }, rows);
    const first = top.targets![0].rect!;
    expect(outlined(top)).toMatchObject({ x: first.x - 1, y: first.y - 1 });
    const chosen = sceneOf("heatmap", { ...patch, highlight: ["b|s"] }, rows);
    const point = chosen.targets![2].rect!;
    expect(outlined(chosen)).toMatchObject({ x: point.x - 1, y: point.y - 1 });
    expect(
      outlined(sceneOf("heatmap", { ...patch, highlight: ["none"] }, rows)),
    ).toBeUndefined();
  });

  it("heatmap — 열이 잘려도 전체 칸 번호를 쓰고 실제 값이 잘릴 때만 경고한다", () => {
    // 좌우 여백·행 제목을 빼면 5.1px → 3개 열 중 2개만 보인다.
    const show = (last: number | null) =>
      sceneOf(
        "heatmap",
        {
          dimension: "x",
          rowField: "y",
          metric: "v",
          showLegend: false,
          highlight: ["max"],
        },
        [
          { x: "a", y: "r", v: 1 },
          { x: "b", y: "s", v: 2 },
          { x: "c", y: "s", v: last },
        ],
        { width: 37, height: 110 },
      );
    expect(show(null).diagnostics).toBeUndefined();
    const clipped = show(3);
    expect(clipped.targets?.map((t) => t.id)).toEqual(["cell-0", "cell-4"]);
    expect(clipped.diagnostics?.[0].message).toBe(
      "showing 2 of 3 populated cells",
    );
    expect(
      clipped.marks.some((m) => m.kind === "path" && m.role === "axis"),
    ).toBe(false);
  });

  it("parallel — 값 필드 2 개 미만은 설정 오류 · invertFields 는 작은 값이 위", () => {
    const s = sampled("parallel");
    expect(
      parallelModel(ctxOf("parallel", { valueFields: ["price"] }, s.rows)),
    ).toBeNull();
    const m = parallelModel(ctxOf("parallel", {}, s.rows))!;
    expect(m.inverted).toEqual([true, true, false, false, false]);
  });
});

describe("ADR-306 G4 — 8 종 scene (표본 · 경계 입력)", () => {
  for (const type of TYPES)
    for (const size of [
      { width: 320, height: 240 },
      { width: 640, height: 360 },
      { width: 160, height: 48 },
    ])
      it(`${type} ${size.width}×${size.height} 표본 — 마크 있음 · 숫자 유한 · 설정 오류 없음`, () => {
        const scene = sceneOf(type, {}, undefined, size);
        expect(finiteScene(scene)).toEqual([]);
        expect(
          (scene.diagnostics ?? []).filter((d) => d.severity === "error"),
        ).toEqual([]);
        if (size.width >= 320) {
          expect(scene.empty).toBe(false);
          expect(scene.marks.length).toBeGreaterThan(0);
          expect(scene.targets?.length ?? 0).toBeGreaterThan(0);
        }
      });

  for (const type of TYPES) {
    it(`${type} — 행 0 은 빈 상태 · 역할 비면 설정 오류`, () => {
      expect(sceneOf(type, {}, []).empty).toBe(true);
      const broken = sceneOf(type, {
        dimension: "",
        metric: "",
        rowField: "",
        closeField: "",
        countField: undefined,
        valueFields: [],
      });
      expect(broken.empty).toBe(true);
      expect(broken.diagnostics?.some((d) => d.code === "role.missing")).toBe(
        true,
      );
    });
    it(`${type} — 음수 · 0 · 결측 행에서도 숫자 유한`, () => {
      const s = sampled(type);
      const rows = s.rows.map((row, i) => {
        const out: ChartRow = { ...row };
        for (const [k, v] of Object.entries(row))
          if (typeof v === "number")
            out[k] = i % 3 === 0 ? -v : i % 3 === 1 ? 0 : null;
        return out;
      });
      expect(finiteScene(sceneOf(type, {}, rows))).toEqual([]);
    });
    it(`${type} — 항목 하나 · 긴 한국어 라벨에서도 숫자 유한`, () => {
      const s = sampled(type);
      const dimension = s.props.dimension;
      const one = s.rows.slice(0, 1).map((row) => ({
        ...row,
        ...(dimension ? { [dimension]: row[dimension] } : {}),
      }));
      const longKo = s.rows.map((row) =>
        dimension &&
        typeof row[dimension] === "string" &&
        type !== "calendar" &&
        type !== "candlestick"
          ? {
              ...row,
              [dimension]: `아주 긴 한국어 범주 이름 ${String(row[dimension])}`,
            }
          : row,
      );
      expect(finiteScene(sceneOf(type, {}, one))).toEqual([]);
      expect(finiteScene(sceneOf(type, {}, longKo))).toEqual([]);
    });
    it(`${type} — 범주 · 행이 아주 많아도 기하가 음수 · NaN 이 아니다`, () => {
      const s = sampled(type);
      const dimension = s.props.dimension;
      const many: ChartRow[] = [];
      for (let k = 0; k < 60; k++)
        for (const row of s.rows)
          many.push(
            dimension && type !== "calendar" && type !== "candlestick"
              ? { ...row, [dimension]: `${String(row[dimension])}-${k}` }
              : row,
          );
      for (const size of [
        { width: 640, height: 360 },
        { width: 140, height: 78 },
        { width: 40, height: 30 },
      ]) {
        const scene = sceneOf(type, {}, many, size);
        expect(finiteScene(scene), `${size.width}`).toEqual([]);
        expect(
          scene.marks.filter((m) => m.kind === "rect" && (m.w < 0 || m.h < 0)),
          `${size.width}`,
        ).toEqual([]);
        expect(
          scene.marks.filter(
            (m) => m.kind === "path" && (m.bbox.w < 0 || m.bbox.h < 0),
          ),
          `${size.width}`,
        ).toEqual([]);
      }
    });
  }

  it("작은 상자 (Library 칸 140 × 78 · 147 × 83) — parallel 은 축 이름을 빼고도 선을 그린다 (Phase 5 live 에서 발견)", () => {
    for (const size of [
      { width: 140, height: 78 },
      { width: 147, height: 83 },
    ]) {
      const scene = sceneOf("parallel", {}, undefined, size);
      expect(
        scene.marks.filter((m) => m.kind === "path").length,
        `${size.width}`,
      ).toBeGreaterThan(0);
    }
  });

  it("작은 상자 (Library 표본 칸) — candlestick 거래량 · 이동평균 이름, parallel 축 끝 값을 내지 않는다", () => {
    const small = { width: 180, height: 110 };
    const texts = (scene: ChartScene) =>
      scene.marks
        .filter((m) => m.kind === "text")
        .map((m) => m.kind === "text" && m.text);
    // 저장된 차트 — 거래량은 이름이 같은 열로 읽히고 이동평균은 적은 값.
    const averaged = { movingAverages: ["5", "20"] };
    const candle = sceneOf("candlestick", averaged, undefined, small);
    expect(candle.marks.some((m) => m.kind === "rect")).toBe(false);
    expect(texts(candle).some((t) => /^MA/.test(String(t)))).toBe(false);
    const big = sceneOf("candlestick", { ...averaged, volumeField: "volume" });
    expect(big.marks.some((m) => m.kind === "rect")).toBe(true);
    expect(texts(big).some((t) => /^MA5/.test(String(t)))).toBe(true);
    const tickTexts = (scene: ChartScene) =>
      scene.marks.filter((m) => m.kind === "text" && m.role === "tick").length;
    expect(tickTexts(sceneOf("parallel", {}, undefined, small))).toBe(0);
    expect(tickTexts(sceneOf("parallel"))).toBe(10);
    // 합친 봉의 축 글자는 첫 기간만.
    expect(
      candle.axes.flatMap((a) => a.ticks).some((t) => t.text.includes("~")),
    ).toBe(false);
  });

  it("판독 MEDIUM — 그룹 · 행 이름이 수천이어도 펼치기 인자 상한에 걸리지 않는다", () => {
    const groups = (n: number) =>
      Array.from({ length: n * 2 }, (_, i) => ({ g: `g${i >> 1}`, v: i % 7 }));
    for (const [type, patch, rows] of [
      ["ridgeline", { dimension: "g", metric: "v" }, groups(2000)],
      ["box", { dimension: "g", metric: "v", shape: "violin" }, groups(3000)],
      [
        "heatmap",
        { dimension: "x", rowField: "y", metric: "v" },
        Array.from({ length: 130_000 }, (_, i) => ({
          x: "a",
          y: `r${i}`,
          v: i,
        })),
      ],
    ] as const)
      expect(
        () => sceneOf(type, patch as Partial<ChartProps>, rows as ChartRow[]),
        type,
      ).not.toThrow();
  });

  it("판독 MEDIUM — candlestick 은 시각 전체로 정렬한다 (같은 날 시간봉 · epoch)", () => {
    const hourly = [
      "2025-01-03T10:00:00Z",
      "2025-01-03T09:00:00Z",
      "2025-01-02T10:00:00Z",
      "2025-01-02T09:00:00Z",
    ].map((date, i) => ({ date, close: 10 - i }));
    const order = (rows: ChartRow[]) =>
      candlestickModel(
        ctxOf("candlestick", { dimension: "date", closeField: "close" }, rows),
      )!.candles.map((q) => q.c);
    expect(order(hourly)).toEqual([7, 8, 9, 10]);
    const epoch = [
      { date: Date.UTC(2025, 0, 2), close: 2 },
      { date: Date.UTC(2025, 0, 1), close: 1 },
    ];
    expect(order(epoch)).toEqual([1, 2]);
  });

  it("숫자 옵션이 NaN · 문자여도 기본값으로", () => {
    for (const [type, patch] of [
      [
        "histogram",
        { bins: NaN, binWidth: NaN, edges: ["x"], percentiles: ["p", "pp50"] },
      ],
      ["beeswarm", { dotRadius: NaN }],
      ["ridgeline", { overlap: NaN, bandwidth: "x" }],
      ["calendar", { weekStart: NaN, cellGap: "x" }],
      ["candlestick", { movingAverages: ["x", NaN], valueMin: NaN }],
      ["box", { whiskers: ["x", 200] }],
    ] as const)
      expect(
        finiteScene(sceneOf(type, patch as unknown as Partial<ChartProps>)),
        type,
      ).toEqual([]);
  });

  it("histogram 모양 dots · step · 밀도 곡선 · log 도 숫자 유한", () => {
    for (const patch of [
      { shape: "dots" },
      { shape: "step" },
      { kde: true },
      { log: true },
      { shape: "step", color: "g" },
    ] as const) {
      const rows =
        "color" in patch
          ? distributionFamily
              .sample("histogram")
              .map((r, i) => ({ ...r, g: i % 2 ? "A" : "B" }))
          : undefined;
      const scene = sceneOf("histogram", patch as Partial<ChartProps>, rows);
      expect(finiteScene(scene), JSON.stringify(patch)).toEqual([]);
      expect(scene.marks.length).toBeGreaterThan(0);
    }
  });

  it("box 모양 violin · both · 수염 백분위도 숫자 유한", () => {
    for (const patch of [
      { shape: "violin" },
      { shape: "both" },
      { whiskers: [5, 95] },
    ] as const)
      expect(
        finiteScene(sceneOf("box", patch as Partial<ChartProps>)),
        JSON.stringify(patch),
      ).toEqual([]);
  });
});

describe("histogram 막대 단색 (참조 전수 맞춤 2026-12-28 — 그전 기본 막대의 gradient)", () => {
  it("구간 막대는 한 계열 색이고 명암이 없다", () => {
    const bars = sceneOf("histogram").marks.filter(
      (m): m is Extract<Mark, { kind: "path" }> =>
        m.kind === "path" &&
        (m.fillPaint !== undefined || m.fillSeries !== undefined) &&
        m.bbox.h > 0,
    );
    expect(bars.length).toBeGreaterThan(0);
    for (const b of bars) {
      expect(b.fillGradient).toBeUndefined();
      expect([b.fillSeries, b.fillOpacity]).toEqual([0, 1]);
    }
  });
});

describe("reaviz 프로퍼티 — heatmap · calendar 칸 (HeatmapSeries padding · HeatmapCell rx)", () => {
  const cells = (scene: ChartScene) =>
    scene.marks.filter(
      (m) => m.kind === "path" && "brighten" in m && m.brighten,
    ) as Extract<ChartScene["marks"][number], { kind: "path" }>[];
  const radiusOf = (d: string) => Number(/A([^,]+),/.exec(d)?.[1] ?? 0);
  it("heatmap cellPadding — 틈 % 가 크면 칸이 작다 · 기본 30 % (reaviz `Heatmap`)", () => {
    const base = cells(sceneOf("heatmap"));
    const thirty = cells(sceneOf("heatmap", { cellPadding: 30 }));
    expect(thirty.map((m) => m.d)).toEqual(base.map((m) => m.d));
    const wide = cells(sceneOf("heatmap", { cellPadding: 40 }));
    expect(wide[0].bbox.w).toBeLessThan(base[0].bbox.w);
  });
  it("cellRadius — heatmap · calendar 기본 2 (reaviz `HeatmapCell` `rx`) · 0 이면 각진 칸", () => {
    expect(radiusOf(cells(sceneOf("heatmap"))[0].d)).toBe(2);
    expect(cells(sceneOf("heatmap", { cellRadius: 0 }))[0].d).not.toMatch(/A/);
    expect(radiusOf(cells(sceneOf("heatmap", { cellRadius: 5 }))[0].d)).toBe(5);
    const cal = cells(sceneOf("calendar"));
    expect(radiusOf(cal[0].d)).toBe(2);
    expect(cells(sceneOf("calendar", { cellRadius: 0 }))[0].d).not.toMatch(/A/);
  });
});

describe("calendar — reaviz `CalendarHeatmap` 기본 (2026-12-01 기본값 맞추기)", () => {
  const filled = (scene: ChartScene) =>
    scene.marks.filter(
      (m) => m.kind === "path" && "fillPaint" in m && m.fillPaint,
    ) as Extract<ChartScene["marks"][number], { kind: "path" }>[];
  const day = (iso: string, value: number) => ({ date: iso, commits: value });
  const rows = [
    day("2024-01-01", 3),
    day("2024-01-02", 0),
    day("2024-01-03", 5),
    day("2024-01-04", 1),
  ] as ChartRow[];
  it("칸 간격 = 칸 자리의 30 % (`padding={0.3}`) · `cellPadding` 이 바꾼다 · 그전 px `cellGap` 은 읽지 않는다", () => {
    const a = filled(sceneOf("calendar", {}, rows));
    // 1 일 (월) · 3 일 (수) — 같은 주 열, 두 칸 아래.
    const [d1, d3] = [a[0], a[1]];
    const step = (d3.bbox.y - d1.bbox.y) / 2;
    expect(d1.bbox.h / step).toBeCloseTo(0.7, 2);
    const p10 = filled(sceneOf("calendar", { cellPadding: 10 }, rows));
    expect(p10[0].bbox.h / ((p10[1].bbox.y - p10[0].bbox.y) / 2)).toBeCloseTo(
      0.9,
      2,
    );
    // 칸을 붙이려면 `cellPadding` 0 — 그전 px `cellGap` (0 포함) 은 그림을 바꾸지 않는다 (사용자 결정).
    const p0 = filled(sceneOf("calendar", { cellPadding: 0 }, rows));
    expect((p0[1].bbox.y - p0[0].bbox.y) / 2 - p0[0].bbox.h).toBeCloseTo(0, 1);
    for (const cellGap of [0, 2])
      expect(JSON.stringify(sceneOf("calendar", { cellGap }, rows).marks)).toBe(
        JSON.stringify(sceneOf("calendar", {}, rows).marks),
      );
  });
  it('0 · 빈 날은 칠하지 않는다 (`emptyColor="transparent"`) — 가리키기 대상은 남는다', () => {
    const scene = sceneOf("calendar", {}, rows);
    expect(filled(scene).some((m) => m.fillPaint === "step-0")).toBe(false);
    expect(filled(scene)).toHaveLength(3);
    expect(scene.targets!.some((t) => t.title === "2024-01-02")).toBe(true);
  });
});
