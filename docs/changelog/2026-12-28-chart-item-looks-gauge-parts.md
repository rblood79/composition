## [차트 — 항목마다의 무늬와 색 · 범위 띠 · 게이지 부품 (ADR-352 P1 예제)] - 2026-12-28

### Added

- **항목마다의 모양.** 계열 · 조각 · 단계 · 노드마다 무늬 8가지, 이어지는 둘째 · 셋째 색, 선 두께를 정합니다. 색에는 「Neutral」 · 「Positive」 · 「Negative」 도 고를 수 있습니다.
- **증가와 감소의 색.** 막대에도 「Sign Colors」 가 있고, 막대 · 선 · 면 · 캔들 · 기울기 차트에서 증가와 감소의 색을 따로 고릅니다. 기울기 차트는 어느 쪽이 좋은지 (「Better When」) 를 정합니다.
- **계산하는 범위 띠.** 이동평균 띠와 신뢰구간을 차트가 계산합니다. 오차 막대, 띠의 채움과 경계선도 고릅니다.
- **주석.** 기한 (「Deadline」), 목표까지 이어 긋기 (「Goal projection」), 주말의 빗금, 추세선의 선 모양 · 색 · 흐림.
- **레이어.** 막대 위에 쌓기, 뒤로 보내기, 선 모양과 무늬, 둘째 축의 범위.
- **게이지의 부품.** 바늘 4가지, 안팎 눈금과 숫자, 부채꼴 채움, 바깥 고리, 점열, 가운데 원판, 번짐.
- **방향과 묶음.** 세로 Dumbbell · Beeswarm, 가로 Box · Violin, 색으로 나눈 Box · Beeswarm, 쌓은 Histogram, 가운데 맞춤 100% 막대, 오름차순 순위 (Bump).
- **그 밖에** 사각 단위 막대와 바탕 막대, 선 위쪽 채움, 값 글자의 겹침 피하기, 달력의 분기 구분, Sankey 의 연결선 색과 세로 이름, Treemap 의 배치와 금액, 원형 눈금.
  - 위치: `packages/rendering/src/chart/marks/art.ts` · `packages/rendering/src/chart/families/{art,dial,gaugeParts}.ts` · `apps/builder/src/builder/panels/properties/ChartItemLookCells.tsx`

### Changed

- **종류를 바꾼 차트의 그림이 바뀔 수 있습니다.** 앞 종류에서 정한 값이 남아 있고 새 종류가 이번부터 그 값을 읽으면 적용됩니다: Histogram 의 누적, Box 의 가로 방향과 색, Ridgeline 의 범주 색, Candlestick 의 축 자리와 봉 간격, 막대의 증감 색.
- **Breaking — 저장 계약 118 → 119.** 이전 계약으로 저장한 프로젝트는 변환하지 않고 거절합니다.

### Fixed

- **Radar 의 툴팁 견본이 그린 계열의 색과 같습니다.**
- **열을 직접 고른 Sankey 에서도 노드마다의 색을 정할 수 있습니다.**
- **좁은 Candlestick 의 이동평균 이름이 상자 밖으로 잘리지 않습니다.**
