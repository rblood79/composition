## [작성한 테두리 · 배경 · 크기가 두 화면에서 같은 자리에 나옴 — rule `borderStyle` · 표식/상자 분리] - 2026-12-30

### Fixed

- **점선 테두리가 Canvas 에서 실선으로 보이던 것 — 거의 모든 컴포넌트**
  - **Why**: rule 로 칠하는 노드에 `borderStyle` 이 전달되지 않았다. 모서리가 0 인 점선은 Chrome 처럼 변마다 맞춘다.
  - 위치: `packages/shared/src/catalog/runtime/rulePaint.ts` · `workspace/canvas/skia/nodeRendererBorders.ts`
- **Date picker · Date range picker · Disclosure · Color area 에 준 테두리가 Canvas 에 없던 것, Calendar 의 테두리 두께**
- **Icon · Status light · Progress circle · Checkbox · Switch 의 배경 · 테두리가 상자가 아니라 표식에 칠해지던 것**
  - 위치: `apps/builder/src/builder/catalogRuntime/canvasBinding.ts` `withOwnBox`
- **화면에 요소가 없는 감싸개 (Dialog · Popover · Menu · Tooltip … 의 trigger, Autocomplete) 에 쓴 상자 값을 Canvas 만 그리던 것**
- **한쪽만 늘린 Avatar 는 알약, Progress circle 은 가운데의 원, Separator 는 두꺼운 막대로 두 화면이 같다**
- **Preview: Checkbox · Switch · Action button 의 글자색, Color swatch 의 테두리, Status light 의 글자 크기 · 색이 작성한 대로 나온다**
