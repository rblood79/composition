# ADR-339 design breakdown — 상세 페이지의 항목 제목

> 본문: [ADR-339](../339-page-item-title-breadcrumbs-tab-title.md). 이 문서는 구현 단위 · 파일 · 목록을 든다. 결정은 본문에 있다.
> 조사 기준: 2026-12-10, HEAD `1eea374abc`. 경로는 `packages/shared/src/` 기준 (다른 패키지는 전체 경로). 줄 번호는 Phase 0 에서 다시 맞춘다.

## 1. 범위와 fork 점검

- fork 4 질문의 답은 본문 Status 절에 있다 (사용자가 이번 요청으로 직접 지시한 분리).
- 넣는 것: 페이지의 항목 선언 (`PageEntry.record`) · 판정 함수 하나 (저장값 + 자동) · Page Settings 「Page item」 구획 · Breadcrumbs 조상 행 사본의 글자와 주소 · 중간 상세 페이지 · 탭 제목 · 다시 읽기 등록 · Code 보기 모양 · Item key 선택지.
- 넣지 않는 것: Nav · SideNav · 설명과 SNS 이미지 · 항목마다 짧은 제목 · 참조 대상 필드를 제목으로 · 요소의 새 연결 형태.

## 2. 읽고 쓰는 자리 (Phase 0 에서 freeze)

| #   | 자리                  | 파일 (지금)                                                                                                | 지금                                 | 바뀌는 것                                                             |
| --- | --------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------- |
| 1   | 페이지 entry 형       | `catalog/document/types.ts` `PageEntry`                                                                    | 표를 가리키는 값 없음                | `record?: { collectionId?, titleFieldId?, param?, keyFieldId? }`      |
| 2   | 문서 검증 · 참조 색인 | `catalog/document/graph.ts`                                                                                | —                                    | 대상 페이지 · 표 · 필드 검증, `referencedIds` 에 표 id                |
| 3   | 페이지 명령           | `catalog/commands/project.ts` `updatePage`                                                                 | 이름 · 경로 · 부모 · meta            | `record` 쓰기 · 경로 변경 때 `param` 정리                             |
| 4   | 표 · 필드 삭제        | 데이터 정의 명령 (`setDataEntries` 경로 — Phase 0 에서 위치 확정)                                          | 연결 · 보기 정리                     | 그 표를 가리키는 `record` 정리 (같은 step)                            |
| 5   | 판정 함수 (새 파일)   | `catalog/document/pageRecord.ts`                                                                           | —                                    | 저장값 + 자동. 읽는 곳 6 · 7 · 8 · 10 · 11 · 12 가 이것만 부른다      |
| 6   | 조상 행               | `catalog/document/pagesSystem.ts` `pagesSystemTrail`                                                       | 자기 위 `:이름` 페이지 제외          | 이름이 모두 있는 조상은 포함 (사용자 결정 3)                          |
| 7   | Breadcrumbs 행 읽기   | `catalog/runtime/compositionRoot.ts` `breadcrumbTrail`                                                     | `only: trail`                        | 상세 페이지의 한 행을 읽어 사본 값 (`cells`) 으로 넘김                |
| 8   | 행 읽기               | `catalog/runtime/dataBinding.ts` `catalogBoundRows` · `catalog/resolution/resolver.ts` `CatalogRowBinding` | `only` (메모리 값)                   | `cells` (메모리 값 — 행 key → 필드 key → 값) 을 `only` 뒤에 사본에 씀 |
| 9   | 다시 읽기 색인        | `compositionRoot.ts` `refreshState` · `dataReaderSources` · `dataReaderRoots`                              | key 연결 · 템플릿 record · 연결된 표 | 사슬에 상세 페이지가 있는 Breadcrumbs 를 `params` · 그 표의 독자로    |
| 10  | 탭 제목               | `catalog/runtime/documentHead.ts` · `catalogPreviewSession.ts`                                             | `siteHead(graph, pageId)`            | 세션의 `pageItemTitle()` 을 훅이 읽고 우선순위 적용                   |
| 11  | Page Settings         | `apps/builder/src/builder/panels/properties/catalog/CatalogPageSection.tsx` · `CatalogPageMetaSection.tsx` | 경로 · 부모 · 레이아웃 / Title       | 「Page item」 구획 · Title 칸 placeholder                             |
| 12  | Code 보기             | `codeView/files/app.ts` · `codeView/generate.ts` `writeHead` · `codeView/fieldCoverage.ts`                 | `{path, element}` · `<title>` 글자   | 경로의 `handle` · `<title>` · Breadcrumbs 항목 · 등록                 |
| 13  | Item key 칸           | `apps/builder/src/builder/components/property/CollectionBinding.tsx`                                       | 글자 칸                              | 「이 페이지의 항목」 선택지 (사용자 결정 6)                           |
| 14  | Publish               | `apps/publish/src/App.tsx`                                                                                 | 같은 세션 · head 훅                  | 코드 변경 없음을 확인 (shared 경로로 따라온다)                        |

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
- 주소 풀기: 경로의 각 `:이름` segment 를 `encodeURIComponent(params[이름])` 으로 바꾼다. router가 이미 decode한 값을 한 번만 인코딩하며 경로 전체를 인코딩하지 않는다. 값이 없으면 (Canvas) 그대로 둔다.
- G2 주소 oracle: `/blog/a%2Fb/comments`, `/blog/a%23b/comments`, `/blog/a%3Fb/comments`, `/blog/a%25b/comments` 의 부모 링크는 각각 마지막 `/comments` 만 빠진 주소다. 생성한 링크를 현재 router로 다시 읽어 원래 decoded param (`a/b`, `a#b`, `a?b`, `a%b`) 과 같음을 확인한다. §3의 다중 param 반례도 실제 본문·제목 소비 경로에서 확인한다.
- 다시 읽기 등록 (§2 의 9) · 접힘 다시 재기. 문서 편집으로 판정의 답이 바뀔 때 (「Page item」 편집 · 자동의 근거인 연결의 추가 · 삭제 · key 변경) 그 페이지와 아래 페이지 root 의 Breadcrumbs 를 다시 읽는다.
- `isDynamic = false` 보기를 가진 옛 Breadcrumbs: 상세 페이지 항목이 걸러져 제목이 나오지 않는다. 바꾸는 코드는 두지 않고 (변환 코드 0), 그 Breadcrumbs 의 Data source 에 「이 조건이 상세 페이지를 거릅니다」 안내를 낸다.
- Canvas 표본 (사용자 결정 5) · 불러오는 동안 (사용자 결정 2) 을 이 Phase 앞에서 묻는다.

### Phase 3 — 중간 상세 페이지 (G2 일부)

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

(Phase 를 닫을 때 적는다.)

### 규모 (추정)

- 새 파일 ≈ 5 (판정 함수 · 시험 3 · live 스크립트), 변경 ≈ 14 (§2 의 파일).
- Phase 0 ~ 5 · G0 ~ G4.
