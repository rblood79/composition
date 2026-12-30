## [Canvas 에 안 보이는 외부 사진의 이유 안내 — 파일로 올리기] - 2026-12-30

### Added

- **다른 사이트가 읽기를 막은 사진이면 패널이 이유를 알리고 「파일 올리기…」 를 보인다** — Image · Avatar 의 속성과 이미지 채움 편집기
  - 올리면 그 사진이 프로젝트 파일이 되어 Canvas 와 Preview 에 모두 보인다. 실행 취소 한 번에 되돌아간다.
  - **Why**: CORS 헤더가 없는 사진은 `<img>` (Preview) 만 보여 주고 Canvas 는 픽셀을 읽지 못한다. 전에는 자리 그림만 보였다.
  - 위치: `apps/builder/src/builder/components/picture/UnreadablePictureNotice.tsx` · `workspace/canvas/skia/unreadablePictures.ts`

### Fixed

- **올린 사진이 Compare Mode 의 Preview 에 다시 편집할 때까지 나오지 않던 것** — Image · Avatar · 이미지 채움
  - **Why**: 파일이 준비됐다는 알림을 Preview 의 요소가 듣지 않았다.
  - 위치: `packages/shared/src/catalog/runtime/domBinding.runtime.ts` · `components/Avatar.tsx`
