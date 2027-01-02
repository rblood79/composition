## [원본에서 바꾼 기본값이 배치한 컴포넌트에 그대로 전달된다] - 2027-01-02

### Fixed

- **원본의 기본값**: Library 에서 바꾼 값이 따로 고르지 않은 배치의 속성 패널 · Canvas · Preview 에 같게 나타난다. 전에는 패널만 바뀌거나, 두 번째 변경부터 라벨 · 표시 여부가 새로고침 전까지 그대로였다.
- **Form 버튼과 Menubar**: 배치한 Form 의 버튼이 reset · submit 으로 동작하고 Menubar 의 `aria-label` 이 적용된다.
- **AI 생성 안내**: 안내하는 기본값이 실제 생성 결과 · 프로젝트 기본값과 같다.

### Changed

- **직접 고른 값 (ADR-359 Phase 2)**: 원본과 같은 값을 골라도 그 배치에 남아 원본이 바뀌어도 유지된다. 다시 원본을 따르려면 「기본값으로」 를 누른다. 전에는 처음 값으로 되돌리면 재정의가 없어졌다. 저장된 값은 바꾸지 않는다. 다만 전에 반영되지 않던 원본 기본값은 기존 문서에서도 이제 화면에 나타나고, 배치한 Form 의 버튼은 reset · submit 으로 동작한다.
  - 위치: `packages/shared/src/catalog/document/originRootDefaults.ts` · `resolution/resolver.ts` · `runtime/compositionRoot.ts` · `apps/builder/src/builder/catalogRuntime/editContract.ts`
