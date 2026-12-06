// 생성 CSS 의 `--catalog-token-*` 이름 바꾸기 — CSSGenerator.ts 와 ruleLength.ts 가 같이 쓴다.
// CSSGenerator.ts 에 두면 CSSGenerator → runtime → ruleLength → CSSGenerator 순환이 된다.

/**
 * ADR-295 Decision 9 — 사용자 컴포넌트의 치수 토큰 변수는 빌더 chrome 변수 (`--radius-*` · `--text-*`,
 * `shared-tokens.css`) 와 다른 이름 공간 `--catalog-token-*` 를 쓴다. Preview · Publish root 는 resolver
 * `cssVars` (desktop · 터치 두 벌) 가 이 이름을 선언한다. 빌더 문서는 생성 시트를 싣지 않는다 (ADR-305 —
 * 빌더 위젯은 `apps/builder/src/builder/styles/widgets/` 사본, 값은 분리 직전 고정값으로 풀어 있다).
 *
 * 변환은 이름만 — `--radius-md` → `--catalog-token-radius-md`, `--text-sm--line-height` →
 * `--catalog-token-text-sm--line-height`. rule 의 문자열 선언 (`rootSelectors` …) 도 같이 바뀐다.
 */
export const CATALOG_TOKEN_VAR_PREFIX = "--catalog-token-";

export const CATALOG_TOKEN_VAR_SOURCE = /var\(--((?:radius|text)-[a-z0-9-]+)/g;

export function withCatalogTokenVars(css: string): string {
  return css.replace(
    CATALOG_TOKEN_VAR_SOURCE,
    `var(${CATALOG_TOKEN_VAR_PREFIX}$1`,
  );
}
