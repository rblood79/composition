/**
 * ADR-311 G1 — each palette item's SVG against the Canvas' own drawing of it, words aside.
 *
 * - Canvas: `bindCatalogCanvas` and the command executor on a CPU surface at 2×, given no fonts (so
 *   the boxes of texts are drawn and their glyphs are not). It shares the node data and the command
 *   builder with the SVG and none of the drawing.
 * - SVG: the scene (`canvasIllustrationScene`) as it is — colors kept, nothing simplified — drawn by
 *   Chrome at the same size.
 * - Pass (ADR-311 G1): pixels with no like color within 1 device px in the other picture are at most
 *   0.1 % of the ink, and none of them make a line of 8 device px.
 * - Words: each line's box is the paragraph line the Canvas drew (read from its draw calls),
 *   and no glyph pixel falls outside the boxes by more than 1 css px.
 * - `VITE_ADR311_SET` draws in another built-in design system; `VITE_ADR311_ONLY` = item types.
 */
import type { Surface } from "canvaskit-wasm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { commands } from "vitest/browser";
import {
  mapBounds,
  sceneBounds,
} from "@composition/rendering/illustrations/geometry";
import type {
  SceneBounds,
  SceneGroup,
  SceneItem,
  SceneMatrix,
  SceneShape,
} from "@composition/rendering/illustrations/scene";
import { sceneToSvg } from "@composition/rendering/illustrations/svg";
import { PALETTE_COMPONENTS } from "@/builder/panels/components/usePaletteSearch";
import { bindCatalogCanvas } from "@/builder/catalogRuntime/canvasBinding";
import type { CatalogCompositionRoot } from "@/builder/catalogRuntime/compositionRoot";
import { canvasIllustrationScene } from "@/builder/illustrations/canvasIllustrationScene";
import { skiaFontManager } from "@/builder/workspace/canvas/skia/fontManager";
import { getCanvasKit } from "@/builder/workspace/canvas/skia/initCanvasKit";
import { executeRenderCommands } from "@/builder/workspace/canvas/skia/renderCommands";
import { PAGE } from "../adr248-g3/fieldScene";
import {
  cardProps,
  compose,
  documentOf,
  installPaletteScene,
  OPEN_ITEMS,
  snapTo,
} from "./fixture";
import {
  CHANNEL_TOLERANCE,
  comparePixels,
  contactPng,
  rasterizeSvg,
  STROKE_RUN,
  type Raster,
} from "./pixels";

const SCALE = 2;
const SET = import.meta.env.VITE_ADR311_SET as string | undefined;
const ONLY = (
  (import.meta.env.VITE_ADR311_ONLY as string | undefined) || undefined
)?.split(",");
const OUT = `../../.agent/runs/adr311-g1/${SET || "spectrum2"}`;
const WIDTH = PAGE.width * SCALE;
const HEIGHT = PAGE.height * SCALE;
const report: Record<string, unknown>[] = [];
/**
 * Pixels that stay apart, by item, each short of a stroke:
 * - Skeleton · ImageCoordinator: ends of the dashes of a 1px dashed frame.
 * - ContextualHelp: the dot of its 14px "?" — of 320 ink pixels 0.1 % is less than one.
 */
const KNOWN: Readonly<Record<string, number>> = {
  Skeleton: 6,
  ImageCoordinator: 6,
  ContextualHelp: 2,
};

type Line = readonly [x: number, y: number, width: number, height: number];

let surface: Surface | undefined;
/** The Canvas' drawing; with fonts, also the lines of the paragraphs it drew (page css px). */
function canvasRaster(
  root: CatalogCompositionRoot,
  words: boolean,
): { raster: Raster; lines: Line[] } {
  const ck = getCanvasKit();
  // (One for the run: a surface each ran the wasm heap out after a hundred.)
  surface ??= ck.MakeSurface(WIDTH, HEIGHT)!;
  const bound = bindCatalogCanvas(root, root.pageRootRecords(), undefined, {
    slotMode: "page",
  });
  const lines: Line[] = [];
  try {
    const canvas = surface.getCanvas();
    canvas.clear(ck.TRANSPARENT);
    canvas.save();
    canvas.scale(SCALE, SCALE);
    const own = canvas.drawParagraph;
    if (words)
      canvas.drawParagraph = (paragraph, x, y) => {
        const m = canvas.getTotalMatrix();
        for (const line of paragraph.getLineMetrics()) {
          if (line.width <= 0) continue;
          const top = y + Math.round(line.baseline) - line.ascent;
          lines.push(
            placed(
              [
                m[0]! / SCALE,
                m[3]! / SCALE,
                m[1]! / SCALE,
                m[4]! / SCALE,
                m[2]! / SCALE,
                m[5]! / SCALE,
              ],
              [
                x + line.left,
                top,
                x + line.left + line.width,
                top + line.ascent + line.descent,
              ],
            ),
          );
        }
        own.call(canvas, paragraph, x, y);
      };
    try {
      executeRenderCommands(
        ck,
        canvas,
        bound.stream.commands,
        new DOMRect(-1e5, -1e5, 2e5, 2e5),
        words ? skiaFontManager.getFontMgr()! : undefined,
      );
    } finally {
      canvas.drawParagraph = own;
    }
    canvas.restore();
    surface.flush();
    const image = surface.makeImageSnapshot();
    const data = image.readPixels(0, 0, {
      width: WIDTH,
      height: HEIGHT,
      colorType: ck.ColorType.RGBA_8888,
      alphaType: ck.AlphaType.Premul,
      colorSpace: ck.ColorSpace.SRGB,
    }) as Uint8Array;
    image.delete();
    return { raster: { width: WIDTH, height: HEIGHT, data }, lines };
  } finally {
    bound.dispose();
  }
}

const placed = (matrix: SceneMatrix, box: SceneBounds): Line => {
  const [left, top, right, bottom] = mapBounds(box, matrix);
  return [left, top, right - left, bottom - top];
};
const multiply = (m: SceneMatrix, k: SceneMatrix): SceneMatrix => [
  m[0] * k[0] + m[2] * k[1],
  m[1] * k[0] + m[3] * k[1],
  m[0] * k[2] + m[2] * k[3],
  m[1] * k[2] + m[3] * k[3],
  m[0] * k[4] + m[2] * k[5] + m[4],
  m[1] * k[4] + m[3] * k[5] + m[5],
];

/** The scene's lines of words, page css px, in drawn order. */
function sceneLines(
  items: readonly SceneItem[],
  matrix: SceneMatrix = [1, 0, 0, 1, 0, 0],
): Line[] {
  return items.flatMap((item) =>
    item.kind === "group"
      ? sceneLines(
          item.children,
          item.matrix ? multiply(matrix, item.matrix) : matrix,
        )
      : item.kind === "text"
        ? item.lines.map((line) =>
            placed(matrix, [
              line.x,
              line.top,
              line.x + line.width,
              line.top + line.height,
            ]),
          )
        : [],
  );
}

/** How far the scene's lines are from the drawn ones (css px); a line more or less is infinitely far. */
const lineDistance = (scene: readonly Line[], drawn: readonly Line[]) =>
  scene.length !== drawn.length
    ? Number.MAX_VALUE
    : Math.max(
        0,
        ...scene.flatMap((line, index) =>
          line.map((value, side) => Math.abs(value - drawn[index]![side]!)),
        ),
      );

const boxMask = (lines: readonly Line[]): Uint8Array => {
  const mask = new Uint8Array(WIDTH * HEIGHT);
  for (const [x, y, width, height] of lines)
    for (
      let row = Math.max(0, Math.floor((y - 1) * SCALE));
      row < Math.min(HEIGHT, Math.ceil((y + height + 1) * SCALE));
      row += 1
    )
      mask.fill(
        1,
        row * WIDTH + Math.max(0, Math.floor((x - 1) * SCALE)),
        row * WIDTH + Math.min(WIDTH, Math.ceil((x + width + 1) * SCALE)),
      );
  return mask;
};

/** Glyph pixels (drawn with fonts and not without) outside every line box and its 1 css px. */
function strayInk(bare: Raster, worded: Raster, boxes: Uint8Array): number {
  let stray = 0;
  for (let pixel = 0; pixel < boxes.length; pixel += 1) {
    if (boxes[pixel]) continue;
    const at = pixel * 4;
    for (let channel = 0; channel < 4; channel += 1)
      if (
        Math.abs(bare.data[at + channel]! - worded.data[at + channel]!) >
        CHANNEL_TOLERANCE
      ) {
        stray += 1;
        break;
      }
  }
  return stray;
}

async function compareItem(
  key: string,
  type: string,
  props: Record<string, unknown> | undefined,
  extra: Record<string, unknown>,
  change?: (items: SceneItem[]) => SceneItem[],
) {
  const root = compose(documentOf(type, props, extra), SCALE);
  const given = canvasIllustrationScene(root, root.pageRootRecords(), {
    ck: getCanvasKit(),
    fontMgr: skiaFontManager.getFontMgr()!,
  });
  const scene = change ? change(given) : given;
  const svg = sceneToSvg(scene, {
    viewBox: [0, 0, PAGE.width, PAGE.height],
    width: WIDTH,
    height: HEIGHT,
    idPrefix: "i",
  });
  const bare = canvasRaster(root, false).raster;
  const worded = canvasRaster(root, true);
  const drawn = await rasterizeSvg(svg, WIDTH, HEIGHT);
  const lines = sceneLines(scene);
  const boxes = boxMask(lines);
  // (A token's box is drawn with its words: judged beside them.)
  const chips = type === "TokenField";
  const canvas = chips ? worded.raster : bare;
  const { mask, ...result } = comparePixels(
    canvas,
    drawn,
    SCALE,
    chips ? boxes : undefined,
  );
  const known = KNOWN[key];
  // (Two empty pictures agree: something must be drawn. A frame has nothing of its own.)
  const drawsNothing = !result.ink && !lines.length && key !== "frame";
  const pass = drawsNothing
    ? false
    : known
      ? result.off <= known && result.longest < STROKE_RUN
      : result.share <= 0.001 && result.longest < STROKE_RUN;
  const distance = lineDistance(lines, worded.lines);
  const entry = {
    key,
    pass,
    ...result,
    lines: lines.length,
    lineDistance: distance,
    // (ADR-311 G1 allows 1 css px; the same paragraphs differ by float dust.)
    linesPass: distance <= 0.01,
    strayInk: strayInk(bare, worded.raster, boxes),
    elements: svg.match(/<(?!\/)/g)!.length,
    bytes: svg.length,
    bounds: sceneBounds(scene),
  };
  report.push(entry);
  if (!pass || ONLY?.length) {
    await commands.writeFile(
      `${OUT}/${key}.png`,
      await contactPng(canvas, drawn, mask),
      "base64",
    );
    await commands.writeFile(`${OUT}/${key}.svg`, svg);
  }
  return entry;
}

const G1 = { pass: true, linesPass: true, strayInk: 0 };
/** The scene without what `drop` picks, or with a group's own settings changed. */
function without(
  items: readonly SceneItem[],
  drop: (item: SceneItem) => boolean,
  change: (group: SceneGroup) => SceneGroup = (group) => group,
): SceneItem[] {
  return items
    .filter((item) => !drop(item))
    .map((item) =>
      item.kind === "group"
        ? change({ ...item, children: without(item.children, drop, change) })
        : item,
    );
}

beforeAll(async () => {
  await installPaletteScene(SET);
  snapTo(SCALE);
}, 120_000);

afterAll(async () => {
  await commands.writeFile(
    `${OUT}/report${ONLY ? "-only" : ""}.json`,
    `${JSON.stringify({ set: SET || "spectrum2", scale: SCALE, agent: navigator.userAgent, items: report }, null, 1)}\n`,
  );
});

describe("ADR-311 G1 — SVG = Canvas", () => {
  it.each(
    PALETTE_COMPONENTS.filter((item) => !ONLY || ONLY.includes(item.type)).map(
      (item) => [item.type, item] as const,
    ),
  )("%s", async (key, item) => {
    const type = item.componentType ?? item.type;
    const props = await cardProps(item);
    const rest = await compareItem(key, type, props, {});
    expect.soft(rest).toMatchObject(G1);
    if (OPEN_ITEMS.has(key)) {
      const open = await compareItem(`${key}.open`, type, props, {
        isOpen: true,
      });
      expect.soft(open).toMatchObject(G1);
    }
  });
});

describe("ADR-311 G1 — the comparison sees what is missing", () => {
  const shape = (test: (item: SceneShape) => boolean) => (item: SceneItem) =>
    item.kind === "shape" && test(item);
  it.each([
    [
      "line",
      "chart-line",
      {},
      (items: SceneItem[]) =>
        without(
          items,
          shape(({ geometry }) => geometry.kind === "line"),
        ),
    ],
    [
      "border",
      "TextField",
      {},
      (items: SceneItem[]) =>
        without(
          items,
          shape(({ role }) => role === "edge"),
        ),
    ],
    [
      "clip",
      "Carousel",
      {},
      (items: SceneItem[]) =>
        without(
          items,
          () => false,
          ({ clip: _clip, ...group }) => group,
        ),
    ],
    [
      "shadow",
      "Popover",
      { isOpen: true },
      (items: SceneItem[]) =>
        without(
          items,
          shape(({ role }) => role === "shadow"),
        ),
    ],
  ] as const)("%s", async (name, key, extra, change) => {
    const item = PALETTE_COMPONENTS.find(({ type }) => type === key)!;
    const result = await compareItem(
      `without-${name}`,
      item.componentType ?? item.type,
      await cardProps(item),
      extra,
      change,
    );
    expect(result).toMatchObject({ pass: false });
  });
});
