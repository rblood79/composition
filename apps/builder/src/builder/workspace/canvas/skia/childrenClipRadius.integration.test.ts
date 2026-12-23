// @vitest-environment node

import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { CanvasKit } from "canvaskit-wasm";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import type { ComputedLayout } from "../layout/engines/LayoutEngine";
import type { CanvasSceneNode } from "../scene/canvasSceneNodeTypes";
import type { SkiaNodeData } from "./nodeRendererTypes";
import {
  buildRenderCommandStream,
  executeRenderCommands,
} from "./renderCommands";
import { clearSkiaRegistry, registerSkiaNode } from "./useSkiaNode";

/**
 * CSS `overflow` other than `visible` clips the children to the box's rounded padding box — a Card's
 * preview image drew square corners over the Card's round ones (2026-12-23). The child covers the
 * whole 100×80 parent, so what the clip leaves out is the white surface.
 */
const require = createRequire(import.meta.url);
let ck: CanvasKit;
beforeAll(async () => {
  const bin = dirname(require.resolve("canvaskit-wasm/bin/canvaskit.js"));
  ck = await require(join(bin, "canvaskit.js"))({
    locateFile: (file: string) => join(bin, file),
  });
});
afterEach(() => clearSkiaRegistry());

const WIDTH = 100;
const HEIGHT = 80;
const RED = [255, 0, 0];
const WHITE = [255, 255, 255];

function draw(
  borderRadius: number | [number, number, number, number],
  parent: Partial<SkiaNodeData> = { clipChildren: true },
) {
  const layout = { x: 0, y: 0, width: WIDTH, height: HEIGHT } as ComputedLayout;
  const box = (fill: Float32Array, radius: typeof borderRadius) => ({
    type: "box" as const,
    ...layout,
    visible: true,
    box: { fillColor: fill, borderRadius: radius },
  });
  registerSkiaNode("parent", {
    ...box(Float32Array.of(0, 0, 0, 0), borderRadius),
    ...parent,
  } as SkiaNodeData);
  registerSkiaNode(
    "child",
    box(Float32Array.of(1, 0, 0, 1), 0) as SkiaNodeData,
  );
  const child = { id: "child", type: "Box", props: {} } as CanvasSceneNode;
  const stream = buildRenderCommandStream(
    ["parent"],
    new Map([["parent", [child]]]),
    new Map([
      ["parent", layout],
      ["child", layout],
    ]),
    {},
  );
  const surface = ck.MakeSurface(WIDTH, HEIGHT)!;
  try {
    const canvas = surface.getCanvas();
    canvas.clear(ck.WHITE);
    executeRenderCommands(
      ck,
      canvas,
      stream.commands,
      new DOMRectLike(0, 0, WIDTH, HEIGHT) as unknown as DOMRect,
    );
    surface.flush();
    const pixels = canvas.readPixels(0, 0, {
      width: WIDTH,
      height: HEIGHT,
      colorType: ck.ColorType.RGBA_8888,
      alphaType: ck.AlphaType.Unpremul,
      colorSpace: ck.ColorSpace.SRGB,
    })!;
    const at = (x: number, y: number) => {
      const offset = (y * WIDTH + x) * 4;
      return [...pixels.slice(offset, offset + 3)];
    };
    return { at, hit: stream.hitBoundsMap.get("child") };
  } finally {
    surface.delete();
  }
}

class DOMRectLike {
  constructor(
    readonly x: number,
    readonly y: number,
    readonly width: number,
    readonly height: number,
  ) {}
}

const corners = [
  [1, 1],
  [WIDTH - 2, 1],
  [WIDTH - 2, HEIGHT - 2],
  [1, HEIGHT - 2],
] as const;

describe("children clip — the box's rounded padding box", () => {
  it("cuts the children at every rounded corner", () => {
    const { at, hit } = draw(20);
    for (const [x, y] of corners) expect(at(x, y)).toEqual(WHITE);
    expect(at(50, 1)).toEqual(RED);
    expect(at(1, 40)).toEqual(RED);
    expect(at(50, 40)).toEqual(RED);
    // (Hit bounds stay the rect.)
    expect(hit).toEqual({ x: 0, y: 0, width: WIDTH, height: HEIGHT });
  });

  it("keeps square corners square, per corner", () => {
    const square = draw(0);
    for (const [x, y] of corners) expect(square.at(x, y)).toEqual(RED);
    const one = draw([20, 0, 0, 0]);
    expect(corners.map(([x, y]) => one.at(x, y))).toEqual([
      WHITE,
      RED,
      RED,
      RED,
    ]);
  });

  it("takes the border off the radius, and a border as wide as it leaves a square clip", () => {
    const inner = draw(20, { clipChildren: true, clipBorderInset: 10 });
    // Inside the border: a 10 px corner from (10, 10).
    expect(inner.at(11, 11)).toEqual(WHITE);
    expect(inner.at(14, 14)).toEqual(RED);
    expect(inner.at(5, 40)).toEqual(WHITE);
    const square = draw(10, { clipChildren: true, clipBorderInset: 10 });
    expect(square.at(11, 11)).toEqual(RED);
  });

  it("insets each side by its own border width", () => {
    const { at, hit } = draw(20, {
      clipChildren: true,
      clipBorderInset: [30, 4, 4, 4],
    });
    expect(at(50, 28)).toEqual(WHITE);
    expect(at(50, 32)).toEqual(RED);
    expect(at(6, 50)).toEqual(RED);
    expect(at(2, 50)).toEqual(WHITE);
    // The top border is wider than the radius: square inner corners there, round ones below.
    expect(at(5, 31)).toEqual(RED);
    expect(at(5, HEIGHT - 6)).toEqual(WHITE);
    expect(hit).toEqual({ x: 4, y: 30, width: 92, height: 46 });
  });

  it("scales an oversized radius as CSS does (a pill)", () => {
    const { at } = draw(999);
    expect(at(8, 8)).toEqual(WHITE);
    expect(at(1, 40)).toEqual(RED);
  });

  it("does not clip a box whose overflow is visible", () => {
    const { at } = draw(20, { clipChildren: false });
    for (const [x, y] of corners) expect(at(x, y)).toEqual(RED);
  });
});
