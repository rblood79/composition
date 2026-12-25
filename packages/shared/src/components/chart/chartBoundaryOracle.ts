import { barRectPath } from "@composition/rendering";
import type { PathMark, RectMark } from "@composition/rendering";
import { expect } from "vitest";
const clouds = new Map<string, DOMPoint[]>();
/** 독립 브라우저 측정: 서로 다른 경로 순서에도 대응하도록 경계 거리를 대조한다. */
function cloud(
  path: SVGPathElement,
  count: number,
  filled = false,
): Array<DOMPoint> {
  const cacheKey = `${path.getAttribute("d")}:${path.getAttribute("fill-rule")}:${filled}:${count}`;
  const cached = clouds.get(cacheKey);
  if (cached) return cached;
  const length = path.getTotalLength();
  const samples = Array.from({ length: count + 1 }, (_, i) =>
    path.getPointAtLength((length * i) / count),
  );
  const points = samples
    .map((point, i) => {
      if (!filled) return point;
      const before = samples[Math.max(0, i - 1)];
      const after = samples[Math.min(count, i + 1)];
      const dx = after.x - before.x,
        dy = after.y - before.y;
      const magnitude = Math.hypot(dx, dy);
      if (!magnitude) return point;
      // 완전한 링의 연결선/서브픽셀 틈은 채움 외곽이 아니다.
      // 접선의 양쪽 0.25px가 모두 채워져 있으면 내부 연결선으로 제외한다.
      const nx = (-dy / magnitude) * 0.25,
        ny = (dx / magnitude) * 0.25;
      return path.isPointInFill(new DOMPoint(point.x + nx, point.y + ny)) &&
        path.isPointInFill(new DOMPoint(point.x - nx, point.y - ny))
        ? null
        : point;
    })
    .filter((point): point is DOMPoint => point !== null);
  clouds.set(cacheKey, points);
  return points;
}

export function compareBoundaries(
  actual: SVGPathElement,
  expected: PathMark | RectMark,
): number {
  const reference = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "path",
  );
  reference.setAttribute(
    "d",
    expected.kind === "path"
      ? expected.d
      : // 모서리를 실은 막대 (rule `chart.barRadius` · prop `barRadius`) 는 둥근 상자가 기준이다.
        expected.radius !== undefined
        ? barRectPath(
            expected.x,
            expected.y,
            expected.w,
            expected.h,
            expected.radius,
          )
        : `M${expected.x},${expected.y}h${expected.w}v${expected.h}h${-expected.w}Z`,
  );
  if (expected.kind === "path" && expected.fillRule)
    reference.setAttribute("fill-rule", expected.fillRule);
  // 완전한 링의 outer→inner 연결선은 채움 내부다. 도형 외곽이 아닌 이 선은 제외한다.
  const filled =
    expected.kind === "rect" ||
    expected.fillSeries !== undefined ||
    expected.fillRole !== undefined;
  const a = cloud(actual, 1600, filled);
  const b = cloud(reference, 1600, filled);
  if (!a.length || !b.length) return Infinity;
  const distance = (sample: DOMPoint[], target: DOMPoint[]): number =>
    Math.max(
      ...sample
        .filter((_, i) => i % 40 === 0)
        .map((p) =>
          Math.min(...target.map((q) => Math.hypot(p.x - q.x, p.y - q.y))),
        ),
    );
  return Math.max(distance(a, b), distance(b, a));
}

/**
 * DOM 마크 하나의 시리즈 칠을 scene mark 와 대조한다 (색 · gradient · 선).
 *
 * - 채우기: 단색이면 요소의 computed `fill`, gradient (`fillGradient` — 면 · 막대) 면 요소가 가리키는
 *   `linearGradient` 의 두 점 · stop (색 · 불투명도) 이 mark 와 같아야 한다.
 * - 선: 따로 긋는 선 (`PathMark.strokeD` — 면의 위 경계선) 은 Recharts 가 면 path 옆에 그린 곡선
 *   (`.recharts-area-curve`) 이 그 path 와 겹치고 (≤ 1px) 색 · 두께가 같아야 한다. 면 path 자신은 긋지 않는다.
 */
export function expectSeriesPaint(
  path: SVGPathElement,
  mark: PathMark | RectMark,
  colorOf: (seriesIndex: number) => string,
  context: string,
): void {
  const paint = getComputedStyle(path);
  const fillSeries = mark.kind === "rect" ? mark.seriesIndex : mark.fillSeries;
  const gradient = mark.fillGradient;
  if (fillSeries !== undefined && gradient) {
    const id = /url\(["']?#([^"')]+)["']?\)/.exec(paint.fill)?.[1];
    const element = id ? path.ownerDocument.getElementById(id) : null;
    expect(element, `${context} gradient element (${paint.fill})`).toBeTruthy();
    expect(element!.getAttribute("gradientUnits")).toBe("userSpaceOnUse");
    // 막대는 Recharts 가 상자를 놓는다 (경계 대조와 같은 ≤ 1px — 막대 x 가 0.5px 까지 갈린다). 면은 scene
    //   path 의 gradient 를 그대로 싣는다 (소수 둘째 자리).
    const tolerance = mark.kind === "rect" ? 1 : 0.005;
    // radar 채우기 (2026-11-30) 는 둥근 gradient — 중심 (`x1`,`y1`) · 반지름 = (`x2`,`y2`) 까지 거리.
    const expected =
      gradient.shape === "radial"
        ? {
            cx: gradient.x1,
            cy: gradient.y1,
            r: Math.hypot(gradient.x2 - gradient.x1, gradient.y2 - gradient.y1),
          }
        : {
            x1: gradient.x1,
            y1: gradient.y1,
            x2: gradient.x2,
            y2: gradient.y2,
          };
    expect(element!.tagName, `${context} gradient kind`).toBe(
      gradient.shape === "radial" ? "radialGradient" : "linearGradient",
    );
    for (const [name, value] of Object.entries(expected))
      expect(
        Math.abs(Number(element!.getAttribute(name)) - value),
        `${context} gradient ${name}`,
      ).toBeLessThanOrEqual(tolerance);
    const stops = Array.from(element!.querySelectorAll("stop"));
    expect(
      stops.map((stop) => ({
        offset: Number(stop.getAttribute("offset")),
        opacity: Number(getComputedStyle(stop).stopOpacity),
        color: getComputedStyle(stop).stopColor,
      })),
      `${context} gradient stops`,
    ).toEqual(
      gradient.stops.map((stop) => ({
        offset: stop.offset,
        opacity: stop.opacity,
        color: colorOf(fillSeries),
      })),
    );
  } else if (fillSeries !== undefined)
    expect(paint.fill, `${context} fill`).toBe(colorOf(fillSeries));

  if (mark.kind !== "path" || mark.strokeSeries === undefined) return;
  if (mark.strokeD === undefined) {
    expect(paint.stroke, `${context} stroke`).toBe(colorOf(mark.strokeSeries));
    return;
  }
  expect(paint.stroke, `${context} area path stroke`).toBe("none");
  // 선은 위 경계 하나뿐이다 — Recharts 는 누적 (range) 면에 아래 경계 곡선도 긋는다 (기본 shape).
  const curves = Array.from(
    path.parentElement?.querySelectorAll<SVGPathElement>(
      ".recharts-area-curve",
    ) ?? [],
  );
  expect(curves.length, `${context} line elements of one area`).toBe(1);
  const curve = curves[0];
  const linePaint = getComputedStyle(curve!);
  expect(linePaint.stroke, `${context} top line stroke`).toBe(
    colorOf(mark.strokeSeries),
  );
  expect(linePaint.fill, `${context} top line fill`).toBe("none");
  if (mark.strokeWidth !== undefined)
    expect(parseFloat(linePaint.strokeWidth), `${context} top line width`).toBe(
      mark.strokeWidth,
    );
  expect(
    compareBoundaries(curve!, {
      kind: "path",
      d: mark.strokeD,
      bbox: mark.bbox,
    }),
    `${context} top line boundary`,
  ).toBeLessThanOrEqual(1);
}
