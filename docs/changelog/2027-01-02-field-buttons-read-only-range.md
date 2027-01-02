## [ADR-359 Phase 4 — 필드 버튼과 Group 상태의 Canvas · Preview 일치] - 2027-01-02

### Fixed

- **NumberField 증감 버튼**: 읽기 전용이거나 값이 범위 끝이면 Canvas 에서도 비활성으로 보인다.
  - **Why**: Canvas 는 필드의 비활성만 읽었다.
- **ComboBox · DatePicker · DateRangePicker**: 읽기 전용에서 여는 버튼이 Canvas 에서도 비활성이다.
- **Group**: 오류 · 읽기 전용이 Preview 의 요소에 닿고, 그 상태를 조건으로 한 자식이 Canvas 와 같이 보인다.
