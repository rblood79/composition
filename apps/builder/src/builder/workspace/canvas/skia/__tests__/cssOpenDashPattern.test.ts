import { describe, expect, it } from "vitest";
import { cssDashPattern, cssOpenDashPattern } from "../nodeRendererShapes";

/** Chrome 의 변별 점선 (모서리 0) — 2026-12-30 Preview 픽셀에서 읽은 간격. */
describe("cssOpenDashPattern", () => {
  it.each([
    [161, 6, 59 / 16],
    [36, 6, 4],
    [22, 6, 2],
  ])("2px 테두리, 변 %d", (length, dash, gap) => {
    const pattern = cssOpenDashPattern(2, length);
    expect(pattern[0]).toBe(dash);
    expect(pattern[1]).toBeCloseTo(gap, 5);
  });

  it("양 끝이 dash 로 끝난다", () => {
    for (const length of [28, 35, 57, 200, 1836]) {
      const [dash, gap] = cssOpenDashPattern(2, length) as [number, number];
      const count = (length + gap) / (dash + gap);
      expect(count).toBeCloseTo(Math.round(count), 6);
      expect(gap).toBeGreaterThan(0);
    }
  });

  it("dash 둘이 안 들어가면 이어진 선", () => {
    expect(cssOpenDashPattern(2, 10)).toEqual([10, 1]);
  });
});

/** 닫힌 경로 — Blink 는 기본 간격에 더 가까운 개수를 고른다 (Slider 1860 × 54 알약: 377 개). */
describe("cssDashPattern", () => {
  it.each([
    [3774.3, 377],
    // (반올림은 10 — 간격 4.49 와 3.54 중 4 에 가까운 쪽)
    [104.9, 11],
    [20.5, 2],
  ])("둘레 %d → dash %d 개", (length, count) => {
    const [dash, gap] = cssDashPattern("dashed", 2, length) as [number, number];
    expect(length / (dash + gap)).toBeCloseTo(count, 6);
  });
});
