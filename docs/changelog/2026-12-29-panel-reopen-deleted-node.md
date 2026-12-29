## [닫아 둔 패널을 다시 열 때 Builder가 흰 화면이 되던 문제] - 2026-12-29

### Fixed

- **지운 요소를 보여 주던 Design 패널을 다시 열어도 Builder가 멈추지 않는다**: 요소를 고른 채 패널을 닫고 그 요소를 지운 뒤 다시 열면 화면 전체가 하얗게 되던 것을 고쳤다.
  - **Why**: 숨긴 패널이 다시 보이면 새 선택을 그리기 전에 마지막에 보던 요소를 먼저 구독하는데, 지워진 요소의 구독이 오류를 냈다.
  - 위치: `apps/builder/src/builder/catalogRuntime/readModel.ts` (`subscribeRead`)
