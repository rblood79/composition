## [Canvas 와 Preview 의 남은 차이 — 낮은 상자 · 자간 · 별점 · 디자인 시스템 · 불러오는 중 표시] - 2026-12-30

### Added

- **Asset card · Product card 의 안쪽 항목 (글자 · 메뉴 · 버튼) 을 Canvas 에서 끌어 옮긴다**
  - 놓는 순간 그 자리의 항목이 내 노드가 되고 옮겨진다 — 실행 취소 한 번에 되돌아간다.
  - 위치: `packages/shared/src/catalog/commands/slotOwnership.ts` · `apps/builder/src/builder/catalogRuntime/canvasGesture.ts`
- **Breadcrumb 항목 · Tab 을 한 번 두 번 누르면 글자를 바로 고친다**
- **불러오는 중 (`loadingState`) 인 Select · ComboBox 의 회전 표시가 Canvas 에도 보인다**

### Changed

- **Resizable · Timeline 의 Direction 이 `orientation` 을 바꾼다**
  - **Why**: `flexDirection` 만 바뀌어 손잡이 · 연결선이 옛 방향에 남아 접혔다.
- **달력의 날짜 · 요일은 `word-break` 를 따르지 않는다** — 「10」 이 두 줄로 쪼개지지 않는다.

### Fixed

- **페이지 · 데이터에 연결된 항목의 글자를 Canvas 에서 고치면 안내 없이 버려지던 것** — 이제 이유를 알려 주고 실행 취소 단계를 남기지 않는다.
- **Rating 안에 다른 컴포넌트가 들어가 Canvas 에만 보이던 것**
- **shadcn 디자인: 일회용 코드 칸이 Preview 에서만 4px 낮던 것, Tag group 의 「Show all」 글자 자리**
- **높이를 낮게 줄이거나 넘침을 자른 Carousel · Side nav panel · Grid list · 일회용 코드 · Checkbox group · Rating · Collection card 가 Canvas 에서 다르게 보이던 것**
  - **Why**: 크기 0 상자를 자르지 않았고, 엔진이 줄어든 grid 행 · 세로 flex 항목을 옛 크기로 배치했다.
  - 위치: `packages/engine/src/tree.rs` · `apps/builder/src/builder/workspace/canvas/skia/renderCommands.ts`
- **자간을 준 가운데 · 오른쪽 정렬 글자가 자간의 절반만큼 왼쪽에 그려지던 것**
- **Meter · Progress bar 의 값 글자가 물려받은 줄 높이를 쓰지 않던 것**
- **Avatar: 작성한 정렬이 글자에 닿지 않고, 그림자가 네모로 그려지던 것**
- **점선 테두리: 긴 둥근 상자의 무늬, Separator 의 무늬, Color area 의 틈 색**
- **Color wheel 에 여백 · 테두리를 주면 Preview 의 안쪽 고리가 어긋나던 것**
- **좁은 달력의 숫자 · 요일 자리, 오른쪽 정렬한 일정 달력의 날짜, 「2/3/2024」 의 `break-all` 줄바꿈, Autocomplete 입력칸의 글꼴**
- **Product card · Asset card 를 분리하거나 안쪽을 고치면 크기 값이 `{productButtonSize}` 글자로 남던 것**
  - 위치: `packages/shared/src/catalog/commands/materialize.ts`
