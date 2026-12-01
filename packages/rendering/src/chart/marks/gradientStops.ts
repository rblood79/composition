import type { PathFillGradient, Rect } from "../types";

/**
 * reaviz `Gradient` 기본 stop (사용자 결정 2026-11-29) — 바닥선의 불투명도 0.3, 짙어지기를 마치는 지점 80 %. 면 ·
 * 막대 (`area.ts` · `bar.ts`) 와 선 (`lineStrokeGradient`) 이 같이 쓴다.
 */
export const AREA_FILL_BASE_OPACITY = 0.3;
export const AREA_FILL_SOLID_AT = 0.8;

/**
 * 선 gradient (5단계 D5c — reaviz `Line` `gradient` 에 `<Gradient />` 기본: 세로 `y1 100 %` → `y2 0 %`, 0 % 0.3 →
 * 80 % 1). reaviz 는 선 상자 (`objectBoundingBox`) 기준이라 납작한 선 (높이 0) 은 SVG 가 그리지 않는다 — 여기서는 높이가
 * 1px 아래면 그림 영역 높이를 쓴다. 화면 세로 (수평 차트도) — reaviz 와 같다.
 */
export function lineStrokeGradient(bbox: Rect, plot: Rect): PathFillGradient {
  const flat = bbox.h < 1;
  const bottom = flat ? plot.y + plot.h : bbox.y + bbox.h;
  const top = flat ? plot.y : bbox.y;
  return {
    x1: bbox.x,
    y1: bottom,
    x2: bbox.x,
    y2: top,
    stops: [
      { offset: 0, opacity: AREA_FILL_BASE_OPACITY },
      { offset: AREA_FILL_SOLID_AT, opacity: 1 },
    ],
  };
}

/**
 * 모양 채우기 gradient (5단계 D5d — reaviz `SunburstArc` · `Bubble` 의 `gradient={<Gradient />}`: 세로 `y1 100 %` →
 * `y2 0 %`, 0 % 0.3 → 80 % 1, 모양 상자 기준). `opacity` 는 hover · 강조 흐리기 (칠 불투명도) — stop 에 곱한다.
 */
export function shapeFillGradient(bbox: Rect, opacity = 1): PathFillGradient {
  return {
    x1: bbox.x,
    y1: bbox.y + bbox.h,
    x2: bbox.x,
    y2: bbox.y,
    stops: [
      { offset: 0, opacity: AREA_FILL_BASE_OPACITY * opacity },
      { offset: AREA_FILL_SOLID_AT, opacity },
    ],
  };
}

/**
 * gradient 의 (`x`, `y`) 자리 불투명도 — 두 점 사이에 투영한 비율로 stop 을 잇는다 (앞 stop 앞 · 마지막 stop 뒤는 그
 * 값). 칠 위 글자의 대비 판정 (`TextMark.inkAlpha`) 이 읽는다.
 */
export function gradientAlphaAt(
  gradient: PathFillGradient,
  x: number,
  y: number,
): number {
  const dx = gradient.x2 - gradient.x1;
  const dy = gradient.y2 - gradient.y1;
  const len = dx * dx + dy * dy;
  const t =
    len > 0 ? ((x - gradient.x1) * dx + (y - gradient.y1) * dy) / len : 0;
  const stops = gradient.stops;
  if (t <= stops[0].offset) return stops[0].opacity;
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1];
    const b = stops[i];
    if (t <= b.offset)
      return (
        a.opacity +
        ((b.opacity - a.opacity) * (t - a.offset)) / (b.offset - a.offset)
      );
  }
  return stops[stops.length - 1].opacity;
}
