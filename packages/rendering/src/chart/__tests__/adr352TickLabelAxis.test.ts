/**
 * ADR-352 Phase 1-B — 한쪽 축의 눈금 글자만 (`tickLabelAxis` = `x` · `y`, 화면 축 — `gridDirection` 과 같은 어휘).
 *
 * 감춘 쪽은 그 축의 글자 여백만 플롯에 돌려준다. 공통 끔 (`tickLabels: false`) 이 우선이고, 미지정 · `both` 는 지금
 * 그림이다.
 */
import { describe, expect, it } from "vitest";
import { createChartInitialProps } from "../authoring";
import { chartTypesReading } from "../chartKinds";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import type { ChartProps, ChartRow, ChartScene } from "../types";

const SIZE = { width: 480, height: 280 };
const ROWS: ChartRow[] = ["Jan", "Feb", "Mar", "Apr"].map((category, i) => ({
  category,
  value: 100 + i * 40,
}));

const scene = (props: Partial<ChartProps>): ChartScene =>
  computeChartScene(
    { ...CHART_DEFAULT_PROPS, ...props },
    ROWS,
    SIZE,
    CHART_DEFAULT_METRICS,
  );

const labels = (drawn: ChartScene, axis: "x" | "y"): number =>
  drawn.axes
    .filter((entry) => entry.axis === axis)
    .reduce((sum, entry) => sum + entry.ticks.length, 0);

const both = scene({});

describe("ADR-352 tickLabelAxis", () => {
  it("미지정 · both 는 지금 그림이다", () => {
    expect(labels(both, "x")).toBeGreaterThan(0);
    expect(labels(both, "y")).toBeGreaterThan(0);
    expect(scene({ tickLabelAxis: "both" })).toEqual(both);
  });

  it("x = 가로 축 글자만 — 세로 글자 자리를 플롯에 돌려주고 가로 자리는 그대로", () => {
    const only = scene({ tickLabelAxis: "x" });
    expect(labels(only, "x")).toBe(labels(both, "x"));
    expect(labels(only, "y")).toBe(0);
    expect(only.plot.w).toBeGreaterThan(both.plot.w);
    expect(only.plot.h).toBe(both.plot.h);
  });

  it("y = 세로 축 글자만", () => {
    const only = scene({ tickLabelAxis: "y" });
    expect(labels(only, "y")).toBe(labels(both, "y"));
    expect(labels(only, "x")).toBe(0);
    expect(only.plot.h).toBeGreaterThan(both.plot.h);
    expect(only.plot.w).toBe(both.plot.w);
  });

  it("가로 막대에서도 화면 축이다 (x = 값, y = 범주)", () => {
    const props = { orientation: "horizontal" } as const;
    const only = scene({ ...props, tickLabelAxis: "y" });
    expect(labels(only, "y")).toBe(labels(scene(props), "y"));
    expect(labels(only, "x")).toBe(0);
  });

  it("공통 끔이 우선이다", () => {
    const off = scene({ tickLabels: false, tickLabelAxis: "x" });
    expect(labels(off, "x") + labels(off, "y")).toBe(0);
    expect(off).toEqual(scene({ tickLabels: false }));
  });

  it("직교 4 종과 캔들이 읽고, 새 차트에 싣지 않는다", () => {
    expect(chartTypesReading("tickLabelAxis")).toEqual([
      ...chartTypesReading("tickLabels"),
      "candlestick",
    ]);
    expect(createChartInitialProps().tickLabelAxis).toBeUndefined();
  });
});
