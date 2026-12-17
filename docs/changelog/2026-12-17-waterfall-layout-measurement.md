## [Waterfall 배치 비용 감소 — 동일 너비 열 측정과 Observer 재사용] - 2026-12-17

### Performance

- **GridList·CardView Waterfall의 중복 높이 측정과 구독 재연결 감소**
  - **Why**: 동일 너비 열에서도 열 이동 뒤 높이를 다시 측정하고, React 렌더마다 ResizeObserver를 해제·재연결했다.
  - 동일 너비 열은 카드 높이를 한 번 측정하며, 서로 다른 너비 열은 이동 후 재측정을 유지한다. 변경 없는 스타일은 다시 쓰지 않는다.
  - Observer 구독을 유지하고 렌더·크기·자식 변경의 배치 요청을 프레임당 한 번으로 병합한다. 최초 배치는 paint 전에 수행한다.
  - 결정적 회귀 입력에서 카드 높이 측정이 항목당 2회에서 1회로 감소했다. 실제 체감 속도 개선은 별도 측정 대상이다.
  - 위치: `packages/shared/src/catalog/runtime/waterfall.ts`, `waterfall.components.tsx`
