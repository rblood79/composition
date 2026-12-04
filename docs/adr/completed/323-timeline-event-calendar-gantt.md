# ADR-323: Timeline · Event Calendar · Gantt — 날짜 축 컴포넌트 셋 (조작 정본은 RAC 목록 · 표, 시간 격자 · 막대는 공용 기하의 그림, 닫힌 D1 예외)

작업·일정 편집기의 부품 조립은 ADR-332에서 Library 원본으로 옮겼다. 시간축 제스처와 저장 동작은 이 ADR의 계약을 따른다.

## Status

Implemented — 2026-11-29 (사용자 `/execute-adr 323` — Phase 0 ~ 8 · G0 ~ G8 닫힘, G8 의 HC5 는 사용자 결정 「A」: 1× 통과 · 4× 는 한계로 기록, VoiceOver 청취 사용자 「확인」). Accepted 2026-11-28 (사용자 `/execute-adr 323` · [리뷰](../reviews/323.md) 최신 round 3 이슈 0 · pending 0 — 승격 근거). 제안 2026-11-26.

> **2026-12-02 Gantt 기능 기준 개정.** 일정 조작의 기준은 ReUI의 Radix Gantt다. Composition은 RAC Table·Virtualizer·Button·Dialog·Calendar로 같은 사용자 흐름을 제공한다. Gantt는 위쪽 RAC Toolbar(GanttNav)와 아래쪽 가상 Table(GanttView)을 담는 Group이다. 팔레트 기본값은 가상 행이며, 리소스별 일정·반복 회차·계획 기준선도 Collection 역할로 지원한다. [비교와 데이터 계약](../design/323-timeline-event-calendar-gantt-breakdown.md#55-gantt--table-의-시간축-열-phase-6--7)

> **2026-12-02 사용자 결정 8 개정.** Gantt의 보기는 기준 날짜가 속한 달력 기간을 선택한다. 일 보기는 15분, 주·월·분기·년 보기는 하루에 맞춰 편집한다. 월말 이동은 원래 작업 길이를 보존한다. [시간축 명세](../design/323-timeline-event-calendar-gantt-breakdown.md#55-gantt--table-의-시간축-열-phase-6--7) · [Round 5 검증](../reviews/323.md#round-5--2026-12-02-reviewer-codex)

> **2026-12-05 결정 5 Superseded by [ADR-334](334-gantt-root-type-context.md).** Gantt 는 Group + GanttNav · GanttView 형제가 아니라 전용 type `Gantt` (`Gantt > Toolbar + Table`) 다. 루트가 속성 · 실행 상태 주소를 갖고 RAC Context · slot 으로 툴바에 잇는다. 표 엔진 재사용 (Decision 5 본문의 시간축 열) · 범위 (6) · 쓰기 (7) · 조회 (8) · D1 예외 (9) 와 나머지 사용자 결정은 그대로다.

> **2026-12-02 구현 리뷰 후속 수리.** 일정·작업의 원본 행 편집, 동시 변경된 일정 기간 보존, 키보드 삭제·자원 변경, 접힌 부모의 기간과 잘린 막대의 진행률을 검증했다. [Round 4 재현과 수리 결과](../reviews/323.md)

> **Phase 0 (G0) 닫힘 — 2026-11-28** ([breakdown §9](../design/323-timeline-event-calendar-gantt-breakdown.md)): 코드 사실 F1 ~ F11 재대조 — 설계에 닿는 차이 0 (줄 이동 · contract 87 · F5 의 시각만 있는 값 비교 추가는 날짜 값과 무관). v3 3.47.7 에도 셋 다 없음 (D2 = composition 확장). ADR-289 행 폼은 빌더 데이터 패널 전용 — 실행 화면의 편집 Dialog 는 새로 만든다 (Decision 4 · 7 그대로, 파일 하나 추가). 시제품: **P1 no-go → 방식 변경** — RAC 가 월 칸 button 에 날짜 `aria-label` 을 붙이고 `CalendarCell` 에 aria prop 통로가 없어 칸 안 일정 글자가 낭독되지 않는다. 칸 이름은 날짜만 두고 낭독기는 날짜 고르기 → 그 날의 목록 · 일정 목록 보기로 일정에 닿는다 (D1 예외를 넓히지 않음 — 넓히려면 결정 지점 3). 날짜 키 이동은 대조군과 같다. P2 go (1x 넘기기 작업 p95 9.4 ms · 기하 0.2 ms, 4x 작업 p95 44.8 ms 병기). P3 go (5,000 행 세로 스크롤 p95 시간축 열 18.0 = 대조군 18.6 · 고정 열 · 키로 막대 Button). P4 go — 세부 셋을 breakdown §4.2-2 에 적었다 (끄는 동안의 Escape 는 전파를 막는다 — 막지 않으면 담은 Modal 이 닫힘 · pointer capture 는 RAC `usePress` 가 푼 뒤에 잡는다 · 움직임 없는 누르기도 listener 를 뗀다). 번들: HEAD 실측 Builder 1,668,315 (앞 상한 1,668,000 을 이미 315 B 초과) → 승인대로 몫 +5,000 — ADR-326 의 같은 날 승인 (1,672,000) 과 합쳐 상한 **1,677,000** (사용자 「권장대로」 2026-11-28) · Preview 172,335 / 327,000. perf ratchet 은 worktree 에 로그인 세션 파일이 없어 측정하지 못했다. 규칙 문서 (`ssot-hierarchy.md` §1 D1) 에 승인을 가리키는 한 줄.

> **Phase 1 (G1) 닫힘 — 2026-11-28** ([breakdown §9](../design/323-timeline-event-calendar-gantt-breakdown.md)): 날짜 축 역할 표 한 곳 (`collections/dateAxisRoles.ts` — 8 역할) · 값 읽기와 「실제 끝」 · 겹침 계약 (`collections/scheduleSpan.ts`) · 기하 둘 (`rendering/schedule/timeGrid.ts` · `dateAxis.ts`) · import 게이트. 시간대 (결정 7) 는 shared 의 읽기 한 곳만 다룬다 — 값마다 instant 와 wall (그 시간대의 시계, UTC 산술) 을 내고 기하는 wall 만 받아 시간대를 모른다 (rendering 외부 의존 0 유지). 일광 절약 전환일은 시계 자리 (봄의 없는 시각 = 빈 칸). 끝이 시작보다 앞선 값은 거절 (`reversed`) — 조회와 그리기가 갈리지 않게. 정답표 31 (날짜변경선 · 뉴욕 전환일 · Santiago 없는 자정 · 월말 · 주 시작 · 「+N」 · scale 다섯 · 의존선) · 원복 RED 6 / 6 · live Chrome 에서 모듈 실행 = 정답표 · 첫 화면 요청 0 · initial Δ 0. preflight 의 rule-size 실패는 HEAD 그대로 (이 Phase 밖 규칙 파일 둘).

> **Phase 2 (G2) 닫힘 — 2026-11-28** ([breakdown §9](../design/323-timeline-event-calendar-gantt-breakdown.md)): **Timeline 을 쓸 수 있다.** `Timeline > TimelineItem` (contract 89) — 항목마다 상태 (사용자 결정 1 — 완료 · 진행 중 · 예정, 연결하면 상태 필드), 표식 · 연결선은 항목이 자기 여백에 그린다 (노드 아님 — DOM `ol > li` 의 `span` 둘 · Canvas 도형, 같은 anchor 함수). 배치 prop 은 `position` (`placement` 는 Overlay 구획 키라 게이트가 막음) — 선 뒤 · 선 앞 · 번갈아. **번갈아는 세로만** — 가로는 항목 높이가 내용마다 달라 선 높이를 맞출 수 없어 `end` 로 그린다 (G2 실패 시 대안을 가로에만 적용). 연결하면 행마다 항목이 반복되고 바인딩의 날짜 축 역할 (Date · Title · Status — 패널 칸) 이 날짜 · 제목 · 상태를 준다. 날짜 글자는 저장 값 그대로 (Table 칸과 같다, ISO 면 `time`) — 지역 형식은 Phase 3 의 formatter 와 같이. G2 parity 20 / 20 (실제 Chrome, rect 359 개 최대 0.062 px · 손 정답 6 fixture) · 배선 6 · 정답표 7 · 원복 RED 7 / 7 · live (팔레트 → Canvas · Publish · Design 패널 배치 · 방향 · Preset 표 연결 → 행 20 개 반복, 콘솔 오류 0). D1 예외 0. 번들 Builder initial 1,671,818 / 1,677,000 · Preview 172,337 / 327,000.

> **Phase 3 (G3) 닫힘 — 2026-11-29.** EventCalendar 월·일정 목록 보기와 기간별 Collection 조회를 연결했다. Chrome에서 날짜 선택과 일별 목록, Canvas 일정 띠를 검증했다. 로컬·원격 기간 조회와 날짜변경선 경계 통합 테스트 9개, G3 Chrome 배치 3개, G2 회귀 20개가 통과했다. Builder initial은 1,686,146 / 1,687,000 B다. [실측과 검증 범위](../design/323-timeline-event-calendar-gantt-breakdown.md)

> **Phase 4 (G4) 닫힘 — 2026-11-29.** Chrome 배포 빌드에서 빈 월·주·일의 키보드 생성과 주·일 일정의 시작·끝 수정, 이동 뒤 표시를 확인했다. Collection 저장과 읽기 전용 전환, Canvas와 Chrome의 시간 격자를 검증했다. 다음은 G5 포인터 편집과 상태·상호작용이다.

> **Phase 5 (G5) 닫힘 — 2026-11-29.** Chrome과 WebKit에서 빈 시간 끌어 만들기, 이동, 시작·끝 조절과 Escape 취소를 확인했다. 읽기 전용·쓰기 거절과 When, 기간과 보기 Do를 Collection 통합 테스트로 확인했다. 다음은 G6 Table 시간축 열이다.

> **Phase 6 (G6) 닫힘 — 2026-11-29.** Gantt 팔레트가 작업·시작·끝·시간축 열을 갖춘 Table을 만든다. 다섯 scale의 눈금·작업·요약·마일스톤·오늘 선이 Chrome과 Canvas에서 1px 이내였고, 겹치는 가상 행 창에서 막대를 유지했다. 다음은 G7 의존선·진행률·편집·확대다.

> **Phase 7 (G7) 닫힘 — 2026-11-29.** Chrome·WebKit 배포 화면에서 키보드 작업 편집, 막대 이동·시작/끝 조절·진행률, Escape 취소, 메뉴와 wheel 확대를 검증했다. Collection의 작업명과 기간은 매핑한 필드를 읽는다. 쓰기 거절 시 변경 기록과 When은 0건이고 재시도 성공 시 각 1건이다. G8의 성능 측정과 VoiceOver 확인은 진행 중이다.

> **Phase 8 (G8) 닫힘 — 2026-11-29** (사용자 결정 「A」 — 1× 통과로 닫고 4× 는 한계로 기록). HC5 는 1× 로 판정한다 (4× 는 병기). 일정 1,000건에서 주 넘기기 · 보기 전환의 1× 프레임 p95 는 16.8–17.6ms 로 입력 없는 프레임 (17.1–17.4ms) 과 같은 범위다 — 60Hz 화면의 프레임 간격 측정은 입력이 없어도 16.7ms 를 넘어, 절대값이 아니라 그 범위로 판정했다. 끌기와 Gantt 5,000행 스크롤도 같은 범위다 (일반 Table 과 같음). **한계**: CPU 4× 에서는 주 넘기기 · 보기 전환이 66–84ms (4 ~ 5 프레임) 걸린다. 번들 · D1 목록 · 세 화면의 Chrome · WebKit 검증 · VoiceOver 청취 (사용자 「확인」) 를 마쳤다. [측정과 판정](../design/323-timeline-event-calendar-gantt-breakdown.md#g8-판정-2026-11-29)

- 사용자 요청: `/create-adr` (2026-11-26). 방향을 정한 원문 (같은 날): 「https://reui.io/components 분석후 우리 컴퍼넌트와 비교하고 reui가 더 편리한 부분과 차용할 부분들 비교 분석해줘」 → 비교 보고 뒤 `/create-adr`.
- 사용자가 이미 답한 것 (2026-11-26):
  1. 범위 = 차용 후보 네 묶음 전부, 문서 단위 = 「묶음마다 ADR 하나」 (결정 지점 1 의 확정). 이 문서는 「Timeline · Event Calendar · Gantt」 묶음이다. 다른 묶음: [320](320-filter-bar-runtime-condition-builder.md) · [321](321-steplist-rating-components.md) · [322](322-cascader-hierarchical-picker.md).
  2. D1 처리 = 「목록 · 표가 조작 정본」 — 키보드 · 낭독 조작은 RAC 부품 (Calendar 월 격자 · 일정 목록 · Table 계층 행 · 편집 Dialog) 으로 하고, 시간 격자 · 막대 · 의존선은 그림이며, 막대 끌기는 포인터 보조 조작이다. **결정 지점 3 (SSOT 경계 — 사용자 컴포넌트의 D1 예외 추가) 의 확정이다.** 예외의 범위는 [breakdown §4](../design/323-timeline-event-calendar-gantt-breakdown.md) 의 목록으로 닫는다. 기각된 선택지: 「막대 · 일정까지 직접 접근성 구현」 · 「제3자 라이브러리 도입」.
- 분리 점검 (4 질문) 은 [ADR-320 Status](320-filter-bar-runtime-condition-builder.md) 에 적었다. 이 ADR 은 기존 ADR 을 나누거나 합치지 않는다. Gantt 는 [ADR-315](315-table-data-grid-state-model.md) (Table) 위의 응용이고 방향은 그대로다.
- 리뷰 round 1 (2026-11-26, codex — [reviews/323.md](../reviews/323.md)): HIGH 3 · MEDIUM 1. 넷 다 코드로 확인하고 설계에 반영했다. Round 2 수리 검증에서 3건을 종결했고, 날짜변경선을 사이에 둔 일정의 조회 누락 (h1) 은 round 3 수리 검증에서 종결됐다. 리뷰 기록 pending 0. 착수는 사용자 `/execute-adr 323`.
- 사용자 답 (2026-11-27, 착수 순서 점검 뒤): **번들 상한 승인** — 320 ~ 323 의 Builder initial Δ 상한 합 (4,000 + 3,000 + 3,000 + 5,000 = 15,000 B) 이 그때 여유 (약 10,600 B, ADR-318 뒤 실측) 를 넘어, 이 ADR 이 쓸 몫만큼 Builder 상한 (`adr201-bundle-gate.mjs` `BUILDER_CEILING`, 지금 1,650,000) 을 올리는 것을 승인했다. 값은 Phase 0 에서 **절대값으로** 정한다 — 그때 HEAD 실측 + 사용자 결정 9 의 몫 (Δ 만 더해 올리면 실제 값과 갈린다 — 2026-11 배포 정지). 만료 (2026-12-25) 연장은 이 승인에 들지 않는다.
- 사용자 답 (2026-11-29, G4 배포 실험 뒤 「조정해」): 결정 9의 ADR-323 누적 Builder 몫을 +5,000 B에서 +8,000 B로 조정했다. 전체 Builder 절대 상한은 1,687,000 B, Preview 몫은 +3,000 B다.
- 사용자 답 (2026-11-28, Phase 1 착수 — 자동 실행이 결정 7 에서 멈춘 뒤): **결정 7 = 「둘 다」** (권고 그대로) — 컴포넌트의 `timeZone` (IANA) 을 적으면 그 시간대, 비면 보는 사람의 브라우저 시간대. 지점이 여러 시간대인 예약 화면의 고정 시간대와 G3 날짜변경선 정답표 (`Pacific/Kiritimati` · `Etc/GMT+12`) 가 prop 으로 선다.
- 사용자 답 (2026-11-28, Phase 2 착수 — 자동 실행이 결정 1 에서 멈춘 뒤): **결정 1 = 「항목마다 상태」** · **결정 2 ~ 6 · 8 = 권고 그대로** (「결정 2 ~ 결정 8 모두 권고 안대로」 — 7 은 앞서 확정). 남은 사용자 결정 없음 (9 = 번들, 2026-11-27 승인).
  > round 1 반영: (h1) 한 날짜 필드의 `between` 조회는 창을 가로지르는 일정을 빠뜨린다 → 겹침 계약과 「일 단위 상위집합 조회 + 받은 행의 정밀 거르기」 (F5 · Decision 8 · R9 · G3). (h2) `updateMany` 는 일부 필드만 쓰고도 성공한다 → 기간 쓰기는 전부 아니면 전무 (F6 · Decision 7 · R10 · G5 · G7). (h3) 빈 주 · 일 보기에 키보드로 일정을 만드는 진입점이 없다 → 머리의 「일정 만들기」 Button 과 컴포넌트가 여는 새 일정 폼 (HC3 · Decision 4 · G4). (m4) 포인터 handler 만으로는 약속한 Escape 취소가 오지 않는다 → 닫힌 예외 2 번의 취소 경로를 적었다: 끄는 동안에만 document 의 `keydown` 으로 Escape (F9 · Decision 9 · breakdown §4.2 · G5 · G7). 예외의 범위 (포인터 끌기와 그 취소) 는 사용자 답 2 그대로다.
  > round 2 반영 (2026-11-26): (h1) 저장 값의 오프셋과 보는 시간대가 날짜변경선을 사이에 두면 글자의 날과 보는 날이 이틀까지 다르다 — 하루 여유의 조회에서 `Pacific/Kiritimati` 의 11-23 00:05 ~ 00:15 일정 (저장 `2026-11-21T22:05-12:00`) 이 빠졌다 → 조회의 여유를 이틀로 넓힌다 (Decision 8 · R9 · G3).
  > round 3 수리 검증: 기존 h1을 종결했다. 날짜변경선 양방향에서 경계 일정을 확인했고 설계 리뷰 잔여 이슈는 0건이다.

## Context

### 도메인

- **D1 (DOM · 접근성)**: 설치된 `react-aria-components` 1.22.1 에 Timeline · 일정표 · Gantt 가 없다. 조작은 있는 RAC 부품이 맡는다 — 월 격자는 `Calendar`, 일정 하나는 `Button`, 일정 목록은 `GridList`, 편집은 `Dialog`, Gantt 의 작업 표는 `Table`. RAC 가 주지 않는 것 (장식 층의 숨김 속성 · 포인터 끌기 · 확대) 만 닫힌 목록의 D1 예외다 (사용자 답 2).
- **D2 (Props)**: S2 1.8.2 · design-data 에 셋 다 없다 (design-data 검색: timeline → scroll-zoom-bar 1 건, gantt 0 건, calendar 류는 날짜 고르기뿐). 정본 순서의 4 번 — composition 확장으로 `d2Provenance.ts` 에 적는다. 날짜 · 지역 prop 은 기존 Calendar 의 이름 (`locale` · `firstDayOfWeek` · `calendarSystem`) 을 그대로 쓴다.
- **D3 (시각)**: 표식 · 일정 상자 · 막대 · 눈금의 모양은 catalog rule 이 정본이다. 시간 격자와 막대의 위치는 **공용 기하 모듈 하나**가 계산하고 Canvas 와 DOM 이 같은 결과를 그린다 (Chart 의 `computeChartScene` 방식).
- 데이터 계산 (보이는 기간의 행 고르기 · 날짜 비교) 은 D1 ~ D3 밖의 데이터 층이다 (ADR-284 · 315).

### 문제

고객의 업무 화면에는 날짜 축 위에 놓이는 데이터가 많다 — 처리 이력, 예약 · 근태 · 일정, 프로젝트 공정. 지금 이것을 보여 줄 길은 Table 과 Chart 뿐이라, 이력을 시간순 띠로, 일정을 달력으로, 공정을 막대로 보여 주지 못한다. ReUI 는 Timeline (정적 표시) · Event Calendar (월 · 주 · 일 · agenda · 끌어 옮기기) · Gantt (막대 · 의존선 · 묶음) 를 준다. 다만 ReUI 의 Gantt 에는 grid · treegrid role 이 없고 막대를 키로 옮기는 길도 확인되지 않으며, 세 컴포넌트 모두 가상화가 없다.

### 코드 사실 (2026-11-26 실측, HEAD `0ea8c33d8`)

- **F1** RAC `CalendarGrid` 는 `table[role=grid]`, `CalendarCell` 은 `td[role=gridcell]` 안의 `div[role=button]` 이고 임의 자식을 받는다 (`.claude/skills/react-aria/references/components/Calendar.md:985`). 자식은 그 button 안에 놓인다 — 칸 안에 또 다른 누를 수 있는 요소를 둘 수 없다.
- **F2** 저장소의 CalendarCell 은 반복 template 이고 Canvas 는 달력을 계산으로 그린다 — `skiaPrimitive: "calendar_month_grid"` (`packages/shared/src/catalog/bindings/CalendarGrid.binding.ts:40`) 가 달력 모델 (`catalog/runtime/calendarModel.ts` — `timeZone` 옵션 `:144`) 을 읽는다.
- **F3** 공용 기하의 선례는 Chart 다 — `computeChartScene` (`packages/rendering/src/chart/computeChartScene.ts:318`) 과 `resolveChartModel` (`chart/model.ts:200`) 을 Canvas 와 DOM 이 같이 읽는다. Chart 에는 쓰기 · 행 계층 · 조작이 없다 (`interactions/componentInteractionSpecs.ts` 에 Chart 0 건), 역할 `startField` · `endField` 는 number 다 (`chart/roles.ts:110-113`).
- **F4** 계층 행은 Table 에 있다 — `fieldMap.children` · `parentId` (`collections/resolveCollectionItems.ts:268-273`), 펼침은 표 상태 `expandedKeys` (`catalog/runtime/tableState.ts:54`), 행 가상 스크롤 · 열 고정 · 칸 편집도 Table 의 것이다 (ADR-315 · 317).
- **F5** 날짜 필드는 `date` 하나이고 정밀도 (`date` · `dateTime`) 를 가진다 (`schemas/dataChange.ts:30`, `:77`). 보기 비교에 `between` · `before` · `after` 가 있다. 날짜 비교는 일 단위다 — 시각이 있는 값도 날로 줄여 순서를 낸다 (`collections/view/comparison.ts:441-455` `order` → `viewDay`), `between` 은 필드 하나의 양 끝을 포함한다 (`:638-646`). 시작 · 끝 두 필드의 겹침을 한 조건으로 말하는 비교는 없다.
- **F6** 실행 중 쓰기는 세션의 `updateMany` 한 길이다 — 여러 행 · 여러 필드를 편집 기록 한 건으로 (`catalog/runtime/catalogPreviewSession.ts:1534`). 거절된 칸 (없는 행 · key 필드 · schema 에 없는 필드 · 계산 필드 · 읽지 못한 값) 은 세기만 하고 나머지를 쓴다 — 일부만 쓰여도 `ok: true` 이고 편집 기록이 한 건 생긴다 (`:1541-1588`, ADR-317 의 붙여넣기에 맞춘 동작). 서버 반영은 `callEndpoint` Do 다.
- **F7** 지금 `fieldMap` 이 읽는 역할은 `value` · `children` · `parentId` · `disabled` · `unavailable` · `unavailableEnd` 다. 시작 · 끝 · 진행률 같은 날짜 축 역할은 없다.
- **F8** 끌기 When 은 RAC `useDragAndDrop` 을 가진 목록 (ListBox · GridList · Tree · Table) 에만 있다 (`interactions/concepts/collectionDragDrop.ts`). 날짜 축 위치를 인자로 내는 When 은 없다.
- **F9** 포인터 끌기를 react-aria `useMove` 로 다루고 pointer capture 를 쓰는 선례가 있다 — Resizable 손잡이 (ADR-318, `catalog/runtime/resizable.components.tsx`). `useMove` 는 포인터의 이동 · 해제 · 취소만 구독하고 키 handler 는 화살표뿐이다 (`react-aria/dist/private/interactions/useMove.mjs:161-215`) — 끄는 중의 Escape 를 받는 길이 없다.
- **F10** 행 편집 폼의 선례가 있다 ([ADR-289](289-data-grid-row-form-column-editor-selection-actions.md)).
- **F11** `LIBRARY_CONTRACT_VERSION` 79, initial 번들 여유 Builder 약 10,600 B (상한 만료 2026-12-25, 커밋당 Δ 상한 4,096 · 3,584 B — Phase 0 재측정).

### 레퍼런스

- **ReUI** (registry 소스 읽음): Timeline 은 role 없는 `div` 이고 상호작용이 없다. Event Calendar 는 보기 6 (month · week · day · days · agenda · resource), 일정 형식 (`start` · `end` exclusive · `allDay` · 반복 rule), 끌어 옮기기 · 길이 조절 · 끌어 만들기, 월 보기만 `role="grid"`. Gantt 는 scale 5 (day ~ year) · 의존 (finish-to-start 만, 그리기 전용) · 진행률 · 묶음 · baseline, 막대는 `button`.
- **대표 라이브러리**: FullCalendar · react-big-calendar · Schedule-X (일정), frappe-gantt · SVAR · dhtmlxGantt · Bryntum (공정), MUI · Ant Design Timeline. 의존 형식은 선행 id 배열 (ReUI · frappe) 과 link 행 4 종 (dhtmlx · SVAR) 두 부류다.
- **접근성 관행**: APG 에 시간 격자 · Gantt 패턴이 없다. Google Calendar 는 화면 낭독기에 일정 목록 보기를 권하고, dhtmlxGantt 는 작업 표를 treegrid 로 두고 막대를 그림 (`role="img"`) 으로 두며 날짜는 대화상자에서 고친다.
- 대조 표 전문은 [breakdown §2](../design/323-timeline-event-calendar-gantt-breakdown.md).

### Hard constraints

- **HC1** 새 런타임 의존성 0 — 날짜 계산은 이미 쓰는 `@internationalized/date` 로 한다.
- **HC2** D1 예외는 breakdown §4 의 목록으로 닫힌다 (사용자 답 2) — 장식 층의 숨김 속성, 일정 상자 · 막대의 포인터 끌기와 빈 자리 끌어 만들기, Gantt 의 확대. 구현이 쓰는 role · `aria-*` · 키 handler 가 그 목록과 RAC 가 내는 것을 넘으면 안 된다 (정적 검사).
- **HC3** 키보드만으로 모든 편집 — 일정 · 작업의 날짜 바꾸기 · 만들기 · 지우기를 Dialog 와 표의 칸에서 한다. 포인터 끌기에만 있는 편집이 없고, 일정이 하나도 없는 기간에서도 키보드로 첫 일정을 만든다.
- **HC4** 대칭: 같은 데이터와 작성 값에서 Canvas 와 Preview 첫 화면의 일정 상자 · 막대 · 표식 rect 가 ±1 px 로 같다. 두 consumer 가 같은 기하 모듈을 읽고, 기준값은 실제 Chrome 의 `getBoundingClientRect` 다.
- **HC5** 성능 (CPU 1x, 4x 병기): 일정 1,000 건 문서의 주 보기에서 보기 전환과 주 넘기기가 frame p95 ≤ 16.7 ms 로 이어지고, Gantt 5,000 행의 세로 스크롤이 같은 문서의 Table 가상 스크롤 기준선 안이며, 끌기 중 frame p95 ≤ 16.7 ms 다.
- **HC6** 번들: 세 컴포넌트의 기하 계산과 실행 코드는 쓰는 문서에서만 읽는 lazy chunk 다. initial Δ 는 사용자 결정 9 안.
- **HC7** 쓰기는 세션 편집 기록 한 길이다 (F6). 컴포넌트가 문서나 data store 를 직접 바꾸지 않는다. 한 일정의 기간 (시작 · 끝) 은 같이 쓰이거나 같이 안 쓰인다.
- **HC10** 보이는 기간에 걸친 일정을 빠뜨리지 않는다 — 조회는 겹침 계약 (Decision 8) 의 상위집합만 줄이고, 줄일 수 없으면 알리며 거절한다 (조용한 누락 금지).
- **HC8** 날짜 값은 기존 `date` 필드 형식 그대로다 — 새 필드 타입을 만들지 않는다. 끝 시각은 exclusive 로 읽는다.
- **HC9** 문서 변환 코드 0 — contract 는 더하기만.

### Soft constraints

- RAC · S2 가 일정표나 Gantt 를 내면 그 컴포넌트로 바꾸고 예외를 지운다.
- RTL 은 대상이 아니다. 날짜 컴포넌트의 `locale` · 달력 체계 선택은 기존 그대로 따른다.
- 사용자는 비개발자다 — 「시작 필드 · 끝 필드」 를 고르면 그려진다.

## Alternatives Considered

### 대안 A: 제3자 라이브러리 도입 (FullCalendar · SVAR Gantt · ReUI 소스)

- 위험: 기술 MEDIUM / 성능 MEDIUM (번들 — F11 의 여유 약 10 KB) / 유지보수 **HIGH** (DOM · 접근성이 RAC 밖이고 Canvas 가 같은 모양을 그릴 수 없다 — Builder 와 Preview 가 달라진다) / 마이그레이션 LOW. 사용자 답 2 에서 기각.

### 대안 B: 일정 · 막대 하나하나에 직접 접근성 구현

- 설명: 시간 격자와 타임라인의 요소가 focus 를 받고 화살표로 옮기고 길이를 조절한다. role · `aria-*` · 키를 직접 적는다.
- 위험: 기술 **HIGH** (APG 에 패턴이 없어 기준을 우리가 만든다) / 성능 MEDIUM / 유지보수 **HIGH** (D1 예외 목록이 크다) / 마이그레이션 LOW. 사용자 답 2 에서 기각.

### 대안 C: 조작 정본은 RAC 목록 · 표, 시간 격자 · 막대는 공용 기하의 그림 (채택)

- 설명: 조작과 낭독은 RAC 부품이 맡는다. 시간 격자의 일정과 Gantt 의 막대는 공용 기하 모듈이 낸 자리에 그리고, 누를 수 있는 일정 · 막대는 RAC `Button` 이다. 포인터 끌기는 같은 편집의 빠른 길이다.
- 근거: F1 · F2 (월 격자 = RAC Calendar · Canvas 계산 그리기) · F3 (공용 기하 선례) · F4 (Table 이 계층 · 가상 스크롤 · 편집을 이미 가진다) · F6 · F9.
- 위험: 기술 MEDIUM (기하 모듈 둘 — 시간 격자 · 날짜 축 막대) / 성능 MEDIUM (HC5) / 유지보수 MEDIUM (닫힌 예외를 유지) / 마이그레이션 LOW.

### 대안 D: Chart 의 종류로 넣기 (Gantt · 일정 = chartType)

- 설명: Chart 의 종류 표에 gantt · schedule 을 더한다.
- 근거: scene · 시간 축 · lazy family 가 이미 있다.
- 위험: 기술 **HIGH** (Chart 에는 쓰기 · 행 계층 · 조작 · 날짜 역할이 없다 — F3. 전부 Chart 에 새로 들여야 한다) / 성능 MEDIUM / 유지보수 **HIGH** (Chart 의 「집계해 보여 주는 그림」 과 「행 하나를 고치는 표면」 이 한 컴포넌트에 섞인다) / 마이그레이션 LOW.

### Risk Threshold Check

| 대안 | HIGH 이상       | 판정               |
| ---- | --------------- | ------------------ |
| A    | 유지보수        | 기각 (사용자 답 2) |
| B    | 기술 · 유지보수 | 기각 (사용자 답 2) |
| C    | 없음 (MEDIUM 3) | 채택 — 루프 불필요 |
| D    | 기술 · 유지보수 | 기각               |

## Decision

**대안 C 를 채택한다.**

1. **공용** — 날짜 축 역할을 `fieldMap` 에 더한다: 시작 · 끝 · 종일 · 진행률 · 선행 · 색 (컴포넌트마다 쓰는 것만). 날짜 값은 `date` 필드 그대로이고 끝은 exclusive 다 (HC8). 위치 계산은 공용 기하 모듈 둘 — 시간 격자 (겹치는 일정의 칸 나누기 · 여러 날 띠의 줄 배정) 와 날짜 축 막대 (눈금 · 막대 · 요약 · 의존선).
2. **Timeline** — `Timeline` > `TimelineItem` (자식 노드 또는 연결된 행마다 반복). 항목은 표식 · 연결선 · 날짜 · 제목 · 자유 내용이다. 순서 목록 구조이고 상호작용이 없다 — RAC 부품도 D1 예외도 쓰지 않는다. `orientation` 과 배치 (한쪽 · 번갈아) 를 고른다. 항목의 상태 표시는 사용자 결정 1.
3. **Event Calendar 의 보기** — 월 · 주 · 일 · 일정 목록 넷을 모두 넣고 실행 중에 바꾼다. N 일 보기와 자원별 보기는 사용자 결정 2.
4. **Event Calendar 의 조작**
   - 월 보기는 RAC `Calendar` 다. 날짜 칸 안에 그 날의 일정 글자 (최대 몇 줄 + 「+N」) 를 그리고, 날짜를 고르면 그 날의 일정 목록이 열린다 — 칸 안의 일정은 누르는 요소가 아니다 (F1).
   - 주 · 일 보기의 일정은 기하 모듈이 낸 자리에 놓인 RAC `Button` 이다. 누르면 편집 Dialog 가 열리고 Tab 으로 시간 순서대로 닿는다. 시간 격자 옆에 일정 목록을 같이 둘지는 사용자 결정 3.
   - 일정 목록 보기는 RAC `GridList` 다.
   - 편집은 Dialog 안의 날짜 · 시간 필드다 (행 편집 폼 — F10). 포인터로는 일정을 끌어 옮기고 양 끝을 끌어 길이를 바꾸고 빈 자리를 끌어 새 일정의 기간을 정한다.
   - 만들기는 컴포넌트가 여는 새 일정 폼 하나다 — 머리의 RAC `Button` 「일정 만들기」 (모든 보기에 늘 있다 · 읽기 전용이면 없다) · 빈 자리 누르기 · 끌어 만들기가 같은 폼을 열고 기간만 다르게 채운다. 일정이 없는 주 · 일 보기에서도 Tab 으로 그 Button 에 닿는다 (HC3). Gantt 의 새 작업은 Table 의 행 추가 그대로다.
5. **Gantt** — 새 표 엔진을 만들지 않는다. Table 에 「시간축 열」 을 더한다 — 그 열의 칸이 행의 막대를 그리고, 열의 머리글이 날짜 눈금이며, 의존선은 열 위의 장식 층이다. 계층 · 펼침 · 가상 스크롤 · 열 고정 · 정렬 · 칸 편집은 Table 의 것 그대로다 (F4). 막대는 칸 안의 RAC `Button` (누르면 편집) 이고 날짜는 표의 날짜 칸에서도 고친다. 팔레트의 「Gantt」 를 전용 type 으로 둘지 Table 의 구성으로 둘지는 사용자 결정 5. — **형태 (사용자 결정 5) 는 Superseded by [ADR-334](334-gantt-root-type-context.md)** (전용 type `Gantt`, 2026-12-05).
6. **Gantt 의 범위** — scale 다섯 (일 · 주 · 월 · 분기 · 년) 과 확대, 마일스톤 (시작 = 끝), 묶음 행의 요약 막대, 진행률, 오늘 선, 주말 음영. 의존은 사용자 결정 6. 의존은 그리기만 한다 — 선행이 밀려도 후행을 자동으로 옮기지 않고, 어긋난 의존은 다른 선 모양으로 보여 준다.
7. **쓰기** — 끌기와 편집 Dialog 는 세션의 한 쓰기로 시작 · 끝 (· 진행률) 을 쓴다 (HC7). 기간 쓰기는 **전부 아니면 전무** 다 — 놓는 시점에 대상 행과 기간 필드를 모두 다시 판정하고 하나라도 쓸 수 없으면 아무것도 쓰지 않는다 (`updateMany` 에 더하는 방식 — 지금의 부분 쓰기는 붙여넣기용으로 그대로 둔다, F6). 편집 기록 · When · 성공 알림은 기간 전체가 쓰인 뒤에만 나오고, 거절은 사유와 함께 알린다. When 「일정 변경」 · 「빈 자리 선택」 (인자: key · 시작 · 끝) 을 내고, 서버 반영은 작성자의 `callEndpoint` Do 다.
8. **실행 상태 · 보이는 기간의 조회** — Event Calendar 의 보기 종류와 기준 날짜, Gantt 의 scale · 보이는 기간은 실행 상태이고 이름 붙인 상태로 읽을 수 있다. 문서에는 시작 값만 저장한다.
   - 겹침 계약: 일정이 보이는 창 `[창 시작, 창 끝)` 에 든다 = `시작 < 창 끝` 그리고 `실제 끝 > 창 시작`. 실제 끝 = 끝 값, 끝이 없으면 시작 + 기본 길이, 날만 있는 값은 그 날 전체 (끝 날은 exclusive — HC8).
   - 조회 (보기 조건과 서버 요청) 는 그 계약의 **일 단위 상위집합** 이다 — 날짜 비교가 일 단위이고 (F5) 저장 값의 오프셋 (−12:00 ~ +14:00) 과 보는 시간대가 달라 글자의 날과 보는 날이 이틀까지 다를 수 있으므로 양쪽에 이틀을 더 받는다. 정확한 시각 비교는 받은 행에 한다 (기하 모듈에 넘기기 전).
   - 요청이 상위집합 조건을 담지 못하면 (끝이 빈 행을 위한 「또는」 을 `suffix` 형식이 못 싣는다) 조건을 줄여 보내지 않는다 — 상한 (`VIEW_LOCAL_LOAD_CAP`) 안에서 전량을 불러와 로컬에서 거르고, 넘으면 알리며 거절한다 (HC10). 창 안의 행은 쪽으로 자르지 않는다.
9. **D1 예외 (닫힌 목록)** — (1) 장식 층 (눈금선 · 현재 시각 선 · 의존선 · 주말 음영) 요소의 숨김 속성, (2) 일정 상자 · 막대 요소의 포인터 끌기 (옮기기 · 양 끝 길이 조절 · 진행률) 와 빈 자리 끌어 만들기 — `useMove` 의 포인터 handler 와 pointer capture 이고 요소에는 키 handler 를 붙이지 않는다. 끌기의 취소만 키를 읽는다: 끄는 동안 (pointerdown ~ 놓기) 에만 owner document 의 `keydown` 으로 Escape 를 받아 원래 자리로 되돌리고 쓰지 않는다 (`useMove` 에는 그 길이 없다 — F9), (3) Gantt 시간축의 가로 스크롤과 Ctrl / Cmd + wheel 확대. 끌기 결과는 react-aria `announce` 로 알린다. 목록 전문과 그대로 두는 것은 breakdown §4. 규칙 파일 (`.claude/rules/ssot-hierarchy.md` §1 D1) 에는 Accepted 승격 때 승인을 가리키는 한 줄을 넣고 구현이 끝날 때 목록 전문을 옮긴다 (ADR-318 과 같은 방식).
10. **Canvas** — 작성 값과 표본 행으로 정지 모양을 그린다 (시작 보기 · 기준 날짜 · scale). 보기 전환 · 끌기 · 편집은 Preview · Publish 에만 있다.
11. **하지 않는 것**
    - 제3자 라이브러리 (대안 A) · 일정과 막대의 직접 접근성 구현 (대안 B) · Chart 종류로 넣기 (대안 D).
    - 자동 일정 (선행이 밀리면 후행을 옮김) · critical path · 작업 분할. Gantt 계획 기준선과 리소스 배정은 2026-12-02 개정 범위에 포함한다.
    - 반복 규칙의 해석 — 사용자 결정 4 의 권고 밖.
    - 내보내기 (PDF · MS Project) · 인쇄 전용 배치.
    - 문서 변환 코드 (HC9).

위험 수용 근거: C 의 남는 위험은 기하 모듈 둘과 Table 시간축 열이다. 기하는 입력 (기간 · 일정 목록 · 눈금) 과 출력 (rect 목록) 이 숫자인 순수 함수라 정답표로 고정할 수 있고, Canvas 와 DOM 이 같은 출력을 읽으므로 대칭이 구조로 선다. 조작과 낭독은 RAC 부품이라 새 접근성 기준을 만들지 않는다.

기각 사유:

- **A** — 사용자 답 2. Canvas 가 같은 모양을 그릴 수 없어 Builder 와 Preview 가 달라진다.
- **B** — 사용자 답 2. APG 에 기준이 없고 예외 목록이 크다.
- **D** — Chart 에 쓰기 · 계층 · 조작을 전부 새로 들여야 하고, 집계 그림과 행 편집 표면이 섞인다.

> 구현 상세: [323-timeline-event-calendar-gantt-breakdown.md](../design/323-timeline-event-calendar-gantt-breakdown.md)

### 사용자 결정 (9 건 — 그 Phase 에 닿을 때 묻는다)

|  #  | 항목                                                                                                                 | 권고                                                                                                                                                                                                                                                                                                                               | 닿는 Phase |
| :-: | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------: |
|  1  | Timeline 항목의 상태 표시 — 항목마다 상태 (완료 · 진행 중 · 예정 — 필드에서 읽음) / 「여기까지 완료」 값 하나 / 없음 | **확정 (사용자 2026-11-28)**: 항목마다 상태 — 이력 데이터의 필드 하나로 표식 색이 정해진다. 「여기까지」 값은 StepList (ADR-321) 의 쓰임이다                                                                                                                                                                                       |     2      |
|  2  | Event Calendar 의 추가 보기 — N 일 보기 · 자원별 보기 (회의실 · 담당자마다 열)                                       | **확정 (사용자 2026-11-28)**: 둘 다 넣는다 — 예약 화면은 자원별 보기가 기본 모양이다. 자원 = 역할 필드 하나 (또는 참조 필드)                                                                                                                                                                                                       |     4      |
|  3  | 주 · 일 보기의 일정 목록 — 격자 옆에 같이 보인다 (끌 수 있음) / 일정 목록 보기에서만                                 | **확정 (사용자 2026-11-28)**: 같이 보이는 스위치 (기본 꺼짐) — 일정 Button 이 Tab 으로 닿으므로 키보드 조작은 격자에서도 된다. 낭독기 사용자는 일정 목록 보기를 쓴다                                                                                                                                                               |     4      |
|  4  | 반복 일정 — 행 하나 = 일정 한 건 (반복은 데이터가 펼쳐서 준다) / 반복 규칙 (RRULE) 을 컴포넌트가 펼침                | **확정 (사용자 2026-11-28)**: 행 하나 = 일정 한 건 — 업무 시스템은 반복을 서버가 펼쳐 주는 경우가 많고, 규칙 해석은 편집 (이 건만 · 이후 전부) 까지 형식이 따로 필요하다                                                                                                                                                           |     3      |
|  5  | Gantt 의 형태 — Table 의 구성 (시간축 열 + 팔레트 「Gantt」 가 그 구성으로 놓음) / 전용 type `Gantt`                 | **확정 (사용자 2026-11-28)**: Gantt 그룹 안에 GanttNav와 Table 기반 GanttView를 형제로 둔다(2026-12-02 개정). 정렬 · 필터 · 묶음 · 편집 · 필터 바 (ADR-320) 가 그대로 따라온다. 새 type 은 같은 기구를 두 번 등록하게 한다. **Superseded by [ADR-334](334-gantt-root-type-context.md) (2026-12-05) — 전용 type `Gantt` + Context** |     6      |
|  6  | 의존의 형식 — 선행 key 목록 필드 (끝 → 시작 한 종류) / 종류 넷 (FS · SS · FF · SF) 과 지연                           | **확정 (사용자 2026-11-28)**: 선행 key 목록 (끝 → 시작) — `array` 필드 하나로 서고 ReUI · frappe 와 같다. 종류 넷은 link 표가 따로 필요하다                                                                                                                                                                                        |     7      |
|  7  | 시간대 — 보는 사람의 브라우저 시간대 / 컴포넌트의 `timeZone` (IANA) / 둘 다                                          | **확정 (사용자 2026-11-28): 둘 다** (기본 = 브라우저) — 지점이 여러 시간대에 있는 예약 화면은 고정 시간대가 필요하다                                                                                                                                                                                                               |     1      |
|  8  | 일정과 Gantt의 끌기 단위                                                                                             | **개정 확정 (2026-12-02)**. Gantt는 ReUI 기준으로 일 보기 15분, 주~년 보기 하루. 날짜 값도 필요하면 시각까지 저장. EventCalendar 기본 15분.                                                                                                                                                                                        |   5 · 7    |
|  9  | 번들 Δ 수용 범위                                                                                                     | 누적 initial Δ ≤ Builder +8,000 · Preview +3,000 B gzip. Builder 절대 상한 1,687,000 B. 기하와 실행은 lazy. 넘으면 보고                                                                                                                                                                                                            |  각 Phase  |

## Risks

| ID  | 위험                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 심각도 | 대응                                                                                                                                                                                                                                                                              |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Canvas 와 DOM 의 일정 · 막대 자리가 어긋난다 — 기하 모듈을 한쪽만 읽거나 (선례의 두 자리: `packages/rendering/src/renderers/skiaPrimitives.ts` 의 `calendar_month_grid` · `chart_scene`), 날짜 → px 변환이 시간대 · 정밀도 (`schemas/dataChange.ts:77`) · 끝 exclusive 에서 갈린다                                                                                                                                                                               |  HIGH  | G1 — 기하 정답표 (자정 · 주 시작 · 월말 · 일광 절약 전환일 · 날만 있는 값과 시각이 있는 값) · G3 · G4 · G6 의 Canvas rect = Chrome rect ±1 px                                                                                                                                     |
| R2  | Table 시간축 열이 Table 의 기존 기구를 깬다 — 열 트랙과 폭 (`catalog/runtime/tableTracks.ts`), 가로 스크롤과 열 고정, 가상 스크롤 창, 칸 안 Button 의 focus 이동 (`catalog/runtime/tableOperationsDom.components.tsx`), Canvas 의 Table 그리기                                                                                                                                                                                                                   |  HIGH  | G0 시제품 P3 (시간축 열 · 5,000 행) · G6 — ADR-315 · 317 의 Table 테스트 전량 통과 · 시간축 열이 없는 Table 의 동작 무변경 · 원복 RED                                                                                                                                             |
| R3  | D1 예외가 목록을 넘는다 — 새 `catalog/runtime/eventCalendar.components.tsx` · `tableTimelineColumn.components.tsx` 가 목록 밖 속성 · 키를 쓰거나, 끌기가 중첩된 스크롤 · iframe 위에서 이어지거나, 끌기 취소의 Escape listener 가 끌지 않을 때도 남는다 (선례 `catalog/runtime/resizable.components.tsx` 의 pointer capture)                                                                                                                                     |  HIGH  | G5 · G7 — 구현의 role · `aria-*` · 키 = breakdown §4 (정적 검사 — 선례 `adr318D1List.static.test.ts`) · 포인터 끌기 없이 같은 편집이 되는 키보드 경로 · 끌기 중 Escape 뒤 놓기 = 원래 자리 · 편집 기록 0 · When 0 · 끌지 않을 때 document listener 0 · G8 VoiceOver 청취 (사용자) |
| R4  | 느리다 — 주 보기의 겹침 계산이 일정 수의 제곱으로 늘거나, 시간축 열의 칸이 보이지 않는 기간까지 그리거나, 끌기 중 매 프레임 세션 쓰기 (`catalog/runtime/catalogPreviewSession.ts:1534` `updateMany`) 가 보기 전체를 다시 그린다 (ADR-318 HC5 에서 잰 경로). 닿는 자리: 새 기하 모듈 둘 · `catalog/runtime/tableTracks.ts` (시간축 열의 폭) · `catalog/runtime/calendarModel.ts` (보이는 기간)                                                                    |  HIGH  | G0 시제품 P2 · P3 · G8 — HC5 측정. 보이는 기간만 계산하고, 끌기 중에는 요소 style 만 바꾸고 쓰기는 놓을 때 한 번                                                                                                                                                                  |
| R5  | 범위가 넓어 한 ADR 이 오래 열린다 (컴포넌트 셋 · Phase 9)                                                                                                                                                                                                                                                                                                                                                                                                        | MEDIUM | 컴포넌트 단위로 닫는다 (Timeline → Event Calendar → Gantt) — 앞 컴포넌트가 닫히면 그것만으로 쓸 수 있다. 나누자는 요청은 결정 지점 1                                                                                                                                              |
| R6  | 날짜 축 역할이 `fieldMap` 의 닫히지 않은 키에 더해진다 — 역할 이름이 컴포넌트마다 갈린다                                                                                                                                                                                                                                                                                                                                                                         | MEDIUM | Phase 1 에서 역할 표 한 곳을 두고 세 컴포넌트가 그 표에서 읽는다                                                                                                                                                                                                                  |
| R7  | initial 번들 (F11) — 세 컴포넌트의 등록 몫                                                                                                                                                                                                                                                                                                                                                                                                                       | MEDIUM | G0 기준선 · Phase 마다 Δ (사용자 결정 9). 상한 만료 (2026-12-25) 전에 재승인 여부를 보고                                                                                                                                                                                          |
| R9  | 보이는 기간에 걸친 일정이 조회에서 빠진다 — 한 날짜 필드의 `between` 은 창을 가로지르는 일정을 못 잡고 창 끝 날에 시작하는 일정을 넣는다 (`collections/view/comparison.ts:638-646`), 날짜 순서가 일 단위이고 그 날은 저장된 글자의 날이라 보는 시간대의 날과 이틀까지 다르다 (`:393-396` · `:441-455`), `suffix` 형식은 「또는」 을 못 싣는다 (`collections/view/serialize.ts:455-466`), 전량 로드의 상한 (`catalog/runtime/catalogPreviewSession.ts:2070-2110`) |  HIGH  | 겹침 계약 · 일 단위 상위집합 조회 · 받은 행의 정밀 거르기 · 못 줄이면 전량 로드 또는 거절 (Decision 8 · HC10). G3 — 경계 일정 id 정답표가 로컬 = `body` 원격 = `suffix` 원격                                                                                                      |
| R10 | 기간의 한쪽만 저장된다 — `updateMany` 가 거절된 칸을 빼고 쓴다 (`catalog/runtime/catalogPreviewSession.ts:1541-1588`), 칸의 판정 `itemFields` (같은 파일), 끌기 뒤의 쓰기 (새 `catalog/runtime/scheduleDrag.components.tsx`) 와 편집 Dialog 의 쓰기                                                                                                                                                                                                              |  HIGH  | 전부 아니면 전무 쓰기 (Decision 7 · HC7). G5 · G7 — 기간 필드 하나가 거절되는 입력에서 시작 · 끝 둘 다 그대로 · 편집 기록 0 · When 0 · 성공 알림 0                                                                                                                                |
| R8  | Canvas 의 「오늘」 이 날마다 달라 시각 비교가 흔들린다                                                                                                                                                                                                                                                                                                                                                                                                           |  LOW   | 달력 모델의 기준 날짜 주입 (F2) 을 그대로 쓴다                                                                                                                                                                                                                                    |

HIGH 가 여섯이다. Phase 를 다른 ADR 로 나눌 수 있는지 물었고 나누지 않는다 — 사용자가 이 묶음을 ADR 하나로 정했고 (Status), 여섯 중 다섯 (R1 · R3 · R4 · R9 · R10) 은 세 컴포넌트가 같이 쓰는 기하 · 예외 목록 · 끌기 · 조회 · 쓰기에서 나온다. 대신 컴포넌트 단위로 닫는다 (R5).

## Gates

측정 조건 ([measurement-validity.md](../../../.claude/rules/measurement-validity.md)): 속도 측정의 문서는 부하용 생성 문서 (규모 전용) 다. 불리한 경우 = 한 주에 일정 200 건이 겹치는 주 보기 · 4 단 계층 5,000 행에 의존 2,000 개인 Gantt · 가장 잘게 확대한 scale. 대조군 = 같은 문서의 시간축 열 없는 Table 가상 스크롤과 교대 3 쌍, 끌기는 「매 프레임 쓰기」 arm 과 「놓을 때 쓰기」 arm 의 교대 3 쌍. 조건 = production 빌드 · headed Chrome · 보이는 탭 · CPU 1x 와 4x. 기하의 기준값은 따로 적은 정답표 (하드코딩한 rect) 이고 Canvas 출력으로 채점하지 않는다. 조회의 기준값은 하드코딩한 일정 id 목록이고 (창을 가로지르는 일정 · 창 끝 날에 시작하는 일정 · 끝이 없는 일정 · 날만 있는 값 · 자정에 끝나는 일정) 평가기 출력으로 채점하지 않는다. 배치 대조의 기준값은 실제 Chrome 의 rect 다.

| Gate | 시점       | 통과 조건                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | 실패 시 대안                                                          |
| ---- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| G0   | Phase 0 끝 | 코드 사실 F1 ~ F11 재대조 차이 0 · v3 확인 · ADR-289 행 폼의 적용 범위 · 시제품 4 (월 칸 안 일정 글자의 낭독 · 주 보기 200 건 겹침 · Table 시간축 열 5,000 행 · 끌기와 pointer capture) 의 go / no-go · 번들과 속도 기준선                                                                                                                                                                                                                                                                                                                                          | no-go 항목은 방식을 바꾸거나 빼고 사용자에게 보고 (D1 은 결정 지점 3) |
| G1   | Phase 1 끝 | 날짜 축 역할 표 · 기하 모듈 둘이 정답표와 일치 (경계 날짜 포함) · 시간대 (결정 7) · 첫 화면 모듈이 기하 모듈을 값으로 import 하지 않음 (정적 검사)                                                                                                                                                                                                                                                                                                                                                                                                                  | 어긋나는 경계를 정답표와 함께 사용자에게 보고                         |
| G2   | Phase 2 끝 | Timeline 등록 게이트 (`pnpm codex:preflight` 의 registration · `d2S2Alignment.static.test.ts`) · contract · 방향 둘 × 배치 셋의 Canvas rect = Chrome rect ±1 px · 연결된 행마다 반복 · 원복 RED                                                                                                                                                                                                                                                                                                                                                                     | 번갈아 배치를 빼고 보고                                               |
| G3   | Phase 3 끝 | Event Calendar 월 보기 · 일정 목록 보기 — 날짜 키 이동이 RAC 그대로 · 날짜를 고르면 그 날의 목록 · 여러 날 띠의 줄 배정이 정답표와 일치 · 보이는 기간 조회의 일정 id 가 정답표와 일치 (11-23 ~ 11-30 창에서 11-21 ~ 12-02 일정 포함 · 11-30 시작 일정 제외) 하고 로컬 = `body` 원격 = `suffix` 원격 (상한 안) 이 같음 · 날짜변경선 경계 둘 (표시 `Pacific/Kiritimati` · 저장 `−12:00` 의 11-23 00:05 ~ 00:15 일정 포함, 표시 `Etc/GMT+12` · 저장 `+14:00` 의 창 마지막 날 23:45 ~ 23:55 일정 포함) · 상한을 넘는 `suffix` 원격은 알림과 함께 거절 · Canvas = Chrome | 여러 날 띠를 날마다의 조각 글자로                                     |
| G4   | Phase 4 끝 | 주 · 일 보기 (· 결정 2 의 보기) — 일정 Button 이 시간 순서로 Tab 에 닿음 · 편집 Dialog 로 날짜를 바꾸면 자리가 정답표대로 · 일정 0 건인 월 · 주 · 일 보기에서 키보드만으로 「일정 만들기」 → 폼 → 저장한 일정이 그 자리에 보임 · 겹침 배치 · 종일 행 · 현재 시각 선 · Canvas = Chrome                                                                                                                                                                                                                                                                               | 자원별 보기를 빼고 보고                                               |
| G5   | Phase 5 끝 | 끌어 옮기기 · 길이 조절 · 끌어 만들기가 단위 (결정 8) 대로 쓰고 When 2 가 실행 · 편집 기록 한 건 · 기간 필드 하나가 거절되는 입력 (끄는 중 끝 필드가 지워짐 · 쓸 수 없는 필드) 에서 시작 · 끝 둘 다 그대로 · 편집 기록 0 · When 0 · 끌기 중 Escape 뒤 놓기 = 원래 자리 · 편집 기록 0 · When 0 · 구현의 속성 · 키 = breakdown §4 (정적 검사) · Chrome 과 WebKit live                                                                                                                                                                                                 | 끌어 만들기를 빼고 빈 자리 누르기만                                   |
| G6   | Phase 6 끝 | Gantt 시간축 열 — scale 다섯의 눈금 · 막대 · 요약 · 마일스톤 · 오늘 선의 Canvas rect = Chrome rect ±1 px · Table 테스트 (ADR-315 · 317) 전량 통과 · 시간축 열 없는 Table 무변경                                                                                                                                                                                                                                                                                                                                                                                     | 분기 · 년 scale 을 빼고 보고                                          |
| G7   | Phase 7 끝 | 의존선 (결정 6) · 어긋난 의존 표시 · 진행률 · 막대 끌기 · 확대가 정답표와 일치 · 날짜 칸 편집 = 막대 자리 · 막대 끌기의 부분 거절과 Escape 취소가 G5 와 같은 결과 · 속성 · 키 = breakdown §4                                                                                                                                                                                                                                                                                                                                                                        | 의존선을 직선으로 줄인다                                              |
| G8   | Phase 8 끝 | HC5 측정 · 번들 (결정 9) · 규칙 문서의 D1 목록 = 구현 · `/evaluate` 종결 live (이력 · 예약 · 공정 화면 하나씩) · VoiceOver 청취와 사용자 확인                                                                                                                                                                                                                                                                                                                                                                                                                       | 넘는 항목을 수리하거나 쓰기를 놓을 때 한 번으로                       |

집행: 각 Gate 의 테스트는 unit · browser project 에 두고 Phase 끝에 실행자가 `pnpm -F @composition/shared test` · `pnpm -F @composition/builder test` (browser 는 `test:parity`) 와 `pnpm codex:preflight` 로 돌려 결과를 breakdown §9 에 적는다. 번들은 `adr201-bundle-gate.mjs` 와 배포 workflow (`push: main`) 의 상한 단계가 막는다.

### Live Exercise

- 2026-11-29 G8. Chrome 과 WebKit 의 배포 Publish 에서 세 화면을 하나씩 확인했다 — Timeline 의 순서 목록과 날짜, 일정표의 11월 23일 키보드 선택과 그날의 일정 목록 · 일정 200건이 보이는 주 격자, Gantt 의 작업명 · 기간 · 진행률. 일정표 주 보기는 실제 키보드 · 마우스로 주 넘기기 (같은 열의 Button 재사용 · 돌아온 주의 일정 이름과 순서 일치), 일정에서 Enter → 제목 고침 → 저장 뒤 focus 가 같은 일정에, 끌어 한 시간 이동, 끌다 Escape 취소, 섞인 입력 여섯 (끄는 중 Enter · Enter 를 누른 채 끌고 마우스 먼저 놓기 · 휠 버튼 클릭 등) 을 확인했다. JavaScript 오류 0건. 일정표의 선택한 날짜 일정 목록과 Gantt 막대의 작업명 · 시작일 · 종료일 · 진행률의 VoiceOver 청취는 사용자가 「확인」 으로 답했다.
- 2026-11-29 G7. Chrome 과 WebKit 의 배포 화면에서 Gantt 의 키보드 작업 편집, 막대 이동 · 시작/끝 조절 · 진행률 조절, 끌다 Escape 취소, 메뉴와 Ctrl/Cmd + wheel 확대를 확인했다.
- 2026-11-29 G6. Chrome과 WebKit의 배포 Builder에서 Gantt를 추가하고 Publish에서 작업 막대와 마일스톤, 두 단의 날짜 눈금을 확인했다. JavaScript 오류는 두 브라우저 모두 0건이었다.
- 2026-11-29 G5. Chrome과 WebKit의 Publish에서 빈 시간 끌어 만들기, 일정 이동, 양 끝 길이 조절, Escape 취소를 확인했다.

- 2026-11-29 G4. Playwright로 배포 Builder의 새 프로젝트에서 EventCalendar를 추가하고 Publish의 빈 월·주·일에 키보드로 일정을 생성했다. 주·일에서 시간 필드로 일정을 한 시간 옮겼다. JavaScript 오류 0건. CPU 제한 미적용.

- **G3, 2026-11-29.** Chrome에서 팔레트로 빈 문서에 EventCalendar를 추가한 뒤 Preview에서 키보드로 날짜를 골라 그날의 일정을 열고 Escape로 닫았다. 640 × 480 달력의 Canvas와 Preview에서 11월 23~24일 일정 띠의 좌표 차이는 0.014 px 이내였다. 별도 배포 빌드에서 빈 Builder의 일정 모듈 요청 0건, 팔레트 추가 후 Publish의 11월 → 12월 이동과 JavaScript 오류 0건을 확인했다. [G3 검증 기록](../design/323-timeline-event-calendar-gantt-breakdown.md#phase-3-등록렌더링기간-조회-2026-11-29-g3-통과)

## Consequences

### Positive

- 이력 · 일정 · 공정을 날짜 축 위에 보여 주는 화면을 만든다 — 지금은 표와 차트뿐이다.
- 조작과 낭독이 RAC 부품이고, 포인터 끌기에만 있는 편집이 없다. 일정이 없는 기간에서도 키보드로 만든다.
- 창에 걸친 일정이 조회에서 빠지지 않고, 한 일정의 시작과 끝이 따로 저장되지 않는다.
- Canvas 와 Preview 가 같은 기하 계산을 읽어 일정과 막대의 자리가 같다.
- Gantt 가 Table 위에 서므로 정렬 · 필터 · 묶음 · 편집 · 가상 스크롤이 그대로 따라온다.

### Negative

- 사용자 컴포넌트의 D1 예외가 하나 더 는다 (장식 층 · 포인터 끌기 · 확대).
- 월 보기의 칸 안 일정은 직접 누를 수 없다 — 날짜를 고른 뒤 목록에서 연다.
- `suffix` 형식의 원격 데이터는 끝이 빈 일정 때문에 창 조건을 서버에 다 싣지 못한다 — 상한 (10,000 행) 안에서 전량을 불러오고, 넘으면 일정표가 알림과 함께 비어 있다.
- 자동 일정·critical path·작업 분할은 범위 밖이다. Gantt는 ReUI의 RRULE 부분집합과 단일 회차 변경, 계획 기간, 리소스 배정을 지원한다. Event Calendar의 반복 규칙은 별도 범위다.
- 범위가 넓다 — Phase 9 · 사용자 결정 9 건이고 contract 와 initial 번들이 오른다.
- Canvas 는 보기 전환과 끌기를 보여 주지 않는다.
