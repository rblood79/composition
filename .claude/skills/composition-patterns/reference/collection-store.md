# Collection 실행 저장소 — 행 · 조회 결과 · 미저장 변경 (ADR-325)

> 정본 결정: [ADR-325](../../../../docs/adr/completed/325-collection-runtime-store-three-layers.md) · 상세 설계 [breakdown](../../../../docs/adr/design/325-collection-runtime-store-three-layers-breakdown.md). 규칙 요약은 [data-interaction-session.md](../../../rules/data-interaction-session.md) §6 「실행 저장소 세 층」. Preview · Publish 세션 (`catalogPreviewSession.ts`) 의 행 · 편집 · 조회를 고치기 전에 읽는다.

## 1. 세 층

`packages/shared/src/catalog/runtime/collectionStore.ts` — 세션 · DOM · graph 를 모르는 모듈 (단위 테스트 `__tests__/collectionStore.test.ts`, 값은 손으로 적음).

| 층        | 무엇                                                                                                    | 쓰는 곳                                                      |
| --------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 행        | key → 서버 · Builder · 작성자가 준 행 (`StoredRow` — 값 · 그 값을 쓴 순번 `at` · 필드별 확정 편집 번호) | `accept` (응답) · `settle` (저장 판정)                       |
| 조회 결과 | 요청 하나 (`RequestKey`) 의 키 목록 · cursor · total, 목록 (`ListKey`) 은 이어 붙는 페이지들            | `accept` · `startList` · `appendPage` · `dropList`           |
| 변경      | 행 key → 고침 (필드별 처음 값 · 지금 값 · 편집 번호) · 넣기 · 지우기 · `unlinked`, 자리 편집 목록       | `update` · `insert` · `remove` · `move` · `discard` · `link` |

보이는 행 = `overlayRows(store, store.listRows(list), shape)` — 세션의 `shownRows` 한 곳 (정적 게이트 `adr325OneRead.static.test.ts`). 변경이 없으면 응답 배열 그대로 (계산 필드 셀 캐시가 행 객체로 기억한다).

## 2. 세션의 목록

| 목록                        | key                               | 언제                                                                                        |
| --------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------- |
| 작성 행 · Builder API 행    | `authored` · `builder`            | 자기 조회가 없을 때 (`sourceList` — Builder 가 같은 글자를 다시 보내면 새 응답이 아니다)    |
| collection 자기 조회        | `main ␀ <첫 요청 key>`            | `reload` 가 시작, `loadMore` 가 잇는다 (`mainLists`)                                        |
| 쪽 목록                     | `unit ␀ <목록 노드> ␀ <요청 key>` | `loadPageUnit` (`CatalogPageUnit.list`)                                                     |
| 고정 행 · 펼친 묶음 끝 단계 | `answer ␀ pins … · group …`       | `syncPinnedRows` · `syncGroupRows` (묶음의 중간 단계 · 합계 행은 행이 아니라 값으로 든다)   |
| 보기마다                    | `view ␀ <보기 key>`               | `syncViewLists` — 조건이 여럿 (보기 없는 바인딩 포함) 이고 전체가 여기 없을 때 (Decision 6) |

`itemSources(loaded?, served?)` 가 목록을 골라 `CollectionDataSource` 로 바꾼다 — `catalogBoundRows` 는 그것만 읽는다.

## 3. key

- 저장소 key = collection key 필드 → `id` · `key` · `value` (`dataKeyOf`). 바인딩 `fieldMap.value` 는 컴포넌트의 항목 key 일 뿐 — 세션의 `shownIndex` 가 목록의 key ↔ 저장소 key 를 바꿔 준다 (R2 — G0 재현: 값 필드로 key 를 주는 목록의 편집이 「항목 없음」 이었다).
- key 없는 행: 작성 행은 `row-N` (collection 안 자리), 원격 행은 `<요청 key> ␂ <세대> ␂ <자리>` — 그 응답 안에서만 뜻이 있다. 같은 요청을 다시 받으면 (세대 +1) 그 행과 변경이 함께 지워진다 (사용자 결정 1). Data 패널이 key 필드 없는 API 표에 알린다 (`DataTableEditor` `editorNoKey`).
- 다른 목록에만 있는 행 (쪽 목록 2 쪽 · 고정 행) 도 key 로 고친다 (`knownRow`).
- 「서버가 아는 key 인가」 (`isServerKey`) 는 key 의 출처로 판정한다 — 저장소가 만든 자리 key (`placeKeys` 의 `row-N`, 제어 문자 `␂` ~ `␅` 가 든 응답 자리 · 중복 · 부모 아래 자리 · 넣은 행) 가 아니면 서버 key 다. **Why (2026-11-27 판독 m15)**: 글자 모양 `row-N` 으로 판정해 서버 id 가 `row-1` 인 행의 저장이 요청 0 회였다.

## 4. 조회가 올 때 · 저장 판정

- 요청은 출발 순번 (`startRequest`) 을 받는다. 결과의 키 목록은 더 이른 요청의 응답이 바꾸지 못하고, 행 값은 그 행을 마지막으로 쓴 순번보다 늦게 출발한 요청 · 저장 판정만 바꾼다. 확정한 지우기는 흔적 (`row: null`) 을 남기고, 먼저 출발한 요청이 모두 끝나면 지운다 (`endRequest` → `sweepTraces`).
- 저장: 규칙이 `callEndpoint` 를 보내면 `DispatchDeps.beginSave(seqs)` 가 그 편집 번호의 변경을 `SendTicket` 으로 찍고, 응답이 오면 전부 확정 (실패면 전부 거절). 판정 표 · 확정 순서 (`5` · `8` 이 뒤집혀 와도 `8`) 는 breakdown 「판정」.
- 넣기 확정 뒤 남는 변경은 「보낸 스냅샷과 다른 필드」 다 (지금 행 ↔ 서버 행의 차이가 아니다) — 서버가 바꾼 key · 다듬은 값은 편집이 아니다. `link` 는 대상 행의 변경과 필드별로 합친다 (같은 필드는 나중 편집 · 어느 쪽이든 지우기면 지우기). **Why (2026-11-27 판독 h10 · h11)**: `draft-42` → `u4` 뒤 다음 PATCH 본문에 `id: draft-42` 가 들어갔고, 연결이 대상 행의 메모 편집을 지웠다.
- 서버가 받은 보기의 목록 (`served`): 고친 행은 다시 조회할 때까지 제자리, 넣은 행은 그 보기의 조건 (`catalogRowMatchesQuery` — 평가기 하나) 에 맞을 때만 끝에, 옮기기는 적용하지 않는다 (사용자 결정 3). 여기서 거르는 목록 (로컬) 은 보이는 행 위에서 다시 계산한다.

## 5. 완전성 · 보기마다 요청

- 「끝까지 모았다」 (`answerComplete`): 전체 수가 있으면 모은 수 ≥ 전체 수. 없으면 다음 페이지를 알려 주는 선언 (`responseMapping.cursorPath` · suffix 형식의 `pageSize`) 이 있고 마지막 응답에 다음이 없을 때만. `{{ cursor }}` 를 읽기만 하는 endpoint 는 선언이 아니다 — 서버가 기본 크기로 잘라 줄 수 있다.
- `wholeComplete`: collection 자기 조회가 보기 없이 (`viewlessLoads`) 끝까지 모였을 때만 — 그때 보기들은 요청 없이 여기서 돈다. 자기 조회가 진행 중이면 보기 요청을 미룬다 (그 조회가 끝나며 다시 판정).
- 보기마다 요청은 동시 6 (`viewRequests`), 같은 요청 key 는 다시 보내지 않는다 (`reload` — 규칙 · 주기 조회 — 는 보기 목록도 다시 받는다), 보기의 「더 보기」 는 그 보기의 다음 페이지 (`loadMoreView`).
- 보기 없는 바인딩도 조건 하나다 (`bindingViews` 의 `plain`): 보기 있는 목록 하나와 보기 없는 목록이 같이 있으면 자기 조회는 거르지 않고, 보기 목록이 따로 요청한다. **Why (2026-11-27 G5 live)**: 보기 없는 바인딩을 세지 않아 보기 하나가 「유일한 보기」 로 자기 조회에 실렸고, 보기 없는 Table 이 그 보기 (female) 의 행만 보였다 (HEAD 부터의 결함). 다시 불러오기는 같은 요청 key 의 보기 목록을 건너뛰어 서버의 새 값이 보기 목록에 오지 않았다.
- 요청 key 는 fetch 하는 값에서 한 번 만든다 (`endpointRequestKey` — 주소 cursor 를 그대로 따라간 다음 페이지는 그 주소). 「같은 요청」 판정 (`loadedUrls`) 도 이 key.

## 6. 수명

`sweepStores` (`loadRouted` 마다): 없어진 collection 의 저장소, 없어진 쪽 목록 · Table 의 목록을 지운다. 목록이 지워지면 다른 목록에 없고 변경 · 보낸 변경이 없는 행도 지운다 (`dropResult`).

- 같은 요청의 새 응답 (`accept`) 도 지난 응답에만 있던 행을 지운다 — 다른 결과 · 변경 · 전송이 붙든 행과 확정한 지우기의 흔적은 남긴다. **Why (2026-11-27 판독 m12)**: 매번 다른 행을 주는 주기 조회 100 회 뒤 저장소에 100 행이 남았다.
- 조회 결과의 `revision` 은 저장소 하나의 순번에서 낸다 (결과마다 1 부터 세지 않는다) — 세션의 화면 캐시 (`shownCache`) 가 목록 key + revision 으로 행을 기억한다. 세션은 목록을 지울 때 `dropStoreList` 로 그 캐시도 지운다. **Why (2026-11-27 판독 h9)**: 검색 a → b → a 에서 a 의 결과를 지웠다 다시 받으면 revision 이 다시 1 이라, 서버의 새 값이 왔는데 화면은 처음 a 의 행이었다.

## 7. Why (규칙 문서에서 옮김)

- **serializer 를 `collections` barrel 로 내보내지 않는다 (ADR-284)**: barrel 로 내보내자 Preview initial 이 +3,685 B — 세션은 lazy chunk 인데 serializer 가 initial 공용 chunk 로 옮겨갔다.
- **입력 변수의 occurrence 값과 서버 응답 (ADR-294 수리, 2026-10-31)**: 중첩 role override 가 저장돼도 `admin` 으로 표시됐고, 기본값 `male` / instance `female` 에서 `/users?gender=male` 요청과 남성 행이 표시됐다 — 두 통합 반례와 경로별 원복 RED 로 확인했다. ADR-325 뒤로는 instance 마다 다른 보기가 각자 요청한다 (전체 불러오기 없음).
- **2026-11-26 주기 조회 건너뛰기 (지움)**: Publish 주기 조회가 편집 기록을 지워, 저장 안 된 편집이 있으면 그 주기를 건너뛰었다. 저장소는 조회가 변경을 지우지 않으므로 이 규칙이 없어졌다.

## 8. 「모아서 저장」 (ADR-324)

- 정본 결정 [ADR-324](../../../../docs/adr/completed/324-collection-manual-batch-save.md) · [breakdown](../../../../docs/adr/design/324-collection-manual-batch-save-breakdown.md). 문서는 `CollectionEntry.save` (contract 80), 켜기 · 끄기는 `catalogRuntime/collectionSaveCommand.ts` 한 명령 (규칙 지우기 · 저장 막대 · Edit marks).
- 실행: 세션 `saveChanges` → `CollectionSaver.save` — (1) 판정을 기다리는 행 (`store.sends` 의 열린 ticket) 을 먼저 다시 읽음 (「결과 확인」) → (2) 보낼 행 = 변경 중 기다림 · `unlinked` · 충돌이 아닌 것 → (3) 기준 버전 대조 (`baseRow` ↔ 지금 행) → (4) 확인 조회 연결이면 key 로 읽어 대조 → `beginSend("all", keys)` → `planSave` → `sendSaveRequest` → `judgeSaveResponse` (유실이면 `judgeRecheck`, 409 · 412 뒤 다시 읽은 행이 내 값이면 확정) → `store.settle`.
- 저장소에 더한 것: `beginSend` 의 key 고르기, 확정의 `extra` (새 버전 등 보낸 필드 밖의 서버 값), `writeServerRow` (다시 읽은 행 — 변경의 필드에 `server` 를 적는다).
- 판독 round 3 (2026-11-27) 로 더한 것: 작업별 method 표 (`document/collectionSave.ts` `CATALOG_SAVE_METHODS` — 패널 선택지 · 문서 검증 · `saveMethod` 가 같이 읽는다, 고침 연결에 DELETE 를 고를 수 없다) · 기준 버전 없는 고침 · 지우기는 보내지 않는다 (`planSave` `noVersion`) · 넣기 유실은 보낸 key 의 행이 보낸 값일 때만 확정 · 그 밖은 기다림 (`judgeRecheck`) · 확인 조회가 여러 행을 주면 그 key 의 행이 하나일 때만 그 행 (`readSavedRow` `keyFieldKey`) · 기다리는 행을 닫는 선택 `scope: "pending"` (`saveChanges` = 「다시 저장」 · `discardChanges` = 「대기 취소」 — `closePending`) · 저장 결과의 「결과 확인 필요 N건」 = 열린 전송의 행 수 · 끄기 명령이 저장 막대 · 「변경 저장」 규칙을 같이 지운다 (`catalogSaveDependents`).
- 다시 읽은 행 · `judgeRecheck` 의 행은 이미 저장 값이다 — `apply(…, stored = true)` 로 두 번 진입 변환하지 않는다.
- 대역 서버 `collections/save/saveEndpointStub.ts` (import 없음) 를 단위 Gate (`adr324Save.test.ts` — `fetch` 로) 와 live (`apps/builder/scripts/save-endpoint-stub.mjs` — Node type stripping, `/__stub/state` · `reset` · `fault`) 가 같이 쓴다.

## 참조 셀 (ADR-338)

- **참조를 따라 읽기 (ADR-338)**: 열이 가리키는 곳은 `fieldReferenceOf` (`collections/fieldReference.ts`) 하나가 답한다 (「Page」 포함 · 접두 없는 id) — `field.reference` 를 직접 읽지 않는다. 대상 행은 `viewTargetRowOf` 하나 (`reference.keyField` · 첫 행). `catalogBoundRows` 가 참조 열마다 행 **사본** 에 평면 셀 `<열>.<대상 필드>` 를 쓴다 (`referenceCells.ts` — 한 단계, 따로 들어오는 고정 행 · 서버 묶음 하위 행 · 자식 행도) 그래서 새 읽는 자리는 평면 key 만 읽으면 된다. 저장 · 편집 · 규칙의 항목 (`!item`) 은 원본 행이다. 참조 열은 자기 행의 같은 이름 값이 이기고 (빈 값도) 「Page」 는 셀이 이긴다. 같은 경로도 Table 열 메뉴 · 검색은 보이는 칸을, 보기 조건 · 필터 바는 대상 행을 읽는다 — 조건 id 로 가른다 (`view/cellReading.ts`). 저장형 토큰 `{#<참조 열 id>.#<대상 필드 id>}`. 게이트 `adr338OneReference.static` · `adr338ReferenceCells`.
- **충돌 · 빈 대상**: 대상 행이 없으면 참조 열은 행을 두고 빈 값 (`missingTargets`), 「Page」 는 행을 뺀다 (`missingPages`). 대상 collection 이 아직 오지 않았으면 셀도 셈도 없다. 세션은 그려진 목록이 참조하는 API collection 을 끝 쪽까지 불러온다 (`referenceReads` — 그 collection 의 보기 요청과 따로, 보기 없는 조회 하나).
- **파생 필드는 `id` 가 없다**: 셀의 필드는 `key` · `type` (Table 은 `path`) 만 갖는다 — 합성 id 는 원본의 임의 id 와 겹치고, 대상 필드를 전역 id 색인에 단독 등록하면 같은 id 를 가진 다른 collection 의 `{#<id>}` 가 바뀐다 (`registerFieldPath` 는 두 단계 Map).
- **행 사본의 원본 연결은 비공개 필드** (`formula/compute.ts` `computedCopyOf`): 행마다 전역 `WeakMap` 에 넣으면 10,000 행 읽기의 p95 가 GC 로 25 ~ 30 ms 가 된다 (2026-12-10 실측 → 7 ~ 9 ms).

## 상세 페이지의 항목 제목 (ADR-339)

어느 표 · 필드인지는 `catalogPageRecordOf` (`catalog/document/pageRecord.ts`) 하나가 답한다 — `PageEntry.record` 직접 읽기 금지 (`adr339OneJudge.static`). 제목 · 주소는 Breadcrumbs 의 행 사본 (`CatalogRowBinding.cells`) 에만 쓰고, 누가 어느 표를 읽는지는 `catalog/runtime/breadcrumbPageItems.ts` 가 기억한다.

## 필드 의미 정의 (ADR-341)

필드의 뜻 (선택지 · 숫자 형식 · 단위 · 집계 · 역할 · 표시 범위 · 표 제목 필드) 은 `collections/fieldMeaning.ts` 한 곳이 읽는다 (`adr341OneMeaning.static`). 행 읽기에 닿는 곳: 선택지 필드의 정렬 · 묶음 순서는 선택지 순서 (`fieldOptionSortOf` → `ViewSortKey.order` — 보기 평가기 하나), 열 필터 후보는 선택지 목록 (순서 · 라벨 · 비활성), `binding.options` 는 선택지를 행으로 하는 합성 collection (`optionRowsSource` — 비활성은 `fieldMap.disabled` 로 막힌 채 남는다). 집계 셀은 `catalogAggregateValue` · `catalogServedAggregateValue` (`aggregateCell.ts`) 하나 — 단위 상태 (`unitStateOf`) 가 단일이 아니면 수를 감추고 「Mixed units」 · 「Unit unknown」, 서버가 묶은 집계의 단위 쌍은 ADR-342 의 `unitStates` 가 올 때까지 「Unit unknown」. Chart 는 필드 규칙을 `dataFieldRules` 로 받아 `chart/fieldRules.ts` 한 곳에서 판정한다 (Canvas · DOM 공통). 가져오기 · AI · Code 보기: OpenAPI `enum` → 선택지 후보 (`schemaImport.ts` `enumOptions`), `get_collection` 의 `fieldMeaningOf`, Code 보기 선택지 연결은 문서의 선택지 배열 리터럴.

## Pages 시스템 collection (ADR-337)

다섯 규칙: 행 추가 · 삭제 · 순서 거절 · 시스템 열 이름 예약 · 시스템 칸 저장 안 함 (이름 · 경로 · 부모는 Page Settings 규칙의 `updatePage`) · 순서는 `pageIds` 하나 · 페이지 삭제가 그 행 값도 지움. 필드 타입 「Page」 (값 = 페이지 id): 지운 페이지의 행은 빼고 센다 (`missingPages`, 패널 「대상 없음」). 게이트 `adr337PagesProjection.static` · `adr337PageField`.

## 필드 의미 정의 — 보이는 자리와 값 자리 (ADR-341)

보이는 자리 (칸 · 라벨 · 범례) 만 라벨 · 형식을 쓰고 값 자리 (조건 · 정렬 키 · 저장 · 요청) 는 저장값이다. 선택지에 연결한 목록 (`binding.options`) 의 비활성 선택지는 `fieldMap.disabled` 로 막힌 채 남고 RadioGroup · CheckboxGroup 은 받지 않는다 (`OPTIONS_TYPE_UNSUPPORTED`). 집계는 필드의 제약이 요소 설정을 이긴다. 가져오기 · AI · Code 보기는 정의를 읽고 싣는다 — 정의를 읽고 쓰고 보이는 쪽은 AI 서비스를 import 하지 않는다 (`adr341NoAi.static`).

## 관계 읽기 · 파생 필드 · 한계 (ADR-343)

보기 조건 값은 `!params.<이름>` (보이는 경로) · `!row.<필드 id>` (목록을 감싸는 항목) 을 읽고, 표 연결의 「관련 항목」 은 참조 필드의 반대쪽 (`reference.inverseLabel`) 이다. 기간 (`CollectionEntry.periods` · `validAt` · `overlaps` · `withinNext`) 은 보기 평가기 하나가 세션의 시계 하나로 판정한다. 파생 필드는 `collections/derivedField.ts` `isDerivedField` 한 판정 (수식 · `rollup` · `limitPart`) 이고 셀은 읽는 순서 **참조 → 집계 (`withRollupCells`) → 한계 (`withLimitCells`) → 수식** 으로 행 사본에 쓰인다 — 저장 · 가져오기 · 내보내기 · 편집 대상이 아니다. 집계가 참조를 건넌 값의 합 · 평균 · 중앙값은 비우고, 필드끼리 읽는 순환은 (컬렉션, 필드 id) 그래프 하나로 거절한다 (`DERIVED_CYCLE`). 한계 (`limit` · `limitPart`) 의 등급 · 사용률 · 잔여는 `limitLevel.ts` 한 곳이 정하고 Meter · ProgressBar 는 `limitElements.ts` 로 같은 읽기를 쓴다 (노드가 직접 쓴 값이 이김). API 가 채운 컬렉션의 계산 값은 열 머리글에 「참고」 표지가 붙는다 (`referenceMark: false` 로 끔). API 표의 반복 행 관련 목록은 바깥 행들의 key 를 `oneOf` 한 요청으로 묶고 (`rowBatch.ts`, 조각 하나라도 실패하면 값 없음) 못 싣는 형식은 전체 불러오기로 돌아간다.
