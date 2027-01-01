## [새 테이블의 프리셋이 샘플로 바뀌었다] - 2027-01-01

### Changed

- **「시작 방법 → 샘플」**: 업무 세계와 차트 전용 표를 고른다. 빈 값 비율은 차트 전용 표에서 정한다. 맞는 샘플이 없는 컴포넌트에서 열면 알려 준다.
  - 위치: `apps/builder/src/builder/panels/datatable/editors/DataTableCreator.tsx` · `SampleWorldSection.tsx`

### Removed

- **옛 프리셋 28 개**: 사용자 · 상품 · 주문 · 게시물 등 서로 이어지지 않던 표다. 같은 내용은 업무 세계의 사람 · 품목 · 수주 · 콘텐츠에 있다. 쇼핑몰과 소비자용 표는 다시 만들지 않았다. 이미 만든 표는 프로젝트에 그대로 있다.
  - 위치: `apps/builder/src/builder/panels/datatable/presets/`
