/**
 * The paint a paragraph's glyphs are drawn with — one ink for every text color.
 *
 * Skia thickens or thins a glyph's coverage by its paint color's luminance (the mask gamma ·
 * contrast it applies to text): with the color on the text style, 14px Pretendard drew 0.94× the
 * DOM's ink in a dark color and 1.11× in white (measured 2026-12-24 — a selected ListBox item's
 * white label looked bolder than the row beside it, the Preview's the same weight). The browser's
 * text has one coverage whatever its color. Skia reads the luminance from the paint's color — a
 * paint whose color comes from a shader it cannot read as one color takes the neutral table, so
 * every color draws the same coverage (1.02× the DOM's).
 *
 * The shader is the color itself (a uniform) — no other value: the glyphs' color is unchanged.
 * Its alpha is the paint's: a color glyph (emoji) ignores a paint's shader, as it ignores its color,
 * and takes the paint's alpha alone — in the shader, a translucent text's emoji drew opaque (the
 * DOM fades it with the text).
 */
import type { CanvasKit, Paint, RuntimeEffect, Shader } from "canvaskit-wasm";

import { registerSkiaCacheDestroy } from "./disposable";
import { acquirePooledPaint, releasePooledPaint } from "./paints";

/** The uniform color as the paint's color — opaque: the alpha is the paint's (`setAlphaf`). */
const COLOR_SHADER =
  "uniform float3 color; half4 main(float2 at) { return half4(color, 1); }";
/** Distinct text colors kept (a page's palette is far under it); past it the kept ones start over. */
const MAX_INK_SHADERS = 512;

interface Inks {
  /** `null`: this CanvasKit has no runtime effects — the color stays on the text style. */
  readonly effect: RuntimeEffect | null;
  readonly shaders: Map<string, Shader>;
}
let inks: { readonly ck: CanvasKit; readonly kit: Inks } | undefined;

function release(kit: Inks): void {
  for (const shader of kit.shaders.values()) shader.delete();
  kit.shaders.clear();
}

function inksOf(ck: CanvasKit): Inks {
  if (inks?.ck === ck) return inks.kit;
  const kit: Inks = {
    effect: ck.RuntimeEffect?.Make(COLOR_SHADER) ?? null,
    shaders: new Map(),
  };
  inks = { ck, kit };
  return kit;
}

/**
 * Runs `push` with the foreground · background paints of a text style in `color` (CanvasKit
 * `pushPaintStyle`); returns false where the color stays on the style (`push` not run). The
 * paints are the pool's, back in it when `push` returns — a paragraph builder copies the paints it
 * is given, and they hold the color's shader (kept here, one a color).
 */
export function withTextInk(
  ck: CanvasKit,
  color: ArrayLike<number>,
  push: (fg: Paint, bg: Paint) => void,
): boolean {
  const kit = inksOf(ck);
  if (!kit.effect) return false;
  const key = `${color[0]},${color[1]},${color[2]}`;
  let shader = kit.shaders.get(key);
  if (!shader) {
    if (kit.shaders.size >= MAX_INK_SHADERS) release(kit);
    shader = kit.effect.makeShader([color[0]!, color[1]!, color[2]!]);
    kit.shaders.set(key, shader);
  }
  const fg = acquirePooledPaint(ck);
  const bg = acquirePooledPaint(ck);
  try {
    fg.setAntiAlias(true);
    fg.setShader(shader);
    fg.setAlphaf(color[3] ?? 1);
    bg.setColor(ck.TRANSPARENT);
    push(fg, bg);
  } finally {
    releasePooledPaint(bg);
    releasePooledPaint(fg);
  }
  return true;
}

registerSkiaCacheDestroy("textInkShaders", () => {
  if (!inks) return;
  release(inks.kit);
  inks.kit.effect?.delete();
  inks = undefined;
});
