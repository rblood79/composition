## [한 벌 「X」 의 달력 — ADR-345] - 2026-12-20

### Changed

- **X 의 달력은 날짜 칸이 한 줄 컨트롤이다** — `Calendar` · `RangeCalendar` 의 날짜 칸 · 요일 행 · 이전/다음 버튼이 30 → `H` 32, 월 grid 폭 238 → 252, 머리 행 ↔ grid 간격 24 → `py` 7. DatePicker · DateRangePicker 의 팝업 달력도 같다. 달력은 크기가 M 하나라 컨트롤 Size 를 바꿔도 달력은 그대로다. 두 달을 나란히 둘 때의 월 간격 24 와 팝업 둘레 여백 (template 작성값) 은 바뀌지 않는다
- **`CalendarCommon.css` 의 카탈로그 선언을 rule 로 옮겼다 — 한 벌이 Calendar · RangeCalendar · CalendarGrid 를 교체할 수 있다** — `catalog/rule/calendarDom.ts`. 시트의 선택자는 카탈로그 밖 (`:where(:not([data-catalog-id]))`) 과 Toolbar 의 기간 머리로 좁혔다. 날짜 칸의 한 변은 `CalendarGrid` rule 한 곳이고 DOM 은 렌더러가 `--calendar-cell` 로 쓰며 Canvas 는 같은 rule 을 읽는다

### Fixed

- **달력 제목의 줄 높이가 Preview (21) 와 Canvas (17.5) 에서 달랐다** — Preview 도 17.5 다. 머리 행 높이는 그대로다. Why: 수동 시트의 `var(--text-base--line-height)` 는 테마 시트 값 (1.5) 이고 Canvas 는 글자 토큰 값 (20 / 16) 을 읽었다. 선언을 rule 로 옮기자 생성기가 토큰 변수로 쓴다. 위치: `catalog/rule/calendarDom.ts` · 생성 `Calendar.css` · `RangeCalendar.css`
