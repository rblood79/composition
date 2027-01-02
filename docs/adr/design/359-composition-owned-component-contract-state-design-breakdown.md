# ADR-359 상세 설계 — 컴포넌트 계약의 소유와 상태 디자인

[ADR-359](../359-composition-owned-component-contract-state-design.md)의 상세 설계다. 최초 [D2 조사](../../explanation/research/D2_SPECTRUM_S2_REACT_ARIA_2027-01.md)의 코드 위치는 `53db701eab` 기준이다. §2.4와 후속 진단은 `ab9acb9c3c` 기준이다. 제안한 타입과 시험은 구현 단계에서 검증한다.

## 1. 관련 ADR 과의 경계

### 한 건으로 쓰는 이유

문서에서 실행 결과까지 같은 반례를 추적하기 위해 한 ADR에서 단계별로 다룬다.

| 나눌 자리                    | 판단                                                                                                       |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Phase 6 (상태 직접 편집)     | 원본과 인스턴스의 유효값, 부품 소유권과 상태 해석이 먼저 일치해야 한다. Phase 5 뒤를 첫 멈춤점으로 둔다    |
| Phase 7 (Library 갱신 범위)  | Phase 6에서 직접 편집 결과를 확정한 뒤 전체 재해석과 비교한다. 잘못된 상속을 최적화의 기준으로 삼지 않는다 |
| Frame → Button · 다른 구현체 | 새 문서 필드와 명령이 든다. 이 ADR 밖이다 (사용자 결정 8)                                                  |

[ADR-228](../completed/228-palette-wide-reusable-origins.md#L150)의 기본값과 같은 생성 입력 정책은 결정 10에서 확인한다. [ADR-345](../completed/345-design-system-set-d3-values-and-shape.md)의 저장 검증은 유지하되 현재 실행 이름에서 지원판의 저장 규약을 분리한다.

### ADR-358 과의 의존 방향

- **이 ADR 이 base 다.** 컴포넌트 계약의 내용 (속성 · 허용값 · 부품 · 상태) 을 정한다.
- **ADR-358 이 소비한다.** 358 은 스스로 정본을 넓히지 못한다 — 「컴포넌트 설명은 catalog 와 편집 계약에서 파생한다」 (HC4), 「catalog 에 agent 를 위한 필드를 더하지 않는다」, 「`packages/shared` 는 고치지 않는다」. 358 의 `describe` 는 지금 정본만으로 설 수 있게 쓰여 있어 이 ADR 이 358 의 선행 조건은 아니다. 이 ADR 이 조회 함수에 부품과 상태를 더하면 358 의 파생 대상이 는다.
- **겹치는 파일**: `creationContract.ts` · `editContract.ts`. 조회 결과는 기존 필드를 지키고 부품·상태 정보를 더한다. 값의 출처와 쓰기는 §3.7에서 정한다. AI 쪽 투영 (`services/ai/compiler/manifest.ts` · `builderHost.ts`) 은 358 의 것이고 여기서 고치지 않는다.
- 패널과 AI는 같은 편집 조회를 쓰지만 생성값 공급과 값 쓰기에서 의도가 달라질 수 있다. 이 ADR은 그 공통 계약을 정하고, 도구와 투영은 ADR-358에서 다룬다.

### 앞선 상태 결정과의 관계

| 결정                                                                                                                                                                     | 이 ADR 이 하는 것                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| [ADR-250](../completed/250-preview-expansion-runtime-state.md#L31) 「skia 는 정의하는 빌더」 · Canvas 는 노드가 선언한 상태를 보여 준다                                  | 지킨다. 포인터 상태를 재현하지 않는다. 미리보기는 편집자가 고른 상태다                                                              |
| [ADR-230 대안 B](../completed/230-base-element-state-variant-origins.md#L59) 기각 — 캔버스에서 상태가 보여야 한다 · 스키마 축 신설 · 반응형 × 상태의 곱                  | 첫 사유는 Canvas 미리보기로 푼다. 스키마 축은 이미 있는 `stateRules` 를 쓴다. 반응형 구간마다 상태값을 두지 않는다                  |
| [ADR-230](../completed/230-base-element-state-variant-origins.md#L40) 「state 탭 0」                                                                                     | 고친다 (사용자 결정 3). 상태 선택기가 생긴다                                                                                        |
| [ADR-234 대안 C](../completed/234-variant-instances-and-slot-filled-collections.md#L65) 기각 — 변형 노드를 직접 편집할 수 없다                                           | 상태가 적용된 부품을 Canvas 에서 직접 고른다. 변형 노드를 두지 않고도 직접 편집이 된다                                              |
| [ADR-234](../completed/234-variant-instances-and-slot-filled-collections.md#L93) 의 순서 · [ADR-230](../completed/230-base-element-state-variant-origins.md#L93) 의 순서 | 두 문서의 순서는 변형 노드 방식의 것이다. 지금 실행되는 순서는 `stateStyles.ts` 의 표다. 어느 쪽을 정본으로 할지가 사용자 결정 4 다 |
| [ADR-297](../completed/297-rule-state-condition-tree-single-priority.md#L143) 결정 1 — `displayState` 를 집합으로 넓힐 것인가 (단일 유지)                                | `displayState` 는 단일 그대로 둔다. 집합은 저장하지 않는 유효 상태에만 둔다                                                         |
| [ADR-253](../completed/253-base-ui-origin-reuse.md#L154) — 상태별 값도 원본에서 인스턴스로 내려온다                                                                      | 그대로 쓴다. 쓰기와 상속은 이 길이다                                                                                                |
| [ADR-256](../completed/256-rac-composition-level.md#L166) — Canvas 의 유효 상태 = `displayState` + 파생 값                                                               | 넓힌다. 같은 자리 (`derivedProps`) 에 파생 규칙을 더하고 새 장치를 만들지 않는다                                                    |
| [ADR-282](../completed/282-library-origin-unlock-fork-and-reset.md#L22) — 잠금 해제는 상태 변형을 복제하지 않는다                                                        | 그대로다. 상태 표본은 복제 대상이 아니고 편집 대상도 아니다                                                                         |
| [ADR-345](../completed/345-design-system-set-d3-values-and-shape.md#L179) — 한 벌의 rule 편집은 가져오기 · 에이전트 명령만                                               | 닿지 않는다. 상태 편집은 문서의 `stateRules` 에 쓴다. 한 벌의 rule 은 고치지 않는다                                                 |

## 2. 지금의 구조

### 2.1 세 domain 의 실제 책임과 의존

| domain    | 정본이 말하는 것                              | 코드가 하는 것                                                                                                                                                                                                                                        |
| --------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1        | 설치된 RAC 가 DOM · ARIA · 키 · 포커스의 정본 | `runtime/dom/` 의 어댑터와 `components/` 가 RAC 를 조립한다. catalog 아래에서 RAC 계열 패키지를 직접 import 하는 파일은 39개다 (`runtime` 24 · `runtime/dom` 14 · `document` 1)                                                                       |
| D2        | S2 → Spectrum Design Data → v3 → 확장         | 제품 소스의 S2 직접 import 는 0 이다. 계약은 Composition 코드가 선언한다 — binding `accepts` (`catalog/types.ts` `PropContract`), 원본의 속성 스키마 (`reusablePropsSchemas.ts`), 규칙에서 나오는 속성, 정의의 `accepts` · `defaults` · `propChoices` |
| D2 게이트 | S2 타입과 보이는 키 · 선택지를 대조한다       | `d2S2Alignment.static.test.ts` — type 에 S2 대응이 있으면 그 타입만 본다 (`fromS2 ?? rac.get(entry.type)`). 선택지는 S2 타입이 있고 binding 이 `options` 를 적은 경우에만 견준다                                                                      |
| D3        | 활성 한 벌의 rule + 테마 · 토큰               | `activeComponentRulesTable()`. 상태는 조건 트리 (`rule/conditionTree.ts`) 하나를 Canvas 가 평가하고 CSS 생성기가 compile 한다                                                                                                                         |

문서 · 해석 · 명령 · 트랜잭션 · 규칙 · 디자인 시스템 · binding 층에서 RAC 계열을 import 하는 파일은 `document/colorValue.ts` 하나다 (`react-stately` 의 `parseColor`). 현재 규칙에 포함된 `.react-aria-*` 부품 선택자는 §3.1의 실행 연결로 옮긴다.

### 2.2 이미 가진 것과 이번에 바뀌는 것

| 영역             | 이미 Composition 이 가진 것                                                                      | 이 ADR 로 바뀌는 것                                                 |
| ---------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| 속성 계약        | 키 · 종류 · 기본값 · 조건부 노출 · 숨김 (`PropContract`)                                         | 선택지의 닫힘 · 열림 구분                                           |
| 이름의 기준      | S2 우선 + 출처 목록 (`d2Provenance.ts`)                                                          | 역할로 나눈 기준. 게이트가 키마다 판정한다                          |
| 허용값           | 패널·AI는 `options`, 검증은 `propChoices`                                                        | 판독 범위는 유지하고 같은 문맥의 신규 쓰기에 공통 선택지를 적용한다 |
| 실행 전달        | 어댑터가 값을 RAC 에 넘긴다. 반환 형은 `Record<string, unknown>`                                 | 수신 부품의 설치 타입에 묶는다                                      |
| 수신 부품 대응   | Interactions 의 `RacPropsOf` (55 type — ADR-280)                                                 | 전달과 상태도 같은 표를 읽게 넓힌다                                 |
| 상태 이름        | `StateName` · `DisplayStateName` · `CONDITIONS` · `DOM_CONDITIONS` · `rac.states`                | 상태 표 하나에서 나오거나 그 표와 대조된다                          |
| 작성 상태값      | `stateRules` 의 저장 · 상속 · DOM 시트 (`stateStyles.ts`)                                        | 표의 순서를 선언 하나로. Canvas 가 같은 표를 평가한다               |
| Canvas 상태 입력 | `displayState` 에서 온 이름 하나                                                                 | 유효 상태의 집합                                                    |
| 자식 상태 파생   | `presence.ts` 의 개별 분기 (필드 버튼의 `isDisabled` · 그룹 버튼 · 선택 체크박스 …)              | 파생 표 + RAC 대조군. 읽기 전용 · 범위 끝을 더한다                  |
| 상태 편집        | 명령과 저장 형식만 있다. 패널은 재정의 목록을 보여 주고 지우기만 한다 (`catalogOverrideRows.ts`) | 세션 미리보기와 상태 선택 UI                                        |
| 원본 수정의 갱신 | 일반 페이지는 의존 record 만, Components 뷰는 모든 루트                                          | Components 뷰도 의존 record 만                                      |
| 계약 조회        | `catalogEditContract` · `catalogCreationEditFields` (패널과 AI 가 같이 읽는다)                   | 부품과 상태를 더한다                                                |

### 2.3 설계를 정한 코드의 사실

- **검증이 읽는 선택지.** `graph.ts` `validatePropChoices` 는 정의의 `propChoices` 만 본다. `ruleDefinition.ts` 의 `choose` 는 `variant` · `size` · `density` 셋만 만든다. `library.ts` `instanceContract` 는 원본이 다시 선언한 키의 루트 선택지를 뺀다.
- **타입 없는 전달.** `delegated.shared.withI18n.ts` `nodeTreeField` 의 값 변환 함수는 `Record<string, unknown>` 을 돌려준다. 조사에서 `{ locale } satisfies Partial<ComponentProps<typeof NumberField>>` 는 TS2353 이었다.
- **Canvas 의 상태 입력.** `canvasBinding.ts` 가 `catalogNodeState(node.displayState, root.state)` 를 넘긴다. `root.state` 는 비어 있다. `rulePaint.ts` 는 그 이름에서 조건을 만든다 (`isHovered: state === "hover" || state === "selectedHover"`). `ruleShapes.ts` 는 `stateVisual[state]` 하나만 읽는다.
- **prop 으로 켜진 상태** (이번 확인 — Node · Vitest, 실제 `CatalogWorkspace`). `type-ToggleButton` 과 `origin-component-togglebutton` 노드에 `props.isSelected = true`, `stateRules.selected.color = #aa0000` 을 두었다. record 의 `stateVisual.selected.color` 는 `#aa0000`, `visual.color` 는 비어 있었다. `resolveCatalogNode(graph, id)` 도 비어 있고 `"selected"` 를 넘겨야 그 색이 나왔다. 화면 픽셀은 보지 않았다.
- **DOM 의 작성 상태 순서.** `stateStyles.ts` `STATES` 의 순서 (hover → focusVisible → pressed → selected → selectedHover → selectedPressed → disabled) 로 규칙을 낸다. 규칙은 특이성이 같고 `!important` 라 뒤가 이긴다. hover · pressed 의 조건은 비활성을 뺀다. selected 의 조건은 빼지 않는다.
- **상태값이 DOM 에 닿지 않는 type** (Phase 0 에서 찾음). 위 순서는 상태 표시가 붙은 요소에만 적용된다. 홀로 놓은 ToggleButton 은 `SelfToggleButton` 이 `data-catalog-*` 와 style 을 버튼에 넘기지 않아 작성 상태값이 DOM 에도 없다. Chrome 159 와 WebKit 27.2 의 게시 화면에서 확인했다. 팔레트 106종 가운데 17종이 같은 결과다 (§15.3).
- **표본 상태.** `displayState` 는 저장되는 필드다. 해석에서 prop 을 켜고 (`displayStateProps.ts` — selected · unselected · disabled · collapsed) 칠 상태 이름으로 바뀐다 (`resolver.ts` `DISPLAY_PAINT_STATE` — selected · disabled · hover · pressed · focusVisible).
- **라이브러리의 기본 상태값.** `reusableOriginLibrary.ts` 에 값이 든 `stateRules` 는 없다. 작성 상태값은 사용자가 쓴 것뿐이다.
- **배치 판정.** `transaction.ts` `operationAffectsLayout` 은 `patchDefinitionOverride` 의 `scope` 가 `visual` 이 아니면 배치에 영향을 준다고 본다. `stateRules` 에 색을 써도 그렇다.
- **Components 뷰.** `compositionRoot.ts` 의 `valuePlan` 은 `!isComponentsView(...)` 로 빠지고 `structureChanged` 는 `|| isComponentsView(...)` 로 참이 된다. 주석은 「The Components page's samples follow the project overrides: redraw its root.」 다.
- **의존 탐색.** `overrideDependents` 는 모든 record 를 훑는다. 주석은 다른 정의의 template 안에 있는 인스턴스를 그래프의 어느 색인도 나열하지 않는다고 적는다.
- **NumberField 의 증감.** 설치된 `react-stately` `useNumberFieldState.mjs:148` · `:156` — `canIncrement = !isDisabled && !isReadOnly && (isNaN(v) || max === undefined || isNaN(max) || snap(v) > v || v + step <= max)`. 감소는 대칭이다. `react-aria` `useNumberField.mjs:265` · `:279` 가 버튼에 `isDisabled: !state.canIncrement` 를 준다.
- **일반 Group.** `components/Group.tsx` 는 `isDisabled` 만 RAC prop 으로 넘기고 `isInvalid` · `isReadOnly` 는 `data-invalid` · `data-readonly` 로 적는다. RAC 가 자기 prop 으로 두 속성을 다시 계산하면서 값이 사라진다.

### 2.4 HC10·HC11 전수조사와 추가 검증

2027-01-01 사용자 제공 전수조사와 같은 판(`ab9acb9c3c`, 계약 121)의 추가 진단을 구분한다. **현행 재현**은 조사 기준 코드와 합성 문서에서 관측한 결과다. **변경 모의**는 한 번에 한 의존성만 바꾼 결과다. **분류 후보**는 실패 수가 아니다. 아래 표본과 기대값을 Phase 0에서 자동 시험으로 고정한다. 로컬 진단 파일이 없어도 재현할 수 있도록 입력과 판정을 함께 적는다.

| 모집단                                                      | 관찰 및 해석                                                                                                                                                                                                   |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript·TSX 2,813개, 문서·명령·해석·바인딩 349개         | 테스트와 선언 파일을 제외한 제품 소스 조사다. 정적 도달에는 배럴 재수출도 포함한다. 실제 로드 차단은 §8.5에서 별도로 검사한다                                                                                  |
| 팔레트 106종, primitive 201종, 정의 411개, template 1,380개 | 팔레트 160항목을 타입으로 합쳤다. Stepper와 Menubar를 제외한 104종에 공개 생성 필드가 있다. 106종의 기본 문서는 DOM 없는 Node에서 왕복했다                                                                     |
| 편집 속성 1,686쌍                                           | 공개 1,333쌍은 한 값씩 JSON 왕복에 성공했다. 숨김 353쌍 중 350쌍은 같고 `variant="emphasized"`는 Checkbox·Switch에서 `isEmphasized=true`로 바뀌고 Tree에서 사라졌다. 내부 변환의 의도와 역호환을 별도 확인한다 |
| 원본이 직접 받는 70종 272쌍                                 | 원본 변경만으로 소비 기록이 달라진 104쌍, 직접 명시 때도 다시 바뀐 93쌍, 직접 명시해야만 달라진 62쌍, 두 단계 모두 차이를 못 본 12쌍, 명령 거절 1쌍이다. 93·12쌍은 실제 수신자와 부품별로 추가 판정한다 (§3.7) |
| D3 187종                                                    | RAC 클래스 83종 783곳, `data-*` 60종 438곳, 슬롯 39종 270곳이다. 중복을 뺀 합집합은 96종 1,020곳이다. Composition 자체 속성도 포함한다                                                                         |
| 동작 명세 77개, 트리거 51개, capability 904개               | 이벤트 인자와 실제 변수 쓰기를 대조한다. 6개 실패 조건은 합성 입력으로 확인했다 (§3.8)                                                                                                                         |

**판독·정의·명령에 대한 변경 모의**. 각각 대조군을 먼저 만들고 같은 입력으로 새 프로세스에서 정의를 생성한다. 등록표 자체를 수정한 결과와 후보 어댑터의 동작 검증은 나누어 기록한다.

| 변경한 조건                                                                                                                 | 현재 관찰                                                                                                                                                                                                                 | 닫을 단계 |
| --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| 프로젝트에 shadcn 복제본을 저장하고 파일은 그대로 둔 채 기본 CardPreview 클래스 또는 TextArea 수신자 하나만 변경            | 대조군은 같은 정의로 복원됐다. 변경군은 각각 V7·V3 또는 V9에서 `INVALID_DESIGN_SYSTEM`으로 가져오기가 거절됐다. 두 경우 모두 프로젝트 교체 호출은 0회다                                                                   | 1 · §8.4  |
| 201종의 [정의 생성](../../../packages/shared/src/catalog/document/codeCatalogLibrary.ts#L193)에서 실행 식별자를 하나씩 변경 | Text·Heading·Label·Description·Paragraph·FieldError·SelectValue의 renderer, Button의 RAC export, Icon·Illustration의 Skia 식별자에서 10종 실패. TextArea는 140→125개 부품 규칙, 나머지 190종은 이 시험에서 정의 차이 없음 | 3 · §3.9  |
| `Button(isDisabled=true)` 안의 Text가 `showWhen`으로 부모를 참조할 때 RAC 상태 표에서 그 키만 제거                          | 상태 주체가 끊겨 SSR에서 Text가 사라지고 함께 이동할 때 `STATE_OWNER_UNLINKED`가 발생했다. 표 복구 시 정상이다                                                                                                            | 3 · §3.9  |
| 초기화 전에 Menu 슬롯 수신 행을 제거한 뒤 재생성                                                                            | 슬롯을 받는 정의 137→135개, template 전달 235→234개. 전체 수신표 제거 시 EventCalendar 제목의 slot에서 생성 실패                                                                                                          | 3 · §3.9  |
| 클래스·slot·data 접두사를 각각 바꾸고 template과 논리 부품을 비교                                                           | 73개 정의의 부품 규칙 2,337개가 각각 1,806개(58개 정의 변경), 2,127개(31개), 2,319개(9개)로 줄었다. 클래스 변경 시 Card 25→0, Select 23→5, Slider 15→5다. data 변경은 검증을 통과해 개수 외에 내용 비교가 필요하다        | 4 · §8.4  |

**현재 상태와 환경**. Group의 오류 상태 자식은 Canvas 기록과 SSR에서 달랐고, NumberField·ComboBox·두 날짜 선택기와 ToggleButton은 §5·§6의 반례로 유지한다. 포커스 선언 24개 중 Canvas의 직접 판독 경로를 확인한 것은 3개다. 나머지 21개의 픽셀 누락을 확정한 수치는 아니다.

**증거의 한계**. 원조사의 기존 Builder 시험 106건과 shared 14건 통과, 추가 진단 10건 실행은 독립성 통과를 의미하지 않는다. 후속 확인에서 저장 규칙 두 반례, Menu와 상태 주체, React와 RAC 개별 차단, 공유 색·명시값·상속을 재실행하고 기존·신규 인스턴스 재개방을 추가했다. 제품에서 S2 직접 import가 없고 Frame의 main 출력과 화면 단위 환산은 정상이다. 기존 웹의 RAC·Skia 사용과 호스트의 IndexedDB·메시지 전송 자체는 허용한다. 실제 라이브러리 교체, 네이티브 출력, 실제 사용자 파일 손상 및 전 화면 픽셀·키보드·접근성 검증은 수행하지 않았다.

### 2.5 Round 3 검증 범위

[Round 3 기록](../reviews/359.md#round-3--2027-01-01-reviewer-codex--설계-리뷰)은 `7f6d71c1a0`, 계약 121에서 §2.4의 조사와 개정안을 대조했다. [연구 §18](../../explanation/research/D2_SPECTRUM_S2_REACT_ARIA_2027-01.md#전체-분류를-반영한-설계-원칙)의 편집·저장 소유권과 실행 위임, 두 소비자의 디자인 일치, Properties와 AI의 공통 조회를 그대로 적용한다. 본문과 아래 항목은 통과해야 할 조건이다.

| 검토 ID | 빠졌던 비교                                      | 담당 단계와 검사        |
| ------- | ------------------------------------------------ | ----------------------- |
| h1      | 결함 재현용 구판과 실제 복귀 가능한 판독기       | Phase 1 · G7/G9 · §8.2  |
| h4      | 저장판 검증과 실행판의 구조 메타데이터           | Phase 1 · G9 · §8.4     |
| m3      | 원본 직접 수신 밖의 생성 안내와 빈 입력 배치     | Phase 2 · G10 · §3.7    |
| h2      | 자식에 저장한 값과 그룹별 최종 비활성            | Phase 4 · G3/G7 · §5.3  |
| m5      | 조건부 배치와 직접 조회하는 칠                   | Phase 4 · G2 · §3.9     |
| h6      | 명시 규칙·암묵 관찰·제어값과 외부 효과·영속 변수 | Phase 5 · G12/G8 · §3.8 |

기존 Builder 123건·shared 14건 통과와 1,333개 공개 속성의 한 값씩 왕복은 대조군이다. 이전 변환 입력 122개, 웹 관련 후보 333쌍, 포커스 판독 미확인 21곳은 결함 수에 합산하지 않는다. 후속 확인은 합성 문서·메모리 규칙 변경·가짜 IndexedDB·모의 요청으로 범위를 넓혔다. 실제 서버 전송, 사용자 데이터 손상, 설치본 교체, 브라우저 전 화면·보조기기·네이티브 실행은 확인하지 않았다.

## 3. 계약

### 3.1 세 층과 경계

```mermaid
flowchart LR
    subgraph A["문서 · 편집 계약 (구현체 중립)"]
        A1["document/ · resolution/ · commands/"]
        A2["binding 의 PropContract · 원본 스키마"]
        A3["상태 표 · 파생 표"]
    end
    subgraph B["실행 연결"]
        B1["runtime/dom/ 어댑터"]
        B2["components/ 래퍼"]
        B3["type → RAC 수신 부품 표 (타입)"]
        B4["부품과 상태의 DOM 연결"]
    end
    subgraph C["설치본"]
        C1["react-aria-components"]
        C2["HTML"]
    end
    A -- "해석된 값 · 부품 · 유효 상태" --> B
    B -- "설치 타입에 묶은 값" --> C
    A3 --> B4
    B4 --> B1
```

- **A 층**은 역할·부품 주소·상태 키와 시각 조건을 소유한다. 구현체 객체나 선택자를 새 공통 필드로 저장하지 않는다. 지원 중인 웹 원문은 §8.4의 판독 규약에서 유지한다. 기존 직접 import 예외도 간접 의존 검사를 면제하지 않는다 (§8.5).
- **B 층**은 수신 타입, 래퍼, 실제 DOM 신호 및 CSS 생성에 필요한 선택자를 소유한다. A가 정의한 의미 키에 B가 대응한다. DOM 연결 정보는 CSS 생성기와 DOM 검증에서만 소비하며 Canvas와 문서 계층으로 역수입하지 않는다.
- **전환 예시**. A는 Slider의 손잡이 역할과 `focusVisible`, D3의 테두리 값만 다룬다. B에서 손잡이 역할을 `.react-aria-SliderThumb`에, 신호를 `[data-focus-visible]`에 연결한다. 신호가 발생하는 요소와 칠할 요소는 다를 수 있다. RangeSlider는 인덱스별로 해당 손잡이만 연결한다. 부품의 의미 키는 기존 주소를 해석한 결과이며 문서에 CSS 경로나 새 ID를 쓰지 않는다.

Phase 0에서 [Slider 규칙](../../../packages/shared/src/catalog/generated/componentRulesTable.ts#L13180)을 포함해 RAC 클래스·상태 속성·슬롯에 결합된 선택자와 생성 경로를 조사한다. Phase 4에서 기존 규칙의 시각값은 유지하고 물리적 대상 지정만 B의 연결로 옮긴다. 기존 D3 규칙 정본에서 생성기를 통해 CSS를 다시 만든다. 중립 선언에 물리 선택자가 남거나, 지원 부품에 대응이 없거나, 한 손잡이의 포커스가 두 곳에 연결되면 G2 실패다. 새 구현체 선택 기능은 만들지 않는다.

**플랫폼 경계 (HC11)**. A는 부품의 역할·주소, 콘텐츠, 동작 의도, 상태, 접근성 이름의 출처와 디자인·배치의 작성값을 정한다. B는 대상의 입력 방식, 접근성 API, 길이 환산과 렌더러에 연결한다. 웹의 RAC·HTML·CSS 연결과 Skia 소비 경로는 유지한다. 공개 키에 웹 용어가 있어도 기존 문서의 키를 바꾸지 않는다.

- 공통 의미가 있으면 기존 속성·상호작용·상태 정의에서 읽는다. 예를 들어 버튼의 활성화는 입력 장치와 무관한 동작이며 웹의 이벤트 이름과 실제 신호는 실행 연결에서 해석한다.
- 특정 대상에서만 의미가 있는 값은 기존 정의나 연결 옆에 적용 대상, 지원 조건, 미지원 사유와 보존 방법을 명시한다. 공통 의미와 웹 전용 세부 사항은 한 속성 안에서도 구분할 수 있다. 판정은 대상과 문맥에서 파생한다. 문서에 지원 플래그를 저장하거나 플랫폼별 속성 목록을 복제하지 않는다.
- **프로젝트를 앱으로 내보내는 경로**는 같은 작성값을 대상별로 해석한다. **Builder 자체를 이식하는 경로**는 [IndexedDB 저장](../../../packages/shared/src/catalog/runtime/storage.ts#L90)과 [Preview 메시지 전달](../../../apps/builder/src/preview/catalog/catalogPreviewApp.ts#L78) 같은 호스트 기능을 다룬다. 두 경로 모두 문서 형식과 명령의 의미를 유지한다. 저장 장치와 메시지 채널을 문서 계약에 추가하지 않는다.

### 3.2 속성 계약의 네 면

속성 한 건 (`type` · `key`) 의 계약을 네 면으로 본다. 면마다 이미 있는 정의에서 읽는 것과 새로 적는 것을 가른다.

| 면     | 내용                                                    | 읽는 곳 (이미 있다)                                                                              | 새로 적는 것                            |
| ------ | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------- |
| 편집   | 키 · 종류 · 라벨 · 선택지 · 기본값 · 조건부 노출 · 숨김 | `PropContract` (binding · 원본 스키마 · 규칙 속성), 규칙의 `sizes` · `variants` 키               | 선택지가 닫힌 목록인지                  |
| 저장   | 값의 형 · 쓰는 자리 · 상속 · 초기화                     | 정의의 `accepts` · `defaults` · `propChoices`, template 바인딩, 부품 주소, `WriteValue`          | 기존 값 보존과 신규 쓰기의 구분         |
| 실행   | 누가 받는가 · 받는 키 · 값 변환                         | 어댑터 (`runtime/dom/delegated.*.ts`) · `toRacProps` · `bindings/s2RacProps.ts`                  | type → 수신 부품, 키나 값을 바꾸는 전달 |
| 디자인 | 어느 조건 · 축이 이 키를 읽는가 · 배치에 닿는가         | 규칙의 조건 트리가 읽는 키 (`conditionTreeKeys` · `VALUE_CONDITIONS`), 표시 조건 (`presence.ts`) | 없다                                    |

조사의 다섯 주분류 (디자인 507 · 콘텐츠 202 · React Aria 479 · 자체 140 · HTML 5) 는 집계용이다. 제품에는 배타적인 분류 필드를 두지 않는다. 한 키가 실행 면과 디자인 면을 함께 가질 수 있다 (`Table.selectionStyle` 은 RAC 의 선택 동작과 선택 열 표시를 함께 정한다).

실행 면은 패널과 AI 가 읽는 계약에 넣지 않는다. 검사용이다. AI 가 알아야 하는 것은 속성과 허용값, 부품, 상태, 쓰는 자리이고 RAC 의 수신 부품 이름이 아니다.

### 3.3 요청서의 항목이 나오는 곳

| 계약 항목               | 나오는 곳                                                                       | 새로 적는가                                                  |
| ----------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 공개 속성명 · 의미 · 형 | `PropContract.kind` · `label`, 정의의 `accepts`                                 | 아니다                                                       |
| 허용값                  | 기존 판독 제약 안에서 `options`와 규칙 축으로 새 쓰기 목록을 파생               | 닫힘 표시와 판독 전용 예외                                   |
| 기본값                  | 같은 프로젝트·생성 변형에서 속성을 생략한 배치의 유효값과 출처 (§3.7)           | primitive의 선언값과 구분하며 계산 전용 값은 저장하지 않는다 |
| 상속 규칙               | 주소별 작성 출처와 원본·template 전달은 §3.7, 부모 문맥에 따른 실제 상태는 §5.3 | 같은 값의 명시는 결정 10을 적용한다                          |
| 초기화 규칙             | `WriteValue` 의 `remove` · `mask`, 재정의 지우기                                | 아니다                                                       |
| 조건부 노출             | `visibleWhen` (필드 · 선택지)                                                   | 아니다                                                       |
| 편집 가능 여부          | `editorHidden`, Library 잠금 (`LIBRARY_LOCKED`)                                 | 아니다                                                       |
| 저장 위치               | 루트 prop, 컴포넌트 속성의 대상, 부품 주소의 재정의, 데이터 연결                | 아니다 (template 에서 읽는다)                                |
| 실행 책임 · 수신 부품   | 전달이 타입에 묶여 있으면 RAC 나 HTML, 없으면 Composition                       | 수신 부품 표                                                 |
| 실행 키와 값 변환       | 같은 키는 타입에서 읽는다. 다른 키 · 값 변환은 어댑터 옆에 적는다               | 예외만                                                       |
| 제어값과 초기값         | ADR-280 의 실행 상태 (`catalogRuntimeStateOf`)                                  | 아니다                                                       |
| 부모 · 자식 부품 관계   | 원본 template, `nestingRules`, slot 선언                                        | 부품 역할 이름                                               |
| 디자인에 미치는 영향    | 규칙의 조건 트리가 읽는 키                                                      | 아니다                                                       |
| 레이아웃에 미치는 영향  | 규칙의 크기 축이 상자 치수를 갖는지, `PAINT_ONLY_VISUAL_KEYS`                   | 아니다                                                       |
| 지원하지 않는 기능      | 상태 표의 「연결 제외」 와 이유                                                 | 이유 문자열                                                  |
| 기존 문서 호환성        | §8                                                                              | —                                                            |

### 3.4 타입 예시

패널과 AI 가 읽는 조회 결과다. 지금의 `ResolvedField` 는 그대로 쓰고 부품과 상태를 더한다.

```ts
/** 컴포넌트 하나 (type 또는 요소) 의 계약. 기존 정의에서 만든다 — 손으로 적은 목록이 아니다. */
interface ComponentContract {
  type: string;
  /** 지금의 편집 계약 그대로 (`catalogEditContract` · `catalogCreationEditFields`). */
  fields: ResolvedField[];
  /** 원본 template 의 자리마다 하나. 루트도 부품이다. */
  parts: PartContract[];
}

interface PartContract {
  /** 이미 쓰는 부품 주소 (template 경로). 재정의와 선택이 같은 주소를 쓴다. */
  address: readonly string[];
  type: string;
  /** 부품의 역할 — 「입력칸」 · 「증가 버튼」 · 「손잡이」. */
  role: string;
  fields: ResolvedField[];
  states: PartState[];
}

interface PartState {
  /** 상태 표의 키. */
  key: StateKey;
  /** Canvas 가 이 상태의 값을 얻는 곳. */
  source: "interaction" | "prop" | "derived";
  /** 이 부품에서 이 상태의 모양을 두 소비자가 그릴 수 있는가. */
  designable: boolean;
  /** 사용자가 값을 쓸 수 있는가 (`StateName` 에 행이 있는가). */
  authorable: boolean;
  /** 이 상태에서 쓸 수 있는 칠 항목. */
  fields: readonly VisualField[];
  /** 지원하지 않는 이유 — 「연결하지 않는 기능」 · 「Canvas 가 읽지 않는 선언」. */
  reason?: string;
}
```

실행 연결의 타입 묶기다. B 층에만 있다.

```ts
/** type → 그 값을 받는 RAC 부품의 props. 지금의 `RacPropsOf` (ADR-280) 를 전달과 상태에도 쓴다. */
interface RacReceiverOf {
  NumberField: NumberFieldProps;
  Toolbar: ToolbarProps;
  // …
}

/** 어댑터의 값 변환이 돌려주는 형 — 수신 부품이 선언하지 않은 키는 컴파일에서 멈춘다. */
type Forwarded<T extends keyof RacReceiverOf> = Partial<RacReceiverOf[T]>;

const numberFieldProps = (props: NodeProps) =>
  ({
    minValue: numberOf(props.minValue),
    maxValue: numberOf(props.maxValue),
    step: numberOf(props.step),
    // locale 은 여기 올 수 없다 — NumberFieldProps 에 없다. I18nProvider 로 간다.
  }) satisfies Forwarded<"NumberField">;
```

값을 그대로 넘기는 전달은 이 타입만으로 「수신 부품 · 키」 가 정해진다. 조사에서 추가 조사분의 React Aria 393건 중 370건은 수신 부품과 키가 하나로 정해지는 전달이었다. 키나 값을 바꾸는 전달 (18건), 문맥이나 훅으로 가는 전달 (5건) 은 어댑터 옆에 한 줄로 적는다.

```ts
/** 저장 키와 실행 키가 다른 전달 — 어댑터 옆에 둔다. 표를 따로 두지 않는다. */
const SLIDER_FORWARDING = {
  fillOffset: { receiver: "SliderFill", key: "offset" },
} as const satisfies ForwardingNotes<"Slider">;
```

JSX 의 하이픈 속성 (`aria-*` · `data-*`) 은 초과 속성 검사를 받지 않는다. 래퍼가 RAC 에 넘기는 속성은 객체로 만들어 같은 타입에 대조한다.

### 3.5 D2 이름 기준과 달라지는 검사

| 자리                                      | 지금                                                     | 제안                                                                                                 |
| ----------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 새 속성의 이름                            | S2 → Spectrum Design Data → v3 → 확장                    | 값을 그대로 넘기는 동작 속성은 RAC 수신 부품의 키 · 타입. 그 밖은 지금 순서                          |
| 이미 공개한 이름                          | —                                                        | 바꾸지 않는다                                                                                        |
| `d2S2Alignment.static.test.ts` 의 키 검사 | type 에 S2 가 있으면 S2 타입만 본다                      | 키마다 본다. 전달이 타입에 묶인 키는 수신 부품의 타입, 그 밖은 S2 타입이나 출처 목록                 |
| 같은 시험의 선택지 검사                   | S2 타입이 있고 `options` 를 적은 경우만                  | 실제 편집 선택지 (규칙 축 포함) 를 견준다. S2 에 없는 값은 확장으로 적는다 (`XS` · `waterfall`)      |
| `d2Provenance.ts`                         | type · key · 출처 (`v3` · `rac` · `composition`)         | 형식은 그대로. 타입에 묶인 전달 키는 출처를 다시 적지 않는다                                         |
| 규칙 파일                                 | `ssot-hierarchy.md` §1 D2 · `ssot-hierarchy-d2-d3.md` §1 | 「소유는 Composition, 이름 기준은 역할로」 로 고친다. ADR-063 의 표 · `AGENTS.md` · 제품 정의도 같이 |
| 스킬                                      | `react-spectrum` (D2 표면) · `react-aria` (D1)           | `component-design` 의 등록 절차에 「수신 부품 확인」 을 더한다                                       |
| RAC 버전                                  | 작업 공간과 patch 모두 `1.22.1` (결정 2로 고정)          | 실제 해석 버전이나 patch가 바뀌면 타입·상태·파생 검사와 G7을 실행한다                                |

CSS 생성기 (`generate-css.ts`) 와 S2 대조 fixture 는 D3 의 것이라 바뀌지 않는다. `spectrum2` 한 벌의 값은 계속 S2 설치본과 대조한다.

새 속성을 등록하는 절차는 이렇게 바뀐다.

1. 역할을 정한다 — 값을 그대로 넘기는 동작인가, 디자인 · 콘텐츠 · 조립 · 변환인가.
2. 동작이면 수신 부품을 「type → 수신 부품」 표에서 찾고 그 타입의 키 이름을 쓴다. 표에 type 이 없으면 한 줄을 더한다.
3. 그 밖이면 지금 순서로 이름을 찾고 출처를 적는다.
4. binding 에 계약을 적는다. 선택지가 있으면 닫힌 목록인지 적는다.
5. 어댑터의 전달이 타입을 통과하는지, 규칙이 그 키를 읽는다면 두 소비자가 같은 결과를 내는지 확인한다.

### 3.6 허용값과 크기

**닫힌 목록과 열린 목록.** `options` 를 가진 속성은 기본이 닫힌 목록이다. 목록 밖 값이 실행에서 유효한 속성만 열린 목록으로 적는다. Phase 0 이 센 것은 20건이다 — `target` 10 (이름 붙인 창) · `locale` 8 · `timeZone` 2. 나머지 327건이 닫힌 목록이다. 조건에 따라 숨긴 선택지와 별칭은 목록 안의 값이다.

```ts
interface PropContract {
  // … 지금 필드
  /** 신규 작성에서 options 밖의 값을 허용하는가. */
  allowsOtherValues?: boolean;
}
```

**같은 정의에서 목적별로 판정한다.** `instanceContract`가 정의의 제약과 원본·루트의 선택지를 해석한다. 원본의 명시적 목록을 존중하고 없을 때만 루트에서 잇는다. `options`를 판독용 `propChoices`에 일괄 덮어쓰지 않는다.

- **판독**. 지원 버전의 기존 `accepts`·형·주소·참조·값 검증을 유지한다. [일반 ActionButtonGroup의 옛 키](../../../packages/shared/src/catalog/document/ruleDefinition.ts#L550)도 보존한다. 손상된 참조, 잘못된 형, 기존에 거절하던 값까지 허용하지 않는다.
- **신규 쓰기**. 패널·AI·Code·명령이 같은 대상과 문맥에서 생성·변경하려는 키와 값만 검사한다. 닫힌 목록은 유효한 선택지만 허용한다. 판독 전용 값은 현재 값과 제한 이유를 보여 주되 선택지로 제공하지 않는다. 사용자가 유효한 값으로 바꾸거나 명시적으로 초기화할 수 있다. 다른 필드 수정이나 저장에서 자동 치환하지 않는다.
- **실행**. 보존한 키를 자동으로 RAC에 전달하지 않는다. 일반 그룹의 메뉴 키는 무시하고 Menubar의 동작은 유지한다. 목록 밖의 기존 크기는 현재 해석 결과를 기준으로 비교한다. 이미 저장한 명시값은 기본값과 같아도 상속으로 바꾸지 않는다. 신규 입력은 결정 10을 따른다.

문서 복원·가져오기는 기존 판독 검사를 거친다. 편집 명령은 변경 전후의 대상 주소별 차이를 검사한다. 저장·복사·붙여넣기·Undo/Redo에서 검증된 원본의 값과 참조를 그대로 복원할 때는 보존 경로를 사용한다. 새 값이 섞이면 해당 차이에 쓰기 검증을 적용한다. 외부 클립보드나 AI가 보낸 임의 값은 복원으로 간주하지 않는다. 실패 시 명령 전체를 commit 전에 거절한다.

**크기.**

| 책임                                                    | 소유 | 자리                                                             |
| ------------------------------------------------------- | ---- | ---------------------------------------------------------------- |
| `size` 라는 공개 키                                     | D2   | binding · 원본 스키마                                            |
| 컴포넌트마다 고를 수 있는 크기 이름과 기본값            | D2   | 규칙의 `sizes` 키와 `defaultSize`. 모든 한 벌이 같아야 한다 (V6) |
| 높이 · 최소 크기 · 여백 · 간격 · 모서리 · 글자 · 아이콘 | D3   | 활성 한 벌의 `sizes[이름]`                                       |
| 터치와 데스크톱의 값                                    | D3   | resolver 가 두 벌로 낸다 (ADR-295 의 `scale`)                    |
| 인스턴스마다 다르게 쓴 치수                             | 문서 | 노드의 `sizing` · `visual` · 배치 값. 크기 축의 값을 이긴다      |

- 크기 목록은 컴포넌트마다 다르다. 조사에서 68종 어디에도 `XXL` 은 없고 12종은 S2 에 없는 `XS` 를 갖는다. 같은 목록을 강제하지 않는다.
- 한 벌을 바꿔도 저장된 이름 · 기본값 · 부품 주소는 그대로다. 이름이 모든 한 벌에서 같기 때문이다. 한 벌마다 이름을 달리하는 일은 이 ADR 이 다루지 않는다.
- 조사에서 13종 원본이 목록 밖 크기를 저장했고 해석 시 치수가 비었다. 해당 표본은 읽기와 재저장을 보장하고 같은 값을 새로 입력하는 경우는 닫힌 목록에서 거절한다.

### 3.7 기본값과 작성 의도

**Phase 2의 근거**. 원본이 직접 받는 70종 272쌍 중 18종 62쌍은 원본 기본값을 변경하면 Properties만 새 값을 읽고, 인스턴스에 같은 값을 명시해야 Canvas·DOM 소비 기록이 바뀌었다. 루트 template에 리터럴이 있던 35쌍과 해당 키가 없던 27쌍이다. [Button 원본](../../../packages/shared/src/catalog/document/generated/reusableOriginLibrary.ts#L5254)의 `isDisabled`는 원본을 true로 바꿔도 서버 렌더링한 버튼에 `disabled`가 없었다. 62쌍 전체의 최종 화면과 동작을 검증한 것은 아니다.

같은 62쌍을 원본 변경 뒤 [팔레트 삽입 명령](../../../apps/builder/src/builder/catalogRuntime/paletteInsert.ts#L247)으로 다시 생성하고 JSON으로 저장해 새 workspace에서 열었다. 기존 인스턴스는 62쌍 모두 불일치가 남았다. 새 인스턴스는 49쌍에서 편집값과 소비 기록이 달랐고, 13쌍은 생성 기본값이 명시값으로 저장돼 세 곳 모두 이전 값을 읽었다. 두 집계는 같은 표본을 서로 다른 축으로 나눈 결과다.

새 배치의 결과를 기준으로 62쌍을 다시 나눴다. 각 행은 원본을 바꾼 뒤 팔레트에 별도 초기값을 주지 않고 배치한 경우다. 직접 지정한 값은 별도로 대조한다.

| 유형           | 새 인스턴스도 상속 결과 불일치 (49)                                                                          | 배치하면서 이전 값을 명시 (13)                        |
| -------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| ActionBar      | selectedItemCount, isEmphasized                                                                              | —                                                     |
| ActionButton   | staticColor, isPending, isDisabled, isQuiet                                                                  | size                                                  |
| AssetCard      | variant                                                                                                      | —                                                     |
| Button         | staticColor                                                                                                  | variant, size, fillStyle, type, isPending, isDisabled |
| Card           | density                                                                                                      | variant, size                                         |
| CollectionCard | variant, size, density                                                                                       | —                                                     |
| ColorPicker    | sharesColor                                                                                                  | —                                                     |
| InlineAlert    | fillStyle                                                                                                    | —                                                     |
| LabeledValue   | value, formatOptions, labelPosition, labelAlign                                                              | —                                                     |
| LinkButton     | variant, size, staticColor, href, target, rel, isDisabled, fillStyle                                         | —                                                     |
| OtpInput       | name, value                                                                                                  | —                                                     |
| Pagination     | controls, showRowsPerPage, pageRange                                                                         | —                                                     |
| ProductCard    | variant                                                                                                      | —                                                     |
| SelectBoxGroup | defaultSelectedKeys, disabledKeys, autoFocus, orientation, selectionMode, isDisabled, disallowEmptySelection | —                                                     |
| ToggleButton   | staticColor                                                                                                  | size, isEmphasized, isQuiet, isDisabled               |
| TokenField     | mentionSuggestions, tagSuggestions                                                                           | —                                                     |
| Tooltip        | placement, offset, crossOffset, shouldFlip, containerPadding                                                 | —                                                     |
| UserCard       | variant, size                                                                                                | —                                                     |

**해석 기준**. [편집값의 출처](../../../packages/shared/src/catalog/resolution/fieldSource.ts#L813)와 [template 해석](../../../packages/shared/src/catalog/resolution/resolver.ts#L6095)이 같은 대상 주소에서 값과 출처를 함께 결정하도록 한다. 작성값의 출처를 고를 때는 인스턴스의 명시가 우선한다. 부모 제약을 적용한 최종 동작은 §5.3에서 별도로 판정한다. 생략한 키는 해당 원본의 프로젝트 재정의를 반영한다. 재정의가 없으면 기존 template과 정의의 기본 해석을 보존한다. 루트에 전달할 키, 자식에 바인딩할 키와 변환할 키를 구분하고 같은 이름의 자식 속성을 일괄 덮어쓰지 않는다.

**생성 안내의 별도 대조군 (m3)**. [생성 계약](../../../apps/builder/src/builder/catalogRuntime/creationContract.ts#L94)이 정의의 기본값이나 primitive의 선언값을 반환하고 [AI 설명](../../../apps/builder/src/services/ai/catalog/componentCatalog.ts#L61)이 이를 노출한다. 원본이 직접 받는 272쌍과 그 밖의 1,061쌍을 합쳐 공개 1,333쌍을 검사한다. 아래 7종 9쌍은 모두 1,061쌍에 속한다. 빈 props로 AI 호스트에서 만들면 노드에 별도 작성값이 없고, 편집값과 Canvas·DOM 기록이 오른쪽 값과 일치했다.

| 생성 속성                                                      | 기존 안내  | 생략 배치에서 유지할 값 |
| -------------------------------------------------------------- | ---------- | ----------------------- |
| ProgressCircle.value                                           | 0          | 75                      |
| ListBox.selectionMode                                          | none       | single                  |
| TagGroup.selectionMode                                         | none       | multiple                |
| GridList.layout                                                | grid       | stack                   |
| StatusLight.variant                                            | neutral    | positive                |
| ImageCropper.showPreview                                       | false      | true                    |
| Chart.showTooltip · Chart.showLegend · Chart.isAnimationActive | 각각 false | 각각 true               |

동일한 원본·루트 template·부모·로캘·배치 조건에서 팔레트와 AI의 빈 입력을 해석하고 안내값·배치 후 Properties·실제 수신값과 비교한다. 프로젝트를 모르는 정적 조회는 기준 원본과 조건을 표시한다. 문맥 없이는 결정할 수 없는 값은 조건과 미확정 사유를 제공한다. 0·false·빈 문자열을 누락으로 간주하지 않는다. 안내를 고치기 위해 정상 배치값을 바꾸거나 자동으로 명시값을 쓰지 않는다.

**사용자 결정 10**. [ADR-228](../completed/228-palette-wide-reusable-origins.md#L150)은 `chartType` 등 예외를 제외하고 원본과 같은 생성값을 상속으로 취급한다. [현재 생성](../../../apps/builder/src/builder/catalogRuntime/paletteInsert.ts#L84)과 [Properties 편집](../../../apps/builder/src/builder/catalogRuntime/editContract.ts#L442)도 값 비교로 명시를 생략하거나 제거한다. 이 정책을 아래와 같이 바꿀지 Phase 2 전에 결정한다.

| 작성 의도      | 권장 처리                                                                                        | 원본을 다시 바꾼 뒤       |
| -------------- | ------------------------------------------------------------------------------------------------ | ------------------------- |
| 생성 시 생략   | 상속할 키에 팔레트의 정적 기본값을 쓰지 않는다. 선택한 생성 변형과 필수 초기값은 별도로 보존한다 | 새 원본값을 따른다        |
| 편집 시 미변경 | 병합된 전체 props에서 사용자 입력을 추정하지 않고 대상의 기존 쓰기를 유지한다                    | 기존 소유 관계를 유지한다 |
| 값 명시        | 현재값·상속값과 같아도 기존 `set`으로 기록한다. 같은 명시값이 이미 있으면 쓰지 않는다            | 명시값을 유지한다         |
| 초기화         | 해당 주소의 명시값만 `remove`한다. 빈 링크를 뜻하는 `href=""`는 명시값이다                       | 새 원본값을 따른다        |

다중 편집은 대상별 상속값과 명시 여부를 각각 읽고 변경분만 한 명령으로 적용한다. 한 대상이라도 허용되지 않으면 전체를 취소한다. 기존 문서의 생략값을 소급해 명시하거나 이미 저장된 생성값을 추정해 삭제하지 않는다. 현행 문서의 쓰기 형식으로 의도를 보존할 수 없으면 이 전환을 멈추고 HC2의 버전 결정을 먼저 거친다.

**검증**. 62쌍의 기존·신규 인스턴스에서 원본 변경, 명시, 초기화, Undo/Redo, 저장·재개방을 거쳐 편집값과 실제 수신 부품의 값을 대조한다. 결정 10의 권장안을 채택하면 Button의 `label="Button"`을 AI 생성·Properties·직접 명령으로 명시한 뒤 원본을 바꾸면 명시한 문구는 남고 생략·초기화한 대상만 바뀌어야 한다. 서로 다른 상속값과 명시값을 섞은 다중 선택도 같은 기준으로 검사한다. 권장안을 채택하지 않으면 변경할 수 있는 명시·초기화 동작과 검증 예시를 다시 확정하기 전까지 G10을 닫지 않는다. 기존 오동작의 수정은 G7에 승인한 차이로 남긴다. ColorPicker/Shared의 재정의 판독 중 삭제는 Phase 1에서 따로 검증한다.

### 3.8 이벤트와 변수 값의 계약

**Phase 5에서 판독할 이름, 실행 인자, 변수에 쓸 값을 구분한다.** [ADR-280](../completed/280-interactions-rac-surface-registry-controlled-runtime.md#L29)의 기존 트리거·`!event.<arg>`·`!item` 참조와 [ADR-308](../completed/308-group-owned-selection-item-ids.md)의 항목 ID·선택 범위를 유지한다. 실행 라이브러리의 콜백이 사라져도 이미 지원한 트리거와 액션 ID로 문서를 열 수 있어야 한다.

**변환 순서**

1. **판독과 편집**. 기존 [실행 어휘](../../../packages/shared/src/catalog/document/executionVocabulary.ts#L49)에서 판독용 이름과 별칭을 보존한다. 신규 작성은 컴포넌트·트리거·선택 모드·인자별로 의미와 가능한 값의 형을 조회한다. [패널의 인자명별 고정 타입](../../../apps/builder/src/builder/panels/interactions/valueOptions.ts#L52)을 이 조회로 대체하고 AI와 공유한다.
2. **실행**. B가 [실제 콜백 인자](../../../packages/shared/src/interactions/bindings.ts#L164)를 받아 공통 의미에 대응시킨다. 기존 웹 전용 하위 경로는 원래 인자에서 먼저 읽는다. 모든 `keys`를 배열로 바꾸거나 원본 이벤트·파일 객체를 문서에 저장하지 않는다.
3. **변수 쓰기**. 선택의 의미를 구분하고 [참조 해석](../../../packages/shared/src/interactions/valueRef.ts#L197) 뒤 대상 [변수의 형](../../../packages/shared/src/state/runtimeState.ts#L141)과 허용된 변환을 확인한다. 단일 키를 배열에 쓰는 기존 규칙은 한 키를 원소 하나로, 선택 해제를 빈 배열로 변환한다. 단일 키 자체를 읽는 규칙은 그대로 둔다. 조건부로만 맞는 값은 신규 작성 시 변환이 명시된 경우에만 제공한다.

| 조사 표본                                         | 합성 입력에서 배열 변수 쓰기가 실패한 조건                             | 전환 후 확인                                                                                                                                                                                          |
| ------------------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tabs · ComboBox · SegmentedControl · Select (4건) | 단일 문자열 키                                                         | 키 자체와 배열 목적지의 결과를 나눠 검사한다. [Select의 옛 이벤트](../../../packages/shared/src/interactions/concepts/singleSelection.ts#L127)는 판독만 유지하고 신규 선택은 모드별 `onChange`를 쓴다 |
| ListBox (1건)                                     | 전체 선택 `"all"`                                                      | Set은 기존 키 배열로, [전체 선택](../../../packages/shared/src/catalog/document/selectionKeysValue.ts#L1)은 별도 의미로 유지한다. 배열만 받는 변수에 전체 선택을 임의로 펼치지 않는다                 |
| FileTrigger (1건)                                 | [FileList](../../../packages/shared/src/upload/intakeAdapters.tsx#L40) | 배열 목적지에만 파일 목록을 복사한다. 취소와 빈 목록, 세션의 파일 핸들과 저장 가능한 메타데이터를 구분한다                                                                                            |

**G12 · 조회와 관찰의 일치**

컴포넌트·선택 모드·트리거 또는 제어 속성으로 단일 키, 키 목록, 전체 선택, 해제를 먼저 구분한다. 이 구분을 규칙 참조와 [이벤트 관찰](../../../packages/shared/src/catalog/runtime/catalogPreviewInteractions.ts#L1541)·[제어값 변경](../../../packages/shared/src/catalog/runtime/catalogPreviewInteractions.ts#L1961)에 함께 적용한다.

- [항목 조회](../../../packages/shared/src/interactions/valueRef.ts#L164) 전에 단일 키 `"all"`은 조회용으로만 `["all"]`로 전달한다. 원본 키와 문서에 저장된 참조는 유지한다. `first → First`, `all → ALL`인 두 행에서 단일 선택의 `!item.keys.name`은 문자열과 한 키 Set 모두 `ALL`이다. [전체 행 조회](../../../packages/shared/src/catalog/runtime/catalogPreviewSession.ts#L1740)는 전체 선택을 지원하는 문맥의 표식에만 허용한다.
- [관찰 변수의 형](../../../packages/shared/src/state/implicitState.ts#L64)은 선택 모드와 일치해야 한다. ListBox의 전체 선택은 `selectionKeys`로 보존하고 Select 다중 선택의 `["a","b"]`와 `["a,b"]`는 서로 다른 배열로 유지한다. 문자열 결합이나 현재 페이지 행으로의 축소를 금지한다.
- 명시적 규칙 없이도 사용자 선택·제어값 변경·초기화로 같은 결과를 얻어야 한다. 동일 전환을 두 번 기록하지 않고 규칙이 읽기 전에 관찰값을 확정한다. 기존 목적지의 형으로 표현할 수 없으면 키나 형의 자동 변경 없이 이전 값을 보존하고 진단한다. 낡은 값을 새 선택으로 읽는 후속 규칙은 차단한다.

**G12 · 외부 효과와 재개방**. 다음 두 검사는 사용자 문서의 JSON 왕복과 구분한다.

- [endpoint 호출](../../../packages/shared/src/interactions/dispatcher.ts#L847) 전에 필수 참조를 해석한다. `!event.formData` 생성 실패와 `!event.value.target.tagName` 누락은 의도적으로 생략한 본문·선택 해제와 구분한다. 실패 시 규칙과 참조 경로를 알리고 해당 호출 및 같은 실행열의 후속 액션은 모두 0회여야 한다. 정상 대조군에서는 본문과 실행 순서까지 확인한다.
- [프로젝트 변수의 실행값 저장](../../../packages/shared/src/state/runtimeState.ts#L292)은 `persist=true`일 때 새 세션에서 다시 읽어 비교한다. 세션 전용 File 핸들과 CalendarDate 객체를 그대로 JSON에 넣지 않는다. 저장 계약이 허용하는 파일 메타데이터와 날짜의 ISO 값은 복원 후에도 의미가 같아야 한다. 객체가 필요한데 복원 방법이 없으면 쓰기 전에 거절하고 기존 실행값과 저장값을 유지한다.

모의 endpoint와 jsdom File 배열에서 확인한 반례는 실제 전송이나 프로젝트 문서 손상을 뜻하지 않는다. 미진단 실패, 중복 효과, `[{}]` 복원 또는 날짜 의미 손실이 하나라도 있으면 전환을 중단한다. 최소 복귀판의 판독기를 유지한 채 실행 연결을 복구하고 같은 원본과 기존 저장값으로 G7·G8·G12를 다시 확인한다.

실패 대조군은 다음과 같다. 단일 키 `"all"`에서 First가 반환됐고, 전체 선택 뒤 ListBox의 관찰 변수는 이전 배열에 머물렀으며 Select의 두 다중 선택은 모두 `"a,b"`가 됐다. 필수 경로가 빠진 두 입력은 각각 모의 요청을 `undefined`로 1회 호출하고 다음 쓰기도 실행했다. 영속 변수에서는 jsdom File 배열이 `[{}]`로 복원됐고 날짜 객체의 클래스가 사라졌다. 이름과 크기만 담은 파일 메타데이터 및 date 변수의 ISO 문자열은 보존됐다.

**검증 범위와 한계**

6건은 기존 규칙 실행기에 합성 입력과 jsdom의 FileList를 전달한 결과다. 브라우저에서 6개 콜백이 모두 발생했다는 근거로 쓰지 않는다. 기존 실패를 고치는 경우 G7에 수정 전후 결과와 승인 근거를 남긴다.

- **G7**. 동일 문서를 열고 Preview와 Publish에서 입력 → 트리거 → 참조 해석 → 액션 횟수 → 최종 변수의 형과 값까지 비교한다. 날짜는 date 변수의 ISO 문자열과 object 변수의 기존 웹 객체 사용을 별도로 검사한다. 저장한 참조 문자열도 재로드 후 같아야 한다.
- **G8**. `!event.value.target.tagName`처럼 웹 객체가 필요한 참조는 웹 전용으로 분류한다. 대상이 필수 경로를 제공하지 못하면 해당 출력 전에 규칙 주소·참조·사유를 진단한다. 실행 중 인자 누락이나 변환 불가도 빈 문자열 성공으로 처리하지 않고 해당 쓰기·호출과 후속 액션을 중단해 변수를 유지한다. 명시된 선택 해제와 경로 누락은 다른 입력이다.

### 3.9 정의·상태 주체·슬롯의 소유권

**Phase 3의 입력과 출력**. 현재 [정의 생성기](../../../packages/shared/src/catalog/document/codeCatalogLibrary.ts#L285)는 실행 식별자까지 검사한다. 문서에서 읽을 정의는 기존 등록과 template에서 유형·부품 주소·역할·허용 자식·상태 제공자·슬롯 수신 관계를 먼저 확정한다. 코드 카탈로그와 프로젝트 디자인 시스템이 같은 결과를 사용한다. 별도의 201종 사본을 만들지 않는다. 렌더러·RAC export·Skia primitive의 존재와 타입은 B의 실행 적합성 검사로 옮긴다. 등록 오류는 해당 구현체의 빌드·출력을 막되 정상 문서의 정의를 제거하지 않는다.

1. **상태와 상속**. [상태 주체 탐색](../../../packages/shared/src/catalog/document/stateOwnerRefs.ts#L44)은 현재 문서 상태 키 18개와 승인한 제공자 관계로 판단한다. 설치본에서 추출한 71종 266쌍은 변환 전후의 대조 자료다. [Provider 기반 상속](../../../packages/shared/src/catalog/runtime/providerContexts.ts#L50)의 수신자 34종과 Meter·ProgressBar의 파생값도 같은 원칙을 적용한다. 실제로 참조가 끊기는 이동은 계속 거절한다.
2. **슬롯과 구조**. [슬롯 계약](../../../packages/shared/src/catalog/racSlotContract.ts#L2)의 수신 69종, 제공 41종과 [필수 부품](../../../packages/shared/src/catalog/nesting/requiredParts.ts#L13)의 주체 38종을 기준으로 정의·template·편집·이동·삭제·실행의 수신 주소를 맞춘다. 설치본의 슬롯 추출 결과는 차이 검출에 쓴다. 제공자 이름이 바뀌어도 기존 슬롯과 자식의 연결은 남아야 한다.
3. **중첩**. [현재 중첩 검사](../../../packages/shared/src/catalog/nesting/nestingRules.ts#L352)의 214종 × 214종 직계 조합 45,796개에서 첫 거절은 RAC 조립 27,504개, HTML 5,601개, Pen 구조 428개였고 12,263개가 허용됐다. 공통 구조와 웹 출력 제약을 각 근거와 함께 판정한다. 웹 편집은 두 제약을 모두 지킨다. 공통 판독에 설치본의 수신자 목록을 사용하지 않는다. 실제 조상·슬롯·인스턴스 문맥과 필수 자식 제거 반례를 별도로 검사한다.

**Phase 4와의 경계**. Phase 3에서 논리 주소와 소유권을 고정한다. 실행 이름을 역으로 읽는 [부품 규칙 생성](../../../packages/shared/src/catalog/document/rulePartRules.ts#L934)은 우선 승인한 역할을 입력으로 받고, Phase 4에서 [배치](../../../packages/shared/src/catalog/document/manualBoxRules.ts)·[글꼴](../../../packages/shared/src/catalog/resolvers/resolveDelegatedChildFontSize.ts)·[칠](../../../packages/shared/src/catalog/runtime/rulePaint.ts)·[도형](../../../apps/builder/src/builder/catalogRuntime/ruleShapes.ts)까지 공통 조건을 소비하게 한다. 생성 CSS와 DOM 선택자를 바꿔도 의미상 주소·순서·조건·치수·칠이 같아야 한다. 웹 연결이 사라진 경우에는 별도의 실행 오류가 있어야 한다.

**G2의 직접 소비 검사 (m5)**. 같은 테마·같은 DOM 표기에서 구조를 분리할 때는 시트 바이트 비교를 유지한다. 표기 자체를 바꾸는 모의시험에서는 실행 DOM과 CSS를 함께 바꾸고, 중립 계약에 물리 선택자가 남지 않았는지와 대상별 최종 결과가 같은지를 본다. 실제 신호만 끊는 실패 주입에서는 누락을 검출해야 한다.

- **Badge**. `data-dot` 표기만 바꾼 실험에서 정의 411개의 `partRules`와 template 1,380개가 같아도 M 점의 10×10이 너비 `fit-content`·최소 높이 32로 바뀌었다. [조건부 배치](../../../packages/shared/src/catalog/document/manualBoxRules.ts#L1229) → [정의 생성](../../../packages/shared/src/catalog/document/ruleDefinition.ts#L946) → [해석](../../../packages/shared/src/catalog/resolution/resolver.ts#L3324)에서 `conditionalRules`의 조건·순서·값과 S/M/L 점·일반형의 최종 너비·높이·최솟값·여백을 대조한다.
- **ListBox**. 설명 선택자만 바꿔도 정의와 template 전량이 같은 상태에서 독립 목록의 비활성 설명 색 조회가 `disabled-content`에서 `neutral-subdued`로 달라졌다. [직접 조회](../../../packages/shared/src/catalog/runtime/presence.ts#L6412)와 [최종 소비](../../../packages/shared/src/catalog/runtime/compositionRoot.ts#L6527)를 따라 독립 목록·팝오버 × 선택·비선택 × 활성·비활성의 토큰과 해석색, Canvas·Preview·Publish의 실제 칠을 비교한다. 위 관찰은 토큰 조회까지다.
- Phase 0에서 선택자·슬롯·데이터 속성을 직접 읽는 경로와 그 소비자를 목록화한다. 경로마다 입력·기대값·측정 위치를 남기고 `partRules` 밖의 검사 누락도 실패로 판정한다.

## 4. 상태

### 4.1 상태 표

한 줄이 한 상태다. A 층에 둔다. DOM 조건(`DOM_CONDITIONS`)은 B에서 상태 키와 부품 역할을 받아 생성한다.

```ts
type StateKey =
  | "hovered"
  | "pressed"
  | "focusVisible"
  | "focused"
  | "focusWithin"
  | "selected"
  | "indeterminate"
  | "disabled"
  | "invalid"
  | "readOnly"
  | "expanded"
  | "open"
  | "current"
  | "pending"
  | "dragging";

interface StateSpec {
  key: StateKey;
  /** D3 조건 트리의 키 (`CONDITIONS`). 없으면 규칙이 이 상태를 읽지 않는다. */
  condition?: string;
  /** Canvas 가 값을 얻는 곳. */
  source: "interaction" | "prop" | "derived";
  /** 이 상태가 켜져 있으면 적용하지 않는 상태 (비활성이면 hover · pressed 를 뺀다). */
  blockedBy?: readonly StateKey[];
}

/** 작성 상태값 (`StateRules`) 의 행. 순서가 우선순위다 — 뒤가 이긴다. */
const AUTHORED_STATE_ROWS = [
  { name: "hover", when: ["hovered"] },
  { name: "focusVisible", when: ["focusVisible"] },
  { name: "pressed", when: ["pressed"] },
  { name: "selected", when: ["selected"] },
  { name: "selectedHover", when: ["selected", "hovered"] },
  { name: "selectedPressed", when: ["selected", "pressed"] },
  { name: "disabled", when: ["disabled"] },
] as const satisfies readonly { name: StateName; when: readonly StateKey[] }[];
```

- **DOM**은 A의 상태 행과 B의 부품별 신호·대상 연결을 조합해 선택자를 만든다. 같은 설치본과 동일한 DOM 표기에서 분리 전후의 시트는 바이트로 같아야 한다 (G2).
- **Canvas** 는 유효 상태 집합으로 `when` 을 평가해 맞는 행의 값을 행 순서로 겹친다.
- 같은 모양이 ADR-297 에 있다. 조건 트리 하나를 `evaluateConditionTree` 와 `compileConditionTree` 가 같은 순회로 읽는다.
- `StateName`은 행 이름에서 파생하고 `DisplayStateName`은 기존 저장 형식을 유지한다. D3 조건 어휘와 `condition`을 대조한다. B에서 `binding.rac.states`와 실제 수신 부품의 render props 및 DOM을 확인한다.

### 4.2 유효 상태

Canvas 가 한 record 를 그릴 때 쓰는 상태의 집합이다. 저장하지 않는다.

```ts
type EffectiveState = ReadonlySet<StateKey>;

/** 뒤의 것이 같은 키를 덮는다. */
function effectiveStateOf(record, context): EffectiveState {
  // 1. 해석된 prop — isSelected · isDisabled · isInvalid · isReadOnly · isExpanded · isPending …
  // 2. 부모에서 파생한 값 — derivedProps (§5)
  // 3. displayState — 저장된 표본 상태 (Library 의 상태 칸)
  // 4. 세션의 미리보기 — 편집자가 고른 상태 (§6.2)
}
```

| 출처            | 예                           | 저장             | 지금                                            |
| --------------- | ---------------------------- | ---------------- | ----------------------------------------------- |
| 해석된 prop     | `isSelected: true`           | 문서 (prop 으로) | D3 조건에는 닿는다. 작성 상태값에는 닿지 않는다 |
| 부모에서 파생   | 비활성 필드의 버튼           | 저장하지 않는다  | 일부 (`presence.ts`)                            |
| `displayState`  | Library 의 `Button/Hover` 칸 | 문서 (표본 정의) | 이름 하나로 닿는다                              |
| 세션의 미리보기 | 편집자가 고른 Hover          | 저장하지 않는다  | 없다                                            |

- 상호작용 상태 (hovered · pressed · focusVisible · focused · focusWithin · dragging) 는 Canvas 에서 스스로 켜지지 않는다. `displayState` 나 미리보기로만 켜진다.
- `rulePaint.ts` 의 조건 입력은 이름 비교 대신 집합에서 읽는다 (`isHovered: state.has("hovered")`).
- `ruleShapes.ts` 의 `stateVisual[state]` 는 「맞는 행을 순서대로 겹친 값」 으로 바뀐다.
- Preview 와 Publish 는 바뀌지 않는다. RAC 가 실제 상태를 `data-*` 로 알리고 시트가 맞는다.

### 4.3 값이 정해지는 순서

부품의 한 필드 값은 아래 순서로 정해진다. 뒤가 이긴다.

1. **활성 한 벌의 규칙.** 크기 · 변형 축의 기본값과 조건 트리. 상태끼리의 순서는 트리의 키 순서다 (ADR-297).
2. **작성한 기본값.** 부품 정의 → 부모가 주는 배치 → 프로젝트의 원본 재정의 → template 자리의 값 → 인스턴스가 쓴 값 ([ADR-253](../completed/253-base-ui-origin-reuse.md#L157)). 반응형 구간의 값은 이 층에서 겹친다 (데스크톱이 바탕).
3. **작성한 상태값.** 유효 상태에 맞는 행마다 2번과 같은 범위 순서로 먼저 합친다. 그다음 행 순서로 필드마다 겹친다.

- 1 → 2 → 3 의 순서는 지금 DOM 과 같다. 작성한 기본값은 inline style 이라 규칙의 상태 칠을 이기고, 작성한 상태값은 `!important` 시트라 inline style 을 이긴다 ([ADR-297](../completed/297-rule-state-condition-tree-single-priority.md#L135)).
- 필드마다 따로 정한다. 색 · 배경 · 테두리 · 불투명도 · 변형 · 글자 · 배치 값 어느 것도 섞지 않고 바꾼다. 상태 A 가 글자색을, 상태 B 가 배경색을 쓰면 둘 다 산다.
- 반응형 구간마다 상태값을 두지 않는다. `NodeResponsiveLayer` 에는 `stateRules` 가 없다. 상태값은 모든 구간에 같이 적용된다.
- 조합을 미리 만들지 않는다. 평가는 행 7개 × 쓴 필드 수다.

**사용자 결정 4.** 3번에서 범위와 행 가운데 무엇을 먼저 합치는가.

| 안                        | 규칙                                          | 기존 문서의 Preview |
| ------------------------- | --------------------------------------------- | ------------------- |
| 행 먼저 (권장 — 지금 DOM) | 행마다 범위를 합치고 행 순서로 겹친다         | 그대로              |
| 범위 먼저                 | 범위마다 행을 겹치고 인스턴스가 원본을 이긴다 | 바뀔 수 있다        |

### 4.4 ToggleButton 으로 본 예

원본에 `selected.color = #aa0000`, 인스턴스에 `hover.color = #0000bb` · `hover.backgroundColor = #654321` 을 썼다. 인스턴스의 prop 은 `isSelected: true` 다.

| 유효 상태               | 맞는 행                                  | 글자색                                 | 배경색    |
| ----------------------- | ---------------------------------------- | -------------------------------------- | --------- |
| `{selected}`            | selected                                 | `#aa0000`                              | 규칙의 값 |
| `{hovered}` (선택 해제) | hover                                    | `#0000bb`                              | `#654321` |
| `{selected, hovered}`   | hover · selected · selectedHover (빈 행) | `#aa0000` (뒤 행인 selected 가 이긴다) | `#654321` |

- 지금 시트의 규칙 순서로는 셋째 줄이 이 값이 된다. 실제 DOM 은 그리지 않는다 — 홀로 놓은 ToggleButton 에는 상태 표시가 붙지 않는다 (§2.3 · §15.3). Phase 4 는 Canvas 와 함께 이 전달도 고친다. 지금 Canvas 는 `selectedHover` 이름으로 풀어 두 값을 모두 잃는다. 첫째 줄도 지금 Canvas 는 잃는다 (§2.3).
- 「범위 먼저」 를 고르면 셋째 줄의 글자색이 `#0000bb` 가 된다.
- `{selected, disabled}` 는 disabled 행이 마지막이라 그 값이 이긴다. `{disabled, hovered}` 는 hover 행이 비활성에서 빠진다.

### 4.5 지우면 돌아오는 조건

- 상태값을 지우면 (`WriteValue` 의 `remove`) 그 필드는 앞 행 → 작성한 기본값 → 규칙의 순서로 돌아온다. 쓴 적 없는 상태와 결과가 같아야 한다 (§11 의 I3).
- 상속값과 같은 값을 일부러 쓴 것은 지울 때까지 남는다. 원본이 나중에 바뀌어도 그 인스턴스는 쓴 값을 지킨다.
- 미리보기를 끄면 문서의 prop 이 그대로 남는다. Disabled 를 미리 보다 꺼도 `isDisabled` 는 쓰이지 않는다.
- 되돌리기 한 번은 상태값 쓰기 하나를 되돌린다.

### 4.6 상태별 정의

| 상태                 | 값을 내는 곳 (실행)                  | Canvas 가 값을 얻는 곳                             | 값 쓰기 (지금 형식)           | 부모 · 자식                                                     |
| -------------------- | ------------------------------------ | -------------------------------------------------- | ----------------------------- | --------------------------------------------------------------- |
| 기본                 | —                                    | 규칙과 작성한 기본값                               | 기본 외형                     | —                                                               |
| hovered              | RAC `data-hovered` · `:hover`        | 표본 · 미리보기                                    | `hover` · `selectedHover`     | 부모로 오르지 않는다                                            |
| pressed              | RAC `data-pressed` · `:active`       | 표본 · 미리보기                                    | `pressed` · `selectedPressed` | 오르지 않는다                                                   |
| focusVisible         | RAC `data-focus-visible`             | 표본 · 미리보기                                    | `focusVisible`                | 실제 포커스를 받는 부품에 둔다 (Slider 는 손잡이)               |
| focused              | RAC `data-focused`                   | 미리보기 (규칙이 읽는 부품만)                      | 없다                          | —                                                               |
| focusWithin          | RAC `data-focus-within`              | 자식의 포커스 미리보기에서 조상에 켠다             | 없다                          | 자식에서 파생                                                   |
| disabled             | RAC `data-disabled` · `:disabled`    | prop, 부모에서 파생                                | `disabled`                    | Form · 그룹 · 필드에서 자식 컨트롤로 내려간다                   |
| selected             | RAC `data-selected`                  | prop, 그룹의 값에서 파생 (ADR-308)                 | `selected`                    | 그룹이 값을 갖고 항목은 파생한다                                |
| indeterminate        | RAC `data-indeterminate`             | prop (Canvas 는 선택으로 그린다)                   | 없다                          | —                                                               |
| invalid              | RAC `data-invalid`                   | 작성한 `isInvalid`. 실행 중 검증 결과는 아니다     | 없다 (사용자 결정 6)          | 필드에서 입력칸 · 오류 부품으로                                 |
| readOnly             | RAC `data-readonly`                  | prop                                               | 없다 (사용자 결정 6)          | 필드의 버튼은 비활성으로 파생한다. 모든 자식에 주지 않는다      |
| required             | RAC `data-required`                  | prop                                               | 없다                          | 라벨의 필수 표시는 디자인 속성 (`necessityIndicator`) 이 정한다 |
| expanded · open      | RAC 의 열림 상태                     | prop · 표본 (`collapsed` · `open`) · 오버레이 세션 | 없다                          | 패널 · 팝오버의 표시 조건 (`presence.ts`)                       |
| current              | RAC `data-current`                   | prop · 경로에서 파생                               | 없다                          | 닫힌 조상으로 오른다 (SideNav)                                  |
| pending · loading    | prop                                 | prop                                               | 없다                          | 진행 표시 부품의 표시 조건                                      |
| dragging · 드롭 대상 | RAC 의 끌기 상태                     | 그리지 않는다                                      | 없다                          | —                                                               |
| 들어옴 · 나감        | RAC `data-entering` · `data-exiting` | 그리지 않는다 (Canvas 는 정지한 문서다)            | 없다                          | —                                                               |

- 모든 컴포넌트가 이 상태를 다 갖지 않는다. 부품마다 수신 부품의 render props 에 있는 상태만 나온다.
- 「독립된 모양이 필요한가」 는 부품마다 다르다. 규칙이 그 상태를 읽고 Canvas 가 읽는 경로가 등록돼 있을 때만 `designable` 이다 (`designSystem/stateConsumers.ts`).
- 부품 선택자에 건 선언 (Slider 손잡이의 포커스 링 같은 것) 은 Canvas 가 읽는 경로를 함께 등록한다. 부품 자신의 규칙에 두는 쪽을 먼저 검토한다.

## 5. 자식 상태 파생

### 5.1 규칙

- 부모·자식의 해석값, 실제 작성 여부와 부품 역할로 표시 상태를 결정한다. 파생 결과는 `derivedProps`에 두고 원본과 자식 노드의 작성값을 덮어쓰지 않는다.
- 웹에서는 해당 수신 부품과 래퍼의 기존 규칙을 따른다. 자식의 생략값에 기본 false를 강제로 넣거나 Canvas 미리보기 값을 전달하지 않는다.
- 파생 규칙은 표로 적는다. 한 줄마다 대조군이 있다.

```ts
interface PartStateDerivation {
  owner: string; // "NumberField"
  part: string; // 부품의 역할 — "increment"
  state: StateKey; // "disabled"
  /** 부품의 실제 작성 여부를 포함해 판정한다. 앱의 이벤트를 호출하지 않는다. */
  when: (owner: ResolvedOwner, child: ResolvedPart) => boolean;
}
```

예를 들어 `NumberField / increment / disabled`를 검사하는 DOM 시험은 B에서 실제 증가 버튼을 찾아 `button[slot="increment"]:disabled` 여부를 확인한다. 파생 표에는 시험용 선택자도 저장하지 않는다.

### 5.2 NumberField

| 부품      | 비활성 조건                                                                    |
| --------- | ------------------------------------------------------------------------------ |
| 증가 버튼 | 필드가 비활성 또는 읽기 전용, 또는 값에서 한 단계 올린 수가 최댓값을 넘는다    |
| 감소 버튼 | 필드가 비활성 또는 읽기 전용, 또는 값에서 한 단계 내린 수가 최솟값에 못 미친다 |

조건은 설치된 `react-stately` 의 `canIncrement` · `canDecrement` 와 같은 결과를 내야 한다 (§2.3). 식을 옮겨 적지 않고 경우 표로 RAC 의 DOM 과 견준다.

| 입력 (최소 0 · 최대 100 · 간격 1)      | 감소            | 증가            |
| -------------------------------------- | --------------- | --------------- |
| 값 0                                   | 비활성          | 활성            |
| 값 50                                  | 활성            | 활성            |
| 값 100                                 | 활성            | 비활성          |
| 값 없음                                | 활성            | 활성            |
| 값 50 · 읽기 전용                      | 비활성          | 비활성          |
| 값 50 · 비활성                         | 비활성          | 비활성          |
| 값 50 에서 최대를 50 으로 바꾼다       | 활성            | 비활성          |
| 위에서 최대를 지운다                   | 활성            | 활성            |
| 최소 · 최대 없음                       | 활성            | 활성            |
| 값 99.5 · 간격 1 (간격에 맞지 않는 값) | RAC 결과와 같다 | RAC 결과와 같다 |

값 · 범위를 바꾸거나 지울 때마다 다시 계산한다. 내보낸 JSON 의 버튼 노드는 바뀌지 않는다.

### 5.3 같은 원리를 적용할 조합

Phase 4에서 각 행을 RAC의 실제 결과로 확인한다. 「확인」 은 조사에서 Preview 로 본 것이다.

| 부모                                 | 부품과 파생                                                                                       | 지금                                      |
| ------------------------------------ | ------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| ComboBox                             | 여는 버튼: 비활성 · 읽기 전용에서 비활성 (확인)                                                   | 비활성만 파생한다                         |
| DatePicker · DateRangePicker         | 달력 버튼: 비활성 · 읽기 전용에서 비활성 (확인). 달력 안의 이동 버튼은 별도 경로다                | 비활성만 파생한다                         |
| Select                               | 여는 버튼: 비활성. 열림은 팝오버의 표시 조건                                                      | 있다                                      |
| Group (일반)                         | `isInvalid` · `isReadOnly` 를 RAC prop 으로 넘긴다. Canvas 는 그룹의 값을 읽는다                  | DOM 에서 값이 사라진다                    |
| Group (필드 안)                      | 필드의 상태가 그룹에 오는 길을 일반 그룹과 따로 확인한다                                          | 확인하지 않았다                           |
| Slider · RangeSlider                 | 손잡이: 비활성. 포커스 링은 손잡이마다 (RangeSlider 는 둘을 따로 미리 본다)                       | DOM 은 고쳤다. Canvas 는 링을 읽지 않는다 |
| CheckboxGroup · RadioGroup           | 항목: 그룹의 값에서 선택, 그룹의 비활성 · 읽기 전용 · 오류                                        | 선택과 비활성은 있다                      |
| ToggleButtonGroup · SegmentedControl | 항목: 그룹의 선택 키에서 선택, 그룹의 비활성                                                      | 있다                                      |
| Tabs                                 | 탭: 선택 키에서 선택. 방향은 배치 (D3) 와 키 이동 (RAC) 에 함께 닿는다. 키 이동은 파생하지 않는다 | 있다                                      |
| ButtonGroup                          | Button·LinkButton은 부모가 비활성이면 자식이 false를 명시해도 비활성이다                          | 부모의 true가 우선                        |
| ActionButtonGroup · Toolbar          | ActionButton에 false를 명시하면 활성이다. 생략하면 가장 가까운 해당 그룹을 따른다                 | 자식의 명시 false를 존중                  |
| Form                                 | 필드: 폼의 비활성 · 필수                                                                          | 있다                                      |

**비활성 판정 (h2)**. [Canvas 파생](../../../packages/shared/src/catalog/runtime/presence.ts#L3653)과 [웹 버튼](../../../packages/shared/src/catalog/runtime/dom/bindings.button.ts#L84)의 현행 동작을 보존한다. 부모가 비활성일 때 자식 false를 명시하면 네 조합에서 위 표의 차이가 발생했다. 부모를 다시 활성화하면 네 조합 모두 활성으로 돌아왔다. 다른 비활성 원인이 없는 표본에서 다음 행렬을 고정한다.

| 부모와 자식                                          | 자식 생략 | 명시 true | 명시 false | 초기화 후 |
| ---------------------------------------------------- | --------- | --------- | ---------- | --------- |
| 비활성 ButtonGroup → Button 또는 LinkButton          | 비활성    | 비활성    | 비활성     | 비활성    |
| 비활성 ActionButtonGroup 또는 Toolbar → ActionButton | 비활성    | 비활성    | 활성       | 비활성    |
| 같은 네 조합에서 부모 활성                           | 활성      | 비활성    | 활성       | 활성      |

부모 활성 → 비활성 → 활성 순서와 역순을 검사한다. 자식 원본에 별도 설정이 있으면 초기화 시 그 출처부터 다시 해석한다. 중간 Frame과 중첩 그룹의 [가장 가까운 문맥](../../../packages/shared/src/catalog/runtime/presence.ts#L4401)도 대조한다. G3·G7에서 명시값의 저장·복원, Canvas 표시, SSR, Preview·Publish의 실제 키보드·포인터 조작과 링크 이동 여부를 따로 확인한다. 비활성일 때 액션과 이동은 0회다.

### 5.4 Canvas 가 계산하는 것의 경계

| 계산한다                                       | 계산하지 않는다                               |
| ---------------------------------------------- | --------------------------------------------- |
| 해석된 문서 값에서 정해지는 쉬는 상태          | 이벤트 처리 · 포커스 이동 · 목록의 키 탐색    |
| 부모의 비활성 · 읽기 전용 · 오류 · 필수의 전달 | 실행 중 검증 결과 (방문자가 입력한 값의 오류) |
| 값과 범위에서 나오는 끝 상태 (NumberField)     | 타이머 · 지연 · 전환 애니메이션               |
| 그룹의 값에서 나오는 항목의 선택               | 타이핑 검색 · 가상 스크롤의 포커스            |
| 열림 · 펼침의 초기값에서 나오는 부품의 표시    | 포인터와 키보드가 만드는 순간의 상태          |

- 파생 함수는 부모의 해석된 값과 구조만 읽는다. 시간과 입력 이벤트를 읽지 않는다.
- 설치본을 바꿀 때 G3과 G7·G8을 함께 실행한다. 기존 지원 규칙이 어긋나면 전환을 차단한다. 신규 후보의 미지원 표시는 기존 지원을 유지하는 경우에만 허용한다.

## 6. Library 상태 편집

### 6.1 흐름

```mermaid
sequenceDiagram
    participant U as 사용자
    participant L as Navigator · Library
    participant S as 세션 (저장 안 함)
    participant C as Canvas
    participant W as workspace.execute
    participant P as Preview
    U->>L: 컴포넌트를 열고 부품을 고른다
    L->>S: 선택한 부품의 주소
    S-->>U: 이 부품이 받는 상태만 보여 준다
    U->>S: 상태를 고른다 (Hover)
    S->>C: 미리보기 상태 — Canvas 만 다시 그린다
    Note over S,C: 문서 · History · 저장 · Preview 는 그대로
    U->>W: 그 상태의 배경색을 고친다
    W->>C: 쓴 항목 하나가 바뀐다
    W->>P: Preview delta
    U->>S: 상태 선택을 끈다
    S->>C: 문서 값으로 다시 그린다
```

1. **원본과 부품을 고른다.** Navigator → Components → Library 에서 컴포넌트를 열고 실제로 상태를 받는 부품을 고른다. Library 의 잠금과 해제 (ADR-282) 는 그대로다.
2. **상태를 고른다.** 그 부품의 `PartState` 만 보여 준다. 복합은 상태를 더 켜서 만든다 (선택을 켠 채 Hover).
3. **값을 쓴다.** 쓴 필드만 저장한다. 상속값과 쓴 값을 패널이 구분해 보여 준다. 지우면 상속으로 돌아온다.
4. **실제 동작과 견준다.** 같은 부품 · 같은 조건의 Canvas 와 Preview 를 본다.

### 6.2 세션과 저장의 구분

| 것                                | 자리                                                                 | 저장  |
| --------------------------------- | -------------------------------------------------------------------- | ----- |
| 고른 부품과 상태                  | 세션 (`catalogRuntime/session.ts` 옆)                                | 안 함 |
| Library 전체에 쓰는 상태값        | 프로젝트의 정의 재정의 (`setLibraryDefault` — `scope: "stateRules"`) | 함    |
| 한 인스턴스 · 한 부품에만 쓰는 값 | 그 노드나 부품 주소의 재정의 (`stateRules`)                          | 함    |
| 부모에서 파생한 자식 상태         | record 의 `derivedProps`                                             | 안 함 |

```ts
/** 세션의 상태 미리보기 — 문서에 쓰지 않는다. */
interface StatePreview {
  /** 미리 보는 부품의 record. */
  target: string;
  /** 문서 값 위에 겹칠 상태. 없는 키는 문서 값 그대로다. */
  states: Partial<Record<StateKey, boolean>>;
}
```

- 미리보기는 Canvas 의 구독자에게만 간다. `previewRecord` 가 이미 그런 길이다 (문서 · History · 저장 · DOM consumer 가 변하지 않는다).
- 칠만 달라지는 미리보기는 배치를 다시 계산하지 않는다. 상태값에 여백이나 글자 크기가 있으면 `previewRecord` 와 같은 길로 배치한다.
- 부모의 상태를 미리 보면 그 하위의 파생도 같이 다시 계산한다 (NumberField 를 Disabled 로 보면 두 버튼이 비활성으로 보인다).
- 새 편집 UI 는 처음에 칠 항목만 쓴다. 대상은 `transaction.ts` 의 `PAINT_ONLY_VISUAL_KEYS` 에 들고 DOM 상태 시트가 내는 속성 (`stateStyles.ts` 의 `PROPERTIES`) 에도 든 키다 (글자색 · 배경색 · 테두리색 …). 기존 문서의 상태별 여백 같은 값은 계속 읽는다.
- 쓰는 자리는 정의 재정의 하나다. 조사에서 Hover 재정의는 카드의 변형 인스턴스에 닿았고 잠금을 푼 사본 루트에서는 같은 값이 확인되지 않았다. Phase 6에서 두 위치를 같은 값으로 맞춘다.

### 6.3 상태 표본 63개와 `displayState`

- 표본 정의 63개 (원본 16종) 와 `displayState` 필드는 그대로 둔다. 지우면 문서 계약 버전이 오른다.
- 표본은 비교용이다. 편집 대상이 아니고 잠금 해제의 복제 대상도 아니다 (지금과 같다).
- `displayState` 는 유효 상태의 한 출처가 된다. 표본 이름은 상태 키로 대응시킨다 (`hover` → hovered …). `unselected` · `collapsed` · `current` · `open` 은 지금처럼 prop 과 표시 조건으로 간다.
- 라이브러리에는 기본으로 든 작성 상태값이 없다. 그래서 새 프로젝트의 Components 페이지는 바꾸기 전후의 record 가 같아야 한다 (G2 의 대조).
- 기존 인스턴스와 참조는 바꿀 것이 없다. 표본을 가리키는 참조는 지금처럼 풀린다.
- 표본을 줄이거나 없애는 일은 이 ADR 이 하지 않는다.

### 6.4 조사에서 나온 항목의 처리

| 항목                                                                          | 처리                                                      | 자리                 |
| ----------------------------------------------------------------------------- | --------------------------------------------------------- | -------------------- |
| `NumberField.locale` · `ActionButtonGroup.menubarLoop` · `Toolbar.isDisabled` | 고쳤다 (`ebc3c2bd6b`). 회귀 시험을 유지한다               | Phase 0 이 다시 돈다 |
| OtpInput 의 정상 값에서 오류 문구 · SliderThumb 의 키보드 포커스              | 고쳤다 (`53db701eab`). SliderThumb 의 Canvas 쪽은 남았다  | Phase 4              |
| 일반 Group 의 `isInvalid` · `isReadOnly`                                      | RAC prop 으로 넘긴다                                      | Phase 4              |
| NumberField 의 읽기 전용 · 범위 끝, ComboBox · 두 날짜 선택기의 읽기 전용     | 파생 표                                                   | Phase 4              |
| SegmentedControlItem 의 Hover 글자색 · SelectBox 의 Pressed 축소              | D3 의 결정이다 (사용자 결정 9)                            | 이 ADR 밖            |
| 나머지 37건                                                                   | 고치지 않는다. 아래 다섯으로 나눠 상태 표의 이유에 적는다 | Phase 4 의 목록      |

나머지 37건은 조사에서 읽기 전용 신호 10 · 필수 입력 신호 3 · 독립 효과를 못 본 호버와 누름 6 · 표현 정책 18 이었다. 줄마다 다섯 가운데 하나를 붙인다 — 동작만 바꾸는 상태 · 의도한 무변화 · 디자인 누락 · 연결하지 않는 기능 · 미검증. 「디자인 누락」 으로 판정한 줄만 D3 의 일로 넘긴다.

## 7. 성능과 갱신 범위

### 7.1 효과를 나눠 적는다

| 효과                     | 지금의 근거 (조사)                                                  | 이 ADR 이 바꾸는가           | 구분   |
| ------------------------ | ------------------------------------------------------------------- | ---------------------------- | ------ |
| 저장 데이터              | Button 100개의 Hover: 개별 +7,600 B, 원본 공유 +344 B               | 아니다 (이미 있는 기능)      | 실측   |
| 중복 정의                | 원본 재정의 한 항목으로 공유                                        | 아니다                       | 실측   |
| 원본 수정의 전파         | Button record 124 중 81 에 닿았다                                   | 사본 루트를 맞춘다 (Phase 6) | 실측   |
| resolver 방문            | Library 3,613 (전부). 일반 페이지 401 (공유와 개별이 같다)          | Phase 7                      | 기대   |
| 의존 탐색                | record 74 · 254 · 614 를 전부 훑는다. 바뀐 Button 은 21             | Phase 7                      | 기대   |
| 레이아웃 재계산          | 색만 바꿔도 호출 3 · Rust 방문 402                                  | Phase 7 (칠 전용은 0)        | 기대   |
| Skia 다시 그리기         | 재지 않았다                                                         | 바뀐 record 만               | 가설   |
| DOM 갱신 · Preview delta | 재지 않았다                                                         | 바뀐 record 만               | 가설   |
| Library 편집의 응답 시간 | `workspace.execute` 동기 중앙값 279.5 ms (20회)                     | Phase 7 뒤에 잰다            | 미측정 |
| 상태 미리보기            | 범용 미리보기 2.202 ms (배치 호출 6), 칠만 계산한 실험 0.031 ms (0) | Phase 6                      | 실험   |

D2 의 기준을 바꾸는 것 (Phase 3) 과 상태 표를 모으는 것 (Phase 4) 으로 실행 성능이 나아진다고 적지 않는다.

### 7.2 줄일 곳

| 곳                      | 지금                                                                            | 바꿀 것                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Components 뷰의 값 처리 | `valuePlan` 에서 빠지고 `structureChanged` 가 참이 돼 모든 루트를 다시 해석한다 | 재정의가 바뀐 정의를 그리는 record 만 다시 해석한다. 표본이 재정의를 따르는 것은 그대로다 |
| 의존 탐색               | `overrideDependents` 가 모든 record 를 훑는다                                   | 정의 → record 의 역방향 색인. 삽입 · 삭제 · 원본 교체 · 되돌리기에서 같이 고친다          |
| 칠 전용 상태값          | `operationAffectsLayout` 이 `stateRules` 쓰기를 배치 영향으로 본다              | 키가 칠 전용이면 배치를 다시 계산하지 않는다                                              |
| 미리보기                | 범용 `previewRecord` 는 배치까지 한다                                           | 칠만 달라지면 그리기만 한다                                                               |
| 조회 계약               | 요청마다 계산한다                                                               | 이 ADR 은 손대지 않는다. ADR-358 이 조회 비용을 잰다                                      |

색인이 이득인지는 재고 정한다. 조사에서 일반 페이지는 갱신 대상이 이미 좁았고 (Button 21 · 배치 입력 74) 남은 것은 훑는 비용이다. 훑는 시간을 따로 재서 색인의 유지 비용보다 작으면 넣지 않는다.

### 7.3 재는 것

측정은 [측정 규칙](../../../.claude/rules/measurement-validity.md) 을 따른다. 판정은 결정적 카운트로 하고 시간은 방향만 본다.

| 지표                  | 출처                                                                           |
| --------------------- | ------------------------------------------------------------------------------ |
| resolver 방문         | `docCounters.rootResolverVisits`                                               |
| 배치 입력 방문        | `docCounters.rootLayoutInputVisits`                                            |
| 의존 탐색             | `docCounters.overrideDependentsScanned`                                        |
| 배치 호출 · Rust 방문 | `countedNodeLayoutEngine`                                                      |
| Canvas · DOM 전달     | `docCounters.deliverCanvas` · `deliverDom`                                     |
| 문서 변경             | 바뀐 항목 수 · History 길이 · 저장 대기열의 바이트                             |
| 명령 시간             | `workspace.execute` 의 동기 시간 — 앞뒤 교대 3쌍의 중앙값                      |
| 프레임                | 실제 Builder 의 frame time p50 · p95 · p99 (`perf-baseline.mjs` 의 frame lane) |

| 장면                                            | 규모                                                | 조사의 기준선 (다시 잰다)                             |
| ----------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------- |
| Library 에서 Button 원본의 Hover 배경 다시 쓰기 | record 3,613                                        | 방문 3,613 · 배치 입력 3,613 · 배치 호출 3 · 279.5 ms |
| 같은 장면에 관계없는 프로젝트 컴포넌트를 더한다 | 0 · 50 · 200                                        | 없다 (Phase 0 이 잰다)                                |
| 일반 페이지 — Button 21 · 관계없는 Switch       | record 74 · 254 · 614                               | 의존 탐색 74 · 254 · 614, 배치 입력 74                |
| Button 을 늘린다                                | 1 · 30 · 100 · 300                                  | 100개에서 방문 401                                    |
| 상태 미리보기를 켜고 끈다                       | Library 의 Button · 그룹 안 Button · Select 의 버튼 | 배치 호출 6 · 2 · 2                                   |

- **대표성**: 합성 문서는 규모만 잰다. 분포를 읽지 않는다.
- **불리한 경우**: 배치가 바뀌는 상태값 (기존 문서의 상태별 여백), 글자색을 물려받는 자식이 있는 부품, 중첩 부품 (날짜 선택기 안의 필드 버튼), 잠금을 푼 Library, 되돌리기, 수정 뒤의 한 벌 교체.
- **대조군**: 같은 커밋 쌍에서 앞뒤를 교대로 잰다.
- **독립된 기준**: 줄인 결과는 전체 재해석의 결과와 견준다. 두 소비자의 일치는 실제 Chromium 의 계산 스타일과 견준다.
- **조건**: 기기 · DPR · 탭의 보이는 상태 · CPU 제한 (사용자 Chrome 은 4배) 을 수치 옆에 적는다.
- 개선 폭은 잰 뒤에 적는다. 착수 전에 배수를 적지 않는다.

## 8. 호환성

### 8.1 지원 문서의 보존 범위

**HC10의 최우선 원칙은 문서의 라이브러리 독립성이다.** React Aria 업그레이드와 Radix·Vercel 등 다른 React 컴포넌트로의 교체에 같은 기준을 적용한다. 새 구현체의 요구만으로 계약 버전 변경, 사용자 재작성·재저장, 지원 종료를 요구할 수 없다.

- **Composition이 유지하는 값**. 공개 키·허용값·기본값, 역할과 부품 주소, 슬롯·참조, 상속과 상태별 디자인, Properties와 AI의 편집 계약, Canvas가 읽는 의미상 상태를 보존한다.
- **실행 연결에서 바꿀 수 있는 값**. 수신 컴포넌트, 실행 시 전달할 키와 값, 이벤트·상태 신호, DOM 구조와 선택자는 B에서 변환한다. 예를 들어 후보의 기본 동작이 다르면 어댑터가 기존 기본값을 명시해 전달한다. 생략된 속성을 사용자 문서에 새로 쓰면 상속 의미가 바뀌므로 금지한다.

HC2와 HC10을 함께 적용한다. Phase 0–8에서 문서 형식·계약 버전과 기존 판독 범위를 유지한다. 현행 `validation.ts`의 `UNSUPPORTED_LIBRARY_CONTRACT`는 지원하지 않는 버전에만 적용한다. 같은 버전에서 이미 읽던 키나 값을 신규 쓰기 제한으로 거절하지 않는다 (§3.6).

| 대상                    | 이 ADR 에서                                                                                          | 확인                                                       |
| ----------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| 기존 프로젝트 열기      | 정상값·판독 전용 값·목록 밖 기존 값을 모두 보존한다                                                  | 열기와 재저장, 다른 필드 변경 후 원래 키와 값 비교         |
| 기존 컴포넌트 원본      | 저장된 정의·template의 ID와 작성값을 유지하고 실행 시의 전달 방식은 §3.7을 따른다                    | 저장 원문·참조를 비교하고 승인된 상속 수정은 G7에 기록한다 |
| 인스턴스 재정의         | `stateRules` 를 포함해 형식이 그대로다                                                               | 재정의 목록 (`catalogOverrideRows`) 이 같다                |
| 부품 주소와 참조        | 주소 형식이 그대로다. 부품 계약이 같은 주소를 쓴다                                                   | 주소를 가진 문서의 왕복                                    |
| 디자인 시스템 변경      | 이름 · 기본값 · 주소가 그대로다 (V6). 상태 표는 한 벌과 무관하다                                     | 두 번째 한 벌로 바꾼 뒤 작성값이 남는다                    |
| 기존 `size` · `variant` | 명시값과 상속, 판독 전용 값 구분을 유지한다                                                          | 104종 선택지와 기존 목록 밖 표본 왕복                      |
| 상태별 스타일           | 저장값을 유지한다. 동일 DOM 표기에서만 시트 바이트를 비교하고, 표기 변경 시에는 최종 표현을 비교한다 | G2                                                         |
| 복사 · 붙여넣기         | 상태값은 노드의 필드라 같이 간다. 미리보기는 세션이라 가지 않는다                                    | 상태값을 가진 노드의 복사와 붙여넣기                       |
| Undo · Redo             | 상태값 쓰기는 기존 명령이다. 미리보기는 History 에 없다                                              | G4                                                         |
| Autosave · IndexedDB    | 저장 형식이 그대로다                                                                                 | 저장하고 다시 연 뒤의 내보내기가 같다                      |
| Preview delta           | 상태값 쓰기는 기존 delta 다. 미리보기는 delta 를 내지 않는다                                         | G4                                                         |
| Publish 결과            | 실제 부품·동작과 최종 표현을 유지한다                                                                | 동일 문서로 생성한 게시물을 실행해 G7 비교                 |
| 지원하지 않는 버전      | 기존 거절 정책을 유지한다                                                                            | 열기 실패 뒤 원본에 쓰기가 없음을 확인                     |

결정 6의 상태 확장이 버전 인상을 요구하면 이 전환에서 제외한다. 버전 인상 전 결정 7에서 대상 문서와 지원 범위, 판독·복구 방식, 이전 실행 환경 유지 및 롤백 조건을 별도로 승인받는다. 이 ADR로 기존 버전의 지원 종료나 마이그레이션 코드 추가를 승인하지 않는다.

### 8.2 호환성 검증 G7

**교체 판정 순서**. 먼저 기존 문서를 변환 없이 읽고 편집할 수 있는지 확인한다. 이어서 같은 입력으로 편집·실행 결과를 대조한다. 화면이 같아도 새 구현체 전용 값이나 변환이 필요하면 첫 단계에서 실패한다. 후보의 지원 목록을 기준으로 기존 시험을 제외하지 않는다.

**기준 확정**. Phase 0에서 변경 전 승인한 커밋·잠금 파일·RAC와 관련 패치·활성 디자인 시스템·토큰·글꼴·브라우저·화면 크기·배율·locale을 기록한다. 원본 문서, 조작 순서, 기대 결과와 비교 허용차를 버전 관리하는 시험 자료로 고정한다. 후보 실행 결과로 기준을 자동 갱신하지 않는다.

**비교판과 최소 복귀판 (h1)**. `7f6d71c1a0`은 결함 재현용 비교판이다. 이 판에 그대로 복귀하면 계약 121의 공유 색이 사라진다. 후보와 비교해 정상 동작을 검증할 표본은 유지하되, 이 판을 쓰기 가능한 복귀 대상으로 지정하지 않는다.

1. Phase 1에서 먼저 공유 색과 저장 규약의 판독 수정만 포함한 판을 분리한다. 기존 실행 연결에서도 수정이 유지되도록 하고 커밋·패치·잠금 파일·읽을 수 있는 계약과 빌드 식별자를 기록한다. 실제 시험을 통과한 가장 이른 빌드를 **최소 복귀판**으로 지정한다. 아직 통과한 빌드는 없다.
2. 최소 복귀판과 후보판은 각각 원본 사본에서 시작한다. 파일 가져오기와 저장소 열기 → 색 확인 → 무관한 Button 수정 → 저장 → 상대 판에서 재열기·재편집 → 최초 판에서 다시 열기를 양방향으로 실행한다. Preview 스냅샷과 Publish 재개방도 같은 색과 작성 출처를 읽어야 한다. 원본과 동결 객체는 변경하지 않는다.
3. 최소 복귀판·후보판의 실제 실행과 양방향 검증 전에는 영향을 받는 새 쓰기·배포를 열지 않는다. 실패하면 원본 사본을 보존하고 실행 연결만 검증된 판으로 복구한다. 이후 모든 Phase의 되돌리기에서도 판독 수정을 유지한다. 안전한 빌드가 없으면 쓰기와 배포를 중단한다. 계약 버전 인상이나 `sharesColor=true` 강제 저장으로 우회할 수 없다.

**집행**. Phase 0에서 실패 표본을 고정하고 Phase 1에서 pre-push 검사에 연결한다. 추가 대조군은 §3.7의 기존·신규 배치와 명시값, §3.8의 최종 변수, §3.9의 상태 주체와 슬롯, §8.4의 활성·비활성 복제본이다. 문서 판독·명령·상태·부품 매핑·렌더러 변경에는 영향 표본을 실행한다. 의존성 해석 결과·패치·공통 계약·실행 구현이 바뀌거나 영향 범위가 불명확하면 전수 표본을 실행한다. Phase 8 종결도 전수 검증한다. 두 환경에서 같은 원본의 별도 사본과 같은 조작을 사용한다. 비교판의 과거 관측만 승인된 고정 결과와 환경 기록으로 대신할 수 있다. 최소 복귀판의 왕복은 실제로 실행한다. 기준·필수 결과가 누락되면 차단한다.

| 축                | 입력과 검사                                                                                                                                                                                                                                                                             | 실패 예시                                                                               |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 판독과 쓰기       | 104종 기본 문서, 13종 크기 반례, [옛 그룹 키](../../../apps/builder/src/builder/catalogRuntime/__tests__/actionGroupMenubarContract.test.ts#L30)의 true·false를 열고 내보낸 뒤 IndexedDB에서 복원한다. 라벨만 수정해 해당 경로 외 차이가 없는지 보고, 같은 옛 키의 신규 입력은 거절한다 | 로드 실패, 자동 치환, 메뉴 동작 활성화, 다른 필드 수정 차단                             |
| 라이브러리 독립성 | 비교판의 정상 표본과 후보판의 Properties·AI·Canvas 결과를 대조한다. 후보판과 최소 복귀판의 내보내기를 서로 다시 열고 다른 속성을 편집·저장한 뒤 작성값·참조를 비교한다                                                                                                                  | 변환이나 강제 재저장 요구, 패키지·DOM 선택자 등 전용 값 추가, 생략한 기본값의 영구 기록 |
| 의미와 상속       | 역할·공개 키·슬롯·참조·부품 주소·명시값·초기화·상속·재정의를 비교한다. 상속과 같은 명시값을 두고 원본을 바꾼 뒤 Undo/Redo, 복사와 붙여넣기를 검사한다                                                                                                                                   | 명시값이 사라지거나 재정의가 다른 부품으로 이동                                         |
| 디자인            | 같은 조건에서 Canvas 상태 미리보기와 Preview·Publish 실제 상태를 각각 변경 전후 및 서로 대조한다. ToggleButton 복합 상태, RangeSlider 두 손잡이, 두 디자인 시스템의 전환과 복귀에서 계산된 칠·치수와 화면을 확인한다                                                                    | CSS가 동일해도 손잡이 포커스 링이 사라짐, 테마 전환 때 사용자 색 손실                   |
| 동작과 접근성     | §13의 역할·접근성 이름·상태, Tab·Shift+Tab·방향키·입력 결과를 실제 Preview와 생성한 Publish에서 대조한다. 기본값 생략과 명시, 읽기 전용·범위 경계, OTP 정상·오류를 포함한다                                                                                                             | 타입은 같지만 기본 동작이나 버튼 활성 여부가 바뀜                                       |

**판정**. 부품의 의미와 관찰 결과로 비교한다. 클래스 이름과 생성 ID는 같을 필요가 없고 참조 대상은 같아야 한다. 같은 설치본에서 구조만 분리하는 G2의 CSS 바이트 비교는 별도로 유지한다. 저장 표기와 실행 표기의 분리는 §8.4에서 검증한다. 디자인 시스템 전환은 같은 테마끼리 전후를 비교한다. 테마별 치수 차이는 허용하되 저장한 선택과 재정의는 보존한다.

**실패와 복구**. 검사의 실패 감도를 확인하기 위해 후보 전용 속성 저장, 생략한 기본값의 강제 기록, 판독 전용 키 제거, 신호의 수신 요소 이동, 기본 동작 반전을 각각 주입해 검사가 실패하는지 확인한다. 누락·미승인 차이·기존 지원 강등은 0건이어야 한다. 의도한 수정도 Group 전달이나 Canvas의 누락된 상태 표현처럼 해당 항목·조건·기존 결과·기대 결과·사유·영향 문서·사용자 승인 근거를 먼저 기록하고 나머지 비교를 유지한다. 교체 제약을 제품 변경으로 승인해 우회할 수 없다. 실패하면 교체를 보류하고 최소 복귀판의 판독 수정을 유지한 채 검증된 실행 연결·의존성·생성물로 복구한 뒤 원본 사본으로 재검사한다. 사용자 문서를 덮어쓰지 않는다. 실행 연결에서 차이를 보완한 뒤 같은 기준으로 G7 전체를 다시 통과해야 교체할 수 있다.

### 8.3 플랫폼 독립성 검증 G8

**판정 범위**. G7은 지원 중인 웹 실행 결과를 변경 전후에 비교한다. G8은 동일한 문서의 공통 의미를 웹 API 없이 해석할 수 있는지, 대상에서 지원하지 않는 기능을 손실 없이 구분하는지 검사한다. 시험 전용 소비자에 대상의 지원 조건과 입력을 주고 해석한 부품·상태·액션 및 진단을 관찰한다. 제품에 새 실행 경로나 저장 필드를 추가하지 않는다. 네이티브 SDK나 새 출력 형식은 필요하지 않다.

**기준과 집행**. Phase 0에서 A의 문서·명령·해석·상태 선언과 의존 경로를 조사한다. 기존 웹 전용 키·단위·실행 API는 위치, 용도, 소비자, 적용 범위를 기록한다. Phase 1부터 G7과 같은 pre-push 경로에서 다음을 검사한다. §8.5의 패키지 차단과 환경 변화 시험을 포함한다.

1. **의존성 검사**. 공통 계약의 공개 타입·저장값·직간접 import와 전역 접근을 기준선과 비교한다. DOM 노드, React 콜백, 브라우저 저장소, OS별 UI 타입 등이 새로 필수화되면 실패한다. 기존 예외를 넓히거나 새 플랫폼 의존을 공통 속성으로 분류할 수 없다. 웹 실행 연결 내부의 사용과 기존 웹 문서의 판독은 유지한다.
2. **독립 해석**. G7 원본 사본에서 기존 정의로 공통 의미를 읽는 시험을 브라우저 전역·DOM 모의 환경·네이티브 SDK 없이 돌린다. 웹 렌더러를 시작하지 않고 역할, 부품 주소, 기본값, 액션 참조, 접근성 이름의 출처, 상태와 배치의 작성값을 확인한다. 기대값은 승인한 표본에 고정한다.
3. **지원 조건 변경**. 같은 입력으로 지원 가능한 경우와 필수 기능 한 가지가 빠진 경우를 각각 실행한다. 기기에 포인터가 없어 Hover가 발생하지 않는 경우처럼 입력 특성에 따른 차이는 작성값을 보존하고 필수 동작과 접근성에 손실이 없을 때만 허용한다. 미지원이면 대상·부품 주소·속성 또는 동작·사유가 담긴 진단을 반환하고 해당 출력만 중단한다. 누락, 임의 치환, 성공으로 위장한 빈 결과는 실패다. 두 경우 모두 원본 내보내기·History·저장 대기열이 불변이고 기존 웹에서 다시 열어 G7 결과를 유지해야 한다.

| 시험 표본                                                                                                                                                                         | 지원하는 경우                                                                                                                           | 실패를 검출할 반례                                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| [Frame의 HTML 요소](../../../packages/shared/src/catalog/document/frameElementType.ts#L4)와 [본문 영역](../../../packages/shared/src/catalog/runtime/domBinding.runtime.ts#L1575) | `elementType="main"`의 원문과 본문 영역이라는 의미를 유지한다. 웹은 기존 HTML을 출력한다                                                | 본문 영역을 표현하지 못하면서 일반 상자로 조용히 대체하거나 원문을 지운다    |
| [Button의 활성화](../../../packages/shared/src/interactions/concepts/press.ts#L5)                                                                                                 | 기존 `onPress`와 액션 참조를 유지한다. 지원 입력 한 번에 활성 버튼의 액션은 한 번, 비활성 버튼은 0번이다. 접근성 이름과 역할을 유지한다 | 키보드와 클릭의 중복 실행, 이름 소실, 특정 프레임워크 콜백을 문서에 요구한다 |
| [화면 기준 길이](../../../packages/shared/src/catalog/runtime/screenUnits.ts#L1)                                                                                                  | `100vh`의 원문을 보존한다. 화면 높이를 800에서 600으로 바꾸면 Compare의 계산 높이도 800에서 600으로 바뀐다                              | 계산 결과를 고정 길이로 저장하거나 기준 화면이 없는데 임의의 크기를 적용한다 |
| 상태 디자인과 상속                                                                                                                                                                | 포인터가 없는 조건에서도 작성한 Hover 색과 상속 관계를 유지한다. 웹으로 돌아오면 같은 색을 읽는다                                       | Hover 값을 삭제하거나 Pressed 값으로 덮어쓴다                                |

**통과와 복구**. 지원 조건의 차이가 작성값을 변경하거나 필수 의미를 잃는 경우가 0건이어야 한다. 위 반례를 주입해 검사가 실제로 실패하는지 확인한다. 명시한 미지원 시험은 진단과 출력 차단을 확인해야 통과하며, 이미 지원하던 웹 기능에는 이 예외를 적용하지 않는다. 변경한 계약과 소비자를 함께 검사하고 공통 정의 변경·영향 범위 불명·Phase 8 종결 시에는 전체 기준 목록과 표본을 다시 검사한다. 실패하면 의존성을 실행 연결로 옮기거나 변경을 되돌리고 G7·G8을 다시 실행한다.

**후속 검증**. Android·iOS·Windows 각각의 실제 지원 여부는 후속 설계에서 판정한다. 앱 출력은 실제 기기의 입력·접근성·배치·동작을, Builder 이식은 열기·편집·되돌리기·저장·재실행·웹 재열기를 검증한다. G8의 시험 결과만으로 네이티브 지원을 선언하지 않는다.

### 8.4 저장된 디자인 시스템의 판독과 실행

[복제한 디자인 시스템](../../../apps/builder/src/builder/catalogRuntime/storedDesignSystems.ts#L56)의 `definition.rules`에는 부품의 물리 선택자가 들어갈 수 있다. [파일 가져오기](../../../packages/shared/src/catalog/runtime/exchange.ts#L273)는 비활성인 벌까지 검사한다. [V7](../../../packages/shared/src/catalog/designSystem/validate.ts#L376)은 현재 기본 규칙의 선택자를, [V9](../../../packages/shared/src/catalog/designSystem/validate.ts#L729)는 [RAC 수신 이름으로 계산한 공유 루트](../../../packages/shared/src/catalog/designSystem/sharedRoot.ts#L13)를 읽는다. 그 결과 실행 연결만 바꿔도 같은 문서가 거절될 수 있다.

**Phase 1에서 판독 기준을 고정한다.** HC2·HC10에 따라 지원 중인 계약 버전의 저장 문법과 실행 대상 검사를 분리한다. 계약 121의 기존 프로젝트를 다시 쓰거나 지원하지 않던 버전을 열지 않는다.

1. **판독**. 실행판 기본표와 분리한 지원 버전별 규약으로 [유형·교체 허용 여부](../../../packages/shared/src/catalog/designSystem/replacement.ts#L61)(V1), 조건과 선언(V3), 선택자 자리(V7), 공유 루트 관계(V9)를 판정한다. [checkD1D2](../../../packages/shared/src/catalog/designSystem/validate.ts#L675)의 비교 기준 전체를 고정한다. V6는 기본값·선택지 집합·`contrastFace`·`structure` 존재 여부·`element`·`archetype`, V9는 `classAliases`·`skipCSSGeneration`을 포함한다. 현재 실행판의 수동 레이아웃이나 CSS·RAC 이름에서 허용 범위를 다시 계산하지 않는다. 값·토큰·참조·구조 검증은 유지한다.
2. **복원**. [저장 정의와 실행 형태](../../../packages/shared/src/catalog/designSystem/types.ts#L1)를 분리한다. 승인된 옛 표기는 유형·자리·선택자로 식별해 메모리에서만 부품 역할과 상태 조건에 연결한다. 원문과 선언 순서, 명시값, 미작성 필드, 참조를 그대로 둔다. 입력 문자열을 그대로 CSS로 실행하지 않는다.
3. **쓰기**. 기존 프로젝트를 열거나 다른 토큰을 편집할 때 무관한 규칙은 그대로 둔다. 검증한 벌의 복제는 새 식별자와 이름만 바꾼다. 신규 작성·외부에서 추가한 벌·규칙 변경은 [명령 검증](../../../packages/shared/src/catalog/commands/designSystems.ts#L33)에서 허용한 자리와 값만 받는다. 같은 버전의 쓰기는 기존 판독기가 아는 표기를 사용하고 후보 구현체의 새 선택자를 저장하지 않는다. 무손실 표현이 불가능한 변경은 commit 전에 막는다.
4. **실행**. [복원 경로](../../../packages/shared/src/catalog/designSystem/hydrate.ts#L118)도 같은 판독 기준을 쓴다. 대상의 연결이 없거나 모호하면 벌·유형·자리와 이유를 보고하고 해당 적용·배포를 막는다. 정상 문서를 손상으로 판정하거나 기본 벌로 덮어쓰지 않는다. 기존 지원 기능이면 G7이 구현 교체를 차단한다.

**Phase 4에서 역참조를 끊는다.** Phase 1의 저장 규약은 문서의 판독·쓰기 경계에 두고, 부품 관계·상태·적용값은 Composition 정의에서 구한다. [부품 규칙 생성](../../../packages/shared/src/catalog/document/rulePartRules.ts#L934)과 [Canvas 칠](../../../packages/shared/src/catalog/runtime/rulePaint.ts#L515)은 실행 CSS나 수신 이름을 역으로 읽지 않는다. 웹 연결이 같은 의미에서 현재 선택자를 생성한다.

**Round 3의 변경 모의 (h4)**. 같은 shadcn 파일에 실행판의 `Input.structure.classAliases`, `Card.structure.element`, `Card.structure.skipCSSGeneration`만 각각 바꾸면 V9·V6·V9에서 거절됐다. 추가로 정의 생성 뒤 판독 직전에 Card의 `archetype`을 바꾸거나 `structure`를 제거해도 V6에서 거절됐다. 다섯 경우 모두 프로젝트 교체는 0회였다. V1의 수동 배치 참조는 코드 대조로 확인한 추가 검사 대상이다.

**G7·G9의 실패 반례와 판정**

| 입력                                                                                     | 통과 조건                                                                                                               |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 계약 121의 shadcn 복제본을 활성·비활성으로 각각 저장한 뒤 기본 CardPreview 클래스만 변경 | 두 파일 모두 가져오기·재저장·재열기가 된다. 저장한 `&% .react-aria-CardPreview`와 해당 부품의 상태별 그림자가 보존된다. |
| 같은 원본에서 TextArea의 실행 수신 이름만 TextField에서 Input으로 변경                   | 저장 규약의 공유 루트는 불변이다. 판독은 성공한다. 새 연결이 기존 효과를 재현하지 못하면 교체를 막는다.                 |
| 실행판에서만 V1의 교체 허용 근거와 각 구조 필드를 하나씩 바꾸고 활성·비활성 파일을 판독  | 저장판이 허용한 파일은 복원·재저장한다. 실행 연결을 충족하지 못하면 그 후보의 적용을 막는다                             |
| 저장 원문에서 같은 필드를 허용 범위 밖으로 변조                                          | 판독 단계에서 V1·V6·V9의 해당 오류를 보고한다. 프로젝트 교체·저장은 0회다                                               |
| 복제·토큰 하나 수정·Undo/Redo·내보내기·최소 복귀판 재열기                                | 의도한 차이만 남는다. 저장소 복원과 파일 가져오기를 각각 확인하고 Canvas·Preview·Publish의 부품별 결과를 비교한다.      |
| 임의 선택자 삽입, 허용되지 않은 상태 조건 삽입, 저장 규약의 공유 루트 한쪽만 교체        | 각각 V7·V3·V9로 거절한다. 기존 프로젝트 교체·기록·저장 대기열 변경은 0건이다.                                           |

### 8.5 공통 실행 경로와 환경 차이

**Phase 0의 모듈 대조군**. 같은 커밋에서 Node의 패키지 해석을 정상, `react-aria-components`와 하위 경로 차단, `react`와 하위 경로 차단으로 나눴다. 첫 실패를 포함해 각각 0/14, 8/14, 12/14였다. 이는 소스 모듈의 실행 의존성이다. 묶음 크기나 네이티브 이식 실패율을 뜻하지 않는다.

| 진입점                                                                                                          | RAC 차단 | React 차단 |
| --------------------------------------------------------------------------------------------------------------- | -------- | ---------- |
| 문서 타입, primitive 바인딩                                                                                     | 성공     | 성공       |
| CatalogGraph, 코드 라이브러리 생성, resolver, valueBindings                                                     | 성공     | 실패       |
| dialogSample, 원본 스키마, 편집 계약, 생성 계약, AI 컴포넌트 계약, presence, runtimeStateProps, CompositionRoot | 실패     | 실패       |

**Phase 5에서 G8로 닫을 경로**. 설정별로 새 프로세스에서 14개 진입점을 대조하고, 공통 기능은 양쪽 패키지와 DOM을 함께 제거한 환경에서도 정의를 생성하고 실제 문서를 열어 상속·상태 해석 → 편집 가능 여부 조회 → 명령 검증 → 직렬화·복원을 수행한다. 단순 import 성공으로 닫지 않는다. 실제 웹 호스트가 필요한 CompositionRoot 등은 호스트가 쓰는 공통 계산 함수를 분리해 같은 입력과 결과로 검사한다. 기존 진입점과 대체한 공통 경로는 1대1로 기록하며 시험에서 빼지 않는다.

- 편집·생성·AI 조회가 `@composition/shared` 재수출을 통해 DropZone·FileTrigger를 불러오는 경로는 UI 없는 모듈로 좁힌다. [dialogSample](../../../packages/shared/src/catalog/resolution/dialogSample.ts)의 지역화, ColorPicker의 색 계산, Context의 상속 계산은 실행 객체 대신 해석한 입력값을 받는다. `document/colorValue.ts`에 허용했던 색 파서도 React가 간접 로드되면 공통 경로에서 분리한다.
- [날짜](../../../packages/shared/src/state/dateValue.ts#L31)와 [서버 주소](../../../packages/shared/src/collections/apiServerAddress.ts#L43)는 유효한 `Pacific/Chatham`이나 주소를 처리할 기능이 없어 각각 `DEFAULT_VALUE_TYPE`, `INVALID_API_SERVER_ADDRESS`로 판정된 경우와 실제 잘못된 입력을 구분한다. 정확한 검증 수단이 없으면 원문을 보존하고 환경 오류로 안전하게 중단한다. 검증 생략은 허용하지 않는다.
- origin 없이 상대 주소를 `http://localhost/api/orders`로 바꿔 요청하지 않는다. [ID 발급](../../../packages/shared/src/catalog/document/entryId.ts)은 신규 생성 때 호스트가 제공하고, 사용할 수 없으면 쓰기 전에 실패한다. 기존 ID 판독은 유지한다. [언어](../../../packages/shared/src/catalog/document/templateLocalizedProps.ts#L17)는 사이트 설정과 명시적인 호스트 기본값으로 해석한다. 기기 언어를 원본에 쓰지 않는다.
- 공개·숨김 1,686쌍 중 이름으로 뽑은 86종 333쌍은 입력·포커스 88, 슬롯 60, 폼 48, 접근성 47, 날짜·표시 36, 링크·이미지 32, 파일·호스트 20, HTML 요소 2다. 후보마다 공통 의미, 웹 전용 부분, 적용 조건, 미지원 이유와 실행 담당을 구분한다. 전체 333건을 결함으로 세거나 나머지 속성의 독립성을 자동 승인하지 않는다.

**G7·G8 통과 규칙**. Phase 0은 승인판의 정상 결과와 알려진 실패를 구분해 입력·기대 결과·담당 단계·검사 경로를 고정한다. Phase 1부터 pre-push에서 두 검사를 실행한다. 아직 담당 단계 전인 재현 실패는 기준선에 남기되 통과 실적으로 집계하지 않는다. 새 실패·표본 누락·기존 지원 강등은 즉시 차단하고 담당 단계 말까지 해당 실패를 해소한다. 알려진 오동작을 고칠 때는 §8.2의 승인 절차를 따른다. Phase 8에서는 미해결 필수 반례가 0건이어야 한다. 미분류·실행 생략·지원 대상 삭제로 분모를 줄일 수 없다.

## 9. 확장 검증 — Frame 에서 Button 으로

이 ADR 은 기능을 만들지 않는다. 계약이 막지 않는지만 본다.

| 물음                         | 이 계약에서                                                                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 그린 구조와 의미의 관계      | 구조는 정의의 template 이다. 의미는 그 정의에 붙는 동작 역할이다. 지금의 Create component 는 template 을 만들고 역할은 붙이지 않는다  |
| 실제 RAC Button 이 서는 자리 | template 의 루트. 실행 연결 층이 루트를 RAC Button 으로 그린다. 문서에는 역할 이름만 남는다                                           |
| Label 과 Icon 의 대응        | 컴포넌트 속성 (ADR-261 의 text · instance) 이 자식 노드를 가리킨다. 이미 있는 장치다                                                  |
| 접근성 이름                  | 글자 자식이 있으면 그것, 없으면 이름 속성을 요구한다. 없으면 바꾸지 않는다                                                            |
| 금지 구조                    | `nestingRules` — 안에 버튼 · 링크 · 입력이 있으면 바꾸지 않고 이유를 돌려준다                                                         |
| 기존 디자인                  | template 을 고치지 않는다. 배경 · 테두리 · 글자 · 배치 · 반응형 값이 그대로다                                                         |
| 상태별 기본 디자인           | 작성 상태값은 type 과 무관하게 노드에 쓴다 (DOM 조건은 type 을 모른다). 키보드 포커스 표시는 활성 한 벌의 포커스 토큰으로 기본을 준다 |
| ID 와 외부 참조              | Create component 가 이미 참조를 고쳐 쓴다 (`rewriteTargetsIntoComponent`)                                                             |
| 이벤트와 데이터              | Interactions 가 수신 부품의 표면에서 이름을 얻는다 (ADR-280). 역할이 붙으면 같은 표를 읽는다                                          |
| Undo · 저장                  | 명령 하나다                                                                                                                           |

- **이미 있는 것**: 고른 노드를 원본의 루트로 두는 Create component, 컴포넌트 속성, 참조 고쳐 쓰기, type 과 무관한 상태값.
- **없는 것**: 정의에 동작 역할을 적는 필드, 그 역할로 루트를 그리는 실행 연결, 바꿀 수 있는지 판정하고 이유를 돌려주는 명령.
- 없는 것은 문서 필드를 더하므로 계약 버전이 오른다. 후속 ADR 이 맞다 (사용자 결정 8).
- 후속 구현체는 B의 수신자·신호·CSS 대상과 시험용 DOM 연결을 제공한다. A의 역할·주소·상태 및 D3 디자인 값은 유지한다. 기존 문서와 동작이 G7을 통과해야 한다. 이 ADR에서는 실제 교체 기능을 만들지 않는다.

## 10. 사용자 결정 10건

| #   | 결정                                | 권장                                                         | 근거                                                                                           | 묻는 때    |
| --- | ----------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- | ---------- |
| 1   | D2 정본 순서의 개정                 | 역할로 나눈다                                                | 현행 규칙도 동작 prop 은 RAC 이름이라고 적는다. 달라지는 것은 게이트가 수신 부품을 보는 것이다 | Phase 0 끝 |
| 2   | RAC 버전 고정                       | 검증한 판으로 고정한다                                       | S2 1.8.2 는 RAC `1.22.1` 을 정확히 지정한다. 작업 공간은 범위다                                | Phase 1 앞 |
| 3   | Canvas 상태 미리보기와 상태 선택 UI | 세션 미리보기로 연다                                         | ADR-230 대안 B 의 첫 기각 사유가 풀린다. 스키마 축은 이미 있다                                 | Phase 6 앞 |
| 4   | 작성 상태값의 순서                  | 지금 DOM 의 표 순서                                          | 기존 문서의 Preview 가 그대로다                                                                | Phase 4    |
| 5   | 닫힌 목록의 신규 쓰기 범위          | 검증된 목록부터 적용하고 옛 그룹 키는 판독 전용으로 유지한다 | 기존 문서와 다른 필드의 편집을 보존한다                                                        | Phase 0 끝 |
| 6   | 작성할 수 있는 상태의 확장          | Phase 6 의 결과를 보고 정한다                                | 문서 계약 버전이 오른다. 두 소비자가 그 상태를 함께 그릴 수 있어야 한다                        | Phase 6 뒤 |
| 7   | 미지원 문서 버전 처리               | 기존 거절 정책을 유지하고 향후 지원 종료는 별도 승인한다     | 같은 버전의 기존 값은 HC10으로 보호한다                                                        | Phase 0 끝 |
| 8   | Frame → Button                      | 후속 ADR                                                     | 문서 필드와 명령이 새로 든다                                                                   | Phase 5 뒤 |
| 9   | D3 두 건                            | 이 ADR 밖에서 정한다                                         | `spectrum2` 한 벌의 값이다. S2 1.8.2 에는 있다                                                 | 언제든     |
| 10  | 원본과 같은 값을 명시할 때의 소유권 | 직접 입력은 set, 초기화는 remove, 자동 공급은 생략한다       | ADR-228의 생성 정책과 현행 패널 동작이 다루는 같은 값의 의미를 확정한다 (§3.7)                 | Phase 2 앞 |

## 11. 불변식과 경우 표

상태값 쓰기는 임의의 사용자 문서를 바꾼다. 구현 전에 아래를 무작위 시험 (`fast-check` · `*.property.test.ts`) 으로 만든다.

**불변식**

- **I1** 상태 미리보기를 켜고 끄는 어떤 순서에서도 문서의 내보내기 · History 길이 · 저장 대기열 · Preview delta 수가 그대로다.
- **I2** 어떤 유효 상태 · 작성값 · 범위에서도 Canvas 가 고른 필드 값이 같은 시트로 DOM 이 고른 값과 같다.
- **I3** 상태값을 쓰고 지우면 해석 결과가 쓰기 전과 같다.
- **I4** 부모의 값을 어떻게 바꿔도 내보낸 문서의 자식 노드는 바뀌지 않는다.
- **I5** 같은 문맥에서 닫힌 목록의 신규 쓰기 집합은 패널·AI·명령에서 같고 판독 허용 집합의 부분집합이다. 판독 전용 값은 다른 필드를 편집해도 유지된다.
- **I6** 상태값 쓰기 하나는 되돌리기 한 번으로 사라지고 다시 하기 한 번으로 돌아온다.
- **I7** 갱신 범위를 줄인 결과가 전체 재해석의 결과와 record 마다 같다.
- **I8** 작성 상태값이 없는 문서는 상태 입력을 집합으로 바꾸기 전후의 record 가 같다.
- **I9** 지원 문서를 최소 복귀판과 후보판 사이에서 양방향으로 재편집해도 의도한 변경 이외의 명시값·상속·상태별 재정의·참조는 유지된다. 결함 재현용 비교판은 복귀 대상에서 제외한다.
- **I10** 대상의 지원 조건이나 화면 크기를 바꿔 해석해도 작성값·참조·상속과 웹 전용 값은 그대로다. 필수 의미를 표현할 수 없는 대상에서는 원본을 쓰지 않고 해당 출력의 실패 사유와 위치를 돌려준다.
- **I11** 허용한 실행 연결의 이름이나 신호가 바뀌어도 기존 파일의 판독, 논리 부품 주소·순서·소유자와 같은 문맥의 편집·이동 결과는 변하지 않는다. 잘못된 연결은 실행 검사에서 검출한다.
- **I12** 같은 의미의 입력은 명시 규칙·상태 관찰·제어 변경에서 같은 의미의 값으로 이어진다. 누락된 필수 참조는 실패를 보고하고 해당 쓰기·호출 및 후속 액션을 막는다. 지원하는 영속값은 재시작 뒤에도 의미를 유지한다.

**입력 축**

| 축            | 값                                                                                        |
| ------------- | ----------------------------------------------------------------------------------------- |
| 쓰는 범위     | 원본 재정의 · 잠금을 푼 사본 · template 자리 · 인스턴스 · 부품 주소의 재정의              |
| 상태 행       | 일곱 행과 빈 행                                                                           |
| 필드          | 칠 전용 · 배치에 닿는 것                                                                  |
| 쓰기 종류     | `set` · `remove` · `mask`                                                                 |
| 유효 상태     | 다섯 상태 키의 부분집합 32가지                                                            |
| 상태의 출처   | prop · 파생 · `displayState` · 미리보기                                                   |
| 노드          | primitive · 원본 인스턴스 · 다른 원본 안의 부품 · 사용자 컴포넌트                         |
| 구간          | 데스크톱 · 태블릿 · 모바일                                                                |
| Library       | 잠금 · 해제                                                                               |
| 한 벌         | `spectrum2` · 두 번째 한 벌                                                               |
| 문서와 실행판 | 판독 전용 · 신규 쓰기 가능 · 잘못된 형 · 미지원 버전 × 결함 비교판 · 최소 복귀판 · 후보판 |
| 대상 조건     | 웹 기준 · 웹 API 없는 공통 의미 해석 · 필수 기능 미지원 · 포인터 없음 · 화면 높이 변경    |
| 판독·구조     | 활성·비활성 복제본, 공유 색, 선택자·수신 이름·상태 주체·슬롯 표 변경, 잘못된 참조         |
| 생성과 실행   | 기존·신규 배치 × 생략·동일값 명시·초기화, 단일 키·목록·전체·파일·날짜·경로 누락           |

## 12. Phase

```mermaid
flowchart TD
    P0["0 기준선과 실패 표본"] --> P1["1 판독과 작성값 보호"]
    P1 --> P2["2 상속과 생성"]
    P2 --> P3["3 정의·상태 주체·슬롯"]
    P3 --> P4["4 D3와 Canvas 상태 해석"]
    P4 --> P5["5 이벤트와 플랫폼 경계"]
    P5 --> P6["6 Library 상태 직접 편집"]
    P6 --> P7["7 갱신 최적화"]
    P7 --> P8["8 공통 조회와 종결"]
```

기존 Gate 번호는 유지한다. Phase 0–2에서 현재 문서를 보호하고 Phase 3–5에서 실행 의존성을 분리한다. Phase 5 뒤가 첫 멈춤점이다. Phase 6–8에서는 이 결과를 바탕으로 편집·성능·공통 조회를 완성한다. 각 단계는 이전 단계 통과가 선행 조건이다. 매 단계에서 G7·G8의 새 실패가 없어야 하며 §8.5의 담당 범위를 확인한다.

### Phase 0 — 기준선과 목록

- **목적과 선행 조건**: 뒤 Phase 가 기댈 목록과 기준선을 만든다. 선행 조건은 ADR 의 Accepted 다.
- **대상**: 제품 코드는 고치지 않는다. 시험과 이 문서만 는다.
- **계약**: 바꾸지 않는다.
- **순서**
  1. 조사의 집계를 지금 코드에서 다시 센다 (104종 · 1,333건 · 숨김 353건).
  2. 「type → 수신 부품」 목록을 만든다. 조사의 119종 표에서 옮기고 설치 타입으로 확인한다.
  3. 선택지 347건을 닫힌 목록과 열린 목록으로 나눈다.
  4. 규칙의 상태 선언마다 Canvas 가 읽는 경로가 있는지 `stateValueIsConsumed` 로 센다. 부품마다 「읽는다 · 읽지 않는다 · 모른다」 를 적는다.
  5. 어댑터 전체에 타입을 걸었을 때 나오는 오류를 센다 (고치지 않는다).
  6. §7.3 의 장면을 같은 조건으로 두 번 잰다.
  7. §8.2의 표본·환경·실행 결과를 고정하고 기존 D3의 물리 선택자와 수신 부품을 대조한다.
  8. 이미 고친 다섯 건의 회귀 시험을 돌린다.
  9. §8.3의 플랫폼 의존 경로·확장·지원 조건과 G8 표본을 확정한다. 현재 웹과 공통 의미 해석 사이의 차이를 기록한다.
  10. §2.4의 대조군과 반례를 코드로 재생성한다. 입력 문서·설치판·단일 변형·현재 결과·목표 결과·소유 단계·재실행 명령을 함께 기록한다. 기존 조사에서 사용한 로컬 경로에 의존하지 않는다.
  11. §2.5의 여섯 반례를 고정한다. 구판의 실패 결과와 목표값을 구분하고, 파일·저장소의 원본 사본, 생성 안내와 빈 입력, 그룹별 비활성, 시각 소비, 선택·호출·영속값을 단계별 대조군으로 묶는다. 최소 복귀판은 Phase 1에서 검증 후 지정한다.
- **보존**: 전부.
- **실패 반례**: 두 번 잰 카운트가 다르다. 수신 부품을 설치 타입에서 찾지 못하는 type 이 나온다.
- **자동 시험**: 집계 시험, 표본 문서의 왕복.
- **Builder 확인**: 변경 전 상태에서 §8.2의 편집·복원 절차를 기록한다.
- **Canvas · DOM 비교**: §8.2의 조작별 Canvas·Preview·Publish 기대 결과와 허용차를 확정한다.
- **성능**: 기준선 기록.
- **완료 조건**: G0 및 G7·G8 기준 확정. 후보판과 복귀판의 양방향 검증은 이후 실행한다.
- **되돌리기**: 필요 없다.

### Phase 1 — 문서 판독과 작성값 보호

- **선행 조건**. G0, 사용자 결정 1·2·5·7. `document/graph.ts`, `document/s2PropAlignment.ts`, `designSystem/validate.ts`·`hydrate.ts`, `runtime/exchange.ts`, `commands/designSystems.ts`와 저장소 복원을 함께 다룬다.
- **순서**. 지원 버전의 판독 규약과 신규 쓰기 검사를 구분한다 (§3.6). §8.4에 따라 저장된 디자인 시스템을 판독한다. 설치본에 따라 달라지는 문서 어휘는 지원판에서 고정하고 Phase 3의 논리 계약으로 잇는다. 원문을 먼저 확보하고 검증·변환·교체 전후의 작성값을 비교한다.
- **공유 색 반례**. [기존 전환 처리](../../../packages/shared/src/catalog/document/s2PropAlignment.ts#L316)에 `ColorPicker/Shared`의 재정의 `defaultValue="#1247bb"`만 주면 직접 생성자는 보존하지만 [실제 로더](../../../packages/shared/src/catalog/document/graph.ts#L2789)는 삭제한다. 정의에 이미 있는 `sharesColor=true`를 재정의에도 쓰거나 인스턴스에 색을 쓰면 보존된다. 원본 변경 명령은 `LOAD_REWRITES_VALUE`로 거절됐다. 기존 전환 판정이 대상 정의의 유효 문맥을 읽도록 하고 이 보호 검사를 유지한다. 실제 공유·비공유의 생략, 명시 true·false와 초기화를 따로 검사한다.
- **추가 재현**. 비교판에서는 보존된 색을 포함한 후보 JSON을 읽은 뒤 무관한 Button을 편집해도 재정의가 비었다. 가짜 IndexedDB를 사용한 [저장소 생성](../../../packages/shared/src/catalog/runtime/storage.ts#L112)에서 호출자의 입력 사본과 [재개방](../../../packages/shared/src/catalog/runtime/storage.ts#L379) 결과에서 모두 색이 사라졌다. 동결된 내보내기 객체를 직접 전달하면 `defaultValue` 삭제 시 TypeError가 발생했다. 일반·동결 입력, 정의·노드·자손 재정의를 각각 검사하고, 대상 정의와 template의 유효 공유 모드를 확인한다. 입력을 제자리에서 훼손하거나 명시되지 않은 공유 플래그를 추가하지 않는다.
- **검증 순서**. G7·G8을 pre-push에 연결한다. 먼저 §8.2의 판독 수정과 최소 복귀판을 확정한다. 그 뒤 §8.4의 V1·V3·V6·V7·V9에 실행판 변경과 원문 변조를 각각 주입한다. 파일과 IndexedDB에서 테마 복제·부분 편집·Undo/Redo·재저장과 공유 색 명령을 확인하고 Canvas·Preview·Publish를 대조한다. 문서 열기 시간과 검증 방문 수도 기록한다.
- **완료 조건**: G9 및 G7·G8 판독 범위 검증. 실제 최소 복귀판의 식별자와 양방향 결과가 없거나 원본 변형·예외·작성값 소실이 발생하면 닫지 않는다. 실패 시 replace와 저장을 중단하고 §8.2의 안전한 복귀 절차를 따른다. 이후 단계에서 커밋을 되돌릴 때도 이 조건이 우선한다.

### Phase 2 — 생성 기본값·상속·명시·초기화

- **선행 조건**. G9와 사용자 결정 10. `fieldSource.ts`·`resolver.ts`, 원본 template의 전달 방식, `paletteInsert.ts`·`editContract.ts`·`aiHost.ts` 및 `setLibraryDefault`·`setFields`를 대조한다. 빈 입력 검증 대상은 `creationContract.ts`와 `services/ai/catalog/componentCatalog.ts`의 실제 생성 안내까지 포함한다.
- **순서**. §3.7의 값과 출처를 함께 해석한다. 생략한 생성값과 의도적으로 지정한 값을 구분한다. 35개 리터럴과 27개 키 누락을 실제 수신자 기준으로 고친다. 이전 문서의 이미 기록된 값을 임의로 정리하지 않는다.
- **자동 시험과 실제 확인**. §3.7에서 공개 1,333쌍의 생성 안내와 생략 배치 결과를 같은 문맥으로 대조한다. 직접 수신 272쌍 중 62쌍은 기존·신규 배치, 명시·초기화·저장·재개방을 확인한다. 나머지 1,061쌍은 루트 전용 키와 문맥 의존값을 포함하고 7종 9쌍은 빈 props로 AI·팔레트 양쪽에서 재현한다. 미확정 사유 없는 비교 누락은 실패다. Builder에서 Button 비활성·문구·크기와 9쌍의 안내·편집값·Canvas·Preview·Publish 실제 수신값을 비교하고 재해석 수와 직렬화 차이를 기록한다.
- **완료 조건**: G10 및 G7·G8 상속 범위 검증. 출처가 어긋나면 해당 쓰기를 막고 원본·배치·편집의 변경을 함께 되돌린다.

### Phase 3 — 컴포넌트 정의·상태 주체·슬롯과 D2 계약

- **선행 조건**. G10 및 결정 1·2·5. 문서 정의가 소비자 설치 정보와 무관하게 구성되도록 먼저 분리한다.
- **대상**: `catalog/types.ts` (닫힘 표시) · `document/ruleDefinition.ts` (선택지 만들기 · 옛 키 허용) · `document/library.ts` (`instanceContract`) · `catalogRuntime/creationContract.ts` · `editContract.ts` (읽는 곳) · `runtime/dom/delegated.*.ts` 와 `components/` 의 래퍼 (타입) · `interactions/componentInteractionSpecs.ts` (수신 부품 표를 같이 쓴다) · `d2S2Alignment.static.test.ts` · `document/d2Provenance.ts` · `pnpm-workspace.yaml` · 규칙 파일 둘 · ADR-063 의 표 · `AGENTS.md` · 제품 정의 · `component-design` 스킬. 추가 대상은 `document/graph.ts`·`document/validation.ts`, 명령 변경분 검증과 G7 pre-push 검사다. §3.9의 상태·슬롯·필수 부품·중첩과 구조 명령을 포함한다.
- **계약**: 더한다 — 닫힘 표시, 수신 부품 표, 문서 층 import 게이트. 바꾼다 — 선택지를 만드는 곳, D2 게이트의 판정 단위. 지킨다 — 공개 이름, 저장 형식, 패널의 선택 목록.
- **순서**
  1. §3.9의 논리 정의와 실행 적합성 검사를 분리한다. 실행 이름이나 생성표를 바꿔도 상태 주체·슬롯·상속 수신자와 명령 결과가 유지되는지 검사한다.
  2. 수신 부품 표를 Interactions 의 것과 합친다.
  3. 어댑터를 type 하나씩 타입에 묶는다. Phase 0 이 센 오류를 고치거나 예외로 적는다.
  4. §3.6에서 정한 판독·신규 쓰기·실행 분리를 모든 닫힌 속성에 적용한다. 판독용 선택지는 유지한다.
  5. D2 게이트를 키 단위로 바꾼다.
  6. 규칙 파일과 문서를 같은 커밋에서 고친다.
  7. 201종 식별자와 상태·슬롯의 변형, 실제 이동·슬롯 전달과 금지 중첩을 I11로 검사한다.
- **보존**: 기존 문서 전체의 작성값과 수신값을 유지한다. 판독 전용 키를 신규 편집에 노출하지 않는다.
- **실패 반례**: 닫힌 목록으로 적은 속성에 실행에서 유효한 다른 값이 있다. 숨긴 선택지가 거절된다. 원본이 루트와 다른 선택지를 일부러 둔 곳이 합쳐진다. 타입에 묶다가 넘기던 값을 빠뜨린다.
- **자동 시험**: I5·I9·I10, 104종 신규 허용값, 옛 키 왕복·부분 수정·신규 거절, 타입 및 import 검사, G7·G8 실패 주입 시험.
- **Builder 확인**: Button · Select · TextField의 선택 목록, 옛 값이 있는 문서의 편집, Button과 조건부 Text의 동시 이동, Menu의 슬롯 연결과 필수 부품 제거 거절을 확인한다.
- **Canvas · DOM 비교**: §8.2에서 정한 G7 기준과 대조한다.
- **성능**: 열기 시간이 검증 때문에 늘지 않는지 카운트로 본다.
- **완료 조건**: G1·G11 및 G7·G8 구조 범위 검증.
- **되돌리기**: 검증 강화와 타입 변경을 분리해 되돌릴 수 있게 한다. Phase 1에서 확보한 판독 수정은 유지한다.

### Phase 4 — D3 선택자 분리와 Canvas 상태 해석

#### 공통 상태와 시각 대상

- **선행 조건**. G1·G11과 사용자 결정 4. §3.9·§8.4의 논리 규칙에서 Canvas와 웹 시트를 생성한다.
- **대상**: 새 모듈 (상태 표) · `runtime/stateStyles.ts` · `runtime/rulePaint.ts` · `resolution/resolver.ts` (`stateValues` · `catalogNodeState`) · `resolution/displayStateProps.ts` · `catalogRuntime/ruleShapes.ts` · `canvasBinding.ts` · `designSystem/stateConsumers.ts` · `conditionConsumers.ts` · binding 의 `rac.states` · `apps/builder/tests/parity/` 의 상태 시험. D3 규칙 정본과 CSS 생성기의 부품 선택자, B의 DOM 연결도 포함한다.
- **계약**: 더한다 — 상태 표, 유효 상태. 바꾼다 — Canvas 의 상태 입력 (이름 → 집합). 지킨다 — `StateName` · `DisplayStateName` · `StateRules` 의 저장 형식, 동일 DOM 표기에서의 시트 내용, D3 조건 어휘.
- **순서**
  1. A의 상태 선언과 B의 DOM 연결을 분리하고 `stateStyles.ts` 및 CSS 생성기가 이를 조합하게 한다. G2에서 중립 선언의 물리 선택자 잔존과 §3.9의 두 비교 조건을 검사한다.
  2. 유효 상태 함수를 만든다. 출처는 prop · 파생 · `displayState` 셋이다 (미리보기는 Phase 6).
  3. `rulePaint.ts` 의 조건 입력을 집합에서 읽게 한다.
  4. 작성 상태값을 행 순서로 겹치게 한다.
  5. §2.4의 클래스·slot·data 표기 변경을 각각 주입한다. 411개 정의와 1,380개 template의 대상·조건·순서·값, `partRules`와 `conditionalRules`를 검사한다. §3.9의 직접 소비 목록에서 배치와 칠의 최종 결과를 대조한다.
  6. 나머지 37건에 분류를 붙인다 (§6.4).
- **보존**: 같은 입력에서 작성 상태값이 없는 record와 Components 표본이 같다 (I8). DOM 표기를 유지하는 구조 분리에서 시트 바이트를 보존한다. 표기 변경 모의에서는 최종 표현으로 판정한다.
- **실패 반례**: `displayState: hover` 와 `isSelected` prop 이 함께인 표본이 앞과 다르게 그려진다. 비활성 + hover 에서 hover 행이 적용된다. 집합 평가가 D3 트리의 키 순서를 바꾼다.
- **자동 시험**: I2 · I3 · I8 의 무작위 시험, prop 으로 선택된 노드의 작성값 (지금 RED), 시트의 바이트 비교, 상태 표와 조건 어휘의 대조.
- **Builder 확인**: 명령으로 `selected` 글자색을 쓴 ToggleButton 을 선택 상태로 두고 Canvas 와 Preview 를 본다. Slider 의 표본에서 손잡이의 포커스 링을 본다.
- **Canvas · DOM 비교**: ToggleButton 네 조합(§4.4), Checkbox·Tab·Tag 선택과 비활성, Card·Select·Slider, Badge의 조건별 치수와 ListBox의 설명 색을 Chromium 계산값·Canvas 배치·최종 칠과 대조한다. 411개 정의가 같아도 표시가 다르면 G2 실패다.
- **성능**: 행 평가가 record 마다 도는 비용을 resolver 방문당 카운트로 본다. 작성 상태값이 없는 record 는 평가를 건너뛴다.
- **중간 검사**: G2를 통과해야 자식 상태를 연결한다.
- **되돌리기**: 시트 생성과 Canvas 평가를 분리해 복구한다. 최소 복귀판의 판독 수정은 유지한다.

#### 자식 상태 파생과 조합 부품

- **선행 조건**. G2 통과 뒤 부모와 부품의 역할, 자식의 작성 출처에 따라 계산한 상태를 기존 웹 실행 결과와 맞춘다.
- **대상**: `runtime/presence.ts` (파생) · `runtime/runtimeStateProps.ts` · `components/Group.tsx` · `runtime/dom/delegated.textfield.ts` · `delegated.picker.ts` · `delegated.date.ts` · 파생 표 (새 모듈) · 대조군 시험.
- **계약**: 더한다 — 파생 표. 바꾼다 — 일반 Group 이 두 속성을 RAC prop 으로 넘긴다. 지킨다 — 자식 노드의 저장값, RAC 가 실제 상태를 정한다는 것.
- **순서**
  1. 지금 `presence.ts` 에 흩어진 파생을 표로 옮긴다. 결과가 같아야 한다.
  2. B의 DOM 검증과 A의 파생 결과를 대조하고 변경 전 결과도 G7에서 확인한다.
  3. NumberField 의 읽기 전용과 범위 끝을 더한다.
  4. ComboBox · DatePicker · DateRangePicker 의 읽기 전용을 더한다.
  5. 일반 Group 의 전달을 고친다. 필드 안 그룹을 따로 확인한다.
  6. 나머지 조합 (§5.3) 을 대조군으로 확인한다. 어긋난 줄만 고친다.
- **보존**. 자식의 문서 작성값은 부모의 활성 전환으로 바뀌지 않는다 (I4). 실제 비활성은 §5.3의 조합별 규칙을 따른다.
- **실패 반례**: 읽기 전용을 입력칸까지 비활성으로 만든다. 값이 간격에 맞지 않을 때 RAC 와 다르게 판정한다. 달력 안의 이동 버튼까지 비활성으로 만든다. Group 의 전달을 고쳐 필드 안 그룹의 모양이 바뀐다.
- **자동 시험**: 파생 표와 I4, Group의 SSR, ButtonGroup 등 네 조합의 명시·생략·초기화와 부모 전환을 모두 실행한다. 중간 Frame과 가장 가까운 그룹, 저장·재열기 후의 출처도 확인한다.
- **Builder 확인**: NumberField 에 최소 0 · 최대 100 · 간격 1 을 주고 값을 0 · 50 · 100 으로 바꾸며 Canvas 와 Preview 의 두 버튼을 본다. 읽기 전용을 켜고 끈다. Preview 에서 키보드로 값을 끝까지 올려 본다.
- **Canvas · DOM 비교**: NumberField·ComboBox·두 날짜 선택기의 읽기 전용, Group의 오류 상태와 네 버튼 조합을 대조한다. Preview·Publish에서 포인터·키보드 활성화와 액션·이동 횟수를 확인한다.
- **성능**: 관련 부모 문맥이나 자식 입력이 변경된 경우만 다시 계산하는지 resolver 방문 수를 확인한다.
- **완료 조건**: G2·G3 및 G7·G8 시각·파생 범위 검증.
- **되돌리기**: 기존 지원에 차이가 생기면 해당 변경을 되돌리고 G3·G7을 다시 실행한다.

### Phase 5 — 이벤트 값과 플랫폼 실행 연결

- **선행 조건**. G2·G3. §3.8의 `executionVocabulary.ts`·`componentInteractionSpecs.ts`·`valueOptions.ts`·`valueRef.ts`·`runtimeState.ts`, §8.5의 공통 진입점과 환경 입력 경로가 대상이다. `implicitState.ts`, `catalogPreviewInteractions.ts`, `catalogPreviewSession.ts`, `dispatcher.ts`와 실행 변수의 저장·복구도 포함한다.
- **순서**. 저장한 트리거·액션과 참조를 보존한다. §3.8의 선택 의미 판정을 항목 조회보다 먼저 수행하고 명시 규칙·암묵 관찰·제어 변경에서 공유한다. 필수 참조 검증 뒤에만 효과를 실행한다. UI 의존과 플랫폼 지원은 §8.5에 따라 분리한다.
- **자동 시험**. 14개 진입점, 환경 누락과 잘못된 입력, 후보 333쌍을 확인한다. I12에서 단일 키 `"all"`과 전체 선택, 쉼표 포함 키, 선택 해제·누락, 규칙 없는 상태 관찰, 제어 변경을 대조한다. 모의 요청의 본문·호출 수·후속 쓰기와 세션 재시작 뒤 파일·날짜의 복원값을 각각 검증한다.
- **실제 확인**. Builder에서 관찰 변수만 둔 문서와 명시 규칙을 추가한 문서를 만든다. Preview와 생성한 Publish에서 실제 입력·제어 변경부터 항목 조회, 변수 형·값, 실행 횟수, 재시작까지 비교한다. 네트워크는 시험용 대역을 사용한다. 숨긴 옛 이벤트는 저장 표본으로 재현한다. Canvas와 사용자 문서에 실행 객체가 남지 않아야 한다.
- **완료 조건**: G12 및 G7·G8 실행 범위 검증. 필수 참조 오류에서 해당 요청·후속 효과 0회, 기존 변수·영속값 보존을 확인한다. 복귀 시 §8.2의 판독 수정을 유지하고 안전한 실행 연결과 기존 변수로 다시 검증한다.

### Phase 6 — Library 상태 직접 편집과 조합 컴포넌트

- **선행 조건**. G12와 사용자 결정 3. 실제 부품을 고르고 원본과 인스턴스의 상태값을 직접 편집한다.
- **대상**: `catalogRuntime/session.ts` · `workspace.ts` (미리보기) · `runtime/compositionRoot.ts` (칠 전용 미리보기) · `panels/styles` (상태 선택기 — `specPresetResolver.ts` 가 상태를 `default` 로 고정한다) · `panels/properties/catalog` (상속과 쓴 값의 구분) · `commands/components.ts` · `commands/originFork.ts` (사본 루트) · `catalogRuntime/componentsPage.ts`.
- **계약**: 더한다 — 세션의 상태 미리보기, 상태 선택 UI. 바꾼다 — 사본 루트가 정의 재정의의 상태값을 읽는다. 지킨다 — 쓰기 명령, 저장 형식, 표본 정의, Library 의 잠금.
- **순서**
  1. 경우 표 (§11) 의 무작위 시험을 먼저 만든다.
  2. 미리보기를 유효 상태의 넷째 출처로 넣는다. 칠만 달라지면 배치를 건너뛴다.
  3. 사본 루트와 인스턴스가 같은 상태값을 읽게 한다.
  4. 상태 선택기를 만든다. 고른 부품의 `PartState` 만 보여 주고 지원하지 않는 상태는 이유를 보여 준다.
  5. 칠 항목의 쓰기와 지우기를 잇는다.
  6. 대표 컴포넌트로 Canvas 와 Preview 를 견준다.
- **보존**: 미리보기가 꺼진 화면은 앞과 같다. 잠긴 Library 에서는 쓰기가 거절된다. 표본 칸이 그대로다.
- **실패 반례**: 미리보기 중에 다른 명령이 실행돼 미리보기 상태가 문서에 남는다. 미리보기를 켠 채 페이지를 옮긴다. 선택이 바뀌었는데 미리보기가 옛 부품에 남는다. 상태값을 쓴 뒤 한 벌을 바꾼다. 다른 원본 안에 놓인 부품의 상태를 쓴다.
- **자동 시험**: I1 · I3 · I6, 사본 루트와 인스턴스의 값 일치, 잠금에서의 거절.
- **Builder 확인**: Library 를 풀고 Button 의 Hover 배경을 바꾼다. 상태 선택을 끄고 문서가 그대로인지 본다. 되돌린다. ToggleButton 의 선택 + Hover 를 바꾼다. Slider 의 손잡이를 골라 포커스 링을 바꾼다. 구현자와 다른 에이전트가 한 번 따로 확인한다.
- **Canvas · DOM 비교**: 쓴 상태를 Preview 에서 실제 포인터와 키보드로 만들어 같은 부품 · 같은 조건의 Canvas 와 견준다.
- **성능**: 미리보기 전환의 배치 호출 0 (칠 전용), 문서 쓰기 0. 확정은 Phase 0 의 기준선보다 느리지 않다.
- **완료 조건**: G4 및 G7·G8 변경 범위 검증.
- **되돌리기**: UI 를 되돌린다. 쓴 상태값은 기존 형식이라 문서가 유효하고 Preview 는 그대로 그린다.

### Phase 7 — Library 갱신 최적화

- **선행 조건**. G4. Phase 4의 필드 분류와 Phase 6의 전체 재해석을 기준으로 의존 record만 갱신한다.
- **대상**: `runtime/compositionRoot.ts` (`valuePlan` · `structureChanged` · `overrideDependents`) · `transactions/transaction.ts` (`operationAffectsLayout`) · `docCounters.ts` · `apps/builder/perf/ratchet.json` · 성능 스크립트.
- **계약**: 바꾼다 — Components 뷰의 갱신 범위, 칠 전용 상태값의 배치 판정. 지킨다 — 해석 결과, 표본이 재정의를 따르는 것.
- **순서**
  1. 대상 카운트를 고르고 지금 값을 고정한다.
  2. Components 뷰가 값 전용 처리에서 빠진 이유를 시험으로 적는다 (표본이 재정의를 따른다).
  3. 재정의가 바뀐 정의를 그리는 record 만 다시 해석한다.
  4. 칠 전용 상태값 쓰기가 배치를 건너뛰게 한다.
  5. 의존 탐색의 시간을 재고 색인을 넣을지 정한다.
  6. 상한을 내린다.
- **보존**: 줄인 결과가 전체 재해석과 같다 (I7).
- **실패 반례**: 글자색을 물려받는 자식이 다시 그려지지 않는다. 다른 원본 안의 부품이 빠진다. 상태값에 여백이 있는데 배치를 건너뛴다. 되돌리기에서 색인이 낡는다. 원본을 바꿔 끼운 뒤 색인이 옛 정의를 가리킨다.
- **자동 시험**: I7 의 무작위 시험 (쓰기마다 전체 재해석과 견준다), 카운트 게이트, 수정 전 코드가 낮춘 상한에 걸리는지.
- **Builder 확인**: Library 에서 Button 원본의 Hover 를 바꾸고 Button 을 쓰는 카드 (Select · ButtonGroup · 날짜 선택기) 가 모두 따라오는지 본다.
- **Canvas · DOM 비교**: 수정 뒤의 Library 화면이 전체를 다시 그린 화면과 같다.
- **성능**: §7.3 의 장면. 카운트로 판정하고 명령 시간과 프레임은 기록한다.
- **완료 조건**: G5 및 G7·G8 변경 범위 검증.
- **되돌리기**: 갈래마다 전체 재해석으로 돌아가는 길을 남긴다. 결과가 다르면 그 갈래만 되돌린다.

### Phase 8 — Properties·AI 공통 조회와 종결

- **목적과 선행 조건**: 부품과 상태를 조회 계약에 더하고 전체 적용 범위를 확인한다. G4 · G5 가 선행이다.
- **대상**: `catalogRuntime/editContract.ts` · `creationContract.ts` (부품과 상태) · `panels/properties` · `panels/styles` (같은 조회를 읽는다) · 규칙 파일 · 스킬 · CHANGELOG.
- **계약**: 더한다 — 조회 결과의 부품과 상태. 지킨다 — `ResolvedField` 의 지금 필드, AI 의 투영 (ADR-358).
- **순서**
  1. 조회 함수가 `ComponentContract` 를 돌려주게 한다. 지금 필드는 그대로다.
  2. 상태 선택기와 Properties 가 이 조회를 읽게 한다.
  3. ADR-358이 제공하는 경우 실제 `describe` 결과를 대조한다. 아직 없으면 공통 조회와 기존 AI 호스트의 결과를 검증하고 외부 도구 연동은 미검증으로 표시한다. 가상의 도구 통과를 기록하지 않는다.
  4. 104종과 하위 부품의 적용 범위를 센다.
  5. Phase 1–7의 중복 실행 경로를 지운다. 지원 문서 판독 경로는 유지한다.
  6. 규칙 · 스킬 · CHANGELOG 를 고친다.
- **보존**: 패널과 AI의 공개 필드는 앞 단계의 승인된 계약을 따른다. 판독 전용 키는 신규 작성에 노출하지 않는다.
- **실패 반례**: 부품 계약이 다른 원본 안에 놓인 부품의 주소를 틀리게 준다. 잠긴 Library 의 부품을 편집 가능으로 답한다. Canvas 가 읽지 않는 상태를 디자인 가능으로 답한다.
- **자동 시험**: 공통 조회가 생략 배치값과 같은지 확인한다. G0–G5·G9–G12의 반례와 §2.5 여섯 항목을 모두 재실행한다. 실험 모의와 실제 브라우저 결과를 구분하고 G7·G8의 누락 여부를 대조한다.
- **Builder 확인**: §13 의 대표 컴포넌트를 한 번씩 돈다.
- **Canvas · DOM 비교**: §13.
- **성능**: 조회 비용은 ADR-358 이 잰다. 여기서는 패널을 열 때의 카운트가 늘지 않는지만 본다.
- **완료 조건**: G6 및 G7·G8 전수 검증. 필수 반례 미해결·시험 누락 0건과 원본 보존을 확인한다.
- **되돌리기**: 조회에 더한 항목을 빼면 된다.

## 13. 대표 검증 컴포넌트

| 컴포넌트                     | 보는 위험                   | 입력                                                                           | 기대 결과                                                                                                        |
| ---------------------------- | --------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Button                       | 세 면의 분리                | 목록 밖 크기 신규 입력, 비활성 설정, 라벨 변경                                 | 닫힌 목록의 신규 입력만 거절한다. 기존 값은 유지한다. 비활성은 RAC Button이 받고 글자는 Text 자식이 바뀐다       |
| ToggleButton                 | 선택과 복합 상태            | §4.4 의 작성값, `isSelected` 를 켬, Hover 미리보기                             | 네 조합의 글자색 · 배경색이 Canvas 와 Preview 에서 같다                                                          |
| TextField                    | 검증 · 설명 · 오류          | `isInvalid` 를 켜고 오류 문구를 둠, `isRequired` 와 필수 표시 방법을 각각 바꿈 | 오류 부품이 두 화면에 나타나고 뒤의 요소가 밀린다. 필수 표시를 바꿔도 검증은 그대로다                            |
| OtpInput                     | 필드 검증과 실제 오류 부품  | 정상 값 → 오류 → 정상                                                          | 정상 값에서 오류 문구가 없다 (회귀)                                                                              |
| NumberField                  | 자식 버튼의 파생            | §5.2 의 경우 표                                                                | 두 버튼의 상태가 Canvas 와 RAC 의 DOM 에서 같다. 버튼 노드의 저장값은 그대로다                                   |
| ComboBox                     | 입력 · 버튼 · 팝오버 · 목록 | 읽기 전용을 켬, 열림 표본, 목록 항목의 Hover 미리보기                          | 여는 버튼이 비활성으로 보인다. 입력칸은 비활성이 아니다. 항목의 Hover 는 항목 부품에만 쓰인다                    |
| DatePicker · DateRangePicker | 여러 부품과 읽기 전용       | 읽기 전용을 켬, Button 원본의 Hover 를 바꿈                                    | 달력 버튼이 비활성으로 보인다. 원본의 Hover 는 필드 버튼 하나에만 닿고 달력 안 버튼은 별도 경로다                |
| Slider · RangeSlider         | 공통 부품과 개별 손잡이     | 손잡이를 골라 포커스 링을 미리 봄, RangeSlider 의 두 손잡이를 차례로           | 고른 손잡이에만 링이 보인다. Preview 에서 Tab 으로 간 손잡이와 같다                                              |
| CheckboxGroup · RadioGroup   | 부모 상태와 자식 선택       | 그룹의 값을 바꿈, 그룹을 읽기 전용 · 오류로                                    | 항목의 선택이 그룹의 값에서 나온다. 항목 노드에 선택이 저장되지 않는다                                           |
| Group                        | 일반 그룹과 필드 안 그룹    | 일반 그룹에 `isInvalid` · `isReadOnly` 를 켬                                   | RAC 가 두 상태를 받는다 (`data-invalid` · `data-readonly` 가 DOM 에 남는다)                                      |
| Tabs                         | 한 값의 두 역할             | 방향을 세로로 바꿈                                                             | 배치가 두 화면에서 같이 바뀐다. Preview 에서 위 · 아래 화살표로 탭이 옮겨진다. Canvas 는 키 이동을 만들지 않는다 |
| SelectBox · SegmentedControl | 선택과 Hover · Pressed      | 선택을 유지한 채 Hover · Pressed 를 미리 봄                                    | 독립 효과가 없는 상태는 「의도한 무변화」 나 「디자인 누락」 으로 답한다. 값을 쓰면 그 상태에만 적용된다         |
| Table · Tree                 | 컬렉션 · 동적 자식          | 선택 방식을 바꿈, 행의 선택 + Hover 를 미리 봄, 데이터에 연결된 행             | 선택 동작은 RAC 가, 선택 열과 강조는 Composition 이 정한다. 반복되는 행은 template 자리 하나에 상태값을 쓴다     |
| Chart · Timeline · Calendar  | 자체 연산과 위임의 경계     | Chart 의 선택 정책, 범례 토글, Calendar 의 보이는 기간                         | Chart 의 선택은 자체 로직이고 수신 부품 표에 없다. 범례 토글과 Calendar 는 RAC 타입에 묶인다                     |

## 14. 확인하지 못한 것

- 전수조사에서 일부 패키지 차단과 의미 차이를 재현했다. G8의 독립 해석 통과, Rust·Skia 네이티브 재사용, 실제 패키지 교체·앱 출력과 Builder 이식은 미검증이다.
- §2.4는 조사 보고서와 선택적 재실행을 구분한다. 최초 D2 연구의 시점이 서로 다르므로 Phase 0에서 동일 판의 기준선을 만든다. Round 3의 합성 대조와 추가 재현은 §2.5의 범위다. 최소 복귀판 확보와 실환경 검증은 남아 있다.
- prop 으로 켜진 상태의 작성값이 Canvas 에 닿지 않는 것은 record 와 해석 결과로 확인했다. 화면 픽셀은 보지 않았다.
- 어댑터의 타입 오류는 32건을 셌지만 하한이다. RAC 에 넘기는 474곳 중 389곳이 타입 없는 값을 펼쳐 넣어 그 키는 판정하지 못했다 (§15.2).
- 상태 조합 592건의 Canvas 표시.
- ComboBox · 두 날짜 선택기의 읽기 전용 조건은 조사의 Preview 관찰이다. 설치 소스의 식은 NumberField 만 읽었다.
- 필드 안 Group 이 일반 Group 과 같은 전달 누락을 갖는지.
- Components 뷰가 값 전용 처리에서 빠진 이유는 코드 주석으로만 읽었다. 다른 이유가 있는지 이력을 보지 않았다.
- 목록 밖 크기는 명령 · AI · Code 편집이 모두 저장하고 파일도 그대로 열린다 (Phase 0 재현). Phase 1·3에서 판독과 신규 쓰기로 나누어 검증한다.
- Skia · DOM 의 갱신 수. 실제 Builder 의 프레임은 §15.4 에 적었다.
- ADR-358 의 `ComponentDescription` 필드는 그 문서에 정의가 없다. 이 ADR 의 조회 결과와 맞추는 일은 358 의 Phase 1 에서 정해진다.
- 기존 ADR 의 breakdown 은 248 · 253 의 일부만 읽었다.

## 15. Phase 0 기록 (2027-01-01)

제품 코드는 바꾸지 않았다. 시험과 기준 파일, 이 문서만 더했다. 기준 커밋은 `be599cf52c`, 문서 계약은 121이다.

### 15.1 자리와 재실행

| 위치                                            | 내용                                                                                                      |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `apps/builder/tests/adr359/*.test.ts`           | 집계 · 실패 표본 · 대조군 48건. 제목이 `FAILS NOW (Phase N, GN)` 인 것은 지금의 오동작을 고정한 것이다    |
| `apps/builder/tests/adr359/baseline/*.json`     | 승인 전 결과. 실행은 이 파일을 고치지 않는다                                                              |
| `apps/builder/tests/adr359/receivers.ts`        | type → RAC 수신 부품 119종. 설치 타입에 `satisfies` 로 묶었다                                             |
| `apps/builder/scripts/adr359-baseline-live.mjs` | 빌드한 Builder 에서 Canvas · Preview · 게시 화면 (Chrome · WebKit) 을 읽고 `baseline/live.json` 과 견준다 |

```bash
pnpm test:adr359                                  # 약 25초
ADR359_RECORD=1 pnpm test:adr359                  # 기준을 새로 쓴다 — 차이를 승인한 뒤에만
```

- 담당 Phase 가 오동작을 고치면 해당 시험이 실패한다. 결과를 이 문서의 목표와 견주고 승인 근거를 적은 뒤 기준을 새로 쓰고 제목의 `FAILS NOW` 를 뗀다.
- 감도: 공유 색 판정, Group 의 오류 전달, 「모두」 키 해석을 하나씩 바꿔 세 시험이 각각 실패하는 것을 보고 바이트까지 되돌렸다.
- pre-push 연결은 Phase 1 이 한다.

### 15.2 집계

| 항목                      | 결과                                                                                                                        | 조사와의 차이  |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------- |
| 팔레트 · 속성             | 106종 · 속성 있는 104종 · 공개 1,333 · 숨김 353                                                                             | 같다           |
| 정의                      | primitive 201 · 정의 411 · template 1,380                                                                                   | 같다           |
| 수신 부품                 | 119종 모두 설치본에 있다                                                                                                    | 같다           |
| 선택지                    | 347건 (92종): 닫힘 327 · 열림 20. 문서가 검사하는 것 4. 목록 밖 값 저장 316 · 거절 10 · 놓을 수 없어 미시험 21              | 저장 315 → 316 |
| 루트의 선택지를 잃는 원본 | 13개 · 22쌍                                                                                                                 | 같다           |
| DOM 표기를 쓰는 규칙      | 96종 1,020곳 (클래스 783 · `data-*` 438 · slot 270)                                                                         | 같다           |
| 상태 선언의 판독          | 929건 (91종): Canvas 가 읽음 122 · DOM 전용으로 등록 165 · 등록된 판독자 없음 642                                           | 처음 셌다      |
| 부품 포커스 링            | 24개 중 3개를 읽는다                                                                                                        | 같다           |
| RAC 에 넘기는 값          | 474곳. 선언되지 않은 키 1 (`CatalogToken.slot`) · 값 타입 불일치 31. 389곳은 타입 없는 값을 펼쳐 넣는다 (측정 오류 — §18.2) | 처음 셌다      |
| 웹 관련 후보              | 86종 333쌍                                                                                                                  | 같다           |

「등록된 판독자 없음」 은 Canvas 에서 빠졌다는 뜻이 아니다. 다른 자리의 칠이나 크기를 CSS 에 옮겨 적은 선언이 섞여 있다 (`stateConsumers.ts` 머리말). Phase 4 가 부품마다 가른다.

타입 오류 32건은 Phase 3 의 작업량이 아니다. 펼쳐 넣는 389곳의 공통 값 (`marker` · `renderAll` · `catalogS2RacProps`) 부터 타입을 좁혀야 나머지가 드러난다.

### 15.3 실패 표본

| 표본 (기준 파일)                                                 | 지금                                                                                                                           | 목표                                           | 담당    |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------- | ------- |
| 공유 색 (`shared-picker-color`)                                  | 원본에 쓴 색이 로드 · 저장소 생성 · 재열기에서 사라진다. 호출자의 객체도 바뀌고 동결 입력은 TypeError 다                       | 쓴 색과 입력 객체가 그대로다                   | 1 · G9  |
| 저장 디자인 시스템 (`stored-set-held` · `-active`)               | 실행판 선언 8가지를 하나씩 바꾸면 같은 파일이 V1 · V3 · V6 · V7 · V9 로 거절된다                                               | 파일은 열리고 실행 연결만 따로 판정한다        | 1 · G9  |
| 원본 기본값 (`origin-default-not-followed`)                      | 18종 62쌍에서 기록이 원본을 따르지 않는다. 새 배치는 49쌍 불일치 · 13쌍은 옛 값을 명시한다                                     | 생략한 키는 원본을 따른다                      | 2 · G10 |
| 생성 안내 (`creation-told-and-made`)                             | 생략한 9쌍과 생성이 글자를 명시하는 2쌍 (ProgressBar · Meter 의 `label`) 의 안내가 실제와 다르다                               | 안내가 실제 값과 같다                          | 2 · G10 |
| 같은 값 명시 (`stated-as-the-origin`)                            | 명령은 명시를 남기고 AI 생성과 패널은 버린다                                                                                   | 결정 10                                        | 2 · G10 |
| 목록 밖 크기 (`unlisted-size-by-way-in`)                         | 명령 · AI · Code 편집이 모두 저장한다                                                                                          | 새로 쓰기는 거절하고 파일의 값은 보존한다      | 3 · G1  |
| 실행 이름 · 슬롯 · 상태 주체 (`implementation-names` 외 2)       | 이름 하나로 10종 생성 실패 · TextArea 부품 규칙 140 → 125 · 슬롯을 받는 정의 137 → 135 · 조건부 Text 소실                      | 정의와 이동 결과가 그대로다                    | 3 · G11 |
| DOM 표기 (`rule-spelling` · `badge-dot` · `listbox-description`) | 클래스만 바꾸면 부품 규칙 2,337 → 1,806. Badge 점은 10×10 을, 비활성 설명은 색을 잃는다                                        | 치수와 칠이 그대로다                           | 4 · G2  |
| 작성 상태값 — Canvas (`authored-states`)                         | prop 으로 선택한 상태와 선택 + Hover 에서 쓴 값이 빠진다                                                                       | §4.4 의 표                                     | 4 · G2  |
| 작성 상태값 — DOM (`state-values-in-the-dom`)                    | 106종 중 85종은 닿고 17종은 닿지 않는다. 4종은 표본이 요소를 그리지 않았다                                                     | 상태를 받는 부품의 요소에 닿는다               | 4 · G2  |
| Group · 필드 버튼 (`group-states` · `field-buttons`)             | 오류 · 읽기 전용이 Group 요소에 없다. NumberField 등의 버튼은 DOM 만 비활성이다                                                | 두 소비자가 같다                               | 4 · G3  |
| 이벤트와 변수 (`array-variables` 외 4)                           | 단일 키 · 전체 선택 · FileList 가 배열 변수에 들어가지 않는다. 값 없는 요청이 나가고 저장한 파일 · 날짜가 다른 값으로 돌아온다 | §3.8                                           | 5 · G12 |
| 모듈과 환경 (`entries-without-a-package` · `environment-judges`) | 진입점 14개 중 RAC 없이 8개, React 없이 12개가 실패한다. 시간대나 `URL` 이 없으면 옳은 값을 틀렸다고 한다                      | 공통 경로가 독립으로 돌고 환경 오류를 구분한다 | 5 · G8  |

**새로 찾은 것 — DOM 쪽 상태값 누락.** 닿지 않는 17종은 ActionBar · Menu · Disclosure · ActionMenu · ToggleButton · Autocomplete · FileTrigger · Dialog · Command · AlertDialog · CustomDialog · FullscreenDialog · Sheet · Popover · PreviewTrigger · ContextualHelp · Tooltip 이다. 자기 상자가 없는 묶음 (여는 버튼과 본체) 이 섞여 있어 17종 모두가 결함은 아니다. ToggleButton 은 결함이다. 그룹 안의 ToggleButton 도 같은 모양의 `GroupToggleFrame` 을 지나므로 Phase 4 가 함께 확인한다. 지금은 상태값을 쓰는 화면이 없어 명령과 AI 로 쓴 문서에서만 드러난다.

부모의 비활성과 자식의 명시값 (`parent-disabled`) 은 §5.3 의 행렬과 같고 두 소비자가 일치했다. 중간에 Frame 을 둔 경우도 같다. 이 결과는 지켜야 할 기준이다.

### 15.4 성능 기준선

같은 장면을 새 workspace 에서 두 번 돌려 카운트가 같았다. Node · 실제 Rust 배치 · Apple Silicon · 부하 평균 약 2. 시간은 방향만 본다.

| 장면 (Button 원본의 Hover 배경을 다시 쓴다) | record | resolver 방문 | 배치 입력 | 의존 탐색 | 배치 호출 · Rust 방문 | 시간 (ms) |
| ------------------------------------------- | -----: | ------------: | --------: | --------: | --------------------- | --------- |
| Library                                     |  3,613 |         3,613 |     3,613 |         0 | 3 · 402               | 295 · 287 |
| Library + 관계없는 컴포넌트 50              |  3,813 |         3,813 |     3,813 |         0 | 3 · 402               | 288 · 286 |
| Library + 관계없는 컴포넌트 200             |  4,413 |         4,413 |     4,413 |         0 | 3 · 402               | 303 · 304 |
| Button 21                                   |     74 |           105 |        74 |        74 | 1 · 1                 | 21 · 17   |
| Button 21 + Switch 30                       |    254 |           375 |        74 |       254 | 1 · 1                 | 19 · 18   |
| Button 21 + Switch 90                       |    614 |           915 |        74 |       614 | 1 · 1                 | 22 · 21   |
| Button 300                                  |    901 |         1,201 |       901 |       901 | 1 · 1                 | 96 · 91   |
| Library 에서 되돌리기 · 다시 실행           |  3,613 |         3,613 |     3,613 |         0 | 3 · 402               | 272 · 273 |

- Library 에서 다시 그려야 하는 record 는 81개다. 관계없는 컴포넌트를 더하면 방문이 그만큼 는다.
- 일반 페이지의 시간은 관계없는 Switch 를 더해도 거의 같다. 색인의 이득은 작을 수 있다 (§7.2).
- 미리보기 (`previewRecord`) 를 켜고 끄는 데 배치 호출은 Library 6 · 그룹 안 Button 2 · Select 의 버튼 2 이고 문서 · History · 저장은 그대로다.
- **실제 Builder** (production 빌드, Chrome 159, DPR 1, CPU 제한 없음, 보이는 창): 20회 쓰기의 frame p50 16.7 · p95 133 ~ 134 · p99 133 ~ 151 ms, 명령 중앙값 141 ~ 145 ms. 쓰기마다 한 프레임이 길다. 사용자 Chrome 의 4배 제한에서는 재지 않았다.

### 15.5 G7 · G8 의 기준

- **환경**: Chrome 159 · WebKit 27.2 · page 폭 1,920 · DPR 1 · en-US · Asia/Seoul · `spectrum2`. RAC 는 `^1.22.1` 로 요청해 1.22.1 이 설치됐고 patch 셋의 sha256 은 `baseline/installed.json` 에 있다.
- **원본과 조작**: §13 에서 고른 17개 표본을 고정 id 로 놓는다. 편집 → 되돌리기 → 다시 실행, `shadcn` 전환과 복귀, IndexedDB 재열기 뒤 문서가 같았다. 게시 화면에서 Tab · Shift+Tab, Hover, NumberField 의 위 · 아래 키, Tabs 의 방향키, RangeSlider 의 둘째 손잡이를 조작했다.
- **허용차**: 상자는 1 CSS px. 색 · 이름과 역할 · 상태 · 포커스 순서 · 조작 결과는 같아야 한다.
- **지금의 결과**: Preview 와 게시 화면이 같고 화면 오류는 0이다. 상자는 Canvas · Chrome · WebKit 이 허용차 안에서 같다. 다른 것은 위 표의 필드 버튼과 ToggleButton 상태값이다. 두 번째 실행도 기준과 같았다.
- **G8 표본**: DOM 없는 Node 에서 1,686쌍을 왕복해 공개 1,333쌍이 모두 같았다. 숨김 셋 (`Checkbox` · `Switch` · `Tree` 의 `variant="emphasized"`) 은 옛 값 전환이다. 문서 층 351개 파일이 직접 부르는 UI 패키지는 `document/colorValue.ts` 의 `react-stately` 하나다. 브라우저 전역은 `crypto` · `btoa` · `navigator` 셋이 환경에 따라 없을 수 있다.

### 15.6 G0 판정

**통과 (2027-01-01).** 모집단 · 대조군 · 실패 표본과 담당 단계 · G7 · G8 기준을 고정했고 성능 카운트는 두 번 같았다. 사용자 결정은 셋 모두 권장안이다 — 1 역할로 나눔 · 5 열린 20건을 빼고 327건을 닫음 · 7 미지원 버전 거절 유지. Phase 1 앞에는 결정 2 (RAC 버전 고정) 가 남았다.

### 15.7 남은 것

- 표본에 없는 §13 의 항목: Table · Tree · Chart · Calendar 의 실제 화면 조작, SelectBox, 화면 읽기 프로그램, 실제 기기.
- Canvas 픽셀은 이 기준에 넣지 않았다. G3 하니스 (`pnpm gate:g3-ratchet`) 가 본다.
- 최소 복귀판은 Phase 1 이 지정한다.
- 이 Phase 의 산출물은 독립 판독을 받지 않았다.

## 16. Phase 1 기록 (2027-01-01)

기준 커밋은 `8d782b3061` 이고 문서 계약은 121 그대로다. 사용자 결정 2 는 권장안 (검증한 판으로 고정) 이다. 잠금 파일은 요청 표기만 바뀌고 설치되는 판은 같다.

### 16.1 바뀐 동작

| 대상                 | 전                                                          | 지금                                                                                                                      |
| -------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| ColorPicker 의 색    | 원본에 쓴 색이 열 때 사라졌다. 쓰는 명령은 거절됐다         | 원본 · 배치 · 자손 어디에 썼든, 공유를 켰든 껐든 남는다. 색이 아닌 값은 전과 같이 버리거나 거절한다                       |
| 여는 문서            | 옛 값 전환이 호출자의 객체를 고쳤다. 동결된 문서는 예외였다 | 바뀐 항목만 새 객체로 만든다. 저장소는 검사한 문서를 저장한다                                                             |
| 저장된 디자인 시스템 | 실행판의 규칙표 · 수신 이름 · 배치 코드로 온전한지 판정했다 | 계약 121 에 고정한 규약으로 판정한다. 실행판은 「그릴 수 있나」 만 따로 답한다                                            |
| 그릴 수 없는 한 벌   | 파일을 거절했다                                             | 열리고 남는다. 이름 · 토큰 수정과 복사, 되돌리기가 된다. 적용은 안 되고, 테마가 가리키면 게시와 납품을 까닭과 함께 막는다 |
| 준비에 실패한 한 벌  | 게시물이 안내 없이 기본 모양으로 나갔다                     | 게시하지 않는다                                                                                                           |

- **공유 색을 고친 방법.** §12 는 전환 판정이 대상의 유효 문맥을 읽게 하자고 적었다. 확인해 보니 삭제 규칙 자체가 낡았다. 값을 읽는 곳이 없던 때의 규칙인데 ADR-349 에서 공유 모드의 시작 색으로 다시 쓰이게 됐다. 그래서 색이면 문맥과 상관없이 보존한다. 문맥으로 가르면 공유를 끄는 순간 다음 열기에서 색을 잃는 경로가 남는다. `LOAD_REWRITES_VALUE` 검사는 그대로다.
- **고정한 규약** (`designSystem/generated/storedRuleContract.ts`). 유형별 규칙 전체, 교체 거절 목록, 공유 루트, 조건 어휘와 읽는 곳, 토큰 이름을 담는다. 같은 버전은 다시 쓰지 않으며 시험이 지문을 대조한다. `validate.ts` 의 검사 하나를 두 규약이 같이 쓴다.
- **게시물에는 싣지 않는다.** 방문자가 받을 파일이 57 KB (gzip) 늘어 Publish 빌드에서 뺐다. 게시물은 그것을 만든 Builder 와 같은 판이라 실행 규약과 내용이 같다.
- **이름 연결은 하지 않았다.** 옛 선택자를 새 선택자로 잇는 일은 부품 역할이 생기는 Phase 4 의 몫이다. 지금은 없는 자리를 찾아 알리기까지다.

### 16.2 최소 복귀판

Phase 1 의 제품 코드는 판독 수정뿐이라 이 판을 최소 복귀판으로 쓴다. 커밋 전 작업 트리에서 빌드했으므로 내용으로 식별한다. 커밋한 뒤 `git rev-parse <커밋>:packages` 가 아래와 같으면 같은 판이다.

| 항목                          | 식별자                                     |
| ----------------------------- | ------------------------------------------ |
| `packages` (git tree)         | `8d1e2038be109bd52bf146d3060430e5cec01b63` |
| `apps/builder/src` (git tree) | `818e9cae99c19c966744ce77814d04e46d9dc18c` |
| `patches` (git tree)          | `76d81c052ec48d5f6d9f6a7230283f3194bae126` |
| `pnpm-lock.yaml` (git blob)   | `ce7d47045830c404779a10081a6ae4d5474b623c` |
| 읽는 계약                     | 121                                        |

`adr359-return-live.mjs` 가 복귀판과 후보판을 같은 주소 · 같은 브라우저 저장소에서 번갈아 연다. 후보판은 실행판의 CardPreview 선택자만 바꾼 빌드다. 두 방향 모두 저장소와 JSON 파일을 따로 지났고, 고친 두 값 (Button 글자 · 쓰지 않는 한 벌의 토큰) 밖의 차이는 0이었다. 결함 비교판 (`be599cf52c` 의 제품 코드) 은 같은 파일에서 색을 잃어 확인이 실제로 걸러 내는 것도 보였다.

### 16.3 시험과 게이트

- 무작위 시험 (`adr359LoadKeepsAuthored.property.test.ts`): 공유 · 일반 원본 × 배치와 재정의 × 공유 생략 · true · false · mask × 색 × 동결 여부. 열기, 저장소 생성, 재열기 뒤 쓴 값과 준 객체가 같다.
- 실행판 선언 9가지를 바꿔도 활성 · 비활성 파일이 모두 쓴 그대로 열린다. 손상 표본 6가지는 전과 같은 검사로 거절되고 교체는 0회다.
- pre-push 가 계약 경로를 건드린 push 에서 `pnpm test:adr359` 를 돌린다 (약 25초). 통과 1회와, 기준 한 줄을 바꿔 막히는 것을 확인했다.
- 기준을 새로 쓴 파일은 7개다. 고친 결과가 4개 (`shared-picker-color` · `stored-set-held` · `-active` · `installed`), 따라 바뀐 것이 3개다. `layer-needs` 는 쓰지 않게 된 전역 하나가 빠졌다. `inheritance` · `origin-default-not-followed` 는 62쌍이 63쌍이 됐다. ColorPicker 원본의 색을 이제 쓸 수 있어 나머지와 같은 상속 문제가 드러난 것이고 Phase 2 가 함께 고친다.
- Phase 0 의 화면 기준 (Canvas · Preview · 게시 화면, Chrome · WebKit) 은 그대로 통과했다.
- 비용: 저장 한 벌의 판독 1회 9 ms (첫 번째 30 ms), 실행판 대조 8 ms. 노드 5,000개 문서 열기는 중앙값 33.7 → 34.9 ms. Library 편집 명령은 145 → 149 ms 로 측정 편차 안이다. 검증 방문은 한 벌에 2회 (규약마다 1회) 이고 게시물은 1회다.

### 16.4 판독과 독립 확인

- 판독: 고칠 것 1건 — 색이 아닌 값을 가진 121 문서가 새로 거절됐다. 잠복 1건 — 같은 id 의 이전 등록이 남았다. LOW 1건 — 일시적 실패가 게시를 계속 막았다. 셋 모두 고쳤고, 수리 검증에서 수정 전 코드와 1,050건을 대조해 막을 문제 0건으로 닫았다.
- 독립 확인: 색 편집, 저장 한 벌의 추가 · 수정 · 적용 · 게시, 후보판에서 가져오기, 내장 shadcn 게시를 화면에서 조작했다. 실패 1건 — 게시 거절 안내가 두 번째 누름부터 나오지 않았다. 고친 뒤 live 스크립트가 다시 누르는 것까지 본다.

### 16.5 G9 판정과 남은 것

**G9 통과 (2027-01-01).** G7 · G8 은 판독 범위만 확인했다.

- **개발 흐름의 제약.** 내장 한 벌이 바꾸는 유형 (shadcn 은 9종) 의 기본 규칙에 새 선택자나 조건을 더하면 그 사본을 계약 121 로 저장할 수 없다. `adr359StoredContract.test.ts` 가 막고 계약 버전을 올리라고 알린다. 얼마나 자주 걸릴지는 재지 않았다.
- **기존 문제, 고치지 않음.** Style 을 고른 직후 (약 0.5초 안) 게시하면 이전 모양으로 나간다. 실패 안내의 쿨다운이 디자인 시스템 이름을 구분하지 않아 5분 안의 다른 실패를 숨긴다.
- CPU 4배 제한과 실제 기기에서는 확인하지 않았다.

## 17. Phase 2 기록 (2027-01-02)

문서 계약은 121 그대로고 저장 형식 · 마이그레이션 코드는 없다. 사용자 결정 10 은 「직접 고른 값을 지킴」 이다.

### 17.1 값의 순서

자기 값 > 표시 상태 > Form 문맥 > library patch > 프로젝트 기본값 > root template 의 literal > definition 기본값. root 가 키를 `{key}` 바인딩이면 바인딩이 기본값을 전달한다. 잠금 해제한 원본 copy root 가 라이브러리와 다른 값을 가지면 그 값을 유지하고, Library 페이지에서 기본값을 쓰면 그 값을 되돌려 새 기본값이 보이게 한다 (`document/originRootDefaults.ts`).

### 17.2 바뀐 동작

| 대상                          | 전                                                                              | 지금                                               |
| ----------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------- |
| 원본의 프로젝트 기본값        | root 에 literal 이거나 없는 키는 패널만 새 값이고 Canvas · DOM 은 옛 값이었다   | 고르지 않은 배치가 패널 · Canvas · DOM 에서 따른다 |
| 원본과 같은 값을 직접 고름    | 저장하지 않거나 지웠다 (2026-10-12 요청의 「처음 값으로 되돌리면 재정의 제거」) | 남는다. 지우는 것은 「기본값으로」 뿐이다          |
| 배치한 Form 의 버튼 · Menubar | 버튼의 reset · submit 과 Menubar 의 `aria-label` 이 배치에 닿지 않았다          | 닿는다                                             |
| 원본 기본값을 두 번째로 바꿈  | 라벨처럼 안쪽 부품에 묶인 값과 표시 여부가 새로고침 전까지 첫 값에 머물렀다     | 바로 따른다 (영향받는 root 를 다시 해석한다)       |
| 생성 안내 (AI)                | 안내한 기본값과 실제 생성 결과가 9쌍 달랐다                                     | 생성 결과와 프로젝트 기본값을 안내한다             |

### 17.3 시험

- `adr359Inheritance.property.test.ts`: 8가지 type · key × 기본값 (두 경로) · 배치 값 · 초기화 · 잠금 해제 · 원본 편집 · undo · redo. 패널 · Canvas · DOM · 재개방과 그려진 부품이 같다. 300회 1번, 평소 25회.
- `adr359DefaultDraws.test.ts`: 놓을 수 있는 모든 원본의 모든 key 에서 기본값을 쓰고 · 다시 쓰고 · 지우고 · undo · redo 한 live 기록이 재개방과 같다 (set 877 조합). 「Push changes to component」 와 원본 초기화도 같다. 수리 전에는 어긋난 키가 있었고 Phase 1 상태에서도 있었다 (기존).
- `adr359GroupReset.test.tsx`: RadioGroup · ToggleButtonGroup · Tabs 의 선택 행 「기본값으로」 가 own 을 지운다.
- `tests/adr359/values.test.ts` 의 Phase 2 실패 표본 3건을 단언으로 바꿨다. `pnpm test:adr359` 48/48.
- shared 5,244 · builder runtime + 속성 패널 + Preview 9,494 통과. builder unit 전체와 browser · parity 는 수리 전에 돌렸고, 남은 실패 2건은 이번에 손대지 않은 파일이다.

### 17.4 판독과 독립 확인

- 판독: CRITICAL 1 (Library 페이지에서 쓴 기본값을 복원 op 가 덮음) · HIGH 3 (기본값을 되돌리면 step 이 중단, 그 시험 실패, 그룹 선택 행의 「기본값으로」 가 동작 안 함). 넷 모두 고치고 각각 수정을 빼면 실패하는 것을 확인했다. LOW 4건은 남겼다.
- 독립 확인 (수리 전 빌드, Chrome): 명시 · 원본 따름 · 초기화 · undo · 재개방 · focus 만으로 쓰기 0 이 모두 통과했다.
- 수리 검증: 새 시험 통과 + host 134개에 중첩된 원본의 기본값 sweep 에서 차이 0. 막을 문제 0건.
- 실제 Builder (수리 후 빌드): RadioGroup 선택 → 「기본값으로」 → own 없음. Library 에서 Carousel 의 Page indicators 를 켜면 Home Canvas 와 Preview 에 나타나고, 기본값을 끄면 둘 다 사라진다 (끄는 쪽은 console 의 명령으로). copy root 에 자기 값이 있는 InlineAlert 의 원본 `variant` 행을 화면에서 `positive` 로 쓰면 배치도 `positive` 다. Phase 0 화면 기준 대조는 수리 후 빌드에서 통과했다 (Library 편집 명령 150 ms — Phase 1 은 149 ms).

### 17.5 G10 판정과 남은 것

**G10 통과 (2027-01-02).** 단 §12 의 실제 확인 가운데 다음은 하지 않았다.

- 안내가 어긋났던 9쌍을 Builder 화면에서 하나씩 조작하지 않았다 (시험으로만 확인).
- 재해석 횟수와 직렬화 차이는 따로 적지 않았다. 직렬화에서 달라지는 것은 원본과 같은 값을 직접 고른 `set` 이 남는 것이다.
- CPU 4배 제한과 실제 기기에서는 확인하지 않았다.

**기본값 편집 비용** (Node · 배치 엔진 없음 · 20회 중앙값, 방향만 본다). 영향 root 재해석 / 이전의 값 계획: Button 21 개 4.7 / 10.7 ms, Button 21 + Switch 90 개 20.4 / 15.7 ms, Button 300 개 56.7 / 135.1 ms.

## 18. Phase 3 기록 (2027-01-02)

문서 계약은 121 그대로고 저장 형식 · 마이그레이션 코드는 없다. 사용자 결정 1 · 2 · 5 를 적용했다.

### 18.1 바뀐 것

| 대상                  | 전                                                                                                  | 지금                                                                                                                                                                                                   |
| --------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 정의                  | 렌더러 · RAC export · Skia 이름이 바뀌면 10종이 생성에 실패하고 TextArea 부품 규칙이 140 → 125 였다 | 정의 411개와 template 1,380개가 변경 전과 바이트까지 같고, 어긋남은 `runtime/executionConformance.ts` 가 알린다                                                                                        |
| 상태 주체 · 슬롯      | 설치본 상태 표 · RAC 슬롯 표를 바꾸면 조건부 Text 가 사라지고 슬롯 정의가 줄었다                    | `document/stateProviders.ts` · `document/slotTypes.ts` 가 문서의 선언이다                                                                                                                              |
| 닫힌 선택지의 새 쓰기 | 명령 · AI · Code 가 목록 밖 값을 저장했다                                                           | `catalogRuntime/newValueCheck.ts` 가 거절한다 (`VALUE_NOT_LISTED`). 파일에 있는 값 · 문서 값을 옮기는 명령 (`movesValues`) 은 지킨다. 언어 · 시간대 · 창 이름은 열린 목록, 아바타 크기는 제안 목록이다 |
| RAC 전달              | 타입 없이 넘겼다                                                                                    | 수신 표 `runtime/receivers.ts` 하나에 `satisfies` 로 묶었다. 남은 예외는 어댑터 옆에 이름과 이유를 적었다                                                                                              |
| D2 게이트             | type 에 S2 가 있으면 S2 타입만 봤다                                                                 | 키마다 S2 · 수신 부품 · 출처로 판정하고, S2 밖 선택지 값은 `CATALOG_D2_VALUE_EXTENSIONS` 에 적는다                                                                                                     |

### 18.2 측정 정정

§15.2 의 「타입 없는 펼침 389곳」 은 측정 오류였다. JSX 속성 타입이 `any` 로 읽혀 검사 없이 센 것이다. 고친 시험으로는 전 30곳 · 후 24곳이고, 수신 타입이 거절하는 전달은 74 → 55행이다 (예외로 적은 키 30, `marker` 의 `slot` 7, 풀리지 않은 generic 18).

### 18.3 시험과 판독

- shared 5,248 · publish 178 통과. builder unit 의 남은 실패는 이번에 손대지 않은 두 파일 (`catalogHistoryLabels` · `chromeTokenUse`) 이다. `pnpm test:adr359` 48/48, preflight 13/13.
- 판독 HIGH 2 (잘라내기 → 붙여넣기 거절, Detach 거절), 수리 검증 HIGH 1 (페이지 복제 · 컴포넌트 삭제 거절) 을 고쳤다. Menu 크기 XL 의 Detach 거절 (`PROP_CHOICE_MISMATCH`) 은 이번 변경 전부터다 — 새 값 검사를 건너뛴 `root.execute` 에서도 같은 거절이고 `graph.ts` 는 바꾸지 않았다.
- 이름을 바꾼 선택지 값이 없는 옛 시험 입력 (`value-desc`) 은 목록의 값으로 바꿨다.

### 18.4 남은 것

- `catalogS2RacProps` · `hiddenRacProps` 는 키가 문서에서 와서 타입을 붙이지 않았다.
- `executionConformance.ts` 는 시험으로만 부른다 (빌드를 막는 것은 그 시험이다). 201종의 실행 이름을 하나씩 바꾸면 201번 모두 알린다.
- 목록 밖의 옛 값이 프로젝트 컴포넌트의 slot 내용에 있으면 그 컴포넌트를 새로 놓을 때 거절될 수 있다 (`ownSlotContents` 가 값을 복사한다). 재현은 하지 않았다.
- G1 의 색 파서를 통한 간접 React 로드는 `tests/adr359/boundary.test.ts` 의 진입점 · 의존 기준이 본다 (변화 없음).

### 18.5 실제 Builder (2027-01-02 · Chrome headless · CPU 제한 없음)

- Button · Select · TextField 의 선택 목록이 변경 전 기준과 같고, 고른 값이 문서 · Canvas · Preview 에 따라온다.
- Code 보기의 목록 밖 값은 문서와 History 를 바꾸지 않고 거절한다. 열린 목록 (창 이름 · 언어 · 시간대) 과 아바타 크기는 저장된다.
- Duplicate · Detach · 복사 · 잘라내기 뒤 붙여넣기 12가지에서 안내가 없었다.
- 조건부 Text 를 가진 Button 을 Frame 으로 옮겨도 Preview 의 상태 표시가 유지되고 Menu 의 슬롯 채움이 남는다.
- 확인하지 않은 것: 이동 뒤의 Canvas 시각 판정 (캡처의 Canvas 쪽이 비어 판정 불가), Select 의 trigger 삭제 거절 (자동화에서 Delete 키가 닿지 않음 — 이 검사 코드는 바꾸지 않았다), CPU 4배 · 실기기.

## 19. Phase 4 기록 (진행 중 · 2027-01-02)

사용자 결정 4 — **지금 DOM 의 표 순서** (상태 행이 인스턴스·원본 범위보다 먼저다).

### 19.1 바뀐 것 (상태 쪽)

- 상태 표 `document/stateTable.ts` — 행 순서 · 막는 상태 · 행을 겹칠 때 축약이 앞 개별 속성을 덮는 규칙. 선택자 · DOM 속성은 `runtime/stateStyles.ts` 에만 있다 (생성 시트 바이트 동일 58,561).
- `runtime/drawnState.ts` + `CompositionRoot.drawnRecord` · `drawnInputs` — Canvas 는 유효 상태 (prop · 파생 · `displayState`) 에 맞는 작성 상태값을 기본값 위에 겹쳐 그린다. `record.visual` 은 그대로다 (DOM inline · 패널). `canvasBinding.ts` 와 배치 (`recordStyle`) 가 쓴다.
- `catalogForwardHandlers` 가 상태값 속성·변수도 안쪽 요소로 넘긴다 — ToggleButton (단독 · 그룹) · ActionBar · Disclosure 의 DOM 에 작성 상태값이 닿는다.

### 19.2 확인

- `adr359DrawnState.test.ts` (unit) · `tests/parity/adr359StateRows.browser.test.ts` (Chromium: 여섯 상태 조합의 글자색 · 배경 · 글자 크기 · 위 테두리 · 높이) · `test:adr359`.
- 기존 문제: 작성 `borderWidth` 는 DOM 상자를 키우고 Canvas 상자는 키우지 않는다 (ToggleButton 36 / 32, 상태값 없이도 같다).

### 19.3 남은 것

- 선택자 분리 (§12 순서 1·5) · G2 판정. `rulePaint` · `quietStyles` 의 조건 입력은 아직 상태 이름이다.
- 실제 엔진에서 상태값의 글자 크기 · 여백이 켜고 끌 때 배치에 돌아오는지 (`computedFontSize` 상속 포함) 는 높이만 봤다.
- 상태값이 닿지 않는 type 의 개별 판정, Slider 손잡이의 Canvas 포커스 링, 37건 분류, 자식 상태 파생 (G3), 실제 Builder 확인 · 판독.

### 19.4 선택자 분리 (2027-01-02)

사용자 결정: **설계대로 전환** (지금 표기를 고정 어휘로 두는 안 대신 중립 이름).

- 규칙의 원본 (`NEUTRAL_RULES_TABLE` · `rule/*.ts`) 은 `@부품` · `@.자기 부품` · `{조건}` · `{slot=…}` 로 적는다. 웹 선택자는 `catalog/connection/webSelectors.ts` 가 만든다. `div` · `svg` · `td` 같은 요소 이름은 그대로다.
- DOM · CSS 생성기는 연결한 표 (`COMPONENT_RULES_TABLE` · 활성 한 벌의 `table`), 문서 쪽 (정의 생성 · 해석 · Canvas) 은 `activeNeutralRulesTable()` · `library.rules` 를 읽는다.
- 저장된 디자인 시스템은 계약 121 표기 그대로다. 읽을 때 `neutralRules` 로 옮기고 표는 다시 연결해 만든다.
- 확인: 연결한 표 · 생성 CSS (`generate:css`) · 정의 411 · template 1,380 dump 가 전환 전과 바이트로 같다. class · slot · data 표기를 바꾼 모의에서 정의 · template · Badge 점 크기 · ListBox 설명 색이 그대로다 (`tests/adr359/definitions.test.ts`).
- 시험: shared 5,253 · rendering 4,520 · builder 단위 16,330 (실패 2 는 이전부터) · ADR-359 48 · Chromium parity 101 파일 (부하에서 실패한 두 건은 단독 재실행 통과) · `codex:preflight` 13/13.

남은 것: `rulePaint` · `quietStyles` 의 상태 입력은 아직 상태 이름이다. DOM 쪽 코드의 클래스 이름 (`domBinding` · 컴포넌트) 은 연결을 거치지 않는다. 자식 상태 파생 (G3), 실제 Builder 확인 · 판독.

### 19.5 자식 상태 파생 (G3 일부, 2027-01-02)

- 파생 표 `runtime/partStateDerivation.ts` (`PART_STATE_ROWS`): ButtonGroup · ActionButtonGroup/Toolbar · FileUpload · 필드 버튼의 비활성, ComboBox · DatePicker · DateRangePicker · NumberField 의 읽기 전용, NumberField 의 범위 끝. 필드 플래그는 상속값 (frame · page) 까지 읽는다.
- DOM 은 읽기 전용 · 범위 끝을 prop 으로 넘기지 않는다 (`_racDisabled`) — RAC 가 방문자의 값 변경을 따라 다시 정한다. 넘기면 최댓값에서 내려도 증가 버튼이 비활성으로 남는다 (원복 RED 확인).
- 일반 Group 은 `isInvalid` · `isReadOnly` 를 RAC prop 으로 받는다.
- 시험: `tests/adr359/states.test.ts` (버튼 Canvas = DOM, 편집 · frame 전환, 방문자 조작). 기준 파일 `field-buttons` · `group-states` 를 §5.2 의 기대값으로 다시 적었다.

Builder 확인 (구현자, Playwright Chrome, 5174): NumberField 값 100 에서 증가 버튼이 Canvas record · Preview 모두 비활성, Preview 에서 ↓ 로 99 가 되면 활성, End 로 다시 비활성. 값 50 읽기 전용은 두 버튼, 읽기 전용 ComboBox 는 여는 버튼이 양쪽 비활성. Group 오류는 Preview 요소에 `data-invalid`. 콘솔 오류 0.

남은 것: 표로 옮기지 않은 파생 (Select 여는 버튼 `pickerPart`, 항목 그룹, 도움말 부품), §5.3 나머지 행의 화면 대조 (Checkbox/Radio 항목의 내부 버튼 · Slider 손잡이 · 필드 안 DateInput 은 속성 대조만으로는 판정하지 못했다), G7 · G8, `gate:g3-ratchet`, evaluator · 판독.

### 19.6 판독 · 독립 확인 (2027-01-02)

게이트 · evaluator · 판독을 선택자 분리와 합쳐 한 번 돌렸다.

- 고친 것: 시각 비교 게이트의 SideNav 18건 (`sideNav.ts` `rowParts` 가 연결한 표를 중립 이름으로 찾았다). 상태값의 글자색 · 상속 글자값이 안쪽 Text · Icon 에 닿지 않음 (판독 HIGH = evaluator FAIL — `catalogStateInherited`). 상태 글자 크기의 줄바꿈 높이 (측정 경로가 `drawnInputs` 를 읽는다). 상태 `borderWidth` 가 rest 의 변별 두께를 덮지 않음. 수리 검증에서 나온 HIGH: 상태를 켜고 끌 때 안쪽 글자 상자가 다시 배치되지 않음 (`sendStateParts` — 상태 행이 있는 record 의 하위를 엔진에 다시 보낸다).
- 확인: 판독자의 증분 probe 전 경우가 새로 연 결과와 같다. 시각 비교 게이트 1,314 실패 0. ADR-359 51 · shared 5,253 · parity `adr359StateRows` 통과. 실제 Builder 에서 선택한 ToggleButton 의 빨간 대문자 · 자간이 Canvas 와 CSS 에서 같다.
- 기존 문제 (고치지 않음): SearchField 읽기 전용의 지우기 버튼이 Canvas 에서 활성, 비활성 라벨은 작성한 상태색을 두 쪽 다 반영하지 않음.

### 19.7 남은 항목 (2027-01-02)

**§5.3 화면 대조.** CheckboxGroup · RadioGroup · ToggleButtonGroup · SegmentedControl · Slider · RangeSlider · Select · TimeField · DateField · SearchField · Form · Tabs 를 비활성 · 오류 · 읽기 전용으로 놓고 실제 Builder 의 Canvas 와 CSS 화면을 눈으로 대조했다 (1600×1300, Chrome). 눈에 보이는 차이는 없었다. 포인터 · 키보드 조작은 하지 않았다.

**파생 표.** 항목 그룹의 비활성 · 오류, SearchField 부품, 도움말 부품, picker 부품을 `PART_STATE_ROWS` 로 옮겼다. 16종 × 네 상태의 `derivedProps` 덤프가 옮기기 전과 바이트로 같다. 상속 (frame · page · Skeleton) 과 선택 체크박스 · 문맥 버튼은 부모 값의 전달이 아니라 표 밖에 둔다.

**Slider 손잡이의 포커스 링.** Canvas 가 Slider 규칙의 손잡이 선언을 읽는다 (`catalogStateOutline`). 손잡이 상태가 `focusVisible` 인 record 에서 2px 링이 그려진다. 이 상태를 켜는 화면은 Phase 6 의 미리보기라 Builder 에서 눈으로 보지는 못했다.

**조사의 「전용 표현 없음」 37건 분류.** S2 설치본과의 대조는 하지 않았다.

| 항목                                                                                                                                                                                                   | 분류                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| 읽기 전용: Calendar · RangeCalendar · CheckboxGroup · RadioGroup · ColorField · ComboBox · DateField · TimeField · DatePicker · DateRangePicker · NumberField · TextArea · TextField · TokenField (14) | 동작만 바꾸는 상태 — ComboBox · 두 DatePicker · NumberField 의 버튼은 §19.5 의 파생으로 비활성 모양을 갖는다 |
| 필수: Checkbox · Switch · OtpInput (3)                                                                                                                                                                 | 의도한 무변화 — 표시는 상위 라벨의 `necessityIndicator`, OtpInput 은 `none` 지정                             |
| 진입 · 퇴장: SelectionIndicator 2 · TabPanel 2                                                                                                                                                         | 연결하지 않는 기능                                                                                           |
| 빈 상태: ColorSwatchPicker · SelectBoxGroup · SideNav (3)                                                                                                                                              | 연결하지 않는 기능                                                                                           |
| 묶음의 호버: FilterChip · StepList · TableHeader (3)                                                                                                                                                   | 의도한 무변화 — 호버 모양은 안쪽 부품이 갖는다                                                               |
| LinkButton 현재 · SliderThumb 포커스 (2)                                                                                                                                                               | 의도한 무변화 — 각각 Button 표시 · `focusVisible` 링이 맡는다                                                |
| 누름 · 호버: Column · SideNavItem · SideNavItemContent · SideNavItemLink 누름, Step 호버 · 누름 (6)                                                                                                    | 미검증                                                                                                       |
| CalendarCell 범위 밖 · OtpInput 칸의 오류 (2)                                                                                                                                                          | 미검증                                                                                                       |

「디자인 누락」 으로 판정한 줄은 없다.

**상태값이 DOM 에 닿지 않는 type 14종** (Menu · ActionMenu · Autocomplete · FileTrigger · Dialog · Command · AlertDialog · CustomDialog · FullscreenDialog · Sheet · Popover · PreviewTrigger · ContextualHelp · Tooltip): 모두 자기 상자가 없는 묶음이다 (DOM 의 첫 요소는 여는 버튼이나 안쪽 부품, FileTrigger 자신의 요소는 숨은 input). 의도한 무변화 — 상태값은 상자가 있는 부품에 쓴다. 이 묶음 record 의 Canvas 칠은 보지 않았다.

남은 것: G7 · G8 (§19.8).

### 19.8 G7 · G8 (Phase 4 의 시각 · 파생 범위, 2027-01-02)

후보는 `6467c31b40` 의 하니스 빌드다. Chrome · WebKit, en-US.

**G7 기준 대조** (`adr359-baseline-live.mjs`, §15.5 의 17개 표본). 편집 → 되돌리기 → 다시 실행, `shadcn` 전환과 복귀, IndexedDB 재열기 뒤 문서가 같고, Preview 와 게시 화면이 같으며 화면 오류가 0 이다. 상자 · 이름과 역할 · 포커스 순서는 기준과 같다. 기준과 다른 것은 아래 셋뿐이다.

| 항목 · 표본                                                           | 조건           | 기준            | 지금                                            | 사유 · 근거                     |
| --------------------------------------------------------------------- | -------------- | --------------- | ----------------------------------------------- | ------------------------------- |
| 필드 버튼 (`number-end` · `number-read` · `combo` · `date`, 두 한 벌) | Canvas         | 활성            | 비활성 (DOM 과 같음)                            | §5.2 · §5.3, §15.3 의 실패 표본 |
| `toggle` 의 작성 상태값                                               | Preview · 게시 | 칠에 반영 안 됨 | 작성한 색이 선택 · Hover · 선택 + Hover 에 반영 | §4.4 · §15.3, 사용자 결정 4     |
| 일반 `group` 의 오류                                                  | Preview · 게시 | 속성 없음       | `data-invalid`                                  | §5.3, §15.3                     |

사용자 승인 (2027-01-02) 으로 위 세 변경의 26개 값만 `baseline/live.json` 에 옮겼고, 같은 빌드의 재대조가 「기준과 같다」 로 통과했다. Canvas 의 상태 글자색은 이 하니스가 쉬는 값을 읽으므로 `adr359DrawnState` 시험과 Builder 확인 (§19.6) 이 본다.

**G7 최소 복귀판 왕복** (`adr359-return-live.mjs`, 복귀판은 Phase 1 빌드). 후보판의 CardPreview 부품 규칙 선택자만 바꾼 빌드로 두 방향 · 저장소와 파일 19항목이 통과했다. 바꾸지 않은 `6467c31b40` 빌드에서는 「그릴 수 없는 한 벌은 게시하지 않는다」 1항목만 실패하는데, 그 항목이 선택자를 바꾼 후보를 전제하기 때문이다.

**G8.** `pnpm test:adr359` 51건 통과. 문서 층의 패키지 · 브라우저 전역 목록 (`layer-needs`) 이 기준과 같다. Phase 4 가 더한 `connection/` · `stateTable` 은 UI 패키지와 DOM 을 부르지 않는다. 14개 진입점의 React · RAC 의존과 환경 판정 실패는 Phase 5 의 알려진 실패로 남는다 (통과 실적이 아니다). 상태 해석 (`drawnState` · `presence`) 은 아직 React 가 있어야 돈다.
