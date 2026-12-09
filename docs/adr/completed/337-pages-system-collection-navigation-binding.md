# ADR-337: Pages 시스템 collection — 페이지 목록을 읽는 시점에 데이터로 내고, 내비게이션 컴포넌트가 그것에 연결한다 (원본은 PageEntry 하나)

## Status

Implemented — 2026-12-10 (Phase 0 ~ 5 · G0 ~ G4 통과 · live G3 · G4 31/31 — 아래 `### Live Exercise`). Accepted — 2026-12-09 (사용자 `/execute-adr 337` · 리뷰 Round 2 종결 pending 0 · CRITICAL/HIGH 0)

> **Phase 5 끝 (2026-12-10)** — 사용자 결정 4 = 필드 타입 「Page」 하나를 더한다 (기존 참조 필드로 Pages 를 가리키는 안은 고르지 않음). 값 = 페이지 id. 행 읽기 (Canvas · Preview · Publish 의 `catalogBoundRows`) 가 `<열>.name` · `<열>.route` 를 행 사본에 붙이고 (저장 안 함 — `withPageCells`), 지운 페이지를 가리키는 행은 빼고 센다 (`missingPages` → Design 패널 Data source 아래 「대상 없음」 문구). 보기는 그 열을 Pages 참조로 읽는다 (`[열, name]`). 첫 「Page」 열이 같은 step 에서 Pages entry 를 만든다. Page 열이 하나인 collection 에 Nav · SideNav · Breadcrumbs 를 연결하면 항목이 `{#<열>.route}` · `{#<열>.name}` 을 받는다. Data 패널: 열 타입 「Page」 · 칸 = 페이지 이름 (지운 페이지 「대상 없음」) · 편집 = 행 양식의 페이지 고르기, Pages 의 부모 칸도 같은 고르기 (선택지 = Page Settings 와 같은 `catalogParentPageOptions` — 자기 · 하위 · 깊이 제한 제외, Home 은 고를 수 있음). Nav · SideNav 에 Data source 칸 (Phase 3 에서 빠졌던 것). 판독 Round 5 MEDIUM 2 수리. 원복 RED 11 · live 31/31. [breakdown §8](../design/337-pages-system-collection-navigation-binding-breakdown.md)

> **사용자 결정 답 (2026-12-09, execute-adr)**: 1 = 행에 넣고 기본 보기가 거름 (`isDynamic` 열 — 예약어 9) · 2 = 「Pages」 · 맨 위 고정 · 잠금 표식 · 3 = Pages 에 연결된 채 놓음 · 5 = 행 = 이동 · 화살표 = 열고 닫기 (RAC 기본). 결정 4 는 Phase 5 앞에서 물었다 — 「Page」 필드 타입 (권고안).
>
> **Phase 4 끝 (2026-12-10)** — 결정 1 (처음 연결 때 `isDynamic = false` 보기) · 결정 3 (팔레트 · preset 으로 놓은 Breadcrumbs · SideNav 는 연결된 채) · 원본 안 목록의 연결 자리 근본 해결 (사용자 결정 「slot + 재발 방지 게이트」 — SideNavPanel 의 SideNav · Autocomplete 루트 slot, 게이트 `adr337OriginCollections`) · Data 패널 (시스템 열 읽기 전용 · 이름 · 경로 · 부모 칸 = 같은 step 의 `updatePage` · 행 추가 · 삭제 · 가져오기 없음 · 잠금 표식). **live G3 25/25** (Canvas · Preview · Publish · Data 패널). 다음 Phase 5 (필드 타입 「Page」). [breakdown §8](../design/337-pages-system-collection-navigation-binding-breakdown.md)
>
> **Phase 3 끝 (2026-12-09)** — SideNav 반복 표 행 (Tree 처럼 중첩) · Nav 의 Link = 그룹 반복 (Nav 아래만) · Pages 연결 step 에서 항목 `href` = `{route}` · 글자 `{name}` · Breadcrumbs = 놓인 페이지의 Home → 그 페이지 사슬. 판독 Round 3 (Phase 1 · 2 구현) HIGH 1 · MEDIUM 1 수리. 원복 RED 6/6. live G3 는 Phase 4 와 함께.
>
> **Phase 1 · 2 끝 (2026-12-09)** — 표식 entry · 투영 `pagesSystemRows` (Canvas · 세션 · Code 보기) · 다섯 규칙의 거절 (문서 검증이 정본) · 첫 연결이 entry 생성 · 페이지 명령 7 종이 같은 step 에서 연결 행을 바꿈 · Preview 세션 행 편집 거절. 원복 RED 8/8. G2: 페이지 이름 편집 p95 85.7 ~ 95.0 ms vs 대조군 75.7 ~ 82.9 ms (같은 등급). contract 무변경. [breakdown §8](../design/337-pages-system-collection-navigation-binding-breakdown.md)
>
> **Phase 0 끝 (2026-12-09)** — 진입 목록 실측 · G0 기준선 ([breakdown §2](../design/337-pages-system-collection-navigation-binding-breakdown.md)). 읽기 진입은 문서 entry → 행 원본 변환 두 곳 (`fromCollectionEntry` · `catalogRuntimeData`) + Code 보기 데이터 파일, schema 는 entry 를 직접 읽는 곳이 6 곳이라 **시스템 열의 schema 정의는 표식 entry 에 저장하고 값만 투영**한다 (값 사본 0 — 규칙 3 그대로). 쓰기는 모두 문서 명령으로 끝나므로 거절의 정본은 문서 검증 (entry · 교차) 하나, Builder store 왕복은 되쓰기에서 시스템 셀을 벗긴다. 기준선 (100 페이지 · 바인딩 3): mock 행 편집 exec p95 75.7 ~ 82.9 ms, 페이지 이름 편집 79.4 ~ 87.2 ms — 지금도 같은 등급이고 둘 다 60 Hz 밖 (root 전체 재생성 — 기존 비용).

> **리뷰 Round 1 (codex, 2026-12-09)** — [기록](../reviews/337.md): MEDIUM 1 반영 (부모 페이지 행의 `href` 를 비우면 RAC · Canvas 의 현재 표시가 사라짐 → 페이지 행은 `href` 유지, 행 클릭 열고 닫기는 묶음 행만 · 사용자 결정 5), 사실 정정 2 (F4 `catalogRuntimeData` 는 세션 upstream · F7 Cascader 포함), 다시 읽기 경로 정정 (페이지 변경 = root 전체 재생성 · 좁힐 때 행 캐시 페이지 의존), LOW 2 (기준선 대조군 · G1 import 검사 한계) 반영. pending 0. **Round 2 (codex 수리 검증)**: HIGH 0 · 새 차단 문제 0 — 행 캐시의 페이지 의존은 범위 축소와 무관하게 늘 필요하다는 LOW 1 반영, 대조군 렌더 비용 동등성은 LOW deferred (G0 실측). 실행자 종결.

- 사용자 요청: `/create-adr` (2026-12-09) — 방향을 정한 사용자 원문, 대화 순서대로:
  - 「navigator- pages 탭 에 등록된 page들 자체가 route 로 사용 가능 하니 컴퍼넌트중 Breadcrumbs 컴퍼넌트 와 몇개는 자동으로 pages 기반으로 사용가능 하지 않나?」
  - 「생각한게 그방식과 전역 data table(collection)가 프로젝트와 함께 생성되고 pages의 page들 을 collection 에 담고 그 collection 을 컴퍼넌트들이 사용하는것」
  - 「collection 방식을 사용한다면 확장성이 높을듯한데 처음 생각한 pages정보를 가지고하는것과 비교해서 어떤가」
  - 「같은 정보가 PageEntry와 행 두 곳에 있게 됩니다(route, name, parentId). 문서의 원본은 하나여야 한다는 규칙(ADR-248)과 부딪히는문제 , 해결방법 찾아줘」
  - 「외부 자료리서치 와 깃헙에서 유사패턴 등 자료조사후 다시 제시해줘」
  - 「정할것 앞쪽으로 선택해도 단일 소스가 되나」. 답: 필드마다 저장 자리가 하나라 단일 소스가 된다. 다만 다섯 규칙이 필요하다 (Decision 3).
- 사용자가 이미 답한 확인 항목:
  - 모양 = collection. 컴포넌트는 페이지 정보를 직접 읽지 않고 collection 바인딩으로 읽는다.
  - 원본 = `PageEntry` 하나 (ADR-248).
  - 「열 확장」을 연다. 사용자가 열을 더 붙일 수 있다.
- 선행 ADR 과의 관계: 분리나 대체가 아니다. 아래 결정은 그대로 두고, 그 위에 읽기 전용 행 원본 하나를 더한다. 결정 지점 1 ~ 3 은 해당하지 않는다.
  - [ADR-248](248-unified-catalog-document.md): 문서 정본은 `CatalogGraph`.
  - ADR-286: 데이터 정의는 문서 entry.
  - ADR-291: 계산 셀은 읽는 시점에 채운다.
  - ADR-310: 반복 표시.
  - [ADR-304](304-app-frame-layout-presets.md): Dashboard preset 의 Breadcrumbs · SideNavPanel 자리.

## Context

### 도메인

**D1 · D3 는 바꾸지 않는다. D2 는 바꾸지 않는다.** 대상은 문서 데이터 층과 바인딩 읽기 경로다.

- D1: Breadcrumbs · SideNav · Nav 의 DOM 과 ARIA 는 RAC 그대로다.
  - `Breadcrumbs` 의 마지막 항목은 `aria-current` 가 붙은 현재 페이지다.
  - `NavigationTree` 의 펼침과 링크 동작도 그대로다.
- D2: 새 prop 은 없다. 연결은 기존 `NodeEntry.binding` (`collectionId` · `fieldMap`) 이다.
- D3: catalog rule 그대로다.
- 대칭: Canvas 와 Preview · Publish 가 같은 행 원본 함수를 읽으므로 구조로 맞는다.

### 문제

페이지 목록은 Navigator Pages 탭에 이미 있다 (`ProjectEntry.pageIds` · `PageEntry.route` · `name` · `parentId`). 그런데 그것을 보여 주는 컴포넌트는 그 정보를 쓰지 못한다.

- Breadcrumbs: Breadcrumb 노드를 손으로 적는다. 페이지 이름이 바뀌어도 그대로다.
- SideNav · Nav: SideNavItem 의 `textValue` · `href` 를 손으로 적는다. 페이지를 더하거나 지우거나 경로를 바꾸면 메뉴가 낡는다.
- ADR-304 Dashboard preset 이 넣는 Breadcrumbs · SideNavPanel 도 표본 항목이다. 사용자가 페이지마다 다시 적어야 한다.

외부 빌더에서도 같은 문제가 되풀이된다 (조사 2026-12-09):

- Webflow: 자동 내비게이션 요청이 wishlist 에 미해결로 남아 있다.
- Bubble · WeWeb · Framer: CMS 표에 메뉴를 다시 적는 우회가 관행이다. 이것은 반패턴이다.
- 같은 정보를 두 번 적으면, 하나를 고칠 때 다른 하나가 낡는다.

### 코드 사실 (2026-12-09 실측, HEAD `67ddba402`)

| #   | 사실                                                                                                                                                                                                                                                                                                             | 위치                                                                |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| F1  | `PageEntry { route, name, parentId?, meta?, children }`. 페이지 순서는 `ProjectEntry.pageIds`, Home 은 첫 페이지 (`catalogHomePageId`). 부품 page (`componentPageIds`) 는 라우트 밖이다.                                                                                                                         | `catalog/document/types.ts:1258` · `commands/project.ts`            |
| F2  | `CollectionEntry { schema, mockData, keyField? … }`. 행은 문서에 저장한 mock 행 또는 API 결과뿐이다. **읽는 시점에 만드는 행 원본은 없다.**                                                                                                                                                                      | `catalog/document/types.ts:1847`                                    |
| F3  | 계산 셀은 원본 행의 사본에 읽는 시점에 쓰인다. 저장하지 않는 값을 행에 싣는 선례다.                                                                                                                                                                                                                              | `collections/formula/compute.ts:71` `withComputedCells`             |
| F4  | 바인딩 행은 한 길로 읽는다. Canvas 는 문서 (`catalogDataRead.ts`), Preview · Publish 는 세션 (`boundRows`) 이 원본이고, 둘 다 `catalogBoundRows` 를 지난다. Preview · Publish 세션이 같이 쓰는 데이터 정의는 `catalogRuntimeData` 가 문서에서 투영한다 (행 원본은 Canvas · 세션 둘이고, 이것은 세션의 upstream). | `catalog/runtime/dataBinding.ts:235` · `runtime/catalogData.ts:145` |
| F5  | 반복 가능한 컬렉션 표에 `Breadcrumbs` (item `Breadcrumb`, `repeat: true`) 는 있다. **`SideNav` · `Nav` 는 없다.**                                                                                                                                                                                                | `catalog/document/collectionItems.ts:97` `COLLECTION_TYPE_TABLE`    |
| F6  | SideNav 부모 행은 `href` 가 비어야 RAC 가 열고 닫는다 (`href == null && hasChildItems`). 기본 `href` 는 12-09 에 제거했다 (`6f1d94952`).                                                                                                                                                                         | `react-aria-components/dist/private/NavigationTree.mjs:231`         |
| F7  | 트리 바인딩은 `fieldMap.parentId` (평면 행의 부모 key) 로 하위 행을 만든다. 지금 대상은 Tree · Cascader (resolver `isTreeItemRecord`) 다.                                                                                                                                                                        | `dataBinding.ts` `catalogBoundRows` · resolver `nestTreeRows`       |
| F8  | 경로 param `:id` 는 세션이 `params` 로 준다. Canvas 는 원문을 그린다 (설계된 비대칭).                                                                                                                                                                                                                            | `stateTemplate.ts` `CATALOG_PARAMS_ROOT`                            |

### 외부 패턴 (2026-12-09 조사)

| 패턴                                 | 제품                                                                             | 원본                                 | 남는 문제                                                                        |
| ------------------------------------ | -------------------------------------------------------------------------------- | ------------------------------------ | -------------------------------------------------------------------------------- |
| P1 읽는 시점 파생 + 페이지 meta 확장 | Docusaurus sidebar autogen · WordPress `wp_list_pages` · Wix Pages API · Plasmic | 페이지 하나                          | 메뉴만의 값 (아이콘 · 다른 이름) 은 페이지 meta 에 넣는다. 페이지 모양이 커진다. |
| P2 참조 + 「비면 원래 값」 override  | WordPress `nav_menu_item` · Strapi navigation · Sanity reference                 | 페이지 + 참조 행 (값은 비면 원래 값) | 참조 행의 존재를 누가 정하는지 규칙이 필요하다.                                  |
| P3 페이지 = 표의 행                  | Notion database page · Builder.io model                                          | 표 하나                              | 페이지 모델 전체를 바꿔야 한다. 이 저장소에서는 ADR-248 문서 모양 변경이다.      |
| P4 사본 + 동기 hook                  | Payload nested-docs (`breadcrumbs` 필드)                                         | 둘 (사본)                            | 코드에 stale 결함 기록이 있다. 동기 누락이 곧 낡은 값이다.                       |
| P5 손 재입력                         | Bubble · WeWeb · Webflow · Framer CMS 우회                                       | 둘 (손)                              | 반패턴이다.                                                                      |

### 제약

- **HC1 원본 하나 (ADR-248)**: `route` · `name` · `parentId` · 순서를 저장하는 자리는 `PageEntry` 와 `pageIds` 뿐이다. 다른 entry 에 사본을 두지 않는다.
- **HC2 문서 스키마 · contract**: 새 entry kind 를 만들지 않는다. 사용자 열의 값 저장은 기존 `CollectionEntry.mockData` 모양을 쓴다. contract 변경은 그 collection 의 표식 하나 이하로 둔다 (Decision 1).
- **HC3 한 step**: 페이지 명령 (추가 · 이름 · 경로 · 부모 · 순서 · 삭제) 의 결과가 연결된 컴포넌트에 반영될 때 별도 step 이 없어야 한다. 페이지 명령 한 step 이 그대로 다시 읽기를 일으킨다 지금 `PageEntry` · `ProjectEntry` 변경은 `compositionRoot.ts:10448` `structureChanged` 로 root 전체를 다시 만든다 — 그러나 행 캐시 (`fromCollectionEntry` · `catalogRuntimeData`) 는 collection identity 를 보므로, root 를 다시 읽어도 투영 행이 낡을 수 있다 — 행 캐시의 페이지 의존 (`pageIds` · 페이지 entry revision) 은 범위를 좁히든 아니든 늘 넣는다 (리뷰 Round 2). 다시 읽기를 연결 root 로 좁히는 것은 그 다음의 비용 문제다.
- **HC4 성능**: 페이지 100 개에서 페이지 명령 한 번이 연결 노드의 행을 다시 읽는다. 이 비용은 지금 mock 행 편집의 다시 읽기와 같은 등급이어야 한다 (frame p95 60 Hz floor — 측정 Gate G2).
- **HC5 마이그레이션 코드 0**: 개발 단계 사용자 결정이다. 이미 놓인 Breadcrumbs · SideNav 는 그대로 둔다.

## Alternatives Considered

### 대안 A: 컴포넌트가 페이지를 직접 읽는다 (P1 — 컴포넌트 prop 「Pages 에서」)

- 설명:
  - Breadcrumbs · SideNav · Nav 에 「페이지 목록에서 항목 만들기」 prop 을 둔다.
  - resolver 가 `PageEntry` 를 읽어 항목 record 를 만든다.
  - 메뉴만의 값 (아이콘 · 숨김) 은 `PageEntry.meta` 에 필드를 더한다.
- 위험: 기술 LOW / 성능 LOW / 유지보수 **HIGH** / 마이그레이션 LOW
  - 유지보수 HIGH: 컴포넌트마다 항목 생성 경로가 하나 더 생긴다. 지금 경로는 노드 항목과 바인딩 반복 둘이다.
    - 같은 일을 하는 세 번째 길이다. 데이터 보기 (거르기 · 정렬) · 반복 표시 · 행 템플릿 · Code 보기를 이 경로에 다시 구현해야 한다.
    - 메뉴만의 값을 늘릴 때마다 `PageEntry` 모양이 커진다. 사용자가 직접 열을 더할 수 없다. 사용자가 원한 「확장성」에 어긋난다.
  - D2: 새 prop 은 S2 · RAC 에 없는 composition 확장이다 (`d2Provenance.ts` 등재 필요).

### 대안 B: 프로젝트와 함께 Pages collection 을 만들고 행을 저장한다 (P4 — 사본 + 동기)

- 설명:
  - 프로젝트 생성 때 collection 「Pages」를 만든다.
  - 페이지 명령마다 같은 transaction 에서 그 행 (`route` · `name` · `parentId`) 을 고친다.
- 위험: 기술 MEDIUM / 성능 LOW / 유지보수 **CRITICAL** / 마이그레이션 MEDIUM
  - 유지보수 CRITICAL: 같은 값이 두 entry 에 저장된다. HC1 · ADR-248 위반이다.
    - 페이지를 바꾸는 모든 길 (명령 · undo · redo · 붙여넣기 · AI · Code 보기 · 가져오기) 이 동기를 빠뜨리지 않아야 한다.
    - Payload nested-docs 가 바로 이 모양에서 stale 결함을 냈다.
    - 사용자가 Data 패널에서 행의 `route` 를 고치면 어느 쪽이 맞는지 판정할 수 없다.
  - 마이그레이션 MEDIUM: 이미 있는 프로젝트에는 collection 이 없다. 만들어 넣는 변환이 필요하다 (HC5 와 충돌).

### 대안 C: 페이지를 collection 의 행으로 옮긴다 (P3 — 페이지 = 행)

- 설명: `PageEntry` 를 없애고 페이지를 Pages collection 의 행으로 둔다 (Notion · Builder.io 모양).
- 위험: 기술 **HIGH** / 성능 MEDIUM / 유지보수 MEDIUM / 마이그레이션 **CRITICAL**
  - 기술 HIGH: 페이지는 노드 트리 (`children`) · 배치 · guide · meta 를 갖는 문서 entry 다. 행 (평면 값) 으로 옮기면 ADR-248 문서 모델과 모든 페이지 명령이 바뀐다.
  - 마이그레이션 CRITICAL: 모든 프로젝트의 문서 모양이 바뀐다.

### 대안 D: 읽는 시점에 만드는 Pages 시스템 collection + 사용자 열은 페이지 key 행에 (P1 + P2)

- 설명 (세 층):
  1. **시스템 열 (읽는 시점 투영)**: collection 「Pages」의 `id` · `name` · `route` · `parentId` · `order` · `depth` · `isHome` 은 저장하지 않는다.
     - 행을 읽을 때 `PageEntry` · `pageIds` 에서 만든다. `withComputedCells` 처럼 읽는 단계에서 채운다.
     - 행의 존재 = 라우트 페이지의 존재다. 부품 page 는 빠진다.
  2. **사용자 열 (저장)**: 사용자가 더한 열 (메뉴 이름 · 아이콘 · 숨김 …) 의 값만 그 collection 의 행에 저장한다. 행 key 는 페이지 id 다.
     - 읽을 때 시스템 열 행에 key 로 합친다 (left join).
     - 「메뉴 이름이 비면 페이지 이름」 같은 대체는 저장이 아니라 읽기 규칙이다 (WordPress `nav_menu_item` 의 빈 `title` = 원래 제목).
  3. **여러 메뉴 (참조)**: 「상단 메뉴」 · 「바닥 메뉴」처럼 페이지 일부만, 다른 순서로 쓰려면 사용자가 일반 collection 을 만든다.
     - 그 collection 에 페이지 id 를 참조하는 열을 둔다. 이름 · 경로는 참조를 따라 읽는다 (Strapi navigation · Sanity reference 모양).
  - Breadcrumbs 는 현재 페이지의 조상 사슬을 파생 열 (`ancestors`) 또는 보기로 읽는다.
  - SideNav · Nav 는 `COLLECTION_TYPE_TABLE` 에 들어가 `parentId` 트리 바인딩을 받는다.
- 위험: 기술 MEDIUM / 성능 LOW / 유지보수 MEDIUM / 마이그레이션 LOW
  - 기술 MEDIUM: 「저장 행이 없는 collection」이라는 새 행 원본 종류다.
    - 행을 읽는 곳 셋 (Canvas `catalogDataRead.ts` · Preview 세션 `boundRows` · Publish `catalogRuntimeData`) 이 같은 투영 함수를 지나야 한다.
    - 한 곳이라도 빠지면 Canvas 와 Preview 가 다른 항목을 그린다.
  - 유지보수 MEDIUM: Data 패널 · AI · Code 보기가 이 collection 의 시스템 열을 쓰기 불가로 다뤄야 한다 (Decision 3 의 다섯 규칙).
  - 마이그레이션 LOW: 시스템 collection 은 문서에 표식 entry 하나다. 없으면 읽는 시점에 있는 것으로 본다 (Decision 1). 변환 코드가 없다.

### Risk Threshold Check

| 대안 | HIGH+                             | 판정                                                            |
| ---- | --------------------------------- | --------------------------------------------------------------- |
| A    | 유지보수 HIGH                     | 세 번째 항목 경로 · 확장 불가                                   |
| B    | 유지보수 CRITICAL                 | 원본 둘 (HC1 위반). 근본적으로 다른 접근이 필요하다 → D 를 더함 |
| C    | 기술 HIGH · 마이그레이션 CRITICAL | 문서 모델 변경                                                  |
| D    | 없음 (MEDIUM 2)                   | 채택 후보                                                       |

루프 1회: B 의 CRITICAL 때문에 「값을 저장하지 않는」 접근 D 를 더했고, D 에는 HIGH 가 없다. 추가 루프는 필요 없다.

## Decision

**대안 D 를 채택한다.** 읽는 시점에 만드는 Pages 시스템 collection, 사용자 열은 페이지 key 행, 여러 메뉴는 참조 collection.

### 1. 시스템 collection 은 표식 entry 하나다

- 문서에 `CollectionEntry` 하나를 둔다. 표식 (`system: "pages"`) 을 달고 `mockData` 에는 사용자 열의 값만 담는다.
- 프로젝트에 이 entry 가 없으면 읽는 쪽이 「값 없는 시스템 collection」으로 본다.
  - 처음으로 사용자 열을 더하거나 바인딩하는 명령이 그 step 에서 entry 를 만든다.
  - 그래서 이미 있는 프로젝트도 변환 없이 연결할 수 있다 (HC5).
- 시스템 collection 은 프로젝트당 하나다. 지울 수 없다 (사용자 열과 값만 지운다).

### 2. 시스템 열은 저장하지 않고 읽을 때 만든다

| 열          | 값                                                 | 원본                           |
| ----------- | -------------------------------------------------- | ------------------------------ |
| `id`        | 페이지 id (행 key — `keyField`)                    | `PageEntry.id`                 |
| `name`      | 페이지 이름                                        | `PageEntry.name`               |
| `route`     | 경로 (`/` · `/about` · `/posts/:id`)               | `PageEntry.route`              |
| `parentId`  | 부모 페이지 id (없으면 빈 값)                      | `PageEntry.parentId`           |
| `order`     | 페이지 순서 (0 부터)                               | `ProjectEntry.pageIds` 의 위치 |
| `depth`     | 부모 사슬 깊이                                     | 파생                           |
| `isHome`    | Home 여부                                          | `catalogHomePageId`            |
| `ancestors` | Home 부터 이 페이지까지의 id 목록 (Breadcrumbs 용) | 파생                           |

- 투영 함수 하나 (`pagesSystemRows`) 를 행을 읽는 세 곳이 같이 읽는다. 게이트 G1 이 정적으로 확인한다.
- 행 순서 = `pageIds` 순서다.

### 3. 단일 소스를 지키는 다섯 규칙

사용자 결정 2026-12-09 답 「정할것 앞쪽으로 선택해도 단일 소스가 되나」에서 확정했다.

1. **행의 존재는 페이지가 정한다.** 이 collection 은 Data 패널 · AI · 명령에서 행 추가 · 행 삭제를 받지 않는다. 행 수 = 라우트 페이지 수다.
2. **시스템 열 이름은 예약한다.** 사용자 열의 key · 이름은 Decision 2 의 열 이름과 겹칠 수 없다 (`PAGES_COLUMN_RESERVED`).
3. **시스템 열 셀은 저장하지 않는다.** Data 패널의 그 칸은 읽기 전용이다.
   - 이름 · 경로 · 부모를 고치는 길은 페이지 명령 (Navigator 와 같은 `updatePage`) 으로 넘긴다.
   - 그래서 셀에 다른 값이 생길 자리가 없다.
4. **같은 뜻의 순서를 두 곳에 두지 않는다.** 시스템 collection 의 순서는 `pageIds` 하나다. 메뉴만의 다른 순서가 필요하면 Decision 5 의 메뉴 collection 을 쓴다.
5. **페이지 삭제는 그 행의 사용자 값도 같은 명령에서 지운다.** 남더라도 읽기는 페이지 기준 join 이라 보이지 않는다. 그래도 저장에 고아를 남기지 않는다.

### 4. 사용자 열과 「비면 원래 값」

- 사용자 열은 일반 schema 필드다. 값은 페이지 id 를 key 로 저장된다.
- 대체는 읽기 규칙으로만 둔다. 예: 바인딩 `fieldMap.label` 이 사용자 열 `menuLabel` 이고 그 값이 비면 `name` 을 읽는다.
  - 대체 규칙의 자리는 계산 열 (ADR-291 `formula` — `if('menuLabel', 'menuLabel', 'name')`) 이다. 새 기구를 만들지 않는다.
- 숨김 (`hidden` boolean) 은 데이터 보기 조건으로 거른다 (ADR-284). 새 기구는 없다.

### 5. 여러 메뉴는 참조 collection

- 사용자가 일반 collection 을 만들고 열 하나를 「페이지 참조」 (값 = 페이지 id) 로 둔다.
- 그 collection 을 읽을 때 참조 열 옆에 그 페이지의 `name` · `route` 를 읽는 시점에 붙인다 (`<열>.name` · `<열>.route`).
- 참조한 페이지가 지워지면 그 행은 「대상 없음」으로 보기에서 빠지고 패널에 표시된다. 조용히 통과하지 않는다 (ADR-284 `rows.view.broken` 과 같은 방식).

### 6. 내비게이션 컴포넌트의 연결

- `COLLECTION_TYPE_TABLE` 에 `SideNav` (item `SideNavItem`) · `Nav` (item `Link` — Nav 원본의 항목은 Link instance, `reusableOriginLibrary.ts` `lib:template:component-nav__1` ~ `3`) 를 더한다.
  - SideNav 는 `fieldMap.parentId` 트리를 받는다. Tree 와 같은 `nestTreeRows` 를 쓴다.
- `href` 연결 규칙 (리뷰 Round 1 M1 반영): 페이지 행은 하위 행이 있어도 `href` = `route` 를 유지한다.
  - 이유: 설치본 RAC 는 `hasLink && href === selectedRoute` 로 현재 항목을 정하고 (`NavigationTree.mjs:61-62` → `aria-current` 229), Canvas 도 `href === route` 로 판정한다 (`runtime/sideNav.ts:179`). 부모 페이지의 `href` 를 비우면 그 페이지에 직접 들어갔을 때 현재 표시 · `aria-current` · 그 페이지로 가는 링크가 모두 사라진다.
  - 그래서 부모 페이지 행은 RAC 기본 동작 그대로다 — 행은 이동, 화살표는 열고 닫기 (Docusaurus 의 「링크가 있는 category」 와 같다). 행 클릭으로 열고 닫는 shadcn 모양 (F6) 은 페이지가 아닌 묶음 행 (사용자가 손으로 둔 항목 · 메뉴 collection 의 묶음 행) 에만 남는다.
  - 다른 모양 (부모 행은 열고 닫기 + 첫 하위 행에 부모 페이지 「개요」) 은 사용자 결정 5.
- 현재 페이지: Preview · Publish 세션의 현재 경로와 행의 `route` 를 비교한다 (기존 `RouterProvider` 경로).
  - Breadcrumbs: RAC 가 마지막 항목에 `aria-current` 를 붙인다.
  - SideNav: RAC `NavigationTree` 의 현재 항목 판정 (`href === selectedRoute`) 을 따르고, Canvas `catalogSideNavItemCurrent` 도 같은 `href` 를 읽는다. 위 `href` 규칙 덕분에 부모 페이지도 현재 표시가 된다. D1 은 그대로다.
- Breadcrumbs: `ancestors` 열을 현재 페이지 기준으로 펼친 행을 읽는다.
  - Canvas 는 그 노드가 놓인 페이지를 현재 페이지로 본다.
  - Preview · Publish 는 세션의 현재 페이지를 쓴다.
- ADR-304 Dashboard preset 의 SideNavPanel · Breadcrumbs 는 놓을 때 이 collection 에 연결된 상태로 넣는다. 놓을 때의 기본은 사용자 결정 3 이다.

### 위험 수용 근거

- D 의 기술 MEDIUM 은 행을 읽는 세 곳이 하나의 투영 함수를 지나는지의 문제다. 정적 게이트 G1 과 live G3 로 닫는다.
- 유지보수 MEDIUM 은 다섯 규칙을 명령 검증 · 패널 · AI 노출 목록에 거는 일이다. 각 규칙이 거절 코드 하나와 시험 하나를 갖는다 (G1).
- 저장하는 값이 사용자 열뿐이라 원본이 둘이 되는 경로가 구조상 없다.

### 기각 사유

- **A 기각**: 항목을 만드는 세 번째 경로가 생긴다. 사용자가 원한 열 확장이 막힌다. 데이터 보기 · 반복 · Code 보기의 재구현 비용은 D 의 투영 함수 하나보다 크다.
- **B 기각**: 값 사본이 ADR-248 원본 하나 규칙을 어긴다. 외부 사례 (Payload) 가 같은 모양에서 stale 결함을 냈다. 사용자가 제기한 문제 그 자체다.
- **C 기각**: 문서 모델 전체 변경과 모든 프로젝트 변환이 필요하다. 개발 단계 결정 (마이그레이션 코드 0) 과 충돌한다.

> 구현 상세: [337-pages-system-collection-navigation-binding-breakdown.md](../design/337-pages-system-collection-navigation-binding-breakdown.md)

### 사용자 결정 (execute-adr 가 해당 Phase 에서 묻는다)

1. **경로 param 페이지 (`/posts/:id`) 의 기본 노출**: 권고 = 시스템 행에는 넣는다. `isDynamic` 열을 두고, 놓을 때 기본 보기는 그 행을 거른다. 메뉴에서 열 수 없는 경로이기 때문이다.
2. **시스템 collection 의 이름 · 아이콘 · Data 패널 위치**: 권고 = 이름 「Pages」, 목록 맨 위 고정, 잠금 표식.
3. **ADR-304 Dashboard 와 Components 패널에서 놓을 때의 기본**: 권고 = SideNav · SideNavPanel · Breadcrumbs 는 Pages 에 연결된 채 놓는다. 표본 항목 대신이다. 놓은 뒤 연결을 끊으면 지금처럼 손으로 적는 항목이 된다.
4. **참조 열 타입 (Decision 5)**: 권고 = 기존 필드 타입에 「Page」 하나를 더한다 (값 = 페이지 id, 편집기 = 페이지 Select). 다른 collection 참조로 일반화하는 것은 이 ADR 밖이다.
5. **하위 페이지가 있는 SideNav 행의 모양 (리뷰 Round 1 M1)**: 권고 = 행은 그 페이지로 이동 · 화살표는 열고 닫기 (RAC 기본 — 현재 표시 · `aria-current` 유지). 다른 안 = 행은 열고 닫기 + 첫 하위 행에 부모 페이지 「개요」 행 (항목이 하나 늘고 부모 행 자체에는 현재 표시가 없다).

## Risks

| ID  | 위험                                                                                                                    | 심각도 | 대응                                                                                                                                                                                                                                                                                                |
| --- | ----------------------------------------------------------------------------------------------------------------------- | :----: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | 행을 읽는 세 곳 중 하나가 투영을 빠뜨려 Canvas · Preview · Publish 의 항목이 다르다                                     |  HIGH  | G1 정적 게이트 (투영 함수 import 경로 3) + G3 live 세 표면 대조                                                                                                                                                                                                                                     |
| R2  | 시스템 열에 값이 저장되는 경로 (Data 패널 · AI `update_rows` · Code 보기 · 붙여넣기 · 가져오기)                         |  HIGH  | G1 — 진입 목록마다 거절 시험 (`adr313Wiring` 모양의 진입 목록 게이트). 원복 RED                                                                                                                                                                                                                     |
| R3  | 페이지 명령 뒤 연결 노드가 다시 읽히지 않는다 (stale 메뉴)                                                              |  MED   | 페이지 변경은 root 전체를 다시 만들지만 (`compositionRoot.ts:10448`) 행 캐시는 collection identity 를 봐 낡을 수 있다 — 행 캐시 (`fromCollectionEntry` · `catalogRuntimeData`) 에 페이지 의존을 늘 넣는다. 연결 root 로 좁히는 것은 그 다음. G2 단위 시험 (이름 · 경로 · 부모 · 순서 · 삭제 · undo) |
| R4  | 페이지 수에 비례하는 다시 읽기 비용                                                                                     |  MED   | G2 — 100 페이지 · 연결 노드 3 에서 페이지 이름 편집 frame p95 대조 (변경 전 arm = mock 행 편집)                                                                                                                                                                                                     |
| R5  | 부모 페이지 행의 `href` 를 비워 현재 표시 · `aria-current` 가 사라지거나, 묶음 행에 `href` 가 채워져 열고 닫기가 깨진다 |  MED   | Decision 6 `href` 규칙 · G3 live — 부모 페이지 직접 진입의 `aria-current` · 묶음 행 클릭 `aria-expanded`                                                                                                                                                                                            |
| R6  | 참조 collection 의 지워진 페이지 행이 조용히 빈 링크가 된다                                                             |  LOW   | Decision 5 의 「대상 없음」 표시 · 시험 1                                                                                                                                                                                                                                                           |

## Gates

측정 5 질문 (`measurement-validity.md`): 대상 = 실제 Builder 문서 (페이지를 손으로 만든다 — 합성 분포 인용 없음). 불리 케이스 = 페이지 삭제 · undo · 부모 바꾸기. 대조군 = 변경 전 mock 행 편집. oracle = 실제 DOM (Preview · Publish) 과 Canvas record 를 따로 읽는다.

| Gate | 시점      | 통과 조건                                                                                                                                                                                                                                                                                                                                                                                                             | 실패 시 대안                                     |
| ---- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| G0   | Phase 0   | 행을 읽는 진입 · 쓰는 진입 목록 실측 (breakdown §2) · 변경 전 기준선 (mock 행 편집 frame p95, 100 페이지 문서)                                                                                                                                                                                                                                                                                                        | 목록이 추정과 다르면 Phase 0 inventory 보강 (M3) |
| G1   | Phase 1·2 | (a) 투영 함수 하나를 세 행 원본이 import (정적) · (b) 다섯 규칙마다 거절 시험 + 원복 RED · (c) 쓰는 진입 목록 게이트 — 새 진입이 시스템 열을 쓰면 실패                                                                                                                                                                                                                                                                | 빠진 진입을 목록에 넣고 거절 경로 추가           |
| G2   | Phase 2   | 페이지 명령 7 종 (추가 · 이름 · 경로 · 부모 · 순서 · 삭제 · undo/redo) 뒤 연결 노드 행이 같은 step 에서 바뀜 (단위) · 100 페이지 이름 편집 frame p95 가 대조군과 같은 등급 (60 Hz floor 안)                                                                                                                                                                                                                           | 다시 읽기 범위를 연결 노드로 좁힘                |
| G3   | Phase 3·4 | live (실제 Builder): Breadcrumbs · SideNav · Nav 를 Pages 에 연결 → Canvas · Preview · Publish 에서 같은 항목 · 순서 · 현재 페이지 표시 → Navigator 에서 이름 · 경로 · 부모 · 삭제 → 세 표면이 즉시 따라감 · SideNav 하위 페이지가 있는 부모 페이지에 직접 진입 → 그 행 현재 표시 · `aria-current="page"` · 화살표 열고 닫기 (`aria-expanded`) · 묶음 행 (페이지 아님) 은 행 클릭 열고 닫기 · URL 불변 · page error 0 | 어긋난 표면의 행 원본 경로 수리 후 재실행        |
| G4   | Phase 5   | 여러 메뉴: 참조 collection 으로 상단 메뉴 · 지운 페이지 「대상 없음」 표시 · `pnpm codex:preflight` · `pnpm docs:stale-symbols` 통과                                                                                                                                                                                                                                                                                  | —                                                |

### Live Exercise

2026-12-10 — Playwright (Chrome headless) 가 실제 Builder (dev 5173) 에서 `apps/builder/scripts/adr337-g3-live.mjs` 를 돌렸다: **31/31 PASS · page error 0**. 사용자 확인이 아니라 하니스 판정이며, 화면은 스크린샷 (Data 패널 · Design 패널) 으로 함께 봤다.

- G3 (Phase 3 · 4): 페이지 Home · Docs · Guide (Docs 아래) · Post (`/posts/:id`) 와 페이지마다 팔레트로 놓은 Breadcrumbs · SideNav (놓을 때 연결) · Nav.
  - Canvas record 와 Preview (비교 모드 iframe) DOM 의 항목 · 순서 · href 가 같고, `:param` 페이지는 빠진다.
  - 이름 · 경로 변경과 삭제 · undo 를 두 표면이 같은 step 에서 따라간다.
  - Publish 창: 현재 행 `aria-current="page"`. 부모 페이지에 직접 들어가도 그 행이 현재이고, 화살표로 열고 닫히며 URL 은 그대로다.
  - SideNavPanel 의 SideNav 와 Autocomplete 의 ListBox 도 연결된다.
  - Data 패널: Pages 잠금 · 시스템 열 읽기 전용 · 이름 칸 입력 → 페이지 이름 변경.
- G4 (Phase 5): Data store 로 「Top menu」 (label · page 「Page」 열, 행 Start → Home · Gone → 없는 페이지 · Docs → Docs) 를 만들고 Home 에 Nav 를 놓아 그 collection 에 연결했다.
  - Canvas Nav 와 Preview 링크 = `Home /` · `Manual /manual`. Gone 행은 빠진다.
  - Docs 의 이름 · 경로를 바꾸면 메뉴가 같은 step 에서 `Docs again /docs-again` 이 된다.
  - Design 패널 Data source 가 「Top menu」 를 보이고, 그 아래 「1 rows point at a deleted page …」 가 나온다.
  - Data 패널 「Top menu」 격자의 page 칸 = `Home` · `Missing page` · `Docs again`.
  - Gone 행의 page 칸을 두 번 눌러 행 양식에서 「Docs again · /docs-again」 을 고르고 저장 → 문서의 그 칸 = Docs 페이지 id, Nav 에 그 행이 생긴다.
  - Publish 창은 Phase 5 절에서 따로 열지 않았다 (Publish 는 Preview 와 같은 세션 행 읽기 — G3 의 Publish 확인).

## Consequences

### Positive

- 페이지를 한 곳 (Navigator) 에서 바꾸면 연결된 Breadcrumbs · SideNav · Nav 가 같은 step 에서 따라간다. 손 재입력이 사라진다.
- 메뉴만의 값은 사용자가 열로 더한다. 페이지 모양 (`PageEntry`) 은 커지지 않는다.
- 데이터 보기 · 반복 표시 · 계산 열 · Code 보기를 그대로 쓴다. 항목 경로가 늘지 않는다.
- 같은 투영 함수로 다른 컴포넌트 (Select 의 페이지 선택 · Table 의 사이트맵) 도 페이지 목록을 읽을 수 있다.

### Negative

- 「저장 행이 없는 collection」이라는 새 행 원본 종류가 생긴다. 행을 읽는 새 소비처는 이 투영을 지나야 한다 (G1 이 막는다).
- Data 패널에 읽기 전용 열 · 행 추가 불가라는 예외 표시가 생긴다.
- 시스템 열 이름 8 개가 예약어가 된다.
