# ADR-351 구현 breakdown — 계층 관계 종류

> 본문: [351-hierarchy-relation-kind-declared-on-collection.md](../completed/351-hierarchy-relation-kind-declared-on-collection.md)
>
> 경로는 `packages/shared/src/` 기준이고 `B/` = `apps/builder/src/builder/` 다. 줄 번호는 2026-12-22 조사 (HEAD `2001dbc10c`, §2.4 는 리뷰 Round 1 대조 HEAD `bbd6a8f0d1`) 의 것이며 Phase 0 에서 다시 맞춘다.

## 1. Phase

| Phase | 내용                                                                                                                                                                                                                | Gate                 | 상태              |
| :---: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ----------------- |
|   0   | 인벤토리 고정 (§2) · 행 key 규칙 · Cascader 자식 유무 형 · 정상 계산 부모와 정의 순환의 현재 결과 · 자기 참조·편집·부모 열 없는 표의 반례 · 요청 기록 (글자·수·순서) · 외부 사례 (§8)                               | G0                   | 완료 (2026-12-22) |
|   1   | 선언·검증 (commit · load) · 파생 의존 그래프 (`rollup.from.field`) · 단일 읽기 (`fieldReferenceOf`) · 열 설정 · Pages 시스템 계층 · 사용자 결정 1 · 2 · 4 · 9                                                       | G3 (Phase 2 와 함께) | 완료 (2026-12-22) |
|   2   | 공통 계층 읽기와 바인딩 검증 · `treeFields` · Canvas·Preview·Gantt · 편집 덧씌움 · 참조 조회와 완전성 판정 · 계층 합계 · 새 계층과 빠른 연결 · Cascader 및 endpoint 설정 (§4) · contract +1 · 사용자 결정 6 · 7 · 8 | G2 · G3 · G7         | 완료 (2026-12-22) |
|   3   | 점검 — 공통 입력 · 판정 함수 · `cycle` · 계층 필드의 `missing` · `ambiguous` · 데이터 점검 줄 · 열 설정 진단 (전체 읽기 결과 포함) · Tree 의 순환 안내 · 사용자 결정 3                                              | G1 · G4              | 완료 (2026-12-22) |
|   4   | 수준별 전체 읽기 절차를 shared 로 옮겨 Builder 에 연결 · 완전성 판정 재사용 · G2 재검증                                                                                                                             | G5 · G2              | 완료 (2026-12-22) |
|   5   | 하위 목록 (역방향 후보) · 가져오기 제안 · 사용자 결정 5 · 닫기                                                                                                                                                      | G6                   | 완료 (2026-12-22) |

Phase 1 · 2 는 한 묶음으로 닫아야 문서가 열린다 — Phase 1 만 넣으면 선언은 있는데 화면이 그것을 읽지 않는 상태 (본문 대안 D) 가 된다. contract 는 Phase 2 를 닫을 때 한 번 올린다.

Phase 2 안의 순서: 편집 덧씌움 (§4.3) 과 참조 조회 제외 (§4.4) 를 부모 필드의 출처 이전보다 먼저 또는 같은 변경에 넣는다 — 출처만 먼저 옮기면 덧씌움의 결함이 Tree 가 없는 계층 표까지 넓어지고 (본문 F21) 자기 참조의 추가 요청이 나간다 (F16).

Phase 2 에서 덧씌움이 쓰는 순환·부모 판정과 §6 의 완전성 판정을 먼저 만든다. Phase 3 은 공통 입력과 점검 줄을 연결하고, Phase 4 는 같은 판정을 전체 읽기에 적용한다. G0 의 반례는 수리 전 기준으로 남기고, Phase 1 · 2 묶음의 G3 에서 신규 문서 검증을 시험한다.

## 2. 인벤토리 (Phase 0 에서 고정한다)

### 2.1 부모 역할을 읽는 소스 (비-시험 10 파일)

| 파일                                                   | 읽는 것                                                                                  |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `collections/resolveCollectionItems.ts`                | 역할 이름 (`:318-323`) · `resolveFieldRoles` (`:334`) · `parentRowsToTree`               |
| `catalog/runtime/dataBinding.ts`                       | 풀린 역할로 색인 (`catalogRowTreeIndex` `:1763`) · 중첩 (`:2580`)                        |
| `catalog/runtime/catalogTableController.ts`            | `tableTreeEntries` (`:492`) · `tableFieldMap` (`:522`) · `tableTreeRequest`              |
| `catalog/runtime/catalogPreviewSession.ts`             | 맨 위 요청 (`:2984`) · 자식 요청 (`:6118`) · Cascader (`:4915`) · 표 단위 추정 (`:2251`) |
| `catalog/runtime/resolver.ts`                          | `:4190`                                                                                  |
| `catalog/runtime/eventCalendarLocal.ts`                | `:202` (부모 역할 유무 확인)                                                             |
| `components/Tree.tsx`                                  | `:118 · 131`                                                                             |
| `B/components/property/CollectionBinding.tsx`          | 부모 · 자식 유무 고르기 (`:465-523 · 640 · 761-770`)                                     |
| `B/components/property/TreeFieldsChoice.tsx`           | 계층 목록 고르기 · 순환 안내 (`:50 · 72 · 104-107 · 145-151`)                            |
| `B/panels/properties/catalog/CatalogFilterSection.tsx` | `:579`                                                                                   |

- 자식 유무만 읽는 곳: `B/catalogRuntime/catalogDataRead.ts:272`.
- 쓰는 곳: `B/panels/datatable/usage/presetQuickConnectRoles.ts:31-34` (이름이 `parentId` 인 글자 · 숫자 · 참조 열) · `B/catalogRuntime/dataBindingCommand.ts:564` · `catalog/document/collectionItems.ts:283-286` (Pages 에 놓인 SideNav).
- `treeFields`: 선언 `catalog/bindings/Table.binding.ts:297-320` · `d2Provenance.ts:247`, 읽기 `catalogTableController.ts:498` · `TreeFieldsChoice.tsx:50`, 상태 대조 `tableState.ts:483-485`.
- 서버 요청: `collections/view/serialize.ts:199-206 · 951-975 · 1086-1122`, 판정 `catalog/runtime/tableStateQuery.ts:532-579 · 618-648`.
- 둘째 색인: `catalog/runtime/collectionStore.ts:1320-1369` (`nestFlat` — 편집 덧씌움).
- Code 보기 (`codeView/generate.ts:917 · 4768`) 는 자식 배열 역할만 읽는다 — 부모 key 계층을 코드로 내는지는 Phase 0 에서 확인한다.

### 2.2 참조 선언

- 형: `catalog/document/types.ts:1941-1946`, zod `schemas/dataChange.ts:66-87`, Builder `apps/builder/src/types/builder/data.types.ts:95`.
- 읽기 하나: `collections/fieldReference.ts:36` (네 키만 다시 만든다 — 계층 표식을 여기서 읽어 내야 한다). 게이트 `adr338OneReference.static.test.ts`.
- 검증은 `validation.ts:934-982` 의 항목 검사와 `graph.ts:219-257,1358` 의 표 사이 검사를 구분한다. `validateDerivedFields` 의 파생 의존 검사를 문서 열기에서도 공유한다. `createCatalogGraph` 의 `checked` 경로와 직접 생성 경로 모두 포함한다 (`graph.ts:839-868,2671-2685`).
- 쓰기: `update_field { patch: { reference } }` (`schemas/dataChange.ts` `DataOpSchema`) → `reduceDataOps` (`B/stores/utils/dataChange.ts:852-1020`). 연결은 `bind_element` 로 쓰지 않는다 (§4.5).

### 2.3 점검

- 집계 `B/panels/datatable/utils/dataCheck.ts` — 표별 순회 `:205-380`, 줄 추가 `add` `:169`, code 목록 `:24-38`, 관계 code 묶음 `RELATION_CHECK_CODES` `:41`.
- 순회 소유 `B/panels/datatable/hooks/useDataCheck.ts` (표 하나 단위로 나눔, 6 ms 예산).
- 줄의 자리 `TableLocate` (`B/panels/datatable/types/editorTypes.ts:74-86`).
- 문구: `datatable.relation.code.*` · `datatable.dataCheck.code.*` · `datatable.dataCheck.impact.*` (code 마다 하나) · `datatable.dataCheck.readStop.treeLevels`. 자리 표시가 든 문구는 `formattedMessages` 에 함수로 등록한다 (`placeholderMessages.static.test.ts`).

### 2.4 자기 참조 · 계층이 이미 지나는 경로 (리뷰 Round 1 — 본문 F16 ~ F25)

| 경로                          | 지금 동작                                                                                              | 이 ADR 뒤                                                           | 자리                                                                                                                                                               |
| ----------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 참조 대상 조회                | 자기 표를 가리키는 참조도 일반 목록을 따로 요청한다. 응답과 자기 목록 snapshot 에 「일부」 표시가 없다 | 계층 필드는 조회 대상에서 뺀다. 행 집합에 완전 여부를 싣는다 (§4.4) | `catalogPreviewSession.ts:3731-3863 · 6561` · `collections/view/evaluate.ts:285-309` · `rollupCells.ts:74-85`                                                      |
| 「모든 단계 한 번에」 의 완전 | 전체 수 · 쪽 끝 없이도 받은 행을 보인다                                                                | 표시는 그대로. 「전체」 로 읽는 소비자는 증거를 요구 (§6)           | `catalogPreviewSession.ts:4240-4311` · `wholeRead.ts:32-43` · `executeCollectionEndpoint.ts:374-419`                                                               |
| 수준별 순회의 자식 유무       | 부모는 endpoint 선언, 자식 유무는 화면                                                                 | 순회하는 계층의 선언에서 셋을 함께 (§4.2)                           | `tableStateQuery.ts:618-649` · `catalogTableController.ts:581-589` · `catalogPreviewSession.ts:4275-4287`                                                          |
| 연결 쓰기                     | `bind_element` 는 바인딩 전체 교체 (역할 `value` · `icon` 만)                                          | 지금 바인딩을 바탕으로 한 바인딩 명령 + `document` (§4.5)           | `schemas/dataChange.ts:579-586` · `B/stores/utils/dataChange.ts:1247-1289` · `B/catalogRuntime/catalogDataStore.ts:457-477` · `catalogQuickConnectHost.ts:194-222` |
| 지금 계층                     | Preview 의 행 읽기만 `treeBy` 를 적용                                                                  | Canvas 읽기 · Gantt 쓰기도 같은 답 (§4.1)                           | `catalogTableController.ts:522-547` · `B/catalogRuntime/catalogDataRead.ts:189-239` · `scheduleEditing.ts:82-147` · `ganttTaskCreation.ts:161-185`                 |
| 편집 덧씌움                   | 첫 Tree 바인딩의 구조로 부모 값을 다시 쓴다. 삭제는 하위까지 화면에서 뺀다                             | 값 먼저 → 표시 구조. 화면의 지금 계층. 삭제는 그 행만 (§4.3)        | `collectionStore.ts:1080-1140 · 1320-1388` · `catalogPreviewSession.ts:1354-1454 · 1842-1862 · 2077-2082 · 2251-2272`                                              |
| 행 key                        | `value` 역할 → 선언 key → `id` · `key` · `value` → `row-N`. 보기로 거른 뒤 색인                        | 관계는 선언 key 의 원값 · 보기 이전의 유일성 (§5)                   | `resolveCollectionItems.ts:341-417 · 551-575` · `dataBinding.ts:869-901 · 1785-1789 · 2288-2298`                                                                   |
| 파생 의존 그래프              | `rollup.from.field` 가 의존에 없다                                                                     | 넣는다 (§3)                                                         | `collections/derivedField.ts:309-324 · 339-365 · 395-418`                                                                                                          |
| 계층 합계의 집계 열           | 같은 표 자식 집계 열을 그대로 접는다                                                                   | 합 · 평균 · 중앙값을 비우고 사유 (§4.6)                             | `fieldMeaning.ts:584-603` · `tableRowSlices.ts:297-321 · 364-383` · `dataBinding.ts:1572-1587 · 2006-2016` · `aggregateCell.ts:36-55`                              |
| 관계 진단의 입력              | 원행 (계산 전). 열 설정은 전체 읽기 결과를 안 본다                                                     | 공통 입력 (§5)                                                      | `relationConstraints.ts:52-68 · 150-166` · `dataCheck.ts:126-136 · 214-236` · `useDataCheck.ts:27-50` · `ColumnEditorPopover.tsx:1408-1417`                        |
| Cascader 단계별 읽기          | 부모 이름 = 바인딩 역할 또는 고정 `parentId`. `childTemplateField` 를 안 본다                          | 선언한 부모 필드 · 선언의 자식 유무 · `childTemplateField` (§4.7)   | `catalogPreviewSession.ts:4875-4928 · 5002-5007` · `cascaderLevels.ts:110-127`                                                                                     |

## 3. 저장 모양과 검증 (Phase 1 에서 확정)

제안하는 모양 — 참조 선언 안의 선택 키 하나:

```ts
reference: {
  collectionId: string; // 자기 표
  keyField: string; // 그 표의 선언 key
  inverseLabel?: string; // 아래 호칭 (기존 키)
  constraints?: RelationConstraints; // 기존 키
  hierarchy?: {
    name: string;
    kind: "classification" | "containment" | "membership" | "other";
    hasChildren?: string; // 같은 표의 맨 위 필드 id
    parentFromRequest?: true; // 사용자 결정 8 권장안 채택 시에만 사용
  };
}
```

검증 (code 이름은 Phase 1 에서 확정):

| 조건                                                                                                 | 길                    |
| ---------------------------------------------------------------------------------------------------- | --------------------- |
| `hierarchy` 는 `collectionId` 가 자기 표일 때만                                                      | commit · load         |
| 자기 표를 가리키는 참조는 `hierarchy` 가 있어야 한다 (사용자 결정 2)                                 | commit · load         |
| `keyField` = 그 표의 `CollectionEntry.keyField`                                                      | commit · load         |
| `hasChildren` 은 같은 표의 맨 위 필드 (형은 Phase 0 — §8)                                            | commit · load         |
| `parentFromRequest` 는 요청으로 채우는 계층에만 지정하고 계산 부모와 함께 쓸 수 없다 (결정 8 권장안) | commit · load         |
| `name` 은 비지 않은 글자, `kind` 는 닫힌 목록                                                        | 항목 검증             |
| 바인딩 `fieldMap.parentId` 는 그 표의 계층 필드                                                      | commit · load         |
| `fieldMap.hasChildren` 은 받지 않는다 (Tree · Table · Gantt · Cascader)                              | 항목 검증             |
| Table `treeFields` 항목은 그 표의 계층 필드                                                          | commit · load         |
| 계산 부모와 하위 집계의 정의 순환 (`rollup.from.field` 와 그 식의 의존을 그래프에) → `DERIVED_CYCLE` | commit · load         |
| 계층 필드 · 그 자식 유무 필드 · 선언 key 의 삭제 · 형 변경                                           | 쓰기 거절 + 사유 안내 |

- 계층의 최소·최대 제약은 그대로 적용한다. `required` 로 모든 행에 부모를 요구하면 루트를 만들 수 없어 Phase 1 에서 허용 여부를 정한다.
- Pages 시스템 표는 별도로 저장하지 않는다. `fieldReferenceOf` 가 `pageField.ts` 의 시스템 필드를 해석한다.
- 사용자 결정 8 의 권장안은 요청한 부모로 채우는 필드를 계층 선언에 명시한다. §8 의 입력으로 응답에 없는 열의 동작을 확인하고 사용자 결정 후 저장 모양을 확정한다. 일반 부모 열과 구별해 §4.7 의 응답 합성에만 쓴다.
- **정의 순환 (h8)**. `derivedFieldProblem` 의 집계 의존에 `rollup.from.field` 를 해당 자식 표의 필드 ID 로 넣는다. 계산식이 읽는 필드까지 따라간다. 엔진이 아직 없을 때 식을 의존성 없는 것으로 보고 통과시키지 않는다. 필요한 문서만 비동기 진입점에서 엔진을 준비한 뒤 동기 검증을 끝내고 commit · load 한다. 엔진 준비 실패는 검증 성공으로 취급하지 않는다.
- **G0 → G3**. A·B·C 의 `count` 가 같은 표의 `parent` 로 직계 자식을 세고, `parent` 가 A 행이면 비고 그 외에는 자기 `count > 0` 이면 A, 아니면 B 를 반환하는 입력을 쓴다. 수리 전에는 표시된 관계의 자식 수 `[1,1,0]` 과 집계 결과 `[0,2,0]` 가 다르다. G3 는 엔진 준비 전·후로 시작하는 commit 과 load 에서 모두 `DERIVED_CYCLE` 을 요구한다. 원본 코드 열만 읽는 계산 부모는 허용하고, 행 값의 순환은 §5 로 넘긴다.

## 4. 계층 읽기 함수와 화면 (Phase 2)

### 4.1 함수

- 입력: 표 (collection) · 바인딩의 부모 역할 · (Table) 작성한 `treeBy` 와 실행 중 선택. 출력: 부모 필드 key · 자식 유무 필드 key · key 필드 · 이름 · 종류. 없으면 undefined.
- **지금 계층 (h5)**. 실행 중 고른 것 → 작성한 `treeBy` → 바인딩의 부모 역할 순이다. Preview 는 해당 Table 의 선택을 사용하고 Canvas 는 작성값부터 읽는다. `scheduleBinding` · `canParentGanttTask` · 작업 추가와 이동은 조작한 Table 의 현재 계층을 받는다. 읽기 전용인 계산 부모는 쓰기 대상으로 사용하지 않는다.
- G7 은 무게 A=10, B=20, C=30 으로 검증한다. 기본 조립은 A 아래 C 와 별도 루트 B, 작성한 위치는 A → B → C 다. 초기 Canvas · Preview 는 루트 A, 잎 합계 30 이다. Preview 에서 조립으로 전환하면 루트 A·B, 합계 50 이고 Gantt 추가·이동은 조립 열만 바꾼다. Canvas 의 작성값은 유지한다.
- 자리: `collections/` (shared) — 색인 (`dataBinding.ts`) · 요청 (`catalogTableController.ts` · `catalogPreviewSession.ts`) · 패널 · 점검이 읽는다.
- 바인딩에 부모 역할이 없으면 `treeFields` 만으로 계층 조회를 시작하지 않는다 (F3 · HC2).
- 정적 게이트 (G3): 역할 이름 `parentId` · `hasChildren` 을 `fieldMap` 에서 직접 읽는 소스는 이 함수의 파일뿐.

### 4.2 순회하는 계층

- **조회할 계층 (h3)**. `catalogTreeLoad` 의 순회 후보 선택을 화면의 지연 조회 가능 여부와 분리한다. `tableTreeRequest` 는 현재 계층의 단계 요청을 맡는다. `tableTreeLoad` (`catalogTableController.ts:581-589`) 와 Builder 의 명시적 전체 읽기는 실제 순회할 선언에서 부모 필드·자식 유무·선언 key 를 한 번에 꺼낸다. 조회 후보는 서버가 답할 수 있는 계층으로 제한한다.
- `body.childRows` 는 필드 목록이 없고 요청이 `childrenOf.field` 를 지정한다. Preview 는 가능한 현재 계층을 우선하고, 화면이 없는 Builder 는 표의 스키마 순서상 첫 서버 조회 가능 계층을 쓴다. 계산 부모는 서버 조회 후보에서 제외한다. `suffix` 는 기존 `topRequestsDiffer` 를 유지하고, 현재 계층이 후보에 없거나 화면이 없으면 `childParentParams` 선언 순으로 고른다. `{{ parentKey }}` 템플릿은 지정된 `childTemplateField` 만 쓴다. 선언 누락은 `treeTemplateUndeclared`, 후보 없음은 `treeHierarchyUnmapped` 로 남긴다. 화면 없이도 전체 읽기는 지연 조회 가능 여부에 영향받지 않는다.
- G2 · G5 는 위치를 그리는 표에서 서버가 조립만 답하는 조합을 쓴다. `E.locKids=false`, `E.kids=true`, `C.parent=E`, `treeCount=2` 이면 조립 필드의 `kids` 로 `parentOf=E` 를 요청해 E·C 를 모두 받아야 한다. 반대 플래그에서는 불필요한 요청이 없어야 한다. 화면은 계속 위치를 그린다.

### 4.3 편집 덧씌움

- **편집 순서 (h6)**. `overlayRows` 는 평면 행에 변경을 입힌다. 표시 구조는 각 화면의 현재 계층으로 만든다. `flattenTree` 가 구조의 부모를 모든 행에 다시 쓰는 동작을 없애고 `nestFlat` 의 순환 처리는 §5 를 공유한다. 표시용 간선 절단이 원본이나 저장 대상에 반영되면 안 된다. 자식 배열 경로는 보존한다.
- 평면 행의 하위 추가·부모 이동은 쓰기 시점의 계층 필드 ID 를 확정하고 해당 열 값을 삽입·갱신에 싣는다. `CollectionStore.move` 의 순서 기록만으로는 부모 값이 저장되지 않는다 (`collectionStore.ts:532-535`). 같은 조작의 순서와 값은 함께 적용·취소한다. 순서만 옮기면 부모 열을 쓰지 않는다. 화면 문맥 없는 명령은 계층이 유일할 때만 그 계층을 사용하며 복수 후보면 사유와 함께 거절한다.
- G1 은 루트 A·B, `C.parent=A` 에서 C 를 B 로 바꾸고 `D.parent=A` 를 추가한다. 미저장·저장 후에는 각각 B·A, 저장 전 취소 시에는 C 가 A 로 돌아오고 D 는 없어야 한다. 순서 이동·부모 이동·계층 전환·대상 불명·순환에서도 원값과 표시를 대조한다. 사용자 결정 7 의 권장안에서는 A 만 삭제하면 연결된 하위 행은 남고, 부모 누락을 점검한다.

### 4.4 참조 조회와 행 집합의 완전 여부

- **참조 요청 (h1)**. `referenceReads` 에서 자기 표의 계층 필드만 제외한다. 같은 표를 참조하는 다른 표의 기존 조회는 유지한다. G2 에서 `adr342ChildRows` 의 E 를 펼칠 때 초기·맨 위·자식 요청 3건을 순서와 본문까지 대조한다. `childrenOf` 없는 참조용 네 번째 요청이 생기면 실패다.
- 일반 참조 목록과 자기 목록 모두 §6 의 완전성 근거를 갖고 `viewRunReferences` 에 전달한다. 보기가 잘라낸 행·부분 단계·상위 목록을 전체 행 대신 사용하지 않는다. 제목과 하위 목록은 받은 행 안에서 읽고, 미완료인 목록에는 범위를 표시한다. 서버가 제공한 집계 값은 보존한다 (`rollupCells.ts:449-459`).
- G7 에서 R 의 실제 자식 C 가 하나일 때 상위 목록만 받은 경우 (`total=1` 이고 마지막 쪽이어도) 와 별도 참조 조회가 같은 상위 목록을 반환한 경우 모두 로컬 하위 수·집계는 빈 값과 사유를 낸다. 전체 R·C 가 증명되면 1, 완전한 빈 자식 집합은 0 이다.

### 4.5 「새 계층」 의 쓰기

- **한 명령 (h4)**. 같은 표의 현재 `DataBindingRef` 를 복사해 `fieldMap.parentId` 만 바꾸고 `children` 만 뺀다. 이 `catalogBindingCommand` 를 `ApplyDataChangeOptions.document` 에 넣는다. 필요에 따라 `update_collection` 의 key 선언, `update_field` 또는 `add_field` 로 계층 선언, §4.7 의 템플릿 설정을 한 `workspace.execute` 에 넣는다. 전체를 교체하는 `bind_element` 는 쓰지 않는다.
- 선례는 `catalogQuickConnectHost.ts:194-222` · `phase4eQuickConnect.test.ts:148` 이다. 어느 단계든 거절되면 기존 문서와 History 가 그대로여야 한다.
- G6 전 단위 시험은 `viewId` 가 있는 Table 과 내장 `view` 가 있는 Table 을 별도로 만든다. 다른 역할 (`value` · `label` · `disabled`) 과 필터 결과가 유지되고, 실행 취소·다시 실행 한 번씩에 전체 변경이 왕복해야 한다. `options` 는 보기·key 와 공존할 수 없다 (`validation.ts:1867-1881`). 호환되지 않는 설정을 조용히 지우지 않는다.

### 4.6 같은 표 집계 열의 합계

- **재집계 제한 (h9)**. 현재 표 ID 와 계층 집계 문맥을 집계 판단에 넘긴다. `rollup.from.collectionId` 가 현재 표이며 `from.field` 가 그 표의 계층 참조일 때만 이 제한을 적용한다. `fieldMeaning.ts` 의 경로 길이 검사로는 이 단일 필드 열을 가려낼 수 없다.
- G7 은 A 아래 B, B 아래 C 의 직계 자식 수 `[1,1,0]` 을 쓴다. 지금 합은 `all=2`, `leaves=0`, `top=1` 이다. 계층 합계와 묶음 집계·빈 부모 칸의 하위 집계에서 세 범위 모두 합·평균·중앙값 대신 빈 값과 사유를 요구한다. 하위 집계 시험은 부모 칸이 실제로 빈 입력을 따로 둔다. 개수·최소·최대, 다른 표의 집계 열, 계층이 없는 평면 표는 대조군이다.

### 4.7 응답에 부모 열이 없는 표와 Cascader

- **신규 연결 (h11)**. `id, name, more` 만 있고 `keysUnique=true` 인 `{{ parentKey }}` 표에서 「새 계층」을 고르면 사용자 결정 8 의 권장안에 따라 요청으로 채울 부모 필드를 만들고 `more` 를 그 계층의 자식 유무 필드로 지정한다. 비어 있는 `childTemplateField` 는 기존 endpoint 정의를 보존한 `define_endpoint` 로 부모 필드 key 를 기록한다. §4.5 의 트랜잭션에 포함하며 다른 계층의 기존 매핑을 바꾸지 않는다.
- Builder 의 `cascaderLevelsRead` 와 Preview 의 `loadsLevels` · `cascaderLevelEndpoint` 는 같은 매핑 검사와 `keysUnique` 조건을 쓴다. 단계 상태·응답을 계층별로 구별하고 매핑 변경 전 응답은 버린다. 다른 계층으로의 요청·응답 재사용을 막고 사유를 표시한다.
- 요청으로 채우는 선언에 한해 Cascader · Tree · Table · 수준별 전체 읽기가 단계 응답을 받은 직후, 부모 검증과 색인 전에 비어 있는 부모 칸을 요청한 값으로 채운다. 맨 위는 부모가 없다. 일반 부모 열의 누락과 다른 부모를 반환한 응답은 기존 불일치 검사를 유지한다. 단계 정보도 부모 열도 없는 전체 응답은 그 계층의 연결을 증명하지 못한다.
- G2 · G3 은 `adr326LevelBranches` 의 입력을 매핑이 없는 처음부터 연결한다. Builder 와 Preview 모두 `36.more=false` 는 선택 가능한 `item`, `11.more=true` 는 `branch` 다. Preview 에서 11을 펼치면 기존과 같은 요청을 보내고 자식의 선언 필드에 11을 채운다. 계층이 다른 두 번째 연결은 이 요청과 응답을 쓰지 않는다. 실행 취소 한 번으로 추가 필드와 매핑도 복원한다.

## 5. 판정 · 입력 · 점검 줄 (Phase 3)

- **공통 입력 (h10)**. 화면 색인과 `relationDiagnostics` 의 두 호출자 (`dataCheck.ts:214` · `ColumnEditorPopover.tsx:1412`) 는 활성 모드의 관측 행, 계산 결과와 오류, 원행 위치, 완전 여부를 함께 받는다. `catalogLimitCheckInputs` 의 계산 준비 방식과 `computedRowSource` 를 따른다. 두 패널은 `wholeRuntimeTables` 가 현재 `basis` 로 인정한 `withWholeRows` 결과를 공유한다. API 미수신을 견본 행으로 대신하지 않는다.
- **관계와 표시 (h7)**. 보기 적용 전 관측 행에서 `viewTargetMatch` 와 같은 규칙으로 선언 키를 대조한다. 부모 값이 비면 루트이고, 자기 선언 키가 빈 행은 다른 행의 부모가 될 수 없다. `value` 역할·`id`·`row-N` 등의 표시용 대체 키를 관계나 부모 요청에 쓰지 않는다. 중복 부모는 어느 쪽에도 연결하지 않는다. 보기로 숨긴 부모는 화면에서만 연결을 생략한다.
- 공통 판정은 행별 부모 위치, 순환 경로, 순환 영향을 받는 행, 진단을 함께 산출한다. `parentRowsToTree` 는 그 결과에서 보이는 행만 연결한다. 진단에는 기존 `field, row, at, index, status, code` 와 순환별 경로·영향 행 수를 구분해 담는다. 계산 오류는 미확인으로 남기며 루트로 확정하지 않는다.
- 고리마다 최소 key 부터 부모 방향으로 길을 한 번 적고 꼬리 행은 영향 수에만 포함한다. 견본은 첫 행의 원본 위치로, API 는 해당 필드로 이동한다. 문구는 `datatable.relation.code.cycle` · `datatable.dataCheck.impact.cycle` (ko-KR · en-US) 이다.
- **G1 기대값**은 손으로 적고 실제 화면 색인·열 설정·점검 hook 을 통해 확인한다.
  - 자기 순환, 길이 2·3, 꼬리, 순환 두 개를 행 역순과 대조한다. 일부 수신에서도 관측한 고리는 위반이고 남은 범위는 미확인이다.
  - `{code:'', parent:'row-1', qty:1}` 과 `{code:'Z', qty:3}` 은 두 순서 모두 순환 없이 잎 합계 4, `keyEmpty` 와 `missing` 이다. `A₁.parent=B` · `A₂.parent=null` · `B.parent=A` 에서 A₂만 숨겨도 부모 A 는 여전히 모호하고 가짜 순환이 없어야 한다.
  - 계산 부모가 원본 `raw` 를 읽는 A ↔ B 와 없는 부모 M 을 구별한다. 계산에 실패하면 미확인이다. Phase 3 에서는 같은 행 `C.parent=M` 에 부분 수신, 유효한 전체 수신, 근거 무효의 세 상태를 주입한다. M 이 없는 경우 두 패널의 `missing` 은 순서대로 미확인 → 위반 → 미확인이다. 이 시험은 아직 구현하지 않은 수준별 요청을 호출하지 않는다.
  - **부분 수신 (m12)**. `5` 와 `"5"` 두 키 및 `C.parent=5` 를 받으면 `ambiguous` 와 `keyShared` 는 위반, `complete` 는 미확인이다. 미관측 부모의 `missing` 은 미확인이고 미수신·부분 수신 모두 정상 수에 넣지 않는다.

## 6. 부모별 API 의 전체 읽기 (Phase 4)

- **읽기 진입점**. 기존 `readEndpointWhole` 의 `treeLevels` 중단 지점을 §4.2 의 명시적 전체 읽기로 연결한다. `createReadAllEndpointAction` 은 화면 바인딩 없이 동작한다. Preview 의 `loadTreeWhole` · `loadEveryPage` 와 Builder 가 단계 순회, 요청·행 상한, 쪽 진행 및 종료 판정을 공유한다.
- **완전 여부 (h1 · h2)**. 각 응답의 범위 (맨 위·특정 부모·모든 단계) 와 쪽 정보를 보존한다. 단계의 `total` 과 마지막 쪽은 그 단계만 증명한다. 수준별 읽기는 전체 `treeCountPath` 가 필요하며 끝까지 받은 고유 키 수가 그 값과 일치해야 한다. `wholeTree` 는 전체 수 (`treeCount` 또는 모든 단계의 `total`) 가 있으면 모두 일치해야 한다. 없으면 `endpointAnswerComplete` 와 같이 선언한 커서 또는 번호 방식의 마지막 쪽이 확인돼야 한다. `lastPath` · `hasNextPath` 는 해당 쪽 방식의 종료 신호로만 사용한다.
- 미완료 커서·반복 쪽·잘못된 행 경로·빈 키·중복 키·수 불일치·상한 초과를 성공으로 바꾸지 않는다. 증거가 없으면 사유와 함께 미확인이다. Builder 는 실패 시 기존 행을 유지하고 완전 표시를 새로 쓰지 않는다. Preview 는 증거가 부족한 `wholeTree` 응답을 표시하더라도 부분 수신으로 전달한다. 두 경로의 공통 판정과 각 화면의 표시 정책을 나눠 검증한다.
- `runtimeReadBasis` 에 요청·응답 매핑과 함께 실제 순회 선언, 키와 자식 유무 필드를 포함한다. 읽기 중 선언이나 endpoint 가 바뀌면 이전 결과를 버리고 완전 표시를 무효화한다. 사유는 `readStop.*` 로 알린다.
- **G5**. 화면 없는 `body.childRows`, `wholeTree` 와 `wholeTreeParam`, §4.2 의 대체 계층, 수준별 수 일치·누락·불일치, 선언 없는 템플릿, 후보 없음, 요청·행 상한을 포함한다. 같은 순회 계층에서 전체 읽기 요청 순서와 공통 판정·사유를 대조한다. 성공은 가짜 서버 원본의 전체 key 집합과 일치해야 한다. 여러 행 중 한 행만 보낸 `body.childRows + wholeTree` 가 `dataPath` 만 제공하면 미확인이다. 맨 위 `total=1` 과 실제 전체 2건, 마지막 쪽과 전체 수가 충돌하는 경우도 구분한다.
- **G1 과의 연동 (h2 · h10 · m12)**. Phase 4 에서는 상태를 주입하지 않고 가짜 서버와 `createReadAllEndpointAction` 을 사용한다. 기존 행 C 가 M 을 가리킬 때, 전체 응답에 M 이 없으면 두 패널 모두 누락 위반으로 바뀌고 M 이 있으면 누락 줄이 사라진다. 서버가 전체 수나 마지막 쪽을 증명하지 못하면 기존 행과 미확인 상태를 유지한다. 일부만 받은 표에서 이미 관측한 키 중복은 계속 위반이다.
- 응답을 보류한 채 계층이나 endpoint 를 바꾸고 새 요청을 먼저 완료한다. 이전 응답을 나중에 도착시켜도 새 행과 `basis` 가 유지돼야 한다. G6 에서는 같은 표의 「전체 읽기」 후 데이터 점검과 열 설정을 열어 결과가 일치하는지 확인한다.

## 7. 파일 (추정 — Phase 0 에서 다시 센다)

| 구분             | 경로                                                                                                                                                                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 선언 · 검증      | `catalog/document/types.ts` · `validation.ts` · `graph.ts` · `schemas/dataChange.ts` · `collections/fieldReference.ts` · `derivedField.ts` · `pageField.ts`                                                                                                  |
| 계층 읽기        | `collections/` 새 모듈 1 · §2.1 의 10 파일 · `tableState.ts` · `Table.binding.ts` · `tableStateQuery.ts`                                                                                                                                                     |
| 지금 계층        | `B/catalogRuntime/catalogDataRead.ts` · `catalog/runtime/scheduleEditing.ts` · `ganttTaskCreation.ts`                                                                                                                                                        |
| 편집 덧씌움      | `catalog/runtime/collectionStore.ts` · `catalogPreviewSession.ts`                                                                                                                                                                                            |
| 참조 조회 · 집계 | `catalogPreviewSession.ts` · `collections/view/evaluate.ts` · `rollupCells.ts` · `fieldMeaning.ts` · `tableRowSlices.ts` · `aggregateCell.ts`                                                                                                                |
| Cascader         | `catalog/runtime/cascaderLevels.ts` · `catalogPreviewSession.ts`                                                                                                                                                                                             |
| 판정 · 입력      | `collections/` 새 모듈 1 · `resolveCollectionItems.ts` · `relationConstraints.ts` · `dataBinding.ts` · `B/panels/datatable/hooks/useDataCheck.ts`                                                                                                            |
| 전체 읽기        | `collections/wholeRead.ts` · `executeCollectionEndpoint.ts` · `catalogPreviewSession.ts` · `tableStateQuery.ts` · `B/stores/utils/dataActions.ts` · `B/panels/datatable/utils/runtimeReadBasis.ts`                                                           |
| 패널             | `ColumnEditorPopover.tsx` · `CollectionBinding.tsx` · `TreeFieldsChoice.tsx` · `QueryFormatSection.tsx` · `presetQuickConnectRoles.ts` · `catalogQuickConnectHost.ts` · `dataCheck.ts` · `DataCheckView.tsx` · `relatedCollections.ts` · `ImportPreview.tsx` |
| 문구 · 기록      | `i18n/messages/ko-KR.ts` · `en-US.ts` · `docs/changelog/` 조각                                                                                                                                                                                               |

추정 변경 ≈ 50 파일 + 새 모듈 2 + 시험 (초안 ≈ 35 — 리뷰 Round 1 반영으로 지금 계층 · 덧씌움 · 참조 조회 · 집계 · Cascader · 완전의 증거가 더해졌다). 1.5 배를 넘으면 이 절과 완료 보고에 적는다.

## 8. Phase 0 확인 항목

1. **행 key 의 출처** — `resolveFieldRoles` 와 `getItemKey` 의 표시용 키 및 `childrenOf.keyField` 의 요청 경로를 확인한다. `value` 가 다른 필드를 가리켜도 관계는 선언 키로 잇는다. 선택 값과 연결 키가 서로 다른 사례를 고정한다.
2. **Cascader 의 자식 유무** 가 boolean 아닌 열을 받는 사유 (ADR-322) 와 선언의 필드 형.
3. **자기 참조 fixture** — 정방향 한 걸음 읽기 (`referenceCells.ts:87-95`) · 집계 그래프 (`DERIVED_CYCLE`) · 참조 칸 편집기 · 열 설정의 대상 목록 · 참조 조회 요청 (§2.4) · 편집 덧씌움이 자기 표에서 어떻게 도는지.
4. **계산 필드의 계층** — 계산 부모의 참조·색인·칸 표시와 §3 의 정상 대조·정의 순환 RED 를 기록한다. `rollup.asOf.field` 의존도 실행으로 본다.
5. **요청 기록** — ADR-342 의 가짜 서버 시험에서 지금 코드가 내는 요청의 글자 · 수 · 순서를 fixture 로 남긴다 (초기 · 일반 목록 · 참조 조회 포함 — G2 의 대조군).
6. **EventCalendar · Timeline · Code 보기** 가 부모 역할을 실제로 쓰는지 (`eventCalendarLocal.ts:202` · `codeView/generate.ts`).
7. **외부 사례** — 본문 「외부 패턴」 의 Dataverse · Salesforce 줄은 리뷰 Round 1 이 읽은 내용이다. 이 세션에서 직접 열어 대조한다.
8. **contract 번호** — 착수 시점의 `LIBRARY_CONTRACT_VERSION` 과 origin/main 의 병렬 변경을 확인한다.
9. **숫자 선언 key 의 부모 값 형** — `body` 의 `parent` 가 `"5"` → `5` 로 바뀌는 두 입력을 기록한다 (`catalogPreviewSession.ts:1337-1344 · 6099-6122` · `view/serialize.ts:544-551 · 961-974`). Phase 1 의 사용자 결정 9 에 따라 G2 의 기대 형을 고정한다.
10. **서버가 보내지 않는 필드** — 응답에 없는 스키마 필드가 칸 표시 · 형 검사 · 가져오기의 열 대조 · 데이터 점검에서 어떻게 보이는지.
11. **지금 계층의 소비 지점** — `treeBy` 를 읽지 않는 행 읽기 · 쓰기 경로가 §2.4 의 셋 (Canvas 읽기 · `scheduleBinding` · 작업 추가) 밖에 더 있는지 (끌어 옮기기 · 붙여넣기 · 채우기 손잡이).
12. **덧씌움의 발생 범위** — Tree 가 연결된 표에서 Table · Gantt 의 편집이 지금 어떻게 보이는지 실행으로 기록한다 (수리 전 기준).
13. **가져오기 제안의 id** — 제안을 받아들일 때 표 · 필드 id 가 정해지는 시점 (`catalogQuickConnectHost.ts:128-132 · 195-222`) 과 자기 참조를 만드는 순서.
14. **자기 참조를 만들 수 있는 다른 길** — 열 설정은 자기 표를 막지만 (`ColumnEditorPopover.tsx:1422`) 명령 · AI 제안 · Code 보기로 계층 표식 없는 자기 참조가 들어오는지, 들어오면 검증이 어떻게 답할지 (본문 Decision 1 — 계층으로만 연다).

## 9. 기록

- 2026-12-22 리뷰 Round 1 (codex — [reviews/351.md](../reviews/351.md)): HIGH 11 · MEDIUM 1 을 설계에 반영했다 (§2.4 · §3 의 정의 순환 · §4.1 ~ 4.7 · §5 의 입력과 key · §6 의 완전의 증거 · §8 의 9 ~ 14). 코드 대조는 HEAD `bbd6a8f0d1`, 읽기 전용 — 인접 시험 통과 외에 h6 (덧씌움) · h7 ~ h10 · m12 는 현재 함수를 직접 불러 재현했고 h1 ~ h3 · h5 의 수치는 코드 추적이다.
- 2026-12-22 [Round 2 설계 수리 검증](../reviews/351.md) — HEAD `4c1fdc4273` 기준으로 기존 반례와 설계의 판정·시험 시점을 대조했다. h1·h2·h3의 Preview 요청은 가짜 서버로 다시 확인했다. h8은 G0에서 결함을 재현하고 G3에서 거절을 확인한다. 설계 미해결 0건이며 Phase 0 ~ 5의 구현 및 실측은 미착수다.

(Phase 를 닫을 때 시험 명령 · 성능 측정 · evaluator 결과를 여기에 적는다 — 본문 Gates 머리말)

### Phase 0 — 2026-12-22 (HEAD `b44c66705c`, 코드는 리뷰 Round 2 의 `4c1fdc4273` 과 같다)

**시험 명령과 결과**

- `pnpm -F @composition/builder exec vitest run src/preview/catalog/__tests__/adr351Requests.test.tsx` — 2 통과. 지금 코드의 요청 (글자·수·순서) 을 `fixtures/adr351-requests.json` 에 고정했다 (G2 대조군): body childRows · wholeTree · 수준별 순회 · 일반 목록 동시 · suffix · 템플릿 · 계층 둘 전환 · 대체 계층 · 숫자 key 둘, Cascader 단계 요청은 시험 본문에 고정.
  - 대체 계층 (Decision 12-1): 지금은 화면의 자식 유무 (`lkids`) 로 묻고 `treeMismatch`.
  - 숫자 key (12-2): 선언 key 가 없으면 `parent: "5"`, 이미 선언돼 있으면 `5` — 달라지는 것은 key 를 새로 선언하는 표뿐이다.
- `pnpm -F @composition/shared exec vitest run src/collections/__tests__/adr351DerivedCycle.test.ts` — **RED 2** (계산 부모 ↔ 자식 수, 집계 `asOf.field` ↔ 자식 수) · 대조군 1 통과. §8 의 4: `asOf.field` 도 의존에서 빠져 있다 — Phase 1 에서 함께 넣는다.
- 자기 참조 · 미저장 편집 · 부모 열 없는 단계 응답의 현재 결과는 리뷰 Round 1 (h1 · h6 · h11) 의 재현과 `adr326LevelBranches` 를 쓴다 (코드 변경 없음).

**조사 결과 (§8)**

- 2 — Cascader 가 boolean 아닌 열을 받는 문서화된 사유는 없다. **선언의 `hasChildren` 은 boolean 열만** 받는다. `adr342TreeScope.test.tsx:90` (글자 열) 은 고친다.
- 6 — EventCalendar · Timeline · Code 보기는 부모 key 를 계층으로 쓰지 않는다.
- 7 — Dataverse 「표마다 계층 하나」 는 [문서](https://learn.microsoft.com/en-us/power-apps/maker/data-platform/query-visualize-hierarchical-data)로 확인. Salesforce 줄은 본문을 읽지 못해 미확인 (결정의 근거가 아니다).
- 8 — contract 107, origin/main 에 새 커밋 없음.
- 10 — 서버가 안 보내는 필드는 빈 칸이고 형 검사 · 점검에서 건너뛴다. 「받지 못한 필드」 개념은 없다.
- 11 — §2.4 밖의 경로: `collectionStore.insertParent` · `collectionSave.ts` (서버 발급 부모 key 를 부모 열에 채움), 상호작용 `append` · `insert` · `move` · Tree 끌어 놓기 (`parentKey` 는 순서 기록에만 — 부모 열에 안 쓴다), `Tree.tsx` (`treeBy` 미적용) · `CatalogFilterSection` · `authoringNotices` · `compositionRoot` (Breadcrumbs). **Gantt 행 끌기는 보기 순서만 바꾸고 부모 열을 쓰지 않는다** — §4.1 · G7 의 「이동은 조립 열」 은 지금 해당하는 쓰기가 없다.
- 12 — 덧씌움은 `treeFieldKeyOf` 가 첫 Tree 바인딩만 본다 — Table 에만 계층이 있으면 `parentKey` 편집이 거절된다.
- 14 — 표식 없는 자기 참조는 AI 제안 · Code 보기 · 문서 열기로 지금 들어온다. 문서 열기에는 표 사이 참조 검사가 없다 (`validateDerivedFields` 는 commit 만). `DataFieldReferenceSchema` (zod) 와 `fieldReferenceOf` 가 새 키를 버리므로 둘 다 넓힌다.
- 바뀌어야 할 fixture: Preview 시험 14 · catalogRuntime 6 · 빠른 연결 2 · 순수 함수 6 파일, live 스크립트 13 파일, 프리셋 `categories.parentId` · `components.parentId` · `employees.managerId`.

### Phase 1 ~ 5 — 2026-12-22 (작업 트리, HEAD `c5e0bbcbcc`)

**사용자 결정 9건** — 모두 권장안 (본문 표).

**실제 변경 규모** — 수정 143 파일 + 새 파일 21. 추정 (≈ 50 파일) 의 약 3배다. 늘어난 몫은 대부분 시험 · live 스크립트가 옛 부모 열 연결을 선언으로 바꾼 것이다. contract 107 → 108.

**새 모듈** — `collections/hierarchy.ts` (계층 읽기 한 곳) · `hierarchyRows.ts` (순환 · 부모 없음 판정) · `wholeTree.ts` (수준별 전체 읽기) · `catalog/runtime/relationCheck.ts`, `B/catalogRuntime/connectNewHierarchy.ts` · `B/components/property/HierarchyChoice.tsx` · `B/panels/datatable/utils/hierarchyDeclaration.ts` · `ownTableReference.ts`.

**게이트**

| Gate | 결과 | 근거                                                                                                    |
| ---- | ---- | ------------------------------------------------------------------------------------------------------- |
| G1   | 통과 | `adr351HierarchyJudgment` · `adr351ShownHierarchy` · `DataCheckView`. 원복 RED 7 / 7                    |
| G2   | 통과 | `adr351Requests` — Phase 0 에서 고정한 `fixtures/adr351-requests.json` 과 대조 (Decision 12 의 차이만)  |
| G3   | 통과 | `adr351HierarchyRead.static` · `adr351DerivedCycle` · `adr351OpenWithoutEngine` · `adr326LevelBranches` |
| G4   | 통과 | 아래                                                                                                    |
| G5   | 통과 | `adr351TreeWholeParity` · `adr350WholeReadParity`                                                       |
| G6   | 통과 | 본문 Live Exercise                                                                                      |
| G7   | 통과 | `adr351ShownHierarchy` · `adr351OwnChildrenAggregate` · `adr351PartialRollup` · `adr351AnswerScope`     |

**G4 측정** — 50 표 × 5,000 행 (표마다 순환 1,000 · 부모 없음 1,000), 14 쌍, Apple M4 Pro · headed Chrome 159 · 1600×1000 · DPR 1 · CPU 제한 없음 · visible · dev server · 50Hz. 프레임 p95 는 일부 수신 20.9 → 21.1 ms, 전체 수신 21.0 → 21.0 ms 로 차이가 0.5 ms 이하다. 구현 판독의 수리 전 코드로 쟀고, 수리는 데이터 점검의 읽기 경로를 바꾸지 않아 다시 재지 않았다.

**성능 카운트** — `gate:perf-ratchet` 은 push 대상인 HEAD 를 재며 이 ADR 전부터 실패한다. 그래서 같은 하니스로 HEAD 와 작업 트리를 나란히 쟀다: 등급 A 카운트 8,070개 중 늘어난 것은 1개 (600 노드 zoom 의 `contentSurface.hits` 116 → 133, 캐시 적중 수이고 상한 133 이내), 줄어든 것은 21개다.

**구현 판독** ([Round 3 · 4](../reviews/351.md)) — 판독 1회에서 HIGH 5 · MEDIUM 1, 수리 검증 1회에서 HIGH 2 · MEDIUM 2 가 재현됐고 모두 고쳤다. evaluator 가 찾은 3건 (첫 화면의 계층 · 그 때문에 막힌 Gantt 추가 · 선택칸 잘림) 도 고쳤다. 뒤의 7건은 `adr351AnswerScope` (8) 와 `adr351ShownHierarchy` 에 회귀 시험이 있고, 수정을 하나씩 되돌리면 해당 시험이 실패한다 (7 / 7, 바이트 복원 확인).

**마지막 코드로 돌린 시험** — shared 4,914 통과. builder 12,549 통과 + 샌드박스가 Chromium 실행을 막는 2건 (`phase3GroupPair` · `phase3FrameClipPair`) 은 샌드박스 밖에서 3 / 3 통과. 전체 타입 검사 오류 0.

**live 스크립트** — `adr342-g1` 11 · `g3` 7 · `g4` 6 · `g5` 7, `adr322-g4` 6 · `g5` 7 · `g6` 12, `adr326-g5` 28, `adr334-gantt-publish` 8 전부 통과. `data-ontology-fixes` 는 7 통과 · 2 실패이고 실패 둘 (`f1.canvas` · `f1.preview`) 은 ADR-350 때 HEAD 에서도 같다고 기록한 것이다.

**남긴 것 (LOW deferred)**

- 모든 단계를 한 번에 주면서 전 행의 부모를 `null` 로 보내는 서버는 「전체」 로 읽힌다 (`parentFromRequest`). 그런 서버 사례는 확인하지 못했다.
- 필드를 바꾸면 Builder 의 「전체를 받음」 표시가 무효가 되어 Canvas 의 하위 집계가 다시 읽을 때까지 빈다 (ADR-350 의 근거 규칙 그대로).
- 표의 전체 표시만 바뀌면 Canvas 가 스스로 다시 그리지 않는다. 평면 경로의 숨은 중복 key, 계산 엔진을 받는 동안의 Preview 스냅샷도 남긴다.
- 화면에서 보지 못한 문구: 읽기 중단 사유 `treeRequestCap` · `treeUncounted` · `treeTopCollision` · `treeTemplateUndeclared` · `treeHierarchyUnmapped`, 매개변수 형식의 계층 칸, 가져오기의 계층 후보.

### 후속 — 2026-12-23 (사용자 「남긴 것 항목들도 이어서 수정해」)

위 「남긴 것」 을 모두 처리했다.

| 남긴 것                          | 처리                                                                                                                                                                                                                                      | 회귀 시험                                       |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| 전 행의 부모가 빈 한 번 응답     | `parentFromRequest` 계층에서 부모를 말하는 행이 하나도 없으면 전체로 보지 않는다 (`wholeTree.ts`)                                                                                                                                         | `adr351TreeWholeParity`                         |
| 필드를 바꾸면 집계가 빔          | 행을 읽은 근거에서 계산 필드를 뺀다 (`receivedFields`). 받은 필드를 지운 것은 열려 있는 동안 유효 (새로고침하면 ADR-218 대로 행 캐시가 버려진다), 새로 받을 필드 · 형 변경은 무효 (`basisHolds`). 다시 읽는 동안에는 앞의 근거를 유지한다 | `dataActions.readAll`                           |
| 전체 표시만 바뀌면 Canvas 그대로 | Canvas 가 행과 전체 표시를 같이 따라간다 (`changedDrawnIds`)                                                                                                                                                                              | `rowsRefresh` · live A2 · A3                    |
| 평면 경로의 숨은 중복 key        | Cascader · SideNav 도 보기 전 행으로 판정한다 (`judgedRows`)                                                                                                                                                                              | `adr351HierarchyJudgment`                       |
| 엔진을 받는 동안의 스냅샷        | 받는 동안 온 메시지를 모아 순서대로 적용한다 (`receiver.ts`)                                                                                                                                                                              | `adr351PreviewEngineWait`                       |
| 화면에서 못 본 문구              | 중단 사유 5 · 매개변수 형식의 계층 칸 · 가져오기 후보를 한국어 · 영어 화면에서 확인                                                                                                                                                       | `apps/builder/scripts/adr351-followup-live.mjs` |

문구를 보다가 찾아 같이 고친 것: 데이터 점검과 변수 목록이 패널보다 길면 스크롤되지 않던 것 (`DataTablePanel.css`), 가져오기 미리보기에서 제안이 있는 열의 칸이 밀리던 것 (`ImportPreview`).

**확인** — 되돌리기 검사 9 / 9 (바이트 복원 확인). shared 4,915 · builder 단위 12,348 통과 (판독 수리 전 코드 — 수리 뒤에는 데이터 패널 · 저장소 시험 628 만 다시 돌림). 브라우저 시험은 `previewFontSmoothing` 1건만 실패하고 이 ADR 전부터 같다. live 한국어 16 / 16 · 영어 15 / 15. 판독 1회에서 HIGH 1 (이전 판이 저장한 근거의 모양이 달라 API 행 캐시가 하나도 복원되지 않음) 을 고치고 hydrate 시험을 더했다. evaluator 는 다섯 흐름 중 넷 통과 · 하나 경미한 실패 (가져오기 칸이 유형 이름 길이만큼 어긋남) 로 답했고, 칸 폭을 같이 쓰게 고친 뒤 live D0 로 확인했다.

**evaluator 가 본 다른 문제 (이 ADR 밖 — 같은 날 따로 고침, `docs/changelog/2026-12-23-data-panel-undo-low-panel-preview-engine.md`)** — API 편집기의 URL 칸이 실행 취소를 따라오지 않아 칸을 다시 나가면 취소한 주소가 저장된다. 낮은 패널에서 가져오기 미리보기의 버튼이 잘린다. 패널 최소 폭에서 변수 표의 이름 열이 안 보인다. 계산 엔진을 받지 못하면 Preview 가 빈 채로 남는다.
