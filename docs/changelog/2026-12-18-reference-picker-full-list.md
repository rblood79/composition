## [참조 값 피커 — ▾ 로 열면 전체 행 · Esc 는 목록만] - 2026-12-18

### Fixed

- **데이터 행 양식의 참조 값 피커**: ▾ 버튼이나 ↓ 키로 목록을 열면 칸에 든 값과 관계없이 대상 표의 행을 모두 보여 줍니다. 입력하면 그 글자로 다시 좁혀집니다. 이제 값이 `B` 인 칸에서도 지우지 않고 바로 `A` 행을 고를 수 있습니다.
  - **Why:** 목록을 피커가 직접 거르면서 연 방식을 구분하지 않아, 칸의 현재 값으로 걸러진 목록만 보였습니다. RAC ComboBox 의 「▾ 로 열면 전체」 규칙은 RAC 가 직접 거르는 목록에만 적용됩니다.
  - 위치: `apps/builder/src/builder/panels/datatable/grid/FieldValueInput.tsx` (`ReferenceComboBox`)
- **참조 값 피커의 Esc**: 목록이 열린 상태에서 Esc 를 누르면 목록만 닫힙니다. 이전에는 행 양식(값을 바꿨으면 버릴지 묻는 창)이나 격자 칸 편집까지 함께 닫혔습니다.
  - **Why:** RAC ComboBox 는 `allowsCustomValue` 일 때 Esc 이벤트를 바깥으로 계속 전달합니다. 그래서 양식과 격자의 Esc 처리가 같은 키를 한 번 더 받았습니다.
  - 위치: 같은 파일 (`ReferenceComboBox` 입력의 keydown)
