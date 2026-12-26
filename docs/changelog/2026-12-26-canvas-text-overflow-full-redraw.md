## [글자 주변을 고칠 때 화면 전체를 다시 그리던 문제] - 2026-12-26

### Fixed

- **여러 줄 글자가 든 부분을 고치면 바뀐 곳만이 아니라 Canvas 전체를 다시 그리던 것을 고쳤습니다.**
  - **Why**: 글자 줄을 page 의 화면 픽셀에 맞추며 생긴 0.1px 안팎의 차이를 「글자가 상자 밖으로 넘쳤다」 로 판정했습니다.
  - 위치: `apps/builder/src/builder/workspace/canvas/skia/nodeRendererText.ts` (`paragraphOverflows`)
