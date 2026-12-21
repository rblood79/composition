# ADR-345 breakdown — 디자인 시스템 한 벌

> 본문: [ADR-345](../completed/345-design-system-set-d3-values-and-shape.md). 이 문서는 구현 상세 · 실측 · 조사의 정본이다.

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

### 2.12 G0 결과 (2026-12-14)

HEAD `fda3dffd7f` (작업 트리 변경 = 이 ADR 문서뿐). 측정 2건은 headless Chrome 158 · DPR 1 · `visibilityState` visible · CPU 1× · 4× (`Emulation.setCPUThrottlingRate`) 에서 잰 것이고, 확인 5건은 코드 읽기 (확인 3 · 4 · 5 는 하위 조사에 맡기고 실행자가 핵심 근거를 다시 읽어 대조) 다. 소스 변경 0 — 임시 측정 파일은 실행 뒤 지웠다. 측정 산출물은 `.agent/runs/adr345-phase0/` (로컬 전용).

**측정 1 — 브라우저 CSS 생성 시간** (vitest browser · prettier 제외 · 7 회 중앙값):

| 단계                                   |        CPU 1× |            CPU 4× |
| -------------------------------------- | ------------: | ----------------: |
| `buildVirtualSpecs`                    |        0.6 ms |            2.2 ms |
| 162 type 전체 생성 (886,443 B)         |        8.7 ms |           31.7 ms |
| 가장 무거운 type                       | Button 1.3 ms | LinkButton 6.4 ms |
| `buildCodeCatalogLibrary` (라이브러리) |       43.2 ms |          164.4 ms |

한 벌 전환의 비용은 생성보다 라이브러리 재구성이 크다 (4× 에서 164 ms) — 아래 확인 2 의 「한 벌 id + revision 단위 사전 구성 · 캐시」 근거다.

**측정 2 — 테마 전환 기준선** (합성 600 노드 · 테마 20 회 전환 · 조건마다 새 context 3 개 · 오류 0. Q1: 규모 측정 전용. 지표는 ADR-344 하니스와 같은 `setActiveTheme` 명령 시간 · render span — ADR-344 의 수치는 다른 세션이라 재사용하지 않는다):

| 조건       | `setActiveTheme` p50 | 명령 p95  | render span p95 (3 context) |
| ---------- | -------------------: | --------- | --------------------------- |
| 1× 첫 전환 |         12.0–12.5 ms | 18.7–20.1 | 18.5 / 17.2 / 16.8          |
| 1× 편집 뒤 |         12.1–12.7 ms | 15.0–15.8 | 14.8 / 14.7 / 14.3          |
| 4× 첫 전환 |         47.5–49.6 ms | 69.9–73.3 | 71.5 / 71.6 / 71.8          |
| 4× 편집 뒤 |         48.4–54.0 ms | 62.0–68.7 | 64.6 / 59.0 / 57.3          |

G5 의 대조군이다 — 한 벌 전환은 같은 하니스 · 같은 조건에서 이 표와 나란히 잰다 (2 배 초과 시 수리).

**확인 1 — CSS 순서와 교체 위치**: `styles/index.css` (291 줄) 는 생성 import 138 과 수동 import 38 이 섞여 있고, 생성 sheet 전부와 수동 42 파일이 같은 `@layer components` 라 **우선순위는 import 순서**다. 생성 sheet 를 뒤에 덧붙이면 순서가 깨진다. 교체 단위는 「같은 순서를 따르는 components 묶음 전체 — 한 벌의 생성 경로로만 바꿔 끼운 것」 이고, 순서 목록은 `styles/index.css` 에서 파생한다 (손으로 적지 않는다). `runtime-theme-vars` style 요소 (`domView.runtime.ts` `applyCatalogPreviewTheme`) 도 같은 전환에서 바꾼다. → Phase 2 `designSystem/css.ts`.

**확인 2 — 세션 라이브러리 교체**: 교체 경로가 있다. 지연 계산 대안은 쓰지 않는다. 필요한 것:

- `graph.ts` 의 `codeLibrary` 를 바꾸는 API — `readonly` 해제 · `forkedLibrary` 캐시 무효화 (지금은 override 변경 때만 비운다, `:1139` · `:1148`) · 생성자에서 한 번 계산하는 `libraryDependents` 재계산 · 계약 버전 확인.
- 교체는 테마 `consumeStep` (`workspace.ts:348–386`) 안에서 `state.install()` · `createThemedRoot` 와 함께, 실패 시 같은 rollback.
- 라이브러리 구성이 비동기이고 무거우므로 (측정 1) 한 벌 id + revision 단위로 미리 만들고 캐시한다.
- Preview (`catalogPreviewApp.ts:69`) · Publish (`App.tsx:211`) 는 문서를 읽기 전에 라이브러리를 만든다 → 활성 테마의 한 벌을 먼저 읽고 만든다 (Phase 2).
- 토큰 값은 이미 테마를 따른다 (`resolver.ts:2738` → `catalogTokenValue` 가 `ref` 로 설치된 값을 다시 읽음). 굳는 것은 rule 참조와 `sourcePixels` 의 px (`codeCatalogLibrary.ts:161–173`) 다.

**확인 3 — Canvas 하드코딩 · 토큰 복사본**:

| 분류                                          | 건수 |
| --------------------------------------------- | ---: |
| a1 지금 값이 갈림 (토큰을 바꾸면 한쪽만 변함) |   32 |
| a2 rule 교체가 닿지 않음                      |   28 |
| a3 양쪽 리터럴                                |    7 |
| a-seed 한 벌 `tokens` 가 대신할 기본값 복사   |    4 |
| c 생성기 · 렌더러 기본값                      |   23 |
| b 한 벌과 무관 (개별 기재분)                  |   21 |

- `manualBoxRules.ts` 가 a 71 건 중 43 건이다. 수동 CSS 는 토큰 변수, Canvas 는 숫자.
- **spacing 이 유일한 미설치 축**이다 — `themeMaps.ts:25–34` 의 맵 8 개에 없고 Canvas 는 정적 객체와 모듈 로드 복사 `CSS_SPACING_PX` (`rulePartRules.ts:350–360`, rule 사용 82 곳) 로 읽는다. a1 32 건 중 24 건이 spacing. 설치 맵에 넣어도 `manualBoxRules` · `EVENT_CALENDAR_LIST` 의 숫자는 따로 바꿔야 한다.
- seed 가 세 곳 — `themeMaps.ts` `CODE_VALUES` · `resolveThemeSnapshot.ts` `SEED_*` · `radiusScaleToSkia.ts` `RADIUS_BASE_PX` (radius 는 뒤가 앞을 덮는다). `{size.*}` 는 seed 없이 S2 상수 (`device.ts`) 에서 매번 계산해 Toast · field-button · `height-sm` · bar `min-width` 같은 파생 토큰이 한 벌의 `controlHeight` 를 받을 길이 없다.
- TabList · Tab 이 `TYPE_CONTAINER_VARIANT_AXES` (`rulePartRules.ts:1713–1735`) 에 없어 `manualBoxRules.ts:971–1008` 이 gap 24 / 16 · margin 12 · Tab `minHeight` 32 / 48 을 다시 적었다 (터치 배율도 잃는다). 축을 등록하면 지울 수 있다.
- 모듈 로드 · 지연 memo 로 rule 을 굳힌 곳: `ganttBarColors` · `sideNav` `ROW_PARTS` · `containerLayer` · `implicitStyles` (overflow · boxShadow memo). Toast `S2_TOAST_EDGE` 가 rule 리터럴을 다시 적었다.

**확인 4 — 수동 CSS 의 토큰 도달 경로**:

- 48 파일 중 사용자 번들에 실리는 것 40 (묶음 진입 3 포함). 화면 밖 8 = 고아 3 (`PerformanceDashboard.css` · `styles/Icon.css` · `components/theme.css` — importer 0) + 빌더 전용 5 (`ComponentList.css` → `CatalogComponentsPanel` · `builder-listbox-section.css` · `ColorArea.css` · `ColorSlider.css` · `ColorWheel.css` → `widgets/index.css` → `main.tsx:45`). **§2.6 정정**: `CollectionErrorState.css` 는 번들에 실린다 (`styles/index.css:60`). 그 class 를 내는 곳이 `ListBox.tsx:313–330` 의 `enableVirtualization` 분기뿐이고 catalog 는 그 prop 을 넘기지 않아 「실리지만 죽은 선택자」 다.
- 수동 선언 대부분은 지금 화면에 닿지 않는다 — primitive binding 요소는 `catalogDomStyle` (`domBinding.runtime.ts:1211`) 이, structure 없는 rule (Cell · Column · Tag · TagList · TagGroup · Tree · GridList · ColorPicker · Image) 은 record 전체를 inline 으로 내고 (`authoredStyle`), 부모 part rule 값도 작성값으로 inline 이다 (`libraryVisual.ts:522–541`). 사용자 화면 쪽 토큰 선언 340 의 판정: DEAD 81 · 생성 sheet 에 짐 83 · inline 에 짐 102 · 자식 inline 글자에 가려짐 34 · 소비 선언 없음 8 · **수동 CSS 가 이김 32**.
- **§3.1 대응표 필수 (B)**: 선언 4 · (토큰 × 칸) 6 쌍 · type 3 · Canvas 숫자 자리 약 11 곳. 모두 spacing 이다.

  | #   | 수동 CSS                                        | Canvas                                             |
  | --- | ----------------------------------------------- | -------------------------------------------------- |
  | B1  | `GridList.css:103` spacing-sm · spacing-md      | `manualBoxRules.ts:455–458` (8 · 12) — round 2 h14 |
  | B2  | `Tree.css:57` spacing-2xs (gap)                 | `manualBoxRules.ts:879` · `:906` (2)               |
  | B3  | `Tree.css:61` spacing-xs · spacing-sm (padding) | `manualBoxRules.ts:881–882` · `:907–911` (4 · 8)   |
  | B4  | `CalendarCommon.css:172` td spacing-2xs         | `skiaPrimitives.ts:2077` `CELL_PAD = 2`            |

  후보 D 10 선언 (확인 필요) 을 모두 넣으면 최대 약 16 쌍, 양쪽 숫자라 지금은 대칭인 B′ 9 자리까지 넣으면 약 25 자리다. 위 수는 기본 root 글자 크기 16 (`fontDefaults.ts:106–110`) 전제다.

- **spacing 은 DOM 에도 토큰 설치 경로가 없다**: `--spacing-*` 는 정적 sheet 의 rem (`shared-tokens.css:79` `--spacing-sm: 0.5rem`) 이고 snapshot (`resolveThemeSnapshot.ts`) 은 spacing 을 내지 않는다. 그래서 DOM spacing 은 테마 base font size (`domView.runtime.ts:48`) 를 따라 움직이고 Canvas 는 `ROOT_FONT_PX = 16` (`rulePartRules.ts:364`) 으로 고정이다 — 지금도 base font size 를 바꾸면 DOM spacing 만 움직이는 경로가 있다. Phase 1 은 snapshot 이 `--spacing-*` 를 한 벌의 표에서 rem runtime 변수로 낸다 (아래 「Phase 1 계약」).
- radius · 글자 · 테두리 폭은 runtime 테마 변수로 양쪽에 닿는다 (`resolveThemeSnapshot.ts:343–348` · `:464–470`). shadow 는 명시 델타일 때만 나간다.
- 한 벌 형식에 이름이 없는 CSS 전용 spacing: `--spacing` (`Link.css:9`) · `--spacing-3xs` · `--spacing-0`. `Field.css:23` 의 `--spacing-2` 는 정의가 없는 변수다.
- 생성기 파생식 (`s2ControlPaddingY` · `ofHeight` · `scaled` · `em` · `centerPadding`) 과 빌드 때 숫자로 굳는 행간 비율은 한 벌을 바꾼 뒤 라이브러리를 다시 만드는 경로 (확인 2) 가 필요하다.

**확인 5 — 루트 · 별칭 · 크기 선언 · 조건 소비자**:

- binding 196 · RAC 36 · 이름이 다른 것은 TextArea → TextField 하나 (round 2 h11 과 같다). TextArea 와 TextField 의 루트 출력은 height 하나만 다르다 (none 대 0 → 둘 다 auto). `classAliases` 는 Input 의 `["TextArea", "FieldBox"]` 하나뿐 (`componentRulesTable.ts:8333`).
- 크기 블록이 칸이 없으면 생략하는 선언: font-size · line-height · font-weight · letter-spacing · border-width · width · min/max 폭 · min-height · column-gap · `--icon-size` · `--icon-gap`. gap 은 0 이면 생략. `border-radius: ;` 빈 선언이 생성 sheet 5 장에 있다 (무효 선언이라 무해).
- 지금 표에서 기본 크기 값이 다른 크기로 새는 칸은 1 곳 — Accordion XL 의 `fontSize` (`componentRulesTable.ts:6861` 블록). 생성 CSS 는 M 의 `text-sm` 이 남고 Canvas 는 부모에서 상속한다. 자식이 글자를 상속할 때만 보인다 (LOW).
- 어휘: `CONDITIONS` 17 · `DOM_CONDITIONS` 16 (§4.1 의 6 + 10, 합집합 16 · 교집합 0) · `VALUE_CONDITIONS` 5. 조건 트리 815 개 (paint 360 · stateStyles 268 · partStateStyles 187) → 검사 키 623 — Canvas 평가 함수가 있는 252 · 없는 371.
- `touch` · `domOnly` 중첩 · 중첩 variant 사용 0. `compileConditionTree` 호출 4 곳 모두 `touchMedia` 없음.
- `conditionTree.ts:41` 의 주석 (DOM 조건은 Canvas 조건 집합에 들어가지 않는다) 은 사실과 다르다 — `paintConditions.ts:19,21` 이 `isFocused` · `inPopover` 를 넘기고 `isFocusWithin` · `isToday` 도 Canvas 입력에 있다. §4.1 의 「이름이 아니라 실제 입력으로 판정」 근거다.
- `rootSelectors[*].forcedColors` (17 곳) 는 조건의 두 번째 형식이다 — V3 · V7 이 함께 다룬다.
- Checkbox `isIndeterminate` 는 Canvas 에서 `isSelected` 로 바뀐다 (`rulePaint.ts:325–336`) — 교체 rule 이 두 상태를 다르게 칠하면 갈린다 (V3 등록 대상). quiet picker trigger 는 코드 리터럴로 그린다 (`ruleShapes.ts:914–927` · `boxModel.ts:246–252`).
- 소비자 목록 초안 (623 행) 은 grep 으로 만든 것이라 G1 게이트용으로는 평가 함수의 export 에서 다시 만든다.

**지금도 갈리는 후보 (ADR-345 와 무관 · GridList 루트만 화면 확인)**:

| 후보                                                                          | 근거                                                                                                                                                                                                                                                                                                                                                                                                                     | 처리                                                                                            |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| ~~GridList 루트 모서리 DOM 10 · Canvas 8~~ — **반증**                         | 화면 확인 (2026-12-14, dev Builder · 새 프로젝트에 GridList 하나 · Preview 창): DOM 루트는 inline `border-radius: 10px` (rule `{radius.lg}` → record) 로 `GridList.css:20` 을 이긴다. Canvas 가 읽는 record visual 도 `radius: 10` 이다. `manualBoxRules.ts:322` 의 8 은 record 까지 오지 않는 죽은 숫자다 (확인 3 의 판정은 이 덮어쓰기를 보지 못했다). 둘 다 10 이라 대칭이고, S2 ListView 의 8 과 다른 것은 값 문제다 | 비대칭 아님. S2 와의 값 차이 (10 대 8) 와 죽은 숫자 정리는 Phase 1 의 우회 읽기 게이트가 다룬다 |
| GridList 묶음 머리 · EventCalendar 목록 머리 모서리                           | `manualBoxRules.ts:362` 의 part `radius: 8` (part 는 `rulePartRules.ts:2422,2456` 이 실제로 읽는다) · `GridList.css:84` `var(--radius-lg)`                                                                                                                                                                                                                                                                               | G2 브라우저 대조 (묶음이 있는 GridList · EventCalendar 목록 보기)                               |
| Radius preset 이 `md` 가 아니거나 radius 델타가 있는 프로젝트의 모서리 a1     | snapshot 이 `--radius-*` 를 배율로 내고 (`resolveThemeSnapshot.ts:305–308`) Canvas 는 8 · 4 고정                                                                                                                                                                                                                                                                                                                         | 아래 「Phase 1 계약」                                                                           |
| `base-line-height` 델타가 있는 테마의 줄 높이 (C9 · C12 · C16)                | DOM 은 root `snapshot.base.lineHeight` 상속 (`domView.runtime.ts:49`), Canvas 1.5                                                                                                                                                                                                                                                                                                                                        | 아래 「Phase 1 계약」                                                                           |
| base font size 를 바꾼 테마의 spacing                                         | 위 확인 4                                                                                                                                                                                                                                                                                                                                                                                                                | 아래 「Phase 1 계약」                                                                           |
| `Link.css:9` gap · `Tree.css:63` 행 모서리 `radius-sm` (rule `{radius.none}`) | 확인 4 의 D                                                                                                                                                                                                                                                                                                                                                                                                              | G2 브라우저 대조                                                                                |
| Accordion XL `fontSize` 누락                                                  | 확인 5                                                                                                                                                                                                                                                                                                                                                                                                                   | LOW — 칸을 채우면 기본 CSS 바이트가 바뀌므로 Phase 1 밖                                         |

확인 4 의 B (6 쌍) · D (10 선언) 수는 cascade 스크립트의 1 차 판정을 코드로 다시 읽은 값이고, LOSES 83 중 일부는 스크립트 판정을 그대로 받았다. Phase 1 의 대응표 게이트는 이 수에서 시작하지 않고 실제 참조 (사용자 화면 쪽 토큰 선언 전부 + Canvas 숫자 자리) 에서 만든다 — 최종 수는 G2 가 확인한다.

**Phase 1 계약 — 「동작 변경 0」 의 범위 (실행자 판정 2026-12-14)**:

- S2 설치본은 spacing 과 radius 를 `pxToRem` 으로 낸다 (`@react-spectrum/s2` 1.8.2 `style/spectrum-theme.ts:361` · `:525–528`) — S2 의 값은 root 글자 크기를 따라 커진다. 지금 DOM spacing 이 rem 인 것은 S2 의 형과 맞고, base font size 가 16 이 아닐 때 고정 16 으로 계산하는 Canvas 가 어긋난 쪽이다. radius 는 snapshot 이 px 로 내 base font size 와 무관하다 (양쪽 같음).
- 그래서 Phase 1 은 spacing 을 **rem 그대로** 낸다 — 한 벌의 `tokens.spacing` (px) 을 snapshot 이 `px / 16` rem 변수로 내고, Canvas 는 같은 표를 설치 맵에서 읽는다. root 16 에서 두 값은 지금과 같고, base font size 를 바꾼 테마의 DOM 도 지금과 같다. Canvas 가 root 글자 크기를 따라가게 하는 수리는 **Phase 1 밖의 별도 fix** 다 (spacing 만이 아니라 rem 으로 정의된 다른 생성 CSS 값도 함께 봐야 한다).
- G1 의 「바이트 · 값 동일」 은 **기본 테마 + 기본 preset (`md`) + base font size 16** 과 fixture 셋 (radius preset `lg` · `base-line-height` 델타 · base font size 18) 에서 판정한다 — 갈리는 입력을 쓰지 않으면 G1 은 공허하게 통과한다 (measurement-validity Q5). **실행 결과 (2026-12-14)**: Phase 1 은 spacing 자리만 토큰 읽기로 바꿨고 (테마가 spacing 을 바꾸는 경로가 없어 라이브러리 구성 때 읽어도 값이 같다), radius · 행간의 a1 자리는 그대로 두었다 — 라이브러리 구성 때 읽으면 테마 전환 뒤 낡으므로 설치된 토큰을 그릴 때 읽는 참조가 필요하다 (Phase 2 의 세션 교체와 함께). 그래서 네 입력 모두에서 Canvas · DOM 출력이 변경 전과 같고 (`--spacing-*` 변수 추가만), CHANGELOG `Fixed` 항목은 없다.
- G1 의 oracle 은 리팩터와 무관한 변경 전 덤프다 — `generate:css --check` · `componentRulesTable.static` · `d3S2Alignment` 와 함께, 모든 type × 크기의 Canvas 해석값 (`resolveComponentRule` · 라이브러리 정의의 visual · `manualBoxRules` 상자) 과 snapshot 변수를 기본 입력과 위 두 fixture 에서 Node 로 떠 두고 단계마다 대조한다.

**Phase 1 추정 갱신**: 확인 3 · 4 에서 Phase 1 표에 없던 Canvas 파일이 더해진다 — `eventCalendarShapes.ts` · `rule/eventCalendarMetrics.ts` · `libraryTokenScale.ts` · `radiusScaleToSkia.ts` · `rendering/.../device.ts` · `tokenResolver.ts` · `skiaPrimitives.ts` · `implicitStyles.ts` · `conditionTree.ts` (주석) 약 9 개. 신규는 그대로 12 (소비자 목록 재생성은 `conditionConsumers` 안). 변경 44 → 약 53, 합계 56 → 약 65 (1.16 배) 로 1.5 배 기준 안이다. 대응표 필수 쌍이 6 (최대 16) 이라 §3.1 의 대응은 표 하나로 닫힌다.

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
  devices?: { touch?: { scale: number; fontBase: number } }; // 생략 시 S2 의 터치 벌 (scale 1.25 · 글자 기준 17) — 사용자 결정 2 (2026-12-14).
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
- **닫힘 (2026-12-14)**: 측정 2건 · 확인 5건 완료 — [§2.12](#212-g0-결과-2026-12-14). 라이브러리 교체 경로가 있어 지연 계산 대안은 쓰지 않는다. Hard 제약과 충돌한 것 없음 → 사용자 확인 없이 Phase 1 로 간다.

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

Phase 1 추정은 신규 약 8개에서 **12개**, 변경 약 42개에서 **44개**로 늘었다. 대응표·소비자 목록과 정적 검사 2개를 신설하고, 기존 생성 입력 분리에 더해 `controlPadding.ts`와 `CSSGenerator.ts`를 수정한다. G0 결과로 변경을 약 53개로 다시 셌다 (§2.12 끝 — 1.16배, 1.5배 기준 안). 수동 CSS 처리 방식과 첫 내장 한 벌의 대상이 미확정이므로 Phase 2 이후의 총 파일 수는 확정하지 않는다.

**닫힘 (2026-12-14) — 기록** (커밋 `7931b7825`):

- **한 일**: `catalog/designSystem/` — `types.ts` (저장형 · 실행형) · `spectrum2.ts` (기본 한 벌 = 생성 표 + S2 토큰 사본 한 벌) · `active.ts` (`activeComponentRulesTable()` · `derivedFromActiveSet`) · `cssInputs.ts` (생성기 입력 — rendering `scripts/` 에서 옮김, 표를 인자로) · `sharedRoot.ts` · `tokenDependencies.ts` · `conditionConsumers.ts`. 실행 시점 표 읽기 21 파일을 활성 한 벌로, 모듈 로드 때 굳던 4 곳 (`ganttBarColors` · `containerLayer` · `sideNav` × 2) 과 `LOWERCASE_RULE_KEY` 를 지연 계산으로. `{spacing.*}` 를 설치 맵 · snapshot · DOM `--spacing-*` (16px root rem) 에. snapshot 의 치수 seed (글자 · radius · 테두리 · 그림자 · 기기 · 크기) 를 한 벌의 `tokens` 에서. `manualBoxRules` 의 spacing 21 자리 · `skiaPrimitives` `CELL_PAD` 를 설치된 `{spacing.*}` 읽기로 (B1 ~ B4). 정적 게이트 4 (`adr345RuleReadGate` · `adr345SharedRoot` · `adr345TokenDependencies` · `adr345ConditionConsumers`) 를 `codex:design-system` 으로 preflight 에. `conditionTree.ts` 의 틀린 주석 정정. 규칙 문서 (`ssot-hierarchy.md` · `css-tokens.md` · `component-design`) 에 기본 한 벌 계약.
- **결함 수리 1**: radius preset 배율이 한 벌의 radius 가 아니라 모듈 상수 `RADIUS_BASE_PX` 를 키웠다 (G0 확인 3 의 seed 셋) — 다른 한 벌의 radius 가 덮였다. `resolveRadiusTokens(scale, base)` 로 한 벌의 표를 키운다 (기본 한 벌은 같은 값 · RED 2).
- **G1 판정**: 변경 전 덤프 (테마 4 — 기본 · radius `lg` · 행간 1.7 · 글자 18, 라이브러리 light · dark · rule · 수동 상자 · snapshot · 테마 변수) 와 단계마다 바이트 대조 — `--spacing-*` 추가 (정적 시트와 같은 값) 밖 차이 0. `generate:css --check` 162 장 sha 동일. shared · rendering · builder 전체: 실패는 HEAD 판 파일로도 실패하는 것뿐 (builder 4 파일은 단독 재실행 통과 — 부하). G3 ratchet 새 실패 0 (622 · 기준선 104). ADR-344 기준선은 `cssVarsSha` 줄만 다시 썼다 (spacing 반복문을 빼면 통과함을 확인). live: Builder + Preview 에서 GridListItem `8px 12px` · Tree 행 `4px 8px` 가 Canvas record 와 같고, radius preset `lg` 에서 GridList 모서리 Canvas · DOM 모두 15px, 콘솔 오류 0.
- **성능**: perf ratchet 은 push 대상 커밋 (`9c43693bd`) 을 잰다 — 미커밋 변경은 재지 못하고, HEAD 자체가 등급 A 14 초과로 막혀 있다 (다른 세션의 커밋 — 이 변경 무관, 커밋 뒤 다시 잰다). 대신 G0 의 테마 전환 하니스로 교대 3 쌍 A/B — CPU 1× · 4× 모두 범위가 겹쳐 노이즈를 넘는 방향 없음 (대조군 dist 와 사이에 ADR-342 · 343 커밋이 끼어 있다). **커밋 뒤 ratchet (`7931b7825`)**: 등급 A 초과 16 키 (확정 14 + 재실행에서 값이 흔들린 2) 가 대조군 HEAD `9c43693bd` 실행과 키 · 값 모두 같다 — 새 초과 0 · 악화 0. 등급 B 경고도 같은 키 (`600.select` RecalcStyleCount 335 → 340 만 차이 — 노이즈 범위). G1 perf 통과.
- **판독 (1 회)**: HIGH 0. 고친 LOW 3 — `containerLayer` memo 키를 scan 성공 뒤에 · 게이트 1 이 별칭 import 와 `SPECTRUM2_DESIGN_SYSTEM` 직접 읽기도 센다 (RED 확인) · 게이트 4 가 모듈 로드 때 즉시 실행되는 함수 본문을 지연으로 보지 않는다. Phase 2 로 넘긴 LOW — `touchThemeSnapshot` 이 snapshot 을 만든 한 벌이 아니라 활성 한 벌의 크기 표를 읽는다 · Toast 여백 (`device.ts`) 이 `base.controlHeight` 를 무시한다 · dev HMR 에서 `spectrum2.ts` 가 다시 실행되면 설치된 맵을 복사할 수 있다.
- **Phase 2 로 넘긴 범위**: radius · 행간 a1 자리 (그릴 때 읽는 토큰 참조 — 라이브러리 구성 때 읽으면 테마 전환 뒤 낡는다) · 그림자를 snapshot 이 낸다 · `buildCodeCatalogLibrary` 의 한 벌 인자 (세션 교체와 함께) · 생성기의 중앙 여백 판정 · 크기별 선언 존재 보존 (다른 한 벌에서만 결과가 갈린다) · TabList 축 등록 (a2) · 파생 크기 (`height-sm` · `field-button` · Toast) 를 `controlHeight` 에서 낼지. 새로 확인한 기존 비대칭: Tree 행 모서리 DOM 4px · Canvas 0 (G2).
- **규모**: 신규 14 (모듈 7 · 테스트 6 · gate script 1) · 변경 약 35 (+ 문서) — 추정 (신규 12 · 변경 53) 의 1.5 배 안. sub-group 분할 없음.

### Phase 2 — 두 번째 한 벌을 받는 경로

| 변경                                                                                                                                                            | 대표 파일                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 테마에 `designSystem`을 추가하고 명령·계약 버전을 갱신한다(+1). 지정이 없으면 기본이다.                                                                         | `types/catalog-style.types.ts` · `theme/themesCollection.ts` · `catalog/commands/project.ts` · `document/types.ts` · `document/validation.ts`   |
| 후보 입력으로 라이브러리·sheet를 준비하고 전환·복귀·실패 복원 시 테마 재설치와 함께 처리한다.                                                                   | `catalog/runtime/theme.ts` · `catalogRuntime/library.ts` · G0의 세션 경로                                                                       |
| §3.1의 파생값과 §4.2의 크기별 출력을 적용한다. 내장 한 벌은 빌드 때 최종 표 전체로 만든다. 수동 CSS와 생성 CSS의 기존 순서를 지키며 기본 생성 sheet를 대체한다. | 신규 `catalog/designSystem/css.ts` · `catalog/runtime/domView.runtime.ts` · `packages/rendering/src/renderers/CSSGenerator.ts` · G0의 로드 경로 |
| 수동 CSS의 교체 대상 선언은 사용자 결정 1에 따른다. 미교체 type도 토큰 대응표와 실제 우선순위로 검사한다.                                                       | `components/styles/index.css` · `components/styles/*.css` · `catalog/document/manualBoxRules.ts`                                                |
| `validateDesignSystem`과 `hydrateDesignSystem`을 구현하고 V1–V12를 내장 한 벌 전수와 §6.1의 독립 입력에 적용한다.                                               | 신규 `catalog/designSystem/{validate,hydrate}.ts` · `catalog/__tests__/adr345*.test.ts`                                                         |
| G2에서 실제 전환과 복귀, 수동 CSS 포함 최종 화면을 검증한다.                                                                                                    | 신규 `apps/builder/tests/adr248-g3/adr345DesignSystemParity.browser.test.ts`                                                                    |

**실행 단위 (2026-12-14 착수 — sub-group 6, 규모 기록 기준 3 이상)**: 위 표를 의존 순서로 나눈다. 각 경계에서 커밋 가능한 상태로 정리한다.

| 단위 | 내용                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | 앞 단위가 필요한 이유                                  |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| 2a   | Preview · Publish 진입점이 생성기에 닿지 않는지 번들 검사 · 활성 한 벌을 실제로 바꿀 수 있게 (키 · memo 무효화 · 모듈 로드 사본) · Phase 1 에서 넘긴 LOW 3 · 내장 목록 (`registry.ts`) · `hydrateDesignSystem` · `validateDesignSystem` 의 **생성기 없는 판정** (V1–V4 · V6–V11 — Preview · Publish 가 import 해도 되는 모듈)                                                                                                                                           | 뒤 단위는 모두 `ActiveDesignSystem` 을 입력으로 받는다 |
| 2b   | 표 하나에서 components 묶음 CSS 를 만든다 — 순서는 `styles/index.css` 에서 파생 (두 번째 손 목록 없음) · 크기별 선언 존재 보존 · 중앙 여백 판정 · **생성기 쪽 판정** V12 (전체 생성 · 대상 · 크기 · 상태별 출력) · V5 (모든 색 모델 팔레트의 대비 — `contrastPairs`) · V9 의 공통 크기 루트 출력 대조 — Builder · 테스트만 import                                                                                                                                       | 2a 의 최종 표                                          |
| 2c   | 세션 교체 — graph `codeLibrary` 교체 API (`forkedLibrary` · `libraryDependents`) · `consumeStep` 안 교체와 rollback (rollback 테스트 먼저) · 묶음 CSS · `runtime-theme-vars` 동시 교체 · Preview · Publish 가 문서의 테마를 읽은 뒤 라이브러리를 만든다. **불변식**: `installThemeMaps(null)` 은 기본 한 벌의 값을 되돌린다 — 「테마 없음」 은 늘 기본 한 벌이므로 교체는 `null` 설치와 `setActiveDesignSystem(spectrum2)` 를 한 쌍으로, rollback 은 둘을 같이 되돌린다 | 2a 실행형 · 2b 묶음                                    |
| 2d   | 테마 `designSystem` 칸 + 명령 patch + 계약 +1 (직전에 origin 번호 대조 — 병렬 세션 충돌 방지) · 모르는 id 거절 · 부재 = 기본 (변환 코드 0)                                                                                                                                                                                                                                                                                                                              | 읽는 쪽 (2c) 이 먼저 있어야 칸이 죽지 않는다           |
| 2e   | 사용자 결정 1 (교체 type 의 수동 선언 → rule · 못 내는 것은 기본 한 벌 scope) · radius · 행간 a1 자리 · 그림자를 snapshot 이 낸다 · TabList 축                                                                                                                                                                                                                                                                                                                          | 2b · 2c 경로 위에서 값만 옮긴다                        |
| 2f   | G2 browser parity (§6.1 전부 · 터치 벌 없는 한 벌 = 1.25 / 17) · live                                                                                                                                                                                                                                                                                                                                                                                                   | 전부                                                   |

G2 의 후보 한 벌은 Phase 2 에 내장 두 번째 한 벌이 없으므로 **테스트 전용 등록** 으로 들여온다 — Preview 번들에 생성기를 싣지 않는다 (2b 에서 확정).

**2a 기록 (2026-12-14 — 미커밋)**:

- **번들 검사**: Preview · Publish 진입점을 esbuild 로 묶으면 `CSSGenerator.ts` 가 import 그래프에 들어오지만 (rendering barrel — 이전부터) tree-shake 뒤 남는 것은 runtime 이 읽는 `ARCHETYPE_BASE_STYLES` 표뿐이다 — `generateCSS` · `catalogCssInputs` · `compileConditionTree` 0. `scripts/codex/design-system-bundle-gate.mjs` 를 `codex:design-system` 에 연결 (1 초 안, 생성기 import 를 넣으면 exit 1 — RED 확인).
- **활성 한 벌 교체**: `setActiveDesignSystem` (이전 한 벌을 돌려준다 · 같은 `id@revision` 에 다른 객체는 거절). 모듈 로드 때 굳던 읽기 1 곳을 더 찾았다 — `implicitStyles.ts` 의 소문자 → rule 키 역색인 (shared 밖이라 게이트 4 가 못 보던 자리) → `derivedFromActiveSet`.
- **넘긴 LOW 3**: `touchThemeSnapshot` 이 snapshot 을 만든 한 벌의 크기 표를 읽는다 (기기별 `size` 를 snapshot 에) · Toast 닫기 여백이 한 벌의 control M · 아이콘 M 을 읽는다 · `spectrum2` 가 테마 설치가 덮는 맵 대신 고정 원본 (`S2_*_TOKENS` · `S2_*_SHADOWS`) 을 읽는다 (게이트 4 의 spectrum2 5 → 0). 앞 둘은 RED 2.
- **V1 목록**: 코드가 모양을 정하는 5 · 수동 시트가 칠하는 70 (`styles/index.css` 의 수동 import 가 `.react-aria-<Type>` 로 칠하거나 이름이 같은 type — 게이트가 파일에서 다시 센다) · `manualBoxRule` 이 있는 type. 남은 교체 가능 type 은 기본 표 기준 40 이상.
- **검증기 (생성기 없는 판정)**: 키 허용 목록 = 기본 표가 그 자리에 쓰는 키 (이름 자리 · 선택자 자리 · 조건 트리 자리를 구분), 값 = 기본 rule 의 같은 자리 값과 같으면 통과 · 바뀐 값만 닫힌 문법 (V7) · 색 리터럴 (V4) · 토큰 이름 (V2 — 맵 또는 기본 표가 읽는 참조) · 토큰 계열 (V11 — 기본 표가 읽는 계열, 한 벌의 그림자는 아직 DOM 에 안 닿아 거절). 조건 (V3) 은 게이트와 같은 함수 (`ruleConditionIssues` — 안쪽 `variant` · paint · 그림자의 `isCatalogNode` · 터치 media 없는 트리의 `touch` · Canvas 가 안 넘기는 가지). oracle = 교체 가능한 기본 rule 전부를 자기 교체로 넣으면 거절 0 (처음 163 건 → 원인 다섯: 값 자리 선택자 · `{focus.ring.*}` · `content: ""` · paint gradient 객체 · 조건 아닌 키의 평가기 예외).
- **hydrate · 목록**: 저장형 `$length` → 작성 도우미 표식 → `defineRuleLengthForms` (설치된 맵을 읽는 getter — 한 벌의 높이 60 · `ofHeight(1, 2)` → 30 확인) · `id@revision` 마다 한 객체 (전환 → 복귀 → 같은 한 벌 재전환 통과). `registerDesignSystem` · `designSystemById` (부재 = 기본 · 모르는 id = undefined).
- **검사**: designSystem 32 · `codex:design-system` 114 + 84 · shared 전체 실패 4 (Phase 1 과 같은 기존 실패) · rendering 3253 · builder layout engines 83 · `generate:css --check` 162 장 동일 · shared · builder type-check 0.

**2b 기록 (2026-12-14 — `08bb58338d`)**:

- **묶음 CSS (`designSystem/css.ts`)**: 순서는 `styles/index.css` 의 `@import` 에서 읽는다 (`componentsBundleOrder` — 두 번째 목록 없음). `index.css` 가 import 하지 않는 생성 파일 (`Avatar` 등 19) 은 어느 한 벌에서도 실리지 않는다. 생성 sheet (상태 · Skeleton · 상태 전용 · 사양별) 와 theme seed (`designSystemThemeSeedCss` — `--catalog-token-*` 첫 프레임 값) 를 한 벌에서 만들고, 수동 파일은 호출자가 주는 읽기 함수로 그 자리에 펼친다 (두 번 import 된 파일은 처음 자리에 한 번 — bundler 와 같다). `generate-css.ts` 는 기본 한 벌을 같은 함수로 디스크에 쓴다. 생성기를 실행하므로 Builder · 테스트만 import 한다 — 번들 검사 이름 목록에 `designSystemGeneratedSheets` · `designSystemComponentsCss` · `designSystemOutputIssues` · `designSystemContrastIssues` 를 더했다 (Preview 에 import 를 넣으면 exit 1 — RED 확인).
- **대조군**: 기본 한 벌의 생성 sheet 154 장 = 디스크 파일 바이트 동일 · `generate:css --check` 162 입력 + theme seed 동일. 묶음 전체는 Vite `preprocessCSS` (postcss plugin 없음 — 중첩 `@import` 를 bundler 가 직접 펼친 결과) 와 주석 · 공백 밖에서 같다 (856,859 자). 중복 import 처리를 끄면 실패 (RED).
- **중앙 여백 (§3.1)**: h10 재현 — control 높이 M 을 40 으로 바꾼 한 벌을 설치하면 162 장 중 11 장이 `control padding drift` 로 멈췄다. 기본 한 벌이 아닌 한 벌은 모든 크기에 `controlPaddingY` 를 적는다 (`center` · `explicit` — 원본 블록에서 0 채움 전에 판정) — 생성기는 `center` 면 식만 쓰고 기본 한 벌의 desktop 숫자와 비교하지 않는다 (비교는 기본 한 벌에만 남는다). 저장형 `paddingY: "center"` 를 받는다 (`$length.center` = field 라벨 간격과 다른 이름): hydrate 가 `center` (숫자 독자에게는 설치된 맵의 중앙값 getter) · 기본 rule 의 중앙 숫자와 같은 숫자 = 같은 선택 · 그 밖의 숫자 = `explicit` 으로 적어 Canvas (`s2ControlPaddingY`) 와 CSS 가 숫자에서 다시 추론하지 않는다. 검증기: control 모양 밖 `center` = V10 · 후보 토큰에서 음수 · 무한 = V11 (후보 토큰은 설치 없이 읽는다 — `candidateTokens.ts`, 한 벌 토큰으로 푼 기본 테마 snapshot) · control 모양인데 `paddingY` 생략 = V12. 비대칭 좌우 여백 경로도 `center` 면 같은 식.
- **크기별 선언 존재 (§4.2)**: 교체 type 의 크기는 선언한 키 목록 (`declared`) 을 실어 명시적 0 을 쓴다 (`gap: 0px`). 기본 한 벌은 그대로 건너뛴다 (바이트 동일). 생략 판정 (V12, 생성기 없이 — 검증기): (a) 기본 rule 이 그 크기에 선언한 키를 뺐는데 다른 크기나 루트 값 (`containerStyles` · `composition` 의 gap) 에 남아 있으면, (b) 그 rule 의 기본 크기가 선언한 키를 다른 크기에서 빼면 (생성 루트가 그 값을 DOM 에만 옮긴다 — h12) 거절. 기본 rule 자신의 같은 생략은 기본 한 벌의 것이라 통과 (Accordion XL `fontSize`). 모든 크기에서 빠지고 루트 값이 없으면 허용.
- **생성기 쪽 판정 (`outputChecks.ts`)**: V12 — 생성이 던지면 거절 · 교체 type 이 기본 sheet 가 칠하던 class 이름 (루트 · `classAliases` · 부품 별칭) 을 잃으면 거절 · 한 크기가 다른 크기들이 쓰는 속성을 안 쓰면 거절 (기본 sheet 도 그 크기에서 안 쓰면 통과). V9 출력 — 루트 공유 묶음 (TextArea → TextField) 은 owner 의 사양에 member 의 크기를 넣어 같은 생성기로 낸 크기 블록과 상태 블록이 공통 크기에서 같아야 한다 (기본 표 — S · M · L · XL · 상태 모두 같음, 예외 0). oracle: 교체 가능한 기본 rule 96 개를 자기 교체로 넣으면 거절 0 (37 ms).
- **V5 (`contrastPairs.ts` · `contrastChecks.ts`)**: 쌍 추출을 ADR-302 G3 테스트 도우미에서 production 모듈로 옮겼다 (같은 판정 함수 — `adr302RulePairs.ts` 는 그것을 읽는다, hub rules 6 통과). hydrate 가 교체 rule 의 쌍을 `contrastPairs` 로 남기고, 테마 resolver 가 최종 맵에서 그 쌍을 경고한다 (`ADR-345 <mode> <type> …` — 기본 한 벌은 빈 목록이라 경고 변화 없음). 판정: 두 색 모델 (ADR-302 · `adaptive-v1`) × tint × Tone × 밝은 · 어두운 팔레트 전부에서 4.5. 기본 표에 이미 있는 (글자 역할 · 면 역할) 쌍은 통과 (기본 한 벌이 싣는 것 — 그 부채는 `adr302HubRules` 가 지킨다). 새 쌍의 값이 불투명 6자리 HEX 가 아니면 거절 (잴 바탕이 없다).
- **생성기 쪽 판정의 호출 자리 (2c 로 넘기는 계약)**: 아직 production 호출은 없다. V5 는 팔레트에 lazy 사다리가 필요해 비동기이고, 2c 의 교체는 동기 `consumeStep` 안이다 — 두 판정 (`designSystemOutputIssues` · `designSystemContrastIssues`) 은 Builder 가 한 벌을 등록 · hydrate 할 때 (G2 의 테스트 전용 등록 포함) 돌리고 consumer 안에서는 돌리지 않는다. 교체는 두 판정을 통과하지 않은 한 벌을 거절한다.
- **G2 후보 한 벌 확정**: 테스트 전용 등록 (`registerDesignSystem`) + Builder 가 만든 묶음 CSS — Preview 번들에 생성기를 싣지 않는다. 2c 의 교체 경로가 그 CSS 를 받는다.
- **Canvas 독자 확인**: `s2ControlPaddingY` 의 호출자 (`resolveCatalogRuleCanvasBox` · `codeCatalogLibrary` · `fieldPrefix`) 는 원본 크기 객체나 펼친 사본을 읽어 `controlPaddingY` 가 따라간다 — 활성 한 벌로 바꾼 뒤 Canvas 상자에서 적은 길이 3 은 3, `center` 는 높이 40 의 중앙값 (`explicit` 판정을 지우면 실패 — RED). hydrate 는 기본 표에 없는 쌍만 `contrastPairs` 로 남긴다 (자기 교체 = 0 쌍 · 경고 0). `paddingY: "center"` 는 크기 블록 밖 (densities · 부품 블록) 에서 V10.
- **넘김 (LOW)**: JSON 으로 복사한 rule 은 길이 식 getter 를 px 로 굳힌다 — 검증은 통과 (값이 기본과 같음) 하지만 터치 배율을 잃는다. 저장형은 `$length` 로 적어야 한다 (Phase 3 skill 절차에 넣는다). G3 `adr295PaletteSymmetry` 의 `FilterBar@L` 은 파일 전체 실행에서만 흔들린다 — HEAD 판 3 회도 같은 실패 (이 변경 무관, ratchet 기준선 밖).
- **검사**: designSystem 46 (2b 신규 14) · `codex:design-system` 127 + 85 · 번들 생성기 0 · rendering 전체 통과 · shared 전체 실패 4 (기존과 같음) · `codex:typecheck` 통과 · 지정 파일 verify — 실패 2 는 기존 `adr344HelperDefinitions` 와 위 G3 흔들림 · `docs:stale-symbols` 0. 원복 RED 4 (생성기 두 수정 · 묶음 중복 처리 · 번들 검사 · Canvas `explicit`).

**2c 기록 (2026-12-14)**:

- **설치 한 곳 (`runtime/designSystemInstall.ts`)**: 테마의 `install` 이 `installDesignSystemTheme(graph, set, snapshot)` 을 부른다 — 활성 한 벌 (`setActiveDesignSystem`) · 토큰 맵 (`installThemeMaps`) · graph 의 코드 라이브러리 (`replaceCodeLibrary`) 를 한 번에 바꾼다. workspace 의 열기 · 단계 · rollback · 시스템 모드 경로와 Preview 의 snapshot · delta 경로가 모두 이 함수를 지나고, rollback 은 이전 테마를 다시 설치해 셋을 같이 되돌린다. 불변식: `null` 설치 (테마 없음) 는 기본 한 벌과만 짝 — 다른 한 벌과 `null` 은 거절. `CatalogThemeState` 에 `designSystem` (그리는 한 벌) · `designSystemPending` (라이브러리가 아직 없는 한 벌 — 그동안 graph 의 지금 한 벌로 그리고 key 에 대기 표식, 준비되면 다시 적용) 을 더했다.
- **graph 교체 API**: `codeLibrary` 를 getter 로 · `replaceCodeLibrary` (계약 버전 · `catalogBaseLibrary` · `assertCatalogLibrary` · id 동일성 — definitions · templates · bindingIds — · `forkedLibrary` 비움 · `libraryDependents` 재색인). id 동일성 판정은 `catalogLibraryIdentityChange` (`document/library.ts`) 하나를 교체와 준비가 같이 쓴다.
- **한 벌별 라이브러리 (`designSystem/library.ts`)**: 라이브러리는 표 · 토큰 px 를 굳히므로 한 벌마다 따로 만든다. `buildCodeCatalogLibrary` 를 동기 입력 (`codeCatalogLibraryInputs` — 표 · 맵 읽기 전부) 과 비동기 digest 로 나눠, 한 벌의 값 (활성 한 벌 + 테마 없는 그 한 벌의 snapshot) 을 한 turn 안에서만 설치했다 되돌린다 (`withDesignSystemValues`). `prepareDesignSystemLibrary(set)` 는 `id@revision` 마다 한 promise, 기본 한 벌이 아닌 라이브러리는 기본 라이브러리와 id 를 대조한 뒤에 둔다. graph 는 자기가 읽은 라이브러리를 한 벌별로 기억해 되돌아갈 때 같은 객체를 읽는다. Builder · Preview · Publish 의 첫 라이브러리 = `prepareDesignSystemLibrary()` (기본 한 벌).
- **Builder 준비 (`catalogRuntime/designSystem.ts`)**: 생성기 쪽 판정 (V12 · V9 출력 → V5 대비, 비동기 — 단계 밖) → 묶음 CSS → 라이브러리 순. 판정에 걸리면 `DesignSystemRefusedError` 이고 그 한 벌은 이 문서에서 라이브러리를 갖지 않는다 — 테마가 그 한 벌을 가리키면 `catalogBuilderThemeState` 가 거절해 단계가 rollback 된다. 묶음 CSS 는 생성 sheet 에 `user-select` 13 · `text-decoration` 19 · `mask` 처럼 WebKit 이 접두로 읽는 속성이 있어 빌드와 같은 autoprefixer 를 lazy 로 돌린다 (브라우저에서는 설정 파일 · `process.env` 를 못 읽으므로 그 부재가 뜻하는 `defaults` · grid 없음을 옵션으로 — 옵션 없이는 브라우저에서 `process is not defined` 로 멈췄다, live 재현). 수동 sheet 는 `import.meta.glob(?raw)` 로 읽는다. `registerBuilderDesignSystem` = 등록 + 준비 (G2 테스트 전용 등록 · Phase 3 내장 한 벌).
- **Preview 전달 (`CATALOG_DESIGN_SYSTEM`)**: 채널이 준비된 한 벌 (저장형 + 묶음 CSS) 을 Preview 문서마다 한 번, snapshot 앞에 (또는 준비되는 즉시) 보낸다. Preview 는 hydrate (`register.ts` — 검증기는 첫 한 벌이 올 때 lazy 로드, `registry.ts` 는 조회만) → 묶음 보관 (`bundleCss.ts`) → 라이브러리 준비 → `onDesignSystemPrepared` 로 테마를 다시 적용한다. Preview 의 테마 key 는 설치가 성공한 뒤에 기록한다 (설치가 던지면 다음 읽기에서 다시 시도).
- **묶음 교체 (`runtime/designSystemCss.dom.ts`)**: 다른 한 벌의 묶음은 정적 묶음을 덧붙이지 않고 대신한다 — 정적 sheet (`index.css` 만 선언하는 layer 순서 문으로 찾는다, dev `<style>` · prod `<link>` 같음) 를 끄고 그 바로 뒤에 런타임 묶음을 넣는다. 기본 한 벌이면 런타임 묶음을 지우고 정적 sheet 를 켠다. `applyCatalogPreviewTheme` 이 테마 변수와 같은 handler 에서 먼저 부른다.
- **Publish**: 기본 라이브러리를 준비한 뒤 문서를 읽고, 테마의 한 벌 (`catalogDocumentDesignSystem`) 라이브러리를 준비한 다음 세션을 만든다. 지금은 모두 기본 한 벌이라 동작 변화 없음.
- **대조군 · 측정**: 실행 중 만든 기본 한 벌 묶음 = Vite `preprocessCSS` + 빌드의 `autoprefixer()` (Node, 정규화 뒤 동일) · 브라우저 안에서 만든 묶음 (118 ms) = dev 서버가 Tailwind + autoprefixer 로 처리한 `index.css` (861,111 자 동일). 기본 한 벌을 한 벌 인자로 만든 라이브러리 revision = `buildCodeCatalogLibrary()` revision, 다른 한 벌을 만든 뒤 다시 만든 기본 revision 도 같다 (값 읽기가 새지 않음). 빌드 산출물: Preview 첫 화면 정적 import 8 파일에 검증기 · postcss · caniuse 없음 (검증기는 lazy `register` chunk), Publish 도 lazy chunk 에만.
- **live (chrome-devtools-mcp, dev 5173 · Publish dev 5181)**: 새 프로젝트를 열고 (바뀐 라이브러리 로드 경로) 비교 모드 Preview 에서 정적 묶음을 찾음 (켜짐 · 런타임 묶음 없음) → 테마 dark · red 생성 · 적용 → Builder · Preview 모두 dark, 활성 한 벌 `spectrum2@0` · 라이브러리 객체 그대로 → Undo 로 light. 한 벌 (control M 40) 을 실제 Builder 모듈로 등록 → 준비 183 ms (첫 실행 1.4 s) → 채널이 Preview 로 전달 → Preview 가 hydrate · 라이브러리 준비 · 묶음 1.1 MB 보관 → 교체 시 정적 sheet 꺼짐 · 런타임 묶음이 그 바로 뒤 · 기본으로 돌리면 복원. Publish 에 현재 형식 프로젝트 (dark · red 테마) 를 열어 Button 바탕 `rgb(205, 70, 62)` · 높이 32, 정적 묶음 켜짐 · 런타임 묶음 없음. 콘솔 오류 · 경고 0 (세 화면). 확인용 프로젝트는 대시보드에서 삭제. 테마가 다른 한 벌을 가리키는 전체 전환은 2d (칸) 뒤 2f 에서.
- **2d 로 넘기는 계약**: (1) workspace 생성자의 `applyTheme()` 은 준비되지 않은 한 벌에서 던진다 — 열려는 프로젝트의 테마가 그런 한 벌을 가리키면 열기가 실패한다. `new CatalogWorkspace` 전에 그 한 벌을 준비하거나 기본 한 벌로 열고 알린다. (2) `catalogThemeDesignSystem` · `catalogDocumentDesignSystem` 은 지금 `designSystemById(undefined)!` — 실제 id 가 들어오면 모르는 id 는 거절한다 (단언 금지). (3) 판정에 걸린 한 벌도 `registeredDesignSystemIds()` 에는 남는다 — 고르는 목록은 준비된 한 벌만. (4) Publish 는 Phase 4 전까지 다른 한 벌의 묶음이 없다 (라이브러리만 바뀌고 CSS 는 기본 + 경고) — 그때까지 Publish 는 기본 한 벌. (5) 거절은 지금 일반 단계 실패 toast 다 — 2d 명령이 미리 확인하고 구체적으로 안내한다.
- **넘김 (LOW)**: 실행 중 묶음은 형식 · 주석이 펼쳐진 채라 1.1 MB (정적 빌드는 minify) — 크기 판정은 Phase 4 퍼블리시 결과물에서. 기본 라이브러리와 id 가 다른 라이브러리를 만드는 한 벌은 지금 만들 수 없다 (한 벌은 rule · 토큰만 바꾼다) — 준비 단계 id 대조는 방어용이라 RED 행이 없다 (교체 쪽 대조는 단위 테스트가 막는다).
- **검사**: 신규 테스트 16 (session 교체 8 · 준비 · Preview 4 · 묶음 대조 2 · DOM 2 — 기존 테스트는 채널 타입 · import 경로 · read gate 수만 고침) · 원복 RED 7 (graph 라이브러리 교체 · dependents 재색인 · 활성 한 벌 전환 · 정적 sheet 끄기 · Builder 거절 · graph 자기 라이브러리 재사용 · Preview 설치 순서 — 모두 실패 후 복원 cmp 동일) · `codex:design-system` 128 + 85 · 번들 생성기 0 (이름 2 추가 — `designSystemBundleFor` · `prepareBuilderDesignSystem`) · `codex:typecheck` 통과 · shared 전체 실패 4 (기존과 같음) · builder catalogRuntime + preview 실패 2 (`adr319PreviewCost` 기존 · `s2C1EnumValues` 는 설치된 react-aria 안 파일 ENOENT — 환경) · publish 22 통과 · `codex:self-import` 통과 · `docs:stale-symbols` 0.

**2d 기록 (2026-12-14)**:

- **칸 (`ThemePreset.designSystem` — 문서 · 옛 모양 둘 다)**: 부재 = 기본 한 벌, 기본 id (`spectrum2`) 는 쓰지 않는다. 문서 검증 (`validation.ts`) 과 `isThemePreset` 은 **모양만** 본다 (비지 않은 글자) — Preview 는 한 벌을 받기 전에 snapshot 을 검증하고 (등록은 lazy `register` 뒤) Publish 는 한 벌을 받지 않으므로, 모르는 id 를 문서 검증이 거절하면 정상 문서가 열리지 않는다. 기본 id 는 가벼운 모듈 `designSystem/defaultId.ts` (검증이 rule 표를 끌어오지 않게). `catalogThemeDefinition` 이 칸을 옮겨 테마 key 가 바뀐다.
- **명령**: `createTheme` · `updateTheme` 이 `withThemeDesignSystem` 을 지난다 — `UNKNOWN_DESIGN_SYSTEM` (등록 없음) · `DESIGN_SYSTEM_NOT_PREPARED` (준비 중 · 판정에 걸림), 기본 id · `null` 은 칸을 지운다. `colorModel` 과 달리 patch 로 바꾼다. 거절은 `operationNotice` 의 이유 안내 (`operation.designSystemUnknown` · `…NotPrepared`). `duplicateTheme` 은 확인 없이 칸을 그대로 옮긴다 (고르는 것이 아니다 — 없는 한 벌을 가리키는 테마도 색 수정처럼 복제된다, 판독 지적 반영).
- **준비 상태 (`registry.ts` `designSystemAvailability`)**: `default` · `prepared` (라이브러리가 저장될 때 `library.ts` 가 표시) · `preparing` · `refused` (Builder 준비의 판정 거절이 표시) · `missing`. 명령은 `prepared` 만 쓴다 (2c 계약 3 — 판정에 걸린 한 벌은 등록에 남아도 고를 수 없다).
- **읽기 (2c 계약 2)**: `catalogThemeDesignSystem` · `catalogDocumentDesignSystem` 이 실제 칸을 읽고, `missing` · `refused` 는 기본 한 벌로 그린다 (단언 없음). `catalogThemeState` 는 그 id 를 `designSystemMissing` 과 key 의 `design-system-missing:<id>` 로 낸다 — 대기 (`designSystemPending`) 가 아니므로 Builder 가 테마 단계를 거절하지 않는다 (색 · 모드 수정이 그대로 된다). 등록됐지만 준비 중인 한 벌만 대기다.
- **Builder 열기 (2c 계약 1)**: `CatalogBuilderCore` 가 `new CatalogWorkspace` 전에 `builderDesignSystemSettled(id)` 로 준비 중인 한 벌을 기다리고, 연 뒤 `notifyThemeDesignSystemMissing` 이 없는 한 벌을 안내한다 (`theme.designSystemMissing`). Phase 2 에는 저장되는 한 벌이 없어 다시 열면 늘 이 경로다 (Phase 4 에서 문서가 한 벌을 갖는다). 연 뒤에 준비된 한 벌은 `onDesignSystemPrepared` → `workspace.refreshTheme()` 로 다시 적용한다 (Preview 와 같은 구독 — 없으면 Preview 만 바뀌어 Canvas 와 갈린다, 판독 지적 반영). G2 (2f) 는 등록 뒤 칸을 쓰든 칸 뒤 등록하든 같은 결과다.
- **Publish (2c 계약 4)**: 한 벌을 등록하지 않으므로 칸이 있어도 기본 한 벌 — 이름만 `console.warn` 으로 알리고 그 한 벌의 라이브러리를 기다리지 않는다 (2c 의 `prepareDesignSystemLibrary(catalogDocumentDesignSystem(…))` 제거).
- **계약 104**: 닫힌 키 목록이 넓어져 +1 (origin 103 대조 뒤). 옛 103 문서는 변환 없이 거절. 앞선 계약 커밋 관례대로 CHANGELOG 엔트리를 같은 커밋에 둔다. 테스트 고정값 103 → 104 (36 파일). Code 보기 범위 표 (`fieldCoverage.ts`) 의 preset 설명에 「코드에 없음 — 코드 편집이 남긴다」.
- **2c 테스트를 실제 칸으로**: 세션 교체 · Preview 수신 테스트가 주입한 `named` 대신 `updateTheme({ designSystem })` 과 문서의 칸을 읽는다 (Builder 거절 backstop 한 건만 주입 유지).
- **원복 RED 8 행 (전부 실패 → 복원 cmp 동일)**: a 검증의 모양 확인 제거 · b 명령의 준비 확인 제거 (shared · builder 둘 다) · c `refused` 를 기본으로 그리지 않음 · d 옛 모양이 칸을 버림 · e 열기 대기 없음 · f 판정 거절 표시 없음 · g 라이브러리 저장이 준비 표시 안 함 · h 복제가 칸을 확인함.
- **live (chrome-devtools-mcp, dev 5173 · Publish dev 5181)**: 새 프로젝트에 Button → 한 벌 (control M 40) 을 Builder 모듈로 등록 · 준비 (771 ms) → 모르는 id 의 `updateTheme` 은 `UNKNOWN_DESIGN_SYSTEM` → 실제 칸 설정으로 Canvas Button 32 → 40 · Undo 32 · Redo 40 → 비교 모드 Preview 도 40 (런타임 묶음 켜짐 · 정적 sheet 꺼짐), Undo 32 (런타임 묶음 없음 · 정적 켜짐) · Redo 40. 다시 열기 → 칸은 남고 (`live-2d`) 기본 한 벌 (32) 로 열리며 안내 toast 1 건, 색 수정 (tint red) 이 그대로 적용. 늦게 준비: 칸이 남은 프로젝트를 다시 열어 32 → 같은 한 벌을 등록 · 준비 → 테마 수정 없이 (revision 그대로) 40. Publish 에 같은 칸의 104 문서 → dark · red · Button 32 · 정적 묶음 · 경고 1 건. 콘솔 오류 0. 확인용 프로젝트는 대시보드에서 삭제.
- **확인**: 새 테스트 shared 11 · builder 3 (2c 테스트를 실제 칸으로 바꾼 두 파일 합 15 통과), `codex:design-system` 128 + 85 (read gate count 그대로 — 기본 한 벌은 등록 표에서 읽는다), type-check (builder · publish · shared), shared 전체 실패 4 = 2c 와 같은 기존 실패, builder catalogRuntime · preview · i18n · themes 실패 3 = 기존 2 (`adr319PreviewCost` · `s2C1EnumValues`) + 부하 흔들림 1 (`adr315CellSelection` — 단독 4/4 통과), publish 22.
- **LOW**: 세션 중에 이미 있는 테마로 바꿔 그 테마가 없는 한 벌을 가리키는 경우 (`setActiveTheme`) 는 안내 없이 기본 한 벌로 그린다 — 여는 경로만 안내한다. 고르는 화면 (Phase 3) 이 준비된 한 벌만 보이게 할 때 같이 본다. → Phase 3 에서 패널의 테마 활성화 경로를 닫았다 (아래 Phase 3 기록 M-2).

**2e 단계 분할 (2026-12-14 — 사용자 확정: 결정 4 권장 범위를 2e 로 당긴다)**: 사용자 결정 1 의 이관 대상 = Button 가족 (Button · ToggleButton · ToggleButtonGroup · ActionButton · ButtonGroup) · field 가족의 루트 (TextField · TextArea 한 묶음 · NumberField · SearchField) · Checkbox · Radio · Switch · Badge · Card · Tabs (TabList · Tab). Input · Label · FieldError 같은 공용 부품은 대상 밖 (여러 type 이 쓰는 시트라 root type 만). 규모: 수동 시트 선언 대상 약 450 (Button 123 · Checkbox 103 · Switch 75 · Radio 55 · Tab 41 …) — 추정 1.5 배를 넘고 sub-group 이 셋 이상이라 둘로 나눈다.

| 단위 | 내용                                                                                                                                                                                                                   |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2e-1 | 그림자 snapshot · radius · 행간 a1 자리 · TabList 축 — 이관과 독립인 작은 항목 (아래 기록, 커밋 가능)                                                                                                                  |
| 2e-2 | type 이관 — 기준선 덤프 (DOM computed style × 크기 · 변형 · 상태, Canvas 상자) 를 시트 편집 전에 먼저 뜬다. 이관 판정의 oracle 은 생성 CSS 바이트가 아니라 그려진 결과 (기본 한 벌의 생성 CSS 는 달라진다 — §8 결정 1) |

**2e-1 기록 (2026-12-14 — 미커밋)**:

- **그림자**: snapshot 이 한 벌의 그림자를 기본 한 벌 (S2 원본) 과 다른 키만 `--shadow-<key>` 로 모드별로 낸다 (정적 `preview-system.css` 가 기본 값의 자리, 테마 델타가 이기는 순서 그대로). 검증기 V11 (그림자) 과 `DESIGN_SYSTEM_TOKENS_NOT_REACHING.shadows` 를 지우고 대응표에 `shadows` 를 더했다 (`{shadow.md}` ↔ `--shadow-md`). live: 한 벌의 그림자를 등록 → 테마가 가리키면 Canvas `{shadow.md}` 가 한 벌 light · dark 값, Preview `runtime-theme-vars` 가 `--shadow-md` 두 줄을 내고 루트 computed 가 한 벌 값 — 기본으로 돌리면 정적 기본값 (줄 사라짐).
- **radius · 행간 a1 (check 3 의 C9 · C10 · C12 · C15 · C16 · C26 · E1 · E2 · E13)**: part visual 의 `{radius.*}` · `{border.width.*}` 문자열은 라이브러리가 토큰 값으로 바꿔 그릴 때 읽는다 — GridList 구역 머리 (`{radius.lg}` · hairline), GridListItem 이미지 (`{radius.sm}`). 줄 높이 고정 1.5 (C9 · C12 · C16) 는 값을 빼고 상속에 맡긴다 (Canvas 의 상속 사슬이 설치된 기본 행간에서 끝난다). **C15 는 기본 테마에서 보이는 Canvas 변화** — 구역 머리 모서리 8 → 10 (DOM 은 `--radius-lg` 10). C10 (GridList 루트 8) 은 record 가 먼저 닿는 죽은 숫자라 그대로 (게이트 5 의 한 줄). E13: `EVENT_CALENDAR_LIST` 상수를 `eventCalendarList(baseLineHeight)` 함수로 — DOM · Canvas 가 그릴 때 설치된 토큰 (spacing · radius · 테두리 · 글자 단계) 을 읽는다. E1 · E2: `|| 2` 가 토큰 값 0 을 2 로 바꾸던 것을 유한성 판정으로. EventCalendar 의 browser parity 11 통과 (DOM 박스와 Canvas 도형 직접 대조).
- **TabList · Tab 축 (a2)**: `TYPE_CONTAINER_VARIANT_AXES` 에 TabList (label-behavior · density · orientation) 와 Tab (label-behavior 추가) 를 등록하고 `manualBoxRules` 의 TabList 전체와 Tab 의 조건 셋 · 숨은 Text 부품을 지웠다. rule 의 `padding-inline` (Tab 라벨 숨김) 을 Canvas 컴파일러가 두 변으로 받는다. 기본 테마에서 값 동일 (덤프 대조: 정의 차이는 의도한 조건 순서뿐), 바뀌는 것은 터치 배율 (`scaledLengthRef` 가 Canvas 에도 닿는다) 과 한 벌의 spacing. live: Tabs 에 라벨 숨김 · 조밀 · 세로를 차례로 켜 Canvas 값이 전과 같다 (gap 24 · 16 · 0, 세로 마진 12 · 20, Tab 높이 32 · 48 · 최소 32, 가로 여백 6).
- **게이트 5 (`adr345RuleReadGate`)**: 수동 상자의 spacing · radius 숫자 목록이 줄었다 (8 · 4 · TabList `20px` 세 줄 삭제).
- **검사**: 새 테스트 12 (그림자 4 · 모서리 · 행간 · Tab 축 8) · shared 전체 실패 3 = 기존 (`adr344HelperDefinitions` ×2 · `adr336ScheduleBaseline`) · `codex:design-system` 통과 · builder type-check · G3 ratchet 새 실패 0 · tabsS2 parity 33 · EventCalendar parity 11 · 원복 RED 5 (그림자 미작성 · TabList 축 제거 · 머리 모서리 숫자 · 목록 상수 · padding-inline 미컴파일 — 전부 실패 후 복원 cmp 동일). 기준선 덤프 (`.agent/runs/adr345-phase1/e2` — 4 테마 × 라이브러리 light · dark · 수동 상자 · snapshot): 정의 차이는 위 의도한 세 곳 + Tab 축뿐.
- **LOW**: `borderTokenPx` (Step · Timeline 표식) 의 값 0 입력은 한 벌이 thick 를 0 으로 줄 때만 생기고 지금 그런 한 벌이 없어 원복 행이 없다.

**2e-2 기록 · 배치 1 ~ 5 (2026-12-14 ~ 15 — 배치 1 은 `4c8893bba3` · `1100d45760`, 배치 2 는 `96356fd63f`, 배치 3 · 4 는 `585360d33e` · `d544940d85`, 배치 5 미커밋)**:

- **oracle = 그려진 결과, 편집 전에 먼저 뜬다**: 브라우저 덤프 (`.agent/runs/adr345-phase1/e2/zz2eDomDump.browser.test.ts` — 로컬, `tests/parity/` 에 복사해 돌린다) 가 작업 대상 type 을 실제 노드 트리에 놓고 (386 owner — 크기 5 × 변형 · 상태 prop 조합 + 시트가 이름 붙이는 조건 `staticColor` · `isJustified` · `isReadOnly` · `overflowMode` · `orientation` 등) 요소마다 DOM computed style 77 속성 + `::before` · `::after` 를 라이트 · 다크 × (휴지 · hover · pressed · focus — 상태 속성을 강제로 건다) 로, 전환 속성 (transition · animation) 을 따로, 박스 크기와 Canvas 노드 data (geometry · box · text) 를 JSON 으로 쓴다. 번들은 `designSystemBundleFor` 로 만든다 (Builder 가 쓰는 길 — 정적 `index.css` 와 같은 결과임을 대조: 차이 0). 같은 입력을 두 번 떠 차이 0 (결정적). 전환은 `transition-duration: 0s` 로 끄고 따로 읽는다 — 켠 채로 읽으면 라이트 → 다크 중간값이 섞인다.
- **무엇이 수동 층의 몫인지 = 실험으로 가른다**: `VITE_STRIP_TYPES=<type,…>` 가 읽기 단계에서 그 type 을 이름으로 부르는 선택자 부분만 지운다 (`:is()` 목록에서는 그 항목만 — postcss 로 글자 그대로 자르고, CSSOM 왕복은 쓰지 않는다: 왕복 자체가 focus 선택자 등을 바꿔 차이를 만든다). 기준선과 달라진 (요소 · 속성) 만이 그 type 의 수동 층이 실제로 내는 값이다. 결과 (현재 owner 기준):

| type                                                       | 수동 층이 내는 값                                                                                   | 비고                                                                                                                    |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| ToggleButton · ToggleButtonGroup · TextField · NumberField | 0                                                                                                   | 전부 catalog 노드에 닿지 않는 선언 (Builder 자체 칠 변수 · rule 이 이미 내는 값 · `:not([data-catalog-id])`)            |
| Button                                                     | `border-style: solid` · pressed 안쪽 그림자 (속성 2)                                                | rule 이 border 두께만 내고 모양은 수동 시트가 준다                                                                      |
| Badge                                                      | 점 모양 크기 · padding 0 · `.badge-text` 말줄임 · 정렬 · `transition: all 200ms` (속성 10 + 전환 1) |                                                                                                                         |
| Tabs · TabList · Tab                                       | SelectionIndicator 위치 · 크기 · 전환 · Text 상속 (글자색 · 행간)                                   | Canvas 쪽 코드가 같은 값을 다시 적는다 — `manualBoxRule` Tab · `catalogSelectionIndicatorLayout` · `itemLabelFontParts` |
| Switch (36) · Radio (29) · Checkbox (95)                   | forced-colors · 행간 · 글자 크기 · 흰 공백 · `::before` 모양                                        | 다수 관계 (그룹 · 개별) · Canvas 상자 규칙 있음                                                                         |

- **배치 1 (이관 완료, 렌더 결과 차이 0)**: ToggleButton · ToggleButtonGroup · TextField · NumberField. 수동 시트에서 이 type 을 이름으로 부르던 선언을 지웠다 (ToggleButton.css · ToggleButtonGroup.css 는 비었고, `forms.css` 의 `.react-aria-TextField, .react-aria-NumberField, .react-aria-ColorField` 는 ColorField 만 남기고, `overlays.css` 의 `TextField:not([data-catalog-id])` 와 `utilities.css` `:is(Button, ToggleButton)` 목록에서 ToggleButton 을 뺐다). 시트 선언 약 75 줄 삭제 — rule 로 옮길 값이 없었다 (이미 rule 이 내거나 catalog 노드에 닿지 않던 것). 지운 선언 목록은 `apply.mjs` 출력 (로컬). 두 시트 파일은 사용자 승인 (2026-12-14) 으로 삭제했고 index.css 의 import 도 뺐다. `adr297ManualStateRatchet` 의 `ToggleButtonGroup.css` 항목 (비어서 0 이 된 낡은 값) 도 지웠다 — 배치 1 커밋 때 builder 테스트를 돌리지 않아 놓친 실패였다.
- **게이트**: `adr345Replacement.static` 의 「이름을 딴 시트」 판정이 비어 있는 시트 (규칙 0) 는 칠하는 것으로 세지 않는다. `MANUAL_SHEET_TYPES` 에서 네 type 을 뺐다 (게이트가 파일에서 다시 센 결과와 같다). 새 테스트 `adr345FreedTypes` — 네 type (+ TextArea) 이 거절되지 않고, 한 벌이 바꾼 값 (`fontWeight 777`) 이 번들에 실리며, 생성 sheet 를 비운 번들 (수동 층만) 에 이 type 을 이름으로 부르는 선택자가 없다. 기존 「자기 rule 로 교체」 oracle (`adr345Validate`) 은 네 type 을 자동으로 포함해 통과.
- **원복 RED 2행** (스크립트 + 바이트 복원 cmp): `forms.css` 에 `.react-aria-TextField` 를 되돌림 · `ToggleButton.css` 에 규칙 하나를 되돌림 — 둘 다 게이트 · 새 테스트가 실패한 뒤 복원 (cmp 동일).
- **검사**: 렌더 덤프 기준선 대비 차이 0 (DOM 12,832 요소 · 상태 키, Canvas 1,717 노드) · `codex:design-system` 85 · shared `src/catalog` 실패 3 = 기존 · G3 ratchet 새 실패 1 (`adr295PaletteSymmetry` FilterBar@L) — 그 파일만 다시 돌리면 통과하고 (2회) 파일 전체의 실패 43 = 기준선 43 (같은 집합), 첫 실행의 간헐 실패.
- **배치 2 (Button 가족 — Button · ActionButton · ButtonGroup, 렌더 결과 차이 0)**:
  - **Button**: 수동 층이 내던 두 값 — `border-style: solid` · 눌림 안쪽 그림자 — 을 Button rule 의 `stateStyles` (`borderStyle` · `boxShadow.isPressed`, 선택 분기의 마지막이라 picker 고리를 이긴다 — 시트 규칙이 이기던 순서 그대로) 로 옮겼다. `Button.css` 는 `.react-aria-Button:where(:not([data-catalog-id]))` 로 좁혀 RAC 가 안쪽에 그리는 Button 에만 닿는다 (`:where` 라 특이도 그대로 — 지우지 않은 이유: 그 Button 은 catalog 노드가 아니라 한 벌의 몫이 아니다). `utilities.css` 의 `.button-base` 자식 inherit 규칙도 같은 범위. **LinkButton**: rule 을 Button 에서 통째로 복사하므로 새 두 값이 따라오지 않게 뺐다 (옛 수동 시트가 LinkButton 을 부른 적이 없다 — 동작 변경 0).
  - **ButtonGroup**: DOM 상자는 렌더러 코드의 inline flex 이고 gap 이 코드 표 (`CATALOG_BUTTON_GROUP_GAP`) 라 Canvas 가 그 복사본을 읽었다. gap 을 rule `sizes[size].gap` 으로 옮기고 DOM 렌더러와 Canvas 상자 규칙이 같은 함수 `catalogButtonGroupGap` (활성 rule) 을 읽는다 — 한 벌이 gap 을 바꾸면 둘이 같이 움직인다. 방향 · 정렬 (`orientation` · `align` → flex 방향 · justify) 은 prop 의 뜻이지 모양이 아니라 코드에 둔다.
  - **ActionButton**: Canvas 의 뱃지 모서리 (`manualBoxRule` → `catalogActionBadgeCornerParts`) 가 코드 표를 읽었다. 활성 rule 의 `sizeSelectors[size][".react-aria-Badge"]["border-radius"]` 를 읽게 바꿨다 (생성 시트와 같은 값 — 문자열 동일).
  - **`followsRule`**: `ManualBoxRule` 에 선택 칸을 더했다 — 활성 rule 을 읽는 항목은 `canvas-box` 거절에서 빠진다 (값을 다시 적는 항목만 거절). ButtonGroup · ActionButton 에 표시.
  - **container 가 소유한 부품 (`designSystem/manualScope.ts`)**: 다른 type 의 시트 안에서 Button 을 이름으로 부르는 규칙 13 개 — Tree 의 chevron · 행 끝 버튼, GridList 의 끌기 손잡이, Tag 의 지우기 버튼, 달력 머리글의 버튼 — 은 그 container 의 배치 (`all: unset` · 크기 · 보임 · 회전 · 안쪽 여백) 라 Button 의 모양이 아니다. 한 벌이 Button 모양을 바꿔도 이 배치는 그대로여야 한다. 게이트가 센 이름에서 빼되 시트 · 소유 type · 이름 패턴을 목록 (`CONTAINER_OWNED_PARTS`) 으로 적고, 시트에 그 이름이 없으면 게이트가 실패한다 (낡지 않게). 이 규칙들은 그 container type 이 풀릴 때 그 rule 로 옮긴다. **「기본 한 벌에만」 표시 구간은 쓰지 않았다**: 이 규칙들을 다른 한 벌에서 지우면 Tree 의 chevron 이 늘 숨고 (`visibility: hidden` 만 남음) 배치가 무너진다 — 표시 구간은 값이 한 벌마다 달라도 되는 선언에만 맞다.
  - **게이트 · 테스트**: `manualSheetPaintedNames` (공용) 가 주석 · 좁힌 이름 · container 부품을 빼고 센다 — `adr345Replacement` 와 `adr345FreedTypes` 가 같은 함수를 읽는다. `MANUAL_SHEET_TYPES` 에서 Button 을 뺐다 (ActionButton · ButtonGroup 은 `followsRule` 로 거절 목록에서 빠졌다). `adr345FreedTypes` 에 세 type 을 더했고, 「Canvas 가 한 벌을 따른다」 테스트 — 한 벌이 ButtonGroup gap · ActionButton 뱃지 모서리를 바꾸면 `catalogButtonGroupGap` · `manualBoxRule` 이 그 값을 낸다. `adr345Validate` 의 「manual-sheet type」 예시를 Button → Select 로 바꿨다.
  - **원복 RED 5행** (스크립트 + trap 복원 + cmp, `RESTORED-OK`): a `Button.css` 기본 규칙의 좁힘을 뺌 → 게이트 · freed 실패 / b `Tree.css` 의 chevron 이름을 바꿈 → 「container 부품이 시트에 남아 있다」 실패 / c ButtonGroup gap 을 코드 표로 되돌림 → Canvas 따름 테스트 실패 / d ActionButton 뱃지 모서리를 코드 표로 되돌림 → 같은 테스트 실패 / e Button rule 에서 `borderStyle` 을 뺌 → 생성 sheet 바이트 대조 실패.
  - **검사**: 렌더 덤프 기준선 대비 차이 0 (ButtonGroup · ActionButton owner 포함) · `codex:design-system` 85 · shared `src/catalog` · `src/components` 실패 4 = 기존 3 (`adr344HelperDefinitions` ×2 · `adr336ScheduleBaseline`) + `rangeCalendarSelection` (이 시트는 건드리지 않았다 — HEAD 에서도 실패) · builder `catalogRuntime` 실패 2 = `adr319PreviewCost` (Card 상자 높이 — 내 변경을 되돌린 HEAD 에서도 실패, 어느 커밋부터인지는 미확인) · `s2C1EnumValues` (설치 react-aria 경로 없음 — 환경) · shared · builder 타입 검사 통과. **배치 1 에서 놓친 것**: `utilities.css` 에서 ToggleButton 을 뺀 뒤 `buttonBaseChildInherit` 테스트가 실패하고 있었다 (shared `src/components` 를 돌리지 않았다) — 현재 계약 (catalog 노드 밖 Button 만 · catalog 노드의 글자색 상속은 DOM binding 의 inline `inherit`) 으로 고쳤다.
- **배치 3 (Badge, 렌더 결과 차이 0)**:
  - **옮긴 것**: `Badge.css` 의 선언 전부 — 색 전환 · `.badge-text` 말줄임 · 가운데 정렬 · `overflowMode` 의 `white-space` · 점 상자 (padding 0 · S 8 · M 10 · L 12) · pulse 애니메이션 · forced-colors 테두리 — 를 Badge rule 의 `structure.composition.rootSelectors` 로 옮겼다 (선택자는 시트의 것 그대로 — 특이도 불변). `white-space` 는 상수 `BADGE_OVERFLOW_MODE` 한 블록에서 `containerVariants` (Canvas) 와 DOM 선택자가 같이 파생한다. forced-colors 테두리 폭은 `var(--border-width-thin | thick)` (기본 값 1 · 2px 와 같다 — 폭 토큰 ratchet).
  - **`@keyframes badge-pulse`** 는 `.react-aria-Badge` 선언이 아니라 한 벌이 바꿀 값이 아니므로 `animations.css` 로 옮겼다. `Badge.css` 는 사용자 승인 (2026-12-15) 으로 삭제했고 `index.css` 의 `@import` 도 지웠다 (`CSSGenerator.fillStyle.test` 는 수동 시트 부재를 확인한다).
  - **rule 의 `&` 자기 상태 ratchet (G3 (e))**: `isDot` · `isPulsing` · `overflowMode` 는 상태 어휘 밖의 composition prop 이라 `SELF_STYLES_EXCEPTIONS` 에 Badge 를 사유와 함께 등재했다 (어휘 확장은 하지 않았다 — Canvas 는 dot 을 `skiaPrimitive dot` 으로 그리고 전환 · pulse 는 그리지 않는다).
  - **게이트 · 테스트**: `MANUAL_SHEET_TYPES` 에서 Badge 를 뺐다. `adr345FreedTypes` 에 Badge 를 더했고, 「수동 층이 이름을 부르지 않는다」 검사는 `index.css` 가 가져오는 시트만 읽는다 (Builder 패널 전용 `ComponentList.css` 의 `.react-aria-Badge` 는 번들 밖).
  - **원복 RED 4행** (스크립트 + trap 복원 + cmp, `RESTORED-OK`): a `Badge.css` 에 점 padding 규칙을 되돌림 → 게이트 · freed 실패 / b rule 의 색 전환 제거 → 덤프 차이 153 (전환) / c rule 의 S 점 상자 제거 → 덤프 차이 34 (폭 · 높이) / d `truncate` 의 `white-space` 를 바꿈 → 덤프 차이 1097. 행 d 가 만든 변경이 ActionButton · ToggleButton 의 생성 시트에도 번져 (`overflow-mode` 를 읽는 쪽) 원복 뒤 `pnpm generate:css` 로 다시 만들어 작업 트리가 깨끗함을 확인했다.
  - **알려진 차이 (관측 밖)**: forced-colors `border` 단축 속성이 시트 → 생성 시트로 옮기며 크기 규칙의 `border-width` 와 같은 특이도에서 순서가 뒤바뀌었다. 폭 값이 같아 (thin 1px) 결과는 같고, 덤프는 `forced-colors` 를 관측하지 않는다.
  - **검사**: 렌더 덤프 기준선 대비 차이 0 (Badge 크기 · 변형 · dot · pulsing · overflowMode owner 포함) · `codex:design-system` 85 · shared tsc · builder type-check 통과 · shared `src/catalog` · `src/components` 실패 4 = 기존 (`adr344HelperDefinitions` ×2 · `adr336ScheduleBaseline` · `rangeCalendarSelection`) · builder `catalogRuntime` 실패 2 = 기존 (`adr319PreviewCost` · `s2C1EnumValues`). 라이브 Builder 확인은 이관 전체가 끝난 뒤.
- **배치 4 (Switch · Radio · RadioGroup · Checkbox · CheckboxGroup, 렌더 결과 차이 0)**:
  - **수동 시트를 비-카탈로그로 좁힘**: `Switch.css` · `Radio.css` · `Checkbox.css` 의 모든 규칙 (그룹 위임 포함) 이 `:where(:not([data-catalog-id]))` 를 단다 — 이름과 그룹 이름 둘 다 (`.react-aria-RadioGroup…[data-radio-size] .react-aria-Radio…`). 공유 `Switch` · `Checkbox` · `Radio` (RAC 본체 — Builder chrome) 만 남는다. 이름을 부르는 선언은 포맷터가 `:where()` 를 줄바꿈해도 범위로 읽는다 (`NON_CATALOG_SCOPED` 가 공백을 허용 — 처음엔 줄바꿈된 선택자를 놓쳐 `RadioGroup` 이 칠하는 것으로 셌다).
  - **rule 로 옮긴 값 (카탈로그 노드에 닿던 것만 — `VITE_STRIP_TYPES` 실험으로 가렸다)**:
    - Switch: 루트의 `forced-color-adjust: none` (`stateStyles` — 강제 색에서는 `auto`) · 크기별 `line-height` (`sizes.lineHeight`) · track `.indicator` 의 flex · 가운데 정렬 · 실선 테두리 폭 thick · 200ms 전환 · thumb `::before` 의 `content` · block · 전환 (`rootSelectors`).
    - Radio: `width: fit-content` (Canvas 상자 규칙이 같은 값을 다시 적던 것 — `containerStyles` 로 옮기고 상자 규칙 항목은 지웠다) · 루트 `position: relative` · 기본 글자 단의 행간 · 강제 색 · 고리 `.indicator` 의 block · 축소 금지 · border-box · 실선 · thick 폭 · 0.2s 전환.
    - Checkbox: 루트 `position: relative` · `white-space: nowrap` · 강제 색 · 비활성 색 (`stateStyles` — 변형 없는 루트에서는 생성 시트의 변형 가지가 맞지 않는다) · 크기별 행간 · 상자 `.checkbox` 의 flex · 가운데 · 축소 금지 · 실선 · thick 폭 · 전환 · 체크 `svg` 의 `fill: none` · `stroke: var(--checkmark-color)` · 전환.
    - 그룹의 크기가 항목 글자 단을 정하는 위임 (`[data-radio-size] .react-aria-Radio` · `[data-checkbox-size] …` 의 font-size · line-height) 은 RadioGroup · CheckboxGroup rule 의 `composition.sizeSelectors` 로 옮겼다 (DOM 만 — Canvas 는 항목 자신의 크기를 읽는다). 글자 단은 `--catalog-token-text-*` — 터치 벌에서는 글자 토큰이 달라 옛 수동 `--text-*` (고정) 와 값이 갈릴 수 있다 (기본 데스크톱 값은 같다 — 2f 터치 parity 에서 본다).
    - 쓰이지 않는 사용자 정의 속성 (`--label-font-size` · `--radio-gap` · `--radio-color` · `--cb-*` · `--selected-color` · `--switch-*`) 은 읽는 곳이 없어 (grep) 옮기지 않았다 — 공유 본체 몫.
  - **Canvas 쪽 값 복사 3 곳을 활성 rule 읽기로**: Switch 라벨 글자 (`ownerTextParts` 의 고정 표 → `itemLabelFontParts("Switch", "Label", "SwitchButton")` — 활성 `Switch.sizes` 의 글자 · 행간 · 굵기), 그룹 항목 행 최소 높이 (`GROUP_ITEM_INDICATORS` 표 → 항목 rule 의 `sizes[size].indicator.boxSize`). Switch · RadioGroup · CheckboxGroup 에 `followsRule: true`. 쓰이지 않게 된 `ownerTextParts` 는 지웠다.
  - **container 가 소유한 부품**: `Table.css` · `GridList.css` · `Tree.css` 가 자기 행의 선택 Checkbox 에 주는 규칙 (색 변수 · 격자 칸 · 패딩 0 · 축소 금지) 은 그 container 의 배치라 `CONTAINER_OWNED_PARTS` 에 올렸다 (시트에서 이름이 사라지면 게이트가 실패한다).
  - **게이트 · 테스트**: `MANUAL_SHEET_TYPES` 에서 Switch · Radio · RadioGroup · Checkbox · CheckboxGroup 을 뺐다. `adr345FreedTypes` 에 다섯 type 을 더했고, 「Canvas 가 한 벌을 따른다」 테스트에 Radio · Checkbox 상자 · Switch 글자 단 (한 벌이 바꾸면 그룹 행 높이 · Switch 라벨 글자가 같이 움직임) 을 더했다.
  - **원복 RED 7행** (스크립트 + trap 복원 + cmp, `RESTORED-OK`): a `Checkbox.css` 기본 규칙의 좁힘을 뺌 → 게이트 · freed 실패 / b Switch thumb 의 `content` 제거 → 덤프 차이 1064 / c Radio 고리의 실선 제거 → 320 / d Checkbox 체크의 stroke 제거 → 208 / e CheckboxGroup 의 항목 글자 단 제거 → 384 / f 그룹 행 높이를 상수로 되돌림 → Canvas 따름 테스트 실패 / g `Table.css` 의 Checkbox 이름을 바꿈 → 「container 부품이 시트에 남아 있다」 실패.
  - **알려진 차이 (관측 밖)**: 강제 색의 `forced-color-adjust` 는 생성 규칙 (`stateStyles` 의 `forcedColors` 가지 — 시트의 `@media` 안) 이 맡는다 — 덤프는 강제 색을 관측하지 않아 생성 시트를 읽어 확인했다 (`none` 뒤에 `@media (forced-colors: active) { auto }` 가 실린다).
  - **검사**: 렌더 덤프 기준선 대비 차이 0 · `codex:design-system` 145 · 85 · shared tsc · builder type-check 통과 · shared `src/catalog` · `src/components` 실패 4 = 기존 (`adr344HelperDefinitions` ×2 · `adr336ScheduleBaseline` · `rangeCalendarSelection`) · builder `catalogRuntime` 실패 2 = 기존 (`adr319PreviewCost` · `s2C1EnumValues`).
- **배치 5 (Tabs 가족 — Tabs · TabList · Tab · TabPanel · SelectionIndicator, DOM 차이 0)**:
  - **수동 시트**: 이 가족의 수동 시트는 `TabsIndicator.css` 하나다. 모든 규칙이 비-카탈로그 범위 (`:where(:not([data-catalog-id], [data-catalog-id] *))` — 이름마다) 만 칠한다. 이 범위 모양은 `NON_CATALOG_SCOPED` 가 읽도록 정규식을 넓혔다. 카탈로그 Tab 의 `::before` 선은 늘 투명이라 (선택 색은 비-카탈로그 범위 안) 옮기지 않았다.
  - **rule 로 옮긴 값 (`VITE_STRIP_TYPES` 실험으로 가림 — 카탈로그 노드에 닿던 것만)**: SelectionIndicator 막대의 `position: absolute` · 둥근 모서리 (`var(--radius-full)`) · `pointer-events: none` · 이동 · 크기 전환 · 강제 색 (`Highlight` · 비활성 `GrayText`) · 감소 모션 → Tab rule 의 `rootSelectors` (`& .react-aria-SelectionIndicator`). 가로 · 세로 막대 상자 (2px, 세로는 12px 앞) → TabList rule 의 `rootSelectors` (`&[data-orientation] .react-aria-Tab .react-aria-SelectionIndicator` — RAC Tab 은 `data-orientation` 을 달지 않아 TabList 쪽 선택자여야 한다. 처음 Tab 쪽에 두었다가 덤프 차이 82 로 잡혔다). Tab 안 label Text 의 글자 · 색 상속 → Tab rule 의 `& .react-aria-Text.react-aria-Text`. 값은 한 블록 `TAB_INDICATOR_BOX` 에서 파생한다 (선택자 특이도는 시트와 같거나 (0,3,0) 로 낮아졌으나 덤프 차이 0).
  - **Canvas 쪽 값 복사 4 곳을 활성 rule 읽기로**: Tab 상자 규칙의 막대 두께 · 모서리 (`TAB_INDICATOR = 2` · `radius: 9999` 상수 → `catalogTabIndicatorStyles` 가 활성 Tab · TabList rule 의 같은 항목을 읽음), 세로 막대 상자 (`catalogSelectionIndicatorLayout` 의 고정 2px · -12px → 같은 함수), 선택 Tab 글자색 (`MANUAL_ITEM_LABEL_COLORS.Tab.selectedText` 가 시트의 `var(--fg)` 를 복사했던 것 → 항목 지움, rule 의 `isSelected` 가지), TabPanel 의 `flexGrow: 1` 상자 규칙 (rule 의 `containerStyles` 와 중복이라 지움). Tab 에 `followsRule: true`.
  - **발견한 결함 둘 (수정)**: ① rule `containerStyles` 의 `flexGrow` 가 Canvas 상자 키 (`CATALOG_CANVAS_BOX_KEYS` · `BOX_LAYOUT_KEYS`) 에 없어 조용히 버려지고 있었다 (TabPanel 은 상자 규칙이 대신 줬다) — 키를 더했다 (이 키를 쓰는 rule 은 TabPanel 뿐). ② 비활성 + 선택 Tab 의 글자색이 Canvas 에서만 선택 색 (어두움) 이 비활성 색을 덮었다 — DOM 은 198 (비활성). `selectedText` 를 지우자 Canvas 도 rule 트리를 따라 DOM 과 같아졌다 (덤프의 Canvas 차이 1 = 이것).
  - **게이트 · 테스트**: `MANUAL_SHEET_TYPES` 에서 Tab · TabList · Tabs · SelectionIndicator 를 뺐다 (TabPanel 은 상자 규칙을 지워 거절 목록 밖). `adr345FreedTypes` 에 다섯 type 을 더했고 「Canvas 가 한 벌을 따른다」 테스트에 막대 두께 · 세로 상자 · 모서리를 더했다. `adr345RuleReadGate` 의 낡은 등재 (`radius: 9999`) 를 뺐다.
  - **원복 RED 6행** (스크립트 + trap 복원 + cmp, `RESTORED-OK`): a `TabsIndicator.css` 의 Tab 규칙 좁힘을 뺌 → 게이트 · freed 실패 / b 막대의 `pointer-events` 제거 → 덤프 차이 41 / c 세로 막대 상자 비움 → 51 / d label Text 의 `color: inherit` 제거 → 289 (`font-size: inherit` 제거는 반응 없음 — Text 가 같은 크기를 다른 길로 받아 DOM 에서는 중복. 시트와 같게 두었다) / e Canvas 막대 두께를 상수로 되돌림 → Canvas 따름 테스트 실패 / f `flexGrow` 를 Canvas 상자 키에서 뺌 → Canvas 차이 (세로 TabPanel 폭 1852 → 0).
  - **알려진 차이 (관측 밖)**: 강제 색 · 감소 모션 블록과 비-카탈로그 시트의 `::before` 는 덤프가 관측하지 않는다 — 생성 시트 (`generated/Tab.css`) 를 읽어 확인했다 (`@media (forced-colors: active)` 안 `Highlight` · `GrayText`, `@media (prefers-reduced-motion: reduce)` 안 `transition: none`).
  - **검사**: DOM 덤프 기준선 대비 차이 0 (Canvas 1 = 위 ② 의 의도한 수정) · `codex:design-system` 146 · 85 · shared tsc · builder type-check 통과 · shared `src/catalog` · `src/components` 실패 4 = 기존 · builder `catalogRuntime` 실패 2 = 기존.
- **배치 6 (Select, 2026-12-19 — 수동 선언은 달력 머리글 안 월 · 연 선택기 4줄뿐이라 Calendar 가 소유한 부품으로 분류)**: Select rule 은 이미 트리거 안쪽 여백 · 값 · 팝오버를 `composition.delegation` 으로 내고 있었다 — 시트의 이름 (`CalendarCommon.css` 의 `.react-aria-Select` 네 줄: 머리글 안 flex 몫 · 트리거 왼쪽 8px) 만 거절 사유였다. `CONTAINER_OWNED_PARTS` 에 (Calendar · Select) 를 올리고 `MANUAL_SHEET_TYPES` 에서 Select 를 뺐다. `adr345FreedTypes` 에 Select 를 더했고 `adr345Validate` 의 「manual-sheet type」 예시는 Menu 로 바꿨다. 한 벌 X 의 Select 규칙: `--select-btn-pad-start = px` · `--select-btn-pad-end = py` · 값 ↔ 화살표 gap = Button rule 의 size gap (기본 한 벌의 `gap: var(--spacing-xs)` bridge 를 뺌) · 루트 gap = py. Canvas 는 같은 변수를 `rulePartRules` 로 읽는다. live (Builder 5174, L): X 트리거 padding `8 8 8 13` · gap 8 · 높이 36 · 루트 Canvas 64 = DOM 64, Spectrum 2 는 `10 8 10 15` · gap 4 · 루트 70 = 70 (변화 없음).
- **배치 6 후속 — 필드 상자의 끝 길이를 rule 로 (2026-12-19)**: `fieldPrefix.ts` 의 코드 상수 (NumberField 증감 간격 · 끝, ComboBox 끝 · 간격, 날짜 간격, SearchField) 를 `boxEnd` (상자 Group 의 끝 padding, 테두리 제외) · `boxGap` (Input ↔ 끝 컨트롤) 크기 칸으로 옮겼다 — NumberField · ComboBox · DatePicker · DateRangePicker · SearchField · TextField 의 기본 rule 이 S2 값을 가지고, `catalogFieldBoxStyle` (Canvas · DOM 공용) 이 활성 rule 에서 읽는다. 기본 한 벌의 6 필드 × 5 크기 × (버튼 유무) 값은 이관 전과 동일 (바이트 대조). X 한 벌: `boxEnd = py − 2` · `boxGap = py` · 루트 gap = py 한 규칙. live (5174, L): NumberField · ComboBox 끝 6 · 간격 8 · 버튼 위치 Canvas = DOM. `adr345SharedRoot` 는 TextField · TextArea 의 루트 값 비교에서 `boxEnd` · `boxGap` 을 뺀다 (루트 CSS 값이 아님).
- **배치 7 (Tag 가족 — Tag · TagGroup · TagList, 2026-12-19, DOM 차이 0)**: `TagGroup.css` 의 선언 전부 (칩 · 칩 목록 · maxRows 측정 미러 · 「Show all」 버튼 · 앞 아이콘 · 아바타 · 지우기 버튼 · 변형 색 · 크기별 블록 · 설명 · 오류) 를 TagGroup rule 의 `partStateStyles` 로 옮겼다 (`catalog/rule/tagGroupDom.ts` — `structure` 가 없는 rule 이라 기본 상자 emit 이 일어나지 않는다). 시트는 비었다 (파일 삭제는 사용자 승인 대기). 크기별 블록은 한 함수 `tagChipSizeStyles` 가 낸다 — 보이는 칩과 측정 미러 (`.react-aria-TagList[data-tag-size]`) 가 같은 값을 쓰고, 한 벌이 같은 키를 자기 사다리로 쓴다. 칩의 hover · disabled 는 `& .react-aria-Tag%` 조건 트리, 변형 · 라벨 위치 선택자는 `:where()` 로 옛 특이도를 지켰다 (생성 상태 블록이 순서로 이기는 것 그대로).
  - **oracle**: 브라우저 덤프 (Preview iframe, 요소 31 × 시나리오 20 — 크기 5 · 상태 7 (hover · pressed · selected · disabled · focus-visible · allows-removing · href) · 강조 선택 · 변형 5 · side 라벨 · 라벨 끝 정렬, 전환은 꺼서 결정적) 을 이관 전과 대조: **Spectrum 2 에서 차이 0** (남은 것은 페이지 위쪽 컴포넌트 높이가 달라 숨은 목록의 절대 위치가 4px 다른 것). transition 값도 같다.
  - **게이트**: `MANUAL_SHEET_TYPES` 에서 Tag · TagGroup · TagList · Avatar · FieldLabel 을 뺐다 (뒤 둘은 `TagGroup.css` 만 칠하던 이름). `CONTAINER_OWNED_PARTS` — 지우기 버튼 항목을 지우고 (시트에서 사라짐) Table 의 배열 셀 칩 목록 (`Table.css` TagList) 을 더했다. `stateConsumers` — TagGroup 의 크기별 칩 · 목록 블록 (`padding` · `padding-right` · `min-height` · `gap`) 을 한 벌이 쓸 수 있는 DOM 값으로 등록 (V3). `adr345FreedTypes` 에 Tag · TagGroup · TagList 추가, `tagGroupMirrorChipSize` 계약 테스트는 생성 시트 기준으로 (미러 셀렉터 병기 · 보이는 칩과 같은 선언).
  - **Canvas 쪽 값 복사를 활성 rule 읽기로**: `manualBoxRules` 의 Tag (지우기 버튼 상자 · 앞 아이콘 · 아바타 크기) · TagGroup · TagList (칩 목록 상자) 가 `tagGroupDom` 블록을 읽는다 (`followsRule`). **발견·수정**: 지우기 버튼이 있는 칩의 끝 여백이 Canvas 에서 크기와 무관하게 M 값 (`spacing-xs`) 이었다 — DOM 은 크기별 (3xs ~ md). 크기별 값으로 읽게 했다 (기본 한 벌의 XS · S · L · XL Canvas 가 DOM 과 같아진다).
  - **한 벌 X**: Tag 의 padding = `(py, px) − 1` (`writeControl`), TagGroup 의 칩 블록 (보이는 칩 · 미러 · Show all) 도 같은 수, 지우기 버튼이 있는 칩은 끝 `py − 1` (18px 버튼 상자가 위 · 아래 · 끝에서 `py`), 칩 사이 간격 = `py` (목록 블록 · TagList rule), 목록 최소 높이 = `H`. live (5174): Tag M — padding `6 10`, 높이 32, Canvas 86.62 ≈ DOM 86.63, 미러 폭 = 실제 칩 폭, 크기 5개 모두 `5/8 · 5/8 · 6/10 · 7/12 · 8/13`, 끝 `5 · 5 · 6 · 7 · 8`.
  - **글리프 크기 (2026-12-19 후속)**: 앞 아이콘 · 아바타 · 지우기 버튼 상자 · 지우기 X 의 크기를 크기별 블록 (`tagGlyphSizeStyles`) 으로 옮겼다 — DOM 과 Canvas (`manualBoxRules` Tag 의 크기별 part · 지우기 버튼 상자 · 모서리 · 글리프) 가 같은 블록을 읽는다. 기본 한 벌은 모든 크기에서 14 · 16 · 18 (모서리 9) · 14 로 이전과 같다. 한 벌 X: 앞 아이콘 · 아바타 = `1lh` (14 · 16 · 18 · 20 · 22), 지우기 버튼 = `1lh` 정사각 (위 · 아래 · 끝에서 `py`) 에 모서리 반지름 `lh/2`, 그 안 X = `lh − 4` (버튼 안쪽 여백 2) = `Tag.sizes.iconSize` (데이터 항목 chip 의 Canvas 지우기 글리프). live: X 아이콘 · 아바타 5크기 14 · 16 · 18 · 20 · 22, X 10 · 12 · 14 · 16 · 18, Spectrum 2 는 14 · 16 · 14 고정.
  - **남은 것**: 앞 아이콘 · 아바타 ↔ 글자 간격 (4) 과 데이터 항목 chip 의 Canvas 아바타 지름 (`leadingAvatar.size` 16) · 앞 아이콘 간격은 변형 단위 값이라 크기별 식으로 쓸 칸이 없다 — 크기별 칸을 만들면 옮길 수 있다.
- **배치 8 — Button · LinkButton 가로 padding 을 바깥 면 거리로 (2026-12-19, 기본 한 벌 변화 0)**: Button 의 테두리는 variant 마다 다르다 (fill 0 · outline 2) 라 가로 padding 을 숫자 하나로 적으면 outline 이 4px 넓었다 (세로는 `minHeight` 가 잡아 같았다). 크기 칸 `paddingXEdge` (`padding` = 값 자체, 기본 · S2 / `outer` = 바깥 면까지의 거리) 를 더했다 — `outer` 면 padding = `paddingX − 그 record 의 테두리`. 소비처 셋이 같은 식을 읽는다: 생성 CSS 크기 블록 (`CSSGenerator` `paddingXCss` — `calc(<paddingX> − var(--catalog-button-border-width))`), Canvas 상자 (`catalogBoxModel` — record 의 `borderWidth` 를 뺌, `catalogPaddingXOuter` 가 rule 의 크기 칸을 읽는다), DOM inline (`catalogDeviceSpacingCss` — 같은 식을 장치 변수 위에 쓴다). 작성한 padding 은 그대로다. 기본 rule 의 Button 크기 5개는 `paddingXEdge: "padding"` — 생성 CSS 바이트 동일. 한 벌 X: `paddingX = px` · `paddingXEdge = "outer"`. live (L): X 의 fill 과 outline 이 같은 폭 — DOM 74.49 · Canvas 74.52 (이전 outline 78.49), padding 13 (fill) · 11 (outline) + 테두리 2. Spectrum 2 의 outline 은 92.49 그대로. 화면 가로 추가 확인: 크기 M · S · XS 와 LinkButton 은 단위 테스트 (규칙 값 · 생성 CSS) 로만 봤다.
  - **되돌림 (2026-12-22, 사용자 결정)**: 직접 쓴 padding 은 테두리 안쪽 거리라 X 안에서 padding 의 뜻이 둘이 되고, 직접 쓰면 폭이 다시 갈렸다. 「고정 치수는 테두리를 포함, 내용에 맞춘 치수는 테두리를 더한다」 한 규칙으로 정하고 `paddingXEdge` 와 그 계산 셋을 지웠다 — X 의 outline 도 S2 처럼 테두리만큼 넓다. 기록 `docs/changelog/2026-12-22-formula-button-outline-width.md`.
- **남은 것**: Card · SearchField 는 이미 거절 목록 밖이라 옮길 것이 없다. 2e-2 권장 범위 (Button 가족 · field 루트 · Checkbox · Radio · Switch · Badge · Card · Tabs) 의 이름은 모두 `MANUAL_SHEET_TYPES` 밖이다 (2f 에서 목록과 대조).

**2f 기록 (2026-12-15 — 미커밋)**: G2 browser parity · live. 단위 3 (2f-1 브라우저 파일 · 2f-2 원복 RED · 2f-3 live).

- **G2 파일**: `apps/builder/tests/adr248-g3/adr345DesignSystemParity.browser.test.ts` (7 테스트). 시험 한 벌은 `registerBuilderDesignSystem` (검사 · 묶음 CSS · library) 으로 등록하고 테마 칸으로 이름을 붙여 `setActiveTheme` 로 바꾼다 — Builder 와 같은 길. 한 workspace 의 같은 노드를 Canvas (layout 입력 · Skia 노드) 와 DOM (`renderCatalogDom` + `applyCatalogPreviewTheme`) 으로 잰다.
  - 행 1: Button M 반경 참조만 `radius.full → radius.md` — Skia · DOM 9999 → 8 → 9999, 전환 뒤 문서를 다시 연 세션 (`reopenSession`) 이 전환한 세션과 같다.
  - 행 2: `controlHeight.M` 32 → 40 — Button 여백 7 → 11 · Badge 6 → 10, 되돌리면 같다. 교체 Button 의 `center` (40 에서 11) 와 명시한 0.
  - 행 3: `spacing.md` 12 → 20 (GridListItem 좌우) · `spacing.lg` 16 → 24 (hide · compact TabList 간격, Dialog 바닥 ButtonGroup 위 여백 — 생성 시트라 DOM 만).
  - 터치: 터치 벌이 없는 한 벌 = 1.25 / 17 — 한 벌의 묶음 CSS 가 터치 보기 (`:root[data-catalog-touch]`) 에서 기본 한 벌과 같은 모양이고 높이는 resolver 의 터치 맵 (40) 과 같다.
  - 활성 rule 표: Tab 선택 막대 두께 2 → 5 (TabList rule 의 막대 상자) — Skia · DOM.
- **측정 함정**: 카탈로그 노드의 DOM 상자 · 모서리 · 여백은 record 에서 인라인으로 나온다 — 어느 묶음이 로드됐는지 못 가른다. 묶음만 읽는 측정은 카탈로그 노드가 없는 plain `react-aria-Button` (`plainButton`) 으로 한다. 처음 판은 이것 없이 묶음 교체를 끊어도 통과했다 (RED d).
- **결함 1 수리** (G2 행 2 가 드러냄): 교체한 Button 이 `paddingY` 를 길이 (0 포함) 로 쓰면 library 가 만들어지지 않았다 — `boxAt` 이 중앙 정렬 판독 (`s2ControlPaddingY`) 의 `undefined` 를 값 없는 key 로 실어 검증이 거절. `?? sized.paddingY` 로 쓴 길이를 싣는다 (`codeCatalogLibrary.ts`). 단위 `adr345StatedPadding.test.ts` (RED → GREEN).
- **알려진 모양 (결함 아님)**: 기본 Button rule 은 `structure.stateStyles.paddingTop · paddingBottom` 에 중앙 정렬식을 따로 갖는다 — 길이를 쓰는 교체는 이것도 빼야 묶음 CSS 가 그 길이를 쓴다 (G2 의 0 한 벌이 그렇게 한다).
- **원복 RED** (스크립트 `red2f*.sh`, 매 행 바이트 복원 확인): 반응 8 — 해상 맵의 control height 를 기본으로 (b) · 터치 벌 기본값을 desktop 으로 (c) · DOM 묶음 교체 끊기 (d) · library 가 쓴 여백을 버림 (f, 파일이 열리지 않음) · GridList.css 에 `12px` 하드코딩 (h) · Dialog rule 에 `16px` (i) · 묶음 순서 뒤집기 (e — 단위 `adr345Css`) · 명시한 크기 기록 삭제 (g — 단위 `adr345Css`). **반응 없음 2**: 테마 설치에서 `installThemeMaps(snapshot)` 를 빼기 (a) · `setActiveDesignSystem(set)` 를 빼기 (a2) — 이 파일의 값은 한 벌의 library 와 묶음 CSS 에 이미 굳어 있고 설치 맵 없음 (null) 은 활성 한 벌의 값을 읽어서 같은 값이 나온다. 이 두 줄은 `adr345ActiveSwitch` · `adr345SessionSwap` (단위) 가 막는다 — 브라우저 파일이 보는 층이 아니다.
- **검사**: G2 파일 7 통과 · shared `designSystem` + `adr345Replacement` + `adr345RuleReadGate` + `generated` 13 파일 73 통과 · shared tsc · builder type-check 통과 · `pnpm gate:g3-ratchet` 실행 629 · 실패 105 (기준선 104 — 105 째는 `adr295PaletteSymmetry` FilterBar@L 1건이 첫 실행만 실패하는 흔들림) · 새 실패 0.
- **live (chrome-devtools-mcp · dev 5173 · 새 프로젝트 `g2-live` — 확인 뒤 삭제)**: Builder 개발 핸들 (`__COMPOSITION_CATALOG__.designSystem`) 로 시험 한 벌 둘을 등록하고 기존 테마에 `updateTheme` 로 이름을 붙였다. 반경 한 벌: Canvas 반경 9999 → 8 · Preview iframe (비교 모드) 의 `#catalog-design-system-components` 묶음이 들어오고 Button `border-radius` 8px → undo 로 9999 · 묶음 제거. 높이 한 벌: Canvas 높이 32 → 40 · 여백 7 → 11 · Preview 높이 40px · `padding-top` 11px → undo 로 32 · 7. Canvas 와 Preview 가 매 단계 같았다. 콘솔 오류 0 (404 자원 1건 — 어느 자원인지는 확인하지 않았다).
- **관측 밖**: 터치 Canvas 는 제품이 그리지 않는다 (사용자 결정 7 — Canvas 는 desktop 만) — 터치 쪽은 DOM 과 resolver 맵의 대조이고 Canvas 터치 arm 은 ADR-295 하니스 (`adr295PaletteSymmetry`) 가 맡는다. Shadow 양쪽 (행 6 의 정상 대조군) 은 브라우저 파일에 넣지 않았다 — 단위 `adr345ShadowReach` 가 있다.

**Phase 2 닫힘 판독 (2026-12-15 — 판독 1, 수리 없음)**: 독립 reviewer 가 `7931b7825..a224c55a02` 를 읽었다 — shared `designSystem` · `adr345*` 101 · builder `adr345*` 18 통과 · `design-system-bundle-gate` 생성기 0 · `generate-css --check` 162 입력이 디스크와 같음 · 세션 교체 rollback (`onRollback` 이 `install` 보다 먼저 등록) · 두 consumer 도달 · V1 거절 목록과 실제 시트 일치 · 마이그레이션 코드 0. **머지를 막는 문제 0**. 확인하지 못한 것 (재현 시나리오 없음 → LOW deferred):

- `CONTAINER_OWNED_PARTS` 의 Tree 안 slot 없는 Button · Table · GridList · Tree 안 Checkbox 가 한 벌 교체 뒤에도 수동 시트 값을 유지한다 — 기존 비대칭이 남는 자리 (Checkbox 의 `--checkmark-color` 는 Table · Tree 가 자기 값을 설정하는 같은 부류, 일반 Checkbox 는 생성 시트가 설정).
- 운영 빌드에서 Vite 가 Preview 정적 시트에 다른 CSS 를 합치면 `applyDesignSystemCss` 가 그것까지 끈다 (dev 는 `index.css` 한 장) · Publish 의 자기 규칙도 같다 — 한 벌을 바꾸는 Publish 는 Phase 4.
- `library.ts` identity 대조가 성공 handler 안에서 throw 하면 `pending` 이 남는다 · 준비가 끝나기 전 테마 고침이 `DesignSystemNotPreparedError` 를 낸다 · 같은 id 새 revision 이 준비된 이전 revision 을 가린다 — 모두 Phase 3 · 4 의 등록 경로가 생길 때의 문제.
- §6 Q2 의 불리한 조합 (Table 안 Button · Dialog 안 field) 이 G2 행에 없다.
- 보강 판별 조건: V1 게이트는 직접 `@import` 와 `.react-aria-<Type>` 이름만 센다 — 「수동 층이 교체 type 을 칠하는가」는 시트의 비-scope 선택자 · 생성 시트가 읽는 변수의 설정처 · container-owned 정규식에 걸리는 노드 셋으로 판정한다.

### Phase 3 — shadcn 계열 한 벌 · 입력 skill · 고르는 화면

**확정 (2026-12-15)**: 5 = registry 스냅샷 fixture + 대조 게이트 · 기준 = Vega (`aria-vega` base — React Aria 기반 registry 항목 존재를 확인했다) · 6 = 색 공유 · 7 = 「Style」 · `Input` 을 field 가족에 포함 (§8).

**실행자 판정 — 단계 분할 (2026-12-15, 승인 범위 안의 구현 단위)**:

| 단계 | 내용                                                                                                                                                                                                                       |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3a   | 출처 fixture (registry 원본 JSON 그대로 + URL · 받은 날 · 갱신 생성기) · Tailwind 환산 표 · 추출기 (클래스 → px) · 대조 게이트 (한 벌이 없는 상태에서 RED)                                                                 |
| 3b-0 | `Input` 을 교체 가능하게 — `ColorPicker.css` 의 중첩 `.react-aria-Input` 선언을 rule 로 옮기고 V1 목록에서 뺀다 (`adr345FreedTypes`)                                                                                       |
| 3b   | 한 벌 `catalog/designSystem/shadcn/{tokens,rules}.ts` — 저장형 (`$length`, `json(TABLE)` 복사 금지). Button 을 등록 · Canvas · Preview 끝까지 먼저 닿게 한 뒤 field 가족 · Checkbox · Radio · Switch · Badge · Card · Tabs |
| 3c   | skill `.claude/skills/design-system/SKILL.md` + 두 번째 표본 (skill 절차만으로 만든 작은 한 벌, type 3 개 이상) 검증                                                                                                       |
| 3d   | Themes 패널 「Style」 축 · 준비된 한 벌만 보이게 · Components 페이지 다시 그리기                                                                                                                                           |
| 3e   | G3 browser (`adr345ShadcnParity`) · 원복 RED · live (Builder · Preview 비교 모드) · 판독 1 · 닫기 문서                                                                                                                     |

- shadcn variant (`default · outline · secondary · ghost · destructive · link`) · size (`xs · sm · default · lg`) 를 S2 이름 (`variant` × `fillStyle` · XS ~ XL) 에 옮기는 **대응표를 한 곳** (한 벌 데이터의 머리말 + skill) 에 적는다 — D2 는 바뀌지 않는다. 출처가 없는 칸 (XL 크기 · S2 에만 있는 variant) 은 「출처 없음」 분류 목록으로 게이트가 구분한다 (`componentRulesTable.static.test.ts` 의 의도적 리터럴 목록과 같은 방식).
- 한 벌 데이터 · 출처 fixture 는 Builder 쪽에서만 등록한다 (검증기를 Preview · Publish 첫 chunk 에 넣지 않는다 — `design-system-bundle-gate` 재실행).

**Phase 3 원 계획 (그대로 유지)**:

- 한 벌 데이터 `catalog/designSystem/shadcn/{tokens,rules}.ts` + 출처 fixture + 대조 게이트 (사용자 결정 4 · 5).
- 저장소 skill `.claude/skills/design-system/SKILL.md` (`.agents/skills` 심링크 · `INDEX.md`) — 절차: 원본 토큰 → 저장소 토큰 이름 대응표 → 모양 차이를 type 단위 rule 로 → `validateDesignSystem` → Components 페이지에서 `cross-check`. 금지: CSS · `:root` 토큰 직접 작성.
- Themes 패널의 축 (사용자 결정 7) · Components 페이지 다시 그리기.
- G3 의 「두 번째 표본」 = skill 절차만으로 만든 작은 한 벌 (type 3 개 이상) 이 검증기를 통과하는지.

### Phase 3 기록 (2026-12-15)

**한 일 (3a ~ 3e)**

- **3a 출처 fixture**: `catalog/designSystem/shadcn/source/` — registry `aria-vega` 항목 14 (button · toggle · toggle-group · button-group · input · input-group · textarea · label · checkbox · radio-group · switch · badge · card · tabs) 원본 JSON 그대로 + `manifest.json` (URL · 받은 날 2026-12-14). 갱신은 `scripts/design-system/refresh-shadcn-source.mjs` 하나만 네트워크를 읽는다 (`.prettierignore` — 원본 보존). `tailwind.ts` 가 클래스를 px 로 읽는다 (`--spacing` 4 · `--radius` 0.625rem × 0.6 · 0.8 · 1 · 1.4 · 1.8 — docs/theming 에서 고정). 게이트 `adr345ShadcnSource.test.ts`.
- **3b-0 `Input` 해제**: 교체 불가 목록의 유일한 근거는 `ColorPicker.css` 의 중첩 `.color-picker-content .react-aria-Input` 블록이었고 그 class 는 어느 TSX 에도 없다 (죽은 규칙 — 삭제). `replacement.ts` 에서 `Input` 을 뺐다.
- **3b 한 벌** `shadcn/{tokens,rules,index}.ts` + `authoring.ts` (`derive` · `px` · `unpatchedLengthForms` — 기본 rule 복사 + 상대 길이가 굳으면 던짐). 교체 type 12 — Button · ToggleButton · ActionButton (크기 · 모서리 · 여백 · gap · 아이콘, 세로 여백은 `"center"`) · Input (TextArea 는 별칭으로 같이) · Badge · Card · Switch · Tab · TabList. Checkbox · Radio 는 토큰 (`control-sm-*` 4 · `height-sm` 16) 만으로 같다. 값 대조 게이트 `adr345ShadcnSet.test.ts` — 모든 크기가 출처와 비교되거나 `NOT_SOURCED` 목록 (XL · 출처 없는 크기) 에 있어야 한다.
- **3c skill** `.claude/skills/design-system/SKILL.md` (+ `.agents` 심링크 · 두 INDEX) · 표본 `adr345SkillSample.test.ts` (skill 절차만으로 만든 3 type 한 벌 — 검증기 · 출력 · 대비 검사 통과).
- **3d** Themes 패널 「스타일」 절 (`Design system` 선택 — 사용자 결정 7), host `useActiveDesignSystem` · `setActiveThemeDesignSystem`, 내장 한 벌은 처음 쓸 때 등록 · 준비 (`ensureBuiltInDesignSystem`) — 프로젝트를 열 때 테마가 가리키면 그때 준비하고 (`CatalogBuilderCore`), 패널에서 고르거나 다른 테마를 활성화할 때도 준비한다.
- **3e G3 browser** `adr345ShadcnParity.browser.test.ts` 5 — 높이 · 모서리 · 여백 (Button XS ~ L · Toggle · Action · Badge · field 상자 · Card · Switch) Canvas = DOM = 출처, 기본 한 벌로 되돌리기 · 다시 열기, 묶음 CSS 가 사라짐, 터치 (× 1.25). 원복 RED — 반응한 행: 높이 토큰 · Badge 모서리 · Card 모서리 · Switch 선택자 · 트랙 테두리 (DOM · Canvas 노드 stroke) · 호스트 순번 · 호스트의 열 때 준비 호출 (생성 · Switch 선택자 · 판독 수리 3행) ; `control-m` 모서리 토큰 행은 브라우저 파일이 아니라 정적 대조가 막는다 (교체 type 이 `control-*` 를 읽지 않는다) ; 한 벌이 거절돼 suite 가 열리지 않는 행 (선택자 키 변경 · 일반 숫자 여백 · 등록 생략) 은 측정이 아니라 검증기 · `derive` 가 막는다.

**수리한 결함 (live · 판독에서 나온 것)**

- Switch 표시기 크기가 Preview 에 안 닿던 것 — `rootSelectors` 상수 (S2 치수) 가 sizes 와 이중이었다. 한 벌이 두 곳을 같이 쓴다.
- 세로 여백을 Tailwind 행간 (20) 으로 계산해 TextField 가 Canvas 61 · DOM 63 으로 갈리던 것 — 저장소 행간은 S2 값 (`text-sm` 18) 이라 `paddingY: "center"` 로 한 벌이 계산하게 했다.
- **판독 M-1**: Switch 트랙 테두리를 DOM 만 1px 로 바꾸고 Skia `switch_toggle` 은 상수 2 를 그리던 것 + L · XL 의 thumb 간격이 테두리 변경으로 1px 어긋나던 것 → rule `indicator.trackBorderWidth` (토큰) 하나를 Skia primitive (`catalogToggleIndicatorMetrics`) 와 생성 CSS 가 읽는다. 기본 한 벌 값은 `{border.width.thick}` (변화 0), 한 벌은 S · M 크기 선택자에만 건다. 게이트 `skiaPrimitives.switchTrackBorder.test.ts` · G3 · `adr345ShadcnSet.test.ts`.
- **판독 M-2**: 프로젝트를 열 때 활성이 아닌 테마가 내장 한 벌을 가리키면, 그 테마를 활성화해도 준비가 안 돼 안내 없이 기본 한 벌로 그려지던 것 (Phase 2 기록 LOW 의 「세션 중 이미 있는 테마로 바꿔 그 테마가 없는 한 벌을 가리키는 경우」) → 테마를 적용하는 한 곳 (`workspace.applyTheme` — 모든 step · 활성화 · 삭제 뒤 활성 · Undo 가 지난다) 이 「테마가 가리키는 한 벌이 이 세션에 등록되지 않았다」 를 보고 `prepareDesignSystem` 옵션으로 준비한 뒤 테마를 다시 읽는다 (id 당 한 번 — `adr345ThemeActivatePrepare.test.tsx`, 원복 RED 반응. live: 새로 연 페이지에서 테마 B 활성화 Button 32 → 36).
- **판독 M-3**: Style 선택이 준비를 기다리는 동안 다른 선택 · 다른 테마 활성화가 오면 늦은 응답이 덮어쓰던 것 → 요청 순번 + 선택 당시 활성 테마 확인 (`adr345ThemesHost.test.tsx`, 원복 RED 반응).

**한 벌이 바꾸지 않는 것 (수용한 한계 — 사용자 결정 6 · D2 불변)**

- 색 — shadcn 한 벌의 `accent` Button 은 테마의 accent 색이다 (Vega 의 무채색 primary 가 아니다). 대조 게이트는 색을 비교하지 않는다.
- 행간 — 저장소의 글자 행간 식 (S2) 을 쓴다 (Tailwind `text-sm` 20 이 아니라 18).
- **Tabs** — Vega 의 선택 탭은 「muted 트랙 안 채워진 pill」 이라 S2 의 밑줄 구조 (rule 슬롯) 와 달라 구조를 옮기지 않았다. Tab · TabList 의 모서리 · 가로 여백 · gap 만 출처 값이다 (G3 에는 Tab 측정이 없다 — 아래 LOW).
- variant 의 칠 · focus ring (`ring-3`) · press 의 `translate-y-px` · 그림자 단 (`shadow-xs` 가 저장소 토큰에 대응 이름이 없다) · Card 의 `ring-1` — paint 는 한 벌의 범위가 아니다 (결정 6).
- 출처에 없는 크기 (Button XL · Toggle XS · XL · Input XS · S · L · XL · Badge XS · S · L · XL · Card XS · L · XL · Switch L · XL) 는 이웃 크기에서 한 단 옮긴 값 (`NOT_SOURCED` 목록).

**판독 (독립 reviewer 1회 + 수리 검증)**: 판독 1 — 머지를 막는 문제 3 (위 M-1 ~ M-3, 모두 재현 가능한 코드 경로) · 수리 뒤 원복 RED (browser · 정적 · 호스트 · workspace) + live 로 확인했다. 수리 검증 — 실행자가 수리 diff (M-1 ~ M-3) 를 좁은 범위로 다시 판독했다 (아래). 닫힘은 실행자 선언.

**수리 검증 (실행자 · 독립 reviewer 에게 수리 diff 만 좁게 다시 맡김)**: 머지를 막는 문제 0. M-1 — 기본 한 벌의 Canvas · DOM 이 이전과 같고 (기본 `{border.width.thick}` = 2 — 오히려 Canvas 가 테마의 thick 을 따르게 됨) L · XL 은 기본 selector · thumb 간격 그대로, 새 키가 검증기 · 생성기 · `borderWidthLiteral` ratchet 을 깨지 않는다. M-2 — id 당 한 번 묻고 실패하면 다시 시도할 수 있으며 dispose 뒤 `refreshTheme` 는 호출되지 않고 옵션 없는 workspace 는 영향 0. M-3 — 순번은 같은 값 조기 반환 전에 올라간다.

**LOW deferred · 확인하지 못한 것**

- (수리 검증이 낸 기존 부채) `SWITCH_INDICATOR_SELECTORS` 의 thumb margin 이 `SWITCH_THUMB_INSET - 2` 로 박혀 있어 테마의 `thick` 이 2 가 아니면 DOM thumb 시작점이 Canvas 와 1px 어긋난다 (이 Phase 전부터 — 한 벌이 S · M 에서는 자기 margin 을 쓴다).
- Tab · TabList 의 Canvas ↔ DOM 측정이 G3 에 없다 (Tab `paddingX` 8 일 때 SelectionIndicator 와 Canvas 표시선의 일치 — UNVERIFIED). live 에서 Tabs 상자 (390 × 52) 는 같았다.
- Switch 트랙 높이는 px 리터럴 (14 · 18.4) 이라 터치에서 폭만 글자를 따라 커진다 (DOM 한정 비율 변화 — 결정 2 와 어긋날 수 있다. 터치는 Canvas 가 desktop 만이라 영향이 DOM 에 한정).
- 준비에 실패하면 Style 선택은 `false` 만 돌려주고 사용자 안내가 없다.
- Themes 패널의 Select 들이 페이지를 다시 연 직후 「—」 로 보이는 일이 있었다 (반경 · 글자 크기 · 줄 높이 · Style 모두 같이 — Style 만의 문제가 아니라 같은 `PanelSelect` 의 닫힌 항목이 열자마자 한동안 안 채워지는 것으로 보이며, 이 Phase 가 건드리지 않은 칸도 같다. 원인은 확인하지 못했다 — HEAD 대조는 하지 않았다).
- `design-system-bundle-gate` 의 함수 목록에 `derive` · `unpatchedLengthForms` 같은 shadcn 정의 이름이 없다 (새는 곳은 없다 — Preview · Publish 의 생성기 · 검증기 · 한 벌 정의 import 0).
- 기존 실패 (이 Phase 와 무관): `adr344HelperDefinitions` · `adr336ScheduleBaseline` (HEAD 의 table 에서도 같은 3 실패 — 다른 세션 몫) · `adr319PreviewCost` · `s2C1EnumValues` (설치된 react-aria 파일 `useColorAreaGradient.mjs` 가 없다 — 환경). 이 Phase 가 낮춘 목록: `adr297ManualStateRatchet` 의 `ColorPicker.css` 2 → 1 (죽은 입력칸 규칙을 지웠다).

### Phase 4 — 프로젝트에 저장되는 한 벌

> **확정 (2026-12-15, Phase 4 착수 질문)**: 결정 8 = **패널에서 값 편집 포함** (권장안 「가져오기 · 에이전트 명령만」 이 아니라 사용자 선택 — Themes 패널에서 저장된 한 벌의 토큰 값을 고치는 화면을 더한다. rule 단위 편집은 가져오기 · 에이전트 명령으로만) · 결정 9 = 옮기지 않음 (범위 밖 유지).

**조사로 바로잡은 전제 (2026-12-15)**: 문서에 `themes` 같은 최상위 묶음은 없다 — `CatalogDocument` 는 `entries` 평탄 표 하나이고 테마는 `ThemeEntry` + `ProjectEntry.themeIds` 다. 그래서 「`designSystems` 묶음」 은 새 `EntryKind` `designSystem` 과 `ProjectEntry.designSystemIds?` (옛 `viewIds` 처럼 선택 칸) 로 둔다. 항목은 `{kind, id, definition}` — `definition` 이 저장형 (`DesignSystemDefinition`) 이고 한 벌 id 는 `definition.id` (`/^[a-z][a-z0-9-]{0,63}$/`) 다. 항목 id (`project:designSystem:…`) 와 한 벌 id 는 다른 값이다. 한 벌 id 는 프로젝트 안에서 유일하고 내장 id (`spectrum2` · `shadcn`) 와 겹칠 수 없다. revision 은 저장하지 않고 **저장형 내용의 해시** 로 둔다 (같은 내용 = 같은 revision — Undo 로 옛 내용이 돌아와도 `id@revision` 충돌이 없고 Preview 가 같은 값을 계산한다).

| 단위 | 내용                                                                                                                                                                                                                                                            |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4a   | 모델 — `EntryKind` · 항목 · `ProjectEntry.designSystemIds?` · 모양 검증 (닫힌 키 · 한 벌 id 유일 · 예약 id) · graph 의 소유 목록 3곳 · code view 필드 표 · 계약 104 → 105 (테스트 고정값 · CHANGELOG 같은 커밋)                                                 |
| 4b   | 명령 — `createDesignSystem` · `updateDesignSystem` · `removeDesignSystem` (쓰고 있는 테마는 같은 transaction 에서 기본으로) · `validateDesignSystem` 으로 후보 검사 · History 라벨 · i18n                                                                       |
| 4c   | 실행 — 저장형을 열 때 · 명령 뒤에 Builder 가 등록 · 준비 (내용 해시 revision) · 같은 id 의 옛 묶음 교체 · 테마가 저장형 id 를 가리킬 때 `prepareDesignSystem` 이 문서에서 찾기                                                                                  |
| 4d   | Preview · Publish — 메시지에 revision · Publish 는 프로젝트 파일에 고른 한 벌의 `{definition, css}` 하나를 싣고 읽는 쪽이 등록 · 번들 게이트 이름 목록 · 가져오기 (`importCatalogProjectContent`) 가 `validateDesignSystem` 으로 검사 · `security.md` 신뢰 경계 |
| 4e   | 사용자 표면 — Themes 패널 (저장된 한 벌 목록 · 내장 복제 · 이름 · 토큰 값 편집 · 삭제 · 가져오기) · 에이전트 명령 (`data.*` 축 선례)                                                                                                                            |
| 4f   | G4 browser (저장 왕복 · 다시 열기 · Preview · Publish · 거절 입력) · 원복 RED · live · 판독 1 + 수리 검증 1 · 문서                                                                                                                                              |

- 문서 `designSystems` 묶음은 위 항목 · 목록으로 대신한다 · 명령 `createDesignSystem` · `removeDesignSystem` · 가져오기 · 계약 버전 +1. 로드 때 `hydrateDesignSystem` 으로 실행형을 만든다.
- CSS: Builder 가 실행 시 최종 표 전체의 sheet 를 생성해 Preview 로 전달 (기존 `postMessage` 경로 · origin 검증), publish 단계가 결과물에 그 한 묶음을 싣는다. Preview · Publish 번들에 생성기 없음.
- G4에서 §6.1의 높이·터치 계수·크기별 0·필수 별칭을 저장 전후에 대조한다. 입력·가져오기·로드에서 필수 대상 삭제, 임의 선택자와 속성 키, CSS 주입을 거절한다. 명령 성공은 History 한 단계이며 실패하면 기존 문서·sheet를 유지한다.
- 프로젝트 가져오기 (`runtime/exchange.ts`) 가 한 벌을 `validateDesignSystem` 으로 검사 · `security-audit` 의 신뢰 경계 목록 (`.claude/agents/security.md`) 에 추가.
- AI 도구: 한 벌 넣기 명령을 에이전트 표면에 (기존 명령 표면 규칙을 따른다 — `data.*` 축 선례).

### Phase 4 기록 (2026-12-15)

**한 일 (4a ~ 4f)**

- **4a 모델**: `EntryKind` `designSystem` (`DesignSystemEntry`) · `ProjectEntry.designSystemIds?` · 모양 검증 (닫힌 키 · 한 벌 id `^[a-z][a-z0-9-]{0,63}$` · 예약 id · JSON 값 — 값 검사는 명령 · 가져오기 몫) · graph 의 소유 목록 3곳 + 한 벌 id 중복 거절 (`DUPLICATE_DESIGN_SYSTEM_ID` — 구조 · view 두 검증) · code view 필드 표 (entry 종류 15 · 필드 258) · `LIBRARY_CONTRACT_VERSION` 104 → 105 (테스트 고정값 약 36 곳). revision = 저장형 내용의 FNV-1a 해시 (`designSystemRevision`, 1 ~ 2^31−1, 내장 한 벌은 0).
- **4b 명령** `commands/designSystems.ts` — `createDesignSystem` (예약 · 사용 중 id · 잘못된 값 거절) · `updateDesignSystem` (id 변경 거절) · `removeDesignSystem` (쓰던 테마를 같은 transaction 에서 기본으로 — History 한 단계). 코드: `DESIGN_SYSTEM_ID_RESERVED` · `DESIGN_SYSTEM_ID_TAKEN` · `INVALID_DESIGN_SYSTEM` · `DESIGN_SYSTEM_ID_FIXED` · `DANGLING_DESIGN_SYSTEM`.
- **4c 실행** `catalogRuntime/designSystem.ts` — `ready` 가 한 벌 id → 준비된 한 벌 (새 내용이 옛 내용을 교체 · 같은 내용이 돌아오면 새 객체로 다시 알림) · `syncStoredDesignSystems` (문서를 열 때 · 테마를 읽을 때 동기 등록, 이미 현재인 내용은 건너뛰되 진행 중 약속은 기다린다) · `prepareCandidateDesignSystem` (후보를 **등록소 밖에서** 검사 · 묶음 · 라이브러리 준비 — 판독 수리) · `workspace.touchesTheme` 이 한 벌 항목을 포함 (live 수리). 쓰기 경로 `storedDesignSystemOps.ts` — 큐 하나 · 후보 준비 → 거절이면 안내하고 아무것도 쓰지 않음 → 쓰기 직전 문서 내용이 후보를 만든 때와 같은지 확인 → 명령 하나 → 동기화.
- **4d Preview · Publish**: 메시지 `revision` · `ProjectContentV2.designSystem` (v2 선택 부분 — `publishedDesignSystemFor` 가 활성 테마의 한 벌 `{definition, revision, css}` 하나를 만든다) · `apps/publish/src/App.tsx` 가 읽어 등록 (없으면 기본 한 벌과 경고) · 번들 게이트 이름 목록에 `syncStoredDesignSystems` · `publishedDesignSystemFor` · 가져오기 `refuseInvalidStoredDesignSystems` (`INVALID_DESIGN_SYSTEM:<id>:…`) · `security.md` 신뢰 경계 1 · 4 · 6.
- **4e 표면**: Themes 패널 「Design systems」 (`ThemeDesignSystemsSection.tsx` — 목록 · 복제 · 값 편집 42칸 · 삭제 · 「Add from Spectrum 2 / shadcn/ui」 · 「Import JSON…」) · Style 선택에 저장된 한 벌 · 에이전트 `designSystem.import` (`data.*` 축 선례 — 확인 필요 · Undo `history` · 목록 45개).
- **4f 확인** — 단위: shared 한 벌 180 · builder 108 (`test:design-system`) · browser G4 `adr345StoredParity.browser.test.ts` 5 (Button M 36 = Canvas = DOM = 출처 · 패널 편집 + Undo · 문서에서 다시 열기 · 터치 ×1.25 = 45 · 삭제하면 32 와 묶음 시트 사라짐). 문서 계약 · 타입 검사 · `codex:skills:gate` 36 / 0.

**원복 RED** (행마다 원복 스크립트 · 바이트 복원 확인): 예약 id · 값 검사 (create · import) · 테마 초기화 (remove) · 한 벌 id 중복 (graph) · 채널 revision · Preview revision · 동기화 진행 중 대기 · 같은 한 벌 재알림 · 프로젝트 파일 한 벌 · v2 부분 · 에이전트 확인 · 브라우저 `touchesTheme` (Undo 뒤 DOM 44 대 36) · 판독 수리 (`prepareCandidateDesignSystem` 이 등록하면 단위 행 실패) — 모두 반응했다.

**수리한 결함**

- **live**: 패널에서 값을 고친 뒤 Undo 가 문서만 되돌리고 Canvas · Preview 는 그대로이던 것 (`touchesTheme` 이 한 벌 항목을 보지 않았다) → `workspace.ts`.
- 이미 현재인 한 벌을 건너뛰며 진행 중 준비를 기다리지 않던 것 → 진행 중 약속을 추적.
- 활성 한 벌의 새 내용을 준비 없이 쓰면 `install` 이 `DesignSystemNotPreparedError` 로 단계를 되돌리던 것 → 호스트가 후보를 먼저 준비한다.
- **판독 M-1 (독립 reviewer 1회 — 코드 추적, 실행 재현 없음)**: 후보를 준비하는 동안 전역 등록소가 아직 쓰지 않은 후보를 그 id 의 한 벌로 가리켜, 그 사이 프로젝트 항목을 쓰는 다른 step (페이지 추가 · 테마 편집 · Undo) 이 `DesignSystemNotPreparedError` 로 되돌려지고, Undo 가 끼면 옛 내용이 되살아날 수 있던 것. 수리: 후보는 `prepareCandidateDesignSystem` (hydrate + 준비, **등록 없음**) 으로 등록소 밖에서 준비하고 문서에 쓰는 step 의 동기화가 등록한다 · 쓰기 직전 `entry.definition === 후보를 만든 때의 내용` 을 비교해 다르면 쓰지 않는다. 확인: 단위 2 (준비 중 등록소 불변 · 거절 후보는 등록 안 됨) + 원복 RED + browser G4 5 재실행 + live (패널 편집 50 → Undo 40 → Redo 50, 콘솔 오류 0). 수리 검증은 실행자 (수리 diff 2 파일 · 단위 · 브라우저로 확인) — 닫힘은 실행자 선언.

**live (Chrome · 시험 프로젝트 — 끝나고 대시보드 메뉴로 삭제)**: 「Add from shadcn/ui」 로 한 벌 하나가 History 한 단계로 생김 · Style 선택에 나타남 · 고르면 Canvas Button M / S = 36 / 32 = Preview DOM 36 / 32 · 값 편집 · Undo · Redo · 삭제 (기본으로, 묶음 시트 사라짐) · 삭제 Undo (36 · 시트 복귀) · 다시 열기 (문서에서 한 벌 복원) · 에이전트 `designSystem.import` (확인 창 → 실행 → 한 단계 · Undo 가능) · 「미리보기」 로 연 Publish 탭이 같은 한 벌 (Button M 36 · radius 8 · 묶음 시트 약 1.1 MB · 정적 시트 꺼짐). 수리 뒤 재확인: 값 편집 → Undo → Redo 일관 (문서 · 화면).

**G5 (2026-12-15)** — production harness dist (`perf:build-dist`, HEAD `2fdb914650`) · headless Chrome · DPR 1 · `visibilityState` visible · 합성 600 노드 (규모 전용) · 20 테마 전환 · 조건마다 새 context 3개 · CPU 1× / 4×. 하니스는 G0 측정 2 와 같다 (`m2-theme-switch.mjs` 에서 복사 — 두 arm: 테마 전환 대조군 · 한 벌 전환 = 테마가 `spectrum2` · `shadcn` · 저장한 사본 `shadcn-copy` 를 돌아가며 가리킴, 둘 다 준비한 뒤). 결과 (라운드 3 개 범위, ms):

| 조건       | 지표                 | 테마 전환 | 한 벌 전환 | 비 (대략) |
| ---------- | -------------------- | --------: | ---------: | --------: |
| 1× 첫 전환 | `setActiveTheme` p50 | 11.7–12.5 |  13.8–14.0 |      1.15 |
| 1× 첫 전환 | render span p95      | 17.1–18.6 |  18.8–19.3 |       1.1 |
| 1× 편집 뒤 | render span p95      | 15.1–16.1 |  15.0–16.3 |       1.0 |
| 4× 첫 전환 | `setActiveTheme` p50 | 47.2–48.7 |  55.1–55.8 |      1.15 |
| 4× 첫 전환 | render span p95      | 68.3–74.3 |  77.8–78.9 |       1.1 |
| 4× 편집 뒤 | render span p95      | 57.5–59.3 |  62.7–66.2 |       1.1 |

한 벌 전환은 테마 전환의 1.0 ~ 1.2 배 — 기준 2 배를 넘지 않는다 (Q3 대조군 = 같은 하니스 · 같은 조건의 테마 전환, Q2 불리 입력 = 한 벌이 매번 바뀌는 전환 · 편집 직후). p99 도 같은 모양 (4× 첫 전환 render p99 78.7–80.4 대 74.9–77.7). 오류 · 리소스 실패 0. 샘플 `preset.designSystem` 이 `undefined · shadcn · shadcn-copy` 순으로 돌았다 (한 벌 arm 이 실제로 바꿨다). 한계: 이 전환은 `setActiveTheme` 명령 시간 + 렌더러 render span 이고 GPU 스캔아웃은 아니다. 두 arm 모두 `theme-ladders-pending` 경고가 있다 (하니스에서 사다리를 아직 안 읽은 상태 — 같은 조건). 초기 로드 `composition:builder.boot.workspace` 1× 268–277 ms · 4× 879–895 ms (기본 한 벌 — 생성기 · 한 벌 정의 import 없음). 산출물 `.agent/runs/adr345-phase4/` (로컬 전용).

**perf ratchet (G5 앞 조건)** — HEAD 에서 `pnpm gate:perf-ratchet` 는 block (등급 A 16): `graph.ts` `ownerOf` 2910 → 3345 · `getEntry` 6278 → 6531 (select 시드) · pan 프레임 179 → 180 · skia flush · overlay 150 대 안팎. 같은 게이트를 Phase 3 커밋 `56e700ead5` 의 worktree 에서 돌린 결과와 키 · 값이 같다 (한 키 쌍만 152 대 153 — 프레임 수 한 칸) — Phase 4 가 올린 것이 아니고, Phase 1 기록의 「HEAD 자체가 막힌다 (다른 세션 커밋)」 와 같은 목록이다. 이 게이트를 풀려면 그 커밋들의 몫으로 `--raise` · 수리가 필요하다 (이 ADR 범위 밖).

**수용한 한계 · LOW deferred**

- 등록소 (`registered` · `ready`) 는 모듈 전역이라 프로젝트 사이로 범위가 나뉘지 않는다 — 삭제 · Undo 한 한 벌이 「준비됨」 으로 남는다 (패널 선택 목록은 문서에 있는 것만 보여 사용자 경로로는 닿지 않는다).
- Publish 앱이 `designSystem` 을 읽는 경로의 자동 테스트는 없다 (live 확인만). v2 zip · 폴더 파일은 publish 단계가 쓴 경우에만 한 벌을 싣는다.
- Spectrum 2 복사본은 기본 토큰 + 빈 rule (기본 한 벌과 같은 모양 — 값 편집용 출발점).
- 패널 편집 · 이름 변경마다 묶음 CSS 를 다시 만든다 (수 초).
- 검증기가 token 표 키를 `in` 으로 검사해 `__proto__` · `constructor` 같은 이름이 통과한다 (값은 숫자 범위 검사를 거치고 CSS 주입 · 오염은 일어나지 않음 — 판독이 probe 로 확인) · `rules` 의 `__proto__` 키는 거절 목록 대신 TypeError (호출처가 모두 실패로 처리 — 문구가 날 메시지) → `Object.hasOwn` 으로 바꾸면 됨.
- 가져오기는 값 검사 (validator) 만 돌리므로 대비 · 출력 검사에서 거절될 한 벌이 문서에 들어올 수 있고, 그러면 테마를 다시 읽을 때마다 같은 실패 안내가 반복될 수 있다 (손으로 만든 파일에서만).
- Themes 패널 Select 의 「—」 표시 (Phase 3 기록 · 원인 미확인) · Tabs 의 pill 구조 비재현 (Phase 3).
- **ratchet**: `gate:g3-ratchet` 새 실패 1 — `adr295PaletteSymmetry` `FilterBar@L` (Canvas 514 ↔ DOM 328). 이 Phase 의 변경이 아니다: 같은 파일을 임시 HEAD worktree 에서 돌리면 새 실패 없이 43 건 (기준선 쪽) · 그 worktree 에 이 Phase 의 diff 를 얹어도 43 건 (두 번 다) · 이 작업 트리에서만 전체 파일 실행이 44 건 (FilterBar@L 포함, 단독 실행은 통과). 환경 의존 (작업 트리 · 빌드 산출물 상태) 으로 보고 원인은 확인하지 못했다 — 기준선 밖의 새 실패이므로 다음에 이 파일이 다시 실패하면 따로 조사한다.
- 기존 실패 (이 Phase 와 무관 — HEAD 와 같음): `adr344HelperDefinitions` · `adr336ScheduleBaseline` · `rangeCalendarSelection.static` · `adr319PreviewCost` · `s2C1EnumValues` · `actionIcons` · `domainPredicateRatchet` · `panelStepReading` (앞의 셋은 CSS · 설치 파일 등 이 Phase 가 건드리지 않은 곳).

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

- **확정 2026-12-14 (Phase 2)**: 결정 1 권장안 · 결정 2 「생략 시 S2 터치 배율」 (`tokens.devices.touch` 가 없으면 `S2_DEVICE.touch` — Phase 1 의 `designSystemSeed` fallback 이 이미 이 동작이고, §3 의 `devices?` 주석과 V8 을 이 뜻으로 고친다) · 결정 3 권장안 (공유).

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
