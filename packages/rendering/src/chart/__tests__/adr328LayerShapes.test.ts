/**
 * ADR-328 Phase 4 (G4) — 값 모양 확장 (breakdown §3): 범위 띠 (`valueLow` — area 레이어) 와 계산 선 (`derive` — line
 * 레이어: 이동 평균 · 추세). 기대값은 식으로 직접 계산한다.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { getChartDescriptor } from "../authoring";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import { chartItemsOf } from "../selection";
import type { ChartLayer } from "../layers";
import type { ChartProps, ChartRow, ChartScene, PathMark } from "../types";

beforeAll(async () => {
  await loadChartFamily("category");
  await loadChartFamily("layers");
});

const SIZE = { width: 400, height: 300 };
const ROWS: ChartRow[] = [
  { id: "r0", month: "A", sales: 10, lo: 5, hi: 20 },
  { id: "r1", month: "B", sales: 20, lo: 10, hi: 40 },
  { id: "r2", month: "C", sales: 60, lo: 30, hi: 50 },
  { id: "r3", month: "D", sales: 30, lo: 20, hi: 40 },
];
const scene = (
  chartType: "bar" | "line" | "area" | "scatter",
  layers: readonly ChartLayer[],
  patch: Partial<ChartProps> = {},
  rows: readonly ChartRow[] = ROWS,
): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor(chartType).defaults,
      chartType,
      dimension: "month",
      metric: "sales",
      showLegend: false,
      showTooltip: true,
      layers,
      ...patch,
    } as ChartProps,
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
  );
const near = (actual: number, expected: number, tolerance = 0.03) =>
  expect(Math.abs(actual - expected)).toBeLessThan(tolerance);
const paths = (s: ChartScene) =>
  s.marks.filter((m): m is PathMark => m.kind === "path");
const vertices = (d: string) =>
  [...d.matchAll(/[ML] ?(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => ({
    x: Number(m[1]),
    y: Number(m[2]),
  }));
const yOf = (s: ChartScene, v: number, domain: readonly [number, number]) =>
  s.plot.y + s.plot.h * (1 - (v - domain[0]) / (domain[1] - domain[0]));
const center = (s: ChartScene, k: number, n = 4) =>
  s.plot.x + (k + 0.5) * (s.plot.w / n);
const ticks = (s: ChartScene) =>
  s.axes.filter((a) => a.axis === "y")[0]!.ticks.map((t) => Number(t.text));
/** 레이어 색 자리 (base 시리즈 하나 뒤 = 1) 의 선 · 면. */
const layerPaths = (s: ChartScene, color = 1) =>
  paths(s).filter((m) => m.strokeSeries === color || m.fillSeries === color);
const diagnostics = (s: ChartScene) => (s.diagnostics ?? []).map((d) => d.code);

describe("ADR-328 G4 — 범위 띠 (area 레이어의 `valueLow`)", () => {
  const BAND: ChartLayer = {
    id: "L1",
    type: "area",
    value: "hi",
    valueLow: "lo",
    curve: "linear",
  };

  it("띠는 아래 값 → 위 값 사이다 (0 까지 내려가지 않는다) — 위 경계는 앞으로, 아래 경계는 거꾸로", () => {
    const s = scene("bar", [BAND]);
    const domain = [ticks(s)[0]!, ticks(s).at(-1)!] as const;
    const band = layerPaths(s).find((m) => m.fillSeries === 1)!;
    const points = vertices(band.d);
    expect(points).toHaveLength(8);
    [20, 40, 50, 40].forEach((v, k) => {
      near(points[k]!.x, center(s, k));
      near(points[k]!.y, yOf(s, v, domain));
    });
    [20, 30, 10, 5].forEach((v, k) => {
      near(points[4 + k]!.x, center(s, 3 - k));
      near(points[4 + k]!.y, yOf(s, v, domain));
    });
    // 상자의 아래 끝 = 가장 작은 아래 값 (5) — 0 이 아니다.
    near(band.bbox.y + band.bbox.h, yOf(s, 5, domain));
    // 바닥선 gradient 가 없다 (바닥이 0 이 아니다) — 고른 불투명도.
    expect(band.fillGradient).toBeUndefined();
    expect(band.fillOpacity).toBeGreaterThan(0);
    expect(band.fillOpacity).toBeLessThan(1);
  });

  it("값 축은 아래 값도 담는다 — 음수 아래 값이면 축이 0 아래로", () => {
    const rows = ROWS.map((row, k) => (k === 0 ? { ...row, lo: -15 } : row));
    const s = scene("bar", [BAND], {}, rows);
    expect(ticks(s)[0]!).toBeLessThanOrEqual(-15);
    const plain = scene("bar", [BAND]);
    expect(ticks(plain)[0]).toBe(0);
  });

  it("띠는 0 을 축에 넣지 않는다 (아래 값에서 자란다) — 일반 면은 0 을 넣는다", () => {
    const rows = ROWS.map((row) => ({
      ...row,
      sales: row.sales + 500,
      lo: row.lo + 500,
      hi: row.hi + 500,
    }));
    // (0 을 뺀 line base — `includeZero: false` — 의 값 축은 값 범위를 따른다.)
    const free = { includeZero: false };
    expect(ticks(scene("line", [], free, rows))[0]!).toBeGreaterThan(0);
    expect(ticks(scene("line", [BAND], free, rows))[0]!).toBeGreaterThan(0);
    const { valueLow: _low, ...area } = BAND;
    expect(ticks(scene("line", [area], free, rows))[0]).toBe(0);
  });

  it("위 · 아래 중 하나라도 빈 범주에서 띠가 끊긴다 (둘로)", () => {
    const rows = ROWS.map((row, k) => (k === 2 ? { ...row, lo: null } : row));
    const s = scene("bar", [BAND], {}, [
      ...rows,
      { id: "r4", month: "E", sales: 10, lo: 1, hi: 2 },
    ]);
    const band = layerPaths(s).find((m) => m.fillSeries === 1)!;
    expect(band.d.match(/Z/g)).toHaveLength(2);
    expect(band.d.match(/M/g)).toHaveLength(2);
  });

  it("툴팁 — 위 값 줄 (레이어 이름) 과 아래 값 줄 (아래 필드 이름)", () => {
    const s = scene("bar", [{ ...BAND, label: "Range" }]);
    const entries = s.targets!.find((t) => t.id === "band-1")!.entries!;
    expect(entries.map((e) => [e.label, e.text])).toEqual([
      ["sales", "20"],
      ["Range", "40"],
      ["lo", "10"],
    ]);
  });

  it("아래 필드가 없는 일반 면은 그대로 0 부터 — `valueLow` 를 읽을 수 없으면 그 레이어만 뺀다", () => {
    const s = scene("bar", [{ id: "L1", type: "area", value: "hi" }]);
    const area = layerPaths(s).find((m) => m.fillSeries === 1)!;
    expect(area.fillGradient).toBeDefined();
    const broken = scene("bar", [{ ...BAND, valueLow: "nope" }]);
    expect(diagnostics(broken)).toContain("layers.valueMissing");
    expect(layerPaths(broken)).toEqual([]);
  });

  it("선택을 켜도 띠의 부분 key 는 위 값 자리 하나다", () => {
    const s = scene("bar", [BAND], { selectionMode: "single" });
    const parts = s.targets!.find((t) => t.id === "band-0")!.parts!;
    const layer = parts.filter((p) => p.selectKey.includes('"layer"'));
    expect(layer).toHaveLength(1);
    const domain = [ticks(s)[0]!, ticks(s).at(-1)!] as const;
    near(layer[0]!.y!, yOf(s, 20, domain));
  });
});

describe("ADR-328 G4 — 계산 선 (line 레이어의 `derive`)", () => {
  const line = (derive: ChartLayer["derive"]): ChartLayer => ({
    id: "L1",
    type: "line",
    value: "sales",
    label: "Calc",
    derive,
  });
  const drawn = (s: ChartScene) =>
    vertices(layerPaths(s).find((m) => m.strokeSeries === 1)!.d);

  it("이동 평균 (구간 2) — 구간이 찬 범주부터: [-, 15, 40, 45]", () => {
    const s = scene("bar", [line({ kind: "movingAverage", window: 2 })]);
    const domain = [ticks(s)[0]!, ticks(s).at(-1)!] as const;
    const points = drawn(s);
    expect(points).toHaveLength(3);
    [15, 40, 45].forEach((v, k) => {
      near(points[k]!.x, center(s, k + 1));
      near(points[k]!.y, yOf(s, v, domain));
    });
  });

  it("이동 평균 — 빈 값은 구간에서 빼지 않고 그 범주의 값을 비운다 (구간 3: 빈 값이 든 구간은 점이 없다)", () => {
    const rows: ChartRow[] = [10, 20, null, 40, 50, 60].map((sales, k) => ({
      id: `r${k}`,
      month: `m${k}`,
      sales,
    }));
    const s = scene(
      "bar",
      [line({ kind: "movingAverage", window: 3 })],
      { connectNulls: false },
      rows,
    );
    const domain = [ticks(s)[0]!, ticks(s).at(-1)!] as const;
    const points = drawn(s);
    // 구간이 찬 범주는 m5 (40 · 50 · 60 → 50) 하나뿐이다 — m2 가 비어 m2 ~ m4 는 없다.
    //   (점 하나인 선은 그 자리의 짧은 선분이다 — 꼭짓점이 모두 그 한 자리.)
    expect(points.length).toBeGreaterThan(0);
    for (const point of points) {
      near(point.x, center(s, 5, 6), 0.6);
      near(point.y, yOf(s, 50, domain));
    }
  });

  it("추세 (최소제곱 직선) — 값 [10, 20, 60, 30] → [15, 25, 35, 45], 늘 직선", () => {
    const s = scene("bar", [{ ...line({ kind: "trend" }), curve: "monotone" }]);
    const domain = [ticks(s)[0]!, ticks(s).at(-1)!] as const;
    const points = drawn(s);
    expect(points).toHaveLength(4);
    [15, 25, 35, 45].forEach((v, k) => {
      near(points[k]!.x, center(s, k));
      near(points[k]!.y, yOf(s, v, domain));
    });
    // 곡선 명령이 없다.
    expect(layerPaths(s).find((m) => m.strokeSeries === 1)!.d).not.toMatch(
      /[CQS]/,
    );
  });

  it("추세 — 연속 축은 범주 자리 (시각) 로 맞춘다: 1 · 2 · 10 일의 값 0 · 1 · 9 → 0 · 1 · 9", () => {
    const rows: ChartRow[] = [
      { id: "a", month: "2026-01-01", sales: 0 },
      { id: "b", month: "2026-01-02", sales: 1 },
      { id: "c", month: "2026-01-10", sales: 9 },
    ];
    const s = scene(
      "line",
      [line({ kind: "trend" })],
      { dimensionScale: "time", curve: "linear" },
      rows,
    );
    const domain = [ticks(s)[0]!, ticks(s).at(-1)!] as const;
    const points = drawn(s);
    expect(points).toHaveLength(3);
    [0, 1, 9].forEach((v, k) => near(points[k]!.y, yOf(s, v, domain), 0.05));
  });

  it("값 축 · 툴팁은 계산한 값 — 계산 선은 선택 대상이 아니다", () => {
    const s = scene("bar", [line({ kind: "trend" })], {
      selectionMode: "single",
    });
    const band = s.targets!.find((t) => t.id === "band-3")!;
    expect(band.entries!.map((e) => [e.label, e.text])).toEqual([
      ["sales", "30"],
      ["Calc", "45"],
    ]);
    expect(
      s
        .targets!.flatMap((t) => t.parts ?? [])
        .some((p) => p.selectKey.includes('"layer"')),
    ).toBe(false);
  });

  it("`!item` — 계산 선은 항목이 없다 (행의 값이 아니다): 전체 · 저장된 key 모두", () => {
    const props = (layers: readonly ChartLayer[]) =>
      ({
        ...CHART_DEFAULT_PROPS,
        chartType: "bar",
        dimension: "month",
        metric: "sales",
        selectionMode: "multiple",
        layers,
      }) as ChartProps;
    const calc = props([line({ kind: "trend" })]);
    const none = props([]);
    expect(chartItemsOf(calc, ROWS, "all")).toEqual(
      chartItemsOf(none, ROWS, "all"),
    );
    const key = JSON.stringify(["B", ["layer", "L1"]]);
    expect(chartItemsOf(calc, ROWS, [key])).toEqual([]);
    // (계산이 없는 같은 선은 범주 항목을 낸다.)
    expect(chartItemsOf(props([line(undefined)]), ROWS, [key])).toEqual([
      { month: "B", sales: 20 },
    ]);
  });

  it("점이 둘 미만이면 추세를 그리지 않는다 · 계산이 없는 선은 그대로", () => {
    const one = scene("bar", [line({ kind: "trend" })], {}, ROWS.slice(0, 1));
    expect(layerPaths(one).filter((m) => m.strokeSeries === 1)).toEqual([]);
    const plain = scene("bar", [{ ...line(undefined), curve: "linear" }]);
    expect(drawn(plain)).toHaveLength(4);
  });
});
