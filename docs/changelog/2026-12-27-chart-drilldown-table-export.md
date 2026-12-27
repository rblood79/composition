## [차트 — 드릴다운 · 표 · SVG/PNG 내려받기 (ADR-352 Phase 5)] - 2026-12-27

### Added

- **Treemap · Sunburst 에서 가지로 들어갑니다.** 「Drill Down」 을 켜면 칸이나 조각을 눌러 들어가고, 경로 표시줄과 메뉴로 오갑니다. 키보드로도 됩니다. 「Visible Levels」 로 한 번에 보이는 단계 수를 정하고, 「Branch Legend」 로 가지마다 값과 비율을 보입니다. 선택 · 누르기 동작 · 상세 고정을 켠 차트에서는 버튼으로만 들어갑니다.
- **모든 차트를 표로 바꿔 봅니다.** 「Table Button」 을 켜면 같은 자리에서 차트와 표를 오갑니다. 값은 툴팁과 같고, 그림에서 줄이거나 너무 작아 그리지 않은 항목도 있습니다.
- **지금 보이는 차트를 SVG · PNG 로 내려받습니다.** 「Download Buttons」 와 「PNG Scale」 (1 ~ 4배). 들어간 가지, 고른 구간, 숨긴 계열, 테마가 그대로 저장됩니다.
  - 위치: `packages/rendering/src/chart/drill.ts` · `packages/rendering/src/chart/tableRows.ts` · `packages/shared/src/components/chart/explore/`

### Fixed

- **다른 차트를 겹친 막대의 빗금 · 번짐이 Publish 에서 사라지던 것을 고쳤습니다.** Canvas 에는 그려졌습니다.
  - 위치: `packages/shared/src/components/chart/svgDecorations.tsx`

### Changed

- **Breaking — 저장 계약 115 → 116.** 이전 계약으로 저장한 프로젝트는 변환하지 않고 거절합니다.
