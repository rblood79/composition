import { getTextPaintOverflowEvents } from "./renderCommands";
import { countPanMove, renderCounters } from "./renderCounters";
import { paintGridReach } from "./paintGrid";
import { setNodePictureWarmupZoom } from "./nodePictureWarmup";
import { requestCanvasFrame } from "./frameScheduler";
/**
 * CanvasKit/Skia 렌더 루프
 *
 * Phase 5: 기본 렌더 루프 (단일 Surface)
 * Phase 6: 이중 Surface 캐싱 (컨텐츠 캐시 + 오버레이 분리)
 *
 * 프레임 분류:
 * - idle: 변경 없음 → 렌더링 스킵 (0ms)
 * - present: 오버레이만 변경 → 캐시 blit + 오버레이 렌더
 * - camera-only: 카메라만 변경 → 캐시 blit + 아핀 변환 + 오버레이 렌더 (~1ms)
 * - content: 요소 변경 → 컨텐츠 재렌더링 + 캐시 갱신
 * - full: 리사이즈/첫 프레임/cleanup → 전체 재렌더링
 *
 * @see docs/RENDERING_ARCHITECTURE.md §5.10, §6.1, §6.2
 */

import type { CanvasKit, Canvas, Surface, Image } from "canvaskit-wasm";
import type {
  SkiaRenderable,
  FrameType,
  CameraState,
  OpacityEffect,
} from "./types";
import { CanvasSurfaceOwner } from "./createSurface";
import { registerRendererMemorySource } from "./canvasMemoryHoldings";
import {
  GR_CACHE_LIMIT_BYTES,
  contentPaddingDevicePx,
} from "./canvasMemoryBudget";
import { drainPendingWasmDisposals } from "./deferredDisposal";
import { recordWasmMetric, flushWasmMetrics } from "../utils/gpuProfilerCore";
import { getCacheMetrics } from "./cacheMetrics";
import { takeDrawStats } from "./drawStats";
import { GpuTimer } from "./gpuTimer";
import { isGpuTimerRequested } from "../wasm-bindings/featureFlags";
import {
  frameCaptureEnabled,
  countFrameEvent,
  recordMainSubmission,
  registerFrameCaptureSource,
} from "./frameCapture";
import { markBegin, markEnd, PERF_LABEL } from "../../../utils/perfMarks";

/** 렌더 프레임 분류별 counter 키 — hot path에서 템플릿 문자열 할당을 피한다. */
const FRAME_EVENT_NAME: Record<FrameType, string> = {
  idle: "frame.idle",
  present: "frame.present",
  "camera-only": "frame.camera-only",
  content: "frame.content",
  full: "frame.full",
};
import type { TransitionManager } from "./transitionManager";
import type { AnimationEngine } from "./animationEngine";
import { getSkiaNode } from "./useSkiaNode";
import {
  setVolatileNodeIds,
  getNodePictureCacheSize,
} from "./nodePictureCache";
import { getImageCacheSize, setImageBackend } from "./imageCache";
import type { BoundingBox } from "../selection/types";

interface DamageMetricsSnapshot {
  damageRenderCount: number;
  damageFallbackCount: number;
  damageAreaRatios: number[];
  damageRenderTimesMs: number[];
  damageCommandCounts: number[];
  invalidationTrace: Array<{
    kind: "full" | "damage";
    bounds?: BoundingBox;
    caller?: string;
  }>;
}

const damageMetrics: DamageMetricsSnapshot = {
  damageRenderCount: 0,
  damageFallbackCount: 0,
  damageAreaRatios: [],
  damageRenderTimesMs: [],
  damageCommandCounts: [],
  invalidationTrace: [],
};

const damageMetricsEnabled =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).has("adr189Metrics");

function resetDamageMetrics(): void {
  damageMetrics.damageRenderCount = 0;
  damageMetrics.damageFallbackCount = 0;
  damageMetrics.damageAreaRatios = [];
  damageMetrics.damageRenderTimesMs = [];
  damageMetrics.damageCommandCounts = [];
  damageMetrics.invalidationTrace = [];
}

function recordDamageMetric(
  areaRatio: number,
  durationMs: number,
  commandCount: number,
): void {
  if (!damageMetricsEnabled) return;
  damageMetrics.damageRenderCount += 1;
  damageMetrics.damageAreaRatios.push(areaRatio);
  damageMetrics.damageRenderTimesMs.push(durationMs);
  damageMetrics.damageCommandCounts.push(commandCount);
  if (damageMetrics.damageAreaRatios.length > 120) {
    damageMetrics.damageAreaRatios.shift();
    damageMetrics.damageRenderTimesMs.shift();
    damageMetrics.damageCommandCounts.shift();
  }
}

function recordDamageInvalidation(damageBounds?: BoundingBox): void {
  if (!damageMetricsEnabled) return;
  const caller = new Error().stack?.split("\n").slice(2, 4).join(" | ");
  damageMetrics.invalidationTrace.push(
    damageBounds
      ? { kind: "damage", bounds: { ...damageBounds }, caller }
      : { kind: "full", caller },
  );
  if (damageMetrics.invalidationTrace.length > 40) {
    damageMetrics.invalidationTrace.shift();
  }
}

if (typeof window !== "undefined" && damageMetricsEnabled) {
  (
    window as unknown as {
      __composition_DAMAGE_METRICS__?: {
        snapshot: () => DamageMetricsSnapshot;
        reset: () => void;
      };
    }
  ).__composition_DAMAGE_METRICS__ = {
    snapshot: () => ({
      damageRenderCount: damageMetrics.damageRenderCount,
      damageFallbackCount: damageMetrics.damageFallbackCount,
      damageAreaRatios: [...damageMetrics.damageAreaRatios],
      damageRenderTimesMs: [...damageMetrics.damageRenderTimesMs],
      damageCommandCounts: [...damageMetrics.damageCommandCounts],
      invalidationTrace: damageMetrics.invalidationTrace.map((entry) => ({
        kind: entry.kind,
        bounds: entry.bounds ? { ...entry.bounds } : undefined,
        caller: entry.caller,
      })),
    }),
    reset: resetDamageMetrics,
  };
}

/** classifyFrame 판정 결과 — content/full 프레임은 승격 사유를 동반한다 (ADR-153 Phase 1-a) */
interface FrameClassification {
  type: FrameType;
  /** content/full 프레임의 재렌더 사유 — contentSurface 캐시 miss 사유로 기록 */
  reason: string | null;
}

interface CameraSnapshot {
  image: Image;
  camera: CameraState;
  contentNode: SkiaRenderable | null;
  dpr: number;
  width: number;
  height: number;
  padding: number;
}

/**
 * content 스냅샷 정책 (ADR-153 Phase 3 — R7 격차 5)
 *
 * 스냅샷(Image)이 살아 있는 채로 backing surface 에 다시 그리면 Ganesh 가
 * copy-on-write 로 텍스처 전체를 복사한다 — flush.content 스파이크의 원인 구조.
 * - "single": 그리기 전에 이전 스냅샷을 해제 (early-release — 추가 메모리 0)
 * - "ping-pong": 표면 2장 교대 — "그리는 표면 ≠ 스냅샷 표면" 구조 보장
 *   (content surface 1장분 GPU 메모리 추가 — G3 상한에 포함)
 *
 * 2026-07-28 live 실측 (zoom 오실레이션 150틱, flush.content):
 *   single(early-release) mean 0.43 / p95 1.6 / p99 5.4 / max 7.2ms
 *   ping-pong             mean 0.16 / p95 0.3 / p99 0.3 / max 0.4ms
 * → tail(p99/max) 13~18배 차이로 ping-pong 확정. early-release 만으로는 이전
 * 프레임 blit 이 읽는 동일 텍스처 재기록 대기(stall)가 잔존한다.
 * dev 는 `window.__composition_SNAPSHOT_POLICY__` 로 전환 가능.
 */
type SnapshotPolicy = "single" | "ping-pong";
const DEFAULT_SNAPSHOT_POLICY: SnapshotPolicy = "ping-pong";

/**
 * content 스냅샷을 그린다. 배율이 다른 채로 그리면 (`scaled`) cubic 보간으로 선명도 · 계단 현상을 줄인다 —
 * Mitchell-Netravali (B = C = 1/3), 일반적인 UI 확대 · 축소에 무난한 기본값. CanvasKit 타입 정의에
 * `drawImageCubic` 이 없을 수 있어 실행 시 있는지 확인한다. (`shaderPrewarm` 도 이 함수로 그린다 — 같은
 * 호출이어야 같은 GPU 프로그램이 준비된다.)
 */
export function drawSnapshot(
  canvas: Canvas,
  snapshot: Image,
  x: number,
  y: number,
  scaled: boolean,
): void {
  const cubic = canvas as unknown as {
    drawImageCubic?: (
      image: Image,
      x: number,
      y: number,
      b: number,
      c: number,
    ) => void;
  };
  if (scaled && typeof cubic.drawImageCubic === "function")
    cubic.drawImageCubic(snapshot, x, y, 1 / 3, 1 / 3);
  else canvas.drawImage(snapshot, x, y);
}

export class SkiaRenderer {
  private ck: CanvasKit;
  private contentNode: SkiaRenderable | null = null;
  private overlayNode: SkiaRenderable | null = null;
  private disposed = false;
  private dpr: number;
  /** 화면 canvas 의 GL context · GrDirectContext 소유자 (ADR-273 Phase 2) — resize 는 산 context 를 재사용한다. */
  private readonly surfaceOwner: CanvasSurfaceOwner;

  /**
   * Content Surface 패딩 (device px) — camera-only blit 가장자리 아티팩트 방지. `512 CSS × dpr` 를
   * device 상한 `CONTENT_PAD_DEVICE_MAX` 로 자른다 (ADR-273 Phase 1).
   */
  private contentPaddingDevicePx = 0;
  /**
   * dev 전용 — 여백 상한을 바꿔 보는 스위치 (`Infinity` = 옛 `512 CSS × dpr`). null 이면 기본 상한.
   * production 에서는 늘 null 이다.
   */
  private devContentPadDeviceMax: number | null = null;
  /** ADR-273 Phase 3 (dev): 보유량 표 등록 해제. */
  private devUnregisterMemorySource: (() => void) | null = null;

  // ============================================
  // Main Surface (화면 표시)
  // ============================================
  private mainSurface: Surface;
  private mainCanvas: Canvas;

  // ============================================
  // Content Surface (Phase 6: 오프스크린 캐시)
  // ============================================
  private contentSurface: Surface | null = null;
  private contentCanvas: Canvas | null = null;
  private contentSnapshot: Image | null = null;
  private snapshotContentNode: SkiaRenderable | null = null;
  /** 같은 content revision의 낮은 배율 한 장. 현재 surface/standby의 소유 관계는 바꾸지 않는다. */
  private reusableSnapshot: CameraSnapshot | null = null;
  /** ping-pong 정책 전용 대기 표면 (lazy 생성) — 그리는 표면 ≠ 스냅샷 표면 보장 */
  private standbySurface: Surface | null = null;
  private standbyCanvas: Canvas | null = null;
  /** 두 ping-pong surface가 같은 content revision을 보유하는지 여부. */
  private standbyContentSynchronized = false;
  private contentDirty = true;
  /** commit subtree patch가 제공한 이전/이후 hit bounds 합집합. */
  private pendingDamage: BoundingBox | null = null;
  /**
   * full 재기록 요청이 남아 있다 (ADR-263 H2). damage 요청은 이것을 덮지 못하고, 실제 full
   * 재기록이 끝나야 내려간다 — 무효화 상태는 clean · damage (`pendingDamage`) · full 셋이다.
   */
  private pendingFull = true;
  private lastRegistryVersion = -1;
  private lastOverlayVersion = -1;
  private lastScreenOverlayVersion = -1;
  /** 프레임 분류용 — 매 프레임 갱신 */
  private lastCamera: CameraState = { zoom: 1, panX: 0, panY: 0 };
  /** 완전히 clear한 padded surface에 아무 명령도 그려지지 않아 생성된 native Image만 담는다. */
  private transparentSnapshots?: WeakSet<Image>;
  private lastContentEmpty = false;
  private lastOverlayEmpty = false;
  private lastPresentedImage: Image | null = null;
  private mainSurfaceExposed = false;
  /** 스냅샷 캡처 시점의 카메라 — camera-only blit 델타 기준점 */
  private snapshotCamera: CameraState = { zoom: 1, panX: 0, panY: 0 };

  // ============================================
  // Cleanup Render (Pencil debouncedMoveEnd 패턴)
  // ============================================
  private cleanupTimer: ReturnType<typeof setTimeout> | null = null;
  private needsCleanupRender = false;

  // ============================================
  // Dev instrumentation
  // ============================================
  private devContentRenderCount = 0;
  private devContentRenderWindowStartMs = 0;
  private devFrameCount = 0;
  private devIdleFrameCount = 0;
  private devSubmissionCount = 0;
  private devFrameWindowStartMs = 0;

  /**
   * Active transition이 있는 경우 idle 프레임을 content로 승격시키기 위한 참조.
   * StoreRenderBridge가 주입. null이면 transition 미사용.
   */
  public transitionManager: TransitionManager | null = null;
  public animationEngine: AnimationEngine | null = null;

  /** GPU 프레임 시간 측정 (development 또는 navigation 전 명시적 capture opt-in) */
  private gpuTimer: GpuTimer | null = null;
  private unregisterFrameCapture: () => void = () => {};
  private animationCleanupPending = false;

  /** 상태 소비·animation tick 없이 확인한다. 실제 분류/cleanup 소비는 render 한 곳에서 수행한다. */
  canReuseFramePreparation(
    registryVersion: number,
    camera: CameraState,
    overlayVersion: number,
    // 기본값 없음 — render() 와 이 술어가 같은 값을 봐야 한다. 한쪽만 실제
    // 버전을 받으면 최적화가 영원히 죽거나(불일치) 변경이 skip 된다(정지).
    screenOverlayVersion: number,
  ): boolean {
    return (
      this.canReuseContentPreparation(
        registryVersion,
        overlayVersion,
        screenOverlayVersion,
      ) &&
      camera.zoom === this.lastCamera.zoom &&
      camera.panX === this.lastCamera.panX &&
      camera.panY === this.lastCamera.panY
    );
  }

  /** 카메라와 무관한 CPU content만 재사용한다. 실제 render/제출은 유지한다. */
  canReuseContentPreparation(
    registryVersion: number,
    overlayVersion: number,
    screenOverlayVersion: number,
  ): boolean {
    return (
      !this.disposed &&
      !!this.contentNode &&
      !!this.contentSurface &&
      !!this.contentSnapshot &&
      !this.contentDirty &&
      !this.needsCleanupRender &&
      !this.animationCleanupPending &&
      !this.transitionManager?.isActive() &&
      !this.animationEngine?.isActive() &&
      registryVersion === this.lastRegistryVersion &&
      overlayVersion === this.lastOverlayVersion &&
      screenOverlayVersion === this.lastScreenOverlayVersion
    );
  }

  constructor(
    ck: CanvasKit,
    htmlCanvas: HTMLCanvasElement,
    dpr?: number,
    private readonly isDiscreteZoom?: (camera: CameraState) => boolean,
  ) {
    this.ck = ck;
    this.dpr = dpr ?? (window.devicePixelRatio || 1);
    this.contentPaddingDevicePx = this.resolveContentPaddingDevicePx();
    this.surfaceOwner = new CanvasSurfaceOwner(
      ck,
      htmlCanvas,
      GR_CACHE_LIMIT_BYTES,
    );
    this.mainSurface = this.surfaceOwner.makeSurface();
    this.mainCanvas = this.mainSurface.getCanvas();
    setImageBackend(this.surfaceOwner.getBackend());

    if (process.env.NODE_ENV === "development") {
      // live 픽셀 대조 (ADR-263): 같은 상태를 full 로 다시 그린다.
      const debug = ((
        window as unknown as Record<string, unknown>
      ).__composition_RENDER_PATH_DEBUG__ ??= {}) as Record<string, unknown>;
      debug.forceFull = () => this.invalidateContent();
      // ADR-273: 소유한 GL context 의 핸들 수 · 캐시 한도 · 사용 바이트.
      debug.gpuContext = () => this.surfaceOwner.stats();
      // ADR-273: 여백 상한 (device px, null = 기본 · Infinity = 옛 식) — content surface 를 다시 만든다.
      debug.setContentPadDeviceMax = (max: number | null) => {
        this.devContentPadDeviceMax = max;
        this.contentPaddingDevicePx = this.resolveContentPaddingDevicePx();
        this.disposeContentSurface();
        this.contentDirty = true;
        requestCanvasFrame();
        return this.contentPaddingDevicePx;
      };
      debug.contentPadDevicePx = () => this.contentPaddingDevicePx;
      // ADR-273 Phase 3: 보유량 표 (`__composition_MEMORY_BUDGET__.holdings()`) 의 surface · GPU 캐시 행.
      this.devUnregisterMemorySource = registerRendererMemorySource(() => {
        const gpu = this.surfaceOwner.stats();
        return {
          surfaceBytes: this.surfaceBytes(),
          contentPadDevicePx: this.contentPaddingDevicePx,
          gpuUsageBytes: gpu.usageBytes,
          gpuLimitBytes: gpu.limitBytes,
        };
      });
      this.devContentRenderWindowStartMs = performance.now();
      this.devFrameWindowStartMs = this.devContentRenderWindowStartMs;
      // CanvasKit 이 획득한 동일 canvas 의 webgl2 컨텍스트를 재사용한다.
      // webgl1 폴백/SW surface 면 supported=false 로 전체 no-op.
      this.gpuTimer = new GpuTimer(htmlCanvas);
    }
    // capture 와 독립 opt-in — GL 동기 조회가 CPU 측정 구간에 섞이지 않게.
    // 꺼두면 capture source 의 gpu 는 null 이고 나머지 지표는 그대로 나온다.
    if (isGpuTimerRequested()) this.gpuTimer ??= new GpuTimer(htmlCanvas);
    if (frameCaptureEnabled) {
      const resources = () => ({
        nodePicturesGlobal: getNodePictureCacheSize(),
        imagesGlobal: getImageCacheSize(),
        mainSurface: this.disposed ? 0 : 1,
        contentSurface: this.contentSurface ? 1 : 0,
        standbySurface: this.standbySurface ? 1 : 0,
        contentSnapshot: this.contentSnapshot ? 1 : 0,
        reusableSnapshot: this.reusableSnapshot ? 1 : 0,
        cleanupTimer: this.cleanupTimer ? 1 : 0,
      });
      this.unregisterFrameCapture = registerFrameCaptureSource({
        snapshot: () => ({
          gpu: this.gpuTimer?.snapshot() ?? null,
          resources: resources(),
        }),
        // 폴링 경로는 GPU 샘플 배열을 복사하지 않는다.
        probe: () => ({
          gpu: this.gpuTimer?.status() ?? null,
          resources: resources(),
        }),
        reset: () => this.gpuTimer?.resetSamples(),
      });
    }
  }

  /**
   * 화면 밖 작업용 작은 surface — content surface 와 같은 GPU context · 같은 규격 (`shaderPrewarm`).
   * GPU context 가 없으면 (SW 폴백 · 소실 뒤 복원 대기 · dispose) null. 지우는 것은 호출자다.
   */
  makeScratchSurface(px: number): Surface | null {
    // 소실 (abandon) · dispose 는 context 를 비우고, 복원 대기 중에는 새 context 가 생기지 않는다.
    if (!this.surfaceOwner.getGrContext()) return null;
    return this.makeCompatibleSurface(px, px);
  }

  /** GPU context 세대 (`CanvasSurfaceOwner.contextGeneration`). */
  contextGeneration(): number {
    return this.surfaceOwner.contextGeneration();
  }

  /** 컨텐츠(디자인 노드) 렌더러를 설정한다. */
  setContentNode(node: SkiaRenderable | null): void {
    if (node !== this.contentNode) {
      this.clearReusableSnapshot();
      this.snapshotContentNode = null;
    }
    this.contentNode = node;
  }

  /** 오버레이(Selection/AI) 렌더러를 설정한다. */
  setOverlayNode(node: SkiaRenderable | null): void {
    this.overlayNode = node;
  }

  /** 컨텐츠 캐시를 무효화하고, damage가 있으면 다음 프레임 부분 재기록을 예약한다. */
  invalidateContent(damageBounds?: BoundingBox): void {
    this.clearReusableSnapshot();
    this.contentDirty = true;
    requestCanvasFrame();
    recordDamageInvalidation(damageBounds);
    if (!damageBounds) {
      this.pendingFull = true;
      this.pendingDamage = null;
      return;
    }
    // full 이 기다리는 동안의 damage 는 그 full 이 덮는다 — 합치지 않는다.
    if (this.pendingFull) return;
    // 빈 damage (다 잘려 보이지 않는 변경) 는 합집합을 원점으로 넓히지 않는다.
    const empty = (box: BoundingBox) => box.width <= 0 || box.height <= 0;
    if (empty(damageBounds)) {
      this.pendingDamage ??= { ...damageBounds };
      return;
    }
    if (!this.pendingDamage || empty(this.pendingDamage)) {
      this.pendingDamage = { ...damageBounds };
      return;
    }
    const left = Math.min(this.pendingDamage.x, damageBounds.x);
    const top = Math.min(this.pendingDamage.y, damageBounds.y);
    const right = Math.max(
      this.pendingDamage.x + this.pendingDamage.width,
      damageBounds.x + damageBounds.width,
    );
    const bottom = Math.max(
      this.pendingDamage.y + this.pendingDamage.height,
      damageBounds.y + damageBounds.height,
    );
    this.pendingDamage = {
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    };
  }

  /** 메인 캔버스를 클리어한다 (페이지 전환/초기화용). */
  clearFrame(): void {
    this.lastContentEmpty = this.lastOverlayEmpty = false;
    // ADR-902: void 영역 투명화 — DotBackground 가 캔버스 뒤에서 노출되도록.
    // 페이지 body fill 은 element 트리 렌더 경로에서 유지된다.
    this.mainCanvas.clear(this.ck.Color4f(0, 0, 0, 0));
    this.mainSurface.flush();
    // 내용이 없는 clear 다 — mainSubmission 으로 세면 waitForSubmission 이 빈
    // 화면에 풀리고, input→submission latency 분포에 작업량 0 인 표본이 섞여
    // p50/p95 를 낮춘다. 제출 사실은 별도 counter 로 남긴다.
    countFrameEvent("clearSubmission");
  }

  // ============================================
  // Phase 6: 이중 Surface 렌더링
  // ============================================

  /**
   * 프레임을 분류하여 최적 렌더 경로를 결정한다.
   *
   * 컨텐츠는 contentSurface에 캐시하고, 화면 표시는
   * snapshot blit + 오버레이를 mainSurface에 덧그린다.
   */
  private classifyFrame(
    registryVersion: number,
    camera: CameraState,
    overlayVersion: number,
    screenOverlayVersion: number,
  ): FrameClassification {
    // reason 문자열은 contentSurface 캐시 miss 사유 분류 (ADR-153 Phase 1-a).
    if (this.contentDirty) {
      this.clearReusableSnapshot();
      return { type: "full", reason: "invalidate" };
    }

    // Cleanup render — 모션 종료 후 200ms 디바운스 full quality 재렌더링
    if (this.needsCleanupRender) {
      this.needsCleanupRender = false;
      return { type: "full", reason: "cleanup" };
    }

    const registryChanged = registryVersion !== this.lastRegistryVersion;
    const overlayChanged = overlayVersion !== this.lastOverlayVersion;
    const screenOverlayChanged =
      screenOverlayVersion !== this.lastScreenOverlayVersion;
    const cameraChanged =
      camera.zoom !== this.lastCamera.zoom ||
      camera.panX !== this.lastCamera.panX ||
      camera.panY !== this.lastCamera.panY;

    if (registryChanged) {
      this.clearReusableSnapshot();
      return { type: "content", reason: "registry" };
    }
    if (cameraChanged) {
      if (!this.contentSnapshot) {
        return { type: "content", reason: "no-snapshot" };
      }
      // 이 native 이미지가 이미 현재 pose의 최종 품질이다. 보간을 정리할 새 기록은 필요 없다.
      if (this.reusableSnapshotMatchesCamera(camera)) {
        this.cancelPendingCleanupRender();
        return { type: "camera-only", reason: null };
      }

      // Pencil 모델: 팬/줌 중에는 snapshot blit(camera-only)으로 즉시 응답한다.
      //
      // 단, 아래 조건에서는 "현재 스냅샷으로는 품질/커버리지를 유지할 수 없다"고 보고
      // 즉시 content를 재렌더링한다. (Pencil의 redrawContentIfNeeded() 패턴)
      //
      // 1) zoom in이 스냅샷 캡처 시점 대비 너무 커짐 → 리샘플링 blur/디테일 손실
      // 2) 스냅샷(패딩 포함)이 현재 뷰포트를 완전히 덮지 못함 → 빈 영역/가장자리 아티팩트
      const zoomTooLarge = camera.zoom > this.snapshotCamera.zoom * 3;
      if (
        (zoomTooLarge || !this.canBlitWithCameraTransform(camera)) &&
        this.canUseReusableSnapshot(camera)
      ) {
        return this.classifyCameraBlit(
          camera,
          this.reusableSnapshot!.camera.zoom,
        );
      }
      if (zoomTooLarge) {
        return { type: "content", reason: "zoom-refresh" };
      }
      if (!this.canBlitWithCameraTransform(camera)) {
        return { type: "content", reason: "coverage-refresh" };
      }

      return this.classifyCameraBlit(camera, this.snapshotCamera.zoom);
    }
    if (overlayChanged || screenOverlayChanged) {
      return { type: "present", reason: null };
    }
    return { type: "idle", reason: null };
  }

  private classifyCameraBlit(
    camera: CameraState,
    sourceZoom: number,
  ): FrameClassification {
    if (
      camera.zoom !== this.lastCamera.zoom &&
      camera.zoom !== sourceZoom &&
      this.isDiscreteZoom?.(camera)
    )
      return { type: "content", reason: "discrete-zoom" };
    // 연속 카메라 입력은 보간으로 즉시 표시하고, 마지막 위치에서 native 품질로 정리한다.
    this.scheduleCleanupRender();
    return { type: "camera-only", reason: null };
  }

  private tickDevMetrics(nowMs: number): void {
    if (process.env.NODE_ENV !== "development") return;

    if (this.devContentRenderWindowStartMs <= 0) {
      this.devContentRenderWindowStartMs = nowMs;
      this.devContentRenderCount = 0;
      return;
    }

    const elapsed = nowMs - this.devContentRenderWindowStartMs;
    if (elapsed < 1000) return;

    const perSec = this.devContentRenderCount / (elapsed / 1000);
    recordWasmMetric("contentRendersPerSec", perSec);
    // CanvasSync 스토어로 플러시하여 dev overlay/monitor에서 확인 가능하게 한다.
    flushWasmMetrics();

    this.devContentRenderWindowStartMs = nowMs;
    this.devContentRenderCount = 0;
  }

  /**
   * Cleanup render를 200ms 후로 예약한다.
   *
   * Pencil의 debouncedMoveEnd(200ms) → invalidateContent() 패턴.
   * 카메라 모션/콘텐츠 변경 종료 후 full quality 재렌더링으로
   * camera-only blit의 가장자리 아티팩트를 보정한다.
   */
  private scheduleCleanupRender(): void {
    if (this.cleanupTimer) clearTimeout(this.cleanupTimer);
    this.cleanupTimer = setTimeout(() => {
      this.needsCleanupRender = true;
      requestCanvasFrame();
      this.cleanupTimer = null;
    }, 200);
  }

  private cancelPendingCleanupRender(): void {
    if (this.cleanupTimer) {
      clearTimeout(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  private cancelCleanupRender(): void {
    this.cancelPendingCleanupRender();
    this.needsCleanupRender = false;
  }

  private resolveContentPaddingDevicePx(): number {
    return this.devContentPadDeviceMax == null
      ? contentPaddingDevicePx(this.dpr)
      : contentPaddingDevicePx(this.dpr, this.devContentPadDeviceMax);
  }

  /**
   * ADR-273 Phase 0 (dev 전용) — 여백 이탈 재기록 · 팬 이동 거리 분포 · surface 바이트 고수위.
   * `lastCamera` 가 갱신되기 전 (분류 직후) 에 부른다.
   */
  private countContentPadDevMetrics(
    camera: CameraState,
    reason: string | null,
  ): void {
    if (reason === "coverage-refresh")
      renderCounters.contentRedrawsOutOfPad += 1;
    if (camera.zoom === this.lastCamera.zoom)
      countPanMove(
        (camera.panX - this.lastCamera.panX) * this.dpr,
        (camera.panY - this.lastCamera.panY) * this.dpr,
        this.mainSurface.width(),
        this.mainSurface.height(),
      );
    const bytes = this.surfaceBytes();
    if (bytes > renderCounters.surfaceBytesMax)
      renderCounters.surfaceBytesMax = bytes;
  }

  /** main + content + standby surface 의 바이트 (w × h × 4 산식, ADR-273). */
  private surfaceBytes(): number {
    const bytesOf = (surface: Surface | null): number =>
      surface ? surface.width() * surface.height() * 4 : 0;
    return (
      bytesOf(this.mainSurface) +
      bytesOf(this.contentSurface) +
      bytesOf(this.standbySurface)
    );
  }

  private clearReusableSnapshot(): void {
    this.reusableSnapshot?.image.delete();
    this.reusableSnapshot = null;
  }

  private canUseReusableSnapshot(camera: CameraState): boolean {
    const cached = this.reusableSnapshot;
    if (
      !cached ||
      cached.contentNode !== this.contentNode ||
      cached.dpr !== this.dpr ||
      cached.padding !== this.contentPaddingDevicePx ||
      this.animationCleanupPending ||
      this.transitionManager?.isActive() ||
      this.animationEngine?.isActive() ||
      camera.zoom > cached.camera.zoom * 3
    )
      return false;
    const width = this.mainSurface.width();
    const height = this.mainSurface.height();
    return (
      cached.width === width &&
      cached.height === height &&
      this.canBlitWithCameraTransform(camera, cached.camera, width, height)
    );
  }

  private reusableSnapshotMatchesCamera(camera: CameraState): boolean {
    const cached = this.reusableSnapshot;
    return (
      !!cached &&
      camera.zoom === cached!.camera.zoom &&
      camera.panX === cached!.camera.panX &&
      camera.panY === cached!.camera.panY &&
      this.canUseReusableSnapshot(camera)
    );
  }

  /** 이전 이미지의 소유권을 한 번만 옮긴다. 한 장만 보유하며 낮은 기록 배율을 우선한다. */
  private releaseSnapshotForReplacement(retain: boolean): void {
    retain &&=
      this.snapshotContentNode !== null &&
      this.snapshotContentNode === this.contentNode;
    if (!retain) this.clearReusableSnapshot();
    if (
      retain &&
      this.contentSnapshot &&
      (!this.reusableSnapshot ||
        this.snapshotCamera.zoom < this.reusableSnapshot.camera.zoom)
    ) {
      this.clearReusableSnapshot();
      this.reusableSnapshot = {
        image: this.contentSnapshot,
        camera: { ...this.snapshotCamera },
        contentNode: this.snapshotContentNode,
        dpr: this.dpr,
        width: this.mainSurface.width(),
        height: this.mainSurface.height(),
        padding: this.contentPaddingDevicePx,
      };
    } else this.contentSnapshot?.delete();
    this.contentSnapshot = null;
    this.snapshotContentNode = null;
  }

  private canBlitWithCameraTransform(
    camera: CameraState,
    snapshotCamera = this.snapshotCamera,
    width?: number,
    height?: number,
  ): boolean {
    if (!this.contentSnapshot) return false;

    const mainW = width ?? this.mainSurface.width();
    const mainH = height ?? this.mainSurface.height();
    if (mainW <= 0 || mainH <= 0) return false;

    const pad = this.contentPaddingDevicePx;
    const zoomRatio = camera.zoom / snapshotCamera.zoom;
    const tx = (camera.panX - snapshotCamera.panX * zoomRatio) * this.dpr;
    const ty = (camera.panY - snapshotCamera.panY * zoomRatio) * this.dpr;

    // 변환된 스냅샷 이미지가 메인 캔버스를 완전히 덮는지 확인한다.
    // base = -pad 이고 contentSize = main + 2*pad 이므로:
    // left = -pad*r + tx, right = (mainW + pad)*r + tx
    const left = -pad * zoomRatio + tx;
    const top = -pad * zoomRatio + ty;
    const right = (mainW + pad) * zoomRatio + tx;
    const bottom = (mainH + pad) * zoomRatio + ty;

    const margin = 1; // 1px 여유 (부동소수점 오차)
    return (
      left <= margin &&
      top <= margin &&
      right >= mainW - margin &&
      bottom >= mainH - margin
    );
  }

  /**
   * Content Surface를 초기화한다.
   * mainSurface보다 큰 오프스크린 Surface를 생성하여 camera-only blit 시
   * 가장자리 아티팩트를 방지한다.
   *
   * mainSurface.makeSurface()로 **동일 백엔드(GPU/SW)** 의 호환 Surface를 생성한다.
   * (ck.MakeSurface는 raster-direct(CPU) surface를 만들어 content render 비용이 커질 수 있으므로 사용하지 않는다.)
   */
  private initContentSurface(): void {
    this.disposeContentSurface();

    this.contentSurface = this.createContentSizedSurface();
    this.contentCanvas = this.contentSurface.getCanvas();
    this.contentDirty = true;
    this.pendingFull = true;
  }

  /** main surface 와 같은 context · 같은 규격 (색 공간 · 형식) 의 화면 밖 surface — 규격 결정은 여기 한 곳. */
  private makeCompatibleSurface(width: number, height: number): Surface {
    return this.mainSurface.makeSurface({
      ...this.mainSurface.imageInfo(),
      width,
      height,
    });
  }

  /**
   * content 규격(main + padding×2) 오프스크린 표면 생성.
   * ping-pong 이후 content/standby 는 교대하는 peer 이므로 크기 결정은 한 곳에 둔다.
   */
  private createContentSizedSurface(): Surface {
    return this.makeCompatibleSurface(
      this.mainSurface.width() + this.contentPaddingDevicePx * 2,
      this.mainSurface.height() + this.contentPaddingDevicePx * 2,
    );
  }

  /** 스냅샷 정책 해석 — dev 는 window 전역으로 실측 전환 가능 (production 은 default 고정) */
  private resolveSnapshotPolicy(): SnapshotPolicy {
    if (process.env.NODE_ENV === "development") {
      const override = (window as unknown as Record<string, unknown>)
        .__composition_SNAPSHOT_POLICY__;
      if (override === "single" || override === "ping-pong") return override;
    }
    return DEFAULT_SNAPSHOT_POLICY;
  }

  /** ping-pong 대기 표면 lazy 생성 (contentSurface 와 동일 규격/백엔드) */
  private ensureStandbySurface(): void {
    if (this.standbySurface || !this.contentSurface) return;
    this.standbySurface = this.createContentSizedSurface();
    this.standbyCanvas = this.standbySurface.getCanvas();
    this.standbyContentSynchronized = false;
  }

  /**
   * 현재 content snapshot을 반대편 surface에 복제한다.
   *
   * full render 직후에는 전면 1회, damage render 직후에는 같은 damage rect만
   * 동기화한다. 이 불변식 덕분에 다음 damage가 이전 snapshot 전면 blit을 하지
   * 않고도 standby의 기존 픽셀을 재사용할 수 있다.
   */
  private syncStandbyFromContentSnapshot(deviceBounds?: {
    left: number;
    top: number;
    right: number;
    bottom: number;
  }): void {
    const snapshot = this.contentSnapshot;
    const surface = this.standbySurface;
    const canvas = this.standbyCanvas;
    if (!snapshot || !surface || !canvas) {
      this.standbyContentSynchronized = false;
      return;
    }

    canvas.save();
    if (deviceBounds) {
      const rect = this.ck.LTRBRect(
        deviceBounds.left,
        deviceBounds.top,
        deviceBounds.right,
        deviceBounds.bottom,
      );
      canvas.clipRect(rect, this.ck.ClipOp.Intersect, false);
      canvas.drawColor(this.ck.Color4f(0, 0, 0, 0), this.ck.BlendMode.Clear);
    } else {
      // full sync 시에도 damage와 같은 clear draw path를 사용해 cold shader/setup
      // 비용을 초기 content render에서 지불한다. 첫 commit이 이 비용을 떠안지 않는다.
      canvas.drawColor(this.ck.Color4f(0, 0, 0, 0), this.ck.BlendMode.Clear);
    }
    canvas.drawImage(snapshot, 0, 0);
    if (!deviceBounds) {
      // region clip + clear + restore 또한 첫 damage에서만 필요한 GPU 상태를 만들 수
      // 있다. 1px 영역에서 실제 damage와 같은 순서를 예열하고 snapshot으로 즉시
      // 복원해 최종 픽셀은 바꾸지 않는다.
      canvas.save();
      canvas.clipRect(
        this.ck.LTRBRect(0, 0, 1, 1),
        this.ck.ClipOp.Intersect,
        false,
      );
      canvas.drawColor(this.ck.Color4f(0, 0, 0, 0), this.ck.BlendMode.Clear);
      canvas.drawImage(snapshot, 0, 0);
      canvas.restore();
    }
    canvas.restore();
    surface.flush();
    this.standbyContentSynchronized = true;
  }

  private canRenderDamage(camera: CameraState): boolean {
    return (
      !this.pendingFull &&
      this.pendingDamage !== null &&
      // 보간 tick 은 damage 밖 노드의 skia data 도 바꾼다 — 그 프레임은 full.
      !this.transitionManager?.isActive() &&
      !this.animationEngine?.isActive() &&
      this.contentSnapshot !== null &&
      this.resolveSnapshotPolicy() === "ping-pong" &&
      this.standbySurface !== null &&
      this.standbyCanvas !== null &&
      this.standbyContentSynchronized &&
      this.contentNode?.renderDamageSkia !== undefined &&
      camera.zoom === this.snapshotCamera.zoom &&
      camera.panX === this.snapshotCamera.panX &&
      camera.panY === this.snapshotCamera.panY
    );
  }

  /**
   * 직전 revision과 동기화된 standby surface에서 damage rect만 비운 뒤
   * 교차 contributor의 compact command sequence만 다시 기록한다.
   * snapshot 표면과 draw 표면을 분리해 CoW를 피하고, 전체 command stream 재생도
   * 만들지 않는다.
   */
  private renderDamagedContent(
    camera: CameraState,
    damage: BoundingBox,
  ): boolean {
    if (!this.canRenderDamage(camera)) return false;
    const oldSnapshot = this.contentSnapshot;
    const targetSurface = this.standbySurface;
    const targetCanvas = this.standbyCanvas;
    if (!oldSnapshot || !targetSurface || !targetCanvas || !this.contentNode) {
      return false;
    }
    const renderDamage = this.contentNode.renderDamageSkia;
    if (!renderDamage) return false;

    const start = damageMetricsEnabled ? performance.now() : 0;
    const padCss = this.contentPaddingDevicePx / this.dpr;
    // (A screen px, and the reach of a paint snapped to the page's device px grid — `paintGrid.ts`.)
    const safety = 1 / Math.max(camera.zoom, 0.001) + paintGridReach();
    // ADR-263: the content surface holds only the viewport + padding — a damage beyond it has
    // nothing to redraw there (a large patch root reaches far off screen). Clamp to the surface.
    const zoom = Math.max(camera.zoom, 0.001);
    const surfaceLeft = (-padCss - camera.panX) / zoom;
    const surfaceTop = (-padCss - camera.panY) / zoom;
    const surfaceRight = surfaceLeft + targetSurface.width() / this.dpr / zoom;
    const surfaceBottom = surfaceTop + targetSurface.height() / this.dpr / zoom;
    const damageLeft = Math.max(damage.x - safety, surfaceLeft);
    const damageTop = Math.max(damage.y - safety, surfaceTop);
    const damageRight = Math.min(
      damage.x + damage.width + safety,
      surfaceRight,
    );
    const damageBottom = Math.min(
      damage.y + damage.height + safety,
      surfaceBottom,
    );
    if (
      damage.width <= 0 ||
      damage.height <= 0 ||
      damageRight <= damageLeft ||
      damageBottom <= damageTop
    ) {
      // Empty (a clipped-away subtree) or entirely off the surface: the snapshot shows none of it.
      this.pendingDamage = null;
      this.contentDirty = false;
      if (process.env.NODE_ENV === "development")
        renderCounters.contentDamageRenders += 1;
      return true;
    }
    // 교체 영역은 device pixel 전체를 소유해야 한다. 소수점 AA clip에서
    // clear + SrcOver를 반복하면 경계 alpha가 줄어 선택선 같은 잔상이 남는다.
    const left = Math.max(
      0,
      Math.floor((damageLeft * camera.zoom + camera.panX + padCss) * this.dpr),
    );
    const top = Math.max(
      0,
      Math.floor((damageTop * camera.zoom + camera.panY + padCss) * this.dpr),
    );
    const right = Math.min(
      targetSurface.width(),
      Math.ceil((damageRight * camera.zoom + camera.panX + padCss) * this.dpr),
    );
    const bottom = Math.min(
      targetSurface.height(),
      Math.ceil((damageBottom * camera.zoom + camera.panY + padCss) * this.dpr),
    );
    // 정수 정렬로 넓어진 경계의 contributor도 다시 그려야 빈 픽셀이 생기지 않는다.
    const sceneDamage = new DOMRect(
      (left / this.dpr - camera.panX - padCss) / camera.zoom,
      (top / this.dpr - camera.panY - padCss) / camera.zoom,
      (right - left) / this.dpr / camera.zoom,
      (bottom - top) / this.dpr / camera.zoom,
    );

    targetCanvas.save();
    const damageRect = this.ck.LTRBRect(left, top, right, bottom);
    targetCanvas.clipRect(damageRect, this.ck.ClipOp.Intersect, false);
    // standby는 직전 content revision과 동기화되어 있다. damage 영역만 비운 뒤
    // 현재 scene의 교차 contributor를 다시 그리면 삭제/투명 변경도 ghost 없이 복원된다.
    targetCanvas.drawColor(
      this.ck.Color4f(0, 0, 0, 0),
      this.ck.BlendMode.Clear,
    );
    targetCanvas.save();
    targetCanvas.scale(this.dpr, this.dpr);
    targetCanvas.translate(padCss, padCss);
    targetCanvas.translate(camera.panX, camera.panY);
    targetCanvas.scale(camera.zoom, camera.zoom);
    const overflowEvents = getTextPaintOverflowEvents();
    const damageCommandCount = renderDamage.call(
      this.contentNode,
      targetCanvas,
      sceneDamage,
    );
    targetCanvas.restore();
    targetCanvas.restore();
    if (damageCommandCount === null) return false;
    // 다시 그린 글자가 상자 밖으로 나갔다 — damage 밖은 잘렸으니 이 프레임은 full 로 (ADR-263 R1).
    if (getTextPaintOverflowEvents() !== overflowEvents) return false;

    targetSurface.flush();
    oldSnapshot.delete();
    this.contentSnapshot = targetSurface.makeImageSnapshot();
    this.snapshotContentNode = this.contentNode;
    [this.contentSurface, this.standbySurface] = [
      this.standbySurface,
      this.contentSurface,
    ];
    [this.contentCanvas, this.standbyCanvas] = [
      this.standbyCanvas,
      this.contentCanvas,
    ];
    this.syncStandbyFromContentSnapshot({ left, top, right, bottom });
    this.snapshotCamera.zoom = camera.zoom;
    this.snapshotCamera.panX = camera.panX;
    this.snapshotCamera.panY = camera.panY;
    this.pendingDamage = null;
    this.contentDirty = false;
    if (process.env.NODE_ENV === "development")
      renderCounters.contentDamageRenders += 1;

    if (damageMetricsEnabled) {
      const surfaceArea = targetSurface.width() * targetSurface.height();
      const damageArea = Math.max(0, right - left) * Math.max(0, bottom - top);
      recordDamageMetric(
        surfaceArea > 0 ? Math.min(1, damageArea / surfaceArea) : 1,
        performance.now() - start,
        damageCommandCount,
      );
    }
    return true;
  }

  /**
   * Content Surface에 씬을 렌더링한다.
   */
  private renderContent(
    cullingBounds: DOMRect,
    camera: CameraState,
    retainSnapshot = false,
  ): void {
    if (!this.contentCanvas || !this.contentSurface || !this.contentNode)
      return;

    if (process.env.NODE_ENV === "development") {
      this.devContentRenderCount++;
    }

    // content/full 렌더가 수행되면 cleanup 목적(최종 품질 정리)이 충족되므로 예약을 취소한다.
    // (카메라 모션 도중 스타일 변경 등이 겹쳤을 때, 모션 종료 후 불필요한 추가 full render 방지)
    this.cancelCleanupRender();

    const isDev = process.env.NODE_ENV === "development";
    const start = performance.now();

    // 스냅샷 정책 (ADR-153 Phase 3 — R7): CoW 복사 회피
    const policy = this.resolveSnapshotPolicy();
    retainSnapshot &&= policy === "ping-pong";
    if (!retainSnapshot) this.clearReusableSnapshot();
    if (policy === "ping-pong") this.ensureStandbySurface();
    const pendingDamage = this.pendingDamage;
    if (
      pendingDamage &&
      policy === "ping-pong" &&
      this.renderDamagedContent(camera, pendingDamage)
    ) {
      return;
    }
    if (pendingDamage && damageMetricsEnabled) {
      damageMetrics.damageFallbackCount += 1;
    }
    if (process.env.NODE_ENV === "development") {
      if (pendingDamage) renderCounters.contentDamageFallbacks += 1;
      renderCounters.contentFullRenders += 1;
    }
    this.pendingDamage = null;
    // 대기 표면이 없으면(single 정책 또는 생성 실패) content 표면에 직접 그린다
    const standby =
      policy === "ping-pong" && this.standbySurface && this.standbyCanvas
        ? { surface: this.standbySurface, canvas: this.standbyCanvas }
        : null;
    const targetSurface = standby ? standby.surface : this.contentSurface;
    const targetCanvas = standby ? standby.canvas : this.contentCanvas;

    if (targetSurface === this.contentSurface && this.contentSnapshot) {
      // early-release: 스냅샷이 살아 있는 채로 그 표면에 그리면 Ganesh 가
      // 텍스처 전체를 copy-on-write 복사한다 — 그리기 전에 해제한다.
      this.contentSnapshot.delete();
      this.contentSnapshot = null;
    }

    // 전체 콘텐츠 렌더링 (Pencil 방식: content invalidation은 full rerender)
    const padCss = this.contentPaddingDevicePx / this.dpr;
    const padScene = padCss / Math.max(camera.zoom, 0.001);
    const paddedBounds = new DOMRect(
      cullingBounds.x - padScene,
      cullingBounds.y - padScene,
      cullingBounds.width + padScene * 2,
      cullingBounds.height + padScene * 2,
    );

    // 투명 배경으로 클리어 — 그리드가 콘텐츠 아래(main canvas)에서 보이도록
    // 배경색은 present()에서 main canvas에 적용한다.
    targetCanvas.clear(this.ck.Color4f(0, 0, 0, 0));
    targetCanvas.save();
    targetCanvas.scale(this.dpr, this.dpr);
    targetCanvas.translate(padCss, padCss);
    targetCanvas.translate(camera.panX, camera.panY);
    targetCanvas.scale(camera.zoom, camera.zoom);
    // ADR-153 Phase 1-e: 씬 재기록 (WASM CPU) 구간 분해 라벨
    const recordBegin = isDev ? markBegin() : 0;
    // ADR-272 Phase 2: 미리 기록의 후보 사각형 · 카메라 칸이 이 배율을 쓴다.
    setNodePictureWarmupZoom(camera.zoom);
    let fullyCulled = false;
    this.contentNode.renderSkia(targetCanvas, paddedBounds, () => {
      fullyCulled = true;
    });
    if (isDev) {
      markEnd(PERF_LABEL.RENDER_SKIA_RECORD_CONTENT, recordBegin);
      // ADR-153 Phase 1-b: 이번 content 렌더의 커맨드/드로콜 수 회수
      const stats = takeDrawStats();
      recordWasmMetric("commandCount", stats.commands);
      recordWasmMetric("drawCallCount", stats.draws);
    }
    targetCanvas.restore();

    // 콘텐츠 스냅샷 생성
    // ADR-153 Phase 1-e: Ganesh op 실행 + snapshot 구간 분해 라벨 (격차 5 감시 지표)
    const flushBegin = isDev ? markBegin() : 0;
    this.releaseSnapshotForReplacement(retainSnapshot);
    targetSurface.flush();
    this.contentSnapshot = targetSurface.makeImageSnapshot();
    if (fullyCulled)
      (this.transparentSnapshots ??= new WeakSet()).add(this.contentSnapshot);
    this.snapshotContentNode = this.contentNode;
    if (isDev) {
      markEnd(PERF_LABEL.RENDER_SKIA_FLUSH_CONTENT, flushBegin);
    }

    // ping-pong swap — "스냅샷은 항상 this.contentSurface 를 참조" 불변식 유지
    if (standby) {
      [this.contentSurface, this.standbySurface] = [
        this.standbySurface,
        this.contentSurface,
      ];
      [this.contentCanvas, this.standbyCanvas] = [
        this.standbyCanvas,
        this.contentCanvas,
      ];
      this.syncStandbyFromContentSnapshot();
    } else {
      this.standbyContentSynchronized = false;
    }

    this.snapshotCamera.zoom = camera.zoom; // camera-only blit 델타 기준점 갱신
    this.snapshotCamera.panX = camera.panX;
    this.snapshotCamera.panY = camera.panY;
    this.contentDirty = false;
    this.pendingFull = false;

    if (isDev) {
      recordWasmMetric("contentRenderTime", performance.now() - start);
    }
  }

  /**
   * Content 스냅샷을 Main Surface에 블리팅한다 (flush는 호출자가 수행).
   */
  private blitToMainNoFlush(snapshot = this.contentSnapshot): void {
    if (!snapshot) return;

    // clear는 present()에서 수행 (그리드가 콘텐츠 아래에 위치하도록)
    this.mainCanvas.drawImage(
      snapshot,
      -this.contentPaddingDevicePx,
      -this.contentPaddingDevicePx,
    );
  }

  /**
   * Phase 4: 카메라만 변경된 프레임에서 캐시된 스냅샷에 아핀 변환만 적용한다.
   *
   * content re-render 없이 이전 스냅샷을 카메라 델타만큼 이동/스케일하여
   * ~1ms 이내로 프레임을 완성한다.
   * 가장자리 아티팩트는 Cleanup Render(Phase 1)로 200ms 후 보정된다.
   */
  private blitWithCameraTransformNoFlush(
    camera: CameraState,
    snapshot = this.contentSnapshot,
    snapshotCamera = this.snapshotCamera,
  ): void {
    if (!snapshot) return;

    // clear는 present()에서 수행 (그리드가 콘텐츠 아래에 위치하도록)
    this.mainCanvas.save();

    // 스냅샷 픽셀 (px, py) → 새 위치로 변환:
    //   oldPixelX = (sceneX * oldZoom + oldPanX) * dpr
    //   newPixelX = (sceneX * newZoom + newPanX) * dpr
    // canvas.translate(tx, ty) → canvas.scale(r, r) 적용 시:
    //   newPixelX = oldPixelX * r + tx
    //   tx = (newPanX - oldPanX * r) * dpr
    const zoomRatio = camera.zoom / snapshotCamera.zoom;
    const tx = (camera.panX - snapshotCamera.panX * zoomRatio) * this.dpr;
    const ty = (camera.panY - snapshotCamera.panY * zoomRatio) * this.dpr;

    this.mainCanvas.translate(tx, ty);
    this.mainCanvas.scale(zoomRatio, zoomRatio);

    drawSnapshot(
      this.mainCanvas,
      snapshot,
      -this.contentPaddingDevicePx,
      -this.contentPaddingDevicePx,
      Math.abs(zoomRatio - 1) > 1e-6,
    );
    this.mainCanvas.restore();
  }

  /**
   * 오버레이 노드 1개를 카메라 변환(DPR 스케일 + pan/zoom) 안에서 렌더링한다.
   *
   * 선택/호버 chrome(`overlayNode`)이 요소와 동일한 좌표계에서 동작하도록
   * 한다. 종전에는 씬 좌표계 그리드(`screenOverlayNode`)도 같은 변환
   * 시퀀스를 써서 한 루틴으로 묶여 있었고, 그리드 제거(2026-08-14) 후
   * 남은 소비자는 `overlayNode` 뿐이다.
   */
  private renderNodeWithCamera(
    node: SkiaRenderable | null,
    cullingBounds: DOMRect,
    camera: CameraState,
  ): void {
    if (!node) return;
    this.mainCanvas.save();
    this.mainCanvas.scale(this.dpr, this.dpr);
    this.mainCanvas.translate(camera.panX, camera.panY);
    this.mainCanvas.scale(camera.zoom, camera.zoom);
    node.renderSkia(this.mainCanvas, cullingBounds);
    this.mainCanvas.restore();
  }

  private retainedForPresentation(camera: CameraState): CameraSnapshot | null {
    return this.reusableSnapshotMatchesCamera(camera) ||
      ((camera.zoom > this.snapshotCamera.zoom * 3 ||
        !this.canBlitWithCameraTransform(camera)) &&
        this.canUseReusableSnapshot(camera))
      ? this.reusableSnapshot
      : null;
  }

  private overlayIsEmpty(bounds: DOMRect): boolean {
    return (
      !this.overlayNode || this.overlayNode.isPaintEmpty?.(bounds) === true
    );
  }

  private isNativeHorizontalPan(camera: CameraState): boolean {
    return (
      !!this.contentNode?.canPreserveHorizontalPan &&
      camera.panX !== this.lastCamera.panX &&
      camera.zoom === this.lastCamera.zoom &&
      camera.zoom === this.snapshotCamera.zoom &&
      camera.panY === this.lastCamera.panY &&
      camera.panY === this.snapshotCamera.panY &&
      Number.isInteger((camera.panX - this.snapshotCamera.panX) * this.dpr) &&
      Number.isInteger(
        (this.lastCamera.panX - this.snapshotCamera.panX) * this.dpr,
      )
    );
  }

  private canKeepHorizontalMain(bounds: DOMRect, camera: CameraState): boolean {
    if (
      this.mainSurfaceExposed ||
      !this.contentSnapshot ||
      this.contentSnapshot !== this.lastPresentedImage ||
      this.snapshotContentNode !== this.contentNode ||
      !this.isNativeHorizontalPan(camera) ||
      this.retainedForPresentation(camera)
    )
      return false;
    const pad = this.contentPaddingDevicePx;
    const previousShift =
      (this.lastCamera.panX - this.snapshotCamera.panX) * this.dpr;
    const nextShift = (camera.panX - this.snapshotCamera.panX) * this.dpr;
    const margin = 2;
    // Presentation permits a one-pixel coverage tolerance; this stronger proof requires real image pixels.
    if (Math.max(Math.abs(previousShift), Math.abs(nextShift)) + margin > pad)
      return false;
    const swept = {
      x: pad - Math.max(previousShift, nextShift) - margin,
      y: pad - margin,
      width:
        this.mainSurface.width() +
        Math.abs(nextShift - previousShift) +
        2 * margin,
      height: this.mainSurface.height() + 2 * margin,
    };
    return (
      this.contentNode!.canPreserveHorizontalPan!(swept) &&
      this.lastOverlayEmpty &&
      this.overlayIsEmpty(bounds)
    );
  }

  private canKeepTransparentMain(
    bounds: DOMRect,
    camera: CameraState,
  ): boolean {
    if (
      this.mainSurfaceExposed ||
      !this.lastContentEmpty ||
      !this.lastOverlayEmpty
    )
      return false;
    const snapshot =
      this.retainedForPresentation(camera)?.image ?? this.contentSnapshot;
    return (
      !!snapshot &&
      this.transparentSnapshots?.has(snapshot) === true &&
      this.overlayIsEmpty(bounds)
    );
  }

  private present(cullingBounds: DOMRect, camera: CameraState): void {
    const cached = this.retainedForPresentation(camera);
    const snapshot = cached?.image ?? this.contentSnapshot;
    const snapshotCamera = cached?.camera ?? this.snapshotCamera;
    const contentEmpty =
      !!snapshot && this.transparentSnapshots?.has(snapshot) === true;
    const overlayEmpty =
      (contentEmpty || this.isNativeHorizontalPan(camera)) &&
      this.overlayIsEmpty(cullingBounds);
    // 실패가 중간에 발생해도 다음 호출은 main에 실제로 다시 그린다.
    this.lastContentEmpty = this.lastOverlayEmpty = false;
    this.mainCanvas.clear(this.ck.Color4f(0, 0, 0, 0));
    const cameraMatchesSnapshot =
      camera.zoom === snapshotCamera.zoom &&
      camera.panX === snapshotCamera.panX &&
      camera.panY === snapshotCamera.panY;

    const isDev = process.env.NODE_ENV === "development";
    const blitStart = isDev ? performance.now() : 0;
    if (cameraMatchesSnapshot) {
      this.blitToMainNoFlush(snapshot);
    } else {
      this.blitWithCameraTransformNoFlush(camera, snapshot, snapshotCamera);
    }
    if (isDev) {
      recordWasmMetric("blitTime", performance.now() - blitStart);
    }
    const overlayBegin = isDev ? markBegin() : 0;
    this.renderNodeWithCamera(this.overlayNode, cullingBounds, camera);
    if (isDev) markEnd("render.skia.overlay", overlayBegin);
    // ADR-153 Phase 1-e: 화면 surface 제출 구간 분해 라벨
    const flushMainBegin = isDev ? markBegin() : 0;
    this.mainSurface.flush();
    this.lastPresentedImage = snapshot;
    this.lastContentEmpty = contentEmpty;
    this.lastOverlayEmpty = overlayEmpty;
    recordMainSubmission();
    if (isDev) {
      this.surfaceOwner.sampleUsage();
      markEnd(PERF_LABEL.RENDER_SKIA_FLUSH_MAIN, flushMainBegin);
    }
  }

  /**
   * transition/animation 보간값을 SkiaNodeData에 직접 override한다.
   *
   * CSS 스펙에 따라 animation 값이 transition 값보다 우선한다.
   * 따라서 transition 먼저 적용 후 animation으로 덮어쓴다.
   *
   * @returns dirty 노드가 하나라도 있으면 true (프레임 승격용)
   */
  private applyAnimationOverrides(now: number): boolean {
    // Early exit: transition/animation 모두 비활성이면 Set 할당 없이 반환
    const tmActive = this.transitionManager?.isActive() ?? false;
    const aeActive = this.animationEngine?.isActive() ?? false;
    this.animationCleanupPending = tmActive || aeActive;
    if (!tmActive && !aeActive) {
      setVolatileNodeIds(null);
      return false;
    }

    const dirtyTransition = tmActive
      ? this.transitionManager!.tick(now)
      : undefined;
    const dirtyAnimation = aeActive
      ? this.animationEngine!.tick(now)
      : undefined;

    // 둘 다 있으면 병합, 하나만 있으면 그대로 사용
    let allDirty: Set<string>;
    if (dirtyTransition && dirtyAnimation) {
      allDirty = new Set<string>(dirtyTransition);
      for (const id of dirtyAnimation) allDirty.add(id);
    } else {
      allDirty = dirtyTransition ?? dirtyAnimation ?? new Set<string>();
    }
    // 노드 Picture 캐시 volatile 면제 (ADR-153 Phase 3): tick 이 skiaData 를
    // in-place mutate 하는 노드는 identity 키가 변경을 못 보므로 캐시에서 제외.
    setVolatileNodeIds(allDirty); // 빈 집합 → null 정규화는 setter 가 수행
    if (allDirty.size === 0) return false;

    // transition(낮은 우선순위) → animation(높은 우선순위) 순으로 적용
    const sources = [this.transitionManager, this.animationEngine].filter(
      Boolean,
    ) as Array<{ getCurrentValue(id: string, prop: string): unknown }>;

    for (const elementId of allDirty) {
      const node = getSkiaNode(elementId);
      if (!node) continue;

      for (const source of sources) {
        const opacity = source.getCurrentValue(elementId, "opacity");
        if (typeof opacity === "number") {
          this.applyOpacityToNode(node, opacity);
        }

        const width = source.getCurrentValue(elementId, "width");
        if (typeof width === "number") node.width = width;

        const height = source.getCurrentValue(elementId, "height");
        if (typeof height === "number") node.height = height;

        const borderRadius = source.getCurrentValue(elementId, "borderRadius");
        if (typeof borderRadius === "number" && node.box) {
          node.box.borderRadius = borderRadius;
        }
      }
    }

    return true;
  }

  /**
   * SkiaNodeData의 effects 배열에 OpacityEffect를 추가하거나 기존 항목을 갱신한다.
   */
  private applyOpacityToNode(
    node: {
      effects?: Array<{ type: string; value?: number; source?: string }>;
    },
    opacity: number,
  ): void {
    if (!node.effects) node.effects = [];
    // Animation must own its own slot. Replacing style/state opacity here
    // would make the next animation tick destroy canonical provenance.
    const existingIdx = node.effects.findIndex(
      (e) => e.type === "opacity" && e.source === "animation",
    );
    const effect: OpacityEffect = {
      type: "opacity",
      value: opacity,
      source: "animation",
    };
    if (existingIdx >= 0) {
      node.effects[existingIdx] = effect;
    } else {
      node.effects.push(effect);
    }
  }

  /**
   * 이중 Surface 모드로 한 프레임을 렌더링한다.
   *
   * 프레임 분류에 따라 최소 작업만 수행:
   * - idle → 스킵
   * - present → 캐시 blit + 오버레이
   * - camera-only → 캐시 blit(아핀) + 오버레이
   * - content/full → 컨텐츠 재렌더 + 캐시 갱신
   */
  private renderDualSurface(
    cullingBounds: DOMRect,
    registryVersion: number,
    camera: CameraState,
    overlayVersion: number,
    screenOverlayVersion: number,
  ): boolean {
    if (this.disposed || !this.contentNode) {
      // renderRaf 는 이미 증가했다 — 어느 frame.* 에도 안 들어가는 프레임을
      // 남겨두면 renderRaf > sum(frame.*) 의 사유를 알 수 없다.
      countFrameEvent("frameAborted");
      return false;
    }

    const now = performance.now();
    this.tickDevMetrics(now);

    if (process.env.NODE_ENV === "development") {
      if (this.devFrameWindowStartMs <= 0) {
        this.devFrameWindowStartMs = now;
        this.devFrameCount = 0;
        this.devIdleFrameCount = 0;
        this.devSubmissionCount = 0;
      }
      this.devFrameCount++;
    }

    // Lazy init content surface
    if (!this.contentSurface) {
      const initBegin =
        process.env.NODE_ENV === "development" ? markBegin() : 0;
      this.initContentSurface();
      if (process.env.NODE_ENV === "development")
        markEnd("render.skia.surface.init", initBegin);
      // Content surface 실패 시 레거시 폴백
      if (!this.contentSurface) {
        // 이 경로는 classifyFrame 을 거치지 않아 frame.* 버킷이 없다.
        // GPU surface 열화 run 을 진단하려면 별도로 세야 한다.
        countFrameEvent("singleSurfaceFallback");
        return this.renderSingleSurface(cullingBounds, camera);
      }
    }

    const frameStart = now;
    const classification = this.classifyFrame(
      registryVersion,
      camera,
      overlayVersion,
      screenOverlayVersion,
    );
    let frameType = classification.type;
    let frameReason = classification.reason;

    // transition/animation 보간값을 SkiaNodeData에 override.
    // overlay present 중에도 content animation은 계속 진행돼야 한다. drag
    // presentation이 active면 정적 배경은 contentNode가, dragged subtree는
    // volatile picture miss가 각각 최신 값을 기록한다.
    const hasAnimationChanges = this.applyAnimationOverrides(now);
    if (hasAnimationChanges) this.clearReusableSnapshot();
    if (
      (frameType === "idle" || frameType === "present") &&
      hasAnimationChanges
    ) {
      frameType = "content";
      frameReason = "animation";
    }
    if (
      (frameType === "camera-only" || frameType === "present") &&
      (this.canKeepTransparentMain(cullingBounds, camera) ||
        (frameType === "camera-only" &&
          !hasAnimationChanges &&
          this.canReuseContentPreparation(
            registryVersion,
            overlayVersion,
            screenOverlayVersion,
          ) &&
          this.canKeepHorizontalMain(cullingBounds, camera)))
    )
      frameType = "idle";
    countFrameEvent(FRAME_EVENT_NAME[frameType]);

    // ADR-153 Phase 1-a: contentSurface 캐시 hit(스냅샷 재사용) / miss(재렌더 + 사유)
    if (process.env.NODE_ENV === "development") {
      this.countContentPadDevMetrics(camera, frameReason);
      if (frameType === "content" || frameType === "full") {
        const renderReason = this.canRenderDamage(camera)
          ? "damage"
          : (frameReason ?? "unknown");
        getCacheMetrics("contentSurface").recordMiss(renderReason);
      } else if (frameType === "present" || frameType === "camera-only") {
        getCacheMetrics("contentSurface").recordHit();
      }
    }

    // ADR-153 Phase 1-c: GPU 프레임 시간 — 직전 in-flight 결과 poll 후 이번 프레임 측정
    // (일반 production은 null이며 명시적 GPU timer opt-in에서만 수집)
    this.pollGpuTimer();
    if (frameType !== "idle" && this.gpuTimer) {
      this.gpuTimer.frameBegin();
    }

    let submitted = false;
    switch (frameType) {
      case "idle":
        if (process.env.NODE_ENV === "development") {
          this.devIdleFrameCount++;
        }
        break;

      case "present":
      case "camera-only":
        this.present(cullingBounds, camera);
        submitted = true;
        break;

      case "content":
      case "full":
        if (
          frameReason === "coverage-refresh" &&
          !hasAnimationChanges &&
          this.isNativeHorizontalPan(camera)
        )
          this.contentNode.requestHorizontalPanProof?.();
        this.renderContent(
          cullingBounds,
          camera,
          !hasAnimationChanges &&
            (frameReason === "zoom-refresh" ||
              frameReason === "coverage-refresh"),
        );
        // 새 padded cache는 다음 움직임에도 필요하다. main만 계속 투명할 때 그 제출을 생략한다.
        if (!this.canKeepTransparentMain(cullingBounds, camera)) {
          this.present(cullingBounds, camera);
          submitted = true;
        }
        break;
    }

    if (frameType !== "idle") {
      this.gpuTimer?.frameEnd();
    }

    if (process.env.NODE_ENV === "development" && frameType !== "idle") {
      recordWasmMetric("skiaFrameTime", performance.now() - frameStart);
    }

    if (process.env.NODE_ENV === "development") {
      if (submitted) this.devSubmissionCount++;
      const elapsed = performance.now() - this.devFrameWindowStartMs;
      if (elapsed >= 1000 && this.devFrameCount > 0) {
        const ratio = this.devIdleFrameCount / this.devFrameCount;
        const presentsPerSec = this.devSubmissionCount / (elapsed / 1000);
        recordWasmMetric("idleFrameRatio", ratio);
        recordWasmMetric("presentFramesPerSec", presentsPerSec);
        flushWasmMetrics();
        this.devFrameWindowStartMs = performance.now();
        this.devFrameCount = 0;
        this.devIdleFrameCount = 0;
        this.devSubmissionCount = 0;
      }
    }

    this.lastRegistryVersion = registryVersion;
    this.lastOverlayVersion = overlayVersion;
    this.lastScreenOverlayVersion = screenOverlayVersion;
    this.lastCamera.zoom = camera.zoom;
    this.lastCamera.panX = camera.panX;
    this.lastCamera.panY = camera.panY;
    return submitted;
  }

  // ============================================
  // Phase 5: 레거시 단일 Surface 렌더링
  // ============================================

  /**
   * 단일 Surface로 한 프레임을 렌더링한다.
   *
   * content surface 생성 실패 시 `renderDualSurface` 가 폴백으로 호출하는
   * **현역 경로** — 이름의 "legacy" 가 지원 중단을 뜻하지 않는다.
   * (구 `DUAL_SURFACE_CACHE` 플래그 조건은 제거됨 — dual surface 는 상시 경로)
   */
  private renderSingleSurface(
    cullingBounds: DOMRect,
    camera: CameraState,
  ): boolean {
    if (this.disposed || !this.contentNode) return false;
    this.lastContentEmpty = this.lastOverlayEmpty = false;

    const start = performance.now();

    // ADR-902: void 영역 투명화. 페이지 body fill 은 element 트리에서 유지.
    this.mainCanvas.clear(this.ck.Color4f(0, 0, 0, 0));
    this.mainCanvas.save();
    this.mainCanvas.scale(this.dpr, this.dpr);
    this.mainCanvas.translate(camera.panX, camera.panY);
    this.mainCanvas.scale(camera.zoom, camera.zoom);
    this.contentNode.renderSkia(this.mainCanvas, cullingBounds);
    if (this.overlayNode) {
      this.overlayNode.renderSkia(this.mainCanvas, cullingBounds);
    }
    this.mainCanvas.restore();
    this.mainSurface.flush();
    recordMainSubmission();

    if (process.env.NODE_ENV === "development") {
      this.surfaceOwner.sampleUsage();
      recordWasmMetric("skiaFrameTime", performance.now() - start);
    }
    return true;
  }

  /**
   * 통합 렌더 진입점.
   *
   * 실제 main surface flush가 수행된 경우에만 true를 반환한다. bootstrap
   * readiness는 이 제출 신호를 소비하며, idle RAF는 acknowledgment가 아니다.
   */
  render(
    cullingBounds: DOMRect,
    registryVersion: number,
    camera: CameraState,
    overlayVersion: number,
    screenOverlayVersion: number,
  ): boolean {
    try {
      return this.renderDualSurface(
        cullingBounds,
        registryVersion,
        camera,
        overlayVersion,
        screenOverlayVersion,
      );
    } finally {
      // 프레임 중 캐시 퇴거가 미뤄 둔 WASM 폐기(Paragraph/SkPicture)를 모든
      // surface flush 뒤에 일괄 수행한다. flush 전 delete 는 deferred draw 의
      // use-after-free — 해당 텍스트/노드가 화면에서 조용히 소실된다 (ADR-174).
      drainPendingWasmDisposals();
    }
  }

  /** idle에서도 마지막 query만 비차단 수거한다. scene 구축이나 surface 제출은 없다. */
  needsAnimationFrame(): boolean {
    return (
      this.animationCleanupPending ||
      !!this.transitionManager?.isActive() ||
      !!this.animationEngine?.isActive()
    );
  }

  hasPendingGpuQuery(): boolean {
    return (this.gpuTimer?.status().pending ?? 0) > 0;
  }

  pollGpuTimer(): void {
    const gpuMs = this.gpuTimer?.poll();
    if (gpuMs != null && process.env.NODE_ENV === "development")
      recordWasmMetric("gpuFrameTime", gpuMs);
  }

  // ============================================
  // 리사이즈 / 리소스 관리
  // ============================================

  /**
   * Surface를 새 크기로 재생성한다.
   */
  resize(htmlCanvas: HTMLCanvasElement): void {
    if (this.disposed) return;

    // DPR 갱신 — 외부 모니터 이동 등으로 변경될 수 있음 (I-H4)
    this.dpr = window.devicePixelRatio || 1;
    this.contentPaddingDevicePx = this.resolveContentPaddingDevicePx();
    // 소실 중 (복원 전) 의 크기 변경은 surface 를 두고 복원의 resize 에 맡긴다 — 소실된 GL 위에 새 context 를
    // 만들지 않는다. 그리기는 scheduler 가 멈춰 있다.
    if (this.surfaceOwner.isAwaitingRestore()) return;

    // Content surface 정리
    this.disposeContentSurface();

    // Main surface 재생성 — 옛 surface 를 먼저 지우고 (소실된 context 면 그 뒤 소유자가 context 를 지운다)
    this.lastContentEmpty = this.lastOverlayEmpty = false;
    this.mainSurfaceExposed = false;
    this.mainSurface.delete();
    this.mainSurface = this.surfaceOwner.makeSurface(htmlCanvas);
    this.mainCanvas = this.mainSurface.getCanvas();
    setImageBackend(this.surfaceOwner.getBackend());

    // Content surface는 다음 render()에서 lazy 재생성
    this.contentDirty = true;
    this.pendingFull = true;
  }

  private disposeContentSurface(): void {
    this.lastPresentedImage = null;
    this.clearReusableSnapshot();
    this.contentSnapshot?.delete();
    this.contentSnapshot = null;
    this.snapshotContentNode = null;
    this.pendingDamage = null;
    this.pendingFull = true;
    this.contentSurface?.delete();
    this.contentSurface = null;
    this.contentCanvas = null;
    this.standbySurface?.delete();
    this.standbySurface = null;
    this.standbyCanvas = null;
    this.standbyContentSynchronized = false;
  }

  /**
   * `webglcontextlost` — GrDirectContext 를 abandon 한다 (GL 호출 없이 자원 포기). 다음 `resize`
   * (복원 콜백) 가 옛 surface · context 를 지우고 새 context 를 만든다.
   */
  contextLost(): void {
    this.lastContentEmpty = this.lastOverlayEmpty = false;
    this.surfaceOwner.contextLost();
    this.clearReusableSnapshot();
  }

  /** `webglcontextrestored` — 새 context 위에 surface 를 다시 만든다. */
  contextRestored(htmlCanvas: HTMLCanvasElement): void {
    this.surfaceOwner.contextRestored();
    this.resize(htmlCanvas);
  }

  /** 내부 Canvas 인스턴스 (직접 그리기용) */
  getCanvas(): Canvas {
    this.mainSurfaceExposed = true;
    return this.mainCanvas;
  }

  /** 내부 Surface 인스턴스 */
  getSurface(): Surface {
    this.mainSurfaceExposed = true;
    return this.mainSurface;
  }

  /** 모든 리소스 해제 */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.cleanupTimer) {
      clearTimeout(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.gpuTimer?.dispose();
    this.unregisterFrameCapture();
    this.devUnregisterMemorySource?.();
    this.devUnregisterMemorySource = null;
    this.gpuTimer = null;
    this.disposeContentSurface();
    // resize 가 옛 surface 를 지운 뒤 새 surface 생성에 실패했으면 이미 지워져 있다 (감사 L12).
    if (!this.mainSurface.isDeleted()) this.mainSurface.delete();
    // 마지막 프레임이 미뤄 둔 폐기가 남아 있을 수 있다 — 프레임 밖이므로 즉시 배수
    drainPendingWasmDisposals();
    // GrDirectContext 는 그 위의 surface · 이미지가 다 지워진 뒤에 지운다.
    this.surfaceOwner.dispose();
  }
}
