---
description: 엔진 소속 배치 기능과 그 TS 입력 · Canvas 소비 파일 작업 시 적용 — display: contents · position (absolute · fixed · sticky) · inline 자식 · waterfall (masonry) 의 엔진↔TS 소유 경계
paths:
  - "packages/engine/**"
  - "apps/builder/tests/parity/**"
  - "packages/shared/src/catalog/runtime/compositionRoot.ts"
  - "packages/shared/src/catalog/runtime/presence.ts"
  - "packages/shared/src/catalog/runtime/inlineText.ts"
  - "packages/shared/src/catalog/runtime/waterfall.ts"
  - "apps/builder/src/builder/catalogRuntime/canvasBinding.ts"
  - "apps/builder/src/builder/workspace/canvas/layout/stickyResolver.ts"
  - "apps/builder/src/builder/workspace/canvas/wasm-bindings/engine*.ts"
---

# 레이아웃 엔진 규칙 — 엔진 소속 배치 (contents · position · inline · waterfall)

> [layout-engine.md](layout-engine.md) 에서 글자 그대로 나눈 파일 (2026-12-15) — 엔진이 소유하고 TS 는 입력 (`styleOf`) · 소비 (Canvas) 만 하는 배치 기능. 실측 · oracle 전문은 [정합 원장](../skills/composition-patterns/reference/layout-css-parity-ledger.md), TS 경계 일반 (재계산 경로 · 직렬화 계약 · TS 잔존 계약) 은 layout-engine.md, 엔진 알고리즘 불변식 · 색인은 [layout-engine-css-parity.md](layout-engine-css-parity.md).

## display: contents — 엔진 소속 (ADR-256 Phase 6g, 2026-10-08)

- 요소가 없는 RAC 부품 (Autocomplete) 은 rule 의 `display: contents` 로 엔진에 간다. 엔진이 CSS-DISPLAY-3 §2.5 를 구현한다 — `solve_node` 가 자식 목록을 펼치고 (`box_children`), 펼친 자식의 부모 판정 (blockify · block 부모 · flex/grid item) 은 상자가 있는 조상을 본다 (`layout_parent`). 배치 뒤 contents 노드는 자손 합집합 상자를 보고하고 자식 좌표는 그 상자 기준이다 (`settle_contents_children`) — 소비자 (`getGeometry` · Canvas) 가 부모 좌표를 더하는 계약 그대로.
- TS 에서 contents 를 흉내 내지 않는다 (부모 흐름 값을 복사한 상자 · 자식 재부모화 금지). 시험: `tree.rs` `contents_*` · `adr256AutocompleteNodeTree` (gap 가로 frame) · live `adr256-p6g-live.mjs` L-5 (Chrome oracle).

## position:absolute / fixed — 엔진 소속 + 의도적 미지원 경계 (ADR-164 Phase 2, 2026-07-25)

- out-of-flow 배치는 **엔진 구현** (`tree.rs::place_absolute_children` + `resolve_abs_axis`). TS 에서 absolute 배치 보정 재도입 금지.
- 양측 inset 으로 늘어난 auto 크기 absolute 상자는 **늘어난 상자로** 자기 absolute 자식을 다시 놓는다 (CSS 2 §10.1).
- **양쪽 inset + 자기 정렬 (ADR-275)**: `justify-self` · `align-self` 가 stretch · normal · auto 가 아니면 auto 크기는 fit-content 로 두고 inset 영역 안에 정렬한다. `unsafe` 만 넘칠 때 그대로, 접두 없음 · `safe` 는 containing block 안으로 당긴다. 늘이기 제외 판정 (`size_fixed_*`) 과 padding · border 가산 판정 (`has_*`) 을 합치지 않는다.
- **static position (inset 없음)**: flex · grid 부모에서는 혼자인 item 의 정렬 자리 (`static_alignment` — grid 가 containing block 이면 padding box), block 부모에서만 앞 형제 아래다. 게이트 parity `absoluteStaticPosition`.
- **containing block 조상 체인**: 부모가 `position: static` 을 **명시**할 때만 가장 가까운 positioned 조상의 padding box 기준 (`place_static_descendant_absolutes`). `static` 은 catalog 가 positioned 부품 상자 안의 layout frame 과 page body 의 내용 상자에 싣는다 (`catalogStaticPartFrame` · `pageBodySplit`) — 위치 미지정 부모는 직계 부모 기준. 그 조상이 놓을 자식은 명시 static 부모가 자기 상자로 먼저 풀지 않는다 (`absolutes_placed_by_ancestor`). **Why (2026-11-21)**: 두 번 다른 available 로 풀려 한 칸 skip 캐시를 번갈아 덮었다 — page body 의 absolute 자식 600 개가 편집마다 두 번씩 (9,076 → 18,076 solve).
- **`position: fixed` (ADR-275 Phase 7)**: viewport = page root 의 border-box 원점 + `set_viewport` 크기. 엔진은 정상 배치 뒤 `place_fixed_boxes` 가 다시 놓고, Canvas 는 page 층 (`FixedLayer`) 에서 그린다 — 부분 재기록 거부 → 다시 묶음. 미지원: transform · filter 조상.
- **`position: sticky` (ADR-267 · ADR-275 Phase 6)**: in-flow 그대로 배치 + 엔진 constraints (`getStickyConstraints`, owner = 가장 가까운 `is_scroll_container`) + Canvas `resolveStickyOffset`. TS 에서 sticky 위치를 재계산하지 않는다. 그리기 층 (z-index · sticky) 이 바뀐 record 는 장면을 다시 묶는다 (`canvasBinding.ts` `paint-order`).
- fixture: 기본형 `phase4_5` E11 · 저작 absolute `adr275PositionParity` · `absoluteSelfAlign` · `absoluteStretch` · 조상 체인 Rust `absolute_child_of_static_parent_uses_nearest_positioned_ancestor` · fixed `fixedPosition` · sticky `stickyPosition`. 전문 (실측 · oracle · Rust 시험 이름): [정합 원장](../skills/composition-patterns/reference/layout-css-parity-ledger.md) §부록 C.
- 남은 미지원 축 (fixed 의 transform · filter 조상 등) 은 실사용이 생기면 ADR-164 §4 조건부 규칙에 따라 해당 축만 엔진 구현 + fixture (새 ADR 불요)

## 실제 inline 자식의 측정과 배치 (2026-11-06)

`styleOf`는 `display:inline` 텍스트 leaf의 glyph cluster(UTF-16 범위·advance·높이·baseline)를
`NodeStyle.inlineText`로 전달한다. TS의 `.inline` provider는 글꼴만 측정하고 줄을 배치하지 않는다.
Rust `inline.rs`는 UAX14와 NBSP glue를 자식 경계에 걸쳐 처리하며 line/fragment를 결정한다.
현재 지원 경계는 직계 pure inline text와 atomic inline 자식만 있는 flow다. 중첩 inline 컨테이너,
block 혼합, 전체 bidi/vertical writing 지원으로 확대하지 않는다.

`getLayoutsBatch`의 5-float stride는 유지하고 `getInlineFragmentsBatch`가 sparse fragment를 전달한다.
Canvas의 원본 Text는 편집용 union box를 보존하고 paint 자식만 fragment별로 그린다. fragment를
기존 rule-text 중앙 정렬로 다시 늘리지 않는다. grid intrinsic 측정 snapshot에도 fragment를 보존하고,
inline solve 완료 때 dirty 플래그를 해제하여 다음 편집이 조상까지 전파되게 한다.

## 기타 규칙

- **waterfall = `grid-template-rows: masonry`**: CardView · GridList `layout: waterfall` 이면 `styleOf` 가 이 키워드를 보내고 엔진 `solve_grid_masonry` 가 놓는다. DOM 은 같은 규칙을 `runtime/waterfall.ts` `catalogWaterfallPlace` 가 한다 — lane 규칙을 바꾸면 Rust `masonry_lanes` 와 TS `catalogWaterfallLanes` 를 같이.
