## [EventCalendar 일정 목록 머리와 shadcn Card 여백 수정 — 시각 비교 실패 정리] - 2026-12-20

### Fixed

- **EventCalendar 일정 목록의 날짜 머리**: Preview · Publish 에서 테두리 · 여백 · 고정 (sticky) 이 빠져 있었다.
  - **Why**: GridList 수동 시트를 rule 로 옮긴 뒤 머리 선택자가 GridList 안으로 좁혀졌는데, 일정 목록은 자기 class 만 갖고 있었다.
  - 위치: `packages/shared/src/catalog/runtime/eventCalendar.components.tsx`
- **shadcn/ui 의 기본 크기 Card**: 팔레트의 Card · UserCard · ProductCard 섹션 여백이 16 이었다. shadcn 값인 24 를 따른다 (Canvas · Preview).
  - **Why**: 기본 디자인 시스템의 고정 여백 값 (`presetSpacing` 16) 이 shadcn 사본에 그대로 실렸다.
  - 위치: `packages/shared/src/catalog/designSystem/shadcn/rules.ts`
