# ADR-025 · 이름이 있는 색상 토큰

## Status

Accepted — 2026-03-08. 초기 토큰과 해석기, 컴포넌트 적용까지 진행했다. 전용 편집 UI는 당시 후속 범위로 남겼다.

## 현재 적용 범위

색 이름과 실제 화면에 표시하는 값은 구분한다. 동일한 이름이라도 테마와 상태에 따라 다른 값을 가질 수 있다.

- [색상 별칭](../../../packages/rendering/src/primitives/colorAliases.ts)에서 이름과 상태에 맞는 단계를 정의한다.
- [토큰 해석기](../../../packages/rendering/src/tokens/tokenResolver.ts)가 이름을 CSS 변수와 연결한다. 색상별 예외를 넣기 전에 이 매핑과 [공용 시각 규칙](../../../packages/shared/src/catalog/generated/componentRulesTable.ts)을 확인한다.
- [노드의 토큰 참조](298-node-token-reference-panel-token-first.md), [색상 단계](302-theme-color-two-axis-spectrum-ladders.md), [새 프로젝트의 테마](344-theme-accent-tone-contrast.md)가 이후 결정을 담고 있다.

편집 화면은 [Design 패널](252-design-panel-merge.md)에 통합됐다. [스타일 생성 절차](../../reference/STYLING.md)에 따라 Canvas와 Preview를 같은 테마로 비교한다.

[정리 전 원문](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/completed/025-s2-named-color-palette.md)
