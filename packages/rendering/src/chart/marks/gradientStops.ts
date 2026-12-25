import type {
  ChartEdgeFade,
  ChartOrientation,
  PathFillGradient,
  Rect,
} from "../types";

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
 * 균일 채움 (ADR-352 Phase 1-B — `shapeGradient: false`) — 두 점은 그대로 두고 stop 을 한 불투명도로 맞춘다. 표식이
 * gradient 를 싣는 구조는 그대로라 Canvas · DOM 의 그리는 경로가 갈리지 않는다. 막대는 1 (한 색), 면은 바닥선 쪽
 * 불투명도 (`AREA_FILL_BASE_OPACITY` — 선이 값을 싣고 면은 겹친다).
 */
export function uniformFillGradient(
  gradient: PathFillGradient,
  opacity: number,
): PathFillGradient {
  return {
    ...gradient,
    stops: [
      { offset: 0, opacity },
      { offset: 1, opacity },
    ],
  };
}

/**
 * 선 · 면의 끝 흐림 (ADR-352 Phase 1-C — `ChartProps.edgeFade`, 사용자 결정 2026-12-25). 그림 영역의 진행축 (세로 차트 =
 * 가로, 가로 차트 = 세로) 두 끝에서 `span` 비율만큼 불투명도 0 → 1 로 풀린다 (참조 line · area: 0 / 15 / 85 / 100 %).
 * 표식의 `fade` 에 싣는다 — 선의 세로 명암 (`lineGradient`) · 면의 채움 명암과 따로 곱해진다. 경로가 아니라 그림 영역
 * 기준이라 결측으로 끊긴 구간마다 다시 시작하지 않는다.
 *
 * 흐리지 않는 경우 (끝값을 지운다): 미지정, 진행축 위 점이 둘 이하, 구간이 `minZone` px 보다 짧은 좁은 그림 영역,
 * 양끝 구간이 맞닿는 비율 (`both` 에서 0.5 이상).
 */
export function chartEdgeFade(input: {
  edgeFade: ChartEdgeFade | undefined;
  plot: Rect;
  orientation: ChartOrientation;
  /** 진행축 위 점 (범주) 수. */
  points: number;
  /** 한쪽 구간 비율 (`ChartMetrics.edgeFade`). */
  span: number;
  /** 구간의 최소 길이 px (`ChartMetrics.minPointGap`). */
  minZone: number;
}): PathFillGradient | undefined {
  const { edgeFade: mode, plot, span } = input;
  if (mode !== "start" && mode !== "end" && mode !== "both") return undefined;
  if (input.points <= 2) return undefined;
  const horizontal = input.orientation === "horizontal";
  const length = horizontal ? plot.h : plot.w;
  if (!(span > 0) || !(length * span >= input.minZone)) return undefined;
  if (mode === "both" && span * 2 >= 1) return undefined;
  if (span >= 1) return undefined;
  const stops =
    mode === "start"
      ? [
          { offset: 0, opacity: 0 },
          { offset: span, opacity: 1 },
        ]
      : mode === "end"
        ? [
            { offset: 0, opacity: 1 },
            { offset: 1 - span, opacity: 1 },
            { offset: 1, opacity: 0 },
          ]
        : [
            { offset: 0, opacity: 0 },
            { offset: span, opacity: 1 },
            { offset: 1 - span, opacity: 1 },
            { offset: 1, opacity: 0 },
          ];
  return horizontal
    ? { x1: plot.x, y1: plot.y, x2: plot.x, y2: plot.y + plot.h, stops }
    : { x1: plot.x, y1: plot.y, x2: plot.x + plot.w, y2: plot.y, stops };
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
