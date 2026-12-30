# ADR-356 breakdown — 정적 납품 묶음

> 본문: [ADR-356](../356-static-delivery-bundle-export.md). 코드 위치는 `1d460d1bd2` (2026-12-30) 기준이다. 제품 코드는 바꾸지 않았다. 새로 제안하는 이름 (`runtime.json` · `config.json` · `bundle.json` · `ApiServerEntry`) 은 모양만 보인 것이고 Phase 0 에서 확정한다. 사용자 결정 다섯은 2026-12-30 에 확정됐고 아래는 그 결정을 반영한 설계다 — 결정 3 은 같은 날 사용자가 「싣지 않는다」 로 바꿨다 (첫 출시의 언어는 한국어와 영어다).

## 1. 분리 기록과 범위

새 ADR 이다. 사용자가 직접 요청했다 (2026-12-30 「납품 경로 ADR 작성 — 정적 묶음 내보내기·서체 싣기·API 주소의 설계 초안을 씁니다」). fork 4 질문의 답은 아래와 같다.

1. **base / 응용**: v2 형식 (ADR-235) · 문서의 데이터 정의와 사이트 설정 (ADR-286) · Publish 의 문서 범위 설치 (ADR-353) 가 base 다. 이 ADR 은 그 위의 응용이고 base 의 결정을 바꾸지 않는다.
2. **schema**: v2 형식은 그대로다. 문서 스키마에 API 서버를 더한다 — 새 저장 스키마라 사용자 결정 1 로 물었고 신설로 확정됐다 (2026-12-30).
3. **선행 ADR 의 전제**: ADR-286 은 접근 보호의 비밀을 「publish 서버 측」 에 둔다고 정했다 (사용자 결정 2). 2026-12-30 범위 결정으로 composition 쪽 서버는 없다 — 그 전제를 승계하지 않는다. 이 ADR 은 접근 보호를 다루지 않고 (다음 ADR), 묶음이 그것을 집행하지 않는다는 사실만 적는다. ADR-346 의 「Preview · Publish 안의 문서 요청은 브라우저 fetch 를 유지한다」 (결정 2) 는 그대로 승계한다 — 코드로 확인했다 (§2 V14).
4. 전제 검증을 판독에 미루지 않는다. 위 1 ~ 3 과 §2 의 사실이 그 검증이다.

| 범위 안                                                | 범위 밖 (이유)                                                                    |
| ------------------------------------------------------ | --------------------------------------------------------------------------------- |
| 묶음의 구조와 내보내기 동작                            | 현재 사용자와 역할 · 401 처리 · 요청과 승인의 완성 (다음 ADR 「보는 사람」)       |
| 게시 런타임의 폴더 · 상대 경로 · 파일 목록             | 사이트 접근 설정 · sitemap · robots · redirect (ADR-286 의 열린 phase 그대로)     |
| 제품이 내는 외부 요청 0 (서체) 과 그 게이트            | Builder 의 배포 형태 (ADR-346)                                                    |
| 언어별 서체 경로 (ja · zh) 의 삭제                     | 일본어 · 중국어를 위한 서체 싣기 (첫 출시의 언어는 한국어 · 영어 — 사용자 결정 3) |
| API 서버 · 환경 설정 파일 · 쿠키 동반 · 비밀 값의 제외 | Builder 안에서 환경을 바꿔 가며 미리 보는 기능                                    |
| 내보내기 전 점검 · 묶음 기록 · 갱신 납품 · 설치 안내   | 명령줄 내보내기 도구 · service worker · 서체 subset · 게시본의 서버 쪽 버전 기록  |
| `<head>` 의 정적 반영 (제목 · 언어 · 설명 · favicon)   | Builder 사용 설명서                                                               |

## 2. 확인한 사실

출처 표시: **[읽음]** 은 이 ADR 을 쓰며 코드를 직접 읽어 확인한 것, **[조사]** 는 위임한 조사의 보고이고 다시 읽지 않은 것, **[실측]** 은 파일을 도구로 읽어 센 것이다 (F14 하나). 나머지는 모두 코드 판독이다 — 빌드 · 실행 · 브라우저 확인은 하지 않았다.

### 2.1 게시 런타임과 프로젝트 파일

| #   | 사실                                                                                                                                                                                                                                    | 자리                                                                                                 | 출처                         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------- |
| V1  | 배포 빌드는 `tsc -b && vite build && vite build --config vite.publish.config.ts` 다. Publish 빌드가 Builder 빌드의 `dist` 에 더한다 (`emptyOutDir: false` · `publicDir: false`)                                                         | `apps/builder/package.json:8` · `apps/builder/vite.publish.config.ts:217-225`                        | [읽음]                       |
| V2  | base 는 `deployBase` — build 면 `/composition/`, 아니면 `/`. 환경 변수로 바꿀 수 없다                                                                                                                                                   | `apps/builder/vite.shared.ts:12-13`                                                                  | [읽음]                       |
| V3  | 정의 자료의 주소는 `define` 으로 박힌다 — `base + "assets/definitions-<hash10>/"`                                                                                                                                                       | `apps/builder/vite.publishDefinitions.ts:230-239`                                                    | [읽음]                       |
| V4  | 진입은 `apps/builder/publish/index.html` 과 `apps/publish/src/boot.ts` 둘이다. `apps/publish/index.html` 과 `apps/publish/vite.config.ts` 는 배포 대상이 아니다                                                                         | `vite.publish.config.ts:233-236` · `.github/workflows/deploy.yml`                                    | [읽음] · 뒤 문장 [조사]      |
| V5  | 빌드 manifest 가 없다. `version.json` 은 Builder 빌드가 내고 `{buildId}` 뿐이다. service worker 가 없다 (ADR-244 가 보류)                                                                                                               | `vite.publish.config.ts` · `apps/builder/vite.config.ts:224-228`                                     | [조사]                       |
| V6  | 프로젝트의 기본 주소는 `/manifest.json` 이고 `new URL(source, location.href)` 로 푼다 — origin 의 맨 위다. `/` 로 끝나는 주소에는 `manifest.json` 을 붙인다. 진입 문서의 inline script 가 같은 식으로 요청을 먼저 시작한다              | `apps/publish/src/App.tsx:413-418` · `catalogProject.ts:103-107` · `apps/builder/publish/index.html` | [읽음]                       |
| V7  | 받는 형태는 셋이다 — zip, v2 manifest (`formatVersion === "2.0.0"` — part 와 자산을 manifest 기준 상대 경로로 받는다), 옛 JSON                                                                                                          | `apps/publish/src/catalogProject.ts:160-187`                                                         | [읽음]                       |
| V8  | 응답이 `text/html` 이면 `PROJECT_NOT_FOUND` 다. 기본 주소의 404 는 오류 없이 파일 놓기 화면이 된다                                                                                                                                      | `catalogProject.ts:166-168` · `App.tsx:343-349`                                                      | [읽음] · 뒤 문장 [조사]      |
| V9  | `ProjectContentV2` 는 `designSystem` · `icons` 를 선택 필드로 갖고 (「publish only」), v2 쓰기는 값이 있으면 part 로 싣는다                                                                                                             | `packages/shared/src/assets/formatV2.ts:48,63-73,166-167`                                            | [읽음]                       |
| V10 | 게시 버튼은 Components 탭의 페이지와 API 표본 행을 빼고 `designSystem` (활성 테마의 한 벌 — 기본 한 벌이면 없음) 과 `icons` 를 더한다. 프로젝트 내보내기 (zip · JSON · 폴더) 는 `collectContent` 그대로라 둘 다 없다                    | `apps/builder/src/builder/main/useCatalogProjectFiles.tsx:97-164`                                    | [읽음]                       |
| V11 | 서체 등록부는 Builder 의 localStorage (`composition.font-registry`) 에서 온다 — 프로젝트 단위가 아니다. v2 의 자산은 document 와 fontRegistry 의 참조를 따라 실린다                                                                     | `useCatalogProjectFiles.tsx:106` · `formatV2.ts:141`                                                 | [읽음] · 앞 문장의 키 [조사] |
| V12 | 어느 모드에서든 자산의 바이트를 먼저 전부 받아 blob 주소로 바꾼다. 상대 경로를 직접 가리키는 해석기 (`v2AssetPathMap`) 는 있으나 호출처가 없다                                                                                          | `catalogProject.ts:52-80` · `formatV2.ts:294`                                                        | [조사]                       |
| V13 | 페이지 이동은 hash 다. 게시 런타임에 BroadcastChannel · `window.opener` · postMessage · 라이선스 검사가 없다                                                                                                                            | `App.tsx:115-147`                                                                                    | [조사]                       |
| V14 | 브라우저 저장소 키는 origin 단위다 — `composition:table-state:v1:` · `composition:resizable:v1:` (localStorage) · `composition:definitions:whole` (sessionStorage)                                                                      | `tableState.ts:612` · `resizableStorage.ts:14` · `apps/publish/src/definitionData.ts:42`             | [읽음]                       |
| V15 | 런타임이 문서에서 읽어 적용하는 것: 제목 · `<html lang · dir>` · 설명 · theme-color · favicon · apple-touch-icon · Web App Manifest. 계산만 하고 쓰지 않는 것: socialImage · robots. 읽는 런타임이 없는 것: sitemap · redirect · access | `packages/shared/src/catalog/runtime/documentHead.ts` · `siteMeta.ts`                                | [조사]                       |
| V16 | zip 쓰기는 `packV2Zip` (jszip — v2 세대 전용), 폴더 쓰기는 `fsaDirectoryTarget`, 폴더 고르기는 `showDirectoryPicker` (지원 브라우저에서만 메뉴에 나온다)                                                                                | `formatV2.ts:317-328` · `apps/builder/src/lib/assets/projectDirectoryLink.ts:135`                    | [읽음] · 메뉴 [조사]         |

### 2.2 외부 요청과 서체

| #   | 사실                                                                                                                                                                                                                                                                          | 자리                                                                                                                                                                                                        | 출처                     |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| F1  | 열 때마다 `fonts.googleapis.com/css2` 를 한 번 부른다. family 는 Inter · Roboto · Open Sans · Lora · Roboto Mono 다. 뒤 넷은 선택 목록에 없다                                                                                                                                 | `apps/publish/src/App.tsx:66-92,412` · `apps/builder/src/builder/fonts/customFonts.ts:328-347`                                                                                                              | [읽음]                   |
| F2  | Adobe 서버 (`use.typekit.net`) 의 face 여섯을 `@font-face` 로 항상 주입한다 — Adobe Clean Spectrum (sans · serif, 정자 · 기울임) 과 `source-code-pro` (400 · 700). 파일은 그 family 가 그려질 때 요청된다 (브라우저 동작 — 실행 미확인)                                       | `packages/rendering/src/primitives/spectrumFonts.ts:16-135` · `App.tsx:68-74`                                                                                                                               | [읽음]                   |
| F3  | Code · Kbd · OtpInput 의 기본 rule 이 `source-code-pro` 다. 서체를 고르지 않은 문서도 이 컴포넌트를 쓰면 Adobe 서버를 부른다                                                                                                                                                  | `packages/shared/src/components/styles/generated/Code.css:93` · `Kbd.css:99` · `OtpInput.css:56`                                                                                                            | [읽음]                   |
| F4  | 문서나 요소의 `lang` 이 ja · zh 이고 글자가 언어 기본 서체를 쓰면 `use.typekit.net/<kit>.js` 를 부른다. ko · en 은 해당 없다 (언어별 서체가 없다)                                                                                                                             | `packages/shared/src/catalog/runtime/spectrumLocaleFonts.ts:37,155-188` · `documentHead.ts:312` · `packages/rendering/src/primitives/spectrumLocaleFonts.ts`                                                | [읽음]                   |
| F5  | Publish 에는 Inter 의 로컬 `@font-face` 가 없다 — Google 로만 온다. Preview 는 로컬 woff2 를 쓴다                                                                                                                                                                             | `apps/builder/src/fonts/builtinFonts.ts:11-41` · `apps/builder/src/preview/index.tsx`                                                                                                                       | [조사]                   |
| F6  | 저장소의 서체 파일은 넷이다 (`apps/builder/public/fonts/`) — Inter 가변 woff2 352 KB · ttf 880 KB, Pretendard 가변 woff2 2.06 MB · ttf 6.74 MB. 옆에 라이선스 파일이 없다                                                                                                     | `ls apps/builder/public/fonts`                                                                                                                                                                              | [읽음]                   |
| F7  | Publish 의 Pretendard 는 npm `pretendard` 의 정적 CSS 다 (`pretendard/dist/web/static/pretendard.css`). 패키지는 `OFL-1.1` 로 적는다                                                                                                                                          | `apps/publish/src/App.tsx:58` · `node_modules/.pnpm/pretendard@1.3.9`                                                                                                                                       | [읽음] · 라이선스 [조사] |
| F8  | Canvas 는 서체를 `fetch` 로 받아 IndexedDB 에 둔다. Pretendard · Inter 는 로컬 ttf, S2 face 는 Adobe 서버의 주소, ja · zh 는 kit 의 버퍼, 올린 서체는 자산의 바이트다                                                                                                         | `apps/builder/src/builder/workspace/canvas/skia/fontManager.ts` · `loadCustomFontsToSkia.ts:118-250`                                                                                                        | [조사]                   |
| F9  | 올린 서체는 자산으로 저장되고 등록부는 참조만 갖는다. 옛 형식에서 온 `remote-url` face 는 그대로 통과한다                                                                                                                                                                     | `packages/shared/src/types/font.types.ts` · `packages/shared/src/utils/fontRegistry.ts`                                                                                                                     | [조사]                   |
| F10 | 빌드 테스트의 host 기준선이 `fonts.googleapis.com` · `use.typekit.net` · `dummyjson.com` · `jsonplaceholder.typicode.com` 을 허용한다. 실행 중의 외부 요청을 보는 검사와 CSP 가 없다                                                                                          | `apps/builder/src/publish/__tests__/publishFirstLoad.build.test.ts:196-214`                                                                                                                                 | [읽음]                   |
| F11 | 옛 바인딩 키워드 `JSONPLACEHOLDER` · `DUMMYJSON` 이 외부 주소로 풀린다. 게시 런타임에서 닿는지는 확인하지 못했다                                                                                                                                                              | `packages/shared/src/hooks/useCollectionData.tsx:114-134`                                                                                                                                                   | [읽음]                   |
| F12 | 작성자가 적은 주소는 그대로 나간다 — Image 의 `src` · favicon · Chart 의 파일. `asset:` 이 아닌 값은 바꾸지 않는다                                                                                                                                                            | `packages/shared/src/utils/assetRef.ts` · `domBinding.runtime.ts` · `documentHead.ts`                                                                                                                       | [조사]                   |
| F13 | 아이콘은 모두 같은 origin 이다 — 기본 묶음, 프로젝트 파일의 `icons`, 없는 이름을 처음 그릴 때 받는 전체 청크                                                                                                                                                                  | `packages/shared/src/catalog/runtime/coreIconData.ts` · `apps/publish/src/catalogSession.ts:14,30`                                                                                                          | [조사]                   |
| F14 | 기본 서체 Pretendard 에는 한글 11,172 자와 가나 174 / 176 자가 있고 한자 (CJK 통합 한자 20,992 자) 는 하나도 없다. Inter 에는 셋 다 없다. 기본 서체의 CSS 목록은 generic 으로 끝나 DOM 은 없는 글자를 기기의 서체로 그리고, Canvas 는 기기의 서체를 읽지 못한다 (실행 미확인) | `apps/builder/public/fonts/PretendardVariable.ttf` · `InterVariable.ttf` 의 cmap (fontTools, 2026-12-30) · `packages/rendering/src/primitives/spectrumFonts.ts:9` · `defaultFontFallback.test.ts` 의 머리말 | [실측] · 뒤 문장 [읽음]  |

### 2.3 API 요청

| #   | 사실                                                                                                                                                                                                                  | 자리                                                                                               | 출처                   |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------- |
| A1  | `EndpointEntry` 는 `baseUrl` 과 `path` 를 문자열로 갖는다. 검증은 문자열인지만 본다 — 형식 · https · 절대 주소 검사가 없다                                                                                            | `packages/shared/src/catalog/document/types.ts:2271-2299` · `validation.ts`                        | [읽음] · 검증 [조사]   |
| A2  | 주소는 `new URL(baseUrl + path, window.location.href)` 로 만든다. 상대 주소는 페이지 기준으로 풀린다                                                                                                                  | `packages/shared/src/collections/executeCollectionEndpoint.ts:255`                                 | [읽음]                 |
| A3  | 템플릿은 `path` 와 query 값에서만 풀린다. `baseUrl` · header · body 는 그대로 나간다                                                                                                                                  | `executeCollectionEndpoint.ts:111-158,258-266`                                                     | [읽음]                 |
| A4  | `env` 는 예약 루트이고 해석기가 없다. ADR-212 와 ADR-214 가 서로에게 넘겼다                                                                                                                                           | `packages/shared/src/state/template.ts:24-25,80`                                                   | [읽음] · ADR [조사]    |
| A5  | `fetch` 에 주는 것은 method · headers · signal · body 뿐이다. `credentials` 를 정하지 않는다                                                                                                                          | `executeCollectionEndpoint.ts:326-333` (파일 안 `credentials` 0건)                                 | [읽음]                 |
| A6  | `executionMode === "server"` 는 오류로 끝난다. `serverConfig` 와 `retryCount` 는 소비처가 없다                                                                                                                        | `executeCollectionEndpoint.ts:252-253`                                                             | [읽음] · 소비처 [조사] |
| A7  | 실행용 투영 (`toRuntimeApiEndpoint`) 은 header 를 그대로 싣는다. shared 실행기에 비밀 값을 다루는 코드가 없다. 그래서 `{{secret.NAME}}` 이 글자 그대로 나갈 수 있다 (실행 미확인). 업로드 경로만 보내지 않고 거절한다 | `packages/shared/src/collections/collectionSnapshot.ts:72-108` · `upload/resolveUploadEndpoint.ts` | [읽음] · 업로드 [조사] |
| A8  | 비밀 값은 Builder 의 IndexedDB 에만 있고 저장 당시의 origin 에 묶인다 (`assertSecretOrigins`). 프록시는 개발 서버 전용이다                                                                                            | `apps/builder/src/builder/panels/datatable/utils/secretVault.ts` · `apps/builder/vite.config.ts`   | [조사]                 |
| A9  | Builder 화면은 주소를 풀지 못하면 `baseUrl: "https://api.example.com"` 을 넣는다                                                                                                                                      | `apps/builder/src/utils/data/apiUrl.ts:15-31`                                                      | [읽음]                 |
| A10 | 스키마 가져오기는 OpenAPI 의 `servers[0].url` 하나를 `baseUrl` 로 읽는다                                                                                                                                              | `apps/builder/src/builder/panels/datatable/schemaImport/schemaImport.ts:132-140`                   | [조사]                 |
| A11 | 실패 처리: 조회는 `HTTP <status>` 오류와 빈 목록의 알림, 제출은 toast 다. 상태 코드를 가르는 것은 「모아서 저장」 뿐이다 (401 · 403 = 거절). 로그인으로 보내는 코드는 없다                                            | `executeCollectionEndpoint.ts:334` · `collections/save/judgeSave.ts`                               | [읽음] · 뒤 [조사]     |
| A12 | Builder 의 Preview 는 평범한 endpoint 행을 Builder 가 실행해 보내고, 템플릿 · cursor · 보기가 있는 endpoint 와 reload · 제출은 iframe 이 직접 요청한다. Publish 는 전부 직접 요청한다                                 | `CatalogPreviewFrame.tsx:123-133` · `apps/publish/src/catalogSession.ts:46`                        | [조사]                 |
| A13 | `baseUrl` 을 적은 비테스트 파일은 42 개다. AI 제공자 설정 6 개는 endpoint 와 무관하다                                                                                                                                 | `grep -rl baseUrl apps packages`                                                                   | [읽음]                 |

### 2.4 Phase 0 이 더 확인할 것

- 지금 게시 화면이 실제로 내는 요청의 목록 (기본 문서 · Code 가 있는 문서 · ja · zh 문서). 이것이 G5 의 대조 기준이다.
- 상대 경로 (`base: "./"`) 로 빌드한 Publish 가 Chromium 과 WebKit 에서 열리는지 — lazy 청크, CSS 안의 서체 주소, 정의 자료, `modulePreload` 를 끈 설정과의 조합.
- Publish 빌드의 출력 폴더를 옮겼을 때 진입 문서가 놓이는 자리 (Vite 는 root 기준 경로를 보존한다).
- `apps/publish/index.html` 과 `apps/publish/vite.config.ts` 를 쓰는 곳. 진입 문서가 둘이면 내보내기가 고칠 대상이 어느 것인지 정한다.
- A7 의 실측 — 비밀 값 header 가 Preview 와 Publish 에서 실제로 어떻게 나가는지.
- F11 의 분기가 게시 런타임에서 닿는지.
- 브라우저 저장소 키에 프로젝트 id 가 들어가는지 (R11).
- 지금 배포물에 오픈소스 고지 (라이선스 주석) 가 남아 있는지.
- 모든 컴포넌트 type 을 담은 시험 문서가 이미 있는지 (ADR-353 의 시험 자료).
- endpoint 의 주소를 읽고 쓰는 자리의 전수 목록 (R3).

## 3. 묶음의 구조

묶음은 게시 런타임의 폴더에 프로젝트와 몇 파일을 더한 것이다. 런타임 폴더의 구조를 바꾸지 않으므로 진입 문서 안의 주소가 그대로 맞는다.

```text
<묶음>/
  index.html              진입 문서 — 제목 · 언어 · 설명 · favicon 을 써 넣는다
  assets/                 게시 런타임 (JS · CSS · 서체 · 정의 자료 — 내용 해시 이름)
  runtime.json            런타임의 파일 목록
  project/
    manifest.json         v2 manifest
    parts/<sha>.json      document · fonts · designSystem · icons
    assets/<sha>.<ext>    이미지 · 올린 서체
  config.json             환경 설정 — 납품 뒤 고객이 고치는 파일
  config.example.json     내보낼 때의 값 (갱신 때 새 key 를 견준다)
  bundle.json             묶음 기록
  licenses/               서체와 오픈소스의 라이선스 문서
  README.txt              설치 안내
```

- 프로젝트의 기본 주소는 진입 문서 기준 `project/manifest.json` 이 된다. `?project=` 는 그대로 받는다.
- Builder 배포물의 `publish/` 폴더는 프로젝트가 없는 같은 구조다. 프로젝트가 없으면 지금처럼 파일 놓기 화면이 뜬다 (V8).
- 진입 문서에 「묶음」 표시를 넣는다. 표시가 있으면 런타임이 환경 설정 파일을 요구한다. Builder 의 게시 버튼으로 연 화면에는 표시가 없다.

## 4. 게시 런타임 — 폴더 · 상대 경로 · 파일 목록

| 항목      | 지금                                            | 바꾼 뒤                                                                                       |
| --------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 출력 폴더 | `dist/publish/index.html` + `dist/assets/` 공용 | `dist/publish/` 하나에 진입 문서와 `assets/` 가 모두 있다                                     |
| base      | `/composition/` (`deployBase`)                  | 상대 경로 (`./`). 개발 서버는 지금과 같다                                                     |
| 정의 자료 | `define` 에 절대 주소                           | 진입 문서 기준 상대 주소로 푼다                                                               |
| 프로젝트  | `/manifest.json` (origin 의 맨 위)              | `project/manifest.json` (진입 문서 기준). inline script 와 `catalogProjectRequestUrl` 을 함께 |
| 파일 목록 | 없음                                            | 빌드가 `runtime.json` 을 낸다 — 경로 · 크기 · sha256 · build id                               |
| Inter     | Google Fonts                                    | 런타임이 import 하는 로컬 파일 (`publicDir: false` 라 `public/fonts` 는 따라오지 않는다)      |

- `runtime.json` 은 Publish 빌드의 `generateBundle` 단계에서 산출물 전체로 만든다. 사람이 적지 않는다.
- Builder 의 게시 버튼이 여는 주소 (`<base>publish/`) 는 그대로다.
- 진입 문서의 inline script 는 테스트가 글자로 대조한다 (`projectRequestScript.static.test.ts`). 두 자리를 같이 고친다.
- Builder 의 배포물은 게시 런타임이 Builder 와 나누던 자산을 따로 갖게 돼 커진다. Builder 의 번들 크기는 판정 대상이 아니다.

## 5. 서체 — 제품이 내는 외부 요청 0

| 서체                                                  | 지금 Publish               | 지금 Canvas       | 바꾼 뒤                                                                              |
| ----------------------------------------------------- | -------------------------- | ----------------- | ------------------------------------------------------------------------------------ |
| Pretendard (기본)                                     | npm 정적 CSS (같은 origin) | 로컬 ttf          | 같은 origin 그대로. 싣는 형태는 Phase 0 이 정한다 (아래)                             |
| Inter                                                 | Google Fonts               | 로컬 ttf          | 로컬 woff2 — Preview 와 같은 `@font-face`                                            |
| Roboto · Open Sans · Lora · Roboto Mono               | Google CSS 에만 있다       | 없음              | 지운다 (선택 목록에 없다)                                                            |
| `source-code-pro` (Code · Kbd · OtpInput · Monospace) | Adobe 서버                 | Adobe 서버의 주소 | OFL 배포본 파일을 저장소에 싣고 Canvas · Preview · Publish 가 읽는다                 |
| Adobe Clean Spectrum (sans · serif)                   | Adobe 서버                 | Adobe 서버의 주소 | 제품에서 뺀다 — 선택 목록과 face 목록에서 지운다                                     |
| Adobe Clean Han (ja · zh 넷)                          | Adobe 서버의 script        | kit 의 버퍼       | 제품에서 뺀다 — 언어별 서체 경로를 지운다. 대신할 서체는 싣지 않는다 (사용자 결정 3) |
| 올린 서체                                             | 자산 → blob 주소           | 자산의 바이트     | 묶음 안 자산의 주소 (결정 5)                                                         |
| `remote-url` face (옛 형식)                           | 그대로 통과                | —                 | 묶음에 싣지 않고 점검이 알린다                                                       |

- **이름은 그대로 둔다.** rule 의 `font-family` 값 (`source-code-pro`) 은 바꾸지 않고 face 의 출처만 바꾼다. D3 의 값이 움직이지 않는다.
- **같은 파일**: DOM 은 woff2, Canvas 는 ttf 를 읽는다. ttf 는 지금처럼 woff2 에서 만든다 (`scripts/prepare-skia-fonts.py`).
- **Pretendard 의 형태**: 지금 Publish 는 정적 9 굵기 (woff2 · woff 18 파일), Preview 는 가변 woff2 하나다. 묶음에는 한 형태만 싣는다. Phase 0 이 첫 화면에 받는 양을 재서 정한다 — 정적은 쓰는 굵기만 받고, 가변은 한 번에 2.06 MB 다.
- **Adobe Clean Spectrum** (사용자 결정 2): 선택 목록의 「Adobe Clean Spectrum」 을 지우고, `SPECTRUM_SANS_FONT_CSS` 에서 그 face 를 뺀다. 그 서체를 고른 옛 문서는 기본 서체로 그려진다 — 점검이 알린다.
- **일본어 · 중국어** (사용자 결정 2 · 3): 언어별 서체를 없애고 대신할 서체를 싣지 않는다. 지우는 것은 언어별 조회와 CSS (`spectrumLocaleFont` · `SPECTRUM_LOCALE_FONT_CSS`), Adobe 서버의 script 를 부르는 경로 (`loadSpectrumLocaleFont` · `observeSpectrumLocaleFonts` 와 `documentHead.ts` 의 호출), 기본 서체를 언어별로 바꾸는 자리 (`catalogLocaleFontFamily` 와 `compositionRoot.ts` 의 호출), Canvas 가 kit 의 버퍼를 읽는 경로 (`loadSpectrumLocaleFontsToSkia` 와 `CatalogBuilderCore.tsx` 의 호출) 다. 그 언어의 문서도 기본 서체로 그린다 — 가나는 Pretendard 가 그리고, 한자는 Preview 와 묶음에서 기기의 서체가 그린다 (F14). Canvas 는 한자를 같게 그리지 못한다 — 첫 출시의 언어 밖이라 받아들인다 (R15). `lang` 속성과 언어 설정은 그대로 둔다 — 없어지는 것은 서체뿐이다. 그 언어를 쓰게 되면 사용자 결정 3 을 다시 열고, 그때 서체와 라이선스를 정한다.
- **Adobe 서버에서 서체를 받던 시험**: parity 의 `spectrumFont.browser.test.ts` 는 저장소의 파일을 읽도록 고친다. 언어별 서체만 보는 시험 둘 (`spectrumLocaleFont.browser.test.ts` · `adr344LocaleLookup.test.ts`) 은 지우는 경로의 시험이라 함께 없어진다 — 파일 삭제는 그때 사용자에게 따로 확인한다. 언어별 서체를 기대하는 시험 넷 (`defaultFontFallback.test.ts` · `ruleTextDocumentFont.test.ts` · `phase4eTheme.test.tsx` · `s2FrameLocaleTextFont.test.tsx`) 은 기대값을 「언어가 달라도 기본 서체」 로 고치고, 그것만 보는 시험이면 지운다 — Phase 1 이 시험마다 정한다. 규칙 문서 `.claude/rules/text-font.md` §1 의 상속 줄 (기본 서체를 가장 가까운 언어로 푼다) 도 같이 고친다. 시험이 외부 서버에 기대지 않게 된다.

### 라이선스 표 (Phase 0 이 채운다 — G0)

| 서체                 | 저장소의 근거                        | 재배포     | 할 일                                             |
| -------------------- | ------------------------------------ | ---------- | ------------------------------------------------- |
| Pretendard           | npm 패키지 `"license": "OFL-1.1"`    | 가능       | 원문을 `licenses/` 에 싣는다                      |
| Inter                | 없음 (외부 근거: rsms/inter OFL 1.1) | 가능       | 원문을 서체 옆과 `licenses/` 에 둔다              |
| Source Code Pro      | 없음 (새로 들인다)                   | 가능 (OFL) | 배포본과 원문을 받아 대조한다                     |
| Adobe Clean Spectrum | 없음                                 | **불가**   | 싣지 않는다 (Adobe Fonts 약관)                    |
| Adobe Clean Han      | 없음                                 | **불가**   | 싣지 않는다                                       |
| Lucide 아이콘        | 확인 전                              | 확인 전    | 묶음에 아이콘 path 가 실린다 — 고지 문구를 싣는다 |
| 런타임의 npm 의존    | 확인 전 (배포물에 고지가 남는지)     | —          | 빌드가 고지 문서를 모아 `licenses/` 에 싣는다     |

올린 서체는 사용자가 가져온 것이다. 묶음에 실린다는 사실과 라이선스의 책임을 점검이 알린다 (ADR-014 의 위험 그대로).

## 6. 환경 설정과 API 서버

### 6.1 문서 — API 서버

```ts
// 모양만 — 이름과 key 규칙은 Phase 0 에서 확정한다
interface ApiServerEntry {
  kind: "apiServer";
  id: DataApiServerId;
  /** 패널에 보이는 이름 */
  name: string;
  /** 환경 설정 파일의 key — 영문 소문자 · 숫자 · 하이픈, 프로젝트 안에서 하나 */
  key: string;
  /** 만드는 동안 Builder 와 Preview 가 쓰는 주소 */
  baseUrl: string;
  /** 쿠키 동반 — 기본 "same-origin" */
  credentials: "same-origin" | "include";
}
// EndpointEntry: baseUrl 을 지우고 serverId 를 둔다. ProjectEntry: apiServerIds.
```

- **정본은 하나다.** endpoint 에 주소를 남기지 않는다. 남기면 두 값이 어긋난다.
- **푸는 자리는 하나다.** 실행기가 읽는 모양 (`ApiEndpointDefinition`) 은 주소가 풀린 채로 둔다. 문서의 API 서버와 환경 설정을 합쳐 주소와 쿠키 동반을 정하는 일은 투영 (`toRuntimeApiEndpoint` 의 자리) 이 맡는다. 실행기는 `credentials` 하나만 더 읽는다.
- **명령과 변경 형식**: API 서버의 추가 · 수정 · 삭제 명령을 `commands/data.ts` 에 둔다. endpoint 가 가리키는 API 서버는 지울 수 없다. `DataChange` 에는 API 서버를 정하는 op 를 더하고, endpoint 를 정하는 op 의 `baseUrl` 을 API 서버의 key 로 바꾼다 — AI 와 agent 의 진입점이 함께 바뀐다.
- **Builder 화면**: Data 패널에 API 서버 목록 (이름 · 주소 · 쿠키 동반) 을 둔다. endpoint 편집기의 주소 칸은 「API 서버 고르기 + 경로」 가 된다. 주소 한 줄을 붙여 넣으면 origin 이 같은 API 서버를 고르고, 없으면 새로 만들지 묻는다. 풀지 못한 주소에 `https://api.example.com` 을 넣던 동작 (A9) 은 없앤다.
- **스키마 가져오기**: `servers[0].url` 로 API 서버를 하나 만들거나 같은 주소의 것을 다시 쓴다.
- **비밀 값**: 저장 당시의 origin 에 묶는 규칙은 그대로다. origin 은 API 서버의 주소에서 나온다.

### 6.2 환경 설정 파일

```json
{
  "formatVersion": 1,
  "apiServers": {
    "main": {
      "baseUrl": "https://erp.example.internal/api",
      "credentials": "include"
    }
  }
}
```

| 규칙                        | 내용                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------ |
| 읽는 때                     | 진입 문서의 「묶음」 표시가 있을 때, 프로젝트 요청과 나란히, 캐시 없이                           |
| 주소                        | 절대 주소 (`http` · `https`) 또는 같은 origin 의 경로 (`""` · `/api`). 다른 scheme 은 거절한다   |
| 쿠키 동반                   | 생략하면 문서의 값. `include` 는 고객 서버가 교차 출처와 자격 증명을 허용해야 한다               |
| 문서에 있고 파일에 없는 key | 화면을 열지 않고 사유와 고치는 법을 보인다 (사용자 결정 5). 파일이 없거나 JSON 이 아닐 때도 같다 |
| 파일에 있고 문서에 없는 key | 알리고 무시한다 (다음 ADR 이 항목을 더해도 옛 런타임이 열린다 — R13)                             |
| HTML 응답 · JSON 아님       | 「환경 설정 파일을 찾지 못했다」 로 다룬다 (R5)                                                  |
| 비밀 값                     | 적지 않는다. 설치 안내에 이유를 적는다 (HC5)                                                     |

### 6.3 요청

- 주소는 풀린 API 서버 주소와 `path` 로 만든다 (A2 의 식 그대로).
- `credentials` 를 `fetch` 에 넘긴다. 지금 값 (정하지 않음 = `same-origin`) 이 기본이라 기존 문서의 동작은 바뀌지 않는다.
- 값에 비밀 값 참조가 든 header 는 요청에서 뺀다. 게시 화면과 Preview 의 직접 요청 모두에 해당한다. Builder 가 대신 실행하는 경로 (`dataActions.ts`) 는 지금처럼 비밀 값을 풀어 보낸다.
- `executionMode: "server"` 는 지금처럼 오류다. 내보내기 전 점검이 먼저 막는다.

## 7. 내보내기 전 점검

| 항목                                                   | 등급 | 보이는 것                                                    |
| ------------------------------------------------------ | ---- | ------------------------------------------------------------ |
| `executionMode: "server"` 인 endpoint                  | 막음 | endpoint 이름. 묶음에서 실행되지 않는다                      |
| 참조는 있는데 바이트가 없는 자산                       | 막음 | 자산을 쓰는 요소                                             |
| 문서 검증 실패                                         | 막음 | 지금 게시 버튼과 같은 사유                                   |
| 없어진 서체 (Adobe Clean Spectrum) 를 고른 요소        | 알림 | 요소. 기본 서체로 그려진다                                   |
| 작성자가 적은 외부 주소 (이미지 · 차트 파일 · favicon) | 알림 | 주소와 쓰는 요소. 막지 않는다 (사용자 결정 4)                |
| 비밀 값을 쓰는 header · 인증 설정                      | 알림 | endpoint 이름. 묶음의 요청에서 빠진다                        |
| API 서버 목록                                          | 알림 | key · 만드는 동안의 주소 · 쿠키 동반. 고객이 고칠 값이다     |
| 올린 서체                                              | 알림 | face 수. 라이선스의 책임                                     |
| `remote-url` face                                      | 알림 | 묶음에 실리지 않는다                                         |
| 대상이 없는 규칙                                       | 알림 | 지금 게시 버튼의 경고 그대로 (`catalogUnsetTargetRuleCount`) |
| 옛 표본 주소를 쓰는 바인딩                             | 알림 | F11 이 게시 런타임에서 닿는 경우에만                         |

- 점검은 읽기만 한다. 문서를 고치지 않는다.
- 「막음」 이 하나라도 있으면 내보내기 버튼이 눌리지 않는다. 항목을 누르면 그 요소나 endpoint 로 간다.
- 점검의 결과는 내보낸 묶음의 `bundle.json` 에 요약으로 남긴다.

## 8. 내보내기 동작

1. 내용을 모은다 — 게시 버튼과 같은 가공 (V10) 에 서체 목록 줄이기 (결정 4) 를 더한다.
2. 점검한다 (§7).
3. `runtime.json` 을 읽고 런타임 파일을 받는다. 받은 바이트의 sha256 을 목록과 대조한다.
4. 프로젝트를 v2 세대로 만든다 (`designSystem` · `icons` part 포함).
5. 진입 문서에 제목 · 언어 · 설명 · favicon 과 「묶음」 표시를 써 넣는다.
6. `config.json` · `config.example.json` · `bundle.json` · `licenses/` · `README.txt` 를 만든다.
7. zip 으로 내려받거나 고른 폴더에 쓴다.

- **메뉴**: 파일 메뉴의 「프로젝트 내보내기」 옆에 「납품 묶음 내보내기」 를 둔다. 명령으로 등록해 단축키 표와 agent 가 같은 명령을 부른다. 파일을 쓰는 동작이라 agent 호출은 확인을 거친다.
- **형태**: zip 이 기본이다. 폴더에 쓰기는 지원하는 브라우저에서만 보인다 (HC9).
- **같은 폴더에 다시 쓰기**: `config.json` 은 건드리지 않는다. 이전 `bundle.json` 에 있고 새 목록에 없는 파일만 지운다 — 묶음이 쓴 파일만 지우고, 고객이 둔 다른 파일은 그대로 둔다.
- **결과**: 파일 수, 전체 크기, 서체별 크기, API 서버 목록을 보인다.
- **같은 입력이면 같은 바이트**: 내보낸 시각을 뺀 나머지가 같다. 갱신 납품에서 바뀐 파일만 옮길 수 있다.

## 9. 묶음 기록과 캐시

```json
{
  "formatVersion": 1,
  "exportedAt": "2026-12-30T05:00:00Z",
  "runtime": { "buildId": "…" },
  "project": { "id": "…", "name": "…", "revision": 12 },
  "checks": { "blocked": 0, "notices": 3 },
  "files": [{ "path": "assets/publish-….js", "bytes": 123456, "sha256": "…" }]
}
```

| 파일                                                                                    | 이름      | 캐시                                                        |
| --------------------------------------------------------------------------------------- | --------- | ----------------------------------------------------------- |
| `index.html` · `config.json` · `bundle.json` · `project/manifest.json` · `runtime.json` | 고정      | 런타임이 캐시 없이 읽는다. 설치 안내에 서버의 헤더를 적는다 |
| `assets/**` · `project/parts/**` · `project/assets/**`                                  | 내용 해시 | 길게 캐시해도 된다                                          |

런타임은 `bundle.json` 을 읽지 않는다. 사람과 도구가 확인하는 기록이다.

## 10. 설치 안내 (`README.txt`)

고객의 서버 담당자가 읽는다. 한국어와 영어로 싣는다.

- 폴더를 웹서버의 어느 경로에든 올린다. 파일을 직접 여는 방식은 되지 않는다.
- `config.json` 에서 API 서버의 주소를 고친다. 비밀 값은 적지 않는다.
- 화면과 API 의 주소가 다르면 API 서버가 교차 출처와 자격 증명을 허용해야 한다. 같은 주소로 두는 편이 단순하다 (역방향 프록시).
- 캐시: §9 의 표.
- 갱신: 새 묶음을 덮어쓰되 `config.json` 은 남긴다. `config.example.json` 에 새 key 가 있으면 옮긴다.
- 확인: `bundle.json` 의 해시로 파일이 온전한지 본다.
- 권장 보안 헤더의 예 (Content-Security-Policy — 자기 origin 과 API 주소만 허용). 강제하지 않는다.
- 지원 브라우저: Chrome · Safari.

## 11. 단계

실행 순서는 0 → 5 다. 1 과 3 은 서로 독립이라 순서를 바꿀 수 있다. 2 는 4 의 선행이다.

| Phase | 내용                                                                                                                                                                                              | Gate |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 0     | §2.4 의 확인과 실측. 요청 목록 기준선. 상대 경로 시험 빌드. 라이선스 표. endpoint 주소의 읽기 · 쓰기 전수. 제품 코드 변경 0 (상주 시험은 추가한다)                                                | G0   |
| 1     | 서체 — Google 주입 삭제, Inter 로컬, Source Code Pro 파일, Adobe 서버 전용 서체의 제거, 언어별 서체 경로 (ja · zh) 의 삭제, 옛 표본 주소 분기 정리. host 기준선 비우기. Canvas 와 Preview 의 대조 | G1   |
| 2     | 게시 런타임 — 출력 폴더, 상대 경로, 정의 자료와 프로젝트의 주소, `runtime.json`. Builder 의 게시 버튼 확인                                                                                        | G2   |
| 3     | API 서버와 환경 설정 — 문서 스키마 · 명령 · `DataChange` · 패널 · 스키마 가져오기 · 투영 · `credentials` · 비밀 값 header 제외 · 설정 파일 읽기                                                   | G3   |
| 4     | 내보내기 — 점검, 내용 모으기, v2 쓰기, 진입 문서, 묶음 기록, 라이선스 · 안내 문서, zip · 폴더, 메뉴와 명령, 자산을 주소로 가리키기 (결정 5)                                                       | G4   |
| 5     | 끝에서 끝 — 인터넷을 끊은 두 브라우저, 하위 경로, 환경 전환, 갱신 납품, Preview 와의 대조, 첫 화면 시간. 변경 기록과 문서                                                                         | G5   |

추정: 신규 소스 약 22 · 변경 소스 약 40 · 시험 약 28 파일. Phase 0 이 다시 센다. 1.5 배를 넘으면 Phase 0 의 목록을 보강한다 (새 ADR 로 나누는 사유가 아니다).

## 12. 검증

### 측정 조건

| 질문        | 이 ADR 의 답                                                                                                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 대상의 출처 | 시험 문서는 만든 것이다 (모든 type · 올린 서체 · 큰 이미지 · 문서 언어 ko · en 과 불리한 경우의 ja · zh). 요청의 **유무** 만 판정한다. 크기와 시간은 G5 의 첫 화면 하나만 재고, 그 값은 이 문서에 한한다고 적는다         |
| 불리한 경우 | 깊이가 다른 하위 경로, WebKit, ja · zh 문서 (서체를 싣지 않는 언어 — 요청이 나가지 않는지만 본다), Code 가 있는 문서, 설정 파일이 없는 묶음, 캐시에 옛 설정이 남은 상태, 교차 출처 API 와 쿠키, 같은 폴더에 다시 내보내기 |
| 대조군      | Phase 0 의 요청 목록 (변경 전). 같은 문서 · 같은 브라우저 · 같은 서버로 변경 뒤를 잰다                                                                                                                                    |
| 소비 경로   | 묶음을 실제 정적 서버에 올려 연다. 내보내기 함수의 반환값만 보지 않는다. API 는 시험 서버가 받은 요청 (주소 · 쿠키 · header) 으로 확인한다                                                                                |
| oracle      | 브라우저의 네트워크 기록과 시험 서버의 수신 기록이다. 제품 코드가 만든 목록 (`runtime.json` · `bundle.json`) 을 판정 기준으로 쓰지 않는다 — 그것들은 실제 파일과 대조되는 쪽이다                                          |

### 반례 목록 (Gate 가 요구하는 것)

- **외부 요청**: 인터넷을 막은 상태에서 묶음 origin 과 시험 API 밖의 요청 0. 막힌 요청이 하나라도 기록되면 실패다.
- **경로**: `/` 와 `/a/b/` 두 자리에서 모든 type 의 문서가 열리고 404 가 0 이다.
- **환경 전환**: `config.json` 의 주소만 바꿔 두 번째 시험 서버가 요청을 받는다. 첫 번째 서버는 받지 않는다.
- **쿠키**: `same-origin` 이면 다른 origin 의 서버에 쿠키가 없고, `include` 면 있다.
- **비밀 값**: 시험 서버가 받은 header 에 `{{secret.` 이 없다.
- **갱신**: 고친 `config.json` 이 다시 내보낸 뒤에도 같다. 없어진 파일은 지워지고 고객이 둔 파일은 남는다.
- **온전함**: 묶음의 모든 파일이 `bundle.json` 의 해시와 같다. zip 과 폴더의 내용이 같다.
- **서체 대칭**: 같은 문서의 Canvas 와 Preview 가 같은 서체 파일을 읽고 글자 폭이 기준 안이다 (`cross-check`). 대상은 한국어 · 영어 글자다 (R15).
- **Preview 와 묶음**: 같은 문서와 같은 시험 API 로 두 화면의 표 · 차트 · 폼이 같은 값을 보인다 (R14).

### 완료 전

- 동작이 바뀌므로 다른 에이전트 (`evaluator`) 가 Builder 에서 내보내고 묶음을 여는 것까지 따로 확인한다.
- 사용자에게 보이는 변경이라 변경 기록 조각을 쓴다.

## 13. 범위 밖

- 현재 사용자와 역할, 401 처리, 로그인으로 보내기, 요청과 승인의 완성 — 다음 ADR.
- 사이트 접근 설정 (`site.access`) 의 처분. 묶음은 그것을 집행하지 않는다. 패널의 문구와 설정의 앞날은 다음 ADR 이 정한다.
- sitemap · robots · redirect — 사내망에서는 쓸 일이 드물다. ADR-286 의 열린 phase 로 남긴다.
- Builder 안에서 환경을 바꿔 가며 미리 보기. Builder 는 API 서버마다 주소 하나를 쓴다.
- 명령줄 내보내기와 자동 배포. 묶음의 구조가 정해지면 뒤에 더할 수 있다.
- 서체 subset, service worker, 오프라인 캐시.
- 일본어 · 중국어를 위한 서체. 첫 출시의 언어는 한국어와 영어다 (사용자 결정 3).
- Builder 의 사내망 설치 (ADR-346) 와 Builder 사용 설명서.
