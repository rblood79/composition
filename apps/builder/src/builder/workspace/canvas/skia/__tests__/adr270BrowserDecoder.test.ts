import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * ADR-270 Phase 3a (G1-b · G3): 디코딩 = 브라우저 코덱 (`createImageBitmap`, 메인 밖). 가짜 CanvasKit 은
 * 세 생성 API 의 호출만 센다 — GPU surface 는 texture-backed (`MakeLazyImageFromTextureSource`, bitmap 은
 * generator 가 쥐고 context 마다 다시 올린다 → 닫지 않는다), SW surface 는 readback
 * (`MakeImageFromCanvasImageSource`, bitmap 을 닫는다), surface 를 모르거나 `createImageBitmap` 이 없으면
 * 옛 `MakeImageFromEncoded`.
 */
const image = () => ({
  width: () => 4,
  height: () => 2,
  delete: vi.fn(),
  isDeleted: () => false,
});
const ck = {
  ColorType: { RGBA_8888: "rgba8888" },
  AlphaType: { Premul: "premul", Unpremul: "unpremul" },
  ColorSpace: { SRGB: "srgb" },
  MakeImageFromEncoded: vi.fn(() => image()),
  MakeLazyImageFromTextureSource: vi.fn(() => image()),
  MakeImageFromCanvasImageSource: vi.fn(() => image()),
};
vi.mock("../initCanvasKit", () => ({
  isCanvasKitInitialized: () => true,
  initCanvasKit: async () => {},
  getCanvasKit: () => ck,
}));
vi.mock("../disposable", () => ({ registerSkiaCacheDestroy: () => {} }));

const {
  clearImageCache,
  getImageNaturalDimensions,
  loadSkImage,
  setImageBackend,
} = await import("../imageCache");
const { renderDebug } = await import("../renderCounters");

const bitmaps: Array<{ width: number; height: number; close: () => void }> = [];
const createImageBitmapMock = vi.fn(async () => {
  const bitmap = { width: 4, height: 2, close: vi.fn() };
  bitmaps.push(bitmap);
  return bitmap;
});

let n = 0;
const nextUrl = () => `https://example.test/${n++}.png`;

describe("ADR-270 Phase 3a — 브라우저 코덱 디코딩", () => {
  beforeEach(() => {
    bitmaps.length = 0;
    vi.clearAllMocks();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        blob: async () => new Blob([new Uint8Array(8)]),
        arrayBuffer: async () => new ArrayBuffer(8),
      })),
    );
    vi.stubGlobal("createImageBitmap", createImageBitmapMock);
  });
  afterEach(() => {
    setImageBackend(null);
    renderDebug.imageDecoderLegacy = false;
    clearImageCache();
    vi.unstubAllGlobals();
  });

  it("GPU surface — createImageBitmap (unpremul) → texture-backed 1 · MakeImageFromEncoded 0 · close 0", async () => {
    setImageBackend("gpu");
    expect(await loadSkImage(nextUrl())).not.toBeNull();
    expect(createImageBitmapMock).toHaveBeenCalledWith(expect.any(Blob), {
      premultiplyAlpha: "none",
      colorSpaceConversion: "default",
    });
    expect(ck.MakeLazyImageFromTextureSource).toHaveBeenCalledTimes(1);
    expect(ck.MakeLazyImageFromTextureSource).toHaveBeenCalledWith(
      bitmaps[0],
      {
        width: 4,
        height: 2,
        colorType: "rgba8888",
        alphaType: "unpremul",
        colorSpace: "srgb",
      },
      false,
    );
    expect(ck.MakeImageFromEncoded).not.toHaveBeenCalled();
    expect(ck.MakeImageFromCanvasImageSource).not.toHaveBeenCalled();
    expect(bitmaps[0]!.close).not.toHaveBeenCalled();
  });

  it("SW surface — readback 1 · bitmap 을 닫는다 · texture 0", async () => {
    setImageBackend("sw");
    expect(await loadSkImage(nextUrl())).not.toBeNull();
    expect(ck.MakeImageFromCanvasImageSource).toHaveBeenCalledWith(bitmaps[0]);
    expect(bitmaps[0]!.close).toHaveBeenCalledTimes(1);
    expect(ck.MakeLazyImageFromTextureSource).not.toHaveBeenCalled();
    expect(ck.MakeImageFromEncoded).not.toHaveBeenCalled();
  });

  it("surface 를 아직 모르면 (renderer 전) · createImageBitmap 이 없으면 · 옛 디코더 플래그면 MakeImageFromEncoded", async () => {
    await loadSkImage(nextUrl());
    setImageBackend("gpu");
    vi.stubGlobal("createImageBitmap", undefined);
    await loadSkImage(nextUrl());
    vi.stubGlobal("createImageBitmap", createImageBitmapMock);
    // 옛 디코더 스위치는 dev 전용 (live 픽셀 대조의 arm).
    vi.stubEnv("NODE_ENV", "development");
    renderDebug.imageDecoderLegacy = true;
    await loadSkImage(nextUrl());
    vi.unstubAllEnvs();
    expect(ck.MakeImageFromEncoded).toHaveBeenCalledTimes(3);
    expect(createImageBitmapMock).not.toHaveBeenCalled();
    expect(ck.MakeLazyImageFromTextureSource).not.toHaveBeenCalled();
  });

  it("디코딩 실패 (createImageBitmap reject) — null · 캐시에 남지 않아 다음 조회가 다시 요청한다", async () => {
    setImageBackend("gpu");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    createImageBitmapMock.mockRejectedValueOnce(new Error("InvalidStateError"));
    const url = nextUrl();
    expect(await loadSkImage(url)).toBeNull();
    expect(await loadSkImage(url)).not.toBeNull();
    expect(fetch).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});

/**
 * An SVG has no bitmap codec — `createImageBitmap(blob)` rejects it and `MakeImageFromEncoded` gives
 * null, so the Canvas kept the placeholder under a picture the Preview's `<img>` drew (2026-12-24).
 * It goes through the browser's SVG renderer: an image element (a `data:` URL) → a 2D canvas at the
 * raster size → the bitmap. The image's own size is the element's, apart from the bitmap's.
 */
describe("SVG — 브라우저의 SVG 렌더러로 raster", () => {
  const elements: Array<{ src: string; decode: ReturnType<typeof vi.fn> }> = [];
  const drawImage = vi.fn();
  let natural = { width: 150, height: 75 };
  let source = "<svg xmlns='http://www.w3.org/2000/svg'/>";
  const svgBlob = () => new Blob([source], { type: "image/svg+xml" });
  const canvasOf = (call: unknown[] | undefined) =>
    call?.[0] as HTMLCanvasElement;

  beforeEach(() => {
    elements.length = 0;
    natural = { width: 150, height: 75 };
    source = "<svg xmlns='http://www.w3.org/2000/svg'/>";
    vi.clearAllMocks();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, blob: async () => svgBlob() })),
    );
    vi.stubGlobal("createImageBitmap", createImageBitmapMock);
    vi.stubGlobal(
      "Image",
      class {
        src = "";
        decoding = "";
        decode = vi.fn(async () => {});
        get naturalWidth() {
          return natural.width;
        }
        get naturalHeight() {
          return natural.height;
        }
        constructor() {
          elements.push(this);
        }
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage,
    } as never);
  });
  afterEach(() => {
    setImageBackend(null);
    clearImageCache();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("GPU surface — the blob is not given to the bitmap codec; the element reads a data URL, the canvas is four times the image's size, the image's own size stays 150 × 75", async () => {
    setImageBackend("gpu");
    const url = "https://example.test/picture.svg";
    expect(await loadSkImage(url)).not.toBeNull();
    expect(elements).toHaveLength(1);
    expect(elements[0]!.src).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(elements[0]!.decode).toHaveBeenCalledTimes(1);
    expect(createImageBitmapMock).toHaveBeenCalledTimes(1);
    const canvas = canvasOf(createImageBitmapMock.mock.calls[0]);
    expect(canvas).toBeInstanceOf(HTMLCanvasElement);
    expect([canvas.width, canvas.height]).toEqual([600, 300]);
    expect(drawImage).toHaveBeenCalledWith(elements[0], 0, 0, 600, 300);
    expect(ck.MakeLazyImageFromTextureSource).toHaveBeenCalledTimes(1);
    expect(ck.MakeImageFromEncoded).not.toHaveBeenCalled();
    expect(getImageNaturalDimensions(url)).toEqual({ width: 150, height: 75 });
  });

  it("a data URL is read as it is, and without a surface kind the canvas is read back (no bitmap codec, no WASM codec)", async () => {
    const url =
      "data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%2F%3E";
    expect(await loadSkImage(url)).not.toBeNull();
    expect(elements[0]!.src).toBe(url);
    expect(createImageBitmapMock).not.toHaveBeenCalled();
    expect(ck.MakeImageFromEncoded).not.toHaveBeenCalled();
    expect(
      canvasOf(ck.MakeImageFromCanvasImageSource.mock.calls[0]),
    ).toBeInstanceOf(HTMLCanvasElement);
  });

  it("the raster size: an icon 512, four times to 1024, its own size above that, 2048 at most", async () => {
    setImageBackend("gpu");
    for (const [name, width, height] of [
      ["icon", 24, 24],
      ["logo", 120, 40],
      ["square", 400, 400],
      ["wide", 1600, 400],
      ["huge", 4096, 1024],
    ] as const) {
      natural = { width, height };
      await loadSkImage(`https://example.test/${name}.svg`);
    }
    expect(
      createImageBitmapMock.mock.calls.map((call) => {
        const canvas = canvasOf(call);
        return [canvas.width, canvas.height];
      }),
    ).toEqual([
      [512, 512],
      [512, 171],
      [1024, 1024],
      [1600, 400],
      [2048, 512],
    ]);
  });

  it("records how the SVG lays its viewBox out in a stretched box: none without a `viewBox` or with `preserveAspectRatio` none", async () => {
    setImageBackend("gpu");
    const aspectOf = async (name: string, root: string) => {
      source = `<?xml version="1.0"?><!-- a comment --><svg xmlns="http://www.w3.org/2000/svg" ${root}><rect/></svg>`;
      const url = `https://example.test/${name}.svg`;
      await loadSkImage(url);
      return getImageNaturalDimensions(url)?.aspect;
    };
    expect(await aspectOf("vb", 'viewBox="0 0 24 12"')).toEqual({
      viewWidth: 24,
      viewHeight: 12,
      alignX: 0.5,
      alignY: 0.5,
      slice: false,
    });
    expect(await aspectOf("sized", 'width="300" height="100"')).toBeUndefined();
    expect(
      await aspectOf("none", "viewBox='0 0 24 24' preserveAspectRatio='none'"),
    ).toBeUndefined();
    expect(await aspectOf("empty", 'viewBox="0 0 0 24"')).toBeUndefined();
    expect(
      await aspectOf(
        "slice",
        'viewBox="0,0,24,24" preserveAspectRatio="xMinYMax slice"',
      ),
    ).toEqual({
      viewWidth: 24,
      viewHeight: 24,
      alignX: 0,
      alignY: 1,
      slice: true,
    });
  });

  it("an SVG the browser gives no size for is not an image (null — asked again next time)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    natural = { width: 0, height: 0 };
    expect(await loadSkImage("https://example.test/empty.svg")).toBeNull();
    expect(ck.MakeImageFromCanvasImageSource).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
