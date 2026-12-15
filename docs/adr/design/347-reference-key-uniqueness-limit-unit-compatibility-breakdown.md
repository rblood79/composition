# ADR-347 design breakdown — 참조 대상 key 의 고유성과 한계 비교의 단위 호환

> 본문: [ADR-347](../347-reference-key-uniqueness-limit-unit-compatibility.md). 이 문서는 구현 단위 · 파일 · 목록을 든다. 결정은 본문에 있다.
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

(execute-adr 가 Phase 마다 결과를 적는다)
