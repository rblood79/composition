import { gridRatio } from "./paintGrid";
import type { CanvasKit, Canvas, Paint, Path, Shader } from "canvaskit-wasm";
import {
  CHART_PATTERN_TILES,
  CHART_STRIPE_WIDTH,
  chartStripeLines,
  type ChartMarkPattern,
} from "@composition/rendering";
import { buildPath } from "./buildPath";
import type { SkiaNodeData } from "./nodeRendererTypes";
import type { ScrollbarGeometry } from "./propertyNodes";
import { registerSkiaCacheDestroy } from "./disposable";
import { acquirePooledPaint, releasePooledPaint } from "./paints";
import { getCacheMetrics } from "./cacheMetrics";
import {
  resolveCssCornerRadii,
  type CornerRadii,
} from "../styleConversion/borderGeometry";
import { createRoundRectPath } from "./nodeRendererClip";

export function renderLine(
  ck: CanvasKit,
  canvas: Canvas,
  node: SkiaNodeData,
): void {
  if (!node.line) return;
  // Skip fully transparent strokes — Skia paint doesn't always respect alpha=0
  if (node.line.strokeColor[3] <= 0) return;
  const paint = acquirePooledPaint(ck);
  paint.setAntiAlias(true);
  paint.setStyle(ck.PaintStyle.Stroke);
  paint.setStrokeWidth(node.line.strokeWidth);
  const cap = node.line.strokeCap;
  paint.setStrokeCap(
    cap === "butt"
      ? ck.StrokeCap.Butt
      : cap === "square"
        ? ck.StrokeCap.Square
        : ck.StrokeCap.Round,
  );
  paint.setColor(node.line.strokeColor);
  // 끝 흐림 (Chart `gridFade` — ADR-352 Phase 1-C): 선 색의 alpha 에 stop 을 곱한 shader 로 긋는다 (`renderPath` 의
  //   `fadedShader` 와 같은 식). shader 는 그리고 바로 지운다 — 빌려 쓴 paint 에 남기면 다음 선이 흐려진다.
  const fade = node.line.fade;
  const fadeStops = fade
    ? ck.Shader.MakeLinearGradient(
        fade.start,
        fade.end,
        Float32Array.from(fade.alphas.flatMap((alpha) => [1, 1, 1, alpha])),
        fade.positions,
        ck.TileMode.Clamp,
      )
    : null;
  const faded = fadeStops
    ? fadedShader(ck, null, node.line.strokeColor, fadeStops)
    : null;
  if (faded) {
    paint.setColor(ck.Color4f(0, 0, 0, 1));
    paint.setShader(faded);
  }

  let dashEffect: ReturnType<typeof ck.PathEffect.MakeDash> | null = null;
  if (node.line.strokeDasharray && node.line.strokeDasharray.length >= 2) {
    dashEffect = ck.PathEffect.MakeDash(node.line.strokeDasharray);
    paint.setPathEffect(dashEffect);
  }

  canvas.drawLine(
    node.line.x1,
    node.line.y1,
    node.line.x2,
    node.line.y2,
    paint,
  );

  if (dashEffect) {
    paint.setPathEffect(null);
    dashEffect.delete();
  }
  if (faded) {
    paint.setShader(null);
    faded.delete();
  }
  fadeStops?.delete();
  releasePooledPaint(paint);
}

export function renderArc(
  ck: CanvasKit,
  canvas: Canvas,
  node: SkiaNodeData,
): void {
  if (!node.arc) return;
  const {
    cx,
    cy,
    radius,
    startAngle,
    sweepAngle,
    strokeColor,
    strokeWidth,
    strokeCap,
  } = node.arc;

  const paint = acquirePooledPaint(ck);
  paint.setAntiAlias(true);
  paint.setStyle(ck.PaintStyle.Stroke);
  paint.setStrokeWidth(strokeWidth);
  paint.setColor(strokeColor);

  if (strokeCap === "round") {
    paint.setStrokeCap(ck.StrokeCap.Round);
  } else if (strokeCap === "square") {
    paint.setStrokeCap(ck.StrokeCap.Square);
  } else {
    paint.setStrokeCap(ck.StrokeCap.Butt);
  }

  const oval = ck.LTRBRect(cx - radius, cy - radius, cx + radius, cy + radius);
  const path = buildPath(ck, (path) => {
    path.addArc(oval, startAngle, sweepAngle);
  });

  canvas.drawPath(path, paint);

  path.delete();
  releasePooledPaint(paint);
}

/** Blink `SelectBestDashGap`: of the two whole counts around `length`, the gap nearest its default. */
function bestDashGap(
  length: number,
  dash: number,
  gap: number,
  closed: boolean,
): number {
  const fewer = Math.floor((closed ? length : length + gap) / (dash + gap));
  const gapOf = (count: number) =>
    (length - count * dash) / (closed ? count : count - 1);
  const [wide, narrow] = [gapOf(fewer), gapOf(fewer + 1)];
  return narrow <= 0 || Math.abs(wide - gap) < Math.abs(narrow - gap)
    ? wide
    : narrow;
}

/** A width in device px (a width snapped to them comes back from css px a rounding away). */
const deviceWidth = (width: number): number =>
  Math.round(width * gridRatio() * 64) / 64;

/** Dots wider than 3 device px are round; thinner ones are squares (Blink `StrokeIsDashed`). */
export function cssDotsAreRound(width: number): boolean {
  return deviceWidth(width) > 3;
}

/**
 * CSS dashed · dotted 의 dash 배열 — Blink `StyledStrokeData` (2026-12-30 Chrome 픽셀과 대조, 1배 · 2배).
 * 굵기의 문턱 3 은 **device px** 다: 2배 화면의 2px 선은 4 device px.
 *
 * - dashed: 폭 < 3 → dash 3w · gap 2w, 폭 ≥ 3 → dash 2w · gap w
 * - dotted: 폭 > 3 → 지름 w 의 둥근 점 (`[0, 주기]` + round cap), 아니면 `[w, w]` 네모 점 (맞춤 없음)
 * - `pathLength` 를 주면 gap 을 고쳐 패턴이 경로 길이에 맞는다 (`closed` — 시작 · 끝이 이어진다)
 */
export function cssDashPattern(
  style: "dashed" | "dotted",
  width: number,
  pathLength?: number,
  closed = true,
): number[] {
  if (style === "dotted") {
    if (!cssDotsAreRound(width)) return [width, width];
    if (!pathLength || pathLength < width * 2) return [0, width * 2];
    // (Blink's epsilon: the last dot of a closed path is not dropped to a rounding.)
    return [
      0,
      bestDashGap(pathLength, width, width, closed) +
        width -
        0.01 / gridRatio(),
    ];
  }
  const thin = deviceWidth(width) < 3;
  const dash = width * (thin ? 3 : 2);
  const gap = width * (thin ? 2 : 1);
  if (!pathLength) return [dash, gap];
  if (pathLength <= dash * 2) return [pathLength, 1];
  if (pathLength <= dash * 2 + gap) {
    const scale = pathLength / (dash * 2 + gap);
    return [dash * scale, gap * scale];
  }
  return [dash, bestDashGap(pathLength, dash, gap, closed)];
}

export interface CssOpenSide {
  x: number;
  y: number;
  length: number;
  vertical: boolean;
}

/**
 * One straight side of a dashed · dotted border whose corners are square: Chrome draws each side by itself,
 * from outer corner to outer corner, a dash (a dot) at both ends. Square dots as their own squares, else the
 * line to stroke with its dashes.
 */
export function cssOpenSideMarks(
  style: "dashed" | "dotted",
  width: number,
  { x, y, length, vertical }: CssOpenSide,
):
  | { dots: { x: number; y: number }[] }
  | {
      from: [number, number];
      to: [number, number];
      pattern: number[];
      round: boolean;
    } {
  if (style === "dotted" && !cssDotsAreRound(width)) {
    // Square dots: one at each end, the ones between a width apart, the rest shared by both ends —
    // on whole device px (Chrome does not antialias them).
    const ratio = gridRatio();
    const w = Math.max(1, Math.round(width * ratio));
    const between = Math.round(length * ratio) - 2 * w;
    const count = Math.max(0, Math.floor(between / (2 * w)));
    const spare = between - (2 * count - 1) * w;
    const start =
      w +
      (between % (2 * w) < w ? Math.floor(spare / 2) : Math.ceil(spare / 2));
    const dots: { x: number; y: number }[] = [];
    const dot = (device: number) => {
      const offset = device / ratio;
      dots.push({
        x: vertical ? x : x + offset,
        y: vertical ? y + offset : y,
      });
    };
    dot(0);
    for (let i = 0; i < count; i++) dot(start + 2 * w * i);
    if (between > -w) dot(Math.max(0, between + w));
    return { dots };
  }
  const round = style === "dotted";
  // (Round caps reach past the line's ends: the line is that much shorter.)
  const end = round ? width / 2 : 0;
  const middle = width / 2;
  return {
    from: vertical ? [x + middle, y + end] : [x + end, y + middle],
    to: vertical
      ? [x + middle, y + length - end]
      : [x + length - end, y + middle],
    pattern: cssDashPattern(style, width, length, false),
    round,
  };
}

/** Draw `cssOpenSideMarks`. `paint` is a stroke paint in the border's color. */
export function drawCssOpenSide(
  ck: CanvasKit,
  canvas: Canvas,
  paint: Paint,
  style: "dashed" | "dotted",
  width: number,
  side: CssOpenSide,
): void {
  const marks = cssOpenSideMarks(style, width, side);
  if ("dots" in marks) {
    paint.setStyle(ck.PaintStyle.Fill);
    for (const dot of marks.dots)
      canvas.drawRect(ck.XYWHRect(dot.x, dot.y, width, width), paint);
    paint.setStyle(ck.PaintStyle.Stroke);
    return;
  }
  const effect = ck.PathEffect.MakeDash(marks.pattern);
  paint.setStrokeWidth(width);
  paint.setStrokeCap(marks.round ? ck.StrokeCap.Round : ck.StrokeCap.Butt);
  paint.setPathEffect(effect);
  canvas.drawLine(...marks.from, ...marks.to, paint);
  paint.setPathEffect(null);
  effect.delete();
}

/**
 * The line a dashed · dotted border with round corners is stroked along, as Blink has it: half the width
 * in, in whole device px (a 3px border's is 1 in), its dashes a device px wider than the border and cut to
 * it by the caller. `pattern` fits the path's own measured length.
 */
export function cssRoundedDashPath(
  ck: CanvasKit,
  style: "dashed" | "dotted",
  width: number,
  box: { x: number; y: number; width: number; height: number },
  outer: readonly [number, number, number, number],
): {
  path: Path;
  /** The rounded rect `path` runs along, from the end of its top-left corner. */
  rect: { x: number; y: number; width: number; height: number };
  radii: CornerRadii;
  pattern: number[];
  strokeWidth: number;
  round: boolean;
} {
  const ratio = gridRatio();
  const inset = Math.floor(deviceWidth(width) / 2) / ratio;
  const w = box.width - 2 * inset;
  const h = box.height - 2 * inset;
  const radii = outer.map((radius) => Math.max(0, radius - inset)) as [
    number,
    number,
    number,
    number,
  ];
  const path = createRoundRectPath(
    ck,
    box.x + inset,
    box.y + inset,
    w,
    h,
    radii,
  );
  // (Measured in device px: Skia's arcs measure a px shorter than π — enough for another count.)
  const contours = new ck.ContourMeasureIter(path, true, ratio);
  const contour = contours.next();
  const length = contour?.length() ?? roundRectPerimeter(w, h, radii);
  contour?.delete();
  contours.delete();
  const round = style === "dotted" && cssDotsAreRound(width);
  return {
    path,
    rect: { x: box.x + inset, y: box.y + inset, width: w, height: h },
    radii: resolveCssCornerRadii(radii, w, h),
    pattern: cssDashPattern(style, width, length),
    strokeWidth: round ? width : width + 1 / ratio,
    round,
  };
}

/** 코너별 반경 rrect 의 둘레 (dash 맞춤용) — 직선 합 + 사분원 호 4 */
export function roundRectPerimeter(
  width: number,
  height: number,
  radii: readonly [number, number, number, number],
): number {
  const sum = radii[0] + radii[1] + radii[2] + radii[3];
  return 2 * (width + height) - 2 * sum + (Math.PI / 2) * sum;
}

/**
 * 변별 stroke 한 벌의 입력 (ADR-219).
 *
 * `radii` 는 이미 CSS §4.5 축소를 거친 **바깥** 반경, `widths` 는 `[top, right, bottom,
 * left]` (0 = 그 변 없음). 색 하나, dash 하나 — 변별 색은 범위 밖.
 */
export interface SidedStrokeSpec {
  x: number;
  y: number;
  width: number;
  height: number;
  radii: readonly [number, number, number, number];
  widths: readonly [number, number, number, number];
  color: Float32Array;
  /** CSS dashed · dotted — 변마다 자기 폭으로 그린다 (없으면 solid 또는 `dash`) */
  dashStyle?: "dashed" | "dotted";
  /** 정해진 dash 배열 (`dashStyle` 이 없을 때) */
  dash?: readonly number[];
  roundCap?: boolean;
}

/**
 * 변별 stroke — CSS `BoxBorderPainter` 와 같은 모델: 변마다 자기 폭의 중심선 rrect 를
 * 전체 stroke 하되 그 변의 **wedge** (바깥 두 꼭짓점 → 안쪽 두 꼭짓점 사다리꼴) 로 clip
 * 한다. wedge 네 개는 테두리 띠를 겹침 없이 분할하므로:
 *
 * - 인접 두 변이 모두 있는 코너는 폭 비율의 대각선에서 갈린다 (같은 폭이면 45°) — 호가
 *   한 번만 칠해진다 (반투명 stroke 겹침 0, 종전 `renderPartialBorder` 는 두 변이 각각
 *   호 전체를 그렸다).
 * - 한 변만 있는 코너는 대각선이 세로/가로가 되어 그 변이 코너 전체를 가진다.
 * - 반경 0 코너의 miter 도 같은 규칙 (대각선 join).
 *
 * dashed/dotted 의 코너 호 폭은 그 변 폭이라 두 변 폭이 다르면 호 중간에서 폭이 바뀐다
 * (근사 — solid 는 이 함수가 아니라 even-odd 띠로 그린다, breakdown §2.3).
 */
export function renderSidedStroke(
  ck: CanvasKit,
  canvas: Canvas,
  spec: SidedStrokeSpec,
): void {
  const { x, y, width: w, height: h, radii, widths, color } = spec;
  const [wt, wr, wb, wl] = widths;
  if (wt <= 0 && wr <= 0 && wb <= 0 && wl <= 0) return;
  const [rTL, rTR, rBR, rBL] = radii;

  // 바깥 꼭짓점 · 안쪽 (padding box) 꼭짓점
  const ox0 = x;
  const oy0 = y;
  const ox1 = x + w;
  const oy1 = y + h;
  const ix0 = x + wl;
  const iy0 = y + wt;
  const ix1 = x + w - wr;
  const iy1 = y + h - wb;

  const paint = acquirePooledPaint(ck);
  paint.setAntiAlias(true);
  paint.setStyle(ck.PaintStyle.Stroke);
  paint.setColor(color);

  // 변 wedge: [바깥 시작, 바깥 끝, 안쪽 끝, 안쪽 시작] (시계 방향)
  const wedges: Array<[number, [number, number][]]> = [
    [
      wt,
      [
        [ox0, oy0],
        [ox1, oy0],
        [ix1, iy0],
        [ix0, iy0],
      ],
    ],
    [
      wr,
      [
        [ox1, oy0],
        [ox1, oy1],
        [ix1, iy1],
        [ix1, iy0],
      ],
    ],
    [
      wb,
      [
        [ox1, oy1],
        [ox0, oy1],
        [ix0, iy1],
        [ix1, iy1],
      ],
    ],
    [
      wl,
      [
        [ox0, oy1],
        [ox0, oy0],
        [ix0, iy0],
        [ix0, iy1],
      ],
    ],
  ];

  const { dashStyle } = spec;
  const box = { x, y, width: w, height: h };
  // (Each side straight from corner to corner, where no corner reaches the inner edge.)
  const straight = Math.max(...radii) <= 0;
  const sides = [
    { x: ox0, y: oy0, length: w, vertical: false },
    { x: ix1, y: oy0, length: h, vertical: true },
    { x: ox0, y: iy1, length: w, vertical: false },
    { x: ox0, y: oy0, length: h, vertical: true },
  ];
  for (const [index, [sideWidth, quad]] of wedges.entries()) {
    if (sideWidth <= 0) continue;
    const wedge = buildPath(ck, (path) => {
      path.moveTo(quad[0][0], quad[0][1]);
      path.lineTo(quad[1][0], quad[1][1]);
      path.lineTo(quad[2][0], quad[2][1]);
      path.lineTo(quad[3][0], quad[3][1]);
      path.close();
    });
    canvas.save();
    canvas.clipPath(wedge, ck.ClipOp.Intersect, true);
    if (dashStyle && straight)
      drawCssOpenSide(ck, canvas, paint, dashStyle, sideWidth, sides[index]!);
    else {
      // 중심선 rrect — 이 변 폭만큼 안쪽, 반경은 바깥 반경 − 반폭. 경로 시작은 TL 호 끝
      //   (Chrome 의 dash 위상과 같다) — `createRoundRectPath` 가 그 순서로 만든다.
      const inset = sideWidth / 2;
      const c = (radius: number) => Math.max(0, radius - inset);
      const dashed = dashStyle
        ? cssRoundedDashPath(ck, dashStyle, sideWidth, box, radii)
        : undefined;
      const centerline =
        dashed?.path ??
        createRoundRectPath(
          ck,
          x + inset,
          y + inset,
          w - sideWidth,
          h - sideWidth,
          [c(rTL), c(rTR), c(rBR), c(rBL)],
        );
      const pattern = dashed?.pattern ?? spec.dash;
      const effect =
        pattern && pattern.length >= 2
          ? ck.PathEffect.MakeDash([...pattern])
          : null;
      paint.setStrokeWidth(dashed?.strokeWidth ?? sideWidth);
      paint.setStrokeCap(
        (dashed?.round ?? spec.roundCap)
          ? ck.StrokeCap.Round
          : ck.StrokeCap.Butt,
      );
      paint.setPathEffect(effect);
      canvas.drawPath(centerline, paint);
      paint.setPathEffect(null);
      effect?.delete();
      centerline.delete();
    }
    canvas.restore();
    wedge.delete();
  }

  releasePooledPaint(paint);
}

/**
 * 잔존 spec `sides` 프리미티브 — 폭 하나 · 변 마스크. 코너 소유권은 `renderSidedStroke`
 * (ADR-219: 종전엔 인접 두 변이 코너 호를 각각 전체로 그려 반투명에서 두 번 칠했다).
 */
export function renderPartialBorder(
  ck: CanvasKit,
  canvas: Canvas,
  node: SkiaNodeData,
): void {
  if (!node.partialBorder) return;
  const { sides, strokeColor, strokeWidth, strokeDasharray, borderRadius } =
    node.partialBorder;
  const w = node.width;
  const h = node.height;
  const radii = resolveCssCornerRadii(borderRadius, w, h);
  const on = (flag: boolean | undefined) => (flag ? strokeWidth : 0);

  renderSidedStroke(ck, canvas, {
    x: 0,
    y: 0,
    width: w,
    height: h,
    radii,
    widths: [on(sides.top), on(sides.right), on(sides.bottom), on(sides.left)],
    color: strokeColor,
    dash: strokeDasharray,
    // 둥근 점 (`[0, 2w]`) 는 round cap 이어야 점이 보인다 (butt 은 0 길이 dash 가 사라진다)
    roundCap: strokeDasharray?.[0] === 0,
  });
}

export function renderIconPath(
  ck: CanvasKit,
  canvas: Canvas,
  node: SkiaNodeData,
): void {
  if (!node.iconPath) return;
  const { paths, circles, cx, cy, size, strokeColor, strokeWidth } =
    node.iconPath;
  const scale = size / (node.iconPath.viewBoxSize ?? 24);

  const paint = acquirePooledPaint(ck);
  paint.setAntiAlias(true);
  paint.setStyle(
    node.iconPath.filled ? ck.PaintStyle.Fill : ck.PaintStyle.Stroke,
  );
  paint.setStrokeWidth(strokeWidth);
  paint.setStrokeCap(ck.StrokeCap.Round);
  paint.setStrokeJoin(ck.StrokeJoin.Round);
  paint.setColor(strokeColor);

  canvas.save();
  canvas.translate(cx - size / 2, cy - size / 2);
  canvas.scale(scale, scale);

  for (const d of paths) {
    const path = ck.Path.MakeFromSVGString(d);
    if (path) {
      canvas.drawPath(path, paint);
      path.delete();
    }
  }

  if (circles) {
    for (const c of circles) {
      canvas.drawCircle(c.cx, c.cy, c.r, paint);
    }
  }

  releasePooledPaint(paint);
  canvas.restore();
}

/**
 * ADR-211 P4 — SVG `d` → `Path` 캐시 (LRU · 개수/바이트 상한 · 퇴출 시 `delete()`).
 *
 * `MakeFromSVGString` 은 문자열 길이에 비례하는 wasm 파싱이다. 행 상한 200 을 없애자
 * 640px 선/영역 차트 하나가 200 범주 × 4 시리즈 = path 문자열 33~65 KB 가 되고, 내용
 * 재기록 때마다 다시 파싱해 `render.frame` p95 가 +8ms 났다 (group800 frame A/B,
 * `renderPath` wasm 13 → 261 ms / 54 op). 같은 `d` 는 노드 데이터가 바뀌지 않는 한
 * 같으므로 파싱 결과를 재사용한다. Path 는 그리기에 불변이라 공유해도 안전하다
 * (`drawPath` 는 SkPath 를 값 복사 — 퇴출이 record 된 picture 를 깨지 않는다;
 * `setFillType` 은 생성 시 한 번, 키에 포함).
 *
 * 상한은 자연 소멸이 없는 캐시의 규칙 (메모리 `feedback-content-key-cache-has-no-natural-death`).
 * 개수와 바이트를 같이 건다 — 개수만 걸면 조각당 path 1개인 pie (200 범주 × 3개 = 600)
 * 가 순차 접근에서 매 pass 전량 miss 하는 LRU 절벽이 생기고, 바이트만 걸면 소형
 * path 수천 개가 Map churn 을 만든다. 4 MB 는 65 KB 급 path 60개 + 소형 수천 개.
 */
const SVG_PATH_CACHE_MAX_ENTRIES = 4096;
const SVG_PATH_CACHE_MAX_BYTES = 4 * 1024 * 1024;
interface SvgPathCache {
  paths: Map<string, Path>;
  bytes: number;
}
const svgPathCaches = new WeakMap<CanvasKit, SvgPathCache>();

function svgPathCacheFor(ck: CanvasKit): SvgPathCache {
  let cache = svgPathCaches.get(ck);
  if (!cache) {
    cache = { paths: new Map(), bytes: 0 };
    svgPathCaches.set(ck, cache);
  }
  return cache;
}

/** 캐시 비우기 — 테스트 격리 · CanvasKit 인스턴스를 유지한 채 캔버스를 내릴 때. */
export function clearSvgPathCache(ck: CanvasKit): void {
  const cache = svgPathCaches.get(ck);
  if (!cache) return;
  for (const path of cache.paths.values()) path.delete();
  cache.paths.clear();
  cache.bytes = 0;
}

function acquireSvgPath(
  ck: CanvasKit,
  d: string,
  fillRule: string | undefined,
): Path | null {
  const cache = svgPathCacheFor(ck);
  const key = fillRule === "evenodd" ? `e|${d}` : d;
  const hit = cache.paths.get(key);
  if (hit) {
    // LRU — 최근 사용을 뒤로.
    cache.paths.delete(key);
    cache.paths.set(key, hit);
    if (process.env.NODE_ENV === "development") {
      getCacheMetrics("svgPath").recordHit();
    }
    return hit;
  }
  const path = ck.Path.MakeFromSVGString(d);
  if (!path) return null;
  if (fillRule === "evenodd") path.setFillType(ck.FillType.EvenOdd);
  cache.paths.set(key, path);
  cache.bytes += key.length;
  const metrics =
    process.env.NODE_ENV === "development" ? getCacheMetrics("svgPath") : null;
  while (
    cache.paths.size > SVG_PATH_CACHE_MAX_ENTRIES ||
    cache.bytes > SVG_PATH_CACHE_MAX_BYTES
  ) {
    const oldest = cache.paths.keys().next().value;
    if (oldest === undefined) break;
    cache.paths.get(oldest)?.delete();
    cache.paths.delete(oldest);
    cache.bytes -= oldest.length;
    metrics?.recordEviction();
  }
  if (metrics) {
    metrics.recordMiss("parse");
    metrics.setSize(cache.paths.size);
  }
  return path;
}

/**
 * ADR-194 Phase 1 — 임의 SVG path 렌더.
 *
 * `Path.MakeFromSVGString` 은 CanvasKit 0.42.0 유지 API (ADR-117 Implemented 후에도
 * 동일) 다. lucide 레지스트리에 잠겨 있던 이 경로가 본 함수로 일반화된다 —
 * `renderIconPath` 는 24 viewBox 스케일 + round cap/join 이 고정된 아이콘 전용이라
 * 그대로 두고(레지스트리 채널 불변), 임의 형상은 여기로 온다.
 *
 * fill 과 stroke 는 배타가 아니라 가산 — 둘 다 지정되면 fill 후 stroke 를 얹는다
 * (SVG `<path fill stroke>` 동형).
 */
export function renderPath(
  ck: CanvasKit,
  canvas: Canvas,
  node: SkiaNodeData,
): void {
  if (!node.path) return;
  const { d, offsetX, offsetY, fillColor, strokeColor, strokeWidth } =
    node.path;

  const gradient = node.path.fillGradient;
  const hasFill = !!gradient || (!!fillColor && fillColor[3] > 0);
  const hasStroke =
    !!strokeColor &&
    (strokeColor[3] > 0 || !!node.path.strokeGradient) &&
    strokeWidth > 0;
  if (!hasFill && !hasStroke) return;

  const path = acquireSvgPath(ck, d, node.path.fillRule);
  if (!path) return;

  const translated = offsetX !== 0 || offsetY !== 0;
  const clip = node.path.clip;
  if (translated || clip) canvas.save();
  if (translated) canvas.translate(offsetX, offsetY);
  if (clip?.radius)
    canvas.clipRRect(
      ck.RRectXY(
        ck.XYWHRect(clip.x, clip.y, clip.width, clip.height),
        clip.radius,
        clip.radius,
      ),
      ck.ClipOp.Intersect,
      true,
    );
  else if (clip)
    canvas.clipRect(
      ck.XYWHRect(clip.x, clip.y, clip.width, clip.height),
      ck.ClipOp.Intersect,
      true,
    );

  // 끝 흐림 (Chart `edgeFade` — ADR-352 Phase 1-C): 칠 · 선 shader 의 alpha 에 이 stop 을 곱한다 (`fadedShader`).
  //   layer 를 따로 만들지 않는다 — 같은 paint 한 번으로 그려 번짐 · 빗금 · 파선 경로가 그대로다.
  const fade = node.path.fade;
  const fadeShader = fade
    ? ck.Shader.MakeLinearGradient(
        fade.start,
        fade.end,
        Float32Array.from(fade.alphas.flatMap((alpha) => [1, 1, 1, alpha])),
        fade.positions,
        ck.TileMode.Clamp,
      )
    : null;

  if (hasFill) {
    const paint = acquirePooledPaint(ck);
    paint.setAntiAlias(true);
    paint.setStyle(ck.PaintStyle.Fill);
    // Chart 면의 gradient (2026-11-29) — 같은 색에 stop 마다 다른 alpha. shader 는 그리고 바로 지운다
    //   (pooled paint 에 남기면 다음 사용자가 shader 로 칠한다).
    // radar 채우기 (2026-11-30) 는 둥근 gradient — 중심 `start`, 반지름 = `start` ~ `end` 거리 (DOM `radialGradient`).
    const shader = gradient
      ? gradient.radial
        ? ck.Shader.MakeRadialGradient(
            gradient.start,
            Math.hypot(
              gradient.end[0] - gradient.start[0],
              gradient.end[1] - gradient.start[1],
            ),
            gradient.colors,
            gradient.positions,
            ck.TileMode.Clamp,
          )
        : ck.Shader.MakeLinearGradient(
            gradient.start,
            gradient.end,
            gradient.colors,
            gradient.positions,
            ck.TileMode.Clamp,
          )
      : null;
    // 끝 흐림이 있으면 칠 (gradient 또는 단색) 에 곱한 shader 로 바꾼다.
    const faded =
      fadeShader && (shader || fillColor)
        ? fadedShader(ck, shader, fillColor, fadeShader)
        : null;
    if (faded) {
      paint.setColor(ck.Color4f(0, 0, 0, 1));
      paint.setShader(faded);
    } else if (shader) {
      paint.setColor(ck.Color4f(0, 0, 0, 1));
      paint.setShader(shader);
    } else if (fillColor) paint.setColor(fillColor);
    if (shader || fillColor) {
      const draw = () =>
        withGlow(ck, paint, node.path!.glow, () =>
          canvas.drawPath(path, paint),
        );
      const pattern = node.path.fillPattern;
      if (pattern === "stripes")
        withinStripes(ck, canvas, path, node.path.glow, draw);
      else if (pattern)
        withinPattern(ck, canvas, path, pattern, node.path.glow, draw);
      else draw();
    }
    if (shader || faded) paint.setShader(null);
    faded?.delete();
    shader?.delete();
    releasePooledPaint(paint);
  }

  if (hasStroke) {
    const paint = acquirePooledPaint(ck);
    paint.setAntiAlias(true);
    paint.setStyle(ck.PaintStyle.Stroke);
    paint.setStrokeWidth(strokeWidth);
    const cap = node.path.strokeCap;
    paint.setStrokeCap(
      cap === "round"
        ? ck.StrokeCap.Round
        : cap === "square"
          ? ck.StrokeCap.Square
          : ck.StrokeCap.Butt,
    );
    const join = node.path.strokeJoin;
    paint.setStrokeJoin(
      join === "round"
        ? ck.StrokeJoin.Round
        : join === "bevel"
          ? ck.StrokeJoin.Bevel
          : ck.StrokeJoin.Miter,
    );
    paint.setColor(strokeColor!);
    // 선 gradient (5단계 D5c — 같은 색에 stop 마다 다른 alpha, 채우기 gradient 와 같은 shader). 그리고 바로 지운다.
    const strokeGradient = node.path.strokeGradient;
    const strokeShader = strokeGradient
      ? ck.Shader.MakeLinearGradient(
          strokeGradient.start,
          strokeGradient.end,
          strokeGradient.colors,
          strokeGradient.positions,
          ck.TileMode.Clamp,
        )
      : null;
    const fadedStroke = fadeShader
      ? fadedShader(ck, strokeShader, strokeColor!, fadeShader)
      : null;
    if (fadedStroke ?? strokeShader) {
      paint.setColor(ck.Color4f(0, 0, 0, 1));
      paint.setShader(fadedStroke ?? strokeShader);
    }
    const dashes = node.path.strokeDasharray;
    const dashEffect =
      dashes && dashes.length >= 2 ? ck.PathEffect.MakeDash(dashes) : null;
    if (dashEffect) paint.setPathEffect(dashEffect);
    withGlow(ck, paint, node.path.glow, () => canvas.drawPath(path, paint));
    if (dashEffect) {
      paint.setPathEffect(null);
      dashEffect.delete();
    }
    if (strokeShader || fadedStroke) paint.setShader(null);
    fadedStroke?.delete();
    strokeShader?.delete();
    releasePooledPaint(paint);
  }

  fadeShader?.delete();
  if (translated || clip) canvas.restore();
}

/**
 * 칠 (`shader` — gradient, 없으면 단색 `color`) 의 alpha 에 `fade` 의 alpha 를 곱한 shader. `DstIn` = 칠 × 덮는 쪽의
 * alpha — 색은 그대로다. DOM 은 같은 stop 의 `<mask>` 를 씌운다 (같은 결과). 돌려준 shader 는 호출자가 지운다.
 */
function fadedShader(
  ck: CanvasKit,
  shader: Shader | null,
  color: Float32Array | null | undefined,
  fade: Shader,
): Shader | null {
  if (shader) return ck.Shader.MakeBlend(ck.BlendMode.DstIn, shader, fade);
  if (!color) return null;
  const solid = ck.Shader.MakeColor(color, ck.ColorSpace.SRGB);
  const out = ck.Shader.MakeBlend(ck.BlendMode.DstIn, solid, fade);
  solid.delete();
  return out;
}

/**
 * Chart `glow` (2026-11-30) — 같은 paint 로 그린 결과 (색 × alpha — gradient 칠 포함) 를 Gaussian σ = `glow` 로
 * 흐려 먼저 한 번 그리고 (`ImageFilter` blur), 그 위에 원래대로 그린다 — DOM `feDropShadow` 가 그린 그림을 흐리는
 * 것과 같다. `MaskFilter` (모양만 흐리고 칠은 각 픽셀에서 다시 계산) 로 하면 gradient 막대 아래 번짐이 바닥 stop
 * (0.3) 으로 눌려 짧은 막대에서 DOM 의 절반이었다 (판독 2026-11-30, Chromium 단면 대조). 흐림은 노드 좌표 기준.
 */
function withGlow(
  ck: CanvasKit,
  paint: Paint,
  glow: NonNullable<SkiaNodeData["path"]>["glow"],
  draw: () => void,
): void {
  // σ 0 = 번짐 없음 (reaviz `generateGlowStyles` — `blur` 가 0 이면 filter 를 걸지 않는다).
  if (glow && glow.sigma > 0) {
    // 흐림 → 자리 이동 (`glowX` · `glowY`) → 불투명도 (`glowOpacity` — alpha 행에 곱한다). DOM `feDropShadow` 의
    //   `dx` · `dy` · `flood-opacity` 와 같은 순서 (5단계 D5b).
    const blur = ck.ImageFilter.MakeBlur(
      glow.sigma,
      glow.sigma,
      ck.TileMode.Decal,
      null,
    );
    const moved =
      glow.dx !== 0 || glow.dy !== 0
        ? ck.ImageFilter.MakeOffset(glow.dx, glow.dy, blur)
        : null;
    const alpha =
      glow.opacity < 1
        ? ck.ColorFilter.MakeMatrix([
            1,
            0,
            0,
            0,
            0,
            0,
            1,
            0,
            0,
            0,
            0,
            0,
            1,
            0,
            0,
            0,
            0,
            0,
            glow.opacity,
            0,
          ])
        : null;
    const faded = alpha
      ? ck.ImageFilter.MakeColorFilter(alpha, moved ?? blur)
      : null;
    paint.setImageFilter(faded ?? moved ?? blur);
    draw();
    paint.setImageFilter(null);
    faded?.delete();
    alpha?.delete();
    moved?.delete();
    blur.delete();
  }
  draw();
}

/**
 * Chart `fillPattern: "stripes"` (2026-11-30) — 칠 · 번짐을 layer 에 평소대로 그린 뒤, 45° 빗금 띠 (`chartStripeLines`
 * 의 선마다 폭 `CHART_STRIPE_WIDTH` 의 평행사변형 — DOM 의 SVG pattern mask 와 같은 자리) 밖을 한 번에 지운다
 * (`DstOut` + 상자 ⊕ 띠). SVG 와 같은 순서다 — filter (번짐) 를 먼저, mask 를 나중에 적용하므로 번짐도
 * 빗금으로 남는다. 판독 두 번의 결과: 모양으로 먼저 자르면 번짐이 모양 안에 갇혔고, 띠로 자른 채 두 번 그리면
 * 띠 가장자리 AA 가 두 번 쌓여 덮임이 DOM 보다 25 % 많았다. 띠는 번짐 자리 (3σ) 까지 덮는다. 1px 선을 stroke 로
 * 긋지 않는 까닭: Skia 가 얇은 선 (hairline 근사) 으로 그려 대각선의 덮임이 1/4 이 아니라 ≈ 0.18 이 된다.
 */
function withinStripes(
  ck: CanvasKit,
  canvas: Canvas,
  path: Path,
  glow: NonNullable<SkiaNodeData["path"]>["glow"],
  draw: () => void,
): void {
  const b = path.getBounds();
  const pad = glow
    ? glow.sigma * 3 + Math.max(Math.abs(glow.dx), Math.abs(glow.dy)) + 1
    : 1;
  const box = {
    x: b[0] - pad,
    y: b[1] - pad,
    w: b[2] - b[0] + pad * 2,
    h: b[3] - b[1] + pad * 2,
  };
  // x + y = c 선에서 수직 거리 w/2 = c 를 w/√2 만큼 옮긴 선.
  const half = (CHART_STRIPE_WIDTH * Math.SQRT2) / 2;
  // 띠 밖 = layer 상자 ⊕ 띠 (EvenOdd — 띠끼리는 겹치지 않는다, 상자 밖으로 나간 띠 조각은 layer 밖이라 무해).
  const outside = buildPath(ck, (sink) => {
    sink.setFillType(ck.FillType.EvenOdd);
    sink.moveTo(box.x, box.y);
    sink.lineTo(box.x + box.w, box.y);
    sink.lineTo(box.x + box.w, box.y + box.h);
    sink.lineTo(box.x, box.y + box.h);
    sink.close();
    for (const [x1, y1, x2, y2] of chartStripeLines(box)) {
      sink.moveTo(x1 - half, y1);
      sink.lineTo(x1 + half, y1);
      sink.lineTo(x2 + half, y2);
      sink.lineTo(x2 - half, y2);
      sink.close();
    }
  });
  canvas.saveLayer(undefined, ck.XYWHRect(box.x, box.y, box.w, box.h));
  draw();
  const erase = acquirePooledPaint(ck);
  erase.setAntiAlias(true);
  erase.setBlendMode(ck.BlendMode.DstOut);
  erase.setColor(ck.BLACK);
  canvas.drawPath(outside, erase);
  releasePooledPaint(erase);
  canvas.restore();
  outside.delete();
}

/** 무늬 칸의 SVG path → CanvasKit path (한 번 읽는다 — 앱이 사는 동안 일곱 개뿐이다). */
const patternPaths = new Map<string, Path>();
registerSkiaCacheDestroy("chartPatterns", () => {
  for (const path of patternPaths.values()) path.delete();
  patternPaths.clear();
});

/**
 * 빗금 밖의 무늬 (ADR-352 Phase 7-B) — 칠 · 번짐을 layer 에 그린 뒤, 칸 (`CHART_PATTERN_TILES`) 을 원점에서 되풀이하는 shader 로
 * `DstIn` 한다. DOM 의 `<pattern>` mask 와 같은 칸 · 같은 원점 · 같은 순서 (번짐 먼저, 무늬 나중) 다.
 */
function withinPattern(
  ck: CanvasKit,
  canvas: Canvas,
  path: Path,
  pattern: Exclude<ChartMarkPattern, "stripes">,
  glow: NonNullable<SkiaNodeData["path"]>["glow"],
  draw: () => void,
): void {
  const tile = CHART_PATTERN_TILES[pattern];
  let ink = patternPaths.get(pattern);
  if (!ink) {
    const made = ck.Path.MakeFromSVGString(tile.d);
    if (!made) return draw();
    ink = made;
    patternPaths.set(pattern, ink);
  }
  const b = path.getBounds();
  const pad = glow
    ? glow.sigma * 3 + Math.max(Math.abs(glow.dx), Math.abs(glow.dy)) + 1
    : 1;
  const cell = ck.XYWHRect(0, 0, tile.w, tile.h);
  const recorder = new ck.PictureRecorder();
  const paint = acquirePooledPaint(ck);
  paint.setAntiAlias(true);
  paint.setStyle(ck.PaintStyle.Fill);
  paint.setColor(ck.BLACK);
  recorder.beginRecording(cell).drawPath(ink, paint);
  const picture = recorder.finishRecordingAsPicture();
  const shader = picture.makeShader(
    ck.TileMode.Repeat,
    ck.TileMode.Repeat,
    ck.FilterMode.Linear,
    undefined,
    cell,
  );
  const box = ck.LTRBRect(b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad);
  canvas.saveLayer(undefined, box);
  draw();
  paint.setShader(shader);
  paint.setBlendMode(ck.BlendMode.DstIn);
  canvas.drawRect(box, paint);
  paint.setShader(null);
  canvas.restore();
  releasePooledPaint(paint);
  shader.delete();
  picture.delete();
  recorder.delete();
}

/** The overlay scrollbar thumb's color, by the color scheme it is drawn on. */
const SCROLLBAR_THUMB_COLORS = {
  light: Float32Array.of(0, 0, 0, 0.5),
  dark: Float32Array.of(1, 1, 1, 0.5),
} as const;

/**
 * A scroll/auto box's scrollbar in its own coordinates. ADR-269: the executor draws it at
 * `CHILDREN_END` from the property node table (`propertyNodes.ts`).
 *
 * An overlay scrollbar, as the browser draws the DOM's while a box scrolls: thumbs only (pills —
 * `catalogScrollbar` has their geometry), half-transparent black on a light color scheme and
 * white on a dark one, no track. The table holds it only from a scroll until its linger ends, so
 * a resting box draws none.
 */
export function renderScrollbar(
  ck: CanvasKit,
  canvas: Canvas,
  bar: {
    readonly scrollbar: ScrollbarGeometry;
    readonly colorMode: "light" | "dark";
    readonly opacity?: {
      readonly vertical?: number;
      readonly horizontal?: number;
    };
  },
): void {
  const paint = acquirePooledPaint(ck);
  paint.setAntiAlias(true);
  paint.setStyle(ck.PaintStyle.Fill);
  const color = SCROLLBAR_THUMB_COLORS[bar.colorMode];
  for (const axis of ["vertical", "horizontal"] as const) {
    const thumb = bar.scrollbar[axis];
    if (!thumb) continue;
    // (A thumb fading out after its hold: its color at that share of its alpha.)
    const share = bar.opacity?.[axis] ?? 1;
    paint.setColor(
      share >= 1
        ? color
        : Float32Array.of(color[0], color[1], color[2], color[3] * share),
    );
    const radius = Math.min(thumb.width, thumb.height) / 2;
    canvas.drawRRect(
      ck.RRectXY(
        ck.LTRBRect(
          thumb.x,
          thumb.y,
          thumb.x + thumb.width,
          thumb.y + thumb.height,
        ),
        radius,
        radius,
      ),
      paint,
    );
  }
  releasePooledPaint(paint);
}
