# Composition Generative UI 구현 현황 및 개발 계획

**2026년 12월 30일 · rblood79/composition · main 기준**

> 고객이 “부산과 대구의 매출을 비교해 줘”라고 요청하면 게시된 화면에서 데이터를 다시 조회하고, “막대그래프로 바꿔 줘”라고 하면 같은 결과를 다른 형태로 보여준다. 이 문서는 해당 흐름을 구현할 때 재사용할 코드와 추가 개발할 영역을 정리한다.

## 01. 핵심 결론

**첫 개발 과제는 Publish에서 제한된 JSON 명령으로 기존 화면을 제어하는 것이다.** 현재 Composition에는 필터링·그룹화·집계·정렬을 수행하는 `ViewQuery`, 실제 API를 호출하는 게시 세션, 표와 필터의 상태 관리가 있다. Builder에는 로컬 모델 연결과 AI 명령 검증 코드가 있다. 두 경로를 연결할 고객용 실행 계약이 필요하다.

가장 먼저 검증할 것은 한 요청에서 만든 데이터 범위가 다음 요청의 정렬·그래프 전환·실행 취소까지 유지되는지다. 이 흐름이 성립하면 LLM은 자연어 해석만 맡고 계산과 렌더링은 기존 코드가 담당한다.

### 분석 기준과 범위

| 항목 | 확인 결과 |
|---|---|
| 저장소 | [rblood79/composition](https://github.com/rblood79/composition) |
| 커밋 | [4f2c69c4bae57ac0a5b79bc38c796b1875c05c24](https://github.com/rblood79/composition/commit/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24) |
| 커밋 시각 | 2026-12-30 00:03:08 KST |
| 브랜치 | 분석용 로컬 사본의 `main`과 `origin/main` 일치 |
| 선별 테스트 | 10개 파일, 120개 통과, 실패 0개 |
| 직접 실행 | 부산·대구 매출 집계와 정상·오류 정렬 필드 비교 |
| 저장소 변경 | 제품 코드 수정 및 커밋 없음 |

기존 작업 공간의 사본이 오래되어 별도 사본에서 최신 main을 확보했다. 이 문서는 당시 분석 결과를 기록한다. 사용자 Mac의 미커밋 변경, 전체 CI, 실서비스 데이터, 실제 LLM 추론과 브라우저 종단 간 실행은 검증하지 않았다. 모든 소스 링크는 분석 커밋에 고정했다.

## 02. 영역별 준비도

다음 수치는 앞선 분석에서 추정한 재사용 가능성과 남은 개발 범위다. 테스트 커버리지나 개발 공수의 완료율을 뜻하지 않는다. 측정 기준이 서로 다른 만큼 전체 평균은 산출하지 않았다.

| 영역 | 추정 준비도 | 판단 근거 |
|---|---:|---|
| UI 렌더링 | 90% | 게시 세션과 DOM 렌더링이 동작한다 |
| 컴포넌트 정의 및 규칙 | 90% | 카탈로그와 문서별 정의 설치 경로가 있다 |
| 데이터 바인딩 | 90% | 기존 컬렉션과 목록의 연결을 활용할 수 있다 |
| 조회·정렬·집계 | 90% | 기존 평가기로 예제 데이터를 처리했다 |
| 데이터 필드 의미 체계 | 75% | 타입·단위·집계 규칙이 있다. 업무 용어 매핑이 필요하다 |
| Publish 독립 실행 | 85% | Builder 없이 API를 호출한다 |
| 로컬 LLM 연동 | 65% | Builder에서 지원한다. 고객용 호출 경로를 분리해야 한다 |
| AI 명령 검증 | 60% | 기존 검증 방식은 활용 가능하다. 고객용 계약이 필요하다 |
| 사용자별 화면 상태 | 40% | 표·필터 상태를 저장한다. 계정별 전체 화면 복원은 미확인이다 |
| 자연어 데이터 명령 | 20% | 데이터 편집용 명령이 중심이다 |
| 고객용 AI Runtime | 10% | 자연어부터 게시 화면 갱신까지 연결이 필요하다 |
| 사용자별 서버 권한 | 확인 필요 | 고객용 서버 정책의 구현 범위를 확인하지 못했다 |
| AI 서비스 운영 | 별도 구축 검토 | 부하·지연·실패 복구 검증이 필요하다 |

## 03. 기존 데이터 및 화면 실행 기반

### 3.1 ViewQuery와 데이터 처리

`ViewQuery`는 조건을 적용한 다음 그룹화·집계하고 결과를 정렬한다. 공유 View와 파생 View를 연결할 수 있다. 그룹 결과를 정렬할 때는 집계 결과의 별칭을 필드 ID로 참조한다.

| 관련 ADR | 구현 영역 |
|---|---|
| [ADR-284](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/docs/adr/completed/284-data-view-filter-sort-group-query.md) | 데이터 View, 필터·정렬·그룹화 |
| [ADR-291](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/docs/adr/completed/291-data-query-vocabulary-computed-fields.md) | 쿼리 표현과 계산 필드 |
| [ADR-315](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/docs/adr/completed/315-table-data-grid-state-model.md) | 표 상태와 집계 |
| [ADR-320](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/docs/adr/completed/320-filter-bar-runtime-condition-builder.md) | 런타임 필터 트리 |
| [ADR-341](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/docs/adr/completed/341-data-field-semantics-title-choice-format.md) | 필드 의미와 표시 형식 |
| [ADR-342](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/docs/adr/completed/342-hierarchy-totals-lazy-children-spring-query-presets.md) | 계층 데이터·합계·서버 요청 프리셋 |

기존 기능은 다음과 같다.

- 조건 검색, AND/OR 중첩 조건, 상대 날짜, 다중 정렬
- 그룹화, 합계·평균·최소·최대·중앙값·고유값 집계
- 계산 필드, 공유 View, 파생 View, 런타임 변수 참조
- 전체 로컬 행 평가와 서버 요청 변환
- JSON 본문, 접미사 기반 쿼리, 로컬 처리 방식 선택

관련 코드 · [ViewQuery 타입](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/catalog/document/types.ts#L1132-L1166) · [evaluate.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/collections/view/evaluate.ts) · [serialize.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/collections/view/serialize.ts) · [queryPresets.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/collections/view/queryPresets.ts) · [viewQuery.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/catalog/runtime/viewQuery.ts)

#### 직접 실행한 사례

> 부산과 대구의 매출을 지역별로 합산하고 매출이 높은 순으로 보여줘.

| 입력 순서 | 지역 | 매출 |
|---:|---|---:|
| 1 | 부산 | 10 |
| 2 | 서울 | 90 |
| 3 | 대구 | 40 |
| 4 | 부산 | 20 |

| 결과 순위 | 지역 | 합계 |
|---:|---|---:|
| 1 | 대구 | 40 |
| 2 | 부산 | 30 |

기존 `runViewQueries()`가 서울을 제외하고 부산 두 행을 합산한 후 내림차순으로 정렬했다. 검증자가 자연어에 대응하는 쿼리를 직접 작성했다. 자연어 해석 정확도는 이 결과로 판단할 수 없다. 부록에 재현 예시를 수록했다.

### 3.2 필드 의미와 업무 용어

[fieldMeaning.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/collections/fieldMeaning.ts)는 필드의 선택값, 숫자 표시 형식, 단위, 집계, 역할, 가시성, 필터 허용 여부, 대표 필드, 차트 집계 규칙을 여러 소비자가 일관되게 해석하도록 한다. [문서 타입](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/catalog/document/types.ts)과 함께 재사용할 수 있다.

추가로 필요한 것은 기업별 동의어, KPI 정의, AI 조회 범위다. 예를 들어 “매출”이 주문액인지 확정 판매액인지 기업별로 정하고, 취소·환불 반영 여부와 통화 단위도 명시한다.

**신규 메타데이터 예시** — 기존 스키마에 확정된 필드는 아니다.

```json
{
  "key": "sales_amount",
  "type": "number",
  "unit": "KRW",
  "aggregate": "sum",
  "ai": {
    "aliases": ["매출", "판매금액", "매출액"],
    "description": "확정된 판매 금액",
    "allowedAggregates": ["sum", "mean"],
    "queryable": true
  }
}
```

`queryable`은 모델에 제공할 후보를 줄이는 데 사용한다. 실제 조회 권한은 서버가 인증된 사용자와 기업을 기준으로 확인해야 한다.

### 3.3 독립적으로 실행되는 Publish

고객용 기능을 연결할 위치는 `apps/publish`다. 게시 프로젝트는 `CatalogDocument`를 읽고, `CatalogPreviewSession`을 생성하며, 화면은 세션 변경을 구독한다.

```mermaid
flowchart TD
    A["Builder"] --> B["CatalogDocument"]
    B --> C["게시 프로젝트"]
    C --> D["CatalogPreviewSession"]
    D --> E["데이터 바인딩"]
    D --> F["런타임 상태"]
    E --> G["고객 화면"]
    F --> G
```

[catalogSession.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/publish/src/catalogSession.ts)에서 확인한 주요 옵션을 발췌했다.

```typescript
// 다른 초기화 옵션은 생략했다.
const session = new CatalogPreviewSession(library, {
  engine: () => new NullLayoutEngine(),
  tableStateStorage: browserStorage(),
  addressFilters: true,
  standalone: true,
});
```

- 게시 문서를 독립적으로 불러오고 실제 API 데이터와 자동 갱신 정책을 처리한다.
- 페이지 이동, 반응형 화면 변경, 사용자 인터랙션을 처리한다.
- 설정에 따라 표 상태를 브라우저에 저장하고 필터를 주소와 연결한다.
- 현재 Publish가 `NullLayoutEngine`을 사용하는 구성을 고려하면 첫 PoC에서 Skia Builder와 Rust/WASM 레이아웃 구조는 유지할 수 있다.

관련 코드 · [catalogProject.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/publish/src/catalogProject.ts) · [App.tsx](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/publish/src/App.tsx#L104-L148) · [게시 API 테스트](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/publish/src/__tests__/publishedApiRows.test.ts)

### 3.4 런타임 제어 메서드

[CatalogPreviewSession](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/catalog/runtime/catalogPreviewSession.ts)에서 확인한 메서드다. 대상 컴포넌트의 연결 상태와 서버 지원 여부를 확인한 뒤 호출해야 한다.

| 기존 메서드 | 활용 후보 |
|---|---|
| `searchTable()` | 표에서 고객명 검색 |
| `setFilterText()` | 컬렉션 검색 조건 변경 |
| `sortCollection()` | 컬렉션 정렬 |
| `chooseTableColumns()` | 표시할 열 변경 |
| `navigateTo()` | 허용된 페이지로 이동 |
| `reload()` | 데이터 새로고침 |
| `goToPage()` | 목록 페이지 변경 |
| `setPageSize()` | 한 페이지에 표시할 행 수 변경 |
| `writeState()` | 허용된 런타임 변수 변경 |
| `viewResult()` | 조회 결과의 상태 확인 |
| `setColorScheme()` | 색상 모드 변경 |

**첫 연결 후보는 [filterBarDo()](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/catalog/runtime/catalogTableController.ts#L2663-L2755)다.** 이 함수는 필드가 해당 필터 바에 노출되는지, 비교 연산자와 값이 유효한지, 연결된 데이터 공급 방식이 조건을 처리할 수 있는지 검사한다.

```typescript
// “부산 지역 고객만 보여줘.”에 대응하는 단일 조건 추가 예시
const result = session.tables.filterBarDo(filterBarRecordId, "add", {
  field: regionFieldId,
  op: "equals",
  value: "부산"
});
```

레코드 ID와 필드 ID는 현재 화면에서 해석한다. `add`는 기존 조건에 추가하므로 “부산과 대구”를 두 번의 등호 조건으로 추가하면 AND로 묶일 수 있다. 복수 지역은 OR 트리나 지원되는 다중값 연산자로 표현한다. [filterBarAccess.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/catalog/runtime/filterBarAccess.ts)에서 `fields()`, `tree()`, `takes()`, `write()`를 확인할 수 있다. 복합 조건은 전체 트리를 먼저 검증하고 한 번에 적용하는 방식을 권장한다.

## 04. 기존 AI 기능과 재사용 범위

### 4.1 로컬 모델 연결

Builder에는 Ollama와 OpenAI 호환 모델을 연결하는 코드가 있다.

| 구현 파일 | 역할 |
|---|---|
| [LLMProvider.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/builder/src/services/ai/providers/LLMProvider.ts) | 모델 호출 계약과 브라우저 호출 제약 |
| [OpenAICompatibleProvider.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/builder/src/services/ai/providers/OpenAICompatibleProvider.ts) | OpenAI 호환 요청 |
| [ollama.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/builder/src/services/ai/providers/ollama.ts) | Ollama 연동 |
| [AgentProfileRegistry.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/builder/src/services/ai/providers/AgentProfileRegistry.ts) | 모델 프로파일 관리 |
| [IntentParser.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/builder/src/services/ai/IntentParser.ts) | 제작자 요청 의도 해석 |

고객용 Publish는 인증된 서버 API를 거쳐 로컬 모델에 요청하는 구조를 권장한다. 모델 호출 계약과 응답 처리 중 공통 부분을 선별해 재사용하고, Builder 저장소나 편집 권한이 고객 앱으로 따라오지 않도록 한다.

### 4.2 AI Compiler

[ADR-202](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/docs/adr/completed/202-builder-ai-compiler-first-command-execution.md)의 명령 우선 처리 방식을 활용할 수 있다. 명확한 제작 명령은 모델 호출 없이 처리하며 모호한 명령은 Provider에 따라 경로가 달라진다.

```mermaid
flowchart TD
    A["Builder 요청"] --> B{"직접 해석 가능"}
    B -->|예| C["직접 만든 프로그램"]
    B -->|아니요| D{"Provider 선택"}
    D -->|Anthropic| E["단일 호출로 프로그램 생성"]
    D -->|기타| F["기존 Agent 경로"]
    C --> G["validateProgram"]
    E --> G
    G --> H["Builder 실행기"]
```

[compiler/runtime.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/builder/src/services/ai/compiler/runtime.ts#L65-L100)의 분기상 모호한 요청을 처리하는 OpenAI 호환 Provider는 기존 Agent 경로로 전환된다. 로컬 모델에 구조화된 단일 호출이 그대로 지원된다고 가정하면 안 된다.

```typescript
if (provider.id !== "anthropic") {
  metric.route = "legacy";
  // 이후 기존 Agent 경로로 전환
}
```

[contracts.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/builder/src/services/ai/compiler/contracts.ts)와 [manifest.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/builder/src/services/ai/compiler/manifest.ts)의 계약·검증 방식을 참고한다. [ADR-245](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/docs/adr/245-ai-panel-on-device-model-path.md)의 브라우저 내장 모델 경로는 분석 기준일에 Proposed 상태다.

**고객용 제안** — 명확한 명령은 직접 해석한다. 필요한 경우에만 로컬 LLM을 한 번 호출하고, 어느 경로든 동일한 고객용 검증기를 거친다. 대상이 모호하면 사용자가 고르게 한다. 복잡한 Planner·Executor·Verifier 체인은 초기 범위에서 제외한다.

### 4.3 Command Registry와 Agent Adapter

[dataAgentCommands.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/builder/src/services/agent/dataAgentCommands.ts)와 [ADR-213](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/docs/adr/completed/213-data-tool-contract-propose-review-apply.md)을 확인했다.

| 기존 명령 | 실제 용도 |
|---|---|
| `data.openTable` | 데이터 테이블 편집기 열기 |
| `data.openEndpoint` | API 편집기 열기 |
| `data.runEndpoint` | API 테스트 실행 |
| `data.importPaste` | 가져오기 변경안 작성 및 승인 흐름 연결 |

이 명령들은 제작자의 편집 작업을 위한 것이다. 고객 앱에는 아래의 제한된 명령만 별도 제공하는 방향을 권장한다.

| 제안 명령 | 기능 | 연결 대상 |
|---|---|---|
| `view.filter` | 조건 추가·교체·제거 | `filterBarDo()`와 필터 트리 |
| `view.sort` | 정렬 | `sortCollection()` 또는 View 정렬 |
| `view.group` | 그룹화 | `ViewQuery.groupBy` |
| `view.aggregate` | 지표 계산 | `ViewQuery.aggregates` |
| `view.columns` | 표시할 열 지정 | `chooseTableColumns()` |
| `view.present` | 표·차트·카드 전환 | 허용된 표현 상태를 새로 연결 |
| `view.reset` | 게시 기본값 복원 | 개인화 변경분 제거 |
| `view.undo` | 직전 요청 취소 | 사용자 세션별 이력 추가 |
| `view.save` | 기본 화면 저장 | 사용자별 저장소 추가 |

## 05. 추가 개발할 네 가지 핵심 기능

### P0-1. 고객 요청 계약

고객이 사용할 수 있는 명령과 인자를 좁게 정의하고 기존 `ViewQuery`로 변환한다. 아래 요청과 JSON은 신규 설계 예시다.

> 올해 부산과 대구의 매출을 비교해서 막대그래프로 보여줘.

```json
{
  "version": 1,
  "target": "sales-dashboard",
  "query": {
    "period": "thisYear",
    "filters": [
      {"field": "region", "operator": "in", "value": ["부산", "대구"]}
    ],
    "groupBy": ["region"],
    "metrics": [{"field": "sales", "aggregate": "sum"}]
  },
  "presentation": {"type": "bar"}
}
```

`thisYear`의 기준 날짜·시간대와 지표의 집계 정의는 서비스에서 결정한다. `in`은 대상 데이터 공급 방식에 맞춰 지원되는 조건 트리로 변환한다. 필드나 지표가 모호하면 실행 전에 확인한다.

### P0-2. 현재 화면에서 허용하는 기능 목록

모델에는 현재 대상에서 사용할 수 있는 필드, 연산, 표현 방식만 전달한다. 전체 프로젝트 문서와 원본 고객 데이터를 매번 프롬프트에 포함할 필요가 없다.

```json
{
  "target": "sales-dashboard",
  "fields": ["region", "sales", "customer", "date"],
  "operations": ["filter", "sort", "group", "aggregate"],
  "presentations": ["table", "bar", "line"]
}
```

[filterBarAccess.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/catalog/runtime/filterBarAccess.ts)에서 허용 필드와 비교 방식을 얻고, [fieldMeaning.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/collections/fieldMeaning.ts)에서 타입과 단위 제약을 읽는다. [collectionReadModel.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/builder/src/services/ai/data/collectionReadModel.ts)의 요약 및 입력 크기 제한 방식도 참고할 수 있다. 서버는 요청마다 사용자의 실제 권한과 대조한다.

### P0-3. 고객용 실행기

1. 현재 페이지와 대상 컴포넌트, 게시 문서 버전을 확인한다.
2. 사용자 표현을 허용된 필드 ID와 지표로 변환한다.
3. 필드·연산·단위·집계 결과 스키마와 서버 처리 가능 여부를 검사한다.
4. 검색·정렬·화면 이동 등은 기존 메서드에 연결한다. 그룹화와 집계는 사용자별 쿼리를 기존 바인딩에 결합한다.
5. 전체 데이터가 필요한 요청이면 조회 결과의 완전성을 확인한다.
6. 검증된 결과와 표현 변경을 하나의 사용자 작업으로 적용한다. 실패하면 이전 화면을 유지한다.

### P0-4. 사용자별 화면 상태

현재 [tableState.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/catalog/runtime/tableState.ts#L613-L650)에서 표 상태 저장 키는 프로젝트 ID를 사용한다. [App.tsx](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/publish/src/App.tsx#L104-L148)는 필터 변경을 주소에 반영한다. 이 기능 외에 계정별 기기 간 복원, 표현 방식·레이아웃 보존, 실행 취소, 게시 버전 변경 대응이 필요하다.

```mermaid
flowchart TD
    A["게시 원본 CatalogDocument"] --> B["세션 초기화"]
    B --> C["사용자 A의 변경분"]
    B --> D["사용자 B의 변경분"]
    B --> E["사용자 C의 변경분"]
    C --> F["표"]
    D --> G["차트"]
    E --> H["KPI 대시보드"]
```

```typescript
// 제안 타입. 사용자와 기업 식별자는 서버 인증 세션에서 결정한다.
interface RuntimeViewState {
  projectId: string;
  documentRevision: number;
  userId: string;
  pageId: string;
  queries: Record<string, ViewQuery>;
  presentations: Record<string, string>;
  layoutOverrides: Record<string, unknown>;
}
```

게시 원본은 유지하고 변경분만 저장한다. 게시 버전이 바뀌면 제거된 필드와 컴포넌트를 다시 확인한다. 저장된 상태와 현재 권한이 충돌하면 현재 권한을 적용한다. 실행 취소는 직전 명령 전 상태로, 초기화는 제작자가 지정한 기본 상태로 되돌린다.

## 06. 실제 코드에서 확인한 위험과 대응

### P0. 잘못된 정렬 필드가 오류 표시 없이 무시됨

[sortsOf()](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/collections/view/evaluate.ts#L833-L861)는 스키마에서 찾은 정렬 필드만 결과 목록에 넣는다. 동일한 입력으로 직접 실행한 결과는 다음과 같다.

| 정렬 필드 | 결과 | `broken` |
|---|---|---|
| `data:field:sales` | 대구 40 → 부산 30 | `[]` |
| `data:field:missing` | 부산 30 → 대구 40 | `[]` |

고객이 “매출 상위 10개”를 요청해도 정렬 필드가 틀리면 원래 순서가 남을 수 있다. 실행 전에 집계 결과 스키마에서 정렬 필드가 존재하는지 확인하고, 실패하면 순위 화면 적용을 중단한다. 페이지 크기 10은 전체 결과의 상위 10개를 보장하지 않는다.

### P0. 부분 데이터를 전체로 집계할 위험

[serialize.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/collections/view/serialize.ts)와 [serverView()](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/catalog/runtime/catalogPreviewSession.ts#L3228-L3246)를 보면 서버 요청 형식에 따라 처리 가능한 조건이 달라진다. 계산 필드나 일부 그룹화는 전체 행을 불러와 로컬에서 실행해야 한다. 한 endpoint에 다른 View가 여러 개 연결된 경우에는 서버로 단일 View를 전송하지 않는 경로도 있다.

예를 들어 거래처 10만 곳 중 100곳만 읽은 상태에서 해당 100곳의 정렬 결과를 전체 순위로 보여주면 오류다.

| 상태 | 권장 정책 |
|---|---|
| 전체 행 확보 | 로컬 실행 가능 |
| 서버가 집계와 정렬 지원 | 서버에서 전체 범위를 처리 |
| 일부 페이지만 확보 또는 한도 도달 | 전체 결과 표시 중단. 사용자가 동의하면 조회 범위 명시 |
| 조건 일부가 지원되지 않음 | 누락을 알리고 대체 조건 안내 |
| 통화·단위 불일치 | 환산 규칙이 없으면 집계 거부 |

### P1. 게시 문서에 없는 차트와 기능

[ADR-353](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/docs/adr/completed/353-publish-document-scoped-install.md), [definitionRequests.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/publish/src/definitionRequests.ts), [featureInstall.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/publish/src/featureInstall.ts)에서 문서에 필요한 정의와 기능을 선별 설치하는 구조를 확인했다. 표만 있는 문서에 차트 정의가 준비되어 있다고 가정할 수 없다.

초기에는 제작자가 등록한 Table·Bar Chart·Line Chart·Card 전환부터 지원한다. 필요한 정의만 불러오고 실패하면 현재 표를 유지한다. 모든 컴포넌트를 미리 로드하면 기존 Publish 최적화 효과가 줄어든다.

### P0. 고객 및 기업별 데이터 접근 권한

현재 확인한 Publish 경로에서는 AI 요청별 사용자 권한을 집행하는 독립 백엔드를 확인하지 못했다. 외부 서비스에 이미 정책이 있는지 연동 전에 조사한다.

- 인증 세션에서 기업과 사용자 범위를 확정한다.
- 서버가 데이터셋, 행, 열, 집계 허용 범위를 검사한다.
- 임의 SQL, 외부 주소, 편집 명령을 모델 출력으로 실행하지 않는다.
- 조회량과 요청 빈도를 제한하고 요청 결과와 거부 사유를 기록한다.
- 계정 전환 시 이전 사용자 상태가 복원되지 않도록 한다. 필터 주소와 브라우저 저장소에 민감한 값이 남는지도 확인한다.

## 07. 권장 최종 아키텍처

```mermaid
flowchart TD
    A["Composition Builder"] --> B["게시 원본과 허용 기능"]
    B --> C["Publish 세션"]
    D["고객 요청"] --> E["의도 해석"]
    E --> F["직접 해석"]
    E --> G["서버를 통한 로컬 LLM 호출"]
    F --> H["계약과 권한 검증"]
    G --> H
    H --> I["고객용 실행기"]
    I --> J["ViewQuery"]
    I --> K["표현 변경안"]
    J --> L["권한을 확인하는 데이터 API"]
    L --> M["데이터 바인딩과 결과 확인"]
    M --> N["사용자별 화면 상태"]
    K --> N
    N --> C
    C --> O["개인화된 고객 화면"]
```

| 처리 방향 | 대상 |
|---|---|
| 유지 | CatalogDocument, Builder Runtime, Rust/WASM, Skia Builder |
| 재사용 | Component Rules, ViewQuery, Data Binding, 표와 필터 제어 |
| 확장 | 필드 의미 체계, Publish Runtime, 표현 전환 |
| 공통 부분 추출 | AI Provider 요청·응답 계약과 검증 방식 |
| 신규 개발 | 고객용 명령 계약, 허용 기능 목록, 실행기, 개인화 상태 |
| 서비스 연동 | 인증·권한 검증, AI Gateway, 부하 관리와 감사 기록 |

## 08. 권장 개발 순서

### Phase 1. JSON 명령으로 게시 화면 제어

- [ ] 테스트용 게시 문서에 표, 필터 바, 전환 가능한 차트를 준비한다.
- [ ] 허용된 필드와 연산을 현재 세션에서 읽는다.
- [ ] 필터 추가·교체·제거, 정렬, 표시 열 변경을 연결한다.
- [ ] 사용자별 그룹화·집계 쿼리를 기존 View에 적용한다.
- [ ] 잘못된 정렬 필드, 부분 데이터, 지원하지 않는 조건을 검증한다.
- [ ] 실패 시 기존 화면을 유지하고 실행 취소와 원본 문서 불변성을 검증한다.

**완료 기준** — 모델 없이 JSON 명령으로 10절의 다섯 단계가 동작한다. 차트 전환은 사전 구성한 한 종류로 시작한다.

### Phase 2. 자연어 연결

- [ ] 현재 화면의 허용 기능 목록과 고객용 JSON Schema를 정의한다.
- [ ] 한국어 표현과 업무 용어를 매핑한다.
- [ ] 명확한 요청은 모델 호출 없이 해석한다.
- [ ] Ollama 또는 OpenAI 호환 로컬 모델을 서버에서 호출한다.
- [ ] 직접 해석과 모델 출력을 같은 검증기로 처리한다.
- [ ] 대상이나 지표가 모호하면 사용자에게 확인한다.

**완료 기준** — 동일 의미의 한국어 요청과 JSON 명령이 같은 결과를 만든다. 해석할 수 없는 명령은 화면을 변경하지 않는다.

### Phase 3. 동적 UI와 개인화

- [ ] 표·차트 전환과 차트 유형 변경을 지원한다.
- [ ] KPI 카드 조합과 허용된 레이아웃 변경을 추가한다.
- [ ] 사용자별 화면 변경분을 저장하고 다른 기기에서 복원한다.
- [ ] 실행 취소·초기화·게시 버전 변경을 검증한다.

**완료 기준** — 표현을 바꿔도 데이터 범위와 지표가 유지된다. 한 사용자의 변경이 원본과 다른 사용자의 화면에 영향을 주지 않는다.

### Phase 4. 기업용 서비스 검증

- [ ] 기업 및 사용자 인증, 데이터 격리, 서버 쿼리 정책을 검증한다.
- [ ] 모델 호출 Gateway, 대기열, 요청 제한, 실패 복구를 구성한다.
- [ ] 감사 기록과 민감 데이터 처리 방식을 확인한다.
- [ ] 동시 요청 1·5·10·20·50건에서 지연, 실패율, 처리량을 측정한다.
- [ ] 실제 부하 결과를 근거로 서버와 하드웨어를 선정한다.

**실제 고객 데이터를 처음 연결하기 전에 인증·권한 통제를 적용한다.** 그 이전에는 합성 데이터로 검증한다.

## 09. 선별 테스트 결과와 한계

분석 시점에 아래 10개 파일에서 **120개 통과, 실패 0개**를 확인했다. 최종 실행 시간은 31.36초였다.

| 검증 영역 | 테스트 파일 | 결과 |
|---|---|---|
| ViewQuery 평가 | [evaluate.test.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/collections/view/__tests__/evaluate.test.ts) | 통과 |
| 그룹화와 합계 | [group.test.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/collections/view/__tests__/group.test.ts) | 통과 |
| 추가 집계 함수 | [adr315Aggregates.test.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/collections/view/__tests__/adr315Aggregates.test.ts) | 통과 |
| 쿼리 직렬화 | [serialize.test.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/collections/view/__tests__/serialize.test.ts) | 통과 |
| 서버 쿼리 프리셋 | [adr342QueryPresets.test.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/collections/view/__tests__/adr342QueryPresets.test.ts) | 통과 |
| 필터 후보값 요청 | [adr320FacetRequest.test.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/collections/view/__tests__/adr320FacetRequest.test.ts) | 통과 |
| 표 상태 | [tableState.test.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/catalog/runtime/__tests__/tableState.test.ts) | 통과 |
| 필터 조건 트리 편집 | [adr320FilterTreeEdit.test.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/packages/shared/src/catalog/runtime/__tests__/adr320FilterTreeEdit.test.ts) | 통과 |
| Builder AI Compiler | [runtime.test.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/builder/src/services/ai/compiler/runtime.test.ts) | 통과 |
| 게시 API 데이터 로드 | [publishedApiRows.test.ts](https://github.com/rblood79/composition/blob/4f2c69c4bae57ac0a5b79bc38c796b1875c05c24/apps/publish/src/__tests__/publishedApiRows.test.ts) | 통과 |

기존 의존성 캐시, 별도 Vitest 5.0.3 설정과 보충 설치한 날짜 관련 의존성을 사용했다. 저장소의 Vitest 지정 범위는 `^5.1.0`이다. 게시 API 테스트는 모의 fetch를 사용했다. 이 결과는 기존 기능의 선별 검증으로 해석한다. 실제 모델의 한국어 명령 정확도, 실행 지연, 고객별 접근 통제, 동시 요청 처리량과 통합 화면 동작은 별도 측정이 필요하다.

## 10. 최종 권고와 첫 PoC의 합격 기준

Composition의 강점은 제작자가 정의한 UI 규칙, 기존 데이터 평가기, 명령 검증 체계를 함께 사용할 수 있다는 점이다. 첫 PoC는 아래 요청을 한 세션에서 순서대로 수행한다.

| 순서 | 고객 요청 | 기대하는 화면과 상태 |
|---:|---|---|
| 1 | 부산과 대구의 매출만 보여줘 | 서울이 제외되고 부산 2행과 대구 1행이 남는다 |
| 2 | 지역별 매출 합계를 보여줘 | 부산 30, 대구 40이 표시된다 |
| 3 | 매출이 높은 순으로 정렬해줘 | 대구 40, 부산 30 순서가 된다 |
| 4 | 막대그래프로 변경해줘 | 같은 값과 순서를 유지한 두 막대가 나타난다 |
| 5 | 이전 화면으로 돌아가줘 | 3단계의 정렬된 표와 필터가 복원된다 |

추가로 잘못된 정렬 필드, 권한 없는 필드, 불완전한 데이터, 차트 로드 실패를 입력한다. 어느 경우에도 기존 화면을 손상하거나 틀린 결과를 확정해서는 안 된다.

**우선순위는 데이터 정확성 → 화면 전환과 복원 → 자연어 해석 → 동시 처리 성능이다.** 위 시나리오가 성립한 뒤 작은 로컬 모델부터 한국어 명령 성공률과 응답 시간을 측정한다. DGX Spark와 Mac Studio의 구매 판단은 실측 결과를 바탕으로 한다.

---

## 부록. 집계 및 정렬 검증 재현

아래 코드는 분석 당시 실행한 쿼리를 TypeScript 형태로 정리했다. `packages/shared/src/collections/view/__tests__/` 기준의 상대 경로를 사용한다. 두 번째 입력은 잘못된 정렬 필드가 어떻게 처리되는지 확인하기 위한 사례다.

```typescript
import { runViewQueries, type ViewRunField } from "../evaluate";
import type { ViewQuery } from "../../../catalog/document/types";

const schema: ViewRunField[] = [
  { id: "region", key: "region", type: "string" },
  { id: "amount", key: "amount", type: "number" }
];
const rows = [
  { region: "부산", amount: 10 },
  { region: "서울", amount: 90 },
  { region: "대구", amount: 40 },
  { region: "부산", amount: 20 }
];

for (const field of ["data:field:sales", "data:field:missing"] as const) {
  const query: ViewQuery = {
    where: {
      id: "where",
      op: "or",
      items: [
        { id: "부산", fields: [["data:field:region"]], op: "equals", value: "부산" },
        { id: "대구", fields: [["data:field:region"]], op: "equals", value: "대구" }
      ]
    },
    groupBy: [["data:field:region"]],
    aggregates: [{ fn: "sum", field: ["data:field:amount"], as: "sales" }],
    sort: [{ field: [field], direction: "descending" }]
  };
  const result = runViewQueries(rows, {
    queries: [query],
    schema,
    resolve: value => ({ value })
  });
  console.log(field, result.rows, result.broken);
}
```

정상 입력에서는 대구가 먼저 나온다. 잘못된 입력에서는 부산이 먼저 나오며 두 경우 모두 `broken`이 비어 있었다. 이 동작을 고객용 실행기에서 보완하려면 정렬 적용 전에 결과 스키마에서 참조 필드를 검증해야 한다.

