# ADR-338 design breakdown — 참조 열을 따라 읽기

> 본문: [ADR-338](../completed/338-reference-field-path-read.md). 이 문서는 구현 단위 · 파일 · 목록을 든다. 결정은 본문에 있다.
> 조사 기준: 2026-12-10, HEAD `b943b8ec8`. 경로는 `packages/shared/src/` 기준 (다른 패키지는 전체 경로). 줄 번호는 Phase 0 에서 다시 맞춘다.

## 1. 범위와 fork 점검

- fork 4 질문의 답은 본문 Status 절에 있다 (사용자가 이번 요청으로 직접 지시한 분리).
- 넣는 것: 열의 참조 대상을 읽는 함수 하나 · 대상 행 찾는 규칙 하나 · 참조 셀 · 평면 key 를 읽지 않는 두 자리 · 우회하는 행 원본 · 저장형 토큰 · 피커 · 「참조 값 표시」 · 「대상 없음」 안내.
- 넣지 않는 것: 다중 참조 · API 요청에 경로 싣기 · 계산 식에서 참조 읽기 · 내비 prop 표 · 「Page」 저장 형태 · data store selector.

## 2. 읽는 자리 목록 (Phase 0 에서 freeze)

행에서 값을 읽는 production 자리 26 묶음. 「평면」 = 행에 `teamId.name` key 가 있으면 읽는다. 「중첩」 = `row.teamId` 가 객체여야 읽는다.

| #   | 자리                                                                                                                                      | 용도                                        | 읽는 방식                                 | 스키마 · 다른 collection | 평면 / 중첩     | 대안 D 에서                                                   |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ----------------------------------------- | ------------------------ | --------------- | ------------------------------------------------------------- |
| 1   | `collections/fieldTemplate.ts:298-338` `resolveFieldPathValue`                                                                            | `{field}` 템플릿 (`{#id}` 포함)             | 평면 먼저, 없으면 점 경로                 | 행만                     | 평면 ○ · 중첩 ○ | 그대로 (id 사슬 문법만 §6)                                    |
| 2   | `catalog/resolution/resolver.ts:1203-1222` `bindRowValue`                                                                                 | 항목 prop (Canvas · DOM 공통)               | 1 과 같음                                 | 행만                     | ○ · ○           | 그대로                                                        |
| 3   | `resolver.ts:3722 · 5077` (`rowLabelField` `:1075`)                                                                                       | 글자 자식의 label · content                 | 평면                                      | 행만                     | ○ · ✕           | 그대로                                                        |
| 4   | `resolver.ts:3725-3735`                                                                                                                   | Table 칸 `{field}` 판정 · 묶음 수           | `{x}` + `in` (평면)                       | 행만                     | ○ · 글자만      | 그대로 (열의 필터 · 묶기 · 정렬은 #8 · #10 · #11 · #15)       |
| 5   | `resolver.ts:1146-1192` `keyRowItem` · `applyCalendarRow`                                                                                 | FilterChip · Timeline · 묶음 항목 · 일정    | 평면 역할 값                              | 행만                     | 해당 없음       | 그대로                                                        |
| 6   | `resolver.ts:4538`                                                                                                                        | 받은 행의 열 key 정렬                       | 평면                                      | 없음                     | ○ · ✕           | 그대로                                                        |
| 7   | `resolver.ts:1934 · 1989`                                                                                                                 | Cascader 단계 (부모 필드)                   | 평면                                      | 없음                     | ○ · ✕           | 그대로                                                        |
| 8   | `catalog/runtime/dataBinding.ts:829-876` `sortedRowOrder`                                                                                 | Table 상태 정렬                             | 평면 (원본 행)                            | 있음                     | ○ · ✕           | 값은 그대로 · 타입은 읽는 표의 파생 schema 필드에서 (Phase 2) |
| 9   | `dataBinding.ts:884-900` `rowValueOf`                                                                                                     | Table 검색 · 합계                           | 평면                                      | 있음                     | ○ · ✕           | 그대로 (§5 로 가면 `read`)                                    |
| 10  | `dataBinding.ts:980-993` `keptRowOrder`                                                                                                   | 열 필터 · 필터 바 범위                      | `ViewRunField.read` (참조를 따라감)       | 있음                     | 스스로 따라감   | 열 key → 필드를 파생 schema 필드에서 찾게 (Phase 2)           |
| 11  | `catalog/runtime/tableGroupRows.ts:49 · 115`                                                                                              | Table 묶음 행 · 묶음 집계                   | 평면                                      | 없음                     | ○ · ✕           | 값은 그대로 · 묶기 메뉴는 파생 schema 필드 (Phase 2)          |
| 12  | `dataBinding.ts:543-636 · 1110 · 1426` · `catalog/document/unavailableDates.ts:116`                                                       | 비활성 · 날짜 축 · 하위 행 · 부모 역할      | 필드 id → key (`resolveField`) 뒤 평면    | 있음                     | ○ · ✕           | 그대로 (역할은 자기 필드만)                                   |
| 13  | `collections/resolveCollectionItems.ts:291-433`                                                                                           | 항목 key · 값 · 이름 · 역할                 | 역할 id → key 뒤 평면                     | 역할 해석 때만           | ○ · ✕           | 그대로                                                        |
| 14  | `collections/view/evaluate.ts:196-244` `viewFieldOf` · `cellOf`                                                                           | 보기의 조건 · 정렬 · 묶기 · 집계            | `read` 가 참조를 따라감                   | 있음                     | ○ · ○           | 대상 행 찾기의 정본 (Phase 1)                                 |
| 15  | `catalog/runtime/catalogTableController.ts:2290-2348` `recordFacet`                                                                       | 열 대화상자 · 필터 바의 후보 값             | 묶은 보기 뒤 평면. **경로 길이 ≠ 1 거절** | 있음                     | 경로 ✕          | 손댐 (Phase 2)                                                |
| 16  | `packages/rendering/src/chart/series.ts:103-110` · `chart/fieldRef.ts:17` · `families/fields.ts:23` · `selection.ts:166` · `roles.ts:668` | Chart 차원 · 값 · 색 · 크기 · 이름 · 선택   | `resolveFieldRef` (`#id` → key) 뒤 평면   | 행만 (rendering)         | ○ · ✕           | 그대로 (경로 참조 문법만 §6)                                  |
| 17  | `collections/formula/computeCells.ts:139`                                                                                                 | 계산 식의 입력                              | 자기 schema 의 평면                       | 자기 schema              | 경로 문법 없음  | 범위 밖                                                       |
| 18  | `interactions/valueRef.ts:71-115` `readPath`                                                                                              | 규칙 값 `!item.<k>.a.b` · `!event` · `!var` | **중첩만**                                | 항목만                   | ✕ · ○           | 손댐 (Phase 3) — 셀 없이 그 자리에서 대상 행을 찾는다         |
| 19  | `catalog/runtime/catalogPreviewSession.ts:1228-1306` `shownRows` → `itemsByKeys`                                                          | 18 에 주는 항목                             | 저장소의 원본 행                          | 세션                     | 우회            | 그대로 (원본 행 — 항목 전체가 요청 · append 로 나간다)        |
| 20  | `catalog/runtime/collectionStore.ts` · `collectionSave.ts:314-888` · `scheduleEditing.ts:239-278`                                         | 편집 · 저장 · 충돌 · 일정 편집              | 자기 필드 key 의 평면 (쓰기 · 비교)       | 자기 schema              | 파생 key 금지   | 게이트 (Phase 3)                                              |
| 21  | `codeView/generate.ts:4408-4427` `textCode`                                                                                               | Code 보기의 템플릿 내보내기                 | `item?.<경로>` — 중첩 JS 멤버             | 문서                     | ✕ · ○           | 손댐 (Phase 3)                                                |
| 22  | `codeView/generate.ts:2087-2136` `pathKey` · `fieldRead`                                                                                  | Code 보기의 보기 조건                       | schema 를 걸어 `rows.find(…)`             | 있음                     | 스스로 따라감   | key 규칙만 (Phase 1)                                          |
| 23  | `apps/builder/src/builder/panels/datatable/grid/DataGrid.components.tsx:203-214 · 1090` · `gridSort.ts:46`                                | Data 패널 격자                              | `mockData` + 계산 셀, 평면                | store                    | 우회            | 셀 없음 (표시는 사용자 결정 4)                                |
| 24  | `apps/builder/src/builder/catalogRuntime/viewAuthoring.ts:456` `catalogFieldValues`                                                       | 필터 컨트롤의 선택지                        | `field.read`, 없으면 평면                 | 패널 표                  | 일부            | 그대로                                                        |
| 25  | `catalog/runtime/eventCalendarLocal.ts:242-268`                                                                                           | EventCalendar                               | 날짜 축 · 원본 항목의 평면                | —                        | ○ · ✕           | 그대로                                                        |
| 26  | `catalog/runtime/tableCellMerge.ts:123` · `catalog/resolution/tableTimelineSource.ts:223` · `dialogSample.ts:247`                         | 칸 병합 · Gantt 열 · 표본                   | 평면 또는 순번                            | 없음                     | ○ · ✕           | 그대로                                                        |

요약 (값 읽기 기준): 손대지 않고 되는 자리 14 묶음 (평면 key 를 읽는 12 = 3 · 4 · 6 · 7 · 8 · 9 · 11 · 12 · 13 · 16 · 25 · 26, 템플릿 2 = 1 · 2). 스스로 따라가는 자리 3 (10 · 14 · 22). 손댈 자리 ≈ 10 (15 · 18 · 21, Table 의 열 필드 읽기 `catalogTableController.ts:2003-2042`, 템플릿 문법, §2a 의 Chart 속성 패널 · 피커, §2a 의 따로 들어오는 행 셋) 과 쓰기 게이트 20. 열의 필터 · 묶기 · 타입별 정렬 (8 · 10 · 11) 은 평면 셀만으로 되지 않고 읽는 표의 schema 에 셀의 필드가 있어야 한다 (리뷰 Round 1).

### 2a. `catalogBoundRows` 를 지나지 않는 행

| 자리                                                                                         | 무엇                                                                    | 대안 D 에서                                                                    |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `catalog/runtime/dataBinding.ts:1295-1297 · 1648-1650`                                       | 서버가 준 고정 행 (`pins.rows` — 계산 셀만 따로 지난다)                 | 셀 함수를 지난다 (Phase 2)                                                     |
| `catalog/runtime/tableGroupRows.ts:64-75`                                                    | 서버 묶음을 펼친 하위 행 (`children.rows`)                              | leaf 행이 셀 함수를 지난다. 집계한 묶음 행은 아니다 (Phase 2)                  |
| `catalog/runtime/dataBinding.ts:1433-1447` `childRows`                                       | 중첩 자식 행 (`fieldMap.children`)                                      | 셀 함수가 자식 행도 돈다 (Phase 2)                                             |
| `apps/builder/src/builder/panels/properties/useChartPropertyExtras.tsx:234`                  | Chart 속성 패널이 `readDataBindingRows` 를 직접 부른다 (셀 · 보기 없음) | 같은 행을 읽게 한다 (Phase 2)                                                  |
| `catalog/runtime/catalogPreviewSession.ts:1306` `itemsByKeys`                                | 규칙 값의 항목 (#19)                                                    | 바꾸지 않는다 — 규칙 값은 원본을 걷고 참조 경로만 대상 행에서 읽는다 (Phase 3) |
| `codeView/files/definitions.ts:166`                                                          | Code 보기의 데이터 파일 (`mockData` · `pagesSystemRows`)                | 데이터는 원본 그대로, 읽기를 `find` 로 (Phase 3)                               |
| `collections/view/evaluate.ts:150` `viewRunReferences`                                       | 참조 대상 행 (대상 자신의 계산 셀 · 참조 셀 없음)                       | 한 단계라 그대로 (대상의 계산 셀은 Phase 0 확인)                               |
| `hooks/useCollectionData.tsx:294`                                                            | 옛 hook (catalog DOM 은 `dataBinding` 을 넘기지 않는다)                 | 대상 아님                                                                      |
| 세션 Cascader 가지 key (`catalogPreviewSession.ts:3651`) · Canvas (`catalogDataRead.ts:267`) | 표시 필드의 평면 읽기 — 목록 · 템플릿을 그리지 않는다                   | 대상 아님                                                                      |
| `panels/properties/hooks/useOwnerCollectionColumns.ts:56` · `chartPresentationPatch.ts:60`   | 피커가 `mockData[0]` 에서 열 이름을 읽는다                              | 피커 함수 하나로 (Phase 4)                                                     |

### 2b. 지금 있는 정적 게이트

행의 출처만 본다. 칸을 읽는 방식은 어느 것도 보지 않는다.

- `catalog/runtime/__tests__/adr325OneRead.static.test.ts` — 보이는 행은 `shownRows` 한 곳.
- `apps/builder/src/builder/stores/utils/__tests__/collectionResolve.static.test.ts` — 이름으로 collection 을 찾지 않는다 · schema 를 key 로 직접 찾지 않는다.
- `collections/view/__tests__/oneEvaluator.static.test.ts` — 보기 계산기 하나, 호출자는 `dataBinding.ts`.
- `apps/builder/src/builder/catalogRuntime/__tests__/adr337PagesProjection.static.test.ts` — collection 행을 읽는 8 파일 · 세 행 원본이 `pagesSystemRows` 를 부른다.

## 3. 참조 열과 「Page」 열의 지금 차이 (맞출 것)

| #   | 항목                | 참조 열                                                                                               | 「Page」 열                                              | 이 ADR 뒤                                                                              |
| --- | ------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 1   | 대상                | 저장된 `reference` (id 접두 형태는 Phase 0 확인)                                                      | `PAGE_FIELD_REFERENCE` (접두 있는 id), 저장 안 함        | 함수 하나가 답한다 (Decision 1)                                                        |
| 2   | 대상을 읽는 자리    | 직접 읽는 8 곳은 page 를 모른다                                                                       | `viewRunSchema` 를 지나는 4 곳만 안다                    | 12 곳이 같은 함수                                                                      |
| 3   | 템플릿에서 읽기     | 못 읽는다 (key 연결 노드만)                                                                           | 평면 셀 `<열>.name` · `<열>.route`                       | 둘 다 평면 셀                                                                          |
| 4   | 대상 행 찾기        | 보기 · Code 보기의 보기 조건 = `reference.keyField` · key 연결 = 실행 중 항목 key, Code 보기 `row.id` | 페이지 id                                                | 보기 · 셀 · Code 보기의 경로 읽기는 `reference.keyField` (key 연결은 그대로 — 범위 밖) |
| 5   | 대상 행 없음        | 행 유지 · 빈 값                                                                                       | 행 빼고 셈                                               | 타입별 유지 (사용자 결정 1) · 수는 둘 다                                               |
| 6   | 붙는 값             | 없음                                                                                                  | `name` · `route`                                         | 참조 = 대상의 값 필드 · Page = 그대로                                                  |
| 7   | 다시 읽기           | 참조하는 collection 의 연결 노드                                                                      | 페이지 변경 = root 전체                                  | 함수 하나로 의존을 읽는다                                                              |
| 8   | 서버                | 경로 조건은 안 실림 · 정렬 · 묶기는 말없이 빠짐                                                       | 서버 schema 에 없음                                      | 그대로 (범위 밖)                                                                       |
| 9   | Data 패널           | key 값 ComboBox (`mockData` 만)                                                                       | 이름 표시 · 페이지 고르기                                | 사용자 결정 4                                                                          |
| 10  | 빠른 동작           | key 연결 Text 를 넣는다                                                                               | 선택지에는 나오나 고르면 아무 일도 없다 (F10)            | 경로 토큰 Text (둘 다)                                                                 |
| 11  | Code 보기 타입      | `unknown`                                                                                             | `string`                                                 | 참조도 대상 key 필드의 타입                                                            |
| 12  | 대상 존재 검증      | 없음                                                                                                  | 저장된 `reference` 는 거절                               | 그대로 — 「끊김」 은 읽을 때 표시                                                      |
| 13  | 같은 이름의 자기 값 | (셀 없음) 자기 값을 읽는다                                                                            | 셀이 덮는다                                              | 타입별 그대로 (HC1)                                                                    |
| 14  | 셀이 붙는 행        | —                                                                                                     | 최상위 행만 (고정 행 · 서버 묶음 하위 행 · 자식 행 빠짐) | 행 원본 넷 모두                                                                        |

## 4. Phase

### Phase 0 — 목록 확정 · 기준선 (G0)

- §2 · §2a 표를 현재 줄 번호로 다시 맞춘다. 빠진 읽는 자리를 `rg "\.values\[|record\[|row\[" ` 류로 찾아 더한다.
- 본문 Context 의 「확정」 다섯 (리뷰 Round 1) 은 시험으로 고정하고, 남은 미확인 2 건을 확정한다.
  - 필터 바의 참조 하위 필드: `catalogTableController.ts:2207` 의 `read` 가 `graph.getEntry(<저장된 collectionId>)` 로 문서를 찾는다 — 저장된 id 에 접두가 없으면 빗나간다.
  - key 연결 노드의 대상 collection 을 못 찾을 때 `resolver.ts:3565` 가 바깥 행으로 물러나는지.
  - 문서 entry 의 `reference.collectionId` 형태 (`catalogDataStore.ts` 의 변환).
  - F11: 저장형 토큰 `{#<id>.route}` · `{#<id>}` 를 가진 문서의 Code 보기를 한 번 만들어 출력을 본다 (`codeView/generate.ts:4409-4424`).
  - 필드 id 의 전역 유일: collection 복제 · 프리셋 · CSV · 스키마 가져오기 · AI 표 생성이 새 id 를 내는지 (`newFieldId`). 결과는 §8 에 적는다 — 겹치는 id 의 기존 약점은 본문 「범위 밖」 이라 여기서 고치지 않는다.
- Table 열의 key 와 Chart 참조가 자기 필드의 이름 변경을 지금 어떻게 따라가는지 확인한다 (§6 의 두 행을 그 결과로 확정).
- F10 · F11 · F19 를 실패하는 시험으로 고정한다 (`it.fails`).
- 기준선: ADR-284 G4 와 같은 조건의 합성 데이터 (seed 고정 — 그때 쓴 fixture 의 위치는 Phase 0 에서 확인하고, 없으면 `collections/view/__tests__/datagridRowModel.bench.test.ts` 모양으로 새로 둔다) 에 참조 열 0 · 2 인 표를 더해 `catalogBoundRows` p95 를 잰다 (100 · 1,000 · 10,000 행, memo miss · hit).
- 대상의 계산 셀: 참조 대상 행에 그 collection 의 계산 열 값이 실리는지 확인한다 (`viewRunReferences` 는 snapshot 을 직접 읽는다). 안 실리면 셀로 붙일 값에서 계산 열을 빼거나, 대상 행을 계산 셀을 지나 읽는다 — 결과를 §8 에 적는다.
- contract: 템플릿 토큰 · Chart 참조는 글자라 스키마가 바뀌지 않는다. 검증기가 `{#a.#b}` 를 거절하지 않는지 확인한다.

### Phase 1 — 대상을 읽는 함수 하나 · 찾는 규칙 하나 (G1)

- `collections/pageField.ts` 옆 (또는 `collections/fieldReference.ts`) 에 `fieldReferenceOf(field)` 를 둔다. 돌려주는 collection id 는 한 형태 (data id).
- 바꾸는 곳: `collections/view/evaluate.ts:118-123` (page 분기를 함수로) · `catalog/runtime/compositionRoot.ts:2940` · `apps/builder/src/builder/catalogRuntime/rowsRefresh.ts:33,64` · `catalog/runtime/filterBar.ts:72,95` · `filterBarFields.ts:53` · `catalogTableController.ts:2236` · `codeView/generate.ts:2094,2112` · `apps/builder/src/builder/panels/properties/catalog/CatalogFilterSection.tsx:1123,1154`.
- 대상 행 찾기: `view/evaluate.ts` 의 key 색인 (`keyIndex`) 을 export 해 셀 함수가 같이 쓴다. `codeView/generate.ts:4363-4379` 의 `row.id` 고정은 그대로 둔다 (key 연결 노드의 것 — HC1). `:2131` 은 이미 `reference.keyField` 다.
- 정적 게이트 (새 파일 `adr338OneReference.static.test.ts`): `\.reference\b` 를 읽는 production 파일이 허용 목록 (함수 자신 · 스키마 타입 · 검증 · Data 패널 편집기) 뿐.
- 시험: 대상 행 이름 변경 → 참조하는 목록이 같은 step 에서 다시 읽힌다 (참조 · Page 둘 다) · key 중복 · 빈 key.

### Phase 2 — 참조 셀 (G2)

- `collections/pageField.ts` `withPageCells` 를 일반 함수로 넓힌다 (가칭 `withReferenceCells(rows, schema, targetOf)`): 참조 열마다 대상 행을 찾고 사본에 `<열 key>.<대상 key>` 를 쓴다. 타입별 정책 (빼기 · 두기) 과 수를 돌려준다.
- `catalog/runtime/dataBinding.ts` `pageCellsTable` → 참조 셀 표. 행을 원래 자리 (`mockData` · `runtimeData`) 에 두는 지금 처리를 유지한다.
- 행 원본 넷: snapshot 의 행 · 서버 고정 행 (`dataBinding.ts:1295-1297` 의 `computedRows` 옆) · 서버 묶음 하위 행 (`tableGroupRows.ts:64-75` 의 `leaves`) · 중첩 자식 행 (`dataBinding.ts:1433-1447`). 셀 함수가 자식 행을 재귀로 돈다. 「Page」 셀도 같이 닫힌다.
- 읽는 표의 schema: 셀마다 파생 필드 (`key` = 평면 key, `type` = 대상 필드 타입, `path` = [참조 열 id, 대상 필드 id], 파생 표시 — 자기 `id` 없음). `catalogTableController.ts:2003-2042` `tableRead` · `tableField` 가 id 없는 파생 필드도 열 key 로 찾고, 조건 · 묶기 · 후보 값은 그 `path` 를 필드 식별자 (`DataFieldPath`) 로 넘기되, 새 열 메뉴는 아래 표시 셀 읽기를 사용한다. `dataBinding.ts:837` 의 정렬 타입도 열 key 로 이 필드를 읽는다. id 가 없으므로 `registerFieldIds` (`fieldIdIndex.ts:23-30`) 와 `viewRunSchema` (`evaluate.ts:99-130` — `field.id && field.key`) 에는 단독으로 들어가지 않는다 (리뷰 Round 2 — 합성 id `a__b` 가 원본 id 와 겹치는 반례). 편집 판정 (`itemFields`) 은 세션의 원본 schema 그대로다.
- 파생 필드 전달: 원본 schema 는 `viewRunSchema` · `viewSchemaAt` 에 그대로 주고, 비집계 결과의 Table 읽기 필드 목록에만 id 없는 경로 항목을 합친다. 집계 결과에는 다시 붙이지 않는다. `catalogFieldIdOf` 단일 id 반환을 파생 필드에 사용하지 않고, 열 key → 원본 `[id]` 또는 파생 `path` 를 반환하는 공통 경로 읽기로 메뉴 · 필터 · 묶기 · 후보 값 호출자를 맞춘다. 경로의 첫 id 만으로 열 key 를 복원하지 않는다. 정렬 타입 조회는 id 없는 항목도 key 로 찾는다. 세션 편집 판정 · 역할 · 피커의 원본 schema 는 그대로 둔다.
- 충돌: 「Page」 = 셀이 덮음 (지금 `pageField.ts:92-94`) · 참조 = 자기 값 유지.
- 표시 셀 읽기 (Round 3 수리): 참조 셀 생성과 Table 열 메뉴가 같은 타입별 값 선택 함수를 사용한다. 원본 행에서 일반 참조의 정확한 평면 key 존재를 먼저 검사하고, 없을 때만 대상 행을 읽는다. truthiness 나 `??` 로 대체하지 않는다 (빈 문자열 · `null` · `undefined` 도 자기 값). 「Page」 는 대상 우선이다. 원본 schema 의 필드 존재와 행 property 존재는 별개이며, API extra property 도 보존한다. 원본 행은 수정하지 않는다.
- 소비자 연결: `dataBinding.ts` 의 열 메뉴 조건 평가 (`keptRowOrder` → `viewRowTestGroupOf` 의 값 콜백), `catalogTableController.ts` 의 `tableFacet` → `recordFacet`, Table 의 실행 중 묶기와 정렬 · 검색이 동일한 표시 셀 읽기/타입을 사용한다. 후보 값은 자신의 열 메뉴 조건만 제외하고 나머지 조건을 각자의 읽기 의미로 유지한다. 원본 schema 에 같은 평면 key 의 필드가 있으면 원본 필드를 우선하며 파생 항목으로 덮지 않는다.
- 문맥 전달: 열 메뉴 조건 생성 시 기존 `catalogColumnFilterConditionId` 및 해당 Table/열의 실행 중 출처 정보로 표시 셀 읽기 문맥을 전달한다. 경로만 비교하거나 모든 `item.read` 를 일괄 교체하지 않는다. 기존 저작 보기 · FilterBar 조건은 원래 `viewFieldOf` 읽기를 쓰며, 같은 경로에 열 메뉴 조건과 함께 있어도 분리한다. 후보 값/묶기도 호출 문맥을 전달하고, 새로운 문서 필드나 합성 id 를 저장하지 않는다. 읽기 방식 · 필드 key/type · 원본/대상 행 및 schema 변경이 memo 에 반영되도록 한다.
- 충돌 회귀: schema 에 없는 `team.name=Local`, 참조 대상 `name=Remote` 인 API 행과 충돌 없는 행을 섞는다. Local 표시 · Local 검색 · 표시값 정렬 · Local 후보/건수 · Local 열 메뉴 필터의 행 유지 · Local 묶음을 확인한다. 빈 문자열/null/undefined 는 대상 값으로 대체되지 않는다. 같은 경로의 기존 보기/FilterBar Remote 조건과 새 열 메뉴 Local 조건을 동시에 적용해 각각의 의미가 유지되는지도 확인한다. 대상 이름 변경, memo hit/miss, 서버 고정/하위 행과 중첩 자식 행에도 같은 정책을 적용한다. G2 에서 원복 RED → GREEN, G4 live 에서 Local 필터/후보/묶기와 기존 조건 병존을 확인한다.

- 상태 넷 (본문 Decision 4): 빈 칸 · 대상 행 없음 · 대상 미로드 (`status !== "success"`) · 대상 collection 없음.
- memo: 지금 키 (행 배열 · Pages 행 배열 · 열 서명) 를 「행 배열 · 대상마다의 행 배열 · 열 서명」 으로 넓힌다. `pageField.ts` 와 `dataBinding.ts` 의 두 캐시를 하나로 합친다.
- `catalogMissingPages` → 타입별 수 (`catalogMissingTargets`). Design 패널 문구 둘 (i18n: 빠졌다 / 빈 값으로 보인다).
- 세션 (사용자 결정 5): 화면의 목록이 참조하는 API collection 을 함께 불러온다 (`catalogPreviewSession.ts` 의 collection 불러오기 진입 — Phase 0 에서 자리 확정). 도착 → `refreshRows`.
- 후보 값 (#15): 경로 길이 2 를 받는다 (묶은 보기는 이미 경로를 읽는다).
- Chart 속성 패널 (§2a 첫 행): `catalogBoundRows` 의 `records` 를 읽는다.
- 시험: ADR-337 의 기존 시험이 그대로 통과 (HC1) · 상태 넷 · 자기 key 겹침 (타입별) · 행 원본 넷 · 경로 Column 의 메뉴와 날짜 정렬 (A=`2026-01-01T00:30:00+02:00` · B=`2025-12-31T23:00:00Z` 오름차순 = A, B) · 원본 `{id: a__b, key: title}` 와 참조 id `a` → 대상 id `b` 를 함께 둔 표에서 `{#a__b}` 는 title, 경로 열의 조건 · 묶기 · 후보 값은 대상 name (두 값을 다르게 둔다) · 같은 필드 id 를 가진 두 collection 에서 기존 `{#<id>}` 결과 불변 · 묶은 보기 결과에는 붙이지 않음 · API 표가 runtime 자리 유지 · Canvas 와 세션이 같은 함수 (정적).
- 성능: §5.

### Phase 3 — 평면을 읽지 않는 자리 · 쓰기 게이트 (G3)

- `interactions/valueRef.ts`: `!item` 읽기는 셀 사본을 쓰지 않는다. 환경에 「참조 열의 값 → 대상 행」 을 찾는 함수를 주입하고 (세션이 Decision 2 의 key 색인으로 답한다), `readPath` 가 원본을 걷다가 스칼라 값에서 경로가 남았고 그 자리가 참조 열이면 대상 행의 남은 경로를 읽는다. 경로를 다 쓴 자리의 객체 · 배열은 원본 그대로 돌려준다 (`valueRef.ts:71-78` — 리뷰 Round 2 의 `!item.<key>.children` 반례). 배열은 지금처럼 항목마다 읽어 순서 · 중첩 배열 모양을 보존한다. 원본에 남은 경로의 평면 key 가 있으면 먼저 읽는다. 참조 읽기는 `!item` 에만 적용하고 `!event` · `!var` 는 그대로 둔다. 참조 대상에서도 셀 함수를 부르지 않는다.
- `catalogPreviewSession.ts` `itemsByKeys` · `shownRows` 는 바꾸지 않는다 (`adr325OneRead` 게이트 유지 — 항목 전체는 `callEndpoint` body · append 로 나간다).
- `codeView/generate.ts` `textCode`: 경로 토큰을 `fieldRead` 와 같은 `rows.find(…)?.<key>` 로 낸다. 저장형 `{#id}` 는 필드 key 로 바꿔 낸다 (F11 — Phase 0 결과에 따라).
- `codeView/files/definitions.ts`: 참조 열의 타입 = 대상 key 필드의 타입.
- 쓰기 게이트: 셀이 붙은 행으로 `updateMany` · 저장 · 일정 편집 · 규칙 `callEndpoint` body `!item.<key>` 와 `!item.<key>.children` · 다중 선택 `!item.keys.children` · schema 없는 collection 에 append 를 돌려 store 행 · 요청에 새 파생 셀이 없음을 본다 (원본에 있던 점 key 는 제외). 원본 children 객체 동일성, 선택 순서 · 배열 모양, `!item.keys.team.name` 의 항목별 참조 값도 함께 확인한다. 셀 함수의 호출 자리 정적 게이트 (`catalogBoundRows` 안뿐 — 규칙 값은 셀 함수를 부르지 않는다).

### Phase 4 — 저작 (G4 일부)

- 한 단계 경로 목록: `catalogViewFields` 를 템플릿 피커 (`useOwnerCollectionColumns.ts` · `PropertyFieldTemplateInput.tsx` · `CatalogRowTemplateSections.tsx`) · Chart 필드 (`chartPresentationPatch.ts`) · 빠른 연결의 Table 열 (`catalogQuickConnectHost.ts:141`) 이 쓴다. 표시 `팀 › 이름`.
- 저장형: §6.
- 「참조 값 표시」 (`viewAuthoring.ts:2236-2267` `catalogReferenceValueCommand`): key 연결 Text 대신 경로 토큰 Text. 「Page」 경로도 된다. `CatalogFilterSection.tsx:1150-1155` 의 일찍 돌아가기를 지운다.
- 「대상 없음」 안내: `CollectionBinding.tsx` 가 타입별 수와 문구를 보인다.
- 사용자 결정 3 · 4.

### Phase 5 — live · 종결 (G4)

- live 하니스 (`apps/builder/scripts/adr338-live.mjs`): 본문 G4 의 시나리오와 Phase 2 의 Local/Remote 충돌 시나리오 (열 메뉴 필터 · 후보 · 묶기 · 기존 조건 병존). `adr337-g3-live.mjs` 33 건 회귀.
- `pnpm codex:preflight` · `pnpm docs:stale-symbols`.
- 문서: 본문 Status · README · CHANGELOG · `.claude/rules/data-interaction.md` (참조 셀 한 줄).

## 5. 성능 — G2 (b) 가 넘을 때

- 기본 자리: `catalogBoundRows` 맨 앞 (보기 앞). 비용 = 원본 행 전체 × 참조 열 × 대상 필드.
- 옮길 자리: 표시 창을 자른 뒤 (`items` 는 창 안의 행, `records` 는 전체). 이때 창 앞에서 원본 행 전체를 읽는 세 자리 (§2 #8 정렬 · #9 검색 · #11 묶음 행) 가 평면 key 를 못 읽으므로 Phase 2 의 공용 표시 셀 읽기로 바꾼다. `viewFieldOf` 를 그대로 쓰면 원본 점 key 충돌 시 대상 값으로 바뀌므로, 일반 참조의 원본 값 우선 · Page 대상 우선 정책을 유지한다. 기존 저작 보기 조건은 계속 기존 읽기를 사용한다.
- 옮기면 「손대지 않고 되는 자리」 가 11 로 줄고 손댈 자리가 10 이 된다. 이 값은 측정 뒤에만 고른다.
- 측정 5 질문: 합성 fixture 는 규모 전용 · 불리 케이스 = memo miss (대상 행 교체) · 대조군 = 참조 열 0 인 같은 표 · 조건 (기기 · node · warm-up) 은 ADR-284 G4 와 같게.

## 6. 저장형

| 자리                    | 지금                                         | 이 ADR 뒤 새로 넣는 것                  | 읽기                                                                                   |
| ----------------------- | -------------------------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------- |
| 템플릿 토큰             | `{#<id>}` · `{#<id>.route}` · `{menu.route}` | `{#<참조 열 id>.#<대상 필드 id>}`       | 색인의 경로 항목 (참조 열 id, 대상 필드 id) → 평면 key `<열 key>.<대상 key>` 를 읽는다 |
| Chart 차원 · 값         | `#<id>` 또는 key 글자                        | `#<참조 열 id>.#<대상 필드 id>`         | `packages/rendering/src/data/fieldIdIndex.ts` 가 같은 규칙으로 평면 key 를 낸다        |
| Table 열                | 칸 템플릿 `{field}` + 열 key                 | 칸 템플릿은 위 토큰, 열 key 는 평면 key | 정렬 · 검색 · 묶음이 평면 key 를 읽는다                                                |
| 역할 (`fieldMap`)       | `data:field:<id>`                            | 그대로 (자기 필드만)                    | —                                                                                      |
| 보기 조건 · 정렬 · 묶기 | `DataFieldPath` (id 배열)                    | 그대로                                  | —                                                                                      |

- 기존 토큰은 그대로 읽힌다 (HC1). 「Page」 연결이 넣는 `{#<id>.route}` · `{#<id>.name}` 은 바꾸지 않는다 — 시스템 열 이름은 예약어라 바뀌지 않는다.
- 색인 등록: 지금 색인은 collection 을 읽는 자리에서 그 collection 의 필드만 등록한다 (`resolveCollectionItems.ts:242`). 참조 셀을 붙일 때 대상 필드 · 파생 필드를 단독으로 등록하지 않는다. 파생 필드는 id 가 없으므로 읽는 표가 `readDataBindingRows` 의 schema 전체 등록을 지나도 단독 색인에 추가되지 않는다. 경로 항목은 단독 색인과 별도의 두 단계 Map 으로 등록한다 (참조 열 id → 대상 필드 id → 평면 key, 문자열 결합 금지) — (참조 열 id, 대상 필드 id) 의 경로 항목만 등록한다. 대상 schema 를 단독 등록하면 같은 id 를 가진 다른 collection 의 기존 `{#<id>}` 가 다른 key 로 풀린다 (리뷰 Round 1 — `fieldIdIndex.ts:23-30` 은 마지막 등록이 이긴다).
- 문법: `collections/fieldTemplate.ts:54-55` `TOKEN_PATTERN` 이 둘째 `#` 를 받게 넓히고, `splitFieldIdRef` 가 경로의 `#<id>` 조각을 경로 항목으로 푼다. Chart 참조 (`resolveFieldRef`) 도 같은 경로 항목을 읽는다.
- 필드 id 는 프로젝트 전역에서 유일하지 않다 (본문 F18 — 명시적 id 를 받는 데이터 변경). 그 기존 약점 (`{#<id>}` 가 마지막 등록으로 풀림) 은 이 ADR 이 넓히지 않고 고치지도 않는다. 경로 항목도 참조 열 id 가 겹치는 문서에서는 같은 약점을 갖는다.
- Table 열의 key · Chart 참조 두 행은 Phase 0 의 확인 (자기 필드의 이름 변경을 따라가는 지금 방식) 뒤 확정한다. 평면 key 글자를 저장하면 이름 변경에 약하다 — 자기 필드가 id 형태를 쓰면 경로도 id 사슬로 둔다.

## 7. 사용자 결정 5 건

본문 「사용자 결정 5 건」 과 같다. 묻는 시점: 1 · 2 · 5 = Phase 2 앞, 3 · 4 = Phase 4 앞. **확정 2026-12-10 (사용자 답)**: 5 건 모두 권고안.

## 8. 기록

### Phase 0 — 확인한 사실 (2026-12-10)

- 새 collection · API 가져오기는 새 필드 id 를 낸다 (`newFieldId`). 겹치는 id 의 기존 약점은 범위 밖 그대로다.
- 빠른 연결이 만드는 schema 에는 참조가 없어 Table 빠른 연결은 손대지 않는다. Table 열의 `key` 는 자유 글자 그대로이고, 경로는 Cell 의 필드 고르기가 낸다.
- F11 은 토큰만이 아니었다 — Code 보기가 참조 조건의 key 필드도 필드 id 로 내고 있었다.
- 세션은 Publish 에서 manual 이 아닌 API collection 을 이미 불러온다. 빠져 있던 것은 여러 쪽을 끝까지 읽는 일과, 보기로 거르지 않은 전체를 읽는 일이었다.

### Phase 1 ~ 4 — 구현에서 정한 것

- 「Page」 열의 행 빼기는 최상위 행만이 아니라 서버 고정 행 · 묶음 하위 행 · 중첩 자식 행에도 같다 (전에는 최상위만).
- 표시 셀 읽기와 대상 읽기는 실행 중 조건 id 로 가른다 (`view/cellReading.ts`). 열 메뉴 필터 · Table 검색 · 열 후보 = 보이는 값, 저작 보기 · 필터 바 = 대상 값.
- 성능 (G2 b, Apple M4 Pro · node v24.22.1 · warm-up 10 · 100 회, 참조 열 2 × 필드 10): 첫 구현은 10,000 행 증분 p95 17 ~ 64 ms 로 넘었다. 키별 쓰기를 펼침으로, 행마다의 전역 `WeakMap` 을 비공개 필드로 바꿔 증분 p95 7.2 ms (행 교체) · 9.0 ~ 9.2 ms (대상 교체) · memo hit ≈ 0.03 ms. 표시 창 뒤로 옮기는 §5 의 대안은 쓰지 않았다. 프레임 총비용 A/B 와 `gate:perf-ratchet` 는 돌리지 않았다 (LOW deferred).

### 구현 판독 뒤 수리 (2026-12-10)

- **대상 행은 별도 목록이다.** 처음에는 대상 collection 의 자기 목록을 「보기 없이 끝까지」 읽게 했다. 그러면 같은 collection 을 읽는 Table 의 서버 묶음 · 고정 행이 깨지고, 대상의 검색이 참조 값을 비웠다. 지금은 저장소의 목록 `reference` 하나를 따로 둔다 (`syncReferenceList`) — 검색어 · 정렬 · 보기 없이 모든 쪽. 쪽 · 질의 형식 · `{{ filterText }}` 가 없는 endpoint 는 자기 목록이 곧 전체라 두지 않는다. `manual` 과 단계별 조회 (`{{ parentKey }}`) 도 두지 않는다. 비용은 대상마다 요청이 그 쪽 수만큼 는다 (대상 목록이 화면에 있어도 공유하지 않는다).
- 다 오지 않은 대상 (1만 행 상한 · 실패한 쪽) 은 온 행만 쓰고, 못 찾은 key 를 「대상 없음」 으로 세지 않는다.
- **서버가 쪽을 나누는 Table 의 참조 셀 열**: 요청에는 collection 자신의 필드만 싣는다 (`catalogOwnFieldSlices`). 검색은 자신의 열만 서버에 묻는다 — 참조 셀의 글자는 찾지 않는다 (찾을 자신의 열이 하나도 없으면 전체를 불러온다). 참조 셀로 정렬 · 합계 · 묶기 집계를 하면 전체를 불러와 (상한 1만 행, 넘으면 거절) 여기서 계산한다 (`sliceReadsCells` · `catalogRowsReadCells`). `body` 형식도 전체를 읽을 때 쪽을 요청에 싣는다.

### 수리 검증 뒤 수리 (2026-12-10)

- 참조 열로 정렬하거나 참조 열만 검색해 여기서 계산하는 Table 은 묶음 · 합계도 서버에 맡기지 않는다 (`catalogRowsReadCells` — 전체를 읽을지와 요청이 같은 판정을 쓴다). 전에는 `groupRows` 를 켠 `body` 조회에서 검색을 모르는 서버의 합계와, 다시 묶여 틀린 행 수가 나왔다.
- Builder 가 대상 행을 다시 읽어 보내면 참조용 목록도 다시 조회한다. 전에는 새로 생긴 행이 계속 「대상 없음」 이었다.
- `body` 조회는 응답이 다음 쪽을 알려 줄 때만 (`cursorPath`) 쪽 크기를 싣는다. 아니면 첫 쪽에서 잘린다.
- 남은 것 (LOW, 별도 항목): 서버 고정 행을 쓰는 Table 이 전체 행을 읽어 여기서 계산하면 고정한 행이 표에서 빠진다. 참조 열 없이 합계만으로도 나는 이전부터의 문제이고, 참조 열 정렬로도 닿는다.
- 성능 재측정 (수리 뒤, 3 회): 10,000 행 증분 p95 7.2 ~ 7.5 ms (행 교체) · 9.1 ~ 9.2 ms (대상 교체) · memo hit 0.02 ~ 0.04 ms — 기준 16 ms · 0.1 ms 안. 4x throttle 로 환산하면 (단순 4 배) 약 30 · 37 ms.

### 규모

추정 (변경 ≈ 25 + 신규 ≈ 6) 보다 컸다 — 변경 ≈ 55 · 신규 12 파일. 늘어난 몫은 패널 · 시험의 새 계약 맞추기와 위 수리다. 사용자가 승인한 범위는 바뀌지 않았다.
