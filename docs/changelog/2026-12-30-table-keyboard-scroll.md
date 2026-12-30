## [Table 의 Home · End 가 표를 엉뚱한 곳으로 스크롤하지 않고, focus 된 행이 머리글에 가리지 않음 — `tableScrollCover`] - 2026-12-30

### Fixed

- **Table 칸에서 End 를 누르면 표가 아래로 스크롤되고 focus 를 잃던 것**
  - `react-aria` 패치: focus 를 옮긴 Home · End · PageUp · PageDown 은 처리한 키다 — 브라우저가 또 스크롤하지 않는다. 목록 · 트리도 같다. 글자 입력 칸은 자기 키를 그대로 쓴다.
  - Ctrl + Home · End 가 가상 스크롤 Table 의 화면 밖 행으로 갈 때 focus 가 사라지지 않고 그 행에 놓이며, 칸을 클릭한 직후에도 그 행까지 스크롤한다. 이미 그 자리에 focus 가 있으면 화면으로 다시 데려온다.
  - 칸에서 PageUp · PageDown 은 한 화면씩 옮긴다: 칸에 focus 가 있으면 위아래 한 화면의 행까지 칸을 채워 둔다. 위 행에 칸이 아직 없다고 열 머리글로 가지 않으며, 중간까지 스크롤한 표의 머리글에서 ArrowDown 은 첫 행으로 간다.
  - 위치: `patches/react-aria@3.53.1.patch` (`useSelectableCollection` · `GridKeyboardDelegate` · `TableKeyboardDelegate`) · `CatalogPreviewSession.showRows` 의 `ahead`
- **키보드로 옮긴 행 · 칸이 고정 머리글 · 고정 행 · 고정 열 아래에 가리던 것**
  - focus 가 옮겨질 때 덮는 폭을 재어 본문 행 · 칸의 `scroll-margin` 으로 쓴다. 화면 밖 빈 행은 자기 자리만큼 높아 End 가 마지막 행을 끝까지 보인다.
  - 위치: `packages/shared/src/catalog/runtime/tableScrollCover.ts` · `packages/shared/src/components/styles/Table.css`
