## [Canvas 글자의 줄과 자리 — 긴 주소 · 가운데 · 오른쪽 정렬 · 처음 쓰는 굵기] - 2026-12-29

### Fixed

- **처음 쓰는 굵기의 글자가 제자리에 그려진다**: 1~2px 아래에 그려진 채 남던 글자를, 서체가 오면 그 글자만 다시 그린다.
  - **Why**: 서체가 오기 전 대체 서체로 잰 자리가 그림 캐시에 남았고, 서체가 왔다는 알림을 듣는 곳이 없었다.
  - 위치: `apps/builder/src/builder/workspace/canvas/skia/nodeRendererTextFonts.ts`, `utils/cssLineBoxMetrics.ts`
- **긴 주소가 든 글의 줄 수가 Preview와 같다**: 일부만 서식을 준 글과 TokenField가 Canvas에서 한 줄 높던 것을 고쳤다.
  - **Why**: 구간 서식이 있는 글은 줄 나눔을 CanvasKit에 맡겼는데, CanvasKit은 「/」 뒤에서 줄을 끊는다.
  - 위치: `apps/builder/src/builder/workspace/canvas/utils/textWrapUtils.ts` (`tellParagraphLines`)
- **띄어쓰기 없는 글자도 좁은 상자에서 줄이 바뀐다**: 주소 하나 · 붙여 쓴 한글 (「사용자이름변경」) · 하이픈으로 이은 낱말만 있는 글자가 Canvas에서 한 줄로 상자를 넘던 것을 고쳤다. 주소는 브라우저처럼 「?」 뒤에서, `foo(bar)`는 괄호 앞에서 나누지 않는다. 상자가 낱말 폭에 딱 맞을 때 하이픈만 다음 줄로 내려가던 것도 함께 고쳤다.
  - **Why**: CanvasKit은 띄어쓰기 없는 글자의 최소 폭을 전체 폭으로 답해 나눌 곳이 없다고 보았다. 기호 사이의 줄 나눔은 Chromium에서 잰 표를 따른다.
  - 위치: `apps/builder/src/builder/workspace/canvas/utils/textWrapUtils.ts` (`cssMinContentWidth`), `utils/canvas2dSegmentCache.ts` (`breaksBetween`)
- **가운데 · 오른쪽 정렬한 긴 낱말이 Preview와 같은 쪽으로 넘친다**: Canvas에서만 왼쪽으로 삐져나오던 것을 고쳤다.
  - **Why**: 문단 전체를 옮겼다. 브라우저는 넘치는 줄만 시작 쪽에 붙인다.
  - 위치: `apps/builder/src/builder/workspace/canvas/skia/nodeRendererText.ts`
