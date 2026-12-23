## [Canvas 의 둥근 넘침 자르기] - 2026-12-23

### Fixed

- Card 이미지가 Canvas 에서도 카드 모서리를 따라 둥글게 잘립니다. 전에는 Preview 만 둥글고 Canvas 는 직각이었습니다.
- 모서리 반경이 있고 넘침을 자르는 (hidden · clip · scroll · auto) 다른 상자도 같습니다. 모서리마다 다른 반경, 투명한 테두리, 칠이 없는 Frame 도 CSS 와 같은 모양으로 자릅니다.
- 변마다 테두리 두께가 다른 Frame 은 각 변의 두께만큼만 안쪽에서 자릅니다. 전에는 가장 두꺼운 변을 네 변에 모두 적용해 배경이 띠로 보였습니다.
- CarouselTrack · ResizablePanelGroup 처럼 기본 배경이 없는 컴포넌트에 준 모서리 반경이 Canvas 에도 보입니다.
- **Why**: Canvas 의 자식 자르기가 늘 직각 사각형이었고 안쪽 경계를 칠한 선 두께 하나로 계산했습니다. CSS 는 바깥 반경에서 변별 테두리 두께를 뺀 안쪽 둥근 상자로 자릅니다.
- 위치: `apps/builder/src/builder/workspace/canvas/skia/renderCommands.ts` · `apps/builder/src/builder/catalogRuntime/canvasBinding.ts` · `apps/builder/src/builder/catalogRuntime/ruleShapes.ts`
