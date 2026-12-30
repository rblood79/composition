## [가상 스크롤 Table 의 짧은 칸이 행 높이를 채우고 머리글 배경이 보임] - 2026-12-31

### Fixed

- **한 칸만 줄이 바뀌어 키가 큰 행에서 다른 칸의 배경이 행 중간에서 끝나던 것** · 머리글 상자의 높이가 0 이라 머리글 배경이 칠해지지 않던 것. Canvas 와 가상 스크롤을 쓰지 않는 Table 은 전부터 맞았다.
  - 위치: `packages/shared/src/components/styles/Table.css`
- **필터의 고정 값 조건을 「값이 있음 · 없음」 으로 바꾸면 거부되던 것**: 비교할 값이 없는 조건이라 적어 둔 값을 함께 지운다. 다른 비교로 돌아오면 빈 값부터 다시 적는다.
  - 위치: `apps/builder/src/builder/catalogRuntime/viewAuthoring.ts` (`catalogEditFilterCondition`)
