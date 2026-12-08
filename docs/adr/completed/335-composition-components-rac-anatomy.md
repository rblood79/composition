# ADR-335: RAC 에 없어 추가한 컴포넌트를 RAC 구조로 — 독립 컴포넌트 · Context · 상태 hook · 동작 hook · render props

## Status

Implemented — 2026-12-08 (사용자 `/execute-adr 335` — Phase 0 ~ 4 · G0 ~ G4). Accepted — 2026-12-06 (사용자 `/execute-adr 335`. 승인 근거: [리뷰 기록](../reviews/335.md) Round 5 「설계 승인 가능」 · Round 6 설계 검증 — 전체 이슈 outcome `fixed`, pending 0, CRITICAL/HIGH 전부 fixed). Proposed — 2026-12-04

> **완료 판독 수리 (2026-12-08, 리뷰 Round 8).** StepList 함수형 children의 단계 상태 연결과 FilterBar·FilterChip·Cascader·EventCalendar·EventCalendarView의 공개 render callback 전달을 수정했다. 회귀 원복 RED, 수정 GREEN 및 Chrome 루트·ref·이벤트·단계 이동 검증을 완료했다. Round 7 MEDIUM 2건은 fixed다.

> **Phase 4 끝 · 종결 (2026-12-08 — 마무리, [breakdown §기록 Phase 4](../design/335-composition-components-rac-anatomy-breakdown.md)).** G4: 정적 검사의 남은 대상 0 (`adr335RacAnatomy` 95 — 검사 7 은 `DELEGATED` · 정적 leaf · `INTERNAL_RENDERERS` 의 renderer 가 host 요소를 만들지 않음, Gantt 루트는 `bindings.gantt` 의 `Gantt`). 규칙 문서: `catalog-subparts.md` 인용 경로 낡은 것 0, `ssot-d1-exceptions.md` 의 `paths` 에 D1 예외 코드가 옮겨 간 `components/Cascader.tsx` · `Chart.tsx` 와 빠져 있던 `runtime/scheduleDrag.ts` 를 더함 (상한 안). live — 17 가족을 Builder 에 놓고 값을 바꿔 Canvas · Preview · Publish 에 닿는지, 키 조작은 Preview · Publish 둘 다에서 (아래 Live Exercise). `pnpm codex:preflight` 통과. Field 는 Phase 2 사용자 답대로 옮기지 않았다.

> **Phase 3 끝 (2026-12-08 — 3 묶음, [breakdown §기록 Phase 3](../design/335-composition-components-rac-anatomy-breakdown.md)).** Gantt · Chart 가 RAC 모양 컴포넌트다 (사용자 결정 3 — Chart 는 루트와 표식 선택까지, `components/Chart.ts` · `Chart.components.tsx` 삭제 승인) — 정적 검사의 남은 대상 0. G3: 가족마다 DOM 대조 (Gantt 13 · Chart 10 fixture — 허용 차이는 실행 중 아닌 그림의 scale Select `slot` 과 채운 빈칸) · `adr327D1List` (키에 Home · End) · `adr323GanttParity` 11/11 (시험 fixture 의 `data-pinned-rows` — 변경 전부터의 실패, 사용자 답 「원인 확인 후 수리」) · palette 대칭 Gantt 4 는 하니스 모델 차이로 알려진 목록에 (사용자 답) · `gate:g3-ratchet` 새 실패 7 → 1 (EventCalendar 실제 클릭 — Phase 1 부터의 기존 실패) · 성능 — production perf dist 변경 전 · 후 교대 3 쌍에서 Gantt (1,000 작업 세로 · 가로 · 막대 끌기) · Chart (hover · 표식 클릭 · 범례 토글) 모두 같은 범위, `adr323GanttTable` 의 확대 · 이동 100 회 열 재투영 0 (334 HC3) 통과. 5,000 행 세로 스크롤은 재지 않았다 (mock 상한 1,000 — Phase 0 정의). 번들: 초기 JS Preview +4 B · Publish 0 · runtime closure +616 B. 완성도 빈칸 0 — Gantt 행 끌기 낭독의 행 이름 · 요약 행 날짜 · ko 열 머리글 · 척도 이름, 기준 Table 의 ko 이름, Chart ko 이름 · Home · End. Gantt 막대 층은 G3 의 대안대로 lazy 시간축 열에 둔다. 다음은 Phase 4 (마무리 — G4).

> **Phase 2 끝 (2026-12-07 — 2 묶음, [breakdown §기록 Phase 2](../design/335-composition-components-rac-anatomy-breakdown.md)).** FileUpload · Toast · FilterBar · EventCalendar · Cascader 가 RAC 모양 컴포넌트다 (Field 는 사용자 답으로 옮기지 않음) — 정적 검사의 남은 대상은 3 묶음의 Gantt · Chart. G2: 가족마다 DOM 대조 · `adr322D1Static` (폼 값 input 은 `useCascader`) · EventCalendar 성능 기준선과 같음 · G3 ratchet 새 실패 0 (기존 6) · 번들 상한 안 (runtime closure 누적 +3,460 B). 완성도 표 빈칸 0 — 채운 것: Cascader ↓ 로 열기 · 검색 ↓ Enter, EventCalendar 날짜 목록 이름 · Code 보기 연결 일정, 기준 쪽 고대비 (Button · ToggleButton · ActionButton · picker 경계) · ko 기본 문구. 다음은 Phase 3 (Gantt · Chart — ADR-334 종결 뒤).

> **Phase 1 끝 (2026-12-07 — 1 묶음, [breakdown §기록 Phase 1](../design/335-composition-components-rac-anatomy-breakdown.md)).** Nav · Pagination · Rating · 정적 leaf · StepList · Resizable · Timeline 이 RAC 모양 컴포넌트다 — 정적 검사의 남은 대상은 2 · 3 묶음의 8 가족. G1: 가족마다 DOM 대조 (허용 차이 `data-rac` · Pagination 버튼 `slot`) · `adr318D1List` · Pagination 쪽 이동 live · contract 100 (Pagination) · 101 (Timeline 빈 상태) · 완성도 표 빈칸 0 (사용자 답 7(c) — StepList 키 이동은 D1 예외에 더함). 종료 조건 7(b): 고대비 · 움직임 줄이기 — 기준 컴포넌트 Slider 트랙의 고대비와 Resizable 손잡이의 움직임 줄이기 구독을 같이 고쳤다. 번들 (사용자 결정 5): 묶음 누적이 runtime closure +5,397 B 로 상한을 넘어 (사용자 답 「상한 안으로 줄이기」) catalog 의 Resizable Group 에서 공개 사용 전용 상태 코드를 뺐다 → 초기 JS Preview 0 · Publish −1 B · runtime closure +4,729 B. `gate:g3-ratchet` 의 실패 6 은 1 묶음 밖 (Gantt 5 · EventCalendar 1). 다음은 Phase 2 (2 묶음) — 착수 때 그 가족의 완성도 표와 사용자 결정 7(c · d) 를 묻는다.

> **Phase 0 끝 (2026-12-07 — 사용자 결정 1 · 2 · 4 · 5 · 7(a · b) 답, 아래 「사용자 결정」).** G0 의 다섯 조건이 찼다. 2 · 3 묶음 가족의 완성도 표는 그 묶음을 시작할 때 채운다 (사용자 답 — breakdown §6 · §10 2차). 다음은 Phase 1 — Pagination 착수 전에 사용자 결정 6 을 묻는다.

> **Phase 0 1차 (2026-12-06 — [breakdown §10](../design/335-composition-components-rac-anatomy-breakdown.md#10-기록)).** 변경 전 · 후 DOM 대조 하니스 (실제 Chrome · 기준선 `e15973d78`) · Timeline 시제품 (`components/Timeline.tsx` — DOM 대조 8 fixture 차이 = `data-rac` · parity 20 · live Publish) · 정적 검사 `adr335RacAnatomy` (남은 대상 17 · 검사마다 원복 RED) · 번들 스크립트의 가족별 lazy 표식 (감도 대조 450 → 201,393 B). 시제품 순증 `delegatedDom.runtime` +262 B gzip, 초기 JS +2 B. 2차 (같은 날): §2 재측정 스크립트 (`adr335-inventory.mjs`) · 가족 → lazy 표식 표 · 성능 기준선 (`adr335-perf-baseline.mjs` — EventCalendar · Chart · Gantt, production perf dist 2 회) · 완성도 표 초안 (`adr335-completeness-live.mjs` — Timeline 과 1 묶음 가족 · 기준 컴포넌트 12) · 사용자 결정 1 의 자료 (S2 가 Context 를 내보내는데 우리는 안 내보내는 파일 40). 사용자 결정 답과 남은 것은 위 「Phase 0 끝」.
>
> **리뷰 Round 1 반영 (2026-12-04, [기록](../reviews/335.md) — Round 2 pending 0).** HIGH 2 · MEDIUM 3 · LOW 3 을 본문과 breakdown 에 넣었다. (1) Pagination 의 버튼을 slot 으로 잇는 커밋에서 contract 를 한 번 올린다 — contract +0 이 아니다 (HC2 · Decision 5 · G1). (2) 구조 이동의 허용 DOM 차이에 `data-rac` 를 처음부터 넣었다 — 설치본 `useRenderProps` 가 내는 속성이다 (HC1 · G0). (3) 「무변경」 은 구조 이동분에 한한다 — 완성도 채우기는 D3 rule 을 고칠 수 있다 (Context 도메인). (4) lazy 경계는 지금 그대로 — 동기로 그려지는 루트는 동기로 둔다 (HC4). (5) 게이트의 집행은 로컬 실행과 run ledger 다. (6) ADR-332 는 Implemented 라 2 묶음의 선행 조건은 충족이다. (7) 정적 검사 8 의 범위 · Chart 성능 조건 · 사용자 결정 번호를 맞췄다.
>
> **리뷰 Round 3 반영 (2026-12-04, codex 판독 — [기록](../reviews/335.md) Round 4 pending 0).** HIGH 2 · MEDIUM 2 를 코드로 확인하고 넣었다. (1) controlled 값의 출처는 그 상태의 지금 소유자다 — Pagination 의 쪽은 연결된 목록의 세션 상태 (`pageOf(listId)` · `goToPage(listId, …)`) 이고 record 로 옮기지 않는다 (HC6 · R4 · G1, breakdown §4). (2) 번들은 초기 JS 와 가족별 추가 JS 를 따로 잰다 — 지금 `adr209-bundle-closure.mjs` 는 lazy chunk 의 증가를 세지 않는다 (HC4 · G0 · 게이트 집행, breakdown §9). (3) 기본 class 는 지금 DOM 의 것 (MeterValue · ProgressBarValue = `value`) 이고 장식 요소의 `aria-hidden` 은 허용한다 (breakdown §3.6 · §7 검사 4 · 5). (4) Code 보기가 import 하는 경로마다 파일을 둔다 — `StepPanel.tsx` (breakdown §5 · §7 검사 9).

> **설계 검증 반영 (2026-12-05, [기록](../reviews/335.md) Round 6 — 사용자 「설계 리뷰가 아닌 설계 검증」 → 「문제가 되는것 모두 수정 반영해」).** 문구 대조가 아니라 설치본 RAC · 실제 Code 보기 생성 결과 · catalog 코드로 전제를 확인했다. 고친 것: (1) Pagination 의 실측 대상이 catalog 가 쓰지 않는 옛 `components/Pagination.tsx` 였다 — 그리는 길은 `DELEGATED.pagination` (`nav`) + `paginationClick` 이고 F2 · F3 · breakdown §2 를 다시 쟀다. 같은 경로에 새 파일을 두는 일은 공개 export 교체라 사용자 결정 6 에 넣었다. (2) 쪽 번호 버튼은 행마다 반복되어 고정 slot 이름으로는 어느 쪽인지 모른다 — slot 이름을 그 버튼의 key 에서 만든다 (`page-<key>`, Decision 5 · breakdown §5), Pagination 의 Button slot 은 `DEFAULT_SLOT` 을 둔다 (slot 없는 Button 이 들어와도 RAC 가 던지지 않게). (3) 정적 검사 8 은 `internal` renderer 155 종 (대부분 RAC 부품 감싸개) 을 다 덮을 수 없어 범위를 「S2 · RAC 에 대응이 없는 type」 으로 좁혔다 (breakdown §7). (4) 검사 9 는 Decision 8 대로 파일이 내보내야 하는 이름 전부 (`codeViewFileExports`) 를 본다 — 12-05 S2 방식 뒤 팔레트의 StepPanel 은 `StepList` 에서 import 된다. (5) 이미 있는 `components/Icon.tsx` · `Toast.tsx` · `Field.tsx` 는 대상 가족 밖에서도 쓰인다 (Decision 3).

- 사용자 요청: `/create-adr` (2026-12-04). 방향을 정한 원문:
  - 「현재 빌더에서 제공되는 컴퍼넌트들중 gantt chart 처럼 RAC 구조가 아닌 컴퍼넌트들 모두 조사해줘」
  - 「gantt도 RAC 컴퍼넌트 화로 설계를 했다 ADR-334 나머지도 RAC 컴퍼넌트 구조화 하는것이 좋을듯한데」
  - 「예를 든것이 gantt 이지 RAC 에 없어서 추가적으로 만든 컴퍼넌트들 모두 구조적으로 RAC 구조 가 아닌 컴퍼넌트들을 근본적인 RAC 구조화로 하자는게 의미다」
- 사용자가 이미 답한 것 (2026-12-04):
  1. **범위 = 추가한 컴포넌트 전부.** Gantt 는 예시다. ADR-334 의 기준 (전용 type · slot 연결) 으로만 보고 「Pagination 하나만 해당」 이라고 한 보고를 사용자가 바로잡았다.
  2. **ADR 구성 = 상위 ADR 하나 + 컴포넌트별 Phase.** 보고에서 「상위 ADR 하나 + 컴포넌트별 Phase / 컴포넌트마다 별도 ADR」 을 물었고, 「1번이면 `/create-adr`」 안내 뒤 `/create-adr` 가 왔다.
  3. **Builder 번들은 판정 기준이 아니다.** 작성 보고의 「가장 큰 위험: Builder 번들 여유」 에 대한 답 — 「Builder 다 퍼블리시된 결과물이 무겁다면 문제지만 Builder 번들은 크리티컬한게 아니다」. 이 ADR 은 Builder 번들을 위험 · 게이트로 두지 않고, 배포 결과물 (Preview · Publish) 의 번들만 본다.
  4. **레퍼런스 — shadcn/ui.** 「https://ui.shadcn.com 를 보더라도 개별로 컴퍼넌트를 만들었다」.
  5. **번들보다 완성도.** 번들 게이트를 어떻게 할지 물은 데 대한 답 — 「완성도가 더문제지」. 이 ADR 의 목적은 구조를 옮기는 것만이 아니라 추가한 컴포넌트를 컴포넌트 하나로서 완성하는 것이다. 가족마다 완성도 표를 채우고 닫는다 (Decision 9).
  6. **완성도 기준 = React Spectrum 의 개념.** 초안 아홉 항목을 보고한 뒤의 답 — 「완성도 기준은 react-spectrum 의 개념을 기준으로 잡으면 되지않을까」. 직접 만든 항목 대신 React Spectrum 문서의 개념 (Quality 의 세 원칙 · 개념 가이드 · S2 의 custom component 지침) 을 기준으로 쓴다.
  7. **기준에 이미 완성된 컴포넌트도.** 이어진 답 — 「그리고 이미 완성된 컴퍼넌트들」. 저장소에서 이미 완성된 RAC · S2 기반 컴포넌트가 두 번째 기준이다. 가족마다 가장 가까운 완성된 컴포넌트를 기준 컴포넌트로 정하고, 같은 개념에서 그 컴포넌트와 같게 동작하는지 대조한다.
- 분리 점검 (4 질문 — 이 ADR 은 기존 ADR 을 나누지 않는다. 점검은 그대로 적는다):
  1. base / 응용: 이 ADR 이 base (「RAC 구조」 의 정의와 게이트), 컴포넌트별 Phase 가 응용이다. [ADR-334](334-gantt-root-type-context.md) 는 Gantt 의 문서 쪽 (type · 루트 속성 · slot) 응용이고 이 ADR 의 Gantt Phase 는 그 뒤에 온다.
  2. schema: type · prop 이름은 그대로다. contract 는 Pagination 원본의 버튼에 slot 을 넣는 커밋에서 한 번 오른다 (HC2). 334 의 schema 변경 (Gantt type) 과 겹치지 않는다.
  3. 선행 전제 확인: 334 의 범위를 넓히지 않는다. 334 는 리뷰가 끝나 Accepted 이고 (전제 확정) 문서 쪽만 다룬다. 이 ADR 은 334 가 만든 `Gantt` type 위에서 구현 쪽을 다룬다. 334 를 넓힐지는 사용자 결정으로 남기지 않고 「넓히지 않음」 으로 둔다 — 넓히려면 사용자가 다시 말해야 한다.
  4. 전제 확인은 판독 전에 마쳤다 (위 1 ~ 3).

## Context

### 도메인

- **D1 (DOM/접근성) — 주 영역.** 대상 컴포넌트는 RAC 에 없다. 그래서 D1 의 권위 (설치된 RAC) 가 DOM 을 직접 정해 주지 않고, composition 이 DOM · ARIA · 키 동작을 만든다. 이 ADR 은 그 만드는 **방식**을 RAC 가 자기 컴포넌트를 만드는 방식으로 맞춘다. 구조를 옮기는 것으로 나가는 DOM 의 차이는 `data-rac` 속성 하나이고 ARIA 는 그대로다. 그 밖에는 완성도 표가 요구하는 차이만 적어서 바꾼다 (HC1) — D1 예외 목록 ([ssot-d1-exceptions.md](../../../.claude/rules/ssot-d1-exceptions.md)) 의 항목 수 · 범위 무변경. (예외 하나 — 사용자 답 7(c) 2026-12-07 로 「StepList 키 이동 예외」 를 더했다. 속성은 쓰지 않고 `useStepList` 한 곳이 단계 Link 사이 focus 를 옮긴다 — breakdown §기록 StepList.)
- **D2 (Props/API) — 이름 무변경.** prop 이름 · 값은 그대로다 (`d2Provenance.ts` 의 `composition` · `design-data` 출처 그대로). 달라지는 것은 그 prop 이 실제 TypeScript `Props` 타입으로 선언된다는 점이다. 완성도 표가 새 prop 을 요구하면 그 항목은 사용자 결정 7 로 따로 정한다.
- **D3 (시각) — 구조 이동은 무변경, 완성도 채우기는 rule 을 고친다.** 구조 이동은 생성 CSS 가 읽는 class (`react-aria-*`) · `data-*` 상태 이름을 유지한다. 완성도 표의 빈칸 (hover · focus · press · disabled 칠 · forced colors · press 축소 — Decision 9) 은 catalog rule 의 `paint` 조건 트리와 rule 값을 고쳐 채운다 — rule 이 정본이고 Canvas 와 생성 CSS 가 같은 rule 을 읽는다. Canvas 와 Preview 의 그림이 같은지는 기존 parity 하니스로 본다.

### 문제

RAC 에 없어서 추가한 컴포넌트는 RAC 컴포넌트처럼 만들어져 있지 않다. 컴포넌트가 있는 것이 아니라 catalog runtime 이 record 를 읽어 DOM 을 직접 조립한다. 그래서 컴포넌트 하나로서 갖춰야 할 것 (상태 · 키보드 · 값 · 빈 상태 · 다섯 표면) 이 어디까지 됐는지 볼 자리가 없다 — 완성도는 이번 조사에서 재지 않았고 (구조만 쟀다), Phase 0 이 가족마다 표로 잰다.

- 컴포넌트의 상태 · ARIA · 키 동작 · 부품 연결이 `delegatedDom.runtime.ts` 의 render 함수와 `*.components.tsx` 조각에 흩어져 있다. 한 컴포넌트를 이해하려면 여러 파일의 조각을 이어 읽어야 한다.
- 부품이 Context 가 아니라 runtime 이 넘기는 값으로 이어진다. 부품을 옮기거나 빼면 끊기는 자리가 생긴다 (Pagination 은 버튼을 「첫 번째 · 마지막 ActionButton」 순서로 찾는다).
- role · `aria-*` 가 여러 파일에 직접 적혀 있다. D1 예외 목록이 범위를 닫아 두었지만 그 범위를 지키는 자리가 한 곳이 아니다.
- RAC type 은 「record → props → RAC 컴포넌트」 한 길로 그려지는데, 추가한 type 은 type 마다 다른 길이다. 새 컴포넌트를 더할 때마다 그 길이 하나씩 는다.

### 코드 사실 (2026-12-04 실측 — HEAD `0a44e671d` 의 작업 트리. ADR-332 · 334 의 미커밋 변경이 섞여 있어 줄 번호 대신 심볼로 적는다. 경로는 `packages/shared/src/` 기준)

- **F1 대상 목록.** `catalog/document/d2Provenance.ts` `CATALOG_D2_COMPOSITION_TYPES` (「S2 · RAC 에 대응이 없는 type」) 가 정본이다 — Chart · FileUpload · Field · frame · Icon · Illustration · Nav · Pagination · Timeline · TimelineItem · EventCalendar · EventCalendarView · EventCalendarEvent · FilterBar · FilterChip · ResizablePanelGroup · ResizablePanel · ResizableHandle · Toast · MeterValue · ProgressBarValue · Cascader · CascaderItem · CascaderList. 여기에 design-data 출처 (같은 파일 머리말 — StepList · Step · Rating, ADR-321) 와 Gantt (334 가 type 으로 만든다) 가 더해진다. `frame` 은 layout 상자라 대상이 아니다.
- **F2 RAC 해부를 쓰는 추가 컴포넌트가 없다.** 대상의 구현 파일을 세었다 (표는 breakdown §2).
  - `useContextProps` · `useSlottedContext` · `useRenderProps` · `composeRenderProps` 사용: 대상 전체에서 0.
  - 밖으로 내보내는 Context: Cascader 3 · FilterBar 2 · Nav 1, 나머지 0. 내부 `createContext` 는 StepList · EventCalendar · Cascader 에 있다.
  - 직접 적은 role · `aria-*` (근사 — 정규식): Chart 45 · Gantt 33 · Cascader 15 · EventCalendar 10 · Resizable 10 · FilterBar 7 · Pagination 1 (`DELEGATED` 의 `aria-label` — 쪽 버튼의 `aria-current` · 묶음의 `aria-label` 은 원본 template 의 prop, 2026-12-05 재측정) · StepList 2 · Rating 2 · Nav 2.
- **F3 DOM 을 runtime 이 조립한다.** `catalog/runtime/delegatedDom.runtime.ts` 의 `DELEGATED` 표에 대상 type 의 render 함수가 있다 — Cascader 117 줄 · Rating 68 · EventCalendar 54 · StepList 43 · Nav 28 · Pagination 20 (+ `catalogPreviewInteractions.ts` `paginationClick` 62 줄) · Timeline 17. `components/Pagination.tsx` (124 줄) 는 catalog 가 쓰지 않는 옛 컴포넌트다 — `components/index.ts` · `list.ts` 가 공개로 내보내고 apps 의 import 는 0 (2026-12-05). Timeline 은 `ol` · `li` 를, Pagination 은 `nav` 를, Stepper 는 `div` 를 그 자리에서 `createElement` 한다.
- **F4 RAC type 이 그려지는 길은 하나다.** binding `source.kind: "rac"` 는 RAC export 를 이름으로 찾아 props 를 넘긴다 (`catalog/types.ts` `PrimitiveSource`). `kind: "internal"` 중 독립 컴포넌트가 있는 것은 `catalog/runtime/domRegistry.runtime.ts` `INTERNAL_RENDERERS` (renderer 이름 → `components/*` 의 컴포넌트) 로 간다 — Avatar · Badge · Chart · ListBox · Tabs · Dialog … 이 길이 이미 있다.
- **F5 catalog 결합.** 구현 파일이 catalog 타입 (`CatalogConsumerNode` · `CatalogCompositionRoot` · `CatalogDomContext` · `CatalogDomRuntime`) 을 직접 읽는 횟수: Gantt 38 · EventCalendar 6 · FilterBar 3, 나머지 0. 나머지는 조각이 plain props 를 받지만 조립과 값 계산이 `DELEGATED` 쪽에 있다.
- **F6 순수 모델은 이미 있다.** Canvas 와 DOM 이 같이 읽는 계산이 컴포넌트마다 파일로 있다 — `catalog/runtime/stepListState.ts` · `rating.ts` · `timeline.ts` · `resizablePanels.ts` · `cascaderLevels.ts` · `eventCalendarScene.ts` · `tableTimelineScene.ts` · `calendarModel.ts`. react-stately 의 상태 계산에 해당하는 층이다.
- **F7 저장소 안의 선례.** `components/` 의 77 파일 중 RAC 해부 (`useContextProps` · `useSlottedContext`) 를 쓰는 것은 7 — ActionBar · ContextualHelp · FieldLabel · LinkPrimitive · SegmentedControl · SelectBoxGroup · RangeSlider (모두 S2 유래).
- **F8 Code 보기.** 페이지 코드는 컴포넌트를 `@composition/components/<파일>` 에서 가져온다 (`codeView/generate.ts` `CODE_VIEW_COMPONENTS_MODULE`, 사용자 결정 2026-12-04). 이 경로는 Code 보기의 모듈 이름이고 RAC · S2 · composition type 모두 같은 규칙이다. 파일 묶음 (`codeView/generated/componentFiles.ts`) 은 Timeline · EventCalendar · Cascader · Resizable · StepList · FilterBar 를 이미 파일 이름으로 쓴다. 2026-12-05 사용자 결정 (S2 방식): 파일은 자기 원본이 놓는 부품도 내보내고 (S2 `exports/Dialog.ts` 처럼 — `codeView/files/componentExports.ts`), 페이지의 부품은 그것을 담은 가장 바깥 컴포넌트의 파일에서 가져온다.
- **F9 D1 예외와 게이트.** 대상 중 예외 목록에 있는 것: Resizable 손잡이 (`adr318D1List.static.test.ts`) · Cascader 폼 값 input (`adr322D1Static.static.test.ts`) · 일정 · 공정 끌기 (ADR-323 §4.2) · Chart 표식 선택 (`adr327D1List.static.test.ts`). 게이트는 규칙 문서의 항목 문구와 구현 파일 경로를 읽는다.
- **F10 번들.** 판정 기준은 배포 결과물이다 (사용자 답 3). Builder · Preview 의 절대 상한은 2026-12-04 에 없앴다 (사용자 지시 — 배포 단계 `.github/workflows/deploy.yml` 은 Builder · Preview · Publish 의 크기를 기록만 한다). Preview · Publish 의 지금 크기는 이번에 재지 않았다 — Phase 0 이 재고 그 값이 기준선이다.
- **F11 같은 파일을 고치는 ADR.** [ADR-332](332-runtime-dialogs-as-origin-nodes.md) 는 실측 때 진행 중이었고 같은 날 Implemented 가 됐다 (`66d226b9d`). [ADR-334](334-gantt-root-type-context.md) (Accepted · Phase 1 · 2 미커밋) 가 `delegatedDom.runtime.ts` · `gantt*` 를 고치고 있다. 332 가 고친 `cascader*.components.tsx` · `filterBar*` · `eventCalendar*` 는 2 묶음을 시작할 때 다시 잰다 (R5).

### 레퍼런스

- **RAC (설치본 1.22.1 — `react-aria-components/dist/private/Tabs.mjs`).** 한 컴포넌트의 모양이 이 파일 하나에 있다.
  - Context 둘을 내보낸다 — props 용 `TabsContext` 와 상태용 `TabListStateContext` (`:50-51`).
  - 상태는 react-stately hook (`useTabListState` `:72`), DOM props 는 react-aria hook (`useTabList` `:130`) 이 준다.
  - `useRenderProps` 가 기본 class (`react-aria-Tabs` `:91`) 와 render props 값을 만들고, 상태는 `data-*` 로 나간다 (`:101-104` · `:199-204`).
  - 루트가 `Provider` 의 `values` 로 자식 부품에 값을 준다 (`:106`).
- **S2 1.8.2 (`@react-spectrum/s2/src/StatusLight.tsx` · `Avatar.tsx`).** RAC 에 없는 정적 컴포넌트도 같은 모양이다 — `createContext<ContextValue<…>>` 를 내보내고 (`StatusLight.tsx:75`), `useSpectrumContextProps` 로 Context 값을 받고 (`:139`), `useDOMRef` · `filterDOMProps` 로 DOM 에 넘긴다. `SegmentedControl.tsx` 는 RAC `ToggleButtonGroup` 위에 자기 Context 와 `Provider` 를 더한다.
- **저장소 선례** — F7 의 7 파일, 그리고 EventCalendar 가 RAC `ButtonContext` · `HeadingContext` 로 머리줄 버튼을 잇는 것 (ADR-334 F6).
- **React Spectrum 의 개념 문서 (사용자 답 6 — 로컬 스냅샷).** React Aria `guides/quality.md` 는 품질을 Accessibility · Internationalization · Interactions 세 원칙으로 적는다. S2 `guides/creating-custom-components.md` 는 S2 에 없는 컴포넌트를 만드는 법을 적는다 — 첫 지침이 「RAC 컴포넌트를 감싼다, 맨 `div` · `button` 이 아니라」 다. 개념 가이드는 `collections` · `selection` · `forms` · `dnd` · `customization` · `styling` · `testing` 이다. 저장소의 When · Do 등록표가 이미 같은 방식이다 (`interactions/concepts/*.ts` — RAC 문서 절 하나 = 개념 하나).
- **shadcn/ui (사용자 답 4 — 2026-12-04 문서 확인).** 컴포넌트마다 파일 하나이고 부품을 이름 붙여 내보낸다. Pagination 은 `@/components/ui/pagination` 한 파일에서 `Pagination` · `PaginationContent` · `PaginationItem` · `PaginationLink` · `PaginationPrevious` · `PaginationNext` · `PaginationEllipsis` 를, Resizable 은 `@/components/ui/resizable` 에서 `ResizablePanelGroup` · `ResizablePanel` · `ResizableHandle` 을 낸다 (저장소의 Resizable type 이름과 같다). Resizable 은 `react-resizable-panels` 위에 있다.
- **외부 라이브러리를 그대로 들이는 길** — 분할창 · 별점 · 단계 표시를 주는 라이브러리가 있지만 ARIA 구현의 권위가 RAC 와 다르다. Resizable 에서 사용자가 이미 「react-aria 훅 + D1 예외」 를 골랐다 (ADR-318, 2026-11-25). 가져오는 것은 「컴포넌트마다 하나」 라는 모양이지 그 구현이 아니다.

### Hard constraints

- **HC1** 나가는 DOM · ARIA 는 적어 둔 차이만 바뀐다. 구조를 옮기면서 생기는 차이는 `data-rac=""` 하나이고 (Pagination 커밋만 하나 더 — 버튼의 `slot` 속성 `previous` · `next` · `page-<key>`: 설치본 RAC `Button` 이 `slot` 을 DOM 에 쓴다 `dist/private/Button.mjs:94`, HC2 의 contract +1 과 같은 커밋) (설치본 `useRenderProps` 가 루트에 낸다 — `react-aria-components/dist/private/utils.mjs` · 저장소의 생성 CSS 와 소스는 이 속성을 읽지 않는다), 완성도 표가 요구하는 차이 (빠진 상태 표시 · 키 동작) 는 가족별 표에 적은 것만이다. D1 예외 목록을 넓혀야 하는 차이는 그때 사용자가 정한 뒤에만 넣는다 — 그 전까지 목록의 항목 · 범위 무변경, 대조 게이트 4 (F9) 통과.
- **HC2** 문서 스키마 — type · prop 이름 · 기본값 그대로. contract 는 Pagination 원본의 버튼에 slot 을 넣는 커밋에서 한 번 오른다 (원본 template 의 부품이 바뀌면 올린다 — `catalog/document/types.ts` `LIBRARY_CONTRACT_VERSION` 의 95 · 96 · 97 과 같다). 그 전 contract 의 문서는 열리지 않는다. 마이그레이션 코드 0. 그 밖의 가족은 contract +0.
- **HC3** Canvas 와 Preview 의 그림이 같다 — `pnpm gate:g3-ratchet` 의 새 실패 0.
- **HC4** 번들 — 배포 결과물 기준: Preview · Publish 가 사용자 결정 5 가 정한 값 안 (F10 — 절대 상한은 없고 Phase 0 기준선에서 정한다). Builder 번들은 기준이 아니다. 재는 값은 둘이다 — 초기 JS 와, 가족마다 그 컴포넌트를 그릴 때 더 받는 JS (lazy chunk 의 closure − 초기 closure, 공유 chunk 는 한 번). lazy 경계는 지금 그대로 둔다 — 지금 lazy 인 부분은 lazy 로, 지금 동기로 그려지는 루트 host 는 동기로 (첫 그림에서 자식 내용이 비지 않는다). 무엇이 lazy 인지는 가족마다 다르다: Timeline 은 상태 글자만, Resizable 은 Handle 만, Rating 은 실행 중 Slider · Meter (`delegatedDom.runtime.ts` 의 `lazy(() => import(…))`). Cascader 메뉴 · FilterBar · EventCalendar · Gantt 의 경계는 Phase 0 이 가족마다 적는다.
- **HC5** 성능 — Gantt 는 ADR-334 HC3 (폭 유지 이동 · 확대의 열 재투영 0 회 · 5,000 행 세로 스크롤 p95 가 일반 Table 과 같은 범위) 를 그대로 지킨다. EventCalendar · Chart 는 Phase 0 에서 기준선을 잡고 그보다 나빠지지 않는다.
- **HC6** Preview · Publish 의 상태는 첫 render 부터 controlled 다 (`catalog/runtime/runtimeStateProps.ts` `catalogControlledProps`). 새 컴포넌트의 상태 prop 도 첫 render 부터 controlled 로 받는다. 값의 출처와 변경을 보내는 곳은 그 상태의 지금 소유자다 — record 의 실행 값이면 `catalogControlledProps`, 세션이 갖는 상태면 세션의 읽기 · 쓰기 (Pagination 의 쪽 = `catalogPreviewSession.ts` `pageOf(listId)` · `goToPage(listId, …)`, Gantt 시간축 = `session.tables`). 소유자를 record 로 옮기지 않는다 (breakdown §4).
- **HC7** prop 은 `d2S2Alignment.static.test.ts` 를 통과한다 — 출처 등록 무변경.

### Soft constraints

- ADR-334 가 같은 파일을 고치는 중이다 (F11). Gantt 는 334 가 닫힌 뒤에 한다. ADR-332 는 닫혔다 — Cascader · FilterBar · EventCalendar 는 332 뒤의 코드에서 시작한다.
- 대상의 최근 30일 fix 가 많다 (chart 6 · adr-326 6 · adr-323 5 · gantt 3). 회귀 테스트가 붙어 있고 그 테스트가 이번 변경의 안전망이다.
- 소스 파일을 옮기거나 지우는 일은 그때 따로 승인받는다 (새 경로 생성 → 검증 → 승인 후 원본 삭제).

## Alternatives Considered

### 대안 A: RAC 해부 전체 — 독립 컴포넌트 · Context · 상태 hook · 동작 hook · render props, catalog runtime 은 props 만 넘긴다

- 설명: 대상마다 `components/<파일>.tsx` 에 RAC 가 자기 컴포넌트를 만드는 모양 그대로의 컴포넌트를 둔다. 부품마다 컴포넌트, 루트가 `Provider` 로 값을 주고, 상태는 `use<이름>State` (기존 순수 모델 위), DOM props 와 ARIA 는 `use<이름>` 이 준다. catalog runtime 은 RAC type 을 그릴 때처럼 record 를 props 로 바꿔 넘긴다 (F4 의 `INTERNAL_RENDERERS` 길). Canvas 는 같은 순수 모델을 읽는다.
- 근거: 설치된 RAC 의 모양 (Tabs) 과 S2 의 모양 (StatusLight) 이다. 저장소에 같은 모양의 파일이 7 개 있다 (F7).
- 위험: 기술(M) / 성능(H) / 유지보수(L) / 마이그레이션(M)
  - 기술 M — 대상이 15 가족이고 Chart · Gantt · EventCalendar 가 크다 (5,542 · 1,810 · 1,328 줄). 순수 모델이 이미 나뉘어 있어 (F6) Canvas 쪽은 그대로다.
  - 성능 H — 행 수가 많은 Gantt · EventCalendar 는 부품마다 컴포넌트 층이 하나씩 늘고, Gantt 는 334 HC3 의 경로 (이동 · 확대의 열 재투영 0 회) 를 같은 코드에서 지켜야 한다. Context · render props 층이 배포 결과물 (Preview · Publish) 의 바이트를 더한다.
  - 마이그레이션 M — D1 게이트와 규칙 문서가 구현 파일 경로를 읽는다 (F9). 파일이 옮겨지면 같이 고친다. 문서는 Pagination 의 slot 때문에 contract 가 한 번 오른다 (HC2).

### 대안 B: 문서 쪽만 — ADR-334 방식 (전용 type · 루트 속성 · slot 표) 을 나머지에

- 설명: 구현은 그대로 두고, type · slot 연결이 빠진 곳만 고친다 (Pagination 의 버튼 연결을 slot 으로).
- 근거: 334 가 이미 리뷰를 통과한 방식이다.
- 위험: 기술(L) / 성능(L) / 유지보수(H) / 마이그레이션(L)
  - 유지보수 H — 문제 넷 중 하나 (부품 연결) 의 일부만 고친다. DOM 조립 (`delegatedDom.runtime.ts` `DELEGATED`) · 흩어진 ARIA (F2) · type 마다 다른 그리는 길 (F3 · F4) 이 그대로다. 사용자가 이 읽기를 「근본적인 RAC 구조화」 가 아니라고 바로잡았다.

### 대안 C: hook 만 — 상태 hook · 동작 hook 을 뽑고 DOM 조립은 runtime 에 둔다

- 설명: `use<이름>State` · `use<이름>` 을 만들어 ARIA 와 키 동작을 hook 한 곳에 모은다. 컴포넌트 경계 · Context · render props 는 만들지 않는다 — `DELEGATED` 의 render 함수가 hook 을 불러 요소를 조립한다.
- 근거: react-aria 의 hook 층만 쓰는 방식이다 (RAC 없이 hook 으로 만드는 v3 의 길).
- 위험: 기술(L) / 성능(L) / 유지보수(M) / 마이그레이션(L)
  - 유지보수 M — ARIA 는 모이지만 부품 연결은 계속 runtime 이 값을 넘기는 방식이고, 그리는 길도 type 마다 다르다. 컴포넌트가 없으니 Code 보기의 `<Timeline>` 에 대응하는 것이 여전히 없다.

### 대안 D: 지금 구조 유지 + 새 컴포넌트에만 규칙

- 설명: 기존 대상은 두고, 앞으로 추가하는 컴포넌트만 RAC 해부를 따르게 정적 검사를 둔다.
- 위험: 기술(L) / 성능(L) / 유지보수(H) / 마이그레이션(L)
  - 유지보수 H — 두 모양이 계속 같이 산다. 기존 15 가족 (`delegatedDom.runtime.ts` · `cascader*.components.tsx` · `eventCalendar*.components.tsx`) 이 그대로다.

### Risk Threshold Check

| 대안 | 기술 | 성능 | 유지보수 | 마이그레이션 | HIGH+ |
| ---- | :--: | :--: | :------: | :----------: | :---: |
| A    |  M   |  H   |    L     |      M       |   1   |
| B    |  L   |  L   |    H     |      L       |   1   |
| C    |  L   |  L   |    M     |      L       |   0   |
| D    |  L   |  L   |    H     |      L       |   1   |

대안 C 에 HIGH 가 없어 루프를 더 돌리지 않는다. 대안 A 의 HIGH (성능 — 부품 층 · 배포 결과물 번들) 를 별도 ADR 로 나눌 수 있는지 물었고 나누지 않는다 — 둘 다 컴포넌트를 만드는 일과 같은 변경에서 나온다. 대신 묶음마다 기준선 대조로 막는다 (Gates).

## Decision

**대안 A 를 채택한다.**

1. **「RAC 구조」 의 정의** — 대상 컴포넌트는 아래 다섯을 갖춘다. 설치본 RAC `Tabs` 와 S2 `StatusLight` 의 모양이 기준이다 (세부 · 예외는 breakdown §3).
   1. **독립 컴포넌트** — 부품마다 컴포넌트 하나, 공개 `Props` 타입. catalog 의 타입 (record · graph · runtime) 을 import 하지 않는다.
   2. **Context** — props 를 받는 `<이름>Context` (`useContextProps`) 와, 상태가 있으면 `<이름>StateContext`. 루트가 `Provider` 로 자기 부품과 RAC 부품 (Button · Heading · Select …) 에 slot 값을 준다.
   3. **상태 hook** — `use<이름>State(props)`. 값 · 시작값 · 변경 알림의 쌍 (`value` · `defaultValue` · `onChange` 모양) 을 받고, 계산은 기존 순수 모델 (F6) 이 한다. Canvas 는 같은 순수 모델을 읽는다.
   4. **동작 hook** — `use<이름>(props, state, ref)` 가 DOM props 를 돌려준다. role · `aria-*` · 키 · 포인터 처리는 이 hook 에만 있다. react-aria 의 hook (`useMove` · `useKeyboard` · `useFocusRing` · `usePress`) 을 조합한다.
   5. **render props** — `useRenderProps` 로 기본 class (`react-aria-<이름>`) · `data-*` 상태 · 함수형 `className` · `style` · `children` 을 준다. 지금 생성 CSS 가 읽는 이름을 유지한다.
   - 정적 leaf (Icon · Illustration · MeterValue · ProgressBarValue) 는 상태 · 동작이 없으므로 1 · 2 · 5 만 갖춘다 (S2 `StatusLight` 의 모양).
2. **catalog runtime 의 몫** — record 를 props 로 바꿔 컴포넌트에 넘긴다. 대상 type 의 `DELEGATED` render 함수는 props 계산만 남고 host 요소를 직접 만들지 않는다. 그리는 길은 RAC type 과 같은 하나다 (F4).
3. **파일 자리** — `packages/shared/src/components/<파일>.tsx`. 파일 이름은 Code 보기의 묶음 (`componentFiles.ts`) 과 같다 — Code 보기의 `@composition/components/Timeline` 과 소스의 `components/Timeline.tsx` 가 같은 이름이 된다. Code 보기의 모듈 이름과 생성 코드는 바꾸지 않는다 (사용자 결정 2).
   - 같은 이름의 파일이 이미 있는 대상 넷 (2026-12-05 실측): `Pagination.tsx` 는 catalog 밖 옛 컴포넌트 (`currentPage` · `onPageChange` — 공개 export) 라 새 컴포넌트로 바꾸는 일이 사용자 결정 6 이다. `Icon.tsx` (cascaderMenu · domBinding · delegatedDom.components · domRegistry 가 import) · `Toast.tsx` (Builder chrome 의 `feedback/Toast.tsx` · `uiStore.ts` 가 타입을 import) · `Field.tsx` (`DataField` 를 내보냄) 는 대상 가족 밖에서도 쓰인다 — 그 파일을 고치는 커밋은 밖의 사용처 시험을 같이 돌리고, 내보내는 이름을 줄이지 않는다.
4. **D1 예외** — 목록의 항목과 범위는 그대로다. 직접 적는 ARIA 의 자리만 동작 hook 한 곳으로 모인다. 규칙 문서와 대조 게이트의 파일 경로를 같이 고친다. RAC 가 해당 컴포넌트를 내면 예외를 지우고 RAC 것을 쓴다는 문구는 유지한다.
5. **범위와 순서** — F1 의 대상 전부. 작은 것부터 한다 (순서와 가족 묶음은 breakdown §5, 사용자 결정 4).
   - 1 묶음 (332 · 334 와 겹치지 않음): Timeline · Pagination · Rating · StepList · Nav · Resizable · 정적 leaf.
   - 2 묶음 (332 종결 뒤 — 2026-12-04 충족): Cascader · FilterBar · EventCalendar · FileUpload · Toast · Field.
   - 3 묶음: Gantt (334 Implemented 뒤) · Chart.
   - Pagination 은 버튼 연결을 slot 으로 바꾼다 (지금은 type 순서 — `catalog/runtime/catalogPreviewInteractions.ts` `paginationClick`). 문서 쪽 변경이 드는 유일한 대상이다 — 원본 template 의 이전 · 다음 버튼에 slot 값 (`previous` · `next`) 이 들어가므로 그 커밋에서 contract 를 한 번 올린다 (HC2). type 순서로 찾는 옛 길은 남기지 않는다 (옛 문서는 거절 — 변환 없음).
   - 쪽 번호 · 처음 · 끝 버튼은 행마다 반복되므로 (`paginationRows`) 고정 slot 이름 하나로는 어느 쪽을 눌렀는지 알 수 없다. 그 버튼의 slot 이름은 자기 key (`id` — 쪽 번호 · `first` · `last`, 원본 template 이 이미 적는 값) 에서 만든다: `page-<key>`. 이름은 문서에 쓰지 않고 runtime 의 props 계산이 record 의 `domSlot` (`compositionRoot.ts` · `racSlot.ts` `catalogDomSlot` — Preview DOM 이 읽는 값) 에 둔다. 대상은 Pagination 안 어디든 (frame 을 건너) 그 key 를 가진 ActionButton 이다 — 「Pages」 묶음 밖으로 옮겨도 이어진다. Pagination 은 보이는 쪽 창 (`catalogPageWindow` — `paginationRows` 와 같은 함수) 과 `first` · `last` 로 slot 표를 만들어 `Provider` 로 준다. 목록에 연결되지 않은 Pagination 은 지금처럼 쪽을 바꾸지 않는다 — slot 표는 `previous` · `next` · `DEFAULT_SLOT` 뿐이고 `page-*` 이름을 내지 않는다 (새 동작 없음) — 부모가 이름으로 값을 주고 자식이 자기 이름을 든다는 RAC slot 의 모양 그대로다. Pagination 의 Button slot 표는 `DEFAULT_SLOT` 을 둔다 (설치본 `useSlottedContext` 는 표에 기본 자리가 없으면 slot 없는 Button 에 「A slot prop is required」 를 던진다 — 사용자가 Pagination 안에 다른 버튼을 넣는 경우). 세부는 breakdown §5.
6. **부품을 노드로 바꾸지 않는다** — Step 의 표식 · Rating 의 별 · Toast 의 아이콘처럼 owner 가 그리는 장식은 그대로 owner 가 그린다. RAC 도 같은 모양이다 (render props 의 children 이 그린다). 문서의 노드 트리는 이 ADR 로 바뀌지 않는다.
7. **새 컴포넌트의 규칙** — 이 ADR 이 닫힌 뒤 추가하는 컴포넌트는 처음부터 1 의 다섯을 갖춘다. 정적 검사가 막는다 (breakdown §7).
8. **선행 ADR 과의 관계**
   - ADR-334 — 범위 무변경. 334 가 `Gantt` type · 루트 속성 · slot 표를 만들고, 이 ADR 의 Gantt Phase 가 그 위에서 구현을 컴포넌트로 옮긴다.
   - ADR-332 (Implemented 2026-12-04) — 대화상자 부품을 원본 노드로 옮기는 일은 332 의 것이었다. 이 ADR 의 2 묶음은 332 뒤의 코드에서 시작한다.
   - ADR-318 · 322 · 323 · 327 — D1 예외의 결정은 그대로다.
9. **완성도 기준 = React Spectrum 의 개념** (사용자 답 6) — 가족마다 아래 개념으로 표를 채우고, 빈칸이 없을 때 그 가족을 닫는다 (판정 방법은 breakdown §3.8). 구조를 옮기는 일과 빠진 것을 채우는 일을 같은 Phase 에서 한다. 기준 문서는 로컬 스냅샷 (`.claude/skills/react-aria/references/guides/` · `.claude/skills/react-spectrum/references/guides/`) 이고 설치본과 다르면 설치본이다.
   1. **Quality 의 세 원칙** (React Aria `guides/quality.md`)
      - **Accessibility** — role 과 이름 (보이는 라벨 또는 `aria-label`) · 키보드 · focus 관리 · 낭독 알림 · 보이는 focus ring · 대비 · 누르는 자리 크기 · 움직임 줄이기 설정.
      - **Internationalization** — 컴포넌트가 내는 문구의 번역 · 날짜 · 숫자 형식.
      - **Interactions** — press · hover · focus 가 마우스 · 터치 · 키보드에서 같은 동작이고 `data-pressed` · `data-hovered` · `data-focus-visible` 로 나간다.
   2. **개념 가이드** (해당하는 가족만) — Collections (정적 · 동적 항목 · 비동기 로딩 · 빈 상태) · Selection (단일 · 다중) · Forms (라벨 · 도움말 · 제출 · 검증) · Drag and drop · Customization (render props · Context · slot — Decision 1 과 같은 것).
   3. **S2 「Creating Custom Components」 의 지침** (S2 에 없는 컴포넌트를 S2 답게 만드는 법) — RAC 컴포넌트를 감싼다 (맨 `div` · `button` 이 아니라) · props 를 넘기고 `ref` 를 받는다 · focus ring · hover · focus · press 칠을 한 값에서 · disabled 칠 · forced colors · 치수는 토큰 · 글자는 요소마다 · press 축소 · 오버레이는 들어옴 · 나감 상태로 애니메이션. S2 의 style macro 는 쓰지 않는다 — 시각 값은 catalog rule 이 정본이고 (D3), 상태 칠은 rule 의 `paint` 조건 트리다.
   4. **저장소 고유** (React Spectrum 에 없는 것 — 기존 완료 기준 그대로) — Canvas 와 Preview 의 그림이 같다 · 다섯 표면 (Canvas · Preview · Publish · Design 패널 · Code 보기) · 데이터 연결과 When · Do.
   5. **기준 컴포넌트와의 대조** (사용자 답 7) — 가족마다 저장소에서 이미 완성된 가장 가까운 RAC · S2 기반 컴포넌트를 기준 컴포넌트로 둔다 (Rating ↔ Slider, StepList ↔ Tabs, Cascader ↔ Select · Menu, EventCalendar ↔ Calendar, Gantt ↔ Table … — 짝은 breakdown §3.9). 위 1 ~ 4 의 항목마다 기준 컴포넌트에서 같은 조작을 해 보고 결과가 같아야 한다 — 상태가 나가는 방식, Design 패널의 속성 배치, size 축의 치수, Code 보기의 코드 모양, When · Do 의 이름. 다르면 기준 컴포넌트 쪽에 맞춘다. 기준 컴포넌트 자신이 그 항목에서 안 되면 표에 적고 사용자에게 보고한다 (기준 쪽을 고칠지는 이 ADR 의 범위 밖).
   - **이미 뺀 것** — 사용자 결정으로 범위 밖인 항목은 표에 「제외」 로 적는다: 오른쪽에서 왼쪽 쓰기 (RTL — 사용자 결정 2026-11-24), 언어는 en · ko (React Aria 는 30 여 개).
   - **컴포넌트별 디자인 지침** — design-data 에 그 컴포넌트의 Anatomy · States · Behaviors 가 있으면 (StepList · Rating) 같이 대조한다. 나머지 대상은 design-data 에 없다.
   - **다른 라이브러리와의 기능 대조** (shadcn/ui · ReUI) 는 닫는 조건이 아니다 — 빠진 기능의 목록만 내고 넣을지는 항목마다 사용자가 정한다.

**위험 수용 근거** — 대안 C 는 HIGH 가 없지만 컴포넌트 경계와 Context 를 만들지 않아 문제 넷 중 둘 (부품 연결 · 그리는 길) 이 남는다. 사용자의 방향은 「근본적인 RAC 구조화」 다. 대안 A 의 HIGH (부품 층 · 배포 결과물 번들) 는 묶음마다 기준선 대조로 막을 수 있고 (G0 · G1 ~ G3 의 성능 · 번들 조건), 첫 Phase 가 가장 작은 Timeline 으로 한 컴포넌트의 순증을 실측한다. 같은 모양으로 컴포넌트를 나눠 내는 선례가 RAC · S2 · shadcn/ui 에 있다. 순수 모델이 이미 나뉘어 있어 (F6) Canvas 쪽 위험이 작다.

**기각 사유**

- **B**: 문제 넷 중 하나의 일부만 고친다. 사용자가 이 범위를 바로잡았다.
- **C**: ARIA 는 모이지만 컴포넌트가 없다. 부품 연결과 그리는 길이 그대로다.
- **D**: 기존 대상을 그대로 둔다 — 두 모양이 계속 같이 산다.

> 구현 상세: [335-composition-components-rac-anatomy-breakdown.md](../design/335-composition-components-rac-anatomy-breakdown.md)

### 사용자 결정 (8건)

> **답 (2026-12-07, Phase 0 자료를 보고 — breakdown §10 2차).** 1 = 넣지 않음 (S2 유래 40 파일은 범위 밖). 2 = hook 을 Code 보기에 드러내지 않음. 4 = 세 묶음 · 묶음 안 작은 것부터. 5 = 묶음마다 Preview · Publish 초기 JS +1 KB 이하 · catalog DOM runtime chunk (`delegatedDom.runtime` closure) +5 KB 이하 · 가족의 lazy chunk 는 변경 전보다 10 % 넘게 늘지 않음 (넘으면 멈추고 보고, 기준값 `b1fa9dbff` — Preview 198,904 · Publish 273,755 · runtime 588,499 / 574,937 B gzip). 7(a) = 낭독기는 접근성 트리 대조만 (VoiceOver 확인은 고르지 않음). 7(b) = forced colors · 움직임 줄이기를 닫는 조건에 넣는다 — 기준 컴포넌트가 안 되는 항목 (Slider 트랙의 forced colors) 도 같이 고친다. 7(c) · 7(d) 는 가족마다 그 묶음을 시작할 때 묻는다.
>
> **답 (2026-12-07, Phase 1 착수 전 — 1 묶음).** 6 = 옛 `components/Pagination.tsx` 를 새 Pagination 으로 바꾼다 (원본 파일 삭제는 그때 따로 승인). 7(c) = 1 묶음의 빈칸을 모두 채운다 — 새 prop 없이 닫는 조건인 것 (forced colors · 1 쪽 Previous disabled · Previous · Next 의 ko 문구 · Timeline 빈 목록 문구) 에 더해 Timeline 날짜를 사이트 언어 형식으로 (`time` 의 `datetime` 은 ISO 그대로) · Rating 별을 접근성 트리에서 뺌 (장식 SVG) · StepList 를 Tabs 처럼 Tab 정지 하나 + 화살표 이동 (D1 예외 목록에 더한다 — `ssot-d1-exceptions.md`) · Timeline 의 Code 보기에서 연결된 항목을 행 필드 연결로 (GridList 와 같이). 7(d) = breakdown §3.9 의 1 묶음 짝 그대로.

> **답 (2026-12-07, Phase 2 착수 전 — 2 묶음, [breakdown §기록 Phase 2](../design/335-composition-components-rac-anatomy-breakdown.md)).** 7(c) = Cascader 키 2 (검색 칸에서 ArrowDown 으로 결과 · Enter 로 고르기, 닫힌 버튼 ArrowDown 으로 열기) · EventCalendar 3 (편집 대화상자 이름을 날짜 형식으로 · ko 도구 막대 글자 · Code 보기의 연결 일정을 `items` + 행 필드로) · 기준도 안 되는 것 같이 (forced colors 의 secondary Button · 닫힌 picker 버튼 경계와 선택된 ToggleButton 표시 · ko 기본 문구). 일정 끌기의 키 대안은 넣지 않는다. 「미측정」 칸은 가족을 옮길 때 다시 재고, 「안 됨」 이 나오면 새 prop · D1 예외가 필요 없는 것은 채우고 필요한 것만 다시 묻는다. 7(d) = Field 의 기준은 LabeledValue (나머지는 §3.9 그대로).

> **답 (2026-12-07, Phase 3 착수 전 — 3 묶음, [breakdown §기록 Phase 3](../design/335-composition-components-rac-anatomy-breakdown.md)).** 3 = Chart 는 루트 경계 (Context · 상태 hook) 와 표식 선택 listbox hook 까지 — 축 · 범례 · 계열을 부품 노드로 나누지 않는다. 7(c) = Gantt 3 (행 순서 키 끌기 낭독의 행 이름 · ko 의 작업 열 머리글과 기간 단위 Select 이름 · 요약 행 이름의 날짜에서 시각 빼기) 과 기준 Table 의 ko 기본 이름을 같이 채운다. Chart 는 ko 기본 이름과 Home · End (처음 · 끝 표식) — Chart D1 예외의 키 목록을 넓힌다 (ADR-327 §6 · `ssot-d1-exceptions.md` · `adr327D1List`). 7(d) = Gantt ↔ Table · Chart ↔ ListBox (§3.9 그대로). 순서 = Gantt 먼저 (결정 4 「작은 것부터」).

1. **S2 유래 컴포넌트를 범위에 넣을지** (Phase 0 끝) — 권고: 이번 범위에 넣지 않는다. 사용자 원문은 「RAC 에 없어서 추가적으로 만든 컴퍼넌트들」 이고, S2 유래 (Avatar · Badge · StatusLight · Card · AvatarGroup · LabeledValue …) 도 RAC 에는 없다. 다만 그쪽은 S2 소스가 모양의 기준이고 대부분 RAC 컴포넌트를 얇게 감싼 것이다. `components/` 77 파일 중 해부를 쓰는 것이 7 뿐이라는 실측 (F7) 을 Phase 0 에서 「S2 소스는 Context 를 쓰는데 우리는 안 쓰는 파일」 목록으로 바꿔 보고한 뒤 정한다. 대안: 그 목록을 4 묶음으로 더한다.
2. **hook 을 Code 보기에 드러낼지** (Phase 0) — 권고: 드러내지 않는다. Code 보기의 어휘 · 모듈 · 생성 코드는 그대로다. 대안: `use<이름>State` 를 Code 보기의 import 어휘에 넣는다 — 코드 → 문서 round trip 이 그 hook 을 읽어야 한다.
3. **Chart 의 범위** (3 묶음 착수 전) — 권고: 루트 경계와 표식 선택 (listbox) 의 hook 까지. 축 · 범례 · 계열을 부품 컴포넌트로 나누는 일은 문서의 노드 트리가 바뀌므로 (6 번과 충돌) 이 ADR 에 넣지 않는다. 대안: Chart 를 이 ADR 에서 빼고 따로 다룬다.
4. **순서** (Phase 0) — 권고: Decision 5 의 세 묶음, 묶음 안에서는 작은 것부터 (Timeline 이 첫 시제품). 대안: 사용자가 자주 쓰는 것부터 (Gantt · Chart 먼저).
5. **배포 결과물의 번들 몫** (Phase 0 끝 · 묶음마다) — Phase 0 이 Preview · Publish 의 지금 값과 Timeline 하나의 순증을 재고, 묶음마다 절대값으로 정한다. Builder 번들은 값만 적는다 (사용자 답 3 — 절대 상한은 2026-12-04 에 없앴다).
6. **소스 파일 이동 · 삭제 · 교체** (각 Phase) — `catalog/runtime/*.components.tsx` 를 `components/` 로 옮긴 뒤 원본을 지우는 일은 그때마다 파일 이름을 들어 따로 승인받는다. 옛 `components/Pagination.tsx` (catalog 밖 · 공개 export) 를 새 Pagination 으로 바꾸는 일도 Phase 1 의 Pagination 착수 전에 따로 묻는다 — 권고: 바꾼다 (apps 의 import 0, 같은 이름이 둘이면 Code 보기의 `@composition/components/Pagination` 이 어느 것인지 갈린다). 대안: 옛 것을 다른 이름으로 남긴다.
7. **완성도 표의 판정과 빠진 기능** (Phase 0 끝 · 가족마다) — 기준은 React Spectrum 의 개념으로 정해졌다 (사용자 답 6). 남은 것: (a) 낭독기 확인을 어디까지 할지 — React Aria 는 VoiceOver · JAWS · NVDA · TalkBack 에서 시험한다. 권고: 접근성 트리 대조 + macOS VoiceOver 1 회. (b) forced colors · 움직임 줄이기를 닫는 조건에 넣을지 — 권고: 넣는다 (S2 지침에 있다). (c) 표에서 나온 빠진 기능과 D1 예외를 넓혀야 하는 키 동작을 가족마다 넣을지. (d) 가족별 기준 컴포넌트의 짝 (breakdown §3.9 는 제안이다). 빠진 기능이 새 prop 을 요구하면 문서 스키마가 바뀌므로 (HC2 · contract) 그 결정에 같이 묻는다.
8. **파일의 다시 내보내기** (확정 — 사용자 답 2026-12-05 「권장대로」) — 이 ADR 이 만드는 `components/<파일>.tsx` 는 Code 보기의 `@composition/components/<파일>` 과 같은 이름을 다시 내보낸다 (F8 — S2 `exports/<Component>.ts` 처럼 원본이 놓는 부품까지, `codeView/files/componentExports.ts` 의 `codeViewFileExports` 가 목록이다. S2 가 자기 이름만 내보내는 모듈 (`s2/Form` …) 은 자기 부품만). 생성된 페이지 코드의 import 가 실제 파일에서 풀린다.

## Risks

| ID  | 위험                                                                                                                                                                                                                                                                                                                                                          | 심각도 | 대응                                                                                                                                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | 배포 결과물이 무거워진다 — Context · render props 층이 Preview · Publish 의 바이트를 더한다 (`.github/workflows/deploy.yml` 의 크기 기록 · `apps/builder/scripts/adr209-bundle-closure.mjs` · `catalog/runtime/delegatedDom.runtime.ts` 는 `delegatedDom.ts` 가 정적으로 다시 내보낸다 — 어느 chunk 에 실리는지는 Phase 0 이 잰다 · `domRegistry.runtime.ts`) |  HIGH  | 컴포넌트는 lazy. Phase 0 이 한 컴포넌트의 순증을 재고 묶음마다 절대값 (G0 · G1 ~ G3). 초과는 사용자 결정 5                                                                                                                               |
| R2  | 부품 층이 늘어 행 수 많은 화면이 느려진다 — Gantt 막대 · EventCalendar 일정 (`catalog/runtime/tableTimelineColumn.components.tsx` · `useGanttScene.ts` · `eventCalendarTimeGrid.components.tsx` · `catalogTableController.ts` `subscribeTimelineView`)                                                                                                        |  HIGH  | Phase 0 에서 기준선, 묶음 끝에 같은 조건으로 대조 (G2 · G3). Gantt 는 334 HC3 의 두 조건 그대로                                                                                                                                          |
| R3  | 나가는 DOM 이 달라져 생성 CSS · D1 게이트가 어긋난다 — class · `data-*` · 요소 순서 (`packages/rendering/scripts/generate-css.ts` · `catalog/generated/componentRulesTable.ts` 의 `rootSelectors` · `adr318D1List.static.test.ts` · `adr322D1Static.static.test.ts`)                                                                                          |  HIGH  | 컴포넌트마다 변경 전 · 후 DOM 을 실제 브라우저에서 떠서 대조 (허용 차이는 목록으로). parity 하니스 · D1 게이트 4 (G1 ~ G3)                                                                                                               |
| R4  | 상태가 두 곳에 생긴다 — 컴포넌트의 상태 hook 과 Preview 세션의 실행 값 (`catalog/runtime/runtimeStateProps.ts` `catalogControlledProps` · `catalogPreviewSession.ts` · `tableState.ts`)                                                                                                                                                                       |  MED   | Preview · Publish 는 늘 controlled 로 넘긴다 (HC6) — 값은 지금 소유자 (record 실행 값 또는 세션) 에서 읽고 변경도 그쪽으로 보낸다. 상태 hook 의 내부 값은 controlled prop 이 없을 때만 쓰인다. 가족별 소유자 표는 Phase 0 (breakdown §4) |
| R5  | ADR-332 · 334 가 같은 파일을 고치는 중이다 (F11) — 이 문서의 실측과 착수 때의 코드가 다르다                                                                                                                                                                                                                                                                   |  MED   | 묶음을 시작할 때마다 그 묶음의 실측을 다시 한다 (breakdown §2 표 갱신). Gantt 는 334 가 닫힌 뒤 (332 는 닫혔다)                                                                                                                          |
| R6  | 대상이 넓어 중간에 두 모양이 같이 산다 — 일부만 옮긴 채 멈추면 대안 D 와 같아진다                                                                                                                                                                                                                                                                             |  MED   | 정적 검사가 남은 대상을 목록으로 든다 (줄어드는 방향만 허용). 묶음 단위로 닫는다                                                                                                                                                         |
| R7  | 순수 모델과 상태 hook 이 갈린다 — Canvas 는 모델을, DOM 은 hook 을 읽어 값이 달라진다                                                                                                                                                                                                                                                                         |  MED   | 상태 hook 은 계산을 갖지 않고 모델 함수를 부른다. 정적 검사 (breakdown §7) 와 parity 하니스                                                                                                                                              |
| R8  | 완성도 표가 낸 빈칸으로 범위가 커진다 — 가족마다 닫히지 않고 늘어진다                                                                                                                                                                                                                                                                                         |  MED   | 닫는 조건은 React Spectrum 의 개념과 저장소 고유 항목뿐이다. 다른 라이브러리와의 기능 대조는 목록만 내고 항목마다 사용자 결정 (사용자 결정 7). 가족 단위로 닫고 다음으로 간다                                                            |
| R9  | Pagination 원본이 바뀌어 그 전 contract 의 문서가 열리지 않는다 (`catalog/document/types.ts` `LIBRARY_CONTRACT_VERSION` · `catalogPreviewInteractions.ts` `paginationClick`)                                                                                                                                                                                  |  MED   | contract +1 한 번 (HC2) — 334 의 올림과 번호가 겹치지 않게 push 전 확인. 변환 코드 없음                                                                                                                                                  |
| R10 | 쪽 번호 버튼의 slot 이름 (`page-<key>`) 과 Pagination 이 준 slot 표가 어긋나면 설치본 RAC 가 「Invalid slot」 을 던진다 — 쪽 수가 바뀌는 순간 (`catalog/document/pageWindow.ts` `catalogPageWindow` · `resolution/resolver.ts` `paginationRows` · `catalogPreviewSession.ts` `pageOf`)                                                                        |  MED   | slot 표와 번호 행이 같은 함수 · 같은 값 (`pageOf(listId)` → `catalogPageWindow`) 에서 나온다. 표에 없는 key 의 버튼은 slot 을 내지 않는다 (`null` — context 를 읽지 않음). 쪽 수를 바꾸는 시험 (G1)                                      |

## Gates

| Gate | 시점         | 통과 조건                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 실패 시 대안                                                      |
| ---- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| G0   | Phase 0 끝   | (1) 대상 목록 · 실측 표 확정 (작업 트리 기준 재측정 — 가족마다 무엇이 lazy 인지 포함). (2) 시제품 Timeline — Decision 1 의 다섯을 갖추고, 변경 전 · 후 DOM 이 같고 (실제 브라우저 `outerHTML` — 허용 차이는 `useRenderProps` 가 내는 `data-rac=""` 하나), parity 통과. (3) 번들 — 일반 `vite build` 로 Preview · Publish 의 지금 값과 Timeline 의 순증 실측: 초기 JS 와 Timeline 을 그릴 때 더 받는 JS (상태 글자 chunk) 를 따로. 측정 스크립트가 lazy chunk 의 증가에 반응하는지 감도 대조 1 회 (chunk 를 키운 dist 사본에서 값이 오른다). Builder 는 값만 기록. (4) 정적 검사가 Timeline 을 통과시키고 나머지를 「남은 대상」 으로 든다. (5) 사용자 결정 1 · 2 · 4 · 5 · 7                                                                                | 시제품의 순증이 묶음 전체로 크다고 보이면 사용자 결정 5 로        |
| G1   | 1 묶음 끝    | 1 묶음 대상이 정적 검사 통과. 컴포넌트마다 변경 전 · 후 DOM 대조 (허용 차이 목록 — `data-rac`, Pagination 은 버튼의 `slot` 속성도) · `pnpm gate:g3-ratchet` 새 실패 0 · `adr318D1List.static.test.ts` 통과 · Pagination 의 버튼을 옮기거나 사이에 다른 버튼을 넣어도 쪽 이동이 동작 (Preview — 연결된 목록의 첫 행이 바뀐다: 250 행 · 20 행씩에서 3 쪽 = `Row 41`, 같은 목록의 다른 Pagination 도 같은 쪽을 표시) · 쪽 수가 바뀌어도 (Rows per page 20 → 50 · 목록 거르기로 쪽 0 · 1 개) 번호 · 처음 · 끝 버튼이 그 쪽으로 가고 render 오류 0 · slot 없는 Button 을 Pagination 안에 넣어도 render 오류 0 (`DEFAULT_SLOT`) · Pagination 커밋에서 contract +1 이고 그 전 contract 의 문서는 거절된다 (변환 없음). Preview · Publish 는 사용자 결정 5 의 값 안 | DOM 차이는 컴포넌트를 고친다. 번들 초과는 사용자 결정 5           |
| G2   | 2 묶음 끝    | 2 묶음 대상이 정적 검사 통과. DOM 대조 · parity · `adr322D1Static.static.test.ts` 통과. EventCalendar — 일정이 많은 달 (Phase 0 이 정한 불리한 문서: 하루에 겹친 일정 · 주 보기 전환 · 끌기) 에서 Phase 0 기준선보다 나빠지지 않음 (production 빌드 · 변경 전 · 후 교대 3 쌍). Preview · Publish 는 사용자 결정 5 의 값 안                                                                                                                                                                                                                                                                                                                                                                                                                                  | 느려진 부품은 층을 합친다 (부품 컴포넌트를 루트가 직접 그림)      |
| G3   | 3 묶음 끝    | Gantt · Chart 가 정적 검사 통과. Gantt — 334 HC3 의 두 조건 (폭 유지 이동 · 확대 100 회의 열 재투영 0 회 · 5,000 행 세로 스크롤 p95) 과 `adr323GanttParity.browser.test.ts`. Chart — `adr327D1List.static.test.ts` · 표식 선택의 키 동작 · Phase 0 기준선 (표식이 많은 문서 · 선택 · 범례 토글) 보다 나빠지지 않음 (HC5). Preview · Publish 는 사용자 결정 5 의 값 안                                                                                                                                                                                                                                                                                                                                                                                       | Gantt 의 막대 층은 scene 그리기를 유지하고 경계만 컴포넌트로 둔다 |
| G4   | 마지막 Phase | 「남은 대상」 0. `DELEGATED` 의 대상 type render 함수가 host 요소를 만들지 않음 (정적 검사). 규칙 문서 (`ssot-d1-exceptions.md` · `catalog-subparts.md`) 의 경로 갱신. Builder · Preview · Publish live — 대상 컴포넌트마다 놓기 · 값 바꾸기 · 키 조작 1 회. `pnpm codex:preflight` 통과                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | 남은 대상은 사유와 함께 사용자에게 보고                           |

- 완성도 (G0 ~ G3 공통): G0 은 대상 가족 전부의 완성도 표 초안 (breakdown §3.8) 을 낸다. G1 ~ G3 은 그 묶음 가족의 표에 빈칸이 없어야 통과다 — 채우지 않고 넘기는 항목은 사유와 함께 사용자가 확인한 것만이다. 표의 판정은 실제 Builder · Preview 에서 조작한 결과로 적는다 (코드만 읽고 채우지 않는다).
- 측정 조건 (G0 · G2 · G3 공통): production 빌드 · 사용자 Chrome 은 CPU throttle 4x 로 따로 적는다 · 보이는 탭 · 같은 문서로 변경 전 · 후를 교대로 잰다. DOM 대조의 기준은 변경 전 구현이 실제 브라우저에서 낸 DOM 이다 — 「같은 DOM」 은 그 입력에 대해서만 증명하므로, 컴포넌트마다 상태가 갈리는 입력 (disabled · 선택 · 빈 목록 · 방향) 을 fixture 에 넣는다 (목록은 breakdown §6).
- 게이트의 집행은 로컬 실행이고 결과를 run ledger (`pnpm agent:run`) 에 남긴다 — `pnpm gate:g3-ratchet` · 정적 검사 · D1 게이트 4 · 번들은 `adr209-bundle-closure.mjs` (`--entry preview.html` · `--entry publish/index.html`) 의 값을 사용자 결정 5 의 값과 견준다. 그 스크립트는 지금 entry 의 정적 closure 와 `--lazy` 표식 하나 (기본 `RechartsChart`) 의 chunk 만 더한다 (`:85` · `:182-193`) — 다른 lazy chunk 가 커져도 값이 그대로다. Phase 0 이 가족별 표식을 받도록 넓히고, 표식이 chunk 를 하나도 잡지 못하면 실패하게 한다 (breakdown §9). pre-push 가 자동으로 돌리는 것은 없다 (`.githooks/pre-push` 는 성능 ratchet 뿐이고 기본이 꺼져 있다).

### Live Exercise

2026-12-08, Playwright (Chrome channel · headless · 1600×1000 · CPU throttle 없음 — 사용자 Chrome 4x 아님), Builder dev `localhost:5173` (Phase 3 커밋 `3529b8bb1` 뒤 재시작), 스크립트 `apps/builder/scripts/adr335-g4-live.mjs` — 가족마다 새 프로젝트에 팔레트 원본을 놓는다.

- **Builder** — Canvas 가 놓은 원본의 상자를 그리고 (`canvas.boundsOf` — 17 가족 모두 0 아님), 값을 바꾼 뒤에도 그린다 (크기 prop 은 상자가 바뀜 — Pagination 381×32 → 442×40 · Illustration 96 → 160 · Gantt 385 → 393 높이).
- **Preview** (비교 모드의 `preview.html` iframe) — 루트가 그려지고, 같은 `setFields` 명령으로 값을 바꾸면 루트 DOM 이 바뀐다 (문서 delta) — 16 가족. FileUpload 는 `isDisabled` 로 `data-disabled` (켜진 FileUpload 의 키는 따로 — `showPreview` 는 파일이 없어 DOM 무변화).
- **Publish** (헤더 Preview 버튼이 여는 `publish/` 창) — 루트가 그려지고 Preview 에서 바뀐 루트 속성이 같다 (`data-size` · `data-orientation` · `data-variant` · `aria-valuenow` …, Rating 은 안쪽 input 값 3).
- **키 조작 (Preview iframe · Publish 창 둘 다, 같은 결과)** — Rating input 3 → 4, StepList 단계 이동 · Enter 로 현재 단계 바꿈, Nav · Gantt Tab · ↓ 로 링크 · 행 이동, Resizable separator ↓ 50 → 55 · Home 0 (축 밖 → 는 그대로), Cascader Enter 로 목록 열기 · Esc 로 닫고 여는 버튼에 focus, FilterBar Toolbar 화살표, EventCalendar Previous month Enter 로 November → October 2026, Toast Action → Dismiss → 닫힘, Chart listbox 표식 → · End · Home, FileUpload DropZone focus 유지, Pagination Tab 순서 Previous → 1 → Next (연결한 목록이 없어 Enter 로 넘길 쪽이 없다 — 쪽 넘김은 Phase 1 G1 과 `table-styles-height-live.mjs` 가 연결된 목록에서 쟀다). Builder 에는 키 단계가 없다. page error 0.
- 대상 표 (가족 · 상자 · 값 · 키): breakdown §기록 Phase 4.

## Consequences

### Positive

- 추가한 컴포넌트가 컴포넌트 하나로서 완성된다 — React Spectrum 의 개념 (Accessibility · Internationalization · Interactions · Collections · Selection · Forms …) 이 가족마다 표로 확인된다. RAC · S2 의 컴포넌트와 같은 기준이고, 저장소의 이미 완성된 컴포넌트와 같은 동작이다.
- 추가한 컴포넌트가 RAC · S2 와 같은 모양이 된다. 한 컴포넌트의 상태 · ARIA · 부품 연결이 파일 하나에서 읽힌다.
- 그리는 길이 하나가 된다 — record → props → 컴포넌트. 새 컴포넌트를 더할 때 runtime 에 조립 코드를 더하지 않는다.
- 직접 적는 ARIA 의 자리가 컴포넌트마다 hook 하나로 모인다. D1 예외의 범위를 지키는 자리가 한 곳이 된다.
- 부품이 Context 로 이어져 옮기거나 빼도 나머지가 동작한다 (Pagination).
- Code 보기의 파일 이름과 소스의 파일 이름이 같아진다.

### Negative

- 대상이 15 가족으로 넓다. 끝날 때까지 두 모양이 같이 산다 (R6).
- 배포 결과물 (Preview · Publish) 에 Context · render props 층의 바이트가 더해진다 — 묶음마다 재고 정한다 (R1).
- D1 게이트 · 규칙 문서 · 회귀 테스트가 구현 파일 경로를 읽는다 — 파일이 옮겨질 때 같이 고친다.
- 완성도 표가 빈칸을 얼마나 낼지 아직 모른다. 가족마다 일이 구조 이동보다 커질 수 있다 (R8).
- D1 예외 목록은 줄지 않는다. RAC 에 없는 컴포넌트의 ARIA 는 여전히 composition 이 적는다.
- ADR-334 가 닫히기 전에는 Gantt 를 할 수 없다 (332 는 닫혔다).
- Pagination 을 옮기는 커밋에서 contract 가 한 번 오른다 — 그 전 문서는 열리지 않는다 (변환 없음).
