## [차트 — 구간 연동 · 확대와 이동 · 표와 글자 연결 (ADR-352 Phase 3)] - 2026-12-27

### Added

- **한 차트에서 고른 구간을 다른 차트가 따라갑니다.** 같은 「Sync Group」 의 차트에서 「공유 구간」 을 「개요」 로 두면 전체를 보인 채 두 손잡이로 구간을 고르고, 「구간 표시」 로 둔 차트는 그 구간만 그립니다.
- **확대 · 축소 · 이동 · 기간 버튼.** 「확대 도구」 를 켜면 버튼과 Ctrl / Cmd + 휠로 확대하고 끌어서 옮깁니다. 「기간 버튼」 에 7 · 30 처럼 적으면 최근 기간으로 바로 갑니다.
- **차트와 표가 서로를 가리킵니다.** 같은 데이터를 읽는 표에 같은 「Sync Group」 을 적으면 차트에서 가리킨 날의 행이, 행을 가리키면 차트의 그날이 표시됩니다.
- **글자와 KPI 가 가리킨 값을 읽습니다.** 차트의 상태 `activeValue` · `visibleRange` 에 이름을 붙이면 `{{ 이름.value }}` 로 씁니다. 가리키지 않으면 선 · 면 · 봉 · 스파크라인은 마지막 값을 말합니다.
- **Heatmap 의 칸 폭을 고정합니다.** 열이 넘치면 가로로 넘기고 행 이름은 제자리에 남습니다.
  - 위치: `packages/rendering/src/chart/range.ts` · `packages/shared/src/components/chart/` · `packages/shared/src/catalog/runtime/tableChartSync.ts`

### Changed

- **Breaking — 저장 계약 113 → 114.** 이전 계약으로 저장한 프로젝트는 변환하지 않고 거절합니다.
- **Publish 는 속성 패널만 읽는 정보를 받지 않습니다.**
  - 위치: `apps/builder/vite.publishDefinitions.ts`

### Fixed

- **차트 아래 창 슬라이더가 축 글자를 덮지 않습니다.**
  - **Why**: 막대 부품이 빠져 채움이 트랙 높이를 꽉 채웠습니다.
  - 위치: `packages/shared/src/components/Slider.tsx`
- **동기화한 차트에서 옮겨 갈 때 새로 가리킨 표시가 지워지지 않습니다.**
  - 위치: `packages/shared/src/components/chart/chartSync.ts`
- **끌다가 제자리로 돌아와 놓아도 항목이 선택되지 않습니다.**
  - 위치: `packages/shared/src/components/chart/chartTargets.tsx`
