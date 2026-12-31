## [레이아웃 프리셋 재배치 — 경우 표를 무작위 시험으로 만들고 드러난 문제를 한 번에 고친다] - 2027-01-01

### Fixed

- **프리셋이 넣어 둔 부품만 있는 Slot 에 걸어 둔 이벤트 · 변수가 프리셋을 바꿔도 남는다** — Dashboard 의 머리글 · 옆 메뉴, App Shell + Sub nav 의 부메뉴 Slot
  - **Why**: 「손대지 않은 Slot」 판정이 Slot 안의 노드만 보고 Slot 자신을 가리키는 것은 보지 않아, 그 Slot 을 빈 것으로 지우면서 이벤트 · 변수도 지웠다
- **Slot 안쪽 방향 · 정렬을 바꿔 둔 배치가 프리셋을 바꿔도 풀리지 않는다** — 작성자의 방향 · 정렬 · 간격이 있으면 그 Slot 의 안쪽 배치 (`display` · 방향 포함) 는 프리셋이 쓴 값도 지우지 않는다
  - **Why**: 방향만 작성자의 값으로 남기고 `display: flex` 는 프리셋 값이라 지워, 가로로 둔 요소가 세로로 쌓였다. 같은 프리셋을 한 번 더 적용하면 값이 또 바뀌었다
- **자리 없는 Slot 의 내용을 옮긴 Slot 이 모바일에서 숨지 않는다** — 옮겨 받은 Slot 은 작성자 내용이 있는 Slot 으로 본다 (App Shell + Sub nav 의 부메뉴)
- **App Shell 계열에서 본문 뒤에 큰 요소를 넣어도 빈 본문이 60 아래로 줄지 않는다** — 본문의 최소 높이를 다른 프리셋과 같은 빈 Slot 하한으로 둔다
  - **Why**: 최소 높이가 0 이라 뒤에 놓인 요소가 화면 높이를 다 차지하면 본문 높이가 0 이 됐다
- **List-Detail 에서 본문 앞에 넣은 요소가 본문 아래로 가지 않는다**
  - **Why**: 본문 자리를 찾을 때 `section` (목록) 을 `main` 으로 읽었다
- **프리셋 적용 뒤 본문에 요소를 넣거나 옮기면 자식 순서도 프리셋을 다시 적용한 것과 같아진다** — 모바일의 위아래 순서가 다시 적용하기 전후로 달라지지 않는다
- **페이지 위에 겹쳐 둔 (`absolute`) 요소가 프리셋을 적용해도 자식 순서의 제자리에 남는다** — 맨 뒤로 옮기지 않아 겹치는 순서가 유지된다
- **가로 프리셋에서 본문에 걸쳐 둔 마지막 요소를 지우면 다시 가로 배치 (flex row) 가 된다** — 따로 유지한 영역이 있어도 같다
- **세로 프리셋으로 바꿔도 본문에 직접 둔 요소가 본문의 같은 쪽 (위 · 아래) 에 남는다** — 재배치와 덮어쓰기 모두
  - **Why**: 세로 프리셋에서는 Slot 이 있던 자리를 차례로 채워, 머리글 아래에 두었던 요소가 본문 아래로 갔다. 덮어쓰기는 새 Slot 을 끝에 붙여 본문 뒤 요소가 위로 갔다
- **본문에 요소가 있을 때 Slot 순서를 바꾸면 그대로 남는다** — 같은 조작 안에서 되돌리지 않는다
- **따로 유지한 영역이 있는 가로 프리셋에 요소를 넣어도 열 순서가 바뀌지 않는다**
  - **Why**: 가로 틀을 Slot 이름만으로 다른 프리셋으로 읽어, 목록 열이 오른쪽 끝으로 갔다
  - 위치: `apps/builder/src/builder/catalogRuntime/layoutPreset.ts` · `apps/builder/src/builder/panels/properties/editors/LayoutPresetSelector/presetDefinitions.ts`

### Added

- **재배치의 경우 표와 무작위 시험** — 불변식 여덟 (내용 유지 · 겹침 없음 · 페이지 안 · 본문 유지 · Canvas = Preview · 실행 취소 한 번 · 다시 적용해도 같음 · 위아래 순서) 을 프리셋 쌍 361 전수와 무작위 조합으로 잰다
  - 위치: `apps/builder/src/builder/catalogRuntime/__tests__/layoutPresetRearrange.property.test.ts` · `apps/builder/tests/parity/layoutPresetRearrange.property.browser.test.ts`
