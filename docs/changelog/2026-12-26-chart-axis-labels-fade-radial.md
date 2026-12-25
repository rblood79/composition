## [차트 눈금 글자 축 · 격자 끝 흐림 확대 · Radial 누락 수정] - 2026-12-26

### Added

- **막대 · 선 · 면 · 산점도에 「값 눈금 수」 (Value Ticks — Few · Auto) 가 생겼습니다.** 새로 넣는 차트는 `Few` 로 시작해 값 눈금이 6개를 넘지 않습니다 (삽입 크기에서 31개였습니다). 이미 놓은 차트는 `Auto` 그대로이고, `Tick Spacing` 을 적으면 그 값이 우선합니다.
  - 위치: `packages/rendering/src/chart/layout.ts` (`limitTicks`)
- **막대 · 선 · 면 · 산점도에 「눈금 글자 축」 (Tick Label Axis) 이 생겼습니다** (Both · X · Y). 한쪽 축의 눈금 글자만 남기고, 감춘 쪽의 글자 자리는 그래프가 씁니다. 저장 계약이 111 로 올라 이전에 저장한 문서는 열리지 않습니다.
  - 위치: `packages/rendering/src/chart/axes.ts` · `layout.ts`
- **가로 격자를 그리는 차트 (Lollipop · Pareto · Waterfall · Marimekko · Histogram · Box · Candlestick) 도 격자 끝 흐림을 씁니다.** 새로 넣으면 켠 채로 시작하고, 이미 놓은 차트는 그대로입니다.
  - 위치: `packages/rendering/src/chart/computeChartScene.ts`

### Changed

- **Radial 의 Stack Type 에서 `Dodged` 를 뺐습니다** — 여러 계열의 Radial 은 늘 쌓여 `Stacked` 와 같은 그림이었습니다. 저장된 값은 그대로 두고 `Stacked` 로 보입니다.
  - 위치: `packages/shared/src/catalog/bindings/Chart.binding.ts`
- **선 · 면 차트에 얹은 선 · 면 레이어도 좌우 끝이 흐려집니다.**
  - 위치: `packages/rendering/src/chart/families/category/cartesianLayers.ts`
- **Sparkline 막대의 모서리가 테마의 Radius 를 따릅니다** (전에는 1.5px 고정). 이미 놓은 차트에도 적용됩니다.
  - 위치: `packages/rendering/src/chart/families/category/lines.ts`

### Fixed

- **Line 을 Radial 로 바꾸면 뒤 계열의 호와 툴팁 줄이 빠지던 문제를 고쳤습니다.** 여러 계열의 Radial 은 값 범위를 계열 합으로 잡습니다.
  - 위치: `packages/rendering/src/chart/series.ts` (`chartStackMode`)
- **누적 막대의 값 끝 선이 Canvas 에서만 양옆으로 나오던 차이를 고쳤습니다.**
  - 위치: `packages/rendering/src/chart/marks/bar.ts` · `svgDecorations.tsx`
- **x축 눈금 글자 · 위 끝 라벨이 Canvas 에서 Preview 보다 약 3px 아래에 그려지던 차이를 고쳤습니다** (이제 1px 안).
  - 위치: `apps/builder/src/builder/workspace/canvas/skia/specShapeConverter.ts` · `packages/rendering/src/renderers/skiaPrimitives.ts`
- **Preview · Publish 에서 앞쪽 기준선 · 주석의 글자가 차트 글자보다 크게 (화면 글자 크기로) 그려지던 문제를 고쳤습니다.**
  - 위치: `packages/shared/src/components/chart/RechartsChart.tsx` · `FamilySceneHost.tsx` (범위 선택 · 동기화 라벨)
- **Preview · Publish 에서 최댓값 · 최솟값에 닿은 선 · 면의 테두리가 반쯤 잘리던 문제를 고쳤습니다** (Canvas 와 같게).
  - 위치: `packages/shared/src/components/chart/RechartsChart.tsx`
