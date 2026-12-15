---
description: style-ssot.md §3 · §8 — consumer 읽기 계약 (상자 모델 · 엔진 입력 · DOM 투영 · 패널 표시) · rendering primitive helper
paths:
  - "packages/shared/src/catalog/runtime/domBinding.runtime.ts"
  - "packages/shared/src/catalog/runtime/boxModel.ts"
  - "packages/shared/src/catalog/runtime/rulePaint.ts"
  - "packages/shared/src/catalog/runtime/compositionRoot.ts"
  - "apps/builder/src/builder/catalogRuntime/boxModel.ts"
  - "apps/builder/src/builder/catalogRuntime/styleFields.ts"
  - "apps/builder/src/builder/catalogRuntime/effectiveStyle.ts"
  - "apps/builder/src/builder/catalogRuntime/drawnBoxModel.ts"
  - "apps/builder/src/builder/catalogRuntime/canvasGesture.ts"
  - "apps/builder/src/builder/panels/styles/hooks/**"
  - "apps/builder/src/builder/workspace/canvas/layout/**"
---

# Style SSOT — 읽기 계약 · rendering primitive helper (§3 · §8)

> [style-ssot.md](style-ssot.md) 에서 분리 (2026-12-15) — 절 번호는 원래 파일 그대로.

## 3. 읽기 계약

| Consumer                      | 위치                                                                                                                                                                           | 우선순위                                                                                                                                         |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 상자 모델 (Canvas · DOM 공용) | shared `runtime/boxModel.ts` `catalogBoxModel` (Builder `catalogRuntime/boxModel.ts` 는 재수출)                                                                                | padding: `paddingTop` > `paddingY` > `padding` (4변 각각). gap: `visual.gap`                                                                     |
| 레이아웃 엔진 입력            | shared `runtime/compositionRoot.ts` `styleOf`                                                                                                                                  | `box.gap` 을 `rowGap`/`columnGap` 로 펼친 **뒤** `itemLayout` (`layout.rowGap` · `columnGap`) 이 덮는다 → **longhand 가 `visual.gap` 을 이긴다** |
| DOM 투영                      | `packages/shared/src/catalog/runtime/domBinding.runtime.ts`                                                                                                                    | 상자 모델의 gap 을 `rowGap` · `columnGap` longhand 로 낸다                                                                                       |
| 패널 표시                     | `styleFields.ts` `catalogStyleView` (작성값) → `catalogRuntime/effectiveStyle.ts` `catalogEffectiveStyle` (그려진 record 의 실효값) → `panels/styles/hooks/useLayoutValues.ts` | 작성값 → 실효값 → 패널 기본 (표 아래 「패널 표시」 세 항목)                                                                                      |

- 새 consumer 는 typed field 를 직접 읽지 말고 위 함수 (`catalogBoxModel` · `catalogStyleView`) 를 거친다 — 우선순위가 한 곳에서만 정해지도록.
- **패널 표시 — 실효값**: 실효값은 선택 record 를 `catalogBoxModel` + 같은 view 로 읽는다 (Canvas · DOM 과 같은 record). 기본값을 type · size 의 rule 로 다시 계산하지 않는다 — **Why (2026-10-09)**: 부모 part rule 이 배치하는 부품 (CheckboxButton) · 부모 size 전파를 받은 Label · 자식 Input 의 size padding 은 자기 rule 재계산에 없거나 거꾸로 있었다. record 에 없는 채널 (생성 CSS class 의 box-shadow) 만 Appearance · Text · Size 에서 자기 rule 을 뒤에 둔다.
- **패널 표시 — 그려진 값이 record 와 다르면 그려진 값** (`catalogRuntime/drawnBoxModel.ts` `catalogDrawnBoxDelta` — `root.getDrawnLayoutStyle`, Canvas 간격 손잡이 · 드래그도 같은 함수): Canvas 레이아웃이 record 밖에서 놓는 값 (part rule border · 묶음 gap · field 상자 · 배치 들여쓰기) 이 0 으로 보이던 것 (2026-11-13, 12 가족). flex 는 주축 gap 하나만 덮고 grid 의 행 · 열 gap 은 record longhand.
- **패널 표시 — Gap** (`useLayoutValues.ts`): 작성값은 한 줄 flex 면 `axisGap ?? gap` (주축 longhand 우선 — 교차축 longhand 는 주축 간격이 아니다), 그 밖은 `rowGap ?? columnGap ?? gap`. 작성값이 없으면 실효값 `axisGap ?? rowGap ?? columnGap ?? gap`.
- **패널의 rule 칠 표시는 Canvas · CSS 와 같은 조건 트리 (ADR-297)**: Fill · Border · 글자색 칸 (`useColorStyleValues.ts`) 은 실효값 (record — library 정의의 칠도 트리 평가, `codeCatalogLibrary.ts`) → `resolveStylePanelCatalogPaint` (`specPresetResolver.ts` — `resolveCatalogPaint`, `interactionState: "default"`) 순이다. 둘 다 같은 `paint` 트리라 prop 상태 (disabled · selected · emphasized) 는 반영, hover · pressed 상태 카드는 휴지 값. 칠 값을 패널 쪽 표로 따로 두지 않는다.
- **DOM 은 shorthand 를 longhand 로 낸다** (2026-10-04): `domBinding.runtime.ts` `AUTHORED_CSS` 가 `gap` → `rowGap` · `columnGap`, `padding` → 4변으로 펼치고, `AUTHORED_PRECEDENCE` 가 상자 모델과 같은 순서 (전체 → 축 → 변) 로 쓴다. 그전에는 authored `gap` 과 `layout.rowGap` 이 함께 인라인에 실렸고, `paddingTop` 이 키 순서상 `padding` 보다 먼저 오면 DOM 은 `padding` 이 이겨 Canvas (변 우선) 와 갈렸다 — 회귀 테스트 `catalogRuntime/__tests__/domGapLonghand.test.tsx`.

## 8. rendering primitive 내부 helper (production Canvas 판정 아님)

`packages/rendering/src/primitives` 의 CSS 값 helper 다. gap · padding 의 우선순위는 위 §3 의 함수가 정한다 — 여기를 고쳐도 그 판정은 바뀌지 않는다. 테스트 밖 소비처:

- `cssValueParser.ts::parseGapValue` (Layer A) — Breadcrumbs 접힘 개수 계산이 해석된 style 의 gap 을 읽는다 (`catalogBreadcrumbsVisibleCount` 호출 — Canvas shared `runtime/compositionRoot.ts` · DOM `delegatedDom.components.tsx`)
- `cssValueParser.ts::parsePadding4Way` (Layer A) — Chart scene (`packages/rendering/src/chart/computeChartScene.ts`)
- `cssValueParser.ts::parsePxValue` (Layer A) — shape 변환 (`renderers/buildCatalogShapes.ts` · `renderers/skiaPrimitives.ts`)
- `containerSpacing.ts::resolveContainerSpacing` (Layer B) — 테스트 외 호출처 없음
