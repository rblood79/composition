## [차트 — 실시간 데이터 · 대량 데이터 파일 (ADR-352 Phase 4)] - 2026-12-27

### Added

- **주기로 바뀌는 데이터를 이어서 봅니다.** 「실시간」 을 「최근 이력」 으로 두면 갱신마다 표본이 쌓이고 개수 · 기간에서 오래된 것부터 빠집니다. 「멈춤 버튼」 을 켜면 보는 사람이 화면을 멈추고, 다시 누르면 최신으로 돌아갑니다. 갱신에 실패하면 마지막 성공값과 그 시각을 보입니다.
- **데이터 파일로 큰 차트를 그립니다.** 선 차트와 산점도에 JSON 파일 (16 MB · 200,000행 · 32열까지) 을 연결합니다. 고른 열만 저장되고, 게시하면 그 열의 모든 행이 함께 나갑니다. 가리킴 · 방향키 · 선택은 줄이기 전의 원래 행을 찾습니다.
- **마지막 값 · 증감 색 · 바탕 무늬 · 구간 빗금.** 선 · 면 차트에 「현재 값」 · 「증감 색」, 선 · 면 · 막대에 「바탕 무늬」 가 생겼고, 값 구간 주석을 빗금으로 채울 수 있습니다.
- **게이지의 구간색.** 구간 경계를 적고 「구간색」 을 고르면 값이 든 구간의 색으로 바뀝니다.
  - 위치: `packages/rendering/src/chart/largeRows.ts` · `packages/rendering/src/chart/marks/live.ts` · `packages/shared/src/components/chart/source/` · `apps/builder/src/builder/panels/properties/ChartDataFileControl.tsx`

### Changed

- **Breaking — 저장 계약 114 → 115.** 이전 계약으로 저장한 프로젝트는 변환하지 않고 거절합니다.
- **Publish 는 속성 패널만 읽는 정보를 더 받지 않습니다** (속성 이름표 · 선택지의 보임 조건 · 단계 · 단위).
  - 위치: `apps/builder/vite.publishDefinitions.ts`
