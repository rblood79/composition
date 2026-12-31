# D2의 Spectrum S2 의존성과 React Aria API 전환 범위

[연구 문서 목록](README.md) · [S2 속성 대조](S2_PROP_ALIGNMENT_2026-10.md) · [S2 이행 체크리스트](S2_MIGRATION_CHECKLIST_2026-11.md) · [Vercel UI SDK와 Composition Agent API](VERCEL_UI_SDK_AGENT_API_2027-01.md)

2027년 1월 1일에 Composition `e7a048bc0c`, 설치된 `@react-spectrum/s2` 1.8.2와 `react-aria-components`(RAC) 1.22.1을 대조했다. 조사 당시 기본 디자인 시스템은 `spectrum2`다.

## 1. 결론

**동작과 상태를 정의하는 D2 속성은 RAC를 우선 기준으로 삼을 수 있다.** 실제 실행 경로는 이미 RAC를 폭넓게 사용한다. S2는 어떤 속성과 선택지를 편집기에 제공할지, 기본 디자인을 어떻게 표현할지, 그 결과를 어떻게 검사할지에 영향을 준다.

예를 들어 Button의 `isDisabled`는 RAC가 처리한다. `fillStyle`을 바꾸면 Composition의 디자인 규칙이 배경과 테두리를 결정한다. `label`을 바꾸면 원본의 Text 자식이 바뀐다. 세 속성이 같은 패널에 있어도 각각의 기준과 실행 위치가 다르다.

이번 논의에서 사용자는 완성도를 근거로 현재 공식 동작 API에 React Aria를 쓰는 방향을 제시했다. 아래의 D2 우선순위 변경은 검토안이다. [현행 정본](../../../.claude/rules/ssot-hierarchy.md#L11)은 D1에 설치된 RAC, D2에 S2 → Spectrum Design Data → Spectrum v3 → Composition 확장, D3에 활성 디자인 시스템의 규칙과 테마·토큰을 둔다. 이 조사로 정본이나 제품 코드를 변경하지 않았다.

## 2. 현재 S2에 의존하는 지점

[Builder 패키지](../../../apps/builder/package.json#L46)는 RAC와 React Stately를 실행 의존성으로, S2와 Spectrum Design Data를 개발 의존성으로 선언한다. 앱과 패키지의 제품 소스에서 테스트와 fixture 등을 제외한 TS·JS·CSS 3,196개를 조사했을 때 S2 패키지를 직접 가져오는 곳은 0개였다. 이 수치는 S2에서 가져온 값이나 동작 규칙의 수를 나타내지 않는다.

| 영역             | 현재 기준과 코드                                                                                                                                                                                       | RAC 우선으로 바꿀 때 남는 일                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 동작·상태        | [PrimitiveBinding](../../../packages/shared/src/catalog/types.ts#L69)이 RAC 정보와 편집 속성을 함께 보관한다.                                                                                          | 실제로 속성을 받는 RAC 컴포넌트와 부품을 확인한다.                                                                                       |
| 속성 이름·허용값 | [D2 정적 검사](../../../apps/builder/src/builder/catalogRuntime/__tests__/d2S2Alignment.static.test.ts#L191)는 S2에 대응 컴포넌트가 있으면 그 타입을 사용한다. 없으면 같은 이름의 RAC 타입을 조회한다. | 동작 속성과 표현 속성의 비교 기준을 구분하고 [출처 목록](../../../packages/shared/src/catalog/document/d2Provenance.ts)을 함께 점검한다. |
| 표현·상속        | [강조와 quiet 규칙](../../../packages/shared/src/catalog/document/s2PropAlignment.ts#L13)은 그룹의 값과 내부 variant를 연결한다.                                                                       | 속성을 바꿔도 그룹 상속과 이전 문서의 값이 유지되는지 확인한다.                                                                          |
| 시각 기준        | [ADR-345](../../adr/completed/345-design-system-set-d3-values-and-shape.md)는 디자인 시스템별로 D3 값과 모양을 교체할 수 있게 했다.                                                                    | `spectrum2`의 치수와 시각 검증에는 S2를 계속 참조할 수 있다.                                                                             |

## 3. 속성 대조 결과

한 건은 **컴포넌트 타입과 속성 키의 조합**이다. 예를 들어 Button과 Select의 `isDisabled`는 두 건이다. S2는 기존 검사의 별칭을 적용했고 RAC는 Composition과 같은 이름의 컴포넌트를 대조했다. ‘S2만’과 ‘RAC만’은 해당 이름의 타입과 키로 조회한 결과다. 다른 부품에서 같은 기능을 제공하는 사례는 §5에 따로 적었다.

### Components 패널에서 생성하는 타입

[패널 목록](../../../apps/builder/src/builder/panels/components/usePaletteSearch.ts#L26)의 160개 항목에서 차트 등 같은 타입의 변형을 합치면 106종이다. [생성 편집 계약](../../../apps/builder/src/builder/catalogRuntime/creationContract.ts#L94)의 `origin === "semantic"` 필드 1,688건 중 `editorHidden` 354건을 제외했다. 104종에서 1,334건이 남았다. 조건부 표시와 선택지 하나뿐인 필드를 숨기는 처리 전 수치다.

| 설치 타입에서 확인한 키 |    비숨김 |     비율 |    숨김 |
| ----------------------- | --------: | -------: | ------: |
| S2와 RAC 공통           |       303 |    22.7% |     133 |
| S2만                    |       365 |    27.4% |     100 |
| RAC만                   |        33 |     2.5% |       8 |
| 양쪽에 동명 키 없음     |       633 |    47.5% |     113 |
| **합계**                | **1,334** | **100%** | **354** |

비율은 비숨김 건수를 기준으로 소수 첫째 자리까지 표시했다. 반올림으로 항목별 비율의 합은 100.1%다. 양쪽에 동명 키가 없는 633건 중 300건은 Chart다. 나머지에도 데이터 연결, 문서 고유 기능, 원본의 자식에 값을 전달하는 속성이 포함된다.

- **공통 303건 중 226건**은 Builder의 기본형이 RAC 타입에 들어가거나 열거형 선택지가 RAC 문자열 범위에 들어간다. 기본값, 상속, 이벤트, 실제 전달까지 일치한다는 판정은 아니다.
- **나머지 77건**은 제네릭 타입, 객체, 목록, 함수 또는 저장값 변환 등을 확인해야 한다. 예를 들어 NumberField의 `value`는 양쪽에 같은 이름으로 있지만 Builder는 문자열로 저장한다.
- **S2만 365건 중 158건**은 RAC에 같은 이름의 컴포넌트가 없다. 나머지 207건은 동명 컴포넌트에 해당 키가 없다. 이 365건을 기능 미지원 건수로 해석하면 ActionButton과 SwitchField 같은 조합을 놓친다.

### 하위 부품까지 포함한 Primitive Binding

[컴포넌트 카탈로그](../../../packages/shared/src/catalog/componentCatalog.ts#L2034)에 등록한 primitive 201개의 `binding.props.accepts`를 조사했다. 이 중 151종에 비숨김 속성이 있다.

| 설치 타입에서 확인한 키 |    비숨김 |    숨김 |
| ----------------------- | --------: | ------: |
| S2와 RAC 공통           |       370 |     162 |
| S2만                    |       356 |      91 |
| RAC만                   |        54 |      15 |
| 양쪽에 동명 키 없음     |       658 |     144 |
| **합계**                | **1,438** | **412** |

두 표는 서로 겹친다. 팔레트 106종으로 한정하면 비숨김 바인딩은 1,235건이다. 생성 계약을 적용하면 19건이 빠지고 118건이 추가되어 1,334건이 된다. [원본별 속성 스키마](../../../apps/builder/src/builder/components/reusablePropsSchemas.ts#L13)와 [Image처럼 규칙에서 정의하는 속성](../../../packages/shared/src/catalog/document/itemLinks.ts#L180)이 차이를 만든다.

## 4. RAC를 직접 기준으로 삼을 수 있는 부분

| 기능             | 속성 예                                                                    | 실제 처리                                                                                                                                                                                                                                        |
| ---------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 입력 상태와 폼   | `isDisabled`, `isRequired`, `isReadOnly`, `isInvalid`, `name`, `autoFocus` | [공통 필드 처리](../../../packages/shared/src/catalog/runtime/delegatedDom.runtime.ts#L780)가 상태와 상속을 반영한다.                                                                                                                            |
| 텍스트 입력 제한 | `minLength`, `maxLength`, `pattern`                                        | [TextField](../../../packages/shared/src/catalog/runtime/dom/delegated.textfield.ts#L34)에 숫자와 문자열을 전달한다.                                                                                                                             |
| 선택과 토글      | `isSelected`, `isIndeterminate`, `selectionMode`, `disallowEmptySelection` | [Checkbox](../../../packages/shared/src/catalog/runtime/dom/delegated.toggle.ts#L390)는 그룹 여부에 따라 상태 소유자가 달라진다. [Select](../../../packages/shared/src/catalog/runtime/dom/delegated.picker.ts#L68)는 단일·다중 선택을 구분한다. |
| 값 범위와 확정   | NumberField의 `minValue`, `maxValue`, `step`, `commitBehavior`             | [NumberField](../../../packages/shared/src/catalog/runtime/dom/delegated.textfield.ts#L83)와 [공용 전달 함수](../../../packages/shared/src/catalog/bindings/s2RacProps.ts#L357)가 RAC에 연결한다.                                                |
| 선택 후 동작     | Select의 `shouldCloseOnSelect`, ComboBox의 `formValue`                     | [공용 필드 조립](../../../packages/shared/src/catalog/runtime/dom/delegated.shared.withI18n.ts#L72)에서 전달한다. ComboBox가 임의 입력을 허용하면 RAC가 `formValue`를 `text`로 처리한다.                                                         |

이미 RAC에서 가져온 속성도 있다. [Calendar와 RangeCalendar](../../../packages/shared/src/catalog/document/d2Provenance.ts#L120)는 S2의 `visibleMonths`보다 표현 범위가 넓은 `visibleDuration`과 `weeksInMonth`를 사용한다. Text의 `elementType`, Link의 `isDisabled`, ComboBox의 `defaultFilter`도 [출처 목록](../../../packages/shared/src/catalog/document/d2Provenance.ts)에 RAC로 등록되어 있다.

## 5. 이름이 달라도 RAC로 구현한 부분

| Composition           | S2 비교명             | 실제 실행 경로                                                                                                                                                                                                                   |
| --------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button · ActionButton | Button · ActionButton | [Button](../../../packages/shared/src/components/Button.tsx#L115)과 [ActionButton](../../../packages/shared/src/components/ActionButton.tsx#L2)이 RAC Button을 사용한다.                                                         |
| LinkButton            | LinkButton            | [LinkPrimitive](../../../packages/shared/src/components/LinkPrimitive.tsx#L2)를 통해 RAC Link를 사용한다.                                                                                                                        |
| Select                | Picker                | [RAC Select](../../../packages/shared/src/catalog/runtime/dom/delegated.picker.ts#L63)에 Button, SelectValue, Popover, ListBox를 조립한다.                                                                                       |
| TextArea              | TextArea              | [RAC TextField](../../../packages/shared/src/catalog/runtime/dom/delegated.textfield.ts#L76)가 필드 상태를 맡고 TextArea가 입력을 맡는다.                                                                                        |
| Checkbox · Switch     | Checkbox · Switch     | [CheckboxField와 CheckboxButton](../../../packages/shared/src/catalog/runtime/dom/delegated.toggle.ts#L390), [SwitchField와 SwitchButton](../../../packages/shared/src/catalog/runtime/dom/delegated.toggle.ts#L237)을 조립한다. |
| Accordion             | Accordion             | [DisclosureGroup](../../../packages/shared/src/catalog/runtime/dom/delegated.disclosure.ts#L171)이 펼친 항목을 관리한다.                                                                                                         |
| RangeSlider           | RangeSlider           | [Slider](../../../packages/shared/src/components/RangeSlider.tsx#L89)에 두 값을 전달한다.                                                                                                                                        |
| CardView              | CardView              | [GridList](../../../packages/shared/src/catalog/runtime/dom/delegated.card.ts#L307)가 선택과 탐색을 맡는다.                                                                                                                      |
| SegmentedControl      | SegmentedControl      | [ToggleButtonGroup과 ToggleButton](../../../packages/shared/src/components/SegmentedControl.tsx#L12)을 사용한다.                                                                                                                 |
| Table · Tree          | TableView · TreeView  | [Table](../../../packages/shared/src/catalog/runtime/domRegistry.components.tsx#L304)과 [Tree](../../../packages/shared/src/catalog/runtime/dom/delegated.tree.ts#L262)에 선택 동작을 연결한다.                                  |

예를 들어 Switch의 `isRequired`, `isInvalid`, `validate`는 RAC Switch와 키를 대조하면 ‘S2만’으로 분류된다. 실제 수신자인 RAC SwitchField는 세 속성을 모두 받는다. 따라서 전환 가능성을 판단할 때는 편집기 이름에서 출발해 최종 수신 부품까지 추적해야 한다.

## 6. Composition이 유지할 편집 기능

### 표현과 부품 구성

‘S2만’으로 분류된 365건을 속성 이름으로 묶었다. 표현 관련 14개 키가 166건, 내용과 안내 관련 5개 키가 74건이다. 나머지 125건에는 다른 RAC 컴포넌트에서 처리하는 동작과 복합 기능도 포함된다.

| 표현 관련 키    | 건수 | 표현 관련 키   | 건수 |
| --------------- | ---: | -------------- | ---: |
| `size`          |   55 | `isQuiet`      |   11 |
| `labelPosition` |   20 | `density`      |    9 |
| `labelAlign`    |   18 | `fillStyle`    |    4 |
| `variant`       |   15 | `isJustified`  |    3 |
| `staticColor`   |   11 | `overflowMode` |    3 |
| `isEmphasized`  |   11 | `trackStyle`   |    2 |
| `rounding`      |    2 | `thumbStyle`   |    2 |

같은 속성 이름도 출처가 다를 수 있다. Select의 `isQuiet`는 S2에 있고 [TextField](../../../packages/shared/src/catalog/document/d2Provenance.ts#L256)와 [NumberField](../../../packages/shared/src/catalog/document/d2Provenance.ts#L169)의 `isQuiet`는 v3에서 왔다. 위 표의 11건은 S2에서만 동명 키가 확인된 경우다.

내용과 안내 관련 키는 `label` 21건, `description` 16건, `errorMessage` 18건, `placeholder` 5건, `necessityIndicator` 14건이다. [TextField 원본](../../../packages/shared/src/catalog/document/generated/reusableOriginLibrary.ts#L5901)은 라벨, 설명, 오류와 입력 안내를 각 자식에 연결한다. 필수 표시는 라벨의 표현에도 관여한다. [Properties 패널](../../../apps/builder/src/builder/panels/properties/catalog/CatalogPropertiesPanel.components.tsx#L638)의 `prefix`와 `contextualHelp`처럼 별도 명령으로 자식을 구성하는 기능은 일반 속성 집계만으로 확인하기 어렵다.

### 저장값과 실행값 사이의 변환

| 대상                                                  | Builder의 표현                      | 실행 시 처리                                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NumberField의 `value`                                 | 문자열                              | [유효한 숫자로 변환](../../../packages/shared/src/catalog/runtime/presence.ts#L2106)하고 빈 값과 비수치는 `undefined`로 처리한다.                                                                                                                                                                         |
| DateField의 `value`, `hourCycle`, `isDateUnavailable` | ISO 문자열, 12·24 선택지, 날짜 조건 | [날짜 객체, 숫자, 판정 함수](../../../packages/shared/src/catalog/runtime/dom/delegated.date.ts#L308)로 변환한다.                                                                                                                                                                                         |
| ComboBox의 `defaultFilter`                            | `contains` 또는 `startsWith`        | [필터 함수](../../../packages/shared/src/catalog/runtime/comboBoxSelectionText.tsx#L153)에 대응시킨다.                                                                                                                                                                                                    |
| 필드의 `validate`                                     | 검증 조건 목록                      | [폼 값을 참조하는 검증 함수](../../../packages/shared/src/catalog/runtime/delegatedDom.runtime.ts#L706)를 만든다.                                                                                                                                                                                         |
| RangeSlider의 `value`                                 | 시작·끝 객체                        | [숫자 배열과 양방향 변환](../../../packages/shared/src/components/RangeSlider.tsx#L110)한다.                                                                                                                                                                                                              |
| Select·ComboBox의 `direction`, `align`, `menuWidth`   | 열리는 방향, 정렬과 너비            | [Popover의 placement와 너비](../../../packages/shared/src/catalog/runtime/domBinding.runtime.ts#L3236)로 반영한다. 부품에 직접 지정한 값이 우선한다.                                                                                                                                                      |
| GridList의 `layout`                                   | `waterfall` 포함                    | [RAC에는 grid를 전달](../../../packages/shared/src/catalog/runtime/dom/delegated.card.ts#L102)하고 Composition이 waterfall 배치를 처리한다.                                                                                                                                                               |
| NumberField의 `hideStepper`                           | 증감 버튼 숨김                      | [증감 부품의 표시 조건](../../../packages/shared/src/catalog/runtime/presence.ts#L3305)을 Canvas와 DOM에 함께 적용한다.                                                                                                                                                                                   |
| Table의 `selectionStyle`                              | `checkbox` 또는 `highlight`         | [선택 동작](../../../packages/shared/src/components/selectionStyle.ts#L21)을 각각 `toggle`과 `replace`로 변환하고 [선택 열](../../../packages/shared/src/catalog/resolution/tableColumns.ts#L917)과 [강조 표시](../../../packages/shared/src/catalog/runtime/domRegistry.components.tsx#L304)도 결정한다. |

Table을 예로 들면 `selectionStyle`을 RAC의 `selectionBehavior`로 일괄 치환하면 선택 열의 표시 여부를 정할 정보가 사라진다. 저장 형식과 실행 API를 연결하는 변환을 유지해야 한다.

## 7. Button에 적용한 전환안

[팔레트 Button의 생성 계약](../../../apps/builder/src/builder/components/reusablePropsSchemas.ts#L13)은 primitive의 `children`을 원본의 `label`과 `icon`으로 바꿔 제공한다. 비숨김 속성 10개를 다음과 같이 나눌 수 있다.

| 담당             | 속성                                           | 보존할 동작                                                                                                                                                |
| ---------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RAC 동작         | `type`, `isDisabled`, `autoFocus`, `isPending` | 폼 동작, 비활성화, 포커스, 처리 중 누르기 차단. [진행 표시 시점과 모양](../../../packages/shared/src/catalog/document/buttonPending.ts)은 별도로 유지한다. |
| Composition 원본 | `label`, `icon`                                | [Text와 Icon 자식](../../../packages/shared/src/catalog/document/generated/reusableOriginLibrary.ts#L5248)에 내용을 전달한다.                              |
| Composition 표현 | `variant`, `size`, `fillStyle`, `staticColor`  | D2가 이름과 허용값을 제공하고 D3가 상태별 색, 치수, 모양을 결정한다.                                                                                       |

이 구분은 사용자가 먼저 그린 Frame을 Button으로 전환하는 기능에도 적용할 수 있다. 기존 배경·테두리와 Text를 보존하고 루트에 Button 동작을 연결하는 방식이다. 현재 [Create component](../../../packages/shared/src/catalog/commands/components.ts#L486)는 선택한 노드를 원본 루트로 유지한다. 이름만 Button으로 바꿔도 동작이 연결되는 기능은 없다.

사람과 AI가 같은 편집 계약에서 허용 속성과 전환 가능 여부를 읽도록 하면 모델에 React 콜백이나 라이브러리별 DOM 구조를 전달할 필요가 줄어든다. [ADR-358의 제안](../../adr/358-builder-agent-api-one-contract.md#L114)은 기존 계약을 조회하고 실행하는 범위다. Frame을 Button으로 바꾸는 새 문서 명령이나 구현체 선택은 이 조사에서 구현하거나 검증하지 않았다.

## 8. 기존 검사에서 놓치는 선택지

[D2 정적 검사](../../../apps/builder/src/builder/catalogRuntime/__tests__/d2S2Alignment.static.test.ts#L234)는 바인딩에 명시된 `contract.options`를 대조한다. [생성 시점의 선택지](../../../apps/builder/src/builder/catalogRuntime/creationContract.ts#L118)는 원본의 `propChoices`나 활성 디자인 규칙에서도 만들어진다. 예를 들어 [Button의 크기 목록](../../../packages/shared/src/catalog/document/codeCatalogLibrary.ts#L531)은 규칙에 있는 크기 이름을 사용한다.

기본 생성 계약에서 비어 있지 않은 선택지를 설치 타입의 닫힌 문자열 리터럴 목록과 비교했다. S2에 없는 선택지가 12개 타입의 `size`에서, RAC에 없는 선택지가 GridList의 `layout`에서 확인됐다.

| 비교 기준 | 대상                                                                                                                      | Builder가 추가로 제공하는 값 |
| --------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| S2        | Badge, Button, LinkButton, ButtonGroup, TextField, NumberField, ColorField, Select, ComboBox, DatePicker, DateRangePicker | `XS`                         |
| S2        | Breadcrumbs                                                                                                               | `S`                          |
| RAC       | GridList                                                                                                                  | `waterfall`                  |

설치된 S2 Button은 S·M·L·XL을 선언한다. [기본 Button 규칙](../../../packages/shared/src/catalog/generated/componentRulesTable.ts#L1177)은 XS도 제공한다. 이런 차이에는 의도한 확장도 포함된다. 향후 검사에서는 실제 생성 선택지와 확장 근거를 함께 확인해야 한다.

## 9. 권장 방향과 검증 범위

D1은 설치된 RAC가 계속 담당한다. D2의 동작 속성은 실제 수신자인 RAC 컴포넌트에서 대조하고, 표현 속성·원본 조립·데이터 연결은 Composition의 편집 계약으로 구분하는 방안을 권장한다. 이때 기존 문서의 값과 부품 주소를 보존하고 Properties와 AI가 같은 계약을 읽도록 한다. D3의 `spectrum2` 디자인 대조는 별도로 유지한다.

### 집계 방법

1. [기존 타입 비교 함수](../../../apps/builder/src/builder/catalogRuntime/__tests__/d2S2Alignment.static.test.ts#L26)로 설치된 패키지의 TypeScript 선언을 읽었다. 상속과 호출 시그니처를 포함하며 S2의 Select → Picker, Table → TableView 등 별칭과 Dialog·CustomDialog 합집합을 적용했다.
2. Vite SSR과 jsdom에서 `getPaletteItems()`의 레이아웃·라이브러리 전용 항목을 제외하고 `componentType ?? type`으로 중복을 제거했다. `catalogCreationEditFields()`의 semantic 필드와 primitive의 `accepts`를 별도로 집계했다.
3. 공통 키 중 Builder의 `boolean`, `number`, `string`이 RAC 타입의 해당 기본형에 포함되거나, 비어 있지 않은 enum 선택지가 RAC의 문자열 또는 문자열 리터럴 허용 범위에 모두 들어가는 경우를 단순 값 후보로 분류했다. 이 기준으로 동작 호환율을 산출하지 않았다.

### 실행 확인

조사 당시 관련 Vitest는 중복 실행을 제외하고 **21개 파일 367건 통과**했다. [RAC 전달 검사 65건](../../../apps/builder/src/builder/catalogRuntime/__tests__/s2RacProps.test.tsx#L507)은 `workspace.execute`로 값을 설정한 뒤 실제 DOM 속성 또는 RAC 수신값을 확인했다. 나머지 검사는 그룹 상태, 처리 중 표시, 폼 전달, 빈 숫자와 날짜 변환, 선택 표현, 원본 부품 조립, AI 카탈로그 등을 다뤘다.

설치 타입 대조와 jsdom 검사는 실제 브라우저의 키보드·접근성 동작이나 Canvas와 Preview의 픽셀 일치를 증명하지 않는다. 일부 jsdom 검사에서는 Canvas의 `getContext()` 미구현 경고가 나왔다. RAC 우선 전환 뒤의 회귀와 성능도 측정하지 않았다.
