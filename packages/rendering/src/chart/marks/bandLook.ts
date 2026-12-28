import type { ChartLineType, ChartProps, PathMark, Rect } from "../types";

const DASH = { dashed: [6, 4], dotted: [1.5, 4] } as const;

/** 선 모양 → 파선 배열 (실선 · 없음은 빈 객체) — ADR-352 Phase 7-B 의 경계선 · 추세선 · 레이어 선. */
export const lineDash = (
  type: ChartLineType | "none" | undefined,
): { dash?: readonly number[] } =>
  type === "dashed" || type === "dotted" ? { dash: DASH[type] } : {};

/** 범위 띠의 불투명도. */
export const BAND_OPACITY = 0.18;

/** 범위 띠의 채움 (`bandFill`) — 단색 · 위에서 아래로 옅어짐 · 빗금. `low` · `high` 는 값 축 자리의 두 끝 (작은 값 · 큰 값). */
export function bandFillLook(
  fill: ChartProps["bandFill"],
  low: number,
  high: number,
  horizontal: boolean,
  plot: Rect,
): Partial<PathMark> {
  if (fill === "stripes")
    return { fillPattern: "stripes", fillOpacity: BAND_OPACITY * 3 };
  if (fill !== "gradient") return { fillOpacity: BAND_OPACITY };
  return {
    fillGradient: {
      ...(horizontal
        ? { x1: high, y1: plot.y, x2: low, y2: plot.y }
        : { x1: plot.x, y1: high, x2: plot.x, y2: low }),
      stops: [
        { offset: 0, opacity: BAND_OPACITY * 2 },
        { offset: 1, opacity: 0.02 },
      ],
    },
  };
}
