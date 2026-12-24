## [Canvas ≠ Preview 남은 차이 — 소수 좌표 요소 · 긴 단어와 줄 끝의 줄 나눔 · SearchField 지우기 버튼 · Gantt 선 폭] - 2026-12-24

### Fixed

- **소수 좌표에 놓인 요소**: 요소가 소수 좌표 (가운데 정렬 · 글자 폭에 밀린 자리 · inline 줄) 에 있어도 Canvas 가 상자 가장자리와 글자 줄을 Preview 와 같은 device px 에 그립니다. 전에는 Canvas 가 1 device px 이하로 어긋났습니다 — Gantt 도구막대의 기간 제목 (y 7.25) 이 200% 에서 1 device px, 1배 화면의 목록 머리글 「Task」 (y 55.5) 가 1 device px 위였고, 소수 좌표 상자의 가장자리는 두 device px 에 번졌습니다. 같은 화면 (Button · ActionButton · Checkbox · Gantt) 을 200% 로 재면 글자 12개 중 9개가 어긋나던 것이 글리프 가장자리 잡음 수준 (±1 device px, 위 · 아래가 따로) 만 남고, 상자의 큰 픽셀 차이는 9,082 → 1,528 로 줄었습니다.
  - **Why**: 브라우저는 상자 가장자리와 글자 줄의 위 끝을 **page 위의 자리**에서 device px 로 반올림합니다. Canvas 는 요소 그림을 요소 안 좌표로 기록해 두고 옮겨 그리기 때문에 (그림 캐시에 위치가 없음) 요소 안에서만 반올림했습니다. 이제 명령 실행기가 page 원점부터 layout 좌표를 더해 가며 그리는 자리의 page 좌표를 알려 주고, 그림 캐시의 키에 그 자리의 device px 안 위치 (1/64 단위) 를 넣습니다. device px 의 정수배로 옮긴 요소는 다시 기록하지 않습니다. 자식을 자르는 영역 (overflow clip) 도 같은 격자에 맞추고, 다시 그릴 영역과 그 영역에 칠이 닿는 이웃을 찾는 범위는 반올림으로 옮겨질 수 있는 반 device px 만큼 넓게 잡습니다. Gantt 쉬는 날의 빗금은 body 맨 위부터 이어지는 무늬라 격자에 맞추지 않고 (행마다 따로 맞추면 행 경계에서 끊깁니다), 빗금을 자르는 상자만 바탕과 같은 자리로 맞춥니다.
  - 아직 다른 경우: 브라우저는 `will-change: transform` (누를 수 있는 컴포넌트) · `contain: paint` · `contain: layout style` (가상 스크롤 Table · Gantt 의 행 · 칸 감싸개) 인 요소에서 소수분을 버리고 그 요소 원점부터 다시 반올림합니다 (실험 `snap.mjs` — 1배 · 2배). Canvas 는 이 경계를 모릅니다. 그런 요소가 소수 좌표에 있고 안쪽 자리도 소수일 때 1 device px 가 남습니다 — 1배 화면에서 inline 내용 아래에 놓인 Gantt 의 머리글 글자가 이 경우입니다 (2배 화면은 안쪽 자리가 device px 의 정수배라 맞습니다).
  - 위치: `apps/builder/src/builder/workspace/canvas/skia/paintGrid.ts` (신규) · `renderCommands.ts` (실행기 · 그림 키) · `nodePictureCache.ts` · `nodeRendererBorders.ts` (`renderBox`) · `textGlyphCentering.ts` (`snapLineTopToDevice`) · `packages/rendering/src/primitives/border.ts` (`snapBoxEdge` · `snapBoxRect` 의 원점) · `specShapeConverter.ts` (`offGrid` · clip 상자 표시) · `apps/builder/src/builder/catalogRuntime/tableTimelineShapes.ts` (칸 좌표 사전 맞춤 삭제)
- **token · 구간 서식이 든 글자의 긴 단어**: TokenField 값 · 「Break words」 를 준 RichText 에서 상자보다 긴 단어가 Preview 처럼 다음 줄에서 시작해 끊깁니다. 전에는 앞 낱말 줄의 남는 자리에서 바로 끊겨 TokenField (폭 240) 가 Canvas 5줄 / Preview 7줄이었고 상자 높이도 달랐습니다 — 이제 폭 200 · 240 · 280 · 330 에서 줄 수와 상자 높이가 같습니다. 레이아웃 측정도 같은 규칙을 따라, 「Break words」 Text 의 상자 높이가 그려진 줄 수와 맞습니다.
  - **Why**: 이런 글자는 줄바꿈 힌트 없이 CanvasKit 이 직접 줄을 나누는데, CanvasKit 은 긴 단어를 그 자리에서 끊고 CSS 는 다음 줄로 넘긴 뒤 끊습니다. 이제 배치한 문단의 줄 시작을 읽어, 줄 중간에서 시작해 끊긴 단어 앞의 공백을 줄바꿈으로 바꿉니다 (글자 수가 같아 구간 서식 · token 자리가 그대로입니다).
  - 아직 다른 경우: 상자보다 긴 URL 은 줄 끝 자리가 다릅니다 (Preview 는 들어가는 글자까지, Canvas 는 「/」 뒤에서 — 줄 수는 같음). 이런 글자의 줄 나눔 자리는 CanvasKit 의 규칙이고 Chrome 과 다릅니다.
  - 위치: `apps/builder/src/builder/workspace/canvas/utils/textWrapUtils.ts` (`breakBeforeSplitWord`) · `skia/nodeRendererText.ts` · `apps/builder/src/builder/catalogRuntime/textMeasure.ts`
- **줄 끝이 상자 폭에 걸리는 줄**: 줄 끝이 상자 폭에 1px 안쪽으로 걸리는 문장이 Preview 와 같은 낱말에서 줄을 바꿉니다. 전에는 Canvas 가 한 낱말을 더 올렸습니다 (TextArea 폭 150: Preview 「lazy dog and」 / Canvas 「lazy dog and keeps」). TextArea 문장을 폭 72개 (영문 · 한글 각각) 에서 대조해 모두 같습니다.
  - **Why**: 줄바꿈 힌트를 정하는 Canvas 2D 측정에는 서체 기능이 없어 줄을 조금 좁게 봅니다. 이제 힌트대로 배치한 문단의 줄 폭 (그리는 서체의 측정) 을 읽어, 상자를 넘는 줄이 있으면 힌트를 버리고 그리는 서체의 측정으로 줄을 다시 나눕니다. 넘는 줄이 없으면 문단을 다시 만들지 않습니다.
  - 위치: `textWrapUtils.ts` (`hintedLinesFit`) · `skia/nodeRendererText.ts`
- **상자보다 긴 낱말이 든 글**: 상자보다 긴 낱말 (긴 영어 단어 · URL) 이 있어도 그 낱말만 상자 밖으로 나가고 나머지 줄은 상자 폭에서 바뀝니다 — 상자 높이도 그려진 줄 수와 같습니다. 전에는 긴 낱말의 끝 글자 하나가 다음 줄로 떨어졌고 (「antidisestablishmentarianis / m」), 레이아웃은 모든 줄을 긴 낱말 폭으로 세어 상자가 글보다 낮았습니다.
  - **Why**: CanvasKit 문단은 모든 줄에 폭이 하나라, 긴 낱말이 들어갈 폭으로 배치하면 다른 줄도 그 폭까지 채웁니다. 이제 그리는 문단의 낱말 폭으로 줄을 정해 줄바꿈으로 알려 주고, 측정도 같은 줄을 셉니다 (재측정은 긴 낱말 폭이 아니라 상자 폭을 넘깁니다). 문단은 배치 폭을 정수로 내리므로 가장 넓은 줄의 폭을 올림해 줍니다.
  - 위치: `textWrapUtils.ts` (`tellNormalLines` · `paragraphRangeWidth`) · `skia/nodeRendererText.ts` · `catalogRuntime/textMeasure.ts` · `packages/shared/src/catalog/runtime/compositionRoot.ts` (`rewrap`)
- **하이픈이 든 낱말 · URL 의 줄 나눔**: 「state-of-the-art」 같은 낱말과 쿼리가 붙은 URL 이 Preview 와 같은 자리 (하이픈 뒤) 에서 줄을 바꿉니다. 전에는 폭에 따라 하이픈이 다음 줄 처음으로 갔습니다 (Preview 「state- / of-the-art」 · Canvas 「state-of / -the-art」 — 하이픈 문장을 폭 36개로 재면 5개가 달랐습니다). URL 이 든 글의 상자 높이도 그려진 줄 수와 같습니다 (전: 한 줄 낮아 마지막 줄이 아래 요소에 가렸습니다).
  - **Why**: 줄바꿈 힌트를 줄 전체 폭으로 다시 확인하는 단계가 토큰을 하나씩 옮겼습니다 — 넘친 줄에서 하이픈만 내리거나, 다음 줄의 낱말만 당기고 하이픈을 남겼습니다. 이제 줄은 「낱말 + 뒤따르는 하이픈 · 기호」 단위로만 자르고 당깁니다. 레이아웃 측정은 URL 을 「/」 뒤에서 끊어 세던 것을, 그리기와 같은 낱말 단위로 셉니다.
  - 위치: `apps/builder/src/builder/workspace/canvas/utils/canvas2dSegmentCache.ts` (`verifyLines`) · `textWrapUtils.ts` (`tellNormalLines` · `hintedLinesFit`) · `catalogRuntime/textMeasure.ts` (`mayHoldLongToken`)
- **SearchField 지우기 버튼**: 값이 있는 SearchField 의 지우기 버튼이 Canvas 에서도 투명한 바탕 위의 × 로 그려집니다. 전에는 큰 검은 타원이었습니다 (× 가 같은 색이라 보이지 않음).
  - **Why**: Button rule 에는 「SearchField 의 부품이면 투명」 가지가 있고 Preview 는 시트로 그것을 읽는데, Canvas 의 일반 Button 그리기는 rule 의 조건 가지가 아니라 해석된 기본 칠 (`primary`) 을 그렸습니다 (2026-11-06 에 색의 주인을 template 에서 rule 로 옮기며 Canvas 쪽이 빠짐). 이제 이 버튼도 picker trigger 처럼 rule 의 상태 트리로 그립니다 — disabled · focus 표시도 같이 맞습니다.
  - 위치: `apps/builder/src/builder/catalogRuntime/canvasBinding.ts` (`ruleDrawnPart` · `rulePartNodeData`)

### Changed

- **Gantt 시간축의 선 폭을 테마에서 읽습니다**: 날짜 격자 · 오늘 선 · 단 사이 선과 눈금 · 의존선 · 진행 끝 선 · 화면 밖 버튼의 테두리 · 목록 머리글의 끝 선이 테마의 thin 테두리 폭 (`{border.width.thin}`) 을 읽습니다 — Canvas 는 그 px, Preview 는 `var(--border-width-thin)`. 전에는 양쪽 코드에 `1` · `1px` 로 적혀 있었습니다. 기본 테마에서 화면 결과는 같습니다.
  - 위치: `packages/shared/src/catalog/runtime/tableCellMerge.ts` (`CATALOG_GANTT_LINE`) · `tableTimelineColumn.components.tsx` · `ganttTrackBackground.ts` · `domBinding.runtime.ts` · `apps/builder/src/builder/catalogRuntime/tableTimelineShapes.ts` · `ruleShapes.ts` · 시각 비교 기준 `apps/builder/tests/adr248-g3/adr335-dom/gantt.json`

### Infrastructure

- **픽셀 대조는 실제 화면 배율로**: `cross-check` 지침에 「글자 · 선의 device px 자리를 잴 때는 launch 인자 `--force-device-scale-factor` 로 실제 배율을 준다」 를 넣었습니다. 배율을 에뮬레이션으로만 주면 Preview iframe 만 1배 격자로 그려져 Canvas 와 0.5 css px 어긋나 보입니다 — 독립 확인이 Gantt 머리글을 이 방식으로 재고 두 번 FAIL 로 보고했습니다 (실제 1배 · 2배 화면에서는 일치).
  - 위치: `.claude/skills/cross-check/SKILL.md`
