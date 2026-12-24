---
description: Canvas 글자 · 서체 대칭 항목 (Skeleton 막대 · OpenType 기능 · 서체 대체 · CJK locale) — canvas-rendering.md 에서 분리
paths:
  - "apps/builder/src/builder/workspace/canvas/utils/*.ts*"
  - "apps/builder/src/builder/workspace/canvas/skia/*[Tt]ext*.ts"
  - "apps/builder/src/builder/workspace/canvas/skia/*[Ff]ont*.ts"
  - "apps/builder/src/builder/workspace/canvas/skia/skeletonLines*.ts"
  - "apps/builder/src/builder/catalogRuntime/textMeasure.ts"
  - "packages/rendering/src/renderers/utils/*.ts*"
---

# Canvas 렌더링 규칙 — 글자 · 서체

> [canvas-rendering.md](canvas-rendering.md) 에서 분리 (2026-12-15) — 텍스트 측정 동기화 (§3) 는 원래 파일. 항목에서 뺀 사건 · 실측 기록 (Why) 일부는 [rule-why/canvas-rendering.md](../skills/composition-patterns/reference/rule-why/canvas-rendering.md).

- Skeleton 로딩 글자의 Canvas 막대는 DOM 로딩 span 의 줄 상자를 따른다 — 높이 = span 자기 서체 content area (`measureFontBox`, 줄 baseline 기준), `pre` · `pre-wrap` 은 줄 끝 공백 포함, 말줄임은 host padding box 끝 (`skeletonLines.ts`). host 장식선은 시트가 투명으로 지운다.

- 글자 모양 입력 (OpenType 기능 · 가변 축) 은 서체 이름으로 가르지 않고 CSS 규칙 하나로 두 consumer 에 준다 — 기능은 `CATALOG_FONT_FEATURES` 를 Canvas paragraph 와 문서 root (`applyCatalogPreviewTheme`) 가 읽고, 축은 `cssFontVariations` (`wght` · `wdth` · `opsz` = 글자 크기) 를 측정 · 그리기가 쓴다. **Why (2026-11-09):** Publish 에 기능이 없어 Pretendard 14px 문장이 Canvas 343.35 / DOM 341.80 으로 Label 줄 나눔이 갈렸고, Canvas 가 `opsz` 를 빼 Inter 16px 이 531.26 / 525.86 이었다 (`wdth` 는 Adobe Clean 에만 넘기는 분기였다). 게이트 `documentFontFeatures` · `variableFontAxes` (내장 서체 전부).

- rule 텍스트 leaf가 part rule의 `whiteSpace`를 받으면 지원 판정과 실제 text shape 전달을 함께 연결한다.

- Preview 전역 reset의 font smoothing은 실제 Publish stylesheet와 같은 값을 상속한다.

- inline fragment의 baseline과 폭은 엔진 출력에서 paint까지 보존한다. CSS line-box 메트릭은 같은 typography의 실제 측정값을 캐시하며, 메트릭 없는 측정기의 firstBaseline을 임의 비율로 덮지 않는다.

- Design의 typography 표시와 px 줄 높이 쓰기는 renderer와 같은 `derivedProps` 우선순위를 사용한다.

- FontMgr용 내부 family alias는 Paragraph 등록에만 사용한다. Typeface 저장소의 font box는 등록된 family와 weight/style로 조회한다.

- Canvas는 OS 글꼴을 읽지 못한다. 글리프가 없는 글자는 `fontFamilies` 목록의 다음 등록 서체로만 대체되므로, 문서 기본 서체 (Pretendard) 를 `catalogFontFamilies` 와 `catalogCssFontFamily` 양쪽 목록 끝에 둔다. **Why (2026-11-07):** 영문 전용 서체의 한글이 DOM은 시스템 글꼴, Canvas는 ☒ 로 갈렸다. `enableFontFallback` 은 등록 서체를 자동 탐색하지 않는다 (CanvasKit 실측).
- CSS normal 서체 폭을 Canvas의 variable font 축에도 명시한다.
- CJK의 동일 face·subset과 사이트 locale을 측정·페인트에 함께 전달한다. **Why (2026-11-06):** 같은 한국어 font bytes라도 DOM `lang=ko-KR`의 OpenType `locl`이 Canvas에서 빠지면 공백 advance가 달라졌다. 새 글자 subset은 같은 variant를 교체하고 FontCollection·측정 캐시를 함께 갱신한다.

- RAC SelectValue가 목록 Text를 재사용하면 선택값 context에서 typography를 상속하고 목록 context의 inline 크기를 그대로 가져오지 않는다.

- Canvas 글자의 세로 자리는 CSS 줄 상자다 (2026-12-24): baseline 은 같은 서체 · 줄 높이의 DOM 줄 상자를 재서 쓰고 (`measureCssLineBox` — 브라우저는 ascent · descent 와 줄 위 여백을 device px 로 다룬다. DOM 이 없는 환경은 같은 규칙의 식 `cssLineBoxBaseline`. 보정은 1px 이내만 한다 (`baselineCorrection`) — 더 벌어지면 큰 run 이 줄을 키운 것이라 문단의 baseline 을 그대로 쓴다), 줄 상자의 위 끝은 device px 에 맞춘다 (`snapLineTopToDevice` — 요소 안 좌표 기준). shape 글자의 노드에는 자리를 잡은 줄 높이가 늘 실린다 (`specShapeConverter.ts`) — 빠지면 baseline 계산이 건너뛰어 0.5px 위에 그려진다. 서체 목록의 generic 이름 (`sans-serif`) 은 그리기 전에 뺀다 (CanvasKit 은 못 읽고, baseline 은 같은 목록으로 잰다). 요소 자체가 소수 좌표에 있으면 Preview 와 1 device px 이하로 어긋난다 — 노드 picture 가 위치와 무관하게 기록되기 때문이다 (`nodePictureCache.ts`).
- Canvas 글자의 색은 paint 의 shader 로, 투명도는 paint 의 alpha 로 준다 (`textInkPaint.ts` `withTextInk`, 2026-12-24) — 색을 text style 에 두면 CanvasKit 이 색 밝기에 따라 글리프 덮임을 바꿔 어두운 글자는 가늘게 (0.94 배), 흰 글자는 굵게 (1.11 배) 그린다. 컬러 글리프 (이모지) 는 shader 를 읽지 않고 paint 의 alpha 만 받는다. paragraph 의 글자 style 은 `pushRun` (token 글자는 `chipTextParagraph`) 이 `withTextInk` 로 넣는다 (`nodeRendererText.ts`).
- 여러 줄 힌트를 CanvasKit 이 더 끊어 자기 측정으로 다시 끊은 문단 (`rebreaksHintedLines`) 은 「오발 줄바꿈 교정」 (`expectsOneLine`) 에서 뺀다 — 긴 단어가 없으면 글자가 원문 그대로라, 빼지 않으면 여러 줄 문장이 한 줄로 합쳐진다.
- 줄바꿈 없는 글자의 가운데 · 오른쪽 정렬은 `resolveNowrapAlignOffset` 한 곳이 정한다 — 문단은 자기 폭을 올림한 폭으로 다시 배치되므로 그 안의 정렬분을 되돌려야 한다 (상자 폭 = 글자 폭일 때도).
