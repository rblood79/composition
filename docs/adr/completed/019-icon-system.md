# ADR-019 · 아이콘 선택과 표시

## Status

Implemented — 2026-03-08. 초기 범위인 아이콘 선택·교체를 구현했다. 추가 라이브러리 도입은 당시의 후속 제안이다.

## 현재 구현

- [속성 필드](../../../apps/builder/src/builder/components/property/PropertyIconPicker.tsx)는 선택한 이름을 표시하고 [아이콘 목록](../../../apps/builder/src/builder/panels/icons/IconPickerPopover.tsx)을 연다. 선택 결과를 `onChange`로 전달한다.
- 컬렉션 항목의 아이콘은 [CatalogItemIconField](../../../apps/builder/src/builder/panels/properties/catalog/CatalogItemIconField.tsx)에서 다룬다. 템플릿의 `{icon}`은 아직 선택하지 않은 값이다. 실제로 아이콘을 표시할 자식과 슬롯을 함께 확인한다.
- 렌더링 데이터는 [아이콘 등록소](../../../packages/rendering/src/icons/iconRegistry.ts)에서 찾는다. Publish용 프로젝트 파일에는 [문서에 쓰인 이름과 경로 데이터](../../../packages/shared/src/catalog/runtime/projectIcons.ts)를 넣는다. API 응답 등에서 실행 중에 새 이름이 생기면 전체 데이터가 필요할 수 있다.

[선택 필드 테스트](../../../apps/builder/src/builder/components/property/PropertyIconPicker.test.tsx) · [아이콘 등록소 테스트](../../../packages/rendering/src/icons/__tests__/iconRegistry.test.ts)

[정리 전 원문](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/completed/019-icon-system.md)
