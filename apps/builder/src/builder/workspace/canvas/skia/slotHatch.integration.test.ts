// @vitest-environment jsdom
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { CanvasKit } from "canvaskit-wasm";
import { afterEach, beforeAll, it, expect, vi } from "vitest";
import { renderSlotHatchPattern } from "./slotMarkerRenderer";
import { destroyAllSkiaCaches } from "./disposable";
import { drawDiagonalHatch, HATCH_ALPHA } from "./hatchPattern";
import { getSemanticOverlayColor } from "./semanticOverlayColors";
let ck: CanvasKit;
beforeAll(async () => {
  const require = createRequire(import.meta.url);
  const bin = dirname(require.resolve("canvaskit-wasm/bin/canvaskit.js"));
  ck = await require(join(bin, "canvaskit.js"))({
    locateFile: (name: string) => join(bin, name),
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  destroyAllSkiaCaches();
});

it("reuses a tile across slots, pan and zoom and releases it at teardown", () => {
  const surface = ck.MakeSurface(160, 100)!;
  const c = surface.getCanvas();
  const tile = vi.spyOn(c, "makeSurface");
  const path = vi.spyOn(c, "drawPath");
  try {
    for (const zoom of [1, 0.45, 0.35]) {
      c.save();
      c.scale(zoom, zoom);
      for (let x = 0; x < 120; x += 40)
        renderSlotHatchPattern(
          ck,
          c,
          { x, y: 4, width: 36, height: 48 },
          zoom,
          "instance",
        );
      c.restore();
    }
    expect(path).not.toHaveBeenCalled();
    expect(tile).toHaveBeenCalledTimes(1);
    const box = { x: 0, y: 0, width: 50, height: 60 };
    renderSlotHatchPattern(ck, c, box, 1, "origin", false);
    expect(tile).toHaveBeenCalledTimes(1);
    renderSlotHatchPattern(ck, c, box, 1, "origin");
    expect(tile).toHaveBeenCalledTimes(2);
    destroyAllSkiaCaches();
    renderSlotHatchPattern(ck, c, box, 1, "origin");
    expect(tile).toHaveBeenCalledTimes(3);
  } finally {
    surface.dispose();
  }
});

it("falls back to the original pattern if the canvas cannot allocate a tile", () => {
  const surface = ck.MakeSurface(96, 96)!;
  try {
    const c = surface.getCanvas();
    vi.spyOn(c, "makeSurface").mockReturnValueOnce(null);
    const path = vi.spyOn(c, "drawPath");
    const box = { x: 4, y: 4, width: 80, height: 80 };
    renderSlotHatchPattern(ck, c, box, 1, "origin");
    expect(path).toHaveBeenCalledTimes(1);
    renderSlotHatchPattern(ck, c, box, 1, "origin");
    expect(path).toHaveBeenCalledTimes(1);
  } finally {
    surface.dispose();
  }
});

it("keeps the original clip and canvas transform and skips filled slots", () => {
  const surface = ck.MakeSurface(128, 128)!;
  try {
    const c = surface.getCanvas();
    c.clear(ck.TRANSPARENT);
    c.translate(1, 3);
    c.clipRect(ck.XYWHRect(0, 0, 64, 128), ck.ClipOp.Intersect, false);
    const before = c.getTotalMatrix();
    const box = { x: 0, y: 0, width: 120, height: 64 };
    renderSlotHatchPattern(ck, c, box, 1, "instance");
    renderSlotHatchPattern(
      ck,
      c,
      { ...box, y: 70, height: 40 },
      1,
      "instance",
      false,
    );
    expect(c.getTotalMatrix()).toEqual(before);
    const rgba = c.readPixels(0, 0, {
      width: 128,
      height: 128,
      colorType: ck.ColorType.RGBA_8888,
      alphaType: ck.AlphaType.Premul,
      colorSpace: ck.ColorSpace.SRGB,
    }) as Uint8Array;
    const alpha = (x: number, y: number) => rgba[(y * 128 + x) * 4 + 3];
    expect(alpha(17, 19)).toBeGreaterThan(0);
    expect(alpha(81, 19)).toBe(0);
    expect(alpha(17, 89)).toBe(0);
    expect(alpha(17, 73)).toBeGreaterThan(0);
  } finally {
    surface.dispose();
  }
});

it.each([
  [1, 1, 96],
  [2, 0.45, 130],
  [2, 1, 3500],
  [2, 1.25, 2920],
])(
  "keeps the diagonal phase, coverage and clip at DPR %i zoom %f width %i",
  (dpr, zoom, width) => {
    const pixels = (tile: boolean) => {
      const surface = ck.MakeSurface(128, 128)!;
      try {
        const c = surface.getCanvas();
        c.clear(ck.TRANSPARENT);
        c.scale(dpr * zoom, dpr * zoom);
        const bounds = { x: 0, y: 0, width, height: 80 };
        if (tile) renderSlotHatchPattern(ck, c, bounds, zoom, "origin");
        else
          drawDiagonalHatch(
            ck,
            c,
            bounds,
            getSemanticOverlayColor(ck, "origin", HATCH_ALPHA),
            zoom,
          );
        return c.readPixels(0, 0, {
          width: 128,
          height: 128,
          colorType: ck.ColorType.RGBA_8888,
          alphaType: ck.AlphaType.Premul,
          colorSpace: ck.ColorSpace.SRGB,
        }) as Uint8Array;
      } finally {
        surface.dispose();
      }
    };
    const before = pixels(false),
      after = pixels(true);
    let diff = 0,
      coverage = 0,
      reference = 0;
    for (let y = 8; y < 64; y++)
      for (let x = 8; x < 88; x++) {
        const i = (y * 128 + x) * 4 + 3;
        diff += Math.abs(before[i] - after[i]);
        coverage += after[i];
        reference += before[i];
      }
    expect(reference).toBeGreaterThan(0);
    expect(Math.abs(coverage / reference - 1)).toBeLessThan(0.06);
    expect(diff / (80 * 56)).toBeLessThan(4);
    if (width < 200) expect(after[(122 * 128 + 20) * 4 + 3]).toBe(0);
  },
);
