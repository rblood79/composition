# ADR-346: 하나의 소스로 세 배포 형태 — platform 어댑터 · 빌드 대상 (웹 · Chrome 확장 · Electron)

## Status

Accepted — 2026-12-15

> 2026-12-14 [설계 리뷰](reviews/346.md) Round 1의 HIGH 7건·MEDIUM 4건을 반영했다. 폴더 소유권과 가져오기 확정, 창과 비밀의 권한 경계, 배포별 진입점과 검증 기준을 개정했다. Round 2는 설계 수리 검증이며 11건 모두 fixed, pending 0이다. 사용자 결정 8건과 구현 게이트는 남아 있다.

> 2026-12-15 리뷰 h2 (폴더 가져오기 거절 뒤 덮어쓰기)와 h5 (AI 키의 origin 결속 · redirect 차단)는 현재 웹 코드에서도 재현돼 이 ADR 착수와 분리해 먼저 수리했다 ([CHANGELOG](../CHANGELOG.md)). 이 ADR에는 h1 (폴더 소유 루트 · 배타 쓰기), endpoint 비밀의 승인 기록, desktop main 대행, `reopen` 로드 완료 대기가 남는다.

> 2026-12-15 Accepted — 사용자 요청 「Accepted로 올리고 커밋 push 까지만」. 설계 리뷰 Round 2 pending 0 · HIGH 전부 fixed, 사용자 결정 1 (어댑터 → 확장 → Electron) 과 결정 8 (appId 도메인만 열림 — Phase 3 패키징 전) 확정. Phase 0 은 아직 시작하지 않았다.

- 사용자 요청: /create-adr (2026-12-13)
- 번호: 작성 때는 345 였다. 같은 시기 다른 세션의 [ADR-345](completed/345-design-system-set-d3-values-and-shape.md) (디자인 시스템 한 벌) 가 먼저 main 에 올라 2026-12-14 에 346 으로 옮겼다 — 내용은 그대로이고 코드 인용만 HEAD `7c51b25` 로 다시 맞췄다.
- 방향을 정한 사용자 원문 — 「현재 최신 리포지토리 기준으로 standalone버전도 병행 가능 한지 분석해줘」 (2026-09-23), 「web브라우저 버전과 electron버전 같이 하나의 소스코드로 사용가능한가」, 「chrome 확장프로그램도 가능 할까」, 「모두 one source로 관리가 가능 한것이지」 (2026-12-13)
- 사용자가 이미 답한 확인
  - 범위 — 「세 형태 전부 1개 ADR」 (AskUserQuestion 2026-12-13): platform 어댑터 · 빌드 대상이 base Phase, Chrome 확장 · Electron 이 같은 ADR 의 응용 Phase.
  - 선행 분리 — 「저장만 1개 ADR」 (AskUserQuestion 2026-09-23, [ADR-235](completed/235-local-project-storage-v2-asset-store-directory-format.md) breakdown §1): Electron 외피는 저장 형식의 응용이라 후속 ADR 로 분리. 이 ADR 이 그 후속이다.
- 선행: [ADR-235](completed/235-local-project-storage-v2-asset-store-directory-format.md) Implemented (형식 v2 · 자산 저장소 · 폴더 연결 — 이 ADR 은 저장 형식과 문서 스키마를 바꾸지 않는다).

## Context

### 문제

composition 은 서버 없이 도는 local-first 빌더이고 지금 배포 형태는 GitHub Pages 웹 하나다. standalone (설치형) 병행을 검토한 결과 웹·Chrome 확장·Electron이 편집·렌더링 코드를 공유하려면 웹에 의존하는 호출을 빌드 설정과 어댑터로 모아야 한다. 다음 표는 `7c51b25`에서 조사한 초기 목록이다.

| #   | 갈림점                   | 현재 코드                                                                                                                                                                                                      | 다른 형태에서                                                      |
| --- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| 1   | 빌드 경로 · 라우터       | `apps/builder/vite.config.ts:319` `base: "/composition/"` · `src/main.tsx:112` `basename` · `:128` `BrowserRouter` · `vite.config.ts:205` Pages 용 `404.html` 복사                                             | 루트 경로. 확장은 서버가 없어 깊은 경로 새로고침이 "파일 없음"     |
| 2   | 외부 API 요청 (빌더)     | `src/builder/stores/utils/dataActions.ts:692` — dev 에서만 `/api/proxy` (`vite.config.ts:154` dev 미들웨어). 배포판은 브라우저 CORS 그대로                                                                     | 확장은 host 권한, Electron 은 main 대행으로 CORS 를 벗어날 수 있음 |
| 3   | 비밀 값 origin 제한      | `dataActions.ts:679` `assertSecretOrigins` — 저장된 비밀은 저장 때의 origin 으로만, redirect 금지 (`src/builder/panels/datatable/utils/secretVault.ts`)                                                        | 대행 경로가 이 검사를 건너뛰면 유출 경로가 생김                    |
| 4   | AI 키 보관               | `src/services/ai/providers/byokKeyStore.ts:14` — 세션 메모리 + opt-in `localStorage`                                                                                                                           | Electron 은 OS 키체인 (`safeStorage`) 가능                         |
| 5   | 프로젝트 폴더            | `src/lib/assets/projectDirectoryLink.ts:620` `showDirectoryPicker` · `src/builder/main/headerMenu/headerMenuActions.ts:97` 기능 감지 · 추상 `V2DirectoryTarget` (`packages/shared/src/assets/formatV2.ts:356`) | Electron 은 Node `fs` 대상으로 권한 재요청 없이 기본 연결 가능     |
| 6   | 옛 배포 복구             | `src/builder/main/staleDeployRecovery.ts` (ADR-244) — `version.json` 대조 뒤 새로고침, 호출 `CatalogBuilderCore.tsx:119`                                                                                       | 스토어 · 자동 업데이트가 대신함 — 의미 없음                        |
| 7   | Publish 새 창            | `src/builder/main/openCatalogPublish.ts:17` `window.open` + `publishEntryUrl(BASE_URL, origin)`                                                                                                                | Electron 은 새 BrowserWindow — 허용 규칙 필요                      |
| 8   | index.html 인라인 script | `vite.config.ts:242` `staticShellPlugin` (ADR-247) 이 인라인 `<script>` 주입                                                                                                                                   | Manifest V3 확장 페이지 CSP (`script-src 'self'`) 위반             |
| 9   | base 를 거치지 않는 경로 | `src/builder/workspace/canvas/catalog/CatalogPreviewFrame.tsx:209` `src="/preview.html?catalog=1&compare=1"`                                                                                                   | 루트가 아닌 base 에서 동작 여부 미확인 (Phase 0 확인 대상)         |
| 10  | 두 번째 프록시 호출      | `packages/shared/src/hooks/useCollectionData.tsx:360` — `/api/proxy` 를 dev 판정 없이 부른다 (주석 「Canvas: proxy 직접 호출」)                                                                                | 살아 있는 경로인지 미확인 (Phase 0 확인 대상)                      |

기존 코드에서 재사용할 부분과 검증이 필요한 가정은 다음과 같다.

- 렌더링 · 저장: CanvasKit · Rust 엔진 WASM, IndexedDB (`assets` 포함), Web Locks, Storage Buckets, `crypto.subtle` — 같은 엔진을 써도 origin과 권한에 따른 차이는 G2·G4·G5에서 확인한다.
- 확장 CSP 소스 조사 (`apps/builder/src` · `packages/shared/src` 기준): `eval` · `new Function` 0건, Worker 0건, iframe `sandbox` · `srcdoc` 0건, Preview 메시지 origin 은 `window.location.origin` (`CatalogPreviewFrame.tsx:99`), `cascadeLayerOrderPlugin` 은 `<style>` 주입이라 무관.
- 미확인: WASM 둘은 확장에서 CSP `'wasm-unsafe-eval'` 이 있어야 하고, `canvaskit-wasm` 의 JS 글루가 그것만으로 도는지는 설치본을 읽어 확인하지 못했다 (작성 환경에 `node_modules` 없음 — Phase 0 확인 대상).
- 사용자 문서의 데이터 요청 (`packages/shared/src/collections/executeCollectionEndpoint.ts:332` · `components/tableAsyncRequest.ts:98`) 은 Preview · Publish runtime 이 브라우저 fetch 로 직접 보낸다 — 퍼블리시된 사이트와 같은 길이라 어댑터 대상이 아니다.
- AI의 `LLMProvider.ts:294–302`는 fetch 주입 전에 [ADR-134 HC13](completed/134-ai-assistant-llm-infrastructure-unification.md)을 검사한다. `agentProfiles.ts:84–87`은 키 이름만 조회한다. 기존 키로 localhost 포트만 바꿔도 같은 Bearer를 구성했다.
- 진입점 셋 (`vite.config.ts:370` — `index.html` · `preview.html` · `publish/index.html`) 과 `import.meta.env.BASE_URL` 로 읽는 파일 (라이선스 `src/auth/license/licenseSource.ts:68` · 폰트 · 아이콘) 의 base를 조정한다. 별도로 MV3에서는 `/publish/`가 실패하고 `/publish/index.html`로 열어야 한다.

### SSOT 3-Domain 판정

배포 · 실행 환경 결정이며 D1 (DOM/접근성) · D2 (Props/API) · D3 (시각 스타일) 의 소속을 바꾸지 않는다. D3 와 닿는 조건 하나: 세 형태가 Chromium에서 같은 렌더링 코드를 사용하므로 Canvas ↔ Preview 대칭 검증 (`apps/builder/tests/parity/` · `tests/adr248-g3/`) 이 그대로 유효해야 한다 — 형태별 시각 분기를 만들지 않는다. [ADR-345](completed/345-design-system-set-d3-values-and-shape.md) 의 디자인 시스템 한 벌도 세 형태가 같은 것을 싣는다 (한 벌의 정본은 저장형 JSON 데이터라 HC6 의 원격 코드 금지와 닿지 않는다).

### Hard constraints

| ID  | 제약                                                                                                                                                                                   | 근거                                        |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| HC1 | 웹 기본 배포 경로 `/composition/`·진입점 셋·Pages 깊은 링크·deploy 유지. 폴더·비밀 값 보호 강화                                                                                        | 기존 웹 배포                                |
| HC2 | 공유 소스 1벌. 대상 선택은 빌드 설정과 platform에 국한하고 운영 앱에서 직접 chrome·Node·bridge 접근 금지                                                                               | 사용자 원문 「one source」                  |
| HC3 | 확장 ID, Electron Builder origin과 저장 partition을 고정하고 Preview·Publish 전용 origin을 분리                                                                                        | IndexedDB·폴더 연결 DB                      |
| HC4 | endpoint 비밀과 AI 키는 최초 승인한 정확한 origin에만 사용. 비밀 요청 redirect 금지. 요청 취소·시간 제한을 대행에도 적용                                                               | ADR-134 HC13 · ADR-212 HC6 · dataActions.ts |
| HC5 | Electron은 contextIsolation·sandbox·webSecurity 켬, nodeIntegration 끔. Builder 주 프레임만 승인된 IPC 사용. Preview·Publish는 부모와 opener를 통해서도 접근 불가. OS 전달은 별도 승인 | R3·R12                                      |
| HC6 | 확장 Manifest V3. 원격 코드·인라인 script·eval 0. CSP는 `script-src 'self' 'wasm-unsafe-eval'`까지                                                                                     | Chrome 확장 정책                            |
| HC7 | 문서 스키마·v2 형식·라이브러리 contract 버전 유지. 원본 쓰기는 한 소유자만, 형태 간 이동은 사본. 가져오기 실패 시 원본 보존                                                            | ADR-235 Decision 3·4                        |
| HC8 | 초기 로드 3초 미만. 웹 번들에서 확장·desktop 전용 구현 제외. 절대 번들 상한 없음                                                                                                       | AGENTS.md 성능 기준                         |

### Soft constraints

- Electron 서명 · 공증과 Chrome Web Store 등록은 외부 계정 · 인증서가 필요하다 (사용자 결정 2 · 4).
- 검증 · 배포 절차가 형태 수만큼 늘어난다. Electron 은 Chromium 보안 업데이트를 따라 주기적으로 올려야 한다.

## Alternatives Considered

### 대안 A: 웹만 유지 (+ PWA 설치)

- 설명: 배포 형태를 늘리지 않고 manifest · service worker 만 더해 설치형 웹으로 둔다.
- 외부 사례: Excalidraw · Photopea (설치형 PWA).
- 위험: 기술(LOW) / 성능(LOW) / 유지보수(LOW) / 마이그레이션(LOW)
- 한계: 외부 API CORS · 키체인 · 폴더 원본 기본 연결을 풀지 못한다. 사용자가 요청한 standalone 이 아니다.

### 대안 B: platform 어댑터 한 층 + 빌드 대상 플래그 + 얇은 외피 둘

- 설명: 갈림점을 어댑터 인터페이스 하나 뒤로 모으고 (구현 셋 — web · extension · desktop), 빌드 대상 값 하나가 base · 라우터 · 끄는 기능을 정한다. 확장은 manifest + 탭 열기, Electron 은 main · preload · 패키징만 따로 둔다.
- 외부 사례: VS Code (web · desktop 을 platform service 층으로 한 소스), Bitwarden clients (web · browser extension · desktop 을 한 monorepo 의 platform 추상으로), Figma desktop (Electron 외피 + 웹 앱).
- 위험: 기술(MEDIUM — Electron 보안 설정 · MV3 CSP · origin 고정) / 성능(LOW) / 유지보수(MEDIUM — 형태 셋의 검증 · 배포) / 마이그레이션(MEDIUM — 기존 연결 소유권 확인 및 origin 없는 키 재승인)

### 대안 C: 형태별 fork 또는 분기 산재

- 설명: 형태마다 앱을 복제하거나, 공유 코드 곳곳에 `if (isElectron)` · `if (isExtension)` 을 둔다.
- 위험: 기술(LOW) / 성능(LOW) / 유지보수(HIGH — 갈림점 10곳이 호출처마다 늘고 기능 변경이 형태 수만큼 반복) / 마이그레이션(MEDIUM)

### 대안 D: Tauri 외피 (OS 웹뷰)

- 설명: Electron 대신 Tauri 로 desktop 을 낸다. 설치본이 작다.
- 위험: 기술(HIGH — macOS WebKit · Linux WebKitGTK 에서 CanvasKit WebGL · 폰트 측정 · CSS 결과가 달라지는데 검증 게이트는 Chromium 전용: `apps/builder/tests/parity/` · `apps/builder/tests/adr248-g3/` · `apps/builder/scripts/g3-failure-ratchet.mjs` 의 실패 기준선) / 성능(MEDIUM) / 유지보수(HIGH — OS 별 대칭 검증 추가) / 마이그레이션(LOW)

### 대안 E: Electron 이 배포된 웹 URL 을 로드

- 설명: desktop 은 브라우저 창 역할만 하고 `github.io` 의 웹 앱을 그대로 띄운다.
- 외부 사례: 초기 Slack · Figma desktop.
- 위험: 기술(HIGH — 원격 콘텐츠에 preload 권한을 주는 구조, 오프라인 실행 불가) / 성능(LOW) / 유지보수(LOW) / 마이그레이션(MEDIUM)
- 한계: origin 이 웹과 같아 사용자 정의 프로토콜 · 폴더 원본의 이점이 없다.

### Risk Threshold Check

| 대안 | HIGH+                | 판정                                              |
| ---- | -------------------- | ------------------------------------------------- |
| A    | 없음                 | 위험은 낮으나 목표 (standalone · one source) 미달 |
| B    | 없음 (MEDIUM 3)      | 채택                                              |
| C    | 유지보수 HIGH        | 기각                                              |
| D    | 기술 · 유지보수 HIGH | 기각                                              |
| E    | 기술 HIGH            | 기각                                              |

HIGH 없는 대안 (B) 이 있어 추가 루프는 필요 없다.

## Decision

**대안 B 를 채택한다.**

1. **빌드와 시작 경로를 함께 결정한다.** `COMPOSITION_TARGET`은 `web`(기본)·`extension`·`desktop`이다. Turbo가 값을 전달하고 캐시와 출력 디렉터리를 구분한다. 라우터와 정적 셸은 동일한 경로 규칙을 사용한다. 웹의 404 복사와 옛 배포 복구를 유지한다.
2. **platform 어댑터 한 층에 구현 셋을 둔다.** 공유 코드는 요청·비밀·폴더·앱 정보와 갱신·창과 프레임 기능을 호출한다. Builder의 수동·자동·주기 실행과 AI는 요청 어댑터를 지난다. Preview·Publish 내부의 문서 요청은 브라우저 fetch를 유지한다.
3. **비밀은 승인 대상에 결속한다.** host 권한과 별도로 키마다 저장 origin을 검사한다. 주소가 바뀌거나 기존 키에 origin이 없으면 재승인까지 전송하지 않는다. 원격 AI 직접 호출 금지를 유지한다. desktop에서는 main이 요청자를 검증하고 비밀 참조를 해석하며 모든 대행 redirect를 거절한다. 중지·시간 초과·창 종료는 실행 중인 요청과 스트림을 닫는다.
4. **Chrome 확장**은 고정 ID의 MV3 전체 탭이다. `unlimitedStorage`와 사용자 결정 5의 host 권한을 쓴다. hash 경로는 초기 셸부터 해석하고 script는 파일로 제공한다. Publish는 실제 `/publish/index.html`로 연다.
5. **Electron**은 고정한 사용자 정의 프로토콜 아래 Builder·Preview·Publish를 서로 다른 origin으로 제공한다. main은 Builder에만 preload를 붙인다. Preview 통신은 양 끝에서 상대 origin과 source를 검증한다. Publish는 main이 직접 만든 독립 창에서 연다. OS로 보낼 링크는 main이 별도 승인한다.
6. **프로젝트 작업본은 세 형태 모두 IndexedDB에 둔다.** 연결한 경우 전용 폴더가 원본이다. desktop의 기본 연결은 사용자 결정 6에 따른다. v2 zip과 다른 설치의 폴더는 새 프로젝트로 가져오고 원본에 쓰지 않는다. 자기 연결의 쓰기는 직렬화하며 문서 적용과 재로드가 성공해야 동기화를 확정한다. 소유권은 로컬 연결 정보에만 둔다.
7. **검증**은 로컬 하니스와 `push: main` 빌드에서 수행한다. Phase 1에서 공통 경로를 먼저 검증하고 각 외피에서 같은 반례를 다시 실행한다.

**위험 수용 근거** — 공유 편집 코드와 v2 파일을 유지할 수 있다. 남는 HIGH는 origin 고정(G2), 비밀 전송(G3), 창 권한·외부 링크(G4), 폴더 경쟁·실패 후 덮어쓰기(G6)다. 해당 검증이 실패하면 권한 부여나 쓰기를 차단하고 해당 형태의 배포를 보류한다.

**기각 사유**:

- A: CORS · 키체인 · 폴더 원본을 풀지 못해 standalone 목표에 닿지 않는다.
- C: 갈림점이 호출처로 퍼져 「one source」 가 이름만 남는다.
- D: 이 프로젝트의 핵심 약속인 Canvas ↔ Preview 시각 동일성을 Chromium 밖 엔진에서 다시 검증해야 한다.
- E: 오프라인에서 돌지 않고, 원격 콘텐츠에 desktop 권한을 주는 구조다.

**사용자 결정 8건** (execute-adr 가 해당 Phase 에 닿을 때 묻는다)

1. 착수 순서 — **확정 (사용자 2026-12-15): 어댑터 → 확장 → Electron.** 대안은 어댑터 → Electron → 확장 · 어댑터만 먼저 종결이었다.
2. Electron 대상 OS 와 서명 · 공증 — macOS · Windows · Linux 중 어디까지, 인증서로 서명할지 서명 없이 내부 배포만 할지.
3. Electron 업데이트 방식 — 자동 업데이트 (배포 저장소 필요) / 수동 내려받기.
4. Chrome 확장 배포 — Web Store 공개 / 비공개 링크 / 압축 해제 로드만.
5. 확장 host 권한 — endpoint 등록 때 그 origin 만 요청 (권장) / 설치 때 전체 요청.
6. Electron 새 프로젝트의 기본 저장 위치 — 문서 폴더 아래 고정 (권장) / 만들 때마다 묻기 / 폴더 없이 IndexedDB 만.
7. 라이선스 토큰 — 세 형태가 같은 토큰 파일을 싣는지, 형태별로 발급하는지 (`apps/builder/public/license` 는 보호 파일).
8. 고정값 — 앱 이름 · 아이콘 · 확장 ID (manifest `key`) · Electron의 역할별 origin과 Builder 저장 partition. HC3 로 채택 뒤 변경 불가. **확정 (사용자 2026-12-15)**:
   - 표시 이름 `composition`. 아이콘 원본 `apps/builder/public/appIcon.svg` (확장 PNG · desktop `.icns`/`.ico` 는 빌드 때 이 SVG 에서 생성).
   - Electron 프로토콜 `composition` (standard · secure 등록, OS 기본 처리기로는 등록하지 않는다). 역할별 origin `composition://builder` · `composition://preview` · `composition://publish`.
   - 저장 partition — Builder 만 `persist:composition-builder`, Preview 는 비영속, Publish 는 창마다 비영속. IndexedDB 이름은 기존 `composition` 그대로.
   - 확장 ID — Phase 2 시작 때 키쌍을 한 번 만들어 공개키를 manifest `key` 로 고정하고 계산된 ID 를 이 항목에 기록한다 (개인키는 저장소 밖).
   - **열림 — 역방향 도메인 appId** (macOS 번들 ID · Windows 앱 ID): 사용자가 소유한 도메인이 아직 없다. 첫 배포 뒤에는 바꿀 수 없으므로 Phase 3 패키징 착수 전에 정한다. 그 전까지 Phase 0~2 · G0 는 이 항목 없이 진행한다.

> 구현 상세: [346-one-source-three-targets-platform-adapter-breakdown.md](design/346-one-source-three-targets-platform-adapter-breakdown.md)

## Risks

| ID  | 위험                                                                    | 심각도 | 대응                                               |
| --- | ----------------------------------------------------------------------- | :----: | -------------------------------------------------- |
| R1  | endpoint·AI에 등록된 다른 주소로 키가 재사용되거나 redirect로 넘어감    |  HIGH  | 개별 비밀 결속·main 최종 검사·서버 수신 확인 G3    |
| R2  | 업데이트로 ID·origin·partition이 바뀌어 데이터가 보이지 않음            |  HIGH  | 고정값 검사·업데이트 전후 실제 프로젝트 비교 G2    |
| R3  | Preview가 같은 출처의 부모에 접근하거나 Publish에 Builder 설정이 상속됨 |  HIGH  | 별도 origin·main 직접 생성·IPC 발신 프레임 검증 G4 |
| R4  | 공유 코드에 플랫폼 직접 참조 유입                                       |  MED   | 운영 진입점 의존 그래프 검사 G1                    |
| R5  | MV3 CSP 위반 또는 hash 새로고침 시 정적 셸 소실                         |  MED   | 실제 확장 초기 화면·콘솔 검사 G5                   |
| R6  | 대상 간 빌드 캐시 혼용·웹 배포 경로 회귀                                |  MED   | 대상별 캐시·출력 분리, 경로 비교 G1·G5·G6          |
| R7  | 검증·배포 부담과 Electron 판 올림 지연                                  |  MED   | 공통 하니스 및 업데이트 시험 G2                    |
| R8  | 스토어가 host 권한·단일 목적 사유로 반려                                |  MED   | 권한 최소화, 배포 범위는 사용자 결정 4·5           |
| R9  | 형태별 데이터 분리를 유실로 오해                                        |  LOW   | 첫 실행에 사본 가져오기 안내                       |
| R10 | 로컬 모델이 확장 origin을 거절                                          |  LOW   | 허용 설정 안내, 미승인 자동 실행 보류              |
| R11 | 확장 host 권한으로 Preview에서만 요청 성공                              |  MED   | CORS 허용 헤더 없는 endpoint에 배포 경고 G5        |
| R12 | 문서 링크가 OS의 임의 프로토콜 처리기로 전달됨                          |  HIGH  | 기본 거절·외부 목적지 승인 G4                      |
| R13 | 두 작성자가 같은 세대를 쓰고 정리하면서 서로의 part 삭제                |  HIGH  | 소유 루트 분리·배타 잠금·충돌 검사 G6              |
| R14 | 가져오기가 거절된 폴더를 다음 자동 저장이 덮음                          |  HIGH  | 적용 중 쓰기 차단과 성공 후 연결 확정 G6           |
| R15 | 취소한 AI 생성이나 timeout 뒤에도 main이 계속 수신                      |  MED   | 요청별 취소·자원 해제 관측 G3                      |

## Gates

집행 수단은 로컬 하니스 (Phase 종료 시 실행) 와 `push: main` 워크플로 (`.github/workflows/deploy.yml` 옆 형태별 빌드 job) 다.

| Gate | 시점                                    | 통과 조건                                                                                                                                              | 실패 시 대안                                       |
| ---- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| G0   | Phase 0                                 | 갈림점 재측정·웹 기준선·U1~U7 판정 범위 기록·사용자 결정 1·8 확정                                                                                      | 미확인 외피 동작은 해당 배포 전 필수 검증으로 이관 |
| G1   | Phase 1                                 | 웹 정규화 경로·깊은 링크 유지, 동일 빌드 index=404, 운영 그래프 경계 위반 0, 대상 캐시 구분, 공통 어댑터 인접 테스트 통과                              | 해당 변경 배포 보류                                |
| G2   | 확장·Electron                           | 정적 고정값과 실행값 일치, 기존 설치를 업데이트한 뒤 동일 프로젝트·자산·연결 복원                                                                      | 해당 배포 보류                                     |
| G3   | Phase 1 및 각 외피                      | endpoint·AI의 등록된 타 origin·미등록·redirect 차단, 취소·timeout 뒤 서버 연결 종료. desktop은 renderer 검사 없이도 거부                               | 해당 요청 차단                                     |
| G4   | Electron                                | 창별 실제 설정과 IPC 승인 목록 일치, 부모·opener·직접 IPC 접근 차단, 미승인 OS 호출 0, Preview 동기화와 Publish 실제 문서 재로드 성공                  | Electron 배포 보류                                 |
| G5   | 확장                                    | dist 인라인·원격 script 0, Chrome CSP 위반 0, Canvas→Preview→저장→깊은 경로 재진입 시 초기 셸·테마·배율 유지, Publish 실제 문서 재로드, CORS 경고 확인 | 확장 배포 보류                                     |
| G6   | Phase 1 공통 저장, 각 외피, 마지막 통합 | 경쟁 쓰기 충돌 및 성공본 보존, 거절 뒤 저장 2회·재기동 원본 불변, 대상 전환 빌드·형태 간 v2 왕복·재시작·초기 로드 3초 미만·Canvas↔Preview 1종 비교     | 쓰기 차단 및 실패한 형태 배포 보류                 |

### Live Exercise

(Implemented 승격 시 기재 — 형태별로 실제 builder 에서 exercise 한 시나리오 · 결과 · 날짜 · 브라우저 도구 / 사용자 confirm 구분)

## Consequences

### Positive

- 기능 변경은 공유 소스 한 곳만 고치면 세 형태에 반영된다.
- 승인된 Builder 요청에는 확장 host 권한이나 desktop 대행을 쓸 수 있다. desktop은 전용 폴더와 OS 보호 저장을 지원한다.
- 빌드 설정과 어댑터에 플랫폼 의존성을 모아 새 형태에서도 공유 편집 로직을 유지한다.
- `lib/db/index.ts` 의 낡은 「PGlite (Electron)」 주석 계획이 정리된다 (ADR-235 가 기각한 안).

### Negative

- 검증과 배포가 형태 수만큼 늘어난다 (스토어 심사 · 서명 · 판 올림).
- `dataActions.ts` · `byokKeyStore.ts` · `projectDirectoryLink.ts` · `openCatalogPublish.ts` · `staleDeployRecovery.ts` · `main.tsx` · `vite.config.ts` 가 어댑터 경유로 바뀐다.
- 형태 간 이동은 사본이라 자동 동기화되지 않는다. 기존 소유권이 불명확한 폴더는 읽기 전용이고 origin 없는 AI 키는 다시 승인해야 한다.
- 확장은 Chromium 계열 전용이고 키체인이 없다 — 형태마다 기능 차이가 남는다.
