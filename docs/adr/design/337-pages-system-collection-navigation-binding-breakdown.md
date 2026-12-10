# ADR-337 breakdown — Pages 시스템 collection · 내비게이션 연결

> 본문: [ADR-337](../completed/337-pages-system-collection-navigation-binding.md). 이 문서는 Phase · 파일 · 시험의 구현 상세다. 결정은 본문이 정본이다.

## 1. 전제 점검 (fork 4 질문)

새 ADR 분리가 아니다. 선행 ADR (248 · 286 · 291 · 284 · 310 · 304) 의 결정 위에 행 원본 하나를 더한다.

- **base / 응용**: base = 문서 데이터 층 (Pages 시스템 collection), 응용 = 내비게이션 컴포넌트의 연결과 ADR-304 preset 기본값. 같은 ADR 안에서 base 를 먼저 (Phase 1 · 2), 응용을 나중에 (Phase 3 · 4) 한다.
- **schema 직교성**: 새 entry kind 없음. `CollectionEntry` 에 표식 하나 (`system: "pages"`) 뿐이다. 페이지 schema 는 무변경이다.
- **의존 방향**: 시스템 collection → `PageEntry` (읽기 전용). 반대 방향 (페이지가 collection 을 읽음) 은 없다.
- **판독**: 전제는 사용자 대화로 확정했다 (본문 Status). 판독은 phase 당 1 + 수리 검증 1.

## 2. Phase 0 — 진입 목록 실측 (G0)

변경 전에 아래 두 목록을 코드에서 다시 세고 이 절에 기록한다.

### 2.1 행을 읽는 진입 (실측 2026-12-09, HEAD `65a99e6c9`)

문서 `CollectionEntry` 를 행 원본으로 바꾸는 곳은 둘이고, 나머지 소비처는 그 결과를 읽는다.

| 진입                           | 파일                                                                   | 투영                                                                                                                                                                                                         |
| ------------------------------ | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Canvas 행 · Builder data store | `catalogRuntime/catalogDataRead.ts` `fromCollectionEntry`              | 여기서 — Canvas (`catalogBuilderBoundRows`) · `useDataStore` 투영 (`catalogDataStore.ts`) · Data 패널 · Properties · AI 읽기 (`dataToolReadModel` · `getCollection`) · Code 보기 snippet 이 이 결과를 읽는다 |
| Preview · Publish 세션         | `runtime/catalogData.ts` `catalogRuntimeData` (`collectionOf`)         | 여기서 — 세션 `collections` → store `sourceList` (배열 identity 로 새 답 판정) · `eventCalendarLocal` · `catalogTableController` 가 이 결과를 읽는다                                                         |
| Code 보기 데이터 파일          | `packages/shared/src/codeView/files/definitions.ts` (`entry.mockData`) | 여기서 — entry 를 직접 읽는 세 번째 곳                                                                                                                                                                       |

`catalogBoundRows` 호출자 (세션 · Canvas · `eventCalendarLocal` · `catalogTableController`) 는 모두 위 두 원본 뒤다. 프로젝트 파일 내보내기 · 저장은 entry 그대로 (사용자 값만 — 맞음).

**schema 를 entry 에서 직접 읽는 곳** (투영을 지나지 않는다): `resolution/dialogSample.ts:180,459` · `resolution/resolver.ts:5996` (작성 정렬) · `runtime/filterBar.ts:68,91` · `runtime/catalogTableController.ts:2242` (참조 열) · `runtime/compositionRoot.ts:2925` (참조 독자) · 문서 검증 `KEY_FIELD_MISSING` (keyField 는 저장 schema 안). → 시스템 열의 **schema 정의는 표식 entry 의 `schema` 에 저장**하고 (고정 field id `f-pages-<열>`), 값은 투영한다. schema 정의는 페이지 값이 아니라 원본 둘 문제가 없다. 검증은 시스템 field 가 고정 목록과 같기를 요구한다 (`PAGES_COLUMN_RESERVED`).

### 2.2 행 · 셀 · 설정을 쓰는 진입

Builder 의 행 진입 (붙여넣기 · 파일 · 가져오기 · 격자 입력 · 행 양식 · Form 값 · AI · Builder API 실행) 은 모두 `useDataStore.applyDataChange` → `reduceDataOps` → sink (`catalogDataStore.ts` `toCollectionEntry`) → `setDataEntries` 한 명령이다. Code 보기 · 가져오기 · AI 명령도 문서 명령이다. → **거절의 정본 = 문서 검증 하나** (`validation.ts` entry 검증 + `graph.ts` 교차 검증). store 왕복은 투영 행을 들고 있으므로 되쓰기 (`toCollectionEntry`) 가 시스템 셀을 벗기고, 행 추가 · 삭제 · 시스템 셀 변경을 그 자리에서 거절한다 (패널 안내용 — 검증이 최종 방어).

| 쓰기                                                                                                                  | 막는 곳           | 코드                                 |
| --------------------------------------------------------------------------------------------------------------------- | ----------------- | ------------------------------------ |
| 저장 행에 시스템 열 key (`id` 제외)                                                                                   | entry 검증        | `PAGES_SYSTEM_CELL`                  |
| 저장 행 key 가 라우트 페이지 id 가 아님 (행 추가 · 고아)                                                              | 교차 검증         | `PAGES_ROW_ADD`                      |
| store 왕복에서 행 수 · id 집합이 페이지와 다름                                                                        | 되쓰기            | `PAGES_ROW_ADD` · `PAGES_ROW_REMOVE` |
| 사용자 열 key · id 가 예약어 · 시스템 field 변경 · 삭제                                                               | entry 검증        | `PAGES_COLUMN_RESERVED`              |
| 표식 collection 둘 · 삭제 · `useMockData: false` · `keyField` 변경 · `save` · endpoint 가 채움 (`targetCollectionId`) | entry · 교차 검증 | `PAGES_SYSTEM_COLLECTION`            |
| Preview · Publish 세션 `insert` · `remove` (규칙의 행 편집)                                                           | 세션              | 보고 (조용한 no-op 금지) — Phase 2   |

설정 쓰기 (`useMockData` · `keyField` · `save` · endpoint 대상) 는 다섯 규칙에 없던 진입이다 — 투영 행을 `runtimeData` 로 덮거나 key 를 바꾸므로 규칙 1 (행 존재는 페이지) 의 연장으로 거절한다 (Phase 0 inventory 보강, M3).

### 2.3 기준선 (G0 — 2026-12-09 실측)

`apps/builder/scripts/adr337-g0-baseline.mjs` — 새 프로젝트에 Add page 명령 모양 (`catalogNewPageCommand`) 으로 99 페이지 (3 단 트리) · 100 행 mock collection 을 Breadcrumbs + Tree (`parentId` 트리 — SideNav 대신) + ListBox (Nav 대신) 에 연결. 편집마다 `workspace.execute` 시간과 다음 두 frame 간격, 30 회 × 교대 3 쌍. 조건: Playwright Chrome headless · visible · CPU throttle 없음 · 1600×1000. 두 arm 의 record 2,118 · 행 record 165 (같은 문서).

| arm                        | exec p50 / p95 (ms)                     | frame p50 / p95 (ms)                    |
| -------------------------- | --------------------------------------- | --------------------------------------- |
| mock 행 이름 편집 (대조군) | 75.6 / 82.9 · 72.2 / 75.7 · 71.9 / 75.7 | 81.3 / 93.7 · 80.1 / 85.1 · 79.2 / 84.7 |
| 페이지 이름 편집           | 77.3 / 87.2 · 76.1 / 85.2 · 75.3 / 79.4 | 80.2 / 90.8 · 79.3 / 90.0 · 79.3 / 84.7 |

읽기: 대조군도 60 Hz 밖이다 — 100 페이지 문서의 편집은 지금 root 전체를 다시 만든다 (페이지 = `structureChanged`, mock 행 = `dataReaderRoots` 가 그 root). G2 판정은 「같은 등급」 (대조군 대비) 으로 한다. 60 Hz floor 미달은 이 ADR 이전부터의 비용이라 G2 실패 사유가 아니다 — 기록만.

## 3. Phase 1 — 시스템 collection 과 투영 (G1 a · b)

- `CollectionEntry.system?: "pages"` · 문서 검증: 시스템 collection 은 프로젝트당 하나 · 삭제 거절 · `mockData` 행 key 는 페이지 id 만.
- 투영 함수 `pagesSystemRows(graph | reader)` — `packages/shared/src/catalog/runtime/pagesSystemRows.ts`. 본문 Decision 2 의 8 열, `pageIds` 순서, 부품 page 제외, 사용자 열 left join.
- 표식 entry 가 없을 때의 가상 collection (읽기 쪽) 과 첫 쓰기 명령의 entry 생성 (같은 step).
- 다섯 규칙의 거절 코드: `PAGES_ROW_ADD` · `PAGES_ROW_REMOVE` · `PAGES_COLUMN_RESERVED` · `PAGES_SYSTEM_CELL` — 시험마다 원복 RED.
- 페이지 삭제 명령이 그 행의 사용자 값도 지운다 (`removePage` 의 같은 transaction).

## 4. Phase 2 — 읽는 진입 연결 · 다시 읽기 (G1 c · G2)

- §2.1 의 진입 전부가 `pagesSystemRows` 를 지난다. 정적 게이트 `adr337PagesProjection.static.test.ts` (import 경로).
- §2.2 의 쓰는 진입 목록 게이트 — 새 진입이 시스템 열을 쓰면 실패.
- 지금 페이지 · 프로젝트 entry 변경은 `compositionRoot.ts:10448` `structureChanged` 로 root 전체를 다시 만든다 그러나 행 캐시 `fromCollectionEntry` · `catalogRuntimeData` 는 collection identity 를 봐서 투영 행이 낡을 수 있다 — 페이지 의존 (`pageIds` · 페이지 entry revision) 을 캐시 키에 늘 넣는다 (리뷰 Round 2). 그 다음 비용을 줄이려면 연결 root 의존 (`dataReaderRoots`) 으로 좁힌다.
- G1 의 import 정적 검사는 호출 · 캐시 갱신까지는 증명하지 않는다 — 그것은 G2 단위 (페이지 명령 뒤 결과) 와 G3 live 가 맡는다.
- 단위: 페이지 명령 7 종 뒤 연결 노드 record 가 같은 step 에서 바뀐다.
- 측정: §2.3 과 같은 조건에서 페이지 이름 편집 frame p95.

## 5. Phase 3 — 컴포넌트 연결 (G3 일부)

- `COLLECTION_TYPE_TABLE` 에 `SideNav` (item `SideNavItem`, `parentId` 트리) · `Nav` (item `Link`).
- SideNav 트리 바인딩: Tree 의 `nestTreeRows` 경로를 SideNav 에 연다. 페이지 행은 하위 행이 있어도 `href` = `route` (현재 표시 · `aria-current` — 본문 Decision 6, 리뷰 Round 1 M1). 묶음 행 (페이지 아님) 만 `href` 없음 (RAC 열고 닫기). 사용자 결정 5.
- Breadcrumbs: `ancestors` 를 현재 페이지 기준으로 펼친 행 — Canvas = 노드가 놓인 페이지, Preview · Publish = 세션 현재 페이지.
- 현재 페이지 표시: 세션 경로와 `route` 비교 (RAC 가 `aria-current`).
- Properties 의 Data source 에서 「Pages」 를 고를 수 있다 (사용자 결정 2 의 이름 · 위치).

## 6. Phase 4 — Data 패널 · 놓기 기본값 (G3)

- Data 패널: 시스템 열 읽기 전용 · 이름 · 경로 · 부모 칸 편집은 페이지 명령 (`updatePage`) 으로, 행 추가 · 삭제 버튼 없음, 잠금 표식.
- 사용자 결정 1 (`isDynamic` 열 · 기본 보기) · 3 (놓을 때 Pages 에 연결) 적용 — ADR-304 Dashboard preset 의 SideNavPanel · Breadcrumbs 포함.
- live G3 (본문 Gates).

## 7. Phase 5 — 여러 메뉴 (G4)

- 필드 타입 「Page」 (사용자 결정 4) — 값 = 페이지 id, 편집기 = 페이지 Select.
- 참조 열 옆 읽는 시점 열 `<열>.name` · `<열>.route`, 지워진 페이지 「대상 없음」 (`rows.view.broken` 방식).
- `pnpm codex:preflight` · `pnpm docs:stale-symbols`.
- 규칙 문서: `data-interaction.md` §4 에 「Pages 시스템 collection」 한 줄 (투영 함수 · 다섯 규칙 · 게이트 이름).

## 8. 기록

### Phase 0 — 2026-12-09

§2 참조. 기준선 하니스 `apps/builder/scripts/adr337-g0-baseline.mjs`. 사용자 결정 1 · 2 · 3 · 5 = 권고안.

### Phase 1 · 2 — 2026-12-09

- 구현: `document/pagesSystem.ts` (고정 schema 9 열 `f-pages-<열>` · 투영 · 되쓰기 · entry · 교차 검사) · `CollectionEntry.system` · 검증 배선 (entry 검증 + `validateStructuralDelta` 의 `validatePagesSystem`) · `removePage` 동반 · `setDataEntries` 삭제 거절 · `fromCollectionEntry` · `catalogRuntimeData` · Code 보기 파일 투영 · Data store 되쓰기 (`toPagesEntry`, 명령 안에서) · 첫 연결이 entry 를 만든다 (`catalogBindingCommand`) · 세션 행 편집 거절.
- 설계 구체화: 시스템 열의 **schema 정의는 저장**한다 (entry 를 직접 읽는 schema 소비처 6 곳 — §2.1). 값은 저장하지 않는다. 가상 Pages (entry 없음) 는 Data store 목록에만 (`catalogCollectionTables` `virtualPages`) — Canvas · Code 보기는 문서 entry 만 읽는다 (없는 entry 에 연결할 수 없다).
- contract: 올리지 않음 — `system` 은 선택 키라 옛 문서가 그대로 열린다 (HC2 「표식 하나 이하」).
- 시험: `adr337PagesSystem` 7 · `adr337PagesCommands` 1 (명령 7 종) · `adr337PagesPreview` 1 · `adr337PagesProjection` 3. 원복 RED: 교차 검증 · entry 검증 · 삭제 동반 · 삭제 거절 · Canvas 캐시 의존 · 세션 캐시 키 · 첫 연결 생성 · 세션 거절 — 8 변이 모두 실패, 바이트 복원 확인.
- 인접: shared commands · document · transactions · codeView 744 · builder catalogRuntime · datatable · stores · ai · properties 6,233 통과. 바뀐 기대 3 (Data store 목록에 Pages 가 늘 있음 — 결정 2) · coverage 표 스냅샷 1.
- G2 측정 (같은 하니스 `--pages-bound`): 페이지 이름 편집 exec p95 85.7 / 87.3 / 95.0 · frame p95 91.6 ~ 97.1 ms (record 2,118 · 행 165 — 변경 전과 같음). 대조군 (변경 전 mock 편집) 75.7 ~ 82.9 · 변경 전 페이지 편집 79.4 ~ 87.2 → 같은 등급 (+5 ~ 8 ms = 연결 3 의 행 다시 읽기). 60 Hz floor 는 대조군도 밖이라 기록만 (본문 G2 의 괄호 조건은 이 문서에서 달성 불가 — 사용자 보고).

### 판독 Round 3 (Phase 1 · 2 구현 — reviewer agent, 2026-12-09)

- h1 HIGH fixed — 페이지 이름 · 경로 · 부모 편집 (page entry 만 바뀜) 뒤 Data store 의 Pages 표가 낡아, 이어진 사용자 열 편집이 `PAGES_SYSTEM_CELL` 로 거절됐다. store 투영 구독이 `project:page:` 변경도 다시 투영한다 (`catalogDataStore.ts`). RED → GREEN (`adr337PagesCommands` — rename 뒤 store 이름 · `set_cell` 사용자 열 저장).
- m2 MEDIUM fixed — Home 아래에 둔 페이지의 `depth` 가 0 이었다. depth = 부모 사슬 깊이 (Navigator `depthOf` 와 같다), `ancestors` 는 Home 을 한 번만 (Home 이 사슬에 이미 있으면 붙이지 않는다). RED → GREEN (`adr337PagesSystem`).
- LOW fixed — Data 패널에서 Pages 행을 옮기면 조용히 무시됐다 → 되쓰기가 `PAGES_ROW_ORDER` 로 거절 (규칙 4).
- LOW deferred — Code 보기의 Pages 데이터 파일 편집은 `PAGES_SYSTEM_COLLECTION` 으로 거절된다 (안내 문구 전용화는 Phase 4 Data 패널 문구와 함께) · 문서 로드 때 고아 행 검사 없음 (만드는 경로 없음 — `removePage` 동반) · `viewAuthoring` 이 가상 Pages 를 참조 대상으로 고를 수 있는지 미확인.
- 실행자 종결 (수리 검증은 단위 RED → GREEN — review-loop-closure §1).

### Phase 3 — 2026-12-09

- SideNav = 반복 표 행 (`recursive`, `insert: false`) · SideNavItem 을 Tree 처럼 중첩 (`isTreeItemRecord`). Nav 의 Link 는 표 행이 아니라 `GROUP_REPEAT_ITEMS` (`Link → Nav` — Nav 아래에서만 행 항목. 표 행으로 두면 모든 Link 가 행 항목 후보가 된다 — 범위를 좁힘, 본문 Decision 6 의 「표에 더한다」 를 구현에서 구체화).
- Pages 연결 step 에서 행 템플릿 항목에 `href: "{route}"` (Breadcrumb · SideNavItem · Link) · `textValue: "{name}"` (SideNavItem) · `children: "{name}"` (Link) — `pagesRowTemplateProps` (`dataBindingCommand.ts`). `textValue` 를 행 바인딩 가능 키에 더함 (항목의 표본 typeahead 글자 「Item」 이 행마다 남았다).
- Breadcrumbs + Pages = 노드가 놓인 페이지의 Home → 그 페이지 사슬 (`compositionRoot.ts` `breadcrumbTrail` — 페이지 = owner 사슬, 원본 안이면 instance 경로의 바깥 instance · `pagesSystemNodePage` · `pagesSystemTrail`). Canvas 는 그 노드의 페이지, Preview · Publish 는 보이는 페이지 root 의 record 라 같은 판정.
- Data source 의 「Pages」: Data store 목록 맨 위 (가상 포함 — 사용자 결정 2) 라 Properties 의 Data source 에서 고를 수 있고, 고르면 그 step 에서 entry 가 생긴다.
- 시험: `adr337PagesNavigation` (Breadcrumbs 두 페이지 · SideNav 트리 · Nav) — 원복 RED 6/6 (트리 중첩 · 표 행 · Link 그룹 · 템플릿 props · 조상 행 · textValue). 바뀐 기대: `adr310CollectionTypeTable` (SideNav 행 · SideNavItem 재귀 제외 · SideNavSection 은 항목 아님) · `adr310ItemsHosts` (S2 `SideNavProps` 가 `items` 를 받음).
- 넓은 실행: shared 3,751 · builder 10,890 통과. 실패 중 `adr322D1Static` 은 이 변경이 닿지 않는 `components/Cascader.tsx` 를 읽는 정적 시험 (기존), `adr327LegendToggle` · `adr327ScopeConditions` 는 단독 재실행 통과 (부하 중 시간 의존).
- 남은 것 (Phase 4): live G3 — 세 표면 · 현재 페이지 표시 · `aria-current` · 묶음 행 열고 닫기.

### Phase 4 (부분) — 2026-12-09

- 사용자 결정 1: 처음 Pages 에 연결하는 step 이 바인딩 보기에 `isDynamic = false` 한 조건을 넣는다 (`pagesDefaultView` — 이미 Pages 연결이면 작성한 보기 그대로). 원복 RED 확인.
- 사용자 결정 3: 팔레트 · 레이아웃 preset 으로 놓은 Breadcrumbs · SideNav 가 같은 step 에서 Pages 에 연결된다 (`catalogPagesNavPlacement` — `paletteInsert.ts` · `layoutPreset.ts`). `catalogPaletteDefinitionId` 를 leaf `paletteDefinition.ts` 로 옮겨 `paletteInsert` ↔ `dataBindingCommand` 순환을 막음.
  - **SideNavPanel — 근본 해결 (사용자 결정 2026-12-09 「slot + 재발 방지 게이트」)**: 그 안 SideNav 는 원본 template 자리라 binding 을 둘 자리가 없었다 (`fields.ts` `FIELD_NOT_PATCHABLE` — Properties 의 Data source · AI · preset 모두 같은 곳에서 막힘). 원인 = RAC · S2 에서 author 의 children 인 collection (S2 SideNavPanel 은 `items` 가 없고 안의 SideNav 가 받는다) 을 원본이 고정 자리로 박음. 비교한 셋 — 연결 시 소유 노드로 들어 올림 (편집이 몰래 구조를 바꿈 · 원본 따라가기 끊김) · binding 을 자리 override 에 (binding 독자 전부 변경 — 별도 ADR 규모) · **slot + 게이트 (채택 — RAC 구성 · 빌더의 「slot 호스트 전부」 패턴과 맞음)**. `component-sidenavpanel` · `-end` 의 `__content` frame 을 slot `Content` 로 → 놓으면 SideNav 가 소유 노드 (`ownSlotContents`). 옛 문서의 slot 을 소유하지 않은 패널도 원본 내용을 그대로 그린다 (항목 4 실측) → contract 무변경.
  - 재발 방지 게이트 `adr337OriginCollections.static.test.ts`: 원본 안 반복 collection 자리는 slot 안 · picker owner (`pickers`) · runtime 이 채우는 닫힌 목록 (18, 개수 고정) 중 하나. 게이트가 같은 부류 하나를 더 찾음 — **Autocomplete 의 ListBox** (RAC 에서 Autocomplete 의 목록은 author children). 루트를 slot 으로 바꾸면 Autocomplete 가 부품 host (2026-11-09) 에서 아무거나 받는 container 로 바뀐다 — 사용자 결정 2026-12-10 「그렇게 해」 로 `component-autocomplete` 루트를 slot `Content` 로 (RAC 에서 Autocomplete 의 field · collection 은 author children). `partsHosts.static.test.ts` 의 Autocomplete 를 free 로 옮김. 단위 (놓은 Autocomplete 의 ListBox → Pages 연결 → 페이지 이름) · 원복 RED (slot 제거 → 단위 · 게이트 둘 다 실패). 원복 RED: SideNavPanel slot 을 빼면 게이트 실패 확인.
- live G3 — `apps/builder/scripts/adr337-g3-live.mjs` **19/19** (SideNavPanel 의 SideNav · Autocomplete 의 ListBox 연결 + 입력으로 거르기 포함) (2026-12-09, Playwright Chrome headless, dev 5173): Home · Docs · Guide (Docs 아래) · Post (`/posts/:id`) 페이지 + 페이지마다 팔레트로 놓은 Breadcrumbs · SideNav (연결된 채) · Nav (연결 명령). Canvas: SideNav = 트리 (Post 제외) · Nav · Home 의 Breadcrumbs = Home · Guide 의 Breadcrumbs = Home › Docs › Guide. Preview (비교 모드): 같은 항목 · 마지막 조각 `data-current`. 페이지 명령: Docs → Manual · `/manual` 이 Canvas · Preview 에 같은 step 에서, Guide 삭제 · undo. Publish 창: Home 행 `aria-current="page"` · Manual 행 링크로 부모 페이지 직접 진입 → 그 행 `aria-current="page"` · 행 `aria-expanded` false → 화살표 → true (Guide 보임) · URL 불변 · page error 0.
  - 정정: 본문 G3 의 「Breadcrumbs 마지막 항목 `aria-current`」 — 현재 조각은 S2 `currentStyles` 대로 링크 없는 `div.breadcrumb-current` + RAC `li[data-current]` 다 (기존 D1, 이 ADR 이 바꾸지 않음). 하니스는 `data-current` 로 판정.
  - SideNav 의 `aria-expanded` 는 화살표 버튼이 아니라 행 (`role="row"`) 의 것 (RAC NavigationTree).

### Phase 4 (Data 패널) — 2026-12-10

- 이름 · 경로 · 부모 칸 = 그 페이지의 편집: `pagesSystemStoredRows` 가 세 열 (`PAGES_PAGE_FIELD_KEYS`) 의 변경을 거절하지 않고 `pageEdits` 로 돌려주고, Data store sink 가 `setDataEntries` 와 `updatePage` 를 같은 step 으로 묶는다 (`catalogDataStore.ts` `pagesEditCommands` — undo 한 번). 비운 부모 = 맨 위 페이지. 페이지 명령의 검사 (`ROUTE_TAKEN` · `HOME_PAGE_FIXED` · 부모 참조 · 순환) 가 그대로 막는다. 나머지 시스템 열 (`id` · order · depth · Home · `:param` · ancestors) 은 읽기 전용 — 격자 `isReadonlyField` 가 고정 필드 id 로 판정 (`pagesSystemFieldOf`).
- 격자 (Pages 일 때): Insert ▾ 에 행 · CSV 없음 (열만), 선택한 행에 Delete 없음 (복사 · 내보내기는 남음), 시스템 열 머리의 편집 · 이름 바꾸기 · 삭제 없음. 표 위 안내 한 줄 (`editorPagesSystem`). 목록 행 = 잠금 표식 · 설정 · 삭제 버튼 없음, 머리글 = 잠금 표식 · 이름 고정 (사용자 결정 2).
- 거절 안내: 격자 쓰기가 `notifyKnownRefusal` 을 거친다 — `PAGES_*` · `ROUTE_TAKEN` · `HOME_PAGE_FIXED` 가 이유 문구 (`operationNotice.ts`). 판독 Round 3 의 LOW 「Code 보기 거절 문구」 중 Data 패널 쪽은 이것으로 닫힘.
- 시험: `adr337PagesCommands` 둘째 (store 의 이름 · 경로 · 부모 칸 → 같은 step 의 페이지 명령 · undo 한 번 · 비운 부모 · 쓰인 경로 거절 · depth 거절) · `DataGrid.test` 「ADR-337 Phase 4」 · `adr337PagesSystem` 되쓰기 기대 갱신. 원복 RED 6/6 (읽기 전용 절 · 행 넣기 · 행 지우기 · 열 머리 · 세 열 거절로 되돌림 · 페이지 명령 빼기), 바이트 복원 확인.
- 넓은 실행: builder datatable · catalogRuntime · stores 5,384 통과 · shared catalog 2,172 통과 (실패 `adr322D1Static` 하나 — 읽는 `components/Cascader.tsx` 와 시험 파일이 HEAD 그대로라 기존 실패).
- live — `adr337-g3-live.mjs` **25/25** (6절 추가, 2026-12-10, Playwright Chrome headless, dev 5173): Pages 목록 행 잠금 · 버튼 0 · 머리글 잠금 · 안내 · 읽기 전용 열 (id · order · depth · isHome) · 편집 열 (name · route · parentId) · Insert ▾ = 「Insert column…」 하나 · Guide 의 name 칸 입력 「Handbook」 → 페이지 이름이 그 step 에서 바뀌고 Canvas Breadcrumbs 가 따라옴 · depth 칸 Enter 로 편집기 안 열림 · 선택 행 Delete 없음 · page error 0.
- 판독 Round 4 (reviewer agent): HIGH-1 (경로 칸이 Page Settings 경로 규칙을 건너뜀) · MEDIUM (이름 trim · 빈 값, 부모 선택지 · 깊이) 수리 — 세 칸이 페이지 편집기와 같은 판정 함수를 지난다 (`catalogPageRouteEdit` · rename trim · `catalogParentPageOptions`). 수리 검증 원복 RED 3/3 · 넓은 실행 builder 5,515 통과 · live 25/25 재실행. LOW 3 deferred ([reviews/337.md](../reviews/337.md) Round 4).
- (Phase 5 에서 닫힘) 부모 칸은 지금 페이지 id 글자다 — Phase 5 의 「Page」 필드 타입 (페이지 Select) 이 생기면 parentId 열이 그 편집기를 쓴다.

### Phase 5 (필드 타입 「Page」) — 2026-12-10

- 사용자 결정 4 = 필드 타입 「Page」 (기존 참조 필드로 Pages 를 가리키는 안은 고르지 않음). 값 = 페이지 id. 등록: `DATA_FIELD_TYPES` · builder `DataFieldType` · `normalizeRows` (글자) · 열 타입 목록 `FIELD_TYPES` + i18n · 문서 검증 (`page` 필드의 `reference` = `PAGE_FIELD_REFERENCE` 거절). AI 표 생성 타입 (`DATA_VALUE_FIELD_TYPES`) 에는 넣지 않음 — 페이지 id 는 프로젝트마다 다르다.
- 읽기 (`collections/pageField.ts` `withPageCells`): 행 사본에 `<열>.name` · `<열>.route` 를 붙이고 (저장 안 함 · `computedCopyOf` 로 편집은 원본 행), 지운 페이지를 가리키는 행은 빼고 센다. 빈 칸 행은 남는다 (묶음 행). 같은 행 · 페이지 · 열이면 같은 배열 (보기 memo 가 행 배열을 key 로 읽는다).
  - `catalogBoundRows` 맨 앞 `pageCellsTable` 이 바운드 collection 을 그 행으로 바꾼다 — Canvas · Preview · Publish 가 같은 함수. 원래 자리 (mock · API) 를 지킨다 (판독 Round 5). 결과 `CatalogBoundRows.missingPages`.
  - 페이지 = Pages 시스템 collection 의 행 (source id `pages` — `PAGES_DATA_ID`). Pages 자신의 「Page」 열은 자기 행을 읽는다 (판독 Round 5). Pages entry 가 없으면 이름 붙인 페이지는 모두 「대상 없음」 (조용히 통과하지 않음).
  - 보기: `viewRunSchema` 가 page 필드에 Pages 참조를 준다 — `[열, name]` 조건 · 정렬이 ADR-284 경로 그대로.
  - 저장형 템플릿 `{#<id>.route}` 는 행의 flat key `<key>.route` 를 먼저 읽는다 (`fieldTemplate.ts` — 이름형과 같은 우선순위).
  - 다시 읽기: 페이지 명령은 이미 모든 root 를 다시 그린다 (`structureChanged`) — 따로 의존을 두지 않음 (넣었다가 반증 시험이 없어 걷음).
- 쓰기: Data store sink 가 첫 「Page」 열을 쓰는 step 에서 Pages entry 를 만든다 (Decision 1 — undo 한 번).
- 연결: Page 열이 하나인 collection 에 Nav · SideNav · Breadcrumbs 를 연결하면 항목이 `{#<열>.route}` · `{#<열>.name}` (`dataBindingCommand.ts` `pageTemplatesOf` — Pages 는 그대로 `{route}` · `{name}`). Nav · SideNav 에 Data source 칸 (`dataBinding`) — Phase 3 에서 반복 표에만 넣고 패널 칸이 빠져 있었다 (live 에서 발견).
- UI: Data 패널 칸 = 페이지 이름 (지운 페이지 「Missing page」) · 편집 = 행 양식의 페이지 고르기 (`FieldValueInput` 의 `PropertySelect`, 선택지 `usePageOptions`). Pages 의 부모 칸도 같은 고르기 (Phase 4 의 남은 항목) — 선택지 = Page Settings 와 같은 `catalogParentPageOptions` (자기 · 하위 · 깊이 제한 제외, Home 은 고를 수 있음. 처음에는 Home 을 빼고 깊이를 보지 않아 쓰기 판정과 달랐다 — 2026-12-10 정리에서 맞춤). Design 패널 Data source 아래 「지워진 페이지를 가리키는 행 N 개는 목록에서 빠졌다」 (목록의 행 읽기와 같은 `catalogMissingPages`).
- 시험: shared `adr337PageField` 5 (세 경우 · 바운드 행 · 두 템플릿 형 · 보기 참조 · Round 5) · builder `adr337PageField` (첫 열 → entry · Nav 연결 · 세션 행 · 이름 변경 · 삭제 · undo) · `DataGrid.test` 「ADR-337 Phase 5」 2. 바뀐 기대: 열 타입 7 개 (`ColumnEditorPopover.test`) · 정적 게이트 `collectionResolve.static` 이 `PAGES_DATA_ID` 를 id 인자로 허용.
- 원복 RED 11: 행 읽기 연결 · flat key · sink entry · 보기 참조 · 메뉴 템플릿 · 빼고 세기 (6) · 부모 제외 · 칸 이름 · 행 양식 편집 (3) · Round 5 수리 2 — 모두 실패, 바이트 복원 확인.
- 넓은 실행: shared collections · catalog 2,558 + codeView · schemas · state · interactions 492 통과 (실패 `adr322D1Static` 하나 — ADR-335 `27ddac5854` 뒤 Cascader 가 `div` 를 그리지 않음, 이 변경과 무관). builder catalogRuntime · datatable · property · stores · preview · ai 7,651 통과.
- G4: `pnpm codex:preflight` 통과 · `pnpm docs:stale-symbols` 0 · `data-interaction.md` §4 한 줄 (`pnpm docs:rule-size` 통과).
- live — `adr337-g3-live.mjs` **31/31** (7절 추가 — 행 양식에서 고르기 · 저장 포함, 본문 `### Live Exercise`). 하니스는 앱의 data store 모듈을 resource 목록에서 찾아 import 한다 (dev 서버가 고친 모듈을 `?t=` 로 내면 맨 경로는 묶이지 않은 두 번째 store).
- 판독 Round 5 (reviewer agent): MEDIUM 2 수리 — (1) API collection 에 Page 열이 있으면 대체 table 이 `useMockData: true` 라 보기의 「전체 데이터」 판정이 늘 참 (부분 집계를 전체로 보임) → 원래 자리에 행을 넣음, (2) Pages 자신의 Page 열이 자기 source 를 빼고 찾아 그 행이 모두 빠짐 → 자기 행을 읽음. 수리 검증 원복 RED 2/2 · live 31/31 재실행. LOW deferred 2 ([reviews/337.md](../reviews/337.md) Round 5). 실행자 종결.
- Code 보기 데이터 파일의 행 타입: 「Page」 열 = `string` (페이지 id). JSON schema 내보내기 · 기본값 판정은 기본 분기 (글자) 그대로.
- 보기: 패널 (`catalogViewFields`) 도 같은 `viewRunSchema` 를 읽어 `page.name` · `page.route` … 를 보기 필드로 낸다. 연결 보기의 `[page, name]` 조건은 `catalogBoundRows` 로 시험 (`adr337PageField` 「보기」).
- (닫힘 2026-12-10) 메뉴 collection 을 `parentId` 트리로 SideNav 에 연결했을 때 부모 행의 페이지가 지워지면: 그 행만 빠지고 (세어짐) 하위 행은 맨 위 행으로 남는다 (`parentRowsToTree` — 「부모 없는 행은 root」). 탐침 시험으로 확인, 코드 변경 없음.
- (닫힘 2026-12-10) 판독 Round 5 LOW — Design 패널 「대상 없음」 수가 API 표에서도 mock 행을 셈 → 목록이 읽는 행 (`resolveCollectionSnapshot`) 에서 센다. 시험 `CollectionBinding.test` 「ADR-337」 · 원복 RED 확인.
- 본문 이동: `completed/` 에 새 본문을 만들고 링크 검증 · README 완료 표 · 열림 5 · 완료 354 반영. 옛 경로 (`docs/adr/337-…md`) 삭제는 사용자 확인 뒤.
- 메뉴 항목 글자 = 페이지 이름이다 (`{#<열>.name}`). 메뉴만의 이름은 사용자 열 + 템플릿 편집 또는 계산 열 (Decision 4) 로.

### 후속 (2026-12-10) — 건너뛴 항목 재확인

- 전제 정정 (사용자): Breadcrumbs 는 대부분의 페이지에 위치 정보로 들어간다. 「모든 페이지에 하나씩」 이 보통 입력이다.
- 사용자 결정 1 의 기본 보기 (`isDynamic = false`) 는 Breadcrumbs 에 붙이지 않는다 — 상세 페이지가 자기 경로에서 빠졌다. `pagesSystemTrail` 이 정한다: 현재 페이지는 늘 있고, 위의 `:param` 페이지는 뺀다.
- 읽기: `breadcrumbTrail` 이 행 key 목록 (`CatalogRowBinding.only`) 을 넘기고 `catalogBoundRows` 가 보기 뒤 · 항목 앞에서 그 행만 남긴다 (보기 memo 는 한 번 · 100 행 창에 잘리지 않음). 측정 (dev · headless · 페이지마다 Breadcrumbs 1, 편집 20 회 × 3 쌍): 편집당 25 페이지 약 0.6 → 0.4 ms · 100 페이지 5.2 ~ 6.2 → 1.6 ~ 1.9 ms · 300 페이지 10 ~ 11 ms (전 값 없음). 남은 것 = Breadcrumbs 마다 페이지 목록이 그대로인지 확인하는 비용 (페이지 수에 비례).
- 규칙 1 · 3 의 세션 거절을 한 곳으로: 행 추가 · 삽입 · 이동 · 삭제는 `edit()`, 시스템 열 쓰기는 `itemFields` (`system`). `update` · `updateMany` 는 거절이 없어 이름 · 경로가 바뀌었다.
- `parentId` 는 저장 타입 `string` 그대로 (entry 검증이 열을 그대로 대조한다) 이고 `isPageField` 가 고정 id 로 페이지 참조로 읽는다.
- 확인: 수정 전 코드에서 탐침 시험으로 두 결함 (세션 수정 성공 · 상세 페이지 누락) 재현, 수정 뒤 단위 · live 38/38 (공용 레이아웃의 Breadcrumbs 하나 · 상세 페이지 · 부모 이름 · 규칙 거절). 원복 변이 시험은 실행하지 않았다 (권한 거절).
