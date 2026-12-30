## [차트에서 고른 표식으로 목록을 거르면 0 행이 되던 것 — 고른 값으로 거른다] - 2026-12-30

### Fixed

- **차트를 거르기 컨트롤로 연결하면, 점 · 막대를 고를 때 목록이 비던 것** (날짜 필드)
  - 조건이 고른 key (`["2026-03-10"]`) 를 필드 값과 비교했다. 이제 Chart 가 고른 표식의 차원 값을 이름 붙인 상태 (`selectedValues` · `onSelectedValuesChange`) 로 내고, 조건이 그 값을 읽는다. 고른 것이 없으면 거르지 않는다.
  - 이미 연결해 둔 옛 조건은 바뀌지 않는다 — 「연결 해제」 뒤 다시 연결한다.
  - 위치: `packages/shared/src/components/chart/ChartLink.tsx`, `apps/builder/src/builder/catalogRuntime/viewAuthoring.ts`, `packages/shared/src/codeView/generate.ts`
