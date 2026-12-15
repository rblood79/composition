# ADR-343: 관계 읽기 — 관련 항목 목록 · 기간 있는 관계 · 관련 행 집계 · 한계 표시

## Status

Implemented — 2026-12-14 (Accepted 2026-12-13 · 사용자 `/execute-adr 343` — Phase 0 ~ 6, G0 ~ G6 · 사용자 결정 12 건 중 11 건 권장안 (10 은 구현 없음) + Phase 2 후속 「API 묶음 요청」 은 사용자가 이번에 넣기로 함 · contract 103 그대로 (새 필드는 모두 선택 키 — 올리기로 한 계획은 하지 않았다) · 승격은 이 실행 범위의 종결) · [리뷰 Round 2](../reviews/343.md) pending 0 · HIGH 전부 fixed — 판독은 phase 당 1 + 수리 검증 1 로 닫음, 실행자 선언). 선행 ADR-341 · 342 는 Implemented (`5877927b94` · `f142de26cd`) — 이름 대조 (`compareOptionOrder` · `asOfParam` · `asOfNowValue` · `periodTimeZone` · `serverTimePath` · `oneOfLimit` · `arrivedRows`) 전부 코드에 있음.

> **[ADR-347](../347-reference-key-uniqueness-limit-unit-compatibility.md) 이 결정 6 · 8 에 판정을 더했다 (2026-12-16)** — 부모 key 가 그 표의 받은 행 둘 이상의 것이면 관련 행 집계 · 관련 목록 · 참조하는 행 수를 비운다 (어느 부모에도 세지 않는다). 한계는 값과 비교 단계의 단위가 다르면 (고정 · 짝 단위 — 환산 없음) 등급 「확인 불가」 다.

작성: Proposed — 2026-12-12

- 사용자 요청: ADR 작성 (2026-12-12) — 원문 「멀티agent로 모든 ADR부터 동시 작성해」
- 방향을 정한 사용자 원문 (같은 날):
  - 「온톨로지 개념으로 현재 프로젝트에 도입 가능 한가」
  - 「ai를 사용하지 못하는 폐쇠망 환경 일수도있다」
  - 「빌더는 주로 기업 물류, 엔진구조, 전투기 기체의 부품, 엔진 수명 관리등 , 산업 전반적인 엔터프라이즈 급 을 대상으로 하고있다」
  - 「그런기준이라면 table 컴퍼넌트도 수정이 같이 되어야하지않나」
- 분리 confirm: 메인이 「A (필드 정의) · B (계층과 대량 조회) · C (관계) 를 각각 ADR 하나씩, D (가져오기 추론 · 표 단위 동작) 는 방향만, 권한 · 인증은 별도 주제」 구성을 제안했고 사용자가 위 요청으로 답했다. 이 요청이 분리 (결정 지점 1번) 의 confirm 이다. 이 문서는 C 다. A = ADR-341 (데이터 필드 의미 정의), B = ADR-342 (계층과 대량 조회 계약) 는 같은 날 따로 작성되며, 여기서는 그 둘의 소유 항목을 이름으로만 인용한다.
- fork 점검 4 질문:
  1. **base / 응용**: [ADR-341](341-data-field-semantics-title-choice-format.md) 이 base (필드 정의 schema) 이고 이 ADR 은 응용이다 — 341 의 `tone` · `options` · `numberFormat` · `aggregate` · `titleField` 를 읽기만 한다. 코드 쪽 base 는 [ADR-284](284-data-view-filter-sort-group-query.md) Decision 4 (참조 필드와 필드 id 경로) · [ADR-338](338-reference-field-path-read.md) (참조 한 단계 읽기) · [ADR-291](291-data-query-vocabulary-computed-fields.md) (id 있는 읽기 전용 파생 필드) 다.
  2. **schema 직교성**: [ADR-342](342-hierarchy-totals-lazy-children-spring-query-presets.md) (표 상태 · endpoint 선언) 와 직교다 — 이 ADR 은 collection 의 관계 · 파생 필드와 보기 조건 값만 바꾼다. ADR-341 과는 같은 타입 (`CatalogDataField` · `CollectionEntry`) 의 다른 키를 쓴다 (341: `titleField` · `options` · `numberFormat` · `aggregate` · `role` · `visibility` / 343: `reference.inverseLabel` · `rollup` · `limit` · `limitPart` · `periods`). 겹치는 키 0.
  3. **선행 전제 reverse 검증**: 의존 방향은 343 → 341 (읽기) · 343 → 342 (필요한 요청 항목만 선언, 형식은 342 소유) 이고 반전이 없다. 코드에서도 보기는 이미 규칙 값 어휘에 의존한다 (`catalog/runtime/viewQuery.ts:15` 가 `interactions/valueRef` 를 import). 선행 ADR 의 결정 가운데 **유지** 하는 것: 338 「범위 밖 — 다중 참조 · 계산 식에서 참조 읽기」, 291 Decision 2 (계산 식은 같은 행), 284 Decision 10 (자유 식 · DSL 배제), 보기에서 `!event` · `!item` 은 깨진 조건. **넓히거나 뒤집는** 것은 넷이다 — 참조 열 합계 (338 live 가 확인한 동작) 의 합 · 평균 막기 (사용자 결정 7), 비교 어휘 (284 Decision 2 · [ADR-320](320-filter-bar-runtime-condition-builder.md) HC5) 에 `withinNext` 추가와 `withinLast` 의 달 · 해 계산 (사용자 결정 5), 상대 날짜 토큰이 풀리는 자리 (320 사용자 결정 7 — 지금은 필터 트리뿐) 를 바인딩 보기로 넓힘. 마지막 것은 토큰의 뜻 (값의 닫힌 목록) 을 바꾸지 않는다.
  4. 위 세 답을 이 절에 적은 뒤 리뷰에 들어간다.

> Round 1 판독 (codex, 2026-12-12) 반영 — HIGH 3 · MEDIUM 1 수리:
>
> - h1 가장 급한 등급: 집계 입력에 한계 파생 필드를 닫힌 표로 열고 (등급 · 사용률 · 잔여 × 집계 종류), 선택지의 최소 · 최대를 ADR-341 의 `compareOptionOrder` 로 판정, 파생의 파생 순환 거절 — 결정 6 · 8, breakdown §3.2 · Phase 4 · 5.
> - h2 같은 날 만료: 기준 시각을 읽는 기간 조건 · 「현재 유효 행만」 의 결과 키에 기준 순간 (ms) — 날짜 키는 날짜만 읽는 조건에만 — 결정 5, breakdown Phase 3 · §6.
> - h3 종료일 포함 겹침: 기간 끝을 반열림 순간으로 한 번 바꾼 뒤 `validAt` 과 겹침이 같은 `scheduleSpanOverlaps` 를 읽는다 — 결정 4, breakdown §3.1.
> - m4 한계 = 바닥: 상수 한계 ≤ 바닥 거절, 행에서 읽은 한계가 계산 불가면 등급 「확인 불가」 와 사유 칸 — 결정 8 · 사용자 결정 11, breakdown §3.2.
> - 342 h5 짝 수리: `periods[].asOfServer` 기간의 맨 위 「그리고」 `validAt` 하나만 `suffix` 기준 시각 인자를 채우고, 나머지 기간 조건은 미전송 경고 `PERIOD` · 전량 로드 · 로컬 판정 · 상한 초과 거절. `body` 항목 모양을 이 ADR 이 정한다 — 결정 4 · 사용자 결정 12.
>
> [Round 2 판독](../reviews/343.md) (codex, 2026-12-12) 반영 — HIGH 2 수리:
>
> - h1 참조를 지나는 집계 순환: 순환 검사를 (collection, 필드 id) 노드의 그래프 하나로 넓혀 참조 경계에서 멈추지 않는다 — 경로 한계가 읽는 대상의 계산 필드 정의까지 따라간다. 「참조 한 단계에서 끊긴다」 를 지웠다. 평가 순서도 같은 그래프 — 결정 6 · 9, breakdown §3.2 · Phase 4 · 5, G4 · G5 반례.
> - h2 `body` 기간 조회의 시간대: 기간 항목에 `timeZone` (세션 시간대 — 로컬 판정과 같은 값), endpoint 선언 `periodTimeZone` 이 있을 때만 `body` 로 보낸다. `suffix` 인자는 시간대 없이 뜻이 하나인 값만 — 기간 선언 `dateOnly` 면 보는 사람의 지역 날짜, 아니면 「현재」 · 시각 (절대 순간) 만. 그 밖은 `PERIOD` + 로컬 — 결정 4 · 5 · 사용자 결정 12, breakdown §3 · §3.1 · Phase 3 · §7, G3 반례.
>
> 수리 검증: Round 2 의 두 HIGH 는 fixed, pending 0 — 실행자가 닫음 (2026-12-13).
>
> **Phase 0 닫힘 (2026-12-13, `/execute-adr 343`)**: 목록 대조 (§2a ~ §2f — 정정은 breakdown §9) · 지금 사실 F9 · F10 · F17 을 `it.fails` 로 고정 (`adr343Phase0Facts.test.ts`) · HC3 대조군 (`adr343Rollup.bench.test.ts` — 부모 1,000 × 자식 10,000, 부모 행 교체 p95 0.139 ms). 설계를 바꾼 사실은 둘이다 — 바깥 항목은 스택이 없고 가장 가까운 한 단계 (`ownedRow`) 이며 `breadcrumbPageItems.ts` 는 쓰지 않는다 · 보기 조건 값의 문서 검증은 `!` 접두를 종류 구별 없이 통과시킨다 (`validation.ts:1003 · 1712 · 1740`). 다음: Phase 1.
>
> **Phase 1 닫힘 (2026-12-13)**: 보기 조건 값이 `!params.<이름>` (경로 값 — Preview 는 세션 경로, Canvas 는 상세 페이지의 표본 항목) 과 `!row.<필드 id>` (가장 가까운 반복 행 · 없으면 상세 페이지 항목) 를 읽는다 — 사용자 결정 2 = 권장안. 규칙 값은 `!params` 를 풀고 `!row` 는 읽지 않는다. 단위 7 · 원복 RED 2 · live 5/5 (`apps/builder/scripts/adr343-live.mjs`). 상세: breakdown §9. 다음: Phase 2.
>
> **Phase 2 닫힘 (2026-12-13)**: 「관련 항목」 — 표 연결 선택지에 「관련 항목」 묶음이 나오고 (바깥 항목의 collection 을 가리키는 참조 필드마다 한 줄, 역방향 이름 = `reference.inverseLabel` → 참조하는 표 이름 → 「표 이름 · 필드 라벨」), 하나를 고르면 연결과 조건 `<참조 필드> = !row.<key 필드>` 가 한 명령 (Undo 한 번) 으로 걸린다 — 사용자 결정 1 = 권장안 (관계 행을 건너 읽고 배열은 조건으로). 반복 행의 관련 목록은 자식 표를 참조 값 색인으로 한 번 읽는다 (100 행 × 1,000 부품: 판정 100,000 → 3,000 미만). 참조는 한 칸 한 값 — 중첩 필드의 참조는 `REFERENCE_NESTED` 로 거절. 단위 10 (builder 5 · shared 5) · 원복 RED 3 · live 9/9 (Phase 1 + 2). **미구현 (Phase 2 후속)**: API collection 위의 반복 행 관련 목록은 행마다 자기 요청이다 — `oneOf` key 묶음 한 번 요청 (breakdown Phase 2 의 `catalogPreviewSession` 항목) 은 만들지 않았다. 상세: breakdown §9.
>
> **Phase 3 닫힘 (2026-12-13)**: 기간 — 컬렉션에 `periods` (시작 · 종료 두 필드 = 한 기간 `[시작, 종료)`, `endIncluded` · `dateOnly` · `asOfServer`) 를 선언하고, 목록의 「현재 유효만」 (`validAt` · 기준일을 날짜 · 변수 · 경로 값 · 바깥 항목 필드로) 과 `overlaps` 를 조건으로 건다. 두 조건은 한 판정 (`scheduleSpanOverlaps`) 이다. `withinNext` 를 넣고 달 · 해는 달력으로 센다 (`withinLast` 도 같음 — 달 · 해에서 결과가 며칠 달라진다). 보기는 한 시계 (세션 기준 시각 — 진입 · 다시 읽기 · 날짜 넘김) 를 쓰고 결과 키에 읽는 단위 (날짜 · 기준 순간) 가 들어가 Phase 0 의 F9 (`@today` 글자 비교) · F10 (날짜가 넘어가도 같은 결과) 이 고쳐졌다. 서버로는 `body` 에 기간 항목 + `timeZone` (endpoint 의 `periodTimeZone` 선언이 있을 때만), `suffix` 에 `asOfServer` 기간의 맨 위 `validAt` 하나만 기준 시각 인자로 — 나머지는 `PERIOD` 경고 + 전량 로드 + 여기서 판정. 사용자 결정 3 · 4 · 5 · 12 = 권장안. 단위 (shared 42 · builder 8) · 원복 RED 7 · live 15/15. **미구현 (Phase 3 후속)**: 필터 바의 기간 필드 · 일정 요소 역할 기본값 패널 · 서버 시각 보정 (`serverTimePath`) · 수식 `today()` 의 세션 기준 시각 (`computeCells.ts` · `instance.ts` 는 지금처럼 기기 시계). 상세: breakdown §9.
>
> **Phase 4 닫힘 (2026-12-13)**: 관련 행 집계 — 필드에 `rollup` (`from` = 자식 표의 참조 필드, `fn` = 개수 · 합계 · 평균 · 중앙값 · 최소 · 최대 · 서로 다른 값 수 · 첫 값 · 마지막 값, 선택 `field` · `orderBy` · `where` · `period`) 를 선언하면 셀이 행을 읽는 단계에서 계산된다 (`withRollupCells` — 저장 · 가져오기 · 내보내기 · 편집 대상이 아님, 수식과 같은 「파생 필드」 한 판정 `isDerivedField`). 자식 행은 참조 값으로 한 번 묶고 (표당 한 번 훑음) 조건 · 기간은 보기 평가기, 접기는 `viewAggregateOf` 를 쓴다. 자식 표가 아직 다 오지 않았으면 센 척하지 않고 칸을 비운다. 참조를 건너 읽은 값의 합 · 평균 · 중앙값은 계산하지 않고 비운다 (사용자 결정 7, 참조 셀 = `crossed` 거절) · 수식이 참조 너머를 읽는 것은 열지 않는다 (결정 6). 커밋 때 대상 · 참조 · 필드 · 기간 · 집계 속 집계 (`ROLLUP_OF_ROLLUP`) 를 검사한다 (`validateDerivedFields`). Data 패널 열 편집기에 「관련 행」 구획 (켜기 · 어느 표의 어느 참조 · 집계 · 입력 필드 · 현재 유효만). 사용자 결정 6 · 7 · 8 = 권장안. 단위 (shared 19 · builder 10) · 원복 RED 4 · HC3 증가분 p95 1.34 / 1.40 ms (게이트 16 ms) · live 18/18. **미구현 (Phase 4 후속)**: 열 편집기의 `where` · 정렬 입력 (문서 · 명령은 받음) · 결정 8 의 「참고」 표지 · 서버가 준 행 (`arrivedRows`) 에 집계 적용 · Chart `budgetAggregate` 의 참조 값 합 · 표를 넘는 `DERIVED_CYCLE` 그래프 (집계 속 집계를 거절하므로 지금 닿는 순환이 없음 — Phase 5 의 한계 간선에서 만듦). 상세: breakdown §9.
>
> **Phase 5 닫힘 (2026-12-13)**: 한계 — 숫자 필드에 `limit` (`max` · 선택 `min` · `warn` · `action` 단계 (값 또는 구간 비율) · `direction` 누적 / 잔여) 를 선언하면 그 필드를 읽는 Meter · ProgressBar 가 최대 · 최소 (Meter 는 색까지) 를 데이터에서 읽는다. 한계 값은 숫자이거나 필드 id 경로 (`[자기 필드]` · `[참조 필드, 대상 필드]` — 모델마다 다른 수명). 등급 · 잔여 · 사용률은 `limitPart` 파생 필드 (`isDerivedField` 한 판정에 합류 — 저장 · 가져오기 · 내보내기 · 편집 대상 아님) 이고 등급은 다섯 값 (`normal · warn · action · unknown · over`, 사용자 결정 11 = 「확인 불가」 등급) 의 선택지를 필드가 직접 갖는다 (`limitLevelOptions`). 읽을 수 없거나 천장이 바닥 이하면 정상으로 보이지 않고 `unknown`. 셀 순서 = 참조 → 집계 → 한계 → 수식, 집계는 자식의 등급 · 사용률 · 잔여를 닫힌 표로만 접는다 (등급: 최소 · 최대 · 서로 다른 값 수 · 첫 값 · 마지막 값, 선택지 순서로 판정 — [warn, over] → over). 값 → 한계 · 집계 입력 · 정렬 · 조건 · 기간의 간선으로 (컬렉션, 필드 id) 그래프를 세워 `DERIVED_CYCLE` (경로 표시) · `LIMIT_PATH_INVALID` · `ROLLUP_LIMIT_FN` · `ROLLUP_OF_ROLLUP` 을 거절한다. Data 패널 열 편집기에 「Limit」 구획 (켜기 · 천장 · 바닥 · 방향 · 주의 · 조치 단계 · 「등급 필드 만들기」 = 등급 + 선택한 잔여 · 사용률 필드를 명령 한 번에) 과 집계 편집기의 닫힌 접기 표 · `where` 한 줄 · 정렬. 사용자 결정 9 (Meter 막대에 단계 눈금을 그리지 않음) · 11 = 권장안. 단위 (shared 66 + 2 · builder 19) · 원복 RED 12 (핵심 8 + 요소 4) · live Chrome 23/23 (패널에서 한계 켜기 → 등급 · 사용률 필드 만들기 → Preview 의 목록 셀 `level=Caution` · `level=Action needed` · Meter `max=120` · 색 notice / negative). **기록할 차이**: 중단점 `tones` 키는 만들지 않았다 (선택지가 톤을 가짐) · 수식 간선은 식 엔진이 로드된 뒤에만 그래프에 들어간다 (미로드 수식은 잎) · 집계의 `serverFirst` (API 가 채운 컬렉션은 서버 값이 이긴다) 는 집계만 연결 — 한계 셀 · `arrivedRows` 는 후속. **미구현 (Phase 5 후속)**: Chart 「한계에서 채우기」 (`bands` 의 gauge 구간 의미를 먼저 정해야 함) · Chart 의 참조 값 합 거절은 단위로만 (사용자가 직접 고른 `sum` 은 허용) · Canvas 의 Meter 는 live 미확인 (같은 resolver 를 읽음) · HC3 미측정. 상세: breakdown §9.
>
> **Phase 6 닫힘 · Implemented (2026-12-14)**: Code 보기 — 경로 값 (`!params` → `useParams()`) · 바깥 항목 값 (`!row` → 항목을 받는 보기 함수) · 기간 (`validAt` · `overlaps`) · 상대 날짜 (`withinNext` · `withinLast` — 단위 포함) · 집계 필드 (`derived` 열 — 아홉 접기 · `where` · `period` · `orderBy`, 선택지 필드의 최소 · 최대는 선택지 순서 `byOrder`) · 한계 파생 (`limitOf(...).level · remaining · ratio`) · Meter · ProgressBar 는 한계에서 최소 · 최대 · 색을 받는 spread (`meterLimit` · `progressLimit` — 직접 쓴 prop 이 이김) 가 Builder 와 같은 값으로 생성된다 (셀 단계 순서 = 집계 · 한계 → 수식). 이 형태를 읽는 inverse 는 없어 고쳐 적용하면 `outsideVocabulary` 로 거절되고 `fieldCoverage` 의 네 키는 `notInCode` 에서 실제 자리로 바뀌었다 (새 도우미 이름은 기존 `filter` · `token` 처럼 가상 모듈 `@composition/code`). 결정 8 의 「참고」 표지 — 저작 표면에는 항상 (Data 패널 열 머리글 · 필드 피커 항목), API 컬렉션 (`useMockData: false`) 의 집계 · 한계 파생 값은 실행 화면의 Table 열 머리글 글자에 「참고」 (`referenceMark: false` 로 끔, 열 편집기 스위치). Phase 2 후속 「API 묶음 요청」 (사용자 결정): API 표의 반복 행 관련 목록이 바깥 행들의 key 를 `<필드> oneOf [key…]` 한 요청으로 묶고 (`oneOfLimit` 크기로 잘라 병렬, 조각 하나라도 실패하면 모든 목록이 값 없음 · 쪽 · 합계를 선언하지 않은 endpoint 와 못 싣는 형식은 행마다 요청으로) 응답은 각 행 보기 조건으로 다시 걸러 나눈다. 판독 1 + 수리 검증: HIGH 2 (한계 셀 캐시가 식 엔진 로드 전 답을 유지 · 쪽을 선언하지 않은 endpoint 의 묶음 응답이 잘림) · MEDIUM 2 (자정 뒤 as-of 응답 재요청 · Code 보기 선택지 순서 / 셀 단계 순서) · LOW 1 (배열 셀 분배) 모두 실패 테스트부터 수리. 원복 RED 합계 — 한계 12 · 표지 7 · Code 보기 11 · 묶음 10 (살아남은 1 은 앞선 검사와 겹치는 이중 방어). 상세: breakdown §9.

> **Round 3 수리 검증 (2026-12-14)** — [Round 4](../reviews/343.md)에서 HIGH 9건 · MEDIUM 5건의 반례를 재확인했다. 참조 키 분리와 묶음 응답의 일괄 표시, 기간 조건 입력·전량 조회, 집계 조건·선택지·캐시, 파생 한계 계산 순서, 요청과 Code 보기의 파생 필드 판정을 수리했다. pending 0.

## Context

### 도메인

- **D1**: 바꾸지 않는다. 목록 · Meter · ProgressBar 의 DOM · ARIA 는 RAC 그대로다.
- **D2**: 데이터 층 (collection 정의 · 보기 조건) 은 composition 확장이다 (`d2Provenance.ts` 의 `dataBinding: "composition"`). 요소 prop 은 새로 만들지 않는다 — Meter 의 `value` · `minValue` · `maxValue` · `variant` 는 설치된 S2 의 것이고 (`apps/builder/node_modules/@react-spectrum/s2/dist/types/src/Meter.d.ts:13` — `'informative' | 'positive' | 'notice' | 'negative'`), 이 ADR 은 그 값을 필드 정의에서 채울 뿐이다.
- **D3**: 색은 catalog rule 의 Meter `variant` 칠을 읽는다. 새 rule · 새 부품이 없다.
- **대칭**: Canvas · Preview · Publish 가 같은 행 읽기 함수 (`catalogBoundRows`) 와 같은 평가기를 지난다 (`collections/view/__tests__/oneEvaluator.static.test.ts`). Canvas 가 경로 param 대신 표본을 쓰는 것은 기존과 같은 설계된 비대칭이다 (`.claude/rules/data-interaction.md` §5).

### 문제

대상 고객의 화면 (엔진 → 장착 부품 → 부품별 수명 한계, 문서 머리 → 줄) 은 「한 항목과 그 항목에 달린 것」 을 읽는다. 지금은 그 읽기가 요소마다 손으로 조립되거나 아예 되지 않는다.

| 하려는 것                                                    | 지금                                                                                      |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| 엔진 상세 페이지에 「이 엔진에 달린 부품」 목록              | 개수만 된다. 목록은 조건 값에 「이 페이지의 항목」 을 적을 수 없어 못 만든다              |
| 「지금 장착된 것만」 · 「기준일에 유효한 것」                | 시작 · 종료 두 필드를 묶는 선언이 없고, 필드 둘에 걸친 조건을 화면마다 직접 조립해야 한다 |
| 엔진 행에 「부품 수」 · 「가장 급한 한계」 · 「최신 계측값」 | 계산 필드는 같은 행만 읽는다. 다른 표의 행을 모으는 필드가 없다                           |
| 사용 시간 대비 한계를 막대와 색 등급으로                     | Meter 는 색 넷을 요소에서 직접 고른다. 값에 따라 바뀌지 않고 행마다 다르게 할 수도 없다   |
| 장착 이력처럼 속성을 가진 다대다                             | 배열 참조는 대상 행을 찾지 못한다. 중간 표를 건너 읽는 흐름이 없다                        |

### 코드 사실 (2026-12-12 조사, HEAD `e0254b4ad8` — 줄 번호는 Phase 0 에서 다시 맞춘다)

경로는 `packages/shared/src/` 기준이다 (다른 패키지는 전체 경로).

| #   | 사실                                                                                                                                                                                                                                                                                                     | 위치                                                                                                                                                                                   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | 보기 조건 값은 리터럴 · 리터럴 목록 · `!var` 만 풀린다. 다른 참조는 건너뛰어 깨진 조건이 된다.                                                                                                                                                                                                           | `catalog/runtime/viewQuery.ts:183-186` · `catalog/document/types.ts:919-942`                                                                                                           |
| F2  | 경로 param 은 `binding.key` 와 `{{ }}` 템플릿에서만 풀린다. 보기가 받는 상태 소스는 이미 `params` 를 들고 있다 — 읽지 않을 뿐이다. 경로가 바뀌면 `params` 를 읽는 key 바인딩과 주소 읽는 노드만 다시 읽는다.                                                                                             | `catalog/runtime/stateTemplate.ts:112 · 299-331` · `catalog/runtime/compositionRoot.ts:3099-3105 · 3990-4026`                                                                          |
| F3  | 바깥 행 (반복 행 · 한 항목 바인딩의 항목) 은 resolver 만 안다. 그 행의 필드를 읽는 자리는 `binding.key` 의 `{field}` 템플릿 하나다. 행 감싸개의 인자에는 바깥 행이 없다.                                                                                                                                 | `catalog/resolution/resolver.ts:3932-3955` · `catalog/runtime/compositionRoot.ts:2739-2757`                                                                                            |
| F4  | 역방향은 개수뿐이다. 「참조하는 행 수」 가 참조하는 표를 참조 필드로 묶은 공유 보기를 만들고, 행마다 Text 가 `key: {key 필드}` 로 그 묶음 하나를 읽는다. 이 표를 가리키는 참조 필드를 찾는 계산은 패널에 이미 있다.                                                                                      | `apps/builder/src/builder/catalogRuntime/viewAuthoring.ts:2282-2338` · `apps/builder/src/builder/panels/properties/catalog/CatalogFilterSection.tsx:1130-1143 · 1182-1206`             |
| F5  | 대상 행은 참조 값의 `String(value)` 로 찾는다 — 배열 값은 대상이 없다. 반대로 배열 칸에 대한 조건 (`containsAny` · `containsAll` · 칸이 배열이면 원소 하나라도 일치) 은 이미 된다.                                                                                                                       | `collections/view/evaluate.ts:189-209 · 249-261` · `collections/view/comparison.ts:569-588`                                                                                            |
| F6  | 참조 셀 (ADR-338) 은 대상의 값 필드를 평면 key `<열>.<대상 필드>` 로 행 사본에 쓴다. 대상의 key 필드와 대상 안의 참조 열은 빠진다 (한 단계). 대상 자신의 계산 셀은 들어온다. 셀의 필드에는 `id` 가 없다.                                                                                                 | `collections/referenceCells.ts:30-38 · 84-90` · `collections/view/evaluate.ts:171-174`                                                                                                 |
| F7  | 계산 식은 같은 schema 의 필드 id 만 읽는다. 함수 어휘는 설치된 json-formula 의 표로 닫혀 있고 다른 표의 행을 주는 함수가 없다.                                                                                                                                                                           | `collections/formula/validate.ts:70-76` · `collections/formula/allowed.ts:1-6`                                                                                                         |
| F8  | 기간을 읽는 기존 함수는 일정 컴포넌트용이다. 빈 끝을 「기본 길이 (하루 · 한 칸)」 로 읽고 빈 시작은 거절한다 — 「빈 종료 = 열림」 과 뜻이 다르다. 겹침 판정 (반열림) 과 날짜 글자 → 순간 읽기는 그대로 쓸 수 있다. 시작 · 끝의 짝은 요소의 역할 (`fieldMap`) 로만 선언된다.                              | `collections/scheduleSpan.ts:63-96 · 186-247 · 253-260` · `collections/dateAxisRoles.ts:29-58`                                                                                         |
| F9  | 상대 날짜 토큰 (`@today` 등 일곱) 은 필터 트리가 행의 조건이 되는 한 곳에서만 풀린다. 바인딩의 보기에 적으면 글자 그대로 비교된다.                                                                                                                                                                       | `catalog/runtime/filterRelativeDates.ts:22-30 · 221-236` · `catalog/runtime/filterScopeSession.ts:374-386 · 536`                                                                       |
| F10 | 「오늘」 을 정하는 시계가 셋이고 서로 다르다. 보기의 `withinLast` 와 계산 식의 `today()` 는 UTC 날짜, 상대 날짜 토큰은 보는 사람의 지역 날짜다 (서울 오전 8 시에 하루 차이). 바인딩 보기 실행은 `today` 를 넘기지 않고 결과 memo 의 키에도 날짜가 없다 — 날짜가 넘어가도 행이 바뀌기 전에는 같은 결과다. | `collections/view/comparison.ts:650` · `collections/formula/computeCells.ts:130` · `catalog/runtime/filterRelativeDates.ts:64-67` · `catalog/runtime/dataBinding.ts:807-812 · 829-838` |
| F11 | 날짜 비교에 앞쪽 방향 (「앞으로 N 일 안」) 이 없다. `withinLast` 는 오늘에서 뒤로만 세고 달 · 해를 30 · 365 일로 센다. 필드끼리 비교하는 조건은 없다 (값은 리터럴 · 참조뿐).                                                                                                                             | `collections/view/comparison.ts:551 · 647-657` · `catalog/document/types.ts:919-930`                                                                                                   |
| F12 | Meter 는 `variant` 넷을 요소에서 고른다. 임계 선언이 없다. ProgressBar 에는 `variant` 가 없다 (S2 타입에도 없다). 행 값 연결 허용표에 Meter 가 없고 `maxValue` · `variant` 는 연결할 수 없는 키다.                                                                                                       | `catalog/bindings/Meter.binding.ts:23-52` · `catalog/bindings/ProgressBar.binding.ts:27-98` · `collections/rowTemplateBindableProps.ts:17-32 · 41-54`                                  |
| F13 | Chart 에는 임계를 그리는 자리가 둘 있다 — gauge 의 `bands` 와 값 축 기준선 `referenceLines` (넷까지). 둘 다 요소에 직접 적는 상수다.                                                                                                                                                                     | `catalog/bindings/Chart.binding.ts:418-423 · 1764-1783`                                                                                                                                |
| F14 | 「파생 필드인가」 는 `field.formula` 를 직접 보는 것으로 판정한다 — 세션의 쓰기 거절, 나가는 값, 서버 직렬화, 문서 검증, Data 패널 격자. 22 파일 45 곳이다 (grep 근사).                                                                                                                                  | `catalog/runtime/catalogPreviewSession.ts:1525-1526` · `collections/intake/outgoing.ts:20` · `collections/view/serialize.ts:293`                                                       |
| F15 | 로컬 평가의 상한은 10,000 행이고 넘으면 행 없이 안내한다. mock 행은 collection 당 1,000 행, 표시 창은 100 행이다.                                                                                                                                                                                        | `collections/view/loadCap.ts:7` · `catalog/document/types.ts:1927` · `collections/resolveCollectionItems.ts:37`                                                                        |
| F16 | 서버로 가는 조건은 참조가 풀린 값을 싣는다 (평가기와 같은 함수). `suffix` 형식은 적용된 조건 둘 이상의 「또는」 을 싣지 못하고 참조 경로 조건도 싣지 않는다.                                                                                                                                             | `collections/view/evaluate.ts:359-397` · `collections/view/serialize.ts:164-208 · 513-520`                                                                                             |
| F17 | Table 합계 행은 참조 셀 열도 합친다 (ADR-338 live 하니스가 그 값을 통과 조건으로 본다). 대상 행의 값이 그것을 가리키는 행 수만큼 더해진다.                                                                                                                                                               | `apps/builder/scripts/adr338-server-live.mjs:5-8`                                                                                                                                      |
| F18 | 행 읽기의 보관 키는 `노드 · 종류 · instance 경로` 다. 요청과 보기 결과의 키는 풀린 참조 값을 포함한다.                                                                                                                                                                                                   | `catalog/runtime/compositionRoot.ts:2762` · `catalog/runtime/viewQuery.ts:145-166` · `catalog/runtime/dataBinding.ts:807-812`                                                          |
| F19 | 상세 페이지가 어느 표의 항목을 어느 param 으로 찾는지는 함수 하나가 답한다 (ADR-339).                                                                                                                                                                                                                    | `catalog/document/pageRecord.ts:44-51`                                                                                                                                                 |
| F20 | 실행 중 행 삭제는 있다 (규칙의 `remove`). 지워진 행을 가리키던 참조는 빈 값이 되고 수로 드러난다 (`missingTargets`).                                                                                                                                                                                     | `catalog/runtime/catalogPreviewSession.ts:1663` · `collections/referenceCells.ts:153-160`                                                                                              |

미확인 (Phase 0): `array.children` 안의 `reference` 선언을 읽는 곳이 있는지 · Meter `value` 에 `{field}` 글자를 직접 적었을 때의 실행 결과 · 반복 행 안의 중첩 목록에서 instance 경로가 바깥 행마다 달라지는지 (F18 의 보관 키).

### 외부 패턴 (2026-12-12 조사)

| 주제             | 제품 · 표준                                                                                                   | 방식                                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 역방향           | PocketBase `comments_via_post` · react-admin `ReferenceManyField target` · Directus `$FOLLOW`                 | 역방향은 저장하지 않고 읽을 때 「나를 가리키는 행」 으로 찾는다                                                        |
| 관계의 양쪽 이름 | Palantir Foundry link type                                                                                    | 관계 하나에 양쪽에서 보이는 이름 둘. 저장은 한쪽 key                                                                   |
| 양쪽 저장        | Airtable linked record · Notion two-way relation · Twenty                                                     | 두 표에 연결 열이 생기고 제품이 양쪽을 같이 고친다 (자기 데이터베이스일 때)                                            |
| 관련 행 집계     | Airtable rollup · Notion rollup · Frappe 자식 표                                                              | 부모 표의 필드가 연결된 행을 모은다. Airtable 은 부모 표의 rollup 만, Notion 은 rollup 의 rollup 을 막는다             |
| 부풀림 방지      | LookML symmetric aggregates · Malloy · MetricFlow · Power BI 관계 방향                                        | 1:N 을 건넌 값의 합 · 평균은 부풀려진다. 측정값은 그 값을 가진 표에서 합치고, 건넌 경로의 합은 막거나 key 로 중복 제거 |
| 기간 있는 관계   | OFBiz `fromDate` · `thruDate` 와 `EntityCondition` · Oracle Temporal Validity `AS OF PERIOD FOR` · SAP `EQUZ` | 유효 기간 행. OFBiz · Oracle 은 반열림에 빈 끝 = 열림, SAP 은 종료일 포함에 `9999-12-31` 을 열린 끝으로 쓴다           |
| 한계와 단계      | IBM Maximo 계측 (warning · action 두 단) · SAP 계측점 범위                                                    | 값 · 한계 · 주의 · 조치. 한 실물에 한계 여러 개 (시간 · cycle · 달력), 「먼저 오는 것」. 단계 값의 표준은 없다         |
| 값 끌어오기      | ERPNext `fetch_from` · Airtable lookup                                                                        | 참조 대상의 값을 자기 행에 보인다 — ADR-338 의 참조 셀이 같은 일을 한다                                                |
| 삭제 동작        | Salesforce master-detail · Dataverse relationship behavior                                                    | 대상 삭제 시 비움 · 금지 · 같이 삭제를 관계에 선언 (자기 데이터베이스일 때)                                            |

조사 결론 둘이 이 ADR 의 방향을 정한다. 이 분야의 다대다는 대부분 자기 속성 (기간 · 수량 · 위치) 을 가진 관계 행이다 (장착 이력 · 문서 줄). 그리고 「현재」 · 「만료」 판정과 수명 누적은 서버의 값이 정본이다 — 브라우저 시각으로 만료를 확정하지 않는다.

출처: [PocketBase relations](https://pocketbase.io/docs/working-with-relations/) · [react-admin ReferenceManyField](https://marmelab.com/react-admin/ReferenceManyField.html) · [Foundry link types](https://www.palantir.com/docs/foundry/object-link-types/link-types-overview/) · [Airtable rollup](https://support.airtable.com/docs/rollup-field-overview) · [Notion relations and rollups](https://www.notion.com/help/relations-and-rollups) · [Looker symmetric aggregates](https://cloud.google.com/looker/docs/best-practices/understanding-symmetric-aggregates) · [Power BI relationships](https://learn.microsoft.com/power-bi/transform-model/desktop-relationships-understand) · [Oracle Temporal Validity](https://docs.oracle.com/en/database/oracle/oracle-database/19/adfns/flashback.html) · [Dataverse relationship behavior](https://learn.microsoft.com/power-apps/maker/data-platform/create-edit-entity-relationships). OFBiz · SAP · Maximo · ERPNext 는 제품 · 기능 이름 기준이다 (표준 본문 · 유료 문서는 요약 수준).

### Hard constraints

- **HC1 로컬 계산은 완전한 행에서만.** 관련 행 집계와 반복 행의 관련 목록은 자식 표의 행이 전부 왔을 때만 값을 낸다. 상한은 `VIEW_LOCAL_LOAD_CAP = 10_000` 그대로다. 부분이거나 상한을 넘으면 값 없음과 안내다 — 숫자 0 이나 일부 합을 내지 않는다 (ADR-284 Decision 6 · ADR-291 「조용한 부분 결과 금지」).
- **HC2 파생 값은 저장 · 편집 · 전송에 들어가지 않는다** (ADR-338 HC2 와 같다). 역방향 값은 문서에도 행에도 쓰지 않는다.
- **HC3 성능.** 불리한 경우의 증분이 한 프레임 (16 ms) 안이다: ADR-338 HC3 과 같은 측정 조건 (Apple M4 Pro · node 24 · warm-up 10 · 100 회) 에서 부모 1,000 행 × 자식 10,000 행 × 집계 필드 3 의 memo miss (자식 행 교체 · 부모 행 교체) 를 집계 필드 없는 같은 표와 대조해 증분 p95 ≤ 16 ms, memo hit 증분 ≤ 0.1 ms. 반복 행 안의 관련 목록은 부모 행 수와 무관하게 자식 표를 한 번만 훑는다.
- **HC4 대칭.** Canvas · Preview · Publish 가 같은 함수로 같은 행 · 같은 등급을 읽는다. Canvas 는 mock 행 (≤ 1,000) 으로 모양만 그린다.
- **HC5 폐쇄망.** 전부 문서 안 정의와 로컬 평가기로 동작한다. 네트워크 · AI 가 필수 경로에 없다.
- **HC6 닫힌 어휘.** 자유 식 · join 문법 · 새 언어를 만들지 않는다 (ADR-284 Decision 10). 비교 · 집계 · 등급 이름은 닫힌 목록이다.
- **HC7 빌더는 계산 정본이 아니다.** 수명 누적 · 도래 산정 · 기간 닫기 · 삭제 연쇄는 서버 몫이다. 서버가 주는 값이 있으면 그 필드를 읽는 것이 먼저다.
- **HC8 D2.** S2 Meter · ProgressBar 에 없는 prop 을 만들지 않는다 (`d2S2Alignment.static.test.ts`).

Soft constraints: 사용자는 비개발자이고 기능 단위로 생각한다 (「관련 항목」 · 「현재 유효만」 · 「관련 행 집계」). 뜻은 데이터에 한 번 정하고 요소의 직접 지정은 override 다. 선택지는 쓰기 편한 쪽을 권한다. 마이그레이션 코드를 쓰지 않는다 (개발 단계).

## Alternatives Considered

### 대안 A: 요소 단위로 푼다 (지금 방식의 확장 — 정의 없음)

- 설명: 조건 값에 경로 param 과 바깥 행만 열고, 나머지는 화면마다 설정한다. 「현재 유효」 는 목록마다 시작 · 종료 조건 둘을 조립하고, 집계는 지금의 「참조하는 행 수」 처럼 공유 보기 + key 연결 Text 를 값마다 만들며, 한계 단계는 Meter 마다 prop 으로 적는다. 근거: Webflow · Framer · Wix 의 요소별 필터, Retool · Appsmith 의 컴포넌트별 질의.
- 위험: 기술 LOW / 성능 MEDIUM / 유지보수 **HIGH** / 마이그레이션 LOW
  - 유지보수 HIGH: 같은 뜻 (「현재 유효」 의 경계 · 주의 단계 값) 이 화면 수만큼 복제된다. 장착 이력을 읽는 목록 다섯이면 조건 열 개를 따로 고친다. 사용자가 정한 핵심 가치 (「데이터에 한 번 정해 두면 모든 화면이 읽는다」) 와 반대다.
  - 성능 MEDIUM: 집계 값마다 공유 보기 하나와 행마다 key 연결 노드 하나가 생긴다 (F4).
  - 행마다 다른 등급 색은 이 방식으로 되지 않는다 (F12 — `variant` 는 연결할 수 없는 키).

### 대안 B: 역방향 필드를 양쪽 표에 저장한다

- 설명: 참조 필드를 만들면 대상 표에 짝이 되는 배열 필드가 생기고, 한쪽을 고치면 다른 쪽도 고친다. 집계는 그 배열 필드 위의 rollup. 근거: Airtable linked record · Notion two-way relation · Twenty.
- 위험: 기술 **HIGH** / 성능 MEDIUM / 유지보수 **HIGH** / 마이그레이션 MEDIUM
  - 기술 HIGH: 이 제품들은 자기 데이터베이스를 가진다. 여기서는 서버 (Oracle + Java) 가 정본이고 응답에 역방향 열이 없다 — API collection 에서는 받은 행으로 역방향 값을 만들어 행에 써야 하는데, 그것은 저장 · 편집 · 전송 경로 (`catalog/runtime/collectionStore.ts` · `collections/save/` · `interactions/dispatcher.ts`) 에 파생 값이 섞이는 일이다 (HC2).
  - 유지보수 HIGH: mock 데이터에서는 쓰기 하나가 두 표를 고친다. `DataChange` 의 inverse · 히스토리 · 실행 저장소 세 층 (ADR-325) 이 모두 두 표 쓰기를 알아야 한다.
  - 성능 MEDIUM: 부모 행마다 key 배열. 자식 10,000 행이면 부모 행이 그만큼 커진다.

### 대안 C: 질의 층을 따로 둔다 (join 을 표현하는 보기)

- 설명: 보기의 원본을 「두 표의 join」 으로 넓힌다 (`source: { join: [...] }`). 관련 목록 · 집계 · 기간이 모두 join 보기로 표현된다. 근거: Metabase 질문의 join · Power BI 모델 · LookML explore · Retool SQL.
- 위험: 기술 **HIGH** / 성능 **HIGH** / 유지보수 **HIGH** / 마이그레이션 MEDIUM
  - 기술 HIGH: 평가기 (`collections/view/evaluate.ts`) · 직렬화 (`collections/view/serialize.ts`) · Code 보기 (`codeView/generate.ts`) 가 모두 join 을 알아야 하고, 서버로 보낼 join 계약이 없다.
  - 성능 HIGH: 로컬 join 은 두 표의 곱에 닿는다. 부풀림 (fan-out) 을 평가기가 스스로 막아야 한다.
  - 유지보수 HIGH: join 조건 · 방향 · 집계 순서를 사용자가 적는다 — 비개발자 원칙과 닫힌 어휘 (HC6) 에 맞지 않는다.

### 대안 D: collection 정의에 관계 읽기를 선언하고 보기 조건 값을 넓힌다 — 역방향은 읽을 때 찾는다

- 설명:
  1. 보기 조건 값에 경로 param 과 바깥 항목의 필드를 연다. 역방향 관련 목록은 「참조하는 표의 목록 + 조건 하나」 이고 저장하지 않는다.
  2. collection 에 기간 (시작 · 종료 필드 쌍) 을, 필드에 관련 행 집계와 한계를 선언한다. 집계 · 등급은 계산 필드와 같은 「id 있는 읽기 전용 필드」 다.
  3. 다대다는 관계 행 (중간 표) 을 역방향 한 단계 + 정방향 한 단계 (ADR-338 셀) 로 읽는다.
  4. 요소는 연결된 필드의 정의를 읽고, 요소에 직접 적은 값이 그것을 덮는다.
- 근거: PocketBase · react-admin · Directus (역방향 파생), Foundry link type (양쪽 이름), Airtable · Notion rollup (부모 표의 필드), OFBiz · Oracle (기간), Maximo (두 단계), LookML · Power BI (부풀림 규칙).
- 위험: 기술 MEDIUM / 성능 MEDIUM / 유지보수 MEDIUM / 마이그레이션 LOW
  - 기술 MEDIUM: 새 저장 모양 넷 (조건 값 참조 둘 · 기간 조건 · 파생 필드 둘) 이 문서 검증 · 평가기 · 직렬화 · 패널 · Code 보기에 닿는다. 평가 자체는 있는 장치의 조합이다 — 집계는 보기의 묶기 · 집계 (`viewAggregateOf`), 대상 찾기는 key 색인 (`viewTargetRowOf`), 기간은 날짜 읽기 (`readScheduleInstant`).
  - 성능 MEDIUM: 집계 필드가 있는 표는 자식 표를 한 번 훑는다 (HC3 이 잰다).
  - 유지보수 MEDIUM: 파생 필드 종류가 하나에서 셋이 된다. 판정을 한 함수로 모으지 않으면 쓰기 경로에 샌다 (F14).
  - 마이그레이션 LOW: 저장된 문서의 뜻이 바뀌는 곳이 없다. 새 키만 더한다 (문서 contract 는 구현 때 올린다 — 변환 코드 없음).

### Risk Threshold Check

| 대안 | HIGH+                                 | 판정                                                             |
| ---- | ------------------------------------- | ---------------------------------------------------------------- |
| A    | 유지보수 HIGH                         | 뜻이 화면마다 복제되고 행별 등급 색은 끝내 되지 않는다           |
| B    | 기술 HIGH · 유지보수 HIGH             | 서버가 정본인 데이터에 역방향 값을 쓰는 길이 필요하다 (HC2 위반) |
| C    | 기술 HIGH · 성능 HIGH · 유지보수 HIGH | 새 질의 언어 — 닫힌 어휘와 비개발자 원칙에 반대                  |
| D    | 없음 (MEDIUM 3)                       | 채택 후보                                                        |

루프 0 회: D 에 HIGH 가 없다. 「별도 ADR 로 더 나눌 수 있는가」 — 조건 값 (1) 은 관련 목록의 전제이고, 기간 · 집계 · 한계는 서로를 읽는다 (집계의 「현재 유효 행만」, 「가장 급한 한계」 = 한계 등급의 집계). 나누면 중간 상태가 「목록은 되는데 요약이 없는」 화면이 된다. 나누지 않는다.

## Decision

**대안 D 를 채택한다.** 관계는 참조하는 쪽 한 곳에만 저장하고, 그 밖의 읽기 (역방향 · 기간 · 집계 · 등급) 는 collection 정의의 선언을 읽는 단계에서 계산한다.

### 1. 보기 조건 값에 경로 param 과 바깥 항목을 연다

- `!params.<이름>` — 보이는 경로의 `:이름` 값.
- `!row.<필드 id>[.<대상 필드 id>]` — 이 목록을 감싸는 **바깥 항목** 의 필드 값. 바깥 항목은 가장 가까운 반복 행 또는 한 항목 바인딩 (`binding.key`) 의 항목이고, 없으면 상세 페이지의 항목이다 (ADR-339 의 `catalogPageRecordOf` 가 답하는 표 · param). 둘째 단계는 참조 한 단계다 (ADR-338 의 규칙 그대로).
- 필드는 id 로 저장한다 (`DataFieldPath` 와 같다 — 이름을 바꿔도 따라간다).
- 값 참조의 문법과 파서는 하나다 (`interactions/valueRef.ts` — `!<종류>.<머리>[.<경로>]`). 종류별로 풀리는 자리만 다르다:

  | 종류      | 보기 조건 값 | 규칙 값 |
  | --------- | :----------: | :-----: |
  | `!var`    |      ○       |    ○    |
  | `!params` |      ○       |    ○    |
  | `!row`    |      ○       |    —    |
  | `!event`  |      —       |    ○    |
  | `!item`   |      —       |    ○    |

  규칙의 `!item.<인자>` 는 이벤트 인자가 가리키는 항목이라 이벤트 밖 (보기) 에서는 뜻이 없다. 그래서 바깥 항목에 새 종류를 둔다. 보기에 적힌 `!event` · `!item` 은 지금처럼 깨진 조건이다.

- 경로가 바뀌면 `!params` 를 읽는 보기의 목록을 다시 읽는다 (`refreshState({"params"})` 가 지금 key 바인딩에 하는 일). 바깥 항목이 바뀌면 그 안의 목록은 같이 다시 그려진다.
- 서버로는 풀린 값이 나간다 (F16 — 지금 `!var` 와 같다). 요청 형식은 바뀌지 않는다.
- 행 읽기의 보관 · 요청 · 결과 키는 풀린 값을 포함한다 — 바깥 항목이 다르면 다른 결과다.
- **Canvas (설계된 비대칭)**: `!row` 는 Canvas 에도 바깥 행 (표본 항목) 이 있어 그대로 풀린다. `!params` 는 그 페이지가 상세 페이지로 선언돼 있고 param 이 그 선언의 것이면 표본 항목 (지금 `binding.key` 가 보여 주는 첫 항목) 의 key 값을 쓰고, 아니면 조건을 건너뛰고 「표본」 으로 표시한다. 깨진 조건과 구분한다 (사용자 결정 2).

### 2. 역방향 관련 목록은 읽을 때 찾는다

- 관련 목록은 저장되는 것이 아니라 **참조하는 표에 연결한 목록 + 조건 `<참조 필드> = !row.<참조가 맞추는 key 필드>`** 다.
- 관계의 양쪽 이름: 정방향은 참조 필드의 라벨이다 (부품 표의 「장착 엔진」). 역방향 이름은 그 참조 필드에 `reference.inverseLabel` 로 적는다 (엔진에서 본 「부품」). 비어 있으면 참조하는 표의 이름이고, 같은 표에서 참조 필드 둘 이상이 가리키면 「표 이름 · 필드 라벨」 이다.
- 패널: 바깥 항목이 있는 자리 (상세 페이지 · 한 항목 바인딩 안 · 목록의 행 안) 에 목록 · 표를 놓으면 「표 연결」 의 선택지에 **「관련 항목」** 묶음이 나온다. 하나를 고르면 연결과 조건이 한 명령으로 걸린다. 조건은 「검색 · 필터」 에 보이고 고치거나 지울 수 있다. 「Page」 열도 대상이다 (`fieldReferenceOf` 를 읽는다). 기존 「참조하는 행 수」 는 그대로 두고 같은 선택지 계산을 쓴다.
- 목록의 **행마다** 관련 목록이 있을 때는 자식 표를 한 번 읽어 참조 값으로 나눈다. 행마다 보기를 돌리거나 행마다 요청하지 않는다.
- API collection: 바깥 항목이 하나면 조건을 요청에 실어 서버가 거른다 (요청 하나). 여럿이면 보이는 바깥 항목의 key 묶음으로 한 번 묻는다 (`oneOf`). key 수가 endpoint 의 `oneOfLimit` (ADR-342 — 프리셋만 적고, 선언 없는 endpoint 는 상한 없음) 를 넘으면 상한 크기로 나눠 여러 번 묻고, 모든 조각이 와야 값을 낸다 (HC1 — 한 조각이 실패하면 전부 값 없음 + 안내). 보이는 바깥 항목은 표시 창 (100 행) 이라 Spring 프리셋 (100) 에서는 보통 한 번이다. 사용자가 적은 보기 조건의 `oneOf` 상한 초과 (342 의 `ONE_OF_LIMIT` — 요청 0) 와 다르다: 이 묶음은 빌더가 만든 조회라 나눠도 뜻이 같다. 형식이 싣지 못하면 자식 표 전체를 불러오고 (HC1 상한), 넘으면 거절하고 안내한다.

### 3. 다대다는 관계 행을 건너 읽는다 — 역방향 한 단계 + 정방향 한 단계

- 장착 이력 · 문서 줄 같은 관계 행은 그 자체가 표다. 엔진 상세의 「장착 부품」 은 장착 이력 표의 관련 목록 (결정 2) 이고, 각 행이 부품의 이름을 참조 셀 (`{부품.이름}` — ADR-338) 로 보인다. 관계 행의 자기 속성 (기간 · 수량 · 위치) 이 목록의 칸이 된다.
- 건너 읽기의 깊이 상한은 이것이다: **역방향 1 + 정방향 1**. 더 깊은 사슬은 서버가 펼쳐 준 필드를 읽는다. ADR-338 의 「한 단계」 는 바뀌지 않는다.
- 배열 값 (칸 하나에 key 여럿) 은 참조로 선언하지 않는다. 읽기는 조건으로 한다 — 「이 항목의 key 를 담은 행」 은 `containsAny`, 「이 항목이 담은 key 들의 행」 은 `oneOf` + `!row.<배열 필드>`. 참조 셀 · 집계 필드 · 「관련 항목」 선택지는 값 하나짜리 참조만 다룬다 (사용자 결정 1).

### 4. 기간은 collection 에 한 번 선언한다

- `CollectionEntry.periods: [{ id, start, end, endIncluded?, asOfServer?, dateOnly?, label? }]` — 시작 · 종료 필드 id 의 쌍. `dateOnly` 는 「이 기간의 시작 · 종료는 날짜만 담는다」 는 선언이다 — 필드 `type` 으로는 날짜만인지 시각인지 갈리지 않으므로 (결정 5) 선언으로 둔다. `suffix` 인자에 무엇을 싣는지만 정하고 (아래), 로컬 판정은 값을 있는 그대로 읽는다.
- 뜻: 반열림 **[시작, 종료)**. 빈 종료는 열린 끝 (지금도 유효), 빈 시작은 처음부터다. `endIncluded` 는 종료일을 포함하는 데이터 (닫힌 구간 · `9999-12-31` 을 열린 끝으로 쓰는 표) 를 위한 선언이다 (사용자 결정 3).
- **끝 정규화는 한 번이다.** 기간을 읽는 함수 (가칭 `periodSpanOf`) 가 행의 시작 · 종료를 반열림 순간 쌍 `[시작, 끝)` (ms) 으로 바꾸고, 판정은 모두 그 결과를 읽는다. 날짜 글자 읽기와 지역 날짜의 0 시는 `collections/scheduleSpan.ts` 의 `readScheduleInstant` (`dateOnly` 판별) · `scheduleWallDay` · `scheduleWallDayStart` · `SCHEDULE_DAY_MS` 를 그대로 쓴다. 시간대는 보는 사람의 지역 시간대 — 세션 시간대 하나다 (결정 5). `body` 기간 항목의 `timeZone` 도 이 값이다.
  - 시작: 날짜만 있는 값 = 그 날 0 시, 시각 값 = 그 순간, 빈 값 = 처음부터 (−∞).
  - 끝: 날짜만 있는 값 = 그 날 0 시 (그 날은 들지 않는다), 시각 값 = 그 순간, 빈 값 = 열린 끝 (+∞). `endIncluded` 면 날짜만이든 시각이든 **끝 값의 지역 날짜 다음 날 0 시** 다 — 종료일 하루 전체가 든다.
  - 끝 ≤ 시작 이면 그 행은 어느 기준 시각에도 유효하지 않고 어느 구간과도 겹치지 않는다 (끝 < 시작 = 「뒤집힌 기간」, 끝 = 시작 = 「길이 0 기간」 — 같은 수로 센다).
- 조건 트리에 **기간 조건** 을 더한다: 「기준 시각에 유효」 (`validAt` — 값을 비우면 지금, 날짜 리터럴 · `!var` · `!params` · `!row` 도 된다) 와 「구간과 겹침」 (`overlaps` — 조회 구간 `[from, to)` 도 같은 규칙으로 순간이 되고 빈 끝은 열림이다). 필드 둘에 걸친 판정이지만 조건 하나로 저장되고 평가기 · 설명 · 직렬화가 같은 하나를 읽는다.
- **판정식은 하나다.** `overlaps` 는 정규화한 행 구간과 조회 구간을 `scheduleSpanOverlaps` (`collections/scheduleSpan.ts:253-260`) 에 넘긴다. `validAt(t)` 는 같은 함수에 길이 1 ms 의 구간 `[t, t + 1)` 을 넘긴다 — 순간은 정수 ms 이므로 시작 ≤ t < 끝 과 같다. 기준 값이 날짜만이면 (날짜 리터럴 · DatePicker 변수) 그 날 하루 `[0 시, 다음 날 0 시)` 를 넘긴다 — 「그 날 한 순간이라도 유효」 이고, 12/12 09:00 에 시작한 행은 기준일 12/12 에 유효하다. `body` 서버도 같은 규칙으로, 항목의 `timeZone` 으로 날짜를 풀어 판정한다 (아래). 길이 0 기간은 그 함수에 넘기기 전에 걸러진다 (그 함수의 「길이 0 = 한 점」 갈래는 일정의 것이다). 두 번째 비교식을 만들지 않는다. 그래서 종료일 포함인 12/12 행은 `[12/12, 12/13)` 조회와 겹치고, 12/12 정오에 유효하며, 12/13 0 시에는 유효하지 않다.
- 선언 하나로 생기는 것: 목록 「검색 · 필터」 의 「현재 유효만」 스위치 · 집계 필드의 「현재 유효 행만」 (결정 6) · 일정 요소 (Timeline · Gantt · EventCalendar) 의 시작 · 끝 역할 기본값.
- 기간을 읽는 함수는 하나다. 날짜 글자 읽기는 일정의 것을 쓰되 (`readScheduleInstant`), 일정의 구간 읽기 (`readScheduleSpan`) 는 쓰지 않는다 — 빈 끝을 기본 길이로, 빈 시작을 거절로 읽고, `endIncluded` 가 없다 (F8).
- 서버 — 실어 보내는 자리는 ADR-342 의 것이고, 무엇을 어떤 모양으로 싣는지는 이 ADR 이 정한다:
  - `body`: 기간 조건은 조건 트리의 한 항목이다. 서버는 기간 id 를 모르므로 기간을 필드 key 로 싣는다 — `{ period: { start: "<시작 필드 key>", end: "<종료 필드 key>", endIncluded?: true }, op: "validAt", value?: "<기준 값>", timeZone: "<IANA 이름>" }` · `{ period: { … }, op: "overlaps", value: ["<from>" | null, "<to>" | null], timeZone: "<IANA 이름>" }`. `period` 키가 기존 항목 (`fields` 가 있는 조건 · `items` 가 있는 묶음) 과 가르는 표지다. `validAt` 의 값이 비면 「현재」 — 서버가 자기 시각으로 판정한다. `overlaps` 는 양 끝을 싣고 빈 끝은 `null` (열림) 이다. 서버는 위의 정규화 규칙 (반열림 · 빈 끝 열림 · `endIncluded` = 종료일 포함) 으로 판정한다.
  - **`body` 의 시간대 (`timeZone`)**: 모든 기간 항목에 보는 사람의 IANA 시간대 이름 (`Asia/Seoul`) 을 싣는다 — 로컬 판정 (`periodSpanOf`) 이 쓰는 세션 시간대와 같은 값 하나다. 서버는 날짜만 있는 값 — 기준 값 · 조회 구간의 끝 · 날짜만 있는 행의 시작 · 종료 — 과 `endIncluded` 의 「다음 날 0 시」 를 그 시간대의 날짜로 푼다. 값을 비운 `validAt` 에도 싣는다 — 서버 시각을 써도 날짜만 있는 행 경계는 시간대 없이 풀리지 않는다. 시각이 있는 기준 값은 절대 순간 (`Z` 붙은 ISO) 으로 바꿔 싣는다 (오프셋 없는 시각 글자는 세션 시간대로 읽은 순간). 그래서 행 12/11 16:00 ~ 17:00 UTC 에 `validAt 2026-12-12` 는 `Asia/Seoul` 이면 포함 (12/12 01:00 ~ 02:00), `UTC` 면 제외 — 서버가 두 사람의 로컬 결과를 그대로 재현한다.
  - 이 계약을 받는다는 endpoint 선언 `periodTimeZone: true` (ADR-342 의 endpoint `querySerialization` — 이름은 342 의 표) 가 있어야 기간 항목을 `body` 로 보낸다. 없으면 싣지 않는다 (아래 「그 밖」 — 사용자 결정 12).
  - `suffix`: 형식이 「또는」 을 싣지 못하고 (F16) 기준 시각 인자도 하나 (ADR-342 의 `asOfParam`) 뿐이다. 그 인자를 채우는 기간은 `asOfServer: true` 인 기간 하나다 — collection 당 최대 하나, 둘이면 문서 검증이 거절한다 (사용자 결정 12). 인자에 실리는 것은 **`asOfServer` 기간에 대한 맨 위 「그리고」 의 `validAt` 하나** 뿐이다. 장착 기간 (`asOfServer`) 과 보증 기간에 각각 `validAt` 을 걸면 장착 기간의 것만 인자로 간다.
  - **`suffix` 인자의 값**: 인자에는 시간대 자리가 없다. 그래서 시간대 없이 뜻이 하나인 값만 싣는다 (사용자 결정 12):
    - 기간이 `dateOnly` 면 기준 값을 **보는 사람의 지역 날짜** 로 바꿔 싣는다 — 「현재」 는 세션 기준 시각의 지역 날짜 (`asOfNowValue` 대신 — 서버의 날짜와 보는 사람의 날짜가 다를 수 있다), 시각 값은 그 순간의 지역 날짜, 날짜 값은 그대로. 날짜만 있는 행끼리의 비교는 시간대와 무관하고, 경계가 날짜인 행에서 `validAt(t)` 와 `validAt(t 의 지역 날짜)` 는 같은 답이다. 선언과 다른 데이터 (시각이 든 행) 는 서버 (날짜 비교) 와 로컬 (값 그대로) 의 답을 가를 수 있고, 서버가 거른 행만 오므로 여기서 알아챌 수 없다 — 선언한 사람의 책임이다.
    - `dateOnly` 가 아니면 「현재」 와 시각 기준 값만 싣는다 — 「현재」 는 `asOfNowValue` (없으면 세션 기준 순간), 시각 값은 절대 순간. 날짜만 있는 기준 값은 싣지 않는다 — 시각이 있는 행에 「그 날 하루」 구간은 인자 하나로 말할 수 없다.
    - 판정은 인자에 **실제로 실리는 글자** 로 한다. `asOfEncoding` 이 날짜만 표기 (`compactDate`) 면 날짜만 기준 값과 같은 취급이고, 절대 순간이 필요한데 오프셋 없는 시각 표기 (`compactDateTime`) 여도 싣지 않는다.
  - 그 밖 — 다른 기간의 `validAt` · 같은 기간의 `validAt` 둘 이상 · `overlaps` · `withinNext` · 「또는」 아래의 기간 조건 · `asOfParam` 이 없는 endpoint 의 기간 조건 · 위 규칙으로 인자에 실을 수 없는 기준 값 — 은 `suffix` 요청에 싣지 않고, `periodTimeZone` 이 없는 `body` endpoint 의 기간 항목도 싣지 않는다 (미전송 경고 `PERIOD`). 그 보기는 다른 미전송 경고와 같이 전량 로드 뒤 여기서 판정하고 (「이 기기의 시각 기준」 표시 — 결정 5), 상한 (`VIEW_LOCAL_LOAD_CAP` 10,000) 을 넘으면 보기 전체를 거절한다 — 부분 결과를 내지 않는다 (HC1).
- 기간이 겹치지 않게 막기 · 열린 행 닫기 · 이력 행 만들기는 하지 않는다 (서버).

### 5. 기준 시각은 세션에 하나다

- 「오늘」 · 「지금」 을 읽는 자리 셋 (보기 비교 · 계산 식 · 상대 날짜 토큰 — F10) 이 세션의 기준 시각 하나를 받는다. 날짜는 보는 사람의 지역 날짜다 (ADR-320 사용자 결정 7 의 정의로 통일).
- 시간대도 보는 사람의 것 하나다 (세션 시간대). 서버로 보낸 기간 조건이 로컬과 같은 답을 내도록 `body` 는 그 시간대를 항목에 싣고 (`timeZone`), `suffix` 는 시간대 없이 뜻이 하나인 값만 싣는다 (결정 4). 그래서 같은 「현재」 조회라도 시간대가 다른 두 사람은 날짜 경계의 행에서 다른 행을 볼 수 있다 — 로컬 판정과 같은 결과다. 시간대를 받지 못하는 endpoint 의 기간 조건은 서버로 보내지 않고 여기서 판정한다. `dateOnly` 기간의 `suffix` 인자로 싣는 「현재」 의 지역 날짜는 세션 기준 시각에서 나온다 — 서버 시각을 읽을 수 있으면 (`serverTimePath`) 그것으로 보정한 시각이고, 보정이 없으면 기기 시각이라 결과에 「이 기기의 시각 기준」 표시가 붙는다 (사용자 결정 4 와 같다).
- 기준 시각은 페이지에 들어올 때 · 데이터를 다시 읽을 때 · 날짜가 넘어갈 때 새로 정하고, 행 읽기 결과의 키에 들어간다. 보는 동안에는 흔들리지 않는다.
- **키에 넣는 기준 시각의 정밀도는 선언으로 정한다.** 행 값이 날짜만인지 시각인지로 정하지 않는다 — 값마다 다르고 필드 `type` 으로 갈리지 않는다.
  - 기준 시각을 읽는 기간 조건 (값을 비운 `validAt`) 과 집계 필드의 「현재 유효 행만」 = **기준 순간 (ms)**. 원본 행 배열이 같아도 같은 날 안의 갱신 (종료 12:00 행, 기준 11:59 → 12:01) 에서 키가 바뀌어 유효 행 1 → 0 을 놓치지 않는다.
  - 날짜만 읽는 조건 (상대 날짜 토큰 · `withinLast` · `withinNext`) 만 있는 보기 = 기준 시각의 지역 날짜.
  - 값이 적힌 `validAt` · `overlaps` (리터럴 · `!var` · `!params` · `!row`) 는 풀린 값이 이미 키에 들어 있어 기준 시각을 더하지 않는다.
  - 어느 쪽인지 판정이 서지 않으면 기준 순간이다.
- **판정은 서버가 먼저다.** 「현재 유효」 를 서버로 보낼 수 있으면 (결정 4 — `body` 는 `periodTimeZone` 선언, `suffix` 는 인자의 값 규칙) 시각 값 대신 「현재」 를 요청하고 (`dateOnly` 기간의 `suffix` 인자는 「현재」 의 지역 날짜) 서버의 답을 다시 거르지 않는다. 서버 시각을 응답에서 읽을 수 있으면 (ADR-342 의 응답 항목) 세션 기준 시각을 그것에 맞춘다. 여기서 판정한 결과에는 「이 기기의 시각 기준」 표시가 붙는다 (사용자 결정 4). mock 데이터와 Canvas 는 기기 시각이다.
- 상대 날짜 토큰은 바인딩의 보기에서도 풀린다 (F9 의 한 곳을 보기 실행 앞으로 넓힌다).
- 도래 조건: 날짜 비교에 `withinNext` (오늘부터 앞으로 N 단위) 를 더하고, `withinLast` · `withinNext` 의 달 · 해는 달력으로 센다 (사용자 결정 5).

### 6. 관련 행 집계는 필드다 (`rollup`)

- 계산 필드와 나란한 **id 있는 읽기 전용 필드** 다: 「이 행을 참조하는 `<표>` 의 행들」 을 모은다. 선언 = 참조하는 표와 그 참조 필드 · 집계 · 입력 필드 · (선택) 정렬 기준 · 조건 · 기간.
- 계산 식 안의 함수로 두지 않는다. 식의 함수 어휘는 설치된 json-formula 의 표로 닫혀 있고 (F7), 식이 다른 표를 읽으면 서버로 보낼 수 있는지 · 순환 · 부풀림을 모두 식 분석으로 판정해야 한다. 선언이면 그 셋이 정의 검증 한 번이다.
- 집계 어휘는 보기 집계와 한 벌이다 (ADR-315 사용자 결정 4) — 값 하나를 내는 것: 개수 · 합 · 평균 · 중앙값 · 최소 · 최대 · 고유 수 · 처음 · 마지막. 「가장 이른 날짜」 는 날짜 필드의 최소, 「최신 행의 값」 은 정렬 기준 필드로 고른 마지막 행의 값이다. 입력이 선택지 필드 (한계 등급 포함) 면 최소 · 최대 · 정렬은 선택지 목록 순서다 — ADR-341 의 `compareOptionOrder` 로 판정하고, 선택지에 없는 값은 집계에서 빼고 사유를 보인다 (341 의 규칙을 읽기만 한다).
- 조건은 자식 표 필드에 대한 리터럴 조건과 기간 조건 (「현재 유효 행만」) 이다. 참조 경로 조건 (`<참조 필드>.<대상 필드>`) 은 받지 않는다 — 다른 표의 값이 바뀔 때마다 집계를 다시 계산해야 하는 조건이 된다 (정의 거절). 변수 · 경로 값은 받지 않는다 — 필드 정의는 어느 화면에서나 같은 값이어야 한다.
- **부풀림을 막는 규칙 셋**:
  1. 집계는 부모가 자기를 직접 참조하는 행을 세는 방향뿐이다 (한 단계). 입력은 자식 표 **자신의** 필드다 — 저장 필드, 같은 행만 읽는 계산 필드, 또는 아래 표의 한계 파생 필드 (`limitPart`, 결정 8). 참조를 건넌 값 · 다른 집계 필드 · 그것을 읽는 계산 필드는 입력이 될 수 없다 (정의 거절).
  2. 참조 셀 (ADR-338) 은 대상의 집계 필드 · 한계 파생 필드를 싣지 않는다.
  3. 참조를 건넌 값 (참조 셀 열 · 참조 경로) 의 합 · 평균 · 중앙값은 어느 자리에서도 계산하지 않는다 — Table 합계 행 · 묶음 집계 · 보기 집계 · Chart 집계. 칸을 비우고 사유를 안내한다. 개수 · 최소 · 최대 · 고유 수 · 처음 · 마지막은 그대로다 (사용자 결정 7 — F17 의 지금 동작을 뒤집는다).
- 규칙 1 의 한계 파생 입력은 닫힌 표다 (표 밖은 정의 거절):

  | 한계 파생 (`limitPart.part`) | 받는 집계                             | 거절                         |
  | ---------------------------- | ------------------------------------- | ---------------------------- |
  | `level` (등급)               | 최소 · 최대 · 고유 수 · 처음 · 마지막 | 합 · 평균 · 중앙값           |
  | `ratio` (사용률)             | 최소 · 최대 · 처음 · 마지막           | 합 · 평균 · 중앙값 · 고유 수 |
  | `remaining` (잔여)           | 최소 · 최대 · 처음 · 마지막           | 합 · 평균 · 중앙값 · 고유 수 |

  개수는 입력 필드가 없어 이 표와 무관하다. `ratio` · `remaining` 은 처음 · 마지막의 정렬 기준 (`orderBy`) 으로도 쓴다 (「사용률 기준 첫 행」). 한계를 참조 한 단계 (형번 쪽 한계) 에서 읽어도 이 집계는 부풀림이 아니다 — 최소 · 최대 · 처음 · 마지막은 같은 값이 여러 번 들어와도 답이 같고 (규칙 3 이 건넌 값에도 허용하는 그것), 등급 · 사용률 · 잔여는 자식 행 하나에 한 번 계산되는 그 행의 값이다. 합 · 평균 · 중앙값은 단위가 다른 한계 (시간 · cycle · 달력) 를 섞고 건넌 한계 값을 합치게 되어 거절한다.

- **파생의 파생을 막는다 — 펼침은 참조 경계를 넘는다.** 한계 파생 필드가 집계 입력 (또는 `orderBy` · `where` 의 필드) 이 되려면 그 한계 선언이 읽는 값 전부 (값 필드 · 한계 · 바닥 · 주의 · 조치) 의 의존을 계산 식과 한계 선언을 따라 끝까지 펼쳤을 때 집계 필드가 없어야 한다 — 집계 → 한계 파생 → 한계 → 집계 사슬은 정의에서 거절한다 (집계의 집계를 하지 않는 것과 같은 규칙). 펼침은 참조 한 단계에서 멈추지 않는다. 규칙 2 는 대상의 집계 · 한계 파생 **자신** 만 셀에서 빼고, 참조 셀은 대상의 계산 필드를 싣는다 (`collections/referenceCells.ts:84-90` 은 대상의 key 필드와 참조 열만 뺀다 — F6). 그 계산 필드는 대상 표의 집계를 읽을 수 있다. 그래서 경로 한계 `<참조 필드>.<대상 필드>` 는 대상 schema 의 그 필드 정의로 들어가 그 식 · 선언의 의존까지 따라간다.
- **순환은 표를 넘는 의존 그래프 하나로 거절한다.** 지금 순환 검사는 schema 하나 안의 식만 본다 — `computedFieldOrder` (`collections/formula/computeCells.ts:22-55`) 는 같은 schema 의 계산 필드만 노드로 두고 (`byId.has(id)` 로 다른 것은 버린다), 문서 검증은 collection 의 schema 마다 그것을 부른다 (`catalog/document/validation.ts:705-716` — entry 하나씩, `:2664`). 이 ADR 은 노드를 (collection, 필드 id) 로 하는 그래프 하나를 둔다. 간선은 닫힌 목록이다:
  - 계산 식 → 같은 행의 필드 id (`formulaScope` 의 roots — 지금 그대로).
  - 집계 (`rollup`) → 자식 표의 `field` · `orderBy.field` · `where` 가 읽는 필드 (자식 표 필드만) · `period` 의 시작 · 끝.
  - 한계 파생 (`limitPart`) → 그 값 필드와 한계 선언의 `max` · `min` · `warn.at` · `action.at`. 경로 길이 1 이면 같은 표의 필드, 2 면 참조 필드와 **대상 표의 그 필드** 다 — 대상이 계산 · 집계 · 한계 파생이면 그 정의의 간선으로 이어진다.
  - 식은 참조 셀을 읽지 않는다 (결정 7) — 표를 넘는 간선은 집계와 경로 한계뿐이다.

  자기 자신으로 돌아오는 경로가 있으면 정의를 거절한다 (`DERIVED_CYCLE` — 경로를 사유로 보인다). 같은 표를 가리키는 참조 (자기 참조) 도 같은 그래프다. 반례: 부모 `peak` = 최대 (자식 `ratio`), 자식 한계 = `<부모 참조>.capAlias`, 부모 `capAlias` = `peak` (계산 식) → peak → 자식 ratio → 자식 한계 → 부모 capAlias → peak, 거절. 위의 「펼친 의존에 집계 0」 은 이 그래프에서 따로 판정한다 — 순환이 아닌 사슬 (부모 capAlias 가 다른 집계 `count` 를 읽는 경우) 도 집계의 집계라 거절한다. 순환 검사만으로 바꾸지 않는다.

- 검사 자리는 다른 collection 을 읽는 층이다 — 커밋의 entry 사이 검사 (`catalog/document/graph.ts:177-196` 의 `validatePagesSystem` 처럼 staged 에 collection 이 있으면 project 의 collection 전부로, 호출 `:1225` — `validateStructuralDelta` 안이고, collection 을 바꾸는 커밋은 `put` 이라 structural 이다: `catalog/transactions/transaction.ts:528-537`) 와 문서 로드 (`validation.ts:2914-2918` 의 entry 검사 뒤). 식 엔진이 아직 없어 식의 의존을 읽지 못하는 검증 (지금 `validation.ts:676-685 · 705-716` 이 건너뛰는 경우) 에서는 실행 쪽 순서 함수가 같은 그래프로 순환을 만나 그 순환에 든 파생 셀을 빈 값 + 사유 「순환」 으로 둔다 — 숫자를 내지 않는다.
- 계산 식은 같은 행의 집계 필드를 읽을 수 있다 (id 로). 그 간선도 위 그래프에 든다.
- 값은 완전한 행에서만 낸다 (HC1). 집계 필드를 조건 · 정렬 · 묶기에 쓰는 보기는 계산 필드와 같은 취급이다 — 서버로 보내지 않고 상한 안에서 여기서 돈다.
- **서버 값이 먼저다.** 응답에 그 값이 있으면 집계 필드를 만들지 않고 그 필드를 읽는다. API collection 위에서 여기서 계산한 값에는 「참고」 표시가 붙는다 (사용자 결정 8).
- 같은 표 계층의 후손 합계는 ADR-342 가 맡는다. 이 ADR 의 집계는 다른 표 (또는 같은 표) 의 **직접 참조하는 행** 만 모은다.

### 7. 참조 값 끌어오기는 ADR-338 의 셀 그대로 — 빈 곳만 정한다

- 이미 되는 것 (F6): 템플릿 · Table 열 · Chart 축 · 규칙 값이 `<열>.<대상 필드>` 를 읽고, 보기의 조건 · 정렬 · 묶기가 경로로 읽는다. 대상의 계산 셀도 온다.
- 이 ADR 이 더하는 자리 둘: 한계 선언의 한계 · 단계 값 (결정 8 — 형번 쪽에 정의된 한계) 과 조건 값 `!row.<참조 필드>.<대상 필드>` (결정 1).
- 계산 식에서 참조 값 읽기는 열지 않는다 (ADR-338 「범위 밖」 유지). 식이 건넌 값을 읽으면 결정 6 의 규칙 1 을 식 검증만으로 지킬 수 없다. 「잔여」 · 「사용률」 은 결정 8 의 파생 필드가 준다 (사용자 결정 6).

### 8. 한계는 값 필드에 선언하고 요소가 읽는다

- 값 필드의 `limit`: 한계 (`max`) · 바닥 (`min`, 기본 0) · 주의 (`warn`) · 조치 (`action`) · 방향 (값이 한계로 올라가는 누적 / 바닥으로 내려가는 잔여). 각 값은 수 또는 필드 경로 (자기 필드 · 참조 한 단계) 이고, 단계는 값 또는 한계의 백분율로 적는다. 단계 값의 기본은 없다 — 사용자가 정한다. 한계 · 바닥을 수로 적으면 문서 검증이 한계 > 바닥 을 요구한다 (같거나 작으면 거절). 경로로 읽는 값은 행마다 다르므로 행에서 판정한다 (아래 「확인 불가」).
- 등급은 다섯이고 이 순서가 선택지 순서다 (첫 항목 = 최소, 마지막 = 가장 급함): 정상 · 주의 · 조치 · 확인 불가 · 초과. 색 의미는 ADR-341 의 `tone` 을 읽고, 단계마다 바꿀 수 있다 (기본 정상 = `positive` · 주의 = `notice` · 조치 = `negative` · 확인 불가 = `notice` · 초과 = `negative`). 쓸 수 있는 값은 설치된 S2 Meter 의 `variant` 넷 안이다 — 341 의 등급 가운데 `neutral` 은 Meter 에 없어 한계 단계에서 고를 수 없다.
- **「확인 불가」 (사용자 결정 11)**: 행에서 읽은 값 · 한계 · 바닥 · 단계 가운데 비어 있지 않은데 숫자로 읽히지 않는 것이 있거나 한계 ≤ 바닥 이면 사용률 · 잔여를 계산할 수 없다 (참조에서 읽은 한계 0 · 바닥 0 · 값 0 → 0/0). 그 행의 잔여 · 사용률 칸은 빈 값과 사유 「한계 값 확인 불가」 이고 등급은 「확인 불가」 다 — 「정상」 으로 숨기지 않고 NaN 을 내지 않는다. 빈 값은 둘로 나눈다. 값이 비거나, 경로로 읽는 한계의 대상 행은 있는데 그 한계 칸이 비면 등급 · 잔여 · 사용률이 빈 값이다 (재지 않은 행 · 한계를 두지 않은 부품 — 의도된 빈 값). 값은 있는데 경로로 읽는 한계의 **대상 행이 없으면** (참조가 비었거나 지워진 대상 — F20 의 「대상 없음」) 등급은 「확인 불가」 다 — 깨진 연결을 「정상」 으로 숨기지 않는다. 비어 있는 바닥은 0, 비어 있는 단계는 그 단계가 없는 것이다.
- **아직 오지 않은 대상 · 일부만 온 대상 (2026-12-14 보강 — `docs/explanation/research/DATA_ONTOLOGY_2026-12.md` §먼저 고칠 세 가지 2)**: 경로로 읽는 값의 대상 collection 이 아직 오지 않았으면 (읽는 중 · 첫 응답 전 — Preview 세션은 API collection 의 첫 응답 전을 「읽는 중」 으로 넘긴다) 그 칸은 「빈 단계」 가 아니라 「아직 모름」 이다. 한계 · 바닥이 아직 모름이면 등급 · 잔여 · 사용률이 빈 값이다. 주의 · 조치만 아직 모름이면 잔여 · 사용률은 계산하고, 등급은 그 단계 없이도 정해질 때만 낸다 — 초과이거나 읽은 조치 단계에 닿았을 때. 그 밖에는 등급이 빈 값이다 — 「정상」 으로 숨기지 않는다. 일부만 온 대상은 받은 행에 그 key 가 있으면 그 값을 읽고, 없으면 「확인 불가」 다 (없다고도 있다고도 할 수 없다 — 사용자 확정 2026-12-14).
- **서버 값이 먼저다 (한계 파생도)**: API 가 채운 행에 등급 · 잔여 · 사용률 값이 있으면 집계 필드와 같이 그 값을 쓴다 (빈 값 `null` · 0 도 서버의 값이다). 서버가 따로 보낸 행 (부모별 자식 · 고정 행 · 서버 묶음) 도 표의 행과 같은 읽기 (참조 → 집계 → 한계 → 식) 를 지난다. 값 필드에 연결된 Meter 의 색도 그 행의 등급 칸 값을 따른다 (최소 · 최대는 한계 선언에서).
- 「확인 불가」 는 조치보다 위 · 초과보다 아래다. 부모의 「가장 급한 등급」 (최대) 은 [정상, 확인 불가] → 확인 불가, [초과, 확인 불가] → 초과 — 확인된 초과가 이기고, 그 밖에는 확인이 필요한 행이 가려지지 않는다. 선택지 안의 값이므로 ADR-341 의 「선택지에 없는 값은 집계에서 뺀다」 에 걸리지 않는다.
- 한계에서 나오는 **파생 필드** (`limitPart` — id 있는 읽기 전용, 필요한 것만 만든다): 등급 · 잔여 · 사용률. 등급 필드는 ADR-341 의 선택지 필드 모양이다 — 그래서 Badge · StatusLight · Table 칸 · 필터 후보 값 · Chart 색이 341 의 소비자 경로로 읽는다.
- 요소:
  - **Meter**: `value` 가 그 필드에 연결되면 `minValue` · `maxValue` · `variant` 를 정의에서 받는다. `variant` 를 등급 필드에 직접 연결할 수도 있다 — ADR-341 의 `variant` 연결 (필드 토큰 하나 → 선택지의 등급) 대상에 Meter 를 더한다. 숫자 형식 · 단위는 ADR-341 의 `numberFormat` 이다. 「확인 불가」 행은 `minValue` · `maxValue` 를 정의에서 받지 않고 (요소의 값) `variant` 만 그 등급의 색을 받는다 — 막대 길이에 뜻이 없으므로 같은 행의 등급 · 잔여 칸이 사유를 보인다.
  - **ProgressBar**: `minValue` · `maxValue` 만 받는다. 등급 색은 없다 — S2 ProgressBar 에 `variant` 가 없고 (F12) 확장으로 더하지 않는다.
  - **Chart**: gauge 는 `bands` 의 기본값을, 값 축 차트는 한계 · 단계가 상수일 때 기준선의 기본값을 정의에서 받는다.
  - 요소에 직접 적은 값이 정의를 덮고, 지우면 정의로 돌아간다 (필드 정의 → 요소 override).
- 한 실물에 한계가 여러 행 (시간 · cycle · 달력) 이면: 한계 표의 관련 목록 (결정 2) 이 한계별 막대이고, 「가장 급한 것」 은 부모의 집계 필드다 — 등급 필드 (`limitPart.level`) 의 최대 (선택지 순서 = 급한 순서, `compareOptionOrder` — 결정 6 의 입력 표) 와 사용률 기준 첫 행의 값 (결정 6). 한계 두 행이 정상 · 초과면 부모는 초과다.
- 막대 위의 단계 눈금은 그리지 않는다 (사용자 결정 9). 그래서 이 ADR 은 `d2Provenance.ts` 에 항목을 더하지 않는다 — 반대안을 고르면 그 prop 이 composition 확장으로 들어간다.

### 9. 「파생 필드인가」 는 함수 하나가 답한다

- 파생 필드는 셋이다 — 계산 (`formula`) · 관련 행 집계 (`rollup`) · 한계 파생 (`limitPart`). 쓰기 거절 · 나가는 값에서 빼기 · 서버 직렬화 판정 · Data 패널 격자의 읽기 전용이 한 판정을 읽는다. `field.formula` 를 직접 보는 자리 (F14) 를 그 함수로 바꾸고 정적 게이트로 막는다.
- 파생 셀은 행 읽기 단계에서 행 사본에 쓴다 (계산 셀 · 참조 셀과 같은 자리). 순서는 결정 6 의 그래프 하나에서 나온 **필드 단위** 순서이고 표를 오간다 — 예: 부모 저장 값 → 자식의 참조 셀 → 자식 한계 파생 → 부모 집계 → 부모 계산 식. schema 하나씩의 순서 (`computedFieldOrder`) 는 그 안의 식 순서로만 남는다.

### 10. 삭제 동작은 선언하지 않는다

- 참조 대상 행을 지울 때의 비움 · 금지 · 같이 삭제는 서버의 참조 무결성이다. 여기서 선언하면 서버 규칙과 어긋난 두 번째 판정이 생기고, 「같이 삭제」 는 서버가 뜻하지 않은 삭제 요청을 만든다.
- 실행 중 삭제의 결과는 지금처럼 드러난다 — 가리키던 참조는 빈 값과 「대상 없음」 수 (F20), 서버가 거절하면 저장 오류 (ADR-324). 사용자 결정 10.

### 하지 않는 것

- 역방향 값의 저장 · 양쪽 표 동기 (대안 B).
- 배열 참조 타입 · 두 단계를 넘는 건너 읽기 · 집계의 집계.
- join 보기 · 자유 식 · 필드끼리 비교하는 일반 조건 (기간 조건이 덮는 범위 밖).
- 계산 식에서 참조 대상 · 다른 표 읽기.
- 서버 몫: 수명 누적 · 롤다운 · 도래 산정 (예측) · 단위 환산 · 기간 겹침 금지와 닫기 · 「현재 장착」 값의 저장 · 일자 기준 판 이력 · 삭제 연쇄와 금지 · 감항 판정.
- Meter 의 단계 눈금 부품 · ProgressBar 의 등급 색 · Table 칸 안의 막대 (칸 표시 종류는 ADR-341 소유 — 이 ADR 은 등급 필드가 선택지 칸으로 나온다는 것까지).
- 구성 대조 보기 (설계 구조 대 실물 구조) — 화면 조립의 일이지 관계 읽기의 선언이 아니다.
- Pages 시스템 collection 에 기간 · 집계 · 한계 선언 — 행을 저장하지 않는 표다 (ADR-337). 역방향 관련 목록의 대상으로는 읽힌다.

### 범위 밖

- 가져오기 규칙 추론 (이름 접미사 `_ID` · `_CD` + `_NM` · `_YN`, 감사 열 제외) 과 표 단위 동작 (실행 조건 · 확인창) 은 후속이다 — 방향은 ADR-341 의 「후속 방향」 절에 있다.
- 로그인 · 역할 · 현재 사용자 · Publish 인증 값 주입 · 변경자 기록은 별도 주제다 (이번 세 ADR 의 범위가 아니다 — 코드 대조에서 없음으로 확인).
- 필드의 선택지 · 등급 어휘 · 숫자 형식 · 기본 집계 (ADR-341), 계층 합계 · 자식 지연 조회 · 요청 형식 프리셋 (ADR-342).

### 위험 수용 근거

- 기술 MEDIUM 은 저장 모양이 닿는 표면의 수다. 평가는 있는 함수의 조합이고, 표면은 Phase 0 의 목록으로 닫는다 (breakdown §2).
- 성능 MEDIUM 은 자식 표를 한 번 훑는 비용이고 계산 셀 · 참조 셀과 같은 캐시 자리 (원본 행 배열 × 실행 키) 에 놓인다. HC3 이 재고, 넘으면 집계 필드를 화면에 그려진 것만 계산하는 자리로 옮긴다 (breakdown §6).
- 유지보수 MEDIUM 은 결정 9 의 함수 하나와 게이트가 받는다.

### 기각 사유

- **A 기각**: 뜻이 화면마다 복제된다. 「현재 유효」 의 경계나 주의 단계를 한 곳에서 고칠 수 없고, 행마다 다른 등급 색은 이 방식으로는 되지 않는다.
- **B 기각**: 서버가 정본인 데이터에서 역방향 열은 여기서 만든 파생 값인데, 그것을 행에 저장하면 편집 · 전송 경로에 섞인다 (HC2). mock 에서는 쓰기 하나가 두 표를 고쳐 히스토리 · 실행 저장소가 모두 그것을 알아야 한다.
- **C 기각**: 새 질의 언어다. 평가기 · 직렬화 · Code 보기를 다시 쓰고, 부풀림을 사용자가 스스로 피해야 하며, 닫힌 어휘 결정 (ADR-284 Decision 10) 을 뒤집는다.

> 구현 상세: [343-relation-read-reverse-list-period-rollup-limit-breakdown.md](../design/343-relation-read-reverse-list-period-rollup-limit-breakdown.md)

### 사용자 결정 12 건 (execute-adr 가 해당 Phase 에서 묻는다)

|  #  | 항목                                                           | 권장                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | 반대안                                                                                                                                                                                                                                                                                 | Phase |
| :-: | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---: |
|  1  | 다대다를 읽는 방법                                             | 관계 행 (중간 표) 을 건너 읽고, 배열 값은 조건으로 읽는다 — 이 분야의 다대다는 기간 · 수량을 가진 관계 행이고, 배열을 참조로 선언하면 「칸 하나 = 값 하나」 인 참조 셀이 깨진다                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 배열 참조 타입을 선언으로 지원 (셀이 목록이 되고 집계 규칙이 하나 더 는다)                                                                                                                                                                                                             |   2   |
|  2  | Canvas 에서 `!params` 조건의 표본                              | 상세 페이지로 선언된 페이지는 표본 항목의 key 로 거른 행, 아니면 조건을 건너뛰고 「표본」 표시 — 화면이 실제와 같은 모양으로 보인다                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 항상 건너뛴다 (Canvas 에 자식 표 전체가 보인다)                                                                                                                                                                                                                                        |   1   |
|  3  | 기간의 끝                                                      | 기본은 반열림 [시작, 종료), 기간마다 「종료일 포함」 을 켤 수 있다 — 서버 데이터가 두 관행을 모두 쓴다                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | 종료일 포함을 기본으로                                                                                                                                                                                                                                                                 |   3   |
|  4  | 「현재 유효」 를 서버로 보낼 수 없을 때                        | 여기서 판정하고 「이 기기의 시각 기준」 을 표시한다 — 화면이 비지 않고 근거가 보인다                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | 판정하지 않는다 (조건을 거절하고 안내만 — mock 데이터에서만 동작)                                                                                                                                                                                                                      |   3   |
|  5  | 도래 조건 `withinNext` 추가와 달 · 해의 달력 계산              | 넣는다 — 「30 일 안에 도래」 가 수명 관리의 기본 목록이고 지금은 뒤쪽만 된다. `withinLast` 의 결과가 달 · 해 단위에서 며칠 달라진다                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 토큰만 바인딩 보기에서 풀고 비교는 그대로 둔다                                                                                                                                                                                                                                         |   3   |
|  6  | 계산 식에서 참조 값 읽기                                       | 열지 않는다 — 잔여 · 사용률은 한계 파생 필드가 주고, 부풀림 규칙이 식 검증만으로 지켜진다                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | 한 단계 열기 (`'형번'.'한계' - '누적'` — 건넌 값을 합치는 계산 필드를 따로 막아야 한다)                                                                                                                                                                                                |   4   |
|  7  | 참조를 건넌 값의 합 · 평균 · 중앙값                            | 계산하지 않고 칸을 비운 뒤 사유를 안내한다 — 틀린 숫자가 말없이 보이는 것보다 낫다. **지금 되는 참조 열 합계가 비게 된다**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | 값은 내고 패널에 경고만                                                                                                                                                                                                                                                                |   4   |
|  8  | 여기서 계산한 값의 「참고」 표시                               | 저작 표면 (Data 패널 · 필드 피커) 에는 항상, API collection 위의 값은 실행 화면에도 (열 머리글 · 값 옆) 표시하고 필드에서 끌 수 있다                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | 저작 표면에만                                                                                                                                                                                                                                                                          |   4   |
|  9  | Meter 막대 위의 단계 눈금                                      | 그리지 않는다 — S2 Meter 구조에 없는 부품이고, 구간 그림은 Chart gauge 가 같은 선언을 읽어 보인다                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Meter 에 눈금 부품을 더한다 (composition 확장 prop + 새 부품 rule)                                                                                                                                                                                                                     |   5   |
| 10  | 참조 대상 행의 삭제 동작 선언                                  | 하지 않는다 — 서버의 참조 무결성이 정본이다                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 「금지」 만 선언해 실행 중 삭제를 여기서 거절한다                                                                                                                                                                                                                                      |   —   |
| 11  | 행에서 읽은 한계를 계산할 수 없을 때 (한계 ≤ 바닥 · 숫자 아님) | 등급 「확인 불가」 를 다섯째 선택지로 두고 순서는 조치와 초과 사이, 잔여 · 사용률 칸은 사유 「한계 값 확인 불가」 — 「정상」 으로 보이지 않고, 부모의 가장 급한 등급에서 확인된 초과만 이것을 이긴다                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | 등급을 빈 값으로 둔다 (빈 값 규칙과 같다 — 부모 집계에서 빠져 [정상, 확인 불가] 의 부모가 「정상」 으로 보인다). 같은 결정이 경로 한계의 대상 행이 없을 때도 덮는다 (권장 = 「확인 불가」, 반대안 = 빈 값)                                                                             |   5   |
| 12  | 기간 조건을 서버로 보내는 조건 (어느 기간 · 시간대)            | 기간 선언에서 「서버 기준일」 (`asOfServer`) 을 하나 고르고 그 기간의 맨 위 「그리고」 `validAt` 하나만 `suffix` 인자로 보낸다. 인자에는 시간대 자리가 없으므로 시간대 없이 뜻이 하나인 값만 싣는다 — 「날짜만 기간」 (`dateOnly`) 이면 보는 사람의 지역 날짜, 아니면 「현재」 · 시각 (절대 순간) 만. `body` 는 기간 항목에 보는 사람의 시간대 (`timeZone`) 를 싣고, 그것을 받는다는 endpoint 선언 (`periodTimeZone`) 이 있을 때만 보낸다. 그 밖의 기간 조건은 `PERIOD` 경고와 함께 전량 로드 뒤 여기서 판정 (상한을 넘으면 보기 거절) — 기간이 둘인 표 (장착 · 보증) 에서 서버가 다른 기간으로 거르지 않고, 서울 · UTC 두 사람이 같은 날짜로 조회해도 각자의 로컬 결과와 같은 행을 본다. **선언이 없는 `body` endpoint 와 시각 있는 기간의 날짜 기준 값은 Round 1 설계에서 서버로 보내던 조건이 로컬 판정으로 바뀐다** | 기간마다 서버 인자를 따로 둔다 (ADR-342 의 기준 시각 자리가 기간 수만큼 는다). 시간대는 싣지 않고 서버의 시간대로 판정하며, 「현재」 는 언제나 서버 것 (`asOfNowValue`) 그대로 싣는다 (요청이 그대로 서버로 가지만, 날짜 경계의 행에서 보는 사람의 시간대와 다른 결과가 말없이 나온다) |   3   |

### 다른 두 ADR 에 요구하는 것

- **ADR-341**: (1) `tone` 의 값 집합이 S2 Meter `variant` 넷을 포함하거나 대응표를 준다. (2) 선택지 필드의 모양 (`options` — 값 · 라벨 · 등급) 을 파생 필드가 쓸 수 있고, 선택지 순서를 비교하는 함수 `compareOptionOrder` 를 공개한다 (등급과 선택지 입력 집계의 최소 · 최대 — 결정 6 · 8). (3) `variant` 를 필드에 연결하는 자리 (대상 목록 · 해석 함수 · override 순서) 를 하나로 둔다 — Badge · StatusLight (341) 에 이 ADR 이 Meter 를 더한다. ProgressBar 는 더하지 않는다 (S2 에 `variant` 가 없다). (4) `numberFormat` · `visibility` · `titleField` 를 읽는 함수를 공개한다. (5) 필드의 「집계할 수 있는가」 판정 (`aggregate`) 에 이 ADR 의 「건넌 값」 사유를 더할 수 있게 한 함수로 둔다.
- **ADR-342**: (1) 기간 조건의 요청 자리 — `body` 는 조건 트리의 한 항목 (항목 모양은 이 ADR 결정 4 — `timeZone` 포함, 342 는 그대로 싣는다) 이고, 그 계약을 받는다는 endpoint 선언 `periodTimeZone: true` 를 `querySerialization` 표에 둔다 (없으면 `PERIOD`). `suffix` 는 기준 시각 인자 하나 (`asOfServer` 기간의 맨 위 「그리고」 `validAt` 만 — 값은 결정 4 의 「`suffix` 인자의 값」: `dateOnly` 기간이면 보는 사람의 지역 날짜 (「현재」 도 `asOfNowValue` 대신), 아니면 「현재」 · 절대 순간만, 실리는 글자로 판정. 그 밖은 `PERIOD`). (2) 응답에서 서버 현재 시각을 읽는 자리. (3) 목록 조건 (`oneOf`) 의 싣는 방식과 한 요청의 값 수 상한 — 반복 행의 관련 목록 · 집계가 key 묶음으로 묻는다. (4) 지연 조회한 자식 행 (`childrenOf`) 도 파생 셀이 붙는 행 원본 목록에 넣는다. (5) 계층 합계 (`treeTotals`) 가 집계 필드 열을 만났을 때의 규칙 — 이 ADR 은 그 필드가 「부모 행의 값」 이라는 표식만 준다.

## Risks

| ID  | 위험                                                                                                                                                                                                                                                                                                                                                             | 심각도 | 대응                                                                                                                                                                                                                                                                                                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | 파생 셀 (집계 · 한계 파생) 이 저장 · 편집 · 전송에 섞인다 — 판정이 `formula` 만 본다 (`catalog/runtime/catalogPreviewSession.ts:1525-1526` · `collections/intake/outgoing.ts:20` · `collections/view/serialize.ts:293` · `catalog/document/validation.ts:476 · 2690`)                                                                                            |  HIGH  | 결정 9 의 함수 하나 · G4 — 편집 · 저장 · `callEndpoint` body · Form 제출에 파생 셀 0 (원복 RED) · `formula` 직접 판정 정적 게이트                                                                                                                                                                           |
| R2  | 바깥 항목마다 다른 조건이 같은 보관 키로 섞여 다른 항목의 관련 행이 보인다 (`catalog/runtime/compositionRoot.ts:2762` 보관 키 · `catalog/runtime/viewQuery.ts:145-166` 요청 키 · `catalog/runtime/dataBinding.ts:807-812` 결과 키 · `catalog/resolution/resolver.ts:3944-3954`)                                                                                  |  HIGH  | 결정 1 — 키에 풀린 값 · G1 (바깥 항목 둘이 같은 목록 정의로 다른 행 · 경로 이동 뒤 이전 항목의 행 0)                                                                                                                                                                                                        |
| R3  | 틀린 숫자가 말없이 보인다 — 부풀린 합 · 부분 행의 집계 (`collections/view/evaluate.ts:742` `viewAggregateOf` · `catalog/runtime/tableGroupRows.ts` 묶음 집계 · `catalog/runtime/dataBinding.ts` 합계 행 · `catalog/runtime/catalogPreviewSession.ts:3330-3408` 부분 로드)                                                                                        |  HIGH  | 결정 6 의 규칙 셋 · HC1 · G4 (머리 → 줄 → lot 줄 반례에서 건넌 합 0 건 · 부분 로드에서 빈 칸과 안내)                                                                                                                                                                                                        |
| R4  | 지난 기준 시각으로 「현재 유효」 를 판정한다 — 시계 셋 · 날짜 없는 결과 키 · 날짜만 넣은 키 (같은 날 안의 갱신) (`collections/view/comparison.ts:650` · `collections/formula/computeCells.ts:130` · `catalog/runtime/filterRelativeDates.ts:64-67` · `catalog/runtime/dataBinding.ts:807-812`)                                                                   |  HIGH  | 결정 5 · G3 (기준 시각을 넘기지 않는 평가 호출 0 — 정적 · 날짜 넘김 뒤 결과가 바뀜 · 같은 날 만료 반례 · 경계 값 표)                                                                                                                                                                                        |
| R5  | 집계 필드 · 반복 행 관련 목록의 비용 (부모 × 자식)                                                                                                                                                                                                                                                                                                               |  MED   | G4 측정 (HC3). 넘으면 breakdown §6 의 자리 이동                                                                                                                                                                                                                                                             |
| R6  | Canvas 의 표본 동작을 결함으로 잘못 읽는다                                                                                                                                                                                                                                                                                                                       |  MED   | 「표본」 표시와 깨진 조건의 구분 (결정 1) · `/cross-check` 판정 기준에 설계된 비대칭으로 기록 · G1                                                                                                                                                                                                          |
| R7  | ADR-341 의 등급 · 선택지 · 파생 prop 자리가 정해지기 전에 한계 (결정 8) 를 구현한다                                                                                                                                                                                                                                                                              |  MED   | 구현 순서 341 → 343. Phase 5 의 착수 조건 = 341 의 해당 Phase 종결. Phase 1 ~ 4 는 341 없이 된다                                                                                                                                                                                                            |
| R8  | ADR-342 의 요청 항목이 없는 동안 (또는 `asOfServer` 가 아닌 기간 · `periodTimeZone` 이 없는 `body` endpoint · 시간대 없이 뜻이 하나가 아닌 `suffix` 기준 값에서) 기간 · key 묶음 조건이 서버로 가지 않는다                                                                                                                                                       |  MED   | 없을 때의 동작이 정해져 있다 — 여기서 판정 + 안내 (결정 4 · 5), 전체 불러오기 + 상한 (결정 2). G3 · G2 가 그 경로를 시험                                                                                                                                                                                    |
| R9  | 지금 동작이 바뀐다 — 참조 열 합계가 빈다 (F17) · `withinLast` 의 달 · 해 결과 · UTC 날짜를 쓰던 비교의 날짜                                                                                                                                                                                                                                                      |  MED   | 사용자 결정 5 · 7 로 확인. ADR-338 live 하니스의 합계 기대값을 같은 Phase 에서 고친다. CHANGELOG 에 사용자 가시 변경으로 기록                                                                                                                                                                               |
| R10 | 파생 필드 사이의 순환 (계산 ↔ 집계 ↔ 다른 표의 집계 ↔ 한계 파생 — 집계 → 한계 파생 → 한계 → 집계, 경로 한계가 읽는 대상의 계산 필드를 지나는 것 포함). 지금 검사는 schema 하나 안의 식만 본다 (`collections/formula/computeCells.ts:22-55` · `catalog/document/validation.ts:705-716` · 참조 셀이 대상의 계산 필드를 싣는 `collections/referenceCells.ts:84-90`) |  HIGH  | 결정 6 — (collection, 필드 id) 노드의 그래프 하나로 정의에서 거절 (`DERIVED_CYCLE`), 펼침은 참조 경계를 넘고 「한계 파생 입력의 펼친 의존에 집계 0」 은 따로 판정 · 평가 순서도 같은 그래프 (결정 9) · G4 (`where` 경로 순환) · G5 (부모 `peak` → 자식 `ratio` → 자식 한계 → 부모 `capAlias` → `peak`) 반례 |
| R11 | 문서 contract 가 오른다 (새 키 · 조건 모양)                                                                                                                                                                                                                                                                                                                      |  LOW   | 개발 단계 결정 — 변환 코드 없이 올린다. 번호는 구현 때 정하고 push 전에 origin 과 겹침을 확인한다                                                                                                                                                                                                           |

## Gates

측정 5 질문 (`measurement-validity.md`): 대상 = 실제 Builder 문서 (엔진 · 부품 · 장착 이력 · 한계 네 표) 와 HC3 조건의 합성 데이터 (규모 부하 전용). 불리 케이스 = 자식 행 교체 · 바깥 항목 전환 · 부분 로드 · 날짜 넘김 · 빈 시작과 빈 끝 · 같은 key 중복 · 3 단 구조의 건넌 합. 대조군 = 선언이 없는 같은 표 (같은 입력의 변경 전후). oracle = 값은 작은 표에 하드코딩한 기대값, 화면은 Preview · Publish 의 실제 DOM 과 Canvas record 를 따로 읽는다. 측정 조건 (기기 · node · warm-up · 횟수 · 4x CPU throttle 환산) 을 결과에 같이 적는다.

| Gate | 시점    | 통과 조건                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 실패 시 대안                                                             |
| ---- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| G0   | Phase 0 | breakdown §2 의 목록 확정 (조건 값을 읽는 자리 · `formula` 직접 판정 · 「오늘」 을 읽는 자리 · 집계가 도는 자리 · 행 원본) · 미확인 3 건 확정 · HC3 대조군 기준선 · ADR-341 · 342 의 확정 이름 대조                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | 목록이 닫히지 않으면 Phase 1 에 들어가지 않는다                          |
| G1   | Phase 1 | `!params` · `!row` 가 로컬 · 요청에서 같은 행 · 바깥 항목 둘이 같은 목록 정의로 서로 다른 행 (보관 · 요청 · 결과 키) · 경로 이동 뒤 다시 읽고 이전 항목의 행 0 · Canvas 표본 (선언 있음 = 표본 항목의 행 · 없음 = 건너뜀 + 「표본」, 깨짐 수 0) · 보기의 `!event` · `!item` 은 여전히 깨진 조건 · 원복 RED                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 보관 키에 바깥 항목을 못 넣으면 바깥 항목이 있는 읽기는 보관하지 않는다  |
| G2   | Phase 2 | 문서 · 행 어디에도 역방향 값이 없다 (정적 + 저장 payload) · 「관련 항목」 명령 = 연결 + 조건 한 step, Undo 한 번 · 반복 행 안의 관련 목록이 자식 표를 한 번만 훑는다 (호출 수) · API 한 항목 = 조건이 실린 요청 하나 · 상한 초과 = 행 없음 + 안내 · 관계 행 건너 읽기 (역 1 + 정 1) 가 세 표면에서 같은 글자                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 반복 행의 요청 묶음이 안 되면 전체 불러오기 경로만 남긴다                |
| G3   | Phase 3 | 기간 경계 값 표 (시작 = 기준 · 종료 = 기준 · 빈 끝 · 빈 시작 · 날짜만 대 시각 · 종료일 포함) · 기준 시각을 넘기지 않는 평가 호출 0 (정적) · 날짜가 넘어가면 같은 행으로 결과가 바뀐다 · 끝 정규화 반례 (종료일 포함 12/12 행: `[12/12, 12/13)` 과 겹침 · 12/12 정오 `validAt` 유효 · 12/13 0 시 무효) · 같은 날 만료 (종료 12:00 행, 같은 원본 배열에서 기준 11:59 → 12:01 갱신 = 유효 행 1 → 0) · `body` 요청의 행 = 로컬 결과의 행 · `suffix` 기간 (장착 기간 `asOfServer` · 보증 기간에 각각 `validAt` → 인자에는 장착 기간 것만, 보증 기간은 `PERIOD` + 전량 로드 + 로컬 판정, 상한 초과 = 보기 거절 · 행 0) · `asOfServer` 둘 = 문서 검증 거절 · 시간대 반례 (행 12/11 16:00 ~ 17:00 UTC · `validAt 2026-12-12`: 로컬은 `Asia/Seoul` 포함 · `UTC` 제외, `periodTimeZone` endpoint 의 `body` 는 항목의 `timeZone` 이 둘로 갈려 서버 결과 = 각자의 로컬 결과, 선언 없는 endpoint 는 기간 항목 0 + `PERIOD` + 로컬 판정) · `suffix` 인자 값 (`dateOnly` 기간의 「현재」 = 12/11 16:30 UTC 에 서울 `2026-12-12` · UTC `2026-12-11`, `dateOnly` 아닌 기간의 날짜 기준 값 · `compactDate` 표기의 시각 기준 값 = 인자 0 + `PERIOD`) · 상대 날짜 토큰이 바인딩 보기에서 풀림 · `withinNext` 와 달력 계산 · 원복 RED | 서버 인자가 없으면 로컬 판정 + 안내 경로로 닫는다 (ADR-342 뒤 다시 확인) |
| G4   | Phase 4 | 집계 필드 값 = 하드코딩한 기대값 (집계 9 종 · 조건 · 「현재 유효 행만」) · 건넌 값 입력 · 집계의 집계 정의 거절 · `where` 의 참조 경로 조건 거절 (`<부모 참조>.capAlias > 0` → 정의 거절) · 3 단 반례에서 건넌 합 0 건 (칸 빔 + 사유) · 같은 날 만료 (종료 12:00 자식 행, 같은 원본 배열에서 기준 11:59 → 12:01 갱신 = 부모의 「현재 유효 행만」 개수 1 → 0) · 부분 로드 = 빈 칸 + 안내 · 편집 · 저장 · `callEndpoint` body · Form 제출에 파생 셀 0 · `formula` 직접 판정 0 (정적) · HC3 (증분 p95 ≤ 16 ms · memo hit ≤ 0.1 ms)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | HC3 초과 = breakdown §6 의 자리 이동 뒤 다시 측정                        |
| G5   | Phase 5 | 등급 경계 값 표 (두 방향 · 값 · 백분율 · 경로 한계) · 빈 한계 반례 (값 있음 + 경로 한계의 대상 행 없음 → 「확인 불가」, [정상, 대상 없는 행] 의 부모 max = 「확인 불가」 · 대상 행은 있는데 한계 칸이 빔 → 빈 값, 부모 = 「정상」) · Meter 가 받는 `variant` 가 S2 타입 안 (`d2S2Alignment` 통과 · 새 prop 0) · 요소 override 가 이기고 지우면 정의로 · 등급 필드가 341 의 선택지 소비자에서 색 · 라벨로 · 등급 집계 (한계 두 행 정상 · 초과 → 부모 최대 = 초과, [정상, 확인 불가] → 확인 불가, [초과, 확인 불가] → 초과) · 한계 파생 입력 표 밖 (`ratio` 의 합) 과 순환 (자식 한계가 자식 집계 필드를 읽는 등급을 부모가 집계 · 부모 `peak` = 최대 (자식 `ratio`), 자식 한계 = `<부모 참조>.capAlias`, 부모 `capAlias` = `peak` → `DERIVED_CYCLE`) 과 순환 아닌 참조 너머 집계 (부모 `capAlias` = 다른 집계 `count`) 정의 거절 · 한계 = 바닥 (참조에서 읽은 한계 0 · 바닥 0 · 값 0 → 잔여 · 사용률 빈 칸 + 「한계 값 확인 불가」, 등급 「확인 불가」, NaN 0 건) · 상수 한계 ≤ 바닥 문서 검증 거절 · Canvas = Preview (`/cross-check`)                                                                                                                                                                           | 341 미종결이면 Phase 5 를 시작하지 않는다 (R7)                           |
| G6   | Phase 6 | live (실제 Builder · Preview · Publish): 엔진 상세 페이지에 「관련 항목」 으로 장착 이력 표 → 다른 엔진으로 이동 → 「현재 유효만」 → 엔진 목록에 부품 수 · 가장 급한 등급 → 한계 행마다 Meter 색 → 필드에서 주의 단계 변경이 모든 화면에 반영 · page error 0 · Code 보기 출력 · `pnpm codex:preflight` · `pnpm docs:stale-symbols`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | 실패 항목을 해당 Phase 로 되돌려 수리한다                                |

### Live Exercise

2026-12-14 · 실제 Builder (Chrome · Playwright, 새 프로젝트, `apps/builder/scripts/adr343-live.mjs`) **24/24** · 페이지 오류 0. 엔진 · 부품 · 장착 이력 표를 명령으로 만들고 나머지는 화면을 거쳤다.

- **Phase 1 · 2 (경로 · 바깥 항목 · 관련 목록)**: 엔진 상세 `/engines/:id` 의 부품 목록이 Canvas 에서는 표본 항목 (e1) 을, Preview 에서는 경로를 따라 /engines/e2 → p3, /engines/e1 → p1 · p2 (목록이 떠 있는 채 경로 변경도). 엔진 목록의 행마다 자기 부품 목록 (`!row`). 표 연결 선택지에 「관련 항목」 (장착 이력이 가리키는 쪽 이름) 이 나오고 고르면 연결과 조건이 한 번에 걸리며 Undo 한 번으로 모두 돌아간다. 행의 관련 목록은 참조 셀로 부품 열을 읽는다.
- **Phase 3 (기간)**: 표 설정 「Valid periods」 에서 기간을 추가해 시작 · 끝 필드를 고르면 `periods` 가 쓰이고, 목록의 「현재 유효만」 이 유효한 행만 남기며 (Canvas · Preview) Undo 가 되돌린다.
- **Phase 4 (집계)**: Engines 의 집계 열 (개수 · 첫 값) 이 Data 패널에서 파생 열 (`data-computed`) 로 보이고 열 편집기에 「Related rows」 구획이 켜진 채 있으며, Preview 의 엔진 행이 `n=2 first=m1` · `n=1 first=m3`.
- **Phase 5 (한계)**: 숫자 열 `used` (75 · 95) 의 열 편집기에서 「Read the value against a limit」 를 켜면 `limit.max = 100` 이 문서에 쓰이고, 「Create grade field」 가 등급 필드 (다섯 선택지 순서대로) 와 사용률 필드를 한 번에 만든다. 주의 70 · 조치 90 · 천장 120 으로 바꾸면 Preview 목록이 `level=Caution` · `level=Action needed` (사용률 0.625 · 0.79…) 이고 값이 필드인 Meter 가 `aria-valuemax=120` · 색 notice / negative. 격자의 파생 열 넷 (집계 둘 · 등급 · 사용률) 머리글에 「Ref.」 표시.
- **회귀 live**: `adr338-live` 18/18 · `adr338-server-live` 9/9 · `adr337-g3-live` 38/38 · `adr339-live` 전부 PASS (page error 0).
- **Preview DOM (jsdom 하니스)**: API 컬렉션의 한계 파생 열 머리글에 「ref.」 표지 (샘플 컬렉션엔 없음).
- **최초 승격 당시 브라우저에서 확인하지 못한 것**: API 묶음 요청 (`oneOf`) 은 `fetch` 대역을 쓴 단위 · 통합 테스트로만 확인 (실제 서버 · 브라우저 0) · 실행 화면의 「참고」 머리글 표지의 live (jsdom 까지) · Canvas 의 Meter 표시 · Chart 「한계에서 채우기」 (만들지 않음) · Code 보기 출력의 브라우저 확인 (생성기 단위 테스트까지).
- **단위 · 회귀**: shared 4,442 중 실패 5 — 이전과 같은 목록 (`componentRulesTable.static` · `adr344HelperDefinitions` 2 · `adr336ScheduleBaseline` 는 Phase 1 때 HEAD 와 같음을 확인, `rangeCalendarSelection.static` 은 이 변경이 건드리지 않는 CSS). builder 15,580 중 실패 11 — `adr319PreviewCost` · `s2C1EnumValues` · `panelStepReading.static` (`CatalogAccessibilitySection.tsx`) · `actionIcons.static` (`fieldEditor.ts`) 는 가리키는 파일이 이 변경에 없고 HEAD 와 같다고 본다, browser chart 3 · parity 2 (글꼴 이름), `interactionWhenReach` Chart 2 는 단독 실행 시 통과 (전체 실행에서만). type-check shared · builder PASS. `pnpm docs:stale-symbols` 통과.

#### Round 4 수리 검증 (2026-12-14)

- Chrome Playwright `adr343-live.mjs` 26/26. 기준일에 `2000-07-01`을 입력하면 2행이 보이고 Undo 두 번으로 현재 유효한 1행, 전체 3행이 차례로 복원된다.
- 같은 하니스의 로컬 확장 실행 28/28. Canvas와 Preview에서 두 부모의 OR 집계가 2건과 1건, 선택지 최대가 각각 `a`, 앞선 잔여를 한계로 읽은 사용률이 각각 0.5였다. 연결 패널의 미등록 값 1개 제외 안내와 Meter의 주황·빨강 표시를 확인했다.
- 로컬 HTTP 서버를 연결한 실제 Preview에서 `e1`과 `E1`의 행을 구분했다. 한 조각이 잘린 뒤 다른 조각이 HTTP 500으로 실패하자 네 목록 모두 오류를 표시했다. `total` 누락 시 개별 재조회로 복원했다. 세 시나리오 모두 페이지 오류 0건. Publish 화면과 외부 운영 서버는 이번 검증 범위에 포함하지 않았다.

## Consequences

### Positive

- 상세 페이지에 「이 항목에 달린 것」 을 목록 · 표로 놓을 수 있다. 사용자는 「관련 항목」 에서 고르기만 하고 조건은 자동으로 걸린다.
- 「현재 유효」 · 주의 단계 · 「가장 급한 한계」 가 데이터에 한 번 정해지고 그것을 읽는 모든 화면이 같이 바뀐다.
- 행마다 다른 등급 색이 Meter 와 (341 의 경로로) Badge · StatusLight 에 나온다.
- 역방향 값이 어디에도 저장되지 않아 서버가 정본인 데이터와 어긋날 값이 없다.
- 이미 있던 약점 넷이 같이 닫힌다 — 「오늘」 을 정하는 시계 셋 (F10), 날짜가 넘어가도 남는 보기 결과 (F10), 참조 열 합계의 부풀림 (F17), 뒤쪽만 되는 날짜 비교 (F11).

### Negative

- 파생 필드 종류가 셋이 된다. 행을 쓰는 새 경로는 파생 판정 함수를 지나야 한다 (G4 가 막는다).
- 집계 필드가 있는 표는 자식 표를 불러와야 값이 나온다 (요청이 는다). 상한을 넘으면 값이 비고 서버 필드를 쓰라는 안내가 나온다.
- 지금 값이 나오던 참조 열 합계가 비게 된다 (사용자 결정 7).
- 서버로 보내지 못한 「현재 유효」 는 기기 시각으로 판정된다 — 표시는 붙지만 서버 판정과 다를 수 있다. 시간대를 받는다는 선언 (`periodTimeZone`) 이 없는 `body` endpoint 의 기간 조건도 서버로 가지 않아 전량 로드가 는다 (사용자 결정 12).
- 한계 표시 (결정 8) 는 ADR-341 이 끝나야 시작할 수 있다.
- 문서 contract 가 오른다 (옛 프로젝트는 열리지 않을 수 있다 — 개발 단계 결정).
