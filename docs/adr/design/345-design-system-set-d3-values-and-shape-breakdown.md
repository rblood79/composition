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
- 토큰 기본 표를 직접 import 하는 4 파일 (`document/libraryTokenScale.ts` · `document/rulePartRules.ts` · `resolvers/resolveDelegatedChildFontSize.ts` · `runtime/radiusScaleToSkia.ts`) 은 따라온다 — `installThemeMaps` 가 같은 객체를 제자리에서 바꾼다 (`themeMaps.ts` `replace`). 한 벌은 이 표의 출발값 (`CODE_VALUES`) 을 바꿔야 한다.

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

### 2.9 아직 재지 않은 것 (G0)

- 브라우저에서의 CSS 생성 시간 (1× · 4×).
- 같은 문서 (600 노드) 의 테마 전환 기준선 — 한 벌 전환과 나란히 놓을 대조군. ADR-344 §9 의 기존 값 (CPU 1× render span p95 28 ~ 31 ms) 은 그 세션의 조건이므로 다시 잰다.
- Preview · Publish 가 생성 sheet 묶음을 바꿔 끼우는 로드 경로 — 지금 생성 CSS 는 `components/styles/index.css` 의 `@import` 로 앱 CSS 에 묶여 실린다 (Publish `apps/publish/src/App.tsx` `import "./styles/index.css"`). 한 묶음을 독립된 stylesheet 로 떼어 교체할 수 있는지, cascade layer 순서 (`components`) 가 유지되는지, 테마 변수는 지금 `domView.runtime.ts` 가 Preview 안에서 계산한다는 점과 어떻게 맞물리는지.
- 세션 graph 의 라이브러리 교체 경로 — Builder 는 `storage.loadGraph(projectId, library)` 로 연다 (`main/CatalogBuilderCore.tsx`). 다시 열지 않고 라이브러리의 D3 칸만 바꿀 수 있는지.
- `document/manualBoxRules.ts` · `rulePartRules.ts` 에서 rule 값을 숫자로 다시 적은 곳과 토큰 표를 모듈 로드 때 복사한 곳의 type 별 목록.

### 2.10 리뷰 round 1 에서 확인한 사실 (2026-12-14)

[reviews/345.md](../reviews/345.md) round 1 (codex) 의 근거 코드를 같은 날 다시 읽어 확인했다. 재현 수치는 리뷰 기록의 것이다 (리뷰어가 현행 모듈에 대체 rule 을 메모리에서 넣어 잰 값 — 여기서 다시 재지 않았다).

| #   | 확인한 사실                                                                                                                                                      | 위치                                                                                                                                                  | 설계 반영                                  |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| h1  | 라이브러리가 rule 을 세션에 한 번 컴파일한다 (`sizes` · `variants` → `propVisualRules`). Builder · Preview · Publish 세 곳이 각자 만든다                         | `catalogRuntime/library.ts:8` · `document/codeCatalogLibrary.ts:296,549` · `preview/catalog/catalogPreviewApp.ts:69` · `apps/publish/src/App.tsx:211` | 라이브러리 = 한 벌의 함수 (§5 Phase 1 · 2) |
| h2  | 길이 식은 getter + WeakMap — JSON 이 px 로 굳힌다                                                                                                                | `tokens/ruleLength.ts:198,218`                                                                                                                        | §3 저장형 · V10                            |
| h3  | 생성기는 0 · 없는 값의 선언을 내지 않는다 — 뒤 layer 로는 기본 선언을 지울 수 없다                                                                               | `renderers/CSSGenerator.ts:980`                                                                                                                       | 생성 sheet 대체 (§5 Phase 2)               |
| h4  | DOM 루트 클래스를 다른 type 과 공유하면 그 type 의 sheet 가 없다 — binding 의 `source.component` 가 type 과 다른 것 2: TextArea → TextField · TokenField → Token | `scripts/generate-css.ts:697` · `bindings/TextArea.binding.ts:20`                                                                                     | V9                                         |
| h5  | spacing 은 설치 맵 밖이고 DOM 변수는 정적 sheet, Canvas 는 모듈 로드 때의 복사. 숫자로 다시 적은 Canvas 조건이 있다                                              | `runtime/themeMaps.ts:25` · `document/rulePartRules.ts:350` · `document/manualBoxRules.ts:971` · `styles/theme/shared-tokens.css`                     | §5 Phase 1 · 우회 읽기 게이트 범위         |
| h6  | control 위아래 여백 식 (`(높이 − 글줄 − 테두리 × 2) / 2`) 이 Canvas 와 생성기에 같은 함수로 들어 있고, rule 의 `paddingY` 와 다르면 생성기가 throw 한다          | `resolvers/resolveCatalogRuleCanvasBox.ts:226` · `renderers/CSSGenerator.ts:855`                                                                      | `tokens.controlPaddingY` 칸 삭제 (§3)      |
| h7  | `domOnly` 가지는 `walk` 가 건너뛰어 `conditionTreeKeys` 에 안 잡히는데 raw 선택자로 CSS 에 나간다. `partStateStyles` 의 키는 선택자 틀이다                       | `rule/conditionTree.ts:135,302` · `scripts/generate-css.ts:412`                                                                                       | V7                                         |
| h8  | 공유 paint 의 어휘 검사에 DOM 전용 조건이 포함된다 — Canvas 는 그 가지를 거짓으로 지나간다                                                                       | `rule/conditionTree.ts:45` · `resolvers/paintConditions.ts:9` · `__tests__/componentRulesTable.static.test.ts:508`                                    | V3                                         |
| h9  | 색 모델이 둘이고 ADR-302 의 조합 행렬은 `adaptive-v1` 을 고르지 않는다                                                                                           | `types/catalog-style.types.ts:11` · `runtime/resolveThemeSnapshot.ts:268` · `__tests__/adr302HubRules.test.ts:95`                                     | V5                                         |

리뷰가 따로 적은 둘:

- **기존 실패**: HEAD 에서 `componentRulesTable.static.test.ts` 가 1 건 실패한다 (`Card structure.composition.staticSelectors.> .react-aria-Content.gap = 8px` — `a0d1996f3f` 「fix(card)」 가 넣은 리터럴, 2026-12-14 재실행 57 통과 · 1 실패). 이 ADR 의 변경이 아니다. G1 의 「기준선 통과」 선행 조건이다.
- **집행 경로**: `codex:preflight` 에 shared 의 rule 표 정적 테스트가 없고 pre-push 의 perf ratchet 은 `PERF_RATCHET=1` 일 때만 돈다 → 본문 Gates 의 집행 수단을 그대로 고쳤다.

## 3. 데이터 형식

저장형이 정본이고 실행형은 저장형에서 만든다 (round 1 h2).

```ts
/** 저장형 — 정본. JSON 이고 상대 길이 식을 식 그대로 담는다. 내장 한 벌 · 프로젝트 저장형이 같은 형식. */
interface DesignSystemDefinition {
  id: string; // 내장: "spectrum2" (기본) · "shadcn" …  프로젝트 저장형: 문서 안 id
  name: string;
  tokens: DesignSystemTokens; // 기본 토큰 표 — 테마 seed 의 출발값
  rules: Readonly<Record<string, StoredComponentRule>>; // type 단위 통째 교체. 없는 type = 기본 한 벌
}

/** `ComponentRule` 과 같은 모양. 길이 식 자리만 `{ $length: RuleLengthForm }` (작성 도우미의 결과를 JSON 으로). */
type StoredComponentRule = /* ComponentRule 의 수 자리에 StoredLength 허용 */;
type StoredLength = number | { readonly $length: RuleLengthForm };

interface DesignSystemTokens {
  radius: Record<string, number>; // sm · md · lg · xl · full + control 단
  typography: { base: number; ratio: number; steps: Record<string, number> }; // 글자 단계식
  controlHeight: Record<string, number>; // XS … XL
  iconSize: Record<string, number>;
  spacing: Record<string, number>; // 설치 경로에 넣는다 (§5 Phase 1)
  borderWidth: Record<string, number>;
  shadows: { light: Record<string, string>; dark: Record<string, string> };
  devices?: { touch?: { scale: number; fontBase: number } }; // 없으면 desktop 값 그대로 (사용자 결정 2)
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

- `hydrateDesignSystem` = 검증 (§4, 저장형에 대해) → 깊은 복사 → `$length` 를 작성 도우미의 표식으로 → `defineRuleLengthForms(table, resolveToken)`. 기본 표가 로드 때 거치는 것과 같은 함수다.
- 기본 한 벌 (`spectrum2`) 은 지금의 `primitives/*` 상수와 `COMPONENT_RULES_TABLE` 을 **감싸기만** 한다 (파일 이동 · 값 복사 없음) — 실행형만 있고 저장형으로 내보내지 않는다.
- 색 (`colors`) 은 한 벌에 없다 — accent · tone resolver 가 낸다 (사용자 결정 6 권장안).
- 한 벌의 `rules` 는 기본 한 벌과 같은 토큰 이름 · 조건 키 · 길이 식만 쓴다.
- `tokens.controlPaddingY` 칸은 두지 않는다 (round 1 h6). control 위아래 여백은 「글줄을 control 높이의 가운데에」 라는 기하이고 (`(높이 − 글줄 − 테두리 × 2) / 2`) 한 벌이 높이 · 글자 단계를 바꾸면 같이 따라온다. 그 식을 바꾸는 칸을 따로 두면 교체하지 않은 type 의 rule 값 (`paddingY`) 과 어긋나 생성기가 멈춘다. 가운데가 아닌 여백이 필요한 type 은 그 type 의 rule 을 교체한다.

## 4. 검증기 `validateDesignSystem`

저장형 하나를 받아 거절 사유 목록을 낸다. 내장 한 벌은 정적 테스트가, 프로젝트 저장형은 명령 (transaction) 과 가져오기가 같은 함수를 부른다. 두 가지가 전체에 걸린다:

- **검증 대상은 최종 표다** (기본 + 교체, 한 벌의 토큰을 설치한 상태). 토큰 변경은 교체하지 않은 type 에도 닿는다. 다만 기본 한 벌의 rule 자체에 대한 판정 (V3 · V7 의 등록 목록) 은 기존 정적 테스트의 것이고, 아래 표의 「교체 rule」 은 한 벌이 가진 type 만 가리킨다.
- **허용 목록 방식이다** — `ComponentRule` 을 선언된 칸 목록으로 걸어 내려가고 모르는 칸 · 키는 거절한다 (금지어 목록으로 막지 않는다).

| #   | 검사                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 근거                |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| V1  | `rules` 의 type 이 기본 한 벌에 있고 교체 금지 목록에 없다 — 5 type · 수동 CSS 미해결 type · 숫자 Canvas 조건이나 굳은 복사가 남은 type (§2.9)                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | §2.6 · §2.8 · h5    |
| V2  | 최종 표의 모든 토큰 참조가 해석된다 (`resolveToken`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 낡은 이름 방지      |
| V3  | 조건 키가 채널의 집합 안 — 교체 rule 의 **두 소비자가 같이 읽는 트리** (`variants.*.paint`) 는 Canvas 가 평가하는 조건 (`CONDITIONS` · `VALUE_CONDITIONS`) 과, DOM 전용 조건 중 Canvas 가 그 순간을 그리지 않는 일시 · 환경 상태 (`isFocusWithin` · `isDropTarget` · `isAutofilled` · `forcedColors`) 만. 정지 상태에서 참일 수 있는 DOM 전용 조건 (`isCatalogNode` · `isLink` · `isEmpty` · `isDialogTrigger` · `inPopover`) 은 거절. **DOM 만 읽는 트리** (`structure.stateStyles` · `partStateStyles`) 는 전체 어휘                                                                                           | ADR-297 · h8        |
| V4  | 색 리터럴 (hex · `rgb()`) 0 — 색은 토큰 참조만                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 테마 색 두 축       |
| V5  | 교체 rule 의 상태별 (전경 · 배경) 쌍이 대비 4.5 — 테마가 고를 수 있는 **색 모델 전부** (ADR-302 사다리 · `adaptive-v1`) 의 최종 팔레트에서, 각 모델의 기존 조합 행렬 (`adr302HubRules.test.ts` · ADR-344 의 것) × 밝은 · 어두운 모드로. 판정은 역할 이름이 아니라 최종 색 값으로 한다 (`on-accent` × `accent-fill` 은 한 모델에서만 통과한다). 뽑은 쌍은 `contrastPairs` 로 남겨, 테마 델타 (사용자 accent) 때 `resolveThemeSnapshot` 의 대비 경고 경로가 같은 쌍을 평가한다                                                                                                                                     | 접근성 · h9         |
| V6  | D1 · D2 칸 변경 없음 — `structure.element` · `archetype` 의 DOM 요소 · prop 선택지 (`propChoices`) · `defaultVariant` · `defaultSize` 의 값 집합이 기본 한 벌과 같다                                                                                                                                                                                                                                                                                                                                                                                                                                             | Hard 제약           |
| V7  | 값 문법과 **키** — 문자열 값은 닫힌 문법 (길이 · 토큰 참조 · 길이 식 · 닫힌 키워드 목록) 안 (`}` · `;` · `url(` · `@` · `expression(` · `\` 는 문법상 들어올 수 없다). CSS 로 나가는 키: `domOnly` raw 선택자와 부품 선택자 틀 (`partStateStyles` · `composition` 의 선택자 키) 은 **기본 한 벌의 같은 type 이 가진 것**만 (값은 바꿀 수 있고 틀은 더할 수 없다) · 속성 이름은 생성기의 속성 표 안 · 값 조건의 가지 이름은 그 type 의 D2 선택지이고 `[A-Za-z0-9_-]+`. 내장 한 벌에 새 틀이 필요하면 저장소 코드의 등록 목록 (owner type 한정 · 개수 고정) 에 올린다 — 프로젝트 저장형은 등록 목록을 바꿀 수 없다 | 신뢰 경계 (R4) · h7 |
| V8  | `tokens` 의 수치가 유한 · 범위 안 (radius ≥ 0 · 높이 > 0 · 비율 1 ~ 2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | 깨진 레이아웃 방지  |
| V9  | DOM 루트 클래스 공유 묶음 (binding 의 `source.component` 에서 파생 — 지금 TextField · TextArea, Token · TokenField): 묶음의 type 은 함께 교체하고, 생성기가 루트에 내는 칸의 값이 묶음 안에서 같다. 같은 판정을 기본 표에도 정적 테스트로 건다                                                                                                                                                                                                                                                                                                                                                                   | h4                  |
| V10 | 길이 식 (`$length`) 이 닫힌 네 형 (`ofHeight` · `scaled` · `center` · `em` + `touch`) 이고 참조하는 높이 · 글자 토큰이 해석된다. 길이 자리가 아닌 곳의 `$length` 는 거절                                                                                                                                                                                                                                                                                                                                                                                                                                         | h2                  |

검증기와 정적 게이트는 **같은 판정 함수**를 쓴다 (게이트 예외는 owner 한정 + 개수 고정 — 사용자 결정 2026-12-06).

## 5. 단계

### Phase 0 — 목록 · 측정

- §2 확정 (완료분) + §2.9 의 남은 셋.
- 산출: 이 문서 §2 갱신. 코드 변경 없음.

### Phase 1 — 기본 한 벌에 이름 붙이기 (동작 변경 0)

선행: §2.10 의 기존 실패 (Card Content `gap: 8px`) 가 해소돼 `componentRulesTable.static` 이 통과하는 기준선.

| 변경                                                                                                                                                                                | 파일 (대표)                                                                                                                                  |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `DesignSystemDefinition` · `ActiveDesignSystem` 타입 · 기본 한 벌 · 활성 한 벌 (최종 표) 읽기                                                                                       | 신규 `packages/shared/src/catalog/designSystem/{types,spectrum2,active}.ts`                                                                  |
| resolver 가 활성 한 벌의 최종 표를 읽는다 (지금 `doc.componentRules` 인자 자리를 대체)                                                                                              | `catalog/resolvers/resolveComponentRule.ts` · `resolveCatalogContainer.ts` · `utils/fillSizingTree.ts`                                       |
| 표 직접 읽기 21 파일 → resolver (굳는 곳 2 는 한 벌 id 키의 지연 계산으로)                                                                                                          | §2.1 표의 파일                                                                                                                               |
| 값 담은 rule 모듈 import · `getComponentRulesTable` · `s2ControlPaddingY` · `S2_TOAST_EDGE` → 한 벌 경유 또는 허용 목록                                                             | §2.2 · §2.3                                                                                                                                  |
| 라이브러리 생성이 한 벌을 받는다 — `buildCodeCatalogLibrary(theme, designSystem)`, 한 벌 id + revision 키로 캐시 (기본이면 지금과 같은 결과). Builder · Preview · Publish 세 호출부 | `catalog/document/codeCatalogLibrary.ts` · `catalogRuntime/library.ts` · `preview/catalog/catalogPreviewApp.ts` · `apps/publish/src/App.tsx` |
| spacing 을 설치 경로에 — snapshot 칸 · 설치 맵 · DOM 변수 (기본이면 지금 값과 같다)                                                                                                 | `catalog/runtime/resolveThemeSnapshot.ts` · `themeMaps.ts` · `domView.runtime.ts` (`catalogThemeVarsCss`)                                    |
| 굳은 복사 · 숫자 조건 — `CSS_SPACING_PX` 를 호출 시점 읽기로, `manualBoxRules.ts` 의 rule 중복 숫자를 활성 표에서 파생 (못 하는 type 은 교체 금지 목록)                             | `catalog/document/rulePartRules.ts` · `manualBoxRules.ts`                                                                                    |
| 우회 읽기 정적 게이트 (허용 목록 + 개수 고정) — 다섯 부류: 표 직접 읽기 · 값 담은 rule 모듈 import · S2 식 · 토큰 표의 모듈 로드 복사 · Canvas 조건의 D3 숫자                       | 신규 `catalog/__tests__/adr345RuleReadGate.static.test.ts`                                                                                   |
| `resolveThemeSnapshot` · `themeMaps.ts` `CODE_VALUES` 의 출발 표를 활성 한 벌에서                                                                                                   | `catalog/runtime/resolveThemeSnapshot.ts` · `themeMaps.ts`                                                                                   |
| 생성기 입력 함수를 한 벌 인자로 · `scripts/` 밖으로                                                                                                                                 | `packages/rendering/scripts/generate-css.ts` → 신규 `packages/rendering/src/renderers/catalogCssInputs.ts`                                   |
| DOM 루트 클래스 공유 묶음의 값 일치 정적 테스트 (V9 의 판정 함수를 기본 표에)                                                                                                       | 신규 `catalog/__tests__/adr345SharedRoot.static.test.ts`                                                                                     |
| 한 벌 게이트 묶음을 preflight 에 연결 (`adr345*` · `d3S2Alignment` · `componentRulesTable.static`)                                                                                  | `package.json` · `scripts/codex/`                                                                                                            |
| 규칙 문구 「기본 한 벌 = S2」                                                                                                                                                       | `.claude/rules/ssot-hierarchy.md` D3 절 · `css-tokens.md` · `.claude/skills/component-design/SKILL.md` · `d3S2Alignment` 머리말              |

추정: 신규 ≈ 8 · 변경 ≈ 42 파일 (실행 시점 21 + rule 모듈 소비처 + 라이브러리 호출부 3 + spacing 경로 + 문서).

### Phase 2 — 두 번째 한 벌을 받는 경로

| 변경                                                                                                                                                                                      | 파일 (대표)                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 테마의 `designSystem` 칸 · 명령 · 계약 버전 +1 (없으면 기본)                                                                                                                              | `types/catalog-style.types.ts` · `theme/themesCollection.ts` · `catalog/commands/project.ts` · `document/types.ts` · `document/validation.ts` |
| 전환 = 한 동작 — 활성 한 벌 지정 → 라이브러리 교체 → 테마 재설치 (메모 무효화) → DOM sheet 교체                                                                                           | `catalog/runtime/theme.ts` · `catalogRuntime/library.ts` · 세션 (G0 이 정한 교체 경로)                                                        |
| 다른 한 벌의 CSS — **최종 표 전체**에서 낸 sheet 한 묶음 (`@layer components` 의 같은 자리) 이 기본 생성 sheet 를 대체한다. 내장 한 벌은 빌드 때 만든 자산, Preview 는 결과 CSS 만 받는다 | 신규 `catalog/designSystem/css.ts` · `catalog/runtime/domView.runtime.ts` · 생성 sheet 로드 경로 (G0)                                         |
| 수동 CSS — 교체 가능 type 의 선언 처리 (사용자 결정 1)                                                                                                                                    | `components/styles/*.css` (대상 type 만)                                                                                                      |
| `validateDesignSystem` · `hydrateDesignSystem` + 내장 한 벌 전수 테스트 + 시험 한 벌 fixture (Button · TextField + TextArea · `spacing.lg` · `size.height.M`)                             | 신규 `catalog/designSystem/{validate,hydrate}.ts` · `__tests__/…`                                                                             |
| 시각 비교 — 본문 G2 의 일곱 항목 (같은 세션 전환 · 복귀 포함)                                                                                                                             | 신규 `apps/builder/tests/adr248-g3/adr345DesignSystemParity.browser.test.ts`                                                                  |

### Phase 3 — shadcn 계열 한 벌 · 입력 skill · 고르는 화면

- 한 벌 데이터 `catalog/designSystem/shadcn/{tokens,rules}.ts` + 출처 fixture + 대조 게이트 (사용자 결정 4 · 5).
- 저장소 skill `.claude/skills/design-system/SKILL.md` (`.agents/skills` 심링크 · `INDEX.md`) — 절차: 원본 토큰 → 저장소 토큰 이름 대응표 → 모양 차이를 type 단위 rule 로 → `validateDesignSystem` → Components 페이지에서 `cross-check`. 금지: CSS · `:root` 토큰 직접 작성.
- Themes 패널의 축 (사용자 결정 7) · Components 페이지 다시 그리기.
- G3 의 「두 번째 표본」 = skill 절차만으로 만든 작은 한 벌 (type 3 개 이상) 이 검증기를 통과하는지.

### Phase 4 — 프로젝트에 저장되는 한 벌

- 문서 `designSystems` 묶음 (`themes` 옆, **저장형** — §3) · 명령 `createDesignSystem` · `removeDesignSystem` · 가져오기 (사용자 결정 8) · 계약 버전 +1. 로드 때 `hydrateDesignSystem` 으로 실행형을 만든다.
- CSS: Builder 가 실행 시 최종 표 전체의 sheet 를 생성해 Preview 로 전달 (기존 `postMessage` 경로 · origin 검증), publish 단계가 결과물에 그 한 묶음을 싣는다. Preview · Publish 번들에 생성기 없음.
- 저장 왕복 테스트 — 저장 → 로드 뒤 `size.height.M` 과 터치 조건을 바꿔 Canvas 값과 생성 CSS 식이 저장 전과 같은지 (G4).
- 프로젝트 가져오기 (`runtime/exchange.ts`) 가 한 벌을 `validateDesignSystem` 으로 검사 · `security-audit` skill 의 신뢰 경계 목록에 추가.
- AI 도구: 한 벌 넣기 명령을 `agentHost` 표면에 (기존 명령 표면 규칙을 따른다).

## 6. 게이트의 측정 조건

[measurement-validity.md](../../../.claude/rules/measurement-validity.md) §1 의 다섯 질문에 대한 답이다.

| 질문             | G2 · G3 시각 비교                                                                                                                                                                                                                                                                                                                                     | G5 성능                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Q1 측정 대상     | Components 페이지 (사람이 만든 원본 전수) + 교체 type 의 상태 칸                                                                                                                                                                                                                                                                                      | 합성 seed 600 은 규모 전용. 분포 지표 인용 안 함             |
| Q2 불리한 경우   | 교체한 type 이 교체하지 않은 type 안에 놓인 조합 (Button in Table · field in Dialog) · 다크 모드 · 터치 벌 · 수동 CSS 가 있는 type · **0 으로 바꾼 값과 뺀 선언** · **루트 클래스 공유 묶음** (TextField · TextArea 나란히) · **토큰 값은 같고 참조만 바꾼 rule** (같은 세션 전환 → 복귀) · **교체하지 않은 type 에 닿는 토큰 변경** (spacing · 높이) | 한 벌 전환 직후 편집 · 전환 → 되돌리기 반복 · CPU 4×         |
| Q3 대조군        | 같은 노드의 기본 한 벌 캡처 · 같은 한 벌로 라이브러리를 새로 만든 세션 (전환한 세션과 값이 같아야 한다)                                                                                                                                                                                                                                               | 같은 문서 · 같은 세션의 테마 전환 (before / after 교대 3 쌍) |
| Q4 소비 경로     | 정적 게이트 (우회 읽기 0) + 원복 RED (resolver 를 기본으로 되돌리면 시각 비교가 실패해야 한다)                                                                                                                                                                                                                                                        | `--call-counts` 로 rule 읽기 호출 수 확인                    |
| Q5 oracle 독립성 | Canvas 와 Preview 는 서로의 oracle 이 아니다 — 교체 type 의 기대 값을 한 벌 데이터에서 직접 계산한 값 (높이 · padding · radius px · 전경 · 배경 색) 과 실 브라우저 `getBoundingClientRect` · `getComputedStyle`, Skia 노드 속성으로 대조                                                                                                              | frame time 은 Chrome trace                                   |

측정 기록에 기기 · DPR · `visibilityState` · CPU throttle 을 적는다 (사용자 Chrome 은 4×).

## 7. 수용한 한계

- 한 벌이 교체할 수 있는 type 은 닫힌 목록이다 (5 type · 수동 CSS 미해결 type · 숫자 Canvas 조건이나 굳은 복사가 남은 type 제외).
- DOM 루트 클래스를 공유하는 type (TextField · TextArea, Token · TokenField) 은 따로 교체할 수 없다. type 별 선택자로 나누는 방법은 기본 생성 CSS 의 바이트를 바꾸므로 이 ADR 에서 하지 않는다.
- 프로젝트 저장형 한 벌은 새 부품 선택자 틀 · raw 선택자를 더할 수 없다 — 기본 한 벌의 같은 type 이 가진 틀 안에서 값만 바꾼다.
- control 위아래 여백의 식 (글줄을 높이의 가운데에) 은 한 벌이 바꾸는 칸이 아니다.
- 내장 한 벌마다 생성 sheet 한 묶음 (기본과 같은 크기) 이 는다.
- DOM 이 달라야 하는 모양은 표현하지 못한다.
- 색 역할 파생은 Spectrum 사다리 기준이라 다른 시스템의 색 체계 (예: Material 의 tertiary · surface container 단) 는 역할 이름에 대응하는 범위까지만 옮긴다.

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
