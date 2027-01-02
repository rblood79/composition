## [열 때 사라지던 색을 보존하고, 저장한 디자인 시스템을 앱 버전과 따로 읽는다] - 2027-01-01

### Fixed

- **ColorPicker 의 시작 색**: 컴포넌트 원본에 쓴 색이 프로젝트를 다시 열어도 남는다. 공유를 꺼도 색을 잃지 않고, 색이 있는 상태에서 공유를 끄는 편집도 더는 거절되지 않는다.
- **게시할 때의 디자인 시스템**: 테마가 쓰는 디자인 시스템을 준비하지 못하면 게시하지 않고 까닭을 알린다. 전에는 안내 없이 Spectrum 2 모양으로 나갔다.
- **내보내기 · 게시 안내**: 같은 버튼을 다시 눌러도 결과를 매번 알린다.

### Changed

- **저장한 디자인 시스템 (ADR-359 Phase 1)**: 앱 안의 컴포넌트 이름이나 구조가 바뀌어도 그 디자인 시스템이 든 프로젝트를 연다. 지금 버전이 그릴 수 없는 것은 목록에 남아 이름과 값을 고칠 수 있고, 적용과 게시만 막힌다.
- **React Aria**: 검증한 버전으로 고정했다 (`react-aria-components` 1.22.1).
  - 위치: `packages/shared/src/catalog/designSystem/contract.ts` · `document/s2PropAlignment.ts` · `apps/builder/src/builder/catalogRuntime/designSystem.ts`
