import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { Canvas, CanvasKit, Surface } from "canvaskit-wasm";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import {
  catalogOverlaySpecimenDraws,
  catalogOverlaySpecimens,
  GRID_CHILD_COUNTS,
} from "./catalogOverlaySpecimens";

/**
 * The idle shader prewarm draws the selection overlay too (2026-12-25: of the 24 GPU programs made
 * in the frame a component was first placed in, 15 were the overlay's). The scenes go through the
 * screen's own overlay (`catalogOverlayNode`), so what they prepare follows what a frame draws —
 * these tests hold what the scenes have to reach in it.
 */
const require = createRequire(import.meta.url);
let ck: CanvasKit;
beforeAll(async () => {
  const bin = dirname(require.resolve("canvaskit-wasm/bin/canvaskit.js"));
  ck = await require(join(bin, "canvaskit.js"))({
    locateFile: (file: string) => join(bin, file),
  });
});

/** A surface of 256 device px at DPR 2 — the prewarm's scratch surface. */
const PX = 256;
const DPR = 2;
const options = { dpr: DPR, extent: PX / DPR, fontMgr: () => undefined };

let surface: Surface | null = null;
afterEach(() => {
  surface?.delete();
  surface = null;
});
function canvasOf(): Canvas {
  surface = ck.MakeSurface(PX, PX)!;
  return surface.getCanvas();
}

/** The canvas with its calls counted (the draw goes on to the real one). */
function counted(canvas: Canvas) {
  const calls: { name: string; args: unknown[] }[] = [];
  const proxy = new Proxy(canvas, {
    get(target, name) {
      const value = target[name as keyof Canvas] as unknown;
      if (typeof value !== "function") return value;
      return (...args: unknown[]) => {
        calls.push({ name: String(name), args });
        return (value as (...a: unknown[]) => unknown).apply(target, args);
      };
    },
  });
  return { canvas: proxy, calls };
}

const painted = (canvas: Canvas): number => {
  const pixels = canvas.readPixels(0, 0, {
    width: PX,
    height: PX,
    colorType: ck.ColorType.RGBA_8888,
    alphaType: ck.AlphaType.Unpremul,
    colorSpace: ck.ColorSpace.SRGB,
  })!;
  let count = 0;
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i] !== 0) count += 1;
  return count;
};

describe("catalogOverlaySpecimens", () => {
  it("names each scene once and keeps its boxes inside the surface", () => {
    const scenes = catalogOverlaySpecimens(options);
    expect(new Set(scenes.map((scene) => scene.name)).size).toBe(scenes.length);
    for (const { name, inputs } of scenes) {
      const area = inputs.viewport!();
      for (const [id, box] of inputs.bounds()) {
        const inside =
          box.x >= area.x &&
          box.y >= area.y &&
          box.x + box.width <= area.x + area.width &&
          box.y + box.height <= area.y + area.height;
        expect(inside, `${name}: ${id}`).toBe(true);
      }
    }
  });

  it("draws every scene through the overlay and leaves the canvas as it was", () => {
    const scenes = catalogOverlaySpecimens(options);
    const draws = catalogOverlaySpecimenDraws(ck, options);
    expect(draws).toHaveLength(scenes.length);
    draws.forEach((draw, index) => {
      const canvas = canvasOf();
      const depth = canvas.getSaveCount();
      draw(canvas);
      expect(canvas.getSaveCount(), scenes[index]!.name).toBe(depth);
      expect(painted(canvas), scenes[index]!.name).toBeGreaterThan(0);
      surface!.delete();
      surface = null;
    });
  });

  it("cuts one, two … child boxes out of a grid's cell lines — a program each", () => {
    // (Skia computes up to four such cuts inside a program; past them it takes another way.)
    expect(GRID_CHILD_COUNTS).toEqual([1, 2, 3, 4, 6]);
    const scenes = catalogOverlaySpecimens(options);
    const draws = catalogOverlaySpecimenDraws(ck, options);
    for (const count of GRID_CHILD_COUNTS) {
      const index = scenes.findIndex((scene) => scene.name === `grid-${count}`);
      const { canvas, calls } = counted(canvasOf());
      draws[index]!(canvas);
      const cuts = calls.filter(
        (call) =>
          call.name === "clipRect" && call.args[1] === ck.ClipOp.Difference,
      );
      expect(cuts, `grid-${count}`).toHaveLength(count);
      // One cell's line runs past every child: a cut that misses the drawing is left out of its
      // program (a child in a cell of its own makes the one-cut program, however many there are).
      const { inputs } = scenes[index]!;
      const cells = inputs.gridCells!("grid");
      const children = inputs.childrenOf!("grid");
      expect(children).toHaveLength(count);
      const holdsAll = cells.some((cell) =>
        children.every((id) => {
          const box = inputs.bounds().get(id)!;
          return (
            box.x > cell.x &&
            box.y > cell.y &&
            box.x + box.width < cell.x + cell.width &&
            box.y + box.height < cell.y + cell.height
          );
        }),
      );
      expect(holdsAll, `grid-${count}`).toBe(true);
      surface!.delete();
      surface = null;
    }
  });

  it("holds a spacing handle on the owner's edge and one inside it, clipped to the owner", () => {
    const { inputs } = catalogOverlaySpecimens(options).find(
      (scene) => scene.name === "spacing",
    )!;
    const spacing = inputs.spacing!()!;
    const owner = inputs.bounds().get("owner")!;
    expect(spacing.clipRect).toEqual(owner);
    const padding = spacing.bands.filter((band) => band.kind === "padding");
    // (A side of no padding: its handle sits across the owner's edge — the clip cuts through it.)
    expect(padding.some((band) => band.value === 0)).toBe(true);
    expect(padding.some((band) => band.value > 0)).toBe(true);
    expect(spacing.bands.some((band) => band.kind === "gap")).toBe(true);
    // The hovered band is hatched.
    expect(spacing.bands.map((band) => band.id)).toContain(
      spacing.hoveredBandId,
    );
  });

  it("reaches the overlay's content marks: slots, rows left out, a filling page, a badge, the fold", () => {
    const scenes = new Map(
      catalogOverlaySpecimens(options).map((scene) => [
        scene.name,
        scene.inputs,
      ]),
    );
    const slots = scenes.get("slots")!.slots!();
    expect(slots.some((slot) => slot.empty && slot.box.height > 0)).toBe(true);
    expect(slots.some((slot) => !slot.empty)).toBe(true);
    // (A slot of no height is drawn as a band, cut to the room its clipping ancestor leaves.)
    expect(slots.some((slot) => slot.box.height === 0 && slot.room)).toBe(true);
    const content = scenes.get("content")!;
    expect(content.remainders!()).toHaveLength(1);
    expect(content.loadingPages!()).toHaveLength(1);
    expect(content.badges!()).toHaveLength(1);
    const pages = content.pageBorders!();
    const page = content.bounds().get(pages.roots[0]!)!;
    // (The fold is drawn where a page is taller than the screen.)
    expect(pages.fold).toBeLessThan(page.height);
  });
});
