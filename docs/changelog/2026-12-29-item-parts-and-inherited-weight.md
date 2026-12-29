## [목록 항목에 넣은 아이콘의 자리 · 물려받는 글자 굵기 — Canvas와 Preview 맞춤] - 2026-12-29

### Fixed

- **목록 항목에 넣은 아이콘이 체크 표시와 겹치지 않는다**: Grid list는 체크 · 아이콘 · 글자가 세 열로 서고, Select · Combo box는 Preview에서 체크 위로 옮겨지던 아이콘이 Canvas와 같은 자리에 선다. Grid list 행에 넣은 버튼도 체크와 글자 사이에 선다.
  - **Why**: Grid list는 체크와 아이콘이 같은 열을 썼고, Select · Combo box에는 옛 체크 표시용 자리 규칙이 남아 넣은 아이콘에 걸렸다.
  - 위치: `packages/shared/src/catalog/rule/gridListDom.ts`, `document/manualBoxRules.ts`
- **Breadcrumbs 항목에 넣은 요소가 글자 옆에 선다**: Preview에서만 아래로 내려가 높이가 달라지던 것을 고쳤다.
  - 위치: `packages/shared/src/catalog/rule/breadcrumbsDom.ts`
- **페이지나 상위 요소를 굵게 하면 Canvas의 값 글자도 굵어진다**: Progress bar · Meter · Slider의 값, Status light, 달력 · 일정의 날짜, 차트 글자가 Canvas에서만 가늘게 남던 것을 고쳤다.
  - **Why**: Canvas 쪽 규칙이 굵기를 400으로 고정했고 Preview는 물려받았다.
  - 위치: `packages/shared/src/catalog/rule/inheritedFont.ts`, `runtime/compositionRoot.ts`
