import type { Canvas, CanvasKit, SkPicture } from "canvaskit-wasm";
import type { BoundingBox } from "../selection/types";
import type { SkiaNodeData } from "./nodeRendererTypes";
import type { SkiaRenderable } from "./types";

// 수평 이동의 coverage 갱신에만 수집한다. 복잡한 화면은 기존 렌더를 유지한다.
const MAX_OPERATIONS = 32;
type Region = BoundingBox & { solid: boolean };
const textBounds = new WeakMap<SkPicture, Float32Array>();

/** 실제로 그린 명령을 패딩이 있는 native snapshot의 픽셀 좌표로 기록한다. */
export class HorizontalPanPaint {
  private regions: Region[] = [];
  private operations = 0;
  valid = true;

  private add(box: BoundingBox, solid: boolean): void {
    if (!this.valid) return;
    if (
      ++this.operations > MAX_OPERATIONS ||
      ![box.x, box.y, box.width, box.height].every(Number.isFinite)
    ) {
      this.valid = false;
    } else if (box.width > 0 && box.height > 0) {
      this.regions.push({ ...box, solid });
    }
  }
  deviceRect(
    canvas: Canvas,
    x: number,
    y: number,
    width: number,
    height: number,
  ): BoundingBox {
    // 누적 f32 변환에는 실제 canvas의 행렬을 사용한다.
    let m: number[];
    try {
      m = canvas.getTotalMatrix();
    } catch {
      this.valid = false;
      return { x: 0, y: 0, width: 0, height: 0 };
    }
    if (
      m[1] !== 0 ||
      m[3] !== 0 ||
      m[6] !== 0 ||
      m[7] !== 0 ||
      m[8] !== 1 ||
      !(m[0] > 0 && m[4] > 0)
    )
      this.valid = false;
    const box = {
      x: m[2] + m[0] * x,
      y: m[5] + m[4] * y,
      width: m[0] * width,
      height: m[4] * height,
    };
    // 큰 좌표에서 f32 가장자리 반올림이 2 device px 여유를 넘을 수 있다.
    if (
      [
        Math.abs(m[2]),
        Math.abs(m[5]),
        Math.abs(box.x),
        Math.abs(box.y),
        box.width,
        box.height,
      ].some((v) => v > 1_048_576)
    )
      this.valid = false;
    return box;
  }

  /** 사각형 채움과 자식 clip의 좌우 가장자리 사이에서는 색이 수평으로 일정하다. */
  edge(box: BoundingBox): void {
    this.add(box, true);
  }
  obstacle(box: BoundingBox): void {
    this.add(box, false);
  }

  box(node: SkiaNodeData, bounds: BoundingBox): void {
    const box = node.box;
    if (
      !box ||
      node.arc ||
      node.effects?.length ||
      box.borderRadius !== 0 ||
      box.strokeWidth ||
      box.strokeWidths ||
      box.outlineWidth ||
      box.shadows?.length ||
      box.fillUnderlays?.length ||
      (box.fill && box.fill.type !== "color")
    ) {
      this.valid = false;
    } else this.edge(bounds);
  }

  text(ck: CanvasKit, picture: SkPicture, target: Canvas): void {
    if (!this.valid || this.operations >= MAX_OPERATIONS) {
      this.valid = false;
      return;
    }
    let bounds = textBounds.get(picture);
    if (!bounds) {
      // 실제 native picture를 CPU recorder에 재생해 글리프 잉크의 보수적 경계를 얻는다.
      // Skia가 조일 수 없는 picture는 원래의 넓은 범위를 돌려준다.
      try {
        const recorder = new ck.PictureRecorder();
        try {
          const canvas = recorder.beginRecording(picture.cullRect(), true);
          canvas.drawPicture(picture);
          const measured = recorder.finishRecordingAsPicture();
          try {
            bounds = measured.cullRect();
          } finally {
            measured.delete();
          }
        } finally {
          recorder.delete();
        }
      } catch {
        this.valid = false;
        return;
      }
      textBounds.set(picture, bounds);
    }
    this.obstacle(
      this.deviceRect(
        target,
        bounds[0],
        bounds[1],
        bounds[2] - bounds[0],
        bounds[3] - bounds[1],
      ),
    );
  }

  preserves(area: BoundingBox): boolean {
    if (!this.valid) return false;
    const right = area.x + area.width;
    const bottom = area.y + area.height;
    return this.regions.every((r) => {
      const end = r.x + r.width;
      return (
        r.y > bottom ||
        r.y + r.height < area.y ||
        r.x > right ||
        end < area.x ||
        (r.solid && r.x < area.x && end > right)
      );
    });
  }
}

let observing: { canvas: Canvas; paint: HorizontalPanPaint } | undefined;
export function horizontalPanPaintFor(
  canvas: Canvas,
): HorizontalPanPaint | undefined {
  return observing?.canvas === canvas ? observing.paint : undefined;
}

/** 전체 이미지 기록만 장면을 보증한다. damage로 부분 수정하면 폐기한다. */
export function trackHorizontalPanPaint(node: SkiaRenderable): SkiaRenderable {
  let requested = false;
  let recorded: HorizontalPanPaint | undefined;
  return {
    requestHorizontalPanProof() {
      requested = true;
    },
    canPreserveHorizontalPan(area) {
      return recorded?.preserves(area) ?? false;
    },
    renderSkia(canvas, bounds, reportFullyCulled) {
      recorded = undefined;
      if (!requested) return node.renderSkia(canvas, bounds, reportFullyCulled);
      requested = false;
      const paint = new HorizontalPanPaint();
      const previous = observing;
      observing = { canvas, paint };
      try {
        node.renderSkia(canvas, bounds, reportFullyCulled);
        if (paint.valid) recorded = paint;
      } finally {
        observing = previous;
      }
    },
    renderDamageSkia(canvas, area) {
      recorded = undefined;
      return node.renderDamageSkia?.(canvas, area) ?? null;
    },
  };
}
