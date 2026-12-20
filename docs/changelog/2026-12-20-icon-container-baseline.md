## [아이콘으로 시작하는 inline 상자 뒤의 내용이 Canvas 에서 낮게 놓이던 것을 고친다 — flex · grid 컨테이너 baseline] - 2026-12-20

### Fixed

- **아이콘 버튼 · ContextualHelp · Checkbox 뒤 내용의 세로 위치**: 첫 항목에 글자가 없는 inline flex · grid 상자가 줄에 놓일 때 Canvas 가 뒤 내용을 Preview 와 다른 높이에 놓았다 (ContextualHelp 아래 6px).
  - **Why**: 레이아웃 엔진이 글자 없는 첫 항목을 건너뛰어 상자 바닥을 baseline 으로 썼다. 브라우저는 첫 항목의 아래 모서리를 쓴다.
  - 위치: `packages/engine/src/flex.rs` `container_baseline_item` · `tree.rs` (flex · grid)
- **inline Switch**: 브라우저처럼 손잡이 아래를 baseline 으로 써서 선택 여부에 따라 1px 움직인다.
  - **Why**: DOM 의 손잡이는 track 의 flex 자식 (`::before`) 인데 Canvas 는 손잡이를 노드 없이 그린다.
  - 위치: `runtime/presence.ts` `catalogSwitchThumbBaseline`
