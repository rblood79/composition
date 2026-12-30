# ADR-356 Phase 0 — 전수 목록 (2026-12-31)

[ADR-356](../356-static-delivery-bundle-export.md) G0 의 근거다. 코드 위치는 `9f42819e6c` 기준이고 요약과 판정은 [breakdown §2.5](356-static-delivery-bundle-export-breakdown.md#25-phase-0-실행-결과-2026-12-31) 에 있다. 표 A · B · C 는 코드 판독이다 (조사를 위임했고, 판정을 바꾸는 자리는 다시 읽었다). 표 D · E 는 빌드 산출물을 센 것이다.

경로 줄임: `B/` = `apps/builder/src/`, `S/` = `packages/shared/src/`.

## A. endpoint 의 주소를 읽고 쓰는 자리 (R3)

필드를 지우면 타입이 잡는 자리와, 이름이 바뀌어 타입이 잡지 못하는 자리 (★) 를 가른다.

| 층                 | 자리                                                                                                                                                                                                                                                                                   | 하는 일                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 문서 (저장값)      | `S/catalog/document/types.ts:2277` · `validation.ts:3247,3274`                                                                                                                                                                                                                         | 필드 정의 · 닫힌 키 목록과 문자열 검사                                                   |
| 문서               | `S/catalog/commands/data.ts:201-206` ★                                                                                                                                                                                                                                                 | `setEndpoint` — entry 를 통째로 쓴다                                                     |
| 문서               | `S/catalog/runtime/variableReferences.ts:277,294,490` · `S/catalog/commands/variables.ts:57-64`                                                                                                                                                                                        | 주소의 `{{ }}` 를 찾고, 변수 이름을 바꿀 때 고쳐 쓴다                                    |
| 문서               | `S/codeView/files/definitions.ts:214-232` ★ · `S/codeView/fieldCoverage.ts:1308` · `B/builder/catalogRuntime/codeViewData.ts:248-276` ★                                                                                                                                                | 코드 보기의 출력 · 필드 대응표 · 고친 코드를 entry 로 쓰기                               |
| 문서 ↔ 스토어      | `B/builder/catalogRuntime/catalogDataStore.ts:191-262,428` · `B/types/builder/data.types.ts:358,410`                                                                                                                                                                                   | 변환 (펼쳐 복사 · 캐시) 과 스토어 타입                                                   |
| 명령 입력          | `S/schemas/dataChange.ts:347` · `B/builder/stores/utils/dataChange.ts:504-512,588-619,635,693`                                                                                                                                                                                         | `define_endpoint` 의 형식 · 초안 · 목적지 비교 (`sameDestination`) · 수정과 생성         |
| 스토어 → 요청      | `B/builder/stores/utils/dataActions.ts:408,444-466,569-735,989-1040`                                                                                                                                                                                                                   | 직접 생성 · 수정, Builder 대행 실행의 주소 조립 · 비밀 값 치환 · origin 검사 · 전체 읽기 |
| 스토어 → 요청      | `B/builder/panels/datatable/utils/endpointWholeRead.ts:55,70-85` · `sourceRev.ts:109,130` · `runtimeReadBasis.ts:41` · `secretVault.ts:52,120,174-215`                                                                                                                                 | 도착 주소 검사 · 응답 지문 · 읽기 기준 · 비밀 값의 origin                                |
| 화면 · 초안        | `B/builder/panels/datatable/editors/ApiEndpointEditor.tsx:120,141,193-222,852-994` · `ApiEndpointCreator.tsx:55,67` · `B/utils/data/apiUrl.ts:9-31` · `B/utils/data/curlCommand.ts:187,232`                                                                                            | 주소 칸 · 붙여 넣기 · 생성 화면                                                          |
| 화면 · 초안        | `B/services/ai/data/pasteProposal.ts:82-88` · `B/services/agent/dataAgentCommands.ts` (`data.importPaste`) · `B/builder/panels/datatable/schemaImport/schemaImport.ts:63,140-158,667,745` · `editors/DataTableCreator.tsx:546`                                                         | AI · agent 의 붙여 넣기 · 스키마 가져오기                                                |
| 화면 · 초안        | `B/builder/panels/datatable/editors/saveApiAsTable.ts:67` ★ · `utils/hierarchyDeclaration.ts:168` ★                                                                                                                                                                                    | 다른 필드를 고치면서 초안을 펼쳐 주소도 다시 쓴다                                        |
| 표시 투영          | `components/ApiEndpointList.tsx:144` · `B/builder/components/overlay/DataChangeDiffView.runtime.ts:37` · `DataChangeDiffView.components.tsx:122` · `B/services/ai/data/dataChangeSummary.ts:290-302` · `dataToolReadModel.ts:176`                                                      | 목록 · 변경 비교 · 승인 요약                                                             |
| 표시 투영          | `B/services/ai/tools/listApiEndpoints.ts:19-40` · `getApiEndpoint.ts:45` · `explainRequestFailure.ts:128,138` · `understandPaste.ts:109` · `B/services/ai/security/redactEndpointAuth.ts:117,168`                                                                                      | AI 에 주는 정의 · 주소 가리기                                                            |
| 표시 투영          | `B/builder/catalogRuntime/codeView.ts:65,90,107` → `S/codeView/generate.ts:1495-1520,1694,3490` ★ (`url`)                                                                                                                                                                              | 코드 보기의 `fetch(url)`                                                                 |
| 실행 투영          | `S/collections/collectionSnapshot.ts:74-108` · `S/catalog/runtime/catalogData.ts:116-141` · `S/types/collection.types.ts:120`                                                                                                                                                          | 문서 → 실행 정의. 캐시의 키는 entry 뿐이다                                               |
| 실행               | `S/collections/executeCollectionEndpoint.ts:203` (`endpointRequestKey` — 부르는 곳 일곱, 모두 `catalogPreviewSession.ts`) · `:255` (`buildEndpointRequest` — 조회 · facet · 전체 실행 · 제출 · `S/collections/save/sendSave.ts:97,192`)                                                | 요청을 가르는 키 · 최종 주소                                                             |
| 실행               | `S/collections/view/serialize.ts:1241-1258` (`endpointUrlKeys` — 부르는 곳 여덟 자리)                                                                                                                                                                                                  | 주소에 적힌 query key                                                                    |
| 실행               | `S/upload/resolveUploadEndpoint.ts:31-36,89` → `S/components/FileUpload.tsx:223` · `FileUploadActive.runtime.ts:95` ★ (`resolution.url`)                                                                                                                                               | 업로드 주소                                                                              |
| 닿는지 미확인      | `S/hooks/useCollectionData.tsx:335-352` (Canvas 의 개발 프록시) · `:64-136` (`loadApiData` — 옛 `dataBinding.config.baseUrl`)                                                                                                                                                          | Phase 3 이 닿는지 먼저 본다                                                              |

- 주소를 잇는 식은 셋이다 — 글자 그대로 (대부분), `joinUrl` (업로드), `joinEndpointUrl` (AI · 변경 비교). 뒤의 둘만 `/` 를 정리한다.
- AI 제공자 설정의 `baseUrl` 은 10 파일이고 무관하다 (§2.3 A13 은 6 개로 적었다). `openCatalogPublish.ts` · `builtinFonts.ts` 의 `baseUrl` 은 앱의 배포 경로다. `apps/publish` 와 `examples` 에는 없다.
- `apps/builder/scripts/*.mjs` 에 endpoint 를 `baseUrl` 로 만드는 실측 스크립트가 서른 개 넘게 있다. 필드를 없애면 함께 깨진다.

## B. 공개 문서에서 인증 값이 글자로 들어갈 수 있는 필드 (R16)

게시 가공이 빼는 것은 둘이다 — Components 페이지와 그 노드, API 가 채우는 collection 의 `mockData`. 아래는 모두 그대로 실린다. 타입의 줄은 `S/catalog/document/types.ts` 다.

| 필드                                                                                                | 줄          | 작성되는 자리                                                                                | 점검 (Phase 3 · 4)                             |
| --------------------------------------------------------------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| endpoint `baseUrl` (사용자 이름 · 비밀번호 · query)                                                 | 2277        | 스키마 가져오기 · 코드 보기 · AI 와 agent · 프로젝트 가져오기 (주소 칸과 cURL 은 버린다)     | API 서버의 주소 형식 검사가 거절한다           |
| endpoint `path` (`?token=…`)                                                                        | 2278        | 주소 칸에 붙여 넣은 URL 의 query 는 `path` 에 남는다                                         | 막음 — query 로 풀어 이름을 본다               |
| endpoint `headers[]` (꺼 둔 행 포함) · `queryParams[]`                                              | 2279 · 2280 | Headers · Params 탭 · cURL (`-H` · `-b` · `-u`)                                              | 막음                                           |
| endpoint `bodyTemplate` (`bodyType` 이 `none` 이어도 남는다)                                        | 2287        | Body 탭 · cURL `-d`                                                                          | 막음 — JSON 이면 key 의 이름으로도 본다        |
| endpoint `auth.secretName` · `auth.name` · `serverConfig`                                           | 2258 · 2295 | 인증 탭 · 코드 보기 (`serverConfig` 는 화면이 없다)                                          | 이름 자리다. `serverConfig` 는 본문과 같이 본다 |
| 변수의 `defaultValue` (프로젝트 · 상태)                                                             | 2314 · 1748 | 변수 패널 · State 구역                                                                       | 알림 — 이름과 값의 모양                        |
| interaction `callEndpoint.body` · `toast.onAction[]` 안의 같은 동작                                 | 1795 · 1945 | Interactions 패널. `onAction` 은 중첩이라 재귀로 본다                                        | 막음 — 본문과 같다                             |
| interaction 의 그 밖의 값 · 노드의 글 · 표본 행 · 조건 값 · 정의의 기본값                           | 여러 곳     | 여러 패널                                                                                    | 화면의 내용이다. 보지 않는다                   |
| 노드 prop 의 주소 (`href` · `src` · `ping` · Form `action` · Button `formAction`) · `fills[].url`   | 1601 · 1356 | Properties · Fill 패널 · 코드 보기                                                           | 외부 주소 알림 (결정 7) 이 query 도 보인다     |
| `site.access` (`metadataUrl` · `hint`) · `site.redirects[]`                                         | 1225 · 1237 | Site 패널                                                                                    | 알림 — 묶음이 집행하지 않는 설정이다           |
| 직접 적은 `mockData` · Chart 의 데이터 파일 (자산의 내용)                                           | 2187        | 표 편집 · Chart 파일 고르기                                                                  | 화면의 내용이다. 보지 않는다                   |

**본문의 비밀 값 참조** (`{{secret.NAME}}`) 는 Builder 가 대신 실행하는 두 경로 (Send — `dataActions.ts:698` · 전체 읽기 — `endpointWholeRead.ts:68-71`) 에서만 풀린다. 게시 런타임과 Preview 의 조회는 본문을 해석하지 않아 참조가 글자 그대로 나간다 (`executeCollectionEndpoint.ts` `requestBody`). 제출과 「모아서 저장」 은 `bodyTemplate` 을 쓰지 않는다.

## C. 인증 이름 (A19 · R16 · R25)

H = header, Q = query, B = 본문 key, ○ = 자리를 가리지 않음, — = 없음.

| 이름                                                                    | 인증 탭 | 공개 값 검사 | AI 로 보내기 전 가리기 |
| ----------------------------------------------------------------------- | ------- | ------------ | ---------------------- |
| `authorization`                                                         | H       | ○            | H · B                  |
| `proxy-authorization` · `cookie` · `set-cookie`                         | —       | ○            | H                      |
| `x-api-key` · `x-auth-token`                                            | H       | ○            | H                      |
| `api-key` · `apikey`                                                    | H · Q   | ○            | H · Q                  |
| `api_key` · `access_token` · `token`                                    | Q       | ○            | Q                      |
| `x-access-token` · `x-csrf-token` · `x-xsrf-token` · `x-amz-security-token` | —   | ○            | H                      |
| `auth_token` · `client_secret` · `secret` · `password` · `signature`    | —       | ○            | Q                      |
| `key`                                                                   | Q       | **—**        | Q                      |
| `auth` · `sig` · `passwd` · `pwd`                                       | —       | **—**        | Q                      |
| `accesstoken` · `authtoken` · `clientsecret`                            | —       | **—**        | B                      |

**확정한 목록은 위 28 개의 합집합이다** (자리와 대소문자를 가리지 않는다). 공개 값 검사에 여덟을 더한다. query `key` 도 남긴다 — 저장소의 예시 · 샘플 · 안내에 인증이 아닌 뜻의 `key` 가 없고 (시험과 실측 스크립트의 자리 채움 값뿐이다), 인증 탭이 그 이름을 API key 로 읽는다.

## D. HTTPS 와 `localhost` 에서만 있는 브라우저 기능 (V20 · R23)

빌드한 게시 런타임의 모든 청크 (npm 패키지 포함) 에서 찾았다. 대상은 `crypto.subtle` · `crypto.randomUUID` · clipboard · locks · service worker · cache storage · 파일 고르기 (`show*Picker`) · storage 관리 · 위치 · 카메라 · 알림 · 공유 · wake lock · WebAuthn · 결제 · `cookieStore` · GPU · USB · Bluetooth · Serial · EyeDropper · worklet · `userAgentData` 다.

| 기능                    | 자리                                                                                                                                                | 처리                                                                                     |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `crypto.subtle`         | `S/assets/assetBytes.ts:124` · `S/catalog/document/codeCatalogLibrary.ts:1325`                                                                      | 대체 경로가 없다 → Phase 2                                                               |
| `crypto.subtle`         | `packages/upload-engine/src/adapters/tus.ts:143` · `core/fingerprint.ts:46`                                                                         | 이미 있으면 쓰고 없으면 체크섬을 빼거나 FNV 로 푼다. 그대로 둔다                         |
| `crypto.randomUUID`     | `S/catalog/runtime/ganttTaskCreation.ts` (셋) · `scheduleEditing.ts:313` · `tableTimelineEditing.ts:677` · `S/catalog/document/entryId.ts:7` · `S/state/cloneState.ts:24` · `S/utils/element.utils.ts:20` | 대체 경로가 없다 → Phase 2. 빌드에 실리는 것은 앞의 셋이다                               |
| `userAgentData`         | react-aria 의 기기 판별                                                                                                                             | `navigator.userAgent` 로 되돌아간다                                                      |
| `SharedArrayBuffer`     | es-toolkit (차트)                                                                                                                                   | `typeof` 로 있는지 보는 글자다                                                           |

`crypto.getRandomValues` · `clipboardData` (복사 · 붙여 넣기 이벤트) · `localStorage` 는 HTTP 에서도 있다.

## E. JS 에 글자로 든 host 여덟 (F10)

| 글자                                                                   | 든 곳                                             | 요청을 만드는가                                       |
| ---------------------------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------- |
| `react.dev` · `redux.js.org` · `redux-toolkit.js.org` · `bit.ly`       | React · Redux · Redux Toolkit · Immer 의 오류 문구 | 아니다 — 사람이 여는 링크다                           |
| `rolldown.rs` · `stuk.github.io`                                       | 번들러 런타임 · jszip 의 오류 문구                | 아니다                                                |
| `www.w3.org`                                                           | SVG · MathML · XLink 의 namespace                 | 아니다                                                |
| `localhost`                                                            | `endpointRequestKey` · `readCatalogProjectUrl`    | 아니다 — 상대 주소를 풀 때의 기준 글자다 (브라우저에는 `location` 이 있다) |

## F. 오픈소스 고지

빌드한 JS 와 CSS 에 라이선스 주석은 **하나도 남지 않는다** (0 파일). 런타임에 실리는 npm 패키지는 41 개다 — MIT 21 · ISC 11 · Apache-2.0 7 · 「MIT AND ISC AND BSD-3-Clause」 1 (victory-vendor) · 「MIT OR GPL-3.0-or-later」 1 (jszip — MIT 로 쓴다). 모두 패키지 폴더에 라이선스 원문이 있다. Phase 4 의 빌드가 산출물의 모듈 목록에서 패키지를 뽑아 원문을 모은다.
