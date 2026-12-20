## [터치 기기에서 Preview · Publish 의 글자 · 필드 버튼이 커지지 않던 것 — 상속한 글자 크기 · 행간과 필드 버튼 정사각을 기기 변수로 쓴다] - 2026-12-21

### Fixed

- **라벨 · 설명 · Step · Timeline 제목 등 부모 글자를 상속하는 Text**: 터치 기기 (휴대폰 · 태블릿) 에서 상자는 커지는데 글자는 데스크톱 크기 (`14px`) 로 남았다. 상속한 크기 · 행간은 inline 으로 쓰지 않고 부모의 토큰 변수가 그대로 닿는다.
  - **Why**: Canvas 가 읽는 숫자 (`inheritedFontOf`) 를 DOM 이 그대로 px 로 박았다. 같은 화면의 버튼 글자는 토큰 변수라 커졌다.
  - 위치: `catalog/runtime/compositionRoot.ts` (`INHERITED_SIZE` · `INHERITED_LINE` 표시) · `domBinding.runtime.ts` (Text · 필드 라벨 부품)
- **필드 안 버튼 (ComboBox · DatePicker · NumberField 증감 · DateRangePicker)**: 정사각이 `20px` 로 남았다. Button 규칙 `field-button` 블록의 기기 변수를 쓴다 (`catalogFieldButtonSquareCss`).
- **Breadcrumbs 구분 아이콘**: Canvas 가 터치 배율을 두 번 적용했다 (15.6 → 12.5). 접힘 메뉴 상자도 기기 단위로 맞췄다.
- 알려진 예외 목록에서 Select · Cascader · ColorSlider M 을 뺐다 (터치 비교 검사에서 대칭이 됐다).
