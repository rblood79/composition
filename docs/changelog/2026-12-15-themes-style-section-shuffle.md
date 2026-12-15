## [Themes 패널 — Style 절 통합 · Shuffle] - 2026-12-15

### Changed

- **ADR-345 — 디자인 시스템 관리를 「Style」 절 하나로**: Themes 패널의 「Style」 선택과 「Design systems」 목록을 한 절로 합쳤습니다. 한 벌 고르기, 프로젝트 저장형 목록 (복제 · 값 편집 · 삭제), 내장에서 추가, JSON 가져오기가 모두 「Style」 안에 있습니다.
  - **Why:** 한 벌은 테마를 만드는 축 하나입니다. 같은 일을 두 절에서 나눠 하면 어디서 고르고 어디서 만드는지 갈립니다 (shadcn `/create` 도 Style · Theme · Radius 를 한 패널에서 고릅니다).
  - 위치: `apps/builder/src/builder/panels/themes/ThemeDesignSystemsSection.tsx` · `ThemesPanel.tsx`

### Added

- **Themes 패널 Shuffle**: 패널 헤더의 버튼 하나로 Style · Accent · Tone · Radius 를 한 번에 새 조합으로 바꿉니다. 한 번에 History 1단계라 Undo 한 번으로 모두 돌아오고, 지금과 같은 조합은 나오지 않습니다. 다크 모드 · 서체 · 토큰 값 재정의는 바꾸지 않습니다.
  - 위치: `apps/builder/src/builder/panels/themes/themeShuffle.ts` · `catalog/catalogThemesHost.ts` (`shuffleActiveTheme`)
- **Themes 패널 「Components 페이지에서 보기」**: 헤더의 버튼 하나로 Components 페이지 (Library — 모든 내장 컴포넌트 원본이 한 화면) 를 엽니다. 탐색기의 Components 항목과 같은 보기이고, Style 을 고르거나 Shuffle 을 누르면 그 페이지의 샘플이 바로 바뀝니다.
  - **Why:** 빈 페이지에서는 Style 이나 Shuffle 의 결과가 보이는 요소가 없었습니다 (shadcn `/create` 는 고르는 패널 옆에 샘플 화면이 항상 있습니다).
  - 위치: `apps/builder/src/builder/panels/themes/ThemesPanel.tsx` · `catalog/catalogThemesHost.ts` (`openComponentsPage`)
- **Components 페이지 (Library) — 폭에 맞춰 열기 · 카드마다 다른 크기**: Components 페이지를 열면 카메라가 페이지 폭을 캔버스에 맞추고 맨 위에서 시작합니다 (전에는 세로 전체를 맞춰 10% 배율의 가는 띠로 열렸습니다). 카드는 모두 한 칸이던 것을 내용에 맞춰 1 · 2 · 4열로 나눕니다 (표 · 차트 · 간트 · 타임라인 · FilterBar = 한 줄 전체, 오버레이 · 메뉴 · 탭 · 목록 계열 = 2열, 필드 · 버튼 등 = 1열). 한 줄이 비지 않게 뒤 카드가 앞으로 채워 들어오고, 태블릿은 최대 2열, 모바일은 1열입니다.
  - **Why:** 같은 크기의 칸에 큰 컴포넌트와 작은 컴포넌트를 넣으면 작은 것은 빈 카드가 되고 큰 것은 잘렸습니다.
  - **참고:** Library 페이지는 프로젝트마다 처음 열 때 문서에 저장됩니다. 이미 열어 본 프로젝트는 이전 모양 그대로이고, 새 프로젝트부터 새 크기가 적용됩니다 (개발 단계라 변환 코드는 두지 않았습니다).
  - 위치: `apps/builder/src/builder/catalogRuntime/componentsPage.ts` (`LIBRARY_CARD_SPAN` · `packCards`) · `workspace/canvas/catalog/catalogViewport.ts` (`computeWidthFitViewport`)
