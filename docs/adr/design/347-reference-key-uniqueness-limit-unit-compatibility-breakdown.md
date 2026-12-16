# ADR-347 design breakdown — 참조 대상 key 의 고유성과 한계 비교의 단위 호환

> 본문: [ADR-347](../completed/347-reference-key-uniqueness-limit-unit-compatibility.md). 이 문서는 구현 단위 · 파일 · 목록을 든다. 결정은 본문에 있다.
> 조사 기준: 2026-12-15, HEAD `c50e0b3a4d`. 경로는 `packages/shared/src/` 기준 (다른 패키지는 전체 경로). 줄 번호는 Phase 0 에서 다시 맞춘다.

## 1. 범위와 fork 점검

- fork 4 질문의 답은 본문 Status 절에 있다 (사용자가 이번 요청으로 지시한 작성 — 2번 묶음 하나).
- 넣는 것: 대상 행 찾기의 결과 종류 · 모호한 key 의 정방향 · 역방향 같은 답 · 피커의 선언 key 기본값과 파생 필드 제외 · `reference.keyField` 검증 · 진단 한 줄 · 단위 출처 함수 · 한계의 단위 짝 판정 (저작 거절 · 행 「확인 불가」).
- 넣지 않는 것: 단위 환산 · 단위 어휘 · 관련 행 집계의 결과 단위 · 서버 고유 보장 선언 · `binding.key` · 3번 항목 (계층 순환 · 필터 범위 · 기준일).

## 2. 읽는 자리 목록 (Phase 0 에서 freeze)

### 2.1 정방향 — 대상 행 하나를 찾는 자리

| #   | 자리                                                                         | 지금                                    | 바꾸는 것                                                               |
| --- | ---------------------------------------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------- |
| F1  | `collections/view/evaluate.ts:320-340` `keyIndex`                            | 첫 행 (`!index.has`)                    | 같은 key 를 다시 만나면 「여럿」 표시 — 색인 하나에 행 또는 표식        |
| F2  | `evaluate.ts:375-392` `viewTargetRowOf`                                      | 행 또는 `undefined`                     | `viewTargetMatch` (결과 종류 넷) 로 대체 · 옛 이름은 지운다             |
| F3  | `evaluate.ts:348-372` `viewFieldOf` (보기 경로)                              | F2                                      | `ambiguous` = 대상 값 없음                                              |
| F4  | `collections/referenceCells.ts:186-307` `withReferenceCells`                 | F2 · `missingTargets` 수                | `ambiguous` = 셀 빈 값 · `ambiguousTargets` 수 (key 목록 앞 몇 개)      |
| F5  | `interactions/valueRef.ts:126-150` `readItemPath` (규칙 값)                  | F2                                      | `ambiguous` = Do 거절 사유                                              |
| F6  | `collections/limitCells.ts:172-187` 참조 단계                                | F2 · `LIMIT_TARGET_GONE`                | `ambiguous` = 새 사유 (`LIMIT_TARGET_AMBIGUOUS`) · 등급 「확인 불가」   |
| F7  | `collections/rowDisplay.ts:89-136`                                           | 참조 셀을 읽음                          | 빈 셀이면 key 글자 (지금 `missing` 과 같은 길)                          |
| F8  | `codeView/generate.ts:2246` · `:3969` (경로 읽기 · page 기록)                | `rows.find(… === …)`                    | 실행과 같은 판정 helper 를 내보낸다 (`String()` 비교 · 하나일 때만)     |
| F9  | `apps/builder/src/builder/panels/datatable/grid/DataGrid.runtime.ts:117-153` | 첫 행 (`referenceNameOf`)               | F2 를 부른다 · 「모호」 표시                                            |
| F10 | `apps/builder/src/builder/panels/datatable/grid/FieldValueInput.tsx:347-369` | `field.reference` 직접 · mock 만 · `""` | `fieldReferenceOf` 로 · `""` 건너뜀 · 같은 key 의 행을 모두 보이고 표시 |

같은 판정을 쓰지 않는 자리 (범위 밖 — 이유): `catalogPreviewSession.ts:1559-1636` `itemsByKeys` · `dataBinding.ts:929-955` breadcrumbs `rowsOfKeys` — 참조 key 가 아니라 collection 자신의 항목 key 를 찾는다. 저장소가 같은 key 를 접미사로 갈라 두므로 (`collectionStore.ts:253-258`) 같은 key 가 생기지 않는다. `dataBinding.ts:2428-2430` `binding.key` — 본문 Decision 1.

### 2.2 역방향 — 대상 key 로 자식을 모으는 자리

| #   | 자리                                                                                                                                                                                                  | 지금                         | 바꾸는 것                                                                                                                                                                                          |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | `collections/rollupCells.ts:177-214` (`childIndex` · 부모 조회)                                                                                                                                       | 같은 key 의 부모마다 전부    | 부모 collection 의 받은 행 전체에 만든 key 색인 (F1 — 보이는 부모 행이 아니다) 이 그 key 를 「여럿」 으로 보면 칸 비움 · 사유 수 (`rollupAmbiguousCells`). 서버가 채운 값은 그대로 (`serverFirst`) |
| R2  | `codeView/generate.ts:2678-2705` (집계)                                                                                                                                                               | `filter(=== keyField)`       | R1 과 같은 판정을 내보낸다                                                                                                                                                                         |
| R3  | 관련 목록 — 저작 `CollectionBinding.tsx:555-575` → 저장 모양 = 보기 조건 `equals` 값 `!row.<K>` (`dataBinding.ts:181-198`), 실행 = 행 감싸개의 `outerRow` (`compositionRoot.ts` ≈ 2795) → 보기 계산기 | 부모마다 전부                | `relationReadOf` 가 「관계 조건」 모양을 알아보고 바깥 행의 K 가 C 색인에서 `ambiguous` 면 빈 목록 + 표시 (사용자 결정 2). 모양이 다른 일반 조건은 그대로                                          |
| R4  | 참조하는 행 수 — 저작 `viewAuthoring.ts:2318-2380` → 저장 모양 = 참조 열 묶기 + 개수 보기 + key 연결 `{K}`, 실행 = `catalogBindingKey` (`compositionRoot.ts` ≈ 2851) → `dataBinding.ts:2428-2430`     | 같은 key 의 부모마다 같은 수 | `relationReadOf` 가 「관계 개수」 모양을 알아보고 같은 판정 — `binding.key` 의 일반 동작은 그대로                                                                                                  |
| R5  | `collections/view/rowBatch.ts:45-75`                                                                                                                                                                  | key 별 묶음                  | 반복 행의 관련 목록 · 집계 묶음 요청 — R1 · R3 의 답을 그대로 쓴다                                                                                                                                 |

### 2.3 단위

| #   | 자리                                                                                           | 바꾸는 것                                                                                                                                                                                            |
| --- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1  | `collections/fieldMeaning.ts` (새 `fieldUnitSource` · `sameUnit` · Intl id → 기호 고정 대응표) | 단위 출처 셋 (`fixed` · `paired` · `none`) — 명시한 `unit` · `numberFormat` 이 먼저 (파생 필드 포함), 선언이 없을 때만 `none` · 같음 규칙 (사용자 결정 3) — 기호를 실행 환경의 Intl 에서 읽지 않는다 |
| U2  | `collections/derivedField.ts:165-297` `limitAndGraphProblem`                                   | 고정 · 고정 충돌 = `LIMIT_UNIT_MISMATCH` (참조 한 단계 대상의 단위 포함) · `REFERENCE_KEY_FIELD`                                                                                                     |
| U3  | `catalog/document/graph.ts:213-239` `validateDerivedFields`                                    | 실행 조건에 「참조 열이 있다」 를 더한다 (Decision 3 검증)                                                                                                                                           |
| U4  | `collections/limitCells.ts:156-210` `limitReaderOf`                                            | 행마다 단위 칸을 같이 읽어 짝 판정 → `LIMIT_UNIT_ROW` 사유 · 「확인 불가」. 고정 · 고정 충돌도 여기서 낸다 (저작 검증을 지나지 않은 문서)                                                            |
| U5  | `collections/limitLevel.ts:74-132` `limitOutcome`                                              | 단위 사유를 받으면 등급 「확인 불가」 · 잔여 · 사용률 빈 값 (343 결정 8 의 길)                                                                                                                       |
| U6  | `apps/builder/src/builder/panels/datatable/grid/fieldLimit.ts:36-61`                           | 후보에서 고정 단위 충돌을 빼고 이유를 낸다                                                                                                                                                           |
| U7  | `apps/builder/src/builder/panels/datatable/grid/FieldLimitSection.tsx`                         | 고른 한계의 단위를 값 옆에 보이고 충돌 사유 (`slot="description"`)                                                                                                                                   |
| U8  | `codeView/generate.ts:2590-2618` · `:2817-2828` (`limitOf`)                                    | 행 단위 짝 판정을 내보낸다                                                                                                                                                                           |

## 3. Phase

### Phase 0 — 목록 freeze · 변경 전 기준선

- §2 표의 줄 번호를 HEAD 로 맞추고 grep 으로 목록을 닫는다 (`viewTargetRowOf` · `keyIndex` · `childIndex` · `.find(` 가 있는 shared `collections` · `codeView` · builder `datatable`).
- 변경 전 기준선 테스트 (지금 결과를 단언 — 결정 변경으로 Phase 1 에서 뒤집힌다): 같은 `code` 의 창고 둘 + 입고 셋 → 참조 셀 W1 · W1, 집계 W1 = W2 = 5, 한계 kg 대 L → 정상. 점검 문서의 `probe.mjs` 입력을 옮긴다.
- 고칠 테스트 목록 (회귀 아님 — 결정 변경): `catalog/runtime/__tests__/adr338ReferenceCells.test.ts:127` 「the first of equal keys」 (TEAMS fixture `code: "a"` 둘 — `:46-51`). 다른 fixture 가 같은 key 를 우연히 쓰는지 Phase 0 에서 찾는다.
- bench 기준값: `adr338ReferenceCells.bench.test.ts` · `adr343Rollup.bench.test.ts` (G2).

### Phase 1 — 대상 행 찾기 (F1 ~ F7 · F9 · F10)

- `viewTargetMatch` 와 색인 표식. `viewTargetRowOf` 호출부를 모두 바꾼다.
- 정적 게이트 (G1): shared `collections` · `interactions` · builder `datatable` 에서 참조 대상의 key 색인을 직접 만드는 코드 (`new Map` + `reference.keyField` · `.find(` + 참조 key) 를 막는다 — 허용 목록 = `evaluate.ts` 한 곳.
- 단위 테스트: 결과 종류 넷 · `partial` 대상에서 하나 / 둘 / 없음 · 빈 key · 숫자와 글자 key (`1` = `"1"`) · 보기가 같은 key 의 두 행 중 하나를 숨긴 표 (정방향 · 역방향 같은 답).

### Phase 2 — 역방향 · Code 보기 · 진단 (R1 ~ R5 · F8 · Decision 4)

- 집계 · 관련 목록 · 참조하는 행 수 · 행 묶음이 부모 key 의 「여럿」 표식을 읽는다. 관련 목록 · 참조하는 행 수는 새 저작 명령이 아니라 **저장 모양** (`relationReadOf`) 으로 판정한다 — 기존 저작 경로로 만든 문서 fixture 를 편집 없이 읽어 단언한다.
- Code 보기: 판정 helper 하나를 내보내고 경로 읽기 · 집계 · 한계가 그것을 부른다. 실행과 내보낸 코드의 값 대조 테스트 (`adr343CodeView.test.tsx` 모양).
- 진단: `catalogBoundRows` 가 `ambiguousTargets` 를 싣고 `CollectionBinding.tsx` 의 「대상 없음」 안내 옆에 보인다. Data 패널의 key 칸 상태 (`normalizeRows` 의 `keyEmpty` · `keyDuplicate`).
- G1 · G2.

### Phase 3 — 피커 · 검증 · 단위 (Decision 3 · 5 · 6)

- 피커: 선언 key 기본값 · 파생 필드와 참조 열 제외 · 후보 표시. OpenAPI 가져오기의 `x-composition-key`.
- 검증: `REFERENCE_KEY_FIELD` · `LIMIT_UNIT_MISMATCH` (U2 · U3). 거절 안내 문구 (`operationNotice`).
- 단위: U1 · U4 ~ U8. 판정표 (본문 Decision 6) 의 아홉 칸을 단위 테스트로 하나씩. 고정 · 고정 충돌은 저작 검증 없이 schema 를 직접 넣은 실행 경로에서도 「확인 불가」. 단위를 적은 집계 · 계산 필드는 그 단위로 비교.
- G3.

### Phase 4 — live · 문서

- G4 live 시나리오 셋 (본문 Gates). Canvas · Preview 대칭 (같은 행 읽기).
- 338 · 343 본문에 이 ADR 을 가리키는 한 줄. `pnpm docs:stale-symbols`. CHANGELOG 조각 (`docs/changelog/`).

## 4. 사용자 결정이 닿는 Phase

7건 모두 권장안으로 확정됐다 (2026-12-15 사용자 답 「권장안대로」 — 본문 「사용자 결정 7 건」 표). Phase 에서 다시 묻지 않는다.

| 결정 | Phase | 닿는 자리        |
| :--: | :---: | ---------------- |
|  1   |   1   | F2 · F4 · 기준선 |
|  2   |   2   | R3 · R4          |
|  3   |   3   | U1               |
|  4   |   3   | U1 · U4 판정표   |
|  5   |   1   | F2 (`partial`)   |
|  6   |   3   | U2 · U3          |
|  7   |   3   | U2 · U3          |

## 5. 기록

### Phase 0 — 닫힘 (2026-12-16, worktree `adr-347` · HEAD `0df58bf735`)

- **목록 재대조 (G0)**: 줄 번호는 HEAD 로 다시 맞췄다 — `evaluate.ts` `keyIndex` 322 · `viewFieldOf` 348 · `viewTargetRowOf` 380, `referenceCells.ts:198` · `limitCells.ts:182` · `catalogPreviewSession.ts:1585`. 목록에 **없던 자리 하나를 더한다**: `catalogPreviewSession.ts` `itemReferences` (1569 ~ 1594) — F5 의 `rowOf` 를 실제로 만드는 곳이다 (`valueRef.ts` 는 받아 쓴다). `itemsByKeys` · `shownIndex` (collection 자신의 항목 key) 는 다른 함수라 범위 밖 그대로. `codeView/generate.ts:3969` (page 기록 제목) 은 collection 자신의 key 를 `params` 로 찾는 것이라 범위 밖으로 옮긴다 (참조 key 가 아니다 — `itemsByKeys` 와 같은 이유). Code 보기의 참조 자리는 `:2246` (경로 읽기 — F8) · `:2678 ~ 2705` (집계 — R2) 둘.
- **R1 의 부모 행**: `withRollupCells(rows, …)` 는 두 길로 불린다 — 그 collection 자신의 행 전체 (`rollupRowsReader` 의 `snapshot.data` · `evaluate.ts` 의 `derive` = 대상의 받은 행 전체) 와 따로 온 행 (서버의 고정 행 · 묶음 행). 따로 온 행에는 형제 부모가 없으므로 모호 판정은 `rows` 가 아니라 collection 의 받은 행 전체로 한다 (Phase 2).
- **변경 전 기준선** (`catalog/runtime/__tests__/adr347Baseline.test.ts`): 같은 code `A` 의 창고 둘 · 입고 셋 → 참조 칸 North ×3 · 집계 5 · 5 · 한계 잔여 99 · 98 · 98 (참조 대상의 첫 행의 용량) — 세 단언 모두 통과로 기록한 뒤 Phase 1 에서 뒤집었다.
- **G2 bench 기준값** (Apple M4 Pro · node 24.22.1 · 같은 기기 3 회, 원본 JSON `.agent/runs/adr-347-phase0/`): 338 참조 셀 10,000 행 · 343 집계 — Phase 2 끝에 같은 조건으로 비교한다.

### Phase 1 — 닫힘 (2026-12-16 — 구현 판독 Round 3 · 수리 검증 Round 4 HIGH 0)

- `viewTargetMatch` (`evaluate.ts`) — 결과 종류 넷 (`row` · `missing` · `pending` · `ambiguous`). 색인은 key 를 두 번째 만나면 「여럿」 (행 수) 을 들고, match 객체는 색인을 만들 때 만든다 (조회는 할당 없음). `viewTargetRowOf` 는 지웠다.
- 읽는 자리: 보기 경로 F3 (모호 = 대상 값 없음) · 참조 칸 F4 (빈 칸 · `ambiguousTargets` · `ambiguousKeys` 처음 5 개) · 규칙 값 F5 (`itemReferences` → `matchOf`, `valueRef` 가 「여러 행이 가진 key: A」 로 Do 를 멈춘다) · 한계 F6 (`LIMIT_TARGET_AMBIGUOUS` → 등급 「확인 불가」 · 사유 `ambiguous`) · 행 제목 F7 (빈 칸 → key 글자 — 코드 변경 없음, `fieldMeaning.ts` 의 빈 제목 규칙) · Data 격자 F9 (`referenceNameOf` → 「모호」 표시) · 값 피커 F10 (`fieldReferenceOf` · 받은 행 전체 · 빈 key 건너뜀 · 같은 key 의 행을 모두 보이고 「모호 · N」).
- 정적 게이트 G1 (`collections/view/__tests__/adr347OneTargetIndex.static.test.ts`): `reference.keyField` 를 읽는 파일 14 개를 셋으로 분류 (규칙을 부름 5 · schema 만 7 · 예외 2 — 값 피커 · Code 보기), 색인 (`keyIndexes`) 은 `evaluate.ts` 한 곳.
- 고친 테스트 (R5 — 회귀 아님, 결정 변경): `adr338ReferenceCells.test.ts` 의 TEAMS 가 code `a` 를 두 행에 두고 있었다 — 셋째 행을 `c` 로 바꾸고 「첫 행」 단언을 「같은 key 둘이면 없음」 으로 다시 썼다 (다른 13 건은 같은 fixture 를 읽어 함께 실패했던 것). `adr338OneReference.static.test.ts` 의 직접 읽기 목록에서 `FieldValueInput.tsx` 를 뺐다 (이제 `fieldReferenceOf` 로 읽는다).
- 검사: shared 전체 4,656 중 실패 3 은 이 변경과 무관 — `adr344HelperDefinitions` · `adr336ScheduleBaseline` · `rangeCalendarSelection.static` (fixture 에 참조 · 한계 없음, CSS · resolution · 일정 머리글). HEAD 대조는 임시 커밋이 막혀 하지 못했다. builder datatable 47 파일 통과 · 두 패키지 type-check 통과.
- 원복 RED 3 행 (`red-check.sh`, 복원 cmp 동일): a 색인이 첫 행 유지 → 8 실패 · b 한계의 모호 판정 제거 → 1 실패 (사유 `unreadable`) · c 규칙 값의 모호 판정 제거 → 1 실패.
- 사용자-가시 확인 (evaluator · live) 은 ADR 의 G4 (Phase 4) 에서 한 번에 한다 — Phase 1 · 2 · 3 의 표면을 같은 문서로 본다.

### Phase 2 — 닫힘 (2026-12-16 — 구현 판독 Round 3 · 수리 검증 Round 4 HIGH 0)

- **R1 집계**: `withRollupCells` 가 부모 key 를 `viewTargetMatch` 로 판정 — 판정하는 행은 `clock.parents` (collection 의 받은 행 전체, 기본 = `rows`). `rollupRowsReader` 가 그 collection 의 snapshot 을 넘겨 따로 온 행 (고정 · 묶음) 도 같은 답. 모호한 부모의 칸은 비우고 `rollupAmbiguousCells` 로 센다. 서버가 채운 값은 그대로 (`serverFirst`).
- **R3 관련 목록**: 저장 모양 판정 `viewRelationReadOf` (`evaluate.ts` — 참조 열 하나의 `equals` · 값 `!row.<그 참조의 key 필드>`) 를 평가기 하나 (`prepareCondition`) 에 두었다 — Canvas · Preview · Publish 가 같은 평가기를 지난다. 바깥 key 가 「모호」 면 그 조건은 어느 행도 통과시키지 않고 결과에 `ambiguous` (조건 id) 를 싣는다. 사용자가 쓴 같은 열의 일반 `equals` (리터럴 값) 는 그대로.
- **R4 참조하는 행 수**: 저장 모양 = 참조 열 하나로 묶은 보기 + key 연결 `{K}`. resolver 가 key 를 바깥 행의 필드 하나에서 읽을 때 (`bindRowValue`) 그 필드를 `keyFromRow` (`CatalogRowBinding` — 행 values 의 key, `{code}` · `{#w-code}` → `code`, 저장 안 됨 · `fieldTemplateRowKey`) 로 넘기고, `catalogBoundRows` 의 `relationCountAmbiguous` 가 그 필드 = 묶은 참조의 key 필드 + 모호한 key 면 빈 값 (2026-12-16 정리 — 처음에는 key 글자 `keyTemplate` 을 실어 모양을 다시 대조했다). 리터럴 key 연결은 그대로 (`adr347Baseline` 「generic key link」).
- **R5 행 묶음 · 서버가 답한 관련 목록 (구현 마무리 중 고침)**: 처음에는 「서버 답은 서버 값이 먼저」 로 판정하지 않았다 — 그 규칙은 서버가 부모 행에 채운 값의 것이고, 「engine = A 인 자식」 목록을 어느 부모에 줄지는 여기서 정한다 (Decision 2 의 뜻 그대로). 그래서 `catalogBoundRows` 가 서버 답을 받기 전 (`served` 길보다 앞) 에 두 저장 모양을 판정한다 (`relationListAmbiguous` · `relationCountAmbiguous`) — 묶음 요청을 가른 목록 · 행마다 따로 간 요청 모두 이 함수로 읽힌다. Preview 테스트 `adr343OneOfBatch` 「ADR-347」 2 (같은 key 의 엔진 둘 · 묶음 / 행마다 요청 → 두 목록 모두 빈 목록, e2 는 p3) · 원복 RED 1 행 (판정 한 줄을 빼면 두 테스트가 p1 p2 를 각자 보인다 — 실제로 새던 길이었다).
- **F8 · R2 Code 보기**: 경로 읽기 `targetRow(<rows>, <key>, value)?.field` (helper — 그 key 의 행이 하나일 때만), 집계 `(item, all) => keyHeldOnce(all, <key>, item.<key>) ? … : null` 과 `rows.map((item, _, all) => derived(item, <rows>Derived, all))` (집계가 받은 행 전체를 읽는다 — 파생 블록 안에서 `<rows>` 를 읽으면 그 변수가 아직 만들어지는 중이다). 거절된 집계 (`null`) 는 행을 읽지 않는다. 역변환 (`adr338Reference` 의 read-back) 통과. 기대 문자열을 고친 테스트: `adr343CodeView` 6 건 · `adr338Reference` 1 건 (결정 변경).
- **진단 (Decision 4)**: `catalogMissingTargets` 가 `ambiguous` · `ambiguousKeys` · `ambiguousRollups` 를 낸다 → Design 패널 연결 절의 안내 두 줄 (「key 가 겹치는 대상: A (2 행) …」 · 「key 가 겹쳐 집계를 비운 칸 N」). Data 패널 표 편집기 머리 안내 — 선언 key 의 빈 값 행 · 여러 행이 가진 값 수 (`collectionKeyState`, API 행이면 「받은 행 기준」).
- **G1**: 같은 key 둘 fixture 에서 참조 칸 · 집계 · 관련 목록 · 참조하는 행 수 · 한계 · 규칙 값 · Code 보기가 같은 답 — 보기가 W2 를 숨긴 경우 · 서버 값 · 편집 없이 연 저장 모양 (관련 목록 · 행 수) 포함, 모양이 다른 일반 조건 · key 연결은 결과 그대로. 정적 게이트에 `dataBinding.ts` (규칙을 부름) 를 더했다.
- 원복 RED 4 행 (복원 cmp 동일): d 집계 판정 끔 · e 관련 조건 판정 끔 · f 행 수 판정 끔 · g Code 보기 집계 helper 뺌 → 모두 실패.
- **G2 (bench)**: 첫 측정은 기기 부하 (load average 23 — 다른 세션) 로 대조군까지 2.5 ~ 6 배 느려 버렸다. 부하가 내려간 뒤 (load 3 ~ 4) 3 회씩 다시 쟀다 — 대조군 (참조 · 집계 필드 없는 같은 표) 이 기준값과 같아 (10,000 행 1.596 대 1.583 ms) 조건이 같다. 338 참조 셀 p95 중앙값 10,000 행 rows 9.464 / 9.094 = 1.04 배 · target 0.98 배 · hit 1.17 배 (0.112 대 0.096 ms), 343 집계 rows 0.98 배 · children 1.14 배 (1.913 대 1.68 ms) · hit 1.09 배 — 모두 1.2 배 이내 (Phase 3 코드 포함 상태). 원본 JSON `.agent/runs/adr-347-phase0/`.

### Phase 3 — 닫힘 (2026-12-16 — 구현 판독 Round 3 · 수리 검증 Round 4 HIGH 0)

- **U1 단위 출처** (`fieldMeaning.ts`): `fieldUnitSource` — `fixed` (`unit.text` 또는 `numberFormat` Intl 단위) · `paired` · `none`, 적어 둔 선언이 먼저 (계산 · 집계 · 한계 파생 필드 포함), 선언이 없을 때만 `none`. `INTL_UNIT_SYMBOLS` (ECMA-402 단위 46 개의 고정 기호 — `hour` → `h`, `-per-` 는 `a/b`, 표에 없는 id 는 그 id) · `sameUnit` (앞뒤 공백만 빼고 대소문자 구분) · `rowUnitOf` (행의 단위 — 짝 단위 칸이 비면 `null`). 실행 schema (`viewRunSchema`) 에 `numberFormat` 을 실었다.
- **U4 · U5 행 판정**: `limitReaderOf` 가 단계마다 그 단계를 읽은 필드 · 행의 단위를 같이 읽고 (참조 한 단계면 대상 행), 값과 다르거나 한쪽이 비면 `unitMismatch` → `limitOutcome` 이 등급 「확인 불가」 · 사유 `unit` · `units` (예 `["kg", "L"]`). 선언에 쓴 숫자 · 백분율 단계는 보지 않는다, 한쪽이 `none` 이면 보지 않는다 (사용자 결정 4). 서버 값은 그대로.
- **U2 · U3 문서 검증** (`derivedField.ts`): `REFERENCE_KEY_FIELD` (대상 schema 에 `resolveField` 로 찾고 — 접두 · id · key — 없거나 파생이면 거절, at = `<collection>.<field>.reference`) · `LIMIT_UNIT_MISMATCH` (고정 · 고정만, at = `<collection>.<field>.limit.<단계> · <값 단위> · <단계 단위>`). `validateDerivedFields` (`graph.ts`) 는 참조 열이 있는 문서에서도 돈다. 거절 안내 (`operationNotice.ts`) 는 필드와 두 단위를 싣는다 (R2).
- **U6 · U7 패널**: 한계 후보 (`limitPathOptions`) 에 고정 단위 (`fixedUnit`) · 충돌 표시 (`unitConflict`) — 충돌 후보는 목록에서 빠지고 (이미 고른 것은 남는다) 필드 칸 아래 `slot="description"` 에 「단위가 달라 고를 수 없는 필드: …」. 후보 이름 옆에 단위.
- **U8 Code 보기**: `limitOf(…, {…, units: {value, max, …}})` — 고정 단위는 글자, 짝 단위는 행의 칸 (참조 대상 칸은 `targetRow` 경로). 값이나 비교 단계에 단위가 없으면 `units` 없음.
- **피커 · 가져오기 (Decision 3)**: `referenceKeyChoices` — 파생 · 참조 필드 제외, 선언 key 먼저 (「key」 표시) · 받은 행에서 겹치는 값 수 표시 · 새 참조의 기본 = 선언 key → `id` → 첫 일반 필드. 이미 저장된 key 가 후보 밖이면 그 값을 그대로 보인다. OpenAPI · JSON Schema: 내보내기의 `x-composition-key` 를 field id 가 아니라 그 필드의 **속성 이름**으로 바꿨다 (가져오기가 열을 찾을 수 있게 — 내보내기 테스트 기대값 1 건 수정), 가져오기 (`schemaColumns` → `declaredKey`) 가 그 열을 선언 key 기본값으로 고른다.
- **G3**: `adr347LimitUnits.test.ts` 13 — 판정표 칸 (고정 · 고정 같음 / 다름, 고정 · 짝 · 짝 · 고정 행마다, `none` 짝, 숫자 · 백분율 단계, 참조 한 단계, 단위를 적은 집계 (L) 대 kg 충돌 · 적지 않은 집계 검사 없음), 문서 검증 없이 `catalogBoundRows` 로 읽은 행이 「확인 불가」 · 잔여 빈 값, 서버 등급 그대로, 문서 검증의 거절 · 통과 · key 필드 찾기 (id · `data:field:` · key 이름).
- 원복 RED 4 행 (복원 cmp 동일): h 행 단위 판정 끔 · i 문서 단위 검증 끔 · j key 필드 검증 끔 · k 집계 필드의 적은 단위 무시 → 모두 실패.
- 정적 게이트가 잡아 고친 것: `derivedField.ts` 를 G1 게이트의 「schema 만」 분류에 · 338 게이트가 잡은 `at` 글자의 `.reference.keyField` 를 `.reference` 로 · 341 게이트가 잡은 후보 속성 `unit` 을 `fixedUnit` 으로.

### Phase 4 — live · 문서 (2026-12-16)

- **G4 live** (`apps/builder/scripts/adr347-key-unit-live.mjs`, worktree Builder `localhost:5174` · Playwright Chrome · sandbox 밖 — Chrome Crashpad 가 sandbox 에서 막힌다) 6/6:
  - `g1.canvas` · `g1.preview` — 같은 code A 의 창고 둘 (North · South) · B (Bay), 입고 R1 ~ R3 → A, R4 → B: 창고 행 「North sum= n=」 · 「South sum= n=」 · 「Bay sum=4 n=1」, 입고 행 R1 ~ R3 창고 이름 빈 값 · 등급 unknown, R4 「Bay · normal」 — Canvas 와 Preview 가 같다.
  - `g1.panel` — 입고 목록의 Design 패널: 「Keys more than one row holds: A (2 rows) — 3 rows pointing at them show empty values」.
  - `g2.refused` — kg 수량의 한계를 L 필드로 옮기는 명령이 `LIMIT_UNIT_MISMATCH` (`receipts.qty.limit.max · kg · L`) 로 거절되고 문서는 그대로.
  - `g3.meter` — Tanks 의 Meter: K1 (kg 90 / kg 100) positive · K2 (행 단위 L) 「확인 불가」 = 등급 색 없음 → 노드 기본색 informative (ADR-343 결정 8 의 Meter 규칙 — 처음 스크립트의 기대값 `notice` 를 고쳤다).
  - page errors 0.
- 문서: 338 · 343 본문 Status 아래에 이 ADR 을 가리키는 한 줄 (R6). 변경 기록 조각 `docs/changelog/2026-12-16-adr-347-key-unit.md`. `pnpm docs:stale-symbols` 낡은 심볼 0 (`viewTargetRowOf` 를 인용하는 곳은 ADR 본문 · breakdown 의 역사 서술뿐).
- 게이트: `pnpm run codex:preflight` 13/13 (prettier 정리 뒤). builder 전체 unit 11,929 중 실패 7 (6 파일) · shared 전체 4,682 중 실패 3. HEAD 대조는 하지 못했다 (임시 커밋이 막혔다) — 근거는: builder 넷은 이 diff 밖 파일 (`fieldEditor.ts` · `ApiEndpointEditor.tsx` · `CatalogAccessibilitySection.tsx`) 이나 worktree 의 `node_modules` (없는 react-aria 파일) 를 가리키고, 나머지 둘 (TabPanel `flexGrow` · 스냅샷) 과 shared 셋은 fixture 에 참조 · key · 한계가 없다.
  - builder: `actionIcons.static` (`fieldEditor.ts` 의 `ArrowUpToLine`) · `domainPredicateRatchet.static` (`ApiEndpointEditor.tsx:526`) · `panelStepReading.static` (`CatalogAccessibilitySection.tsx`) · `resolveContainerStylesFallback` (TabPanel `flexGrow`) · `adr319PreviewCost` (스냅샷) · `s2C1EnumValues` (worktree 의 `node_modules/.pnpm/react-aria…/dist/private/color/useColorAreaGradient.mjs` 없음).
  - shared: `adr344HelperDefinitions` · `adr336ScheduleBaseline` · `rangeCalendarSelection.static` (fixture 에 참조 · key · 한계 없음).
- **구현 판독 (Round 3 — 독립 reviewer 에이전트)** HIGH 1 · MEDIUM 1 · LOW 3 → 둘 다 고침, **수리 검증 (Round 4) HIGH 0** — phase 닫힘 (실행자 선언, [reviews/347.md](../reviews/347.md)):
  - h1 — API 부모의 역방향 집계가 자기 목록 한 쪽으로 판정했다 → `rollupRowsReader` 의 `parents` = `table.referenceRows?.rows ?? own.data` (정방향 `viewRunReferences` 와 같은 출처). 테스트 `adr347Baseline` 「both directions read one index」.
  - m1 — 빈 바닥 · 단계도 단위를 비교했다 → 셀이 빈 단계는 비교에서 뺀다. 테스트 `adr347LimitUnits` 「a step the row leaves empty」.
  - LOW deferred 3: key 이름으로 저장된 `keyField` 는 검증을 지나고 실행에서 빈 참조 (원래 동작) · 관계 모양 판정이 바깥 행의 collection 을 보지 않음 (필드 id 가 겹칠 때만) · Code 보기 `all` 이 한 쪽만 봄.
  - 원복 RED 2 행 더 (m · n) — 전체 14 행.

### 종결 — Implemented (2026-12-16)

- main 통합 `c7c923baed` (rebase 뒤 `codex:preflight` 13/13 · shared · builder type-check 통과). 본문을 `completed/` 로 옮김 (사용자 「옮겨」).

### 종결 뒤 정리 (2026-12-16, 사용자 「건너뛴 것 -- 시작해」 · 「근본 수정안으로」)

- 동작 변경 0: 거절 안내가 검증이 실은 params 를 읽음 (오류 글자 분해 삭제) · 한계 단계가 대상 찾기의 `pending` 을 읽음 · 격자 참조 칸 답을 collections 당 한 번 · Design 패널의 집계 진단이 개수만 세는 집계는 부모 key 가 겹칠 때만 전부 읽음 (`rollupParentKeysShared`).
- 「참조하는 행 수」 판정: key 글자 대조 (`keyTemplate`) → resolver 가 기록한 출처 필드 (`keyFromRow`). 직접 적은 key · 변수 key 는 그대로 (범위 확대 아님 — 사용자 선택). 저장형 `{#id}` key 도 같은 필드로 읽힌다.
- 원복 RED 4 행 (출처 미기록 · 판정이 출처 무시 · `{#id}` 미해석 · 집계 진단 판정) 모두 실패 · 바이트 복원. live `adr347-key-unit-live.mjs` 6/6 (기대값 `Bay sum=4 kg` — 72b968e97d 부터 합계가 결과 단위를 보임, HEAD 도 같음).
