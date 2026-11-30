/**
 * 원형 (pie · donut) 바깥 이름표 — 조각 가운데 각도에서 원 밖으로 짧게 나간 뒤 (`PIE_LABEL_ELBOW`) 가로로
 * 꺾여 (`PIE_LABEL_RUN`) 좌우 글자 줄에 닿는다 (reaviz `PieArcLabel` 기본 — 사용자 결정 2026-11-30). 한쪽의
 * 글자는 세로로 겹치지 않게 민다. scene (`buildPieMarks`) 과 DOM (Recharts 원형 위 겹 그림) 이 같은 함수를 부른다.
 *
 * 이 모듈은 `scales.ts` (import 없음) 만 읽는다 — `budget.ts` 의 `polarGeometry` 가 상수를 읽어 순환을 피한다.
 */
import { labelWidthUpper, r2 } from "../scales";
import type { PathMark, Rect, TextMark } from "../types";

/** 원 밖으로 곧게 나가는 길이 px. */
export const PIE_LABEL_ELBOW = 8;
/** 꺾인 뒤 가로선의 최소 길이 px — 글자 줄은 원에서 `ELBOW + RUN` 떨어진다. */
export const PIE_LABEL_RUN = 12;
/** 가로선 끝 ↔ 글자 px. */
export const PIE_LABEL_TEXT_GAP = 4;
/** 이보다 작은 조각 (도) 은 이름표를 달지 않는다 (reaviz `labelVisible` — π / 30). */
export const PIE_LABEL_MIN_SWEEP = 6;

/**
 * 바깥 이름표가 있을 때의 원 반지름 — 위 · 아래는 꺾임 + 글자 반 줄을 남기고, 좌우는 상자 폭의 1/3 (reaviz
 * `calculateRadius` 의 `minDimension / 3` — 남는 1/6 씩이 선 · 글자 자리).
 */
export function pieLabeledRadius(plot: Rect, fontSize: number): number {
  return Math.max(
    0,
    Math.min(plot.h / 2 - PIE_LABEL_ELBOW - fontSize * 0.6, plot.w / 3),
  );
}

/** 위 · 아래 범례 쪽으로 원을 옮길 때 원 밖으로 나가는 이름표 높이 (`polarCenterY`). */
export function pieLabelOverhang(fontSize: number): number {
  return PIE_LABEL_ELBOW + fontSize * 0.6;
}

export interface PieLabelSlice {
  /** 조각 가운데 각도 (도 — 12 시 0, 시계 방향) */
  mid: number;
  sweep: number;
  text: string;
  /** 범례 흐리기 색 번호 (조각 색) — 이름표 선 · 글자에 그대로 싣는다. */
  colorKey?: number;
}

/** 각도 → 원 위의 점 (`polar.ts` `polarPoint` 와 같은 규약 — 12 시 0, 시계 방향). */
function at(cx: number, cy: number, r: number, deg: number): [number, number] {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

/** 폭 안에 들어가게 뒤를 잘라 `…` 를 붙인다 (한 글자도 안 들어가면 빈 문자열). */
function fitWidth(text: string, room: number, fontSize: number): string {
  if (labelWidthUpper(text, fontSize) <= room) return text;
  // 글자 묶음 (grapheme) 단위로 자른다 — 조합 이모지 · 한글 자모가 반으로 갈리지 않게.
  const chars = Array.from(
    new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text),
    (s) => s.segment,
  );
  for (let n = chars.length - 1; n > 0; n--) {
    const cut = `${chars.slice(0, n).join("")}…`;
    if (labelWidthUpper(cut, fontSize) <= room) return cut;
  }
  return "";
}

/**
 * 조각마다 이름표 하나 (작은 조각 · 빈 글자 · 자리가 없는 것은 뺀다). 반환 = 선 (`role: "grid"` — 격자선 색) 과
 * 글자 (`role: "value"`).
 */
export function pieOutsideLabels(input: {
  cx: number;
  cy: number;
  outer: number;
  plot: Rect;
  slices: readonly PieLabelSlice[];
  fontSize: number;
  /** 작은 조각에도 (`PIE_LABEL_MIN_SWEEP` 미만 — reaviz `displayAllLabels`). 자리가 없으면 여전히 뺀다. */
  allLabels?: boolean;
}): { leaders: PathMark[]; labels: TextMark[] } {
  const { cx, cy, outer, plot, slices, fontSize } = input;
  const minSweep = input.allLabels ? 0 : PIE_LABEL_MIN_SWEEP;
  const leaders: PathMark[] = [];
  const labels: TextMark[] = [];
  if (outer <= 0) return { leaders, labels };
  const lineH = fontSize * 1.3;
  const minY = plot.y + fontSize * 0.6;
  const maxY = plot.y + plot.h - fontSize * 0.6;
  type Item = { slice: PieLabelSlice; right: boolean; y: number };
  const sides: [Item[], Item[]] = [[], []];
  for (const slice of slices) {
    if (slice.text === "" || slice.sweep < minSweep) continue;
    const [x1, y1] = at(cx, cy, outer + PIE_LABEL_ELBOW, slice.mid);
    const right = x1 >= cx;
    sides[right ? 1 : 0].push({ slice, right, y: y1 });
  }
  for (const items of sides) {
    // 세로로 겹치지 않게 — 위에서 아래로 밀고, 아래 끝을 넘으면 아래에서 위로 다시 민다.
    items.sort((a, b) => a.y - b.y);
    for (let i = 0; i < items.length; i++) {
      const floor = i === 0 ? minY : items[i - 1].y + lineH;
      items[i].y = Math.max(items[i].y, floor);
    }
    for (let i = items.length - 1; i >= 0; i--) {
      const ceil = i === items.length - 1 ? maxY : items[i + 1].y - lineH;
      items[i].y = Math.min(items[i].y, ceil);
    }
    let lastY = -Infinity;
    for (const item of items) {
      // 다 밀어도 자리가 없으면 (조각이 너무 많다) 그 이름표는 뺀다.
      if (item.y < minY - 0.01 || item.y - lastY < lineH - 0.01) continue;
      const sign = item.right ? 1 : -1;
      const [x0, y0] = at(cx, cy, outer, item.slice.mid);
      const [x1, y1] = at(cx, cy, outer + PIE_LABEL_ELBOW, item.slice.mid);
      const xEnd = cx + sign * (outer + PIE_LABEL_ELBOW + PIE_LABEL_RUN);
      const tx = xEnd + sign * PIE_LABEL_TEXT_GAP;
      const room = item.right ? plot.x + plot.w - tx : tx - plot.x;
      const text = fitWidth(item.slice.text, room, fontSize);
      if (text === "") continue;
      lastY = item.y;
      // 꺾인 점 — 밀린 글자 높이로 가로선이 나간다 (밀리지 않으면 x1 · y1 그대로).
      const kneeX =
        Math.abs(item.y - y1) < 0.01
          ? x1
          : x1 + sign * Math.min(PIE_LABEL_RUN / 2, Math.abs(xEnd - x1) / 2);
      const pts: [number, number][] = [
        [x0, y0],
        [x1, y1],
        [kneeX, item.y],
        [xEnd, item.y],
      ];
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      const bx = Math.min(...xs);
      const by = Math.min(...ys);
      leaders.push({
        kind: "path",
        d: pts
          .map(([x, y], i) => `${i === 0 ? "M" : "L"} ${r2(x)} ${r2(y)}`)
          .join(" "),
        bbox: {
          x: r2(bx),
          y: r2(by),
          w: r2(Math.max(...xs) - bx),
          h: r2(Math.max(...ys) - by),
        },
        role: "grid",
        strokeWidth: 1,
        ...(item.slice.colorKey !== undefined
          ? { colorKey: item.slice.colorKey }
          : {}),
      });
      labels.push({
        kind: "text",
        x: r2(tx),
        y: r2(item.y),
        text,
        anchor: item.right ? "start" : "end",
        baseline: "middle",
        role: "value",
        ...(item.slice.colorKey !== undefined
          ? { colorKey: item.slice.colorKey }
          : {}),
      });
    }
  }
  return { leaders, labels };
}
