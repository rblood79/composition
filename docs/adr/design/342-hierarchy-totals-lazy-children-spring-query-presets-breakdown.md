# ADR-342 design breakdown — 계층 표의 합계 · 자식 지연 조회 · Spring 조회 형식

> 본문: [ADR-342](../342-hierarchy-totals-lazy-children-spring-query-presets.md). 이 문서는 구현 단위 · 파일 · 목록 · 서버 계약 초안을 든다. 결정은 본문에 있다.
> 조사 기준: 2026-12-12, HEAD `e0254b4ad8`. 경로는 `packages/shared/src/` 기준 (다른 패키지는 전체 경로). 줄 번호는 Phase 0 에서 다시 맞춘다.

## 1. 범위와 fork 점검

- fork 4 질문의 답은 본문 Status 절에 있다 (사용자가 이번 요청으로 직접 지시한 분리 — ADR-341 이 base, 342 · 343 이 응용).
- 넣는 것: 계층 합계 범위 (Table · Column) · 부모 행의 하위 집계 · 묶음의 대상 통일 · 묶음 단계 집계의 범위 · 자식 조회의 계층별 선언과 요청 (`childrenOf`) · 자식 조회 endpoint 의 전량 로드 (단계별 순회 · `wholeTree`) · 순회의 완결 대조 (`treeCountPath`) · 맨 위 단계 파라미터 (`childTopParam`) · 단위 쌍 수량의 서버 집계 요청 (ADR 사이 계약 — `unitStates` 동반 집계 · 집계 어휘 `valueCount`) · 기간 항목의 시간대 선언 (`periodTimeZone`) · 계층 표의 서버 필터 · 총계 선언 · 조회 형식 설정 (정렬 방식 · 쪽 시작 번호 · 참조 경로 · 다음 쪽 판정) · 서버 종류 프리셋 · 가져오기의 형식 제안 · 기준 시각을 싣는 자리 · 계층 후보와 표 상태 조각 · Tree 의 같은 계약.
- 넣지 않는 것: 상한 올리기 · Worker · AG Grid / OData 요청 방언 · 한 행 여러 부모 · 자릿수 규칙 계층 · 묶음 안 계층 · collection 의 계층 정의 · 필드의 집계 규칙 (341) · 기준일 조건의 뜻 (343).
- ADR-341 에 걸리는 것: Phase 1 의 「Column 에 집계 종류가 없을 때 필드 기본 집계 · 집계 금지 · 숫자 형식을 읽는다」 한 항목. 341 이 아직이면 그 항목만 남기고 닫는다 (Column 의 값만 읽는다).

## 2. Phase 0 에서 확정할 것 (미확인 목록)

| #   | 항목                                                                                                                                                                     | 확인 방법                                                                                   | 영향                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- | -------------------------------------- |
| U1  | 부모 key 필드 표 + Column 「Grouped」 의 실제 결과 — 코드 읽기로는 묶음도 계층 조각도 읽히지 않는다 (`catalog/runtime/dataBinding.ts:1536-1542 · 1558-1561 · 1737-1746`) | `adr315TreeRows.test.tsx` 의 fixture 에 묶음을 켜 결과 행을 본다. 결과를 `it.fails` 로 고정 | Decision 3 의 「지금」 서술 · Phase 1  |
| U2  | 계산 필드를 부모 역할로 고를 수 있는지 (피커가 계산 필드를 내는지 · 계층 색인이 계산 셀을 읽는지 — `dataBinding.ts:471-475 · 1543-1544`)                                 | `left(code, 2)` 계산 필드를 `fieldMap.parentId` 로 둔 단위 시험                             | Decision 8 · Phase 5                   |
| U3  | 쪽을 나누는 endpoint 에 연결된 Tree 가 지금 무엇을 그리는지 (`catalogPreviewSession.ts:5989-5997` `readsWholeRows` 에 Tree 가 없다)                                      | 가짜 서버 2 쪽 + 부모 key 로 `treeData` 시험                                                | Phase 5 의 「지금」 기준선             |
| U4  | load 인자 `{{ page }}` 가 1 부터인지 · `{{ sortDescriptor.direction }}` 의 글자 (`ascending` · `descending`)                                                             | `catalogPreviewSession.ts:6146-6218` · `4114-4125` 를 실행 시험으로                         | `pageBase` 의 적용 자리 · 프리셋 안내  |
| U5  | Spring Boot 의 1 부터 쪽 설정 (`spring.data.web.pageable.one-indexed-parameters`) — 공식 web support 문서 본문에서는 확인하지 못했다                                     | Spring Boot 설정 문서                                                                       | 프리셋 안내 문구                       |
| U6  | 전자정부 프레임워크의 응답 모양 (`resultList` · `resultCnt` · `paginationInfo`) — 템플릿마다 다르다                                                                      | 공개 템플릿 저장소의 컨트롤러 2 ~ 3 개                                                      | 프리셋의 응답 칸 (못 정하면 비워 둔다) |
| U7  | springdoc 이 `Pageable` 을 어떤 query 파라미터로 내는지 (`page` · `size` · `sort` 로 풀리는 조건, 풀리지 않으면 `pageable` 객체 하나)                                    | springdoc 출력 표본 2 개를 fixture 로                                                       | 가져오기 제안 규칙                     |
| U8  | Querydsl web binding 이 중첩 경로 (`?team.name=`) 를 받는지 — 공식 문서 본문에는 단일 속성 예만 있다                                                                     | Spring Data Querydsl 문서 · 소스 (`QuerydslPredicateBuilder`)                               | 「Spring + Querydsl」 프리셋           |
| U9  | S2 · design-data · v3 에 계층 합계 · 부모 집계 prop 이 없는지 (D2 정본 순서)                                                                                             | `react-spectrum` skill 의 `TableView.md` · design-data MCP                                  | `d2Provenance.ts` 의 출처              |
| U10 | 서버 묶음의 자식 조회가 불러오는 동안 무엇을 그리는지 (자리 자식 그대로인지 · 진행 표시)                                                                                 | `adr315` 서버 묶음 시험 · live                                                              | Phase 3 의 「불러오는 중」 표시        |
| U11 | Code 보기가 Table · Column prop 과 endpoint 설정을 어떻게 내는지 (`codeView/generate.ts` · `apps/builder/src/builder/catalogRuntime/codeViewSnippets.ts`)                | 새 prop · 설정을 넣은 문서의 Code 보기 출력                                                 | Phase 1 · 2 의 Code 보기 항목          |
| U12 | AG Grid 의 Tree Data 집계 문서 (집계 페이지는 조회에 실패했다 — 필터 페이지의 「통과한 행만 집계」 만 확인)                                                              | 문서 재조회                                                                                 | 본문 사용자 결정 1 의 근거 문장        |

- 기준선: (a) ADR-315 HC4 의 하니스 (`apps/builder/scripts/datagrid-table-vs-tanstack-live.mjs`) 에 10,000 행 · 깊이 6 계층 문서를 더해 정렬 클릭 · 검색 입력 · 로드 · 힙을 잰다 (1x · 4x). (b) 지금 요청 글자 스냅샷 — `collections/view/__tests__` 의 직렬화 시험이 내는 `suffix` · `body` 요청을 그대로 둔다 (HC5 의 대조군).
- contract: Table · Column prop 추가 · endpoint 조회 형식 key 추가 · 바인딩 역할 추가가 문서 검증기 (`schemas/dataChange.ts:177-194` 의 `querySerialization` 스키마 포함) 를 지나는지 확인한다. 번호는 착수 때 정한다.

## 3. 합계 범위 · 부모 하위 집계 · 묶기 — 값 규칙

예시 계층 (무게 열, 집계 「Sum」):

| 행        | 부모 | 무게 (데이터 가) — 부모가 합을 든다 | 무게 (데이터 나) — 부모 칸이 비어 있다 |
| --------- | ---- | ----------------------------------: | -------------------------------------: |
| E (엔진)  | —    |                                 100 |                                 (비움) |
| M1 (모듈) | E    |                                  60 |                                 (비움) |
| P1 (부품) | M1   |                                  40 |                                     40 |
| P2 (부품) | M1   |                                  20 |                                     20 |
| M2 (부품) | E    |                                  40 |                                     40 |

| 경우                          | `all`                          | `top` | `leaves`                   |
| ----------------------------- | ------------------------------ | ----: | -------------------------- |
| 데이터 가 · 조건 없음         | 260 (지금 동작 — 겹쳐 더함)    |   100 | 100                        |
| 데이터 나 · 조건 없음         | 100                            |     0 | 100                        |
| 데이터 가 · 조건이 P1 만 맞음 | 40 (지금은 E · M1 도 더해 200) |     0 | 40                         |
| 데이터 가 · 조건이 M1 만 맞음 | 60                             |     0 | 0 (M1 은 맨 아래가 아니다) |

- 범위는 원본 계층으로 정한다 — 맨 아래 = 원본에서 자식이 없는 행, 맨 위 = 부모가 없는 행 (부모가 없는 key 를 가리키는 행 포함 — `parentRowsToTree` 가 맨 위에 세운다, `dataBinding.ts:1167-1168`). 조건은 그 범위 안에서 「맞은 행」 만 남긴다.
- 넷째 줄 (`leaves` = 0) 은 범위를 원본 계층으로 정한 결과다. 패널의 합계 행 안내가 「합계 대상: 맨 아래 단계만」 을 보인다. 이 경우가 걸리는 데이터는 `top` 또는 `all` 이 맞는 데이터다.
- **부모 하위 집계** (데이터 나, 스위치 켬): M1 칸 = 60 「참고」, E 칸 = 100 「참고」 (`leaves` — 가지의 맨 아래). `top` 이면 E 칸 = 직계 자식 M1 · M2 의 값 — M1 이 비어 있으므로 40. `all` 이면 E 칸 = 모든 후손 100. 값이 있는 부모 칸 (데이터 가) 은 그대로다.
- 하위 집계는 저장 값을 읽는다 — 다른 부모의 계산된 「참고」 값을 다시 읽지 않는다 (겹쳐 더하지 않게).
- `count` 는 범위 안의 행 수, `mean` · `median` · `min` · `max` · `extent` · `unique` · `first` · `last` 는 범위 안 행의 값으로 계산한다 (`viewAggregateOf` 그대로).
- **묶기**: 계층 데이터 표를 묶으면 대상 행은 계층을 편 목록 전체 (`catalogRowTreeIndex` 의 `items` — 부모 key 는 원본 행, 자식 배열은 깊이 우선으로 편 행) 다. 묶음 집계 · 합계 행은 같은 범위 함수를 읽는다 — 묶음 「상태 = 사용 가능」 의 무게 합은 그 묶음에 든 행 중 범위에 드는 행의 합이다.

## 4. 서버 계약 (초안 — 서버 개발자가 읽는 문서의 바탕)

선언은 하나씩 따로 채택할 수 있다. 선언하지 않은 요청은 나가지 않는다 (모르는 항목을 무시하는 서버는 모든 행을 돌려준다 — ADR-315 §4.3.3).

### 4.1 자식 조회 — `childrenOf`

선언은 계층 (부모 필드) 마다다 (본문 Decision 4 · 사용자 결정 9). 예: 같은 부품 collection 을 조립 계층 (`assemblyParentId`) · 위치 계층 (`locationParentId`) 으로 읽는 두 표.

| 형식     | 선언                                                                                                                                                                                                                                                                     | 맨 위 단계의 요청                                                                                                      | 펼친 행의 요청                                                                  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `body`   | `childRows: true` (요청의 `field` 를 읽는다)                                                                                                                                                                                                                             | `{ "childrenOf": { "field": "assemblyParentId", "parent": null }, "where": …, "sort": …, "page": …, "total": true }`   | `"parent": "<그 행의 key 값>"` — 위치 계층은 `"field": "locationParentId"`      |
| `suffix` | `childParentParams: { "assemblyParentId": "assemblyParent", "locationParentId": "locationParent" }` + `childTopParam: { "name": "level", "value": { "assemblyParentId": "assemblyTop", "locationParentId": "locationTop" } }` (권장 — 또는 기존 `childTopValue: "root"`) | `?level=assemblyTop&page=0&size=50&sort=partNo,asc` — 부모 파라미터 없음 (`childTopValue` 면 `?assemblyParent=root&…`) | 조립: `?assemblyParent=P&…` · 위치: `?locationParent=P&…` — 같은 P 에 다른 요청 |
| 템플릿   | URL · query 가 `{{ parentKey }}` 를 읽고 `childTemplateField: "assemblyParentId"`                                                                                                                                                                                        | `{{ parentKey }}` = 빈 값 — 그 query 파라미터가 빠진다                                                                 | `{{ parentKey }}` = 그 행의 key. 위치 계층은 이 endpoint 로 펼치지 않는다       |

- **맨 위 단계** (본문 Decision 4 · 사용자 결정 14):
  - `childTopParam` (권장) 이 있으면 맨 위 요청은 부모 파라미터를 빼고 `name=value` 를 싣는다 — 부모 파라미터 자리에 행 key 가 아닌 값을 넣지 않으므로 행 key 와 섞이지 않는다. `value` 는 글자 (계층 하나) 또는 부모 필드 id → 글자 매핑 (계층마다 다른 맨 위 요청). 둘 다 있으면 `childTopParam` 을 쓴다.
  - 기존 `childTopValue` 는 부모 파라미터에 넣는 예약값이다. 그 계층에서 받은 행 (맨 위 · 자식 · 서버 실행 펼침 · §4.7 순회 어느 응답이든) 의 key 를 요청에 실리는 글자 (`keyFieldValue` 를 지난 글자 — 숫자 5 와 `"5"` 는 URL 에서 같다) 로 바꿔 `childTopValue` 와 같으면, 맨 위 요청과 그 행의 자식 요청이 같은 글자다 (`?assemblyParent=root` 가 맨 위 목록이자 key `root` 행의 자식 목록). 그 행이 도착할 때 보기를 거절한다 — 행 0 + 「맨 위 단계를 따로 된 파라미터로 묻게 하세요」 안내, 사유 `treeTopCollision` (`failView`).
  - 매핑 항목이 하나면 둘 다 비워도 된다 (맨 위 요청에서 파라미터가 빠진다). 항목이 둘 이상이면 `childTopParam` 또는 `childTopValue` 가 있어야 하고 맨 위 요청이 계층마다 달라야 한다 (`childTopParam` 의 `value` 가 글자 하나면 두 계층이 같은 요청) — 아니면 판정이 그 계층들을 `treeHierarchyUnmapped` 로 둔다.
- 선언에 없는 계층 (매핑 항목 없음 · `childTemplateField` 와 다른 부모 필드) 은 서버에서 펼치지 않는다 → 전량 로드 → 로컬, 사유 `treeHierarchyUnmapped` (§4.4).
- Cascader 는 `childTemplateField` 없이도 지금처럼 `{{ parentKey }}` 로 단계를 받는다 (계층이 하나 — ADR-322 사용자 결정 4). 있으면 Cascader 바인딩의 부모 필드와 같아야 한다.
- **`childTemplateField` 없는 기존 템플릿 endpoint 의 Table** (본문 Decision 4 · 사용자 결정 13): endpoint 가 `{{ parentKey }}` 를 읽는지는 Cascader 와 같은 판정 (`endpointReadsTemplate(endpoint, "parentKey")` — `catalog/runtime/cascaderLevels.ts:64` · `catalogPreviewSession.ts:3910-3918`) 이다. 그 endpoint 의 목록 요청은 `parentKey` 가 빈 맨 위 단계만 주고, 지금 순회 (`catalogPreviewSession.ts:3345-3372` — 목록을 끝 쪽까지) 는 맨 위 total 에서 끝난다. 계층 조각 자체가 전량 로드 뒤 로컬이므로 (F5) 조건 · 정렬 · 합계가 없어도 맨 위 행만 보인다. 그래서 거기 붙은 Table 은 부모 역할 (계층) 이 있으면 보기 종류와 무관하게 계층을 거절한다 — 행 0 + 사유 `treeTemplateUndeclared`, 패널이 `childTemplateField` 선언을 권한다. 요청 글자는 그대로다 (HC5). Cascader 는 무관하다.
- `field` 는 바인딩이 고른 부모 필드의 key 다. 계층이 여럿인 표 (본문 Decision 8) 는 지금 계층 (`treeBy`) 의 부모 필드를 싣는다. `body` 서버가 계층 하나만 답하면 다른 `field` 에 오류 (4xx) 로 답한다 — 모든 행이나 다른 계층의 자식을 돌려주지 않는다 (`childRows` 의 계약). 세션은 오류를 그 표의 오류로 보인다 (부분 결과 아님).
- `parent` 는 그 행 key 필드의 원래 값이다 (`keys` 와 같은 규칙 — `collections/view/serialize.ts:348-360` 의 `keyFieldValue`, 필드의 값 표현 선언).
- 응답: 직계 자식 행의 배열 (`responseMapping.dataPath`). 행마다 자식 유무 필드 (바인딩의 `fieldMap.hasChildren` — boolean). 맨 위 단계는 총 개수 (`totalPath` 또는 헤더) = 맨 위 행 수. 선택: 조상 key 목록 필드 (`fieldMap.ancestorKeys`).
- **전체 행 수** (`responseMapping.treeCountPath` — 선택, §4.7 순회의 완결 대조): 맨 위 응답 안의 경로, 조건 없이 그 collection 의 모든 단계 행 수. 맨 위 행 수인 `totalPath` 와 다르다. 순회 요청은 조건이 없으므로 이 수가 순회가 닿아야 할 고유 key 수다.
- **맨 위 단계의 답** = 부모 필드가 비었거나, 부모 key 가 가리키는 행이 collection 에 없는 행 (로컬 `parentRowsToTree` 가 맨 위에 세우는 행과 같다 — `catalog/runtime/dataBinding.ts:1167-1168`). 이 계약이 있어야 §4.7 의 순회가 모든 행에 닿는다. 계약을 어긴 서버 (고아 행을 맨 위에서 뺌) 와 순환 행 (A 의 부모 B · B 의 부모 A — 맨 위에서 닿지 않는다) 은 §4.7 의 행 수 대조가 드러낸다.
- key 는 계층 전체에서 유일해야 한다 (`responseMapping.keysUnique`). Cascader 는 이 선언이 없으면 단계 조회를 쓰지 않는다 (`catalog/runtime/catalogPreviewSession.ts:3938-3946`) — Table · Tree 도 같다.
- **모든 단계 한 번에** (선택 — §4.7 만 읽는다): `body` 는 `wholeTree: true` → `{ "childrenOf": { "field": "assemblyParentId", "levels": "all" }, "page": …, "total": true }` (조건 · 정렬 없음, 답은 그 계층의 모든 단계 행), `suffix` 는 `wholeTreeParam: "allLevels"` (+ `wholeTreeValue`, 기본 `"true"`) → `?allLevels=true&page=0&size=…`. 템플릿 형식에는 자리가 없다 (순회로 모은다).
- Oracle 예 (설명용 — 구현은 서버 쪽):

  ```sql
  SELECT t.*,
         CASE WHEN EXISTS (SELECT 1 FROM part c WHERE c.parent_id = t.part_id)
              THEN 1 ELSE 0 END AS has_children
    FROM part t
   WHERE t.parent_id = :parent          -- 맨 위 단계: t.parent_id IS NULL
                                        --   OR NOT EXISTS (SELECT 1 FROM part p WHERE p.part_id = t.parent_id)
   ORDER BY t.part_no
  OFFSET :offset ROWS FETCH NEXT :size ROWS ONLY
  ```

### 4.2 조건 · 검색이 실린 계층 조회 — `treeFilter`

- 뜻: 한 조회의 답 = 「그 부모의 직계 자식 중, 조건에 맞거나 조건에 맞는 후손이 있는 행」. 자식 유무 = 같은 조건에서 남는 자식이 있는지. 총 개수 = 그렇게 남은 맨 위 행 수.
- 로컬 평가기의 결과와 같아야 한다 (`dataBinding.ts:1254-1278` — 맞은 행에서 조상 쪽으로 표시).
- Oracle 예: 맞은 행에서 위로 걸어 남길 key 를 먼저 구한다. 단계별 `WHERE` 만 걸면 안 맞는 부모 아래의 맞는 행에 닿을 수 없다 (Oracle 문서 — `WHERE` 는 행마다 따로 판정한다).

  ```sql
  WITH kept AS (
    SELECT DISTINCT part_id
      FROM part
     START WITH status = :status                 -- 조건에 맞은 행
   CONNECT BY PRIOR parent_id = part_id          -- 그 조상들
  )
  SELECT t.*,
         CASE WHEN EXISTS (SELECT 1 FROM part c JOIN kept k ON k.part_id = c.part_id
                            WHERE c.parent_id = t.part_id)
              THEN 1 ELSE 0 END AS has_children
    FROM part t JOIN kept k ON k.part_id = t.part_id
   WHERE t.parent_id = :parent
   ORDER BY t.part_no
  ```

- 정렬은 조회마다 그 형제들에 선다 (`ORDER SIBLINGS BY` 와 같은 뜻). 따로 선언할 것이 없다.

### 4.3 총계 — `treeAggregates` · `totalsPath`

- 총계 조회 (`body`, 지금의 묶는 필드 없는 묶음 조회 — `catalog/runtime/tableGroupQuery.ts:47-60`): `{ "group": { "by": [], "aggregates": [{ "fn": "sum", "field": "weight", "as": "weight", "tree": { "by": "parentId", "scope": "leaves" } }] }, "where": … }`. 응답은 한 행이다.
- **묶음 단계 조회** (`catalogRowGroupLevelView` — `tableGroupQuery.ts:29-46`, 본문 Decision 3): 같은 모양으로 Column 집계마다 `tree` 를 싣는다. 여러 단계 묶음이면 단계마다 싣는다. `{ "group": { "by": ["status"], "aggregates": [{ "fn": "count", "as": "groupRowCount" }, { "fn": "sum", "field": "weight", "as": "weight", "tree": { "by": "parentId", "scope": "leaves" } }] }, "where": … }`.
  - 행 수 (`groupRowCount`) 에는 `tree` 를 싣지 않는다 — 묶음에 든 모든 단계의 행 수다. 서버 묶음의 개수 대조 (`mismatch` — `catalogPreviewSession.ts:4797-4905`) 가 이 값과 받은 행 수를 맞춘다.
  - 열의 범위가 `all` 이면 그 집계에 `tree` 를 싣지 않는다. 전부 `all` 이면 요청 글자가 지금과 같다 (HC5).
  - `tree` 가 있는 묶음 조회는 `treeAggregates` 선언이 덮는다 (총계 조회와 한 선언). 없으면 전량 로드 → 로컬, 사유 `treeNoGroupScope` (§4.4).
  - 반례 (Gate G1 · G3): 부모 R (상태 「사용 가능」, 무게 100) · 잎 L (R 의 자식, 상태 「사용 가능」, 무게 100) · 합계 행 없음 · `treeTotals: leaves` · 상태로 묶음 → 묶음 「사용 가능」 의 무게 합 100 (로컬 · 서버 둘 다). 지금 묶음 조회는 200.
- **단위 쌍 수량** (ADR 사이 계약 — 단위 상태의 증명. 규칙 · 상태 이름 `single` · `mixed` · `unknown` · 판정 함수 `unitStateOf` 는 ADR-341 `collections/fieldMeaning.ts` 소유. 여기는 요청 · 응답 자리만): `single` 은 「비어 있지 않은 단위가 정확히 하나 + 수량이 있는 행 중 단위가 빈 행 0」 일 때만이다. 비어 있지 않은 단위가 둘 이상이면 (빈 행이 있어도) `mixed`, 그 밖은 `unknown`.
  - 요청: endpoint 가 **`unitStates: true`** 를 선언했을 때만, 341 의 `unit: { fieldId }` 가 붙은 수량 열의 집계 옆에 단위 필드의 동반 집계 셋을 같은 `tree` 로 싣는다 — `{ "fn": "uniqueCount", "field": "unit", "as": "unitCount:<열 key>" }` · `{ "fn": "min", "field": "unit", "as": "unitMin:<열 key>" }` · `{ "fn": "valueCount", "field": "unit", "as": "unitValues:<열 key>" }`. 견줄 행 수는 같은 범위의 `count` — 범위 `all` 이면 묶음 조회가 이미 싣는 `{ "fn": "count", "as": "groupRowCount" }` (`tableGroupQuery.ts:41`) 이고 총계 조회도 같은 항목을 같이 싣는다 (지금 `:47-60` 에는 없다). `leaves` · `top` 이면 `{ "fn": "count", "as": "unitRows:<열 key>", "tree": … }` 를 하나 더 싣는다 — `groupRowCount` 는 범위 없는 모든 단계의 행 수다 (F9 의 개수 대조).
  - 서버 계약 (`unitStates`): `uniqueCount` = 비어 있지 않은 값의 고유 수, `valueCount` = 비어 있지 않은 값의 수 (SQL `COUNT(col)`), 빈 값 = null · 빈 글자. Oracle 예: `COUNT(DISTINCT unit)` · `MIN(unit)` · `COUNT(unit)` · `COUNT(*)` (Oracle 은 빈 글자를 null 로 둔다).
  - 판정: `unitCount` ≥ 2 → `mixed` · `unitCount` = 1 그리고 `unitMin` 이 비어 있지 않음 그리고 `unitValues` = 같은 범위의 행 수 → `single` (단위 = `unitMin`) · 그 밖 (`unitCount` 0 · 응답에 없음 · 수 불일치) → `unknown`. 서버 식은 로컬 (수량이 있는 행만 본다) 보다 엄격하다 — 수량도 단위도 빈 행이 있으면 서버는 `unknown` 일 수 있다 (수를 숨기는 쪽으로만 다르다).
  - 집계 어휘 `valueCount`: 형 (`catalog/document/types.ts` 의 집계 fn) 과 로컬 평가기 `viewAggregateOf` (`collections/view/evaluate.ts:742` — 빈 칸을 거른 뒤 `cells.length`) 에 더한다. 확장 집계 목록 `VIEW_EXTENDED_AGGREGATES` (`catalog/document/types.ts:988`) 에는 넣지 않는다 — 기존 `extendedAggregates` 선언 서버가 모르는 fn 이다. serializer 의 `unrunAggregates` (`collections/view/serialize.ts:746-760`) 는 `unitStates` 가 있으면 동반 집계 (`as` 가 `unitCount:` · `unitMin:` · `unitValues:` · `unitRows:` 로 시작) 을 `extendedAggregates` 검사에서 빼고, `unitStates` 없이 `valueCount` 가 든 조회는 경고 `AGGREGATE` 로 싣지 않는다. Column 의 집계 선택지 (F3) 에 내는지는 Phase 4 착수 때 정한다 — 이 ADR 은 동반 집계에만 쓴다.
  - 기존 `extendedAggregates` 만으로는 싣지 않는다 — 그 계약은 빈 단위를 세는지 말하지 않는다. 기존 집계 함수로 단위 `['kg', null]` 은 `uniqueCount` 1 · `min` kg 이라 1 kg 과 단위 미상의 2 가 「3 kg」 으로 보인다.
  - `unitStates` 가 없는 endpoint 에서 단위 쌍 수량 열이 있는 총계 · 묶음 조회는 전량 로드 → 로컬 (사유 `unitNoAggregates`, §4.4), 상한을 넘으면 서버 실행 그대로 두고 그 열만 `unknown` (수 없음 + 사유). 총계를 `totalsPath` 로 받는 endpoint 의 총계는 이 규칙을 타지 않는다 (아래 — 묶음 집계는 그대로 이 규칙).
  - 반례 (G3): 수량 1 · 2 의 단위가 모두 null → 서버 `uniqueCount` 1 · `min` null 이어도 `unknown` (`unitCount` 0 이 정상 응답, 1 이라도 `unitMin` null) · 단위 `['kg', null]` (수량 1 · 2) → `unitValues` 1 ≠ 행 수 2 → `unknown` · (1, kg) · (수량 빔, kg) · (2, 단위 빔) → `unitValues` 2 ≠ 행 수 3 → `unknown` (로컬은 수량이 있는 행 중 단위 빈 행이 있어 `unknown` — 같음) · 1 kg + 단위 빈 행 → 로컬 `unknown` · 서버 동반 집계 `unknown` · 둘 다 수 0.
  - 고정 단위 (`{ text }`) · 단위 없는 열은 동반 집계를 싣지 않는다 (지금 요청 그대로).
- 범위의 뜻: `leaves` = 자식이 없는 행 중 조건에 맞은 행, `top` = 부모가 없는 행 중 조건에 맞은 행, `all` = 조건에 맞은 모든 행. 길로만 남은 조상은 어느 범위에도 들지 않는다.
- Oracle 예 (`leaves`): `SELECT SUM(t.weight) FROM part t WHERE t.status = :status AND NOT EXISTS (SELECT 1 FROM part c WHERE c.parent_id = t.part_id)`.
- 목록 응답에 같이 오는 총계 (`responseMapping.totalsPath`): 그 경로의 객체가 필드 key → 값이다. 값이 객체면 Column 의 집계 종류 key (`sum` · `mean` …) 를 읽고, 스칼라면 그 값이다. `suffix` 형식 (Spring GET) 서버가 총계를 주는 길이다. 범위는 서버가 정한다 — 패널이 그렇게 보인다.
  - 단위 쌍 수량: `totalsPath` 는 동반 집계와 별개 경로다 — `unitStates` · `extendedAggregates` 와 무관하게 수량 key 옆의 **단위 필드 key** 값으로 단위 상태를 읽는다. 비어 있지 않은 글자 · 비어 있지 않은 글자 1 개 배열 → `single` (그 단위), 서로 다른 비어 있지 않은 글자 2 개 이상 배열 → `mixed`, 없음 · null · 빈 글자 · 빈 배열 · 빈 원소 (null · `""`) 가 섞인 배열 → `unknown`. 예: `{ "weight": 1200, "unit": "kg" }` → `single`, `{ "weight": 1200, "unit": ["kg", "lb"] }` → `mixed`, `{ "weight": 1200 }` · `[null]` · `["kg", null]` → `unknown` (수 대신 「단위 확인 불가」).
  - 총계를 `totalsPath` 로 받는 endpoint (선언 기준 — 요청 전에 정해진다) 의 총계는 §4.4 의 `unitNoAggregates` 줄을 타지 않는다. 응답에 단위 key 가 없거나 비면 상한과 무관하게 그 열만 `unknown` 이다 — 반례 (G3, Round 2 m5): `suffix` 서버가 `{ "weight": 1200, "unit": "kg" }` 를 주고 행이 10,000 을 넘음 → 전량 로드 없이 「1,200 kg」.

### 4.4 계층 조각의 판정 (한 함수 — `catalogTableSliceServable`)

| 조건 (위에서부터)                                                                                                                                                                                                                                                         | 결과                                                                                              | 사유 key (제안)          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------ |
| mock 이 아닌 endpoint 가 `{{ parentKey }}` 를 읽고 (`endpointReadsTemplate` — `cascaderLevels.ts:64`, `catalogPreviewSession.ts:3910-3918` 의 `!collection.useMockData` 와 같은 조건) `childTemplateField` 가 없다 · 바인딩에 부모 역할 (계층) 이 있다 (보기 종류와 무관) | 거절 (행 0 + `childTemplateField` 선언 권함) — 요청 글자는 그대로 · Cascader 무관                 | `treeTemplateUndeclared` |
| 행이 전부 여기 있다 (로컬 collection · 조회 형식 없는 endpoint)                                                                                                                                                                                                           | 로컬 실행 (지금)                                                                                  | —                        |
| 묶음 조각이 있고 `leaves` · `top` 열이 있는데 `treeAggregates` 가 없다                                                                                                                                                                                                    | 전량 로드 → 로컬                                                                                  | `treeNoGroupScope`       |
| 총계 · 묶음에 단위 쌍 수량 열이 있는데 `unitStates` 가 없다 (총계를 `totalsPath` 로 받는 endpoint 의 총계는 이 줄을 타지 않는다 — 묶음 집계는 탄다)                                                                                                                       | 전량 로드 → 로컬 (상한 초과면 서버 실행 + 그 열만 `unknown`)                                      | `unitNoAggregates`       |
| 묶음 조각이 있다                                                                                                                                                                                                                                                          | 계층 조회를 쓰지 않는다 (아래 계층 줄을 보지 않는다) — 지금의 묶음 판정으로 (집계에 `tree`, §4.3) | —                        |
| 자식 배열 역할 (`children`) 의 계층                                                                                                                                                                                                                                       | 전량 로드 → 로컬 (지금)                                                                           | `treeIndex`              |
| 자식 조회 선언이 없다                                                                                                                                                                                                                                                     | 전량 로드 → 로컬 (지금)                                                                           | `treeIndex`              |
| 지금 계층 (`treeBy`) 이 선언에 없다 (§4.1)                                                                                                                                                                                                                                | 전량 로드 → 로컬                                                                                  | `treeHierarchyUnmapped`  |
| 자식 유무 역할이 없다 · `keysUnique` 선언이 없다                                                                                                                                                                                                                          | 전량 로드 → 로컬                                                                                  | `treeNoChildFlag`        |
| 부모 필드가 계산 필드다                                                                                                                                                                                                                                                   | 전량 로드 → 로컬 (ADR-291 `COMPUTED` 과 같은 규칙)                                                | `treeComputed`           |
| 작성된 보기에 조건이 있고 `treeFilter` 가 없다                                                                                                                                                                                                                            | 전량 로드 → 로컬                                                                                  | `treeNoFilter`           |
| 합계 행이 있고 `treeAggregates` · `totalsPath` 가 없다                                                                                                                                                                                                                    | 전량 로드 → 로컬                                                                                  | `treeNoTotals`           |
| 위에 걸리지 않는다                                                                                                                                                                                                                                                        | 서버 실행 (`whole`)                                                                               | —                        |

- 서버 실행인 표에서 최종 사용자의 검색 · 열 필터는 `treeFilter` 가 있을 때만 받는다. 없으면 `accepts: "none"` (`treeNoFilter`) — 조작 자리가 나오지 않고 Do 는 report 로 거절한다. 최종 사용자의 한 번 조작이 전량 로드를 일으키지 않는다 (ADR-315 §4.3.1).
- 첫 줄 (`treeTemplateUndeclared`) 은 「행이 전부 여기 있다」 · 「자식 조회 선언이 없다」 보다 위다 — 그 endpoint 는 조회 형식이 없어도 맨 위 단계만 주므로, 아래 줄에 먼저 걸리면 지금처럼 맨 위 행만 읽고 끝난다. 판독 반례 (R 만 맨 위 · total 1 · 불량 자식 C 는 `parentKey=R` 에서만) 가 이 줄에서 거절된다.
- 표의 「전량 로드」 는 모두 §4.7 의 뜻이다 — 자식 조회를 답하는 endpoint 에서는 맨 위 순회 뒤 자식 조회를 단계별로 이어 모은다 (또는 `wholeTree`). 순회는 전체 행 수 (`treeCountPath`) 와 맞을 때만 완결이고, `wholeTree` 도 `treeCountPath` 도 없으면 순회하지 않고 거절 (`treeUncounted`) 이다.
- `childTopValue` 와 행 key 의 충돌은 판정이 아니라 행이 도착할 때 드러난다 — 서버 실행 펼침 · 전량 로드 어느 쪽이든 거절 (`treeTopCollision`, §4.1).
- 전량 로드는 상한 (`VIEW_LOCAL_LOAD_CAP` · §4.7 의 요청 수 상한) 을 넘으면 거절이다 — 행 없음 + 안내 (`apps/builder/src/builder/catalogRuntime/authoringNotices.ts:196` 의 판정이 같은 사유를 읽는다).
- 부모 하위 집계 (본문 Decision 2) 는 로컬 실행일 때만 계산한다.

### 4.5 기준 시각 · 서버 시각 (ADR 사이 계약 C2 — 343 이 채우고 342 가 자리를 가진다)

- `body`: 기간 조건은 조건 트리의 한 항목이다. 항목 모양과 뜻은 ADR-343 의 것 그대로다 (기간을 시작 · 끝 필드 경로와 `endIncluded` 로, `overlaps` 는 양 끝을, 보는 사람의 IANA 시간대 이름 `timeZone` 과 함께 — 서버는 기간 id 를 모른다). 이 ADR 이 더하는 것은 endpoint 선언 하나다 — **`periodTimeZone: true`** (날짜만 있는 값 — 조회 값과 날짜만 있는 행 경계 둘 다 — 을 항목의 `timeZone` 으로 해석한다) 가 있을 때만 기간 항목을 `body` 로 보낸다. 없으면 경고 `PERIOD` 로 싣지 않고 전량 로드 → 로컬 (상한 초과 거절). 반례 (G3): 행 12/11 16:00 ~ 17:00 UTC · 조회 12/12 → 서울은 포함, UTC 는 제외 — `timeZone` 이 달라 서버가 둘을 재현하고, 선언 없는 endpoint 는 로컬.
- `suffix`: 파라미터 하나 — `asOfParam` 이름, 값은 기준 시각의 글자. `asOfEncoding` 이 있으면 ADR-313 의 값 표현 (`compactDate` · `compactDateTime` · `epochMs` …) 으로 쓴다.
- `suffix` 기준 값 (뜻 · 판정은 ADR-343 소유 — 여기는 인용): 어떤 글자를 싣는지는 343 이 정한다 (`periods[].dateOnly` — 기간 필드가 날짜만이라는 343 의 선언): `asOfServer` 기간이 `dateOnly` 면 기준 값이 「현재」 · 시각이라도 보는 사람의 지역 날짜 글자를 싣고 `asOfNowValue` 를 쓰지 않는다 (날짜만 있는 행에 순간을 주면 서버가 자기 시간대로 날짜를 정한다). `dateOnly` 가 아니면 절대 순간 (「현재」 는 `asOfNowValue` 가 있으면 그 글자 — 예: `now`) 을 싣고, 날짜만 있는 기준 값은 그 날 하루 구간을 인자 하나로 말할 수 없어 싣지 않는다 (`PERIOD` + 로컬). `asOfEncoding` (ADR-313 의 값 표현) 은 그 글자의 표기다 — `compactDate` (예: `20261212`) 는 날짜만 있는 기준 값으로 취급하고, `compactDateTime` 으로는 절대 순간을 싣지 않는다.
- **그 자리를 채우는 것**: collection 의 `periods[]` 중 `asOfServer: true` 인 기간 (collection 당 최대 하나 — 둘이면 343 의 문서 검증이 거절) 에 대한 맨 위 「그리고」 의 `validAt` 하나뿐이다.
- **싣지 않는 것** (경고 `PERIOD`): 다른 기간의 `validAt` · 같은 기간의 `validAt` 둘 이상 · `overlaps` · `withinNext` · 「또는」 아래의 기간 조건 · `asOfParam` 이 없는 endpoint 의 기간 조건. 초안의 사유 key `periodUnsent` 는 두지 않는다 — 다른 미전송 조건과 같이 serializer 경고 (`PERIOD`) 가 보기를 전량 로드 → 로컬로 보낸다 (343 의 평가 · 「이 기기의 시각 기준」 표시). 상한 (`VIEW_LOCAL_LOAD_CAP` 10,000) 을 넘으면 보기 전체를 거절한다 — 부분 결과를 내지 않는다.
- 반례 (Gate G3): 장착 기간 (`asOfServer: true`) 에 `validAt 2026-12-12`, 보증 기간에 `validAt 2026-12-12` 을 건 보기 → 요청의 `asOfParam` 은 장착 기간 (`dateOnly`) 조건의 값 하나 (`asOf=20261212`), 보증 기간 조건은 요청에 0 + 경고 `PERIOD` → 로컬 판정. 보증 기간 하나만 건 보기는 인자 0 + 경고 `PERIOD`.
- 표의 모든 조회에 같은 값 — 본문 · 자식 · 총계 · 묶음 · 후보 값 · 고정 행. 값이 바뀌면 조회 전체를 버리고 다시 묻는다.
- 서버 시각: `responseMapping.serverTimePath` 의 글자 (ISO 또는 `asOfEncoding` 의 표기). 읽은 값은 세션이 기준 시각을 맞추는 데 쓴다 (343).

### 4.6 목록 조건 (`oneOf`) — 관련 목록의 key 묶음

- ADR-343 의 역방향 관련 목록은 참조 필드에 대한 `oneOf` 조건으로 나간다. `suffix` 는 지금처럼 같은 파라미터를 값마다 한 번 (`teamId=1&teamId=2` — Spring 은 `List` 로 묶는다), `listStyle: comma` 면 `teamId=1,2`.
- 값 수 상한 `oneOfLimit`: **선언하지 않은 endpoint 는 상한이 없다** — 지금 serializer (`collections/view/serialize.ts:490-512`) 가 `suffix` 101 개 · `body` 1,001 개를 경고 없이 보내는 것 그대로다 (HC5). 상한은 프리셋이 적는다 (§5 — `suffix` 프리셋 100 · JSON body 프리셋 1,000, 사용자 결정 10). 작성자가 패널에서 고칠 수 있다.
- `oneOfLimit` 를 넘는 조건은 싣지 않고 (경고 `ONE_OF_LIMIT`) 그 보기는 전량 로드 → 로컬, 상한을 넘으면 거절이다. 요청을 나눠 보내 합치지 않는다 — 쪽을 자르는 것이 서버라 나눈 답의 쪽은 합쳐도 한 쪽이 아니다.
- 호환 시험 (Gate G4): `oneOfLimit` 없는 `suffix` endpoint 에 값 101 개 · `body` endpoint 에 값 1,001 개 → 요청 글자가 Phase 0 스냅샷과 같다. 프리셋 endpoint 에 상한 + 1 개 → 요청에 그 조건 0 + `ONE_OF_LIMIT` + 로컬 판정 결과.

### 4.7 자식 조회 endpoint 의 전량 로드 — 단계별로 모으기 (본문 HC1 · Decision 4 · 사용자 결정 8)

- 대상: 이 ADR 의 자식 조회 선언 (`childRows` · `childParentParams` · `childTemplateField` · `wholeTree` · `wholeTreeParam`) 이 있는 endpoint 에서 §4.4 가 전량 로드로 판정한 보기. 그 선언이 없는 endpoint 는 지금 순회 (`catalogPreviewSession.ts:3345-3372` — 목록을 끝 쪽까지) 그대로다 (HC5). Cascader 식 `{{ parentKey }}` 템플릿만 있고 `childTemplateField` 가 없는 endpoint 는 지금 순회를 쓰지 않는다 — 그 목록 요청은 맨 위 단계만 줄 수 있어 순회가 맨 위 total 에서 끝나므로, 계층 Table 을 보기 종류와 무관하게 거절한다 (사유 `treeTemplateUndeclared`, §4.1 · §4.4 — 요청 글자는 그대로). 패널이 `{{ parentKey }}` 를 읽는 endpoint 에 Table · Tree 가 연결되면 `childTemplateField` 선언을 권한다.
- 순회의 맨 위 요청을 정할 수 없는 선언 (`childParentParams` 항목 둘 이상 + `childTopParam` · `childTopValue` 둘 다 없음 또는 맨 위 요청이 계층마다 같음 · `wholeTree` 없음) 은 순회하지 않고 보기를 거절한다 (사유 `treeHierarchyUnmapped`).
- 지금 순회가 틀리는 반례 (Gate G2): 부모 R 만 맨 위 요청에 나오고 (total 1), 상태 「불량」 인 자식 C 는 `parentId=R` 에서만 나온다. `treeFilter` 없이 「상태 = 불량」 보기 → 지금은 맨 위 total 1 에서 순회가 끝나 C 가 빠진다 (행 0). 고친 뒤: C 와 그 조상 R 이 보인다 (로컬 계층 필터 — F10). 같은 입력을 `childTemplateField` 없는 `{{ parentKey }}` 템플릿 endpoint 에 주면 순회하지 않고 행 0 + `treeTemplateUndeclared`.
- 순환 반례 (Gate G2): A 의 부모 B · B 의 부모 A · 맨 위 0 개 · `treeCountPath` 2 → 순회는 0 행으로 끝나 2 ≠ 0 → 거절 (`treeMismatch`). 로컬 트리 (`parentRowsToTree` — `collections/resolveCollectionItems.ts:484`, 순환마다 연결 하나를 끊는다 `:507-521`) 는 둘을 보인다 — 서버 순회는 같은 결과를 낼 수 없으므로 거절한다. `wholeTree` 서버는 A · B 를 그대로 주고 로컬 색인이 둘을 보인다.
- 절차:
  1. `wholeTree` (`body`) · `wholeTreeParam` (`suffix`) 이 있으면 그 요청을 끝 쪽까지 잇는다 (지금 순회와 같은 기구 — 다음 쪽 · 총 개수 규칙 그대로).
  2. 없으면 — `responseMapping.treeCountPath` (collection 전체 행 수, §4.1) 가 선언돼 있을 때만 — 맨 위 단계를 끝 쪽까지 받는다. 선언이 없으면 순회하지 않고 거절한다 (`failView` 사유 `treeUncounted`, 판정 단계에서 — 첫 요청도 내지 않는다). 선언이 있는데 맨 위 응답에 그 수가 없어도 같은 사유로 거절한다. 그다음 자식 유무가 참인 행 (자식 유무 역할이 없으면 받은 모든 행) 마다 자식 조회를 내고, 한 부모의 자식은 끝 쪽까지 잇는다. 받은 자식으로 다음 단계를 같은 방식으로 잇는다 (넓이 우선 — 동시 6, `catalogPreviewSession.ts:422`). 끝나면 모은 고유 key 수를 전체 행 수와 맞춘다 — 같아야 완결이다.
  3. 순회 요청에는 조건 · 정렬 · 기준 시각을 싣지 않는다 (행을 모으는 요청 — 판정은 로컬 평가기). 템플릿 load 인자는 쪽 · 부모 key 만 채운다.
  4. 따라가는 계층: 지금 계층이 선언에 있으면 그것, 없으면 선언된 계층 아무거나 (매핑의 첫 항목 · `childTemplateField` · `body` 는 지금 계층의 `field`). 같은 collection 의 행은 어느 계층으로 따라가도 맨 위에서 모두 닿는다 (§4.1 의 맨 위 계약). 받은 행은 모두 collection 의 목록 하나에 모이고 (`arrivedRows` 를 지난다 — F18), 로컬 계층 색인은 지금 계층의 부모 필드로 만든다.
- 상한 (가칭 — Phase 0 기준선에서 시간을 재고 확정한다):
  - 행: `VIEW_LOCAL_LOAD_CAP` (10,000) — 지금과 같다.
  - 요청 수: `TREE_LOCAL_LOAD_REQUEST_CAP = 1,000` (권장 — 동시 6 · 한 요청 0.1 s 면 약 17 s). 맨 위 쪽 · 자식 조회 · 그 다음 쪽을 모두 센다.
- 실패 (부분 결과 없음 — 보기 전체를 거절, 행 0 + 안내):
  - 행이 상한을 넘음 → 지금의 상한 거절 (`refuseView(count)`).
  - 요청 수가 상한을 넘음 → `failView` 사유 `treeRequestCap` (새 값 — 지금 사유 `cursorUnsendable` · `noProgress` · `incomplete` 옆).
  - 같은 key 가 두 번 옴 (다른 부모 아래 · 맨 위와 자식 둘 다 — 맨 위 요청이 모든 행을 주는 서버도 여기서 드러난다) 또는 순회 끝의 고유 key 수 ≠ 전체 행 수 (순환 · 맨 위 계약을 어긴 고아 행) → `failView` 사유 `treeMismatch`.
  - 전체 행 수 선언 · 값이 없음 → `failView` 사유 `treeUncounted` (안내: 「서버가 모든 단계를 한 번에 주는 인자나 전체 행 수를 선언하면 열립니다」).
  - 받은 행 key 가 `childTopValue` 와 같음 → `failView` 사유 `treeTopCollision` (§4.1).
  - `wholeTree` 는 한 번에 받으므로 행 수 대조 대상이 아니다 (맨 위 순환 행도 그 응답에 그대로 들어온다).
  - 안내 문구: 「이 서버는 단계마다 답해 모든 행을 모으지 못했습니다 — 서버가 모든 단계를 한 번에 주는 인자를 선언하면 열립니다」.
- 서버 실행으로 바뀌면 (조건이 사라짐 · 선언이 생김) 모은 목록은 버린다 (조회 key 가 다르다 — 묶음과 같다).

## 5. 조회 형식 설정과 프리셋 — 값 전문

| 설정 key                    | json-server (기본)                                  | Spring Data `Pageable`                    | Spring + Querydsl                                                            | 전자정부 프레임워크                |
| --------------------------- | --------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------- |
| `kind`                      | `suffix`                                            | `suffix`                                  | `suffix`                                                                     | `suffix`                           |
| `suffixes`                  | 선언 없음 (지금 기본 표 — `DEFAULT_QUERY_SUFFIXES`) | `{}` (빈 객체 — 모든 비교 받지 않음)      | `{}` — 패널 제안: `equals: ""` · `oneOf: ""` (`@QuerydslPredicate` 컨트롤러) | `{}` (조건은 endpoint 의 파라미터) |
| `oneOfLimit`                | 선언 없음 (상한 없음 — 지금)                        | `100`                                     | `100`                                                                        | `100`                              |
| `sortStyle`                 | `pair`                                              | `joined`                                  | `joined`                                                                     | `none`                             |
| `sortParam` · `orderParam`  | `_sort` · `_order`                                  | `sort` · (없음)                           | 같음                                                                         | —                                  |
| `multiSort`                 | 작성자                                              | 늘 여러 정렬 (`sort` 를 정렬마다 한 번)   | 같음                                                                         | —                                  |
| `pageParam` · `limitParam`  | `_page` · `_limit`                                  | `page` · `size`                           | 같음                                                                         | `pageIndex` · `pageUnit`           |
| `pageBase`                  | `1`                                                 | `0`                                       | `0`                                                                          | `1`                                |
| `pageSize`                  | 작성자                                              | `20` (Spring 기본)                        | 같음                                                                         | 작성자                             |
| `searchParam`               | 작성자 (`q`)                                        | 작성자                                    | 작성자                                                                       | 작성자 — 패널 제안 `searchKeyword` |
| `referencePaths`            | 없음                                                | 없음                                      | 없음 — 패널 제안 `dot` (U8 확인 뒤)                                          | 없음                               |
| `totalHeader`               | `X-Total-Count`                                     | —                                         | —                                                                            | —                                  |
| `responseMapping.dataPath`  | (배열 그대로)                                       | `content`                                 | 같음                                                                         | 작성자 (U6)                        |
| `responseMapping.totalPath` | —                                                   | `totalElements` 또는 `page.totalElements` | 같음                                                                         | 작성자 (U6)                        |
| `responseMapping.lastPath`  | —                                                   | `last` (`Slice` — 총 개수 없이)           | 같음                                                                         | —                                  |

- 「JSON body」 프리셋은 지금의 `body` 형식이고 선언 스위치 (`keyRows` · `groupRows` · `facets` · `extendedAggregates` · `childRows` · `wholeTree` · `treeFilter` · `treeAggregates` · `unitStates` · `periodTimeZone`) 를 보인다. `oneOfLimit` 은 `1000` 을 적는다.
- **필터 비교를 비우는 이유와 적는 법** (본문 Decision 6 · 사용자 결정 12): Spring Data 의 표준 `findAll(Pageable)` 은 `page` · `size` · `sort` 만 묶고 필드 조건은 적용하지 않는다 ([Spring Data web support — Basic Web Support](https://docs.spring.io/spring-data/commons/reference/repositories/core-extensions.html#core.web.basic)). 프리셋은 쪽 · 크기 · 정렬만 확실히 받는 값으로 채운다.
  - 「비움」 은 **`suffixes: {}` (빈 객체)** 로 적는다. `suffixes` 를 적지 않으면 (`undefined`) `??` 폴백이 지금 기본 표를 읽는다 — 폴백 자리 다섯: `catalog/runtime/tableStateQuery.ts:368-369` · `collections/view/serialize.ts:392` · `:838` · `catalog/runtime/scheduleWindowQuery.ts:185` · `codeView/generate.ts:1645`. 빈 객체는 폴백되지 않아 모든 비교가 「받지 않음」 (판정 `suffixComparison` · serializer 경고 `COMPARISON`) 이다. 새 폴백 자리를 만들 때도 `??` (빈 객체를 지나게) 를 쓴다 — `||` 금지.
  - 빈 객체가 저장 · 다시 열기에서 지워지지 않아야 한다 — 스키마 `schemas/dataChange.ts:177-194` 의 `suffixes: z.record(...)` 는 `{}` 를 받고, 저장 (`apps/builder/src/builder/stores/utils/dataChange.ts` `withQuerySerialization`) 은 객체를 통째로 둔다 (2026-12-12 코드 읽기). 패널 (`QueryFormatSection.tsx:195-209` — `setSuffix` 가 남은 비교로 객체를 만들고, `setFormat` 은 `kind: none` 이면서 `suffixes` 가 없을 때만 지운다) 이 마지막 비교를 끈 결과도 `{}` 로 남는다. Phase 2 가 이를 시험으로 고정한다.
  - 패널은 그 칸에 「endpoint 가 실제로 받는 비교만 켠다」 를 보이고, 서버 종류별 흔한 비교를 한 번에 켜는 제안 줄을 둔다 (Querydsl 의 「같음」 · 「목록 중 하나」, 전자정부의 검색 파라미터 `searchKeyword`).
  - 반례 (Gate G4): Spring 프리셋 endpoint 의 Table 에 `status=OPEN` 열 필터 → 최종 사용자의 열 필터는 받지 않음 (`accepts: "none"` · `suffixComparison` — 조작 자리 없음 · Do 는 report), 작성된 보기 조건은 요청에 0 + 경고 `COMPARISON` → 전량 로드 → 로컬 (CLOSED 행이 표에 서지 않는다).
- `joined` 정렬의 글자: `sort=<필드 key>,<asc|desc>` — 정렬마다 파라미터 하나, 순서대로. `empty` (빈 값 위치) 는 싣지 않는다 (Spring 의 `sort` 문법에 없다 — 빈 값 위치를 작성한 표는 그 정렬을 서버에 맡기지 않는 지금 규칙을 Phase 2 에서 확인한다).
- `pageBase: 0` 이 닿는 자리 셋: 첫 쪽의 번호 (`serialize.ts:719`), 다음 쪽 번호 (`collections/executeCollectionEndpoint.ts:338-347`), 템플릿의 `{{ page }}` (`catalogPreviewSession.ts:6213-6218`).
- `cursorPath` 를 Spring 의 `number` 에 잇지 않는다 — `number` 는 지금 쪽이다. 패널이 프리셋을 채울 때 `cursorPath` 를 비운다.
- `lastPath` 가 `true` 면 다음 쪽이 없다. `hasNextPath` 가 `false` 면 같다. 둘 다 없으면 지금 규칙 (쪽이 가득 찼으면 다음이 있다).
- 전자정부 프레임워크의 `searchCondition` 은 검색할 열을 고르는 서버 쪽 코드다. 프리셋은 endpoint 의 query 파라미터에 `searchCondition` 줄을 빈 값으로 더하고 작성자가 값을 적는다. 같은 VO 의 `pageSize` 는 쪽 번호 줄의 길이이므로 우리 `pageSize` 를 그 이름으로 보내지 않는다.
- 패널 문구 (기능 단위 — 번역 key 는 `apps/builder/src/i18n/messages/ko-KR.ts` · `en-US.ts`):

  | 칸                             | 문구                                                                                       |
  | ------------------------------ | ------------------------------------------------------------------------------------------ |
  | 서버 종류                      | 「없음 · json-server · Spring Data · Spring + Querydsl · 전자정부 프레임워크 · JSON body」 |
  | `sortStyle`                    | 「정렬 보내는 방식: 필드와 방향을 따로 / `필드,방향` 한 칸 / 보내지 않음」                 |
  | `pageBase`                     | 「첫 쪽 번호: 1 / 0」                                                                      |
  | `referencePaths`               | 「연결된 표의 조건: 보내지 않음 / `team.name=값` 으로 보냄」                               |
  | `suffixes` (프리셋)            | 「서버가 받는 비교만 켜세요 — 켜지 않은 비교는 서버로 보내지 않고 여기서 거릅니다」        |
  | `oneOfLimit`                   | 「목록 조건 값 수 상한 (비우면 상한 없음)」                                                |
  | `childParentParams`            | 「펼칠 때 불러오기 — 계층마다 부모 key 파라미터」                                          |
  | `childTemplateField`           | 「이 주소가 답하는 계층 (부모 필드)」                                                      |
  | `childTopParam`                | 「맨 위 단계를 묻는 파라미터 (권장 — 행 key 와 섞이지 않는다)」                            |
  | `childTopValue`                | 「맨 위 단계 값 (부모 파라미터에 넣음 — 같은 key 의 행이 오면 표가 열리지 않는다)」        |
  | `treeCountPath`                | 「모든 단계 행 수 (펼쳐 모을 때 다 왔는지 확인)」                                          |
  | `wholeTree` · `wholeTreeParam` | 「모든 단계를 한 번에 주는 인자 (선택 — 검색 · 합계를 여기서 할 때 씀)」                   |
  | `treeFilter`                   | 「계층 조회에서 조건에 맞는 행의 상위 행도 돌려준다」                                      |
  | `treeAggregates`               | 「합계 대상 (맨 아래 · 맨 위 · 모든 단계) 을 서버가 계산한다」                             |
  | `unitStates`                   | 「단위가 있는 수량의 단위 상태를 서버가 계산한다 (빈 단위 수 포함)」                       |
  | `periodTimeZone`               | 「기간 조건의 날짜를 보는 사람의 시간대로 해석한다」                                       |
  | `asOfParam`                    | 「기준일 파라미터」                                                                        |

- **가져오기의 제안 규칙** (`apps/builder/src/builder/panels/datatable/schemaImport/schemaImport.ts:92-110` 의 `operation.queryParams` 와 응답 스키마를 읽는다):

  | 보이는 것                                                                   | 제안                                     |
  | --------------------------------------------------------------------------- | ---------------------------------------- |
  | query 파라미터 `page` 와 `size` (또는 `Pageable` 을 가리키는 객체 파라미터) | Spring Data `Pageable`                   |
  | 위 + 응답에 `content` 배열과 `totalElements`                                | 응답 경로까지 채움                       |
  | 위 + 응답에 `content` 와 `last` 만 (`totalElements` 없음)                   | `lastPath` 를 채우고 `totalPath` 는 비움 |
  | 위 + 응답에 `content` 와 `page.totalElements`                               | `totalPath = page.totalElements`         |
  | query 파라미터 `pageIndex` 와 `pageUnit` (또는 `recordCountPerPage`)        | 전자정부 프레임워크                      |
  | 그 밖                                                                       | 제안 없음                                |

## 6. 문서에 쓰이는 것 (저장형)

| 자리                           | key                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 비고                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Table prop                     | `treeTotals` (`leaves` · `top` · `all`) · `showParentAggregates` (boolean) · `treeFields` ([{ parentId, hasChildren?, label }])                                                                                                                                                                                                                                                                                                                                                                                                       | `catalog/bindings/Table.binding.ts` · `catalog/document/d2Provenance.ts`                  |
| Column prop                    | `treeTotals` (없으면 Table 의 값)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `catalog/bindings/Column.binding.ts`                                                      |
| 바인딩 역할                    | `fieldMap.hasChildren` (Table · Tree 로 확대) · `fieldMap.ancestorKeys` (새 역할, 선택)                                                                                                                                                                                                                                                                                                                                                                                                                                               | 값은 필드 id (`DataFieldId`)                                                              |
| endpoint `querySerialization`  | `sortStyle` · `pageBase` · `referencePaths` · `listStyle` · `oneOfLimit` · `asOfParam` · `asOfNowValue` · `asOfEncoding` · `childRows` · `childParentParams` · `childTemplateField` · `childTopParam` · `childTopValue` · `wholeTree` · `wholeTreeParam` · `wholeTreeValue` · `treeFilter` · `treeAggregates` · `unitStates` · `periodTimeZone` · `preset` + 지금 형에만 있는 `pageParam` · `limitParam` · `pageSize` · `totalHeader`                                                                                                 | `collections/view/serialize.ts` 의 형 · `schemas/dataChange.ts` 의 스키마                 |
| endpoint `responseMapping`     | `lastPath` · `hasNextPath` · `totalsPath` · `serverTimePath` · `treeCountPath`                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `keysUnique` 는 지금 것                                                                   |
| 표 상태 (세션 · 브라우저 기억) | `treeBy` (지금 계층) · 계층별 `expandedKeys`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `catalog/runtime/tableState.ts` — 문서에는 기본값만                                       |
| 실행 조각                      | `totals[].tree` · `groups.aggregates[].tree` · `tree.served` · `tree.parentAggregates`                                                                                                                                                                                                                                                                                                                                                                                                                                                | `catalog/runtime/tableRowSlices.ts` — 저장하지 않는다                                     |
| 요청 · 응답 이름 (저장 안 함)  | 요청 항목 `childrenOf.levels: "all"` · 집계 `tree: { by, scope }` · 집계 fn `valueCount` (형에는 저장될 수 있다 — 아래 Phase 2) · 동반 집계 `as` `unitCount:<열 key>` · `unitMin:<열 key>` · `unitValues:<열 key>` · `unitRows:<열 key>` · 경고 `ONE_OF_LIMIT` · `PERIOD` (343 과 같은 이름) · `failView` 사유 `treeRequestCap` · `treeMismatch` · `treeUncounted` · `treeTopCollision` · 판정 사유 `treeHierarchyUnmapped` · `treeNoGroupScope` · `unitNoAggregates` · `treeTemplateUndeclared` · 상수 `TREE_LOCAL_LOAD_REQUEST_CAP` | `serialize.ts` · `tableGroupQuery.ts` · `catalogPreviewSession.ts` · `tableStateQuery.ts` |

공통 이름과의 대응: 계층 합계 방식의 잠정 이름 `totals.tree` 는 실행 조각의 이름 (`totals[].tree`) 으로 남고, 문서의 prop 이름은 `treeTotals` 다 — 합계 행은 문서에 「footer 에 Row 가 있다」 로 저장되고 (`apps/builder/src/builder/catalogRuntime/tableTotals.ts:21-42`) `totals` 라는 문서 key 가 없기 때문이다.

## 7. 읽는 소비자 목록 (Phase 0 에서 freeze)

| #   | 소비자                                                                                                                                                                                                                                                                                                                            | 읽는 것                                                |   Phase   |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | :-------: |
| 1   | `catalog/runtime/dataBinding.ts` `treeBoundRows` (`:1227-1323`) · `catalogRowTotals` (`:984-1002`)                                                                                                                                                                                                                                | 합계 범위 · 부모 하위 집계 · 서버가 준 자식            |   1 · 3   |
| 2   | `catalog/runtime/dataBinding.ts` 묶음 분기 (`:1558-1561 · 1633-1668`) · `catalog/runtime/tableGroupRows.ts`                                                                                                                                                                                                                       | 묶음의 대상 = 편 행 · 묶음 집계의 범위                 |     1     |
| 3   | `catalog/runtime/tableRowSlices.ts` (`:90-93 · 124 · 130-133`)                                                                                                                                                                                                                                                                    | 조각의 형                                              |   1 · 3   |
| 4   | `catalog/resolution/resolver.ts` 의 조각 만들기 (`:3771 · 4598`) · 합계 행 (`footer` 의 `totals` 행)                                                                                                                                                                                                                              | Table · Column prop → 조각, 「참고」 표식의 파생 변형  |     1     |
| 5   | Canvas — 같은 resolver 길 (`closedChild: false`, `resolver.ts:3777-3790`) · Cell rule (`catalog/generated/componentRulesTable.ts`)                                                                                                                                                                                                | 합계 값 · 「참고」 변형 (D3 — 두 consumer)             |     1     |
| 6   | `catalog/runtime/tableGroupQuery.ts` (`:47-60`)                                                                                                                                                                                                                                                                                   | 총계 조회의 범위                                       |     4     |
| 7   | `catalog/runtime/tableStateQuery.ts` `catalogTableSliceServable` (`:316-377`) · `CatalogTableRowService`                                                                                                                                                                                                                          | 계층 조각 판정 · 정렬 `none`                           | 2 · 3 · 4 |
| 8   | `collections/view/serialize.ts` (`:53-114` 형 · `:135-140` 요청 항목 · `:560-680` body · `:681-724` suffix)                                                                                                                                                                                                                       | 새 설정 · `childrenOf` · `asOfParam` · 참조 경로       | 2 · 3 · 4 |
| 9   | `collections/executeCollectionEndpoint.ts` (`:62-69` load 인자 · `:315-347` 다음 쪽 · 총 개수)                                                                                                                                                                                                                                    | `pageBase` · `lastPath` · `hasNextPath` · `totalsPath` |     2     |
| 10  | `catalog/runtime/catalogPreviewSession.ts` — 서버 묶음 조회 (`:4797-4905`) 옆의 자식 조회 · Cascader (`:3910-3993 · 4007-4100 · 6003-6006`) · 쪽 단위 (`:6213-6218`) · 상한 (`:3355 · 3489`)                                                                                                                                      | 자식 조회 · 판정 공유 · `{{ page }}`                   | 2 · 3 · 4 |
| 11  | `catalog/runtime/cascaderLevels.ts` (`cascaderLoadsLevels`)                                                                                                                                                                                                                                                                       | 자식 조회 선언의 한 판정                               |     3     |
| 12  | `catalog/runtime/collectionStore.ts` (`accept` · `startList` · `appendPage`)                                                                                                                                                                                                                                                      | 자식 목록 — 형 변경 없이 쓰는지 확인                   |     3     |
| 13  | DOM — Table 의 펼침 행 (`catalog/runtime/domBinding.runtime.ts`) · Tree (`catalog/runtime/delegatedDom.runtime.ts:1210` 의 `hasChildItems`)                                                                                                                                                                                       | 자리 자식 · 불러오는 중 · 어긋남 표시                  |   3 · 5   |
| 14  | `catalog/resolution/resolver.ts` `nestTreeRows` (`:1263`)                                                                                                                                                                                                                                                                         | Tree 의 서버 자식                                      |     5     |
| 15  | `catalog/runtime/tableState.ts` (`:155` `expandedKeys`) · `catalog/runtime/catalogTableController.ts`                                                                                                                                                                                                                             | `treeBy` · 계층별 펼침                                 |     5     |
| 16  | 패널 — `apps/builder/src/builder/components/property/CollectionBinding.tsx` (`:138-142 · 421-473`) · `apps/builder/src/builder/panels/properties/catalog/CatalogFilterSection.tsx` (합계 스위치) · `apps/builder/src/builder/panels/datatable/editors/QueryFormatSection.tsx` · `ApiEndpointEditor.tsx` (`:440-463` `keysUnique`) | 역할 · 스위치 · 서버 종류 · 선언                       |   1 ~ 5   |
| 17  | 가져오기 — `apps/builder/src/builder/panels/datatable/schemaImport/schemaImport.ts` · `editors/SchemaImportSection.tsx`                                                                                                                                                                                                           | 형식 제안                                              |     2     |
| 18  | 데이터 변경 — `schemas/dataChange.ts` (`:177-194`) · `apps/builder/src/builder/stores/utils/dataChange.ts` (`:364-370`) · `types/collection.types.ts`                                                                                                                                                                             | 새 설정 key 가 저장까지 닿는지                         |     2     |
| 19  | 안내 — `apps/builder/src/builder/catalogRuntime/authoringNotices.ts` (`:196`) · `panels/properties/catalog/CatalogAuthoringNotices.tsx`                                                                                                                                                                                           | 전량 로드 · 거절의 새 사유                             |   3 · 4   |
| 20  | Code 보기 — `codeView/generate.ts` · `apps/builder/src/builder/catalogRuntime/codeViewSnippets.ts`                                                                                                                                                                                                                                | 새 prop · 설정의 출력 (U11)                            |   1 · 2   |

## 8. Phase

### Phase 0 — 목록 확정 · 기준선 (G0)

- 본문 F1 ~ F18 을 현재 줄 번호로 다시 맞춘다. §2 의 U1 ~ U12 를 확정하고 결과를 §10 에 적는다.
- U1 (부모 key 필드 + 묶기) 을 `it.fails` 로 고정한다.
- §7 표의 소비자를 `rg "slices\.tree|slices\.totals|treeIndex|parentKey|querySerialization"` 로 다시 찾아 빠진 자리를 더한다.
- 기준선 둘 (§2).
- 바뀌는 파일: 없음 (시험 fixture 와 이 문서만).

### Phase 1 — 합계 범위 · 부모 하위 집계 · 묶음의 대상 (G1) — 로컬

- 목표: 본문 Decision 1 · 2 · 3 의 로컬 실행. 서버 요청의 모양은 건드리지 않는다.
- 판정만 이 Phase 에 당긴다: 계층 데이터 표에서 범위가 `all` 이 아닌 열이 있으면 서버 묶음 조회 · 총계 조회를 쓰지 않는다 (`catalog/runtime/tableStateQuery.ts` — 전량 로드 + 사유 `treeNoGroupScope` · `treeNoTotals`). Phase 4 가 `treeAggregates` 선언으로 서버 실행을 다시 연다 — 그 사이에 서버 묶음 합이 범위 없이 (부모 100 · 잎 100 → 200) 나오지 않게.
- 바뀌는 파일:
  - `catalog/bindings/Table.binding.ts` · `Column.binding.ts` · `catalog/document/d2Provenance.ts` — `treeTotals` · `showParentAggregates`.
  - `catalog/runtime/tableRowSlices.ts` — `totals[].tree` · `groups.aggregates[].tree` · `tree.parentAggregates`.
  - `catalog/runtime/dataBinding.ts` — 범위 함수 하나 (가칭 `catalogTreeAggregateRows(index, kept, scope, under?)` — 계층 색인 · 맞은 행 · 범위 · 가지) 를 `treeBoundRows` 의 합계 (`:1315-1320`), 부모 칸, 묶음 분기가 부른다. 묶음 분기는 계층 데이터일 때 편 행을 대상으로 한다 (부모 key · 자식 배열 둘 다 — `:1558-1561` 의 `!parentKey` 를 푼다).
  - `catalog/runtime/tableGroupRows.ts` — 묶음 집계가 범위 안의 행만 읽는다.
  - `catalog/resolution/resolver.ts` — prop → 조각, 부모 칸의 「참고」 파생 값 (칸 record 의 파생 변형 · 화면 낭독용 글자).
  - `catalog/generated/componentRulesTable.ts` — Cell rule 의 파생 변형 하나 (직접 편집 정본 — 낮춘 글자색 + 앞 표식). `/cross-check` 대상.
  - `catalog/runtime/domBinding.runtime.ts` — 「참고」 칸의 화면 낭독용 글자.
  - 패널: `apps/builder/src/builder/panels/properties/catalog/CatalogFilterSection.tsx` (합계 스위치 옆 「합계 대상」 · 「빈 부모 칸에 하위 집계」) · Column 의 「합계 대상」 (기본 「표 설정대로」) · 번역 key.
  - ADR-341 연결: 집계 종류를 푸는 341 의 함수가 있으면 그것을 부른다 (없으면 Column 의 값만 — §1).
- 편집과의 경계: 「참고」 칸은 편집 격자 (ADR-317) 에서 빈 칸이다 — 칸 편집기는 저장 값 (빈 값) 으로 열리고, 값을 적으면 그 값이 부모의 자기 값이 되어 「참고」 가 사라진다. 칸 범위 복사 (`catalog/runtime/tableCellSelection.ts`) 는 저장 값을 싣는다.
- 검증:
  - §3 의 두 표를 그대로 단위 시험으로 (하드코딩한 기대값 — 합계 행 · 묶음 집계 · 부모 칸, 조건 유무, 부모 key · 자식 배열 둘 다).
  - `adr315TreeRows.test.tsx` 의 합계 시험을 범위마다 하나씩으로 넓힌다 (`all` = 15 그대로 · `leaves` · `top` 은 fixture 에서 계산해 적는다).
  - 원복 RED 대상 (변이): 범위 무시 (`leaves` 가 `all` 과 같은 값) · 길로 남은 조상을 더함 · 부모 값이 있는데 덮음 · 「참고」 값이 정렬에 들어감 · 「참고」 값이 저장 payload 에 들어감 · 묶음이 맨 위 행만 셈 · 부모 key 표에서 묶음 없음 · 범위 함수를 지나지 않는 합계 자리 (정적).
  - 정적 게이트 (새 파일 `adr342TreeAggregate.static.test.ts`): 계층 합계 · 부모 칸 · 묶음 집계가 범위 함수 하나를 부른다.
  - HC8: 기준선 하니스에서 `all` 대 `leaves` · 하위 집계 끔 대 켬 교대 3 쌍.
  - live: Builder 에서 계층 표에 합계 행 · 「합계 대상」 을 바꿔 Canvas 와 Publish 의 합계 값이 같이 바뀌는 것 1 회.

### Phase 2 — 조회 형식 설정 · 프리셋 · 가져오기 제안 (G4) — 계층과 독립

- 목표: 본문 Decision 6 과 Decision 7 의 자리 (`asOfParam` · `serverTimePath` — 값은 ADR-343 의 기간 조건이 들어오기 전까지 싣지 않는다).
- 바뀌는 파일:
  - `collections/view/serialize.ts` — 형에 새 설정, `suffix` 의 정렬 (`:681-696`) 에 `sortStyle`, 쪽 (`:718-724`) 에 `pageBase`, 참조 경로 조건 (`:458-461` · `:416-417`) 에 `referencePaths`, `oneOf` (`:490-512`) 에 `listStyle` · `oneOfLimit` (없으면 상한 없음 — 지금 그대로). 경고 코드: `sortStyle: none` 인데 정렬이 있으면 `SORT_UNSENT` (제안) · `oneOfLimit` 초과 `ONE_OF_LIMIT`.
  - `collections/executeCollectionEndpoint.ts` — 다음 쪽 번호 (`:338-347`) 에 `pageBase`, `lastPath` · `hasNextPath` 읽기.
  - `catalog/runtime/catalogPreviewSession.ts` — `{{ page }}` 에 `pageBase` (`:6213-6218`).
  - `catalog/runtime/tableStateQuery.ts` — 정렬 조각에 `accepts: "none"` (`suffixNoSort`), `joined` 는 여러 정렬을 담는다.
  - 새 파일 `collections/view/queryPresets.ts` — 프리셋 표 (§5 — `suffixes: {}` · `oneOfLimit` 를 직접 적는다. `preset` 이름은 번역 함수가 읽지 않으므로 상한 · 비교는 값으로 들어가야 한다). serializer 는 import 하지 않는다 (패널과 가져오기만).
  - `schemas/dataChange.ts` (`:177-194`) · `types/collection.types.ts` · `apps/builder/src/builder/stores/utils/dataChange.ts` — 새 key 와 지금 빠져 있는 `pageParam` · `limitParam` · `pageSize` · `totalHeader`. 뒤 Phase 가 읽는 선언 key (`childRows` · `childParentParams` · `childTemplateField` · `childTopParam` · `childTopValue` · `wholeTree` · `wholeTreeParam` · `wholeTreeValue` · `treeFilter` · `treeAggregates` · `unitStates` · `periodTimeZone` · `responseMapping.treeCountPath`) 와 집계 fn `valueCount` (`catalog/document/types.ts` 의 집계 fn 형 — 평가 · 직렬화는 Phase 4) 도 스키마 · 형에는 이때 넣는다 (contract 를 한 번만 올린다) — 패널 스위치는 그것을 읽는 Phase 에서 낸다.
  - 패널: `apps/builder/src/builder/panels/datatable/editors/QueryFormatSection.tsx` (서버 종류 · 새 칸) · `ApiEndpointEditor.tsx` (응답 경로 `lastPath` · `hasNextPath` · `totalsPath`) · 번역 key.
  - 가져오기: `apps/builder/src/builder/panels/datatable/schemaImport/schemaImport.ts` (제안 계산) · `editors/SchemaImportSection.tsx` (제안 한 줄).
- 검증:
  - HC5: Phase 0 의 요청 글자 스냅샷이 그대로 통과한다 (설정을 바꾸지 않은 endpoint). 스냅샷에 `oneOf` 값 `suffix` 101 개 · `body` 1,001 개 요청을 더해 둔다 (§4.6 호환 시험).
  - `oneOfLimit`: 프리셋 endpoint 에 상한 + 1 개 → 요청에 그 조건 0 · 경고 `ONE_OF_LIMIT` · 전량 로드 뒤 로컬 결과가 맞음. 상한과 같은 수는 그대로 실림.
  - 프리셋의 필터 비움: Spring 프리셋 + `status=OPEN` (§5 반례 — 열 필터는 받지 않음, 작성된 조건은 `COMPARISON` + 전량 로드) · `suffixes: {}` 가 저장 → 다시 열기 · 패널에서 비교를 켰다 끈 뒤에도 빈 객체 (`undefined` 로 바뀌면 기본 표가 살아난다) · 폴백 다섯 자리가 빈 객체를 「받지 않음」 으로 읽음.
  - 프리셋마다 요청 글자를 하드코딩한 기대값과 대조: 정렬 둘 (`sort=team,asc&sort=score,desc`) · 둘째 쪽 (`page=1` — 0 부터) · 전자정부 (`pageIndex=2&pageUnit=10`, 정렬 파라미터 0 · 검색 파라미터 0) · 프리셋만으로는 조건 · 검색 · 참조 경로가 요청에 0. 작성자가 제안을 켠 뒤: Querydsl 「같음」 + `referencePaths: dot` → `team.name=A` · 전자정부 검색 `searchKeyword=…`.
  - 응답: `content` · `totalElements` · `last: true` 에서 다음 쪽 요청 0, 쪽이 딱 찼고 `last: false` 면 다음 쪽 요청.
  - `sortStyle: none` endpoint 의 Table 에서 머리글 정렬이 받지 않는 상태 (조작 자리 없음 · Do 는 report).
  - 가져오기: Spring 표본 (U7) · 전자정부 표본 · 해당 없는 표본 셋의 제안.
  - 원복 RED 대상: `pageBase` 무시 (둘째 쪽이 `page=2`) · `joined` 가 두 파라미터로 나감 · `none` 인데 `_sort` 가 나감 · `referencePaths` 없이 경로가 실림 · `last` 를 읽지 않음 · 기본값이 바뀜 (스냅샷 불일치) · `oneOfLimit` 없는 endpoint 에 기본 상한이 걸림 (값 101 개가 빠짐) · 프리셋이 `equals` 를 켬 · 빈 `suffixes` 가 기본 표로 폴백 (`||`).
  - live: 가짜 Spring 서버 (하니스 안 — `page` 0 부터 · `sort` 여러 번 · `Page` 응답) 에 Table 을 연결해 정렬 둘 + 쪽 넘기기 1 회.

### Phase 3 — 자식을 펼칠 때 불러오기 (G2) — Table

- 목표: 본문 Decision 4. 조건 없는 계층 표의 서버 실행.
- 바뀌는 파일:
  - `collections/view/serialize.ts` — `SerializedRequestItems.childrenOf` (`:135-140` — `{ field, parent }` · `{ field, levels: "all" }`), `body` 조립과 `suffix` 파라미터 (`childParentParams` 에서 지금 계층의 이름 · 맨 위 단계의 `childTopParam` (있으면 부모 파라미터를 뺀다) 또는 `childTopValue` · `wholeTreeParam`), 경고 `CHILDREN_OF` (선언 없이 · 선언에 없는 계층으로 요청됐을 때 — 싣지 않는다).
  - `catalog/runtime/tableStateQuery.ts` — 계층 조각 판정 (§4.4 — 첫 줄 `treeTemplateUndeclared` 는 `endpointReadsTemplate` 를 읽는다) 과 `CatalogTableRowService` 에 선언 · 바인딩 사실.
  - `catalog/runtime/cascaderLevels.ts` · `catalogPreviewSession.ts` (`:3910-3918 · 6003-6006`) — 자식 조회 선언의 판정 하나 (가칭 `catalogEndpointChildRows`). Cascader 는 그 판정을 읽고 보관은 그대로.
  - `catalog/runtime/catalogPreviewSession.ts` — 자식 조회 (서버 묶음의 `syncGroupRows` 와 같은 모양: (목록 노드, 조회 key, 계층, 부모 key) → 목록, `takeAnswer` · `loadEveryPage` · 동시 6 · 조회 key 가 다르면 버림), 상한 판정, 어긋남 판정. 전량 로드 순회 (`:3345-3372`) 에 §4.7 — 자식 조회 endpoint 면 `wholeTree` 또는 단계별 순회 (`treeCountPath` 가 있을 때만 — 끝에 고유 key 수 대조), 요청 수 상한 `TREE_LOCAL_LOAD_REQUEST_CAP`, `failView` 사유 `treeRequestCap` · `treeMismatch` · `treeUncounted` · `treeTopCollision` (받은 행 key 와 `childTopValue` 대조 — 서버 실행 펼침에도). `childTemplateField` 없는 `{{ parentKey }}` 템플릿 endpoint 는 순회하지 않는다 (`treeTemplateUndeclared`).
  - `catalog/runtime/tableRowSlices.ts` — `CatalogRowTree.served(parentKey)` (묶음의 `served` 와 같은 모양 — 행 · 어긋남 · 상태).
  - `catalog/runtime/dataBinding.ts` — `treeBoundRows` 가 서버 실행일 때 색인 대신 「맨 위 목록 + `served`」 를 걷는다: 자식 유무가 참이고 답이 없으면 자리 자식 하나, 답이 있으면 그 행들. 따로 들어온 행은 `arrivedRows` (`:363-370`) 를 지난다. 조건 · 정렬 · 합계는 하지 않는다 (서버 것).
  - `catalog/runtime/domBinding.runtime.ts` — 어긋남 표시 · 상한 안내 행.
  - 패널: `CollectionBinding.tsx` (Table · Tree 에 「자식 유무 필드」 · 「조상 key 필드」) · `QueryFormatSection.tsx` (자식 조회 선언) · `authoringNotices.ts` (새 사유).
- 검증:
  - 가짜 서버 (요청 글자를 기록) 로: 맨 위 조회 → r0 펼침 → 자식 조회 → 손자 펼침. 세 선언 방식 (`body` · `suffix` · 템플릿) 의 요청 글자.
  - 계층 둘 (§4.1 의 조립 · 위치): 같은 P 를 두 계층에서 펼침 → 두 요청이 다름 (`suffix` 파라미터 이름 · `body` 의 `field`) · 맨 위 요청도 다름 (`childTopValue` · `childTopParam` 의 매핑 값). `childTopParam` 의 `value` 가 글자 하나인 두 계층 → `treeHierarchyUnmapped`. 매핑 항목이 하나뿐인 endpoint 에서 다른 계층의 표 → 요청에 자식 조회 0 · `treeHierarchyUnmapped` · 전량 로드. 템플릿 + `childTemplateField: assemblyParentId` 에서 위치 계층 표 → 같다. 항목 둘 + `childTopParam` · `childTopValue` 둘 다 없음 → 두 계층 다 `treeHierarchyUnmapped`. 맨 위 표식: `childTopValue: "root"` 에 key `root` 행 (글자 · 숫자 key 둘 다) 이 맨 위 · 자식 응답에 옴 → 행 0 + `treeTopCollision` · `childTopParam: { name: "level", value: "top" }` → 맨 위 `?level=top` (부모 파라미터 0) · key `root` 행의 자식 `?assemblyParent=root`.
  - 전량 로드 (§4.7): 부모 R · 불량 자식 C (`parentId=R` 에서만) · `treeFilter` 없음 · 「상태 = 불량」 → C 와 R 이 보임 · 순회 요청에 조건 0. `wholeTree` 선언 → 자식 조회 0 · `childrenOf.levels: "all"` 요청 하나 (쪽 수만큼). 요청 수 상한 · 행 상한 · 같은 key 두 번 → 행 0 + 거절 (`treeRequestCap` · 상한 거절 · `treeMismatch`). 순환 A ↔ B · 맨 위 0 · `treeCountPath` 2 → 행 0 + `treeMismatch` · `treeCountPath` 선언 없음 → 순회 요청 0 + `treeUncounted` · 선언은 있는데 응답에 수 없음 → `treeUncounted` · `wholeTree` 의 순환 → A · B 둘 다 (로컬 트리와 같음). `childTemplateField` 없는 `{{ parentKey }}` 템플릿 endpoint + R · C 입력 · 「상태 = 불량」 → 행 0 + `treeTemplateUndeclared` · 조건 · 정렬 · 합계 없는 계층 Table → 행 0 + `treeTemplateUndeclared` · 부모 역할 없는 평면 Table → 지금 그대로 · 요청 글자는 Phase 0 스냅샷과 같음 · 조건 없는 Cascader 는 그대로. 자식 유무 역할 없는 표 → 모든 행에 묻고 빈 답은 잎.
  - 선언이 하나라도 모자란 조합 (§4.4 의 줄마다) 에서 `childrenOf` 가 요청에 0 이고 전량 로드 또는 거절.
  - 한 부모의 자식이 쪽 크기를 넘음 → 끝까지 이어 받음. 상한을 넘는 가지 → 열리지 않고 안내.
  - 어긋난 응답 (부모 필드 값이 다름 · 다른 부모 아래의 같은 key) → 표시.
  - 「모두 펼침」 이 창 밖 행을 묻지 않음 (요청 수).
  - 가상 표: 펼친 순서 · 깊이 (`aria-level`) · 빈 행 0 (ADR-315 의 `adr315GroupWindow.test.tsx` 모양).
  - 참조 열이 있는 표에서 자식 행의 참조 셀.
  - Cascader 기존 시험 (`catalog/__tests__/adr322Cascader.test.ts` 외) 통과.
  - 원복 RED 대상: 선언 없이 `childrenOf` 가 나감 · `parent` 가 글자로 바뀜 (숫자 key) · 자식 유무를 읽지 않음 (모든 행에 펼침) · 늦은 응답을 받음 · `arrivedRows` 를 지나지 않음 · 판정이 컴포넌트 타입을 봄 (정적) · 계층과 무관한 파라미터 하나로 두 계층의 요청이 같음 · 전량 로드가 맨 위 total 에서 끝남 (C 빠짐) · 상한을 넘었는데 모은 일부를 보임 · 행 수 대조 없이 순환 입력을 받음 · `treeCountPath` 없이 순회함 · `childTopValue` 충돌을 받음 · 템플릿만 있는 endpoint 에서 맨 위 행만 보임.
  - live: 가짜 Spring 서버의 30,000 행 부품 구조 (맨 위 200 · 깊이 5) — 맨 위 쪽 → 펼침 → 「더 보기」 · 가상 스크롤, 요청 수와 행 순서를 서버 쪽 기록과 대조.

### Phase 4 — 계층 표의 서버 필터 · 정렬 · 총계 · 기준 시각 (G3)

- 목표: 본문 Decision 5 · 7.
- 바뀌는 파일:
  - `catalog/runtime/tableStateQuery.ts` — `treeFilter` · `treeAggregates` · `totalsPath` 를 읽는 판정, 검색 · 열 필터 조각의 `accepts: "none"` (`treeNoFilter`).
  - `catalog/runtime/tableGroupQuery.ts` · `collections/view/serialize.ts` — 총계 조회 (`catalogRowTotalsView`) 와 묶음 단계 조회 (`catalogRowGroupLevelView` — `:29-46`) 의 Column 집계마다 `tree` (행 수 `groupRowCount` 제외 · 전부 `all` 이면 없음 — §4.3), 단위 쌍 수량의 동반 집계 (`uniqueCount` · `min` · `valueCount` 와 같은 범위의 행 수 — `unitStates` 가 있을 때만, `unrunAggregates` 가 동반 집계를 `extendedAggregates` 검사에서 뺀다). `collections/view/evaluate.ts` `viewAggregateOf` — `valueCount`. `catalog/runtime/tableGroupRows.ts` (로컬 묶음 행) 와 서버 묶음 행 (`catalogServedGroupBoundRows`) 이 같은 단위 상태 읽기 (341 의 `unitStateOf`) 를 부른다.
  - `collections/executeCollectionEndpoint.ts` — `totalsPath` 읽기. `catalog/runtime/catalogPreviewSession.ts` — 그 값을 `servedTotals` 로 (지금 서버 총계가 가는 자리 — `dataBinding.ts:1600-1611`).
  - `collections/view/serialize.ts` — `suffix` 의 기준 시각 파라미터 (`asOfParam` · `asOfNowValue` · `asOfEncoding`) 에 `asOfServer` 기간의 맨 위 `validAt` 하나만, 그 밖의 기간 조건은 경고 `PERIOD` (§4.5). 기간 조건 · `periods[].asOfServer` 는 ADR-343 의 것이다 (343 이 아직이면 자리와 시험 fixture 만). `collections/executeCollectionEndpoint.ts` — `serverTimePath` 읽기 · `totalsPath` 의 단위 필드 key 읽기 (`unitStates` 와 무관). `body` 기간 항목은 `periodTimeZone` 이 있을 때만 (항목은 343), `suffix` 기준 값의 날짜 제한 (§4.5).
  - 패널: 받지 않는 조각의 사유 (`apps/builder/src/builder/catalogRuntime/filterBarRefused.ts` 와 같은 방식) · 서버 총계일 때 「합계 대상은 서버가 정한다」.
- 검증:
  - §4.4 의 줄마다 판정 결과를 하드코딩한 표와 대조 (세션 · 패널 · Do 가 같은 답).
  - 같은 fixture 로 로컬 결과와 가짜 서버 (§4.2 의 규칙을 구현) 의 행 · 자식 유무 · 합계가 같음 — 조건에 안 맞는 부모 아래의 맞는 행 포함.
  - 정렬이 조회마다 실림 (맨 위 · 자식 둘 다).
  - 조회가 바뀐 뒤 늦게 온 자식 응답 버림. 펼침 상태 유지.
  - 미저장 변경: 불러온 가지의 행 편집 · 불러오지 않은 부모로 옮긴 행 (그 부모를 펼치면 자식 목록에 선다) · 조회 뒤에도 변경 유지.
  - 묶음 단계 범위 (§4.3 반례): 부모 100 · 잎 100 · 같은 상태 · 합계 행 없음 · `leaves` → 묶음 조회 요청의 집계에 `tree` (행 수에는 없음) · 가짜 서버 묶음 합 100. `treeAggregates` 없음 → 요청 0 · `treeNoGroupScope` · 로컬 묶음 합 100. 전부 `all` → 요청 글자가 Phase 0 스냅샷과 같음. 두 단계 묶음 → 단계마다 `tree`.
  - 단위 쌍 수량: 동반 집계 `unitCount:<열 key>` · `unitMin:<열 key>` · `unitValues:<열 key>` 와 같은 범위의 행 수 (`all` = `groupRowCount` · 총계 조회에도, `leaves` = `unitRows:<열 key>`) 가 요청에 있음 (`unitStates` 선언 endpoint) · 응답에서 `unitCount` 2 → `mixed` · 1 + `unitMin` 있음 + `unitValues` = 행 수 → `single` · 수 불일치 · 없음 → `unknown`. §4.3 반례 셋 (단위 모두 null · `['kg', null]` · (1, kg) (수량 빔, kg) (2, 단위 빔)) → `unknown`. `extendedAggregates` 만 있고 `unitStates` 없는 endpoint → 동반 집계 0 · 상한 안이면 전량 로드 → 로컬 (사유 `unitNoAggregates`, 로컬 결과 = 하드코딩한 기대값) · 상한 초과면 서버 실행 + 그 열만 `unknown` (수 0). `totalsPath` 의 단위 필드 값 글자 · 1 개 배열 · 2 개 배열 · 빈 배열 · 없음 · `[null]` · `["kg", null]` · 빈 글자 → `single` · `single` · `mixed` · `unknown` · `unknown` · `unknown` · `unknown` · `unknown`. `totalsPath` `{ weight: 1200, unit: "kg" }` + 행 10,000 초과 → 전량 로드 0 · 「1,200 kg」. `valueCount` 로컬 값 = 빈 칸을 뺀 수 · `unitStates` 없는 조회의 `valueCount` → `AGGREGATE` 경고.
  - 기준 시각이 본문 · 자식 · 총계 · 후보 값 조회에 같은 글자로. 기간 시간대 (§4.5 반례): `periodTimeZone` 없는 `body` endpoint → 기간 항목 요청 0 + `PERIOD` + 로컬, 있으면 항목에 `timeZone` (서울 · UTC 요청이 다름) · `suffix`: `dateOnly` 기간 + 「현재」 → 보는 사람의 지역 날짜 글자 (`asOfNowValue` 0) · `dateOnly` 가 아닌 기간 + 「현재」 → 절대 순간 (또는 `asOfNowValue`) · `dateOnly` 가 아닌 기간 + 날짜만 있는 기준 값 (`compactDate` 포함) → 인자 0 + `PERIOD` · `compactDateTime` 으로 절대 순간을 싣지 않음. 장착 기간 (`asOfServer`) · 보증 기간 `validAt` 반례 (§4.5) → 인자는 장착 기간 것만, 보증 기간 조건은 요청에 0 + `PERIOD` + 로컬. `overlaps` · `withinNext` · 같은 기간 `validAt` 둘 · 「또는」 안의 기간 조건 → 요청에 0 + `PERIOD` + 전량 로드, 상한 초과 → 행 0 + 거절. `oneOf` 값 수가 `oneOfLimit` 을 넘으면 요청에 0.
  - 원복 RED 대상: `treeFilter` 없이 조건이 실림 · 검색을 받음 · 총계 요청에 범위 없음 · 묶음 단계 요청에 범위 없음 (묶음 합 200) · 행 수에 범위가 실림 (개수 대조 어긋남) · 일부 조회에 기준 시각 없음 · 다른 기간의 `validAt` 이 인자에 실림 · 불러온 행으로 합계를 냄 · 동반 집계가 `unitStates` 없이 실림 (또는 `extendedAggregates` 만으로 실림) · `unitStates` 가 있는데 동반 집계가 `AGGREGATE` 로 묶음 전체를 로컬로 보냄 · 행 수 대신 `uniqueCount` 1 만으로 `single` · `totalsPath` 단위가 있는데 전량 로드로 바뀜 · `periodTimeZone` 없이 기간 항목이 실림.
  - live: Phase 3 의 서버에 조건 · 검색 · 합계 행.

### Phase 5 — Tree · 여러 계층 (G5 일부)

- 목표: 본문 Decision 8 · 9.
- 바뀌는 파일:
  - `catalog/resolution/resolver.ts` `nestTreeRows` (`:1263`) · `catalog/runtime/delegatedDom.runtime.ts` (`:1210`) — Tree 의 서버 자식 (`hasChildItems` = 자식 유무 역할, 펼치면 자식 조회).
  - `catalog/runtime/catalogPreviewSession.ts` — Tree 바인딩의 자식 조회 (Phase 3 의 기구에 목록 노드만 다르다).
  - `catalog/bindings/Table.binding.ts` · `d2Provenance.ts` — `treeFields`. `catalog/runtime/tableState.ts` · `catalogTableController.ts` — `treeBy` 조각 (데이터 조각 — 바뀌면 행을 다시 읽는다) 과 계층별 펼침.
  - `interactions/` — `treeBy` 를 쓰는 Do 는 표 상태 Do 의 기존 유도 (ADR-294 · 287) 를 따른다. 새 어휘를 손으로 더하지 않는다.
  - 패널: Table 의 Collection 구획 「계층 후보」 · 계산 필드로 부모 key 를 만드는 안내 (본문 Decision 8).
  - `ancestorKeys` 역할: 시작 선택 · 시작 펼침의 깊은 key 까지 조상을 차례로 연다 (없으면 불러온 가지 안의 펼침만 — key 는 상태에 남는다).
- 검증: Tree 의 펼침 → 자식 조회 요청 글자 · 바인딩 보기의 조건과 §4.4 판정 · `treeBy` 를 바꾸면 요청이 그 계층의 것으로 바뀌고 (`body` 의 `field` · `suffix` 의 `childParentParams` 항목 · 템플릿은 `childTemplateField` 가 그 계층인 endpoint — 없으면 `treeHierarchyUnmapped` 로 전량 로드) 펼침이 계층마다 따로 · 계산 필드 부모 (U2) 의 로컬 계층 · 원복 RED (Tree 가 판정을 지나지 않음 · `treeBy` 가 열 조각으로 다뤄져 행을 다시 읽지 않음) · live 1 회 (Tree · 계층 바꿔 보기).

### Phase 6 — live · 종결 (G5)

- live 하니스 (`apps/builder/scripts/adr342-live.mjs` — 가짜 Spring 서버 포함): 본문 G5 의 시나리오. Cascader 회귀는 `adr322-g6-live.mjs`.
- `/cross-check`: 합계 행 · 「참고」 표식 (Canvas ↔ Publish).
- HC8 의 교대 측정 (Phase 0 기준선 빌드 대 최종 빌드).
- `pnpm codex:preflight` · `pnpm docs:stale-symbols`.
- 문서: 본문 Status · `docs/adr/README.md` · `docs/CHANGELOG.md` · [table-data-grid.md](../../../.claude/skills/composition-patterns/reference/table-data-grid.md) (계층 · 서버 선언 조회 절) · [data-interaction.md](../../../.claude/rules/data-interaction.md) §6 (한 줄) · ADR-315 breakdown 의 변이 목록에 범위별 변이를 가리키는 한 줄.

## 9. 사용자 결정 15 건 — 묻는 시점

본문 「사용자 결정 15 건」 과 같다. 1 · 2 · 4 = Phase 1 앞, 10 · 12 = Phase 2 앞, 5 · 6 · 8 · 9 · 13 · 14 = Phase 3 앞, 3 · 11 · 15 = Phase 4 앞, 7 = Phase 5 앞. 답이 권장과 다르면 그 Phase 의 검증 표를 먼저 고친다 (예: 결정 1 이 `all` 이면 기본값 시험과 R9 가 빠진다. 결정 3 이 「자식도 남긴다」 면 §4.2 의 계약에 「조상이 맞았는지」 항목이 더해지고 합계의 대상을 다시 적는다. 결정 8 이 반대안 1 이면 §4.7 의 행 수 대조 · `treeUncounted` 가 빠지고 순환 반례가 「남는 위험」 으로 옮겨 간다, 반대안 2 면 §4.7 의 순회 대신 자식 조회 endpoint 의 로컬 판정 보기를 바로 거절한다. 결정 13 이 반대안이면 `treeTemplateUndeclared` 대신 바인딩의 부모 필드를 템플릿의 계층으로 보고 순회한다. 결정 15 가 반대안이면 동반 집계가 `extendedAggregates` 로 실리고 G3 의 빈 단위 반례가 `unknown` 이 아니게 된다. 결정 12 가 반대안이면 §5 의 `suffixes` 가 `equals` · `oneOf` 로 바뀌고 G4 의 `status=OPEN` 반례가 「서버 실행 + 가짜 서버가 조건을 적용」 으로 바뀐다).

## 10. 기록

(Phase 0 부터 여기에 적는다 — 확인한 사실 · 구현에서 정한 것 · 규모.)
