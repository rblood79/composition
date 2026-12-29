## [나눠 받는 파일 하나를 받지 못해도 화면이 사라지지 않음 — `chunkLazy` · `ChunkBoundary`] - 2026-12-30

### Fixed

- **재배포나 연결 끊김으로 부품 파일 하나를 받지 못하면 Builder · Preview 전체가 빈 화면이 되고 Publish 는 전체 오류 화면이 되던 것**
  - 받지 못한 자리만 알림과 「다시 시도」 로 바뀐다. 누르면 새로고침 없이 다시 받고, 같은 부품을 쓰는 자리가 함께 낫는다.
  - 그림이 이미 쓸 만한 자리 (Rating 의 별 · Resizable 의 선 · 끌기 없는 목록 · 기본 툴팁) 는 그 그림을 유지한다.
  - 차트의 도구 줄 · 고정 버튼, Gantt 의 기간 · 배율 도구처럼 그림은 남고 조작만 빠지는 자리도 알린다. 한 자리가 다시 받으면 받지 못한 나머지도 함께 낫는다.
  - Canvas 글자 편집기를 받지 못하면 쓰던 입력 칸에서 그대로 이어 쓰고 저장한다. 서식 있는 글은 읽기 전용으로 남고 까닭을 알린다.
  - 언어 파일을 받지 못하면 다른 언어로 열고, 하나도 받지 못하면 알림과 새로고침을 보인다 (전에는 빈 화면).
  - **Why**: `React.lazy` 의 로드 실패는 렌더 오류라 오류 경계가 없으면 뿌리까지 올라간다. 경계는 패널 전체 (ADR-242) 와 Publish 최상위에만 있었다.
  - 위치: `packages/shared/src/chunk/` · `apps/builder/src/builder/components/feedback/PartBoundary.tsx` · `workspace/canvas/catalog/CatalogTextEditor.tsx`
  - 확인: `apps/builder/scripts/lazy-load-failure-live.mjs` (production 빌드에서 요청 차단) 수정 전 0/10 → 수정 후 15/15 (조작 부품 · 언어 5건 추가), Chrome · WebKit
