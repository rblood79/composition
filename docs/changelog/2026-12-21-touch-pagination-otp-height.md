## [터치 기기에서 Pagination 쪽 버튼 폭과 OtpInput 셀 높이가 커지지 않던 것 — 컨트롤 높이 변수로 쓴다] - 2026-12-21

### Fixed

- **Pagination 쪽 버튼 (ActionButton) 의 최소 폭**: 정사각 최소 폭 (컨트롤 높이) 이 토큰 출처 없이 숫자로만 전달돼 Preview · Publish 에 `min-width:32px` 가 남았다. 터치에서 Canvas 는 40 · DOM 은 32 였다. 최소 높이와 같이 `{size.height.<S>}` 출처를 유지하고 기기 변수로 쓴다 (`ruleDefinition.ts` · `catalogDeviceControlCss`).
- **OtpInput 셀 줄 높이**: 컨트롤 높이가 `32px` 로 박혀 있어 터치에서 Canvas (40) 와 어긋났다. Input 규칙의 최소 높이 `{size.height.M}` 변수를 쓴다 (`catalogOtpDeviceStyle`). 디자인 시스템 세트가 셀 높이를 길이로 적은 경우는 기존 식을 따른다.
- 터치 비교 검사의 실패가 5건에서 3건으로 줄었다 (Toast · Breadcrumbs S · L 이 남음). 알려진 예외에서 Pagination M · L 을 뺐다.
