/**
 * FillItem → FillStyle (Skia) 변환 레이어
 *
 * UI 모델(FillItem)을 Skia 렌더링 모델(FillStyle)로 변환
 * Phase 1: ColorFillItem → ColorFill만 지원
 *
 * @see apps/builder/src/builder/workspace/canvas/skia/types.ts
 * @see apps/builder/src/builder/workspace/canvas/skia/fills.ts (applyFill)
 */

import type {
  FillItem,
  ColorFillItem,
  LinearGradientFillItem,
  RadialGradientFillItem,
  AngularGradientFillItem,
  ImageFillItem,
  MeshGradientFillItem,
} from "../../../../types/builder/fill.types";
import { FillType } from "../../../../types/builder/fill.types";
import type {
  ColorFill,
  LinearGradientFill,
  RadialGradientFill,
  AngularGradientFill,
  ImageFill,
  MeshGradientFill,
  FillStyle,
} from "../../../workspace/canvas/skia/types";
import {
  getSkImage,
  getVectorViewportImage,
  imageNaturalSizeOf,
  loadSkImage,
  picturesUnread,
  vectorViewportMatrix,
  type VectorNaturalDimensions,
  type VectorViewportImage,
} from "../../../workspace/canvas/skia/imageCache";
import {
  isCanvasKitInitialized,
  getCanvasKit,
} from "../../../workspace/canvas/skia/initCanvasKit";
import { hex8ToFloat32 } from "./colorUtils";

/**
 * ColorFillItem → Skia ColorFill 변환
 */
function colorFillItemToSkia(item: ColorFillItem): ColorFill {
  const float32 = hex8ToFloat32(item.color);
  return {
    type: "color",
    rgba: [
      float32[0],
      float32[1],
      float32[2],
      float32[3] * item.opacity, // Fill opacity 적용
    ],
  };
}

/**
 * LinearGradientFillItem → Skia LinearGradientFill 변환
 */
function linearGradientFillItemToSkia(
  item: LinearGradientFillItem,
  width: number,
  height: number,
): LinearGradientFill {
  const colors = item.stops.map((s) => {
    const c = hex8ToFloat32(s.color);
    return Float32Array.of(c[0], c[1], c[2], c[3] * item.opacity);
  });
  const positions = item.stops.map((s) => s.position);

  // CSS linear-gradient 각도는 12시 기준 시계방향 (0deg=bottom→top, 180deg=top→bottom)
  // CanvasKit은 3시 기준 (cos/sin) → CSS 기준 맞추기 위해 -90° 오프셋
  const rad = ((item.rotation - 90) * Math.PI) / 180;
  const cx = width / 2;
  const cy = height / 2;
  // CSS gradient line: 길이 = |W·sinθ| + |H·cosθ| (θ = CSS 각도) — 모서리가 0%/100% 에 닿는다.
  const css = (item.rotation * Math.PI) / 180;
  const len =
    (Math.abs(width * Math.sin(css)) + Math.abs(height * Math.cos(css))) / 2;
  const start: [number, number] = [
    cx - Math.cos(rad) * len,
    cy - Math.sin(rad) * len,
  ];
  const end: [number, number] = [
    cx + Math.cos(rad) * len,
    cy + Math.sin(rad) * len,
  ];

  return {
    type: "linear-gradient",
    start,
    end,
    colors,
    positions,
  };
}

/**
 * RadialGradientFillItem → Skia RadialGradientFill 변환
 */
function radialGradientFillItemToSkia(
  item: RadialGradientFillItem,
  width: number,
  height: number,
): RadialGradientFill {
  const colors = item.stops.map((s) => {
    const c = hex8ToFloat32(s.color);
    return Float32Array.of(c[0], c[1], c[2], c[3] * item.opacity);
  });
  const positions = item.stops.map((s) => s.position);

  const centerX = item.center.x * width;
  const centerY = item.center.y * height;

  // fill 모델 radius(비율 0~1)를 타원으로 표현: 반지름 rx 원을 y-scale(ry/rx)
  // localMatrix 로 눌러 (rx, ry) 타원 생성. 과거 max(rx, ry) 원형 근사는 CSS
  // `radial-gradient(rw% rh% at ...)` 와 falloff 크기가 어긋났다 (2026-07-15 정정).
  // radius 무효(≤0) 시 legacy max 원형 유지.
  const rx = item.radius.width * width;
  const ry = item.radius.height * height;
  const hasEllipse = rx > 0 && ry > 0;
  const endRadius = hasEllipse ? rx : Math.max(rx, ry, 1);
  const scaleY = hasEllipse ? ry / rx : 1;
  const matrix =
    hasEllipse && scaleY !== 1
      ? // y-scale around (centerX, centerY) — row-major 3x3
        Float32Array.of(1, 0, 0, 0, scaleY, centerY * (1 - scaleY), 0, 0, 1)
      : undefined;

  return {
    type: "radial-gradient",
    center: [centerX, centerY],
    startRadius: 0,
    endRadius,
    colors,
    positions,
    ...(matrix ? { matrix } : {}),
  };
}

/**
 * AngularGradientFillItem → Skia AngularGradientFill 변환
 */
function angularGradientFillItemToSkia(
  item: AngularGradientFillItem,
  width: number,
  height: number,
): AngularGradientFill {
  const colors = item.stops.map((s) => {
    const c = hex8ToFloat32(s.color);
    return Float32Array.of(c[0], c[1], c[2], c[3] * item.opacity);
  });
  const positions = item.stops.map((s) => s.position);

  // CSS conic-gradient: `from Ndeg` = 12시(top) 기준 시계 방향 N°에서 시작
  // CanvasKit MakeSweepGradient: 0deg = 3시(right)에서 시계 방향
  // startAngle/endAngle이 WASM 빌드에서 무시되므로 localMatrix 회전으로 보정:
  // θ = rotation - 90 (rotation=0 → -90° = 3시→12시 이동). 과거 -90° 고정 행렬은
  // item.rotation 을 무시해 CSS `from Ndeg` 와 시작 각도가 어긋났다 (2026-07-15 정정).
  const centerX = item.center.x * width;
  const centerY = item.center.y * height;
  const theta = ((item.rotation - 90) * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  return {
    type: "angular-gradient",
    cx: centerX,
    cy: centerY,
    colors,
    positions,
    // θ rotation matrix around (centerX, centerY) — row-major 3x3
    rotationMatrix: Float32Array.of(
      cos,
      -sin,
      centerX - centerX * cos + centerY * sin,
      sin,
      cos,
      centerY - centerX * sin - centerY * cos,
      0,
      0,
      1,
    ),
  };
}

// ============================================
// CSS background-* 파싱 헬퍼
// ============================================

/**
 * CSS background-repeat 값을 CanvasKit TileMode로 변환
 *
 * repeat       → Repeat / Repeat
 * no-repeat    → Decal / Decal
 * repeat-x     → Repeat / Decal
 * repeat-y     → Decal / Repeat
 * space/round  → Repeat (근사치)
 */
function parseBgRepeat(
  repeat: string | undefined,
  ck: ReturnType<typeof getCanvasKit>,
): { x: unknown; y: unknown } {
  switch ((repeat ?? "repeat").trim()) {
    case "no-repeat":
      return { x: ck.TileMode.Decal, y: ck.TileMode.Decal };
    case "repeat-x":
      return { x: ck.TileMode.Repeat, y: ck.TileMode.Decal };
    case "repeat-y":
      return { x: ck.TileMode.Decal, y: ck.TileMode.Repeat };
    case "repeat":
    case "space":
    case "round":
    default:
      return { x: ck.TileMode.Repeat, y: ck.TileMode.Repeat };
  }
}

/**
 * CSS background-size 값을 [targetWidth, targetHeight]로 변환
 *
 * cover   → 짧은 축 기준 스케일 (잘림 허용)
 * contain → 긴 축 기준 스케일 (전체 표시)
 * auto    → 이미지 원본 크기
 * px/% 값 → 지정 크기
 */
function parseBgSize(
  size: string | undefined,
  containerW: number,
  containerH: number,
  imgW: number,
  imgH: number,
): [number, number] {
  const s = (size ?? "auto").trim();

  if (s === "cover") {
    const scale = Math.max(containerW / imgW, containerH / imgH);
    return [imgW * scale, imgH * scale];
  }
  if (s === "contain") {
    const scale = Math.min(containerW / imgW, containerH / imgH);
    return [imgW * scale, imgH * scale];
  }
  if (s === "auto") {
    return [imgW, imgH];
  }

  // "100%" / "100px" / "100px 50%" 형식 파싱
  const parts = s.split(/\s+/);
  const resolveOne = (
    v: string,
    containerSize: number,
    naturalSize: number,
  ): number => {
    if (v === "auto") return naturalSize;
    if (v.endsWith("%")) return (parseFloat(v) / 100) * containerSize;
    return parseFloat(v) || naturalSize;
  };

  const tw = resolveOne(parts[0], containerW, imgW);
  const th = parts[1]
    ? resolveOne(parts[1], containerH, imgH)
    : imgH * (tw / imgW);
  return [tw, th];
}

/**
 * CSS background-position 값을 [offsetX, offsetY]로 변환
 *
 * 키워드: center / top / right / bottom / left
 * 단위: px / %
 *
 * offsetX/Y는 targetWidth/Height 기준의 이미지 좌상단 좌표
 */
function parseBgPosition(
  pos: string | undefined,
  containerW: number,
  containerH: number,
  targetW: number,
  targetH: number,
): [number, number] {
  const p = (pos ?? "center").trim();

  // 단일 키워드 처리
  if (p === "center")
    return [(containerW - targetW) / 2, (containerH - targetH) / 2];
  if (p === "top") return [(containerW - targetW) / 2, 0];
  if (p === "bottom") return [(containerW - targetW) / 2, containerH - targetH];
  if (p === "left") return [0, (containerH - targetH) / 2];
  if (p === "right") return [containerW - targetW, (containerH - targetH) / 2];

  const parts = p.split(/\s+/);
  const resolveX = (v: string): number => {
    if (v === "center") return (containerW - targetW) / 2;
    if (v === "left") return 0;
    if (v === "right") return containerW - targetW;
    if (v.endsWith("%")) return (parseFloat(v) / 100) * (containerW - targetW);
    return parseFloat(v) || 0;
  };
  const resolveY = (v: string): number => {
    if (v === "center") return (containerH - targetH) / 2;
    if (v === "top") return 0;
    if (v === "bottom") return containerH - targetH;
    if (v.endsWith("%")) return (parseFloat(v) / 100) * (containerH - targetH);
    return parseFloat(v) || 0;
  };

  const ox = resolveX(parts[0]);
  const oy = parts[1] ? resolveY(parts[1]) : (containerH - targetH) / 2;
  return [ox, oy];
}

/**
 * ADR-270 Phase 2: a fill's matrix is laid out in the image's natural size (object-fit · background
 * size read it); the shader samples the bitmap. Map bitmap pixels to natural ones first (`M · S`,
 * S = natural / bitmap) — the identity while the decoded bitmap is the natural size.
 */
function inBitmapSpace(
  matrix: Float32Array,
  natural: { width: number; height: number },
  bitmap: { width(): number; height(): number },
): Float32Array {
  const sx = natural.width / bitmap.width();
  const sy = natural.height / bitmap.height();
  if (sx === 1 && sy === 1) return matrix;
  return Float32Array.of(
    matrix[0]! * sx,
    matrix[1]! * sy,
    matrix[2]!,
    matrix[3]! * sx,
    matrix[4]! * sy,
    matrix[5]!,
    matrix[6]! * sx,
    matrix[7]! * sy,
    matrix[8]!,
  );
}

/**
 * An aspect-keeping SVG in a `width × height` box that is its viewport (a stretched fill · one
 * background tile): the raster to draw, the size it is laid out in, and the matrix from that size
 * to the box.
 *
 * The raster drawn with a viewport of the box's aspect is used once the cache has it — it holds
 * what the box shows around the `viewBox` and all of a `slice`. Until then, and in a box of the
 * SVG's own aspect, the natural raster is laid out the same way (its viewport is the SVG's own
 * size: nothing around the `viewBox`, and a `slice` cropped to it).
 */
function vectorInViewport(
  url: string,
  bitmap: VectorViewportImage["image"],
  natural: VectorNaturalDimensions,
  width: number,
  height: number,
): VectorViewportImage & { matrix: Float32Array } {
  const drawn = getVectorViewportImage(url, width, height) ?? {
    image: bitmap,
    natural,
  };
  return {
    ...drawn,
    matrix: vectorViewportMatrix(drawn.natural, width, height),
  };
}

/** An image fill whose picture is not read (`withPicturesUnread`): its box is all there is of it. */
const UNREAD_IMAGE: ImageFill = {
  type: "image",
  image: null,
  tileModeX: null,
  tileModeY: null,
  sampling: null,
};

/**
 * ImageFillItem → Skia ImageFill 변환
 * Phase 4: imageCache에서 동기 조회 (캐시 미스 시 비동기 로딩 트리거)
 */
function imageFillItemToSkia(
  item: ImageFillItem,
  width: number,
  height: number,
): ImageFill | null {
  if (!item.url || !isCanvasKitInitialized()) return null;
  if (picturesUnread()) return UNREAD_IMAGE;

  const skImage = getSkImage(item.url);

  // 캐시 미스 — 백그라운드 로딩 트리거 후 null 반환 (다음 렌더에서 캐시 히트)
  if (!skImage) {
    loadSkImage(item.url);
    return null;
  }

  const ck = getCanvasKit();

  // mode → 변환 매트릭스 계산 (원본 치수 공간 — 그릴 bitmap 의 크기가 아니다)
  const natural = imageNaturalSizeOf(item.url, skImage);
  const imgWidth = natural.width;
  const imgHeight = natural.height;
  // The raster drawn and the size the matrix is laid out in (an SVG's viewport raster has its own).
  let drawn: { image: typeof skImage; natural: typeof natural } = {
    image: skImage,
    natural,
  };
  let matrix: Float32Array | undefined;

  if (item.mode === "stretch" && natural.aspect) {
    // An SVG that keeps its aspect: the stretched box is its viewport (`meet` · `slice` · alignment).
    const viewport = vectorInViewport(
      item.url,
      skImage,
      { ...natural, aspect: natural.aspect },
      width,
      height,
    );
    drawn = viewport;
    matrix = viewport.matrix;
  } else if (item.mode === "stretch") {
    // 단순 스케일 (종횡비 무시)
    matrix = Float32Array.of(
      width / imgWidth,
      0,
      0,
      0,
      height / imgHeight,
      0,
      0,
      0,
      1,
    );
  } else if (item.mode === "fill") {
    // 커버: 짧은 축 기준 스케일 (잘림 허용)
    const scale = Math.max(width / imgWidth, height / imgHeight);
    const tx = (width - imgWidth * scale) / 2;
    const ty = (height - imgHeight * scale) / 2;
    matrix = Float32Array.of(scale, 0, tx, 0, scale, ty, 0, 0, 1);
  } else {
    // fit: 긴 축 기준 스케일 (전체 표시)
    const scale = Math.min(width / imgWidth, height / imgHeight);
    const tx = (width - imgWidth * scale) / 2;
    const ty = (height - imgHeight * scale) / 2;
    matrix = Float32Array.of(scale, 0, tx, 0, scale, ty, 0, 0, 1);
  }

  // 이미지 밖은 투명 (Decal) — DOM 의 `background-repeat: no-repeat` 대칭 (ADR-235 G1).
  //   Clamp 는 fit 여백에 가장자리 픽셀을 번지게 했다.
  return {
    type: "image",
    image: drawn.image,
    tileModeX: ck.TileMode.Decal,
    tileModeY: ck.TileMode.Decal,
    tileMode: ck.TileMode.Decal,
    sampling: ck.FilterMode.Linear,
    matrix: matrix && inBitmapSpace(matrix, drawn.natural, drawn.image),
  };
}

/**
 * CSS background-image url() + background-size/position/repeat → Skia ImageFill 변환
 *
 * CSS style 속성의 background-image/size/position/repeat를 파싱하여
 * 적절한 matrix와 TileMode를 계산한다.
 *
 * @param url        - 이미지 URL (url() 제거 후 순수 URL)
 * @param width      - 컨테이너 너비 (px)
 * @param height     - 컨테이너 높이 (px)
 * @param bgSize     - CSS background-size 값 (cover/contain/auto/px/%)
 * @param bgPosition - CSS background-position 값 (center/top/50%/10px 등)
 * @param bgRepeat   - CSS background-repeat 값 (repeat/no-repeat/repeat-x/repeat-y)
 */
export function cssBgImageToSkia(
  url: string,
  width: number,
  height: number,
  bgSize?: string,
  bgPosition?: string,
  bgRepeat?: string,
): ImageFill | null {
  if (!url || !isCanvasKitInitialized()) return null;
  if (picturesUnread()) return UNREAD_IMAGE;

  const skImage = getSkImage(url);
  if (!skImage) {
    loadSkImage(url);
    return null;
  }

  const ck = getCanvasKit();
  const natural = imageNaturalSizeOf(url, skImage);
  const imgW = natural.width;
  const imgH = natural.height;

  // 1. background-size → 렌더 크기 계산
  const [targetW, targetH] = parseBgSize(bgSize, width, height, imgW, imgH);

  // 2. background-position → 이미지 좌상단 오프셋
  const [offsetX, offsetY] = parseBgPosition(
    bgPosition,
    width,
    height,
    targetW,
    targetH,
  );

  // 4. background-repeat → TileMode
  const tileMode = parseBgRepeat(bgRepeat, ck);

  // 3. 매트릭스 조합: scale → translate
  //    CanvasKit 3x3 row-major: [scaleX, skewX, transX, skewY, scaleY, transY, 0, 0, 1]
  //    비율을 지키는 SVG 는 그 크기의 상자가 viewport 다 (타일 한 장일 때 — 반복은 타일 크기가 bitmap 이라 제외).
  const single =
    tileMode.x === ck.TileMode.Decal && tileMode.y === ck.TileMode.Decal;
  const drawn =
    natural.aspect && single
      ? vectorInViewport(
          url,
          skImage,
          { ...natural, aspect: natural.aspect },
          targetW,
          targetH,
        )
      : {
          image: skImage,
          natural,
          matrix: Float32Array.of(
            targetW / imgW,
            0,
            0,
            0,
            targetH / imgH,
            0,
            0,
            0,
            1,
          ),
        };
  drawn.matrix[2]! += offsetX;
  drawn.matrix[5]! += offsetY;

  return {
    type: "image",
    image: drawn.image,
    tileModeX: tileMode.x,
    tileModeY: tileMode.y,
    tileMode: tileMode.x, // 하위 호환 fallback
    sampling: ck.FilterMode.Linear,
    matrix: inBitmapSpace(drawn.matrix, drawn.natural, drawn.image),
  };
}

/**
 * MeshGradientFillItem → Skia MeshGradientFill 변환
 * Phase 4: N×M 포인트 → colors 배열
 */
function meshGradientFillItemToSkia(
  item: MeshGradientFillItem,
  width: number,
  height: number,
): MeshGradientFill | null {
  if (!item.points || item.points.length === 0) return null;

  const colors = item.points.map((p) => {
    const c = hex8ToFloat32(p.color);
    return Float32Array.of(c[0], c[1], c[2], c[3] * item.opacity);
  });

  return {
    type: "mesh-gradient",
    rows: item.rows,
    columns: item.columns,
    colors,
    width,
    height,
  };
}

/**
 * FillItem → FillStyle 변환
 * Phase 4: Color + 3종 Gradient + Image + MeshGradient 지원
 */
export function fillItemToFillStyle(
  item: FillItem,
  width = 100,
  height = 100,
): FillStyle | null {
  if (!item.enabled) return null;

  switch (item.type) {
    case FillType.Color:
      return colorFillItemToSkia(item);
    case FillType.LinearGradient:
      return linearGradientFillItemToSkia(item, width, height);
    case FillType.RadialGradient:
      return radialGradientFillItemToSkia(item, width, height);
    case FillType.AngularGradient:
      return angularGradientFillItemToSkia(item, width, height);
    case FillType.Image:
      return imageFillItemToSkia(item, width, height);
    case FillType.MeshGradient:
      return meshGradientFillItemToSkia(item, width, height);
    default:
      return null;
  }
}

/**
 * fills 배열 → Skia 렌더링 데이터 변환
 * Phase 1: 마지막 enabled fill의 fillColor만 반환
 *
 * @returns fillColor Float32Array (0-1 범위) 또는 null
 */
export function fillsToSkiaFillColor(fills: FillItem[]): Float32Array | null {
  if (!fills || fills.length === 0) return null;

  // 마지막 enabled fill 찾기 (시각적으로 가장 위)
  for (let i = fills.length - 1; i >= 0; i--) {
    const fill = fills[i];
    if (!fill.enabled) continue;

    const fillStyle = fillItemToFillStyle(fill);
    if (fillStyle && fillStyle.type === "color") {
      return Float32Array.of(
        fillStyle.rgba[0],
        fillStyle.rgba[1],
        fillStyle.rgba[2],
        fillStyle.rgba[3],
      );
    }
  }

  return null;
}

/**
 * 맨 위 층 **아래** 의 enabled fill 을 아래 → 위 (배열 순서) FillStyle 로 — 다층 fill 렌더
 * (2026-09-15, DOM 의 background-image 층 쌓기와 대칭). 맨 위 층은 종전 단층 채널
 * (`box.fill` / `box.fillColor`) 이 그리므로 여기 없다 — presentation 패치가 그 채널을 in-place
 * 로 바꾸는 계약이 그대로 유지된다. image 는 box 경로가 shader 로 못 그려 (SkImage 로드 채널이
 * 따로) 제외한다 — 그 층은 종전처럼 DOM 만 그린다. 아래 층이 없으면 undefined.
 */
export function fillsToSkiaFillUnderlays(
  fills: readonly FillItem[],
  width: number,
  height: number,
): FillStyle[] | undefined {
  const layers: FillStyle[] = [];
  for (const fill of fills) {
    if (!fill?.enabled || fill.type === FillType.Image) continue;
    const style = fillItemToFillStyle(fill, width, height);
    if (style) layers.push(style);
  }
  return layers.length > 1 ? layers.slice(0, -1) : undefined;
}

/**
 * 맨 위 enabled fill 이 image 일 때의 Skia 층 (ADR-235 G0 발견 — 종전엔 box/spec 두 빌더가
 * image FillStyle 을 버려 Canvas 가 image fill 을 그리지 않았다. DOM 은 `url()` 층으로 그린다).
 *
 * - `fill`: image shader (디코드 전이면 `null` — 로딩 후 재렌더에서 채워진다)
 * - `underlays`: image 아래의 비-image enabled fill 전부 (아래 → 위, DOM 층 쌓기 대칭)
 *
 * 맨 위가 image 가 아니면 `null` — 기존 gradient/mesh/color 경로를 그대로 탄다.
 */
export function fillsToSkiaImageTopLayers(
  fills: readonly FillItem[],
  width: number,
  height: number,
): { fill: FillStyle | null; underlays?: FillStyle[] } | null {
  const top = getTopEnabledFill(fills);
  if (!top || top.type !== FillType.Image) return null;
  const underlays: FillStyle[] = [];
  for (const fill of fills) {
    if (fill === top) break;
    if (!fill?.enabled || fill.type === FillType.Image) continue;
    const style = fillItemToFillStyle(fill, width, height);
    if (style) underlays.push(style);
  }
  return {
    fill: fillItemToFillStyle(top, width, height),
    ...(underlays.length > 0 ? { underlays } : {}),
  };
}

/**
 * fills 배열에서 실제로 최상단에 그려지는 enabled fill을 반환한다.
 * presentation target이 canonical fill id를 보존할 때만 사용하며, 배열 순서를
 * 다시 추론하는 호출부가 각 renderer에 복제되지 않도록 이 경계에 둔다.
 */
export function getTopEnabledFill(fills: readonly FillItem[]): FillItem | null {
  for (let i = fills.length - 1; i >= 0; i -= 1) {
    const fill = fills[i];
    if (fill?.enabled) return fill;
  }
  return null;
}

/**
 * fills 배열 → 비-color fill 의 대표 단색 fallback (top enabled 기준)
 *
 * gradient(linear/radial/angular)는 첫 stop, mesh 는 첫 point 색을 사용한다.
 * image 는 대표색이 없으므로 건너뛴다 (그 아래 fill 로 계속 탐색).
 * alpha 는 hex8 alpha × fill.opacity 합성 — fillsToSkiaFillColor 와 동일 규약.
 *
 * 용도: catalog 경로(buildSpecNodeData)에서 color fill 이 없는 fills 에도
 * bg box 방출(border-radius 해소)을 유도하고, gradient shader 실패/이미지
 * 로딩 중의 graceful fallback 색을 제공한다. 실제 페인트는 box.fill(FillStyle)
 * shader 가 성공하는 한 이 색을 덮는다.
 */
export function fillsToSkiaFallbackColor(
  fills: FillItem[],
): Float32Array | null {
  if (!fills || fills.length === 0) return null;

  for (let i = fills.length - 1; i >= 0; i--) {
    const fill = fills[i];
    if (!fill.enabled) continue;

    let colorHex8: string | undefined;
    if (
      fill.type === FillType.LinearGradient ||
      fill.type === FillType.RadialGradient ||
      fill.type === FillType.AngularGradient
    ) {
      colorHex8 = fill.stops[0]?.color;
    } else if (fill.type === FillType.MeshGradient) {
      colorHex8 = fill.points[0]?.color;
    } else {
      // color 는 fillsToSkiaFillColor 담당, image 는 대표색 없음
      continue;
    }
    if (!colorHex8) continue;

    const c = hex8ToFloat32(colorHex8);
    return Float32Array.of(c[0], c[1], c[2], c[3] * fill.opacity);
  }

  return null;
}

/**
 * fills 배열 → FillStyle 변환 (그래디언트 포함)
 * 마지막 enabled fill의 FillStyle 반환
 *
 * @returns FillStyle 또는 null
 */
export function fillsToSkiaFillStyle(
  fills: FillItem[],
  width: number,
  height: number,
): FillStyle | null {
  if (!fills || fills.length === 0) return null;

  for (let i = fills.length - 1; i >= 0; i--) {
    const fill = fills[i];
    if (!fill.enabled) continue;

    const fillStyle = fillItemToFillStyle(fill, width, height);
    if (fillStyle) return fillStyle;
  }

  return null;
}
