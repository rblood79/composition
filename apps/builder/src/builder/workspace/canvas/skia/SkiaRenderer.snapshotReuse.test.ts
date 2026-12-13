// @vitest-environment jsdom
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { Canvas, CanvasKit, Image, Surface } from "canvaskit-wasm";
import { SkiaRenderer } from "./SkiaRenderer";
import type { CameraState } from "./types";

vi.mock("./frameScheduler", () => ({ requestCanvasFrame: vi.fn() }));

const camera = (zoom: number): CameraState => ({
  zoom,
  panX: 720 - (680 * zoom) / 0.1,
  panY: 450 - (370 * zoom) / 0.1,
});

describe("retained native CanvasKit image", () => {
  let ck: CanvasKit;
  beforeAll(async () => {
    const require = createRequire(import.meta.url);
    const bin = dirname(require.resolve("canvaskit-wasm/bin/canvaskit.js"));
    ck = await require(join(bin, "canvaskit.js"))({
      locateFile: (file: string) => join(bin, file),
    });
  });

  it.each([1, 2])(
    "DPR %i에서 첫 투명 제출·중복 공백·overlay 복귀의 RGBA를 보존한다",
    (dpr) => {
      const size = 64 * dpr;
      const main = ck.MakeSurface(size, size)!;
      const peers = [
        ck.MakeSurface(size + 16, size + 16)!,
        ck.MakeSurface(size + 16, size + 16)!,
      ];
      const oracle = ck.MakeSurface(size, size)!;
      const paint = new ck.Paint();
      paint.setColor(ck.Color(23, 70, 180, 1));
      let hasOverlay = false;
      const overlay = {
        isPaintEmpty: () => !hasOverlay,
        renderSkia: (canvas: Canvas) => {
          if (hasOverlay) canvas.drawRect(ck.XYWHRect(5, 10, 8, 7), paint);
        },
      };
      const r = Object.assign(renderer(), {
        ck,
        dpr,
        mainSurface: main,
        mainCanvas: main.getCanvas(),
        contentSurface: peers[0],
        contentCanvas: peers[0].getCanvas(),
        standbySurface: peers[1],
        standbyCanvas: peers[1].getCanvas(),
        contentSnapshot: null,
        reusableSnapshot: null,
        contentPaddingDevicePx: 8,
        lastCamera: { zoom: 1, panX: 0, panY: 0 },
        contentNode: {
          renderSkia: (
            _canvas: Canvas,
            _area: DOMRect,
            fullyCulled?: () => void,
          ) => fullyCulled?.(),
        },
        overlayNode: overlay,
      });
      const pixels = (surface: Surface) =>
        surface.getCanvas().readPixels(0, 0, {
          width: size,
          height: size,
          colorType: ck.ColorType.RGBA_8888,
          alphaType: ck.AlphaType.Unpremul,
          colorSpace: ck.ColorSpace.SRGB,
        })!;
      const area = new DOMRect(0, 0, 64, 64);
      const submit = (x: number, overlayRevision = 0) => {
        const cam = { zoom: 1, panX: x, panY: 0 };
        const drawn = r.render(area, 1, cam, overlayRevision, 0);
        const canvas = oracle.getCanvas();
        canvas.clear(ck.TRANSPARENT);
        canvas.save();
        canvas.scale(dpr, dpr);
        canvas.translate(x, 0);
        overlay.renderSkia(canvas);
        canvas.restore();
        oracle.flush();
        expect(pixels(main)).toEqual(pixels(oracle));
        return drawn;
      };
      try {
        main.getCanvas().clear(ck.RED);
        r.contentDirty = true;
        expect(submit(0)).toBe(true);
        expect(submit(1)).toBe(false);
        hasOverlay = true;
        expect(submit(2, 1)).toBe(true);
        hasOverlay = false;
        expect(submit(3, 2)).toBe(true);
        expect(submit(4, 2)).toBe(false);
        r.getCanvas();
        expect(submit(5, 2)).toBe(true);
      } finally {
        r.cancelCleanupRender();
        r.disposeContentSurface();
        main.delete();
        oracle.delete();
        paint.delete();
      }
    },
  );

  for (const dpr of [1, 2])
    it(`keeps the native image immutable and presents its pixels at DPR${dpr}`, () => {
      const pad = 16 * dpr,
        size = 64 * dpr;
      const main = ck.MakeSurface(size, size)!;
      const peers = [
        ck.MakeSurface(size + pad * 2, size + pad * 2)!,
        ck.MakeSurface(size + pad * 2, size + pad * 2)!,
      ];
      const oracle = ck.MakeSurface(size, size)!;
      const retainedPixels = ck.MakeSurface(size + pad * 2, size + pad * 2)!;
      const paint = new ck.Paint();
      const draw = (canvas: Canvas) => {
        paint.setColor(ck.Color(230, 235, 245, 1));
        canvas.drawRect(ck.LTRBRect(-1000, -1000, 2000, 2000), paint);
        paint.setColor(ck.Color(30, 90, 200, 1));
        canvas.drawRect(ck.LTRBRect(40, 40, 120, 120), paint);
      };
      const pixels = (surface: Surface) =>
        surface.getCanvas().readPixels(0, 0, {
          width: surface.width(),
          height: surface.height(),
          colorType: ck.ColorType.RGBA_8888,
          alphaType: ck.AlphaType.Unpremul,
          colorSpace: ck.ColorSpace.SRGB,
        })!;
      const r = Object.assign(renderer(), {
        ck,
        dpr,
        mainSurface: main,
        mainCanvas: main.getCanvas(),
        contentSurface: peers[0],
        contentCanvas: peers[0].getCanvas(),
        standbySurface: peers[1],
        standbyCanvas: peers[1].getCanvas(),
        contentSnapshot: null,
        reusableSnapshot: null,
        contentPaddingDevicePx: pad,
        contentNode: { renderSkia: draw },
        snapshotCamera: { zoom: 0.1, panX: 0, panY: 0 },
      });
      try {
        const low = { zoom: 0.1, panX: 0, panY: 0 };
        r.renderContent(new DOMRect(0, 0, 640, 640), low, false);
        const expectedLow = pixels(r.contentSurface);
        r.renderContent(
          new DOMRect(0, 0, 160, 160),
          { zoom: 0.4, panX: 0, panY: 0 },
          true,
        );
        const retained = r.reusableSnapshot.image;
        retainedPixels.getCanvas().drawImage(retained, 0, 0);
        retainedPixels.flush();
        expect(pixels(retainedPixels)).toEqual(expectedLow);
        const target = { zoom: 0.25, panX: 0, panY: 0 };
        r.present(new DOMRect(0, 0, 256, 256), target);
        const reference = oracle.getCanvas();
        reference.clear(ck.TRANSPARENT);
        reference.save();
        reference.scale(2.5, 2.5);
        (
          reference as unknown as {
            drawImageCubic(
              image: Image,
              x: number,
              y: number,
              b: number,
              c: number,
            ): void;
          }
        ).drawImageCubic(retained, -pad, -pad, 1 / 3, 1 / 3);
        reference.restore();
        oracle.flush();
        expect(pixels(main)).toEqual(pixels(oracle));
        // Primary도 덮을 수 있지만 보간보다 정확히 일치하는 이전 native 이미지를 선택한다.
        r.renderContent(
          new DOMRect(0, 0, 533, 533),
          { zoom: 0.12, panX: 0, panY: 0 },
          true,
        );
        expect(r.canBlitWithCameraTransform(low)).toBe(true);
        expect(r.classifyFrame(1, low, 0, 0).type).toBe("camera-only");
        expect(r.cleanupTimer).toBeNull();
        r.present(new DOMRect(0, 0, 640, 640), low);
        reference.clear(ck.TRANSPARENT);
        reference.drawImage(retained, -pad, -pad);
        oracle.flush();
        expect(pixels(main)).toEqual(pixels(oracle));
        expect(r.snapshotCamera.zoom).toBe(0.12);
        r.invalidateContent({ x: 4, y: 4, width: 5, height: 5 });
        expect(retained.isDeleted()).toBe(true);
      } finally {
        r.cancelCleanupRender();
        r.disposeContentSurface();
        main.delete();
        oracle.delete();
        retainedPixels.delete();
        paint.delete();
      }
    });
});
const image = () => ({ delete: vi.fn() });
const canvas = () => ({
  clear: vi.fn(),
  save: vi.fn(),
  restore: vi.fn(),
  scale: vi.fn(),
  translate: vi.fn(),
  drawImage: vi.fn(),
  drawImageCubic: vi.fn(),
});
const surface = () => ({
  width: () => 1440,
  height: () => 900,
  delete: vi.fn(),
  isDeleted: () => false,
  getCanvas: () => canvas(),
  flush: vi.fn(),
});

describe("수평 presentation 생략", () => {
  it.each([1, 2])(
    "DPR %i에서 정수 이동, 실제 표시 이미지와 빈 overlay를 모두 요구한다",
    (dpr) => {
      const r = renderer();
      const image = r.contentSnapshot;
      const base = { zoom: 2.5, panX: 0.25, panY: -6.25 };
      const next = { ...base, panX: base.panX + 3 / dpr };
      const capture = vi.fn(() => true);
      Object.assign(r, {
        dpr,
        lastCamera: base,
        snapshotCamera: base,
        lastPresentedImage: image,
        lastOverlayEmpty: true,
        reusableSnapshot: null,
        overlayNode: { isPaintEmpty: () => true },
        mainSurfaceExposed: false,
      });
      r.contentNode.canPreserveHorizontalPan = capture;
      const area = new DOMRect(
        -next.panX / base.zoom,
        -base.panY / base.zoom,
        80,
        64,
      );
      expect(r.canKeepHorizontalMain(area, next)).toBe(true);
      expect(capture.mock.calls[0]).toEqual([
        {
          x: r.contentPaddingDevicePx - 5,
          y: r.contentPaddingDevicePx - 2,
          width: r.mainSurface.width() + 7,
          height: r.mainSurface.height() + 4,
        },
      ]);
      expect(
        r.canKeepHorizontalMain(area, {
          ...next,
          panX: next.panX + 0.125 / dpr,
        }),
      ).toBe(false);
      expect(
        r.canKeepHorizontalMain(area, { ...next, panY: next.panY + 1 / dpr }),
      ).toBe(false);
      expect(r.canKeepHorizontalMain(area, { ...next, zoom: 2.75 })).toBe(
        false,
      );
      r.lastPresentedImage = null;
      expect(r.canKeepHorizontalMain(area, next)).toBe(false);
      r.lastPresentedImage = image;
      r.overlayNode.isPaintEmpty = () => false;
      expect(r.canKeepHorizontalMain(area, next)).toBe(false);
      r.overlayNode.isPaintEmpty = () => true;
      r.lastOverlayEmpty = false;
      expect(r.canKeepHorizontalMain(area, next)).toBe(false);
      r.lastOverlayEmpty = true;
      r.mainSurfaceExposed = true;
      expect(r.canKeepHorizontalMain(area, next)).toBe(false);
    },
  );
});

// GPU construction is skipped; the production classification/presentation/ownership methods run.
function renderer() {
  const contentNode = { renderSkia: vi.fn() };
  return Object.assign(Object.create(SkiaRenderer.prototype), {
    contentNode,
    contentDirty: false,
    needsCleanupRender: false,
    pendingFull: false,
    pendingDamage: null,
    contentSnapshot: image(),
    snapshotContentNode: contentNode,
    snapshotCamera: camera(0.6717177063643428),
    reusableSnapshot: {
      image: image(),
      camera: camera(0.1),
      contentNode,
      dpr: 1,
      width: 1440,
      height: 900,
      padding: 512,
    },
    lastCamera: camera(0.6717177063643428),
    lastRegistryVersion: 1,
    lastOverlayVersion: 0,
    lastScreenOverlayVersion: 0,
    mainSurface: surface(),
    mainCanvas: canvas(),
    contentSurface: surface(),
    standbySurface: surface(),
    standbyContentSynchronized: true,
    contentPaddingDevicePx: 512,
    dpr: 1,
    cleanupTimer: null,
    overlayNode: null,
    transitionManager: null,
    animationEngine: null,
    animationCleanupPending: false,
    snapshotCubicResampler: { b: 1 / 3, c: 1 / 3 },
    ck: { Color4f: (...xs: number[]) => xs },
    surfaceOwner: {
      isAwaitingRestore: () => false,
      makeSurface: () => surface(),
      getBackend: () => null,
      contextLost: vi.fn(),
      dispose: vi.fn(),
    },
    unregisterFrameCapture: vi.fn(),
    devUnregisterMemorySource: null,
    gpuTimer: null,
    disposed: false,
  });
}

describe("camera snapshot reuse — existing quality and coverage contract", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("단발 줌은 native 크기로 바로 그리고 같은 pose의 보간 종료 타이머를 예약하지 않는다", () => {
    const r = renderer();
    r.isDiscreteZoom = () => true;
    const target = camera(0.75);
    expect(r.classifyFrame(1, target, 0, 0)).toEqual({
      type: "content",
      reason: "discrete-zoom",
    });
    expect(r.cleanupTimer).toBeNull();
    expect(r.classifyFrame(1, camera(0.1), 0, 0)).toEqual({
      type: "camera-only",
      reason: null,
    });
    r.isDiscreteZoom = () => false;
    expect(r.classifyFrame(1, target, 0, 0)).toEqual({
      type: "camera-only",
      reason: null,
    });
    expect(r.cleanupTimer).not.toBeNull();
  });

  it("reuses an earlier covered snapshot without changing the native content/standby pair", () => {
    const r = renderer(),
      current = r.contentSnapshot,
      cached = r.reusableSnapshot.image;
    const currentCamera = { ...r.snapshotCamera };
    const target = camera(0.27513557252683485);
    expect(r.classifyFrame(1, target, 0, 0)).toEqual({
      type: "camera-only",
      reason: null,
    });
    r.present(new DOMRect(0, 0, 1440, 900), target);
    expect(r.mainCanvas.drawImageCubic.mock.calls[0][0]).toBe(cached);
    expect(r.contentSnapshot).toBe(current);
    expect(r.snapshotCamera).toEqual(currentCamera);
    expect(r.standbyContentSynchronized).toBe(true);
    expect(cached.delete).not.toHaveBeenCalled();
    // An overlay-only frame must use the same valid candidate after camera movement ended.
    r.lastCamera = { ...target };
    expect(r.classifyFrame(1, target, 1, 0).type).toBe("present");
    r.present(new DOMRect(0, 0, 1440, 900), target);
    expect(r.mainCanvas.drawImageCubic.mock.calls[1][0]).toBe(cached);
  });

  it("does not relax the 3x scale limit or coverage at DPR1/2", () => {
    for (const dpr of [1, 2]) {
      const r = renderer();
      r.dpr = dpr;
      expect(r.classifyFrame(1, camera(0.300001), 0, 0).type).toBe("content");
      expect(
        r.classifyFrame(1, { ...camera(0.275), panX: 10_000 }, 0, 0).type,
      ).toBe("content");
    }
  });

  it("정확히 같은 camera의 native snapshot으로 돌아오면 보간 cleanup을 다시 그리지 않는다", () => {
    const r = renderer();
    const transformed = camera(0.27513557252683485);
    expect(r.classifyFrame(1, transformed, 0, 0).type).toBe("camera-only");
    expect(r.cleanupTimer).not.toBeNull();
    r.lastCamera = { ...transformed };
    const primary = r.contentSnapshot;
    const primaryCamera = { ...r.snapshotCamera };
    const cached = r.reusableSnapshot.image;
    expect(r.classifyFrame(1, camera(0.1), 0, 0).type).toBe("camera-only");
    expect(r.cleanupTimer).toBeNull();
    vi.advanceTimersByTime(250);
    expect(r.needsCleanupRender).toBe(false);
    expect(r.contentSnapshot).toBe(primary);
    expect(r.snapshotCamera).toEqual(primaryCamera);
    expect(r.reusableSnapshot.image).toBe(cached);
    r.disposeContentSurface();
    expect(cached.delete).toHaveBeenCalledOnce();
  });

  it("미세하게 다른 camera는 정확한 native pose로 간주하지 않는다", () => {
    for (const key of ["zoom", "panX", "panY"] as const) {
      const r = renderer();
      const target = camera(0.1);
      target[key] += key === "zoom" ? Number.EPSILON : Number.EPSILON * 128;
      expect(target[key]).not.toBe(r.reusableSnapshot.camera[key]);
      expect(r.reusableSnapshotMatchesCamera(target)).toBe(false);
      expect(r.classifyFrame(1, target, 0, 0).type).toBe("camera-only");
      vi.advanceTimersByTime(250);
      expect(r.needsCleanupRender).toBe(true);
      r.disposeContentSurface();
    }
  });

  it("DPR·surface·padding·content source가 다르면 exact snapshot을 거절한다", () => {
    for (const key of [
      "dpr",
      "width",
      "height",
      "padding",
      "contentNode",
    ] as const) {
      const r = renderer();
      r.reusableSnapshot[key] =
        key === "contentNode"
          ? { renderSkia: vi.fn() }
          : r.reusableSnapshot[key] + 1;
      expect(r.reusableSnapshotMatchesCamera(camera(0.1))).toBe(false);
      expect(r.classifyFrame(1, camera(0.1), 0, 0).type).toBe("content");
      r.disposeContentSurface();
    }
  });

  it("이미 필요한 invalidate·registry·cleanup과 animation refresh는 exact 재사용보다 우선한다", () => {
    for (const kind of [
      "invalidate",
      "registry",
      "cleanup",
      "animation",
    ] as const) {
      const r = renderer();
      if (kind === "invalidate") r.invalidateContent();
      if (kind === "cleanup") r.needsCleanupRender = true;
      if (kind === "animation") r.animationEngine = { isActive: () => true };
      const result = r.classifyFrame(
        kind === "registry" ? 2 : 1,
        camera(0.1),
        0,
        0,
      );
      expect(result.type).toBe(
        kind === "invalidate" || kind === "cleanup" ? "full" : "content",
      );
      if (kind !== "animation") expect(result.reason).toBe(kind);
      r.disposeContentSurface();
    }
    const r = renderer();
    r.setContentNode({ renderSkia: vi.fn() });
    r.releaseSnapshotForReplacement(true);
    expect(r.reusableSnapshot).toBeNull();
  });

  it("180회 왕복 zoom의 실제 재기록을 기존51회보다 줄인다", () => {
    const r = renderer();
    r.reusableSnapshot = null;
    r.snapshotCamera = camera(0.1);
    r.lastCamera = camera(0.1);
    let pose = camera(0.1),
      recordings = 0;
    for (let i = 0; i < 180; i++) {
      const delta = Math.floor(i / 12) % 2 ? 30 : -30;
      const zoom = Math.min(5, Math.max(0.1, pose.zoom * (1 - delta * 0.012)));
      const ratio = zoom / pose.zoom;
      pose = {
        zoom,
        panX: 720 - (720 - pose.panX) * ratio,
        panY: 450 - (450 - pose.panY) * ratio,
      };
      const classification = r.classifyFrame(1, pose, 0, 0);
      if (classification.type === "content") {
        recordings++;
        // 실제 전체 기록의 소유권 전환. 픽셀/COW 경로는 native CanvasKit 테스트가 별도로 검증한다.
        r.releaseSnapshotForReplacement(true);
        r.contentSnapshot = image();
        r.snapshotContentNode = r.contentNode;
        r.snapshotCamera = { ...pose };
      }
      r.lastCamera = { ...pose };
    }
    expect(recordings).toBeGreaterThan(0);
    expect(recordings).toBeLessThanOrEqual(50);
    r.disposeContentSurface();
  });

  it("never reuses animation or cleanup-pending content", () => {
    for (const field of [
      "transitionManager",
      "animationEngine",
      "animationCleanupPending",
    ]) {
      const r = renderer();
      r[field] =
        field === "animationCleanupPending" ? true : { isActive: () => true };
      expect(r.classifyFrame(1, camera(0.275), 0, 0).type).toBe("content");
    }
  });

  it("retains one lowest-scale image and releases every displaced image exactly once", () => {
    const r = renderer(),
      low = r.reusableSnapshot.image,
      current = r.contentSnapshot;
    r.releaseSnapshotForReplacement(true);
    expect(current.delete).toHaveBeenCalledOnce();
    expect(r.reusableSnapshot.image).toBe(low);
    r.contentSnapshot = image();
    r.snapshotContentNode = r.contentNode;
    const lower = r.contentSnapshot;
    r.snapshotCamera = camera(0.05);
    r.releaseSnapshotForReplacement(true);
    expect(low.delete).toHaveBeenCalledOnce();
    expect(lower.delete).not.toHaveBeenCalled();
    expect(r.reusableSnapshot.image).toBe(lower);
    r.releaseSnapshotForReplacement(false);
    expect(lower.delete).toHaveBeenCalledOnce();
    expect(r.reusableSnapshot).toBeNull();
    expect(r.contentSnapshot).toBeNull();
  });

  it("drops the extra image after document/registry changes and context loss", () => {
    for (const change of ["registry", "damage", "content", "context"]) {
      const r = renderer(),
        cached = r.reusableSnapshot.image;
      if (change === "registry") r.classifyFrame(2, camera(0.275), 0, 0);
      if (change === "damage")
        r.invalidateContent({ x: 4, y: 5, width: 6, height: 7 });
      if (change === "content") r.setContentNode({ renderSkia() {} });
      if (change === "context") r.contextLost();
      expect(cached.delete, change).toHaveBeenCalledOnce();
      expect(r.reusableSnapshot, change).toBeNull();
    }
  });

  it("releases the extra image on resize/DPR change and idempotent disposal", () => {
    for (const change of ["resize", "dispose"]) {
      const r = renderer(),
        cached = r.reusableSnapshot.image;
      if (change === "resize") {
        vi.stubGlobal("devicePixelRatio", 2);
        r.resize({});
      } else {
        r.dispose();
        r.dispose();
      }
      expect(cached.delete).toHaveBeenCalledOnce();
      expect(r.reusableSnapshot).toBeNull();
    }
  });
});
