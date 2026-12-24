import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Canvas, CanvasKit, FontMgr } from "canvaskit-wasm";
import { buildSpacingBands } from "../interaction/spacingGeometry";
import { pillRadius, renderSpacingOverlay } from "./spacingOverlayRenderer";
import { getCacheMetrics } from "./cacheMetrics";
import { acquirePooledPaint, releasePooledPaint } from "./paints";
import { OVERLAY_BLUE_RGB, OVERLAY_PINK_RGB } from "./semanticOverlayColors";

/**
 * 2026-11-22 — 스크롤 상자의 넘친 gap 핸들은 그리지 않는다. 항목 300 인 ListBox 를 선택하면 핸들
 * 303 을 매 프레임 그려 (paint 606 대여) 거의 전부가 clip 에 버려졌다 (ratchet scroll-boxes scroll
 * `caches.paintPool.hits` 7,598 → 65,168). 그리는 핸들 = 히트되는 핸들 (`spacingHandleInView`).
 */
function mockCk() {
  class MockPaint {
    color: readonly number[] = [];
    style = 0;
    strokeWidth = 0;
    setAntiAlias(): void {}
    setStyle(style: number): void {
      this.style = style;
    }
    setColor(color: readonly number[]): void {
      this.color = color;
    }
    setStrokeWidth(width: number): void {
      this.strokeWidth = width;
    }
    setStrokeCap(): void {}
    setStrokeJoin(): void {}
    setBlendMode(): void {}
    setPathEffect(): void {}
    setShader(): void {}
    setImageFilter(): void {}
    setColorFilter(): void {}
  }
  return {
    Paint: MockPaint,
    PaintStyle: { Fill: 0, Stroke: 1 },
    StrokeCap: { Butt: 0 },
    StrokeJoin: { Miter: 0 },
    BlendMode: { SrcOver: 0 },
    ClipOp: { Intersect: 1 },
    BLACK: [0, 0, 0, 1],
    Color4f: (...c: number[]) => c,
    LTRBRect: (l: number, t: number, r: number, b: number) => [l, t, r, b],
    RRectXY: (rect: number[]) => rect,
  } as unknown as CanvasKit;
}

function mockCanvas() {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    clipRect: vi.fn(),
    drawRRect: vi.fn(),
  };
}

describe("renderSpacingOverlay — clip 밖 핸들 (2026-11-22)", () => {
  const items = Array.from({ length: 300 }, (_, i) => ({
    x: 4,
    y: 4 + i * 20,
    width: 232,
    height: 20,
  }));
  const ownerBounds = { x: 0, y: 0, width: 240, height: 300 };
  const bands = buildSpacingBands({
    ownerBounds,
    border: { top: 0, right: 0, bottom: 0, left: 0 },
    padding: { top: 4, right: 4, bottom: 4, left: 4 },
    gap: { axis: "vertical", value: 0, reverse: false, childBounds: items },
  });

  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    getCacheMetrics("paintPool").reset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("가시 영역에 걸친 핸들만 그린다 (303 → 19, 핸들마다 stroke · fill 2 번)", () => {
    const canvas = mockCanvas();
    renderSpacingOverlay(mockCk(), canvas as unknown as Canvas, {
      bands,
      clipRect: ownerBounds,
      hoveredBandId: null,
      active: null,
      zoom: 1,
      fontMgr: {} as FontMgr,
    });
    expect(canvas.drawRRect).toHaveBeenCalledTimes(19 * 2);
    // 같은 즉시 그리기 호출의 핸들은 두 paint를 공유한다. 핸들 수만큼 reset하지 않는다.
    expect(getCacheMetrics("paintPool").totalRequests).toBe(2);
  });

  it("가시 영역 정보가 없으면 모두 그린다", () => {
    const canvas = mockCanvas();
    renderSpacingOverlay(mockCk(), canvas as unknown as Canvas, {
      bands,
      clipRect: null,
      hoveredBandId: null,
      active: null,
      zoom: 1,
    });
    expect(canvas.drawRRect).toHaveBeenCalledTimes(303 * 2);
    expect(getCacheMetrics("paintPool").totalRequests).toBe(2);
  });

  it("가시 핸들이 없으면 paint를 대여하지 않는다", () => {
    const canvas = mockCanvas();
    renderSpacingOverlay(mockCk(), canvas as unknown as Canvas, {
      bands,
      clipRect: { x: 1000, y: 1000, width: 10, height: 10 },
      hoveredBandId: null,
      active: null,
      zoom: 1,
    });
    expect(canvas.drawRRect).not.toHaveBeenCalled();
    expect(getCacheMetrics("paintPool").totalRequests).toBe(0);
  });

  it("반복 draw 시점의 padding/gap 색과 stroke·fill 순서·zoom 폭을 보존한다", () => {
    const canvas = mockCanvas();
    const draws: {
      rect: number[];
      color: number[];
      style: number;
      width: number;
    }[] = [];
    canvas.drawRRect.mockImplementation((rect, paint) => {
      draws.push({
        rect: [...rect],
        color: [...paint.color],
        style: paint.style,
        width: paint.strokeWidth,
      });
    });
    renderSpacingOverlay(mockCk(), canvas as unknown as Canvas, {
      bands,
      clipRect: ownerBounds,
      hoveredBandId: null,
      active: null,
      zoom: 2,
    });
    for (let i = 0; i < draws.length; i += 2) {
      expect(draws[i]).toMatchObject({
        color: [1, 1, 1, 0.9],
        style: 1,
        width: 0.5,
      });
      expect(draws[i + 1].style).toBe(0);
      expect(draws[i + 1].rect).toEqual(draws[i].rect);
    }
    const colors = new Set(
      draws.filter((_, i) => i % 2 === 1).map((draw) => draw.color.join(",")),
    );
    expect(colors).toEqual(
      new Set([
        [...OVERLAY_BLUE_RGB, 1].join(","),
        [...OVERLAY_PINK_RGB, 1].join(","),
      ]),
    );
    expect(getCacheMetrics("paintPool").totalRequests).toBe(2);
  });

  it("draw가 실패해도 두 paint를 반환하고 canvas save를 복구한다", () => {
    const ck = mockCk();
    const first = acquirePooledPaint(ck),
      second = acquirePooledPaint(ck);
    releasePooledPaint(second);
    releasePooledPaint(first);
    const canvas = mockCanvas();
    canvas.drawRRect.mockImplementationOnce(() => {
      throw new Error("draw failed");
    });
    expect(() =>
      renderSpacingOverlay(ck, canvas as unknown as Canvas, {
        bands,
        clipRect: ownerBounds,
        hoveredBandId: null,
        active: null,
        zoom: 1,
      }),
    ).toThrow("draw failed");
    const a = acquirePooledPaint(ck),
      b = acquirePooledPaint(ck);
    expect(a === first || a === second).toBe(true);
    expect(b === first || b === second).toBe(true);
    expect(a).not.toBe(b);
    releasePooledPaint(b);
    releasePooledPaint(a);
    expect(canvas.restore).toHaveBeenCalledOnce();
  });
});

/**
 * 2026-12-25 — 손잡이 (알약 모양) 의 반지름. Skia 는 좌표를 f32 로 읽어 「두 반지름의 합 > 변」 이면 반지름을
 * 줄이며 모서리마다 값이 달라지게 하고, 그 둥근 사각형은 모서리가 같은 것과 다른 GPU 프로그램으로 그린다.
 * `짧은 변 / 2` 를 그대로 주면 손잡이가 놓인 자리에 따라 두 방식으로 갈렸다.
 */
describe("pillRadius", () => {
  /** What Skia reads: the side from the f32 edges, the radius as an f32. */
  const overflows = (radius: number, near: number, far: number) =>
    Math.fround(radius) + Math.fround(radius) >
    Math.fround(far) - Math.fround(near);
  /** Handles as the overlay lays them: 2.5 thick (2 screen px at zoom 0.8), at fractional places. */
  const places = Array.from({ length: 400 }, (_, index) => {
    const top = 0.1 + index * 0.37;
    return { left: 3.3, top, right: 18.3, bottom: top + 2.5 };
  });

  it("gives a radius whose two never add up past the side Skia reads", () => {
    // (Half the short side, given as it is, does at some of these places.)
    expect(
      places.some(({ top, bottom }) =>
        overflows((bottom - top) / 2, top, bottom),
      ),
    ).toBe(true);
    for (const { left, top, right, bottom } of places) {
      const radius = pillRadius(left, top, right, bottom);
      expect(Math.fround(radius)).toBe(radius);
      expect(overflows(radius, top, bottom)).toBe(false);
      expect(overflows(radius, left, right)).toBe(false);
    }
  });

  it("stays half the short side, to the last f32 step or two", () => {
    for (const { left, top, right, bottom } of places) {
      const radius = pillRadius(left, top, right, bottom);
      expect(radius).toBeGreaterThan(1.2499);
      expect(radius).toBeLessThanOrEqual(1.2501);
    }
    expect(pillRadius(0, 0, 24, 4)).toBe(2);
    expect(pillRadius(0, 0, 4, 24)).toBe(2);
  });

  it("is zero for a box of no size", () => {
    expect(pillRadius(5, 5, 5, 9)).toBe(0);
    expect(pillRadius(5, 5, 9, 5)).toBe(0);
  });
});
