## [차트 — 툴팁 상세 · 값 고정 · 값이 있는 범례 (ADR-352 Phase 2)] - 2026-12-27

### Added

- **툴팁에 그림에 없는 값을 더합니다.** 다른 데이터 열이나 두 열의 비율을 행으로 넣고, 이전 값 · 전날 대비 증감과 점유율을 켤 수 있습니다. 계산할 수 없으면 줄표로 나옵니다.
- **가리킨 값을 고정합니다.** 「상세 고정」 을 켜면 누르기 · Enter · 고정 버튼으로 값이 남고, Escape 로 닫습니다. 항목 선택이나 실행이 있는 차트는 버튼으로만 고정합니다.
- **안내선 · 가리킨 점 · 축 배지를 따로 고릅니다.** 안내선 종류와 두께, 점 모양, 배지 자리, 툴팁이 옮겨 가는 방식을 각각 정합니다.
- **범례에 값 · 비율 · 진행 막대가 보입니다.** 범례와 그림이 서로를 강조합니다. Funnel · Sankey · Calendar 에도 범례를 켤 수 있고, 손익 색의 이름을 범례에 적을 수 있습니다.
- **도넛 가운데가 가리킨 조각의 값이나 비율로 바뀝니다.**
- **새 모양**: 반원 Pie, Dumbbell 양 끝 값, 산점도의 점 벌리기, 같은 날 사건 묶기, 차트 아래 안내문, Radial Area · Radial Column 의 비교 값과 쌓기. Gauge 는 값이 바뀌면 이전 값에서 이어 움직입니다.
  - 위치: `packages/rendering/src/chart/` · `packages/shared/src/components/chart/` · `packages/shared/src/catalog/bindings/Chart.binding.ts`

### Changed

- **Breaking — 저장 계약 112 → 113.** 이전 계약으로 저장한 프로젝트는 변환하지 않고 거절합니다.
- **Publish 는 새 차트를 만들 때만 쓰는 값을 받지 않습니다.** 프리셋 · 기본값 · 표본을 읽는 쪽과 나눴습니다.
  - 위치: `packages/rendering/src/chart/chartKinds.ts` · `packages/shared/src/catalog/chartCreation.ts`

### Fixed

- **고대비 화면에서 날짜 배지의 글자가 보입니다.**
  - **Why**: 브라우저가 글자 뒤에 까는 바탕이 배지 글자를 덮었습니다.
  - 위치: `packages/shared/src/components/chart/chartInteraction.tsx`
