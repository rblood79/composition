# ADR-339: 상세 페이지의 항목 제목 — Breadcrumbs 의 그 페이지 항목과 탭 제목이 페이지가 보여 주는 행의 제목을 읽는다

## Status

Implemented — 2026-12-11 (Phase 0 ~ 5 · G0 ~ G4). Accepted 2026-12-11 (사용자 `/execute-adr 339`, 설계 리뷰 [reviews/339.md](../reviews/339.md) Round 2 — pending 0). 제안 2026-12-10.

> **완료 검증 수리 (2026-12-11)** — [리뷰 Round 4](../reviews/339.md)의 제목 연결 없는 동적 부모 링크 갱신 누락을 수정했다. 제목 collection과 별개로 주소의 `params` 독자를 등록한다. 회귀 RED → GREEN · 인접 47개 · 실제 Builder/Publish live 23/23 · preflight 통과. [breakdown §8](../design/339-page-item-title-breadcrumbs-tab-title-breakdown.md)

> **Phase 4 · 5 끝 (2026-12-11)** — 탭 제목 (페이지 Title → 항목 제목 → 사이트 제목) · Code 보기 (`handle` · `<title>`) · Form 의 Item key 선택지 · live 19/19. 구현 판독 1 회: 재현되는 결함 1 (제목 필드 key 가 식별자가 아니면 Code 보기 Apply 가 페이지 Title 을 코드 글자로 덮음) 수리 + 원복 RED. [breakdown §8](../design/339-page-item-title-breadcrumbs-tab-title-breakdown.md)

> **Phase 3 끝 (2026-12-11)** — 사용자 결정 3 = 넣는다: 위의 `:이름` 페이지는 놓인 페이지의 경로에 그 이름이 모두 있으면 Breadcrumbs 에 들어가고 그 항목의 주소를 보이는 경로 값으로 만든다 (ADR-337 사용자 결정 1 을 Breadcrumbs 에 한해 바꿈 · 메뉴는 그대로). G2 (g) 통과. 다음은 Phase 4 (사용자 결정 4). [breakdown §8](../design/339-page-item-title-breadcrumbs-tab-title-breakdown.md)

> **Phase 2 끝 (2026-12-11)** — 상세 페이지의 Breadcrumbs 항목이 글 제목을 읽는다 (Canvas 첫 행 · Preview 보이는 행). 사용자 결정 2 = 불러오는 동안 페이지 이름 · 5 = 첫 행 표본. G2 (a) ~ (f) · (h) 통과, (g) 는 Phase 3 으로. 다음은 Phase 3 (사용자 결정 3). [breakdown §8](../design/339-page-item-title-breadcrumbs-tab-title-breakdown.md)

> **Phase 1 끝 (2026-12-11)** — `PageEntry.record` · 판정 함수 `catalogPageRecordOf` · 검증 · 표 · 필드 삭제와 경로 변경의 정리 · Page Settings 「Page item」. 사용자 결정 1 = 자동으로 찾는다. 시험 · 원복 RED 3/3 · live 5/5. 다음은 Phase 2 (사용자 결정 2 · 5). [breakdown §8](../design/339-page-item-title-breadcrumbs-tab-title-breakdown.md)

> **Phase 0 끝 (2026-12-11)** — 미확인 4 건 확정 · Code 보기는 걸림돌 확인 (모양은 Phase 4) · contract 는 올리지 않음 (102) · 기준선 재측정이 F12 와 같음 · 시험 5 (사실 2 PASS · 예상 실패 3). Decision 변경 없음. 다음은 Phase 1 (사용자 결정 1 필요). [breakdown §8](../design/339-page-item-title-breadcrumbs-tab-title-breakdown.md)

> 설계 수리 (2026-12-10): [리뷰 Round 2](../reviews/339.md)의 확인으로 Round 1 두 항목을 반영했다. 자동 판정은 행 선택의 세 값 전체를 상속하고, Breadcrumb 주소는 매개변수를 URI segment로 인코딩한다. 제품 구현과 사용자 결정 6건의 승인은 별개다.
>
> 설계 리뷰 닫힘 (실행자 선언, 2026-12-10): Round 1 MEDIUM 2 → Round 2 수리 검증 이슈 0 — pending 0 · CRITICAL/HIGH 0. 실행자가 두 수리를 코드와 대조했다 (`catalog/runtime/catalogPreviewRoute.ts` `matchCatalogRoute` 가 경로 값을 decode 한다 · 한 항목 연결은 자기 `{{ params.<이름> }}` 와 `fieldMap.value` 로 행을 고른다).

- 사용자 요청 (2026-12-10 — 설계안 끝의 「이 설계를 새 ADR로 작성할까요, 아니면 ADR-337의 후속 항목으로 진행할까요?」 에 「새 ADR로」). 방향을 정한 사용자 원문, 대화 순서대로:
  - 「Breadcrumbs 는 대부분의 페이지에 위치 정보로 들어가게 된다」 · 「일반적인 웹사이트,cms 사이트 의 위치정보를 Breadcrumbs 로 나타내지않나」 (ADR-337 후속 수리의 전제)
  - 「상세 페이지 Breadcrumbs의 마지막 항목에 페이지 이름 대신 실제 글 제목을 보여 주게 되는 것은 다른 레퍼런스가 존재하나」
  - 레퍼런스 비교와 권고 (자동으로 보여 주되 필드를 고를 수 있게 · 연결은 Page Settings 에) 뒤 「우리 쪽에 맞는 방식으로 설계안 작성해」
  - 설계안 뒤 「새 ADR로」
- 사용자가 아직 답하지 않은 것: 설계안의 「정할 것」 7 건. 1 번 (연결을 둘 곳) 은 이 ADR 의 채택 대안이고, 나머지 6 건은 아래 「사용자 결정 6 건」 이다. 권고안은 적었지만 승인된 것이 아니다.
- 선행 ADR 과의 관계 (fork 점검 4 질문 — 사용자가 이번 요청으로 직접 지시한 분리):
  1. **base / 응용**: [ADR-337](337-pages-system-collection-navigation-binding.md) (Pages 시스템 collection · Breadcrumbs = Home 에서 그 페이지까지의 조상 행) 이 base 다. 이 ADR 은 그 조상 행 가운데 상세 페이지의 글자와 주소를 읽는 시점에 바꾸는 응용이다. 탭 제목은 [ADR-286](286-catalog-single-source-data-site-settings.md) Decision 6 (페이지 `meta`) 이 base 다. 두 ADR 모두 대체하지 않는다.
  2. **schema 직교성**: 새 저장 값은 `PageEntry` 의 선택 필드 하나다. Pages collection 의 표식 entry · 시스템 열 · 행 투영은 바꾸지 않는다.
  3. **선행 전제 reverse 검증**: ADR-337 은 이 ADR 에 의존하지 않는다 (지금 코드가 그대로 동작한다). 이 ADR 은 337 의 사용자 결정 1 (「`:param` 페이지는 뺀다」) 을 Breadcrumbs 경로에 한해 바꾸자고 제안한다 — 의존 방향 반전이 아니라 사용자 결정 변경이라 아래 사용자 결정 3 으로 둔다. 메뉴 (Nav · SideNav) 의 결정 1 은 그대로다.
  4. 위 세 답을 이 절에 적은 뒤 리뷰에 들어간다.

## Context

### 도메인

**D1 · D2 · D3 는 바꾸지 않는다.** 대상은 문서 모델 (페이지 entry) 과 데이터 층의 행 읽기다.

- D1: Breadcrumbs 의 DOM · ARIA 는 RAC 그대로다 (현재 항목은 지금 `aria-current` 없이 그려진다 — Phase 0 확인, 이 ADR 이 바꾸지 않는 기존 상태).
- D2: 컴포넌트 prop 이 늘지 않는다. 새 값은 페이지 설정이다.
- D3: catalog rule 그대로다. 글자 길이가 달라져 접힘 (S2 넘침 규칙) 이 다시 계산될 뿐이다.
- 대칭: Canvas 와 Preview · Publish 가 같은 조상 행 계산 (`breadcrumbTrail`) 과 같은 행 읽기 (`catalogBoundRows`) 를 지난다. 이 ADR 이 바꾸는 글자도 그 안에서 바뀐다.

### 문제

상세 페이지 (`/blog/:id`) 는 주소마다 다른 글을 보여 주는데, 위치 정보와 탭 제목은 페이지 이름 하나다.

| 자리                                       | 지금                                  | 방문자가 기대하는 것             |
| ------------------------------------------ | ------------------------------------- | -------------------------------- |
| Breadcrumbs 마지막 항목                    | 「홈 › 블로그 › Post」                | 「홈 › 블로그 › 글 제목」        |
| 상세 페이지 아래 페이지 (`…/:id/comments`) | 「홈 › 블로그 › 댓글」 (글 항목 빠짐) | 「홈 › 블로그 › 글 제목 › 댓글」 |
| 브라우저 탭 제목                           | 페이지 Title 또는 사이트 제목         | 글 제목                          |

만드는 사람이 지금 할 수 있는 일은 없다. Breadcrumbs 의 항목은 Pages 행에서 만들어지는 반복 항목이라 한 항목만 따로 연결할 수 없고, 페이지 Title 은 글자 그대로 쓰인다.

### 코드 사실 (2026-12-10 조사, HEAD `1eea374abc` — 줄 번호는 Phase 0 에서 다시 맞춘다)

경로는 `packages/shared/src/` 기준이다.

- **F1 — 페이지는 표를 모른다.** `PageEntry` (`catalog/document/types.ts:1258`) 에는 `route` · `name` · `parentId` · `meta` 가 있고 collection 을 가리키는 값이 없다.
- **F2 — 상세 페이지의 행은 요소마다 읽는다.** 요소의 `binding.key` (`{{ params.id }}`) 를 `catalogBindingKey` (`catalog/runtime/stateTemplate.ts:299`) 가 풀어 한 행을 고른다. 패널은 Item key 글자 칸 하나이고 `Form` 에만 있다 (2026-10-24 사용자 결정 — Phase 2 에서 확인) (`apps/builder/src/builder/components/property/CollectionBinding.tsx:641-654`, placeholder `{{ params.id }}`). Canvas 는 주소가 없어 첫 행을 표본으로 그린다 (`keyedBindingCanvas.test.ts`).
- **F3 — Pages 행은 주소와 무관한 공용 값이다.** `pagesSystemRows` (`catalog/document/pagesSystem.ts`) 는 페이지 entry 가 같으면 같은 배열을 돌려주고, Canvas · 세션 · Code 보기가 같이 읽는다. `isDynamic` 은 경로에 `:이름` 이 있다는 표시다.
- **F4 — Breadcrumbs 의 행은 조상 사슬이다.** `breadcrumbTrail` (`catalog/runtime/compositionRoot.ts:2997`) 이 놓인 페이지의 `pagesSystemTrail` 을 메모리 값 `only` 로 넘긴다. 사슬에서 자기 위의 `:이름` 페이지는 빠진다 (`pagesSystem.ts` `pagesSystemTrail` — ADR-337 사용자 결정 1).
- **F5 — 항목의 글자와 주소는 행의 `name` · `route` 다.** `pagesRowTemplatePropsOf("{name}", "{route}")` (`apps/builder/src/builder/catalogRuntime/dataBindingCommand.ts:259-283`). 상세 페이지 항목의 주소는 지금 `/blog/:id` 글자 그대로다 (마지막 항목은 현재 항목이라 눌리지 않는다 — Phase 0 에서 DOM 으로 확인).
- **F6 — 탭 제목은 문서만 읽는다.** `useCatalogDocumentHead` (`catalog/runtime/documentHead.ts:282-303`) 가 `siteHead(graph, pageId)` (`catalog/runtime/siteMeta.ts:57`) 를 부른다. 세션에서 받는 것은 `graph` · `pageId` · 구독뿐이라 행 데이터에 닿지 못한다.
- **F7 — 주소가 바뀌면 `params` 독자만 다시 읽는다.** 세션이 `refreshState(new Set([CATALOG_PARAMS_ROOT]))` 를 부르고 (`catalog/runtime/catalogPreviewSession.ts:1014-1017`), `refreshState` 는 key 가 그 이름을 읽는 연결과 템플릿 record 를 다시 고른다 (`compositionRoot.ts:3940-3960` · `stateReaders` `:3924`). Breadcrumbs 는 지금 `params` 의 독자가 아니다.
- **F8 — 한 건 조회는 읽는 요소를 묻지 않는다.** `loadRouted` → `loadRoutedOne` (`catalogPreviewSession.ts:5204 · 5291`) 은 조회 endpoint 의 템플릿이 지금 주소로 풀리는 API collection 을 불러온다.
- **F9 — Code 보기.** 페이지 파일은 `useParams()` 를 쓰고 (`codeView/generate.ts:1087`), `<title>` 은 `meta.title` 글자다 (`generate.ts:3433-3444`). 문서 필드마다 코드 모양을 적는 표가 있다 (`codeView/fieldCoverage.ts:193-229`).
- **F10 — 표에는 「행의 이름이 되는 필드」 가 없다.** `CollectionEntry` 는 `keyField` 만 갖는다 (`displayField` · `titleField` 류 0 건).
- **F11 — 글자 길이가 바뀌면 접힘을 다시 잰다.** `settleBreadcrumbs` (`compositionRoot.ts:7180`). S2 넘침 규칙은 메뉴 접기 · 최대 4 항목이다 (로컬 skill `react-spectrum` 의 `Breadcrumbs.md` 「Overflow Behavior」). 긴 현재 항목의 말줄임은 설치 S2 소스에서 확인하지 않았다 (Phase 0).
- **F12 — 비용 기준선 (이 세션 실측, dev 5173 · headless).** 모든 페이지에 Breadcrumbs 가 있을 때 페이지 편집 한 번의 Breadcrumbs 읽기: 100 페이지 1.6 ~ 1.9 ms · 300 페이지 10 ~ 11 ms.

### 외부 패턴 (2026-12-10 조사)

| 제품                     | 마지막 항목의 글자   | 방식                                                                                        |
| ------------------------ | -------------------- | ------------------------------------------------------------------------------------------- |
| WordPress (Yoast)        | 글 제목              | 자동. 글마다 「Breadcrumbs Title」 로 짧은 제목을 따로 적을 수 있다                         |
| Drupal (Easy Breadcrumb) | 현재 페이지 제목     | 자동. 자르기 · 글자 바꾸기 설정                                                             |
| Webflow                  | 현재 CMS 항목의 Name | 만드는 사람이 마지막 링크의 글자를 Name 필드에 연결 (검색 결과의 설명만 확인 — 원문 미확인) |
| Wix                      | 코드로 넣은 값       | 편집기의 Breadcrumbs 는 동적 페이지에 넣을 수 없다                                          |
| React Router             | 불러온 데이터의 값   | 경로마다 `handle` 함수가 loader 데이터로 글자를 정한다                                      |

출처: [Yoast](https://yoast.com/help/the-breadcrumbs-title-setting/) · [Easy Breadcrumb](https://www.drupal.org/project/easy_breadcrumb) · [Wix](https://support.wix.com/en/article/studio-editor-adding-and-customizing-breadcrumbs) · [Wix Velo](https://dev.wix.com/docs/velo/velo-only-apis/$w/breadcrumbs/items) · [React Router `handle`](https://reactrouter.com/how-to/using-handle).

두 축으로 갈린다 — 제목을 **자동** 으로 찾는가 (Yoast · Drupal), 만드는 사람이 **연결** 하는가 (Webflow · React Router). CMS 는 페이지가 곧 글이라 자동이 되고, 빌더는 페이지와 표가 따로라 연결이 필요하다.

### Hard constraints

- **HC1 — 단일 소스.** `pagesSystemRows` 의 결과와 저장되는 Pages 행 값은 바뀌지 않는다. 글 제목은 문서에 저장되지 않는다.
- **HC2 — 판정 하나.** 「이 페이지는 어느 표의 어느 필드를 제목으로 쓰는가」 를 답하는 함수가 하나이고, `PageEntry.record` 를 직접 읽는 곳은 그 함수와 문서 검증 · 명령뿐이다 (정적 게이트).
- **HC3 — 대칭.** 같은 문서에서 Canvas 와 Preview 의 Breadcrumbs 항목 수 · 순서가 같다. 값 (제목 글자 · 주소) 은 Canvas 가 표본이라 다를 수 있다 (설계된 비대칭 — F2 와 같은 규칙).
- **HC4 — 성능.** 상세 페이지 설정이 없는 프로젝트에서 F12 의 값이 늘지 않는다 (측정 오차 안). 설정이 있을 때 페이지 편집 한 번의 Breadcrumbs 읽기 증분은 프레임 예산 (60 Hz floor · 16.7 ms p95) 안에 든다.
- **HC5 — 변환 코드 0.** 새 필드가 없는 문서는 지금과 같게 동작한다. 이미 놓인 Breadcrumbs 를 바꾸는 코드는 없다 — ADR-337 Phase 4 로 처음 연결된 Breadcrumbs 는 `isDynamic = false` 보기를 갖고 있어 상세 페이지 항목 자체를 거르므로, 그 보기를 지우거나 다시 놓아야 제목이 나온다 (2026-12-10 수리 뒤에 놓은 것은 보기가 없다).
- **HC6 — 쓰기 없음.** 제목을 읽는 길은 Preview 의 행 편집 · 저장 · 요청 payload 에 아무것도 더하지 않는다.

## Alternatives Considered

### 대안 A: 지금대로 둔다 (페이지 이름)

- 설명: 상세 페이지의 항목은 페이지 이름이다. 글 제목이 필요하면 Breadcrumbs 를 Pages 에서 떼고 항목을 손으로 놓는다 (Wix 의 「코드로」 에 해당).
- 위험: 기술(L) / 성능(L) / 유지보수(L) / 마이그레이션(L)
- 한계: 손으로 놓은 Breadcrumbs 는 페이지 이동 · 이름 변경을 따라가지 않는다 (ADR-337 이 없앤 상태). 공통 레이아웃에 하나만 두는 구성이 깨진다. 탭 제목은 방법이 없다.

### 대안 B: 글자 칸에 템플릿을 적는다 (React Router `handle` 형)

- 설명: 페이지 Title 과 새 「Breadcrumb label」 칸이 `{{ }}` 템플릿을 받는다 (`{{ posts[params.id].title }}` 류).
- 위험: 기술(M) / 성능(L) / 유지보수(M) / 마이그레이션(L)
- 한계: 템플릿이 행을 고르는 문법은 지금 없다 (`{{ }}` 는 변수와 `params` 만 읽는다 — F2 의 행 고르기는 연결이 한다). 새 문법은 참조 색인 · 이름 변경 재작성 · Code 보기까지 닿는다. 사용자는 비개발자다 — 글자로 식을 적는 칸은 지금 Item key 하나로도 부담이다.

### 대안 C: Breadcrumbs 의 마지막 항목에 연결한다 (Webflow 형)

- 설명: Breadcrumbs 노드가 「현재 항목의 글자」 를 위한 한 항목 연결을 갖는다.
- 위험: 기술(M) / 성능(L) / 유지보수(**H**) / 마이그레이션(L)
- 한계: 공통 레이아웃의 Breadcrumbs 하나가 페이지마다 다른 표를 읽어야 하는데 연결은 노드에 하나다 — 상세 페이지 종류만큼 Breadcrumbs 를 따로 두거나 instance 마다 덮어써야 한다. 중간 상세 페이지 항목은 「마지막 항목」 이 아니라 닿지 않는다. 탭 제목은 Breadcrumbs 가 없는 페이지에서 읽을 곳이 없다. 같은 사실 (이 페이지 = 이 표의 한 행) 이 Breadcrumbs 마다 복제된다.

### 대안 D: 페이지가 선언하고, 비우면 페이지의 연결에서 찾는다 (CMS 의 자동 + 빌더의 연결)

- 설명: `PageEntry` 에 「이 페이지가 보여 주는 항목」 (표 · 제목 필드) 을 둔다. 비워 두면 그 페이지 안에서 `{{ params.… }}` 로 한 행을 읽는 연결이 가리키는 표에서 찾는다. Breadcrumbs 의 조상 행 계산과 탭 제목이 그 답 하나를 읽는다.
- 위험: 기술(M) / 성능(M) / 유지보수(L) / 마이그레이션(L)
- 한계: 문서 필드가 하나 늘고 (contract 를 올릴지는 Phase 0 에서 선례로 확인), Breadcrumbs 와 탭 제목이 상세 표의 독자가 되어 다시 읽기 경로가 늘어난다.

### Risk Threshold Check

| 대안 | HIGH+ | 판정                                                                                                                                                                                                                                         |
| ---- | :---: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A    |   0   | 위험은 없지만 문제를 풀지 않는다                                                                                                                                                                                                             |
| B    |   0   | 새 문법이 필요하고 사용자 유형에 맞지 않는다                                                                                                                                                                                                 |
| C    |   1   | 유지보수 HIGH — 연결이 Breadcrumbs 마다 복제되고 (`NodeEntry.binding` 은 노드당 하나 · 레이아웃 instance 는 `descendantOverrides` 로만 다르게 할 수 있다 · 탭 제목 `documentHead.ts` 는 Breadcrumbs 를 읽을 수 없다) 중간 항목에 닿지 않는다 |
| D    |   0   | 채택                                                                                                                                                                                                                                         |

HIGH 가 없는 대안이 있어 루프를 더 돌지 않는다.

## Decision

**대안 D 를 채택한다.** 페이지가 「보여 주는 항목」 을 선언하고, 비우면 페이지의 연결에서 찾는다.

> 구현 상세: [339-page-item-title-breadcrumbs-tab-title-breakdown.md](../design/339-page-item-title-breadcrumbs-tab-title-breakdown.md)

### 1. 페이지의 항목 선언

- `PageEntry.record` (선택): 표 (`collectionId`) · 제목 필드 (`titleFieldId`) · 행을 고르는 경로 이름 (`param`) · 행을 찾는 필드 (`keyFieldId`). 네 값 모두 선택이다.
- 대상은 경로에 `:이름` 이 있는 페이지다. 다른 페이지에 쓰면 문서 검증이 거절한다. Pages 시스템 collection 은 대상이 될 수 없다.
- `param` 을 비우면 유일한 자동 후보의 매개변수를 상속한다. 자동 후보가 없고 표를 명시한 경우에만 경로의 마지막 `:이름` 을 기본값으로 쓴다. 모호한 자동 후보를 마지막 이름으로 대체하지 않는다. 경로를 고쳐 그 이름이 사라지면 `param` 을 같은 step 에서 비우고, 경로에 `:이름` 이 하나도 남지 않으면 `record` 전체를 비운다 (검증이 그 경로 편집을 거절하지 않게).
- 행을 찾는 필드는 한 항목 연결과 같은 순서다 — 한 항목 연결은 연결의 `fieldMap.value`, 없으면 표의 key 필드로 행을 찾는다 (`collections/resolveCollectionItems.ts` `resolveFieldRoles` · `catalog/runtime/dataBinding.ts` 의 `row.key === ref.key`). 그래서 `keyFieldId` 를 비우면 유일한 자동 후보의 실제 key 필드를 상속하고, 자동 후보 없이 표를 명시한 경우에는 표의 key 필드이며, `/blog/:slug` 처럼 다른 필드로 찾는 페이지는 `keyFieldId` 가 그 필드다. 자동 (Decision 2) 은 찾은 연결의 `param` 과 실제 key 필드를 함께 이어받는다.
- 표를 지우면 그 표를 가리키는 `record` 를 같은 step 에서 비우고, 필드를 지우면 `titleFieldId` 만 비운다 (자동으로 돌아간다).
- 편집은 Page Settings 의 「Page item」 구획에서 한다 (Data source · Title field — Design 패널의 연결과 같은 고르기). 명령은 `updatePage` 다.

### 2. 판정 함수 하나 — 저장값과 자동

- shared 의 함수 하나가 답한다: 저장한 각 값이 우선이며, 비어 있는 값은 아래 자동 규칙으로 채운다.
- 자동 — 행 선택: 그 페이지에 놓인 노드 가운데 `binding.key` 가 그 페이지 경로의 `:이름` 을 읽는 연결에서 `(collectionId, param, keyFieldId)` 를 얻는다. key 필드는 `fieldMap.value` 또는 표의 key 필드로 정규화한다. 저장한 행 선택 값과 일치하는 후보만 남기고, 같은 세 값의 중복을 합친 뒤 하나일 때만 빈 값을 함께 상속한다. 같은 표라도 param 또는 key 필드가 다르면 모호하므로 답이 없다 (페이지 이름 그대로). 후보가 없으면 표를 명시한 경우에만 Decision 1 의 기본값을 쓴다. 제목 필드만 저장한 경우에는 표를 추측하지 않는다.
- 자동 — 제목 필드: key 가 `title` · `name` · `label` 인 필드, 없으면 첫 글자 필드.
- 패널은 자동으로 찾은 답을 칸의 placeholder 로 보인다 (「자동: Posts · title」). 페이지 Title 칸이 사이트 제목을 placeholder 로 보이는 것과 같은 모양이다.
- 자동을 둘지는 사용자 결정 1 이다.

### 3. 읽기 — 조상 행의 사본에 쓴다

- `breadcrumbTrail` 이 사슬의 상세 페이지마다 판정 함수의 답으로 한 행을 읽는다. 읽는 길은 한 항목 연결과 같다 (`catalogBindingKey` → 행 원본 → `catalogBoundRows`) — Preview 의 미저장 편집 · 계산 필드 · 참조 셀 · 한 건 조회가 그대로 적용된다.
- 주소를 풀 때는 decoded `params` 의 각 값을 `encodeURIComponent` 로 한 번 인코딩해 해당 `:이름` segment 를 대체한다. 경로 전체를 인코딩하거나 값을 다시 decode하지 않는다. `/blog/a%2Fb/comments` 에서 부모 링크는 `/blog/a%2Fb` 이며, `/`, `#`, `?`, `%` 가 든 값도 같은 항목으로 왕복해야 한다.
- 읽은 제목과 풀린 주소 (`/blog/:id` → `/blog/42`) 는 그 Breadcrumbs 의 행 **사본** 에만 쓴다. `only` 처럼 메모리에만 있는 값으로 넘기고, `pagesSystemRows` 와 문서는 건드리지 않는다 (HC1).
- 제목이 없으면 (불러오는 중 · 행 없음 · 빈 값) 페이지 이름이다. 불러오는 동안의 표시는 사용자 결정 2 다.

### 4. 중간 상세 페이지

- 자기 위의 `:이름` 페이지는, 그 경로의 `:이름` 이 모두 놓인 페이지의 경로에도 있을 때 사슬에 넣는다. 이름으로 판정하므로 Canvas 와 Preview 의 항목 수가 같다 (HC3).
- 이름이 하나라도 없으면 (부모와 어긋난 경로) 지금처럼 뺀다 — 열 주소를 만들 수 없다.
- ADR-337 사용자 결정 1 을 Breadcrumbs 에 한해 바꾸는 것이라 사용자 결정 3 이다. 메뉴는 그대로 뺀다.

### 5. 탭 제목

- 세션이 보이는 페이지의 항목 제목을 head 훅에 넘긴다. `siteHead` 는 문서만 읽는 함수로 둔다 (F6).
- 우선순위: 페이지 Title 입력값 → 항목 제목 → 사이트 제목 (사용자 결정 4).
- 페이지 Title 칸은 항목이 정해진 페이지에서 placeholder 로 「글 제목 (자동)」 을 보인다.

### 6. Canvas

- 주소가 없으므로 그 표의 첫 행을 표본으로 쓴다 — 같은 페이지의 한 항목 연결이 보이는 행과 같다 (F2). 주소는 `:이름` 그대로 둔다 (Canvas 는 이동하지 않는다).
- 설계된 비대칭이다. Canvas 에 페이지 이름을 둘지는 사용자 결정 5 다.

### 7. 다시 읽기

- Breadcrumbs 는 사슬에 상세 페이지가 있을 때 `params` 와 그 표의 독자다. 주소 변경 · 행 도착 · 행 편집 · 표 정의 변경이 그 Breadcrumbs 를 다시 읽게 하고, 글자가 바뀌면 접힘도 다시 잰다 (F11).
- 판정의 답이 바뀌는 문서 편집도 다시 읽게 한다 — Page Settings 의 「Page item」 편집, 그리고 자동의 근거인 연결의 추가 · 삭제 · key 변경. 대상은 그 상세 페이지의 Breadcrumbs 와 그 아래 페이지 (다른 root) 의 Breadcrumbs 다. Canvas 에서도 같다.
- 페이지에 그 표를 읽는 요소가 없어도 제목이 나와야 한다 — 템플릿 endpoint 의 한 건 조회는 읽는 요소를 묻지 않는 것으로 읽었지만 (F8) 실행으로 확인하지 않았다 (Phase 0 에서 시험으로 고정). 목록 조회만 있는 표의 한계는 한 항목 연결과 같다 (breakdown Phase 0 에서 확인).

### 8. Code 보기

- 새 페이지 필드는 코드 모양을 갖는다 — 경로 정의의 `handle` (React Router 의 같은 용도) 에 표와 제목 필드를 적고, 페이지의 `<title>` 이 그 값을 읽는 코드로 나온다. Breadcrumbs 코드는 뺀다 (사용자 답 2026-12-11 — Code 보기의 Pages Breadcrumbs 는 조상 사슬을 표현하지 않고 모든 페이지를 나열한다. ADR-337 부터의 상태라 필요하면 그것과 함께 다룬다). `fieldCoverage` 에 등록한다. 정확한 모양은 Phase 0 에서 ADR-296 의 어휘 규칙과 대조해 정한다.

### 9. Item key 의 선택지

- Item key 칸 (`Form` 에만 있다) 에 「이 페이지의 항목」 선택지를 더한다. 고르면 지금과 같은 글자 (`{{ params.<이름> }}`) 가 저장된다 — 저장 형태는 바뀌지 않는다. 넣을지는 사용자 결정 6 이다.

### 범위 밖

- **Nav · SideNav**: 메뉴는 주소 하나로 열 수 있는 페이지의 목록이다. 상세 페이지는 계속 빠진다.
- **설명 · SNS 이미지**: 필드 선택이 각각 필요한 다른 설정이다. 그리고 Publish 는 실행 뒤에 head 를 쓰므로 검색 · SNS 수집기가 그 값을 읽지 못한다 — 서버에서 그리는 Publish 가 생길 때 의미가 생긴다.
- **항목마다 짧은 제목 (Yoast 「Breadcrumbs Title」)**: 제목 필드를 다른 필드로 고르면 같은 일을 한다. 따로 두지 않는다.
- **두 단계 읽기**: 제목 필드는 그 표 자신의 필드다. 참조 대상의 필드 (ADR-338 의 파생 셀) 는 고르지 않는다.
- **요소의 「현재 항목」 연결**: 요소가 페이지의 선언을 읽어 행을 고르는 새 연결 형태는 만들지 않는다. Decision 9 는 같은 글자를 대신 적어 줄 뿐이다.

### 위험 수용 근거

- 문서 필드 추가는 선택 필드 하나이고 없을 때 지금 동작이라 되돌리기 쉽다.
- 다시 읽기 경로가 늘지만, 기존 두 색인 (`params` 독자 · 표의 독자) 에 Breadcrumbs 를 등록하는 것이지 새 갱신 기구가 아니다.
- 읽기 비용은 사슬에 상세 페이지가 있는 Breadcrumbs 에만 붙는다 (HC4).

### 기각 사유

- **A**: 탭 제목과 중간 항목에 방법이 없고, 손으로 놓은 Breadcrumbs 는 ADR-337 이 없앤 상태로 돌아간다.
- **B**: 행을 고르는 템플릿 문법을 새로 만들어야 하고, 글자로 식을 적게 한다.
- **C**: 유지보수 HIGH — 같은 사실이 Breadcrumbs 마다 복제되고, 레이아웃에 하나만 두는 구성 · 중간 항목 · 탭 제목에 닿지 않는다.
- **D 의 변형 「페이지 본문 노드의 한 항목 연결을 재사용」**: 본문 노드에 연결을 두면 새 필드가 없지만, 제목 필드를 둘 곳이 없고 (연결의 `fieldMap` 은 그 노드의 표시 역할이다) 레이아웃 페이지의 본문은 레이아웃 instance 라 연결의 뜻이 달라진다. 자동 (Decision 2) 이 같은 편의를 준다.

### 사용자 결정 6 건 (execute-adr 가 해당 Phase 에서 묻는다)

1. **설정이 비었을 때 자동으로 찾는가** — 권고: 찾는다. 답을 Page Settings 에 보인다. (대안: 고른 페이지에서만 동작) → **답 (2026-12-11): 자동으로 찾는다**
2. **불러오는 동안의 표시** — 권고: 페이지 이름을 보이다가 제목으로 바뀐다. (대안: 빈 자리) → **답 (2026-12-11): 페이지 이름**
3. **중간 상세 페이지를 Breadcrumbs 에 넣는가** — 권고: 넣는다. ADR-337 사용자 결정 1 을 Breadcrumbs 에 한해 바꾼다. → **답 (2026-12-11): 넣는다**
4. **탭 제목 우선순위** (**답 2026-12-11: 권고안**) — 권고: 페이지 Title 입력값 → 항목 제목 → 사이트 제목. (대안: 항목 제목이 Title 입력값보다 먼저)
5. **Canvas 의 표시** — 권고: 첫 행 표본. (대안: 페이지 이름) → **답 (2026-12-11): 첫 행 표본**
6. **Form 의 Item key 에 「이 페이지의 항목」 선택지** — 권고: 넣는다. → **답 (2026-12-11): 넣는다**

## Risks

| ID  | 위험                                                                                                                                                                      | 심각도 | 대응                                                                                                                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | 낡은 제목 — 주소 변경 · 행 도착 · 행 편집 · 표 삭제 · 「Page item」 편집 · 자동의 근거인 연결 변경 뒤 Breadcrumbs (그 페이지와 아래 페이지) 나 탭 제목이 앞의 답을 보인다 |  MED   | Decision 7 의 독자 등록 · G2 시험 (여섯 경우 각각) · G4 live (`/blog/1` → `/blog/2`)                                                                |
| R2  | 판정이 갈린다 — 패널 · Canvas · 세션 · Code 보기가 다른 표나 필드를 답한다                                                                                                |  MED   | 판정 함수 하나 (HC2) · G1 정적 게이트                                                                                                               |
| R3  | 자동이 틀린 필드를 고른다 (`name` 이 작성자 이름인 표)                                                                                                                    |  MED   | 답을 패널에 보이고 고를 수 있다 · Canvas 가 표본을 그린다 · 사용자 결정 1                                                                           |
| R4  | 모든 페이지의 Breadcrumbs 가 상세 표를 읽어 편집 비용이 는다                                                                                                              |  MED   | 사슬에 상세 페이지가 있는 Breadcrumbs 만 읽는다 · G2 측정 (HC4)                                                                                     |
| R5  | 제목이 저장 · 전송에 섞인다 (행 사본의 글자가 Pages 행이나 요청으로)                                                                                                      |  MED   | 사본에만 쓴다 (Decision 3) · G2 시험 (`pagesSystemRows` 결과 불변 · Preview 편집 뒤 payload 에 새 값 0)                                             |
| R6  | 긴 제목이 Breadcrumbs 를 넘친다                                                                                                                                           |  LOW   | 설치 S2 에 현재 항목 말줄임이 없어 rule 을 더하지 않는다 (Phase 0 확인 — 값은 D3, S2 그대로)                                                        |
| R7  | ADR-337 로 놓은 Breadcrumbs 의 결과가 달라지거나, `isDynamic = false` 보기를 가진 옛 Breadcrumbs 에서 제목이 나오지 않아 고장으로 보인다 (HC5)                            |  LOW   | 설정 · 자동 대상이 없는 페이지는 지금 그대로 · G2 에서 `adr337-g3-live.mjs` 회귀 · 그 보기를 가진 Breadcrumbs 의 Data source 에 안내 문구 (Phase 2) |
| R8  | 제목이 불러와지며 글자가 바뀌어 접힘이 한 번 흔들린다                                                                                                                     |  LOW   | 사용자 결정 2 · 접힘은 같은 다시 읽기에서 한 번만 다시 잰다                                                                                         |

잔존 HIGH 위험 없음.

## Gates

측정 5 질문 (`measurement-validity.md`): 대상 = 실제 Builder 문서 (공통 레이아웃에 Breadcrumbs 하나 · 상세 페이지 · 그 아래 페이지). 불리 케이스 = 행 없음 · 불러오는 중 · 제목 빈 값 · 표 둘을 읽는 페이지 · 부모와 어긋난 경로 · 300 페이지. 대조군 = 같은 문서의 설정 전 (F12 의 측정). oracle = 글자와 주소는 손으로 적은 작은 표의 기대값, 화면은 Preview · Publish 의 DOM 과 Canvas record 를 따로 읽는다. 측정 조건 = dev 서버 (F12 와 같은 조건 — 변경 전후를 같은 빌드로) · headless · 보이는 탭 · 4x CPU throttle 환산 병기.

| Gate | 시점      | 통과 조건                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 실패 시 대안                                                   |
| ---- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| G0   | Phase 0   | F1 ~ F12 를 현재 줄로 재대조 · 미확인 5 건 확정 (현재 항목의 주소 DOM · S2 긴 항목 · 목록 조회만 있는 표의 한 건 읽기 · 읽는 요소 없는 페이지의 한 건 조회 · Code 보기 모양) · contract 를 올릴지 · 기준선 재측정 (F12 조건)                                                                                                                                                                                                                                                                                       | 확정 결과로 Decision 을 고치고 리뷰에 알린다                   |
| G1   | Phase 1   | 문서 검증 (대상 아닌 페이지 · Pages collection · 없는 표 · 없는 필드 거절) · 표 · 필드 삭제와 경로 변경이 같은 step 에서 `record` 를 정리 (`:이름` 이 없어지는 경로 편집은 `record` 전체) · `PageEntry.record` 직접 읽기가 허용 목록 밖에 0 (정적) · 자동 판정 시험 (표 하나 · 둘 · 없음 · 같은 표의 서로 다른 param/key 필드 충돌 · 동일 후보 중복 · 명시값 우선 · 후보 없는 명시 표의 기본값 · 마지막 이름이 아닌 param 상속) · 원복 RED                                                                         | —                                                              |
| G2   | Phase 2·3 | (a) 네 상태의 글자 (읽음 · 불러오는 중 · 행 없음 · 빈 값) (b) R1 의 여섯 경우에 다시 읽기 (Canvas · Preview) (c) HC1 · HC6 — `pagesSystemRows` 결과 불변 · payload 에 새 값 0 (d) HC3 — Canvas 와 Preview 의 항목 수 · 순서 (e) HC4 — 설정 없는 문서의 F12 값 불변 · 설정 있는 문서의 증분 p95 가 프레임 예산 안 (f) ADR-337 live 회귀 (h) `keyFieldId` 가 다른 필드인 페이지의 행 찾기 (g) `/`, `#`, `?`, `%` 를 포함한 param의 부모 주소 생성·라우팅 왕복 및 마지막 이름이 아닌 param을 읽는 본문·제목의 행 일치 | (e) 가 넘으면 사슬의 상세 페이지 읽기를 페이지 단위로 기억한다 |
| G3   | Phase 4   | 탭 제목 우선순위 시험 · 주소 변경 뒤 탭 제목 · Code 보기 출력 (`handle` · `<title>`) 과 `fieldCoverage` 등록                                                                                                                                                                                                                                                                                                                                                                                                       | —                                                              |
| G4   | Phase 5   | live (실제 Builder): Posts 표 + `/blog/:id` + `/blog/:id/comments` + 레이아웃의 Breadcrumbs. Page Settings 자동 표시 → 필드 변경 → Canvas 표본 · Preview · Publish 의 글자와 주소 · `/blog/1` → `/blog/2` 이동 · 예약문자 항목의 중간 Breadcrumb 클릭 후 같은 행 유지 · 여러 param 경로에서 본문·제목 일치 · 탭 제목 · 없는 id · page error 0 · `pnpm codex:preflight` · `pnpm docs:stale-symbols`                                                                                                                 | —                                                              |

### Live Exercise

2026-12-11 수리 재검증 · Playwright headed Chrome · dev 5173 · CPU throttle 설정 없음: `adr339-live.mjs` **23/23**, page error 0. 기존 19건과 함께 제목 연결 없는 동적 부모의 주소가 `p1 → p2 → a/b` 이동마다 갱신되고, 부모 Breadcrumb 클릭 뒤에도 `/bare/a%2Fb`로 같은 항목을 여는 것을 확인했다. 근거: `.agent/runs/20261211-adr339-parent-link-fix/live/results.json`.

2026-12-11 · 실제 Builder (dev 5173 · headless Chrome · en-US · CPU throttle 없음) · `apps/builder/scripts/adr339-live.mjs` — 19/19, page error 0.

- Page Settings 「Page item」 의 자동 답 · 제목 필드 변경 · 새로고침 뒤 유지 · `:이름` 없는 페이지에는 없음 · 옛 조건이 남은 Breadcrumbs 의 안내.
- Canvas 첫 행 표본 · Compare mode Preview 의 보이는 항목 · 하위 페이지의 중간 항목 (`a/b` key 의 링크를 눌러 같은 항목) · 탭 제목 · Page title 칸의 「Item title (auto)」.
- Form 의 Item key 에서 「이 페이지의 항목」 고르기 · 공용 레이아웃의 Breadcrumbs.
- Publish 창: 글자와 주소 · 다른 항목으로 이동 · 탭 제목 · 없는 id 는 페이지 이름 · 두 param 경로에서 본문 · 제목 일치.
- ADR-337 live (`adr337-g3-live.mjs`) 38/38.

## Consequences

### Positive

- 상세 페이지의 위치 정보와 탭 제목이 글 제목이 된다. 공통 레이아웃의 Breadcrumbs 하나로 된다.
- 중간 상세 페이지 항목이 열 수 있는 주소와 함께 나온다.
- 「이 페이지 = 이 표의 한 행」 이 문서에 한 번 적힌다. 뒤에 같은 사실을 읽을 자리 (설명 · 이미지 · 요소 연결) 가 생기면 그 선언을 읽는다.
- 비워 두어도 동작한다 — 한 항목 연결로 상세 페이지를 만든 사용자는 아무것도 하지 않는다.

### Negative

- 문서 필드가 하나 는다 (contract 를 올릴지는 Phase 0) — 검증 · 명령 · Code 보기 · 패널이 그 필드를 안다.
- Breadcrumbs 와 탭 제목이 상세 표의 독자가 된다 — 다시 읽기 경로가 늘고 R1 을 시험으로 지켜야 한다.
- 자동 판정은 규칙이다 (필드 이름 순서) — 틀릴 수 있고, 패널이 답을 보여 주는 것으로 보완한다.
- ADR-337 사용자 결정 1 이 Breadcrumbs 와 메뉴에서 다르게 적용된다 (사용자 결정 3 이 「넣는다」 일 때).
