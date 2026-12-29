## [상태 · 오류 표시가 Canvas 와 Preview 에서 같고 Color field 가 Preview 를 비우지 않음 — library contract 120] - 2026-12-30

### Breaking Changes

- **library contract 119 → 120**: 달력의 오류 문구 부품과 Avatar group 의 항목 소유가 원본 구조를 바꾼다. 119 로 저장한 개발 프로젝트는 열리지 않는다 (마이그레이션 없음 — 개발 단계).

### Fixed

- **Color field 의 `channel` 을 Hue · Saturation · Brightness · Lightness 로 바꾸면 Preview 전체가 비던 것**
  - **Why**: 색 공간과 맞지 않는 채널을 RAC 가 거절한다. 채널에 맞는 공간을 두 화면이 같은 함수로 정한다.
  - 위치: `packages/shared/src/catalog/document/colorValue.ts` `catalogColorFieldChannel`
- **Calendar · Range calendar 의 오류 문구가 Canvas 에 없던 것**
- **비활성 Calendar · Accordion · 날짜 칸이 두 번 흐려지던 것, 비활성 Filter bar · Color swatch picker 가 Canvas 에서 그대로이던 것**
- **열린 Popover · Date picker 의 버튼이 Preview 에서만 눌린 모양이던 것**
- **점만 있는 Badge 의 크기와 자리, 달력 종류만 정했을 때의 언어**
- **Avatar group 의 Avatar 를 Canvas 에서 끌어 순서를 바꿀 수 있다**
