import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * An SVG stretched into a box of another aspect (2026-12-24). The browser gives the vector that box
 * as its viewport, so the Preview shows what lies around the `viewBox` (a `meet` leaves the box's
 * free axis to the drawing) and all of a `slice`'s crop. The natural raster holds only the SVG's own
 * viewport: the Canvas cut the drawing at it (viewBox 100 in a 240 × 100 box — a stroke on the
 * viewBox edge reached 60 ‥ 180 in the Preview and 70 ‥ 170 on the Canvas).
 *
 * The cache draws the SVG again with its root sized to the box's aspect (Chrome: no pixel differs
 * from the Preview). Here the browser is a fake: the element reports the root's `width` · `height`
 * as its size, and the canvas is read back as a SkImage of the canvas's size.
 */
const made: Array<{
  width(): number;
  height(): number;
  delete: ReturnType<typeof vi.fn>;
  isDeleted(): boolean;
}> = [];
const ck = {
  MakeImageFromCanvasImageSource: vi.fn((canvas: HTMLCanvasElement) => {
    const { width, height } = canvas;
    const image = {
      width: () => width,
      height: () => height,
      delete: vi.fn(),
      isDeleted: () => image.delete.mock.calls.length > 0,
    };
    made.push(image);
    return image;
  }),
};
vi.mock("../initCanvasKit", () => ({
  isCanvasKitInitialized: () => true,
  initCanvasKit: async () => {},
  getCanvasKit: () => ck,
}));
vi.mock("../disposable", () => ({ registerSkiaCacheDestroy: () => {} }));

const {
  beginImageEpoch,
  clearImageCache,
  getImageCacheMemory,
  getSkImage,
  getVectorViewportImage,
  loadSkImage,
  registerImageLoadCallback,
} = await import("../imageCache");

const MEET = {
  viewWidth: 100,
  viewHeight: 100,
  alignX: 0.5,
  alignY: 0.5,
  slice: false,
};
/** A stroke on the viewBox edge: half of it lies outside the viewBox. */
const svg = (root: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" ${root}><rect width="100" height="100" stroke="#0a0" stroke-width="20"/></svg>`;
/** Past the settle time: the asked viewport raster is drawn and notified. */
const SETTLED = 400;

describe("an SVG stretched into a box of another aspect — a raster whose viewport is the box", () => {
  /** The SVG text each element read (a viewport raster reads the rewritten text). */
  const read: string[] = [];
  const loaded = vi.fn();
  let source = "";
  let unsubscribe = () => {};
  let failNextViewport = false;

  /** Load `source` as `url` (the natural raster), then freeze time for the settle timer. */
  const load = async (url: string) => {
    expect(await loadSkImage(url)).not.toBeNull();
    loaded.mockClear();
    read.length = 0;
    vi.useFakeTimers();
  };
  const rootOf = (text: string) => /<svg\b[^>]*>/.exec(text)![0];

  beforeEach(() => {
    vi.clearAllMocks();
    made.length = 0;
    read.length = 0;
    failNextViewport = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        blob: async () => new Blob([source], { type: "image/svg+xml" }),
      })),
    );
    vi.stubGlobal(
      "Image",
      class {
        decoding = "";
        naturalWidth = 0;
        naturalHeight = 0;
        #src = "";
        get src() {
          return this.#src;
        }
        set src(value: string) {
          this.#src = value;
          const comma = value.indexOf(",");
          const text = /;base64$/.test(value.slice(0, comma))
            ? atob(value.slice(comma + 1))
            : decodeURIComponent(value.slice(comma + 1));
          read.push(text);
          const root = rootOf(text);
          this.naturalWidth = Number(/\swidth="([^"]*)"/.exec(root)?.[1]);
          this.naturalHeight = Number(/\sheight="([^"]*)"/.exec(root)?.[1]);
        }
        async decode() {
          if (failNextViewport) {
            failNextViewport = false;
            throw new Error("EncodingError");
          }
        }
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage: vi.fn(),
    } as never);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    unsubscribe = registerImageLoadCallback(loaded);
  });
  afterEach(() => {
    unsubscribe();
    vi.useRealTimers();
    clearImageCache();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("the natural raster until the viewport raster is ready; then one completion for the URL, and the raster is the box's aspect at the natural raster's rule", async () => {
    const url = "https://example.test/meet.svg";
    source = svg('width="100" height="100" viewBox="0 0 100 100"');
    await load(url);

    // Not ready: the caller draws the natural raster with the viewport matrix (as before).
    expect(getVectorViewportImage(url, 240, 100)).toBeNull();
    expect(read).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(SETTLED);

    // The box shows 240 × 100 user units: long side 240 → four times, 960 × 400. The root's own
    // size is replaced (the rest of the text — `stroke-width` — is as it was).
    expect(read).toHaveLength(1);
    expect(rootOf(read[0]!)).toBe(
      '<svg width="960" height="400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">',
    );
    expect(read[0]).toContain('stroke-width="20"');
    expect(loaded.mock.calls).toEqual([[url]]);

    const viewport = getVectorViewportImage(url, 240, 100);
    expect(viewport?.natural).toEqual({
      width: 960,
      height: 400,
      aspect: MEET,
    });
    expect([viewport!.image.width(), viewport!.image.height()]).toEqual([
      960, 400,
    ]);
    expect(viewport!.image).not.toBe(getSkImage(url));
    // A box of the same aspect draws the same raster — no other decode, no other completion.
    expect(getVectorViewportImage(url, 480, 200)?.image).toBe(viewport!.image);
    await vi.advanceTimersByTimeAsync(SETTLED);
    expect(read).toHaveLength(1);
    expect(loaded).toHaveBeenCalledTimes(1);
    // The raster is in the cache's byte estimate (natural 512 × 512 + 960 × 400).
    expect(getImageCacheMemory().estimatedBytes).toBe(
      512 * 512 * 4 + 960 * 400 * 4,
    );
  });

  it("a box of the SVG's own aspect draws the natural raster (no viewport raster)", async () => {
    const url = "https://example.test/own.svg";
    source = svg('width="100" height="100" viewBox="0 0 100 100"');
    await load(url);

    expect(getVectorViewportImage(url, 100, 100)).toBeNull();
    expect(getVectorViewportImage(url, 240, 240)).toBeNull();
    await vi.advanceTimersByTimeAsync(SETTLED);
    expect(read).toHaveLength(0);
    expect(loaded).not.toHaveBeenCalled();
  });

  it("a `slice` SVG whose own size is not its viewBox's aspect: a square box shows the whole viewBox", async () => {
    // 200 × 100 over a 100 × 100 viewBox, slice: its own viewport crops the drawing to the middle
    // half. A 100 × 100 box shows all of it — 100 × 100 units at the natural scale (2) is 200 px,
    // four times: 800 × 800.
    const url = "https://example.test/slice.svg";
    source = svg(
      'width="200" height="100" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"',
    );
    await load(url);

    expect(getVectorViewportImage(url, 100, 100)).toBeNull();
    await vi.advanceTimersByTimeAsync(SETTLED);

    expect(rootOf(read[0]!)).toContain('<svg width="800" height="800" ');
    expect(getVectorViewportImage(url, 100, 100)?.natural).toEqual({
      width: 800,
      height: 800,
      aspect: { ...MEET, slice: true },
    });
  });

  it("an SVG without a `viewBox`, or with `preserveAspectRatio` none, is stretched as a bitmap — never a viewport raster", async () => {
    for (const [name, root] of [
      ["sized", 'width="100" height="100"'],
      [
        "none",
        'width="100" height="100" viewBox="0 0 100 100" preserveAspectRatio="none"',
      ],
    ] as const) {
      vi.useRealTimers();
      const url = `https://example.test/${name}.svg`;
      source = svg(root);
      await load(url);
      expect(getVectorViewportImage(url, 240, 100)).toBeNull();
      await vi.advanceTimersByTimeAsync(SETTLED);
      expect(read).toHaveLength(0);
    }
    expect(
      getVectorViewportImage("https://example.test/unknown.svg", 2, 1),
    ).toBe(null);
  });

  it("a box being resized asks an aspect a frame: only the one it stops at is drawn", async () => {
    const url = "https://example.test/drag.svg";
    source = svg('width="100" height="100" viewBox="0 0 100 100"');
    await load(url);

    for (let frame = 0; frame < 12; frame++) {
      expect(getVectorViewportImage(url, 120 + frame * 10, 100)).toBeNull();
      await vi.advanceTimersByTimeAsync(16);
    }
    expect(read).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(SETTLED);

    // The last frame's box (230 × 100): 920 × 400.
    expect(read).toHaveLength(1);
    expect(rootOf(read[0]!)).toContain('<svg width="920" height="400" ');
    expect(loaded.mock.calls).toEqual([[url]]);
    expect(getVectorViewportImage(url, 230, 100)).not.toBeNull();
    // The frames before it were dropped — a box still of that aspect asks again when it is
    // recorded (the completion records every owner of the URL).
    expect(made).toHaveLength(2);
  });

  it("boxes recorded in one pass each get their raster, with one completion; the same aspect asked while it is drawn is not drawn twice", async () => {
    const url = "https://example.test/two.svg";
    source = svg('width="100" height="100" viewBox="0 0 100 100"');
    await load(url);

    expect(getVectorViewportImage(url, 240, 100)).toBeNull();
    expect(getVectorViewportImage(url, 100, 200)).toBeNull();
    expect(getVectorViewportImage(url, 480, 200)).toBeNull();
    await vi.advanceTimersByTimeAsync(SETTLED);

    expect(read.map((text) => rootOf(text).slice(0, 31))).toEqual([
      '<svg width="960" height="400" x',
      '<svg width="400" height="800" x',
    ]);
    expect(loaded).toHaveBeenCalledTimes(1);
    expect(getVectorViewportImage(url, 240, 100)).not.toBeNull();
    expect(getVectorViewportImage(url, 100, 200)).not.toBeNull();
  });

  it("a viewport raster that cannot be drawn is not asked again (the natural raster stays)", async () => {
    const url = "https://example.test/broken.svg";
    source = svg('width="100" height="100" viewBox="0 0 100 100"');
    await load(url);
    failNextViewport = true;

    expect(getVectorViewportImage(url, 240, 100)).toBeNull();
    await vi.advanceTimersByTimeAsync(SETTLED);
    expect(read).toHaveLength(1);
    expect(loaded).not.toHaveBeenCalled();

    expect(getVectorViewportImage(url, 240, 100)).toBeNull();
    await vi.advanceTimersByTimeAsync(SETTLED);
    expect(read).toHaveLength(1);
    expect(getSkImage(url)).not.toBeNull();
  });

  it("one SVG keeps four viewport rasters: past that, the least recently drawn go — once no node data can hold them (unseen for two binds)", async () => {
    const url = "https://example.test/many.svg";
    source = svg('width="100" height="100" viewBox="0 0 100 100"');
    await load(url);
    const widths = [150, 200, 250, 300, 350];
    for (const width of widths) {
      expect(getVectorViewportImage(url, width, 100)).toBeNull();
      await vi.advanceTimersByTimeAsync(SETTLED);
    }
    const rasters = widths.map(
      (width) => getVectorViewportImage(url, width, 100)!.image,
    );
    // Five are kept: node data built since the last bind may hold any of them.
    expect(new Set(rasters).size).toBe(5);
    const before = getImageCacheMemory().estimatedBytes;

    // Two binds: the scene draws the last two boxes only.
    for (let bind = 0; bind < 2; bind++) {
      beginImageEpoch();
      getSkImage(url);
      await vi.advanceTimersByTimeAsync(1);
      getVectorViewportImage(url, 300, 100);
      getVectorViewportImage(url, 350, 100);
    }

    // Over the four by one: the oldest unseen raster (150 × 100) goes.
    expect(getVectorViewportImage(url, 300, 100)?.image).toBe(rasters[3]);
    expect(getVectorViewportImage(url, 350, 100)?.image).toBe(rasters[4]);
    expect(getVectorViewportImage(url, 200, 100)?.image).toBe(rasters[1]);
    expect(getVectorViewportImage(url, 250, 100)?.image).toBe(rasters[2]);
    expect(getVectorViewportImage(url, 150, 100)).toBeNull();
    expect(getImageCacheMemory().estimatedBytes).toBe(before - 600 * 400 * 4);

    clearImageCache();
    expect(getImageCacheMemory().estimatedBytes).toBe(0);
    for (const raster of rasters) expect(raster.isDeleted()).toBe(true);
  });
});
