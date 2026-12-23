/**
 * ADR-327 Phase 2 — Chart 의 hover · 키보드 대상 하나의 모델 (Decision 2 · breakdown §3.1). 두 DOM host (family 의
 * `FamilySceneHost` · 기존 7 종류의 `RechartsChart`) 가 scene 의 `targets` 를 같은 판정 · 같은 키 · 같은 툴팁으로 다룬다 —
 * Recharts 의 `Tooltip` · `accessibilityLayer` 는 쓰지 않는다 (가리키는 대상이 둘이 되지 않게 — R1).
 */
import { useId, useMemo, useRef, useState } from "react";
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
import { paintVar, seriesVar } from "./svgDecorations";
import { chartPointerPosition, ChartTooltip } from "./chartInteraction";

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
  /** 대상 하나 형태의 실행 key (`chartWholeActionKey`) — key 없는 option 이 실행만 받는다. */
  wholeActionKey?: string;
}

/** 움직이지 않은 누르기 — 범위 선택 끌기 (4 px 넘게) 와 가른다 (§6 포인터). */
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
): {
  index: number | null;
  target: ChartTarget | null;
  /** 대상을 가리키기 시작한 포인터 위치. 같은 대상 안의 이동은 DOM 에 반영한다. */
  at: { x: number; y: number } | null;
  handlers: {
    onPointerMove: (event: PointerEvent<HTMLElement>) => void;
    onPointerLeave: () => void;
    onPointerDown?: (event: PointerEvent<HTMLElement>) => void;
    onPointerUp?: (event: PointerEvent<HTMLElement>) => void;
    onBlur: () => void;
    onFocus: (event: FocusEvent<HTMLElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  };
  /** 그림 영역의 listbox 속성 (선택 · 실행을 켠 Chart 만 — 아니면 빈 객체). */
  listbox: Record<string, unknown>;
  /** 낭독 전용 option 요소 — 그림 영역 안에 그린다. */
  options: ReactNode;
} {
  const keyed = select !== undefined;
  const options = useMemo(() => chartOptions(targets, keyed), [targets, keyed]);
  const [active, setActive] = useState<number | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const down = useRef<{ x: number; y: number } | null>(null);
  const baseId = useId();
  const optionIndex =
    active !== null && active < options.length ? active : null;
  const option = optionIndex !== null ? options[optionIndex]! : null;
  const index = option ? option.target : null;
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
    if (hit < 0) return { x, y, at: -1 };
    const target = targets[hit]!;
    // (누르기의 점 둘레 = 그린 점 반지름 + 12px — 산점도 점 대상의 기본 거리와 같은 여유.)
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
  return {
    index,
    target: index !== null ? targets[index]! : null,
    at: followPointer ? pointer : null,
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
      onPointerMove: (event) => {
        const { x, y, at } = optionAt(event);
        if (followPointer && at >= 0) {
          // 새 대상 또는 키보드 → 포인터일 때만 갱신한다. 반대로 키보드가 같은 대상을
          // 고르더라도 null 로 바뀌면 렌더가 일어나 포인터 자리가 남지 않는다.
          if (!pointer || at !== optionIndex) setPointer({ x, y });
          const tip = event.currentTarget.querySelector<HTMLElement>(
            ":scope > .react-aria-Chart-tooltip",
          );
          if (tip) tip.style.transform = chartTooltipTransform(x, y);
        }
        setActive(at >= 0 ? at : null);
      },
      onPointerLeave: () => setActive(null),
      ...(keyed
        ? {
            onPointerDown: (event: PointerEvent<HTMLElement>) => {
              // (주 버튼만 — 오른쪽 · 가운데 버튼은 누르기가 아니다, react-aria `usePress` 와 같다.)
              down.current =
                event.button === 0
                  ? { x: event.clientX, y: event.clientY }
                  : null;
            },
            onPointerUp: (event: PointerEvent<HTMLElement>) => {
              const from = down.current;
              down.current = null;
              if (
                !from ||
                Math.hypot(event.clientX - from.x, event.clientY - from.y) >
                  PRESS_SLOP ||
                pressBlocked?.()
              )
                return;
              const { at } = optionAt(event, true);
              if (at < 0) return;
              setActive(at);
              press(at, "pointer");
            },
          }
        : {}),
      onBlur: () => setActive(null),
      onFocus: (event) => {
        setPointer(null);
        if (
          focusFirst &&
          event.target === event.currentTarget &&
          event.currentTarget.matches(":focus-visible") &&
          options.length > 0
        )
          setActive((current) => current ?? 0);
      },
      onKeyDown: (event) => {
        if (keys?.(event)) return;
        if (keyed && (event.key === " " || event.key === "Enter")) {
          if (optionIndex !== null && press(optionIndex, event.key))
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
          setActive(event.key === "Home" ? 0 : options.length - 1);
          return;
        }
        if (step === 0) {
          if (event.key === "Escape") {
            const cleared = keyed ? chartClearSelection(state()) : null;
            if (cleared) select!.onChange(cleared);
            else setActive(null);
          }
          return;
        }
        if (options.length === 0) return;
        event.preventDefault();
        setPointer(null);
        setActive((current) =>
          current === null || current >= options.length
            ? step > 0
              ? 0
              : options.length - 1
            : (current + step + options.length) % options.length,
        );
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
 */
export function chartOptionName(target: ChartTarget, part?: number): string {
  const entry = (label: string) =>
    target.entries.find((e) => e.label === label);
  if (part !== undefined) {
    const key = target.parts?.[part]?.selectKey;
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
function chartTooltipTransform(x: number, y: number): string {
  return `translate(
    clamp(var(--tip-left), ${x + 12}px, calc(var(--tip-right) - 100%)),
    clamp(var(--tip-top), ${y - 8}px, calc(var(--tip-bottom) - 100%))
  )`;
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
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        transform: chartTooltipTransform(at?.x ?? target.x, at?.y ?? target.y),
        boxSizing: "border-box",
        width: "max-content",
        maxWidth: "calc(var(--tip-right) - var(--tip-left))",
        maxHeight: "calc(var(--tip-bottom) - var(--tip-top))",
        overflow: "hidden",
        pointerEvents: "none",
        whiteSpace: "nowrap",
      }}
    />
  );
}
