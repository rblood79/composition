## [프리셋을 적용한 뒤 본문에 넣은 요소도 제자리에 놓이고, 안쪽 grid의 너비가 Preview와 같다] - 2026-12-31

### Fixed

- **프리셋을 적용한 레이아웃의 본문에 요소를 추가·이동·삭제하면 그 자리에서 다시 배치된다** (되돌리기 한 번에 함께 돌아간다)
  - **Why**: 직접 둔 요소의 자리를 프리셋을 누를 때만 계산했다. 앱 틀에 텍스트를 추가하면 화면 아래 밖에 놓이거나 휴대폰에서 본문을 옆으로 밀었고, 「왼쪽 사이드바」에서는 열 하나가 되어 본문을 좁혔다. 사용자가 직접 짠 배치는 그대로 둔다
- **앱 틀에서 본문 뒤에 둔 요소가 화면 아래 밖이 아니라 본문 바로 아래, 옆 메뉴 옆에 놓인다**
  - **Why**: 화면 높이인 옆 메뉴보다 아래 줄에 놓여 스크롤해야 보였다
- **다른 grid 안에 든 grid의 최소 너비가 Preview와 같다**
  - **Why**: 최소 너비를 0으로 둔 칸도 내용 너비로 더해, 태블릿 대시보드의 메뉴 열이 Canvas에서만 175로 줄었다 (Preview는 240)
- 위치: `apps/builder/src/builder/catalogRuntime/layoutPreset.ts` (`catalogLooseContentPlaces`), `packages/engine/src/tree.rs` (`grid_intrinsic_track_sizes`)
