## [디자인 시스템 검수 수리 — 상태 규칙 검증 · 이름 Undo 동기화] - 2026-12-15

### Fixed

- **ADR-345 Phase 2·4 — 상태 규칙의 소비 범위 검사**: Canvas가 처리하지 않는 상태 스타일의 추가·값 변경·삭제를 적용 전에 거절합니다. Checkbox·Radio·Switch의 부품 스타일과 Canvas paint가 공유해야 하는 값도 함께 검사합니다.
  - **Why:** CSS가 출력할 수 있는 조건이라고 해서 Canvas도 해당 속성의 조건을 평가하는 것은 아닙니다. 속성별 소비 경로를 확인하지 않아 비활성 Button의 모서리가 두 화면에서 달랐습니다.
  - 위치: `packages/shared/src/catalog/designSystem/conditionConsumers.ts` · `stateConsumers.ts`
- **ADR-345 Phase 4 — 이름 입력 Undo·Redo**: 디자인 시스템 이름 편집기를 열어 둔 상태에서도 목록과 입력란이 같은 문서 이름을 표시합니다.
  - **Why:** 입력 컴포넌트 밖에 복제한 이름 상태가 문서의 Undo·Redo를 반영하지 않았습니다.
  - 위치: `apps/builder/src/builder/panels/themes/ThemeDesignSystemsSection.tsx`
