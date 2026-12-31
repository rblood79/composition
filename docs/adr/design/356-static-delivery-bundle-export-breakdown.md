# ADR-356 breakdown — 정적 납품 묶음

> 본문: [ADR-356](../completed/356-static-delivery-bundle-export.md). 코드 위치는 `1d460d1bd2` (2026-12-30) 기준이고, 설계 리뷰 Round 1 을 반영하며 더한 사실 (V17 ~ V20 · F15 ~ F17 · A14 ~ A18) 은 `c26753d03c` 기준이다. Round 2 를 반영하며 더한 사실 (A19 ~ A21) 도 같다. 제품 코드는 바꾸지 않았다. 새로 제안하는 이름 (`runtime.json` · `config.json` · `bundle.json` · `ApiServerEntry`) 은 모양만 보인 것이고 Phase 0 에서 확정한다. 사용자 결정 여섯은 2026-12-30 에 확정됐고 아래는 그 결정을 반영한 설계다 — 결정 3 은 같은 날 사용자가 「싣지 않는다」 로 바꿨고 (첫 출시의 언어는 한국어와 영어다), 결정 6 (「HTTP도 지원」) 은 설계 리뷰 Round 1 (codex) 의 지적으로 생긴 질문의 답이다. 리뷰의 지적별 반영은 본문 Status 의 인용 블록에 있다.

## 1. 분리 기록과 범위

새 ADR 이다. 사용자가 직접 요청했다 (2026-12-30 「납품 경로 ADR 작성 — 정적 묶음 내보내기·서체 싣기·API 주소의 설계 초안을 씁니다」). fork 4 질문의 답은 아래와 같다.

1. **base / 응용**: v2 형식 (ADR-235) · 문서의 데이터 정의와 사이트 설정 (ADR-286) · Publish 의 문서 범위 설치 (ADR-353) 가 base 다. 이 ADR 은 그 위의 응용이고 base 의 결정을 바꾸지 않는다.
2. **schema**: v2 형식은 그대로다. 문서 스키마에 API 서버를 더한다 — 새 저장 스키마라 사용자 결정 1 로 물었고 신설로 확정됐다 (2026-12-30).
3. **선행 ADR 의 전제**: ADR-286 은 접근 보호의 비밀을 「publish 서버 측」 에 둔다고 정했다 (사용자 결정 2). 2026-12-30 범위 결정으로 composition 쪽 서버는 없다 — 그 전제를 승계하지 않는다. 이 ADR 은 접근 보호를 다루지 않고 (다음 ADR), 묶음이 그것을 집행하지 않는다는 사실만 적는다. ADR-346 의 「Preview · Publish 안의 문서 요청은 브라우저 fetch 를 유지한다」 (결정 2) 는 그대로 승계한다 — 코드로 확인했다 (§2 V14).
4. 전제 검증을 판독에 미루지 않는다. 위 1 ~ 3 과 §2 의 사실이 그 검증이다.

| 범위 안                                                                        | 범위 밖 (이유)                                                                                            |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| 묶음의 구조와 내보내기 동작                                                    | 현재 사용자와 역할 · 401 처리 · 요청과 승인의 완성 (다음 ADR 「보는 사람」)                               |
| 게시 런타임의 폴더 · 상대 경로 · 파일 목록                                     | 사이트 접근 설정 · sitemap · robots · redirect (ADR-286 의 열린 phase 그대로)                             |
| 제품이 내는 외부 요청 0 (서체) 과 그 게이트                                    | Builder 의 배포 형태 (ADR-346)                                                                            |
| 언어별 서체 경로 (ja · zh) 의 삭제                                             | 일본어 · 중국어를 위한 서체 싣기 (첫 출시의 언어는 한국어 · 영어 — 사용자 결정 3)                         |
| API 서버 · 환경 설정 파일 · 쿠키 동반 · 비밀 값의 제외                         | Builder 안에서 환경을 바꿔 가며 미리 보는 기능                                                            |
| 내보내기 전 점검 · 묶음 기록 · 갱신 납품 · 설치 안내                           | 명령줄 내보내기 도구 · service worker · 서체 subset · 게시본의 서버 쪽 버전 기록                          |
| `<head>` 의 정적 반영 (제목 · 언어 · 설명 · favicon)                           | Builder 사용 설명서                                                                                       |
| 묶음의 경계 — 프로젝트 고정 · 요청 범위 · 공개 문서의 인증 값 · 일반 HTTP 주소 | redirect 를 따라가는 API · 갱신 때 강제로 덮어쓰기 · 프로젝트 파일 (zip · JSON) 에 남은 옛 인증 값의 정리 |

## 2. 확인한 사실

출처 표시: **[읽음]** 은 이 ADR 을 쓰며 코드를 직접 읽어 확인한 것, **[조사]** 는 위임한 조사의 보고이고 다시 읽지 않은 것, **[실측]** 은 파일이나 식을 도구로 돌려 본 것 (F14 · A16), **[리뷰]** 는 설계 리뷰 Round 1 · 2 (codex) 가 실행해 얻은 값이고 여기서 다시 재지 않은 것이다. 나머지는 모두 코드 판독이다 — 빌드 · 실행 · 브라우저 확인은 하지 않았다.

### 2.1 게시 런타임과 프로젝트 파일

| #   | 사실                                                                                                                                                                                                                                                                                                                   | 자리                                                                                                                                                                                       | 출처                         |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- |
| V1  | 배포 빌드는 `tsc -b && vite build && vite build --config vite.publish.config.ts` 다. Publish 빌드가 Builder 빌드의 `dist` 에 더한다 (`emptyOutDir: false` · `publicDir: false`)                                                                                                                                        | `apps/builder/package.json:8` · `apps/builder/vite.publish.config.ts:217-225`                                                                                                              | [읽음]                       |
| V2  | base 는 `deployBase` — build 면 `/composition/`, 아니면 `/`. 환경 변수로 바꿀 수 없다                                                                                                                                                                                                                                  | `apps/builder/vite.shared.ts:12-13`                                                                                                                                                        | [읽음]                       |
| V3  | 정의 자료의 주소는 `define` 으로 박힌다 — `base + "assets/definitions-<hash10>/"`                                                                                                                                                                                                                                      | `apps/builder/vite.publishDefinitions.ts:230-239`                                                                                                                                          | [읽음]                       |
| V4  | 진입은 `apps/builder/publish/index.html` 과 `apps/publish/src/boot.ts` 둘이다. `apps/publish/index.html` 과 `apps/publish/vite.config.ts` 는 배포 대상이 아니다                                                                                                                                                        | `vite.publish.config.ts:233-236` · `.github/workflows/deploy.yml`                                                                                                                          | [읽음] · 뒤 문장 [조사]      |
| V5  | 빌드 manifest 가 없다. `version.json` 은 Builder 빌드가 내고 `{buildId}` 뿐이다. service worker 가 없다 (ADR-244 가 보류)                                                                                                                                                                                              | `vite.publish.config.ts` · `apps/builder/vite.config.ts:224-228`                                                                                                                           | [조사]                       |
| V6  | 프로젝트의 기본 주소는 `/manifest.json` 이고 `new URL(source, location.href)` 로 푼다 — origin 의 맨 위다. `/` 로 끝나는 주소에는 `manifest.json` 을 붙인다. 진입 문서의 inline script 가 같은 식으로 요청을 먼저 시작한다                                                                                             | `apps/publish/src/App.tsx:413-418` · `catalogProject.ts:103-107` · `apps/builder/publish/index.html`                                                                                       | [읽음]                       |
| V7  | 받는 형태는 셋이다 — zip, v2 manifest (`formatVersion === "2.0.0"` — part 와 자산을 manifest 기준 상대 경로로 받는다), 옛 JSON                                                                                                                                                                                         | `apps/publish/src/catalogProject.ts:160-187`                                                                                                                                               | [읽음]                       |
| V8  | 응답이 `text/html` 이면 `PROJECT_NOT_FOUND` 다. 기본 주소의 404 는 오류 없이 파일 놓기 화면이 된다                                                                                                                                                                                                                     | `catalogProject.ts:166-168` · `App.tsx:343-349`                                                                                                                                            | [읽음] · 뒤 문장 [조사]      |
| V9  | `ProjectContentV2` 는 `designSystem` · `icons` 를 선택 필드로 갖고 (「publish only」), v2 쓰기는 값이 있으면 part 로 싣는다                                                                                                                                                                                            | `packages/shared/src/assets/formatV2.ts:48,63-73,166-167`                                                                                                                                  | [읽음]                       |
| V10 | 게시 버튼은 Components 탭의 페이지와 API 표본 행을 빼고 `designSystem` (활성 테마의 한 벌 — 기본 한 벌이면 없음) 과 `icons` 를 더한다. 프로젝트 내보내기 (zip · JSON · 폴더) 는 `collectContent` 그대로라 둘 다 없다                                                                                                   | `apps/builder/src/builder/main/useCatalogProjectFiles.tsx:97-164`                                                                                                                          | [읽음]                       |
| V11 | 서체 등록부는 Builder 의 localStorage (`composition.font-registry`) 에서 온다 — 프로젝트 단위가 아니다. v2 의 자산은 document 와 fontRegistry 의 참조를 따라 실린다                                                                                                                                                    | `useCatalogProjectFiles.tsx:106` · `formatV2.ts:141`                                                                                                                                       | [읽음] · 앞 문장의 키 [조사] |
| V12 | 어느 모드에서든 자산의 바이트를 먼저 전부 받아 blob 주소로 바꾼다. 상대 경로를 직접 가리키는 해석기 (`v2AssetPathMap`) 는 있으나 호출처가 없다                                                                                                                                                                         | `catalogProject.ts:52-80` · `formatV2.ts:294`                                                                                                                                              | [조사]                       |
| V13 | 페이지 이동은 hash 다. 게시 런타임에 BroadcastChannel · `window.opener` · postMessage · 라이선스 검사가 없다                                                                                                                                                                                                           | `App.tsx:115-147`                                                                                                                                                                          | [조사]                       |
| V14 | 브라우저 저장소 키는 origin 단위다 — `composition:table-state:v1:` · `composition:resizable:v1:` (localStorage) · `composition:definitions:whole` (sessionStorage)                                                                                                                                                     | `tableState.ts:612` · `resizableStorage.ts:14` · `apps/publish/src/definitionData.ts:42`                                                                                                   | [읽음]                       |
| V15 | 런타임이 문서에서 읽어 적용하는 것: 제목 · `<html lang · dir>` · 설명 · theme-color · favicon · apple-touch-icon · Web App Manifest. 계산만 하고 쓰지 않는 것: socialImage · robots. 읽는 런타임이 없는 것: sitemap · redirect · access                                                                                | `packages/shared/src/catalog/runtime/documentHead.ts` · `siteMeta.ts`                                                                                                                      | [조사]                       |
| V16 | zip 쓰기는 `packV2Zip` (jszip — v2 세대 전용), 폴더 쓰기는 `fsaDirectoryTarget`, 폴더 고르기는 `showDirectoryPicker` (지원 브라우저에서만 메뉴에 나온다)                                                                                                                                                               | `formatV2.ts:317-328` · `apps/builder/src/lib/assets/projectDirectoryLink.ts:135`                                                                                                          | [읽음] · 메뉴 [조사]         |
| V17 | 배포 workflow 는 `apps/builder/dist/` 에 `index.html` · `preview.html` · `publish/index.html` 이 있는지와 `dist/assets/definitions-*/scope.json` 이 하나인지 본다                                                                                                                                                      | `.github/workflows/deploy.yml:94-109`                                                                                                                                                      | [읽음]                       |
| V18 | pre-push 는 catalog · Publish 경로가 바뀐 push 에서 `pnpm test:publish-scope` 를 돌린다. 그 안의 빌드 계약 시험은 Publish 의 출력 폴더가 Builder 와 같고 지우지 않는다고 기대한다. 산출물 수집기는 `publish/index.html` 에서 `assets/….js` 를 따라간다                                                                 | `.githooks/pre-push:112-128` · `package.json:28` · `apps/builder/src/publish/__tests__/publishBuild.static.test.ts:53-61` · `apps/builder/scripts/publish-first-load-modules.mjs:38-46`    | [읽음]                       |
| V19 | 진입 문서의 inline script 는 `?project=` 의 값을 (없으면 `/manifest.json`) 바로 요청한다. 앱도 같은 값을 읽고, 프로젝트가 없으면 파일 놓기 · 고르기 화면을 띄운다. Builder 의 게시 버튼은 blob 주소를 `?project=` 로 넘긴다                                                                                            | `apps/builder/publish/index.html:16-29` · `apps/publish/src/App.tsx:413-418,463-475` · `apps/builder/src/builder/main/openCatalogPublish.ts:26-31`                                         | [읽음]                       |
| V20 | 해시는 `crypto.subtle.digest` 로 낸다 — v2 part 를 읽을 때의 검증과 library 의 revision 이다. `crypto.randomUUID` 는 런타임 쪽 비테스트 파일 여섯이 쓴다 (일정 · 공정 · 표 편집의 새 key, entry id, 상태 복제, 요소 id). 둘 다 대체 경로가 없다. 브라우저는 두 기능을 HTTPS 와 `localhost` 에서만 준다 (본문 「조사」) | `packages/shared/src/assets/assetBytes.ts:113-124` · `formatV2.ts:226-233` · `packages/shared/src/catalog/document/codeCatalogLibrary.ts:1325` · `grep -rn randomUUID packages/shared/src` | [읽음]                       |

### 2.2 외부 요청과 서체

| #   | 사실                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 자리                                                                                                                                                                                                                                                                                                    | 출처                                   |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| F1  | 열 때마다 `fonts.googleapis.com/css2` 를 한 번 부른다. family 는 Inter · Roboto · Open Sans · Lora · Roboto Mono 다. 뒤 넷은 선택 목록에 없다                                                                                                                                                                                                                                                                                                                          | `apps/publish/src/App.tsx:66-92,412` · `apps/builder/src/builder/fonts/customFonts.ts:328-347`                                                                                                                                                                                                          | [읽음]                                 |
| F2  | (2026-12-30 뒤: 코드 서체 둘이 빠져 넷이다 — §5) Adobe 서버 (`use.typekit.net`) 의 face 여섯을 `@font-face` 로 항상 주입한다 — Adobe Clean Spectrum (sans · serif, 정자 · 기울임) 과 `source-code-pro` (400 · 700). 파일은 그 family 가 그려질 때 요청된다 (브라우저 동작 — 실행 미확인)                                                                                                                                                                               | `packages/rendering/src/primitives/spectrumFonts.ts:16-135` · `App.tsx:68-74`                                                                                                                                                                                                                           | [읽음]                                 |
| F3  | (2026-12-30 뒤: Monoplex KR 로 바뀌어 이 요청은 없다 — §5) Code · Kbd · OtpInput 의 기본 rule 이 `source-code-pro` 다. 서체를 고르지 않은 문서도 이 컴포넌트를 쓰면 Adobe 서버를 부른다                                                                                                                                                                                                                                                                                | `packages/shared/src/components/styles/generated/Code.css:93` · `Kbd.css:99` · `OtpInput.css:56`                                                                                                                                                                                                        | [읽음]                                 |
| F4  | 문서나 요소의 `lang` 이 ja · zh 이고 글자가 언어 기본 서체를 쓰면 `use.typekit.net/<kit>.js` 를 부른다. ko · en 은 해당 없다 (언어별 서체가 없다)                                                                                                                                                                                                                                                                                                                      | `packages/shared/src/catalog/runtime/spectrumLocaleFonts.ts:37,155-188` · `documentHead.ts:312` · `packages/rendering/src/primitives/spectrumLocaleFonts.ts`                                                                                                                                            | [읽음]                                 |
| F5  | Publish 에는 Inter 의 로컬 `@font-face` 가 없다 — Google 로만 온다. Preview 는 로컬 woff2 를 쓴다                                                                                                                                                                                                                                                                                                                                                                      | `apps/builder/src/fonts/builtinFonts.ts:11-41` · `apps/builder/src/preview/index.tsx`                                                                                                                                                                                                                   | [조사]                                 |
| F6  | 저장소의 서체 파일은 넷이다 (`apps/builder/public/fonts/`) — Inter 가변 woff2 352 KB · ttf 880 KB, Pretendard 가변 woff2 2.06 MB · ttf 6.74 MB. 옆에 라이선스 파일이 없다                                                                                                                                                                                                                                                                                              | `ls apps/builder/public/fonts`                                                                                                                                                                                                                                                                          | [읽음]                                 |
| F7  | Publish 의 Pretendard 는 npm `pretendard` 의 정적 CSS 다 (`pretendard/dist/web/static/pretendard.css`). 패키지는 `OFL-1.1` 로 적는다                                                                                                                                                                                                                                                                                                                                   | `apps/publish/src/App.tsx:58` · `node_modules/.pnpm/pretendard@1.3.9`                                                                                                                                                                                                                                   | [읽음] · 라이선스 [조사]               |
| F8  | Canvas 는 서체를 `fetch` 로 받아 IndexedDB 에 둔다. Pretendard · Inter 는 로컬 ttf, S2 face 는 Adobe 서버의 주소, ja · zh 는 kit 의 버퍼, 올린 서체는 자산의 바이트다                                                                                                                                                                                                                                                                                                  | `apps/builder/src/builder/workspace/canvas/skia/fontManager.ts` · `loadCustomFontsToSkia.ts:118-250`                                                                                                                                                                                                    | [조사]                                 |
| F9  | 올린 서체는 자산으로 저장되고 등록부는 참조만 갖는다. 옛 형식에서 온 `remote-url` face 는 그대로 통과한다                                                                                                                                                                                                                                                                                                                                                              | `packages/shared/src/types/font.types.ts` · `packages/shared/src/utils/fontRegistry.ts`                                                                                                                                                                                                                 | [조사]                                 |
| F10 | 빌드 테스트의 host 기준선은 열둘이다 — 요청 host 넷 (`fonts.googleapis.com` · `use.typekit.net` · `dummyjson.com` · `jsonplaceholder.typicode.com`) 과 그 밖의 여덟 (`bit.ly` · `localhost` · `react.dev` · `redux-toolkit.js.org` · `redux.js.org` · `rolldown.rs` · `stuk.github.io` · `www.w3.org`). 수집기는 JS 청크의 글자만 센다 — CSS 와 HTML 은 보지 않는다. 실행 중의 외부 요청을 보는 검사와 CSP 가 없다                                                     | `apps/builder/src/publish/__tests__/publishFirstLoad.build.test.ts:181-213` · `apps/builder/scripts/publish-first-load-modules.mjs:68-88`                                                                                                                                                               | [읽음]                                 |
| F11 | 옛 바인딩 키워드 `JSONPLACEHOLDER` · `DUMMYJSON` 이 외부 주소로 풀린다. 게시 런타임에서 닿는지는 확인하지 못했다                                                                                                                                                                                                                                                                                                                                                       | `packages/shared/src/hooks/useCollectionData.tsx:114-134`                                                                                                                                                                                                                                               | [읽음]                                 |
| F12 | 작성자가 적은 주소는 그대로 나간다 — Image 의 `src` · favicon · Chart 의 파일. `asset:` 이 아닌 값은 바꾸지 않는다                                                                                                                                                                                                                                                                                                                                                     | `packages/shared/src/utils/assetRef.ts` · `domBinding.runtime.ts` · `documentHead.ts`                                                                                                                                                                                                                   | [조사]                                 |
| F13 | 아이콘은 모두 같은 origin 이다 — 기본 묶음, 프로젝트 파일의 `icons`, 없는 이름을 처음 그릴 때 받는 전체 청크                                                                                                                                                                                                                                                                                                                                                           | `packages/shared/src/catalog/runtime/coreIconData.ts` · `apps/publish/src/catalogSession.ts:14,30`                                                                                                                                                                                                      | [조사]                                 |
| F14 | 기본 서체 Pretendard 에는 한글 11,172 자와 가나 174 / 176 자가 있고 한자 (CJK 통합 한자 20,992 자) 는 하나도 없다. Inter 에는 셋 다 없다. 기본 서체의 CSS 목록은 generic 으로 끝나 DOM 은 없는 글자를 기기의 서체로 그린다. Canvas 는 2026-12-30 (`19f45ec797`) 부터 서체 파일에 없는 글자를 브라우저의 2D canvas 에서 읽어 (폭 · 윤곽 · 색 글자의 그림) 작은 서체로 만들어 그린다 — 줄바꿈과 폭이 Preview 와 같다는 것은 그 변경의 기록이고 여기서 실행해 보지 않았다 | `apps/builder/public/fonts/PretendardVariable.ttf` · `InterVariable.ttf` 의 cmap (fontTools, 2026-12-30) · `packages/rendering/src/primitives/spectrumFonts.ts:9` · `apps/builder/src/builder/workspace/canvas/skia/systemGlyphFonts.ts:1-13` · `docs/changelog/2026-12-30-missing-glyphs-own-layer.md` | [실측] · 뒤 두 문장 [읽음]             |
| F15 | Pretendard 를 읽는 형태가 셋이다. Publish 는 npm 의 정적 CSS 만 import 한다. Preview 는 같은 정적 CSS 를 import 하고 가변 woff2 의 `@font-face` (굵기 100 ~ 900) 도 주입한다 — 한 family 에 선언이 겹친다. Canvas 는 가변 ttf 를 읽는다. 리뷰의 실측: 같은 굵은 글자의 폭이 정적 229 px · 가변 229.046875 px 이고, Chromium 은 정적을 WebKit 은 가변을 골랐다                                                                                                          | `apps/publish/src/App.tsx:58` · `apps/builder/src/preview/index.tsx:18-24,38` · `apps/builder/src/fonts/builtinFonts.ts:11-22` · `apps/builder/src/canvasWarmup/canvasAssetUrls.ts:36-40`                                                                                                               | [읽음] · 수치와 브라우저별 선택 [리뷰] |
| F16 | Canvas 용 ttf 는 woff2 의 압축만 푼 것이다 (`PretendardVariable` · `InterVariable` — 글리프 · variation · 이름 테이블을 유지한다)                                                                                                                                                                                                                                                                                                                                      | `scripts/prepare-skia-fonts.py`                                                                                                                                                                                                                                                                         | [읽음]                                 |
| F17 | 서체 등록부의 face 검증은 `family` 와 `source.url` 이 문자열인지만 본다. CSS 생성은 `asset:` 주소만 풀고 나머지는 그대로 쓴다. v2 쓰기는 `asset:` 참조의 바이트만 싣는다. 그래서 `source.type` 이 자산인데 주소가 외부인 face 는 묶음에서 외부 요청이 된다                                                                                                                                                                                                             | `packages/shared/src/utils/fontRegistry.ts:108-112,262-287` · `packages/shared/src/assets/formatV2.ts:141-146` · `apps/publish/src/catalogProject.ts:35-55` · `apps/publish/src/App.tsx:298-305`                                                                                                        | [읽음]                                 |

### 2.3 API 요청

| #   | 사실                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 자리                                                                                                                                                                                                                                                                                                            | 출처                                     |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| A1  | `EndpointEntry` 는 `baseUrl` 과 `path` 를 문자열로 갖는다. 검증은 문자열인지만 본다 — 형식 · https · 절대 주소 검사가 없다                                                                                                                                                                                                                                                                                                                                                                                                                                       | `packages/shared/src/catalog/document/types.ts:2271-2299` · `validation.ts`                                                                                                                                                                                                                                     | [읽음] · 검증 [조사]                     |
| A2  | 주소는 `new URL(baseUrl + path, window.location.href)` 로 만든다. 상대 주소는 페이지 기준으로 풀린다                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `packages/shared/src/collections/executeCollectionEndpoint.ts:255`                                                                                                                                                                                                                                              | [읽음]                                   |
| A3  | 템플릿은 `path` 와 query 값에서만 풀린다. `baseUrl` · header · body 는 그대로 나간다                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `executeCollectionEndpoint.ts:111-158,258-266`                                                                                                                                                                                                                                                                  | [읽음]                                   |
| A4  | `env` 는 예약 루트이고 해석기가 없다. ADR-212 와 ADR-214 가 서로에게 넘겼다                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `packages/shared/src/state/template.ts:24-25,80`                                                                                                                                                                                                                                                                | [읽음] · ADR [조사]                      |
| A5  | `fetch` 에 주는 것은 method · headers · signal · body 뿐이다. `credentials` 를 정하지 않는다                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `executeCollectionEndpoint.ts:326-333` (파일 안 `credentials` 0건)                                                                                                                                                                                                                                              | [읽음]                                   |
| A6  | `executionMode === "server"` 는 오류로 끝난다. `serverConfig` 와 `retryCount` 는 소비처가 없다                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `executeCollectionEndpoint.ts:252-253`                                                                                                                                                                                                                                                                          | [읽음] · 소비처 [조사]                   |
| A7  | 실행용 투영 (`toRuntimeApiEndpoint`) 은 header 를 그대로 싣는다. shared 실행기에 비밀 값을 다루는 코드가 없다. 그래서 `{{secret.NAME}}` 이 글자 그대로 나갈 수 있다 (실행 미확인). 업로드 경로만 보내지 않고 거절한다                                                                                                                                                                                                                                                                                                                                            | `packages/shared/src/collections/collectionSnapshot.ts:72-108` · `upload/resolveUploadEndpoint.ts`                                                                                                                                                                                                              | [읽음] · 업로드 [조사]                   |
| A8  | 비밀 값은 Builder 의 IndexedDB 에만 있고 저장 당시의 origin 에 묶인다 (`assertSecretOrigins`). 프록시는 개발 서버 전용이다                                                                                                                                                                                                                                                                                                                                                                                                                                       | `apps/builder/src/builder/panels/datatable/utils/secretVault.ts` · `apps/builder/vite.config.ts`                                                                                                                                                                                                                | [조사]                                   |
| A9  | Builder 화면은 주소를 풀지 못하면 `baseUrl: "https://api.example.com"` 을 넣는다                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `apps/builder/src/utils/data/apiUrl.ts:15-31`                                                                                                                                                                                                                                                                   | [읽음]                                   |
| A10 | 스키마 가져오기는 OpenAPI 의 `servers[0].url` 하나를 `baseUrl` 로 읽는다                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `apps/builder/src/builder/panels/datatable/schemaImport/schemaImport.ts:132-140`                                                                                                                                                                                                                                | [조사]                                   |
| A11 | 실패 처리: 조회는 `HTTP <status>` 오류와 빈 목록의 알림, 제출은 toast 다. 상태 코드를 가르는 것은 「모아서 저장」 뿐이다 (401 · 403 = 거절). 로그인으로 보내는 코드는 없다                                                                                                                                                                                                                                                                                                                                                                                       | `executeCollectionEndpoint.ts:334` · `collections/save/judgeSave.ts`                                                                                                                                                                                                                                            | [읽음] · 뒤 [조사]                       |
| A12 | Builder 의 Preview 는 평범한 endpoint 행을 Builder 가 실행해 보내고, 템플릿 · cursor · 보기가 있는 endpoint 와 reload · 제출은 iframe 이 직접 요청한다. Publish 는 전부 직접 요청한다                                                                                                                                                                                                                                                                                                                                                                            | `CatalogPreviewFrame.tsx:123-133` · `apps/publish/src/catalogSession.ts:46`                                                                                                                                                                                                                                     | [조사]                                   |
| A13 | `baseUrl` 을 적은 비테스트 파일은 42 개다. AI 제공자 설정 6 개는 endpoint 와 무관하다                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `grep -rl baseUrl apps packages`                                                                                                                                                                                                                                                                                | [읽음]                                   |
| A14 | cURL 을 붙여 넣으면 header 와 query 가 글자 그대로 endpoint 에 저장된다 (`auth` 는 비운다). 문서 검증은 header · query 가 객체의 배열인지만 본다. 게시 가공은 Components 페이지와 API 표본 행만 뺀다                                                                                                                                                                                                                                                                                                                                                             | `apps/builder/src/builder/panels/datatable/editors/ApiEndpointEditor.tsx:193-212` · `apps/builder/src/utils/data/curlCommand.ts:200-236` · `packages/shared/src/catalog/document/validation.ts:3274-3282` · `useCatalogProjectFiles.tsx:125-134`                                                                | [읽음]                                   |
| A15 | 인증 탭이 정한 방식 (`EndpointEntry.auth`) 은 비밀 값의 이름만 갖고, 실제 항목은 `headers` · `queryParams` 에 참조로 들어간다 — API key 는 query 에도 놓인다. 문서의 사이트 접근 설정에는 비밀 값이 없다                                                                                                                                                                                                                                                                                                                                                         | `packages/shared/src/catalog/document/types.ts:2255-2266,1222-1227`                                                                                                                                                                                                                                             | [읽음]                                   |
| A16 | 주소는 글자로 잇는다 (`baseUrl + path`). `/` 와 `/records` 는 `//records` 가 돼 `https://records/` 로 풀린다. 요청을 가르는 키 (`endpointRequestKey`) 는 같은 식을 따로 잇고, 업로드는 `joinUrl` 로 따로 잇는다                                                                                                                                                                                                                                                                                                                                                  | `packages/shared/src/collections/executeCollectionEndpoint.ts:203,255` · `packages/shared/src/upload/resolveUploadEndpoint.ts:86-92`                                                                                                                                                                            | [읽음] · 풀린 주소는 `new URL` 로 [실측] |
| A17 | 응답이 준 cursor 가 `/` 나 `http(s):` 로 시작하면 주소로 보고 그대로 따라간다 — 다른 host 여도 같다                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `executeCollectionEndpoint.ts:204-210,317-322` · `packages/shared/src/collections/wholeRead.ts:62-68`                                                                                                                                                                                                           | [읽음]                                   |
| A18 | 파일 업로드는 `withCredentials: true` 로 고정이다. endpoint 투영의 캐시는 `EndpointEntry` 만 키로 삼고, 응답 지문 (`computeSourceRev`) 과 읽기 기준 (`runtimeReadBasis` · `basisHolds`) 에는 쿠키 동반이 없다                                                                                                                                                                                                                                                                                                                                                    | `packages/shared/src/components/FileUploadActive.runtime.ts:92-109` · `packages/upload-engine/src/core/drivers/xhr.ts:18` · `fetch.ts:24-25` · `packages/shared/src/catalog/runtime/catalogData.ts:116-140` · `apps/builder/src/builder/panels/datatable/utils/sourceRev.ts:127-140` · `dataActions.ts:159-184` | [읽음]                                   |
| A19 | 인증 항목의 이름 목록이 세 곳에 따로 있다. 인증 탭은 header `x-api-key` · `api-key` · `apikey` · `x-auth-token` 과 query `api_key` · `apikey` · `api-key` · `key` · `token` · `access_token` 을 API key 로 읽는다. 공개 값 검사 (`findPlaintextTokens`) 는 이름 스물과 값의 모양 (`Bearer ` 류 · JWT · 긴 16 진수 · base64) 을 보는데 제품 코드에서 부르는 곳이 없다. AI 로 보내기 전 가리기는 header 열둘과 query 열다섯을 따로 갖는다. 리뷰의 실측: `X-Auth-Token: MOCK-A` 와 `?token=MOCK-B` 를 cURL 로 넣으면 게시 가공 뒤의 문서 part 에 글자 그대로 남는다 | `apps/builder/src/builder/panels/datatable/editors/authPreset.ts:84-97,127-153` · `packages/shared/src/upload/plaintextTokenGate.ts:24-55,98-134` · `apps/builder/src/services/ai/security/redactEndpointAuth.ts:24-55`                                                                                         | [읽음] · [리뷰]                          |
| A20 | 파일 업로드의 전송은 브라우저에서 XHR 이 기본이다 — `fetch` 드라이버는 XHR 이 없을 때만 쓴다. XHR 드라이버에는 redirect 를 다루는 코드가 없고, `fetch` 드라이버는 `redirect` 를 정하지 않으며 진행률 콜백이 없다 (조각이 끝날 때만 오른다 · 조각의 기본은 8 MB). 리뷰의 실측: 실제 드라이버로 Chromium 과 WebKit 에서 POST 302 뒤 두 번째 서버가 OPTIONS 와 GET 을, PATCH 307 뒤 파일 6 바이트를 받았고 드라이버가 돌려준 상태는 204 였다. `fetch` 의 `redirect: "manual"` 에서는 두 번째 서버의 수신이 0 이었다                                                 | `packages/upload-engine/src/core/queue.ts:60-71,76` · `core/drivers/xhr.ts:12-58` · `core/drivers/fetch.ts:4-28`                                                                                                                                                                                                | [읽음] · [리뷰]                          |
| A21 | 업로드 엔진은 서버가 준 `Location` 을 다음 요청의 주소로 쓰고 (`tus` · `multipart` 둘 다), 저장해 둔 재개 기록의 주소도 그대로 쓴다. 범위 검사가 없다. 엔진이 내는 요청은 모두 한 자리 (`driver.send`) 를 지나고, 전송은 밖에서 넘길 수 있다 (`UploadQueueOptions.driver`). shared 의 FileUpload 런타임은 지금 전송을 넘기지 않는다                                                                                                                                                                                                                              | `packages/upload-engine/src/adapters/tus.ts:155-166` · `adapters/multipart.ts:43-46` · `adapters/types.ts:63-69` · `core/queue.ts:246,338-341` · `types.ts:111` · `packages/shared/src/components/FileUploadActive.runtime.ts:91-110`                                                                           | [읽음]                                   |

### 2.4 Phase 0 이 더 확인할 것

모두 확인했다 — 답은 §2.5 에 있다 (서체에 관한 것은 §5).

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
- 공개 문서 part 에서 인증 값이 들어갈 수 있는 필드의 전수 — endpoint 의 주소 · header · query · 본문 · 인증 설정, API 서버의 주소, 변수의 기본값 (R16). 본문의 비밀 값 참조가 지금 지원되는지도 본다.
- HTTPS 에서만 있는 브라우저 기능을 쓰는 자리의 전수 (V20) 와, `localhost` 가 아닌 HTTP 주소에서의 실측 (R23).
- host 기준선에 남는 여덟 글자의 사유 (F10) — 요청을 만드는 것이 섞여 있는지.
- F15 의 재현 — 경계 폭에서 Canvas · Preview · Publish 의 줄 수와 브라우저가 고른 face.
- 가변 Pretendard 하나 (2.06 MB) 를 받아도 첫 화면 3 초가 지켜지는지 (HC10).
- G5 의 첫 화면 시간을 재는 조건 — 문서, 끝 조건, 캐시, 기기, 네트워크, 반복 횟수, 집계 (리뷰 l12).
- `fetch` 전송 (`redirect: "manual"`) 으로 파일을 올릴 때의 메모리와 진행률 — ADR-201 의 G0 · G1 조건 (100 MB 의 진행률 · 4 GB 의 힙) 으로 다시 재고 조각 크기를 정한다. `opaqueredirect` 응답이 Chromium 과 WebKit 에서 같은지도 본다 (A20 · R18 · R24).
- 인증 이름 목록의 확정 — 세 자리 (A19) 의 합집합에서 뜻이 넓어 뺄 이름 (query `key`) 이 있는지. 빼면 세 자리에서 함께 뺀다 (R16 · R25).
- 배포 workflow 의 진입 파일 검사를 로컬에서 같은 식으로 돌리는 방법 (V17 · R22).

### 2.5 Phase 0 실행 결과 (2026-12-31)

제품 코드는 바꾸지 않았다. 전수 목록은 [inventory](356-static-delivery-bundle-export-inventory.md) 에 있다. 브라우저는 Chrome 159 와 Playwright WebKit 27.2 다. 다른 두 세션이 함께 돌고 있어 시간은 판정에 쓰지 않았다 — 아래 판정은 요청 · 바이트 · 화면의 유무다.

**상대 경로로 열린다.** base 셋 (Vite · 부팅 module script · 정의 자료) 을 모두 `./` 로 하고 root 를 `apps/builder/publish` 로 둔 시험 빌드를, 게시 런타임의 폴더만 정적 서버에 올려 열었다. 서버는 없는 파일에 404 를 낸다. `/` 와 `/a/b/` 두 자리에서 표본 문서 다섯이 두 브라우저 모두 열렸고 404 와 외부 요청이 0 이다. 하니스는 `apps/builder/scripts/adr356-publish-live.mjs` 다.

- root 가 `apps/builder` 이면 진입 문서가 출력 폴더 안의 `publish/index.html` 에 놓인다 (Vite 는 root 기준 경로를 지킨다). 그래서 root 를 옮긴다.
- **모든 type 의 시험 문서**: ADR-353 의 전체 팔레트 (`fixtures/adr353/full-palette.json`) 에는 15 type 이 없었다. 그 type 을 담은 `fixtures/adr356/other-types.json` 을 더했고, 둘이 모든 type 을 담는지 `adr356EveryType.test.ts` 가 본다. `TabPanels` 하나는 Tabs 밖에서 그려지지 않아 뺐다 — 전체 팔레트의 Tabs 가 같은 청크를 받는다.
- 전체 팔레트 하나로는 모자란다. 정의를 60 개 넘게 쓰는 문서는 정의 자료 (`scope.json`) 를 거치지 않고 전체 자료를 받는다. 작은 문서도 함께 연다.

**요청 목록의 기준선** (Chromium · 새 컨텍스트 · 게시 런타임의 폴더만): 단순 23 · 폼 91 · 규칙 108 · 전체 팔레트 174 ~ 184 (회차마다 다르다) · 팔레트 밖 100 건이다. 외부 요청은 0 이다. Phase 1 전의 기준선 (Google 1 · Adobe 2) 은 §5 에 있다.

**Context 의 사실 스물하나**

| 사실       | 근거                                                                                                                                                                                                                                                                                 | 지금              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------- |
| 1          | 배포와 같은 빌드에서 게시 버튼을 눌렀다 — 새 탭이 `…/publish/?project=blob:…` 을 연다 (`adr356-publish-button-live.mjs`)                                                                                                                                                             | 그대로            |
| 2          | 같은 실행 — 게시 탭이 받은 파일 129 건 가운데 128 건이 `publish/` 밖 (`/composition/assets/`) 이다                                                                                                                                                                                   | Phase 2 가 고친다 |
| 3          | 변경 전 빌드의 진입 문서와 정의 자료의 주소가 `/composition/…` 이다. 기본 프로젝트 주소는 `projectRequestScript.static.test.ts` 가 고정한다                                                                                                                                          | Phase 2           |
| 4          | 같은 프로젝트를 zip 으로 내보냈다 — part 는 `document` · `fonts` 둘이다. 게시한 파일에는 `icons` 가 있다                                                                                                                                                                             | Phase 4           |
| 5 ~ 7 · 17 | Phase 1 이 고쳤다 (§5 의 실측)                                                                                                                                                                                                                                                       | 없어졌다          |
| 8          | `{{env.API}}` 를 path 에 적으면 「풀 수 없습니다」 로 멈추고, 주소에 적으면 글자 그대로 (`%7B%7Benv.API%7D%7D`) 요청 주소가 된다                                                                                                                                                     | Phase 3           |
| 9          | `splitApiUrl("/api/x")` 가 `https://api.example.com` 을 준다                                                                                                                                                                                                                         | Phase 3           |
| 10         | 시험 API 의 쿠키를 심고 게시 화면을 다른 origin 에서 열었다 — 게시 화면의 요청에는 쿠키가 없고, 같은 화면에서 `credentials: "include"` 로 보낸 대조 요청에는 있다 (두 브라우저)                                                                                                      | Phase 3           |
| 11         | 시험 API 가 받은 header 가 `Authorization: Bearer {{secret.STAFF}}` 다 — Preview 와 게시 화면 모두, 다음 페이지를 준 두 번째 서버도 같다                                                                                                                                             | Phase 3           |
| 12         | Phase 1 뒤의 검사는 HTML · CSS 도 본다. 남은 host 글자 여덟은 요청을 만들지 않는다 (목록 E)                                                                                                                                                                                          | 없어졌다          |
| 13         | cURL 의 `Authorization` · `X-Auth-Token` · `-u` · `api_key` · `token` 이 초안에 글자로 남는다. 게시한 파일의 endpoint 에도 header 가 그대로 있다                                                                                                                                     | Phase 3           |
| 14         | 표본 문서를 모두 `?project=` 로 열었다 — 첫 요청이 그 주소다                                                                                                                                                                                                                         | Phase 2 (묶음만)  |
| 15         | `/` 와 `/records` 는 `http://records/` 가 된다. 시험 API 가 준 두 번째 서버의 절대 주소를 Preview 와 게시 화면이 그대로 따라갔다                                                                                                                                                     | Phase 3           |
| 16         | 다른 origin 의 시험 서버에 올렸다 — 제품이 고정한 값 (`FileUploadActive.runtime.ts:107` 의 `true`) 이면 만들기와 조각 모두 쿠키가 가고, 대조로 `false` 를 주면 가지 않는다 (두 브라우저). 투영 캐시의 키 (`endpointOf`) 와 응답 지문 (`computeSourceRev`) 의 입력에 쿠키 동반이 없다 | Phase 3           |
| 18         | Phase 1 이 등록부를 주소로 가린다 (§5)                                                                                                                                                                                                                                               | 게시에서 없어졌다 |
| 19         | `localhost` 가 아닌 HTTP 주소 (LAN) 에서 표본 다섯이 두 브라우저 모두 열리지 않는다 — 「Cannot read properties of undefined (reading 'digest')」                                                                                                                                     | Phase 2           |
| 20         | 세 목록을 옮겨 대조했다 (목록 C)                                                                                                                                                                                                                                                     | Phase 3           |
| 21         | 아래 업로드 실측                                                                                                                                                                                                                                                                     | Phase 3           |

**조사로 고친 사실**

- A7: 업로드 경로도 `Bearer {{secret.NAME}}` 은 거절하지 않는다. 값이 `{{secret.` 로 **시작할 때만** 참조로 본다 (`isVaultPlaceholder`). Phase 3 의 판정은 접두어를 떼고 본다 (§6.4 「글자 값만 본다」 그대로).
- query 와 path 의 비밀 값 참조는 게시 화면에서 글자로 나가지 않고 「풀 수 없습니다」 오류로 요청이 만들어지지 않는다. header 와 본문은 글자 그대로 나간다.
- 주소 칸에 붙여 넣은 URL 의 query 는 `path` 에 남는다. 점검이 `path` 의 query 도 봐야 한다.
- R11: 저장소의 키에는 프로젝트 id 가 들어간다 (표 상태 · 크기 조절 · 변수 셋 모두). 서로 다른 프로젝트의 묶음은 겹치지 않는다. **같은 프로젝트**를 한 서버의 두 경로 (예: 검증과 운영) 에 올리면 표의 열 설정과 저장된 변수를 나눠 쓴다. 키에 묶음의 경로를 넣는 일은 Phase 4 로 둔다. 업로드의 재개 기록 (`cu:<지문>`) 에는 프로젝트 id 가 없다 — 지문은 파일과 업로드 주소로 만들므로, 같은 파일을 같은 주소로 올릴 때만 두 묶음이 나눠 쓴다. 전체 자료 표시 (`composition:definitions:whole`) 는 탭 단위이고 겹쳐도 자료를 더 받을 뿐이다.
- `apps/publish/index.html` 과 그 `vite.config.ts` 는 따로 띄우는 개발 서버 (3001) 의 것이고 배포되지 않는다. 묶음의 진입 문서는 `apps/builder/publish/index.html` 하나다. 두 문서의 inline script 는 시험이 같게 지킨다.

**업로드의 전송** (R18 · R24 — 업로드 엔진의 시험 서버, `fetch` 드라이버에 `redirect: "manual"` 을 준 것)

| 경우                                        | XHR (지금)                                    | `fetch` · `redirect: "manual"`                                     |
| ------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------ |
| 만들기에 302                                | 두 번째 서버가 OPTIONS · GET 을 받음          | 두 번째 서버의 수신 0. 응답은 `opaqueredirect` (상태 0)            |
| 조각에 307                                  | 두 번째 서버가 PATCH 6 바이트를 받고 「완료」 | 수신 0. `opaqueredirect`                                           |
| `Location` 이 두 번째 서버                  | PATCH 6 바이트를 받음                         | **PATCH 6 바이트를 받음** — 보내기 전 범위 검사가 따로 있어야 한다 |
| 100 MB 의 진행 단계 (Chromium / WebKit)     | 14 / 801                                      | 8 MB 조각 14 / 14 · 4 MB 26 / 26 · 2 MB 51 / 51                    |
| 4 GB 셋을 나란히 — JS 힙의 최대 증가 (3 회) | 2.3 MB (ADR-201 의 기록)                      | 1.5 · 1.6 · 1.7 MB (상한 64 MB)                                    |

두 브라우저의 결과가 같다. **조각 크기는 8 MB 그대로 둔다** — 힙이 조각 크기와 무관하고, 작은 파일은 조각 하나라 크기를 줄여도 진행률이 나아지지 않는다. 요청 수만 늘어난다.

**HTTP 주소의 해시 비용**: 여는 동안 해시할 바이트는 단순 문서 427 kB, 전체 팔레트 1,994 kB 다 (library 의 revision). JS 구현은 두 브라우저에서 6 ~ 11 ms 와 28 ~ 42 ms 이고 `crypto.subtle` 과 값이 같다. 첫 화면을 바꿀 크기가 아니다.

**G5 의 첫 화면 시간을 재는 조건** (l12)

| 항목     | 정한 것                                                                                                                                                                        |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 대상     | Phase 4 가 내보낸 묶음. 문서는 단순 · 폼 둘로 판정하고 전체 팔레트는 값만 적는다 (만든 문서라 규모의 참고다)                                                                   |
| 끝 조건  | `[data-catalog-id]` 가 처음 나온 뒤 두 번째 animation frame. 서체가 도착한 시각은 따로 적는다                                                                                  |
| 캐시     | 새 브라우저 컨텍스트 (빈 캐시)                                                                                                                                                 |
| 기기     | 개발 Mac 의 Chrome · 1280 × 900 · DPR 1 · CPU 제한 없음. CPU 4 배 느림은 값만 적는다                                                                                           |
| 네트워크 | 둘 다 3 초 미만이어야 한다 — (가) 사내망: HTTP/1.1 · 100 Mbps · 왕복 10 ms, (나) Fast 4G: HTTP/2. 둘 다 gzip. 압축하지 않는 서버의 (가) 는 값만 적고 설치 안내에 압축을 권한다 |
| 반복     | 조건마다 5 회, 문서를 번갈아                                                                                                                                                   |
| 집계     | 중앙값. 최댓값도 적는다                                                                                                                                                        |
| 부하     | 다른 세션의 시험이나 빌드가 돌지 않을 때 잰다                                                                                                                                  |

**배포의 진입 파일 검사**는 workflow 안의 bash 라 로컬에서 그대로 돌릴 수 없다. Phase 2 가 스크립트 하나로 빼고 workflow 와 로컬이 같이 부른다. 정적 검사의 자리는 지금처럼 pre-push 의 `pnpm test:publish-scope` 다.

**규모**: endpoint 주소를 읽고 쓰는 파일은 약 45 개다 (목록 A). §11 의 추정 (변경 소스 52) 안이다.

**G0 판정: 통과** (2026-12-31). 조건마다의 근거 — 사실 스물하나 · 요청 목록 · 상대 경로 (위), 라이선스 표 (§5 와 목록 F), 필드 · 브라우저 기능 · host 의 전수 (목록 B · D · E), G5 의 조건 · 인증 이름 · 업로드 실측 (위).

## 3. 묶음의 구조

묶음은 게시 런타임의 폴더에 프로젝트와 몇 파일을 더한 것이다. 런타임 폴더의 구조를 바꾸지 않으므로 진입 문서 안의 주소가 그대로 맞는다.

```text
<묶음>/
  index.html              진입 문서 — 제목 · 언어 · 설명 · favicon 을 써 넣는다
  assets/                 게시 런타임 (JS · CSS · 서체 · 정의 자료 — 내용 해시 이름)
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

- 묶음의 프로젝트 주소는 진입 문서 기준 `project/manifest.json` 하나다. 「묶음」 표시가 있으면 `?project=` 를 읽지 않는다 (결정 17).
- Builder 배포물의 `publish/` 폴더는 프로젝트가 없는 같은 구조이고 `runtime.json` 이 더 있다. 「묶음」 표시가 없어 지금처럼 `?project=` 를 받고 (게시 버튼이 blob 주소를 넘긴다 — V19), 프로젝트가 없으면 파일 놓기 화면이 뜬다 (V8).
- 진입 문서에 「묶음」 표시를 넣는다. 표시는 `<head>` 에서 inline script 보다 앞에 둔다 — script 가 첫 요청을 내기 전에 읽어야 한다 (리뷰 h2). inline script 는 한 벌이고 표시를 읽어 갈린다. 글자 대조 시험 (`projectRequestScript.static.test.ts`) 은 그대로 선다. Builder 의 게시 버튼으로 연 화면에는 표시가 없다.
- 표시가 있으면 셋이 달라진다. 프로젝트 주소가 고정이다 — inline script, 앱의 `load`, 복구 재시도가 주소를 한 함수에서 받는다. 환경 설정 파일을 요구한다. 파일 놓기 · 고르기 화면과 그리로 넘어가는 분기 (프로젝트 없음 · 복구 실패 · 설정 오류) 를 쓰지 않고 그 자리에 사유 화면을 보인다.
- `runtime.json` 은 묶음에 싣지 않는다. 내보내기가 읽는 입력이고, 진입 문서를 고쳐 쓰면 그 안의 해시와 어긋난다 (리뷰 h8). 묶음의 파일 목록은 `bundle.json` 하나다 (§9).

## 4. 게시 런타임 — 폴더 · 상대 경로 · 파일 목록

| 항목             | 지금                                                                                                                                                                                       | 바꾼 뒤                                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| 출력 폴더        | `dist/publish/index.html` + `dist/assets/` 공용                                                                                                                                            | `dist/publish/` 하나에 진입 문서와 `assets/` 가 모두 있다                                                            |
| base             | `/composition/` (`deployBase`)                                                                                                                                                             | 상대 경로 (`./`). 개발 서버는 지금과 같다                                                                            |
| 정의 자료        | `define` 에 절대 주소                                                                                                                                                                      | 진입 문서 기준 상대 주소로 푼다                                                                                      |
| 프로젝트         | `/manifest.json` (origin 의 맨 위)                                                                                                                                                         | `project/manifest.json` (진입 문서 기준). inline script 와 `catalogProjectRequestUrl` 을 함께                        |
| 파일 목록        | 없음                                                                                                                                                                                       | 빌드가 `runtime.json` 을 낸다 — 경로 · 크기 · sha256 · build id                                                      |
| Inter            | Google Fonts                                                                                                                                                                               | 런타임이 import 하는 로컬 파일 (`publicDir: false` 라 `public/fonts` 는 따라오지 않는다)                             |
| 경로를 보는 검사 | pre-push 의 `test:publish-scope` · `publishBuild.static.test.ts` · `publish-first-load-modules.mjs` · `deploy.yml` 의 진입 파일 검사가 공용 출력 폴더와 `dist/assets/` 를 본다 (V17 · V18) | 폴더를 옮기는 변경에서 함께 고친다. 진입 파일 검사는 스크립트 하나로 두고 배포 workflow 와 로컬 게이트가 같이 부른다 |
| 해시 · id        | `crypto.subtle` · `crypto.randomUUID` 를 직접 부른다 (V20)                                                                                                                                 | 함수 하나씩을 거친다. HTTPS 가 아니면 대체 경로를 쓴다 (아래)                                                        |

- `runtime.json` 은 Publish 빌드의 `generateBundle` 단계에서 산출물 전체로 만든다. 사람이 적지 않는다.
- Builder 의 게시 버튼이 여는 주소 (`<base>publish/`) 는 그대로다.
- 진입 문서의 inline script 는 테스트가 글자로 대조한다 (`projectRequestScript.static.test.ts`). 두 자리를 같이 고친다.
- Builder 의 배포물은 게시 런타임이 Builder 와 나누던 자산을 따로 갖게 돼 커진다. Builder 의 번들 크기는 판정 대상이 아니다.
- **경로를 보는 검사** (리뷰 h9): `publishBuild.static.test.ts` 의 기대 (「Builder 의 dist 에 더한다 — 지우지 않음」) 를 새 계약 (자기 폴더 · 상대 base) 으로 고쳐 쓴다. 산출물 수집기는 새 폴더의 진입 문서에서 청크를 따라가고, pre-push 의 경로 식 (`PUBLISH_SCOPE_PATHS`) 에 새로 생기는 파일을 더한다. 배포 workflow 의 진입 파일 검사 (정의 자료 `scope.json` 이 하나인지 포함) 는 새 경로를 본다. 넷을 폴더 이동과 한 변경에 넣는다 — 나누면 그 사이의 push 가 막히거나 배포가 멈춘다.
- **일반 HTTP 주소** (사용자 결정 6 · 리뷰 m11): 해시는 `sha256Hex` 하나를 거치고, `crypto.subtle` 이 없으면 JS 구현으로 같은 값을 낸다. 알려진 벡터와 `crypto.subtle` 의 값으로 대조하는 unit 을 둔다. id 는 함수 하나를 거치고, `crypto.randomUUID` 가 없으면 `crypto.getRandomValues` 로 v4 UUID 를 만든다. 런타임 패키지에서 두 기능을 직접 부르는 코드는 정적 검사로 막는다. 대상은 Phase 0 의 전수 목록이다 (§2.4). JS 해시의 비용은 읽는 바이트에 비례한다 — 묶음은 자산의 바이트를 미리 받지 않으므로 (결정 5) 대상은 문서 part 이고, Phase 0 이 HTTP 주소에서 잰다.

### Phase 2 실행 결과 (2026-12-31)

위 표의 「지금」 은 실행 전의 사실이다. 표의 「바꾼 뒤」 대로 했고, 정하거나 다르게 한 것만 적는다.

- **폴더**: root 를 `apps/builder/publish` 로 옮겼다 — 그래야 진입 문서가 출력 폴더의 맨 위에 놓인다. Publish 빌드는 자기 폴더를 비우고 쓴다. `--outDir` 를 줄 때도 이 폴더를 준다 (`perf-build-dist.mjs`).
- **정의 자료의 주소**는 `./assets/definitions-…/` 다. `fetch` 가 진입 문서 기준으로 푼다. 앱 코드는 바꾸지 않았다.
- **`runtime.json`**: `{ formatVersion: 1, buildId, files: [{ path, bytes, sha256 }] }`. `buildId` 는 목록의 해시다 — 파일이 같으면 같은 런타임이다. Builder 의 `version.json` 과는 다른 값이다. 만드는 곳은 `vite.publishRuntimeFiles.ts` 이고 마지막 plugin 이다.
- **「묶음」 표시**: `<meta name="composition-bundle" content="1">`. inline script 와 앱 (`publishedProjectSource`) 이 같은 표시를 읽는다. 표시가 있고 프로젝트가 없으면 「사이트의 파일이 모두 있지 않습니다 …」 를 보인다.
- **대체 경로**: `packages/shared/src/utils/sha256.ts` · `uuid.ts`. 런타임 패키지가 두 기능을 직접 부르면 `secureContextFallbacks.test.ts` 가 실패한다. 업로드 엔진의 두 자리는 이미 없을 때를 다루므로 예외로 적었다.
- **배포의 진입 파일 검사**: `apps/builder/scripts/verify-deploy-entries.mjs`. 배포와 로컬이 같이 부른다. 진입 HTML · 정의 자료에 더해 `runtime.json` 과 실제 파일의 해시를 견준다.
- **첫 로드**: Publish 의 JS 는 551,846 → 553,674 B (gzip) 다. JS 해시가 늘린 몫이 대부분이다.

**G2 판정** — 확인은 배포와 같은 빌드로 했다. 묶음은 게시 런타임의 폴더에 표시와 v2 프로젝트를 넣어 손으로 만들었다 (내보내기는 Phase 4 다).

| 조건                                               | 근거                                                                                                                                                                           |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 런타임 목록이 산출물과 같다                        | 파일 627 개 — 누락 0 · 남는 것 0, 크기와 `shasum` 의 해시가 모두 같다. 상주 시험도 본다 (`publishFirstLoad.build.test.ts`)                                                     |
| 두 경로에서 모든 type 의 문서가 열리고 404 가 0    | `/` 와 `/a/b/` × 표본 다섯 × Chromium · WebKit — 모두 열림, 404 0, 외부 요청 0                                                                                                 |
| 게시 버튼                                          | 빌드한 Builder 에서 눌렀다. 게시 탭의 요청 129 건이 모두 `/composition/publish/` 아래의 파일이다 (전에는 128 건이 그 밖이었다)                                                 |
| `pnpm test:publish-scope` 와 배포의 진입 파일 검사 | 깨끗한 빌드 뒤 둘 다 통과했다. pre-push hook 도 push 없이 돌려 이 게이트가 켜지고 통과하는 것을 봤다. 폴더에 남은 파일 하나를 넣으면 진입 파일 검사가 실패한다                 |
| 묶음은 외부 주소의 `?project=` 를 따르지 않는다    | 외부 host · 같은 서버의 다른 파일 · blob 셋 × 두 브라우저 — 첫 요청부터 그 주소로 간 요청 0, 화면은 묶음의 프로젝트. 프로젝트가 없으면 사유 화면이고 파일 고르기 · 놓기가 없다 |
| `localhost` 가 아닌 HTTP 주소                      | LAN 주소에서 표본 다섯과 묶음이 두 브라우저 모두 열린다. Gantt 에서 새 작업이 만들어진다 (`crypto.randomUUID` 가 없는 화면)                                                    |

하니스는 `adr356-publish-live.mjs` (55 항목) 와 `adr356-publish-button-live.mjs` 다.

**독립 확인** (구현자와 다른 에이전트): Builder 에서 컴포넌트 다섯을 놓고 게시한 것, 폴더만 옮긴 것, 손으로 만든 묶음, LAN 주소, Preview 와의 위치 대조까지 여섯 기준이 모두 통과했다. 코드 판독은 막을 문제가 없었다. 본 것 가운데 이 단계의 회귀가 아닌 것 — 브라우저가 스스로 내는 `/favicon.ico` 의 404 (위의 404 수에서 뺐다. Phase 4 가 favicon 을 진입 문서에 써 넣는다), 모양이 없는 파일 고르기 화면.

**남긴 것**

- `turbo.json` 의 `build.inputs` 에 진입 HTML 과 `public/` 이 없다. 진입 문서만 고친 커밋은 배포가 캐시의 옛 빌드를 쓸 수 있다 (입력 목록만 확인했다). 이 단계의 커밋은 소스도 바꿔 해당하지 않는다. 진입 문서만 고치기 전에 고친다.
- 환경 설정 파일을 요구하는 일 (§3 의 「표시가 있으면 달라지는 셋」 가운데 하나) 은 Phase 3 이다. 지금 표시만 있는 진입 문서는 문서의 주소로 요청한다.
- 부팅 모듈은 프로젝트 파일의 글자에서 문서를 읽어 필요한 청크를 앱보다 먼저 요청한다. v2 manifest 에는 문서가 없어 묶음에서는 이 힌트가 돌지 않는다 — 화면은 열리고 요청 단계만 는다. Phase 4 가 manifest 의 문서 part 를 따라가게 하고 G5 가 첫 화면 시간으로 확인한다.
- 고정된 이름의 파일을 캐시 없이 읽는 일 (§9) 과 R11 의 저장소 키 (§2.5) 는 Phase 4 다.

## 5. 서체 — 제품이 내는 외부 요청 0

| 서체                                                                     | 지금 Publish                   | 지금 Canvas       | 바꾼 뒤                                                                                                                        |
| ------------------------------------------------------------------------ | ------------------------------ | ----------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Pretendard (기본)                                                        | npm 정적 CSS (같은 origin)     | 로컬 ttf (가변)   | 가변 woff2 하나 — Preview 와 Publish 가 같은 `@font-face` 를 쓰고 Canvas 는 그것을 푼 ttf 를 읽는다. 정적 CSS 를 지운다 (아래) |
| Inter                                                                    | Google Fonts                   | 로컬 ttf          | 로컬 woff2 — Preview 와 같은 `@font-face`                                                                                      |
| Roboto · Open Sans · Lora · Roboto Mono                                  | Google CSS 에만 있다           | 없음              | 지운다 (선택 목록에 없다)                                                                                                      |
| 코드 서체 (Code · Kbd · OtpInput · Monospace)                            | Adobe 서버 (`source-code-pro`) | Adobe 서버의 주소 | **반영함 (2026-12-30)** — Monoplex KR 의 Regular 파일 하나를 저장소에 싣고 Canvas · Preview · Publish 가 읽는다 (아래)         |
| Adobe Clean Spectrum (sans · serif)                                      | Adobe 서버                     | Adobe 서버의 주소 | 제품에서 뺀다 — 선택 목록과 face 목록에서 지운다                                                                               |
| Adobe Clean Han (ja · zh 넷)                                             | Adobe 서버의 script            | kit 의 버퍼       | 제품에서 뺀다 — 언어별 서체 경로를 지운다. 대신할 서체는 싣지 않는다 (사용자 결정 3)                                           |
| 올린 서체 (`asset:` 참조 · 바이트가 묶음에 있다)                         | 자산 → blob 주소               | 자산의 바이트     | 묶음 안 자산의 주소 (결정 5)                                                                                                   |
| `asset:` 이 아닌 주소의 face (`source.type` 무관 — 옛 `remote-url` 포함) | 그대로 통과                    | —                 | 묶음에 싣지 않고 점검이 알린다 (결정 4)                                                                                        |

- **코드 서체는 Monoplex KR 이다** (사용자 결정 2026-12-30 — 본문 Status. 처음 안은 `source-code-pro` 라는 이름을 두고 출처만 바꾸는 것이었다). rule 의 `font-family` 값이 `"Monoplex KR", monospace` 로 바뀐다 — D3 의 값이 바뀌고, 한 벌 셋 (Spectrum 2 · shadcn · X) 이 같은 값을 받는다. 정의는 `packages/rendering/src/primitives/codeFont.ts` 한 곳이다.
  - **한글도 고정폭이다**: 한글 11,172 자가 영문의 두 배 폭이다 (528 : 1056 / 1000). Pretendard 와 견주면 한글이 폭 4% · 높이 5.5% 크고 영문은 x 높이가 6% 작다 (서체 파일의 glyf 실측) — 영문을 좁혀 한글 칸을 맞춘 서체라 그렇다. 견준 Yeomil Mono 는 크기가 Pretendard 와 같지만 한글 사이 여백이 네 배이고 ⌘ · ₩ 가 없어 고르지 않았다.
  - **Regular 하나만 싣는다** (사용자 결정 — 기본 rule 은 Bold 를 쓰지 않는다: Code 400 · Kbd 500 · OtpInput 지정 없음). 굵은 face 없이 굵게를 청하면 브라우저와 SkParagraph 가 서로 다르게 합성한다 (16 px 의 잉크 +17% / +59%). 그래서 `@font-face` 는 모든 굵기에 답하고 (`font-weight: 100 900` — 브라우저가 합성하지 않는다) Canvas 는 그 서체가 그리는 글자만 face 의 굵기로 청한다 (`codeFontParts` — `nodeRendererText.ts` 가 문단에 글자를 넣는 자리 둘). 그 서체에 없는 글자 (그리스 문자 · 가나 · 일부 기호) 는 기본 서체가 그리므로 두 쪽 모두 청한 굵기 그대로다. 굵기 목록에는 400 만 나온다. 굵은 face 가 필요해지면 파일과 face 한 줄을 더한다.
  - **Publish** 는 자기 빌드가 낸 파일을 읽는다 (2026-12-31 — `apps/publish/src/fontFiles.ts`). 처음에는 Builder 의 `dist/fonts` 를 base 로 읽었다.
  - **Canvas 는 필요할 때 받는다**: 부팅 서체가 아니다. 문서가 그 서체를 쓰면 `loadSpectrumFontsToSkia` 가 ttf 하나를 받는다 (굵기 · 기울임과 무관하게 한 face). OTP input 의 숫자는 record 가 아니라 rule 의 도형이 서체를 가지므로 값이 있는 OTP input 이 따로 그 서체를 청한다 (`catalogFontUse.ts` — 전에는 Code · Kbd 가 같이 있어야 받았다).
  - **검증** (2026-12-30): parity `codeFont.browser.test.ts` (Canvas 폭 = DOM 폭 · 굵게를 청해도 두 쪽 모두 Regular · 그 서체에 없는 글자는 두 쪽 모두 굵게) · live `apps/builder/scripts/code-font-offline-live.mjs` — localhost 밖의 요청을 모두 끊고 Code · Kbd · OTP input · Monospace 글자를 놓아, Canvas 가 ttf 를 Preview 와 Publish 가 woff2 를 저장소에서 받고 Canvas 상자와 Preview 상자가 같은 것을 봤다. 끊긴 요청은 `fonts.googleapis.com` 하나다 (F1 — 남은 일).
  - **남긴 것**: `line-height: normal` 인 14 px 글자의 줄 높이가 DOM 16.5 / Canvas 16.0 이다 (CanvasKit 을 따로 돌린 실측 — Pretendard 는 17 / 17). 원인은 찾지 않았다. rule 이 줄 높이를 주는 Code · Kbd · OtpInput 과 본문 줄 높이를 물려받는 Text 는 닿지 않는다.
- **한 원본**: 서체마다 원본은 woff2 하나다. DOM 은 그 woff2 를, Canvas 는 그것의 압축만 푼 ttf 를 읽는다 (F16 — `scripts/prepare-skia-fonts.py`). Monoplex KR 도 같은 스크립트에 더했다 — 그 woff2 는 배포본 TTF (1.3.0) 를 압축만 한 것이고 ttf 는 그것을 푼 것이다 (글리프 13,426 개의 윤곽 · 폭 · cmap · 이름 · 힌팅이 배포본과 같고 `head` 의 checksum 만 다르다). 게이트는 둘이다 — ttf 가 woff2 를 푼 것과 같은지 (글리프와 폭 테이블 대조), 한 family 에 `@font-face` 선언이 겹치지 않는지.
- **Pretendard 의 형태** (리뷰 h5): 세 소비자의 원본을 가변 woff2 로 정한다. Canvas 가 이미 가변을 읽고, 정적 아홉 굵기로는 그 사이의 굵기를 Canvas 와 같게 그릴 수 없기 때문이다. Publish 와 Preview 의 정적 CSS import (`pretendard/dist/web/static/pretendard.css`) 를 지우고 둘이 같은 `@font-face` 모듈을 쓴다 (F15 의 겹친 선언이 없어진다). npm `pretendard` 는 쓰는 곳이 남지 않으면 뺀다. 받는 양은 이 조건 안에서만 견준다 — 가변은 한 번에 2.06 MB 이고, Phase 0 이 첫 화면 시간을 재서 (HC10) 넘으면 사용자에게 묻는다. 그때도 형태는 셋이 함께 바꾼다 (정적으로 가면 Canvas 도 굵기별 파일을 읽는다).
- **싣는 서체는 주소로 가린다** (리뷰 h6): 묶음의 서체 목록은 face 의 `source.url` 을 직접 보고 만든다. `asset:` 참조이고 그 바이트가 묶음의 manifest 에 있으면 싣는다. `asset:` 인데 바이트가 없으면 「막음」 (없는 자산) 이다. 그 밖의 주소 (`http` · `https` · `//` · `blob:` — `data:` 는 2026-12-31 에 싣는 쪽으로 바꿨다, 아래) 는 `source.type` 이 무엇이든 목록에서 빼고 알린다. 런타임도 「묶음」 표시가 있으면 `asset:` 이 아닌 face 를 등록하지 않는다 — 내보내기가 놓쳐도 요청이 나가지 않는다.
- **Adobe Clean Spectrum** (사용자 결정 2): 선택 목록의 「Adobe Clean Spectrum」 을 지우고, `SPECTRUM_SANS_FONT_CSS` 에서 그 face 를 뺀다. 그 서체를 고른 옛 문서는 기본 서체로 그려진다 — 점검이 알린다.
- **일본어 · 중국어** (사용자 결정 2 · 3): 언어별 서체를 없애고 대신할 서체를 싣지 않는다. 지우는 것은 언어별 조회와 CSS (`spectrumLocaleFont` · `SPECTRUM_LOCALE_FONT_CSS`), Adobe 서버의 script 를 부르는 경로 (`loadSpectrumLocaleFont` · `observeSpectrumLocaleFonts` 와 `documentHead.ts` 의 호출), 기본 서체를 언어별로 바꾸는 자리 (`catalogLocaleFontFamily` 와 `compositionRoot.ts` 의 호출), Canvas 가 kit 의 버퍼를 읽는 경로 (`loadSpectrumLocaleFontsToSkia` 와 `CatalogBuilderCore.tsx` 의 호출) 다. 그 언어의 문서도 기본 서체로 그린다 — 가나는 Pretendard 가 그리고, 한자는 보는 기기의 서체가 그린다 (F14). Canvas 도 브라우저가 그 글자에 쓰는 글꼴을 읽어 그린다. 기기가 다르면 글자 모양이 다를 수 있고, 첫 출시의 언어 밖이라 받아들인다 (R15). `lang` 속성과 언어 설정은 그대로 둔다 — 없어지는 것은 서체뿐이다. 그 언어를 쓰게 되면 사용자 결정 3 을 다시 열고, 그때 서체와 라이선스를 정한다.
- **Adobe 서버에서 서체를 받던 시험**: parity 의 `spectrumFont.browser.test.ts` 는 저장소의 파일을 읽도록 고친다. 언어별 서체만 보는 시험 둘 (`spectrumLocaleFont.browser.test.ts` · `adr344LocaleLookup.test.ts`) 은 지우는 경로의 시험이라 함께 없어진다 — 파일 삭제는 그때 사용자에게 따로 확인한다. 언어별 서체를 기대하는 시험 넷 (`defaultFontFallback.test.ts` · `ruleTextDocumentFont.test.ts` · `phase4eTheme.test.tsx` · `s2FrameLocaleTextFont.test.tsx`) 은 기대값을 「언어가 달라도 기본 서체」 로 고치고, 그것만 보는 시험이면 지운다 — Phase 1 이 시험마다 정한다. 규칙 문서 `.claude/rules/text-font.md` §1 의 상속 줄 (기본 서체를 가장 가까운 언어로 푼다) 도 같이 고친다. 시험이 외부 서버에 기대지 않게 된다.

### Phase 1 실행 결과 (2026-12-30)

위 표의 「지금」 두 칸과 §2.2 의 F1 · F2 · F4 · F5 · F10 · F11 · F15 는 실행 전의 사실이다.

- **한 시트**: `catalogFontCss` (`packages/shared/src/catalog/runtime/fontDefaults.ts`) 가 Pretendard · Inter · Monoplex KR 의 `@font-face` 를 낸다. Builder · Preview · Publish 가 이 시트 하나를 넣는다. 정적 CSS import 셋 (Builder 의 `main.tsx` 포함) 과 npm `pretendard` 를 지웠다. 서체 정의는 `packages/rendering/src/primitives/builtinFonts.ts` 다. Builder 가 서체를 `FontFace` 로 한 번 더 등록하던 것도 없앴다 — 시트가 선언한 face 를 받기만 한다.
- **지운 것**: Google Fonts 주입, Adobe Clean Spectrum (sans · serif) 의 face 와 선택 항목, 일본어 · 중국어의 언어별 서체 경로 전부, `JSONPLACEHOLDER` · `DUMMYJSON` 분기. 그 분기는 게시 런타임에 닿았다 — Chart · CheckboxGroup 이 쓰는 `useCollectionData` 안에 있고 빌드의 host 목록에도 있었다. 다만 그 값을 쓰는 화면은 제품에 없다.
- **Canvas 의 서체 요청**: 받을 것이 코드 서체 하나뿐이라 서체 이름만 본다 (`catalogFontUse.ts` · `loadCodeFontToSkia`). 굵기 · 기울임 · 언어별 글자를 모으던 코드는 지웠다.
- **서체를 가리는 함수** (R20): `sortFontFacesForBundle` (`fontRegistry.ts`) 이 주소로 셋을 가른다 — 싣는다 · 바이트가 없다 · 묶음 밖이다. 게시 런타임과 게시 버튼이 읽는다 (2026-12-31 — 아래).
- **외부 주소 검사**: 빌드 시험이 HTML 의 `src` · `href` 와 CSS 의 `url()` · `@import` 를 보고 0 을 요구한다. host 기준선은 열둘에서 여덟이 됐다 (요청을 내던 넷이 빠졌다).
- **요청 목록** (빌드한 Publish · 같은 문서 · 일본어 frame 과 Adobe Clean Spectrum 을 고른 글자 포함): 전에는 `fonts.googleapis.com` 1 · `use.typekit.net` 2, 뒤에는 0 이다 (Chromium · WebKit).
- **줄 수**: 글자 폭의 바로 아래와 위로 상자 폭을 준 열 자리 (한국어 · 영어, 굵기 400 · 550 · 600 · 700, Pretendard · Inter) 에서 Canvas · Preview · Publish 의 줄 수가 모두 같다. 전의 Publish 는 같은 문서에서 두 자리가 달랐다 — 굵기 550 (정적 서체에 없는 굵기) 과, 인터넷이 없어 받지 못한 Inter. 두 브라우저 모두 가변 face 하나를 쓴다.
- **첫 화면** (빌드한 Publish, gzip, 번갈아 5 회 중앙값): 글자가 보이는 시각은 빠른 연결 0.19 초 · Fast 4G 1.97 초이고 전과 같다. 서체가 도착해 글자가 바뀌는 시각은 굵기 셋을 쓰는 문서가 Fast 4G 에서 3.9 → 4.0 초, 보통 굵기만 쓰는 문서가 2.4 → 4.0 초다 (받는 서체 0.77 → 2.41 MB, Inter 포함). 빠른 연결에서는 0.12 → 0.15 초다. 첫 화면 3 초 (HC10) 안이라 형태를 바꾸지 않았다. G5 의 정식 측정 조건은 Phase 0 이 정한다.
- **독립 확인** (구현자와 다른 에이전트, Builder): 여섯 기준 중 다섯이 통과했다. 열지 못한 Design 패널의 글꼴 목록과, 언어를 바꾼 뒤의 Preview 는 아래 하니스가 채웠다. 코드 판독이 찾은 것 하나 (외부 자원 검사가 압축된 CSS 의 `@import` 를 놓침) 는 고쳤고, 외부 주소를 넣은 빌드에서 실패하는 것을 봤다.
- **남긴 것**: 성능 기준선 게이트는 돌리지 않았다.
- **하니스**: `apps/builder/scripts/builtin-fonts-live.mjs` — dev 서버의 Builder 를 보거나 (`--out`), 빌드한 Publish 를 두 브라우저로 열어 견준다 (`--dist`).

### 남은 글꼴 일 가운데 묶음 없이 할 수 있는 것 (2026-12-31)

사용자 요청 「글꼴과 관련된 작업 남은일 진행해」. 묶음 (Phase 2 의 폴더 · Phase 4 의 내보내기) 이 있어야 하는 것은 남겼다.

- **서체 파일을 Publish 가 스스로 싣는다** (결정 2 의 서체 몫): `apps/publish/src/fontFiles.ts` 가 woff2 셋을 import 한다. 빌드가 자기 `assets/` 에 해시 이름으로 내고 주소는 빌드의 base 를 따른다. Phase 2 가 base 를 상대 경로로 바꾸면 서체 주소는 고칠 것이 없다. `dist/fonts` 는 Builder · Preview 만 읽는다. 배포물은 2.9 MB 늘었다. 따로 띄운 `apps/publish` (3001) 에도 서체가 나온다.
- **라이선스 원문**: 같은 빌드가 `publish/licenses/` 에 셋을 낸다. 묶음의 `licenses/` 는 이 파일을 그대로 옮긴다. 오픈소스 고지는 Phase 4 의 일이다.
- **게시할 서체를 가린다** (결정 4 — `publishedFontRegistry`): 게시 버튼은 문서와 디자인 시스템에 이름이 적힌 face 만 보낸다. 게시 런타임은 바이트가 있는 face 만 선언한다. 「묶음」 표시를 기다리지 않는다 — 외부 주소의 서체는 어디서 연 게시 화면이든 요청하지 않는다. Builder 와 그 Preview 는 그대로 그 주소를 읽는다.
- **`data:` 주소의 서체는 싣는다** — 설계와 다르게 했다. 자산 저장소가 없을 때 올린 서체가 이 꼴이고, 바이트가 주소 안에 있어 요청이 나가지 않는다. 빼면 작성자가 올린 서체가 사라진다.
- **알림**: 게시할 때 외부 주소의 서체 이름과, 없어진 서체를 쓰는 자리의 수를 알린다. 게시는 막지 않는다. §7 의 점검 화면이 생기면 같은 함수를 읽는다.
- **남은 것** (Phase 4): 올린 서체를 blob 이 아니라 묶음 안 파일의 주소로 가리키는 일 (결정 5 — 이미지와 같은 길이다), 점검 화면에서 그 요소로 가는 일, 올린 서체의 라이선스 책임 안내다.

### 라이선스 표 (Phase 0 이 채운다 — G0)

| 서체                    | 저장소의 근거                                                           | 재배포                                                                       | 할 일                                                 |
| ----------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------- |
| Pretendard              | `apps/builder/public/fonts/Pretendard-LICENSE.txt` (공식 저장소의 원문) | 가능 (OFL 1.1)                                                               | 원문을 서체 옆에 뒀다. 묶음의 `licenses/` 에도 싣는다 |
| Inter                   | `apps/builder/public/fonts/Inter-LICENSE.txt` (공식 저장소의 원문)      | 가능 (OFL 1.1)                                                               | 원문을 서체 옆에 뒀다. 묶음의 `licenses/` 에도 싣는다 |
| Monoplex KR (코드 서체) | `apps/builder/public/fonts/MonoplexKR-LICENSE.txt` (배포본의 원문)      | 가능 (OFL 1.1 — 글리프를 바꾸면 이름 「Monoplex」 · 「Plex」 를 쓰지 못한다) | 원문을 서체 옆에 뒀다. 묶음의 `licenses/` 에도 싣는다 |
| Adobe Clean Spectrum    | 없음                                                                    | **불가**                                                                     | 싣지 않는다 (Adobe Fonts 약관)                        |
| Adobe Clean Han         | 없음                                                                    | **불가**                                                                     | 싣지 않는다                                           |
| Lucide 아이콘           | npm `lucide-react` 의 `LICENSE`                                         | 가능 (ISC)                                                                   | 묶음에 아이콘 path 가 실린다 — 고지 문구를 싣는다     |
| 런타임의 npm 의존 (41)  | 패키지마다 원문이 있다. 배포물에는 고지가 남지 않는다 (목록 F)          | 가능 (MIT · ISC · Apache-2.0 · BSD-3-Clause)                                 | 빌드가 고지 문서를 모아 `licenses/` 에 싣는다         |

HC8 은 제품이 싣는 서체 (위 표) 의 조건이다. 올린 서체는 작성자가 가져온 것이라 `licenses/` 에 원문이 없다 — 묶음에 실린다는 사실과 라이선스의 책임을 점검이 알리고 설치 안내에 적는다 (ADR-014 의 위험 그대로).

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
  /** 만드는 동안 Builder 와 Preview 가 쓰는 주소 — 형식은 §6.2 */
  baseUrl: string;
  /** 쿠키 동반 — 기본 "same-origin" */
  credentials: "same-origin" | "include";
}
// EndpointEntry: baseUrl 을 지우고 serverId 를 둔다. ProjectEntry: apiServerIds.
```

- **정본은 하나다.** endpoint 에 주소를 남기지 않는다. 남기면 두 값이 어긋난다.
- **푸는 자리는 하나다.** 실행기가 읽는 모양 (`ApiEndpointDefinition`) 은 주소가 풀린 채로 둔다. 문서의 API 서버와 환경 설정을 합쳐 주소와 쿠키 동반을 정하는 일은 투영 (`toRuntimeApiEndpoint` 의 자리) 이 맡는다. 실행기와 업로드는 풀린 주소와 `credentials` 를 같은 투영에서 받는다.
- **명령과 변경 형식**: API 서버의 추가 · 수정 · 삭제 명령을 `commands/data.ts` 에 둔다. endpoint 가 가리키는 API 서버는 지울 수 없다. `DataChange` 에는 API 서버를 정하는 op 를 더하고, endpoint 를 정하는 op 의 `baseUrl` 을 API 서버의 key 로 바꾼다 — AI 와 agent 의 진입점이 함께 바뀐다.
- **Builder 화면**: Data 패널에 API 서버 목록 (이름 · 주소 · 쿠키 동반) 을 둔다. endpoint 편집기의 주소 칸은 「API 서버 고르기 + 경로」 가 된다. 주소 한 줄을 붙여 넣으면 origin 이 같은 API 서버를 고르고, 없으면 새로 만들지 묻는다. 풀지 못한 주소에 `https://api.example.com` 을 넣던 동작 (A9) 은 없앤다. 붙여 넣은 주소와 cURL 의 인증 값은 §6.4 대로 다룬다.
- **스키마 가져오기**는 `servers[0].url` 로 API 서버를 하나 만들거나 같은 주소의 것을 다시 쓴다. origin 은 URL 규칙으로 정규화하고 경로의 대소문자는 구분한다. 같은 origin 의 상대 경로와 절대 주소는 배포 위치에 따라 달라질 수 있어 구분한다.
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

| 규칙                        | 내용                                                                                                                                                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 읽는 때                     | 진입 문서의 「묶음」 표시가 있을 때, 프로젝트 요청과 나란히, 캐시 없이                                                                                                                                                   |
| 주소                        | `http` · `https` 의 절대 주소 또는 `/` 로 시작하는 같은 origin 의 경로 (`""` 는 `/` 와 같다). 끝의 `/` 는 있든 없든 같다. 거절하는 것: 다른 scheme, `//` 로 시작하는 주소, 사용자 이름 · 비밀번호, query · fragment, `\` |
| 형식 검사                   | 문서의 API 서버 주소 (만들 때와 내보내기 전 점검) 와 설정 파일의 주소를 같은 함수로 검사한다                                                                                                                             |
| 쿠키 동반                   | 생략하면 문서의 값. `include` 는 고객 서버가 교차 출처와 자격 증명을 허용해야 한다                                                                                                                                       |
| 문서에 있고 파일에 없는 key | 화면을 열지 않고 사유와 고치는 법을 보인다 (사용자 결정 5). 파일이 없거나 JSON 이 아닐 때, 주소의 형식이 틀릴 때도 같다                                                                                                  |
| 설정 오류일 때              | 사유 화면에서 멈춘다. 파일 놓기 화면으로 넘어가지 않고 API 요청을 내지 않는다 (결정 10 · 17)                                                                                                                             |
| 파일에 있고 문서에 없는 key | 알리고 무시한다 (다음 ADR 이 항목을 더해도 옛 런타임이 열린다 — R13)                                                                                                                                                     |
| HTML 응답 · JSON 아님       | 「환경 설정 파일을 찾지 못했다」 로 다룬다 (R5)                                                                                                                                                                          |
| 비밀 값                     | 적지 않는다. 설치 안내에 이유를 적는다 (HC5)                                                                                                                                                                             |

### 6.3 요청

- **주소를 잇는 함수는 하나다** (리뷰 h3). 입력은 API 서버의 주소와 템플릿을 푼 `path` · query 이고, 출력은 최종 주소와 그 서버의 범위 (origin 과 경로 앞부분) 다. API 서버 주소를 페이지 기준으로 풀어 origin 과 앞부분 (끝의 `/` 를 뗀 pathname) 을 얻는다. `path` 는 앞의 `/` 를 하나로 맞춰 앞부분 뒤에 붙이고 URL 로 다시 푼다. 글자를 이어 붙인 결과를 그대로 요청하지 않으므로 A16 의 `//records` 가 생기지 않는다.
- **범위 검사**: 다시 푼 주소의 origin 이 API 서버의 origin 과 같고, pathname 이 앞부분과 같거나 `앞부분/` 으로 시작할 때만 요청한다. URL 이 점 구간 (`..` · `%2e%2e` · `\`) 을 정리한 뒤에 검사하므로 앞부분을 벗어나는 경로가 걸린다. 벗어나면 요청하지 않고 오류다.
- **같은 결과를 쓰는 자리**: 요청 (`buildEndpointRequest`), 요청을 가르는 키 (`endpointRequestKey`), 업로드 (`resolveUploadEndpoint` 의 `joinUrl` 을 없앤다), Builder 가 대신 실행하는 경로다.
- **다음 페이지**: 응답이 준 cursor 가 주소면 (A17) 지금 요청 주소 기준으로 풀어 같은 범위 검사를 거친다. 범위 밖이면 따라가지 않고 그 조회를 오류로 끝낸다 (「다음 페이지 주소가 API 서버 밖이다」). 환경 설정으로 주소가 바뀐 묶음에서는 바뀐 주소가 범위다.
- **redirect**: `fetch` 에 `redirect: "manual"` 을 준다. `opaqueredirect` 응답은 오류다 (「API 서버가 다른 주소로 넘겼다 — 주소를 최종 주소로 고친다」). 목적지를 읽을 수 없어 범위 안으로 가는 redirect 도 따라가지 않는다 (R24). 파일 업로드도 같은 규칙이다 (아래).
- **파일 업로드** (리뷰 Round 2 h2): 업로드는 `fetch` 에 `redirect: "manual"` 을 준 전송으로 보낸다. XHR 은 쓰지 않는다 — redirect 를 스스로 따라가고, 응답의 최종 주소는 이미 따라간 뒤의 값이라 막는 데 쓸 수 없다 (A20). 엔진이 내는 요청은 모두 한 자리를 지나므로 (A21) 거기서 보내기 직전에 주소를 범위 검사에 넣는다. 만들기 · 상태 확인 · 조각 올리기 · 지우기가 모두 해당하고, 서버가 `Location` 으로 준 주소와 저장해 둔 재개 주소도 같이 걸린다. 범위 밖이면 보내지 않는다 — 재개 기록이면 버리고 새로 만들고, 서버가 준 주소면 실패다 (「업로드 서버가 준 주소가 API 서버 밖이다」). `opaqueredirect` 응답은 다시 시도하지 않는 실패다. shared 의 FileUpload 런타임이 실제로 보낼 때 이 전송을 엔진에 넘긴다 (`UploadQueueOptions.driver`) — Preview · Publish · 묶음이 같다. 미리 해 보기 (dry-run) 는 지금처럼 요청을 내지 않는다. 엔진의 기본 선택 (XHR) 은 엔진을 따로 쓰는 쪽을 위해 남지만 이 경로에서는 닿지 않는다 — `fetch` 가 없으면 보내지 않고 실패다. 비용은 둘이다. 올리는 동안의 바이트 단위 진행률이 없어 조각이 끝날 때마다 오른다 (R24). ADR-201 이 XHR 로 잰 메모리 계약 (파일 전체 읽기 0) 은 Phase 0 이 `fetch` 전송으로 다시 잰다 (§2.4).
- **쿠키 동반** (리뷰 h4): 풀린 `credentials` 를 조회 · 저장 · 제출의 `fetch` 와 업로드에 넘긴다. 업로드는 `same-origin` 이면 `withCredentials: false`, `include` 면 `true` 다 — XHR 은 `false` 여도 같은 origin 에는 쿠키를 싣는다. 조회 · 저장은 지금 값 (정하지 않음 = `same-origin`) 이 기본이라 동작이 바뀌지 않는다. 업로드는 바뀐다 — 다른 origin 으로 올리며 쿠키가 필요한 문서는 「항상」 을 골라야 하고, 점검이 알린다 (§7).
- **캐시와 지문**: endpoint 투영의 캐시 (`endpointCache`) 는 endpoint, 그것이 가리키는 API 서버, 환경 설정을 함께 키로 삼는다. 응답 지문 (`computeSourceRev`) 과 읽기 기준 (`runtimeReadBasis`) 에는 풀린 주소와 쿠키 동반을 넣는다 — 쿠키 동반만 바뀌어도 이전 응답을 다시 쓰지 않는다 (A18).
- **비밀 값 참조**: 값에 비밀 값 참조가 든 header 와 query 는 요청을 만들기 전에 뺀다 — 인증 탭의 API key 는 query 에도 놓인다 (A15). 게시 화면과 Preview 의 직접 요청 모두에 해당한다. 본문에 참조가 든 요청은 묶음에서 만들 수 없어 점검이 막는다. Builder 가 대신 실행하는 경로 (`dataActions.ts`) 는 지금처럼 비밀 값 저장소에서 풀어 보낸다. 두 경로는 투영에서 갈리고 실행기는 비밀 값을 모른다. 참조 자체는 공개 문서에 남는다 (§6.4) — 빼는 것은 요청이다.
- `executionMode: "server"` 는 지금처럼 오류다. 내보내기 전 점검이 먼저 막는다.

### 6.4 인증 값 — 공개 문서에 남기지 않는다

리뷰 c1 의 자리다. 묶음의 `project/parts/` 는 누구나 받는 파일이라 (HC5), endpoint 에 글자로 적힌 인증 값이 그대로 공개된다 (A14).

| 분류             | 알아보는 것                                                                                                                                                                                                                                                                                                                                                                                      | 붙여 넣을 때                             | 점검             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- | ---------------- |
| 인증 값          | 제품이 인증 항목으로 아는 이름의 header · query · 본문 key — 공개 값 검사 · 인증 탭 · AI 로 보내기 전 가리기 세 목록의 합집합이다 (A19 — `Authorization` · `Cookie` · `X-Api-Key` · `X-Auth-Token` · `api_key` · `token` · `access_token` · `password` 등). `Bearer ` · `Basic ` · `Token ` · `ApiKey ` · `Digest ` 로 시작하는 값과 JWT 모양의 값, 주소의 사용자 이름 · 비밀번호와 cURL 의 `-u` | 문서에 적지 않고 비밀 값 저장소로 옮긴다 | 막음             |
| 인증 값으로 보임 | 위 목록에 없지만 이름에 `token` · `secret` · `key` · `password` · `auth` · `session` · `signature` 가 든 header · query, 이름과 무관하게 긴 16 진수 (32 자 이상) 나 base64 (40 자 이상) 한 덩어리인 값                                                                                                                                                                                           | 옮길지 묻는다                            | 알림             |
| 그 밖의 글자 값  | 위에 걸리지 않는 header · query                                                                                                                                                                                                                                                                                                                                                                  | 그대로 적는다                            | 알림 (이름 목록) |

- **목록은 하나이고 좁아질 수 없다** (리뷰 Round 2 c1). 「막음」 의 이름 목록은 모듈 하나에 두고 붙여 넣기와 점검이 같이 쓴다 — `plaintextTokenGate.ts` 가 이미 그 자리다 (공개되는 값에 평문 인증 값이 실리는지 보는 검사인데 지금은 부르는 곳이 없다). 인증 탭이 API key 로 읽는 이름 (`detectAuthPreset`) 과 AI 로 보내기 전에 가리는 이름 (`redactEndpointAuth.ts`) 은 모두 이 목록 안에 있어야 하고, 상주 시험이 대조한다. 그래서 제품의 한 자리가 인증 항목으로 아는 값을 점검이 알림으로 흘리지 않는다 — header `X-Auth-Token` 과 query `token` 이 그 경우였다. 대소문자를 가리지 않는다.
- **글자 값만 본다.** 값에서 접두어 (`Bearer ` 류) 를 뗀 나머지가 비밀 값 참조 하나면 인증 값으로 보지 않는다. 템플릿이 풀리는 자리 (query) 에서 값이 템플릿 하나일 때도 같다. 글자와 참조가 섞인 값은 글자 값이다.
- **뺄 이름은 함께 뺀다.** 뜻이 넓은 이름 (query `key`) 은 인증 값이 아닌 평범한 값에도 걸린다 (R25). 빼려면 이 목록과 인증 탭 · 가리기에서 함께 뺀다 — Phase 0 이 정한다 (§2.4). 항목마다 「공개 값」 이라고 표시해 싣는 길은 두지 않는다.
- **넓은 이름 맞춤과 값의 모양만으로 본 것은 「알림」 이다.** 틀리게 걸리면 내보내기가 멈추기 때문이다.
- **들어올 때** (원인 쪽): cURL 이나 주소를 붙여 넣을 때 (`curlToEndpointDraft` · `commitUrl`) 인증 값은 문서에 적지 않는다. 값은 비밀 값 저장소에 넣고 문서에는 참조 (`{{secret.NAME}}`) 와 인증 설정을 남긴다 — 인증 탭이 지금 만드는 모양과 같다 (A15). 작성자에게 옮겼다고 알린다. 편집기에 손으로 적은 값이 걸리면 그 자리에서 옮기기를 권한다.
- **나갈 때** (점검): 공개 문서를 만든 뒤 그 문서에서 인증 값을 찾는다. 대상은 endpoint 의 header · query · 본문 · 경로와 API 서버의 주소이고, Phase 0 의 전수 목록으로 넓힌다 (§2.4). 본문이 JSON 이면 key 의 이름으로도 본다. 하나라도 있으면 「막음」 이다. 항목은 endpoint 와 필드 이름만 보이고 값은 보이지 않는다. 항목에서 비밀 값으로 옮길 수 있다.
- **참조는 남아도 된다** (리뷰 Round 2 h4). `{{secret.NAME}}` 과 인증 설정의 이름은 값이 아니다. 공개 문서 (`project/parts/`) 에 그대로 실린다 — 지금 게시 버튼이 보내는 문서도 같다 ([리뷰]). 묶음에는 비밀 값 저장소가 없으므로 그 항목은 요청에서 빠진다 (§6.3). 그래서 검사의 기준이 자리마다 다르다. **파일** 에서는 글자로 적힌 인증 값이 0 이고 참조는 있을 수 있다. **요청** 에서는 값도 참조도 0 이다 (§12).
- **Builder 의 저장소 경로와 가른다.** 비밀 값을 풀어 보내는 것은 Builder 가 대신 실행하는 경로뿐이다. 게시 런타임에는 비밀 값을 읽는 코드가 없고 투영이 그 항목을 뺀다.
- **프로젝트 파일**: 프로젝트 내보내기 (zip · JSON · 폴더) 는 작성자의 파일이라 이 점검의 대상이 아니다. 들어올 때 옮기므로 새로 붙여 넣은 값은 거기에도 남지 않는다. 이미 저장된 옛 값의 정리는 범위 밖이다 (§13).

### 6.5 Phase 3 실행 결과 (2026-12-31)

§6.1 ~ §6.4 대로 했다. 정하거나 다르게 한 것만 적는다. 문서 계약은 121 이다 (옛 문서는 변환 없이 거절한다). R4 의 확인: 사용자의 로컬 프로젝트는 하나이고 endpoint 는 0 이었으며, 열리지 않게 되는 것을 사용자가 받아들였다.

- **이름**: 항목은 `data:apiServer:<id>` · `ProjectEntry.apiServerIds`, key 는 `^[a-z0-9]+(-[a-z0-9]+)*$` 이고 프로젝트 안에서 하나다. `DataChange` 는 `define_api_server` · `delete_api_server` (사람 전용) 를 더했고, `define_endpoint` 의 `baseUrl` 은 `server` (key) 다.
- **주소에는 `{ }` 를 쓸 수 없다** — 템플릿과 비밀 값이 host 에 들어가지 않는다. 설정 파일도 같은 함수로 검사한다.
- **AI 가 서버의 origin 을 옮기면** 그 서버를 쓰는 endpoint 의 글자 인증 값을 참조로 바꾼다. endpoint 의 주소를 바꿀 때의 규칙과 같다 — 서버를 고치는 길로 돌아가지 못하게 한다. 사람이 옮길 때는 그대로 둔다.
- **업로드**: 비밀 값이 필요한 header 가 있으면 빼고 보내지 않고 지금처럼 `E_UNAUTHORIZED` 로 멈춘다 (upload-runtime m4). 투영이 뺀 이름을 `vaultEntries` 로 남겨 판정한다. 재개 기록의 주소가 범위 밖이면 엔진에 404 로 알려 새로 만들게 한다. 오류는 `E_OUTSIDE_SERVER` · `E_REDIRECTED` 다.
- **경로에 적힌 인증 값** (`?token=…`) 은 query 행으로 옮겨 참조로 둔다 — 경로에 남기면 게시 화면이 그 요청을 통째로 만들지 못한다.
- **개발 서버의 proxy** 도 redirect 를 따라가지 않고 3xx 를 그대로 넘긴다. Builder 의 Send 와 게시 화면이 같은 규칙이다.
- **코드 보기**: `src/state/apiServers.ts` (서버가 있는 프로젝트) 와 `endpoint({server: "<key>"})` 다. 생성 코드의 `fetch` 는 쿠키 동반 (`credentials`) 을 아직 적지 않는다.
- **닿지 않던 자리**: `useCollectionData` 의 Canvas proxy 분기 (`isCanvasContext`) 는 값을 주는 곳이 없어 지웠다. `loadApiData` (옛 `dataBinding.config`) 는 catalog 문서에서 만들어지지 않아 그대로 두었다.
- **함께 고친 버그**: Builder 의 Send 가 query 의 비밀 값 참조를 부호화한 뒤에 채워, 참조가 글자로 나가고 그 값의 origin 검사도 빠졌다.

- **판독 1 회 · 독립 확인 1 회의 수리**: 판독이 HIGH 4 · MEDIUM 2 를 찾았고 모두 고쳤다 — 본문의 비밀 값을 그 자리의 부호화 (form · JSON) 로 채운다, 상대 주소의 이름에 query 를 넣지 않는다, 서버를 묻는 동안의 편집을 지키고 이전 요청을 보내지 않는다, 경로로 적은 서버의 비밀 값은 페이지의 origin 에 묶는다, AI 붙여 넣기는 비밀 값을 먼저 저장한다. 독립 확인은 redirect 다섯 종류 · Undo · 새로고침 · Preview 의 따라오기를 봤고, 좁은 폭의 주소 줄과 거절된 값이 칸에 남는 것을 고쳤다.
- **남긴 것 (LOW)**: 개발 서버의 proxy 는 Builder origin 의 쿠키를 그대로 넘긴다 (전부터 — Send 의 쿠키는 스위치 확인의 근거가 되지 않는다). Preview 가 스스로 불러오는 API 는 주소를 바꾸면 Preview 만 새 행이고 Canvas 는 Send 뒤에 바뀐다. 「비밀 값으로 옮기기」 를 Undo 하면 글자 값이 문서로 돌아오고 알림이 다시 보인다.

**G3 판정**: `apps/builder/scripts/adr356-phase3-live.mjs` 43 항목 (빌드한 Builder + 손으로 만든 묶음 × Chromium · WebKit). 판정은 시험 서버 넷의 수신 기록이다.

| 조건                                      | 근거                                                                                                                                              |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 주소를 읽는 자리가 모두 API 서버를 거친다 | `EndpointEntry` · store 의 `ApiEndpoint` · 초안에서 `baseUrl` 을 지우고 타입 오류 0. 목록 A 의 ★ 자리는 손으로 확인했다                           |
| 설정 파일로 주소와 쿠키가 바뀐다          | `config.json` 만 바꿔 두 번째 서버로 간다 (첫 서버 0). 조회 · 제출 · 업로드의 쿠키가 설정대로다. `cache-control: max-age=3600` 이어도 새로 읽는다 |
| 비밀 값 참조와 가짜 인증 값이 없다        | 붙여 넣은 `X-Auth-Token` · `-u` · `Bearer` · 본문 `password` · 주소의 `token` 이 문서에 없다. 게시 화면의 요청에 `secret` · `api_key` 글자가 없다 |
| 범위 밖의 다음 페이지 · redirect · 업로드 | 두 번째 서버가 받은 요청 0 (다음 페이지 · 302 · 만들기 302 · 조각 307 · 범위 밖 `Location`)                                                       |
| 맨 위 경로 · 하위 경로 · 절대 주소        | `adr356ApiServers.test.ts` · `apiServerAddress.test.ts`, 묶음에서 `/erp` 와 절대 주소                                                             |
| 설정이 틀리면 사유 화면                   | 없음 · JSON 아님 · 빠진 서버 · 틀린 주소 — API 요청 0, 파일 고르기 없음                                                                           |

## 7. 내보내기 전 점검

| 항목                                                           | 등급 | 보이는 것                                                            |
| -------------------------------------------------------------- | ---- | -------------------------------------------------------------------- |
| `executionMode: "server"` 인 endpoint                          | 막음 | endpoint 이름. 묶음에서 실행되지 않는다                              |
| 참조는 있는데 바이트가 없는 자산 (서체의 `asset:` 참조 포함)   | 막음 | 자산을 쓰는 요소                                                     |
| 문서 검증 실패                                                 | 막음 | 지금 게시 버튼과 같은 사유                                           |
| 글자로 적힌 인증 값 (§6.4 의 첫 줄 — 인증 탭이 아는 이름 포함) | 막음 | endpoint 와 필드 이름. 값은 보이지 않는다. 비밀 값으로 옮기면 풀린다 |
| 본문에 비밀 값 참조가 든 endpoint                              | 막음 | endpoint 이름. 묶음에서 요청을 만들 수 없다                          |
| 형식이 틀린 API 서버 주소 (§6.2)                               | 막음 | API 서버 이름과 사유                                                 |
| 인증 값으로 보이는 header · query (§6.4 의 둘째 줄)            | 알림 | endpoint 와 필드 이름. 묶음에 글자 그대로 실린다                     |
| 그 밖에 글자 그대로 실리는 header · query                      | 알림 | 이름 목록                                                            |
| 비밀 값을 쓰는 header · query · 인증 설정                      | 알림 | endpoint 이름. 묶음의 요청에서 빠진다                                |
| API 서버 목록                                                  | 알림 | key · 만드는 동안의 주소 · 쿠키 동반. 고객이 고칠 값이다             |
| 다른 origin 으로 올리는 파일 업로드                            | 알림 | 쿠키 동반이 「같은 origin 만」 이면 쿠키가 가지 않는다               |
| 없어진 서체 (Adobe Clean Spectrum) 를 고른 요소                | 알림 | 요소. 기본 서체로 그려진다                                           |
| 작성자가 적은 외부 주소 (이미지 · 차트 파일 · favicon)         | 알림 | 주소와 쓰는 요소. 막지 않는다 (사용자 결정 4)                        |
| 올린 서체                                                      | 알림 | face 수. 라이선스의 책임                                             |
| 외부 주소의 서체 (`source.type` 무관 · `data:` 제외)           | 알림 | face 와 주소. 묶음에 실리지 않는다                                   |
| 대상이 없는 규칙                                               | 알림 | 지금 게시 버튼의 경고 그대로 (`catalogUnsetTargetRuleCount`)         |
| 옛 표본 주소를 쓰는 바인딩                                     | 알림 | F11 이 게시 런타임에서 닿는 경우에만                                 |

- 점검은 읽기만 한다. 문서를 고치지 않는다. 읽는 것은 내보내려고 만든 공개 문서다 — 편집 중인 문서가 아니다.
- 「막음」 이 하나라도 있으면 내보내기 버튼이 눌리지 않는다. 항목을 누르면 그 요소나 endpoint 로 간다.
- 점검의 결과는 내보낸 묶음의 `bundle.json` 에 수로만 남긴다. 이름과 값은 적지 않는다.

## 8. 내보내기 동작

1. 내용을 모은다 — 게시 버튼과 같은 가공 (V10) 에 서체 목록 가리기 (결정 4 — 쓰는 face 만 · 묶음에 실린 자산만) 를 더한다.
2. 점검한다 (§7). 점검은 1 에서 만든 공개 문서를 읽는다.
3. `runtime.json` 을 읽고 런타임 파일을 받는다. 받은 바이트의 sha256 을 목록과 대조한다. 이 대조는 여기서 끝난다 — 뒤 단계가 진입 문서를 고치기 전이다 (리뷰 h8).
4. 프로젝트를 v2 세대로 만든다 (`designSystem` · `icons` part 포함).
5. 진입 문서에 제목 · 언어 · 설명 · favicon 과 「묶음」 표시를 써 넣는다.
6. `config.json` · `config.example.json` · `licenses/` · `README.txt` 를 만든다.
7. 가공을 마친 파일로 `bundle.json` 을 만든다 (§9).
8. zip 으로 내려받거나 고른 폴더에 쓴다.

- **메뉴**: 파일 메뉴의 「프로젝트 내보내기」 옆에 「납품 묶음 내보내기」 를 둔다. 명령으로 등록해 단축키 표와 agent 가 같은 명령을 부른다. 파일을 쓰는 동작이라 agent 호출은 확인을 거친다.
- **형태**: zip 이 기본이다. 폴더에 쓰기는 지원하는 브라우저에서만 보인다 (HC9).
- **결과**: 파일 수, 전체 크기, 서체별 크기, API 서버 목록을 보인다.
- **같은 입력이면 같은 바이트**: `bundle.json` 의 내보낸 시각을 뺀 나머지가 같다. 갱신 납품에서 바뀐 파일만 옮길 수 있다.

### 같은 폴더에 다시 쓰기

리뷰 h7 의 자리다. 경로만 보고 주인을 가리면 고객이 바꾼 파일을 덮어쓰거나 지운다. 주인은 내용으로 가린다.

- **쓰기 전에 판정한다.** 폴더를 먼저 읽고, 아래에서 하나라도 걸리면 아무것도 쓰지 않고 목록을 보인다.
- **이전 기록**: 폴더에 `bundle.json` 이 있으면 형식과 프로젝트 id 를 본다. 다른 프로젝트의 묶음이면 충돌이다. 묶음이 쓴 것으로 아는 파일은 그 기록의 `files` 와 `pending` (아래) 에 적힌 경로와 해시다.
- **주인**: 폴더의 파일이 (가) 이전 기록의 `files` 나 `pending` 에 그 경로로 적힌 해시와 같거나 (나) 이번에 쓸 내용과 같으면 묶음의 것이다. 둘 다 아니면 고객이 바꾸거나 둔 파일이다.
- **충돌**: 이번에 쓸 경로에 묶음의 것이 아닌 파일이 있으면 충돌이다. 이전 기록에 있고 이번 목록에 없는 경로는 묶음의 것일 때만 지우고, 고객이 바꿨으면 충돌이다. 이전 기록에도 이번 목록에도 없는 파일은 건드리지 않는다.
- **환경 설정**은 폴더를 갱신하기 전에 Publish 와 같은 함수로 검사한다. 기존 `config.json` 이 비었거나 형식이 잘못되면 파일을 쓰기 전에 멈춘다. 문서의 API 서버 key 가운데 유효한 설정 파일에 없는 것은 결과에서 알린다. 빠진 key 를 채워야 화면이 열린다 (사용자 결정 5).
- **설정 최초 생성**은 파일이 없을 때만 시작한다. 먼저 `bundle.json` 에 `pendingConfig: true` 를 적고 `config.json` 을 만든 뒤 내용을 대조하면 즉시 표시를 지운다. 같은 프로젝트의 이 표시가 남아 있을 때만 생성 중단으로 생긴 빈 파일을 채운다. 그 사이 고객이 설정을 채웠으면 보존한다. 완성된 기록과 ZIP 에는 이 표시가 없다.
- **기록을 먼저 쓴다** (리뷰 Round 2 h3). 판정을 지나면 가장 먼저 새 `bundle.json` 을 쓴다. `files` 는 이번 판이다. `pending` 은 폴더에 지금 있는 묶음의 파일 가운데 이번 판과 경로나 내용이 다른 것의 경로와 지금의 해시다 — 지울 파일과 바꿀 파일이다. 새 기록을 `pending` 없이 먼저 확정하고 지우면, 지우기가 실패한 다음 시도에서 그 파일이 이전 · 이번 목록 어디에도 없어 고객의 파일로 남는다.
- **순서**: 기록 (`pending` 포함), 내용 해시 이름의 파일, 이름이 고정된 파일, 지우기, 끝으로 `pending` 을 뺀 기록이다. 중간에 실패하면 내보내기는 실패로 끝나고 어디까지 했는지 보인다. 기록에 `pending` 이 남으므로 다음 시도는 앞 시도가 쓴 파일과 아직 치우지 못한 파일을 묶음의 것으로 알아보고 이어서 치운다 — 그 사이에 문서가 바뀌어 쓸 내용이 달라졌어도 같다. 지우기 전에 해시를 다시 본다. 그 사이 고객이 바꿨으면 충돌이다.
- **지우기 실패는 실패다.** 묶음을 쓰는 대상은 지우기 오류를 삼키지 않는다. `fsaDirectoryTarget` 의 `remove` 는 오류를 삼키므로 (프로젝트 폴더 연결용 — V16) 그대로 쓰지 않는다.
- **묶음 쓰기는 따로 둔다.** 프로젝트 폴더에 쓰는 `writeV2Directory` 는 이미 있는 경로를 내용을 보지 않고 건너뛰고, 이름 모양이 맞는 파일을 정리한다 (`packages/shared/src/assets/formatV2.ts:430-482`). 연결한 프로젝트 폴더에 맞춘 동작이다. 묶음의 `project/` 도 위의 판정을 거쳐 쓴다.
- **강제로 덮어쓰는 길은 두지 않는다.** 충돌이면 zip 으로 받아 손으로 옮긴다.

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

| 파일                                                                   | 이름      | 캐시                                                        |
| ---------------------------------------------------------------------- | --------- | ----------------------------------------------------------- |
| `index.html` · `config.json` · `bundle.json` · `project/manifest.json` | 고정      | 런타임이 캐시 없이 읽는다. 설치 안내에 서버의 헤더를 적는다 |
| `assets/**` · `project/parts/**` · `project/assets/**`                 | 내용 해시 | 길게 캐시해도 된다                                          |

런타임은 `bundle.json` 을 읽지 않는다. 사람과 도구가 확인하는 기록이다.

- **`files` 는 가공을 마친 뒤의 파일이다** (리뷰 h8). 고쳐 쓴 `index.html` 은 고친 뒤의 해시로 들어간다. `config.example.json` 도 들어간다 — 내보낼 때의 값을 담은 바뀌지 않는 파일이다.
- **넣지 않는 것**: `bundle.json` 자신, `config.json` (고객이 고치는 파일), 묶음이 쓰지 않은 파일이다.
- **`pending`** (리뷰 Round 2 h3): 폴더에 다시 쓰는 동안에만 있는 목록이다 — 이전 판이 쓴 파일 가운데 아직 치우지 못한 것의 경로와 해시다 (§8). 끝난 묶음의 기록과 zip 의 기록에는 없다. 이 목록이 남아 있으면 내보내기가 끝나지 않은 폴더다.
- **온전함은 둘로 확인한다.** `files` 의 파일은 해시로 본다. `config.json` 은 형식으로 본다 — 런타임이 열 때 검사하고 (§6.2), 사람은 `config.example.json` 의 key 와 견준다.
- **`runtime.json`** 은 Builder 배포물의 `publish/` 에만 있다. Builder 가 내보낼 때 캐시 없이 읽는다.

### Phase 4 실행 결과 (2026-12-31)

§3 · §7 ~ §10 대로 했다. 정하거나 다르게 한 것만 적는다. 문서 계약은 그대로 121 이다.

**자리** — `apps/builder/src/lib/delivery/` (점검 · 런타임 읽기 · 묶음 · 기록 · zip · 폴더 · 안내), `apps/builder/src/builder/main/` 의 `publishedContent.ts` (게시 버튼과 묶음이 같이 쓰는 가공) · `deliveryBundle.ts` · `DeliveryBundleDialog.tsx`, `apps/builder/vite.publishLicenses.ts`, 게시 런타임의 `projectParts.ts`.

- **명령의 자리**: §8 은 「명령으로 등록해 단축키 표와 agent 가 같은 명령을 부른다」 고 했다. 단축키 표에는 넣지 않았다 — 그 표의 게이트가 키를 요구하고, agent 가 부를 수 있는 단축키 명령을 40 개로 묶고, 바깥으로 내보내는 명령을 agent 에게 막는다. 게이트를 풀지 않고 파일 메뉴의 동작 (`exportDelivery`) 과, `designSystem.import` 처럼 자기 표를 가진 agent 명령 (`delivery.export`) 으로 나눴다. 둘은 같은 함수를 부른다. agent 는 확인을 받은 뒤 zip 만 낸다 — 폴더 고르기는 사람이 누른 직후에만 브라우저가 연다.
- **열어 둔 페이지는 싣지 않는다**: 게시 버튼은 작성자가 보던 페이지를 연다. 묶음에 그대로 실으면 고객의 첫 화면이 작성자가 보던 페이지가 되고 같은 문서의 바이트도 달라진다. 묶음은 Home 에서 열린다.
- **같은 입력 · 같은 바이트**: v2 manifest 의 저장 시각을 고정하고 revision 은 문서의 것을 쓴다. 다른 것은 `bundle.json` 의 내보낸 시각뿐이다.
- **자산의 원래 파일 이름은 싣지 않는다** — 작성자 컴퓨터의 이름이다.
- **점검의 범위는 목록 B 까지다**: §7 의 표에 없던 규칙의 API 호출 본문 (toast 의 버튼에 든 것 포함) 과 `serverConfig` 는 「막음」, 변수의 기본값 · 묶음이 집행하지 않는 사이트 설정 (접근 제한 · 주소 넘기기) · 표에 적힌 이미지 주소는 「알림」 이다. 경로에 비밀 값 참조가 든 API 도 요청을 만들 수 없어 막는다. 외부 주소는 host 와 경로만 보인다.
- **favicon 이 없는 사이트**는 빈 아이콘을 적는다 — 브라우저가 폴더 밖의 `/favicon.ico` 를 묻지 않는다.
- **자산을 주소로 가리키는 것** (결정 5) 은 v2 폴더 전부에 해당한다. manifest 에 없는 자산을 가리키는 문서는 지금처럼 열리지 않는다. 받은 바이트의 해시는 런타임이 보지 않는다 — 묶음 기록이 맡는다.
- **부팅 모듈의 힌트**가 manifest 의 part 를 따라간다. 앱은 같은 요청을 이어 읽는다 (part 마다 한 번).
- **저장소의 키** (R11): 묶음에서는 키 끝에 폴더의 경로가 붙는다. Builder 의 게시 버튼으로 연 화면은 그대로다.
- **폴더 대상**: `NotFoundError` 만 「없음」 이다. 읽지 못한 파일은 고객의 파일로 보고 멈춘다. 쓴 파일은 다시 읽어 해시를 본다.
- **개발 서버**에는 빌드한 런타임이 없어 내보내기가 사유를 보이고 멈춘다.
- **`turbo.json`** 의 빌드 입력에 진입 HTML · `publish/` · `public/` 을 더했다 (§4 의 「남긴 것」).

**G4 판정**: `apps/builder/scripts/adr356-phase4-live.mjs` 42 항목 (빌드한 Builder 의 메뉴에서 내보내고, 푼 zip 을 `/` 와 `/a/b/` 에 올려 Chromium · WebKit 으로 연다). 해시는 `shasum`, 요청은 브라우저와 시험 서버의 기록이다. 폴더는 OPFS 핸들이다 — 운영 체제의 폴더 고르기 창은 자동화가 열 수 없어 그 창만 대신했다.

| 조건                                              | 근거                                                                                                                                                                                                                            |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 기록의 파일이 해시와 같다 · zip 과 빈 폴더가 같다 | 두 결과의 파일마다 `shasum` 대조. 기록 자신과 `config.json` 은 목록에 없다                                                                                                                                                      |
| 갱신                                              | 고친 `config.json` 과 고객이 둔 파일이 그대로고 나머지는 새 기록과 같다. 이전 판에만 있던 파일이 없다                                                                                                                           |
| 쓰기 전에 멈춘다                                  | 고친 파일 · 다른 프로젝트 · 읽을 수 없는 기록 · 이미 다른 파일이 있는 경로 — 폴더가 그대로다                                                                                                                                    |
| 지우기 · 쓰기 실패 뒤의 재시도                    | 지우기를 한 번 실패시키고 문서를 바꿔 다시 내보내면 남는 파일이 없다. 새 폴더에 기록 · `config.json` · 런타임 파일을 쓰다 멈춘 뒤에도 다음 내보내기가 끝낸다. 단위 시험은 모든 쓰기 단계에서 멈춰 본다 (`bundleFolder.test.ts`) |
| 점검의 항목마다 반례                              | `bundleChecks.test.ts`. 화면에서는 손으로 적은 `X-Auth-Token` · `token` 이 막히고 값이 보이지 않는다                                                                                                                            |
| 가짜 인증 값 0 · 참조만 남는다                    | 묶음의 모든 파일에 `MOCK-` 이 없다. 시험 API 가 받은 요청에는 값도 참조도 없다                                                                                                                                                  |
| 묶음 밖 주소의 서체                               | 파일 · 선언 · 요청이 모두 0 이고 알림에 있다                                                                                                                                                                                    |

**판독 1 회의 수리** (HIGH 2 · MEDIUM 5, 모두 고쳤다)

- 브라우저는 내용을 쓰기 전에 빈 파일을 만든다. 초기 구현은 이때 중단된 쓰기를 복구하려고 빈 `config.json` 을 모두 없는 것으로 봤다. 구현 검수 Round 3 h2 에서 기존 고객 설정까지 개발 주소로 바뀌는 경우를 확인해 §8 의 최초 생성 규칙으로 바꿨다.
- 런타임 파일 하나가 실패한 뒤 늦게 끝난 다른 요청의 진행 알림이 대화상자를 「진행 중」 으로 되돌려 닫을 수 없게 했다.
- 본문 전체가 인증 값인 API 를 놓쳤다. 표에 적힌 틀린 이미지 주소가 점검을 멈췄다. 이름이 고정된 라이선스 파일을 캐시에서 읽었다. 올린 서체의 원래 파일 이름이 실렸다.
- **본문의 `key`** 는 「막음」 에서 「알림」 으로 낮췄다. 목록 C 는 자리를 가리지 않는다고 했지만 `key` 를 인증 항목으로 아는 자리 (인증 탭 · 가리기) 는 query 뿐이다. 본문에서는 정렬 · 필터의 흔한 이름이라 `{"sort":{"key":"name"}}` 이 내보내기를 막았고, 비밀 값으로 옮겨도 「본문의 비밀 값」 으로 다시 막혔다. query 의 `key` 와 토큰 모양의 값은 그대로 막는다. cURL 을 붙여 넣을 때도 같다.

**독립 확인** (구현자와 다른 에이전트, 여섯 기준 모두 통과): 화면에서 만든 문서의 zip 이 하위 경로에서 Builder 의 Preview 와 픽셀까지 같다 (Chromium 차이 0 · WebKit 은 위치 차이 0.5 px 이하). 화면의 「비밀 값으로 옮기기」 로 막힘이 풀리고, `config.json` 만 바꾸면 다른 서버로 가고 지우면 사유 화면이다. 키보드 · 폭 900 · 한국어와 영어 · 기존 Preview 와 프로젝트 내보내기 · 가져오기도 봤다. 막힌 항목의 색과 간격, 폴더 결과와 충돌의 문구, 글꼴 이름은 그 지적으로 고쳤다. 운영 체제의 폴더 고르기 창과 화면 낭독기는 보지 않았다.

**남긴 것 (LOW)**: 경로 조각에 이름 없이 든 토큰 (`/x/eyJ…`) 은 점검이 알아보지 못한다. 앱이 부팅 모듈보다 먼저 part 를 읽으면 같은 part 를 두 번 요청할 수 있다.

## 10. 설치 안내 (`README.txt`)

고객의 서버 담당자가 읽는다. 한국어와 영어로 싣는다.

- 폴더를 웹서버의 어느 경로에든 올린다. 파일을 직접 여는 방식은 되지 않는다. HTTPS 가 아니어도 열린다 (사용자 결정 6).
- `config.json` 에서 API 서버의 주소를 고친다. 주소는 `http(s)://…` 이거나 `/` 로 시작하는 경로다. 비밀 값은 적지 않는다.
- 요청은 적은 주소 아래로만 나간다. API 가 redirect 하면 오류가 되므로 최종 주소를 적는다. API 가 다음 페이지를 절대 주소로 주면 그 주소가 여기 적은 주소 아래여야 한다 — 역방향 프록시 뒤라면 API 가 바깥 주소를 쓰게 한다. 파일 업로드도 같다 — 업로드 서버가 redirect 하거나 다음 주소 (`Location`) 를 안쪽 주소로 주면 오류가 된다.
- 화면과 API 의 주소가 다르면 API 서버가 교차 출처와 자격 증명을 허용해야 한다. 같은 주소로 두는 편이 단순하다 (역방향 프록시).
- HTTP 주소에서는 브라우저가 다른 사이트로 가는 쿠키를 싣지 않는다 (`SameSite=None` 은 HTTPS 가 필요하다). 이때는 화면과 API 를 같은 주소로 둔다. 화면이 HTTPS 면 API 도 HTTPS 여야 한다.
- 캐시: §9 의 표.
- 갱신: 새 묶음을 덮어쓰되 `config.json` 은 남긴다. `config.example.json` 에 새 key 가 있으면 옮긴다. 묶음의 파일을 고쳐 뒀으면 같은 폴더에 다시 내보내기가 멈춘다.
- `bundle.json` 의 해시로 파일이 온전한지 본다. `bundle.json` 자신과 `config.json` 은 목록에 없다. `bundle.json` 에 `pending` 또는 `pendingConfig` 가 있으면 내보내기가 끝나지 않은 폴더이므로 다시 내보낸다.
- 서체: `licenses/` 에는 제품이 실은 서체와 오픈소스의 문서가 있다. 만든 쪽이 올린 서체가 있으면 그 라이선스는 만든 쪽의 책임이다.
- 권장 보안 헤더의 예 (Content-Security-Policy — 자기 origin 과 API 주소만 허용). 강제하지 않는다.
- 지원 브라우저: Chrome · Safari.

## 11. 단계

실행 순서는 0 → 5 다. 1 과 3 은 서로 독립이라 순서를 바꿀 수 있다. 2 는 4 의 선행이다.

| Phase | 내용                                                                                                                                                                                                                                                                                                                                                                                               | Gate |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 0     | **실행함 (2026-12-31 — §2.5)** §2.4 의 확인과 실측. 요청 목록 기준선. 상대 경로 시험 빌드. 라이선스 표. endpoint 주소의 읽기 · 쓰기 전수. 인증 값이 들어갈 수 있는 필드 · HTTPS 에서만 있는 기능 · host 글자의 전수. G5 의 측정 조건. 인증 이름 목록의 확정. `fetch` 업로드의 메모리와 진행률. 제품 코드 변경 0 (상주 시험은 추가한다)                                                             | G0   |
| 1     | **실행함 (2026-12-30 — §5)** 서체 — Google 주입 삭제, Inter 로컬, 코드 서체 파일 (Monoplex KR — 2026-12-30 반영함), Pretendard 를 한 원본으로 (정적 CSS 삭제), Adobe 서버 전용 서체의 제거, 언어별 서체 경로 (ja · zh) 의 삭제, 옛 표본 주소 분기 정리, 서체 목록을 주소로 가리는 함수. host 기준선에서 요청 host 빼기와 HTML · CSS 의 외부 자원 검사. Canvas · Preview · Publish 의 대조          | G1   |
| 2     | **실행함 (2026-12-31 — §4)** 게시 런타임 — 출력 폴더, 상대 경로, 정의 자료와 프로젝트의 주소, `runtime.json`, 「묶음」 표시와 프로젝트 고정, 해시 · id 의 대체 경로. 폴더를 보는 검사 (pre-push · 빌드 계약 시험 · 산출물 수집기 · 배포의 진입 파일 검사) 를 같은 변경에서 옮긴다. Builder 의 게시 버튼 확인                                                                                       | G2   |
| 3     | **실행함 (2026-12-31 — §6.5)** API 서버와 환경 설정 — 문서 스키마 · 명령 · `DataChange` · 패널 · 스키마 가져오기 · 투영 · 주소를 잇는 함수와 범위 검사 · 다음 페이지와 redirect · 업로드의 전송 (`fetch` · 보내기 전 범위 검사) · `credentials` (조회 · 저장 · 업로드) · 캐시의 키와 응답 지문 · 비밀 값 참조의 제외 · 인증 이름 목록 하나와 대조 시험 · 붙여 넣은 인증 값 옮기기 · 설정 파일 읽기 | G3   |
| 4     | **실행함 (2026-12-31 — §9)** 내보내기 — 점검 (인증 값 포함), 내용 모으기, v2 쓰기, 진입 문서, 묶음 기록, 라이선스 · 안내 문서, zip · 폴더, 폴더 갱신의 충돌 판정과 치울 목록 (`pending`), 메뉴와 명령, 자산을 주소로 가리키기 (결정 5)                                                                                                                                                             | G4   |
| 5     | **실행함 (2026-12-31 — §12)** 끝에서 끝 — 인터넷을 끊은 두 브라우저, 하위 경로, 일반 HTTP 주소, 환경 전환, 갱신 납품, Preview 와의 대조, 첫 화면 시간. 변경 기록과 문서                                                                                                                                                                                                                            | G5   |

추정: 신규 소스 약 28 · 변경 소스 약 52 · 시험 약 40 파일이다. 리뷰 Round 1 을 반영하며 늘려 잡았다 (주소 함수 · 인증 값 목록 · 폴더 갱신 판정 · 대체 경로와 그 시험) — 세지 않은 어림이다. Round 2 로 업로드 전송과 인증 이름 대조가 더해졌지만 수는 고치지 않았다. Phase 0 이 다시 센다. 1.5 배를 넘으면 Phase 0 의 목록을 보강한다 (새 ADR 로 나누는 사유가 아니다).

## 12. 검증

### 측정 조건

| 질문        | 이 ADR 의 답                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 대상의 출처 | 시험 문서는 만든 것이다 (모든 type · 올린 서체 · 큰 이미지 · 문서 언어 ko · en 과 불리한 경우의 ja · zh). 요청의 **유무** 만 판정한다. 크기와 시간은 G5 의 첫 화면 하나만 재고, 그 값은 이 문서와 G0 이 정한 조건에 한한다고 적는다                                                                                                                                                                                                                                                                                                                                                                                                                |
| 불리한 경우 | 깊이가 다른 하위 경로, WebKit, ja · zh 문서 (서체를 싣지 않는 언어 — 요청이 나가지 않는지만 본다), Code 가 있는 문서, 설정 파일이 없는 묶음, 캐시에 옛 설정이 남은 상태, 교차 출처 API 와 쿠키, 같은 폴더에 다시 내보내기. 리뷰 Round 1 로 더한 것: 외부 주소를 준 `?project=`, 범위 밖의 다음 페이지와 redirect 를 주는 시험 서버, type 과 주소가 어긋난 서체, 가짜 인증 값을 붙여 넣은 문서, 고객이 파일을 바꿔 둔 폴더, `localhost` 가 아닌 HTTP 주소, 경계 폭의 굵은 글자. 리뷰 Round 2 로 더한 것: 인증 탭이 아는 이름의 가짜 값 (`X-Auth-Token` · `token`), redirect 와 범위 밖 `Location` 을 주는 업로드 서버, 지우기가 한 번 실패하는 폴더 |
| 대조군      | Phase 0 의 요청 목록 (변경 전). 같은 문서 · 같은 브라우저 · 같은 서버로 변경 뒤를 잰다                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 소비 경로   | 묶음을 실제 정적 서버에 올려 연다. 내보내기 함수의 반환값만 보지 않는다. API 는 시험 서버가 받은 요청 (주소 · 쿠키 · header) 으로 확인한다. 서체는 Canvas · Preview 에 더해 실제 Publish 로 본다                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| oracle      | 브라우저의 네트워크 기록과 시험 서버의 수신 기록이다. 파일의 해시는 제품 밖의 도구 (`shasum`) 로 낸다. 가짜 인증 값은 묶음의 파일과 시험 서버 기록을 글자로 검색한다. 제품 코드가 만든 목록 (`runtime.json` · `bundle.json`) 을 판정 기준으로 쓰지 않는다 — 그것들은 실제 파일과 대조되는 쪽이다                                                                                                                                                                                                                                                                                                                                                   |

### 반례 목록 (Gate 가 요구하는 것)

- **외부 요청**: 인터넷을 막은 상태에서 묶음 origin 과 시험 API 밖의 요청 0. 막힌 요청이 하나라도 기록되면 실패다.
- **정적 검사**: 빌드가 낸 HTML 과 CSS 가 가리키는 외부 자원 0. JS 의 host 글자는 검토한 목록 안이고, 목록의 글자마다 요청을 만들지 않는 사유가 적혀 있다.
- **경로**: `/` 와 `/a/b/` 두 자리에서 모든 type 의 문서가 열리고 404 가 0 이다.
- **프로젝트 고정**: `?project=https://<시험 밖의 host>/manifest.json` 을 붙여 묶음을 연다. 브라우저의 요청 기록을 첫 요청부터 본다 — 그 host 로 간 요청 0 이고 화면은 묶음의 프로젝트다. `config.json` 을 지운 묶음에 같은 query 를 붙이면 사유 화면이고 파일 놓기 화면이 아니다.
- **주소**: API 서버 주소가 `/` · `/api` · `/api/` · `https://<시험 서버>/v1` 일 때 `path` `/records` 의 요청 주소가 각각 `/records` · `/api/records` · `/api/records` · `…/v1/records` 다. `path` 가 `..` 으로 앞부분을 벗어나면 요청이 나가지 않는다.
- **다음 페이지 · redirect**: 시험 서버가 두 번째 서버의 절대 주소를 다음 페이지로 준다 — 두 번째 서버는 요청을 받지 않고 화면은 오류를 보인다. 시험 서버가 302 를 준다 — 목적지는 요청을 받지 않는다.
- **업로드**: 시험 서버가 만들기 (POST) 에 302 를, 조각 올리기 (PATCH) 에 307 을 준다 — 두 번째 서버가 받은 요청과 바이트가 0 이고 화면은 실패를 보인다. 만들기의 응답이 두 번째 서버의 주소를 `Location` 으로 준다 — 다음 요청이 나가지 않는다. Chromium 과 WebKit 에서 보고, 수신은 두 번째 서버의 기록으로 확인한다.
- **환경 전환**: `config.json` 의 주소만 바꿔 두 번째 시험 서버가 요청을 받는다. 첫 번째 서버는 받지 않는다. 두 번째 페이지도 두 번째 서버로 간다.
- **쿠키**: 조회 · 저장 · 업로드 각각 — `same-origin` 이면 다른 origin 의 서버에 쿠키가 없고 `include` 면 있다. 쿠키 동반만 바꾼 설정으로 다시 열면 이전 응답을 쓰지 않고 새로 요청한다.
- **인증 값**: `Authorization: Bearer MOCK-…` · `?api_key=MOCK-…` · `-u user:MOCK-…` · `X-Auth-Token: MOCK-…` · `?token=MOCK-…` 가 든 cURL 을 붙여 넣는다 — 문서 JSON 에 `MOCK-` 이 없다. 같은 값을 손으로 적어 넣은 문서는 값마다 내보내기가 막힌다. 비밀 값으로 옮긴 뒤 내보낸다 — 묶음의 모든 파일에 `MOCK-` 이 없고 (참조 `{{secret.` 은 문서 part 에 남는다), 시험 서버가 받은 요청 (주소 · header · 본문) 에는 `MOCK-` 도 `{{secret.` 도 없다. 인증 탭으로 만든 Bearer 참조만 든 문서는 막히지 않고 내보내진다.
- **인증 이름의 대조**: 인증 탭이 API key 로 읽는 이름과 AI 로 보내기 전에 가리는 이름이 모두 「막음」 의 목록 안에 있다 (상주 시험). 목록에서 그 이름 하나를 빼면 이 시험이 실패한다.
- **갱신**: 고친 `config.json` 이 다시 내보낸 뒤에도 같다. 없어진 파일은 지워지고 고객이 둔 파일은 남는다. 묶음 파일을 바꿔 둔 폴더, 새 경로에 다른 파일이 있는 폴더, 다른 프로젝트의 묶음 폴더는 쓰기 전에 멈추고 폴더가 그대로다. 지우기가 실패하는 대상은 실패로 끝난다. 지우기를 한 번 실패시킨 뒤 다시 내보낸다 — 성공하고, 이전 판에만 있던 파일이 폴더에 없으며 기록에 `pending` 이 없다. 실패와 재시도 사이에 문서를 바꿔도 같다.
- **온전함**: 새 묶음의 `bundle.json` 에 적힌 파일이 모두 해시와 같다. 한 번의 내보내기가 낸 zip 과 빈 폴더의 내용이 같다. 갱신한 폴더는 `config.json` 을 빼고 새 기록과 같다.
- **서체 대칭**: Canvas · Preview · Publish 가 서체마다 한 원본을 읽는다. 한국어 · 영어의 굵은 글자를 경계 폭 상자 (리뷰의 229 px 경우 포함) 에 넣어 셋의 줄 수가 같다. Chromium 과 WebKit 이 쓴 face 를 적는다. 글자 폭은 `cross-check` 기준 안이다. 대상은 한국어 · 영어 글자다 (R15).
- **서체의 주소**: type 은 자산이고 주소는 외부인 face — 묶음의 서체 목록에 없고 알림에 있으며 그 주소로 가는 요청이 없다.
- **HTTP 주소**: `localhost` · `127.0.0.1` 이 아닌 HTTP 주소에서 묶음이 열리고, 새 행을 만드는 편집 (id 생성) 이 된다.
- **기존 게이트**: 깨끗한 빌드에서 `pnpm test:publish-scope` 와 배포의 진입 파일 검사가 통과한다.
- **Preview 와 묶음**: 같은 문서와 같은 시험 API 로 두 화면의 표 · 차트 · 폼이 같은 값을 보인다 (R14).

### 완료 전

- 동작이 바뀌므로 다른 에이전트 (`evaluator`) 가 Builder 에서 내보내고 묶음을 여는 것까지 따로 확인한다.
- 사용자에게 보이는 변경이라 변경 기록 조각을 쓴다.

### Phase 5 실행 결과 (2026-12-31)

제품 코드는 바꾸지 않았다. 확인에 쓴 묶음은 모두 빌드한 Builder 의 파일 메뉴로 내보낸 것이다. 판정은 브라우저의 요청 기록과 시험 서버의 수신 기록이다.

| 조건                                                  | 근거                                                                                                                                                                                                                                               |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 인터넷을 끊은 두 브라우저 · 밖으로 나가려 한 요청 0   | `adr356-phase5-live.mjs` 27 항목. Chromium 은 이름 풀기를 막고 (`example.com` 에 닿지 않는 것을 먼저 본다) WebKit 은 그 밖의 요청을 끊었다. 표본 다섯 (모든 type), 언어를 ja · zh 로 둔 둘, API 문서 하나를 외부 주소의 `?project=` 를 붙여 열었다 |
| 범위 밖의 다음 페이지 · redirect · 업로드 · 환경 전환 | `adr356-phase3-live.mjs` 45 항목 — 손으로 만들던 묶음을 메뉴로 내보낸 것으로 바꾸고, 주소를 바꾼 뒤의 두 번째 페이지를 더했다                                                                                                                      |
| 일반 HTTP 주소                                        | LAN 주소에서 전체 팔레트와 API 문서가 열리고 Gantt 의 「Add task」 가 새 행을 만든다                                                                                                                                                               |
| Preview 와 묶음 (R14)                                 | 같은 폭에서 표 · 차트 · 폼의 요소 100 개의 글자와 값이 같다. 자리 차이는 Chromium 0 · WebKit 0.34 px 이하다. WebKit 의 비교에서 날짜 머리글의 순서 (「27 Sun」 과 「Sun 27」) 는 엔진의 `Intl` 차이라 맞춰 견줬다                                  |
| 갱신 납품                                             | 이전 판을 연 브라우저에서 폴더만 새 판으로 바꿨다. 서버가 `config.json` 과 `project/manifest.json` 을 오래 두라고 해도 새 문서와 새 설정을 쓴다. `index.html` 은 설치 안내의 헤더 (`no-cache`) 를 따른 서버다                                      |
| 첫 화면 3 초 미만 (HC10)                              | 아래 표. `adr356-first-screen.mjs`                                                                                                                                                                                                                 |

**첫 화면 시간** — 조건은 §2.5 의 표 그대로다. Chrome 159 headless · 1280 × 900 · DPR 1 · 탭 visible · 실행마다 새 컨텍스트 · 5 회 · 문서를 번갈아. load average 2.1 → 1.7, 다른 시험이나 빌드는 돌지 않았다. 네트워크 제한은 DevTools 의 것이라 연결을 새로 여는 왕복은 들어 있지 않다. 만든 표본의 값이고 이 조건에 한한다.

| 조건                                 | 문서                    | 판정 |           중앙값 (ms) |  최대 | 서체까지 | 받은 kB | 요청 |
| ------------------------------------ | ----------------------- | ---- | --------------------: | ----: | -------: | ------: | ---: |
| 사내망 (HTTP/1.1 · 100 Mbps · 10 ms) | 단순                    | 통과 |                   239 |   258 |      380 |   2,761 |   26 |
| 사내망                               | 폼                      | 통과 |                   401 |   430 |      472 |   3,022 |   96 |
| 사내망                               | 전체 팔레트             | 값만 |                   953 |   977 |      954 |   3,411 |  148 |
| Fast 4G (HTTP/2)                     | 단순                    | 통과 |                 1,722 | 1,738 |    3,734 |   2,758 |   26 |
| Fast 4G                              | 폼                      | 통과 |                 1,887 | 1,899 |    3,830 |   3,008 |   96 |
| Fast 4G                              | 전체 팔레트             | 값만 |                 2,749 | 2,755 |    4,630 |   3,697 |  189 |
| 사내망 · 압축 없음                   | 단순 · 폼 · 전체 팔레트 | 값만 |     435 · 593 · 1,204 | 1,230 |        — |       — |    — |
| Fast 4G · CPU 4 배                   | 단순 · 폼 · 전체 팔레트 | 값만 | 1,984 · 2,392 · 4,924 | 5,119 |        — |       — |    — |

- 느린 망에서는 글자가 기기의 서체로 먼저 보이고 2 초쯤 뒤 Pretendard (2.1 MB) 로 바뀐다. 사내망에서는 거의 함께 온다.

**G5 판정: 통과** (2026-12-31). 실제 Safari · 실제 고객 서버 · 화면 낭독기는 보지 않았다.

### 구현 검수 후 반영 (2026-12-31)

- c1. 붙여 넣을 때와 내보내기 전에 같은 함수로 요청 본문의 인증값을 찾는다. JSON 문자열 하나도 디코딩해 검사하며 일반 텍스트의 인증값도 비밀값 저장소로 옮긴다. Builder 의 전송만 원래 형식으로 복원한다. 본문에 비밀값 참조가 남은 요청은 §7 대로 내보내기를 막는다.
- h2. 폴더 갱신과 Publish 가 설정 파일 검사 함수를 공유한다. 기존 설정 보존과 생성 중단 복구는 §8 에 적었다.
- h3·h4. API 전송은 `cache: "no-store"` 를 사용한다. URL 이 같아도 쿠키 정책이 다르면 브라우저가 이전 응답을 재사용하지 않게 한다. Preview 에서 쿠키 정책·서버 범위·헤더 등 전송 설정이 바뀌면 활성 업로드 큐를 교체한다. 같은 설정을 다시 투영하면 큐를 유지한다.
- h5. 경로의 대소문자까지 같은 서버만 OpenAPI 가져오기에서 재사용한다 (§6.1).
- h6·m7. 서체 지정과 참조된 토큰을 따라 글꼴을 싣는다. 일반 텍스트·표 데이터에 이름만 등장하는 서체는 싣지 않는다. 외부 이미지 주소는 요소·페이지·프로젝트 변수의 초기값과 컴포넌트 인스턴스가 전달한 입력까지 읽어 알린다. 주소의 query 는 표시하지 않는다.

## 13. 범위 밖

- 현재 사용자와 역할, 401 처리, 로그인으로 보내기, 요청과 승인의 완성 — 다음 ADR.
- 사이트 접근 설정 (`site.access`) 의 처분. 묶음은 그것을 집행하지 않는다. 패널의 문구와 설정의 앞날은 다음 ADR 이 정한다.
- sitemap · robots · redirect — 사내망에서는 쓸 일이 드물다. ADR-286 의 열린 phase 로 남긴다.
- Builder 안에서 환경을 바꿔 가며 미리 보기. Builder 는 API 서버마다 주소 하나를 쓴다.
- 명령줄 내보내기와 자동 배포. 묶음의 구조가 정해지면 뒤에 더할 수 있다.
- 서체 subset, service worker, 오프라인 캐시.
- redirect 를 따라가는 API 와 업로드, 갱신 때 강제로 덮어쓰기.
- 인증 이름에 적은 글자 값을 「공개 값」 으로 표시해 싣는 길 (R25).
- 프로젝트 파일 (zip · JSON · 폴더) 과 저장된 문서에 이미 남은 옛 인증 값의 정리. 이 ADR 은 새로 들어오는 값과 묶음으로 나가는 값을 막는다.
- 일본어 · 중국어를 위한 서체. 첫 출시의 언어는 한국어와 영어다 (사용자 결정 3).
- Builder 의 사내망 설치 (ADR-346) 와 Builder 사용 설명서.
