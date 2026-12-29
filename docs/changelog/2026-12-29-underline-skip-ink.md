## [Canvas 의 밑줄이 글자 꼬리를 피한다] - 2026-12-29

### Fixed

- **g · y · p 처럼 아래로 내려오는 글자와 만나는 곳에서 밑줄 · 윗줄이 Preview 처럼 끊긴다**
  - 한글 · 한자 · 가나, `/` · `\` · `_` 아래에서는 끊기지 않는다 (브라우저 규칙). 취소선은 그대로 이어진다
  - 일부만 서식을 준 글에서 줄 끝 공백 아래에 밑줄이 그어지던 것도 고쳤다
  - **Why**: Canvas 는 CSS 의 기본값인 `text-decoration-skip-ink: auto` 를 따르지 않았다
  - 위치: `apps/builder/src/builder/workspace/canvas/skia/textDecorationSkipInk.ts`, `nodeRendererText.ts`
