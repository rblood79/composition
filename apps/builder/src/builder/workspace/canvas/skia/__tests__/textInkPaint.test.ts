// @vitest-environment node

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { CanvasKit, Paint } from "canvaskit-wasm";
import { describe, expect, it, vi } from "vitest";

import { destroyAllSkiaCaches } from "../disposable";
import { withTextInk } from "../textInkPaint";

/**
 * A paragraph's glyphs take their color from a shader on the paint, not from the paint's color:
 * Skia thickens or thins a glyph by its paint color's luminance, and reads none from a shader — so
 * a dark word and a white one draw the same ink (2026-12-24 live: 0.94 · 1.11 of the Preview's →
 * 1.01 · 1.03; the GPU surface, `.agent/runs/2026-12-24-remaining-parity-3/artifacts/main/v1.log`).
 */
const kit = (withEffects = true) => {
  const shaders: Array<{
    uniforms: number[];
    delete: ReturnType<typeof vi.fn>;
  }> = [];
  const paints: Array<Record<string, ReturnType<typeof vi.fn>>> = [];
  const effect = {
    makeShader: vi.fn((uniforms: number[]) => {
      const shader = { uniforms: [...uniforms], delete: vi.fn() };
      shaders.push(shader);
      return shader;
    }),
    delete: vi.fn(),
  };
  const setter = () => vi.fn();
  const ck = {
    TRANSPARENT: Float32Array.of(0, 0, 0, 0),
    BLACK: Float32Array.of(0, 0, 0, 1),
    PaintStyle: { Fill: 0 },
    StrokeCap: { Butt: 0 },
    StrokeJoin: { Miter: 0 },
    BlendMode: { SrcOver: 0 },
    Paint: function Paint(this: Record<string, unknown>) {
      const paint = {
        setAntiAlias: setter(),
        setStyle: setter(),
        setColor: setter(),
        setStrokeWidth: setter(),
        setStrokeCap: setter(),
        setStrokeJoin: setter(),
        setBlendMode: setter(),
        setPathEffect: setter(),
        setShader: setter(),
        setImageFilter: setter(),
        setColorFilter: setter(),
        setAlphaf: setter(),
        delete: setter(),
      };
      paints.push(paint);
      return paint;
    },
    ...(withEffects ? { RuntimeEffect: { Make: vi.fn(() => effect) } } : {}),
  } as unknown as CanvasKit;
  return { ck, shaders, paints, effect };
};

describe("withTextInk — one ink for every text color", () => {
  it("the foreground paint carries the color as a shader (its uniform) and the alpha as its own", () => {
    const { ck, shaders } = kit();
    const seen: Paint[] = [];
    const dark = Float32Array.of(0.16, 0.16, 0.16, 1);
    expect(
      withTextInk(ck, dark, (fg, bg) => {
        seen.push(fg, bg);
      }),
    ).toBe(true);
    const [fg, bg] = seen as unknown as Array<
      Record<string, ReturnType<typeof vi.fn>>
    >;
    expect(shaders).toHaveLength(1);
    expect(shaders[0]!.uniforms.map((value) => +value.toFixed(2))).toEqual([
      0.16, 0.16, 0.16,
    ]);
    expect(fg!.setShader).toHaveBeenLastCalledWith(shaders[0]);
    expect(fg!.setAlphaf).toHaveBeenLastCalledWith(1);
    expect(fg!.setAntiAlias).toHaveBeenLastCalledWith(true);
    // (no background: a transparent paint)
    expect(bg!.setColor).toHaveBeenLastCalledWith(ck.TRANSPARENT);
    destroyAllSkiaCaches();
  });

  it("a translucent color: the alpha is on the paint, not in the shader — a color glyph takes the paint's alone", () => {
    // (리뷰 2026-12-24: with the alpha in the shader a translucent text's emoji drew opaque — a
    //  color glyph ignores the shader. The DOM fades it with the text.)
    const { ck, shaders } = kit();
    const alphas: unknown[] = [];
    for (const color of [
      Float32Array.of(1, 1, 1, 0.5),
      Float32Array.of(1, 1, 1, 0),
    ])
      withTextInk(ck, color, (fg) => {
        alphas.push(
          (fg as unknown as Record<string, ReturnType<typeof vi.fn>>).setAlphaf!
            .mock.lastCall?.[0],
        );
      });
    expect(alphas).toEqual([0.5, 0]);
    expect(shaders).toHaveLength(1);
    expect(shaders[0]!.uniforms).toEqual([1, 1, 1]);
    destroyAllSkiaCaches();
  });

  it("a color's shader is kept — one a color, released with the Skia caches", () => {
    const { ck, shaders, effect } = kit();
    const white = Float32Array.of(1, 1, 1, 1);
    const dark = Float32Array.of(0.25, 0.25, 0.25, 1);
    for (const color of [white, white, dark, white])
      withTextInk(ck, color, () => {});
    expect(shaders.map((shader) => shader.uniforms[0])).toEqual([1, 0.25]);
    destroyAllSkiaCaches();
    expect(
      shaders.every((shader) => shader.delete.mock.calls.length === 1),
    ).toBe(true);
    expect(effect.delete).toHaveBeenCalledTimes(1);
  });

  it("a CanvasKit without runtime effects keeps the color on the text style", () => {
    const { ck } = kit(false);
    const push = vi.fn();
    expect(withTextInk(ck, Float32Array.of(0, 0, 0, 1), push)).toBe(false);
    expect(push).not.toHaveBeenCalled();
    destroyAllSkiaCaches();
  });

  it("the paragraph's text styles are pushed through it (the renderer needs CanvasKit — its wiring)", () => {
    const source = readFileSync(
      resolve(__dirname, "../nodeRendererText.ts"),
      "utf8",
    );
    const paint = source.slice(source.indexOf("const pushRun = ("));
    expect(paint).toContain("withTextInk(ck, run?.color ?? node.text!.color");
    // the main builder and every rebuilt one (small caps · runs · the ellipsis' · the word re-break)
    expect(paint.match(/pushRun\(/g)!.length).toBeGreaterThanOrEqual(6);
    // (a bare style only where this CanvasKit has no runtime effects)
    expect(paint.match(/\.pushStyle\(/g)!.length).toBe(1);
    // a token's label (its own paragraph, drawn inside its chip) takes the same ink
    const chip = source.slice(
      source.indexOf("const chipTextParagraph = ("),
      source.indexOf("const pushRun = ("),
    );
    expect(chip).toContain("withTextInk(ck, style.color, (fg, bg) =>");
    expect(chip.match(/\.pushStyle\(/g)!.length).toBe(1);
  });
});
