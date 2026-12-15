# catalog-subparts.md — 사건 · 실측 기록 (Why)

> [catalog-subparts.md](../../../../rules/catalog-subparts.md) 의 항목에서 옮긴 이력 · 사건 기록 (2026-12-03, 경로별 rule 자동 로드 크기 축소). 규칙 문장은 rule 에 그대로 있고, 각 항목 앞의 인용이 그 규칙의 첫머리다. 같은 증상을 디버깅할 때 · 규칙을 바꾸거나 예외를 판단할 때 읽는다.

## 열린 대화상자 부품 · 고정 부품

- **원본 부품 판정 (2026-12-04)** — 잠금 해제한 Gantt nav의 작업 추가·열 필터·달력 하루 목록이 표본과 DOM 대화상자를 잃었다. 열 필터 between의 「From」 치환은 `ruleId === "Label"` 조건이라 한 번도 실행되지 않았다. Cascader의 로딩·재시도 행이 행 항목으로 잡혀 데이터 연결 뒤 데이터 행이 사라졌다. Table의 메뉴·편집기 부품 때문에 Code 보기가 `<TableHeader>` 대신 `<Slot>`을 썼다.

- 「고정 부품은 Code 보기의 위치 · slot 채움도 아니다 — 소유 노드(루트 slot 채움)도 같다」 — **Why (2026-12-05)**: 놓은 Gantt · EventCalendar 는 부품을 소유 노드 (루트 `Parts` slot 채움) 로 갖는다. 그 노드는 `fixedPartOf` 를 달고도 Code 보기 생성기의 노드 children 경로로 쓰였다 — 검사는 원본 template 자리를 쓰는 길 (`writePositions`) 에만 있었다. 그래서 페이지 코드 끝에 작업 편집기가 `<Modal><Slot name="button-group/Buttons">` (버튼만) 로, 작업 추가 버튼 안에 Form 과 「Parent task」 Select 원본의 표본 항목 (Aardvark …) 이 나왔다 (사용자 보고). 수리: `codeView/generate.ts` 의 소유 노드 목록에 `codeViewRuntimePart`. 회귀 `adr334GanttCodeView` (Gantt · EventCalendar, 원복 RED 2).

- 「Canvas 는 같은 원본에 현재 대상의 값을 투영한다」 — **Why (2026-12-05)**: Gantt 작업 추가의 「Parent task」 Select 를 Open 하면 Canvas 는 Select 원본의 표본 항목을 그렸다 (표본 투영에 Parent 칸이 없었다). 투영을 더한 뒤에도 셋이 더 갈렸다 — 피커의 ListBox 아래 ListBox 원본 instance 가 한 겹 더 있어 그 instance 를 행 틀로 쓰면 표본 4 × 목록 8 이 됐고 (가장 안쪽 ListBox 의 첫 항목이 틀), Select 를 열 때의 가지 친 재해석은 DialogTrigger 의 자식이 Modal 경로만 남아 작업 추가 trigger 판정 (`ganttAddTaskNode`) 이 거짓이라 투영을 건너뛰었고, SelectValue 는 투영 전에 `{placeholder}` 로 묶여 값을 바꿔도 「Choose an option…」 였다. 회귀 `adr334GanttDialogOpen`.
- 열린 overlay 안 피커 목록의 자리 — **Why (2026-12-05)**: 목록 자리 계산 (`compositionRoot.ts` 의 anchor 절대 좌표) 이 열린 Modal 에서 멈출 때 Modal 의 부모 기준 rect 를 화면 좌표처럼 더했다. trigger 가 툴바 x≈458 에 있어 목록이 그만큼 왼쪽에 떴다 (기존 시험은 trigger 가 x 0 이라 드러나지 않았다). 열린 overlay 는 자기 배치값 (`overlayPlacements`) 을 기준으로 쓴다.

## field 가족의 부품 노드

- 「field 가족의 부품 노드 (ADR-253 Phase 3)」 — 2026-10-07 결정이고, ADR-923 Phase 5 후속의 2026-09-03 · 09-04 판정을 대체했다. 이 파일은 2026-10-15 ssot-hierarchy.md 에서 분리됐다.
- 「field 의 control `Group` 은 자기 style 의 주인이다」 — 2026-11-13 사용자 보고 「ComboBox · DatePicker 의 Group Layout 탭 사용 안 됨」. 그전에는 두 축 모두 부모 소유였다.
- 「SearchField 는 S2 대로 `SearchField > Label + Group(Icon + Input + Button) + …`」 — 2026-11-13 사용자 「NumberField 처럼 S2 구조로」. 전에는 ADR-256 G5 예제 5 의 레퍼런스 grid 였다: 글리프 · 지우기 버튼을 margin 으로 Input 위에 겹쳤다.
- 「앞 글자 없이도 상자 Group」 — **Why (2026-11-13)**: 버튼 margin 으로 주자 Group 의 right padding · gap 이 0 으로 보이고 고쳐도 margin 이 남아 화면과 맞지 않았다 (사용자 보고). TextField · TextArea · ColorField · DateField · TimeField 의 Group 상자화는 2026-11-14 사용자 「S2 구조 패턴으로」. prefix 를 지워도 Group 이 남는 것 · 그전에 저장된 문서를 마이그레이션하지 않는 것도 사용자 2026-11-14 결정 (prefix 를 넣을 때 감싸던 분기도 삭제).
- 「quiet — Select (trigger Button) 는 Button rule 의 `isPicker` · `isQuiet` 가지」 — 커밋 71922bd0f (S2 Picker quiet: 테두리 · 여백 0, focus 는 밑줄 inset shadow). Canvas 가 `quietStyles.ts` 의 rootSelectors 를 읽는 것은 ADR-253 Round 3 수리. DateRangePicker 의 `isQuiet` 제외는 2026-10-07 ADR-253 후속.
- 「라벨 행 · 앞 글자 · 도움말 (ADR-259)」 — 2026-10-13. 도움말 구조는 2026-11-18, 행을 늘 두는 것은 2026-11-18 사용자 결정 「노드로 늘 둠」.
- 「date field 상자 = TextField 와 같은 S2 `FieldGroup`」 — **Why (2026-11-09)**: S2 는 DateField · DatePicker · DateRangePicker 상자를 TextField 와 같은 `fieldGroupStyles` 로 그리는데, 3ca03f661 이 Input 만 옮겨 날짜 상자가 1px · accent outline 으로 남았다. range Group 은 2026-11-14 부터 공용 field 상자다. 그전에는 칠을 Canvas 사본 (`DATE_RANGE_GROUP_PAINT`) 이 part rule 로 DOM inline 에 새어 시트의 focus · hover 테두리를 덮어 DOM 이 따로 걸렀다 — 사본 · 거르기 모두 삭제. 부모 part rule 이 자식 `visual` 에 준 값은 `catalogAuthoredVisual` 이 「작성값」 으로 분류해 DOM inline 으로 샌다 (ADR-300 Phase 3, 2026-11-03: SideNav chevron Button 의 manual part visual 이 DOM inline `background-color` · `border-radius` 로 샜고, Button part rule 이 안 Icon 에 준 흰 색이 「작성 색이 없으면 소유자 색」 판정을 막아 펼친 chevron glyph 가 Canvas · DOM 둘 다 흰색이었다 — 대칭이라 Canvas ↔ DOM 하니스가 못 잡았고 「glyph 색 = DOM 행 computed 색」 단언을 더한 뒤에야 RED). Canvas 에만 필요한 값은 part rule 이 아니라 Canvas 전용 경로에 둔다.

## 오버레이 · 컬렉션 · 감싸개

- 「오버레이 본체 = slot (ADR-278)」 — 2026-10-21. **Why**: ADR-279 로 원본이 Local page 에 서자 Dialog · Popover 컴포넌트의 본체가 Canvas 에서 0×0 (`display: none`) 이라 Design 패널은 240 을 보여도 편집할 상자가 없었다. picker 의 Popover 는 본체가 부품이라 slot 이 아니다 (Local 카드에서도 닫힌 채).
- 「컬렉션 빈 상태 = 직계 자식 IllustratedMessage」 — 사용자 결정 2026-10-23.

## 제목 · 설명 · 글자

- 「바탕의 제목 · 설명 (ADR-254)」 — 2026-10-07. **Why (2026-11-09)**: Description 사다리가 field 도움말 (S2 `controlFont` 12 · 14 · 16) 로 한 단계 오른 뒤에도 field 밖 instance 가 옛 사다리 기준 크기를 들고 있어 Tooltip 이 12 → 14, IllustratedMessage · InlineAlert 설명이 S2 보다 2px 컸다. Card 예외는 사용자 결정 2026-10-11.
- 「원본이 prop 으로 고르는 값 · 자리」 — S2 체크리스트 §9.3 AlertDialog, 사용자 결정 2026-11-23 · contract 77.
- 「Button · ToggleButton 의 글자 · 글리프 (ADR-276)」 — 2026-10-20. **Why (2026-10-30)**: 글자 Text 에 Canvas 휴지 색이 inline 으로 박혀, Preview 에서 클릭으로 선택하면 (RAC `[data-selected]` 가 버튼 색만 바꾼다) 글자가 배경과 같은 색이 되어 사라졌다 — Properties `isSelected` 로는 재현되지 않는다 (휴지 색이 선택 색으로 다시 계산된다). IconButton origin · 팔레트 항목 삭제는 contract 43.
- 「Button 모양 = S2 pill, 필드 안 버튼은 크기 모서리」 — 2026-10-28 사용자 「Button 모서리를 S2 처럼」. **Why**: 크기 모서리만 pill 로 바꾸면 Select 트리거 · NumberField 증감까지 pill 이 된다 (ADR-253 이 그 모양을 Button 규칙에 둔다).

## 묶음 · indicator · 조작기 노드

- 「그룹 항목 묶음 노드 — RadioItems · CheckboxItems (ADR-251)」 — 2026-10-03. **Why (2026-11-13 전수 감사)**: 전에는 DOM 이 작성 style 을 버리고 Canvas 는 그려, 패널의 padding 이 Canvas 에만 보였다.
- 「StepList · Rating (ADR-321)」 — 2026-11-27. Rating 모드를 바꿀 때 이름 붙인 상태를 맞추는 이유: 이전에는 표시 전용 3.5 를 입력으로 전환하면 폼에 4, 상태에 3.5 가 남았다.
