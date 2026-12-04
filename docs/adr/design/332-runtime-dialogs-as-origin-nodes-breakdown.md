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

소유자: 시간축 열을 가진 Table. 여는 버튼이 없다 (막대 더블클릭 · 키) — 열림은 실행 중 상태다.

### 2.3 EventCalendar 일정 대화상자 (`runtime/scheduleEditDialog.components.tsx:83-175`)

`Modal > Dialog > Heading + Form > TextField (제목) + TextField (자원) + Checkbox (하루 종일) + ScheduleDateField (DateField) 둘 + 버튼 줄 (삭제 · 닫기 · 저장)`. 대응: TextField · Checkbox · DateField · ButtonGroup · Button 원본. 소유자: EventCalendar. 여는 버튼 없음 (일정 · 빈 칸에서 열림).

### 2.4 Table 열 필터 (`runtime/tableColumnFilter.components.tsx:345-540`)

`Dialog > Form > Heading + 비교 방식 Select + 값 칸 (비교 방식 · 열 type 에 따라 TextField · NumberField · DateField 1 ~ 2 개) + 값 목록 ListBox (건수 · 더 읽기) + 설명 Text + 버튼 줄 (Clear · Apply)`. 소유자: Table (열마다 두지 않는다). 값 칸의 종류가 실행 중 바뀌는 것이 이 화면의 어려운 점이다 (R3 · P3).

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

| 소유 원본                 | 더하는 부품                                                                     | 서는 조건 (`presentWith`)            |
| ------------------------- | ------------------------------------------------------------------------------- | ------------------------------------ |
| Gantt (`ganttOrigins.ts`) | 툴바 「Add task」 자리를 `DialogTrigger > ActionButton + Modal > Dialog > …` 로 | 「Add task」 버튼이 서는 조건 그대로 |
| Table (생성기 입력)       | `Modal > Dialog > …` (Edit task)                                                | 시간축 열이 있을 때                  |
| Table                     | `Popover > Dialog > …` (열 필터)                                                | 필터를 켠 열이 있을 때               |
| EventCalendar             | `Modal > Dialog > …` (일정)                                                     | 편집을 켰을 때                       |
| FilterBar                 | 조건 값 편집 `Popover > Dialog > …` · 메뉴 `Popover > Menu > MenuItem (행)`     | 늘                                   |

- Table 원본은 `accepts: {}` 다 — 조건의 입력 (「시간축 열 있음」 · 「필터 열 있음」) 을 어디서 읽을지는 P4 가 정한다. 후보: Table 의 파생 속성을 `bindingMaps` 의 입력으로 (FilterBar 의 `presets` 처럼 글자로 읽는다), 또는 Column 쪽 표시를 Table 이 모아 읽는다.
- 대화상자 부품의 id 는 소유 원본의 template id 규칙을 따른다 (Gantt 는 `navPart` 와 같은 이름 규칙 — `document/ganttIdentity.ts` 가 부품 이름을 돌려준다).

### 3.2 필수 부품

부품 제어가 찾는 부품 (제출 버튼 · 값 필드 · 닫기 버튼) 은 고정 자리다 — 삭제 불가 · 숨김 가능 · 글자와 모양은 편집 가능. Gantt 툴바 부품의 지금 취급과 같게 한다 (Phase 1 에서 그 취급을 코드로 확인하고 다르면 맞춘다 — R8).

## 4. 장치

### 4.1 부품 제어의 일반화

- 지금: `CatalogDomContext.ganttControl(node, element)` 하나 (`runtime/domBinding.runtime.ts:625`, 적용 `runtime/domBinding.components.tsx:571-572`, 주입 `runtime/domBinding.runtime.ts:6382-6388`).
- 바꿈: 컴포넌트 이름 없는 `partControl(node, element)` — 소유 컴포넌트의 renderer 가 자기 subtree 의 context 에 넣는다. 겹친 소유자 (Gantt 안의 Table) 는 안쪽 것이 먼저 받고, 모르는 부품은 바깥으로 넘긴다.
- 제어가 돌려줄 수 있는 것: 그대로 · `withRuntime(element, handlers)` · prop 덧씌움 (값 · 선택지 · `isOpen`) · `null` (보이지 않음).
- 모양 속성 (`data-variant` · `data-size` · class · style) 은 제어가 건드리지 않는다 — HC1 의 정적 검사가 제어 코드에서 그 키를 막는다.

### 4.2 값 전달

- 1 순위: 제어가 `value` · `onChange` 를 덧씌운다 (지금 「Time scale」 Select 의 `patch({value})` 와 같은 길 — `runtime/ganttNavigation.components.tsx:82`).
- P1 이 no-go 면 (입력 중 요소가 다시 만들어져 focus · 조합이 끊김): 필드는 uncontrolled 로 두고 (`defaultValue` 만 넘김) 제출 때 RAC `Form` 의 `FormData` 로 읽는다. 값에 따라 다른 부품이 바뀌는 곳 (열 필터의 비교 방식 → 값 칸) 만 `onChange` 를 받는다.
- 열 때의 초기화: 대화상자가 열릴 때마다 Dialog subtree 의 key 를 바꿔 새 상태로 시작한다 (지금 JSX 가 `form &&` 로 mount 하는 것과 같은 결과).

### 4.3 실행 중 정해지는 내용

- **보임 여부**: 제어가 `null` 을 돌려준다. Canvas 는 template 의 모든 부품을 그린다 (작성 화면 = 모든 칸이 보이는 모습).
- **목록**: template 에 항목 record 하나 (예: Select 의 ListBoxItem, Menu 의 MenuItem) 를 두고, 제어가 그 record 의 renderer 를 선택지 수만큼 부른다 — ADR-326 §4.3 의 행 경로 (`cascaderitem` renderer 를 항목 표의 행마다). 행마다 다른 것은 key · 글자 · 선택 여부뿐이다.
- **종류가 바뀌는 칸** (열 필터의 값 칸): 종류마다 부품을 하나씩 두고 (TextField · NumberField · DateField) 제어가 맞는 것만 보인다. 범위 비교의 둘째 칸도 같은 방식이다.

## 5. Canvas

- 여는 버튼이 있는 대화상자 (Gantt 「Add task」): `DialogTrigger` 가 이미 열림 소유자다 (`runtime/overlayState.ts:12-24`) — Design 패널의 Open 과 Canvas 그리기가 그대로 온다. 확인할 것: 툴바 안의 `DialogTrigger` 에서 Modal 의 배치 (화면 가운데) 와 Gantt 툴바 레이아웃 (감싸개가 `display: contents` 여야 버튼 자리가 그대로다).
- 여는 버튼이 없는 대화상자 (사용자 결정 3 — 다른 컴포넌트와 같은 Open 칸): 대화상자의 `Modal` · `Popover` 노드가 자기 `isOpen` 을 갖는다. binding 은 이미 받고 (`bindings/Modal.binding.ts:32`, `bindings/Popover.binding.ts:32`), 열림 판정은 본문의 값을 먼저 읽는다 (`catalogOverlayOpen` — `runtime/overlayState.ts:57-66`). 확인할 것 (P5): 소유자 없는 본문의 Open 칸이 Design 패널에 보이는지 (`catalogOwnerDecidedProps` — `runtime/ownerDecidedProps.ts:102` 가 감추지 않는지), 소유 컴포넌트 (Table · EventCalendar) 를 골랐을 때도 그 칸에 닿는 길 (Select 가 안쪽 Popover 대신 자기 Open 을 보이는 것과 같은 편의 — 대화상자가 둘인 Table 은 대화상자 이름으로 두 칸).
- 실행 중 뜻: Open 을 켠 문서는 Preview · Publish 도 열린 채 시작한다. 대상이 필요한 대화상자는 첫 대상으로 연다 — Edit task = 첫 작업, 열 필터 = 첫 필터 열, 일정 = 새 일정 (오늘), 조건 값 = 첫 조건. 대상이 없으면 닫힌 채다. Canvas 도 같은 대상의 값으로 그린다 (표본 행).
- Popover 로 뜨는 것 (열 필터 · 조건 값 편집) 의 닻: 작성 화면에서는 소유 컴포넌트의 첫 대상 (첫 필터 열 머리글 · 첫 chip) 으로 둔다.

## 6. Phase 0 시제품

| ID  | 묻는 것                                                                                                                                       | 방법                                                                                                | no-go 면                                            |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| P1  | 노드로 그린 TextField 에 제어가 값을 넣어도 한글 조합 · 커서 · focus 가 유지되는가                                                            | Gantt 툴바에 임시 TextField 부품 + 제어 — Chrome · WebKit 에서 조합 입력 · 중간 삽입 · Tab          | §4.2 의 uncontrolled 길                             |
| P2  | 항목 record 하나를 선택지 수만큼 그릴 수 있는가 (Select 의 열린 목록 · 선택 표시 · 키 이동)                                                   | 「Parent task」 를 Select 원본 부품으로 — 선택지 0 · 1 · 200                                        | 선택지를 Select 의 `items` 로 넘기는 길 (모양 대조) |
| P3  | 종류가 바뀌는 칸을 「부품 여럿 중 하나만 보임」 으로 그렸을 때 focus 순서 · 접근성 트리가 지금과 같은가                                       | 열 필터의 비교 방식 → 값 칸 1 ~ 2 개                                                                | 그 대화상자만 대안 B                                |
| P4  | 조건부 자리의 입력과 record 비용 — 일반 Table 의 증가 0 이 가능한가, 대화상자를 가진 Table 의 증가량                                          | Table 10 개 문서에서 열기 · 편집 1 회 (`workspace.execute`) 의 record 수 · 호출 수 — before / after | 대화상자를 대안 B 로 (닫힌 동안 record 0)           |
| P5  | Canvas 가 툴바 안 `DialogTrigger` 의 Modal 을, 그리고 자기 Open 을 켠 소유자 없는 `Modal` · `Popover` 를 그리는가 (패널에 Open 칸이 보이는가) | Gantt 「Add task」 Open · Table 아래 Modal 노드의 Open                                              | 열림 판정 · 패널 표시를 고친다 (결정은 그대로)      |

기준선 (같은 Phase): 대화상자마다 접근성 트리 스냅샷 (Chrome · WebKit) · 열기 → 첫 그리기 시간 (production 빌드 · CPU 1x · 4x) · 문서 record 수 · 편집 1 회 비용 · 번들 (일반 `vite build`).

## 7. 정적 검사 (HC1 · HC5)

- 대상 파일 목록 (§2 의 「열린 내용」 부류) 에서 `react-aria-components/*` import 를 허용 목록으로 제한한다. 허용: `Collection` · `Provider` · context 객체 · `I18nProvider` · hook (`useLocale` · `useDragAndDrop` …) · D1 예외가 직접 그리는 요소.
- 부품 제어 코드에서 `data-variant` · `data-size` · `data-fill-style` · `className` · `style` 키 금지.
- `runtime/dialogParts.components.tsx` 부재 · `Table.css` 에 `[data-gantt-task-dialog]` · `.catalog-dialog-actions` · `.gantt-color-label` 부재.
- 새 `*.components.tsx` 가 열린 내용 (`Modal` · `Popover` · `Dialog` import) 을 직접 그리면 실패 — 목록에 넣거나 원본 부품으로 옮긴다.

## 8. Phase

| Phase | 내용                                                                                                    | contract | Gate |
| ----- | ------------------------------------------------------------------------------------------------------- | :------: | ---- |
| 0     | F1 ~ F12 재대조 · §2 화면 대조와 §2.7 분류 · 기준선 · 시제품 P1 ~ P5 · 사용자 결정 1 · 4                |    —     | G0   |
| 1     | 부품 제어 일반화 (§4.1) · 값 전달 (§4.2) · 고정 자리 (§3.2) — Gantt 툴바를 새 장치로 옮김 (동작 변경 0) |    —     | G1   |
| 2     | Gantt 「Add task」 · 「Edit task」 (날짜 · 색 · 진행률)                                                 |    +1    | G2   |
| 3     | EventCalendar 일정 대화상자                                                                             |  (묶음)  | G3   |
| 4     | Table 열 필터                                                                                           |  (묶음)  | G4   |
| 5     | FilterBar · FilterBuilder · §2.7 에서 넘어온 것                                                         |  (묶음)  | G5   |
| 6     | Open 칸 — 여는 버튼 없는 대화상자의 `Modal` · `Popover` Open · Preview 시작 열림 (첫 대상)              |    —     | G6   |
| 7     | `dialogParts` · 전용 CSS 삭제 (삭제 승인) · 정적 검사 · 규칙 문서 · 선행 ADR 대체 표시 · 종결 측정      |    —     | G7   |

- contract: template 이 바뀌는 Phase 2 ~ 5 는 각각 올리게 되지만, 같은 날 이어서 닫는 Phase 는 한 번으로 묶는다. 올리기 전 `git fetch` 로 다른 세션의 번호와 겹치지 않는지 본다.
- 각 Phase 는 닫을 때 커밋 가능한 상태다 — 옮긴 화면은 새 길, 아직 안 옮긴 화면은 `dialogParts` 를 그대로 쓴다.
- Phase 당 판독 1 + 수리 검증 1 (`review-loop-closure.md`).

### 파일

| 영역        | 파일                                                                                                                                                                                                                                          |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 원본        | `document/ganttOrigins.ts` · `document/ganttIdentity.ts` · `document/eventCalendarOrigins.ts` · `document/filterBarOrigins.ts` · Table 원본 (생성기 입력 → `document/generated/reusableOriginLibrary.ts`) · `document/types.ts`               |
| 장치        | `runtime/domBinding.runtime.ts` · `runtime/domBinding.components.tsx` · `runtime/overlayState.ts`                                                                                                                                             |
| 화면        | `runtime/ganttNavigation.components.tsx` · `ganttAddTask` · `tableTimelineControls` · `ganttTaskDates` · `ganttColorGrid` · `scheduleEditDialog` · `scheduleDateField` · `tableColumnFilter` · `filterBar` · `filterBarRun` · `filterBuilder` |
| 모양        | `generated/componentRulesTable.ts` (대화상자 안 배치가 rule 에 없을 때만) · `components/styles/Table.css`                                                                                                                                     |
| 삭제 (승인) | `runtime/dialogParts.components.tsx`                                                                                                                                                                                                          |
| 검사 · live | 정적 검사 1 · 단위 (`adr323GanttTable` · `adr323EventCalendarWindow` · `adr315Columns` 와 FilterBar 쪽) · `apps/builder/scripts/adr332-*-live.mjs`                                                                                            |
| 문서        | `.claude/rules/catalog-subparts.md` (실행 화면 = 원본 부품 + 부품 제어) · `docs/CHANGELOG.md` · ADR-323 breakdown F10 대체 표시                                                                                                               |

## 9. Phase 결과

(Phase 를 닫을 때 적는다.)
