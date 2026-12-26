/**
 * ADR-306 Phase 6 — 강조 대상 (`highlight`). 식은 ztd-charts 0.5.0 (`3c4376c`, MIT —
 * `src/core/highlight.ts` `resolveHighlight`) 을 옮겼다. composition 의 값은 문자열 목록 하나다 — 모드
 * (`max` · `min` · `first` · `last` · `none`) 또는 항목 이름. ztd 의 판별 함수 · 숫자 인덱스는 문서에
 * 저장할 수 없어 받지 않는다 (같은 일은 이름으로 한다).
 */
import { CHART_OTHERS_COLOR_INDEX } from "./budget";

export type HighlightFallback = "max" | "min" | "first" | "last" | "none";

const MODES: ReadonlySet<string> = new Set([
  "max",
  "min",
  "first",
  "last",
  "none",
]);

/**
 * 강조 후보 — 종류가 `highlight` 를 맞춰 보는 항목 이름 그대로 (패널의 선택지, 사용자 결정 2026-12-03 「모드 선택과
 * 항목 고르기」). 그리는 경로가 이름을 맞추는 곳에서 기록하므로 패널 목록과 그림이 갈리지 않는다.
 */
export interface HighlightCandidates {
  /** 강조 이름 (중복은 한 번 — 같은 이름은 함께 강조된다). */
  labels: string[];
  /** 강조를 하나만 쓰는 종류 (`highlightIndex` — 맞는 것 중 가장 앞 하나). */
  single: boolean;
  /** max · min 이 뜻이 있는가 (비교 값이 둘 이상 다르다). */
  ranked: boolean;
}

/** 기록 중인 후보 — `undefined` = 기록하지 않음, `null` = 기록 중 · 아직 없음. 첫 기록이 이긴다 (기록하지 않을 때는 아무 일도 없다). */
let recording: HighlightCandidates | null | undefined;

/** 후보를 기록 중인가 — 기록용 목록을 따로 만드는 호출부가 그리기 경로에서 일을 늘리지 않게 먼저 본다. */
export function isRecordingHighlight(): boolean {
  return recording !== undefined;
}

export function recordHighlightCandidates(
  labels: readonly string[],
  values: readonly number[],
  single: boolean,
): void {
  // 빈 목록은 뒤의 기록이 바꿀 수 있다 (항목 없는 보조 경로가 먼저 부르는 종류).
  if (recording === undefined || (recording && recording.labels.length > 0))
    return;
  const finite = new Set(values.filter((v) => Number.isFinite(v)));
  recording = {
    labels: [...new Set(labels)],
    single,
    ranked: finite.size > 1,
  };
}

/**
 * `run` (scene 계산 한 번) 이 강조 이름을 맞춰 본 항목을 돌려준다 — 맞춰 보지 않았으면 null. 동기 호출 안에서만
 * 기록한다 (scene 계산은 동기 함수다).
 */
export function captureHighlightCandidates(
  run: () => void,
): HighlightCandidates | null {
  const outer = recording;
  recording = null;
  try {
    run();
    return recording;
  } finally {
    recording = outer;
  }
}

/** 저장된 `highlight` 를 비어 있지 않은 문자열 목록으로 (문자열 하나 · 빈 칸 · 그 밖은 정리). */
export function highlightList(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? [raw] : [];
  return list
    .map((v) => (typeof v === "string" ? v.trim() : ""))
    .filter((v) => v !== "");
}

/** `highlight` 가 지정됐는가 (비면 종류의 기본 강조). */
export function hasHighlight(raw: unknown): boolean {
  return highlightList(raw).length > 0;
}

/** 저장 값이 항목 이름만인가 — 방식 (`none` · `max` …) 이 섞여 있지 않고 비어 있지 않다. */
export function highlightsNamesOnly(raw: unknown): boolean {
  const list = highlightList(raw);
  return list.length > 0 && list.every((item) => !MODES.has(item));
}

/**
 * 강조할 항목 인덱스. `labels` 는 항목 이름 (이름으로 고를 때), `values` 는 max · min 비교 값. 지정이
 * 없으면 `fallback` (종류마다 ztd 와 같은 기본) 을 쓴다. 같은 이름이 여럿이면 전부.
 */
export function resolveHighlight(
  raw: unknown,
  labels: readonly string[],
  values: readonly number[],
  fallback: HighlightFallback,
): Set<number> {
  const out = new Set<number>();
  const n = labels.length;
  const pick = (mode: string) => {
    if (n === 0 || mode === "none") return;
    if (mode === "first") out.add(0);
    else if (mode === "last") out.add(n - 1);
    else {
      let best = -1;
      let bv = mode === "max" ? -Infinity : Infinity;
      for (let i = 0; i < n; i++) {
        const v = values[i];
        if (!Number.isFinite(v)) continue;
        if (mode === "max" ? v > bv : v < bv) {
          bv = v;
          best = i;
        }
      }
      if (best >= 0) out.add(best);
    }
  };
  const list = highlightList(raw);
  if (list.length === 0) {
    pick(fallback);
    return out;
  }
  for (const item of list) {
    if (MODES.has(item)) pick(item);
    else
      labels.forEach((label, i) => {
        if (label === item) out.add(i);
      });
  }
  return out;
}

/** 강조 집합 밖이면 neutral (others 색 index), 집합이 없거나 안이면 `base`. */
export function highlightColor(
  picked: ReadonlySet<number> | null,
  k: number,
  base: number,
): number {
  return picked && !picked.has(k) ? CHART_OTHERS_COLOR_INDEX : base;
}

/** 강조 하나만 쓰는 자리 (family 의 accent 하나) — 가장 앞 인덱스, 없으면 -1. */
export function firstHighlight(set: ReadonlySet<number>): number {
  let best = -1;
  for (const i of set) if (best < 0 || i < best) best = i;
  return best;
}

/**
 * family 의 강조 하나 — `highlight` 가 비면 지금 고른 것 (`current` — 종류의 기본, 그림 그대로), 지정하면
 * 그 첫 항목 (없으면 −1 = 강조 없음).
 */
export function highlightIndex(
  raw: unknown,
  labels: readonly string[],
  values: readonly number[],
  current: number,
): number {
  recordHighlightCandidates(labels, values, true);
  if (!hasHighlight(raw)) return current;
  return firstHighlight(resolveHighlight(raw, labels, values, "none"));
}

/** 강조 집합 — `highlight` 가 비면 null (종류의 기본을 그대로 쓴다). */
export function highlightSet(
  raw: unknown,
  labels: readonly string[],
  values: readonly number[],
): Set<number> | null {
  recordHighlightCandidates(labels, values, false);
  if (!hasHighlight(raw)) return null;
  return resolveHighlight(raw, labels, values, "none");
}
