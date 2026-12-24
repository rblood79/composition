---
description: Canvas command stream · 장면 갱신 (top layer · overlay 그리기 순서 · overflow scroll · 대량 페이지 patch 범위) — canvas-rendering.md §8 · 「대량 페이지 작업 범위」
paths:
  - "apps/builder/src/builder/catalogRuntime/canvas*.ts"
  - "apps/builder/src/builder/workspace/canvas/catalog/*.ts*"
  - "apps/builder/src/builder/workspace/canvas/scene/*.ts*"
  - "apps/builder/src/builder/workspace/canvas/wasm-bindings/spatialIndex*.ts"
  - "apps/builder/src/builder/workspace/canvas/skia/render*.ts"
  - "apps/builder/src/builder/workspace/canvas/skia/subtree*.ts"
  - "apps/builder/src/builder/workspace/canvas/skia/nodePicture*.ts"
  - "apps/builder/src/builder/workspace/canvas/skia/SkiaRenderer*.ts"
  - "apps/builder/src/builder/workspace/canvas/skia/viewport*.ts"
  - "apps/builder/src/builder/workspace/canvas/skia/nodeRendererTree*.ts"
  - "apps/builder/src/builder/workspace/canvas/skia/propertyNodes.ts"
  - "apps/builder/src/builder/workspace/canvas/skia/dragLayerSplice.ts"
  - "apps/builder/src/builder/workspace/canvas/skia/pageSpace.ts"
  - "apps/builder/src/builder/workspace/canvas/skia/useSkiaNode.ts"
---

# Canvas 렌더링 규칙 — command stream · 장면 갱신 (§8 · 대량 페이지)

> [canvas-rendering.md](canvas-rendering.md) 에서 분리 (2026-12-15) — 절 번호는 원래 파일 그대로. 렌더 identity (§9) 는 원래 파일, 히트 · 선택 · 드래그 (§8.5–8.8) 는 [canvas-interaction.md](canvas-interaction.md). 항목에서 뺀 사건 · 실측 기록 (Why) 일부는 [rule-why/canvas-rendering.md](../skills/composition-patterns/reference/rule-why/canvas-rendering.md).

- fixed 상자 (Portal · Sheet · 저작 fixed) 는 top layer 목록에 들어도 명령은 자기 페이지 자식 안에 페이지 기준 좌표로 기록된다 — 명령을 잘라 실행하는 경로 (viewport · damage sequence) 는 drag top layer (`topLayerSubtree`) 만 조상 없이 실행한다. **Why (2026-11-12):** sequence 가 fixed 상자를 root 로 잘라 페이지 이동이 빠져, Page 2 에서 연 Sheet 가 장면 원점의 Home 위에 그려졌다 (선택 테두리는 Page 2). 원점의 페이지에서는 드러나지 않아 두 번째 페이지로 시험한다 (`viewportExecution.test.ts`).

- Portal·Sheet는 일반 fixed와 구분해 페이지 마지막에 그리며 hit-test도 같은 stream 순서를 쓴다. 모달 배경막의 pointer 영역과 본체 선택 테두리는 분리한다.

- 열린 overlay owner의 선택·hover·측정·눈금자는 본체의 최종 scene 경계를 읽고, 문서 선택 identity와 분리한다. resize는 표시 본체의 override에 쓰며 portal 표시를 끌어 흐름의 트리거를 이동시키지 않는다. **Why (2026-11-04)**: DialogTrigger 선택 테두리 310×176이 화면 상단에 남고 Modal 본체만 중앙에 그려졌다. Sheet·Popover·Menu·PreviewTrigger도 같은 경계 소비 누락이었다. 전체 페이지 순회 대신 선택 owner의 조립 경로만 해석한다.

## 8. Overflow Scroll 가이드라인 동기화

렌더/bounds 산출은 Command Stream 단일 경로다.

- `catalogScrollRange`는 overflow 표시와 같은 0.5px 허용 오차 이하를 0으로 정규화한다. **Why**: Side label grid의 f32 끝점이 390px에서 390.00002px가 되어 불필요한 가로 스크롤바를 생성했다. 표시만 숨기지 않고 휠 이동과 scrollbar가 소비하는 공통 범위를 정규화한다 (2026-10-31).

- 스크롤 위치는 **property node** (`skia/propertyNodes.ts` `scrollNodeOf` — ADR-269) 하나가 정본이다. 명령 (`CHILDREN_BEGIN` 은 `ownerId` 만) · node data 에 굽지 않는다. `visitElement` 는 자식 boundsMap 좌표에서 부모의 테이블 위치를 뺀다 (`scrollOffsetOf`). **Why**: boundsMap은 절대 좌표 → 렌더링의 `canvas.translate`와 동기화 필요. 스크롤은 `canvasBinding.ts` `placeScroll` 이 테이블 갱신 + 자손 맵 Δ (`applyScrollDelta`) 로 끝내고 `update()` 의 `propertyChanged` 로 발행한다 — 소유자 서브트리를 다시 기록하지 않는다 (sticky 머리를 담은 자식만 예외)
- `executeRenderCommands` AABB 컬링 (`translateStack`): `CMD_CHILDREN_BEGIN` 의 scroll translate 를 컬링 절대좌표 스택에도 반영 필수 — BEGIN 이 연 것 (clip · scroll) 을 `childrenFrameStack` 에 남기고 `CMD_CHILDREN_END` 는 그것만 닫는다 (짝이 어긋나면 production 밖에서 throw). scrollbar 는 END 가 테이블의 `bar` 로 그린다 — `bar` 는 그 상자가 스크롤된 뒤에만 테이블에 있다 — 0.5초 동안 온전히, 이어 0.24초 동안 옅어지며 (`bar.opacity`, 2026-12-24 브라우저 overlay 스크롤바처럼: 정지 상태에는 없고 스크롤한 축의 thumb 만. `canvasOverflow.ts` `createCatalogScrollbarLinger` · `CATALOG_SCROLLBAR_TIMING` — 상자 · 축마다 타이머 하나, binding `dispose` 가 전부 지운다). 옅어지는 단계마다 entry 의 `bar.opacity` 를, 끝나면 `bar` 를 빼고 `notifyPropertyNodes` → Canvas sync → `propertyChanged` 로 그 상자만 다시 그린다 (명령 기록 0 · 온전한 동안은 그리지 않는다). thumb 의 길이 · 위치는 `catalogScrollbar` 가 Chrome overlay 규칙으로 낸다 (padding box 안 track · 두 축이면 구석 16 · 최소 길이 26 · 창의 device px 로 반올림 — 실측 fixture `phase4eCanvasOverflow.test.ts`), 색은 `root.colorMode`. **Why**: 미반영 시 스크롤로 뷰포트에 들어온 자식이 스크롤 전 좌표로 판정되어 오컬링 — hover outline (boundsMap 경로) 만 보이고 본체 미렌더 (2026-07-16 수정). END 가 기록 시점 값으로 닫으면 기록 뒤 스크롤에서 save/restore 가 ±1 어긋난다 (ADR-269 r1 H1)

## 대량 페이지 작업 범위

> 항목별 실측 Why 는 [canvas-details.md](../skills/composition-patterns/reference/canvas-details.md) §사건 기록.

- chrome은 scene revision의 공간 인덱스로 화면 및 실제 paint 영역과 겹치는 페이지를 조회한다. 0-height slot band·고정 크기 글자·stroke 여유는 원래 상자 밖까지 포함한다. 높이 0 빈 slot 의 띠는 가장 가까운 자르는 조상 안까지만 그린다 (`catalogChrome.ts` `catalogSlotLinePlace` 가 가로를 자르고 선 아래 남은 거리 `room` 을 싣는다 · `catalogSlotBandBox` — 1px 이하로 남으면 그리지 않는다, 2026-12-24: Fit content Table 의 빈 footer 띠가 아래 요소를 덮었다).
- page root 필터는 geometry·Skia 등록·구독에 같은 reachable 집합을 사용한다. portal·fixed·숨긴 자손은 소유 관계를 유지한다.
- 데이터는 graph의 binding 인덱스에서 owner와 연쇄 참조 reader를 찾아 기존 region resolver로 갱신한다. 같은 record를 재사용하고 transaction rollback을 유지한다.
- 드래그의 top-layer 변경은 기존 binding에서 명령을 다시 구성한다. 문서 구조·미지원 patch의 full rebind는 별도 판단한다.
- page root 의 상자가 바뀌면 (프레임 = 내용만큼) 그 page 가 patch 영역이다 — `geometryRegion` 은 scene root 에서 멈추고, 밀린 page 는 `movePageRoots` 가 page 원점만 옮긴다 (`planPageMove`, page 당 O(1)). 장면 기하 네 맵은 page 원점 기준 저장 (`PageLocalMap` — 읽기 · 쓰기는 장면 값, page root 의 문맥 · clip 은 원점 밖), 공간 색인은 page 마다 grid (`spatialIndex.ts`). fixed · overlay 는 page 기준 기록이라 같이 옮겨진다. drag top layer 요소를 가진 page 만 새 자리에서 다시 기록 (`recordSubtree` pageLayer). 새 기하 맵은 `PageLocalMap` 으로, splice 는 page 를 먼저 정한 뒤 쓴다 (`adoptSubtreeEntries`).
- 부모가 옮기거나 clip 을 바꾼 seed (바뀐 record) 는 그 새 문맥으로 자기 서브트리만 다시 기록한다 (`placeRegion` → `patchSubtree(id, context)` · `placementOnlyChange` — 부모 · 그리기 순서 · 스크롤 소유자 · layer 가 같을 때, `applyCommitSubtreeCommandPatch` `placedContext`). 가까운 조상으로 물러나지 않는다. page 를 옮기지 않은 프레임 크기 변화 (`pageGridChanged` 가 `unchanged`) 는 화면 전체를 다시 그리지 않는다 — patch 의 damage 가 프레임의 전 · 후 상자를 덮는다. 옮겨진 서브트리에 hit bounds 밖 paint (넘친 글자) 가 있으면 full 은 그대로다 (ADR-263 H1).
- idle 준비도 기록과 같은 예산을 확인한다. JS 수집·거리 계산·선택·정렬을 작은 묶음으로 중단하고 revision/camera 변경 시 취소한다. native 공간 질의·단일 Skia 호출까지 선점 가능하다고 간주하지 않는다.

- Canvas의 상속 가시성 판정은 bind/update 한 번 안에서 공유하되 다음 갱신으로 캐시를 넘기지 않는다. 부모 숨김·재부모화의 자손 갱신과 fixed/portal 구조는 유지한다.
  **Why (2026-11-04):** 626 records·깊이 20 fixture의 중복 가시성 검사 6,978회가 갱신 단위 memo로 620회가 됐다. 닫힌 portal을 구조에서 제거하면 재오픈·warmup의 span 경계가 깨질 수 있다.
