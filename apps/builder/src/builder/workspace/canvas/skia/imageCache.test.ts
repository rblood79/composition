import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Image as SkImage, SkPicture } from "canvaskit-wasm";

/**
 * imageCache LRU 퇴거 계약.
 *
 * SkImage 는 `SkiaNodeData.image.bitmap` 에 **핸들로 저장**돼 다음 프레임에도
 * 그려진다 (buildImageNodeData / specShapeConverter). 그래서 캐시 상한은
 * "미참조 풀" 에 대한 정책이어야 하고, 참조 중인 이미지를 강제 퇴거하면
 * 삭제된 핸들에 `.width()` 를 부르는 순간 WASM 이 크래시한다.
 *
 * 구 구현은 미참조 후보가 없을 때 가장 오래된 엔트리를 강제 퇴거했고,
 * `releaseSkImage` 가 refCount 0 에서 즉시 폐기했기 때문에 후보 풀이 항상
 * 비어 있었다 — 서로 다른 이미지 100개를 넘긴 문서에서는 새 이미지를 로드할
 * 때마다 살아 있는 이미지가 하나씩 파괴됐다.
 */

interface MockImage {
  width(): number;
  height(): number;
  delete: ReturnType<typeof vi.fn>;
  isDeleted(): boolean;
}

const createdImages: MockImage[] = [];
let imageSize = 10;
let canvasKitInitialized = true;
let initCanvasKitBehavior = async (): Promise<void> => {
  canvasKitInitialized = true;
};
const initCanvasKitMock = vi.fn(() => initCanvasKitBehavior());

function makeImage(): MockImage {
  const deleteFn = vi.fn();
  const image: MockImage = {
    width: () => imageSize,
    height: () => imageSize,
    delete: deleteFn,
    isDeleted: () => deleteFn.mock.calls.length > 0,
  };
  createdImages.push(image);
  return image;
}

vi.mock("./initCanvasKit", () => ({
  isCanvasKitInitialized: () => canvasKitInitialized,
  initCanvasKit: initCanvasKitMock,
  getCanvasKit: () => ({
    MakeImageFromEncoded: () => makeImage(),
  }),
}));

vi.mock("./disposable", () => ({
  registerSkiaCacheDestroy: () => {},
}));

const {
  beginImageEpoch,
  getImageCacheMemory,
  clearImageCache,
  getImageCacheSize,
  getSkImage,
  loadSkImage,
  releaseSkImage,
} = await import("./imageCache");
const { drainPendingWasmDisposals, getPendingWasmDisposalCount } =
  await import("./deferredDisposal");
const { IMAGE_CACHE_MAX_ENTRIES } = await import("./canvasMemoryBudget");
const { clearNodePictureCache, storeDragSubtreePicture } =
  await import("./nodePictureCache");

/** 엔트리 수 상한 — 예산 표 (`canvasMemoryBudget.ts`, ADR-273) */
const MAX_CACHE_SIZE = IMAGE_CACHE_MAX_ENTRIES;

async function loadUrls(count: number, offset = 0): Promise<void> {
  for (let i = offset; i < offset + count; i++) {
    await loadSkImage(`https://example.test/${i}.png`);
  }
}

describe("imageCache LRU 퇴거", () => {
  beforeEach(() => {
    createdImages.length = 0;
    imageSize = 10;
    canvasKitInitialized = true;
    initCanvasKitBehavior = async () => {
      canvasKitInitialized = true;
    };
    initCanvasKitMock.mockClear();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        blob: async () => new Blob([new ArrayBuffer(8)]),
      })),
    );
  });

  afterEach(() => {
    clearNodePictureCache();
    drainPendingWasmDisposals();
    clearImageCache();
    vi.unstubAllGlobals();
  });

  it.each(["{avatar}", "{src}", " {item.avatar} "])(
    "치환 전 이미지 바인딩 %s는 초기화·fetch·decode하지 않는다",
    async (src) => {
      canvasKitInitialized = false;
      await expect(loadSkImage(src)).resolves.toBeNull();
      expect(initCanvasKitMock).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
      expect(createdImages).toHaveLength(0);
      expect(getImageCacheSize()).toBe(0);
    },
  );

  it.each([
    "/images/avatar.png",
    "https://example.test/avatar.png",
    "blob:https://example.test/avatar",
    // (an SVG goes through the browser's SVG renderer — `adr270BrowserDecoder.test.ts`)
    "data:image/png;base64,iVBORw0KGgo=",
  ])("바인딩 대신 실제 src %s가 들어오면 로드한다", async (src) => {
    await loadSkImage("{avatar}");
    await expect(loadSkImage(src)).resolves.not.toBeNull();
    expect(fetch).toHaveBeenCalledExactlyOnceWith(src, {
      mode: "cors",
      credentials: "same-origin",
    });
    expect(getSkImage(src)).not.toBeNull();
  });

  it("큰 이미지는 개수 미만에서도 byte 예산으로 정리하고 live 참조는 보존한다", async () => {
    imageSize = 4096;
    await loadUrls(3);
    expect(getImageCacheMemory().estimatedBytes).toBe(3 * 4096 * 4096 * 4);
    expect(getImageCacheMemory().overBudget).toBe(true);
    drainPendingWasmDisposals();
    expect(createdImages.every((image) => !image.isDeleted())).toBe(true);
    releaseSkImage("https://example.test/0.png");
    drainPendingWasmDisposals();
    expect(createdImages[0].isDeleted()).toBe(true);
    expect(getImageCacheMemory().overBudget).toBe(false);
    expect(getImageCacheSize()).toBe(2);
    clearImageCache();
    expect(getImageCacheMemory().estimatedBytes).toBe(0);
  });

  it("참조 중인 이미지는 상한을 넘겨도 퇴거하지 않는다", async () => {
    await loadUrls(MAX_CACHE_SIZE + 1);
    drainPendingWasmDisposals();

    // loadSkImage 는 refCount 1 로 획득한다 — 아무도 release 하지 않았다
    expect(createdImages.some((img) => img.delete.mock.calls.length > 0)).toBe(
      false,
    );
    expect(getImageCacheSize()).toBe(MAX_CACHE_SIZE + 1);
    expect(getSkImage("https://example.test/0.png")).not.toBeNull();
  });

  // 2026-10-05 감사 L1 — releaseSkImage 호출처가 0 이라 refCount 만으로는 아무것도 퇴거되지
  // 않았다. full rebind (epoch) 두 번 동안 한 번도 조회되지 않은 이미지는 퇴거 후보가 된다.
  it("두 epoch 동안 조회되지 않은 이미지는 상한에서 퇴거하고, 조회된 이미지는 남긴다", async () => {
    await loadUrls(MAX_CACHE_SIZE + 10);
    expect(getImageCacheSize()).toBe(MAX_CACHE_SIZE + 10);
    const used = Array.from(
      { length: 5 },
      (_, i) => `https://example.test/${i}.png`,
    );
    for (let round = 0; round < 2; round++) {
      beginImageEpoch();
      for (const url of used) getSkImage(url);
    }
    beginImageEpoch();
    drainPendingWasmDisposals();
    expect(getImageCacheSize()).toBeLessThanOrEqual(MAX_CACHE_SIZE);
    for (const url of used) expect(getSkImage(url)).not.toBeNull();
    expect(createdImages.slice(0, 5).every((img) => !img.isDeleted())).toBe(
      true,
    );
  });

  it("방금 bind 한 epoch 의 이미지는 조회되지 않아도 바로 퇴거하지 않는다", async () => {
    await loadUrls(MAX_CACHE_SIZE + 1);
    beginImageEpoch();
    drainPendingWasmDisposals();
    expect(getImageCacheSize()).toBe(MAX_CACHE_SIZE + 1);
  });

  it("CanvasKit 초기화 전 요청도 준비 완료 후 최초 decode를 이어간다", async () => {
    canvasKitInitialized = false;

    await loadSkImage("https://example.test/early.png");

    expect(initCanvasKitMock).toHaveBeenCalledTimes(1);
    expect(getSkImage("https://example.test/early.png")).not.toBeNull();
  });

  it("CanvasKit 초기화 실패는 rejection 대신 null 계약을 유지한다", async () => {
    canvasKitInitialized = false;
    initCanvasKitBehavior = async () => {
      throw new Error("init failed");
    };

    await expect(
      loadSkImage("https://example.test/init-failure.png"),
    ).resolves.toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("초기화 대기 중 cache clear가 발생하면 stale 요청을 폐기한다", async () => {
    canvasKitInitialized = false;
    let resolveInit: () => void = () => {
      throw new Error("init resolver was not installed");
    };
    initCanvasKitBehavior = () =>
      new Promise<void>((resolve) => {
        resolveInit = () => {
          canvasKitInitialized = true;
          resolve();
        };
      });

    const loading = loadSkImage("https://example.test/stale-init.png");
    expect(initCanvasKitMock).toHaveBeenCalledTimes(1);

    clearImageCache();
    resolveInit();

    await expect(loading).resolves.toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    expect(getImageCacheSize()).toBe(0);
  });

  it("release 한 엔트리는 캐시에 남되 퇴거 후보가 된다", async () => {
    await loadUrls(MAX_CACHE_SIZE);
    releaseSkImage("https://example.test/0.png");

    // 즉시 폐기하지 않는다 — 후보 풀이 비면 강제 퇴거 경로로 떨어지기 때문
    expect(getSkImage("https://example.test/0.png")).not.toBeNull();
    expect(getImageCacheSize()).toBe(MAX_CACHE_SIZE);

    await loadUrls(1, MAX_CACHE_SIZE);

    expect(getSkImage("https://example.test/0.png")).toBeNull();
    expect(getSkImage("https://example.test/1.png")).not.toBeNull();
    expect(getImageCacheSize()).toBe(MAX_CACHE_SIZE);
  });

  it("퇴거 시 delete 는 프레임 flush 뒤로 미룬다", async () => {
    await loadUrls(MAX_CACHE_SIZE);
    releaseSkImage("https://example.test/0.png");
    drainPendingWasmDisposals();

    const evicted = createdImages[0];
    await loadUrls(1, MAX_CACHE_SIZE);

    // 이미 draw 로 제출된 SkImage 를 flush 전에 파괴하면 그 draw 가 소실된다
    expect(evicted.delete).not.toHaveBeenCalled();
    expect(getPendingWasmDisposalCount()).toBeGreaterThan(0);

    drainPendingWasmDisposals();
    expect(evicted.delete).toHaveBeenCalledTimes(1);
  });

  it("drag subtree가 참조한 mask image는 Picture를 먼저 폐기한다", async () => {
    await loadUrls(MAX_CACHE_SIZE);
    const maskImage = getSkImage("https://example.test/0.png");
    expect(maskImage).not.toBeNull();

    const picture = { delete: vi.fn() };
    storeDragSubtreePicture(
      "drag-root",
      {},
      1,
      picture as unknown as SkPicture,
      [maskImage! as unknown as SkImage],
      new Set(["drag-root"]),
    );
    releaseSkImage("https://example.test/0.png");
    drainPendingWasmDisposals();

    const evictedImage = createdImages[0];
    await loadUrls(1, MAX_CACHE_SIZE);

    expect(picture.delete).not.toHaveBeenCalled();
    expect(evictedImage.delete).not.toHaveBeenCalled();
    expect(getPendingWasmDisposalCount()).toBe(2);

    drainPendingWasmDisposals();
    expect(picture.delete).toHaveBeenCalledTimes(1);
    expect(evictedImage.delete).toHaveBeenCalledTimes(1);
    expect(picture.delete.mock.invocationCallOrder[0]).toBeLessThan(
      evictedImage.delete.mock.invocationCallOrder[0]!,
    );
  });
});
