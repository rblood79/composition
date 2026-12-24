/**
 * ADR-222 — padding·gap 편집 오버레이 (breakdown §1.2 시각 계약).
 *
 * 선택 중 상시 얇은 핸들 (0값 포함) → hover 띠에만 사선 + 강조 핸들 + 값 배지 →
 * 드래그 중 사선 0 · 잡은 띠 하나에만 배지 (같은 속성의 다른 띠는 핸들 강조만) →
 * 인라인 입력 중 사선·배지 0 (DOM 입력이 값을 보인다). padding 은 OVERLAY_BLUE, gap 은 OVERLAY_PINK (semanticOverlayColors 정본).
 *
 * 조작 표식이지만 내용 자리를 가리키므로 호출부가 `withPageOcclusionClip` 을 씌운다
 * (§3.2 — 사선·핸들·배지 전부 가시 영역 clip 을 따른다). 기하는 spacingGeometry 가
 * 히트와 같은 입력으로 만든 띠다.
 */

import type { CanvasKit, Canvas, FontMgr, Paint } from "canvaskit-wasm";
import type { BoundingBox } from "../selection/types";
import { acquirePooledPaint, releasePooledPaint } from "./paints";
import {
  DIMENSION_LABEL_BORDER_RADIUS,
  DIMENSION_LABEL_FONT_SIZE,
  DIMENSION_LABEL_PADDING_X,
  acquireOverlayFont,
  measureGlyphRunWidth,
} from "./selectionRenderer";
import {
  SELECTION_DIMENSION_LABEL_LINE_HEIGHT,
  SELECTION_DIMENSION_LABEL_PADDING_Y,
} from "../selectionOverlayGeometry";
import { OVERLAY_BLUE_RGB, OVERLAY_PINK_RGB } from "./semanticOverlayColors";
import { HATCH_ALPHA, drawDiagonalHatch } from "./hatchPattern";
import {
  resolveSpacingHandleRect,
  spacingHandleInView,
  spacingHandlesVisible,
  type SpacingBand,
} from "../interaction/spacingGeometry";
import type { SpacingActiveTarget } from "../interaction/spacingTypes";

/** 값 배지 (화면 px) */
// 값 배지는 선택 치수 레이블 (W × H) 과 같은 규격 — 폰트 12 Medium · 행 16 · 패딩 6/3 · 반경 4
const BADGE_FONT_SIZE_PX = DIMENSION_LABEL_FONT_SIZE;
const BADGE_LINE_HEIGHT_PX = SELECTION_DIMENSION_LABEL_LINE_HEIGHT;
const BADGE_PADDING_X_PX = DIMENSION_LABEL_PADDING_X;
const BADGE_PADDING_Y_PX = SELECTION_DIMENSION_LABEL_PADDING_Y;
const BADGE_RADIUS_PX = DIMENSION_LABEL_BORDER_RADIUS;
/** 핸들 위 배지 간격 (화면 px) */
const BADGE_OFFSET_PX = 8;

export interface SpacingOverlayInput {
  readonly bands: readonly SpacingBand[];
  /** owner 가시 영역 (조상 clip 반영) — 사선·핸들은 이 안에만, 배지는 예외 (조작 표식) */
  readonly clipRect: BoundingBox | null;
  readonly hoveredBandId: string | null;
  readonly active: SpacingActiveTarget | null;
  readonly zoom: number;
  readonly fontMgr?: FontMgr;
}

function bandColor(band: SpacingBand): readonly [number, number, number] {
  return band.kind === "gap" ? OVERLAY_PINK_RGB : OVERLAY_BLUE_RGB;
}

function drawHatch(
  ck: CanvasKit,
  canvas: Canvas,
  rect: BoundingBox,
  color: readonly [number, number, number],
  zoom: number,
): void {
  // 사선 패턴은 slot 마커·overflow 와 한 정본 (`hatchPattern.ts`) — 색만 여기서.
  drawDiagonalHatch(
    ck,
    canvas,
    rect,
    ck.Color4f(color[0], color[1], color[2], HATCH_ALPHA),
    zoom,
  );
}

const f32 = new Float32Array(1);
const f32Bits = new Int32Array(f32.buffer);

/**
 * 알약 모양 (반지름 = 짧은 변의 절반) 의 반지름 — Skia 가 읽는 f32 좌표에서 두 반지름의 합이 변을 넘지 않는
 * 가장 큰 값.
 *
 * `짧은 변 / 2` 를 그대로 주면 좌표를 f32 로 옮기며 생긴 오차로 「반지름의 합 > 변」 이 되는 자리가 있다.
 * Skia 는 그때 반지름을 줄이며 모서리마다 값이 달라지게 하고 (`SkRRect::scaleRadii`), 모서리가 같은 둥근
 * 사각형과 다른 방식으로 그린다 (다른 GPU 프로그램 · 다른 AA). 같은 손잡이가 놓인 자리에 따라 두 방식으로
 * 갈렸다 (2026-12-25 — 손잡이를 처음 그리는 프레임이 어느 쪽이든 프로그램을 새로 만들었다).
 */
export function pillRadius(
  left: number,
  top: number,
  right: number,
  bottom: number,
): number {
  const side = Math.min(
    Math.fround(right) - Math.fround(left),
    Math.fround(bottom) - Math.fround(top),
  );
  if (!(side > 0)) return 0;
  f32[0] = side / 2;
  // (f32 의 한 칸 아래 값: 양수의 bit 를 1 줄인다.)
  while (f32[0] + f32[0] > side) f32Bits[0] -= 1;
  return f32[0];
}

function drawHandle(
  ck: CanvasKit,
  canvas: Canvas,
  band: SpacingBand,
  zoom: number,
  emphasized: boolean,
  fill: Paint,
  stroke: Paint,
): void {
  const rect = resolveSpacingHandleRect(band, zoom, emphasized);
  const color = bandColor(band);
  fill.setColor(ck.Color4f(color[0], color[1], color[2], 1));
  const right = rect.x + rect.width;
  const bottom = rect.y + rect.height;
  const radius = pillRadius(rect.x, rect.y, right, bottom);
  const rrect = ck.RRectXY(
    ck.LTRBRect(rect.x, rect.y, right, bottom),
    radius,
    radius,
  );
  canvas.drawRRect(rrect, stroke);
  canvas.drawRRect(rrect, fill);
}

function drawBadge(
  ck: CanvasKit,
  canvas: Canvas,
  band: SpacingBand,
  value: number,
  zoom: number,
  fontMgr: FontMgr,
  /** A token step's chip (ADR-298 D6 — 「M 12」), else the number. */
  step?: string,
): void {
  const invZoom = 1 / zoom;
  const fontSize = BADGE_FONT_SIZE_PX * invZoom;
  const font = acquireOverlayFont(ck, fontMgr, ck.FontWeight.Medium, fontSize, {
    embolden: true,
  });
  if (!font) return;
  const color = bandColor(band);
  const bg = acquirePooledPaint(ck);
  const text = acquirePooledPaint(ck);
  try {
    bg.setAntiAlias(true);
    bg.setStyle(ck.PaintStyle.Fill);
    bg.setColor(ck.Color4f(color[0], color[1], color[2], 0.95));
    text.setAntiAlias(true);
    text.setStyle(ck.PaintStyle.Fill);
    text.setColor(ck.Color4f(1, 1, 1, 1));

    const label = step
      ? `${step} ${Math.round(value)}`
      : `${Math.round(value)}`;
    const textWidth = measureGlyphRunWidth(font, label);
    const textHeight = BADGE_LINE_HEIGHT_PX * invZoom;
    const paddingX = BADGE_PADDING_X_PX * invZoom;
    const paddingY = BADGE_PADDING_Y_PX * invZoom;
    const radius = BADGE_RADIUS_PX * invZoom;
    const offset = BADGE_OFFSET_PX * invZoom;
    const badgeWidth = textWidth + paddingX * 2;
    const badgeHeight = textHeight + paddingY * 2;
    const handle = resolveSpacingHandleRect(band, zoom, true);
    const cx = handle.x + handle.width / 2;
    const cy = handle.y + handle.height / 2;
    // 가로 띠 (axis y) 는 핸들 위, 세로 띠 (axis x) 는 핸들 오른쪽 — 포인터와 겹치지 않는 쪽
    const badgeX =
      band.axis === "y" ? cx - badgeWidth / 2 : cx + handle.width / 2 + offset;
    const badgeY =
      band.axis === "y"
        ? cy - handle.height / 2 - offset - badgeHeight
        : cy - badgeHeight / 2;
    canvas.drawRRect(
      ck.RRectXY(
        ck.LTRBRect(badgeX, badgeY, badgeX + badgeWidth, badgeY + badgeHeight),
        radius,
        radius,
      ),
      bg,
    );
    const metrics = font.getMetrics();
    const ascent = metrics ? Math.abs(metrics.ascent) : fontSize * 0.8;
    const descent = metrics ? Math.abs(metrics.descent) : fontSize * 0.2;
    const textY = badgeY + paddingY + (textHeight + ascent - descent) / 2;
    canvas.drawText(label, badgeX + paddingX, textY, text, font);
  } finally {
    releasePooledPaint(text);
    releasePooledPaint(bg);
  }
}

export function renderSpacingOverlay(
  ck: CanvasKit,
  canvas: Canvas,
  input: SpacingOverlayInput,
): void {
  const { bands, clipRect, hoveredBandId, active, zoom, fontMgr } = input;
  if (bands.length === 0) return;
  const activeIds = new Set(active?.bandIds ?? []);
  // hover 띠는 clip을 복원한 뒤 그리는 배지도 함께 읽는다.
  const hovered =
    !active && hoveredBandId
      ? bands.find((band) => band.id === hoveredBandId)
      : undefined;

  canvas.save();
  let fill: Paint | undefined;
  let stroke: Paint | undefined;
  try {
    if (clipRect) {
      canvas.clipRect(
        ck.LTRBRect(
          clipRect.x,
          clipRect.y,
          clipRect.x + clipRect.width,
          clipRect.y + clipRect.height,
        ),
        ck.ClipOp.Intersect,
        true,
      );
    }
    // 조작 중이 아닐 때만 hover 띠가 뜻을 가진다 (사선 · 배지 둘 다)
    // 1) hover 사선 — hover 띠 하나만
    if (hovered) drawHatch(ck, canvas, hovered.rect, bandColor(hovered), zoom);

    // 2) 상시 핸들 — 활성/hover 는 두껍게. drag 중에는 숨긴다 (값 1:1 · 핸들 = 값/2 라 포인터와
    //    어긋난다 — Figma 어법, `spacingHandlesVisible`). 값 배지는 아래에서 계속 그린다.
    //    clip 밖 핸들은 건너뛴다 (`spacingHandleInView` — 스크롤 상자의 넘친 gap 핸들, 히트와 같은 판정).
    if (spacingHandlesVisible(active?.mode ?? null)) {
      for (const band of bands) {
        if (!spacingHandleInView(band, zoom, clipRect)) continue;
        const emphasized =
          activeIds.has(band.id) || (!active && band.id === hoveredBandId);
        // overlay는 mainCanvas에 즉시 그리므로 이 호출 안에서만 paint를 재사용한다.
        // padding/gap이 바뀌는 핸들은 각각의 색을 계속 지정한다.
        if (!fill) {
          fill = acquirePooledPaint(ck);
          fill.setAntiAlias(true);
          fill.setStyle(ck.PaintStyle.Fill);
        }
        if (!stroke) {
          stroke = acquirePooledPaint(ck);
          stroke.setAntiAlias(true);
          stroke.setStyle(ck.PaintStyle.Stroke);
          stroke.setStrokeWidth(1 / zoom);
          stroke.setColor(ck.Color4f(1, 1, 1, 0.9));
        }
        drawHandle(ck, canvas, band, zoom, emphasized, fill, stroke);
      }
    }
  } finally {
    if (stroke) releasePooledPaint(stroke);
    if (fill) releasePooledPaint(fill);
    canvas.restore();
  }

  // 3) 값 배지 — hover 띠 또는 press/drag 중 **잡은 띠 하나** (인라인 입력 중은 DOM 이 값을 보인다).
  //    같은 속성의 다른 gap 띠 · Option 양쪽 변에는 배지를 반복하지 않는다 — Figma·Framer 모두
  //    드래그 위치에만 수치를 보이고 같은 값의 중복 표기는 없다 (2026-09-17 사용자 지적). 핸들 강조만 공유.
  if (!fontMgr) return;
  if (active && active.mode !== "input") {
    const grabbed = bands.find((band) => band.id === active.bandId);
    if (grabbed)
      drawBadge(
        ck,
        canvas,
        grabbed,
        grabbed.value,
        zoom,
        fontMgr,
        active.mode === "drag" ? active.label : undefined,
      );
  } else if (hovered) {
    drawBadge(ck, canvas, hovered, hovered.value, zoom, fontMgr);
  }
}
