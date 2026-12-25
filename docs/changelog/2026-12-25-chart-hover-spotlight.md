## [차트에 포인터를 올리면 가리킨 것만 선명해집니다 — 가리킴 강조 · 위쪽 고정 툴팁 · 산점도 날짜 묶음 (ADR-352 Phase 1-C)] - 2026-12-25

### Added

- **선·면·막대·원형·산점도 차트에 「Hover Style」 설정이 생겼습니다** (Design 패널 Behavior — Default · Spotlight). Spotlight 에서는 포인터를 올리거나 방향키로 옮길 때 가리킨 것만 선명합니다.
  - 선·면: 나머지 선 (면은 채움과 윤곽) 이 흐려지고 가리킨 날짜의 앞·뒤 사이 구간만 원래 색입니다. 가리킨 점 둘레에 옅은 원이 생깁니다.
  - 막대: 가리킨 범주 밖의 막대가 흐려지고 가리킨 막대의 값 끝에 점이 섭니다.
  - 원형: 가리킨 조각이 바깥으로 조금 옮겨지고 나머지 조각이 흐려집니다.
  - 위치: `packages/shared/src/components/chart/chartInteraction.tsx` · `svgDecorations.tsx` · `packages/rendering/src/chart/computeChartScene.ts`
- **Spotlight 의 안내선 · 점 · 범주 배지** (참조 화면 재측정에 맞춤): 선·면의 안내선은 양 끝이 흐려지는 실선이고, 가리킨 점은 테두리 없이 둘레의 옅은 원만 둡니다. 막대의 값 끝 점은 바탕색 테두리를 두릅니다. 가리킨 범주의 이름이 축의 글자 자리에 알약 모양 배지로 뜨고 (글자와 같은 높이), 배지가 가린 축 글자만 잠시 숨습니다. 다른 범주로 옮기면 배지의 이름이 조각마다 (「Oct 16」 의 월 · 일) 세로로 굴러 바뀝니다. 툴팁의 모양은 그대로입니다.
  - 위치: `packages/shared/src/components/chart/svgDecorations.tsx` · `chartInteraction.tsx` · `packages/shared/src/catalog/generated/componentRulesTable.ts` (`chart.spotlight` · `pill*`)
- **직교 차트 (선·면·막대·산점도) 에 「Grid Fade」 설정이 생겼습니다** (Design 패널 Axis & Grid). 켜면 가로 격자선의 좌우 끝이 투명하게 풀립니다 — 편집 화면과 게시 화면이 같은 모양입니다. 새로 넣는 차트는 켜고 시작하고, 이미 만든 차트의 격자는 그대로입니다.
  - 위치: `packages/rendering/src/chart/axes.ts` · `packages/shared/src/components/chart/svgDecorations.tsx` · `apps/builder/src/builder/workspace/canvas/skia/nodeRendererShapes.ts`
- **선·면·막대 (· 날짜 산점도) 차트에 「Tooltip Placement」 설정이 생겼습니다** (Pointer · Top). Top 에서는 툴팁이 그림 위쪽에 고정되고, 오른쪽에 자리가 없으면 가리킨 자리의 왼쪽으로 넘어갑니다. 가로 방향 차트는 포인터를 따릅니다.
  - 위치: `packages/shared/src/components/chart/chartTargets.tsx`
- **산점도 (Scatter) 도 「Hover Style」 을 읽습니다.** Spotlight 에서는 가리킨 점의 표식이 커지고 나머지 점은 옅게 흐려집니다.
  - **X 가 날짜 (Time 스케일) 인 산점도는 같은 날짜의 점을 한꺼번에 가리킵니다** — 세로 안내선, 축 자리의 날짜 배지 (「Aug 3」), 그 날짜의 모든 계열 값을 담은 툴팁이 같이 나옵니다. 그림 영역 어디에 올려도 가장 가까운 날짜가 잡힙니다. 점을 눌러 고르는 것은 날짜 전체가 아니라 그 점 하나입니다.
  - X 가 숫자인 산점도와 레이어를 얹은 산점도는 점 하나씩 가리킵니다.
  - 선택을 켠 차트 (산점도 · 선 · 면) 를 키보드로 옮기면 지금 고르게 될 점에만 표식 (산점도) · 둘레 원 (선·면) 이 남습니다.
  - 위치: `packages/rendering/src/chart/hoverKinds.ts` (`chartPointGroupsOn`) · `computeChartScene.ts` (`scatterGroupTargets`) · `packages/shared/src/components/chart/svgDecorations.tsx` · `chartInteraction.tsx`
- **시간축 차트의 날짜 배지는 날짜 표기로 나옵니다** (선 · 면 · 산점도). 데이터의 원본 글자 (「2026-08-03」) 가 아니라 「Aug 3」 처럼 — 데이터의 간격에 맞는 단위까지 적습니다. 축 눈금 서식을 직접 지정했으면 그 서식을 따릅니다.
  - 위치: `packages/rendering/src/chart/timeAxis.ts` (`resolveTimePointLabel`)
- 새로 넣는 Line · Area · Bar · Scatter 차트는 Spotlight + Top 으로, Pie · Donut 은 Spotlight 로 시작합니다. 이미 만든 차트의 마우스 오버는 그대로입니다.
  - 위치: `packages/rendering/src/chart/authoring.ts`
- 가로 방향 차트의 패널에는 효과가 없는 「Tooltip Placement」 칸을 내지 않습니다 (산점도는 날짜로 묶어 가리킬 때만 냅니다 — 레이어를 얹은 산점도 제외). 툴팁을 끈 차트와 종류를 바꾼 차트 (Radial · Radar) 에는 Spotlight 가 걸리지 않습니다 — 설정 값은 보존되어 되돌아오면 다시 적용됩니다.
  - 위치: `packages/rendering/src/chart/hoverKinds.ts` · `packages/shared/src/catalog/bindings/Chart.binding.ts`

### Changed

- **저장 형식이 110 으로 올라갔습니다** (차트의 끝 흐림 · 가리킴 강조 · 툴팁 위치 · 격자 끝 흐림 설정을 저장). 이전 형식 (109) 으로 저장한 프로젝트는 변환 없이 열리지 않습니다.
  - 위치: `packages/shared/src/catalog/document/types.ts`

### Fixed

- **선택을 켠 차트에서 점을 누를 때 누른 점이 그대로 골라집니다** (선 · 면 · 레이더 · 날짜 산점도 — Hover Style 설정과 무관, 이미 만든 차트 포함). 날짜가 촘촘해 옆 날짜 자리에 걸친 점, 큰 원 옆의 작은 점, 겹친 두 점 (위에 보이는 쪽) 을 눌러도 눌러 본 그대로입니다.
  - 위치: `packages/shared/src/components/chart/chartTargets.tsx` (`hitChartPointPart`)

- **원형 차트의 조각을 누른 뒤 방향키 · Escape 가 먹지 않던 문제를 고쳤습니다.** 포인터를 옮길 때마다 차트를 통째로 다시 그리던 것이 원인이었습니다 — 눌러서 초점을 받은 조각이 사라져 초점이 페이지로 빠졌습니다. 같은 수정으로 모든 차트가 마우스 오버 때 다시 그리는 범위도 줄었습니다. 차트 그림 안을 누르면 초점은 차트 그림 상자가 받습니다 (막대 · 원형 — 누른 조각에 테두리가 남지 않습니다).
  - 위치: `packages/shared/src/components/chart/RechartsChart.tsx` · `chartInteraction.tsx` · `chartTargets.tsx`
