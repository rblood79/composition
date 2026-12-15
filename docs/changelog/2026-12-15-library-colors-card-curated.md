## [Components 페이지 — Colors 카드를 shadcn 미리보기 구성으로] - 2026-12-15

### Changed

- **Library 의 Colors 카드가 컴포넌트에 쓰이는 색 12개를 한 격자로 보여줍니다**: 의미 색 표 전체 (70여 개 — 가족마다 hover · pressed · fill · outline …) 를 늘어놓던 것을 shadcn `/create` 미리보기의 구성으로 바꿨습니다. background · foreground · primary · secondary · muted · accent · border · chart-1 ~ 5 의 6열 2줄이고, 견본 아래 이름은 그 역할입니다 (◆ · ◇ 표시는 없습니다). 모바일 페이지는 3열입니다.
  - 각 칸의 색: background = `base`, foreground = `neutral`, primary = `accent`, secondary = `neutral-subtle`, muted = `layer-1`, accent = `accent-subtle`, border = `border`, chart = `chart-accent-1 ~ 5`. 전체 값은 Design 패널과 Themes 패널에서 봅니다.
  - **Why:** 전부 늘어놓으면 Accent 나 Tone 을 바꿨을 때 무엇이 바뀌는지가 묻힙니다. shadcn 미리보기도 열두 가지만 보여 줍니다.
  - **참고:** Colors 카드는 프로젝트마다 처음 열 때 문서에 저장되므로 이미 열어 본 프로젝트는 이전 모양 그대로입니다 (개발 단계라 변환 코드는 두지 않았습니다).
  - 위치: `apps/builder/src/builder/catalogRuntime/componentsPage.ts` (`SWATCHES`)
