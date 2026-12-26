# ADR-036 · 컴포넌트별 spec에서 catalog로 전환

**Status** Superseded · 2026-07-08

하나의 정의에서 Canvas와 DOM의 모양을 결정한다는 원칙은 [ADR-063](063-ssot-chain-charter.md)에 남아 있다. 구현은 [ADR-142](142-starter-spec-component-system-cutover.md)에서 catalog로 이동했고 [ADR-248](248-unified-catalog-document.md)에서 Frame·Group·Slot까지 통합했다.

## 현재 수정할 곳

1. 컴포넌트 구현과 속성 연결은 [바인딩](../../../packages/shared/src/catalog/bindings/)에서 찾는다.
2. 기본 모양과 상태별 시각 값은 [componentRulesTable.ts](../../../packages/shared/src/catalog/generated/componentRulesTable.ts)에 있다. 경로에 `generated`가 포함되지만 이 파일은 직접 편집한다.
3. 디자인 시스템별 차이는 [디자인 시스템 정의](../../../packages/shared/src/catalog/designSystem/)에 둔다. [스타일 문서](../../reference/STYLING.md)에 따라 CSS를 다시 만들고 두 화면에서 같은 상태를 비교한다.

`packages/specs`와 컴포넌트별 spec 파일은 제거됐다. `pnpm build:specs`라는 스크립트 이름은 [루트 패키지](../../../package.json)에 남아 있다.

[정리 전 원문](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/completed/036-spec-first-single-source.md)
