import { describe, expect, it } from "vitest";
import type { SkiaNodeData } from "./nodeRendererTypes";
import type { Canvas } from "canvaskit-wasm";
import {
  HorizontalPanPaint,
  horizontalPanPaintFor,
  trackHorizontalPanPaint,
} from "./horizontalPanPaint";

const simple = {
  type: "box",
  box: { fillColor: new Float32Array([1, 1, 1, 1]), borderRadius: 0 },
} as SkiaNodeData;
const stripe = { x: 80, y: 330, width: 1280, height: 200 };
const view = { x: 780, y: 428, width: 366, height: 225 };

describe("수평 pan에서 실제 native 기록의 불변 구간", () => {
  it("여러 색 띠와 그 바깥 글리프는 유지하고 들어오는 clip/색 경계를 그린다", () => {
    const paint = new HorizontalPanPaint();
    paint.box(simple, stripe);
    paint.obstacle({ x: 810, y: 659, width: 230, height: 34 });
    expect(paint.preserves(view)).toBe(true);
    expect(paint.preserves({ ...view, x: 1000 })).toBe(false);
    expect(paint.preserves({ ...view, y: 450 })).toBe(false);
    paint.edge({ ...stripe, x: 900 });
    expect(paint.preserves(view)).toBe(false);
  });
  it("native 행렬로 투영하고, 지원하지 않는 행렬이나 부분 수정 이후에는 제출한다", () => {
    const target = {
      getTotalMatrix: () => [2, 0, 8, 0, 2, 12, 0, 0, 1],
    } as unknown as Canvas;
    const paint = new HorizontalPanPaint();
    expect(paint.deviceRect(target, 3, 4, 10, 20)).toEqual({
      x: 14,
      y: 20,
      width: 20,
      height: 40,
    });
    paint.deviceRect(
      {
        getTotalMatrix: () => [1, 0.5, 0, 0, 1, 0, 0, 0, 1],
      } as unknown as Canvas,
      0,
      0,
      1,
      1,
    );
    expect(paint.preserves(view)).toBe(false);
    const node = trackHorizontalPanPaint({
      renderSkia(canvas) {
        horizontalPanPaintFor(canvas)?.box(simple, stripe);
      },
      renderDamageSkia() {
        return 1;
      },
    });
    const area = {} as DOMRect;
    node.renderSkia(target, area);
    expect(node.canPreserveHorizontalPan!(view)).toBe(false);
    node.requestHorizontalPanProof!();
    node.renderSkia(target, area);
    expect(node.canPreserveHorizontalPan!(view)).toBe(true);
    expect(node.renderDamageSkia!(target, area)).toBe(1);
    expect(node.canPreserveHorizontalPan!(view)).toBe(false);
  });

  it("그림자, 둥근 모서리, 지나친 복잡도는 안전 판정을 중단한다", () => {
    for (const box of [
      { borderRadius: 5 },
      { shadows: [{}] },
      { fill: { type: "image" } },
    ]) {
      const paint = new HorizontalPanPaint();
      paint.box(
        { ...simple, box: { ...simple.box, ...box } } as SkiaNodeData,
        stripe,
      );
      expect(paint.preserves(view)).toBe(false);
    }
    const arc = new HorizontalPanPaint();
    arc.box({ ...simple, arc: {} as never }, stripe);
    expect(arc.preserves(view)).toBe(false);
    const unavailable = new HorizontalPanPaint();
    unavailable.text(
      {
        PictureRecorder: class {
          constructor() {
            throw Error("unavailable");
          }
        },
      } as never,
      {} as never,
      {} as never,
    );
    expect(unavailable.preserves(view)).toBe(false);
    const paint = new HorizontalPanPaint();
    for (let i = 0; i < 100; i++) paint.edge({ ...stripe, width: 0 });
    expect(paint.preserves(view)).toBe(false);
  });
});
