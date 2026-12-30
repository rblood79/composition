## [그룹 표에서 방향키 뒤 스크롤해도 표가 제자리로 튀어 돌아가지 않음 — `windowRowElement`] - 2026-12-31

### Fixed

- **그룹 · 계층을 펼친 가상 스크롤 Table 에서 방향키로 칸을 옮긴 뒤 스크롤하면 표가 focus 자리로 되돌아가던 것**
  - 마우스를 움직이지 않고 휠을 굴릴 때도 났다. 그룹 행이 행 창을 벗어나면 그 안의 행이 모두 새로 만들어져, focus 된 칸을 RAC 가 새로 옮겨 간 칸으로 보고 그 자리로 스크롤했다.
  - 펼친 그룹 행은 행 창을 드나들어도 같은 요소로 남고, 안의 행과 칸도 그대로다.
  - 위치: `packages/shared/src/catalog/runtime/domBinding.runtime.ts` (`windowRowElement` · `catalogWindowRowPending`)
