## [Library 잠금 해제 — Layers 가 펼쳐져 있으면 오류가 나던 것] - 2026-12-20

### Bug Fixes

- Components 의 Library 원본 잠금을 전환하는 순간 Layers 가 원본 안쪽 부품 행까지 읽고 있으면, 사라진 옛 노드를 읽어 `CATALOG_SUBSCRIBER_FAILED` 오류가 날 수 있던 문제를 고쳤습니다. 읽기 모델이 화면을 바꾸는 같은 단계에서 새 구조를 따라갑니다 (2026-12-17 성능 개선에서 생긴 회귀).
