/**
 * CanvasKit 이미지 캐시
 *
 * URL → CanvasKit Image(SkImage) 변환 및 캐싱을 담당한다.
 * fontManager.ts 패턴을 따르며, 이미지를 fetch → 브라우저 코덱 (`createImageBitmap`) → texture-backed
 * SkImage 로 로딩한다 (ADR-270 Phase 3a — SW surface 는 readback, 옛 경로는 `MakeImageFromEncoded`).
 *
 * - refCount 기반 참조 관리
 * - LRU 퇴거 정책 (MAX_CACHE_SIZE 초과 시 최소 참조 엔트리 제거)
 * - CORS 모드 설정 (외부 이미지 지원)
 * - 로딩 완료 시 Canvas 재렌더 트리거 콜백 지원 (specShapeConverter 연동)
 *
 * @see docs/RENDERING_ARCHITECTURE.md §5.11 이미지 렌더링
 */

import type { CanvasKit, Image as SkImage } from "canvaskit-wasm";
import {
  getCanvasKit,
  initCanvasKit,
  isCanvasKitInitialized,
} from "./initCanvasKit";
import {
  IMAGE_CACHE_BYTE_BUDGET,
  IMAGE_CACHE_MAX_ENTRIES as MAX_CACHE_SIZE,
} from "./canvasMemoryBudget";
import { registerSkiaCacheDestroy } from "./disposable";
import {
  drainPendingWasmDisposals,
  scheduleWasmDisposal,
} from "./deferredDisposal";
import { resolveAssetUrlAsync } from "@composition/shared";
import { renderCounters, renderDebug } from "./renderCounters";
import {
  clearUnreadablePictures,
  noteUnreadablePicture,
} from "./unreadablePictures";

// ============================================
// 재렌더 트리거 콜백 레지스트리
// ============================================

/**
 * 이미지 로딩 완료 시 호출할 콜백 목록 — 인자는 완료한 이미지의 캐시 키 (URL · `asset:` ref 그대로).
 * Canvas 는 그 URL 을 조회한 요소만 다시 기록한다 (ADR-270 Phase 1 — `readImagesOf`).
 */
const loadCallbacks = new Set<(url: string) => void>();

/**
 * 이미지 로딩 완료 시 호출할 콜백을 등록한다.
 * @returns 등록 해제 함수
 */
export function registerImageLoadCallback(
  cb: (url: string) => void,
): () => void {
  loadCallbacks.add(cb);
  return () => {
    loadCallbacks.delete(cb);
  };
}

/** 등록된 모든 콜백을 호출한다 */
function notifyImageLoaded(url: string): void {
  for (const cb of loadCallbacks) {
    cb(url);
  }
}

// ============================================
// 조회 기록 (ADR-270 Phase 1)
// ============================================

/** `readImagesOf` 안에서 `getSkImage` 가 조회한 URL (hit · miss 모두). */
let imageReads: Set<string> | undefined;

/** 이미지가 아닌 파일의 조회 (ADR-352 — 차트 데이터 파일) — 받으면 같은 길로 그 요소만 다시 그린다. */
export function noteImageRead(url: string): void {
  imageReads?.add(url);
}

/**
 * `build` 가 조회한 이미지 URL 을 함께 돌려준다 — node data 를 만드는 동안의 조회가 그 요소의 이미지다.
 * miss 인 fill 층은 node data 에서 빠지므로 (`imageFillItemToSkia` → null) 결과에서 URL 을 복구할 수 없다.
 */
export function readImagesOf<T>(build: () => T): [T, ReadonlySet<string>] {
  const outer = imageReads;
  const reads = new Set<string>();
  imageReads = reads;
  try {
    return [build(), reads];
  } finally {
    imageReads = outer;
  }
}

// ============================================
// 퇴거 리스너 (ADR-153 Phase 3 — R2 해제 순서)
// ============================================

/**
 * 캐시된 SkImage 가 `.delete()` 되기 **직전** 호출되는 리스너.
 * record 된 SkPicture 가 이미지를 내부 ref 하므로, 참조 Picture 를 먼저
 * 해제해야 한다 (해제 순서: Picture → Image). nodePictureCache 가 구독한다.
 */
type ImageEvictionListener = (image: SkImage) => void;

const evictionListeners = new Set<ImageEvictionListener>();

/** SkImage 퇴거 리스너를 등록한다. @returns 등록 해제 함수 */
export function registerImageEvictionListener(
  cb: ImageEvictionListener,
): () => void {
  evictionListeners.add(cb);
  return () => {
    evictionListeners.delete(cb);
  };
}

/**
 * 캐시된 SkImage 해제의 **단일 경로**.
 * 리스너 통지가 폐기보다 먼저라는 순서를 함수 경계로 보장한다 —
 * 호출 규율로 두면 새 퇴거 경로가 추가될 때 조용히 깨진다 (R2).
 *
 * 실제 `.delete()` 는 지연 큐 경유다. 퇴거는 `loadSkImage` 의 비동기 완료
 * 안에서도 일어나므로 프레임의 record 와 flush 사이에 낄 수 있는데, 이미
 * draw 로 제출된 SkImage 를 flush 전에 파괴하면 그 draw 가 소실된다
 * (deferredDisposal.ts §규율 — "프레임 중 캐시 퇴거의 delete 는 전부 이 큐").
 */
function destroyCachedImage(image: SkImage): void {
  for (const cb of evictionListeners) {
    cb(image); // 해제 순서: Picture → Image
  }
  scheduleWasmDisposal(image);
}

// 엔트리 수 · 바이트 상한은 예산 표 (`canvasMemoryBudget.ts`, ADR-273) — 기존 import 경로를 위해 다시 낸다.
export { IMAGE_CACHE_BYTE_BUDGET };
let estimatedBytes = 0;

export function getImageCacheMemory() {
  return {
    estimatedBytes,
    budgetBytes: IMAGE_CACHE_BYTE_BUDGET,
    overBudget: estimatedBytes > IMAGE_CACHE_BYTE_BUDGET,
  };
}

interface CacheEntry {
  image: SkImage;
  /** The image's own size when the bitmap is not at it (a vector image — `decodeVector`). */
  natural?: ImageNaturalDimensions;
  /** An aspect-keeping SVG's text and the rasters drawn of it for other viewports. */
  vector?: VectorSource;
  estimatedBytes: number;
  refCount: number;
  /** 마지막 접근 시각 (LRU 퇴거용) */
  lastAccess: number;
  /** 마지막으로 조회된 bind epoch (`beginImageEpoch`). */
  epoch: number;
}

/**
 * full rebind 마다 오르는 epoch. 노드 데이터는 bind 때 이미지를 조회하므로 (`getSkImage`), full
 * rebind 를 두 번 지나도록 조회되지 않은 이미지는 어떤 노드 데이터도 쥐고 있지 않다 — refCount 와
 * 무관하게 퇴거 후보다. releaseSkImage 호출처가 없어 refCount 만으로는 아무것도 퇴거되지 않고
 * 캐시가 상한 없이 컸다 (2026-10-05 감사 L1). 직전 epoch 까지 남기는 것은 bind 밖에서 매 프레임
 * 조회하는 mask 이미지를 위해서다.
 */
let imageEpoch = 0;

/** A full scene bind starts: images unseen for two binds become eviction candidates. */
export function beginImageEpoch(): void {
  imageEpoch += 1;
  for (const entry of cache.values())
    if (entry.vector) trimVectorViewports(entry.vector);
  trimImageCache();
}

function isPinned(entry: CacheEntry): boolean {
  return entry.refCount > 0 && entry.epoch >= imageEpoch - 1;
}

/** A raster looked up in this bind or the one before: node data may hold its handle. */
function seenLately(raster: { epoch: number }): boolean {
  return raster.epoch >= imageEpoch - 1;
}

// ============================================
// 이미지 자연 치수 캐시 (object-fit · fill 배치용)
// ============================================

/**
 * How an SVG lays its `viewBox` out in a box of another aspect (`preserveAspectRatio`, default
 * `xMidYMid meet`). Where CSS stretches a bitmap (`background-size: 100% 100%`), the browser gives
 * the vector the stretched box as its viewport — the drawing keeps its aspect inside it.
 */
export interface VectorAspect {
  /** The `viewBox`'s size (user units). */
  viewWidth: number;
  viewHeight: number;
  /** Where the leftover (or cropped) space goes on each axis: 0 start · 0.5 middle · 1 end. */
  alignX: number;
  alignY: number;
  /** `slice` — the viewBox covers the viewport (cropped); else `meet` — it fits whole. */
  slice: boolean;
}

export interface ImageNaturalDimensions {
  width: number;
  height: number;
  /** An SVG with a `viewBox` whose `preserveAspectRatio` is not `none` — see {@link VectorAspect}. */
  aspect?: VectorAspect;
}

/** The size of an SVG that keeps its aspect ({@link VectorAspect} recorded). */
export type VectorNaturalDimensions = ImageNaturalDimensions & {
  aspect: VectorAspect;
};

/** The `viewBox`'s scale and origin in a `width × height` viewport. */
function viewBoxIn(aspect: VectorAspect, width: number, height: number) {
  const sx = width / aspect.viewWidth;
  const sy = height / aspect.viewHeight;
  const scale = aspect.slice ? Math.max(sx, sy) : Math.min(sx, sy);
  return {
    scale,
    x: (width - aspect.viewWidth * scale) * aspect.alignX,
    y: (height - aspect.viewHeight * scale) * aspect.alignY,
  };
}

/**
 * Natural pixels of an aspect-keeping SVG → a `width × height` viewport, as the browser draws it
 * there: the uniform scale and offset that put the drawing's `viewBox` where the viewport's
 * `preserveAspectRatio` layout puts it (row-major 3 × 3). The natural-size drawing is the same
 * layout in the SVG's own size, so the `viewBox` is matched, not the bitmap's edges.
 */
export function vectorViewportMatrix(
  natural: VectorNaturalDimensions,
  width: number,
  height: number,
): Float32Array {
  const own = viewBoxIn(natural.aspect, natural.width, natural.height);
  const box = viewBoxIn(natural.aspect, width, height);
  const scale = box.scale / own.scale;
  return Float32Array.of(
    scale,
    0,
    box.x - own.x * scale,
    0,
    scale,
    box.y - own.y * scale,
    0,
    0,
    1,
  );
}

/** URL → 자연 치수 캐시 (이미지 로드 후 동기적 조회용)
 * HMR-resilient: window 전역에 저장하여 모듈 리로드 시에도 유지 */
const dimensionsCache: Map<string, ImageNaturalDimensions> =
  ((globalThis as Record<string, unknown>).__composition_imageDimsCache as Map<
    string,
    ImageNaturalDimensions
  >) ??
  ((globalThis as Record<string, unknown>).__composition_imageDimsCache =
    new Map<string, ImageNaturalDimensions>());

/**
 * 이미지의 자연 치수를 동기적으로 조회한다 — 디코딩 결과에서 1 회 기록된 원본 크기.
 * 소비자는 그리기 배치 (object-fit content rect · image fill 행렬) 와 Image 의 내용 크기다 — Fit
 * content Image 의 폭, 폭을 따라가는 높이 (composition root 의 `imageSize` — `catalogImageSize`).
 * dimensionsCache 에 없으면 CanvasKit cache 에서 복구 시도.
 */
export function getImageNaturalDimensions(
  url: string,
): ImageNaturalDimensions | null {
  const cached = dimensionsCache.get(url);
  if (cached) return cached;

  // CanvasKit cache에 이미지가 있으면 거기서 dimensions 복구
  const entry = cache.get(url);
  if (entry) {
    const dims = entry.natural ?? {
      width: entry.image.width(),
      height: entry.image.height(),
    };
    dimensionsCache.set(url, dims);
    return dims;
  }

  return null;
}

/**
 * ADR-270 Phase 2: 그리기 배치가 읽는 원본 치수 — 그릴 bitmap 의 크기와 따로다 (bitmap 이미지는 같고,
 * SVG 는 bitmap 이 더 크다 — `decodeVector`). `bitmap` 은 그 URL 의 캐시 hit.
 */
export function imageNaturalSizeOf(
  url: string,
  bitmap: SkImage,
): ImageNaturalDimensions {
  return (
    getImageNaturalDimensions(url) ?? {
      width: bitmap.width(),
      height: bitmap.height(),
    }
  );
}

/** URL → CanvasKit Image 캐시 */
const cache = new Map<string, CacheEntry>();

/** 진행 중인 로딩 Promise (중복 요청 방지) */
const pending = new Map<string, Promise<SkImage | null>>();

/** 캐시 세대 번호 — clearImageCache() 시 증가하여 in-flight 결과를 무효화 (I-H5) */
let cacheGeneration = 0;

/**
 * Addresses whose fetch failed → until when (`performance.now()`) a load of them asks nothing. A
 * record is built again on every edit of its element — and on the completion that gives a failed
 * picture its size — so an unremembered failure was a request each time (2026-12-24: five height
 * edits, five requests). In memory only: a reload asks again, another address is a new one.
 *
 * - `Infinity` — a failure that will not pass: the `<img>` reads the address (the CORS header is
 *   what is missing — `readUndrawnPictureSize`), or the answer was 404 · 410.
 * - a time — one that may pass (another answer that is not ok, a connection that failed for the
 *   `<img>` too): the first load after it asks again, and so does the first after the browser is
 *   back online. The Preview's `<img>` shows a picture once it is there; remembered for good, a
 *   project opened while the network dropped kept the Canvas's placeholders until a reload.
 *
 * Nothing is asked by a timer — a load belongs to a record being built, and no frame is made for it.
 */
const failedLoads = new Map<string, number>();

/** How long (ms) a failure that may pass keeps its address from being asked again. */
const TRANSIENT_FAILURE_MS = 30_000;

/** Whether a load of `url` is to ask nothing; a failure past its time is forgotten here. */
function failureRemembered(url: string): boolean {
  const until = failedLoads.get(url);
  if (until === undefined) return false;
  if (performance.now() < until) return true;
  failedLoads.delete(url);
  return false;
}

/** Back online: the failures that may pass are asked again at their next load. */
function forgetTransientFailures(): void {
  for (const [url, until] of failedLoads)
    if (until !== Infinity) failedLoads.delete(url);
}

if (typeof window !== "undefined") {
  window.addEventListener("online", forgetTransientFailures);
  // HMR: the replaced module's listener goes with it (its map is not this one).
  if (import.meta.hot)
    import.meta.hot.dispose(() => {
      window.removeEventListener("online", forgetTransientFailures);
    });
}

/**
 * URL에서 이미지를 로드하여 CanvasKit Image로 변환한다.
 * 캐시된 이미지가 있으면 즉시 반환한다.
 *
 * @returns CanvasKit Image 또는 null (로딩 실패)
 */
export async function loadSkImage(url: string): Promise<SkImage | null> {
  if (!url || unread) return null;

  // Components의 템플릿 원본에는 치환 전 src("{avatar}")가 남아 있다.
  // URL로 요청하면 dev 서버의 HTML fallback을 이미지로 decode하게 된다.
  // 원본 바인딩은 보존하고 실제 값으로 치환된 뒤에만 이미지를 로드한다.
  if (/^\s*\{[^{}]+\}\s*$/.test(url)) return null;

  if (failureRemembered(url)) return null;

  const requestGeneration = cacheGeneration;

  // 문서/fixture는 CanvasKit WASM 초기화와 병렬로 store에 들어올 수 있다.
  // 여기서 null로 조기 반환하면 StoreRenderBridge가 src를 이미 본 것으로
  // 기록해 같은 문서 수명 동안 재시도하지 않으므로 raster가 영구 placeholder로
  // 남는다. initCanvasKit의 전역 Promise가 중복 초기화를 막으므로 준비 완료를
  // 기다린 뒤 최초 fetch/decode를 계속한다.
  if (!isCanvasKitInitialized()) {
    try {
      await initCanvasKit();
    } catch {
      // 호출부는 fire-and-forget이며 반환 계약은 실패 시 null이다. 초기화 자체의
      // 진단은 initAllWasm 소유이므로 여기서 rejection을 다시 전파하지 않는다.
      return null;
    }
  }

  // 초기화 대기 중 canvas teardown/clear가 발생한 요청은 이후 fetch/decode로
  // 살아나면 안 된다. cache generation을 준비 대기 전부터 고정한다.
  if (cacheGeneration !== requestGeneration) {
    return null;
  }

  // 캐시 히트
  const entry = cache.get(url);
  if (entry) {
    entry.refCount++;
    entry.lastAccess = performance.now();
    entry.epoch = imageEpoch;
    return entry.image;
  }

  // 이미 로딩 중이면 대기 (refCount는 캐시 등록 후 별도 증가)
  const existing = pending.get(url);
  if (existing) {
    const genBefore = cacheGeneration;
    const image = await existing;
    // 대기 중 캐시가 초기화되었으면 stale 결과 무시 (I-H5)
    if (cacheGeneration !== genBefore) {
      return null;
    }
    if (image) {
      const cachedEntry = cache.get(url);
      if (cachedEntry) {
        cachedEntry.refCount++;
        cachedEntry.lastAccess = performance.now();
        cachedEntry.epoch = imageEpoch;
      }
    }
    return image;
  }

  const currentGeneration = cacheGeneration;
  const decoding = fetchAndDecode(url);
  const promise = decoding.then((decoded) =>
    decoded && "image" in decoded ? decoded.image : null,
  );
  pending.set(url, promise);

  try {
    const decoded = await decoding;
    const image = decoded && "image" in decoded ? decoded.image : null;
    pending.delete(url);

    // fetch 중 캐시가 초기화되었으면 stale 이미지 폐기 (I-H5)
    if (cacheGeneration !== currentGeneration) {
      image?.delete();
      return null;
    }

    if (decoded && "image" in decoded) {
      const bytes = decoded.image.width() * decoded.image.height() * 4;
      const { natural, source } = decoded;
      cache.set(url, {
        image: decoded.image,
        ...(natural ? { natural } : {}),
        ...(natural?.aspect && source !== undefined
          ? { vector: vectorSourceOf(source) }
          : {}),
        estimatedBytes: bytes,
        refCount: 1,
        lastAccess: performance.now(),
        epoch: imageEpoch,
      });
      estimatedBytes += bytes;
      trimImageCache();
      // 자연 치수 캐시 저장 (object-fit · fill 배치용 — SVG 는 bitmap 크기가 아니라 자기 크기)
      dimensionsCache.set(
        url,
        natural ?? {
          width: decoded.image.width(),
          height: decoded.image.height(),
        },
      );
      // 이미지 로딩 완료 → Canvas 재렌더 트리거 (specShapeConverter 연동)
      if (process.env.NODE_ENV === "development")
        renderCounters.imageCompletions += 1;
      notifyImageLoaded(url);
    } else if (decoded) {
      // Remembered before the size's completion: the records it builds again ask nothing.
      failedLoads.set(
        url,
        decoded.gone ? Infinity : performance.now() + TRANSIENT_FAILURE_MS,
      );
      if (decoded.unread !== undefined)
        void readUndrawnPictureSize(url, decoded.unread, currentGeneration);
    }
    return image;
  } catch {
    pending.delete(url);
    return null;
  }
}

let unread = false;
/**
 * Build node data with no picture read (ADR-311 — an illustration draws a picture's place): for the
 * synchronous span of `run` a look-up finds none, loads none and touches no entry's age, so the data
 * is the same whether or not the live Canvas has the picture. A Chart's data file is held the same way
 * (`chartFileDrawing`).
 */
export function withPicturesUnread<T>(run: () => T): T {
  const previous = unread;
  unread = true;
  try {
    return run();
  } finally {
    unread = previous;
  }
}
/** Whether `withPicturesUnread` is under way: an image fill then stands for its picture without one. */
export const picturesUnread = (): boolean => unread;

/**
 * 캐시에서 동기적으로 이미지를 조회한다.
 * 로딩이 완료된 이미지만 반환한다.
 */
export function getSkImage(url: string): SkImage | null {
  if (unread) return null;
  imageReads?.add(url);
  const entry = cache.get(url);
  if (entry) {
    entry.lastAccess = performance.now();
    entry.epoch = imageEpoch;
  }
  return entry?.image ?? null;
}

// ============================================
// 늘인 상자의 SVG — viewport 가 그 상자인 raster
// ============================================

/** A raster of an SVG drawn with a viewport other than its own size, and that viewport. */
export interface VectorViewportImage {
  image: SkImage;
  /** The viewport it was drawn with (px) — the raster's size. Laid out as a natural size is. */
  natural: VectorNaturalDimensions;
}

/**
 * The raster of an aspect-keeping SVG for a `width × height` box it is stretched into (CSS
 * `background-size: 100% 100%`), or null — the caller then draws the natural raster through
 * `vectorViewportMatrix`.
 *
 * The browser gives the stretched vector that box as its viewport, so it draws what lies around the
 * `viewBox` there (`meet` leaves the box's free axis to the drawing) and every part of a `slice`.
 * The natural raster holds the SVG's own viewport only, and no matrix brings back what it never
 * drew. So the SVG is drawn again with its root sized to the box's aspect (`decodeVectorViewport`),
 * kept by that aspect — boxes of one aspect share a raster.
 *
 * Null when the box has the SVG's own aspect (the natural raster is that viewport), for an image
 * that is not an aspect-keeping SVG, and until the raster is drawn: it is asked for here, and its
 * completion is notified for `url` (the records that looked `url` up are built again).
 */
export function getVectorViewportImage(
  url: string,
  width: number,
  height: number,
): VectorViewportImage | null {
  imageReads?.add(url);
  const entry = cache.get(url);
  const vector = entry?.vector;
  const natural = entry?.natural;
  if (!entry || !vector || !natural || !(width > 0 && height > 0)) return null;
  const key = viewportAspectKey(width, height);
  if (
    !Number.isFinite(key) ||
    key === viewportAspectKey(natural.width, natural.height)
  )
    return null;
  const viewport = vector.viewports.get(key);
  if (!viewport) {
    askVectorViewport(url, entry, vector, key, width / height);
    return null;
  }
  // The image is seen with its viewport raster: it is never the older of the two.
  entry.lastAccess = viewport.lastAccess = performance.now();
  entry.epoch = viewport.epoch = imageEpoch;
  return viewport;
}

/**
 * 이미지 참조를 해제한다.
 *
 * refCount 가 0 이 되어도 **즉시 폐기하지 않는다** — 엔트리를 캐시에 남겨
 * LRU 퇴거 후보로 둔다. 즉시 폐기하면 후보 풀이 항상 비게 되고, 그러면
 * `evictLRU` 가 아직 참조 중인 이미지를 강제 퇴거하는 경로로 떨어진다
 * (그 위험은 evictLRU 주석 참조).
 */
export function releaseSkImage(url: string): void {
  const entry = cache.get(url);
  if (!entry) return;

  entry.refCount = Math.max(0, entry.refCount - 1);
  trimImageCache();
}

/** 전체 캐시 초기화 */
export function clearImageCache(): void {
  cacheGeneration++; // in-flight fetch 결과를 무효화 (I-H5)
  for (const entry of cache.values()) {
    destroyCachedImage(entry.image);
    if (!entry.vector) continue;
    if (entry.vector.timer !== undefined) clearTimeout(entry.vector.timer);
    for (const viewport of entry.vector.viewports.values())
      destroyCachedImage(viewport.image);
  }
  cache.clear();
  estimatedBytes = 0;
  pending.clear();
  dimensionsCache.clear();
  failedLoads.clear();
  clearUnreadablePictures();
  lastOverflowWarnSize = 0;
  // 프레임 밖 일괄 정리 — 지연 큐를 곧바로 배수 (deferredDisposal.ts §drain 지점)
  drainPendingWasmDisposals();
}

/** 캐시 크기 (디버그용) */
export function getImageCacheSize(): number {
  return cache.size;
}

// 통합 해제 경로 등록 (ADR-153 Phase 2) — 캔버스 teardown 시 SkImage 전량 명시 해제
registerSkiaCacheDestroy("imageCache", clearImageCache);

// ADR-270 Phase 0 (dev, 또는 G4 production 짝용 하니스 빌드 `VITE_COMPOSITION_HARNESS=1` — 일반 빌드는
// 이 분기를 버린다): 하니스가 완료 순서를 정한다 — 다음 완료 통지를 기다리고 (`onLoaded`), 캐시 크기를
// 기록한다 (`stats`). 동작은 바꾸지 않는다.
if (
  (process.env.NODE_ENV === "development" ||
    import.meta.env.VITE_COMPOSITION_HARNESS === "1") &&
  typeof window !== "undefined"
) {
  (window as unknown as Record<string, unknown>).__composition_IMAGE_DEBUG__ = {
    onLoaded: registerImageLoadCallback,
    stats: () => ({
      images: cache.size,
      estimatedBytes,
      pending: pending.size,
      failed: failedLoads.size,
      viewports: [...cache.values()].reduce(
        (count, entry) => count + (entry.vector?.viewports.size ?? 0),
        0,
      ),
    }),
  };
}

// ============================================
// Internal
// ============================================

/** 상한 초과 경고 rate limit 기준선 — 프레임마다 로그가 쌓이지 않게 한다 */
let lastOverflowWarnSize = 0;

/**
 * 퇴거 후보 (`isPinned` 아님 — refCount 0, 또는 두 epoch 동안 조회 없음) 중 가장 오래된 것을
 * 퇴거한다.
 *
 * **참조 중인 엔트리는 퇴거하지 않는다.** 캐시 상한은 미참조
 * 풀에 대한 정책이지 살아 있는 작업 집합에 대한 것이 아니다. 구 구현은
 * 후보가 없으면 가장 오래된 엔트리를 강제 퇴거했는데, SkImage 는
 * `SkiaNodeData.image.bitmap` 에 **핸들로 저장**돼 다음 프레임에도 그려진다
 * (buildImageNodeData / specShapeConverter). 삭제된 핸들에 `.width()` 를 부르는
 * 순간 WASM 이 크래시한다 — 서로 다른 이미지 100개를 넘긴 문서에서 새 이미지를
 * 로드할 때마다 재현된다.
 *
 * 후보가 없으면 퇴거를 건너뛰고 상한을 넘긴다. 그 메모리는 문서가 실제로
 * 참조 중인 이미지 집합이고, 마지막 참조가 풀리는 순간 후보가 되어 다음
 * 삽입에서 정리된다.
 */
function trimImageCache(): void {
  while (
    cache.size > MAX_CACHE_SIZE ||
    estimatedBytes > IMAGE_CACHE_BYTE_BUDGET
  ) {
    if (!evictLRU()) break;
  }
}

function evictLRU(): boolean {
  // The oldest of the images no node data holds and the viewport rasters none can hold.
  let oldest: { at: number; drop: () => void } | undefined;

  for (const [url, entry] of cache) {
    const vector = entry.vector;
    if (vector)
      for (const [key, viewport] of vector.viewports) {
        if (seenLately(viewport)) continue;
        if (!oldest || viewport.lastAccess < oldest.at)
          oldest = {
            at: viewport.lastAccess,
            drop: () => dropVectorViewport(vector, key, viewport),
          };
      }
    if (isPinned(entry)) continue;
    if (!oldest || entry.lastAccess < oldest.at)
      oldest = { at: entry.lastAccess, drop: () => dropEntry(url, entry) };
  }

  if (!oldest) {
    warnCacheOverflow();
    return false;
  }

  oldest.drop();
  return true;
}

/** An image leaves the cache with the viewport rasters drawn of it. */
function dropEntry(url: string, entry: CacheEntry): void {
  const vector = entry.vector;
  if (vector) {
    if (vector.timer !== undefined) clearTimeout(vector.timer);
    vector.asked.clear();
    for (const [key, viewport] of [...vector.viewports])
      dropVectorViewport(vector, key, viewport);
  }
  destroyCachedImage(entry.image);
  cache.delete(url);
  estimatedBytes -= entry.estimatedBytes;
}

/** 참조 중 엔트리만으로 상한을 넘긴 상황을 MAX_CACHE_SIZE 단위로 1회 알린다 */
function warnCacheOverflow(): void {
  if (cache.size < lastOverflowWarnSize + MAX_CACHE_SIZE) return;
  lastOverflowWarnSize = cache.size;
  console.warn(
    `[imageCache] 참조 중인 이미지 ${cache.size}개가 상한(${MAX_CACHE_SIZE})을 넘었습니다. ` +
      `releaseSkImage 를 부르지 않는 획득 경로가 있는지 확인하세요.`,
  );
}

/** A decoded image, with its own size when the bitmap is not at it (a vector image). */
interface DecodedImage {
  image: SkImage;
  natural?: ImageNaturalDimensions;
  /** An SVG's text (`decodeVector`). */
  source?: string;
}

/**
 * A fetch that got no picture — remembered (`failedLoads`).
 *
 * - `gone`: the answer says the picture is not there (404 · 410) — it will not pass.
 * - `unread`: the address, when no response could be read at all (the network, or no CORS
 *   header). An `<img>` may still load it, which tells the two apart.
 */
interface FailedFetch {
  gone?: boolean;
  unread?: string;
}

/** Null: nothing was asked (an unresolved `asset:`) or the bytes are no image — asked again. */
async function fetchAndDecode(
  url: string,
): Promise<DecodedImage | FailedFetch | null> {
  try {
    const ck: CanvasKit = getCanvasKit();

    // ADR-235 — `asset:` 은 해석기로 (IndexedDB 바이트 → blob:). 캐시 키는 원본 ref 그대로.
    //   해석되지 않는 참조는 요청을 내지 않는다.
    const fetchUrl = await resolveAssetUrlAsync(url);
    if (!fetchUrl) return null;

    let response: Response;
    try {
      response = await fetchPicture(fetchUrl);
    } catch (error) {
      console.warn(`[imageCache] Load error: ${url}`, error);
      return { unread: fetchUrl };
    }
    if (!response.ok) {
      console.warn(`[imageCache] Fetch failed: ${url} (${response.status})`);
      return { gone: response.status === 404 || response.status === 410 };
    }

    // An SVG has no bitmap codec: `createImageBitmap(blob)` rejects it and `MakeImageFromEncoded`
    //   gives null, so the Canvas kept the placeholder where the Preview's `<img>` drew the picture
    //   (2026-12-24). Whichever decoder is on, it goes through the browser's own SVG renderer.
    const blob = await response.blob();
    if (isVectorImage(blob, fetchUrl)) {
      const decoded = await decodeVector(ck, blob, fetchUrl);
      if (!decoded) console.warn(`[imageCache] Decode failed: ${url}`);
      return decoded;
    }

    const image = usesBrowserDecoder()
      ? await decodeWithBrowser(ck, blob)
      : decodeEncoded(ck, new Uint8Array(await blob.arrayBuffer()));

    if (!image) {
      console.warn(`[imageCache] Decode failed: ${url}`);
      return null;
    }

    return { image };
  } catch (e) {
    console.warn(`[imageCache] Load error: ${url}`, e);
    return null;
  }
}

/**
 * The picture's response. A fetch that fails is tried once more past the HTTP cache: a server that
 * sends its CORS header only to requests with `Origin`, without `Vary`, lets the answer an `<img>`
 * cached first (no `Origin` — no header) fail every fetch after it. The second failure throws.
 */
async function fetchPicture(fetchUrl: string): Promise<Response> {
  // CORS 모드: 외부 이미지(CDN, 사용자 업로드)도 로드 가능하도록 설정
  const request: RequestInit = { mode: "cors", credentials: "same-origin" };
  try {
    return await fetch(fetchUrl, request);
  } catch {
    return fetch(fetchUrl, { ...request, cache: "reload" });
  }
}

/**
 * The own size of a picture the fetch could not read, from an `<img>` without `crossOrigin` — the
 * request the Preview's `<img>` makes, which needs no CORS header. Its pixels stay unreadable (a
 * texture made of them throws when it is uploaded, in the render loop — measured for the element,
 * its ImageBitmap and a 2D canvas alike), so only the size is kept: the Image lays out as the
 * Preview's and keeps its placeholder. One completion follows, for the layout to take the size.
 *
 * An address the `<img>` reads is one whose failure will not pass (the header is missing), and is
 * remembered for good. One it cannot load either (the network, a missing file) keeps no size and
 * the time its failure was given.
 */
async function readUndrawnPictureSize(
  url: string,
  fetchUrl: string,
  generation: number,
): Promise<void> {
  if (typeof Image === "undefined") return;
  const element = new Image();
  element.decoding = "async";
  element.src = fetchUrl;
  try {
    await element.decode();
  } catch {
    return;
  }
  if (cacheGeneration !== generation) return;
  if (!(element.naturalWidth > 0 && element.naturalHeight > 0)) return;
  // Before the completion: the records it builds again ask nothing.
  failedLoads.set(url, Infinity);
  noteUnreadablePicture(url);
  dimensionsCache.set(url, {
    width: element.naturalWidth,
    height: element.naturalHeight,
  });
  notifyImageLoaded(url);
}

/**
 * ADR-270 Phase 3a: 화면 surface 의 종류 — 브라우저 코덱 결과를 어느 SkImage 로 만들지 정한다.
 * `SkiaRenderer` 가 surface 를 만들 때마다 알린다. 알리기 전 (null) 에는 옛 디코더를 쓴다.
 */
let imageBackend: "gpu" | "sw" | null = null;

export function setImageBackend(backend: "gpu" | "sw" | null): void {
  imageBackend = backend;
}

function usesBrowserDecoder(): boolean {
  if (process.env.NODE_ENV === "development" && renderDebug.imageDecoderLegacy)
    return false;
  return imageBackend !== null && typeof createImageBitmap === "function";
}

/** 옛 디코더 — WASM 코덱, 지연 디코딩이라 첫 그리기 프레임 안에서 메인 스레드가 디코딩한다. */
function decodeEncoded(ck: CanvasKit, data: Uint8Array): SkImage | null {
  if (process.env.NODE_ENV === "development")
    renderCounters.imageEncodedDecodeCalls += 1;
  return ck.MakeImageFromEncoded(data);
}

/**
 * 브라우저 코덱 (`createImageBitmap` — 메인 밖 디코딩, Preview 의 `<img>` 와 같은 조건).
 *
 * - GPU surface: `MakeLazyImageFromTextureSource` — texture-backed. 텍스처는 **그리는 GL context 에서**
 *   만든다 (CanvasKit 의 generator 가 source 를 쥐고 context 마다 `texImage2D`) — 그래서 context 소실 ·
 *   복원 (ADR-273 소유자가 새 GrDirectContext 를 만든다) 뒤에도 같은 SkImage 가 새 context 에 다시 올라간다.
 *   ImageBitmap 은 generator 가 쥐고 (`freeSrc` 는 VideoFrame 만 닫는다) SkImage 와 함께 GC 된다 —
 *   `close()` 를 부르면 다음 context 의 업로드가 빈 source 를 읽는다.
 * - SW surface: texture 가 없다 — 2D canvas 에 그린 뒤 readback (`MakeImageFromCanvasImageSource`) 하고
 *   bitmap 을 닫는다.
 *
 * 옵션은 `MakeImageFromEncoded` 와 같은 픽셀이 되게 고정한다 (R6 — live 0 px): **unpremul** 로 둔다. Skia 코덱은
 * RGBA PNG 를 unpremul 이미지로 올리고 Decal 가장자리 · 반투명 픽셀의 보간을 그 값으로 한다 — premultiply 한
 * bitmap 은 줌 0.3 에서 상자 가장자리 줄이 최대 32 단계 · 반투명 이미지 안이 1 단계 달랐다 (2026-10-18).
 * 색 공간 변환은 기본 (sRGB 로 — Skia 의 color-managed 디코딩과 같다).
 */
async function decodeWithBrowser(
  ck: CanvasKit,
  blob: Blob,
): Promise<SkImage | null> {
  return skImageOfBitmap(
    ck,
    await createImageBitmap(blob, {
      premultiplyAlpha: "none",
      colorSpaceConversion: "default",
    }),
  );
}

/** The SkImage of a decoded bitmap for the screen surface's kind (see `decodeWithBrowser`). */
function skImageOfBitmap(ck: CanvasKit, bitmap: ImageBitmap): SkImage | null {
  const { width, height } = bitmap;
  if (imageBackend === "gpu") {
    if (process.env.NODE_ENV === "development")
      renderCounters.imageTextureImages += 1;
    return ck.MakeLazyImageFromTextureSource(
      bitmap,
      {
        width,
        height,
        colorType: ck.ColorType.RGBA_8888,
        alphaType: ck.AlphaType.Unpremul,
        colorSpace: ck.ColorSpace.SRGB,
      },
      false,
    );
  }
  try {
    if (process.env.NODE_ENV === "development") {
      renderCounters.imageSwFallbacks += 1;
      renderCounters.imageReadbackBytes += width * height * 4;
    }
    return ck.MakeImageFromCanvasImageSource(bitmap);
  } finally {
    bitmap.close();
  }
}

/**
 * The long side (px) an SVG is drawn at. The Preview draws the vector at the box's device size; the
 * Canvas draws this bitmap scaled, so a small SVG is drawn larger than its own size: four times
 * (a box at its own size stays sharp to 200% zoom on a 2x screen), 512 at least (an icon — 1 MB of
 * the cache's byte budget, as many icons as a page has) and 1024 at most. An SVG whose own size is
 * larger is drawn at it, 2048 at most.
 */
const VECTOR_RASTER_FACTOR = 4;
const VECTOR_RASTER_MIN_SIDE = 512;
const VECTOR_RASTER_ENLARGED_SIDE = 1024;
const VECTOR_RASTER_MAX_SIDE = 2048;

/** The long side an SVG of own long side `long` is drawn at. */
function vectorRasterSide(long: number): number {
  const enlarged = Math.min(
    VECTOR_RASTER_ENLARGED_SIDE,
    Math.max(VECTOR_RASTER_MIN_SIDE, long * VECTOR_RASTER_FACTOR),
  );
  return Math.min(VECTOR_RASTER_MAX_SIDE, Math.max(long, enlarged));
}

function isVectorImage(blob: Blob, fetchUrl: string): boolean {
  const type = blob.type.split(";")[0]!.trim().toLowerCase();
  return (
    type === "image/svg+xml" || /^data:image\/svg\+xml[;,]/i.test(fetchUrl)
  );
}

const ALIGN: Readonly<Record<string, number>> = { min: 0, mid: 0.5, max: 1 };

/** The root element's start tag. */
const SVG_ROOT = /<svg\b[^>]*>/i;

/**
 * The root element's `viewBox` layout — undefined without a `viewBox`, with an empty one, or with
 * `preserveAspectRatio="none"` (the drawing is stretched as a bitmap is).
 */
function vectorAspectOf(source: string): VectorAspect | undefined {
  const root = SVG_ROOT.exec(source)?.[0];
  const box = root && /\sviewBox\s*=\s*["']([^"']*)["']/i.exec(root)?.[1];
  if (!box) return undefined;
  const [, , viewWidth, viewHeight] = box
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (!(viewWidth! > 0 && viewHeight! > 0)) return undefined;
  const value =
    /\spreserveAspectRatio\s*=\s*["']([^"']*)["']/i.exec(root)?.[1] ?? "";
  if (/\bnone\b/i.test(value)) return undefined;
  const align = /\bx(Min|Mid|Max)Y(Min|Mid|Max)\b/i.exec(value);
  return {
    viewWidth: viewWidth!,
    viewHeight: viewHeight!,
    alignX: align ? ALIGN[align[1]!.toLowerCase()]! : 0.5,
    alignY: align ? ALIGN[align[2]!.toLowerCase()]! : 0.5,
    slice: /\bslice\b/i.test(value),
  };
}

function blobDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * An SVG through the browser's renderer (the Preview's `<img>` draws it the same way): an image
 * element → a 2D canvas at the raster size → the bitmap the bitmap path makes its SkImage of.
 *
 * - The element reads a `data:` URL, not a `blob:` one: an SVG with a `foreignObject` read from a
 *   `blob:` URL makes a bitmap that fails when it is uploaded as a texture — in the render loop,
 *   outside this function's catch (an uploaded asset resolves to `blob:`).
 * - `createImageBitmap(element)` is not used: it rejects an SVG without its own size (a `viewBox`
 *   alone). The element's `naturalWidth` · `naturalHeight` is the size CSS `object-fit` reads.
 * - Without a GPU surface the canvas is read back (no decoder kind to wait for).
 */
async function decodeVector(
  ck: CanvasKit,
  blob: Blob,
  fetchUrl: string,
): Promise<DecodedImage | null> {
  if (typeof document === "undefined") return null;
  const element = new Image();
  element.decoding = "async";
  element.src = /^data:/i.test(fetchUrl) ? fetchUrl : await blobDataUrl(blob);
  await element.decode();
  if (!(element.naturalWidth > 0 && element.naturalHeight > 0)) return null;
  const source = await blob.text();
  const natural: ImageNaturalDimensions = {
    width: element.naturalWidth,
    height: element.naturalHeight,
    aspect: vectorAspectOf(source),
  };
  const long = Math.max(natural.width, natural.height);
  const scale = vectorRasterSide(long) / long;
  const image = await rasterOf(
    ck,
    element,
    Math.max(1, Math.round(natural.width * scale)),
    Math.max(1, Math.round(natural.height * scale)),
  );
  return image && { image, natural, source };
}

/** A decoded SVG element drawn `width × height` px: a texture image on a GPU surface, else read back. */
async function rasterOf(
  ck: CanvasKit,
  element: HTMLImageElement,
  width: number,
  height: number,
): Promise<SkImage | null> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.drawImage(element, 0, 0, width, height);
  return imageBackend === "gpu" && typeof createImageBitmap === "function"
    ? skImageOfBitmap(
        ck,
        await createImageBitmap(canvas, {
          premultiplyAlpha: "none",
          colorSpaceConversion: "default",
        }),
      )
    : ck.MakeImageFromCanvasImageSource(canvas);
}

// ============================================
// Viewport rasters (`getVectorViewportImage`)
// ============================================

/**
 * How many viewport rasters one SVG keeps. Past it the least recently drawn go — of those no node
 * data can hold (`seenLately`: a raster's handle sits in the node data of the box that drew it, as
 * an image's does, and an image fill is drawn without a deleted-handle check). The rasters a
 * document draws now are never dropped, whatever their count.
 */
const VECTOR_VIEWPORT_MAX_PER_IMAGE = 4;

/**
 * Aspect steps per doubling of width / height: boxes within a step share a raster (0.07 % — under
 * a pixel in 1,000). The raster is laid out by its own viewport (`vectorViewportMatrix`), so the
 * `viewBox` sits exactly where the box puts it; only what lies at the box's far edges can differ.
 */
const VECTOR_VIEWPORT_ASPECT_STEPS = 1024;

/**
 * How long (ms) an asked aspect waits before it is drawn. A box being resized asks another aspect
 * every frame; each raster would stay until two binds pass (node data may hold it), so only the
 * aspect the box stops at is drawn. Meanwhile the natural raster is drawn, as before.
 */
const VECTOR_VIEWPORT_SETTLE_MS = 120;

/** A viewport raster in the cache. */
interface VectorViewport extends VectorViewportImage {
  estimatedBytes: number;
  lastAccess: number;
  /** The bind epoch it was last looked up in (`seenLately`). */
  epoch: number;
}

interface VectorSource {
  /** The SVG's text — a viewport raster is drawn from it, not fetched again. */
  text: string;
  /** Aspect key → the raster drawn with a viewport of that aspect. */
  viewports: Map<number, VectorViewport>;
  /** Aspects asked and not drawn yet → the box's width / height, and the pass that asked last. */
  asked: Map<number, { ratio: number; pass: number }>;
  /** Aspects being drawn now (asked again meanwhile: the same drawing answers). */
  drawing: Set<number>;
  /** Aspects whose raster could not be drawn — not asked again. */
  failed: Set<number>;
  /** The settle timer of `asked`. */
  timer?: ReturnType<typeof setTimeout>;
}

function vectorSourceOf(text: string): VectorSource {
  return {
    text,
    viewports: new Map(),
    asked: new Map(),
    drawing: new Set(),
    failed: new Set(),
  };
}

function viewportAspectKey(width: number, height: number): number {
  return Math.round(Math.log2(width / height) * VECTOR_VIEWPORT_ASPECT_STEPS);
}

/**
 * Lookups made in one synchronous run (a bind, a frame's update) are one pass: the boxes recorded
 * together. The count moves on once that run ends.
 */
let viewportPass = 0;
let viewportPassOpen = false;

function currentViewportPass(): number {
  if (!viewportPassOpen) {
    viewportPassOpen = true;
    queueMicrotask(() => {
      viewportPassOpen = false;
      viewportPass += 1;
    });
  }
  return viewportPass;
}

/** A box asks for the raster of its aspect: it is drawn once no other aspect is asked for a while. */
function askVectorViewport(
  url: string,
  entry: CacheEntry,
  vector: VectorSource,
  key: number,
  ratio: number,
): void {
  if (vector.failed.has(key) || vector.drawing.has(key)) return;
  const pass = currentViewportPass();
  const asked = vector.asked.get(key);
  if (asked) {
    asked.pass = pass;
    return;
  }
  vector.asked.set(key, { ratio, pass });
  if (vector.timer !== undefined) clearTimeout(vector.timer);
  vector.timer = setTimeout(() => {
    vector.timer = undefined;
    void drawAskedViewports(url, entry, vector);
  }, VECTOR_VIEWPORT_SETTLE_MS);
}

/**
 * Draw the aspects the last pass asked for, one at a time (an image has one drawing in progress),
 * then notify one completion for the URL. An aspect only earlier passes asked for is dropped: it is
 * a size the box has left (a resize), and a box that still has it asks again when the completion
 * builds its record — every owner of the URL is built again, so the last aspect of each is drawn.
 */
async function drawAskedViewports(
  url: string,
  entry: CacheEntry,
  vector: VectorSource,
): Promise<void> {
  if (vector.drawing.size || !vector.asked.size) return;
  if (cache.get(url) !== entry || !entry.natural?.aspect) return;
  const natural: VectorNaturalDimensions = {
    ...entry.natural,
    aspect: entry.natural.aspect,
  };
  const generation = cacheGeneration;
  let last = -1;
  for (const { pass } of vector.asked.values()) last = Math.max(last, pass);
  const batch = [...vector.asked].filter(([, asked]) => asked.pass === last);
  let changed = batch.length < vector.asked.size;
  vector.asked.clear();
  for (const [key] of batch) vector.drawing.add(key);

  for (const [key, { ratio }] of batch) {
    let drawn: VectorViewportImage | null = null;
    try {
      drawn = await decodeVectorViewport(
        getCanvasKit(),
        vector.text,
        natural,
        ratio,
      );
    } catch (error) {
      console.warn(`[imageCache] Viewport raster failed: ${url}`, error);
    }
    // The image left the cache meanwhile (cleared · evicted): nothing looks this raster up.
    if (cacheGeneration !== generation || cache.get(url) !== entry) {
      drawn?.image.delete();
      return;
    }
    vector.drawing.delete(key);
    if (!drawn) {
      vector.failed.add(key);
      continue;
    }
    const bytes = drawn.image.width() * drawn.image.height() * 4;
    vector.viewports.set(key, {
      ...drawn,
      estimatedBytes: bytes,
      lastAccess: performance.now(),
      epoch: imageEpoch,
    });
    estimatedBytes += bytes;
    changed = true;
  }

  trimVectorViewports(vector);
  trimImageCache();
  if (changed) notifyImageLoaded(url);
  // Asked while this ran, and settled: drawn now.
  if (vector.asked.size && vector.timer === undefined)
    void drawAskedViewports(url, entry, vector);
}

function trimVectorViewports(vector: VectorSource): void {
  while (vector.viewports.size > VECTOR_VIEWPORT_MAX_PER_IMAGE) {
    let oldest: [number, VectorViewport] | undefined;
    for (const item of vector.viewports) {
      if (seenLately(item[1])) continue;
      if (!oldest || item[1].lastAccess < oldest[1].lastAccess) oldest = item;
    }
    if (!oldest) return;
    dropVectorViewport(vector, oldest[0], oldest[1]);
  }
}

function dropVectorViewport(
  vector: VectorSource,
  key: number,
  viewport: VectorViewport,
): void {
  destroyCachedImage(viewport.image);
  vector.viewports.delete(key);
  estimatedBytes -= viewport.estimatedBytes;
}

/**
 * The viewport (whole px) of aspect `ratio` (width / height) an SVG is drawn with for a box of that
 * aspect: what the box shows of the drawing — the `viewBox`, and on the other axis what a `meet`
 * leaves around it or a `slice` keeps of it — at the natural raster's rule (`vectorRasterSide` of
 * that extent at the SVG's own scale).
 *
 * The axis the `viewBox` spans whole sets the scale and the other is rounded up from it, so the
 * raster covers the box (a `slice`'s other axis stays inside the `viewBox`, which keeps the first
 * axis the one it spans). The raster is laid out by this viewport, not by the asked ratio.
 */
function vectorViewportSize(
  natural: VectorNaturalDimensions,
  ratio: number,
): { width: number; height: number } {
  const { aspect } = natural;
  const own = viewBoxIn(aspect, natural.width, natural.height).scale;
  // A box `ratio × 1`: the scale of the `viewBox` in it, and what it shows (user units).
  const sx = ratio / aspect.viewWidth;
  const sy = 1 / aspect.viewHeight;
  const fit = aspect.slice ? Math.max(sx, sy) : Math.min(sx, sy);
  const shownWidth = ratio / fit;
  const shownHeight = 1 / fit;
  const long = Math.max(shownWidth, shownHeight) * own;
  const scale = (own * vectorRasterSide(long)) / long;
  const px = (length: number) => Math.max(1, Math.ceil(length - 1e-6));
  const rest = (shown: number, whole: number) =>
    aspect.slice
      ? Math.max(1, Math.min(px(shown), Math.floor(whole + 1e-6)))
      : px(shown);
  if (fit === sx) {
    const width = px(aspect.viewWidth * scale);
    const drawn = width / aspect.viewWidth;
    return {
      width,
      height: rest(shownHeight * drawn, aspect.viewHeight * drawn),
    };
  }
  const height = px(aspect.viewHeight * scale);
  const drawn = height / aspect.viewHeight;
  return {
    width: rest(shownWidth * drawn, aspect.viewWidth * drawn),
    height,
  };
}

/** The SVG's text with its root sized `width × height` (the root's own size attributes replaced). */
function withRootSize(
  source: string,
  width: number,
  height: number,
): string | null {
  const root = SVG_ROOT.exec(source);
  if (!root) return null;
  const rest = root[0]
    .slice("<svg".length)
    .replace(/\s(?:width|height)\s*=\s*(?:"[^"]*"|'[^']*')/g, "");
  return `${source.slice(0, root.index)}<svg width="${width}" height="${height}"${rest}${source.slice(root.index + root[0].length)}`;
}

/**
 * An aspect-keeping SVG drawn with a viewport of aspect `ratio`: the root's `width` · `height` are
 * set to that viewport and the text is decoded again — the browser lays the `viewBox` out in it as
 * it does in a stretched box (Chrome: no pixel differs from the Preview's `background-size: 100%
 * 100%`; a size the root gives by `style` or a `<style>` rule yields to the attributes too). Drawn
 * 1 : 1, so the raster is the viewport.
 *
 * Null when the root's size does not take (the element's size is not the viewport): the natural
 * raster stays.
 */
async function decodeVectorViewport(
  ck: CanvasKit,
  source: string,
  natural: VectorNaturalDimensions,
  ratio: number,
): Promise<VectorViewportImage | null> {
  if (typeof document === "undefined") return null;
  const size = vectorViewportSize(natural, ratio);
  const sized = withRootSize(source, size.width, size.height);
  if (!sized) return null;
  const element = new Image();
  element.decoding = "async";
  element.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sized)}`;
  await element.decode();
  if (
    element.naturalWidth !== size.width ||
    element.naturalHeight !== size.height
  )
    return null;
  const image = await rasterOf(ck, element, size.width, size.height);
  return image && { image, natural: { ...size, aspect: natural.aspect } };
}
