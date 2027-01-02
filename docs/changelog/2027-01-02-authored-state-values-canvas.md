## [선택·비활성 상태에 쓴 값이 Canvas 에도 보인다] - 2027-01-02

### Fixed

- **상태값 (ADR-359 Phase 4 일부)**: 속성으로 선택하거나 비활성으로 둔 컴포넌트의 상태별 값 (글자색 · 배경 · 글자 크기 등) 이 Canvas 에 빠지던 문제를 고쳤다. 단독·그룹 ToggleButton, ActionBar, Disclosure 는 Preview·Publish 에도 상태값이 닿는다.
  - 위치: `packages/shared/src/catalog/runtime/drawnState.ts`, `packages/shared/src/catalog/runtime/stateFrames.base.ts`
