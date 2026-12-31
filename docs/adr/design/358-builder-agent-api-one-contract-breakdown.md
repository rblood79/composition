# ADR-358 구현 breakdown — Builder Agent API 한 벌

> 본문: [ADR-358](../358-builder-agent-api-one-contract.md). 코드 위치는 `21a8b3c661` (2027-01-01) 기준이다. `AG/` = `apps/builder/src/services/agent/`, `AI/` = `apps/builder/src/services/ai/`, `B/` = `apps/builder/src/builder/`, `SH/` = `packages/shared/src/catalog/`.

## 1. 관련 ADR 과의 경계

새 ADR 로 만드는 것은 사용자의 이번 요청이 정했다 (2027-01-01 — 「Builder Agent API 통합 ADR 작성해」). 네 질문의 답은 이렇다.

1. **base / 응용** — ADR-248 (문서 명령) · 196 (명령 실행과 승인) · 202 (명령 해석) · 213 (데이터 제안) · 134 (도구와 제공업체) 가 base 다. ADR-357 은 쓰는 면의 base 다 — 변경 묶음 · 승인 · 대상 고정 · 완료 판정 · 효과 분류를 정한다. 이 ADR 은 그 위의 응용이다. 계약 한 벌로 묶고 읽는 면 (동작 설명 · 컴포넌트 설명 · 범위 있는 조회 · 구독) 을 더한다.
2. **형식의 직교성** — 문서와 `DataOp` 의 저장 형식은 그대로다. 새로 생기는 것은 호출 사이를 오가는 형식 (동작 설명 · 조회 결과 · 요소 참조 · 통지) 이고 저장되지 않는다. 실행 결과는 ADR-357 의 실행 기록을 그대로 쓴다.
3. **선행 전제** — 거꾸로 볼 수 있는 자리는 하나다. 변경 묶음이 agent 계층에 있어야 한다면 이 ADR 이 base 이고 ADR-357 이 응용처럼 보인다. 그렇게 두지 않는다. 묶음의 규칙 (무엇을 모으고 언제 버리는가) 은 ADR-357 이 정하고, 이 ADR 은 그 함수가 놓이는 자리와 부르는 입구만 정한다. ADR-357 은 이 ADR 없이도 완결된다. ADR-357 의 「하지 않는 것」 (Builder 밖의 공개 API) 과도 부딪히지 않는다 — 이 ADR 도 Builder 밖으로는 열지 않는다. ADR-134 가 넘긴 외부 agent 통합과 ADR-346 은 그대로 남는다.
4. **판독** — 위 셋은 작성 시점에 답했다. 판독은 작성한 뒤 사용자가 요청할 때 한 번 한다.

**ADR-357 과 나눠 갖는 것**

| 항목                                              | 정하는 ADR | 이 ADR 이 하는 일                          |
| ------------------------------------------------- | ---------- | ------------------------------------------ |
| 명령의 실제 효과 분류                             | 357        | 읽어서 동작 설명과 허용 범위에 쓴다        |
| 변경 묶음 · 재시도 · 사용자의 편집 보호           | 357        | `act` 가 그대로 부른다                     |
| 삭제의 승인 · 명령의 대상 고정                    | 357        | `act` 가 그대로 부른다                     |
| 실행 기록 (바뀜 · 이미 그 상태 · 거절됨 · 실패 …) | 357        | 결과에 문서 판과 요소 목록을 더한다        |
| 짧은 이름 (`e1`)                                  | 357        | 요소 참조 위에 얹히는 대화의 별칭으로 둔다 |
| 도구 줄이기 (`describe_tools` · `call_tool`)      | 357        | 손대지 않는다. 도구가 부르는 대상만 바뀐다 |
| 동작 설명의 파생 · 지금 되는 동작                 | 358        | —                                          |
| 컴포넌트 설명 · 범위 있는 조회 · 요소 참조        | 358        | —                                          |
| 실행의 한 입구 · 요청 id · 기대하는 문서 판       | 358        | —                                          |
| 구독 · 변경 주체 · 호출자의 허용 범위             | 358        | —                                          |

## 2. 인벤토리

### 2.1 계약의 면과 지금의 구현

| 면          | 지금 있는 것                                                                                   | 빈칸                                                     |
| ----------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `snapshot`  | `AiReadHost.elements` · `selectedIds` · `currentPageId` — `B/catalogRuntime/aiHost.ts`         | 범위가 없다. 호출마다 모든 페이지를 채운다               |
| `query`     | `search_elements` · 데이터 읽기 도구 5 — `AI/tools/`                                           | 도구 형식뿐이다. 범위를 받지 않는다                      |
| `describe`  | `ManifestComponent` · `AiReadHost.fields` — `AI/compiler/manifest.ts` · `builderHost.ts`       | 자식 · slot · 함께 생기는 자식 · 데이터 연결 여부가 없다 |
| `actions`   | `listAgentCommands` · `hostPrecondition` · `planCatalogShortcut` — `AG/` · `B/catalogRuntime/` | 등록된 목록만 나간다. 요소와 데이터의 동작은 목록에 없다 |
| `act`       | 실행기 · `AiWriteHost` · 데이터 제안 — 세 길                                                   | 입구가 셋이다. 요청 id 와 기대하는 문서 판이 없다        |
| `subscribe` | `runtime.subscribeSteps` · `AiReadHost.subscribe` — `SH/runtime/controller.ts`                 | 주체와 범위가 없다. 놓친 구간을 받을 수 없다             |
| 호출자      | `AgentHost` 표기 · 개발용 진입점 — `B/stores/agentCommandLog.ts` · `AG/devAgentEntry.ts`       | 허용 범위가 없다                                         |
| 도구 정의   | `getToolDefinitions` · `listAgentCommands` — `AI/tools/definitions.ts`                         | 동작 설명과 따로 적혀 있다                               |

### 2.2 동작의 정본 여섯

| 정본                                    |  수 | 지금 형식이 있는 자리                       | 비고                                                     |
| --------------------------------------- | --: | ------------------------------------------- | -------------------------------------------------------- |
| `COMMAND_META` 의 허용된 단축키 명령    |  40 | `B/config/commandMeta.ts`                   | 「지금 됨」 은 `agentHost.ts` 의 `plan`                  |
| `DATA_COMMAND_META`                     |   4 | `B/config/dataCommandMeta.ts`               | 승인이 인자에 따라 갈리는 것이 있다 (`data.runEndpoint`) |
| `DESIGN_SYSTEM_COMMAND_META`            |   1 | `B/config/designSystemCommandMeta.ts`       |                                                          |
| `DELIVERY_COMMAND_META`                 |   1 | `B/config/deliveryCommandMeta.ts`           | 문서는 그대로이고 파일을 만든다                          |
| 요소 도구 계약 (`elementToolContracts`) |   3 | `AI/compiler/contracts.ts`                  | `create_element` · `update_element` · `delete_element`   |
| `DataOp` schema                         |  18 | `packages/shared/src/schemas/dataChange.ts` | literal 로 센 수다. `bind_element` 가 여기 있다          |

- 규칙 만들기 (`create_interaction_rule`) 는 입력 형식이 도구 정의에만 있다. Phase 1 에서 계약으로 옮겨 일곱째가 아니라 요소 도구 계약의 넷째로 둔다.
- 수는 Phase 0 이 다시 센다. 46 (40 + 4 + 1 + 1) 과 19 는 코드로 확인했고, `DataOp` 의 18 은 정규식으로 센 값이다.

### 2.3 도구 19개가 닿는 면

| 도구                                                                                                   | 면                          |
| ------------------------------------------------------------------------------------------------------ | --------------------------- |
| `get_editor_state` · `get_selection`                                                                   | `snapshot`                  |
| `search_elements`                                                                                      | `query`                     |
| `list_collections` · `get_collection` · `list_api_endpoints` · `get_api_endpoint` · `list_variables`   | `query` (데이터 · 변수)     |
| `explain_request_failure`                                                                              | `query` (요청 기록)         |
| `create_element` · `update_element` · `delete_element` · `create_interaction_rule` · `bind_collection` | `act` 의 동작 하나          |
| `batch_design`                                                                                         | `act` 의 동작 여럿          |
| `propose_data_change`                                                                                  | `act` 의 데이터 작업 여럿   |
| `create_table_from_description` · `understand_paste`                                                   | 도구가 작업을 만든 뒤 `act` |
| `run_command`                                                                                          | `act` 의 명령               |

### 2.4 쓰기와 읽기를 직접 부르는 곳

- 쓰기 (`getAiWriteHost()` · `executeAgentCommand(s)()` · `dispatchDataProposal()`) — 13개 파일: `AI/tools/` 의 `batchDesign` · `bindCollection` · `createElement` · `createInteractionRule` · `createTableFromDescription` · `deleteElement` · `proposeDataChange` · `runCommand` · `understandPaste` · `updateElement`, `AG/dataAgentCommands.ts` · `devAgentEntry.ts` · `executeAgentCommand.ts`.
- 읽기 (`getAiReadHost()` · `getAiToolReadModel()` · `readCompilerState()`) — 19개 파일.
- `workspace.ensureAllPages()` 의 호출자는 `aiHost.ts` 의 `projectElements` 하나다.

## 3. 계약의 모양 (제안)

이름과 필드는 Phase 0 뒤에 확정한다. 아래는 결정을 읽기 위한 뼈대다.

```ts
interface BuilderAgent {
  snapshot(request?: SnapshotRequest): AgentSnapshot;
  query(request: QueryRequest): QueryResult;
  describe(
    target: { type: string } | { ref: ElementRef },
  ): ComponentDescription;
  actions(target?: ActionTarget): readonly ActionAvailability[];
  act(request: ActRequest): Promise<ActResult>;
  subscribe(
    listener: (event: AgentChangeEvent) => void,
    scope?: Scope,
  ): () => void;
  changesSince(
    revision: number,
    scope?: Scope,
  ): ChangeSummary | { resync: true };
}

type Scope =
  "selection" | { subtree: ElementRef } | { page: string } | "project";

interface ElementRef {
  project: string;
  id: string; // 그려진 record 의 identity — 지금 AI 가 쓰는 id 와 같다
  kind: "element" | "origin" | "instance" | "instance-part";
}

interface ActionDescriptor {
  id: string; // 정본의 id 그대로 — "alignLeft" · "create_element" · "set_cell" …
  source:
    | "shortcut"
    | "data-command"
    | "design-system"
    | "delivery"
    | "element"
    | "data-op";
  input: JsonSchema;
  target: "selection" | "element" | "data" | "none";
  effect: Effect | ((args: unknown) => Effect); // ADR-357 의 분류
  approval: "never" | "always" | "by-args" | "deleting-existing";
  undo: "history" | "inverse" | "none";
  bundle: boolean; // 변경 묶음에 들어가는가
}

interface ActionAvailability {
  id: string;
  supported: boolean;
  available: boolean;
  reason?: string; // "not-applicable" · "selection-empty" …
  permitted: boolean;
}

interface ActRequest {
  requestId: string;
  expectedRevision?: number;
  breakpoint?: string;
  actions: readonly { id: string; args?: unknown; as?: string }[];
}

interface ActResult {
  requestId: string;
  records: readonly ExecutionRecord[]; // ADR-357 Phase 3 의 형식
  revision: number;
  created: readonly ElementRef[];
  updated: readonly ElementRef[];
  deleted: readonly ElementRef[];
  undoable: boolean;
  refused?: "not-permitted" | "revision-mismatch";
}

interface AgentChangeEvent {
  revision: number;
  changed: readonly ElementRef[];
  removed: readonly ElementRef[];
  pages: readonly string[]; // 원본이 바뀌어 영향을 받은 페이지
  origin:
    | { kind: "user" }
    | { kind: "agent"; caller: string; requestId: string }
    | { kind: "undo" }
    | { kind: "redo" };
}
```

- 읽기 (`snapshot` · `query` · `describe` · `actions`) 는 동기다. 모델 없이 처리하는 길 (`compileRequest`) 이 동기로 읽는다. 전송 수단을 붙이는 쪽이 비동기로 감싼다.
- 원본이 바뀌면 그 원본의 instance 를 모두 펼쳐 싣지 않는다. 원본의 참조와 영향을 받은 페이지 (`CatalogTransactionImpact.affectedPages`) 만 싣는다 — 통지 비용을 바뀐 id 수에 묶기 위해서다 (HC6).
- 호출자의 이름은 지금의 `AgentHost` 를 쓴다 (`ai-panel` · `chrome-mcp`). `mcp` 는 표기로만 남고 이 ADR 이 열지 않는다.

## 4. Phase

| Phase | 내용                                        | 선행                              | Gate |
| :---: | ------------------------------------------- | --------------------------------- | ---- |
|   0   | 대응표 · 변경 주체 확인 · 조회 비용 측정    | 없음                              | G0   |
|   1   | 동작 설명의 파생 · 컴포넌트 설명            | Phase 0                           | —    |
|   2   | 범위 있는 조회 · 요소 참조 · 지금 되는 동작 | Phase 1                           | G1   |
|   3   | 실행의 한 입구                              | Phase 2 · ADR-357 의 G1 · G3      | G2   |
|   4   | 구독 · 호출자의 허용 범위                   | Phase 3 (구독의 읽기만은 Phase 2) | G3   |
|   5   | 소비자 옮기기 · 도구 정의 내보내기          | Phase 3 · 4                       | G4   |
|   6   | 종결                                        | Phase 1 ~ 5                       | G5   |

Phase 0 ~ 2 는 ADR-357 과 나란히 할 수 있다. Phase 3 부터는 ADR-357 의 Phase 1 · 3 이 닫힌 뒤다.

### Phase 0 — 대응표와 확인 (제품 코드 변경 0)

- **대응표**: §2.2 의 정본마다 id 를 뽑아 동작 설명 한 줄에 대응시킨다. 형식 · 효과 · 승인 · 되돌리기 가운데 정본에 없는 칸을 센다. 도구 19개가 §2.3 처럼 나뉘는지 도구 정의로 확인한다.
- **변경 주체**: 단위 시험으로 확인한다. agent 계층이 `workspace.execute` 를 부르는 동안만 「지금 실행하는 호출자와 요청」 을 들고 있고, 같은 호출 안에서 도는 step 통지가 그것을 읽는다. `execute` 를 지나지 않은 step 은 되돌리기 또는 다시 하기이고, `historyDepth` 의 앞뒤로 둘을 가른다. 그 밖은 사람이다. 수정 → 되돌리기 → 다시 하기 → 사람의 편집 → 다른 호출자의 편집을 차례로 돌려 다섯이 구분되는지 본다. 공유 runtime 을 고치지 않고 되는지가 답이다.
- **조회 비용**: 선택 · 하위 · 페이지 · 프로젝트 범위를 흉내 낸 읽기를 재고 `ensureAllPages` 호출 수를 센다.
  - 문서: 성능 하니스의 합성 문서 (`--pages 22`) 는 규모만 본다. 분포는 사람이 만든 프로젝트 하나로 본다.
  - 불리한 경우: 깊은 중첩 안의 선택, instance 가 많은 페이지, 데이터에 연결된 표, 선택을 연달아 바꾸는 중의 조회.
  - 조건을 함께 적는다 — 기기 · dev 또는 prod 빌드 · 탭이 보이는 상태였는지.
- **직접 호출의 목록**: §2.4 를 다시 뽑아 정적 게이트의 시작 목록으로 삼는다.

### Phase 1 — 동작 설명과 컴포넌트 설명

- **동작 설명**: 정본 여섯에서 `ActionDescriptor` 를 만드는 함수를 `AG/` 에 둔다. 정본을 고치는 것은 둘뿐이다 — 규칙 만들기의 입력 형식을 계약으로 옮기는 것, ADR-357 이 더한 효과 분류를 읽는 것. ADR-357 의 효과 분류가 아직 없으면 `mutation` 과 `confirm` 에서 가장 위험한 쪽으로 정하고, ADR-357 Phase 1 뒤에 그 분류로 바꾼다.
- `listAgentCommands()` 는 이 함수의 결과에서 명령만 고른 것이 된다. 목록이 둘이 되지 않는다.
- **컴포넌트 설명**: `ManifestComponent` 를 넓힌다.
  - 필드: 지금처럼 `catalogCreationEditFields` (type) 와 `catalogEditContract` (요소).
  - 자식과 slot: binding 의 slot 선언과 그룹 항목 등록 (`GROUP_ITEM_TYPES` · `COLLECTION_FAMILIES`).
  - 함께 생기는 자식: 원본 template. ADR-357 결정 4 가 생성 결과로 돌려주는 것과 같은 출처다.
  - 데이터 연결: 연결을 받는 type 의 목록 (빠른 연결이 쓰는 것).
  - 원본 · instance: 요소 참조의 종류.
- 설명은 읽기만 한다. catalog 에 agent 를 위한 필드를 더하지 않는다.

### Phase 2 — 조회 · 요소 참조 · 지금 되는 동작

- **범위**: `projectElements` 를 범위를 받는 투영으로 바꾼다. 선택과 하위는 그 요소에서 내려가고, 페이지는 그 페이지의 행만, 프로젝트만 `ensureAllPages` 를 부른다.
- **값**: 뼈대 (참조 · type · 이름 · 부모) 와 값 (필드 · 스타일 · 채우기) 을 나눈다. 값은 요청한 요소에만 계산한다. `readCompilerState()` 가 현재 페이지의 모든 요소에 편집 계약을 계산하는 것을 고친다 — 모델 없이 처리하는 길은 선택한 요소와 type 목록만 있으면 된다.
- **캐시**: 지금처럼 문서 판과 root 에 묶는다. 범위마다 따로 든다.
- **요소 참조**: 지금의 id (record identity) 에 종류를 붙인다. 종류는 `positionOfRecord` 의 대상으로 정한다. 지워진 참조는 「없음」 으로 답하고 다른 요소로 풀지 않는다.
- **지금 되는 동작**: 대상을 받아 동작마다 등록됨 · 지금 됨 · 허용됨을 답한다.
  - 명령: `agentHost.ts` 의 `plan` 을 그대로 부른다. 실행하지 않는다.
  - 요소 동작: 편집 계약 (고칠 필드가 있는가) · 만들 자리 (`creationParentId`) · 삭제할 수 있는가 (page body 는 안 된다).
  - 데이터 동작: 데이터 명령의 `precondition`.
  - 대상을 주지 않으면 지금 선택이다. 동작 id 를 주면 그것만 판정한다.
- `snapshot` 에 `actions` 를 함께 실어 달라고 할 수 있다. 기본은 싣지 않는다.

### Phase 3 — 실행의 한 입구

선행: ADR-357 의 Phase 1 (변경 묶음 · 삭제의 승인 · 명령의 대상) 과 Phase 3 (실행 기록).

- `act` 를 `AG/` 에 둔다. ADR-357 이 만든 「요청 하나를 모아 반영하는 함수」 를 이리로 옮긴다. 인자와 결과의 모양은 바꾸지 않는다.
- 순서: 허용 범위 → 요청 id 의 중복 → 기대하는 문서 판 → 동작마다 설명을 찾아 입력을 검증 → 변경 묶음에 계획 (묶을 수 없는 쓰기는 ADR-357 의 규칙) → 승인 → 대조 → 반영 → 결과.
- **요청 id**: 호출자가 만든다. 계약 인스턴스가 최근 결과를 들고 있다가 같은 id 가 오면 그것을 돌려준다. 같은 id 에 다른 내용이면 오류다. 세션 메모리이고 상한을 둔다.
- **기대하는 문서 판**: 주면 지금 판과 같을 때만 계획한다. 다르면 「문서 판 불일치」 로 답하고 아무것도 하지 않는다. 주지 않으면 ADR-357 의 기준 값 대조만 지난다.
- **결과**: 반영한 명령의 `CatalogTransactionResult` 에서 만든 · 고친 · 지운 요소를 뽑아 참조로 바꾼다. 실행 기록은 ADR-357 의 것 그대로다.
- **정적 게이트**: `getAiWriteHost` · `executeAgentCommand` · `dispatchDataProposal` 을 `AG/` 밖에서 import 하면 실패한다. 시작 목록은 §2.4 이고 Phase 5 에서 0 으로 만든다.

### Phase 4 — 구독과 호출자의 허용 범위

- **구독**: workspace 하나에 step 통지 하나를 걸고 계약 인스턴스들에 나눠 준다. 통지마다 바뀐 id 를 참조로 바꾸고 (`recordsOfNode`) 범위 밖을 걸러 낸다. 범위 판정은 바뀐 id 에서 위로 올라가며 한다 — 범위 안의 요소를 모두 훑지 않는다.
- **놓친 구간**: 최근 step 의 요약을 상한까지 든다. `changesSince` 는 그 구간의 합을 주고, 넘으면 「다시 읽어라」 다.
- **주체**: Phase 0 에서 확인한 방법. 안 되면 `origin` 을 싣지 않는다.
- **끝**: 프로젝트를 닫거나 workspace 가 바뀌면 구독을 끊고 계약 인스턴스를 버린다. 대기 중인 승인은 ADR-357 의 규칙으로 취소된다.
- **허용 범위**: 호출자를 만들 때 정한다.

  | 호출자                       | 읽기 | 화면 | 문서 | 밖에서 읽기 | 밖을 바꾸기 |
  | ---------------------------- | :--: | :--: | :--: | :---------: | :---------: |
  | AI 패널 (`ai-panel`)         |  ○   |  ○   |  ○   |      ○      |      ○      |
  | 개발용 진입점 (`chrome-mcp`) |  ○   |  ○   |  ○   |      ○      |      ○      |
  | 그 밖 (기본)                 |  ○   |  —   |  —   |      —      |      —      |

  두 호출자는 지금 하는 일을 그대로 한다. 승인은 허용과 별개다 — 허용된 동작도 설명이 승인을 요구하면 묻는다. 승인 창이 없는 호출자의 승인 요청은 지금처럼 거절이다.

- 허용 밖의 호출은 승인을 묻지 않고 「허용 밖」 으로 답하고 실행 기록에 남긴다.
- 개발용 진입점은 지금처럼 `import.meta.env.DEV` 안에서만 건다.

### Phase 5 — 소비자 옮기기와 도구 정의 내보내기

- AI 도구를 §2.3 대로 옮긴다. 읽기 도구부터, 그다음 쓰기 도구. 도구의 이름 · 입력 · 결과의 모양은 그대로다.
- 모델 없이 처리하는 길 (`AI/compiler/runtime.ts`) 과 한 번에 끝나는 명령도 `act` 를 부른다.
- 개발용 진입점은 계약을 그대로 내고, 지금의 `list` · `run` · `runMany` · `log` 는 그 위에 얹어 남긴다 — 이것을 쓰는 하니스가 있다.
- `AiReadHost` · `AiWriteHost` · 명령 호스트는 계약의 안쪽 구현으로 남는다. 인터페이스를 없애지 않는다.
- **도구 정의 내보내기**: 동작 설명과 읽는 면 넷에서 이름 · 설명 · JSON Schema · 효과 힌트 (MCP 의 annotations 넷에 대응) 를 만드는 함수를 둔다. 힌트는 설명에서 파생하고 강제는 실행기가 한다. 전송 수단과 등록은 만들지 않는다.
- 옮긴 뒤 ADR-357 의 문항 전체를 다시 돌린다.

### Phase 6 — 종결

- §7 의 조건 전체, 구현자와 다른 에이전트의 Builder 확인.
- [제품 정의](../../PRODUCT.md) 의 이음매 「AI 경로끼리」 줄은 소유자에게 확인한 뒤 고친다.
- CHANGELOG 와 ADR 상태를 고친다.

## 5. 경우 표

임의의 문서를 바꾸는 입구가 새로 생기므로 구현 전에 아래를 무작위 시험 (`fast-check` · `*.property.test.ts`) 으로 만든다. Phase 2 는 I3 · I4 를, Phase 3 은 I1 · I2 · I5 · I6 · I7 을, Phase 4 는 I8 을 쓴다.

**유지돼야 할 것**

| #   | 불변식                                                                      |
| --- | --------------------------------------------------------------------------- |
| I1  | `act` 한 번 뒤 문서는 전부 반영됐거나 그대로다. history 는 하나 이하로 는다 |
| I2  | 결과의 만든 · 고친 · 지운 목록은 문서의 앞뒤 차이와 같다                    |
| I3  | 「안 됨」 인 동작을 실행하면 문서와 선택이 그대로다                         |
| I4  | 「지금 됨」 인 동작을 같은 상태에서 실행하면 조건 거절이 아니다             |
| I5  | 허용 밖의 호출은 문서 변경 0 · 승인 요청 0 이다                             |
| I6  | 같은 요청 id 는 한 번만 실행된다                                            |
| I7  | 되돌리기 한 번 뒤 문서는 `act` 전과 같다                                    |
| I8  | 구독이 받은 통지의 합은 문서의 앞뒤 차이와 같고 step 마다 한 번이다         |

**입력 축**

| 축          | 값                                                                                            |
| ----------- | --------------------------------------------------------------------------------------------- |
| 선택        | 없음 · 하나 · 여럿 · page body · instance · instance 안의 부품 · 원본 · 서로 다른 부모의 요소 |
| 동작        | 명령 40 · 요소 동작 4 · 데이터 명령 4 · 데이터 작업 · 디자인 시스템 · 납품                    |
| 동작의 수   | 하나 · 여럿 · 묶을 수 없는 쓰기가 섞임 · 같은 대상에 둘                                       |
| 문서        | 빈 페이지 · 깊은 중첩 · grid · 데이터에 연결된 표 · 여러 페이지 · 잠긴 Library                |
| 호출자      | 전부 허용 · 읽기만 · 문서까지 · 승인 창 없음                                                  |
| 사이의 사건 | 없음 · 선택 변경 · 대상 편집 · 무관한 편집 · 되돌리기 · 프로젝트 닫힘 · 다른 호출자의 `act`   |
| 요청        | 새 id · 같은 id 재전송 · 같은 id 에 다른 내용 · 기대하는 문서 판이 맞음 · 다름 · 없음         |
| breakpoint  | 기본 · 다른 것                                                                                |

## 6. 파일

| 자리                                                                                                          | Phase | 바뀌는 것                                        |
| ------------------------------------------------------------------------------------------------------------- | ----- | ------------------------------------------------ |
| `AG/` (새 파일 — 계약 · 동작 설명 · 호출자)                                                                   | 1 ~ 4 | 계약의 타입과 구현                               |
| `AG/executeAgentCommand.ts` · `agentCommandHost.ts` · `dataAgentCommands.ts` · `designSystemAgentCommands.ts` | 1 · 3 | 목록을 동작 설명에서 파생 · `act` 의 안쪽 구현   |
| `AI/compiler/contracts.ts` · `manifest.ts` · `builderHost.ts`                                                 | 1 · 2 | 규칙 만들기의 계약 · 컴포넌트 설명 · 선택만 읽기 |
| `AI/aiReadHost.ts` · `B/catalogRuntime/aiHost.ts`                                                             | 2     | 범위 있는 투영 · 요소 참조의 종류                |
| `B/catalogRuntime/agentHost.ts`                                                                               | 2     | 대상을 받는 계획 (실행하지 않음)                 |
| `AI/aiWriteHost.ts` · `AI/data/dataProposalDispatcher.ts`                                                     | 3     | `act` 만 부르게 한다                             |
| `B/stores/agentCommandLog.ts`                                                                                 | 3 · 4 | 요청 id · 「허용 밖」 기록                       |
| `AI/tools/*.ts` (19) · `AI/compiler/runtime.ts`                                                               | 5     | 계약을 부르는 변환                               |
| `AG/devAgentEntry.ts` · `B/main/CatalogBuilderCore.tsx`                                                       | 4 · 5 | 계약 인스턴스 만들기와 버리기 · 개발용 진입점    |
| `AI/tools/definitions.ts`                                                                                     | 5     | 동작 설명에서 도구 정의 만들기                   |
| 정적 게이트 시험 (새 파일)                                                                                    | 1 · 3 | 정본 id 의 빠짐 · 직접 import                    |

`packages/shared` 는 고치지 않는 것이 목표다. Phase 0 에서 변경 주체를 agent 계층만으로 붙일 수 없다고 나오면 그때의 대체안 (주체 없는 구독) 을 쓴다 — 공유 runtime 에 주체를 넣는 것은 이 ADR 의 범위가 아니다.

## 7. 시험과 판정

- **G0**: 대응표는 문서로 남긴다 (이 파일 §2 를 고친다). 변경 주체는 단위 시험의 통과로, 조회 비용은 조건과 함께 적은 수치로 답한다. 상한을 미리 정하지 않는다 — 수치를 보고 기본 범위를 정한다.
- **G1 · 지금 되는 동작**: 판정의 기준은 판정 함수가 아니라 실행 결과다. 「지금 됨」 이면 실행한 뒤의 상태가 조건 거절이 아니어야 하고, 「안 됨」 이면 실행한 뒤 문서의 판과 선택이 그대로여야 한다. 실행하지 않고 판정끼리 견주면 같은 함수를 두 번 부른 것이라 뜻이 없다.
- **G1 · 컴포넌트 설명**: 만들 수 있는 type 마다 설명한 필드에 허용 값 하나를 넣어 만들고 고친다. 설명에 없는 필드 이름 하나를 넣어 거절되는지 본다. 설명이 함께 생긴다고 한 자식이 생성 결과에 있는지 본다.
- **G2**: ADR-357 의 G1 · G3 회귀 표를 `act` 로 다시 돌린다. 시험을 새로 쓰지 않고 입구만 바꾼다.
- **G3 · 통지 비용**: 같은 편집을 요소 500개와 5,000개 문서에서 하고 통지 한 번이 읽은 요소 수를 센다. 시간이 아니라 수로 판정한다.
- **G4**: ADR-357 Phase 5 의 문항과 횟수를 그대로 쓴다. 기준선은 옮기기 직전에 다시 잰다.
- 실제 Builder 확인은 Phase 2 · 3 · 5 의 끝에 한 번씩 한다 — 개발용 진입점으로 조회 · 지금 되는 동작 · 실행 · 통지를 차례로 부르고 Canvas 와 Preview 가 같이 바뀌는지 본다.
