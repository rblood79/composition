## [터치 기기에서 Breadcrumbs S · L 의 라벨 ↔ 구분 간격이 커지지 않던 것 — 글자 기준 길이 식으로 쓴다] - 2026-12-21

### Fixed

- **Breadcrumbs 조각의 라벨 ↔ 구분 아이콘 간격 (S · L)**: 간격 (S2 `text-to-visual`) 이 숫자 px (`5.14px` · `6.86px`) 로만 전달돼 Preview · Publish 에 데스크톱 값이 박혔다. 터치에서 Canvas 는 7.06 · 8.94, DOM 은 5.14 · 6.86 이었다 (M 은 시트가 식으로 써서 같았다). 크기 블록의 길이 참조 (`{length.typography.text-xs*6/14~8/17}`) 를 그대로 넘겨 DOM 이 글자 변수 식을 쓴다 (`manualBoxRules.ts` `crumbGap`).
- 터치 비교 검사의 실패가 3건에서 1건으로 줄었다 (Toast 만 남음).
