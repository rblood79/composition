/**
 * ADR-306 G4 — category family 손계산 fixture (breakdown §7.1 · 외부 oracle) + 진단 · 예산 · 크기 표.
 *
 * 수치는 ztd-charts 0.5.0 (`3c4376c`) 식을 손으로 푼 값이다 — 코드 출력으로 만들지 않았다:
 * - waffle (가장 큰 나머지): [38, 33, 29] / 100 칸 = 그대로 · [1, 1, 1] → 33.3 씩 → 바닥 33 · 남은 1 칸은
 *   첫 항목 → [34, 33, 33] · valueMax 200 에 [50, 30] → 정확히 [25, 15] · 칸 합 40 (= 80 / 200).
 * - pareto 표본 합 100: 누적 54 · 79 · 86 … 100 — 기준 80 이면 강조 2 개 (79 < 79.5 · 다음 86 > 80.5).
 * - funnel [1000, 600, 150]: 이전 대비 60 % · 25 % → 강조 = 3 단계 · 첫 대비 60 % · 15 %.
 * - waterfall 표본: 3200 → +1100 → +450 → −380 → −270 → 합계 (값 없음 = 누적 4100). domain
 *   `fitDomain(0, 4750, 3)`: step 2000 · 6000 − 4750 > 600 → 4750 × 1.07 = 5082.5.
 * - lollipop 표본 [14 … 82]: `fitDomain(14, 82, 4)` → 0 포함 · step 20 · 100 − 82 > 6 → 87.74.
 * - stream silhouette [[1, 2], [3, 4]]: 위치마다 합의 절반 아래에서 쌓는다 → s0 [−2, −1] · [−3, −1],
 *   s1 [−1, 2] · [−1, 3].
 * - bump 값 → 순위: 한 시점의 값 [10, 30, 20] → [3, 1, 2].
 * - marimekko 표본: 열 합 Search 45 · PMax 35 · Social 20 (합 100).
 * - skyline: 폭 600 · 기간 14 → 칸 600 / 14.55 ≥ 20 → 합치지 않음 · 기간 10 을 3 개씩 → 첫 묶음 [0, 1)
 *   (10 − 3 × 3 = 1 — 덜 찬 묶음이 가장 오래된 쪽) · 둘째 [1, 4).
 */
import { describe, expect, it } from "vitest";
import { areaFillGradient } from "../../marks/area";
import { approxTextWidth, r2 } from "../../scales";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
} from "../../computeChartScene";
import { getChartDescriptor, pinFunnelOrientation } from "../../authoring";
import { chartFunnelOrientation } from "../../chartKinds";
import type { ChartProps, ChartRow, ChartScene, Mark } from "../../types";
import { categoryFamily, CATEGORY_TYPES } from "../category";
import {
  funnelModel,
  lollipopModel,
  paretoModel,
  segmentedModel,
  waffleModel,
  waterfallModel,
} from "../category/bars";
import { groupRange, marimekkoModel, mergeFactor } from "../category/blocks";
import { categoryContext } from "../category/common";
import { bumpModel, slopeModel, sparklineModel } from "../category/lines";
import { allocateCells, ranks, stack } from "../shapes";

type CategoryType = (typeof CATEGORY_TYPES)[number];
const SIZE = { width: 640, height: 360 };
const props = (patch: Partial<ChartProps>): ChartProps => ({
  ...CHART_DEFAULT_PROPS,
  ...patch,
});
const sampled = (type: CategoryType, patch: Partial<ChartProps> = {}) => ({
  // 새로 만든 차트와 같은 값 — 기본값 위에 새 차트 전용 값 (`initial` — sparkline 곡선).
  props: props({
    ...getChartDescriptor(type).defaults,
    ...getChartDescriptor(type).initial,
    chartType: type,
    showTooltip: true,
    ...categoryFamily.sampleProps(type),
    ...patch,
  }),
  rows: categoryFamily.sample(type),
});
const ctxOf = (
  type: CategoryType,
  patch: Partial<ChartProps> = {},
  rows?: ChartRow[],
) => {
  const s = sampled(type, patch);
  return categoryContext(s.props, rows ?? s.rows, SIZE, CHART_DEFAULT_METRICS);
};
const sceneOf = (
  type: CategoryType,
  patch: Partial<ChartProps> = {},
  rows?: ChartRow[],
  size = SIZE,
): ChartScene => {
  // funnel 의 묶음 글자 배치를 본다 — 새 차트의 split 배치는 `adr352FunnelSplit.test.ts`.
  const s = sampled(
    type,
    type === "funnel" ? { stageLabelPosition: "middle", ...patch } : patch,
  );
  return categoryFamily.buildScene(
    s.props,
    rows ?? s.rows,
    size,
    CHART_DEFAULT_METRICS,
  );
};

/** scene 안의 모든 숫자가 유한한가 (path 문자열의 NaN 포함). */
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
    }
  };
  scene.marks.forEach((m, i) => check(m, `marks[${i}]`));
  scene.axes.forEach((a, i) => {
    a.grid.forEach((m, j) => check(m, `axes[${i}].grid[${j}]`));
    a.ticks.forEach((m, j) => check(m, `axes[${i}].ticks[${j}]`));
  });
  return bad;
}

describe("ADR-306 G4 — 공용 계산 (손계산)", () => {
  it("allocateCells — 합은 칸 수 (반올림 뒤에도)", () => {
    expect(allocateCells([38, 33, 29], 100)).toEqual([38, 33, 29]);
    expect(allocateCells([1, 1, 1], 100)).toEqual([34, 33, 33]);
    expect(allocateCells([50, 30], 100, 200)).toEqual([25, 15]);
  });
  it("stack silhouette · ranks", () => {
    const st = stack(
      [
        [1, 2],
        [3, 4],
      ],
      "silhouette",
    );
    expect(st.y0).toEqual([
      [-2, -3],
      [-1, -1],
    ]);
    expect(st.y1).toEqual([
      [-1, -1],
      [2, 3],
    ]);
    expect(ranks([10, 30, 20])).toEqual([3, 1, 2]);
  });
  it("skyline 합치기 · 묶음 범위", () => {
    expect(mergeFactor(600, 14)).toBe(1);
    expect(groupRange(0, 10, 3)).toEqual([0, 1]);
    expect(groupRange(1, 10, 3)).toEqual([1, 4]);
  });
});

describe("ADR-306 G4 — category 모델 (손계산)", () => {
  it("waffle — 칸 합 100 · 첫 항목 강조", () => {
    const model = waffleModel(
      ctxOf("waffle", {}, [
        { segment: "A", customers: 38 },
        { segment: "B", customers: 33 },
        { segment: "C", customers: 29 },
      ]),
    )!;
    expect(model.counts).toEqual([38, 33, 29]);
    expect(model.counts.reduce((a, b) => a + b, 0)).toBe(100);
  });
  it("pareto — 마지막 누적 100 % · 기준 80 강조 2", () => {
    const model = paretoModel(ctxOf("pareto"))!;
    expect(
      model.bars.map((b) => Math.round(b.cum * 10) / 10).slice(0, 3),
    ).toEqual([54, 79, 86]);
    expect(model.bars[model.bars.length - 1].cum).toBeCloseTo(100, 10);
    expect(model.bars.filter((b) => b.hi)).toHaveLength(2);
  });
  it("funnel — 이전 대비 · 첫 대비 · 가장 낮은 전환 강조", () => {
    const rows = [
      { stage: "A", users: 1000 },
      { stage: "B", users: 600 },
      { stage: "C", users: 150 },
    ];
    const prev = funnelModel(ctxOf("funnel", {}, rows))!;
    expect(prev.stages.map((s) => s.rate)).toEqual([null, 60, 25]);
    expect(prev.hi).toBe(2);
    const first = funnelModel(ctxOf("funnel", { rateBase: "first" }, rows))!;
    expect(first.stages.map((s) => s.rate)).toEqual([null, 60, 15]);
  });
  it("waterfall — 누적 · 값 없는 합계 = 누적 · domain", () => {
    const model = waterfallModel(ctxOf("waterfall"))!;
    expect(model.steps.map((s) => [s.start, s.end])).toEqual([
      [0, 3200],
      [3200, 4300],
      [4300, 4750],
      [4750, 4370],
      [4370, 4100],
      [0, 4100],
    ]);
    expect(model.steps.map((s) => s.total)).toEqual([
      true,
      false,
      false,
      false,
      false,
      true,
    ]);
    expect(model.domain[0]).toBe(0);
    expect(model.domain[1]).toBeCloseTo(5082.5, 10);
    // 표본은 이미 합계 행으로 끝난다 — End Total 이 같은 막대를 더하지 않는다.
    const end = waterfallModel(ctxOf("waterfall", { endTotal: true }))!;
    expect(end.steps).toEqual(model.steps);
  });
  it("lollipop — 큰 순서 · 0 포함 domain · 최댓값 강조", () => {
    const model = lollipopModel(ctxOf("lollipop", { sort: "ascending" }))!;
    expect(model.items[0].value).toBe(14);
    expect(model.domain[0]).toBe(0);
    expect(model.domain[1]).toBeCloseTo(87.74, 10);
    expect(model.items[model.hi].value).toBe(82);
  });
  it("segmented — 비중 합 1 · 0 이하는 0", () => {
    const model = segmentedModel(
      ctxOf("segmented", {}, [
        { method: "a", amount: 3 },
        { method: "b", amount: -5 },
        { method: "c", amount: 1 },
      ]),
    )!;
    expect(model.total).toBe(4);
    expect(model.parts.map((p) => p.share)).toEqual([0.75, 0.25, 0]);
  });
  it("marimekko — 열 합 · 합계", () => {
    const model = marimekkoModel(ctxOf("marimekko"))!;
    expect(model.cols).toEqual(["Search", "PMax", "Social"]);
    expect(model.colTotals.map((v) => Math.round(v * 10) / 10)).toEqual([
      45, 35, 20,
    ]);
    expect(model.total).toBeCloseTo(100, 10);
  });
  it("bump — group 형태 (ADR-312 — `dataMode` 로 고름) 는 값으로 순위 · 가장 많이 오른 계열 강조", () => {
    const rows = [
      { m: "1", app: "A", v: 10 },
      { m: "1", app: "B", v: 30 },
      { m: "1", app: "C", v: 20 },
      { m: "2", app: "A", v: 40 },
      { m: "2", app: "B", v: 30 },
      { m: "2", app: "C", v: 20 },
    ];
    const model = bumpModel(
      ctxOf(
        "bump",
        { dimension: "m", color: "app", metric: "v", dataMode: "group" },
        rows,
      ),
    )!;
    expect(model.lines.map((l) => l.ranks)).toEqual([
      [3, 1],
      [1, 2],
      [2, 3],
    ]);
    expect(model.lines.find((l) => l.hi)?.name).toBe("A");
  });
  it("slope — 첫 · 끝 시점 · pair 형태 (ADR-312 — 항목 = `color` 는 형태와 무관)", () => {
    const group = slopeModel(ctxOf("slope"))!;
    expect(group.periods).toEqual(["2024", "2025"]);
    expect(group.items.find((it) => it.label === "Our brand")).toMatchObject({
      a: 18,
      b: 27,
    });
    expect(group.items[group.hi].label).toBe("Our brand");
    const columns = slopeModel(
      ctxOf(
        "slope",
        {
          color: "name",
          dataMode: "pair",
          startField: "y1",
          endField: "y2",
        },
        [
          { name: "x", y1: 1, y2: 5 },
          { name: "y", y1: 4, y2: 2 },
        ],
      ),
    )!;
    expect(columns.periods).toEqual(["y1", "y2"]);
    expect(columns.items.map((it) => [it.a, it.b])).toEqual([
      [1, 5],
      [4, 2],
    ]);
  });
  it("sparkline — 끝의 빈 값은 건너뛴 마지막 값", () => {
    const model = sparklineModel(
      ctxOf("sparkline", {}, [
        { day: "1", revenue: 3 },
        { day: "2", revenue: 5 },
        { day: "3", revenue: null },
      ]),
    )!;
    expect(model.last).toBe(1);
  });
});

describe("ADR-306 G4 — 12 종 scene (표본 · 경계 입력)", () => {
  for (const type of CATEGORY_TYPES)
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

  for (const type of CATEGORY_TYPES) {
    it(`${type} — 행 0 은 빈 상태 · 역할 비면 설정 오류`, () => {
      expect(sceneOf(type, {}, []).empty).toBe(true);
      const broken = sceneOf(type, {
        dimension: "",
        metric: "",
        color: undefined,
        dataMode: "group",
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
  }

  it("예산 — rowCap 을 넘으면 앞 행만 + budget.rowsTruncated", () => {
    const rows = Array.from(
      { length: CHART_DEFAULT_METRICS.rowCap + 5 },
      (_, i) => ({
        feature: `f${i}`,
        usage: i,
      }),
    );
    const scene = sceneOf("lollipop", {}, rows);
    expect(
      scene.diagnostics?.some((d) => d.code === "budget.rowsTruncated"),
    ).toBe(true);
  });

  it("작은 상자 (Library 표본 칸 140×78) — 범례 · 겹치는 보조 라벨을 내지 않는다", () => {
    const small = { width: 140, height: 78 };
    expect(sceneOf("marimekko", {}, undefined, small).legend).toBeNull();
    expect(sceneOf("marimekko").legend).not.toBeNull();
    const texts = (scene: ChartScene) =>
      scene.marks.filter((m) => m.kind === "text").length;
    expect(texts(sceneOf("bump", {}, undefined, small))).toBe(0);
    expect(texts(sceneOf("bump"))).toBeGreaterThan(0);
    const skyline = sceneOf("skyline", {}, undefined, small);
    expect(skyline.legend).toBeNull();
    expect(
      skyline.marks.some(
        (m) => m.kind === "text" && /Peak|Front peak/.test(m.text),
      ),
    ).toBe(false);
  });

  /** 범주 수천 개 · 아주 작은 · 큰 상자에서 rect 폭 · 높이가 음수 · NaN 이 아니다 (판독 MEDIUM — marimekko). */
  for (const type of CATEGORY_TYPES)
    it(`${type} — 범주가 아주 많아도 기하가 음수 · NaN 이 아니다`, () => {
      const s = sampled(type);
      const dimension = s.props.dimension;
      const many: ChartRow[] = [];
      for (let k = 0; k < 400; k++)
        for (const row of s.rows)
          many.push({ ...row, [dimension]: `${String(row[dimension])}-${k}` });
      for (const size of [
        { width: 640, height: 360 },
        { width: 140, height: 78 },
        { width: 40, height: 30 },
      ]) {
        const scene = sceneOf(type, {}, many, size);
        expect(finiteScene(scene), `${size.width}`).toEqual([]);
        const negative = scene.marks.filter(
          (m) => m.kind === "rect" && (m.w < 0 || m.h < 0),
        );
        expect(negative, `${size.width}`).toEqual([]);
      }
    });

  it("숫자 옵션이 NaN · 문자여도 기본값으로 (waffle cells · columns · skyline depth)", () => {
    for (const [type, patch] of [
      ["waffle", { cells: NaN, columns: NaN }],
      ["waffle", { cells: "x", columns: null }],
      ["skyline", { depth: NaN }],
    ] as const)
      expect(
        finiteScene(sceneOf(type, patch as unknown as Partial<ChartProps>)),
        type,
      ).toEqual([]);
  });
});

describe("family 막대 gradient (기본 막대와 같은 값 — 사용자 결정 2026-11-30)", () => {
  const barPaths = (scene: ChartScene) =>
    scene.marks.filter(
      (m): m is Extract<Mark, { kind: "path" }> =>
        m.kind === "path" && m.fillPaint !== undefined && m.bbox.h > 0,
    );

  it("pareto 막대는 바닥선 쪽이 옅다", () => {
    const bars = barPaths(sceneOf("pareto"));
    expect(bars.length).toBeGreaterThan(0);
    for (const b of bars)
      expect(b.fillGradient).toEqual(
        areaFillGradient(b.bbox, "vertical", r2(b.bbox.y + b.bbox.h)),
      );
  });

  it("waterfall 막대는 출발 값 쪽이 옅다 — 오르는 단계 · 합계는 아래, 내리는 단계는 위", () => {
    const bars = barPaths(sceneOf("waterfall"));
    expect(bars.some((b) => b.fillPaint === "negative")).toBe(true);
    for (const b of bars) {
      const start =
        b.fillPaint === "negative" ? b.bbox.y : r2(b.bbox.y + b.bbox.h);
      const expected = areaFillGradient(b.bbox, "vertical", start);
      expect(b.fillGradient!.stops).toEqual(expected.stops);
      expect(b.fillGradient!.y1).toBeCloseTo(expected.y1, 1);
      expect(b.fillGradient!.y2).toBeCloseTo(expected.y2, 1);
    }
  });
});

describe("sparkline · funnel gradient (family gradient — 사용자 결정 2026-11-30)", () => {
  const paths = (scene: ChartScene) =>
    scene.marks.filter(
      (m): m is Extract<Mark, { kind: "path" }> => m.kind === "path",
    );

  it("sparkline 면 — 바닥 0 → 꼭대기 0.35 로 사라지는 단색 (ADR-352) · 빗금은 고른 때 · 선 3 (선 모양은 2)", () => {
    const all = paths(sceneOf("sparkline", { shape: "area" }));
    const area = all.find((m) => m.fillPaint === "accent")!;
    expect(area.fillOpacity).toBeUndefined();
    expect(area.fillGradient?.stops).toEqual([
      { offset: 0, opacity: 0 },
      { offset: 1, opacity: 0.35 },
    ]);
    expect(area.fillPattern).toBeUndefined();
    expect(all.find((m) => m.strokePaint === "accent")!.strokeWidth).toBe(3);
    const line = paths(sceneOf("sparkline", { shape: "line" }));
    expect(line.find((m) => m.strokePaint === "accent")!.strokeWidth).toBe(2);
    expect(line.some((m) => m.fillPattern)).toBe(false);
    const striped = paths(
      sceneOf("sparkline", { shape: "area", fillPattern: "stripes" }),
    ).find((m) => m.fillPattern === "stripes")!;
    expect(striped.fillGradient?.stops.at(-1)).toEqual({
      offset: 0.8,
      opacity: 1,
    });
    // 바닥이 아래 (y1 > y2).
    expect(area.fillGradient!.y1).toBeGreaterThan(area.fillGradient!.y2);
    const bars = paths(sceneOf("sparkline", { shape: "bar" })).filter(
      (m) => m.fillPaint !== undefined,
    );
    expect(bars.length).toBeGreaterThan(0);
    for (const b of bars) expect(b.fillGradient).toBeDefined();
  });

  it("funnel Bar = Area 를 세로로 돌린 역삼각형 — 단계 조각 4 (이음 없음) · 팔레트 첫 색 · 세로 흐름 gradient · 경계선 가로 · curve 그대로 (사용자 2026-12-01)", () => {
    const bar = sceneOf("funnel", { funnelOrientation: "vertical" });
    const pieces = paths(bar);
    expect(pieces).toHaveLength(4);
    for (const m of pieces) {
      expect(m.brighten).toBeDefined();
      expect(m.fillSeries).toBe(0);
      expect(m.fillPaint).toBeUndefined();
      // 세로 흐름 — 위가 진하다.
      expect(m.fillGradient!.x1).toBe(m.fillGradient!.x2);
      expect(m.fillGradient!.y2).toBeGreaterThan(m.fillGradient!.y1);
      expect(m.fillGradient!.stops).toEqual([
        { offset: 0, opacity: 1 },
        { offset: 0.8, opacity: 0.5 },
      ]);
    }
    // 위 단계가 넓다 (역삼각형).
    expect(pieces[0].bbox.w).toBeGreaterThan(pieces[3].bbox.w);
    expect(pieces[0].bbox.y).toBeLessThan(pieces[3].bbox.y);
    const grid = bar.marks.filter(
      (m): m is Extract<Mark, { kind: "line" }> =>
        m.kind === "line" && m.role === "grid",
    );
    expect(grid).toHaveLength(3);
    for (const g of grid) expect(g.y1).toBe(g.y2);
    expect(pieces[0].d).toMatch(/ C /);
    expect(
      paths(
        sceneOf("funnel", { funnelOrientation: "vertical", curve: "linear" }),
      )[0].d,
    ).not.toMatch(/ C /);
  });

  it("funnel 막대 모양 글자 = Area 의 묶음 — 값 두 배 · 이름 · 「62% vs. previous」 (오른쪽 전환율 열 없음)", () => {
    const texts = sceneOf("funnel", {
      funnelOrientation: "vertical",
    }).marks.filter(
      (m): m is Extract<Mark, { kind: "text" }> => m.kind === "text",
    );
    expect(texts.find((t) => t.text === "10,000")?.fontScale).toBe(2);
    expect(texts.some((t) => t.text === "62% vs. previous")).toBe(true);
    expect(texts.some((t) => t.text === "vs. previous")).toBe(false);
  });
});

describe("funnel 기본 = reaviz FunnelChart (가로 깔때기 — 사용자 결정 2026-12-01)", () => {
  const SAMPLE = [10000, 6200, 1900, 760];
  const fills = (s: ChartScene) =>
    s.marks.filter(
      (m): m is Extract<Mark, { kind: "path" }> =>
        m.kind === "path" && m.fillSeries !== undefined,
    );
  it("새 차트 = 가로 Area · 세로는 프리셋 Vertical (방향과 모양은 따로 — funnel 전용 방향 칸)", () => {
    const d = getChartDescriptor("funnel");
    expect(d.defaults.shape).toBe("area");
    expect(d.defaults.funnelOrientation).toBe("horizontal");
    expect(d.presets.find((p) => p.id === "vertical")?.patch).toMatchObject({
      funnelOrientation: "vertical",
      shape: "area",
    });
    expect(d.options).toContain("funnelOrientation");
    expect(d.options).not.toContain("orientation");
  });

  // Codex 종료 판독 2026-12-01 — 공용 `orientation` 의 binding 기본 vertical 이 해석 props 에 들어와 방향 없이 저장된
  //   가로 Area · Layered 가 세로로 바뀌고 (640 × 120 에서 마지막 단계가 잘렸다), 그 칸을 쓰면 알 수 없다.
  it.each(["area", "layered"])(
    "방향 없이 저장된 %s 는 가로 그대로 (공용 orientation: vertical 이 들어와도) · 단계 넷",
    (shape) => {
      const scene = sceneOf(
        "funnel",
        { shape, orientation: "vertical", funnelOrientation: undefined },
        undefined,
        { width: 640, height: 120 },
      );
      const pieces = fills(scene);
      expect(pieces.length).toBe(shape === "layered" ? 12 : 4);
      // 가로 — gradient 가 왼쪽 → 오른쪽.
      expect(pieces[0].fillGradient!.y1).toBe(pieces[0].fillGradient!.y2);
    },
  );
  it("방향 없이 저장된 그전 막대 깔때기 (모양 값 없음) 는 세로", () => {
    const pieces = fills(
      sceneOf("funnel", { shape: undefined, funnelOrientation: undefined }),
    );
    expect(pieces[0].fillGradient!.x1).toBe(pieces[0].fillGradient!.x2);
  });

  // Codex 종료 판독 2026-12-01 — 둘째.
  it("세로 Label Position — 낮은 줄 (640 × 140) 에서도 Top ≤ Middle ≤ Bottom", () => {
    const nameY = (stageLabelPosition: "top" | "middle" | "bottom") =>
      sceneOf(
        "funnel",
        { funnelOrientation: "vertical", stageLabelPosition },
        undefined,
        { width: 640, height: 140 },
      ).marks.find(
        (m): m is Extract<Mark, { kind: "text" }> =>
          m.kind === "text" && m.text === "Cart",
      )!.y;
    expect(nameY("top")).toBeLessThanOrEqual(nameY("middle"));
    expect(nameY("middle")).toBeLessThanOrEqual(nameY("bottom"));
  });

  it("Shape 쓰기는 방향 값이 없는 funnel 의 지금 방향을 같이 싣는다 (세로 저장본이 Layered 로 눕지 않는다)", () => {
    const reader =
      (props: Record<string, unknown>) =>
      (key: string): unknown =>
        props[key];
    // 그전 막대 깔때기 (모양 값 없음) → 세로를 싣는다.
    expect(
      pinFunnelOrientation(
        { shape: "layered" },
        reader({ chartType: "funnel" }),
      ),
    ).toEqual({ shape: "layered", funnelOrientation: "vertical" });
    // 방향 없이 저장된 가로 Area → 가로를 싣는다.
    expect(
      pinFunnelOrientation(
        { shape: "layered" },
        reader({ chartType: "funnel", shape: "area" }),
      ),
    ).toEqual({ shape: "layered", funnelOrientation: "horizontal" });
    // 방향이 이미 있거나 다른 종류 · 다른 칸이면 그대로.
    for (const [patch, props] of [
      [
        { shape: "layered" },
        { chartType: "funnel", funnelOrientation: "vertical" },
      ],
      [{ shape: "bar" }, { chartType: "sparkline" }],
      [{ curve: "step" }, { chartType: "funnel" }],
    ] as const)
      expect(pinFunnelOrientation(patch, reader(props))).toEqual(patch);
    // 실은 방향은 그리기 판정과 같다.
    const pinned = pinFunnelOrientation(
      { shape: "layered" },
      reader({ chartType: "funnel" }),
    );
    expect(chartFunnelOrientation(pinned)).toBe("vertical");
  });

  it("가로 이름 줄바꿈 — 열보다 긴 이름은 단어 사이에서 아래로 쌓고 전환율은 그 아래 (reaviz `wrapText`, 2026-12-01)", () => {
    const LONG = "Checkout payment details confirmed";
    const rows = [
      { stage: "Visit", users: 4000 },
      { stage: LONG, users: 1900 },
      { stage: "Purchase", users: 800 },
    ];
    const read = (stageLabelPosition: "top" | "middle" | "bottom") => {
      const texts = sceneOf("funnel", { stageLabelPosition }, rows, {
        width: 420,
        height: 360,
      }).marks.filter(
        (m): m is Extract<Mark, { kind: "text" }> => m.kind === "text",
      );
      const first = texts.find((t) => t.text.startsWith("Checkout"))!;
      const names = texts.filter((t) => t.role === "legend" && t.x === first.x);
      const rate = texts.find((t) => t.role === "tick" && t.x === first.x)!;
      return { names, rate };
    };
    const middle = read("middle");
    expect(middle.names.length).toBeGreaterThan(1);
    expect(middle.names.map((t) => t.text).join(" ")).toBe(LONG);
    expect(middle.names.every((t) => !t.text.includes("…"))).toBe(true);
    // 줄 간격 = 글자 1.25, 전환율은 마지막 이름 줄 아래 (글자 1.4).
    const ys = middle.names.map((t) => t.y);
    for (let k = 1; k < ys.length; k++)
      expect(ys[k] - ys[k - 1]).toBeCloseTo(13.75, 1);
    expect(middle.rate.y - ys[ys.length - 1]).toBeCloseTo(15.4, 1);
    // bottom — 마지막 이름 줄이 한 줄일 때의 자리 (전환율 줄 위), 첫 줄이 위로 올라간다.
    const bottom = read("bottom");
    expect(bottom.rate.y - bottom.names.at(-1)!.y).toBeCloseTo(15.4, 1);
    expect(bottom.rate.y).toBeCloseTo(360 - 12 - 10, 0);
    expect(bottom.names[0].y).toBeGreaterThan(middle.names[0].y);
  });

  it("세로 Label Position — 단계 줄 안 위 · 가운데 · 아래 (칸 이름 그대로, 가로 자리는 가운데)", () => {
    const nameY = (stageLabelPosition: "top" | "middle" | "bottom") => {
      const t = sceneOf("funnel", {
        funnelOrientation: "vertical",
        stageLabelPosition,
      }).marks.find(
        (m): m is Extract<Mark, { kind: "text" }> =>
          m.kind === "text" && m.text === "Cart",
      )!;
      expect(t.anchor).toBe("middle");
      return t.y;
    };
    expect(nameY("top")).toBeLessThan(nameY("middle"));
    expect(nameY("middle")).toBeLessThan(nameY("bottom"));
  });

  it("세로 Layered — 층 셋이 세로로도 겹친다 (사용자 2026-12-01 「layered 도 분리해서 양쪽 다」)", () => {
    const pieces = fills(
      sceneOf("funnel", { funnelOrientation: "vertical", shape: "layered" }),
    );
    expect(pieces).toHaveLength(12);
    expect(new Set(pieces.map((p) => p.fillSeries))).toEqual(
      new Set([0, 1, 2]),
    );
    // 안쪽 층은 같은 단계의 바깥 층보다 좁다 (세로 — 단면은 가로 폭).
    expect(pieces[4].bbox.w).toBeLessThan(pieces[0].bbox.w);
    expect(pieces[4].fillGradient!.x1).toBe(pieces[4].fillGradient!.x2);
  });

  it("열마다 면 조각 하나 · 같은 가로 gradient (1 → 80 % 0.5) · 열 경계 세로선 2px", () => {
    const scene = sceneOf("funnel");
    const pieces = fills(scene);
    expect(pieces).toHaveLength(SAMPLE.length);
    const colW = scene.plot.w / SAMPLE.length;
    pieces.forEach((p, i) => {
      expect(p.fillSeries).toBe(0);
      // 모든 조각이 깔때기 전체 상자의 gradient 를 쓴다 — 한 면으로 이어 보인다.
      expect(p.fillGradient).toEqual(pieces[0].fillGradient);
      expect(p.bbox.x).toBeCloseTo(scene.plot.x + colW * i, 1);
      expect(p.bbox.w).toBeCloseTo(colW, 1);
    });
    const g = pieces[0].fillGradient!;
    expect(g.y1).toBe(g.y2);
    expect(g.x2 - g.x1).toBeCloseTo(scene.plot.w, 1);
    expect(g.stops).toEqual([
      { offset: 0, opacity: 1 },
      { offset: 0.8, opacity: 0.5 },
    ]);
    const dividers = scene.marks.filter(
      (m) => m.kind === "line" && m.role === "grid",
    );
    expect(dividers).toHaveLength(SAMPLE.length - 1);
    for (const line of dividers)
      if (line.kind === "line") {
        expect(line.width).toBe(2);
        expect(line.x1).toBe(line.x2);
        expect(line.y1).toBeCloseTo(scene.plot.y, 1);
        expect(line.y2).toBeCloseTo(scene.plot.y + scene.plot.h, 1);
      }
  });

  it("높이 = 값 (가운데 축 대칭 · 범위 [−nice max, nice max]) · 마지막 열은 평평", () => {
    const scene = sceneOf("funnel");
    const pieces = fills(scene);
    const cy = scene.plot.y + scene.plot.h / 2;
    const scale = scene.plot.h / 2 / 10000;
    // 조각 path 의 첫 점 = 그 열 왼끝 위 (반높이 = 값 × 배율), 아래 끝은 대칭.
    pieces.forEach((p, i) => {
      const [, x, y] = /^M ([\d.-]+) ([\d.-]+)/.exec(p.d)!.map(Number);
      expect(cy - y).toBeCloseTo(SAMPLE[i] * scale, 0);
      expect(p.d).toMatch(new RegExp(` ${x} ${r2(cy + SAMPLE[i] * scale)} Z$`));
    });
    const last = pieces[pieces.length - 1].d;
    const ys = [...last.matchAll(/ ([\d.]+) ([\d.]+)/g)].map((m) =>
      Number(m[2]),
    );
    // 마지막 열의 위 곡선은 같은 높이 (모든 위쪽 y 가 같다).
    const upper = ys.filter((y) => y < cy);
    expect(Math.max(...upper) - Math.min(...upper)).toBeLessThan(0.02);
  });

  it("열 글자 = 값 (두 배) 위 · 이름 아래 · 전환율 한 줄 — 칠 위면 그 자리 불투명도로 칠 위 글자색", () => {
    const scene = sceneOf("funnel");
    const texts = scene.marks.filter(
      (m): m is Extract<Mark, { kind: "text" }> => m.kind === "text",
    );
    const value = texts.find((t) => t.text === "10,000" || t.text === "10K");
    expect(value?.fontScale).toBe(2);
    const name = texts.find((t) => t.text === "Visit")!;
    expect(name.y).toBeGreaterThan(value!.y);
    expect(name.x).toBe(value!.x);
    expect(texts.some((t) => /^62% vs\. previous$/.test(t.text))).toBe(true);
    // 첫 열 = 칠 위 (gradient 왼끝 근처 — 불투명도 1 가까이), 칠 자리 0.
    expect(name.inkOn).toBe(0);
    expect(name.inkAlpha).toBeGreaterThan(0.85);
    // 줄마다 그 줄이 덮는 가로 구간의 칠로 판정 — Cart 열 (값이 줄어드는 열의 왼쪽 = 높은 자리) 이름은 칠 위.
    //   (판독 2026-12-01 — 열 전체 최솟값으로 보면 칠 위 글자가 바탕 글자색이었다.)
    expect(texts.find((t) => t.text === "Cart")?.inkOn).toBe(0);
    // 마지막 열 (760 / 10000 — 얇은 면) 의 큰 값 글자는 칠 밖으로 나가 바탕 글자색.
    const thin = texts.find((t) => t.text === "760")!;
    expect(thin.inkOn).toBeUndefined();
  });

  it("hover — 단계 조각이 대상 · 히트 = 그린 조각 · 강조 = 그 조각 · highlight 밖은 0.35", () => {
    const scene = sceneOf("funnel");
    const pieces = fills(scene);
    const targets = scene.targets ?? [];
    expect(targets).toHaveLength(SAMPLE.length);
    targets.forEach((t, i) => {
      expect(t.path).toBe(pieces[i].d);
      expect(pieces[i].brighten).toEqual([t.id]);
    });
    // 지정 없으면 흐리지 않는다 (reaviz — 막대 모양의 기본 강조는 없다).
    expect(pieces.every((p) => p.fillGradient!.stops[0].opacity === 1)).toBe(
      true,
    );
    const hi = fills(sceneOf("funnel", { highlight: ["Cart"] }));
    expect(hi.map((p) => p.fillGradient!.stops[0].opacity)).toEqual([
      0.35, 0.35, 1, 0.35,
    ]);
  });

  it("reaviz 프로퍼티 — curve (linear · step) · layered · gridLine · showValueLabels · stageLabelPosition · glow", () => {
    const base = sceneOf("funnel");
    const curveOf = (curve: "linear" | "step") =>
      fills(sceneOf("funnel", { curve }))[0].d;
    // interpolation → curve: 기본 monotone = cubic, linear = 직선, step = 열 가운데에서 꺾는다.
    expect(fills(base)[0].d).toMatch(/ C /);
    expect(curveOf("linear")).not.toMatch(/ C /);
    expect(curveOf("linear").match(/ L /g)).toHaveLength(3);
    expect(curveOf("step").match(/ L /g)).toHaveLength(7);
    // variant layered → shape layered: 높이 1 · ¾ · ½ 셋, 팔레트 첫 세 색, 같은 열 조각이 같이 밝아진다.
    const layered = fills(sceneOf("funnel", { shape: "layered" }));
    expect(layered).toHaveLength(SAMPLE.length * 3);
    expect([...new Set(layered.map((p) => p.fillSeries))]).toEqual([0, 1, 2]);
    const firstCol = layered.filter(
      (p) => p.brighten?.[0] === layered[0].brighten?.[0],
    );
    expect(firstCol.map((p) => r2(p.bbox.h / layered[0].bbox.h))).toEqual([
      1, 0.75, 0.5,
    ]);
    // 경계선 → gridLine · 값 글자 → showValueLabels.
    const grid = (s: ChartScene) =>
      s.marks.filter((m) => m.kind === "line" && m.role === "grid").length;
    expect(grid(sceneOf("funnel", { gridLine: "none" }))).toBe(0);
    const big = (s: ChartScene) =>
      s.marks.filter((m) => m.kind === "text" && m.fontScale === 2).length;
    expect(big(base)).toBe(SAMPLE.length);
    expect(big(sceneOf("funnel", { showValueLabels: false }))).toBe(0);
    // position → stageLabelPosition: 이름 줄이 위 · 가운데 · 아래.
    const nameY = (stageLabelPosition: "top" | "middle" | "bottom") =>
      sceneOf("funnel", { stageLabelPosition }).marks.find(
        (m) => m.kind === "text" && m.text === "Visit",
      )!.kind === "text"
        ? (
            sceneOf("funnel", { stageLabelPosition }).marks.find(
              (m) => m.kind === "text" && m.text === "Visit",
            ) as Extract<Mark, { kind: "text" }>
          ).y
        : NaN;
    expect(nameY("top")).toBeLessThan(nameY("middle"));
    expect(nameY("middle")).toBeLessThan(nameY("bottom"));
    expect(nameY("bottom")).toBeLessThan(base.plot.y + base.plot.h);
    // glow.
    expect(fills(sceneOf("funnel", { glow: true })).every((p) => p.glow)).toBe(
      true,
    );
    expect(fills(base).some((p) => p.glow)).toBe(false);
  });

  it("layered — 글자 줄이 한 층 안에 다 들면 그 층 칠 위 글자색, 층 경계에 걸치면 바탕 글자색", () => {
    const scene = sceneOf("funnel", { shape: "layered" });
    const texts = scene.marks.filter(
      (m): m is Extract<Mark, { kind: "text" }> => m.kind === "text",
    );
    // 첫 열 — 가운데 근처 이름 · 값은 가장 안쪽 층 (½) 안.
    expect(texts.find((t) => t.text === "Visit")?.inkOn).toBe(2);
    for (const t of texts)
      if (t.inkOn !== undefined) expect([0, 1, 2]).toContain(t.inkOn);
  });

  it("Bar 도 Area 처럼 showValueLabels 를 읽는다 — 끄면 두 배 값 글자가 없다", () => {
    const big = (s: ChartScene) =>
      s.marks.filter((m) => m.kind === "text" && m.fontScale === 2).length;
    expect(big(sceneOf("funnel", { funnelOrientation: "vertical" }))).toBe(4);
    expect(
      big(
        sceneOf("funnel", {
          funnelOrientation: "vertical",
          showValueLabels: false,
        }),
      ),
    ).toBe(0);
  });

  // Codex 종료 판독 2026-12-01 — 세 결함의 반례.
  it.each(["horizontal", "vertical"] as const)(
    "%s — highlight 가 단계를 고르지 않으면 (none · 없는 이름) 흐리지 않는다",
    (funnelOrientation) => {
      for (const highlight of [["none"], ["Gone"]]) {
        const pieces = fills(
          sceneOf("funnel", { funnelOrientation, highlight }),
        );
        expect(pieces.map((p) => p.fillGradient!.stops[0].opacity)).toEqual([
          1, 1, 1, 1,
        ]);
      }
    },
  );

  it("Bar — 낮은 줄 (640×240) 에서도 전환율이 남는다", () => {
    const texts = sceneOf(
      "funnel",
      { funnelOrientation: "vertical" },
      undefined,
      {
        width: 640,
        height: 240,
      },
    ).marks.filter(
      (m): m is Extract<Mark, { kind: "text" }> => m.kind === "text",
    );
    for (const r of ["62%", "30.6%", "40%"])
      expect(texts.some((t) => t.text.includes(r))).toBe(true);
  });

  it.each(["horizontal", "vertical"] as const)(
    "%s — 큰 값의 두 배 글자는 그 폭이 들어갈 때만 (차트 밖으로 넘치지 않는다)",
    (funnelOrientation) => {
      const rows = sampled("funnel", {}).rows.map((r, i) =>
        i === 0 ? { ...r, users: 12345678901234 } : r,
      );
      const size = { width: 640, height: 360 };
      const scene = sceneOf("funnel", { funnelOrientation }, rows, size);
      for (const t of scene.marks) {
        if (t.kind !== "text" || t.fontScale !== 2) continue;
        const w = approxTextWidth(t.text, ctxOf("funnel").frame.fontSize * 2);
        const x0 =
          t.anchor === "start"
            ? t.x
            : t.anchor === "end"
              ? t.x - w
              : t.x - w / 2;
        expect(x0).toBeGreaterThanOrEqual(0);
        expect(x0 + w).toBeLessThanOrEqual(size.width);
      }
    },
  );

  it("좁으면 앞 단계만 + 진단 · 막대 모양은 그대로 (단계 막대 + 이음)", () => {
    const narrow = sceneOf("funnel", {}, undefined, {
      width: 120,
      height: 200,
    });
    expect(fills(narrow).length).toBeLessThan(SAMPLE.length);
    expect(narrow.diagnostics?.map((d) => d.code)).toContain(
      "budget.rowsTruncated",
    );
    const bar = sceneOf("funnel", { funnelOrientation: "vertical" });
    expect(
      bar.marks.filter((m) => m.kind === "path" && m.fillPaint === "accent"),
    ).toHaveLength(0);
  });
});

describe("reaviz 프로퍼티 — sparkline (SparklineChart · AreaSparklineChart)", () => {
  const paths = (scene: ChartScene) =>
    scene.marks.filter((m) => m.kind === "path") as Extract<
      ChartScene["marks"][number],
      { kind: "path" }
    >[];
  it("curve — 새 차트 기본 monotone (곡선 C) · linear 는 직선 · step 은 계단 · 프리셋 patch 에는 없다", () => {
    expect(getChartDescriptor("sparkline").defaults.curve).toBeUndefined();
    expect(getChartDescriptor("sparkline").initial?.curve).toBe("monotone");
    const line = (s: ChartScene) =>
      paths(s).find((m) => m.strokePaint === "accent")!.d;
    expect(line(sceneOf("sparkline"))).toMatch(/ C /);
    expect(line(sceneOf("sparkline", { curve: "linear" }))).not.toMatch(/ C /);
    expect(line(sceneOf("sparkline", { curve: "step" }))).not.toBe(
      line(sceneOf("sparkline", { curve: "linear" })),
    );
  });
  it("fillPattern — 면 · 막대에 빗금, glow — 선 · 막대에 번짐", () => {
    const area = paths(
      sceneOf("sparkline", { fillPattern: "stripes", glow: true }),
    );
    expect(area.find((m) => m.fillGradient)!.fillPattern).toBe("stripes");
    expect(area.find((m) => m.strokePaint === "accent")!.glow).toBe(true);
    const bars = paths(
      sceneOf("sparkline", {
        shape: "bar",
        fillPattern: "stripes",
        glow: true,
      }),
    ).filter((m) => m.fillGradient);
    expect(bars.length).toBeGreaterThan(0);
    expect(bars.every((m) => m.fillPattern === "stripes" && m.glow)).toBe(true);
    // 기본은 번짐 없음 (면 모양의 빗금은 reaviz 기본 — 위 테스트).
    expect(paths(sceneOf("sparkline")).some((m) => m.glow)).toBe(false);
  });
});
