// @vitest-environment node
/**
 * Canvas 그라데이션 칠은 CSS 처럼 premultiplied 로 보간한다 (CSS Images 4 §3.5 — Skia
 * `kInterpolateColorsInPremul`). 투명 stop (`transparent` = 검정 · 알파 0) 이 섞이면 unpremultiplied 보간은 그
 * 검정 RGB 를 섞어 회색 띠를 만들고 (CSS 는 섞지 않는다), 같은 칠이 Canvas 와 Publish 에서 달라졌다. 그전에는
 * RAC Color 조작기만 켜던 opt-in (`premul`, ADR-258) 이었다 — 2026-11-30 Chart 칸 이름표 판독에서 드러남.
 */
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { CanvasKit } from "canvaskit-wasm";
import { applyFill } from "./fills";
import type { FillStyle } from "./types";

const require = createRequire(import.meta.url);
async function loadCanvasKit(): Promise<CanvasKit> {
  const bin = dirname(require.resolve("canvaskit-wasm/bin/canvaskit.js"));
  const initialize = require(join(bin, "canvaskit.js")) as (options: {
    locateFile: (file: string) => string;
  }) => Promise<CanvasKit>;
  return initialize({ locateFile: (file) => join(bin, file) });
}

/** 16 × 16 surface 를 `fill` 로 칠하고 (x, y) 의 [r, g, b, a] (unpremultiplied 0 ~ 255). */
function pixelAt(ck: CanvasKit, fill: FillStyle, x: number, y: number) {
  const surface = ck.MakeSurface(16, 16)!;
  const canvas = surface.getCanvas();
  canvas.clear(ck.TRANSPARENT);
  const paint = new ck.Paint();
  const shader = applyFill(ck, paint, fill);
  canvas.drawRect(ck.XYWHRect(0, 0, 16, 16), paint);
  surface.flush();
  const pixels = canvas.readPixels(x, y, {
    width: 1,
    height: 1,
    colorType: ck.ColorType.RGBA_8888,
    alphaType: ck.AlphaType.Unpremul,
    colorSpace: ck.ColorSpace.SRGB,
  }) as Uint8Array;
  shader?.delete();
  paint.delete();
  surface.delete();
  return Array.from(pixels.slice(0, 4));
}

const CLEAR = Float32Array.of(0, 0, 0, 0);
const WHITE = Float32Array.of(1, 1, 1, 1);

describe("Canvas 그라데이션 = premultiplied 보간 (CSS 와 같음)", () => {
  let ck: CanvasKit;
  beforeAll(async () => {
    ck = await loadCanvasKit();
  });
  /** 투명 → 흰색 가운데는 흰색 · 알파 ½ (RGB 는 섞이지 않는다). */
  const expectWhiteHalf = ([r, g, b, a]: number[]) => {
    expect(Math.min(r!, g!, b!)).toBeGreaterThan(245);
    expect(a).toBeGreaterThan(110);
    expect(a).toBeLessThan(145);
  };

  it("linear", () => {
    expectWhiteHalf(
      pixelAt(
        ck,
        {
          type: "linear-gradient",
          start: [0, 8],
          end: [16, 8],
          colors: [CLEAR, WHITE],
          positions: [0, 1],
        },
        8,
        8,
      ),
    );
  });

  it("radial", () => {
    expectWhiteHalf(
      pixelAt(
        ck,
        {
          type: "radial-gradient",
          center: [0, 8],
          startRadius: 0,
          endRadius: 16,
          colors: [CLEAR, WHITE],
          positions: [0, 1],
        },
        8,
        8,
      ),
    );
  });

  it("angular", () => {
    // 3 시 방향 0 → 시계 방향 한 바퀴 — 9 시 방향 (반 바퀴) 이 가운데 stop 자리.
    expectWhiteHalf(
      pixelAt(
        ck,
        {
          type: "angular-gradient",
          cx: 8,
          cy: 8,
          colors: [CLEAR, WHITE],
          positions: [0, 1],
        },
        1,
        8,
      ),
    );
  });
});
