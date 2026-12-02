/**
 * ADR-327 Phase 3 (사용자 결정 4 = listbox · 한 줄 순서, 2026-12-02) — 선택 · 실행을 켠 Chart 의 option 순서.
 *
 * 그림 영역이 `role="listbox"` 이고 option 은 표식 하나다 (결정 1 — 범주 × 시리즈). 순서는 대상 (띠 · 조각 · 점) 순서 →
 * 대상 안 부분 (`ChartTarget.parts` — 시리즈 순서) 이다. 부분이 없는 대상은 대상 자신이 option 이다. 방향키 · 낭독 순번
 * (`aria-posinset`) · 클릭 판정이 모두 이 목록 하나를 읽는다 — 두 host 가 따로 순서를 정하지 않는다.
 *
 * 선택 · 실행을 켜지 않은 Chart 는 대상 하나가 option 하나다 (지금 방향키 단위 그대로 — HC1).
 */
import type { ChartTarget } from "./types";

export interface ChartOption {
  /** 대상 자리 (`targets` 의 index). */
  target: number;
  /** 대상 안 부분 자리 (`ChartTarget.parts` 의 index) — 부분이 없는 대상은 없다. */
  part?: number;
  /** 선택 · 실행 key — 없으면 고를 수 없는 표식 (묶인 bucket · 기타 — 칠 규칙 2). */
  key?: string;
}

export function chartOptions(
  targets: readonly ChartTarget[],
  /** 선택 또는 실행 (`onAction`) 을 켠 Chart — 대상 안 부분까지 option 으로 나눈다. */
  keyed: boolean,
): ChartOption[] {
  const out: ChartOption[] = [];
  targets.forEach((target, i) => {
    const parts = keyed ? target.parts : undefined;
    if (parts?.length)
      parts.forEach((part, p) =>
        out.push({ target: i, part: p, key: part.selectKey }),
      );
    else
      out.push({
        target: i,
        ...(target.selectKey !== undefined ? { key: target.selectKey } : {}),
      });
  });
  return out;
}

/** 대상 · 부분 자리의 option 순번 (없으면 대상의 첫 option, 그것도 없으면 −1). */
export function chartOptionIndex(
  options: readonly ChartOption[],
  target: number,
  part?: number,
): number {
  let first = -1;
  for (let i = 0; i < options.length; i++) {
    const option = options[i]!;
    if (option.target !== target) continue;
    if (first < 0) first = i;
    if (option.part === part) return i;
  }
  return first;
}
