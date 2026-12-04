# ADR-334: Gantt 를 전용 type 으로 — 루트가 속성과 상태를 갖고 Context 로 부품을 잇는다 (ADR-323 결정 5 대체)

## Status

Implemented — 2026-12-05 (사용자 `/execute-adr 334` — Phase 0 ~ 5 · G0 ~ G5 통과, [Live Exercise](#live-exercise)). Accepted 2026-12-04 (사용자 `/execute-adr 334` · [리뷰](../reviews/334.md) Round 2 pending 0 · Round 1 HIGH 4 · MEDIUM 1 전부 fixed).

> **Phase 0 (G0 통과, 2026-12-04)** — HEAD `0a44e671d` 기준. P1: RAC `ButtonContext` slot 이 툴바 · 중첩 frame 안 ActionButton 에 닿고 옮김 · 삭제 뒤에도 동작, scale Select 는 자기 제어값 없이 context 가 값을 소유할 때 월 표시 · 선택 1 회 · Do 와 복원이 표시를 바꿈. P2: 리셋 상태에서 첫 확대가 열을 1 회 투영 (HC3 미달 — 비교 앞 값을 루트 시작값으로 두는 처리를 Phase 4 에). 번들: HEAD Builder 1,744,835 B (여유 165 B), 334 시제품 −384 B → 사용자 결정 5 「334 순증 ≤ 0 B」. 재대조로 전용 분기 30 파일 · 332 의 툴바 `fixedPart` 와 결정 4 의 겹침을 찾았다 (Phase 1 이 걷는다). [breakdown §11](../design/334-gantt-root-type-context-breakdown.md#11-기록)

> **Phase 1 · 2 (G1 · G2 통과, 미커밋 — 2026-12-04)** — worktree 에서 Gantt type (원본 하나 · 툴바 RAC slot · 루트 속성 · Column 축 속성 14 삭제 · 편집기 소유 = 루트 · 「일정 변경」 When = 루트 · contract 98). 통과: 타입 검사 · 새 실패 0 (HEAD 에서도 실패하는 10 건은 그대로 — 단 When 이동 뒤의 `capabilityLabelKeys` 등록표 개수 76 → 77 은 놓쳤다가 Phase 3 에서 고침) · Preview Gantt 42 (두 Gantt 쓰기 격리 · When 1 회 — 원복 RED 확인) · G3 패리티 29 · live 24 (팔레트 · 부품 · Design 패널 · 루트 → 축 · 버튼 삭제 · Compare Mode · Preview 조작 · 저장 · 다시 열기 · Code 보기 `<Gantt>` · Library page) · Round 1 h3 반례 해소 (Unlock 뒤 리소스 행 유지). 번들: Builder JS −412 B · Preview JS 0 · Preview CSS +45 B (`Gantt.css`). 구현 판단: Table 자리는 Gantt 의 Table 원본 instance. 커밋은 ADR-332 G5 ~ G7 (겹치는 9 파일) 뒤. [breakdown §11](../design/334-gantt-root-type-context-breakdown.md#11-기록)

> **Phase 3 (G3 통과, 미커밋 — 2026-12-04)** — 사용자 「다음 phase 진행해」. Gantt 루트가 RAC `ButtonContext` · `HeadingContext` · `SelectContext` 를 Table 밖 부품에 준다 (`runtime/ganttSlots.ts` — 첫 렌더부터 slot 이름 전부 · 값은 lazy controller) — 툴바 전용 DOM 분기와 부품 제어 (`controlPart` 의 slot 매핑) 를 지웠고 작업 추가는 332 의 DialogTrigger 제어 그대로. Canvas 투영 (`projectGanttNav`) · 증분 영역 · Canvas 다시 그림이 「Table 밖 Gantt 부품」 한 기준. 연결된 scale Select 는 자기 제어값을 내려놓고 (`catalogGanttScale`), 기간 머리는 `title` slot 글자. 「zoomControl」 숨김은 resolver 로 옮겨 Canvas 도 숨긴다 (전에는 DOM 만). 통과 (본문 G3 행 대조): 옛 id 실행 분기 0 (정적 검사 · RED) · §6.3 리소스 행 — 잠긴 원본과 Unlock 두 원본이 리소스 2 행 · 작업 키 · Ops 먼저 이동과 보기 복원까지 같고 일반 Table 은 3 행 (RED) · Properties slot 예측 · 툴바 밖으로 옮긴 버튼 · 버튼 삭제 · scale Select 선택 · 바깥 변경 · 복원 (단독 RED) · 가로 이동의 기간 머리 (단독 RED) · zoom 숨김 Canvas · Preview. 새 실패 0 · Preview Gantt 51 · G3 패리티 29 · live 24. ADR-332 가 `66d226b9d` 로 커밋됨 — 이식 대상 겹침 12 파일, contract 97 그대로 (이 ADR 98). 번들 (HEAD 대비): Builder JS −340 B · Preview JS −2 B · Preview CSS +45 B. [breakdown §11](../design/334-gantt-root-type-context-breakdown.md#phase-3-g3-통과-미커밋--2026-12-04)

> **rebase · 커밋 (2026-12-04)** — Phase 1 ~ 3 의 worktree 변경을 main `15e234456` (ADR-332 최종 · 후속 수리 `e4017324b` 포함) 위로 두 번 rebase (conflict 5 + 8). 332 가 들인 Gantt 원본 id 분기 4 를 slot · type 판정으로 바꿨고 (정적 검사가 문자열 id · `GANTT_CREATE_TEMPLATE` 도 잡게 넓힘 — RED), 저장된 Open 대화상자 결함 3 을 고쳤다 — 놓은 Gantt 의 작업 추가에 표본이 안 들어감 · 작업 추가만 다시 풀리면 trigger 를 못 찾음 · 표본 모듈 load 뒤 편집기만 다시 풀리면 Table 을 못 찾음 (잠긴 · Unlock 두 원본 · 옮긴 trigger, 각각 원복 RED). 새 실패 0 · G3 패리티 29 · live: 334 24/24 · 332 저장된 Open (334 구조로 고친 스크립트). 번들 `15e234456` 대비: Preview +43 B (JS −2 · CSS +45 — 결정 5 판단으로 수용) · Builder JS +76 B. 사용자 「커밋」 으로 Phase 1 ~ 3 과 rebase 를 한 커밋으로 main 에 넣었다 (contract 98). [breakdown §11](../design/334-gantt-root-type-context-breakdown.md#rebase--5bc4d97f3-위로-2026-12-04-미커밋)

> **Phase 4 (G4 통과 — 2026-12-05, `b553c9793`)** — 사용자 「phase 4 시작」. §6.2 는 (나) — 보기는 Table 상태에 두고 공개 주소만 Gantt 루트 (P2 에서 성능으로 갈리지 않고, (가) 는 읽는 곳 10 의 열쇠 이동뿐 사용자 차이 없음). Gantt 에 없던 척도 · 기간의 이름 붙인 상태 · When (「척도가 바뀔 때」 · 「기간이 바뀔 때」) · Do (「척도 바꾸기」 · 「날짜로 이동」 · 「오늘로 이동」) 를 EventCalendar 모양으로 더했고, 리셋 뒤 첫 확대의 열 투영을 0 회로. 5,000 행 세로 스크롤은 처음 Gantt ≈ 일반 Table × 2 (Phase 4 전과 같은 기존 차이) → 사용자 「Phase 4 에서 원인 찾아 줄이기」 · 「Phase 4 에서 진행」: 시간축이 행 창을 읽어 창 이동마다 Table record 가 바뀌었고, 창 이동이 Gantt 전체 (툴바) 를 다시 resolve 했다 — 축은 보이는 모든 행을 읽고 창 이동의 region 은 Table, scene 은 그리는 행 (100 행 블록) 과 의존선 상대만 배치한다 (모든 행을 배치하면 가로 이동이 나빠졌다). 통과: 주소 (단위 · live 패널 · Preview 실행) · 재투영 0 회 (100 회) · Lord Howe 왕복 (Canvas = Preview 2016 px, +72 h 4032, 원위치 2016) · 세로 스크롤 (dev 5,000 행 · 선행 작업 p95 1x Gantt 33.4 ~ 50.1 대 Table 33.4 · 4x 183.4 ~ 200 대 183.3, 전 66.6 · 383.3). 남은 차이: prod 1,000 행 4x 세로 스크롤 Gantt 100 대 Table 66.7 (전 200 — 막대 칸의 새 행 style 계산) · 막대 끌기 놓을 때 long task +8 ~ 11 % (축 source 를 모든 행으로 다시 만듦, p95 같음). 가로 이동은 기준선과 같다. 원복 RED 9 · G3 Gantt · Timeline 29 · live 회귀 4 스크립트 통과 · 번들 Builder gzip +0 · Preview 0. [breakdown §11](../design/334-gantt-root-type-context-breakdown.md#phase-4-g4-통과-미커밋--2026-12-05)

> **Phase 5 (G5 통과 — 2026-12-05)** — 사용자 `/execute-adr 334`. 동작 변경 0 (테스트 · live 스크립트 · 문서). Code 보기: 팔레트 Gantt 의 페이지 코드가 `import {Gantt} from '@composition/components/Gantt'` 와 `<Gantt defaultScale="month" showWeekends={false} onScaleChange={…}><Toolbar>…</Toolbar><Table>…</Table>…</Gantt>` 이고 (`<Group>` 0, 시간축 `Column` 은 `columnKind` 뿐), 전체 붙여넣기 왕복이 거절 0 · 명령 0 · strict 같은 코드, 코드에서 When 을 바꾸면 규칙 trigger 한 step · Undo, Gantt 가 받지 않는 When 은 거절 (`adr334GanttCodeView` 3, 원복 RED — 생성 파일 표에 `Gantt: "Table"`). live: Builder · Preview 24/24 (HEAD) · Publish 8/8 (새 `adr334-gantt-publish-live.mjs` — 놓기 · Gantt 의 Property 패널 연결 (「Data source」 와 일정 역할 다섯을 패널에서 고름, 저장은 안쪽 Table) · 척도 Select · 막대 끌기 · 행 끌기 · 작업 추가). 번들: Phase 5 는 소스 변경 0 이라 334 누적은 기록 그대로 — `15e234456` 대비 Preview +43 B (사용자 「넘어가」 로 수용) · Builder JS gzip +76 B · Phase 4 +0. Builder +76 B 는 사용자 결정 5 「순증 ≤ 0 B」 를 넘어 사용자 답 2026-12-05 「수용하고 종결」 로 받아들였다. `pnpm codex:preflight` · `docs:stale-symbols` 통과. 남긴 것 (LOW deferred) 이던 Code 보기의 편집기 `<Modal>` (버튼 slot 만) · 작업 추가 Form · 「Parent task」 표본은 같은 날 사용자 보고로 고쳤다 — 소유 노드 경로가 고정 부품을 거르지 않던 결함 (CHANGELOG 「Code 보기 — 고정 부품」). [breakdown §11](../design/334-gantt-root-type-context-breakdown.md#phase-5-g5-통과--2026-12-05)

- 사용자 요청: `/create-adr` (2026-12-04). 방향을 정한 원문:
  - 2026-12-03 「gantt chart 컴퍼넌트도 RAC 컴퍼넌트 처럼 구조화(패키지) 가능한가? 예를 들어 tags컴퍼넌트 는 `<TagGroup label="tag group"><Slot name="Tags"><Tag/>...</Slot></TagGroup>` 으로 tag가되어있다. gantt 는 `<Group>`로 단순 컴퍼넌트 조합으로 되어있다」
  - 2026-12-04 「이전에 말한 gantt chart - RAC 컴퍼넌트구조로 만드는것 체크해」 → 실측 보고 뒤 「Gantt 루트에 속성은 모두 , /create-adr Gantt type + Context」
- 사용자가 이미 답한 것 (2026-12-04):
  1. **구조 = 전용 type `Gantt` + Context.** [ADR-323](323-timeline-event-calendar-gantt.md) 결정 5 (「Gantt 그룹 안에 GanttNav 와 Table 기반 GanttView 를 형제로 둔다 — 새 type 은 같은 기구를 두 번 등록하게 한다」, 사용자 확정 2026-11-28 · 개정 2026-12-02) 를 바꾼다. 결정 지점 4 (승인한 scope 의 변경) 의 확정이다 — 보고에서 「결정 5 를 바꿔 RAC 방식으로 갈지, 결정 5 는 두고 루트에 속성만 더할지」 를 물었고 위 답이 왔다.
  2. **속성 = Gantt 루트에 모두.** Gantt 단위 속성은 전부 루트가 갖는다.
- 분리 점검 (4 질문 — 이 ADR 은 323 을 나누지 않고 결정 하나를 대체한다. 점검은 그대로 적는다):
  1. base / 응용: [ADR-315](315-table-data-grid-state-model.md) (Table) 가 base, Gantt 가 응용이다. 방향은 그대로다 — Gantt 루트는 Table 을 감싸고 Table 의 기구를 다시 만들지 않는다.
  2. schema: 이 ADR 의 `Gantt` type 은 323 의 Gantt 그룹 원본을 대체한다 (같은 것의 다른 모양 — 직교 아님). contract +1.
  3. 선행 전제 확인: 결정 5 의 근거 「새 type 은 같은 기구를 두 번 등록하게 한다」 를 코드로 다시 봤다. 새 type 이 등록하는 것은 루트 (속성 · 상태 주소 · Context) 뿐이고 정렬 · 필터 · 묶음 · 편집 · 가상 스크롤은 안쪽 Table 이 그대로 한다 (Context F4 · HC2). 같은 ADR 의 EventCalendar 가 이미 이 방식이다 (F6).
  4. 전제 확인은 판독 전에 마쳤다 (위 1 ~ 3).
- 대체 표시: ADR-323 본문의 결정 5 에는 이 ADR 이 Implemented 될 때 「Superseded by ADR-334」 을 넣는다. 323 의 나머지 결정은 유효하다.
- 사용자 답 (2026-12-04, 작성 보고 직후 — 아래 「사용자 결정」 1 ~ 4):
  1. 결정 1 = 권고 그대로 — 「데이터연결은 권고 대로 gantt프러퍼티패널에서」. Gantt 의 Property 패널에 연결 칸이 있고 저장은 안쪽 Table 이다.
  2. 결정 2 = 권고 그대로 — 「권고대로 안에서만」. 시간축 열은 Gantt 안에서만 동작한다.
  3. 결정 3 = **ADR-332 가 먼저** — 「332을 이미 착수중이다」. 권고 (이 ADR 의 구조 Phase 먼저) 는 쓰지 않는다. 이 ADR 은 332 의 Gantt 부분이 닫힌 뒤에 착수하고, 그때의 코드를 Phase 0 에서 다시 대조한다.
  4. 결정 4 = 권고 그대로 — 「권고대로」. 시작값은 `default*`, 기능 스위치는 묶음 칸 하나.
  - 결정 5 = **「334 순증 ≤ 0 B」** (사용자 답 2026-12-04, Phase 0 끝 — 권고 그대로).
    - 판단 (사용자 답 2026-12-04 「넘어가」): Phase 3 · rebase 뒤 Preview +43 B (JS −2 · 새 type 생성 시트 `Gantt.css` CSS +45) 를 받아들이고 넘어간다.
    - 판단 (사용자 답 2026-12-05 「수용하고 종결」): 334 누적 Builder JS gzip +76 B (`15e234456` 대비 기록값) 를 받아들이고 Implemented 로 닫는다.
- 착수 (2026-12-04, `/execute-adr 334`): 착수 시점을 물었고 사용자 답은 「332 커밋 뒤 착수」 → 같은 날 「커밋되었다」 (ADR-332 의 Gantt 부분 G1 ~ G3 이 `0a44e671d` · contract 97 로 들어감 — 332 전체는 In Progress). 사용자 결정 3 의 선행 조건이 채워져 Phase 0 을 시작했다. 재대조 기록은 [breakdown §11](../design/334-gantt-root-type-context-breakdown.md#11-기록).

> [설계 리뷰 Round 2](../reviews/334.md) (2026-12-04, Codex) — Round 1의 HIGH 4건·MEDIUM 1건을 설계와 게이트에 반영했다. 미해결 0건. 구현은 ADR-332의 Gantt 부분 종결 뒤 사용자 `/execute-adr 334`로 착수한다.

## Context

### 도메인

- **D2 (Props/API) — 주 영역.** `Gantt` 는 RAC · S2 · design-data · v3 에 없다 (ADR-323 Phase 0 확인). 정본 순서 4번 (composition 확장) 이고 `d2Provenance.ts` 에 등록한다. 지금도 Gantt 속성 14 개는 `Column` 의 composition 확장으로 등록돼 있다 (F2) — 등록 자리가 `Gantt` 로 옮겨진다.
- **D1 (DOM/접근성) — 변경 없음.** 부품 연결은 RAC 의 Context · `slot` 계약을 그대로 쓴다 (Calendar 가 `ButtonContext` 의 `previous` · `next` 를 주는 것과 같다). 새 ARIA 0, D1 예외 목록 ([ssot-d1-exceptions.md](../../../.claude/rules/ssot-d1-exceptions.md) 의 일정 · 공정 끌기) 무변경.
- **D3 (시각) — 배치만.** 지금 Gantt 그룹 원본 template 의 `layout` (세로 flex) 이 `Gantt` type 의 rule 로 간다. 색 · 크기 값은 바뀌지 않는다. Canvas 와 Preview 가 같은 결과를 내는지는 기존 parity 하니스로 본다.

### 문제

팔레트의 「Gantt」 를 놓으면 사용자는 Gantt 하나를 놓았다고 생각하지만, 문서와 코드에는 Gantt 가 없다.

- Code 보기의 페이지 코드는 `<Group><Toolbar>…</Toolbar><Table>…</Table></Group>` 이다. `Gantt` 라는 이름은 Library 원본 파일에만 있다 (2026-12-04 live — localhost:5173, 새 프로젝트에 팔레트 Gantt).
- Gantt 를 선택해도 Design 패널에 Gantt 속성이 없다. 보기 단위 · 시작 날짜 · 주말 음영 · 읽기 전용 같은 값은 표 안의 시간축 열을 찾아 들어가야 고친다.
- 막대 글자 위치 · 격자선 · 기능 켜고 끄기 · 목록 폭은 실행 상태에만 있고 작성 시작값이 없다. 작성자가 정할 수 없다.
- 툴바와 표는 Context 가 아니라 Gantt 전용 분기로 이어져 있다. 툴바를 Gantt 안의 다른 자리로 옮기면 끊긴다.

### 코드 사실 (2026-12-04 실측, HEAD `f796b932a`. 경로는 `packages/shared/src/catalog/` 기준)

- **F1 루트에 속성이 없다.** Gantt 원본은 `GANTT_GROUP_ID` 정의이고 `accepts: {}` 다 (`document/ganttOrigins.ts:24-48`). template 루트는 범용 `type-Group` 이고 자식은 GanttNav instance · GanttView instance 다 (`ganttOrigins.ts:216-227`). 원본 정의가 셋이다 (Gantt · GanttNav · GanttView).
- **F2 속성 14 개가 시간축 열에 있다.** `timeZone` · `showWeekends` · `showToday` · `isReadOnly` · `axisZoom` · `scheduleMode` · `overlapPolicy` · `workingDayMoves` · `nonWorkingDays` · `holidays` · `snapUnits` · `axisScale` · `axisStart` · `axisEnd` (`bindings/Column.binding.ts:48-160`, 모두 `visibleWhen: columnKind = timeline`). 출처 등록은 `document/d2Provenance.ts:118-133` (`Column` 의 `composition`), 열 투영 목록은 `resolution/tableColumns.ts:89-104`.
- **F3 보기 상태는 Table 의 상태 조각이다.** `CatalogTableState.timeline` (`runtime/tableState.ts:65-78` · `:119`) — scale · anchor · start · end · offset · zoom 과 `hidden` (기능 16 — `tableState.ts:38-55`) · `barLabel` · `timelineLines` · `treeWidth` · `moves`. 뒤 다섯은 작성 값이 없고 상태만 읽는다 (`resolution/tableTimelineSource.ts:239-243`).
- **F4 Table 의 기구는 그대로 쓰인다.** 계층 · 펼침 · 가상 스크롤 · 열 고정 · 정렬 · 칸 편집은 Table 의 것이다 (ADR-323 F4). 시간축은 Table 의 열 하나 (`columnKind: timeline`) 이고 resolver 가 Table record 의 props 에 축 값을 싣는다 (`tableColumns.ts:1027` `catalogTimelineSource`).
- **F5 툴바와 표의 연결은 전용 분기다.**
  - 툴바 부품의 구분은 template id 접미사다 (`document/ganttIdentity.ts:7-12` `ganttNavPart`) — `slot` 이 아니다.
  - resolver 는 툴바의 형제에서 축 값을 찾아 기간 글자 · scale 값을 넣는다 (`resolution/ganttGroup.ts:48` `projectGanttNav`, `tableTimelineSource.ts:280-292` `timelineOwner`).
  - DOM 은 같은 owner 의 표 상태를 고친다 (`runtime/ganttNavigation.components.tsx:41-63`).
  - definition id 분기: `runtime/dataBinding.ts:151` (Gantt 에 연결하면 대상을 GanttView 로) · `resolution/positions.ts:154` · `:535` · `resolution/resolver.ts:3310-3321` · `:3970` · `:4731-4733` · `:4983` · `:5568` · `document/sizePropagation.ts:194`, builder 쪽 `paletteInsert.ts:79` · `frameName.ts:65-67` · `RowDisplayChoice.tsx:85`.
  - 리소스별 작업 묶기와 저장된 행 순서는 `resolver.ts`의 `boundTableRows`에서 `rootId === "lib:template:component-gantt"`인 경우에만 가상 창을 자르기 전에 적용한다. 원본 Unlock 후에는 같은 Table의 template 주소가 프로젝트 노드로 바뀐다.
  - 그중 `resolver.ts:3310-3321` · `positions.ts:154` · `:535` · `ganttGroup.ts:114` (`legacyGanttGroup`) 은 그룹이 없는 옛 모양을 지금 모양으로 투영하는 코드다.
- **F6 같은 ADR 의 EventCalendar 는 이미 「type + Context」 다.**
  - type `EventCalendar` 가 속성을 갖는다 (`bindings/EventCalendar.binding.ts`).
  - DOM 루트가 `ButtonContext` 의 slot `previous` · `next` · `today` · `create` 와 `HeadingContext` 의 slot `title` 을 준다 (`runtime/eventCalendar.components.tsx:350-380`).
  - 원본의 머리줄 버튼은 `slot` prop 으로 이어진다 (`document/eventCalendarOrigins.ts:76-110`).
  - slot 표는 손으로 적는 `S2_SLOT_PROVIDERS` 에 있다 (`runtime/racSlot.ts:119-136` — RAC 에서 자동 생성되는 `generated/racSlotProviders.ts` 밖). Properties 의 slot 예측과 Preview 가 같은 표를 읽는다.
  - 출처 등록 `d2Provenance.ts:63-65`, Code 보기 파일 묶음 `codeView/generated/componentFiles.ts:54-55`.
- **F7 RAC 복합 컴포넌트의 방식.** 루트가 상태를 만들고 Provider 로 자식 부품에 내려준다. Calendar 는 Button 을 따로 만들지 않고 `ButtonContext` 의 `previous` · `next` 와 `HeadingContext` 를 준다 (`generated/racSlotProviders.ts:90-103` — 설치본 실행에서 생성).
- **F8 Code 보기의 import.** 컴포넌트는 파일마다 `@composition/components/<파일>` 에서 가져온다 (`codeView/generate.ts:225-229`, 사용자 결정 2026-12-04). type 이 생기면 `import {Gantt} from '@composition/components/Gantt'` 가 같은 규칙으로 나온다.
- **F9 contract.** `LIBRARY_CONTRACT_VERSION = 96` (`document/types.ts:247`). 앞 판 문서는 변환 없이 거절한다 (`types.ts:245`).
- **F10 번들.** Builder 절대 상한 1,745,000 B · Preview 327,000 B · 만료 2026-12-25 (`apps/builder/scripts/adr201-bundle-gate.mjs:28-30`). ADR-332 가 적은 Builder 기준선은 1,743,552 B 다 — 여유가 약 1.4 KB 다.
- **F11 [ADR-332](332-runtime-dialogs-as-origin-nodes.md) (Proposed) 가 같은 영역을 고친다.** 툴바 부품 제어 `ganttControl` 을 일반화하고 (`runtime/ganttNavigation.components.tsx` · `domBinding.components.tsx` · `domBinding.runtime.ts`), 작업 편집 대화상자의 소유자를 「시간축 열을 가진 일반 Table 과 독립 원본 GanttView」 둘로 적었다 (332 Decision 2).

### 레퍼런스

- **RAC (설치본 1.22.1)** — 복합 컴포넌트는 루트의 상태 + Context Provider 다 (F7). slot 은 같은 Context 의 값을 이름으로 나눈 것이다.
- **S2 1.8.2** — RAC 원형을 감싸 S2 prop 을 얹고 자식에게 Context 를 준다 (`ActionButton.tsx:23` `Button as RACButton`). 자식을 미리 채우지 않는다.
- **ReUI Gantt** (ADR-323 의 기능 기준, `runtime/reui/ganttTypes.ts`) — `<Gantt>` 루트 하나가 보기 · 기능 스위치 · 일정을 prop 으로 받는다. 속성이 루트에 있다는 점은 같고, 안을 열어 고칠 수 없다는 점이 다르다.
- **저장소 선례** — EventCalendar (F6), Card · ActionBar 의 slot (`racSlot.ts:125-126`).

### Hard constraints

- **HC1** 새 ARIA 0. D1 예외 목록 무변경 — 대조 게이트 그대로 통과.
- **HC2** Table 의 기구를 다시 만들지 않는다. Gantt 안의 Table 에서 정렬 · 필터 · 묶음 · 칸 편집 · 가상 스크롤 · 열 고정 · 필터 바 (ADR-320) 가 일반 Table 과 같이 동작한다 (323 결정 5 가 지키려던 것).
- **HC3** 보기 상태 초기화 뒤 **열 최소 폭을 유지하는 가로 이동·확대는 열 재투영 0회**다. 일 보기에서 30분 시계 변경일을 통과해 최소 폭이 달라지면 열 너비를 갱신한다 (`catalogTableController.ts`의 `timelineViewOnly`, `tableTimelineDates.ts`의 `ganttTimelineTrackShifts`). 5,000 행 세로 스크롤 p95 는 일반 Table 과 같은 범위다 (323 P3 · G8).
- **HC4** Canvas 와 Preview 의 그림이 같다 — `apps/builder/tests/adr248-g3/adr323GanttParity.browser.test.ts` 통과.
- **HC5** 마이그레이션 코드 0. ADR-332 종결판에서 contract를 한 번 올린다. 새 Gantt 원본·팔레트·루트 속성과 Column 속성 삭제를 같은 배포에 담는다. G1은 로컬 구조 검증이고 G1·G2가 모두 통과한 버전부터 새 문서를 저장한다. 앞 판 문서는 버전 검사에서 거절한다 (F9).
- **HC6** 번들 — Builder · Preview 절대 상한 안 (F10).
- **HC7** 새 속성은 `d2S2Alignment.static.test.ts` 를 통과한다 (`d2Provenance.ts` 등록).

### Soft constraints

- ADR-332 가 같은 파일을 고치고 이미 착수됐다 (F11 · 사용자 결정 3). 이 ADR 은 그 뒤에 시작한다.
- Gantt 는 최근 30일 fix 가 많았던 영역이다 (gantt 3 · adr-323 5). 회귀 테스트가 붙어 있고 그 테스트가 이번 변경의 안전망이다.

## Alternatives Considered

### 대안 A: 전용 type `Gantt` + Context (RAC 복합 방식 — EventCalendar 선례)

- 설명: `Gantt` type 의 원본 하나. template 은 `Gantt > Toolbar + Table` 이다. 루트가 속성과 실행 상태의 주소를 갖고, DOM 루트가 Provider 로 툴바 부품 (RAC `ButtonContext` · `HeadingContext` · `SelectContext` 의 slot) 과 시간축 열 (Gantt Context) 에 값을 준다. Canvas 는 같은 루트 값을 resolver 가 부품에 투영한다. Table 은 RAC Table 그대로다.
- 근거: RAC 의 복합 방식 (F7) 이고 저장소에 같은 가족의 구현이 있다 (F6).
- 위험: 기술(M) / 성능(M) / 유지보수(L) / 마이그레이션(M)
  - 기술 M — Canvas 에는 React Context 가 없어 투영과 Context 두 길이 같은 값을 내야 한다.
  - 성능 M — 상태 주소가 옮겨질 때 HC3 의 경로를 유지해야 한다.
  - 마이그레이션 M — contract +1, 열의 속성 14 개가 없어진다.

### 대안 B: 그룹 원본을 두고 원본의 `accepts` 로 속성만 루트에

- 설명: type 은 `Group` 그대로. Gantt 원본 정의에 `accepts` 를 열고 template 의 `{key}` 묶기 (S2 체크리스트 §9.3, contract 77) 로 GanttNav · GanttView 의 값에 잇는다.
- 근거: TagGroup 의 `{label}` 과 같은 기존 장치다. 새 type 이 없다.
- 위험: 기술(L) / 성능(L) / 유지보수(H) / 마이그레이션(L)
  - 유지보수 H — F5 의 전용 분기가 그대로 남고 (`dataBinding.ts:151` · `positions.ts:154` · `resolver.ts:5568`) 그 위에 묶기가 더해진다. 툴바는 여전히 id 접미사로 이어진다. Code 보기는 `<Group>` 그대로이고 실행 상태의 주소는 Table 이다 — 사용자가 다루는 단위와 코드의 단위가 계속 다르다.

### 대안 C: 닫힌 `Gantt` — Toolbar · Table 을 안에 숨긴 한 덩어리 (ReUI 방식)

- 설명: `Gantt` type 이 노드 하나이고 툴바와 표는 그 안의 그림이다. 열 · 행 · 버튼은 노드가 아니다.
- 근거: ReUI · 대부분의 Gantt 라이브러리가 이 모양이다. 속성이 루트에 모이는 것은 A 와 같다.
- 위험: 기술(H) / 성능(M) / 유지보수(H) / 마이그레이션(H)
  - 기술 · 유지보수 H — Table 이 노드로 주던 것 (열 추가 · 칸 편집 · 필터 바 · Layers 편집 · 행 template) 을 Gantt 가 속성으로 다시 드러내야 한다 (`runtime/catalogTableController.ts` · `resolution/tableColumns.ts` · `runtime/dataBinding.ts` 의 길을 두 벌). HC2 위반이고 323 결정 5 가 막으려던 바로 그것이다.
  - 마이그레이션 H — 작성자가 고친 열 · 툴바 버튼이 들어갈 자리가 없다.

### 대안 D: 지금 구조 유지 (결정 5 그대로) + 분기 정리

- 설명: 구조는 두고 옛 모양 투영 (F5 의 마지막 줄) 만 지운다.
- 위험: 기술(L) / 성능(L) / 유지보수(H) / 마이그레이션(L)
  - 유지보수 H — 문제 넷이 그대로다. 속성 14 개가 열에 (`Column.binding.ts:48-160`), 작성 시작값 없는 보기 값 (`tableTimelineSource.ts:239-243`), id 접미사 연결 (`ganttIdentity.ts:7-12`).

### Risk Threshold Check

| 대안 | 기술 | 성능 | 유지보수 | 마이그레이션 | HIGH+ |
| ---- | :--: | :--: | :------: | :----------: | :---: |
| A    |  M   |  M   |    L     |      M       |   0   |
| B    |  L   |  L   |    H     |      L       |   1   |
| C    |  H   |  M   |    H     |      H       |   3   |
| D    |  L   |  L   |    H     |      L       |   1   |

대안 A 에 HIGH 가 없다. 루프를 더 돌리지 않는다. 대안 A 를 다른 ADR 로 나눌 수 있는지 물었고 나누지 않는다 — 속성 이동 · Context 연결 · 상태 주소는 같은 루트 type 하나에서 나오고, 하나만 하면 값의 자리가 두 곳이 된다.

## Decision

**대안 A 를 채택한다.**

1. **구조** — `Gantt` (type) 가 루트이고 그 안에 RAC `Toolbar` 와 RAC `Table` 이 있다. 원본은 `Gantt` 하나다. GanttNav · GanttView 원본 정의는 없어지고 그 부품은 Gantt 원본의 template 자리가 된다. 시간축은 Table 의 열 하나다 — 표 엔진은 그대로다 (HC2). Gantt가 소유한 Table을 인스턴스 구조로 판정해 리소스 묶기와 저장된 행 순서를 가상 창 분할 전에 적용한다. 원본을 Unlock한 뒤에도 같은 작업 저장 키와 순서를 사용한다 (breakdown §6.3).
2. **속성은 모두 루트** (사용자 답 2) — Gantt 단위 속성 전부를 `Gantt` 가 갖는다.
   - 지금 시간축 열에 있는 14 개 (F2).
   - 실행 상태에만 있던 보기 값의 시작값: 막대 글자 위치 · 격자선 · 기능 켜고 끄기 · 목록 폭 (F3).
   - size · density — 루트의 값이 툴바와 표로 내려간다.
   - 데이터 연결 칸 (사용자 결정 1).
   - 시간축 열에는 「이 열이 시간축」 이라는 표시 (`columnKind`) 만 남는다.
   - 출처는 composition 확장이다 (`d2Provenance.ts` 의 `Gantt`). 이름은 사용자 결정 4.
3. **상태** — scale · 기준 날짜 · 확대 · 보이는 위치 같은 실행 상태의 주소는 Gantt 노드다. 이름 붙인 상태 · When / Do · 저장된 보기가 Gantt 를 가리킨다. 문서에는 시작값만 저장한다 (323 결정 8 그대로). 폭이 일정한 이동·확대는 기존 보기 전용 구독을 사용하고, 폭이 변하는 이동은 Table의 열 너비 갱신을 거친다 (HC3).
4. **연결은 Context 와 slot** — Gantt 의 DOM 루트가 Provider 다.
   - 툴바 부품: RAC `ButtonContext` 의 slot (오늘 · 이전 · 다음 · 축소 · 확대 · 작업 추가), `HeadingContext` 의 slot (기간 글자), `SelectContext` 의 slot (보기 단위).
   - 연결된 `Select[slot="scale"]`의 `value`와 보기 변경은 Gantt가 소유한다. 사용자가 선택하거나 Do·저장 보기 복원으로 단위를 바꾸면 Select 표시와 시간축이 같은 값을 읽는다.
   - 시간축 열과 막대는 Context에서 Gantt 루트의 상태·이벤트 주소와 안쪽 Table의 행·데이터 주소를 받는다. 작업 권한, 저장 키, scene과 행 쓰기는 Table에서 해석한다. 대화상자에서 일정 변경에 성공하면 Gantt 루트에 해당 When을 한 번 발행한다.
   - 부품은 template id 접미사가 아니라 `slot` prop 으로 이어진다. 툴바를 Gantt 안의 다른 자리로 옮기거나 버튼을 지워도 나머지가 동작한다.
   - slot 표는 EventCalendar 가 있는 손 작성 표에 `Gantt` 를 더한다. Properties 의 예측과 Preview 가 같은 표를 읽는다.
   - Canvas 에는 Context 가 없다. resolver 가 같은 루트 값을 부품에 투영하고 (기간 글자 · 보기 단위 값), 그 투영과 DOM 의 Context 가 같은 함수에서 값을 읽는다.
5. **팔레트** — 「Gantt」 는 `Gantt` type 의 원본을 놓는다. Table 의 생성 변형 (`schedulePreset: "gantt"`) 은 없어진다.
6. **Code 보기** — `import {Gantt} from '@composition/components/Gantt'` 와 `<Gantt …><Toolbar>…</Toolbar><Table>…</Table></Gantt>` 가 나온다. 코드를 고쳐 문서에 되돌리는 길도 같은 모양을 읽는다.
7. **지우는 것** — definition id 분기 (F5), 옛 모양 투영 (`legacyGanttGroup` 과 그 호출 자리), `Column` 의 Gantt 속성 14 개와 그 출처 등록. 마이그레이션 코드는 두지 않는다 (HC5). 소스 파일을 지우는 일은 그때 따로 승인받는다.
8. **선행 ADR 과의 관계**
   - ADR-323 결정 5 를 대체한다. 표 엔진 재사용 (323 Decision 5 본문) · 범위 (6) · 쓰기 (7) · 조회 (8) · D1 예외 (9) 는 그대로다.
   - ADR-332 — 작업 추가 · 작업 편집 대화상자의 소유자는 Gantt 루트 하나가 된다 (332 는 Table 과 GanttView 둘에 연결한다고 적었다). **332 가 먼저다** (사용자 결정 3 — 332 는 이미 착수됐다). 이 ADR 은 332 가 만든 구조 (일반화된 부품 제어 · template 의 대화상자 부품) 위에서 시작하고, Phase 1이 대화상자 부품을 Gantt 원본으로 옮긴다. 열기와 이벤트는 Gantt 루트가, 선택한 작업의 조회·쓰기는 안쪽 Table이 담당한다. 332 가 「시간축 열을 가진 일반 Table」 에 둔 연결 자리는 사용자 결정 2 에 따라 없어진다.

**위험 수용 근거** — 남는 위험 둘 (Canvas 투영과 Context 의 일치 · 상태 주소 이동 중 성능 경로) 은 기존 하니스 (parity 9 · controller 테스트 · 5,000 행 측정) 가 이미 값을 갖고 있어 Phase 마다 대조할 수 있다. 같은 방식의 EventCalendar 가 같은 runtime 위에서 돌고 있다.

**기각 사유**

- **B**: 사용자가 다루는 단위 (Gantt) 와 문서 · 코드의 단위 (Group + Toolbar + Table) 가 계속 다르다. 전용 분기가 남고 그 위에 묶기 장치가 더해진다 (유지보수 HIGH). 사용자 답 1 이 이 대안을 택하지 않았다.
- **C**: Table 의 기구를 Gantt 가 다시 드러내야 한다 — HC2 위반이고 HIGH 가 셋이다.
- **D**: 문제 넷을 그대로 둔다.

> 구현 상세: [334-gantt-root-type-context-breakdown.md](../design/334-gantt-root-type-context-breakdown.md)

### 사용자 결정 (5건 — 모두 확정 2026-12-04)

1. **데이터 연결의 저장 자리** (Phase 2) — **확정 (사용자 답 2026-12-04 「데이터연결은 권고 대로 gantt프러퍼티패널에서」): 권고 그대로.** 권고: Design 패널에서는 Gantt 의 칸으로 보이고 저장은 안쪽 Table 에 한다. RAC 가 `items` 를 `TableBody` 에 두는 것과 같고, Table 의 정렬 · 필터 · 쪽 나누기가 자기 노드의 연결을 읽는 길 (`runtime/dataBinding.ts` · `catalogTableController.ts`) 을 건드리지 않는다. 대안: Gantt 노드에 저장하고 Table 이 조상의 연결을 읽는다 — 「모두 루트」 에 글자 그대로 맞지만 Table 의 읽는 길 전부가 바뀐다.
2. **시간축 열을 Gantt 밖의 Table 에 둘 수 있는지** (Phase 2) — **확정 (사용자 답 2026-12-04 「권고대로 안에서만」): Gantt 안에서만.** 권고: Gantt 안에서만. 속성이 루트로 가면 Gantt 밖의 시간축 열은 읽을 값이 없다. 밖에 있는 열은 글자 열로 그리고 Properties 에 「연결되지 않음」 으로 알린다 (slot 이 맞지 않을 때와 같은 표시). 대안: 열에도 속성을 남겨 Gantt 가 없을 때 쓴다 — 값의 자리가 두 곳이 된다.
3. **ADR-332 와의 순서** (착수 전) — **확정 (사용자 답 2026-12-04 「332을 이미 착수중이다」): 대안 — 332 를 먼저 끝낸다. 권고였던 「이 ADR 의 구조 Phase 먼저」 는 쓰지 않는다.** 권고: 이 ADR 의 구조 Phase (1 ~ 3) 를 먼저, 332 의 Gantt 대화상자 Phase 를 그 뒤에. 대화상자의 소유자가 하나로 줄고 332 가 일반화하는 부품 제어가 slot 연결 위에 놓인다. 대안: 332 를 먼저 끝내고 이 ADR 이 대화상자 부품을 Gantt 루트로 옮긴다.
4. **속성의 이름과 모양** (Phase 2) — **확정 (사용자 답 2026-12-04 「권고대로」): 권고 그대로.** 권고: 시작값은 RAC 규칙의 `default*` (`defaultScale` · `defaultDate` · `defaultZoom` — EventCalendar 의 `defaultDate` 와 같다), 나머지는 지금 이름 그대로. 기능 켜고 끄기 16 개는 스위치를 하나씩 두지 않고 묶음 칸 하나로 둔다. 전체 표는 breakdown §4.
5. **번들 몫** (Phase 0 끝) — **확정 (사용자 답 2026-12-04): 334 순증 ≤ 0 B.** 착수 직전 HEAD 대비 Builder · Preview initial 을 늘리지 않는다. 절대 상한 1,745,000 B 는 그대로. 근거 (breakdown §11): HEAD `0a44e671d` Builder 1,744,835 B (여유 165 B), 334 시제품 −384 B, ADR-332 G5 미커밋 작업 +407 B 가 같은 여유를 쓴다. 상한 만료 (2026-12-25) 연장은 이 결정에 들지 않는다.

## Risks

| ID  | 위험                                                                                                                                                                                                                                                                                              | 심각도 | 대응                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | ------------------------------------------------------------------------------------------------------------------------ |
| R1  | Canvas 의 투영과 DOM 의 Context 가 다른 값을 낸다 — 기간 글자 · 보기 단위 값이 Canvas 와 Preview 에서 갈린다 (`resolution/ganttGroup.ts:48` `projectGanttNav` · `resolution/resolver.ts:5568` · `runtime/ganttNavigation.components.tsx:41-63` · builder `canvasBinding.ts:3287-3296`)            |  HIGH  | 두 길이 같은 함수에서 값을 읽는다. parity 하니스에 툴바 글자 대조를 넣는다 (G1 · G3)                                     |
| R2  | 상태 주소를 옮기다 가로 이동 · 확대가 열을 다시 투영한다 — 2026-12-03 에 없앤 비용이 돌아온다 (`runtime/tableState.ts:101` `catalogTimelineViewOnly` · `runtime/catalogTableController.ts:181` `subscribeTimelineView` · `runtime/useGanttScene.ts:31-41` · `resolution/tableColumns.ts:545-590`) |  HIGH  | Phase 0 시제품에서 열 투영 횟수를 센다. 기존 controller 테스트와 5,000 행 측정을 Phase 4 의 통과 조건으로 둔다 (G0 · G4) |
| R3  | Table 이 Gantt 루트의 값을 읽게 되면서 루트 속성 변경이 표에 닿지 않는다 — 지금은 열 prop 변경이 표를 다시 그리는 목록에 있다 (`resolution/tableColumns.ts:89-104` · `runtime/compositionRoot.ts` `touchesTableRows`)                                                                             |  MED   | 루트 속성 하나씩 Canvas · Preview 반영을 본다 (G2)                                                                       |
| R4  | ADR-332 가 먼저 끝난다 (사용자 결정 3) — 이 문서의 실측 (HEAD `f796b932a`) 과 착수 때의 코드가 다르다. 332 가 고치는 자리: `runtime/ganttNavigation.components.tsx` · `ganttAddTask.components.tsx` · `domBinding.components.tsx` · `document/ganttOrigins.ts`, contract · 번들 여유              |  MED   | Phase 0 이 332 종결 뒤의 코드로 §2 · §7 · §10 을 다시 대조한다 (G0). 번들 기준선도 그때 다시 잰다                        |
| R5  | 같은 버전으로 저장한 시간축 열이 속성 삭제 후 재열기에서 거절된다                                                                                                                                                                                                                                 |  HIGH  | HC5의 단일 배포 경계를 적용하고 이전 버전 거절·새 버전 저장/재열기를 G2에서 검증한다                                     |
| R6  | 번들 상한 초과 — 여유 약 1.4 KB                                                                                                                                                                                                                                                                   |  MED   | Phase 0 실측 뒤 사용자 결정 5. Gantt 의 그리기 · 실행은 지금처럼 lazy                                                    |
| R7  | 툴바 안에 작성자가 넣은 Button · Select 가 Gantt 의 slot 표에 걸려 「연결되지 않음」 으로 뜬다                                                                                                                                                                                                    |  LOW   | slot 표에 기본 slot 을 둔다 (EventCalendar 와 같다 — `racSlot.ts:127-133`)                                               |

## Gates

| Gate | 시점       | 통과 조건                                                                                                                                                                                                            | 실패 시 대안                                                                  |
| ---- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| G0   | Phase 0 끝 | ADR-332 종결판의 속성·분기·번들 재측정. P1에서 툴바 이동과 scale Select의 양방향 동기화, P2에서 Gantt 상태 주소와 HC3의 폭 유지·변경 두 경우 통과                                                                    | P1은 slot 연결을 수리한다. P2는 Table 저장 대안에서도 같은 두 조건을 검증한다 |
| G1   | Phase 1 끝 | 로컬 시제품의 Gantt type·원본·rule·binding·출처·slot 표. 팔레트의 Canvas·Preview parity 9건과 툴바 글자, D1·D2 검사 통과                                                                                             | 투영을 수리하고 G2와 함께 공개한다                                            |
| G2   | Phase 2 끝 | G1과 합쳐 계약 +1. 구버전 거절과 신버전 저장·재열기(§8), Column 축 속성 0개, Gantt 패널 변경의 Canvas·Preview 반영. 연결된 Table의 작업 쓰기 성공·거절과 루트 When 횟수(§6.3)                                        | 저장 계약 또는 작업 대상을 고친 뒤 같은 문서·행으로 재검증                    |
| G3   | Phase 3 끝 | 옛 ID 상수·문자열·접미사에 의존하는 실행 분기 0. 잠긴 원본과 Unlock 원본의 리소스 행·작업 키·이동 순서 일치(§6.3). Properties의 slot 예측, 툴바 이동·버튼 삭제, Select 선택·외부 변경·복원(§9 P1)                    | 원본 식별 분기와 slot 제어값의 소유권 수리                                    |
| G4   | Phase 4 끝 | 이름 붙인 상태·When·저장 보기는 Gantt를 가리킨다. 폭 유지 이동·확대 100회는 열 재투영 0회, 시계 변경일 왕복은 실제 열 너비·눈금 가시성 일치(§9 P2). 5,000행 세로 스크롤 p95는 일반 Table과 같은 범위                 | P2의 Table 저장 대안도 동일 기준으로 측정                                     |
| G5   | Phase 5 끝 | Code 보기에 `<Gantt>` 와 그 import, 코드 → 문서 round trip. 번들 절대 상한 안 (R6). Builder · Preview · Publish live (놓기 · 연결 · 보기 전환 · 막대 끌기 · 행 순서 바꾸기 · 작업 추가). `pnpm codex:preflight` 통과 | 번들 초과는 사용자 결정 5 로                                                  |

표의 § 번호는 breakdown 기준이다. 게이트의 집행은 로컬 실행과 pre-push 게이트다 (`pnpm gate:g3-ratchet` · `adr201-bundle-gate.mjs`).

### Live Exercise

2026-12-05, Playwright (Chrome channel · headless · CPU throttle 없음 — 사용자 Chrome 4x 아님), Builder dev `localhost:5173` · Publish dev `localhost:4638`, HEAD `b553c9793` + Phase 5 (테스트 · 스크립트만).

- **Builder · Preview** (`apps/builder/scripts/adr334-gantt-live.mjs`, 24/24): 팔레트 Gantt 놓기 → Layers `Gantt > Toolbar + Table` · Design 패널의 루트 속성 · 루트 → 시간축 · 툴바 slot 7 · 작업 추가 버튼 삭제 뒤 나머지 동작 · Compare Mode Preview 가 같은 그림 · 저장 · 다시 열기 (월 보기 유지) · Code 보기 `<Gantt>` 가 `<Toolbar>` · `<Table>` 을 품음 · Library page.
- **Publish** (`apps/builder/scripts/adr334-gantt-publish-live.mjs`, 8/8): Builder 에서 놓은 Gantt 를 선택하고 Property 탭 Collection 의 「Data source」 에서 Tasks 표 (부모 key 트리) 를, 같은 패널의 역할 칸에서 값 · 제목 · 시작 (Date) · 끝 · 부모 필드를 고름 (패널 UI 조작 — 필드 이름이 자동 대응되지 않아 Auto 로 두지 않았다) — 저장은 안쪽 Table (사용자 결정 1) · Canvas 행 = 표의 최상위 작업 → 프로젝트 파일로 Publish 에서 열기 → 행 = 연결된 표 · 척도 Select 「Month」 → Select 표시와 시간축 머리글이 월 보기 · 「Launch」 막대 끌기 Dec 2 ~ 4 → Dec 3 ~ 5 · 행 손잡이 키보드 끌기로 「Launch」 가 맨 위로 · 작업 추가 대화상자 (부모 Design) 로 행 추가 · 페이지 오류 0.
- 이전 Phase 의 live (같은 소스 계열): `adr334-gantt-state-live.mjs` 4/4 (이름 붙인 상태 · When · Do) · `adr334-gantt-lordhowe-live.mjs` 6/6 (시계 변경일 열 너비 · 눈금) · `adr332-open-live.mjs` (저장된 Open 대화상자) — Phase 4 기록.

## Consequences

### Positive

- 사용자가 놓은 것과 문서 · 코드가 같은 단위가 된다 — Layers 의 `Gantt`, Code 보기의 `<Gantt>`, Design 패널의 Gantt 속성.
- Gantt 속성이 한 곳에 모인다. 시간축 열을 찾아 들어가지 않는다. 막대 글자 위치 · 격자선 · 기능 스위치를 작성자가 정할 수 있다.
- 툴바가 slot 으로 이어져 옮기거나 일부를 지워도 동작한다. 작성자가 Gantt 안에 둔 다른 Button 도 slot 이름으로 같은 동작을 받는다.
- 전용 분기 (F5) 와 옛 모양 투영이 없어진다. EventCalendar 와 Gantt 가 같은 방식이 된다.
- ADR-332 가 둘로 둔 대화상자 소유자가 Gantt 루트 하나로 준다.

### Negative

- contract +1 — 앞 판 문서가 열리지 않는다.
- 일반 Table 에 시간축 열만 넣어 쓰는 모양이 없어진다 (사용자 결정 2).
- Canvas 투영과 DOM Context 두 길을 같이 유지해야 한다 (R1).
- Gantt 영역의 회귀 테스트 (id · definition 기준) 를 새 구조로 고쳐 써야 한다.
