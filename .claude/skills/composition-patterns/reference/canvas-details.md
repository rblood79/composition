# Canvas 렌더링 구현 상세

> `.claude/rules/canvas-rendering.md` 의 구현 세부사항. 규칙 원칙은 canvas-rendering.md 를 참조한다.
>
> **2026-10-04 개정**: ADR-248 Phase 4 (2026-10-03) 뒤 production Canvas 는 `catalogRuntime/canvasBinding.ts` (binding 실행기) · `ruleShapes.ts` / `rulePaint.ts` (rule 실행기) · `presence.ts` (owner 파생 값) 이다. 옛 `buildSpecNodeData.ts` · factory Label 정의 · `useCentralCanvasPointerHandlers.ts` 를 근거로 한 절은 지웠다. 옛 레이아웃 경로 (`fullTreeLayout.ts` · `implicitStyles.ts` 의 주입 · `engines/utils.ts` 의 태그별 크기) 는 2026-10-05 삭제됐다 ([layout-engine.md](../../../rules/layout-engine.md)).

## Label — 크기 · 줄바꿈 · 접미사

| 축               | 현행                                                                                                                                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 템플릿           | 합성 템플릿의 Label 은 `props.children: "{label}"` 만 갖고 인라인 style 이 없다 (`reusableOriginLibrary.ts`). 시각은 catalog `COMPONENT_RULES_TABLE.Label`                                                                                                          |
| size 전달        | `CATALOG_SIZE_PROPAGATION` (`document/sizePropagation.ts`) — Checkbox/Radio → Label, 그룹 → items → item. resolver 가 한 번 해석해 Canvas rule box 와 DOM `data-size` 가 같은 값을 읽는다                                                                           |
| 부모 delegation  | 부모 rule 이 `--label-font-size` / `--label-font-weight` / `--label-line-height` 를 두고 Label 이 소비 (`document/rulePartRules.ts` `CONSUMED_VARIABLES` — DOM `Label.css` 와 같은 다리) · field 가족 FieldError 는 `resolveDelegatedChildFontSize`                 |
| 줄바꿈           | `label` binding 은 nowrap (`compositionRoot.ts` `noWrapTextBindings` — `Label.css` 와 같음). 측정도 min-content = max-content                                                                                                                                       |
| Necessity 접미사 | `catalogLabelSuffix` (`catalogRuntime/presence.ts`) — field 자신의 `necessityIndicator`, 없으면 가장 가까운 Form 의 값 + `isRequired` → `getNecessityIndicatorSuffix`. DOM 은 `renderNecessityIndicator` (`packages/shared/src/components/FieldNecessityIndicator`) |

- **주의**: `--text-md` CSS 변수는 없다 → `var(--text-base)` (`tokenToCSSVar()` 가 `text-md` → `text-base` 매핑).
- 노드의 `visual.lineHeight` 는 글자 크기 대비 **비율 숫자** (style-ssot.md §1). rule `sizes[size].lineHeight` (px 숫자 · TokenRef) 는 Skia 가 `resolveLineHeightValue` (`skia/specBuildHelpers.ts`) 로 읽는다 — 옛 `parseLineHeight` 는 `78469745d` (2026-10-05) 에서 삭제.
- `createDefaultLabelProps()` (`types/builder/unified.types.ts`) 는 옛 타입 mirror 다 — catalog 생성 경로가 쓰지 않는다.

## Tag/Badge · Table 셀 nowrap

`catalogRuleShapes` (`ruleShapes.ts`) — Tag · Badge · Cell · Column, 그리고 레이아웃이 한 줄로 둔 leaf (`singleLine`) 의 text shape 에 `whiteSpace: "nowrap"` (Table.css `.react-aria-Cell, .react-aria-Column` 과 같은 규칙).

## Calendar 계열 (catalog 기반)

- 시각 정본: `COMPONENT_RULES_TABLE` + `Calendar/RangeCalendar/CalendarGrid/CalendarHeader.binding.ts`.
- `CalendarHeader` 는 `BOX_SIZE_TYPES` (`ruleShapes.ts`) — 우측 chevron / 가운데 text 좌표가 상자 폭 의존 (`_containerWidth` 주입).
- `Calendar` / `RangeCalendar` 는 `SHELL_ONLY_TYPES` (`rulePaint.ts`) — 자식 수 무관 `_hasChildren=true` (ADR-072).

## Overlay 본체 숨김 (Popover 류)

`catalogHiddenAtRest` (`packages/shared/src/catalog/runtime/presence.ts`) 의 `OVERLAY_BODY_TYPES` 분기 — 닫힌 overlay 본체 (Popover · Dialog · Menu …) 는 `displayState: "open"` · origin 카드 · 열림 상태가 아니면 숨는다. 숨긴 record 는 레이아웃에 참여하지 않고 (`layoutParticipation.ts`) Canvas 는 그리지 않는다 — Preview 에서 overlay 로 열리는 것과 같은 결과.

## Pointer → Move

`CatalogCanvas.tsx` pointerdown → `picking.targetKeepingSelection(x, y, deep)` (현재 맥락 깊이로 정규화 · 선택된 조상 유지) → 선택돼 있으면 `gestures.beginMove` → `CatalogCanvasGestures.beginMove` (`catalogRuntime/canvasGesture.ts`) 가 `host.selection()` 을 읽어 이동 대상을 정한다. 히트한 원시 id 를 이동 대상으로 넘기지 않는다 — 위반 시 컴포넌트 반복 선택 · 더블클릭 때 내부 자식이 의도치 않게 이동한다. 판정 표는 [canvas-interaction.md](../../../rules/canvas-interaction.md) §8.8.

## Arc Shape 렌더링 (ProgressCircle 등)

Spec `arc` shape → `specShapeConverter` 에서 `type: "box"` + `arc` 데이터로 변환. 별도 `type: "arc"` 금지 (`React.lazy()` import 체인으로 `renderNodeInternal` switch 미도달, HMR 이슈).

- `renderBox` 에서 `node.arc` 감지 시 `CanvasKit.Path.addArc()` 로 부분 원호 렌더링.
- 트랙 링에 `circle` + stroke 금지: `renderSolidBorder` 는 `inset = sw/2` 를 적용해 스트로크 중심 반지름이 안쪽으로 밀리고, `addArc` 는 정확한 반지름에 그려 어긋난다. 트랙도 `arc(sweepAngle=360°)` 로 같은 경로.
- text 중앙 배치: `x: 0, y: 0` + `align: "center"` + `baseline: "middle"` (`x: cx, y: cy` 면 paddingLeft/maxWidth 오계산으로 치우침).

## Container Dimension Injection

shape 생성기가 상자 크기를 필요로 할 때:

- `catalogRuleShapes` 가 `BOX_SIZE_TYPES` 타입에 `_containerWidth` / `_containerHeight` 를 rect 에서 바로 주입 (`ruleShapes.ts`) — 레이아웃 결과를 받는 시점이라 타이밍 문제가 없다.
- 줄바꿈 뒤 높이 재계산은 composition root 의 `rewrap` (height-for-width 1회 재측정 — layout-engine.md 6단계 표).
- 우측 역산 배치: `containerWidth - border - paddingRight - pad - iconSize/2` (텍스트 폭 추정 금지).
- 세로 중앙: `containerHeight / 2` (`size.height / 2` 금지 — border 미포함).
- 부모와 자식을 함께 바꾸는 편집은 `composeCommands` 한 step.
- 상세: [spec-container-dimension-injection.md](../rules/spec-container-dimension-injection.md)

## Collection Item Font (ListBoxItem/GridListItem)

시각 · 측정 font 모두 catalog `COMPONENT_RULES_TABLE` rule 이다 (레이아웃 측정은 resolved record 를 읽는 `styleOf`). 옛 `injectCollectionItemFontStyles()` 높이 경로는 2026-10-05 삭제.

## fontFamilies — 측정기 ↔ 렌더러 동일 배열

- 렌더러: `nodeRendererText.ts` 가 CSS 체인 전체를 `resolveFamily()` 로 매핑 (Canvas 2D 문자열과 fallback Paragraph 둘 다 `resolvedFamilies` 에서).
- CSS fontFamily 문자열을 단일 배열 요소로 넘기지 않는다 (CanvasKit 매칭 실패 → fallback 폰트 → 폭 차이). 첫 폰트만 추출 (`split(",")[0]`) 도 금지.
- 기본 fallback 은 `CANVAS_FONT_FALLBACK_FAMILIES` (`fonts/customFonts.ts`), 텍스트 binding 은 `catalogFontFamilies` (`packages/shared/src/catalog/runtime/boxModel.ts`).
- **FontMgr 교체 시 캐시 clear**: Paragraph 캐시 (`nodeRendererText.ts`) 와 Canvas 2D 세그먼트 캐시 (`utils/canvas2dSegmentCache.ts`) 는 별도 관리 (렌더 vs 측정).

## 텍스트 측정 ↔ 렌더 오차 처리

- **레이아웃 측정**: `catalogTextMeasure` (`catalogRuntime/textMeasure.ts`) — CanvasKit 준비 후엔 Canvas 가 그릴 paragraph 로 측정, 준비 전엔 Canvas 2D. 측정기 종류별 보정 (+2/+4px) 금지.
- **Break Hint**: `nodeRendererText.ts` — Canvas 2D 가 줄바꿈을 정해 `\n` 으로 넣고 CanvasKit 에 강제 (ADR-051).
- **post-layout 교정**: `paragraph.layout()` 뒤 `\n` 없는 단일줄이 줄바꿈되면 `getMaxIntrinsicWidth() + 1` 로 재layout. 상세는 [child-composition.md](child-composition.md) §4.
- `getMaxIntrinsicWidth()` 는 반드시 `layout()` 이후에 부른다 (이전이면 0).

## 사건 기록 — 규칙 파일에서 옮긴 Why

`.claude/rules/canvas-rendering.md` 의 지금 규칙에 붙어 있던 실측 Why 원문이다 (2026-12-01 `pnpm docs:rule-size` 상한으로 옮김). 규칙 문장은 규칙 파일에 있다.

- **칠 메모 (§2, ADR-319)** — **Why (2026-11-26)**: 크기 끌기 한 프레임에 바뀌지 않은 글자 1,000 개의 정의 값을 노드마다 5 ~ 6 번 다시 풀었다 (dev 프로파일 `paintedNodeData` 803 ms).
- **공간 인덱스 조회 (§대량 페이지 작업 범위)** — **Why (2026-11-04):** 비중첩 300페이지 테두리에 매 프레임 수행되던 불필요한 가림 clip 44,850회가 0회가 됐다.
- **page root 필터 (§대량 페이지 작업 범위)** — **Why (2026-11-04):** 50페이지/7,050 record에서 한 페이지만 그리면서도 전체를 구독하던 비용이 해당 페이지 141개로 줄었다.
- **binding 인덱스 갱신 (§대량 페이지 작업 범위)** — **Why (2026-11-04):** API 행 한 셀 변경이 무관한 형제 5,000개까지 다시 해석했다. owner 범위 적용 후 layout 입력은 13개로 일정했다.
- **drag top-layer 재구성 (§대량 페이지 작업 범위)** — **Why (2026-11-04):** 30페이지 production에서 시작·끝 전체 rebind가 picture를 폐기했다. 재사용 후 단일 비교의 drag long task는 2회→0회였으며 command 생성 자체는 아직 선형이다.
- **page 원점 이동 (§대량 페이지 작업 범위)** — **Why (2026-11-19 · 22):** 카드 하나의 높이가 22 page 를 다시 묶었고, 옮긴 page 마다 요소별 맵 · 색인을 다시 썼다 (`subtreeTranslate.test.ts` 「page 원점 이동」, 수치는 CHANGELOG).
- **seed 서브트리 재기록 (§대량 페이지 작업 범위)** — **Why (2026-11-22):** 내용만큼 자라는 page 프레임 (overflow clip) 의 높이가 바뀌면 모든 자손의 clip 문맥이 바뀌어, 편집 하나가 page 전체를 다시 기록했고 (그 안 넘친 글자 하나로 full) 머리 경로가 또 full 로 그렸다 (ratchet nested-flex edit `patchWrites` 14,679 → 1,155, 프레임만 자라는 편집 full 5/5 → 0/5).
- **idle 준비 예산 (§대량 페이지 작업 범위)** — **Why (2026-11-04):** 기존 경로는 예산 0에서도 30,000개 후보를 조회했다.

## 옛 규칙 기록

`.claude/rules/canvas-rendering.md` 에서 뺀 규칙의 원문이다. 가리키는 장치 (`scale: 1.2 1` thumb · `mixWithBlackSrgb` · `parseLineHeight`) 는 지금 코드에 없다 — Switch 는 S2 치수 (`SWITCH_INDICATOR_SELECTORS`, ADR-295), color-mix 헬퍼는 ADR-302 에서 삭제, Label lineHeight 는 비율 숫자 (`visual.lineHeight`).

- Switch thumb의 의도된 눌림 확대 `scale: 1.2 1`은 유지하고 이동은 독립 `translate`로 분리한다. 확대 기준은 선택 시 오른쪽, 해제 시 왼쪽 끝이다. **Why (2026-10-19)**: `scale: 1.2 1`과 `transform: translateX(100%)`를 함께 쓰면 이동량까지 확대돼 M thumb가 오른쪽으로 2.8px 돌출했다 (실제 Preview 재현). 바깥 끝을 고정하면 트랙 안쪽으로만 늘어난다.
- Switch indicator는 thumb를 세로 중앙에 배치한다. **Why (2026-10-19)**: XL 트랙 30px·thumb 24px에 border 2px만으로 배치하면 위 2px·아래 4px가 되어 Canvas의 중앙 배치보다 1px 위로 치우친다.
- Switch XL의 좌우 끝 여백도 `(trackHeight - thumbSize) / 2`로 잡고 이동량은 `trackWidth - trackHeight`로 계산한다. **Why (2026-10-19)**: XL의 `translate: 100%`는 24px이어서 세로 중앙 정렬 뒤에도 오른쪽 여백이 2px로 남았다. Canvas의 offset 3px에 맞추려면 시작 여백 3px·이동량 22px이 필요하다.
- Skia color-mix: `mixWithBlackSrgb()` 사용 (oklch 근사 금지). **Why**: srgb 혼합과 수학적으로 다른 결과
- ❌ Label lineHeight를 숫자로 전달 (parseLineHeight가 배율로 해석 → `"20px"` 문자열 필수)
