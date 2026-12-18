## [글자 크기에서 계산하는 컨트롤 치수 한 벌 「X」 — ADR-345 내장 한 벌 추가] - 2026-12-18

### Added

- **Theme 패널 「Style」에서 고를 수 있는 한 벌 「X」** — 컨트롤의 padding · 간격 · 아이콘 · 높이를 크기마다 적어 두지 않고 글자 크기 하나에서 계산한다
  - 식 (모두 1px 반올림): `py = fs/2` · `px = 11/14·fs` · `gap = py` · 아이콘 `1lh` · `높이 = lh + 2·py` (M 은 32px). `py` · `px` 는 테두리 바깥 면까지의 거리라 `padding = 값 − border` — 테두리 두께가 달라도 높이가 같다
  - 적용: Button · LinkButton · ActionButton · ToggleButton · Badge (가로 padding · 간격), 필드 상자 `Input` · `DateInput` (가로 padding), 필드 안 버튼 · 증감 (`1lh`)
  - 확인: Builder 에서 XS ~ XL 5개 크기로 Canvas · Preview DOM 치수가 같다 (Badge · Button · TextField · NumberField · ComboBox · Select)
  - 위치: `packages/shared/src/catalog/designSystem/formula/` (`ladder.ts` 식 · `rules.ts` 규칙 · `index.ts` 한 벌)
- **한 벌 토큰 `fieldButtonSize`** — 필드 안 버튼 · 증감 버튼의 정사각 크기 (`{size.field-button.<S>}`). 선택 항목이라 쓰지 않은 한 벌 (기본 · shadcn · 저장된 한 벌) 은 S2 값 그대로다
  - 위치: `designSystem/types.ts` · `validate.ts` · `tokenDependencies.ts` · `runtime/resolveThemeSnapshot.ts` · `rendering/primitives/device.ts`

### Changed

- 식으로 풀리지 않는 곳은 기본 값이 남는다 — Button outline 은 fill 보다 4px 넓고 (기본 한 벌도 같음), Tag · Select 는 수동 시트가 그려 한 벌이 교체할 수 없으며, 필드 끝 padding 은 코드 (`fieldPrefix.ts`) 의 값이다
