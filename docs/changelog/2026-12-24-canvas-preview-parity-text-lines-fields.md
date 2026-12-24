## [Canvas ≠ Preview 남은 차이 — 글자 위치 · 글자 굵기 · Gantt 선 · TextArea · SelectBox · page 외곽선] - 2026-12-24

### Fixed

- **Canvas 글자의 세로 자리**: 컴포넌트가 직접 그리는 글자 (Calendar 의 요일 · 날짜, Avatar 이니셜, Gantt 의 막대 라벨 · 화면 밖 막대 「›」 · 시간축 날짜) 가 Preview 와 같은 높이에 그려집니다. 전에는 Canvas 가 0.5px 위였습니다 (200% 에서 Gantt 날짜는 1 device px, 라벨은 2 ~ 3 device px).
  - **Why**: ① 줄 높이를 적지 않은 글자는 기본 줄 높이로 자리를 잡으면서 그리기에는 줄 높이를 넘기지 않아 CSS baseline 계산이 빠졌습니다. ② Gantt · EventCalendar 의 글자는 서체 기본값이 `sans-serif` 라 그리기는 Pretendard, baseline 계산은 OS 서체로 했습니다. ③ baseline 식이 css px 로 반올림했습니다 — 브라우저는 서체의 ascent · descent 와 줄 위 여백을 device px 로 다룹니다. 이제 baseline 은 같은 서체 · 줄 높이의 DOM 줄 상자를 재서 쓰고, 줄 상자의 위 끝은 device px 에 맞춥니다.
  - 소수 좌표에 놓인 요소 (가운데 정렬로 y 가 x.25 가 되는 글자 · 버튼) 는 여전히 다릅니다 — Preview 는 그 요소의 위 끝을 device px 에 맞춰 그리고 Canvas 는 소수 그대로 그립니다 (100% 에서 0.5 device px 이하, 200% 에서 1 device px). Gantt 도구막대의 기간 제목이 이 경우입니다 (전에는 식의 오차와 상쇄되어 맞아 보였습니다).
  - 위치: `apps/builder/src/builder/workspace/canvas/skia/nodeRendererText.ts` (`cssBaselineShift` · `computeDrawY`) · `textGlyphCentering.ts` · `specShapeConverter.ts` · `apps/builder/src/builder/catalogRuntime/ruleShapes.ts`
- **가운데 정렬 버튼 글자의 가로 자리**: ActionButton · ToggleButton · Pagination 과 Gantt · EventCalendar 도구막대의 글자가 Preview 와 같은 자리에서 시작합니다. 전에는 Canvas 가 0.5 ~ 1px 오른쪽이었습니다.
  - **Why**: 줄바꿈 없는 글자는 자기 폭을 올림한 폭으로 다시 배치되는데, 가운데 정렬이 그 남는 폭의 절반만큼 글자를 밀었습니다. 상자가 글자보다 넓을 때만 되돌리고 있었습니다.
  - 위치: `textGlyphCentering.ts` `resolveNowrapAlignOffset`
- **Canvas 글자의 굵기**: 글자색과 상관없이 같은 굵기로 그려집니다. 전에는 어두운 글자가 Preview 보다 가늘고 (잉크 0.94 배) 흰 글자가 굵었습니다 (1.11 배) — 이제 둘 다 1.01 ~ 1.03 배입니다.
  - **Why**: CanvasKit 은 글자 paint 의 색 밝기에 따라 글리프 덮임을 보정합니다. 색을 paint 의 shader 로 주면 밝기를 읽지 못해 모든 색이 같은 덮임으로 그려집니다 (색 값은 그대로). 투명도는 paint 의 alpha 로 줍니다 — 컬러 글리프 (이모지) 는 shader 를 읽지 않고 paint 의 alpha 만 받습니다. TokenField 의 token 글자도 같은 paint 로 그립니다.
  - 위치: `apps/builder/src/builder/workspace/canvas/skia/textInkPaint.ts` (신규) · `nodeRendererText.ts`
- **Gantt 의 선과 무늬**: ① 날짜 경계선 · 오늘 선 · 막대의 양 끝이 Canvas 에서도 device px 에 맞아 선명합니다 (전에는 두 device px 에 걸쳐 번졌습니다). ② 행 줄 자리에서 끊기던 주말 빗금이 이어집니다. ③ 화면 밖 막대를 가리키는 원형 버튼이 Preview 와 같은 크기이고 (전에는 지름이 1px 작았습니다), 그 안의 「‹」 · 「›」 가 같은 굵기입니다 (전에는 Canvas 만 400).
  - **Why**: ① Canvas 는 상자 가장자리를 소수 좌표 그대로 칠했고, 브라우저는 상자의 각 변을 device px 로 반올림합니다. ② 자식을 잘라 그리는 상자의 크기를 요소 크기로 덮어써 빗금 상자의 마지막 1px 가 잘렸습니다. ③ 원의 반지름에서 선의 절반을 뺐는데 Canvas 의 원은 선을 안쪽에 그립니다. 버튼은 Preview 에서 RAC Button 이라 Button 시트의 굵기 (500) 를 받는데 Canvas 는 기본 400 으로 그렸습니다 — 이제 Button rule 의 값을 읽습니다.
  - 위치: `packages/rendering/src/primitives/border.ts` (`snapBoxRect`) · `apps/builder/src/builder/catalogRuntime/tableTimelineShapes.ts` · `apps/builder/src/builder/workspace/canvas/skia/renderCommands.ts` (`updateTextChildren`)
- **TextArea 의 긴 값**: Canvas 가 상자를 넘는 줄을 상자에서 자르고 (Preview 의 스크롤 맨 위와 같은 그림), 띄어쓰기 없는 긴 단어를 상자 폭에서 끊습니다. 전에는 넘는 줄을 상자 아래로 그리고, 긴 단어를 한 줄로 상자 밖까지 그렸습니다. Preview 의 textarea 에는 크기 조절 손잡이가 없어졌습니다 (S2 `resize: none`).
  - **Why**: `<textarea>` 의 자르기 · 단어 끊기는 브라우저 기본값이라 rule 에 없었고 Canvas 는 읽을 값이 없었습니다. Input rule 의 `<textarea>` 블록과 TextArea part rule 에 적어 두 쪽이 같은 값을 읽습니다. 끊는 자리는 그리는 서체 측정으로 정합니다 (줄바꿈 힌트의 Canvas 2D 측정에는 서체 기능이 빠져 한 글자만 따로 떨어졌습니다).
  - 긴 단어 앞에 다른 낱말이 있으면 Canvas 도 긴 단어를 다음 줄로 넘긴 뒤 끊습니다 (「Alpha / antidis…」). 전에는 앞 줄의 남는 자리에 첫 글자를 당겨 「Alpha a / ntidis…」 로 그렸습니다 — Styles 「Break words」 를 준 Text 도 같습니다. 줄바꿈 힌트의 검증 단계가 끊은 단어의 첫 글자를 낱말처럼 앞 줄로 당겼습니다 (`canvas2dSegmentCache.ts` `verifyLines`).
  - TokenField 는 이 경우가 아직 다릅니다 (Canvas 「Alpha antidis… / …」 5줄, Preview 「Alpha / antidis…」 7줄 — 상자 높이도 다름). token 이 든 글자는 줄바꿈 힌트 없이 CanvasKit 이 직접 끊는데, CanvasKit 은 상자보다 긴 단어를 그 줄의 남는 자리에서 바로 끊습니다. 긴 단어만 있는 값은 같습니다.
  - 줄 끝이 상자 폭에 1px 안쪽으로 걸리는 문장은 여전히 한 단어 차이로 다르게 끊길 수 있습니다 (TextArea 폭 36개 중 1개에서 관찰) — Canvas 의 줄바꿈 힌트는 서체 기능 없이 재서 Preview 보다 조금 좁게 봅니다. 줄바꿈하는 모든 글자에 해당하는 전부터 있던 차이입니다.
  - 위치: `packages/shared/src/catalog/generated/componentRulesTable.ts` (Input `&:is(textarea)`) · `packages/shared/src/catalog/document/rulePartRules.ts` · `apps/builder/src/builder/catalogRuntime/canvasBinding.ts` (`inputClips`) · `nodeRendererText.ts`
- **TokenField 의 긴 값**: 띄어쓰기 없는 긴 값이 Canvas 에서도 여러 줄로 끊기고 상자가 그만큼 높아집니다 (전에는 한 줄 높이). 입력 글자의 굵기가 Preview 와 같습니다 (전에는 Canvas 만 500).
  - **Why**: TokenInput rule 의 `overflow-wrap: anywhere` 가 Canvas 상자 값 목록에 없어 버려졌고, rule 에 글자 굵기가 없어 Canvas 가 대체값 500 으로 그렸습니다.
  - 위치: `packages/shared/src/catalog/resolvers/resolveCatalogRuleCanvasBox.ts` · `packages/shared/src/catalog/document/ruleDefinition.ts` · `componentRulesTable.ts` (TokenInput)
- **ProgressBar · Meter · Slider 의 값 글자 굵기**: FileUpload 파일 행의 「2.4 MB · 60%」 (ProgressBar 의 값), Meter · ProgressBar 의 「60%」, Slider 의 값이 Canvas 에서도 Preview 와 같은 굵기 (400) 입니다. 전에는 Canvas 만 500 이라 잉크가 1.2배였고 글자 폭도 100% 에서 1.5px 넓었습니다.
  - **Why**: 값 글자 rule (ProgressBarValue · MeterValue · SliderOutput) 에 굵기가 없어 Canvas 가 대체값 500 으로 그렸습니다 (TokenField 와 같은 원인). rule 에 400 을 적었습니다 — Preview 는 시트에 굵기가 없어 page 의 400 을 받습니다.
  - 위치: `packages/shared/src/catalog/generated/componentRulesTable.ts` (ProgressBarValue · MeterValue · SliderOutput)
- **가로 SelectBox 에서 그림을 지웠을 때**: Preview 의 제목과 설명이 겹치지 않습니다 (Canvas 와 같은 자리).
  - **Why**: SelectBoxGroup 이 SelectBox 에 주는 방향별 값이 Preview 의 요소 inline style 로도 나가, 시트의 「그림 없음」 행 규칙을 덮었습니다. 이제 그 값은 시트만 그리고 문서에 작성한 값만 inline 으로 나갑니다. SelectBoxGroup 이 방향별로 주는 값 위에 작성한 값은 정의 기본값과 같아도 inline 에 남습니다 (없으면 시트의 방향 블록이 이깁니다). 시트 몫으로 보는 것은 지금 방향의 값뿐입니다 — 세로 상자에 작성한 여백이 가로 블록의 값과 같아도 inline 에 남습니다. 그 밖의 요소는 전과 같이 정의와 다른 값만 inline 으로 나갑니다.
  - 위치: `packages/shared/src/catalog/runtime/domBinding.runtime.ts` · `libraryVisual.ts` `catalogAuthoredLayout`
- **page 가장자리에 붙은 상자**: Canvas 의 page 외곽선이 page 안쪽 첫 device px 를 덮지 않습니다. Compare Mode 의 Preview 외곽선도 Canvas 와 같은 색 · 굵기 (화면 1px) 입니다.
  - **Why**: 외곽선을 page 상자 위에 걸쳐 그려 선의 절반이 page 안에 들어왔습니다.
  - 위치: `apps/builder/src/builder/workspace/canvas/catalog/catalogOverlay.ts` · `apps/builder/src/builder/workspace/Workspace.css` · `CatalogPreviewFrame.tsx`

### Changed

- **넘친 상자의 스크롤바**: Canvas 의 thumb 이 마지막 스크롤 0.5초 뒤부터 0.24초 동안 옅어지며 사라집니다 (브라우저 overlay 스크롤바와 같은 흐름). 전에는 0.6초에 바로 지워졌습니다.
  - 위치: `apps/builder/src/builder/catalogRuntime/canvasOverflow.ts` (`createCatalogScrollbarLinger`) · `canvasBinding.ts` · `workspace/canvas/skia/nodeRendererShapes.ts`
- **선 폭을 테마에서 읽습니다**: Gantt 목록 열 머리글의 아래 선과 Table highlight 선택 둘레 선은 테마의 thin 테두리 폭 (`{border.width.thin}`) 을, 묶음 행 칸의 줄 자리는 Cell rule 의 줄 폭을 읽습니다. 전 변경에서 넣은 고정값 1px 를 없앴습니다 — 화면 결과는 같습니다.
  - 위치: `packages/shared/src/catalog/runtime/tableCellMerge.ts` · `packages/rendering/src/primitives/tableSelection.ts`
