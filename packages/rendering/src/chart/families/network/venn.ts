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
import { isChartMarkPattern } from "../../markPatterns";
import { approxTextWidth, r2 } from "../../scales";
import { circlePath } from "../../marks/dots";
import type { ChartTarget, Mark, TextMark } from "../../types";
import {
  invalidScene,
  noDataScene,
  sceneOf,
  type CategoryContext,
} from "../category/common";
import { readLabel, readNumber, requireField } from "../fields";
import { fitText } from "../shapes";
import { VENN_SHAPES, type VennShapeSet } from "./vennShapes";

/** 집합 이름을 가르는 글자 — 「A|B」 · 「A & B」 · 「A ∩ B」 · 「A,B」. */
export const VENN_SEPARATOR = /\s*(?:\||&|∩|,)\s*/;
/** 그릴 수 있는 집합 수 (넘으면 앞 집합만). */
export const VENN_MAX_SETS = 6;
/** 같은 자리로 보는 두 값 자리의 거리 (px). */
const COINCIDENT = 0.5;
/** 칠 · 테두리 (reaviz `VennArc` `initialStyle.opacity` · `strokeWidth`). */
export const VENN_OPACITY = 0.6;
export const VENN_STROKE = 3;

export interface VennArea {
  /** 이 영역을 이룬 원본 행 (표기만 다른 같은 영역 — 「A|B」 · 「B & A」 — 은 한 영역으로 합친다) */
  rows: number[];
  /** 집합 이름 (처음 나온 행의 순서) */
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

/** 집합 이름 목록의 key — 표기 순서와 무관 (`A|B` = `B|A`). 영역 합치기 · 두 집합 겹침 표가 같은 key 를 쓴다. */
const setsKey = (names: readonly string[]) => [...names].sort().join("\u0000");

/** 원 배치 (크기 단위 — 그림 영역에 맞추는 것은 호출부). 셋까지는 거리로 바로, 넷 이상은 경사 하강. */
export function vennLayout(
  sets: readonly string[],
  size: ReadonlyMap<string, number>,
  pairs: ReadonlyMap<string, number>,
): VennCircle[] {
  const n = sets.length;
  const r = sets.map((s) => Math.sqrt(Math.max(0, size.get(s) ?? 0) / Math.PI));
  const overlapOf = (i: number, j: number) =>
    pairs.get(setsKey([sets[i], sets[j]])) ?? 0;
  const dist = (i: number, j: number) =>
    distanceForOverlap(r[i], r[j], overlapOf(i, j));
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
    // 교집합이 없는 쌍은 「닿는 거리 이상」 이면 된다 — 더 가까울 때만 벌점 (venn.js `lossFunction` 과 같다). 정확히
    //   닿는 거리로 끌어당기면 떨어져 있던 원이 다른 원과 겹쳐 없는 교집합이 생긴다 (Codex 판독 2026-12-01).
    const disjoint = Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (_, j) => i !== j && overlapOf(i, j) <= 0),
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
          if (disjoint[i][j] && d >= target[i][j]) continue;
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

/** 상자 안 41 × 41 격자에서 `marginOf` 가 가장 큰 점 (`floor` 를 넘는 것만, 1e-9 안의 차이는 먼저 본 점). */
function bestGridPoint(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  floor: number,
  marginOf: (x: number, y: number) => number,
): { x: number; y: number; margin: number } | null {
  const steps = 40;
  let best: { x: number; y: number; margin: number } | null = null;
  for (let i = 0; i <= steps; i++)
    for (let j = 0; j <= steps; j++) {
      const x = x0 + ((x1 - x0) * i) / steps;
      const y = y0 + ((y1 - y0) * j) / steps;
      const margin = marginOf(x, y);
      if (margin > floor && (best === null || margin > best.margin + 1e-9))
        best = { x, y, margin };
    }
  return best;
}

/** 원들 안쪽 여유의 최솟값 (모든 원 안이면 양수). */
const insideMargin = (inside: readonly VennCircle[], x: number, y: number) => {
  let margin = Infinity;
  for (const c of inside)
    margin = Math.min(margin, c.r - Math.hypot(x - c.x, y - c.y));
  return margin;
};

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
  return bestGridPoint(x0, x1, y0, y1, 0, (x, y) => {
    let margin = insideMargin(inside, x, y);
    for (const c of outside)
      margin = Math.min(margin, Math.hypot(x - c.x, y - c.y) - c.r);
    return margin;
  });
}

/**
 * 배치에 공통 영역이 없는 교집합 (넓이 근사로는 셋 이상이 한 곳에서 만나지 않을 수 있다) 의 자리 — 그 원들 모두에
 * 가장 가까운 점 (원 안쪽 여유의 최솟값이 가장 큰 격자 점 — 음수여도). 값을 버리지 않고 그 자리에 둔다.
 */
export function vennNearestCentre(inside: readonly VennCircle[]): {
  x: number;
  y: number;
} {
  const x0 = Math.min(...inside.map((c) => c.x - c.r));
  const x1 = Math.max(...inside.map((c) => c.x + c.r));
  const y0 = Math.min(...inside.map((c) => c.y - c.r));
  const y1 = Math.max(...inside.map((c) => c.y + c.r));
  const best = bestGridPoint(x0, x1, y0, y1, -Infinity, (x, y) =>
    insideMargin(inside, x, y),
  );
  return best
    ? { x: best.x, y: best.y }
    : { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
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
  // 표기 정규화 — 이름을 정렬한 key 로 영역을 하나로 묶는다 (값 · 행 합침). 집합 · 영역 순서 = 처음 본 순서
  //   (Map · Set 이 지킨다).
  const areaByKey = new Map<string, VennArea>();
  const setIndex = new Set<string>();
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
    for (const s of names) setIndex.add(s);
    const k = setsKey(names);
    const prev = areaByKey.get(k);
    if (prev) {
      prev.value += value;
      prev.rows.push(i);
    } else areaByKey.set(k, { rows: [i], sets: names, value });
  });
  const sets = [...setIndex];
  const areas = [...areaByKey.values()];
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
  const shownSet = new Set(shown);
  const kept = areas.filter((a) => a.sets.every((s) => shownSet.has(s)));
  const size = new Map<string, number>();
  const pairs = new Map<string, number>();
  for (const a of kept) {
    if (a.sets.length === 1) size.set(a.sets[0], a.value);
    if (a.sets.length === 2) pairs.set(setsKey(a.sets), a.value);
  }
  // 셋 이상의 교집합은 그 안의 모든 두 집합 교집합이 적어도 그 크기라는 뜻 (venn.js 의 크기는 포함 크기) — 두 집합
  //   행이 없거나 더 작으면 그 값으로 올린다 (A|B|C 한 행이 서로 닿기만 하는 원 셋이 되던 것 — Codex 판독).
  for (const a of kept) {
    if (a.sets.length < 3) continue;
    for (let i = 0; i < a.sets.length; i++)
      for (let j = i + 1; j < a.sets.length; j++) {
        const k = setsKey([a.sets[i], a.sets[j]]);
        pairs.set(k, Math.max(pairs.get(k) ?? 0, a.value));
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

/** 영역 글자 줄 수 상한 (집합 이름 「A | B | C」 의 줄바꿈). */
export const VENN_LABEL_LINES = 3;

/**
 * 영역 글자 — 값 · 고정 배치는 한 줄, 비례 배치의 집합 이름은 폭 `width` 안에서 이름 사이 줄바꿈 (reaviz `VennLabel` `wrap`
 * — `wrapText` 의 폭 = 그 영역 첫 원의 반지름. 고정 배치는 원이 없어 reaviz 도 한 줄). reaviz 는 공백마다 끊어 「|」 가
 * 혼자 한 줄이 될 수 있다 — 우리는 「|」 를 앞 이름 끝에 붙인다. 넘치는 마지막 줄은 말줄임. 줄들의 가운데가 (x, y).
 */
export function vennLabelMarks(
  x: number,
  y: number,
  parts: readonly string[],
  width: number,
  fontSize: number,
  wrap: boolean,
): TextMark[] {
  const tokens = parts.map((p, k) => (k < parts.length - 1 ? `${p} |` : p));
  let lines: string[];
  if (!wrap) lines = [tokens.join(" ")];
  else {
    lines = [];
    let k = 0;
    while (k < tokens.length && lines.length < VENN_LABEL_LINES) {
      let line = tokens[k++];
      if (lines.length + 1 === VENN_LABEL_LINES) {
        line = [line, ...tokens.slice(k)].join(" ");
        k = tokens.length;
      } else
        while (
          k < tokens.length &&
          approxTextWidth(`${line} ${tokens[k]}`, fontSize) <= width
        )
          line += ` ${tokens[k++]}`;
      const fitted = fitText(line, width, fontSize);
      if (!fitted) break;
      lines.push(fitted);
    }
  }
  const lineH = fontSize * 1.2;
  return lines.map((line, k) => ({
    kind: "text" as const,
    x: r2(x),
    y: r2(y + (k - (lines.length - 1) / 2) * lineH),
    text: line,
    anchor: "middle" as const,
    baseline: "middle" as const,
    role: "value" as const,
  }));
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
  if (props.vennLayout === "fixed") return vennFixedScene(ctx, model);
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
  // reaviz `VennArc` 의 `mask` (빗금) · `glow` → `fillPattern` · `glow` (4단계 D4b — bubble 과 같은 키).
  const effects = {
    ...(isChartMarkPattern(props.fillPattern)
      ? { fillPattern: props.fillPattern }
      : {}),
    ...(props.glow === true ? { glow: true } : {}),
  };
  const circleMarks: (Mark & { kind: "path" })[] = [];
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
    const mark: Mark & { kind: "path" } = {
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
      ...effects,
    };
    marks.push(mark);
    circleMarks[i] = mark;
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
  // 영역마다 값 — 그 영역 가운데 (`VennLabel`). 히트 = 집합은 원, 교집합은 글자 둘레의 작은 원. 히트 판정은 채운
  //   모양이 겹치면 뒤 대상이 이기므로 교집합을 집합 뒤에 (집합 수가 많은 영역일수록 뒤) 싣는다 — 교집합 값 위를
  //   가리키면 그 교집합 툴팁 (Codex 판독 2026-12-01).
  const labels = props.showValueLabels !== false;
  // reaviz `VennLabel` `labelType` (key = 집합 이름 「A | B」 · value = 크기) · `showAll` (작은 영역에도 글자 —
  //   우리 판정은 글자 자리의 여유 ≥ 글자 반 크기) → `vennLabel` · `displayAllLabels` (4단계 D4b).
  const byName = props.vennLabel === "sets";
  const showAll = props.displayAllLabels === true;
  const valueTexts: { mark: TextMark; sets: readonly string[] }[] = [];
  /** 대상 id → 그 대상이 가리키는 영역들의 집합 이름 (같은 자리로 합친 교집합은 여럿). */
  const setsOf = new Map<string, (readonly string[])[]>();
  const areaTargets: { order: number; target: ChartTarget }[] = [];
  let approximate = 0;
  // 영역마다 글자 자리 먼저 — 교집합 히트 원이 다른 영역의 글자 자리를 덮지 않게 반지름을 가장 가까운 다른 자리까지
  //   거리의 반으로 줄인다 (덮으면 뒤 대상이 이겨 「2」 위에서 「1」 의 툴팁이 떴다 — Codex 수리 검증 2026-12-01).
  const insides = model.areas.map((area) =>
    circles.filter((c) => area.sets.includes(c.set)),
  );
  const centres = model.areas.map((area, a) => {
    const inside = insides[a];
    const outside = circles.filter((c) => !area.sets.includes(c.set));
    const centre = vennTextCentre(inside, outside);
    // 배치에 공통 영역이 없는 교집합 (`A|B|C` 가 쌍 겹침보다 작으면 세 원이 한 곳에서 만나지 않을 수 있다) — 값을
    //   버리지 않고 그 원들에 가장 가까운 자리에 값 · 툴팁을 두고 진단한다.
    if (centre === null && area.sets.length >= 2 && inside.length >= 2) {
      approximate++;
      return { ...vennNearestCentre(inside), margin: fontSize };
    }
    return centre;
  });
  const roomOf = (a: number): number => {
    const own = centres[a]!;
    let room = Infinity;
    centres.forEach((other, b) => {
      if (b === a || !other) return;
      const d = Math.hypot(other.x - own.x, other.y - own.y);
      // 같은 자리 (반 px 안) 의 교집합은 한 대상으로 합친다 (아래) — 반지름을 0 으로 만들지 않는다.
      if (d >= COINCIDENT) room = Math.min(room, d / 2);
    });
    return room;
  };
  // 같은 자리에 놓인 교집합 대상 — 툴팁 하나에 두 영역의 값을 함께 (둘 다 반지름 0 이 되어 어느 쪽도 잡히지 않던 것).
  const placed: ChartTarget[] = [];
  model.areas.forEach((area, a) => {
    const inside = insides[a];
    const centre = centres[a];
    const text = input.formatValue(area.value);
    if (labels && centre && (showAll || centre.margin >= fontSize * 0.5)) {
      const lines = vennLabelMarks(
        centre.x,
        centre.y,
        byName ? area.sets : [text],
        inside[0]?.r ?? fontSize * 4,
        fontSize,
        byName,
      );
      texts.push(...lines);
      for (const mark of lines) valueTexts.push({ mark, sets: area.sets });
    }
    const single = area.sets.length === 1 ? circles.indexOf(inside[0]) : -1;
    if (single >= 0) setsOf.set(`set-${single}`, [area.sets]);
    if (single >= 0)
      areaTargets.push({
        order: area.sets.length,
        target: {
          id: `set-${single}`,
          x: r2(inside[0].x),
          y: r2(inside[0].y - inside[0].r),
          path: circlePath(inside[0].x, inside[0].y, inside[0].r),
          rows: area.rows,
          title: area.sets[0],
          entries: [{ label: "Value", text, series: single % palette }],
        },
      });
    else if (centre) {
      // 하한 없음 — 다른 값 자리가 아주 가까우면 (1.57 px) 반지름도 그 반 아래로 (하한 2 px 가 다시 덮었다 — Codex).
      //   반올림이 거리의 반을 넘지 않게 내림.
      const reach =
        Math.floor(
          Math.min(
            Math.max(6, Math.min(centre.margin, fontSize * 1.5)),
            roomOf(a),
          ) * 100,
        ) / 100;
      const title = area.sets.join(" ∩ ");
      const same = placed.find(
        (t) => Math.hypot(t.x - centre.x, t.y - centre.y) < COINCIDENT,
      );
      if (same) {
        const prior =
          same.entries.length === 1 && same.entries[0].label === "Value"
            ? [{ label: same.title, text: same.entries[0].text }]
            : same.entries;
        same.entries = [...prior, { label: title, text }];
        same.title = `${same.title} · ${title}`;
        same.rows = [...same.rows, ...area.rows];
        setsOf.get(same.id)?.push(area.sets);
        return;
      }
      const target: ChartTarget = {
        id: `area-${a}`,
        x: r2(centre.x),
        y: r2(centre.y),
        path: circlePath(centre.x, centre.y, reach),
        rows: area.rows,
        title,
        entries: [{ label: "Value", text }],
      };
      placed.push(target);
      setsOf.set(target.id, [area.sets]);
      areaTargets.push({ order: area.sets.length, target });
    }
  });
  if (approximate > 0)
    input.warning(
      "venn.areaApproximate",
      `${approximate} intersections have no shared region in the layout — their values sit nearest to their sets`,
      String(approximate),
    );
  // 안정 정렬 — 같은 집합 수는 행 순서 그대로.
  areaTargets.sort((p, q) => p.order - q.order);
  for (const t of areaTargets) targets.push(t.target);
  // hover 때 나머지 흐리기 (reaviz `VennSeries` — 가리킨 영역의 key 를 품은 영역만 남고 나머지는 `inactiveStyle`,
  //   4단계 D4b). 원은 그 집합이 든 대상 (집합 · 교집합) 을 가리킬 때 남는다 — reaviz 는 영역 조각이라 교집합을
  //   가리키면 두 집합의 나머지 조각이 흐리지만, 우리 원은 교집합을 덮고 있어 흐리면 교집합이 사라진다. 영역 글자는
  //   가리킨 대상의 집합을 모두 품을 때 남는다 (reaviz key `indexOf`).
  circles.forEach((c, i) => {
    const mark = circleMarks[i];
    if (!mark) return;
    mark.focus = [...setsOf]
      .filter(([, groups]) => groups.some((g) => g.includes(c.set)))
      .map(([id]) => id);
  });
  for (const { mark, sets } of valueTexts)
    mark.focus = [...setsOf]
      .filter(([, groups]) =>
        groups.some((g) => g.every((x) => sets.includes(x))),
      )
      .map(([id]) => id);
  return sceneOf(ctx, { marks: [...marks, ...texts], targets });
}

/** 고정 틀로 그릴 수 있는 집합 수 (reaviz `starEuler` 의 `venn1 ~ 5`). */
export const VENN_FIXED_MAX_SETS = 5;

/** 틀 집합 하나의 path — 원 또는 회전한 타원 (SVG `A` 두 번). */
export function vennShapePath(s: {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rotation: number;
}): string {
  const a = (s.rotation * Math.PI) / 180;
  const ux = Math.cos(a) * s.rx;
  const uy = Math.sin(a) * s.rx;
  const p0 = `${r2(s.cx + ux)} ${r2(s.cy + uy)}`;
  const p1 = `${r2(s.cx - ux)} ${r2(s.cy - uy)}`;
  const arc = `A ${r2(s.rx)} ${r2(s.ry)} ${s.rotation} 1 0`;
  return `M ${p0} ${arc} ${p1} ${arc} ${p0} Z`;
}

/**
 * 고정 모양 배치 (reaviz `VennDiagram` `type: "starEuler"` — `starEulerLayout`, 4단계 D4b). 집합 = 크기 큰 순 (reaviz
 * `buildData` — 혼자인 행의 크기, 없으면 우리 `size` 의 대신 값), 틀 = 집합 수의 원 · 타원 (상자에 맞춰 가운데), 영역 값 =
 * 같은 집합의 행 (없으면 0). 영역 글자는 「큰 호가 있는 영역」 만 (reaviz `VennLabel` — `showAll` 이면 전부). reaviz 는
 * 영역 조각을 영역마다 다른 색으로 칠하고, 우리는 집합 모양을 집합 색으로 반투명하게 겹친다 (비례 배치와 같은 그림 규칙).
 */
function vennFixedScene(ctx: CategoryContext, model: VennModel) {
  const { input, props } = ctx;
  const { outer, fontSize } = ctx.frame;
  const sets = model.sets
    .map((set, i) => ({ set, i, size: model.size.get(set) ?? 0 }))
    .sort((a, b) => b.size - a.size || a.i - b.i)
    .map((x) => x.set);
  if (sets.length > VENN_FIXED_MAX_SETS)
    input.warning(
      "budget.tooManySeries",
      `the fixed layout draws only the ${VENN_FIXED_MAX_SETS} largest sets (${sets.length})`,
      String(sets.length),
    );
  const shown = sets.slice(0, VENN_FIXED_MAX_SETS);
  const shape = VENN_SHAPES[shown.length - 1];
  const [bx, by, bw, bh] = shape.bb;
  const f = Math.min(outer.w / bw, outer.h / bh);
  if (!(f > 0)) return sceneOf(ctx, { marks: [] });
  const ox = outer.x + (outer.w - f * bw) / 2 - f * bx;
  const oy = outer.y + (outer.h - f * bh) / 2 - f * by;
  const mx = (v: number) => ox + f * v;
  const my = (v: number) => oy + f * v;
  const geom = (c: VennShapeSet) => ({
    cx: mx(c.cx),
    cy: my(c.cy),
    rx: (c.r ?? c.rx ?? 0) * f,
    ry: (c.r ?? c.ry ?? 0) * f,
    rotation: c.r !== undefined ? 0 : (c.rotation ?? 0),
  });
  const areaOf = new Map(model.areas.map((a) => [setsKey(a.sets), a]));
  const palette = Math.max(1, ctx.metrics.seriesCount);
  const effects = {
    ...(isChartMarkPattern(props.fillPattern)
      ? { fillPattern: props.fillPattern }
      : {}),
    ...(props.glow === true ? { glow: true } : {}),
  };
  const marks: Mark[] = [];
  const texts: TextMark[] = [];
  const targets: ChartTarget[] = [];
  const setMarks: (Mark & { kind: "path" })[] = [];
  shape.sets.forEach((c, i) => {
    const g = geom(c);
    const color = i % palette;
    const d = vennShapePath(g);
    const reach = Math.max(g.rx, g.ry);
    const mark: Mark & { kind: "path" } = {
      kind: "path",
      brighten: [`set-${i}`],
      d,
      bbox: {
        x: r2(g.cx - reach),
        y: r2(g.cy - reach),
        w: r2(reach * 2),
        h: r2(reach * 2),
      },
      fillSeries: color,
      fillGradient: {
        x1: r2(g.cx),
        y1: r2(g.cy + reach),
        x2: r2(g.cx),
        y2: r2(g.cy - reach),
        stops: [
          { offset: 0, opacity: r2(0.3 * VENN_OPACITY) },
          { offset: 0.8, opacity: VENN_OPACITY },
        ],
      },
      strokeSeries: color,
      strokeWidth: VENN_STROKE,
      colorKey: color,
      ...effects,
    };
    marks.push(mark);
    setMarks.push(mark);
    // 집합 이름 (reaviz `VennOuterLabel` — 틀의 글자 자리 · 정렬).
    texts.push({
      kind: "text",
      x: r2(mx(c.text[0])),
      y: r2(my(c.text[1])),
      text: shown[i],
      anchor: c.align,
      baseline:
        c.verticalAlign === "top"
          ? "top"
          : c.verticalAlign === "bottom"
            ? "bottom"
            : "middle",
      role: "legend",
      colorKey: color,
    });
  });
  const labels = props.showValueLabels !== false;
  const byName = props.vennLabel === "sets";
  const showAll = props.displayAllLabels === true;
  const points = shape.intersections.map((a) => ({
    x: mx(a.text[0]),
    y: my(a.text[1]),
  }));
  const valueTexts: { mark: TextMark; sets: readonly number[] }[] = [];
  const areaTargets: { order: number; target: ChartTarget }[] = [];
  shape.intersections.forEach((region, k) => {
    const names = region.sets.map((n) => shown[n]);
    const area = areaOf.get(setsKey(names));
    const value = area?.value ?? 0;
    const text = input.formatValue(value);
    const at = points[k];
    let room = fontSize * 1.5;
    points.forEach((o, j) => {
      if (j !== k)
        room = Math.min(room, Math.hypot(o.x - at.x, o.y - at.y) / 2);
    });
    if (labels && (showAll || region.large)) {
      const lines = vennLabelMarks(
        at.x,
        at.y,
        byName ? names : [text],
        Infinity,
        fontSize,
        false,
      );
      texts.push(...lines);
      for (const mark of lines) valueTexts.push({ mark, sets: region.sets });
    }
    const single = region.sets.length === 1 ? region.sets[0] : -1;
    const g = single >= 0 ? geom(shape.sets[single]) : null;
    areaTargets.push({
      order: region.sets.length,
      target: {
        id: single >= 0 ? `set-${single}` : `area-${k}`,
        x: r2(at.x),
        y: r2(at.y),
        path: g
          ? vennShapePath(g)
          : circlePath(at.x, at.y, Math.floor(room * 100) / 100),
        rows: area?.rows ?? [],
        title: names.join(" ∩ "),
        entries: [
          {
            label: "Value",
            text,
            ...(single >= 0 ? { series: single % palette } : {}),
          },
        ],
      },
    });
  });
  areaTargets.sort((p, q) => p.order - q.order);
  for (const t of areaTargets) targets.push(t.target);
  // hover 흐리기 — 비례 배치와 같은 규칙 (집합 모양은 그 집합이 든 대상, 영역 글자는 가리킨 집합을 모두 품을 때).
  const regionSets = new Map(
    shape.intersections.map((r, k) => [
      r.sets.length === 1 ? `set-${r.sets[0]}` : `area-${k}`,
      r.sets,
    ]),
  );
  setMarks.forEach((mark, i) => {
    mark.focus = [...regionSets]
      .filter(([, s]) => s.includes(i))
      .map(([id]) => id);
  });
  for (const { mark, sets: own } of valueTexts)
    mark.focus = [...regionSets]
      .filter(([, s]) => s.every((x) => own.includes(x)))
      .map(([id]) => id);
  return sceneOf(ctx, { marks: [...marks, ...texts], targets });
}
