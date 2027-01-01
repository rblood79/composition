# ADR-357 구현 breakdown — AI 패널의 계약과 완료 확인

> 본문: [ADR-357](../357-ai-panel-tool-contract-execution-honesty.md). 코드 위치는 `d61890cf58` (2026-12-31) 기준이다. `AI/` = `apps/builder/src/services/ai/`, `B/` = `apps/builder/src/builder/`.

## 1. 관련 ADR 과의 경계

새 ADR 로 만드는 것은 사용자가 정했다 (2026-12-31). 진행 중인 ADR 을 나누는 일은 아니다. 네 질문의 답은 이렇다.

1. **base / 응용** — ADR-134 (제공업체와 도구) · 202 (명령 해석) · 213 (데이터 승인) · 248 (문서 명령) 이 base 이고 이 ADR 이 응용이다.
2. **형식의 직교성** — 문서와 `DataOp`의 저장 형식은 유지한다. 모델에 주는 도구 형식과 결과가 바뀐다. 인증 값의 추가·취소를 구분하는 정보는 프로젝트 로컬 보관함에만 둔다.
3. **선행 전제** — ADR-202 의 「명령은 하나」 는 여러 명령의 원자성이 없어서 둔 제한이다. 그 계약은 바꾸지 않고, 원자성은 사용자의 요청 단위 (변경 묶음) 에서 만든다. ADR-196 의 「명령마다 승인」 도 그대로다. 요소 삭제의 승인은 ADR-196 의 제약 3 (「승인 없는 파괴 0」) 과 ADR-202 의 gate 표 (「선택한 요소 삭제」 → 승인 · history 정책) 가 이미 정한 것이고, 이 ADR 은 요소 도구가 그 승인을 지나게 한다. ADR-245 의 대안 B 는 「이기면 ADR-202 후속으로 넘긴다」 고 적었지만, 이 ADR 은 데이터 연결과 완료 표시까지 다뤄 그 자리를 넘는다. ADR-245 의 보류 상태는 그대로다.
4. **판독** — [검토 기록](../reviews/357.md)의 Round 3에서 남은 Round 2 h2와 새로 확인한 Round 3 h1·h2를 이 판에 반영했다. 설계에서 확인한 반례를 §5에 고정하고 구현 단계에서 다시 시험한다.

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

### 2.2 입력의 크기 (첫 호출)

| 부분            |   글자 | 비고                                                                                                                                                                                                            |
| --------------- | -----: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 고정 안내문     |  4,213 |                                                                                                                                                                                                                 |
| 도구 19개       | 58,309 | 배열을 직렬화한 길이. 도구별 길이의 합은 58,289                                                                                                                                                                 |
| · 편집 도구 7개 | 18,421 | `create_element` 9,215 · `update_element` 6,798 · `search_elements` 804 · `batch_design` 633 · `delete_element` 413 · `get_editor_state` 312 · `get_selection` 246 — 두 큰 도구의 대부분은 같은 채우기 형식이다 |
| · 나머지 12개   | 39,868 | `propose_data_change` 23,332 · `create_table_from_description` 6,390 · `run_command` 4,225 외 9개                                                                                                               |
| 턴 정보와 문장  |  5,151 | 컴포넌트 상세 포함                                                                                                                                                                                              |

첫 입력 token: gemma 19,683 · qwen 18,122. 읽기 속도는 초당 약 130 ~ 180 token 이었다. 요청 하나를 더할 때마다 이력이 약 6,500자 (새로 읽는 약 1,900 ~ 2,100 token) 늘었다.

### 2.3 원인과 코드

| #   | 사실                                                                                                                                                           | 자리                                                                                                                                                              |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | 도구를 고르지 않고 모두 보낸다                                                                                                                                 | `AI/tools/definitions.ts` `getToolDefinitions` · `AI/AgentService.ts` `runAgentLoop`                                                                              |
| F2  | 색의 도구 형식은 6 · 8자리, 문서 형식은 8자리                                                                                                                  | `AI/compiler/fillContract.ts` · `AI/tools/toolFills.ts` · `packages/shared/src/catalog/document/validation.ts`                                                    |
| F3  | `last-created` · `selected` 는 수정과 삭제에서만 풀린다. 생성의 `parentId` 는 원문 그대로다                                                                    | `AI/compiler/toolValidation.ts` · `AI/tools/createElement.ts` · `B/catalogRuntime/aiHost.ts`                                                                      |
| F4  | 생성 결과에 함께 만들어진 자식이 없다. `composite` 는 지금 host 가 채우지 않는다                                                                               | `AI/aiWriteHost.ts` · `B/catalogRuntime/aiHost.ts`                                                                                                                |
| F5  | 묶음은 작업마다 따로 반영하고 history 만 합친다. 하나라도 되면 `success: true` 다                                                                              | `AI/tools/batchDesign.ts` · `aiHost.ts` 의 `batch`                                                                                                                |
| F6  | 여러 명령을 한 번에 계획하고 실패하면 아무것도 내지 않는 함수가 이미 있다                                                                                      | `packages/shared/src/catalog/commands/compose.ts` `composeCommands`                                                                                               |
| F7  | 빠른 연결은 열을 만들고 AI 의 연결은 만들지 않는다                                                                                                             | `B/panels/datatable/usage/catalogQuickConnectHost.ts` · `AI/tools/bindCollection.ts`                                                                              |
| F8  | 데이터 변경과 문서 명령을 한 번에 반영하는 자리가 있다 (`document`)                                                                                            | `B/stores/utils/dataChange.ts` `ApplyDataChangeOptions`                                                                                                           |
| F9  | 도구 호출이 없으면 모델의 글로 끝난다. 계획 실행은 여러 단계일 때만 검증한다                                                                                   | `AI/AgentService.ts` · `AI/agents/orchestrator.ts`                                                                                                                |
| F10 | 예시 값의 종류가 없으면 key 로 정한다. `/name$/` 이 `item_name` 에 사람 이름을 넣는다                                                                          | `AI/data/tableSpec.ts` `KEY_HINTS`                                                                                                                                |
| F12 | 승인 채널은 구독이 끊겨도 제안을 들고 있고, 승인 뒤 그때 열린 프로젝트에 반영한다. 문서를 대조하는 자리는 수식 엔진을 기다릴 때뿐이다                          | `apps/builder/src/services/promptChannel.ts` · `AI/data/dataProposalDispatcher.ts` · `B/stores/utils/dataChange.ts` `applyAfterEngine`                            |
| F13 | `bind_element` 는 지금 문서에 있는 요소만 받는다. 저장소도 `document` 명령보다 연결을 먼저 계획한다                                                            | `B/stores/utils/dataChange.ts` `applyNow` · `B/catalogRuntime/catalogDataStore.ts` `commit`                                                                       |
| F14 | 한 응답의 독립 호출 여럿과 `run_command` 의 `ids` 는 하나씩 반영된다. 앞의 것은 뒤가 실패해도 남는다                                                           | `AI/AgentService.ts` · `AI/tools/runCommand.ts` · `apps/builder/src/services/agent/executeAgentCommand.ts`                                                        |
| F15 | 이미 같은 값이면 명령이 만들어지지 않는데 도구는 성공과 영향 요소를 돌려준다. 모델 없이 처리하는 길은 그것을 「Done.」 으로 보인다                             | `B/catalogRuntime/editContract.ts` `catalogSemanticPatchCommand` · `AI/tools/updateElement.ts` · `B/panels/ai/hooks/useAgentLoop.ts`                              |
| F16 | 채우기는 문서를 오가며 `type` 과 `kind` 가 바뀌어 key 순서가 달라진다. `JSON.stringify` 비교가 8자리 색도 다르다고 판정한다                                    | `packages/shared/src/catalog/runtime/authoredStyle.ts` · `AI/tools/mutationVerification.ts` `valuesEqual`                                                         |
| F17 | 화면의 메시지로 다음 요청을 만든다. 도구 결과만 저장하고 호출은 저장하지 않는다                                                                                | `B/panels/ai/hooks/useAgentLoop.ts` · `B/stores/conversation.ts` · `AI/AgentService.ts` `convertMessages`                                                         |
| F18 | 임시 문서는 반영 전후의 entry 를 들고 있고 명령이 읽을 수 있다. AI 의 읽기는 반영되고 그려진 문서만 본다                                                       | `packages/shared/src/catalog/transactions/transaction.ts` `CatalogStage` · `B/catalogRuntime/readModel.ts` · `aiHost.ts` `projectElements`                        |
| F19 | 같은 명령을 바뀐 문서에서 다시 계획하면 사용자의 새 값을 덮는다. `set_cell` 은 행 번호로 가리켜 앞에 행이 들어오면 다른 행을 고친다. 승인 요약에는 차이가 없다 | `B/catalogRuntime/aiHost.ts` · `B/stores/utils/dataChange.ts` · `AI/data/dataChangeSummary.ts`                                                                    |
| F20 | 데이터 변경은 작업이 하나 이상이어야 한다. 있는 표와 있는 데이터의 연결에는 `bind_element` 하나뿐이다                                                          | `packages/shared/src/schemas/dataChange.ts` `DataChangeSchema` · `AI/data/dataProposalDispatcher.ts` `ProposalOpsSchema`                                          |
| F21 | `data.runEndpoint` 는 문서를 바꾸지 않아 등급이 `none` 이지만 밖으로 요청을 보낸다. GET 이 아니면 승인을 묻는다                                                | `B/config/dataCommandMeta.ts`                                                                                                                                     |
| F22 | 붙여 넣은 인증 값은 반영 전에 보관함에 쓰인다. 프로젝트는 그때 열린 것을 읽고, 반영이 실패해도 지우지 않는다                                                   | `AI/tools/understandPaste.ts` · `AI/data/pasteSecrets.ts` · `B/panels/datatable/utils/secretVault.ts`                                                             |
| F23 | 대상 ID가 틀린 경우 ID만 제외해 비교하면 같은 값을 쓴 다른 작업과 구분되지 않는다                                                                              | `AI/compiler/toolValidation.ts` · `AI/tools/elementRef.ts`                                                                                                        |
| F24 | 빠른 연결은 `replaceColumns`로 열 유지와 교체를 구분한다. `bind_element`에는 이 선택이 없다                                                                    | `B/panels/datatable/editors/DataTableCreator.tsx` · `B/panels/datatable/utils/quickConnectPlan.ts` · `packages/shared/src/schemas/dataChange.ts`                  |
| F25 | 붙여넣을 때 보관함의 기존 이름을 피하지만, 두 탭이 저장 전에 같은 이름을 고를 수 있다. `setSecret`은 기존 키도 덮어쓴다                                        | `AI/data/pasteSecrets.ts` · `apps/builder/src/utils/data/vaultAuth.ts` · `B/panels/datatable/utils/secretVault.ts`                                                |
| F11 | 지난 턴의 정보도 이력에 다시 붙인다. 줄이는 규칙이 없다                                                                                                        | `AI/AgentService.ts` `convertMessages` · `B/stores/conversation.ts`                                                                                               |
| F26 | 같은 삭제가 길마다 다르다. `delete` 는 실행기의 승인을 지나고, 삭제 문장과 모델의 `delete_element` · `batch_design` 의 삭제는 승인과 실행 기록 없이 지운다     | `AI/compiler/compile.ts` · `AI/tools/deleteElement.ts` · `AI/tools/batchDesign.ts` · `B/catalogRuntime/aiHost.ts` `remove` · `B/config/commandMeta.ts`            |
| F27 | 실행기는 승인 뒤 지금 선택으로 다시 계획하고 처음 대상과 견주지 않는다. 선택 변경은 문서 판을 올리지 않는다. 승인 요청에는 명령 설명만 실린다                  | `apps/builder/src/services/agent/executeAgentCommand.ts` · `B/catalogRuntime/agentHost.ts` `plan` · `apps/builder/src/services/agent/agentCommandConfirmation.ts` |

## 3. Phase

| Phase | 내용                                                                                                                | 선행                   | Gate |
| :---: | ------------------------------------------------------------------------------------------------------------------- | ---------------------- | ---- |
|   0   | 방식 확인 — 도구 줄이기 · 미리 읽기 · 임시 문서의 자식 읽기                                                         | 없음                   | G0   |
|   1   | 실행 계약 — 색 · 짧은 이름 · 생성 결과 · 변경 묶음 · 대상이 확정된 값의 재시도 · 명령의 대상 · 삭제의 승인 · 오류문 | 없음                   | G1   |
|   2   | 표 연결 — 제안의 대상 · 빠른 연결의 열 교체 · 새 표 · 승인 · 인증 값 보관과 취소                                    | Phase 1                | G2   |
|   3   | 완료 확인 — 실행 기록 · 표시 · 알림 한 번 · 되풀이 멈춤                                                             | Phase 1                | G3   |
|   4   | 도구와 대화 길이 — 고정 도구 · 설명 받기 · 상세 한 번 · 줄이기 · (미리 읽기)                                        | Phase 0 (G0) · Phase 1 | G4   |
|   5   | 종결 — 전체 문항 · 문서 · 독립 확인                                                                                 | Phase 1 ~ 4            | G5   |

Phase 1 의 색 · 짧은 이름 · 오류문은 Phase 0 과 나란히 할 수 있다. 변경 묶음은 임시 문서를 읽을 수 있는지의 답 (G0) 을 기다린다. 사용자 결정 둘은 확정됐다 (본문).

### Phase 0 — 방식 확인 (제품 코드 변경 0)

- 시험용 중계 서버를 Builder 와 Ollama 사이에 두고 도구 목록을 바꿔 보낸다. `describe_tools` · `call_tool` 은 중계 서버가 흉내 내고 실제 도구 호출로 바꿔 Builder 에 돌려준다.
- 비교할 것: (가) 지금 구성 (나) 고정 도구 + 설명 받기. 문항과 판정은 §5 를 그대로 쓴다.
- 미리 읽기: 고정 부분 + 가장 짧은 문장을 보낸 뒤의 첫 요청, 실제 대화 뒤의 새 대화. 둘 다 서버 기록의 다시 읽은 token 으로 판정한다.
- 임시 문서: 단위 시험으로 `CatalogStage` 위에 Form 을 넣고 (1) 함께 만들어진 자식의 위치 · type · 라벨 · 고칠 수 있는 필드를 읽는지 (2) 같은 묶음에서 그 자식을 고치는지 (3) 반영한 문서에 다시 계획해도 id 가 같은지 본다. (1) 이 배치 계산을 요구하면 대체안 (쓰기는 계획 한 번) 으로 정한다. 그때 쓸 「기본 입력칸 없는 폼」 을 명령으로 만들 수 있는지도 함께 본다.
- 하니스를 옮길 때 표 문항의 판정을 고친다. 이번 하니스는 승인 문구만으로 통과시켰다 (`p_gemma.json` 의 e8 이 `ok: true`). 열 · 연결 · 승인 횟수 · 되돌리기를 문서에서 직접 본다.
- 문항마다 3회. 기준선도 같은 횟수로 다시 잰다.

### Phase 1 — 실행 계약

- **색**: `normalizeToolFills` 가 단색 · 그라디언트 지점 · mesh 지점의 색을 바꾼다. `normalizeToHex8` 은 실패 때 대체색을 돌려주므로 실패를 구분해 부른다. 검증 · 실행 · 반영 확인이 바뀐 값을 쓴다. `valuesEqual` 은 양쪽을 문서 형식으로 맞춘 뒤 객체의 key 순서와 무관하게 비교한다. 배열의 순서는 비교에 넣는다. `styles.backgroundColor` 단색의 거절 (`use-canonical-fills-for-background`) 을 변환으로 바꾼다.
- **짧은 이름**: 이름표는 대화의 수명을 따른다 (대화를 비우면 함께 비운다). 들어오는 쪽은 `resolveElementRef`, 나가는 쪽은 도구 결과 · 턴 정보 · 오류문이 지나는 변환 하나다. 해석은 검증 앞에서 한 번 하고 결과를 실행까지 넘긴다. 지워진 요소의 이름은 다시 쓰지 않는다. `last-created` · `selected` 는 그대로 받는다.
- **생성 결과**: `AiWriteHost.create` 가 만든 자식을 돌려준다 — 편집 가능한 것만, `{ ref, type, label }`.
- **변경 묶음**: 요청이 시작될 때 만들고 끝날 때 반영하거나 버린다. 단독 실행과 계획 실행이 하나를 함께 쓴다.
  - 명령은 `CatalogCommand` 로 모은다. 임시 문서에 바로 계획해 실패를 알아내고, 모은 명령은 그대로 둔다. 새 id 는 모을 때 정한다.
  - 도구 결과는 「계획됨, 아직 반영 전」 이라고 적고 짧은 이름을 돌려준다. 읽기 도구는 열린 묶음이 있으면 임시 문서를 읽는다 (대체안에서는 쓰기 뒤의 읽기를 두지 않는다).
  - **실패와 재시도** — 첫 실패에서 순서를 멈춘다. 앞에서 성공한 계획은 임시 문서에만 두고 실패한 작업의 원래 위치와 아직 실행하지 않은 뒷부분을 보관한다. 계획 실행의 수리 단계와 `call_tool`도 같은 요청의 판정을 따른다.
  - **대상 고정** — 이름을 실제 대상으로 해석한 뒤에만 값 수정을 허용한다. 고정할 것은 작업마다 다르다.

    | 작업                | 고정하는 것                           | 고칠 수 있는 것                                                                           |
    | ------------------- | ------------------------------------- | ----------------------------------------------------------------------------------------- |
    | 요소 수정           | 문서 · 노드 · 하위 경로 · 필드        | 그 필드의 값                                                                              |
    | 요소 만들기         | type · 해석된 부모 · 순서             | 속성 · 스타일 · 채우기의 값. 그 type 이 받지 않는 필드는 빼는 것만 된다                   |
    | 데이터 만들기       | 작업 종류 · 필드의 수와 순서          | 새 데이터의 이름 · 필드의 key · 라벨 · type · 예시 값 규칙 (선택 항목이라 빼는 것도 된다) |
    | 그 밖의 데이터 작업 | 작업 종류와 순서 · 데이터 · 필드 · 행 | 쓰는 값                                                                                   |

    고정할 것의 오류 (ID · 부모 · 선택 · 별칭 · 없는 데이터 · 요소 수정의 필드 이름), 형식이 깨진 호출, 여러 곳 중 무엇을 고칠지 불분명한 오류는 즉시 요청 전체를 취소한다. 대상을 나중에 다른 ID로 채우거나 바꿀 수 없다. 만들기에서 뺀 필드는 실행 기록에 적어 사용자에게 보인다.

  - **값 수정** — 검증기는 틀린 값의 경로 (`at`, 예컨대 `fills[0].color` · `fields[2].generate.type`) 를 찾은 만큼 모두 돌려준다. 다음 쓰기는 멈춘 작업 하나를 고치는 용도로만 받는다. 원래 도구 · 작업 · 고정한 것과 나머지 인자가 모두 같고 그 경로들의 값만 달라야 한다. 객체 키 순서만 무시한다. 다른 작업의 추가와 묶음 전체의 재전송은 허용하지 않는다.
  - **다른 작업의 반복** — 고친 결과가 이 요청에서 이미 성공한 작업이나 아직 기다리는 작업과 모든 인자에서 같으면 멈춘 작업을 고친 것으로 보지 않고 요청 전체를 취소한다. 만들기는 대상 ID 가 없어 이 비교가 없으면, 성공한 A 의 재전송이 라벨만 틀린 B 의 수정으로 인정된다. 똑같은 요소 둘을 일부러 만들다 하나가 틀린 경우도 취소되는데, 잘못 반영하는 것보다 낫다.
  - 실패 직전의 임시 문서에서 그 작업만 교체해 다시 검증한다. 성공하면 보관한 뒷부분을 이어서 계획한다. 한 작업당 값 수정은 최대 두 번이며, 일치하지 않는 재시도·횟수 초과·미처리 작업을 남긴 종료는 모두 묶음을 버린다. 한 번만 계획하는 대체안에서는 첫 실패로 종료한다. 취소한 요청은 뒤에 어떤 쓰기가 도착해도 다시 열지 않는다. 모델에는 원인과 남은 작업을 알린다.
  - 값의 대조 (`mutationVerification.ts`) 는 반영 전에 임시 문서에서 한다. 반영 뒤에는 그려졌는지만 본다.
  - **기준 값**: 처음 계획할 때 `CatalogStage.before` 에 남는 고친 entry 와, 명령이 대상을 정하려고 읽은 entry (부모 · 데이터 · 표의 머리) 의 값을 보관한다.
  - 반영: 문서 판이 같으면 그대로 반영한다. 다르면 기준 값을 지금 문서와 견준다. 하나라도 다르면 버린다. 자식을 더하기만 한 부모는 자식 목록을 뺀 값으로 견준다. 모두 같으면 모은 명령을 다시 계획한다. 계획이 하나라도 실패하면 전부 버리고, 모두 성공하면 `workspace.execute` 한 번으로 반영한다. 대조와 반영 사이에 기다림을 두지 않는다. 지금의 「하나씩 반영한 뒤 history 합치기」 는 쓰지 않는다.
  - **문서 반영의 판정** — Builder에서 이 요청이 실제로 부르는 `workspace.execute`·`undo`·`redo` 각각의 동기 실행 구간에서 자기 step의 `CatalogTransactionResult`를 확보한다. 해당 workspace와 호출을 연결하고, 중첩된 다른 호출·내부 동기화가 자기 결과를 대신하지 않게 한다. 표시를 `finally`에서 복원한다. 승인이나 비동기 준비를 기다리는 동안은 표시하지 않는다.
    - `B/catalogRuntime/shortcuts.ts`의 삭제는 예외를 `onError`에 넘기고 돌아온다. agent용 실행에서는 이 경계 안에서 오류를 먼저 잡아 요청에 돌려준다. `undo`·`redo`는 `execute`를 거치지 않는다. 실행기의 `ok`와 예외 종류만으로 결론을 내리지 않는다.
    - 게시됐으면 문서 반영을 유지한다. step·history·실행 구독자 오류는 별도로 전달한다. 취소나 재실행 없이 Phase 3의 기록을 낸다. 게시가 없고 계획 오류나 consumer 취소가 있으면 「실패」다. 정상적인 빈 계획과 문서 step이 없는 화면 동작은 각각 별도로 판정한다. 이력만 움직인 경우에는 실제 스택 이동을 확인해 「되돌림」으로 남긴다.
  - 취소·복구할 수 없는 오류·차례 상한·계획 실행의 수리 소진이면 임시 명령과 이 요청에서 만든 이름을 모두 버린다.
  - `run_command`: 명령마다 실제 효과를 적는다 — 없음 · 화면 · 문서 · 밖에서 읽기 · 밖을 바꾸기. `COMMAND_META` 와 `DATA_COMMAND_META` 둘 다에 두고, `data.runEndpoint` 처럼 인자로 갈리는 것은 함수로 정한다 (GET 은 밖에서 읽기, 그 밖은 밖을 바꾸기). 문서 변경 등급 (`mutation`) 의 뜻은 바꾸지 않는다.
  - 없음 · 화면 · 밖에서 읽기는 바로 실행한다. 문서와 밖을 바꾸는 명령은 요청의 끝까지 미뤘다가, 그 요청의 유일한 쓰기일 때만 승인받고 실행한다 — 먼저 실행하면 뒤에 온 쓰기를 거절해도 앞의 것이 남는다. 섞이면 묶음과 함께 버린다. 효과가 적히지 않은 명령은 밖을 바꾸는 것으로 다룬다. 허용된 명령 전부에 효과가 있는지 정적 시험이 본다.
  - **명령의 대상** — 실행기 (`executeAgentCommand`) 가 처음 계획할 때 대상 기록을 만든다: 프로젝트 · 현재 페이지 · 편집 맥락 · breakpoint · 선택 목록 (순서 포함) 과 선택한 요소 (하위 포함) entry 의 값. `paste`는 붙여 넣을 내용을 더한다. `data.*` 명령은 선택 대신 해석한 프로젝트와 대상 (데이터 · endpoint · 서버) 정의의 값을 기록한다 — `data.runEndpoint` 는 메서드 · 주소 · 머리말 · 본문을 정하는 정의 전부다. 지금은 승인 뒤 id 만 넘겨 저장소가 그때의 정의로 전송한다 (`apps/builder/src/services/agent/dataAgentCommands.ts` · `B/stores/utils/dataActions.ts`). 부를 때 계획이 거절되면 (선택 없음 · 적용 불가) 미루지 않고 바로 오류로 돌려준다.
  - **이력 명령의 대상** — `undo`는 `runtime.historyEntries.undo.at(-1)`, `redo`는 `redo[0]`을 읽는다. 같은 workspace·프로젝트, 방향, 계획 시점의 문서 판, 해당 항목의 `forward`와 `inverse` 배열 참조를 함께 고정한다. 조회마다 겉 객체는 새로 생기고 두 배열의 참조는 유지된다 (`packages/shared/src/catalog/runtime/controller.ts`의 `historyEntries`). 실행 직전과 승인 직후에 하나라도 달라졌거나 항목이 없으면 「대상이 바뀜」으로 끝낸다. 같은 깊이나 라벨로 대신하지 않는다. 이력 명령은 새 판에서 다시 계획하지 않는다.
  - 대조는 두 번이다 — 요청 끝에서 실행하기 직전과 승인 직후. 문서 판과 기록이 그대로면 통과한다. 일반 명령에서 문서 판만 다르면 기록한 entry 의 값을 견준다. 하나라도 다르면 실행하지 않고 「대상이 바뀜」 으로 기록한다. 데이터 명령은 전송 0회로 끝낸다. 첫 대조에서 다르면 승인도 묻지 않는다. 대조와 실행 사이에 기다림을 두지 않는다.
  - 도구 결과는 「계획됨, 아직 실행 전」 과 기록한 대상을 짧은 이름으로 돌려준다. 승인 요청에는 대상의 type · 라벨 · 수를 싣는다.
  - 이 대조는 미룬 명령만이 아니라 실행기의 모든 호출에 둔다 (`run_command.ids` · 개발용 진입점).
  - `batch_design` 작업의 `as` 이름은 그 요청 안에서 쓴다.
- **삭제의 승인**: 삭제 작업 (`delete_element` · `batch_design` 의 삭제) 의 대상이 이 요청에서 만든 id 가 아니면 승인이 필요하다. 묶음은 자기가 만든 id 를 알고 있으므로 그것으로 가른다.
  - 반영 직전에 한 번 묻는다. 요청에는 지워지는 요소마다 type · 라벨 · 함께 지워지는 하위 요소의 수를 싣는다. 데이터 작업이 같은 묶음에 있으면 같은 요청에 함께 싣는다 — 승인 채널과 창이 이미 하나다 (`agentCommandConfirmation.ts` · `AgentCommandConfirmDialog.tsx`). 창에는 거절하면 이 요청의 다른 변경도 반영되지 않는다고 적는다.
  - 승인 뒤에 기준 값을 대조한다. 지워질 요소와 그 하위 entry 는 `CatalogStage.before` 에 있으므로, 기다리는 동안 사용자가 그것을 고쳤으면 버린다.
  - 거절하면 묶음을 버리고 실행 기록에 「거절됨」 으로 남긴다.
  - 삭제 문장 (`compile.ts` 의 「선택한 요소 삭제」) 은 `run_command` 의 `delete` 로 보낸다. 선택 전체를 지워 사람의 Delete 와 결과가 같다. 한 번에 끝나는 명령이 삭제를 받지 않는 것 (`uncertain-action`) 은 그대로다.
- **오류문**: 받은 값 · 허용 형식 · 쓸 수 있는 이름을 준다. i18n 문구로 둔다 (ko · en).
- 시험: `elementRef.test.ts` · `mutationVerification.test.ts` · `phase4eAiWrite.test.ts` 옆에 색 · `parentId` · 자식 · 묶음 실패를 더한다. 고치기 전에 실패하는 것을 먼저 확인한다.

### Phase 2 — 표 연결

- **제안의 대상**: `dispatchDataProposal` 이 제안을 만들 때 프로젝트와 기준 값 (Phase 1 과 같은 규칙) 을 잡는다. 데이터는 표 하나의 entry 를 통째로 견준다 — 행 하나만 바뀌어도 다른 것이다. 승인 뒤와 `prepare` 뒤에 한 번씩 대조하고, 마지막 대조와 반영 사이에 기다림을 두지 않는다. 다르면 반영하지 않고 이유를 돌려준다. `currentProjectId` 를 승인 뒤에 읽는 자리를 없앤다. 수식 엔진을 기다리는 길 (`applyAfterEngine`) 도 이 대조를 지난다.
- **붙여넣기 입력** — 기존 도구·명령의 `text` 형식은 유지한다. AI 도구 등록부(`AI/tools/index.ts`, 지연 import와 공통 검증 전), `call_tool`의 안쪽 호출, 직접 명령과 개발용 `run`이 같은 동기 입력 처리를 거친다. `understand_paste`와 `run_command(data.importPaste)`의 원문은 첫 기다림과 모든 거절 분기 전에 실행자만 읽는 임시 공간에 한 번만 맡긴다.
  - 모델의 호출은 `AgentService`가 `tool-call`을 받을 때 분리한다. `toolCalls.push`와 `conversation.push`에 앞서 호출 ID에 실행용 핸들을 연결한다. 대화용 인자에는 공개 필드만 남기고, 이 호출을 포함한 `assistantTurn`은 `providerContent`로 재사용하지 않는다. 파싱할 수 없는 호출도 원문을 복사하지 않는다. 실행기에는 같은 핸들을 넘겨 두 번 분리하지 않는다.
  - 비공개 입력에는 매번 새 불투명 식별자를 붙인다. 검증기는 이 경계 안에서만 원래 인자를 읽어 기존 입력 형식·`precondition`·`buildPasteProposal`을 적용한다. 호출자가 넘긴 임의의 식별자는 받지 않는다. 제안의 정제된 작업과 인증 값 준비를 분리하고 기존 dispatcher에 넘긴다. 보관함 쓰기는 승인 뒤에만 한다.
  - `executeAgentCommand`의 `finishDenied`도 성공과 같은 공개 기록 함수를 쓴다. 붙여넣기 기록에는 명령·주체·결과·사유 코드와 필요한 작업 수만 허용한다. 원문과 예외 메시지를 그대로 남기지 않는다. 형식 오류·대상 없음·허용 밖도 같다. 종료·거절·프로젝트 교체 때 비공개 입력을 해제한다.
- **인증 값 준비** — `understand_paste`와 `data.importPaste`는 같은 dispatcher를 쓴다. 제안의 프로젝트 ID와 승인한 이름·origin을 준비 함수에 전달한다. 새 이름은 제안 안에서도 중복되지 않게 정한다. 승인 이후에는 이름이나 참조를 바꾸지 않는다.
  1. 승인과 대상 확인 뒤, 이 요청이 추가할 인증 값 전부를 `composition-secrets`의 `secrets` 저장소에서 한 `readwrite` 트랜잭션으로 처리한다. 키는 기존 `projectId:name`이다. 각 행에 고유한 쓰기 ID와 초기 `revision` 1을 넣어 `add`한다. 이미 있는 키 또는 저장 오류 하나라도 만나면 트랜잭션 전체를 중단한다. 이때는 문서를 쓰지 않고, 새 이름으로 다시 제안하려면 사용자가 요청을 다시 보낸다. 덮어쓰는 `setSecret`은 이 준비 경로에서 호출하지 않는다.
  2. 트랜잭션 완료 후 추가한 키·쓰기 ID·revision을 담은 취소 함수를 돌려준다. 준비 이후의 대상 불일치, 취소, 수식 엔진 대기 중 오류, 최종 명령 실패 등 문서가 확정되지 않은 모든 종료에서 호출한다. 문서 확정 뒤에는 실행하지 않는다.
  3. 취소는 같은 프로젝트의 한 `readwrite` 트랜잭션 안에서 각 키를 읽고, 쓰기 ID와 revision이 모두 일치할 때만 삭제한다. 이미 없거나 다른 쓰기가 바꾼 행은 건드리지 않는다. 같은 취소를 다시 실행해도 결과는 같다. 이전 값을 보관하거나 복원하지 않는다. 쓰기 ID는 보관함 내부에서만 쓰며 원문을 모델·문서·로그에 싣지 않는다. 취소 자체가 실패하면 값 없이 이름만 알린다.
- 문서를 닫을 때 대기 중인 승인을 거절로 끝낸다. 승인 채널은 다른 창도 함께 쓰므로 채널의 규칙은 바꾸지 않고 문서를 닫는 자리에서 한다.
- **공용 명령** — `catalogQuickConnectHost.ts`에서 열 계획과 연결 명령 구성을 꺼낸다. 표의 위치·데이터 참조와 schema·연결 여부·`replaceColumns`를 받는다. 호출자는 교체 여부를 반드시 지정한다. 실행 시 `reader`에서 표 머리를 찾아 `resolveColumnMode(plan, replaceColumns, hasBinding)`로 결정한다. 첫 연결과 빈 열은 기존 규칙을 따르고 재연결은 명시적으로 교체를 선택할 때만 기존 열을 바꾼다.
- **사람의 빠른 연결** — `DataTableCreator`가 넘긴 `replaceColumns`를 그대로 공용 함수에 전달한다. 지금처럼 `create_collection`과 열·연결을 담은 `document`를 함께 보낸다. 이때 `bind_element`를 추가하지 않는다. 사용자 전용 선택은 모델의 도구 형식이나 `DataOp`에 넣지 않는다.

| AI 요청                      | 승인할 작업                            | 저장소가 만드는 문서 명령      |
| ---------------------------- | -------------------------------------- | ------------------------------ |
| 데이터만 만들기              | `create_collection`                    | 데이터                         |
| 새 데이터를 있는 표에 연결   | `create_collection` · `bind_element`   | 데이터 → 열 · 연결             |
| 있는 데이터를 있는 표에 연결 | `bind_element`                         | 열 · 연결                      |
| 새 표를 만들어 연결          | (`create_collection`) · `bind_element` | (데이터) → 표 넣기 → 열 · 연결 |

- **AI 연결** — `bind_collection`과 `propose_data_change`의 `bind_element`를 승인·요약·기록까지 유지한다. `catalogDataStore.ts`의 `commit`에서 Table에 연결하는 작업은 `replaceColumns: false`로 공용 함수를 호출한다. 열과 연결을 한 번만 계획한다. 연결 해제나 Table 이외의 대상은 기존 연결 명령을 유지한다.
- 연결은 `document` 명령 뒤에 계획한다. 대상은 명령이 실행될 때 `reader` 에서 찾는다. 새 표는 넣을 node 의 id 를 먼저 정해 함께 알려 주고, 적용기의 `hasElement` 는 그 id 를 있는 것으로 본다. 다른 호출자 중 `bind_element` 와 `document` 를 함께 보내는 곳이 있는지 Phase 2 에서 먼저 센다 — 순서가 바뀌기 때문이다.
- 데이터 작업은 변경 묶음에 함께 담기고 승인은 요청의 끝에서 한 번 묻는다 (사용자 결정 1). 거절하면 묶음 전체를 버린다. ADR-213 의 dispatcher 를 그대로 지난다.
- 승인 창에 바뀌는 열과 지워지는 열을 보인다.
- 필드의 `label` 을 필수로 한다. 예시 값은 라벨과 key 를 함께 보고, 확실하지 않으면 「<라벨> 1」 을 넣는다. `KEY_HINTS` 의 `/name$/` 은 사람을 뜻하는 이름으로 좁힌다.

### Phase 3 — 완료 확인

- 실행 기록 형식 하나를 둔다. 항목은 결과 (바뀜 · 이미 그 상태 · 거절됨 · 실패 · 화면만 · 되돌림) 와 바뀐 요소다. 계획 실행의 `ExecutionRecord` 도 이것을 쓴다.
- 「바뀜」 은 반영한 명령이 건드린 entry 의 앞뒤 값을 key 순서와 무관하게 견줘 정한다. 명령이 비었거나 값이 같으면 「이미 그 상태」 다. 도구의 `success` 와 `affectedElementIds`, history 개수로 정하지 않는다.
- 이 판정은 반영하는 함수 안에 둔다. 모델 없이 처리하는 길과 한 번에 끝나는 명령 (`runCompilerRequest`) 도 같은 함수로 반영한다. `useAgentLoop` 의 「Done.」 은 기록에서 만든 문구로 바꾼다.
- `run_command`도 실제 결과를 쓴다. 이력 이동은 「되돌림」으로 적고 새 변경으로 세지 않는다. 승인 거절·승인 창 부재는 「거절됨」이다. 외부 호출은 전송 성공 여부를 함께 남기고, 전송 뒤 HTTP 오류는 「실패」로 적는다. 정상 전송은 문서 변경 0과 전송 성공을 함께 기록한다.
- 쓰기 시도 0 으로 끝나려 하면 한 번 알린다: 「변경 0건. 변경 요청이었다면 도구를 호출하고, 아니면 그대로 답하라」. 한 요청에 한 번뿐이다. 읽기만 한 경우도 같다.
- 모델의 마지막 글은 승인과 반영보다 먼저 나온다. 반영되지 않았으면 결과 줄을 글 위에 보인다. 다음 사용자 메시지에 실제 결과를 한 줄로 붙여 모델에도 알린다.
- 되풀이 판정: 한 차례의 도구 호출 전체를 key 순서를 맞춰 비교한다. 바로 앞 차례와 같으면 둘째에서 멈춘다. 성공한 생성의 반복도 같은 규칙이다.
- `max-turns-reached` 도 화면에 보인다. 지금은 개발용 기록만 남는다.
- 문구는 i18n 이고 모델의 글과 따로 둔다.

### Phase 4 — 도구와 대화 길이

- 고정 도구 7개 + `describe_tools` + `call_tool`. 나머지 도구의 이름과 한 줄 설명은 `describe_tools` 의 설명에 싣는다.
- `call_tool` 은 안쪽 도구 이름으로 실행기를 찾고 같은 검증 · 승인 · 실행 기록 · 화면 표시를 지난다. 기록에는 안쪽 이름이 남는다.
- `propose_data_change` 는 작업 이름으로 형식을 나눠 돌려준다. 정본은 `modelFacingDataChangeJsonSchema` 그대로다.
- 모델 대화: `B/stores/conversation.ts` 에 화면의 메시지와 별도로 `LLMMessage[]` 를 둔다. `AgentService` 는 보낸 메시지와 받은 응답을 차례대로 넘기고, 다음 요청은 그 배열 + 새 사용자 메시지다. `convertMessages` 로 화면의 메시지에서 되만들지 않는다.
  - Phase 2에서 정제한 호출 ID·공개 인자와 결과의 짝을 유지한다. 그 밖의 응답은 제공업체 원문(`providerContent`)도 함께 둔다. 제공업체가 바뀌면 지금 규칙대로 원문은 쓰지 않고 호출과 결과는 남긴다.
  - 중단된 턴에서 결과가 없는 호출은 「중단됨」 결과로 짝을 채운다.
  - 모델 없이 처리한 편집은 도구 결과로 넣지 않고 다음 사용자 메시지에 한 줄로 적는다.
  - 계획 실행의 단계별 대화는 단계가 끝나면 버린다. 이어지는 대화에는 지금처럼 요청과 답이 남는다.
  - 대화를 비우면 함께 비운다.
- 컴포넌트 상세: 대화가 보낸 type 을 기억하고 새 것만 붙인다.
- 줄이기: 호출과 결과를 한 쌍으로 다룬다. 한도의 70% 에서 오래된 턴을 「요청 → 실행 기록 요약」 으로 바꾼다. 최근 턴 · 이름표 · 실패한 작업은 남기고 보낸 상세의 기록은 비운다. 한도는 Ollama 의 `/api/ps` `context_length`, 없으면 프로파일 값, 둘 다 없으면 줄이지 않고 경고한다.
- 미리 읽기는 G0 이 재사용을 확인했을 때만 넣는다. 사용자가 보내면 취소하고 원격 주소에는 보내지 않는다.

### Phase 5 — 종결

- §5 의 전체 문항, 기준선 대조, 독립 확인.
- [AI 패널 설정](../../reference/AI_LOCAL_ENDPOINT.md) 의 모델 예시 · 메모리 · 컨텍스트 길이를 고친다. 기본 태그 `gemma4:12b` 는 이 Mac 에서 MLX 판으로 실행됐고, Homebrew 설치에 `xgrammar` 파일이 없어 형식 강제가 실패했으며 메모리가 15GB 까지 늘었다. GGUF 판은 8 ~ 10GB 였다.
- CHANGELOG 와 ADR 상태를 고친다.

## 4. 파일

| 자리                                                                                                                                                                                                         | Phase | 바뀌는 것                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- | ------------------------------------------------------------------------------------ |
| `AI/tools/toolFills.ts` · `AI/compiler/toolValidation.ts`                                                                                                                                                    | 1     | 색 변환 · 모든 요소 인자의 해석                                                      |
| `AI/tools/elementRef.ts` · `createElement.ts` · `updateElement.ts` · `deleteElement.ts`                                                                                                                      | 1     | 이름표 · 자식 결과                                                                   |
| `AI/tools/batchDesign.ts` · `runCommand.ts` · `mutationVerification.ts` · `AI/aiWriteHost.ts` · `AI/aiReadHost.ts` · `B/catalogRuntime/aiHost.ts`                                                            | 1     | 변경 묶음 · 비교                                                                     |
| `AI/compiler/compile.ts` · `apps/builder/src/services/agent/executeAgentCommand.ts` · `agentCommandConfirmation.ts` · `B/catalogRuntime/agentHost.ts` · `B/components/overlay/AgentCommandConfirmDialog.tsx` | 1     | 삭제 문장의 길 · 이력 항목을 포함한 대상 기록과 대조 · 승인 창의 대상과 삭제 목록    |
| `B/catalogRuntime/workspace.ts` · `B/catalogRuntime/shortcuts.ts`                                                                                                                                            | 1     | 세 실행 구간의 게시 결과와 단축키 오류 전달                                          |
| `B/panels/datatable/usage/catalogQuickConnectHost.ts` · `B/panels/datatable/utils/quickConnectPlan.ts` · `B/catalogRuntime/catalogDataStore.ts`                                                              | 2     | 공용 명령과 사람의 열 교체 선택 · AI 연결 변환                                       |
| `AI/tools/bindCollection.ts` · `AI/data/dataProposalDispatcher.ts` · `AI/data/dataChangeSummary.ts` · `AI/data/tableSpec.ts`                                                                                 | 2     | 제안의 대상 · 열 명령 · 승인 내용 · 라벨 · 예시 값                                   |
| `AI/tools/index.ts` · `AI/tools/runCommand.ts` · `apps/builder/src/services/agent/executeAgentCommand.ts` · `devAgentEntry.ts` · `recordAgentCommand.ts`                                                     | 2     | 비공개 입력 분리와 거절 경로를 포함한 공개 기록                                      |
| `AI/data/pasteSecrets.ts` · `AI/tools/understandPaste.ts` · `apps/builder/src/services/agent/dataAgentCommands.ts` · `B/panels/datatable/utils/secretVault.ts`                                               | 2     | 제안의 프로젝트 고정 · 인증 값 일괄 추가와 조건부 삭제                               |
| `B/stores/utils/dataChange.ts` · `B/main/CatalogBuilderCore.tsx`                                                                                                                                             | 2     | 반영 직전 대조 · 문서를 닫을 때 취소                                                 |
| `AI/AgentService.ts` · `AI/agents/ExecutorAgent.ts` · `AI/agents/orchestrator.ts`                                                                                                                            | 1 ~ 4 | 비공개 입력 분리 · 실패 위치·대상 고정과 재시도 · 실행 기록 · 알림 · 되풀이 · 줄이기 |
| `B/panels/ai/hooks/useAgentLoop.ts` · `AIPanel.tsx` · `AI/compiler/runtime.ts`                                                                                                                               | 3     | 같은 실행 기록 · 결과 표시                                                           |
| `B/stores/conversation.ts`                                                                                                                                                                                   | 4     | 모델 대화 보관                                                                       |
| `AI/tools/definitions.ts` · `AI/systemPrompt.ts` · `AI/catalog/dynamicInjection.ts`                                                                                                                          | 4     | 고정 도구 · 설명 받기 · 상세 한 번                                                   |
| `apps/builder/src/i18n/messages/{ko-KR,en-US}.ts`                                                                                                                                                            | 1 ~ 4 | 안내문 · 오류문 · 표시                                                               |

## 5. 시험 문항과 판정

§2.1 의 아홉에 아래를 더해 약 20문항이다. 문항마다 3회, 두 모델로 돌린다.

- 색: 8자리 · 그라디언트 · 색 이름 (「파란색」) · 잘못된 값
- 폼: 입력칸 셋 · 기존 폼에 칸 더하기 · 기본 버튼 글자 바꾸기
- 표: 빈 페이지에 새 표 · 기존 표의 첫 연결과 재연결 · 데이터만 만들기 · 승인 거절
- 삭제: 승인 · 거절 · 이 요청에서 만든 요소 지우기 (§2.1 의 삭제 문항도 이제 승인 창을 지난다 — 하니스가 승인한다)
- 완료: 없는 요소를 고치라는 요청 · 할 수 없는 요청 · 이미 그 값인 수정
- 긴 대화: 20턴 뒤 처음에 만든 요소 고치기

판정은 모델의 답이 아니라 문서의 앞뒤 차이로 한다. 표와 폼은 Canvas 와 Preview 표시도 본다. 되돌리기 한 번 뒤 문서가 처음과 같은지 확인한다. 시간은 부하를 함께 적고, 속도 판정은 읽은 token 수를 먼저 본다.

### G1 · G2 회귀 조건

모델의 거짓 완료·모두 실패·되풀이·다음 턴의 전송 배열과 중간 실패는 고정 응답으로 시험한다. G1의 다섯 경로는 한 응답의 독립 호출 여럿, 여러 응답에 걸친 호출, `batch_design`, `run_command.ids`, 계획 실행의 여러 단계다. 승인 대기 중 프로젝트 교체와 열 변경은 실제 `CatalogWorkspace` 둘로 시험한다. Round 1~3의 반례를 먼저 실패하는 시험으로 옮긴다. 아래 조건은 모델별 성공률과 별도로 모두 통과해야 한다.

| 대상                    | 입력과 조작                                                                                                                                                                                                                                                                            | 통과 조건                                                                                                                                                                                                           |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1 · Round 2 h2         | Text A·B에 같은 글자를 쓴다. A 다음 B의 ID가 틀리고 A만 다시 보내거나, 뒤늦게 다른 ID로 바꾼다.                                                                                                                                                                                        | 첫 대상 오류에서 종료한다. 두 요소와 history는 그대로다.                                                                                                                                                            |
| G1 · 값 수정 대조군     | A와 B의 대상이 모두 유효하다. B의 잘못된 색 값 하나를 같은 대상에서 바로잡고 뒤에 남은 C도 처리한다.                                                                                                                                                                                   | A·B·C가 원래 순서로 한 번씩 반영된다. undo 한 번으로 복원한다. 대상·필드 변경이나 C 실패 시 전부 무변경이다.                                                                                                        |
| G1 · 만들기의 값 수정   | 입력칸 A · B 를 만들고 C 가 기다린다. B 의 값 하나가 틀리다. (1) 그 값만 고친다 (2) A 를 다시 보낸다 (3) C 를 먼저 보낸다 (4) B 의 부모나 type 을 바꾼다.                                                                                                                              | (1) 은 A · B · C 가 한 번씩, undo 한 번. (2) · (3) · (4) 는 문서와 history 가 그대로다.                                                                                                                             |
| G1 · 데이터의 값 수정   | 재고 데이터 만들기에서 예시 값의 종류 둘이 틀리다. 표 만들기에는 받지 않는 `dataBinding` 이 있다. 이번 시험에서 gemma 가 보낸 인자를 쓴다.                                                                                                                                             | 두 경로가 함께 돌아오고 그 값만 고치면 반영된다. 뺀 `dataBinding` 이 실행 기록에 있다. 승인은 고친 뒤 한 번이다. 필드를 더하거나 줄이면 무변경이다.                                                                 |
| G1 · 삭제의 승인        | 일반 요소 하나를 선택한다. 네 길 (`delete` · 「선택한 요소 삭제해」 · 모델의 `delete_element` · `batch_design` 의 삭제) 을 승인을 거절하도록 두고 각각 실행한 뒤, 승인하도록 두고 반복한다. 한 요청에서 만들고 지우는 경우, 승인 창이 뜬 사이 지워질 요소의 글자를 고치는 경우도 본다. | 거절하면 네 길 모두 승인 요청 1회, 문서와 history 는 그대로, 실행 기록은 「거절됨」 이다. 승인하면 지워지고 undo 한 번으로 돌아온다. 만들고 지운 요청은 승인 요청 0회다. 기다리는 동안 고친 요소는 승인해도 남는다. |
| G1 · 명령의 대상        | A 를 선택하고 모델이 `delete` 또는 `alignLeft` 를 부른다. (1) 요청이 끝나기 전에 선택을 B 로 바꾼다 (2) 승인 창이 뜬 뒤 선택을 B 로 바꾸고 승인한다 (3) 선택은 두고 A 의 글자를 고친다 (4) 무관한 요소를 고친다 (5) `undo` 를 부른 뒤 사용자가 다른 편집을 한다.                       | (1) · (2) · (3) · (5) 는 실행 0, A · B 와 history 는 그대로이고 이유가 실행 기록에 있다. (1) 은 승인 요청도 0이다. (4) 는 A 에 실행된다.                                                                            |
| G1 · 이력 항목 교체     | A를 선택하고 B의 글자를 고친 뒤 `undo`를 미룬다. 사람이 되돌리고 B에 다른 글자를 써서 깊이를 맞춘다. `redo`도 다른 편집을 되돌려 같은 깊이의 새 항목을 만든다.                                                                                                                         | 두 경우 모두 실행 0, 새 편집과 이력을 보존한다. 항목이 그대로인 대조군은 해당 방향으로 한 번 이동한다.                                                                                                              |
| G1 · 데이터 명령의 대상 | `POST /a` endpoint 의 `data.runEndpoint` 가 승인을 기다리는 동안 같은 id 의 정의를 `DELETE /b` 로 바꾸고 승인한다. 프로젝트를 바꾼 경우와 정의를 그대로 둔 경우도 본다.                                                                                                                | 정의나 프로젝트가 바뀌면 전송 대역의 호출 0, 기록은 「대상이 바뀜」 이다. 그대로면 `POST /a` 한 번이다.                                                                                                             |
| G1 · 반영 뒤의 오류     | 삭제·Text 생성에서 step·history·실행 구독자가 각각 던진다. `undo`·`redo`에서는 step·history 구독자가 던진다. 각 명령에 consumer 취소를 주고 단축키의 `onError`도 거친다.                                                                                                               | 게시되면 「바뀜」 또는 「되돌림」과 전달 오류, 이력 변화 한 번, 준비 취소 0이다. 게시 전 취소면 실패, 문서·이력 그대로, 이미 한 준비만 취소한다. 정상 빈 계획은 「이미 그 상태」다.                                 |
| G2 · 준비 뒤의 오류     | 인증 값 준비를 마친 제안에서 G1의 구독자 오류와 consumer 취소를 대조한다.                                                                                                                                                                                                              | 게시 뒤 오류면 반영과 전달 오류, 준비 취소 0회다. 게시 전 취소면 문서·이력을 유지하고 해당 제안이 추가한 값만 회수한다.                                                                                             |
| G2 · 붙여넣기 원문      | 가짜 인증 표식을 넣은 cURL을 `understand_paste`, `run_command(data.importPaste)`, 개발용 `run`으로 보낸다. 성공·거절·파싱 실패와 명령의 없는 `collectionId`를 포함한다. 모델 대역은 도구 호출에만 표식을 넣고 다음 턴까지 받는다.                                                      | 승인·결과·오류·세션 기록과 다음 턴의 `toolCalls.arguments`·`providerContent`에 표식 0개다. 조건 거절은 승인·준비·반영 0회다. 승인한 정상 제안만 값을 보관한다.                                                      |
| G2 · Round 3 h1         | `title, price` 표를 `sku` 데이터에 재연결한다. 사람의 열 교체를 끄고 켠 경우와 AI를 같은 초기 상태에서 각각 실행한다.                                                                                                                                                                  | 끄면 `title, price`, 켜면 `sku`, AI는 `title, price`다. AI의 기존 데이터 연결은 승인할 `bind_element` 한 건을 유지한다. 각 경로에서 연결과 history는 한 번이다.                                                     |
| G2 · Round 3 h2         | 두 탭이 같은 프로젝트의 빈 보관함에서 같은 이름을 승인한다. 먼저 준비한 쪽의 문서 반영을 보류하고 다른 쪽이 같은 이름과 별도 이름을 한꺼번에 추가한다. 탭 순서를 바꿔 반복한다.                                                                                                        | 충돌한 제안은 별도 이름까지 추가 0건, 문서 변경 0건이다. 먼저 준비한 제안까지 취소하면 보관함이 비고, 성공하면 그 값만 남는다.                                                                                      |
| G2 · 취소 대조군        | 준비 후 다른 탭이 수동으로 값을 바꾸거나 같은 키를 새로 만든 뒤 원래 제안을 취소한다. 같은 이름을 다른 프로젝트에도 둔다.                                                                                                                                                              | 쓰기 ID나 revision이 달라진 행과 다른 프로젝트의 값은 유지한다. 재차 취소해도 결과가 같다.                                                                                                                          |

이번 시험 도구와 원자료는 로컬 `.agent/runs/20261231-local-llm-compare/` 에 있다 (`panel.mjs` · `p_gemma.json` · `p_qwen.json` · `serve4.log`). 커밋되지 않으므로 Phase 0 에서 다시 쓸 도구는 `apps/builder/scripts/` 로 옮긴다.
