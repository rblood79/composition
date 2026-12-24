import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * ADR-270 Phase 2 (G1-c): the image's natural size (what object-fit and a fill's layout read) is
 * apart from the drawn bitmap (its pixels). They are equal in production today; here the decoded
 * bitmap is half the natural size (a test-only fixture — what a later downscaled decode would
 * give), and the content rect · fill mapping must still follow the natural size. The expected
 * values are worked by hand from CSS object-fit (the Q5 oracle), not read back from the code.
 */
type Bitmap = { width(): number; height(): number; isDeleted(): boolean };
const bitmaps = new Map<string, Bitmap>();
const bitmap = (w: number, h: number): Bitmap => ({
  width: () => w,
  height: () => h,
  isDeleted: () => false,
});
/** The rasters the cache has drawn with another viewport: `url|width×height` (the box asked). */
const viewports = new Map<
  string,
  { image: Bitmap; natural: ImageNaturalDimensions }
>();
const viewportAsked = vi.fn();
vi.mock("../imageCache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../imageCache")>()),
  getSkImage: (url: string) => bitmaps.get(url) ?? null,
  loadSkImage: vi.fn(),
  getVectorViewportImage: (url: string, width: number, height: number) => {
    viewportAsked(url, width, height);
    return viewports.get(`${url}|${width}×${height}`) ?? null;
  },
}));
vi.mock("../initCanvasKit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../initCanvasKit")>()),
  isCanvasKitInitialized: () => true,
  getCanvasKit: () => ({
    TileMode: { Clamp: "clamp", Decal: "decal", Repeat: "repeat" },
    FilterMode: { Linear: "linear" },
  }),
}));

import { specShapesToSkia } from "../specShapeConverter";
import {
  cssBgImageToSkia,
  fillItemToFillStyle,
} from "../../../../panels/styles/utils/fillToSkia";
import { FillType } from "../../../../../types/builder/fill.types";
import type { ImageNaturalDimensions } from "../imageCache";
import type { ImageFill } from "../types";

/** The natural size the cache records at decode (`dimensionsCache` — window-global). */
const naturalSizes = (globalThis as Record<string, unknown>)
  .__composition_imageDimsCache as Map<string, ImageNaturalDimensions>;
/** Load `url`: natural `w × h`, decoded bitmap half of it. */
const load = (url: string, w: number, h: number) => {
  naturalSizes.set(url, { width: w, height: h });
  bitmaps.set(url, bitmap(w / 2, h / 2));
};
afterEach(() => {
  bitmaps.clear();
  naturalSizes.clear();
  viewports.clear();
  viewportAsked.mockClear();
});

const imageNode = (src: string, fit: "contain" | "cover" | "fill" | "none") =>
  specShapesToSkia(
    [{ type: "image", x: 0, y: 0, width: 100, height: 100, src, fit }],
    "light",
    100,
    100,
  ).children!.find((child) => child.type === "image")!;

describe("ADR-270 Phase 2 — 원본 치수 ↔ 표시 bitmap 분리", () => {
  // Box 100 × 100. Natural 400 × 200 (wider) · 50 × 300 (taller) · 40 × 20 (both smaller).
  const cases: Array<
    [string, number, number, "contain" | "cover" | "fill" | "none", number[]]
  > = [
    ["wide", 400, 200, "contain", [0, 25, 100, 50]],
    ["wide", 400, 200, "cover", [-50, 0, 200, 100]],
    ["wide", 400, 200, "fill", [0, 0, 100, 100]],
    ["wide", 400, 200, "none", [-150, -50, 400, 200]],
    ["tall", 50, 300, "contain", [125 / 3, 0, 50 / 3, 100]],
    ["tall", 50, 300, "cover", [0, -250, 100, 600]],
    ["tall", 50, 300, "fill", [0, 0, 100, 100]],
    ["tall", 50, 300, "none", [25, -100, 50, 300]],
    ["small", 40, 20, "contain", [0, 25, 100, 50]],
    ["small", 40, 20, "cover", [-50, 0, 200, 100]],
    ["small", 40, 20, "fill", [0, 0, 100, 100]],
    ["small", 40, 20, "none", [30, 40, 40, 20]],
  ];
  it.each(cases)(
    "object-fit — %s %d×%d · %s → 원본 치수 기준 content rect (bitmap 은 절반)",
    (name, w, h, fit, [x, y, cw, ch]) => {
      const url = `${name}.png`;
      load(url, w, h);
      const node = imageNode(url, fit);
      expect(node.image!.src).toBe(url);
      expect(node.image!.bitmap).toBe(bitmaps.get(url));
      expect([node.image!.naturalWidth, node.image!.naturalHeight]).toEqual([
        w,
        h,
      ]);
      expect(node.image!.contentX).toBeCloseTo(x!);
      expect(node.image!.contentY).toBeCloseTo(y!);
      expect(node.image!.contentWidth).toBeCloseTo(cw!);
      expect(node.image!.contentHeight).toBeCloseTo(ch!);
    },
  );

  it("로드 전 — bitmap 없음 · 원본 치수 = 상자 (placeholder), src 는 남는다", () => {
    const node = imageNode("pending.png", "none");
    expect(node.image!.bitmap).toBeNull();
    expect(node.image!.src).toBe("pending.png");
    expect([node.image!.naturalWidth, node.image!.naturalHeight]).toEqual([
      100, 100,
    ]);
    expect([node.image!.contentX, node.image!.contentWidth]).toEqual([0, 100]);
  });

  it("a picture with a size and no bitmap (its fetch failed — the size is the `<img>`'s): the placeholder stays, and a fill draws nothing", () => {
    // The cache keeps the size of a picture it could not read (no CORS header) for the layout.
    naturalSizes.set("blocked.png", { width: 300, height: 200 });
    const node = imageNode("blocked.png", "cover");
    expect(node.image!.bitmap).toBeNull();
    expect([node.image!.naturalWidth, node.image!.naturalHeight]).toEqual([
      100, 100,
    ]);
    expect([
      node.image!.contentX,
      node.image!.contentY,
      node.image!.contentWidth,
      node.image!.contentHeight,
    ]).toEqual([0, 0, 100, 100]);
    for (const mode of ["fill", "fit", "stretch"] as const)
      expect(
        fillItemToFillStyle(
          {
            id: "f",
            type: FillType.Image,
            enabled: true,
            opacity: 1,
            blendMode: "normal",
            url: "blocked.png",
            mode,
          },
          240,
          160,
        ),
      ).toBeNull();
    expect(
      cssBgImageToSkia("blocked.png", 240, 160, "cover", "center", "no-repeat"),
    ).toBeNull();
  });

  /** A point of the bitmap → the box, through the shader's matrix (row-major 3 × 3). */
  const map = (m: Float32Array, px: number, py: number) => [
    m[0]! * px + m[1]! * py + m[2]!,
    m[3]! * px + m[4]! * py + m[5]!,
  ];

  // An SVG with a `viewBox` keeps its aspect in a stretched box (its `preserveAspectRatio` — the
  // browser lays the vector out in the box, `xMidYMid meet`): where CSS stretches a bitmap, it is
  // drawn whole and centred. The cache records the layout (`aspect`, 2026-12-24).
  const MEET = {
    viewWidth: 24,
    viewHeight: 24,
    alignX: 0.5,
    alignY: 0.5,
    slice: false,
  };
  const stretchOf = (url: string, width: number, height: number) =>
    fillItemToFillStyle(
      {
        id: "f",
        type: FillType.Image,
        enabled: true,
        opacity: 1,
        blendMode: "normal",
        url,
        mode: "stretch",
      },
      width,
      height,
    ) as ImageFill;

  it("an aspect-keeping SVG is drawn whole and centred where a bitmap is stretched (fill mode stretch)", () => {
    naturalSizes.set("mark.svg", { width: 400, height: 400, aspect: MEET });
    bitmaps.set("mark.svg", bitmap(1024, 1024));
    const style = stretchOf("mark.svg", 240, 160);
    // 400 × 400 in 240 × 160: scale 0.4 → 160 × 160 at (40, 0).
    expect(map(style.matrix!, 0, 0)).toEqual([40, 0]);
    expect(map(style.matrix!, 1024, 1024)).toEqual([200, 160]);
    // (a bitmap — and an SVG without a `viewBox` — is stretched)
    load("photo.png", 400, 400);
    const stretched = fillItemToFillStyle(
      {
        id: "f",
        type: FillType.Image,
        enabled: true,
        opacity: 1,
        blendMode: "normal",
        url: "photo.png",
        mode: "stretch",
      },
      240,
      160,
    ) as ImageFill;
    const corner = map(stretched.matrix!, 200, 200);
    expect(corner[0]).toBeCloseTo(240);
    expect(corner[1]).toBeCloseTo(160);
  });

  it("`slice` covers the stretched box and the alignment says where the rest goes", () => {
    const at = (name: string, aspect: Partial<typeof MEET>) => {
      naturalSizes.set(name, {
        width: 400,
        height: 400,
        aspect: { ...MEET, ...aspect },
      });
      bitmaps.set(name, bitmap(1024, 1024));
      const { matrix } = stretchOf(name, 240, 160);
      return [map(matrix!, 0, 0), map(matrix!, 1024, 1024)].map((point) =>
        point.map((value) => Math.round(value * 1000) / 1000 + 0),
      );
    };
    // slice: 400 × 400 covers 240 × 160 at scale 0.6 → 240 × 240, 80 cropped (40 above and below).
    expect(at("slice.svg", { slice: true })).toEqual([
      [0, -40],
      [240, 200],
    ]);
    // xMinYMin meet: the 160 × 160 drawing at the start, the 80 left over at the end.
    expect(at("min.svg", { alignX: 0, alignY: 0 })).toEqual([
      [0, 0],
      [160, 160],
    ]);
    // xMaxYMax slice: the crop is all at the start.
    expect(at("max.svg", { alignX: 1, alignY: 1, slice: true })).toEqual([
      [0, -80],
      [240, 160],
    ]);
  });

  it("an SVG whose own size is not its viewBox's aspect: the viewBox is matched, not the bitmap", () => {
    // width 300 × height 100 over a 24 × 24 viewBox: in its own size the drawing is the middle
    // 100 × 100 (x 100 ‥ 200). In a 240 × 160 box it is 160 × 160 at (40, 0) — scale 1.6.
    naturalSizes.set("wide.svg", { width: 300, height: 100, aspect: MEET });
    bitmaps.set("wide.svg", bitmap(900, 300));
    const { matrix } = stretchOf("wide.svg", 240, 160);
    const [left, top] = map(matrix!, 300, 0); // natural (100, 0)
    const [right, bottom] = map(matrix!, 600, 300); // natural (200, 100)
    expect(
      [left, top, right, bottom].map((value) => Math.round(value!)),
    ).toEqual([40, 0, 200, 160]);
    expect(left).toBeCloseTo(40, 3);
    expect(right).toBeCloseTo(200, 3);
  });

  it("an explicit background-size gives the vector that box as its viewport (one tile)", () => {
    naturalSizes.set("bg.svg", { width: 400, height: 400, aspect: MEET });
    bitmaps.set("bg.svg", bitmap(1024, 1024));
    const one = cssBgImageToSkia(
      "bg.svg",
      300,
      200,
      "240px 160px",
      "10px 20px",
      "no-repeat",
    ) as ImageFill;
    expect(map(one.matrix!, 0, 0)).toEqual([50, 20]);
    expect(map(one.matrix!, 1024, 1024)).toEqual([210, 180]);
  });

  // The stretched box is the vector's viewport: the Preview shows what lies around the `viewBox`
  // there (a stroke on the viewBox edge, 60 ‥ 180 of a 240 box) and the natural raster never drew
  // it (70 ‥ 170). Once the cache has the raster drawn with that viewport, it is the one drawn.
  const VIEW_100 = { ...MEET, viewWidth: 100, viewHeight: 100 };

  it("a stretched SVG draws the raster of the box's viewport once the cache has it — over the whole box", () => {
    naturalSizes.set("edge.svg", { width: 100, height: 100, aspect: VIEW_100 });
    bitmaps.set("edge.svg", bitmap(512, 512));
    // Not drawn yet: the natural raster, its viewBox centred (100 × 100 at x 70).
    const before = stretchOf("edge.svg", 240, 100);
    expect(viewportAsked).toHaveBeenCalledWith("edge.svg", 240, 100);
    expect(before.image).toBe(bitmaps.get("edge.svg"));
    expect(map(before.matrix!, 0, 0)).toEqual([70, 0]);
    expect(map(before.matrix!, 512, 512)).toEqual([170, 100]);

    // Drawn: 240 × 100 user units at four px a unit. Its viewBox is at x 280 ‥ 680 of the raster.
    const raster = bitmap(960, 400);
    viewports.set("edge.svg|240×100", {
      image: raster,
      natural: { width: 960, height: 400, aspect: VIEW_100 },
    });
    const after = stretchOf("edge.svg", 240, 100);
    expect(after.image).toBe(raster);
    expect(map(after.matrix!, 0, 0)).toEqual([0, 0]);
    expect(map(after.matrix!, 960, 400)).toEqual([240, 100]);
    expect(map(after.matrix!, 280, 0)).toEqual([70, 0]);
    expect(map(after.matrix!, 680, 400)).toEqual([170, 100]);
  });

  it("the viewport raster is laid out by its own viewport: a box a little off its aspect keeps the viewBox in place", () => {
    naturalSizes.set("near.svg", { width: 100, height: 100, aspect: VIEW_100 });
    bitmaps.set("near.svg", bitmap(512, 512));
    // The raster was drawn for 240 × 100; this box is 240.1 × 100 (the same aspect step).
    viewports.set("near.svg|240.1×100", {
      image: bitmap(960, 400),
      natural: { width: 960, height: 400, aspect: VIEW_100 },
    });
    const { matrix } = stretchOf("near.svg", 240.1, 100);
    // The viewBox (raster x 280 ‥ 680) sits where the box centres it — not stretched to the box.
    expect(map(matrix!, 280, 0)[0]).toBeCloseTo(70.05, 4);
    expect(map(matrix!, 680, 400)[0]).toBeCloseTo(170.05, 4);
    expect(map(matrix!, 680, 400)[1]).toBeCloseTo(100, 4);
  });

  it("one background tile of an explicit size: the tile is the viewport", () => {
    naturalSizes.set("tile.svg", { width: 100, height: 100, aspect: VIEW_100 });
    bitmaps.set("tile.svg", bitmap(512, 512));
    viewports.set("tile.svg|240×100", {
      image: bitmap(960, 400),
      natural: { width: 960, height: 400, aspect: VIEW_100 },
    });
    const one = cssBgImageToSkia(
      "tile.svg",
      300,
      200,
      "240px 100px",
      "10px 20px",
      "no-repeat",
    ) as ImageFill;
    expect(one.image).toBe(viewports.get("tile.svg|240×100")!.image);
    expect(map(one.matrix!, 0, 0)).toEqual([10, 20]);
    expect(map(one.matrix!, 960, 400)).toEqual([250, 120]);
  });

  it("fit · fill, a repeated tile, a bitmap and an SVG without a viewBox never ask for a viewport raster", () => {
    naturalSizes.set("mark.svg", { width: 100, height: 100, aspect: VIEW_100 });
    bitmaps.set("mark.svg", bitmap(512, 512));
    naturalSizes.set("flat.svg", { width: 100, height: 100 });
    bitmaps.set("flat.svg", bitmap(512, 512));
    load("photo.png", 400, 400);
    const fill = (url: string, mode: "fill" | "fit" | "stretch") =>
      fillItemToFillStyle(
        {
          id: "f",
          type: FillType.Image,
          enabled: true,
          opacity: 1,
          blendMode: "normal",
          url,
          mode,
        },
        240,
        100,
      ) as ImageFill;
    expect(fill("mark.svg", "fit").image).toBe(bitmaps.get("mark.svg"));
    expect(fill("mark.svg", "fill").image).toBe(bitmaps.get("mark.svg"));
    fill("flat.svg", "stretch");
    fill("photo.png", "stretch");
    cssBgImageToSkia("mark.svg", 300, 200, "240px 100px", "0 0", "repeat");
    cssBgImageToSkia("flat.svg", 300, 200, "240px 100px", "0 0", "no-repeat");
    expect(viewportAsked).not.toHaveBeenCalled();
  });

  it("image fill (mode fill = cover) — bitmap 의 끝 모서리가 원본 치수로 계산한 자리에 놓인다", () => {
    load("fill.png", 400, 200);
    const style = fillItemToFillStyle(
      {
        id: "f",
        type: FillType.Image,
        enabled: true,
        opacity: 1,
        blendMode: "normal",
        url: "fill.png",
        mode: "fill",
      },
      100,
      100,
    ) as ImageFill;
    // Cover 400 × 200 in 100 × 100: scale 0.5 → 200 × 100 at (−50, 0); the far corner is (150, 100).
    expect(map(style.matrix!, 0, 0)).toEqual([-50, 0]);
    expect(map(style.matrix!, 200, 100)).toEqual([150, 100]);
  });

  it("background-image (size auto · position 0 0) — bitmap 이 원본 크기로 깔린다", () => {
    load("bg.png", 80, 40);
    const style = cssBgImageToSkia(
      "bg.png",
      200,
      100,
      "auto",
      "0 0",
      "no-repeat",
    ) as ImageFill;
    expect(map(style.matrix!, 0, 0)).toEqual([0, 0]);
    expect(map(style.matrix!, 40, 20)).toEqual([80, 40]);
  });

  it("bitmap 과 원본 치수가 같으면 행렬은 원본 경로 그대로 (지금의 production)", () => {
    naturalSizes.set("same.png", { width: 400, height: 200 });
    bitmaps.set("same.png", bitmap(400, 200));
    const style = fillItemToFillStyle(
      {
        id: "f",
        type: FillType.Image,
        enabled: true,
        opacity: 1,
        blendMode: "normal",
        url: "same.png",
        mode: "fill",
      },
      100,
      100,
    ) as ImageFill;
    expect([...style.matrix!]).toEqual([0.5, 0, -50, 0, 0.5, 0, 0, 0, 1]);
  });
});
