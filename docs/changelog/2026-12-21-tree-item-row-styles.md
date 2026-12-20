## [Tree · SideNav 항목에 준 상자 스타일이 Canvas 에서 행과 다르게 놓이던 것 — 항목의 여백 · 테두리 · 높이 · 칠을 행이 받는다] - 2026-12-21

### Fixed

- **Tree · SideNav 항목의 테두리 · 여백 · 높이 · 최소 높이 · 너비 · 바깥 여백**: Canvas 의 행 위치와 높이가 Preview · Publish 와 달랐다 (높이 70 을 줘도 행은 40, 테두리 2 는 행이 44 등).
  - **Why**: Canvas 의 항목 상자는 자기 행과 하위 항목을 담는 세로 묶음인데 작성한 값이 그 묶음에 걸렸다. DOM 의 항목 요소는 행 하나다.
  - 위치: `catalog/runtime/compositionRoot.ts` (`itemRowWrites` · `itemColumnStyle`)
- **열린 상위 항목의 투명도**: Canvas 에서 하위 항목까지 흐려졌다. 항목의 칠과 효과를 행 내용이 그린다.
  - 위치: `catalogRuntime/canvasBinding.ts` (`itemRowNodeData`)
