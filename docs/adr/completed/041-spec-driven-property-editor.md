# ADR-041 · 속성 편집기의 자동 생성 범위

## Status

Superseded — 2026-10-07. 초기 단계에서 구현한 섹션 분류와 속성 편집 방식은 후속 패널에 이어졌다. 기존 spec으로 남은 편집기를 자동 생성하는 계획은 [ADR-248](248-unified-catalog-document.md)에서 해당 입력을 제거하면서 종료했다.

## 현재 구현

속성의 선언과 허용값은 [catalog 바인딩](../../../packages/shared/src/catalog/bindings/), 사용자에게 보일 필드와 섹션은 [패널 구현](../../../apps/builder/src/builder/panels/properties/catalog/)에서 확인한다. 사용자가 바꾼 값은 [편집 명령](../../../packages/shared/src/catalog/commands/)을 통해 문서에 반영한다.

[Design 패널](252-design-panel-merge.md)에서 속성의 노출 조건을 바꿀 때는 [패널별 규칙](../../../.claude/rules/panel-structure-design-panel.md)과 [컴포넌트 부품의 소유 관계](../../../.claude/rules/catalog-subparts.md)를 함께 확인한다.

[정리 전 원문](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/completed/041-spec-driven-property-editor.md)
