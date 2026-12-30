---
description: 데이터 (collections · 바인딩 · 행 읽기 · DataChange · 행 진입 · 보기 · 계산 필드) 계약 — 해당 runtime · 패널 파일 작업 시 적용. 상태 변수 · Interaction · Preview 세션 · 반복 표시는 data-interaction-variables · -rules · -session · -repeat.md, 문서 · 명령 · 히스토리 · 저장의 공통 규칙은 state-management.md
paths:
  - "packages/shared/src/collections/*.ts*"
  - "packages/shared/src/collections/[a-z]*/*.ts*"
  - "packages/shared/src/hooks/*.ts*"
  - "packages/shared/src/codeView/*.ts*"
  - "packages/shared/src/codeView/[a-z]*/*.ts*"
  - "packages/shared/src/catalog/resolution/*.ts*"
  - "packages/shared/src/catalog/commands/*.ts*"
  - "packages/shared/src/catalog/document/*.ts*"
  - "packages/shared/src/catalog/runtime/catalogPreview*"
  - "packages/shared/src/catalog/runtime/catalogData.ts"
  - "packages/shared/src/catalog/runtime/dataBinding.ts"
  - "packages/shared/src/catalog/runtime/groupSelection.ts"
  - "packages/shared/src/catalog/runtime/stateTemplate.ts"
  - "packages/shared/src/catalog/runtime/viewQuery.ts"
  - "packages/shared/src/schemas/dataChange.ts"
  - "apps/builder/src/builder/catalogRuntime/data*.ts"
  - "apps/builder/src/builder/catalogRuntime/catalogData*.ts"
  - "apps/builder/src/builder/catalogRuntime/row*.ts"
  - "apps/builder/src/builder/catalogRuntime/codeView*.ts"
  - "apps/builder/src/builder/catalogRuntime/viewAuthoring.ts"
  - "apps/builder/src/builder/catalogRuntime/formulaEngine.ts"
  - "apps/builder/src/builder/catalogRuntime/singleSelection.ts"
  - "apps/builder/src/builder/catalogRuntime/previewChannel.ts"
  - "apps/builder/src/preview/*.ts*"
  - "apps/builder/src/preview/catalog/*.ts*"
  - "apps/builder/src/builder/panels/datatable/**"
  - "apps/builder/src/builder/stores/data.ts"
  - "apps/builder/src/builder/stores/utils/data*"
  - "apps/builder/src/builder/stores/utils/apiSchemaResponse.ts"
---

# 데이터 · 상태 변수 · Interaction 규칙

> 공통 규칙 (문서 정본 · 편집 파이프라인 · 히스토리 · 금지 패턴) 은 [state-management.md](state-management.md) 가 정본이다 (절 번호 §4 · §5 · §6 은 그 파일에서 이어진다) — shared `interactions` · `collections` · `state` 와 `preview` 파일은 이 파일 묶음 (이 파일과 `data-interaction-*.md`) 만 로드된다. 이 파일에는 §4 만 있고 §5 · §6 은 주제별 파일로 갈랐다 (맨 아래 목록 — 각 파일은 그 주제의 코드를 읽을 때만 로드). 새 데이터 · interaction 파일이 생기면 그 주제 파일의 frontmatter 에 등재. 항목에서 뺀 사건 · 실측 기록 (Why) 은 [rule-why/data-interaction.md](../skills/composition-patterns/reference/rule-why/data-interaction.md).

## 4. 데이터 — Collections (ADR-132 · ADR-152 v2)

- **문서의 바인딩**: `NodeEntry.binding: DataBindingRef` (`catalog/document/types.ts` — `collectionId` · `fieldMap`, 선택 `key` · `view` · `viewId`). 변환 `catalogBindingRef` (`dataBinding.ts`), 편집 명령 `catalogBindingCommand` (`dataBindingCommand.ts`, Properties 의 binding 키는 `catalogPropertiesPatchCommand` 가 이쪽으로 가른다).
- **한 항목 바인딩 `binding.key` (`useListData.getItem`)**: key (리터럴 · `{{ }}`) 는 compositionRoot 의 `rows` 감싸개가 `catalogBindingKey` (`stateTemplate.ts` — 노드 페이지 · 프로젝트 변수 · `params`) 로 한 번 풀어 두 소비자에 같이 준다 — 풀리지 않으면 (Canvas) 첫 항목 표본. resolver 는 key 바인딩의 항목을 `row` 로 자손에게 (컨테이너의 `{field}`), 목록은 그 하나만 반복. key 가 읽는 이름이 바뀌면 `refreshState` 가 그 collection 의 `refreshRows`.
- **행 읽기는 한 길**: Canvas · Preview · Publish 의 바운드 행은 composition root 의 `rows` 감싸개 → resolver → record 로 온다 — 행 source 는 Canvas 가 문서 (`catalogDataRead.ts`), Preview · Publish 가 세션 (`boundRows`), 둘 다 `catalogBoundRows` (`dataBinding.ts`). resolve 는 `resolveBoundCollection` (id 우선, `name` 은 옛 값 폴백), `{field}` 는 resolver 가 푼다 (행 템플릿 편집은 `rowTemplate.ts`). `fieldMap` 값과 `{#<fieldId>}` 토큰은 `DataField.id` (key 아님). `useCollectionData` → `useResolvedCollectionItems` 는 옛 shared 컴포넌트 안쪽 경로다 — 새 소비처는 record 를 읽는다.
- **데이터 편집 = `DataChange`**: collection 생성 · 삭제 · schema · 행 · source 는 `useDataStore.applyDataChange(change)` (`stores/utils/dataChange.ts` — `reduceDataOps` 순수 적용기, all-or-nothing, inverse 동시 산출) 하나 — 결과는 sink 를 지나 문서 명령 한 step (ADR-286). `create/update/deleteCollection` 은 `collectionUpdateToOps` diff 의 얇은 wrapper. mock 행은 collection 당 1,000 행 상한 (`CATALOG_COLLECTION_ROW_LIMIT` — 검증 `COLLECTION_ROW_LIMIT`). **금지**: `set()` 으로 `collections` 직접 변경 · 히스토리 없는 데이터 편집 · `remove_field` / `remove_rows` 를 AI 에 노출 (`HUMAN_ONLY_DATA_OPS`).
- **API 서버 (ADR-356)**: 주소의 정본은 문서의 `ApiServerEntry` (`key` · `baseUrl` · `credentials`) 하나이고 endpoint 는 `serverId` + `path` 만 갖는다. store 의 `ApiEndpoint.server` 는 투영이다 (endpoint 와 함께 쓰지 않는다). 주소를 글자로 잇지 않는다 — 요청은 `joinApiAddress` (`collections/apiServerAddress.ts`), 보이는 글자는 `endpointUrl`. 새 요청 경로는 `buildEndpointRequest` + `sendEndpointRequest` 를 지난다 (범위 검사 · redirect 거절 · 쿠키). 붙여 넣은 인증 값은 `vaultCredentials` 가 비밀 값으로 옮긴다. 묶음의 `config.json` 은 `catalogRuntimeData` 의 `environment` 로만 들어온다.
- API 결과 (`runtimeData`) 는 문서 밖이다 — Builder 는 `executeApiEndpoint` 결과를 data store 에 두고 Canvas 에는 `refreshRows`, Preview 에는 `CATALOG_DATA` 로 보낸다 (Publish 는 세션이 부른다 — reference §13). useEffect + 로컬 state 로 결과를 들고 있지 않는다.
- Preview · Publish 의 데이터 정의는 `catalogRuntimeData` (`runtime/catalogData.ts`) 가 문서 entry 에서 투영한다 (schema 필드 `id` · `keyField` 포함).
- 이름: 저장 · 내부 타입은 `collections` (`CollectionState` · `targetCollection`), 사용자에게 보이는 UI 심볼 `DataTable*` (`panels/datatable/`) 은 유지.

- **행 진입 · 값 표현 · key 필드 (ADR-313)**: 행이 들어오는 모든 길 (생성 붙여넣기 · 파일 · 기존 표로 가져오기 · Builder API 실행 · Preview/Publish 조회 · 격자 입력 · 행 양식 · Form 값 · AI 붙여넣기) 은 shared `collections/intake` 의 변환기 하나 (`normalizeRows` — Builder 는 `utils/intakeRows.ts`, 조회는 `intake/queryItems.ts` `intakeQueryItems`) 를 지나고, 진입이 원본 종류 (`json` · `text`) 를 알려 준다 — 값을 보고 추측하지 않는다. JSON 원본은 필드의 값 표현 (`CatalogDataField.encoding` — `flag` · `numberText` · `epochMs` · `epochSec` · `compactDate` · `compactDateTime` · `dateParts` · `bigInt`) 을 선언한 필드만 읽고, 선언 없는 값은 바꾸지 않는다 (타입과 다르면 「타입과 다른 셀」 로 셀 뿐). 글자 원본 (CSV · 탭 · 격자 · Form) 은 선언의 표기 → 열 타입의 글자 읽기 (`readTextCell`) 이고, 표 · CSV 셀은 파서가 타입을 정하지 않는다 (열 감지 `detectColumns(rows, source)`). 수로 정확히 옮겨지지 않는 숫자 글자는 읽기 실패 (근삿값 금지). JSON 원문은 `parseJsonLossless` (2^53 을 넘는 정수 literal = 글자) — 진입 경로에서 `JSON.parse` · `response.json()` 을 직접 부르지 않는다. 나가는 값 (보기 조건 쿼리 · body · `targetCollectionId` 가 있는 Form 제출) 은 같은 선언으로 되돌리고 (`outgoingFieldValue` · `outgoingRecord`) body 는 `stringifyJsonLossless` (큰 정수 = 따옴표 없는 literal). 항목 key = 바인딩 `fieldMap.value` → collection `keyField` (필드 id) → `id` · `key` · `value` → `row-N` (`resolveFieldRoles(dataBinding, schema, keyField)` · 세션 `treeFieldKeyOf`). 정적 게이트 `intake/__tests__/adr313Wiring.static.test.ts` — 새 진입 · 출구를 만들면 그 목록에 넣는다. 변환기는 Builder 첫 화면에 싣지 않는다 (실행기 · API 실행이 실행할 때 lazy import, 문서 검증은 `encodingKinds.ts` 만).
- **비활성 항목 `disabledKeys` (S2 체크리스트 부록 D.3 2단계, 2026-11-23)**: 그룹이 항목 key 를 저장하고 (ADR-308 모양 — Design 패널은 항목 체크 목록, `catalogGroupKeysFields`), 연결된 목록은 바인딩 `fieldMap.disabled` (boolean 필드) 가 `true` 인 행의 key 를 `catalogBoundRows` 가 모든 행에서 세어 (`CatalogBoundRows.disabledKeys`) resolver 가 그룹 record 의 `disabledKeys` 에 합친다 — 문서에는 작성 key 만. Canvas (`catalogItemKeyDisabled` — 항목의 `catalogSelectionGroupOf`) · DOM (RAC 그룹 prop) · dispatcher guard 가 그 record 하나를 읽는다. 대상 목록 = `CATALOG_DATA_DISABLED_TYPES`.
- **데이터 보기 (ADR-284)**: 바인딩은 내장 보기 (`binding.view` — 조건 트리 · 정렬) 또는 공유 보기 (`binding.viewId` → `ViewEntry`, 원본 사슬의 collection = 바인딩의 `collectionId`) 를 읽는다. compositionRoot 의 행 감싸개가 보기 사슬과 `!var` 값을 한 번 풀어 (`catalogBindingQuery`) 행 소스에 넘기고, `catalogBoundRows` 가 **표시 투영 전** 원본 전체에 `runViewQueries` (`collections/view/evaluate.ts`) 를 실행한다 — Canvas · Preview · Publish 가 같은 모듈 (`oneEvaluator.static.test.ts`). 변수 쓰기 → `refreshState(names)` 가 그 변수를 읽는 보기의 collection 을 다시 읽는다. 필드 · 참조가 없는 조건은 건너뛰고 `rows.view.broken` 으로 낸다 (조용한 통과 금지 — 패널이 표시). 공유 보기 삭제는 읽는 곳이 있으면 `VIEW_IN_USE`, 파생 보기는 목록의 내장 보기를 `promoteBindingView` 로 승격한 뒤 가리킨다 (조건 사본 금지). 파생 보기 (`source.viewId` — 결과 수 · 묶기 · kanban 열) 는 마지막으로 읽던 노드와 함께 지워진다 (`removeWithReferrers` → `removeUnreadDerivedViews`) — collection 위의 보기 (이름 붙인 · 승격한) 는 남는다. 「적용 조건 수」 (결정 3) 는 집계 `applied` — 원본 보기 사슬에서 적용된 최상위 조건 수 (「또는」 묶음 = 하나), 서버가 답한 보기는 그 보기 조건에서 읽는다 (행 수와 무관).
- **Pages 시스템 collection (ADR-337)**: 페이지 목록은 저장하지 않는 행이다 — 문서에는 표식 entry 하나 (`system: "pages"` · 고정 열 `f-pages-*` · 사용자 열 값만), 행은 세 읽기 (Canvas · 세션 · Code 보기) 가 `pagesSystemRows` 하나로 만든다. 다섯 규칙 · 「Page」 필드 · 게이트: [collection-store.md](../skills/composition-patterns/reference/collection-store.md) 「Pages 시스템 collection」.
- **참조를 따라 읽기 (ADR-338)**: 대상은 `fieldReferenceOf` 로만 읽는다. 행 사본에 셀을 쓴다. 상세: [collection-store.md](../skills/composition-patterns/reference/collection-store.md) §참조 셀.
- **필드 의미 정의 (ADR-341)**: 선택지 · 형식 · 단위 · 집계 · 역할 · 표시 범위는 `collections/fieldMeaning.ts` 한 곳이 읽는다. 상세: [collection-store.md](../skills/composition-patterns/reference/collection-store.md) 「필드 의미 정의」.
- **계산 필드 (ADR-291)**: schema 필드의 `formula` (json-formula 식 — 필드 **id** 로 저장 `'f-price' * 'f-qty'`, 패널 · 코드 보기는 key 로 표시 `names.ts`) 와 결과 `type`. 셀은 행을 읽는 단계에서 원본 행의 사본에 쓰인다 (`withComputedCells` — 보기의 조건 · 묶기 · 정렬 · 템플릿 · 보기 없는 바인딩 · 서버가 답한 행 · 필터 패널 판정 `explainViewRow` 모두 같은 셀). 정의 오류는 쓰기 거절, 행 오류는 그 셀만 `null` + `formulaCellErrors`. 엔진 · 실행 모듈은 식이 있는 문서를 처음 읽을 때 함께 lazy 로드 (`engine.ts` 로더 → `instance` · `computeCells` · `validate`; 첫 화면 모듈은 값 import 금지 — `lazyBoundary.static.test.ts`), 로드 전 읽기는 `FORMULA_ENGINE_NOT_READY` 대체 → `onFormulaEngineLoaded` 가 다시 읽는다 (Builder 는 표 목록을 **문서**에서 — store 투영은 첫 화면 뒤). 셀은 원본 행 배열 × 실행 키 (schema · 식이 읽는 `$var` · today · 언어) 와 원본 행마다 캐시 (`now()` 제외). **계산 셀을 읽어 결과를 memo · 렌더하는 새 소비처는 엔진 로드를 구독한다** — 패널은 `useFormulaEngine(schemaHasFormula(schema))` (DataGrid · 필터 패널 `ConnectionRun`), 실행 memo 는 키에 로드 여부 (`dataBinding.ts` `pending`); 구독이 없으면 로드 전 `null` 셀 판정이 남는다. 표시용 (보기 · 템플릿) 과 조회용 (서버 전송) 의 구분: 계산 필드를 조건 · 정렬 · 묶기 · 집계에 쓰는 보기는 서버로 보내지 않고 (`COMPUTED`) 1만 행까지 불러와 여기서 돈다 (`VIEW_LOCAL_LOAD_CAP`).

## 5. 상태 변수 · 6. Interaction → 주제별 파일

§5 · §6 은 아래 파일에 있다 (절 번호 유지). 각 파일은 그 주제의 코드를 읽을 때만 로드되므로, `paths` 에 걸리지 않는 파일에서 그 주제를 건드릴 때는 먼저 읽는다.

- **§5 상태 변수** (날짜 · 시각 값 읽기 · 변수 모델 · 이름 변경 · `{{ }}` · 경로 param · 런타임 값 · 컴포넌트 입력 변수) — [data-interaction-variables.md](data-interaction-variables.md)
- **§6 Interaction 규칙 · 실행** (문서 정본 · Do 목록 · 컬렉션 drag & drop · 등록표 · controlled 상태 · ComboBox · open 소유 · capability 쓰기 순서 · Form submit · 패널 노출 · 조상 상속 · instance 상속 · capability 대상 · 규칙 값 · 컴포넌트 event · `callEndpoint` · 필드 검증 `validate`) — [data-interaction-rules.md](data-interaction-rules.md)
- **§6 Preview 세션의 collection 실행** (실행 저장소 세 층 · `useListData` 위치 편집 · `reload` · 조회 endpoint 의 `{{ }}` · 읽는 중 상태 · load 인자 · 「더 보기」 표시 창 · 표시 방식 「페이지」 · Table 실행 · 목록 끝 · 입력 검색 · 트리 데이터 · 보기를 요청에 싣기 · load 반환 선택 · 입력 변수의 occurrence 값) — [data-interaction-session.md](data-interaction-session.md)
- **§6 반복 표시 · 항목 노드 · 값 모양** (반복 표시 `repeat` · Tabs 항목 = 노드 · Tree 선택 스타일 · Select 값 모양 · 고를 수 없는 날짜 `isDateUnavailable`) — [data-interaction-repeat.md](data-interaction-repeat.md)
