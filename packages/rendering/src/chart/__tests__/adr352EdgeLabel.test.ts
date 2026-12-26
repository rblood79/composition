// ADR-352 G-Visual — 상자 끝의 가운데 정렬 글자. Canvas 상자를 글자보다 좁히면 줄바꿈하고 (DOM 은 한 줄),
// 범주 라벨이 상자를 넘으면 DOM 은 자른다.
import { describe, expect, it } from "vitest";
import { skiaTextAnchorX, toSkiaTextGeometry } from "../computeChartScene";
import { approxTextWidth } from "../scales";

describe("toSkiaTextGeometry — 가운데 정렬", () => {
  it("왼쪽 끝에서도 상자는 글자보다 좁지 않고 앵커는 그대로다", () => {
    const mark = { x: 10, anchor: "middle" as const, text: "10-23–10-24" };
    const geometry = toSkiaTextGeometry(mark, 11);
    expect(geometry.maxWidth!).toBeGreaterThanOrEqual(
      approxTextWidth(mark.text, 11),
    );
    expect(skiaTextAnchorX(geometry)).toBeCloseTo(10, 1);
  });

  it("한글은 글자마다 1em — 상자가 글자보다 좁아 Canvas 만 두 줄이 되지 않는다", () => {
    const text = "전체경보현황";
    const box = toSkiaTextGeometry({ x: 200, anchor: "middle", text }, 12);
    expect(box.maxWidth).toBeGreaterThanOrEqual(text.length * 12);
    expect(skiaTextAnchorX(box)).toBe(200);
  });
});
