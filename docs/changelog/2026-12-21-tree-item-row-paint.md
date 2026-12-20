## [하위 항목이 있는 Tree · SideNav · Table 행의 배경이 하위까지 칠해지던 것 — Canvas 상자 칠을 자기 행으로] - 2026-12-21

### Fixed

- **열린 상위 항목 · 상위 행의 배경 · 테두리 · 선택 표시**: Canvas 에서 하위 항목까지 덮었다. Preview · Publish 처럼 자기 행만 칠한다 (Tree · SideNav 항목, 하위 행을 가진 Table 행).
  - **Why**: Canvas 의 항목 상자는 자기 행과 하위 항목을 담는 세로 묶음인데 그 상자를 그대로 칠했다. DOM 의 항목 요소는 행 하나다.
  - 위치: `apps/builder/src/builder/catalogRuntime/canvasBinding.ts` (`catalogItemRowHeight`) · `canvas/skia/renderCommands.ts` (`paintHeight`)
