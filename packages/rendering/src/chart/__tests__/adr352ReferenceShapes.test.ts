import { beforeAll, describe, expect, it } from "vitest";
import { createChartInitialProps, getChartPresetId } from "../authoring";
import { computeChartScene } from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import { centerTotalLabels, chartTotalCaption } from "../marks/pie";
import { CHART_DEFAULT_METRICS } from "../metrics";
import type {
  ChartRow,
  ChartScene,
  ChartType,
  PathMark,
  TextMark,
} from "../types";

/** 참조와 모양을 맞춘 것 (ADR-352 — 사용자 결정 2026-12-26). */
const SIZE = { width: 640, height: 360 };
const scene = (
  chartType: ChartType,
  props: Record<string, unknown>,
  data: ChartRow[],
  metrics = CHART_DEFAULT_METRICS,
): ChartScene =>
  computeChartScene(
    { ...createChartInitialProps(chartType), ...props, chartType } as never,
    data as never,
    SIZE,
    metrics,
  );
const paths = (s: ChartScene) =>
  s.marks.filter((m): m is PathMark => m.kind === "path");
const texts = (s: ChartScene) =>
  s.marks.filter((m): m is TextMark => m.kind === "text");
const rows = (values: number[], series = "A") =>
  values.map((value, i) => ({ category: `C${i}`, value, series }));

beforeAll(async () => {
  await loadChartFamily("category");
  await loadChartFamily("distribution");
  await loadChartFamily("art");
});

it.each(["line", "area"] as const)("%s 점 — 점마다 바깥 고리", (type) => {
  const s = scene(type, { showDots: true }, rows([1, 2, 3]), {
    ...CHART_DEFAULT_METRICS,
    // 고리 배율은 rule 이 준다.
    pointRing: 2,
  });
  const dots = paths(s).filter(
    (m) => m.fillSeries === 0 && (m.d.match(/M /g)?.length ?? 0) === 9,
  );
  expect(dots).toHaveLength(1);
  expect(dots[0].strokePaint).toBeUndefined();
});

it("가운데 합계 설명 — 기본 열 이름 대신 Total, 숫자는 구멍만큼 크다", () => {
  expect(chartTotalCaption({ metric: "value" })).toBe("Total");
  expect(chartTotalCaption({ metric: "sorties" })).toBe("sorties");
  expect(chartTotalCaption({ centerLabel: "합계", metric: "value" })).toBe(
    "합계",
  );
  const s = scene("radial", { showTotal: true }, rows([40, 60]));
  const total = texts(s).find((t) => t.text === "100")!;
  expect(total.fontScale).toBeGreaterThan(1.8);
  expect(texts(s).map((t) => t.text)).toContain("Total");
});

it("가운데 합계 — 숫자가 구멍 안에 든다 (넘치면 줄이고, 글자 크기로도 넘치면 뺀다)", () => {
  const at = (hole: number, total: number) =>
    centerTotalLabels(0, 0, hole, total, "Total", 12);
  for (const hole of [22, 26, 34, 48, 66, 120])
    for (const total of [84, 925, 32_000, 1_234_567_890])
      for (const t of at(hole, total)) {
        const scale = t.fontScale ?? 1;
        const half = (t.text.length * 12 * 0.55 * scale) / 2;
        expect(Math.hypot(half, Math.abs(t.y))).toBeLessThanOrEqual(hole);
      }
  expect(at(26, 32_000)[0].text).toBe("32,000");
  expect(at(26, 32_000)[0].fontScale).toBeGreaterThanOrEqual(1);
  expect(at(26, 1_234_567_890)).toEqual([]);
  expect(at(48, 84)[0].fontScale).toBe(1.8);
});

it("radar — 새 차트는 곧은 변, 값 50 은 반지름의 절반", () => {
  expect(createChartInitialProps("radar").curve).toBe("linear");
  const s = scene("radar", { valueMax: 100 }, rows([100, 50, 50]));
  const shape = paths(s).find((m) => m.strokeSeries === 0)!;
  expect(shape.d).not.toContain("C");
  const [ax, ay, bx, by] = shape.d.match(/-?[\d.]+/g)!.map(Number);
  // 첫 꼭짓점은 12시 (중심 x), 둘째는 120도 — 두 변의 비로 반지름을 되찾는다.
  const r2nd = (bx - ax) / Math.sin((2 * Math.PI) / 3);
  const cy = by + r2nd * Math.cos((2 * Math.PI) / 3);
  expect(r2nd / (cy - ay)).toBeCloseTo(0.5, 1);
});

it("radial — 조각 하나인 고리는 끝이 둥글고 누적은 각지다", () => {
  const arcs = (s: ChartScene) =>
    paths(s)
      .filter((m) => m.fillSeries !== undefined)
      .map((m) => m.d.match(/A /g)!.length);
  expect(arcs(scene("radial", {}, rows([40, 60])))).toEqual([6, 6]);
  const stacked = scene("radial", { stackType: "stacked" }, [
    ...rows([20, 30]),
    ...rows([20, 30], "B"),
  ]);
  expect(new Set(arcs(stacked))).toEqual(new Set([2]));
});

it("sparkline 면 — 빗금 없이 아래로 사라진다, 빗금은 고른 때만", () => {
  const data = [3, 5, 4, 6].map((v, i) => ({ d: `D${i}`, v }));
  const area = (p: object) =>
    paths(scene("sparkline", { dimension: "d", metric: "v", ...p }, data)).find(
      (m) => m.fillGradient,
    )!;
  expect(area({}).fillPattern).toBeUndefined();
  expect(area({}).fillGradient!.stops[0].opacity).toBe(0);
  expect(area({ fillPattern: "stripes" }).fillPattern).toBe("stripes");
});

it("waterfall — 끝 합계는 데이터가 이미 합계로 끝나면 더하지 않는다", () => {
  const data = [
    { i: "Start", v: 10, k: "total" },
    { i: "In", v: 5 },
    { i: "End", k: "total" },
  ];
  const p = { dimension: "i", metric: "v", kindField: "k", endTotal: true };
  const ticks = (d: ChartRow[]) =>
    scene("waterfall", p, d)
      .axes.find((a) => a.axis === "x")!
      .ticks.map((t) => t.text);
  expect(ticks(data)).toEqual(["Start", "In", "End"]);
  expect(ticks(data.slice(0, 2))).toEqual(["Start", "In", "Total"]);
});

describe("새 waffle · radialColumn 은 범례를 켜고 시작한다", () => {
  it.each(["waffle", "radialColumn"] as const)("%s", (type) => {
    const props = createChartInitialProps(type);
    expect(props.showLegend).toBe(true);
    const s = scene(
      type,
      { dimension: "category", metric: "value" },
      rows([3, 1]),
    );
    expect(s.legend!.items.length).toBeGreaterThan(0);
    // 범례를 끈 저장 차트도 같은 프리셋으로 읽힌다.
    expect(getChartPresetId(type, { ...props, showLegend: false })).toBe(
      getChartPresetId(type, props),
    );
  });
});

it("box — 안쪽 상자의 중앙값이 violin 은 점, both 는 선", () => {
  const data = Array.from({ length: 60 }, (_, i) => ({
    g: "A",
    v: (i * 7) % 50,
  }));
  const parts = (shape: string) => {
    const own = paths(
      scene("box", { dimension: "g", metric: "v", shape }, data),
    ).filter((m) => m.brighten);
    return {
      boxes: own.filter((m) => m.fillPaint === "surface").length,
      fills: own.filter((m) => m.fillSeries === 0).length,
      lines: own.filter((m) => m.strokeSeries === 0).length,
    };
  };
  expect(parts("violin")).toEqual({ boxes: 1, fills: 2, lines: 0 });
  expect(parts("both")).toEqual({ boxes: 1, fills: 1, lines: 1 });
});
