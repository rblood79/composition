## [차트 좁은 부모 맞춤 · 가독성 수정] - 2026-12-26

### Fixed

- **폭 320px 보다 좁은 부모 (카드 등) 에 넣은 차트가 부모 밖으로 나가던 문제를 고쳤습니다.** 부모가 넓으면 전과 같이 최소 320px 입니다.
  - 위치: `packages/shared/src/catalog/generated/componentRulesTable.ts`
- **Canvas 에서 차트 상자 위 · 아래 가장자리의 글자 자리가 Preview 와 어긋나던 것을 고쳤습니다.** 맨 위 눈금 글자가 상자에 붙지 않게 여백을 둡니다.
  - 위치: `apps/builder/src/builder/workspace/canvas/skia/specShapeConverter.ts` · `packages/rendering/src/chart/layout.ts`
- **읽기 어렵던 글자 · 표식을 고쳤습니다**: heatmap 칸 숫자 색, gauge 반원의 값 · 이름 겹침, 양끝 날짜 · 범주 라벨 잘림, skyline 벽 눈금 겹침, sparkline 첫 · 끝 막대, funnel 좁은 칸의 값.
  - 위치: `packages/rendering/src/chart/`
- **box 차트의 중앙값 선과 violin 안쪽 사분위 상자가 배경 도형에 묻히던 것을 고쳤습니다.** violin 안쪽 상자는 더 좁아졌습니다.
  - 위치: `packages/rendering/src/chart/families/distribution/spread.ts`
- **툴팁을 띄운 채 차트를 화면 밖으로 스크롤하면 「…N more」 조각이 화면 끝에 남던 것을 고쳤습니다.**
  - 위치: `packages/shared/src/components/chart/chartInteraction.tsx`
