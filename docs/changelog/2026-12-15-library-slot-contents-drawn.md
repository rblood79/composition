## [Components 페이지 — 잠금 상태에서도 slot 내용을 그림] - 2026-12-15

### Changed

- **Library 카드의 원본 표본이 slot 에 든 내용을 그린다**: 잠금(기본) 상태에서는 원본(◆)의 slot 내용이 투명 처리되어 Card · AssetCard · UserCard · SelectBoxGroup · Tabs · Table 등이 보라색 빗금 빈 상자로만 보였고, 잠금을 풀어야 실제 모양이 보였습니다. 이제 잠금 여부와 관계없이 같은 모양이고, 빗금은 아무것도 들어 있지 않은 slot (Skeleton · ImageCoordinator · Table footer 등) 에만 남습니다. 같은 종류가 반복되는 항목은 이전처럼 하나만 놓습니다.
  - **Why:** Library 카드에는 slot 을 채운 instance 가 옆에 없어서, 빗금 상자만으로는 컴포넌트가 어떻게 생겼는지 알 수 없었습니다 (Themes 의 Style · Shuffle 결과도 이 페이지에서 보게 됩니다). 정의 편집 화면과 Local 페이지의 빗금은 그대로입니다.
  - **참고:** 표본은 읽을 때마다 계산되므로 이미 열어 본 프로젝트에도 적용됩니다.
  - 위치: `apps/builder/src/builder/catalogRuntime/componentsPage.ts` (원본 표본의 slot 내용 patch)
