/**
 * ADR-352 — 값 눈금 수 (`tickDensity: "few"`). 새 bar · line · area · scatter 는 상자 크기와 무관하게 값 눈금이
 * rule 상한 (`chart.valueTickLimit`) 을 넘지 않는다. 키가 없는 문서는 지금처럼 눈금 간격 px 로만 정한다
 * (사용자 결정 2026-12-26).
 */
import { describe, expect, it } from "vitest";
import {
  computeChartScene,
  createChartInitialProps,
  loadChartFamily,
  resolveChartMetrics,
  type ChartProps,
  type ChartType,
} from "../index";

const metrics = resolveChartMetrics(undefined);
const TYPES: ChartType[] = ["bar", "line", "area", "scatter"];
const SIZES = [
  { width: 320, height: 180 },
  { width: 688, height: 344 },
  { width: 1920, height: 1080 },
];

function valueTicks(
  chartType: ChartType,
  size: { width: number; height: number },
  patch: Partial<ChartProps> = {},
): number {
  const initial = createChartInitialProps(chartType);
  const scene = computeChartScene(
    { ...initial, ...patch } as ChartProps,
    initial.data,
    size,
    metrics,
  );
  const axis = patch.orientation === "horizontal" ? "x" : "y";
  return scene.axes.find((a) => a.axis === axis)!.ticks.length;
}

describe("tickDensity", () => {
  it.each(TYPES)("새 %s 차트는 어느 크기 · 방향에서도 3 ~ 6 개", (type) => {
    expect(createChartInitialProps(type).tickDensity).toBe("few");
    for (const size of SIZES)
      for (const orientation of ["vertical", "horizontal"] as const) {
        if (type === "scatter" && orientation === "horizontal") continue;
        const n = valueTicks(type, size, { orientation });
        expect(n, `${size.width}x${size.height} ${orientation}`).toBeLessThan(
          7,
        );
        expect(n).toBeGreaterThan(2);
      }
  });

  it("키가 없는 문서는 그대로 — 큰 상자에서 눈금이 늘어난다", () => {
    expect(
      valueTicks("bar", SIZES[2]!, { tickDensity: undefined }),
    ).toBeGreaterThan(20);
  });

  it("눈금 간격을 적으면 그 값이 이긴다", () => {
    expect(valueTicks("bar", SIZES[2]!, { tickSpacing: 30 })).toBeGreaterThan(
      20,
    );
  });

  it("산점도의 숫자 x 눈금도 같은 상한", () => {
    const initial = createChartInitialProps("scatter");
    const rows = [1, 7, 13, 22, 30].map((x) => ({
      category: String(x),
      value: x,
      series: "A",
    }));
    const scene = computeChartScene(
      { ...initial, dimensionScale: undefined } as ChartProps,
      rows,
      SIZES[2]!,
      metrics,
    );
    expect(scene.axes.find((a) => a.axis === "x")!.ticks.length).toBeLessThan(
      7,
    );
  });

  it("겹침 레이어의 둘째 값 축도 같은 상한", async () => {
    await loadChartFamily("category");
    await loadChartFamily("layers");
    const initial = createChartInitialProps("bar");
    const scene = computeChartScene(
      {
        ...initial,
        layers: [{ id: "L1", type: "line", value: "value", axis: "secondary" }],
      } as ChartProps,
      initial.data,
      SIZES[2]!,
      metrics,
    );
    const counts = scene.axes
      .filter((a) => a.axis === "y")
      .map((a) => a.ticks.length);
    expect(counts).toHaveLength(2);
    for (const n of counts) expect(n).toBeLessThan(7);
  });
});
