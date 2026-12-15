---
description: style-ssot.md §5 — PropertyUnitInput commit 조건 (선택 전환 보호 · lastSavedValueRef · ↑/↓ stepper · shownNumber)
paths:
  - "apps/builder/src/builder/components/property/**"
---

# Style SSOT — PropertyUnitInput commit 조건 (§5)

> [style-ssot.md](style-ssot.md) 에서 분리 (2026-12-15) — 절 번호는 원래 파일 그대로.

## 5. PropertyUnitInput commit 조건

이 절이 정본이다 (구현 `components/property/PropertyUnitInput.components.tsx`).

- **선택 전환 보호**: focus 때 선택 id 를 ref (`focusedElementIdRef`) 로 잡고 blur 때 비교 — 다르면 onChange 를 건너뛴다. **Why**: mousedown → blur 순서라 blur 시점에 이미 새 요소가 선택돼 있다.
- **숫자 commit 판정은 `lastSavedValueRef` 기준 단독** — 숫자 blur · Enter · ▲▼ 와 목록의 preset 선택. `value` prop 과의 숫자 비교로 판정하지 않는다. **Why (ADR-909)**: 미리보기가 value prop 을 편집값으로 먼저 바꾸면 그 비교가 「변경 없음」 으로 판정해 저장이 빠졌다. ADR-909 가 고친 것은 이 숫자 경로다 — 친 글자가 preset · 키워드와 일치하는 blur · Enter 경로와 단위 메뉴에는 `value` prop 비교가 남아 있다.
- value prop 동기화 `useEffect` 는 같은 요소에 focus 중이면 건너뛴다. catalog 미리보기는 문서를 쓰지 않아 value prop 이 commit 값에 머물지만, 가드는 focus 중 외부 갱신으로부터 편집 세션을 지키는 방어로 유지한다.

- **↑/↓ 는 닫힌 칸에서 숫자 stepper 하나다** — `handleKeyDown` (capture) 이 `stopPropagation` 해 RAC ComboBox 로 보내지 않고, 목록이 열려 있을 때 (`menuOpenRef`) 만 RAC 의 항목 이동에 맡긴다. **Why (2026-11-02 /fix)**: `preventDefault` 만으로는 RAC `useComboBox` 의 ↑/↓ 가 닫힌 preset 목록을 열고 (`state.open('last')`) 가상 포커스를 옮겨, 이어진 Tab 이 그 항목을 commit 했다 (`if (state.isOpen) state.commit()`) — Gap 0 에서 ↑×3 Tab = M 토큰, ↑×30 Tab = Reset 으로 값 삭제 (Enter 는 정상). 회귀 테스트 `PropertyUnitInput.test.tsx` 「↑ on a preset field steps the number only」.
- **칸이 보이는 숫자는 한 곳에서 읽는다 (`shownNumber`)** — ▲▼ · label scrub 의 시작값 · 단위 변경의 숫자가 같은 함수를 지난다. 토큰 칸의 글자는 단계 이름 (「M」) 이라 `parseFloat(inputValue)` 는 NaN 이고 토큰의 `numericValue` 는 null 이다. **Why (2026-11-11 /fix)**: `1901c0507` 이 칸 글자를 단계 이름으로 바꾸며 ▲▼ 만 해석 px 를 읽게 고쳐, label scrub 은 0 에서 시작했다 — ⌥ 자유값 M(12)+4 → 4, 단계 끌기 M 한 칸 → L 이 아닌 0 기준 단계. 단위 변경 (Position inset 의 ▾ 메뉴 — 단계 뒤 px · %) 도 같은 결함이었다 — M → % 가 12% 가 아니라 기본값 100% (2026-11-11 /simplify). 회귀 테스트 `adr298TokenPreview.test.tsx` 「a step scrub on a token field walks from the token's step」 · 「a unit change on a token field keeps the token's number」 · token scrub 3 건.
