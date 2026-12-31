# ADR-357 구현 breakdown — AI 패널의 계약과 완료 확인

> 본문: [ADR-357](../357-ai-panel-tool-contract-execution-honesty.md). 코드 위치는 `d61890cf58` (2026-12-31) 기준이다. `AI/` = `apps/builder/src/services/ai/`, `B/` = `apps/builder/src/builder/`.

## 1. 관련 ADR 과의 경계

새 ADR 로 만드는 것은 사용자가 정했다 (2026-12-31). 진행 중인 ADR 을 나누는 일은 아니다. 네 질문의 답은 이렇다.

1. **base / 응용** — ADR-134 (제공업체와 도구) · 202 (명령 해석) · 213 (데이터 승인) · 248 (문서 명령) 이 base 이고 이 ADR 이 응용이다.
2. **형식의 직교성** — 저장 형식은 바뀌지 않는다. 바뀌는 것은 모델에 주는 도구 형식과 결과뿐이다.
3. **선행 전제** — ADR-202 의 「명령은 하나」 는 여러 명령의 원자성이 없어서 둔 제한이다. 그 계약은 바꾸지 않고, 원자성은 `batch_design` 에서 만든다. ADR-245 의 대안 B 는 「이기면 ADR-202 후속으로 넘긴다」 고 적었지만, 이 ADR 은 데이터 연결과 완료 표시까지 다뤄 그 자리를 넘는다. ADR-245 의 보류 상태는 그대로다.
4. **판독** — 설계 리뷰 1회와 수리 검증 1회다.

## 2. 측정과 인벤토리

### 2.1 AI 패널 시험 (2026-12-31)

조건: Ollama 0.40.16 · M4 Pro 24GB · context 32,768 · thinking 끔 · 기본 (`main`) 프로파일만 · 한국어 화면 · 새 프로젝트 · 한 대화에서 이어서 · 문항마다 1회. 다른 작업이 함께 돌아 시간은 참고값이다. 성공은 문서가 실제로 바뀌었는지로 판정했다.

| 문항                                | gemma4:12b-it-q4_K_M                | qwen3:14b                   |
| ----------------------------------- | ----------------------------------- | --------------------------- |
| 버튼 추가                           | 성공 129초 (첫 요청)                | 성공 155초 (첫 요청)        |
| 글자 변경 · 비활성 · 삭제           | 성공 21 · 23 · 21초                 | 성공 33 · 34 · 34초         |
| 배경색 `#1D4ED8` 과 너비            | 실패 — 너비만                       | 실패                        |
| 이름 · 이메일 폼                    | 실패 — 입력칸 중복                  | 실패 — 폼 10회              |
| 셀렉트 라벨                         | 실패 — 도구 호출 0 인데 완료로 답함 | 성공 53초                   |
| 품목명 · 수량 · 입고일의 재고 표    | 일부 — 데이터와 연결만, 열은 그대로 | 실패 — 240초 초과           |
| 바꾸지 말고 선택한 요소를 알려 주기 | 성공 206초 (전체를 다시 읽음)       | 앞 문항이 끝나지 않아 못 잼 |

### 2.2 입력의 크기

| 부분                     |   글자 | 비고                                                                                                                                                                                                            |
| ------------------------ | -----: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 고정 안내문              |  5,151 |                                                                                                                                                                                                                 |
| 편집 도구 7개            | 18,421 | `create_element` 9,215 · `update_element` 6,798 · `search_elements` 804 · `batch_design` 633 · `delete_element` 413 · `get_editor_state` 312 · `get_selection` 246 — 두 큰 도구의 대부분은 같은 채우기 형식이다 |
| 나머지 도구 12개         | 39,868 | `propose_data_change` 23,332 · `create_table_from_description` 6,390 · `run_command` 4,225 외 9개                                                                                                               |
| 첫 요청의 턴 정보와 문장 |  5,845 | 컴포넌트 상세 포함                                                                                                                                                                                              |

첫 입력 token: gemma 19,683 · qwen 18,122. 읽기 속도는 초당 약 130 ~ 180 token 이었다. 요청 하나를 더할 때마다 이력이 약 6,500자 (새로 읽는 약 1,900 ~ 2,100 token) 늘었다.

### 2.3 원인과 코드

| #   | 사실                                                                                        | 자리                                                                                                           |
| --- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| F1  | 도구를 고르지 않고 모두 보낸다                                                              | `AI/tools/definitions.ts` `getToolDefinitions` · `AI/AgentService.ts` `runAgentLoop`                           |
| F2  | 색의 도구 형식은 6 · 8자리, 문서 형식은 8자리                                               | `AI/compiler/fillContract.ts` · `AI/tools/toolFills.ts` · `packages/shared/src/catalog/document/validation.ts` |
| F3  | `last-created` · `selected` 는 수정과 삭제에서만 풀린다. 생성의 `parentId` 는 원문 그대로다 | `AI/compiler/toolValidation.ts` · `AI/tools/createElement.ts` · `B/catalogRuntime/aiHost.ts`                   |
| F4  | 생성 결과에 함께 만들어진 자식이 없다. `composite` 는 지금 host 가 채우지 않는다            | `AI/aiWriteHost.ts` · `B/catalogRuntime/aiHost.ts`                                                             |
| F5  | 묶음은 작업마다 따로 반영하고 history 만 합친다. 하나라도 되면 `success: true` 다           | `AI/tools/batchDesign.ts` · `aiHost.ts` 의 `batch`                                                             |
| F6  | 여러 명령을 한 번에 계획하고 실패하면 아무것도 내지 않는 함수가 이미 있다                   | `packages/shared/src/catalog/commands/compose.ts` `composeCommands`                                            |
| F7  | 빠른 연결은 열을 만들고 AI 의 연결은 만들지 않는다                                          | `B/panels/datatable/usage/catalogQuickConnectHost.ts` · `AI/tools/bindCollection.ts`                           |
| F8  | 데이터 변경과 문서 명령을 한 번에 반영하는 자리가 있다 (`document`)                         | `B/stores/utils/dataChange.ts` `ApplyDataChangeOptions`                                                        |
| F9  | 도구 호출이 없으면 모델의 글로 끝난다. 계획 실행은 여러 단계일 때만 검증한다                | `AI/AgentService.ts` · `AI/agents/orchestrator.ts`                                                             |
| F10 | 예시 값의 종류가 없으면 key 로 정한다. `/name$/` 이 `item_name` 에 사람 이름을 넣는다       | `AI/data/tableSpec.ts` `KEY_HINTS`                                                                             |
| F11 | 지난 턴의 정보도 이력에 다시 붙인다. 줄이는 규칙이 없다                                     | `AI/AgentService.ts` `convertMessages` · `B/stores/conversation.ts`                                            |

## 3. Phase

| Phase | 내용                                                                         | 선행                   | Gate |
| :---: | ---------------------------------------------------------------------------- | ---------------------- | ---- |
|   0   | 방식 확인 — 도구 줄이기 · 한 번에 끝나는 명령 · 미리 읽기 · 묶음 안의 자식   | 없음                   | G0   |
|   1   | 실행 계약 — 색 · 짧은 이름 · 생성 결과 · 여러 단계 작업 · 오류문             | 없음                   | G1   |
|   2   | 표 연결 — 공용 명령 · 승인에 열 표시 · 필드 라벨 · 예시 값                   | Phase 1                | G2   |
|   3   | 완료 확인 — 실행 기록 · 표시 · 알림 한 번 · 되풀이 멈춤                      | Phase 1                | G3   |
|   4   | 도구와 대화 길이 — 고정 도구 · 설명 받기 · 상세 한 번 · 줄이기 · (미리 읽기) | Phase 0 (G0) · Phase 1 | G4   |
|   5   | 종결 — 전체 문항 · 문서 · 독립 확인                                          | Phase 1 ~ 4            | G5   |

Phase 1 은 Phase 0 과 나란히 할 수 있다. 사용자 결정 둘은 확정됐다 (본문).

### Phase 0 — 방식 확인 (제품 코드 변경 0)

- 시험용 중계 서버를 Builder 와 Ollama 사이에 두고 도구 목록을 바꿔 보낸다. `describe_tools` · `call_tool` 은 중계 서버가 흉내 내고 실제 도구 호출로 바꿔 Builder 에 돌려준다.
- 비교할 것: (가) 지금 구성 (나) 고정 도구 + 설명 받기 (다) 한 번에 끝나는 명령. (다) 는 `programJsonSchema()` 와 줄인 목록을 직접 보내 `validateProgram` 으로 판정한다.
- 미리 읽기: 고정 부분 + 가장 짧은 문장을 보낸 뒤의 첫 요청, 실제 대화 뒤의 새 대화. 둘 다 서버 기록의 다시 읽은 token 으로 판정한다.
- Form 의 자식을 같은 `composeCommands` 안에서 가리킬 수 있는지 단위 시험으로 확인한다.
- 문항마다 3회. 기준선도 같은 횟수로 다시 잰다.

### Phase 1 — 실행 계약

- **색**: `normalizeToolFills` 가 단색 · 그라디언트 지점 · mesh 지점의 색을 바꾼다. `normalizeToHex8` 은 실패 때 대체색을 돌려주므로 실패를 구분해 부른다. 검증 · 실행 · 반영 확인이 바뀐 값을 쓴다. `styles.backgroundColor` 단색의 거절 (`use-canonical-fills-for-background`) 을 변환으로 바꾼다.
- **짧은 이름**: 이름표는 대화의 수명을 따른다 (대화를 비우면 함께 비운다). 들어오는 쪽은 `resolveElementRef`, 나가는 쪽은 도구 결과 · 턴 정보 · 오류문이 지나는 변환 하나다. 해석은 검증 앞에서 한 번 하고 결과를 실행까지 넘긴다. 지워진 요소의 이름은 다시 쓰지 않는다. `last-created` · `selected` 는 그대로 받는다.
- **생성 결과**: `AiWriteHost.create` 가 만든 자식을 돌려준다 — 편집 가능한 것만, `{ ref, type, label }`.
- **여러 단계 작업**: `AiWriteHost` 에 여러 쓰기를 한 번에 계획하는 입구를 두고 `composeCommands` 로 합친다. 작업의 `as` 이름은 그 묶음 안에서만 쓴다. 실패하면 멈춘 작업의 번호와 이유를 돌려준다. 지금의 「반영한 뒤 history 합치기」 는 이 도구에서 쓰지 않는다.
- **오류문**: 받은 값 · 허용 형식 · 쓸 수 있는 이름을 준다. i18n 문구로 둔다 (ko · en).
- 시험: `elementRef.test.ts` · `mutationVerification.test.ts` · `phase4eAiWrite.test.ts` 옆에 색 · `parentId` · 자식 · 묶음 실패를 더한다. 고치기 전에 실패하는 것을 먼저 확인한다.

### Phase 2 — 표 연결

- `catalogQuickConnectHost.ts` 의 열 계획과 명령 만들기를 공용 함수로 꺼낸다. 입력은 표 노드 · schema · 연결 여부이고 결과는 `CatalogCommand[]` 다.
- 빠른 연결은 그 함수를 쓰고 문서 결과가 옮기기 전과 같아야 한다.
- `bind_element` 는 대상이 Table 이면 그 명령을 `applyDataChange` 의 `document` 로 함께 넣는다. 승인 뒤 반영 직전에 연결 상태를 다시 본다 (`expectBindings`).
- `propose_data_change` 와 `bind_collection` 두 길 모두 같은 함수를 지난다.
- 승인 창에 바뀌는 열과 지워지는 열을 보인다. 데이터 만들기 · 표 만들기 · 연결은 한 제안으로 만들어 승인을 한 번만 묻는다 (사용자 결정 1).
- 필드의 `label` 을 필수로 한다. 예시 값은 라벨과 key 를 함께 보고, 확실하지 않으면 「<라벨> 1」 을 넣는다. `KEY_HINTS` 의 `/name$/` 은 사람을 뜻하는 이름으로 좁힌다.

### Phase 3 — 완료 확인

- 실행 기록 형식 하나를 `AgentService` 가 만든다: 시도 · 성공 · 거절 · 실패와 바뀐 요소. 계획 실행의 `ExecutionRecord` 도 이것을 쓴다.
- 읽기 도구와 쓰기 도구를 도구 정의에서 가른다. 시도는 쓰기 도구의 호출만 센다. 사용자가 승인을 거절한 것은 실패와 구분해 보인다.
- 시도 0 으로 끝나려 하면 한 번 알린다: 「변경 0건. 변경 요청이었다면 도구를 호출하고, 아니면 그대로 답하라」. 한 턴에 한 번뿐이다. 읽기만 한 턴도 같다.
- 되풀이 판정: 한 차례의 도구 호출 전체를 key 순서를 맞춰 비교한다. 바로 앞 차례와 같으면 둘째에서 멈춘다. 성공한 생성의 반복도 같은 규칙이다.
- `max-turns-reached` 도 화면에 보인다. 지금은 개발용 기록만 남는다.
- 표시는 실행 기록에서 만든다. 문구는 i18n 이고 모델의 글과 따로 둔다.

### Phase 4 — 도구와 대화 길이

- 고정 도구 7개 + `describe_tools` + `call_tool`. 나머지 도구의 이름과 한 줄 설명은 `describe_tools` 의 설명에 싣는다.
- `call_tool` 은 안쪽 도구 이름으로 실행기를 찾고 같은 검증 · 승인 · 실행 기록 · 화면 표시를 지난다. 기록에는 안쪽 이름이 남는다.
- `propose_data_change` 는 작업 이름으로 형식을 나눠 돌려준다. 정본은 `modelFacingDataChangeJsonSchema` 그대로다.
- 컴포넌트 상세: 대화가 보낸 type 을 기억하고 새 것만 붙인다.
- 줄이기: 한도의 70% 에서 오래된 턴을 「요청 → 실행 기록 요약」 으로 바꾼다. 최근 턴 · 이름표 · 실패한 작업은 남기고 보낸 상세의 기록은 비운다. 한도는 Ollama 의 `/api/ps` `context_length`, 없으면 프로파일 값, 둘 다 없으면 줄이지 않고 경고한다.
- G0 에서 (다) 가 이겼으면 `runtime.ts` 의 Anthropic 한정을 「형식 강제를 쓸 수 있는가」 로 바꾸고, 형식 설명도 지시문에 싣는다 — 형식 강제만 켜면 모델에 설명이 닿지 않는 것을 조회 시험에서 확인했다 (26문항 중 21 → 24).
- 미리 읽기는 G0 이 재사용을 확인했을 때만 넣는다. 사용자가 보내면 취소하고 원격 주소에는 보내지 않는다.

### Phase 5 — 종결

- §5 의 전체 문항, 기준선 대조, 독립 확인.
- [AI 패널 설정](../../reference/AI_LOCAL_ENDPOINT.md) 의 모델 예시 · 메모리 · 컨텍스트 길이를 고친다. 기본 태그 `gemma4:12b` 는 이 Mac 에서 MLX 판으로 실행됐고, Homebrew 설치에 `xgrammar` 파일이 없어 형식 강제가 실패했으며 메모리가 15GB 까지 늘었다. GGUF 판은 8 ~ 10GB 였다.
- CHANGELOG 와 ADR 상태를 고친다.

## 4. 파일

| 자리                                                                                                         | Phase | 바뀌는 것                            |
| ------------------------------------------------------------------------------------------------------------ | ----- | ------------------------------------ |
| `AI/tools/toolFills.ts` · `AI/compiler/toolValidation.ts`                                                    | 1     | 색 변환 · 모든 요소 인자의 해석      |
| `AI/tools/elementRef.ts` · `createElement.ts` · `updateElement.ts` · `deleteElement.ts`                      | 1     | 이름표 · 자식 결과                   |
| `AI/tools/batchDesign.ts` · `AI/aiWriteHost.ts` · `B/catalogRuntime/aiHost.ts`                               | 1     | 한 번에 반영                         |
| `B/panels/datatable/usage/catalogQuickConnectHost.ts` · `utils/quickConnectPlan.ts`                          | 2     | 공용 함수로 꺼내기                   |
| `AI/tools/bindCollection.ts` · `AI/data/dataProposalDispatcher.ts` · `dataChangeSummary.ts` · `tableSpec.ts` | 2     | 열 명령 · 승인 내용 · 라벨 · 예시 값 |
| `AI/AgentService.ts` · `AI/agents/ExecutorAgent.ts` · `orchestrator.ts`                                      | 3 · 4 | 실행 기록 · 알림 · 되풀이 · 줄이기   |
| `B/panels/ai/hooks/useAgentLoop.ts` · `AIPanel.tsx`                                                          | 3     | 결과 표시                            |
| `AI/tools/definitions.ts` · `AI/systemPrompt.ts` · `AI/catalog/dynamicInjection.ts`                          | 4     | 고정 도구 · 설명 받기 · 상세 한 번   |
| `apps/builder/src/i18n/messages/{ko-KR,en-US}.ts`                                                            | 1 ~ 4 | 안내문 · 오류문 · 표시               |

## 5. 시험 문항과 판정

§2.1 의 아홉에 아래를 더해 약 20문항이다. 문항마다 3회, 두 모델로 돌린다.

- 색: 8자리 · 그라디언트 · 색 이름 (「파란색」) · 잘못된 값
- 폼: 입력칸 셋 · 기존 폼에 칸 더하기 · 기본 버튼 글자 바꾸기
- 표: 이미 연결된 표에 다른 데이터 · 데이터만 만들기 · 승인 거절
- 완료: 없는 요소를 고치라는 요청 · 할 수 없는 요청
- 긴 대화: 20턴 뒤 처음에 만든 요소 고치기

판정은 모델의 답이 아니라 문서의 앞뒤 차이로 한다. 표와 폼은 Canvas 와 Preview 표시도 본다. 되돌리기 한 번 뒤 문서가 처음과 같은지 확인한다. 시간은 부하를 함께 적고, 속도 판정은 읽은 token 수를 먼저 본다.

모델의 거짓 완료 · 모두 실패 · 되풀이는 모델에 기대지 않고, 정해진 응답을 돌려주는 가짜 제공업체로 시험한다.

이번 시험 도구와 원자료는 로컬 `.agent/runs/20261231-local-llm-compare/` 에 있다 (`panel.mjs` · `p_gemma.json` · `p_qwen.json` · `serve4.log`). 커밋되지 않으므로 Phase 0 에서 다시 쓸 도구는 `apps/builder/scripts/` 로 옮긴다.
