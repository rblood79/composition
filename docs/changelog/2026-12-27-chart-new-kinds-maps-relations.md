## [차트 — 새 종류 10개: 지도 · 관계 · 통계 (ADR-352 Phase 6)] - 2026-12-27

### Added

- **지도 넷.** 나라마다 값의 단계로 칠하는 Choropleth Map, 크기로 보이는 Bubble Map, 두 지점을 잇는 Route Map, 돌려 보는 Globe. 나라 코드나 경도 · 위도 열을 고르면 됩니다. Choropleth 는 빗금 상태 · 점 격자 · 위경선 · 표식 모양을 고를 수 있습니다.
- **관계 둘.** 노드와 상위 노드 열로 그리는 Tree Chart (가로 · 세로 · 방사형) 와 출발 · 도착 열로 그리는 Network Chart.
- **통계와 벡터 넷.** ECDF · Hexbin · 2D Density · Vector Field.
- **방문자가 그림을 움직입니다.** 지도 확대 · 이동 · 지역 맞춤, 지구본 돌리기, 노드 옮기기, 트리의 가지 접기. 끌기와 버튼, 키보드로 됩니다. 지도의 휠은 Ctrl 이나 Cmd 를 눌러야 확대입니다.
  - 위치: `packages/rendering/src/chart/families/{plot,graph,atlas}/` · `packages/shared/src/components/chart/explore/ChartVisit.tsx`

### Changed

- **기존 Map 에 나라 경계선이 보입니다.** 새로 만드는 지도는 표식 이름도 적습니다 (「Value Labels」).
- **Breaking — 저장 계약 116 → 117.** 이전 계약으로 저장한 프로젝트는 변환하지 않고 거절합니다.

### Fixed

- **비워 둔 px 칸이 0 대신 「자동」 으로 보입니다.** 막대 묶음 간격 (Group Gap) 과 눈금 간격 (Tick Spacing) 이 정하지 않은 값을 0 으로 보였습니다.
