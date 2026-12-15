---
description: catalog rule → Canvas 상자 · shape (Component Spec · `_hasChildren` · container style pipeline · Spec-CSS 경계 · 토큰/테마 · 레이아웃 통합) — canvas-rendering.md §2 · §2.5 · §2.6 · §4 · §5 · §6
paths:
  - "packages/rendering/src/renderers/*.ts*"
  - "packages/rendering/src/renderers/utils/*.ts*"
  - "packages/shared/src/catalog/runtime/rulePaint.ts"
  - "packages/shared/src/catalog/runtime/compositionRoot.ts"
  - "packages/shared/src/catalog/runtime/presence.ts"
  - "apps/builder/src/builder/catalogRuntime/ruleShapes.ts"
  - "apps/builder/src/builder/catalogRuntime/canvasBinding.ts"
  - "apps/builder/src/builder/catalogRuntime/canvasGesture.ts"
  - "apps/builder/src/builder/workspace/canvas/skia/spec*.ts"
  - "apps/builder/src/builder/workspace/canvas/skia/buildBoxNodeData.ts"
  - "apps/builder/src/builder/workspace/canvas/layout/engines/*.ts*"
  - "apps/builder/src/builder/workspace/canvas/styleConversion/*.ts*"
---

# Canvas 렌더링 규칙 — catalog rule → 상자 · shape (§2 · §2.5 · §2.6 · §4 · §5 · §6)

> [canvas-rendering.md](canvas-rendering.md) 에서 분리 (2026-12-15) — 절 번호는 원래 파일 그대로. 칠 계약 (§2.5.5) 은 원래 파일. 항목에서 뺀 사건 · 실측 기록 (Why) 일부는 [rule-why/canvas-rendering.md](../skills/composition-patterns/reference/rule-why/canvas-rendering.md).

- DOM pass 의 노드 props 에는 RAC context 가 합쳐져 있다 — 「작성값」 (`catalogAuthoredVisual`) 은 문서 record (`root.domInputs.get(id)`) 로 판정하고, 상위가 비활성화하는 Button (ButtonGroup · field) 의 글자 · 아이콘은 그 Button 의 상태 칠을 따른다 (`catalogToggleButtonGlyphOwner`).

- DOM 콘텐츠 래퍼를 Canvas 레이아웃 part로 표현하면 최소 폭도 같은 catalog selector에서 읽는다.

- `currentColor` 테두리는 색상 파서 전에 해당 노드의 최종 글자색으로 해석한다.

- Picker 메뉴의 기본 폭은 owner context에서 계산하고 Popover의 명시적 저작 폭을 우선한다. Group의 저작 스타일도 DOM 제어 상자에 전달한다.

- catalog 색상 토큰은 hex뿐 아니라 CSS `rgba()`도 전달한다. shape 변환은 기존 공용 색상 파서로 채널과 alpha를 보존하고 fillAlpha는 한 번만 곱한다.
- catalog 기본 `boxShadow`도 Canvas 효과 변환에 전달하고 저작 값(`none` 포함)을 우선한다. CSS box-shadow는 border box 외곽에 그리며 filter drop-shadow와 구분한다.

## 2. Component Spec 규칙

- TokenRef 숫자 연산 시 `resolveToken()` 변환 필수. **Why**: 미변환 시 NaN 전파
- `_hasChildren` 체크: 배경 shapes 직후, standalone shapes 직전 배치. **Why**: 자식 유무에 따라 shapes 분기
- 신규 컴포넌트 (child 포함) 추가 → catalog 등록만 (`catalog/bindings/{Name}.binding.ts` + `componentCatalog.ts` entry + `COMPONENT_RULES_TABLE` rule + `pnpm generate:css`). spec 파일 · `TAG_SPEC_MAP` · `packages/specs` 는 ADR-248 (`ddc5fc603`) 에서 삭제됐다 — 어떤 컴포넌트에도 spec 경로를 새로 만들지 않는다 (Frame/Group/Slot 도 catalog 입력)
- 글자 크기 우선순위: 작성값 (`style.fontSize` — rule 실행기는 작성값만 싣는다) 다음 size 블록 `fontSize` (`buildCatalogShapes.ts`). **Why**: Propagation은 size prop만 변경, style.fontSize 미갱신
- Spec Container Dimension Injection: `_containerWidth`/`_containerHeight` props 주입 (`catalogRuntime/ruleShapes.ts`). `BOX_SIZE_TYPES` Set 등록 필수 (옛 `buildSpecNodeData.ts` `CONTAINER_DIMENSION_TAGS` — Phase 4e-9-8 삭제). **Why**: Spec shapes가 레이아웃 엔진 결과를 모르면 우측/중앙 배치 불가

- **칠 메모 (ADR-319)**: `catalogLibraryVisual` · `catalogAuthoredVisual` · `catalogDerivedConditionalVisual` 결과는 root 마다 record 객체 단위로 기억한다 (`libraryVisual.ts` — 키 = 그래프 revision + locale typography rule 이면 해석된 locale, 색 모드는 root 상수). 이 세 함수에 record 밖 입력 (조상 · 형제 record, rect, 이미지 캐시, root 상태) 을 새로 읽게 하면 그 값을 메모 키에 넣는다. 독립 oracle 은 `catalogCanvasNodeData` (`catalogWithoutPaintMemo` — 메모 우회) 다. Why → canvas-details §사건 기록.

## 2.6. Container style pipeline (ADR-907 Implemented)

컨테이너의 padding·gap·border·font 값은 catalog rule과 노드의 typed field에서 읽는다.
DOM은 `packages/shared/src/catalog/runtime/domBinding.runtime.ts`의 `catalogDomStyle`, Canvas의
shape는 Builder `catalogRuntime/ruleShapes.ts`와 shared `runtime/rulePaint.ts`, 레이아웃 입력은 shared `runtime/compositionRoot.ts`의
`styleOf`에서 해당 값을 소비한다. `props.style`은 consumer가 구성한 입력일 수 있지만
저작·저장 정본이 아니다 ([style-ssot.md](style-ssot.md)).

- CSS 값 해석은 `packages/rendering/src/primitives/cssValueParser.ts`의 `parsePxValue` ·
  `parsePadding4Way` · `parseGapValue` · `parseBorderWidth`를 사용한다.
- shape 가 컨테이너 간격을 읽을 때는 `catalogBoxModel` ([style-ssot-consumer-read.md](style-ssot-consumer-read.md) §3) 을 거친다.
  root 간격과 item 내부 간격을 같은 속성으로 섞지 않는다.
- 신규 binding은 노드 style을 자기 DOM 요소에 전달한다. RAC가 요소를 만들지 않거나
  부모가 소유하는 부품은 해당 계약에 따라 처리하고, 별도 상자를 임의 생성하지 않는다.
- TextArea의 Prefix는 공통 FieldBox에서 첫 입력 줄에 정렬하고, Side Label 선택자는 Prefix Group 안의 입력도 인식한다.
- Canvas 텍스트의 line-height는 자기 visual 다음 inheritedText를 읽고, 부모 변경 때 상속 leaf를 다시 계획한다. Canvas 검증은 상자 좌표와 글자 내부 여백을 함께 본다.
- Canvas 글자 binding (`canvasBinding.ts` `bindings.text` — `textInset`) 의 글자 inset · 폭은 `catalogBoxModel` 의 변 padding + border 로 잡는다 — rule 의 `visual.paddingX` 를 직접 읽거나 inset 0 으로 두지 않는다. **ADR-276 (2026-10-20)**: Button · ToggleButton 은 자체 글자를 그리지 않는다 — 글자는 template 의 Text{label} 자식 (`Button > Icon{icon} + Text{label}`, 옛 IconButton template) 이고 Layout 정렬을 따른다. `bindings.button` 은 상자 (+ pending 원) 만.
- 노드 트리의 자식 배치는 엔진이 계산한다. 삭제된 `calculateContentHeight` 분기나
  컴포넌트별 spec·옛 renderer 등록표를 재생성하지 않는다.
- 검증은 변경된 spacing/typed field를 기본값과 다르게 설정해 DOM·Canvas·레이아웃에
  도달하는지 확인한다. 인접 runtime/spacing 검사와 `/cross-check`를 사용한다.
- Canvas 증분 갱신은 엔진에 적용된 입력 snapshot (`getAppliedLayoutInput`) 전체를 비교한다. 형제 배치·줄바꿈 범위의 display/position 판정도 같은 입력을 읽는다. 자신의 크기가 그대로여도 margin·grid placement는 형제를 이동시키므로 부모 배치를 검사한다. 입력 snapshot은 엔진의 기존 직렬화 결과를 재사용해 텍스트 재측정 없이 읽는다.

- Button · ToggleButton 에는 익명 글자 part 가 없다 — `partsFor` 는 그룹 ToggleButton 의 content span wrapper part 만 둔다 (ADR-276).
  **Why (2026-10-14)**: ToggleButton에 Icon을 추가하면 Label이 사라졌고, 고정 폭 버튼의 Label 편집은 Icon 좌표를 남겼다. 부품 입력도 증분 비교하며, 텍스트 부품은 자기 폭으로 줄바꿈하고 autoCenter로 부모 폭을 덮지 않는다.
- 자기 타이포그래피를 Reset할 때도 현재 부모 체인에서 inheritedText를 다시 해석한다.
- 상속 Reset 검증은 해당 DOM 요소가 상속하는 키와 자체 CSS 기본값을 구분한다.
- Icon DOM wrapper의 기본 width·height는 공통 glyph 크기를 쓰되 저작 치수를 보존한다.
  **Why (2026-10-14)**: fontSize만 전달하면 SVG는 XS 16px·XL 48px인데 wrapper는 24px로 남았다. 특정 부모의 height:auto 선택자로 우회하지 않는다.

## 2.5. `_hasChildren` 컨벤션 (ADR-072)

컨테이너 rule 은 shared `catalog/runtime/rulePaint.ts` 의 **3-branch 로직** (Builder `catalogRuntime/rulePaint.ts` 는 재수출 소비자) 에 따라 `_hasChildren` 주입을 받는다 (옛 `buildSpecNodeData.ts` 의 같은 로직이 이름만 바뀌어 옮겨졌다 — `TreeItem`은 Plain에서도 제외). 신규 컨테이너 추가 시 아래 판정 절차를 따른다.

### 3분류 정의

| 분류                | Set                      | `_hasChildren=true` 주입 | 예시                                                                                                    |
| ------------------- | ------------------------ | :----------------------: | ------------------------------------------------------------------------------------------------------- |
| **Shell-only**      | `SHELL_ONLY_TYPES`       |  **자식 수 무관 항상**   | 현재 멤버는 shared `rulePaint.ts`에서 확인                                                              |
| **Synthetic-merge** | `CHILD_PROP_MERGE_TYPES` |         **차단**         | 현재 멤버는 같은 파일에서 확인                                                                          |
| **Plain**           | (양쪽 다 미포함)         |      자식 있을 때만      | TabPanel, TabPanels (shapes=[]), Frame (ADR-130 — canonical layout container) 및 대부분의 일반 컨테이너 |

### 판정 알고리즘 (신규 컨테이너 추가 시)

1. 현재 rule/primitive가 자식 props를 합쳐 그리는 경우 기존 `CHILD_PROP_MERGE_TYPES` 계약을 확인한다. 새 RAC 조립 부품을 부모 shapes에 다시 합치는 기본 절차로 사용하지 않는다.
2. origin template의 자식 노드가 내용을 그리며, 자식이 없어도 부모 standalone 내용이 돌아오면 안 되면 **Shell-only**다.
3. 그 외 자식 유무에 따라 standalone과 shell을 전환하면 **Plain**이다. 부모가 계속 그려야 하는 부분은 실제 binding/primitive에서 확인한다.
4. 멤버십과 예외는 `packages/shared/src/catalog/runtime/rulePaint.ts`가 정본이다. 등록만 바꾸지 말고 DOM·Canvas의 자식 소유와 함께 대조한다.

### 금지 패턴

- ❌ template/binding의 자식 렌더가 없는 타입을 Shell-only로 옮겨 기본 UI를 없앰
- ❌ 부모 shapes와 독립 자식 노드에서 같은 내용을 두 번 그림
- ❌ 자식 개수만으로 모든 타입을 처리해 Shell-only가 자식 0개일 때 standalone으로 복귀함
- ❌ factory/spec 파일을 새로 만들어 판정 근거로 삼음 — 현재 origin template·rule·binding을 읽는다

## 4. Spec-CSS 경계

- 컴포넌트의 CSS 는 catalog rule → `packages/rendering/scripts/generate-css.ts` 가 `renderers/CSSGenerator.ts` 로 만든다. rule 의 `structure.skipCSSGeneration` 이 켜진 것 (Label · frame · Group · trigger 류 등 — `componentRulesTable.ts` 에서 확인) 은 수동 sheet 가 DOM 시각을 갖고 생성기는 상태 블록만 낸다
- Generated CSS는 `@layer components { ... }` 래핑 필수. **Why**: unlayered 시 수동 CSS override 실패
- Switch 의 thumb 치수 · 이동은 `SWITCH_INDICATOR_SELECTORS` (`componentRulesTable.ts`) 가 정본이다 (S2 치수). 옛 Switch 세 줄의 Why 는 [canvas-details.md](../skills/composition-patterns/reference/canvas-details.md) §옛 규칙 기록.
- Label은 catalog `COMPONENT_RULES_TABLE.Label` 경로 하나로 렌더링한다. **Why**: 중복 등록 시 이중 렌더링
- Label 기본 크기: fit-content (rule + 레이아웃 엔진)
- Label size delegation: catalog `COMPONENT_RULES_TABLE.Label` 의 size 블록 + `CATALOG_SIZE_PROPAGATION` (부모 size → Label)

## 5. 토큰/테마 정합성

- Select/ComboBox/SearchField 의 root gap 은 크기별 `centerPadding` (rule `sizes[*].gap`), 값 ↔ chevron 간격만 4px
- Dark Mode Token: adaptive 배경(`{color.neutral}`) → 텍스트에 `{color.base}` (not `{color.white}`). **Why**: dark mode에서 반전
- 노드에 저장된 그림자 preset 리터럴은 두 consumer 가 같은 판정 (`matchShadowPreset`) 으로 색 모드를 따른다 — Canvas `normalizeShadowForTheme(…, root.colorMode)` (`applyCatalogAuthoredPaint`) · DOM `shadowLiteralToCssVar` → `var(--shadow-*)` (`catalogAuthoredDomStyle`). Canvas 입력 (`catalogAuthoredPaintCss`) 에는 `var()` 를 넣지 않는다 (Skia 파서가 못 읽어 그림자가 사라진다). **Why (2026-11-01, ADR-298 결정 7)**: ADR-248 catalog DOM 경로가 옛 DOM 경로 (`fillAdapter.ts`, 호출 0 이라 298 Phase 5 에서 삭제) 의 변환 호출을 옮기지 않아 dark 에서 Canvas 알파 0.24 · Preview 0.08 (live 재현). 298 뒤 패널 preset 은 `{shadow.*}` 토큰을 저장해 이 판정을 거치지 않는다 — 판정은 298 전 리터럴 · 손으로 친 preset 리터럴 몫으로 남긴다 (inset 판은 토큰 · 변수가 없어 light 고정).
- Necessity Indicator: CSS `renderNecessityIndicator` 와 catalog Canvas (`styleOf` 측정 `labelSuffix` · Skia 렌더) 가 같은 표시를 그린다
- ToggleButton의 기본 Icon은 owner 텍스트 색상을 상속하고, owner 변경의 derived dependents에 포함한다. 명시한 Icon 색상은 보존한다.
  **Why (2026-10-14)**: 강조된 선택 버튼의 글자는 흰색인데 Icon은 기본 fg로 남았다. DOM Icon의 자체 fg보다 color:inherit를 우선하고 SVG는 currentColor를 쓴다. Canvas는 같은 catalog owner paint를 읽으며, 기본값과 같은 명시 색상도 저작 선택으로 판정한다.

## 6. 레이아웃 통합

- Size Delegation: 부모 size → 자식 투영은 `CATALOG_SIZE_PROPAGATION` (`packages/shared/src/catalog/document/sizePropagation.ts`, catalog resolver 가 읽는다) 하나가 정본 — 옛 `propagationRegistry` 는 2026-10-05 삭제. catalog Canvas 대응: `rulePaint.ts` `SHELL_ONLY_TYPES` · `CHILD_PROP_MERGE_TYPES`, `ruleShapes.ts` `BOX_SIZE_TYPES`
- Calendar 계열 (CalendarGrid/CalendarHeader): catalog 경로 렌더 — CalendarHeader 는 `BOX_SIZE_TYPES`, Calendar/RangeCalendar 는 Shell-only. 상세: canvas-details.md
- 닫힌 overlay 본체 (picker 의 Popover · 달력 포함) 는 `catalogHiddenAtRest` (`presence.ts`) 가 숨기고, 숨긴 record 는 레이아웃에 참여하지 않는다 (`layoutParticipation.ts`)
- Collection Item Font: catalog rule (GridListItem/ListBoxItem) 하나가 레이아웃 측정과 Skia 렌더에 같이 쓰인다
- Arc Shape: `type: "box"` + `arc` 데이터로 변환. 트랙도 arc(360°)로 렌더링. **Why**: renderSolidBorder inset 차이
- Pointer → Move: 이동 대상은 `CatalogSession` 의 selection (`canvasGesture.ts` `beginMove`) — 판정은 현재 맥락 깊이로 정규화된 `picking.target` (`CatalogCanvas.tsx`). 히트한 원시 id 를 직접 넘기지 않는다. **Why**: 내부 자식 의도치 않은 이동
