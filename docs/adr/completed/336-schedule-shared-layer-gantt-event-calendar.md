# ADR-336: Gantt · EventCalendar 공용 일정 층 — 머리줄 · 기간 · 편집을 한 벌로 (루트 type · 그림 · 상태 자리는 각자)

## Status

Implemented — 2026-12-08 (Phase 5 · G5 — live 21/21 · `pnpm codex:preflight` 통과)

Accepted — 2026-12-08 (`/execute-adr 336` 착수 요청 · [리뷰](../reviews/336.md) Round 1 pending 0 · CRITICAL/HIGH 0)

- 사용자 결정 5 (2026-12-08, Phase 4 앞에서 답): 권고 (각자 그대로) 가 아니라 **같은 모양으로** — 두 편집 대화상자의 날짜 입력 = **기간 DateRangePicker 하나 + 종일 스위치** (켜면 날짜만, 끄면 시각까지 — granularity 전환). 같은 자리에서 정한 쓰기 규칙: P2 의 all-or-nothing 차이 (Gantt 반복 예외 행 · EventCalendar 새 일정은 못 쓰는 필드를 빼고 추가) 는 **지금 동작 그대로** — 핵심은 합치고 두 허용 동작은 인자로 남긴다 (HC1).
- 사용자 결정 5 변경 (2026-12-10): 시각이 붙은 기간이 대화상자 칸을 넘쳤다 (기간 선택기 하나를 정할 때 시각을 고려하지 않음). 두 편집기의 날짜 입력 = **시작일 · 종료일 DatePicker 두 칸 + 종일 스위치** (끄면 시 · 분까지), 종료가 없으면 「날짜」 DatePicker 하나. 창 폭은 그대로. 아래 Phase 4 · G5 의 「기간 DateRangePicker 하나」 는 그 전 기록이다.
- 사용자 결정 5 개정 (2026-12-10): 시각이 붙은 기간이 대화상자 폭을 넘어, 기간 `DateRangePicker` 하나를 **시작일 · 종료일 `DatePicker` 두 칸** (종일이 아니면 시 · 분) 으로 나눈다. 끝이 없으면 `date` 한 칸 (이것도 `DatePicker`). 종일 스위치와 날짜 글자 규칙 (`scheduleDraftDates.ts`) 은 그대로.
- 사용자 결정 1 · 2 (2026-12-08, Phase 2 앞에서 답): **척도에 맞춘 제목** · Gantt 에 `firstDayOfWeek` **둔다**.
- 사용자 결정 3 (2026-12-08, `/execute-adr` 중 답): **맞춘다** — 새로 놓는 두 머리줄은 오늘 · 기간 머리 · 단위 Select · 고유 조작 · 만들기 순. 이미 놓인 instance 는 그대로.

> **Phase 0 · 1 끝 (2026-12-08)** — G0: 기준선 시험 `runtime/__tests__/adr336ScheduleBaseline.test.ts` + fixture (template 102 · Gantt 기간 60 · Gantt 제목 60 · EventCalendar 기간 48), unit 실패 목록 shared 1/3,717 (`adr322D1Static`, 기존) · builder 0/10,819, F 재대조 (F13 줄 237-264 · 공용 후보 「편집 surface 판정」 추가), P1 (a) 통과 · (b)(c) 는 Phase 2 첫 측정, P2 대조표 (all-or-nothing 차이 6 — breakdown §7). G1: 머리줄 builder `document/scheduleNav.ts` · 판정 `resolution/scheduleToolbar.ts` · 표식 `catalogScheduleNavigation` 1 · size 목록 1 (`GANTT_NAV_SIZED` / `EVENT_CALENDAR_NAV_SIZED` 0), template 차이 = Gantt 툴바 순서 하나, live 15/15. 다음 Phase 2 (사용자 결정 1 · 2).

> **Phase 2 끝 (2026-12-08)** — G2: 공용 기간 모듈 `runtime/schedulePeriod.ts` (단위 6 · 주 시작) — 옛 기간 결과 168 값 차이 0, Gantt 제목 = 축 가운데가 든 척도의 구간 (결정 1 — 일 · 주 범위 · 월 · 분기 · 년), Gantt `firstDayOfWeek` (결정 2 — source tasks 쪽 → 축 · scene · 이동), Canvas 머리 글자 기구 1 (Gantt 도 presence 파생 — `runtime/scheduleHeaderText.ts`, resolver 투영의 글자 쓰기 0), 열 투영 0 회 · DST 시험 통과, lazy 경계 통과. live 14/14 (결함 1 수리 — Preview 제목이 lazy 제어기 전 비던 틈). 다음 Phase 3.

> **Phase 3 끝 (2026-12-08)** — G3: 머리줄 명령 한 모양 `runtime/scheduleHeaderCommand.ts` (`today` · `previous` · `next` · `{ unit }` · `{ date }` — Gantt 는 + zoom) 을 `changeGanttView` 와 EventCalendar slot handler 가 같이 받는다, slot 표 helper 하나, Gantt 규칙 Do 도 그 명령으로. `adr335RacAnatomy` 남은 대상 0 · 규칙 시험 그대로 · G3 parity 기존 실패 1 외 통과 · live 9/9. 다음 Phase 4 (사용자 결정 5).

> **Phase 5 끝 · Implemented (2026-12-08)** — G5: 낡은 이름 0 (`catalogGanttNavigation` 류 · 두 size 목록 · 두 navigation props), 안에서만 쓰는 helper 2 의 export 제거, `pnpm docs:stale-symbols` 0 · `pnpm codex:preflight` 통과. 일정 공용 층의 파일 지도는 `composition-patterns` 참조 `catalog-subparts-details.md` 「일정 공용 층」 (규칙 파일은 크기 상한이라 참조로). `ssot-d1-exceptions.md` 무변경 (HC4). live 21/21 — 아래 Live Exercise. 삭제 후보 파일 없음 (`ganttNavLabels.ts` 는 Gantt 고유 문구가 남아 쓰인다).

> **Phase 4 끝 (2026-12-08)** — G4: 쓰기 핵심 `commitScheduleWrite` · `scheduleStoredValue` (두 루트의 저장 · 만들기 · 반복 예외 행 — 늘 atomic), 대화상자 틀 builder `document/scheduleDialogFrame.ts` (template · DOM 기준선 차이 0), 편집 surface 판정 하나 · 열림 patch 하나. 사용자 결정 5: 두 편집기 = 종일 Switch + 기간 DateRangePicker 하나 (`runtime/scheduleDraftDates.ts` — 하루 단위 끝 · 종일 전환, Canvas 표본도), template id 변화는 결정 5 의 다섯 자리만. 원복 RED 3 변이 모두 실패 (재판정 · 예외 행은 고정 시험 2 추가 뒤). live 10/10. Phase 1 ~ 3 의 builder 시험 수는 `unit-forks` 가 빠진 수였다 — breakdown §7 정정. 다음 Phase 5.

- 사용자 요청: `/create-adr` (2026-12-08) — 방향 원문 「gantt,EventCalendar 두개 컴퍼넌트는 유사한 점이 많아 공통적으로 사용 할수있는 부분이 많다」. 같은 대화에서 두 컴포넌트의 겹침 7 영역 대조표와 권장 순서 (툴바 원본 · 문구 · 기간 계산 · 제목 → 툴바 동작 → 편집 대화상자 → 데이터 조회) 를 보고한 뒤의 요청이다.
- 같은 날 앞선 사용자 지적 (이 ADR 의 출발점 — 커밋 `06bb6254b`): 「gantt의 경우 RAC 구조로 제작되었지만 EventCalendar는 Toolbar 로 되지않고 Frame으로 남아있다」 · 「month,week,day 는 gantt와 동일하게 select 로 변경하고 년월,이동 버튼 2개도 gantt toolbar의 것과 동일하게」 · 「EventCalendar size 는 M 인데 toolbar size는 s 다」. 그 수정으로 두 머리줄의 **모양**은 같아졌고, 이 ADR 은 그 모양을 내는 **코드**를 한 벌로 만든다.
- 선행 ADR 과의 관계 — 분리 · 대체가 아니다: [ADR-323](323-timeline-event-calendar-gantt.md) (날짜 축 컴포넌트 셋 — 공용은 역할 `fieldMap` 과 기하 모듈 둘) · [ADR-334](334-gantt-root-type-context.md) (Gantt 전용 type · 루트 Context) · [ADR-335](335-composition-components-rac-anatomy.md) (RAC 모양 컴포넌트) · [ADR-332](332-runtime-dialogs-as-origin-nodes.md) (대화상자 = 원본 노드) 의 결정은 그대로다. 이 ADR 은 그 결정들이 따로 구현하며 생긴 두 벌 코드를 정리한다 — 세 ADR 의 어느 결정도 바꾸지 않는다 (결정 지점 1 ~ 3 해당 없음).
- [리뷰](../reviews/336.md) Round 1 (codex, 2026-12-08) — CRITICAL · HIGH · MEDIUM 0, LOW 2 반영 (HC5 의 DST 최소 폭 예외 · 쓰기 분기), pending 0. 사용자 결정 5 건은 본문 「사용자 결정」 — `/execute-adr` 가 그 Phase 에 닿을 때 묻는다.

## Context

### 도메인

**D1 · D3 는 바꾸지 않는다. D2 는 사용자 결정 2 (Gantt 의 `firstDayOfWeek`) 하나만 닿는다.** 이 ADR 의 대상은 catalog 원본 template · resolver · runtime 의 내부 구조다. DOM · ARIA (D1) 는 RAC `Toolbar` · `Select` · `Button` · `Heading` · `Dialog` 그대로이고 일정 끌기의 D1 예외 (ADR-323, 닫힌 목록) 는 넓히지 않는다. 모양 (D3) 은 지금의 catalog rule 그대로다 — 두 머리줄은 이미 같은 rule (Toolbar · ActionButton · CalendarHeader · Select) 을 읽는다. Canvas 와 Preview · Publish 는 같은 공용 모듈을 읽으므로 대칭은 구조로 선다.

### 문제

Gantt 와 EventCalendar 는 ADR-323 한 건에서 나왔지만 Gantt 는 ADR-334 · 12-03 ~ 12-05 의 후속 수정으로, EventCalendar 는 ADR-335 Phase 2 와 12-08 의 수정으로 따로 자랐다. 지금 두 컴포넌트는 **같은 화면 부품을 두 벌의 코드로** 낸다 — 한쪽을 고치면 다른 쪽은 같은 수정을 처음부터 다시 구현해야 한다.

- 실제 비용: 12-08 의 EventCalendar 머리줄 수정 (`06bb6254b`) 은 Gantt 가 12-03 ~ 12-05 에 이미 가진 것 (Toolbar · ActionButton · Calendar 머리 · Select · 루트 size 전파 · Canvas 값 글자) 을 다시 구현하느라 29 파일을 고쳤고, 같은 종류의 누락 (툴바가 루트 size 를 안 따름 · Canvas 제목 빔 · 값 글자 빔 · frame 만 걷는 부품 탐색) 을 Gantt 때와 똑같이 한 번씩 겪었다.
- 최근 30 일 fix 집계: `gantt` 10 · `adr-323` 5 (hook 집계) — 두 컴포넌트가 수정이 가장 잦은 영역이다.

### 코드 사실 (2026-12-08 실측, HEAD `faae2077c`)

| #   | 영역                  | Gantt                                                                                                            | EventCalendar                                                                                               | 지금 공용인가                                           |
| --- | --------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| F1  | 머리줄 원본           | `document/ganttOrigins.ts:144-242` — `navPart` · `navButton` · `navParts`                                        | `document/eventCalendarOrigins.ts` 머리줄 부품 (같은 트리를 따로 적음)                                      | 아니오                                                  |
| F2  | 머리줄 문구           | `document/ganttNavLabels.ts` `ganttNavWords` (Today · Previous period · Next period …)                           | `components/EventCalendar.tsx:87-90` words (같은 문구) + 원본의 `label`                                     | 아니오                                                  |
| F3  | resolver 의 툴바 판정 | `resolver.ts:3058` `isGanttToolbar` · `ganttGroup.ts:15` `ganttNavigationProps` · flag `catalogGanttNavigation`  | `resolver.ts:3065` `isEventCalendarToolbar` · `eventCalendarNavigationProps` · flag 한 벌 더                | 루트 판정만 (`CATALOG_SCHEDULE_ROOT_TYPES`)             |
| F4  | size 전파 대상        | `sizePropagation.ts:201` `GANTT_NAV_SIZED`                                                                       | `sizePropagation.ts:202` `EVENT_CALENDAR_NAV_SIZED`                                                         | 아니오 (flag 마다 목록)                                 |
| F5  | Canvas 머리 글자      | resolver 투영 — `ganttGroup.ts:150-200` (`children` · `defaultValue` 를 resolved props 에 씀)                    | 읽는 시점 파생 — `presence.ts:4941-4957` (제목) · `5005-5021` (Select 값 글자)                              | 아니오 — 기구가 다르다                                  |
| F6  | 기간 계산             | `runtime/tableTimelineDates.ts:70-107` `shiftTimelineWall` · `periodStart` · `ganttPeriod` (UTC ms · 그레고리력) | `runtime/eventCalendar.ts:222-322` `catalogEventCalendarStep` · `periodWindow` (`CalendarDate` · 달력 체계) | 아니오                                                  |
| F7  | 기간 제목             | `ganttGroup.ts:44` · `components/Gantt.tsx:225` — 축 가운데의 월 · 년 (척도와 무관)                              | `eventCalendar.ts:463` `eventCalendarRangeTitle` · `eventCalendarTitle` (월 또는 날짜 범위)                 | 아니오 — 결과도 다르다 (사용자 결정 1)                  |
| F8  | 머리줄 동작           | `runtime/ganttNavigationState.ts` `changeGanttView(scene, id, change)`                                           | `components/EventCalendar.tsx` slot handler (`choose` · `navigate`)                                         | 아니오                                                  |
| F9  | 루트의 slot 제공      | `components/Gantt.tsx:250-352` `slots()` + RAC `Provider`                                                        | `components/EventCalendar.tsx` `viewGroupSlots` · `displaySlots` · `toggleSlots` + `Provider`               | 아니오 (같은 방식 · 다른 helper)                        |
| F10 | 편집 대화상자 원본    | `document/ganttDialogOrigins.ts` (171 줄)                                                                        | `document/eventEditorOrigins.ts` (112 줄) — 둘 다 `Modal > Dialog > heading + Form + 버튼 줄`               | 아니오                                                  |
| F11 | 편집 대화상자 실행    | `runtime/ganttTaskEditorOrigin.components.tsx` (373 줄 — `parseWall` · `endpoint`)                               | `runtime/eventEditorOrigin.components.tsx` (147 줄 — `dateValue`)                                           | 아니오                                                  |
| F12 | 쓰기                  | `runtime/tableTimelineEditing.ts:307` `saveGanttTask` · `ganttTaskCreation.ts`                                   | `runtime/scheduleEditing.ts:160` `writeSchedule`                                                            | 연결 판정만 (`scheduleBinding` · `sameScheduleBinding`) |
| F13 | 대화상자 열림 · 대상  | `runtime/ganttDialogStore.ts` · `ganttDialogTarget.ts` · `ganttDialogSurface.ts`                                 | `eventCalendar.components.tsx:241-262` — 편집 surface 의 runtime `isOpen` + 컴포넌트 상태                   | 아니오                                                  |
| F14 | 보기 상태의 자리      | Table 상태의 timeline view (`tables.setTableState` · `subscribeTimelineView` — 전용 채널)                        | 루트의 runtime props (`referenceDate`) + Select 값 + toggle 둘                                              | 아니오 — **이 ADR 은 그대로 둔다** (HC5)                |
| F15 | 보이는 기간 조회      | Table 의 행 전체                                                                                                 | `runtime/scheduleWindowQuery.ts` (창 조회) · `eventCalendarQuery.ts` · `eventCalendarLocal.ts`              | 아니오 (사용자 결정 4)                                  |
| F16 | 끌기                  | `runtime/scheduleDrag.ts` `useScheduleDrag`                                                                      | 같은 파일                                                                                                   | **예**                                                  |
| F17 | 기하                  | `packages/rendering/src/schedule/dateAxis.ts` (487 줄)                                                           | `schedule/timeGrid.ts` (404 줄)                                                                             | 그림이 달라 각자 (ADR-323 결정 1)                       |

- 일반 파일에 박힌 전용 분기 (대소문자 무시 줄 수 — `gantt` / `eventCalendar`): `resolver.ts` 88 / 16 · `presence.ts` 7 / 34 · `compositionRoot.ts` 27 / 4 · `delegatedDom.runtime.ts` 3 / 18 · `catalogPreviewSession.ts` 1 / 19 · `domBinding.runtime.ts` 55 / 1. 같은 일을 Gantt 는 resolver 쪽에, EventCalendar 는 presence 쪽에 풀었다는 뜻이다 (F5).
- 두 컴포넌트 전용 파일: `packages/shared/src` 아래 41 파일 7,835 줄 (runtime `eventCalendar*` 9 · `gantt*` 20 · `schedule*` 3 · 원본 7 · 컴포넌트 2 — `tableTimeline*` 6 파일 2,792 줄 제외).

### 레퍼런스

- **S2 (설치본 1.8.2)** — `RangeCalendar.tsx:18` 이 `import {CalendarGrid, CalendarHeader} from './Calendar'` 로 Calendar 의 머리 · 격자를 그대로 쓴다. 형제 컴포넌트가 부품을 한 파일에서 나눠 쓰는 선례이고, 루트 (`Calendar` · `RangeCalendar`) 와 상태 hook (`useCalendarState` · `useRangeCalendarState`) 은 각자다.
- **FullCalendar** — timeline (자원 · 기간 막대) 은 Calendar 의 **보기 하나**다. 머리줄 (`headerToolbar`) · 기간 계산 (date profile) · 제목 형식을 모든 보기가 같이 쓴다. 단 행 계층 · 열 · 의존선을 가진 Gantt 는 없다.
- **Bryntum** — Gantt · Scheduler · Calendar 가 별도 컴포넌트이고 시간축 · 데이터 모델 · 툴바 위젯을 공용 층에서 가져온다.
- (FullCalendar · Bryntum 은 공개 문서 기준의 구조 요약이다 — 이 ADR 이 그 모양을 가져오지는 않는다. 모양은 저장소의 같은 가족 패턴을 따른다.)

### Hard constraints

- **HC1 — 화면 결과 불변**: 사용자 결정 1 ~ 3 이 바꾸기로 한 것 밖에서는 Canvas 상자 · DOM 구조 · 글자가 Phase 앞뒤로 같다. 기준: G3 Gantt parity 11 / 11 · 두 머리줄의 DOM · Canvas record 스냅샷.
- **HC2 — template id 불변**: 놓인 instance 의 `descendantOverrides` 와 Layers 이름이 template id (`lib:template:gantt-nav__*` · `lib:template:component-eventcalendar__*` · `gantt-task-editor__*` · `component-event-editor__*`) 를 가리킨다. 공용 builder 는 같은 id 를 낸다. 문서 변환 코드는 두지 않는다 (개발 단계 방침).
- **HC3 — lazy 경계**: `presence.ts` 는 `eventCalendarScene` · 시간 격자 기하를 import 하지 않는다 (`adr323ScheduleImports.static.test`). 첫 화면이 읽는 공용 모듈은 scene · 기하에 닿지 않는다.
- **HC4 — D1 예외 목록 불변**: `ssot-d1-exceptions.md` 의 일정 · 공정 끌기 항목과 그 대조 게이트를 넓히지 않는다.
- **HC5 — Gantt 보기 위치 채널**: 열 최소 폭이 그대로인 가로 이동 · 확대는 열 투영을 다시 하지 않는다 (12-03 성능 1 단계 — timeline view 전용 채널). 최소 폭이 바뀌는 이동 (DST 로 하루 길이가 다른 날이 창에 드는 day 척도 — `catalogTableController.ts:968-991` · `adr323GanttTimeAxis.test.ts:75-99`) 의 재투영은 ADR-334 HC3 의 예외 그대로 둔다. 보기 상태의 자리 (F14) 를 옮기지 않는다.
- **HC6 — Code 보기**: `components/Gantt.tsx` · `components/EventCalendar.tsx` 의 export 와 `adr335RacAnatomy.static.test` (남은 대상 0) 가 그대로 통과한다.
- **HC7 — 기간 쓰기는 전부 아니면 전무** (ADR-323 결정 7): 저장 직전에 연결 · 필드를 다시 읽고 하나라도 못 쓰면 아무것도 쓰지 않는다. 반복 일정의 예외 행 추가도 같은 한 번의 쓰기다.

### Soft constraints

- 숫자 고정 게이트가 두 컴포넌트의 부품 수를 센다 (`adr276ButtonOrigin` 53 · `adr308GroupSelection` 허용 목록 · `d2Provenance`) — 부품을 옮기면 같이 고친다.
- 12-08 수정이 방금 끝나 두 머리줄의 차이가 가장 작은 시점이다.

## Alternatives Considered

### 대안 A: 지금 구조 유지 — 닿을 때마다 맞춘다

- 설명: 공용화 작업을 따로 하지 않는다. 한쪽을 고칠 때 다른 쪽에 같은 수정을 손으로 옮긴다.
- 근거: 추가 작업 0 · 회귀 위험 0.
- 위험: 기술(L) / 성능(L) / 유지보수(**H**) / 마이그레이션(L)
  - 유지보수 H 의 근거: F1 ~ F13 의 13 영역이 두 벌이고 F5 는 기구까지 다르다 (`ganttGroup.ts:150` resolver 투영 ↔ `presence.ts:4941` 읽는 시점 파생 ↔ `domBinding.components.tsx:46` 두 flag 를 같이 읽는 분기). 12-08 수정이 29 파일이었다.

### 대안 B: 공용 일정 층 — 부품 · 계산 · 편집 틀을 한 벌로, 루트 type · 그림 · 상태 자리는 각자

- 설명: 두 루트 type (`Gantt` · `EventCalendar`) 과 각자의 그림 (Table 시간축 열 ↔ 월 격자 · 시간 격자 · 목록), 보기 상태의 자리 (F14) 는 그대로 둔다. 그 아래에서 같은 일을 하는 코드 (F1 ~ F13) 를 `schedule*` 공용 모듈로 모으고 두 컴포넌트는 차이만 인자로 준다.
- 근거: S2 의 Calendar · RangeCalendar (부품 공용 · 루트와 상태 각자), Bryntum 의 공용 층. 저장소 선례 — `scheduleDrag` · `scheduleEditing` 의 `scheduleBinding` · `CATALOG_SCHEDULE_ROOT_TYPES`.
- 위험: 기술(M) / 성능(L) / 유지보수(L) / 마이그레이션(L)
  - 기술 M: 쓰기 경로 (F12) 를 합칠 때 HC7 을 깨지 않아야 한다. template id 를 그대로 내야 한다 (HC2).

### 대안 C: 컴포넌트 하나로 합친다 — `Schedule` 루트의 보기로 Gantt

- 설명: FullCalendar 처럼 루트 type 하나에 보기 (월 · 주 · 일 · 목록 · 자원별 · 공정) 를 둔다. Gantt 는 그 보기 하나가 된다.
- 근거: FullCalendar 의 timeline 보기. 머리줄 · 상태 · 데이터 경로가 저절로 하나다.
- 위험: 기술(**H**) / 성능(M) / 유지보수(M) / 마이그레이션(**H**)
  - 기술 H: Gantt 는 Table 이다 — 행 계층 · 가상 스크롤 · 열 고정 · 칸 편집 · 행 끌기가 Table 의 것이고 (ADR-323 결정 5 · ADR-334), EventCalendar 는 RAC `Calendar` · `GridList` 다. 한 루트가 두 RAC anatomy 를 가질 수 없다 (`components/Gantt.tsx` ↔ `components/EventCalendar.tsx` · `adr335RacAnatomy`).
  - 마이그레이션 H: 놓인 Gantt · EventCalendar 문서의 type 이 바뀐다. 변환 코드를 두지 않으므로 기존 문서가 열리지 않는다. ADR-334 (3 일 전 Implemented) 를 뒤집는다.

### 대안 D: 공용 층 + 보기 상태도 한 hook · 한 자리로

- 설명: 대안 B 에 더해 보기 상태 (기준 날짜 · 단위 · 확대) 를 `useScheduleState` 하나가 갖고 두 루트가 같은 자리에 저장한다 (RAC `useCalendarState` 를 여러 컴포넌트가 쓰는 방식).
- 근거: 머리줄 동작 · 이름 붙인 상태 · 복원이 한 경로가 된다.
- 위험: 기술(M) / 성능(**H**) / 유지보수(L) / 마이그레이션(M)
  - 성능 H: Gantt 의 보기 상태는 Table 상태 안에 있고 wheel 마다 표 전체를 resolve 하지 않도록 전용 채널을 둔 지 5 일이다 (HC5 — `catalogTableController.ts` · `tableState.ts` `TableTimelineState` · `scheduleEditing.ts:26` `subscribeTimelineView`). 자리를 옮기면 그 경로를 다시 만든다.
  - 마이그레이션 M: 이름 붙인 상태 (ADR-323 결정 8) 의 모양이 바뀐다.

### Risk Threshold Check

| 대안 | 기술  | 성능  | 유지보수 | 마이그레이션 | HIGH+ |
| ---- | :---: | :---: | :------: | :----------: | :---: |
| A    |   L   |   L   |  **H**   |      L       |   1   |
| B    |   M   |   L   |    L     |      L       |   0   |
| C    | **H** |   M   |    M     |    **H**     |   2   |
| D    |   M   | **H** |    L     |      M       |   1   |

대안 B 에 HIGH 가 없다 — 루프를 더 돌지 않는다.

## Decision

**대안 B 를 채택한다.**

1. **경계** — 공용은 「같은 화면 부품 · 같은 계산 · 같은 절차」 다. 각자는 루트 type · RAC anatomy · 그림 (기하) · 보기 상태의 자리 · 고유 조작 (Gantt 의 확대 · 척도 · 행 끌기 · 의존선 / EventCalendar 의 달력 · 목록 · 자원별) 이다.
2. **머리줄 원본 (F1 · F2)** — 머리줄 부품 트리를 내는 builder 하나와 문구 표 하나. 두 원본은 차이 (Select 의 항목 · slot 이름 · 고유 버튼 · id 접두어) 만 준다. 내는 template id 는 지금과 같다 (HC2).
3. **resolver · size 전파 (F3 · F4)** — 「일정 루트의 툴바」 판정 하나와 flag 하나. size 를 받는 type 목록은 루트 type 으로 고른다. 탐색 이름 (`aria-label`) 은 루트 type 마다 그대로다.
4. **Canvas 머리 글자 (F5)** — 제목 · Select 값 글자를 Canvas 에 주는 기구를 **하나**로 한다. 읽는 시점 파생 (`presence`) 을 먼저 시도한다 — 보기 값이 바뀔 때 resolve 가 없다. Gantt 의 축 글자가 Table source 없이 읽는 시점에 나오는지는 Phase 0 이 실측하고, 안 되면 두 컴포넌트 모두 resolver 투영으로 맞춘다. 어느 쪽이든 두 기구가 남지 않는다.
5. **기간 계산 · 제목 (F6 · F7)** — 「기준 날짜 + 단위 → 구간 · 앞뒤 이동」 과 「구간 → 제목」 을 공용 모듈 하나로. 단위는 두 컴포넌트의 합집합 (일 · N 일 · 주 · 월 · 분기 · 년) 이고 주의 첫 요일을 인자로 받는다. EventCalendar 의 월 격자 경계 (앞뒤 주 채움) 와 달력 체계는 EventCalendar 의 것으로 남는다. Gantt 제목의 모양은 사용자 결정 1.
6. **머리줄 동작 · slot 제공 (F8 · F9)** — 머리줄 명령 (오늘 · 이전 · 다음 · 단위 선택) 의 모양 하나. 각 루트가 그 명령을 자기 상태 자리에 쓴다 (F14 는 그대로). 루트가 RAC slot context 값을 만드는 helper 도 하나다.
7. **편집 대화상자 (F10 · F11 · F13)** — 대화상자의 틀 (`Modal > Dialog > 제목 + Form + 버튼 줄` · 오류 자리) 을 내는 원본 builder 하나, 실행 쪽 공용 부분 (초안 상태 · 날짜 글자 ↔ 값 변환 · 저장 · 삭제 · 닫기 · 거절 알림 · 열림과 대상) 하나. 필드 구성은 각자다 (사용자 결정 5).
8. **쓰기 (F12)** — 저장 직전 재판정 · 시각 변환 · 한 번의 쓰기를 공용 핵심 하나로. 한 번의 쓰기는 「기존 행 갱신 (`updateMany`) / 새 행 추가 (`append`) / 반복 일정 예외 행 추가 (`append`)」 중 **하나**다 — 순서대로 이어 하지 않는다. 반복 예외 행의 필드 구성과 Gantt 고유 (진행률 · 색 · 부모 · 휴일 · 작업일 이동) 는 Gantt 에 남아 핵심 위에 얹는다. HC7 은 공용 핵심이 지킨다.
9. **규칙 (When · Do)** — 이름과 인자는 그대로다. 구현만 6 의 명령 모양을 쓴다. 새 capability 0.
10. **하지 않는 것**
    - 루트 type 통합 (대안 C) · 보기 상태 자리 통합 (대안 D — HC5).
    - slot 이름 통일 — Gantt `scale` (축 눈금 단위) 과 EventCalendar `view` (보는 기간) 는 뜻이 다르다. 놓인 문서가 이 이름을 쓴다.
    - 기하 모듈 통합 (F17 — ADR-323 결정 1 대로 둘).
    - Gantt 의 달력 체계 (`calendarSystem`) — 축 눈금은 그레고리력이다.
    - 문서 변환 코드 · template id 변경 (HC2).
    - Timeline 컴포넌트 (ADR-323 의 세 번째) — 머리줄 · 편집 · 기간이 없다.

위험 수용 근거: B 의 남는 위험은 쓰기 경로 합치기 (R1) 와 id 유지 (R2) 다. 쓰기는 지금도 연결 판정 (`scheduleBinding`) 을 같이 쓰고 두 구현의 절차가 같아 (재판정 → 변환 → `updateMany` / `append`) 핵심을 뽑아낼 수 있고, 기존 Preview 스위트 (Gantt 42 · EventCalendar 창 · 편집) 가 결과를 고정한다. id 는 생성물 (`generated/reusableOriginLibrary.ts`) 의 id 집합 비교로 기계 판정한다.

기각 사유:

- **A** — 두 벌이 계속 벌어진다. 12-08 의 29 파일 수정이 같은 비용의 실례다.
- **C** — Gantt 는 Table, EventCalendar 는 Calendar · GridList 라 한 루트가 될 수 없고, 놓인 문서가 깨지며 ADR-334 를 뒤집는다.
- **D** — Gantt 보기 위치 채널 (HC5) 을 다시 만들어야 한다. 얻는 것 (동작 경로 하나) 은 B 의 명령 모양 (결정 6) 으로 대부분 얻는다.

> 구현 상세: [336-schedule-shared-layer-gantt-event-calendar-breakdown.md](../design/336-schedule-shared-layer-gantt-event-calendar-breakdown.md)

### 사용자 결정 (5 건 — 그 Phase 에 닿을 때 묻는다)

|  #  | 항목                                                                                                                                                        | 권고                                                                                                                                                                            | Phase |
| :-: | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---: |
|  1  | Gantt 의 기간 제목 — 지금처럼 축 가운데의 월 · 년 (척도와 무관) / 척도에 맞춘 제목 (일 = 날짜 · 주 = 날짜 범위 · 월 · 분기 · 년 — EventCalendar 와 같은 식) | **척도에 맞춘 제목** — 이전 · 다음 버튼이 척도 한 칸씩 움직이므로 제목이 그 칸을 말해야 한다. 주 척도에서 「November 2026」 은 어느 주인지 알려 주지 않는다                     |   2   |
|  2  | Gantt 에 `firstDayOfWeek` 속성 — 없음 (언어의 관습만) / EventCalendar 와 같은 속성을 둔다 (D2 — composition 확장, `d2Provenance`)                           | **둔다** — 업무 화면은 언어와 무관하게 월요일 시작을 자주 쓴다. 공용 기간 계산이 이 인자를 이미 받으므로 Property 칸 하나로 닿는다                                              |   2   |
|  3  | 두 머리줄의 부품 순서 — 각자 그대로 (Gantt: 오늘 · 척도 · 기간 · − · + · 추가 / EventCalendar: 오늘 · 기간 · 보기 · 표시 · 자원별 · 만들기) / 하나로 맞춘다 | **맞춘다** — 오늘 · 기간 머리 · 단위 Select · 고유 조작 · 만들기 순. 두 컴포넌트를 같은 화면에 놓았을 때 같은 자리에 같은 버튼이 있다. 이미 놓인 것은 그대로 (변환 코드 없음)   |   1   |
|  4  | Gantt 의 보이는 기간 조회 — 지금처럼 Table 의 행 전체 / EventCalendar 의 창 조회 (`scheduleWindowQuery`) 를 Gantt 에도                                      | **이 ADR 에 넣지 않는다** — Gantt 의 행은 계층이다. 날짜 창으로 자르면 창 밖의 부모 행이 빠져 계층이 끊긴다. Table 의 데이터 경로 (정렬 · 필터 · 쪽) 의 문제라 별도 결정이 맞다 |   —   |
|  5  | 편집 폼의 날짜 입력 — 각자 그대로 (Gantt: 기간 `DateRangePicker` 또는 날짜 하나 / EventCalendar: 시작 · 끝 시각 + 종일) / 같은 모양으로                     | **각자 그대로, 틀만 공용** — 공정은 하루 단위 기간이 기본이고 일정은 시각이 기본이다. 제목 · 버튼 줄 · 오류 · 삭제는 같은 모양이 된다                                           |   4   |

## Risks

| ID  | 위험                                                                                                                                                                                                           |  심각도  | 대응                                                                                     |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------: | ---------------------------------------------------------------------------------------- |
| R1  | 쓰기 경로를 합치다 HC7 (전부 아니면 전무 · 저장 직전 재판정 · 반복 일정 예외 행) 이 깨진다 — `scheduleEditing.ts:160` `writeSchedule` · `tableTimelineEditing.ts:307` `saveGanttTask` · `ganttTaskCreation.ts` | **HIGH** | G4 — 기존 Preview 스위트 전량 + 원복 RED (부분 쓰기 · 바뀐 연결 · 반복 일정 3 변이)      |
| R2  | 공용 builder 가 template id 를 다르게 내 놓인 instance 의 override · Layers 이름이 끊긴다                                                                                                                      |   MED    | G1 — 생성물의 id 집합이 Phase 앞뒤로 같다 (사용자 결정 3 이 더하는 것 외 차이 0)         |
| R3  | 공용 모듈이 scene · 기하를 끌어와 첫 화면이 무거워진다 (HC3)                                                                                                                                                   |   MED    | `adr323ScheduleImports.static.test` 에 공용 모듈을 넣는다                                |
| R4  | Canvas 머리 글자 기구를 바꾸다 Gantt 의 가로 이동 · 확대가 다시 열 투영을 한다 (HC5)                                                                                                                           |   MED    | G2 — 12-03 의 열 투영 0 회 시험 (`adr323GanttTable.test.tsx:1244 · 1314`) 이 그대로 통과 |
| R5  | 머리줄 · 대화상자의 Canvas ↔ Preview 모양이 어긋난다                                                                                                                                                           |   MED    | G3 parity (Gantt 11 · EventCalendar) + live Compare Mode                                 |
| R6  | 숫자 고정 게이트 (`adr276ButtonOrigin` · `adr308GroupSelection` · `d2Provenance`) 갱신 누락                                                                                                                    |   LOW    | Phase 마다 builder unit 전량                                                             |
| R7  | 범위가 상태 자리 통합 (대안 D) 으로 번진다                                                                                                                                                                     |   LOW    | 결정 10 — 닿으면 결정 지점 4 로 묻는다                                                   |

## Gates

| Gate | 시점       | 통과 조건                                                                                                                                                                                                                                                                                | 실패 시 대안                                                                   |
| ---- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| G0   | Phase 0 끝 | F1 ~ F17 재대조 (줄 번호 · 빠진 영역) · 기준선 고정 (두 머리줄 · 두 대화상자의 DOM · Canvas record 스냅샷, template id 집합, builder · shared unit 실패 목록) · 결정 4 의 기구 실측 결과                                                                                                 | 실측과 본문이 다르면 breakdown §2 를 고치고 진행 (범위가 바뀌면 질문)          |
| G1   | Phase 1 끝 | template id 집합 차이 = 사용자 결정 3 이 정한 것뿐 (R2) · 두 머리줄 스냅샷 동일 (결정 3 의 순서 외) · 툴바 판정 flag 1 · `GANTT_NAV_SIZED` / `EVENT_CALENDAR_NAV_SIZED` 0 · 루트 size L · 삭제 → 두 툴바가 따라감 (기존 시험)                                                            | 다른 id 가 나오면 builder 인자로 고정 — id 를 바꾸지 않는다                    |
| G2   | Phase 2 끝 | 기간 계산 정답표 (단위 6 × 주 시작 2 × 월말 · 연말 경계) 를 두 컴포넌트의 옛 함수 결과와 대조 — 차이 0 (사용자 결정 1 · 2 가 바꾼 것 외) · Canvas 머리 글자 기구 1 · Gantt 가로 이동 · 확대의 열 투영 0 회 — 열 최소 폭이 그대로인 경우, DST 예외 시험 그대로 통과 (R4) · lazy 경계 (R3) | 기구 통합이 R4 를 깨면 resolver 투영 쪽으로 맞춘다                             |
| G3   | Phase 3 끝 | 머리줄 명령 한 모양 — `changeGanttView` 와 EventCalendar slot handler 가 같은 명령을 받는다 · 규칙 (When · Do) 시험 그대로 · `adr335RacAnatomy` 남은 대상 0 (HC6) · G3 parity Gantt 11 / 11                                                                                              | slot helper 가 Code 보기 export 를 깨면 helper 를 컴포넌트 파일 밖 공용 파일로 |
| G4   | Phase 4 끝 | **R1** — Preview Gantt · EventCalendar 편집 스위트 전량 통과 · 원복 RED 3 변이 (부분 쓰기 허용 · 재판정 생략 · 예외 행 생략) 가 각각 실패 · 두 대화상자 스냅샷 동일 (틀) · D1 예외 게이트 그대로 (HC4)                                                                                   | 한 변이라도 GREEN 이면 공용 핵심을 되돌리고 그 절차만 각자로 남긴다            |
| G5   | Phase 5 끝 | live — Builder 에 두 컴포넌트를 놓고 Canvas · Preview (Compare Mode) · Publish 에서 머리줄 (오늘 · 이전 · 다음 · 단위) · 편집 (만들기 · 고치기 · 지우기) · 끌기 · 루트 size 를 확인, page error 0 · `pnpm codex:preflight` · CHANGELOG                                                   | 실패 항목을 그 Phase 로 되돌려 수리                                            |

집행: 모두 로컬 실행 (vitest unit · browser parity · live 하니스) 과 push 전 `pnpm codex:preflight` 다.

### Live Exercise

2026-12-08, Playwright (Chrome, `locale en-US`) — 사용자 confirm 아님, 실행자 확인. Builder dev 5173 · Publish dev 4638.

- **G5** `apps/builder/scripts/adr336-g5-live.mjs` 21/21: 새 프로젝트에 팔레트 Gantt · EventCalendar 를 놓고 Canvas 머리줄 — Gantt 제목 「Nov 22 – 28, 2026」 (주 척도 · 결정 1) · 단위 값 「Week」 · 달력 제목 「November 2026」, 두 루트 Size L → 오늘 버튼 · 단위 Select 가 L (지우면 M). 프로젝트 파일을 Publish 에서 열어 — Gantt 다음 (Nov 29 – Dec 5) · 이전 (돌아옴) · 오늘 (Dec 6 – 12) · 단위 Month (December 2026), 달력 다음 · 이전 · 오늘, 달력 편집기 (종일 Switch + 기간 하나 — 결정 5) 로 만들기 · 고치기 · 지우기, Gantt 막대 끌기 (Dec 8 – 10 → Dec 9 – 11). Builder · Publish page error 0.
- Phase 별 live (같은 하니스 방식, 이 ADR 의 스크립트): P1 15/15 (머리줄 순서 · 표식 · 이름 · size) · P2 14/14 (척도별 제목 · First day of week · Compare Mode 같은 제목) · P3 9/9 (머리줄 명령) · P4 10/10 (Compare Mode Preview 의 두 편집기 — Switch · 기간 · 날짜 ↔ 시각 전환 · 저장).
- 본 것 하나 (이 ADR 의 변경 밖으로 보임 — HEAD 대조는 하지 않았다): 월 보기에서 그날 목록 팝오버를 거쳐 연 편집기로 마지막 일정을 지우면 빈 목록 팝오버가 남고 Escape 를 받지 않는다 (focus 가 지운 행과 함께 사라짐). 바깥을 누르면 닫힌다.

## Consequences

### Positive

- 머리줄 · 기간 · 편집을 고치면 두 컴포넌트에 같이 닿는다 — 12-08 같은 「다른 쪽에 다시 구현」 이 없어진다.
- Canvas 머리 글자의 기구가 하나가 된다 (`ganttGroup.ts` 투영 ↔ `presence.ts` 파생의 이중 구조 해소).
- 일반 파일 (`resolver.ts` · `presence.ts` · `sizePropagation.ts` · `domBinding.components.tsx`) 의 컴포넌트 이름 분기가 「일정 루트」 한 분기로 준다.
- 사용자 결정 1 ~ 3 을 권고대로 정하면 두 컴포넌트의 머리줄이 같은 순서 · 같은 제목 규칙 · 같은 주 시작 속성을 갖는다.

### Negative

- 공용 모듈이 두 컴포넌트의 차이를 인자로 받는다 — 한쪽만의 요구가 인자를 늘린다. 차이가 인자 셋을 넘는 부분은 공용으로 올리지 않고 각자에 둔다 (breakdown §3 의 기준).
- 쓰기 경로를 건드린다 (R1) — Phase 4 는 원복 RED 까지 간다.
- 숫자 고정 게이트 · 규칙 문서 (`catalog-subparts.md` · `ssot-d1-exceptions.md` 의 `paths`) 를 같이 고친다.
- 이미 놓인 Gantt · EventCalendar 는 옛 부품 순서 그대로다 (사용자 결정 3 — 새로 놓는 것부터).
