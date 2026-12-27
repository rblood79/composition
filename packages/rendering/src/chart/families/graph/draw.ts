/**
 * graph family 의 그리기 조각 — 연결 곡선 · 이름표 자리. 연결은 꺾은선으로 편다: 이름표 상자에 걸리는 부분을 빼면 (바탕색을
 * 알 수 없어 글자 뒤를 덮지 못한다) 글자가 선 위에서도 읽히고, 가리킴 판정 (`ChartTarget.stroke`) 이 `M` · `L` 만 읽는다.
 */
import { r2 } from "../../scales";
import type { Rect, TextMark } from "../../types";

export type Pt = readonly [number, number];

const CURVE_STEPS = 28;

/** 3차 곡선 → 점. */
export function cubicPoints(a: Pt, c1: Pt, c2: Pt, b: Pt): Pt[] {
  return Array.from({ length: CURVE_STEPS + 1 }, (_, i) => {
    const t = i / CURVE_STEPS;
    const u = 1 - t;
    const at = (k: 0 | 1) =>
      u * u * u * a[k] +
      3 * u * u * t * c1[k] +
      3 * u * t * t * c2[k] +
      t * t * t * b[k];
    return [at(0), at(1)];
  });
}

/** 선분에서 상자 밖에 남는 구간 (0 ~ 1) 들. */
function outside(
  spans: readonly Pt[],
  [ax, ay]: Pt,
  [bx, by]: Pt,
  box: Rect,
): Pt[] {
  let t0 = 0;
  let t1 = 1;
  for (const [from, delta, lo, hi] of [
    [ax, bx - ax, box.x, box.x + box.w],
    [ay, by - ay, box.y, box.y + box.h],
  ] as const) {
    if (delta === 0) {
      if (from <= lo || from >= hi) return [...spans];
      continue;
    }
    const p = (lo - from) / delta;
    const q = (hi - from) / delta;
    t0 = Math.max(t0, Math.min(p, q));
    t1 = Math.min(t1, Math.max(p, q));
  }
  if (t0 >= t1) return [...spans];
  return spans.flatMap(([s, e]) =>
    [[s, Math.min(e, t0)] as const, [Math.max(s, t1), e] as const].filter(
      ([x, y]) => y - x > 1e-6,
    ),
  );
}

/** 꺾은선이 상자를 지나는가. */
export const crosses = (points: readonly Pt[], box: Rect): boolean =>
  points.some((b, i) => {
    if (i === 0) return false;
    const spans = outside([[0, 1]], points[i - 1]!, b, box);
    return spans.length !== 1 || spans[0]![0] !== 0 || spans[0]![1] !== 1;
  });

/** 점 → path. `gaps` 안은 긋지 않는다. */
export function linePath(
  points: readonly Pt[],
  gaps: readonly Rect[] = [],
): string {
  const parts: string[] = [];
  let pen: Pt | null = null;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    let spans: Pt[] = [[0, 1]];
    for (const box of gaps) spans = outside(spans, a, b, box);
    for (const [s, e] of spans) {
      const from: Pt = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
      const to: Pt = [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
      if (!pen || pen[0] !== from[0] || pen[1] !== from[1])
        parts.push(`M ${r2(from[0])} ${r2(from[1])}`);
      parts.push(`L ${r2(to[0])} ${r2(to[1])}`);
      pen = to;
    }
  }
  return parts.join(" ");
}

export function pointsBox(points: readonly Pt[], pad = 0): Rect {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of points) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return {
    x: r2(x0 - pad),
    y: r2(y0 - pad),
    w: r2(x1 - x0 + pad * 2),
    h: r2(y1 - y0 + pad * 2),
  };
}

export const dotBox = (x: number, y: number, r: number): Rect => ({
  x: r2(x - r),
  y: r2(y - r),
  w: r2(r * 2),
  h: r2(r * 2),
});

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** 돌리지 않은 글자의 상자. */
export function textBox(
  x: number,
  y: number,
  width: number,
  fontSize: number,
  anchor: TextMark["anchor"],
): Rect {
  const h = fontSize * 1.2;
  return {
    x: anchor === "start" ? x : anchor === "end" ? x - width : x - width / 2,
    y: y - h / 2,
    w: width,
    h,
  };
}

/** 상자끼리 겹치는지 — 칸 (64px) 으로 나눠 가까운 것만 견준다. */
export class BoxField {
  private cells = new Map<string, Rect[]>();
  private *keys(box: Rect): Generator<string> {
    const at = (v: number) => Math.floor(v / 64);
    for (let i = at(box.x); i <= at(box.x + box.w); i++)
      for (let j = at(box.y); j <= at(box.y + box.h); j++) yield `${i},${j}`;
  }
  add(box: Rect): void {
    for (const key of this.keys(box)) {
      const list = this.cells.get(key);
      if (list) list.push(box);
      else this.cells.set(key, [box]);
    }
  }
  /** 같은 칸에 걸친 상자들. */
  near(box: Rect): Rect[] {
    const out = new Set<Rect>();
    for (const key of this.keys(box))
      for (const own of this.cells.get(key) ?? []) out.add(own);
    return [...out];
  }
  hits(box: Rect): boolean {
    for (const key of this.keys(box))
      if (this.cells.get(key)?.some((own) => overlaps(own, box))) return true;
    return false;
  }
}
