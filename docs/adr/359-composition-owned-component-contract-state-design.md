# ADR-359: 컴포넌트 계약은 Composition 이 소유하고, 상태 디자인은 상태를 받는 부품에 연결한다

## Status

In Progress — Phase 0 · 1 (2027-01-01) · 2 · 3 · 4 (2027-01-02) 실행. 같은 날 Proposed → Accepted (사용자 착수 요청 「359 Phase 0 시작」 · 설계 리뷰 종결: Round 4 에서 Round 3 의 HIGH 4 · MEDIUM 2 반영 확인, 미결 0). 사용자 결정 1 · 2 · 4 · 5 · 7 · 10 확정. 다음은 Phase 5 (뒤에서 한 번 멈출 수 있다)

> [설계 검토 및 보완 확인](reviews/359.md)에서 지적한 판독 범위, 실행 전후 비교, DOM 연결 책임을 HC10과 G7에 반영했다. 구현 및 호환성 시험은 각 Phase에서 수행한다.
>
> [Round 3](reviews/359.md#round-3--2027-01-01-reviewer-codex--설계-리뷰)의 HIGH 4건과 MEDIUM 2건은 판독·복귀, 생성·상속, 상태·시각 소비, 이벤트·관찰·저장의 검증 조건에 반영했다. [담당 단계 및 검증 범위](design/359-composition-owned-component-contract-state-design-breakdown.md#25-round-3-검증-범위)는 `7f6d71c1a0`을 기준으로 한다. 구현 전이다. [Round 4](reviews/359.md)는 설계 반영 여부만 확인한다.

> **Phase 0 (2027-01-01)** — 제품 코드 변경 0. 집계와 실패 표본 48건, 성능 · 실제 Builder 기준을 `apps/builder/tests/adr359/` 에 고정했다 ([breakdown §15](design/359-composition-owned-component-contract-state-design-breakdown.md#15-phase-0-기록-2027-01-01)). 조사 수치는 대부분 그대로 재현됐다. 달라진 사실은 셋이다 — 홀로 놓은 ToggleButton 의 작성 상태값은 DOM 에도 닿지 않는다 (아래 문제 4 의 「DOM 은 둘 다 적용한다」 는 시트의 순서이고 이 type 의 실제 DOM 은 아니다), 열린 목록은 `locale` 8건이 아니라 20건이다, RAC 에 넘기는 474곳 중 389곳은 타입 없는 값을 펼쳐 넣는다.

> **Phase 1 (2027-01-01)** — 기존 문서를 읽고 쓰는 길을 고쳤다 ([breakdown §16](design/359-composition-owned-component-contract-state-design-breakdown.md#16-phase-1-기록-2027-01-01)). ColorPicker 원본에 쓴 색이 열 때 사라지지 않고, 열기가 호출자의 문서를 바꾸지 않는다. 저장된 디자인 시스템은 계약 121 에 고정한 규약으로 읽는다. 실행판의 이름이나 구조가 달라져도 파일은 열리고, 이 판이 그리지 못하는 한 벌은 적용과 게시만 막는다. G7 · G8 시험을 pre-push 에 연결하고 최소 복귀판의 양방향 확인을 실제 Builder 에서 통과했다.

> **Phase 2 (2027-01-02)** — 원본 기본값 · 배치의 작성값 · 초기화를 한 규칙으로 맞췄다 ([breakdown §17](design/359-composition-owned-component-contract-state-design-breakdown.md#17-phase-2-기록-2027-01-02)). 프로젝트가 바꾼 원본 값은 고르지 않은 배치에 전달되고, 직접 고른 값은 원본과 같아도 남으며 「기본값으로」 만 지운다. G10 통과.
>
> **Phase 3 (2027-01-02)** — 컴포넌트 정의를 설치본의 이름에서 분리하고, 닫힌 선택지의 새 쓰기를 한 곳에서 검사하고, RAC 전달을 수신 타입에 묶고, D2 게이트를 키 단위로 바꿨다 ([breakdown §18](design/359-composition-owned-component-contract-state-design-breakdown.md#18-phase-3-기록-2027-01-02)). G1 · G11 통과.
>
> **Phase 4 (2027-01-02)** — 작성 상태값과 자식 상태를 Canvas 가 Preview 와 같이 읽고, 규칙 원본을 중립 표기로 나눴다 ([breakdown §19](design/359-composition-owned-component-contract-state-design-breakdown.md#19-phase-4-기록-2027-01-02)). 사용자 결정 4 는 「상태 순서 우선」. G2 · G3 통과, G7 · G8 은 이 Phase 의 시각 · 파생 범위만 확인했다. G7 기준에는 승인받은 세 변경을 반영했다. 마지막 분량 (`6467c31b40`) 은 판독하지 않았고, 조사 분류 8건은 미검증이다.

- 사용자 요청: /create-adr (2027-01-01) — 붙여 준 설계 요청서 「Composition 독립 컴포넌트 API 및 상태 디자인 아키텍처」. 방향을 정한 원문은 넷이다.
  - 「Composition은 React 컴포넌트 라이브러리를 편집하는 도구에 한정되지 않는 독립적인 노코드 웹 빌더를 지향한다.」
  - 「React Aria를 공식 동작 API로 사용한다는 결정과 Composition의 문서 및 편집 모델이 React Aria 구현 세부사항에 종속되는 것은 구분해야 한다.」
  - 「현재 결정된 D1/D2/D3 경계를 임의로 재판정하거나 새로운 도메인을 추가하지 마라. 경계 변경이 필요하다면 근거와 대안을 제시하고 사용자 결정 대상으로 분리해라.」
  - 「이번 작업은 ADR 설계와 상세 breakdown 작성까지다. 제품 코드 구현, 기존 SSOT 변경, 커밋, push는 진행하지 마라.」
- 사용자 확정 (2027-01-01, `e91b9d2245` 이후). React Aria를 올리거나 Radix·Vercel 등 다른 React 컴포넌트로 교체할 때도 기존 사용자 문서를 새 라이브러리에 종속시키지 않는 것이 최우선 원칙이다. HC10과 G7에 적용하며 아래 미결정 10건과 구분한다.
- 사용자 확정 (2027-01-01, `ba257aa276` 이후). Android·iOS·Windows 등으로 확장할 때도 하나의 사용자 문서를 유지한다. HC11과 G8은 현재 웹 계약의 확장 가능성을 검증한다. 네이티브 앱 제작과 Builder 자체의 네이티브 이식은 각각 후속 설계 범위다.
- 사용자 요청 (2027-01-01). [HC10·HC11 전수조사와 추가 검증](design/359-composition-owned-component-contract-state-design-breakdown.md#24-hc10hc11-전수조사와-추가-검증)을 반영해 문서 판독과 상속을 첫 구현 대상으로 둔다. 기준은 `ab9acb9c3c`, 문서 계약 121이다. 설계 보완과 제품 결함의 해결 여부를 구분한다.
- [D2 조사](../explanation/research/D2_SPECTRUM_S2_REACT_ARIA_2027-01.md)와 [Agent API 조사](../explanation/research/VERCEL_UI_SDK_AGENT_API_2027-01.md)의 속성·상태·성능 기준은 유지한다. 새 조사와 모집단이 다른 수치는 합산하지 않는다.
- 최초 설계에서 코드로 확인한 항목은 다음과 같다 (`53db701eab`).
  - prop 으로 선택된 노드의 작성 상태값은 Canvas 해석에 닿지 않는다 (아래 문제 4).
  - 문서 · 해석 · 명령 · 규칙 층에서 RAC 계열 패키지를 import 하는 파일은 `document/colorValue.ts` 하나다.
  - 설치된 `react-stately` 의 NumberField 증감 가능 조건 (`useNumberFieldState.mjs:148` · `:156`).
  - 상태별 값을 쓰는 패널 UI 는 없다.
- ADR 한 건으로 쓴다. 분리 여부를 따진 결과는 [breakdown §1](design/359-composition-owned-component-contract-state-design-breakdown.md#1-관련-adr-과의-경계) 에 있다.
- 앞선 결정과 충돌하는 항목은 해당 변경에 착수하기 전에 확인한다. 기본값과 같은 입력에 관한 ADR-228의 정책은 사용자 결정 10에서 검토한다.
  - D2 정본 순서 (2026-10-09 「S2 고정 우선」).
  - Canvas 의 상태 표시 범위 (2026-07-20 「skia 는 정의하는 빌더」 — [ADR-250](completed/250-preview-expansion-runtime-state.md#L31), 2026-09-21 「캔버스에서 상태를 보여야 한다」 — [ADR-230](completed/230-base-element-state-variant-origins.md#L63)).
  - Canvas 상태 집합과 패널의 상태 선택기 ([ADR-297](completed/297-rule-state-condition-tree-single-priority.md#L163) 의 결정 1 — 묻지 않고 「단일 유지」 로 남았다).
- 첫 출시의 조건이 아니다 ([제품 정의](../PRODUCT.md#첫-출시)).
- 제품 코드와 규칙 파일은 바꾸지 않았다.

## Context

Composition 은 컴포넌트를 세 계약 위에 둔다. D1 은 설치된 `react-aria-components` (RAC), D2 는 S2 → Spectrum Design Data → v3 → 확장 순서의 속성 계약, D3 는 활성 디자인 시스템 한 벌이다 ([정본](../../.claude/rules/ssot-hierarchy.md)). 최초 조사의 일곱 문제와 후속 전수조사의 반례를 함께 판단한다.

**최초 D2·상태 조사에서 드러난 일곱 문제**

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

**추가로 확인한 의존 방향**. 사용자 문서를 읽는 데 필요한 부품·상태·슬롯을 실행 라이브러리의 이름과 CSS에서 역으로 정하는 경로가 있다. 계약 121에서 아래 세 종류의 증거를 구분한다.

- **현행 동작**. ColorPicker/Shared의 원본 색이 합성 문서 로드 중 사라졌다. 원본 기본값을 변경한 70종 272쌍 중 18종 62쌍은 기존 인스턴스의 편집값과 Canvas·DOM 기록이 재개방 후에도 달랐다. 같은 조건에서 새로 배치한 62쌍 중 49쌍은 같은 불일치가 남고 13쌍은 이전 기본값이 노드에 명시됐다.
- **실행 의존성 변경 모의**. 복제한 디자인 시스템의 원문을 유지해도 CardPreview 선택자나 TextArea 수신자만 바꾸면 가져오기가 거절됐다. 상태·슬롯 표 변경은 명령 허용 여부와 부품 관계까지 바꿨다. 실제 패키지 교체나 사용자 프로젝트 파손을 관찰한 결과는 아니다.
- **플랫폼 경계**. 14개 진입점에서 RAC 로드를 차단하면 8개, React를 차단하면 12개가 실패했다. 이벤트 참조와 변수 쓰기도 객체 모양에 따라 달라졌다. 브라우저 없이 JSON을 왕복하는 것만으로 독립성을 판정할 수 없다.

**공통 원인**. 편집 계약과 실행 연결이 서로 다른 기본값을 읽고, 실행 정보가 저장된 문서의 유효성까지 결정한다. 공통 의미를 먼저 해석하고 각 실행 대상이 이를 충족하는지 따로 검사해야 한다.

### 연구의 기본 원칙과 보완 범위

[D2 연구 §1](../explanation/research/D2_SPECTRUM_S2_REACT_ARIA_2027-01.md#1-결론)과 [§18의 설계 원칙](../explanation/research/D2_SPECTRUM_S2_REACT_ARIA_2027-01.md#전체-분류를-반영한-설계-원칙)을 유지한다.

- **편집·저장**. Composition이 104종의 공개 속성 1,333쌍 전부를 소유한다. 현재 주된 실행 책임은 디자인 507, 콘텐츠·슬롯·데이터 202, 자체 상태·동작·연산 140, React Aria 479, HTML 5다. 이 집계로 두 번째 속성표를 만들지 않는다.
- **실행**. 현재 웹 동작과 접근성의 기준은 설치한 React Aria와 HTML이다. 새 1대1 동작 키는 실제 수신자를 참조하되 문서 키·기본값·부품 주소는 Composition이 유지한다. S2는 기존 명명 출처와 `spectrum2` 디자인 대조 기준으로 남는다.
- **디자인과 편집 흐름**. D2의 크기 선택과 D3의 실제 치수를 구분한다. 한 원본에서 부품과 상태를 골라 디자인 차이만 쓰고 Canvas·Preview·Publish가 같은 의미를 소비한다. Properties와 AI는 같은 편집 조회와 명령을 사용한다. 원본 공유와 재계산 비용은 분리해 측정한다. Frame에 동작을 부여하거나 새 실행 대상을 추가하는 기능은 여전히 후속 범위다.

Round 3에서 고칠 경계는 **저장된 작성값과 실행 결과의 구분**이다. 예를 들어 Button의 `isDisabled=false`는 작성값으로 보존하면서 ButtonGroup의 비활성 문맥에서는 실제 조작을 막아야 한다. 이를 위해 구현체의 세부 구조를 문서에 새로 기록하지 않는다.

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
  - 구현체별 차이는 실행 연결에서 흡수한다. 충족하지 못하면 교체를 보류한다. G7은 관측용 구판과 안전한 최소 복귀판을 구분한다. 판독 수정이 빠진 버전으로 되돌려 작성값을 잃어서는 안 된다. 별도로 승인한 제품 동작 변경도 문서 보존 의무를 면제하지 않는다.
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

### 대안 B: 문서·구조·상태·실행 계약을 맞춘다 (부분 전환)

- 설명: 판독·상속·부품·이벤트 의미를 고정하고 D2의 쓰기와 수신 타입을 대조한다. 상태 해석과 자식 파생을 맞춘 뒤 멈춘다. 이후 상태 편집, 성능 개선, 공통 조회 종결은 대안 C에서 한다.
- 위험: 기술(H) / 성능(L) / 유지보수(L) / 마이그레이션(M)
  - 기술 H: Canvas 의 상태 입력을 이름 하나에서 집합으로 바꾼다. 모든 컴포넌트의 상태 칠이 지나는 길이다 (`runtime/rulePaint.ts` · `resolution/resolver.ts` `stateValues` · `apps/builder/src/builder/catalogRuntime/ruleShapes.ts` · `canvasBinding.ts`). 저장된 규칙을 읽을 때의 검증과 실행 수신자 검사, 이벤트 인자와 변수 변환을 분리해야 한다. 기존 판독 허용 범위와 실행 의미는 G7·G8에서 비교한다.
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

- 설명: 최초 대안에서 허용값과 전달 타입만 맞추는 안이다. 판독·상속·상태·이벤트 경로를 그대로 두면 HC10과 HC11을 충족하지 못한다.
- 위험: 기술(M) / 성능(L) / 유지보수(M) / 마이그레이션(M)
  - 기술 M: 어댑터 전체에 타입을 건다. 오류 수를 아직 세지 않았다 (`runtime/dom/delegated.*.ts`).
  - 유지보수 M: 문제 3 ~ 7 이 남는다. 상태 이름 목록 넷과 Canvas · DOM 의 상태 차이가 그대로다.
  - 마이그레이션 M: 대안 B 와 같다.

### Risk Threshold Check

| 대안 | HIGH+                                | 판정                                                                                                |
| ---- | ------------------------------------ | --------------------------------------------------------------------------------------------------- |
| A    | 유지보수 H                           | 원인을 남긴다. 기획 방향이 열리지 않는다                                                            |
| B    | 기술 H                               | Canvas 의 상태 입력을 바꾼다. 상태 편집이 빠진다                                                    |
| C    | 기술 H · 성능 H                      | Phase 1–5에서 의미 보존을 먼저 확인하고, Phase 6의 미리보기와 Phase 7의 갱신 최적화를 각각 검증한다 |
| D    | 유지보수 C · 마이그레이션 C · 기술 H | 문서를 구현에 묶는다. 근본적으로 다른 접근 (B · C) 이 이미 있다                                     |
| E    | 성능 H · 유지보수 H                  | 조합이 곱으로 는다                                                                                  |
| F    | 없음                                 | HIGH 를 피하지만 상태에 관한 문제 다섯 (3 ~ 7) 이 남는다                                            |

대안 F의 변경 비용은 낮지만 전수조사에서 확인한 파일 거절과 작성값 소실을 남긴다. 대안 C는 같은 문서를 기준으로 판독부터 사용자 편집까지 단계별로 검사할 수 있다. 분리 여부는 [breakdown §1](design/359-composition-owned-component-contract-state-design-breakdown.md#1-관련-adr-과의-경계)에 기록한다.

## Decision

**대안 C를 채택안으로 제안한다.** Phase 0–5는 대안 B에 해당한다. 첫 중단 가능 지점은 Phase 5를 통과한 뒤다. Phase 6–8에서 상태 직접 편집, 갱신 범위 최적화, Properties·AI 공통 조회를 순서대로 완성한다.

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
        Values["기본값 · 상속 · 작성 의도"]
        Events["트리거 · 이벤트 값 · 변수 형"]
    end
    Source["저장된 원문"] --> Read["버전별 판독 · 참조 검증"]
    Read --> Graph["CatalogGraph"]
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
    D2 -- "쓰기 검증 · workspace.execute" --> Graph
    Graph --> Values
    Values --> Parts
    Graph --> Events
    D2 --> Parts
    Parts --> D3
    D3 --> Skia
    D3 --> Signals
    Parts --> Signals
    Signals --> DOM
    Events --> Adapters
    Values --> Adapters
    Adapters --> RAC
    Adapters --> HTML
    RAC --> DOM
    HTML --> DOM
    Parts -. "유효 상태 (prop · 파생 · 미리보기)" .-> Skia
    RAC -. "실제 상태 (data-*)" .-> DOM
```

### 결정

1. **Composition이 문서와 편집의 의미를 정한다.** 코드 카탈로그의 정의·상태 소유권·슬롯·부품 주소·명령 허용 여부를 설치본의 export, 렌더러 이름, CSS 선택자에서 도출하지 않는다. 웹 실행 연결이 해당 계약과 설치 타입을 대조한다. 기존 직접 import 수와 실제 모듈 로드 가능성을 모두 검사한다.
2. **D2 는 Composition 이 소유하고, 이름의 기준은 역할로 나눈다** (사용자 결정 1).
   - 값을 그대로 넘기는 새 동작 속성은 실제 RAC 수신 부품의 키와 타입을 먼저 따른다.
   - 디자인 · 콘텐츠 · 조립 · 변환 속성의 이름은 지금 순서 (S2 → Spectrum Design Data → v3 → 확장) 를 유지하고 출처를 적는다.
   - 이미 공개한 이름은 바꾸지 않는다. 게이트는 type 이 아니라 키마다 판정한다.
   - S2 는 시각 축의 이름과 `spectrum2` 한 벌의 값을 대조하는 기준으로 남는다.
3. **판독·신규 쓰기·실행을 구분한다.** 기존에 읽던 값은 그대로 왕복한다. 패널·AI·명령은 같은 문맥의 신규 쓰기 허용값을 공유하고, 실행 연결은 실제 수신자와 기존 처리 조건을 지킨다. 원본은 별도 선택지가 없을 때 루트 선택지를 잇는다. `size`의 이름과 기본값은 D2, 치수는 D3가 맡는다.
4. **실행 연결은 타입으로 묶는다.** 「type → RAC 수신 부품」 표 하나 (ADR-280 의 `RacPropsOf` 를 넓힌다) 를 두고, 전달 값을 그 부품의 설치 타입에 `satisfies` 로 대조한다. 키나 값을 바꾸는 전달만 어댑터 옆에 적는다. 속성마다 수신자를 적은 표는 만들지 않는다. 선언한 키를 무시하거나 덮어쓰는 경우는 수신값 시험으로 본다.
5. **상태의 의미와 실행 신호를 분리한다.** 공통 표는 상태 키·D3 조건·Canvas의 값 출처와 우선순위를 담는다. DOM 시트 생성기는 실행 연결에서 부품별 선택자와 신호를 받아 같은 순서를 적용한다. 기존 D3의 RAC 선택자는 전환 대상을 열거하고 G2에서 분리를 확인한다.
6. **Canvas 는 유효 상태의 집합으로 그린다.** 집합은 해석된 prop, 부모에서 파생한 값, `displayState`, 세션의 미리보기를 이 순서로 겹친 것이다. 포인터와 키보드의 실시간 상태는 재현하지 않는다. 그래서 prop 으로 켜진 상태의 작성값과 복합 상태가 Canvas 에 닿는다.
7. **자식의 작성값과 실제 활성 여부를 나눈다.** 부모·자식의 역할, 가장 가까운 적용 문맥, 자식의 값과 출처로 Canvas 표시를 파생한다. ButtonGroup의 강제 비활성과 ActionButtonGroup·Toolbar의 상속은 다르다. 실제 웹 동작과 대조하고 파생 결과는 저장하지 않는다.
8. **상태는 Library 에서 부품을 골라 Canvas 에서 편집한다** (사용자 결정 3). 상태 선택은 세션에만 둔다. 쓰기는 기존 명령 (`setLibraryDefault` 의 `stateRules` · 노드의 상태값 쓰기) 으로 하고 쓴 필드만 저장한다. 처음에는 배치에 영향이 없는 칠 항목만 쓴다. 상태 표본 정의 63개와 `displayState` 는 그대로 두고 비교용으로 쓴다. 상태마다 원본을 복제하지 않는다.
9. **원본 수정은 그 원본을 쓰는 record 만 다시 해석한다.** Components 뷰에도 값 전용 처리를 적용하고, 칠만 바꾸는 상태값 쓰기는 배치를 다시 계산하지 않는다. 결과는 전체 재해석과 같아야 한다.
10. **패널과 AI 는 계약 조회 함수 하나를 읽는다.** 지금의 편집 계약 함수에 부품과 상태를 더한다. AI 의 입구 · 투영 · 도구는 ADR-358 의 것이다. 이 ADR 은 조회할 내용만 넓힌다.
11. **사용자가 그린 구조를 Button 으로 바꾸는 기능과 다른 headless 구현체의 연결은 만들지 않는다.** 이 계약이 둘을 막지 않는지만 확인한다 ([breakdown §9](design/359-composition-owned-component-contract-state-design-breakdown.md#9-확장-검증--frame-에서-button-으로)).
12. **공통 의미와 플랫폼별 구현을 구분한다.** 현재 웹의 D1은 설치된 RAC와 HTML을 따른다. 웹에서 쓰는 키는 유지하고 그 의미와 연결 조건을 기존 계약에서 읽는다. 플랫폼별 분류와 지원 판정은 [breakdown §8.3](design/359-composition-owned-component-contract-state-design-breakdown.md#83-플랫폼-독립성-검증-g8)을 따른다.
13. **판독과 실행 가능성을 별도로 판정한다.** 저장판의 허용 규약으로 유형·구조 메타데이터·선택자·공유 루트까지 검증한다. 원문과 선언 순서를 보존하고 실행판의 물리 대상은 실행 연결에서 해석한다. 손상된 원문과 실행 기능 부족을 구분한다.
14. **작성 의도와 생략 시 결과를 보존한다.** 생성 안내는 같은 문맥에서 속성을 생략한 실제 배치 결과를 따른다. 자동 공급·명시·초기화를 구분하고 과거 생략의 의도를 추정하지 않는다. 소비자는 같은 출처를 읽고 부품별 실행 제약을 적용한다.
15. **동작 결과까지 공통 계약에 둔다.** 명시적 규칙, 이름을 붙인 상태의 관찰, 제어값 변경이 항목 조회 전에 선택의 의미를 판정한다. 필수 참조 누락 시 해당 호출과 후속 효과를 막는다. 문서와 별도로 영속 변수의 복원 결과도 확인한다.

### 기각 사유

- **A**: 결함은 고쳐지지만 결함을 만드는 구조 (대조 없는 전달 · 흩어진 상태 목록) 가 남는다.
- **B**: 대안 C 의 앞 단계로 채택했다. 혼자서는 상태 편집이 빠진다.
- **F**: 전달 타입이 맞아도 기존 파일의 판독과 상속 결과가 바뀔 수 있다.
- **D**: 문서의 뜻이 구현체의 이름에 묶인다. 사용자 원문 「문서 및 편집 모델이 React Aria 구현 세부사항에 종속되는 것은 구분해야 한다」 와 반대다.
- **E**: 조합이 곱으로 늘고 복합 상태마다 표본이 하나 더 든다. 기존 표본은 비교용으로 남긴다.

### 위험 수용 근거

- Phase 1–3의 판독·기본값·문서 구조를 선행 조건으로 둔다. Phase 4의 상태 입력과 Phase 5의 변수 쓰기가 검증되기 전에는 상태 편집이나 캐시 최적화를 진행하지 않는다. Phase 6은 미리보기의 격리, Phase 7은 전체 재해석과의 동등성을 확인한다.
- Phase 4는 직전 단계와 같은 환경에서 구조 분리 전후의 시트·기록을 대조한다. 물리 표기 변경 시험에서는 최종 치수와 색까지 비교한다. 승인한 수정과 의도하지 않은 차이를 나눠 기록한다.
- 상태 미리보기는 이미 있는 길 (`previewRecord` — 문서 · History · 저장 · DOM 에 닿지 않는 Canvas 전용 미리보기) 의 좁은 판이다. 조사에서 칠만 계산한 실험은 레이아웃 호출 0 · 0.031 ms 였다.
- 상태값을 쓰는 저장 형식과 명령은 이미 있다. 새 형식이 없어 되돌려도 문서가 유효하다.

### 사용자 결정 10건 (1 · 2 · 5 · 7 · 10 확정 · 나머지 열림)

확정 (2027-01-01, 결정 카드 — 다섯 모두 권장안. 10 은 Phase 2 앞에서):

- **1** 새 속성의 이름은 역할로 나눈다. 값을 그대로 넘기는 동작은 RAC 수신 부품의 이름, 그 밖은 지금 순서를 따른다. 규칙 파일과 게이트는 Phase 3 이 고친다.
- **2** React Aria 는 검증한 판으로 고정한다 (`react-aria-components` 1.22.1 · `react-aria` 3.53.1 · `react-stately` 3.51.0). 올릴 때는 patch 와 함께 G3 · G7 · G8 을 통과시킨다.
- **5** 선택지 347건 중 `target` · `locale` · `timeZone` 20건을 빼고 327건은 목록에 있는 값만 새로 쓸 수 있다. 기존 값과 옛 ActionButtonGroup 메뉴 키는 판독으로 보존한다.
- **7** 지원하지 않는 버전은 지금처럼 거절하고 원본을 건드리지 않는다. 지원 종료는 그때 따로 승인받는다.
- **10** 직접 고른 값을 지킨다. 패널 · AI · 명령에서 고른 값은 원본과 같아도 저장하고 「기본값으로」 만 지운다. 고르지 않은 값은 저장하지 않아 원본을 따른다. 기존 문서에는 소급하지 않는다.

execute-adr 가 해당 Phase 에 닿을 때 묻는다. 권장안은 [breakdown §10](design/359-composition-owned-component-contract-state-design-breakdown.md#10-사용자-결정-10건) 에 근거와 함께 있다.

1. **D2 정본 순서의 개정** (Phase 0 끝). 2026-10-09 결정을 「역할로 나눈 기준」 으로 고칠 것인가. 고치면 규칙 파일과 ADR-063 의 표, 게이트가 함께 바뀐다.
2. **RAC 버전의 고정** (Phase 1 앞). 작업 공간의 `^1.22.1` 을 검증한 판으로 고정할 것인가.
3. **Canvas 의 상태 미리보기와 상태 선택 UI** (Phase 6 앞). ADR-230 의 「state 탭 0」 과 ADR-297 의 「단일 유지」 를 고칠 것인가.
4. **작성 상태값이 부딪힐 때의 순서** (Phase 4). 지금 DOM 의 표 순서를 지킬 것인가 (권장), 인스턴스가 쓴 값을 항상 앞세울 것인가. 뒤쪽은 기존 문서의 Preview 표시를 바꾼다.
5. **신규 쓰기의 허용값** (Phase 0 끝). 어떤 속성을 닫힌 목록으로 둘 것인가. 일반 ActionButtonGroup의 옛 메뉴 키는 판독과 값 보존을 유지하고 신규 쓰기에서는 제외한다.
6. **작성할 수 있는 상태의 확장** (Phase 6 뒤). `invalid` · `readOnly` · `expanded` 같은 상태에도 값을 쓰게 할 것인가. 넓히면 문서 계약 버전이 오른다.
7. **버전 지원 정책** (Phase 0 끝). 현행 미지원 버전 거절 정책의 유지 여부를 정한다. 같은 버전에서 이미 열리는 문서는 HC10으로 보호한다. 향후 지원 종료는 별도 결정으로 남긴다.
8. **Frame 을 Button 으로 바꾸는 기능** 을 후속 ADR 로 둘 것인가.
9. **D3 두 건.** SegmentedControlItem 의 Hover 글자색과 SelectBox 의 Pressed 축소를 `spectrum2` 한 벌에 넣을 것인가.
10. **원본과 같은 값의 명시** (Phase 2 앞). [ADR-228](completed/228-palette-wide-reusable-origins.md#L150)의 생성값 생략 정책과 Properties의 값 복귀 처리를 변경할 것인가. 사용자가 직접 지정한 값은 유지하고 자동 공급과 초기화만 상속시키는 안을 권장한다. 기존 문서의 생략값에는 소급하지 않는다.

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
| R1  | 부품 규칙이 같아도 조건부 배치나 직접 조회한 칠이 달라진다                                                           |  HIGH  | Badge 치수와 ListBox 설명 색까지 양쪽 소비자에서 비교한다 (G2)                                                  |
| R2  | 상태 미리보기가 문서 · History · 저장 · Preview 에 샌다 (`compositionRoot.ts` · `session.ts` · `workspace.ts`)       |  HIGH  | 켜고 끄는 무작위 시험에서 네 값이 그대로여야 한다 (G4)                                                          |
| R3  | Library 갱신 범위를 줄이다 덜 그린다 (`compositionRoot.ts` 의 `valuePlan` · `overrideDependents` · `transaction.ts`) |  HIGH  | 줄인 결과를 전체 재해석 결과와 record 마다 견준다. 다르면 넓은 쪽으로 되돌린다 (G5)                             |
| R4  | 자식 우선 규칙이 ButtonGroup의 비활성 동작을 뒤집는다                                                                |  HIGH  | 저장한 값과 부모별 실제 조작 결과를 따로 검사한다 (G3·G7)                                                       |
| R5  | 새 쓰기 제한이 기존 문서의 열기·재저장·다른 필드 편집까지 막는다                                                     |  HIGH  | 기존 값 보존과 신규 쓰기 거절을 같은 표본에서 검사한다 (G1 · G7)                                                |
| R6  | ADR-358 의 Phase 1 과 같은 파일을 고친다                                                                             |  MED   | 조회 함수의 반환 형식은 더하기만 한다. 358 의 투영 파일 (`services/ai/compiler/`) 은 고치지 않는다              |
| R7  | 「type → 수신 부품」 표가 낡는다                                                                                     |  MED   | 설치 타입에 `satisfies` 로 묶는다. 이름이 틀리면 컴파일이 멈춘다                                                |
| R8  | 잠금을 푼 사본 루트와 정의 재정의가 다른 상태값을 읽는다                                                             |  MED   | Phase 6 가 쓰는 곳을 정의 재정의 하나로 정하고 두 위치를 같이 시험한다                                          |
| R9  | 타입 검사가 잡지 못하는 전달 (선언은 했지만 무시 · 덮어씀) 이 남는다                                                 |  MED   | 수신값 시험 (`s2RacProps.test.tsx`) 을 위임 조합에 대응시켜 빈 곳을 적는다                                      |
| R10 | 상태 조합 592건의 Canvas 표시가 미검증인 채 편집 화면이 열린다                                                       |  MED   | 상태 선택기는 Canvas 가 읽는 것으로 등록된 상태만 보여 준다. 나머지는 이유와 함께 「지원하지 않음」 으로 답한다 |
| R11 | 규칙 파일 · 스킬 · ADR-063 의 D2 문구가 낡는다                                                                       |  LOW   | Phase 3 의 같은 커밋에서 고친다. `docs:stale-symbols` 가 막는다                                                 |
| R12 | 수신자·기본값·DOM 구조가 바뀌어 같은 JSON과 CSS로 다른 결과가 나온다                                                 |  HIGH  | 변경 전 승인된 동작과 변경 후 결과를 부품별로 대조한다 (G7)                                                     |
| R13 | 실행 환경의 단위·이벤트·접근성 제약을 문서에 기록하거나 미지원 기능을 빠뜨려 다른 대상에서 의미가 달라진다           |  HIGH  | 공통 계약의 의존성과 플랫폼 확장을 구분하고, 지원·미지원 두 경우에 원본 보존과 진단을 확인한다 (HC11 · G8)      |
| R14 | 저장 규칙이 거절되거나 복귀한 판독기가 원본 색을 삭제한다                                                            |  HIGH  | 저장판 검증과 복귀판 재저장 시험을 새 쓰기보다 먼저 통과한다 (G7·G9)                                            |
| R15 | 기본값 안내가 실제 생성과 다르거나 신규 배치가 원본을 덮는다                                                         |  HIGH  | 전체 생성 조회와 원본 직접 수신 표본을 따로 대조한다 (G10)                                                      |
| R16 | 설치본의 상태·슬롯·렌더러 변경으로 이동이 막히거나 부품이 사라진다                                                   |  HIGH  | 수신자 변형 전후 정의·관계·명령 결과를 대조한다 (G11·G2)                                                        |
| R17 | 관찰 변수에 낡은 값이 남거나 누락된 인자로 요청이 나가고 영속값이 손실된다                                           |  HIGH  | 항목 조회·호출·후속 효과·재시작 후 값까지 검사한다 (G12)                                                        |

## Gates

집행은 인접 시험, pre-push 검사와 실제 Builder 확인으로 나눈다. G0–G8은 기존 번호를 유지한다. G7·G8은 단계마다 새 실패를 차단하고, 최초에 기록한 실패는 담당 단계에서 해소한다. G9–G12는 새로 발견한 실패 경로의 통과 조건이다. [단계별 적용](design/359-composition-owned-component-contract-state-design-breakdown.md#12-phase)에서 담당 단계와 재검사 범위를 정한다.

| Gate | 시점                         | 통과 조건                                                                                                                                                                                                                                                                                                               | 실패 시 대안                                                                         |
| ---- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| G0   | Phase 0 끝                   | 조사 모집단과 양성·실패 대조군, 이전 판독 결과와 목표 결과, 담당 단계, G7·G8 기준을 고정한다. 성능 기준선은 두 번 확인한다. 결정 1·5·7을 기록한다                                                                                                                                                                       | 재현 불가를 통과로 세지 않는다. 근거나 결정이 없는 변경은 시작하지 않는다            |
| G1   | Phase 3 끝                   | 104종의 같은 문맥에서 패널·AI·명령의 신규 값 검증이 일치한다. 기존 값은 목록 밖도 왕복한다. 수신 타입 예외는 이름과 근거가 있고 색상 파서를 통한 간접 React 로드도 검사한다                                                                                                                                             | 판독을 유지하고 문제가 있는 쓰기 변경을 되돌린다                                     |
| G2   | Phase 4 중간, 자식 파생 전   | 같은 DOM 표기에서 시트 바이트와 미작성 record를 보존한다. 중립 선언에 RAC 선택자가 없고 prop 상태와 복합 상태의 무작위 시험에서 Canvas와 Chromium이 일치한다. 물리 표기 변경 시 부품 규칙·조건부 배치·직접 조회·최종 치수와 칠도 보존한다                                                                               | 달라진 소비 경로를 고치고 이전 연결로 복구한다                                       |
| G3   | Phase 4 끝                   | 부모·자식 관계별로 생략·true·false·초기화를 대조한다. 부모 전환 전후에 자식 작성값이 그대로이고 Canvas 표시, DOM, 실제 조작이 §5.3과 일치한다                                                                                                                                                                           | 기존 지원을 낮추지 않고 잘못된 파생 변경을 되돌린다                                  |
| G4   | Phase 6 끝                   | 미리보기를 켜고 끄는 무작위 시험에서 문서 판 · History 길이 · 저장 대기열 · Preview delta 가 그대로다. 상태값 하나를 쓰면 문서 항목 하나가 바뀌고 되돌리기 한 번으로 돌아온다. 지우면 상속값으로 돌아온다. 대표 컴포넌트의 편집한 상태가 Canvas 와 Preview 에서 같다. 사본 루트와 인스턴스가 같은 값을 읽는다 (R2 · R8) | 새는 경로가 남으면 상태 선택기를 Library 잠금 해제 화면 밖으로 내보내지 않는다       |
| G5   | Phase 7 끝                   | 원본의 칠 전용 상태값 쓰기에서 재해석한 record 수가 뷰의 크기와 무관하다 (관계없는 카드를 늘려도 같다). 레이아웃 호출은 0 이다. 줄인 결과가 전체 재해석과 record 마다 같다. 수정 전 코드를 낮춘 상한으로 판정하면 게이트가 막는다. 실제 Builder 의 프레임 p50 · p95 · p99 를 기록한다 (R3)                              | 결과가 다르면 그 갈래만 전체 재해석으로 남긴다. 시간은 개선을 주장하지 않는다        |
| G6   | Phase 8 끝                   | 패널과 AI 호스트가 같은 조회를 읽고 ADR-358의 설명이 구현되면 같은 결과를 검증한다. 104종의 비숨김 속성마다 편집 · 저장 계약이 있고, 위임 속성은 타입으로 묶였거나 예외에 있다. 속성 전달의 수기 표는 수신 부품 표와 예외뿐이다 (HC6)                                                                                   | 빠진 type 을 목록으로 남기고 닫지 않는다                                             |
| G7   | Phase 0부터, Phase 8 종결 전 | [호환성 검증](design/359-composition-owned-component-contract-state-design-breakdown.md#82-호환성-검증-g7)에서 승인판과 동작을 비교하고 후보판과 최소 복귀판 사이에 파일·저장소 양방향 재편집을 검증한다. 문서 강제 변환·누락·지원 강등·미승인 차이 0건                                                                 | 복귀판 미확정 시 새 쓰기와 배포를 차단한다. 판독 수정을 유지한 검증판으로만 복귀한다 |
| G8   | Phase 0부터, Phase 8 종결 전 | [플랫폼 독립성 검증](design/359-composition-owned-component-contract-state-design-breakdown.md#83-플랫폼-독립성-검증-g8)에서 공통 의미의 독립 실행과 대상별 지원 판정, 환경 부족과 문서 오류의 구분을 확인한다. 미분류·무단 쓰기·진단 누락 0건                                                                          | 공통 경로에서 실행 의존을 분리한다. 미지원 대상만 차단하고 기존 웹 결과를 유지한다   |
| G9   | Phase 1                      | 저장판의 유형·교체 허용·구조·선택자·공유 루트와 값 제약을 실행판에서 분리한다. 활성·비활성 복제본과 공유 색을 보존하며 손상된 원문은 거절한다. 최소 복귀판을 확정한다                                                                                                                                                   | 원문 교체·저장을 중단하고 안전한 판독기를 먼저 확보한다                              |
| G10  | Phase 2                      | 공개 1,333쌍의 생성 안내와 생략 결과를 검사한다. 원본 직접 수신 272쌍의 기존·신규 배치 62쌍과 나머지 1,061쌍 안의 안내 불일치 9쌍을 각각 재검증한다                                                                                                                                                                     | 기존 배치·상속을 보존하고 생성 안내와 쓰기 경로를 고친다                             |
| G11  | Phase 3                      | 수신 이름·상태·슬롯 표를 바꿔도 정의와 논리 부품, 상속·상태 주체, 이동·편집 결과가 유지된다. 실행 불일치는 별도 검출한다                                                                                                                                                                                                | 새 연결을 거절하고 기존 정의 유지                                                    |
| G12  | Phase 5                      | 항목 조회·이벤트 규칙·상태 관찰·제어값 변경이 같은 의미를 읽는다. 단일·목록·전체·해제·파일·날짜의 형과 복원값을 확인하고 필수 참조 누락 시 해당 호출과 후속 효과는 0회다                                                                                                                                                | 모호한 변환과 해당 실행을 중단하고 기존 변수·저장값을 보호한다                       |

### Live Exercise

(Implemented 승격 시 기재. Phase 별 확인은 breakdown §16.4 · §17.4)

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
- 아홉 단계에 걸쳐 판독 표본, 플랫폼 의존 검사와 실제 소비자 대조를 유지해야 한다.
