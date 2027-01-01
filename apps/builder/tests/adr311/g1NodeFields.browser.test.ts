/**
 * ADR-311 G1 — the node data the palette's samples do not use but a project's origins can (breakdown
 * §10.2): each as one node, drawn by the Canvas' executor and as SVG, compared as the palette is.
 * What has no vector form is refused by name.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { commands as browser } from "vitest/browser";
import type { Surface } from "canvaskit-wasm";
import { setBorderSnapRatio } from "@composition/rendering";
import type { SceneItem } from "@composition/rendering/illustrations/scene";
import { sceneToSvg } from "@composition/rendering/illustrations/svg";
import { commandScene } from "@/builder/illustrations/canvasIllustrationScene";
import { skiaFontManager } from "@/builder/workspace/canvas/skia/fontManager";
import { getCanvasKit } from "@/builder/workspace/canvas/skia/initCanvasKit";
import {
  buildRenderCommandStream,
  detachedNodeCommands,
  executeRenderCommands,
  withStillNodes,
} from "@/builder/workspace/canvas/skia/renderCommands";
import type { SkiaNodeData } from "@/builder/workspace/canvas/skia/nodeRendererTypes";
import { specShapesToSkia } from "@/builder/workspace/canvas/skia/specShapeConverter";
import { installFieldScene } from "../adr248-g3/fieldScene";
import {
  comparePixels,
  contactPng,
  rasterizeSvg,
  STROKE_RUN,
  type Raster,
} from "./pixels";

const SCALE = 2;
const SIDE = 200;
const ink = (hex: string, alpha = 1) =>
  Float32Array.of(
    ...[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255),
    alpha,
  );
const BLUE = ink("#3b63fb");
const RED = ink("#d73220");
const CLEAR = Float32Array.of(0, 0, 0, 0);

const node = (given: Partial<SkiaNodeData>): SkiaNodeData => ({
  type: "box",
  x: 0,
  y: 0,
  width: 120,
  height: 60,
  visible: true,
  ...given,
});
const box = (given: Partial<NonNullable<SkiaNodeData["box"]>>, rest = {}) =>
  node({ box: { fillColor: CLEAR, borderRadius: 0, ...given }, ...rest });
const bordered = (given: Partial<NonNullable<SkiaNodeData["box"]>>) =>
  box({
    fillColor: ink("#e5eaff"),
    strokeColor: BLUE,
    strokeWidth: 4,
    ...given,
  });
const path = (given: Partial<NonNullable<SkiaNodeData["path"]>>, rest = {}) =>
  node({
    type: "path",
    path: {
      d: "M10 50L40 10L70 40L110 15V50Z",
      offsetX: 0,
      offsetY: 0,
      strokeWidth: 0,
      ...given,
    },
    ...rest,
  });
const stops = { colors: [BLUE, RED], positions: [0, 1] };
const flat = {
  start: [0, 0] as [number, number],
  end: [120, 0] as [number, number],
  colors: Float32Array.of(...BLUE, ...RED.slice(0, 3), 0.2),
  positions: [0, 1],
};

/**
 * Pixels apart that are the two rasterizers' own (seen alike): CanvasKit's CPU surface cuts a clip
 * path that is turned with coarser antialiasing than Chrome's (the same path unturned agrees — "clip
 * ellipse"), and draws stripes by erasing what is between them.
 */
const KNOWN: Readonly<Record<string, { off: number; longest: number }>> = {
  "transform and clip": { off: 60, longest: 15 },
  "path pattern stripes": { off: 160, longest: 31 },
};

const CASES: Record<string, SkiaNodeData> = {
  "border dashed": bordered({ strokeStyle: "dashed" }),
  "border dashed round": bordered({ strokeStyle: "dashed", borderRadius: 12 }),
  "border dotted": bordered({ strokeStyle: "dotted" }),
  "border dotted 1px": bordered({ strokeStyle: "dotted", strokeWidth: 1 }),
  "border dotted round": bordered({ strokeStyle: "dotted", borderRadius: 12 }),
  "border double": bordered({ strokeStyle: "double", strokeWidth: 6 }),
  "border groove": bordered({ strokeStyle: "groove", borderRadius: 8 }),
  "border ridge": bordered({ strokeStyle: "ridge" }),
  "border inset": bordered({ strokeStyle: "inset" }),
  "border outset": bordered({ strokeStyle: "outset", borderRadius: 8 }),
  "border sides": bordered({
    strokeWidths: [2, 8, 0, 4],
    strokeWidth: 8,
    borderRadius: 14,
  }),
  "border sides dashed": bordered({
    strokeWidths: [2, 6, 4, 0],
    strokeWidth: 6,
    strokeStyle: "dashed",
  }),
  "border sides dotted round": bordered({
    strokeWidths: [4, 4, 0, 4],
    strokeWidth: 4,
    strokeStyle: "dotted",
    borderRadius: 14,
  }),
  "radii of corners": bordered({ borderRadius: [0, 10, 40, 60] }),
  outline: box({
    fillColor: BLUE,
    borderRadius: 10,
    outlineColor: RED,
    outlineWidth: 2,
    outlineOffset: 3,
  }),
  "partial border": node({
    type: "partial_border",
    partialBorder: {
      sides: { top: true, left: true },
      strokeColor: BLUE,
      strokeWidth: 3,
      borderRadius: [12, 12, 12, 12],
    },
  }),
  "fill layers": box({
    fillColor: BLUE,
    fill: { type: "color", rgba: [0.84, 0.2, 0.13, 0.4] },
    fillUnderlays: [
      { type: "color", rgba: [0.9, 0.9, 0.2, 1] },
      { type: "linear-gradient", start: [0, 0], end: [120, 60], ...stops },
    ],
    borderRadius: 8,
  }),
  "linear gradient to clear": box({
    fill: {
      type: "linear-gradient",
      start: [0, 0],
      end: [120, 0],
      colors: [BLUE, CLEAR],
      positions: [0, 1],
    },
  }),
  "linear gradient, color and alpha": box({
    fill: {
      type: "linear-gradient",
      start: [0, 0],
      end: [120, 0],
      colors: [BLUE, ink("#d73220", 0.2)],
      positions: [0.1, 0.9],
    },
  }),
  "linear gradient repeating": box({
    fill: {
      type: "linear-gradient",
      start: [0, 0],
      end: [40, 0],
      repeating: true,
      ...stops,
    },
  }),
  "linear gradient oklab": box({
    fill: {
      type: "linear-gradient",
      start: [0, 0],
      end: [120, 0],
      interpolation: "oklab",
      ...stops,
    },
  }),
  "radial gradient": box({
    fill: {
      type: "radial-gradient",
      center: [60, 30],
      startRadius: 0,
      endRadius: 60,
      matrix: Float32Array.of(1, 0, 0, 0, 0.5, 15, 0, 0, 1),
      ...stops,
    },
  }),
  "off the grid": box({ fillColor: BLUE, offGrid: true }),
  "box shadows": box({
    fillColor: ink("#ffffff"),
    borderRadius: 12,
    shadows: [
      {
        type: "drop-shadow",
        dx: 4,
        dy: 6,
        sigmaX: 5,
        sigmaY: 5,
        spread: 3,
        color: ink("#000000", 0.5),
        inner: false,
      },
    ],
  }),
  "inset shadow": box(
    { fillColor: ink("#e5eaff"), borderRadius: 12 },
    {
      effects: [
        {
          type: "drop-shadow",
          dx: 0,
          dy: 3,
          sigmaX: 3,
          sigmaY: 3,
          spread: 1,
          color: ink("#000000", 0.6),
          inner: true,
        },
      ],
    },
  ),
  "filter shadow": path(
    { fillColor: BLUE },
    {
      effects: [
        {
          type: "drop-shadow",
          dx: 5,
          dy: 5,
          sigmaX: 3,
          sigmaY: 3,
          color: ink("#000000", 0.6),
          inner: false,
        },
      ],
    },
  ),
  "layer blur": box(
    { fillColor: BLUE, borderRadius: 8 },
    { effects: [{ type: "layer-blur", sigma: 4 }] },
  ),
  "color matrix": box(
    { fillColor: BLUE },
    {
      effects: [
        { type: "opacity", value: 0.6 },
        {
          type: "color-matrix",
          matrix: Float32Array.of(
            ...[0.33, 0.33, 0.33, 0, 0],
            ...[0.33, 0.33, 0.33, 0, 0],
            ...[0.33, 0.33, 0.33, 0, 0],
            ...[0, 0, 0, 1, 0],
          ),
        },
      ],
    },
  ),
  "mask alpha": box(
    { fillColor: BLUE },
    {
      maskImage: {
        type: "gradient",
        mode: "alpha",
        gradient: {
          type: "linear-gradient",
          start: [0, 0],
          end: [120, 0],
          colors: [ink("#000000"), CLEAR],
          positions: [0, 1],
        },
      },
    },
  ),
  "transform and clip": box(
    { fillColor: BLUE },
    {
      transform: Float32Array.of(0.8, -0.5, 20, 0.5, 0.8, -10, 0, 0, 1),
      clipPath: { type: "ellipse", rx: 50, ry: 25, cx: 60, cy: 30 },
    },
  ),
  transform: box(
    { fillColor: BLUE },
    { transform: Float32Array.of(0.8, -0.5, 20, 0.5, 0.8, -10, 0, 0, 1) },
  ),
  "clip ellipse": box(
    { fillColor: BLUE },
    { clipPath: { type: "ellipse", rx: 50, ry: 25, cx: 60, cy: 30 } },
  ),
  "clip ring": node({
    height: 120,
    box: { fillColor: BLUE, borderRadius: 0 },
    clipPath: { type: "ring", cx: 60, cy: 60, outer: 60, inner: 45 },
  }),
  "clip polygon": box(
    { fillColor: BLUE },
    {
      clipPath: {
        type: "polygon",
        points: [
          { x: 0, y: 60 },
          { x: 60, y: 0 },
          { x: 120, y: 60 },
        ],
      },
    },
  ),
  "path stroke gradient": path({
    strokeColor: BLUE,
    strokeWidth: 6,
    strokeGradient: flat,
    strokeJoin: "round",
  }),
  "path glow": path({
    fillColor: BLUE,
    glow: { sigma: 5, dx: 4, dy: 6, opacity: 0.6 },
  }),
  "path clip, fade": path({
    fillGradient: flat,
    clip: { x: 20, y: 5, width: 80, height: 45, radius: 10 },
    fade: { start: [20, 0], end: [100, 0], alphas: [0, 1], positions: [0, 1] },
  }),
  ...Object.fromEntries(
    (
      [
        "stripes",
        "lines",
        "dots",
        "grid",
        "checks",
        "crosses",
        "waves",
        "dashes",
      ] as const
    ).map((pattern) => [
      `path pattern ${pattern}`,
      path({ fillColor: BLUE, fillPattern: pattern }),
    ]),
  ),
  arc: box(
    {},
    {
      arc: {
        cx: 60,
        cy: 30,
        radius: 24,
        startAngle: -90,
        sweepAngle: 250,
        strokeColor: BLUE,
        strokeWidth: 6,
        strokeCap: "round",
      },
    },
  ),
};

let surface: Surface;
function canvasRaster(node: SkiaNodeData): Raster {
  const ck = getCanvasKit();
  const canvas = surface.getCanvas();
  canvas.clear(ck.TRANSPARENT);
  canvas.save();
  canvas.scale(SCALE, SCALE);
  executeRenderCommands(
    ck,
    canvas,
    placed(node),
    new DOMRect(-1e4, -1e4, 2e4, 2e4),
  );
  canvas.restore();
  surface.flush();
  const image = surface.makeImageSnapshot();
  const size = SIDE * SCALE;
  const data = image.readPixels(0, 0, {
    width: size,
    height: size,
    colorType: ck.ColorType.RGBA_8888,
    alphaType: ck.AlphaType.Premul,
    colorSpace: ck.ColorSpace.SRGB,
  }) as Uint8Array;
  image.delete();
  return { width: size, height: size, data };
}
/** (In a parent, so that it stands clear of the edge.) */
const placed = (own: SkiaNodeData) =>
  detachedNodeCommands(own, {
    parent: node({ type: "container", width: SIDE, height: SIDE }),
    x: 40,
    y: 50,
  });
const sceneOf = (own: SkiaNodeData) =>
  commandScene(placed(own), {
    ck: getCanvasKit(),
    fontMgr: skiaFontManager.getFontMgr()!,
  });

beforeAll(async () => {
  await installFieldScene();
  setBorderSnapRatio(SCALE);
  surface = getCanvasKit().MakeSurface(SIDE * SCALE, SIDE * SCALE)!;
}, 120_000);

describe("ADR-311 G1 — node fields the palette does not use", () => {
  it.each(Object.entries(CASES))("%s", async (name, given) => {
    const size = SIDE * SCALE;
    const svg = sceneToSvg(sceneOf(given), {
      viewBox: [0, 0, SIDE, SIDE],
      width: size,
      height: size,
      idPrefix: "f",
    });
    const canvas = canvasRaster(given);
    const drawn = await rasterizeSvg(svg, size, size);
    const { mask, ...result } = comparePixels(canvas, drawn, SCALE);
    if (result.off)
      await browser.writeFile(
        `../../.agent/runs/adr311-g1/fields/${name.replace(/\W+/g, "-")}.png`,
        await contactPng(canvas, drawn, mask),
        "base64",
      );
    expect(result.ink).toBeGreaterThan(500);
    const known = KNOWN[name];
    if (known) {
      expect.soft(result.off).toBeLessThanOrEqual(known.off);
      expect.soft(result.longest).toBeLessThanOrEqual(known.longest);
    } else {
      expect.soft(result.longest).toBeLessThan(STROKE_RUN);
      expect.soft(result.share).toBeLessThanOrEqual(0.001);
    }
  });

  it("a group of shapes keeps the part it is (a Gantt's links: no palette sample has one)", () => {
    const cell = specShapesToSkia(
      [
        {
          type: "container",
          x: 0,
          y: 0,
          width: 100,
          height: 40,
          clip: true,
          part: "link",
          children: [
            {
              type: "line",
              x1: 0,
              y1: 10,
              x2: 90,
              y2: 10,
              stroke: "#3b63fb",
              strokeWidth: 2,
            },
          ],
        },
      ],
      "light",
      120,
      60,
      "cell",
    );
    const stream = withStillNodes(
      () => cell,
      () =>
        buildRenderCommandStream(
          ["cell"],
          new Map(),
          new Map([["cell", { x: 0, y: 0, width: 120, height: 60 } as never]]),
          {},
          undefined,
          { syncSpatialIndexSnapshot: false, publishBoundsSnapshot: false },
        ),
    );
    const named: SceneItem[] = [];
    const visit = (item: SceneItem) => {
      if (item.part) named.push(item);
      if (item.kind === "group") item.children.forEach(visit);
    };
    commandScene(stream.commands, {
      ck: getCanvasKit(),
      fontMgr: skiaFontManager.getFontMgr()!,
    }).forEach(visit);
    expect(named).toMatchObject([
      { kind: "group", part: "link", clip: { kind: "rect" } },
    ]);
    expect(JSON.stringify(named)).toContain('"kind":"line"');
  });

  it("a picture is its place, never its pixels", () => {
    const items = sceneOf(
      node({
        type: "image",
        box: { fillColor: ink("#eeeeee"), borderRadius: 8 },
        image: {
          src: "https://example.test/secret.png",
          bitmap: null,
          naturalWidth: 10,
          naturalHeight: 10,
          contentX: 0,
          contentY: 0,
          contentWidth: 120,
          contentHeight: 60,
        },
      }),
    );
    const text = JSON.stringify(items);
    expect(text).toContain('"role":"media"');
    expect(text).not.toContain("example.test");
  });

  it.each([
    [
      "mesh gradient",
      box({
        fill: {
          type: "mesh-gradient",
          rows: 2,
          columns: 2,
          colors: [BLUE, RED, RED, BLUE],
          width: 120,
          height: 60,
        },
      }),
      /FILL_UNSUPPORTED:mesh-gradient/,
    ],
    [
      "image mask",
      box(
        { fillColor: BLUE },
        { maskImage: { type: "image", imageUrl: "x.png", mode: "alpha" } },
      ),
      /MASK_UNSUPPORTED:image/,
    ],
    [
      "unknown node",
      node({ type: "hologram" as never }),
      /NODE_UNSUPPORTED:hologram/,
    ],
  ] as const)("refuses: %s", (_name, given, message) => {
    expect(() => sceneOf(given)).toThrow(message);
  });
});
