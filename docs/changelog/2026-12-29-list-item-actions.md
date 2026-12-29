## [연결된 목록과 항목의 편집 동작 — 끌기 · Detach · 컴포넌트 만들기 · 붙여 넣기 · 탭 순서] - 2026-12-29

### Fixed

- **Canvas에서 항목을 끌면 목록 안에서 순서가 바뀐다**: Checkbox · Toggle · Action button group, Nav, Tree, Card view의 항목이 살짝만 끌어도 그룹 밖으로 빠지던 것과, List box · Grid list · Radio group · Tabs · Tag group 등에서 끌어도 반응이 없던 것을 고쳤다. 항목 자기 상자 안에서 놓으면 자리를 지킨다.
  - **Why**: 놓을 자리로 레이아웃 상자만 받아, 항목이 지금 들어 있는 목록을 건너뛰었다.
  - 위치: `apps/builder/src/builder/catalogRuntime/canvasGesture.ts`
- **연결된 목록을 Detach해도 데이터 행이 남는다**: 표본 하나만 남던 16종 (List box · Grid list · Tree · Table · Card view …) 이 전과 같은 행을 보인다. Table은 정렬 · 열 · 합계 행도 그대로다.
  - **Why**: 연결된 행을 원본의 template 자리에서만 반복하고, 목록이 스스로 가진 자식에는 넘기지 않았다.
  - 위치: `packages/shared/src/catalog/resolution/resolver.ts`
- **연결된 항목을 Detach해도 이름 · 그림이 그대로다**: Radio · Checkbox · Link의 이름이 비거나 기본 글자가 되던 것, Select box · Action button의 그림이 행 아이콘으로 바뀌던 것, 필터 칩의 비교 · 값 글자가 사라지던 것을 고쳤다. 항목을 담은 Tree item도 Detach할 수 있다.
  - 위치: `packages/shared/src/catalog/commands/materialize.ts`, `document/rowSampleContent.ts`
- **연결된 항목이나 Tabs · Carousel을 컴포넌트로 만들어도 행이 남는다**: 표본 하나가 되거나 모든 행이 「Tab 1」이 되던 것을 고쳤다.
  - **Why**: 반복 표시가 항목이 있던 자리가 아니라 새 컴포넌트의 원본으로 따라갔다.
  - 위치: `packages/shared/src/catalog/commands/components.ts`
- **복사한 항목을 목록에 붙이면 그 목록의 항목이 된다**: Tabs · Carousel · Tag group · Menu · Select · Combo box · Stepper에서 거절되던 것을 고쳤고, Radio · Checkbox는 값이 겹치지 않아 둘이 함께 선택되지 않는다. 목록 안쪽 부품 (Menu · Tag list 등) 을 골라 붙여도 그 안에 들어간다.
  - 위치: `packages/shared/src/catalog/commands/collections.ts` (`catalogItemListOf`), `apps/builder/src/builder/catalogRuntime/canvasMenu.ts`
- **탭 순서를 바꾸면 첫 탭의 내용이 보인다**: Canvas가 새로고침 전까지 옛 첫 탭의 내용을 보이던 것을 고쳤고, Tabs · Stepper의 내용 순서가 탭 · 단계 순서를 따른다.
  - 위치: `packages/shared/src/catalog/commands/structure.ts`, `runtime/compositionRoot.ts`
- **연결된 Cascader의 팝업에 버튼을 넣어도 행이 남는다**.
  - 위치: `packages/shared/src/catalog/resolution/resolver.ts`
- **넣은 자리를 알리는 안내에 자리 이름이 나온다**: 컴포넌트 안쪽 부품 (Cascader의 팝업 등) 으로 옮겨 넣으면 「… placed in .」처럼 이름이 비던 것을 고쳤다.
  - 위치: `apps/builder/src/builder/panels/components/CatalogComponentsPanel.tsx`

### Changed

- **연결된 행 안의 버튼은 직접 쓴 글자를 보인다**: Card view에 데이터를 연결하면 「Action」이 「Button」으로 바뀌고 행 아이콘이 버튼에 들어가던 것을 바꿨다. 버튼 글자에 필드를 연결하면 (`{name}`) 전처럼 행의 값을 보인다. 버튼이 아닌 글자는 그대로 행이 채운다.
  - **Why**: 버튼 글자는 행의 표본이 아니라 버튼이 하는 일이다 (사용자 결정 2026-12-29 — 2026-11-15 결정의 예외).
  - 위치: `packages/shared/src/catalog/document/rowSampleContent.ts`
