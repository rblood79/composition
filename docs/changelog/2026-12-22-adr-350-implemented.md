## [데이터 점검 완료 — ADR-350 Implemented, 성능 기준을 점검을 닫은 상태와의 차이로] - 2026-12-22

### Documentation

- 데이터 점검 화면과 API 표의 「전체 읽기」 를 완료로 닫았습니다. 기능 설명은 [점검 화면](2026-12-19-data-check-view.md) · [전체 읽기](2026-12-22-data-check-read-all.md) 항목에 있습니다.
- 성능 기준 G2 를 「프레임 p95 16.7ms 이하」 에서 「점검을 닫은 상태와의 p95 차이 0.5ms 이하」 로 바꿨습니다.
  - Why: 점검을 닫은 상태도 이전 기준을 넘어 (17.4 ~ 17.5ms) 점검 화면이 더하는 비용을 재지 못했습니다.

### Performance

- 「전체 읽기」 를 넣은 코드로 50 표 × 5,000 행에서 다시 쟀습니다. 점검을 열 때 늘어난 프레임 p95 는 일부만 받은 API 표 0.1ms, 전체를 받은 API 표 0.0ms 입니다 (14쌍의 프레임을 합쳐 비교).
  - 위치: `docs/adr/completed/350-data-check-view-project-wide-violations-unverified.md` · `docs/adr/design/350-data-check-view-project-wide-violations-unverified-breakdown.md` §7
