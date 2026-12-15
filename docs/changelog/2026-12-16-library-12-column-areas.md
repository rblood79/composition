## [Components 페이지 — Library 를 12 column 으로, 카드마다 영역 지정] - 2026-12-16

### Changed

- **Library 의 데스크톱 격자가 4 column 에서 12 column 이 됐고, 카드마다 가로 × 세로 영역을 갖습니다**: 2 · 3 · 4 · 6 으로 나뉘어 카드 폭을 1/6 · 1/4 · 1/3 · 1/2 · 전체로 줄 수 있습니다. 세로는 한 줄 144px (데스크톱 페이지 폭 1920 에서 column 하나의 폭과 거의 같습니다) 과 줄 사이 16px 로 셉니다. 크기는 1 × 1 (Badge · Avatar · Link · Switch · Checkbox …) 부터 3 × 1 (입력 필드) · 4 × 2 (목록 · 메뉴) · 6 × 3 (오버레이 · CardView) · 6 × 5 (Chart) · 12 × 4 (Table · Gantt) · 12 × 6 (EventCalendar) 까지 103개 원본마다 정했습니다.
  - 카드는 자기 줄과 칸 번호를 갖고 (`gridColumnStart` · `gridRowStart` · `span`), 팔레트 순서대로, 가장 아래 놓인 카드보다 열 줄 위까지의 첫 빈 자리에 놓입니다. 키 큰 카드 옆과 넓은 카드가 남긴 빈 칸은 뒤의 작은 카드가 채웁니다. Layers 의 카드 순서는 팔레트 순서 그대로입니다.
  - 카드는 자기 영역의 100% 이고 크기는 column · row span 으로 정해집니다 (1 row 144px, 2 rows 304px). 줄 개수는 정하지 않습니다 — 본문 격자의 Rows 는 Auto 이고, 새 문서 layout 필드 `gridAutoRows` (CSS `grid-auto-rows`) 가 자동 줄의 높이를 `144px` 로 줍니다 (태블릿·모바일은 `auto`). `gridAutoRows` 는 Canvas · Preview · Code 보기가 같이 읽고 문서 검증을 받습니다. 줄을 내용에 맡기면 빈 칸과 카드 높이가 어긋나고, `1fr` 은 가장 큰 카드에 모든 줄이 맞춰져서, 줄 높이를 144px 로 정했습니다.
  - 영역이 있는 카드는 높이가 그 영역의 높이로 고정되고, 가운데 정렬한 Stage 가 제목과 Variants 줄이 남긴 자리를 차지합니다. 영역 표가 없는 새 원본은 3열 폭에 내용 높이로 놓입니다.
  - 태블릿은 2열 (6열보다 넓은 카드는 두 열, 나머지는 한 열), 모바일은 1열이고 높이는 내용 높이입니다 (카드의 줄 위치와 고정 높이는 해제됩니다).
  - **Why:** 4열에서는 카드 폭이 1/4 · 1/2 · 전체뿐이었고 세로는 내용을 따라 제각각이라, 작은 컴포넌트와 큰 컴포넌트가 섞이는 구성을 만들 수 없었습니다.
  - **참고:** Library 페이지는 프로젝트마다 처음 열 때 문서에 저장됩니다. 이미 열어 본 프로젝트는 이전 격자가 그대로 남고 새 프로젝트부터 적용됩니다 (개발 단계라 변환 코드는 두지 않았습니다). 영역은 글자를 한 글자 0.56em · 줄 높이 1.3 으로 가정한 측정 (`proportionalTextMeasure`) 에서 내용 높이에 5% 여유를 둬 정했습니다. 브라우저 글꼴과는 조금 다를 수 있습니다.
  - 위치: `apps/builder/src/builder/catalogRuntime/componentsPage.ts` (`LIBRARY_CARD_AREA` · `placeCards`), 검증은 `libraryCardFit.test.ts` · `libraryCardSpans.test.ts`
  - 카드 영역을 다시 정했습니다 (사용자 지정): Card 계열 5개 3 × 3, LabeledValue · StatusLight · Link · ActionButton · ToggleButton 1 × 1, GridList 4 × 3, Table 6 × 4, EventCalendar 6 × 6 등. Link 카드는 Variants 줄이 없습니다.
  - LabeledValue 가 1 × 1 카드 안에 들어오도록 샘플 폭을 100% 로 두었습니다. 값 글자 원본 (`component-labeledvalue__value`) 의 폭이 100% 이고, 규칙의 grid 열이 `1fr` 에서 `minmax(0, 1fr)` 이 되어 (생성 CSS 도 같이) 값의 기본 폭 208px 이 열을 밀어내지 않습니다. SideNav 원본은 높이 100% 입니다.
