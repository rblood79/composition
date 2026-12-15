---
description: 테마 · 토큰 파일과 사용자 컴포넌트 CSS 작업 시 적용 — S2 TokenRef ↔ CSS 변수 표 · 테마 색 resolver · accent 역할 둘 · tint / tone 사다리 변수 · Skia 다크 모드
paths:
  - "**/theme/**"
  - "**/*theme*.ts"
  - "**/*Theme*.ts"
  - "**/*Theme*.tsx"
  - "packages/rendering/src/**/*[tT]oken*"
  - "packages/shared/src/catalog/resolvers/*[tT]oken*"
  - "packages/shared/src/components/*.css"
  - "packages/shared/src/components/styles/*.css"
---

# CSS 토큰 규칙 — S2 TokenRef · 테마 색

> [css-tokens.md](css-tokens.md) 에서 글자 그대로 나눈 파일 (2026-12-15). 시맨틱 변수 네이밍 · 금지된 M3 토큰 · 구 시맨틱 변수 목록은 css-tokens.md (CSS 파일에 로드), 빌더 chrome 표면은 [css-tokens-builder-chrome.md](css-tokens-builder-chrome.md). 사건 · 실측 기록 (Why) 일부는 [rule-why/css-tokens.md](../skills/composition-patterns/reference/rule-why/css-tokens.md).

- Typography 크기 샘플은 `TYPOGRAPHY_STEPS`의 키로 열거하고 값은 설치된 `typography` 맵에서 읽는다. **Why (2026-11-08):** 테마 resolver가 같은 맵에 `sans` 글꼴 문자열도 설치하므로 행간 키만 제외하고 숫자로 변환하면 Library 첫 진입·baseline 생성에서 `fontSize = NaN` 예외가 발생한다 (`phase4eTheme.test.tsx` 원복 RED → 수정 PASS). Library 의 Typography 카드는 2026-11-27 사용자 요청으로 삭제됐다 — 이 규칙은 `typography` 맵을 크기로 열거하는 다른 곳에 그대로 적용한다.

## S2 Spec TokenRef 체계 (ADR-022 이름 · ADR-302 값)

이름 (TokenRef · CSS 변수) 은 ADR-022 그대로이고, **값은 alias 표 `packages/rendering/src/primitives/colorAliases.ts` 한 곳**이 정한다 — 역할마다 (축, light 단, dark 단). 축은 `accent` (tint · 사용자 hex) · `tone` (Tone) · status / named hue (Spectrum 고정 사다리) · `constant`. 단의 값은 Spectrum 사다리 (design-data — 기본 preset 은 표, 다른 tint · Tone 은 같은 모양으로 생성). 아래 표는 이름과 역할만 적는다 — 단은 alias 표를 본다.

| S2 TokenRef                                               | CSS 변수                                               | 역할                                                                                          |
| --------------------------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `{color.accent}` · `-hover` · `-pressed`                  | `--accent` · `--accent-hover` · `--accent-pressed`     | on-accent 를 얹는 accent 면. hover · pressed = 사다리 다음 단 (design-data 상태 alias)        |
| `{color.accent-fill}` · `-hover`                          | `--accent-fill` · `--accent-fill-hover`                | S2 Button accent 면 (light 900 / dark 700 · hover 1000 / 600)                                 |
| `{color.on-accent}`                                       | `--fg-on-accent`                                       | accent 위 글자 — 두 모드 흰색                                                                 |
| `{color.accent-subtle}`                                   | `--accent-subtle`                                      | 연한 accent 배경                                                                              |
| `{color.accent-content}` · `-hover`                       | `--accent-content` · `--accent-content-hover`          | **바탕 위** accent — 글자 · 선 · track 채움 (ADR-290)                                         |
| `{color.selection-accent}` · `-hover`                     | `--selection-accent` · `--selection-accent-hover`      | Checkbox · Radio · Switch 선택 면 (S2 `accent-900`, dark 도 900)                              |
| `{color.focus-ring}`                                      | `--focus-ring`                                         | focus 표시 (design-data `focus-indicator-color`)                                              |
| `{color.neutral}`                                         | `--fg`                                                 | 기본 글자 (gray-800)                                                                          |
| `{color.neutral-subdued}`                                 | `--fg-muted`                                           | 보조 글자                                                                                     |
| `{color.gray-1000}`                                       | `--gray-1000`                                          | 색 면 (`<hue>-subtle`) 위 글자 — S2 Badge subtle · outline (hue 글자는 subtle 면 위 4.5 미달) |
| `{color.neutral-subtle}` · `neutral-hover` · `-pressed`   | `--bg-muted` · `--neutral-hover` · `--neutral-pressed` | **밝은 바탕** 중립 면과 그 상태 (다음 단)                                                     |
| `{color.neutral-fill}` · `-hover` · `-pressed`            | `--neutral-fill` · `--neutral-fill-hover` · `-pressed` | **진한 바탕** 중립 면 (Button primary) — S2 한 단 (ADR-293 결정 4)                            |
| `{color.on-neutral}`                                      | `--on-neutral`                                         | 진한 중립 면 위 글자                                                                          |
| `{color.negative}` · `-hover` · `-pressed`                | `--negative` · `--negative-hover` · `-pressed`         | 오류 · 파괴적 행동 글자                                                                       |
| `{color.negative-fill}` · `-hover`                        | `--negative-fill` · `--negative-fill-hover`            | S2 Button negative 면                                                                         |
| `{color.on-negative}`                                     | `--fg-on-negative`                                     | negative 면 위 글자                                                                           |
| `{color.<status>}` · `-subtle` · `-strong`                | `--<status>` · `--<status>-subtle` · `-strong`         | status 4 (negative · informative · positive · notice) 의 글자 · 연한 면 · 진한 글자           |
| `{color.<status>-background}` · `{color.<status>-visual}` | `--<status>-background` · `--<status>-visual`          | 정적 면 (Badge · InlineAlert · Toast) · 점 · 막대 (StatusLight · Meter) — S2 소비 지점        |
| `{color.base}`                                            | `--bg`                                                 | 앱 배경                                                                                       |
| `{color.pasteboard}`                                      | `--bg-pasteboard`                                      | 문서 바깥 (light gray-100 · dark gray-25)                                                     |
| `{color.layer-1}`                                         | `--bg-overlay`                                         | 오버레이 · 모달                                                                               |
| `{color.layer-2}`                                         | `--bg-inset`                                           | 입력 필드 · 카드 (옛 `{color.raised}` 자리 — ADR-302 사용자 결정 3)                           |
| `{color.elevated}`                                        | `--bg-elevated`                                        | 떠 있는 요소                                                                                  |
| `{color.disabled}`                                        | `--bg-disabled`                                        | 비활성 배경                                                                                   |
| `{color.border}` · `-hover` · `-disabled`                 | `--border` · `--border-hover` · `--border-disabled`    | 테두리                                                                                        |
| `{color.transparent}`                                     | `transparent`                                          | 투명                                                                                          |
| `{color.white}` · `{color.black}`                         | `--color-white` · `--color-black`                      | 팔레트 상수 (테마가 덮지 않는다)                                                              |
| `{color.static-white-<N>}` · `{color.static-black-<N>}`   | `--static-white-<N>` · `--static-black-<N>`            | static 색 위 overlay — S2 `transparent-overlay-N` (α 표 = `S2_STATIC_OVERLAY_ALPHA` 하나)     |

### Named Color (글로벌 시맨틱 없는 색상)

named hue (`--hue-{token}` + `-subtle`, hover · pressed 는 `--{token}-hover` · `--{token}-pressed`) 와 status 의 단은 alias 표가 정본이다 (ADR-302 — 옛 Tailwind 좌표 표는 삭제). 변수 목록은 `SEMANTIC_CSS_VARS` (alias 표가 만든다) 하나를 Skia seed · 생성 `semantic-palette.css` · 변환표 (`tokenResolver.ts` — shared `colorTokenToCss.ts` 는 그것을 읽는다, ADR-293) 가 같이 읽는다. `--indigo` 류 접두 없는 이름은 쓰지 않는다 (named hue 는 `--hue-` 접두). 게이트: `semanticAlias.symmetry.test.ts` (light+dark 전 토큰) · `tailwindPalette.drift.test.ts` (생성 byte-diff 0) · `adr302TwoAxis.static.test.ts` (G2 — 모든 `{color.*}` 가 alias 표, hover = pressed = 다음 단, 고정 hex 0).

### control 모서리 — `{radius.control-<s>}` · `{radius.control-sm-<s>}` (2026-12-05)

S2 `controlBorderRadius` (field 상자 · field 버튼 · ActionButton · ToggleButton · Badge · ToggleButtonGroup · Checkbox 상자) 는 rule 에 숫자 (`7` · `"8px"`) 로 적지 않고 토큰으로 쓴다 — 숫자 칸은 `controlRadiusToken(size[, "sm"])`, CSS 문자열 칸은 `controlRadiusVar(size[, "sm"])` (`primitives/radius.ts`). 크기를 따라야 하는 모서리를 원본 template 에 작성하지 않는다 — 작성값은 크기와 무관하게 이긴다 (NumberField 증감 · field 버튼의 `sm` 은 Button 규칙의 `field-button` `sm-<크기>` 블록, 2026-12-05). part rule 의 `visual.radius` 도 `{radius.*}` 토큰을 받는다 (SegmentedControl 선택 표시 `{radius.lg}` — `codeCatalogLibrary.ts` 가 토큰 참조로 바꾼다). 값은 S2 식 `round(8 · 4 × 1.125^단계)` 이고 테마 Radius 배율을 다른 radius 단과 같이 받는다 (사용자 결정). 테마 편집 목록에는 내지 않는다 (`CONTROL_RADIUS_KEYS` — Library 토큰 축에는 있다: rule 토큰마다 축에 짝이 있어야 한다, ADR-298 G1). var 를 읽는 파서는 하이픈 이름을 받는다 (`--radius-([a-z0-9-]+)`).

## 테마 색은 resolver 한 곳 (ADR-293 · ADR-302)

catalog 가 `{color.X}` 로 읽는 테마 색은 `resolveThemeSnapshot` (`packages/shared/src/catalog/runtime/`) 이 preset 의 두 축 (accent = tint 또는 `color.accent` hex · tone = Tone) 과 델타에서 만든다 — 사다리 → alias 표 → 역할 두 벌 → 명시 델타 덮기. 기본 preset (blue · neutral) 은 seed (`colors.ts` ← 생성 `spectrumThemeColors.ts`), 다른 축은 생성 사다리 (`ladderGenerate.ts` — lazy chunk, `themeLadders.ts` 로더: 로드 전에는 seed + `THEME_LADDERS_PENDING`, 로드 뒤 Builder · Preview · Publish 가 다시 적용). 최종 `colors.light` / `colors.dark` 가 Canvas (Skia 맵) 와 Preview · Publish DOM 변수 (`cssVars` `color: true` → `applyCatalogPreviewTheme` 의 `@media not (forced-colors: active)` 블록) 에 **같은 객체**로 간다. 변수 이름은 생성 CSS 와 같은 표 하나 (`@composition/rendering` `colorTokenCssValue`).

- `preview-system.css` 는 테마 색을 계산하지 않는다 — 위 표의 변수를 선언하면 `generatedCssVarsDeclared.static.test.ts` 가 막는다. **폴백 없음** — 변환표의 `var(--X-hover, color-mix(…))` 폴백은 ADR-302 Phase 3 에서 지웠다 (값이 빠지면 보이게, G2 `2b`).
- 토큰 ↔ 변수 1:1 — 새 토큰에 기존 변수 (`--color-white` 등) 를 같이 쓰지 않는다. 팔레트 변수를 가리키는 토큰은 `white` · `black` 뿐 (`themeCssVarsCoverSkia.static.test.ts`). 팔레트 변수 (`--color-<family>-<step>`, ADR-191) 는 테마가 덮지 않는다.
- hover · pressed 는 그 면의 다음 단 (alias 표 — `neutral-subtle` → `neutral-hover/-pressed`, `neutral` → `neutral-fill-hover/-pressed`). 명시 델타 `<x>` 의 `<x>-hover` 는 사다리 값 그대로다 (혼합 파생 없음 — 사용자 결정 5 「override 한 값」).
- 대비: 생성 preset 은 전부 Hub 규칙을 지킨다 (G3 `adr302HubRules.test.ts` — 57 preset × 2 mode). 기본 preset (Spectrum 값) 에서 이미 미달인 항목은 「기본 preset 부채」 표와 같아야 한다.
- 값 대조: `apps/builder/tests/parity/themeColorParity.browser.test.ts` (tint 10 × Tone 5 × 모드 2 + 델타 — DOM 계산값 = Skia hex, `--tint-N` · `--tone-N` = snapshot 사다리).
- **Builder chrome 은 별도** (`builder-system.css`, `[data-context="builder"]`) — Builder 문서의 `:root` 에는 테마 색이 없다. `/` 랜딩 · Signin · Dashboard 는 `data-context="builder"`.

## accent 는 역할 둘 (ADR-290 이름 · ADR-302 값)

규칙 하나: **같은 상태에서 그 면 위에 on-accent 글자 · 아이콘을 얹으면 `{color.accent}`, surface 위에 바로 놓이는 글자 · 선 · 채움이면 `{color.accent-content}`.** dark 에서는 두 역할을 동시에 만족하는 단이 없다 (흰 글자를 얹을 면은 어둡고, 어두운 바탕 위 글자는 밝아야 한다).

- 단은 alias 표가 정하고 (Spectrum 소비 지점), 비기본 tint · 사용자 hex 는 생성 사다리의 같은 단 — 대비가 모자라면 생성기가 단을 옮긴다 (± 2 단, 그래도 안 되면 ± 2 단 안의 명도). 사용자 hex 는 색조 (c, h) 만 쓰고 명도는 사다리 모양을 따른다.
- 새 rule 이 accent 를 쓰면 `adr290AccentRoles.static.test.ts` 의 분류표에 넣는다.
- ❌ surface 위 글자 · 테두리 · focus 표시에 `var(--accent)` — `var(--accent-content)`. Builder chrome 과 같이 쓰는 sheet 는 `var(--accent-content, var(--accent))` (builder-system 에는 그 변수가 없다).

## 두 축 사다리 변수 — `--tint-N` · `--tone-N` (ADR-302 Phase 3)

resolver 가 accent 사다리 16 단 (`--tint-100` ~ `--tint-1600`) 과 tone 사다리 13 단 (`--tone-25` ~ `--tone-1000`) 을 모드별 값으로 싣는다 — Canvas 역할 색과 같은 사다리. Spectrum dark 사다리는 명도가 뒤집혀 있어 같은 단이 두 모드에서 같은 역할이다. DOM 전용 색 (`preview-system.css` — `--link` = tint-1200 · `--fg-base` = tone-800 · `--bg-emphasis` = tone-300 …, `disabled-content` 는 alias 표의 tone 400) 이 이 변수를 읽는다.

- ❌ `preview-system.css` 에 `--tint` · `--tint-N` · `--tone-N` 선언 · `oklch(from var(--tint) …)` 상대색 — resolver 값을 덮거나 둘째 파생이 된다 (G2 `2b`).
- ❌ 테마 경로에서 Tailwind 단 (`--color-neutral-N`) 읽기 — 팔레트 (ADR-191) 와 테마 사다리가 섞인다 (ADR-302 R7).
- Themes 패널 Tone 견본 · 미니 프리뷰도 같은 생성 사다리 (`useToneLadders` → `toneLadder`).
- `.button-base` 의 `color-mix` 는 `--button-color-hover` 가 없을 때만 (테마 색 변환표가 아니다).

## Dark Mode — Skia 적용 (ADR-021)

핵심 체크리스트:

- `specShapesToSkia()` 두 번째 인자 `theme` 에 현재 테마 전달 (하드코딩 `"light"` 금지)
- 다크 모드 · 테마 전환은 문서의 활성 테마가 정본이다 — `workspace.applyTheme` 이 테마 key 변화를 보고 `install()` (토큰 맵 `installThemeMaps` + 패널 store `applyResolvedTheme` 의 `themeVersion` +1) 뒤 Canvas root 를 다시 만든다. store 를 직접 바꾸는 setter 는 없다
