## [터치 비교 검사를 G3 게이트에 넣고, DateRangePicker 구분 글자 행간을 기기 두 벌로 쓴다] - 2026-12-21

### Fixed

- **DateRangePicker 구분 글자 (`–`) 행간**: 필드 크기가 정한 글자 (XS 는 `text-2xs`) 위에 Text 크기 블록의 다른 단계 (`text-xs`) 행간 비율이 빌드 때 숫자 (`1.333`) 로 남아, 터치 기기에서 Canvas (터치 비율 1.2 × 글자) 와 Preview · Publish (데스크톱 비율 그대로) 의 높이가 1.7px 갈렸다. 그 단계의 데스크톱 · 터치 비율을 기기 플래그로 바꾸는 식으로 쓴다 (`catalogDeviceForeignStepRatioCss`). 터치 비교 검사의 알려진 차이 목록이 비었다.

### Changed

- **`pnpm gate:g3-ratchet` 이 터치 arm 을 함께 돈다**: 팔레트 대칭 검사를 `VITE_ADR295_DEVICE=touch` 로 한 번 더 돌려 같은 판정에 합친다 (397건 추가, 게이트 약 +40초). 터치 Canvas ↔ DOM 회귀가 게이트에서 막힌다.
- `.claude/rules/catalog-subparts-title-text.md` 의 Toast 동작 버튼 설명을 원본 template 대로 (`fill`) 고쳤다.
