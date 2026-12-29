## [한 장만 보이는 Carousel 의 순서를 Canvas 에서 끌어 바꾼다] - 2026-12-29

### Fixed

- **한 장만 보이는 Carousel 에서도 슬라이드를 끌면 순서가 바뀐다**
  - Carousel 의 길이를 슬라이드 수로 나눠, 한 칸만큼 끌 때마다 한 자리씩 옮긴다. 놓일 자리는 파란 선으로 보인다. 세로 Carousel 은 위아래로 끈다. 슬라이드가 셋일 때 3분의 1만큼 끌면 두 번째, 3분의 2만큼 끌면 세 번째가 된다
  - **Why**: 옆 슬라이드가 보이지 않아 놓을 기준이 없었다
  - 위치: `apps/builder/src/builder/catalogRuntime/canvasGesture.ts`
