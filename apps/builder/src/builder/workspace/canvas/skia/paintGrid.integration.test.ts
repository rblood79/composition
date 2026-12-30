// @vitest-environment node

import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { CanvasKit } from "canvaskit-wasm";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { setBorderSnapRatio } from "@composition/rendering";
import type { ComputedLayout } from "../layout/engines/LayoutEngine";
import type { CanvasSceneNode } from "../scene/canvasSceneNodeTypes";
import type { SkiaNodeData } from "./nodeRendererTypes";
import {
  clearNodePictureCache,
  getNodePictureCacheSize,
} from "./nodePictureCache";
import {
  buildRenderCommandStream,
  executeRenderCommands,
  isNodePictureWarmable,
  warmNodePicture,
} from "./renderCommands";
import { clearSkiaRegistry, registerSkiaNode } from "./useSkiaNode";

/**
 * A box at a fractional place is painted where Chrome paints it — on its page's device px grid
 * (`paintGrid.ts`): the executor adds the layout offsets up from the page root and the draw rounds
 * its edges there. Unsnapped, a box at y 7.25 on a 2x screen covered half of device row 14
 * (2026-12-24 — a device px off its Preview, with its edges spread over two).
 */
const require = createRequire(import.meta.url);
let ck: CanvasKit;
beforeAll(async () => {
  const bin = dirname(require.resolve("canvaskit-wasm/bin/canvaskit.js"));
  ck = await require(join(bin, "canvaskit.js"))({
    locateFile: (file: string) => join(bin, file),
  });
});
afterEach(() => {
  clearSkiaRegistry();
  clearNodePictureCache();
  setBorderSnapRatio(undefined);
});

const RATIO = 2;
const WIDTH = 120;
const HEIGHT = 120;
const RED = [255, 0, 0];
const WHITE = [255, 255, 255];
const box = (
  rect: { x: number; y: number; width: number; height: number },
  fill: [number, number, number, number],
  patch: Partial<SkiaNodeData> = {},
): SkiaNodeData => ({
  type: "box",
  ...rect,
  visible: true,
  box: { fillColor: Float32Array.of(...fill), borderRadius: 0 },
  ...patch,
});

interface Placed {
  id: string;
  rect: { x: number; y: number; width: number; height: number };
  children?: Placed[];
  patch?: Partial<SkiaNodeData>;
}

/** The scene's stream of a page (40 × 40 css px, at 3.3 · 5.7 in the scene) and what is in it. */
function streamOf(children: Placed[]) {
  const layouts = new Map<string, ComputedLayout>();
  const kids = new Map<string, CanvasSceneNode[]>();
  const add = (node: Placed, fill: [number, number, number, number]) => {
    registerSkiaNode(node.id, box(node.rect, fill, node.patch));
    layouts.set(node.id, node.rect as ComputedLayout);
    if (node.children?.length) {
      kids.set(
        node.id,
        node.children.map(
          (child) =>
            ({ id: child.id, type: "Box", props: {} }) as CanvasSceneNode,
        ),
      );
      for (const child of node.children)
        add(child, child.children ? [0, 0, 0, 0] : [1, 0, 0, 1]);
    }
  };
  add(
    { id: "page", rect: { x: 0, y: 0, width: 40, height: 40 }, children },
    [0, 0, 0, 0],
  );
  return buildRenderCommandStream(["page"], kids, layouts, {});
}

/** The stream drawn on a 2x surface: a device px's color. */
function pixelsOf(
  stream: ReturnType<typeof streamOf>,
  { pictures = false } = {},
) {
  const surface = ck.MakeSurface(WIDTH, HEIGHT)!;
  try {
    const canvas = surface.getCanvas();
    canvas.clear(ck.WHITE);
    canvas.scale(RATIO, RATIO);
    executeRenderCommands(
      ck,
      canvas,
      stream.commands,
      { x: 0, y: 0, width: WIDTH, height: HEIGHT } as DOMRect,
      undefined,
      pictures ? stream.selfSpans : undefined,
    );
    surface.flush();
    const pixels = canvas.readPixels(0, 0, {
      width: WIDTH,
      height: HEIGHT,
      colorType: ck.ColorType.RGBA_8888,
      alphaType: ck.AlphaType.Unpremul,
      colorSpace: ck.ColorSpace.SRGB,
    })!;
    return (x: number, y: number) => {
      const offset = (y * WIDTH + x) * 4;
      return [...pixels.slice(offset, offset + 3)];
    };
  } finally {
    surface.delete();
  }
}

describe("a box at a fractional place — the page's device px grid", () => {
  it("its edges are whole device px: 7.25 → 7.5, 17.25 → 17.5 at 2x", () => {
    setBorderSnapRatio(RATIO);
    const at = pixelsOf(
      streamOf([
        { id: "a", rect: { x: 4.25, y: 7.25, width: 10.3, height: 10 } },
      ]),
    );
    // rows: 14.5 → 15 … 34.5 → 35; columns: 8.5 → 9 … 29.1 → 29
    expect(at(15, 14)).toEqual(WHITE);
    expect(at(15, 15)).toEqual(RED);
    expect(at(15, 34)).toEqual(RED);
    expect(at(15, 35)).toEqual(WHITE);
    expect(at(8, 20)).toEqual(WHITE);
    expect(at(9, 20)).toEqual(RED);
    expect(at(28, 20)).toEqual(RED);
    expect(at(29, 20)).toEqual(WHITE);
  });

  it("the place rounded is the page's: a box 6.25 into a parent at 7.25 starts at 13.5", () => {
    setBorderSnapRatio(RATIO);
    const at = pixelsOf(
      streamOf([
        {
          id: "parent",
          rect: { x: 0, y: 7.25, width: 30, height: 30 },
          children: [
            { id: "leaf", rect: { x: 2, y: 6.25, width: 10, height: 4 } },
          ],
        },
      ]),
    );
    // 13.5 → 27 device px (the two rounded apart: 15 + 13 = 28)
    expect(at(10, 26)).toEqual(WHITE);
    expect(at(10, 27)).toEqual(RED);
    expect(at(10, 34)).toEqual(RED);
    expect(at(10, 35)).toEqual(WHITE);
  });

  it("a layer of its own rounds its origin and starts again: 6.3 into one at 7.3 starts at 14", () => {
    setBorderSnapRatio(RATIO);
    const stream = streamOf([
      {
        id: "layer",
        rect: { x: 0, y: 7.3, width: 30, height: 30 },
        patch: { ownLayer: true },
        children: [
          { id: "leaf", rect: { x: 2, y: 6.3, width: 10, height: 4 } },
        ],
      },
    ]);
    const at = pixelsOf(stream, { pictures: true });
    // 7.3 → 7.5, 7.5 + 6.3 = 13.8 → 28 device px (carried on: 13.6 → 27)
    expect(at(10, 27)).toEqual(WHITE);
    expect(at(10, 28)).toEqual(RED);
    // (…and the picture recorded ahead of the frame stands on the same grid)
    expect(isNodePictureWarmable(stream, "leaf")).toBe(false);
  });

  it("the page's own place in the scene is not part of it — the grid starts at the page root", () => {
    setBorderSnapRatio(RATIO);
    const stream = streamOf([
      { id: "a", rect: { x: 4, y: 7.25, width: 10, height: 10 } },
    ]);
    const [root] = stream.commands;
    expect(root).toMatchObject({ elementId: "page", grid: "root" });
    // (the same box under a page moved by a fraction is the same picture: its place in the page)
    const moved = buildRenderCommandStream(
      ["page"],
      new Map([["page", [{ id: "a", type: "Box", props: {} } as never]]]),
      new Map([
        ["page", { x: 3.3, y: 5.7, width: 40, height: 40 } as ComputedLayout],
        ["a", { x: 4, y: 7.25, width: 10, height: 10 } as ComputedLayout],
      ]),
      {},
    );
    pixelsOf(stream, { pictures: true });
    const recorded = getNodePictureCacheSize();
    pixelsOf(moved, { pictures: true });
    expect(getNodePictureCacheSize()).toBe(recorded);
    // (…the picture the frame keeps is the one a record before the frame would ask for)
    expect(isNodePictureWarmable(moved, "a")).toBe(false);
  });

  it("a line on one side of a fractional box (a Table's column line) stands on whole device px", () => {
    setBorderSnapRatio(RATIO);
    const at = pixelsOf(
      streamOf([
        {
          id: "column",
          rect: { x: 4, y: 4, width: 20.33, height: 10 },
          patch: {
            box: {
              fillColor: Float32Array.of(0, 0, 0, 0),
              borderRadius: 0,
              strokeColor: Float32Array.of(1, 0, 0, 1),
              strokeWidth: 1,
              strokeWidths: [0, 1, 0, 0],
              strokeStyle: "solid",
            },
          },
        },
      ]),
    );
    // Its right edge 24.33 → 48.66 device px → 49: the 1 css px line is device columns 47 · 48, whole.
    expect([46, 47, 48, 49].map((x) => at(x, 16))).toEqual([
      WHITE,
      RED,
      RED,
      WHITE,
    ]);
  });

  it("no ratio to snap to: the box as it lay (a realm that never sets one)", () => {
    const at = pixelsOf(
      streamOf([{ id: "a", rect: { x: 4, y: 7.25, width: 10, height: 10 } }]),
    );
    // half of device row 14 is covered
    const [r, g] = at(15, 14);
    expect(r).toBe(255);
    expect(g).toBeGreaterThan(100);
    expect(g).toBeLessThan(160);
  });

  it("under a transform nothing is known of the page: the box as it lay", () => {
    setBorderSnapRatio(RATIO);
    const at = pixelsOf(
      streamOf([
        {
          id: "a",
          rect: { x: 4, y: 7.25, width: 10, height: 10 },
          patch: { transform: Float32Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1) },
        },
      ]),
    );
    const [, g] = at(15, 14);
    expect(g).toBeGreaterThan(100);
    expect(g).toBeLessThan(160);
  });
});

describe("a node's picture — keyed by its place's phase", () => {
  it("replayed from its picture, the box is where the direct draw puts it", () => {
    setBorderSnapRatio(RATIO);
    const stream = streamOf([
      { id: "a", rect: { x: 4.25, y: 7.25, width: 10.3, height: 10 } },
    ]);
    const direct = pixelsOf(stream);
    const first = pixelsOf(stream, { pictures: true });
    const replay = pixelsOf(stream, { pictures: true });
    for (const [x, y] of [
      [15, 14],
      [15, 15],
      [15, 34],
      [15, 35],
      [8, 20],
      [9, 20],
      [28, 20],
      [29, 20],
    ]) {
      expect(first(x, y), `${x},${y}`).toEqual(direct(x, y));
      expect(replay(x, y), `${x},${y}`).toEqual(direct(x, y));
    }
  });

  it("a picture recorded at another phase is not replayed: the node moved by a fraction", () => {
    setBorderSnapRatio(RATIO);
    const at0 = streamOf([
      { id: "a", rect: { x: 4, y: 7, width: 10.3, height: 10 } },
    ]);
    pixelsOf(at0, { pictures: true });
    // the same node data (identity is the picture's key) at a fractional place
    const data = at0.commands.find(
      (command) => (command as { elementId?: string }).elementId === "a",
    );
    expect(data).toBeDefined();
    const moved = buildRenderCommandStream(
      ["page"],
      new Map([["page", [{ id: "a", type: "Box", props: {} } as never]]]),
      new Map([
        ["page", { x: 0, y: 0, width: 40, height: 40 } as ComputedLayout],
        ["a", { x: 4, y: 7.25, width: 10.3, height: 10 } as ComputedLayout],
      ]),
      {},
    );
    const at = pixelsOf(moved, { pictures: true });
    expect(at(15, 14)).toEqual(WHITE);
    expect(at(15, 15)).toEqual(RED);
    expect(at(15, 34)).toEqual(RED);
    expect(at(15, 35)).toEqual(WHITE);
  });

  it("a record made before its frame takes the key the frame asks for", () => {
    setBorderSnapRatio(RATIO);
    const stream = streamOf([
      {
        id: "parent",
        rect: { x: 0, y: 7.25, width: 30, height: 30 },
        children: [
          { id: "leaf", rect: { x: 2, y: 6.25, width: 10, height: 4 } },
        ],
      },
    ]);
    expect(warmNodePicture(ck, stream, "leaf", null as never)).toBe(true);
    const warmed = getNodePictureCacheSize();
    const at = pixelsOf(stream, { pictures: true });
    // the frame replays the leaf's picture (the page · parent are empty paints of their own)
    expect(getNodePictureCacheSize()).toBe(warmed + 2);
    expect(warmNodePicture(ck, stream, "leaf", null as never)).toBe(false);
    expect(at(10, 26)).toEqual(WHITE);
    expect(at(10, 27)).toEqual(RED);
  });
});

describe("a box that clips its children — the clip on the page's grid too", () => {
  /** A 1px blue border, its children cut inside it; a red child larger than the box. */
  const clipped = (y: number) =>
    streamOf([
      {
        id: "scroller",
        rect: { x: 4, y, width: 20, height: 10 },
        patch: {
          clipChildren: true,
          clipBorderInset: 1,
          box: {
            fillColor: Float32Array.of(1, 1, 1, 1),
            borderRadius: 0,
            strokeColor: Float32Array.of(0, 0, 1, 1),
            strokeWidth: 1,
          },
        },
        children: [
          { id: "content", rect: { x: -10, y: -10, width: 60, height: 60 } },
        ],
      },
    ]);
  const BLUE = [0, 0, 255];

  it("at a fractional place the children are cut at the border's inner edge, not across it", () => {
    setBorderSnapRatio(RATIO);
    // the box: 10.25 → 10.5 (21 device px) … 20.25 → 20.5 (41); its border 2 device px
    const at = pixelsOf(clipped(10.25));
    expect(at(20, 20)).toEqual(WHITE);
    expect(at(20, 21)).toEqual(BLUE);
    expect(at(20, 22)).toEqual(BLUE);
    expect(at(20, 23)).toEqual(RED);
    expect(at(20, 38)).toEqual(RED);
    expect(at(20, 39)).toEqual(BLUE);
    expect(at(20, 40)).toEqual(BLUE);
    expect(at(20, 41)).toEqual(WHITE);
  });

  it("at a whole place nothing moves", () => {
    setBorderSnapRatio(RATIO);
    const at = pixelsOf(clipped(10));
    expect(at(20, 19)).toEqual(WHITE);
    expect(at(20, 20)).toEqual(BLUE);
    expect(at(20, 21)).toEqual(BLUE);
    expect(at(20, 22)).toEqual(RED);
    expect(at(20, 37)).toEqual(RED);
    expect(at(20, 38)).toEqual(BLUE);
    expect(at(20, 39)).toEqual(BLUE);
    expect(at(20, 40)).toEqual(WHITE);
  });
});

describe("a tile that runs on through its neighbours' — drawn where it lies", () => {
  const BLUE = [0, 0, 255];
  /**
   * A box 10 css px tall at y 7.25, red over blue with the turn 4.9 px down its own height: at
   * 12.15 on the page (device 24.3 — row 24 is blue) where the box lies, at 12.4 (device 24.8 —
   * row 24 is red) once the box is put on the grid.
   */
  const tile = (offGrid: boolean) =>
    streamOf([
      {
        id: "tile",
        rect: { x: 4, y: 7.25, width: 20, height: 10 },
        patch: {
          box: {
            fillColor: Float32Array.of(0, 0, 0, 0),
            borderRadius: 0,
            fill: {
              type: "linear-gradient",
              start: [0, 0],
              end: [0, 10],
              colors: [
                Float32Array.of(1, 0, 0, 1),
                Float32Array.of(1, 0, 0, 1),
                Float32Array.of(0, 0, 1, 1),
                Float32Array.of(0, 0, 1, 1),
              ],
              positions: [0, 0.49, 0.49, 1],
            },
            ...(offGrid ? { offGrid: true } : {}),
          },
        } as Partial<SkiaNodeData>,
      },
    ]);

  it("off the grid its tile starts where the box lies: the turn is above device row 24", () => {
    setBorderSnapRatio(RATIO);
    const at = pixelsOf(tile(true));
    expect(at(20, 23)).toEqual(RED);
    expect(at(20, 24)).toEqual(BLUE);
    // …and it fills past its box by the grid's reach (the clip box it stands in is on the grid)
    expect(at(20, 14)).toEqual(RED);
  });

  it("the same box on the grid starts at device row 15 — its fill with it, the turn below row 24", () => {
    setBorderSnapRatio(RATIO);
    const at = pixelsOf(tile(false));
    expect(at(20, 14)).toEqual(WHITE);
    expect(at(20, 15)).toEqual(RED);
    expect(at(20, 24)).toEqual(RED);
    expect(at(20, 25)).toEqual(BLUE);
  });
});

describe("a clip box of shapes — on the page's grid, with the tile it holds", () => {
  /**
   * An element at a fractional place with a clip box in it (a shape container's `clip`) holding a
   * red tile off the grid — an off day's hatch in a Gantt cell.
   */
  const cell = (y: number) =>
    streamOf([
      {
        id: "cell",
        rect: { x: 4, y, width: 20, height: 10 },
        patch: {
          box: { fillColor: Float32Array.of(0, 0, 0, 0), borderRadius: 0 },
          children: [
            {
              type: "container",
              x: 2,
              y: 0,
              width: 10,
              height: 10,
              visible: true,
              clipPath: {
                type: "inset",
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                borderRadius: 0,
                box: true,
              },
              children: [
                {
                  type: "box",
                  x: 0,
                  y: 0,
                  width: 10,
                  height: 10,
                  visible: true,
                  box: {
                    fillColor: Float32Array.of(1, 0, 0, 1),
                    borderRadius: 0,
                    offGrid: true,
                  },
                },
              ],
            },
          ],
        } as Partial<SkiaNodeData>,
      },
    ]);

  it("at a fractional place the clip is whole device px and the tile fills it to the edge", () => {
    setBorderSnapRatio(RATIO);
    // the clip box: y 7.25 → 7.5 (device 15) … 17.25 → 17.5 (35); x 6 → device 12 … 32
    const at = pixelsOf(cell(7.25));
    expect(at(20, 14)).toEqual(WHITE);
    expect(at(20, 15)).toEqual(RED);
    expect(at(20, 34)).toEqual(RED);
    expect(at(20, 35)).toEqual(WHITE);
    expect(at(11, 20)).toEqual(WHITE);
    expect(at(12, 20)).toEqual(RED);
    expect(at(31, 20)).toEqual(RED);
    expect(at(32, 20)).toEqual(WHITE);
  });
});
