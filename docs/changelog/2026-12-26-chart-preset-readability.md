## [차트 프리셋을 읽기 쉽게 — funnel 글자 나누기 · 반원 · 큰 상자] - 2026-12-26

### Added

- **Radial Bar Chart 에 Dots 프리셋이 생겼습니다.** 막대를 점열로 채우고 가운데에 합계를 적습니다. Show Total · Center Label 은 막대 모양에서도 쓸 수 있습니다.
  - 위치: `packages/rendering/src/chart/families/category/radial.ts` · `radialMarks.ts`

- **작은 차트에서 자리가 없어 빠진 항목의 수를 「+N」 으로 적습니다.** Bar List · Segmented · Word Cloud · Dumbbell 과 줄이 쌓이는 Bullet · Lollipop · Waterfall · Beeswarm · Ridgeline 이 대상입니다. 낮은 Bar List 는 이 줄을 내느라 항목이 하나 덜 보일 수 있습니다.
  - 위치: `packages/rendering/src/chart/families/shapes.ts` · `families/category/` · `families/network/wordCloud.ts` · `families/kpi.ts` · `families/distribution/spread.ts`

### Changed

- **Breaking — 저장 형식 112**: 이전 형식 (111) 의 프로젝트는 열리지 않습니다. funnel 의 Label Position 에 Split 이 생겼습니다.
  - 위치: `packages/shared/src/catalog/document/types.ts`
- **새 Funnel 은 값과 이름을 색 면 밖에, 전환율은 알약 안에 둡니다.** 기존 Top · Middle · Bottom 배치도 고를 수 있습니다.
  - 위치: `packages/rendering/src/chart/families/category/bars.ts`
- **Radial 의 Half 가 위쪽 반원으로 크게 그려지고 양 끝 · 가운데 값이 적힙니다. Gauge 의 Semicircle 은 눈금형입니다.**
  - 위치: `packages/rendering/src/chart/budget.ts` · `packages/rendering/src/chart/families/kpi.ts`
- **누적 막대 조각 사이에 틈이 생기고, Slope 는 오름 · 내림을 색으로 구분합니다.**
  - 위치: `packages/rendering/src/chart/marks/bar.ts` · `packages/rendering/src/chart/families/category/lines.ts`
- **달력은 월요일 시작에서 주말을 옅게 하고 요일 이름을 모두 적습니다. 월 보기에도 요일 이름이 있습니다.**
  - 위치: `packages/rendering/src/chart/families/matrix/grid.ts`
- **새 Radar · Radial Area 는 옅은 균일 채움, 새 Bar List 는 값 표시로 시작합니다.** Bar List 의 Values 프리셋은 Inline 으로 바뀌었습니다.
  - 위치: `packages/rendering/src/chart/authoring.ts`

### Fixed

- **Bullet · Dumbbell 의 긴 이름이 Canvas 에서 줄바꿈되고 Preview 에서 잘리던 것을 말줄임으로 고쳤습니다.**
  - 위치: `packages/rendering/src/chart/families/kpi.ts`
- **차트의 가운데 정렬 한글 글자가 Canvas 에서만 두 줄로 꺾이던 것을 고쳤습니다.**
  - 위치: `packages/rendering/src/chart/computeChartScene.ts`

- **Radial Chart 의 Show Total 을 패널에서 켤 수 없던 것, 작은 도넛의 긴 가운데 설명이 조각과 겹치던 것을 고쳤습니다.**
  - 위치: `apps/builder/src/builder/panels/properties/chartFieldEditors.tsx` · `packages/rendering/src/chart/marks/pie.ts`

- **Gauge · Bar List · Segmented · Word Cloud · Meter 를 크게 놓아도 글자와 막대가 작은 채로 남던 것을 고쳤습니다.**
  - 위치: `packages/rendering/src/chart/families/shapes.ts`
- **Map 의 육지와 Sonar 의 0 선이 보이지 않던 것, 낮은 Skyline 에서 아래 띠가 주 그림을 누르던 것을 고쳤습니다.**
  - 위치: `packages/rendering/src/chart/families/`
