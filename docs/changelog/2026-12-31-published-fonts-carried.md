## [게시 화면은 자기가 가진 글꼴만 쓰고, 빠지는 글꼴을 알린다 — published fonts are the ones it carries] - 2026-12-31

### Changed

- **외부 주소로 등록된 글꼴은 게시 화면에 실리지 않는다** — 기본 글꼴로 나오고 그 주소로 요청하지 않는다. 게시할 때 글꼴 이름을 알리고, 글꼴 파일을 올리면 실린다 (ADR-356 결정 4)
  - **Why**: 옛 프로젝트에서 온 글꼴이 외부 주소를 가지면 게시 화면이 열 때마다 그 주소를 불렀다. 폐쇄망에서는 오지 않는 글꼴이다
  - Builder 와 비교 모드의 Preview 는 그 주소를 그대로 읽는다. 편집 화면에서는 보이고 게시 화면에서는 기본 글꼴일 수 있어 알림을 둔다
- **더 이상 제공하지 않는 글꼴 (Adobe Clean Spectrum) 을 쓰는 곳의 수를 게시할 때 알린다**
- **게시 파일에는 그 사이트가 쓰는 글꼴만 들어간다** — 올린 글꼴 목록은 브라우저의 모든 프로젝트가 함께 써서, 다른 프로젝트의 글꼴까지 따라갔다
- 게시 화면의 빌드가 기본 글꼴 파일과 라이선스 원문 (`publish/licenses/`) 을 스스로 싣는다 — 그 폴더를 옮기는 다음 단계에서 글꼴 주소를 따로 고치지 않는다
  - 위치: `packages/shared/src/utils/fontRegistry.ts` `publishedFontRegistry` · `sortFontFacesForBundle` · `apps/publish/src/fontFiles.ts` · `apps/publish/src/App.tsx` · `apps/builder/vite.publish.config.ts` · `useCatalogProjectFiles.tsx`
