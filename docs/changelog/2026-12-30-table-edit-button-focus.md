## [셀 편집 Table 에서 칸을 클릭한 뒤 마우스를 치워도 화살표가 듣지 않게 되지 않음 — `[slot="edit"]`] - 2026-12-30

### Fixed

- **편집되는 칸의 빈 곳을 클릭한 뒤 포인터가 행을 떠나거나 휠을 굴리면 focus 를 잃던 것**
  - 칸을 누르면 그 칸의 편집 버튼이 focus 를 받는데, 평소에 `visibility: hidden` 으로 숨어 있어 포인터가 떠나면 브라우저가 focus 를 버렸다. 이제 투명하게만 두어 (`opacity`) 숨어 있어도 focus 를 받고, 행에 focus 가 있는 동안 보인다. 보이지 않는 동안에는 눌리지 않는다 (터치).
  - 편집 창을 저장 · 취소로 닫으면 focus 가 그 버튼으로 돌아온다. 멀리 스크롤한 뒤의 화살표도 다음 행의 칸으로 간다.
  - 위치: `packages/shared/src/catalog/generated/componentRulesTable.ts` (Table `[slot="edit"]` 부품) · 생성 CSS `Table.css`
