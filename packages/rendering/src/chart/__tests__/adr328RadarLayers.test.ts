/**
 * ADR-328 Phase 4 (G4) — radar base 의 레이어 (radialArea · radialScatter). 기대값은 식으로 직접 계산한다:
 * - 범주 k 의 각도 = 360 × k / n (12시 = 0°, 시계 방향) → 화면 (cx + r·sin θ, cy − r·cos θ).
 * - radar 값 반지름 = 넓이 비례: r(v) = √(inner² + (v − d0) / (d1 − d0) × (outer² − inner²)). 이 fixture 는 inner 0 ·
 *   d0 0 이라 r(v) = outer × √(v / d1) — 같은 눈금의 두 값은 r(a) / r(b) = √(a / b).
 * - 반지름 띠 `radius: [p0, p1]` 레이어 = 자기 값 범위 [0, max] 를 그 띠 안에: r(v) = √(a + (b − a) × v / max),
 *   a = (outer × p0 / 100)², b = (outer × p1 / 100)².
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
import { chartItemsOf } from "../selection";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  ChartTarget,
  Mark,
  PathMark,
} from "../types";

beforeAll(async () => {
  await loadChartFamily("category");
  await loadChartFamily("layers");
});

const SIZE = { width: 400, height: 300 };
const ROWS: ChartRow[] = [
  { id: "r0", month: "A", sales: 10, plan: 40 },
  { id: "r1", month: "B", sales: 20, plan: 30 },
  { id: "r2", month: "C", sales: 30, plan: 20 },
  { id: "r3", month: "D", sales: 40, plan: 10 },
];

const propsOf = (
  layers: readonly ChartLayer[] | undefined,
  patch: Partial<ChartProps> = {},
): ChartProps =>
  ({
    ...CHART_DEFAULT_PROPS,
    ...getChartDescriptor("radar").defaults,
    chartType: "radar",
    dimension: "month",
    metric: "sales",
    showLegend: false,
    showTooltip: true,
    ...(layers !== undefined ? { layers } : {}),
    ...patch,
  }) as ChartProps;
const scene = (
  layers: readonly ChartLayer[] | undefined,
  patch: Partial<ChartProps> = {},
  rows: readonly ChartRow[] = ROWS,
  view?: Parameters<typeof computeChartScene>[4],
): ChartScene =>
  computeChartScene(
    propsOf(layers, patch),
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
    view,
  );

const L = (patch: Partial<ChartLayer> & Pick<ChartLayer, "type">): ChartLayer =>
  ({ id: "L1", value: "plan", ...patch }) as ChartLayer;
const near = (actual: number, expected: number, tolerance = 0.03) =>
  expect(Math.abs(actual - expected)).toBeLessThan(tolerance);
const target = (s: ChartScene, id: string): ChartTarget => {
  const found = s.targets!.find((t) => t.id === id);
  if (!found)
    throw new Error(`no target ${id} in ${s.targets!.map((t) => t.id)}`);
  return found;
};
const paths = (s: ChartScene) =>
  s.marks.filter((m): m is PathMark => m.kind === "path");
const centerOf = (s: ChartScene) => s.tooltip!.center!;
/** 범주 k (n 개) · 반지름 r 의 화면 자리. */
const at = (s: ChartScene, k: number, n: number, r: number) => {
  const theta = (2 * Math.PI * k) / n;
  const c = centerOf(s);
  return { x: c.x + r * Math.sin(theta), y: c.y - r * Math.cos(theta) };
};
const distance = (s: ChartScene, p: { x?: number; y?: number }) =>
  Math.hypot(p.x! - centerOf(s).x, p.y! - centerOf(s).y);
/** base 다각형의 범주 k 꼭짓점 — 범주 대상의 base 부분. */
const baseVertex = (s: ChartScene, k: number) => target(s, `band-${k}`);
const vertices = (d: string) =>
  [...d.matchAll(/[ML] ?(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => ({
    x: Number(m[1]),
    y: Number(m[2]),
  }));
const paint = (m: Mark) =>
  m as { fillSeries?: number; strokeSeries?: number; fill?: unknown };
const SELECT = { selectionMode: "multiple", idKey: "id" } as const;

describe("ADR-328 G4 — radar base 가 레이어를 받는다", () => {
  it("HC1 — `layers` 없음 · 빈 배열은 같은 scene", () => {
    expect(scene([])).toEqual(scene(undefined));
  });

  it("radialScatter 레이어 — 점은 그 행의 범주 각도 · base 와 같은 값 반지름", () => {
    const s = scene([L({ type: "radialScatter" })]);
    expect(s.diagnostics ?? []).toEqual([]);
    const outer = centerOf(s).outer;
    // 값 범위 = sales · plan 의 합집합 [0, 40] (레이어 없는 scene 과 같다).
    [40, 30, 20, 10].forEach((v, k) => {
      const point = target(s, `L1:pt-${k}`);
      const expected = at(s, k, 4, outer * (v / 40));
      near(point.x!, expected.x);
      near(point.y!, expected.y);
      expect(point.rows).toEqual([k]);
      expect(point.entries).toEqual([
        { label: "plan", text: String(v), series: 1 },
      ]);
      expect(point.title).toBe(ROWS[k]!.month);
    });
    // 방향키 순서 — 범주 대상 뒤에 그 범주의 점.
    expect(s.targets!.map((t) => t.id)).toEqual([
      "band-0",
      "L1:pt-0",
      "band-1",
      "L1:pt-1",
      "band-2",
      "L1:pt-2",
      "band-3",
      "L1:pt-3",
    ]);
    // 점 표식 넷이 base 표식 뒤에 그려진다 (팔레트 1 — base 가 0).
    const base = scene(undefined);
    expect(s.marks.slice(0, base.marks.length)).toEqual(base.marks);
    const dots = s.marks.slice(base.marks.length);
    expect(dots.length).toBeGreaterThan(0);
    for (const dot of dots) expect(paint(dot).fillSeries).toBe(1);
  });

  it("값 범위는 base 와 레이어의 합집합 — base 꼭짓점이 같은 눈금으로 줄어든다", () => {
    const rows = ROWS.map((r, k) => (k === 0 ? { ...r, plan: 160 } : r));
    // (base 꼭짓점 자리는 선택을 켠 Chart 의 범주 대상 부분에서 읽는다.)
    const s = scene([L({ type: "radialScatter" })], SELECT, rows);
    // 같은 눈금 (inner 0 · d0 0): r(sales 40) / r(plan 160) = 40 / 160.
    near(
      distance(s, baseVertex(s, 3).parts![0]!) /
        distance(s, target(s, "L1:pt-0")),
      0.25,
      0.002,
    );
    // base 만일 때 sales 40 은 바깥 끝이었다.
    const base = scene(undefined, SELECT, rows);
    near(distance(base, baseVertex(base, 3).parts![0]!), centerOf(base).outer);
    expect(distance(s, baseVertex(s, 3).parts![0]!)).toBeLessThan(
      centerOf(s).outer * 0.75,
    );
  });

  it("radialArea 레이어 (직선) — 범주마다 꼭짓점 · 툴팁 줄 · 팔레트 다음 색", () => {
    const s = scene([L({ type: "radialArea", curve: "linear" })]);
    const outer = centerOf(s).outer;
    const area = paths(s).find((m) => paint(m).strokeSeries === 1)!;
    const points = vertices(area.d);
    expect(points).toHaveLength(4);
    [40, 30, 20, 10].forEach((v, k) => {
      const expected = at(s, k, 4, outer * (v / 40));
      near(points[k]!.x, expected.x);
      near(points[k]!.y, expected.y);
    });
    expect(area.d.trim().endsWith("Z")).toBe(true);
    expect(target(s, "band-0").entries).toEqual([
      { label: "sales", text: "10", series: 0 },
      { label: "plan", text: "40", series: 1 },
    ]);
    // 범주 레이어는 대상을 더하지 않는다.
    expect(s.targets!.map((t) => t.id)).toEqual([
      "band-0",
      "band-1",
      "band-2",
      "band-3",
    ]);
  });

  it("radialArea 레이어의 곡선은 base 를 따른다 — Monotone 은 곡선, 레이어가 정하면 그 값", () => {
    const smooth = scene([L({ type: "radialArea" })], { curve: "monotone" });
    expect(paths(smooth).find((m) => paint(m).strokeSeries === 1)!.d).toContain(
      "C",
    );
    // (base 의 곡선 값이 없으면 base 는 다각형이다 — 레이어도 다각형.)
    const unset = scene([L({ type: "radialArea" })], { curve: undefined });
    expect(
      paths(unset).find((m) => paint(m).strokeSeries === 1)!.d,
    ).not.toContain("C");
    const straight = scene([L({ type: "radialArea" })], { curve: "linear" });
    expect(
      paths(straight).find((m) => paint(m).strokeSeries === 1)!.d,
    ).not.toContain("C");
  });

  it("반지름 띠 (`radius`) 레이어 — 자기 값 범위를 그 띠 안에, base 눈금은 그대로", () => {
    const rows = ROWS.map((r, k) => (k === 0 ? { ...r, plan: 400 } : r));
    const base = scene(undefined, SELECT, rows);
    const s = scene(
      [L({ type: "radialScatter", radius: [20, 60] })],
      SELECT,
      rows,
    );
    for (let k = 0; k < 4; k++)
      expect(baseVertex(s, k).parts![0]).toEqual(baseVertex(base, k).parts![0]);
    const outer = centerOf(s).outer;
    const a = (outer * 0.2) ** 2;
    const b = (outer * 0.6) ** 2;
    [400, 30, 20, 10].forEach((v, k) =>
      near(
        distance(s, target(s, `L1:pt-${k}`)),
        Math.sqrt(a + ((b - a) * v) / 400),
        0.05,
      ),
    );
  });

  it("범례 — base 뒤에 레이어, 숨기면 표식이 없고 항목은 흐리게 남는다", () => {
    const shown = scene([L({ type: "radialScatter", label: "Plan" })], {
      showLegend: true,
    });
    expect(shown.legend!.items.map((i) => [i.label, i.seriesIndex])).toEqual([
      [shown.legend!.items[0]!.label, 0],
      ["Plan", 1],
    ]);
    const hidden = scene(
      [L({ type: "radialScatter", label: "Plan" })],
      { showLegend: true },
      ROWS,
      { hiddenSeries: [shown.legend!.items[1]!.id!] },
    );
    expect(hidden.legend!.items.map((i) => i.hidden ?? false)).toEqual([
      false,
      true,
    ]);
    expect(hidden.targets!.some((t) => t.layer === "L1")).toBe(false);
    expect(hidden.marks.length).toBeLessThan(shown.marks.length);
  });

  it("base 가 비어도 (값 열이 모두 빈 값) 레이어는 그려진다", () => {
    const rows = ROWS.map(({ sales: _sales, ...r }) => ({ ...r, sales: null }));
    const s = scene([L({ type: "radialScatter" })], {}, rows);
    expect(s.empty).toBe(false);
    expect(s.targets!.filter((t) => t.layer === "L1")).toHaveLength(4);
  });

  it("받지 않는 레이어 종류 (radialColumn · 직교) 는 진단하고 그리지 않는다", () => {
    for (const type of ["radialColumn", "line"] as const) {
      const s = scene([L({ type })]);
      expect(s.diagnostics?.map((d) => d.code)).toEqual([
        "layers.typeMismatch",
      ]);
      expect(s.marks).toEqual(scene(undefined).marks);
    }
  });
});

describe("ADR-328 G4 — radar base 의 선택 (breakdown §6.2)", () => {
  it("점 레이어 — key `[행 key, [layer, id]]`, 원본 행 key 로도 고른다 (`selectedBy`)", () => {
    const s = scene([L({ type: "radialScatter" })], SELECT);
    const key = JSON.stringify(["r1", ["layer", "L1"]]);
    expect(target(s, "L1:pt-1").selectKey).toBe(key);
    expect(target(s, "L1:pt-1").selectedBy).toEqual(["r1"]);
    // 고른 점만 제 색 — 나머지 점은 neutral.
    const base = scene(undefined, SELECT, ROWS, { selectedKeys: [key] });
    const picked = scene([L({ type: "radialScatter" })], SELECT, ROWS, {
      selectedKeys: [key],
    });
    const dots = picked.marks.slice(base.marks.length);
    // (칠마다 path 하나 — 선택 밖 셋은 neutral (-1) path, 고른 점 하나만 제 색 path.)
    expect(dots.map((m) => paint(m).fillSeries)).toEqual([-1, 1]);
    const own = dots.find((m) => paint(m).fillSeries === 1) as PathMark;
    expect(own.d.match(/M/g)).toHaveLength(1);
    const byRow = scene([L({ type: "radialScatter" })], SELECT, ROWS, {
      selectedKeys: ["r1"],
    });
    expect(
      byRow.marks
        .slice(base.marks.length)
        .filter((m) => paint(m).fillSeries === 1),
    ).toHaveLength(1);
  });

  it("범주 레이어 — 범주 대상의 부분 `[범주, [layer, id]]` (base 부분 뒤, 꼭짓점 자리)", () => {
    const s = scene([L({ type: "radialArea", curve: "linear" })], {
      ...SELECT,
      idKey: undefined,
    });
    const outer = centerOf(s).outer;
    const parts = target(s, "band-2").parts!;
    expect(parts.map((p) => p.selectKey)).toEqual([
      JSON.stringify(["C"]),
      JSON.stringify(["C", ["layer", "L1"]]),
    ]);
    const expected = at(s, 2, 4, outer * (20 / 40));
    near(parts[1]!.x!, expected.x);
    near(parts[1]!.y!, expected.y);
  });

  it("`!item` — 점 = 그 행, 범주 레이어 = 범주 열 + 값의 합", () => {
    const props = propsOf(
      [
        L({ type: "radialScatter" }),
        { id: "L2", type: "radialArea", value: "plan" } as ChartLayer,
      ],
      SELECT,
    );
    expect(
      chartItemsOf(props, ROWS, [JSON.stringify(["r2", ["layer", "L1"]])]),
    ).toEqual([ROWS[2]]);
    expect(
      chartItemsOf(props, ROWS, [JSON.stringify(["B", ["layer", "L2"]])]),
    ).toEqual([{ month: "B", plan: 30 }]);
  });
});
