# 빌더 패널 구조 — 규칙 파일에서 옮긴 Why

> 2026-12-01 규칙 문서 크기 상한 (`pnpm docs:rule-size`) 때문에 원문 그대로 옮겼다. 규칙 문장은 규칙 파일에 남는다. 이 영역을 고치기 전에 읽는다.

원래 자리: [panel-structure.md](../../../rules/panel-structure.md).

## 탭 줄

- **탭 줄 통일 (§1 「구조 클래스에 패널별 twin」)** — **Why (2026-08-30 통일)**: DataTable 4개 바가 `<div>`+`<button>`+`.active` 수동 구현이라 `role="tab"`·`aria-selected`·화살표 키·focus 링이 전부 없었고, 선택 상태를 `--accent` 채움으로 그려 뷰 전환 탭이 패널에서 가장 강한 요소가 됐다. hover 배경(`--bg-raised`)이 바 배경과 같아 보이지도 않았다. Monitor (삭제됨) 는 마크업만 RAC 이고 CSS 가 자체 계열이었다. 셋 다 공용으로 흡수 — 선택 탭 모양은 아래 `PanelIconTabList` 항목, accent 채움은 primary 액션·값 선택 축에 남긴다.

## 라벨 액션 버튼

- **라벨 액션 버튼 (§1 「라벨 액션 버튼은 `.control-button` 하나」)** — **Why (2026-08-30 통일)**: 라벨 액션 버튼이 25개 클래스 / 47개 호출부에서 각자 chrome 을 정의해 높이가 22·26·28·32·34·36·38px 로 갈렸다. 같은 "추가" 액션 6종의 배경 4·radius 2·글자 2·글자색 3이 전부 달랐고, `focus-visible` 은 29개 중 24개(83%)에 아예 없어 키보드로는 위치가 보이지 않았다. 어법(표면+테두리 / 점선 추가 / accent 확정) 자체는 이미 공유하고 있었으므로 새 언어를 만들지 않고, 유일하게 상태 4종을 갖췄던 `.control-button` 을 승격했다. 리터럴 이탈(`6px`/`13px`/`7px 12px`/`11px`/`white`)과 **정의된 적 없는 `--accent-fg`** 도 이때 정리했다 — `EditingSemanticsImpactDialog` 는 fallback 이 없어 `color` 선언 자체가 무효였다.

## 팝업 목록

- **팝업 목록 정본 (§1 「팝업 목록」)** — **Why (2026-11-09)**: 빌더 목록이 `--bg-raised` 위에 `--bg-overlay` 를 칠해 hover 가 거의 안 보였다 (catalog 목록은 gray-200 으로 뚜렷함). 파일 다섯이 같은 행 규칙을 따로 적어 값이 갈렸고, 구역 머리글은 다섯 벌이었다. PropertySelect 마크업 사본 넷 (바인딩 2 · 변수 유형 · CompactSelect) 은 PropertySelect 수정을 따라오지 않았다.
- **닫힌 PanelSelect 의 항목 (§1 「팝업 목록」)** — **Why (2026-11-13)**: RAC `Select` 가 항목마다 숨은 `<option>` 을 만들어 (폼 제출 · 자동 완성용 — 패널은 안 씀) Locale 선택칸 하나가 선택마다 37 개를 DOM 에 넣었다.
- **여러 개를 고르는 칸 (§1 「팝업 목록」)** — **Why (2026-11-26 ratchet 조사, 사용자 결정)**: 항목마다 RAC Checkbox 를 그려 300 항목 목록을 고르면 패널에 control 300 개가 생겼다 (`600:scroll-boxes` 속성 변경 65 → 1,568).

## 날짜 칸

- **패널 날짜 칸 (§1 「패널 날짜 칸은 `PanelDatePicker`」)** — **Why (2026-11-12 사용자 결정)**: 브라우저 날짜 입력은 select · combobox 와 모양 · 팝업이 달랐고 ISO 글자 전환은 비개발자에게 뜻이 없었다. RAC 는 연도를 한 자리씩 칠 때마다 온전한 날짜 (0002) 를 알려, 바로 쓰면 문서에 중간 값이 들어간다.
