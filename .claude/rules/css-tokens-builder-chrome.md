---
description: 빌더 chrome CSS 작업 시 적용 — 떠 있는 표면 (Chrome island) · Spectrum Hub 개념 (모서리 단 · 팝오버 · 그림자 · 선택 표시 · 문구) · builder 테마의 무채색 accent
paths:
  - "apps/builder/src/**/*.css"
  - "packages/shared/src/components/styles/theme/builder-system.css"
---

# CSS 토큰 규칙 — 빌더 chrome 표면 · Hub 개념

> [css-tokens.md](css-tokens.md) 에서 글자 그대로 나눈 파일 (2026-12-15). 시맨틱 변수 네이밍 · §컨트롤 크기 (아래 제목의 「크기 2티어」) · 금지 토큰은 css-tokens.md 에 남아 있고 CSS 파일을 읽을 때 같이 로드된다. 사건 · 실측 기록 (Why) 일부는 [rule-why/css-tokens.md](../skills/composition-patterns/reference/rule-why/css-tokens.md).

## builder 테마의 accent 는 무채색 (2026-07-26)

`[data-context="builder"]` 스코프에서 accent 계열은 **둘 다 회색**이다 (`packages/shared/src/components/styles/theme/builder-system.css`). 이름만 보고 유채색 강조를 기대하면 어긋난다.

| 토큰              | light                        | dark                         |
| ----------------- | ---------------------------- | ---------------------------- |
| `--accent-subtle` | `rgba(107,114,128,.15)`      | `rgba(161,161,170,.2)`       |
| `--accent`        | `--color-gray-700` (L 0.373) | `--color-zinc-200` (L 0.920) |

- `--accent-subtle` 은 무채색 wash 다. 옛 금지 (「`--bg-muted` 보다 밝아서 강조가 뒤집힌다」) 는 2026-11-11 `--bg-muted` 변경 뒤 light 에서 성립하지 않아 해지했다 (사용자 결정 2026-11-25 — 금지의 근거였던 2026-07 Frame Preset 썸네일 사례는 옛 `--bg-muted` gray-200 기준) — 흰 면 위에서 `--accent-subtle` 약 #e9eaec 가 `--bg-muted` #f2f2f2 보다 어둡다.
- ✅ 강조는 **`--accent` 테두리** 또는 `background: var(--accent)` + `color: var(--fg-on-accent)` (`.list-item.applied` 가 이 어법). 무채색 chrome 이라 강조는 채도가 아니라 **명도**로 준다 — 테마에 따라 대비 방향이 뒤집히며 양쪽 다 성립한다.
- 카드 내부 도형/아이콘에 `currentColor` 를 쓰려면 **그 요소에 `color` 를 직접 선언**해야 한다. `.list-item.applied` / `.selected` 가 카드에 `color: var(--fg-on-accent)` 를 걸기 때문에, 상속에 맡기면 흰 선이 밝은 표면 위에 그려져 사라진다.

## 빌더 chrome 기하 — 표면 1종 · 크기 2티어 (2026-08-30)

색 토큰과 같은 규율이 **기하(표면·테두리·그림자·크기)** 에도 적용된다. 값을 규칙마다 손으로 쓰면 같은 요소가 자리마다 달라진다.

### Chrome island (떠 있는 표면)

좌/우 panel toggle rail · header viewport controls · header action group · contextual action bar · workspace panel frame 은 **하나의 디자인 요소**다. 정본: `builder-system.css` §Chrome island.

**Spectrum Hub background layers 적용 (2026-11-10 사용자 요청)**: 이 표면이 Hub 의 **elevated** 다 — editing context 에서 canvas 위에 뜨는 toolbar · panel · popover. 그래서 팝오버 · 메뉴 · tooltip · Toast · Dialog · command palette 도 같은 토큰을 읽는다. 단 Toast 는 S2 `Toast` 그대로다 (사용자 2026-11-11 「S2 형태의 Toast」 · 「빌더 chrome 판 S2」) — 구조 · 쌓기는 Preview 와 같은 `ToastRegion` 에 빌더 skin (`feedback/Toast.tsx` · `Toast.css`, 접두 `builder-toast`), 면은 variant 색 (`builder-system.css` `--toast-*` — S2 semantic 값) + 흰 글자, 모서리 · 그림자는 chrome 토큰. 캔버스 바깥은 Hub 의 **pasteboard** (`--bg-pasteboard`) 이고 위에는 떠 있는 표면과 문서만 놓인다.

| 토큰                        | 용도                                                                                                                                                                                                    |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--chrome-surface`          | 떠 있는 표면의 색 (Hub elevated) — light 흰색 · dark `--bg-raised`                                                                                                                                      |
| `--chrome-border`           | `0` — **테두리 없음**. 분리는 그림자로만                                                                                                                                                                |
| `--chrome-radius`           | 모서리 (`--radius-lg` 10 — 패널 · Toast) · 팝오버 · toolbar 는 `--chrome-radius-popover` · `--chrome-radius-toolbar` (안쪽 모서리 + 여백 = 12) · Dialog 는 `--chrome-radius-dialog` (`--radius-2xl` 16) |
| `--chrome-padding` / `-gap` | 안쪽 여백 · 항목 간격                                                                                                                                                                                   |
| `--chrome-shadow`           | 고도 하나 — Hub elevated 단 (`--shadow-md`). dark 는 1px 테두리 선을 그림자 고리로 더한다                                                                                                               |
| `--bg-pasteboard`           | 캔버스 바깥 (Hub pasteboard — light neutral-200 · dark zinc-950, 떠 있는 표면보다 어두운 단)                                                                                                            |

- ❌ chrome 표면 · 팝오버 · Dialog 에 `--bg-raised` / `--bg-overlay` / `--shadow-sm` / `--shadow-lg` / 직접 쓴 그림자 값 **사용** — 같은 층이 자리마다 다른 높이로 읽힌다 (종전: 패널 sm · 팝오버 lg · Dialog `0 18px 54px`)
- ❌ `--shadow-lg` 를 놓여 있는 표면에 — Hub 에서 가장 진한 단은 끌고 있는 대상의 것이다
- ❌ chrome 에 `border` / `outline` 링 추가 (구 `--border-pressed` + placed outline = 링 2겹). dark 의 테두리 선은 `--chrome-shadow` 안의 고리 하나다 — 크기가 바뀌지 않는다
- ❌ 뒤 가림막이 있는 Dialog 에 그림자 (Hub drop shadow — overlay 가 있으면 더하지 않는다)
- ❌ 표면색 3종 분기 (`--bg-muted` / `--bg-overlay` 혼용)
- 그림자 토큰의 dark 값은 `[data-builder-theme="dark"]` 에 건다 — 빌더 문서는 `data-theme` 을 세우지 않는다.
- `--bg-raised` (gray-50) 는 떠 있는 표면이 아니라 그 안의 한 단 낮은 면이다 (section 머리글 · 표 머리글 · 읽기 전용 칸). **Why (2026-11-10)**: light 의 `--bg-raised` 를 흰색으로 올리면 Data 표의 읽기 전용 칸 · 머리글이 편집 칸과 같은 색이 된다 — 떠 있는 표면색은 `--chrome-surface` 로만 바꾼다. 패널 머리글 (제목 · 탭 행) 은 프레임과 같은 `--chrome-surface` 다.
- 게이트: `apps/builder/src/builder/styles/chromeIsland.static.test.ts`

### Spectrum Hub 개념의 빌더 적용 (2026-11-10 사용자 「전부 진행」)

사용자 컴포넌트 (catalog) 는 빌더와 분리돼 있으므로 (ADR-305) 아래는 빌더 chrome 에만 닿는다. Hub 의 **역할** 을 따르고 값은 빌더 사다리 (Tailwind gray · zinc) 에서 고른다.

- **모서리 단 = Hub rounding**: small 4 (`--radius-sm` — in-field 버튼 · 격자 칸) · medium 8 (`--radius-md` — 컨트롤 · 목록 행 · 메뉴 항목) · large 10 (`--radius-lg` — 패널 · Toast) · extra-large 16 (`--radius-2xl` — Dialog). 공유 토큰 (md 6 · lg 8) 을 `builder-system.css` 의 빌더 범위에서 다시 준다. ❌ 모서리 값 직접 쓰기 (`6px` · `8px`)
- **팝오버 모서리 = 항목 모서리 + 목록 여백 (사용자 결정 2026-11-10)**: `--chrome-radius-popover: calc(var(--radius-md) + var(--chrome-padding))` = 12. 팝오버 안의 행 (Select · ComboBox · 고르기 목록 · 메뉴 · 제안 목록) 은 `--radius-md`, 목록 여백은 `--spacing-xs`. Hub 는 안쪽 + 여백으로 바깥을 정하지 않고 (S2 는 Popover 10 · 항목 8 · 여백 8) 12 는 Hub 단에 없는 값이라 숫자가 아니라 식으로 둔다. **Why**: 첫 · 끝 항목이 모서리에 바로 붙어 hover 때 채워지는데, 목록 항목은 4 · 메뉴 항목은 8 · 제안 목록과 행 메뉴는 2 로 갈려 있었고 팝오버는 패널과 같은 10 이라 모서리 간격이 변과 달랐다. toolbar (rail · 뷰포트 컨트롤 · action group · 액션바 — 여백 `--chrome-padding` 4 + 버튼 8) 도 같은 식의 `--chrome-radius-toolbar` 다. 패널은 10 그대로 — 모서리에 닿는 것이 머리글 · 탭 줄이고 16 은 Dialog 단이다. ❌ 팝오버 · toolbar 에 `--chrome-radius` · 팝오버 행에 `--radius-sm` · `--radius-xs` (게이트 `chromeIsland.static.test.ts`)
- **소유 위치**: RAC 기본 class 를 바꾼 팝오버 (헤더 · 줌 · 컨텍스트 메뉴 · 액션바 · 기록 · 아이콘) 의 껍데기 (표면 · 테두리 · 모서리 · 그림자) 는 `styles/modules/builder-floating-surface.css` 목록 한 곳, 기본 class 를 남긴 팝오버는 `widgets/Popover.css`. 메뉴 항목 6종의 모서리는 `builder-menu-row.css`. ❌ 각자 시트에 껍데기 · 항목 모서리 재선언 — 새 팝오버는 그 목록에 더한다
- **컨트롤에는 그림자 없음** (Hub drop shadow — 그림자는 떠 있는 표면과 강조한 container 의 것). 선택 · 칩은 채움으로 가른다 (track `--bg-muted` 위 `--bg-overlay` pill · 선택 탭은 [panel-structure.md](panel-structure.md) 의 `PanelIconTabList` 항목). ❌ 패널 안 컨트롤에 `--shadow-sm`. 예외: 손잡이 · 색 견본 · 썸네일, 대시보드 카드 hover (Hub emphasized hover)
- **파랑은 역할 둘** (Hub attention hierarchy): `--focus-ring` = focus 표시 (인접 면 대비 3:1 — light blue-600 · dark blue-400), `--canvas-selection` / `-strong` = 캔버스 선택과 그것을 비추는 패널 표시 (page header · grid track · spacing 배지 — Skia 선택 테두리와 같은 파랑). **패널의 선택 표시는 무채** — `--accent` 테두리 + `--bg-muted` 채움, 진한 채움 위 글리프는 `--fg-on-accent`. ❌ 선택 · hover 에 `--color-primary-*` (light 고정 팔레트라 dark 에서 밝은 면이 뜬다) · `--focus-ring`
- **없는 변수 · 테마를 안 따르는 색 금지**: 빌더 CSS 가 읽는 `var(--x)` 는 빌더 문서에 선언돼 있어야 하고 (폴백이 있어도 — 늘 폴백만 쓰인다), 색은 시맨틱 토큰이다. 상태 면 · 글자 짝: `--negative-subtle` + `--fg-on-negative` · `--positive-subtle` + `--fg-on-positive` · `--notice-subtle` + `--fg-on-notice`. Dialog 가림막은 `--chrome-scrim`. 아이콘 색은 `currentColor` — 흐리게 할 자리의 CSS 가 `color: var(--fg-muted)` 를 준다. **Why (2026-12-28)**: 없는 `--field-placeholder` 때문에 안내 문구가 입력값과 같은 색이었고, `--color-error-100` 류는 dark 에서도 light 값이라 글자가 안 읽혔다. 게이트: `styles/__tests__/chromeTokenUse.static.test.ts`
- **보조 글자 대비**: `--fg-muted` 는 놓이는 면 전부에서 4.5:1 (light gray-600 · dark zinc-300)
- **문구는 sentence case** (Hub grammar and mechanics): 표시 문구의 정본은 `apps/builder/src/i18n/messages/en-US.ts` 다. **binding 의 `label` 과 패널의 `label=` 문자열은 번역 조회 키** (`i18n/labels.ts` `semanticLabelKeys`) 라 고치면 번역이 끊긴다 — 키가 없는 라벨 (원문이 그대로 보인다) 만 원문을 sentence case 로 쓴다. 접두를 떼어 칩 글자를 만드는 라벨 (`Show …` · `Hide …`) 은 남은 글자가 키인지 본다 (`Show Value Label` → `Value Label`)
