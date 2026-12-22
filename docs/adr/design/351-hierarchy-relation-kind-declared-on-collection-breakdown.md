# ADR-351 구현 breakdown — 계층 관계 종류

> 본문: [351-hierarchy-relation-kind-declared-on-collection.md](../351-hierarchy-relation-kind-declared-on-collection.md)
>
> 경로는 `packages/shared/src/` 기준이고 `B/` = `apps/builder/src/builder/` 다. 줄 번호는 2026-12-22 조사 (HEAD `2001dbc10c`) 의 것이며 Phase 0 에서 다시 맞춘다.

## 1. Phase

| Phase | 내용                                                                                                                                                            | Gate    | 상태   |
| :---: | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------ |
|   0   | 인벤토리 고정 (§2) · 행 key 출처 규칙 · Cascader 자식 유무 형 · 자기 참조 fixture · 요청 글자 기록 · 외부 사례 확인 (§8)                                        | G0      | 미착수 |
|   1   | 선언 — 저장 모양 · 검증 (commit · load) · contract +1 · 단일 읽기 (`fieldReferenceOf`) · 열 설정의 계층 선언 UI · Pages 시스템 계층 · 사용자 결정 1 · 2 · 4     | —       | 미착수 |
|   2   | 화면 — 계층 읽기 함수 하나 · 10 파일 이전 · 바인딩 검증 · `treeFields` 모양 · 연결 화면 (이름으로 고르기 · 새 계층) · 빠른 연결 · endpoint 패널 · 사용자 결정 6 | G2 · G3 | 미착수 |
|   3   | 점검 — 판정 함수 · `cycle` · 계층 필드의 `missing` · `ambiguous` · 데이터 점검 줄 · 열 설정 진단 · Tree 의 순환 안내 · 둘째 색인 통합 · 사용자 결정 3           | G1 · G4 | 미착수 |
|   4   | 부모별 API 의 「전체 읽기」 — 수준별 읽기를 shared 한 벌로 · Builder 연결                                                                                       | G5      | 미착수 |
|   5   | 하위 목록 (역방향 후보) · 가져오기 제안 · 사용자 결정 5 · 닫기                                                                                                  | G6      | 미착수 |

Phase 1 · 2 는 한 묶음으로 닫아야 문서가 열린다 — Phase 1 만 넣으면 선언은 있는데 화면이 그것을 읽지 않는 상태 (본문 대안 D) 가 된다. contract 는 Phase 2 를 닫을 때 한 번 올린다.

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
- 검증: `validation.ts:934-982` (닫힌 키 목록), 표 사이 `collections/derivedField.ts:111-251` · `catalog/document/graph.ts:219`. `validateDerivedFields` 는 지금 commit (`graph.ts:1358`) 에서만 불린다 — load 에서도 부르는지 Phase 0 에서 확인하고, 계층의 표 사이 검증은 두 길 모두에 둔다.
- 쓰기: `update_field { patch: { reference } }` (`schemas/dataChange.ts` `DataOpSchema`) → `reduceDataOps` (`B/stores/utils/dataChange.ts:852-1020`). 바인딩 쓰기 `bind_element` 도 같은 op 묶음이라 선언과 연결을 한 걸음으로 쓸 수 있다.

### 2.3 점검

- 집계 `B/panels/datatable/utils/dataCheck.ts` — 표별 순회 `:205-380`, 줄 추가 `add` `:169`, code 목록 `:24-38`, 관계 code 묶음 `RELATION_CHECK_CODES` `:41`.
- 순회 소유 `B/panels/datatable/hooks/useDataCheck.ts` (표 하나 단위로 나눔, 6 ms 예산).
- 줄의 자리 `TableLocate` (`B/panels/datatable/types/editorTypes.ts:74-86`).
- 문구: `datatable.relation.code.*` · `datatable.dataCheck.code.*` · `datatable.dataCheck.impact.*` (code 마다 하나) · `datatable.dataCheck.readStop.treeLevels`. 자리 표시가 든 문구는 `formattedMessages` 에 함수로 등록한다 (`placeholderMessages.static.test.ts`).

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
  };
}
```

검증 (code 이름은 Phase 1 에서 확정):

| 조건                                                                    | 길                    |
| ----------------------------------------------------------------------- | --------------------- |
| `hierarchy` 는 `collectionId` 가 자기 표일 때만                         | commit · load         |
| `keyField` = 그 표의 `CollectionEntry.keyField`                         | commit · load         |
| `hasChildren` 은 같은 표의 맨 위 필드 (형은 Phase 0 — §8)               | commit · load         |
| `name` 은 비지 않은 글자, `kind` 는 닫힌 목록                           | 항목 검증             |
| 바인딩 `fieldMap.parentId` 는 그 표의 계층 필드                         | commit · load         |
| `fieldMap.hasChildren` 은 받지 않는다 (Tree · Table · Gantt · Cascader) | 항목 검증             |
| Table `treeFields` 항목은 그 표의 계층 필드                             | commit · load         |
| 계층 필드 · 그 자식 유무 필드 · 선언 key 의 삭제 · 형 변경              | 쓰기 거절 + 사유 안내 |

- 계층의 관계 제약: 최소 · 최대 (부모 하나의 자식 수) 는 그대로 쓴다. `required` (모든 행에 부모) 를 계층에서 받을지는 Phase 1 에서 정한다 — 맨 위 행이 있을 수 없게 되므로 받지 않는 쪽이 기본이다.
- Pages 시스템 표: 저장하지 않고 `fieldReferenceOf` 가 페이지 필드처럼 시스템 값으로 답한다 (`pageField.ts` 와 같은 자리).

## 4. 계층 읽기 함수 (Phase 2)

- 입력: 표 (collection) · 바인딩의 부모 역할 (또는 Table 의 지금 계층). 출력: 부모 필드 key · 자식 유무 필드 key · key 필드 · 이름 · 종류. 없으면 undefined.
- 자리: `collections/` (shared) — 색인 (`dataBinding.ts`) · 요청 (`catalogTableController.ts` · `catalogPreviewSession.ts`) · 패널 · 점검이 읽는다.
- `tableFieldMap` (바인딩 역할 자리에 `treeFields` 항목을 끼우는 지금 방식) 은 이 함수의 답으로 바뀐다. 「바인딩에 부모 역할이 없으면 `treeFields` 가 동작하지 않는다」 (본문 F3) 는 그대로 둘지 Phase 2 에서 정한다 (요청 글자에 닿지 않는다).
- 정적 게이트 (G3): 역할 이름 `parentId` · `hasChildren` 을 `fieldMap` 에서 직접 읽는 소스는 이 함수의 파일뿐.

## 5. 판정과 점검 줄 (Phase 3)

- 함수: 행 목록 · 부모 필드 · key 필드 · 완전 여부 → `{ field, row, at, index?, status, code }[]` (`relationDiagnostics` 와 같은 줄 모양). `parentRowsToTree` 의 순환 계산을 이 함수로 옮기고 색인이 그것을 부른다.
- 순환의 길: 고리에 든 key 를 가장 작은 key 부터 부모 방향으로 적는다. 고리로 이어지기만 하는 행 (표식 `cyclic` 만 붙는 행) 은 줄을 따로 내지 않고 그 순환 줄의 영향 문구에 수로 적는다.
- 줄의 자리: 견본 표는 그 고리의 첫 행 (「행 보기」), API 표는 필드 (「필드 열기」) — ADR-350 의 규칙 그대로.
- 문구: `datatable.relation.code.cycle` · `datatable.dataCheck.impact.cycle` (ko-KR · en-US).
- G1 fixture (기대값은 손으로 적는다): 길이 1 (자기 자신) · 길이 2 · 길이 3 · 고리로 이어지는 꼬리 · 순환 둘 · 부모 없음 · key 중복 · 숫자 key 와 글자 key (`5` 와 `"5"`) · 일부 수신 · 미수신 · 행 순서 뒤집기.

## 6. 부모별 API 의 전체 읽기 (Phase 4)

- 지금: `readEndpointWhole` (`collections/wholeRead.ts:142-166`) 이 `endpointAnswersByParent` 면 요청 없이 `treeLevels`.
- 옮길 절차: Preview 세션의 전량 로드 (`catalogPreviewSession.ts:4263-4287` 주변 — 모든 단계 한 번에 · 수준별 + 행 수 대조 · 거절 사유) 와 판정 `catalogTreeLoad` (`tableStateQuery.ts:618`).
- Builder 쪽: `createReadAllEndpointAction` (`B/stores/utils/dataActions.ts:960`) 이 표의 계층을 §4 의 함수로 읽어 넘긴다. 완전 여부의 근거 (`basis`) 에 계층 선언을 넣는다 — 계층을 고치면 완전 표시가 무효가 된다.
- 사유 문구: 기존 `readStop.*` 에 계층 사유를 더한다.

## 7. 파일 (추정 — Phase 0 에서 다시 센다)

| 구분        | 경로                                                                                                                                                                                                                          |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 선언 · 검증 | `catalog/document/types.ts` · `validation.ts` · `graph.ts` · `schemas/dataChange.ts` · `collections/fieldReference.ts` · `derivedField.ts` · `pageField.ts`                                                                   |
| 계층 읽기   | `collections/` 새 모듈 1 · §2.1 의 10 파일 · `tableState.ts` · `Table.binding.ts`                                                                                                                                             |
| 판정        | `collections/` 새 모듈 1 · `resolveCollectionItems.ts` · `collectionStore.ts` · `relationConstraints.ts`                                                                                                                      |
| 전체 읽기   | `collections/wholeRead.ts` · `catalogPreviewSession.ts` · `tableStateQuery.ts` · `B/stores/utils/dataActions.ts`                                                                                                              |
| 패널        | `ColumnEditorPopover.tsx` · `CollectionBinding.tsx` · `TreeFieldsChoice.tsx` · `QueryFormatSection.tsx` · `presetQuickConnectRoles.ts` · `dataCheck.ts` · `DataCheckView.tsx` · `relatedCollections.ts` · `ImportPreview.tsx` |
| 문구 · 기록 | `i18n/messages/ko-KR.ts` · `en-US.ts` · `docs/changelog/` 조각                                                                                                                                                                |

추정 변경 ≈ 35 파일 + 새 모듈 2 + 시험. 1.5 배를 넘으면 이 절과 완료 보고에 적는다.

## 8. Phase 0 확인 항목

1. **행 key 의 출처** — 화면의 행 key (`getItemKey`: 바인딩 `value` 역할 → `id` · `key` · `value`) 와 표의 선언 key 가 다른 조합이 지금 문서에서 가능한지, 요청의 `childrenOf.keyField` 는 어디서 오는지 대조한다. 규칙 후보: 계층을 그리는 화면은 선언 key 를 행 key 로 읽는다 / 다르면 계층을 그리지 않고 사유를 보인다. 요청 글자 (HC2) 에 닿으면 본문 Decision 1 에 적고 리뷰에 올린다.
2. **Cascader 의 자식 유무** 가 boolean 아닌 열을 받는 사유 (ADR-322) 와 선언의 필드 형.
3. **자기 참조 fixture** — 정방향 한 걸음 읽기 (`referenceCells.ts:87-95`) · 집계 그래프 (`DERIVED_CYCLE`) · 참조 칸 편집기 · 열 설정의 대상 목록이 자기 표에서 맞게 도는지.
4. **계산 필드의 계층** — 계산 필드에 `reference` 를 붙인 문서가 검증 · 색인 · 칸 표시를 지나는지 (ADR-342 Decision 8 의 코드 접두사 계층).
5. **요청 글자 기록** — ADR-342 의 가짜 서버 시험에서 지금 코드가 내는 요청 글자 순서를 fixture 로 남긴다 (G2 의 대조군).
6. **EventCalendar · Timeline · Code 보기** 가 부모 역할을 실제로 쓰는지 (`eventCalendarLocal.ts:202` · `codeView/generate.ts`).
7. **외부 사례** — Dataverse 의 계층 관계 · Salesforce 의 계층형 lookup 문서를 열어 본문 「외부 패턴」 의 미확인 줄을 고치거나 지운다.
8. **contract 번호** — 착수 시점의 `LIBRARY_CONTRACT_VERSION` 과 origin/main 의 병렬 변경을 확인한다.

## 9. 기록

(Phase 를 닫을 때 적는다)
