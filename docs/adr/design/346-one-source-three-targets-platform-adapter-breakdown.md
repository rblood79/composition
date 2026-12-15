# ADR-346 breakdown — 하나의 소스로 세 배포 형태

> 본문: [ADR-346](../346-one-source-three-targets-platform-adapter.md). 이 문서는 fork 기록 · 갈림점 목록 · 어댑터 모양 · Phase · 파일 · 검증을 담는다. 최초 조사 기준은 `7c51b25`, 리뷰 기준은 `97aab76a37`이다. Phase 0에서 다시 측정한다.

## 1. fork 4 질문 기록

사용자 confirm: AskUserQuestion 2026-12-13 「세 형태 전부 1개 ADR」 · 2026-09-23 「저장만 1개 ADR」 (ADR-235 에서 Electron 분리).

| #   | 질문                   | 답                                                                                                                                                                                                                                                                             |
| --- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | base / 응용 분류       | ADR-235 (저장 형식 · 자산 저장소) 가 base, 이 ADR 이 응용 (배포 형태). 이 ADR 안에서는 platform 어댑터 · 빌드 대상 (Phase 1) 이 base 이고 확장 · Electron (Phase 2 · 3) 이 응용 — 한 ADR 의 Phase 순서로 묶는다.                                                               |
| 2   | schema 직교성          | 직교. 이 ADR 은 문서 스키마 · 형식 v2 · contract 버전을 바꾸지 않는다 (HC7). 폴더 소유권은 로컬 연결 DB에서 관리하고 ADR-235의 `V2DirectoryTarget`을 사용한다.                                                                                                                 |
| 3   | 선행 전제 reverse 검증 | ADR-235 대안 D (SQLite · PGlite) 기각이 이 ADR 에서도 유효한가 — 유효. 세 형태 모두 Chromium 이라 IndexedDB 가 같고, 형태별 DB 를 두면 HC2 (소스 1벌) 가 깨진다. 「웹이 먼저, Electron 이 뒤」 순서도 코드로 확인: 저장 계층 (`lib/db/indexedDB/adapter.ts`) 은 형태를 모른다. |
| 4   | 판독 전에 전제 검증    | 위 1 ~ 3 을 작성 시점에 답했다. 판독 (`/review-adr 346`) 은 본문 정합만 본다.                                                                                                                                                                                                  |

세 형태를 ADR 셋으로 나누지 않은 이유: 어댑터 인터페이스의 능력 목록은 응용 둘의 요구로 정해진다 — 따로 두면 어댑터 ADR 이 소비자 없이 닫힌다.

## 2. 갈림점 목록

본문의 최초 조사에 Round 1의 실제 호출 경로를 더했다. 파일 경로는 별도 표기가 없으면 `apps/builder/` 기준이다. W는 웹, X는 확장, D는 desktop이다.

| 기능             | 현재 위치                                                                                                                                                                | 적용 계약                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| 빌드             | 루트 `turbo.json:4–8`, `.github/workflows/deploy.yml:73–87`, `vite.config.ts:295–319`                                                                                    | §3.1 대상별 캐시·출력. W만 Pages 404 복사                   |
| 시작 경로        | `src/main.tsx:112–128`, `vite.config.ts:242`, `src/staticShell/staticShell.ts:59–98`                                                                                     | W·D history, X hash. 같은 규칙으로 초기 셸과 라우터 구동    |
| 외부 요청        | `src/builder/stores/utils/dataActions.ts:629–720`, `useExecutionPolicyScheduler.ts`, `CatalogPreviewFrame.tsx:187–189`                                                   | 시험·auto·interval·Preview 진입 시 Builder 실행도 §3.2 적용 |
| AI               | `src/services/ai/providers/{LLMProvider,agentProfiles,byokKeyStore,OpenAICompatibleProvider,AnthropicProvider}.ts`, `AgentProfileSettings.tsx`                           | 키 이름과 origin을 결속하고 기존 원격 직접 호출 차단 유지   |
| endpoint 비밀    | `src/builder/panels/datatable/utils/secretVault.ts`                                                                                                                      | W·X 로컬 vault, D main 소유. 실행 기록과 문서에는 참조만    |
| 폴더             | `src/lib/assets/projectDirectoryLink.ts`, `projectLocalEviction.ts`, `src/builder/main/useCatalogProjectFiles.tsx`, `headerMenu/headerMenuActions.ts:97`                 | W·X FSA와 D Node가 §3.3을 공유                              |
| 배포 복구        | `src/builder/main/staleDeployRecovery.ts`, `CatalogBuilderCore.tsx:119`                                                                                                  | W만 version.json 비교. lazy 패널 자체 복구는 유지           |
| Publish          | `src/builder/main/openCatalogPublish.ts:8–32`, `apps/publish/src/{App.tsx,catalogProject.ts}`                                                                            | W 디렉터리 주소, X·D HTML 파일. D 전용 창                   |
| Preview          | `src/builder/workspace/canvas/catalog/CatalogPreviewFrame.tsx`, `src/preview/{index.tsx,customFontStyle.ts,catalog/catalogPreviewApp.ts,catalog/catalogPreviewWheel.ts}` | W·X 같은 출처, D 다른 출처. §6에서 메시지와 자산 공급 정의  |
| 프록시 추가 조사 | `packages/shared/src/hooks/useCollectionData.tsx:360`                                                                                                                    | U2에서 실행 주체를 확인한 뒤 Builder 요청이면 어댑터 경유   |
| 저장소 설명      | `src/lib/db/index.ts:6,38`                                                                                                                                               | 낡은 PGlite 계획 주석 정리                                  |

공유하는 부분은 CatalogGraph, v2 파일, Builder IndexedDB와 자산 저장소, 기본 폰트·아이콘·Canvas warmup의 base 상대 경로, 라이선스 검증이다. Preview·Publish에서 직접 실행하는 `executeCollectionEndpoint.ts`, `tableAsyncRequest.ts`와 업로드는 브라우저 전송 경로를 유지한다.

## 3. 어댑터 계약

`apps/builder/src/platform/`에서 빌드 시 Vite alias로 구현 하나만 선택한다. 소비자에게 target 판별 값을 주지 않는다. 아래는 소비자가 받는 능력이다. main과 교환하는 메시지는 §3.2와 §6에서 별도로 제한한다.

| 능력      | 경계                                                                                                                                                                   |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 요청      | `request(plan, signal): Promise<Response>`와 사용자 조작에서의 `approveDestination`. plan은 용도·목적지·비밀 참조·미치환 요청·제한 시간이다. stream과 취소를 보존한다. |
| 비밀      | `save`, `remove`, `describe`로 승인 origin·참조·revision·보관 가능 여부 관리. 소비자에게 원문을 돌려주는 get은 없다.                                                   |
| 폴더      | `importCopy`는 읽기 전용. `createOwned`와 `reopenOwned`만 쓰기 세션을 발급한다. `V2DirectoryTarget`은 잠금 안에서만 사용한다.                                          |
| 앱        | 버전과 `checkStale`. W 외에는 current를 반환한다.                                                                                                                      |
| 창·프레임 | `openPublish(prepare: () => Promise<string>): Promise<void>`는 검증한 프로젝트 JSON 준비 시점을 제어한다. `preview`는 진입 URL·상대 origin·자산 공급 방식을 제공한다.  |

### 3.1 대상과 초기 화면 (m1·m2·m4)

- `COMPOSITION_TARGET` 미지정은 web, 유효한 명시값은 web·extension·desktop이다. 다른 값은 빌드 오류다. [Turbo strict 모드](https://turborepo.dev/docs/crafting-your-repository/using-environment-variables#strict-mode)에서 값이 전달되고 해시에 들어가도록 Builder의 세 빌드 task 모두 `env: ["COMPOSITION_TARGET"]`를 선언한다. passThroughEnv만 쓰지 않는다.
- W는 기존 `build`와 `dist/**`, X·D는 Builder의 `build:extension`·`build:desktop`과 각각 `dist-extension/**`·`dist-desktop/**`를 사용한다. 루트 스크립트와 CI가 해당 대상 값을 설정한다. task와 대상 불일치는 Vite 호출 전에 실패시킨다. 각 task는 기존 의존 빌드를 보존하며 HTML 세 개·public 리소스·Vite 설정·src와 참조한 외피 설정을 입력에 포함한다. 외피 패키징은 자기 출력만 읽고 Pages는 웹 dist만 배포한다.
- 한 설정에서 base와 경로 해석 함수를 내고 React Router와 초기 셸에 함께 주입한다. W는 production `/composition/` 또는 dev `/`에서 basename을 제거하고 D는 루트 history를 쓴다. X는 `/index.html#/builder/demo?x=1`에서 fragment의 경로 `/builder/demo`를 읽는다. 빈 hash는 대시보드다. 외부 파일로 낸 X 셸 script도 셸 노드 직후 동기 실행한다. Builder 경로에서 마운트 전에 저장 themeMode와 uiScale을 적용하며 다른 경로에서는 셸을 제거한다.
- G1은 세 HTML에서 정적·동적 import와 재수출을 따라가는 운영 그래프를 검사한다. alias 해석 뒤 platform 밖의 Node 내장 모듈·Electron import, 실제 전역 chrome·desktop bridge 접근을 검출한다. 지역 변수나 도달하지 않는 테스트·도구는 제외한다. 운영 코드가 테스트를 import하면 검사에 포함한다. W 산출물에 다른 구현 모듈이 없어야 한다.
- 웹 배포 간에는 해시가 붙은 파일명을 논리 진입점으로 매핑하고 buildId를 제외해 base·진입점·경로·참조 파일 존재를 비교한다. 같은 빌드 안에서만 index.html과 404.html이 바이트 단위로 일치해야 한다.

### 3.2 요청·비밀·중지 (h5·h6·m3)

1. **승인** — 사용자가 저장한 endpoint 또는 AI profile별로 용도·프로젝트 또는 profile ID·정규화한 정확한 origin(스킴·호스트·유효 포트)을 기록한다. 등록과 키 승인은 별개다. 주소 변경·삭제 시 이전 승인을 폐기한다. 문서 가져오기·AI 수정·auto·interval은 등록을 만들 수 없다. 승인 없이 실행하면 전송을 보류하고 직접 승인할 위치를 표시한다. X의 host 권한은 별도 필요조건이다.
2. **결속** — endpoint는 프로젝트와 이름, AI는 credentialRef에 각각 승인 origin과 revision을 저장한다. A와 B가 모두 등록되어도 A의 키를 B에 쓰지 않는다. origin 없는 기존 값이나 주소 변경은 사용자가 직접 재입력·승인할 때까지 차단한다. 기존 AI 세션 기본값·명시 opt-in·철회 시 영속값 삭제를 유지한다. 비밀 원문과 승인 정보는 프로젝트·복사본·AI 문맥·로그·Preview에 넣지 않는다.
3. **요청 구성** — `agentProfiles.resolveProvider`와 registry는 저장 키를 읽지 않고 인증 참조와 요청 함수를 넘긴다. OpenAI 호환 Bearer와 Anthropic x-api-key 모두 전송 직전 어댑터에서 구성한다. `assertBrowserCallAllowed`의 ADR-134 HC13을 주입 전에 유지한다. 원격 AI의 새 허용은 이 ADR 범위 밖이다. `dataActions`도 원문 치환 전 plan을 넘긴다. 기존 apiRuns 마스킹과 secret revision 기반 캐시 무효화를 유지한다.
4. **전송** — 전송 주체가 모든 참조의 승인 범위를 검사하고 URL·헤더·본문을 치환한 다음 최종 URL을 다시 파싱해 origin을 대조한다. 미해결 참조는 거부한다. W의 dev 프록시까지 비밀 요청에는 `redirect: "error"`를 끝까지 적용한다. X는 권한 확인 뒤 같은 제약으로 직접 전송한다. 비밀 없는 요청도 등록 대상 밖으로 자동 재전송하지 않는다.
5. **D의 신뢰 경계** — main이 관리하는 승인 목록은 §6의 발신자 검사와 main 소유 확인창에서 실제 목적지·용도 확인을 거친 경우에만 바꾼다. renderer가 보낸 승인 플래그나 목록은 받지 않는다. main은 HTTPS 또는 명시적으로 승인한 로컬 loopback HTTP만 받는다. 기존 로컬 AI 정책과의 교집합을 적용한다. 비밀은 main이 세션에 보관하고 영속화 요청 시 [safeStorage](https://www.electronjs.org/docs/latest/api/safe-storage)로 보호한다. 암호화 불가 또는 Linux `basic_text`면 영속화를 거절하고 알린다.
6. **D의 요청 메시지** — `request.start`는 requestId·용도·승인 레코드 ID·미치환 URL/메서드/헤더/본문·인증 참조·timeout만 받는다. main이 레코드 및 참조를 직접 조회해 4번 검사를 하고 모든 대행에 redirect error를 강제한다. 임의 인증 헤더·redirect 옵션·carriesSecret 주장은 신뢰하지 않는다. 응답은 상태와 허용 헤더, 순서가 있는 바이트 조각, 종료 또는 오류로 전달한다. SSE의 첫 조각을 전체 응답 전에 소비할 수 있어야 한다.
7. **취소** — `dataActions.ts:696–710`의 endpoint 제한 시간(기본 30초), `useAgentLoop`와 `AgentService`의 중지 signal, 응답 reader 취소를 연결한다. 시작 전 abort면 보내지 않는다. D는 발신 창·프레임·요청 ID별로 main의 AbortController와 타이머를 등록한다. 중복 ID와 타 창 취소는 거부한다. `request.cancel`·기한 만료·navigation·창 종료 시 fetch와 reader를 중단한다. 정상 종료도 타이머·구독·맵을 정리한다. 늦은 조각은 버리고 종료는 한 번만 알린다.

### 3.3 폴더 소유권과 가져오기 (h1·h2)

**사본과 원본 분리.** 형태 간 이동의 가져오기 입구에서는 다른 설치에서 만든 폴더와 zip을 읽기 전용으로 열어 새 프로젝트 ID로 가져온다. 기존 프로젝트의 명시적 파일 교체 동작과 구분한다. 원본에 LinkRecord를 만들지 않으며 현재 프로젝트의 연결도 물려받지 않는다. 사본을 연결할 때는 새 쓰기 루트를 만든다. 이 규칙을 폴더 선택·헤더 동작·자동 연결 모두에 적용한다.

- 사용자가 고른 부모 아래에 형태별 구분자와 설치·연결별 난수 ID로 전용 하위 폴더를 만든다. 기존 작업 폴더 안에 중첩해 만들지 않는다. D는 main에서 비재귀 mkdir로 충돌을 거절한다. W·X의 [getDirectoryHandle](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemDirectoryHandle/getDirectoryHandle)은 기존 항목도 반환한다. 기존 이름을 재사용하거나 빈 디렉터리라는 사실만으로 쓰기를 허용하지 않는다. 소유 여부가 불명확하면 쓰지 않는다.
- 로컬 연결 DB에 설치·프로젝트·연결 ID, handle 또는 main의 불투명 표식, 기준 revision·mtime을 보관한다. 동일 설치의 동일 소유자가 같은 디렉터리임을 확인해야 재연결한다. 기존 웹 연결은 저장된 handle을 `isSameEntry`로 대조하고 중복 연결 여부를 확인한다. 소유권을 입증하지 못한 구형 연결은 새 전용 폴더에 사본으로 연결한다. 새 설치·소유권 유실·중복·다른 대상은 사본 가져오기만 허용한다. 권한 재승인과 명시적 덮어쓰기도 소유권을 대체하지 못한다.
- [Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API)는 origin 안에서만 유효하다. 루트 분리 후 W·X는 연결별 exclusive lock, D는 단일 앱 인스턴스의 main에서 실제 루트별 배타 실행을 사용한다. 기존 프로젝트 열림 shared lock은 비우기 방지용으로 유지한다. 잠금 안에서 활성 표식·쓰기 허용 상태·요청 시 캡처한 revision/mtime을 연결 DB와 디스크 양쪽에 다시 대조한다. 불일치·잠금 불가 시 쓰지 않는다. 충돌 후 소유자가 덮어쓰기를 선택해도 확인 당시 세대가 달라지면 다시 충돌시킨다.
- 잠금은 `nextV2Revision`부터 `writeV2Directory`의 part·세대 기록·manifest 전환·정리와 연결 DB 갱신까지 유지한다. D는 main의 로컬 소유권 기록을 기준으로 세대를 확정하며 renderer의 연결 정보는 그 결과를 반영한다. 연결 해제·비우기도 같은 순서로 직렬화한다. 중단으로 디스크만 전진하면 재개 시 충돌로 처리한다. ADR-235의 파일 형식은 유지한다.

**적용 성공 시점.** `projectDirectoryLink.ts:451–471,658–670`의 읽기와 연결 갱신을 분리한다. 기존 소유 폴더의 open·restore와 새 사본에 다음 순서를 적용한다.

1. 예약된 쓰기를 취소하고 진행 중인 쓰기를 끝낸 뒤 적용 중 상태를 로컬에 남긴다. 기존 conflict·cleared와 마지막 성공 세대는 보존한다. 재시작·권한 갱신·강제 쓰기·비우기도 적용 중에는 중단한다.
2. 후보 세대와 자산 해시, 문서 형식·계약을 검사한다. 읽기만으로 lastRevision·lastModified·synced를 변경하지 않는다. `importCatalogProjectContent`의 저장소 교체가 성공하고 새 workspace가 그 문서를 로드했음을 확인한다. 현재 `useCatalogProjectFiles.tsx:69,193–219`의 void reopen은 로드 완료를 기다릴 수 있도록 변경한다.
3. 같은 연결·프로젝트·세대인지 잠금 안에서 다시 확인한 뒤에만 연결 DB에 기준값과 동기화 상태를 함께 기록하고 쓰기를 재개한다. 사본은 새 프로젝트에만 확정한다. 실패·중단 시 기존 conflict 또는 cleared를 유지하고 자동 재개를 막는다. 사본 가져오기 실패는 불완전한 프로젝트를 노출하지 않는다.

## 4. Phase

| Phase | 구현과 종료 조건                                                                                          | Gate                    |
| ----- | --------------------------------------------------------------------------------------------------------- | ----------------------- |
| 0     | §2 실측 갱신, §7 조사, 웹 배포의 정규화 기준선, 결정 1·8 확정                                             | G0                      |
| 1     | 공통 어댑터와 W, 대상별 빌드 설정·그래프 검사. 요청·키·폴더 수리와 공통 반례를 먼저 고정. U1·U2 결함 수리 | G1, G3 웹, G6 공통 저장 |
| 2     | X manifest·탭·권한·hash 셸·Publish·빌드 및 실제 로드. 결정 4·5·7 적용                                     | G2, G3, G5, G6 확장     |
| 3     | D main·preload·역할별 origin·요청 수명·키 보호·전용 폴더·Publish·패키징. 결정 2·3·6·7 적용                | G2, G3, G4, G6 desktop  |
| 4     | 캐시 전환과 양방향 v2 교환, cross-check, push: main 빌드 job·README·CHANGELOG·첫 실행 안내                | G6 통합                 |

Phase 1의 h2 (읽기와 확정 분리 · 적용 중 쓰기 차단)와 h5 중 AI 키의 origin 결속 · redirect 차단은 2026-12-15에 선행 수리됐다 (`projectDirectoryLink.ts` · `byokKeyStore.ts` · `LLMProvider.ts`). Phase 1은 나머지 (h1 소유 루트와 배타 쓰기 · endpoint 승인 기록 · 요청 어댑터 · `reopen` 로드 대기)를 다룬다.

사용자 결정 1은 어댑터 → 확장 → Electron으로 확정됐다 (2026-12-15). 결정 8의 appId 도메인만 열려 있고 Phase 3 패키징 착수 전에 정한다. 결정 7은 먼저 진행하는 외피에서 확정한다. 어댑터까지만 진행하면 Phase 1 뒤 Accepted에 머물고 미구현 외피의 게이트는 열어 둔다.

## 5. 파일 변경 예상

§2의 호출처와 아래 경계를 Phase 0에서 확정한다.

| 구분    | 경로와 책임                                                                                                                                                                                                     |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 공유    | `apps/builder/src/platform/{index,types,web,extension,desktop}.ts`와 인접 테스트, `vite.config.ts`, `src/staticShell`, 라우터, §2의 AI·데이터·폴더·창·Preview 소비자                                            |
| 저장    | `src/lib/assets/{projectDirectoryLink,projectLocalEviction}.ts`, `src/builder/main/useCatalogProjectFiles.tsx`, 연결 DB와 헤더 UI. `packages/shared/src/assets/formatV2.ts`의 현행 계약에 대한 경쟁·복구 테스트 |
| 확장    | `apps/extension/{package.json,manifest.json,src/background.ts,scripts/build.mjs}`·아이콘·로드 하니스                                                                                                            |
| desktop | `apps/desktop/src/{main,preload,protocol,requestRelay,directoryTarget,secrets,publish}.ts`·패키징·창/IPC/폴더 테스트. `apps/publish/src/App.tsx`의 임시 소스 처리                                               |
| 운영    | 루트와 Builder의 package.json, `turbo.json`, `.github/workflows/deploy.yml`, 형태별 하니스, README·CHANGELOG                                                                                                    |

보호 파일 `apps/builder/public/license`는 변경하지 않는다. 배치 방식은 사용자 결정 7이다.

## 6. 창과 프레임 (h3·h4·h7)

### 확장과 웹

X는 manifest_version 3, 고정 key, action 클릭 시 `chrome.tabs.create({ url: "index.html" })`, unlimitedStorage를 사용한다. 사용자 결정 5의 권장안은 `optional_host_permissions`에서 HTTPS·localhost 범위를 선언하고 등록 조작에서 해당 host만 요청하는 방식이다. 개별 비밀의 포트 검사는 §3.2를 따른다. 확장 페이지 CSP는 `script-src 'self' 'wasm-unsafe-eval'; object-src 'self'`다. 원격 코드와 콘텐츠 script를 추가하지 않는다. endpoint 시험 시 CORS 허용 헤더가 없으면 실제 사이트에서 차단될 수 있음을 경고한다.

W·X의 Preview는 같은 origin과 기대 source 확인을 유지한다. W Publish는 base 아래 `publish/`, X는 `/publish/index.html`에 연다. 두 형태에서만 사용자 클릭 안에 탭을 확보하고 opener를 끊은 후 준비된 JSON의 blob URL을 project 쿼리로 전달한다. 닫을 때까지 URL을 유지하고 실패·닫기 때 해제한다.

### Electron 경계

- 같은 dist를 standard·secure·supportFetchAPI·stream이 설정된 프로토콜로 제공한다. Builder·Preview·Publish의 서로 다른 고정 host와 [세션별 handler](https://www.electronjs.org/docs/latest/api/protocol)를 등록한다. 각 역할에 필요한 진입 파일과 정적 자산만 제공한다. dist 밖 경로와 알 수 없는 파일은 거부한다. Builder의 정상 history 경로만 index.html로 복귀한다.
- 모든 창에 contextIsolation·sandbox·webSecurity를 켜고 nodeIntegration을 끈다. Builder 주 프레임에만 preload를 둔다. [about:blank의 설정 상속](https://www.electronjs.org/docs/latest/api/window-open)을 피하도록 renderer가 여는 창은 기본 거부한다. 부모·최상위·하위 프레임의 navigation과 redirect를 역할별 경로로 제한한다. 사용자 문서에서 Builder 페이지를 프레임으로 열 수 없게 한다.
- preload 승인 목록은 `destination.approve/revoke`, `request.start/cancel`과 해당 요청 전용 응답 구독·해제, `secrets.save/remove/describe`, `directory.importCopy/createOwned/reopenOwned/readGeneration/commit/disconnect`, `publish.open`, `app.version`이다. 원문 조회·임의 채널·임의 파일 경로 API는 제공하지 않는다. main은 [각 IPC 발신자](https://www.electronjs.org/docs/latest/tutorial/security#17-validate-the-sender-of-all-ipc-messages)의 살아 있는 webContents, 정확한 Builder 주 프레임·origin·허용 경로, 인자와 소유권을 대조한다. 하위 프레임·다른 창·이전 세션은 거절한다.
- D의 디렉터리 표식은 main이 보관한 실제 루트에 묶는다. main 내부에서만 Node `fs` 기반 `V2DirectoryTarget`을 사용한다. 생성·조회·교체·정리 대상은 v2의 parts·assets·manifests와 manifest.json으로 한정한다. 경로 이탈과 심볼릭 링크를 거절한다. readGeneration은 연결의 검증된 한 세대만 반환한다. commit은 예상 기준값과 문서·자산을 받아 §3.3의 잠금 안에서 다음 세대를 만든다.
- **외부 링크** — 새 창·`_blank`·navigation 경로 모두 기본 거부한다. 외부 열기는 main에서 파싱한 사용자 정보 없는 절대 HTTPS 주소에 한해 실제 사용자 조작과 main 확인창의 정확한 목적지 승인이 있을 때만 OS에 전달한다. 승인할 수 없는 경로에서는 열지 않는다. 취소·자동 호출·mailto·tel·file·사용자 정의 스킴·파싱 오류는 OS 호출 0이다. 내부 라우트는 앱 안에서 처리한다. [Electron 외부 URL 보안 지침](https://www.electronjs.org/docs/latest/tutorial/security#15-do-not-use-shellopenexternal-with-untrusted-content)

### Electron Preview와 Publish

1. **Preview** — Builder는 전용 Preview origin의 `/preview.html?catalog=1&compare=1`을 연다. `CatalogPreviewFrame`의 모든 송수신은 Preview origin과 해당 iframe의 contentWindow를, `catalogPreviewApp`과 `catalogPreviewWheel`은 Builder origin과 window.parent를 기준으로 삼는다. 상대 origin은 빌드 설정에서만 얻는다. 와일드카드와 메시지 자체가 주장하는 origin은 허용하지 않는다. READY 이후 snapshot·delta·재동기화·데이터·테마·상태 보고·터치·선택·휠 모두 동일하게 적용한다.
2. **자산** — D의 `src/preview/index.tsx`와 `customFontStyle.ts`는 Builder IndexedDB나 storage 이벤트에 의존할 수 없다. 검증된 채널로 현재 문서와 사용 폰트가 참조한 자산 바이트·폰트 등록 정보만 초기 및 변경 시 전달한다. Preview가 자신의 blob URL을 생성하고 교체·종료 시 해제한다. 새 READY에는 최신 세트를 다시 보내고 이전 세션의 응답은 폐기한다. 임의 저장소 조회를 제공하지 않는다.
3. **Publish** — `publish.open`은 검증된 독립 프로젝트 JSON을 받는다. main이 opener·preload 없는 전용 BrowserWindow와 창마다 격리된 비영속 세션을 만들고 `/publish/index.html`을 직접 로드한다. 해당 세션의 읽기 전용 메모리 리소스를 같은 origin의 상대 주소로 `?project=`에 넣는다. 다른 세션에서 접근할 수 없고 디스크 캐시와 로그에 남기지 않는다. `apps/publish/src/catalogProject.ts`가 검증하고 자산을 복원한다. `App.tsx`는 이 임시 소스를 설치 가능한 manifestStartUrl에서 제외한다. 창을 새로고침해도 읽을 수 있게 유지하고 생성 실패·창 종료 시 폐기한다.

## 7. Phase 0 조사와 외피 검증

초기 조사에서 확인한 사실과 실제 외피로만 판정할 수 있는 항목을 구분한다. Phase 0에 외피가 없으면 실기 결과를 미검증으로 기록하고 아래 종료 게이트에 남긴다.

| ID  | Phase 0에서 확인할 내용                                                                   | 종료 검증                              |
| --- | ----------------------------------------------------------------------------------------- | -------------------------------------- |
| U1  | 웹 base 아래 Preview 요청과 실제 응답 확인                                                | G1 깊은 링크에서 Preview 부팅          |
| U2  | useCollectionData의 /api/proxy 분기 호출자와 실행 주체 추적                               | G1 배포판의 해당 경로 또는 미도달 증거 |
| U3  | 설치 CanvasKit 글루와 두 WASM 초기화의 CSP 요구                                           | G5 실제 확장 로드                      |
| U4  | 최소 MV3에서 /publish/ 실패와 /publish/index.html 성공 확인. D의 main 직접 생성 설계 대조 | G4·G5 실제 프로젝트와 재로드           |
| U5  | endpoint vault의 origin·revision과 AI 키 저장 및 정리 호출자 조사                         | G3 키 재승인과 main 보호 저장          |
| U6  | persist·Storage Buckets 사용 위치 확인                                                    | G5 확장 상태 표시                      |
| U7  | Web Locks와 FSA 의존성 조사. D는 Node 대상 사용                                           | G2·G6 재연결 및 경쟁 쓰기              |

## 8. 검증 매핑

각 행은 구현 단계의 필수 판정이다. G3·G6의 공통 조건은 Phase 1부터, 외피별 조건은 해당 Phase에서 검사한다. G3은 형태별 unit과 실제 로컬 서버 요청을 모두 실행한다. 기존 실패 기록은 [설계 리뷰 Round 1](../reviews/346.md)에 있다. 구현 후에는 어댑터의 결속 검사 또는 main의 최종 검사를 각각 제거하고 해당 반례가 실패하는지 확인한다. main 검사 검증에는 renderer를 거치지 않는 IPC 테스트를 사용한다.

| Gate         | 입력과 실행                                                                                                                              | 독립 판정 기준                                                                                                                                                                                   |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| G0           | 빌드 전 웹과 배포 URL·호출 경로 수집, 결정 1·8 확인                                                                                      | 실제 deploy와 §7 항목별 판정·이관 게이트                                                                                                                                                         |
| G1 (m1·m2)   | 미지정과 명시 web, 캐시 없는 재빌드, 세 task dry-run. 테스트 전용 node: 사용과 운영 모듈에 주입한 위반을 대조                            | §3.1의 웹 경로·실파일·같은 빌드 404 일치. 테스트만 통과, 운영 위반은 실패. 대상 값 전달·해시·출력이 분리됨                                                                                       |
| G2           | 같은 설치에 판 올림. 프로젝트·이미지·연결이 있는 상태에서 재시작                                                                         | Chrome 계산 ID 및 실행 origin·partition, 이전 프로젝트 ID·자산 해시·연결 복원                                                                                                                    |
| G3 (h5·h6)   | endpoint와 AI 두 인증 방식에서 A·B 모두 승인 후 A 키로 B 요청, 포트 변경, 기존 미결속 키, 미등록 auto, A→B 302·307, D renderer 검사 제거 | 로컬 두 서버에서 거절 요청 0·redirect 후속 요청 0. 정상 A 요청만 인증 수신, B 재승인 뒤 B 허용. 원격 AI 직접 fetch 0. main이 임의 등록·권한 없는 발신자를 거부하고 보호 저장 불가 시 평문 파일 0 |
| G3 (m3)      | 지연 HTTP·SSE 첫 조각 이후 중지, 제한 시간, 창 종료. 다른 요청도 병행                                                                    | 서버에서 해당 연결 종료, 다른 요청 유지, 종료 통지 최대 1회, 남은 controller·타이머·구독 0                                                                                                       |
| G4 (h3·h4)   | 실제 창 설정·노출 목록, 자식 자체·parent·opener·다른 창 IPC, 잘못된 source와 origin 각각, 미승인 링크 및 승인 HTTPS, Preview 재로드      | 권한 접근·미승인 OS 호출 0, 승인한 목적지만 1회. READY·delta·Compare 휠/선택·이미지와 업로드 폰트 교체 및 재로드 성공                                                                            |
| G4·G5 (h7)   | 이미지와 폰트가 있는 두 번째 페이지에서 Publish 열기→새로고침→닫기                                                                       | 실제 Publish의 프로젝트 ID·현재 페이지·이미지 decode·폰트 로드 일치. 오류 페이지와 Builder fallback은 실패. D의 타 세션 조회 거절과 종료 후 리소스 폐기                                          |
| G5 (m4)      | 실제 MV3에서 부팅→Canvas→Preview→저장, hash 깊은 링크 새로고침. 마운트를 지연하고 대시보드도 확인                                        | 앱 마운트 전 Builder 셸 표시와 저장 테마·배율 일치, 대시보드 셸 없음. WASM·lazy 패널 CSP 위반 0, CORS 경고·저장 상태 확인                                                                        |
| G6 (h1)      | 같은 부모에서 두 형태 동시 생성, 외부 원본 연결·덮어쓰기 시도, 동일 연결 두 탭이 같은 기준 세대로 쓰기. A의 parts 기록 뒤 B 시작         | 전용 루트 서로 다름, 외부 원본 쓰기·삭제 0. 동일 연결에서 한쪽 충돌, 실제 디스크를 다시 읽어 성공본과 직전 세대 모두 온전함                                                                      |
| G6 (h2)      | 구형 문서·저장소 교체 실패·로드 중 중단 후 일반 저장 2회와 재시작, 권한 재획득                                                           | 원본 파일 목록·바이트 동일. 기존 conflict·cleared 유지, synced·비우기 금지. 정상 적용 대조군만 쓰기 재개                                                                                         |
| G6 통합 (m1) | 이전 빌드 캐시를 유지하며 W→X→D→W 전환, 생성→이미지→저장→재시작→다른 형태로 zip·폴더 사본 왕복                                           | 실제 대상별 base·셸·진입 파일·배포 폴더 일치, 원본 불변과 가져온 문서·자산 일치. 형태별 cold 시작부터 편집 가능까지 3초 미만 및 Canvas↔Preview cross-check 1종                                   |

스토어 설치·서명본·네이티브 대화상자처럼 자동화로 확인하지 못하는 항목은 사용자 확인 여부와 환경을 명시한다. 미실행은 통과로 계산하지 않는다.
