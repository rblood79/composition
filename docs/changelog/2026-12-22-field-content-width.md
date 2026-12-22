## [Fit content 입력칸이 글자 내용에 맞는 폭이 된다 — field content width] - 2026-12-22

### Changed

- **TextField · TextArea · NumberField · ComboBox · SearchField · ColorField · TokenField 를 Fit content 로 두면 글자 (값, 없으면 안내 글자) 에 여백 · 버튼을 더한 폭이다** — 같은 날 넣은 크기별 폭 (S 192 · M 208 · L 224 · XL 240 · XS 176) 은 뺐다. 크기는 글자 · 여백 · 높이로만 폭에 영향을 준다
  - **Why**: 크기별 폭은 글자가 짧든 길든 같아서 이름과 다르게 움직였고, 내용에 맞는 Select · 날짜 필드와도 어긋났다 (사용자 지적). 원래 문제는 두 화면이 모두 글자를 재지 않던 것이다 — Canvas 는 여백만 (M 38 ~ 68), Preview 는 브라우저의 `<input size=20>` (178 ~ 218)
  - Preview · Publish 에서 입력하는 동안 폭이 글자를 따라 늘고 준다. 부모보다 넓어지지는 않고, 거기서부터 한 줄 입력칸은 "…" 로 끝난다. 글자가 없으면 입력칸 높이만큼은 남는다 (S2 `minWidth: controlSize()`)
  - Fit content ComboBox 의 목록은 항목이 다 보이는 폭이다 (입력칸보다 좁지 않다) — 입력칸이 짧은 글자만큼 좁아져 목록이 잘리지 않게. `menuWidth` 를 정하면 그 폭이다
  - 기본값 (100%) 인 필드를 좁은 가로 배치에 여럿 넣으면 글자 길이와 무관하게 나눠 줄어든다 — 전에는 기본 폭 아래로 줄지 않아 행을 넘쳤다. 지정한 폭 (px · 100%) 은 그대로다
  - 위치: `domain/componentTraits.ts` `CATALOG_TEXT_ENTRY_FIELDS` · `compositionRoot.ts` `fieldTextWidth` · `fieldPrefix.ts` (`field-sizing: content` · 상자 `minWidth`) · `fillLayout.ts` `withTextEntryRoom`. 엔진 입력 `containedContentWidth` 는 쓰는 곳이 없어 지웠다 (`pnpm wasm:build:engine` 필요)

### Fixed

- **오류 상태 TokenField 의 글자가 Preview 에서 경고 아이콘 자리를 비워 둔다** — Canvas 만 비워 두어 두 화면의 폭이 22px 달랐다. Canvas 의 줄바꿈 높이도 그 자리를 뺀 폭으로 잰다
  - 위치: `delegatedDom.runtime.ts` `tokeninput`
- **Fit content 인 빈 SearchField 의 글자 뒤에 다른 필드와 같은 여백이 있다** — 지우기 버튼이 없을 때 (빈 값 · 읽기 전용) 끝 여백이 0 이라 글자가 테두리에 붙었다. 버튼이 있거나 폭을 정한 필드는 S2 대로 0 이다
  - 위치: `fieldPrefix.ts` `catalogFieldBoxInputEndCss` · SearchField rule `--sf-no-clear`
