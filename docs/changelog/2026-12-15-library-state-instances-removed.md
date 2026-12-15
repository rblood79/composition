## [Components 페이지 — 상태 instance 제거] - 2026-12-15

### Removed

- **Library 카드의 상태 instance (Disabled · Hover · Pressed · Focus Visible)**: 카드마다 variant 줄 × 상태 칸을 늘어놓던 것을 없앴습니다 (Button 은 6개 variant × 5개 상태 = 30개). 이제 카드에는 원본(◆) 하나와, variant 가 둘 이상이면 variant 마다 기본 모양 하나씩 놓인 「Variants」 한 줄만 있습니다. 컬렉션의 「Item」 줄은 원본 항목과 기본 모양 항목 하나입니다. 「States」 줄 (Disclosure 를 뺀 상태만 있는 카드) 도 없어졌습니다. variant 가 하나뿐인 카드 (Checkbox · Switch 는 Emphasized 를 이미 뺀 상태) 는 원본만 남습니다.
  - **Why:** 같은 모양을 상태만 바꿔 되풀이해서 카드가 길고 눈에 띄는 것이 없었습니다. 상태별 칠은 규칙의 `paint` 조건 트리 한 곳이 정본이고 Design 패널에서 읽습니다.
  - **참고:** Library 페이지는 프로젝트마다 처음 열 때 문서에 저장됩니다. 이미 열어 본 프로젝트는 이전 instance 가 그대로 남고 새 프로젝트부터 적용됩니다 (개발 단계라 변환 코드는 두지 않았습니다).
  - 위치: `apps/builder/src/builder/catalogRuntime/componentsPage.ts` (variant 줄 · Item 줄)
- **Library 의 Chart 카드는 원본 하나만**: 차트 종류마다 하나씩 놓던 「Types」 줄 (30여 개) 과 「Layer presets」 줄을 없앴습니다. 종류와 레이어 preset 은 팔레트에서 만들 때 고르는 것이고, Library 는 원본(◆) 하나로 충분합니다.
  - 위치: `componentsPage.ts` (`NO_TYPES_LINE`)
