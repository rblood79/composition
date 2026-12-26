## [차트 모양과 이름표를 읽기 쉽게] - 2026-12-26

### Changed

- **Line · Area 의 점에 바깥 고리가 생기고, Radial 의 고리 끝이 둥글어집니다.** 한 고리에 값이 여럿이면 각진 끝 그대로입니다.
  - 위치: `packages/rendering/src/chart/marks/dots.ts` · `radial.ts`
- **Radar 의 반지름이 값에 비례합니다.** 전에는 100 가운데 45 가 67% 자리에 그려졌습니다. 새 Radar 는 곧은 변으로 시작합니다.
  - 위치: `packages/rendering/src/chart/polar.ts` · `authoring.ts`
- **Sparkline 의 면이 빗금 대신 아래로 사라지는 채움입니다.** 빗금은 Hatch 에서 켭니다.
  - 위치: `packages/rendering/src/chart/families/category/lines.ts`
- **새 Waffle · Radial Bar Chart 는 색 이름표를 켜고 시작합니다.**
  - 위치: `packages/rendering/src/chart/authoring.ts` · `families/category/bars.ts`
- **Box 의 Violin 은 분포와 중앙값만 그립니다.** 사분위 상자는 Box + Violin 에 있습니다.
  - 위치: `packages/rendering/src/chart/families/distribution/spread.ts`
- **도넛 · Radial 의 가운데 합계가 구멍 크기에 맞춰 커지고, 설명은 「value」 대신 「Total」 입니다.**
  - 위치: `packages/rendering/src/chart/marks/pie.ts`

- **Sunburst 의 조각 이름이 조각을 따라 돌아갑니다.** 가로로 들어가지 않아 「Pro…」 처럼 잘리던 이름이 대부분 온전히 보입니다.
  - 위치: `packages/rendering/src/chart/families/network/tree.ts`
- **해를 넘기는 1년치 Calendar 는 한 줄로 그려집니다.** 두 줄로 나뉘어 칸이 아주 작아지던 것이 커집니다.
  - 위치: `packages/rendering/src/chart/families/matrix/grid.ts`

### Fixed

- **Waterfall 의 End Total 이 이미 합계로 끝나는 데이터에 같은 막대를 하나 더 세우던 것을 고쳤습니다.**
  - 위치: `packages/rendering/src/chart/families/category/bars.ts`
- **100% 누적 차트의 값 축이 150 까지 그려지던 것을 100 에서 끝나게 했습니다.**
  - 위치: `packages/rendering/src/chart/series.ts`
- **가로 막대의 끝 눈금, Radar 의 축 이름, Marimekko 의 끝 열 이름이 차트 밖으로 나가 잘리던 것을 고쳤습니다.**
  - 위치: `packages/rendering/src/chart/axes.ts` · `polarAxes.ts` · `families/category/blocks.ts`
- **날짜 축에 달 이름이 없던 것을 첫 눈금과 달이 바뀌는 눈금에 적습니다.**
  - 위치: `packages/rendering/src/chart/timeAxis.ts`
- **Radial Bar Chart 막대의 농담이 아래쪽에서 뒤집히던 것을 어느 방향이든 중심이 옅고 끝이 진하게 했습니다.**
  - 위치: `packages/rendering/src/chart/families/category/radialMarks.ts`
- **Skyline 의 기간 글자가 막대와 어긋나고, Bump 의 맨 아래 점과 Sunburst 의 바깥 이름이 다른 글자 · 조각에 붙던 것을 띄웠습니다.**
  - 위치: `packages/rendering/src/chart/families/category/blocks.ts` · `lines.ts` · `families/network/tree.ts`
- **한글 이름이 차트 밖으로 나가거나 Canvas 에서만 두 줄로 꺾이던 것을 고쳤습니다.** 한글 글자 폭을 영문과 같게 계산하던 것이 원인이었습니다.
  - 위치: `packages/rendering/src/chart/scales.ts`
- **가로 막대의 큰 숫자 눈금과 Sunburst 꼭대기 이름이 서로 겹치던 것을 고쳤습니다.**
  - 위치: `packages/rendering/src/chart/axes.ts` · `families/network/tree.ts`
- **작은 도넛 · Radial 에서 가운데 합계가 고리를 덮던 것을 고쳤습니다.** 숫자를 구멍에 맞춰 줄이고, 글자 크기로도 들어가지 않으면 그리지 않습니다.
  - 위치: `packages/rendering/src/chart/marks/pie.ts`
