# Canvas 프레임 예약과 2026년 9월 비교 결과

## 현재 프레임을 예약하는 경로

[CatalogCanvas](../../apps/builder/src/builder/workspace/canvas/catalog/CatalogCanvas.tsx)는 [프레임 스케줄러](../../apps/builder/src/builder/workspace/canvas/skia/frameScheduler.ts)를 만든다. 상태를 변경하는 쪽에서 `requestCanvasFrame()`으로 구독자에게 알린다. 스케줄러는 다시 그릴 필요가 있을 때만 브라우저에 프레임을 요청한다.

- 대기 중인 요청이 있으면 같은 프레임에 변경을 모은다.
- 렌더링 중 새 요청이 들어오면 다음 프레임에 반영한다.
- 일시 정지 중에는 변경 여부를 기억한다. 해제 후 필요하면 프레임을 요청한다. 스케줄러를 폐기할 때는 예약을 취소한다.

이 동작은 [스케줄러 테스트](../../apps/builder/src/builder/workspace/canvas/skia/frameScheduler.test.ts)에서 확인한다. 화면이 멈추면 변경 지점에서 요청을 보냈는지, 구독과 일시 정지 상태가 맞는지, 렌더링할 프로젝트와 리비전이 일치하는지 차례로 확인한다.

## 채택 근거와 한계

2026년 9월 6일 production 빌드에서 이전 구현과 변경본을 번갈아 세 쌍 비교했다. 아래 수치는 당시 장비의 결과다. [당시 재측정 기록](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/frame-performance-remeasurement-20260906.md)에 조건이 남아 있다.

| 측정값                         |            변경 전 |           변경 후 |
| ------------------------------ | -----------------: | ----------------: |
| 유휴 상태의 렌더 콜백 수, 10초 |              1,202 |                 0 |
| 유휴 CPU 시간, ms/s            |             24.334 |            20.390 |
| 팬·줌·편집 프레임 시간 p95, ms | 10.0 / 10.3 / 10.3 | 9.9 / 10.2 / 10.2 |
| 편집 프레임 시간 p99, ms       |               42.0 |              41.7 |

유휴 콜백은 사라졌지만 편집 지연은 남았다. 당시 측정만으로 모든 장비에서 120Hz를 충족한다고 판단할 수 없다. 새 비교는 [측정 규칙](../../.claude/rules/measurement-validity.md)과 [호출 수 회귀 검사](completed/246-deterministic-count-ratchet-and-begin-frame-harness.md)에 맞춰 같은 입력과 환경에서 진행한다.

[정리 전 원문](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/react-skia-zustand-frame-performance-design.md)
