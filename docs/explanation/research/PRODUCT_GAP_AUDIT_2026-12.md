# 제품 목적 대비 빠진 부분 점검

2026-12-30 · 기준 커밋 `4b77a0a388` · [제품 정의](../../PRODUCT.md)의 목적, 핵심 화면, 「지켜야 할 것」, 두 개념 (온톨로지 · Agent API) 에 저장소의 현재 상태를 대조했다.

> 이 점검 뒤 2026-12-30 에 범위 셋이 정해졌다 — 보는 사람의 권한은 읽기만, 납품은 서버 없는 정적 묶음, 첫 출시는 핵심 화면 여섯이다. 정본은 [제품 정의](../../PRODUCT.md#첫-출시) 의 「첫 출시」 와 「지켜야 할 것」 이다. 아래 본문은 결정 전의 기록이다.

## 결론

화면을 만드는 기능은 대부분 있다. 가장 크게 빠진 곳은 **만든 화면을 사내망 고객에게 납품해 운영하는 구간**이다.

- 납품물을 만드는 동작이 없고, 게시 화면이 외부 서체를 부르며, 보는 사람의 로그인과 권한이 없다.
- 핵심 화면 가운데 「요청과 승인」 은 부분만 되고 「출력 · 내보내기」 는 없다.
- AI 가 다룰 수 있는 범위가 좁고, 게시 화면 쪽에는 AI 가 쓸 면이 없다.
- 첫 출시의 범위와 완료 기준이 정해져 있지 않다.

## 조사 방법과 한계

- **코드와 ADR 을 읽어 판정했다.** Builder · Publish 를 실행하지 않았고 브라우저에서 확인하지 않았다. 테스트도 돌리지 않았다.
- 세 주제 (핵심 화면 · 납품과 운영 · AI 범위) 를 에이전트 셋이 나눠 조사했다. 아래 표의 판정과 수치는 그 보고다.
- 영향이 큰 여섯 가지는 조사와 별도로 코드를 다시 읽어 확인했다.

| 다시 확인한 사실                                                                         | 자리                                                                                                                         |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Publish 가 서체 스타일시트를 `fonts.googleapis.com` 에서 부른다                          | [App.tsx](../../../apps/publish/src/App.tsx) `injectGoogleFontsCss`                                                          |
| Publish 버튼은 프로젝트 JSON 을 blob 으로 만들어 새 탭을 연다 (저장되는 납품물이 아니다) | [openCatalogPublish.ts](../../../apps/builder/src/builder/main/openCatalogPublish.ts)                                        |
| 사이트 접근 설정 (`CatalogSiteAccess`) 을 읽는 코드가 게시 런타임에 없다                 | [types.ts](../../../packages/shared/src/catalog/document/types.ts) · `apps/publish/src` 검색 0                               |
| endpoint 요청은 헤더를 문서 값 그대로 보내고 `executionMode: "server"` 는 오류로 끝난다  | [executeCollectionEndpoint.ts](../../../packages/shared/src/collections/executeCollectionEndpoint.ts) `buildEndpointRequest` |
| 게시 런타임에 CSV · xlsx · 인쇄 코드가 없다                                              | `packages/shared/src` · `apps/publish/src` 검색 0                                                                            |
| 조건 prop 의 주체는 변수뿐이다 (`WHEN_SUBJECT_VARIABLE`)                                 | [validation.ts](../../../packages/shared/src/catalog/document/validation.ts)                                                 |

- 에이전트가 센 수치 (명령 72 중 40 등) 는 소스를 정적으로 센 값이고 다시 세지 않았다.
- 화면의 실제 품질 (좁은 폭의 Table · Gantt, 사내망에서 서체 요청이 실패할 때의 모양) 은 판단하지 않았다.

## 핵심 화면별 제작 가능 여부

코드 없이 만들 수 있고 게시 화면에서 동작하는지를 봤다.

| 항목            | 판정 | 근거                                                                                                                                                                                                                                                                                      | 빠진 것                                                                                                                |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 목록과 조회     | 있음 | [ADR-315](../../adr/completed/315-table-data-grid-state-model.md) · [320](../../adr/completed/320-filter-bar-runtime-condition-builder.md) · [284](../../adr/completed/284-data-view-filter-sort-group-query.md) · [loadCap.ts](../../../packages/shared/src/collections/view/loadCap.ts) | 서버가 조회 형식을 선언하지 않으면 1만 행까지 받아 브라우저에서 처리한다. 넘으면 표가 비고 사유만 나온다               |
| 현황판          | 있음 | [ADR-328](../../adr/completed/328-chart-layers-shared-coordinate-marks.md) · [343](../../adr/completed/343-relation-read-reverse-list-period-rollup-limit.md) · [352](../../adr/completed/352-chart-presentation-interaction-data.md)                                                               | 한계 등급 색은 Meter · ProgressBar 와 한계 필드 칸에만 적용된다. 데이터 조건으로 다른 요소의 모양을 바꾸는 규칙이 없다 |
| 상세와 입력     | 있음 | [ADR-339](../../adr/completed/339-page-item-title-breadcrumbs-tab-title.md) · [324](../../adr/completed/324-collection-manual-batch-save.md) · [325](../../adr/completed/325-collection-runtime-store-three-layers.md)                                                                    | 제출하는 endpoint 가 `/x/{id}` 같은 경로를 풀지 않는다. 행 단위 수정은 collection 저장 설정으로만 된다                 |
| 요청과 승인     | 부분 | [businessAction.ts](../../../packages/shared/src/collections/businessAction.ts) · [catalogPreviewInteractions.ts](../../../packages/shared/src/catalog/runtime/catalogPreviewInteractions.ts)                                                                                             | 행의 상태로 버튼을 숨기거나 막지 못한다 (누른 뒤 거절 알림). 확인 창이 브라우저 기본 창이다                            |
| 계층과 구성     | 있음 | [ADR-351](../../adr/completed/351-hierarchy-relation-kind-declared-on-collection.md) · [342](../../adr/completed/342-hierarchy-totals-lazy-children-spring-query-presets.md)                                                                                                              | 자식 지연 조회와 서버 합계는 endpoint 선언이 있어야 한다                                                               |
| 일정과 이력     | 있음 | [ADR-323](../../adr/completed/323-timeline-event-calendar-gantt.md) · [336](../../adr/completed/336-schedule-shared-layer-gantt-event-calendar.md) · 343                                                                                                                                  | 코드에서 빠진 것을 찾지 못했다                                                                                         |
| 출력 · 내보내기 | 없음 | [exportSvg.ts](../../../packages/shared/src/components/chart/explore/exportSvg.ts) · [tableCellSelection.ts](../../../packages/shared/src/catalog/runtime/tableCellSelection.ts)                                                                                                          | 있는 것은 차트 그림 저장과 표 칸 범위 복사뿐이다                                                                       |
| 역할별 화면     | 없음 | [types.ts](../../../packages/shared/src/catalog/document/types.ts) (`CatalogSiteAccess`)                                                                                                                                                                                                  | 로그인한 사람을 가리키는 변수 · 역할 조건 · 사용자별 토큰이 없다                                                       |
| 이동과 공통 틀  | 있음 | [ADR-340](../../adr/completed/340-app-frame-preset-header-content-area-mobile-nav.md) · [337](../../adr/completed/337-pages-system-collection-navigation-binding.md) · 339                                                                                                                | 빠진 것을 찾지 못했다                                                                                                  |
| 반응형          | 있음 | [App.tsx](../../../apps/publish/src/App.tsx)                                                                                                                                                                                                                                              | 폭 구간이 1280 · 768 고정 세 단계다                                                                                    |
| 다국어          | 부분 | [types.ts](../../../packages/shared/src/catalog/document/types.ts)                                                                                                                                                                                                                        | 사이트 언어는 하나다. 작성한 글자의 언어별 값과 보는 사람의 언어 전환이 없다 (컴포넌트 기본 글자만 en · ko)            |
| 알림과 갱신     | 있음 | [interactionRule.types.ts](../../../packages/shared/src/interactions/interactionRule.types.ts) · [catalogPreviewSession.ts](../../../packages/shared/src/catalog/runtime/catalogPreviewSession.ts)                                                                                        | 주기 조회만 있고 서버가 밀어 주는 갱신 (WebSocket · SSE) 은 없다                                                       |

## 납품과 운영

사내망 고객에게 넘겨 운영하려면 무엇이 필요한지를 봤다.

| 항목              | 현재 상태                                                                                                                                                                                                                                                                              | 판정 | 빠진 것                                                                                                                                                                       |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 납품물            | Publish 버튼은 새 탭을 연다 ([openCatalogPublish.ts](../../../apps/builder/src/builder/main/openCatalogPublish.ts)). 파일로 나가는 것은 프로젝트 zip · JSON 내보내기와 폴더 연결이다 ([useCatalogProjectFiles.tsx](../../../apps/builder/src/builder/main/useCatalogProjectFiles.tsx)) | 부분 | 배포 묶음을 내보내는 동작. 내보낸 파일에는 디자인 시스템 한 벌과 아이콘이 없다. base 경로가 `/composition/` 고정이다 ([vite.shared.ts](../../../apps/builder/vite.shared.ts)) |
| Preview 와의 차이 | 같은 런타임을 쓴다 ([catalogSession.ts](../../../apps/publish/src/catalogSession.ts)). 데이터를 받는 길과 서체가 다르다                                                                                                                                                                | 부분 | 운영 데이터와 서체 조건에서의 대조 검증                                                                                                                                       |
| 사내망            | 열 때마다 Google Fonts 를 부른다. 서체 선택지 둘과 ja · zh 는 `use.typekit.net` 을 부른다 ([spectrumFonts.ts](../../../packages/rendering/src/primitives/spectrumFonts.ts) · [spectrumLocaleFonts.ts](../../../packages/shared/src/catalog/runtime/spectrumLocaleFonts.ts))            | 부분 | 서체를 함께 싣거나 선택지에서 뺀다. 외부 요청 0 을 막는 게이트                                                                                                                |
| 보는 사람 인증    | 로그인 · 세션 · 토큰 코드가 없다. 접근 설정은 문서와 패널에만 있다. 라이선스는 Builder 만 검사한다 ([main.tsx](../../../apps/builder/src/main.tsx))                                                                                                                                    | 없음 | 접근 보호의 집행, 화면이 보는 사람의 신원과 역할을 읽는 길, 401 처리                                                                                                          |
| 운영 데이터       | 비밀 값은 Builder 브라우저의 보관소에만 있다 ([secretVault.ts](../../../apps/builder/src/builder/panels/datatable/utils/secretVault.ts)). 프록시는 개발 서버 전용이다 ([dataActions.ts](../../../apps/builder/src/builder/stores/utils/dataActions.ts))                                | 부분 | 운영에서의 인증 길, 서버 실행기나 프록시, 개발 · 운영 API 주소 전환                                                                                                           |
| 저장과 공유       | 원본은 브라우저 IndexedDB 다 ([storage.ts](../../../packages/shared/src/catalog/runtime/storage.ts)). 내보내기 · 가져오기, 폴더 연결 ([ADR-235](../../adr/completed/235-local-project-storage-v2-asset-store-directory-format.md)), 스냅샷이 있다                                      | 부분 | 서버 저장, 팀 공유, 게시본의 버전 기록                                                                                                                                        |
| 배포 대상         | GitHub Pages 데모 하나다 ([deploy.yml](../../../.github/workflows/deploy.yml)). [ADR-346](../../adr/346-one-source-three-targets-platform-adapter.md) 은 Accepted 이고 시작 전이다                                                                                                     | 부분 | 사내 서버용 설치 묶음과 절차. 빌드에 Rust · wasm-pack 이 필요해 인터넷이 되는 곳에서 만들어 옮겨야 한다                                                                       |
| CI                | 빌드와 배포만 한다. 테스트 · lint · 시각 비교는 로컬 전용이다 ([pre-push](../../../.githooks/pre-push))                                                                                                                                                                                | 부분 | CI 의 테스트 단계 — 테스트가 깨져도 main 에 올리면 배포된다                                                                                                                   |
| 사용자 문서       | `docs/` 는 개발 문서다. 도움말 메뉴의 튜토리얼 · 버전 항목은 자리만 있다 ([builderMenuStructure.ts](../../../apps/builder/src/builder/main/headerMenu/builderMenuStructure.ts))                                                                                                        | 없음 | 빌더 사용자 설명서, 설치와 운영 안내                                                                                                                                          |

## AI 가 다룰 수 있는 범위

「AI → 컴포넌트 스키마와 허용 동작 → catalog 명령 → `workspace.execute`」 가 한 벌의 공개 API 로 얼마나 가까운지를 봤다. 수치는 소스를 정적으로 센 값이다.

| 항목          | 현재 상태                                                                                                                                                                                                                                      | 판정 | 빠진 것                                                                                                    |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ---------------------------------------------------------------------------------------------------------- |
| 실행 경로     | 요소 도구 · 단축키 명령 · 데이터 변경이 모두 `workspace.execute` 한 step 으로 모인다 ([aiHost.ts](../../../apps/builder/src/builder/catalogRuntime/aiHost.ts) · [agentHost.ts](../../../apps/builder/src/builder/catalogRuntime/agentHost.ts)) | 갖춤 | 여러 동작을 한 transaction 으로 묶기 (지금은 하나씩이거나 나중에 합친다)                                   |
| 명령          | 명령 72 중 agent 가 부를 수 있는 것 40, 모두 인자가 없다 ([commandMeta.ts](../../../apps/builder/src/builder/config/commandMeta.ts) · [executeAgentCommand.ts](../../../apps/builder/src/services/agent/executeAgentCommand.ts))               | 부분 | 페이지 · 테마 · 레이아웃 · 대상 지정 이동 · 표 열 명령                                                     |
| 컴포넌트      | catalog type 210 중 만들 수 있는 것 175 ([definitions.ts](../../../apps/builder/src/services/ai/tools/definitions.ts))                                                                                                                         | 부분 | 부품 35. Chart · Gantt 를 만드는 테스트가 없다                                                             |
| 속성과 모양   | 필드 종류 38 중 25 ([manifest.ts](../../../apps/builder/src/services/ai/compiler/manifest.ts)). 색은 hex 만 받는다                                                                                                                             | 부분 | 바인딩 · 차트 레이어 · 필터 · 검증 규칙 등 13 종류, 토큰 참조                                              |
| 데이터        | 데이터 변경 16 중 9, 모두 승인 창을 거친다 ([dataProposalDispatcher.ts](../../../apps/builder/src/services/ai/data/dataProposalDispatcher.ts)). 규칙의 동작은 23 중 3 이다                                                                     | 부분 | 보기 · 필터 정의, 바인딩의 key 와 보기, 변수 쓰기                                                          |
| 페이지와 테마 | 페이지는 읽기만 된다. 디자인 시스템은 JSON 가져오기 하나다                                                                                                                                                                                     | 없음 | 페이지 만들기 · 지우기, 테마 지정, 레이아웃                                                                |
| 읽기          | 현재 페이지의 트리, 선택한 요소의 속성과 모양, 데이터 스키마, 규칙, 변수 ([aiReadHost.ts](../../../apps/builder/src/services/ai/aiReadHost.ts))                                                                                                | 부분 | 검증 오류, 테마 토큰, 다른 화면 폭, 계산된 크기                                                            |
| 모델          | 한 번에 프로그램을 만드는 경로는 Anthropic 전용이다 ([runtime.ts](../../../apps/builder/src/services/ai/compiler/runtime.ts)). 로컬 모델은 정확히 맞는 명령과 도구 19 개의 반복 호출을 쓴다                                                    | 부분 | 모델과 무관한 한 경로                                                                                      |
| 등록표        | 단축키 명령 · 데이터 명령 · 디자인 시스템 명령 · AI 패널 도구가 따로 등록된다. 외부 agent 의 진입점은 개발 빌드에만 있다                                                                                                                       | 부분 | 등록표 하나, 배포판의 진입점, 읽기 모델 하나                                                               |
| 게시 화면     | AI · agent 코드가 없다                                                                                                                                                                                                                         | 없음 | 전부 (Generative UI 분석 `generative-ui-audit-2026-12-30.md` 이 다루는 범위 — 이 점검 시점에 main 에 없다) |

## 목적 정의에서 빠진 것

- **첫 출시의 범위와 완료 기준이 없다.** 패키지 버전이 `0.0.0` 이고 릴리스 표시가 없다. 통합 단계가 언제 끝나는지 판단할 기준이 없다.
- **보는 사람의 권한이 「정해지지 않았다」 로 남아 있다.** 제품 정의의 업무 표에는 권한 관리와 요청 · 승인이 있다. 이 결정이 「내 결재함」, 역할별 메뉴, 사용자별 API 인증의 전제다.
- **「사내망에서 동작한다」 를 게시 화면이 지키지 못한다.** 위 「납품과 운영」 의 사내망 줄이다.
- **저장소 [README](../../../README.md) 가 옛 소개다.** 제품 정의와 대상 · 목적이 다르게 적혀 있다.

## 이미 알려진 남은 작업

- 열린 설계 일곱 건 — [ADR 현황](../../adr/README.md). 차트 확장 (352, 승격 결정 대기), 설치형 배포 (346), Figma 가져오기 (333), Blocks (329), 구조 미리보기 (311), 기기 안 AI 모델 (245, 보류), 샘플 세계 (355).
- 성능 게이트의 기준 초과, Canvas 와 Preview 의 남은 차이, 부하에서만 실패하는 테스트 — 로컬 인수인계 기록에 있다.

## 권장 순서

통합 단계 ([제품 정의](../../PRODUCT.md) 「지금 단계」) 의 기준으로 적었다. 결정이 아니라 제안이다.

1. **범위 결정** — 보는 사람의 권한을 제품에 넣는가, 납품은 어떤 형태인가, 첫 출시는 어디까지인가.
2. **납품 경로 닫기** — 배포 묶음 내보내기, 외부 요청 0, 운영 데이터 연결.
3. **요청과 승인 완성, 출력 · 내보내기.**
4. **샘플 세계 ([ADR-355](../../adr/355-sample-data-business-models.md)) 와 Agent API 통합.**
5. **CI 에 테스트 연결.**

## 확인하지 못한 것

- 내보낸 프로젝트 파일이나 연결한 폴더를 게시 화면으로 열었을 때의 실제 동작.
- 비밀 값 참조 (`{{secret.NAME}}`) 가 게시 화면에서 글자 그대로 전송되는지 — 코드 판독으로는 치환하는 곳을 찾지 못했다.
- 게시 화면에 각 컴포넌트가 실제로 설치되는지 — [ADR-353](../../adr/completed/353-publish-document-scoped-install.md) 과 그 테스트의 존재로만 봤다.
- 사이트 접근 설정을 호스팅 쪽에서 집행하는 길이 저장소 밖에 있는지.
- Column · Row · Tab 을 AI 가 요소 만들기로 넣을 때 받아들여지는지, AI 요청을 실제 모델로 끝까지 돌리는 테스트가 지금 통과하는지.
