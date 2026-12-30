## [멀리 스크롤한 뒤에도 Home · End 가 focus 가 있던 행의 첫 · 마지막 칸으로 감 — `tablePendingCell`] - 2026-12-30

### Fixed

- **가상 스크롤 Table 에서 칸에 focus 를 둔 채 멀리 스크롤하고 Home · End 를 누르면 표의 첫 · 마지막 행으로 가던 것**
  - 행 창이 떠난 칸은 사라지고 focus 는 행에 남아, RAC 가 이 키를 행 단위 이동으로 읽었다. 이제 그 행을 다시 보이게 하고, 칸이 채워지면 있던 칸에서 키를 처리한다.
  - ← · → 도 같다 — 전에는 아무 일도 일어나지 않았다. 칸을 기다리는 동안 이어 누른 이동 키는 순서대로 처리한다.
- **Ctrl + Home · End 로 아직 칸이 없는 첫 · 마지막 행에 가면 focus 가 행에 머물던 것**
  - 칸이 채워지면 첫 행의 첫 칸, 마지막 행의 마지막 칸으로 간다.
- 위치: `packages/shared/src/catalog/runtime/tablePendingCell.ts`
