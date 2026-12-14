/**
 * ADR-302 G3 — catalog rule paint 에서 「글자 · 아이콘 × 그 면」 쌍을 뽑는다 (손 목록 아님).
 *
 * 판정 함수는 ADR-345 V5 와 같은 것 (`designSystem/contrastPairs.ts` — 2026-12-14 이 파일에서 옮겼다):
 * variant 의 `paint.color` 와 `paint.backgroundColor` 조건 트리를 같은 조건 조합으로 평가해, 두 값이 모두
 * `{color.*}` 이면 쌍이다. disabled · staticColor · 투명 면은 뺀다.
 */
import { COMPONENT_RULES_TABLE } from "../generated/componentRulesTable";
import { tableContrastPairs } from "../designSystem/contrastPairs";

export interface RulePair {
  fg: string;
  bg: string;
  /** `Type.variant` + 조건 — 실패 보고용. */
  where: string;
}

export function rulePaintPairs(): RulePair[] {
  return tableContrastPairs(COMPONENT_RULES_TABLE).map((pair) => ({
    fg: pair.foreground,
    bg: pair.background,
    where: `${pair.type}.${pair.state}`,
  }));
}
