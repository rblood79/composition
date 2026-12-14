# ADR-345 breakdown — 디자인 시스템 한 벌

> 본문: [ADR-345](../345-design-system-set-d3-values-and-shape.md). 이 문서는 구현 상세 · 실측 · 조사의 정본이다.

## 1. 선행 ADR 과의 관계 (4 질문)

새 ADR 을 기존 ADR 에서 떼어 낸 것이 아니라 새 추상을 더한 것이지만, ADR-295 의 계약 범위를 바꾸므로 같은 질문으로 확인한다.

| 질문                      | 답                                                                                                                                                                                                                      |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. base / 응용            | 345 = base (한 벌이라는 추상). ADR-295 (S2 값) 는 「기본 한 벌의 값 계약」 — 한 벌 하나의 내용이다. 첫 내장 한 벌 (shadcn 계열) 은 345 Phase 3 의 응용.                                                                 |
| 2. schema 직교성          | 테마 (ADR-227 `ThemeDefinition`) 에 한 벌 지정 한 칸이 더해진다 — 테마가 한 벌을 **가리키는** 관계이고 테마 schema 의 specialization 이 아니다. rule 형식 (`ComponentRule`) 은 그대로 쓴다.                             |
| 3. 선행 전제 reverse 검증 | ADR-295 의 전제 「D3 값의 정본은 설치된 S2」 는 한 벌이 하나일 때의 서술이다. 345 뒤에도 기본 한 벌에 대해 그대로 참이고 게이트도 같은 표를 검사한다 (`d3S2Alignment` 는 기본 표만 읽는다 — §2.7). 의존 방향 반전 없음. |
| 4. 판독에 미루지 않음     | 위 1 ~ 3 은 사용자 답 3 (「값 정본 = S2」 → 「기본 한 벌 = S2」 를 ADR 로) 으로 확인받았다 (본문 Status).                                                                                                               |

## 2. Phase 0 실측 (2026-12-14)

HEAD `e808cbdc0e`. 코드 읽기 + Node 측정 2건 (임시 vitest 파일 — 실행 직후 삭제, 작업 트리 변경 0). 브라우저 실행 없음.

### 2.1 rule 표를 읽는 곳

`COMPONENT_RULES_TABLE` 을 이름으로 부르는 비테스트 파일 102 개를 주석을 빼고 분류했다.

| 분류                     | 파일 수 | 비고                                                      |
| ------------------------ | ------: | --------------------------------------------------------- |
| 주석에서만 언급          |      70 | `catalog/bindings/*.binding.ts` 59 전부 포함              |
| 일회성 ADR 이관 스크립트 |      10 | `apps/builder/scripts/adr248-*` · `adr295-*` · `adr297-*` |
| 정의                     |       1 | `catalog/generated/componentRulesTable.ts`                |
| **실행 시점 읽기**       |  **21** | 아래                                                      |
| 테스트                   |      81 |                                                           |

실행 시점 21 파일:

| 형태                  | 파일                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 호출마다 읽음 (17)    | `document/rulePartRules.ts` 28 회 · `document/codeCatalogLibrary.ts` 7 · `document/manualBoxRules.ts` 7 · `runtime/compositionRoot.ts` 7 · `runtime/presence.ts` 6 · `resolvers/resolveComponentRule.ts` 5 · `runtime/colorControlParts.ts` 4 · `runtime/tokenChip.ts` 4 · `runtime/libraryVisual.ts` 3 · `document/ruleDefinition.ts` 2 · `runtime/disclosureBorders.ts` 2 · `slotRoles.ts` 2 · `runtime/elementless.ts` · `runtime/fieldPrefix.ts` · `runtime/navRoute.ts` · `runtime/quietStyles.ts` · builder `catalogRuntime/canvasBinding.ts` · `catalogRuntime/ruleShapes.ts` 각 1 |
| 모듈 로드 때 굳음 (2) | `rule/ganttBarColors.ts:8` (Badge variant → `badgeColors` Map) · `runtime/sideNav.ts:454` (`ROW_PARTS`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 표 별칭 (2)           | `runtime/containerLayer.ts:47` · `runtime/sideNav.ts:322` (`const RULES = COMPONENT_RULES_TABLE`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 키 목록만 굳음        | `resolvers/resolveComponentRule.ts` `LOWERCASE_RULE_KEY` (type 집합이 같으면 무해)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

최상위 IIFE · `Object.fromEntries` 파생 중 rule 을 읽는 것은 `LOWERCASE_RULE_KEY` 하나다 (`rulePartRules.ts` `TOGGLE_BUTTONS` · `libraryVisual.ts` `derivedVariantEntries` 는 무관).

### 2.2 표 이름 없이 rule 값을 읽는 두 번째 경로

- `catalog/rule/*.ts` 의 값 export 직접 import (비테스트): `stepList` 17 이름 · `timeline` 15 · `tableTimeline` 9 · `eventCalendarMetrics` 8 · `rating` 8 · `ganttBarColors` 4 · `skeletonLook` 4 · `segmentedControl` 3 · `card` 1 · `selectionComposites` 1. 평가 함수 · 어휘 모듈 (`conditionTree` · `rulePaintTree` · `themeRadius` · `pressScale` · `compositionPaint` · `toggleLayout` · `actionBadge`) 은 한 벌과 무관.
- 도우미: `getComponentRulesTable` 2 (`panels/styles/utils/orientationDrivenTags.ts` · `canvas/layout/engines/implicitStyles.ts`) · `usesButtonBaseUtility` 2.

### 2.3 snapshot 을 거치지 않는 S2 값

`S2_*` · `s2*` 이름 대부분은 D2 (`accepts` 묶음 · `s2RacProps`) 다. D3 값만:

- `s2ControlPaddingY` (control 위아래 여백 식) — `renderers/CSSGenerator.ts` · `resolvers/resolveCatalogRuleCanvasBox.ts` · `document/codeCatalogLibrary.ts` · `runtime/fieldPrefix.ts` (+ rule 표). 생성 CSS 와 Canvas 양쪽에 같은 식.
- `S2_TOAST_EDGE` — `catalogRuntime/ruleShapes.ts` · `runtime/presence.ts`.
- `S2_TOUCH_MEDIA` 3 곳 · `S2_STATIC_OVERLAY_ALPHA` 22 회 (의도적으로 테마 밖 — `resolveThemeSnapshot.ts` `NON_THEME_COLOR_TOKENS`).
- 토큰 표를 직접 읽는 `document/libraryTokenScale.ts` · `document/rulePartRules.ts` · `resolvers/resolveDelegatedChildFontSize.ts` · `runtime/radiusScaleToSkia.ts`에서는 설치된 객체를 호출 시점에 읽는지 확인한다. `installThemeMaps`가 같은 객체의 값을 교체해도 모듈 로드 시점에 복사한 숫자는 바뀌지 않는다. 특히 spacing은 현재 설치 맵에 없다 (§2.10 h5).

### 2.4 rule 은 데이터인가

로드한 표 (182 type) 를 재귀로 확인: 함수 · class 인스턴스 · 비유한 수 0, 439,195 B. 소스의 화살표 45 · 호출 491 은 로드 때 값으로 펼쳐지는 작성 도우미다.

**정정 (round 1 리뷰 h2)**: 처음 적은 「`JSON.stringify` → `parse` → `stringify` 동일」 은 문자열이 같다는 것만 보였다. 상대 길이 식 (`ofHeight` · `scaled` · `center` · `em`) 은 `defineRuleLengthForms` 가 getter 로 바꾸고 식은 `LENGTH_REFS` (WeakMap) 에 둔다 — 직렬화는 그 순간의 px 를 적고 식을 잃는다 (Button M `paddingX`: 높이를 32 → 40 으로 올리면 원본 16 → 20, 복원본 16). 실행 중인 표는 저장 형식이 될 수 없다 → §3 저장형.

### 2.5 CSS 생성기

- `packages/rendering/src/renderers/CSSGenerator.ts` 의 실제 import 그래프 44 파일 — 외부 패키지 · Node 모듈 0. `fs` · `prettier` 는 호출자 `packages/rendering/scripts/generate-css.ts` 에만 있다.
- 입력을 만드는 `buildVirtualSpecs` · `variantPaintCssFor` · `stateStylesCssFor` (`scripts/generate-css.ts`) 가 모듈 전역 표를 읽는다 → 한 벌을 인자로 받게 하고 `scripts/` 밖으로 옮긴다.
- 시간 (Node · vitest · prettier 제외 · 7 회 `[17.5, 12.7, 13.9, 10.4, 10.0, 11.5, 10.2]` ms): 162 type 전체 중앙값 11.5 ms, type 하나 중앙값 0.028 ms (최대 Button 1.53 ms), 출력 871,176 B. **측정 조건 한계**: Node 단일 프로세스 · 워밍업 포함 · 브라우저 · CPU throttle 미측정 — G0 에서 브라우저 1× · 4× 로 다시 잰다.
- 생성 CSS 는 `components/styles/index.css` 가 `@import` 176 줄로 묶는다 (`@layer preview-system, shared-tokens, builder-system, components, utilities`).

### 2.6 수동 보충 CSS

`packages/shared/src/components/*.css` · `components/styles/*.css` 48 파일 · 선언 2,414 · `var(--…)` 955 · px 리터럴 352.

| 파일                 | 선언 |  px |
| -------------------- | ---: | --: |
| `Table.css`          |  451 |  50 |
| `TagGroup.css`       |  184 |  17 |
| `Toast.css`          |  180 |  35 |
| `ListBox.css`        |  135 |  14 |
| `Tree.css`           |  128 |  24 |
| `ColorPicker.css`    |  101 |  31 |
| `CalendarCommon.css` |   93 |  12 |
| `Popover.css`        |   92 |  11 |
| `Checkbox.css`       |   90 |  14 |
| `GridList.css`       |   85 |  10 |
| `Tooltip.css`        |   78 |  11 |
| `Button.css`         |   76 |   2 |
| `Switch.css`         |   75 |  29 |
| `Radio.css`          |   55 |  18 |
| 그 밖 34 파일        |  591 |  74 |

`PerformanceDashboard.css` (78) · `ComponentList.css` (68) · `CollectionErrorState.css` (56) 는 사용자 컴포넌트가 아닌 화면용이라 대상 밖 후보다 (Phase 2 에서 분류).

### 2.7 게이트 · 메모

- `d3S2Alignment.static.test.ts` 는 토큰 기본 표 · 상수 · rule 을 S2 oracle fixture (`adr295-s2-oracle.json`) 와 대조한다 — 활성 테마의 snapshot 은 `resolveThemeSnapshot.test.ts` 가 따로 본다. 범위를 「기본 한 벌」 로 표기만 바꾸면 검사 내용은 그대로다.
- paint 메모 (`runtime/libraryVisual.ts` `paintMemos` · `libraryReadMemos`) 의 키 = `graph` · `revision` · `themeRevision` · 모드 (· locale). rule 만 바꾸고 `installThemeMaps` 를 다시 부르지 않으면 낡은 값이 남는다. `compositionRoot.ts` `wrapperIndexes` 는 부품 배열 키 (rule 무관).
- 테마 설치: `runtime/theme.ts:191` (`resolveThemeSnapshot`) · `:215` (`installThemeMaps`) · DOM `runtime/domView.runtime.ts:34` (`catalogThemeVarsCss`).

### 2.8 코드가 모양을 계산하는 type

| type          | 모듈                           | 함수                                                                           |
| ------------- | ------------------------------ | ------------------------------------------------------------------------------ |
| EventCalendar | `rule/eventCalendarMetrics.ts` | `eventCalendarLayout` · `eventCalendarCellMin` · `eventCalendarBlockText`      |
| Gantt         | `rule/tableTimeline.ts`        | `ganttLaneHeight` · `ganttLabelOutside` · `ganttTickText`                      |
| Rating        | `rule/rating.ts`               | `catalogRatingBox` · `catalogRatingStarFills` · `catalogRatingScaledStarPaths` |
| StepList      | `rule/stepList.ts`             | `catalogStepChromeAnchors` 등                                                  |
| Timeline      | `rule/timeline.ts`             | `catalogTimelineChromeRects` · `catalogTimelineChromeColors`                   |

JSON `rules` 로 이 함수를 바꿀 수 없다 — 교체 금지 목록 (사용자 답 4 · 사용자 결정 9).

### 2.9 G0에서 남은 측정 2건과 확인 5건

측정은 브라우저 CSS 생성 시간(CPU 1×·4×)과 같은 600노드 문서에서의 테마 전환 기준선이다. ADR-344의 다른 세션 수치를 재사용하지 않는다.

1. Preview(`apps/builder/src/preview/index.tsx`)와 Publish(`apps/publish/src/App.tsx` → `styles/index.css`)에서 `components/styles/index.css`의 176개 import 순서와 layer를 보존하는 교체 위치를 확인한다. `domView.runtime.ts`의 테마 변수도 같은 전환에 포함한다.
2. `storage.loadGraph(projectId, library)` 이후 `document/graph.ts`의 읽기 전용 `codeLibrary`와 캐시된 `forkedLibrary`, `libraryFor`까지 새 정의를 보도록 교체할 경로를 확인한다. 불가능하면 활성 표에서 D3를 지연 계산한다.
3. `manualBoxRules.ts`와 `rulePartRules.ts`를 포함해 Canvas에 하드코딩된 값과 토큰 복사본을 type·부품·상태별로 찾는다.
4. 수동 CSS 48개 파일의 변수·별칭과 생성기 파생식에서 출발해 미교체 type까지 토큰별 도달 경로를 작성한다. 사용자 화면 밖으로 분류한 파일은 실제 import 경로로 증명한다.
5. 실제 binding과 생성기에서 루트·필수 별칭·크기별 선언을 추출하고, 트리를 읽는 속성별 Canvas 입력과 CSS 컴파일 가능 조건을 대조한다 (§4.1–4.2).

### 2.10 리뷰 round 1 에서 확인한 사실 (2026-12-14)

[reviews/345.md](../reviews/345.md) round 1 (codex) 의 근거 코드를 같은 날 다시 읽어 확인했다. 재현 수치는 리뷰 기록의 것이다 (리뷰어가 현행 모듈에 대체 rule 을 메모리에서 넣어 잰 값 — 여기서 다시 재지 않았다).

| #   | 확인한 사실                                                                                                                                             | 위치                                                                                                                                                  | 설계 반영                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| h1  | 라이브러리가 rule 을 세션에 한 번 컴파일한다 (`sizes` · `variants` → `propVisualRules`). Builder · Preview · Publish 세 곳이 각자 만든다                | `catalogRuntime/library.ts:8` · `document/codeCatalogLibrary.ts:296,549` · `preview/catalog/catalogPreviewApp.ts:69` · `apps/publish/src/App.tsx:211` | 라이브러리 = 한 벌의 함수 (§5 Phase 1 · 2) |
| h2  | 길이 식은 getter + WeakMap — JSON 이 px 로 굳힌다                                                                                                       | `tokens/ruleLength.ts:198,218`                                                                                                                        | §3 저장형 · V10                            |
| h3  | 생성기는 0 · 없는 값의 선언을 내지 않는다 — 뒤 layer 로는 기본 선언을 지울 수 없다                                                                      | `renderers/CSSGenerator.ts:980`                                                                                                                       | 생성 sheet 대체 (§5 Phase 2)               |
| h4  | TextArea의 루트는 TextField가 그린다. TokenField를 같은 방식으로 분류했던 오류는 §2.11에서 정정했다.                                                    | `scripts/generate-css.ts:696–707` · `bindings/TextArea.binding.ts:19–27`                                                                              | V9                                         |
| h5  | spacing 은 설치 맵 밖이고 DOM 변수는 정적 sheet, Canvas 는 모듈 로드 때의 복사. 숫자로 다시 적은 Canvas 조건이 있다                                     | `runtime/themeMaps.ts:25` · `document/rulePartRules.ts:350` · `document/manualBoxRules.ts:971` · `styles/theme/shared-tokens.css`                     | §5 Phase 1 · 우회 읽기 게이트 범위         |
| h6  | control 위아래 여백 식 (`(높이 − 글줄 − 테두리 × 2) / 2`) 이 Canvas 와 생성기에 같은 함수로 들어 있고, rule 의 `paddingY` 와 다르면 생성기가 throw 한다 | `resolvers/resolveCatalogRuleCanvasBox.ts:226` · `renderers/CSSGenerator.ts:855`                                                                      | `tokens.controlPaddingY` 칸 삭제 (§3)      |
| h7  | `domOnly` 가지는 `walk` 가 건너뛰어 `conditionTreeKeys` 에 안 잡히는데 raw 선택자로 CSS 에 나간다. `partStateStyles` 의 키는 선택자 틀이다              | `rule/conditionTree.ts:135,302` · `scripts/generate-css.ts:412`                                                                                       | V7                                         |
| h8  | 공유 paint 의 어휘 검사에 DOM 전용 조건이 포함된다 — Canvas 는 그 가지를 거짓으로 지나간다                                                              | `rule/conditionTree.ts:45` · `resolvers/paintConditions.ts:9` · `__tests__/componentRulesTable.static.test.ts:508`                                    | V3                                         |
| h9  | 색 모델이 둘이고 ADR-302 의 조합 행렬은 `adaptive-v1` 을 고르지 않는다                                                                                  | `types/catalog-style.types.ts:11` · `runtime/resolveThemeSnapshot.ts:268` · `__tests__/adr302HubRules.test.ts:95`                                     | V5                                         |

리뷰가 따로 적은 둘:

- **기존 실패**: HEAD 에서 `componentRulesTable.static.test.ts` 가 1 건 실패한다 (`Card structure.composition.staticSelectors.> .react-aria-Content.gap = 8px` — `a0d1996f3f` 「fix(card)」 가 넣은 리터럴, 2026-12-14 재실행 57 통과 · 1 실패). 이 ADR 의 변경이 아니다. G1 의 「기준선 통과」 선행 조건이다.
- **집행 경로**: `codex:preflight` 에 shared 의 rule 표 정적 테스트가 없고 pre-push 의 perf ratchet 은 `PERF_RATCHET=1` 일 때만 돈다 → 본문 Gates 의 집행 수단을 그대로 고쳤다.

### 2.11 수리 검증 round 2 사실 대조표

[리뷰 기록](../reviews/345.md)의 입력을 `96cb5af2b5`에서 현재 모듈로 다시 확인했다. Node 메모리에서 표·토큰을 바꿔 생성 CSS와 Canvas 계산값을 읽었다. 브라우저 실측은 G2에 남는다. 경로의 기준은 `packages/shared/src/catalog/`, `components/`는 `packages/shared/src/components/`, `rendering/`은 `packages/rendering/`이다.

| 건  | 확인한 사실                                                                                                                                                                              | 위치                                                                                                                                                                        | 설계 반영       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| h10 | `height.M`을 32에서 40으로 바꾸면 162개 중 11개에서 생성이 중단된다. 생성 입력 복사본의 중앙 여백을 다시 계산한 대조군은 예외가 0개다.                                                   | `rendering/src/renderers/utils/controlPadding.ts:13–31` · `rendering/src/renderers/CSSGenerator.ts:855–862` · `generated/componentRulesTable.ts:1065–1075,3130–3140`        | §3.1, V11, G2   |
| h11 | binding 196개 중 RAC 36개다. 이름이 다른 것은 TextArea → TextField 한 건이다. TokenField는 internal이고 Token과 sheet가 각각 있다.                                                       | `bindings/index.ts:376–380,706–728` · `bindings/TokenField.binding.ts:3–4,99–105` · `components/styles/index.css:196–199`                                                   | V9, G1          |
| h12 | S의 gap은 0, M은 7이면 Canvas S는 0이다. 생성 CSS는 루트에 7px를 쓰고 S는 선언을 건너뛴다.                                                                                               | `rendering/src/renderers/CSSGenerator.ts:389–405,625–657,979–982` · `resolvers/resolveCatalogRuleCanvasBox.ts:190–201,245–249`                                              | §4.2, V12, G2   |
| h13 | Button의 중첩 variant 분기에서 검정과 흰색으로 갈린다. touch는 생성 예외를 낸다. 문서 노드의 그림자는 Canvas에서 none, CSS에서 shadow-md다. DOM 조건 16개 중 7개가 이전 분류에서 빠졌다. | `resolvers/paintConditions.ts:9–38` · `rule/conditionTree.ts:45–63,284–293` · `runtime/rulePaint.ts:453–483` · `rendering/scripts/generate-css.ts:231–245,400–424`          | §4.1, V3, G1·G2 |
| h14 | `spacing.md`가 20이어도 새 GridListItem 정의와 rule의 좌우 여백은 12다. 뒤에 실리는 수동 CSS는 `--spacing-md`를 쓴다.                                                                    | `components/styles/index.css:220–222` · `components/styles/GridList.css:95–104` · `document/manualBoxRules.ts:445–458` · `generated/componentRulesTable.ts:7506–7517`       | §3.1, V11, G2   |
| h15 | Input의 별칭을 비우면 TextArea·FieldBox 선택자가 각각 137회에서 0회로 줄고 Canvas M 3행 높이는 68px로 남는다.                                                                            | `generated/componentRulesTable.ts:8326–8334` · `rendering/src/renderers/CSSGenerator.ts:482–489` · `document/rulePartRules.ts:1291–1318` · `runtime/fieldPrefix.ts:133–152` | V9·V12, G2·G4   |

**실행자 판정 (2026-12-14)**: 위 여섯 건의 위치를 직접 읽어 사실을 확인했고 (`controlPadding.ts` 의 판정 조건과 `CSSGenerator.ts` 의 불일치 예외 · `TokenField.binding.ts` 의 internal source · 크기 블록의 gap 생략 · `paintConditions.ts` 에 없는 `variant` 와 `rulePaint.ts` 의 그림자 평가 · `GridList.css` 의 변수와 `manualBoxRules.ts` 의 숫자 · Input 의 `classAliases`), §3.1 · §4.1 · §4.2 · V3 · V9 · V11 · V12 와 §6.1 의 독립 입력이 각 입력을 같은 결과로 만들거나 적용 전에 거절함을 대조했다. 여섯 건 모두 설계상 닫힌 것으로 판정한다. 구현으로 넘기는 주의점 둘 (재현 시나리오가 없어 이슈로 올리지 않는다):

- 저장형 `paddingY` 의 `"center"` (글줄을 control 높이의 가운데에) 와 길이 식 `$length.center` (`centerPadding` — field 의 라벨 간격) 는 뜻이 다르다. 구현에서 이름을 구분한다.
- §3.1 대응표의 크기는 G0 확인 4 가 정한다. 수동 CSS 의 토큰 변수 사용은 spacing 161 · radius 55 · 글자 185 곳 (20 파일이 spacing 사용) 이고, Canvas 가 같은 칸을 숫자로 가진 곳만 대응 대상이다 — Phase 1 추정 (신규 12 · 변경 44) 은 그 수를 반영하기 전 값이다. 기본 한 벌의 rule 리터럴과 생성 CSS 바이트는 대응표와 무관하게 그대로다 (GridListItem 의 `padding: 8px 12px`).

## 3. 데이터 형식

교체 데이터는 저장형이 정본이고 실행형은 저장형에서 만든다 (round 1 h2). 아래는 저장형의 주요 필드와 실행형의 개요다.

```ts
/** 저장형 — 정본. JSON 이고 상대 길이 식을 식 그대로 담는다. 내장 한 벌 · 프로젝트 저장형이 같은 형식. */
interface DesignSystemDefinition {
  id: string; // 내장: "spectrum2" (기본) · "shadcn" …  프로젝트 저장형: 문서 안 id
  name: string;
  tokens: DesignSystemTokens; // 기본 토큰 표 — 테마 seed 의 출발값
  rules: Readonly<Record<string, StoredComponentRule>>; // type 단위 통째 교체. 없는 type = 기본 한 벌
}

/** ComponentRule의 길이 자리는 식을 보존한다. 중앙 정렬 대상의 paddingY는 아래 §3.1을 따른다. */
type StoredPaddingY = StoredLength | "center";
// StoredComponentRule은 길이 자리에 StoredLength, 위아래 여백에 StoredPaddingY를 쓰는 저장형이다.
type StoredLength = number | { readonly $length: RuleLengthForm };

interface DesignSystemTokens {
  radius: Record<string, number>; // sm · md · lg · xl · full + control 단
  typography: { base: number; ratio: number; steps: Record<string, number> }; // 글자 단계식
  controlHeight: Record<string, number>; // XS … XL
  iconSize: Record<string, number>;
  spacing: Record<string, number>; // 설치 경로에 넣는다 (§5 Phase 1)
  borderWidth: Record<string, number>;
  shadows: { light: Record<string, string>; dark: Record<string, string> };
  devices?: { touch?: { scale: number; fontBase: number } }; // 생략 시 desktop 값을 쓰는 안은 사용자 결정 2에서 확인한다.
}

/** 실행형 — `hydrateDesignSystem(definition)` 이 만든다. 직렬화하지 않는다. */
interface ActiveDesignSystem {
  id: string;
  revision: number; // 프로젝트 저장형의 내용이 바뀌면 오른다 — 라이브러리 · sheet 캐시 키
  tokens: DesignSystemTokens;
  table: Readonly<Record<string, ComponentRule>>; // 최종 표 = 기본 + 교체 (길이 식은 getter)
  contrastPairs: readonly ContrastPair[]; // 검증기가 최종 표에서 뽑은 (전경 · 배경 · 상태) 쌍 — V5
}
```

- `hydrateDesignSystem`은 먼저 저장형의 구조와 키를 확인한다. 교체 rule만 깊이 복사해 `$length`를 작성 도우미의 표식으로 바꾸고 `defineRuleLengthForms`로 복원한다. 기본 한 벌은 기존 상수와 실행형 표를 감싸며 저장형으로 내보내지 않는다. 기본 rule의 getter와 `LENGTH_REFS`를 잃는 JSON 복사를 하지 않는다. 후보 계산에는 기본 크기 블록의 `ruleSizeLengthRefs`를 가져와 후보 전용 토큰 해석 함수에 다시 연결한다. 현재 세션의 getter가 반환한 px를 복사하지 않는다.
- 기본과 교체 rule을 type 단위로 선택한 뒤 §3.1의 파생값을 적용한다. 후보의 토큰으로 §4를 통과해야 실행형을 공개한다. 검증 중 현재 설치 맵과 기본 표를 변경하지 않는다. 테마·기기별 수치는 한 벌 id와 revision만으로 캐시하지 않는다. 같은 한 벌에서 테마 델타나 기기가 달라지면 그 입력에 의존하는 계산을 갱신한다.
- 색 역할은 accent·tone resolver가 만드는 권장안을 전제로 한다(사용자 결정 6 미확정). 한 벌 사이에 토큰 이름과 길이 식 어휘를 공유한다.

### 3.1 토큰 변경의 전파

토큰 이름마다 생성 식·수동 CSS 변수와 그 별칭·Canvas 정의와 부품·상태를 연결한 대응표를 둔다. 한 벌의 토큰 → 테마 델타 → 기기별 해석 결과를 두 소비자가 공유한다. `tokens.controlHeight.M`은 `{size.height.M}`과 `--catalog-token-size-height-M`에, `tokens.spacing.md`는 `{spacing.md}`와 `--spacing-md`에 연결한다. 작성값이 있으면 기존 우선순위를 유지한다. rule을 교체하지 않았거나 교체가 금지된 type도 이 대응표에서 제외하지 않는다.

- **중앙 여백**은 `s2ControlPaddingY`의 실제 조건으로 판정한다. `minHeight`가 `{size.height.<S>}` 토큰이고 `paddingY`가 숫자이며 글자 크기와 행간이 문자열이고 높이와 행간이 수치로 해석돼야 한다. 조건을 만족하면 `(높이 − 글줄 높이 − 테두리 폭 × 2) / 2`를 적용한다. 기본 한 벌의 원본 숫자와 S2 식을 비교하는 기존 검사는 그대로 둔다. `ruleSizeToSizeSpec`이 누락된 숫자를 0으로 채우기 전에 원본에서 판정한다. 다른 한 벌의 미교체 rule은 이전 desktop 숫자를 새 식과 비교하지 않는다. 새 토큰으로 계산한 값을 실행형·라이브러리·생성 입력에 제공하고 CSS에는 기기 변수 식을 낸다. 상태별 테두리 폭과 비대칭 좌우 여백 경로도 같은 판정을 쓴다.
- **교체 rule**의 해당 크기에서는 저장형 `paddingY`에 중앙 정렬을 뜻하는 `"center"` 또는 명시적 길이(0 포함)를 쓴다. 중앙 정렬은 실행형에서 숫자를 만들기 전에 나머지 전제와 토큰을 검사한다. 숫자와 `$length`는 명시적 길이로 처리한다. 두 방식의 구분을 실행형 크기 메타데이터와 생성 입력에 보존해 숫자로 변환한 뒤 다시 중앙 정렬로 추론하지 않는다. `controlPaddingY` 전역 설정은 두지 않는다. 원래 식을 쓰지 않는 크기에는 자동 적용하지 않는다.
- **수동 CSS**가 최종적으로 이기는 칸은 그 칸의 토큰 참조를 Canvas에도 전달한다. GridListItem은 `--spacing-sm`과 `--spacing-md`를 각각 위아래와 좌우에 연결한다. `manualBoxRules.ts`의 8·12와 `sizes.M.paddingX`의 12를 그대로 복사하지 않는다. 수동 선언을 rule로 옮길 때도 같은 참조를 보존한다. 대응이 빠진 경우에는 구현 게이트를 실패시켜 경로를 연결한다. 변경할 수 있는 토큰 목록을 줄이지 않는다.

## 4. 검증기 `validateDesignSystem`

저장형 하나를 받아 거절 사유 목록을 낸다. 내장 한 벌은 정적 테스트가, 프로젝트 저장형은 명령 (transaction) 과 가져오기가 같은 함수를 부른다. 두 가지가 전체에 걸린다:

- **검증 대상은 최종 표다** (기본 + 교체, 후보 토큰을 별도 계산 환경에서 적용한 상태). 토큰 변경은 미교체 type에도 닿는다. 기본 rule의 기존 틀과 분기는 기존 정적 검사와 G1의 소비자 목록으로 확인한다. 교체 rule에는 V3·V7의 허용 목록을 적용한다.
- **허용 목록 방식이다** — `ComponentRule` 을 선언된 칸 목록으로 걸어 내려가고 모르는 칸 · 키는 거절한다 (금지어 목록으로 막지 않는다).

| #   | 검사                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 근거                |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| V1  | `rules` 의 type 이 기본 한 벌에 있고 교체 금지 목록에 없다 — 5 type · 수동 CSS 미해결 type · 숫자 Canvas 조건이나 굳은 복사가 남은 type (§2.9)                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | §2.6 · §2.8 · h5    |
| V2  | 최종 표의 모든 토큰 참조가 해석된다 (`resolveToken`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 낡은 이름 방지      |
| V3  | §4.1의 소비자 목록으로 각 조건 경로를 검사한다. 미등록 경로, 지원하지 않는 중첩과 생성할 수 없는 조건은 거절한다.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | ADR-297 · h8 · h13  |
| V4  | 색 리터럴 (hex · `rgb()`) 0 — 색은 토큰 참조만                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 테마 색 두 축       |
| V5  | 교체 rule 의 상태별 (전경 · 배경) 쌍이 대비 4.5 — 테마가 고를 수 있는 **색 모델 전부** (ADR-302 사다리 · `adaptive-v1`) 의 최종 팔레트에서, 각 모델의 기존 조합 행렬 (`adr302HubRules.test.ts` · ADR-344 의 것) × 밝은 · 어두운 모드로. 판정은 역할 이름이 아니라 최종 색 값으로 한다 (`on-accent` × `accent-fill` 은 한 모델에서만 통과한다). 뽑은 쌍은 `contrastPairs` 로 남겨, 테마 델타 (사용자 accent) 때 `resolveThemeSnapshot` 의 대비 경고 경로가 같은 쌍을 평가한다                                                                                                                                     | 접근성 · h9         |
| V6  | D1 · D2 칸 변경 없음 — `structure.element` · `archetype` 의 DOM 요소 · prop 선택지 (`propChoices`) · `defaultVariant` · `defaultSize` 의 값 집합이 기본 한 벌과 같다                                                                                                                                                                                                                                                                                                                                                                                                                                             | Hard 제약           |
| V7  | 값 문법과 **키** — 문자열 값은 닫힌 문법 (길이 · 토큰 참조 · 길이 식 · 닫힌 키워드 목록) 안 (`}` · `;` · `url(` · `@` · `expression(` · `\` 는 문법상 들어올 수 없다). CSS 로 나가는 키: `domOnly` raw 선택자와 부품 선택자 틀 (`partStateStyles` · `composition` 의 선택자 키) 은 **기본 한 벌의 같은 type 이 가진 것**만 (값은 바꿀 수 있고 틀은 더할 수 없다) · 속성 이름은 생성기의 속성 표 안 · 값 조건의 가지 이름은 그 type 의 D2 선택지이고 `[A-Za-z0-9_-]+`. 내장 한 벌에 새 틀이 필요하면 저장소 코드의 등록 목록 (owner type 한정 · 개수 고정) 에 올린다 — 프로젝트 저장형은 등록 목록을 바꿀 수 없다 | 신뢰 경계 (R4) · h7 |
| V8  | `tokens` 의 수치가 유한 · 범위 안 (radius ≥ 0 · 높이 > 0 · 비율 1 ~ 2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | 깨진 레이아웃 방지  |
| V9  | §4.2의 실제 공유 루트는 함께 교체하고 공통 크기·상태의 루트 출력이 같아야 한다. 필수 대상과 별칭은 기본과 동일해야 한다. 같은 판정을 기본 표에도 적용한다.                                                                                                                                                                                                                                                                                                                                                                                                                                                       | h4 · h11 · h15      |
| V10 | `$length`는 `ofHeight` · `scaled` · `center` · `em`과 해당 터치 계수만 허용한다. 길이 자리와 참조 토큰, 유한한 결과를 검사한다. §3.1의 중앙 여백 표시는 별도로 검사한다.                                                                                                                                                                                                                                                                                                                                                                                                                                         | h2                  |
| V11 | 최종 표의 모든 토큰 의존 경로가 §3.1의 대응표에 있고 양쪽에서 해석돼야 한다. 중앙 정렬은 글자·행간의 대응과 유한한 음이 아닌 여백을 검사한다.                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | h10 · h14           |
| V12 | §4.2의 대상·크기·상태별 유효 선언을 검증한다. 생성 불가, 필수 대상 소실, 명시적 값과 출력 불일치, 해석이 갈리는 생략은 거절한다.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | h3 · h12 · h15      |

검증기와 정적 게이트는 **같은 판정 함수**를 쓴다 (게이트 예외는 owner 한정 + 개수 고정 — 사용자 결정 2026-12-06).

### 4.1 조건을 읽는 소비자와 허용 범위

검사 키는 type·트리 경로·루트 또는 부품 선택자 틀·속성이다. 각 키에 해당하는 Canvas 평가 함수와 실제 전달되는 조건, DOM 선택자와 컴파일 옵션을 등록한다. 같은 상태에서 여러 경로가 읽으면 모두 평가할 수 있는 조건만 허용한다. 트리 전체를 DOM 전용으로 간주하지 않는다. DOM만 읽는 것으로 확인한 칸도 등록된 선택 대상과 컴파일 가능한 조건만 쓴다. 미등록 조합은 거절한다. 기본 표의 기존 분기를 교체 rule의 포괄적 허용 근거로 삼지 않는다.

| 트리와 속성                                                           | 실제 소비 경로와 판정                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `variants.*.paint`의 배경·전경·테두리                                 | `resolvers/paintConditions.ts:9–38`과 `resolveCatalogPaint.ts:107–113`, 배경의 `runtime/containerLayer.ts:68–82`를 대조한다. `size`·`fillStyle`은 전달될 때, `staticColor`는 실제 톤이 있을 때만 평가된다. Button은 `document/codeCatalogLibrary.ts:405–464`도 읽는다. 바깥 variant 선택은 유지하되 내부 `variant` 분기는 거절한다. `fieldButton`도 paint 입력에 없다. Token의 별도 칠은 `runtime/tokenChip.ts:75–98`에서 선택·비활성만 읽는다. |
| `structure.stateStyles.boxShadow`와 `partStateStyles`의 소유자 그림자 | `runtime/rulePaint.ts:453–483`과 `apps/builder/src/builder/catalogRuntime/canvasBinding.ts:1666–1716`은 소유자의 `variant`, 선택·비활성·quiet·invalid·hover·press·focusVisible을 읽는다. 해당 대상에서 실제로 제공되는 것만 허용하며 `isCatalogNode`는 거절한다.                                                                                                                                                                                |
| 루트 테두리·투명도·여백·글자                                          | Button 테두리 폭은 `document/codeCatalogLibrary.ts:470–490`, 비활성 투명도는 `document/ruleDefinition.ts:817`, Disclosure 위아래 테두리는 `runtime/disclosureBorders.ts:41–52`, ListBox 여백은 `runtime/boxModel.ts:27–30`, 필드 quiet는 `runtime/quietStyles.ts:65–96`, 탐색 항목 폭·굵기는 `runtime/sideNav.ts:349–351,508–510`과 `runtime/navRoute.ts:44–46`의 입력을 각각 따른다.                                                           |
| 루트·부품의 나머지 공유 속성                                          | `runtime/rulePaint.ts:243–249,433–442,510–542`의 팝오버 반경·표시기 색·포커스 외곽선, `runtime/colorControlParts.ts:139–142,172–175`의 배경·투명도, `apps/builder/src/builder/catalogRuntime/ruleShapes.ts:1240–1296`의 달력 칸·오늘 표시·기간 띠를 각각 등록한다. 예를 들어 오늘 표시는 해당 칸에서 `isToday`를 받는다.                                                                                                                        |

`DOM_CONDITIONS` 16개를 다음 두 집합으로 빠짐없이 나눈다. 분류는 상태의 성격을 나타낸다. 허용 여부는 위 소비 경로가 정한다.

| 분류                           | 조건                                                                                                                                                               | 공유 속성의 처리                                                                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 일시·환경 상태 6개             | `isFocused` · `isFocusWithin` · `isDropTarget` · `isAutofilled` · `forcedColors` · `isDragging`                                                                    | Canvas가 그리는 상태는 실제 입력이 필요하다. 그리지 않는 순간에 한해 대상별로 등록한 DOM 분기를 허용한다.                                         |
| 정지 상태에서도 참인 조건 10개 | `isEmpty` · `inPopover` · `isDialogTrigger` · `isCatalogNode` · `isLink` · `isIndeterminate` · `isToday` · `isUnavailable` · `isSelectionStart` · `isSelectionEnd` | 같은 상태를 두 소비자가 판정하는 경로만 허용한다. `isFocused`와 마찬가지로 `inPopover`도 실제 paint 입력에 존재하므로 이름만으로 판정하지 않는다. |

`CONDITIONS`와 `VALUE_CONDITIONS`도 같은 원칙을 따른다. `compileConditionTree` 호출에 `touchMedia`가 없는 경로는 `touch` 분기를 거절한다(`rule/conditionTree.ts:284–293` · `rendering/scripts/generate-css.ts:233,269,403,419`). 기기별 토큰이나 `em`의 터치 계수에는 이 제한을 적용하지 않는다. 모든 가지와 `domOnly`를 직접 순회한다. 현행 생성기가 거절하는 `domOnly` 안의 조건 중첩과 부품 트리의 `domOnly`도 거절한다.

### 4.2 생성 대상과 크기별 출력

- **루트**는 `getPrimitiveBinding`과 `buildVirtualSpecs`의 동일한 판정에서 파생한다. RAC의 `source.component`가 대소문자를 제외하고 다른 경우 해당 컴포넌트가 루트 sheet를 소유한다. 현재 TextField와 TextArea만 묶는다. 함께 쓰는 크기·상태에서 루트에 출력되는 값과 상대 식을 대조한다. TextField만 갖는 XS까지 TextArea에 강제하지 않는다. internal인 TokenField를 Token과 묶지 않는다.
- **필수 대상**은 기본 type의 루트·`classAliases`·부품 별칭·생성 여부를 고정한다. 저장형에서 기본에 있는 `classAliases`를 생략하거나 비우거나 바꾸면 거절한다. Input의 TextArea와 FieldBox는 루트에 추가로 적용할 대상이다. V7의 새 선택자 금지와 별개로 기존 대상의 소실도 막는다. `skipCSSGeneration` 등 출력 여부를 바꾸는 우회도 거절한다.
- **크기 축**에서는 누락된 칸을 0으로 채우기 전에 존재 여부를 보존한다. 기본 크기 블록과 개별 크기 블록을 함께 해석한다. 명시적 0은 이전 값을 지우는 유효한 선언이다. 다른 한 벌에서는 `gap: 0px`처럼 출력하고, shorthand와 축별 선언의 순서를 반영해 최종 행·열 값을 비교한다. 빠진 칸은 양쪽이 같은 공통값이나 초기값으로 돌아갈 때만 허용한다. 예를 들어 모든 크기와 `composition.gap`에서 간격을 제거해 두 소비자의 값이 0이면 허용한다. TextField의 크기별 gap만 제거하면 `resolvers/resolveCatalogContainer.ts:103–105`가 `generated/componentRulesTable.ts:15663`의 `--spacing-xs`를 읽어 Canvas에 4px가 남는다. 이처럼 공통값이 한쪽에만 남는 입력은 거절한다. S에서만 빼서 루트 7px가 DOM에만 남으면 거절한다. 기본 한 벌은 기존 출력 바이트를 보존한다.
- **검사 시점**은 저장·가져오기·명령에서 후보를 적용하기 전이다. V3·V9·V11·V12의 판정 데이터와 계산 함수는 공용으로 두고 생성기 의존성은 분리한다. 내장 빌드와 Builder의 프로젝트 한 벌 생성 단계에서 전체 CSS를 실제로 생성해 대상·선언과 판정 결과를 대조한다. 예외나 불일치가 나면 저장·전환·전달 전에 중단한다. Preview와 Publish 실행 환경에는 결과 CSS와 공용 판정만 보낸다.

## 5. 단계

### Phase 0 — 목록 · 측정

- §2.9의 측정 2건과 확인 5건을 마치고 토큰·소비자·선택 대상 목록의 기준선을 확정한다.
- 산출: 이 문서 §2 갱신. 코드 변경 없음.

### Phase 1 — 기본 한 벌에 이름 붙이기 (동작 변경 0)

선행: §2.10 의 기존 실패 (Card Content `gap: 8px`) 가 해소돼 `componentRulesTable.static` 이 통과하는 기준선 — `ab492a17fa` 에서 해소 (`var(--spacing-sm)`, 58/58 · 2026-12-14).

| 변경                                                                                                                                | 대표 파일                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 한 벌 타입과 기본 표·활성 표를 정의한다.                                                                                            | 신규 `packages/shared/src/catalog/designSystem/{types,spectrum2,active}.ts`                                                                                         |
| resolver가 최종 표를 읽도록 하고 표 직접 읽기 21개 파일과 값 모듈 소비처를 연결한다. 모듈 로드 시점에 굳는 값은 지연 계산한다.      | `catalog/resolvers/resolveComponentRule.ts` · `resolveCatalogContainer.ts` · `utils/fillSizingTree.ts` · §2.1–2.3                                                   |
| `buildCodeCatalogLibrary(theme, designSystem)`이 후보 토큰을 사용한다. 캐시에는 §3의 입력을 반영한다.                               | `catalog/document/codeCatalogLibrary.ts` · `catalogRuntime/library.ts` · `preview/catalog/catalogPreviewApp.ts` · `apps/publish/src/App.tsx`                        |
| 한 벌에서 시작하는 snapshot·설치 맵·복원·DOM 변수에 spacing을 연결한다.                                                             | `catalog/runtime/resolveThemeSnapshot.ts` · `themeMaps.ts` · `themeVarsCss.ts` · `domView.runtime.ts`                                                               |
| `CSS_SPACING_PX` 복사와 Canvas 하드코딩을 토큰·rule 참조로 바꾼다. 수동 CSS와 미교체 type을 포함한다.                               | `catalog/document/rulePartRules.ts` · `manualBoxRules.ts`                                                                                                           |
| 표 직접 읽기·값 모듈 import·S2 식·토큰 복사·Canvas 숫자 다섯 부류의 허용 목록과 개수를 고정한다.                                    | 신규 `catalog/__tests__/adr345RuleReadGate.static.test.ts`                                                                                                          |
| 생성기 입력을 한 벌 인자로 분리한다. 중앙 정렬 판정과 크기별 선언의 존재 여부를 보존하되 기본 CSS 출력과 기존 숫자 검사를 유지한다. | `packages/rendering/scripts/generate-css.ts` · `src/renderers/utils/controlPadding.ts` · `src/renderers/CSSGenerator.ts` · 신규 `src/renderers/catalogCssInputs.ts` |
| 실제 binding의 루트 소유자와 기본 별칭·생성 여부를 정적 검사한다.                                                                   | 신규 `catalog/__tests__/adr345SharedRoot.static.test.ts`                                                                                                            |
| 토큰 대응표와 속성별 소비자 목록을 정의한다. 실제 참조·호출부와 대조해 미등록 경로, DOM 조건의 누락·중복을 실패시킨다.              | 신규 `catalog/designSystem/{tokenDependencies,conditionConsumers}.ts` · `catalog/__tests__/{adr345TokenDependencies,adr345ConditionConsumers}.static.test.ts`       |
| `adr345*` · `d3S2Alignment` · `componentRulesTable.static`을 preflight에 연결하고 기본 한 벌의 계약을 명시한다.                     | `package.json` · `scripts/codex/` · `ssot-hierarchy.md` · `css-tokens.md` · `component-design` · `d3S2Alignment`                                                    |

Phase 1 추정은 신규 약 8개에서 **12개**, 변경 약 42개에서 **44개**로 늘었다. 대응표·소비자 목록과 정적 검사 2개를 신설하고, 기존 생성 입력 분리에 더해 `controlPadding.ts`와 `CSSGenerator.ts`를 수정한다. G0에서 실제 경로의 중복을 제거해 다시 센다. 수동 CSS 처리 방식과 첫 내장 한 벌의 대상이 미확정이므로 Phase 2 이후의 총 파일 수는 확정하지 않는다.

### Phase 2 — 두 번째 한 벌을 받는 경로

| 변경                                                                                                                                                            | 대표 파일                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 테마에 `designSystem`을 추가하고 명령·계약 버전을 갱신한다(+1). 지정이 없으면 기본이다.                                                                         | `types/catalog-style.types.ts` · `theme/themesCollection.ts` · `catalog/commands/project.ts` · `document/types.ts` · `document/validation.ts`   |
| 후보 입력으로 라이브러리·sheet를 준비하고 전환·복귀·실패 복원 시 테마 재설치와 함께 처리한다.                                                                   | `catalog/runtime/theme.ts` · `catalogRuntime/library.ts` · G0의 세션 경로                                                                       |
| §3.1의 파생값과 §4.2의 크기별 출력을 적용한다. 내장 한 벌은 빌드 때 최종 표 전체로 만든다. 수동 CSS와 생성 CSS의 기존 순서를 지키며 기본 생성 sheet를 대체한다. | 신규 `catalog/designSystem/css.ts` · `catalog/runtime/domView.runtime.ts` · `packages/rendering/src/renderers/CSSGenerator.ts` · G0의 로드 경로 |
| 수동 CSS의 교체 대상 선언은 사용자 결정 1에 따른다. 미교체 type도 토큰 대응표와 실제 우선순위로 검사한다.                                                       | `components/styles/index.css` · `components/styles/*.css` · `catalog/document/manualBoxRules.ts`                                                |
| `validateDesignSystem`과 `hydrateDesignSystem`을 구현하고 V1–V12를 내장 한 벌 전수와 §6.1의 독립 입력에 적용한다.                                               | 신규 `catalog/designSystem/{validate,hydrate}.ts` · `catalog/__tests__/adr345*.test.ts`                                                         |
| G2에서 실제 전환과 복귀, 수동 CSS 포함 최종 화면을 검증한다.                                                                                                    | 신규 `apps/builder/tests/adr248-g3/adr345DesignSystemParity.browser.test.ts`                                                                    |

### Phase 3 — shadcn 계열 한 벌 · 입력 skill · 고르는 화면

- 한 벌 데이터 `catalog/designSystem/shadcn/{tokens,rules}.ts` + 출처 fixture + 대조 게이트 (사용자 결정 4 · 5).
- 저장소 skill `.claude/skills/design-system/SKILL.md` (`.agents/skills` 심링크 · `INDEX.md`) — 절차: 원본 토큰 → 저장소 토큰 이름 대응표 → 모양 차이를 type 단위 rule 로 → `validateDesignSystem` → Components 페이지에서 `cross-check`. 금지: CSS · `:root` 토큰 직접 작성.
- Themes 패널의 축 (사용자 결정 7) · Components 페이지 다시 그리기.
- G3 의 「두 번째 표본」 = skill 절차만으로 만든 작은 한 벌 (type 3 개 이상) 이 검증기를 통과하는지.

### Phase 4 — 프로젝트에 저장되는 한 벌

- 문서 `designSystems` 묶음 (`themes` 옆, **저장형** — §3) · 명령 `createDesignSystem` · `removeDesignSystem` · 가져오기 (사용자 결정 8) · 계약 버전 +1. 로드 때 `hydrateDesignSystem` 으로 실행형을 만든다.
- CSS: Builder 가 실행 시 최종 표 전체의 sheet 를 생성해 Preview 로 전달 (기존 `postMessage` 경로 · origin 검증), publish 단계가 결과물에 그 한 묶음을 싣는다. Preview · Publish 번들에 생성기 없음.
- G4에서 §6.1의 높이·터치 계수·크기별 0·필수 별칭을 저장 전후에 대조한다. 입력·가져오기·로드에서 필수 대상 삭제, 임의 선택자와 속성 키, CSS 주입을 거절한다. 명령 성공은 History 한 단계이며 실패하면 기존 문서·sheet를 유지한다.
- 프로젝트 가져오기 (`runtime/exchange.ts`) 가 한 벌을 `validateDesignSystem` 으로 검사 · `security-audit` skill 의 신뢰 경계 목록에 추가.
- AI 도구: 한 벌 넣기 명령을 `agentHost` 표면에 (기존 명령 표면 규칙을 따른다).

## 6. 게이트의 측정 조건

[measurement-validity.md](../../../.claude/rules/measurement-validity.md) §1 의 다섯 질문에 대한 답이다.

| 질문             | G2 · G3 시각 비교                                                                                                                                                                                                                                                                                                                                     | G5 성능                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Q1 측정 대상     | Components 페이지의 원본 전수와 §6.1의 독립 입력                                                                                                                                                                                                                                                                                                      | 합성 600노드는 규모 측정에만 쓴다.                           |
| Q2 불리한 경우   | 교체한 type 이 교체하지 않은 type 안에 놓인 조합 (Button in Table · field in Dialog) · 다크 모드 · 터치 벌 · 수동 CSS 가 있는 type · **0 으로 바꾼 값과 뺀 선언** · **루트 클래스 공유 묶음** (TextField · TextArea 나란히) · **토큰 값은 같고 참조만 바꾼 rule** (같은 세션 전환 → 복귀) · **교체하지 않은 type 에 닿는 토큰 변경** (spacing · 높이) | 한 벌 전환 직후 편집 · 전환 → 되돌리기 반복 · CPU 4×         |
| Q3 대조군        | 같은 노드의 기본 한 벌 캡처 · 같은 한 벌로 라이브러리를 새로 만든 세션 (전환한 세션과 값이 같아야 한다)                                                                                                                                                                                                                                               | 같은 문서 · 같은 세션의 테마 전환 (before / after 교대 3 쌍) |
| Q4 소비 경로     | 정적 게이트 (우회 읽기 0) + 원복 RED (resolver 를 기본으로 되돌리면 시각 비교가 실패해야 한다)                                                                                                                                                                                                                                                        | `--call-counts` 로 rule 읽기 호출 수 확인                    |
| Q5 oracle 독립성 | 저장형과 수식에서 직접 구한 기대값을 실제 DOM의 `getBoundingClientRect` · `getComputedStyle`과 Skia 노드 속성에 각각 대조한다. 미교체 type도 포함한다.                                                                                                                                                                                                | Chrome trace의 프레임 시간을 쓴다.                           |

측정 기록에는 기기·DPR·`visibilityState`·CPU 배율·힙 상태를 남긴다. 사용자 Chrome은 CPU 4×다.

### 6.1 G2 입력과 기대 결과

내장 한 벌을 모두 검사한다. 아래 각 행은 독립적으로 기본 한 벌에서 시작하며 지정하지 않은 토큰은 기본값이다. 거절 사례에서는 입력 경로와 이유를 확인하고 기존 세션·문서·sheet가 그대로인지 검사한다.

| 입력                                                                                                                                                                         | 기대 결과                                                                                                                                                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 토큰은 같고 Button M 반경 참조만 `radius.full`에서 `radius.md`로 바꿔 같은 세션에서 전환·복귀한다.                                                                           | Skia와 DOM이 9999 → 8 → 9999로 바뀌고 새 세션과 같다. 테마 재설치 또는 resolver 연결을 원복하면 검사가 실패한다.                                                                                                              |
| `rules={}`로 `height.M`만 32 → 40으로 바꾼다. 교체 Button에는 중앙 정렬과 명시적 0을 따로 시험한다.                                                                          | 전체 생성 입력(현재 162개)에서 예외가 없다. desktop 기본 상태 Button은 7 → 11, Badge는 6 → 10이다. 명시적 0은 0이다. 기기·테두리 상태별로 식과 결과를 확인한다.                                                               |
| `rules={}`에서 `spacing.md`만 12 → 20, 별도 입력으로 `spacing.lg`만 16 → 24로 바꾼다.                                                                                        | GridListItem 좌우는 20px이고 열 간격 0과 아래 테두리 1px는 유지된다. 두 번째 입력에서 Dialog의 ButtonGroup 위 여백과 가로 compact·hide TabList 간격은 24px다. 수동 CSS 포함 순서와 복귀값도 확인한다.                         |
| TextField와 TextArea를 나란히 두고 모든 크기의 gap을 0으로 지정하거나 모두 생략한다. 별도로 S만 0, M은 7로 둔다.                                                             | 위쪽 라벨에서 전 크기 0은 간격 0이다. 생략은 `composition.gap`까지 빼면 0, TextField에만 공통값 4px가 남으면 거절한다. 혼합 입력은 두 type 모두 S 0과 M 7이다. S만 생략해 결과가 갈리는 입력과 한쪽만 교체한 입력은 거절한다. |
| Token과 TokenField를 각각 단독으로 바꾼다. Input은 기본 별칭을 유지한 경우와 생략·빈 배열·일부 삭제·추가한 경우를 나눈다.                                                    | 두 독립 루트가 서로의 값을 강제하지 않는다. 정상 Input의 입력칸과 FieldBox에 테두리·여백이 적용되고 TextArea M 3행은 기본 치수에서 68px다. 별칭 변조는 모두 거절한다.                                                         |
| Button의 `variants.primary.paint`에 내부 `variant.primary`, `isCatalogNode`, 컴파일 옵션 없는 `touch`를 각각 넣는다. 루트와 소유자 부품 그림자에도 `isCatalogNode`를 넣는다. | 모두 생성 전에 거절한다. 정상 대조군의 비활성 칠과 선택 상태 그림자는 해당 경로에서 양쪽의 전경·배경·그림자가 기대값과 같다. DOM 조건 16개 각각에 대해 §4.1의 대상별 허용·거절을 검사한다.                                    |
| D1·D2 변경, 미해석 토큰, 색 리터럴, 두 색 모델의 `on-accent` × `accent-fill`과 `on-accent-fill` 대조군을 넣는다.                                                             | 잘못된 입력과 한 모델에서라도 대비에 미달한 쌍은 거절한다. 정상 쌍은 통과하고 사용자 델타 이후에는 최종 팔레트 경고를 확인한다. 교체 대상 수동 선언은 rule로 옮겼거나 해당 한 벌에서 적용되지 않아야 한다.                    |

### 6.2 정적 검사와 대조군

G1에서 `DOM_CONDITIONS`와 §4.1 두 집합의 합집합이 같고 교집합은 비어 있어야 한다. 토큰 참조와 소비자 호출부를 새로 추가하고 대응표를 갱신하지 않으면 검사에 실패해야 한다. 기본 한 벌의 바이트 검사와 중앙 여백 숫자 검사를 유지한다. G2에서는 같은 layer의 수동 CSS 앞뒤 순서를 바꾼 대조군, 명시적 0 출력을 없앤 대조군, 하드코딩을 복원한 대조군에서 각각 해당 검사가 실패하는지 확인한다.

## 7. 수용한 한계

- 코드가 모양을 계산하는 Gantt·EventCalendar·Timeline·StepList·Rating은 기본 모양을 쓴다. 수동 CSS나 Canvas 하드코딩이 남은 type의 직접 교체는 V1을 따른다. 공통 토큰 변경은 이 경우도 두 소비자에 전달해야 한다.
- TextField와 TextArea는 함께 교체한다. Token과 TokenField는 각각 교체할 수 있다. 필수 별칭은 보존하며 프로젝트 저장형은 새 선택자 틀을 추가할 수 없다.
- 조건은 §4.1에서 실제 소비가 확인된 경로에 한정한다. 출력이 갈리는 속성 생략은 거절한다. 중앙 정렬 식은 공유하며 교체한 크기는 명시적 여백도 쓸 수 있다.
- 내장 한 벌마다 생성 sheet 한 묶음이 추가된다. DOM 변경이 필요한 모양은 표현하지 못한다. 색 역할 파생을 공유하는 권장안을 택하면 다른 색 체계는 역할 이름이 대응하는 범위에서 옮긴다.

## 8. 사용자 결정 (본문 표의 부연)

- **1 수동 CSS**: 대상 type 의 수동 선언이 생성기로 표현 가능하면 rule 로 옮기고 (기본 한 벌의 생성 CSS 바이트는 달라지므로 G1 이후 Phase 2 에서), `::before` content 처럼 못 내는 것은 `:where(:not([data-design-system]))` 류 scope 로 기본 한 벌에만 건다.
- **5 shadcn 출처**: registry (`https://ui.shadcn.com/r/…`) JSON 과 `create` 의 style 정의를 스냅샷 fixture 로 두고, 한 벌의 토큰 값 · 대표 치수가 그 fixture 와 같은지 대조한다. 어느 style (Vega 등) 을 기준으로 할지 포함.
- **9 5 type**: 옮기려면 각 모듈의 매개 값을 `ComponentRule` 칸으로 올리는 선행 작업이 필요하다 — 이 ADR 범위 밖.

## 9. 조사 (2026-12-14, 공개 문서 읽기 — 실행 확인 없음)

| 출처                                                                              | 확인한 것                                                                                                                                                                                                                                                                                           |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MUI 「Themed components」 (`mui.com/material-ui/customization/theme-components/`) | 테마 `components.<MuiName>` 의 `defaultProps` · `styleOverrides` (slot 별 CSS 객체) · `variants` (`{ props, style }`). 구조 변경은 별도 문서 주제 — 이 페이지는 props 기본값과 스타일만 다룬다.                                                                                                     |
| Chakra UI 「Recipes」 · 「Slot Recipes」 (`chakra-ui.com/docs/theming/…`)         | `defineRecipe` (`className` · `base` · `variants` · `compoundVariants` · `defaultVariants`) · `defineSlotRecipe` (+ `slots`). system config 의 `theme.recipes` · `theme.slotRecipes` 에 두고 key 로 조회. 「다른 테마가 recipe 를 교체한다」 는 문서에 명시가 없고 key 조회 구조에서 추론한 것이다. |
| shadcn/ui changelog 2025-12 「npx shadcn create」                                 | style 5 (Vega · Nova · Maia · Lyra · Mira). 고르는 축: 컴포넌트 라이브러리 (Radix · Base UI) · 아이콘 · 기본 색 · 테마 · 글꼴. 「색만 바꾸지 않고 컴포넌트 코드를 다시 쓴다 — 글꼴 · 간격 · 구조」. 이후 항목에 style 8 · React Aria 지원 언급 (2026-10).                                           |
| Design Tokens Format Module 2025.10 (`designtokens.org`)                          | 토큰 JSON 형식 (`$value` · `$type` · 별칭 `{a.b}` · 묶음). 토큰 형 (color · dimension · shadow · typography …) 까지. 컴포넌트 단위 모양은 범위 밖 (읽은 초안 요약 기준).                                                                                                                            |
| 저장소 메모리 (2026-11-06 조사)                                                   | 테마 UI 는 프리셋 먼저 (Wix · Squarespace · Canva) · shadcn `preset.ts` 닫힌 10 필드 · dotUI 프리셋 = Origin 대비 diff.                                                                                                                                                                             |
