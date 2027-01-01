## [캔들스틱 · 벤 다이어그램의 샘플 표가 생겼다] - 2027-01-01

### Added

- **차트 전용 표**: 「새 테이블」 에서 「원자재 시세」 와 「자격 보유 겹침」 을 만들 수 있다. 캔들스틱이나 벤 다이어그램에서 열면 맞는 표로 나오고, 만들면서 바로 연결한다.
  - 위치: `apps/builder/src/builder/panels/datatable/presets/world/chartTables.ts`

### Fixed

- **「미리보기」 창이 계산 필드의 합계가 있는 프로젝트를 연다**: 전에는 「프로젝트를 불러올 수 없습니다」 로 멈췄다. 게시한 결과물도 같다.
  - 위치: `apps/publish/src/openProject.ts` · `packages/shared/src/catalog/scope/scopedLoad.ts`
