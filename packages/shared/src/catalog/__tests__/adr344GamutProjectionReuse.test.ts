import { describe, expect, it, vi } from "vitest";
import {
  oklchInSrgb,
  oklchToHex,
  oklchToHexInGamut,
} from "../runtime/oklchToHex";

/** Original 20-step algorithm, using the unchanged public projection/hex functions. */
function original(l: number, c: number, h: number): string {
  if (oklchInSrgb(l, c, h)) return oklchToHex(l, c, h);
  let lo = 0,
    hi = c;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (oklchInSrgb(l, mid, h)) lo = mid;
    else hi = mid;
  }
  return oklchToHex(l, lo, h);
}

describe("ADR-344 gamut 한 호출의 hue projection 재사용", () => {
  it.each([
    [0.5, 0.4, 30],
    [0.5, 0.01, 30],
  ])(
    "L%s C%s H%s의 같은 hue는 cos/sin 한 번이며 HEX는 원본과 동일하다",
    (l, c, h) => {
      const expected = original(l, c, h);
      const cosine = vi.spyOn(Math, "cos"),
        sine = vi.spyOn(Math, "sin");
      try {
        expect(oklchToHexInGamut(l, c, h)).toBe(expected);
        expect(cosine).toHaveBeenCalledTimes(1);
        expect(sine).toHaveBeenCalledTimes(1);
      } finally {
        cosine.mockRestore();
        sine.mockRestore();
      }
    },
  );

  it("전체 grid 명도와 chroma/hue 경계의 모든 HEX가 원래 20회 탐색과 정확히 같다", () => {
    const hues = [
      0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 359.999,
    ];
    for (const h of hues)
      for (const c of [0, 0.02, 0.08, 0.15, 0.3, 0.6])
        for (const l of [
          0, 0.001, 0.02, 0.1, 0.499999999999, 0.5, 0.98, 0.999, 1,
        ])
          expect(oklchToHexInGamut(l, c, h), `${l},${c},${h}`).toBe(
            original(l, c, h),
          );
    for (const h of [5.1, 60.9, 132.7, 240.3, 357.1])
      for (let i = 0; i <= 400; i++)
        expect(oklchToHexInGamut(i / 400, 0.23, h)).toBe(
          original(i / 400, 0.23, h),
        );
  });

  it.each([
    [-1, 0.2, 30],
    [2, 0.2, 30],
    [0.5, -0.2, 30],
    [0.5, -0, -0],
    [0.5, 0.3, -360],
    [0.5, 0.3, 720],
    [NaN, 0.3, 30],
    [0.5, NaN, 30],
    [0.5, Infinity, 30],
    [0.5, 0.3, NaN],
    [0.5, 0.3, Infinity],
  ])("범위 밖·부호·nonfinite L%s C%s H%s도 원래 동작을 유지한다", (l, c, h) => {
    expect(oklchToHexInGamut(l, c, h)).toBe(original(l, c, h));
  });
});
