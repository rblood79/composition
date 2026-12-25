## [선·면 차트의 끝 흐림, 테마를 따르는 막대 모서리, 산점도 고리 — Chart 기본 모양 (ADR-352 Phase 1)] - 2026-12-25

### Added

- **선·면 차트에 「Edge Fade」 설정이 생겼습니다** (Design 패널 Color & Effects — None · Start · End · Both). 고른 쪽 끝에서 선과 면이 흐려집니다. 새로 넣는 Line · Area 차트는 Both 로 시작하고, 이미 만든 차트는 그대로입니다.
  - 위치: `packages/rendering/src/chart/marks/gradientStops.ts` · `packages/shared/src/components/chart/svgDecorations.tsx` · `apps/builder/src/builder/workspace/canvas/skia/nodeRendererShapes.ts`

### Changed

- **막대 모서리가 테마의 Radius 를 따릅니다.** Bar Radius 를 정하지 않은 막대는 테마 단계에 맞춰 둥글어집니다 (None 은 직각, 기본 단계는 4px). 이미 만든 차트의 막대도 바뀝니다. 직각으로 두려면 Bar Radius 에 0 을 넣습니다.
  - 위치: `packages/shared/src/catalog/generated/componentRulesTable.ts` (`chart.barRadius`) · `packages/rendering/src/chart/marks/bar.ts`
- **누적 막대는 묶음의 바깥 끝만 둥급니다.** 칸 사이는 맞닿고, 값 끝 선은 둥근 모서리 밖으로 나오지 않습니다. Bar Radius 를 직접 준 누적 막대도 같은 모양으로 바뀝니다 (그전에는 칸마다 네 모서리가 둥글었습니다).
  - 위치: `packages/rendering/src/chart/marks/bar.ts` (`stackSegmentCorners`) · `packages/shared/src/components/chart/RechartsChart.tsx`
- **산점도의 점이 「점 + 같은 색 고리」 로 그려집니다.** 이미 만든 산점도도 바뀝니다. Dot Radius 가 커서 고리가 여백을 넘으면 그만큼 그림 영역이 안쪽으로 들어옵니다.
  - 위치: `packages/rendering/src/chart/marks/dots.ts` · `packages/rendering/src/chart/layout.ts`
- **면 차트의 채움이 선 쪽에서 진하고 바닥선 쪽으로 사라집니다.** 이미 만든 면 차트도 바뀝니다. Gradient Fill 을 끄면 옅은 한 색으로 채웁니다.
  - 위치: `packages/rendering/src/chart/marks/area.ts`

### Fixed

- **Design 패널의 Bar Radius 칸이 실제 막대 모서리 값을 보여 줍니다.** 값을 정하지 않은 막대에서도 지금 적용되는 값 (테마에서 온 값) 이 보입니다.
  - **Why**: 칸이 편집 계약의 기준값 대신 0 을 고정으로 읽었다
  - 위치: `apps/builder/src/builder/panels/properties/ChartBarCorners.tsx` · `apps/builder/src/builder/catalogRuntime/editContract.ts`
- **차트를 고른 채 테마의 Radius 를 바꿔도 Bar Radius 칸이 바로 따라옵니다.**
  - **Why**: 편집 계약이 테마 변경 (root 교체) 때 다시 읽히지 않았다
  - 위치: `apps/builder/src/builder/catalogRuntime/react.runtime.ts`
- **레이어로 얹은 산점도 점 · 면도 본 차트와 같은 모양입니다** (점 + 고리, Gradient Fill 끔 = 균일 채움).
  - 위치: `packages/rendering/src/chart/families/category/cartesianLayers.ts` · `familyLayers.ts`
