---
description: 편집 상태 (catalog runtime 문서 · 명령 · 히스토리 · 저장 · 선택) 공통 규칙 작업 시 적용 — 주제별 항목은 state-management-components · -panel-input · -stores.md
paths:
  - "**/stores/*.ts*"
  - "**/stores/utils/*.ts*"
  - "apps/builder/src/builder/catalogRuntime/*.ts*"
  - "packages/shared/src/catalog/runtime/*.ts*"
  - "packages/shared/src/catalog/document/*.ts*"
  - "packages/shared/src/catalog/document/generated/*.ts*"
  - "packages/shared/src/catalog/resolution/*.ts*"
  - "packages/shared/src/catalog/transactions/*.ts*"
  - "packages/shared/src/catalog/commands/*.ts*"
---

# 상태 관리 규칙

> 항목에서 뺀 사건 · 실측 기록 (Why) 일부는 [rule-why/state-management.md](../skills/composition-patterns/reference/rule-why/state-management.md) 에 있다 — 같은 증상을 디버깅하거나 규칙을 바꿀 때 읽는다.

- 복원한 필터 트리 안에서 새 규칙 ID의 고유성을 확인한다.
- 일반 Property에는 RAC context `slot` 선택·해제를 노출하지 않는다. 역할 이름·미지정·명시 해제의 문서·Code 계약과 자식 추가용 Slot은 보존한다. 두 Slot 계약을 함께 지우면 Items 삽입이나 기존 역할 연결까지 사라진다 (`propertyRacSlotVisibility.test.tsx`).
- catalog의 Slot 제공자·소비자 및 상태 수신 등록은 실제 RAC context와 함께 갱신한다.
- 상속·Slot은 binding, 원본의 내부 controller, Property, 실제 context 소비를 함께 검증한다. DOM Slot 해석은 작성된 역할값과 분리한다. 역할값을 덮으면 숨겨야 할 necessity-label이 Preview에 나타난다 (`existingComponentContracts.test.tsx`).

- RAC 선택 wrapper의 자동 선택은 부모 slot까지 합쳐진 실제 그룹 상태를 읽고 시작한다. context 병합 전 기본값으로 상속을 차단하지 않는다 (`segmentedControlInheritance.browser.test.ts`).

- 필드 `value` 편집에는 일반 Text의 개행용 `white-space` 자동 승격을 적용하지 않는다. 값의 개행은 owner에 저장하고 필드의 표시 계약을 유지한다.

- Input의 편집 값과 표시 값은 같은 가장 가까운 field owner를 해석한다. 빈 값도 편집 채널을 유지하고 쓰기는 owner prop의 기존 명령 경로를 사용한다. 자식 value override 를 쓰면 RAC owner context 와 저장 값이 갈라지므로 표시와 편집의 owner 탐색을 공유한다.

- Collection의 RAC 선택 값은 키 배열과 `"all"` sentinel을 끝까지 구분하며, 재마운트 key도 값의 구조를 보존한다. 문자열 `"all"`과 항목 키 배열 `["all"]`, 쉼표를 포함한 항목 키도 같은 key로 합치지 않는다.

- Code에서 인접 변수의 기본값을 함께 바꿀 때 기존 이름이 남은 선언은 기존 변수 ID에 반영한다. native union의 타입·기본값은 생성·역편집에서도 그대로 보존한다.

> **2026-10-04 Publish 후속**: Preview/Publish 실행 세션·DOM·상태·테마의 공용 구현은 `packages/shared/src/catalog/runtime`이다. Publish는 검증한 catalog 파일에서 독립 세션을 만들고 Builder store를 import하지 않는다. Builder iframe 동기화는 origin/source를 검증하는 기존 postMessage 경계를 유지한다. Builder `catalogRuntime/` 에서 shared `runtime/` 과 이름이 같은 파일 (`controller.ts` · `compositionRoot.ts` · `storage.ts` …) 은 재수출이고 구현은 shared 쪽이다.

> Builder 의 문서 · 선택 · 히스토리 · 저장은 **catalog runtime** (`apps/builder/src/builder/catalogRuntime/**` + `packages/shared/src/catalog/**`) 이 갖는다. 옛 Zustand canonical store 와 그 규칙의 대상 파일은 ADR-248 Phase 4 (`0b0eaea28`) 에서 삭제됐고, 옛 규칙 본문은 git 이력에 있다.
>
> 공식 결정: [ADR-248](../../docs/adr/completed/248-unified-catalog-document.md). `composition-patterns` skill 문서가 이 문서와 충돌하면 이 문서가 우선 (skill 의 `zustand-*` 규칙은 남은 UI store 한정).

- **선택 · 펼침은 그룹이 저장한다 (ADR-308, 2026-11-12)**: 그룹의 `selectedKey(s)` · `value` · `expandedKeys` (Design 패널은 `defaultSelectedKey(s)` · `value` · `expandedKeys` 에 쓴다) 가 정본이고 항목은 key (`id`, Radio · Checkbox 는 `value`) 만 갖는다. Canvas · DOM · dispatcher 는 `catalog/runtime/groupSelection.ts` 하나 (`catalogSelectionGroupOf` · `catalogGroupSelection` · `catalogItemKey` · `catalogItemSelected` · `catalogGroupExpansion`) 를 읽는다 — 항목 `isSelected` · `isExpanded` 를 그룹 선택 · 펼침의 출처로 읽거나 쓰지 않는다 (단독 ToggleButton · Checkbox · Switch · Card · Disclosure 만 자기 상태, 게이트 `adr308GroupSelection.static.test.ts`). 그룹 안 항목 대상 Do 는 dispatcher 의 `groupStateOf` 가 그룹 값의 key 넣기 · 빼기로 바꾼다. 항목 key 를 고치는 쓰기는 그룹 값 · 짝 TabPanel `itemId` 를, 항목 삭제는 그룹 값의 그 key 를 같은 명령에서 고친다 (`singleSelection.ts` `catalogItemKeyRenameCommands` · `structure.ts` `dropRemovedItemKeys`).

## 1. 무엇이 어디에 있나

- **Collection 보기 캐시 (2026-11-03)**: 평가기가 실제 읽은 참조 대상의 행·schema와 미존재 대상까지 의존성으로 기록하고, 참조도 `resolveCollectionSnapshot` 정책을 따른다.

| 상태                                                     | 정본                                                                                                                               | 읽기                                                                                                                  |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 문서 (페이지 · 노드 · 정의 · interaction · 상태 변수)    | `CatalogGraph` (`packages/shared/src/catalog/document/graph.ts`) — `CatalogRuntime` (`controller.ts`) 안                           | `graph.getEntry` · `ownerOf` · `CatalogReadModel` (`readModel.ts`) · `useCatalog*` hook (`react.runtime.ts`)          |
| 요소 순서                                                | `NodeEntry.children` · `PageEntry.children` 배열 (ADR-118), 페이지 순서는 `ProjectEntry.pageIds`                                   | 같은 배열. 문서 노드에 `order_num` 필드는 없다                                                                        |
| 선택 · hover · 편집 맥락 · breakpoint                    | `CatalogSession` (`session.ts`) — step 마다 `reconcile()` 로 사라진 대상을 뺀다                                                    | `useCatalogSession`                                                                                                   |
| 히스토리                                                 | 프로젝트당 스택 하나 (`ProjectSession.undo/redo` — `controller.ts`)                                                                | `CatalogHistoryStore` (`history.ts`, History 패널)                                                                    |
| 저장                                                     | IndexedDB `composition-catalog-projects-v1` (`storage.ts`) — `CatalogAutosave` (`autosave.ts`)                                     | —                                                                                                                     |
| 데이터 정의 (collections · 프로젝트 변수 · API endpoint) | 문서 entry `collection` · `endpoint` · `projectVariable` (ADR-286, contract 51 — mock 행 포함, API 결과 `runtimeRows` 는 store 만) | `useDataStore` (문서의 투영 — `catalogDataStore.ts`) · Canvas 는 문서에서 (`catalogDataRead.ts` → `catalogBoundRows`) |
| UI (패널 배치 · 캔버스 설정)                             | `builderUiStore` (`stores/builderUiStore.ts`) 외 작은 store (toast · conversation · commandRegistry …)                             | Zustand selector                                                                                                      |

요소 · 문서 Zustand store 는 없다 (§금지 패턴).

- **Home = 프로젝트 첫 페이지 (`catalogHomePageId` — `commands/project.ts`, 사용자 결정 2026-11-11)**: Navigator 트리 · Canvas 페이지 격자 · 페이지 설정이 이 함수 하나를 읽는다. Home 은 다른 페이지 아래로 들어가지 않고 route 는 `/` 다 — `updatePage` 가 `HOME_PAGE_FIXED` 로 거절하고 패널은 Parent page 칸을 내지 않는다.

## 2. 편집 파이프라인 (순서 필수 보존)

- 테마 변경은 transaction consumer 안에서 새 토큰으로 root를 한 번만 만든다. 실패 시 graph를 원복한 뒤 등록된 `onRollback`으로 이전 토큰·root·엔진 입력을 복구하고, root 구독자는 publish 뒤 모두 호출한다. 토큰 설치·새 root 생성 실패도 저장·history에 들어가기 전에 원복해야 한다.

문서를 바꾸는 길은 **명령 하나**다 — `CatalogCommand` (`packages/shared/src/catalog/commands/**`: `setFields` · `insertNodes` · `moveNodes` · `pasteNodes` …) 를 `workspace.execute(command)` 에 넘긴다. 패널은 `useCatalogCommandRunner` (hook) · `runCatalogCommand` (workspace 를 prop 으로 받는 곳) (`catalogRuntime/commandRunner.ts`) 가 거부를 안내로 (`notifyEditRefusal`), 그 밖의 실패를 toast 로 바꿔 준다 — 패널 코드에서 `workspace.execute` 를 직접 try/catch 하지 않는다. graph 를 직접 고치거나 op 를 손으로 만들어 `runtime` 에 넣지 않는다.

1. `CatalogWorkspace.execute` (`workspace.ts`) — 자동 HTML id · Rows 「자동」 grid 의 빈 행 닫기 (`catalogGridAutoRows`) · origin view 재작성 → `root.execute` → 정의 view 후처리 · 선택 (`plan.selectAfter`) · `subscribeExecute` listener
2. `CatalogCompositionRoot.execute` (`compositionRoot.ts`) — 현재 revision 에 대해 명령을 계획하고 `runtime.dispatch`. `REVISION_CONFLICT` 면 한 번 다시 계획한다 — 호출자가 `expectedRevision` 을 넘기면 (Code 보기, ADR-285 Decision 4) 다시 계획하지 않고 던진다
3. `CatalogRuntime.step` (`controller.ts`):
   1. `applyCatalogTransaction` (`transaction.ts`) — project id · `expectedRevision` · history 의도 · 빈 op 검사 → staging → entry · 구조 검증 → inverse → `graph.commit` (revision + 1)
   2. **consumer** (compositionRoot 의 Canvas · DOM record 갱신 · 레이아웃) — 던지면 `graph.revertCommit` 후 `CatalogStepAbortedError`. 문서와 화면은 같이 바뀌거나 같이 안 바뀐다
   3. 저장 대기열에 변경 entry **전체 JSON** 추가 (`expectedDurableRevision = revision − 1`)
   4. 히스토리 기록 → resolved 캐시 무효화 → field 구독자 → step listener (session reconcile · read model · autosave · preview) → consumer 의 deliver
   5. 구독자 · listener 오류는 모아서 `CatalogSubscriberError` — 이때 step 은 이미 커밋돼 있다 (되돌리지 않는다)
4. `CatalogAutosave` — 기본 `queueMicrotask` 로 `runtime.save` → `CatalogStorage.commit` 이 저장된 revision 이 `expectedDurableRevision` 이고 새 revision 이 +1 일 때만 쓴다 (아니면 `REVISION_CONFLICT` / `UNSUPPORTED_PROJECT_FORMAT`)
5. Preview — `workspace.attachPreview` 의 `CatalogPreviewChannel` (`previewChannel.ts`) 이 step 의 바뀐 · 지운 id 를 모아 `CATALOG_DELTA`, 준비 · 프로젝트 전환 때 `CATALOG_SNAPSHOT`. Preview 는 복제본에 `runtime.sync` (history skip `"sync"`, 저장 없음). 데이터 정의는 문서 delta 로 같이 가고, `CATALOG_DATA` (`CatalogPreviewFrame.tsx`) 는 API 결과 `{ id, runtimeData }` 만 (ADR-286 R7)

## 3. 핵심 규칙

- 작성된 상태가 자식의 존재 여부를 결정하면 소유자 값 해석과 증분 의존성 갱신을 함께 연결한다. Sheet의 열림 우선순위와 trigger → overlay 재판정을 함께 연결해야 편집·Undo·재로딩이 같은 결과를 낸다.
- 소유자 속성으로 자식 장식을 그릴 때도 derived props와 의존성 전파를 함께 선언한다.

- composition root 의 되돌리기 journal (`undoLog`) 은 바뀐 원소 하나를 기록한다 — 행 수에 비례하는 Set (`sourceInstances`) 을 `keep` 으로 통째 복사하지 않는다.
- **히스토리 의도는 필수**: `applyCatalogTransaction` 은 `history: { kind: "record", label }` 또는 `{ kind: "skip", reason }` 없이는 `HISTORY_INTENT_REQUIRED` 로 거부한다. skip 사유는 `project-create` · `load` · `fixture` · `sync` 넷뿐 — 사용자 편집은 늘 기록된다 (ADR-185 의 「조용한 생략 금지」 가 타입 · 검증으로 옮겨 왔다).
- **히스토리는 프로젝트당 한 스택**: undo / redo 는 entry 의 `inverse` / `forward` 를 기록된 step 으로 다시 돌리고 바깥 효과 (`external` — `recordExternal` 이 넣는다, 지금 테스트 밖 호출처는 없다) 를 뒤따라 실행한다. 페이지별 스택 · `migrateEntryToPage` 는 없다. AI 묶음은 `mergeHistory` 로 한 entry.
- **바뀐 데이터를 Canvas 에 알리기**: 정의 (mock 행 · schema · 프로젝트 변수 시작값) 는 문서 step 이라 consume plan 이 그것을 읽는 root 를 다시 그린다 (`compositionRoot.ts` `dataReaderRoots` — ADR-286 R8, store 구독 없음). API 결과 (`runtimeRows`) 만 `CatalogBuilderCore.tsx` 의 store 구독이 `workspace.refreshRows(changedRuntimeCollectionIds(...))` 로 알린다. mount 는 root 가 읽은 행 (`rowsSource`) 과 다른 것만 — 무조건 `refreshRows()` 를 부르지 않는다.
- **구독은 field 단위**: 패널 · 오버레이는 `runtime.subscribeEntryField` / `subscribeResolvedField` 나 `useCatalog*` hook 으로 읽는다. step 전체를 구독해 매번 다시 계산하지 않는다 (`subscribeSteps` 는 read model 처럼 집계가 필요한 곳만). 집계 읽기는 손으로 구독하지 않고 `useCatalogStepReading(workspace, read)` (JSON 이 같으면 같은 값) · `useCatalogRevision(workspace)` (문서 전체를 읽는 view — Code 보기 · Interactions 규칙 목록) 로 한다 (`catalogRuntime/react.runtime.ts`, 정적 게이트 `panels/core/panelStepReading.static.test.ts`).
- **지운 대상을 읽는 구독은 마지막 값을 든다**: `CatalogReadModel` 의 읽기가 대상이 사라져 다시 계산에 실패하면 캐시를 지우지 않고 `orphan` 으로 마지막 값을 돌려주고, 대상이 돌아오면 (Undo) 다시 따른다 (`readModel.ts` `revive`).

> §3 의 나머지 → 컴포넌트 원본 · Library · Local page · template override 투영은 [state-management-components.md](state-management-components.md), 글자 편집 · Styles scrub 미리보기는 [state-management-panel-input.md](state-management-panel-input.md), 데이터 편집 (ADR-286) · Zustand 규칙은 [state-management-stores.md](state-management-stores.md).

## 4. 데이터 — Collections · 5. 상태 변수 · 6. Interaction → [data-interaction.md](data-interaction.md)

§4 는 [data-interaction.md](data-interaction.md), §5 · §6 은 거기서 가른 `data-interaction-variables.md` (§5) · `-rules.md` · `-session.md` · `-repeat.md` (§6) 에 있다 (절 번호 유지). 각 파일은 그 주제의 데이터 · 변수 · interaction · Preview 세션 · resolver · 명령 · 문서 파일을 읽을 때 로드된다. 아래 경우는 `paths` 에 걸리지 않아도 **먼저 그 파일을 읽는다**:

- `compositionRoot.ts` 의 행 감싸개 (`catalogBindingKey` · `catalogBindingQuery` · `dataReaderRoots` · `planBindingOwners` · `refreshRows` · `refreshState`) 를 고칠 때 — §4 · §6 (`-session`)
- Canvas · DOM 에서 바운드 행 (`catalogBoundRows` · `repeat` 항목 · `rowIndex` · 표시 창) 을 읽거나 그리는 코드를 고칠 때 — §4 · §6 「반복 표시」 (`-repeat`) · 표시 창 (`-session`)
- `{{ }}` 템플릿 · 입력 변수 · 날짜 값을 읽는 새 소비처를 만들 때 — §5 (`-variables`)
- When · Do · capability · open 소유 · controlled 상태 prop 을 건드릴 때 — §6 (`-rules`)

## 7. Styles · Properties 패널 입력 → [state-management-panel-input.md](state-management-panel-input.md)

## 금지 패턴

- ❌ graph 를 직접 고치거나 op 를 손으로 만들어 runtime 에 넣기 — 명령 → `workspace.execute` 가 유일한 길
- ❌ `history` 의도 없이 transaction 실행 · 사용자 편집을 skip 사유로 기록 생략
- ❌ consumer (Canvas · DOM 갱신) 안의 실패를 삼키기 — 던져야 `revertCommit` 으로 문서와 화면이 같이 되돌아간다
- ❌ 요소 · 문서 Zustand store 를 다시 만들기 (`useStore` · `elementsMap` · `childrenMap`)
- ❌ step 전체 구독으로 field 하나를 다시 계산

> data store 정의 Map 직접 set · `setTimeout` 안의 store 값 금지 → [state-management-stores.md](state-management-stores.md) §금지 패턴.
