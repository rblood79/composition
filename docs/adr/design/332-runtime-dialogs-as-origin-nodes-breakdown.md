# ADR-332 breakdown — 실행 중 대화상자를 원본 노드로

> 본문: [ADR-332](../completed/332-runtime-dialogs-as-origin-nodes.md). 이 문서는 구현 상세 (인벤토리 · 구조 · 장치 · 시제품 · Phase · 파일) 의 정본이다. 경로는 따로 적지 않으면 `packages/shared/src/catalog/` 기준.

## 1. 전제

- 방향 (사용자 2026-12-04 「1번 ADR설계 내용부터 정리」): 코드가 그리는 화면도 palette 컴포넌트와 같은 catalog 경로로 그린다.
- 분리 점검 4 질문은 본문 Status 에 있다 (ADR-315 · 320 · 323 이 선행, 323 breakdown F10 의 그리는 길만 대체).
- 사용자 결정 (본문): 1 「고칠수있게」 · 2 「커밋먼저」 · 3 「다른 컴퍼넌트도 open칸을 두고있다 동일한 방식으로」 는 2026-12-04 확정. 4 (번들 몫)는 Phase 0에서 사용자 선택 1로 확정했다. Builder 누적 순증 ≤ 1,448 B이다.
- 12-04 의 하드코딩 수정 (`runtime/dialogParts.components.tsx` 와 그것을 쓰는 여섯 파일 · `Table.css` · 테스트 셋) 은 커밋 `f62fcc63a` 다 (사용자 결정 2 — Phase 0 기준선). 아래 줄 번호는 그 커밋 기준이다.

## 2. 인벤토리 — 화면별 부품과 대응할 원본

「대응 원본」 이 「Phase 0」 인 칸은 Phase 0 에서 실제 화면 · 원본 구조를 대조해 정한다.

### 2.1 Gantt 「Add task」 (`runtime/ganttAddTask.components.tsx:71-171`)

| 지금 (JSX)                                   | 대응 원본 부품                                              | 실행 중 넘기는 것                    |
| -------------------------------------------- | ----------------------------------------------------------- | ------------------------------------ |
| 여는 버튼 (툴바 ActionButton — 이미 노드)    | `DialogTrigger` 로 감싼다 (`component-dialog` 와 같은 모양) | 열림 상태                            |
| `Modal` (`isDismissable`) > `Dialog`         | `type-Modal` > `type-Dialog`                                | 닫힘 처리                            |
| `Heading slot="title"`                       | Heading 원본 (slot title)                                   | — (글자는 작성값 · 기본 = i18n 키)   |
| `Form`                                       | `type-Form`                                                 | `onSubmit`                           |
| `TextField` + Label + `Input` (필수 · focus) | TextField 원본                                              | 값 · `onChange` · `autoFocus`        |
| 「Parent task」 `DialogPicker`               | Select 원본 — 선택지는 항목 record 의 행 (§4.3)             | 선택지 · 값 · `onChange` · 보임 여부 |
| `GanttColorGrid` (`ListBox` + 전용 class)    | Phase 0 — ColorSwatchPicker 원본이 같은 선택 동작인지 대조  | 값 · `onChange` · 보임 여부          |
| `<p role="alert">` (쓰기 실패)               | Phase 0 — Form 의 오류 표시 부품 (수동 role 을 없앤다)      | 보임 여부                            |
| `DialogActions` > `Button` 둘                | ButtonGroup 원본 > Button (secondary · slot close / accent) | `onPress` · `type="submit"`          |

### 2.2 Gantt 「Edit task」 (`runtime/tableTimelineControls.components.tsx:93-175`)

2.1 과 같고 다음이 더 있다.

| 지금 (JSX)                                                                | 대응 원본 부품                        | 실행 중 넘기는 것           |
| ------------------------------------------------------------------------- | ------------------------------------- | --------------------------- |
| `GanttTaskDates` — `DateRangePicker` + `Popover > Dialog > RangeCalendar` | DateRangePicker 원본 (열린 달력 포함) | 값 · `onChange` · 검증 문구 |
| `NumberField` (진행률)                                                    | NumberField 원본                      | 값 · `onChange`             |
| 삭제 `Button` (negative)                                                  | Button 원본 (`variant: negative`)     | `onPress` · 보임 여부       |

시간축 열을 가진 일반 Table과 팔레트 Gantt의 GanttView는 같은 작업 편집기 원본을 한 자리씩 참조한다. GanttView는 `document/ganttOrigins.ts:302`에서 직접 `type-Table`을 조립한다. 양쪽 template에 참조를 등록하고 소유 instance에서 대상과 닫힘을 관리한다.

막대에서 열면 해당 작업·열 때의 binding을 기존 `saveGanttTask`로 보낸다. 빈 시간 칸에서는 `GanttSlot`이 선택한 행·시작·끝과 binding을 `createGanttSchedule`로 보낸다(`runtime/ganttSlot.components.tsx:154`). 생성 모드의 초기 기간과 삭제 버튼의 가시성을 보존한다. 대상이 사라지거나 요약 행으로 바뀌면 기존 편집을 닫고, 제출 시점에 권한과 binding을 다시 확인한다. 툴바에서 날짜 없는 작업을 추가하는 §2.1은 별도 진입점이다.

### 2.3 EventCalendar 일정 대화상자 (`runtime/scheduleEditDialog.components.tsx:83-175`)

EventCalendar 원본은 상세·생성·편집이 공유하는 Modal 한 자리를 항상 제공한다. 폼은 제목·자원·하루 종일·시작·끝·버튼 줄로 구성한다. 기존 일정 선택은 `open(row)`가 가리키는 일정을 읽기 전용에서도 연다. 읽기 전용이면 현재 값과 닫기 동작을 제공하며 빈 칸·생성 버튼은 새 폼을 열 수 없고 저장·삭제도 실행할 수 없다. 쓰기 가능하면 현재 날짜 binding, 행의 storeKey, 제목·자원 등 필드별 권한으로 입력과 동작을 결정한다. 제출·삭제 때 기존 경로가 binding과 권한을 다시 확인한다(`runtime/eventCalendar.components.tsx:227-256,309-320,406-435`).

### 2.4 Table 열 필터 (`runtime/tableColumnFilter.components.tsx:345-540`)

Table이 열 필터 Popover 하나를 소유하고 누른 열 머리글을 닻으로 삼는다. 기존 Dialog > Form의 비교 방식 Select, 문자열 초안의 값 칸, 후보 ListBox(건수·더 읽기), 설명, Clear·Apply를 원본에 둔다.

비교값 칸은 현재 `ValueField`와 같이 TextField 아래에 Label과 Input을 둔다. 숫자·날짜·텍스트는 실제 native input의 `type`으로 구별하고 비교값·범위 끝을 문자열로 보관한다. 숫자에는 min/max를 주지 않으며 소수 입력이 유효하도록 숫자 Input의 실행 속성에 `step="any"`를 준다. 날짜는 `type="date"`의 문자열과 기존 키 동작을 보존한다. TextField의 공개 type 목록에는 number·date가 없으므로 내부 binding이 해당 RAC 필드와 Input을 생성할 때 적용한다(§4.2). 공개 prop 목록은 그대로 사용한다. Apply 시에만 `catalogColumnFilterCondition`으로 변환하며 한쪽이 빈 between 경계는 빈 문자열로 보존한다. Gantt 진행률의 NumberField에는 기존 0~100 제한이 계속 적용된다.

### 2.5 FilterBar · FilterBuilder (`runtime/filterBar.components.tsx` · `filterBarRun.tsx` · `filterBuilder.components.tsx`)

- 조건 값 편집: `DialogTrigger > Popover > Dialog > Heading + SearchField / Input + 선택지 Menu` (`filterBar.components.tsx:213-241` · `:557-595`).
- 필드 · 비교 방식 · 저장된 묶음 메뉴: `MenuTrigger > Popover > Menu > MenuItem` (`filterBar.components.tsx:329` · `:469`, `filterBarRun.tsx:205-206`, `filterBuilder.components.tsx:385` · `:462-485`).
- FilterBuilder 의 조건 나무: `Tree > TreeItem` + 끌기 + 줄마다 Button 9.
- chip 자체는 이미 원본 노드다 (`document/filterBarOrigins.ts` — ADR-320).
- 12-04 에 화면 대조를 하지 않았다 — Phase 0 의 첫 항목.

### 2.6 Cascader 남은 조립 (`runtime/cascaderMenu.components.tsx`)

ADR-326 §4.3 개정 뒤 행은 항목 record 의 renderer 를 지난다. 남은 `Popover` · `Menu` 가 하위 단계의 구조 요소뿐이면 대상에서 빼고 §7 허용 목록에 적는다 — Phase 0 판정.

### 2.7 그 밖의 `runtime/` 파일 — Phase 0 분류

RAC 부품을 직접 import 하는 파일을 세 부류로 가른다.

| 부류             | 뜻                                                        | 이 ADR                                                    |
| ---------------- | --------------------------------------------------------- | --------------------------------------------------------- |
| 노드의 renderer  | 문서 노드 하나를 그 노드의 binding 으로 그린다            | 대상 아님 (이미 catalog 경로)                             |
| 열린 내용        | 코드가 띄우는 Modal · Popover · Menu 안의 부품            | 대상 — F8 표에 더한다                                     |
| 제자리 실행 요소 | 노드 안에 실행 중 끼워 넣는 부품 (칸 편집기 · 표 조작 줄) | 화면 대조 뒤 어긋나면 같은 장치로 이 ADR 의 Phase 에 넣음 |

추정과 실측의 차이는 이 표의 보강으로 흡수한다 (새 ADR 사유가 아니다 — `adr-writing.md` M3).

## 3. 구조

### 3.1 template 자리

| 소유 원본                               | 더하는 부품                                                                     | 서는 조건 (`presentWith`)            |
| --------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------ |
| Gantt (`ganttOrigins.ts`)               | 툴바 「Add task」 자리를 `DialogTrigger > ActionButton + Modal > Dialog > …` 로 | 「Add task」 버튼이 서는 조건 그대로 |
| 일반 Table 원본과 GanttView 원본        | 같은 작업 편집기 원본의 instance 하나씩                                         | 각 표에 시간축 열이 있을 때          |
| 필터 열을 지원하는 일반 Table·GanttView | 열 필터 원본의 instance 하나                                                    | 필터를 켠 열이 있을 때               |
| EventCalendar                           | 상세·생성·편집이 공유하는 Modal                                                 | 항상. 권한은 생성·수정·삭제를 제어   |
| FilterBar                               | 조건 값 편집 `Popover > Dialog > …` · 메뉴 `Popover > Menu > MenuItem (행)`     | 늘                                   |

- 일반 Table과 GanttView의 composite 정의는 모두 `accepts: {}`다. 시간축·필터 자리의 존재 여부는 현재 표의 유효 Column 설정에서 구한다. P4에서 열 추가·제거와 속성 변경 직후 양쪽 원본의 자리가 갱신되는지 측정한다. 이 내부 조건은 작성자가 두 번째 prop으로 동기화할 필요가 없어야 한다.
- 대화상자 부품의 id 는 소유 원본의 template id 규칙을 따른다 (Gantt 는 `navPart` 와 같은 이름 규칙 — `document/ganttIdentity.ts` 가 부품 이름을 돌려준다).

### 3.2 필수 부품

부품 제어가 찾는 부품 (제출 버튼 · 값 필드 · 닫기 버튼) 은 고정 자리다 — 삭제 불가 · 숨김 가능 · 글자와 모양은 편집 가능. Gantt 툴바 부품의 지금 취급과 같게 한다 (Phase 1 에서 그 취급을 코드로 확인하고 다르면 맞춘다 — R8).

## 4. 장치

### 4.1 부품 제어의 일반화

- 지금: `CatalogDomContext.ganttControl(node, element)` 하나 (`runtime/domBinding.runtime.ts:625`, 적용 `runtime/domBinding.components.tsx:571-572`, 주입 `runtime/domBinding.runtime.ts:6382-6388`).
- 소유 renderer가 subtree에 부품 제어를 제공한다. 안쪽 소유자가 자기 부품을 해석하고 나머지는 바깥 소유자에게 넘긴다. 기존 툴바 버튼의 press 연결은 원래 handler와 합성한다.
- 필드·trigger 제어는 binding에 값·권한·핸들러·선택지·열림을 제공한다. 조건부 부품의 표시 여부는 §4.3에서 정한다.
- 모양 속성 (`data-variant` · `data-size` · class · style) 은 제어가 건드리지 않는다 — HC1 의 정적 검사가 제어 코드에서 그 키를 막는다.

### 4.2 값 전달

`nodeTreeField`가 실제 RAC 필드를 생성하는 지점에서 소유자의 실행 값을 반영한 다음 `withI18n`으로 감싼다(`runtime/delegatedDom.runtime.ts:2247-2281`). 날짜·범위는 대상의 RAC DateValue·범위 값으로, 숫자 열 필터는 문자열로 전달한다. 읽기 전용·disabled는 해당 대상의 권한 및 작성자가 설정한 제한을 함께 적용한다. 변경 한 번은 해당 draft에 한 번 반영하며 기존 작성 이벤트도 한 번만 전달한다. 소유자가 제어하는 값에는 필드의 일반 record override가 초깃값을 덮어쓰지 않게 한다. locale provider는 핸들러만 전달하므로 값과 권한을 합성하는 위치는 provider 안의 필드다(`runtime/stateFrames.runtime.ts:89`).

열기 또는 대상 교체 시 대상 데이터로 draft를 초기화하고, 같은 대상을 입력하는 동안 React key를 유지한다. P1에서 한글 조합이 끊기면 독립적인 텍스트 칸에 한해 이름 있는 RAC 입력의 `defaultValue`와 제출 시 FormData를 시험한다. 다른 칸을 바꾸는 입력과 날짜 필드는 제어 상태를 유지한다. 대체 경로도 같은 P1을 통과해야 한다.

### 4.3 실행 중 정해지는 내용

**보임 여부.** 소유자의 대상·권한·draft와 후보 정보를 입력으로, 표시할 부품과 순서를 구하는 순수 함수를 Canvas와 DOM이 함께 쓴다. 계산에는 열 종류, 비교 연산, 상대 날짜 토큰, 후보 유무와 서버 조회 상태를 포함한다. 예를 들어 숫자 열에서 `exists`는 직접 값 칸 0개, `equals`는 1개, `between`은 2개다. boolean·복수 선택은 후보 목록을 사용하고 상대 날짜 토큰을 고르면 직접 날짜 칸은 숨긴다. 공개 화면과 Canvas 레이아웃에서 숨은 칸은 공간을 차지하지 않으며 Layers에는 편집 가능한 원본 주소가 남는다.

**목록과 상태 주소.** 이름·스타일·구조는 반복 행의 공통 template에서 읽는다. Cascader는 각 항목의 `child.id`로 그린다(`runtime/cascader.ts:380`). 하나의 template을 여러 번 그릴 때에는 소유 instance ID, 안정된 항목 ID, template 부품 경로의 튜플로 행별 실행 주소를 만든다. 이 주소를 모든 자손의 runtime props 읽기·쓰기·구독과 이벤트 대상에 일관되게 사용한다. RAC collection key는 항목 ID이고 React key도 재정렬 시 같은 항목을 가리킨다. FilterBuilder는 조건·그룹 ID, Parent task는 작업 키를 사용한다. 필터 후보는 검색이나 페이지 순서가 달라져도 식별할 수 있는 타입과 값으로 구분한다. 각 행은 label·description·권한과 자기 동작을 받는다. 제거된 항목의 실행 상태는 폐기하고 대화상자를 닫을 때 세션 초안을 정리한다. 반복 행은 문서에 저장하지 않으며 Layers는 공통 원본을 편집한다.

## 5. Canvas

- 여는 버튼이 있는 대화상자 (Gantt 「Add task」): `DialogTrigger` 가 이미 열림 소유자다 (`runtime/overlayState.ts:12-24`) — Design 패널의 Open 과 Canvas 그리기가 그대로 온다. 확인할 것: 툴바 안의 `DialogTrigger` 에서 Modal 의 배치 (화면 가운데) 와 Gantt 툴바 레이아웃 (감싸개가 `display: contents` 여야 버튼 자리가 그대로다).
- 여는 버튼이 없는 대화상자 (사용자 결정 3 — 다른 컴포넌트와 같은 Open 칸): 대화상자의 `Modal` · `Popover` 노드가 자기 `isOpen` 을 갖는다. binding 은 이미 받고 (`bindings/Modal.binding.ts:32`, `bindings/Popover.binding.ts:32`), 열림 판정은 본문의 값을 먼저 읽는다 (`catalogOverlayOpen` — `runtime/overlayState.ts:57-66`). 확인할 것 (P5): 소유자 없는 본문의 Open 칸이 Design 패널에 보이는지 (`catalogOwnerDecidedProps` — `runtime/ownerDecidedProps.ts:102` 가 감추지 않는지), 소유 컴포넌트 (Table · EventCalendar) 를 골랐을 때도 그 칸에 닿는 길 (Select 가 안쪽 Popover 대신 자기 Open 을 보이는 것과 같은 편의 — 대화상자가 둘인 Table 은 대화상자 이름으로 두 칸).
- 저장된 Open의 첫 대상은 Canvas·Preview·Publish에서 같은 함수로 정한다. Edit task는 열 수 있는 첫 막대, 열 필터는 현재 사용할 수 있는 첫 필터 열, 조건 값은 값 편집이 가능한 첫 조건이다. EventCalendar는 생성 권한이 있으면 오늘의 새 일정, 읽기 전용이면 현재 보기에 있는 첫 열람 가능 일정이다. 유효 대상이 없으면 닫힌다. 직접 누른 막대·시간 칸·열·일정·조건은 그 대상을 사용한다. Canvas의 표본과 DOM의 초기 draft에는 같은 입력으로 §4.3을 적용한다.
- Popover 로 뜨는 것 (열 필터 · 조건 값 편집) 의 닻: 작성 화면에서는 같은 함수가 선택한 대상의 열 머리글이나 chip으로 둔다.

## 6. Phase 0 시제품

| ID  | 묻는 것                                                 | 방법                                                                                                                                                    | no-go 면                                                                              |
| --- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| P1  | 실제 RAC 필드가 대상 값과 권한을 받고 입력이 유지되는가 | Chrome·WebKit에서 한글 중간 삽입·Tab, locale=ko-KR 날짜 필드의 대상 A→B(12월 1일→4일), B 읽기 전용과 변경 차단, 쓰기 허용 시 콜백 1회                   | §4.2의 입력별 대체 경로를 같은 조건으로 재검증                                        |
| P2  | 반복 원본의 각 행이 자기 상태만 읽고 쓰는가             | Parent task 후보 0·1·200의 선택·키 이동. FilterBuilder 조건 A·B에서 B의 메뉴만 열고 순서를 바꿔 B만 수정. B를 삭제한 뒤 새 조건은 닫힘                  | 행별 runtime 주소·구독·핸들러를 수리하고 동일 입력 재검증                             |
| P3  | 열 필터의 입력 수·값·접근성이 유지되는가                | 숫자 열 exists·equals·between에서 0·1·2칸. -12·125·12.5와 한쪽이 빈 범위를 열기→Apply→다시 열기. 날짜의 native 키 동작·focus를 기준선과 대조            | 편집 가능한 입력 원본과 조건 함수를 수리해 재검증                                     |
| P4  | 두 표 원본의 조건부 자리와 비용이 HC3를 만족하는가      | 일반 Table·GanttView에서 시간축 열 추가·제거, 필터 열 설정·해제. 일반 Table 10개에서 불필요한 record 증가 0과 편집 호출 수를 before/after 대조          | 작성 원본을 보존해 닫힌 본문·반복 행 생성을 지연하고 재측정. 초과하면 해당 Phase 보류 |
| P5  | 작성한 Open이 같은 대상·부품·배치를 보여 주는가         | GanttNav와 두 표 원본, 읽기 전용 달력(기존 일정 1·0개). 숫자 필터 exists에서 안 보이는 값 칸을 Layers에서 편집한 뒤 between으로 바꿔 표시와 편집값 확인 | 대상·가시성·패널 표시를 수리해 재검증                                                 |

기능 또는 비용 기준을 재검증해도 미달이면 해당 Phase를 보류한다. 대안 B처럼 Layers 편집과 Canvas Open을 축소하는 변경은 별도 사용자 결정이 필요하다.

기준선 (같은 Phase): 대화상자마다 접근성 트리 스냅샷 (Chrome · WebKit) · 열기 → 첫 그리기 시간 (production 빌드 · CPU 1x · 4x) · 문서 record 수 · 편집 1 회 비용 · 번들 (일반 `vite build`).

## 7. 정적 검사 (HC1 · HC5)

- 대상 파일 목록 (§2 의 「열린 내용」 부류) 에서 `react-aria-components/*` import 를 허용 목록으로 제한한다. 허용: `Collection` · `Provider` · context 객체 · `I18nProvider` · hook (`useLocale` · `useDragAndDrop` …) · D1 예외가 직접 그리는 요소.
- 부품 제어 코드에서 `data-variant` · `data-size` · `data-fill-style` · `className` · `style` 키 금지.
- `runtime/dialogParts.components.tsx` 부재 · `Table.css` 에 `[data-gantt-task-dialog]` · `.catalog-dialog-actions` · `.gantt-color-label` 부재.
- 새 `*.components.tsx` 가 열린 내용 (`Modal` · `Popover` · `Dialog` import) 을 직접 그리면 실패 — 목록에 넣거나 원본 부품으로 옮긴다.

## 8. Phase

| Phase | 내용                                                                                                    | contract | Gate |
| ----- | ------------------------------------------------------------------------------------------------------- | :------: | ---- |
| 0     | F1 ~ F12 재대조 · §2 화면 대조와 §2.7 분류 · 기준선 · 시제품 P1 ~ P5 · 번들 몫(사용자 결정 4)           |    —     | G0   |
| 1     | 부품 제어 일반화 (§4.1) · 값 전달 (§4.2) · 고정 자리 (§3.2) — Gantt 툴바를 새 장치로 옮김 (동작 변경 0) |    —     | G1   |
| 2     | GanttNav 작업 추가, 일반 Table·GanttView의 막대 편집·빈 시간 칸 생성                                    |    +1    | G2   |
| 3     | EventCalendar 상세·생성·편집 및 읽기 전용                                                               |  (묶음)  | G3   |
| 4     | Table 열 필터                                                                                           |  (묶음)  | G4   |
| 5     | FilterBar · FilterBuilder · §2.7 에서 넘어온 것                                                         |  (묶음)  | G5   |
| 6     | Open 칸 — 여는 버튼 없는 대화상자의 `Modal` · `Popover` Open · Preview 시작 열림 (첫 대상)              |    —     | G6   |
| 7     | `dialogParts` · 전용 CSS 삭제 (삭제 승인) · 정적 검사 · 규칙 문서 · 선행 ADR 대체 표시 · 종결 측정      |    —     | G7   |

- contract: template 이 바뀌는 Phase 2 ~ 5 는 각각 올리게 되지만, 같은 날 이어서 닫는 Phase 는 한 번으로 묶는다. 올리기 전 `git fetch` 로 다른 세션의 번호와 겹치지 않는지 본다.
- 각 Phase 는 닫을 때 커밋 가능한 상태다 — 옮긴 화면은 새 길, 아직 안 옮긴 화면은 `dialogParts` 를 그대로 쓴다.
- Phase 당 판독 1 + 수리 검증 1 (`review-loop-closure.md`).

### 파일

| 영역        | 파일                                                                                                                                                                                                                                                                                |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 원본        | `document/ganttOrigins.ts` · `document/ganttIdentity.ts` · `document/eventCalendarOrigins.ts` · `document/filterBarOrigins.ts` · Table 원본 (생성기 입력 → `document/generated/reusableOriginLibrary.ts`) · `document/types.ts`                                                     |
| 장치        | `runtime/domBinding.runtime.ts` · `runtime/domBinding.components.tsx` · `runtime/delegatedDom.runtime.ts` · `runtime/runtimeStateProps.ts` · `runtime/overlayState.ts`                                                                                                              |
| 화면        | `runtime/ganttNavigation.components.tsx` · `ganttAddTask` · `tableTimelineControls` · `tableTimelineColumn` · `ganttSlot` · `ganttTaskDates` · `ganttColorGrid` · `scheduleEditDialog` · `scheduleDateField` · `tableColumnFilter` · `filterBar` · `filterBarRun` · `filterBuilder` |
| 모양        | `generated/componentRulesTable.ts` (대화상자 안 배치가 rule 에 없을 때만) · `components/styles/Table.css`                                                                                                                                                                           |
| 삭제 (승인) | `runtime/dialogParts.components.tsx`                                                                                                                                                                                                                                                |
| 검사 · live | 정적 검사 1 · 단위 (`adr323GanttTable` · `adr323EventCalendarWindow` · `adr315Columns` 와 FilterBar 쪽) · `apps/builder/scripts/adr332-*-live.mjs`                                                                                                                                  |
| 문서        | `.claude/rules/catalog-subparts.md` (실행 화면 = 원본 부품 + 부품 제어) · `docs/CHANGELOG.md` · ADR-323 breakdown F10 대체 표시                                                                                                                                                     |

## 9. Phase 결과

### Phase 0 실측 (2026-12-04, G0 통과)

- 사용자 결정 4는 선택 1이다. 기준 셸 `f796b932a`의 production initial은 Builder 1,743,552 B, Preview 198,158 B였다. 임시 수정 `f62fcc63a` 이후 Code 보기 변경을 포함한 수치다.
- 실제 Publish 기준 문서에서 Gantt 추가·부모 선택·막대 편집·기간 달력, 일정 생성·하루 목록·상세, 열 메뉴·열 필터, 조건 값·필드 메뉴·비교 메뉴·조건 편집기, Cascader를 열었다. 14개 경로 각각 Chrome 1×·4×와 WebKit 1×에서 3회 측정했다. 스냅샷·focus·Tab·Escape·시간은 run의 `artifacts/baseline`에 있다. WebKit은 종료 시 ResizeObserver 진단 3건을 냈다. 이 측정은 전환 전 대조군이다.
- P1. Chrome의 CDP IME로 ‘가다’ 중간에 ‘나’를 넣은 뒤 같은 input에 focus와 커서 2가 유지됐다. WebKit은 합성 이벤트와 실제 텍스트 삽입으로 같은 결과를 확인했다. 두 브라우저에서 ko-KR 날짜 1일→4일, 읽기 전용 변경 차단, 허용 후 5일·콜백 1회를 확인했다.
- P2. 두 브라우저에서 부모 후보 0·1·200과 마지막 항목 키 선택, B 메뉴 열기→재정렬→B만 수정→B 삭제→C 닫힘을 확인했다. 실제 Select·MenuTrigger와 시제품의 행별 runtime 주소를 사용했다.
- P3. TextField에만 type을 주면 자식 Input이 text였다. 실제 Input에도 실행 type 및 숫자 step을 전달한 뒤 숫자 −12·125·12.5, 양쪽 각각 한쪽이 빈 범위와 날짜 문자열이 Apply 후 다시 열어도 보존됐다. Chrome·WebKit에서 같은 Form을 연 뒤 날짜 입력의 방향키 네 번과 Tab의 값·포커스 이동을 기존 Publish와 대조했다.
- P4. 시제품 Library에서 시간축·필터 조건을 바꾸면 해당 자리만 생겼다. 일반 Table 10개는 기준·시제품 모두 421 records, 열 이름 변경당 Rust solve 1회였다. 자리 판정 코드만 넣은 production Builder는 1,743,848 B(+296 B)였다. 이 수치에는 최종 원본과 제어 코드가 들어 있지 않다.
- P5. 일반 모드에서 Design 패널의 Open 버튼으로 GanttNav, GanttView와 일반 시간축 Table, 일정 생성·읽기 전용 상세·빈 달력, 숫자 열 필터 세 비교 방식을 확인했다. 막대 편집의 첫 값은 각각 Project brief와 Plain table task였다. 읽기 전용 달력은 Project kickoff를 열고 빈 달력은 닫혔다. 숫자 필터는 입력 0·1·2개였고, 숨은 끝 칸을 Layers에서 선택해 바꾼 라벨이 between에서도 유지됐다. Canvas와 Publish의 실제 모달 사각형은 일치했고 열 필터 위치 차이는 0.43 CSS px 이내였다.
- 비교 모드에서는 같은 문서의 Preview iframe도 첫 대상과 값을 표시했다. Layers에서 끝 칸을 고른 뒤 Design의 Label에 입력하면 iframe이 포커스를 가져가고 override가 생기지 않거나 일부 글자만 저장됐다. 마지막 재현에서는 선택 행이 그대로인 채 포커스가 `previewFrame`으로 이동했고, 입력한 `Upper limit` 대신 `UText Field`가 남았다. iframe에 편집 중 `inert`를 적용한 수리 시제품은 한 번에 값을 채웠을 때 저장됐으나, 실제 키를 연속 입력하고 Tab으로 확정하는 전체 재검증에서 실패했다. 이 변경은 적용을 해제했고 로컬 run에 패치를 남겼다.

#### 화면별 기준선과 비용

- 19개 열기 경로를 Chrome 1×·4×, WebKit 1×에서 각각 세 번 측정했다. 기존 14개에 저장된 필터, 조건 행 동작, 조건 비교, 행 고정, 셀 편집을 더했다. 총 171개 표본의 경로별 중앙값은 run의 `artifacts/baseline-medians.json`에 있다. Gantt 막대 편집은 각각 28.8·136.9·67.0ms, 열 필터는 219.2·362.5·151.0ms였다. 같은 화면에 놓은 팔레트 TextField의 Input은 18px·padding 0, 조건 값 대화상자의 직접 그린 Input은 32px·padding 5px 12px였다.
- F8 추가 범위는 `eventCalendar.components`의 하루 목록 Popover·Dialog, `tableOperationsDom.components`의 열 메뉴와 행 고정 메뉴, `editableCell.components`의 Popover와 저장·취소 버튼이다. 셀의 편집 Form과 필드는 이미 원본이다. Cascader의 일반 행은 항목 원본에 연결되며, 하위 단계 컨테이너와 별도로 로딩·재시도 행이 있다. 실제 Chrome에서 자식 조회 500 후 재시도로 항목이 나타나는 경로를 확인했다. 재시도 행은 Phase 5 대상이다. 원본 renderer와 context·드래그·가상화 공급자는 열린 내용의 부품 목록에서 제외했다.
- 기준 문서의 record는 646개였다. 일반 Table 10개 중 한 표에 시간축과 필터를 함께 켜면 기준 421개, 시제품 605개로 184개 늘었다. 같은 열 이름 편집당 Rust solve는 양쪽 1회였다. 이 값은 작은 시제품의 비용이며 완성된 대화상자 원본의 예산 승인 근거로 사용할 수 없다.
- 자동화의 보조 캡처에서 초기 배치 중 막대 클릭이 열림으로 이어지지 않은 표본은 타임아웃으로 남겼다. 완료한 기준 표본의 시작점은 열린 내용을 요청한 pointerdown이다. WebKit의 한글 검사는 합성 조합 이벤트와 텍스트 입력을 사용했다.

#### 첫 재검증과 수리

| 측정 대상                                                                               | Builder initial gzip |
| --------------------------------------------------------------------------------------- | -------------------: |
| 실행 전 production 기준선                                                               |          1,743,552 B |
| 대상을 즉시 계산한 시제품                                                               |          1,756,547 B |
| 열린 본문에서만 대상 코드를 요청하고 열 위치를 보정한 중간 시제품                       |          1,744,744 B |
| 열 필터 위치 코드 지연 로드·대상 계산 공유·비교 모드 입력 수리까지 포함한 재검증 시제품 |          1,745,242 B |
| 현재 작업 트리의 일반 제품 빌드 (시제품 원본 미등록·실패한 포커스 처리 제외)            |          1,744,494 B |

실패한 비교 모드 포커스 수리를 제외한 같은 시제품도 다시 빌드했다. Builder initial은 **1,745,147 B**로 상한보다 147 B 컸다. 저장소에 남긴 재현용 Vite 설정으로도 1,745,135 B(+135 B 초과)였다. 그 사이 HEAD에 추가된 `6eb3dc922`의 변경 파일은 ADR-334 문서뿐이었다.

결정 4의 상한은 1,745,000 B이다. 재검증 시제품은 기준선 대비 +1,690 B, 절대 상한 대비 +242 B였다. 현재 일반 제품 빌드의 Preview initial은 198,157 B였다. 비교 모드 입력과 시제품의 누적 번들이 §6의 재검증 기준을 충족하지 못해 G0를 보류한다. 재개 판정에는 같은 문서의 연속 키 입력 후 원본 override 보존과 시제품 원본을 실은 production 빌드의 상한 통과가 모두 필요하다. Phase 1~7, contract 승격, 기존 대화상자 삭제는 미실행이다.

비교 모드 재현은 `apps/builder/scripts/adr332-open-live.mjs`의 기본 경로다. 같은 스크립트의 `--canvas-only`가 일반 모드 대조군이다. 시제품 번들은 저장소 루트에서 `pnpm -F @composition/builder exec vite build --config scripts/adr332-prototype-build.config.mts --manifest --outDir /tmp/composition-adr332-g0-repro`로 생성하고 `adr209-bundle-closure.mjs`의 `index.html` initial gzip으로 판정한다.

#### G0 통과

React Aria의 FocusScope와 Dialog가 비교 iframe이 포커스를 잃은 뒤 수행하는 자동 복구를 해당 iframe에서만 제한했다. Chrome과 WebKit에서 Layers의 숨은 값 칸에 키보드로 `Upper limit` 전체를 입력하고 Tab으로 확정한 뒤, between에서 같은 원본 라벨을 확인했다. 두 브라우저 모두 모달 안을 클릭하고 Tab을 누르면 다음 컨트롤이 모달 안에서 포커스를 받았다. 9개 저장 Open 상태의 Publish·Preview 입력값과 Canvas·Publish 배치를 대조했다. 빈 달력은 세 표면에서 닫혔다.

시제품과 같은 원본 생성 경로를 사용한 production 빌드에서 Builder initial은 **1,744,990 B**였다. 기준 대비 +1,438 B, 절대 상한까지 10 B다. 대상 데이터 해석을 열린 대화상자의 lazy 모듈로 옮기고, primitive와 composite가 가리키는 실제 대화상자 층을 한 함수로 찾는다. run의 `artifacts/surface-bundle.json`, `artifacts/compare-interaction/p5-builder.json`, `artifacts/webkit-compare/p5-builder.json`에 결과가 있다.

실행 기록은 로컬 `.agent/runs/20261204-133442-adr-332-phase-0-7/`에 있다.

### Phase 1 (G1 통과)

Gantt 툴바를 공용 부품 제어로 옮겼다. 안쪽 소유자가 처리하지 않는 부품은 바깥 소유자가 받는다. 필드의 값과 권한은 locale provider 안의 RAC 필드에서 결합한다. 같은 문서의 일반 필드와 원본 이벤트는 기존 handler 합성을 사용한다. GanttNav가 조작하는 자리는 Library template에서 고정한다. 원본 잠금 전후에 Delete 거절, desktop 숨기기, Undo, 작성한 라벨 보존을 workspace 명령으로 확인했다.

Chrome·WebKit에서 변경 전후 툴바의 접근성 트리와 기간 변경·줌·추가·닫기 결과가 일치했다. 같은 필드에서 한글 중간 삽입과 ko-KR 날짜 대상 교체·권한·콜백 1회를 재검증했고, 소유자 연결을 제거하면 제목 초깃값과 날짜가 사라졌다. Gantt와 조건부 부품 관련 44건, 구조·원본 잠금·필드 출처 25건을 검증했다. 툴바에 필요한 번역과 지연 로드 대화상자의 번역을 분리한 뒤 시제품 포함 Builder initial은 1,744,027 B (G0 대비 −963 B)였다. 상세 결과는 run의 `artifacts/g1-*`에 있다.

### Phase 2 (G2 통과)

contract 97에서 GanttNav의 작업 추가와 두 시간축 표가 공유하는 편집기 원본을 제품 Library에 등록했다. 구버전(96) 거절과 신버전 열기를 확인했다. Chrome과 WebKit에서 같은 contract 97 문서를 Publish에 열어 한글 제목, 상위 작업, 색상을 저장하고 다시 열었다. GanttView와 일반 시간축 Table의 선택한 막대를 수정한 뒤 같은 표의 빈 칸에서 새 일정을 만들었다. 각 제목이 해당 표에 딱 한 번 나타났다. 일반 표 10개는 421 records이고 열 이름 변경당 Rust solve는 1회다.

색상 키가 다른 Accent와 Informative는 같은 RGB를 쓸 수 있다. RAC ColorSwatchPicker는 두 항목을 같은 키로 읽어 열기에 실패했다. ListBoxItem은 저장할 의미 키로 선택하고 ColorSwatch는 색상 표시를 맡는다. 실제 원본에 색상 행을 한 번 두고 후보별로 그렸다.

| 경로           | Chrome 1× 기준 → 현재 | Chrome 4× 기준 → 현재 | WebKit 기준 → 현재 |
| -------------- | --------------------- | --------------------- | ------------------ |
| 작업 추가      | 25.6 → 38.4 ms        | 94.7 → 138.4 ms       | 63 → 76 ms         |
| 작업 편집      | 28.8 → 41.9 ms        | 136.9 → 157.4 ms      | 67 → 76 ms         |
| 상위 작업 목록 | 35.8 → 35.5 ms        | 68.3 → 71.7 ms        | 37 → 45 ms         |
| 기간 달력      | 37.1 → 32.5 ms        | 95.0 → 97.2 ms        | 47 → 60 ms         |

production Publish에서 조건마다 3회 측정했다. 부모 선택 목록은 원본 행을 한 번 구독하고 각 항목에는 고유 키와 라벨을 전달한다. 전환 전 접근성 트리를 보존했고 열기 12개 조건이 G0의 1.5배 이내다. 작업 추가는 Chrome 4×에서 이전 수리판 146.8 ms에서 138.4 ms로 줄었다.

Chrome·WebKit의 네 경로 모두 이전 제품과 접근성 트리가 일치했다. 기간 달력에서 Tab은 이전 달 버튼으로, 작업 추가에서 Esc는 원래 버튼으로 이동했다. 두 종류의 표에서 Enter로 제목을 저장하고 빈 칸에서 일정을 생성했다. Chrome에서 동작 줄 크기와 닫기 버튼 variant를 바꾸자 높이가 32 px에서 48 px로 바뀌었다. 두 설정 모두 같은 화면의 팔레트 버튼과 크기·글꼴·여백·색이 일치했다.

Builder initial은 1,744,898 B(상한 1,745,000 B), Preview는 198,156 B다. 인접 테스트 47건과 preflight가 통과했다. 실행 근거는 run의 `artifacts/g2-rows-medians.json`, `g2-rows-crud.log`, `g2-rows-bundle.json`, `g2-stable-preflight.log`에 있다.

### Phase 3 (G3 통과)

EventCalendar가 원본 Modal 하나로 생성·편집·읽기 전용 상세를 연다. 제목·자원·종일·시작·끝과 동작 버튼을 편집할 수 있다. 같은 contract 97에서 G2 때 저장한 문서와 G3 달력을 각각 Chrome과 WebKit의 production Publish로 열었다. 두 문서에서 일정 생성·종일 전환·수정·삭제를 확인했다. 읽기 전용 일정은 상세와 닫기만 제공했다. ko-KR의 연·월·일 순서, 방향키로 일 변경, 다른 일정으로 전환한 뒤 일 값이 23으로 갱신되는 것을 확인했다.

생성·기존 일정 상세·하루 목록의 접근성 트리와 Tab·Esc 포커스는 G0와 일치한다. 세 경로 모두 브라우저별 3회 중앙값이 G0의 1.5배 이내였다.

| 경로           | Chrome 1×       | Chrome 4×        | WebKit      |
| -------------- | --------------- | ---------------- | ----------- |
| 일정 생성      | 336.7 → 35.9 ms | 401.3 → 177.7 ms | 375 → 85 ms |
| 기존 일정 상세 | 336.7 → 37.4 ms | 363.2 → 101.3 ms | 336 → 37 ms |
| 하루 목록      | 24.2 → 25.3 ms  | 93.7 → 96.8 ms   | 65 → 66 ms  |

제목 입력과 라벨의 글꼴·색·높이·여백·모서리가 같은 문서의 팔레트 TextField와 일치했다. Builder initial은 1,743,212 B, Preview는 198,156 B였다. 읽기 전용·필드별 권한·쓰기 실패 재시도·복합 키 삭제는 인접 테스트로 확인했다. 검증 기록은 run의 `artifacts/g3-release-medians.json`, `g3-crud.log`, `g3-prior-doc.log`, `g3-form-release-unit.log`, `g3-owner-unit.log`에 있다.

### Phase 4 (G4 보류)

production Publish에서 열 필터를 처음 열 때까지 걸린 시간을 같은 조건으로 3회씩 재측정했다. 닫힌 필터 본문의 생성을 열 때까지 미루고, 열 때 갱신하는 범위를 해당 필터로 좁힌 뒤에도 세 조건 모두 G0의 1.5배를 넘었다. §6의 비용 기준에 따라 G4를 보류했다. G5–G7은 미착수다.

| 조건      | G0 중앙값 | 허용 상한 | G4 재측정 중앙값 |
| --------- | --------: | --------: | ---------------: |
| Chrome 1× |  219.2 ms |  328.8 ms |         432.7 ms |
| Chrome 4× |  362.5 ms | 543.75 ms |         808.3 ms |
| WebKit    |    151 ms |  226.5 ms |           470 ms |

Chrome과 WebKit에서 음수·소수·한쪽 범위·값 존재 조건·날짜를 적용하고 다시 열어 확인했다. 접근성 트리, Tab 이동, Esc 후 포커스 복귀가 G0와 일치했다. 일반 표 10개의 record는 421개였고, 기능을 켠 조건에서는 닫힌 본문 생성을 미룬 뒤 804개에서 605개로 줄었다. 5,000행 × 20열 가상 표에서 열 메뉴를 양쪽에 켜고 열 이름을 네 번 바꿨다. 필터를 끄고 켰을 때 Rust 방문 수는 매회 각각 46이었고 resolver 방문 수는 1,274에서 1,275로 늘었다. Builder initial은 1,744,372 B로 상한 1,745,000 B 이내였다.

실측은 run의 `artifacts/g4-region-medians.json`, `g4-region-crud.log`, `g4-region-bundle.json`, `g4-large-menu-edit.log`에 있다.

### 기능 구현과 성능 최적화 순서 변경

2026-12-04 사용자 결정 「보류 조건이라도 완료까지 진행해 완료후 최적화 진행해」에 따라 G4의 첫 열기 실측을 보존하고 G5에 착수했다. G5–G7 기능 검증 뒤 같은 조건으로 G4를 최적화하고 HC3를 판정한다.

### Phase 5 중간 검증

기존 contract 97 문서를 production Publish로 열어 Chrome 1×·4× 및 WebKit에서 저장된 필터, 비교 메뉴, 값 편집기, 조건 편집기와 행 동작 메뉴가 열리는 것을 확인했다. 같은 세 조건에서 달력 하루 목록과 기존 일정 상세도 열렸다. 필터·조건 편집기·달력 인접 테스트 57개가 통과했다. G5 전체의 재정렬·삭제 후 행 상태, 나머지 표·Cascader 경로와 G6·G7은 후속 검증 대상이다. 사용자는 이전 파일을 새 경로 검증 후 삭제하도록 승인했다.

2026-12-04 G5 후속 검증에서 Chrome·WebKit 모두 조건 이동·수정·삭제 뒤 같은 필드의 다른 조건 보존, 키보드·포인터 재정렬 9개, Cascader 비동기 목록 12개를 통과했다. 표의 행 고정·해제, 셀 편집 취소·재개·저장도 양쪽에서 확인했다. 서버 facet 인접 테스트를 실제 열 필터 원본에 연결한 뒤 기존 열 필터와 일정 편집기 파일을 삭제했다. G6의 저장된 Open에 대한 Canvas·Publish 좌표 대조를 진행 중이다.

### Phase 4 재측정 및 Phase 5 완료

- 열 메뉴를 열 때 필터 모듈을 준비하고, 후보가 50개를 넘으면 RAC Virtualizer가 보이는 행을 그린다. 200개 후보의 첫 열기 중앙값은 Chrome 1× 84 ms, Chrome 4× 278 ms, WebKit 134 ms였다. 각 상한은 328.8, 543.75, 226.5 ms다.
- 5,000행·20열 표에서 비활성·활성 편집의 레이아웃 계산은 각각 46회였다. 문서 해석 방문은 1,583·1,584회였다. 일반 표의 고정 메뉴에 데이터 행을 투영하던 경로를 제거했다.
- 조건 편집기는 같은 필드의 조건을 개별적으로 편집·삭제하고 키보드·포인터로 세 단계 그룹에서 이동한다. Cascader는 로딩·실패·재시도를, 표는 행 고정·해제와 셀 저장·취소를 Chrome 및 WebKit에서 검증했다.
- 두 브라우저에서 Gantt·일반 시간축 표의 작업 생성·수정·삭제, 달력 쓰기·읽기 전용 상세, 숫자·날짜 필터의 재열기를 확인하고 이전 대화상자·전용 보조 컴포넌트 8개와 전용 CSS를 삭제했다. 정적 검사에서 삭제 경로와 전용 스타일의 재도입을 확인한다.

### Phase 6 저장된 Open

Builder에서 Open을 저장한 문서를 production Publish로 다시 열었다. Gantt 작업 추가·편집, 일반 시간축 표 작업 편집, 달력 생성·읽기 전용 상세·대상 없음, 열 필터의 exists·equals·between을 Chrome과 WebKit에서 확인했다. 대상이 없는 달력의 편집기는 닫혀 있었고, 세 필터의 직접 입력은 각각 0·1·2개였다. Layers에서 숨은 입력의 라벨을 바꾸고 조건을 전환했을 때 새 라벨이 나타났으며 Undo·Redo가 Open을 복원했다. Canvas와 실행 화면에서 모달 경계는 일치했고 열 필터 경계의 최대 차이는 0.43 CSS px였다.

### Phase 7 삭제와 번들

기존 대화상자 경로를 삭제한 뒤 Gantt·달력·표 필터·행 고정·셀 편집 동작을 두 브라우저에서 다시 실행했다. 속성 패널은 바인딩된 목록 또는 표·열을 선택할 때 해당 설정을 불러온다. production 첫 로드 JS gzip은 Builder 1,739,055 B, Preview 198,158 B였다. Phase 0 대비 Builder −4,497 B, Preview 0 B로 ADR-201 번들 게이트를 통과했다.

최종 측정은 19개 화면 × 세 환경 × 각 3회다. 화면별 첫 열기 중앙값 57개가 모두 Phase 0의 1.5배 이내였다. 아래는 열 필터와 조건 편집 경로의 최종값이다.

| 열린 화면         | Chrome 1× | Chrome 4× | WebKit |
| ----------------- | --------: | --------: | -----: |
| 표 열 필터        |   90.6 ms |  423.2 ms | 166 ms |
| FilterBar 조건 값 |   36.2 ms |  145.4 ms |  93 ms |
| 조건 편집기       |   30.2 ms |  148.8 ms |  77 ms |

실행 기록은 로컬 `.agent/runs/20261204-133442-adr-332-phase-0-7/artifacts/`의 `g7-final-medians.json`, `g7-saved-{chrome,webkit}/p5-builder.json`, `g7-final-bundle-gate.json`에 있다.

저장소 전체 `gate:perf-ratchet`은 중간 커밋과 최종 런타임 소스 스냅샷(`2a61083fe`)에서 각각 같은 코드를 두 번 측정했으나 카운터가 달라 `unmeasurable`로 종료했다. 위 표의 첫 열기 시간과 5,000행·20열 편집 횟수는 ADR-332 전용 프로브에서 측정했다.

### 종결 후 반복 조회와 부품 탐색 개선

Chrome production Publish에서 같은 문서로 다시 측정했다. 서버 후보를 지원하는 열의 `exists` 필터를 두 번 열었을 때 후보 요청은 2회에서 0회로 줄었다. 조건 1개·10개에서 원본 부품을 방문한 횟수는 각각 310·1,714회에서 최초 54회로 줄었고, 같은 편집기를 다시 열었을 때 추가 방문은 0회였다. 필드 검색에 두 글자를 입력할 때도 인덱스를 다시 만들지 않았다. 닫힌 팝업 편집기의 초기 실행·JS 요청은 0회, 첫 열기에서 편집기 JS 요청은 1회였다.

조건 편집기의 첫 열기 중앙값은 Chrome 1× 30.4 ms, 4× 113.9 ms, WebKit 65 ms였다. 수정 후 Builder 초기 JS gzip은 1,739,053 B, Preview는 198,157 B였다. Builder에서 생성한 문서의 키보드·포인터 조건 그룹 편집 9개와 Chrome·WebKit의 동일 조건행 재정렬·수정·삭제를 확인했다.
