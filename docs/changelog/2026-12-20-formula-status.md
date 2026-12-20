## [X 스타일 상태 표시 — InlineAlert · StatusLight · ProgressBar · Meter · Toast] - 2026-12-20

### Changed

- **X 스타일: 알림 상자 · 상태 표시 · 진행 막대를 식으로 계산** — InlineAlert 는 바깥 가장자리에서 컨트롤 높이의 절반(S 14 · M 16 · L 18), 제목과 본문 사이 `py`(6 · 7 · 8). StatusLight 는 점과 글자 사이, ProgressBar · Meter 는 라벨 · 막대 · 값 사이가 `py`. 점 지름과 막대 두께는 그대로다. Spectrum 2 스타일의 값은 바뀌지 않는다.
- **X 스타일: Toast 를 컨트롤 한 줄 규칙으로** — 위아래 · 닫기 · 아이콘 쪽 `py`(7), 글자 쪽 `px`(11), 사이 7, 최소 높이 46. 페이지에 놓은 Toast 와 실행 중 뜨는 Toast 가 같은 값을 읽는다.

### Fixed

- ProgressBar · Meter 를 놓으면 원본에 적힌 간격(4 · 12)이 디자인 시스템 값을 가리던 문제. 간격은 이제 스타일이 정한다.
- 크기별 간격이 공통 값과 다를 때 Canvas 만 공통 `row-gap` · `column-gap` 을 읽던 문제.
