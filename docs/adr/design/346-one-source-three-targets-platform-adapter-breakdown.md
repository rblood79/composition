# ADR-346 breakdown — 하나의 소스로 세 배포 형태

> 본문: [ADR-346](../346-one-source-three-targets-platform-adapter.md). 이 문서는 fork 기록 · 갈림점 목록 · 어댑터 모양 · Phase · 파일 · 검증을 담는다. 줄 번호는 HEAD `7c51b25` (2026-12-13) 기준이며 Phase 0 에서 다시 잰다.

## 1. fork 4 질문 기록

사용자 confirm: AskUserQuestion 2026-12-13 「세 형태 전부 1개 ADR」 · 2026-09-23 「저장만 1개 ADR」 (ADR-235 에서 Electron 분리).

| #   | 질문                   | 답                                                                                                                                                                                                                                                                             |
| --- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | base / 응용 분류       | ADR-235 (저장 형식 · 자산 저장소) 가 base, 이 ADR 이 응용 (배포 형태). 이 ADR 안에서는 platform 어댑터 · 빌드 대상 (Phase 1) 이 base 이고 확장 · Electron (Phase 2 · 3) 이 응용 — 한 ADR 의 Phase 순서로 묶는다.                                                               |
| 2   | schema 직교성          | 직교. 이 ADR 은 문서 스키마 · 형식 v2 · contract 버전을 바꾸지 않는다 (HC7). Electron 의 폴더 대상은 ADR-235 의 `V2DirectoryTarget` 을 구현할 뿐이다.                                                                                                                          |
| 3   | 선행 전제 reverse 검증 | ADR-235 대안 D (SQLite · PGlite) 기각이 이 ADR 에서도 유효한가 — 유효. 세 형태 모두 Chromium 이라 IndexedDB 가 같고, 형태별 DB 를 두면 HC2 (소스 1벌) 가 깨진다. 「웹이 먼저, Electron 이 뒤」 순서도 코드로 확인: 저장 계층 (`lib/db/indexedDB/adapter.ts`) 은 형태를 모른다. |
| 4   | 판독 전에 전제 검증    | 위 1 ~ 3 을 작성 시점에 답했다. 판독 (`/review-adr 346`) 은 본문 정합만 본다.                                                                                                                                                                                                  |

세 형태를 ADR 셋으로 나누지 않은 이유: 어댑터 인터페이스의 능력 목록은 응용 둘의 요구로 정해진다 — 따로 두면 어댑터 ADR 이 소비자 없이 닫힌다.

## 2. 갈림점 목록

「형태」 열: W = web · X = extension · D = desktop. 「그대로」 는 web 구현이 현재 코드와 같다는 뜻이다.

| #   | 갈림점                  | 현재 위치                                                                                            | W      | X                          | D                                                    | 능력      |
| --- | ----------------------- | ---------------------------------------------------------------------------------------------------- | ------ | -------------------------- | ---------------------------------------------------- | --------- |
| 1   | base                    | `apps/builder/vite.config.ts:319`                                                                    | 그대로 | `/`                        | `/`                                                  | 빌드 대상 |
| 2   | 라우터 · basename       | `apps/builder/src/main.tsx:112` · `:128`                                                             | 그대로 | hash 방식                  | history 방식 (프로토콜 handler 가 index 로 fallback) | 빌드 대상 |
| 3   | `404.html` 복사         | `vite.config.ts` `spaFallbackPlugin`                                                                 | 그대로 | 끔                         | 끔                                                   | 빌드 대상 |
| 4   | 정적 셸 인라인 script   | `vite.config.ts:242` `staticShellPlugin` (`COMPOSITION_STATIC_SHELL=off` 스위치 있음)                | 그대로 | 파일로 내고 `<script src>` | 그대로                                               | 빌드 대상 |
| 5   | 빌더의 외부 요청        | `src/builder/stores/utils/dataActions.ts:679` ~ `:694`                                               | 그대로 | host 권한 확인 뒤 fetch    | main 대행                                            | 외부 요청 |
| 6   | AI 요청                 | `src/services/ai/providers/LLMProvider.ts:141` · `:296` (`fetchImpl` 주입 자리)                      | 그대로 | host 권한 확인 뒤 fetch    | main 대행                                            | 외부 요청 |
| 7   | AI 키                   | `src/services/ai/providers/byokKeyStore.ts:14`                                                       | 그대로 | 그대로                     | `safeStorage`                                        | 비밀 보관 |
| 8   | endpoint 비밀           | `src/builder/panels/datatable/utils/secretVault.ts`                                                  | 그대로 | 그대로                     | Phase 0 에서 판정 (키체인으로 옮길지)                | 비밀 보관 |
| 9   | 폴더 고르기 · 권한      | `src/lib/assets/projectDirectoryLink.ts:620` · `src/builder/main/headerMenu/headerMenuActions.ts:97` | 그대로 | 그대로 (FSA)               | OS 대화상자 + Node `fs` 대상                         | 폴더      |
| 10  | 옛 배포 복구            | `src/builder/main/staleDeployRecovery.ts:26` · 호출 `CatalogBuilderCore.tsx:119`                     | 그대로 | 하지 않음                  | 하지 않음 (업데이트는 사용자 결정 3)                 | 앱 · 갱신 |
| 11  | Publish 새 창           | `src/builder/main/openCatalogPublish.ts:17`                                                          | 그대로 | 그대로 (Phase 0 확인)      | 창 허용 규칙 + bridge 없는 창                        | 창 열기   |
| 12  | Preview iframe 경로     | `src/builder/workspace/canvas/catalog/CatalogPreviewFrame.tsx:209` (`/preview.html` 절대 경로)       | 확인   | base 가 `/` 라 그대로      | base 가 `/` 라 그대로                                | —         |
| 13  | 두 번째 프록시 호출     | `packages/shared/src/hooks/useCollectionData.tsx:360`                                                | 확인   | 확인                       | 확인                                                 | —         |
| 14  | 패널 로드 실패 새로고침 | `src/builder/panels/core/lazyPanel.runtime.tsx:93`                                                   | 그대로 | 그대로                     | 그대로                                               | —         |
| 15  | 낡은 주석               | `src/lib/db/index.ts:6` · `:38` 「PGlite (Electron, 향후 추가 예정)」                                | 삭제   | —                          | —                                                    | —         |

갈림점이 아닌 것 (형태와 무관하게 그대로): IndexedDB · `assets` store · Web Locks · Storage Buckets · `crypto.subtle` · 라이선스 검증 (`src/auth/license/licenseSource.ts:68` — `BASE_URL` 로 읽음) · 폰트 · 아이콘 · Canvas warmup 자산 · Preview `postMessage` (`CatalogPreviewFrame.tsx:99` — `window.location.origin`) · 사용자 문서의 데이터 요청 (`packages/shared/src/collections/executeCollectionEndpoint.ts` · `components/tableAsyncRequest.ts`) · 업로드 (`packages/upload-engine` — fetch 주입형 driver).

## 3. 어댑터 모양

위치: `apps/builder/src/platform/`. 공유 코드는 `platform` 만 import 하고, 구현 파일은 빌드 대상에 따라 Vite `resolve.alias` 로 하나만 묶인다 (HC8 — 다른 형태의 구현이 번들에 들어가지 않는다).

```ts
// apps/builder/src/platform/types.ts
export type PlatformTarget = "web" | "extension" | "desktop";

export interface Platform {
  readonly target: PlatformTarget;

  /** 빌더가 보내는 외부 요청. 비밀 origin 검사 (assertSecretOrigins) 는 호출 전에 끝나 있어야 한다. */
  request(input: PlatformRequest): Promise<Response>;
  /** 요청 전에 그 origin 으로 보낼 수 있는지 (확장: host 권한 요청 · 그 밖: 항상 true). */
  ensureOriginAccess(origin: string): Promise<boolean>;

  secrets: {
    /** 지속 보관을 지원하는 형태만 값을 돌려준다. 없으면 호출처가 현재 방식 (세션 메모리 · opt-in) 을 쓴다. */
    readonly persistent: boolean;
    get(key: string): Promise<string | null>;
    set(key: string, value: string): Promise<void>;
    remove(key: string): Promise<void>;
  };

  directory: {
    readonly supported: boolean;
    /** 사용자가 고른 폴더를 V2DirectoryTarget 과 다시 여는 표식으로 돌려준다. */
    pick(): Promise<PickedDirectory | null>;
    reopen(token: unknown): Promise<PickedDirectory | null>;
  };

  app: {
    readonly version: string;
    /** web 만 구현 (version.json 대조). 그 밖은 "current". */
    checkStale(): Promise<"current" | "stale">;
  };

  /** 같은 origin 의 앱 페이지를 새 창 · 탭으로 연다 (Publish). */
  openAppWindow(url: URL): Window | null;
}

export interface PlatformRequest {
  url: string;
  init: RequestInit;
  /** true 면 redirect 를 따르지 않는다 (저장된 비밀을 실은 요청). */
  carriesSecret: boolean;
}
```

규칙:

- `platform/web.ts` 는 지금 코드의 이동이다 — dev 프록시 분기 (`/api/proxy` · `redirect=error`) 를 그대로 갖는다.
- `platform/extension.ts` 만 `chrome.*` 를, `platform/desktop.ts` 만 `window.compositionDesktop` (preload 가 노출) 을 참조한다.
- 정적 테스트 `platformBoundary.static.test.ts`: `apps/builder/src` (platform 폴더 제외) · `packages/*/src` 에서 `chrome.` · `compositionDesktop` · `node:` · `electron` import 0.
- desktop 의 `request` 는 IPC 로 `{ url, method, headers, body, redirect }` 만 넘긴다. main 은 (1) 프로토콜이 `https:` 또는 등록된 `http://localhost` 계열인지, (2) origin 이 renderer 가 등록한 목록 (endpoint · AI profile 의 base URL) 에 있는지, (3) `carriesSecret` 이면 `redirect: "error"` 인지 확인한 뒤 보낸다. 목록 등록 IPC 는 사용자 조작 (endpoint 저장 · profile 저장) 에서만 부른다.

## 4. Phase

| Phase | 내용                                                                                                                                                                                                             | Gate     |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 0     | 갈림점 목록 재측정 (§2 줄 번호 · grep 추가분) · 미확인 항목 판정 (§7) · 사용자 결정 1 · 8 확정 · 변경 전 기준선 (웹 dist 파일 목록 · 진입점 · `404.html` 해시)                                                   | G0       |
| 1     | 빌드 대상 값 (`COMPOSITION_TARGET`) · `platform/` 인터페이스 + `web.ts` · 호출처 이동 (§2 의 5 ~ 11) · 경계 정적 테스트 · 낡은 주석 정리. 웹 산출물은 기준선과 같아야 한다                                       | G1       |
| 2     | 확장: `apps/extension/` (manifest · background 가 탭 열기) · `platform/extension.ts` · hash 라우터 · 정적 셸 script 파일화 · host 권한 흐름 (사용자 결정 5) · CORS 헤더 경고 · 빌드 스크립트 · 형태 smoke 하니스 | G2 G3 G5 |
| 3     | Electron: `apps/desktop/` (main · preload · 프로토콜 · 창 규칙 · 요청 대행 · `safeStorage` · Node `fs` `V2DirectoryTarget` · 새 프로젝트 기본 폴더) · `platform/desktop.ts` · 패키징 (사용자 결정 2 · 3 · 6)     | G2 G3 G4 |
| 4     | 형태별 실행 확인 + 형태 사이 v2 왕복 + cross-check · `push: main` 워크플로에 형태별 빌드 job · README · CHANGELOG · 첫 실행 안내 (R9)                                                                            | G6       |

Phase 2 와 3 의 순서는 사용자 결정 1 이다. 「어댑터만 먼저 종결」 을 고르면 Phase 1 뒤에 멈추고 이 ADR 은 Accepted 로 남는다.

## 5. 파일 변경 예상

Phase 0 의 목록 재측정이 정본이다 — 아래는 추정이다.

| 구분           | 경로                                                                                                                                                                                                                                                                                                                                                                                |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 신규 (공유)    | `apps/builder/src/platform/{index,types,web,extension,desktop}.ts` · `__tests__/platformBoundary.static.test.ts` · `__tests__/web.test.ts`                                                                                                                                                                                                                                          |
| 변경 (공유)    | `apps/builder/vite.config.ts` · `src/main.tsx` · `src/builder/stores/utils/dataActions.ts` · `src/services/ai/providers/byokKeyStore.ts` · AI provider 조립부 · `src/lib/assets/projectDirectoryLink.ts` · `src/builder/main/headerMenu/headerMenuActions.ts` · `src/builder/main/staleDeployRecovery.ts` · `src/builder/main/openCatalogPublish.ts` · `src/lib/db/index.ts` (주석) |
| 신규 (확장)    | `apps/extension/{package.json,manifest.json,src/background.ts,scripts/build.mjs}` · 아이콘                                                                                                                                                                                                                                                                                          |
| 신규 (desktop) | `apps/desktop/{package.json,src/main.ts,src/preload.ts,src/protocol.ts,src/requestRelay.ts,src/directoryTarget.ts,src/secrets.ts}` · 패키징 설정 · `__tests__/` (요청 대행 · 창 설정 · preload 목록)                                                                                                                                                                                |
| 변경 (운영)    | `.github/workflows/deploy.yml` (형태별 빌드 job) · 루트 `package.json` (`build:extension` · `build:desktop` · `dev:desktop`) · `docs/CHANGELOG.md`                                                                                                                                                                                                                                  |

보호 파일: `apps/builder/public/license` 는 건드리지 않는다 — 형태별 배치는 사용자 결정 7.

## 6. 형태별 세부

### 확장

- `manifest.json`: `manifest_version: 3` · `key` (고정 ID) · `action` (클릭 → `chrome.tabs.create({ url: "index.html" })`) · `permissions: ["unlimitedStorage"]` · `optional_host_permissions: ["https://*/*", "http://localhost/*"]` (사용자 결정 5 권장안) · `content_security_policy.extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'"`.
- 탭은 프로젝트마다 하나 — 같은 프로젝트를 두 탭에서 여는 경우의 동작은 웹과 같다 (Web Locks · ADR-235).
- 콘텐츠 script · 다른 사이트 접근 · 원격 코드는 없다. 스토어 설명의 단일 목적은 「웹 페이지 디자인 · 퍼블리시 도구」.

### Electron

- `protocol.registerSchemesAsPrivileged([{ scheme, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }])` — IndexedDB · Web Locks · `crypto.subtle` · FSA 가 secure context 로 돈다. handler 는 dist 밖 경로를 거절하고, 파일이 없는 경로는 `index.html` 을 준다.
- BrowserWindow: `contextIsolation: true` · `sandbox: true` · `nodeIntegration: false` · `webSecurity: true`. `setWindowOpenHandler` 는 같은 origin 의 `publish/` · `about:blank` 만 허용하고 그 창에는 preload 를 주지 않는다. 그 밖의 URL 은 OS 기본 브라우저로 넘긴다. `will-navigate` 는 같은 origin 만.
- preload 가 노출하는 것 (승인 목록 — G4 가 대조): `request` · `registerOrigin` · `secrets.{get,set,remove}` · `directory.{pick,reopen,read,write,remove,list,lastModified}` · `app.version`.
- 폴더 대상은 main 이 고른 경로의 표식만 renderer 에 주고, 경로 문자열로 임의 위치를 읽고 쓰는 IPC 는 두지 않는다 (`V2DirectoryTarget` 의 `parts` · `assets` · `manifests` 세 하위 폴더와 `manifest.json` 만).

## 7. 미확인 항목 (Phase 0 에서 판정)

| #   | 항목                                                                                       | 확인 방법                                                                    |
| --- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| U1  | `CatalogPreviewFrame.tsx:209` 의 `/preview.html` 이 배포판 (`/composition/`) 에서 도는지   | 배포 주소에서 Preview 열기 + network 요청 주소                               |
| U2  | `useCollectionData.tsx:360` 의 `/api/proxy` 호출이 살아 있는 경로인지                      | 호출자 추적 (import → caller) · 배포판에서 그 분기에 닿는 조작               |
| U3  | `canvaskit-wasm` JS 글루가 `'wasm-unsafe-eval'` 만으로 도는지                              | 설치본 `bin/canvaskit.js` 에서 `new Function` · `eval` 검색 + 확장 로드 콘솔 |
| U4  | 확장 · Electron 에서 `openCatalogPublish` 의 `about:blank` → `location.replace` + blob URL | 각 형태에서 Publish 열기                                                     |
| U5  | endpoint 비밀 (`secretVault.ts`) 의 보관 방식과 desktop 에서 옮길 값                       | 파일 읽기 — 옮기면 저장 자리 변경이라 HC7 과 닿는지 판정                     |
| U6  | 확장 페이지의 `navigator.storage.persist()` · Storage Buckets 동작                         | 확장 로드 뒤 `storageProtection.ts` 의 상태 표시                             |
| U7  | Electron 사용자 정의 프로토콜에서 FSA (`showDirectoryPicker`) · Web Locks 동작             | desktop dev 실행 — FSA 가 안 되면 폴더 능력은 Node 대상만 쓴다               |

U1 · U2 가 결함으로 판정되면 이 ADR 의 Phase 1 에서 고친다 (웹 동작 수리 — CHANGELOG 대상).

## 8. 검증 매핑

| Gate | 수단                                                                                                        | 기준값의 출처 (독립성)                                      | 불리한 경우                                                     |
| ---- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------- |
| G1   | 웹 dist 파일 목록 · 진입점 · base 대조 스크립트 · `platformBoundary.static.test.ts` · 인접 Vitest           | Phase 0 에 잰 변경 전 dist                                  | 깊은 경로 (`/composition/builder/<id>`) 직접 진입               |
| G2   | 고정 상수 정적 테스트 · 판 올림 뒤 프로젝트 열기                                                            | Chrome 이 계산한 확장 ID · `location.origin` 실측           | 확장 재빌드 · desktop 재설치 뒤                                 |
| G3   | 요청 대행 unit (다른 origin · redirect · 미등록 origin) + 형태별 live 1                                     | 로컬 시험 서버가 받은 요청 header                           | 302 로 다른 origin 을 가리키는 endpoint · 검사를 뺀 원복 RED    |
| G4   | BrowserWindow 설정 정적 검사 · preload 노출 키 = 승인 목록 · Publish 창에서 `window.compositionDesktop`     | 실행 중인 창의 `webPreferences` · 실제 창의 전역 객체       | 사용자 문서에 script 성 입력 (링크 · 이미지 주소) 을 둔 Publish |
| G5   | 확장 dist HTML 검사 · 실제 Chrome 에 압축 해제 로드 · 콘솔 CSP 위반 0                                       | Chrome 콘솔                                                 | 새로고침 · lazy 패널 로드 · WASM 초기화                         |
| G6   | 형태별 시나리오 (생성 → 이미지 → 저장 → 재시작 → v2 내보내기 → 다른 형태에서 가져오기) · `/cross-check` 1종 | 다른 형태가 읽은 결과 · 실 브라우저 `getBoundingClientRect` | 큰 이미지 자산 포함 프로젝트                                    |

확장 · desktop 의 실제 창 확인 (스토어 설치 · OS 대화상자 · 서명된 설치본) 은 자동화로 대신하지 못하는 부분이 남는다 — 그 항목은 사용자 확인으로 기록한다.
