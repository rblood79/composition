## [한 벌 「X」 의 표 — ADR-345] - 2026-12-20

### Changed

- **X 의 표는 머리 칸 · 칸이 컨트롤 상자다** — `Column` · `Cell` 의 좌우 여백 16 → `px` 11, 위아래 `py`. 행 높이는 compact 32 → 24, regular 40 → 32, spacious 48 → 40 (구분선 1 별도). 머리 칸 여백 6.5 → 7 (머리 행 32 → 33). 선택 체크박스 열 40 · 트리 들여쓰기 · 행 고정 버튼은 그대로다. Gantt 안의 표도 같은 값을 따른다
- **한 벌이 `Column` · `Cell` 을 교체할 수 있다** — `Table.css` 의 두 type 선언은 Table 이 배치하는 부품이라 예외 목록 (`manualScope.ts`) 에 둔다. rule 이 말하는 값은 노드의 inline 이라 시트 위에 놓인다

### Fixed

- **Preview · Publish 의 가상 스크롤 표에서 40 보다 낮은 행이 40 (+1) 으로 벌어졌다** — Spectrum 2 의 compact (Canvas 33, Preview 41) 와 Gantt 의 표도 같았다. Why: 레이아웃 엔진이 없는 화면은 행 추정값을 40 으로 고정했고, RAC `TableLayout` 은 한 행의 칸에 행 높이를 주어 칸을 재므로 행이 추정값 아래로 줄지 않는다. 추정값을 행 칸의 최소 높이로 두고, 최소 높이가 바뀌면 (밀도 · Style) 표의 `Virtualizer` 를 다시 만든다. 위치: `catalog/runtime/virtualListLayout.ts` · `virtualLayout.ts` · `catalogVirtualizer.components.tsx`
- **표에서 선택한 행의 글자 · 아이콘이 강조 바탕 위에 검게 남았다** — 선택 행의 글자 색을 따른다 (Canvas · Preview · Publish). Why: 칸 안 `Text` · `Icon` 은 자기 rule 의 색을 inline 으로 갖고, 행의 선택 색은 행 · 칸의 상속 색이라 닿지 않았다. DOM 은 그 색을 `var(--catalog-row-text, …)` 로 내고 Table rule 이 선택 행에서 `currentColor` 를 주며, Canvas 는 선택된 `Row` 의 rule 글자 색을 파생한다 (작성한 색은 그대로). 위치: `catalog/runtime/presence.ts` · `compositionRoot.ts` · `domBinding.runtime.ts` · Table rule
