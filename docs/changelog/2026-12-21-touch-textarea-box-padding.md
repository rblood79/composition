## [터치 기기에서 TextArea · TokenField 의 안쪽 여백과 TextArea 줄 높이가 커지지 않던 것 — 데스크톱 px 대신 기기 변수로 쓴다] - 2026-12-21

### Fixed

- **TextArea · TokenField 상자의 위 · 아래 padding**: 터치 기기에서 입력 상자가 커지는데 여백은 데스크톱 값 (`5px`) 으로 남았다. 한 줄 Input 의 가운데 맞춤 식 (컨트롤 높이 − 줄 높이 − 테두리) 을 기기 변수 위에서 쓴다 (`catalogFieldBoxDeviceLengths`).
- **TextArea 의 `<textarea>` 높이**: 상자 안 입력은 `rows × 줄 높이` 인데 `54px` 로 박혀 있었다. 글자 크기 · 줄 높이 변수로 계산한다 (`catalogDeviceRowsHeightCss`).
- 터치 비교 검사의 실패가 13건에서 5건으로 줄었다 (TextArea 4 · TokenField 4 해소; 남은 것은 Toast · Breadcrumbs S · L · Pagination XL · OtpInput).
- 부수: 이전 커밋에 남아 있던 임시 probe 테스트를 지웠다.
