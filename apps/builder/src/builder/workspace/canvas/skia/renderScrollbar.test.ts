import { describe, expect, it } from "vitest";
import type { Canvas, CanvasKit } from "canvaskit-wasm";
import { renderScrollbar } from "./nodeRendererShapes";

/**
 * The Canvas scrollbar is the browser's overlay one (measured 2026-12-24 on the Preview · Publish
 * DOM, macOS): thumbs only — pills at the rects `catalogScrollbar` gives, half-transparent black
 * on a light color scheme and white on a dark one — and no track.
 */
function draw(colorMode: "light" | "dark") {
  const drawn: Array<{ rect: number[]; radius: number[]; color: number[] }> =
    [];
  class MockPaint {
    color: number[] = [];
    setAntiAlias(): void {}
    setStyle(): void {}
    setColor(color: Float32Array): void {
      this.color = [...color];
    }
    setStrokeWidth(): void {}
    setStrokeCap(): void {}
    setStrokeJoin(): void {}
    setBlendMode(): void {}
    setPathEffect(): void {}
    setShader(): void {}
    setImageFilter(): void {}
    setColorFilter(): void {}
  }
  const ck = {
    Paint: MockPaint,
    PaintStyle: { Fill: 0 },
    StrokeCap: { Butt: 0 },
    StrokeJoin: { Miter: 0 },
    BlendMode: { SrcOver: 0 },
    BLACK: Float32Array.of(0, 0, 0, 1),
    LTRBRect: (...args: number[]) => args,
    RRectXY: (rect: number[], rx: number, ry: number) => ({
      rect,
      radius: [rx, ry],
    }),
  } as unknown as CanvasKit;
  const canvas = {
    drawRRect(
      rrect: { rect: number[]; radius: number[] },
      paint: { color: number[] },
    ) {
      drawn.push({ ...rrect, color: paint.color });
    },
  } as unknown as Canvas;
  renderScrollbar(ck, canvas, {
    colorMode,
    scrollbar: {
      vertical: { x: 191, y: 13, width: 7, height: 24 },
      // (a short track: the thumb is painted 5 long — its ends are still half circles)
      horizontal: { x: 15, y: 91, width: 5, height: 7 },
    },
  });
  return drawn;
}

describe("renderScrollbar — overlay thumb", () => {
  it("draws the thumbs as pills, black 50 % on light, and nothing else", () => {
    expect(draw("light")).toEqual([
      { rect: [191, 13, 198, 37], radius: [3.5, 3.5], color: [0, 0, 0, 0.5] },
      { rect: [15, 91, 20, 98], radius: [2.5, 2.5], color: [0, 0, 0, 0.5] },
    ]);
  });

  it("follows the color mode: white 50 % on dark", () => {
    expect(draw("dark").map((thumb) => thumb.color)).toEqual([
      [1, 1, 1, 0.5],
      [1, 1, 1, 0.5],
    ]);
  });
});
