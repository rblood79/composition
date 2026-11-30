/**
 * Venn — 집합마다 원 하나, 넓이 ∝ 크기, 겹친 넓이 ∝ 교집합 크기 (reaviz `VennDiagram` — 사용자 「새 종류 추가」
 * 2026-12-01). reaviz 의 배치는 `@upsetjs/venn.js` `layout` (MDS 시작 + 최적화 — `Math.random` 재시작) 이다.
 *
 * 옮긴 것:
 * - 반지름 = √(크기 / π), 두 원의 거리 = 겹친 넓이가 교집합 크기와 같은 거리 (venn.js `distanceFromIntersectArea` 의
 *   이분 탐색 — `circleOverlap` 공식), 없는 교집합 = 서로 닿는 거리.
 * - 그리기 (`VennArc`): 칠 = 집합 색 (`getColor(index)`) + 세로 gradient (아래 0.3 → 80 % 1) × 불투명도 0.6
 *   (`initialStyle`), 테두리 3px 같은 색. 집합 이름은 원 바깥 (`VennOuterLabel`), 영역 값은 영역 가운데 (`VennLabel`).
 *
 * 다르게 둔 것 (Canvas · DOM 이 같은 그림이어야 한다): 배치는 무작위 없이 — 셋까지는 거리로 바로 (삼각형), 넷 이상은
 * 원 위 시작점에서 거리 오차 경사 하강. 칠은 영역 조각 (`distinct` 의 호 path) 대신 원 (`euler` 모양) 을 반투명으로
 * 겹친다 — 겹친 곳이 더 진해 교집합이 보인다. 영역 글자 자리는 영역 안 격자 점 중 경계에서 가장 먼 점 (venn.js
 * `computeTextCentre` 와 같은 뜻 — 격자 탐색).
 */
import { r2 } from "../../scales";
import { circlePath } from "../../marks/dots";
import type { ChartTarget, Mark, TextMark } from "../../types";
import {
  invalidScene,
  noDataScene,
  sceneOf,
  type CategoryContext,
} from "../category/common";
import { readLabel, readNumber, requireField } from "../fields";

/** 집합 이름을 가르는 글자 — 「A|B」 · 「A & B」 · 「A ∩ B」 · 「A,B」. */
export const VENN_SEPARATOR = /\s*(?:\||&|∩|,)\s*/;
/** 그릴 수 있는 집합 수 (넘으면 앞 집합만). */
export const VENN_MAX_SETS = 6;
/** 칠 · 테두리 (reaviz `VennArc` `initialStyle.opacity` · `strokeWidth`). */
export const VENN_OPACITY = 0.6;
export const VENN_STROKE = 3;

export interface VennArea {
  row: number;
  sets: string[];
  value: number;
}

export interface VennCircle {
  set: string;
  x: number;
  y: number;
  r: number;
}

/** 두 원의 겹친 넓이 (venn.js `circleOverlap`). */
export function circleOverlap(r1: number, r2: number, d: number): number {
  if (d >= r1 + r2) return 0;
  if (d <= Math.abs(r1 - r2)) return Math.PI * Math.min(r1, r2) ** 2;
  const w1 = r1 - (d * d - r2 * r2 + r1 * r1) / (2 * d);
  const w2 = r2 - (d * d - r1 * r1 + r2 * r2) / (2 * d);
  const segment = (r: number, w: number) =>
    r * r * Math.acos(1 - w / r) - (r - w) * Math.sqrt(w * (2 * r - w));
  return segment(r1, w1) + segment(r2, w2);
}

/** 겹친 넓이가 `overlap` 인 거리 (venn.js `distanceFromIntersectArea` — 이분 탐색). */
export function distanceForOverlap(
  r1: number,
  r2: number,
  overlap: number,
): number {
  if (overlap <= 0) return r1 + r2;
  if (overlap >= Math.PI * Math.min(r1, r2) ** 2) return Math.abs(r1 - r2);
  let lo = Math.abs(r1 - r2);
  let hi = r1 + r2;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (circleOverlap(r1, r2, mid) > overlap) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** 원 배치 (크기 단위 — 그림 영역에 맞추는 것은 호출부). 셋까지는 거리로 바로, 넷 이상은 경사 하강. */
export function vennLayout(
  sets: readonly string[],
  size: ReadonlyMap<string, number>,
  pairs: ReadonlyMap<string, number>,
): VennCircle[] {
  const n = sets.length;
  const r = sets.map((s) => Math.sqrt(Math.max(0, size.get(s) ?? 0) / Math.PI));
  const key = (a: string, b: string) => [a, b].sort().join("\u0000");
  const dist = (i: number, j: number) =>
    distanceForOverlap(r[i], r[j], pairs.get(key(sets[i], sets[j])) ?? 0);
  const pos: [number, number][] = [];
  if (n >= 1) pos.push([0, 0]);
  if (n >= 2) pos.push([dist(0, 1), 0]);
  if (n >= 3) {
    // 셋째 원 — 두 원에서의 거리로 (삼각형 — 코사인 법칙), 삼각 부등식이 깨지면 가까운 쪽으로 붙인다.
    const d01 = pos[1][0];
    const d02 = dist(0, 2);
    const d12 = dist(1, 2);
    const x = d01 > 0 ? (d02 * d02 - d12 * d12 + d01 * d01) / (2 * d01) : d02;
    const y2 = d02 * d02 - x * x;
    pos.push([x, -Math.sqrt(Math.max(0, y2))]);
  }
  for (let i = 3; i < n; i++) {
    // 넷째부터 — 앞 원들의 무게 중심 둘레 (각도 = i 의 결정적 자리) 에서 시작.
    const cx = pos.reduce((s, p) => s + p[0], 0) / pos.length;
    const cy = pos.reduce((s, p) => s + p[1], 0) / pos.length;
    const a = (i * 2 * Math.PI) / n;
    const spread = Math.max(...r) * 1.5;
    pos.push([cx + spread * Math.cos(a), cy + spread * Math.sin(a)]);
  }
  if (n >= 4) {
    // 거리 오차 제곱 합의 경사 하강 (결정적 — 고정 걸음 · 고정 횟수).
    const target = Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (_, j) => (i === j ? 0 : dist(i, j))),
    );
    const scale = Math.max(...r) || 1;
    for (let it = 0; it < 400; it++) {
      const step = 0.1 * (1 - it / 400) + 0.01;
      const grad = pos.map(() => [0, 0]);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          if (i === j) continue;
          const dx = pos[i][0] - pos[j][0];
          const dy = pos[i][1] - pos[j][1];
          const d = Math.hypot(dx, dy) || 1e-9;
          const e = (d - target[i][j]) / scale;
          grad[i][0] += (e * dx) / d;
          grad[i][1] += (e * dy) / d;
        }
      for (let i = 0; i < n; i++) {
        pos[i][0] -= step * scale * grad[i][0];
        pos[i][1] -= step * scale * grad[i][1];
      }
    }
  }
  return sets.map((set, i) => ({ set, x: pos[i][0], y: pos[i][1], r: r[i] }));
}

/** 영역 (이 원들 안 · 나머지 밖) 의 글자 자리 — 경계에서 가장 먼 격자 점. 없으면 null. */
export function vennTextCentre(
  inside: readonly VennCircle[],
  outside: readonly VennCircle[],
): { x: number; y: number; margin: number } | null {
  if (inside.length === 0) return null;
  const x0 = Math.max(...inside.map((c) => c.x - c.r));
  const x1 = Math.min(...inside.map((c) => c.x + c.r));
  const y0 = Math.max(...inside.map((c) => c.y - c.r));
  const y1 = Math.min(...inside.map((c) => c.y + c.r));
  if (!(x1 > x0 && y1 > y0)) return null;
  const steps = 40;
  let best: { x: number; y: number; margin: number } | null = null;
  for (let i = 0; i <= steps; i++)
    for (let j = 0; j <= steps; j++) {
      const x = x0 + ((x1 - x0) * i) / steps;
      const y = y0 + ((y1 - y0) * j) / steps;
      let margin = Infinity;
      for (const c of inside)
        margin = Math.min(margin, c.r - Math.hypot(x - c.x, y - c.y));
      for (const c of outside)
        margin = Math.min(margin, Math.hypot(x - c.x, y - c.y) - c.r);
      if (margin > 0 && (best === null || margin > best.margin + 1e-9))
        best = { x, y, margin };
    }
  return best;
}

export interface VennModel {
  sets: string[];
  areas: VennArea[];
  size: Map<string, number>;
  pairs: Map<string, number>;
}

export function vennModel(ctx: CategoryContext): VennModel | null {
  const { props, rows, input } = ctx;
  const dimension = requireField(input, "Category", props.dimension);
  const metric = requireField(input, "Value", props.metric);
  if (!input.ok || dimension === null || metric === null) return null;
  const areas: VennArea[] = [];
  const sets: string[] = [];
  let excluded = 0;
  rows.forEach((row, i) => {
    const value = readNumber(row, metric);
    const names = [
      ...new Set(
        readLabel(row, dimension)
          .split(VENN_SEPARATOR)
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    ];
    if (!(Number.isFinite(value) && value >= 0) || names.length === 0) {
      excluded++;
      return;
    }
    for (const s of names) if (!sets.includes(s)) sets.push(s);
    areas.push({ row: i, sets: names, value });
  });
  if (excluded > 0)
    input.warning(
      "values.excluded",
      `${excluded} rows have no sets or no value`,
      String(excluded),
    );
  if (sets.length > VENN_MAX_SETS)
    input.warning(
      "budget.tooManySeries",
      `only the first ${VENN_MAX_SETS} sets are drawn (${sets.length})`,
      String(sets.length),
    );
  const shown = sets.slice(0, VENN_MAX_SETS);
  const kept = areas.filter((a) => a.sets.every((s) => shown.includes(s)));
  const size = new Map<string, number>();
  const pairs = new Map<string, number>();
  for (const a of kept) {
    if (a.sets.length === 1)
      size.set(a.sets[0], (size.get(a.sets[0]) ?? 0) + a.value);
    if (a.sets.length === 2) {
      const k = [...a.sets].sort().join("\u0000");
      pairs.set(k, (pairs.get(k) ?? 0) + a.value);
    }
  }
  // 혼자인 행이 없는 집합은 그 집합이 든 가장 큰 교집합 크기로 (원이 사라지지 않게).
  for (const s of shown)
    if (!size.has(s))
      size.set(
        s,
        Math.max(
          0,
          ...kept.filter((a) => a.sets.includes(s)).map((a) => a.value),
        ),
      );
  return { sets: shown, areas: kept, size, pairs };
}

export function vennScene(ctx: CategoryContext) {
  const model = vennModel(ctx);
  if (model === null) return invalidScene(ctx);
  const { outer, fontSize } = ctx.frame;
  if (
    model.sets.length === 0 ||
    ![...model.size.values()].some((v) => v > 0) ||
    outer.w <= 0 ||
    outer.h <= 0
  )
    return noDataScene(ctx);
  const { input, props } = ctx;
  const raw = vennLayout(model.sets, model.size, model.pairs);
  // 그림 영역에 맞춘다 — 이름 줄 (원 위 · 아래 바깥) 자리를 남긴다.
  const room = fontSize * 1.6 + 6;
  const bx0 = Math.min(...raw.map((c) => c.x - c.r));
  const bx1 = Math.max(...raw.map((c) => c.x + c.r));
  const by0 = Math.min(...raw.map((c) => c.y - c.r));
  const by1 = Math.max(...raw.map((c) => c.y + c.r));
  const k = Math.min(
    (outer.w - room * 2) / Math.max(1e-9, bx1 - bx0),
    (outer.h - room * 2) / Math.max(1e-9, by1 - by0),
  );
  if (!(k > 0)) return sceneOf(ctx, { marks: [] });
  const ox = outer.x + outer.w / 2 - ((bx0 + bx1) / 2) * k;
  const oy = outer.y + outer.h / 2 - ((by0 + by1) / 2) * k;
  const circles = raw.map((c) => ({
    set: c.set,
    x: ox + c.x * k,
    y: oy + c.y * k,
    r: c.r * k,
  }));
  const palette = Math.max(1, ctx.metrics.seriesCount);
  const cx = circles.reduce((s, c) => s + c.x, 0) / circles.length;
  const cy = circles.reduce((s, c) => s + c.y, 0) / circles.length;
  const marks: Mark[] = [];
  const texts: TextMark[] = [];
  const targets: ChartTarget[] = [];
  circles.forEach((c, i) => {
    if (!(c.r >= 0.5)) return;
    const color = i % palette;
    const d = circlePath(c.x, c.y, c.r);
    const id = `set-${i}`;
    marks.push({
      kind: "path",
      brighten: [id],
      d,
      bbox: {
        x: r2(c.x - c.r),
        y: r2(c.y - c.r),
        w: r2(c.r * 2),
        h: r2(c.r * 2),
      },
      fillSeries: color,
      // reaviz `Gradient` (세로 — 아래 0.3 → 80 % 1) × `initialStyle.opacity` 0.6.
      fillGradient: {
        x1: r2(c.x),
        y1: r2(c.y + c.r),
        x2: r2(c.x),
        y2: r2(c.y - c.r),
        stops: [
          { offset: 0, opacity: r2(0.3 * VENN_OPACITY) },
          { offset: 0.8, opacity: VENN_OPACITY },
        ],
      },
      strokeSeries: color,
      strokeWidth: VENN_STROKE,
      colorKey: color,
    });
    // 이름 — 무리 가운데에서 이 원 쪽 바깥 (`VennOuterLabel`), 가운데 원은 위.
    const dx = c.x - cx;
    const dy = c.y - cy;
    const len = Math.hypot(dx, dy);
    const ux = len > 1 ? dx / len : 0;
    const uy = len > 1 ? dy / len : -1;
    const lx = c.x + ux * (c.r + 8);
    const ly = c.y + uy * (c.r + 8 + fontSize / 2);
    texts.push({
      kind: "text",
      x: r2(lx),
      y: r2(ly),
      text: c.set,
      anchor: Math.abs(ux) < 0.3 ? "middle" : ux > 0 ? "start" : "end",
      baseline: "middle",
      role: "legend",
      colorKey: color,
    });
  });
  // 영역마다 값 — 그 영역 가운데 (`VennLabel`). 히트 = 집합은 원, 교집합은 글자 둘레 (위에 놓인다).
  const labels = props.showValueLabels !== false;
  model.areas.forEach((area, a) => {
    const inside = circles.filter((c) => area.sets.includes(c.set));
    const outside = circles.filter((c) => !area.sets.includes(c.set));
    const centre = vennTextCentre(inside, outside);
    const text = input.formatValue(area.value);
    if (labels && centre && centre.margin >= fontSize * 0.5)
      texts.push({
        kind: "text",
        x: r2(centre.x),
        y: r2(centre.y),
        text,
        anchor: "middle",
        baseline: "middle",
        role: "value",
      });
    const single = area.sets.length === 1 ? circles.indexOf(inside[0]) : -1;
    if (single >= 0)
      targets.push({
        id: `set-${single}`,
        x: r2(inside[0].x),
        y: r2(inside[0].y - inside[0].r),
        path: circlePath(inside[0].x, inside[0].y, inside[0].r),
        z: a,
        rows: [area.row],
        title: area.sets[0],
        entries: [{ label: "Value", text, series: single % palette }],
      });
    else if (centre)
      targets.push({
        id: `area-${a}`,
        x: r2(centre.x),
        y: r2(centre.y),
        dotR: r2(Math.max(6, Math.min(centre.margin, fontSize * 1.5))),
        z: model.areas.length + a,
        rows: [area.row],
        title: area.sets.join(" ∩ "),
        entries: [{ label: "Value", text }],
      });
  });
  return sceneOf(ctx, { marks: [...marks, ...texts], targets });
}
