/**
 * ADR-352 — radial 은 한 범주의 계열 호를 한 고리에 이어 그린다. 값 범위도 그 합을 담아야 한다. `stackType: dodged`
 * (Line → Radial 로 바꾼 문서의 값) 에서 범위를 계열 하나의 최댓값으로 잡으면 뒤 계열의 호와 툴팁 줄이 사라졌다.
 */
import { describe, expect, it } from "vitest";
import { createChartInitialProps } from "../authoring";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import type { ChartProps, ChartRow } from "../types";

const ROWS: ChartRow[] = [
  { category: "Mon", value: 12, series: "A" },
  { category: "Tue", value: 30, series: "A" },
  { category: "Mon", value: 20, series: "B" },
  { category: "Tue", value: 8, series: "B" },
];
const scene = (props: Partial<ChartProps>) =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      chartType: "radial",
      color: "series",
      showTooltip: true,
      ...props,
    },
    ROWS,
    { width: 480, height: 320 },
    CHART_DEFAULT_METRICS,
  );
const entries = (props: Partial<ChartProps>) =>
  scene(props).tooltip!.bands.map((band) => band.entries.length);

describe("ADR-352 radial — 값 범위는 이어 그린 호의 합을 담는다", () => {
  it.each(["dodged", "stacked"] as const)(
    "%s — 범주마다 두 계열이 모두 보인다",
    (stackType) => {
      expect(entries({ stackType })).toEqual([2, 2]);
    },
  );

  it("새 Line 의 값을 물려받은 radial 도 같다", () => {
    expect(
      entries({
        ...createChartInitialProps("line"),
        chartType: "radial",
        color: "series",
      }),
    ).toEqual([2, 2]);
  });

  it("합이 valueMax 를 넘으면 데이터 쪽 끝을 쓴다 (호를 자르지 않는다)", () => {
    expect(entries({ stackType: "dodged", valueMax: 30 })).toEqual([2, 2]);
  });

  it("합이 valueMax 안이면 그 끝을 그대로 쓴다", () => {
    expect(scene({ stackType: "dodged", valueMax: 100 }).marks).toEqual(
      scene({ stackType: "stacked", valueMax: 100 }).marks,
    );
  });
});
