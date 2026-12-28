## [차트 38종 · Gantt 의 마우스오버와 모양을 참조에 맞춤 (ADR-352)] - 2026-12-29

### Changed

- **새 차트를 가리키면 가리킨 항목만 또렷하고 나머지가 흐려집니다.** 막대 · 원형 · 분포 · 계층 · 흐름 · 지도 등 38종입니다. 아래쪽 범주 축이 있는 차트는 축에 범주 배지가 뜨고, 원형 차트는 가운데 숫자가 가리킨 값으로 바뀝니다. 기존 차트는 Property 의 가리킴 표시에서 켭니다. Sankey · Hexbin · 2D Density · Vector Field · Tree · Network 와 지도는 기존 문서에서도 바로 적용됩니다.
- **차트의 정지 화면이 참조와 같아졌습니다.** 축 글자가 12px 이고 격자 점선, 막대 · 점 · 칸의 두께와 틈, 이름표의 굵기와 자리가 바뀝니다. **저장한 차트의 모양도 바뀝니다.** 툴팁 모양과 막대 모서리는 그대로입니다.
- **새 Streamgraph 는 범례 대신 띠 안에 이름을 적습니다.** Property 에서 범례를 켤 수 있습니다.
- **Gantt 의 작업을 가리키면 그 작업과 이어진 의존선만 또렷합니다.** 툴팁이 바로 뜨고 진행률 · 시작 · 끝 · 기간 · 선행 작업을 한 줄씩 보입니다. 묶음 행에는 옅은 띠가 깔리고 이름이 굵습니다. 의존선은 둥글게 꺾이고, 색을 정하지 않은 작업은 회색 대신 강조색입니다. 진행 구간 끝의 세로선은 없앴습니다.
  - 위치: `packages/rendering/src/chart/` · `packages/shared/src/components/chart/` · `packages/shared/src/catalog/rule/tableTimeline.ts` · `runtime/ganttSpotlight.ts`

### Fixed

- **막대 차트의 목표선이 막대 뒤로 숨지 않습니다.** Preview 와 Publish 에서 목표가 값보다 낮으면 선이 막대에 가려졌습니다. Canvas 는 전부터 보였습니다.
