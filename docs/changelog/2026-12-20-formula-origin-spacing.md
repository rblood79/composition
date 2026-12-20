## [디자인 시스템 X 가 팝업 · 다이얼로그 원본의 여백까지 식으로 계산한다] - 2026-12-20

### Changed

- 디자인 시스템 X 에서 팝업 · 다이얼로그 원본의 여백 · 간격이 식을 따르고 터치 기기에서 커진다. 크기 M · 데스크톱에서 DatePicker 팝업 24/16 → 16, 달 사이 24 → 16, FullscreenDialog 32 → 16, ContextualHelp 24 → 16, Popover 본문 간격 12 → 7, Tag 안 간격 4 → 크기별 (M 7) 이다.
- 이 값들은 원본 노드가 아니라 rule 의 `originSpacing` 칸이 정한다. 디자인 시스템 한 벌이 바꿀 수 있고, `spectrum2` · `shadcn` 화면은 같다.

### Fixed

- FilterBar 조건 편집 팝업의 여백이 Canvas 에서 32 로, Preview 에서 12 로 달랐다. 둘 다 12 (X 는 16) 다.
  - **Why:** 원본이 `padding` 한 키로 12 를 적었는데, Canvas 에서는 Dialog rule 의 `paddingX` · `paddingY` 32 가 이겼고 DOM 에는 12 가 나갔다.
