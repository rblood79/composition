# ADR-001 · Builder 화면 상태와 Zustand

**Status** Accepted · 2024-01-01

## 적용 범위

설정과 패널 배치는 [useBuilderUiStore](../../../apps/builder/src/builder/stores/builderUiStore.ts)가 관리한다. 필요한 값만 구독하고 화면별 상태를 분리하기 위해 Zustand를 사용한다. [Canvas 설정](../../../apps/builder/src/builder/stores/canvasSettings.ts)과 [대화 상태](../../../apps/builder/src/builder/stores/conversation.ts)도 각자 저장소가 있다.

## 문서와 선택

[ADR-248](248-unified-catalog-document.md) 이후 편집할 값은 [CatalogGraph](../../../packages/shared/src/catalog/document/graph.ts)에 있다. 현재 선택과 편집 범위는 [CatalogSession](../../../apps/builder/src/builder/catalogRuntime/session.ts), 프로젝트별 Undo와 Redo는 [CatalogRuntime](../../../packages/shared/src/catalog/runtime/controller.ts)에서 찾는다.

패널에서 노드를 바꿀 때는 [workspace](../../../apps/builder/src/builder/catalogRuntime/workspace.ts)의 명령 경로를 사용한다. 선택한 노드의 표시값을 별도 store에 복제하면 Undo나 프로젝트 전환 뒤 원본과 달라질 수 있다. [편집과 저장 흐름](../../README.md#편집과-저장)을 참고한다.

[정리 전 원문](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/completed/001-state-management.md)
