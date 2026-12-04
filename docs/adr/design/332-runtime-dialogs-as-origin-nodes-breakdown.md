# ADR-332 breakdown — 실행 중 대화상자를 원본 노드로

> 본문: [ADR-332](../332-runtime-dialogs-as-origin-nodes.md). 이 문서는 구현 상세 (인벤토리 · 구조 · 장치 · 시제품 · Phase · 파일) 의 정본이다. 경로는 따로 적지 않으면 `packages/shared/src/catalog/` 기준.

## 1. 전제

- 방향 (사용자 2026-12-04 「1번 ADR설계 내용부터 정리」): 코드가 그리는 화면도 palette 컴포넌트와 같은 catalog 경로로 그린다.
- 분리 점검 4 질문은 본문 Status 에 있다 (ADR-315 · 320 · 323 이 선행, 323 breakdown F10 의 그리는 길만 대체).
- 사용자 결정 (본문): 1 「고칠수있게」 · 2 「커밋먼저」 · 3 「다른 컴퍼넌트도 open칸을 두고있다 동일한 방식으로」 는 2026-12-04 확정. 4 (번들 몫) 는 Phase 0 끝에 묻고, 답이 오기 전에는 Phase 1 을 시작하지 않는다.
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

(Phase 를 닫을 때 적는다.)
