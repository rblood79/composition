# ADR-118: children 배열 순서 기반 ordering SSOT 전환

> **현행 구현** [문서 그래프](../../../packages/shared/src/catalog/document/graph.ts)에서 자식 순서는 페이지·노드의 `children` 배열이 결정한다. [구조 명령](../../../packages/shared/src/catalog/commands/structure.ts)으로 바꾸며 [편집 세션](../../../apps/builder/src/builder/catalogRuntime/session.ts)이 선택을 관리한다. 아래 기록의 경로와 수치는 결정 당시 기준이다.

## Status

Implemented — 2026-05-07

> **2026-05-06 pre-entry note**: ADR-118 order 작업 착수 전 선행 안정화 패치가 완료됐다. page-frame refresh/body/slot projection, component origin/instance materialization/override, synthetic page-frame projection `order_num` DB 오류, Nodes panel Pages/Frames tree parity 는 current main 에서 닫힌 상태로 보고, ADR-118 은 남은 structural order SSOT 전환(`children[]` index primary, `order_num` mirror quarantine)에 집중한다.

> **2026-05-07 bridge note**: drag/drop 후 canonical merge/export 가 sibling 순서를
> 다시 뒤섞던 회귀를 막기 위해 추가됐던 transitional bridge는 최종 structural write
> API가 아니다. ADR-118 closure 기준 Skia drag/drop, PageTree, LayerTree, Skia,
> Preview/Publish runtime은 canonical `children[]`/source order를 primary로 사용하고,
> 이 bridge는 adapter/legacy compatibility boundary의 defensive mirror guard로만 남긴다.

> **2026-05-07 execution note**: goal 중심 적용을 시작했다. Phase 0 inventory 산출물은
> [ADR-118 상세 설계 원문](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/design/118-children-array-order-inventory.md)에
> 분리하고, Phase 1은 shared canonical order helper + canonical store action surface 로
> 착수했다. Phase 2에서는 Page/root order read path를 canonical `children[]` 입력 순서로
> 전환하고, PageTree DnD 결과가 active `CompositionDocument.children` page slot 순서까지
> 갱신되도록 연결했다. 이후 Phase 3+는 이 helper를 LayerTree/Skia/Preview/drag/drop write
> path로 순차 연결한다. Phase 3 첫 slice로 LayerTree generic tree builder, store page
> snapshot/index read, Preview/Publish generic child render path에서 legacy `order_num` 재정렬을
> 제거하고 canonical source order를 보존하도록 전환했다. Phase 3 두 번째 slice에서는 Skia
> renderer input, canonical ref descendant materialization, canvas hit-test/context-menu target,
> drop target/insertion read path, full-tree layout child projection 이 같은 source/effective
> order 계약을 쓰도록 `order_num` 재정렬을 제거했다. Phase 4 첫 write-path slice에서는
> Skia drag/drop pointerup/drop final commit이 `moveElementCanonicalPrimary`를 통해
> active canonical parent `children[]`를 먼저 splice하고, legacy `parent_id`/`order_num`
> row는 export mirror로만 파생되도록 전환했다.
>
> **2026-05-07 implementation closure snapshot**: G0-G6를 code/docs gate 기준으로 닫았다.
> `reorderElements`/legacy batch payload는 mirror repair 또는 canonical structural intent로
> 분리했고, actual write는 `applyElementOrderCanonicalPrimary`/`moveCanonicalChild`를
> 통해 parent `children[]` splice를 먼저 수행한다. PageTree DnD도 `order_num` sort가 아니라
> drag update rank/source order로 canonical page slot을 materialize한다. component origin/ref
> instance materialization은 origin `children[]` source order를 유지하고, non-adapter runtime
> `order_num` primary sort는 adapter/import/export, IndexedDB load boundary, Table/collection
> data bucket, legacy helper 자체로만 allowlist에 남겼다. Browser smoke는 seeded local
> IndexedDB canonical document로 refresh 후 Home/Page Two/Page Three source order, derived
> page mirror `order_num` 0/1/2, Body child order, Skia canvas render를 확인했다.

## Context

ADR-116 이후 `CompositionDocument`가 canonical document SSOT가 되었지만, sibling
order는 여전히 여러 runtime 경로에서 legacy `order_num` metadata에 의존한다. 최근
page 추가 순서와 Home 삭제 불가 판정은 `order_num` 보정으로 hotfix 되었지만, 이
접근은 page에만 국한된 임시 조치다.

Pencil-compatible format 근거는 더 넓다. Pencil format model은 top-level
`children`을 root scenegraph로 정의하고, frame/group-like node의 공통 필드도
`children`을 child node 저장소로 둔다
([당시 문서 형식 조사 10행](https://github.com/rblood79/composition/blob/09fba365a41db4ba2f14c63a7c3af7d6a53cce34/docs/pencil-copy/format-model.md#L10), [당시 문서 형식 조사 48행](https://github.com/rblood79/composition/blob/09fba365a41db4ba2f14c63a7c3af7d6a53cce34/docs/pencil-copy/format-model.md#L48)).
UI association 문서는 `children`이 Layers tree, canvas render order, slide order를
구동하며, `children` 재정렬이 layer/layout order 변경이라고 명시한다
([당시 UI 연결 조사 9행](https://github.com/rblood79/composition/blob/09fba365a41db4ba2f14c63a7c3af7d6a53cce34/docs/pencil-copy/format-ui-associations.md#L9)). UI state도 root/nested
`children`, slide frame list, slot fill children에서 파생된다
([당시 UI 연결 조사 31행](https://github.com/rblood79/composition/blob/09fba365a41db4ba2f14c63a7c3af7d6a53cce34/docs/pencil-copy/format-ui-associations.md#L31)).

따라서 이 ADR의 범위는 page order만이 아니다. canonical/Pencil structural tree에서
순서를 갖는 모든 `children` 배열이 범위다.

범위에 포함되는 ordering surface:

1. `CompositionDocument.children`: page-like presentation root의 page/frame/slide
   순서. reusable catalog root는 page order에서 제외한다.
2. `FrameNode.children`: frame, group, layout container, body 하위 structural child 순서.
3. reusable component origin/master의 `children`: origin layer/render/layout 순서.
4. `RefNode.descendants[slotPath].children`: component instance slot fill 순서.
5. LayerTree/PageTree/Frame tree projection, Skia render order, hit-test priority,
   drag/drop insertion index.
6. Preview iframe과 Publish runtime의 page tree/render tree ordering.
7. legacy Element projection의 `parent_id` sibling order와 `childrenMap` ordering.

범위에서 제외하거나 별도 판단할 ordering surface:

- CSS `z-index`, explicit stacking context, paint-only layering: structural tree order와
  별도 속성으로 유지한다. 단 render/hit-test의 effective stacking order는
  `z-index`를 1차 key로, `children[]` index를 stable tie-breaker로 사용한다.
- collection data item order(`items`, Table row/column data, API collection records):
  canonical structural node로 materialize된 child가 아닌 한 이 ADR의 primary SSOT로
  편입하지 않는다. 단, 구조 child로 projection되는 ListBox/GridList/Select template
  ordering은 Phase 0 inventory에서 분류한다.
- migration-only legacy fixture ordering: import/export boundary에서만 허용한다.

**Hard Constraints**:

1. canonical structural order의 최종 SSOT는 parent `children[]` 배열 index여야 한다.
2. `order_num`은 import/export/legacy DB/API compatibility boundary에서 파생되는 mirror
   값으로만 남겨야 하며, runtime ordering decision의 primary key가 되면 안 된다.
3. render와 hit-test는 동일한 effective order 계약을 공유해야 한다. 기본 structural
   order는 `children[]` index이고, 명시적 `z-index`가 있으면 `z-index` 오름차순 +
   `children[]` index tie-breaker를 effective render order로 사용한다. 당시 비교한 Pencil은 자식을 순서대로 그리고 선택할 때는 역순으로 탐색했다.
4. drag/drop reorder는 target parent와 insertion index를 `children[]` splice로 표현해야
   한다. Pencil drag model도 original index, `findInsertionIndexInLayout`,
   `deferredDropChildIndex`를 사용한다
   ([당시 드래그 순서 조사 48행](https://github.com/rblood79/composition/blob/09fba365a41db4ba2f14c63a7c3af7d6a53cce34/docs/pencil-copy/drag-drop-analysis.md#L48),
   [당시 드래그 순서 조사 67행](https://github.com/rblood79/composition/blob/09fba365a41db4ba2f14c63a7c3af7d6a53cce34/docs/pencil-copy/drag-drop-analysis.md#L67),
   [당시 드래그 순서 조사 87행](https://github.com/rblood79/composition/blob/09fba365a41db4ba2f14c63a7c3af7d6a53cce34/docs/pencil-copy/drag-drop-analysis.md#L87)).
5. slot fill은 `descendants[slotPath].children` append order를 보존해야 한다. 같은
   `ref`를 다시 삽입해도 기존 child를 replace하지 않는다
   ([당시 슬롯 구조 조사 46행](https://github.com/rblood79/composition/blob/09fba365a41db4ba2f14c63a7c3af7d6a53cce34/docs/pencil-copy/slot-model.md#L46)).
6. Home/non-deletable page identity는 order 위치가 아니라 slug/root identity로 판정해야
   한다.

**Soft Constraints**:

- direct cutover 이전까지 legacy `Element.order_num`을 완전히 삭제하지 않는다. 외부
  export, 오래된 fixture, API service, test helper 호환성을 phased mirror로 처리한다.
- 기존 page/frame/component 회귀를 다시 열지 않도록 page hotfix는 Phase 2 완료 전까지
  compatibility fallback으로 유지할 수 있다.
- collection item ordering은 structural node ordering과 섞지 않고 별도 분류/후속 ADR
  후보로 남긴다.

**2026-05-06/07 local main 반영 상태**:

- ADR 작성 이후 local main에는 partial 선행 패치가 들어왔다. canonical upsert는 기존
  node를 같은 `children[]` 위치에서 replace하고, 신규 child만 append하는 방향으로 보강됐다
  (`apps/builder/src/adapters/canonical/canonicalMutations.ts:303`,
  `apps/builder/src/adapters/canonical/canonicalMutations.ts:311`,
  `apps/builder/src/adapters/canonical/canonicalMutations.ts:316`).
- export boundary는 canonical child 순회 index를 legacy `order_num`으로 파생하는 경로를
  이미 사용한다
  (`apps/builder/src/adapters/canonical/exportLegacyDocument.ts:57`,
  `apps/builder/src/adapters/canonical/exportLegacyDocument.ts:78`,
  `apps/builder/src/adapters/canonical/exportLegacyDocument.ts:91`,
  `apps/builder/src/adapters/canonical/exportLegacyDocument.ts:179`).
- component origin/ref persistence/round-trip은 `reusable: true` origin과
  `ref`/`masterId` instance를 canonical node로 변환하고, legacy export 시
  `componentRole: "master"` / `"instance"` mirror와 `descendants`를 보존한다
  (`apps/builder/src/adapters/canonical/canonicalMutations.ts:570`,
  `apps/builder/src/adapters/canonical/canonicalMutations.ts:637`,
  `apps/builder/src/adapters/canonical/canonicalMutations.ts:644`,
  `apps/builder/src/adapters/canonical/canonicalMutations.ts:653`,
  `apps/builder/src/adapters/canonical/exportLegacyDocument.ts:188`,
  `apps/builder/src/adapters/canonical/exportLegacyDocument.ts:193`).
- ref instance runtime view는 origin-shaped element와 synthetic descendants를 일부
  materialize한다. 다만 resolver/view boundary는 아직 legacy `order_num` 기반
  `childrenMap`/synthetic order bridge를 사용한다
  (`apps/builder/src/adapters/canonical/canonicalRefResolution.ts:137`,
  `apps/builder/src/adapters/canonical/canonicalRefResolution.ts:330`,
  `apps/builder/src/adapters/canonical/canonicalRefResolution.ts:337`,
  `apps/builder/src/builder/stores/canonical/canonicalElementsView.ts:193`,
  `apps/builder/src/builder/stores/canonical/canonicalElementsView.ts:237`).
- 2026-05-07 drag/drop stabilization patch는 canonical merge/export 단계에 sibling-order
  bridge를 추가했다. `buildCanonicalSiblingOrderByPath`는 incoming element batch를 실제
  canonical parent path별로 묶고, incoming set이 해당 parent의 exportable sibling 전체를
  덮으며 실제 canonical position change가 있을 때만 `order_num`/source order 기준으로
  canonical `children[]` order를 재적용한다
  (`apps/builder/src/adapters/canonical/canonicalMutations.ts:1149`,
  `apps/builder/src/adapters/canonical/canonicalMutations.ts:1208`,
  `apps/builder/src/adapters/canonical/canonicalMutations.ts:1328`,
  `apps/builder/src/adapters/canonical/canonicalMutations.ts:1393`).
- 같은 patch에서 props-only batch가 reorder로 오인되지 않도록 previous canonical
  position guard를 추가했고, LayerTree DnD가 projected instance child를 persisted target처럼
  이동하지 못하도록 synthetic ref child drag/drop을 차단했다
  (`apps/builder/src/builder/panels/nodes/tree/LayerTree/validation.ts:35`).
- 단, 이 선행 패치는 full cutover가 아니다. `buildTreeFromElements`, LayerTree projection,
  drag/drop/group/ungroup/history order write, Preview/Publish render path에는 여전히
  `order_num` primary sort/write가 남아 있으므로 ADR-118의 Phase/Gate는 유지한다.

## Alternatives Considered

### 대안 A: `children[]` index를 canonical ordering SSOT로 전환

- 설명: parent node의 `children[]` 배열 순서를 모든 structural order의 기준으로 삼고,
  legacy `order_num`은 adapter/export/DB boundary에서 index로 파생한다.
- 근거: Pencil format과 UI association이 root/nested/slot `children`을 Layers, render,
  slide, slot fill order의 source로 둔다.
- 위험:
  - 기술: M — canonical adapter, LayerTree, render input, drag/drop, slot descendants를
    같은 계약으로 수렴해야 한다.
  - 성능: L — array index 기반 read는 현행 `childrenMap`과 동일하거나 단순하며, O(n)
    reorder는 기존 sibling reorder와 같은 범주다.
  - 유지보수: L — order 결정 규칙이 하나로 줄어든다.
  - 마이그레이션: M — legacy projects와 fixtures는 hydrate 시 `order_num`을 기준으로
    최초 `children[]`를 정규화해야 한다.

### 대안 B: `order_num`을 canonical metadata로 계속 유지

- 설명: page hotfix처럼 canonical node metadata에 `order_num`을 보존하고, projection마다
  `order_num` sort를 유지한다.
- 근거: 현행 Element/DB/API/test fixture와 맞아 즉시 변경량이 작다.
- 위험:
  - 기술: M — canonical document와 metadata mirror가 서로 다른 order를 가질 수 있다.
  - 성능: L — 기존 sort 비용을 유지한다.
  - 유지보수: H — page, layer, slot, component마다 sort fallback과 special case가
    늘어난다.
  - 마이그레이션: L — 기존 데이터 구조와 가장 가깝다.

### 대안 C: surface별 hybrid reconciliation 유지

- 설명: page는 `order_num`, LayerTree는 `childrenMap`, render는 canonical tree, slot은
  descendants order처럼 surface별로 local rule을 유지하고 동기화 helper로 reconcile한다.
- 근거: 각 UI surface의 단기 회귀를 독립적으로 패치할 수 있다.
- 위험:
  - 기술: H — 동일 document가 surface마다 다른 순서로 보일 수 있다.
  - 성능: M — projection마다 재정렬/reconcile 비용과 invalidation이 추가된다.
  - 유지보수: H — ordering bug가 재발할 때 root cause가 source인지 projection인지
    구분하기 어렵다.
  - 마이그레이션: M — 단계별로는 쉬워 보이나 마지막 dual-source 제거가 지연된다.

### Risk Threshold Check

| 대안 | 기술 | 성능 | 유지보수 | 마이그레이션 | HIGH+ 개수 |
| ---- | ---- | ---- | -------- | ------------ | :--------: |
| A    | M    | L    | L        | M            |     0      |
| B    | M    | L    | H        | L            |     1      |
| C    | H    | M    | H        | M            |     2      |

루프 판정: 대안 B/C는 HIGH가 1개 이상이므로 장기 primary path로 채택하지 않는다.
대안 A는 모든 축이 MEDIUM 이하이고, compatibility mirror를 phase boundary에 한정하면
현행 page hotfix를 전체 tree ordering 전환으로 안전하게 확장할 수 있다.

## Decision

**대안 A: `children[]` index를 canonical ordering SSOT로 전환**을 선택한다.

선택 근거:

1. Pencil-compatible document model과 Composition canonical document가 같은 ordering
   계약을 갖게 된다.
2. page-only `order_num` 보정으로 해결한 증상을 frame/body/component/slot children까지
   일반화할 수 있다.
3. render/hit-test/LayerTree/drag-drop이 모두 parent child index를 공유하면 refresh 후
   projection drift와 Home/order special case가 줄어든다.

기각 사유:

- **대안 B 기각**: `order_num`을 계속 primary로 두면 canonical `children[]`와 metadata
  mirror 중 어느 쪽이 진짜 순서인지 다시 불명확해진다.
- **대안 C 기각**: surface별 reconciliation은 이번 회귀의 원인인 projection drift를
  제도화한다.

> 구현 상세: [ADR-118 상세 설계 원문](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/design/118-children-array-order-ssot-breakdown.md)

## Residual Risks

- legacy DB/API/export payload는 아직 `order_num` 필드를 기대한다. ADR-118의 완료 범위는
  field 삭제가 아니라 canonical child index에서 파생되는 mirror 격리다.
- collection item ordering과 Table DOM/data bucket은 structural node ordering과 별도 model로
  유지한다. structural child로 materialize되는 경우만 ADR-118 source-order 계약을 따른다.
- `applyCanonicalSiblingOrder` 계열 bridge와 `sortElementsByOrderThenSource` helper는 adapter,
  IndexedDB load, Table/collection data, legacy compatibility boundary에서만 허용한다. Skia,
  LayerTree/PageTree, Preview/Publish, layout/hit-test runtime order의 primary source가 되면
  regression으로 본다.
- synthetic ref child DnD 차단은 projected descendant를 persisted structural node처럼 쓰는
  오류를 막기 위한 보수적 UX guard로 유지한다. resolved/render/materialization order는
  origin/descendant `children[]` source order를 보존한다.
- selection hit-test 보강은 Phase 3 두 번째 slice에서 render와 같은 effective child
  order(`z-index` + `children[]` index tie-breaker)를 공유하도록 흡수했다. depth/area
  heuristic은 structural order로 구분되지 않는 fallback tie-breaker로만 남긴다.
- Nodes panel Frames tree parity 는 선행 안정화로 닫혔다. 단 이 작업은 `TreeBase`/DOM/CSS
  parity이며, LayerTree/PageTree/Frame tree 의 canonical structural ordering cutover 를
  대체하지 않는다.

## Gates

| Gate                         | 시점         | 통과 조건                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 실패 시 대안                           |
| ---------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| G0: inventory baseline       | Phase 0 종료 | `order_num`, `childrenMap`, sibling sort, drag insertion index call site를 adapter/legacy/structural/collection/test bucket으로 분류. 2026-05-07 inventory 산출물: [ADR-118 상세 설계 원문](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/design/118-children-array-order-inventory.md)                                                                                                                                                    | 구현 착수 금지                         |
| G1: canonical helpers        | Phase 1 종료 | parent `children[]` read/insert/move/remove helper와 derived `order_num` mirror helper가 생기고 unit test가 통과. `applyCanonicalSiblingOrder` bridge는 helper 후보/흡수/제거 대상으로 분류됨. 2026-05-07 shared helper/store action 착수 완료                                                                                                                                                                                                                                              | page hotfix/bridge 유지, helper 재설계 |
| G2: page/root cutover        | Phase 2 종료 | PageTree/root page order와 Home delete policy가 `children[]` order + identity 기준으로 동작, metadata `order_num` primary sort 제거. 2026-05-07 Phase 2 구현: shared render model/PageTree/page positions/initial Home selection 이 canonical 입력 순서와 slug identity 를 사용                                                                                                                                                                                                             | page path만 rollback                   |
| G3: render/runtime cutover   | Phase 3 종료 | LayerTree, Skia render/hit-test, Preview iframe, Publish runtime이 같은 structural/effective child order 계약을 사용. depth/area 등 local hit-test heuristic은 최종 effective order와 충돌하지 않음을 증명. 2026-05-07 첫 slice: LayerTree generic builder/store page snapshot/Preview/Publish generic child read path source-order 전환. 두 번째 slice: Skia renderer input/canonical ref resolution/hit-test/context-menu/drop target read path/layout child projection source-order 전환 | affected projection slice rollback     |
| G4: drag/drop cutover        | Phase 4 종료 | same-container/cross-container reorder가 target parent `children[]` splice와 insertion index로 저장된다. Skia drag/drop final commit은 `moveElementCanonicalPrimary`, structural batch update는 `applyElementOrderCanonicalPrimary`, legacy `batchUpdateElementOrders`는 mirror repair로 격리했다. PageTree DnD는 update rank/source order로 canonical page slot을 materialize한다.                                                                                                         | drag transient update 비활성 fallback  |
| G5: component/slot cutover   | Phase 5 종료 | origin/instance/slot descendants order가 `children[]` append/move 계약을 보존한다. ref instance materialization과 detach는 origin source order를 유지하고, same-ref slot child는 child id 단위 ordering으로 분리한다.                                                                                                                                                                                                                                                                       | slot write path rollback               |
| G6: legacy mirror quarantine | Phase 6 종료 | non-adapter runtime에서 `order_num` primary ordering decision 제거. 잔여 grep hit는 adapter/import/export, IndexedDB load boundary, Table/collection data bucket, legacy helper 자체, test/fixture mirror assertion으로 allowlist에 매핑된다.                                                                                                                                                                                                                                               | `order_num` mirror 격리 범위 재조정    |

## Consequences

### Positive

- page뿐 아니라 frame/body/component/slot children까지 같은 ordering model을 공유한다.
- Pencil import/export, Builder LayerTree, Skia render/hit-test의 순서 계약이 맞춰진다.
- `order_num` drift로 인한 refresh 후 순서/삭제 정책/selection mismatch 가능성이 줄어든다.

### Negative

- legacy Element와 canonical document 사이의 projection boundary를 여러 파일에서 정리해야
  한다.
- `order_num`을 즉시 삭제하지 않기 때문에 Phase 6 전까지는 mirror write/read 허용 범위
  관리가 필요하다.
- collection data item ordering은 structural order와 별도 결정을 유지하므로 Phase 0에서
  명확한 bucket 분류가 필요하다.
