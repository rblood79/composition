## [방향키로 칸을 옮긴 뒤 휠로 내려도 표가 제자리로 튀어 돌아가지 않음 — `useSelectableCollection`] - 2026-12-30

### Fixed

- **가상 스크롤 Table 에서 칸에 focus 를 둔 채 멀리 스크롤하면 표가 focus 자리로 되돌아가던 것**
  - 행 창이 떠난 칸은 사라지고 RAC 가 focus 를 그 행으로 옮긴다. 사용자가 옮긴 것이 아니므로 그 행으로 스크롤하지 않는다.
  - 다음 화살표 · PageUp · PageDown 은 있던 열의 칸으로 이어 간다. 다시 스크롤해 돌아와도 focus 때문에 표가 움직이지 않는다.
  - 위치: `patches/react-aria@3.53.1.patch` (`useSelectableCollection`) · `packages/shared/src/catalog/runtime/tablePendingCell.ts`
- **칸이 막 채워진 행에서 칸으로 이어 간 focus 가 RAC 의 상태와 어긋나, 스크롤 뒤 focus 를 잃던 것**
  - 행의 focus 이벤트가 끝난 뒤에 칸으로 옮긴다.
  - 위치: `packages/shared/src/catalog/runtime/tablePendingCell.ts`
