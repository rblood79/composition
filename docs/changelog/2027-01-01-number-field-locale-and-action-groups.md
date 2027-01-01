## [숫자 필드의 지역별 표시와 작업 버튼 그룹 설정] - 2027-01-01

### Fixed

- **NumberField의 로케일과 값 표시**
  - 필드에 지정한 로케일을 Canvas와 Preview·Publish가 함께 사용한다. 설정을 지우면 상위 로케일을 다시 따른다. Validate에서는 입력한 수치를 유지하고 Snap에서만 범위와 간격에 맞춘다.
  - RAC가 숫자 형식을 상위 문맥에서 읽어 필드 설정을 덮어썼고, Canvas가 Validate에서도 수치를 보정했다.
  - `packages/shared/src/catalog/runtime/dom/delegated.textfield.ts` · `packages/shared/src/catalog/runtime/presence.ts`
- **ActionButtonGroup의 메뉴 전용 속성**
  - Toolbar의 메뉴 전용 설정이 일반 버튼 그룹의 편집·AI·상호작용 목록에 포함되던 문제를 수정했다. 기존 문서의 값은 보존하고 Menubar의 순환 이동 설정은 유지한다.
  - `packages/shared/src/catalog/bindings/ActionButtonGroup.binding.ts` · `packages/shared/src/catalog/document/ruleDefinition.ts`
- **Toolbar와 ActionButtonGroup의 비활성 상태**
  - RAC Toolbar가 걸러내던 그룹 설정을 루트의 `data-disabled`로 표시한다. 각 버튼은 자체 비활성 설정을 우선하고, 지정하지 않으면 그룹 설정을 따른다.
  - `packages/shared/src/components/ActionButtonGroup.tsx`
