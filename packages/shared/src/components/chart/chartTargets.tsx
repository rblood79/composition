/**
 * ADR-327 Phase 2 — Chart 의 hover · 키보드 대상 하나의 모델 (Decision 2 · breakdown §3.1). 두 DOM host (family 의
 * `FamilySceneHost` · 기존 7 종류의 `RechartsChart`) 가 scene 의 `targets` 를 같은 판정 · 같은 키 · 같은 툴팁으로 다룬다 —
 * Recharts 의 `Tooltip` · `accessibilityLayer` 는 쓰지 않는다 (가리키는 대상이 둘이 되지 않게 — R1).
 */
import { useRef, useState } from "react";
import type { FocusEvent, KeyboardEvent, PointerEvent } from "react";
import type { ChartSize, ChartTarget } from "@composition/rendering";
import { paintVar, seriesVar } from "./svgDecorations";
import { ChartTooltip } from "./chartInteraction";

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

/**
 * 가리킨 대상 — 포인터 (판정 `hitChartTarget`) · 방향키 (배열 순서, 끝에서 돌아간다) · Esc (지운다). `keys` 가 먼저
 * 받는 키 (범위 선택의 Shift + 화살표 · Enter · Esc) 는 그쪽이 소비하면 true 를 돌려준다.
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
): {
  index: number | null;
  target: ChartTarget | null;
  /** 툴팁 자리 — 포인터를 따를 때의 마지막 포인터 (그림 상자 좌표), 아니면 null (대상 기준점). */
  at: { x: number; y: number } | null;
  handlers: {
    onPointerMove: (event: PointerEvent<HTMLElement>) => void;
    onPointerLeave: () => void;
    onBlur: () => void;
    onFocus: (event: FocusEvent<HTMLElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  };
} {
  const [active, setActive] = useState<number | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const index = active !== null && active < targets.length ? active : null;
  return {
    index,
    target: index !== null ? targets[index] : null,
    at: followPointer ? pointer.current : null,
    handlers: {
      onPointerMove: (event) => {
        const box = event.currentTarget.getBoundingClientRect();
        const x = event.clientX - box.left;
        const y = event.clientY - box.top;
        const hit = hitChartTarget(targets, x, y);
        if (followPointer) {
          pointer.current = { x, y };
          const tip = event.currentTarget.querySelector<HTMLElement>(
            ":scope > .react-aria-Chart-tooltip",
          );
          if (tip) {
            const place = chartTooltipPlace(x, y, box);
            tip.style.left = `${place.left}px`;
            tip.style.top = `${place.top}px`;
          }
        }
        setActive(hit >= 0 ? hit : null);
      },
      onPointerLeave: () => setActive(null),
      onBlur: () => setActive(null),
      onFocus: (event) => {
        pointer.current = null;
        if (
          focusFirst &&
          event.target === event.currentTarget &&
          event.currentTarget.matches(":focus-visible") &&
          targets.length > 0
        )
          setActive((current) => current ?? 0);
      },
      onKeyDown: (event) => {
        if (keys?.(event)) return;
        const step =
          event.key === "ArrowRight" || event.key === "ArrowDown"
            ? 1
            : event.key === "ArrowLeft" || event.key === "ArrowUp"
              ? -1
              : 0;
        if (step === 0) {
          if (event.key === "Escape") setActive(null);
          return;
        }
        if (targets.length === 0) return;
        event.preventDefault();
        pointer.current = null;
        setActive((current) =>
          current === null || current >= targets.length
            ? step > 0
              ? 0
              : targets.length - 1
            : (current + step + targets.length) % targets.length,
        );
      },
    },
  };
}

/** 툴팁 자리 — 기준점 오른쪽 위, 그림 상자 안으로 민다. */
function chartTooltipPlace(
  x: number,
  y: number,
  size: { width: number },
): { left: number; top: number } {
  return {
    left: Math.min(x + 12, Math.max(0, size.width - 160)),
    top: Math.max(0, y - 8),
  };
}

/** 가리킨 대상의 툴팁 — 대상 기준점 (또는 `at` — 포인터) 오른쪽 위. 줄 색은 대상 줄의 역할 · 시리즈 색. */
export function ChartTargetTooltip({
  target,
  size,
  at,
}: {
  target: ChartTarget;
  size: ChartSize;
  at?: { x: number; y: number } | null;
}) {
  const place = chartTooltipPlace(at?.x ?? target.x, at?.y ?? target.y, size);
  return (
    <ChartTooltip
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
      style={{
        position: "absolute",
        left: place.left,
        top: place.top,
        pointerEvents: "none",
        whiteSpace: "nowrap",
      }}
    />
  );
}
