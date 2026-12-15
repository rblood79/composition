## [Components 페이지 — Colors 카드가 테마를 따라감] - 2026-12-15

### Fixed

- **Library 페이지의 색이 테마 변경을 따라가지 않던 문제**: Themes 패널에서 Accent 를 바꾸거나 다크 모드로 바꿔도 Colors 카드의 견본 색이 처음 열 때의 값 그대로였습니다. 이제 견본 · 카드 바탕 · 글자 색이 테마 색 토큰 (`{color.*}`) 으로 저장되어 Accent · Tone · 다크 모드를 바꾸면 같이 바뀝니다.
  - **Why:** Library 페이지는 프로젝트마다 처음 열 때 문서에 저장되는데, 그때 색을 해석된 hex 로 적어 두어 이후 테마 변경이 닿지 않았습니다.
  - **참고:** 이미 열어 본 프로젝트의 Library 페이지는 이전 hex 그대로입니다. 새 프로젝트부터 적용됩니다 (개발 단계라 변환 코드는 두지 않았습니다).
  - 위치: `apps/builder/src/builder/catalogRuntime/componentsPage.ts` (`pageKit` 의 `color`)
