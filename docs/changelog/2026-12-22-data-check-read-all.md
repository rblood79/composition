## [데이터 점검 — ADR-350 Phase 4, 미확인 API 표의 「전체 읽기」] - 2026-12-22

### Added

- 데이터 점검의 미확인 줄 중 API 로 채우는 표의 줄에 「전체 읽기」 버튼이 생겼습니다. 누르면 그 표의 API 를 마지막 쪽까지 읽고, 점검이 전체 행으로 다시 돌아 미확인이 위반 · 정상으로 풀립니다. 읽는 동안 버튼은 「읽는 중…」 으로 막힙니다.
  - 끝까지 못 읽으면 사유를 줄에 남기고 이미 있던 행은 바꾸지 않습니다: 1만 행 초과 · 전체 수보다 적음 · 서버가 이미 준 쪽을 다시 줌 · 다음 쪽 커서를 요청에 실을 자리가 없음 · 응답에서 행 목록을 찾지 못함 (응답 데이터 경로를 정하라는 안내) · 요청 실패. 부모별로 자식을 주는 계층 API 는 표만으로는 전체를 읽을 수 없어 사유와 함께 미확인으로 둡니다.
  - 요청 · 판정은 Preview 가 목록 전체를 읽을 때와 같습니다 (같은 서버에 같은 요청 순서 — G5 시험). Builder 의 저장한 secret (기본 주소 포함) · dev proxy 는 한 번 실행과 같이 씁니다.

### Changed

- API 를 한 번 실행했을 때 응답이 끝을 알리면 (전체 수에 닿음 · 선언한 쪽의 마지막) 그 표는 「전체를 받음」 으로 점검됩니다. 전에는 API 표가 늘 미확인이었습니다. 이 표시는 실행 결과 캐시와 함께 저장되어 다시 열어도 남고, API 나 필드를 고치면 다시 미확인이 됩니다.
  - 위치: `packages/shared/src/collections/wholeRead.ts` · `executeCollectionEndpoint.ts` (`readEndpointAnswer`) · `apps/builder/.../stores/utils/dataActions.ts` (`runtimeReads` · `readAllEndpoint`) · `panels/datatable/utils/endpointWholeRead.ts` · `components/DataCheckView.tsx`
