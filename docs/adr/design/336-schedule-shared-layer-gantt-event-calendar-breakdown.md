# ADR-336 breakdown — Gantt · EventCalendar 공용 일정 층

> 본문: [ADR-336](../completed/336-schedule-shared-layer-gantt-event-calendar.md). 경로는 `packages/shared/src/` 기준 (다른 패키지는 전체 경로).

## 1. 분리 점검

새 ADR 이지만 기존 ADR 의 분리 · 대체가 아니다 — 사용자 `/create-adr` (2026-12-08) 의 직접 요청이다.

1. **base / 응용**: ADR-323 (날짜 축 컴포넌트) · 334 (Gantt 루트) · 335 (RAC 모양 컴포넌트) · 332 (대화상자 원본) 가 base 이고 이 ADR 은 그 위의 구현 정리다. 네 ADR 은 모두 Implemented 다.
2. **schema 직교성**: 문서 스키마 · 명령 · contract 변경 0. 사용자 결정 2 (Gantt `firstDayOfWeek`) 만 binding `accepts` 에 키 하나를 더한다.
3. **선행 전제 재검증**: ADR-323 결정 1 「공용 = 역할 + 기하 모듈 둘」 은 그대로 유효하다 — 이 ADR 은 기하를 합치지 않는다 (본문 결정 10). ADR-334 「Gantt 루트가 Context 로 부품을 잇는다」 도 그대로 — slot 이름을 바꾸지 않는다.
4. 전제 검증은 위 1 ~ 3 으로 닫는다.

## 2. 지금 구조 (실측 2026-12-08, HEAD `faae2077c`)

### 2.1 머리줄 원본 — 같은 트리, 두 번 적음

```
Toolbar (orientation horizontal)
├─ ActionButton        slot today
├─ CalendarHeader      (fit-content)
│  └─ CalendarMonth
│     ├─ ActionButton  slot previous · quiet · chevron-left
│     ├─ CalendarHeading slot title
│     └─ ActionButton  slot next · quiet · chevron-right
├─ Select              slot scale (Gantt) / view (EventCalendar)
│  ├─ Button secondary > SelectValue + Icon chevron-down XS
│  └─ Popover > ListBox > ListBoxItem × N
├─ 고유 조작           Gantt: − · + / EventCalendar: 표시 ToggleButtonGroup · 자원별 ToggleButton
└─ ActionButton        slot addTask (Gantt) / create (EventCalendar)
```

| 차이           | Gantt (`document/ganttOrigins.ts:144-262`)         | EventCalendar (`document/eventCalendarOrigins.ts`)       |
| -------------- | -------------------------------------------------- | -------------------------------------------------------- |
| id 접두어      | `lib:template:gantt-nav__*`                        | `lib:template:component-eventcalendar__*`                |
| 순서           | 오늘 · 척도 · 기간 · − · + · 추가                  | 오늘 · 기간 · 여백 · 보기 · 표시 · 자원별 · 만들기       |
| 제목 폭        | `width: 128`                                       | `minWidth: 128`                                          |
| Select 항목    | `TABLE_TIMELINE_SCALES` (일 · 주 · 월 · 분기 · 년) | `views` (월 · 주 · 일 · 여러 날)                         |
| Select 시작 값 | resolver 가 `defaultValue` 투영                    | 원본의 `value: "month"`                                  |
| 문구           | `document/ganttNavLabels.ts` `ganttNavWords`       | 원본의 `label` + `components/EventCalendar.tsx:87` words |
| 만들기         | DialogTrigger (ADR-332)                            | 루트의 `create` slot                                     |

### 2.2 resolver · 전파 — 판정 두 벌

- `resolution/resolver.ts:3058` `isGanttToolbar` · `3065` `isEventCalendarToolbar` · `3814-3818` · `5001-5004` (두 곳에서 `else if` 로 이어짐).
- `resolution/ganttGroup.ts:15` `ganttNavigationProps` · `23` `eventCalendarNavigationProps` — flag `catalogGanttNavigation` · `catalogEventCalendarNavigation`.
- `document/sizePropagation.ts:194-203` — flag 마다 `GANTT_NAV_SIZED` · `EVENT_CALENDAR_NAV_SIZED`.
- 이미 공용: `CATALOG_SCHEDULE_ROOT_TYPES` (`sizePropagation.ts:216`) · `scheduleWrittenProp` (`resolver.ts:3019`) · `runtime/ownerDecidedProps.ts` · `runtime/compositionRoot.ts` `scheduleToolbarDependents`.

### 2.3 Canvas 머리 글자 — 기구가 다르다

| 글자           | Gantt                                                                                                             | EventCalendar                                                          |
| -------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| 기간 제목      | resolver 투영 — `ganttGroup.ts:172-177` 이 `children` + `catalogGanttPeriodLabel` 을 resolved props 에 씀         | `runtime/presence.ts:4941-4957` 파생 `children` (`eventCalendarTitle`) |
| Select 값      | `ganttGroup.ts:180-191` — `defaultValue` + SelectValue `children`                                                 | `presence.ts:5005-5021` 파생 `children` (기간 항목의 이름)             |
| DOM 제목       | `runtime/domBinding.components.tsx:46` — `catalogGanttPeriodLabel \|\| slot === "title"` 이면 HeadingContext slot | 같은 줄의 뒤쪽 조건                                                    |
| 축 글자의 출처 | Table 의 timeline source (`resolution/tableTimelineSource.ts` `catalogTimelineSourceOf`) — 행 데이터의 시작 · 끝  | 루트 props (`defaultDate` …) 만                                        |

Gantt 의 축은 데이터에서 나온다 (시작 날짜가 없으면 첫 행). 읽는 시점 파생으로 옮기려면 presence 가 그 source 를 읽을 수 있어야 한다 — Phase 0 실측 대상 (§5 P1).

### 2.4 기간 계산 · 제목

| 일           | Gantt (`runtime/tableTimelineDates.ts`)                                                              | EventCalendar (`runtime/eventCalendar.ts`)                                       |
| ------------ | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 앞뒤 이동    | `:70` `shiftTimelineWall(wall, scale, steps)`                                                        | `:222` `catalogEventCalendarStep(input, step, now, view)`                        |
| 구간         | `:85` `periodStart` · `:100` `ganttPeriod(scale, anchor, firstDay)`                                  | `:299` `periodWindow(ctx, input, view)` · `monthBounds` (월 격자 — 앞뒤 주 채움) |
| 값의 형      | UTC ms (wall) · 그레고리력                                                                           | `CalendarDate` · 컴포넌트의 달력 체계 · ISO 날짜 글자                            |
| 주의 첫 요일 | 언어에서만 (`:183` `getDayOfWeek`)                                                                   | `firstDayOfWeek` 속성 또는 언어                                                  |
| 단위         | 일 · 주 · 월 · 분기 · 년                                                                             | 일 · N 일 (`daysInView`) · 주 · 월                                               |
| 제목         | `resolution/ganttGroup.ts:44` · `components/Gantt.tsx:225` — 축 가운데의 `month long · year numeric` | `:463` `eventCalendarRangeTitle` (날짜 범위) · 월 제목 `catalogMonthHeading`     |

### 2.5 머리줄 동작 · slot

- Gantt: `runtime/ganttNavigationState.ts` `changeGanttView(scene, id, change)` — id = `today` · `prev` · `next` · `plus` · `minus` · 척도 key. 상태는 Table 의 `TableTimelineState` (`scale` · `anchor` · `start` · `end` · `zoom` · `offset`). slot 값은 `runtime/ganttSlots.ts` + `components/Gantt.tsx:250-300` `slots()`.
- EventCalendar: `components/EventCalendar.tsx` 의 `viewGroupSlots` · `displaySlots` · `toggleSlots` 와 버튼 slot. 상태는 루트 runtime props `referenceDate` (`runtime/eventCalendar.components.tsx:163 · 208`) + Select 값 + toggle 둘 (`runtime/eventCalendarSource.ts` `eventCalendarSelectedView`).
- 규칙 Do: EventCalendar `calendarView` (`runtime/catalogPreviewInteractions.ts:1065 · 1783`) · Gantt 「척도 바꾸기」 · 「날짜로 이동」 (`ganttViewAt` — `runtime/catalogTableController.ts`).

### 2.6 편집

| 일          | Gantt                                                                                                                                                                            | EventCalendar                                                                                         |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 원본        | `document/ganttDialogOrigins.ts` (171 줄) — 작업 편집 · 작업 추가                                                                                                                | `document/eventEditorOrigins.ts` (112 줄)                                                             |
| 틀          | `Modal > Dialog > heading + form + buttongroup`                                                                                                                                  | `Modal > Dialog > heading · edit-heading + Form + buttongroup`                                        |
| 필드        | 제목 · 부모 (추가) · 날짜 또는 기간 (`DateRangePicker`) · 자원 · 진행률 · 색                                                                                                     | 제목 · 시작 · 끝 · 종일 · 자원                                                                        |
| 실행        | `runtime/ganttTaskEditorOrigin.components.tsx` (373) · `ganttAddTaskOrigin.components.tsx` (197) · `ganttDialogChoices.tsx` (254)                                                | `runtime/eventEditorOrigin.components.tsx` (147)                                                      |
| 날짜 변환   | `parseWall` · `endpoint` (`ganttTaskEditorOrigin.components.tsx:102-111`)                                                                                                        | `dateValue` (`eventEditorOrigin.components.tsx:14-20`)                                                |
| 초안        | `GanttDraft` (`runtime/tableTimelineEditing.ts:24`) — `title` · `start` · `end` · `progress` · `color` · `resource` · `instants`                                                 | `ScheduleDraft` (`runtime/scheduleEditing.ts:29`) — `label` · `start` · `end` · `allDay` · `resource` |
| 쓰기        | `tableTimelineEditing.ts:307` `saveGanttTask` · `:550` `createGanttSchedule` · `:708` `deleteGanttSchedule`                                                                      | `scheduleEditing.ts:160` `writeSchedule`                                                              |
| 열림 · 대상 | `runtime/ganttDialogStore.ts` · `ganttDialogTarget.ts` · `ganttDialogSurface.ts`                                                                                                 | 편집 surface 의 runtime `isOpen` + 컴포넌트 상태 (`eventCalendar.components.tsx:241-262`)             |
| 이미 공용   | `scheduleBinding` · `scheduleFieldAccess` · `sameScheduleBinding` (`scheduleEditing.ts:81-158`) · `readScheduleInstant` · `resolveScheduleTimeZone` (`collections/scheduleSpan`) | 같음                                                                                                  |

두 쓰기의 같은 절차: 저장 직전 연결 재판정 → 글자 → 시각 변환 (`readScheduleInstant`) → 쓰기 **한 번** — 아래 중 하나를 고르는 분기이고 이어 하지 않는다 (이어 하면 반복 원본 행까지 바뀐다). EventCalendar: 새 일정 `append` / 기존 일정 `updateMany` (`scheduleEditing.ts:275-292`). Gantt: 반복 일정의 한 회차면 예외 행 `append` / 그 밖은 `updateMany` (`tableTimelineEditing.ts:448-490`). 반복 예외 처리는 Gantt 에만 있다. Gantt 만: 진행률 · 색 · 부모 · 휴일 · 작업일 이동 · 같은 시각 두 번 (`instants`).

## 3. 목표 구조

| 공용 모듈 (이름은 실행자가 정한다 — 접두어 `schedule`) | 내용                                                                                                                  | 읽는 곳                                                       |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `document/` 머리줄 builder + 문구 표                   | §2.1 의 트리를 인자 (id 접두어 · Select slot · 항목 · 고유 부품 · 순서) 로 낸다. 공통 문구 (오늘 · 이전 · 다음) 한 표 | `ganttOrigins.ts` · `eventCalendarOrigins.ts` · 두 컴포넌트   |
| `document/` 대화상자 틀 builder                        | `Modal > Dialog > 제목 + Form + 버튼 줄 + 오류` — 필드 목록을 인자로                                                  | `ganttDialogOrigins.ts` · `eventEditorOrigins.ts`             |
| `resolution/` 일정 툴바 판정                           | 판정 1 · flag 1 (루트 type 을 값으로) · 탐색 이름                                                                     | `resolver.ts` · `sizePropagation.ts` · `ownerDecidedProps.ts` |
| `runtime/` 기간 (가벼움 — HC3)                         | 단위 6 의 구간 · 앞뒤 이동 · 제목. 주 시작 인자                                                                       | `tableTimelineDates.ts` · `eventCalendar.ts` · `presence.ts`  |
| `runtime/` 머리줄 명령                                 | `today` · `previous` · `next` · 단위 선택의 모양과 「기준 날짜 → 다음 기준 날짜」 계산                                | `ganttNavigationState.ts` · EventCalendar · 규칙 Do           |
| `components/` slot helper                              | 루트가 RAC slot context 값을 만드는 함수 하나                                                                         | `Gantt.tsx` · `EventCalendar.tsx`                             |
| `runtime/` 편집 공용                                   | 초안 상태 hook · 날짜 글자 ↔ 값 · 저장 · 삭제 · 닫기 · 거절 알림 · 열림과 대상 저장                                   | 두 편집 컴포넌트                                              |
| `runtime/scheduleEditing.ts` 쓰기 핵심                 | 재판정 → 변환 → 한 번의 쓰기 (갱신 · 추가 중 하나 — HC7). 반복 예외 행의 필드 구성은 Gantt 쪽                         | `writeSchedule` · `saveGanttTask` · `createGanttSchedule`     |

**공용으로 올리는 기준**: 두 컴포넌트가 같은 결과를 내야 하는 것만 올린다. 차이를 받는 인자가 셋을 넘는 부분은 올리지 않고 각자에 둔다. 한쪽만 쓰는 함수는 그 컴포넌트 파일에 남긴다.

**각자 남는 것**: 루트 type · binding · rule · 기하 (`packages/rendering/src/schedule/`) · scene (`tableTimelineScene.ts` ↔ `eventCalendarScene.ts`) · 보기 상태의 자리 · 끌기의 대상 판정 · Gantt 의 행 끌기 · 의존선 · 확대 · EventCalendar 의 월 격자 · 목록 · 자원 열 · 창 조회.

## 4. 사용자 결정이 바꾸는 것

| 결정 | 권고대로면 바뀌는 화면                                                                                  | 닿는 곳                                                                                              |
| :--: | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
|  1   | Gantt 제목이 척도별 — 일 「Nov 25, 2026」 · 주 「Nov 22 – 28, 2026」 · 월 「November 2026」 · 분기 · 년 | 공용 제목 함수 · `ganttGroup.ts` · `components/Gantt.tsx` · 제목 폭 (128 고정 → 범위 글자에 맞는 폭) |
|  2   | Gantt Property 에 「First day of week」                                                                 | Gantt binding `accepts` · `d2Provenance.ts` · `tableTimelineDates.ts:183` · Property 패널 표         |
|  3   | 새로 놓는 두 머리줄의 순서가 같다 — 오늘 · 기간 머리 · 단위 Select · 고유 조작 · 만들기                 | builder 의 순서 인자 (template 의 `children` 순서만 — id 는 그대로) · G3 parity 기준 그림            |
|  4   | (넣지 않음)                                                                                             | —                                                                                                    |
|  5   | (각자 그대로) 틀만 같아진다 — 제목 · 버튼 줄 · 오류 자리                                                | 대화상자 틀 builder                                                                                  |

결정 1 을 「지금처럼」 으로 정하면 제목 함수는 Gantt 용 형식 인자 하나를 받는다. 결정 3 을 「각자」 로 정하면 builder 가 순서를 인자로 받는 것은 같고 값만 지금 순서다.

## 5. Phase

| Phase | 내용                                                                                                                                                                                                                              | Gate |
| :---: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--: |
|   0   | §2 재대조 (줄 번호 · 빠진 영역 — 특히 `domBinding.runtime.ts` 의 Gantt 55 줄 · `delegatedDom.runtime.ts` 의 EventCalendar 18 줄에 공용 대상이 더 있는지) · 기준선 (스냅샷 · id 집합 · 실패 목록) · 시제품 P1 · P2 · 사용자 결정 3 |  G0  |
|   1   | 머리줄 원본 builder · 문구 표 (F1 · F2) · resolver 판정 · flag · size 전파 목록 (F3 · F4). 화면 변화는 결정 3 의 순서뿐                                                                                                           |  G1  |
|   2   | 기간 계산 · 제목 공용 모듈 (F6 · F7) · Canvas 머리 글자 기구 하나 (F5) · 사용자 결정 1 · 2                                                                                                                                        |  G2  |
|   3   | 머리줄 명령 · slot helper · 규칙 Do 의 구현 공용 (F8 · F9)                                                                                                                                                                        |  G3  |
|   4   | 대화상자 틀 builder · 편집 공용 · 열림과 대상 · 쓰기 핵심 (F10 ~ F13) · 사용자 결정 5                                                                                                                                             |  G4  |
|   5   | 낡은 이름 정리 (`catalogGanttNavigation` 류 · 쓰이지 않게 된 helper) · 규칙 문서 (`catalog-subparts.md` · `ssot-d1-exceptions.md` `paths`) · `pnpm docs:stale-symbols` · CHANGELOG · live                                         |  G5  |

### 시제품 (Phase 0)

- **P1 — Gantt 축 글자를 읽는 시점에**: `presence` 의 파생이 Gantt 루트에서 Table 의 timeline source 를 읽어 제목 · 척도 이름을 낼 수 있는가. 통과 조건: (a) lazy 경계 (HC3) 를 넘지 않는다, (b) 보기 값이 바뀔 때 Canvas 제목이 resolve 없이 바뀐다, (c) 열 최소 폭이 그대로인 가로 이동 · 확대의 열 투영 0 회가 유지된다 (DST 최소 폭 예외는 그대로 — 본문 HC5). 실패하면 EventCalendar 쪽을 resolver 투영으로 옮기는 안을 같은 조건으로 본다.
- **P2 — 쓰기 핵심의 경계**: `writeSchedule` 과 `saveGanttTask` 를 나란히 놓고 같은 줄 · Gantt 만의 줄을 표로 만든다. 핵심이 받을 입력 (연결 · 대상 행 · 필드 값 묶음 · 시간대) 과 Gantt 가 얹을 것 (진행률 · 색 · 부모 · 휴일) 을 정한다. 코드 변경 없음.

### 파일 (추정 — Phase 0 이 고정)

- 신규 ≈ 8: 머리줄 builder · 문구 표 · 대화상자 틀 builder · 툴바 판정 · 기간 · 머리줄 명령 · slot helper · 편집 공용.
- 변경 ≈ 28: `document/ganttOrigins.ts` · `ganttDialogOrigins.ts` · `ganttNavLabels.ts` · `eventCalendarOrigins.ts` · `eventEditorOrigins.ts` · `sizePropagation.ts` · `resolution/resolver.ts` · `ganttGroup.ts` · `runtime/presence.ts` · `domBinding.components.tsx` · `ownerDecidedProps.ts` · `tableTimelineDates.ts` · `tableTimelineEditing.ts` · `ganttNavigationState.ts` · `ganttSlots.ts` · `ganttTaskCreation.ts` · `ganttTaskEditorOrigin.components.tsx` · `ganttAddTaskOrigin.components.tsx` · `ganttDialogStore.ts` · `ganttDialogTarget.ts` · `eventCalendar.ts` · `eventCalendar.components.tsx` · `eventCalendarSource.ts` · `eventEditorOrigin.components.tsx` · `scheduleEditing.ts` · `catalogPreviewInteractions.ts` · `components/Gantt.tsx` · `components/EventCalendar.tsx` + 생성물 (`document/generated/reusableOriginLibrary.ts`) + 시험.
- 삭제 후보 (Phase 5, 사용자 승인 뒤): 공용으로 옮겨 비게 되는 파일 — `ganttNavLabels.ts` 등. 파일 삭제는 따로 묻는다.

## 6. Gate 상세

- **기준선 (G0)**: 두 컴포넌트를 `openAdr280Preview(["Gantt"])` · `(["EventCalendar"])` 로 열어 머리줄 · 편집 대화상자의 DOM (`outerHTML` 에서 생성 id 를 뺀 것) 과 Canvas record (`type` · `props` · `derivedProps` · 상자) 를 파일로 남긴다. template id 집합은 `REUSABLE_ORIGIN_TEMPLATES` 에서 두 접두어 4 종으로 거른다.
- **G1 의 id 판정**: Phase 앞뒤의 id 집합이 같다. 결정 3 은 `children` 순서만 바꾼다 — id 추가 · 삭제 0.
- **G2 의 정답표**: 단위 6 (일 · 3 일 · 주 · 월 · 분기 · 년) × 주 시작 (일 · 월) × 기준 날짜 6 (월 초 · 월 말 · 연 말 · 윤년 2-29 · 주가 월을 넘는 날 · 분기 경계) 의 구간과 앞뒤 이동. 옛 함수 (`ganttPeriod` · `shiftTimelineWall` · `periodWindow` · `catalogEventCalendarStep`) 의 결과를 Phase 0 에 값으로 고정해 두고 대조한다.
- **G4 의 원복 RED** (스크립트 + 절대 경로 복원 + `cmp`): (1) 못 쓰는 필드가 있어도 나머지를 쓰게 함 → 「전부 아니면 전무」 시험 실패, (2) 저장 직전 재판정 생략 → 연결이 바뀐 뒤 저장 시험 실패, (3) 반복 일정의 예외 행 생략 → series 시험 실패.
- **live (G5)**: chrome-devtools-mcp. 새 프로젝트에 Gantt · EventCalendar 를 놓고 — Canvas 머리줄 (제목 · Select 값 · 크기) · Compare Mode · Preview 와 Publish 에서 오늘 · 이전 · 다음 · 단위 선택 · 만들기 · 고치기 · 지우기 · 막대와 일정 끌기 · 루트 size S / L. 정리는 삭제 명령으로.

## 7. 기록

- 2026-12-08 작성. 실측 근거: 같은 날 커밋 `06bb6254b` (EventCalendar 머리줄 — 29 파일) 의 작업 기록과 HEAD `faae2077c` 의 grep · 줄 수.
- 2026-12-08 Accepted (`/execute-adr 336`). 사용자 결정 3 = **맞춘다**.

### Phase 0 (G0) — 2026-12-08

- **기준선**: `packages/shared/src/catalog/runtime/__tests__/adr336ScheduleBaseline.test.ts` + `__fixtures__/adr336-schedule-baseline.json` (HEAD `faae2077c` 에서 기록 — `ADR336_WRITE_BASELINE=1` 은 기준선 커밋에서만). template 노드 102 (4 접두어 전부 — id · 정의 · props · children), Gantt `ganttPeriod` · `shiftTimelineWall` 60 (단위 5 × 주 시작 2 × 날짜 6), Gantt 툴바 제목 60 (단위 5 × en · ko × 날짜 6), EventCalendar `catalogEventCalendarWindow` · `catalogEventCalendarStep` · `eventCalendarTitle` 48 (보기 4 × sun · mon × 날짜 6). 날짜 = 월 초 · 월 말 · 연 말 · 윤년 2-29 · 주가 월을 넘는 날 · 분기 끝. §6 의 「단위 6 × 기준 날짜 6」 대로 — N 일은 EventCalendar `days` (기본 3).
- **unit 실패 목록**: shared 1 / 3,717 (`adr322D1Static` — 기존, 이 ADR 과 무관) · builder unit 0 / 10,819. (주의: builder 첫 실행은 Phase 1 편집 (`sizePropagation.ts` · `resolver.ts`) 과 시간이 겹쳐 깨끗한 HEAD 실행이 아니다 — 두 실행 모두 실패 0.) DOM · Canvas record 스냅샷은 template 대조 + live 하니스 (`adr336-p1-live.mjs`) 로 대신했다 — 머리줄의 화면 결과는 Phase 마다 live 로 본다.
- **재대조**: F3 · F4 · F5 · F6 줄 번호 일치. F13 은 `eventCalendar.components.tsx:237-264`. `domBinding.runtime.ts` 의 gantt 55 줄 · `delegatedDom.runtime.ts` 의 eventCalendar 18 줄 중 공용 후보 하나 — **편집 surface 판정** (Gantt `isGanttEditor` → `ganttDialogSurface.ts:7-16` ↔ EventCalendar `delegatedDom.runtime.ts:4388-4396` `editorSurface` 인라인, 같은 판정) — Phase 4 (F13) 에 넣는다. 나머지 (lazy chunk · 루트 그리기 · Table 칸 · 행 끌기) 는 각자.
- **P1 — Gantt 축 글자를 읽는 시점에**: (a) lazy 경계 통과 — `resolution/tableTimelineSource.ts` · `runtime/tableTimelineDates.ts` 는 기하를 type 으로만 import 한다 (`DateAxisScale`), presence 가 그 둘을 읽어도 `adr323ScheduleImports` 가 막지 않는다. 경로: presence 가 Gantt 루트 → 부품 중 `catalogTimelineSource` 가 있는 Table (`ganttAxisPart`) → `catalogTimelineSourceOf`. (b) 보기 값이 바뀔 때 resolve 없이 · (c) 열 투영 0 회 유지는 실행 측정이라 Phase 2 첫 단계에서 잰다 (timeline view 채널이 presence 파생을 다시 부르는지가 갈림). `projectGanttNav` 의 나머지 일 (zoom · 작업 추가 숨김 · 버튼 이름 · DOM 의 `catalogGanttScale`) 은 글자가 아니라 남는다.
- **P2 — 쓰기 핵심의 경계** (코드 변경 없음, S = `scheduleEditing.ts`, T = `tableTimelineEditing.ts`, C = `ganttTaskCreation.ts`):

| 단계              | EventCalendar `writeSchedule`                           | Gantt 저장 T:307 · 생성 T:550 · 삭제 T:708 · 추가 C:88             | 판정                                |
| ----------------- | ------------------------------------------------------- | ------------------------------------------------------------------ | ----------------------------------- |
| 연결 재판정       | S:169-176 `scheduleBinding` + `sameScheduleBinding`     | T:329-330 · 562-563 · 719/724 · C:103-108 (C 는 계층 JSON 도)      | 같음 — 읽기 전용 판정의 출처만 다름 |
| 최신 행 다시 읽기 | S:178-214 `itemByStoreKey` 뒤 병합                      | T:318-319 `ganttSceneNow` 로 막대 재생성 · storeKey 비교           | 목적 같음 · 방법 다름               |
| 필드 쓰기 가능    | S:254 · 272-273 (`scheduleFieldAccess`)                 | T:122-147 `ganttAccess` (+ 색 · 진행률 · series · 계층)            | 같음 + Gantt 추가                   |
| 글자 → 시각       | S:220-236 `readScheduleInstant` (종일 = 글자 그대로)    | T:351-361 · 576-584 (+ `instants` · day 척도 자정 보정 T:373-382)  | 핵심 같음 · 보정은 Gantt            |
| 기간 검사         | `end > start`                                           | `end >= start` (`keepZeroLength`) + `ganttDropRange`               | **다름**                            |
| 반복 예외 행      | 없음                                                    | T:448-481                                                          | Gantt                               |
| 세션 쓰기         | `append{atomic}` / `updateMany{atomic}` · 삭제 `remove` | append · updateMany · `remove` · `insertParent` (C)                | 같음 — 삭제는 둘 다 `atomic` 없음   |
| 연결 없음         | `local()` 콜백                                          | `setRuntimeProps` 두 번 (ganttEdits + 표본 칸)                     | 다름                                |
| 거절 알림         | 호출부 (`eventCalendar.components.tsx:322-336`)         | 핵심 안 `onEventChange` (T:508 · 702 · 753), `unchanged` 구분 없음 | 다름                                |

- **all-or-nothing 차이 (Phase 4 가 정할 것)**: (1) Gantt 반복 예외 행 (T:464-475) 은 쓸 수 없는 필드를 조용히 빼고 추가한다 — 일반 저장은 하나라도 못 쓰면 전체 거절. (2) EventCalendar 새 일정 (S:273) 은 쓸 수 없는 title · allDay · resource 를 버리고 만든다 — Gantt 생성은 거절. (3) 기간 하한 `>` / `>=`. (4) EventCalendar 는 기간이 바뀌고 end 가 null 이면 end 를 쓰지 않는다 (S:258) — Gantt 는 늘 쓴다 (T:446). (5) 삭제 권한 기준 — Gantt `ganttAccess.start` · EventCalendar `datesWritable`. (6) 연결 없는 Gantt 는 `setRuntimeProps` 두 번이라 원자적이지 않다.
- 공용 핵심 입력 제안: `{ 연결 + 재해석, 대상 (storeKey · collection key | 새 행), 역할별 값 묶음 (+ 원래 값 — 변경 판정), 시간대, 종류 (update · append · exception · remove), 읽기 전용 판정 }` → `{ ok, key, unchanged } | { refused, reason }`. Gantt 가 얹는 것: 진행률 0-100 · 색 · 부모 · 계층 · 휴일 · 작업일 이동 · `ganttDropRange` · instants · 자정 보정 · 표본 칸.

### Phase 1 (G1) — 2026-12-08

- **머리줄 builder · 문구 표**: `document/scheduleNav.ts` — `scheduleHeaderParts` (오늘 · `CalendarHeader > CalendarMonth > 이전 + CalendarHeading + 다음` · 단위 Select 전체), `scheduleUnitItem`, `scheduleToolbarChildren` (결정 3 의 순서 — 오늘 · 기간 · (spacer) · 단위 · 고유 · 만들기), `scheduleNavWords` (오늘 · 이전 · 다음 기간 · 단위 이름 — `ganttNavLabels.ts` · `components/EventCalendar.tsx` 가 읽는다). 두 원본은 부품 key (Gantt `prev` · `period` · `scale*` / EventCalendar `previous` · `title` · `views*`) · Select slot · 항목 · 제목 폭 (Gantt `width 128` · EventCalendar `minWidth 128`) 만 준다. 고유 부품 (Gantt − · + · 작업 추가 / EventCalendar spacer · 표시 · 자원별 · 만들기) 은 각자.
- **판정 · 표식 · size**: `resolution/scheduleToolbar.ts` (`scheduleRootTypeOf` · `scheduleNavigationProps` — 루트 type 별 이름) + resolver `scheduleToolbarRoot` (collapsed 사슬에서 첫 일정 루트), 표식 `catalogScheduleNavigation` (값 = 루트 type — `sizePropagation.ts` `CATALOG_SCHEDULE_NAVIGATION_PROP` · `isScheduleNavigation`; 문서 층에 두어 resolution → document 방향만). size 목록은 루트 type 으로 고르지 않고 **하나** (`SCHEDULE_NAV_SIZED` = Toolbar 의 것 + Select · ToggleButtonGroup · ToggleButton) — Gantt 원본에 toggle 이 없어 결과가 같고, 사용자가 Gantt 툴바에 넣은 toggle 도 같은 size 를 받는다. 세로 툴바 정렬 (`alignScheduleToolbar`) 도 두 루트에 — EventCalendar 원본은 폭 100% 라 결과 같음.
- **G1**: 기준선 template 대조 — 차이는 `lib:template:gantt-nav` 의 children 순서 하나 (시험이 그 순서를 명시). `ganttNavigationProps` · `eventCalendarNavigationProps` · 두 표식 · 두 size 목록 0 (dist 밖). 관련 builder 시험 11 파일 79 통과 · shared 전체 3,717 중 실패 1 (`adr322D1Static`, 기준선과 같음) · builder unit 10,819 실패 0 · `pnpm type-check` 통과. HC6: `components/EventCalendar.tsx` 가 문구 표 `document/scheduleNav` 를 읽어 `adr335RacAnatomy` 허용 목록에 사유와 함께 넣었다 (순수 문구 · template builder — React · record 없음, 95 통과). live `apps/builder/scripts/adr336-p1-live.mjs` 15/15 — 새 Gantt · EventCalendar 의 Canvas 순서 (`today · period · scale · zoomOut · zoomIn · addTask` / `today · period · view · display · resources · create`) · 표식 · 이름 (간트 탐색 · 달력 탐색) · 기간 제목 · root Size L → 오늘 · 단위 Select (· toggle) L · Size 지우기 → M, Compare Mode Preview 의 같은 순서 · 이름, page error 0.
- **G3 parity** (`vitest.adr248-g3.browser.config.ts` — `adr323GanttParity` · `adr323EventCalendarParity`): 22 중 21 통과. 실패 1 = EventCalendar 「실제 클릭은 Button 이 그리는 일정을 열고 …」 (편집 대화상자가 열리지 않음 — `EventCalendarRoot` 를 머리줄 · 편집 원본 없이 직접 그리는 시험). 이 경로에서 바뀐 파일 (`components/EventCalendar.tsx`) 을 HEAD 판으로 돌려도 같은 실패 (원복 스크립트 + `cmp` 복원 확인) — 이 ADR 이전부터의 실패이고 G3 기준선 파일에는 없다. 이 ADR 범위 밖 (보고만).
- `pnpm codex:preflight` 통과 (형식 · type-check · 등록 · self-import · rule-size).

### Phase 2 (G2) — 2026-12-08

- 사용자 결정 1 = **척도에 맞춘 제목**, 결정 2 = Gantt `firstDayOfWeek` **둔다** (Phase 2 앞에서 답).
- **공용 기간 모듈** `runtime/schedulePeriod.ts` (가벼움 — `@internationalized/date` · `calendarFormat` 만): `schedulePeriodStart` · `scheduleShift` · `schedulePeriod` (단위 6 — 일 · N 일 · 주 · 월 · 분기 · 년, 주 시작 인자) · `scheduleRangeTitle` · `schedulePeriodTitle` · `scheduleWeekDay`. Gantt (`tableTimelineDates.ts`) 는 UTC wall ↔ 그레고리력 `CalendarDate` 변환만 남기고 (`periodStart` · `shiftTimelineWall` · `ganttFirstDay` · `ganttPeriodTitle` · `ganttAxisTitle`), EventCalendar (`eventCalendar.ts`) 는 주 · 일 · N 일 · 목록 월의 구간과 앞뒤 이동 · 범위 제목을 같은 모듈로. 각자 남은 것: 달력의 월 격자 (`monthBounds`), 달력 월 이동이 월 첫날부터인 것, Gantt 분기 축의 주 끝 (`ganttAxisWindow`).
- **G2 정답표**: `adr336ScheduleBaseline` 의 Gantt 기간 60 · EventCalendar 기간 48 이 Phase 0 값과 같다 (차이 0). 기준선 fixture 는 다시 쓰지 않았다. Gantt 제목은 결정 1 로 바뀌어 fixture 의 `ganttTitles` (옛 월 · 년) 대신 손으로 적은 기대값 11 (en · ko × 일 · 주 (일 · 월 시작) · 월 · 분기 · 년) 으로 시험한다. G1 template 대조의 허용 차이에 Gantt 제목 폭 하나 (`width 128` → `minWidth 128`) 를 더했다.
- **결정 1 — 제목이 가리키는 날짜**: 축 가운데가 든 그 척도의 구간 (`ganttAxisTitle`) — 이전 · 다음이 옮기는 칸이고, 지금처럼 가로 이동 (offset) 을 따라간다. 제목이 offset 에 기대는 정도는 옛 「축 가운데의 월」 과 같아 HC5 위험이 늘지 않는다. 세 계산처 (resolver 투영 · Gantt 컴포넌트의 자기 상태 · 실행 중 scene `periodLabel`) 가 같은 함수를 읽는다.
- **결정 2 — 주 시작의 길**: Gantt 루트 `firstDayOfWeek` → timeline source 의 tasks 쪽 (`tableTimelineSource.ts` — view 가 아니라 가로 이동 채널에 실리지 않는다) → `ganttAxisWindow` · `ganttTimeAxis` 의 인자 (`ganttFirstDay` — 비면 언어) → scene `firstDay` → 막대 · 눈금 · 이전 · 다음 (`ganttNavigationState`) · 화면 밖 일정으로 이동 (`tableTimelineColumn.components.tsx`). 주 시작을 읽는 곳은 `ganttAxisWindow` 한 곳에서 시작한다 (grep `getDayOfWeek(sunday` 1). binding 은 EventCalendar 와 같은 `FIRST_DAY_OF_WEEK_PROP` (Gantt 는 type 전체가 composition 확장 — `d2Provenance` 의 type 목록, `d2S2Alignment` 5 통과).
- **F5 — Canvas 머리 글자 기구 하나 (P1 결과)**: Gantt 의 제목 · 척도 값 글자를 EventCalendar 처럼 record 를 읽을 때 파생한다 (`runtime/scheduleHeaderText.ts` — `scheduleHeaderOwnerOf` · `scheduleHeaderTitle` · `scheduleHeaderUnit` · 의존 `scheduleHeaderTextParts` · `scheduleGanttOf`; presence 의 제목 · SelectValue 분기와 파생 의존). resolver `projectGanttNav` 는 글자를 쓰지 않는다 (숨김 · 버튼 이름 · `catalogGanttScale` · 척도 시작 값만), 표식 `catalogGanttPeriodLabel` 0. P1 (b): Canvas 의 보기 값 (루트 `defaultScale` · `defaultDate` · `firstDayOfWeek`) 이 바뀌면 제목이 새로고침 없이 바뀐다 (live). 루트 쓰기는 Table 축 때문에 지금처럼 Gantt 를 다시 해석한다 (`writesGanttRoot` — 새 resolve 를 더하지 않음). (c): 열 투영 0 회 시험 (`adr323GanttTable` 의 가로 이동 · 확대) · DST 예외 시험 그대로 통과. `pnpm gate:perf-ratchet` 은 변경 전 실행부터 「측정 불가 — 같은 코드 · 다른 값」 판정이라 (하니스 신호, 일정 seed 없음) 카운트 근거로 쓰지 않았다.
- **live 가 잡은 결함 1**: 제목 글자가 record 파생으로 옮겨 가자 Preview 의 제목 요소가 Gantt 의 lazy 제어기 (RAC `title` slot) 가 오기 전 비었다 — 대체 글자가 `props.children` 만 읽었다. `CatalogCalendarHeading` 이 파생 제목을 먼저 읽게 고쳤다 (시험 `adr336ScheduleHeading` — 원복 RED → GREEN, `cmp` 복원 확인).
- **이미 놓인 Gantt (제목 폭 128)**: 주 범위 「2026. 12. 6. ~ 2026. 12. 12.」 가 Canvas · Preview 모두 두 줄로 감싼다 (128 × 35, 다음 버튼 위치 같음 — 대칭). 새로 놓는 Gantt 는 한 줄 (179).
- **G2 검증**: shared 3,717 중 실패 1 (`adr322D1Static`, 기준선과 같음) · builder unit 10,819 실패 0 · `pnpm type-check` 통과 · 관련 builder 시험 61 · G3 parity 22 중 21 (실패 1 = Phase 1 과 같은 기존 실패). live `apps/builder/scripts/adr336-p2-live.mjs` 14/14.

### Phase 3 (G3) — 2026-12-08

- **머리줄 명령 한 모양** `runtime/scheduleHeaderCommand.ts`: `ScheduleHeaderCommand` = `today` · `previous` · `next` · `{ unit }` · `{ date }` (규칙 「날짜로 이동」 을 위해 day 하나를 더했다), Gantt 는 그 위에 `zoomIn` · `zoomOut` (`GanttCommand`). 각 루트가 명령을 자기 상태 자리에 쓴다 — Gantt `changeGanttView(scene, command, change)` (Table 상태, HC5 그대로), EventCalendar `useEventCalendar` 의 `run` (기준 날짜 · 보기의 기간). 옛 id (`prev` · `minus` · `plus` · 척도 key 를 그대로 넘김) 는 없다.
- **slot helper 하나**: `scheduleSlotTable` (기본 slot + 이름마다 값 — RAC 가 없는 slot 에 던지므로 첫 렌더부터 모든 이름) · `scheduleButtonSlots` (오늘 · 이전 · 다음의 press = 명령) · `scheduleUnitSlot` (단위 Select 의 값 · 바뀜 = `{ unit }`). `components/Gantt.tsx` 의 `slots()` 와 EventCalendar 의 손으로 쓴 slot 표를 대신한다. 표시 · 자원별 toggle slot 은 EventCalendar 고유라 그대로.
- **규칙 Do (결정 9)**: Gantt 「척도 바꾸기」 · 「날짜로 이동」 · 「오늘」 (`CatalogTableController.setGanttView`) 이 `changeGanttView` 에 `{ unit }` · `{ date }` 명령을 준다 — 이름 · 인자 · capability 무변경. EventCalendar 의 규칙 Do (`calendarView` · `referenceDate`) 는 그 루트의 상태 자리 (runtime props) 에 바로 쓰는 것이라 그대로다 (명령은 그 자리에 쓰는 모양이고, 규칙은 이미 그 자리를 쓴다).
- **HC6**: `scheduleHeaderCommand` 를 `adr335RacAnatomy` 허용 목록에 (순수 — React · record 없음). 남은 대상 0.
- **G3**: shared runtime 556 · 관련 builder 시험 (규칙 When · Do `interactionWhenReach` 포함) 323 + 34 · builder unit 10,819 실패 0 · type-check 통과 · G3 parity 22 중 21 (기존 실패 1 그대로). 시험 수정 1 — `adr323GanttTable` 의 `onAction("month")` → `onAction({ unit: "month" })` (명령 모양). live `apps/builder/scripts/adr336-p3-live.mjs` 9/9 — Compare Mode Preview 에서 두 루트의 다음 · 이전 (돌아옴) · 단위 Select → 일 (하루 제목) · 오늘, page error 0.
- **정정 (2026-12-08, Phase 4 중)**: Phase 1 ~ 3 의 「builder unit 10,819 실패 0」 은 `--project unit` 만 센 수다 — `unit-forks` project (`adr323GanttTable` 등, `UNIT_FORKS_ONLY`) 가 빠져 있었다. 그래서 Phase 2 커밋 `f822b8be1` 은 `adr323GanttTable` 시험 4 개 (척도별 제목 · 파생 머리 글자의 기대값) 를 실패한 채로 올렸고, `0e6e6fbd6` 에서 기대값을 고쳤다 (동작 변경 0). 이후 builder 수는 두 project 를 같이 적는다.

### Phase 4 (G4) — 2026-12-08

- **쓰기 핵심 (F12, 결정 8)** `runtime/scheduleEditing.ts`: `commitScheduleWrite` (한 번의 쓰기 = `update` 또는 `append` 하나, 늘 `atomic` — HC7) · `scheduleStoredValue` (초안 글자 → 저장 값 — 날짜만이면 글자, 시각이면 시간대로 읽은 순간). EventCalendar `writeSchedule` · Gantt `saveGanttTask` · 만들기 · 반복 회차 예외 행이 같이 쓴다. 저장 직전 재판정은 `sameScheduleBinding` 하나 (이미 공용). 쓰기 허용 동작 차이 (Gantt 예외 행 · EventCalendar 새 일정이 못 쓰는 필드를 빼고 추가) 는 사용자 결정대로 각자 그대로.
- **대화상자 틀 (F10)** `document/scheduleDialogFrame.ts`: `Modal > Dialog > 제목 + Form (필드 · 오류 · 버튼 줄)` 과 ButtonGroup slot 채움을 한 builder 가 놓고, 부품 모양 (id · 고정 부품 · 문구) 은 두 원본의 part 함수가 준다 — template 기준선 차이 0, 대화상자 DOM 기준선 (`adr336DialogBaseline` — Gantt 추가 · 편집 · EventCalendar 만들기) 차이 0. EventCalendar 편집 대화상자 열기는 jsdom 에서 멈춰 기준선에서 뺐다 (편집 스위트가 그 경로를 덮는다).
- **열림과 대상 (F13)** `runtime/scheduleDialogSurface.ts` `isScheduleEditor` (Gantt `isGanttEditor` · EventCalendar `editorSurface` 가 같은 판정) · `openScheduleDialog` (두 편집기의 Modal 열림 · 닫힘). 초안 상태 · 저장 · 삭제 · 거절 알림은 두 편집기의 필드 구성 · 접근 판정과 얽혀 각자로 둔다 (공용으로 뺄 몫이 patch 몇 줄이라 이득 없음).
- **사용자 결정 5** — 두 편집기의 날짜 입력 = 종일 Switch + 기간 DateRangePicker 하나 (끝 역할이 없거나 Gantt 마일스톤이면 날짜 하나). `runtime/scheduleDraftDates.ts` (글자만 — Canvas 대화상자 표본도 읽는다): 하루 단위 기간의 끝 (저장 = 다음 날, 표시 = 마지막 날) · 종일 전환 (날짜로 = 끝이 시작 이하면 다음 날, 시각으로 = 자정). Gantt 의 날짜 · 시각 단위는 열 때의 글자가 아니라 초안을 따른다. 기간에서 안 움직인 쪽은 원래 글자를 둬 다른 편집자가 바꾼 최신 끝을 덮지 않는다 (시험 「시작 시각을 바꾸면 … 최신 끝 시각과 함께 저장」). Switch 도 Checkbox 처럼 편집기 초안을 받는다 (`delegatedDom.runtime.ts` `switch`). template id 변화 (HC2 의 예외 — 사용자 결정): EventCalendar `__start` · `__end` 삭제 → `__date` · `__period` 추가, `__allDay` 정의 Checkbox → Switch, Gantt `__allDay` 추가 — 기준선 시험이 이 다섯만 명시해 허용한다. 변환 코드 없음 (개발 단계 방침 — 이미 놓인 instance 의 그 자리 override 는 남지 않는다).
- **Canvas 표본의 끝 날짜 정정**: Gantt 편집기 표본의 기간이 하루 단위 끝을 저장 값 (다음 날) 그대로 보였다 — DOM 은 마지막 날. 공용 `schedulePeriodEnd` 로 두 쪽이 같다.
- **G4**: 원복 RED 3 변이 (스크립트 + 바이트 복원 확인) — 부분 쓰기 허용 → EventCalendar 4 실패 · 재판정 생략 · 예외 행 생략 → 기존 스위트에서 통과 (그 경로를 지키는 저장 시험이 없었다) → 고정 시험 2 추가 (`adr323GanttTable` 「폼을 연 연결과 지금 연결이 다르면 저장하지 않는다」 · 「반복 일정의 한 회차 저장은 예외 행 하나를 더하고 반복 행은 그대로 둔다」) 뒤 각각 실패. 공용 핵심을 되돌릴 사유 없음. Gantt 68 · EventCalendar 34 · 대화상자 기준선 3 통과 · shared catalog 2,162 중 실패 1 (`adr322D1Static`, 기존) · type-check 통과 · D1 예외 게이트 무변경 (HC4). live `apps/builder/scripts/adr336-p4-live.mjs` 10/10 — Compare Mode Preview 에서 EventCalendar 「일정 만들기」 의 Switch · 기간 하나 · 시작 · 끝 칸 없음 · Switch 켬 → 시각 칸 없음 · 끔 → 다시 · 저장한 일정이 그려짐, Gantt 빈 행 「일정 추가」 (키보드) 편집기의 Switch · 날짜 ↔ 시각 전환 · 종료일 추가 뒤 기간 선택기, page error 0.
- **커밋 단위**: `fbab659cf` (쓰기 핵심 · 기준선) · `f30d30aab` (G4 고정 시험) · `1709feab3` (틀 · surface · 열림) · `eed32ee73` (결정 5). sliver 5 미만.

### Phase 5 (G5) — 2026-12-08 · Implemented

- **정리**: 낡은 이름 (`catalogGanttNavigation` · `catalogEventCalendarNavigation` · `ganttNavigationProps` · `eventCalendarNavigationProps` · `GANTT_NAV_SIZED` · `EVENT_CALENDAR_NAV_SIZED`) 소스 0. 바뀐 파일의 export 중 바깥에서 안 쓰는 함수 2 (`ganttViewAt` · `ganttSlotOf`) 의 export 제거. 삭제할 파일 없음 — `ganttNavLabels.ts` 는 Gantt 고유 문구 (확대 · 축소 · 작업 추가) 가 남아 쓰인다.
- **규칙 문서**: 일정 공용 층의 파일 지도를 `.claude/skills/composition-patterns/reference/catalog-subparts-details.md` 「일정 공용 층 (ADR-336)」 에 — `catalog-subparts.md` 는 크기 상한 (33,936 B) 에 여유가 없어 규칙 파일에는 두지 않았다. `ssot-d1-exceptions.md` 무변경 (HC4 — `paths` 를 넓히는 것도 상한을 넘어 뺐다). `pnpm docs:stale-symbols` 0 · `pnpm codex:preflight` 통과.
- **G5 live** `apps/builder/scripts/adr336-g5-live.mjs` 21/21 (Builder 5173 · Publish 4638, `en-US`): Canvas 머리줄 제목 · 단위 · root Size L 전달 (Gantt 툴바 안 작업 추가 대화상자의 Select 는 머리줄 부품이 아니라 셈에서 뺐다), Publish 에서 두 루트의 다음 · 이전 · 오늘 · 단위, 달력 편집기 만들기 · 고치기 · 지우기, Gantt 막대 끌기. page error 0.
- **본 것 (범위 밖 — HEAD 대조 안 함)**: 월 보기 그날 목록 팝오버 → 편집기에서 마지막 일정을 지우면 빈 목록이 남고 Escape 를 받지 않는다 (focus 가 지운 행과 함께 사라짐). 바깥 누르기로 닫힌다.
