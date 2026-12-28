import { isChartMarkPattern } from "../markPatterns";
import type { ChartProps, Mark } from "../types";

/**
 * 막대 · 면 · 선의 그리기 효과 값 — 두 consumer (Skia `nodeRendererShapes` · DOM `svgDecorations` ·
 * `RechartsChart`) 가 같은 수를 읽는다 (reaviz `Stripes` · `Glow` 기본값 — 사용자 결정 2026-11-30).
 */

/**
 * 빗금 — 45° 로 기운 1px 선이 4px 마다 (reaviz `Stripes`: 4×4 pattern · `rotate(45)` · 폭 1 rect). 선은 원점
 * 기준 `(x + y) / √2 = k × SPACING + WIDTH / 2` 줄들 (`/` 방향) — SVG pattern (`userSpaceOnUse`, 원점 0) 과 Skia
 * 선 그리기 (`chartStripeLines`) 가 같은 자리를 칠한다.
 */
export const CHART_STRIPE_SPACING = 4;
export const CHART_STRIPE_WIDTH = 1;

/**
 * 번짐 — Gaussian 표준편차 px (Skia `MaskFilter` σ · DOM SVG `feDropShadow` `stdDeviation`). reaviz `Glow` 기본
 * (`filter: drop-shadow(0 0 5px 색)`) 을 Chromium 이 그린 단면과 같다 (실측 2026-11-30: σ 2.5 면 번짐이 7px 에서
 * 끝나고 Chromium 은 11px 까지 — σ 5 의 Skia 단면이 값마다 같다). DOM 은 CSS filter 가 아니라 SVG filter 요소로
 * 그린다 — WebKit 은 SVG 요소의 CSS `filter: drop-shadow()` 를 그리지 않는다 (실측: 번짐 0).
 */
export const CHART_GLOW_SIGMA = 5;

/** 번짐 한 벌 (차트 하나에 하나 — 마크의 `glow` 는 켜짐만 싣는다). 두 consumer 가 같은 값을 읽는다. */
export interface ChartGlowSpec {
  /** Gaussian σ px (Skia `ImageFilter.MakeBlur` · DOM `feDropShadow` `stdDeviation`). */
  sigma: number;
  /** 번짐 자리 px (Skia `ImageFilter.MakeOffset` · DOM `dx` · `dy`). */
  dx: number;
  dy: number;
  /** 불투명도 0 ~ 1 (Skia 색 행렬 alpha · DOM `flood-opacity`). */
  opacity: number;
}

const clampNumber = (raw: unknown, fallback: number, lo: number, hi: number) =>
  typeof raw === "number" && Number.isFinite(raw)
    ? Math.min(hi, Math.max(lo, raw))
    : fallback;

/**
 * 차트의 번짐 값 (5단계 D5b — reaviz `Glow` 의 `blur` · `x` · `y` · `opacity`, 기본 5 · 0 · 0 · 1). σ 는 reaviz
 * `blur` 값 그대로 — Chromium 의 `drop-shadow(… 5px)` 단면과 σ 5 가 같다 (`CHART_GLOW_SIGMA` 실측).
 */
export function chartGlow(
  props: Partial<
    Pick<ChartProps, "glowBlur" | "glowX" | "glowY" | "glowOpacity">
  >,
): ChartGlowSpec {
  return {
    sigma: clampNumber(props.glowBlur, CHART_GLOW_SIGMA, 0, 20),
    dx: clampNumber(props.glowX, 0, -20, 20),
    dy: clampNumber(props.glowY, 0, -20, 20),
    opacity: clampNumber(props.glowOpacity, 100, 0, 100) / 100,
  };
}

/** 번짐이 상자 밖으로 나가는 폭 px — Gaussian 3σ + 자리 이동 (filter 영역 · 노드 extent). */
export function chartGlowPad(glow: ChartGlowSpec): number {
  return glow.sigma * 3 + Math.max(Math.abs(glow.dx), Math.abs(glow.dy));
}

/**
 * 상자를 덮는 빗금 선들 (scene px) — Skia 가 칠할 모양으로 자른 뒤 긋는다. 각 선은 `[x1, y1, x2, y2]`, 굵기
 * `CHART_STRIPE_WIDTH`.
 */
export function chartStripeLines(box: {
  x: number;
  y: number;
  w: number;
  h: number;
}): [number, number, number, number][] {
  const s = CHART_STRIPE_SPACING;
  const root2 = Math.SQRT2;
  const y0 = box.y - 1;
  const y1 = box.y + box.h + 1;
  // x + y = c 인 선이 상자에 닿는 c 의 범위.
  const lo = box.x + box.y - 2;
  const hi = box.x + box.w + box.y + box.h + 2;
  const first = Math.floor(lo / root2 / s) - 1;
  const last = Math.ceil(hi / root2 / s) + 1;
  const lines: [number, number, number, number][] = [];
  for (let k = first; k <= last; k++) {
    const c = (k * s + CHART_STRIPE_WIDTH / 2) * root2;
    lines.push([c - y0, y0, c - y1, y1]);
  }
  return lines;
}

/**
 * 시리즈 마크에 효과를 싣는다 (scene — `computeChartScene` 의 bar · area · line 분기 뒤). 빗금은 막대 (gradient 를
 * 실은 rect) · 면 (gradient 를 실은 path), 번짐은 막대 · 면의 위 경계선 · 선 (시리즈 선을 긋는 path). 라벨 · 점 ·
 * 격자는 건드리지 않는다. DOM 은 같은 prop 을 읽어 Recharts 막대 · 면 · 선에 같은 효과를 준다 — 나눠 칠한 시리즈
 * (`buildSeriesDecor` 의 `series` — 예측 · 손익 색) 는 두 consumer 가 이 함수를 지난 마크를 그린다.
 */
export function withChartEffects(
  marks: readonly Mark[],
  props: Pick<ChartProps, "fillPattern" | "glow">,
): Mark[] {
  const pattern = isChartMarkPattern(props.fillPattern)
    ? props.fillPattern
    : undefined;
  const glow = props.glow === true;
  if (!pattern && !glow) return [...marks];
  return marks.map((mark) => {
    if (mark.kind === "rect" && mark.fillGradient)
      return {
        ...mark,
        ...(pattern ? { fillPattern: pattern } : {}),
        ...(glow ? { glow: true } : {}),
      };
    if (mark.kind === "path" && mark.role === undefined) {
      const fill = mark.fillGradient !== undefined && pattern !== undefined;
      // 나눠 칠한 선 (`buildSeriesDecor` — 예측 파선 · 손익 색) 은 시리즈 색 대신 paint 역할로 긋는다.
      const line =
        glow &&
        (mark.strokeSeries !== undefined || mark.strokePaint !== undefined);
      if (!fill && !line) return mark;
      return {
        ...mark,
        ...(fill ? { fillPattern: pattern } : {}),
        ...(line ? { glow: true } : {}),
      };
    }
    return mark;
  });
}
