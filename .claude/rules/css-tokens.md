---
description: CSS 토큰 S2 + React Aria 하이브리드 네이밍 규칙 (ADR-022) — 시맨틱 변수 네이밍 · 컨트롤 크기 · 금지 토큰. 빌더 chrome 표면은 css-tokens-builder-chrome.md, TokenRef · 테마 색은 css-tokens-theme.md
paths:
  - "**/*.css"
---

# CSS 토큰 규칙 — S2 + React Aria Hybrid Naming (ADR-022)

> 항목에서 뺀 사건 · 실측 기록 (Why) 일부는 [rule-why/css-tokens.md](../skills/composition-patterns/reference/rule-why/css-tokens.md) 에 있다 — 같은 증상을 디버깅하거나 규칙을 바꿀 때 읽는다.

> **분할 (2026-12-15)**: 빌더 chrome 기하 (§Chrome island · §Spectrum Hub 개념의 빌더 적용) · §builder 테마의 accent 는 무채색 → [css-tokens-builder-chrome.md](css-tokens-builder-chrome.md) · §S2 Spec TokenRef 체계 · §테마 색은 resolver 한 곳 · §accent 는 역할 둘 · §두 축 사다리 변수 · §Dark Mode — Skia 적용 · Typography 크기 샘플 → [css-tokens-theme.md](css-tokens-theme.md).

- RAC 공유 선택 표시는 실제 indicator 자식에 `translate`·크기 전환을 선언하고, 모션 감소 규칙도 그 자식에 적용한다. **Why (2026-11-07):** SegmentedControl이 SharedElementTransition을 사용해도 indicator의 전환 시간이 0s여서 즉시 이동했다. 루트에만 적용한 reduced-motion은 자식 전환을 끄지 못한다.
- 복합 버튼의 Text가 owner 글꼴을 상속할 때 DOM binding도 명시적 `inherit`를 유지하고, 저작한 값은 보존한다.

- Button의 `fillStyle`별 border 폭과 그 폭을 뺀 control padding은 같은 catalog 조건 트리에서 파생한다. DOM에는 저작한 border 제거만 인라인으로 쓴다. **Why (2026-11-02)**: 크기별 thin 토큰 고정으로 outline이 2px 대신 1px이었고, 파생된 fill 0px을 인라인으로 쓰면 quiet Select의 CSS 밑줄을 덮는다 (Builder 21조건 Canvas·Preview 두께/크기 및 reload 일치, 인접 field 회귀 통과).

> **SSOT 체인 연계**: CSS는 [ssot-hierarchy.md](ssot-hierarchy.md) **D3(시각 스타일)의 direct consumer** — 모든 컴포넌트가 catalog rule → `generate-css.ts` 경유 (Frame/Group/Slot 포함 — spec 파일은 ADR-248 에서 삭제, CSS 는 catalog rule 을 `generate-css.ts` 가 `renderers/CSSGenerator.ts` 로 생성; [ADR-142](../../docs/adr/completed/142-starter-spec-component-system-cutover.md) Implemented, ADR-036 Superseded). Skia consumer와 **대등(symmetric)**. 수동 CSS가 SSOT(catalog)에서 파생 아닌 경우 D3 위반 (ADR-059 로 해체 완료 — Implemented 2026-04-15). `@sync` 주석으로 CSS↔CSS 참조는 consumer-to-consumer 금지 패턴.

## 시맨틱 변수 네이밍 규칙

S2 + React Aria 혼합 패턴. 모든 컴포넌트 CSS에서 시맨틱 변수만 사용 필수.

### 네이밍 패턴: `--{카테고리}[-{변형}]`

| 카테고리                          | 용도              | 예시                                                                     |
| --------------------------------- | ----------------- | ------------------------------------------------------------------------ |
| `--bg-*`                          | Surface/배경      | `--bg`, `--bg-raised`, `--bg-overlay`, `--bg-muted`, `--bg-inset`        |
| `--fg-*`                          | Foreground/텍스트 | `--fg`, `--fg-emphasis`, `--fg-muted`, `--fg-disabled`, `--fg-on-accent` |
| `--border-*`                      | 테두리            | `--border`, `--border-hover`, `--border-pressed`, `--border-disabled`    |
| `--accent-*`                      | 강조/하이라이트   | `--accent`, `--accent-pressed`, `--accent-subtle`                        |
| `--focus-ring`                    | 포커스 인디케이터 |                                                                          |
| `--negative/positive/informative` | 상태 색상         | `--negative`, `--positive`, `--informative`, `--notice-subtle`           |

### Surface Elevation (배경 계층)

```
--bg          앱 전체 배경 (가장 낮은 레벨)
              ※ 사용자 문서 대응 TokenRef: {color.base}
--bg-raised   Builder chrome 전용 (section-header · 표 머리글 · 읽기 전용 칸 — 패널 머리글은 `--chrome-surface`) — 테마 토큰 `{color.raised}` 는 ADR-302 에서
              삭제 (사용자 컴포넌트는 `{color.layer-2}` · Popover 는 `--popover-background`)
--bg-overlay  모달, 카드, 선택 탭 pill (가장 밝은/높은 레벨)
              ※ 사용자 문서 대응 TokenRef: {color.layer-1}
--bg-muted    중립 강조 배경 (swatch, hover row, 구분선 배경)
              ※ 사용자 문서 대응 TokenRef: {color.neutral-subtle}
--bg-emphasis 컨트롤 fill (switch track, slider track, scrollbar thumb)
              ※ 사용자 문서 대응 TokenRef: (미매핑)
--bg-inset    입력필드, 검색바, 모든 field 컨테이너, section-content (안으로 들어간 영역)
              ※ 모든 field 컴포넌트(TextField, NumberField, SearchField, DateField,
                 TimeField, ComboBox, Select) 입력/컨테이너 영역 통일 배경
              ※ 사용자 문서 대응 TokenRef: {color.layer-2}
```

Light: `bg(neutral-200) → raised(gray-50) → overlay(white) → muted(rgb(0 0 0 / 0.05)) → emphasis(gray-300) → inset(gray-50)` — 값 정본은 `builder-system.css`. 사용자 문서 값은 아래 §S2 Spec TokenRef 체계의 tone 사다리
Dark: `bg(zinc-900) → raised(zinc-850) → overlay(zinc-800) → muted(zinc-700) → emphasis(zinc-600) → inset(zinc-900)`

### 금지 패턴

```
❌ background: var(--border);        → 테두리 변수를 배경에 사용 금지
❌ color: var(--accent);             → accent를 일반 텍스트에 사용 금지 (바탕 위 글자는 --accent-content, ADR-290)
❌ var(--color-gray-200)             → 원시 토큰 직접 사용 금지 (theme/ 정의 파일 제외)
❌ var(--gray-100)                   → 구 alias 사용 금지
❌ background: #fff / #1a1a1a        → 하드코딩 금지

✅ background: var(--bg-muted);      → 시맨틱 변수 사용
✅ color: var(--fg);                 → 시맨틱 변수 사용
✅ border-color: var(--border);      → 카테고리와 속성 일치
```

### 카테고리-속성 대응 규칙

| CSS 속성                          | 사용 가능 변수 카테고리                                                       |
| --------------------------------- | ----------------------------------------------------------------------------- |
| `background` / `background-color` | `--bg-*`, `--accent-*`, `--notice-subtle`, `--negative/positive/informative`¹ |
| `color`                           | `--fg-*`, `--accent`, `--negative`, `--positive`, `--informative`             |
| `border-color` / `border`         | `--border-*`, `--accent`², `--focus-ring`³                                    |
| `outline` / `box-shadow (focus)`  | `--focus-ring`                                                                |

¹ 상태 색상을 배경에 사용: badge, indicator, drop-indicator 등 소규모 강조 요소에 허용
² `--accent`를 border에 사용: active/selected 상태 테두리 (예: 선택된 카드, editing 상태)
³ `--focus-ring`을 border에 사용: `:focus` 상태에서 outline 대신 border로 포커스 표시할 때

### 의도적 예외 (카테고리 교차 허용)

아래는 시각적/기술적 이유로 카테고리 교차 사용이 의도된 패턴:

| 패턴                                       | 위치                                                              | 이유                                 |
| ------------------------------------------ | ----------------------------------------------------------------- | ------------------------------------ |
| `background-color: var(--fg-on-accent)`    | 정렬 dot (`inspector-layout.css` · `PropertyPlacementPicker.css`) | CSS로 렌더링하는 작은 시각 indicator |
| `border: … var(--bg-raised)`               | 그라데이션 스톱 thumb (`GradientBar.css`)                         | 배경색과 동일한 cutout 효과          |
| `background: var(--fg-muted)` (source dot) | `.source-dot.default`                                             | 상태 표시 색상 indicator             |

## 컨트롤 크기 — 2티어 + 안쪽 20px 단

| 토큰                | 값   | 대상                                                                                           |
| ------------------- | ---- | ---------------------------------------------------------------------------------------------- |
| `--control-size`    | 28px | 필드 · 탭 · 라벨 액션(`.control-button`) · 목록/트리 행 · 인라인 아이콘 버튼 · action bar 항목 |
| `--control-size-lg` | 32px | chrome island 버튼 · `panel-header` · `section-header` 행 · SearchField                        |

**안쪽 20px 단**: 필드 · 행 안에 들어가는 작은 버튼 · 견본 (swatch, 목록 행 액션) 은 `var(--text-xl)` (20px) 상자다 (2026-09-15 사용자 판정 — `form-controls.css` 주석). 컨트롤 티어가 아니라 28 · 32 컨트롤 안쪽의 단이다.

**아이콘 전용 정사각 컨트롤의 기하 정본은 `styles/modules/builder-control-size.css` 한 파일**이다. 자리마다 크기를 바꿀 때는 `--icon-control-size` 만 다시 준다.

- ❌ **`padding × 2 + 아이콘` 으로 크기 만들기** — 크기가 규칙의 결과가 아니라 부작용이 된다. 실제로 같은 `.iconButton` 이 자리마다 20 / 24 / 32px 이었다
- ❌ 개별 규칙에서 `width` / `height` / `padding` 재선언 — 소유자는 기하 정본 파일 하나
- ❌ 28 · 32 외의 컨트롤 크기 도입 (안쪽 20px 단은 위 예외)
- ❌ 자리 이름 토큰 부활 (`--inspector-control-size` / `--header-height`) — 이름이 자리를 가리키면 다른 자리의 컨트롤이 소비할 근거를 잃고, 그게 파생 크기가 생긴 경로다
- 게이트: `apps/builder/src/builder/styles/controlSize.static.test.ts`

**이 2티어는 빌더 chrome 의 크기다 — 사용자 컴포넌트의 크기와 무관하다 (ADR-295 Decision 8 · ADR-305).** 사용자 컴포넌트의 control 높이는 catalog 토큰 `{size.height.*}` (S2 값 — desktop S 24 · M 32 · L 40 · XL 48, 터치 기기 × 1.25) 이고 생성 CSS 는 그것을 `--catalog-token-*` 변수로 읽는다. **빌더 문서는 사용자 컴포넌트 시트 (생성 · 공유 수동) 를 싣지 않는다** (ADR-305) — 빌더 위젯 (CompactSelect · PropertySelect · Data RowForm · 토글 그룹 …) 은 `apps/builder/src/builder/styles/widgets/` 의 사본 (분리 직전 빌더 화면에 맞던 규칙 · catalog 토큰은 고정값으로 풀림 · 범위 `:where([data-document="builder"], …)`) 을 읽는다. 빌더 위젯 모양은 그 사본에서 고친다 — 사용자 시트와 서로 따라가지 않는다. 게이트: `styles/__tests__/chromeWidgetSheets.static.test.ts` (`pnpm test:css-boundary` — preflight · pre-push).

**사용자 컴포넌트 치수 토큰 = 디자인 시스템 한 벌에서 (ADR-345)**: 활성 한 벌의 `tokens` (기본 S2) 를 테마 snapshot 이 DOM (`--catalog-token-*` · `--spacing-*` rem) 과 Canvas 맵에 같이 낸다 — 대응표 `designSystem/tokenDependencies.ts`.

- **Why (2026-11-09, Data 표 선택 checkbox)**: 위젯 사본은 스냅샷에 찍힌 빌더 화면에서 쓰인 규칙만 옮겼다. 행 있는 Data 표 화면이 빠져 있어서 공용 Checkbox 의 상자 규칙 24 가 통째로 빠졌고, 선택 열에는 check 아이콘만 그려졌다. 같은 이유로 행 편집 Dialog · 표 메뉴의 규칙 13 도 빠져 있었다. 빌더에 새 화면 · 위젯을 들이면 `adr305-builder-snapshot.mjs` 화면 목록에도 넣는다. 게이트 (e) 는 빌더가 import 하는 공용 컴포넌트마다 위젯 시트에 `.react-aria-<Name>` 규칙이 있는지 본다.

- ❌ chrome CSS 에서 `var(--catalog-token-*)` 읽기 · 빌더 문서에 사용자 컴포넌트 시트 import (생성 시트 · `styles/index.css` 묶음) · `styles/widgets/` 에 기기 미디어 쿼리 (폭 · pointer — 사용자 선호 `forced-colors` · `prefers-reduced-motion` 만 허용)
- ❌ 사용자 컴포넌트 rule 에서 chrome 토큰 (`var(--radius-*)` · `var(--text-*)` · `--control-size*`) 읽기

**같은 선택자를 두 파일이 쓰지 않는다.** specificity 가 같으면 `@layer` 안에서는 import 순서가 판정하므로, 기하 선언은 정본 파일에만 두고 나머지 파일은 색·상태만 소유한다.

## 금지된 M3 토큰

```
CSS 변수: --primary, --on-primary, --secondary, --on-secondary,
--tertiary, --on-tertiary, --error, --on-error, --surface, --on-surface,
--outline, --outline-variant 및 모든 -container, -hover, -pressed 파생

Spec TokenRef: {color.primary}, {color.secondary}, {color.tertiary},
{color.error}, {color.surface}, {color.on-surface} 및 모든 M3 파생 토큰
```

## 금지된 구 시맨틱 변수 (리네이밍 완료)

```
--background-color → --bg
--text-color → --fg                 --text-color-placeholder → --fg-muted
--text-color-disabled → --fg-disabled   --text-color-hover → --fg-emphasis
--border-color → --border           --border-color-hover → --border-hover
--highlight-background → --accent   --highlight-foreground → --fg-on-accent
--highlight-overlay → --accent-subtle
--overlay-background → --bg-overlay --field-background → --bg-inset
--button-background → --bg-inset    --focus-ring-color → --focus-ring
--invalid-color → --negative        --info → --informative
--warning-container → --notice-subtle  --on-warning-container → --fg-on-notice
--success → --positive
```

## Utility 클래스 (ADR-018)

사용자 컴포넌트 쪽 `utilities.css` (`packages/shared/src/components/styles/`) 의 상태 ramp 는 ADR-297 Phase 3 에서 없어졌다 — 상태 칠은 rule 의 `paint` 조건 트리 ([canvas-rendering.md](canvas-rendering.md) §2.5.5). `.inset` 은 bg · border · color · placeholder 만 준다. `--button-color` · `--indicator-color` 로 파생하는 ramp 는 빌더 위젯 사본 (`apps/builder/src/builder/styles/widgets/utilities.css`) 에만 있다.
