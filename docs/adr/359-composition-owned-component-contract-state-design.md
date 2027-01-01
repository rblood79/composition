# ADR-359: 컴포넌트 계약은 Composition 이 소유하고, 상태 디자인은 상태를 받는 부품에 연결한다

## Status

Proposed — 2027-01-01

> [설계 검토 및 보완 확인](reviews/359.md)에서 지적한 판독 범위, 실행 전후 비교, DOM 연결 책임을 HC10과 G7에 반영했다. 구현 및 호환성 시험은 각 Phase에서 수행한다.

- 사용자 요청: /create-adr (2027-01-01) — 붙여 준 설계 요청서 「Composition 독립 컴포넌트 API 및 상태 디자인 아키텍처」. 방향을 정한 원문은 넷이다.
  - 「Composition은 React 컴포넌트 라이브러리를 편집하는 도구에 한정되지 않는 독립적인 노코드 웹 빌더를 지향한다.」
  - 「React Aria를 공식 동작 API로 사용한다는 결정과 Composition의 문서 및 편집 모델이 React Aria 구현 세부사항에 종속되는 것은 구분해야 한다.」
  - 「현재 결정된 D1/D2/D3 경계를 임의로 재판정하거나 새로운 도메인을 추가하지 마라. 경계 변경이 필요하다면 근거와 대안을 제시하고 사용자 결정 대상으로 분리해라.」
  - 「이번 작업은 ADR 설계와 상세 breakdown 작성까지다. 제품 코드 구현, 기존 SSOT 변경, 커밋, push는 진행하지 마라.」
- 사용자 확정 (2027-01-01, `e91b9d2245` 이후). React Aria를 올리거나 Radix·Vercel 등 다른 React 컴포넌트로 교체할 때도 기존 사용자 문서를 새 라이브러리에 종속시키지 않는 것이 최우선 원칙이다. HC10과 G7에 적용하며 아래 미결정 9건과 구분한다.
- 사용자 확정 (2027-01-01, `ba257aa276` 이후). Android·iOS·Windows 등으로 확장할 때도 하나의 사용자 문서를 유지한다. HC11과 G8은 현재 웹 계약의 확장 가능성을 검증한다. 네이티브 앱 제작과 Builder 자체의 네이티브 이식은 각각 후속 설계 범위다.
- 근거 자료는 [D2 조사](../explanation/research/D2_SPECTRUM_S2_REACT_ARIA_2027-01.md) 와 [Agent API 조사](../explanation/research/VERCEL_UI_SDK_AGENT_API_2027-01.md) 다. 조사의 수치 (팔레트 104종 · 비숨김 속성 1,333건 · 상태 조합 592건 · 원본 수정 279.5 ms) 는 조사 문서의 것이고 이번에 다시 실행하지 않았다. Phase 0 이 다시 센다.
- 이번에 코드로 다시 확인한 것은 넷이다. `53db701eab` 기준이다.
  - prop 으로 선택된 노드의 작성 상태값은 Canvas 해석에 닿지 않는다 (아래 문제 4).
  - 문서 · 해석 · 명령 · 규칙 층에서 RAC 계열 패키지를 import 하는 파일은 `document/colorValue.ts` 하나다.
  - 설치된 `react-stately` 의 NumberField 증감 가능 조건 (`useNumberFieldState.mjs:148` · `:156`).
  - 상태별 값을 쓰는 패널 UI 는 없다.
- ADR 한 건으로 쓴다. 분리 여부를 따진 결과는 [breakdown §1](design/359-composition-owned-component-contract-state-design-breakdown.md#1-관련-adr-과의-경계) 에 있다.
- 이 ADR 은 앞선 사용자 결정 셋을 다시 묻는다. 채택 전에는 어느 것도 바뀌지 않는다.
  - D2 정본 순서 (2026-10-09 「S2 고정 우선」).
  - Canvas 의 상태 표시 범위 (2026-07-20 「skia 는 정의하는 빌더」 — [ADR-250](completed/250-preview-expansion-runtime-state.md#L31), 2026-09-21 「캔버스에서 상태를 보여야 한다」 — [ADR-230](completed/230-base-element-state-variant-origins.md#L63)).
  - Canvas 상태 집합과 패널의 상태 선택기 ([ADR-297](completed/297-rule-state-condition-tree-single-priority.md#L163) 의 결정 1 — 묻지 않고 「단일 유지」 로 남았다).
- 첫 출시의 조건이 아니다 ([제품 정의](../PRODUCT.md#첫-출시)).
- 제품 코드와 규칙 파일은 바꾸지 않았다.

## Context

Composition 은 컴포넌트를 세 계약 위에 둔다. D1 은 설치된 `react-aria-components` (RAC), D2 는 S2 → Spectrum Design Data → v3 → 확장 순서의 속성 계약, D3 는 활성 디자인 시스템 한 벌이다 ([정본](../../.claude/rules/ssot-hierarchy.md)). 조사는 이 구조에서 일곱 가지가 어긋난다는 것을 보였다.

**문제 일곱**

1. **계약을 쓰는 곳과 이름의 기준이 다르다.** 1,333건 전부의 편집 · 저장 계약은 이미 Composition 코드가 선언한다 (binding `accepts` · 원본의 속성 스키마 · 정의의 `accepts` · `defaults`). 그런데 이름의 기준은 S2 이고, 대조 게이트는 type 하나에 `fromS2 ?? rac` 를 한 번 적용한다 (`d2S2Alignment.static.test.ts`). 실행을 RAC 와 HTML 에 넘기는 484건은 실제 수신 부품의 타입과 대조되지 않는다. `NumberField.locale` 과 Toolbar 의 `aria-disabled` 는 수신 부품이 받지 않는 키였는데 컴파일을 통과했다 (`ebc3c2bd6b` 가 고쳤다).
2. **허용값을 읽는 곳이 셋이고 서로 다르다.** 패널과 AI 는 binding 의 `options` 를, 문서 검증은 정의의 `propChoices` 를 읽는다. `propChoices` 는 규칙의 `variant` · `size` · `density` 축에서만 만든다. 문자열 선택지를 가진 347건 가운데 목록 밖 값을 넣어 본 343건에서 315건이 저장됐다. 원본은 루트의 선택지도 잃는다 (13개 원본 · 22쌍).
3. **상태 이름 목록이 넷이고 서로 이어져 있지 않다.** 작성 상태 (`StateName` 7) · 표본 상태 (`DisplayStateName` 9) · D3 조건 (`CONDITIONS` 17 · `DOM_CONDITIONS` 16) · binding 의 `rac.states` (primitive 201개 중 26개에만 값이 있다). 어느 부품이 어떤 상태를 받는지는 어디에도 한 줄로 적혀 있지 않다.
4. **Canvas 는 상태를 이름 하나로 읽는다.** 입력은 `displayState` 에서 온 이름 하나다 (`canvasBinding.ts` `catalogNodeState`).
   - 선택 + hover 로 풀면 `selected` 와 `hover` 에 쓴 값이 모두 빠진다. DOM 은 규칙 표 순서로 둘 다 적용한다.
   - `isSelected: true` 인 ToggleButton 에 `selected` 글자색을 쓰면 record 의 `stateVisual` 에는 값이 있고 `visual` 에는 없다. Preview 는 `data-selected` 로 그 색을 그린다. 이번에 확인했고 화면 픽셀은 보지 않았다.
   - 부품 선택자에 건 포커스 링 24개 중 Canvas 가 읽는 것은 3개다.
5. **부모 값에서 자식 상태를 파생하는 곳이 일부뿐이다.** 필드 버튼은 부모의 `isDisabled` 만 본다 (`presence.ts`). NumberField · ComboBox · DatePicker · DateRangePicker 의 읽기 전용과 NumberField 의 범위 끝에서 Preview 의 버튼은 비활성이고 Canvas 는 그대로다. 일반 Group 은 `isInvalid` · `isReadOnly` 를 `data-*` 로만 넘겨 RAC 가 지운다 (`components/Group.tsx`).
6. **상태를 편집하는 화면이 없다.** 상태별 값은 문서 형식 (`stateRules`) 과 명령 (`setLibraryDefault`) 에 있지만 패널은 쓰지 않는다. Library 의 상태 표본 63개는 보여 주기만 한다.
7. **Library 원본을 고치면 뷰 전체를 다시 해석한다.** Button 원본의 Hover 색 하나를 다시 쓰는 데 중앙값 279.5 ms, 재해석 3,613 record 였다. 실제로 색이 바뀐 record 는 81개다. Components 뷰가 값 전용 처리에서 빠져 있다 (`compositionRoot.ts`).

**공통 원인.** 무엇을 편집 · 저장하는가 (계약), 누가 실행하는가 (수신 부품), 어느 부품이 언제 어떤 모양인가 (상태) 가 서로 다른 자리에 손으로 적혀 있고 서로를 읽지 않는다.

**이미 Composition 이 가진 것.** 새로 만드는 것과 구분한다.

- 속성의 편집 계약과 저장 형식, 원본 · 인스턴스 · 부품 주소, 상태별 값의 상속 (`stateRules` — ADR-253).
- 패널과 AI 가 같이 읽는 편집 계약 함수 (`catalogEditContract` · `catalogCreationEditFields`).
- 부모 값에서 자식 표시를 파생하는 경로 (`derivedProps` — ADR-256) 와 유효 상태 함수 (`catalogRuntimeStateOf` — ADR-280).
- 제품 소스의 S2 직접 import 0. 문서 층의 RAC 계열 import 1.

**외부 사례.**

- Webflow 는 Style 패널의 상태 선택기에서 Hover · Pressed · Focused 를 고르고 그 상태의 값만 적는다. 상태는 요소의 스타일 위에 겹치는 차이다 ([Webflow 도움말](https://help.webflow.com/hc/en-us/articles/33961301727251)).
- Framer 는 Hover · Press 를 기본 Variant 에서 갈라 나온 특수 Variant 로 두고 기본 Variant 의 층 구조를 물려받는다 ([Framer Academy](https://www.framer.com/academy/lessons/component-variants-in-framer)).
- Figma 는 상태마다 Variant 하나를 그리고 전환을 잇는다 ([Figma 도움말](https://help.figma.com/hc/en-us/articles/20953528101783-Design-an-interactive-button)). 조합 (Selected + Hover) 은 Variant 를 하나 더 그려야 한다 ([Figma 포럼](https://forum.figma.com/archive-21/states-default-hover-pressed-selected-18909)).
- Radix 는 상태를 `data-state` · `data-disabled` 로, RAC 는 render props 와 `data-*` 로 드러낸다. 스타일은 쓰는 쪽이 정한다 ([Radix 문서](https://radix-ui.com/primitives/docs/guides/styling)).
- 저장소의 앞선 결정: 상태 축을 패널 탭으로 두는 안은 「캔버스에서 상태를 보여야 한다」 로 기각됐고 ([ADR-230 대안 B](completed/230-base-element-state-variant-origins.md#L59)), 원본 안에 차이만 두는 안은 「변형 노드를 직접 편집할 수 없다」 로 기각됐다 ([ADR-234 대안 C](completed/234-variant-instances-and-slot-filled-collections.md#L65)). 그 뒤 ADR-253 이 `stateRules` 상속을 넣었다.

**SSOT 3-Domain 판정.**

- **D2** 가 중심이다. 계약의 소유를 적고 이름의 기준을 역할로 나눈다. 정본 순서를 고치는 일이라 사용자 결정 1 이다.
- **D3** 는 값이 그대로다. 상태의 우선순위를 적는 자리를 하나로 모은다 (ADR-297 의 조건 트리는 그대로).
- **D1** 은 바뀌지 않는다. 상태의 신호 이름을 설치 타입에서 읽기만 한다. Canvas 는 RAC 의 동작을 다시 만들지 않는다.
- D2는 의미상 부품과 상태 키, D3는 그 상태의 디자인을 정한다. D1의 실제 신호와 DOM 선택자는 실행 연결에서 해석한다.

### Hard constraints

- **HC1** 문서 쓰기는 `workspace.execute` 하나다. 명령 → 검증 · commit → Canvas · DOM consumer → 저장 대기열 → History → Autosave → Preview delta 순서를 지킨다. 새 쓰기 경로는 0 이다 (ADR-248).
- **HC2** 마이그레이션 코드는 0이다. 지원 중인 계약 버전의 판독 범위와 저장 형식을 유지한다. 신규 쓰기 검증 강화만으로 버전을 올리지 않는다. 지원하지 않는 버전은 현행대로 거절한다 ([ADR-345](completed/345-design-system-set-d3-values-and-shape.md#L95) · ADR-248). 결정 6으로 버전 변경이 필요하면 결정 7에서 지원 범위와 복구 방안을 먼저 승인받는다.
- **HC3** RAC 의 DOM · ARIA · 키보드 · 포커스는 그대로 쓴다. Canvas 는 포인터 · 키보드의 실시간 상태를 재현하지 않는다 (ADR-250).
- **HC4** 상태의 우선순위를 정하는 곳은 둘뿐이다. D3 의 조건 트리 (키 순서) 와 작성 상태값의 표 (행 순서) 다. 두 소비자가 같은 선언을 읽는다. 세 번째 순서나 파생식은 0 이다 (ADR-297).
- **HC5** 부모 값에서 계산한 자식 상태는 문서에 0 건 저장한다.
- **HC6** 속성 전달을 위해 손으로 적는 표는 「type → RAC 수신 부품」 과 예외 변환뿐이고 설치 타입에 컴파일로 묶인다. 속성 1,333건을 다시 적은 표는 0 이다 (ADR-912).
- **HC7** 상태 미리보기를 켜고 끄는 동안 문서 판 · History · 저장 대기열 · Preview delta 는 변하지 않는다. 칠만 바뀌는 미리보기의 레이아웃 호출은 0 이다. Canvas 프레임은 60Hz floor (p95) 를 지킨다.
- **HC8** 디자인 시스템 한 벌은 prop 이름 · 선택지 · `sizes` 와 `variants` 의 키 · 기본값을 바꾸지 못한다 (ADR-345 V6).
- **HC9** AI 전용 컴포넌트 목록과 쓰기 경로는 0 이다 (ADR-358 HC1 · HC4).
- **HC10 문서 의미 보존과 라이브러리 독립성 (최우선)**. 실행 라이브러리가 Composition의 기존 문서 계약을 충족해야 한다. React Aria의 버전 변경이나 다른 구현체로의 교체를 위해 사용자 문서를 변환하거나 계약 버전을 올리거나 기존 지원을 축소할 수 없다. 공개 키와 기본값은 라이브러리와 이름이 같아도 Composition이 정한다.
  - 컴포넌트 역할, 부품 주소와 참조, 명시값과 상속의 구분, 상태별 디자인과 재정의를 유지한다. 같은 디자인 시스템과 입력 조건에서 최종 표현, 접근성 이름과 역할, 키보드·포커스 및 동작 결과를 유지한다. 테마를 바꿔도 작성값과 참조는 보존한다.
  - 구현체별 차이는 실행 연결에서 흡수한다. 기존 계약을 충족하지 못하면 교체를 보류하고 기존 구현을 유지한다. 별도로 승인한 제품 동작 변경은 G7에서 따로 검증하며 라이브러리 제약을 이유로 HC10을 면제하지 않는다.
- **HC11 플랫폼 독립성과 확장 가능성**. HC10을 새 플랫폼에도 적용한다. 문서 모델, 컴포넌트와 부품의 의미, 디자인·상태·레이아웃·동작과 접근성의 공통 의미를 Composition이 정의한다. 웹의 DOM·접근성 실행 기준은 HC3를 유지한다. 특정 UI 라이브러리, 프레임워크, 렌더러 또는 운영체제의 실행 객체나 API를 공통 계약의 필수 조건으로 삼지 않는다.
  - 입력·표시·접근성은 대상별 실행 연결에서, 저장 장치와 통신은 Builder 호스트에서 처리한다. 공통 의미로 표현할 수 없는 기능은 적용 대상과 지원 조건을 명시한 플랫폼 확장으로 구분한다. 기존 웹 전용 작성값도 그대로 보존한다.
  - 플랫폼 추가를 이유로 기존 문서의 재작성·강제 변환·버전 인상이나 웹 기능 축소를 요구하지 않는다. 의미를 보존할 수 없으면 사유와 영향을 알리고 해당 대상의 출력을 보류한다. 원본과 기존 웹 경로는 계속 사용할 수 있어야 한다.

### Soft constraints

- ADR-357 · 358 은 Proposed 이고 구현 전이다. 358 의 Phase 1 은 이 ADR 이 고치는 파일 (`creationContract.ts` · `editContract.ts`) 을 읽는다.
- 사용자 문서의 표본이 없다. 목록 밖 값을 가진 문서가 얼마나 있는지 셀 수 없다.
- 상태 조합 592건의 Canvas 표시는 전수 확인된 적이 없다.
- 성능 수치는 Node · Vitest 의 동기 명령 시간이다. 실제 Builder 의 프레임은 재지 않았다.

## Alternatives Considered

같은 네 축으로 견준다. 위험의 근거 경로는 대안마다 적는다.

### 대안 A: 지금 구조를 유지하고 결함만 고친다

- 설명: D2 는 S2 우선을 그대로 둔다. 조사에서 나온 결함 (Group 전달, 필드 버튼, 선택지 검증) 을 하나씩 고친다. 상태 편집 화면은 만들지 않는다.
- 위험: 기술(L) / 성능(L) / 유지보수(H) / 마이그레이션(L)
  - 유지보수 H: 원인이 남는다. 수신 부품과 대조하지 않는 게이트 (`d2S2Alignment.static.test.ts`), 타입 없는 전달 (`runtime/dom/delegated.shared.withI18n.ts` `nodeTreeField` 의 `Record<string, unknown>`), 상태 이름 목록 넷 (`document/types.ts` · `rule/conditionTree.ts` · `catalog/types.ts`) 이 그대로라 같은 종류의 결함이 다시 생긴다. 사용자가 그린 구조에 의미를 붙이는 방향과 상태 편집은 열리지 않는다.

### 대안 B: 계약과 상태 해석만 맞춘다 (부분 전환)

- 설명: 계약의 소유와 이름 기준을 적고, 허용값을 한 곳에서 읽고, 전달을 타입으로 묶는다. 상태 표를 하나로 모으고 Canvas 가 유효 상태 집합으로 평가하게 한다. 자식 상태 파생을 표로 만든다. 상태 편집 화면과 Library 갱신 범위는 하지 않는다.
- 위험: 기술(H) / 성능(L) / 유지보수(L) / 마이그레이션(M)
  - 기술 H: Canvas 의 상태 입력을 이름 하나에서 집합으로 바꾼다. 모든 컴포넌트의 상태 칠이 지나는 길이다 (`runtime/rulePaint.ts` · `resolution/resolver.ts` `stateValues` · `apps/builder/src/builder/catalogRuntime/ruleShapes.ts` · `canvasBinding.ts`).
  - 마이그레이션 M: 신규 쓰기 목록을 판독에도 쓰면 기존 문서가 거절된다. 두 검사를 분리한다 (HC10).
  - 한계: 상태별 값을 쓰는 길이 여전히 명령과 AI 뿐이다. 사용자 기획의 「부품 선택 → 상태 선택 → Canvas 에서 직접 디자인」 이 없다.

### 대안 C: 대안 B 위에 상태 직접 편집 · 갱신 범위 · 공통 조회를 단계로 올린다 (전체 전환)

- 설명: 대안 B 를 앞 단계로 두고, 그 위에 Library 에서 부품과 상태를 골라 Canvas 에서 편집하는 화면, 원본 수정의 갱신 범위 축소, 패널과 AI 가 읽는 계약 조회를 올린다. 단계마다 Gate 를 두고 대안 B 가 끝난 자리에서 멈출 수 있다.
- 위험: 기술(H) / 성능(H) / 유지보수(M) / 마이그레이션(M)
  - 기술 H: 세션의 상태 미리보기가 문서 · History · 저장 · DOM 에 새지 않아야 한다 (`runtime/compositionRoot.ts` `previewRecord` · `apps/builder/src/builder/catalogRuntime/session.ts` · `workspace.ts`). 잠금을 푼 사본 루트와 정의 재정의가 같은 상태값을 읽지 않는 차이가 남아 있다 (`commands/originFork.ts` · `commands/components.ts` `setLibraryDefault`).
  - 성능 H: Components 뷰는 값 전용 처리에서 빠져 모든 루트를 다시 그린다 (`runtime/compositionRoot.ts` 의 `valuePlan` · `structureChanged` · `overrideDependents`). `stateRules` 쓰기는 색만 바뀌어도 배치에 영향을 주는 것으로 판정된다 (`transactions/transaction.ts` `operationAffectsLayout`).
  - 유지보수 M: 상태 선택 UI 가 빌더 chrome 에 생긴다 (`panels/styles` · `panels/properties`).

### 대안 D: RAC 의 props 를 문서 스키마로 삼는다 (일괄 전환)

- 설명: 공개 속성 이름을 RAC 이름으로 바꾸고 RAC 의 props 타입을 저장 형식으로 쓴다. 편집 계약을 RAC 타입에서 생성한다.
- 위험: 기술(H) / 성능(L) / 유지보수(C) / 마이그레이션(C)
  - 유지보수 C: 문서가 라이브러리의 구현에 묶인다. RAC 가 이름을 바꾸면 문서의 뜻이 바뀐다. 1,333건 중 849건 (디자인 507 · 콘텐츠 202 · 자체 동작 140) 은 RAC 에 받는 곳이 없다. `Table.selectionStyle` 처럼 한 값이 선택 동작과 선택 열을 함께 정하는 속성은 나눌 수 없다 (`components/selectionStyle.ts` · `resolution/tableColumns.ts`).
  - 마이그레이션 C: 기존 공개 이름과 저장값이 전부 바뀐다. 변환 코드를 두지 않는 정책 (HC2) 에서는 모든 문서가 거절된다.
  - 기술 H: 함수 · 객체 props 는 저장할 수 없다 (`validate` · `isDateUnavailable` — `bindings/validateProp.ts` · `runtime/dom/delegated.date.ts`).

### 대안 E: 상태마다 원본을 하나씩 둔다 (상태 표본을 편집 대상으로 넓힌다)

- 설명: 지금의 상태 표본 정의 63개를 모든 부품 · 상태로 넓히고 각 표본을 직접 편집한다. ADR-230 의 방식을 확대한다.
- 위험: 기술(M) / 성능(H) / 유지보수(H) / 마이그레이션(M)
  - 성능 H · 유지보수 H: 조합이 곱으로 는다 (상태 × 부품 × 반응형 구간). Library 카드의 인스턴스는 2026-12-15 에 줄였다 (`apps/builder/src/builder/catalogRuntime/componentsPage.ts`). 복합 상태는 표본을 하나 더 만들어야 한다 (Figma 의 Selected + Hover 사례와 같다). 잠금 해제는 상태 정의를 복제 대상에서 뺀다 (`commands/originFork.ts`). 표본의 상태는 이름 하나라 조합을 담지 못한다 (`resolution/resolver.ts` `DISPLAY_PAINT_STATE`).

### 대안 F: 계약만 맞추고 상태는 그대로 둔다

- 설명: 모든 대안에 HIGH 가 있어 더한 안이다. 허용값을 한 곳에서 읽고 전달을 타입에 묶는 데서 멈춘다 (Phase 0 · 1). Canvas 의 상태 입력, 자식 파생, 상태 편집은 건드리지 않는다.
- 위험: 기술(M) / 성능(L) / 유지보수(M) / 마이그레이션(M)
  - 기술 M: 어댑터 전체에 타입을 건다. 오류 수를 아직 세지 않았다 (`runtime/dom/delegated.*.ts`).
  - 유지보수 M: 문제 3 ~ 7 이 남는다. 상태 이름 목록 넷과 Canvas · DOM 의 상태 차이가 그대로다.
  - 마이그레이션 M: 대안 B 와 같다.

### Risk Threshold Check

| 대안 | HIGH+                                | 판정                                                                                            |
| ---- | ------------------------------------ | ----------------------------------------------------------------------------------------------- |
| A    | 유지보수 H                           | 원인을 남긴다. 기획 방향이 열리지 않는다                                                        |
| B    | 기술 H                               | Canvas 의 상태 입력을 바꾼다. 상태 편집이 빠진다                                                |
| C    | 기술 H · 성능 H                      | 기술은 Phase 2 · 4, 성능은 Phase 5 에 걸린다. 앞 단계는 대안 B 와 같고 그 자리에서 멈출 수 있다 |
| D    | 유지보수 C · 마이그레이션 C · 기술 H | 문서를 구현에 묶는다. 근본적으로 다른 접근 (B · C) 이 이미 있다                                 |
| E    | 성능 H · 유지보수 H                  | 조합이 곱으로 는다                                                                              |
| F    | 없음                                 | HIGH 를 피하지만 상태에 관한 문제 다섯 (3 ~ 7) 이 남는다                                        |

루프 1회. A ~ E 모두 HIGH 가 있어 F 를 더했다. F 는 HIGH 가 없지만 요청의 중심인 상태 디자인을 다루지 않는다. 그래서 C 를 고르고 HIGH 가 걸린 단계마다 Gate 를 둔다. 위험을 받아들이는 근거는 Decision 에 적는다. 「Phase 4 · 5 를 별도 ADR 로 나눌 수 있는가」 도 따졌다. 나눌 수 있지만 Phase 4 의 Gate 가 Phase 2 · 3 의 상태 해석에 기대므로 한 문서에서 단계로 관리한다 ([breakdown §1](design/359-composition-owned-component-contract-state-design-breakdown.md#1-관련-adr-과의-경계)).

## Decision

**대안 C 를 고른다.** Phase 0 ~ 3 은 대안 B 와 같고, Phase 3 의 Gate 를 지난 자리가 첫 멈춤점이다.

```mermaid
flowchart TB
    subgraph Builder["Builder"]
        Canvas["Canvas"]
        Library["Components · Library"]
        Props["Properties · Styles"]
        AI["AI (ADR-358 의 조회)"]
    end
    subgraph Contract["문서 · 편집 계약 — Composition 소유, 구현체 중립"]
        D2["D2 · 속성 · 허용값 · 기본값 · 주소"]
        Parts["부품과 상태 (상태 표 · 파생 표)"]
        D3["D3 · 활성 한 벌의 규칙"]
    end
    Graph["CatalogGraph (workspace.execute)"]
    subgraph Exec["실행 연결"]
        Signals["부품 주소와 상태 → DOM 대상과 신호"]
        Adapters["타입으로 묶은 전달"]
    end
    subgraph Render["렌더"]
        Skia["Canvas · Skia"]
        DOM["Preview · Publish"]
        RAC["React Aria"]
        HTML["HTML"]
    end
    Canvas --> D2
    Library --> D2
    Props --> D2
    AI --> D2
    D2 --> Graph
    D2 --> Parts
    Parts --> D3
    D3 --> Skia
    D3 --> Signals
    Parts --> Signals
    Signals --> DOM
    Graph --> Adapters
    Adapters --> RAC
    Adapters --> HTML
    RAC --> DOM
    HTML --> DOM
    Parts -. "유효 상태 (prop · 파생 · 미리보기)" .-> Skia
    RAC -. "실제 상태 (data-*)" .-> DOM
```

### 결정

1. **계약을 세 층으로 나누고 경계를 게이트로 지킨다.** 문서 · 편집 계약 (`document/` · `resolution/` · `commands/` · binding 의 속성 계약) 은 구현체를 모른다. 실행 연결 (`runtime/dom/` · `components/`) 만 RAC 타입을 안다. 문서 층에서 기존 색상 파서만 예외로 허용한다. 구현체를 고르는 추상 계층은 만들지 않는다.
2. **D2 는 Composition 이 소유하고, 이름의 기준은 역할로 나눈다** (사용자 결정 1).
   - 값을 그대로 넘기는 새 동작 속성은 실제 RAC 수신 부품의 키와 타입을 먼저 따른다.
   - 디자인 · 콘텐츠 · 조립 · 변환 속성의 이름은 지금 순서 (S2 → Spectrum Design Data → v3 → 확장) 를 유지하고 출처를 적는다.
   - 이미 공개한 이름은 바꾸지 않는다. 게이트는 type 이 아니라 키마다 판정한다.
   - S2 는 시각 축의 이름과 `spectrum2` 한 벌의 값을 대조하는 기준으로 남는다.
3. **판독·신규 쓰기·실행을 구분한다.** 기존에 읽던 값은 그대로 왕복한다. 패널·AI·명령은 같은 문맥의 신규 쓰기 허용값을 공유하고, 실행 연결은 실제 수신자와 기존 처리 조건을 지킨다. 원본은 별도 선택지가 없을 때 루트 선택지를 잇는다. `size`의 이름과 기본값은 D2, 치수는 D3가 맡는다.
4. **실행 연결은 타입으로 묶는다.** 「type → RAC 수신 부품」 표 하나 (ADR-280 의 `RacPropsOf` 를 넓힌다) 를 두고, 전달 값을 그 부품의 설치 타입에 `satisfies` 로 대조한다. 키나 값을 바꾸는 전달만 어댑터 옆에 적는다. 속성마다 수신자를 적은 표는 만들지 않는다. 선언한 키를 무시하거나 덮어쓰는 경우는 수신값 시험으로 본다.
5. **상태의 의미와 실행 신호를 분리한다.** 공통 표는 상태 키·D3 조건·Canvas의 값 출처와 우선순위를 담는다. DOM 시트 생성기는 실행 연결에서 부품별 선택자와 신호를 받아 같은 순서를 적용한다. 기존 D3의 RAC 선택자는 전환 대상을 열거하고 G2에서 분리를 확인한다.
6. **Canvas 는 유효 상태의 집합으로 그린다.** 집합은 해석된 prop, 부모에서 파생한 값, `displayState`, 세션의 미리보기를 이 순서로 겹친 것이다. 포인터와 키보드의 실시간 상태는 재현하지 않는다. 그래서 prop 으로 켜진 상태의 작성값과 복합 상태가 Canvas 에 닿는다.
7. **자식 상태는 부모 값에서 파생하고 저장하지 않는다.** 파생 규칙을 표로 적고 규칙마다 설치된 RAC 의 결과를 대조군으로 둔다. 파생이 읽는 것은 해석된 문서 값뿐이다. 이벤트 · 시간 · 포커스 이동 · 목록 탐색은 만들지 않는다. 읽기 전용을 모든 자식의 비활성으로 바꾸지 않는다.
8. **상태는 Library 에서 부품을 골라 Canvas 에서 편집한다** (사용자 결정 3). 상태 선택은 세션에만 둔다. 쓰기는 기존 명령 (`setLibraryDefault` 의 `stateRules` · 노드의 상태값 쓰기) 으로 하고 쓴 필드만 저장한다. 처음에는 배치에 영향이 없는 칠 항목만 쓴다. 상태 표본 정의 63개와 `displayState` 는 그대로 두고 비교용으로 쓴다. 상태마다 원본을 복제하지 않는다.
9. **원본 수정은 그 원본을 쓰는 record 만 다시 해석한다.** Components 뷰에도 값 전용 처리를 적용하고, 칠만 바꾸는 상태값 쓰기는 배치를 다시 계산하지 않는다. 결과는 전체 재해석과 같아야 한다.
10. **패널과 AI 는 계약 조회 함수 하나를 읽는다.** 지금의 편집 계약 함수에 부품과 상태를 더한다. AI 의 입구 · 투영 · 도구는 ADR-358 의 것이다. 이 ADR 은 조회할 내용만 넓힌다.
11. **사용자가 그린 구조를 Button 으로 바꾸는 기능과 다른 headless 구현체의 연결은 만들지 않는다.** 이 계약이 둘을 막지 않는지만 확인한다 ([breakdown §9](design/359-composition-owned-component-contract-state-design-breakdown.md#9-확장-검증--frame-에서-button-으로)).
12. **공통 의미와 플랫폼별 구현을 구분한다.** 현재 웹의 D1은 설치된 RAC와 HTML을 따른다. 웹에서 쓰는 키는 유지하고 그 의미와 연결 조건을 기존 계약에서 읽는다. 플랫폼별 분류와 지원 판정은 [breakdown §8.3](design/359-composition-owned-component-contract-state-design-breakdown.md#83-플랫폼-독립성-검증-g8)을 따른다.

### 기각 사유

- **A**: 결함은 고쳐지지만 결함을 만드는 구조 (대조 없는 전달 · 흩어진 상태 목록) 가 남는다.
- **B**: 대안 C 의 앞 단계로 채택했다. 혼자서는 상태 편집이 빠진다.
- **F**: 대안 C 의 Phase 0 · 1 과 같다. 혼자서는 Canvas 와 Preview 의 상태 차이와 자식 상태의 결함이 남는다.
- **D**: 문서의 뜻이 구현체의 이름에 묶인다. 사용자 원문 「문서 및 편집 모델이 React Aria 구현 세부사항에 종속되는 것은 구분해야 한다」 와 반대다.
- **E**: 조합이 곱으로 늘고 복합 상태마다 표본이 하나 더 든다. 기존 표본은 비교용으로 남긴다.

### 위험 수용 근거

- 기술 H 는 Phase 2 (Canvas 의 상태 입력) 와 Phase 4 (미리보기), 성능 H 는 Phase 5 에 걸린다. 어느 Phase 도 저장 형식을 바꾸지 않아 각각 되돌릴 수 있다.
- Phase 2 는 바꾸기 전후의 record 를 전량 비교해 막는다. 라이브러리에 기본으로 든 작성 상태값이 없으므로 달라져도 되는 곳은 사용자가 상태값을 쓴 노드뿐이다.
- 상태 미리보기는 이미 있는 길 (`previewRecord` — 문서 · History · 저장 · DOM 에 닿지 않는 Canvas 전용 미리보기) 의 좁은 판이다. 조사에서 칠만 계산한 실험은 레이아웃 호출 0 · 0.031 ms 였다.
- 상태값을 쓰는 저장 형식과 명령은 이미 있다. 새 형식이 없어 되돌려도 문서가 유효하다.

### 사용자 결정 9건

execute-adr 가 해당 Phase 에 닿을 때 묻는다. 권장안은 [breakdown §10](design/359-composition-owned-component-contract-state-design-breakdown.md#10-사용자-결정-9건) 에 근거와 함께 있다.

1. **D2 정본 순서의 개정** (Phase 1 앞). 2026-10-09 결정을 「역할로 나눈 기준」 으로 고칠 것인가. 고치면 규칙 파일과 ADR-063 의 표, 게이트가 함께 바뀐다.
2. **RAC 버전의 고정** (Phase 1). 작업 공간의 `^1.22.1` 을 검증한 판으로 고정할 것인가.
3. **Canvas 의 상태 미리보기와 상태 선택 UI** (Phase 4 앞). ADR-230 의 「state 탭 0」 과 ADR-297 의 「단일 유지」 를 고칠 것인가.
4. **작성 상태값이 부딪힐 때의 순서** (Phase 2). 지금 DOM 의 표 순서를 지킬 것인가 (권장), 인스턴스가 쓴 값을 항상 앞세울 것인가. 뒤쪽은 기존 문서의 Preview 표시를 바꾼다.
5. **신규 쓰기의 허용값** (Phase 0 끝). 어떤 속성을 닫힌 목록으로 둘 것인가. 일반 ActionButtonGroup의 옛 메뉴 키는 판독과 값 보존을 유지하고 신규 쓰기에서는 제외한다.
6. **작성할 수 있는 상태의 확장** (Phase 4 뒤). `invalid` · `readOnly` · `expanded` 같은 상태에도 값을 쓰게 할 것인가. 넓히면 문서 계약 버전이 오른다.
7. **버전 지원 정책** (Phase 0 끝). 현행 미지원 버전 거절 정책의 유지 여부를 정한다. 같은 버전에서 이미 열리는 문서는 HC10으로 보호한다. 향후 지원 종료는 별도 결정으로 남긴다.
8. **Frame 을 Button 으로 바꾸는 기능** 을 후속 ADR 로 둘 것인가.
9. **D3 두 건.** SegmentedControlItem 의 Hover 글자색과 SelectBox 의 Pressed 축소를 `spectrum2` 한 벌에 넣을 것인가.

### 하지 않는 것

- 공개 속성 이름의 일괄 변경, RAC props 타입의 문서 스키마화, React 트리의 저장.
- Canvas 에서 RAC 의 동작을 다시 만드는 일 (이벤트 · 포커스 이동 · 목록 탐색 · 타이머).
- 상태 조합마다 원본이나 트리를 미리 만드는 일.
- Android·iOS·Windows용 코드 생성, 패키징, 네이티브 렌더러나 Builder 앱 개발. 공통 문서에 플랫폼 선택 필드를 추가하거나 플랫폼별 사본을 저장하는 일.
- 다른 headless 구현체의 연결과 구현체 선택 기능.
- Frame 을 Button 으로 바꾸는 명령과 화면 (사용자 결정 8).
- AI 의 조회 입구 · 도구 · 투영 (ADR-358).
- 반응형 구간마다 상태값을 따로 두는 일.
- 나머지 37건의 「전용 표현 없음」 을 결함으로 고치는 일. 동작 상태 · 의도한 무변화 · 디자인 누락 · 미지원 · 미검증으로 나눠 적기만 한다 ([breakdown §6.4](design/359-composition-owned-component-contract-state-design-breakdown.md#64-조사에서-나온-항목의-처리)).

> 구현 상세: [359-composition-owned-component-contract-state-design-breakdown.md](design/359-composition-owned-component-contract-state-design-breakdown.md)

## Risks

| ID  | 위험                                                                                                                 | 심각도 | 대응                                                                                                            |
| --- | -------------------------------------------------------------------------------------------------------------------- | :----: | --------------------------------------------------------------------------------------------------------------- |
| R1  | Canvas 의 상태 입력을 집합으로 바꾸다 기존 화면이 달라진다 (`rulePaint.ts` · `resolver.ts` · `ruleShapes.ts`)        |  HIGH  | 바꾸기 전후의 record 를 전량 비교한다. 달라지는 곳은 작성 상태값이 있는 노드뿐이어야 한다 (G2)                  |
| R2  | 상태 미리보기가 문서 · History · 저장 · Preview 에 샌다 (`compositionRoot.ts` · `session.ts` · `workspace.ts`)       |  HIGH  | 켜고 끄는 무작위 시험에서 네 값이 그대로여야 한다 (G4)                                                          |
| R3  | Library 갱신 범위를 줄이다 덜 그린다 (`compositionRoot.ts` 의 `valuePlan` · `overrideDependents` · `transaction.ts`) |  HIGH  | 줄인 결과를 전체 재해석 결과와 record 마다 견준다. 다르면 넓은 쪽으로 되돌린다 (G5)                             |
| R4  | 파생 규칙이 RAC 의 실제 결과와 어긋난다 (`presence.ts` · `runtimeStateProps.ts` · 설치된 `react-stately`)            |  MED   | 규칙마다 설치된 RAC 를 렌더한 결과와 경우 표로 견준다. RAC 판을 올릴 때 다시 돈다 (G3)                          |
| R5  | 새 쓰기 제한이 기존 문서의 열기·재저장·다른 필드 편집까지 막는다                                                     |  HIGH  | 기존 값 보존과 신규 쓰기 거절을 같은 표본에서 검사한다 (G1 · G7)                                                |
| R6  | ADR-358 의 Phase 1 과 같은 파일을 고친다                                                                             |  MED   | 조회 함수의 반환 형식은 더하기만 한다. 358 의 투영 파일 (`services/ai/compiler/`) 은 고치지 않는다              |
| R7  | 「type → 수신 부품」 표가 낡는다                                                                                     |  MED   | 설치 타입에 `satisfies` 로 묶는다. 이름이 틀리면 컴파일이 멈춘다                                                |
| R8  | 잠금을 푼 사본 루트와 정의 재정의가 다른 상태값을 읽는다                                                             |  MED   | Phase 4 가 쓰는 곳을 정의 재정의 하나로 정하고 두 위치를 같이 시험한다                                          |
| R9  | 타입 검사가 잡지 못하는 전달 (선언은 했지만 무시 · 덮어씀) 이 남는다                                                 |  MED   | 수신값 시험 (`s2RacProps.test.tsx`) 을 위임 조합에 대응시켜 빈 곳을 적는다                                      |
| R10 | 상태 조합 592건의 Canvas 표시가 미검증인 채 편집 화면이 열린다                                                       |  MED   | 상태 선택기는 Canvas 가 읽는 것으로 등록된 상태만 보여 준다. 나머지는 이유와 함께 「지원하지 않음」 으로 답한다 |
| R11 | 규칙 파일 · 스킬 · ADR-063 의 D2 문구가 낡는다                                                                       |  LOW   | Phase 1 의 같은 커밋에서 고친다. `docs:stale-symbols` 가 막는다                                                 |
| R12 | 수신자·기본값·DOM 구조가 바뀌어 같은 JSON과 CSS로 다른 결과가 나온다                                                 |  HIGH  | 변경 전 승인된 동작과 변경 후 결과를 부품별로 대조한다 (G7)                                                     |
| R13 | 실행 환경의 단위·이벤트·접근성 제약을 문서에 기록하거나 미지원 기능을 빠뜨려 다른 대상에서 의미가 달라진다           |  HIGH  | 공통 계약의 의존성과 플랫폼 확장을 구분하고, 지원·미지원 두 경우에 원본 보존과 진단을 확인한다 (HC11 · G8)      |

## Gates

집행은 인접 시험과 pre-push 게이트, 실제 Builder 확인이다. 측정 조건과 경우 표는 [breakdown §7 · §11](design/359-composition-owned-component-contract-state-design-breakdown.md#7-성능과-갱신-범위) 에 있다.

| Gate | 시점                                                          | 통과 조건                                                                                                                                                                                                                                                                                                               | 실패 시 대안                                                                                         |
| ---- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| G0   | Phase 0 끝                                                    | 수신 부품·닫힌 목록·Canvas 소비 경로와 G7·G8 기준 표본을 확정한다. 같은 조건의 성능 측정 두 번에서 카운트가 같다. 결정 1·5·7을 기록한다                                                                                                                                                                                 | 불안정한 지표는 제외하고 기준이나 결정이 빠진 전환은 시작하지 않는다                                 |
| G1   | Phase 1 끝                                                    | 104종의 같은 문맥에서 패널·AI·명령의 신규 값 검증이 일치한다. 기존 값은 목록 밖도 왕복한다. 수신 타입 예외는 이름과 근거가 있고 문서 층의 RAC import는 기존 색상 파서 예외만 허용한다                                                                                                                                   | 판독을 유지하고 문제가 있는 쓰기 변경을 되돌린다                                                     |
| G2   | Phase 2 끝                                                    | 같은 RAC에서 분리 전후 상태 시트가 바이트로 같고 중립 상태·파생·부품 규칙에 RAC 선택자가 없다. 상태 집합 × 작성값 × 범위 무작위 시험에서 Canvas와 Chromium 계산값이 같다. 작성값 없는 record는 같고 prop으로 켠 상태의 작성값이 Canvas에 닿는다                                                                         | 차이가 난 연결을 수정하고 이전 경로로 복구한다                                                       |
| G3   | Phase 3 끝                                                    | 경우 표마다 Canvas 파생 결과가 실제 DOM과 일치하고 자식 작성값은 불변이다. G7에서 기존 지원 결과도 확인한다                                                                                                                                                                                                             | 기존 지원을 미지원으로 낮추지 않는다. 원인을 고치거나 전환을 되돌린다                                |
| G4   | Phase 4 끝                                                    | 미리보기를 켜고 끄는 무작위 시험에서 문서 판 · History 길이 · 저장 대기열 · Preview delta 가 그대로다. 상태값 하나를 쓰면 문서 항목 하나가 바뀌고 되돌리기 한 번으로 돌아온다. 지우면 상속값으로 돌아온다. 대표 컴포넌트의 편집한 상태가 Canvas 와 Preview 에서 같다. 사본 루트와 인스턴스가 같은 값을 읽는다 (R2 · R8) | 새는 경로가 남으면 상태 선택기를 Library 잠금 해제 화면 밖으로 내보내지 않는다                       |
| G5   | Phase 5 끝                                                    | 원본의 칠 전용 상태값 쓰기에서 재해석한 record 수가 뷰의 크기와 무관하다 (관계없는 카드를 늘려도 같다). 레이아웃 호출은 0 이다. 줄인 결과가 전체 재해석과 record 마다 같다. 수정 전 코드를 낮춘 상한으로 판정하면 게이트가 막는다. 실제 Builder 의 프레임 p50 · p95 · p99 를 기록한다 (R3)                              | 결과가 다르면 그 갈래만 전체 재해석으로 남긴다. 시간은 개선을 주장하지 않는다                        |
| G6   | Phase 6 끝                                                    | 패널과 ADR-358 의 설명이 같은 조회 함수를 읽는다 (다른 목록 0). 104종의 비숨김 속성마다 편집 · 저장 계약이 있고, 위임 속성은 타입으로 묶였거나 예외에 있다. 속성 전달의 수기 표는 수신 부품 표와 예외뿐이다 (HC6)                                                                                                       | 빠진 type 을 목록으로 남기고 닫지 않는다                                                             |
| G7   | Phase 0 기준 확정 후 관련 변경마다, Phase 6 종결 전           | [호환성 검증](design/359-composition-owned-component-contract-state-design-breakdown.md#82-호환성-검증-g7)에서 동일 원본의 판독·재저장·편집·부품·디자인·키보드·접근성·동작을 대조한다. 라이브러리 갱신·교체 시 전수 표본에서 문서 변환 요구, 구현체 전용 저장값, 지원 강등, 누락과 미승인 차이가 모두 0건이어야 한다    | 실행 연결을 보완해 재검증한다. 충족하지 못하면 교체를 보류하고 이전 구현과 의존성을 유지한다         |
| G8   | Phase 0 기준 확정, Phase 1부터 관련 변경마다, Phase 6 종결 전 | [플랫폼 독립성 검증](design/359-composition-owned-component-contract-state-design-breakdown.md#83-플랫폼-독립성-검증-g8)에서 공통 계약의 새 플랫폼 의존, 미분류 확장, 원본 변경, 의미 손실과 진단 누락이 모두 0건이다. 기존 웹은 G7도 통과한다                                                                          | 변경을 차단한다. 실행 연결을 보완하거나 해당 대상의 미지원을 명시하고 원본과 기존 웹 결과를 유지한다 |

### Live Exercise

(Implemented 승격 시 기재)

## Consequences

### Positive

- 속성이 어디서 실행되는지가 타입으로 묶인다. 수신 부품이 받지 않는 키는 컴파일에서 멈춘다.
- 패널·AI·명령이 신규 쓰기 기준을 공유하면서 기존 문서의 판독 범위를 유지한다.
- 상태의 이름과 순서를 적는 곳이 하나가 된다. Canvas 와 Preview 가 같은 복합 상태를 같은 값으로 그린다.
- 부모의 읽기 전용과 범위 끝이 Canvas 의 자식 부품에 보인다.
- 사용자가 부품과 상태를 골라 Canvas 에서 상태별 모양을 고친다. 문서에는 쓴 차이만 남는다.
- 문서와 편집 모델이 RAC 의 구현에 묶이지 않는다는 것이 게이트로 남는다.
- 같은 문서를 다른 대상으로 해석할 때 공통으로 유지할 의미와 대상별로 지원을 확인할 기능이 구분된다.

### Negative

- D2 정본을 적은 곳 (규칙 파일 둘 · ADR-063 · `AGENTS.md` · 제품 정의 · 스킬) 을 함께 고쳐야 한다.
- 「type → 수신 부품」 표와 상태 표, 파생 표를 사람이 적는다. 타입과 대조군 시험이 틀린 줄을 막지만 새 컴포넌트마다 한 줄씩 는다.
- 판독 전용 값과 신규 쓰기를 구분하고 실행 환경 변경 전후의 기준 표본과 시험을 유지해야 한다.
- 상태 선택 UI 가 빌더 chrome 에 생긴다. ADR-230 이 피하려던 것이다.
- Phase 가 일곱이고 Canvas 의 상태 입력 · Library 갱신처럼 넓게 쓰이는 경로를 고친다.
