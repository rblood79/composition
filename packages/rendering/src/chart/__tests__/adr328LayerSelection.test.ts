/**
 * ADR-328 Phase 3 (G3) — 직교 묶음의 선택 key 왕복 · `!item` 항목 · 창 Slider 입력 (breakdown §6.2).
 *
 * | 표식                  | 클릭으로 쓰는 key          | `!item` 항목             |
 * | --------------------- | -------------------------- | ------------------------ |
 * | 레이어 조합의 base 점 | `[327 표식 key, ["base"]]` | 해당 원본 행             |
 * | base 범주 표식        | 기존 327 key               | 기존 327 항목            |
 * | 범주 레이어           | `[범주 값, ["layer", id]]` | 범주 열과 레이어 값의 합 |
 * | 점 레이어             | `[행 key, ["layer", id]]`  | 해당 원본 행             |
 */
import { beforeAll, describe, expect, it } from "vitest";
import { getChartDescriptor } from "../authoring";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import type { ChartLayer } from "../layers";
import { chartItemFields, chartItemsOf } from "../selection";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  ChartTarget,
  PathMark,
  RectMark,
} from "../types";

beforeAll(async () => {
  await loadChartFamily("category");
  await loadChartFamily("layers");
});

const SIZE = { width: 400, height: 300 };
const NEUTRAL = -1;
const ROWS: ChartRow[] = [
  { id: "r7", month: "A", sales: 10, goal: 40 },
  { id: "r8", month: "B", sales: 20, goal: 30 },
];
const propsOf = (
  chartType: "bar" | "line" | "area" | "scatter" | "radialScatter",
  layers: readonly ChartLayer[],
  patch: Partial<ChartProps> = {},
): ChartProps =>
  ({
    ...CHART_DEFAULT_PROPS,
    ...getChartDescriptor(chartType).defaults,
    chartType,
    dimension: "month",
    metric: "sales",
    showLegend: false,
    showTooltip: true,
    selectionMode: "single",
    layers,
    ...patch,
  }) as ChartProps;
const sceneOf = (
  props: ChartProps,
  selectedKeys?: readonly string[],
  rows: readonly ChartRow[] = ROWS,
  view: Parameters<typeof computeChartScene>[4] = {},
): ChartScene =>
  computeChartScene(props, rows, SIZE, CHART_DEFAULT_METRICS, {
    ...view,
    ...(selectedKeys ? { selectedKeys } : {}),
  });
const target = (s: ChartScene, id: string): ChartTarget => {
  const found = s.targets!.find((t) => t.id === id);
  if (!found) throw new Error(`no ${id} in ${s.targets!.map((t) => t.id)}`);
  return found;
};
const key = (...parts: unknown[]) => JSON.stringify(parts);
/** 점 표식 (원 path) 의 칠 자리 — 그린 순서. */
const dotFills = (s: ChartScene) =>
  s.marks
    .filter(
      (m): m is PathMark =>
        m.kind === "path" && m.fillSeries !== undefined && / A /i.test(m.d),
    )
    .map((m) => m.fillSeries);
const barFills = (s: ChartScene) =>
  s.marks
    .filter((m): m is RectMark => m.kind === "rect" && m.h > 2 && m.w > 2)
    .map((m) => m.seriesIndex);
const POINT: ChartLayer = { id: "L1", type: "scatter", value: "goal" };

describe("ADR-328 G3 — 점 레이어의 key (막대 위의 점)", () => {
  const props = propsOf("bar", [POINT]);

  it('점 대상의 key = [행 key, ["layer", id]] — base 범주 표식은 기존 key 그대로', () => {
    const s = sceneOf(props);
    expect(target(s, "L1:pt-0").selectKey).toBe(key("r7", ["layer", "L1"]));
    expect(target(s, "L1:pt-1").selectKey).toBe(key("r8", ["layer", "L1"]));
    const base = sceneOf({ ...props, layers: undefined } as ChartProps);
    expect(target(s, "band-0").selectKey).toBe(
      target(base, "band-0").selectKey,
    );
    expect(target(s, "band-0").selectKey).toBe(key("A"));
  });

  it("L1 점의 key 를 읽으면 그 점만 제 색 — 다른 점 · base 막대는 neutral", () => {
    const s = sceneOf(props, [key("r7", ["layer", "L1"])]);
    expect(dotFills(s).sort()).toEqual([NEUTRAL, 1]);
    expect(barFills(s)).toEqual([NEUTRAL, NEUTRAL]);
  });

  it("원본 행 key 는 그 행에서 그린 점 — 집계한 범주 표식 (막대) 은 고르지 않는다", () => {
    const s = sceneOf(props, ["r7"]);
    expect(dotFills(s).sort()).toEqual([NEUTRAL, 1]);
    expect(barFills(s)).toEqual([NEUTRAL, NEUTRAL]);
  });

  it("base 막대의 key 를 읽으면 그 막대만 — 레이어 점은 neutral", () => {
    const s = sceneOf(props, [key("A")]);
    expect(barFills(s)).toEqual([0, NEUTRAL]);
    expect(dotFills(s)).toEqual([NEUTRAL]);
  });

  it("선택이 없으면 레이어 없는 그림에 점만 더한 것 — 선택을 끈 Chart 는 key 가 없다", () => {
    expect(dotFills(sceneOf(props))).toEqual([1]);
    const off = sceneOf({ ...props, selectionMode: "none" } as ChartProps);
    expect(target(off, "L1:pt-0").selectKey).toBeUndefined();
  });
});

describe("ADR-328 G3 — 레이어 조합의 base 점 (산점도)", () => {
  const rows: ChartRow[] = [
    { id: "r7", month: 1, sales: 10, goal: 40 },
    { id: "r8", month: 2, sales: 20, goal: 30 },
  ];
  const props = propsOf("scatter", [POINT]);
  const baseKey = key("r7", ["base"]);
  const layerKey = key("r7", ["layer", "L1"]);
  /** [base r7, base r8, L1 r7, L1 r8] 가 제 색인가. */
  const painted = (selected: readonly string[]) => {
    const s = sceneOf(props, selected, rows);
    const own = (fills: readonly (number | undefined)[], color: number) =>
      fills.filter((f) => f === color).length;
    return [own(dotFills(s), 0), own(dotFills(s), 1)];
  };

  it('§6.2 단일 선택 예 — base 점은 [key, ["base"]], L1 점은 [key, ["layer", "L1"]]', () => {
    const s = sceneOf(props, undefined, rows);
    const base = s.targets!.find((t) => t.layer === "" && t.rows[0] === 0)!;
    expect(base.selectKey).toBe(baseKey);
    expect(target(s, "L1:pt-0").selectKey).toBe(layerKey);
    // 덮은 점이 띠보다 먼저 맞게 — 그린 반지름과 순서.
    expect(base.dotR).toBeGreaterThan(0);
    expect(target(s, "L1:pt-0").z!).toBeGreaterThan(base.z!);
  });

  it("다시 읽으면 차례로 base 만 · L1 만 · 두 점", () => {
    expect(painted([baseKey])).toEqual([1, 0]);
    expect(painted([layerKey])).toEqual([0, 1]);
    expect(painted(["r7"])).toEqual([1, 1]);
  });

  it("원본 행 key 로도 고른 점 — 대상이 그 key 를 싣는다 (`selectedBy` — option 의 aria-selected 가 칠과 같게)", () => {
    const s = sceneOf(props, undefined, rows);
    const base = s.targets!.find((t) => t.layer === "" && t.rows[0] === 0)!;
    expect(base.selectedBy).toEqual(["r7"]);
    expect(target(s, "L1:pt-0").selectedBy).toEqual(["r7"]);
    expect(target(s, "L1:pt-1").selectedBy).toEqual(["r8"]);
    // 선택을 끈 Chart · 레이어 없는 Chart 는 싣지 않는다.
    const off = sceneOf({ ...props, selectionMode: "none" }, undefined, rows);
    expect(off.targets!.some((t) => t.selectedBy)).toBe(false);
    const plain = sceneOf(
      { ...props, layers: undefined } as ChartProps,
      undefined,
      rows,
    );
    expect(plain.targets!.some((t) => t.selectedBy)).toBe(false);
  });

  it("레이어 없는 산점도의 key 는 327 의 것 그대로 (감싸지 않는다)", () => {
    const s = sceneOf(
      { ...props, layers: undefined } as ChartProps,
      undefined,
      rows,
    );
    expect(s.targets![0]!.selectKey).toBe("r7");
    expect(s.targets![0]!.layer).toBeUndefined();
  });
});

describe("ADR-328 G3 — 범주 레이어의 key", () => {
  const BAR: ChartLayer = { id: "L1", type: "bar", value: "goal" };

  it('범주 대상의 부분 — base 부분 뒤에 [범주 값, ["layer", id]] (막대는 상자, 선은 점)', () => {
    const s = sceneOf(propsOf("line", [BAR], { curve: "linear" }));
    const parts = target(s, "band-0").parts!;
    expect(parts.map((p) => p.selectKey)).toEqual([
      key("A"),
      key("A", ["layer", "L1"]),
    ]);
    const bar = s.marks.find(
      (m): m is RectMark => m.kind === "rect" && m.h > 2,
    )!;
    expect(parts[1]!.rect!.x).toBeCloseTo(bar.x, 1);
    expect(parts[1]!.rect!.w).toBeCloseTo(bar.w, 1);
    expect(parts[1]!.rect!.h).toBeCloseTo(bar.h, 1);
    expect(parts[1]!.series).toBe(1);
    expect(parts[1]!.z).toBeGreaterThanOrEqual(2);
    const line = sceneOf(propsOf("bar", [{ ...BAR, type: "line" }]));
    const dot = target(line, "band-1").parts![1]!;
    expect(dot.rect).toBeUndefined();
    expect(dot.x).toBeCloseTo(target(line, "band-1").x, 1);
    expect(dot.r).toBe(CHART_DEFAULT_METRICS.pointRadius);
  });

  it("그 key 를 읽으면 그 범주의 레이어 막대만 제 색", () => {
    const s = sceneOf(propsOf("line", [BAR]), [key("B", ["layer", "L1"])]);
    expect(barFills(s)).toEqual([NEUTRAL, 1]);
    // 하나도 고르지 않은 레이어는 시리즈째 neutral (툴팁 줄 색도).
    const none = sceneOf(propsOf("line", [BAR]), [key("A")]);
    expect(barFills(none)).toEqual([NEUTRAL, NEUTRAL]);
    expect(target(none, "band-0").entries![1]!.series).toBe(NEUTRAL);
  });

  it("산점도 base — 범주 레이어의 띠 대상이 부분을 싣는다", () => {
    const rows = ROWS.map((row, k) => ({ ...row, month: k + 1 }));
    const s = sceneOf(
      propsOf("scatter", [{ ...BAR, type: "line" }]),
      undefined,
      rows,
    );
    expect(target(s, "L1:band-0").parts!.map((p) => p.selectKey)).toEqual([
      key("1", ["layer", "L1"]),
    ]);
    expect(target(s, "L1:band-0").parts![0]!.series).toBe(0);
  });

  it("묶은 칸 (구간 집계) 의 레이어 표식은 key 가 없다 — 선택이 있으면 neutral", () => {
    const rows: ChartRow[] = Array.from({ length: 2000 }, (_, k) => ({
      id: `r${k}`,
      month: `m${String(k).padStart(5, "0")}`,
      sales: 1,
      goal: 3,
    }));
    const props = propsOf("line", [{ ...BAR, type: "line" }], {
      budgetOverflow: "aggregate",
    } as Partial<ChartProps>);
    const s = sceneOf(props, undefined, rows);
    expect(
      s.targets!.flatMap((t) => t.parts ?? []).map((p) => p.selectKey),
    ).toEqual([]);
    const picked = sceneOf(props, [key("m00000", ["layer", "L1"])], rows);
    const line = picked.marks.filter(
      (m): m is PathMark => m.kind === "path" && m.strokeSeries !== undefined,
    );
    expect(line.map((m) => m.strokeSeries)).toEqual([NEUTRAL, NEUTRAL]);
  });
});

describe("ADR-328 G3 — `!item` 항목 (chartItemsOf · chartItemFields)", () => {
  const grouped = propsOf("bar", [
    POINT,
    { id: "L2", type: "line", value: "goal" },
  ]);
  const items = (props: ChartProps, wanted: readonly string[] | "all") =>
    chartItemsOf(props, ROWS, wanted, sceneOf(props).targets);

  it("§6.2 연동 예 — 그룹 막대 위의 goal 점을 고르면 원본 행 (id 가 있다)", () => {
    expect(items(grouped, [key("r7", ["layer", "L1"])])).toEqual([ROWS[0]]);
    expect(items(grouped, [key("r8", ["layer", "L1"])])).toEqual([ROWS[1]]);
  });

  it("그린 대상이 없어도 같은 항목 — 앞 Do 가 변수를 써 행 배열이 새로 온 뒤의 둘째 Do (2026-12-03 live)", () => {
    for (const wanted of [
      [key("r7", ["layer", "L1"])],
      [key("B", ["layer", "L2"])],
      [key("r7", ["layer", "L1"]), key("A")],
      "all" as const,
    ])
      expect(chartItemsOf(grouped, ROWS, wanted, undefined)).toEqual(
        items(grouped, wanted),
      );
    expect(
      chartItemsOf(grouped, ROWS, [key("r8", ["layer", "L1"])], undefined),
    ).toEqual([ROWS[1]]);
    expect(
      chartItemsOf(grouped, ROWS, [key("B", ["layer", "L2"])], undefined),
    ).toEqual([{ month: "B", goal: 30 }]);
  });

  // 종료 리뷰 (Codex 2026-12-03) — 범주 필드를 적지 않은 Chart (역할 기본 열 `category`) 는 범주 레이어의 항목이
  //   비었다: 항목 쪽만 기본 열을 풀지 않은 `props.dimension` 을 읽었다 (그림은 기본 열로 그린다).
  it("범주 필드를 적지 않은 Chart — 범주 레이어의 항목은 역할 기본 열로 읽는다", () => {
    const rows: ChartRow[] = [
      { id: "r1", category: "A", value: 10, plan: 20 },
      { id: "r2", category: "B", value: 5, plan: 7 },
    ];
    const layers = [{ id: "L1", type: "line", value: "plan" } as ChartLayer];
    const implicit = {
      ...propsOf("bar", layers),
      dimension: undefined,
      metric: undefined,
    } as ChartProps;
    const explicit = { ...implicit, dimension: "category" } as ChartProps;
    const wanted = [key("A", ["layer", "L1"])];
    expect(chartItemsOf(explicit, rows, wanted, undefined)).toEqual([
      { category: "A", plan: 20 },
    ]);
    expect(chartItemsOf(implicit, rows, wanted, undefined)).toEqual([
      { category: "A", plan: 20 },
    ]);
    expect(chartItemsOf(implicit, rows, "all", undefined)).toEqual(
      chartItemsOf(explicit, rows, "all", undefined),
    );
  });

  // 종료 리뷰 2 (Codex 2026-12-03) — 항목이 행 상한 (`rowCap`) 밖의 행까지 더해, 같은 표식의 툴팁 (5) 과
  //   `!item` (995) 이 달랐다. 항목도 Chart 가 그리는 행 범위에서 읽는다.
  it("행 상한을 넘는 원천 — 레이어 항목은 그려진 행 범위에서만 읽는다 (툴팁과 같은 값)", () => {
    const cap = CHART_DEFAULT_METRICS.rowCap;
    const rows: ChartRow[] = [
      { id: "a", month: "A", sales: 10, plan: 5 },
      ...Array.from({ length: cap - 1 }, (_, i) => ({
        id: `f${i}`,
        month: "B",
        sales: 1,
        plan: 0,
      })),
      { id: "z", month: "A", sales: 30, plan: 990 },
    ];
    const props = propsOf("bar", [
      { id: "L1", type: "line", value: "plan" },
      { id: "L2", type: "scatter", value: "plan" },
    ]);
    expect(
      chartItemsOf(props, rows, [key("A", ["layer", "L1"])], undefined),
    ).toEqual([{ month: "A", plan: 5 }]);
    // 점 레이어 — 상한 밖 행은 그려지지 않으니 항목도 아니다.
    expect(
      chartItemsOf(props, rows, [key("z", ["layer", "L2"])], undefined),
    ).toEqual([]);
    const all = chartItemsOf(props, rows, "all", undefined);
    expect(all.some((item) => item.id === "z")).toBe(false);
    expect(all).toContainEqual({ month: "A", plan: 5 });
  });

  // 종료 리뷰 3 (Codex 2026-12-03) — 행을 먼저 합치는 base (lollipop) 는 합친 행에 상한을 건다: 원본이 상한을
  //   넘어도 그 범주의 원본 행을 모두 그린다 (툴팁 995). 원본을 먼저 자르면 항목만 5 가 된다 (직전 수리의 회귀).
  it("행을 합치는 base (lollipop) — 상한은 합친 행에: 항목은 그린 범주의 원본 행을 모두 읽는다", () => {
    const cap = CHART_DEFAULT_METRICS.rowCap;
    const rows: ChartRow[] = [
      { id: "a", month: "A", sales: 10, plan: 5 },
      ...Array.from({ length: cap - 1 }, (_, i) => ({
        id: `f${i}`,
        month: "B",
        sales: 1,
        plan: 0,
      })),
      { id: "z", month: "A", sales: 30, plan: 990 },
    ];
    const props = {
      ...propsOf("bar", [{ id: "L1", type: "line", value: "plan" }]),
      ...getChartDescriptor("lollipop").defaults,
      chartType: "lollipop",
      dimension: "month",
      metric: "sales",
    } as ChartProps;
    // (툴팁 — 범주 A 의 대상이 싣는 레이어 값.)
    const drawn = computeChartScene(
      { ...props, selectionMode: "single" },
      rows,
      SIZE,
      CHART_DEFAULT_METRICS,
    )
      .targets!.map((t) => t.entries ?? [])
      // (범주 A 의 대상 — base 값 10 + 30.)
      .find((entries) => entries.some((e) => e.text === "40"))!
      .find((e) => e.label === "plan")!.text;
    expect(drawn).toBe("995");
    expect(
      chartItemsOf(props, rows, [key("A", ["layer", "L1"])], undefined),
    ).toEqual([{ month: "A", plan: 995 }]);
  });

  // 종료 리뷰 1 ~ 3 의 축을 한 번에 — 행 상한을 넘는 원천에서 범주 레이어의 툴팁 값과 `!item` 값이 같다. base 마다
  //   읽는 행이 다르다: 앞 행만 (직교 · 극좌표 · waterfall — 5), 합친 행의 원본 전부 (lollipop — 995), 원본 전체의
  //   평균 (box — 497.5). (candlestick 은 이 행 수에서 범주를 구간으로 묶어 key 가 구간이다 — Phase 4 의 구간 검사.)
  it.each([
    ["bar", "line", "5"],
    ["line", "line", "5"],
    ["area", "line", "5"],
    ["radialColumn", "radialArea", "5"],
    ["radialArea", "radialArea", "5"],
    ["radialScatter", "radialArea", "5"],
    ["radar", "radialArea", "5"],
    ["waterfall", "line", "5"],
    ["lollipop", "line", "995"],
    ["box", "line", "497.5"],
  ] as const)(
    "행 상한을 넘는 원천 · %s base — 범주 레이어의 툴팁 값 = `!item` 값",
    async (base, type, expected) => {
      await loadChartFamily("distribution");
      const cap = CHART_DEFAULT_METRICS.rowCap;
      const row = (id: string, month: string, plan: number): ChartRow => ({
        id,
        month,
        sales: 10,
        plan,
      });
      const rows = [
        row("a", "A", 5),
        ...Array.from({ length: cap - 1 }, (_, i) => row(`f${i}`, "B", 0)),
        row("z", "A", 990),
      ];
      const props = {
        ...CHART_DEFAULT_PROPS,
        ...getChartDescriptor(base).defaults,
        chartType: base,
        dimension: "month",
        metric: "sales",
        selectionMode: "single",
        showTooltip: true,
        layers: [{ id: "L1", type, value: "plan" }],
      } as ChartProps;
      const drawn = computeChartScene(props, rows, SIZE, CHART_DEFAULT_METRICS)
        .targets!.flatMap((t) => t.entries ?? [])
        .filter((e) => e.label === "plan")
        .map((e) => e.text)
        .find((text) => text !== "0");
      const [item] = chartItemsOf(
        props,
        rows,
        [key("A", ["layer", "L1"])],
        undefined,
      );
      expect(drawn).toBe(expected);
      expect(String(item!.plan)).toBe(expected);
    },
  );

  // 종료 리뷰 4 (Codex 2026-12-03) — 값 열이 행 상한 밖의 행에만 있으면 Chart 는 그 레이어를 그리지 않는데
  //   (`layers.valueMissing`) 항목은 전체 행으로 레이어를 판정해 `{ month, plan: null }` 을 냈다.
  it("값 열이 행 상한 밖의 행에만 있는 레이어 — 그려지지 않으니 항목도 없다", () => {
    const cap = CHART_DEFAULT_METRICS.rowCap;
    const rows: ChartRow[] = [
      ...Array.from({ length: cap }, (_, i) => ({
        id: `f${i}`,
        month: i % 2 ? "A" : "B",
        sales: 1,
      })),
      { id: "z", month: "A", sales: 30, plan: 990 },
    ];
    const props = {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor("radialColumn").defaults,
      chartType: "radialColumn",
      dimension: "month",
      metric: "sales",
      selectionMode: "single",
      layers: [{ id: "L1", type: "radialArea", value: "plan" }],
    } as ChartProps;
    const scene = computeChartScene(props, rows, SIZE, CHART_DEFAULT_METRICS);
    expect(scene.diagnostics!.map((d) => d.code)).toContain(
      "layers.valueMissing",
    );
    const all = chartItemsOf(props, rows, "all", scene.targets);
    expect(all.filter((item) => "plan" in item)).toEqual([]);
    expect(
      chartItemsOf(props, rows, [key("A", ["layer", "L1"])], scene.targets),
    ).toEqual([]);
  });

  // 종료 리뷰 5 (Codex 2026-12-03) — 직교 scene 은 전체 행으로, 극좌표 scene 과 항목은 앞 행으로 레이어를 판정해
  //   범위 띠의 아래 값 열이 상한 밖 행에만 있으면 그려진 표식의 항목이 비었다. 판정 범위는 하나다 — 모델이 읽는 행.
  it.each([
    ["bar", { id: "L1", type: "area", value: "plan", valueLow: "floor" }],
    ["radialColumn", { id: "L1", type: "radialArea", value: "plan" }],
  ] as const)(
    "%s — 열이 행 상한 밖에만 있어도 그린 레이어 표식과 항목이 같이 있거나 같이 없다",
    (base, layer) => {
      const cap = CHART_DEFAULT_METRICS.rowCap;
      const beyond = "valueLow" in layer ? "floor" : "plan";
      const rows: ChartRow[] = [
        ...Array.from({ length: cap }, (_, i) => ({
          id: `f${i}`,
          month: i % 2 ? "A" : "B",
          sales: 1,
          ...(beyond === "floor" ? { plan: 2 } : {}),
        })),
        { id: "z", month: "B", sales: 1, plan: 2, [beyond]: 1 },
      ];
      const props = {
        ...CHART_DEFAULT_PROPS,
        ...getChartDescriptor(base).defaults,
        chartType: base,
        dimension: "month",
        metric: "sales",
        selectionMode: "single",
        showTooltip: true,
        layers: [layer],
      } as ChartProps;
      const scene = computeChartScene(props, rows, SIZE, CHART_DEFAULT_METRICS);
      const drawn = scene.targets!.some((t) =>
        t.entries?.some((e) => e.label === "plan"),
      );
      const items = chartItemsOf(
        props,
        rows,
        [key("B", ["layer", "L1"])],
        scene.targets,
      );
      expect(items.length > 0).toBe(drawn);
      // 상한 밖에만 있는 열은 없는 열이다 — 두 묶음이 같은 진단을 낸다.
      expect(scene.diagnostics!.map((d) => d.code)).toContain(
        "layers.valueMissing",
      );
    },
  );

  it("범주 레이어 = 범주 열 + 레이어 값의 합 · base 범주 표식 = 기존 항목", () => {
    const rows: ChartRow[] = [
      ...ROWS,
      { id: "r9", month: "A", sales: 5, goal: 2 },
    ];
    const s = sceneOf(grouped, undefined, rows);
    expect(
      chartItemsOf(grouped, rows, [key("A", ["layer", "L2"])], s.targets),
    ).toEqual([{ month: "A", goal: 42 }]);
    const base = { ...grouped, layers: undefined } as ChartProps;
    expect(chartItemsOf(grouped, rows, [key("A")], s.targets)).toEqual(
      chartItemsOf(
        base,
        rows,
        [key("A")],
        sceneOf(base, undefined, rows).targets,
      ),
    );
  });

  it("레이어 조합의 base 점 = 그 원본 행 · 모르는 레이어 key 는 항목이 없다", () => {
    const rows = ROWS.map((row, k) => ({ ...row, month: k + 1 }));
    const props = propsOf("scatter", [POINT]);
    const targets = sceneOf(props, undefined, rows).targets;
    expect(chartItemsOf(props, rows, [key("r8", ["base"])], targets)).toEqual([
      rows[1],
    ]);
    expect(chartItemsOf(props, rows, ["r8"], targets)).toEqual([rows[1]]);
    expect(
      chartItemsOf(props, rows, [key("r8", ["layer", "nope"])], targets),
    ).toEqual([]);
  });

  it("극좌표 묶음도 같은 항목 — radialScatter base + radialScatter 레이어", () => {
    const props = propsOf("radialScatter", [
      { id: "L1", type: "radialScatter", value: "goal" },
    ]);
    const targets = sceneOf(props).targets;
    expect(
      chartItemsOf(props, ROWS, [key("r7", ["layer", "L1"])], targets),
    ).toEqual([ROWS[0]]);
    expect(chartItemsOf(props, ROWS, [key("r8", ["base"])], targets)).toEqual([
      ROWS[1],
    ]);
  });

  it("필드 목록 — 점 레이어가 있으면 원천의 열 전부, 범주 레이어는 그 값 열", () => {
    // (bar 의 Target 역할은 기본 열 이름이 `goal` 이라 레이어 값 열은 `plan` 으로 둔다.)
    const columns = ["id", "month", "sales", "plan", "note"];
    const point: ChartLayer = { id: "L1", type: "scatter", value: "plan" };
    const line: ChartLayer = { id: "L2", type: "line", value: "plan" };
    const base = { ...grouped, layers: undefined } as ChartProps;
    expect(chartItemFields(base, columns)).toEqual(["month", "sales"]);
    expect(chartItemFields(propsOf("bar", [point, line]), columns)).toEqual([
      "month",
      "sales",
      "id",
      "plan",
      "note",
    ]);
    expect(chartItemFields(propsOf("bar", [line]), columns)).toEqual([
      "month",
      "sales",
      "plan",
    ]);
  });
});

describe("ADR-328 G3 — 창 Slider 를 얹는 host 의 입력 (`view.windowControl`)", () => {
  const rows: ChartRow[] = Array.from({ length: 200 }, (_, k) => ({
    id: `r${k}`,
    month: `c${k}`,
    sales: 10,
    goal: k,
  }));
  const props = propsOf("bar", [POINT], {
    budgetOverflow: "window",
    selectionMode: "none",
  } as Partial<ChartProps>);

  it("비활성 트랙 표식 넷을 빼고 창 (시작 · 끝 · 범주 수) 을 싣는다 — 없으면 지금 그대로", () => {
    const canvas = sceneOf(props, undefined, rows);
    const dom = sceneOf(props, undefined, rows, { windowControl: true });
    expect(canvas.windowRange).toBeUndefined();
    expect(dom.windowTrack).toEqual(canvas.windowTrack);
    expect(dom.marks).toHaveLength(canvas.marks.length - 4);
    expect(dom.windowRange).toEqual({
      start: 0,
      end: dom.targets!.filter((t) => t.id.startsWith("band-")).length,
      n: 200,
    });
  });

  it("Slider 를 끝까지 옮기면 base 와 레이어가 마지막 범주를 같이 그린다", () => {
    const first = sceneOf(props, undefined, rows, { windowControl: true });
    const size = first.windowRange!.end;
    const last = sceneOf(props, undefined, rows, {
      windowControl: true,
      windowStart: 200 - size,
      windowEnd: 200,
    });
    expect(last.windowRange).toEqual({ start: 200 - size, end: 200, n: 200 });
    const bands = last.targets!.filter((t) => t.id.startsWith("band-"));
    const points = last.targets!.filter((t) => t.layer === "L1");
    expect(bands.at(-1)!.title).toBe("c199");
    expect(points.at(-1)!.title).toBe("c199");
    expect(points.at(-1)!.rows).toEqual([199]);
    expect(points).toHaveLength(bands.length);
  });
});
