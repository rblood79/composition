# ADR-356: 게시 화면은 서버 없는 정적 묶음으로 납품한다 — 묶음 내보내기 · 외부 요청 0 · 환경 설정 파일

## Status

Proposed — 2026-12-30 (사용자 결정 다섯 확정 · 설계 리뷰 전 · 구현 전)

- 사용자 요청: ADR 작성 (2026-12-30) — 원문 「납품 경로 ADR 작성 — 정적 묶음 내보내기·서체 싣기·API 주소의 설계 초안을 씁니다. 구현은 안 합니다」.
- 방향을 정한 결정 (2026-12-30): 범위 결정 셋에 대한 「권장안대로 확정」. 정본은 [제품 정의](../PRODUCT.md) 의 「첫 출시」 · 「지켜야 할 것」 · 「하지 않는 것」 이다.
- 이미 정해진 것 — 이 ADR 은 다시 묻지 않는다.
  - 납품물은 서버 없는 정적 묶음이다. 게시 화면용 서버 (프록시 · 비밀 값 보관 · 서버 실행) 와 호스팅은 하지 않는다.
  - 묶음에는 화면, 디자인 시스템, 아이콘, 서체가 들어가고 열 때 외부 요청이 없다.
  - 데이터 · 인증 · 비밀 값은 고객의 API 가 맡는다. 화면과 API 를 같은 주소에 두거나 고객이 교차 출처 요청을 허용한다.
  - 첫 출시의 조건이다 (완료 기준 2 · 3 단계 — 정적 묶음으로 내보낸다 · 인터넷을 끊은 Chrome 과 Safari 에서 연다).
  - 첫 출시의 언어는 한국어와 영어다 (2026-12-30 — 원문 「초기버전은 한국어와 영어뿐이다」). 그 밖의 언어를 위한 서체는 묶음의 조건이 아니다.
- 사용자 결정 다섯 확정 (2026-12-30, 질문에 대한 답): 「API 서버 신설」 · 「제품에서 뺀다」 · 「서체를 싣지 않는다」 · 「알리고 내보낸다」 · 「열지 않는다」. 넷은 권고안이다. 결정 3 은 처음 답 (「서체 파일을 싣는다」) 을 사용자가 같은 날 바꿨다 — 원문 「일본어,중국어 현재 사용계획 없다」. 내용은 아래 「사용자 결정 5건」 에 있다.
- 범위의 경계: 「보는 사람」 (현재 사용자와 역할 · 401 처리 · 요청과 승인의 완성) 은 다음 ADR 이다. 이 순서는 사용자가 고른 것이다 (「납품 경로 ADR 작성」).
- 코드 위치는 `1d460d1bd2` (2026-12-30) 기준이다. 제품 코드는 바꾸지 않았다. 아래 사실은 코드를 읽어 확인했고, 빌드 · 실행 · 브라우저 확인은 하지 않았다 — Phase 0 이 재현한다.

### 다른 ADR 과의 관계

1. **base / 응용**: 프로젝트 저장 형식 v2 ([235](completed/235-local-project-storage-v2-asset-store-directory-format.md)), 문서에 든 데이터 정의와 사이트 설정 ([286](completed/286-catalog-single-source-data-site-settings.md)), Publish 의 문서 범위 설치 ([353](completed/353-publish-document-scoped-install.md)) 가 base 이고 이 ADR 은 그 위에서 납품물을 만드는 응용이다.
2. **schema**: 프로젝트 파일 형식 v2 는 바꾸지 않는다 — 이미 있는 선택 part (`designSystem` · `icons`) 를 채운다. 문서 스키마에는 「API 서버」 하나를 더한다. 새 저장 스키마라 사용자 결정 1 로 물었고 신설로 확정됐다 (2026-12-30).
3. **의존 방향**: [346](346-one-source-three-targets-platform-adapter.md) (Builder 의 배포 형태) 과는 직교다. 346 은 Builder 를 어떻게 설치하는지를, 이 ADR 은 Builder 가 만든 화면을 어떻게 넘기는지를 정한다. 닿는 자리는 Publish 빌드의 폴더와 base 하나다 — 이 ADR 이 Publish 를 자기 폴더와 상대 경로로 닫고 346 은 그 구조를 받는다 (346 은 Phase 0 전이다). 다음 ADR 「보는 사람」 은 이 ADR 의 API 서버와 환경 설정 위에 얹히고, 이 ADR 은 그것 없이 선다.
4. 기존 ADR 의 분리 · 통합이 아니다. 닫는 자리는 둘이다. 286 결정 8 이 뒤로 미룬 「publish 내보내기 phase」 가운데 `<head>` 의 정적 반영만 맡는다 (sitemap · robots · redirect · 접근 보호는 그대로 열림). [212](completed/212-data-panel-editor-redesign.md) 와 [214](completed/214-variables-owner-model-runtime-state.md) 가 서로에게 넘긴 환경값 자리 (`{{env.NAME}}`) 는 API 주소에 한해 닫는다 (예약 루트 `env` 는 그대로 예약으로 둔다).

## Context

### 문제

[제품 정의](../PRODUCT.md) 는 만든 화면을 사내망 고객에게 넘기는 데까지를 첫 출시로 정했다. [빠진 부분 점검](../explanation/research/PRODUCT_GAP_AUDIT_2026-12.md) 은 그 구간이 가장 크게 비어 있다고 봤다. 지금 상태는 아래와 같다.

| #   | 사실                                                                                                                                           | 자리                                                                                                                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 게시 버튼은 프로젝트를 blob 으로 만들어 새 탭을 연다. 저장되는 납품물이 아니다                                                                 | [openCatalogPublish.ts](../../apps/builder/src/builder/main/openCatalogPublish.ts) · [useCatalogProjectFiles.tsx](../../apps/builder/src/builder/main/useCatalogProjectFiles.tsx) `openPublish`    |
| 2   | 게시 런타임의 파일이 Builder 의 파일과 한 폴더 (`dist/assets/`) 에 섞여 나오고, 어느 것이 런타임인지 적은 목록이 없다                          | [vite.publish.config.ts](../../apps/builder/vite.publish.config.ts) (`emptyOutDir: false`)                                                                                                         |
| 3   | 경로가 `/composition/` 으로 고정돼 있다. 정의 자료의 주소와 프로젝트의 기본 주소 (`/manifest.json` — origin 의 맨 위) 도 절대 경로다           | [vite.shared.ts](../../apps/builder/vite.shared.ts) `deployBase` · [vite.publishDefinitions.ts](../../apps/builder/vite.publishDefinitions.ts) · [App.tsx](../../apps/publish/src/App.tsx)         |
| 4   | 프로젝트 내보내기 (zip · JSON · 연결 폴더) 에는 디자인 시스템 한 벌과 아이콘이 없다. 게시 버튼만 싣는다                                        | [useCatalogProjectFiles.tsx](../../apps/builder/src/builder/main/useCatalogProjectFiles.tsx)                                                                                                       |
| 5   | 게시 화면은 열 때마다 Google Fonts 의 스타일시트를 부른다. 선택 목록에 없는 서체 넷도 함께 요청한다                                            | [App.tsx](../../apps/publish/src/App.tsx) `injectGoogleFontsCss`                                                                                                                                   |
| 6   | 서체를 고르지 않아도 Adobe 서버의 서체를 부를 수 있다. Code · Kbd · OtpInput 의 기본 rule 이 `source-code-pro` 이고 그 파일은 Adobe 서버뿐이다 | [spectrumFonts.ts](../../packages/rendering/src/primitives/spectrumFonts.ts) · [Code.css](../../packages/shared/src/components/styles/generated/Code.css)                                          |
| 7   | 문서 언어가 일본어 · 중국어이면 Adobe 서버의 script 를 불러 서체를 받는다                                                                      | [spectrumLocaleFonts.ts](../../packages/shared/src/catalog/runtime/spectrumLocaleFonts.ts)                                                                                                         |
| 8   | API 주소는 endpoint 마다 절대 주소 문자열로 저장된다. 환경 개념이 없고 `{{env.NAME}}` 은 예약만 돼 있다                                        | [types.ts](../../packages/shared/src/catalog/document/types.ts) `EndpointEntry` · [template.ts](../../packages/shared/src/state/template.ts) `RESERVED_ROOTS`                                      |
| 9   | Builder 화면에서는 상대 주소를 만들 수 없다. 주소를 풀지 못하면 `https://api.example.com` 을 넣는다. 실행 쪽은 상대 주소를 받는다              | [apiUrl.ts](../../apps/builder/src/utils/data/apiUrl.ts) `splitApiUrl` · [executeCollectionEndpoint.ts](../../packages/shared/src/collections/executeCollectionEndpoint.ts) `buildEndpointRequest` |
| 10  | 요청에 쿠키 동반 설정이 없다. 브라우저 기본값이라 화면과 API 의 주소가 다르면 세션 쿠키가 가지 않는다                                          | [executeCollectionEndpoint.ts](../../packages/shared/src/collections/executeCollectionEndpoint.ts)                                                                                                 |
| 11  | 비밀 값을 가리키는 header (`{{secret.NAME}}`) 는 게시 화면에서 풀리지 않고 글자 그대로 나갈 수 있다 (코드에 처리하는 곳이 없다 — 실행 미확인)  | [collectionSnapshot.ts](../../packages/shared/src/collections/collectionSnapshot.ts) `toRuntimeApiEndpoint`                                                                                        |
| 12  | 외부 요청을 막는 검사가 없다. 빌드 테스트의 host 기준선이 `fonts.googleapis.com` · `use.typekit.net` 을 허용한다                               | [publishFirstLoad.build.test.ts](../../apps/builder/src/publish/__tests__/publishFirstLoad.build.test.ts)                                                                                          |

### 다시 쓸 수 있는 것

- 게시 런타임은 v2 manifest 를 주소로 읽는다. part 와 자산을 manifest 기준 상대 경로로 받는다 ([catalogProject.ts](../../apps/publish/src/catalogProject.ts)). v2 는 `designSystem` · `icons` part 를 실을 자리가 이미 있다 ([formatV2.ts](../../packages/shared/src/assets/formatV2.ts) `V2PartKey`).
- 페이지 이동은 hash 다. 웹서버의 rewrite 규칙이 필요 없다.
- 게시 런타임은 옆에 Builder 나 개발 서버가 있다고 가정하지 않는다 (BroadcastChannel · `window.opener` · 라이선스 검사 0건).
- zip 쓰기 (`packV2Zip`), 폴더 쓰기 (`fsaDirectoryTarget`), 내려받기가 있다.
- 올린 서체는 자산으로 프로젝트 파일에 실린다.
- 게시 런타임은 문서가 쓰는 정의와 코드만 받는다 (ADR-353).
- 제목 · 언어 · 설명 · favicon 은 런타임이 문서에서 읽어 적용한다 ([documentHead.ts](../../packages/shared/src/catalog/runtime/documentHead.ts)).

### SSOT 3-Domain 판정

배포와 실행 환경의 결정이다. D1 (DOM/접근성) 과 D2 (Props/API) 는 바꾸지 않는다. D3 (시각 스타일) 와 닿는 자리는 서체다 — `font-family` 값과 그 face 의 파일이 D3 에 속한다. 서체의 출처를 바꿀 때 Canvas 와 Preview · Publish 가 같은 파일을 읽어야 대칭이 유지된다. 이 조건은 HC7 과 Gate G1 이 맡는다. 사용자 결정 2 · 3 으로 서체의 선택 목록이 바뀌고 일본어 · 중국어의 언어별 기본 서체가 없어진다 — D3 값의 변경이고 사용자가 확정했다. 대칭을 지키는 범위는 첫 출시의 언어 (한국어 · 영어) 의 글자다. 기본 서체에 없는 글자 (한자) 는 그 범위 밖이고 R15 에 적었다.

### Hard constraints

| ID   | 제약                                                                                                                                                            | 근거                                   |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| HC1  | 묶음을 연 화면이 **제품 스스로** 내는 요청은 묶음의 origin 과 환경 설정에 적힌 API 주소로만 간다. 작성자가 문서에 적은 주소 (이미지 · 차트 파일) 는 따로 다룬다 | 제품 정의 「사내망에서 동작한다」      |
| HC2  | 납품물은 정적 파일뿐이다. composition 쪽 서버 · 프록시 · 서버 실행이 없다. 정적 웹서버는 필요하다 (파일을 직접 여는 `file://` 는 대상이 아니다)                 | 제품 정의 「하지 않는 것」             |
| HC3  | 묶음은 웹서버의 어느 경로에 올려도 열린다. rewrite 규칙을 요구하지 않는다                                                                                       | 고객 서버의 경로는 미리 알 수 없다     |
| HC4  | 같은 묶음을 개발 · 검증 · 운영에 올리고 파일 하나만 고쳐 API 주소를 바꾼다. Builder 에서 다시 내보내지 않는다                                                   | 납품 뒤의 환경 전환                    |
| HC5  | 묶음과 환경 설정 파일에 비밀 값을 싣지 않는다. 둘 다 누구나 받을 수 있는 파일이다                                                                               | 제품 정의 · ADR-286 사용자 결정 2      |
| HC6  | 묶음의 화면은 Builder 의 Preview 와 같은 런타임 · 같은 문서 검증을 쓴다. 내보내기용 렌더 경로를 따로 만들지 않는다                                              | ADR-353 결정 3 · 4                     |
| HC7  | 서체는 Canvas 와 Preview · Publish 가 같은 파일을 읽는다                                                                                                        | D3 대칭                                |
| HC8  | 재배포가 허용된 서체만 싣는다. 라이선스 원문이 저장소에 없는 서체는 싣지 않는다                                                                                 | 서체 라이선스                          |
| HC9  | Chrome 과 Safari (WebKit) 에서 내보내고 연다. 폴더에 직접 쓰는 기능은 Safari 에 없으므로 zip 이 기본 경로다                                                     | 제품 정의 · `showDirectoryPicker` 지원 |
| HC10 | 첫 화면까지 3 초 미만. 묶음에서도 문서 범위 설치를 유지한다                                                                                                     | 성능 기준 · ADR-353                    |

### Soft constraints

- 묶음의 크기는 서체가 좌우한다 (Pretendard 가변 woff2 하나가 2.06 MB). 상한을 두지 않고 내보내기 결과에 크기를 보인다.
- 설계가 셋 더 나란히 있다 — 「보는 사람」 (다음 ADR), ADR-346 (Builder 배포 형태), ADR-355 (샘플 세계). 경계는 위 「다른 ADR 과의 관계」 와 Risks R12 · R13 에 적었다.
- 옛 형식 문서를 자동으로 바꾸는 코드는 만들지 않는다 (개발 단계 방침). 문서 스키마가 바뀌면 옛 프로젝트는 열리지 않을 수 있다 — R4.

### 조사

- **경로**: Vite 는 배포 경로를 미리 모를 때 `base: "./"` 를 쓰도록 안내한다. 생성된 주소가 각 파일 기준 상대 경로가 된다 ([Vite build guide](https://github.com/vitejs/vite/blob/main/docs/guide/build.md)).
- **Adobe Fonts**: 약관은 웹 서체 파일을 직접 호스팅하는 것을 허용하지 않고, 제공된 embed 코드로만 싣게 한다. 고객의 사이트는 고객의 구독으로 서체를 불러야 한다 ([Adobe Fonts 웹 서체 라이선스](https://helpx.adobe.com/fonts/web/font-licensing/webfont-licensing.html)). 사실 6 · 7 의 서체는 묶음에 실을 수 없다.
- **재배포할 수 있는 서체**: Pretendard 는 npm 패키지가 OFL-1.1 로 적는다. Inter 는 OFL 1.1 이다 ([rsms/inter](https://github.com/rsms/inter)). Source Code Pro 는 Adobe 가 OFL 1.1 로 공개한 배포본이 있다 ([위키백과](https://en.wikipedia.org/wiki/Source_Code_Pro) · [Qt 의 출처 고지](https://doc.qt.io/qtcreator/qtcreator-attribution-source-code-pro-font.html)). 저장소의 `apps/builder/public/fonts` 옆에는 라이선스 파일이 없다.
- **환경 설정**: 한 번 빌드한 정적 앱을 여러 환경에 올리는 흔한 방법은 시작할 때 설정 파일을 읽는 것이다. 알려진 함정은 둘이다 — 설정 파일 요청을 웹서버가 `index.html` 로 돌려주는 것, 설정 파일에 비밀 값을 넣는 것 ([Runtime environment variables in frontend applications](https://dev.to/bo/runtime-environment-variables-in-frontend-applications-4gf9) · [ABP 문서](https://abp.io/docs/latest/framework/ui/react/environment-variables)).
- **다른 제품**: 사내용 로코드 제품 (ToolJet · Retool · Appsmith) 은 폐쇄망을 자체 서버 설치로 푼다 ([ToolJet 의 안내](https://blog.tooljet.com/air-gapped-low-code-platform-buyers-guide/) — 제품 쪽 주장이다). Webflow 의 코드 내보내기는 정적 HTML · CSS · JS 를 내지만 CMS 와 폼처럼 서버가 맡던 기능은 빠진다 ([Webflow 포럼](https://discourse.webflow.com/t/what-exactly-am-i-exporting/278208)). 이 ADR 의 자리는 그 사이다 — 서버 없이 내보내되 데이터는 고객의 API 로 살아 있다.

## Alternatives Considered

### 대안 A: 안내만 한다 — Builder 배포물을 통째로 올리고 프로젝트 파일을 옆에 둔다

- 설명: 지금 구조를 그대로 둔다. 고객 서버에 Builder 의 `dist` 를 `/composition/` 에 올리고 `publish/?project=…` 로 연다. 서체만 고친다.
- 근거: 코드 변경이 가장 적다.
- 위험: 기술 LOW / 성능 LOW / 유지보수 **HIGH** / 마이그레이션 LOW
  - 고객이 Builder 까지 받는다 (CanvasKit · 엔진 wasm · 라이선스 화면). 경로가 `/composition/` 으로 묶인다.
  - 환경을 바꾸려면 프로젝트를 다시 내보내야 한다 (HC4 위반).
  - 절차가 손작업이라 사람마다 결과가 달라진다 — 제품 목적 (「누가 만들고 고치든 결과가 같게」) 과 어긋난다.

### 대안 B: Builder 가 정적 묶음을 내보낸다 — 같은 게시 런타임 · v2 프로젝트 · 서체 · 환경 설정 파일

- 설명: 게시 런타임을 자기 폴더와 상대 경로로 닫고 빌드가 그 파일 목록을 낸다. Builder 는 목록의 파일과 프로젝트 (v2) 를 한 폴더나 zip 으로 쓴다. 묶음은 시작할 때 환경 설정 파일을 읽어 API 주소를 정한다.
- 근거: 런타임과 프로젝트 형식을 그대로 쓴다 (HC6). 환경 설정 파일은 위 조사의 방식이다.
- 위험: 기술 MEDIUM / 성능 LOW / 유지보수 MEDIUM / 마이그레이션 MEDIUM
  - 상대 경로 빌드, 런타임 파일 목록, 서체 교체가 새 일이다.
  - 문서 스키마에 API 서버가 들어간다.

### 대안 C: 사이트별 정적 출력 — 내보낼 때 화면을 HTML · CSS 로 풀어 낸다

- 설명: 문서를 미리 해석해 페이지마다 HTML 을 만든다 (Webflow 의 코드 내보내기 방식).
- 근거: 런타임이 작아진다.
- 위험: 기술 **HIGH** / 성능 LOW / 유지보수 **HIGH** / 마이그레이션 MEDIUM
  - 데이터에 묶인 화면 (Table · Chart · 필터 · 규칙) 은 보는 쪽에서 다시 풀어야 해 런타임이 남는다. 렌더 경로가 둘이 된다 (HC6 위반). ADR-353 이 같은 이유로 기각한 안이다 (그 ADR 의 대안 D).

### 대안 D: 명령줄 도구로 만든다 — 프로젝트 파일을 받아 묶음을 빌드한다

- 설명: `프로젝트.zip` 을 입력으로 Node 명령이 묶음을 만든다. 경로와 서체를 빌드 때 정한다.
- 근거: 빌드 도구를 그대로 쓸 수 있어 구현이 단순하다.
- 위험: 기술 LOW / 성능 LOW / 유지보수 MEDIUM / 마이그레이션 LOW
  - 비개발자가 쓸 수 없다. 사내망에 Node 와 저장소 (또는 도구 배포) 가 있어야 한다.

### 대안 E: 파일 하나 — 런타임 · 서체 · 프로젝트를 HTML 한 장에 넣는다

- 설명: 모든 것을 inline 으로 넣은 HTML 한 장. 웹서버 없이 파일을 직접 열 수 있다.
- 근거: 전달이 가장 쉽다.
- 위험: 기술 MEDIUM / 성능 **HIGH** / 유지보수 MEDIUM / 마이그레이션 LOW
  - 문서 범위 설치를 버린다 — 모든 정의와 코드를 한 번에 읽는다 (HC10). 서체가 base64 로 커진다.
  - 환경 설정을 파일로 뗄 수 없다 (HC4). 갱신할 때 전부 다시 받는다.

### Risk Threshold Check

| 대안 | 기술  | 성능  | 유지보수 | 마이그레이션 | HIGH 이상 |
| ---- | :---: | :---: | :------: | :----------: | :-------: |
| A    |   L   |   L   |  **H**   |      L       |     1     |
| B    |   M   |   L   |    M     |      M       |     0     |
| C    | **H** |   L   |  **H**   |      M       |     2     |
| D    |   L   |   L   |    M     |      L       |     0     |
| E    |   M   | **H** |    M     |      L       |     1     |

HIGH 가 없는 안은 B 와 D 다. 새 대안을 더할 필요는 없다. D 는 위험은 낮지만 비개발자가 쓰지 못해 제품 목적에 맞지 않는다.

## Decision

**대안 B 를 채택한다.** 결정은 아래 열여섯 가지다.

**묶음**

1. **납품물은 묶음 하나다.** 폴더 또는 zip 이고, 웹서버의 어느 경로에 올려도 열린다. 안에는 게시 런타임, 프로젝트, 환경 설정 파일, 묶음 기록, 라이선스 문서, 설치 안내가 있다. 구조는 [breakdown §3](design/356-static-delivery-bundle-export-breakdown.md#3-묶음의-구조) 에 있다.
2. **게시 런타임은 한 벌이고 자기 폴더에 닫힌다.** Publish 빌드의 산출물을 Builder 의 것과 다른 폴더로 내고, 주소를 상대 경로로 만든다. Builder 의 게시 버튼과 묶음이 같은 파일을 쓴다. 정의 자료의 주소와 프로젝트의 기본 주소도 진입 문서 기준 상대 경로가 된다.
3. **런타임의 파일 목록은 빌드가 낸다.** 목록에는 경로 · 크기 · sha256 이 있다. Builder 는 내보낼 때 이 목록을 같은 origin 에서 읽어 파일을 받는다. 목록에 없는 파일은 묶음에 들어가지 않는다. 런타임은 전부 싣는다 — 문서가 쓰는 것만 추리지 않는다 (ADR-353 의 복구가 전체 설치를 요구할 수 있다). 받는 것은 지금처럼 문서가 쓰는 것뿐이다.
4. **프로젝트는 v2 형식으로 싣는다.** 내용은 게시 버튼이 보내는 것과 같다 — Components 탭의 페이지와 API 표본 행을 빼고, 디자인 시스템 한 벌과 아이콘을 더한다. 서체 목록은 문서가 실제로 쓰는 face 로 줄인다 (서체 등록부는 브라우저 공용이라 다른 프로젝트의 서체가 딸려 올 수 있다).
5. **묶음에서 자산은 주소로 가리킨다.** 지금은 첫 화면 전에 모든 자산의 바이트를 받는다. 묶음에서는 이미지와 서체를 묶음 안의 주소로 직접 가리키고 필요할 때 받는다. 온전함은 묶음 기록의 해시가 맡는다.

**외부 요청 0**

6. **제품이 내는 외부 요청을 없앤다.** Google Fonts 주입을 지우고 Inter 는 저장소의 파일을 쓴다. 기본 rule 의 코드 서체는 OFL 배포본 파일을 싣는다. Adobe 서버에서만 오는 서체는 제품에서 뺀다 — Adobe Clean Spectrum 을 선택 목록에서 지우고, 일본어 · 중국어의 언어별 서체 경로를 지운다. 대신할 서체는 싣지 않고 그 언어의 문서도 기본 서체로 그린다 (사용자 결정 2 · 3). 옛 표본 주소 (`jsonplaceholder` · `dummyjson`) 의 분기는 게시 런타임에서 닿는지 확인하고 지운다.
7. **작성자가 적은 주소는 작성자의 것이다.** 이미지 · 차트 파일 · favicon 의 외부 주소는 막지 않고 내보내기 전 점검이 목록으로 보인다 (사용자 결정 4). 고객 사내망의 주소일 수 있기 때문이다.
8. **외부 요청 0 은 게이트로 지킨다.** 빌드 산출물의 host 문자열 기준선을 비우고, 묶음을 실제로 열어 묶음 origin 밖으로 나간 요청이 0 인지 본다. 시험 문서는 모든 컴포넌트 type 을 담는다. 문서 언어를 일본어 · 중국어로 둔 경우도 연다 — 서체를 싣지 않는 언어에서도 요청이 나가지 않는지 본다.
9. **묶음에 서체의 라이선스 문서를 싣는다.** 저장소에 라이선스 원문이 없는 서체는 싣지 않는다.

**환경과 API**

10. **묶음은 환경 설정 파일을 먼저 읽는다.** 파일은 API 서버마다 주소와 쿠키 동반 여부를 적는다. 비밀 값은 적지 않는다. 파일이 없거나 형식이 틀리면 화면을 열지 않고 사유와 고치는 법을 보인다 (사용자 결정 5) — 운영 서버가 개발 주소로 조용히 붙지 않는다. Builder 의 게시 버튼으로 연 화면은 이 파일 없이 문서의 값을 쓴다.
11. **문서에 「API 서버」 를 둔다** (사용자 결정 1). endpoint 는 주소 문자열을 갖지 않고 API 서버를 가리킨다. API 서버는 이름, 설정 파일에서 쓰는 key, 만드는 동안의 주소, 쿠키 동반 여부를 갖는다. 묶음에서는 설정 파일의 값이 주소와 쿠키 동반 여부를 대신한다. 주소는 절대 주소도, 같은 origin 의 경로도 된다.
12. **쿠키 동반은 API 서버마다 정한다.** 기본은 지금과 같다 (같은 origin 일 때만). 「항상」 을 고르면 다른 origin 의 API 에도 쿠키를 싣는다 — 고객 서버가 교차 출처와 자격 증명을 허용해야 한다.
13. **비밀 값과 서버 실행은 묶음에 없다.** 비밀 값을 가리키는 header 와 인증 설정은 게시 화면의 요청에서 뺀다 — 글자 그대로 보내지 않는다. Preview 도 같은 실행기를 쓰므로 같이 고쳐진다. `executionMode: "server"` 인 endpoint 가 있으면 내보내기를 막는다.

**내보내기**

14. **내보내기 전에 점검한다.** 묶음에서 동작하지 않을 것을 내보내기 전에 보인다. 등급은 둘이다 — 「막음」 (서버 실행 endpoint · 없는 자산 · 문서 검증 실패) 과 「알림」 (작성자가 적은 외부 주소 · 비밀 값을 쓰는 요청 · API 서버 목록 · 올린 서체의 라이선스 책임 · 없어진 서체를 고른 요소). 항목은 [breakdown §7](design/356-static-delivery-bundle-export-breakdown.md#7-내보내기-전-점검) 에 있다.
15. **묶음 기록을 싣는다.** 형식 버전, 런타임의 build id, 프로젝트 id 와 revision, 내보낸 시각, 파일마다의 크기와 sha256 이다. 고객과 지원하는 쪽이 받은 묶음의 판과 온전함을 확인한다.
16. **갱신 납품이 고객의 설정을 덮어쓰지 않는다.** 이름이 바뀌지 않는 파일 (진입 문서 · 환경 설정 · manifest · 묶음 기록) 은 런타임이 캐시 없이 읽고, 나머지는 내용 해시 이름이다. 같은 폴더에 다시 내보낼 때 환경 설정 파일은 그대로 둔다. 제목 · 언어 · 설명 · favicon 은 내보낼 때 진입 문서에 써 넣는다.

**위험 수용 근거** — 런타임과 프로젝트 형식을 그대로 쓰므로 Preview 에서 본 화면과 묶음의 화면이 같은 코드로 그려진다. 남는 HIGH 는 넷이다: 서체 교체로 시각이 바뀌는 것 (R2), API 서버로 옮길 때 빠지는 자리 (R3), 서체 라이선스 (R7), 런타임 목록의 누락 (R9). 넷 모두 기계로 대조할 기준이 있다 — 시각 비교 기준선, 타입에서 지운 필드, 라이선스 원문 파일, 빌드 산출물 전수.

**기각 사유**

- **A**: 환경마다 다시 내보내야 하고 절차가 손작업이다. 고객이 Builder 까지 받는다.
- **C**: 데이터에 묶인 화면에는 런타임이 남아 렌더 경로가 둘이 된다.
- **D**: 비개발자가 쓸 수 없고 사내망에 빌드 환경이 필요하다. 묶음의 구조와 검증은 B 와 같으므로 나중에 자동화 도구로 더할 수 있다 — 이 ADR 의 범위는 아니다.
- **E**: 문서 범위 설치와 환경 설정 파일을 둘 다 잃는다.

> 구현 상세: [356-static-delivery-bundle-export-breakdown.md](design/356-static-delivery-bundle-export-breakdown.md)

### 사용자 결정 5건 (모두 확정 — 2026-12-30)

질문으로 받은 답이다. 넷은 권고안이 선택됐고, 결정 3 은 사용자가 같은 날 답을 바꿨다.

1. **API 주소를 문서에 어떻게 두나** — 확정: **「API 서버」 를 문서에 새로 둔다.** endpoint 는 그것을 가리킨다. 주소가 endpoint 마다 복사된 것이 원인이었다. 서버 주소를 한 곳에서 바꾸게 되고 쿠키 동반 같은 연결 설정이 놓일 자리가 생긴다. 문서 스키마가 바뀌어 옛 프로젝트가 열리지 않을 수 있다 (R4).
   - 고르지 않은 안: 문서는 그대로 두고 환경 설정 파일에 「이 주소를 저 주소로」 바꾸는 표를 둔다 — Builder 에서 여전히 endpoint 마다 주소를 고쳐야 하고 쿠키 동반을 둘 자리가 없다.
2. **Adobe 서버에서만 오는 서체** (Adobe Clean Spectrum · 일본어와 중국어의 Adobe Clean Han) — 확정: **제품에서 뺀다.** 선택 목록에서 지우고 일본어 · 중국어의 언어별 서체 경로도 지운다 (대신할 서체는 결정 3). 사내망의 Builder 에서도 오지 않는 서체이고 약관상 고객 사이트에 실을 수 없다. 기본 서체 (Pretendard) 는 영향이 없다.
   - 고르지 않은 안: 남기고 「인터넷 필요」 로 표시해 내보내기를 막는다 · 남기고 내보낼 때 다른 서체로 바꾼다 (Builder 와 묶음의 글자 모양이 달라진다).
3. **일본어 · 중국어의 서체** — 확정: **싣지 않는다.** 첫 출시의 언어는 한국어와 영어뿐이고 일본어 · 중국어는 쓸 계획이 없다 (사용자 원문 「일본어,중국어 현재 사용계획 없다」 · 「초기버전은 한국어와 영어뿐이다」, 2026-12-30). 그 언어의 문서도 기본 서체 (Pretendard) 로 그린다. Pretendard 에는 한글과 가나가 있고 한자는 없다 ([breakdown §2.2](design/356-static-delivery-bundle-export-breakdown.md#22-외부-요청과-서체) F14 — 서체 파일 실측). 한자는 Preview 와 묶음에서 기기의 서체로 그려지고, Canvas 는 기기의 서체를 읽지 못해 같게 그리지 못한다 (R15). 그 언어를 쓰게 되면 이 결정을 다시 연다.
   - 고르지 않은 안: 재배포할 수 있는 서체 파일을 싣는다 (처음 답이다 — 언어마다 수 MB 이고 라이선스 확인이 따른다. 쓸 계획이 없어 뺐다) · 지금처럼 Adobe 서버에서 받는다 (외부 요청 0 과 약관에 어긋난다).
4. **작성자가 문서에 적은 외부 주소** (이미지 · 차트 파일 · favicon) — 확정: **알리고 내보낸다.** 고객 사내망의 주소일 수 있다.
   - 고르지 않은 안: 묶음과 API 서버 밖의 주소가 있으면 내보내기를 막는다.
5. **환경 설정 파일이 없거나 형식이 틀리면** — 확정: **화면을 열지 않고 사유와 고치는 법을 보인다.** 운영 서버에서 개발 주소로 조용히 붙는 사고를 막는다.
   - 고르지 않은 안: 문서에 적힌 주소로 연다.

## Risks

| ID  | 위험                                                                                                                                                                                                                                                                         |  심각도  | 대응                                                                                                                              |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------: | --------------------------------------------------------------------------------------------------------------------------------- |
| R1  | 상대 경로 빌드에서 lazy 청크 · CSS 안의 서체 주소 · 정의 자료 주소가 깨진다. WebKit 은 실패한 요청을 기억한다 ([vite.publish.config.ts](../../apps/builder/vite.publish.config.ts) 의 `modulePreload` 주석)                                                                  |   MED    | Phase 0 이 작은 빌드로 먼저 확인한다. G2 — 깊이가 다른 두 경로에서 Chromium 과 WebKit 으로 연다                                   |
| R2  | 서체의 출처를 바꾸면 Canvas 와 Preview 의 글자 폭과 시각 비교 기준선이 바뀐다. 닿는 자리: [spectrumFonts.ts](../../packages/rendering/src/primitives/spectrumFonts.ts) · `loadCustomFontsToSkia.ts` · `fontDefaults.ts` · parity 의 `spectrumFont.browser.test.ts`           | **HIGH** | G1 — 같은 파일을 두 쪽이 읽는지 대조하고, 시각 비교의 새 실패를 기준선과 가른다. 기준선 갱신은 사용자 확인 뒤                     |
| R3  | endpoint 의 주소를 읽고 쓰는 자리가 많다 (`baseUrl` 을 적은 비테스트 파일 42, 그중 AI 제공자 설정 6 은 무관). 빠진 자리는 옛 주소로 요청한다. 닿는 자리: `buildEndpointRequest` · `dataActions.ts` · `schemaImport.ts` · `dataChange.ts` · `variableReferences.ts` · 업로드  | **HIGH** | G3 — `EndpointEntry` 에서 필드를 지워 타입이 남은 자리를 잡게 하고, Phase 0 이 읽기 · 쓰기 자리를 전수로 적는다                   |
| R4  | 문서 스키마가 바뀌어 옛 프로젝트가 열리지 않는다 (자동 변환 없음)                                                                                                                                                                                                            |   MED    | 착수 전에 사용자의 로컬 프로젝트와 endpoint 수를 보고하고 진행 여부를 확인한다 (ADR-286 R3 의 방식)                               |
| R5  | 웹서버가 없는 설정 파일 요청을 `index.html` 로 돌려준다. 옛 설정이 캐시에 남는다                                                                                                                                                                                             |   MED    | 응답의 content-type 과 형식을 검사한다 (프로젝트 요청의 `PROJECT_NOT_FOUND` 와 같은 방식). 캐시 없이 읽는다                       |
| R6  | 게이트가 못 보는 외부 요청 — 특정 컴포넌트 · 언어 · lazy 청크에서만 나가는 것                                                                                                                                                                                                |   MED    | 시험 문서가 모든 type 을 담고, 문서 언어를 일본어 · 중국어로 둔 경우도 연다. 정적 검사 (host 문자열) 와 실행 검사를 함께 둔다     |
| R7  | 재배포할 수 없는 서체를 싣는다. 닿는 자리: `apps/builder/public/fonts/` (라이선스 파일 없음) · npm `pretendard` · 새로 들일 Source Code Pro                                                                                                                                  | **HIGH** | G0 — 서체마다 라이선스 원문을 저장소에 두고 표로 대조한다. 원문이 없는 서체는 싣지 않는다 (HC8)                                   |
| R8  | 묶음이 커진다 (서체 · 정의 자료 전체)                                                                                                                                                                                                                                        |   LOW    | 내보내기 결과에 크기를 보인다. 받는 양은 문서 범위 그대로다                                                                       |
| R9  | 런타임 목록에 없는 파일이 실행 중에 요청된다 — 묶음에서만 404. 닿는 자리: [vite.publish.config.ts](../../apps/builder/vite.publish.config.ts) 의 청크 그룹 · [vite.publishDefinitions.ts](../../apps/builder/vite.publishDefinitions.ts) · `featureInstall.ts` · CSS 의 서체 | **HIGH** | G2 — 목록을 빌드 산출물 전수와 대조한다. 묶음에서 모든 type 의 문서를 열어 404 가 0 인지 본다                                     |
| R10 | 비밀 값 header 를 빼면 Builder 에서 되던 요청이 묶음에서 401 이 된다                                                                                                                                                                                                         |   MED    | 점검이 해당 endpoint 를 알린다. 설치 안내에 고객 API 의 세션 인증을 적는다                                                        |
| R11 | 같은 서버에 묶음을 둘 올리면 브라우저 저장소의 키가 겹칠 수 있다 (`composition:table-state:v1:` 등은 origin 단위)                                                                                                                                                            |   LOW    | Phase 0 이 키의 구성을 확인한다. 겹치면 키에 묶음의 경로를 넣는다                                                                 |
| R12 | ADR-346 이 인용한 Publish 의 경로와 base 가 이 ADR 로 바뀐다                                                                                                                                                                                                                 |   MED    | 346 의 Phase 0 이 이 ADR 의 구조를 기준으로 조사한다. 이 ADR 이 먼저 Implemented 가 아니면 346 착수 때 순서를 사용자에게 확인한다 |
| R13 | 「보는 사람」 ADR 이 API 서버에 항목 (현재 사용자 · 로그인 주소) 을 더하면서 환경 설정 파일의 형식이 바뀐다                                                                                                                                                                  |   MED    | 환경 설정 파일에 형식 버전을 두고, 모르는 키는 거절하지 않고 알린다                                                               |
| R14 | Preview 와 묶음의 데이터 경로가 다르다 — Preview 는 일부 endpoint 를 Builder 가 대신 실행해 보낸다 ([CatalogPreviewFrame.tsx](../../apps/builder/src/builder/workspace/canvas/catalog/CatalogPreviewFrame.tsx))                                                              |   MED    | G5 — 같은 문서와 같은 시험 API 로 Preview 와 묶음의 화면을 대조한다                                                               |
| R15 | 기본 서체에 없는 글자 (한자) 는 Preview 와 묶음에서 기기의 서체로 그려지고 Canvas 는 그 서체를 읽지 못한다. 일본어 · 중국어 문서와 한국어 문서의 한자가 해당한다. 한국어 문서의 한자는 지금도 같은 처지다 (서체 파일과 코드로 본 것이다 — 실행 미확인)                       |   LOW    | 첫 출시의 언어 (한국어 · 영어) 밖이라 받아들인다. 그 언어를 쓰게 되면 사용자 결정 3 을 다시 연다                                  |

## Gates

집행은 저장소의 git 정책에 맞춘다. 각 Gate 는 그 Phase 의 끝에 실행자가 로컬에서 돌리고 결과를 breakdown 에 적는다. 정적 검사 (host 기준선 · 런타임 목록 대조) 는 `codex:preflight` 나 pre-push 에 넣는다 — 자리는 Phase 0 이 정한다. CI 에 테스트 단계가 생기면 (제품 정의의 이음매 「개발과 배포」) G5 를 `push: main` 에 건다.

| Gate | 시점       | 통과 조건                                                                                                                                                                                                                   | 실패 시 대안                                                                     |
| ---- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| G0   | Phase 0 끝 | Context 의 사실 12 가지를 상주 시험이나 실측으로 재현한다. 지금 게시 화면의 요청 목록을 기준선으로 남긴다. 상대 경로 빌드가 Chromium 과 WebKit 에서 열린다. 서체마다 라이선스 원문과 재배포 가능 여부를 표로 채운다 (R7)    | 라이선스 원문이 없는 서체는 범위에서 뺀다. 상대 경로가 안 되면 사용자에게 묻는다 |
| G1   | Phase 1 끝 | 게시 화면이 서체 때문에 내는 외부 요청 0. Canvas 와 Preview 가 같은 서체 파일을 읽는다. 시각 비교의 새 실패를 기준선과 갈라 적는다 (R2)                                                                                     | 대칭이 깨진 서체는 되돌리고 사용자 결정 2 를 다시 연다                           |
| G2   | Phase 2 끝 | 런타임 목록이 빌드 산출물과 같다 (누락 0 · 남는 것 0). 깊이가 다른 두 경로에서 모든 type 의 문서가 열리고 404 가 0 이다. Builder 의 게시 버튼이 그대로 동작한다 (R1 · R9)                                                   | 누락이 난 청크 규칙을 고친다. 목록 없이는 내보내기를 열지 않는다                 |
| G3   | Phase 3 끝 | endpoint 의 주소를 읽는 자리가 모두 API 서버를 거친다 (타입 오류 0 · 전수 목록의 미처리 0). 설정 파일로 주소와 쿠키 동반이 바뀐다. 비밀 값 header 가 요청에 없다. `DataChange` 로 만든 endpoint 가 API 서버를 가리킨다 (R3) | 남은 자리가 있으면 필드를 지우지 않고 Phase 를 닫지 않는다                       |
| G4   | Phase 4 끝 | 내보낸 묶음의 파일이 묶음 기록의 해시와 같다. 점검의 「막음」 과 「알림」 항목마다 반례가 있다. 같은 폴더에 다시 내보내도 환경 설정 파일이 그대로다. zip 과 폴더의 내용이 같다                                              | 해시가 다르면 내보내기를 실패로 끝낸다                                           |
| G5   | Phase 5 끝 | 인터넷을 끊은 Chromium 과 WebKit 에서 묶음을 연다. 묶음 origin 과 설정의 API 주소 밖으로 나간 요청 0. 설정 파일만 바꿔 다른 시험 API 로 붙는다. Preview 와 묶음의 화면이 같다 (R14). 첫 화면까지 3 초 미만 (HC10)           | 외부 요청이 남으면 Implemented 로 올리지 않는다                                  |

### Live Exercise

(Implemented 승격 시 기재)

## Consequences

### Positive

- 만든 화면이 저장되는 납품물이 된다. 고객은 폴더 하나를 웹서버에 올리고 파일 하나를 고친다.
- 게시 화면이 사내망에서 외부 요청 없이 열린다. Builder 의 게시 버튼으로 연 화면도 같이 고쳐진다.
- API 서버의 주소를 한 곳에서 바꾼다. 지금은 endpoint 마다 고쳐야 한다.
- 받은 묶음의 판과 온전함을 묶음 기록으로 확인한다.
- 게시 런타임이 자기 폴더에 닫혀, ADR-346 의 세 배포 형태가 같은 구조를 받는다.

### Negative

- 문서 스키마가 바뀐다. 옛 프로젝트가 열리지 않을 수 있다.
- Adobe Clean Spectrum 을 고를 수 없게 된다. S2 의 원래 서체와 같은 모양으로 볼 길이 없어진다.
- 일본어 · 중국어 문서가 전용 서체를 잃는다. 한자는 Preview 와 묶음에서 기기마다 다른 서체로 그려지고 Canvas 와 달라진다. 첫 출시의 언어가 아니라 받아들인다.
- Builder 의 배포물이 커진다 — 게시 런타임이 Builder 와 나누던 자산 (서체) 을 자기 폴더에 따로 갖는다.
- 묶음은 웹서버가 있어야 열린다. 파일을 직접 여는 방식은 되지 않는다.
- 고객의 API 가 화면과 같은 주소에 있거나 교차 출처를 허용해야 한다. 그렇지 못한 고객은 이 묶음을 쓸 수 없다 (제품 정의가 다시 열기로 한 경우다).
- 사이트 접근 설정 · sitemap · robots · redirect 는 여전히 묶음에 반영되지 않는다.
