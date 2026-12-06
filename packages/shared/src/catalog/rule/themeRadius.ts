import {
  catalogTokenVarName,
  resolveToken,
  type TokenRef,
} from "@composition/rendering";

/**
 * 테마 Radius 의 단 (`{radius.<step>}`) — S2 에 대응 부품이 없는 그리기 모서리 (EventCalendar 일정 칩 ·
 * ResizableHandle 손잡이 · Gantt 작업 막대 — 사용자 결정 2026-12-06) 가 고정 px 대신 이 단을 따른다.
 * DOM 은 테마 변수, Canvas 는 설치된 테마 (`installThemeMaps`) 의 px — 테마 Radius 배율이 둘에 같이 닿는다.
 */
export type CatalogRadiusStep = "sm";

/** DOM: 사용자 컴포넌트의 테마 변수 (`--catalog-token-radius-<step>` — `resolveThemeSnapshot` 의 `cssVars`,
 *  생성 시트가 `var(--radius-*)` 를 바꾸는 이름과 같다). Inline 값 (Gantt 막대) 도 이 이름을 쓴다. */
export function catalogRadiusVar(step: CatalogRadiusStep): string {
  return `var(${catalogTokenVarName(`--radius-${step}`)})`;
}

/** Canvas: 설치된 테마의 px. */
export function catalogRadiusPx(step: CatalogRadiusStep): number {
  const px = resolveToken(`{radius.${step}}` as TokenRef, "light");
  return typeof px === "number" ? px : 0;
}
