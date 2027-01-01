## [색을 정하지 않은 일정이 Canvas 와 Preview 에서 같은 색이다] - 2027-01-01

### Fixed

- **이벤트 달력의 일정과 Gantt 의 막대**: 색으로 연결한 필드의 값이 색이 아니면 (색을 정하지 않은 선택지) Canvas 는 회색, Preview 는 투명이었다. 이제 둘 다 기본 강조색이다 (Gantt 의 묶음 막대는 회색). 색 이름과 CSS 색은 전과 같다.
  - 위치: `packages/shared/src/catalog/rule/ganttBarColors.ts` · `eventCalendarColors.ts`
- **샘플의 일정 색**: 운용 일정 · 근무 · 활동 · 콘텐츠의 종류에 색을 정해, 이벤트 달력이 종류마다 다른 색으로 보인다. 대기와 예정 상태는 중립색이다.
