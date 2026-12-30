## [가상 스크롤 Table 의 검색 · 정렬이 1만 행에서 덜 밀림 — `windowRowElement` · `plainBoundRows`] - 2026-12-30

### Fixed

- **Publish · Preview 의 1만 행 Table 에서 검색 칸에 글자를 치면 화면이 늦게 바뀌던 것**
  - 화면 밖 빈 행은 문서 노드 컴포넌트가 아니라 RAC Row 하나로 둔다. 행마다 있던 store 구독이 사라져 결과가 바뀌는 글자 · 정렬 클릭 · 첫 로드 · 메모리가 함께 준다.
  - 행의 표시 값은 원본 행마다 한 번만 만든다. 글자마다 1만 행을 다시 만들고 있었다.
  - 결과가 같은 글자는 화면 밖 행을 내렸다가 다시 만들지 않는다.
  - `react-aria` 패치: collection 에서 자리가 그대로인 항목은 복사하지 않는다 (행 하나를 바꿔 끼워도 뒤의 행이 그대로다).
  - 실측 (production · headed Chrome · 1만 행, 글자 25개의 p95, 두 번씩): 1x 152 · 168 → 96 · 112 ms, 4x 408 · 520 → 264 · 264 ms. 120 ms 간격으로 이어서 칠 때 (한 번씩) 4x 784 → 304 ms.
  - **Why**: ADR-315 완료 (2026-11-20) 뒤 표 기능이 늘면서 결과가 같은 글자도 4x 에서 약 140 → 190 ms 로 느려져 있었다.
  - 위치: `packages/shared/src/catalog/runtime/domBinding.runtime.ts` · `runtime/dataBinding.ts` · `resolution/resolver.ts` (`CatalogRowWindow.whole`) · `patches/react-aria@3.53.1.patch`
