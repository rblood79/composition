## [X 스타일 남은 여백 · 간격 — ActionBar · SelectBoxGroup · FileUpload · Step · Timeline · Code · Kbd] - 2026-12-20

### Changed

- **X 스타일: 고정 여백 · 간격이 남아 있던 컴포넌트를 식으로 계산** — ActionBar 는 여백 16(컨트롤 높이의 절반) · 사이 `py`(7), 목록 아래에 비우는 자리도 그 높이를 따른다. SelectBoxGroup · FileUpload 는 블록 사이 16. Step · Timeline 항목은 표식과 글자 사이 `py`(S 6 · M 7 · L 8 · XL 9). Code · Kbd 는 좌우가 자기 글자의 `py`(XS 6 · S 7 · M 8 · L 9, Kbd 는 테두리 1px 포함). Spectrum 2 스타일의 값은 바뀌지 않는다.

### Fixed

- **터치 화면에서 위아래 여백 · 열 간격이 커지지 않던 문제** — X(그리고 shadcn Badge)의 DropZone · Dialog · Popover · InlineAlert · Sheet 여백과 Slider · ProgressBar · Meter 의 열 간격이 좌우처럼 1.25배가 된다.
  - **Why**: CSS 생성기가 `paddingY` · `columnGap` 을 길이 식이 아니라 고정 px 로 썼다. 기본 스타일의 CSS 는 바뀌지 않는다.
- **목록이 ActionBar 자리를 비우는 높이** — 막대의 CSS 식(여백 + 컨트롤 높이)을 그대로 써서 터치에서도 막대 위 8px 이 남는다(Spectrum 2 터치 72 → 80).
  - **Why**: 자리를 데스크톱 px 숫자로 계산했다.
- **X 의 ActionBar 지우기↔개수 간격** — 원본에 적혀 있던 4 를 rule 로 옮겨 X 는 `py`(7)를 쓴다.
- **Code · Kbd 가 `<code>` · `<kbd>` 로 그려지고 Kbd 굵기가 Canvas 와 같다(500)**
  - **Why**: Preview 가 일반 `div` 로 그리고 rule 의 굵기를 CSS 에 싣지 않아 Canvas 보다 약 1px 좁았다. 글꼴은 지금처럼 본문 글꼴이다.
