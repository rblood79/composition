## [grid 열이 내용보다 좁아질 수 있고, 따로 유지한 머리글이 전체 폭으로 놓인다] - 2026-12-31

### Fixed

- **Canvas의 `auto`·`1fr` 열이 Preview와 같은 너비다**
  - **Why**: 최소 너비를 0으로 두거나 넘침을 숨긴 요소도 엔진이 내용 너비 밑으로 줄이지 않았다. 휴대폰 폭의 앱 헤더 좌우 칸이 Canvas에서만 126과 200이었다 (Preview는 163과 163)
- **프리셋을 바꿀 때 「따로 유지」한 머리글과 바닥글이 본문 옆이 아니라 위아래 전체 폭으로 놓인다**
  - **Why**: 「왼쪽 사이드바」처럼 옆으로 나열하는 프리셋에서는 머리글도 열 하나가 되어 본문이 1920 중 610으로 좁아졌다. grid 프리셋에서는 첫 열에만 놓였다
- **grid 프리셋에서 「따로 유지」한 다른 영역은 본문과 바닥글 사이에 전체 폭으로 놓인다**
  - **Why**: 자리를 정하지 않아 첫 열에 들어가 옆 메뉴 열을 넓히거나, 휴대폰에서 본문을 옆으로 밀었다
- 위치: `packages/engine/src/tree.rs` (`col_minimum_contribution`), `apps/builder/src/builder/catalogRuntime/layoutPreset.ts` (`withBands`)
