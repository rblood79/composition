/**
 * 유한 숫자 판정 — 첫 화면의 역할 · 선택 모듈 (`roles.ts` · `selection.ts`) 이 읽는다. scale · 눈금 계산
 * (`scales.ts`) 과 갈라 둔다 (`metrics.ts` 머리말).
 */
export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** 임의 값 → 유한 숫자 (숫자 문자열 허용). 불가면 null. */
export function toFiniteNumber(value: unknown): number | null {
  if (isFiniteNumber(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}
