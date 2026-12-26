// ADR-352 Phase 1 — 여백을 0 으로 둔 직교 차트 (카드 안) 는 맨 위 값 눈금 글자의 반 줄을 상자 안에 남긴다.
//   DOM 은 상자 밖 글자를 자르고 Canvas 는 그려 두 화면이 갈렸다.
import { describe, expect, it } from "vitest";
import { computeChartScene } from "../computeChartScene";
import { CHART_DEFAULT_METRICS } from "../metrics";

const rows = [
  { category: "1월", series: "A", value: 186 },
  { category: "2월", series: "A", value: 268 },
];
const size = { width: 286, height: 161 };
const topTickY = (chartType: "bar" | "line" | "area", padding: number) => {
  const scene = computeChartScene({ chartType, showAxis: true }, rows, size, {
    ...CHART_DEFAULT_METRICS,
    padding,
  });
  const y = scene.axes.flatMap((a) => a.ticks.map((t) => t.y));
  expect(y.length).toBeGreaterThan(0);
  return Math.min(...y);
};

describe("값 눈금 글자의 위쪽 자리", () => {
  it.each(["bar", "line", "area"] as const)(
    "%s — 여백 0 에서도 맨 위 눈금 글자의 가운데가 반 줄 안쪽이다",
    (type) => {
      expect(topTickY(type, 0)).toBeGreaterThanOrEqual(
        CHART_DEFAULT_METRICS.fontSize * 0.6,
      );
    },
  );

  it("기본 여백 12 에서는 자리가 그대로다", () => {
    expect(topTickY("bar", 12)).toBe(12);
  });
});
