# canvas-rendering.md — 사건 · 실측 기록 (Why)

> [canvas-rendering.md](../../../../rules/canvas-rendering.md) 의 규칙 항목에서 옮긴 사건 기록 (2026-12-03, 경로별 rule 자동 로드 크기 축소). 규칙 문장은 rule 에 그대로 있고, 각 항목 앞의 인용이 그 규칙의 첫머리다. 같은 증상을 디버깅할 때 · 규칙을 바꾸거나 예외를 판단할 때 읽는다.

## Canvas 렌더링 규칙

- 「Skeleton 로딩 글자의 Canvas 막대는 DOM 로딩 span 의 줄 상자를 따른다 — 높이 = span 자기 서체 content area (`measureFontBox`, 줄 baseline 기준), `pre` · `pre-wrap` 은 줄 끝 공백 포함, 말줄임은 host p …」 — **Why (2026-11-19):** 줄의 모든 글자 사각형을 합쳐 큰 RichText 구간에서 막대가 높아졌고, 공백 제외 · border box 끝으로 막대 폭이 DOM 과 갈렸다. Link 밑줄은 WebKit 만 막대 위에 그렸다 (Chromium · WebKit 실측).
- 「DOM pass 의 노드 props 에는 RAC context 가 합쳐져 있다 — 「작성값」 (`catalogAuthoredVisual`) 은 문서 record (`root.domInputs.get(id)`) 로 판정하고, 상위가 비활성화하는 Button (ButtonGroup · fi …」 — **Why (2026-11-09):** context `isDisabled` 로 규칙 disabled 칠이 휴지 `visual` 과 달라져 휴지 #292929 가 inline 에 실렸다 — disabled Select 가 Preview 진한 색 · Canvas 회색, ButtonGroup Save 는 Canvas 회색 바탕에 흰 글자.
- 「Portal·Sheet는 일반 fixed와 구분해 페이지 마지막에 그리며 hit-test도 같은 stream 순서를 쓴다. 모달 배경막의 pointer 영역과 본체 선택 테두리는 분리한다.」 — **Why (2026-11-06):** 열린 overlay 뒤에 Button을 추가하면 10개 계열에서 Button이 먼저 선택됐다. Dialog 배경막도 viewport 전체를 그리면서 본체 310×176만 hit에 등록해 뒤 요소로 클릭이 통과했다.

## 0. 렌더링 버그 수정 원칙 (CLAUDE.md 에서 이관 2026-08-31)

- 「컨테이너 기본 모서리는 CSS와 Canvas가 함께 읽는 크기 규칙에 둔다. 래퍼가 data 속성을 생성하면 해당 prop을 넘기고, 균등 flex의 basis는 Hug 콘텐츠 계산을 보존한다.」 — **Why (2026-11-08)** SegmentedControl은 CSS 전용 모서리로 Canvas가 직각이었고, 래퍼가 `data-justified`를 지웠다. 엔진의 `0px` basis는 Hug 항목을 32px로 줄였다. 공용 크기 모서리·`isJustified` 전달·`0%` basis 후 실제 Hug 48.18px과 고정 폭 항목 218px이 양쪽에서 일치했다.
- 「배경 이미지는 box의 fill 층에서 border·inset shadow·content보다 먼저 그리며, 각 fill 층의 alpha를 독립 적용한다.」 — **Why (2026-11-02):** genai·premium Button의 gradient를 내부 자식으로 그리면 authored 4px 테두리를 덮었고, 같은 Paint의 반투명 단색 alpha를 다음 shader에 남기면 gradient alpha가 중복 곱해졌다 (CanvasKit 픽셀 회귀).

## 1. Skia 단일 렌더러 (ADR-900)

- 「grid 안내선·셀 교환은 `hidden` 또는 `display: none`인 자식을 배치 항목에서 제외한다.」 — **Why (2026-10-31):** Side 라벨의 CheckboxGroup·RadioGroup·SearchField에서 숨긴 Description·FieldError의 0 높이 상자를 포함해 실제 1행을 3행으로 계산하고 선택 영역 아래에 선 두 개를 그렸다.
- 「레이아웃 입력·편집 계산은 shared `layoutParticipation.ts`의 참여 판정을 사용한다. Grid·간격 표시는 조상의 표시 여부도 확인하고, 삭제·Hug 점유 계산과 숨긴 자식의 저작 Grid line 재매핑을 분리한다.」 — **Why (2026-10-31):** 숨긴 flex 자식이 가짜 간격 두 개를 만들고, 상위가 숨겨진 Grid에 셀 네 개가 남았으며, A/B/C 중 B를 숨긴 2열 Grid에서 2열 내용 삭제가 C 대신 B를 지웠다 (실제 엔진 회귀 재현).
- 「부분 갱신 영역은 device pixel 정수 경계로 바깥 정렬하고, clear·재렌더·standby 복사에 같은 AA 없는 clip을 쓴다. contributor 조회도 정렬된 영역을 scene 좌표로 역변환한다.」 — **Why (2026-10-30)**: 소수점 AA clip에서 clear와 SrcOver를 반복하면 불투명 경계 alpha가 255→191→171로 줄어 어두운 배경에 선택선 같은 잔상이 남았다 (실제 CanvasKit 재현).

## 2.6. Container style pipeline (ADR-907 Implemented)

- 「Canvas 글자 binding (`canvasBinding.ts` `bindings.text` — `textInset`) 의 글자 inset · 폭은 `catalogBoxModel` 의 변 padding + border 로 잡는다 — rule 의 `visual.paddingX` 를 직 …」 — **Why (2026-10-14)**: Button 에 네 변 padding 4 를 쓰면 배치 · DOM 은 상자를 줄이는데 글자만 `paddingX` 12 inset 에 24px 좁은 maxWidth 로 놓여 줄이 넘쳐 밖으로 나갔다 (사용자 Compare Mode 재현). Text · Label · Heading · Paragraph 는 inset 0 고정이라 padding-left 24 를 써도 글자가 상자 모서리에 붙었다.

## 9. 렌더 identity ↔ 편집 대상 분리 (ADR-248 catalog runtime — 2026-10-04 개정)

- 「증분 step 에서 「이 instance 의 template 이 바뀐 prop 을 묶는가」 는 노드 자신의 정의만이 아니라 record 가 접은 층 (`collapsedSourceIds`) 의 정의 전부로 판정한다 (`compositionRoot.ts` `bindingDependents …」 — **Why (2026-10-15)**: Create component 로 만든 TextField 컴포넌트의 instance 는 정의가 `accepts: {}`라 Label · Description · placeholder 쓰기가 Canvas · Preview 에 다음 구조 변경 뒤에야 반영됐다 (사용자 보고).`{label}` 을 묶는 composite 는 원본 (lib 컴포넌트 instance) 의 정의이고, record 는 그 층을 접어 가장 안쪽 primitive 정의를 든다.
