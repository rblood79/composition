## [성능 회귀 정리 — 카드 여백·선택 상태 조회·고정 측정 입력] - 2026-12-17

### Performance

- **카드 여백 후보 해석 중복 감소**: 공통 카드 여백을 노드당 한 번 해석하고, 없는 카드 후보 검사를 생략한다. 작성한 여백과 step/timeline/card의 우선순위는 유지한다.
  - **Why:** 일반 요소도 각 방향에서 빈 카드 여백 후보를 반복 해석하고 있었다.
  - 위치: `packages/shared/src/catalog/runtime/boxModel.ts`
- **선택 상태 재조회 감소**: 메뉴는 선택과 활성 정의를 같은 snapshot에서 읽고, 선택·hover 강조는 render에서 읽은 활성 정의를 재사용한다.
  - 위치: `catalogRuntime/canvasMenu.ts`, `shortcuts.ts`, `canvas/catalog/catalogOverlay.ts`

### Infrastructure

- **성능 fixture의 입력 고정**: Toolbar의 세 버튼과 구분선을 한 명령으로 구성하고 Card 배치 영역을 기존 기준의 345px로 유지한다. 제품 Toolbar 예시와 Card의 현재 여백은 보존한다. 전체 resolved 트리 개수와 해시를 기록해 현재 페이지 밖의 원본 확장도 추적한다.
  - **Why:** 라이브러리 예시의 버튼 증가와 Card 높이 변경이 같은 이름의 fixture에서 렌더링 부하와 공간 검색 범위를 바꾸었다.
  - 위치: `apps/builder/scripts/perfAppFixture.mjs`, `perf-baseline.mjs`
- **고정 카메라 적용 시점 보장**: Canvas 검증용 `setCamera`가 동적 import를 예약하고 반환하던 경로를 기존 viewport 명령의 동기 호출로 연결한다.
  - 위치: `canvas/catalog/CatalogCanvas.tsx`

### Tests

- 카드 여백 우선순위·반복 해석, 메뉴와 overlay의 snapshot 재사용, Toolbar fixture 기본 항목 교체, 페이지 밖 resolved 트리 변경 감지를 회귀 테스트로 고정한다.
- 전체 15개 성능 시드에서 기존 A등급 초과 26개를 해소하고, 두 실행에서 일치한 호출 지표 7개의 상한을 하향한다. fixture 관련 상한은 유지한다. 프레임 시간 개선을 주장하지 않는다.
