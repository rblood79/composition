# ADR-339 design breakdown — 상세 페이지의 항목 제목

> 본문: [ADR-339](../completed/339-page-item-title-breadcrumbs-tab-title.md). 이 문서는 구현 단위 · 파일 · 목록을 든다. 결정은 본문에 있다.
> 조사 기준: 2026-12-10, HEAD `1eea374abc`. 경로는 `packages/shared/src/` 기준 (다른 패키지는 전체 경로). 줄 번호는 Phase 0 에서 다시 맞춘다.

## 1. 범위와 fork 점검

- fork 4 질문의 답은 본문 Status 절에 있다 (사용자가 이번 요청으로 직접 지시한 분리).
- 넣는 것: 페이지의 항목 선언 (`PageEntry.record`) · 판정 함수 하나 (저장값 + 자동) · Page Settings 「Page item」 구획 · Breadcrumbs 조상 행 사본의 글자와 주소 · 중간 상세 페이지 · 탭 제목 · 다시 읽기 등록 · Code 보기 모양 · Item key 선택지.
- 넣지 않는 것: Nav · SideNav · 설명과 SNS 이미지 · 항목마다 짧은 제목 · 참조 대상 필드를 제목으로 · 요소의 새 연결 형태.

## 2. 읽고 쓰는 자리 (Phase 0 에서 freeze)

| #   | 자리                  | 파일 (지금)                                                                                                            | 지금                                 | 바뀌는 것                                                             |
| --- | --------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------- |
| 1   | 페이지 entry 형       | `catalog/document/types.ts` `PageEntry`                                                                                | 표를 가리키는 값 없음                | `record?: { collectionId?, titleFieldId?, param?, keyFieldId? }`      |
| 2   | 문서 검증 · 참조 색인 | `catalog/document/graph.ts`                                                                                            | —                                    | 대상 페이지 · 표 · 필드 검증, `referencedIds` 에 표 id                |
| 3   | 페이지 명령           | `catalog/commands/project.ts` `updatePage`                                                                             | 이름 · 경로 · 부모 · meta            | `record` 쓰기 · 경로 변경 때 `param` 정리                             |
| 4   | 표 · 필드 삭제        | 데이터 정의 명령 (`setDataEntries` 경로 — Phase 0 에서 위치 확정)                                                      | 연결 · 보기 정리                     | 그 표를 가리키는 `record` 정리 (같은 step)                            |
| 5   | 판정 함수 (새 파일)   | `catalog/document/pageRecord.ts`                                                                                       | —                                    | 저장값 + 자동. 읽는 곳 6 · 7 · 8 · 10 · 11 · 12 가 이것만 부른다      |
| 6   | 조상 행               | `catalog/document/pagesSystem.ts` `pagesSystemTrail`                                                                   | 자기 위 `:이름` 페이지 제외          | 이름이 모두 있는 조상은 포함 (사용자 결정 3)                          |
| 7   | Breadcrumbs 행 읽기   | `catalog/runtime/compositionRoot.ts` `breadcrumbTrail`                                                                 | `only: trail`                        | 상세 페이지의 한 행을 읽어 사본 값 (`cells`) 으로 넘김                |
| 8   | 행 읽기               | `catalog/runtime/dataBinding.ts` `catalogBoundRows` · `catalog/resolution/resolver.ts` `CatalogRowBinding`             | `only` (메모리 값)                   | `cells` (메모리 값 — 행 key → 필드 key → 값) 을 `only` 뒤에 사본에 씀 |
| 9   | 다시 읽기 색인        | `compositionRoot.ts` `refreshState` · `dataReaderSources` · `dataReaderRoots`                                          | key 연결 · 템플릿 record · 연결된 표 | 사슬에 상세 페이지가 있는 Breadcrumbs 를 `params` · 그 표의 독자로    |
| 10  | 탭 제목               | `catalog/runtime/documentHead.ts` · `catalogPreviewSession.ts`                                                         | `siteHead(graph, pageId)`            | 세션의 `pageItemTitle()` 을 훅이 읽고 우선순위 적용                   |
| 11  | Page Settings         | `apps/builder/src/builder/panels/properties/catalog/CatalogPageSection.tsx` · `CatalogPageMetaSection.tsx`             | 경로 · 부모 · 레이아웃 / Title       | 「Page item」 구획 · Title 칸 placeholder                             |
| 12  | Code 보기             | `codeView/files/app.ts` · `codeView/inverse/app.ts` · `codeView/generate.ts` `writeHead` · `codeView/fieldCoverage.ts` | `{path, element}` · `<title>` 글자   | 경로의 `handle` · `<title>` · Breadcrumbs 항목 · 등록                 |
| 13  | Item key 칸           | `apps/builder/src/builder/components/property/CollectionBinding.tsx`                                                   | 글자 칸                              | 「이 페이지의 항목」 선택지 (사용자 결정 6)                           |
| 14  | Publish               | `apps/publish/src/App.tsx`                                                                                             | 같은 세션 · head 훅                  | 코드 변경 없음을 확인 (shared 경로로 따라온다)                        |

## 3. 판정 규칙

- **저장값이 이긴다.** 행 선택의 `collectionId` · `param` · `keyFieldId` 와 제목의 `titleFieldId` 각각에 적용한다. 제목 필드만 저장해도 행 선택은 아래 자동 규칙으로 결정한다.
- **자동 — 행 선택 후보**: 그 페이지에 놓인 노드 (레이아웃 instance 의 slot 내용 포함, 레이아웃 template 자신의 노드는 제외) 의 `binding.key` 가 `{{ params.<p> }}` 통째이고 `<p>` 가 그 페이지 경로의 `:이름` 인 연결에서 `(collectionId, param=<p>, keyFieldId)` 를 얻는다. `keyFieldId` 는 `fieldMap.value`, 없으면 표의 key 필드로 정규화한다. 저장한 행 선택 값과 일치하지 않는 후보를 제외하고 동일한 세 값은 하나로 합친다.
- **자동 — 확정과 모호함**: 남은 후보가 하나이면 비어 있는 행 선택 값을 모두 상속한다. 둘 이상이면 같은 표라도 답이 없다. 후보가 없고 `collectionId` 를 명시했을 때만 빈 `param` 은 경로의 마지막 `:이름`, 빈 `keyFieldId` 는 그 표의 key 필드로 채운다. 후보가 없고 표도 명시하지 않았으면 답이 없다. 모호한 후보에 기본값을 적용하지 않는다.
- **자동 — 제목 필드**: key 가 `title` → `name` → `label` 순으로 처음 있는 필드. 없으면 schema 순서의 첫 글자 타입 필드 (key 필드 제외). 그것도 없으면 답이 없다.
- **행 고르기**: 확정한 `param` 의 값으로 확정한 `keyFieldId` 를 찾는다. `{{ params.<param> }}` 를 key 로, `keyFieldId` 를 `fieldMap.value` 로 가진 연결을 만들어 `catalogBindingKey` 와 행 원본에 넘긴다 — 새 조회 함수를 만들지 않는다.
- **반례 고정**: `/teams/:teamId/members/:memberId` 에서 Teams 본문 연결이 `{{ params.teamId }}` 이면 자동 제목도 `teamId` 를 읽는다. `/teams/t1/members/m2` 와 Teams 행 `t1=Design Team`, `m2=Other Team` 의 기대값은 본문·제목 모두 `Design Team` 이다. 같은 표의 `memberId` 연결을 추가하면 모호하므로 페이지 이름으로 돌아간다. 같은 `teamId` 연결을 복제하는 것은 모호하지 않다.
- **캐시**: 자동 판정은 페이지의 노드를 훑는다. 페이지 entry · 그 페이지 노드의 연결이 바뀔 때만 다시 계산한다 (Phase 2 에서 측정해 키를 정한다 — 후보: 문서 revision + 페이지 id).

## 4. Phase

### Phase 0 — 확인 · 기준선 (G0)

- §2 표와 본문 F1 ~ F12 를 현재 줄 번호로 맞춘다.
- 미확인 5 건을 확정하고 §8 에 적는다.
  - 그 표를 읽는 요소가 없는 상세 페이지에서 템플릿 endpoint 의 한 건 조회가 도는지 (`loadRoutedOne`) 를 시험으로 고정한다.
  - 현재 항목의 주소: Preview 의 `/blog/:id` 에서 마지막 Breadcrumb 의 DOM (`href` · `aria-current` · 눌림 여부).
  - 긴 현재 항목: 설치 S2 `Breadcrumbs` 소스의 현재 항목 말줄임 · 최대 폭. 우리 rule 과 대조.
  - 목록 조회만 있는 API 표에서 한 항목 연결이 창 밖의 행을 읽는지 (제목도 같은 한계를 갖는다).
  - Code 보기: ADR-296 의 어휘 표와 역편집 규칙에서 경로 `handle` 이 받아들여지는지. 안 되면 다른 모양을 정해 본문 Decision 8 을 고친다.
- contract: `PageEntry` 에 선택 필드가 늘면 버전을 올려야 하는지 확인한다 (지금 `LIBRARY_CONTRACT_VERSION` 102 — 선택 필드 추가의 선례를 찾는다).
- 기준선: F12 조건 (모든 페이지에 Breadcrumbs · 25 · 100 · 300 페이지 · 페이지 편집 한 번의 Breadcrumbs 읽기) 을 같은 스크립트로 다시 잰다.
- 실패하는 시험으로 고정 (`it.fails`): 상세 페이지의 마지막 항목 글자 = 행의 제목 · 중간 상세 페이지 항목 · 탭 제목.

### Phase 1 — 선언 · 판정 · 패널 (G1)

- `PageEntry.record` · 문서 검증 · `updatePage` · 표와 필드 삭제 · 경로 변경의 정리.
- `pageRecord.ts` 판정 함수와 정적 게이트 (`record` 직접 읽기 허용 목록).
- G1: §3 반례의 param 상속 · 동일 후보 중복 · 같은 표의 param/key 필드 충돌 · 명시값으로 후보 제한 · 후보 없는 명시 표의 기본값을 시험으로 고정한다.
- Page Settings 「Page item」 구획: 경로에 `:이름` 이 있을 때만 보인다. Data source · Title field 는 Design 패널의 고르기를 그대로 쓴다. 자동 답은 placeholder.
- 사용자 결정 1 (자동) 을 이 Phase 앞에서 묻는다.

### Phase 2 — Breadcrumbs 마지막 항목 (G2 일부)

- `CatalogRowBinding.cells` 와 `catalogBoundRows` 의 사본 쓰기.
- `breadcrumbTrail`: 사슬의 상세 페이지마다 행을 읽어 `name` · `route` 를 `cells` 로.
- 다시 읽기 등록 (§2 의 9) · 접힘 다시 재기. 문서 편집으로 판정의 답이 바뀔 때 (「Page item」 편집 · 자동의 근거인 연결의 추가 · 삭제 · key 변경) 그 페이지와 아래 페이지 root 의 Breadcrumbs 를 다시 읽는다.
- `isDynamic = false` 보기를 가진 옛 Breadcrumbs: 상세 페이지 항목이 걸러져 제목이 나오지 않는다. 바꾸는 코드는 두지 않고 (변환 코드 0), 그 Breadcrumbs 의 Data source 에 「이 조건이 상세 페이지를 거릅니다」 안내를 낸다.
- Canvas 표본 (사용자 결정 5) · 불러오는 동안 (사용자 결정 2) 을 이 Phase 앞에서 묻는다.

### Phase 3 — 중간 상세 페이지 (G2 일부)

> 순서 조정 (2026-12-11): 현재 항목에는 `href` 가 없어 (Phase 0) 주소를 읽는 곳은 중간 상세 페이지뿐이다. 주소 풀기와 G2 (g) 를 Phase 2 에서 여기로 옮긴다. 사용자 결정 3 이 「넣지 않는다」 면 주소 풀기는 만들지 않는다.

- 주소 풀기: 경로의 각 `:이름` segment 를 `encodeURIComponent(params[이름])` 으로 바꾼다. router가 이미 decode한 값을 한 번만 인코딩하며 경로 전체를 인코딩하지 않는다. 값이 없으면 (Canvas) 그대로 둔다.
- G2 주소 oracle: `/blog/a%2Fb/comments`, `/blog/a%23b/comments`, `/blog/a%3Fb/comments`, `/blog/a%25b/comments` 의 부모 링크는 각각 마지막 `/comments` 만 빠진 주소다. 생성한 링크를 현재 router로 다시 읽어 원래 decoded param (`a/b`, `a#b`, `a?b`, `a%b`) 과 같음을 확인한다. §3의 다중 param 반례도 실제 본문·제목 소비 경로에서 확인한다.
- 사용자 결정 3 을 묻는다. 「넣는다」 면 `pagesSystemTrail` 의 제외 조건을 이름 판정으로 바꾼다.
- 옛 Breadcrumbs 의 `isDynamic = false` 보기는 중간 상세 페이지도 거른다 — Phase 2 의 안내가 같이 덮는다.

### Phase 4 — 탭 제목 · Code 보기 (G3)

- 세션 `pageItemTitle()` · head 훅의 우선순위 (사용자 결정 4).
- Page Title 칸 placeholder.
- Code 보기 모양과 `fieldCoverage`.

### Phase 5 — Item key 선택지 · live · 종결 (G4)

- 사용자 결정 6 을 묻는다.
- G4: 예약문자 항목의 중간 Breadcrumb를 실제 클릭해 같은 행이 열리는지, §3의 다중 param 페이지에서 본문·제목이 일치하는지 확인한다.
- live 스크립트 `apps/builder/scripts/adr339-live.mjs` (새 파일 — `adr337-g3-live.mjs` 의 진입 · 패널 조작을 따른다).
- README · CHANGELOG · 규칙 문서 (`data-interaction.md` §4 에 한 줄).

## 5. 성능 — G2 (e) 가 넘을 때

- 사슬에 상세 페이지가 없는 Breadcrumbs 는 행을 더 읽지 않는다 — 판정 함수를 부르지 않고 `isDynamic` 으로 먼저 거른다.
- 넘으면 상세 페이지의 한 행 읽기를 페이지 단위로 기억한다 (같은 step 의 모든 Breadcrumbs 가 같은 답을 쓴다 — `rowsById` 와 같은 모양).

## 6. 저장형

| 값                    | 형태                                         | 이름 변경 · 삭제                                                |
| --------------------- | -------------------------------------------- | --------------------------------------------------------------- |
| `record.collectionId` | collection entry id                          | 표 삭제 → `record` 비움                                         |
| `record.titleFieldId` | 필드 id (key 아님)                           | 필드 이름 변경은 영향 없음 · 삭제 → 그 값만 비움                |
| `record.keyFieldId`   | 필드 id — 생략 시 §3의 후보 상속·기본값 규칙 | 삭제 → 그 값만 비움                                             |
| `record.param`        | 경로의 `:이름` 글자                          | 경로에서 사라지면 비움 · `:이름` 이 하나도 없으면 `record` 전체 |
| Item key (요소)       | `{{ params.<이름> }}` — 지금과 같음          | 바뀌지 않음                                                     |

## 7. 사용자 결정 6 건

본문 「사용자 결정 6 건」 과 같다. 묻는 Phase: 1 → Phase 1 · 2, 5 → Phase 2 · 3 → Phase 3 · 4 → Phase 4 · 6 → Phase 5.

## 8. 기록

### Phase 0 — 2026-12-11, G0 통과

- **코드 사실**: 인용 파일 가운데 조사 뒤 바뀐 것은 `compositionRoot.ts` · `catalogPreviewSession.ts` 둘 (색 작업) — `breadcrumbTrail` 2997 · `refreshState` 3946 · `loadRouted` 5205 · `loadRoutedOne` 5292. 나머지 줄은 그대로다.
- **현재 항목의 DOM (F5)**: 상세 페이지의 마지막 항목은 `li[data-current="true"] > div.breadcrumb-current > span` — 링크와 `href` 가 없다 (`aria-current` 속성도 없다). 마지막 항목의 주소는 DOM 에 나가지 않으므로 주소 풀기는 중간 항목에만 보인다. 시험으로 고정.
- **긴 현재 항목 (R6)**: 설치 S2 1.8.2 `Breadcrumbs.tsx` 의 항목은 `flexShrink: 0` 이고 말줄임 · 최대 폭이 없다 (넘침은 조상 접기만). 우리 생성 CSS 도 `nowrap` 뿐이다. S2 그대로 두고 rule 을 더하지 않는다.
- **읽는 요소 없는 페이지의 한 건 조회 (F8)**: 템플릿 endpoint 는 그 표를 읽는 요소가 없어도 `/detail/p1` 진입 때 한 번 조회한다 (`collections` 는 문서의 모든 표). 시험으로 고정 — Decision 7 에 조회 등록은 필요 없다.
- **목록 조회만 있는 API 표**: 한 항목 연결은 세션이 가진 행에서 `row.key` 를 찾는다 (`dataBinding.ts` `catalogBoundRows` — 표시 창 앞). 쪽을 나누는 endpoint 는 불러온 쪽 밖의 행을 찾지 못한다 — 제목도 같고, 그때는 페이지 이름이다 (코드 근거, 시험 없음).
- **Code 보기 모양**: `fieldCoverage` 는 명령 `—` (파생 · 읽기 전용) 를 받는다. 다만 `codeView/inverse/app.ts` 의 경로 읽기는 `path` · `element` · `children` 밖의 속성을 `outside` 로 거절한다 — Phase 4 에서 `handle` 을 파생 속성으로 받게 해야 Apply 가 깨지지 않는다. `handle` 의 정확한 모양은 이 걸림돌을 같이 고치는 Phase 4 에서 정한다 (§2 12 번에 `codeView/inverse/app.ts` 추가).
- **contract**: 올리지 않는다 (102). 선택 필드만 더한 선례 `6547923d7e` (`PageEntry.originIds`). `validation.ts` 의 page `exact` 목록에 `record` 를 더한다 (Phase 1).
- **기준선** (dev 5173 · headless · CPU throttle 없음 · 모든 페이지에 Breadcrumbs · 30 편집 × 3 쌍): 페이지 편집 한 번의 Breadcrumbs 읽기 25 쪽 0.32 ~ 0.57 ms · 100 쪽 1.52 ~ 1.87 ms · 300 쪽 9.63 ~ 10.87 ms. F12 와 같다.
- **고정한 시험**: `apps/builder/src/preview/catalog/__tests__/adr339PageItemTitle.test.tsx` — 사실 2 PASS · 예상 실패 3 (마지막 항목 = `Detail` · 중간 항목 없음 · 탭 제목 빈 값 — `it` 로 바꿔 실패 이유를 확인).
- **Phase 2 에서 반드시 볼 것**: Breadcrumbs 의 `rowsRead` 기억 키는 `owner|kind|instancePath` 뿐이다 (`compositionRoot.ts` `breadcrumbTrail` 호출부). `rowRefresh` 가 `window` · `columns` 인 갱신은 앞 주소의 행을 돌려줄 수 있어, 주소가 바뀐 갱신이 그 기억을 지나지 않는지 시험으로 확인한다.

### Phase 1 — 2026-12-11, G1 통과

- **사용자 결정 1**: 설정이 비면 자동으로 찾는다 (권고안).
- **만든 것**: `CatalogPageRecord` (`catalog/document/types.ts`) · 판정 `document/pageRecord.ts` (`catalogPageRecordOf` — 답, `catalogPageItemChoices` — 패널의 저장값과 자동 답) · 문서의 마지막 검사 `document/pageRecordCheck.ts` · 정리 `commands/pageRecords.ts` (`setDataEntries`) 와 `updatePage` · `duplicatePage` · 패널 `CatalogPageItemSection.tsx` (경로에 `:이름` 이 있을 때만, lazy). 필드 참조는 연결의 `fieldMap` 과 같은 `data:field:<id>`.
- **설계와 달라진 것**: `ownedChildren` 을 `document/ownedChildren.ts` 로 옮겼다 (판정 모듈이 graph 를 import 하지 않게 — graph 는 다시 export). 패널에서 자동 표의 필드를 고르면 그 표도 같이 저장한다 (「제목 필드만 저장하면 표를 추측하지 않는다」 와 어긋나지 않게).
- **캐시 없음**: 자동 판정은 부를 때마다 그 페이지의 노드를 훑는다. 부르는 곳이 늘어나는 Phase 2 에서 G2 (e) 로 잰다.
- **참조 색인**: 페이지가 표를 가리키는 edge 가 늘었다. `removeWithReferrers` 의 호출처는 노드 · 정의 · 페이지 · interaction id 만 넘기고 표 id 는 넘기지 않아, 표 삭제는 `setDataEntries` 의 정리만 지난다.
- **G1**: `adr339PageRecord` 8 (두 표의 모호함 · param 상속 · 동일 후보 · 같은 표의 param/key 충돌 · 명시값 · 명시 표의 기본값 · 삭제와 경로 정리 · 거절 5 종) · `adr339OneJudge.static` (타입 검사기로 `PageEntry` 의 `record` 읽기를 가린다 — 가짜 파일 대조 · 실제 소스에 읽기를 넣은 RED 확인) · `adr339PageItemSection` · 원복 RED 3/3 (모호함 판정 · 삭제 정리 · 경로 정리). `keyFieldId` 로 실제 행을 찾는 확인은 읽기가 생기는 Phase 2.
- **live** (`apps/builder/scripts/adr339-live.mjs`, dev 5173 · headless · en-US): 「Page item」 의 자동 답 · 제목 필드 고르기 · 새로고침 뒤 유지 · `:이름` 없는 페이지에는 없음 · page error 0 — 5/5. `codex:preflight` 통과.

### Phase 2 — 2026-12-11, G2 (a) ~ (f) · (h) 통과

- **사용자 결정**: 2 = 불러오는 동안 페이지 이름 · 5 = Canvas 는 첫 행 표본.
- **만든 것**: `CatalogRowBinding.cells` (`resolution/resolver.ts`) 를 `catalogBoundRows` 가 `only` 뒤 행 사본에 쓴다 · `runtime/breadcrumbPageItems.ts` (제목 읽기 + 누가 무엇을 읽는지) · `compositionRoot.ts` 의 등록 셋 (`refreshState` 의 `params` · `collectionBindingSources` · step 뒤 판정이 바뀐 Breadcrumbs 다시 읽기) · Pages 에 연결한 Breadcrumbs 에 `isDynamic = false` 조건이 남아 있으면 Data source 안내.
- **설계와 달라진 것**: 판정이 바뀌는 문서 편집 (한 항목 연결의 추가 · 삭제 · key 변경) 은 값 갱신 step 이라 plan 이 다른 root 의 Breadcrumbs 를 모른다 — 읽을 때의 답을 기억해 두고, step 을 적용한 뒤 답이 달라진 Breadcrumbs 만 같은 step 안에서 한 번 더 해석한다 (rollback 도 같이). `params` 값이 없는 실행 화면 (Builder Preview 에서 상세 페이지를 바로 볼 때) 은 본문의 한 항목 연결과 같이 첫 행이다.
- **`rowsRead` 기억 (Phase 0 의 확인 항목)**: 주소 변경 · 행 편집 · 행 도착은 `rows` 갱신이라 `window` · `columns` 기억을 지나지 않는다 — `/detail/p1` → `p2`, 규칙의 행 편집 시험이 새 값을 읽는다.
- **G2**: (a) 읽음 · 불러오는 중 · 행 없음 · 빈 값 (b) 주소 · 행 도착 · 행 편집 · 데이터 편집 · 표 삭제 · 「Page item」 편집 · 연결 추가 · key 변경 · 삭제 · Undo (c) Pages 행 불변 (d) Canvas ↔ Preview 항목 수 · 순서 (h) 다른 key 필드 — `adr339PageItemTitle` · `adr339CrumbsCanvas` · 원복 RED 3/3 (`params` 등록 · 표 독자 · step 뒤 다시 읽기).
- **G2 (e)** (dev 5173 · headless · CPU throttle 없음 · 모든 페이지에 Breadcrumbs · 30 편집 × 3 쌍): 설정 없는 문서의 페이지 편집 한 번의 Breadcrumbs 읽기 100 쪽 1.67 ~ 1.94 ms · 300 쪽 9.73 ~ 11.18 ms (기준선과 같음). 증분은 같은 문서 (모든 페이지 `/:id`, 300 쪽) 에 표와 `record` 만 있고 없는 두 arm 으로 — 읽기 11.0 ~ 11.4 → 15.4 ~ 16.9 ms (+≈ 5 ms), 편집 실행 p50 101 ~ 105 → 106 ~ 111 ms. step 뒤 판정 다시 보기는 페이지 편집에서 0.07 ~ 0.13 ms, 글자 편집에서는 부르지 않는다 (0 회 — entry 쓰기 · 삭제 · 연결 변경 step 만).
- **G2 (f)**: `adr337-g3-live.mjs` 38/38.
- **live** (`adr339-live.mjs`): Canvas 「Home › First」 · Compare mode Preview 에서 `/posts/p2` 링크 → 「Home › Second」 · 옛 조건이 남은 Breadcrumbs 의 Data source 안내 · page error 0 — 8/8. R7 안내는 `adr339CrumbsNotice` 도 고정.
- **전체 실행**: builder 8,655 중 `phase4eG5LeafScope` 1 건이 20 s 시간 초과였고 단독으로는 9/9 통과했다. 그 픽스처에는 Pages Breadcrumbs 가 없어 이번 코드가 돌지 않는다. shared 3,831 통과.
- **조사에서 확인한 것**: 패널의 Item key 칸은 `Form` 에만 있다 (2026-10-24 사용자 결정) — 비개발자가 UI 로 만드는 상세 페이지에서 자동 판정의 근거는 Form 의 연결이고, 그 밖의 상세 페이지는 「Page item」 에서 표를 고른다. 사용자 결정 6 (Phase 5) 의 선택지도 Form 칸에 붙는다.

### Phase 3 — 2026-12-11, G2 (g) 통과

- **사용자 결정 3**: 넣는다.
- **만든 것**: `pagesSystemTrail` 의 제외 조건을 이름 판정으로 · 위 상세 페이지 항목의 `route` 를 보이는 경로 값으로 (`encodeURIComponent` 한 번 · 값이 없으면 작성한 경로 그대로) · `catalogRouteParams` 를 `document/routeParams.ts` 로 (Pages 행도 읽는다).
- **ADR-337 의 기대값 갱신**: `adr337PagesNavigation` 과 `adr337-g3-live.mjs` 의 Comments 경로가 「Home › Blog › Post(Article) › Comments」 가 됐다. 갱신 뒤 ADR-337 live 38/38.
- **G2 (g)**: `a/b` · `a#b` · `a?b` · `a%b` 의 부모 링크 = `/comments` 만 뺀 주소 · 그 링크를 router 로 열면 같은 항목 (`adr339PageItemTitle`). live 는 `a/b` 의 링크를 눌러 같은 항목을 확인 (`adr339-live.mjs` 10/10).

### Phase 4 — 2026-12-11, G3 통과

- **사용자 결정 4**: 페이지 Title → 항목 제목 → 사이트 제목. 추가 답: Code 보기의 Breadcrumbs 코드는 뺀다 (조상 사슬을 표현하지 않는 ADR-337 부터의 상태).
- **만든 것**: `CatalogCompositionRoot.pageItemTitle` · 세션 `pageItemTitle()` · head 훅의 우선순위 · Page title 칸 placeholder · 경로의 `handle: {item: {data, title, param}}` 와 페이지의 `<title>{rows.find(…)?.field}</title>` (둘 다 파생) · `inverse/app.ts` 가 `handle` 을 받고 고쳐 쓰면 거절 (경로 편집은 그대로 된다) · `fieldCoverage` 등록.
- **시험**: `adr339PageItemTitle` (우선순위 · 주소 변경 · 행 편집 · 다른 페이지) · `adr339CodeView` 5.

### Phase 5 — 2026-12-11, G4 통과

- **사용자 결정 6**: 넣는다. Form 의 Item key 위에 「항목」 고르기 (직접 입력 · 이 페이지의 항목 `:이름`) — 경로에 `:이름` 이 있는 페이지에서만. 저장 글자는 손으로 적을 때와 같다.
- **live**: `adr339-live.mjs` 19/19 (공용 레이아웃 · Publish 창 · 두 param · 없는 id 포함) · ADR-337 live 38/38.
- **구현 판독** (reviewer 1 회): MEDIUM 1 — 제목 필드 key 가 `post-title` · `제목` 이면 생성 식이 깨지거나 Apply 가 식을 `meta.title` 로 저장. 생성은 필요하면 `['…']`, 읽기는 「따옴표 글자가 아닌 식은 Title 이 아니다 — 생성한 그대로면 두고 아니면 거절」. 원복 RED 2/2. 같이 고친 것: 되돌린 step 의 revision 에 읽은 판정 답을 버림 (`restore`). 남긴 LOW: 두 번째 deliver 가 root metrics 를 덮음 (읽는 곳은 시험 · 측정뿐) · 옮긴 Breadcrumbs 의 옛 읽기 기록 (불필요한 다시 읽기 한 번).
- **규칙 문서**: `data-interaction.md` 는 크기 상한까지 12 B 라 한 줄을 skill reference `collection-store.md` 에 두었다.
- **검사**: type-check 6/6 · builder 8,659 · shared 3,830 · `codex:preflight` · `docs:stale-symbols` 0. `gate:perf-ratchet` 은 판정 `unmeasurable` (하니스 신호 — 통과로 기록). 일부 선택 시나리오의 카운트가 기록 상한을 넘었는데 원인은 가르지 않았다 (기준선 뒤 다른 커밋이 섞여 있다).

### 완료 검증 수리 — 2026-12-11

- Round 4 MEDIUM: 제목 연결이 없는 동적 부모의 Breadcrumb 주소가 `/detail/:id`로 남았다. `params` 갱신 대상을 제목 collection으로만 찾던 것이 원인이다.
- `CatalogBreadcrumbPageItems.paramReaders()`로 동적 사슬의 독자를 모으고, 기존 바인딩 독자와 Set으로 합친 뒤 같은 `refreshSources` 경로로 한 번 갱신한다. 제목 collection의 행 갱신 독자 등록은 유지한다.
- 기존 Preview 통합 시험에 제목 연결 없는 부모의 첫 진입·연속 id 변경·예약문자 4종을 추가했다. 수정 전 기대 `/detail/p1` / 실제 `/detail/:id` RED, 수정 후 인접 11파일 47개 PASS.
- 실제 Builder/Publish (headed Chrome, dev 5173, CPU throttle 설정 없음) live 23/23, page error 0: 새 4건은 부모 주소 `p1 → p2 → a/b` 갱신 및 부모 링크 클릭 후 같은 항목 확인. 기존 Canvas 표본·Preview·설정 저장 경로도 통과했다.
- 수리 diff 독립 판독: 신규 결함 없음. `codex:preflight` PASS. 성능 재측정은 수행하지 않았다.
- 근거: `.agent/runs/20261211-adr339-parent-link-fix/` (`red.log`, `green.log`, `live/results.json`, `preflight.log`).

### 규모 (추정)

- 새 파일 ≈ 5 (판정 함수 · 시험 3 · live 스크립트), 변경 ≈ 14 (§2 의 파일).
- Phase 0 ~ 5 · G0 ~ G4.
