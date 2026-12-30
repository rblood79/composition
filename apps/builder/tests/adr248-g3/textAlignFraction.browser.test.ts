/**
 * A centred · right-aligned text in a box of a fractional width stands where the box puts it.
 *
 * **Why (2026-12-30)**: SkParagraph lays out at the whole px below its width — in a 150.9px box the text stood
 * 0.45px (centred) · 0.9px (right) left of the browser's: a device px or two on a 2x screen.
 */
import { beforeAll, expect, it } from "vitest";
import { getCanvasKit } from "@/builder/workspace/canvas/skia/initCanvasKit";
import { installFieldScene, textPixels } from "./fieldScene";

beforeAll(async () => {
  await installFieldScene();
});

const WIDTH = 220;
const HEIGHT = 60;
function inkCentre(content: string, align: "center" | "right", width: number) {
  const surface = getCanvasKit().MakeSurface(WIDTH, HEIGHT)!;
  try {
    const pixels = textPixels(surface, {
      type: "text",
      x: 0,
      y: 0,
      width,
      height: HEIGHT,
      visible: true,
      text: {
        content,
        fontFamilies: ["Pretendard"],
        fontSize: 16,
        fontWeight: 400,
        color: Float32Array.of(0, 0, 0, 1),
        align,
        paddingLeft: 0,
        paddingTop: 4,
        maxWidth: width,
        lineHeight: 24,
      },
    });
    const row = pixels.length / HEIGHT;
    const step = row / WIDTH;
    let sum = 0;
    let at = 0;
    for (let i = step - 1; i < pixels.length; i += step) {
      sum += pixels[i]!;
      at += pixels[i]! * Math.floor((i % row) / step);
    }
    expect(sum).toBeGreaterThan(0);
    return at / sum;
  } finally {
    surface.delete();
  }
}

it.each([
  ["one line", "Short one", "center", 0.45],
  ["one line", "Short one", "right", 0.9],
  ["two lines", "Centered words wrap over two", "center", 0.45],
  ["two lines", "Centered words wrap over two", "right", 0.9],
] as const)("%s 「%s」 %s", (_, content, align, moved) => {
  const whole = inkCentre(content, align, 150);
  expect(
    Math.abs(inkCentre(content, align, 150.9) - whole - moved),
  ).toBeLessThan(0.2);
});
