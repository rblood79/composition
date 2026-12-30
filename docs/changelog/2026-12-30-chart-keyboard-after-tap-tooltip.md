## [차트를 톡 친 뒤 방향키로 가리킨 툴팁이 마우스 움직임에 닫히던 것 — `useTouchPoint`] - 2026-12-30

### Fixed

- **터치로 한 번 톡 친 차트를 방향키로 가리키면, 차트 밖에서 마우스를 움직일 때 툴팁이 닫히던 것**
  - 키보드가 가리킴을 넘겨받으면 터치 때의 「밖에서 지우기」 를 풀어 둔다. 톡 친 툴팁을 밖 누르기로 지우는 동작은 그대로다.
  - 위치: `packages/shared/src/components/chart/useTouchPoint.ts` · `chartTargets.tsx` · `source/useLargePointing.tsx`
