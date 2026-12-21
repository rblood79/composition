## [em 길이가 상자 자기 글자 크기로 풀리고 frame 에 쓴 글자 크기가 Preview 에 닿는다 — font-relative lengths · frame font in the DOM] - 2026-12-22

### Fixed

- **frame 에 쓴 글자 크기 · 굵기 · 행간이 Preview 에서도 그 frame 의 글자에 적용된다** — frame 에 글자 크기 24 를 쓰면 안의 Text 가 Canvas 는 24, Preview 는 16 이었다
  - **Why**: 2026-12-21 (`2a922dd9b3`) 부터 Text 는 상속받은 크기 · 행간을 inline 으로 쓰지 않고 부모 요소에 맡기는데, frame 의 DOM 스타일은 작성한 글자 값을 쓰지 않았다. Canvas 는 frame 의 작성값을 선언된 글자로 읽는다 (`declaredFont`)
  - 위치: `runtime/domBinding.runtime.ts` (frame 의 작성 `fontSize` · `fontWeight` · `lineHeight` 를 frame 요소에)
- **`em` · `ch` · `ex` 길이가 Canvas 에서 상자 자기 글자 크기로 풀린다** — 글자 크기 24 인 상자의 `width: 2em` 이 Canvas 32 · Preview 48 이던 것이 둘 다 48. 저작 `transform` 의 `translateX(1em)` 도 같다. `rem` 은 그대로 문서 기준 16
  - **Why**: 레이아웃 엔진에는 글자 크기 입력이 없어 모든 `em` 을 16 으로 풀었다. composition root 가 레코드마다 계산된 글자 크기 (자기 선언 → 가장 가까운 선언 조상 → 문서 기본) 를 알므로, 엔진에 넘기기 전에 px 로 바꾼다 (`calc()` · `min()` · grid track 안도). 조상의 글자 크기를 바꾸면 그 아래 `em` 상자를 다시 계획한다
  - 위치: `runtime/fontRelativeLengths.ts` (새) · `runtime/compositionRoot.ts` (`recordStyle` · `fontSizeOf` · 조상 글자 변경의 다시 계획) · `catalogRuntime/canvasBinding.ts` (저작 transform)
  - 지금 문서에 `em` 이 들어오는 길은 Code 보기의 `width` · `height` 와 `transform` 이다 — Styles 패널의 Width 칸은 `2em` 을 받지 않고, Min H 칸은 단위를 px 로 바꾸며, Code 보기는 `min-height: 3em` 을 거절한다
