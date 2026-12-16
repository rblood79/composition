# ADR-348 breakdown — 디자인 시스템 한 벌 검증기의 보정 규칙을 원천으로

> 본문: [ADR-348](../completed/348-design-system-validator-rules-to-source.md). 경로는 따로 적지 않으면 `packages/shared/src/catalog/` 아래, `rendering/`은 `packages/rendering/` 아래다.

## 1. 범위

| 항목 | 원천 (지금)                                                                | 채택 | 지우는 것                                                                                                     | 새로 두는 것                                                                                        |
| ---- | -------------------------------------------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 1    | V5 짝 모델이 `color` × 자기 `backgroundColor`만 알고 토큰 밖 전경을 건너뜀 | 1-A  | `designSystem/contrastPairs.ts` `TEXTLESS_FACE_TYPES`                                                         | rule의 대비 면 선언 (`own` · `container` · `none`) · 활성 글자 전경 = `{color.*}` 토큰 계약         |
| 2    | 두 소비자가 빠진 크기 키를 다르게 읽음                                     | 2-A  | `designSystem/validate.ts` V12 (`checkControlPadding`의 V12 가지 · `checkSizeOmissions` · `SIZE_LENGTH_KEYS`) | 표를 만드는 지점의 채우기 (같은 블록 객체에 getter · 길이 참조 승계) · 채운 블록으로 V10 · V11 판정 |
| 3    | 파생 값을 작성자가 씀                                                      | 3-A  | 사본 A ~ D 키 · `stateMirrorIssues` · `stateDerivedValueMatches` · `togglePaintSources` · Button padding 예외 | 표를 만드는 지점의 파생 (CSS · Canvas가 같은 트리) · padding 식 helper                              |

범위 밖: Altitude 항목 1의 나머지 (`stateValueIsConsumed` 선언표), 토큰 category 분기 세 벌, 크기 블록 숫자 `paddingY` (사본 E — 이미 파생).

## 2. 실측 (2026-12-16)

- 조건: HEAD `144662b278`, 작업 트리 clean, Node · vitest · tsx.
- 판정 근거: 생성 CSS 텍스트 (`designSystemGeneratedSheets`) · Canvas resolver 반환값 (`resolveCatalogRuleCanvasBox` · `ruleTypeDefinition`) · 검증기 반환값이다. **브라우저 렌더는 확인하지 않았다** (§2.6).
- probe 스크립트는 `/private/tmp/claude-501/` 아래 임시 폴더에 있었다 (`v5probe/` · `dscount/` · `v12probe/` · `defomit/`). 재부팅으로 지워질 수 있으므로 결론과 명령을 여기 옮긴다. G0에서 같은 방법으로 다시 잰다.

### 2.1 항목 1 — 대비에서 빠지는 type

`TEXTLESS_FACE_TYPES`는 **12개**다 (`contrastPairs.ts:28-42`). 처음 지적의 「11개」는 틀렸다. shadcn은 12개 모두 archetype과 paint가 기본과 같다. 교체하는 type 중 이 집합에 드는 것은 Switch 하나다.

| type             | archetype        | `color`가 칠하는 것                                                                                             | 분류           | 결정 1의 선언    |
| ---------------- | ---------------- | --------------------------------------------------------------------------------------------------------------- | -------------- | ---------------- |
| Checkbox         | toggle-indicator | 옆 라벨 (`partStateStyles["& .react-aria-CheckboxButton%"].color` — `componentRulesTable.ts:333-336` · `:4377`) | 라벨           | `container`      |
| Radio            | toggle-indicator | 옆 라벨                                                                                                         | 라벨           | `container`      |
| Switch           | toggle-indicator | 옆 라벨 (바탕은 트랙)                                                                                           | 라벨           | `container`      |
| StatusLight      | simple           | 점 옆 라벨 (주석 `contrastPairs.ts:25` · S2 의미 — 글자 소비처 미확인)                                          | 라벨           | `container`      |
| MeterFill        | progress         | 채움 막대 (`color` 소비처 미확인)                                                                               | 글자 없음 추정 | `none`           |
| ProgressBarFill  | progress         | 채움 막대 (미확인)                                                                                              | 글자 없음 추정 | `none`           |
| ProgressBarTrack | progress         | 트랙 (미확인)                                                                                                   | 글자 없음 추정 | `none`           |
| SliderFill       | container        | 채움 막대 (미확인)                                                                                              | 글자 없음 추정 | `none`           |
| SliderThumb      | (structure 없음) | 손잡이 원 (미확인)                                                                                              | 글자 없음 추정 | `none`           |
| Separator        | simple           | `color` 없음 (bg만)                                                                                             | 글자 없음      | `none`           |
| Skeleton         | container        | paint 없음                                                                                                      | 글자 없음      | `none`           |
| Image            | (structure 없음) | placeholder 칠 (`color` 소비처 미확인)                                                                          | 미확인         | `none` (G1 대조) |

> **Phase 0 확정 (2026-12-16 — `color` 글자 소비처)**: `none`은 **`DOM_LEAF_TYPES` (`nesting/nestingRules.ts:339`)에 든 type만** 쓴다 — DOM이 자식을 그릴 자리가 없어 `color`가 글자로 그려질 수 없다는 정적으로 대조할 수 있는 조건이다. MeterFill · ProgressBarFill · SliderFill · SliderThumb · Separator는 leaf라 `none`이다 (생성 sheet의 `color: var(--fg)`는 상속 선언이고 그릴 글자가 없다). StatusLight는 leaf이지만 라벨이 prop이라 (`children: string` — `components/StatusLight.tsx`, 라벨은 CSS `color`로 그려짐) `container`다. ProgressBarTrack (「fill과 free content를 담는다」)·Image (renderError 자식)·Skeleton (「content를 둘러싼 context」)은 leaf가 아니라 자식 글자가 `color`를 이어받을 수 있으므로 `none`을 쓰지 않는다 — 기본 `own`으로 둔다. 목록을 지웠을 때 새 짝 실패 37개에 이 셋은 들지 않았다 (실패는 Checkbox 6 · Switch 4 · StatusLight 19 · SliderFill 2 · MeterFill 4 · ProgressBarFill 1, 통과 1은 Image). 그래서 선언은 `container` 4 + `none` 5 = 9 type이고, 나머지 3 type (ProgressBarTrack · Image · Skeleton)은 선언 없이 `own`이다. Phase 1 G1이 `own`으로 두고도 두 내장 한 벌 실패 0임을 확인한다. 본문의 「12 type 선언」은 「목록에 있던 12 type 중 9 type 선언 · 3 type은 기본값」으로 읽는다.

**라벨 색 × 바깥 바탕 층 (결정 1의 짝)**:

- 글자 색 잎 7개: Checkbox · Radio · Switch의 `neutral-content` · `neutral-content-hover`, StatusLight의 `neutral`. disabled는 V5 `SKIP_FLAGS`와 같이 뺐다.
- 바탕 층 5개 (`CONTAINER_LAYERS` — page-background · base · layer-1 · layer-2 · elevated).
- 팔레트 360개 (`contrastChecks.ts:34-52` `allPalettes` — 색 모델 2 × tint × tone preset × light · dark). 기준 4.5.

| 한 벌     | 짝  | 실패 짝 | 최소 대비                                                         |
| --------- | --- | ------- | ----------------------------------------------------------------- |
| spectrum2 | 35  | 0       | neutral-content 11.48 (layer-2 · elevated, ADR-302 red/mist dark) |
| shadcn    | 35  | 0       | 같음 (paint · 팔레트가 기본과 같다 — 독립 측정 아님)              |

- 이미 기본 짝으로 등록된 것 (`defaultPairKeys`): neutral-content|base · neutral-content-hover|base · StatusLight neutral 짝 5개. 나머지는 새 짝이다.
- **반증**: 기본 Checkbox를 복사하고 라벨 색 잎 (default · hover · pressed · focus, variant와 partStateStyles 둘 다)을 `{color.neutral-subtle}`로 바꿨다.
  - hydrate `ok: true` · `contrastPairs: []` · `designSystemContrastIssues: []`.
  - 이 토큰의 층별 대비는 1.14 ~ 1.64 (360/360 팔레트 × 5층 전부 미달).
  - 대조군: Button `color`를 같은 식으로 바꾸면 짝 10개 중 8개 거절.
  - partStateStyles를 같이 바꾸지 않으면 V3가 먼저 거절한다. 한 벌이 `variants.*.paint.*`를 바꾸는 것은 `validate.ts:89` `isTreePlace`가 허용한다.
- **목록을 그냥 지우면**: 새 짝 37개 중 36개가 거절된다 (Checkbox 6 · Switch 4 = 라벨 × indicator 칠, 예: neutral-content on neutral-fill 1.00 · StatusLight 19 = 라벨 × 점 색 · SliderFill 2 · MeterFill 4 · ProgressBarFill 1). 통과 1개는 Image다.
- `structure.archetype`은 한 벌이 바꿀 수 없다 (V6 — `validate.ts:695`). `"toggle-indicator"`는 기본 표에서 정확히 Checkbox · Radio · Switch다 (`componentRulesTable.ts:4482` · `:11883` · `:13585`).
- `adr302HubRules.test.ts` (`:49-58` · `:150-160`)는 neutral · neutral-content를 층 6개에서 검사한다. `neutral-content-hover`와 adaptive-v1 (`:111-129` colorModel 미설정)은 덮지 않는다.

### 2.2 항목 2 — 크기 키 생략

**두 소비자의 실제 읽기** (교체 한 벌 경로 `cssInputs.ts:534-560` → `CSSGenerator.generateSizeStyles` `:867~`):

| 키                                                                         | 크기 블록 출력                                                                              | 빠졌을 때 DOM | 빠졌을 때 Canvas                                       | 판정                  |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------ | --------------------- |
| height                                                                     | 늘 씀, 0은 `auto` (`CSSGenerator.ts:886-892`)                                               | auto          | content-fit (`resolveCatalogRuleCanvasBox.ts:222-226`) | 같음                  |
| paddingX                                                                   | 늘 씀 `padding: Y 0px` (`:897-920`)                                                         | 0             | 0 (`:230-237`)                                         | 같음                  |
| paddingY                                                                   | 0 채우기 전에 `controlPaddingY` 판정 (`cssInputs.ts:539-543`) — 없으면 `"explicit"` → `0px` | 0             | `s2ControlPaddingY ?? paddingY` = 0 (`:229-233`)       | 같음 (중앙 정렬 아님) |
| borderRadius                                                               | `border-radius: ;` (`CSSGenerator.ts:929-935` · `tokenResolver.ts:409`)                     | 루트 값       | 값 없음 (`ruleDefinition.ts:416-417`)                  | 갈림                  |
| gap · columnGap                                                            | 값이 있을 때만 (`:986-994`)                                                                 | 루트 값       | 값 없음 · `columnGap ?? gap` (`:248-253`)              | 갈림                  |
| fontSize · lineHeight · fontWeight                                         | 값이 있을 때만 (`:924-951`)                                                                 | 루트 값       | 상속 (`ruleDefinition.ts:414-421`)                     | 갈림 (추정)           |
| borderWidth · minWidth · minHeight · maxWidth · iconSize · iconGap · width | 값이 있을 때만 (`:959-1015`)                                                                | 루트 값       | 값 없음 (`ruleDefinition.ts:422-436`)                  | 갈림                  |

갈림은 「기본 크기가 아닌 크기 · 기본 크기는 그 키를 가짐 · 크기 축을 고를 수 있음」일 때만 생긴다.

**키 하나씩 삭제 모의** (교체 가능한 type마다 `{[type]: rule}` 후보 한 벌, 크기 블록의 키를 하나씩 지움):

| 한 벌                     | 행   | 갈림 (측정 / 추정) | 검증기 거절 | 검증기 오탐 | 검증기 놓침          | 생성기 거절 | 생성기 놓침                    | 둘 다 놓침 |
| ------------------------- | ---- | ------------------ | ----------- | ----------- | -------------------- | ----------- | ------------------------------ | ---------- |
| shadcn (9 type)           | 367  | 100 / 63           | 322         | 177         | 18 (전부 fontWeight) | 183         | 27 (전부 borderRadius)         | 0          |
| 기본 복사 모의 (114 type) | 1471 | 401 / 286          | 1358        | 696         | 25 (전부 fontWeight) | 666         | 187 (borderRadius 186 · gap 1) | 0          |

- `paddingX` · `height` · 컨트롤 `paddingY` 거절은 전부 오탐이다 (기본 모의 112 · 270 · 35, shadcn 37 · 40 · 20).
- 오탐은 늘 쓰이는 키, 기본 크기 자신에서 지운 경우 (루트도 같이 빠짐), 루트 값이 0인 경우에서 난다.
- 기본 182 type 중 66개는 V1 (교체 불가)이라 모의에서 빠졌다. width · maxWidth는 V1 type에만 있어 측정하지 않았다.
- `SIZE_LENGTH_KEYS` 밖의 크기 키: fontWeight (기본 54 · shadcn 28 — 놓침 43), indicator (중첩, 27 · 4), intrinsicHeight (4 · 0, layout 전용), thumbSize · indentPerLevel (4 · 0, Canvas 전용). `letterSpacing`은 생성기 (`CSSGenerator.ts:955`)에만 있다.
- 현행 shadcn Switch S에서 `fontSize`를 지우면 `validate.ts:392-405`가 `gap`의 `em` 기준 누락을 V10으로 거절한다. 이 문제는 CSS 생성 전에 발생한다. 수정 후의 대조 입력은 §2.6에 둔다.

**명시 0** (근사): 기본 표 521개 (height 388 · paddingX 32 · paddingY 32 · borderRadius 28 · gap 24 · borderWidth 17). V12 때문에 넣은 것은 0이다 (기본 표는 검증을 거치지 않는다 — `validate.ts:65`. ADR-345 커밋 4개가 더한 `key: 0,` 줄도 0). shadcn 67개 중 66개는 `derive` 복사, 1개 (Badge XS paddingY `px(0)`, `shadcn/rules.ts:133`)는 디자인 값이다. 실제로 갈림을 막는 0은 두 집합 모두 0개다.

**정규화 자리**:

- 교체 한 벌은 모두 hydrate를 거친다. 경로는 Builder 등록 (`register.ts:13` ← `apps/builder/src/builder/catalogRuntime/designSystem.ts:204` · `:223`), Preview (`catalogPreviewSession.ts:1071`), Publish (`apps/publish/src/App.tsx:235-243`)다.
- 기본 한 벌은 hydrate를 거치지 않는다 (`designSystem/spectrum2.ts:54` · `active.ts:13` · `rendering/scripts/generate-css.ts:52`). hydrate된 한 벌도 교체하지 않은 type은 원본 객체다 (`hydrate.ts:168-171`).
- hydrate는 검증을 먼저 돌린다 (`hydrate.ts:135`).
- → 기본 표와 교체 rule을 조립할 때 같은 순서로 정규화한다 (결정 2).

### 2.3 항목 2 — 기본 표 자체의 생략

기본 표 162 type (크기 + 생성 sheet)의 기본 크기가 아닌 블록 4,706칸을 대조했다. 대상은 조건부로 쓰이는 키 13개 (gap · columnGap · fontSize · lineHeight · fontWeight · borderWidth · minHeight · minWidth · iconSize · iconGap · borderRadius · maxWidth · width)다.

| 결과                              | 자리                                                                                                            | 뜻                                                                 |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| 기본 크기에 있는 키가 빠진 블록 1 | `Accordion` XL `fontSize` (`componentRulesTable.ts:7047-7051`, M = `text-sm` · L = `text-lg`)                   | DOM은 루트 `text-sm`, Canvas는 상속 — 지금 갈림 (사용자 결정 2)    |
| 빈 선언 `border-radius: ;` 5장    | SelectBoxGroup · SideNavItemLink · SideNavSection · SideNavHeader (루트) · LabeledValue (루트 + 크기 블록 전부) | 루트도 비어 있어 두 소비자 모두 값 없음 — 갈림 아님, 버려지는 선언 |
| 기본 크기 블록이 없는 type 1      | `CascaderList` (default size M 없음)                                                                            | 루트 블록에 크기 값 없음 — Phase 2에서 확인                        |

**모든 키로 다시 센 결과**: 조건부 키뿐 아니라 기본 크기 블록의 모든 키 (`height` · `paddingX` · `paddingY` · `letterSpacing` · `indicator` · `intrinsicHeight` · `thumbSize` · `indentPerLevel` 포함)를 세었다. 기본 크기에 있는 키가 빠진 블록은 기본 표 1건 (Accordion XL `fontSize`) · shadcn 교체 type (hydrate 뒤) 0건이다. 그래서 2-A (`{...sizes[default], ...sizes[size]}`)가 지금 데이터에서 바꾸는 자리는 Accordion XL 하나다. 생성 CSS에서는 XL 블록에 `font-size` 한 줄이 생긴다.

명령: `pnpm -F @composition/rendering exec tsx <probe>.mts`. probe는 `catalogCssInputs(SPECTRUM2.table).buildVirtualSpecs()`로 `defaultSize`를 얻고, 기본 크기가 아닌 블록에서 기본 크기에 있는 키가 빠졌는지 센다.

### 2.4 항목 3 — 파생 사본

| #   | 사본 (경로)                                                                                                                          | 검증 위치                                                                                                       | 원천과 식                                                                                                                                                             | type                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| A   | `partStateStyles["& .react-aria-<T>Button% .checkbox/.indicator"].background` · `.borderColor`, `["& .react-aria-<T>Button%"].color` | `stateConsumers.ts:22-66` (`stateMirrorIssues`), `:226-235` → `conditionConsumers.ts:227` · `:240` · `:275-280` | 모든 variant의 `variants[v].paint.backgroundColor/borderColor/color`와 `JSON.stringify` 같음 (variant끼리도 같아야 정의됨)                                            | Checkbox · Radio · Switch |
| B   | `structure.stateStyles["--catalog-button-border-width"]`                                                                             | `stateConsumers.ts:239-240`                                                                                     | 같은 route의 `stateStyles.borderWidth` 잎과 `===`. `borderWidth`에만 있는 `forcedColors.isPicker` 가지는 의도된 차이 (`componentRulesTable.ts:3546-3557`)             | Button · LinkButton       |
| C   | `stateStyles.borderRadius.fieldButton.*` · `stateStyles.borderWidth.fieldButton.*`                                                   | `stateConsumers.ts:241-257`                                                                                     | `containerVariants["field-button"][k].styles["border-radius"]` (문자열 `===`) · `border-width` (`parseFloat` 같음)                                                    | Button · LinkButton       |
| D   | `stateStyles.paddingTop` · `paddingBottom`의 `default`와 `size.<S>`                                                                  | `stateConsumers.ts:258-283`                                                                                     | `calc((var(minHeight) - var(fontSize) * var(lineHeight) - 2 * var(--catalog-button-border-width)) / 2)`. 크기 토큰이 `{`로 시작하지 않으면 검사를 건너뜀 (`:272-277`) | Button · LinkButton       |
| D′  | (면제)                                                                                                                               | `conditionConsumers.ts:221-226`                                                                                 | 교체 rule에 padding route가 없으면 통과                                                                                                                               | Button · LinkButton       |

**개수** (스크래치 vitest가 실제 표의 state 잎마다 `stateDerivedValueMatches` · `stateMirrorIssues`를 호출 — 두 표 모두 어긋나는 잎 0):

| 사본                  | 기본 표 잎                                                     | 기본 표 작성 지점                                                                                                                              | shadcn                                         |
| --------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| A bg / border / color | 38 / 30 / 15 (Checkbox 27·11·5 · Radio 1·13·5 · Switch 10·6·5) | 공유 상수 `CHECKBOX_BOX_STATE` L577 · `RADIO_RING_STATE` L388 · `SWITCH_TRACK_STATE` L399 · `TOGGLE_LABEL` L333. part와 variant가 같은 JS 객체 | Switch 10 / 6 / 5 (JSON 사본 — 같은 객체 아님) |
| B                     | 30 (15 × 2)                                                    | `BUTTON_BORDER_WIDTH` L1036 → L3557                                                                                                            | Button 15 (`rules.ts:79`)                      |
| C radius / width      | 22 / 22 (11 × 2) · `containerVariants` 블록 11 × 2             | `FIELD_BUTTON_CORNER_STATE` L201 → L3533 · `FIELD_BUTTON_CORNER_VARIANTS` L193 → L3524                                                         | Button 11 / 11 · 블록 11                       |
| D Top / Bottom        | 12 / 12 (6 × 2, Top과 Bottom이 같은 객체)                      | `BUTTON_PADDING_BLOCK` L1110 → L3561-3562                                                                                                      | Button 6 / 6 (`rules.ts:57-73`)                |

LinkButton은 Button을 spread한 것이다 (`componentRulesTable.ts:17652`). 작성 지점은 1곳이고 type은 2개다.

**누가 읽는가**:

| 사본 | CSS                                                                                                                                                                                          | Canvas                                                                                                                                                                    | 3-A의 파생 자리                                                                                                                                                                                                  |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A    | 부품 트리: `cssInputs.ts:437-470` `stateStylesCssFor`. toggle variant의 bg/border는 생성하지 않음 (`cssInputs.ts:321-331` · `CSSGenerator.ts:592-606`)                                       | variant paint만 (`rulePaint.ts:387` `resolveCatalogPaint`). 부품 트리는 outline (`:563-564`)과 `--checkmark-color` · Switch thumb (`:436-452`)만                          | CSS 입력 단계에서 부품 트리를 variant paint로 만든다. 부품 객체의 키 순서 보존 (`borderColor` · `background` · `outline` …)                                                                                      |
| B    | `stateStylesCssFor`가 변수 블록 (`generated/Button.css:4060-4108`). D의 calc만 이 변수를 읽음                                                                                                | 0 (`codeCatalogLibrary.ts:469-484` `boxAt`이 `stateStyles.borderWidth`를 평가)                                                                                            | `borderWidth` 트리에서 `forcedColors` 가지를 뺀다. `stateStyles` 키 순서상 `borderStyle`과 `forcedColorAdjust` 사이                                                                                              |
| C    | state 트리만 (`Button.css:3922…` radius · `3982…` width). top-level `containerVariants`는 CSS로 나가지 않음 (`cssInputs.ts:287-289` · `CSSGenerator.ts:1239`)                                | `codeCatalogLibrary.ts:494-520`. `rulePaint.ts:80-140`은 화이트리스트에 `border-width`가 없고 `fieldButton`은 derivedProps (`presence.ts:3510-3546`) — 발동 여부 미확인   | `containerVariants` → `fieldButton` 값 조건 트리. 키 위치는 `stateStyles`의 첫 두 키                                                                                                                             |
| D    | state padding 블록 (`Button.css:4240-4270`). size 블록도 `controlPaddingBlock` (`CSSGenerator.ts:855-864`)이 `- 2 * var(--border-width-none)`로 padding을 냄 (`Button.css:36` · `3858-3910`) | 0. `codeCatalogLibrary.ts:469-484`가 조합마다 `s2ControlPaddingY({...size, borderWidth})`. 기본 상자는 `resolveCatalogRuleCanvasBox.ts:229` · `codeCatalogLibrary.ts:334` | 식 하나를 helper로 두고, 테두리 항은 `borderWidth` 조건 트리 (CSS에서는 변수 B)를 읽는다. **상태 블록을 빼면 크기 블록 식이 살아나 outline (2px) Button이 2px씩 어긋난다** — 상태 블록은 같은 바이트로 계속 낸다 |

**바이트 게이트**: `designSystem/__tests__/adr345Css.test.ts:78` 「makes the default set's generated sheets byte for byte as the files」. 단독 실행은 `pnpm -F @composition/shared exec vitest run src/catalog/designSystem/__tests__/adr345Css.test.ts -t "byte for byte"`이고 1 passed였다. shadcn용 바이트 게이트는 찾지 못했다.

### 2.5 설계 리뷰 round 1에서 확인한 사실 (2026-12-16)

[리뷰 기록](../reviews/348.md) round 1 (codex)의 HIGH 6건을 실행자가 코드로 다시 확인했다. HEAD `144662b278`.

| id  | 사실                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 반영                                                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| h1  | 짝 추출이 `{color.*}` 토큰만 읽는다 (`contrastPairs.ts:88` `TOKEN` · `:120-126` — `!fg`면 건너뜀). `COLOR_LITERAL` (`validate.ts:184-185`)은 함수형 색만 막아 `transparent` · `currentColor` · 이름 색이 통과한다. 기본 표의 비토큰 `paint.color` 잎은 `forcedColors` 가지의 시스템 색 4종 (Button 가족 4 type)뿐이다 (스크래치 tsx).                                                                                                                      | 결정 1 전경 계약 · Phase 1 단계 5 · G1                      |
| h2  | 길이 참조는 블록 객체를 키로 한 WeakMap이다 (`rendering/src/tokens/ruleLength.ts:198-212` `LENGTH_REFS`). 새 객체로 spread하면 참조와 getter를 잃는다.                                                                                                                                                                                                                                                                                                     | 2-A 방식을 표 단계 in-place 채우기로                        |
| h3  | V10은 블록 하나의 `minHeight` · `fontSize` · `lineHeight`로 컨트롤 모양을 판정한다 (`validate.ts:449-462`).                                                                                                                                                                                                                                                                                                                                                | 채운 블록으로 V10 · V11 판정                                |
| h4  | 크기 블록을 직접 읽는 production 파일이 약 20개다 (`rg '\.sizes\??\.?\['` — `document/rulePartRules.ts` 10 · `document/ruleDefinition.ts` 6 · `document/manualBoxRules.ts` 6 · `components/StatusLight.tsx` 5 · `runtime/compositionRoot.ts` 4 · `document/codeCatalogLibrary.ts` 4 …). StatusLight DOM은 `indicator` 객체의 길이 참조를 (`StatusLight.tsx:104-112`), Canvas 폭 계산은 `indicator.dotSize`를 (`compositionRoot.ts:1780-1787`) 직접 읽는다. | reader 함수안 기각 · 표 단계 채우기 (중첩 `indicator` 포함) |
| h5  | shadcn 한 벌은 교체하지 않은 rule을 기본 표와 공유한다 (`hydrate.ts:162-165`). 공통 생성기 변경은 두 한 벌에 같은 diff를 낸다.                                                                                                                                                                                                                                                                                                                             | G0 · G2 · G3 기준 갱신 순서                                 |
| h6  | Canvas `boxAt`은 `{fieldButton, size}` 조합마다 `stateStyles.borderWidth`를 평가하고, 그 규칙이 `containerVariants` 규칙 뒤에 등록된다 (`codeCatalogLibrary.ts:469-527`). fieldButton 가지를 지우면 기본 테두리가 0을 덮는다.                                                                                                                                                                                                                              | 사본 파생을 표 단계로 (CSS · Canvas 같은 트리)              |

### 2.6 Round 2 반례와 판정 기준

- **상대 길이**. shadcn Switch S에서 `fontSize`만 삭제하면 현재 V10과 V12가 발생한다. S의 `gap`을 복원해 `defineRuleLengthForms`에 직접 넣으면 예외가 나고 M의 `{typography.text-sm}`을 기준으로 제공하면 성공한다. `register.ts:13`은 hydrate가 반환한 결과를 받으므로 이 단계에서 예외가 나면 거절 사유를 돌려줄 수 없다.
- **사본 재유입**. `authoring.ts:15,44-55`는 실행형을 JSON 복사한다. Button에서 sizes만 shadcn으로 교체해도 B · C · D가 남고 V7 지적은 0이다. `validate.ts:129-169`가 같은 표에서 허용 목록을 만들고 `:366`은 조건 트리를 별도로 순회한다. 신규 저작과 외부 입력 모두 같은 경로 정의가 필요하다.

### 2.7 미확인

- 브라우저 렌더 (모든 판정이 생성 CSS 텍스트와 resolver 반환값).
- fontSize · lineHeight · fontWeight의 Canvas 상속값과 DOM 루트 값의 수치 대조.
- width · maxWidth · indicator · intrinsicHeight · thumbSize · indentPerLevel 삭제 영향. V1 type 66개.
- MeterFill · ProgressBar* · SliderFill · SliderThumb · Image · StatusLight의 `color` 글자 소비처.
- `rulePaint` `catalogContainerVariantPaint`가 `fieldButton`에서 발동하는지.
- Button Canvas padding이 기본 상자와 library 조건 규칙 중 어느 쪽으로 최종 결정되는지.

## 3. Phase

### Phase 0 — 기준선 (동작 변경 0) — **닫힘 2026-12-16 (§6)**

1. shadcn 생성 CSS 바이트 게이트를 만든다. `designSystemGeneratedSheets(hydrate(SHADCN))`의 결과를 커밋된 fixture와 비교한다. fixture는 생성 명령으로만 갱신한다.
2. 원복 RED: 한 줄을 바꾼 출력을 게이트가 막는지 확인한다.
3. §2의 표를 그 시점 HEAD에서 다시 잰다. 숫자가 다르면 이 문서를 먼저 고친다.
4. §2.7의 소비처 미확인 type의 `color` 글자 소비자를 확인해 Phase 1의 `none` 목록을 정한다.

### Phase 1 — 글자 대비 면 (항목 1) — **닫힘 2026-12-16 (§6)**

1. 새 rule 필드가 rule 키를 열거하는 게이트에 걸리는지 먼저 확인한다: `CSSGenerator.containerStyles.test.ts` (모든 rule의 키) · `__tests__/componentRulesTable.static.test.ts` · `d3S2Alignment.static.test.ts` · `validate.ts` `ruleShape` (V7).
2. `types/catalog-style.types.ts`에 rule의 대비 면 선언을 더한다. 자리 후보는 `structure` 밖 최상위 필드다. `structure`가 없는 SliderThumb · Image도 선언해야 하므로 `structure.composition`은 쓰지 않는다.
3. 기본 표 12 type에 선언을 둔다 (§2.1 표의 마지막 열).
4. `validate.ts`에서 이 선언을 잠근다 (한 벌의 값 ≠ 기본 값이면 거절). 지금 V6 (`:695`)는 `structure.*` 키만 잠그므로 최상위 필드용 잠금 경로를 더한다.
5. `contrastPairs.ts` `ruleContrastPairs`가 선언을 읽는다.
   - `container`: `color` 잎 × `CONTAINER_LAYERS`
   - `none`: 짝 없음
   - 없음: 지금 동작
6. 전경 계약: `own` · `container` 면의 활성 글자 전경 잎 (disabled · `forcedColors` 가지 제외)이 `{color.*}` 토큰이 아니면 V5로 거절한다. 판정은 짝 추출과 같은 조건 조합 (`collect` · `combos`)을 쓴다.
7. `TEXTLESS_FACE_TYPES`를 지운다. 짝 키가 바뀌므로 `defaultPairKeys`와 `hydrate.ts`의 교체 rule 짝 생성이 같은 함수를 지나는지 확인한다.
8. 정적 검사: `none` type의 `color`를 글자로 읽는 소비자 0.
9. 회귀:
   - 반증 입력 셋 거절 (라벨 `neutral-subtle` · `transparent` · 이름 색 `gray`, 원복 RED).
   - 기본 표 · shadcn 비토큰 전경 거절 0.
   - 내장 두 한 벌 실패 0.
   - hub 규칙 테스트에 `neutral-content-hover` · adaptive-v1 추가.
   - `adr345RuleReadGate` 허용 목록 갱신.
10. 사용자 결정 3을 확인한다.

### Phase 2 — 크기 키 생략 (항목 2)

1. 기본 표 (`generated/componentRulesTable.ts:17808`)와 교체 rule (`designSystem/hydrate.ts:159`, restore 뒤 freeze 전)에 같은 처리 순서를 적용한다. `rendering/src/tokens/ruleLength.ts`에서 다음 단계를 구분한다.
   - **기준 조회**. 원래 명시한 키와 각 누락 키의 원천 블록을 먼저 구분한다. 같은 rule의 기본 크기(`defaultSize` 미지정 시 M)만 조회한다. 0도 명시값이다. 명시한 식은 `ruleLengthRef`에 유효 기준을 제공한다. `em`은 fontSize, `ofHeight`는 height · minHeight, `center`는 식의 명시 인자 우선 후 기존 높이 · 줄 높이 선택 순서를 따른다. 식 자체를 기준 조회 중 평가하지 않는다.
   - **변환**. `defineRuleLengthForms`는 원래 명시된 식만 그 블록의 유효 기준으로 한 번 변환한다. 기본 크기의 식은 기본 크기에서 변환한다. 변환 도중 생긴 숫자 getter를 기준 토큰으로 사용하지 않는다.
   - **승계**. 모든 원천 식 변환이 끝나면 빠진 키만 같은 블록 객체에 열거 가능한 getter로 연결한다. 기본 크기에 식이 있으면 그 결과를 읽는다. 자식의 다른 fontSize로 상속 식을 재계산하지 않는다.
   - 기본 크기 블록의 길이 참조 (`LENGTH_REFS`)에서 채운 키의 항목을 그 블록의 참조에 합친다. 명시한 키의 참조는 그대로 둔다.
   - 중첩 객체 (`indicator`)는 통째로 빠지면 기본 크기의 객체를 읽고, 일부만 있으면 같은 규칙으로 안을 채운다.
   - 공유 블록 (예: LinkButton ← Button spread): 같은 키를 다른 원천으로 다시 채우려 하면 throw 한다.
   - 생략이 없는 블록은 추가 작업을 건너뛴다. 채운 키를 원래 명시한 키와 구분해 `authoring.ts:22-40`의 getter 순회에서 제외한다. Accordion XL의 상속 fontSize는 저작한 상대 길이가 아니다.
2. 저장형 JSON은 수정하지 않는다. 구조와 `$length` 문법 확인 후 `validate.ts:392-405`의 식 검사에도 위 기준 조회를 적용한다. 상속 뒤에도 기준이 없으면 해당 식 경로에서 V10을 반환하고 restore에 진입하지 않는다. `center` padding의 형태와 음수 여부(V10 · V11)는 유효 블록에서 판정한다. hydrate의 `stateControlPadding`도 승계 뒤 같은 판정을 쓴다. 상속 getter는 중앙 정렬 getter를 정의할 때 교체할 수 있어야 한다.
3. 생성기가 빈 값 선언을 쓰지 않게 한다 (`CSSGenerator.ts:929-935`). `pnpm generate:css`로 다시 만든다. 바뀐 것이 Accordion XL `font-size` 한 줄과 빈 `border-radius` 줄 5장뿐인지 diff로 확인한다.
4. 지우는 것: 검증기 V12 두 가지 · `SIZE_LENGTH_KEYS` · 낡은 주석 (`validate.ts:414-419`).
5. 남기는 것: `outputChecks.ts`의 throw 가드. 생성기 V12 (`outputChecks.ts:136-157`)는 2-A 뒤 늘 비어야 하므로 「생략 = 기본 크기 값」을 확인하는 assert로 바꾸거나 지운다. 실행할 때 판단해 기록한다.
6. 회귀:
   - 키 하나씩 삭제 행렬 (§2.2)을 테스트로 고정한다. 모든 행에서 DOM 값 = Canvas 값.
   - Canvas 값 변경 목록 = Accordion XL (사전 목록).
   - 길이 식 보존: 기본 Button S에서 키 하나를 지운 입력에서 채운 뒤 `ruleSizeLengthRefs` · 터치 분기 · getter가 남는다 (리뷰 h2 입력).
   - V10 · V11: `S.paddingY = "center"` + S fontSize 생략 (M에 있음)은 받고, 모든 크기에서 생략하면 거절한다 (리뷰 h3 입력).
   - 직접 reader: StatusLight XL `indicator` 생략에서 DOM 점 크기 (`StatusLight.tsx`)와 Canvas 라벨 앞 폭 (`compositionRoot.ts` `catalogStatusLightLead`)이 M 값 12를 쓴다 (리뷰 h4 입력).
   - 생성 CSS: 두 내장 한 벌의 diff가 같은 6장이다. 이 출력으로 기본 · shadcn 바이트 기준을 함께 갱신한다 (Phase 3 기준).
   - shadcn Switch S의 fontSize만 삭제하고 S.gap의 `em`을 유지한다. 새 id로 등록 성공, S.gap의 길이 참조가 M의 text-sm과 S의 비율을 사용하고 CSS 생성까지 성공해야 한다. S와 M 양쪽에서 fontSize를 지우면 S.gap에 V10이 포함되고 예외나 등록이 없어야 한다.
   - 반대로 S.gap만 삭제하고 S.fontSize를 유지하면 M.gap의 변환된 참조와 같아야 한다. 명시한 0은 해당 참조를 승계하지 않는다. `ofHeight`와 `center`도 기준 상속 성공과 필수 기준 부재를 나누어 검사한다. CSS 생성기 자체의 예외는 별도 출력 검사로 거절한다.
7. 사용자 결정 2 (Accordion XL)를 확인한다. live cross-check: Accordion XL Canvas · Preview.

### Phase 3 — 파생 사본 (항목 3)

1. §2.4의 A ~ D를 type · 부품 선택자 · 경로 단위로 한 곳에 정의한다. A는 해당 toggle 부품의 칠만, B · C · D는 Button과 LinkButton의 해당 경로만 대상으로 한다. 다른 type의 동명 키와 형제 속성은 보존한다.
   - `authoring.ts`의 `derive`와 `unpatchedLengthForms`는 실행형에서 사본과 상속으로 추가된 키를 제외한 저작형을 사용한다. 복사 전에 경로를 거르고 명시한 길이 식의 getter 검사는 보존한다. 편집 콜백이 다시 삽입한 사본은 V7의 검사 대상이다.
   - `validate.ts`의 `ruleShape`와 기준 rule 대조도 저작형을 사용한다. 외부 JSON은 제거 없이 원문을 검사한다. `walkTree` 위임 전에 C의 두 fieldButton 가지까지 검사하고, 값이 원천과 같아도 V7에 정확한 경로를 남긴다. 이 검사는 사용자 결정 1의 권장안을 전제로 한다.
   - 중앙 정렬 helper를 `rendering/src/renderers/utils/controlPadding.ts` 근처에 둔다. 실행형 조립 시 CSS 식을 만들고 Canvas `boxAt`은 같은 입력으로 숫자를 구한다.
2. 표를 만드는 지점 (Phase 2의 채우기 뒤)이 사본 A ~ D를 원천에서 만들어 실행형 rule에 둔다 (§2.4 마지막 열의 키 순서 · 위치 — 순서를 지키려면 `stateStyles` · 부품 객체를 순서대로 다시 만든다). CSS 입력 (`cssInputs.ts` `stateStylesCssFor`)과 Canvas (`codeCatalogLibrary.ts` `boxAt` · fieldButton 규칙 · `runtime/libraryVisual.ts:356-366`)는 바꾸지 않고 그 트리를 읽는다.
3. 기본 표와 `shadcn/rules.ts`에서 사본 키를 지운다.
   - A: `partStateStyles`의 bg · borderColor · color 칸
   - B: `--catalog-button-border-width`
   - C: `fieldButton` 가지. 실행형에서는 C의 두께를 먼저 합친 후 B를 파생해 같은 조건을 포함한다.
   - D: `paddingTop` · `paddingBottom`
   - 공유 상수가 다른 곳에서 쓰이지 않으면 함께 정리한다 (`ListBox` `inPopover`는 `FIELD_BUTTON_CORNERS`를 계속 쓴다 — L9430).
4. 검증기에서 지운다: `stateMirrorIssues` · `stateDerivedValueMatches` · `togglePaintSources` · Button padding 예외. toggle variant 칠끼리 같음은 원천 V3로 둔다.
5. 회귀:
   - `generate:css`를 다시 돌리지 않고 기본 · shadcn 바이트 게이트 통과.
   - shadcn Button과 Switch를 `derive`로 만들어 A ~ D가 없고 등록 및 CSS 생성이 성공하는지 확인한다. 여기에 각 사본을 한 번에 한 경로씩 복원하면 해당 경로로 V7 거절해야 한다. C의 radius와 width는 따로 넣는다. 다른 type의 원래 padding과 toggle 부품의 무관한 속성은 유지한다.
   - 기본과 필드의 테두리 두께가 다른 교체 rule (예: `borderWidth.default` 1px · `containerVariants["field-button"]` 0)에서 `{fieldButton: M, size: M}` 조합의 CSS 값과 Canvas `boxAt` 값 (테두리 · 중앙 정렬 padding)이 같다 (리뷰 h6 입력).
6. live cross-check: outline Button padding · toggle 라벨 · indicator (Canvas · Preview).

## 4. 파일 변경 (예상)

| 파일                                                                                                                                                                           | Phase | 변경                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :---: | ---------------------------------------------------------------- |
| `designSystem/__tests__/adr345Css.test.ts` (또는 새 테스트)                                                                                                                    |   0   | shadcn 바이트 게이트                                             |
| `types/catalog-style.types.ts`                                                                                                                                                 | 1 · 3 | 대비 면 선언 추가 · 사본 키 타입 정리                            |
| `generated/componentRulesTable.ts`                                                                                                                                             | 1 · 3 | 12 type 선언 · 사본 키 삭제                                      |
| `designSystem/contrastPairs.ts`                                                                                                                                                |   1   | 짝 모델이 선언을 읽음 · 이름 목록 삭제                           |
| `designSystem/validate.ts`                                                                                                                                                     | 1 ~ 3 | V6 잠금 · V10 기준 조회 · V12 생략 검사 삭제 · V7 사본 경로 거절 |
| `designSystem/hydrate.ts`                                                                                                                                                      |   1   | 교체 rule 짝 생성 경로 확인                                      |
| `rendering/src/tokens/ruleLength.ts`                                                                                                                                           |   2   | 기준 조회 · 명시 식 변환 · 참조 승계                             |
| `designSystem/authoring.ts` · catalog 공통 파생 모듈                                                                                                                           | 2 · 3 | 상속 키 식별 · 저작형 경로 필터 · 실행형 사본 조립               |
| `generated/componentRulesTable.ts:17808` · `designSystem/hydrate.ts:159`                                                                                                       | 2 · 3 | 채우기 · 파생 호출 (기본 표 · 교체 rule)                         |
| `designSystem/cssInputs.ts`                                                                                                                                                    | 2 · 3 | 실행형 크기와 상태 트리 소비 확인                                |
| `rendering/src/renderers/CSSGenerator.ts`                                                                                                                                      |   2   | 빈 값 선언 삭제                                                  |
| `rendering/src/renderers/utils/controlPadding.ts`                                                                                                                              |   3   | padding 식 helper                                                |
| `designSystem/outputChecks.ts`                                                                                                                                                 |   2   | 생성기 V12 정리 · throw 가드 유지                                |
| `designSystem/stateConsumers.ts` · `designSystem/conditionConsumers.ts`                                                                                                        |   3   | 사본 대조 삭제                                                   |
| `designSystem/shadcn/rules.ts`                                                                                                                                                 |   3   | 사본 키 삭제                                                     |
| `__tests__/componentRulesTable.static.test.ts` (`:432`) · `designSystem/__tests__/adr345Css.test.ts` (`:134` · `:169`) · `designSystem/__tests__/adr345StateConsumers.test.ts` | 2 · 3 | 사본 · 크기 생략 기대값 갱신                                     |
| `components/styles/generated/*.css`                                                                                                                                            |   2   | 빈 `border-radius` 줄 5장 (생성 명령으로만)                      |
| `__tests__/adr345RuleReadGate.static.test.ts`                                                                                                                                  | 1 · 2 | 허용 목록 갱신                                                   |
| `.claude/skills/design-system/` 절차 문서                                                                                                                                      |   3   | 사본 키 · 크기 0 · 라벨 대비 안내 갱신                           |

## 5. 게이트의 측정 조건

| 질문                | 답                                                                                                                                                                                                              |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1 측정 대상의 출처 | 실제 기본 표 (사람이 쓴 D3 정본)와 내장 shadcn 한 벌이다. 키 하나씩 삭제 모의와 반증 한 벌은 합성이고, 분포 (몇 % 오탐)는 인용하지 않는다. 「놓침 0 · 오탐 존재」 같은 존재 판정에만 쓴다.                      |
| Q2 불리한 경우      | Switch S와 M의 기준 키 삭제 조합, 라벨 대비 1.14, outline Button 2px, fieldButton 0px, 사본 경로별 재삽입을 측정한다.                                                                                           |
| Q3 대조군           | Phase마다 변경 전 HEAD의 생성 CSS 바이트 · Canvas resolver 반환값을 기준으로 둔다. 대비는 Button `color` 변경 (V5가 거절하는 경로)이 대조군이다.                                                                |
| Q4 소비 경로        | 기본 표와 교체 rule은 같은 기준 조회 → 길이 변환 → 참조 승계 → 사본 파생 순서로 조립한다. 교체 입력은 validate → hydrate → 등록 → 활성화까지 확인한다.                                                          |
| Q5 oracle 독립성    | 바이트 게이트의 기준은 변경 전 커밋된 생성 CSS다 (변경 뒤 재생성하지 않는다). Canvas ↔ DOM 동일성은 resolver 값만으로 판정하지 않고, Accordion XL · outline Button · toggle 라벨은 live cross-check로 확인한다. |

측정 조건: Node (vitest · tsx), 작업 트리 clean, HEAD 기록. live는 `pnpm dev`의 Builder, Chrome, DPR · 테마 (light · dark)를 기록한다.

## 6. 기록

### Phase 0 — 닫힘 (2026-12-16)

- **G0 shadcn 바이트 게이트**: `packages/shared/src/catalog/designSystem/__tests__/adr348ShadcnSheets.test.ts`. 내장 shadcn 한 벌을 Builder 등록과 같은 `hydrateDesignSystem(SHADCN_DESIGN_SYSTEM)`으로 만들고 (theme maps 미설치 · 활성 한 벌 기본 — 기본 게이트와 같은 조건, `afterEach`에서 복원) 생성 sheet 154장을 대조한다.
  - 기본 generated 파일과 다른 sheet = 9장 (Badge · Button · Card · Input · Switch · Tab · TabList · ActionButton · ToggleButton, 240,569 B). 이 9장이 `__tests__/fixtures/shadcn-sheets/<name>.css` fixture다. 목록도 고정한다.
  - 나머지 145장은 기본 generated 파일과 byte 동일이어야 한다. 그래서 공통 생성기 변경의 diff는 두 게이트에 같은 장으로 나타난다 (G2 「같은 6장」).
  - fixture는 `.prettierignore`에 두어 포맷이 바이트를 바꾸지 않는다.
  - **갱신 명령**: `pnpm update:shadcn-sheets` (`ADR348_UPDATE_SHADCN_SHEETS=1` — 이 테스트만 fixture를 쓴다). Phase 2 (같은 6장 diff)에서만 쓰고 Phase 3은 쓰지 않는다.
  - **원복 RED**: fixture `Switch.css`의 `padding:` 한 곳을 바꾸면 FAIL (`Switch: expected … to be …`), fixture 파일 하나를 빼면 FAIL (장 목록 불일치). 복원 스크립트는 `cmp`로 바이트 복원을 확인했고 (`RESTORED_OK`) 복원 뒤 PASS다. (첫 변이는 BSD `sed`의 `0,/re/` 주소가 적용되지 않아 무변이로 PASS했다 — 변이 적용 여부를 `cmp`로 확인하고 python으로 다시 했다.)
- **§2 재측정**: 측정 HEAD `144662b278` 이후 `33cc3932f9`까지 `git diff --stat -- packages apps`는 20 파일이고 모두 ADR-347 (데이터 · 집계 · 키 단위) 작업이다. `designSystem/` · `generated/componentRulesTable.ts` · `rendering/` · `components/styles/` 변경은 0이므로 §2의 숫자는 그대로 유효하다 (`compositionRoot.ts`의 행 번호만 밀렸을 수 있다). 실측 probe 폴더는 재측정하지 않았다.
- **`none` 목록**: §2.1 표 아래 「Phase 0 확정」 — leaf (`DOM_LEAF_TYPES`)만 `none`.
- 동작 변경 0 (테스트 · fixture · 포맷 제외 · 스크립트 한 줄) — changelog 면제, live 생략 ([review-loop-closure §3](../../../.claude/rules/review-loop-closure.md)).

### Phase 1 — 닫힘 (2026-12-16)

- **선언**: `ComponentRule.contrastFace?: "own" | "container" | "none"` (`types/catalog-style.types.ts`, 최상위 — `structure`가 없는 SliderThumb · Separator도 선언해야 해서). 기본 표 (`generated/componentRulesTable.ts`) 9 type: `container` 4 · `none` 5. 나머지 (ProgressBarTrack · Image · Skeleton 포함)는 선언 없음 = `own`. Phase 0 확정대로 `none`은 `DOM_LEAF_TYPES`에 든 type만이고, 이 포함 관계를 테스트가 대조한다.
- **짝 모델** (`designSystem/contrastPairs.ts`): `ruleContrastPairs`가 선언을 읽는다 — `container`는 `variants[v].paint.color` × `CONTAINER_LAYERS`, `none`은 짝 없음. 이름 목록 `TEXTLESS_FACE_TYPES` 삭제 (소스 대조 테스트). hydrate (`hydrate.ts:180`) · `defaultPairKeys`는 같은 함수를 지나므로 수정 없음. 새 기본 짝은 `defaultPairKeys`에 들어가 한 벌이 다시 재지 않는다 — 그 대신 기본 표 라벨 짝 전수를 `contrastPairIssues` (`contrastChecks.ts` — `designSystemContrastIssues`에서 「known 제외」를 뺀 판정 함수)로 모든 색 모델 팔레트에서 잰다 (G1, 실패 0). 이것이 hub 규칙 테스트의 `neutral-content-hover` · adaptive-v1 공백을 닫는다 (`adr302HubRules`는 그대로).
- **잠금** (`validate.ts` `checkD1D2`): 선언 있는 type 은 값이 같아야 하고 (빠뜨려도 V6), 선언 없는 type 이 `none` · `container`를 더해도 V6.
- **전경 계약** (`validate.ts` `checkForeground` → `contrastPairs.ts` `ruleForegroundIssues`): 활성 조건 (disabled · `staticColor` · `forcedColors` 제외 — 짝과 같은 `collect`/`combos`)의 글자 색이 `{color.*}`가 아니면 V5 (`rules.<type>.variants.<variant>.paint.color`). 기본 표 전 type · shadcn 교체 type은 0건이다.
- **G1 테스트**: `designSystem/__tests__/adr348ContrastFace.test.ts` 9건. 반증 한 벌 셋 — 라벨 `neutral-subtle` (hydrate 통과 · V5 대비 거절 · 이 입력은 HEAD에서 이슈 0이었다), 라벨 `transparent` · `gray` · `currentColor` (V5 거절). 대조군: LinkButton 글자/바탕 짝 (`own`) 거절 유지.
- **원복 RED** (`contrastPairs.ts` · `validate.ts` 변이 후 `cmp`로 복원 확인): A 선언 무시 (`face` 고정 `own`) → 짝 2건 FAIL, B 전경 검사 호출 삭제 → 1건 FAIL, C V6 잠금 삭제 → 1건 FAIL. 복원 뒤 9/9 PASS.
- **사용자 결정 3**: 권장안 (라벨 대비 미달인 저장된 한 벌은 V5와 같이 거절, 경고로 낮추지 않음 — 345 Decision 6과 같은 기준)을 적용했다. 345의 기준을 넓히는 것뿐이라 사용자 확인 없이 진행했고, 뒤집을 일이 생기면 이 기록으로 돌아온다.
- **검증**: `pnpm run test:design-system` 24 files / 213 + builder 6 files / 108 통과 · rendering 3,255 · shared `type-check` 통과. shared `src/catalog` 전체에서 4건 실패 (`adr344HelperDefinitions` 2 · `adr332DialogParts.static` 1 · `adr336ScheduleBaseline` 1)는 수정한 5개 파일을 HEAD 판으로 되돌려도 같은 4건이 실패해 이번 변경과 무관하다.
- **관찰 (범위 밖)**: 기본 표에 이미 있는 짝 `white on neutral-subdued` (InlineAlert)가 ADR-302 red/slate dark 등 180/360 팔레트에서 4.5 미만이다. 이번 변경이 만든 것이 아니라 (기존 `own` 짝) `adr302HubRules` 쪽 부채로 남는다.
- live: 생략 — 검증기 (사용자 입력 거절) 변경이고 렌더 결과는 바뀌지 않는다 (생성 CSS · shadcn 바이트 게이트 통과).

### Phase 2 — 닫힘 (2026-12-16 · live 확인 포함)

- **채우기** (`rendering/src/tokens/ruleLength.ts` `defineRuleLengthForms` — 기본 표 `componentRulesTable.ts` 끝과 `hydrate.ts` 가 같은 함수를 부른다): 기본 크기 (`defaultSize ?? "M"`) 블록의 식 변환 → 다른 크기 식은 자기 블록 + 기본 크기의 기준 키 네 개 (`height` · `minHeight` · `fontSize` · `lineHeight`) 로 변환 → 빠진 키를 같은 블록 객체에 열거 가능한 getter 로 채우고 기본 크기의 길이 참조를 승계 (`isFilledSizeKey`). 명시한 값 (0 포함)은 그 블록의 것이다. 중첩 부품 블록 (`indicator`)은 통째로 빠지면 기본의 것, 일부만 있으면 안을 같은 규칙으로 채운다. 같은 블록을 서로 다른 기본 크기의 두 rule이 공유하고 같은 키가 빠지면 throw.
- **`paddingY` (advisor 지적 반영)**: 채운 `paddingY`는 `hydrate.ts` `stateControlPadding`이 기본 크기를 먼저 처리한 뒤 기본 크기의 선택을 이어받는다 — 기본 크기가 `center`면 그 크기 자신의 높이 기준 중앙 정렬 (자기 블록이 컨트롤 모양일 때), 아니면 기본 크기의 숫자. 이전 구현은 목록에서 기본 크기보다 뒤인 크기가 기본 크기의 숫자 7을 `explicit`으로 받아 앞 크기 (자기 높이로 중앙 정렬 2 · 3)와 갈렸다. 검증기는 상속한 `center`를 유효 블록에서 V11로 판정한다 (V10은 자기 모양이 컨트롤이 아니면 판정하지 않고 숫자로 떨어진다).
- **검증기** (`validate.ts`): V12 `checkSizeOmissions` · `SIZE_LENGTH_KEYS` · 컨트롤 `paddingY` 가지 삭제. `checkSizeLengthBases`가 상대 길이의 기준 토큰을 자기 블록 → 기본 크기 순으로 조회해 둘 다 없으면 V10 (restore에 진입하지 않아 `defineRuleLengthForms`가 던지지 않는다). `authoring.ts`의 `lengthFormPaths`는 채운 키를 얼린 길이로 보지 않는다.
- **생성기**: `CSSGenerator.ts`가 빈 `border-radius: ;`를 쓰지 않는다. `outputChecks.ts` 생성기 쪽 V12 (「한 크기에서 쓰는 속성은 모든 크기에서」)는 **기본 크기를 건너뛴다** — 기본 크기에서 지운 키는 어느 소비자에도 값이 없어 (루트가 곧 기본 크기) 가릴 값이 없다. 키 하나씩 삭제 행렬에서 이 가지가 기본 크기 행 38건을 오탐으로 거절했다. 나머지 크기에는 유지 (채운 뒤에도 쓰이는 속성이 빠지는 입력을 막는 가드). throw 가드는 그대로.
- **기본 표**: 채운 키 0건 — Accordion XL이 `fontSize: "{typography.text-xl}"`를 직접 쓴다 (사용자 결정 2, 2026-12-16: S2 Disclosure 제목 XL = `title-xl` · Disclosure rule XL = `text-xl` · 비어 있던 때 DOM은 M의 `text-sm`을 상속). 기본 한 벌에서 값이 바뀌는 자리는 이 한 곳이고 DOM · Canvas가 같이 `text-xl`이 된다.
- **생성 CSS**: `pnpm generate:css` 뒤 diff = Accordion `font-size: var(--catalog-token-text-xl)` 한 줄 + 빈 `border-radius` 줄 5장 (LabeledValue · SelectBoxGroup · SideNavHeader · SideNavItemLink · SideNavSection). shadcn은 자기 9장이 변하지 않고 (fixture 갱신 없음) 나머지 145장이 새 기본 파일과 byte 동일이라 두 한 벌에 같은 6장 diff다. 이 출력이 G3의 바이트 기준이다.
- **G2 테스트**: `adr348SizeOmission.test.ts` 12건 — shadcn 9 type의 (type · 크기 · 키) 행 하나씩 삭제 (행 수 300+): 수락 또는 V10 (중앙 정렬 모양 상실) · V3 (Button 파생 padding 사본 — Phase 3이 지움)만, 수락 행은 생성기 검사 0건 · Canvas 표 값 = 기본 크기 값 · DOM sheet의 선언 = 기본 크기 선언 (길이 pin 이름의 크기 접미사 제외) · `paddingY`는 중앙 정렬이면 `calc(`. 길이 식 보존 (Switch S `gap` 삭제 → 기본 크기와 같은 참조) · 기준 키 조회 (S `fontSize` 삭제 · 전체 삭제는 V10이고 throw 아님) · 명시 0 · V10 · V11 · StatusLight XL `indicator` · 기본 표 채운 키 0 · 빈 선언 0. `rendering/src/tokens/__tests__/ruleSizeFill.test.ts` 8건 (채우기 단위).
- **원복 RED** (변이 → 복원 `cmp` 확인): A 채우기 끔 → shared 5 · rendering 5 FAIL, B 기준 키 조회를 자기 블록만 → shared 2 · rendering 1 FAIL, C 빈 선언 되살림 → 바이트 게이트 · 빈 선언 테스트 FAIL, D 검증기가 기본 크기를 안 봄 → 3 FAIL, E `paddingY` 승계 끔 → 행렬 · 승계 테스트 FAIL.
- **검증**: `test:design-system` · rendering 전체 · shared `type-check` · rendering `type-check` 통과. shared `src/catalog` 4건 · builder `catalogRuntime` 5건 실패는 수정한 파일을 HEAD 판으로 되돌려도 같은 건수로 실패한다 (이번 변경과 무관). `pnpm docs:stale-symbols` 통과.
- **G4**: 기본 표에 채운 키가 0건이라 기본 한 벌의 읽기 경로는 변하지 않는다 (getter 하나도 새로 생기지 않음). 채우기 · 변환은 표를 만드는 시점에 한 번이다. `pnpm gate:perf-ratchet` (브라우저 프레임 계측)는 이 세션에서 실행하지 않았다.
- **병렬 세션 주의**: 같은 checkout의 다른 세션이 Card rule (`rule/card.ts` · `componentRulesTable.ts` Card 구간 · `Card.css` · Card 테스트)을 고치는 중이다. 이 기록의 커밋은 그 파일을 싣지 않았고, shadcn 바이트 게이트는 shadcn Card (자기 9장 중 하나)가 기본 Card rule을 복사해 그 변경에 반응한다 — 그 세션이 Card를 커밋할 때 `pnpm update:shadcn-sheets`로 fixture를 함께 갱신해야 한다 (게이트가 의도대로 반응).
- **live (Phase 3과 함께 `evaluator` 독립 확인, 2026-12-16 — 아래 Phase 3 기록)**: Accordion S · M · L · XL을 놓고 제목 글자 크기를 Canvas · DOM에서 비교 — 14 · 16 · 18 · **20** px가 양쪽에서 같다 (XL 루트 20 · 제목 20). 크기 전환 XL → L → XL · 새로고침 뒤에도 Canvas record 20/20, Publish DOM `data-size=XL` 20px. 사용자 결정 1은 V7 거절 (Phase 3).

### Phase 3 — 닫힘 (2026-12-16 · `f916d6067c`)

- **정의** (`packages/shared/src/catalog/rule/ruleCopies.ts`): `ruleCopyPaths(type)`가 type · 부품 선택자 · 경로 · 원천 이름을 한 곳에 둔다. A = Checkbox · Radio · Switch의 `partStateStyles[<root>].color` · `[<indicator>].background` · `.borderColor`, B · C · D = Button · LinkButton의 `structure.stateStyles` 아래 `--catalog-button-border-width` · `borderRadius.fieldButton` · `borderWidth.fieldButton` · `paddingTop` · `paddingBottom`. `stripRuleCopies`(저작형 — 경로를 따라 새 객체 · 나머지는 공유 · 사본이 전부였던 부품 · 트리는 제거)와 `deriveRuleCopies`(실행형)가 짝이다.
- **파생 순서와 키 위치**: C(모서리 · 두께, `containerVariants["field-button"]`의 `border-radius` · `border-width` — 단위 없는 숫자는 `px`) → B(`borderWidth`에서 `forcedColors` 제외, `forcedColorAdjust` 앞) → D(`outlineColor` 뒤, 모든 크기가 `isCenteredControlSize`일 때만) → A(루트 부품 `color`는 맨 앞, indicator는 `borderColor` · `background`가 맨 앞). 소스에서는 `borderWidth` 정의를 `stateStyles` 둘째 자리로 옮겨 키 순서를 보존했다. 호출 자리: 기본 표 끝 (`defineRuleLengthForms` 뒤, `deriveTableCopies`) · `hydrate.ts` (`stateControlPadding` 뒤 — D가 상태 · 명시 padding을 본다).
- **기본 표 · shadcn 소스에서 삭제**: `FIELD_BUTTON_CORNER_STATE` · `BUTTON_PADDING_BLOCK` · Button `--catalog-button-border-width` · `buttonBoxValue`의 `fieldButton` · toggle `TOGGLE_LABEL` 루트 부품 · 지시자 부품의 `background` · `borderColor`(`toggleBoxPart`), shadcn `buttonPaddingBlock` · B · D 패치. `authoring.ts` `derive`는 `stripRuleCopies`한 저작형을 복사한다 (`storedRuleOf`도 같은 형태 — 테스트용).
- **검증기**: `stateConsumers.ts`에서 `togglePaintSources` · `stateMirrorIssues` · `stateDerivedValueMatches` 삭제. `conditionConsumers.ts`는 판정 전에 `stripRuleCopies`한 트리를 쓰고 Button padding 예외도 삭제. `validate.ts`가 `ruleCopyKeys`로 사본 경로가 있으면 V7 (`derived from <원천> — delete this key`, 경로 포함 — 값이 원천과 같아도), `toggleVariantPaintIssues`로 variant 칠이 다르면 V3. 사본 대조 함수 참조 0.
- **중앙 정렬 식 한 곳**: `rendering/src/renderers/utils/controlPadding.ts`의 `controlPaddingCss`(식)와 `isCenteredControlSize`(구조 판정, 토큰을 읽지 않음)를 `CSSGenerator.controlPaddingBlock`과 파생 D가 부른다. `s2ControlPaddingY`(숫자, Canvas)는 같은 구조 판정을 쓴다.
- **동일성 (파생 전 · 후)**: 변경 전에 기본 표 182 type · shadcn 하이드레이트 표 182 type을 `JSON`으로 저장하고 파생만 켠 뒤, 사본 소스를 지운 뒤에 각각 비교 — 모두 같다 (키 순서 포함). 생성 CSS는 `generate:css`를 돌리지 않고 `adr345Css` (기본) · `adr348ShadcnSheets` (shadcn) 바이트 게이트가 통과한다. 이 동일성 비교는 임시 스냅샷 테스트로 했고 저장소에는 남기지 않았다 (영구 테스트는 아래 `adr348CopiesDerived`가 키 순서까지 되풀이).
- **G3 테스트**: `adr348CopiesDerived.test.ts` 22건 — 5 type의 사본 경로가 표에 있고 저작형에 없으며 파생하면 표와 키 순서까지 같다 · 다른 type은 경로 0 · shadcn 저장형에 사본 0 · 사본이 전부였던 부품은 비운다 · shadcn Button의 B · C · D(손으로 쓰던 식과 같은 문자열) · Switch 트랙 · 원천을 바꾸면 사본이 따라옴 · 기본 두께 1px · 필드 두께 0이어도 같은 트리 (CSS · Canvas가 같은 표를 읽음) · 명시 padding 크기는 D 없음 · 8개 경로를 하나씩 재삽입하면 V7 한 건과 정확한 경로. `adr345StateConsumers.test.ts`는 위 동작에 맞춰 다시 썼고 (사본 재삽입 V7 · variants 불일치 V3 · 칠은 variants에 한 번), 나머지 `adr345*` 테스트는 `storedRuleOf`로 저장형을 만든다. `adr345RuleReadGate`의 `componentRulesTable.ts` 19 → 20 (파생 호출) · `hydrate.ts` 3 → 4 (Phase 2의 `stateControlPadding` 읽기 — 그때 갱신하지 않았음) 두 숫자를 맞췄다.
- **원복 RED** (변이 → 복원 `cmp`): 파생 끔 → 20 FAIL · D 항상 파생 → 1 FAIL (명시 padding) · V7 끔 → 16 FAIL · 단위 없는 숫자에 px 안 붙임 → 3 FAIL · 모서리 맨 앞 위치 제거 → 3 FAIL · hydrate에서 파생 안 함 → 14 FAIL · B가 forcedColors 유지 → 3 FAIL.
- **검증**: `test:design-system` (shared 229 + builder 108) · rendering 전체 3,263 · shared · rendering · builder type-check · `docs:stale-symbols` · `codex:preflight` (prettier 한 파일 수정 뒤) 통과. shared `src/catalog` 4건 · builder `catalogRuntime` 5건은 Phase 2 기록과 같은 기존 실패. `src/preview`의 `adr315CellSelection`은 전체 실행에서 한 번 실패했고 단독 실행은 4건 통과.
- **live (2026-12-16 — `evaluator` 독립 확인, headed Playwright: chrome-devtools-mcp 가 붙지 못해 대안으로)**: 기본 한 벌 · 새 프로젝트 · 팔레트 삽입 명령 · Properties와 같은 `setFields`. Canvas는 Skia 픽셀, Preview는 Builder 「Preview」 창 (1920 폭), 같은 상태의 두 화면을 잘라 pixelmatch(0.1)로 비교하고 픽셀 · computed · record 값을 대조. ① **Button**: S · M · L · XL의 높이 24 · 32 · 40 · 48이 fill · outline 같고 두 화면 같다 · 위아래 padding은 outline이 fill보다 정확히 2 작다 (M 7 / 5, L 10 / 8, XL 13 / 11, S 4 / 2) · 두 화면의 값 같음 · 글자 위치는 한 화면 안에서 같고 (Canvas ↔ DOM ±1px는 래스터 차이) · disabled 크기 같음 · hover · pressed 크기 불변 (S2 press scale transform만). ② **필드 안 버튼** (NumberField 증감 · ComboBox · Select trigger): 모서리 4 · 5 · 8 · 9px · 테두리 0px · 크기 Canvas = DOM, Select 왼쪽 모서리의 행별 첫 칠 위치 같음. ③ **Checkbox · Radio · Switch**: unselected · selected · disabled · invalid (Checkbox · Radio) · emphasized 상태의 indicator 칠 · 테두리 · 라벨 색이 두 화면에서 같다 (Checkbox · Radio 샘플 차이 0, Switch 2 ~ 7은 thumb antialias) · focus-visible 링 `2px --focus-ring`. ④ 콘솔: Builder 오류 0, Publish `favicon.ico` 404 한 건 (무관). 증거 `.agent/runs/adr348-live/artifacts/` (로컬 전용). 하지 않은 것: **Switch invalid** (S2에는 없는데 binding states에 있음), **HEAD 서버와의 직접 대조** (diff 와 값으로 판단), 첫 탐색 프로젝트는 브라우저를 닫을 때 같이 버려져 삭제 명령으로 지우지 못함 (남은 데이터 없음). 범위 밖 관찰: 같은 page 줄의 Checkbox 7개 세로 위치가 Canvas 838 · DOM 835 (3px), Switch 끔 2개는 DOM이 1px 아래 — 칠이 아닌 배치이고 이번 변경 경로 (칠 · 테두리 · padding 파생) 밖으로 보이나 HEAD 대조는 하지 않았다.
- **G4**: `pnpm gate:perf-ratchet`은 푸시 대상 sha를 전용 worktree에서 재므로 미커밋 변경 (19개 경로)이 있으면 시작하지 않는다 (이 세션의 실행: `git checkout --detach` 단계에서 중단, exit 2 — 측정 값 없음). 기본 한 벌의 읽기 경로에는 새 getter · 비용이 없고 (파생은 모듈 로드 시 한 번 — 기본 표 type 5개) 교체 한 벌의 하이드레이트에 같은 파생이 한 번 붙는다. 커밋 뒤 `PERF_RATCHET=1 git push`에서 판정한다.
- **병렬 세션**: Card를 고치던 세션이 `db7628bc49`로 커밋했고, 이 세션이 5fe60f0f29에 `git apply --cached --unidiff-zero`로 stage한 `componentRulesTable.ts`의 `contrastFace` 9곳과 Accordion XL `fontSize`가 그 병합 뒤 엉뚱한 줄 (중첩 객체 · 주석 사이)로 옮겨진 채 HEAD에 있었다 (타입 검사 통과). `7951e0572d`로 복구했다.

### 종결 검증 (2026-12-16)

- 독립 평가자가 Chrome에서 기본 밝은 테마와 DPR 1로 새 프로젝트에 M Switch를 넣고 켜짐과 꺼짐 각각에서 `isInvalid` 생략과 `true`를 비교했다. Preview의 라벨에 `data-invalid`, 입력에 `aria-invalid="true"`가 반영됐다. Switch는 invalid 전용 칠이 없어 두 화면 모두 꺼짐은 흰 바탕과 #292929 테두리, 켜짐은 #292929 바탕과 투명 테두리였다. 라벨은 #292929로 유지됐고 대조군 Checkbox는 #d73220으로 바뀌었다. 꺼진 Switch가 DOM에서 1px 아래에 보이는 차이는 일반 상태에서도 같았다. thumb 가장자리의 안티앨리어싱 차이가 있어 픽셀 전체 일치를 주장하지 않는다.
- 기본 한 벌로 만든 새 프로젝트를 production 하니스에서 다시 열어 탐색 시작부터 `composition:builder.boot.workspace`까지 측정했다. Headless Chrome에서 매번 새 context를 사용했다. CPU 1×에서 260·257·255ms, 4× 감속에서 812·811·814ms로 6회 모두 3초 미만이었다. 오류는 없었다. 브라우저 캐시를 비운 첫 방문 시간은 측정하지 않았다.
- G4의 새 실패는 0건이다. `f916d6067c`와 변경 전 `db7628bc49`에서 각각 15개 시나리오를 실행하고 초과 항목을 재측정했다. 두 커밋 모두 `boxModel.ts#length` 5건과 `warmCandidatesScanned` 1건이 같은 값으로 차단됐다. 전체 성능 게이트는 여전히 실패한다. 사용자 승인으로 해당 푸시에서만 생략했고 기준선은 유지했다.
- 로컬 근거는 `.agent/runs/` 아래 `adr348-switch/artifacts/run1/`, `adr348-push/{origin,push}.log`, `20261216-135721-adr-348-g4-switch/artifacts/`에 있다. 배포용 하니스 빌드 시 작업 트리는 깨끗했다.
