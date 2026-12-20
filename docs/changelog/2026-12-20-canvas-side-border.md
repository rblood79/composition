## [한 변 테두리가 Canvas · Preview 에서 안 보이던 것] - 2026-12-20

### Bug Fixes

- GridList 행 사이의 구분선이 Preview 에는 있고 Canvas 에는 없던 문제를 고쳤습니다. Gantt 목록 머리 칸의 아래 선도 함께 그려집니다.
- Design 패널에서 테두리를 일부 변에만 주면 (예: Sides = Bottom) 저장은 되는데 Canvas 와 Preview · Publish 어느 쪽에도 선이 안 보이던 문제를 고쳤습니다.
  - **Why:** Canvas 는 상자의 균일 폭 0 을 그대로 두었고, Preview 는 `border-width: 0` 을 변 폭 뒤에 적어 덮어썼습니다.
- 변마다 준 테두리를 다시 네 변 같은 폭으로 되돌리면 (Undo 포함) 열려 있는 Preview 의 선이 3px 로 굵어지던 문제를 고쳤습니다.
