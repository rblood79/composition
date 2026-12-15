## [Components 페이지 — 카드 구조: 제목 · 중앙 정렬 stage · Variants/Item frame] - 2026-12-15

### Changed

- **Library 카드가 세 부분의 Frame 이 됐습니다**: 카드 → ① 제목 → ② 컴포넌트를 가로·세로 가운데 정렬로 담는 「Stage」 frame (Dialog · Popover 같은 오버레이는 기존 「Body line」이 그 자리) → ③ Variants 또는 Item 줄을 담는 frame. 이전에는 원본 표본이 카드 안에서 왼쪽 위에 붙어 있었고, 줄도 카드 바로 아래에 흩어져 있었습니다. 줄이 없는 카드는 ③ 이 없습니다.
  - **참고:** Library 페이지는 프로젝트마다 처음 열 때 문서에 저장됩니다. 이미 열어 본 프로젝트는 이전 구조가 그대로 남고 새 프로젝트부터 적용됩니다 (개발 단계라 변환 코드는 두지 않았습니다).
  - 위치: `apps/builder/src/builder/catalogRuntime/componentsPage.ts` (stage · lines frame), `packages/shared/src/catalog/runtime/originViewNode.ts` (`isLibraryOriginCell` 이 stage 를 원본 칸으로 인식)
