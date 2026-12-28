// ADR-352 G7 — 표의 칸에 놓인 작은 sparkline: 상자가 낮아도 오르는 값은 올라간다.
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "..";
import { loadChartFamily } from "../families/registry";
import type { ChartProps, PathMark } from "../types";

beforeAll(async () => {
  for (const id of ["art", "look", "category"] as const)
    await loadChartFamily(id);
});

const ROWS = [260, 300, 345, 447].map((v, i) => ({ d: `W${i + 1}`, v }));
const lineY = (
  height: number,
  padding: number,
  own: Partial<ChartProps> = {},
) => {
  const scene = computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      chartType: "sparkline",
      dimension: "d",
      metric: "v",
      shape: "line",
      curve: "linear",
      highlight: "none",
      ...own,
    } as ChartProps,
    ROWS,
    { width: 120, height },
    { ...CHART_DEFAULT_METRICS, padding },
  );
  const line = scene.marks.find(
    (m): m is PathMark => m.kind === "path" && /^M/.test(m.d),
  )!;
  return [...line.d.matchAll(/[ML] ?[-\d.]+[ ,]([-\d.]+)/g)].map((m) =>
    Number(m[1]),
  );
};

describe("ADR-352 G7 — 낮은 sparkline", () => {
  it.each([
    [24, 0],
    [24, 10],
    [30, 12],
    [26, 12],
    [40, 12],
  ])("높이 %i · 여백 %i 에서 오르는 값이 올라간다", (height, padding) => {
    const ys = lineY(height, padding);
    expect(ys).toHaveLength(4);
    expect(ys[3]!).toBeLessThan(ys[0]!);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(padding);
    expect(Math.max(...ys)).toBeLessThanOrEqual(height - padding);
  });
  it("보통 높이의 자리는 그대로다 (위 5 · 아래 4)", () => {
    expect(lineY(80, 0)).toEqual([
      76,
      expect.any(Number),
      expect.any(Number),
      5,
    ]);
  });
  it("툴팁의 색 띠는 선과 같은 추세 색이다", () => {
    const paints = (own: Partial<ChartProps>) =>
      computeChartScene(
        {
          ...CHART_DEFAULT_PROPS,
          chartType: "sparkline",
          dimension: "d",
          metric: "v",
          showTooltip: true,
          ...own,
        } as ChartProps,
        ROWS,
        { width: 120, height: 40 },
        CHART_DEFAULT_METRICS,
      ).targets!.map(({ entries: [entry] }) => entry!.paint ?? entry!.series);
    expect(paints({})).toEqual(Array(4).fill(0));
    expect(paints({ trendColor: true })).toEqual(Array(4).fill("positive"));
    expect(paints({ trendColor: true, betterWhen: "lower" })).toEqual(
      Array(4).fill("negative"),
    );
    expect(paints({ shape: "bar", signColors: true })).toEqual(
      Array(4).fill("positive"),
    );
  });
});
