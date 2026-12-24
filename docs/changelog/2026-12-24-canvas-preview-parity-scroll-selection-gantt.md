## [Canvas ≠ Preview 남은 차이 — 스크롤바 · Table · Tree 선택 · Gantt 선 · ListBox 테두리 · 사진 크기 · SVG] - 2026-12-24

### Changed

- **넘친 상자의 스크롤바**: Canvas 는 넘친 상자 (Table · Overflow auto · scroll) 의 스크롤바를 정지 상태에서 그리지 않습니다. Canvas 에서 그 상자를 스크롤하면 스크롤한 축의 thumb 만 0.6초 동안 보입니다 (굵기 7 · 테두리 안쪽에서 2 · 검정 50%, dark 는 흰색 50%, track 없음 — 길이 · 위치는 Chrome 의 overlay 스크롤바와 같습니다). 전에는 굵기 8 의 막대와 track 을 늘 그렸습니다.
  - **Why**: Preview · Publish 는 브라우저 기본 스크롤바이고 (S2 도 모양을 정하지 않습니다), macOS · 모바일의 기본인 overlay 스크롤바는 스크롤할 때만 보입니다. Canvas 만 늘 그려 정지 화면이 달랐습니다.
  - 「스크롤바 항상 표시」 (classic) 환경의 Preview 와는 여전히 다릅니다 — 그 환경의 막대는 내용 폭을 차지합니다.
  - 위치: `apps/builder/src/builder/catalogRuntime/canvasOverflow.ts` (`createCatalogScrollbarLinger`) · `canvasBinding.ts` · `workspace/canvas/skia/nodeRendererShapes.ts` `renderScrollbar` · `propertyNodes.ts`

### Fixed

- **Table 「Selection style」 highlight**: 선택한 행이 Canvas 에서도 옅은 accent 바탕 · 기본 글자색이고, 맞닿은 선택 행 묶음의 둘레에 1px accent 선이 그려집니다. 전에는 Canvas 가 checkbox 방식처럼 진한 accent 바탕 · 흰 글자로 그렸습니다.
  - **Why**: highlight 값이 Table rule 의 CSS 선택자 블록에만 있었고, Canvas 의 Row 는 표의 selectionStyle 과 이웃 행의 선택을 받지 않았습니다.
  - 위치: `packages/rendering/src/primitives/tableSelection.ts` (rule 과 Canvas 가 같이 읽는 값) · `packages/shared/src/catalog/runtime/presence.ts` `catalogFlatRowJoins` · `rulePaint.ts` · `packages/rendering/src/renderers/buildCatalogShapes.ts`
- **Tree 의 선택 행 모서리**: 선택한 행의 모서리가 Canvas 에서도 둥글고 (4), 맞닿은 선택 행 사이는 직각입니다 — 펼친 부모와 첫 자식, 마지막 자식과 다음 행도 맞닿은 행입니다. 전에는 Canvas 가 늘 직각으로 그렸습니다.
  - **Why**: Canvas 의 행 모서리 값 (`{radius.none}`) 이 시트의 값 (`--radius-sm`) 과 따로 있었고, 이웃 행의 선택을 받지 않았습니다.
  - 위치: `packages/shared/src/catalog/rule/treeDom.ts` `TREE_ROW_RADIUS` · `presence.ts` `catalogFlatRowJoins`
- **Tree 의 선택된 부모 행의 펼침 화살표**: Canvas 에서도 행의 글자색입니다. 전에는 흰색으로 그려 옅은 선택 바탕 위에서 거의 보이지 않았습니다.
  - **Why**: TreeItem rule 이 선택 상태의 글자색을 비워 두어, Canvas 의 화살표가 그 버튼 자신의 색 (흰색) 으로 그려졌습니다.
  - 위치: `packages/shared/src/catalog/generated/componentRulesTable.ts` TreeItem `paint.color`
- **ListBox 바깥 테두리**: Canvas 가 0.5px 로 그립니다. 전에는 1px 로 그려 Preview 의 두 배 굵기였습니다 (배치는 0.5px 로 같았습니다).
  - **Why**: Canvas 칠이 테두리 폭을 size 값에서만 읽고 없으면 1px 로 두었습니다. 배치는 rule 의 container 폭을 먼저 읽습니다.
  - 위치: `packages/shared/src/catalog/runtime/rulePaint.ts` `catalogRulePaint`
- **Gantt 의 선**: ① 시간축 머리글 아래 선의 색이 양쪽 같습니다 (Canvas 가 한 번 더 그려 덮던 선을 지움). ② 머리글 두 단 사이 선이 같은 자리입니다 (Canvas 가 0.5px 아래). ③ 고정된 이름 열의 끝 선이 양쪽 모두 행마다 곧게 끊깁니다 — Preview 는 선 끝이 휘었고, Canvas 는 묶음 행 아래에서 이어졌습니다. ④ 묶음 행 아래 주말 칸의 진한 띠와 눈금의 점이 없어졌습니다. ⑤ 묶음 행의 막대 · 이름이 0.5px 아래에 있던 것이 맞춰졌습니다 — 「Grid lines」 Both directions 에서 묶음 행의 이름 · 펼침 화살표도 같습니다. ⑥ 목록 열 머리글 (「작업」) 의 글자 · 메뉴 아이콘이 0.5px 아래에 있던 것이 맞춰졌습니다.
  - **Why**: Canvas 의 묶음 행은 행 줄 1px 를 칸 안에 두어 칸이 41 이었고 (다른 행 · Preview 는 40), 시간축이 그 줄 자리까지 자기 상자로 읽었습니다. Preview 는 수동 CSS 가 칸에 모서리 2px 를 주었습니다 (Cell rule 에 없는 값).
  - **Why (Both directions)**: 묶음 행의 칸은 행 줄을 자기 아래 테두리로 갖습니다. Canvas 가 칸이 직접 그리는 글자 · 화살표를 테두리까지 포함한 상자의 가운데에 놓았고, Preview 는 테두리를 뺀 상자의 가운데에 놓습니다. 위 · 아래 테두리 폭이 다른 상자는 그 사이의 가운데에 놓습니다.
  - **Why (목록 열 머리글)**: Preview 는 머리글 아래 선을 가진 상자 안에서 선을 뺀 자리의 가운데에 내용을 놓고, Canvas 는 머리글 전체의 가운데에 놓았습니다. 선 폭은 한 값 (`CATALOG_GANTT_LIST_HEADER_LINE`) 을 Preview 의 테두리 · Canvas 의 선 · 배치가 같이 읽습니다.
  - 위치: `apps/builder/src/builder/catalogRuntime/tableTimelineShapes.ts` · `packages/shared/src/catalog/resolution/tableColumns.ts` (`gap`) · `packages/shared/src/components/styles/Table.css` · `apps/builder/src/builder/workspace/canvas/skia/specShapeConverter.ts` · `packages/rendering/src/renderers/buildCatalogShapes.ts` (`contentInsetY`) · `apps/builder/src/builder/catalogRuntime/ruleShapes.ts` · `packages/shared/src/catalog/runtime/compositionRoot.ts` · `tableCellMerge.ts`
- **CORS 헤더 없는 사진**: 다른 서버의 사진이 CORS 헤더 없이 응답해도 Canvas 의 Image 가 사진 크기를 갖습니다 (폭 Fit content 가 0 이 아니라 사진 폭). 그림은 Canvas 에 그려지지 않고 자리 표시로 남습니다 — 브라우저가 헤더 없는 사진의 픽셀을 내주지 않습니다. 받지 못한 주소는 편집할 때마다 다시 요청하지 않습니다.
  - 위치: `apps/builder/src/builder/workspace/canvas/skia/imageCache.ts`
- **늘인 상자 안의 SVG**: viewBox 밖으로 나간 그림과, 원본 비율이 viewBox 와 다른 `slice` SVG 가 Canvas 에서도 Preview 와 같은 범위로 그려집니다. 전에는 원본 크기로 한 번 그린 그림을 놓아, 상자에 보여야 할 부분이 잘렸습니다.
  - **Why**: 늘인 상자에서는 상자가 SVG 의 viewport 입니다. Canvas 가 상자 비율의 viewport 로 다시 그립니다 (크기를 바꾸는 동안은 전 그림, 멈추면 새 그림).
  - 위치: `imageCache.ts` (`getVectorViewportImage`) · `apps/builder/src/builder/panels/styles/utils/fillToSkia.ts`
- **빈 slot 표시가 상자 밖으로**: 높이 0 인 빈 slot (Table 의 빈 footer) 의 빗금 띠가 자르는 조상 밖으로 나가지 않습니다. 전에는 Fit content Table 이나 끝까지 스크롤한 Table 아래의 다른 요소를 덮었습니다 (편집 표시 — Preview 에는 없음).
  - 위치: `apps/builder/src/builder/workspace/canvas/catalog/catalogChrome.ts` · `catalogOverlay.ts`
- **Calendar 의 오늘**: Canvas 가 오늘 날짜 숫자를 굵게 그리지 않고, 오늘 점이 1px 위로 올라가 Preview 와 같습니다.
  - **Why**: 굵게는 rule · S2 에 없는 Canvas 만의 값이었습니다.
  - 위치: `packages/rendering/src/renderers/skiaPrimitives.ts`
