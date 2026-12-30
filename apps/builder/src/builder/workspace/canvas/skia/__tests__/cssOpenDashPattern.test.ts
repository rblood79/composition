import { afterEach, describe, expect, it } from "vitest";
import { setBorderSnapRatio } from "@composition/rendering";
import { cssDashPattern } from "../nodeRendererShapes";

const cssOpenDashPattern = (width: number, length: number) =>
  cssDashPattern("dashed", width, length, false);

/** Chrome 의 변별 점선 (모서리 0) — 2026-12-30 Preview 픽셀에서 읽은 간격. */
describe("cssDashPattern — 변 하나", () => {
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

/** 「얇은 선」 은 device px 로 가른다 — 2배 화면의 2px 테두리는 4 device px (dash 2w · gap w). */
describe("화면 배율", () => {
  afterEach(() => setBorderSnapRatio(undefined));
  it.each([
    [1, 2, [6, 4]],
    [2, 2, [4, 2]],
    [2, 1, [3, 2]],
    [1.5, 2, [4, 2]],
    [1, 3, [6, 3]],
  ])("%d배 · %dpx", (ratio, width, pattern) => {
    setBorderSnapRatio(ratio);
    expect(cssDashPattern("dashed", width)).toEqual(pattern);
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

/** 점 — Chrome 픽셀 (2026-12-30): 3 device px 까지 네모 점, 넘으면 둥근 점을 길이에 맞춘다. */
describe("cssDashPattern — dotted", () => {
  afterEach(() => setBorderSnapRatio(undefined));
  it("3 device px 까지는 네모 점, 맞춤 없음", () => {
    expect(cssDashPattern("dotted", 3, 462.8)).toEqual([3, 3]);
    setBorderSnapRatio(2);
    expect(cssDashPattern("dotted", 1.5, 462.8)).toEqual([1.5, 1.5]);
  });
  it("2배 화면의 2px — 높이 40 의 변에 주기 3.8 css px", () => {
    setBorderSnapRatio(2);
    const [dash, period] = cssDashPattern("dotted", 2, 40, false);
    expect(dash).toBe(0);
    expect(period).toBeCloseTo(3.8, 1);
  });
});
