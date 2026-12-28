/**
 * ADR-194 후속 (shadcn `chart-line-dots` 대조) — 데이터 점 표시.
 *
 * 시리즈당 **마크 1개**에 모든 점을 subpath 로 담는다. 점마다 마크를 만들면
 * 200행 × 4시리즈에서 마크가 800개가 되어 두 consumer 의 draw 호출이 그만큼
 * 늘어난다 (G4 프레임 예산의 축). 원끼리 겹치지 않으므로 nonzero 로 충분하다.
 */
import { r2 } from "../scales";
import type { ChartMetrics, PathMark, Rect } from "../types";
import type { ScreenPoint } from "../curves";
import { boundsOfPoints } from "../geometry";

/** 원 하나의 path — 반원 2개 (`A` 는 시작=끝이면 호가 사라진다, pie 와 같은 규약). */
export function circlePath(cx: number, cy: number, radius: number): string {
  const r = r2(radius);
  const left = r2(cx - radius);
  const right = r2(cx + radius);
  const y = r2(cy);
  return `M ${left} ${y} A ${r} ${r} 0 1 1 ${right} ${y} A ${r} ${r} 0 1 1 ${left} ${y} Z`;
}

/** 원의 상자. */
export const circleBox = (x: number, y: number, r: number): Rect => ({
  x: r2(x - r),
  y: r2(y - r),
  w: r2(r * 2),
  h: r2(r * 2),
});

/** 원 표식의 path 와 상자 — `pad` 는 상자만 넓힌다 (테두리가 차지하는 폭). */
export const circleShape = (
  x: number,
  y: number,
  r: number,
  pad = 0,
): Pick<PathMark, "d" | "bbox"> => ({
  d: circlePath(x, y, r),
  bbox: circleBox(x, y, r + pad),
});

/**
 * 점 자리 (reaviz `PointSeries` `show` — `true` · `"first"` · `"last"` · `"hover"`, 2026-12-01) — line · area 의
 * `dotPosition`. `hover` 는 우리 `showDots: false` + 가리킨 점 (Recharts `activeDot`) 과 같아 값으로 두지 않는다.
 */
export type ChartDotPosition = "all" | "first" | "last" | "ends";

export function chartDotPosition(props: {
  chartType?: unknown;
  dotPosition?: unknown;
}): ChartDotPosition {
  return (props.chartType === "line" || props.chartType === "area") &&
    (props.dotPosition === "first" ||
      props.dotPosition === "last" ||
      props.dotPosition === "ends")
    ? props.dotPosition
    : "all";
}

/** 시리즈의 점 (값 있는 점만, 범주 순서) 중 `position` 이 고른 것 — scene · DOM (CSS 로 나머지를 숨김) 공용 뜻. */
export function dotsAt<T>(
  points: readonly T[],
  position: ChartDotPosition,
): T[] {
  if (position === "all" || points.length === 0) return [...points];
  const first = points[0]!;
  const last = points[points.length - 1]!;
  if (position === "ends") return points.length > 1 ? [first, last] : [first];
  return [position === "first" ? first : last];
}

/**
 * 선 · 면의 점 고리 — reaviz `PointSeries` (`size` 4 · `.point { stroke: rgba(255,255,255,0.5); stroke-width: 1px }`,
 * 2026-12-01 기본값 맞추기). 반지름은 `ChartMetrics.pointRadius` (4 — 산점도와 같은 값).
 */
export const CHART_DOT_HALO = { width: 1, opacity: 0.5 } as const;

/** 점 mark 에 고리를 얹는다 (scene — Recharts 점은 같은 값을 `stroke` 속성으로). */
export function withDotHalo(mark: PathMark): PathMark {
  return {
    ...mark,
    strokePaint: "halo",
    strokeWidth: CHART_DOT_HALO.width,
    strokeOpacity: CHART_DOT_HALO.opacity,
  };
}

/** 선 두께에서 점 반지름 — shadcn 기본(선 2 / 점 r4) 비율 (radar · family 선의 점). */
export function dotRadius(strokeWidth: number): number {
  return Math.max(2, r2(strokeWidth * 1.6));
}

export function buildDotMarks(
  points: readonly ScreenPoint[],
  seriesIndex: number,
  radius: number,
  /** ADR-217 — 산점도는 1 (불투명). 미지정 = 현행 0.85 (마크에 키를 싣지 않는다 — byte 동일). */
  fillOpacity?: number,
  /** 점마다 두르는 바깥 고리 (`chartDotRing` — 산점도). 없으면 점만. */
  ring?: ChartDotRing,
): PathMark | null {
  if (points.length === 0) return null;
  const d = points
    .map((p) =>
      ring
        ? `${circlePath(p.x, p.y, radius)} ${ringPath(p.x, p.y, ring)}`
        : circlePath(p.x, p.y, radius),
    )
    .join(" ");
  const box = boundsOfPoints(points);
  // 고리가 있으면 그 바깥 끝까지 (컬링 · 노드 크기 — bbox 는 그림의 상위집합이어야 한다).
  const reach = ring ? Math.max(radius, ring.radius + ring.width / 2) : radius;
  return {
    kind: "path",
    d,
    bbox: {
      x: r2(box.x - reach),
      y: r2(box.y - reach),
      w: r2(box.w + reach * 2),
      h: r2(box.h + reach * 2),
    },
    fillSeries: seriesIndex,
    ...(fillOpacity !== undefined ? { fillOpacity } : {}),
  };
}

/** 점의 바깥 고리 — 고리 선 가운데의 반지름과 두께 (px). */
export interface ChartDotRing {
  radius: number;
  width: number;
}

/**
 * 산점도 점의 바깥 고리 (ADR-352 Phase 1 — 사용자 결정 2026-12-25, 참조 scatter 의 점 + 고리 한 쌍): 반지름 = 점 반지름
 * × rule `chart.pointRing`, 두께 = `strokeWidth`. 고리 안쪽 끝이 점에 닿으면 (배율이 작다) 고리가 없다 — 점과 붙은
 * 고리는 큰 점 하나로 읽힌다.
 */
export function chartDotRing(
  metrics: Pick<ChartMetrics, "pointRadius" | "pointRing" | "strokeWidth"> &
    Partial<Pick<ChartMetrics, "ringWidth">>,
): ChartDotRing | undefined {
  const radius = metrics.pointRadius * metrics.pointRing;
  const width = metrics.ringWidth ?? metrics.strokeWidth;
  if (!(width > 0) || !(radius - width / 2 > metrics.pointRadius))
    return undefined;
  return { radius, width };
}

/**
 * 고리 한 개의 path — 바깥 원 (시계 방향) + 안쪽 원 (반시계 방향). 점과 같은 path 에 같은 칠로 싣는다: 감는 방향이
 * 반대라 nonzero 채움에서 두 원 사이만 칠해지고, 이웃 점 · 고리와 겹쳐도 지워지지 않는다 (evenodd 는 겹친 자리를
 * 비운다). 선으로 긋지 않으므로 두 consumer 의 점 그리기 경로 (채움 하나) 가 그대로다.
 */
function ringPath(cx: number, cy: number, ring: ChartDotRing): string {
  const inner = ring.radius - ring.width / 2;
  const r = r2(inner);
  const left = r2(cx - inner);
  const right = r2(cx + inner);
  const y = r2(cy);
  return `${circlePath(cx, cy, ring.radius + ring.width / 2)} M ${left} ${y} A ${r} ${r} 0 1 0 ${right} ${y} A ${r} ${r} 0 1 0 ${left} ${y} Z`;
}

/**
 * ADR-352 — 가리킨 산점도 점의 표식 path (가리킴 강조): 그린 표식 (점 + 고리 — `buildDotMarks` 와 같은 모양) 을 그 점을
 * 중심으로 `scale` 배 한 것 (rule `chart.spotlight.pointScale` — 참조 scatter 의 가리킨 점). 크기 점 (`point.r` —
 * `sizeField`) 은 고리 없이 그 반지름의 원을 키운다 (그린 표식이 그 원이다). DOM 전용 — Canvas 에는 가리킴이 없다.
 */
export function activeDotGlyphPath(
  point: ScreenPoint & { r?: number },
  metrics: Pick<ChartMetrics, "pointRadius" | "pointRing" | "strokeWidth">,
  scale: number,
): string {
  if (point.r !== undefined)
    return circlePath(point.x, point.y, point.r * scale);
  const ring = chartDotRing(metrics);
  const dot = circlePath(point.x, point.y, metrics.pointRadius * scale);
  return ring
    ? `${dot} ${ringPath(point.x, point.y, {
        radius: ring.radius * scale,
        width: ring.width * scale,
      })}`
    : dot;
}

/**
 * ADR-327 Phase 2 — 시리즈의 점을 선택 칠로 나눈다: 선택 밖 칸 (`unselected` — 그 시리즈 자리의 범주) 의 점은 neutral
 * path 하나, 나머지는 시리즈 색 path 하나 (고른 점이 위). 선택 밖 칸이 없거나 시리즈 전체가 neutral 이면
 * `buildDotMarks` 하나 그대로 (HC1 — byte 동일). scene 과 DOM (Recharts host 의 점 overlay) 이 같이 부른다.
 */
export function buildSelectionDotMarks(
  points: readonly ScreenPoint[],
  /** `points[i]` 의 범주 index. */
  categories: readonly number[],
  seriesIndex: number,
  unselected: ReadonlySet<number> | undefined,
  radius: number,
  fillOpacity?: number,
  ring?: ChartDotRing,
): PathMark[] {
  const whole = (index: number) => {
    const mark = buildDotMarks(points, index, radius, fillOpacity, ring);
    return mark ? [mark] : [];
  };
  if (!unselected?.size || seriesIndex === CHART_NEUTRAL_DOT)
    return whole(seriesIndex);
  const own: ScreenPoint[] = [];
  const out: ScreenPoint[] = [];
  points.forEach((point, i) =>
    (unselected.has(categories[i]!) ? out : own).push(point),
  );
  if (own.length === 0) return whole(CHART_NEUTRAL_DOT);
  return [
    buildDotMarks(out, CHART_NEUTRAL_DOT, radius, fillOpacity, ring),
    buildDotMarks(own, seriesIndex, radius, fillOpacity, ring),
  ].filter((mark): mark is PathMark => mark !== null);
}

/**
 * ADR-327 Phase 2 — 선택 밖 (neutral) 점을 앞에, 제 색 점을 뒤에 (시리즈를 넘어 — 두 시리즈의 점이 겹쳐도 고른 점이 위).
 * 같은 칠끼리는 순서 그대로. 선택이 없으면 neutral 점이 없어 같은 순서다.
 */
export function neutralDotsFirst<T extends object>(dots: readonly T[]): T[] {
  const neutral = (dot: T) =>
    (dot as { fillSeries?: number }).fillSeries === CHART_NEUTRAL_DOT;
  return [...dots.filter(neutral), ...dots.filter((dot) => !neutral(dot))];
}

/** neutral 색 index (`CHART_OTHERS_COLOR_INDEX` — budget 을 부르지 않으려고 같은 값). */
const CHART_NEUTRAL_DOT = -1;
