## [Chart 팔레트 통합 — Theme Accent 원색과 자동 개수 파생] - 2026-12-17

### Breaking Changes

- **ColorSwatchPicker 기본 항목도 공통 10색으로 변경되어 라이브러리 계약을 107로 갱신했다.**
  - 이전 계약 문서는 프로젝트 정책에 따라 자동 변환 없이 거절한다.
  - categorical 팔레트에서 범위를 벗어난 11·12번 지정은 기존 validator의 경고·기본색 처리 규칙을 따른다. 자동 순환 배정은 현재 팔레트 길이를 사용한다.

### Changed

- **Chart 기본 팔레트가 Theme Accent 프리셋 10색을 공유한다.**
  - **Why**: Adobe categorical 12색과 개수·토큰을 여러 곳에서 별도로 관리해 Theme와 Chart 색상이 달랐다.
  - 원색표 하나에서 Chart 색·토큰·기본 개수·색 선택지가 파생된다. 프리셋을 끝에 추가하면 기존 명시 슬롯 순서를 유지하며 Chart 팔레트도 늘어난다. 새 함수는 추가하지 않았다.
  - `mono`의 기존 팔레트는 유지하며 Canvas·Preview 모두 선택된 팔레트의 실제 개수로 시리즈를 배정한다.
  - 위치: `packages/rendering/src/primitives/accentPresets.ts`, `chartPaletteMap.ts`, `packages/shared/src/catalog/generated/componentRulesTable.ts`
