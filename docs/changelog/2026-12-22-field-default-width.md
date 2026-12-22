## [Fit content 입력칸이 S2 기본 폭으로 Canvas 와 Preview 에서 같다 — field default width] - 2026-12-22

### Changed

- **TextField · TextArea · NumberField · ComboBox · SearchField · ColorField 를 Fit content 로 두면 입력 상자가 S 192 · M 208 · L 224 · XL 240 (XS 176) 이다** — Canvas 는 상자의 여백만 남아 M 38 ~ 68, Preview 는 브라우저 기본 입력칸 (`<input size=20>`) 이라 178 ~ 218 이었다
  - **Why**: 입력칸의 기본 폭을 정한 값이 없었다. S2 는 `fieldInput()` 의 `--defaultWidth` 를 상자에 `contain: inline-size` + `contain-intrinsic-width` 로 준다 — 같은 값 · 같은 방식으로 옮겼다. S2 에 없는 XS 는 간격 (16) 을 이은 176 이다 (사용자 결정)
  - 좁은 가로 배치에서 입력칸이 줄어드는 하한도 이 폭이다 (Preview 는 전에도 브라우저 기본 폭이 하한이었다). 고정 폭 · 100% 의 폭은 그대로다
  - 위치: `rule/fieldWidth.ts` (값) · rule `sizes[*].boxWidth` · `runtime/fieldPrefix.ts` `catalogFieldBoxWidth` · `compositionRoot.ts` `fieldBoxLayout` · `domBinding.runtime.ts` `fieldBoxContainment` · 엔진 `containedContentWidth`

### Fixed

- **옆 라벨 (Label Position - Side) 의 Fit content 폭이 Canvas 에서 상자 여백 · 테두리만큼 좁지 않다** — grid 가 내용 폭을 잴 때 `width: 100%` 자식의 padding · border 를 더하지 않았다
  - **Why**: 내용 폭 측정에서 `%` 는 기준이 없어 auto 로 풀리는데 (CSS-SIZING-3 §5.2.1c), 엔진은 확정 폭으로 보고 여백이 이미 든 값으로 셌다
  - 위치: `packages/engine/src/tree.rs` `col_contribution`
