## [고정 행 · 열과 폭 조절 표에서 키보드로 옮긴 자리가 가려지거나 건너뛰지 않음 — `tablePendingCell`] - 2026-12-30

### Fixed

- **고정 열이 있는 표의 머리글을 좌우로 옮기면 머리글이 고정 열 아래에 가리던 것**
  - 본문 칸이 쓰던 덮는 폭 (`--table-cover-start` · `-end`) 을 머리글 칸의 `scroll-margin` 에도 쓴다.
  - 위치: `packages/shared/src/components/styles/Table.css`
- **폭 조절 표 (가상 스크롤 아님) 의 PageDown 이 불러온 마지막 행으로 가고, PageUp 은 focus 를 옮기지 않던 것**
  - `react-aria` 패치: 한 화면은 표를 감싼 스크롤 상자에서 보이는 만큼이다. 스스로 스크롤하지 않고 페이지와 함께 스크롤하는 표도 같다.
  - 위치: `patches/react-aria@3.53.1.patch` (`GridKeyboardDelegate`)
- **중간까지 스크롤한 표에서 고정 행 ↔ 본문, 머리글 → 본문 화살표가 멈추거나 머리글로 가던 것**
  - 다음 행에 칸이 아직 없으면 그 행으로 가고, 칸이 채워지면 떠난 열의 칸으로 이어 간다.
  - 표보다 넓은 행에 focus 가 가도 가로 스크롤이 처음으로 돌아가지 않는다 (CSS `nearest` 와 같게).
  - 위치: `packages/shared/src/catalog/runtime/tablePendingCell.ts` · `patches/react-aria@3.53.1.patch`
