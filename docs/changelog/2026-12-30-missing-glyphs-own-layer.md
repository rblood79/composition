## [Canvas 와 Preview 의 남은 차이 — 한자 · 이모지 · 낮은 상자 · 소수 자리] - 2026-12-30

### Fixed

- **한자 · 이모지 · 태국어 · 힌디어처럼 글꼴 파일에 없는 글자가 Canvas 에서 네모로 보이던 것**
  - 브라우저가 그 글자에 쓰는 글꼴을 그대로 읽어 그린다. 줄바꿈 · 폭 · 선택 자리도 Preview 와 같고, 밖에서 내려받는 것은 없다.
  - **Why**: CanvasKit 은 등록한 글꼴 파일만 읽어 브라우저의 대체 글꼴을 쓰지 못한다.
  - 위치: `apps/builder/src/builder/workspace/canvas/skia/systemGlyphFonts.ts` · `systemGlyphFontFile.ts` · `glyphOutline.ts`
- **소수 자리에 놓인 카드류가 Canvas 에서 1px 어긋나던 것**
  - **Why**: `will-change: transform` · `contain: layout` 요소는 Chrome 이 시작 자리를 화면 픽셀로 반올림한다.
  - 위치: `catalogRuntime/ownLayer.ts` · `workspace/canvas/skia/paintGrid.ts`
- **빈 Token field 와 토큰만 있는 줄의 높이**
- **낮게 자른 Drop zone 의 글자 자리** — 위치: `packages/engine/src/tree.rs` (고친 뒤 `pnpm wasm:build:engine` 필요)
- **자간을 준 Range slider 의 값 글자, 낮은 차트의 눈금 글자 자리**
- **점선 · 점 테두리의 간격과 모양이 Canvas 에서 다르던 것** — 얇은 점은 네모, 굵은 점은 둥글고 변 길이에 맞는다. 2배 화면 (고해상도 모니터) 의 점선 간격도 같다.
  - **Why**: 브라우저는 「얇은 선」 을 화면 픽셀로 가르고, 모서리가 0 인 점은 변마다 따로 맞춘다.
  - 위치: `workspace/canvas/skia/nodeRendererShapes.ts` `cssDashPattern` · `drawCssOpenSide` · `cssRoundedDashPath`
- **가운데 · 오른쪽 정렬한 글자가 폭에 소수가 있으면 Canvas 에서 최대 1px 왼쪽에 있던 것 (차트 눈금 글자 포함)**
  - **Why**: SkParagraph 는 배치 폭의 소수를 버린다.
  - 위치: `workspace/canvas/skia/nodeRendererText.ts`
