import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A picture the Canvas cannot fetch (2026-12-24). The Canvas reads pixels, so it fetches with CORS;
 * the Preview's `<img>` needs no header. A server without the header gave the Preview a picture and
 * a size (a Fit content Image 300 × 200) and the Canvas neither (0 × 200) — and every record of the
 * element asked the server again.
 *
 * - The failed fetch is tried once more past the HTTP cache (a server that sends the header only to
 *   requests with `Origin`, without `Vary`: the `<img>`'s cached answer fails the fetch).
 * - A second failure is remembered: later loads of that address make no request.
 * - The picture's own size is read from an `<img>` without `crossOrigin` (pixels stay unreadable —
 *   the placeholder is drawn), and one completion is notified so the layout takes the size.
 * - Only a failure that will not pass is remembered for good: an address the `<img>` reads (so it
 *   is the header that is missing) and a 404 · 410 answer. Any other (a 5xx · 429 answer, a
 *   connection that failed for the `<img>` too) is asked again at the next load after 30 seconds,
 *   or once the browser is back online — a project opened while the network dropped showed the
 *   Preview its pictures and left the Canvas its placeholders until a reload.
 */
const image = () => ({
  width: () => 4,
  height: () => 2,
  delete: vi.fn(),
  isDeleted: () => false,
});
const ck = { MakeImageFromEncoded: vi.fn(() => image()) };
vi.mock("../initCanvasKit", () => ({
  isCanvasKitInitialized: () => true,
  initCanvasKit: async () => {},
  getCanvasKit: () => ck,
}));
vi.mock("../disposable", () => ({ registerSkiaCacheDestroy: () => {} }));

const {
  clearImageCache,
  getImageNaturalDimensions,
  getSkImage,
  loadSkImage,
  registerImageLoadCallback,
} = await import("../imageCache");
const { isUnreadablePicture } = await import("../unreadablePictures");

/** What an `<img>` can load (no CORS needed): address → the picture's size. */
const pictures = new Map<string, { width: number; height: number }>();
const elements: Array<{ src: string; crossOrigin: string | null }> = [];
const fetchMock = vi.fn();
const blocked = () => Promise.reject(new TypeError("Failed to fetch"));
const picture = () =>
  Promise.resolve({
    ok: true,
    status: 200,
    blob: async () => new Blob([new Uint8Array(8)], { type: "image/png" }),
  });
/** The `<img>` read is not awaited by the load: let it finish. */
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("a picture the Canvas cannot fetch", () => {
  const loaded = vi.fn();
  let unsubscribe = () => {};
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    pictures.clear();
    elements.length = 0;
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal(
      "Image",
      class {
        src = "";
        crossOrigin: string | null = null;
        decoding = "";
        naturalWidth = 0;
        naturalHeight = 0;
        constructor() {
          elements.push(this);
        }
        async decode() {
          const found = pictures.get(this.src);
          if (!found) throw new Error("EncodingError");
          this.naturalWidth = found.width;
          this.naturalHeight = found.height;
        }
      },
    );
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    unsubscribe = registerImageLoadCallback(loaded);
  });
  afterEach(() => {
    unsubscribe();
    clearImageCache();
    warn.mockRestore();
    vi.unstubAllGlobals();
  });

  it("no CORS header: fetched again once past the cache, then remembered — the size is the `<img>`'s and one completion is notified", async () => {
    const url = "https://no-cors.test/photo.png";
    fetchMock.mockImplementation(blocked);
    pictures.set(url, { width: 300, height: 200 });

    expect(await loadSkImage(url)).toBeNull();
    await settled();

    expect(fetchMock.mock.calls.map(([, init]) => init.cache)).toEqual([
      undefined,
      "reload",
    ]);
    for (const [address, init] of fetchMock.mock.calls) {
      expect(address).toBe(url);
      expect(init.mode).toBe("cors");
    }
    // The size, not the pixels: the Image lays out as the Preview's and draws its placeholder.
    expect(getImageNaturalDimensions(url)).toEqual({ width: 300, height: 200 });
    expect(getSkImage(url)).toBeNull();
    expect(elements).toHaveLength(1);
    expect(elements[0]!.src).toBe(url);
    expect(elements[0]!.crossOrigin).toBeNull();
    expect(loaded.mock.calls).toEqual([[url]]);
    // (The panels say why — `UnreadablePictureNotice`.)
    expect(isUnreadablePicture(url)).toBe(true);

    // The completion records the element again, and so does every edit: no request, no `<img>`,
    // no completion (a completion here would record it again — a loop).
    for (let edit = 0; edit < 5; edit++) {
      expect(await loadSkImage(url)).toBeNull();
      await settled();
    }
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(elements).toHaveLength(1);
    expect(loaded).toHaveBeenCalledTimes(1);
    expect(getImageNaturalDimensions(url)).toEqual({ width: 300, height: 200 });
  });

  it("an address the `<img>` cannot load either has no size, and is not asked again at once", async () => {
    const url = "https://no-cors.test/missing.png";
    fetchMock.mockImplementation(blocked);

    expect(await loadSkImage(url)).toBeNull();
    await settled();
    expect(isUnreadablePicture(url)).toBe(false);
    expect(await loadSkImage(url)).toBeNull();
    await settled();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(elements).toHaveLength(1);
    expect(getImageNaturalDimensions(url)).toBeNull();
    expect(loaded).not.toHaveBeenCalled();
  });

  it("a response that is not ok (404) is remembered without the `<img>` (it gets the same answer)", async () => {
    const url = "https://cors.test/missing.png";
    fetchMock.mockResolvedValue({ ok: false, status: 404 });

    expect(await loadSkImage(url)).toBeNull();
    await settled();
    expect(await loadSkImage(url)).toBeNull();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(elements).toHaveLength(0);
    expect(getImageNaturalDimensions(url)).toBeNull();
    expect(loaded).not.toHaveBeenCalled();
  });

  it("a header only for requests with `Origin` (the `<img>`'s cached answer fails the fetch): the reload gets the picture", async () => {
    const url = "https://origin-only.test/photo.png";
    fetchMock.mockImplementationOnce(blocked).mockImplementation(picture);

    const first = await loadSkImage(url);
    await settled();

    expect(first).not.toBeNull();
    expect(getSkImage(url)).toBe(first);
    expect(fetchMock.mock.calls.map(([, init]) => init.cache)).toEqual([
      undefined,
      "reload",
    ]);
    expect(elements).toHaveLength(0);
    expect(loaded.mock.calls).toEqual([[url]]);
  });

  it("the memory is per address, and a cleared cache forgets it", async () => {
    const url = "https://no-cors.test/a.png";
    const other = "https://no-cors.test/b.png";
    fetchMock.mockImplementation(blocked);
    pictures.set(url, { width: 300, height: 200 });

    await loadSkImage(url);
    await settled();
    await loadSkImage(other);
    await settled();
    expect(fetchMock.mock.calls.map(([address]) => address)).toEqual([
      url,
      url,
      other,
      other,
    ]);

    clearImageCache();
    expect(getImageNaturalDimensions(url)).toBeNull();
    fetchMock.mockImplementation(picture);
    expect(await loadSkImage(url)).not.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });
});

/** 30 seconds: how long a failure that may pass is remembered. */
const TRANSIENT = 30_000;

describe("a failure that may pass is asked again later; one that will not is remembered", () => {
  /** The `<img>` read is not awaited by the load: let it finish (time is frozen here). */
  const flushed = () => vi.advanceTimersByTimeAsync(0);
  const answer = (status: number) => Promise.resolve({ ok: false, status });
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    pictures.clear();
    elements.length = 0;
    vi.useFakeTimers();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal(
      "Image",
      class {
        src = "";
        crossOrigin: string | null = null;
        decoding = "";
        naturalWidth = 0;
        naturalHeight = 0;
        constructor() {
          elements.push(this);
        }
        async decode() {
          const found = pictures.get(this.src);
          if (!found) throw new Error("EncodingError");
          this.naturalWidth = found.width;
          this.naturalHeight = found.height;
        }
      },
    );
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    clearImageCache();
    warn.mockRestore();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each([503, 500, 429, 403])(
    "a %d answer, then the picture: no request for 30 seconds, then the next load gets it",
    async (status) => {
      const url = `https://flaky.test/${status}.png`;
      fetchMock.mockImplementationOnce(() => answer(status));
      fetchMock.mockImplementation(picture);

      expect(await loadSkImage(url)).toBeNull();
      // Recorded again meanwhile (every edit of the element): nothing is asked.
      expect(await loadSkImage(url)).toBeNull();
      await vi.advanceTimersByTimeAsync(TRANSIENT - 1);
      expect(await loadSkImage(url)).toBeNull();
      expect(fetchMock).toHaveBeenCalledTimes(1);
      // Nothing is asked by a timer either (a load is a record's — no frame is made for it).
      await vi.advanceTimersByTimeAsync(TRANSIENT * 4);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      const loaded = await loadSkImage(url);
      expect(loaded).not.toBeNull();
      expect(getSkImage(url)).toBe(loaded);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(elements).toHaveLength(0);
    },
  );

  it("a connection that failed for the `<img>` too, then the picture: asked again after 30 seconds", async () => {
    const url = "https://offline.test/photo.png";
    fetchMock.mockImplementationOnce(blocked).mockImplementationOnce(blocked);
    fetchMock.mockImplementation(picture);

    expect(await loadSkImage(url)).toBeNull();
    await flushed();
    expect(elements).toHaveLength(1);
    expect(getImageNaturalDimensions(url)).toBeNull();
    await vi.advanceTimersByTimeAsync(TRANSIENT - 1);
    expect(await loadSkImage(url)).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(1);
    expect(await loadSkImage(url)).not.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(elements).toHaveLength(1);
  });

  it.each([404, 410])(
    "a %d answer is remembered however long it has been",
    async (status) => {
      const url = `https://cors.test/gone-${status}.png`;
      fetchMock.mockImplementationOnce(() => answer(status));
      fetchMock.mockImplementation(picture);

      expect(await loadSkImage(url)).toBeNull();
      await vi.advanceTimersByTimeAsync(TRANSIENT * 10);
      expect(await loadSkImage(url)).toBeNull();
      window.dispatchEvent(new Event("online"));
      expect(await loadSkImage(url)).toBeNull();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it("an address the `<img>` reads (the header is what is missing) is remembered however long it has been", async () => {
    const url = "https://no-cors.test/photo.png";
    fetchMock.mockImplementation(blocked);
    pictures.set(url, { width: 300, height: 200 });

    expect(await loadSkImage(url)).toBeNull();
    await flushed();
    expect(getImageNaturalDimensions(url)).toEqual({ width: 300, height: 200 });
    await vi.advanceTimersByTimeAsync(TRANSIENT * 10);
    expect(await loadSkImage(url)).toBeNull();
    window.dispatchEvent(new Event("online"));
    expect(await loadSkImage(url)).toBeNull();
    await flushed();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(elements).toHaveLength(1);
    expect(getImageNaturalDimensions(url)).toEqual({ width: 300, height: 200 });
  });

  it("back online: the failures that may pass are asked again at the next load, before the 30 seconds", async () => {
    const answered = "https://flaky.test/answered.png";
    const dropped = "https://offline.test/dropped.png";
    fetchMock
      .mockImplementationOnce(() => answer(503))
      .mockImplementationOnce(blocked)
      .mockImplementationOnce(blocked);
    fetchMock.mockImplementation(picture);

    expect(await loadSkImage(answered)).toBeNull();
    expect(await loadSkImage(dropped)).toBeNull();
    await flushed();
    expect(fetchMock).toHaveBeenCalledTimes(3);

    window.dispatchEvent(new Event("online"));
    // The event asks nothing by itself.
    await flushed();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(await loadSkImage(answered)).not.toBeNull();
    expect(await loadSkImage(dropped)).not.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });
});
