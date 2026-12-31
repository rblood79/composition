# Vercel UI SDK 분석 및 Composition Agent API 도입 방향

[연구 문서 목록](README.md) · [Composition 제품 정의](../../PRODUCT.md) · [Vercel UI SDK](https://ui-sdk.dev/) · [GitHub 저장소](https://github.com/vercel-labs/ui)

**분석 기준** — Vercel UI SDK `0.1.0-beta.26`, Composition `48b570d389`. 2027년 1월에 정리했다. 외부 저장소의 `main` 링크와 공식 문서는 이후 달라질 수 있다.

## 1. 핵심 결론

**Composition에서 가장 참고할 가치가 높은 부분은 Agent API다.** React Aria Components, Spectrum과 Composition 확장, Catalog와 테마가 맡는 세 가지 계약을 유지한다. AI는 이 계약에서 컴포넌트의 속성과 허용된 동작을 읽고, 사람이 편집할 때와 같은 문서 명령을 사용한다.

예를 들어 “로그인 폼을 만들어 줘”라는 요청을 처리하려면 AI가 Form을 만들 때 어떤 입력란과 버튼이 함께 생기는지 알 수 있어야 한다. 생성 결과에서 해당 요소를 식별하고 필요한 부분만 수정할 수 있어야 중복 생성을 막을 수 있다. 이 기능을 여러 컴포넌트에 공통으로 제공하는 일이 개별 컴포넌트를 추가하는 것보다 장기적으로 가치가 크다.

[제품 정의](../../PRODUCT.md)에서도 이 방향을 채택했다. AI는 선택 기능이며 첫 출시의 필수 조건에 포함되지 않는다. 아래의 통합 API와 개발 순서는 검토안이다.

## 2. Vercel UI SDK의 React Core

Vercel은 키보드 탐색, 포커스, 선택, 팝업, 드래그 앤 드롭과 관련 ARIA 속성을 자체 TypeScript 패키지 `@ui-sdk/core`에서 구현한다. `@ui-sdk/react`는 이 동작을 React에 연결한다. 두 패키지의 런타임 의존성에 Radix UI, Base UI, Adobe React Aria는 없다.

### 2.1 라이브러리 비교

| 구분             | shadcn/ui                  | Adobe Spectrum             | Vercel UI SDK                                      |
| ---------------- | -------------------------- | -------------------------- | -------------------------------------------------- |
| 동작 기반        | Radix UI 또는 Base UI      | React Aria + React Stately | `@ui-sdk/core`                                     |
| 구현 기반        | React + TypeScript         | React + TypeScript         | TypeScript Core + 프레임워크 어댑터                |
| 지원 프레임워크  | React                      | React                      | React, Vue, Svelte, Solid, Web Components, Angular |
| 접근성           | 선택한 하위 라이브러리     | React Aria                 | 자체 Core                                          |
| 상태 관리        | 컴포넌트와 하위 라이브러리 | React Stately              | 자체 Store                                         |
| 스타일           | Tailwind CSS               | Spectrum                   | Headless                                           |
| 주요 재사용 단위 | 컴포넌트                   | Hook과 컴포넌트            | Behavior와 Primitive                               |

비교 근거는 [shadcn/ui의 Radix·Base UI 선택](https://ui.shadcn.com/docs/changelog/2026-01-base-ui), [Adobe의 useSelect와 useSelectState](https://react-aria.adobe.com/Select/useSelect), [UI SDK Core 소개](https://ui-sdk.dev/docs/core)에서 확인할 수 있다.

### 2.2 패키지 의존성

[Core의 package.json](https://github.com/vercel-labs/ui/blob/main/packages/core/package.json)에는 외부 런타임 의존성이 없다. [React의 package.json](https://github.com/vercel-labs/ui/blob/main/packages/react/package.json)은 다음 패키지를 `peerDependencies`로 선언한다.

```json
{
  "peerDependencies": {
    "@ui-sdk/core": "workspace:^",
    "@types/react": ">=19.2.10",
    "react": ">=19",
    "react-dom": ">=19"
  }
}
```

## 3. UI SDK의 구조와 Behavior

```text
애플리케이션
    ↓
컴포넌트 라이브러리
    ↓
프레임워크 어댑터
    React · Vue · Svelte · Solid · Web Components · Angular
    ↓
@ui-sdk/core
    ├─ Primitive ─ 상태, API, 슬롯
    └─ Behavior ─ 포커스, 키보드, 선택, 팝업, 드래그 앤 드롭 등
    ↓
DOM / Web API
```

Behavior는 컴포넌트에서 반복되는 상호작용을 재사용할 수 있게 만든 함수다. Primitive는 여러 동작과 상태, 각 부분의 속성 및 이벤트를 묶는다. 같은 Primitive를 각 프레임워크에 연결할 수 있다.

[UI SDK 공식 사이트](https://ui-sdk.dev/)는 분석 당시 50개 이상의 Behavior를 소개했다. [공식 문서](https://ui-sdk.dev/docs)에서 다음 예시를 확인할 수 있다.

| Behavior               | 역할                    |
| ---------------------- | ----------------------- |
| `createRovingFocus`    | 방향키로 포커스 이동    |
| `createTypeahead`      | 문자 입력으로 항목 탐색 |
| `createPopup`          | 팝업 배치, 열기와 닫기  |
| `createSelection`      | 단일·다중 선택          |
| `createListbox`        | 목록 탐색               |
| `createReorder`        | 순서 변경               |
| `createResize`         | 크기 조절               |
| `createMove`           | 요소 이동               |
| `createVirtualizer`    | 가상 스크롤             |
| `createLasso`          | 영역 선택               |
| `createCellRange`      | 셀 범위 선택            |
| `createViewport`       | 캔버스 이동과 확대·축소 |
| `createConnect`        | 노드 연결               |
| `createTreeCollection` | 트리 데이터 관리        |

### Select 예시

Select의 동작을 개념적으로 나누면 다음과 같다. 이 중 팝업, 목록 탐색, 선택 동작은 ComboBox나 사용자 선택기에도 재사용할 수 있다.

```text
Select
 ├─ createPopup      팝업 표시와 닫기
 ├─ createSelection  선택한 값 관리
 ├─ createTypeahead  입력한 문자로 탐색
 ├─ createListbox    목록 탐색
 └─ createChange     변경 통지
```

[React Select](https://github.com/vercel-labs/ui/blob/main/packages/react/src/select.tsx)는 Core에서 Primitive를 가져와 React 컴포넌트에 연결한다.

```tsx
import { select as selectPrimitive } from "@ui-sdk/core/select";
```

[Core Select](https://github.com/vercel-labs/ui/blob/main/packages/core/src/components/select/select.ts)는 상태, 키보드 동작과 각 부분의 정의를 조립한다. [Select의 슬롯 정의](https://github.com/vercel-labs/ui/blob/main/packages/core/src/components/select/select-parts.ts)에서 `aria-expanded`, `aria-selected`, `aria-haspopup`도 처리한다.

## 4. 컴포넌트 라이브러리에 SDK라는 이름을 쓰는 이유

UI SDK는 완성된 컴포넌트를 사용하고, 새 컴포넌트를 제작하고, 실행 중인 UI를 에이전트가 제어하는 세 가지 작업을 지원한다.

### 4.1 완성된 컴포넌트 사용

Select, Accordion, Calendar, ComboBox, Tree, Slider, Color Picker, Resizable 등을 애플리케이션에 연결할 수 있다.

### 4.2 새 컴포넌트 제작

개발자나 코딩 에이전트가 `definePrimitive()`로 상태, API, 슬롯을 정의한다. 다음 코드는 정의의 골격이다.

```ts
definePrimitive({
  name: "custom-picker",
  state: () => ({}),
  api: (context) => ({}),
  slots: (slot) => ({}),
});
```

React에서는 `createParts()`로 각 슬롯을 렌더링할 요소에 연결한다. [저장소의 프레임워크별 예시](https://github.com/vercel-labs/ui#example)는 같은 검색 필드를 여러 프레임워크에서 렌더링하는 방법을 보여 준다.

### 4.3 실행 중인 UI 조작

앱이 에이전트를 연결하면 에이전트는 등록된 컴포넌트의 상태와 동작을 구조화된 데이터로 읽는다. 예를 들어 프로젝트 이름 입력란을 찾아 값을 바꿀 때 화면 좌표를 계산할 필요가 없다.

여기서 **기존 Select에서 값을 고르는 일**과 **Builder 문서에 Select를 만들고 기본값을 지정하는 일**은 구분해야 한다. 전자는 실행 중인 UI의 동작이고 후자는 저장과 Undo를 수반하는 문서 편집이다.

## 5. Vercel UI SDK Agent API

[Agent API Reference](https://ui-sdk.dev/docs/agents/connect-an-agent/reference)는 앱 내부에서의 실행, 모델에 제공하는 도구 정의, 브라우저로의 노출을 구분한다.

| API                 | 역할                                              |
| ------------------- | ------------------------------------------------- |
| `createAgent()`     | 등록된 UI SDK 컴포넌트와 에이전트를 연결          |
| `agent.snapshot()`  | 컴포넌트 상태와 사용할 수 있는 동작 조회          |
| `agent.query()`     | 특정 컴포넌트와 항목 검색                         |
| `agent.act()`       | 컴포넌트 동작 실행                                |
| `agent.subscribe()` | 상태 변경 구독                                    |
| `agentTools`        | 모델에 제공할 도구의 이름, 설명, 입력 스키마 정의 |
| `registerTools()`   | WebMCP를 지원하는 브라우저에 도구 등록            |

### 5.1 createAgent와 컴포넌트 조작

페이지가 렌더링되기 전에 브리지를 만들고 렌더링 후 상태를 조회한다.

```ts
import { createAgent } from "@ui-sdk/react/agent";

const agent = createAgent();
```

`agent.snapshot()`의 응답에 다음과 같은 입력란이 포함될 수 있다.

```json
{
  "ref": "c1",
  "component": "input",
  "label": "Project name",
  "value": "Apollo",
  "actions": ["setValue", "clear"]
}
```

해당 입력란의 API를 통해 값을 변경한다.

```ts
await agent.act({
  steps: [
    {
      ref: "Project name",
      action: "setValue",
      args: ["Atlas"],
    },
  ],
});
```

[공식 에이전트 예시](https://ui-sdk.dev/docs/agents)에서는 이 변경이 입력 컴포넌트의 API와 변경 콜백을 거친다. 앱은 실행을 허용하거나 거부할 수 있다.

### 5.2 agentTools

```ts
import { agentTools } from "@ui-sdk/core/agent";
```

`agentTools`는 `snapshot`, `query`, `act`를 각각 `name`, `description`, `inputSchema`로 기술한다. 모델 연결, 도구 호출을 실제 메서드로 전달하는 작업, 결과 반환과 반복 실행은 애플리케이션이 맡는다.

### 5.3 registerTools

```ts
import { registerTools } from "@ui-sdk/react/agent";

const unregister = registerTools(agent, {
  allow: (step) => step.action !== "press",
});
```

[WebMCP 연결 문서](https://ui-sdk.dev/docs/agents/connect-an-agent/webmcp)에 따르면 브라우저 에이전트가 요청한 각 단계를 검사하는 `allow` 콜백이 필요하다. 위 예시는 `press`를 거부한다. WebMCP를 지원하지 않는 브라우저에서는 등록이 동작하지 않는다.

### 5.4 여러 단계 실행 시 주의할 점

[공식 실행 결과 계약](https://ui-sdk.dev/docs/agents/connect-an-agent/reference)에 따르면 `act()`는 실행 중 한 단계가 실패하면 이후 단계를 중단하고 앞서 반영한 변경은 유지한다. 문서 편집에 그대로 적용하면 폼 생성 후 입력란 추가가 실패했을 때 빈 폼이 남을 수 있다. Composition에서는 문서 트랜잭션의 경계를 별도로 정해야 한다.

## 6. Composition의 기존 아키텍처

```text
D1 ─ React Aria Components
     DOM · 접근성 · 인터랙션

D2 ─ Spectrum + Composition 확장
     Props · API · 속성 편집

D3 ─ Catalog + Theme + Tokens
     시각 스타일
       ├─ Builder Canvas / Skia
       └─ Preview / Publish DOM
```

| 영역 | 정본 또는 실행 주체                                                               | 역할                                |
| ---- | --------------------------------------------------------------------------------- | ----------------------------------- |
| D1   | 설치된 React Aria Components                                                      | DOM, 키보드, 포커스, 접근성         |
| D2   | Spectrum S2 1.8.2 → design-data → v3 → Composition 확장                           | 속성 이름, 타입, 허용값과 편집 계약 |
| D3   | Catalog 규칙과 활성 테마·토큰                                                     | Canvas와 DOM이 공유하는 시각 스타일 |
| 문서 | [CatalogGraph](../../../packages/shared/src/catalog/document/graph.ts)            | 편집 문서 상태와 요소 순서          |
| 변경 | Catalog Command                                                                   | 문서에 적용할 변경 계획             |
| 실행 | [CatalogWorkspace](../../../apps/builder/src/builder/catalogRuntime/workspace.ts) | 명령 검증과 트랜잭션 반영           |

Builder Canvas와 Preview / Publish는 D3의 대등한 소비자다. UI SDK의 웹 프레임워크 어댑터만으로 Skia 렌더링을 처리할 수는 없다. 이번 조사에서 React Aria를 교체할 근거는 확인하지 못했다.

관련 규칙은 [세 도메인의 권한과 책임](../../../.claude/rules/ssot-hierarchy.md)과 [상태 관리 규칙](../../../.claude/rules/state-management.md)에 정리되어 있다.

## 7. Composition에 적용할 부분

```text
AI Agent
    ↓
Component Schema / Available Actions
    ↓
Catalog Command
    ↓
workspace.execute()
    ↓
CatalogGraph
    ├─ Canvas
    ├─ Preview
    ├─ History
    └─ Autosave
```

위 그림은 변경 결과를 사용하는 대상을 요약한 것이다. 실제 문서 변경 순서는 명령 → `workspace.execute()` → 검증·커밋 → Canvas·DOM 소비자 → 저장 대기열 → History → 구독자 → Autosave 마이크로태스크 → Preview 변경분 전송을 유지한다.

| Vercel UI SDK              | Composition 적용 방향                                           |
| -------------------------- | --------------------------------------------------------------- |
| `@ui-sdk/core`             | 기존 RAC와 Catalog의 역할 유지                                  |
| `definePrimitive`, `slots` | 기존 컴포넌트 정의와 내부 구조 활용                             |
| `state`                    | 영구 문서는 CatalogGraph, 일시적 상태는 해당 실행 세션에서 조회 |
| `createAgent`              | Builder의 조회와 명령 호출을 연결                               |
| `agent.snapshot()`         | 현재 문서·선택·컴포넌트 상태 조회                               |
| `agent.query()`            | 요소·속성·데이터 검색                                           |
| `agent.act()`              | 문서 편집 요청을 Catalog Command로 변환                         |
| `agent.subscribe()`        | 문서 변경 구독                                                  |
| `agentTools`               | 기존 스키마에서 AI 도구 정의 파생                               |
| `registerTools`            | 외부 에이전트와 WebMCP 연동 검토                                |

## 8. Composition의 기존 구현과 남은 과제

### 8.1 재사용할 코드

| 구현                                                                                                           | 현재 역할                                                     |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| [readCompilerState()](../../../apps/builder/src/services/ai/compiler/builderHost.ts)                           | 생성 가능한 컴포넌트, 편집 필드, 명령 목록과 현재 선택을 구성 |
| [CommandManifest와 CommandContext](../../../apps/builder/src/services/ai/compiler/manifest.ts)                 | 컴포넌트·명령 스키마와 현재 문서의 대상 정보를 표현           |
| [buildAgentReadModel()](../../../apps/builder/src/services/agent/agentReadModel.ts)                            | 명령 실행 조건을 판단할 상태 조회                             |
| [listAgentCommands()와 executeAgentCommand()](../../../apps/builder/src/services/agent/executeAgentCommand.ts) | 호출 허용 목록 제공, 실행 조건·승인 확인 및 결과 기록         |
| [run_command](../../../apps/builder/src/services/ai/tools/runCommand.ts)                                       | AI 패널의 명령 요청을 실행기에 전달                           |
| [create_element](../../../apps/builder/src/services/ai/tools/createElement.ts)                                 | 생성 인자를 쓰기 호스트에 전달하고 반영된 속성 확인           |
| [createCatalogAiWriteHost()](../../../apps/builder/src/builder/catalogRuntime/aiHost.ts)                       | 열린 문서에서 생성·수정·삭제와 명령 묶음 실행                 |
| [workspace.execute()](../../../apps/builder/src/builder/catalogRuntime/workspace.ts)                           | 문서 명령을 실행하고 요청 시 `expectedRevision`으로 충돌 검사 |

### 8.2 관련 ADR

| ADR                                                                           | 내용                                       | 조사 시점 상태 |
| ----------------------------------------------------------------------------- | ------------------------------------------ | -------------- |
| [063](../../adr/completed/063-ssot-chain-charter.md)                          | 세 도메인의 정본과 책임                    | Accepted       |
| [134](../../adr/completed/134-ai-assistant-llm-infrastructure-unification.md) | AI Assistant의 LLM 인프라 통합 (Phase 0~8) | Implemented    |
| [196](../../adr/completed/196-agent-command-surface.md)                       | Agent 명령 호출, 승인, 기록                | Implemented    |
| [202](../../adr/completed/202-builder-ai-compiler-first-command-execution.md) | AI Compiler 중심의 명령 실행               | Implemented    |
| [213](../../adr/completed/213-data-tool-contract-propose-review-apply.md)     | 데이터 변경 제안, 검토와 적용              | Implemented    |
| [248](../../adr/completed/248-unified-catalog-document.md)                    | Catalog 문서와 실행 경로 통합              | Implemented    |
| [357](../../adr/357-ai-panel-tool-contract-execution-honesty.md)              | AI 도구 계약과 실제 변경 결과 확인         | Proposed       |

### 8.3 통합이 필요한 두 실행 경로

```text
AI 패널
    ├─ run_command
    │      ↓
    │  executeAgentCommand
    │
    └─ create_element / update_element / delete_element 등
           ↓
       AI Write Host
```

현재도 두 경로는 일부 스키마와 문서 실행 기반을 공유한다. 다만 Agent에 노출한 명령 목록과 현재 선택에서 실제로 실행 가능한 명령은 다를 수 있다. 예를 들어 정렬 명령이 목록에 있어도 현재 선택이 정렬 조건을 만족하는지는 별도로 판단해야 한다.

통합의 핵심은 **AI가 읽는 도구 정의와 실제 명령이 같은 규칙을 따르게 하는 것**이다. 허용 인자, 실행 조건, 승인, 실행 결과, 변경 기록, Undo와 실제 반영 여부를 기존 편집 계약에서 일관되게 얻어야 한다.

[ADR-357 상세 설계](../../adr/design/357-ai-panel-tool-contract-execution-honesty-breakdown.md)는 생성된 하위 요소의 참조, 표 연결, 색상 형식, 요청 단위 반영과 완료 판정 등을 다룬다. 통합 API 전체의 구현 완료를 뜻하지 않는다.

## 9. 권장 Composition Agent API 구조

```text
내부 AI 패널      외부 AI Agent      WebMCP
     └───────────────┼────────────────┘
                     ↓
          Composition Agent API
          ├─ snapshot   상태 조회
          ├─ query      대상 검색
          ├─ describe   스키마·동작 조회
          ├─ act        명령 실행
          └─ subscribe  변경 구독
                     ↓
          검증 · 권한 · 승인 · 기록
                     ↓
             Catalog Command
                     ↓
           workspace.execute()
                     ↓
               CatalogGraph
                     ↓
    Canvas · Preview · History · Autosave
```

Agent API는 세 도메인의 계약을 소비하는 Builder 실행 계층으로 둔다. 위 그림의 쓰기 경로는 문서 편집에 해당한다. 조회나 화면 확대처럼 문서가 바뀌지 않는 동작은 각 동작에 맞는 기존 경로를 사용한다.

### 설계 원칙

1. D1·D2·D3의 책임과 CatalogGraph의 문서 정본 지위를 유지한다.
2. 기존 컴포넌트 정의와 편집 계약에서 스키마를 파생한다. AI 전용 속성 목록이나 문서 저장소를 따로 관리하지 않는다.
3. 사람과 AI가 동일한 문서 명령을 사용한다. AI가 Store나 파생 뷰에 직접 쓰지 않도록 한다.
4. 현재 대상에서 허용된 동작을 알려 주고 실행 직전에 권한과 조건을 다시 확인한다.
5. 문서 변경은 `workspace.execute()`를 거쳐 실제 결과를 검증한다.
6. 특정 LLM이나 모델 SDK에 종속되지 않게 한다. AI와 WebMCP가 없어도 기존 Builder가 동작해야 한다.

## 10. Agent API 인터페이스 예시

> **제안 단계의 예시다.** 아래 메서드, 필드, ID와 응답은 Composition의 공개 API로 확정되지 않았다. `describe()`는 Composition에 제안하는 기능이다.

### 10.1 snapshot() — 현재 문서와 선택 조회

```ts
const snapshot = await agent.snapshot();
```

```json
{
  "page": {
    "id": "page-1",
    "name": "Dashboard"
  },
  "selection": ["button-1"],
  "revision": 128,
  "components": [
    {
      "id": "button-1",
      "type": "Button",
      "label": "저장",
      "actions": ["updateProps", "updateStyle", "duplicate", "delete"]
    }
  ]
}
```

### 10.2 describe() — 컴포넌트 스키마 조회

```ts
const schema = await agent.describe({ type: "Button" });
```

```json
{
  "type": "Button",
  "props": {
    "isDisabled": { "type": "boolean" }
  },
  "actions": ["create", "updateProps", "updateStyle", "duplicate", "delete"]
}
```

타입이 지원하는 동작과 특정 인스턴스에서 지금 허용된 동작을 구분한다. 실제 스키마는 Catalog와 기존 속성 편집 계약에서 파생한다.

### 10.3 query() — 문서에서 대상 검색

```ts
const result = await agent.query({
  type: "Button",
  label: "저장",
});
```

같은 이름의 요소가 여러 개라면 검색 결과로 대상을 좁힌 뒤 문서의 노드 ID로 편집한다.

### 10.4 act() — 편집 명령 실행

```ts
await agent.act({
  expectedRevision: 128,
  steps: [
    {
      action: "create",
      type: "Button",
      parentId: "form-1",
      props: { isDisabled: false },
    },
  ],
});
```

문서에 실제로 반영된 변경을 결과로 반환한다.

```json
{
  "ok": true,
  "changed": true,
  "revision": 129,
  "created": ["button-2"],
  "updated": [],
  "deleted": [],
  "undoable": true
}
```

### 10.5 subscribe() — 문서 변경 관찰

```ts
const unsubscribe = agent.subscribe((event) => {
  console.log(event);
});
```

```json
{
  "source": "agent",
  "revision": 129,
  "created": ["button-2"],
  "updated": [],
  "deleted": []
}
```

## 11. 문서 편집의 실행 계약

### 11.1 트랜잭션

한 편집 요청에 포함된 문서 변경은 모두 반영하거나 전혀 반영하지 않는 것을 목표로 한다.

```text
AI 요청 → 명령 계획 → 전체 검증 → 필요한 승인과 실행 조건 확인
                                      ↓
                               문서 트랜잭션
                               ├─ 성공 → 커밋
                               └─ 실패 → 변경 미반영
```

### 11.2 Undo

“로그인 폼을 만들고 이메일, 비밀번호 입력창과 로그인 버튼을 추가해 줘”라는 요청을 예로 들 수 있다. 내부 명령이 여러 개여도 문서 변경이 있었다면 한 번의 Undo로 요청 전 상태를 복원한다. 변경이 없으면 History 항목을 추가하지 않는다.

### 11.3 동시 편집 보호

계획을 생성할 때 프로젝트와 문서 ID, revision, 대상 노드 ID, 변경할 값의 기존 상태를 확인한다. 승인 대기 중 사용자가 문서를 교체하거나 같은 대상을 수정했다면 이전 계획으로 덮어쓰지 않는다. `workspace.execute()`의 `expectedRevision` 검사와 대상 확인을 함께 활용할 수 있다.

### 11.4 실행 완료 검증

트랜잭션 결과와 문서의 전후 차이로 완료 여부를 판단한다. 생성·삭제된 노드 ID, 실제 수정된 속성과 스타일, revision, History 항목을 확인한다. 이미 같은 값이었다면 성공적으로 처리한 요청이라도 `changed: false`로 구분한다. 모델이 완료했다고 답한 문장만으로 변경을 확정하지 않는다.

### 11.5 권한과 승인

아래는 명령의 효과에 따라 구분한 정책 예시다.

| 명령 유형                         | 정책 예시                           |
| --------------------------------- | ----------------------------------- |
| 문서 조회·컴포넌트 검색·속성 조회 | 호출자에게 허용된 범위만 반환       |
| 컴포넌트 생성·속성 변경           | 대상과 문서 계약을 검증한 뒤 실행   |
| 요소 삭제                         | 파괴적 명령의 승인 정책 적용        |
| 데이터 변경                       | 별도 제안·검토·승인 경로 사용       |
| 외부 API 호출                     | 실제 효과와 호출 권한을 사전에 확인 |
| Publish                           | 명시적 승인                         |
| 인증 정보 접근                    | 기본 차단                           |

외부 시스템에 이미 반영된 변경은 문서 Undo만으로 되돌릴 수 없다. 이런 작업은 문서 트랜잭션과 분리해 승인과 실패 처리를 정해야 한다.

## 12. Builder와 Publish로 확장하는 방향

### 12.1 Builder Agent

제작자가 화면을 설계하고 수정하는 데 사용한다.

```text
Builder Agent → Component Schema → Catalog Command
              → CatalogGraph → Canvas / Preview / History / Autosave
```

- 재고 관리 화면을 만들어 줘.
- 선택한 버튼의 크기를 변경해 줘.
- 로그인 폼을 만들어 줘.
- 직원 목록을 Table에 연결해 줘.
- 선택한 요소를 균등 간격으로 정렬해 줘.
- 현재 화면을 모바일 레이아웃에 맞춰 줘.

### 12.2 Publish Agent

최종 사용자가 완성된 업무 화면에서 조회 범위와 표현을 바꾸는 데 사용한다.

```text
Publish Agent → 허용된 데이터·화면 스키마 → Runtime Command
              → ViewQuery / Runtime Session → Table / Chart / Filter
```

- 부산과 대구의 매출을 비교해 줘.
- 지난달 실적만 보여 줘.
- 매출이 높은 순서로 정렬해 줘.
- 결과를 막대그래프로 변경해 줘.
- 재고가 부족한 상품만 보여 줘.

후속 요청으로 그래프를 바꾸더라도 앞서 정한 지역과 기간이 유지되어야 한다. AI가 요청을 해석하고 조회·집계·렌더링은 제품의 기존 규칙이 맡는다. [Generative UI 조사](generative-ui-audit-2026-12-30.md)에서 재사용할 수 있는 코드와 검증 범위를 확인할 수 있다.

### 12.3 역할과 권한 분리

| 구분        | Builder Agent    | Publish Agent         |
| ----------- | ---------------- | --------------------- |
| 대상        | 제작자           | 최종 사용자           |
| 목적        | 화면 제작·편집   | 업무 화면 활용        |
| 실행 대상   | CatalogGraph     | Runtime Session       |
| 주요 명령   | Catalog Command  | Runtime Command       |
| 데이터 구조 | 문서·컴포넌트    | 조회·필터·집계        |
| 변경 범위   | 영구 문서        | 허용된 조회·화면 상태 |
| 권한        | 제작자 권한      | 사용자별 업무 권한    |
| 복원        | Document History | 세션 내 변경 이력     |
| 저장        | CatalogAutosave  | 사용자별 상태 정책    |

도구 정의와 명령 표현은 공유할 수 있다. Publish Agent에는 Builder의 문서 편집 명령을 노출하지 않는다.

## 13. 권장 개발 우선순위

다음은 장기 검토 순서다. 구현 일정과 착수 여부는 확정되지 않았다.

1. **기존 AI 실행 계약 정합성** — ADR-357에서 다루는 도구와 문서 스키마의 차이, 실제 변경 검증, 부분 반영 위험, History 무결성을 먼저 정리한다.
2. **Agent API 통합** — 기존 명령 실행기와 요소 편집 도구가 공통 규칙을 사용하도록 한다. 스키마와 허용 동작을 파생하고 조회·실행·구독 경로를 연결한다.
3. **외부 에이전트 연결** — 모델 제공자와 독립적인 도구 정의, MCP·WebMCP 연동, 호출 권한과 실행 기록을 검토한다.
4. **Publish Agent** — 사용자별 접근 범위와 세션 상태 정책을 정하고 자연어 요청을 ViewQuery, 표, 차트에 연결한다.

## 14. 결론과 분석 범위

Agent API의 장기 가치는 다음 세 가지로 판단할 수 있다.

- **컴포넌트를 이해할 수 있는가** — AI가 속성, 내부 구조와 현재 허용된 동작을 읽을 수 있다.
- **같은 명령으로 편집할 수 있는가** — AI와 사람이 동일한 검증 경로를 거쳐 컴포넌트와 데이터를 조합한다.
- **결과를 확인하고 복원할 수 있는가** — 사용자가 실제로 바뀐 부분을 확인하고 문서 편집을 한 번에 되돌린다.

이번 분석은 Vercel UI SDK 공식 문서와 GitHub 소스, Composition의 코드와 관련 ADR을 대조했다. 새 Agent API를 구현하거나 브라우저에서 통합 동작과 성능을 측정하지 않았다. UI SDK와 React Aria의 접근성·브라우저 호환성도 실측 비교하지 않았다.
