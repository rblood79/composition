// @vitest-environment node

/**
 * ADR-194 Phase 1 G1 — `renderPath` 를 **실제 CanvasKit surface** 에 래스터화해
 * 픽셀로 확인한다. converter 단위 테스트(specShapeConverter.path.test.ts)는 노드
 * 데이터까지만 보고, 이 테스트가 그 데이터가 실제로 칠해지는지를 본다 (R2 —
 * 분기 누락 시 조용한 미렌더).
 *
 * 삼각형(fill) · arc 명령 `A`(stroke) · evenodd 도넛 3종을 그리고, 안쪽/바깥쪽
 * 픽셀을 직접 읽는다. `A` 를 쓰는 이유: 파이 마크가 자체 `arcPath` 로 SVG `A`
 * 명령을 내는데(breakdown §3-2 marks/pie), CanvasKit `MakeFromSVGString` 이 그걸
 * 실제로 파싱하는지가 v1 파이 차트의 전제다.
 */
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { CanvasKit, Surface } from "canvaskit-wasm";
import { renderLine, renderPath } from "./nodeRendererShapes";
import type { SkiaNodeData } from "./nodeRendererTypes";

interface CanvasKitInitializer {
  (options: { locateFile: (file: string) => string }): Promise<CanvasKit>;
}

const require = createRequire(import.meta.url);

// (한 파일 한 instance — 빌려 쓰는 paint 풀이 모듈 전역이라 instance 가 둘이면 다른 쪽의 shader 를 받지 못한다.)
let loaded: Promise<CanvasKit> | undefined;
function loadCanvasKit(): Promise<CanvasKit> {
  const binDirectory = dirname(
    require.resolve("canvaskit-wasm/bin/canvaskit.js"),
  );
  const initialize = require(
    join(binDirectory, "canvaskit.js"),
  ) as CanvasKitInitializer;
  loaded ??= initialize({ locateFile: (file) => join(binDirectory, file) });
  return loaded;
}

const W = 64;
const H = 64;

/** RGBA 픽셀 1개를 읽는다 (surface 는 premul RGBA8888). */
function readPixel(
  ck: CanvasKit,
  surface: Surface,
  x: number,
  y: number,
): [number, number, number, number] {
  const pixels = surface.getCanvas().readPixels(0, 0, {
    width: W,
    height: H,
    colorType: ck.ColorType.RGBA_8888,
    alphaType: ck.AlphaType.Unpremul,
    colorSpace: ck.ColorSpace.SRGB,
  }) as Uint8Array | null;
  expect(pixels).not.toBeNull();
  const i = (y * W + x) * 4;
  return [pixels![i], pixels![i + 1], pixels![i + 2], pixels![i + 3]];
}

function pathNode(path: NonNullable<SkiaNodeData["path"]>): SkiaNodeData {
  return {
    type: "path",
    x: 0,
    y: 0,
    width: W,
    height: H,
    visible: true,
    path,
  };
}

/** reaviz `Glow` 기본 (`chartGlow({})`) — σ 5 · 자리 0 · 불투명도 1. */
const GLOW_5 = { sigma: 5, dx: 0, dy: 0, opacity: 1 };

describe("renderPath 실제 CanvasKit 렌더 (ADR-194 G1)", () => {
  let ck: CanvasKit;
  let surface: Surface;

  beforeAll(async () => {
    ck = await loadCanvasKit();
  });

  function draw(node: SkiaNodeData): void {
    surface = ck.MakeSurface(W, H)!;
    expect(surface).toBeTruthy();
    surface.getCanvas().clear(ck.TRANSPARENT);
    renderPath(ck, surface.getCanvas(), node);
    surface.flush();
  }

  it("삼각형 fill — 내부는 칠해지고 바깥 모서리는 비어 있다", () => {
    draw(
      pathNode({
        d: "M 8 8 L 56 8 L 32 56 Z",
        offsetX: 0,
        offsetY: 0,
        fillColor: Float32Array.of(1, 0, 0, 1),
        strokeWidth: 0,
      }),
    );
    // 삼각형 무게중심 근처 = 내부
    expect(readPixel(ck, surface, 32, 20)).toEqual([255, 0, 0, 255]);
    // 좌하단 모서리 = 빗변 바깥
    expect(readPixel(ck, surface, 2, 60)[3]).toBe(0);
    surface.delete();
  });

  // Chart 면 (2026-11-29) — 같은 색에 stop 마다 다른 alpha: 바닥 0.3 → 80 % 지점 1, 그 위는 1.
  it("fillGradient — 바닥은 옅고 위는 불투명하다 (stop alpha 보간 · 마지막 stop 뒤는 그 값)", () => {
    draw(
      pathNode({
        d: "M 8 8 L 56 8 L 56 58 L 8 58 Z",
        offsetX: 0,
        offsetY: 0,
        fillGradient: {
          start: [8, 58],
          end: [8, 8],
          colors: Float32Array.of(1, 0, 0, 0.3, 1, 0, 0, 1),
          positions: [0, 0.8],
        },
        strokeWidth: 0,
      }),
    );
    const alphaAt = (y: number) => readPixel(ck, surface, 32, y)[3];
    // 바닥 (offset 0) ≈ 0.3 × 255 = 77, 가운데 (offset 0.5) ≈ 0.3 + 0.7 × 0.5/0.8 = 0.7375 → 188
    expect(Math.abs(alphaAt(57) - 77)).toBeLessThanOrEqual(6);
    expect(Math.abs(alphaAt(33) - 188)).toBeLessThanOrEqual(6);
    // offset 0.8 (y = 18) 위는 전부 불투명
    expect(alphaAt(16)).toBe(255);
    expect(alphaAt(9)).toBe(255);
    expect(readPixel(ck, surface, 32, 33).slice(0, 3)).toEqual([255, 0, 0]);
    // 상자 밖은 비어 있다
    expect(readPixel(ck, surface, 2, 33)[3]).toBe(0);
    surface.delete();
  });

  // Chart 빗금 (2026-11-30) — 1px 선이 4px 마다 (45°): 상자 안의 칠은 약 1/4, 상자 밖은 0.
  it("fillPattern stripes — 모양 안 칠이 빗금 (덮인 비율 ≈ 1/4) 이고 다음 그리기는 다시 채운다", () => {
    const square = "M 8 8 L 56 8 L 56 56 L 8 56 Z";
    draw(
      pathNode({
        d: square,
        offsetX: 0,
        offsetY: 0,
        fillColor: Float32Array.of(1, 0, 0, 1),
        fillPattern: "stripes",
        strokeWidth: 0,
      }),
    );
    let covered = 0;
    let count = 0;
    let empty = 0;
    for (let y = 12; y < 52; y++)
      for (let x = 12; x < 52; x++) {
        const a = readPixel(ck, surface, x, y)[3] / 255;
        covered += a;
        count++;
        if (a === 0) empty++;
      }
    expect(covered / count).toBeGreaterThan(0.18);
    expect(covered / count).toBeLessThan(0.34);
    expect(empty).toBeGreaterThan(count / 4);
    expect(readPixel(ck, surface, 2, 32)[3]).toBe(0);
    surface.delete();
    // 빗금 뒤의 보통 칠은 꽉 찬다 (pooled paint 의 stroke 모양이 남지 않는다).
    draw(
      pathNode({
        d: square,
        offsetX: 0,
        offsetY: 0,
        fillColor: Float32Array.of(1, 0, 0, 1),
        strokeWidth: 0,
      }),
    );
    expect(readPixel(ck, surface, 30, 31)).toEqual([255, 0, 0, 255]);
    surface.delete();
  });

  // Chart 번짐 (2026-11-30) — CSS `drop-shadow(0 0 5px)` 와 같은 흐린 사본이 선 둘레에 남는다.
  it("glow — 선 둘레 몇 px 에 같은 색 번짐이 있고, 없으면 비어 있다", () => {
    const line = (glow?: typeof GLOW_5) =>
      pathNode({
        d: "M 8 32 L 56 32",
        offsetX: 0,
        offsetY: 0,
        strokeColor: Float32Array.of(1, 0, 0, 1),
        strokeWidth: 2,
        ...(glow ? { glow } : {}),
      });
    draw(line(GLOW_5));
    const near = readPixel(ck, surface, 32, 36);
    expect(near[3]).toBeGreaterThan(0);
    expect(near.slice(0, 3)).toEqual([255, 0, 0]);
    surface.delete();
    draw(line());
    expect(readPixel(ck, surface, 32, 36)[3]).toBe(0);
    surface.delete();
  });

  // 5단계 D5c — 선 gradient: 같은 색에 stop 마다 alpha (아래 0.3 → 80 % 1). 세로선의 아래 끝이 위 끝보다 옅다.
  it("선 gradient — 세로선 아래가 옅고 위가 진하다, 없으면 같은 진하기", () => {
    const line = (gradient: boolean) =>
      pathNode({
        d: "M 32 56 L 32 8",
        offsetX: 0,
        offsetY: 0,
        strokeColor: Float32Array.of(0, 0, 1, 1),
        strokeWidth: 4,
        ...(gradient
          ? {
              strokeGradient: {
                start: [32, 56] as [number, number],
                end: [32, 8] as [number, number],
                colors: Float32Array.of(0, 0, 1, 0.3, 0, 0, 1, 1),
                positions: [0, 0.8],
              },
            }
          : {}),
      });
    draw(line(true));
    const bottom = readPixel(ck, surface, 32, 54)[3];
    const top = readPixel(ck, surface, 32, 12)[3];
    expect(bottom).toBeLessThan(110);
    expect(top).toBe(255);
    surface.delete();
    draw(line(false));
    expect(readPixel(ck, surface, 32, 54)[3]).toBe(255);
    surface.delete();
  });

  // ADR-352 Phase 1-C — 끝 흐림 (`path.fade`): 칠 · 선의 alpha 에 stop 을 곱한다 — 색은 그대로, 세로 gradient 와 따로.
  //   기대값은 손계산: stop 0 / 0.25 / 0.75 / 1 에 0 → 1 → 1 → 0, 두 점 (8, ·) ~ (56, ·) — x 14 는 비율 0.125 = 배율 0.5.
  const FADE = {
    start: [8, 0] as [number, number],
    end: [56, 0] as [number, number],
    alphas: [0, 1, 1, 0],
    positions: [0, 0.25, 0.75, 1],
  };
  it("끝 흐림 — 가로선의 양끝이 풀리고 가운데는 그대로다, 없으면 끝까지 진하다", () => {
    const line = (fade: boolean) =>
      pathNode({
        d: "M 8 32 L 56 32",
        offsetX: 0,
        offsetY: 0,
        strokeColor: Float32Array.of(0, 0, 1, 1),
        strokeWidth: 4,
        ...(fade ? { fade: FADE } : {}),
      });
    draw(line(true));
    const half = readPixel(ck, surface, 14, 32);
    expect(Math.abs(half[3] - 128)).toBeLessThan(16);
    expect(readPixel(ck, surface, 9, 32)[3]).toBeLessThan(40);
    expect(readPixel(ck, surface, 32, 32)).toEqual([0, 0, 255, 255]);
    expect(Math.abs(readPixel(ck, surface, 50, 32)[3] - 128)).toBeLessThan(16);
    expect(readPixel(ck, surface, 55, 32)[3]).toBeLessThan(40);
    // 색은 바뀌지 않는다 (alpha 만).
    expect(half.slice(0, 3)).toEqual([0, 0, 255]);
    surface.delete();
    draw(line(false));
    expect(readPixel(ck, surface, 9, 32)[3]).toBe(255);
    expect(readPixel(ck, surface, 14, 32)[3]).toBe(255);
    surface.delete();
  });

  it("끝 흐림 × 채움 — 단색에도, 세로 gradient 채움에도 따로 곱해진다", () => {
    const box = (gradient: boolean) =>
      pathNode({
        d: "M 8 8 L 56 8 L 56 56 L 8 56 Z",
        offsetX: 0,
        offsetY: 0,
        fillColor: Float32Array.of(1, 0, 0, 1),
        strokeWidth: 0,
        fade: FADE,
        ...(gradient
          ? {
              // 아래 0.5 → 위 1 (세로).
              fillGradient: {
                start: [0, 56] as [number, number],
                end: [0, 8] as [number, number],
                colors: Float32Array.of(1, 0, 0, 0.5, 1, 0, 0, 1),
                positions: [0, 1],
              },
            }
          : {}),
      });
    draw(box(false));
    expect(readPixel(ck, surface, 32, 32)).toEqual([255, 0, 0, 255]);
    expect(Math.abs(readPixel(ck, surface, 14, 32)[3] - 128)).toBeLessThan(16);
    expect(readPixel(ck, surface, 9, 32)[3]).toBeLessThan(40);
    surface.delete();
    draw(box(true));
    // 가운데 열: 세로 gradient 만 (위 ≈ 1, 아래 ≈ 0.5).
    expect(readPixel(ck, surface, 32, 10)[3]).toBeGreaterThan(235);
    expect(Math.abs(readPixel(ck, surface, 32, 54)[3] - 133)).toBeLessThan(16);
    // 흐림 구간의 절반 자리: 위 ≈ 0.5, 아래 ≈ 0.25 — 둘이 곱해진다.
    expect(Math.abs(readPixel(ck, surface, 14, 10)[3] - 125)).toBeLessThan(18);
    expect(Math.abs(readPixel(ck, surface, 14, 54)[3] - 66)).toBeLessThan(16);
    surface.delete();
  });

  // 5단계 D5b — 번짐 자리 (`glowX` · `glowY`) · 불투명도 (`glowOpacity`) · σ 0 = 번짐 없음.
  it("glow 자리 · 불투명도 — 아래로 6px 옮기면 아래가 위보다 진하고, 50 % 면 alpha 가 반쯤, σ 0 이면 없다", () => {
    const line = (glow: typeof GLOW_5) =>
      pathNode({
        d: "M 8 32 L 56 32",
        offsetX: 0,
        offsetY: 0,
        strokeColor: Float32Array.of(1, 0, 0, 1),
        strokeWidth: 2,
        glow,
      });
    draw(line({ ...GLOW_5, dy: 6 }));
    const below = readPixel(ck, surface, 32, 38)[3];
    const above = readPixel(ck, surface, 32, 26)[3];
    expect(below).toBeGreaterThan(above + 20);
    surface.delete();
    draw(line(GLOW_5));
    const full = readPixel(ck, surface, 32, 36)[3];
    surface.delete();
    draw(line({ ...GLOW_5, opacity: 0.5 }));
    const half = readPixel(ck, surface, 32, 36)[3];
    surface.delete();
    expect(half).toBeGreaterThan(full * 0.35);
    expect(half).toBeLessThan(full * 0.65);
    draw(line({ ...GLOW_5, sigma: 0, dy: 6 }));
    expect(readPixel(ck, surface, 32, 38)[3]).toBe(0);
    surface.delete();
  });

  // 번짐 폭 = DOM (`feDropShadow` σ 5 · reaviz `drop-shadow(0 0 5px)` 의 Chromium) — 같은 파선 (폭 3 · 5 4) 의
  //   세로 단면을 Chromium · WebKit 이 그린 값 (2026-11-30 실측, 판독: σ 2.5 로 그리던 Canvas 가 7px 에서 끝났다).
  it("glow — 파선 둘레 단면이 DOM 과 같다 (Chromium 실측 단면 ±3)", () => {
    draw(
      pathNode({
        d: "M 8 32 L 120 32",
        offsetX: 0,
        offsetY: 0,
        strokeColor: Float32Array.of(1, 0, 0, 1),
        strokeWidth: 3,
        strokeDasharray: [5, 4],
        glow: GLOW_5,
      }),
    );
    const DOM = [255, 142, 27, 24, 20, 16, 12, 9, 6, 4, 2, 1];
    DOM.forEach((alpha, k) =>
      expect(
        Math.abs(readPixel(ck, surface, 10, 32 + k)[3] - alpha),
        `y + ${k}`,
      ).toBeLessThanOrEqual(3),
    );
    surface.delete();
  });

  // 빗금 + 번짐 — SVG 는 filter 를 먼저, mask 를 나중에: 번짐도 빗금으로 모양 밖에 남는다. DOM (Chromium 256 / 54 ·
  //   WebKit 263 / 50 — 2026-11-30 실측) 과 덮임 합이 같다 (판독: 모양으로 자르면 밖 0, 띠로 자른 채 두 번 그리면 안 320).
  it("fillPattern stripes + glow — 모양 안 · 밖 덮임 합이 DOM 과 같다", () => {
    draw(
      pathNode({
        d: "M 16,16 h 32 v 32 h -32 Z",
        offsetX: 0,
        offsetY: 0,
        fillColor: Float32Array.of(1, 0, 0, 1),
        fillPattern: "stripes",
        glow: GLOW_5,
        strokeWidth: 0,
      }),
    );
    let inside = 0;
    let outside = 0;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const a = readPixel(ck, surface, x, y)[3] / 255;
        if (x >= 16 && x < 48 && y >= 16 && y < 48) inside += a;
        else outside += a;
      }
    expect(Math.abs(inside - 256)).toBeLessThanOrEqual(10);
    expect(Math.abs(outside - 54)).toBeLessThanOrEqual(6);
    surface.delete();
  });

  // 짧은 gradient 막대 — 번짐은 그린 그림 (아래 0.3 · 위 1) 을 흐린 것이라 아래로도 위의 진한 칠이 번진다 (DOM
  //   `feDropShadow`). 2026-11-30 Chromium 실측 단면 (WebKit ±5) — 판독: 모양만 흐리면 아래가 33 · 28 … 로 절반이었다.
  it("glow — 짧은 gradient 막대 아래 번짐 단면이 DOM 과 같다", () => {
    draw(
      pathNode({
        d: "M 16,28 h 32 v 8 h -32 Z",
        offsetX: 0,
        offsetY: 0,
        fillGradient: {
          start: [16, 36],
          end: [16, 28],
          colors: Float32Array.of(1, 0, 0, 0.3, 1, 0, 0, 1),
          positions: [0, 0.8],
        },
        glow: GLOW_5,
        strokeWidth: 0,
      }),
    );
    const DOM = [69, 56, 44, 32, 23, 15, 10, 6, 3, 1];
    DOM.forEach((alpha, k) =>
      expect(
        Math.abs(readPixel(ck, surface, 32, 36 + k)[3] - alpha),
        `y 36 + ${k}`,
      ).toBeLessThanOrEqual(3),
    );
    surface.delete();
  });

  // radar 채우기 (2026-11-30) — 둥근 gradient: 중심 0.2 → 반지름 80 % 0.7, 그 밖은 0.7 (DOM `radialGradient`).
  it("fillGradient radial — 중심은 옅고 바깥쪽은 진하다", () => {
    draw(
      pathNode({
        d: "M 2 2 L 62 2 L 62 62 L 2 62 Z",
        offsetX: 0,
        offsetY: 0,
        fillGradient: {
          radial: true,
          start: [32, 32],
          end: [62, 32],
          colors: Float32Array.of(1, 0, 0, 0.2, 1, 0, 0, 0.7),
          positions: [0, 0.8],
        },
        strokeWidth: 0,
      }),
    );
    const alphaAt = (x: number, y: number) => readPixel(ck, surface, x, y)[3];
    expect(Math.abs(alphaAt(32, 32) - 51)).toBeLessThanOrEqual(6);
    expect(Math.abs(alphaAt(32 + 24, 32) - 179)).toBeLessThanOrEqual(6);
    // 같은 반지름이면 방향과 무관하다 (선형이 아니다).
    expect(
      Math.abs(alphaAt(32, 32 + 12) - alphaAt(32 + 12, 32)),
    ).toBeLessThanOrEqual(2);
    surface.delete();
  });

  it("fillGradient 는 다음 그리기에 남지 않는다 (pooled paint 의 shader 를 지운다)", () => {
    draw(
      pathNode({
        d: "M 8 8 L 56 8 L 56 58 L 8 58 Z",
        offsetX: 0,
        offsetY: 0,
        fillGradient: {
          start: [8, 58],
          end: [8, 8],
          colors: Float32Array.of(1, 0, 0, 0.3, 1, 0, 0, 1),
          positions: [0, 0.8],
        },
        strokeWidth: 0,
      }),
    );
    surface.delete();
    draw(
      pathNode({
        d: "M 8 8 L 56 8 L 56 58 L 8 58 Z",
        offsetX: 0,
        offsetY: 0,
        fillColor: Float32Array.of(0, 0, 1, 1),
        strokeWidth: 0,
      }),
    );
    expect(readPixel(ck, surface, 32, 57)).toEqual([0, 0, 255, 255]);
    surface.delete();
  });

  it("arc 명령 `A` 를 파싱해 stroke 한다 (파이 마크 전제)", () => {
    // (32,32) 중심 반지름 20 의 위쪽 반원 호 — 좌(12,32) → 우(52,32)
    draw(
      pathNode({
        d: "M 12 32 A 20 20 0 0 1 52 32",
        offsetX: 0,
        offsetY: 0,
        strokeColor: Float32Array.of(0, 0, 1, 1),
        strokeWidth: 4,
      }),
    );
    // 호의 꼭대기 (32,12) 위에 선이 지난다
    expect(readPixel(ck, surface, 32, 12)[2]).toBeGreaterThan(200);
    // 호 안쪽(중심)은 stroke-only 라 비어 있다
    expect(readPixel(ck, surface, 32, 32)[3]).toBe(0);
    surface.delete();
  });

  it("3차 베지어 `C` 를 파싱해 stroke 한다 (monotone 보간 전제)", () => {
    // (4,32) → (60,32) 로 가되 제어점을 위로 당긴 곡선. 중앙은 직선보다 위를 지난다.
    draw(
      pathNode({
        d: "M 4 32 C 22.67 8 41.33 8 60 32",
        offsetX: 0,
        offsetY: 0,
        strokeColor: Float32Array.of(0, 0, 1, 1),
        strokeWidth: 4,
      }),
    );
    // 곡선은 중앙에서 y≈16 근처를 지난다 (제어점 y=8 과 끝점 y=32 사이).
    expect(readPixel(ck, surface, 32, 16)[2]).toBeGreaterThan(200);
    // 직선이었다면 지났을 (32,32) 는 비어 있어야 곡선으로 그려진 것이다.
    expect(readPixel(ck, surface, 32, 32)[3]).toBe(0);
    surface.delete();
  });

  it("evenodd — 도넛 안쪽 구멍이 뚫린다 (nonzero 면 채워진다)", () => {
    // 바깥 사각형 + 안쪽 사각형, 같은 방향(둘 다 시계) 이라 nonzero 로는 안 뚫린다.
    const donut = "M 4 4 H 60 V 60 H 4 Z M 20 20 H 44 V 44 H 20 Z";

    draw(
      pathNode({
        d: donut,
        offsetX: 0,
        offsetY: 0,
        fillColor: Float32Array.of(0, 1, 0, 1),
        strokeWidth: 0,
        fillRule: "evenodd",
      }),
    );
    expect(readPixel(ck, surface, 10, 10)).toEqual([0, 255, 0, 255]); // 링
    expect(readPixel(ck, surface, 32, 32)[3]).toBe(0); // 구멍
    surface.delete();

    draw(
      pathNode({
        d: donut,
        offsetX: 0,
        offsetY: 0,
        fillColor: Float32Array.of(0, 1, 0, 1),
        strokeWidth: 0,
      }),
    );
    expect(readPixel(ck, surface, 32, 32)).toEqual([0, 255, 0, 255]); // 채워짐
    surface.delete();
  });

  it("호로 만든 고리는 가운데가 뚫린다 (도넛 전제)", () => {
    // arcSlicePath(32,32, r=28, inner=14, 0, 360) 와 같은 구조 — 바깥 원(sweep 1)
    //   + 안쪽 원(sweep 0). evenodd 로 안쪽을 뚫는다.
    const donut =
      "M 32 4 A 28 28 0 1 1 32 60 A 28 28 0 1 1 32 4 Z " +
      "M 32 18 A 14 14 0 1 0 32 46 A 14 14 0 1 0 32 18 Z";
    draw(
      pathNode({
        d: donut,
        offsetX: 0,
        offsetY: 0,
        fillColor: Float32Array.of(0, 0, 1, 1),
        fillRule: "evenodd",
        strokeWidth: 0,
      }),
    );
    // 고리 위(32,10)는 칠해지고 가운데(32,32)는 비어 있다.
    expect(readPixel(ck, surface, 32, 10)[2]).toBeGreaterThan(200);
    expect(readPixel(ck, surface, 32, 32)[3]).toBe(0);
    surface.delete();
  });

  it("ADR-207 — 다각형 격자는 stroke 만, 호 트랙은 고리로 그려진다", () => {
    // polygonPath(32,32, r=24, count=6, start=0) 와 같은 구조 — 채우지 않고 선만.
    const hexagon =
      "M 32 8 L 52.78 20 L 52.78 44 L 32 56 L 11.22 44 L 11.22 20 Z";
    draw(
      pathNode({
        d: hexagon,
        offsetX: 0,
        offsetY: 0,
        strokeColor: Float32Array.of(1, 0, 0, 1),
        strokeWidth: 2,
      }),
    );
    // 꼭짓점(32,8) 근처 선 위는 칠해지고, 가운데는 비어 있다 (fill 없음).
    expect(readPixel(ck, surface, 32, 8)[0]).toBeGreaterThan(200);
    expect(readPixel(ck, surface, 32, 32)[3]).toBe(0);
    surface.delete();

    // radial 트랙 — arcSlicePath(32,32, 28, 18, 0, 360). 링만 칠해진다.
    const track =
      "M 32 4 A 28 28 0 1 1 32 60 A 28 28 0 1 1 32 4 Z " +
      "M 32 14 A 18 18 0 1 0 32 50 A 18 18 0 1 0 32 14 Z";
    draw(
      pathNode({
        d: track,
        offsetX: 0,
        offsetY: 0,
        fillColor: Float32Array.of(0, 1, 0, 1),
        fillRule: "evenodd",
        strokeWidth: 0,
      }),
    );
    expect(readPixel(ck, surface, 32, 9)[1]).toBeGreaterThan(200); // 링 두께 안
    expect(readPixel(ck, surface, 32, 32)[3]).toBe(0); // 안쪽 구멍
    surface.delete();
  });

  it("offset 이 그리는 위치를 옮긴다 (노드는 원점 유지)", () => {
    draw(
      pathNode({
        d: "M 0 0 H 12 V 12 H 0 Z",
        offsetX: 40,
        offsetY: 40,
        fillColor: Float32Array.of(0, 0, 0, 1),
        strokeWidth: 0,
      }),
    );
    expect(readPixel(ck, surface, 45, 45)[3]).toBe(255);
    expect(readPixel(ck, surface, 5, 5)[3]).toBe(0);
    surface.delete();
  });

  it("fill·stroke 둘 다 없으면 아무것도 그리지 않는다 (조기 반환)", () => {
    draw(
      pathNode({
        d: "M 8 8 H 56 V 56 H 8 Z",
        offsetX: 0,
        offsetY: 0,
        strokeWidth: 0,
      }),
    );
    expect(readPixel(ck, surface, 32, 32)[3]).toBe(0);
    surface.delete();
  });
});

// ADR-352 Phase 1-C — 격자 끝 흐림 (`line.fade`): 선의 alpha 에 stop 을 곱한다 (`path.fade` 와 같은 식 — 색은 그대로).
//   기대값은 손계산: 두 점 (8, ·) ~ (56, ·), stop 0 / 0.25 / 0.75 / 1 에 0 → 1 → 1 → 0 — x 14 는 비율 0.125 = 배율 0.5.
describe("renderLine 실제 CanvasKit 렌더 — 끝 흐림 (ADR-352)", () => {
  let ck: CanvasKit;
  let surface: Surface;
  beforeAll(async () => {
    ck = await loadCanvasKit();
  });
  const node = (fade: boolean): SkiaNodeData => ({
    type: "line",
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    visible: true,
    line: {
      x1: 8,
      y1: 32,
      x2: 56,
      y2: 32,
      strokeColor: Float32Array.of(0, 0, 1, 1),
      strokeWidth: 4,
      strokeCap: "butt",
      ...(fade
        ? {
            fade: {
              start: [8, 0] as [number, number],
              end: [56, 0] as [number, number],
              alphas: [0, 1, 1, 0],
              positions: [0, 0.25, 0.75, 1],
            },
          }
        : {}),
    },
  });
  function draw(data: SkiaNodeData): void {
    surface = ck.MakeSurface(W, H)!;
    expect(surface).toBeTruthy();
    surface.getCanvas().clear(ck.TRANSPARENT);
    renderLine(ck, surface.getCanvas(), data);
    surface.flush();
  }

  it("가로선의 양끝이 풀리고 가운데는 그대로다 — 없으면 끝까지 진하다", () => {
    draw(node(true));
    const half = readPixel(ck, surface, 14, 32);
    expect(Math.abs(half[3] - 128)).toBeLessThan(16);
    expect(half.slice(0, 3)).toEqual([0, 0, 255]);
    expect(readPixel(ck, surface, 9, 32)[3]).toBeLessThan(40);
    expect(readPixel(ck, surface, 32, 32)).toEqual([0, 0, 255, 255]);
    expect(Math.abs(readPixel(ck, surface, 50, 32)[3] - 128)).toBeLessThan(16);
    expect(readPixel(ck, surface, 55, 32)[3]).toBeLessThan(40);
    surface.delete();
    draw(node(false));
    expect(readPixel(ck, surface, 9, 32)[3]).toBe(255);
    expect(readPixel(ck, surface, 14, 32)[3]).toBe(255);
    surface.delete();
  });

  it("흐린 선을 그린 뒤의 선은 흐려지지 않는다 — 빌려 쓴 paint 에 shader 가 남지 않는다", () => {
    surface = ck.MakeSurface(W, H)!;
    const canvas = surface.getCanvas();
    canvas.clear(ck.TRANSPARENT);
    renderLine(ck, canvas, node(true));
    canvas.clear(ck.TRANSPARENT);
    renderLine(ck, canvas, node(false));
    surface.flush();
    expect(readPixel(ck, surface, 9, 32)).toEqual([0, 0, 255, 255]);
    surface.delete();
  });
});
