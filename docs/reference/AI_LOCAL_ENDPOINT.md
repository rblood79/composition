# AI 패널의 로컬 엔드포인트 설정

Builder는 `버튼 생성해`처럼 직접 해석할 수 있는 명령을 모델 호출 없이 처리한다. 복잡한 요청을 모델에 맡기려면 **AI → 고급 모드 → 기본**에서 엔드포인트와 모델을 설정한다. 처음에는 **에이전트 설정 열기**로도 같은 화면에 들어갈 수 있다.

## Ollama 연결

1. Ollama가 실행 중이면 기존 서버를 사용한다. 터미널에서 직접 시작할 때는 `ollama serve`를 실행한다.
2. 다른 터미널에서 도구 호출을 지원하는 모델을 준비한다. 예를 들어 [Qwen3 14B](https://ollama.com/library/qwen3:14b)를 쓰려면 `ollama pull qwen3:14b`를 실행한다. [Ollama CLI](https://docs.ollama.com/cli)의 `ollama ls`로 설치된 모델 이름을 확인한다.
3. **기본** 프로파일을 아래와 같이 설정한다. 처음에 적용되는 [로컬 (Ollama) 프리셋](../../apps/builder/src/services/ai/providers/AgentProfileRegistry.ts#L145)은 제공업체와 엔드포인트를 채우고 모델 이름은 비워 둔다. 설치한 모델 이름을 입력하면 자동으로 저장된다. **프리셋을 다시 선택하면 다른 역할을 포함한 기존 프로파일 설정이 덮어써진다.**

| 설정       | 로컬 Ollama 예시                  |
| ---------- | --------------------------------- |
| 제공업체   | OpenAI 호환                       |
| 엔드포인트 | `http://localhost:11434/v1`       |
| 모델       | `qwen3:14b` 또는 설치한 모델 이름 |
| 키 이름    | 비워 둔다                         |

[OpenAI 호환 어댑터](../../apps/builder/src/services/ai/providers/OpenAICompatibleProvider.ts)가 주소 끝에 `/chat/completions`를 붙인다. [Ollama의 호환 API](https://docs.ollama.com/api/openai-compatibility)는 `/v1/chat/completions`에서 요청을 받는다. vLLM, LM Studio, 사내 게이트웨이도 해당 서버의 기본 경로와 스트리밍·도구 호출 지원 여부를 확인한다.

### 연결 확인

[연결 상태](../../apps/builder/src/builder/panels/ai/components/ConnectionStatus.tsx)는 작업별로 배정된 프로파일과 모델을 보여 준다. 서버 연결은 다음 순서로 확인한다. 요청에 따라 페이지가 바뀔 수 있으므로 테스트 페이지를 사용한다.

1. 고급 모드를 닫고 브라우저 개발자 도구의 네트워크 탭에서 `chat/completions`를 필터링한다.
2. `버튼 생성해`는 Builder가 직접 처리하므로 모델 요청이 없어도 정상이다. [두 요청의 처리 경로](../../apps/builder/src/services/ai/compiler/runtime.test.ts)를 비교하려면 이어서 `새로운 영역 만들어`를 보낸다.
3. 로컬 프리셋에서 `POST /v1/chat/completions`가 발생하고 응답에 `data:`로 시작하는 스트리밍 데이터가 들어오는지 확인한다. [어댑터](../../apps/builder/src/services/ai/providers/OpenAICompatibleProvider.ts)는 HTTP 성공 응답에서도 스트림에 `error`가 있으면 오류로 처리한다.

### 컨텍스트 길이

긴 요청에서 컴포넌트 속성이 엉뚱하게 나오면 `ollama ps`의 `CONTEXT`에서 실행 중인 모델에 할당된 길이를 보고 서버 로그에서 입력이 잘렸는지 확인한다. [ADR-134의 2026-08-29 측정](../adr/completed/134-ai-assistant-llm-infrastructure-unification.md)에서는 4,096 토큰일 때 카탈로그가 잘렸고 32,768 토큰에서 같은 요청의 속성이 올바르게 나왔다.

현재 Builder는 [요청별로 카탈로그 상세를 선택](../../apps/builder/src/services/ai/catalog/dynamicInjection.ts)한다. 필요한 길이는 요청과 대화에 따라 달라진다. 메모리 여유가 있다면 Ollama 앱 설정에서 길이를 늘리거나 터미널에서 서버를 시작할 때 `OLLAMA_CONTEXT_LENGTH=32768 ollama serve`처럼 지정한다. [Ollama 컨텍스트 설정](https://docs.ollama.com/context-length)에서 환경별 기본값과 메모리 사용량을 확인할 수 있다.

## 역할별 프로파일

처음에는 **기본**만 설정해도 된다. [에이전트 실행기](../../apps/builder/src/services/ai/createAgentRunner.ts)는 기본 프로파일에 엔드포인트와 모델이 모두 있어야 시작한다.

| 프로파일          | 사용 조건과 역할                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------- |
| 기본 (`main`)     | 계획 프로파일이 비어 있으면 기본 모델이 에이전트 요청을 처리한다.                           |
| 계획 (`planner`)  | 요청을 여러 단계로 나눌지 결정한다. 계획이 한 단계이거나 해석되지 않으면 실행만 진행한다.   |
| 실행 (`executor`) | 계획에 따라 도구를 호출한다. 미설정 시 기본 모델이 맡는다.                                  |
| 검증 (`verifier`) | 여러 단계의 실행 결과를 확인한다. 미설정 시 기본 모델이 맡는다.                             |
| 분류 (`fast`)     | 연결 상태에 분류 작업용으로 표시된다. 현재 계획 분해에는 계획 모델이 제시한 단계 수를 쓴다. |

**계획**이 비어 있으면 **실행**과 **검증**에 모델을 지정해 두어도 **기본** 모델이 단독으로 처리한다. **계획**을 설정하면 [역할별 라우터](../../apps/builder/src/services/ai/routing/AgentProfileRouter.ts)가 실행과 검증에 쓸 모델을 선택한다. [다단계 실행](../../apps/builder/src/services/ai/agents/orchestrator.ts)에서 검증 결과 보완이 필요하면 최대 두 번까지 수정을 시도한다.

## 사내 게이트웨이와 키 보관

브라우저에서 [직접 호출할 수 있는 주소](../../apps/builder/src/services/ai/providers/LLMProvider.ts)는 `localhost`, `*.localhost`, `127.0.0.1`, `[::1]`, `*.local`과 사설 IPv4 주소(`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`)다. 일반 도메인이 사설 IP로 해석되더라도 Builder는 입력한 호스트 이름으로 판정한다.

게이트웨이가 다른 주소로 요청을 넘기는 경우에는 최종 API 주소를 입력한다. [요청 함수](../../apps/builder/src/services/ai/providers/LLMProvider.ts)는 HTTP 리디렉션을 따라가지 않는다.

인증이 필요하면 엔드포인트를 먼저 설정한 뒤 **키 이름**에 식별자를 적고, 새로 나타난 **키 값**에 실제 키를 입력한다. [프로파일](../../apps/builder/src/services/ai/providers/agentProfiles.ts)은 제공업체, 주소, 모델과 키 이름을 브라우저에 저장한다. [키 저장소](../../apps/builder/src/services/ai/providers/byokKeyStore.ts)는 키 이름과 엔드포인트의 출처(프로토콜·호스트·포트)를 함께 확인한다. 같은 이름이어도 포트가 달라지면 다시 입력해야 한다. 같은 출처의 역할마다 다른 키를 쓰려면 키 이름을 다르게 지정한다.

> **현재 설정 화면의 제한** — [프로파일 설정](../../apps/builder/src/builder/panels/ai/components/AgentProfileSettings.tsx)에서 **이 브라우저에 키를 저장합니다**를 켜도 새로 입력한 키 값은 메모리에만 남는다. 새로고침 후 다시 입력해야 한다. 입력란은 포커스를 옮겨도 마스킹된 값을 유지한다. 보관을 끄면 기존 브라우저 저장값은 삭제되며 현재 세션의 메모리 값은 유지된다.

## 문제 해결

| 증상                                                  | 확인할 내용                                                                                                                                                      |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 에이전트 프로파일 미구성                              | **기본**의 엔드포인트와 모델 이름을 모두 입력했는지 확인한다.                                                                                                    |
| `remote-provider-requires-proxy`                      | 직접 호출이 차단된 주소다. 로컬 서버나 허용된 사내 게이트웨이 주소를 확인한다.                                                                                   |
| HTTP 404                                              | Ollama 주소에 `/v1`이 있는지, `/chat/completions`를 중복 입력했는지, 모델 이름이 설치 목록과 일치하는지 확인한다.                                                |
| 터미널에서는 응답하지만 브라우저에서 CORS 오류가 난다 | [Ollama의 허용 출처 설정](https://docs.ollama.com/faq#how-can-i-allow-additional-web-origins-to-access-ollama)에 실제 Builder를 띄운 출처가 포함됐는지 확인한다. |
| 모델이 설명만 하고 편집하지 않는다                    | 선택한 모델과 서버가 도구 호출을 지원하는지, 입력이 컨텍스트를 초과했는지 확인한다.                                                                              |
