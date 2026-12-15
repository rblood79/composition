# ADR-338: 참조 열을 따라 읽기 — 목록의 읽는 자리가 참조 대상 행의 값을 읽는다 (「Page」 열은 그 한 경우)

## Status

Implemented — 2026-12-10 (Phase 0 ~ 5 · G0 ~ G4 통과 · 사용자 승인 — 아래 `### Live Exercise`). Accepted — 2026-12-10 (Proposed 2026-12-10 → Accepted 2026-12-10: 사용자 착수 요청 `/execute-adr 338`, 최신 리뷰 Round 3 종결 — pending 0 · HIGH 전부 fixed · LOW deferred 1)

> **[ADR-347](../347-reference-key-uniqueness-limit-unit-compatibility.md) 이 결정 2 를 바꿨다 (2026-12-16)** — 같은 key 의 대상 행이 둘 이상이면 첫 행이 아니라 「모호」 다: 참조 칸 · 보기 경로 · 규칙 값 · 한계가 그 key 를 어느 행에도 귀속하지 않는다 (`viewTargetMatch` — `viewTargetRowOf` 를 대체).

> **Phase 0 ~ 5 구현 끝 (2026-12-10)**: G0 ~ G4 의 실행 결과는 아래 `### Live Exercise` 와 [breakdown §8](../design/338-reference-field-path-read-breakdown.md). 사용자 결정 5 건은 모두 권장안이다 (대상 행 없음 = 타입별로 지금 그대로 · 한 단계 · 이미 만든 key 연결 Text 는 그대로 · 격자의 참조 칸 = 대상 행 이름 · 참조된 API 표도 함께 불러옴).
>
> 구현 판독 (Round 4) HIGH 2 · MEDIUM 1 을 고쳤고, 수리 검증 (Round 5) 이 HIGH 1 · MEDIUM 1 을 더 찾았다. 둘 다 고쳐 재현 파일 · 원복 RED · live 로 확인했지만 판독자가 다시 보지는 않았다. 수리 검증이 HIGH 0 이 아니어서 이 상태를 사용자에게 보고했고, 사용자가 승격과 본문 이동을 승인했다 (2026-12-10).

> **리뷰 Round 1 (codex, 2026-12-10)** — [기록](../reviews/338.md): HIGH 2 · MEDIUM 3, 실행자가 다섯 건 모두 코드로 확인하고 반영했다.
>
> - HIGH: 규칙 값 `!item.<key>` 는 항목 전체를 넘기므로 항목에 셀을 붙이면 요청 body · append 로 샌다 → 항목 전체는 원본 그대로, 하위 경로를 읽을 때만 셀에서 읽는다 (Decision 5 · G3).
> - HIGH: 따로 들어오는 행 (서버 고정 행 · 서버 묶음의 하위 행 · 중첩 자식 행) 은 입구에서 붙인 셀을 받지 못한다 → 셀이 붙는 행 원본을 넷으로 적었다 (F17 · Decision 3 · G2).
> - MEDIUM: 평면 셀만으로는 Table 열의 필터 · 묶기 메뉴와 타입별 정렬이 안 된다 → 읽는 표의 schema 에 셀의 필드를 낸다 (F20 · Decision 3).
> - MEDIUM: 「자기 값을 덮지 않는다」 는 「Page」 토큰의 지금 결과를 바꾼다 → 충돌은 타입별로 지금 결과를 유지한다 (Decision 3).
> - MEDIUM: 필드 id 는 프로젝트 전역에서 유일하지 않다 → 대상 필드를 전역 색인에 단독 등록하지 않고 경로 항목으로 등록한다 (F18 · Decision 7).
> - 미확인 5 건은 코드로 확정됐다 (Context 의 「확정」). LOW deferred 1 (성능 측정의 프레임 총비용 A/B · 힙 상태 — Phase 2 측정 때 적용).
>
> **리뷰 Round 2 (codex 수리 검증, 2026-12-10)** — HIGH 1 · MEDIUM 1 (HIGH 0 이 아니다). Round 1 의 2 · 4 는 닫혔고, 1 · 5 는 수리끼리 겹치는 자리에 문제가 남았다. 실행자가 코드로 확인하고 반영했다 — 이 반영의 검증은 아래 Round 3.
>
> - HIGH: 하위 경로가 객체 · 배열을 돌려주면 (`!item.<key>.children`) 셀 사본의 파생 셀이 요청 body 로 나간다 → 규칙 값은 셀 사본을 쓰지 않는다. 원본을 걷다가 참조 열의 값에서 경로가 이어질 때만 대상 행의 그 필드를 읽는다 (Decision 5 · G3).
> - MEDIUM: 파생 schema 필드의 합성 id (`참조id__대상id`) 가 같은 글자의 원본 id 와 겹쳐 기존 토큰 · 필터가 다른 필드를 읽는다 → 파생 필드는 id 를 갖지 않고 두 필드 id 의 `path` 를 갖는다. 전역 색인에는 경로 항목으로만 들어간다 (Decision 3).
> - LOW: breakdown 의 「겹치는 id 발급 경로를 고친다」 가 본문의 범위 밖 선언과 어긋났다 → 문구 정정.
>
> **Round 2 수리 보강 (codex, 2026-12-10 — 사용자 요청, 새 판독 라운드 아님)**: 위 HIGH · MEDIUM 의 수리안을 Codex 가 본문 · breakdown 에 보강했다 (규칙 읽기는 원본 children 의 객체 동일성과 다중 선택의 순서를 보존 · 경로 색인은 단독 id 색인과 분리 · Table 은 원본 `[id]` / 파생 `path` 전달). 최소 실행 6 assertions 통과 — 참조를 따라 읽는 새 구현의 실행 결과는 아니다 ([기록](../reviews/338.md)).
>
> **리뷰 Round 3 (codex, 2026-12-10 — 사용자 재요청 `review-adr 338`)** — HIGH 0 · MEDIUM 1. Round 2 의 HIGH (자식 배열 유출) · MEDIUM (합성 id 충돌) 수리가 설계상 해소됐음을 판독자가 확인했다 (최소 실행 7 assertions). 수리 검증이 HIGH 0 이므로 실행자가 설계 리뷰의 닫힘을 선언한다 — pending 0 · HIGH 전부 fixed · LOW deferred 1. 상태는 Proposed 그대로다 (Accepted 는 사용자 착수 요청 때).
>
> **Round 3 수리 반영 (codex, 2026-12-10 — 사용자 요청)**: 원본 점 key 충돌 시 Table 표시값과 열 메뉴가 다른 값을 읽는 MEDIUM 1 건을 반영했다. 새 Table 열 메뉴의 읽기는 표시 셀과 같은 타입별 충돌 정책을 사용하고, 기존 저장된 보기 · FilterBar 조건의 참조 읽기는 유지한다 (Decision 3 · G2 · breakdown Phase 2). 설계 반영이며 제품 구현 · live 검증은 아니다 ([기록](../reviews/338.md)).

- 사용자 요청 (2026-12-10) — 방향을 정한 사용자 원문, 대화 순서대로:
  - ADR-337 코드 정리 보고의 「건너뛴 것」 두 항목을 인용한 뒤 「범위와 구조 변경이라는 제약조건 을 제외하면 하는것이 맞는 것인가?」
  - 답 (네 항목 판정 — 1번 = 경로 해석기에 reference 건너가기 일반화, 「맞음 · 별도 ADR」) 뒤 「권장 순서는 1번을 별도 ADR로 진행」
- 범위는 그 1번 하나다. 같은 답의 2번 (내비 prop 표를 한 곳으로) 은 이 ADR 에 넣지 않는다. 3번 · 4번은 「하지 않는 편이 낫다」 로 답했고 여기서도 하지 않는다 — 「Page」 타입의 저장 형태 (ADR-337 사용자 결정 4) 는 그대로다.
- 선행 ADR 과의 관계 (fork 점검 4 질문 — 사용자가 이번 요청으로 직접 지시한 분리):
  1. **base / 응용**: [ADR-284](284-data-view-filter-sort-group-query.md) Decision 4 (참조 필드와 필드 id 경로) 가 base 다. [ADR-337](337-pages-system-collection-navigation-binding.md) Decision 5 (「Page」 열 옆의 `name` · `route` 셀) 는 대상이 Pages 로 고정된 그 한 경우다. 이 ADR 은 base 의 읽기 범위를 보기 (조건 · 정렬 · 묶기) 밖의 읽는 자리로 넓힌다. 두 ADR 모두 대체하지 않는다.
  2. **schema 직교성**: 새 저장 스키마가 없다. 「Page」 타입은 참조의 specialization (대상을 저장하지 않는다) 그대로다.
  3. **선행 전제 reverse 검증**: ADR-337 사용자 결정 4 는 「다른 collection 참조로 일반화하는 것은 이 ADR 밖이다」 로 적었다 — 337 은 338 에 의존하지 않는다. 코드에서도 page 열은 이미 참조 경로에 올라타 있다 (`collections/view/evaluate.ts:118-123` — `viewRunSchema` 가 page 열에 Pages 참조를 준다). 의존 방향 반전은 없다.
  4. 위 세 답을 이 절에 적은 뒤 리뷰에 들어간다.

## Context

### 도메인

**D1 · D2 · D3 는 바꾸지 않는다.** 대상은 데이터 층의 행 읽기 경로다.

- D1: 목록 컴포넌트의 DOM · ARIA 는 RAC 그대로다.
- D2: 새 prop 이 없다. 연결은 기존 `NodeEntry.binding` 과 `{field}` 템플릿이다.
- D3: catalog rule 그대로다.
- 대칭: Canvas 와 Preview · Publish 가 같은 행 읽기 함수 (`catalogBoundRows`) 를 지난다. 이 ADR 이 붙이는 값도 그 함수 안에서 붙는다.

### 문제

참조 열 (다른 collection 의 행 key 를 담는 열) 을 따라 대상 행의 값을 읽는 방법이 지금 셋이고, 서로 다른 자리에서만 된다.

| 방법                          | 되는 자리                                                          | 안 되는 자리                                |
| ----------------------------- | ------------------------------------------------------------------ | ------------------------------------------- |
| 보기 경로 `[teamId, name]`    | 보기의 조건 · 정렬 · 묶기 · 집계, Table 열 필터                    | 항목 템플릿 · Table 칸 · Chart 축 · 규칙 값 |
| key 연결 노드 (`binding.key`) | 행 템플릿 안에 따로 넣은 Text 가 대상 collection 의 한 행을 읽는다 | 항목 자신의 prop (`href` · `textValue`)     |
| 「Page」 열의 셀              | 모든 읽는 자리 — 단 `name` · `route` 두 값, 대상은 Pages 뿐        | 일반 참조 열                                |

그래서 사용자가 겪는 일:

- 「주문」 목록에서 `{teamId.name}` 을 적으면 빈 글자가 나온다. 같은 값을 조건으로는 쓸 수 있다.
- 메뉴 표가 Pages 를 일반 참조 열로 가리키면 항목에 이름 · 경로가 나오지 않는다. 「Page」 타입일 때만 된다.
- 「참조 값 표시」 는 항목 안에 Text 노드를 하나 더 넣는 방식이라, Link 의 `href` 처럼 항목 자신의 값에는 쓸 수 없다.

### 코드 사실 (2026-12-10 조사, HEAD `b943b8ec8` — 줄 번호는 Phase 0 에서 다시 맞춘다)

| #   | 사실                                                                                                                                                                                                                                                                                               | 위치                                                                                                                                                  |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | 묶인 행에서 값을 읽는 production 자리는 26 묶음이다. 참조를 스스로 따라가는 곳은 셋뿐이다 (보기 계산기 · 필터 트리 · Code 보기의 보기 조건).                                                                                                                                                       | breakdown §2 표                                                                                                                                       |
| F2  | 12 묶음은 행의 평면 key 만 읽는다 (Table 칸 · 정렬 · 검색 · 묶음 행 · 역할 · Chart · 일정). 스키마도 다른 collection 도 손에 없다 — Chart 는 `packages/rendering` 안이다.                                                                                                                          | `resolution/resolver.ts:3722-3735 · 4538` · `runtime/dataBinding.ts:829-900` · `rendering/src/chart/series.ts:103`                                    |
| F3  | 2 묶음은 중첩 값만 읽는다. 규칙 값 `!item.<key>.a.b` 와 Code 보기의 템플릿 내보내기다. 둘 다 `catalogBoundRows` 를 지나지 않은 행을 받는다.                                                                                                                                                        | `interactions/valueRef.ts:71` `readPath` · `codeView/generate.ts:4408` `textCode` · `runtime/catalogPreviewSession.ts:1306` `itemsByKeys`             |
| F4  | 항목 템플릿은 평면 key 를 먼저 읽고 없으면 점 경로를 걷는다. 저장형 `{#<id>.route}` 도 평면 key 를 먼저 읽는다 (ADR-337 이 넣은 분기).                                                                                                                                                             | `collections/fieldTemplate.ts:298-338` `resolveFieldPathValue`                                                                                        |
| F5  | 「Page」 열은 행 사본에 평면 key `<열>.name` · `<열>.route` 를 쓴다. `catalogBoundRows` 맨 앞이라 그 뒤의 모든 읽는 자리가 받는다. 저장하지 않는다.                                                                                                                                                | `collections/pageField.ts:57` `withPageCells` · `runtime/dataBinding.ts:241` `pageCellsTable`                                                         |
| F6  | 묶은 보기의 결과 행은 경로 값을 평면 (`teamId.name`) 과 중첩 둘 다로 쓰고, 결과 schema 에 그 열을 `id: teamId__name` · `key: teamId.name` 으로 낸다. 경로 값을 「열」 로 내는 선례다.                                                                                                              | `collections/view/evaluate.ts:251-270` `setCell` · `:494-510`                                                                                         |
| F7  | 대상 행을 찾는 규칙이 자리마다 다르다. 보기 경로와 Code 보기의 보기 조건은 `reference.keyField`, key 연결 노드는 실행 중에는 대상의 항목 key (`fieldMap.value` → collection `keyField` → `id` …) · Code 보기에서는 `row.id` 다.                                                                    | `view/evaluate.ts:169-225` · `collections/resolveCollectionItems.ts:291-353` · `codeView/generate.ts:2131 · 4363-4379`                                |
| F8  | 대상 행이 없을 때의 동작이 둘이다. 참조 = 행을 두고 빈 값 (ADR-284 Decision 4). 「Page」 = 행을 빼고 센다 (ADR-337 Decision 5).                                                                                                                                                                    | `view/evaluate.ts:193-223` · `collections/pageField.ts:84-98`                                                                                         |
| F9  | 열의 참조 대상을 읽는 곳이 둘로 갈려 있다. `viewRunSchema` 를 지나는 4 곳은 page 열을 알고, 저장된 `field.reference` 를 직접 읽는 8 곳은 모른다 (다시 그리기 대상 · API 행 갱신 · 필터 바 · Code 보기 · 빠른 동작).                                                                                | `runtime/compositionRoot.ts:2940` · `catalogRuntime/rowsRefresh.ts:33,64` · `runtime/filterBar.ts:72,95` · `codeView/generate.ts:2094,2112`           |
| F10 | 그 결과 이미 나간 결함 (코드로 확인): 「참조 값 표시」 가 「Page」 열의 경로를 선택지로 보여 주지만 고르면 아무 일도 없다 (저장된 `reference` 가 없어 일찍 돌아간다).                                                                                                                              | `panels/properties/catalog/CatalogFilterSection.tsx:1150-1155`                                                                                        |
| F11 | Code 보기에는 저장형 템플릿 토큰 `{#<id>…}` 의 id 를 필드 key 로 바꾸는 단계가 없다. 토큰 판정 정규식이 `-` 를 받지 않아 UUID id 의 토큰은 글자 그대로 나가고, `-` 없는 id 는 id 를 멤버로 읽는 코드가 된다 (함수 본문 실행으로 확인 — 리뷰 Round 1. 전체 Code 내보내기는 돌리지 않았다).          | `codeView/generate.ts:4410 · 4423-4425`                                                                                                               |
| F12 | 템플릿 · 역할 · Chart 필드 피커는 자기 필드만 보여 준다. 한 단계 경로를 주는 함수 (`catalogViewFields`) 는 있고 page 열도 안다. 쓰는 곳은 조건 쪽 다섯뿐이다.                                                                                                                                      | `panels/properties/hooks/useOwnerCollectionColumns.ts:48` · `catalogRuntime/viewAuthoring.ts:328-381`                                                 |
| F13 | 대상 collection 이 바뀌면 보기 memo 는 읽은 대상의 행 배열 · schema 를 다시 비교하고, Canvas 는 참조하는 collection 의 연결 노드를 다시 그린다. 페이지 변경은 root 전체를 다시 만든다.                                                                                                             | `runtime/dataBinding.ts:708-764` · `runtime/compositionRoot.ts:2925-2960 · 10497`                                                                     |
| F14 | Preview 세션의 편집은 schema 에 없는 필드를 `unknown` 으로 거절한다. 계산 셀 (`computed`) 도 거절한다. 파생 값이 저장으로 가지 않는 기존 장치다.                                                                                                                                                   | `runtime/catalogPreviewSession.ts:1866-1912` `updateMany` · `itemFields`                                                                              |
| F15 | 대상이 API collection 이고 아직 불러오지 않았으면 대상 행이 `[]` 라 경로 값이 모두 빈 값이다. 참조된다는 이유로 대상을 불러오는 세션 코드는 찾지 못했다.                                                                                                                                           | `collections/collectionSnapshot.ts:21-30` · `view/evaluate.ts:150`                                                                                    |
| F16 | API 보기는 참조 경로 조건을 요청에 싣지 않는다 (`REFERENCE_PATH`). 경로 정렬 · 묶기는 말없이 빠진다.                                                                                                                                                                                               | `collections/view/serialize.ts:458-461 · 531-540 · 773-778`                                                                                           |
| F17 | collection snapshot 과 따로 들어오는 행이 셋 있다: 서버가 준 고정 행 (`pins.rows`) · 서버 묶음을 펼친 하위 행 (`children.rows`) · 중첩 자식 행 (`fieldMap.children`). 「Page」 셀은 지금 최상위 행만 돌아 이 셋에 붙지 않는다 (ADR-337 의 빈틈).                                                   | `runtime/dataBinding.ts:1295-1297 · 1433-1447 · 1648-1650` · `runtime/tableGroupRows.ts:64-75` · `collections/pageField.ts:76-97`                     |
| F18 | 필드 id 는 프로젝트 전역에서 유일하지 않다. 데이터 변경 스키마가 명시적 id 를 받고 정규화는 collection 안의 중복만 고친다. 전역 id 색인은 마지막 등록이 이긴다 — 두 collection 이 같은 id 를 갖고 둘 다 읽히면 `{#<id>}` 가 다른 key 로 풀리는 기존 약점이다. Pages 시스템 열의 id 는 고정 글자다. | `schemas/dataChange.ts:99-100` · `apps/builder/src/utils/data/normalizeCollection.ts:26-39` · `packages/rendering/src/data/fieldIdIndex.ts:23-30`     |
| F19 | 필터 바의 참조 하위 필드는 정상 저작 경로에서도 나오지 않는다. 열 편집기는 접두 없는 collection id 를 저장하고, 필터 바는 그 id 로 문서 entry 를 바로 찾는다 (이미 나간 결함).                                                                                                                     | `panels/datatable/grid/ColumnEditorPopover.tsx:1235-1242` · `runtime/filterBarFields.ts:53-54` · `runtime/catalogTableController.ts:2207 · 2236-2238` |
| F20 | Table 의 열 메뉴 (필터 · 묶기) 와 타입별 정렬은 열 key 로 schema 필드를 찾는다. schema 에 없는 key 는 묶기 · 필터가 꺼지고 정렬이 타입을 잃는다 (날짜가 글자로 정렬된다).                                                                                                                          | `runtime/catalogTableController.ts:2003-2008 · 2035-2042` · `runtime/dataBinding.ts:837` · `collections/view/sortOrder.ts:94-107`                     |
| F21 | 규칙 값 `!item.<key>` (하위 경로 없음) 는 항목 객체 전체를 돌려주고, `callEndpoint` 는 그것을 body 로 넘긴다. schema 없는 collection 에 append 하면 모든 key 가 남는다. `unknown` 거절 (F14) 을 지나지 않는 길이다.                                                                                | `interactions/valueRef.ts:112-115` · `interactions/dispatcher.ts:350-353 · 784-795` · `runtime/catalogPreviewSession.ts:1396-1401`                    |
| F22 | key 연결 노드의 대상 collection 을 찾지 못하면 바깥 행으로 물러난다. 그 노드의 `{name}` 이 바깥 행의 `name` 을 보일 수 있다 (대상은 있고 맞는 key 만 없으면 빈 값).                                                                                                                                | `runtime/dataBinding.ts:308-310` · `resolution/resolver.ts:3566`                                                                                      |

확정 (리뷰 Round 1 — 처음에는 미확인 5 건이었다): 필터 바 조회 빗나감 = F19 · key 연결의 바깥 행 물러남 = F22 · 저장된 `reference.collectionId` 는 접두 없는 형태가 실제로 있다 · Code 보기 출력 = F11 · 필드 id 전역 유일은 성립하지 않는다 = F18. 남은 미확인 2 건 (Phase 0): collection 복제 · 프리셋 · 프로젝트 가져오기가 필드 id 를 새로 내는지, 전체 Code 내보내기에서의 F11 출력.

### 외부 패턴 (2026-12-10 조사 — 공식 문서에서 확인한 것만)

| 패턴                        | 제품                                                   | 방식                                                                                                               | 남는 문제                                                       |
| --------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| P1 연결에서 바로 따라 읽기  | Webflow · Framer · Wix (단일 참조)                     | 목록 · 페이지의 요소가 참조된 collection 의 필드에 바로 연결된다. Wix 는 필드 목록에 참조 대상 필드를 들여 보인다. | Webflow 는 참조 필드로 정렬할 수 없고, 비어 있음은 직접 숨긴다. |
| P2 조회 열을 따로 만든다    | Airtable · Notion · Baserow · NocoDB · Softr · Glide   | 연결 열 위에 Lookup · Rollup 열을 더한다. 그 열은 보통 열처럼 정렬 · 필터 · 묶기가 된다 (Airtable).                | 값 하나마다 열 하나. Notion 은 rollup 의 rollup 을 막는다.      |
| P3 조회 문법                | Sanity `->` · Directus `author.name` · Strapi populate | 질의에서 경로를 적는다. 없는 문서는 `null` (Sanity). Directus 는 깊이 기본 10, 경로로 필터 · 정렬이 된다.          | 시각 연결이 아니라 API 층이다.                                  |
| P4 중첩 목록 · 두 번째 조회 | Webflow · Wix (다중 참조)                              | 다중 참조는 안쪽 목록이나 두 번째 dataset 으로 읽는다.                                                             | 단일 값 자리 (`href`) 에는 못 쓴다.                             |

화면을 만드는 도구는 단일 참조에 P1, 데이터베이스 도구는 P2 다. 출처: [Webflow Reference field](https://help.webflow.com/hc/en-us/articles/33961317363091-Reference-Collection-field) · [Framer CMS references](https://www.framer.com/academy/lessons/cms-collection-references-introduction) · [Wix reference fields](https://support.wix.com/en/article/cms-using-reference-fields-to-display-content-from-multiple-collections) · [Airtable Lookup](https://support.airtable.com/docs/lookup-field-overview) · [Notion relations and rollups](https://www.notion.com/help/relations-and-rollups) · [GROQ operators](https://www.sanity.io/docs/specifications/groq-operators) · [Directus query parameters](https://directus.com/docs/guides/connect/query-parameters).

### Hard constraints

- **HC1 저장된 문서는 그대로 읽힌다.** 이미 저장된 토큰 `{#<id>.name}` · `{#<id>.route}` · 이름형 `{menu.route}` 과 key 연결 노드가 변환 없이 같은 결과를 낸다 (개발 단계 결정 — 마이그레이션 코드 0).
- **HC2 파생 값은 저장 · 편집 · 전송에 들어가지 않는다.** 새 파생 셀을 원본 행에 추가하지 않는다 (ADR-248 원본 하나 · ADR-325 실행 저장소). 규칙이 명시적으로 읽은 참조 값의 전달은 허용하지만, 객체 · 배열 전체에 새 파생 셀이 섞여 나가면 안 된다 (Decision 5 · 6).
- **HC3 성능.** 참조 셀이 더하는 비용은 불리한 경우에 한 프레임 (16 ms) 안이다: ADR-284 G4 와 같은 측정 조건 (Apple M4 Pro · node 24 · warm-up 10 · 100 회) 에서 10,000 행 × 참조 열 2 × 대상 필드 10 의 memo miss (원본 행 교체 · 대상 행 교체) 를 참조 열이 없는 같은 표와 대조한 증분 p95 ≤ 16 ms, memo hit 증분 ≤ 0.1 ms. 지금 기준 (ADR-284 Phase 4d): 10,000 행 memo miss 5.05 ms · 행 교체 4.6 ms · memo hit 0.04 ms · 참조 경로 조건 10,000 행 × 대상 50 · 10,000 p95 1.7 ms.
- **HC4 대칭.** Canvas · Preview · Publish 가 같은 함수로 같은 행을 읽는다.
- **HC5 기존 사용자 결정 유지.** 「Page」 타입의 저장 형태 (ADR-337 사용자 결정 4) 와 「지운 페이지의 행은 빼고 센다」 (ADR-337 Decision 5), 「참조 대상이 없으면 빈 값」 (ADR-284 Decision 4) 은 이 ADR 이 말없이 바꾸지 않는다.

Soft constraints: 사용자는 비개발자이고 기능 단위로 생각한다 (목록에 「팀 이름」 을 바로 넣는다). 설계 선택지는 쓰기 편한 쪽을 권한다 (사용자 원칙 2026-12-03).

## Alternatives Considered

### 대안 A: 지금대로 둔다 (「Page」 전용 셀 + 참조는 key 연결 노드)

- 설명: 일반 참조 값은 「참조 값 표시」 의 key 연결 Text 로만 보인다. 「Page」 열만 셀을 받는다. F10 (과 F11 이 사실이면 그것) 은 개별 수리한다.
- 위험: 기술 LOW / 성능 LOW / 유지보수 **HIGH** / 마이그레이션 LOW
  - 유지보수 HIGH: 같은 일 (참조를 따라 읽기) 의 길이 셋으로 남는다.
    - 대상 행 찾는 규칙 셋 (F7), 대상을 읽는 자리 두 갈래 (F9 — 12 곳), 대상 없음 동작 둘 (F8) 이 각자 자란다.
    - 참조 열을 더하는 다음 기능 (예: 사용자 · 상품 · 분류 참조) 마다 「Page」 처럼 전용 셀을 또 만들거나, 항목 자신의 값 (`href`) 에는 못 쓴다.
    - F10 은 이 갈래에서 이미 나온 결함이다.

### 대안 B: 읽는 자리마다 참조를 따라간다 (공용 해석기)

- 설명: `readCell(row, path, schema, collections)` 하나를 두고, 참조를 스스로 따라가지 않는 읽는 자리 (평면만 읽는 12 · 중첩만 읽는 2 · 후보 값 1 — 15 묶음 이상) 가 그것을 부른다. 행은 바꾸지 않는다.
- 위험: 기술 **HIGH** / 성능 LOW / 유지보수 **HIGH** / 마이그레이션 LOW
  - 기술 HIGH: 평면 key 만 읽는 12 묶음 (F2) 과 중첩만 읽는 2 묶음 (F3) 이 모두 스키마와 다른 collection 을 넘겨받아야 한다.
    - `packages/rendering/src/chart/series.ts:103` `readField` · `chart/fieldRef.ts:17` · `chart/families/fields.ts:23` 은 rendering 패키지라 shared 의 collection 을 모른다.
    - `resolution/resolver.ts:3722-3735` (Table 칸) · `:4538` (정렬) · `runtime/tableGroupRows.ts:115` 는 행 하나만 받는다.
  - 유지보수 HIGH: 새로 생기는 읽는 자리가 해석기를 부르지 않으면 그 자리만 말없이 빈 값이 된다. 지금 정적 게이트 넷은 행의 출처만 보고 칸을 읽는 방식은 보지 않는다 (breakdown §2).

### 대안 C: 조회 열 (Lookup) 을 따로 만든다 (P2)

- 설명: Data 패널에서 「조회」 열을 더한다 (`via` = 참조 열, `field` = 대상 필드). 값은 계산 셀 (ADR-291 `withComputedCells`) 처럼 읽는 시점에 채운다. 읽는 자리에는 보통 열로 보인다.
- 위험: 기술 MEDIUM / 성능 MEDIUM / 유지보수 MEDIUM / 마이그레이션 MEDIUM
  - 읽는 자리 26 묶음이 손대지 않고 된다 (자기 열이므로). 대상 필드를 id 로 가리켜 이름 변경에도 안전하다.
  - 기술 MEDIUM: 새 필드 종류 (스키마 · 검증 · Data 패널 편집기 · AI 표 생성 · Code 보기 타입) 가 생긴다.
  - 유지보수 MEDIUM: 저장된 「Page」 토큰 `{#<id>.route}` 을 읽으려면 (HC1) 셀 방식을 남기거나 조회 열로 풀어 주는 호환 층이 따로 필요하다. 길이 줄지 않는다.
  - 마이그레이션 MEDIUM: 「Page」 셀까지 조회 열로 합치려면 저장된 토큰을 바꾸거나 (HC1 위반) 읽을 때 풀어 주는 호환 층을 유지해야 한다.
  - 쓰는 쪽 부담: 값 하나를 보이려고 열을 먼저 만들어야 한다. 화면 도구의 관행 (P1) 과 다르다.

### 대안 D: 읽는 단계에서 참조 셀을 붙인다 (「Page」 셀의 일반화)

- 설명:
  1. 열의 참조 대상을 읽는 함수를 하나로 한다 (저장된 `reference` 또는 「Page」 의 고정 대상). 대상 행을 찾는 규칙도 하나 (`reference.keyField` — 보기 계산기의 key 색인).
  2. `catalogBoundRows` 가 지금 「Page」 열에 하는 일을 모든 참조 열에 한다: 행 사본에 `<열>.<대상 필드>` 를 평면 key 로 쓴다. 한 단계만.
  3. 그 행을 읽는 자리는 바꾸지 않아도 값을 읽는다 (F2 · F4 — 평면 key). 중첩만 읽는 두 자리 (F3), 우회하거나 따로 들어오는 행 원본 (F17), 열 필드를 schema 에서 찾는 Table (F20) 을 맞춘다.
  4. 피커 (템플릿 · Table 열 · Chart) 가 한 단계 경로를 보여 주고, 저장형은 필드 id 사슬이다.
- 위험: 기술 MEDIUM / 성능 MEDIUM / 유지보수 MEDIUM / 마이그레이션 LOW
  - 기술 MEDIUM: 값 읽기는 14 묶음이 손대지 않고 된다 (평면 12 + 템플릿 2). 손댈 자리 ≈ 10 (중첩만 읽는 2 — 그중 규칙 값은 셀이 아니라 그 자리에서 대상 행을 찾는다 · 우회 행 원본 2 · 따로 들어오는 행 3 · 후보 값 1 · Table 의 열 필드 읽기 1 · 템플릿 문법 1) 과 쓰기 게이트. B 는 15 묶음 이상이고, D 는 새 읽는 자리가 평면 key 를 읽기만 하면 된다.
  - 성능 MEDIUM: 참조 열이 있는 표는 행 사본과 셀 쓰기 (행 × 참조 열 × 대상 필드) 가 생긴다. 「Page」 열과 계산 셀이 이미 같은 사본을 만든다 (`computedCopyOf`).
  - 유지보수 MEDIUM: 파생 key 가 쓰기 경로에 섞이지 않게 지켜야 한다 (HC2 — 기존 `unknown` 거절, F14).
  - 마이그레이션 LOW: 저장 형태가 그대로다 — 새 entry · 새 필드 종류가 없다 (문서 스키마 변경 0, Phase 0 확인). 「Page」 셀은 같은 함수의 한 경우가 된다 (HC1).

### Risk Threshold Check

| 대안 | HIGH+                     | 판정                                                                                    |
| ---- | ------------------------- | --------------------------------------------------------------------------------------- |
| A    | 유지보수 HIGH             | 길 셋이 남고 F10 류 결함이 되풀이된다                                                   |
| B    | 기술 HIGH · 유지보수 HIGH | 읽는 자리 전부를 고치고, 새 자리가 빠지면 말없이 빈 값                                  |
| C    | 없음 (MEDIUM 4)           | 값 하나마다 열을 먼저 만들고, 저장된 「Page」 토큰 때문에 길이 줄지 않는다 — 채택 안 함 |
| D    | 없음 (MEDIUM 3)           | 채택 후보                                                                               |

루프 0 회: C · D 에 HIGH 가 없다. HIGH 를 낸 A · B 는 기각한다. 「별도 ADR 로 더 나눌 수 있는가」 — D 의 Phase 는 하나의 읽기 함수를 차례로 넓히는 것이라 나누면 중간 상태 (셀은 있는데 피커는 없음) 가 사용자에게 보이지 않는 기능이 된다. 나누지 않는다.

## Decision

**대안 D 를 채택한다.** 참조 열의 대상 값은 읽는 단계에서 행 사본의 셀로 붙이고, 「Page」 열은 그 한 경우다.

### 1. 열의 참조 대상을 읽는 함수는 하나다

- `fieldReferenceOf(field)` (가칭) 하나가 답한다: 저장된 `reference` 가 있으면 그것, 「Page」 타입이면 Pages 시스템 collection.
- 저장된 `field.reference` 를 직접 읽는 8 곳 (F9) 을 이 함수로 바꾼다. collection id 의 접두 유무도 여기서 한 형태로 맞춘다.
- 정적 게이트가 그 함수 밖의 직접 읽기를 막는다 (G1).

### 2. 대상 행을 찾는 규칙은 하나다

- 규칙 = 그 열의 `reference.keyField` 값이 같은 대상 행 (보기 계산기의 key 색인 — 같은 key 가 여럿이면 첫 행).
- 보기 경로 · 참조 셀 · Code 보기의 경로 읽기 (보기 조건 · 템플릿의 경로 토큰) 가 이 규칙을 쓴다.
- key 연결 노드 (`binding.key`) 는 지금 동작 그대로다 (실행 중 = 대상의 항목 key · Code 보기 = `row.id`) — 저장된 문서의 결과를 바꾸지 않는다 (HC1). 그 둘의 차이는 이 ADR 이 다루지 않는다.

### 3. 참조 셀

- `catalogBoundRows` 가 참조 열마다 행 사본에 `<열 key>.<대상 필드 key>` 를 평면 key 로 쓴다. 저장하지 않는다.
- 셀이 붙는 행은 넷이다: collection snapshot 의 행과, 따로 들어오는 세 가지 (서버 고정 행 · 서버 묶음을 펼친 하위 행 · 중첩 자식 행 — F17). 집계한 묶음 결과 행에는 붙이지 않는다. 「Page」 셀도 같은 넷에 붙는다 (지금 빈틈을 같이 닫는다).
- 읽는 표의 schema 에 셀의 필드를 같이 낸다: `key` = 평면 key, `type` = 대상 필드의 타입, `path` = 두 필드 id (참조 열 · 대상 필드), 파생 표시. 자기 `id` 는 주지 않는다 — 원본 id 가 임의 글자라 합성 id 는 겹칠 수 있다 (리뷰 Round 2). Table 의 열 메뉴 · 후보 값 · 타입별 정렬이 이 필드를 열 key 로 찾고 (F20), 조건 · 묶기는 그 `path` 를 필드 식별자로 넘기되, 새 Table 열 메뉴의 값 읽기는 아래 표시 셀 읽기 계약을 따른다. `path` 만 같다고 기존 보기 계산기의 참조 읽기를 그대로 쓰지 않는다. id 가 없으므로 전역 id 색인과 보기 계산기의 필드 목록에는 단독으로 들어가지 않는다. 편집 · 저장의 판정은 원본 schema 만 본다.
- 붙이는 값: 대상 collection 의 값 필드 (그 열이 맞추는 key 필드와, 대상 안의 참조 열은 뺀다). 「Page」 열은 지금처럼 `name` · `route`.
- 깊이는 한 단계다 (사용자 결정 2). 보기 조건의 경로 깊이는 지금 그대로다.
- 자기 행에 같은 이름의 값이 이미 있을 때는 타입별로 지금 결과를 유지한다 (HC1): 「Page」 열은 지금처럼 셀이 덮고, 참조 열은 자기 값을 둔다 (지금 `{team.name}` 이 읽는 값).
- **Table 열 메뉴는 표시 셀을 읽는다.** 비집계 Table 의 새 참조 경로 열에서 표시 · 검색 · 정렬 · 열 메뉴 필터 · 후보 값 · 묶기 값은 같은 셀 읽기와 타입을 쓴다. 일반 참조는 원본의 정확한 평면 key 가 있으면 그 값 (빈 문자열 · `null` · `undefined` 포함), 없으면 참조 대상 값이다. 「Page」 는 기존처럼 대상 값이 우선이다. 원본 schema 에 없는 API extra property 도 이 판정에 포함한다. 셀을 붙이기 전 원본에서 같은 결과를 구하는 읽기를 공용화하여 표시 창 뒤로 셀 생성을 옮겨도 이 계약을 유지한다.
- **기존 보기 조건과 구분한다.** 저장된 보기의 조건 · 정렬 · 집계 및 기존 FilterBar 조건은 기존 참조 경로 의미 (대상 값) 를 유지한다. 새 Table 열 메뉴에서 만든 조건 · 후보 값 · 묶기만 표시 셀 읽기 문맥을 전달한다. 같은 `DataFieldPath` 를 가졌다는 이유로 기존 조건까지 바꾸지 않으며, 이 문맥은 실행 중 열 메뉴의 출처로 구분하고 문서 schema 에 저장하지 않는다. 두 종류의 조건이 함께 있으면 각각의 읽기 의미로 평가한다.
- 묶은 보기의 결과 행은 지금처럼 보기 계산기가 쓴다 (F6). 참조 셀은 원본 행을 내는 읽기에 붙는다.
- 자리는 「Page」 셀과 같은 곳 (`catalogBoundRows` 맨 앞) 이 기본이다. 그 뒤의 보기 · 정렬 · 검색 · 항목 · 트리 · 기록이 모두 같은 행을 읽는다. G2 성능이 넘으면 표시 창을 자른 뒤로 옮긴다 (breakdown §5).

### 4. 대상이 없을 때와 아직 없을 때

| 상태                                    | 참조 열                                | 「Page」 열               |
| --------------------------------------- | -------------------------------------- | ------------------------- |
| 칸이 비었다                             | 행 유지, 셀 없음                       | 같음                      |
| 값은 있는데 대상 행이 없다              | 행 유지 · 셀 빈 값 · 수를 센다         | 행을 뺀다 · 수를 센다     |
| 대상 collection 을 아직 불러오지 않았다 | 행 유지 · 셀 없음 · 세지 않는다        | 해당 없음 (Pages 는 문서) |
| 대상 collection 이 문서에 없다 (지워짐) | 행 유지 · 셀 없음 · 「끊김」 으로 표시 | Pages 는 지울 수 없다     |

- 타입별 동작은 두 기존 결정을 그대로 둔 것이다 (HC5, 사용자 결정 1).
- Design 패널의 「대상 없음」 안내는 두 타입 모두에 수를 보인다. 문구만 다르다 (빠졌다 / 빈 값으로 보인다).
- 「아직 없다」 와 「없다」 를 가른다. 불러오는 중인 API 대상 때문에 수가 세어지거나 행이 빠지지 않는다.
- Preview · Publish 세션은 화면의 목록이 참조하는 API 대상 collection 을 그 목록과 함께 불러온다 (F15 — 사용자 결정 5). 도착하면 그 목록의 행을 다시 읽는다 (F13 의 의존 추적에 「Page」 를 포함한 Decision 1 의 함수를 쓴다).

### 5. 평면 key 를 읽지 않는 두 자리와 우회하는 행 원본

- 규칙 값 `!item.<key>.<열>.<필드>`: 셀 사본을 쓰지 않는다. 원본 항목을 지금처럼 걷다가, 참조 열의 값에서 경로가 더 이어질 때만 대상 행을 찾아 (Decision 2 의 규칙) 그 필드를 읽는다. 돌려주는 값은 늘 원본 데이터다 — 항목 전체 (`!item.<key>`) 도, 객체 · 배열을 돌려주는 하위 경로 (`!item.<key>.children`) 도 원본 그대로이고 요청 body 와 append 로 나간다 (F21). 여러 항목은 지금처럼 항목마다 읽으며 순서와 배열 모양을 보존한다. 원본의 평면 key 가 남은 경로와 정확히 일치하면 그 값을 먼저 읽고, 그렇지 않을 때만 중첩 경로와 참조 대상을 읽는다 (Decision 3 의 자기 값 유지). `!event` · `!var` 에는 참조 읽기를 적용하지 않는다. 세션의 `itemsByKeys` 는 바꾸지 않는다.
- Code 보기: 템플릿의 경로 토큰을 보기 조건과 같은 모양 (`rows.find(…)?.field`) 으로 낸다. 저장형 토큰의 id 를 필드 key 로 바꾸는 단계를 같이 둔다 (F11).
- Chart 속성 패널 (`readDataBindingRows` 직접 호출) 과 Table 열의 후보 값 (경로 길이 1 만 받는 곳) 을 같은 행 · 같은 경로로 맞춘다.
- Data 패널 격자는 저장된 값을 편집하는 곳이라 셀을 붙이지 않는다. 참조 칸의 표시는 사용자 결정 4.

### 6. 쓰기 경로에는 들어가지 않는다

- 셀은 `catalogBoundRows` 가 만드는 사본에만 있다. 규칙 값 (Decision 5) 은 원본 행과 대상 행의 원본 값만 돌려준다. 실행 저장소 (`collectionStore`) · 저장 (`collectionSave`) · 일정 편집은 원본 행만 본다.
- 실행 중 편집이 참조 셀 이름으로 쓰려 하면 기존 `unknown` 거절이 받는다 (F14). 게이트 G3 이 store 행 · 저장 payload · 요청 body · append 에 새 파생 셀이 없음을 시험한다 (원본에 있던 점 key 는 그대로다).

### 7. 저장형과 저작

- 피커가 넣는 템플릿 토큰은 필드 id 사슬이다: `{#<참조 열 id>.#<대상 필드 id>}`. 두 열의 이름을 바꿔도 따라간다. 풀이는 전역 id 색인에 **경로 항목** 으로 한다 — 셀을 붙이는 함수가 (참조 열 id, 대상 필드 id) → 평면 key 를 등록하고, 대상 필드와 파생 필드를 단독으로는 등록하지 않는다. 경로 항목은 단독 id 색인과 분리한 두 단계 Map (참조 열 id → 대상 필드 id → 평면 key) 에 등록하며, id 를 `__` 로 이어 단독 id 로 쓰지 않는다. 그래서 다른 collection 을 같이 읽게 돼도 기존 `{#<id>}` 토큰의 결과가 바뀌지 않는다 (HC1 · F18). 템플릿 문법은 둘째 `#` 를 받도록 넓힌다 (지금은 받지 않는다 — `collections/fieldTemplate.ts:54-55`). Table 열의 key 와 Chart 참조는 자기 필드가 지금 이름 변경을 따라가는 형태를 그대로 쓴다 (breakdown §6 — Phase 0 확정). 기존 형태 (`{#<id>.route}` · `{menu.route}`) 는 그대로 읽힌다 (HC1).
- 한 단계 경로 목록은 함수 하나 (`catalogViewFields` — F12) 가 낸다. 템플릿 피커 · Table 열 · Chart 필드 피커가 그것을 쓴다. 표시는 `팀 › 이름` 모양이다.
- 역할 (`fieldMap` 의 value · parentId · children) 은 자기 필드만 받는 지금 그대로다 — 구조 역할이고, 글자 · 그림은 템플릿이 정본이다 (ADR-159).
- 「참조 값 표시」 는 새로 만들 때 key 연결 Text 대신 경로 토큰을 가진 Text 를 넣는다. 「Page」 열 경로도 같은 길로 된다 (F10 해소). 이미 만든 key 연결 Text 는 사용자 결정 3.

### 범위 밖

- **다중 참조** (칸 하나에 key 여럿): 지금 참조 열은 key 하나다. 여러 행은 안쪽 목록 (key 연결 · 묶은 보기) 으로 읽는 지금 길 (P4) 이 맞다.
- **API 요청에 경로를 싣기** (F16): 서버가 참조를 펼치는 형식 (`expand=` 류, ADR-284 Decision 4) 은 endpoint 형식의 일이다. 이 ADR 뒤에도 서버에 맡긴 조건 · 정렬은 경로를 싣지 않는다 — 화면 표시는 받은 행에 셀을 붙여 된다.
- **계산 열의 식에서 참조 읽기**: 식은 자기 행의 필드만 읽는다 (ADR-291).
- **전역 id 색인의 기존 약점** (F18): 두 collection 이 같은 필드 id 를 가지면 `{#<id>}` 가 마지막 등록으로 풀린다. 이 ADR 은 그 약점을 넓히지 않고 (Decision 7), 고치지도 않는다.
- **key 연결 노드의 동작** (F7 · F22): 대상 collection 을 못 찾을 때 바깥 행으로 물러나는 것과 Code 보기의 `row.id` 는 그대로 둔다 (HC1 — 저장된 문서의 결과).
- **내비 prop 표 · 「Page」 저장 형태 · data store selector**: Status 절.

### 위험 수용 근거

- D 의 성능 MEDIUM 은 「Page」 열 · 계산 셀과 같은 종류의 사본 비용이다. G2 가 재고, 넘으면 옮길 자리 (표시 창 뒤) 가 정해져 있다.
- 유지보수 MEDIUM 은 쓰기 경로 한 곳의 문제다. 기존 거절 장치 위에 게이트 하나 (G3) 를 더한다.
- 손대는 자리가 10 안팎이고 나머지는 평면 key 를 읽는 기존 코드라, 새 읽는 자리가 생겨도 따로 할 일이 없다.

### 기각 사유

- **A 기각**: 참조를 따라 읽는 길이 셋으로 남는다. 대상을 읽는 자리의 두 갈래가 이미 결함 (F10) 을 냈고, 항목 자신의 값에는 일반 참조를 못 쓴다.
- **B 기각**: 15 묶음 이상을 고쳐야 하고 rendering 패키지에는 읽기 콜백을 넘겨야 한다. 새 읽는 자리가 해석기를 빠뜨리면 그 자리만 말없이 빈 값이다 — 「Page」 셀이 평면 key 를 고른 이유와 같다.
- **C 기각**: 값 하나마다 열을 먼저 만드는 부담이 화면 도구의 관행 (P1) 과 사용자 원칙 (쓰기 편한 쪽) 에 맞지 않는다. 저장된 「Page」 토큰 (HC1) 을 읽으려면 셀 방식을 남기거나 조회 열로 풀어 주는 호환 층을 따로 둬야 해서, 길이 줄지 않는다.

> 구현 상세: [338-reference-field-path-read-breakdown.md](../design/338-reference-field-path-read-breakdown.md)

### 사용자 결정 5 건 (execute-adr 가 해당 Phase 에서 묻는다)

> **확정 (사용자 답 2026-12-10)** — 5 건 모두 권고안: 1 타입별로 지금 그대로 · 2 한 단계 · 3 이미 만든 Text 는 그대로 둔다 · 4 대상 행의 이름 · 5 목록과 함께 불러온다.

1. **대상 행이 없을 때** (Phase 2): 권고 = 타입별로 지금 결정을 유지한다 — 참조 열은 행을 두고 빈 값, 「Page」 열은 행을 뺀다. 수는 둘 다 Design 패널에 보인다. 다른 안: 둘 다 「행 유지」 (메뉴에 빈 링크가 생긴다) · 둘 다 「행 빼기」 (참조 대상이 지워진 주문이 목록에서 사라진다).
2. **따라 읽는 깊이** (Phase 2): 권고 = 한 단계. 화면 도구의 단일 참조 연결과 지금 저작 UI 가 한 단계다. 다른 안: 두 단계까지 (셀 수와 피커 목록이 대상 필드 수만큼 곱으로 는다).
3. **이미 만든 「참조 값 표시」 의 key 연결 Text** (Phase 4): 권고 = 그대로 둔다 (같은 결과를 낸다). 새로 만드는 것만 경로 토큰이다. 다른 안: 패널에 「토큰으로 바꾸기」 동작을 둔다 (문서를 바꾸는 명령 하나 — 변환 코드가 아니라 사용자 동작).
4. **Data 패널 격자의 참조 칸** (Phase 4): 권고 = 「Page」 칸처럼 대상 행의 이름을 보이고 (대상의 첫 글자 필드 — 편집기의 힌트와 같은 값), 없으면 「대상 없음」. 다른 안: 지금처럼 key 값 그대로.
5. **참조된 API collection 을 불러오는 시점** (Phase 2): 권고 = Preview · Publish 가 그 대상을 참조하는 목록과 함께 불러온다 (요청이 대상 수만큼 는다). 다른 안: 불러오지 않는다 — 그 대상을 직접 쓰는 목록이 화면에 있을 때만 값이 보인다.

## Risks

| ID  | 위험                                                                                                                                                                                                                                                  | 심각도 | 대응                                                                                                                                                                                                                |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | 참조 셀이 저장 · 편집 · 전송 경로에 섞인다 (`runtime/collectionStore.ts` · `runtime/collectionSave.ts:314-888` · `runtime/scheduleEditing.ts:239-278` · 세션 `updateMany` · 규칙이 항목 전체를 넘기는 `interactions/dispatcher.ts:350-353 · 784-795`) |  HIGH  | G3 — 셀이 붙은 행의 편집 · 저장 · `callEndpoint` body (`!item.<key>` · `!item.<key>.children` · 다중 선택) · schema 없는 collection 에 append 에서 새 파생 셀 0 (단위 + 원복 RED) · 셀 함수의 호출 자리 정적 게이트 |
| R2  | 읽는 자리나 행 원본이 빠져 한 표면 · 일부 행만 빈 값 (`interactions/valueRef.ts:71` · `codeView/generate.ts:4408` · Chart 패널 · 따로 들어오는 행 `runtime/dataBinding.ts:1295 · 1433 · 1648` · `runtime/tableGroupRows.ts:64`)                       |  HIGH  | G0 읽는 자리 · 행 원본 목록 확정 (breakdown §2 · §2a) · G2 행 원본 넷 시험 + 대칭 정적 게이트 · G4 live 세 표면 대조                                                                                                |
| R3  | 행 사본 · 셀 쓰기 비용 (행 × 참조 열 × 대상 필드)                                                                                                                                                                                                     |  MED   | G2 측정 (HC3). 넘으면 표시 창 뒤로 옮기고 창 앞의 정렬 · 검색 · 묶음 행은 표시 셀과 같은 읽기로 (breakdown §5)                                                                                                      |
| R4  | 저장된 「Page」 토큰 · key 연결 노드의 결과가 달라진다 (HC1)                                                                                                                                                                                          |  MED   | G2 — ADR-337 단위 시험과 live `adr337-g3-live.mjs` 33 건이 그대로 통과                                                                                                                                              |
| R5  | 대상 collection 변경 뒤 낡은 값 (대상을 읽는 자리의 두 갈래 — F9)                                                                                                                                                                                     |  MED   | Decision 1 의 함수 하나 + G1 정적 게이트 · 대상 행 이름 변경 → 목록이 같은 step 에서 바뀌는 시험                                                                                                                    |
| R6  | 불러오는 중인 API 대상이 「대상 없음」 으로 세어지거나 「Page」 식으로 행이 빠진다                                                                                                                                                                    |  MED   | Decision 4 의 상태 구분 · G2 시험 (불러오는 중 · 오류 · 도착)                                                                                                                                                       |
| R7  | 자기 필드 key 와 참조 셀 이름이 겹친다 (`team.name` 이라는 자기 열)                                                                                                                                                                                   |  LOW   | 타입별로 지금 결과 유지 (Decision 3) · 새 Table 열 메뉴는 표시 셀과 같은 읽기 · G2 충돌 시험 (schema 없는 API 점 key 포함)                                                                                          |
| R8  | API 보기의 경로 조건 · 정렬은 여전히 요청에 실리지 않는다 (F16 — 기존)                                                                                                                                                                                |  LOW   | 범위 밖으로 기록. 화면 표시는 받은 행에 셀을 붙여 된다                                                                                                                                                              |
| R9  | 경로 Column 이 필터 · 묶기 메뉴를 잃거나 타입 없이 정렬된다 (F20)                                                                                                                                                                                     |  MED   | 읽는 표의 schema 에 셀의 필드 (Decision 3) · G2 시험 (메뉴 · 날짜 정렬 순서가 보기 경로 정렬과 같음)                                                                                                                |
| R10 | 대상 schema 를 같이 읽으면서 같은 필드 id 의 기존 토큰이 다른 key 로 풀린다 (F18)                                                                                                                                                                     |  MED   | 대상 · 파생 필드의 단독 등록 금지, 파생 필드는 id 없이 path 로 전달 (Decision 3 · 7) · G2 시험 (같은 id 를 가진 두 collection 문서에서 기존 `{#<id>}` 결과 불변)                                                    |

## Gates

측정 5 질문 (`measurement-validity.md`): 대상 = 실제 Builder 문서와 ADR-284 G4 와 같은 조건의 합성 데이터 (규모 부하 전용). 불리 케이스 = 대상 행 없음 · 대상 불러오는 중 · 같은 key 중복 · 자기 key 겹침 · 같은 필드 id 를 가진 두 collection. 대조군 = 참조 열이 없는 같은 표 (같은 입력의 변경 전후). oracle = 값은 손으로 적은 작은 표의 기대값, 화면은 Preview · Publish 의 실제 DOM 과 Canvas record 를 따로 읽는다.

| Gate | 시점      | 통과 조건                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | 실패 시 대안                                                       |
| ---- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| G0   | Phase 0   | 읽는 자리 26 묶음 · 우회하는 행 원본 · 따로 들어오는 행 원본 목록 재대조 (breakdown §2 · §2a) · 남은 미확인 2 건 확정 · F10 · F11 · F19 를 실패하는 시험으로 고정 · 기준선 (HC3 조건의 대조군 — 참조 열 없는 표) · 문서 스키마 무변경 확인                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 목록이 다르면 Phase 0 inventory 보강 (M3)                          |
| G1   | Phase 1   | 저장된 `field.reference` 직접 읽기가 허용 목록 밖에 0 (정적) · 대상 행 찾기 한 규칙 시험 (key 중복 · 빈 key) · 대상 행 변경 → 참조하는 목록 다시 읽기 (「Page」 포함) · 원복 RED                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | 빠진 자리를 함수로 옮김                                            |
| G2   | Phase 2   | (a) HC1 — ADR-337 시험 · live 33 건 그대로 (b) HC3 — 10,000 행 × 참조 열 2 × 대상 필드 10 의 memo miss (원본 행 교체 · 대상 행 교체) 증분 p95 ≤ 16 ms · memo hit 증분 ≤ 0.1 ms, 대조군 = 참조 열 없는 같은 표 · 4x CPU throttle 환산 병기 (c) HC4 — 셀 함수 하나를 Canvas · 세션이 같이 지남 (정적) (d) Decision 4 의 네 상태 시험 (e) 자기 key 겹침 — Page = 셀 · 참조 = 자기 값 (f) 행 원본 넷 (snapshot · 서버 고정 행 · 서버 묶음 하위 행 · 중첩 자식 행) 모두에 셀 (g) 경로 Column 의 필터 · 묶기 메뉴가 나오고 충돌 없는 날짜 정렬 순서가 보기 경로 정렬과 같음 · 원본 `{id: a__b, key: title}` · 참조 id `a` · 대상 id `b` 에서 기존 `{#a__b}` 는 title, 경로 열 필터는 대상 name 을 읽음 (h) 같은 필드 id 를 가진 두 collection 문서에서 기존 `{#<id>}` 결과 불변 (i) 원본 `team.name=Local` / 대상 `name=Remote` 에서 표시 · 검색 · 정렬 · 열 메뉴 필터 · 후보 값 · 묶기는 Local, 기존 보기 · FilterBar 조건은 Remote 유지 — schema 없는 API extra property · 빈 문자열/null/undefined · 충돌 없는 행 혼합 · 같은 경로의 두 출처 조건 동시 적용 · 대상 변경 및 memo hit/miss 포함 | (b) 증분 p95 > 16 ms → 표시 창 뒤로 옮김 (breakdown §5) 뒤 다시 잼 |
| G3   | Phase 3   | 셀이 붙은 행을 Preview 에서 편집 · 저장 → store 행 · 요청 payload 에 새 파생 셀 0 (원본의 점 key 는 제외) · 규칙 `callEndpoint` body `!item.<key>` 와 schema 없는 collection 에 append 에도 0 · 자식 배열을 돌려주는 하위 경로 (`!item.<key>.children` · `!item.keys.children`) 에도 0, 원본 객체 동일성 · 배열 순서 보존 · 셀 이름으로 쓰기는 `unknown` 거절 · `!item` 의 참조 경로 값 (한 항목 · 여러 항목) · Code 보기 출력 (경로 토큰 = `find` · 저장형 토큰 = 필드 key) · 원복 RED                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | 섞인 경로에 거절 추가                                              |
| G4   | Phase 4·5 | live (실제 Builder): Users.teamId → Teams. 피커로 `팀 › 이름` 을 GridList 항목 · Table 열 · Chart 축에 넣음 → Canvas · Preview · Publish 가 같은 글자 → Teams 행 이름 변경 → 세 표면이 따라감 → 대상 없는 행 (참조 = 빈 값 + 안내 수) → 「Page」 메뉴 회귀 33/33 → page error 0 · `pnpm codex:preflight` · `pnpm docs:stale-symbols` 통과                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | 어긋난 표면의 읽는 자리 수리 후 재실행                             |

### Live Exercise

2026-12-10 — Playwright (Chrome headless) 가 실제 Builder (dev 5173) 와 Publish 탭에서 돌렸다. 사용자 확인이 아니라 하니스 판정이다. page error 0.

- `apps/builder/scripts/adr338-live.mjs` **18/18**: Users.team → Teams. 피커로 고른 `team › name` 을 GridList 항목 · Table 열 · Chart 축에 넣으면 Canvas · Preview · Publish 가 같은 글자를 낸다. Teams 행 이름과 열 이름을 바꾸면 세 곳이 따라간다. 대상 없는 행은 빈 값과 안내 수. Data 격자는 대상 이름 (없으면 Missing row). Publish 의 열 메뉴는 보이는 값, 작성한 조건은 대상 값을 읽는다.
- `apps/builder/scripts/adr338-server-live.mjs` **9/9**: 서버가 두 행씩 나눠 주는 표. 다른 쪽에 있는 대상의 이름도 나오고, 대상 Table 의 서버 묶음은 그대로다. 참조 열의 합계 · 정렬은 모든 행으로 계산하고, 서버 묶음을 켠 채 참조 열로 정렬해도 묶음의 행 수가 맞다 (수리를 되돌리면 `1 (2)` 가 `1 (1)` 이 되어 실패).
- `apps/builder/scripts/adr337-g3-live.mjs` **33/33**: 「Page」 열 · 메뉴 회귀.

## Consequences

### Positive

- 목록의 항목 · Table 열 · Chart 축 · 규칙 값이 참조 대상의 값을 같은 방법으로 읽는다. 사용자는 피커에서 `팀 › 이름` 을 고르면 된다.
- 참조를 따라 읽는 길이 하나로 모인다: 대상을 읽는 함수 하나, 대상 행 찾는 규칙 하나, 셀을 붙이는 자리 하나. 「Page」 전용 코드 (`withPageCells` · `pageCellsTable` · `catalogMissingPages` · 템플릿의 평면 key 분기) 는 일반 함수의 한 경우가 된다.
- 이미 나간 결함 셋이 구조로 닫힌다: 「참조 값 표시」 의 Page 경로 (F10) · Code 보기의 저장형 토큰 (F11) · 필터 바의 참조 하위 필드 (F19). 「Page」 셀이 따로 들어오는 행에 붙지 않던 빈틈 (F17) 도 닫힌다.
- 새 읽는 자리는 행의 평면 key 를 읽기만 하면 참조 값도 읽는다.

### Negative

- 참조 열이 있는 표는 행을 읽을 때 사본과 셀 쓰기 비용을 낸다 (G2 가 잰다).
- 행에 저장되지 않은 key 가 실린다. 행을 쓰는 새 경로는 원본 행만 받아야 한다 (G3 이 막는다).
- 피커의 필드 목록이 참조 열마다 대상 필드 수만큼 길어진다.
- Preview · Publish 가 참조된 API collection 을 함께 불러온다 (요청이 는다).
