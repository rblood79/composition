## [차트 — 기간으로 목록 거르기 · 표의 칸 안 작은 차트 (ADR-352 G7)] - 2026-12-28

### Added

- **차트에서 고른 기간으로 표 · 목록의 행을 거릅니다.** 표의 「Search · filter」 → 「Add search」 에서 「Chart · Date range」 를 고릅니다. 기간 버튼이나 끌어서 확대로 차트를 좁히면 표에도 그 기간의 행만 남고, 전체로 돌아가면 모두 보입니다. 값 순으로 정렬한 차트는 보이는 항목의 행만 남기고, 연결한 뒤 정렬을 바꿔도 따라갑니다.
  - 위치: `apps/builder/src/builder/catalogRuntime/viewAuthoring.ts` · `packages/shared/src/components/chart/ChartLink.tsx`

### Fixed

- **높이가 낮은 Sparkline 의 선이 위아래로 뒤집히지 않습니다.**
- **표의 칸에 넣은 작은 차트의 툴팁이 잘리지 않습니다.** 색 띠는 그린 선의 색과 같습니다.
- **표의 칸 안 차트를 키보드로 지나갈 수 있습니다.** 선 차트에서는 초점이 갇혀 다음 칸으로 나갈 수 없었습니다. 초점이 오면 툴팁이 값을 보입니다.
- **Canvas 의 데이터 배지가 반복되는 행마다 붙지 않습니다.** 첫 행에만 보입니다.
