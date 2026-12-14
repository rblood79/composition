# ADR-346: 하나의 소스로 세 배포 형태 — platform 어댑터 · 빌드 대상 (웹 · Chrome 확장 · Electron)

## Status

Proposed — 2026-12-13

- 사용자 요청: /create-adr (2026-12-13)
- 번호: 작성 때는 345 였다. 같은 시기 다른 세션의 [ADR-345](345-design-system-set-d3-values-and-shape.md) (디자인 시스템 한 벌) 가 먼저 main 에 올라 2026-12-14 에 346 으로 옮겼다 — 내용은 그대로이고 코드 인용만 HEAD `7c51b25` 로 다시 맞췄다.
- 방향을 정한 사용자 원문 — 「현재 최신 리포지토리 기준으로 standalone버전도 병행 가능 한지 분석해줘」 (2026-09-23), 「web브라우저 버전과 electron버전 같이 하나의 소스코드로 사용가능한가」, 「chrome 확장프로그램도 가능 할까」, 「모두 one source로 관리가 가능 한것이지」 (2026-12-13)
- 사용자가 이미 답한 확인
  - 범위 — 「세 형태 전부 1개 ADR」 (AskUserQuestion 2026-12-13): platform 어댑터 · 빌드 대상이 base Phase, Chrome 확장 · Electron 이 같은 ADR 의 응용 Phase.
  - 선행 분리 — 「저장만 1개 ADR」 (AskUserQuestion 2026-09-23, [ADR-235](completed/235-local-project-storage-v2-asset-store-directory-format.md) breakdown §1): Electron 외피는 저장 형식의 응용이라 후속 ADR 로 분리. 이 ADR 이 그 후속이다.
- 선행: [ADR-235](completed/235-local-project-storage-v2-asset-store-directory-format.md) Implemented (형식 v2 · 자산 저장소 · 폴더 연결 — 이 ADR 은 저장 형식과 문서 스키마를 바꾸지 않는다).

## Context

### 문제

composition 은 서버 없이 도는 local-first 빌더이고 지금 배포 형태는 GitHub Pages 웹 하나다. standalone (설치형) 병행을 검토한 결과 앱 코드는 세 형태 (웹 · Chrome 확장 · Electron) 에서 그대로 돌 수 있지만, **웹 전용으로 직접 적힌 갈림점**이 흩어져 있어 지금은 한 소스로 세 형태를 낼 수 없다. HEAD `7c51b25` 실측:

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

갈림점이 아닌 것도 확인했다 — 세 형태에서 그대로 도는 부분:

- 렌더링 · 저장: CanvasKit · Rust 엔진 WASM, IndexedDB (`assets` 포함), Web Locks, Storage Buckets, `crypto.subtle` — 확장 페이지와 Electron 은 Chromium 이다.
- 확장 CSP 적합 (`apps/builder/src` · `packages/shared/src` 기준): `eval` · `new Function` 0건, Worker 0건, iframe `sandbox` · `srcdoc` 0건, Preview 메시지 origin 은 `window.location.origin` (`CatalogPreviewFrame.tsx:99`), `cascadeLayerOrderPlugin` 은 `<style>` 주입이라 무관.
- 미확인: WASM 둘은 확장에서 CSP `'wasm-unsafe-eval'` 이 있어야 하고, `canvaskit-wasm` 의 JS 글루가 그것만으로 도는지는 설치본을 읽어 확인하지 못했다 (작성 환경에 `node_modules` 없음 — Phase 0 확인 대상).
- 사용자 문서의 데이터 요청 (`packages/shared/src/collections/executeCollectionEndpoint.ts:332` · `components/tableAsyncRequest.ts:98`) 은 Preview · Publish runtime 이 브라우저 fetch 로 직접 보낸다 — 퍼블리시된 사이트와 같은 길이라 어댑터 대상이 아니다.
- AI 요청은 이미 fetch 주입 자리가 있다 (`apps/builder/src/services/ai/providers/LLMProvider.ts:141` `fetchImpl`).
- 진입점 셋 (`vite.config.ts:370` — `index.html` · `preview.html` · `publish/index.html`) 과 `import.meta.env.BASE_URL` 로 읽는 파일 (라이선스 `src/auth/license/licenseSource.ts:68` · 폰트 · 아이콘) 은 base 만 바꾸면 따라온다.

### SSOT 3-Domain 판정

배포 · 실행 환경 결정이며 D1 (DOM/접근성) · D2 (Props/API) · D3 (시각 스타일) 의 소속을 바꾸지 않는다. D3 와 닿는 조건 하나: 세 형태 모두 Chromium 에서 같은 번들을 돌리므로 Canvas ↔ Preview 대칭 검증 (`apps/builder/tests/parity/` · `tests/adr248-g3/`) 이 그대로 유효해야 한다 — 형태별 시각 분기를 만들지 않는다. [ADR-345](345-design-system-set-d3-values-and-shape.md) 의 디자인 시스템 한 벌도 세 형태가 같은 것을 싣는다 (한 벌의 정본은 저장형 JSON 데이터라 HC6 의 원격 코드 금지와 닿지 않는다).

### Hard constraints

| ID  | 제약                                                                                                                              | 근거                                                      |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| HC1 | 웹 배포는 무변경 — 경로 `/composition/` · 진입점 셋 · `.github/workflows/deploy.yml` 이 그대로 통과                               | 운영 중인 유일한 배포                                     |
| HC2 | 공유 소스 1벌 — 형태 판별은 platform 어댑터 한 곳. 그 밖의 코드에서 `chrome.*` · Node · desktop bridge 직접 참조 0                | 사용자 원문 「one source」                                |
| HC3 | origin 고정 — 확장 ID 와 Electron 프로토콜 origin 은 채택 뒤 바꾸지 않는다 (IndexedDB · 폴더 연결 DB 가 origin 단위)              | `lib/db/indexedDB/adapter.ts` · `projectDirectoryLink.ts` |
| HC4 | 저장된 비밀 값의 origin 제한 · redirect 금지가 모든 형태 · 모든 요청 경로에서 유지                                                | `dataActions.ts:679`                                      |
| HC5 | Electron renderer: `contextIsolation` 켬 · `nodeIntegration` 끔 · `sandbox` 켬. Preview · Publish 창에는 preload 를 붙이지 않는다 | 사용자 문서 · 외부 콘텐츠가 도는 창                       |
| HC6 | 확장: Manifest V3 — 원격 코드 0 · 인라인 script 0 · `eval` 0 (CSP 는 `script-src 'self' 'wasm-unsafe-eval'` 까지만)               | Chrome 확장 정책                                          |
| HC7 | 저장 형식 · 문서 스키마 · contract 버전 변경 0                                                                                    | ADR-235                                                   |
| HC8 | 초기 로드 < 3초 유지. 확장 · desktop 전용 구현은 웹 번들에 싣지 않는다 (번들 절대 상한은 제약이 아니다 — 2026-12-04 사용자 결정)  | AGENTS.md §성능 기준                                      |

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
- 위험: 기술(MEDIUM — Electron 보안 설정 · MV3 CSP · origin 고정) / 성능(LOW) / 유지보수(MEDIUM — 형태 셋의 검증 · 배포) / 마이그레이션(LOW — 웹 무변경, 저장 형식 무변경)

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
| B    | 없음 (MEDIUM 2)      | 채택                                              |
| C    | 유지보수 HIGH        | 기각                                              |
| D    | 기술 · 유지보수 HIGH | 기각                                              |
| E    | 기술 HIGH            | 기각                                              |

HIGH 없는 대안 (B) 이 있어 추가 루프는 필요 없다.

## Decision

**대안 B 를 채택한다.**

1. **빌드 대상은 값 하나** — `web` (기본) · `extension` · `desktop`. Vite 설정이 이 값으로 base, 라우터 종류, `404.html` 복사, 정적 셸 script 의 형태 (인라인 / 파일), 옛 배포 복구를 정한다. 값이 없으면 지금과 같은 웹 빌드다 (HC1).
2. **platform 어댑터 인터페이스 하나, 구현 셋.** 능력은 다섯 — 외부 요청 · 비밀 보관 · 프로젝트 폴더 · 앱 정보와 갱신 · 창 열기. 공유 코드는 어댑터만 부르고 형태를 묻지 않는다 (HC2). web 구현은 현재 코드를 옮긴 것으로 동작이 같다. 외부 요청 능력은 빌더가 보내는 요청 (데이터 패널의 endpoint 시험 · AI) 만 다룬다 — 사용자 문서의 요청 (Preview · Publish runtime) 은 퍼블리시된 사이트와 같게 브라우저 fetch 로 둔다.
3. **origin 은 형태별로 고정한다.** 확장은 manifest `key` 로 ID 를, Electron 은 standard · secure 로 등록한 사용자 정의 프로토콜 origin 을 쓴다. 확정값은 사용자 결정 8 이며 채택 뒤 바꾸지 않는다 (HC3).
4. **Chrome 확장** — Manifest V3, 전체 탭 페이지로 빌더를 연다. `unlimitedStorage` 로 저장소 퇴거를 벗어나고, 외부 요청은 host 권한으로 직접 보낸다 (권한 방식은 사용자 결정 5). 라우터는 hash 방식, 정적 셸 script 는 파일로 낸다 (HC6).
5. **Electron** — main · preload (`contextBridge`) · 사용자 정의 프로토콜로 같은 dist 를 제공한다. 외부 요청은 main 이 대행하되 HC4 검사를 지난 요청만 받는다. 키는 `safeStorage`, 프로젝트 폴더는 Node `fs` 로 구현한 `V2DirectoryTarget` 이며 새 프로젝트는 폴더가 원본이다 (기본 위치는 사용자 결정 6). 새 창은 같은 origin 만 허용하고 Preview · Publish 창에는 preload 를 붙이지 않는다 (HC5).
6. **저장은 세 형태 모두 IndexedDB 그대로다** (ADR-235). 형태마다 origin 이 달라 데이터는 서로 보이지 않으며, 형태 사이 이동은 v2 zip · 폴더로 한다.
7. **검증은 형태별 빌드 + 실행 확인**을 로컬 하니스와 `push: main` 워크플로에 둔다.

**위험 수용 근거**: 대안 비교에서 B 는 HIGH 가 없다. 이행 중 남는 HIGH 3건 (요청 대행의 비밀 유출 · origin 변경 · renderer 권한 상승) 은 모두 설정과 경계의 문제라 정적 검사와 반증 테스트로 고정할 수 있다 (G2 ~ G4). 웹은 값이 없을 때 지금과 같은 빌드라 되돌리기가 쉽다.

**기각 사유**:

- A: CORS · 키체인 · 폴더 원본을 풀지 못해 standalone 목표에 닿지 않는다.
- C: 갈림점이 호출처로 퍼져 「one source」 가 이름만 남는다.
- D: 이 프로젝트의 핵심 약속인 Canvas ↔ Preview 시각 동일성을 Chromium 밖 엔진에서 다시 검증해야 한다.
- E: 오프라인에서 돌지 않고, 원격 콘텐츠에 desktop 권한을 주는 구조다.

**사용자 결정 8건** (execute-adr 가 해당 Phase 에 닿을 때 묻는다)

1. 착수 순서 — 어댑터 → 확장 → Electron (권장) / 어댑터 → Electron → 확장 / 어댑터만 먼저 종결.
2. Electron 대상 OS 와 서명 · 공증 — macOS · Windows · Linux 중 어디까지, 인증서로 서명할지 서명 없이 내부 배포만 할지.
3. Electron 업데이트 방식 — 자동 업데이트 (배포 저장소 필요) / 수동 내려받기.
4. Chrome 확장 배포 — Web Store 공개 / 비공개 링크 / 압축 해제 로드만.
5. 확장 host 권한 — endpoint 등록 때 그 origin 만 요청 (권장) / 설치 때 전체 요청.
6. Electron 새 프로젝트의 기본 저장 위치 — 문서 폴더 아래 고정 (권장) / 만들 때마다 묻기 / 폴더 없이 IndexedDB 만.
7. 라이선스 토큰 — 세 형태가 같은 토큰 파일을 싣는지, 형태별로 발급하는지 (`apps/builder/public/license` 는 보호 파일).
8. 고정값 — 앱 이름 · 아이콘 · 확장 ID (manifest `key`) · Electron 프로토콜 origin. HC3 로 채택 뒤 변경 불가.

> 구현 상세: [346-one-source-three-targets-platform-adapter-breakdown.md](design/346-one-source-three-targets-platform-adapter-breakdown.md)

## Risks

| ID  | 위험                                                                                                                                                                                                                                                  | 심각도 | 대응                                                                                                                                        |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | ------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | 요청 대행 (확장 host 권한 · Electron main) 이 비밀 값 origin 제한 · redirect 금지를 건너뛴다 — `dataActions.ts:679` `assertSecretOrigins` · `:692` 프록시 분기 · `panels/datatable/utils/secretVault.ts` · dev 미들웨어 `vite.config.ts:154`          |  HIGH  | 대행은 같은 검사 뒤에만 호출 · 대행 쪽도 redirect 를 따르지 않음 · 등록된 origin 만 통과 (G3)                                               |
| R2  | 확장 ID · Electron origin 이 바뀌어 기존 프로젝트가 빈 것처럼 보인다 — `lib/db/indexedDB/adapter.ts` (원본 DB) · `lib/assets/projectDirectoryLink.ts` (`composition-links` DB · 연결 표식) · `lib/storage/storageProtection.ts`                       |  HIGH  | 고정값을 상수 한 곳에 두고 정적 검사 · manifest `key` 커밋 · 업데이트 뒤 데이터 유지 live (G2)                                              |
| R3  | Electron renderer 권한 상승 — preload 노출이 넓거나, 사용자 문서가 도는 창 (`openCatalogPublish.ts:17` Publish · `CatalogPreviewFrame.tsx:209` Preview) 이 bridge 에 닿는다. AI 출력 · 외부 데이터가 IPC 인자로 들어간다 (`dataActions.ts` 요청 조립) |  HIGH  | HC5 설정 정적 검사 · preload API 승인 목록 · Preview/Publish 창에 bridge 없음 확인 (G4)                                                     |
| R4  | 공유 코드에 형태 분기가 샌다                                                                                                                                                                                                                          |  MED   | 직접 참조 0 정적 검사 (G1)                                                                                                                  |
| R5  | 확장 CSP 위반 회귀 (인라인 script · `eval` 도입)                                                                                                                                                                                                      |  MED   | 확장 빌드 산출물 검사 + 실제 로드 콘솔 확인 (G5)                                                                                            |
| R6  | base · 라우터 분기가 웹 배포를 깨뜨린다                                                                                                                                                                                                               |  MED   | 값 없는 빌드 = 현재 빌드 대조 (G1)                                                                                                          |
| R7  | 형태 셋의 검증 · 배포 부담, Electron 판 올림 지연                                                                                                                                                                                                     |  MED   | 형태별 실행 확인을 하니스 하나로 · 판 올림은 실행 확인 통과로 판정                                                                          |
| R8  | 스토어 심사에서 host 권한 · 단일 목적 사유로 반려                                                                                                                                                                                                     |  MED   | 권한을 필요한 origin 으로 좁힘 (사용자 결정 5) · 반려 시 비공개 배포로 유지                                                                 |
| R9  | 같은 PC 의 웹 · 확장 · desktop 데이터가 서로 보이지 않아 사용자가 유실로 오해                                                                                                                                                                         |  LOW   | 첫 실행 안내 + v2 가져오기 입구                                                                                                             |
| R10 | 로컬 모델 (Ollama) 이 확장 origin 요청을 거절                                                                                                                                                                                                         |  LOW   | 설정 안내 문구. desktop 은 main 대행                                                                                                        |
| R11 | 확장의 host 권한은 Preview iframe (같은 확장 origin) 에도 적용된다 — 퍼블리시된 사이트에서는 CORS 로 막힐 요청이 Preview 에서는 성공해 보인다                                                                                                         |  MED   | endpoint 시험 때 응답의 CORS 허용 헤더를 읽어 「배포된 사이트에서는 막힘」 경고 표시 (G5). desktop 은 Preview 창에 bridge 가 없어 해당 없음 |

## Gates

집행 수단은 로컬 하니스 (Phase 종료 시 실행) 와 `push: main` 워크플로 (`.github/workflows/deploy.yml` 옆 형태별 빌드 job) 다.

| Gate | 시점                     | 통과 조건                                                                                                                                                                                                                     | 실패 시 대안                                        |
| ---- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| G0   | Phase 0 종료             | 갈림점 전수 목록 고정 (Context 표 10 + grep 으로 찾은 추가분) · `/preview.html` 절대 경로의 배포판 동작 확인 · 사용자 결정 1 · 8 확정                                                                                         | 목록 보강 후 재확인                                 |
| G1   | Phase 1 종료 (어댑터)    | 값 없는 빌드의 경로 · 진입점 · 라우팅이 직전과 같음 (deploy 워크플로 통과 · dist 파일 목록 대조) · 어댑터 밖 `chrome.*` · Node · desktop bridge 직접 참조 0 (정적 테스트) · web 구현의 요청 · 키 · 폴더 동작 인접 테스트 통과 | 어댑터 이동을 능력 단위로 되돌림                    |
| G2   | 확장 · Electron 각 Phase | 확장 ID · Electron origin 이 고정 상수와 일치 (정적) · 재설치 없이 판 올린 뒤 프로젝트가 그대로 열림 (live)                                                                                                                   | 해당 형태 배포 보류                                 |
| G3   | 확장 · Electron 각 Phase | 저장된 비밀이 다른 origin 으로 가지 않음 · redirect 차단 · 등록 안 된 origin 거절 — 형태별 unit + live 1, 대행 경로에서 검사를 빼면 RED                                                                                       | 그 형태의 대행을 끄고 브라우저 fetch 로 (웹과 같음) |
| G4   | Electron Phase           | `contextIsolation` · `sandbox` · `nodeIntegration` 설정 정적 검사 · preload API = 승인 목록 · Preview/Publish 창에서 bridge 가 `undefined`                                                                                    | Electron 배포 보류                                  |
| G5   | 확장 Phase               | 확장 dist HTML 에 인라인 script 0 · 원격 script 0 · 실제 Chrome 에 로드해 CSP 위반 0 · 부팅 → Canvas → Preview → 저장 → 깊은 경로 새로고침 · CORS 헤더 없는 endpoint 에 경고 표시                                             | 확장 배포 보류 (어댑터 · 웹은 유지)                 |
| G6   | 마지막 Phase             | 형태별: 프로젝트 생성 → 이미지 → 저장 → 재시작 → v2 내보내기 → 다른 형태에서 가져오기 · 컴포넌트 1종 Canvas ↔ Preview cross-check                                                                                             | 실패한 형태만 보류                                  |

### Live Exercise

(Implemented 승격 시 기재 — 형태별로 실제 builder 에서 exercise 한 시나리오 · 결과 · 날짜 · 브라우저 도구 / 사용자 confirm 구분)

## Consequences

### Positive

- 기능 변경은 공유 소스 한 곳만 고치면 세 형태에 반영된다.
- 확장 · desktop 에서 외부 API CORS 제약과 저장소 퇴거 위험이 사라지고, desktop 은 폴더가 기본 원본 · 키체인 보관이 된다.
- 웹 전용으로 흩어져 있던 갈림점 10곳이 어댑터 한 곳에 모여, 이후 형태 추가 (예: Edge 스토어) 가 구현체 추가로 끝난다.
- `lib/db/index.ts` 의 낡은 「PGlite (Electron)」 주석 계획이 정리된다 (ADR-235 가 기각한 안).

### Negative

- 검증과 배포가 형태 수만큼 늘어난다 (스토어 심사 · 서명 · 판 올림).
- `dataActions.ts` · `byokKeyStore.ts` · `projectDirectoryLink.ts` · `openCatalogPublish.ts` · `staleDeployRecovery.ts` · `main.tsx` · `vite.config.ts` 가 어댑터 경유로 바뀐다.
- 형태마다 데이터가 따로 있어 사용자가 형태를 옮길 때 내보내기 · 가져오기를 거쳐야 한다.
- 확장은 Chromium 계열 전용이고 키체인이 없다 — 형태마다 기능 차이가 남는다.
