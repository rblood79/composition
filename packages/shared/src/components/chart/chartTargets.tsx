/**
 * ADR-327 Phase 2 — Chart 의 hover · 키보드 대상 하나의 모델 (Decision 2 · breakdown §3.1). 두 DOM host (family 의
 * `FamilySceneHost` · 기존 7 종류의 `RechartsChart`) 가 scene 의 `targets` 를 같은 판정 · 같은 키 · 같은 툴팁으로 다룬다 —
 * Recharts 의 `Tooltip` · `accessibilityLayer` 는 쓰지 않는다 (가리키는 대상이 둘이 되지 않게 — R1).
 */
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type {
  CSSProperties,
  FocusEvent,
  KeyboardEvent,
  PointerEvent,
  ReactNode,
} from "react";
import {
  chartOptionIndex,
  chartOptions,
  type ChartSize,
  type ChartTarget,
} from "@composition/rendering";
import {
  chartClearSelection,
  chartPress,
  type ChartSelectionMode,
  type ChartSelectionState,
} from "./chartSelection";
import type { ChartRefind } from "./source/chartSource";
import { paintVar, seriesVar } from "./svgDecorations";
import { chartPointerPosition, ChartTooltip } from "./chartInteraction";
import { useTouchPoint } from "./useTouchPoint";

/** 채운 모양 히트 (`ChartTarget.path`) — path data 마다 `Path2D` 하나, 판정은 2D context 의 `isPointInPath`. */
const hitPaths = new Map<string, Path2D>();
let hitContext: CanvasRenderingContext2D | null | undefined;
/** `d` 안 (채운 모양). */
function insidePath(d: string, x: number, y: number): boolean {
  if (hitContext === undefined)
    hitContext = document.createElement("canvas").getContext("2d");
  if (!hitContext) return false;
  let path = hitPaths.get(d);
  if (!path) {
    if (hitPaths.size > 2000) hitPaths.clear();
    path = new Path2D(d);
    hitPaths.set(d, path);
  }
  return hitContext.isPointInPath(path, x, y);
}

/** 선 대상 (`stroke`) 의 선분 — path data (`M` · `L` 만 — slope · parallel) 마다 한 번 푼다. `[x1, y1, x2, y2, …]`. */
const hitSegments = new Map<string, number[]>();
function lineDistance(d: string, x: number, y: number): number {
  let segs = hitSegments.get(d);
  if (!segs) {
    if (hitSegments.size > 2000) hitSegments.clear();
    segs = [];
    let px = NaN;
    let py = NaN;
    for (const m of d.matchAll(/([ML])\s*(-?[\d.]+)[ ,]\s*(-?[\d.]+)/g)) {
      const nx = Number(m[2]);
      const ny = Number(m[3]);
      if (m[1] === "L" && Number.isFinite(px)) segs.push(px, py, nx, ny);
      px = nx;
      py = ny;
    }
    hitSegments.set(d, segs);
  }
  let best = Infinity;
  for (let k = 0; k < segs.length; k += 4) {
    const [ax, ay, bx, by] = [segs[k], segs[k + 1], segs[k + 2], segs[k + 3]];
    const dx = bx - ax;
    const dy = by - ay;
    const len = dx * dx + dy * dy;
    const t =
      len > 0
        ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len))
        : 0;
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}

/** 선 대상의 양 끝 (첫 점 · 마지막 점) 까지 가까운 거리. */
function lineEndDistance(d: string, x: number, y: number): number {
  lineDistance(d, x, y);
  const segs = hitSegments.get(d)!;
  if (segs.length === 0) return Infinity;
  const n = segs.length;
  return Math.min(
    Math.hypot(x - segs[0], y - segs[1]),
    Math.hypot(x - segs[n - 2], y - segs[n - 1]),
  );
}

/**
 * 포인터 자리의 대상 — 화면에 보이는 그림이 맞는다 (사용자 2026-12-01):
 * - 채운 모양 · 고리 · 상자 안이면 그 대상 (겹치면 뒤 대상 — 위에 그린 것).
 * - 선 (`stroke`): 그린 굵기 · 끝 점 (`dotR` — slope) 안인 선이 있으면 그중 위에 그린 선 (`z`), 없으면 판정 굵기
 *   안에서 가장 가까운 선.
 *   거의 포갠 두 선 · 교차점에서 뒤 대상이 이기던 것 (Codex 판독) 을 닫는다.
 * - 점: 그린 반지름 (`dotR`) 안인 점이 있으면 그중 위에 그린 점 (겹친 beeswarm), 없으면 가장 가까운 기준점.
 */
export function hitChartTarget(
  targets: readonly ChartTarget[],
  x: number,
  y: number,
): number {
  const covered = hitLayerMark(targets, x, y);
  if (covered >= 0) return covered;
  let best = -1;
  let bestDistance = Infinity;
  let line = -1;
  let lineCover = false;
  let lineZ = -Infinity;
  let lineDist = Infinity;
  let dot = -1;
  let dotZ = -Infinity;
  targets.forEach((target, i) => {
    if (target.path !== undefined && target.stroke !== undefined) {
      const dist = lineDistance(target.path, x, y);
      if (dist > target.stroke / 2) return;
      const z = target.z ?? i;
      // 그린 선 굵기 안, 또는 양 끝 점 (`dotR` — slope) 안이면 이 선의 그림이 포인터를 덮는다.
      const cover =
        dist <= (target.strokeWidth ?? 0) / 2 ||
        (target.dotR !== undefined &&
          lineEndDistance(target.path, x, y) <= target.dotR);
      const wins = cover
        ? !lineCover || z >= lineZ
        : !lineCover && (dist < lineDist || (dist === lineDist && z >= lineZ));
      if (wins) {
        line = i;
        lineCover = cover;
        lineZ = z;
        lineDist = dist;
      }
      return;
    }
    if (target.path !== undefined) {
      // 채운 모양 안 (sankey 흐름 띠) — 뒤에 오는 대상 (노드 사각형) 이 겹치면 그쪽이 이긴다.
      if (insidePath(target.path, x, y)) {
        best = i;
        bestDistance = -1;
      }
      return;
    }
    if (target.arc) {
      // 고리 조각 안 (반지름 · 각도 — 12 시 = 0, 시계 방향). 12 시 앞에서 시작하는 호 (gauge 시작 −120°) 는
      //   음수 각도라 한 바퀴 뺀 각도도 본다. 누적 pie 는 같은 범주의 다른 고리 조각 (`arcs`) 도 이 대상이다.
      const tau = Math.PI * 2;
      const inArc = ({
        cx,
        cy,
        r0,
        r1,
        a0,
        a1,
      }: NonNullable<ChartTarget["arc"]>) => {
        const d = Math.hypot(x - cx, y - cy);
        const a = (Math.atan2(x - cx, cy - y) + tau) % tau;
        const within = (v: number) => v >= a0 && v <= a1;
        // (ADR-327 Phase 2 — a radar sector past 12 o'clock ends above one turn: the angle a turn up too.)
        return (
          d >= r0 &&
          d <= r1 &&
          (within(a) || within(a - tau) || within(a + tau))
        );
      };
      if (inArc(target.arc) || (target.arcs ?? []).some(inArc)) {
        best = i;
        bestDistance = -1;
      }
      return;
    }
    if (target.rect) {
      const { rect } = target;
      if (
        x >= rect.x &&
        x <= rect.x + rect.w &&
        y >= rect.y &&
        y <= rect.y + rect.h
      ) {
        best = i;
        bestDistance = -1;
      }
      return;
    }
    if (bestDistance < 0) return;
    const distance = Math.hypot(target.x - x, target.y - y);
    if (target.dotR !== undefined && distance <= target.dotR) {
      const z = target.z ?? i;
      if (z >= dotZ) {
        dot = i;
        dotZ = z;
      }
    }
    const reach = target.reach ?? (target.r ?? 0) + 12;
    if (distance <= reach && distance < bestDistance) {
      best = i;
      bestDistance = distance;
    }
  });
  if (bestDistance < 0) return best;
  if (line >= 0) return line;
  if (dot >= 0) return dot;
  return best;
}

/** 고리 조각 안인가 (반지름 · 각도 — 12 시 = 0, 시계 방향. 한 바퀴 앞뒤 각도도 본다). */
function insideArc(
  arc: NonNullable<ChartTarget["arc"]>,
  x: number,
  y: number,
): boolean {
  const tau = Math.PI * 2;
  const d = Math.hypot(x - arc.cx, y - arc.cy);
  const a = (Math.atan2(x - arc.cx, arc.cy - y) + tau) % tau;
  const within = (v: number) => v >= arc.a0 && v <= arc.a1;
  return (
    d >= arc.r0 &&
    d <= arc.r1 &&
    (within(a) || within(a - tau) || within(a + tau))
  );
}

/**
 * ADR-328 §6.1 — 레이어 조합 scene 의 hit: 포인터가 실제로 덮은 표식 (조립부가 `layer` 를 실은 점 대상 · 그리기 순서 `z` 를
 * 실은 부분) 중 `z` 가 가장 큰 것의 대상. 덮은 표식이 없으면 −1 — 범주 대상 (띠 · 부채꼴) · 가까운 대상의 기존 규칙으로
 * 간다. 레이어 없는 scene 에는 `layer` · 부분 `z` 가 없어 늘 −1 이다 (HC1 — 기존 규칙은 채운 모양에 들면 겹친 점을 보지 않는다).
 */
export function hitLayerMark(
  targets: readonly ChartTarget[],
  x: number,
  y: number,
): number {
  let top = -1;
  let topZ = -Infinity;
  for (let i = 0; i < targets.length; i++) {
    const target = targets[i]!;
    if (
      target.layer !== undefined &&
      target.dotR !== undefined &&
      Math.hypot(target.x - x, target.y - y) <= target.dotR
    ) {
      const z = target.z ?? i;
      if (z >= topZ) {
        top = i;
        topZ = z;
      }
    }
    for (const part of target.parts ?? []) {
      if (part.z === undefined || part.z < topZ) continue;
      const rect = part.rect;
      const over = rect
        ? x >= rect.x &&
          x <= rect.x + rect.w &&
          y >= rect.y &&
          y <= rect.y + rect.h
        : part.arc
          ? insideArc(part.arc, x, y)
          : part.x !== undefined &&
            part.y !== undefined &&
            part.r !== undefined &&
            Math.hypot(part.x - x, part.y - y) <= part.r;
      if (over) {
        top = i;
        topZ = part.z;
      }
    }
  }
  return top;
}

/**
 * 대상 안 부분 판정 (`ChartTarget.parts` — 막대 상자 · 고리 조각 · 점) — 없으면 −1. 점은 가장 가까운 점 (가리키기는 띠
 * 안 어디서나, 누르기는 그린 점 둘레만 — `pressSlop`).
 */
export function hitChartPart(
  target: ChartTarget,
  x: number,
  y: number,
  /** 누르기의 점 여유 — 있으면 점 부분은 그 점의 그린 반지름 (`part.r`) + 여유 안만. 없으면 (가리키기) 거리 무관. */
  pressSlop?: number,
): number {
  const parts = target.parts ?? [];
  const tau = Math.PI * 2;
  let near = -1;
  let nearDistance = Infinity;
  /** 포인터를 덮은 상자 · 조각 (뒤에서 처음 — 위에 그린 것). */
  let box = -1;
  for (let p = parts.length - 1; p >= 0; p--) {
    const part = parts[p]!;
    if (part.rect) {
      const r = part.rect;
      if (box < 0 && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)
        box = p;
      continue;
    }
    if (part.arc) {
      const { cx, cy, r0, r1, a0, a1 } = part.arc;
      const d = Math.hypot(x - cx, y - cy);
      const a = (Math.atan2(x - cx, cy - y) + tau) % tau;
      const within = (v: number) => v >= a0 && v <= a1;
      if (
        box < 0 &&
        d >= r0 &&
        d <= r1 &&
        (within(a) || within(a - tau) || within(a + tau))
      )
        box = p;
      continue;
    }
    if (part.x !== undefined && part.y !== undefined) {
      const d = Math.hypot(part.x - x, part.y - y);
      const reach =
        pressSlop === undefined ? Infinity : (part.r ?? 0) + pressSlop;
      if (d <= reach && d < nearDistance) {
        near = p;
        nearDistance = d;
      }
    }
  }
  if (box < 0) return near;
  // ADR-328 §6.1 — 상자 위에 그린 점 (레이어 — 그리기 순서 `z` 를 실었다) 을 덮었으면 그 점이다 (판독 H1 2026-12-03:
  //   막대 안에 놓인 선 레이어의 점을 눌러도 막대가 골라졌다). `z` 없는 부분 (레이어 없는 Chart) 은 그대로 상자.
  //   상자 안에서는 점의 둘레를 그린 반지름 + 4px 로 좁힌다 — 누르기의 12px 여유를 그대로 쓰면 낮은 막대는 몸통
  //   대부분이 점으로 넘어가 막대를 고를 수 없다 (수리 검증 M-1).
  const dot = near < 0 ? undefined : parts[near]!;
  return dot?.z !== undefined &&
    dot.z > (parts[box]!.z ?? -Infinity) &&
    nearDistance <= (dot.r ?? 0) + 4
    ? near
    : box;
}

/** 부분이 모두 점인 대상인가 (선 · 면의 범주 대상 · 날짜로 묶은 산점도 — 막대 상자 · 조각 부분이 없다). */
const pointParts = (target: ChartTarget): boolean =>
  (target.parts?.length ?? 0) > 0 &&
  target.parts!.every(
    (part) =>
      part.x !== undefined && part.y !== undefined && !part.rect && !part.arc,
  );

/**
 * 누른 점 — 점 부분만 가진 모든 대상에서 고른다 (그린 반지름 + `slop` 안, 없으면 null): 포인터를 덮은 점이 먼저 (크기 점
 * 옆의 작은 점이 큰 점의 몸통을 뺏지 않는다), 그중 중심이 가장 가까운 점, 같으면 나중에 그린 점 — 겹친 점은 위에
 * 보이는 계열이다 (`hitChartPart` 와 같은 동률 규칙).
 *
 * 누르기를 가리킨 대상 (범주 기둥) 안에서만 찾으면 범주가 촘촘할 때 그린 점을 눌러도 이웃 기둥에 들어가 다른 범주의 점이
 * 골라지거나 버려진다 (기둥이 점보다 좁다 — 날짜 120 개의 480px 차트는 기둥 3.5px · 점 지름 8px). 가리키기는 기둥
 * 그대로다 — 툴팁 단위는 범주다.
 */
export function hitChartPointPart(
  targets: readonly ChartTarget[],
  x: number,
  y: number,
  slop: number,
): { target: number; part: number } | null {
  let found: { target: number; part: number } | null = null;
  let nearest = Infinity;
  let covered = false;
  targets.forEach((target, t) => {
    if (!pointParts(target)) return;
    target.parts!.forEach((part, p) => {
      const d = Math.hypot(part.x! - x, part.y! - y);
      const r = part.r ?? 0;
      if (d > r + slop) return;
      const over = d <= r;
      if (over === covered ? d <= nearest : over) {
        nearest = d;
        covered = over;
        found = { target: t, part: p };
      }
    });
  });
  return found;
}

/**
 * 부분의 활성점 자리 (`ChartTarget.points` 의 index) — 없으면 null. 부분이 제 줄을 실었으면 (날짜로 묶은 산점도 — 부분 ·
 * 줄 · 점이 같은 순서로 쌓였다) 그 자리, 아니면 같은 계열의 점 (선 · 면의 범주 대상 — 계열마다 점 하나).
 */
export function chartPartPoint(
  target: ChartTarget | null,
  part: number | null,
): number | null {
  const own = part === null ? undefined : target?.parts?.[part];
  const points = target?.points;
  if (!own || !points) return null;
  const at =
    own.entry !== undefined
      ? own.entry
      : points.findIndex((point) => point.si === own.series);
  return at >= 0 && at < points.length ? at : null;
}

/**
 * ADR-327 Phase 3 — 선택 · 실행을 켠 Chart (사용자 결정 4 = listbox · 한 줄 순서). 상태는 Chart 컴포넌트가 가진다 (실행 값
 * 또는 기본값 — RAC 처럼 제어 · 비제어 둘 다), 이 hook 은 누르기 · 키를 RAC 규칙 (`chartSelection.ts`) 으로 바꿔 알린다.
 */
export interface ChartTargetSelection {
  mode: ChartSelectionMode;
  selected: ReadonlySet<string> | "all";
  disallowEmptySelection: boolean;
  onChange: (keys: Set<string>) => void;
  /** `onAction` 이 있는 Chart. */
  onAction?: (key: string) => void;
  /** Space 도 실행이다 (드릴다운 — 고를 것이 없는 그림에서 누르기 · Enter · Space 가 같다). */
  space?: boolean;
  /** 대상 하나 형태의 실행 key (`chartWholeActionKey`) — key 없는 option 이 실행만 받는다. */
  wholeActionKey?: string;
}

/** 가리킨 option 하나 (ADR-352 Phase 0R) — 자리 · 그때의 대상 · 정한 입력. */
interface ChartHeld {
  at: number;
  token: string;
  by: "pointer" | "keys";
}

/** 고정 (ADR-352 Phase 2 — `tooltipPin`) — 상세 chunk 의 버튼 · 대화상자가 쓴다. */
export interface ChartPin {
  target: ChartTarget | null;
  /** 고정한 대상이 사라져 닫혔다 — 다음 고정 때 지운다. */
  lost: boolean;
  /** 마지막으로 가리킨 대상 (없으면 첫 대상) 을 고정한다. */
  open: () => void;
  close: () => void;
}

/** 고정한 대상의 신원 (`pinOf`). */
interface ChartPinned {
  name: string;
  /** 고정할 때 같은 이름이 둘 이상이었다 (이름 없는 점들) — 그때의 값과, 값까지 같은 것들 가운데의 순번. */
  twin?: { text: string; nth: number };
  /** 그림에서 고정했다. */
  plot: boolean;
}

/** 대상의 이름 — 범주 이름 · 선택 key, 둘 다 없으면 제목과 줄 이름. 값은 이름이 아니다 (새로고침이 바꾼다). */
const pinName = (t: ChartTarget): string =>
  t.key !== undefined
    ? `k\n${t.layer ?? ""}\n${t.key}`
    : t.selectKey !== undefined
      ? `s\n${t.selectKey}`
      : `c\n${t.title}\n${t.entries.map((e) => e.label).join("\n")}`;
const pinText = (t: ChartTarget): string =>
  t.entries.map((e) => e.text).join("\n");

/**
 * 고정할 대상의 신원. 자리 (index · id) 로 기억하지 않는다 — 행이 끼어들면 같은 자리가 다른 대상이 된다. 이름이 하나뿐인
 * 대상은 이름만으로 따라가고 (값이 바뀌어도 남는다), 같은 이름이 여럿이면 값까지 같은 것만 같은 대상이다.
 */
function pinOf(
  targets: readonly ChartTarget[],
  at: number,
  plot: boolean,
): ChartPinned {
  const own = targets[at]!;
  const name = pinName(own);
  const same = targets.filter((t) => pinName(t) === name);
  if (same.length === 1) return { name, plot };
  const text = pinText(own);
  const nth = same.filter((t) => pinText(t) === text).indexOf(own);
  return { name, twin: { text, nth }, plot };
}

/** 지금 대상들 가운데 고정한 것의 자리 — 없으면 -1. */
function pinnedIndex(
  targets: readonly ChartTarget[],
  { name, twin }: ChartPinned,
): number {
  const found = targets.flatMap((t, i) =>
    pinName(t) === name && (!twin || pinText(t) === twin.text) ? [i] : [],
  );
  // (값까지 같은 점들은 내용으로 가를 수 없다 — 순번, 줄었으면 마지막 것.)
  if (twin) return found[Math.min(twin.nth, found.length - 1)] ?? -1;
  return found.length === 1 ? found[0]! : -1;
}

/**
 * 표 · 목록의 칸 안 차트 (ADR-352 G7). 칸 안의 방향키는 RAC 의 grid 가 갖는다 — 칸 안의 초점 자리를 하나씩 지나 다음 칸으로
 * 간다. Recharts 는 그림 안 층마다 `tabIndex: -1` 을 둬 그 층이 모두 자리가 되고, 그림 상자가 초점을 되찾는 차트에서는 다음
 * 칸으로 나갈 수 없다. 그림을 `inert` 로 두면 자리는 그림 상자 하나다 (가리킴은 좌표로 읽어 그대로다). 그림 안에 제 조작
 * 요소가 있으면 (개요 막대) 두지 않는다.
 */
const GRID_CELL = '[role="gridcell"], [role="rowheader"]';
export function useChartInCell(surface: HTMLElement | null): boolean {
  const inCell = !!surface?.closest(GRID_CELL);
  useLayoutEffect(() => {
    if (!inCell) return;
    const plot = surface!.querySelector<HTMLElement>(".recharts-wrapper");
    if (plot && !plot.querySelector('[tabindex="0"]')) plot.inert = true;
  });
  return inCell;
}

/** 이 거리 (CSS px) 만큼 움직이면 누르기가 아니다 — 누른 점에서 가장 멀리 간 거리로 잰다 (§6 포인터). */
const PRESS_SLOP = 4;

/**
 * 가리킨 대상 — 포인터 (판정 `hitChartTarget`) · 방향키 (option 순서, 끝에서 돌아간다) · Esc (지운다). `keys` 가 먼저
 * 받는 키 (범위 선택의 Shift + 화살표 · Enter · Esc) 는 그쪽이 소비하면 true 를 돌려준다.
 *
 * ADR-327 Phase 3 — `select` 가 있으면 (선택 또는 실행을 켠 Chart) option 은 대상 안 부분까지 나뉘고 (`chartOptions`),
 * 누르기 · Space · Enter · Esc 가 선택 · 실행이 된다. 그림 영역은 `role="listbox"` 이고 가리킨 · 고른 option 만 낭독 전용
 * 요소로 낸다 (`options`). `select` 가 없으면 대상 하나 = option 하나, 지금 그대로 (HC1).
 */
export function useChartTargets(
  targets: readonly ChartTarget[],
  keys?: (event: KeyboardEvent<HTMLElement>) => boolean,
  /**
   * 키보드로 focus 가 오면 첫 대상을 가리킨다 — 기존 7 종류의 지금 동작 (Recharts 키보드 층이 focus 에서 첫 범주를 연다).
   * family 는 첫 방향키가 첫 대상이다.
   */
  focusFirst = false,
  /**
   * 포인터로 가리키면 툴팁이 포인터를 따른다 — 기존 7 종류의 지금 동작 (Recharts 툴팁). 키보드로 가리키면 대상 기준점.
   * 자리는 렌더 없이 툴팁 요소에 바로 쓴다 (포인터 이동마다 host 를 다시 그리지 않는다).
   */
  followPointer = false,
  select?: ChartTargetSelection,
  /** 범위 선택이 잡혀 있다 — 그동안의 누르기는 범위가 받는다 (지금 동작). */
  pressBlocked?: () => boolean,
  /**
   * ADR-352 Phase 2 — 고정을 켰다 (`tooltipPin`). 선택 · 실행이 없는 Chart 는 표식 누르기 · Enter · Space 가 고정이고, 있으면
   * 그 계약 그대로다 (고정은 그림 밖 버튼으로만).
   */
  pinnable = false,
  /** ADR-352 Phase 4 — 행이 계속 밀리는 차트: 가리킨 자리의 대상이 바뀌면 버리지 않고 다시 찾는다. */
  refind?: ChartRefind,
): {
  index: number | null;
  target: ChartTarget | null;
  /**
   * 키보드로 가리킨 option 의 부분 자리 (`ChartTarget.parts` 의 index) — 선택 · 실행을 켠 Chart 에서 대상이 부분으로
   * 나뉠 때만, 아니면 null. 한 대상 (범주 · 날짜) 의 부분들은 같은 툴팁 · 같은 안내선을 쓴다 — host 가 이 자리의 점만
   * 표식을 남겨 Space · Enter 가 고를 점을 보인다 (`chartPartPoint`). 포인터는 누른 자리의 점을 고르므로 싣지 않는다.
   */
  part: number | null;
  /** 키보드로 가리켰다 — 포인터 밑의 모양이 없으므로 host 가 가리킨 자리를 따로 보인다 (radar · stream). */
  byKeys: boolean;
  /** 대상을 가리키기 시작한 포인터 위치. 같은 대상 안의 이동은 DOM 에 반영한다. */
  at: { x: number; y: number } | null;
  handlers: {
    onPointerMove: (event: PointerEvent<HTMLElement>) => void;
    onPointerLeave: (event: PointerEvent<HTMLElement>) => void;
    onPointerDown?: (event: PointerEvent<HTMLElement>) => void;
    onPointerUp: (event: PointerEvent<HTMLElement>) => void;
    onBlur: () => void;
    onFocus: (event: FocusEvent<HTMLElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  };
  /** 그림 영역의 listbox 속성 (선택 · 실행을 켠 Chart 만 — 아니면 빈 객체). */
  listbox: Record<string, unknown>;
  /** 낭독 전용 option 요소 — 그림 영역 안에 그린다. */
  options: ReactNode;
  pin: ChartPin;
} {
  const keyed = select !== undefined;
  const options = useMemo(() => chartOptions(targets, keyed), [targets, keyed]);
  // ADR-352 Phase 0R — 가리킨 option 은 자리 (`at`) · 그때의 대상 (`token`) · 정한 입력 (`by`) 이다. 그 자리의 대상이 달라지면
  //   (창 이동 · 행 삭제 · 숨김 — 대상의 id · 범주 이름 · 선택 key 로 가른다; 이름 없는 점 대상은 자리만 본다) 같은 자리의
  //   다른 대상으로 읽지 않고 버린다. 포인터 이탈은 포인터가 정한 것만, blur 는 키보드가 정한 것만 지운다 — 마지막으로
  //   움직인 입력이 대상을 정하고, 멈춘 포인터는 키보드 이동 · Escape 를 덮지 않는다.
  const [held, setHeld] = useState<ChartHeld | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const down = useRef<{ x: number; y: number } | null>(null);
  /** 마지막 포인터 자리 — 같은 자리의 이동 이벤트 (브라우저가 layout 뒤 다시 보내는 것) 는 움직임이 아니다. */
  const moved = useRef<{ x: number; y: number } | null>(null);
  /** 마지막 포인터의 그림 자리 — 새 그림에서 같은 자리를 다시 찾는다 (`refind`). */
  const over = useRef<{ x: number; y: number } | null>(null);
  /** Escape 로 지운 뒤 — 포인터가 실제로 움직일 때까지 그 자리의 이동 이벤트가 표시를 되살리지 않는다. */
  const dismissed = useRef(false);
  const baseId = useId();
  const tokenOf = (at: number): string | null => {
    const o = options[at];
    const t = o ? targets[o.target] : undefined;
    return o && t
      ? `${t.id}\n${t.key ?? ""}\n${o.key ?? ""}\n${o.part ?? ""}`
      : null;
  };
  const liveOf = (h: ChartHeld | null): number | null =>
    h !== null && tokenOf(h.at) === h.token ? h.at : null;
  const hold = (at: number, by: ChartHeld["by"]) => {
    const token = tokenOf(at);
    // (같은 대상 · 같은 입력이면 같은 객체 — 포인터 이동마다 host 를 다시 그리지 않는다.)
    setHeld((current) =>
      token === null
        ? null
        : current &&
            current.at === at &&
            current.token === token &&
            current.by === by
          ? current
          : { at, token, by },
    );
  };
  const release = (by: ChartHeld["by"]) =>
    setHeld((current) => (current?.by === by ? null : current));
  let optionIndex = liveOf(held);
  if (refind && held !== null && optionIndex === null) {
    const spot = over.current;
    const at = refind(
      held,
      () =>
        spot
          ? chartOptionIndex(
              options,
              hitChartTarget(targets, spot.x, spot.y),
              undefined,
            )
          : -1,
      options,
      targets,
    );
    const token = tokenOf(at);
    if (token !== null) {
      setHeld({ at, token, by: held.by });
      optionIndex = at;
    }
  }
  // 대상이 사라진 가리킴은 상태에서도 지운다 — 가려 두기만 하면 같은 대상이 돌아올 때 (빈 데이터 → 복귀) 포인터 · 초점
  //   없이 되살아난다 (그림 상자가 사라지면 이탈 이벤트도 오지 않는다). render 중 상태 조정 — 다음 render 가 바로 이어진다.
  if (held !== null && optionIndex === null) {
    setHeld(null);
    if (pointer !== null) setPointer(null);
  }
  const option = optionIndex !== null ? options[optionIndex]! : null;
  const index = option ? option.target : null;
  // ADR-352 Phase 2 — 고정. 고정한 동안 가리킴 표시 · 툴팁이 읽는 대상은 고정한 것이다. 데이터가 바뀌면 같은 신원이
  //   있으면 이어 가고, 없으면 닫고 알린다.
  const [pinned, setPinned] = useState<ChartPinned | null>(null);
  const [lost, setLost] = useState(false);
  const pinnedAt = useMemo(
    () => (pinnable && pinned !== null ? pinnedIndex(targets, pinned) : -1),
    [pinnable, pinned, targets],
  );
  if (pinned !== null && pinnedAt < 0) {
    setPinned(null);
    setLost(true);
  }
  /** 마지막으로 가리킨 대상 — 고정 버튼이 읽는다 (그때의 목록으로 신원을 정한다). */
  const last = useRef<{ targets: readonly ChartTarget[]; at: number } | null>(
    null,
  );
  if (index !== null && targets[index]) last.current = { targets, at: index };
  const pinAt = (at: number, plot: boolean) => {
    if (!targets[at]) return;
    setLost(false);
    setPinned(pinOf(targets, at, plot));
  };
  const unpin = () => {
    // 그림에서 고정했으면 초점이 그림으로 돌아온다 — 그 대상을 계속 가리킨다 (첫 대상으로 튀지 않게).
    if (pinned?.plot && pinnedAt >= 0)
      hold(chartOptionIndex(options, pinnedAt, undefined), "keys");
    setPinned(null);
  };
  const shown = pinnedAt >= 0 ? pinnedAt : index;
  const state = (): ChartSelectionState => ({
    mode: select!.mode,
    selected: select!.selected,
    disallowEmptySelection: select!.disallowEmptySelection,
    allKeys: options.flatMap((o) => (o.key === undefined ? [] : [o.key])),
  });
  const press = (at: number, input: "pointer" | " " | "Enter") => {
    if (!select) return false;
    const outcome = chartPress(
      state(),
      options[at]?.key,
      input,
      select.onAction !== undefined,
      select.wholeActionKey,
    );
    // ADR-328 §6.2 — 원본 행 key 로 고른 표식 (`selectedBy`) 을 누르면 그 key 를 뺀다. 표식 key 만 뒤집으면 칠과
    //   `aria-selected` 가 그대로 남고 key 가 쌓였다 풀렸다 한다 (판독 M1 2026-12-03).
    const o = options[at];
    const { selected } = select;
    const via =
      outcome?.kind === "select" &&
      selected !== "all" &&
      o?.key !== undefined &&
      o.part === undefined &&
      !selected.has(o.key)
        ? (targets[o.target]?.selectedBy ?? []).filter((k) => selected.has(k))
        : [];
    if (via.length > 0 && selected !== "all") {
      const keys = new Set(selected);
      for (const k of via) keys.delete(k);
      if (!(select.disallowEmptySelection && keys.size === 0))
        select.onChange(keys);
      return true;
    }
    if (outcome?.kind === "select") select.onChange(outcome.keys);
    else if (outcome?.kind === "action") select.onAction?.(outcome.key);
    return outcome !== null;
  };
  /**
   * 포인터 아래 option. 가리키기 (hover) 는 대상 띠 안이면 그 대상 (부분을 못 맞히면 첫 option — 툴팁 단위), 누르기
   * (`pressing`) 는 부분이 있는 대상이면 그 부분 (그린 막대 · 조각 · 점) 을 맞혀야 한다 — 띠의 빈 자리는 누르기가 아니다.
   */
  const optionAt = (event: PointerEvent<HTMLElement>, pressing = false) => {
    const { x, y } = chartPointerPosition(event);
    const hit = hitChartTarget(targets, x, y);
    // (누르기의 점 둘레 = 그린 점 반지름 + 12px — 산점도 점 대상의 기본 거리와 같은 여유.)
    //   점 부분만 가진 대상 (선 · 면 · 날짜로 묶은 산점도) 의 누르기는 가리킨 기둥 밖의 점도 본다 — 기둥이 점보다 좁으면
    //   그린 점을 눌러도 이웃 기둥이고, 그림 영역 끝에 걸친 점의 바깥 절반은 어느 기둥도 아니다 (`hitChartPointPart`).
    if (keyed && pressing && (hit < 0 || pointParts(targets[hit]!))) {
      const pressed = hitChartPointPart(targets, x, y, 12);
      return {
        x,
        y,
        at: pressed
          ? chartOptionIndex(options, pressed.target, pressed.part)
          : -1,
      };
    }
    if (hit < 0) return { x, y, at: -1 };
    const target = targets[hit]!;
    const part = keyed
      ? hitChartPart(target, x, y, pressing ? 12 : undefined)
      : -1;
    if (pressing && part < 0 && target.parts?.length) return { x, y, at: -1 };
    return {
      x,
      y,
      at: chartOptionIndex(options, hit, part >= 0 ? part : undefined),
    };
  };
  // (ADR-328 §6.2 — 레이어 조합의 점은 원본 행 key 로도 고른 것이다: 칠과 같은 판정, `ChartTarget.selectedBy`.)
  const selectedOf = ({ key, target, part }: (typeof options)[number]) => {
    if (key === undefined || select === undefined) return false;
    const { selected } = select;
    return (
      selected === "all" ||
      selected.has(key) ||
      (part === undefined &&
        (targets[target]?.selectedBy?.some((k) => selected.has(k)) ?? false))
    );
  };
  const listbox = keyed
    ? {
        role: "listbox",
        ...(select.mode === "multiple" ? { "aria-multiselectable": true } : {}),
        ...(optionIndex !== null
          ? { "aria-activedescendant": `${baseId}-option-${optionIndex}` }
          : {}),
      }
    : {};
  const spoken = keyed
    ? options.flatMap((o, i) => (i === optionIndex || selectedOf(o) ? [i] : []))
    : [];
  /** 그림 위의 포인터 자리를 가리킨다. */
  const point = (event: PointerEvent<HTMLElement>) => {
    // (되돌아와 놓아도 끌기다.)
    if (
      down.current &&
      Math.hypot(
        event.clientX - down.current.x,
        event.clientY - down.current.y,
      ) >= PRESS_SLOP
    )
      down.current = null;
    const last = moved.current;
    moved.current = { x: event.clientX, y: event.clientY };
    if (
      (held?.by === "keys" || dismissed.current) &&
      last !== null &&
      last.x === event.clientX &&
      last.y === event.clientY
    )
      return;
    dismissed.current = false;
    const { x, y, at } = optionAt(event);
    over.current = { x, y };
    if (followPointer && at >= 0) {
      // 새 대상 또는 키보드 → 포인터일 때만 갱신한다. 반대로 키보드가 같은 대상을
      // 고르더라도 null 로 바뀌면 렌더가 일어나 포인터 자리가 남지 않는다.
      if (!pointer || at !== optionIndex) setPointer({ x, y });
      const tip = event.currentTarget.querySelector<HTMLElement>(
        ":scope > .react-aria-Chart-tooltip",
      );
      if (tip) tip.style.transform = chartTooltipTransform(x, y);
    }
    if (at >= 0) hold(at, "pointer");
    else release("pointer");
  };
  const touch = useTouchPoint(
    held !== null,
    () => release("pointer"),
    () => setHeld(null),
  );
  /** 누르기 (선택 · 실행 · 고정). */
  const lift =
    keyed || pinnable
      ? (event: PointerEvent<HTMLElement>) => {
          const from = down.current;
          down.current = null;
          if (
            !from ||
            Math.hypot(event.clientX - from.x, event.clientY - from.y) >=
              PRESS_SLOP ||
            pressBlocked?.()
          )
            return;
          const { at } = optionAt(event, keyed);
          if (at < 0) return;
          hold(at, "pointer");
          if (keyed) press(at, "pointer");
          else pinAt(options[at]!.target, true);
        }
      : null;
  return {
    index: shown,
    target: shown !== null ? targets[shown]! : null,
    pin: {
      target: pinnedAt >= 0 ? targets[pinnedAt]! : null,
      lost,
      open: () =>
        pinAt(
          Math.max(
            0,
            last.current
              ? pinnedIndex(
                  targets,
                  pinOf(last.current.targets, last.current.at, false),
                )
              : -1,
          ),
          false,
        ),
      close: unpin,
    },
    part:
      pinnedAt < 0 && held?.by === "keys" && option?.part !== undefined
        ? option.part
        : null,
    byKeys: held?.by === "keys",
    at: followPointer && pinnedAt < 0 ? pointer : null,
    listbox,
    options: spoken.length ? (
      <div data-chart-options="" style={CHART_SR_ONLY}>
        {spoken.map((i) => (
          <div
            key={i}
            id={`${baseId}-option-${i}`}
            role="option"
            aria-selected={selectedOf(options[i]!)}
            aria-posinset={i + 1}
            aria-setsize={options.length}
            {...(options[i]!.key === undefined &&
            !(
              select?.onAction !== undefined &&
              select.wholeActionKey !== undefined
            )
              ? { "aria-disabled": true }
              : {})}
          >
            {chartOptionName(targets[options[i]!.target]!, options[i]!.part)}
          </div>
        ))}
      </div>
    ) : null,
    handlers: {
      onPointerMove: point,
      onPointerLeave: (event) => {
        moved.current = null;
        dismissed.current = false;
        touch.leave(event);
      },
      onPointerUp: (event) => {
        touch.up(event, () => point(event));
        lift?.(event);
      },
      ...(keyed || pinnable
        ? {
            onPointerDown: (event: PointerEvent<HTMLElement>) => {
              // (주 버튼만 — 오른쪽 · 가운데 버튼은 누르기가 아니다, react-aria `usePress` 와 같다.)
              down.current =
                event.button === 0
                  ? { x: event.clientX, y: event.clientY }
                  : null;
            },
          }
        : {}),
      onBlur: () => release("keys"),
      onFocus: (event) => {
        // Recharts 는 그림 안 요소 (원형의 조각 · 표식 층) 에 `tabIndex: -1` 을 둔다 — 그림 안을 누르면 그 요소가 초점을
        //   받는다. 그림 상자로 되돌린다: 가리킨 option (`aria-activedescendant`) 은 그림 상자에 초점이 있을 때만 읽히고,
        //   초점 테두리도 누른 조각의 상자가 아니라 그림 상자의 것이다. (툴팁 · 범위 선택의 HTML 컨트롤은 그대로 받는다.)
        if (
          event.target !== event.currentTarget &&
          event.target instanceof SVGElement
        ) {
          event.currentTarget.focus({ preventScroll: true });
          return;
        }
        setPointer(null);
        const landed = refind?.landing?.(options) ?? -1;
        if (landed >= 0) hold(landed, "keys");
        if (
          // (칸 안에서는 방향키가 오지 않는다 — 초점만으로 값을 말한다.)
          (focusFirst || event.currentTarget.closest(GRID_CELL)) &&
          event.target === event.currentTarget &&
          event.currentTarget.matches(":focus-visible") &&
          options.length > 0 &&
          optionIndex === null
        )
          hold(0, "keys");
      },
      onKeyDown: (event) => {
        touch.forget();
        // 고정이 가장 안쪽 층이다 — 같은 Escape 로 확대 · 선택 · 바깥 대화상자까지 닫지 않는다.
        if (event.key === "Escape" && pinnedAt >= 0) {
          event.preventDefault();
          event.stopPropagation();
          unpin();
          return;
        }
        if (keys?.(event)) return;
        if (
          pinnable &&
          !keyed &&
          (event.key === " " || event.key === "Enter")
        ) {
          event.preventDefault();
          if (!event.repeat && index !== null) pinAt(index, true);
          return;
        }
        if (keyed && (event.key === " " || event.key === "Enter")) {
          if (
            optionIndex !== null &&
            press(optionIndex, select.space ? "Enter" : event.key)
          )
            event.preventDefault();
          else if (event.key === " ") event.preventDefault();
          return;
        }
        const step =
          event.key === "ArrowRight" || event.key === "ArrowDown"
            ? 1
            : event.key === "ArrowLeft" || event.key === "ArrowUp"
              ? -1
              : 0;
        // (ADR-335 Phase 3 — Home · End: the first · last option, as RAC ListBox — 사용자 답 7(c).)
        if (
          (event.key === "Home" || event.key === "End") &&
          options.length > 0
        ) {
          event.preventDefault();
          setPointer(null);
          hold(event.key === "Home" ? 0 : options.length - 1, "keys");
          return;
        }
        if (step === 0) {
          if (event.key === "Escape") {
            const cleared = keyed ? chartClearSelection(state()) : null;
            if (cleared) select!.onChange(cleared);
            else {
              dismissed.current = true;
              setHeld(null);
            }
          }
          return;
        }
        if (options.length === 0) return;
        event.preventDefault();
        setPointer(null);
        setHeld((current) => {
          const live = liveOf(current);
          const next =
            live === null
              ? step > 0
                ? 0
                : options.length - 1
              : (live + step + options.length) % options.length;
          const token = tokenOf(next);
          return token === null ? null : { at: next, token, by: "keys" };
        });
      },
    },
  };
}

/** 낭독 전용 (화면 밖) — 그림을 가리지 않고 보조기기만 읽는다. */
const CHART_SR_ONLY: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
  border: 0,
};

/**
 * option 의 이름 — 대상 제목 + 그 부분의 툴팁 줄 (부분 key 의 마지막 값 = 시리즈 이름과 같은 줄). 부분이 없으면 제목 + 줄 모두.
 * 부분이 제 줄의 자리를 실었으면 (`ChartTargetPart.entry` — 날짜로 묶은 산점도: key 가 계열 이름이 아니라 행이다) 그 줄.
 */
export function chartOptionName(target: ChartTarget, part?: number): string {
  const entry = (label: string) =>
    target.entries.find((e) => e.label === label);
  if (part !== undefined) {
    const own = target.parts?.[part];
    const given =
      own?.entry !== undefined ? target.entries[own.entry] : undefined;
    if (given) return `${target.title}, ${given.label} ${given.text}`;
    const key = own?.selectKey;
    let last: string | undefined;
    try {
      const parsed =
        key !== undefined ? (JSON.parse(key) as unknown) : undefined;
      if (Array.isArray(parsed)) last = String(parsed[parsed.length - 1]);
    } catch {
      last = key;
    }
    const line = last !== undefined ? entry(last) : undefined;
    if (line) return `${target.title}, ${line.label} ${line.text}`;
    if (last !== undefined) return `${target.title}, ${last}`;
  }
  return [
    target.title,
    ...target.entries.map((e) => `${e.label} ${e.text}`),
  ].join(", ");
}

/** translate 의 100% 는 툴팁 자체 실측 크기다. 같은 대상을 따라갈 때마다 layout 을 읽지 않는다. */
/** 넘기는 거리 — 오른쪽에 자리가 모자라면 (`to + 12 + 툴팁 폭` 이 보이는 범위를 넘으면) `from` 의 왼쪽까지, 아니면 0. */
const tooltipFlip = (from: number, to: number): string =>
  `min(calc(100% + ${to - from + 24}px), calc(max(0px, calc(${to + 12}px + 100% - var(--tip-right))) * 100000))`;

/** `from` — 왼쪽으로 넘길 때 비켜 설 자리 (가리킨 칸의 왼쪽 끝). 넘기지 않는 자리는 그대로다. */
function chartTooltipTransform(x: number, y: number, from = x): string {
  return `translate(
    clamp(var(--tip-left), calc(${x + 12}px - ${tooltipFlip(from, x)}), calc(var(--tip-right) - 100%)),
    clamp(var(--tip-top), ${y - 8}px, calc(var(--tip-bottom) - 100%))
  )`;
}

/**
 * 위쪽에 고정한 툴팁의 자리 (ADR-352 Phase 1-C — `tooltipPlacement: top`). 세로는 그림 영역 위 (`top`) 에 두고 가로는
 * 가리킨 것 (`from` ~ `to` — 선은 한 자리, 막대는 그 범주의 띠) 의 오른쪽 — 오른쪽에 자리가 모자라면 (`to + 12 + 툴팁 폭`
 * 이 보이는 범위를 넘으면) 왼쪽으로 넘긴다. 넘김 판정은 CSS 로 한다 (`100%` = 툴팁 실측 폭): 넘친 길이가 양수면 큰 수를
 * 곱해 `min` 으로 자른 값이 넘길 거리 전체가 된다. layout 을 읽지 않는다.
 */
function chartTooltipTopTransform(
  from: number,
  to: number,
  top: number,
): string {
  return `translate(
    max(var(--tip-left), calc(${to + 12}px - ${tooltipFlip(from, to)})),
    clamp(var(--tip-top), ${top}px, calc(var(--tip-bottom) - 100%))
  )`;
}

/** 기준점이 가운데인 칸의 왼쪽 끝 (행 전체를 덮는 띠는 칸이 아니다). */
const cellStart = ({ x, rect }: ChartTarget): number =>
  rect && Math.abs(rect.x + rect.w / 2 - x) < 1 ? rect.x : x;

/** 가리킨 대상 옆 툴팁의 자리 — 기본 툴팁과 상세 툴팁이 같이 쓴다. */
export function chartTargetTooltipStyle(
  target: ChartTarget,
  {
    at,
    top,
    span,
  }: {
    at?: { x: number; y: number } | null;
    /**
     * 위쪽 고정 (`tooltipPlacement: top`) 의 세로 자리 (그림 영역 위 끝 px). 주면 포인터의 세로 자리를 따르지 않고 대상
     * 옆, 이 높이에 둔다.
     */
    top?: number;
    /** 위쪽 고정일 때 비켜 설 가로 범위 (막대 범주의 띠 — 가리킨 막대를 덮지 않는다). 없으면 대상의 가로 기준점. */
    span?: { from: number; to: number };
  },
): CSSProperties {
  return {
    position: "absolute",
    left: 0,
    top: 0,
    transform:
      top !== undefined
        ? chartTooltipTopTransform(
            span?.from ?? target.x,
            span?.to ?? target.x,
            top,
          )
        : at
          ? chartTooltipTransform(at.x, at.y)
          : chartTooltipTransform(target.x, target.y, cellStart(target)),
    boxSizing: "border-box",
    width: "max-content",
    maxWidth: "calc(var(--tip-right) - var(--tip-left))",
    maxHeight: "calc(var(--tip-bottom) - var(--tip-top))",
    overflow: "hidden",
    pointerEvents: "none",
    whiteSpace: "nowrap",
  };
}

/** 가리킨 대상의 툴팁 — 대상 기준점 (또는 `at` — 포인터) 오른쪽 위. 줄 색은 대상 줄의 역할 · 시리즈 색. */
export function ChartTargetTooltip({
  target,
  size,
  ...place
}: {
  target: ChartTarget;
  size: ChartSize;
} & Parameters<typeof chartTargetTooltipStyle>[1]) {
  return (
    <ChartTooltip
      size={size}
      target={target.id}
      title={target.title}
      rows={target.entries.map((entry) => ({
        label: entry.label,
        text: entry.text,
        ...(entry.paint
          ? { color: paintVar(entry.paint) }
          : entry.series !== undefined
            ? { color: seriesVar(entry.series) }
            : {}),
      }))}
      style={chartTargetTooltipStyle(target, place)}
    />
  );
}
