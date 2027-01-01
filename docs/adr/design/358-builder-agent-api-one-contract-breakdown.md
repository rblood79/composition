# ADR-358 구현 breakdown — Builder Agent API 한 벌

> 본문: [ADR-358](../358-builder-agent-api-one-contract.md). 코드 위치는 `21a8b3c661` (2027-01-01) 기준이다. `AG/` = `apps/builder/src/services/agent/`, `AI/` = `apps/builder/src/services/ai/`, `B/` = `apps/builder/src/builder/`, `SH/` = `packages/shared/src/catalog/`.

## 1. 관련 ADR 과의 경계

새 ADR 로 만드는 것은 사용자의 이번 요청이 정했다 (2027-01-01 — 「Builder Agent API 통합 ADR 작성해」). 네 질문의 답은 이렇다.

1. **base / 응용** — ADR-248 (문서 명령) · 196 (명령 실행과 승인) · 202 (명령 해석) · 213 (데이터 제안) · 134 (도구와 제공업체) 가 base 다. ADR-357 은 쓰는 면의 base 다 — 변경 묶음 · 승인 · 대상 고정 · 완료 판정 · 효과 분류를 정한다. 이 ADR 은 그 위의 응용이다. 계약 한 벌로 묶고 읽는 면 (동작 설명 · 컴포넌트 설명 · 범위 있는 조회 · 구독) 을 더한다.
2. **형식의 직교성** — 문서와 `DataOp` 의 저장 형식은 그대로다. 새로 생기는 것은 호출 사이를 오가는 형식 (동작 설명 · 조회 결과 · 요소 참조 · 통지) 이고 저장되지 않는다. 실행 결과는 ADR-357 의 실행 기록을 그대로 쓴다.
3. **선행 전제** — 거꾸로 볼 수 있는 자리는 하나다. 변경 묶음이 agent 계층에 있어야 한다면 이 ADR 이 base 이고 ADR-357 이 응용처럼 보인다. 그렇게 두지 않는다. 묶음의 규칙 (무엇을 모으고 언제 버리는가) 은 ADR-357 이 정하고, 이 ADR 은 그 함수가 놓이는 자리와 부르는 입구만 정한다. ADR-357 은 이 ADR 없이도 완결된다. ADR-357 의 「하지 않는 것」 (Builder 밖의 공개 API) 과도 부딪히지 않는다 — 이 ADR 도 Builder 밖으로는 열지 않는다. ADR-134 가 넘긴 외부 agent 통합과 ADR-346 은 그대로 남는다.
4. **판독** — 위 셋은 작성 시점에 답했다. [검토 기록](../reviews/358.md) Round 1 의 열아홉 건과 Round 2의 일곱 건, Round 3의 다섯 건을 이 판에 반영했다. 리뷰의 반례는 §5 와 §7 에 고정하고 구현 단계에서 다시 시험한다.

**ADR-357 과 나눠 갖는 것**

| 항목                                                                          | 정하는 ADR | 이 ADR 이 하는 일                                        |
| ----------------------------------------------------------------------------- | ---------- | -------------------------------------------------------- |
| 명령의 실제 효과 분류                                                         | 357        | 읽어서 필요한 권한의 집합에 쓴다. 클립보드 권한을 더한다 |
| 변경 묶음 · 재시도 · 사용자의 편집 보호                                       | 357        | 요청이 그대로 부른다                                     |
| 삭제의 승인 · 명령의 대상 고정 (선택 · 요소 · 이력 항목 · 데이터 명령의 정의) | 357        | 요청이 그대로 부른다. 붙여 넣기의 내용과 자리를 더한다   |
| 실행·되돌리기·다시 하기의 게시 및 오류 판정                                   | 357        | 결과와 번호별 보관에 그대로 쓴다                         |
| 붙여넣기 원문 분리와 비공개 입력 수명                                         | 357        | 발급된 식별자만 번호 대조에 더한다                       |
| 실행 기록 (바뀜 · 이미 그 상태 · 거절됨 · 실패 · 화면만 · 되돌림)             | 357        | 결과에 문서 판과 요소 목록을 더한다                      |
| 짧은 이름 (`e1`)                                                              | 357        | 요소 참조 위에 얹히는 대화의 별칭으로 둔다               |
| 도구 줄이기 (`describe_tools` · `call_tool`)                                  | 357        | 손대지 않는다. 도구가 부르는 대상만 바뀐다               |
| 동작 설명의 파생 · 지금 되는 동작                                             | 358        | —                                                        |
| 컴포넌트 설명 · 범위 있는 조회 · 요소 참조                                    | 358        | —                                                        |
| 요청 (열기 · 계획 · 확정) · 요청 번호 · 기대하는 문서 판                      | 358        | —                                                        |
| 구독 · 변경 주체 · 호출자의 허용 범위                                         | 358        | —                                                        |

공통 실행 규칙은 [ADR-357 상세 설계 Phase 1·2](357-ai-panel-tool-contract-execution-honesty-breakdown.md#phase-1--실행-계약)에서 정한다. 이력 명령의 대상과 반영 확인, 붙여넣기 원문 분리도 ADR-357만 구현한 시점부터 적용한다.

## 2. 인벤토리

### 2.1 계약의 면과 지금의 구현

| 면          | 지금 있는 것                                                                                   | 빈칸                                                                          |
| ----------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `snapshot`  | `AiReadHost.elements` · `selectedIds` · `currentPageId` — `B/catalogRuntime/aiHost.ts`         | 범위가 없다. 호출마다 모든 페이지를 채운다                                    |
| `query`     | `search_elements` · 데이터 읽기 도구 5 — `AI/tools/`                                           | 도구 형식뿐이다. 범위를 받지 않는다                                           |
| `describe`  | `ManifestComponent` · `AiReadHost.fields` — `AI/compiler/manifest.ts` · `builderHost.ts`       | 자식 · slot · 함께 생기는 자식이 없다. 연결 전용 필드가 일반 필드와 섞여 있다 |
| `actions`   | `listAgentCommands` · `hostPrecondition` · `planCatalogShortcut` — `AG/` · `B/catalogRuntime/` | 등록된 목록만 나간다. 요소와 데이터의 동작은 목록에 없다. 인자를 받지 않는다  |
| 요청        | 실행기 · `AiWriteHost` · 데이터 제안 — 세 길                                                   | 입구가 셋이다. 요청의 시작과 끝이 없다                                        |
| `subscribe` | `runtime.subscribeSteps` · `AiReadHost.subscribe` — `SH/runtime/controller.ts`                 | 주체와 범위가 없다. 옮김과 지움의 이전 참조가 없다                            |
| 호출자      | `AgentHost` 표기 · 개발용 진입점 — `B/stores/agentCommandLog.ts` · `AG/devAgentEntry.ts`       | 허용 범위가 없다                                                              |
| 도구 정의   | `getToolDefinitions` · `listAgentCommands` — `AI/tools/definitions.ts`                         | 동작 설명과 따로 적혀 있다                                                    |

### 2.2 동작의 정본 여섯

| 정본                                    |  수 | 지금 형식이 있는 자리                       | 비고                                                                                                    |
| --------------------------------------- | --: | ------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `COMMAND_META` 의 허용된 단축키 명령    |  40 | `B/config/commandMeta.ts`                   | 「지금 됨」 은 `agentHost.ts` 의 `plan`. 클립보드를 쓰는 명령이 있다                                    |
| `DATA_COMMAND_META`                     |   4 | `B/config/dataCommandMeta.ts`               | 조건과 승인이 인자에 따라 갈린다 (`data.importPaste` · `data.runEndpoint`)                              |
| `DESIGN_SYSTEM_COMMAND_META`            |   1 | `B/config/designSystemCommandMeta.ts`       |                                                                                                         |
| `DELIVERY_COMMAND_META`                 |   1 | `B/config/deliveryCommandMeta.ts`           | 문서는 그대로이고 파일을 만든다                                                                         |
| 요소 도구 계약 (`elementToolContracts`) |   3 | `AI/compiler/contracts.ts`                  | `create_element` · `update_element` · `delete_element`                                                  |
| `DataOp` schema 가운데 모델에게 여는 것 |  10 | `packages/shared/src/schemas/dataChange.ts` | 전체 18 에서 사람 전용 8 (`HUMAN_ONLY_DATA_OPS`) 을 뺀다. 내부 필드 (`INTERNAL_DATA_OP_FIELDS`) 도 뺀다 |

- 규칙 만들기 (`create_interaction_rule`) 는 입력 형식이 도구 정의에만 있다. Phase 1 에서 계약으로 옮겨 요소 도구 계약의 넷째로 둔다.
- 데이터 작업의 정본은 dispatcher 가 실제로 받는 것이다 — `modelFacingDataChangeJsonSchema` 와 `ProposalOpsSchema`. 사람 전용 여덟 (`delete_collection` · `remove_field` · `remove_rows` · `replace_rows` · `delete_endpoint` · `delete_api_server` · `define_variable` · `set_execution_policy`) 은 대응표에 「사람 전용」 으로 남기고 목록에 싣지 않는다.
- 수는 Phase 0 이 다시 센다. 46 (40 + 4 + 1 + 1) 과 19 는 코드로 확인했고, 18 · 8 · 10 은 리뷰가 실제 schema 를 만들어 센 값이다.

### 2.3 도구 19개가 닿는 면

| 도구                                                                                                 | 면                                                                                            |
| ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `get_editor_state` · `get_selection`                                                                 | `snapshot`                                                                                    |
| `search_elements`                                                                                    | `query`                                                                                       |
| `list_collections` · `get_collection` · `list_api_endpoints` · `get_api_endpoint` · `list_variables` | `query` (데이터 · 변수)                                                                       |
| `explain_request_failure`                                                                            | `query` (요청 기록)                                                                           |
| `create_element` · `update_element` · `delete_element` · `create_interaction_rule`                   | 요청의 동작 하나                                                                              |
| `bind_collection`                                                                                    | 요청의 데이터 작업 — 있는 데이터면 연결 하나, `source: "static"` 이면 데이터 만들기와 연결 둘 |
| `batch_design`                                                                                       | 요청의 동작 여럿                                                                              |
| `propose_data_change`                                                                                | 요청의 데이터 작업 여럿                                                                       |
| `create_table_from_description`                                                                      | 도구가 작업을 만든 뒤 요청에 싣는다                                                           |
| `understand_paste`                                                                                   | 비공개 입력에서 제안과 승인 뒤 준비를 만들어 요청에 싣는다                                    |
| `run_command`                                                                                        | 요청의 명령. `data.importPaste`도 같은 비공개 입력 처리를 거친다                              |

### 2.4 쓰기와 읽기를 직접 부르는 곳

- 쓰기 (`getAiWriteHost()` · `executeAgentCommand(s)()` · `dispatchDataProposal()`) — 13개 파일: `AI/tools/` 의 `batchDesign` · `bindCollection` · `createElement` · `createInteractionRule` · `createTableFromDescription` · `deleteElement` · `proposeDataChange` · `runCommand` · `understandPaste` · `updateElement`, `AG/dataAgentCommands.ts` · `devAgentEntry.ts` · `executeAgentCommand.ts`.
- 읽기 (`getAiReadHost()` · `getAiToolReadModel()` · `readCompilerState()`) — 19개 파일.
- `workspace.ensureAllPages()` 의 호출자는 `aiHost.ts` 의 `projectElements` 하나다. 다만 `workspace.recordsOfNode()` 도 그 노드의 페이지를 채운다 — 규칙의 소유자를 푸는 `aiHost.ts` 의 `interactionRules` 가 이것을 부른다.

### 2.5 설계를 정한 코드의 사실

Round 1~3에서 확인한 현행 코드의 동작이다. 제안한 계약을 모사한 결과와 구분한 실험 기록은 [검토 기록](../reviews/358.md)에 있다.

| #   | 사실                                                                                                                                                                                        | 자리                                                                                                                            | 닿는 결정 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------- |
| C1  | 모델과 주고받는 순환은 도구를 부를 때마다 바로 실행한다. 계획 실행의 단계와 수리도 같다                                                                                                     | `AI/AgentService.ts` · `AI/agents/orchestrator.ts` · `AI/tools/index.ts`                                                        | 1 · 10    |
| C2  | `data.runEndpoint` 의 실행은 승인 뒤 endpoint 의 id 만 넘기고, 저장소가 그때의 정의로 전송한다                                                                                              | `AG/dataAgentCommands.ts` · `B/stores/utils/dataActions.ts`                                                                     | 7         |
| C3  | `execute` 에 문서 판을 주면 다시 계획하지 않고 `REVISION_CONFLICT` 를 던진다. 주지 않으면 한 번 다시 계획한다                                                                               | `SH/runtime/compositionRoot.ts` · `B/catalogRuntime/workspace.ts`                                                               | 7         |
| C4  | 실행기에는 진행 중인 요청의 표시가 없다                                                                                                                                                     | `AG/executeAgentCommand.ts`                                                                                                     | 7         |
| C5  | 붙여 넣은 인증 값은 작업과 따로 나오고 승인 뒤의 준비 함수로 저장된다. 정적 행의 연결은 데이터 만들기와 연결 두 작업이다. 저장소는 연결 대상 요소가 있는지 먼저 본다                        | `AI/data/pasteProposal.ts` · `AI/tools/understandPaste.ts` · `AI/tools/bindCollection.ts` · `B/stores/utils/dataChange.ts`      | 7         |
| C6  | `cut` 은 문서를 지우고 시스템 클립보드에도 쓴다. `paste` 의 계획은 클립보드를 비동기로 읽고 그 Promise 를 버린다 — 실행기는 붙여 넣기 전에 `ok` 를 돌려준다                                 | `B/catalogRuntime/shortcuts.ts` · `clipboardText.ts` · `AG/executeAgentCommand.ts`                                              | 2 · 7 · 9 |
| C7  | 구독자의 오류는 반영 뒤에 `CatalogSubscriberError` 로 던져진다 (결과를 담고 있다). 반영이 취소된 것은 `CatalogStepAbortedError` 다. 쓰기 호스트는 둘 다 실패로 돌려준다                     | `SH/runtime/controller.ts` · `B/catalogRuntime/aiHost.ts` 의 `failure`                                                          | 7 · 8     |
| C8  | 요소의 identity 는 지나온 자리의 경로와 노드 id 다. 옮기면 바뀐다. `changedIds` 는 문서 entry 이고 옮긴 요소가 아니라 두 부모가 든다. 통지가 올 때 지워진 요소의 record 와 선택은 이미 없다 | `SH/runtime/compositionRoot.ts` 의 `identity` · `SH/transactions/transaction.ts` · `B/catalogRuntime/session.ts` 의 `reconcile` | 6 · 8     |
| C9  | 만들기와 수정의 검증은 부모와 대상이 문맥의 요소 목록에 있는지 본다                                                                                                                         | `AI/compiler/manifest.ts` · `toolValidation.ts` · `builderHost.ts`                                                              | 5         |
| C10 | 데이터 명령의 조건과 승인은 인자에 따라 갈린다. page body 만 선택한 `delete` 는 거절 안내만 하는 함수가 계획으로 잡혀 승인을 묻고 `ok` 를 돌려준다                                          | `B/config/dataCommandMeta.ts` · `B/catalogRuntime/agentHost.ts` · `shortcuts.ts` 의 `refusedPlan`                               | 3         |
| C11 | 만들 때의 필드 목록은 연결 종류의 필드를 받는지와 무관하게 싣는다. `Table.dataBinding` 은 목록에 있지만 만들기 검증이 거절한다. 자식을 넣을 수 있는지는 조상에 따라 갈린다                  | `B/catalogRuntime/creationContract.ts` · `editContract.ts` · `SH/nesting/nestingRules.ts`                                       | 4         |
| C12 | 행과 변수의 갱신은 문서 step 없이 값을 바꾼다. 지금의 요소 캐시는 문서 판과 root 에만 묶여 있어 낡은 값을 준다                                                                              | `B/catalogRuntime/workspace.ts` 의 `refreshRows` · `refreshState` · `aiHost.ts`                                                 | 5         |
| C13 | 되돌린 뒤의 다시 하기와 새 편집은 history 깊이의 변화가 같다. `subscribeExecute` 는 step 통지 뒤에 불린다. 되돌리기와 다시 하기는 workspace 의 `undo` · `redo` 를 지난다                    | `SH/runtime/controller.ts` · `B/catalogRuntime/workspace.ts`                                                                    | 8         |
| C14 | `data.importPaste`의 조건 거절은 인증 값을 분리하기 전에 `finishDenied`가 인자를 기록한다. 모델 호출 인자도 도구 실행 전에 대화에 들어간다                                                  | `AG/executeAgentCommand.ts` · `AG/dataAgentCommands.ts` · `AI/AgentService.ts`                                                  | 7         |
| C15 | `historyIndex()`는 깊이다. 이력 조회는 항목마다 새 객체에 기존 `forward`·`inverse` 배열을 담아 준다. 단축키의 삭제는 예외를 `onError`로 보내고, 이력 명령의 계획은 이동 ID를 주지 않는다    | `B/catalogRuntime/agentHost.ts` · `shortcuts.ts` · `SH/runtime/controller.ts`                                                   | 7 · 8     |

C6 · C7 · C10 · C12 · C14 는 지금도 나는 결함이다. 이 ADR 이 고치기 전의 재현은 `.agent/memory/ai-agent-approval-paths.md` 에 적었다.

## 3. 계약의 모양 (제안)

이름과 필드는 Phase 0 뒤에 확정한다. 아래는 결정을 읽기 위한 뼈대다.

```ts
interface BuilderAgent {
  snapshot(request?: SnapshotRequest): AgentSnapshot;
  query(request: QueryRequest): QueryResult;
  describe(
    target: { type: string } | { ref: ElementRef },
  ): ComponentDescription;
  actions(target?: ActionTarget, args?: unknown): readonly ActionAvailability[];
  subscribe(
    listener: (event: AgentChangeEvent) => void,
    scope?: Scope,
  ): () => void;
  changesSince(revision: number, scope?: Scope): Invalidated | { resync: true };

  /** 요청을 연다 — ADR-357 의 변경 묶음 하나. 쓰인 적 있는 번호는 거절한다. */
  begin(request: {
    seq: number;
    expectedRevision?: number;
    breakpoint?: string;
  }): AgentRequest | { refused: "seq-used" | "expired" };
  /** 열기 · 계획 · 확정을 한 번에. 같은 번호 · 같은 내용이면 같은 결과를 함께 기다린다. */
  act(request: ActRequest): Promise<ActResult>;
  /** 쓰인 번호의 결과 — 진행 중이면 끝을 기다린다. 계획에는 닿지 못한다. */
  resultOf(
    seq: number,
  ): Promise<ActResult> | { refused: "expired" | "unknown" };
}

interface AgentRequest {
  /** 비공개 입력을 분리한 뒤 임시 문서에 계획한다. 결과는 「계획됨, 아직 반영 전」 이고 임시 참조를 준다. */
  plan(action: AgentAction): Promise<PlannedResult>;
  /** 열린 요청의 임시 문서를 읽는다. */
  snapshot(request?: SnapshotRequest): AgentSnapshot;
  /** 승인 뒤의 비공개 준비를 이 요청에 맡긴다 (인증 값). 돌려준 함수가 취소다. */
  attachPreparation(prepare: () => Promise<() => Promise<void>>): void;
  /** 한 번만. 승인 → 대조 → 준비 → 대조 → 반영. */
  commit(): Promise<ActResult>;
  discard(reason: string): ActResult;
}

type Scope =
  "selection" | { subtree: ElementRef } | { page: string } | "project";

interface ElementRef {
  project: string;
  id: string; // 그려진 record 의 identity — 자리의 경로라 옮기면 바뀐다
  kind: "element" | "origin" | "instance" | "instance-part";
}

type Permission =
  | "read"
  | "view"
  | "document"
  | "external-read"
  | "external-write"
  | "clipboard-read"
  | "clipboard-write";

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
  target: "selection" | "history" | "element" | "data" | "clipboard" | "none";
  requires: readonly Permission[] | ((args: unknown) => readonly Permission[]);
  approval: "never" | "always" | "by-args" | "deleting-existing";
  undo: "history" | "inverse" | "none";
  bundle: boolean; // 변경 묶음에 들어가는가
}

interface ActionAvailability {
  id: string;
  supported: boolean;
  available: "yes" | "no" | "needs-input";
  reason?: string; // "not-applicable" · "body-locked" · "name-required" …
  permitted: boolean;
}

interface AgentAction {
  id: string;
  args?: unknown; // 원문을 분리한 공개 인자
  as?: string;
  privateInput?: PrivateInput;
}

interface ActRequest {
  seq: number; // 호출자가 올려 가는 수
  expectedRevision?: number;
  breakpoint?: string;
  actions: readonly AgentAction[];
  /** 승인 뒤의 비공개 준비. id 는 제안마다 새로 붙이는 불투명한 값이고 원문에서 만들지 않는다. */
  preparations?: readonly {
    id: string;
    prepare: () => Promise<() => Promise<void>>;
  }[];
}

/** 입력 어댑터가 발급한 읽기 전용 핸들. 실제 소유 여부는 실행자가 확인한다. */
interface PrivateInput {
  readonly id: string;
}

interface ActResult {
  seq: number;
  committed: boolean; // 자기 문서 step이 게시됐는가. 이력만 이동한 경우는 false
  records: readonly ExecutionRecord[]; // ADR-357 Phase 3 의 형식
  revision: number;
  created: readonly ElementRef[];
  updated: readonly ElementRef[];
  moved: readonly { from: ElementRef; to: ElementRef }[];
  deleted: readonly ElementRef[]; // 반영 앞의 참조
  undoable: boolean;
  refused?:
    | "not-permitted"
    | "revision-mismatch"
    | "expired"
    | "seq-conflict"
    | "target-changed";
  deliveryErrors?: readonly string[]; // 게시 또는 이력 이동 뒤 발생한 전달 오류의 공개 코드
}

type AgentChangeEvent =
  | {
      revision: number;
      changed: readonly ElementRef[];
      moved: readonly { from: ElementRef; to: ElementRef }[];
      removed: readonly ElementRef[];
      pages: readonly string[]; // 원본이 바뀌어 영향을 받은 페이지
      origin:
        | { kind: "user" }
        | { kind: "agent"; caller: string; seq: number }
        | { kind: "undo" }
        | { kind: "redo" }
        | { kind: "system"; reason: "component-page" }; // 내부 동기화 — Library 의 잠금 전환은 사람의 동작이다
    }
  | { revision: number; resync: Scope; origin: AgentChangeEvent["origin"] };
```

- §3의 쓰기 형식은 입력 분리 뒤의 내부 형식이다. 외부 도구 형식은 유지한다. `actions`·`plan`·`act`가 원래 인자를 직접 받는 경우도 같은 입구에서 분리한다. 이미 분리한 호출은 실행자에게 맡긴 핸들을 그대로 넘긴다. 도구 JSON에 핸들을 노출하거나 호출자가 지어낸 ID를 신뢰하지 않는다.
- 읽기 (`snapshot` · `query` · `describe` · `actions`) 는 동기다. 모델 없이 처리하는 길 (`compileRequest`) 이 동기로 읽는다. 전송 수단을 붙이는 쪽이 비동기로 감싼다.
- 원본이 바뀌면 그 원본의 instance 를 모두 펼쳐 싣지 않는다. 원본의 참조와 영향을 받은 페이지 (`CatalogTransactionImpact.affectedPages`) 만 싣는다 — 통지 비용을 바뀐 id 수에 묶기 위해서다 (HC6).
- 호출자의 이름은 지금의 `AgentHost` 를 쓴다 (`ai-panel` · `chrome-mcp`). `mcp` 는 표기로만 남고 이 ADR 이 열지 않는다.

## 4. Phase

| Phase | 내용                                                                  | 선행                              | Gate |
| :---: | --------------------------------------------------------------------- | --------------------------------- | ---- |
|   0   | 대응표 · 변경 주체 확인 · 조회 비용 측정                              | 없음                              | G0   |
|   1   | 동작 설명의 파생 · 컴포넌트 설명                                      | Phase 0                           | —    |
|   2   | 범위 있는 조회 · 요소 참조 · 지금 되는 동작 · 개발용 진입점의 읽는 면 | Phase 1                           | G1   |
|   3   | 요청 — 쓰는 입구 하나                                                 | Phase 2 · ADR-357 의 G1 · G2 · G3 | G2   |
|   4   | 구독 · 호출자의 허용 범위                                             | Phase 3                           | G3   |
|   5   | 남은 소비자 옮기기 · 도구 정의 내보내기                               | Phase 3 · 4                       | G4   |
|   6   | 종결                                                                  | Phase 1 ~ 5                       | G5   |

Phase 0 ~ 2 는 ADR-357 과 나란히 할 수 있다. Phase 3 부터는 ADR-357 의 Phase 1 · 2 · 3 이 닫힌 뒤다 — 데이터 제안의 준비 · 취소와 새 표의 연결이 ADR-357 의 Phase 2 (G2) 에서 정해지기 때문이다.

### Phase 0 — 대응표와 확인 (제품 코드 변경 0)

- **대응표**: §2.2 의 정본마다 id 를 뽑아 동작 설명 한 줄에 대응시킨다. 형식 · 필요한 권한 · 승인 · 되돌리기 가운데 정본에 없는 칸을 센다. 클립보드를 읽거나 쓰는 명령을 코드로 찾아 목록으로 만든다 (`copy` · `cut` · `paste` 와 스타일 · 속성의 복사와 붙여 넣기). 데이터 작업은 dispatcher 가 받는 것과 거절하는 것을 나눠 적는다. 도구 19개가 §2.3 처럼 나뉘는지 도구 정의로 확인한다.
- **변경 주체**: 호스트 설치 뒤 Builder에서 step을 내는 자리는 다섯이다 — workspace 의 `execute` · `undo` · `redo`, Library 의 잠금 전환 (`setLibraryUnlocked` 의 `root.execute`), 컴포넌트 페이지의 만들기와 동기화 (`runtime.load`). 다섯 자리가 runtime 을 부르기 앞에 종류를 표시하고, 같은 호출 안에서 도는 step 통지가 그것을 읽는다. 사람의 편집·잠금 전환은 `user`, agent 편집은 `agent`, 이력 이동은 `undo`·`redo`, 내부 동기화는 `system`이다. agent가 시작한 이력 이동도 내부에서 호출자와 요청 번호를 연결해 결과를 찾는다. 표시가 없는 step 은 없어야 한다. 단위 시험으로 가른다 — 실행 · 되돌리기 · 다시 하기 · 되돌린 뒤의 새 편집 · 다른 호출자의 실행 · Library 열기 · 잠금 풀기와 다시 잠그기. history 의 깊이와 `subscribeExecute` 의 순서에는 기대지 않는다 (C13). Builder 에서 `root.execute` · `runtime.load` · `runtime.dispatch` 를 부르는 자리가 이 다섯뿐인지 정적 시험이 센다 (지금 `workspace.ts` 의 세 곳과 `undo` · `redo`). 생성자의 `root.executeOnLoad(lockOrigins())`는 잠금 해제 상태로 저장한 프로젝트를 다시 열 때 호스트 설치 전에 일어난다. 이 step 뒤의 판을 구독 시작점으로 삼는다.
- **조회 비용**: 선택 · 하위 · 페이지 · 프로젝트 범위를 흉내 낸 읽기와 지금의 경로 (`projectElements` · `readCompilerState`) 를 같은 입력으로 잰다. `ensureAllPages` 호출 수와 다른 페이지의 record 증가를 함께 센다.
  - 문서: 성능 하니스의 합성 문서 (`--pages 22`) 는 규모만 본다. 분포는 사람이 만든 프로젝트 하나로 본다.
  - 불리한 경우: 깊은 중첩 안의 선택, instance 가 많은 페이지, 데이터에 연결된 표, 선택을 연달아 바꾸는 중의 조회, 단계 로드가 끝나지 않은 페이지에 규칙이나 변수의 소유자가 있는 경우.
  - 조건을 함께 적는다 — 기기 · DPR · dev 또는 prod 빌드 · 탭이 보이는 상태였는지 · 처음 힙인지 · 캐시가 찼는지. 시간은 참고값이고 판정은 수 (호출 · record) 로 한다. 속도가 얼마나 주는지는 이 대조 전에는 말하지 않는다.
- **직접 호출의 목록**: §2.4 를 호출 자리 단위로 다시 뽑아 정적 게이트의 시작 목록으로 삼는다. 복수형 실행기 (`executeAgentCommands`) 와 개발용 진입점을 포함한다.

### Phase 1 — 동작 설명과 컴포넌트 설명

- **동작 설명**: 정본 여섯에서 `ActionDescriptor` 를 만드는 함수를 `AG/` 에 둔다. 정본을 고치는 것은 셋이다 — 규칙 만들기의 입력 형식을 계약으로 옮기는 것, 클립보드를 쓰는 명령에 그 권한을 적는 것 (`COMMAND_META`), ADR-357 이 더한 효과 분류를 읽는 것. ADR-357 의 효과 분류가 아직 없으면 `mutation` 과 `confirm` 에서 가장 위험한 쪽으로 정하고, ADR-357 Phase 1 뒤에 그 분류로 바꾼다.
- **필요한 권한**: 효과 하나를 권한의 집합으로 옮긴다. `cut` 은 문서와 클립보드 쓰기, `paste` 는 문서와 클립보드 읽기, `copy` 는 클립보드 쓰기다. 인자에 따라 갈리는 것 (`data.runEndpoint` — GET 은 밖에서 읽기, 그 밖은 밖을 바꾸기) 은 함수로 둔다. 클립보드를 쓰는 명령이 모두 권한을 적었는지 Phase 0 의 목록으로 정적 시험이 본다.
- **데이터 작업**: 목록은 `modelFacingDataChangeJsonSchema` 에서 만든다. 목록의 작업이 모두 `ProposalOpsSchema` 를 통과하는지 시험한다.
- `listAgentCommands()` 는 이 함수의 결과에서 명령만 고른 것이 된다. 목록이 둘이 되지 않는다.
- **컴포넌트 설명**: `ManifestComponent` 를 넓힌다.
  - 필드: 지금처럼 `catalogCreationEditFields` (type) 와 `catalogEditContract` (요소). 연결 종류의 필드는 「연결 전용」 으로 따로 싣고 일반 필드의 목록에서 뺀다 — 만들기와 수정이 받는 것과 설명이 같아진다 (C11).
  - 자식과 slot: binding 의 slot 선언과 그룹 항목 등록 (`GROUP_ITEM_TYPES` · `COLLECTION_FAMILIES`).
  - 구조 제약: type 이 갖는 중첩 규칙 (`nestingRules`) 을 그대로 싣는다. 「이 자리에 넣을 수 있는가」 는 설명이 답하지 않는다 — Phase 2 의 `actions` 가 답한다.
  - 함께 생기는 자식: 원본 template. ADR-357 결정 4 가 생성 결과로 돌려주는 것과 같은 출처다.
  - 원본 · instance: 요소 참조의 종류. 요소의 설명은 그 필드를 실제로 가진 자리 (소유 위치) 를 확인해 싣는다.
- 설명은 읽기만 한다. catalog 에 agent 를 위한 필드를 더하지 않는다.

### Phase 2 — 조회 · 요소 참조 · 지금 되는 동작

- **범위**: `projectElements` 를 범위를 받는 투영으로 바꾼다. 선택과 하위는 그 요소에서 내려가고, 페이지는 그 페이지의 행만, 프로젝트만 `ensureAllPages` 를 부른다.
- **다른 페이지를 채우지 않기**: 규칙과 변수의 소유자는 문서 (`graph`) 에서 소속 페이지를 먼저 찾고, 범위 안의 것만 record 로 푼다. 범위 밖의 소유자는 문서 id 와 페이지만 싣는다. `recordsOfNode` 를 범위 판정 앞에 부르지 않는다 — 이 읽기가 그 페이지를 채운다 (§2.4). 구독의 범위 판정도 같다.
- **값**: 뼈대 (참조 · type · 이름 · 부모) 와 값 (필드 · 스타일 · 채우기) 을 나눈다. 값은 요청한 요소에만 계산한다.
- **모델 없이 처리하는 길**: `readCompilerState()` 가 현재 페이지의 모든 요소에 편집 계약을 계산하는 것을 고친다. 문맥에는 선택한 요소, 만들 자리의 부모 (`creationParentId` — 선택이 없으면 page body, Text 를 선택했으면 가까운 상위 Frame), 요청이 가리킨 대상을 낱개로 읽어 넣는다. 검증기가 부모와 대상을 문맥에서 찾는 검사 (C9) 와 한 번에 끝나는 명령의 대상 제한은 그대로 둔다.
- **캐시**: 문서 판과 root 에 더해 해석한 선택 · 요청한 필드 · 범위를 키에 넣는다. 행과 변수가 갱신되면 (`subscribeRows`) 값과 검색 결과를 버린다 (C12).
- **요소 참조**: 지금의 id (record identity) 에 종류를 붙인다. 종류는 `positionOfRecord` 의 대상으로 정한다. 지워진 참조는 「없음」 으로 답하고 다른 요소로 풀지 않는다.
- **지금 되는 동작**: 대상과 인자를 받아 동작마다 등록됨 · 지금 됨 · 허용됨을 답한다.
  - 명령: `planCatalogShortcut` 이 실제 명령과 거절 안내를 구분해 돌려주게 고친다 (`{ kind: "run" }` · `{ kind: "refused", reason }`). 단축키는 안내를 띄우고, agent 는 「안 됨」 과 그 이유로 읽는다. `agentHost.ts` 의 `plan` 과 실행기도 같은 구분을 쓴다 — 안내만 하는 계획에는 승인을 묻지 않는다 (C10).
  - 요소 동작: 편집 계약 (고칠 필드가 있는가) · 만들 자리 · 삭제할 수 있는가 (page body 는 안 된다). 만들기는 후보 type 과 조상을 넣어 `insertNodes` 를 임시 문서에 계획해 본다 (C11).
  - 데이터 동작은 인자를 넣어 `precondition`을 검사한다. `data.importPaste`는 외부에 보관하지 않는 입력을 `buildPasteProposal`의 순수 파싱 경로로도 검사한다. 읽기 단계에는 보관함 조회·이름 확정·승인·저장·전송이 없다. 판정 뒤 입력을 놓는다. 아직 ADR-357의 입력 분리가 없으면 이 순수 검사만 호출하고 결과에는 상태·사유만 싣는다. 프로젝트와 대상 목록은 현재 상태에서 읽고 실행 시 다시 검증한다. 누락된 인자와 파싱 불가의 구별은 §5 판정표를 따른다.
  - 대상을 주지 않으면 지금 선택이다. 동작 id 를 주면 그것만 판정한다. 판정은 실행과 같은 인자 · 대상 · breakpoint · 호출자를 쓴다.
- `snapshot` 에 `actions` 를 함께 실어 달라고 할 수 있다. 기본은 싣지 않는다.
- **개발용 진입점**: 이 Phase 에서 읽는 면 넷을 개발용 진입점에 낸다. 실제 Builder 확인에 쓴다.

### Phase 3 — 요청

선행: ADR-357 의 Phase 1 (변경 묶음 · 삭제의 승인 · 명령의 대상) · Phase 2 (데이터 제안의 준비와 취소 · 새 표의 연결) · Phase 3 (실행 기록).

- **요청 객체**: ADR-357 이 만든 변경 묶음을 `AG/` 로 옮겨 `begin` 이 돌려주는 요청으로 삼는다. 인자와 결과의 모양은 바꾸지 않는다. 도구는 `plan` 으로 계획하고 임시 참조를 받으며, 열린 요청이 있으면 읽기는 임시 문서를 읽는다. `commit` 과 `discard` 는 가장 바깥의 실행자만 부른다 — 모델과 주고받는 순환 (`AgentService`), 계획 실행 (`orchestrator`), 모델 없이 처리하는 길. 단독 실행과 계획 실행의 여러 단계, 수리 단계가 요청 하나를 함께 쓴다 (C1).
- **순서** — 원문을 동기로 분리 → 허용 범위 확인 → 요청 번호 등록·대조 → 입력 검증과 계획 → 승인 → 대상 대조 → 준비 → 최종 대조 → 반영 → 결과 보관. 이미 열린 `begin`에서는 각 `plan`의 입력을 받을 때마다 먼저 분리한다. 준비는 승인 뒤의 인증 값 저장을 뜻한다.
- **비공개 입력** — ADR-357 Phase 2의 입력 처리를 재사용한다 (C14). 모델 응답은 `AgentService`가 호출을 대화에 넣기 전, 직접 호출은 최초 입구에서 분리한다. 지연 import·검증 실패·권한 거절보다 앞이다. 실제 `text`는 비공개 경계 안에서만 기존 명령 형식에 맞춰 검사한다. 공개 인자로 바꾼 뒤 필수 `text`를 재검사해 정상 요청을 거절하지 않는다. 승인 전에는 보관함에 쓰지 않는다.
  - 원문마다 실행자가 발급한 핸들 하나를 해당 동작과 연결한다. 공개 인자와 ID는 접수 때 고정하고 중간에 바뀐 객체를 다시 읽지 않는다. 이 핸들은 호출자와 프로젝트에 묶는다. 최초 등록된 요청만 그 입력을 소비한다. 같은 요청의 재전송은 보관한 결과만 읽고, 다른 요청이 남의 입력을 소비하거나 취소할 수 없다.
  - 완료·거절·폐기·프로젝트 전환 때 해당 입력과 준비 함수의 참조를 놓는다. 충돌로 거절한 새 입력은 그 입력만 해제한다. 보관에는 공개 결과와 비교에 필요한 ID만 남긴다. `finishDenied`를 포함한 명령 로그, 대화의 도구 인자, 오류와 전달 오류에는 공개 필드만 남긴다.
- **요청 번호**: 호출자 하나가 올려 가는 수다. 첫 기다림 앞에 동기로 등록한다. 내용이 한 번에 정해지는 `act` 와 차례로 채우는 `begin` 은 중복을 다르게 다룬다.
  - `begin`: 번호 하나의 계획 작성자는 하나다. 쓰인 적 있는 번호의 `begin` 은 열려 있든 끝났든 거절한다 (`seq-used`). 열 때는 내용이 없어 같은 요청인지 가릴 수 없기 때문이다. 결과를 다시 받으려면 `resultOf(번호)` 를 부른다 — 진행 중이면 끝을 기다리고, 계획에는 닿지 못한다.
  - `act`는 같은 번호·같은 내용이면 진행 중인 Promise나 보관한 결과를 돌려준다. `begin`이 차지한 번호이거나 내용이 다르면 `seq-conflict`다. 비교할 내용은 `expectedRevision`·`breakpoint`의 유무와 값, 각 동작의 ID·공개 인자·`as`·비공개 입력 ID, 준비 ID다. 객체 키만 정렬하고 배열 순서와 동작별 연결은 유지한다. ID는 원문·이름과 무관한 불투명한 값이다. 재전송은 동일한 핸들을 쓰거나 `resultOf`로 묻는다. 원문을 새로 맡기면 내용이 같아도 다른 ID다.
  - 가장 높은 번호보다 낮고 보관에 없는 번호는 `begin` · `act` · `resultOf` 모두 「만료됨」 으로 거절한다. 새 쓰기로 받지 않는다.
  - 결과의 보관은 상한이 있는 세션 메모리다. 번호의 높이는 계약 인스턴스가 사는 동안 든다.
- **기대하는 문서 판** — 주면 계획 앞과 모든 대기 뒤에 대조하고 새 편집은 `workspace.execute`에 그 판을 넘긴다 (C3). 다르면 반영하지 않는다. 판을 생략한 일반 편집만 ADR-357의 기준 값 대조 뒤 다시 계획할 수 있다. 모든 요청에 대상 대조를 적용한다. 이력 명령은 판을 생략해도 아래 고정 규칙을 적용한다.
- **대상 기록**: 동작 설명의 대상 종류마다 정한다.

  | 대상의 종류 | 기록하는 것                                                                                                                           | 정하는 곳 |
  | ----------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------- |
  | 선택 · 요소 | 프로젝트 · 페이지 · 편집 맥락 · breakpoint · 선택과 그 요소의 값                                                                      | ADR-357   |
  | 이력        | workspace·프로젝트, 방향, 처음 계획한 판, `historyEntries`에서 undo의 마지막 또는 redo의 첫 항목이 가진 `forward`·`inverse` 배열 참조 | ADR-357   |
  | 데이터      | 해석한 프로젝트와 대상 정의. `data.runEndpoint`는 메서드·주소·머리말·본문을 정하는 정의 전부                                          | ADR-357   |
  | 클립보드    | 부를 때의 자리 (프로젝트 · 선택 · 넣을 위치) 와 그 뒤에 읽은 내용. 자리는 첫 기다림 앞에 기록한다                                     | 이 ADR    |

  승인 직후와 실행 직전에 대조한다. 다르면 실행하지 않는다. 데이터 명령은 전송 0회다 (C2). 이력 명령은 `historyIndex()`나 라벨이 같아도 판이나 배열 참조 하나라도 달라졌거나 대상 항목이 사라졌으면 `target-changed`로 끝낸다 (C15). 명시한 판과 불일치하면 `revision-mismatch`를 우선한다. 마지막 확인과 실제 `workspace.undo()`·`redo()` 사이에 기다림을 두지 않는다.

- **붙여 넣기**: 첫 기다림 앞에 자리를 기록한다 — 프로젝트 · 선택 · 넣을 위치. 그다음 클립보드를 읽어 (기다린다) 내용을 그 기록에 더하고 다시 읽지 않는다. 읽은 직후와 마지막 반영 직전에 지금의 자리를 처음 기록과 견준다. 읽는 동안 선택이 A 에서 B 로 바뀌면 처음 기록이 A 라 반영하지 않는다 — 읽은 뒤에 자리를 기록하면 B 와 B 를 견줘 통과해 버린다. `shortcuts.ts` 의 `paste` 가 읽기의 Promise 를 버리는 것을 고쳐 계획의 `run` 이 문서 반영까지 기다리게 한다 (C6).
- **데이터 작업**: 한 요청의 데이터 작업은 제안 하나로 모아 `dispatchDataProposal` 에 넘긴다. 승인 뒤의 준비 함수와 취소 함수는 도구가 요청에 맡기고 dispatcher 가 그 요청의 것으로 실행한다 — ADR-357 Phase 2 의 준비 · 취소 규칙 그대로다. 인증 값의 원문은 `plan` 의 인자 · 결과 · 실행 기록 · 요청 번호의 내용 비교에 싣지 않는다 (비교에는 준비의 식별자를 쓴다 — 이름만 견주면 값이 다른 두 제안이 같은 요청이 된다). 정적 행의 연결은 두 작업이 한 제안에 차례로 들어간다 (C5).
- **결과의 준비** — 일반 편집은 계획과 `CatalogStage.before`에서 바뀔 대상·부모·이전 참조·선택을 구한다. 이력 이동은 선택에 의존할 수 없으므로 다음 절차로 같은 정보를 준비한다.
  1. 고정한 항목의 `inverse`(undo) 또는 `forward`(redo)를 읽는다. 실제 이력 실행과 같이 `withCurrentComponentPages`로 현재 컴포넌트 페이지 목록을 유지한 뒤 임시 `CatalogStage`에 순서대로 적용한다. 여러 연산이 같은 부모를 건드리면 처음과 마지막 자식 목록만 비교한다. 이는 읽기 전용 계획이며 실제 반영은 기존 이력 명령이 한 번 한다.
  2. 영향받는 부모 양쪽에서 빠진 ID와 들어온 ID를 맞춰 이동을 찾는다. 옮긴 하위와 지운 요소의 이전 참조를 실행 전에 보존한다. 이 준비는 요청 비용으로 재고 구독의 비교 한도를 적용하지 않는다. 정확한 결과를 준비할 수 없으면 실행 전에 거절한다.
  3. 실제로 게시된 `CatalogTransactionResult`와 반영 뒤 문서로 새 참조를 확인한다. `ActResult`에는 정확한 이전·이후 쌍을 담는다. 취소되면 준비한 변경 목록은 버린다. 구독이 없어도, 구독자가 재조회 통지만 받아도 같다. 미리 계산한 값과 게시 뒤 상태가 다르면 실제 변경을 기준으로 요청 결과를 보정하고 불일치를 기록한다.
- **반영과 오류** — [ADR-357 Phase 1](357-ai-panel-tool-contract-execution-honesty-breakdown.md#phase-1--실행-계약)의 판정을 쓴다. `execute`·`undo`·`redo` 각각의 동기 호출에서 workspace와 요청을 연결하고, 중첩 호출과 내부 동기화의 결과를 제외한다. 대기 중 다른 사람의 step이나 마지막으로 도착한 step을 가져오지 않는다.
  - 단축키의 `onError`와 호출에서 던진 예외를 모두 받되 같은 오류는 한 번만 센다. 자기 step이 게시됐으면 `committed: true`다. 이후 오류는 `deliveryErrors`로 분리한다. 이력 이동은 「되돌림」, 일반 편집은 ADR-357의 앞뒤 값 비교에 따라 기록한다.
  - 게시되지 않았으면 `committed: false`다. 계획 오류·consumer 취소는 「실패」, 정상 빈 계획은 「이미 그 상태」다. 문서 step 없이 이력만 옮긴 경우에는 고정했던 항목이 반대 스택으로 이동했는지 확인해 「되돌림」과 뒤따른 전달 오류를 구분한다. 승인 거절·화면·외부 호출은 §5 판정표를 따른다.
  - 확정된 결과를 요청 번호에 보관한다. 전달 오류로 실행을 반복하지 않는다. 인증 값 준비는 문서에 반영되지 않은 경우에만 그 제안의 취소 함수를 호출한다.
- **정적 게이트**: `getAiWriteHost` · `executeAgentCommand(s)` · `dispatchDataProposal` 의 호출 자리가 Phase 0 의 목록에서 늘면 실패한다. 0 으로 만드는 것은 Phase 5 다.
- **개발용 진입점**: 이 Phase 에서 요청을 개발용 진입점에 낸다.

### Phase 4 — 구독과 호출자의 허용 범위

- **구독**: workspace 하나에 step 통지 하나를 걸고 계약 인스턴스들에 나눠 준다. 구독자마다 따로 불러 하나가 던져도 나머지를 부른다. 구독자의 오류는 모아서 그 구독자에게만 알리고 runtime 으로 다시 던지지 않는다 (C7).
- **앞뒤 비교**: 구독이 걸린 범위마다 「문서 id → 참조 · 부모」 의 색인을 든다. step 이 오면 색인 (앞) 과 지금 문서 (뒤) 를 견준다.
  - 지움: `removedIds` 의 id 를 색인에서 찾아 이전 참조로 싣는다.
  - 옮김: 바뀐 부모의 자식 목록을 되돌리는 연산 (`result.inverse`) 의 값과 견줘 빠지고 들어온 자식을 찾는다. 양쪽 부모에 모두 있는 id 가 옮겨진 요소다. 그 요소와 하위의 참조를 이전 → 새것으로 싣는다. 견주기 전에 두 목록의 길이를 본다 — 읽을 자식 id 의 수가 한도를 넘으면 견주지 않고 그 범위에 「다시 읽어라」 를 보낸다. 연산이 자식 목록을 통째로 담아 (`put`) 견주는 비용이 형제 수에 비례하기 때문이다. 이 한도는 통지 전체에서 읽을 이전·이후 목록의 길이를 합산해 적용한다. Phase 3에서 준비한 결과가 있어도 통지가 그 전체를 다시 순회하지 않는다.
  - 비교를 마친 범위의 색인은 통지 뒤에 고친다. 재조회 범위의 색인은 무효로 표시하고 다음 조회에서 다시 만든다. 비용은 그 step 에서 바뀐 id 와 옮겨진 하위의 수에 비례한다.
  - 한도 (읽을 자식 id 의 수 · 옮겨진 하위의 수 · 원본의 instance 수) 를 넘거나 색인에 없는 구조 변경이면 그 범위에 「다시 읽어라」 를 보낸다. 낡은 참조를 보내지 않는다. 한도는 문서 크기와 무관한 상수다.
  - 선택 범위의 구독은 `reconcile` 이 선택을 정리하기 전의 선택을 색인에 들고 있다 (C8).
- **놓친 구간**: 최근 step 마다 무효가 된 참조 (바뀐 · 옮겨진 · 지워진) 를 상한까지 든다. `changesSince` 는 그 구간의 합집합을 준다. 순변경이 아니다 — A → B → A 로 돌아온 요소도 든다. 보관 한도를 넘거나 해당 범위의 재조회 표시가 구간에 하나라도 있으면 「다시 읽어라」다.
- **주체**: Phase 0 에서 확인한 표시를 읽는다. 내부 동기화 (`system`) 의 step 도 통지한다. 표시가 없는 step 이 오면 주체를 지어내지 않고 그 범위에 「다시 읽어라」 를 보내며 오류로 기록한다 — 통지를 빠뜨리지 않는다.
- **끝**: 프로젝트를 닫거나 workspace 가 바뀌면 구독을 끊고 계약 인스턴스를 버린다. 열린 요청은 버린다. 대기 중인 승인은 ADR-357 의 규칙으로 취소된다.
- **허용 범위**: 호출자를 만들 때 정한다.

  | 호출자                       | 읽기 | 화면 | 문서 | 밖에서 읽기 | 밖을 바꾸기 | 클립보드 읽기 | 클립보드 쓰기 |
  | ---------------------------- | :--: | :--: | :--: | :---------: | :---------: | :-----------: | :-----------: |
  | AI 패널 (`ai-panel`)         |  ○   |  ○   |  ○   |      ○      |      ○      |       ○       |       ○       |
  | 개발용 진입점 (`chrome-mcp`) |  ○   |  ○   |  ○   |      ○      |      ○      |       ○       |       ○       |
  | 그 밖 (기본)                 |  ○   |  —   |  —   |      —      |      —      |       —       |       —       |

  두 호출자는 지금 하는 일을 그대로 한다. 동작이 필요로 하는 권한이 하나라도 없으면 「허용 밖」 이다 — 문서까지만 허용된 호출자는 `cut` 을 쓸 수 없다. 승인은 허용과 별개다. 허용된 동작도 설명이 승인을 요구하면 묻는다. 승인 창이 없는 호출자의 승인 요청은 지금처럼 거절이다.

- 원문을 분리한 뒤 허용 밖의 호출은 승인을 묻지 않고 「허용 밖」 으로 답하고 실행 기록에 남긴다.
- 개발용 진입점은 지금처럼 `import.meta.env.DEV` 안에서만 건다.

### Phase 5 — 남은 소비자 옮기기와 도구 정의 내보내기

- 읽기 도구를 §2.3 대로 옮긴다. 쓰는 도구에 남은 직접 호출을 없앤다. 도구의 이름 · 입력 · 결과의 모양은 그대로다. 기존 `text`를 받는 어댑터도 같은 비공개 입력 처리를 거치고, 그 뒤에는 공개 인자와 핸들만 넘긴다.
- 개발용 진입점은 계약을 그대로 내고, 지금의 `list` · `run` · `runMany` · `log` 는 그 위에 얹어 남긴다 — 이것을 쓰는 하니스가 있다. `runMany` 는 요청 하나에 차례로 계획한다.
- `AiReadHost` · `AiWriteHost` · 명령 호스트는 계약의 안쪽 구현으로 남는다. 인터페이스를 없애지 않는다.
- **정적 게이트**: 쓰기 경로의 호출 자리가 안쪽 실행 모듈의 목록 밖에서 0 이어야 한다. 목록은 파일 이름으로 적는다 — `AG/` 폴더 전체를 허용하지 않는다. 복수형 실행기와 개발용 진입점도 검사 대상이다.
- **도구 정의 내보내기**: 동작 설명과 읽는 면에서 이름 · 설명 · JSON Schema · 효과 힌트 (MCP 의 annotations 넷에 대응) 를 만드는 함수를 둔다. 힌트는 필요한 권한에서 파생하고 강제는 실행기가 한다. 전송 수단과 등록은 만들지 않는다.
- 옮긴 뒤 ADR-357 의 문항 전체를 다시 돌린다.

### Phase 6 — 종결

- §7 의 조건 전체, 구현자와 다른 에이전트의 Builder 확인.
- [제품 정의](../../PRODUCT.md) 의 이음매 「AI 경로끼리」 줄은 소유자에게 확인한 뒤 고친다.
- CHANGELOG 와 ADR 상태를 고친다.

## 5. 경우 표

임의의 문서를 바꾸는 입구가 새로 생기므로 구현 전에 아래를 무작위 시험 (`fast-check` · `*.property.test.ts`) 으로 만든다. Phase 2 는 I3 · I4 를, Phase 3 은 I1 · I2 · I5 · I6 · I7 · I9 · I10 · I11 · I12를, Phase 4 는 I8 을 쓴다.

**유지돼야 할 것**

| #   | 불변식                                                                                                                                                                                                                                                      |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I1  | 요청 하나가 끝나면 문서는 전부 반영됐거나 그대로다. history 는 하나 이하로 는다                                                                                                                                                                             |
| I2  | 결과의 만든 · 고친 · 옮긴 · 지운 목록은 문서의 앞뒤 차이와 같다. 지운 것과 옮긴 것은 반영 앞의 참조를 담는다. 선택 없이 이력을 옮기거나 통지가 재조회를 요구해도 같다                                                                                       |
| I3  | 「안 됨」과 「입력이 더 필요함」은 승인·실행 0이고 문서·선택·이력이 그대로다                                                                                                                                                                                |
| I4  | 같은 인자와 상태에서 아래 판정표와 실제 결과가 일치한다. 정상 대조군의 실행 실패와 거절 안내는 0이다                                                                                                                                                        |
| I5  | 필요한 권한이 하나라도 없는 호출은 문서 변경 0 · 승인 요청 0 · 클립보드와 밖으로 나간 쓰기 0 이다                                                                                                                                                           |
| I6  | 같은 요청 번호는 차례로 오든 동시에 오든 한 번만 실행된다. 다른 판·breakpoint·비공개 입력·준비가 같은 결과를 받지 않는다. 밀려난 번호는 실행되지 않는다                                                                                                     |
| I7  | 요청이 history 항목을 더했을 때, 되돌리기 한 번 뒤 문서는 반영 직전과 같다. 요청의 동작이 `undo` 였으면 `redo` 한 번으로 돌아온다. 이력 명령은 같은 깊이에서도 판이나 항목이 바뀌면 실행 0이다. 무변경 · 거절 · 「허용 밖」 이면 history 와 문서가 그대로다 |
| I8  | 통지는 step마다 한 번이다. 문서의 앞뒤 차이는 통지의 합 또는 명시적으로 재조회를 요구한 범위에 모두 포함된다. 통지의 비교량은 한도 이하다                                                                                                                   |
| I9  | 세 실행 구간에서 게시와 취소를 구별한다. 구독자 예외는 반영을 뒤집지 않고 단축키가 처리한 취소 오류도 성공으로 기록하지 않는다                                                                                                                              |
| I10 | 승인 창에 보인 대상과 실행된 대상이 같다 — 선택 · 요소 · 데이터 명령의 전송 내용 · 붙여 넣은 내용                                                                                                                                                           |
| I11 | 사용자 요청 하나의 반영 횟수는 도구 호출의 수 · 모델 응답의 수 · 수리의 횟수와 무관하게 한 번 이하다                                                                                                                                                        |
| I12 | 붙여넣은 인증 원문은 거절·실패·재전송을 포함해 번호 대조·계획·승인·결과·오류·기록에 0건이다                                                                                                                                                                 |

I7 의 「반영 직전」 은 기다리는 동안 사용자가 한 무관한 편집을 포함한 문서다.

### 실행 가능 여부와 결과의 판정

I3·I4와 G1이 함께 쓰는 표다. Phase 2에서는 실제 명령의 결과·부수 효과와 시험 대역을 관찰한다. Phase 3부터 같은 표로 요청의 실행 기록까지 대조한다. 같은 상태와 인자에서 판정한다. 권한은 실행 가능 여부와 별도로 확인한다. 권한이 부족하면 다른 조건과 무관하게 실행은 「허용 밖」으로 끝낸다. 실행 도중 대상이 바뀌는 경우에는 Phase 3의 대조를 적용한다.

| 조건                                                        | 판정과 관찰할 결과                                                                                                                              |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 필수 인자가 없음                                            | 「입력이 더 필요함」과 누락 항목을 돌려준다. 승인·실행 0회                                                                                      |
| 인자가 있지만 파싱 불가, 대상 없음, 거절 안내만 가능한 계획 | 「안 됨」과 사유를 돌려준다. 승인·실행 0회                                                                                                      |
| 필요한 권한 부족                                            | 「허용 밖」으로 기록한다. 승인·실행 0회                                                                                                         |
| 「지금 됨」이고 승인이 필요한데 거절하거나 창이 없음        | 「거절됨」이다. 실행·준비·전송 0회, 문서·선택·이력 그대로                                                                                       |
| 「지금 됨」이고 권한·승인 충족, 정상 실행 환경              | 안내 없이 실행한다. 실제 결과에 따라 「바뀜」·「이미 그 상태」·「화면만」·「되돌림」으로 기록한다. 외부 명령은 성공 응답과 전송 횟수도 확인한다 |
| 실행을 시작해야만 알 수 있는 오류                           | 실패 대역에서 실제 시도와 「실패」 기록을 확인한다. HTTP 503은 전송 1회, consumer 취소는 문서 게시 0회다. 정상 대조군의 실패는 허용하지 않는다  |
| 반영 뒤 전달 오류                                           | 반영 결과와 전달 오류를 함께 남긴다. 새 변경·이력 이동을 반복하지 않는다                                                                        |

**입력 축**

| 축          | 값                                                                                                                                                                                                                                                                                        |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 선택        | 없음 · 하나 · 여럿 · page body · instance · instance 안의 부품 · 원본 · 서로 다른 부모의 요소                                                                                                                                                                                             |
| 동작        | 명령 40 · 요소 동작 4 · 데이터 명령 4 · 모델에게 여는 데이터 작업 10 · 디자인 시스템 · 납품                                                                                                                                                                                               |
| 인자        | 모두 있음 · 필수 인자 빠짐 · 인자에 따라 승인이 갈림 (GET · POST) · 파싱 불가 · 인증 값이 있는 cURL                                                                                                                                                                                       |
| 동작의 수   | 하나 · 여럿 · 묶을 수 없는 쓰기가 섞임 · 같은 대상에 둘 · 여러 모델 응답에 걸침 · 계획 뒤 수리                                                                                                                                                                                            |
| 문서        | 빈 페이지 · 깊은 중첩 · grid · 데이터에 연결된 표 · 여러 페이지 · 잠긴 Library · 단계 로드가 끝나지 않은 페이지                                                                                                                                                                           |
| 호출자      | 전부 허용 · 읽기만 · 문서까지 (클립보드 없음) · 승인 창 없음                                                                                                                                                                                                                              |
| 사이의 사건 | 없음 · 선택 변경 · 대상 편집 · 무관한 편집 · 되돌리기 · 프로젝트 닫힘 · 다른 호출자의 요청 · endpoint 정의 변경 · 클립보드 읽기 지연 · step · history · 실행 구독자가 던짐 · 행이나 변수의 갱신 · Library 열기와 잠금 전환 · 승인 거절 · 같은 깊이의 이력 교체 · consumer 취소 · HTTP 503 |
| 구조 변경   | 같은 부모 안의 순서 바꿈 · 다른 부모로 옮김 · 자식이 많은 부모 사이의 옮김 · 묶기와 풀기 · 지움 · 만들고 바로 지움 · 선택 없이 넓은 부모 사이의 이동을 되돌리고 다시 하기                                                                                                                 |
| 요청        | 새 번호 · 같은 번호 재전송 · 같은 번호 동시 둘 · 같은 번호에 다른 내용 · 같은 번호에 다른 준비 · 같은 핸들 재전송 · 새 핸들 · 판 또는 breakpoint만 다름 · 쓰인 번호를 다시 엶 · 밀려난 번호 · 기대하는 문서 판이 맞음 · 다름 · 없음                                                       |
| breakpoint  | 기본 · 다른 것                                                                                                                                                                                                                                                                            |

## 6. 파일

| 자리                                                                                                                | Phase            | 바뀌는 것                                                                                        |
| ------------------------------------------------------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------ |
| `AG/` (새 파일 — 계약 · 동작 설명 · 요청 · 호출자)                                                                  | 1 ~ 4            | 계약의 타입과 구현                                                                               |
| `AG/executeAgentCommand.ts` · `agentCommandHost.ts` · `dataAgentCommands.ts` · `designSystemAgentCommands.ts`       | 1 · 2 · 3        | 목록을 동작 설명에서 파생 · 명령과 거절 안내의 구분 · 비공개 입력과 공개 기록 · 요청의 안쪽 구현 |
| `B/config/commandMeta.ts`                                                                                           | 1                | 클립보드 권한                                                                                    |
| `AI/compiler/contracts.ts` · `manifest.ts` · `builderHost.ts`                                                       | 1 · 2            | 규칙 만들기의 계약 · 컴포넌트 설명 · 부모와 대상을 낱개로 읽기                                   |
| `AI/aiReadHost.ts` · `B/catalogRuntime/aiHost.ts`                                                                   | 2 · 3            | 범위 있는 투영 · 소유 페이지 먼저 가르기 · 캐시의 키 · 두 오류의 구분                            |
| `B/catalogRuntime/agentHost.ts` · `shortcuts.ts`                                                                    | 2 · 3            | 구분된 계획 · 붙여 넣기가 반영까지 기다림                                                        |
| `B/catalogRuntime/workspace.ts`                                                                                     | 3 · 4 (확인은 0) | 세 실행 구간의 결과 귀속과 호스트 설치 뒤 다섯 자리의 변경 주체 표시                             |
| `AI/aiWriteHost.ts` · `AI/data/dataProposalDispatcher.ts` · `AI/data/pasteProposal.ts` · `AG/recordAgentCommand.ts` | 3                | 요청만 부르게 한다 · 준비와 취소를 요청에 묶기 · 거절 기록까지 원문 분리                         |
| `AI/AgentService.ts` · `AI/agents/orchestrator.ts` · `ExecutorAgent.ts` · `AI/compiler/runtime.ts`                  | 3                | 요청을 열고 한 번 확정하기                                                                       |
| `B/stores/agentCommandLog.ts`                                                                                       | 3 · 4            | 요청 번호 · 「허용 밖」 기록                                                                     |
| `AI/tools/*.ts` (19)                                                                                                | 3 · 5            | 요청에 계획하기 · 계약을 부르는 변환                                                             |
| `AG/devAgentEntry.ts` · `B/main/CatalogBuilderCore.tsx`                                                             | 2 ~ 5            | 계약 인스턴스 만들기와 버리기 · 개발용 진입점                                                    |
| `AI/tools/definitions.ts`                                                                                           | 5                | 동작 설명에서 도구 정의 만들기                                                                   |
| 정적 게이트 시험 (새 파일)                                                                                          | 1 · 3 · 5        | 정본 id 의 빠짐 · 클립보드 권한 · 직접 호출                                                      |

`packages/shared` 는 고치지 않는다. 변경 주체는 Builder 쪽 `workspace.ts` 의 호스트 설치 뒤 step을 내는 다섯 자리에서 표시한다. Phase 0 에서 그 밖의 자리가 있다고 나오면 목록에 더해 표시하고, Builder 밖 (공유 runtime 안) 에서 나는 step 이 있다고 나오면 멈추고 보고한다 — 공유 runtime 에 주체를 넣는 것은 이 ADR 의 범위가 아니다.

## 7. 시험과 판정

- **G0**: 대응표는 문서로 남긴다 (이 파일 §2 를 고친다). 변경 주체는 Phase 0 에 적은 경우 (Library 열기와 잠금 전환 포함) 의 단위 시험으로, 조회 비용은 기존 경로와의 대조와 조건을 적은 수로 답한다. 상한을 미리 정하지 않는다 — 수를 보고 기본 범위를 정한다.
- **G1 · 지금 되는 동작** — [§5 판정표](#실행-가능-여부와-결과의-판정)대로 독립적으로 관찰한 실행 결과와 대조한다. `notifyOperationRefused`·`notifyBodyLocked` 대역, 문서 판·선택·이력, 승인·준비·전송 횟수와 결과 기록을 본다.
  - page body의 삭제는 「안 됨」이다. 일반 삭제는 「지금 됨」으로 두고 승인·거절·승인 창 부재를 각각 실행한다. 승인 시 실제 삭제·undo·redo까지 확인한다.
  - `data.importPaste`에 정상 표와 이름 누락, 이름과 표로 읽을 수 없는 한 줄, 이름과 정상 표를 차례로 준다. 각각 「입력이 더 필요함」·「안 됨」·「지금 됨」이며 마지막만 승인을 요청하고 승인하면 표가 생긴다.
  - `data.runEndpoint`의 GET·POST를 정상 응답과 HTTP 503 대역으로 각각 실행한다. 둘 다 사전 조건이 맞으면 「지금 됨」이다. POST만 승인받는다. 성공·실패 대역은 각각 한 번 전송되고 결과가 구별돼야 한다. POST 승인 거절 시 전송은 0회다.
- **G1 · 컴포넌트 설명**: 만들 수 있는 type 마다 설명한 일반 필드에 허용 값 하나를 넣어 만들고 고친다. 설명에 없는 필드 이름 하나와 연결 전용 필드 하나를 일반 필드로 넣어 둘 다 거절되는지 본다. 설명이 함께 생긴다고 한 자식이 생성 결과에 있는지 본다. Form 을 `body > Frame` 과 `body > Form > Frame` 에 넣는 판정이 실제 결과와 같은지 본다.
- **G1 · 조회**: 단계 로드 fixture 에서 idle 처리를 멈추고 한 페이지를 연 뒤, 다른 페이지에 소유자가 있는 규칙과 변수를 조회한다. 다른 페이지의 record 수가 그대로여야 한다. `{{ }}` 값을 바꾸고 `refreshState` 한 앞뒤의 조회가 다른 값을 줘야 한다.
- **G1 · 모델 없이 처리하는 길**: 선택이 없을 때와 Frame 안의 Text 를 선택했을 때 「버튼 생성해」 가 각각 page body 와 그 Frame 에 버튼을 만든다. 모델 호출은 0 이다. 호출 수만으로 통과시키지 않는다 — 만들어진 요소와 부모를 본다.
- **G2**: ADR-357 의 G1 · G2 · G3 회귀 표를 요청으로 다시 돌린다. 시험을 새로 쓰지 않고 입구만 바꾼다. 아래 리뷰의 반례를 더한다.

  | 반례            | 입력과 조작                                                                                                                                                                                                       | 통과 조건                                                                                                                                                                                                                                                     |
  | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | h1              | 한 요청에서 Text 를 만들고, 다음 모델 응답의 도구가 없는 요소를 고친다. 대조군: 있는 요소 둘을 고치다 둘째의 값이 틀려 그 값만 고친다. 같은 번호로 `begin` 을 두 번 부르고 한쪽은 복제, 다른 쪽은 삭제를 계획한다 | 없는 대상은 ADR-357 대로 요청 전체를 버린다 — 문서와 history 그대로다. 대조군은 한 번 반영되고 history 가 1 는다. 둘째 `begin` 은 `seq-used` 로 거절되고 첫 요청의 계획에 닿지 못한다                                                                         |
  | h2              | `POST /a` 의 승인을 기다리는 동안 같은 id 의 정의를 `DELETE /b` 로 바꾸고 승인한다. 프로젝트를 바꾼 경우도 본다                                                                                                   | 전송 대역의 호출 0, 결과는 「대상이 바뀜」                                                                                                                                                                                                                    |
  | h3              | 판 1 에서 A 삭제의 승인을 기다리다 무관한 요소를 더해 판 2 로 만들고 승인한다. 기대하는 문서 판을 준 경우와 안 준 경우                                                                                            | 준 경우 A 가 남는다. 안 준 경우 A 가 지워지고 더한 요소는 남는다                                                                                                                                                                                              |
  | h4              | 같은 번호의 `duplicate` 둘을 동시에 보낸다. 보관의 상한을 넘긴 뒤 옛 번호를 다시 보낸다                                                                                                                           | 자식이 하나 늘고 history 가 1 는다. 옛 번호는 「만료됨」 이고 문서 그대로다                                                                                                                                                                                   |
  | h5              | 인증 값만 다른 두 cURL 을 붙여 넣는다 — 다른 번호로, 그리고 같은 번호의 `act` 로. 정적 행으로 새 표를 연결한다. 승인을 거절한다. 승인하고 준비한 뒤 대상을 바꾸거나 반영을 실패시킨다                             | 다른 번호면 저장된 인증 값이 각 제안의 것이다. 같은 번호면 둘째가 「번호 충돌」 이고 첫 결과를 받지 않는다. 표와 데이터가 한 번에 생긴다. 거절하면 준비 0회다. 준비 뒤의 실패는 이 제안의 준비만 취소하고 보관함과 문서가 그대로다. 원문이 결과와 기록에 없다 |
  | h6              | A 를 선택하고 `paste` 를 부른 뒤 클립보드 읽기를 늦추고 그 사이 B 를 선택한다                                                                                                                                     | 결과가 읽기 뒤에 온다. 선택이 바뀌어 반영되지 않는다. 선택을 두면 A 뒤에 붙고 결과의 목록이 문서와 같다                                                                                                                                                       |
  | h7 · Round 3 h3 | 삭제의 step·history·실행 구독자, `undo`·`redo`의 step·history 구독자가 각각 던진다. 세 명령의 consumer 취소, 제자리 이동의 빈 계획, 중첩 호출과 문서 변경 없는 이력 이동을 대조한다. 같은 번호로 다시 보낸다      | 게시된 편집·이력 이동은 자기 결과와 전달 오류가 한 번씩 남고 준비 취소 0회다. 게시 전 취소는 실패로 기록하고 문서·이력은 그대로다. 빈 계획은 「이미 그 상태」, 이력만 이동하면 「되돌림」이다. 재전송 시 추가 실행·이력 이동 0회다                            |
  | Round 3 h1      | 가짜 인증 표식이 든 cURL을 도구·개발용 명령·직접 요청으로 보낸다. 대상 없음·권한 부족·승인 거절·실패·성공·같은 핸들 재전송과 새 핸들 충돌을 본다. 판의 유무·값, breakpoint, 동작 순서, 별칭만 바꿔서도 보낸다     | 번호 대조·계획·승인·결과·오류·기록과 다음 턴에 보관한 도구 인자에 표식 0개다. 같은 요청은 한 번만 적용한다. 같은 번호에 다른 내용은 충돌이고 앞 결과를 받지 않는다                                                                                            |
  | Round 3 h2      | 이력 명령을 미룬 동안 사람이 되돌리고 새로 편집해 undo 깊이를 맞춘다. redo도 항목을 교체해 깊이를 맞춘다. 판만 달라진 경우와 같은 판에서 항목만 바뀐 경우를 포함한다                                              | 실행·게시 0회, 사용자 편집과 새 이력 보존. 변동 없는 대조군은 해당 방향으로 한 번 이동한다                                                                                                                                                                    |
  | Round 3 m1      | 자식이 각각 500개인 두 부모 사이에서 250번 또는 251번 잎을 옮긴 뒤 선택을 비우고 agent로 undo·redo를 실행한다. G2에서는 구독 없이 실행하고 G3에서 통지 한도를 양쪽 목록의 합보다 작게 두고 반복한다               | 각 요청의 `moved` 한 쌍이 실제 앞뒤 참조와 일치한다. 준비에서 읽은 자식 ID 수와 G3에서 통지가 읽은 수를 따로 기록한다                                                                                                                                         |

- **G3 · 참조**: 선택한 요소를 지운다. 요소를 다른 부모로 옮긴다. 묶고 푼다. 각각 되돌린다. 구독이 받은 이전 참조와 새 참조를 문서에서 다시 읽은 것과 견준다. 한도를 넘긴 옮김에는 「다시 읽어라」 가 와야 한다. 자식이 500개와 5,000개인 부모의 가운데 잎 하나를 빈 부모로 옮기고 통지 한 번이 읽은 자식 id 의 수를 센다 — 모두 한도 이하여야 한다. G2의 Round 3 m1 입력은 이전·이후 목록의 합이 한도를 넘으므로 통지의 자식 ID 읽기 0회, 해당 범위 재조회 1회, 이 구간의 `changesSince`도 재조회다.
- **G3 · 놓친 구간**: 같은 요소를 A → B → A 로 바꾼 구간과 C → B → A 로 바꾼 구간에서 그 요소가 둘 다 합에 든다. 실제로 바뀐 요소가 합에서 빠지지 않는다.
- **G3 · 통지 비용**: 같은 편집을 요소 500개와 5,000개 문서에서 하고 통지 한 번이 읽은 요소 수를 센다. 시간이 아니라 수로 판정한다.
- **G3 · 허용 범위**: 문서까지만 허용된 호출자의 `cut` 에서 클립보드 대역의 쓰기가 0 이고 문서가 그대로다.
- **G4**: ADR-357 Phase 5 의 문항과 횟수를 그대로 쓴다. 기준선은 옮기기 직전에 다시 잰다.
- 실제 Builder 확인은 Phase 2 · 3 · 5 의 끝에 한 번씩 한다 — 그 Phase 에서 개발용 진입점에 낸 면으로 조회 · 지금 되는 동작 · 요청 · 통지를 차례로 부르고 Canvas 와 Preview 가 같이 바뀌는지 본다.
