---
title: Shape-based Rendering Pattern (Catalog 기반)
impact: HIGH
impactDescription: DOM/CSS ↔ Skia 시각 대칭 — catalog 단일 소스에서 파생된 Shape 계약
tags: [spec, catalog, shape, rendering, skia]
---

Skia 렌더러는 **플랫폼 독립적 도형(`Shape[]`)** 을 그립니다 (ADR-900 Unified Skia Engine — PixiJS/ElementSprite 삭제 완료). Shape 생성 경로는 catalog 하나뿐입니다 (옛 `spec.render.shapes()` 경로는 ADR-248 에서 삭제):

| 경로                     | 대상                                                         | 생성기                                                            |
| ------------------------ | ------------------------------------------------------------ | ----------------------------------------------------------------- |
| **catalog rule 경로**    | `node.ruleId` 가 있는 모든 컴포넌트                          | `buildCatalogShapes()` (generic box+text) + `skiaPrimitives` 모듈 |
| **catalog binding 경로** | `frame` / `Group` / `Slot` 등 `canvasBinding.ts` bindings 표 | `containerWithAuthoredPaint` 등 binding 함수 (authored paint)     |

시각 규칙(D3)의 SSOT 는 catalog `COMPONENT_RULES_TABLE` 이며 컴포넌트별 spec 파일이 아닙니다. → [spec-single-source-truth](spec-single-source-truth.md)

## 1. Shape 타입 계약

`packages/rendering/src/types/shape.types.ts` 의 `Shape` 유니온 (13종):

| 타입        | 용도                                                              |
| ----------- | ----------------------------------------------------------------- |
| `rect`      | 사각형                                                            |
| `roundRect` | 둥근 모서리 사각형 — `radius: number \| [tl, tr, br, bl]`         |
| `circle`    | 원 (`stroke`/`strokeWidth` 링 표현 지원)                          |
| `arc`       | 부분 원호 — 원형 진행률 등 (`startAngle`/`sweepAngle`, degree)    |
| `text`      | 텍스트 (`maxWidth`/`verticalAlign`/`textDecoration`/`whiteSpace`) |
| `line`      | 선분 (`x1/y1/x2/y2`, `"auto"` 허용)                               |
| `shadow`    | 그림자 — `target` id 지정 또는 직전 shape 에 적용                 |
| `border`    | 테두리 — `target` id 지정 또는 직전 shape 에 적용                 |
| `container` | 자식 Shape 그룹 (`layout` 설정 포함)                              |
| `gradient`  | linear/radial/conic 그라디언트                                    |
| `image`     | 이미지 (`fit`/`radius`)                                           |
| `path`      | SVG path data (`d`) — bbox `width`/`height` 필수 (ADR-194)        |
| `icon_font` | Lucide SVG path 아이콘 (`iconName` → CanvasKit Path)              |

계약:

- 배경 box 의 `width`/`height` 는 `"auto"` — 변환기가 layout 결과(containerWidth/Height)로 대체
- 색상 값(`fill`/`stroke`/`color`)은 `ColorValue = TokenRef | string | number` — TokenRef 는 런타임 해소 (→ [spec-token-usage](spec-token-usage.md))

## 2. Catalog 경로 — buildCatalogShapes + skiaPrimitives

dispatch: `apps/builder/src/builder/catalogRuntime/canvasBinding.ts` — binding 표에 있으면 binding (frame · group · slot · text 등), 없고 `node.ruleId` 가 있으면 rule 경로 `ruleShapes.ts` `catalogRuleShapes` (둘 다 없으면 `CATALOG_CANVAS_BINDING_REQUIRED`). 옛 `buildSpecNodeData.ts` 는 ADR-248 Phase 4e-9-8 에서 삭제

```
COMPONENT_RULES_TABLE      packages/shared/src/catalog/generated/componentRulesTable.ts
  → graph.library.rules      codeCatalogLibrary.ts 가 표에서 만든 사본 — canvasBinding.ts 가 node.ruleId 로 읽는다
  → catalogRuleNodeData() → catalogRuleShapes()
                             apps/builder/src/builder/catalogRuntime/ruleShapes.ts
  → catalogRulePaint()       packages/shared/src/catalog/runtime/rulePaint.ts
      → resolveCatalogPaint()  packages/shared/src/catalog/resolvers/resolveCatalogPaint.ts (variant paint 조건 트리 평가)
  → ruleVariantToVisual()    apps/builder/src/builder/workspace/canvas/skia/resolveSkiaVisualRule.ts (칠이 아닌 값)
  → buildCatalogShapes(visual, paint, props, size, textDecoration?, nodeType?)
                             packages/rendering/src/renderers/buildCatalogShapes.ts
  (+ binding.skiaPrimitive draw module → composeCatalogShapes(base, prepend, append))
  → specShapesToSkia()       apps/builder/src/builder/workspace/canvas/skia/specShapeConverter.ts
  → SkiaNodeData → nodeRenderers
```

- **buildCatalogShapes** 는 모든 frame 이 공유하는 **보편 box+text** (bg roundRect + border + text)만 그립니다. 색은 해석된 `paint` 인자, 크기는 `sizes[size]`, 그 위에 `props.style` 우선 오버라이드입니다. rendering 패키지는 shared 를 import 하지 않으므로 builder (`catalogRuntime/ruleShapes.ts`) 가 shared `catalogRulePaint` · `ruleVariantToVisual` 로 푼 값을 인자로 주입합니다.
- **비-DOM-trivial primitive**(원/선/아이콘/arc 등)는 `PrimitiveBinding.skiaPrimitive` 키(`packages/shared/src/catalog/types.ts`) → `packages/rendering/src/renderers/skiaPrimitives.ts` 의 `SKIA_PRIMITIVES` draw module 이 담당. 합성 모드: `replace` / `prepend`(base 아래 레이어) / `append`(base 위 레이어). draw fn 이 `null` 반환 = "이 props 에는 미적용" → generic box+text fallback.

### 금지 — 컴포넌트 식별 분기 인라인

```tsx
// ❌ buildCatalogShapes / skiaPrimitives 함수 안에 컴포넌트 식별 분기 — 컴포넌트 N++ 복제
if (type === "Badge") { ... }
if (props.isDot) { /* Badge 전용 circle 을 generic 함수에 인라인 */ }

// ✅ binding 데이터(skiaPrimitive 키)로 표현 — 적용 조건은 draw fn 의 null 반환으로 처리
// packages/shared/src/catalog/bindings/{Component}.binding.ts
skiaPrimitive: "dot",
// packages/rendering/src/renderers/skiaPrimitives.ts
const dot: SkiaPrimitiveDrawFn = ({ props }) =>
  props.isDot === true ? [/* circle shapes */] : null; // null → generic fallback
```

데이터 키 유무 분기(`_treeLevel` / `_groupPosition`)는 허용 — 컴포넌트 식별이 아닙니다 (`resolveTreeIndent` / `resolveSegmentedRadius`, buildCatalogShapes.ts).

## 3. Frame/Group/Slot — spec 없음, Canvas binding 이 그린다

Frame · Group · Slot 의 spec 파일과 `packages/specs` 는 ADR-248 (`ddc5fc603`) 에서 삭제됐다. `frame` · `group` · `slot` 은 `catalogRuntime/canvasBinding.ts` 의 `containerWithAuthoredPaint` binding 이 authored paint 로 그리고, 값은 catalog `COMPONENT_RULES_TABLE` 의 `frame` · `Group` · `Slot` 키가 정본이다.

- 자식이 있는 컨테이너는 자기 상자 외의 shape 를 그리지 않는다 (Child Composition) — 3-branch 주입 규칙: `.claude/rules/canvas-rendering-shapes.md` §2.5
- Frame = D3 layout container (ARIA role 없음) / Group = RAC ARIA semantic (D1) — Group 에 시각 책임 추가 금지 (ADR-130)
- **어떤 컴포넌트에도 `render.shapes()` spec 을 신설하지 않는다** — catalog 등록 (binding + `COMPONENT_RULES_TABLE` rule) 이 유일한 경로

## 4. 칠 접근 — 해석된 `paint` 만 읽는다 (ADR-297)

variant 의 칠과 상태 (hover · pressed · selected · emphasized · quiet · fillStyle · staticColor · disabled) 는 rule 의 `paint` 조건 트리 하나이고 우선순위는 키 순서입니다. 정본: `.claude/rules/canvas-rendering.md` §2.5.5.

```tsx
// ❌ 금지 — generic 생성기 · primitive 안에서 상태로 색을 다시 고르기 (트리 밖 두 번째 분기)
const bg = props.isHovered ? hoverColor : restColor;

// ✅ builder 가 트리를 평가해 넘긴 paint 를 그대로 쓴다
// catalogRuntime/ruleShapes.ts → shared catalogRulePaint → resolveCatalogPaint
buildCatalogShapes(visual, paint, props, sizeSpec, textDecoration, type);
```

옛 `fill.<style>.<state>` · `colors` 키 · `FillTokenSpec` · `resolveFillTokens` 는 ADR-297 (`e87b917c61`) 에서 삭제됐습니다. 생성 CSS 는 같은 트리를 `compileConditionTree` 로 compile 합니다 (`generate-css.ts` `variantPaintCssFor`).

## 5. specShapeConverter 생존 규칙

`specShapesToSkia()` (specShapeConverter.ts) 가 Shape[] → SkiaNodeData 로 변환합니다. text shape 의 **maxWidth 자동 축소** (`maxWidth` 미지정이고 `x > 0` 이거나 `paddingRight > 0` 일 때 — 위 행이 먼저):

| 조건                       | maxWidth                                                                      |
| -------------------------- | ----------------------------------------------------------------------------- |
| `align: "right"` + `x > 0` | `shape.x` (x 를 우측 경계로 해석)                                             |
| `paddingRight` 가 숫자     | `containerWidth - x - paddingRight` (buildCatalogShapes 가 양쪽 여백을 줄 때) |
| `align: "center"`          | `containerWidth - x * 2` (양쪽 대칭 여백)                                     |
| 그 외                      | `containerWidth - x`                                                          |
| 결과 < 1                   | `containerWidth` 로 클램프 (padding=0 안전)                                   |

- 배경 box 에 border 가 있으면 텍스트 maxWidth 에서 `bgBorderWidth * 2` 추가 차감
- **shape.x ↔ 레이아웃 폭 정합**: text shape 의 `x`(인디케이터 폭 + gap)와 layout engine 이 계산한 컴포넌트 폭의 근거 값이 어긋나면 자동 축소가 잘못된 기준으로 동작 → 오발 줄바꿈. 양쪽 모두 같은 catalog rule sizes 에서 파생해야 합니다 (→ [spec-value-sync](spec-value-sync.md))
- TokenRef radius(segmented four-corner 배열 요소 포함)는 변환기가 런타임 해소 — 생성기에서 number 로 강제 게이트하면 TokenRef 케이스가 skip 됩니다 (2026-06-27 segmented radius 버그)
- TokenRef → number 는 specShapeConverter.ts 안의 `resolveNum()`, TokenRef → 색상은 `packages/rendering/src/tokens/tokenResolver.ts` 의 `resolveColor()`

## 6. Column layout / dimension 주입

- catalog 경로의 column 배치 (Checkbox/Radio/Switch 류 indicator↔label) 는 rule `orientation` · part rule 이 정한다 — shape 를 사후 재배치하는 helper 를 두지 않는다 (옛 `rearrangeShapesForColumn` 은 2026-10-15 삭제)
- 레이아웃 결과 폭/높이가 필요한 shape(우측 역산 배치 등)는 `_containerWidth`/`_containerHeight` props 주입 — `BOX_SIZE_TYPES` (`apps/builder/src/builder/catalogRuntime/ruleShapes.ts`). 상세: [spec-container-dimension-injection](spec-container-dimension-injection.md)

## 참조

- `packages/rendering/src/types/shape.types.ts` — Shape 타입 정의
- `packages/rendering/src/renderers/buildCatalogShapes.ts` / `skiaPrimitives.ts` / `composeCatalogShapes.ts`
- `apps/builder/src/builder/catalogRuntime/canvasBinding.ts` — dispatch (binding / rule) · `ruleShapes.ts` · `rulePaint.ts` — rule 경로 shapes · props 주입
- `apps/builder/src/builder/workspace/canvas/skia/specShapeConverter.ts` — Shape[] → SkiaNodeData
- `.claude/rules/canvas-rendering-shapes.md` — `_hasChildren` 3-branch / `.claude/rules/canvas-rendering.md` — Fill Spec Schema SSOT
- `docs/adr/completed/900-unified-skia-rendering-engine.md` — Unified Skia Engine
