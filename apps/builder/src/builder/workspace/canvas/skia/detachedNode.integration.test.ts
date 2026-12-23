// @vitest-environment node

import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { CanvasKit, FontMgr } from "canvaskit-wasm";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import type { ComputedLayout } from "../layout/engines/LayoutEngine";
import type { CanvasSceneNode } from "../scene/canvasSceneNodeTypes";
import type { SkiaNodeData } from "./nodeRendererTypes";
import {
  buildRenderCommandStream,
  detachedNodeCommands,
  drawDetachedNode,
  type RenderCommand,
} from "./renderCommands";
import { clearSkiaRegistry, registerSkiaNode } from "./useSkiaNode";

/**
 * The idle shader prewarm (`shaderPrewarm.ts`) draws nodes that are not in the scene. It has to go
 * through what a frame goes through — the same commands, the same executor — or the GPU programs it
 * makes are not the ones a frame needs (2026-12-23: the children clip became a rounded one, and a
 * prewarm that kept its own copy of the draw would have gone on preparing the square one).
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
const layout = { x: 0, y: 0, width: WIDTH, height: HEIGHT } as ComputedLayout;

const parent = (patch: Partial<SkiaNodeData> = {}): SkiaNodeData => ({
  type: "box",
  ...layout,
  visible: true,
  clipChildren: true,
  box: { fillColor: Float32Array.of(0, 0, 0, 0), borderRadius: 20 },
  ...patch,
});
const child = (patch: Partial<SkiaNodeData> = {}): SkiaNodeData => ({
  type: "box",
  ...layout,
  visible: true,
  box: { fillColor: Float32Array.of(1, 0, 0, 1), borderRadius: 0 },
  ...patch,
});

/** What the scene's stream holds for `node` as the child of `owner`. */
function sceneCommands(owner: SkiaNodeData, node: SkiaNodeData) {
  registerSkiaNode("parent", owner);
  registerSkiaNode("child", node);
  const stream = buildRenderCommandStream(
    ["parent"],
    new Map([
      ["parent", [{ id: "child", type: "Box", props: {} } as CanvasSceneNode]],
    ]),
    new Map([
      ["parent", layout],
      ["child", layout],
    ]),
    {},
  );
  return [...stream.commands];
}

/** Commands without what names the element or its node object (a detached node has no id). */
function shapeOf(commands: RenderCommand[]) {
  return commands.map((command) => {
    const {
      elementId: _id,
      ownerId: _owner,
      skiaData,
      ...rest
    } = command as RenderCommand & Record<string, unknown>;
    return skiaData
      ? {
          ...rest,
          drawn: { ...(skiaData as SkiaNodeData), elementId: undefined },
        }
      : rest;
  });
}

function pixelsOf(
  draw: (canvas: ReturnType<CanvasKit["MakeSurface"]>) => void,
) {
  const surface = ck.MakeSurface(WIDTH, HEIGHT)!;
  try {
    const canvas = surface.getCanvas();
    canvas.clear(ck.WHITE);
    draw(surface);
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

describe("a node drawn out of the scene", () => {
  it("is given the commands the scene gives the same node", () => {
    // (A container paints nothing itself: the parent of a detached node is only its clip.)
    const owner = parent({ type: "container", clipBorderInset: 2 });
    const node = child({
      blendMode: "multiply",
      effects: [
        {
          type: "drop-shadow",
          dx: 0,
          dy: 2,
          sigmaX: 4,
          sigmaY: 4,
          color: Float32Array.of(0, 0, 0, 0.2),
          inner: false,
        },
      ],
      paintHeight: 60,
    });
    const detached = detachedNodeCommands(node, { parent: owner, x: 0, y: 0 });
    expect(shapeOf(detached)).toEqual(shapeOf(sceneCommands(owner, node)));
  });

  it("is cut by its parent's rounded children clip, as in the scene", () => {
    const at = pixelsOf((surface) =>
      drawDetachedNode(
        ck,
        surface!.getCanvas(),
        child(),
        null as unknown as FontMgr,
        { parent: parent(), x: 0, y: 0 },
      ),
    );
    for (const [x, y] of [
      [1, 1],
      [WIDTH - 2, 1],
      [WIDTH - 2, HEIGHT - 2],
      [1, HEIGHT - 2],
    ])
      expect(at(x, y)).toEqual(WHITE);
    expect(at(50, 1)).toEqual(RED);
    expect(at(50, 40)).toEqual(RED);
  });

  it("is drawn at the origin whatever place its node holds", () => {
    const at = pixelsOf((surface) =>
      drawDetachedNode(
        ck,
        surface!.getCanvas(),
        child({ x: 4000, y: 900, width: 40, height: 30 }),
        null as unknown as FontMgr,
      ),
    );
    expect(at(10, 10)).toEqual(RED);
    expect(at(60, 10)).toEqual(WHITE);
    expect(at(10, 50)).toEqual(WHITE);
  });

  it("leaves the node's internal children to the caller", () => {
    const node = child({ children: [child({ width: 10, height: 10 })] });
    const draws = detachedNodeCommands(node).filter(
      (command) => "skiaData" in command,
    );
    expect(draws).toHaveLength(1);
  });
});
