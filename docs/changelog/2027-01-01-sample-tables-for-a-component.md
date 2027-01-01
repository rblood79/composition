## [컴포넌트에 맞는 샘플 표를 골라 바로 연결] - 2027-01-01

### Added

- **「이 컴포넌트에 맞는 표」**: 컴포넌트에서 「새 테이블」 을 열면 맨 앞에 보인다. 하나를 고르면 그 표의 업무 모델이 만들어지고 컴포넌트가 그 표를 읽는다. 시작 · 종료 · 담당 같은 역할과 차트의 열도 함께 정해진다. 표가 이미 있으면 연결만 한다. 되돌리기 한 번에 표와 연결이 함께 사라진다.
  - 위치: `apps/builder/src/builder/panels/datatable/presets/world/uses.ts` · `apps/builder/src/builder/panels/datatable/usage/catalogQuickConnectHost.ts`

### Fixed

- **Card 의 제목 · 설명 글자에 `{필드}` 를 적으면 그 필드를 보인다**: 전에는 행의 `label` · `description` 이 덮어, 다른 이름의 필드를 이으면 비어 보였다.
  - 위치: `packages/shared/src/catalog/resolution/resolver.ts`
- **연결된 Table 의 열을 새 표의 열로 바꿀 때 색이 있는 선택지 칸이 값을 두 번 보이지 않는다**.
  - 위치: `packages/shared/src/catalog/commands/collections.ts`
- **항목 글자가 앞 표의 필드를 가리킨 채 남지 않는다**: 연결을 다른 표로 바꾸면 앞 표의 필드를 가리키던 제목 · 설명은 행의 이름 · 설명으로 돌아간다. 해제할 때도 치운다.
  - 위치: `apps/builder/src/builder/catalogRuntime/rowTemplate.ts` · `apps/builder/src/builder/catalogRuntime/dataBindingCommand.ts`
- **차트를 다른 표로 바꿀 때 앞 표에서 비었던 필수 칸은 새 표의 기본 열 이름부터 다시 고른다**: 처음부터 새 표에 연결한 것과 같은 열이다.
  - 위치: `apps/builder/src/builder/catalogRuntime/chartRoleReconcile.ts`
