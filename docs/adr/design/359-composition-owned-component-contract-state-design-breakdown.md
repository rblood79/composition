# ADR-359 상세 설계 — 컴포넌트 계약의 소유와 상태 디자인

[ADR-359](../359-composition-owned-component-contract-state-design.md) 의 구현 상세다. 코드 위치는 `53db701eab` (2027-01-01) 기준이다. 타입과 이름은 제안 단계의 예시이고 Phase 0 뒤에 확정한다. 조사 수치의 출처는 [D2 조사](../../explanation/research/D2_SPECTRUM_S2_REACT_ARIA_2027-01.md) 다.

## 1. 관련 ADR 과의 경계

### 한 건으로 쓰는 이유

요청은 ADR 한 건을 지정했다. 나눌 자리 둘을 따졌다.

| 나눌 자리                    | 판단                                                                                                                                          |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase 4 (상태 직접 편집)     | Gate 가 Phase 2 의 상태 표와 Phase 3 의 파생에 기댄다. 따로 쓰면 같은 상태 표를 두 문서가 정한다. 한 문서에 두고 Phase 3 뒤를 멈춤점으로 둔다 |
| Phase 5 (Library 갱신 범위)  | 상태 편집 없이도 서는 성능 작업이다. 다만 칠 전용 판정이 상태 표의 필드 분류를 읽는다. Phase 0 뒤 어느 때든 시작할 수 있게 의존만 적는다      |
| Frame → Button · 다른 구현체 | 새 문서 필드와 명령이 든다. 이 ADR 밖이다 (사용자 결정 8)                                                                                     |

새 ADR 을 가르지 않았으므로 fork 확인 질문은 없다. 사용자가 Phase 4 나 5 를 따로 두기를 원하면 그때 네 질문을 적용한다.

### ADR-358 과의 의존 방향

- **이 ADR 이 base 다.** 컴포넌트 계약의 내용 (속성 · 허용값 · 부품 · 상태) 을 정한다.
- **ADR-358 이 소비한다.** 358 은 스스로 정본을 넓히지 못한다 — 「컴포넌트 설명은 catalog 와 편집 계약에서 파생한다」 (HC4), 「catalog 에 agent 를 위한 필드를 더하지 않는다」, 「`packages/shared` 는 고치지 않는다」. 358 의 `describe` 는 지금 정본만으로 설 수 있게 쓰여 있어 이 ADR 이 358 의 선행 조건은 아니다. 이 ADR 이 조회 함수에 부품과 상태를 더하면 358 의 파생 대상이 는다.
- **겹치는 파일**: `creationContract.ts` · `editContract.ts`. 이 ADR 은 반환 형식에 항목을 더하기만 한다. AI 쪽 투영 (`services/ai/compiler/manifest.ts` · `builderHost.ts`) 은 358 의 것이고 여기서 고치지 않는다.
- 패널과 AI 는 이미 같은 함수를 읽는다 (`react.runtime.ts` 의 `catalogEditContract` · `aiHost.ts`). 갈리는 곳은 AI 쪽 투영이 기본값 · `visibleWhen` · 단위를 떨구는 것뿐이고 그것은 358 의 일이다.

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
- **표본 상태.** `displayState` 는 저장되는 필드다. 해석에서 prop 을 켜고 (`displayStateProps.ts` — selected · unselected · disabled · collapsed) 칠 상태 이름으로 바뀐다 (`resolver.ts` `DISPLAY_PAINT_STATE` — selected · disabled · hover · pressed · focusVisible).
- **라이브러리의 기본 상태값.** `reusableOriginLibrary.ts` 에 값이 든 `stateRules` 는 없다. 작성 상태값은 사용자가 쓴 것뿐이다.
- **배치 판정.** `transaction.ts` `operationAffectsLayout` 은 `patchDefinitionOverride` 의 `scope` 가 `visual` 이 아니면 배치에 영향을 준다고 본다. `stateRules` 에 색을 써도 그렇다.
- **Components 뷰.** `compositionRoot.ts` 의 `valuePlan` 은 `!isComponentsView(...)` 로 빠지고 `structureChanged` 는 `|| isComponentsView(...)` 로 참이 된다. 주석은 「The Components page's samples follow the project overrides: redraw its root.」 다.
- **의존 탐색.** `overrideDependents` 는 모든 record 를 훑는다. 주석은 다른 정의의 template 안에 있는 인스턴스를 그래프의 어느 색인도 나열하지 않는다고 적는다.
- **NumberField 의 증감.** 설치된 `react-stately` `useNumberFieldState.mjs:148` · `:156` — `canIncrement = !isDisabled && !isReadOnly && (isNaN(v) || max === undefined || isNaN(max) || snap(v) > v || v + step <= max)`. 감소는 대칭이다. `react-aria` `useNumberField.mjs:265` · `:279` 가 버튼에 `isDisabled: !state.canIncrement` 를 준다.
- **일반 Group.** `components/Group.tsx` 는 `isDisabled` 만 RAC prop 으로 넘기고 `isInvalid` · `isReadOnly` 는 `data-invalid` · `data-readonly` 로 적는다. RAC 가 자기 prop 으로 두 속성을 다시 계산하면서 값이 사라진다.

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

- **A 층**은 역할·부품 주소·상태 키와 시각 조건을 소유한다. RAC 객체·함수·컴포넌트 이름·DOM 선택자를 저장하지 않는다. 기존 색상 파서 예외만 허용하고 교체하거나 늘리면 검사에서 막는다.
- **B 층**은 수신 타입, 래퍼, 실제 DOM 신호 및 CSS 생성에 필요한 선택자를 소유한다. A가 정의한 의미 키에 B가 대응한다. DOM 연결 정보는 CSS 생성기와 DOM 검증에서만 소비하며 Canvas와 문서 계층으로 역수입하지 않는다.
- **전환 예시**. A는 Slider의 손잡이 역할과 `focusVisible`, D3의 테두리 값만 다룬다. B에서 손잡이 역할을 `.react-aria-SliderThumb`에, 신호를 `[data-focus-visible]`에 연결한다. 신호가 발생하는 요소와 칠할 요소는 다를 수 있다. RangeSlider는 인덱스별로 해당 손잡이만 연결한다. 부품의 의미 키는 기존 주소를 해석한 결과이며 문서에 CSS 경로나 새 ID를 쓰지 않는다.

Phase 0에서 [Slider 규칙](../../../packages/shared/src/catalog/generated/componentRulesTable.ts#L13180)을 포함해 RAC 클래스·상태 속성·슬롯에 결합된 선택자와 생성 경로를 조사한다. Phase 2에서 기존 규칙의 시각값은 유지하고 물리적 대상 지정만 B의 연결로 옮긴다. 기존 D3 규칙 정본에서 생성기를 통해 CSS를 다시 만든다. 중립 선언에 물리 선택자가 남거나, 지원 부품에 대응이 없거나, 한 손잡이의 포커스가 두 곳에 연결되면 G2 실패다. 새 구현체 선택 기능은 만들지 않는다.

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

| 계약 항목               | 나오는 곳                                                                                        | 새로 적는가                   |
| ----------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------- |
| 공개 속성명 · 의미 · 형 | `PropContract.kind` · `label`, 정의의 `accepts`                                                  | 아니다                        |
| 허용값                  | 기존 판독 제약 안에서 `options`와 규칙 축으로 새 쓰기 목록을 파생                                | 닫힘 표시와 판독 전용 예외    |
| 기본값                  | 정의의 `defaults` → `PropContract.default` · `defaultWhen`                                       | 아니다                        |
| 상속 규칙               | 해석 순서 (라이브러리 → 프로젝트 재정의 → template → 인스턴스), 그룹 상속 (`s2PropAlignment.ts`) | 아니다                        |
| 초기화 규칙             | `WriteValue` 의 `remove` · `mask`, 재정의 지우기                                                 | 아니다                        |
| 조건부 노출             | `visibleWhen` (필드 · 선택지)                                                                    | 아니다                        |
| 편집 가능 여부          | `editorHidden`, Library 잠금 (`LIBRARY_LOCKED`)                                                  | 아니다                        |
| 저장 위치               | 루트 prop, 컴포넌트 속성의 대상, 부품 주소의 재정의, 데이터 연결                                 | 아니다 (template 에서 읽는다) |
| 실행 책임 · 수신 부품   | 전달이 타입에 묶여 있으면 RAC 나 HTML, 없으면 Composition                                        | 수신 부품 표                  |
| 실행 키와 값 변환       | 같은 키는 타입에서 읽는다. 다른 키 · 값 변환은 어댑터 옆에 적는다                                | 예외만                        |
| 제어값과 초기값         | ADR-280 의 실행 상태 (`catalogRuntimeStateOf`)                                                   | 아니다                        |
| 부모 · 자식 부품 관계   | 원본 template, `nestingRules`, slot 선언                                                         | 부품 역할 이름                |
| 디자인에 미치는 영향    | 규칙의 조건 트리가 읽는 키                                                                       | 아니다                        |
| 레이아웃에 미치는 영향  | 규칙의 크기 축이 상자 치수를 갖는지, `PAINT_ONLY_VISUAL_KEYS`                                    | 아니다                        |
| 지원하지 않는 기능      | 상태 표의 「연결 제외」 와 이유                                                                  | 이유 문자열                   |
| 기존 문서 호환성        | §8                                                                                               | —                             |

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
| RAC 버전                                  | 작업 공간 `^1.22.1`, patch는 `1.22.1`                    | 고정 여부는 결정 2다. 실제 해석 버전이나 patch가 바뀌면 타입·상태·파생 검사와 G7을 실행한다          |

CSS 생성기 (`generate-css.ts`) 와 S2 대조 fixture 는 D3 의 것이라 바뀌지 않는다. `spectrum2` 한 벌의 값은 계속 S2 설치본과 대조한다.

새 속성을 등록하는 절차는 이렇게 바뀐다.

1. 역할을 정한다 — 값을 그대로 넘기는 동작인가, 디자인 · 콘텐츠 · 조립 · 변환인가.
2. 동작이면 수신 부품을 「type → 수신 부품」 표에서 찾고 그 타입의 키 이름을 쓴다. 표에 type 이 없으면 한 줄을 더한다.
3. 그 밖이면 지금 순서로 이름을 찾고 출처를 적는다.
4. binding 에 계약을 적는다. 선택지가 있으면 닫힌 목록인지 적는다.
5. 어댑터의 전달이 타입을 통과하는지, 규칙이 그 키를 읽는다면 두 소비자가 같은 결과를 내는지 확인한다.

### 3.6 허용값과 크기

**닫힌 목록과 열린 목록.** `options` 를 가진 속성은 기본이 닫힌 목록이다. 목록 밖 값이 실행에서 유효한 속성만 열린 목록으로 적는다 (`locale` 8건이 그렇다). 조건에 따라 숨긴 선택지와 별칭은 목록 안의 값이다.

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
- **실행**. 보존한 키를 자동으로 RAC에 전달하지 않는다. 일반 그룹의 메뉴 키는 무시하고 Menubar의 동작은 유지한다. 목록 밖의 기존 크기는 현재 해석 결과를 기준으로 비교한다. 기본값과 같은 명시값도 상속으로 바꾸지 않는다.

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

- **DOM**은 A의 상태 행과 B의 부품별 신호·대상 연결을 조합해 선택자를 만든다. 같은 설치본에서 분리 전후의 시트는 바이트로 같아야 한다 (G2).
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

- 지금 DOM 은 셋째 줄을 이 값으로 그린다 (시트의 규칙 순서로 판정했다). 지금 Canvas 는 `selectedHover` 이름으로 풀어 두 값을 모두 잃는다. 첫째 줄도 지금 Canvas 는 잃는다 (§2.3).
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

- 부모의 해석된 값에서 부품의 표시 상태를 계산한다. 결과는 record 의 `derivedProps` 에 둔다 (ADR-256 의 자리). 문서에는 쓰지 않는다.
- Preview 와 Publish 에서는 RAC 가 계산한다. Composition 은 부모의 값을 RAC 에 그대로 넘기기만 한다. 자식에 계산 결과를 넘기지 않는다 — ADR-253 이 정한 대로 문서가 쓴 값만 넘겨야 부모 문맥이 덮이지 않는다.
- 파생 규칙은 표로 적는다. 한 줄마다 대조군이 있다.

```ts
interface PartStateDerivation {
  owner: string; // "NumberField"
  part: string; // 부품의 역할 — "increment"
  state: StateKey; // "disabled"
  /** 부모의 해석된 값만 읽는 순수 함수. */
  when: (owner: ResolvedOwner) => boolean;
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

Phase 3 이 줄마다 RAC 의 결과로 확정한다. 「확인」 은 조사에서 Preview 로 본 것이다.

| 부모                                      | 부품과 파생                                                                                       | 지금                                      |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| ComboBox                                  | 여는 버튼: 비활성 · 읽기 전용에서 비활성 (확인)                                                   | 비활성만 파생한다                         |
| DatePicker · DateRangePicker              | 달력 버튼: 비활성 · 읽기 전용에서 비활성 (확인). 달력 안의 이동 버튼은 별도 경로다                | 비활성만 파생한다                         |
| Select                                    | 여는 버튼: 비활성. 열림은 팝오버의 표시 조건                                                      | 있다                                      |
| Group (일반)                              | `isInvalid` · `isReadOnly` 를 RAC prop 으로 넘긴다. Canvas 는 그룹의 값을 읽는다                  | DOM 에서 값이 사라진다                    |
| Group (필드 안)                           | 필드의 상태가 그룹에 오는 길을 일반 그룹과 따로 확인한다                                          | 확인하지 않았다                           |
| Slider · RangeSlider                      | 손잡이: 비활성. 포커스 링은 손잡이마다 (RangeSlider 는 둘을 따로 미리 본다)                       | DOM 은 고쳤다. Canvas 는 링을 읽지 않는다 |
| CheckboxGroup · RadioGroup                | 항목: 그룹의 값에서 선택, 그룹의 비활성 · 읽기 전용 · 오류                                        | 선택과 비활성은 있다                      |
| ToggleButtonGroup · SegmentedControl      | 항목: 그룹의 선택 키에서 선택, 그룹의 비활성                                                      | 있다                                      |
| Tabs                                      | 탭: 선택 키에서 선택. 방향은 배치 (D3) 와 키 이동 (RAC) 에 함께 닿는다. 키 이동은 파생하지 않는다 | 있다                                      |
| ButtonGroup · ActionButtonGroup · Toolbar | 버튼: 그룹의 비활성. 자식이 명시한 값이 먼저다                                                    | 있다 (`ebc3c2bd6b`)                       |
| Form                                      | 필드: 폼의 비활성 · 필수                                                                          | 있다                                      |

### 5.4 Canvas 가 계산하는 것의 경계

| 계산한다                                       | 계산하지 않는다                               |
| ---------------------------------------------- | --------------------------------------------- |
| 해석된 문서 값에서 정해지는 쉬는 상태          | 이벤트 처리 · 포커스 이동 · 목록의 키 탐색    |
| 부모의 비활성 · 읽기 전용 · 오류 · 필수의 전달 | 실행 중 검증 결과 (방문자가 입력한 값의 오류) |
| 값과 범위에서 나오는 끝 상태 (NumberField)     | 타이머 · 지연 · 전환 애니메이션               |
| 그룹의 값에서 나오는 항목의 선택               | 타이핑 검색 · 가상 스크롤의 포커스            |
| 열림 · 펼침의 초기값에서 나오는 부품의 표시    | 포인터와 키보드가 만드는 순간의 상태          |

- 파생 함수는 부모의 해석된 값과 구조만 읽는다. 시간과 입력 이벤트를 읽지 않는다.
- 설치본을 바꿀 때 G3과 G7을 함께 실행한다. 기존 지원 규칙이 어긋나면 전환을 차단한다. 신규 후보의 미지원 표시는 기존 지원을 유지하는 경우에만 허용한다.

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
- 쓰는 자리는 정의 재정의 하나다. 조사에서 Hover 재정의는 카드의 변형 인스턴스에 닿았고 잠금을 푼 사본 루트에서는 같은 값이 확인되지 않았다. Phase 4 가 두 위치를 같은 값으로 맞춘다.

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
| OtpInput 의 정상 값에서 오류 문구 · SliderThumb 의 키보드 포커스              | 고쳤다 (`53db701eab`). SliderThumb 의 Canvas 쪽은 남았다  | Phase 2              |
| 일반 Group 의 `isInvalid` · `isReadOnly`                                      | RAC prop 으로 넘긴다                                      | Phase 3              |
| NumberField 의 읽기 전용 · 범위 끝, ComboBox · 두 날짜 선택기의 읽기 전용     | 파생 표                                                   | Phase 3              |
| SegmentedControlItem 의 Hover 글자색 · SelectBox 의 Pressed 축소              | D3 의 결정이다 (사용자 결정 9)                            | 이 ADR 밖            |
| 나머지 37건                                                                   | 고치지 않는다. 아래 다섯으로 나눠 상태 표의 이유에 적는다 | Phase 2 의 목록      |

나머지 37건은 조사에서 읽기 전용 신호 10 · 필수 입력 신호 3 · 독립 효과를 못 본 호버와 누름 6 · 표현 정책 18 이었다. 줄마다 다섯 가운데 하나를 붙인다 — 동작만 바꾸는 상태 · 의도한 무변화 · 디자인 누락 · 연결하지 않는 기능 · 미검증. 「디자인 누락」 으로 판정한 줄만 D3 의 일로 넘긴다.

## 7. 성능과 갱신 범위

### 7.1 효과를 나눠 적는다

| 효과                     | 지금의 근거 (조사)                                                  | 이 ADR 이 바꾸는가           | 구분   |
| ------------------------ | ------------------------------------------------------------------- | ---------------------------- | ------ |
| 저장 데이터              | Button 100개의 Hover: 개별 +7,600 B, 원본 공유 +344 B               | 아니다 (이미 있는 기능)      | 실측   |
| 중복 정의                | 원본 재정의 한 항목으로 공유                                        | 아니다                       | 실측   |
| 원본 수정의 전파         | Button record 124 중 81 에 닿았다                                   | 사본 루트를 맞춘다 (Phase 4) | 실측   |
| resolver 방문            | Library 3,613 (전부). 일반 페이지 401 (공유와 개별이 같다)          | Phase 5                      | 기대   |
| 의존 탐색                | record 74 · 254 · 614 를 전부 훑는다. 바뀐 Button 은 21             | Phase 5                      | 기대   |
| 레이아웃 재계산          | 색만 바꿔도 호출 3 · Rust 방문 402                                  | Phase 5 (칠 전용은 0)        | 기대   |
| Skia 다시 그리기         | 재지 않았다                                                         | 바뀐 record 만               | 가설   |
| DOM 갱신 · Preview delta | 재지 않았다                                                         | 바뀐 record 만               | 가설   |
| Library 편집의 응답 시간 | `workspace.execute` 동기 중앙값 279.5 ms (20회)                     | Phase 5 뒤에 잰다            | 미측정 |
| 상태 미리보기            | 범용 미리보기 2.202 ms (배치 호출 6), 칠만 계산한 실험 0.031 ms (0) | Phase 4                      | 실험   |

D2 의 기준을 바꾸는 것 (Phase 1) 과 상태 표를 모으는 것 (Phase 2) 으로 실행 성능이 나아진다고 적지 않는다.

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

HC2와 HC10을 함께 적용한다. Phase 0~6에서 문서 형식·계약 버전과 기존 판독 범위를 유지한다. 현행 `validation.ts`의 `UNSUPPORTED_LIBRARY_CONTRACT`는 지원하지 않는 버전에만 적용한다. 같은 버전에서 이미 읽던 키나 값을 신규 쓰기 제한으로 거절하지 않는다 (§3.6).

| 대상                    | 이 ADR 에서                                                                             | 확인                                               |
| ----------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------- |
| 기존 프로젝트 열기      | 정상값·판독 전용 값·목록 밖 기존 값을 모두 보존한다                                     | 열기와 재저장, 다른 필드 변경 후 원래 키와 값 비교 |
| 기존 컴포넌트 원본      | 정의와 template 을 고치지 않는다                                                        | 라이브러리 정의의 내보내기가 같다                  |
| 인스턴스 재정의         | `stateRules` 를 포함해 형식이 그대로다                                                  | 재정의 목록 (`catalogOverrideRows`) 이 같다        |
| 부품 주소와 참조        | 주소 형식이 그대로다. 부품 계약이 같은 주소를 쓴다                                      | 주소를 가진 문서의 왕복                            |
| 디자인 시스템 변경      | 이름 · 기본값 · 주소가 그대로다 (V6). 상태 표는 한 벌과 무관하다                        | 두 번째 한 벌로 바꾼 뒤 작성값이 남는다            |
| 기존 `size` · `variant` | 명시값과 상속, 판독 전용 값 구분을 유지한다                                             | 104종 선택지와 기존 목록 밖 표본 왕복              |
| 상태별 스타일           | 저장과 DOM 시트가 그대로다 (시트가 바이트로 같다). Canvas 는 지금 못 그리던 값을 그린다 | G2                                                 |
| 복사 · 붙여넣기         | 상태값은 노드의 필드라 같이 간다. 미리보기는 세션이라 가지 않는다                       | 상태값을 가진 노드의 복사와 붙여넣기               |
| Undo · Redo             | 상태값 쓰기는 기존 명령이다. 미리보기는 History 에 없다                                 | G4                                                 |
| Autosave · IndexedDB    | 저장 형식이 그대로다                                                                    | 저장하고 다시 연 뒤의 내보내기가 같다              |
| Preview delta           | 상태값 쓰기는 기존 delta 다. 미리보기는 delta 를 내지 않는다                            | G4                                                 |
| Publish 결과            | 실제 부품·동작과 최종 표현을 유지한다                                                   | 동일 문서로 생성한 게시물을 실행해 G7 비교         |
| 지원하지 않는 버전      | 기존 거절 정책을 유지한다                                                               | 열기 실패 뒤 원본에 쓰기가 없음을 확인             |

결정 6의 상태 확장이 버전 인상을 요구하면 이 전환에서 제외한다. 버전 인상 전 결정 7에서 대상 문서와 지원 범위, 판독·복구 방식, 이전 실행 환경 유지 및 롤백 조건을 별도로 승인받는다. 이 ADR로 기존 버전의 지원 종료나 마이그레이션 코드 추가를 승인하지 않는다.

### 8.2 호환성 검증 G7

**교체 판정 순서**. 먼저 기존 문서를 변환 없이 읽고 편집할 수 있는지 확인한다. 이어서 같은 입력으로 편집·실행 결과를 대조한다. 화면이 같아도 새 구현체 전용 값이나 변환이 필요하면 첫 단계에서 실패한다. 후보의 지원 목록을 기준으로 기존 시험을 제외하지 않는다.

**기준 확정**. Phase 0에서 변경 전 승인한 커밋·잠금 파일·RAC와 관련 패치·활성 디자인 시스템·토큰·글꼴·브라우저·화면 크기·배율·locale을 기록한다. 원본 문서, 조작 순서, 기대 결과와 비교 허용차를 버전 관리하는 시험 자료로 고정한다. 후보 실행 결과로 기준을 자동 갱신하지 않는다.

**집행**. Phase 1에서 pre-push 검사에 연결한다. 문서 판독·명령·상태·부품 매핑·렌더러 변경에는 영향 표본을 실행한다. 의존성 해석 결과·패치·공통 계약·실행 구현이 바뀌거나 영향 범위가 불명확하면 전수 표본을 실행한다. Phase 6 종결도 전수 검증한다. 두 환경에서 같은 원본의 별도 사본과 같은 조작을 사용한다. 기준판을 재실행할 수 없으면 승인된 고정 결과와 환경 일치를 확인해야 한다. 기준·필수 결과가 누락되면 차단한다.

| 축                | 입력과 검사                                                                                                                                                                                                                                                                             | 실패 예시                                                                               |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 판독과 쓰기       | 104종 기본 문서, 13종 크기 반례, [옛 그룹 키](../../../apps/builder/src/builder/catalogRuntime/__tests__/actionGroupMenubarContract.test.ts#L30)의 true·false를 열고 내보낸 뒤 IndexedDB에서 복원한다. 라벨만 수정해 해당 경로 외 차이가 없는지 보고, 같은 옛 키의 신규 입력은 거절한다 | 로드 실패, 자동 치환, 메뉴 동작 활성화, 다른 필드 수정 차단                             |
| 라이브러리 독립성 | 두 환경에서 동일 원본을 열어 Properties·AI의 키·기본값·쓰기 대상과 Canvas의 상태를 비교한다. 같은 편집을 적용한 후보의 내보내기를 기준판에서도 다시 열어 작성값과 참조를 대조한다                                                                                                       | 변환이나 강제 재저장 요구, 패키지·DOM 선택자 등 전용 값 추가, 생략한 기본값의 영구 기록 |
| 의미와 상속       | 역할·공개 키·슬롯·참조·부품 주소·명시값·초기화·상속·재정의를 비교한다. 상속과 같은 명시값을 두고 원본을 바꾼 뒤 Undo/Redo, 복사와 붙여넣기를 검사한다                                                                                                                                   | 명시값이 사라지거나 재정의가 다른 부품으로 이동                                         |
| 디자인            | 같은 조건에서 Canvas 상태 미리보기와 Preview·Publish 실제 상태를 각각 변경 전후 및 서로 대조한다. ToggleButton 복합 상태, RangeSlider 두 손잡이, 두 디자인 시스템의 전환과 복귀에서 계산된 칠·치수와 화면을 확인한다                                                                    | CSS가 동일해도 손잡이 포커스 링이 사라짐, 테마 전환 때 사용자 색 손실                   |
| 동작과 접근성     | §13의 역할·접근성 이름·상태, Tab·Shift+Tab·방향키·입력 결과를 실제 Preview와 생성한 Publish에서 대조한다. 기본값 생략과 명시, 읽기 전용·범위 경계, OTP 정상·오류를 포함한다                                                                                                             | 타입은 같지만 기본 동작이나 버튼 활성 여부가 바뀜                                       |

**판정**. 부품의 의미와 관찰 결과로 비교한다. 클래스 이름과 생성 ID는 같을 필요가 없고 참조 대상은 같아야 한다. 같은 설치본에서 구조만 분리하는 G2의 CSS 바이트 비교는 별도로 유지한다. 디자인 시스템 전환은 같은 테마끼리 전후를 비교한다. 테마별 치수 차이는 허용하되 저장한 선택과 재정의는 보존한다.

**실패와 복구**. 검사의 실패 감도를 확인하기 위해 후보 전용 속성 저장, 생략한 기본값의 강제 기록, 판독 전용 키 제거, 신호의 수신 요소 이동, 기본 동작 반전을 각각 주입해 검사가 실패하는지 확인한다. 누락·미승인 차이·기존 지원 강등은 0건이어야 한다. 의도한 수정도 Group 전달이나 Canvas의 누락된 상태 표현처럼 해당 항목·조건·기존 결과·기대 결과·사유·영향 문서·사용자 승인 근거를 먼저 기록하고 나머지 비교를 유지한다. 교체 제약을 제품 변경으로 승인해 우회할 수 없다. 실패하면 교체를 보류하고 이전 잠금 파일·패치·실행 연결·생성물과 코드로 복구한 뒤 원본 사본으로 재검사한다. 사용자 문서를 덮어쓰지 않는다. 실행 연결에서 차이를 보완한 뒤 같은 기준으로 G7 전체를 다시 통과해야 교체할 수 있다.

### 8.3 플랫폼 독립성 검증 G8

**판정 범위**. G7은 지원 중인 웹 실행 결과를 변경 전후에 비교한다. G8은 동일한 문서의 공통 의미를 웹 API 없이 해석할 수 있는지, 대상에서 지원하지 않는 기능을 손실 없이 구분하는지 검사한다. 시험 전용 소비자에 대상의 지원 조건과 입력을 주고 해석한 부품·상태·액션 및 진단을 관찰한다. 제품에 새 실행 경로나 저장 필드를 추가하지 않는다. 네이티브 SDK나 새 출력 형식은 필요하지 않다.

**기준과 집행**. Phase 0에서 A의 문서·명령·해석·상태 선언과 의존 경로를 조사한다. 기존 웹 전용 키·단위·실행 API는 위치, 용도, 소비자, 적용 범위를 기록한다. Phase 1부터 G7과 같은 pre-push 경로에서 다음을 검사한다.

1. **의존성 검사**. 공통 계약의 공개 타입·저장값·직간접 import와 전역 접근을 기준선과 비교한다. DOM 노드, React 콜백, 브라우저 저장소, OS별 UI 타입 등이 새로 필수화되면 실패한다. 기존 예외를 넓히거나 새 플랫폼 의존을 공통 속성으로 분류할 수 없다. 웹 실행 연결 내부의 사용과 기존 웹 문서의 판독은 유지한다.
2. **독립 해석**. G7 원본 사본에서 기존 정의로 공통 의미를 읽는 시험을 브라우저 전역·DOM 모의 환경·네이티브 SDK 없이 돌린다. 웹 렌더러를 시작하지 않고 역할, 부품 주소, 기본값, 액션 참조, 접근성 이름의 출처, 상태와 배치의 작성값을 확인한다. 기대값은 승인한 표본에 고정한다.
3. **지원 조건 변경**. 같은 입력으로 지원 가능한 경우와 필수 기능 한 가지가 빠진 경우를 각각 실행한다. 기기에 포인터가 없어 Hover가 발생하지 않는 경우처럼 입력 특성에 따른 차이는 작성값을 보존하고 필수 동작과 접근성에 손실이 없을 때만 허용한다. 미지원이면 대상·부품 주소·속성 또는 동작·사유가 담긴 진단을 반환하고 해당 출력만 중단한다. 누락, 임의 치환, 성공으로 위장한 빈 결과는 실패다. 두 경우 모두 원본 내보내기·History·저장 대기열이 불변이고 기존 웹에서 다시 열어 G7 결과를 유지해야 한다.

| 시험 표본                                                                                                                                                                         | 지원하는 경우                                                                                                                           | 실패를 검출할 반례                                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| [Frame의 HTML 요소](../../../packages/shared/src/catalog/document/frameElementType.ts#L4)와 [본문 영역](../../../packages/shared/src/catalog/runtime/domBinding.runtime.ts#L1575) | `elementType="main"`의 원문과 본문 영역이라는 의미를 유지한다. 웹은 기존 HTML을 출력한다                                                | 본문 영역을 표현하지 못하면서 일반 상자로 조용히 대체하거나 원문을 지운다    |
| [Button의 활성화](../../../packages/shared/src/interactions/concepts/press.ts#L5)                                                                                                 | 기존 `onPress`와 액션 참조를 유지한다. 지원 입력 한 번에 활성 버튼의 액션은 한 번, 비활성 버튼은 0번이다. 접근성 이름과 역할을 유지한다 | 키보드와 클릭의 중복 실행, 이름 소실, 특정 프레임워크 콜백을 문서에 요구한다 |
| [화면 기준 길이](../../../packages/shared/src/catalog/runtime/screenUnits.ts#L1)                                                                                                  | `100vh`의 원문을 보존한다. 화면 높이를 800에서 600으로 바꾸면 Compare의 계산 높이도 800에서 600으로 바뀐다                              | 계산 결과를 고정 길이로 저장하거나 기준 화면이 없는데 임의의 크기를 적용한다 |
| 상태 디자인과 상속                                                                                                                                                                | 포인터가 없는 조건에서도 작성한 Hover 색과 상속 관계를 유지한다. 웹으로 돌아오면 같은 색을 읽는다                                       | Hover 값을 삭제하거나 Pressed 값으로 덮어쓴다                                |

**통과와 복구**. 지원 조건의 차이가 작성값을 변경하거나 필수 의미를 잃는 경우가 0건이어야 한다. 위 반례를 주입해 검사가 실제로 실패하는지 확인한다. 명시한 미지원 시험은 진단과 출력 차단을 확인해야 통과하며, 이미 지원하던 웹 기능에는 이 예외를 적용하지 않는다. 변경한 계약과 소비자를 함께 검사하고 공통 정의 변경·영향 범위 불명·Phase 6 종결 시에는 전체 기준 목록과 표본을 다시 검사한다. 실패하면 의존성을 실행 연결로 옮기거나 변경을 되돌리고 G7·G8을 다시 실행한다.

**후속 검증**. Android·iOS·Windows 각각의 실제 지원 여부는 후속 설계에서 판정한다. 앱 출력은 실제 기기의 입력·접근성·배치·동작을, Builder 이식은 열기·편집·되돌리기·저장·재실행·웹 재열기를 검증한다. G8의 시험 결과만으로 네이티브 지원을 선언하지 않는다.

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

## 10. 사용자 결정 9건

| #   | 결정                                | 권장                                                         | 근거                                                                                           | 묻는 때    |
| --- | ----------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- | ---------- |
| 1   | D2 정본 순서의 개정                 | 역할로 나눈다                                                | 현행 규칙도 동작 prop 은 RAC 이름이라고 적는다. 달라지는 것은 게이트가 수신 부품을 보는 것이다 | Phase 1 앞 |
| 2   | RAC 버전 고정                       | 검증한 판으로 고정한다                                       | S2 1.8.2 는 RAC `1.22.1` 을 정확히 지정한다. 작업 공간은 범위다                                | Phase 1    |
| 3   | Canvas 상태 미리보기와 상태 선택 UI | 세션 미리보기로 연다                                         | ADR-230 대안 B 의 첫 기각 사유가 풀린다. 스키마 축은 이미 있다                                 | Phase 4 앞 |
| 4   | 작성 상태값의 순서                  | 지금 DOM 의 표 순서                                          | 기존 문서의 Preview 가 그대로다                                                                | Phase 2    |
| 5   | 닫힌 목록의 신규 쓰기 범위          | 검증된 목록부터 적용하고 옛 그룹 키는 판독 전용으로 유지한다 | 기존 문서와 다른 필드의 편집을 보존한다                                                        | Phase 0 끝 |
| 6   | 작성할 수 있는 상태의 확장          | Phase 4 의 결과를 보고 정한다                                | 문서 계약 버전이 오른다. 두 소비자가 그 상태를 함께 그릴 수 있어야 한다                        | Phase 4 뒤 |
| 7   | 미지원 문서 버전 처리               | 기존 거절 정책을 유지하고 향후 지원 종료는 별도 승인한다     | 같은 버전의 기존 값은 HC10으로 보호한다                                                        | Phase 0 끝 |
| 8   | Frame → Button                      | 후속 ADR                                                     | 문서 필드와 명령이 새로 든다                                                                   | Phase 3 뒤 |
| 9   | D3 두 건                            | 이 ADR 밖에서 정한다                                         | `spectrum2` 한 벌의 값이다. S2 1.8.2 에는 있다                                                 | 언제든     |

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
- **I9** 지원 문서를 열고 저장하면 명시값·상속·상태별 재정의·참조가 유지된다. 실행 연결이 바뀌어도 같은 의미상 부품의 결과는 G7에서 승인한 차이만 허용한다.
- **I10** 대상의 지원 조건이나 화면 크기를 바꿔 해석해도 작성값·참조·상속과 웹 전용 값은 그대로다. 필수 의미를 표현할 수 없는 대상에서는 원본을 쓰지 않고 해당 출력의 실패 사유와 위치를 돌려준다.

**입력 축**

| 축            | 값                                                                                     |
| ------------- | -------------------------------------------------------------------------------------- |
| 쓰는 범위     | 원본 재정의 · 잠금을 푼 사본 · template 자리 · 인스턴스 · 부품 주소의 재정의           |
| 상태 행       | 일곱 행과 빈 행                                                                        |
| 필드          | 칠 전용 · 배치에 닿는 것                                                               |
| 쓰기 종류     | `set` · `remove` · `mask`                                                              |
| 유효 상태     | 다섯 상태 키의 부분집합 32가지                                                         |
| 상태의 출처   | prop · 파생 · `displayState` · 미리보기                                                |
| 노드          | primitive · 원본 인스턴스 · 다른 원본 안의 부품 · 사용자 컴포넌트                      |
| 구간          | 데스크톱 · 태블릿 · 모바일                                                             |
| Library       | 잠금 · 해제                                                                            |
| 한 벌         | `spectrum2` · 두 번째 한 벌                                                            |
| 문서와 실행판 | 판독 전용 · 신규 쓰기 가능 · 잘못된 형 · 미지원 버전 × 승인판 · 후보판                 |
| 대상 조건     | 웹 기준 · 웹 API 없는 공통 의미 해석 · 필수 기능 미지원 · 포인터 없음 · 화면 높이 변경 |

## 12. Phase

```mermaid
flowchart LR
    P0["0 기준선"] --> P1["1 D2 계약"]
    P1 --> P2["2 상태 표"]
    P2 --> P3["3 자식 파생"]
    P3 --> P4["4 상태 편집"]
    P0 --> P5["5 갱신 범위"]
    P2 -. "칠 전용 분류" .-> P5
    P4 --> P6["6 공통 조회 · 종결"]
    P5 --> P6
```

요청서의 권장 순서에서 둘을 바꿨다. 자식 상태 파생을 상태 편집 앞에 둔다 — 편집 화면이 자식의 상태를 틀리게 보여 주면 안 된다. 갱신 범위는 상태 편집과 나란히 갈 수 있게 Phase 0 에만 묶는다. Phase 3 의 Gate 를 지난 자리가 첫 멈춤점 (대안 B) 이다. 어느 Phase 에서 멈춰도 Builder 와 기존 프로젝트는 그대로 돈다.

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
- **보존**: 전부.
- **실패 반례**: 두 번 잰 카운트가 다르다. 수신 부품을 설치 타입에서 찾지 못하는 type 이 나온다.
- **자동 시험**: 집계 시험, 표본 문서의 왕복.
- **Builder 확인**: 변경 전 상태에서 §8.2의 편집·복원 절차를 기록한다.
- **Canvas · DOM 비교**: §8.2의 조작별 Canvas·Preview·Publish 기대 결과와 허용차를 확정한다.
- **성능**: 기준선 기록.
- **완료 조건**: G0 및 G7·G8 기준 확정. 후보판 검증은 이후 실행한다.
- **되돌리기**: 필요 없다.

### Phase 1 — D2 계약

- **목적과 선행 조건**: 허용값을 한 곳에서 읽고 전달을 타입에 묶는다. G0 와 사용자 결정 1 · 2 · 5 가 선행이다.
- **대상**: `catalog/types.ts` (닫힘 표시) · `document/ruleDefinition.ts` (선택지 만들기 · 옛 키 허용) · `document/library.ts` (`instanceContract`) · `catalogRuntime/creationContract.ts` · `editContract.ts` (읽는 곳) · `runtime/dom/delegated.*.ts` 와 `components/` 의 래퍼 (타입) · `interactions/componentInteractionSpecs.ts` (수신 부품 표를 같이 쓴다) · `d2S2Alignment.static.test.ts` · `document/d2Provenance.ts` · `pnpm-workspace.yaml` · 규칙 파일 둘 · ADR-063 의 표 · `AGENTS.md` · 제품 정의 · `component-design` 스킬. 추가 대상은 `document/graph.ts`·`document/validation.ts`, 명령 변경분 검증과 G7 pre-push 검사다.
- **계약**: 더한다 — 닫힘 표시, 수신 부품 표, 문서 층 import 게이트. 바꾼다 — 선택지를 만드는 곳, D2 게이트의 판정 단위. 지킨다 — 공개 이름, 저장 형식, 패널의 선택 목록.
- **순서**
  1. 문서 층의 RAC import 게이트에서 기존 색상 파서만 예외로 허용한다.
  2. 수신 부품 표를 Interactions 의 것과 합친다.
  3. 어댑터를 type 하나씩 타입에 묶는다. Phase 0 이 센 오류를 고치거나 예외로 적는다.
  4. §3.6에서 정한 판독·신규 쓰기·실행 분리를 적용하고 G7을 연결한다. 판독용 선택지는 유지한다.
  5. D2 게이트를 키 단위로 바꾼다.
  6. 규칙 파일과 문서를 같은 커밋에서 고친다.
  7. 공통 계약과 플랫폼 확장의 경계를 표시하고 G8의 의존성·독립 해석·미지원 시험을 pre-push에 연결한다.
- **보존**: 기존 문서 전체의 작성값과 수신값을 유지한다. 판독 전용 키를 신규 편집에 노출하지 않는다.
- **실패 반례**: 닫힌 목록으로 적은 속성에 실행에서 유효한 다른 값이 있다. 숨긴 선택지가 거절된다. 원본이 루트와 다른 선택지를 일부러 둔 곳이 합쳐진다. 타입에 묶다가 넘기던 값을 빠뜨린다.
- **자동 시험**: I5·I9·I10, 104종 신규 허용값, 옛 키 왕복·부분 수정·신규 거절, 타입 및 import 검사, G7·G8 실패 주입 시험.
- **Builder 확인**: 기존 목록 밖 값이 있는 문서를 열어 다른 필드를 변경하고 재저장한다. 목록 밖 값의 신규 작성만 거절한다.
- **Canvas · DOM 비교**: §8.2에서 정한 G7 기준과 대조한다.
- **성능**: 열기 시간이 검증 때문에 늘지 않는지 카운트로 본다.
- **완료 조건**: G1 및 G7·G8 변경 범위 검증.
- **되돌리기**: 커밋을 되돌린다. 검증 강화와 타입 묶기를 따로 커밋해 하나만 되돌릴 수 있게 한다.

### Phase 2 — 상태 표와 유효 상태

- **목적과 선행 조건**: 상태의 이름과 순서를 한 선언으로 모으고 Canvas 가 집합으로 평가하게 한다. G1 과 사용자 결정 4 가 선행이다.
- **대상**: 새 모듈 (상태 표) · `runtime/stateStyles.ts` · `runtime/rulePaint.ts` · `resolution/resolver.ts` (`stateValues` · `catalogNodeState`) · `resolution/displayStateProps.ts` · `catalogRuntime/ruleShapes.ts` · `canvasBinding.ts` · `designSystem/stateConsumers.ts` · `conditionConsumers.ts` · binding 의 `rac.states` · `apps/builder/tests/parity/` 의 상태 시험. D3 규칙 정본과 CSS 생성기의 부품 선택자, B의 DOM 연결도 포함한다.
- **계약**: 더한다 — 상태 표, 유효 상태. 바꾼다 — Canvas 의 상태 입력 (이름 → 집합). 지킨다 — `StateName` · `DisplayStateName` · `StateRules` 의 저장 형식, DOM 시트의 내용, D3 조건 어휘.
- **순서**
  1. A의 상태 선언과 B의 DOM 연결을 분리하고 `stateStyles.ts` 및 CSS 생성기가 이를 조합하게 한다. G2에서 중립 선언의 물리 선택자 잔존과 생성 시트 차이를 검사한다.
  2. 유효 상태 함수를 만든다. 출처는 prop · 파생 · `displayState` 셋이다 (미리보기는 Phase 4).
  3. `rulePaint.ts` 의 조건 입력을 집합에서 읽게 한다.
  4. 작성 상태값을 행 순서로 겹치게 한다.
  5. 부품 선택자의 상태 선언 가운데 Canvas 가 읽지 않는 것을 등록한다. Slider 손잡이의 포커스 링부터 한다.
  6. 나머지 37건에 분류를 붙인다 (§6.4).
- **보존**: 작성 상태값이 없는 record 는 앞뒤가 같다 (I8). Components 페이지의 표본 칸이 같다. DOM 시트가 같다.
- **실패 반례**: `displayState: hover` 와 `isSelected` prop 이 함께인 표본이 앞과 다르게 그려진다. 비활성 + hover 에서 hover 행이 적용된다. 집합 평가가 D3 트리의 키 순서를 바꾼다.
- **자동 시험**: I2 · I3 · I8 의 무작위 시험, prop 으로 선택된 노드의 작성값 (지금 RED), 시트의 바이트 비교, 상태 표와 조건 어휘의 대조.
- **Builder 확인**: 명령으로 `selected` 글자색을 쓴 ToggleButton 을 선택 상태로 두고 Canvas 와 Preview 를 본다. Slider 의 표본에서 손잡이의 포커스 링을 본다.
- **Canvas · DOM 비교**: ToggleButton 의 네 조합 (§4.4), Checkbox · Tab · Tag 의 선택 + 비활성. 실제 Chromium 의 계산 스타일과 견준다.
- **성능**: 행 평가가 record 마다 도는 비용을 resolver 방문당 카운트로 본다. 작성 상태값이 없는 record 는 평가를 건너뛴다.
- **완료 조건**: G2 및 G7·G8 변경 범위 검증.
- **되돌리기**: 커밋을 되돌린다. 시트의 생성과 Canvas 의 평가를 따로 커밋한다.

### Phase 3 — 자식 상태 파생

- **목적과 선행 조건**: 부모의 값에서 자식의 표시 상태를 계산하고 RAC 의 결과와 맞춘다. G2 가 선행이다.
- **대상**: `runtime/presence.ts` (파생) · `runtime/runtimeStateProps.ts` · `components/Group.tsx` · `runtime/dom/delegated.textfield.ts` · `delegated.picker.ts` · `delegated.date.ts` · 파생 표 (새 모듈) · 대조군 시험.
- **계약**: 더한다 — 파생 표. 바꾼다 — 일반 Group 이 두 속성을 RAC prop 으로 넘긴다. 지킨다 — 자식 노드의 저장값, RAC 가 실제 상태를 정한다는 것.
- **순서**
  1. 지금 `presence.ts` 에 흩어진 파생을 표로 옮긴다. 결과가 같아야 한다.
  2. B의 DOM 검증과 A의 파생 결과를 대조하고 변경 전 결과도 G7에서 확인한다.
  3. NumberField 의 읽기 전용과 범위 끝을 더한다.
  4. ComboBox · DatePicker · DateRangePicker 의 읽기 전용을 더한다.
  5. 일반 Group 의 전달을 고친다. 필드 안 그룹을 따로 확인한다.
  6. 나머지 조합 (§5.3) 을 대조군으로 확인한다. 어긋난 줄만 고친다.
- **보존**: 옮긴 파생의 결과가 같다. 자식의 내보내기가 같다 (I4). 자식이 명시한 값이 부모의 값보다 먼저다.
- **실패 반례**: 읽기 전용을 입력칸까지 비활성으로 만든다. 값이 간격에 맞지 않을 때 RAC 와 다르게 판정한다. 달력 안의 이동 버튼까지 비활성으로 만든다. Group 의 전달을 고쳐 필드 안 그룹의 모양이 바뀐다.
- **자동 시험**: 파생 줄 × 경우 표의 대조군, I4, Group 의 서버 렌더 결과.
- **Builder 확인**: NumberField 에 최소 0 · 최대 100 · 간격 1 을 주고 값을 0 · 50 · 100 으로 바꾸며 Canvas 와 Preview 의 두 버튼을 본다. 읽기 전용을 켜고 끈다. Preview 에서 키보드로 값을 끝까지 올려 본다.
- **Canvas · DOM 비교**: NumberField · ComboBox · 두 날짜 선택기의 읽기 전용, Group 의 오류 상태.
- **성능**: 파생이 부모의 값이 바뀔 때만 다시 도는지 resolver 방문으로 본다.
- **완료 조건**: G3 및 G7·G8 변경 범위 검증. 여기가 첫 멈춤점이다.
- **되돌리기**: 기존 지원에 차이가 생기면 해당 변경을 되돌리고 G3·G7을 다시 실행한다.

### Phase 4 — Library 에서 상태를 직접 편집

- **목적과 선행 조건**: 부품과 상태를 골라 Canvas 에서 값을 쓴다. G3 와 사용자 결정 3 이 선행이다.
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

### Phase 5 — Library 갱신 범위

- **목적과 선행 조건**: 원본 수정이 그 원본을 쓰는 record 만 다시 해석하게 한다. G0 가 선행이다. 칠 전용 판정은 Phase 2 의 필드 분류를 읽는다.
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

### Phase 6 — 공통 조회와 종결

- **목적과 선행 조건**: 부품과 상태를 조회 계약에 더하고 전체 적용 범위를 확인한다. G4 · G5 가 선행이다.
- **대상**: `catalogRuntime/editContract.ts` · `creationContract.ts` (부품과 상태) · `panels/properties` · `panels/styles` (같은 조회를 읽는다) · 규칙 파일 · 스킬 · CHANGELOG.
- **계약**: 더한다 — 조회 결과의 부품과 상태. 지킨다 — `ResolvedField` 의 지금 필드, AI 의 투영 (ADR-358).
- **순서**
  1. 조회 함수가 `ComponentContract` 를 돌려주게 한다. 지금 필드는 그대로다.
  2. 상태 선택기와 Properties 가 이 조회를 읽게 한다.
  3. ADR-358 의 Phase 1 이 있으면 그 `describe` 가 같은 함수를 읽는지 확인한다. 없으면 적어 두고 넘어간다.
  4. 104종과 하위 부품의 적용 범위를 센다.
  5. Phase 1 ~ 5 가 남긴 중복 경로를 지운다.
  6. 규칙 · 스킬 · CHANGELOG 를 고친다.
- **보존**: 패널의 필드와 AI 가 받는 필드가 앞과 같다.
- **실패 반례**: 부품 계약이 다른 원본 안에 놓인 부품의 주소를 틀리게 준다. 잠긴 Library 의 부품을 편집 가능으로 답한다. Canvas 가 읽지 않는 상태를 디자인 가능으로 답한다.
- **자동 시험**: 104종의 적용 범위, 조회를 읽는 곳의 import 게이트, 손으로 적은 표의 수.
- **Builder 확인**: §13 의 대표 컴포넌트를 한 번씩 돈다.
- **Canvas · DOM 비교**: §13.
- **성능**: 조회 비용은 ADR-358 이 잰다. 여기서는 패널을 열 때의 카운트가 늘지 않는지만 본다.
- **완료 조건**: G6 및 G7·G8 전수 검증.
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

- G8의 플랫폼 의존 기준선과 독립 해석 시험은 계획 단계다. Rust 레이아웃 엔진과 Skia의 네이티브 재사용 범위, 실제 앱 출력과 Builder 이식은 검증하지 않았다.
- 조사의 수치는 이번에 다시 실행하지 않았다. 기준 커밋이 조사마다 다르다 (`e7a048bc0c` ~ `53db701eab`).
- prop 으로 켜진 상태의 작성값이 Canvas 에 닿지 않는 것은 record 와 해석 결과로 확인했다. 화면 픽셀은 보지 않았다.
- 어댑터 전체에 타입을 걸면 오류가 몇 건인지 모른다. Phase 0 이 센다.
- 상태 조합 592건의 Canvas 표시.
- ComboBox · 두 날짜 선택기의 읽기 전용 조건은 조사의 Preview 관찰이다. 설치 소스의 식은 NumberField 만 읽었다.
- 필드 안 Group 이 일반 Group 과 같은 전달 누락을 갖는지.
- Components 뷰가 값 전용 처리에서 빠진 이유는 코드 주석으로만 읽었다. 다른 이유가 있는지 이력을 보지 않았다.
- 현재 프로젝트 가져오기와 Code 보기가 목록 밖 값을 거르는지. Phase 0에서 판독과 쓰기 경로를 나누어 재현하고 Phase 1에서 §3.6을 적용한다.
- 실제 Builder 의 프레임과 Skia · DOM 의 갱신 수.
- ADR-358 의 `ComponentDescription` 필드는 그 문서에 정의가 없다. 이 ADR 의 조회 결과와 맞추는 일은 358 의 Phase 1 에서 정해진다.
- 기존 ADR 의 breakdown 은 248 · 253 의 일부만 읽었다.
