# ADR-329 breakdown — Blocks (Components 패널 컴포넌트의 조합)

> 본문: [ADR-329](../329-component-blocks-recipe-insert.md). 이 문서는 구현 상세 · 조합표 · 조사 결론을 둔다. 코드 인용은 2026-12-03 HEAD `c29898487` 기준이고 Phase 0 이 다시 대조한다 (리뷰 round 1 에서 `document/types.ts` 줄 · contract · F5 · F12 · F13 은 `230e4b607` 로 다시 확인했다).

## 1. 전제 점검 (fork 4 질문)

이 ADR 은 사용자가 직접 요청한 새 ADR 이다 (`/create-adr` 2026-12-03). ADR-311 이 `block` 종류를 예약해 두었으므로 두 ADR 의 관계를 적는다.

1. **base / 응용**: 이 ADR (329) 이 블록의 **출처와 삽입** (등록표 · recipe · 컴파일러) 을 정하고, ADR-311 은 그 등록표를 읽어 **그림을 만드는 소비자** 다. 311 의 `block` 종류에 한해 329 가 선행이다. 311 의 `component` · `layout` 종류는 329 와 무관하게 진행된다.
2. **schema 직교성**: 329 는 문서 스키마를 바꾸지 않는다 (recipe 는 Builder 코드, 결과는 보통 노드). 311 의 것은 자산 manifest (목록 revision · digest) 다. 겹치는 것은 블록의 안정 id 하나 (`assetId`) 다.
3. **선행 전제의 재검증**: 311 의 권고 「snapshot 조합 삽입을 기본으로, 기존 definition 참조형은 기존 instance 규칙」 을 그대로 승계하지 않고 조사로 다시 봤다 — 라이브러리는 전부 복사이고, 빌더는 사본과 연결형을 이름을 갈라 같이 둔다 (§12.3). composition 에는 연결형 (「Create component」) 이 이미 있어 블록이 연결형을 맡을 이유가 없다. 결론은 311 의 권고와 같고, 확정은 사용자 결정 1 이다 (311 이 「Blocks 활성화 단계에서 확정」 으로 남긴 그 결정).
4. **판독에 미루지 않음**: 위 셋을 본문 Status · Decision 12 에 적었다.

## 2. 코드 사실 → 바꿀 자리

| #   | 사실 (직접 확인한 것)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | 바꿀 자리                                                                                                                                   |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | 팔레트 삽입은 `catalogPaletteInsertPlan` (`catalogRuntime/paletteInsert.ts:167`) 이 노드 하나를 만들어 `insertNodes` 로 넣는다. 정의 id 는 `catalogPaletteDefinitionId` (`:52`), 처음 prop 은 `catalogCreationProps` (`:71`), 처음 style 은 `catalogCreationStyle` (`:106`)                                                                                                                                                                                                                                                                                                                         | 블록 컴파일러가 노드마다 **같은 세 함수** 를 부른다 (팔레트와 다른 노드가 나오지 않게)                                                      |
| F2  | 자리 찾기는 `catalogInsertPlacement(host, build, options)` (`:257`) — 후보 (선택 → 조상 → content) 마다 `build(candidate)` 의 명령을 그래프에 대 보고 받는 첫 후보를 고른다                                                                                                                                                                                                                                                                                                                                                                                                                         | `build` 에 블록 명령을 넘긴다 — 새 자리 규칙 없음                                                                                           |
| F3  | `insertNodes({ parent, index, entries, rootIds, related, newId, label })` (`commands/structure.ts:252 ~ :264`) — `assertNestable` → create → `addRelated` → `placeAt(itemContentParent(…))` → `ownSlotContents` → `assertTablesAligned`                                                                                                                                                                                                                                                                                                                                                             | 그대로                                                                                                                                      |
| F4  | `sequence(label, steps, selectAfter)` (`catalogRuntime/viewAuthoring.ts:514`) — 단계마다 앞 단계가 올린 기록 위에서 계획한다. 「필터 바 추가」 가 이 모양이다 (`filterBarAuthoring.ts:36 ~ :63`)                                                                                                                                                                                                                                                                                                                                                                                                    | 블록 한 개 = `sequence` 하나                                                                                                                |
| F5  | 빠른 연결은 명령 목록 (`insertTableColumns` + `catalogBindingCommand`) 을 만들고 collection 생성 op 와 함께 `store.apply` 에 넘긴다 (`panels/datatable/usage/catalogQuickConnectHost.ts:118 ~ :175`). `catalogDataStore.commit` 이 `setDataEntries` 와 그 문서 명령을 `composeOver` 로 묶어 `workspace.execute` 한 번에 실행한다 (`catalogDataStore.ts:272 ~ :335`) — 한 step 은 이미 성립하고, History 라벨은 데이터 변경의 것이며 `selectAfter` 는 전달되지 않는다                                                                                                                                | 명령 조립 부분을 공용 함수로 뽑는다 (R3 — 블록의 노드 삽입 · 라벨 「Insert block」 · 루트 선택이 같은 step 에 드는지 Phase 0 RED)           |
| F6  | 「Pages」 는 `catalogPagedListCommand(workspace, elementId, listId, size, connected)` (`pagedList.ts:25`) — workspace 와 그려진 record 를 받는다                                                                                                                                                                                                                                                                                                                                                                                                                                                    | 블록은 그려지기 전 노드를 다루므로 안쪽의 `setRowDisplay` + Pagination 삽입 조합을 직접 쓴다                                                |
| F7  | 원본 template 의 글자는 `localizedProps` (`document/types.ts:2069`) 이고 `catalogTemplateProps(template, language)` (`templateLocalizedProps.ts:22`) 가 site 언어 (`catalogSiteLanguage` `:7`) 로 푼다                                                                                                                                                                                                                                                                                                                                                                                              | recipe 노드의 글자가 같은 모양 · 같은 함수                                                                                                  |
| F8  | 패널은 `ComponentList` 하나 (`panels/components/ComponentList.tsx`) — 검색 · 최근 (`useRecentComponents`) · 즐겨찾기 (`useFavoriteComponents`) · 분류 `Section`                                                                                                                                                                                                                                                                                                                                                                                                                                     | 탭 `Components \| Blocks` · Blocks 본문은 lazy 컴포넌트                                                                                     |
| F9  | AI 골격 `LAYOUT_TEMPLATES` (`services/ai/templates/layoutTemplates.ts:27`) 의 type 에 팔레트에 없는 `Heading` 이 있다                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | 등록표 요약으로 교체 (결정 10)                                                                                                              |
| F10 | `copyNodes` (`structure.ts:1740`) → `CatalogClipboard` (`:1727` — `rootIds` · `entries` · `sourceProjectId` · `definitions` · `tokens`) → `pasteNodes` (`:1816`)                                                                                                                                                                                                                                                                                                                                                                                                                                    | 내 블록의 저장 모양 · 삽입 (결정 9)                                                                                                         |
| F11 | 번들 상한 `BUILDER_CEILING = 1_740_000` (`apps/builder/scripts/adr201-bundle-gate.mjs:28`) · 2026-12-03 기준선 1,736,105 B (ADR-328 Phase 0 기록 — ADR-328 구현 뒤 값은 Phase 0 이 다시 잰다)                                                                                                                                                                                                                                                                                                                                                                                                       | lazy chunk · G2                                                                                                                             |
| F12 | 열 메뉴는 팔레트 항목이 따로 없다 — Table 의 「Column visibility menu」 스위치가 `catalogTableColumnChooserCommand({ tableId, label }, newId)` (`catalogRuntime/tableColumnChooser.ts:55`) 로 팔레트 Menu (MenuTrigger 원본, `selectionMode: multiple`) 를 Table 바로 앞에 놓고 `setColumnChooser` (`commands/rowDisplay.ts:179` — `columnsOf` + 첫 항목을 열마다 반복) 를 한 `sequence` 로 부른다                                                                                                                                                                                                  | `columns` link 는 이 명령을 부른다 — recipe 트리에 열 메뉴 노드를 두지 않는다                                                               |
| F13 | 버튼이 여는 overlay 는 trigger 합성 원본 하나다 — 팔레트 Dialog 의 원본 template 루트가 `DialogTrigger > Button + Modal` (`document/generated/reusableOriginLibrary.ts:8991`) 이고 AlertDialog (`:9113`) · CustomDialog (`:9298`) · FullscreenDialog (`:9401`) · Popover (`:9597`) 도 `DialogTrigger`, Sheet (`:11885`) 는 `SheetTrigger` 다. `presentWith` (`document/types.ts:1466`) 는 열기 연결이 아니라 「origin prop 이 있을 때만 template 자리가 있다」 는 조건이다 (AlertDialog 의 취소 버튼). open 은 trigger 가 갖는다 (`.claude/rules/data-interaction.md` §6 「open 은 trigger 의 것」) | 「Button + Dialog」 류는 팔레트 항목 하나 (trigger 글자만 쓴다) — link 없음. trigger 밖 요소가 여는 경우만 `opens` 이고 표현은 Phase 0 확인 |

서브에이전트가 보고했고 여기서 다시 확인하지 않은 것 (Phase 0 대조 대상): Form 원본 template 의 모양 (`reusableOriginLibrary.ts:3046` 부근 — Form > TextField 2 + ButtonGroup, `descendantPatches`) · Card 원본의 자식 5 (`__preview` · `__content` · `__footer` · 선택 표시 2) · Table 원본의 기본 모양 · Chart 가 연결 없을 때 `props.data` 에 행을 담는 것 · `batch_design` 의 20 동작 상한.

## 3. recipe 모양

형은 Builder 쪽 한 파일 (`apps/builder/src/builder/blocks/types.ts`) 이다. 문서 타입이 아니다.

```ts
interface BlockRecipe {
  id: string; // 안정 id — "data-table-filter". 즐겨찾기 · 최근 · ADR-311 assetId
  category: BlockCategoryId; // §6 의 13
  labelKey: string; // messages/ 의 키
  keywords: readonly string[]; // 검색 별칭 (en · ko)
  root: BlockNode;
  data?: Readonly<Record<string, { preset: string }>>; // 이름 → DataTable preset id
  links?: readonly BlockLink[];
}

interface BlockNode {
  ref?: string; // links 가 가리키는 이름
  type: string; // 팔레트 항목 id (Chart 는 "chart-area" 같은 종류 id)
  props?: Record<string, unknown>; // binding 이 받는 내용 prop
  text?: Record<string, Record<string, string>>; // prop → 언어 → 글자 (localizedProps 모양)
  layout?: BlockLayout; // 컨테이너 배치 · 크기 · tablet · mobile 층 (TokenRef)
  into?: string; // 부모 원본의 안쪽 자리 이름 (slot 이름 · "item")
  children?: readonly BlockNode[];
}

type BlockLink =
  | { kind: "bind"; node: string; data: string } // 목록 · 표 · 차트 → collection
  | { kind: "filters"; bar: string; targets: readonly string[] } // FilterBar → 목록 · 차트
  | { kind: "pages"; pagination: string; list: string; size: number }
  | { kind: "columns"; table: string; label: Record<string, string> } // 열 메뉴 — Table 스위치 명령이 놓는다 (F12)
  | { kind: "item"; node: string; data: string; keyFrom: string } // 고른 행 하나를 읽는 상세
  | { kind: "opens"; trigger: string; overlay: string }; // trigger 밖 요소 (행 · 다른 버튼) → overlay. 표현은 Phase 0 확인 (F13)
```

규칙 (전부 정적 검사 — `blocks/__tests__/blockRecipes.static.test.ts`):

- `type` 은 `getPaletteItems()` 에 있고 `libraryOnly` · `layoutOnly` 가 아니다.
- `props` 의 키는 그 type 의 binding `accepts` 에 있다. `catalogCreationProps` 는 `initialProps` 로 받은 키를 `accepts` 밖이어도 남기므로 (`paletteInsert.ts:90 ~ :91`) 이 정적 검사가 유일한 방어다.
- `layout` 의 키는 컨테이너 배치 · 크기 집합 안이다: `display` · `flexDirection` · `flexWrap` · `alignItems` · `justifyContent` · `gap` · `gridTemplateColumns` · `gridTemplateRows` · `padding*` · `width` · `height` · `minWidth` · `maxWidth` · `flex*`. 색 · 글자 · 모서리 · 그림자 · border 키는 없다. 길이 값은 TokenRef 또는 `%` · `fr` · `auto` · `fit-content`.
- 버튼 · Select · Toolbar 의 `variant` · quiet · 배치는 원본 기본값 그대로 둔다 — 레퍼런스의 ghost · 주 버튼 배치를 옮기지 않는다 (메모리 `feedback-external-reference-keeps-our-control-pattern`). recipe 가 `variant` 를 쓰는 것은 뜻이 있는 경우뿐이다 (삭제 확인의 `negative`, 폼의 submit).
- 「다른 요소를 움직이는 컨트롤」 type (FilterBar · Pagination · 목록을 좁히는 SearchField · 기간 SegmentedControl · trigger 원본 밖에서 overlay 를 여는 Button) 은 `links` 에 자기 `ref` 가 있어야 한다. 열 메뉴는 트리에 없고 `columns` link 가 놓는다. trigger 합성 원본 (Dialog · Sheet · Popover …) 의 버튼은 원본이 연결이라 대상이 아니다. 폼 안의 입력은 대상이 아니다 (Form 이 그 연결이다).
- `into` 는 이름이다. `lib:template:` · `lib:node:` 로 시작하는 문자열은 recipe 에 없다.
- `text` 는 en 이 반드시 있고 ko 가 빠지면 실패한다.

예 — 「필터 + 표 + 페이지」 (설계 예시, 실제 prop 은 Phase 0 대조 뒤 확정):

```ts
{
  id: "data-table-filter",
  category: "data",
  labelKey: "block.dataTableFilter",
  keywords: ["table", "filter", "조회", "목록", "필터"],
  data: { orders: { preset: "orders" } },
  root: {
    type: "frame",
    layout: { display: "flex", flexDirection: "column", gap: "{spacing.md}", width: "100%" },
    children: [
      { ref: "bar", type: "FilterBar" },
      { ref: "table", type: "Table" },
      { ref: "pages", type: "Pagination" },
    ],
  },
  links: [
    { kind: "bind", node: "table", data: "orders" },
    { kind: "filters", bar: "bar", targets: ["table"] },
    { kind: "pages", pagination: "pages", list: "table", size: 20 },
  ],
}
```

## 4. 컴파일 — 손 동작 열의 재생

`compileBlock(recipe, host, candidate) → CatalogCommand` (`apps/builder/src/builder/blocks/compile.ts`). 순수 함수 부분 (트리 → 단계 목록) 과 실행 부분 (`sequence`) 을 가른다 — ADR-311 이 앞부분만 읽기 전용 snapshot 에 쓴다.

단계 순서:

1. **데이터 준비** — `data` 의 preset 마다: 이름과 필드 구성이 같은 collection 이 있으면 그 id, 없으면 collection 생성 (preset 의 `resolvePresetSchema` + `generateRows`). 사용자 결정 2 가 (b) 면 삽입 전에 고른 collection id 를 받는다.
2. **노드 삽입 (위 → 아래)** — 노드마다 F1 의 세 함수로 entry 를 만들어 부모 자리에 `insertNodes`. 부모가 보통 노드면 `{ kind: "node", id }`, 복합 원본의 안쪽이면 그 원본이 놓인 뒤의 자리다:
   - `into` 가 slot 이름이면 `ownSlotContents` 가 만든 소유 slot 노드를 그 이름으로 찾는다 (stage 에서 읽는다 — template id 를 쓰지 않는다).
   - recipe 가 그 slot 을 채우면 원본의 기본 slot 내용은 같은 step 에서 지운다 (`removeTargets`). 채우지 않은 slot 은 기본 내용 그대로다.
   - `into: "item"` (Tabs 의 탭 · Accordion 의 항목 · Stepper 의 단계처럼 항목이 반복되는 원본) 은 그 원본의 항목 추가 명령을 쓴다 — 패널의 「+」 가 부르는 것과 같은 명령 (Phase 0 이 원본별로 목록화).
3. **연결** — `links` 순서대로:
   - `bind`: 표는 `insertTableColumns` (열 = collection 스키마) + `catalogBindingCommand`, 목록 · 차트는 `catalogBindingCommand` (차트 역할 맞춤은 그 명령이 같은 step 에서 한다).
   - `filters`: `setFilterBarTargets(barId, targetIds)`.
   - `pages`: `setRowDisplay(listId, { mode: "pages", size })` + Pagination 의 `pagesOf`.
   - `columns`: `catalogTableColumnChooserCommand({ tableId, label })` — Table 의 「Column visibility menu」 스위치와 같은 명령 (F12). 메뉴는 Table 바로 앞에 놓인다 — 다른 자리 (FilterBar 옆) 가 필요하면 손 동작과 같은 `moveNodes` 를 잇는다 (Phase 0 이 그 조합의 문서 동등을 확인).
   - `item`: 상세 컨테이너의 `binding.key` 를 대상 목록의 선택에서 읽는 식으로.
   - `opens`: trigger 합성 원본이면 원본 자체가 연결이다 — link 없이 팔레트 항목 하나를 놓고 trigger 글자만 쓴다 (F13). trigger 밖 요소가 여는 경우 (표의 행 → Sheet · 행 동작 → AlertDialog) 는 지금 표현 (interaction 의 open 규칙 — dispatcher 가 trigger 로 보낸다) 으로 적을 수 있는지 Phase 0 이 확인하고, 안 되면 그 블록을 뺀다.
4. **선택** — 블록의 루트를 고른다 (`selectAfter`).

거부: 어느 단계든 throw 하면 `sequence` 전체가 계획되지 않는다 — `catalogInsertPlacement` 가 다음 후보로 넘어가고, 후보가 없으면 `notifyOperationRefused`.

**손 동작 열과의 동등 (G1)**: 대표 블록 3 마다 테스트가 같은 결과를 「팔레트 삽입 plan · 기능 단위 명령」 을 차례로 부른 문서와 비교한다. id 를 자리 순서로 바꿔 쓴 뒤 entry 가 같아야 한다. 이 비교의 oracle 은 컴파일러가 아니라 기존 명령이다.

## 5. 데이터 · 연결의 범위

| 블록에 드는 것             | 표현 (지금 있는 것)                                                         | 비고                                                                                                  |
| -------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 표 · 목록 · 카드 목록의 행 | `binding` + collection (preset 표본 행)                                     | Builder 는 표본 행만 그린다 (행 창)                                                                   |
| 차트의 값                  | `binding` (같은 collection) 또는 연결 없는 `props.data` (지표 옆 작은 차트) | 표와 같은 화면의 차트는 반드시 `binding` — FilterBar 범위에 같이 든다 (ADR-327)                       |
| 필터                       | FilterBar `filtersOf`                                                       | 표 · 차트 · 다른 목록을 한 범위로                                                                     |
| 페이지                     | `rowDisplay` + Pagination `pagesOf`                                         | 더 보기 · 가상 스크롤은 사용자가 Design 패널에서 바꾼다 — 블록은 하나를 고정하지 않는다 (기본만 준다) |
| 열 보이기                  | Table 스위치 명령이 놓는 Menu + `columnsOf` (F12)                           | recipe 트리의 노드가 아니다                                                                           |
| 고른 행의 상세             | 컨테이너 `binding.key`                                                      | Phase 0 이 「목록의 선택 → key」 표현을 확인                                                          |
| 대화 상자 열기             | trigger 합성 원본 (팔레트 Dialog · Sheet · Popover …)                       | trigger 밖 요소가 여는 것 (행 → Sheet · 행 동작 → 확인) 은 Phase 0 이 표현을 확인 — 없으면 블록 제외  |
| 탭마다 다른 조건의 표      | 탭 패널마다 Table + `binding.view` (조건)                                   | collection 은 하나                                                                                    |
| 저장 (편집 표)             | collection `save` + `saveChanges` Do (ADR-324)                              | 표본 collection 은 저장 연결이 없다 — 버튼은 Do 만 갖고 연결은 사용자가 정한다                        |
| 지표 카드의 숫자           | 글자 (LabeledValue 의 값)                                                   | 집계 값을 collection 에서 읽는 표현은 Phase 0 이 확인 — 없으면 글자 표본으로 둔다                     |

## 6. 블록 목록 — 13 분류 94

표기: `>` 는 안에 넣음, `+` 는 나란히, `×n` 은 반복, `(grid 4→2→1)` 은 desktop · tablet · mobile 의 열 수다. 연결 열의 약어 — bind (데이터) · filters · pages · columns · item · opens. 「참고」 는 조합 어법의 출처 분류다 (코드 · 화면을 가져오지 않는다).

이 표는 **설계 목록** 이다. 각 줄이 실제로 조립되는지 (중첩 · 안쪽 자리 · 연결) 는 Phase 0 대조표가 확정하고, 안 되는 줄은 사유와 함께 빠진다.

### 6.1 지표 (stats) — 7

| id              | 조합                                                  | 연결 | 참고                                   |
| --------------- | ----------------------------------------------------- | ---- | -------------------------------------- |
| stats-card      | Card > LabeledValue + Badge (증감) + Text (설명)      | —    | shadcn section-cards · ReUI stats-1    |
| stats-row-4     | frame (grid 4→2→1) > stats-card ×4                    | —    | shadcn dashboard-01 · Tremor KPI Cards |
| stats-sparkline | Card > LabeledValue + Badge + Chart (chart-sparkline) | —    | ReUI chart-2 KPI Strip                 |
| stats-progress  | Card > LabeledValue + ProgressBar (목표 대비) + Text  | —    | ReUI stats-4                           |
| stats-quota     | Card > Text + Meter ×3 (사용량 · 한도)                | —    | ReUI Stats 「할당량 · 진행 미터」      |
| stats-status    | Card > Text + (StatusLight + Text + LabeledValue) ×4  | —    | ReUI chart Status Tracker              |
| stats-gauge     | Card > Text + Chart (chart-gauge) + LabeledValue      | —    | ReUI Radial                            |

### 6.2 차트 카드 (charts) — 7

| id                 | 조합                                                            | 연결                   | 참고                            |
| ------------------ | --------------------------------------------------------------- | ---------------------- | ------------------------------- |
| chart-card         | Card > (Text 제목 + Text 설명) + Chart (chart-bar)              | bind                   | shadcn chart-\* (Card + Chart)  |
| chart-card-filter  | Card > (Text + FilterBar) + Chart (chart-area)                  | bind · filters         | shadcn chart-area-interactive   |
| chart-pair         | frame (grid 2→1) > chart-card (bar) + chart-card (chart-donut)  | bind                   | MUI Dashboard                   |
| chart-tabs         | Card > Tabs (지표 3) — 탭마다 LabeledValue + Chart (chart-line) | bind                   | ReUI chart-6 Metric Switcher    |
| chart-with-table   | Card > Chart (chart-donut) + Table (같은 collection)            | bind ×2                | ReUI chart-27                   |
| chart-filter-scope | FilterBar + frame (grid 2→1) > Chart ×2                         | bind · filters (둘 다) | Tremor Filterbar + Chart        |
| chart-layers       | Card > Text + Chart (막대 + 선 레이어)                          | bind                   | ReUI Composed — ADR-328 구현 뒤 |

### 6.3 조회 화면 (data) — 13

| id                  | 조합                                                                                     | 연결                                           | 참고                                      |
| ------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------- | ----------------------------------------- |
| data-table          | frame > Text 제목 + Table + Pagination                                                   | bind · pages                                   | Tremor Standard Tables + Pagination       |
| data-table-filter   | frame > FilterBar + Table + Pagination                                                   | bind · filters · pages                         | ReUI data-grid-filtering-1 · Ant ProTable |
| data-table-tabs     | Tabs (전체 · 상태별) — 탭마다 Table (`binding.view` 조건)                                | bind ×n                                        | shadcn data-table Tabs · ReUI columns-2   |
| data-table-bulk     | frame > Table (다중 선택) + ActionBar                                                    | bind                                           | S2 ActionBar · ReUI base-1 일괄 작업      |
| data-table-columns  | frame > FilterBar + Table (열 메뉴 스위치 — Table 앞에 놓인다)                           | bind · filters · columns                       | shadcn data-table 열 표시                 |
| data-table-editable | frame > Table (편집 열) + ButtonGroup (저장 · 취소)                                      | bind                                           | ReUI data-grid-editing-2                  |
| data-table-sheet    | frame > Table + Sheet (LabeledValue 상세)                                                | bind · item · opens (조건부 — §5)              | shadcn data-table Drawer · ReUI base-1    |
| data-crud           | frame > (FilterBar + Dialog (trigger 「추가」 · Form)) + Table + AlertDialog (삭제 확인) | bind · filters · opens (삭제 확인 — 조건부 §5) | Flowbite CRUD · Budibase 자동 화면        |
| data-master-detail  | ResizablePanelGroup > ListBox ‖ frame (LabeledValue ×n)                                  | bind · item                                    | Tailwind Detail Screens                   |
| data-tree-table     | ResizablePanelGroup > Tree ‖ Table                                                       | bind                                           | ReUI grouping · 트리                      |
| data-card-grid      | frame > FilterBar + CardView (Card 반복) + Pagination                                    | bind · filters · pages                         | Kendo Listing Page                        |
| data-list           | Card > Text + ListBox (Avatar + 이름 + 설명 반복)                                        | bind                                           | ReUI List · Untitled Activity             |
| data-dashboard      | frame > stats-row-4 + FilterBar + frame (grid 2→1) (Chart ×2) + Table + Pagination       | bind ×3 · filters (차트 · 표) · pages          | shadcn dashboard-01 · ReUI dashboard-1    |

### 6.4 페이지 머리 (header) — 5

| id                 | 조합                                                                 | 연결 | 참고                         |
| ------------------ | -------------------------------------------------------------------- | ---- | ---------------------------- |
| page-header        | frame > Breadcrumbs + (Text 제목 + ButtonGroup)                      | —    | Ant PageContainer · Untitled |
| page-header-tabs   | page-header + Tabs                                                   | —    | Untitled Page headers        |
| page-header-status | frame > Text 제목 + (Badge + StatusLight + Text) + ActionMenu        | —    | Tailwind Page Headings       |
| section-header     | frame > (Text 제목 + Text 설명) + Link                               | —    | Tailwind Section Headings    |
| section-toolbar    | frame > Text 제목 + Toolbar (ActionButtonGroup + Separator + Button) | —    | Tremor Table Actions         |

### 6.5 폼 (form) — 9

| id               | 조합                                                                  | 연결 | 참고                          |
| ---------------- | --------------------------------------------------------------------- | ---- | ----------------------------- |
| form-stacked     | Form > TextField ×2 + Select + Checkbox + ButtonGroup (제출 · 초기화) | —    | shadcn Field · Tremor Forms   |
| form-two-column  | Form (grid 2→1) > TextField ×4 + Select ×2 + TextArea + ButtonGroup   | —    | Tremor Form Layouts           |
| form-sections    | frame > ((Text 제목 + Text 설명) ‖ Form 입력) ×3 + Separator          | —    | Untitled Settings pages       |
| form-contact     | Form > TextField (이름 · 이메일) + TextArea + Button                  | —    | ReUI Contact                  |
| form-profile     | Form > (Avatar + FileTrigger) + TextField ×3 + TextArea + ButtonGroup | —    | ReUI Profile                  |
| form-switch-list | Card > Text 제목 + ((Text + Text 설명) + Switch) ×4                   | —    | ReUI Settings 「행별 Switch」 |
| form-wizard      | Stepper — 단계마다 Form 입력, 마지막 단계 LabeledValue 요약           | —    | ReUI wizard-1                 |
| form-upload      | Form > FileUpload + TextField + TextArea + Button                     | —    | Tremor File Uploads           |
| form-date-range  | Form > DateRangePicker + Select + NumberField + ButtonGroup           | —    | ReUI Schedule · 예약 폼       |

### 6.6 로그인 (auth) — 6

| id                   | 조합                                                                                        | 연결 | 참고                 |
| -------------------- | ------------------------------------------------------------------------------------------- | ---- | -------------------- |
| auth-login           | Card > Text 제목 + Text 설명 + Form (TextField 이메일 + TextField 비밀번호 + Link + Button) | —    | shadcn login-01      |
| auth-login-split     | frame (grid 2→1) > auth-login 의 폼 ‖ Image                                                 | —    | shadcn login-02 · 04 |
| auth-login-providers | Card > ButtonGroup (제공자 2) + Separator + Form (TextField + Button)                       | —    | shadcn login-03 · 05 |
| auth-signup          | Card > Form (TextField ×4 + Checkbox 약관 + Button) + Link                                  | —    | shadcn signup-01     |
| auth-signup-split    | frame (grid 2→1) > auth-signup 의 폼 ‖ Image                                                | —    | shadcn signup-02     |
| auth-forgot          | Card > Text + Form (TextField 이메일 + Button) + Link (돌아가기)                            | —    | ReUI Auth            |

### 6.7 상세 (detail) — 6

| id              | 조합                                                           | 연결        | 참고                           |
| --------------- | -------------------------------------------------------------- | ----------- | ------------------------------ |
| detail-list     | Card > Text 제목 + frame (grid 2→1) > LabeledValue ×6          | —           | Tailwind Description Lists     |
| detail-item     | frame (한 행에 묶임) > Text 제목 + LabeledValue ×n             | bind · item | Ant ProDescriptions            |
| detail-profile  | frame > (Avatar + Text 이름 + Text 역할 + Badge) + ButtonGroup | —           | ReUI Profile                   |
| detail-tabs     | detail-profile + Tabs (개요 · 활동 · 설정)                     | —           | Untitled Page headers + Tabs   |
| detail-activity | Card > Text 제목 + Timeline                                    | —           | ReUI Timeline · Tailwind Feeds |
| detail-people   | frame (grid 3→2→1) > UserCard ×3                               | —           | S2 UserCard                    |

### 6.8 상태 안내 (feedback) — 7

| id               | 조합                                               | 연결 | 참고                    |
| ---------------- | -------------------------------------------------- | ---- | ----------------------- |
| empty-state      | IllustratedMessage + Button                        | —    | Tremor · Untitled Empty |
| empty-state-card | Card > IllustratedMessage + ButtonGroup            | —    | ReUI Empty State        |
| alert-banner     | InlineAlert + Link                                 | —    | S2 InlineAlert          |
| loading-card     | Card > Skeleton (제목 줄 + 본문 3 줄)              | —    | ReUI Skeleton 조합      |
| loading-table    | frame > Skeleton 행 ×5                             | —    | ReUI 비동기 skeleton    |
| progress-steps   | frame > StepList + ProgressBar + Text              | —    | ReUI Onboarding         |
| error-page       | frame (가운데) > Text 큰 제목 + Text 설명 + Button | —    | MUI · Untitled 404      |

### 6.9 대화 상자 (overlay) — 7

| id              | 조합                                                       | 연결             | 참고                |
| --------------- | ---------------------------------------------------------- | ---------------- | ------------------- |
| dialog-confirm  | AlertDialog (trigger Button · 삭제 확인)                   | — (trigger 원본) | ReUI Dialog         |
| dialog-form     | Dialog (trigger Button) > Form (입력 3 + ButtonGroup)      | — (trigger 원본) | ReUI Dialog 생성 폼 |
| sheet-detail    | Sheet (trigger Button) > LabeledValue ×6 + ButtonGroup     | — (trigger 원본) | ReUI Sheet 상세     |
| sheet-form      | Sheet (trigger Button) > Form                              | — (trigger 원본) | ReUI Sheet 편집     |
| popover-options | Popover (trigger Button) > CheckboxGroup + Slider + Button | — (trigger 원본) | ReUI filter-sidebar |
| dialog-steps    | FullscreenDialog (trigger Button) > Stepper                | — (trigger 원본) | ReUI Wizard         |
| help-label      | frame > Text + ContextualHelp                              | —                | S2 ContextualHelp   |

### 6.10 탐색 (navigation) — 7

페이지 틀 (header · side nav · content 배치) 은 ADR-304 의 layout preset 이다. 여기는 그 안에 놓는 조각이다.

| id                | 조합                                                          | 연결 | 참고                         |
| ----------------- | ------------------------------------------------------------- | ---- | ---------------------------- |
| nav-bar           | Nav > Text (제품명) + Link ×4 + ActionMenu (Avatar)           | —    | shadcn site-header           |
| nav-bar-search    | Nav > Text + SearchField + ActionButtonGroup + ActionMenu     | —    | shadcn sidebar-16 SiteHeader |
| side-nav-sections | SideNavPanel > SideNav (구획 3 · 항목 아이콘)                 | —    | shadcn sidebar-01            |
| side-nav-nested   | SideNavPanel > SideNav (2 단 항목)                            | —    | shadcn sidebar-03 · 05       |
| side-nav-user     | SideNavPanel > SideNav + (Avatar + Text + ActionMenu)         | —    | shadcn sidebar-07 NavUser    |
| breadcrumb-bar    | frame > Breadcrumbs + Toolbar                                 | —    | shadcn SidebarInset header   |
| footer-columns    | frame (grid 4→2→1) > (Text 제목 + Link ×4) ×3 + Text (저작권) | —    | Untitled Footer              |

### 6.11 일정 (schedule) — 5

| id                | 조합                                                | 연결 | 참고                  |
| ----------------- | --------------------------------------------------- | ---- | --------------------- |
| schedule-calendar | frame > Text 제목 + EventCalendar                   | bind | ReUI event-calendar-1 |
| schedule-agenda   | frame (grid 2→1) > Calendar ‖ ListBox (그날의 일정) | bind | shadcn sidebar-12     |
| schedule-gantt    | frame > Text 제목 + Gantt                           | bind | ReUI gantt-1          |
| schedule-timeline | Card > Text 제목 + Timeline                         | —    | ReUI Timeline         |
| schedule-booking  | Form > DatePicker + TimeField + Select + Button     | —    | ReUI Bookings         |

### 6.12 소개 페이지 (marketing) — 10

| id            | 조합                                                                              | 연결 | 참고                  |
| ------------- | --------------------------------------------------------------------------------- | ---- | --------------------- |
| hero-centered | frame (가운데) > Text 큰 제목 + Text 설명 + ButtonGroup                           | —    | ReUI Hero             |
| hero-split    | frame (grid 2→1) > (Text + Text + ButtonGroup) ‖ Image                            | —    | Mantine Hero          |
| feature-grid  | frame (grid 3→2→1) > (Icon + Text 제목 + Text 설명) ×6                            | —    | Untitled Features     |
| stats-band    | frame (grid 4→2→1) > LabeledValue ×4                                              | —    | Tailwind Stats        |
| pricing-tiers | frame (grid 3→1) > Card (Text + LabeledValue 가격 + (Icon + Text) ×4 + Button) ×3 | —    | ReUI Pricing          |
| faq           | frame > Text 제목 + Accordion (질문 5)                                            | —    | ReUI FAQ              |
| cta-banner    | Card > Text 제목 + Text 설명 + Button                                             | —    | ReUI CTA              |
| testimonials  | frame (grid 3→1) > Card (Text 인용 + Avatar + Text 이름) ×3                       | —    | Untitled Testimonials |
| logo-row      | frame (flex wrap) > Image ×6                                                      | —    | Webflow Logos         |
| contact-split | frame (grid 2→1) > (Text + LabeledValue ×3) ‖ form-contact                        | —    | ReUI Contact          |

### 6.13 상품 (commerce) — 5

| id             | 조합                                                                                           | 연결                   | 참고                |
| -------------- | ---------------------------------------------------------------------------------------------- | ---------------------- | ------------------- |
| product-grid   | frame > FilterBar + CardView (ProductCard 반복) + Pagination                                   | bind · filters · pages | ReUI Product Grid   |
| product-detail | frame (grid 2→1) > Image ‖ (Text + Rating + LabeledValue 가격 + Select + NumberField + Button) | —                      | ReUI Product Detail |
| cart-summary   | Card > ListBox (상품 줄) + LabeledValue (합계) + Button                                        | bind                   | ReUI Shopping Cart  |
| checkout-steps | frame (grid 2→1) > Stepper (Form 단계) ‖ Card (주문 요약)                                      | —                      | ReUI checkout-1     |
| review-list    | frame > (Rating + Text) + ListBox (Avatar + Rating + Text 반복)                                | bind                   | ReUI Review         |

합계: 7 + 7 + 13 + 5 + 9 + 6 + 6 + 7 + 7 + 7 + 5 + 10 + 5 = **94**.

변형을 블록 수로 늘리지 않는다 — shadcn 의 sidebar 16 은 prop 3 × 메뉴 표현의 조합이다. composition 에서는 놓은 뒤 Design 패널에서 그 prop 을 바꾸면 되므로 **구조가 다른 것만** 블록으로 둔다 (구획 · 2 단 · 사용자 구획).

## 7. 패널 UI

- **탭 골격은 먼저 넣었다 (2026-12-22)** — `ComponentsPanelView.tsx` (머리 · 검색 · 탭) · `ComponentList.tsx` (Components 본문) · `BlockList.tsx` (빈 상태). Phase 2 는 `BlockList` 의 본문을 lazy 로 바꾸는 것부터다.
- 자리 (결정 3 (a)): Components 패널 머리 아래에 `PanelIconTabList` 탭 둘 — `Components` (지금 본문 그대로) · `Blocks`. 패널 id 는 그대로 (`components` — 저장 키).
- Blocks 본문은 `React.lazy` 로 부른다. 첫 화면 번들에는 탭 줄과 loader 만 든다. 등록표 · recipe · 컴파일러 · 글자는 chunk 하나다.
- 검색은 탭 줄 위의 칸 하나를 두 탭이 같이 쓴다 (사용자 2026-12-22 — `ComponentsPanelView` 가 검색어를 갖고, 팔레트 결과는 `usePaletteSearch`). Blocks 는 같은 검색어를 받아 자기 결과 수로 `marked` 점을 켠다.
- 구성: 검색 결과 (이름 · 검색어 · 구성 type) → 「My blocks」 Section (결정 5, 저장한 것이 있을 때) → 최근 · 즐겨찾기 → 분류 13 의 `Section` (panel-structure 규칙 — 분류는 탭이 아니라 Section).
- 카드 (결정 4 (a)): 아이콘 + 이름 + 구성 요약 한 줄 (recipe 트리의 type 을 위에서부터 중복 없이 — 「FilterBar · Table · Pagination」). 요약은 등록표에서 만든다 (하드코딩하지 않는다). ADR-311 뒤에는 그 카드 컴포넌트가 같은 자리에 그림을 넣는다.
- 삽입: 클릭 = `catalogInsertPlacement(host, (candidate) => compileBlock(recipe, host, candidate))`. 옮겨지면 팔레트와 같은 알림 (`notifyInsertRelocated`) · 거부면 `notifyOperationRefused`. 데이터 preset 이 필요한 블록은 삽입 뒤 알림 한 줄 「표본 데이터 orders 를 만들었습니다」 (새로 만든 경우만).
- layout 정의 편집 중 · 컴포넌트 정의 편집 중: 자리는 팔레트와 같다 (정의의 template 루트). 받지 않는 블록은 명령이 거부하고 알림이 뜬다 — 목록에서 미리 흐리게 하지 않는다 (판정을 두 벌로 두지 않는다).
- Library 잠금 · Library page: 팔레트와 같은 거부 (`LIBRARY_LOCKED`).
- 끌어 놓기는 없다 (팔레트에도 없다 — 같이 두는 것이 맞고, 넣는다면 팔레트와 같이 별도 결정이다).
- 글자: 탭 · 분류 · 블록 이름 · 알림은 `messages/en-US.ts` · `ko-KR.ts`.

## 8. 내 블록 (결정 5)

- 입구: Canvas · Layers 메뉴의 「Save as block」 (「Create component」 옆). 이름과 분류를 묻는 팝오버 하나.
- 저장 모양: `{ id, name, category, contract: LIBRARY_CONTRACT_VERSION, savedAt, clipboard: CatalogClipboard }` — `copyNodes` 결과 그대로 (state 변수 · interaction · 프로젝트 정의 · 토큰 포함).
- (a) 브라우저 저장소: 프로젝트 문서 밖 — 즐겨찾기 (`hooks/useFavoriteComponents.ts`, localStorage) 와 같은 층이고, 크기 때문에 IndexedDB 를 쓴다. 내보내기 · 가져오기는 클립보드 글자 형식 (`composition-catalog-clipboard/1`) 을 파일로.
- (b) 프로젝트 문서: 새 entry 종류 + `ProjectEntry` 의 id 목록 + 검증 → contract +1. Preview · Publish 는 그 entry 를 뺀다 (component page 와 같은 처리).
- 삽입: `pasteNodes({ clipboard, parent, index, newId })` 를 `catalogInsertPlacement` 의 `build` 로. 다른 프로젝트에서는 붙여넣기와 같은 규칙 (없는 정의는 보통 노드로 · 없는 토큰은 이름 · 값으로).
- contract 가 다른 저장 블록은 목록에서 빼고 「N 개는 이전 버전에서 저장되어 불러오지 못했습니다」 한 줄.
- 데이터 연결: 저장한 선택이 collection 에 묶여 있으면 그 `binding` 은 같은 프로젝트에서만 살아 있다. 다른 프로젝트에 넣으면 붙여넣기 규칙대로 연결이 빠진다 — 알림에 적는다.

## 9. AI 패널 (결정 7)

- 도구 `insert_block({ blockId, parentId? })` — `compileBlock` 을 부른다. 결과는 `create_element` 와 같은 모양 (만든 루트 id).
- 계획 프롬프트의 골격 요약: `LAYOUT_TEMPLATES` 4 대신 등록표에서 「분류 · id · 이름 · 구성 type」 을 뽑는다. 길이는 분류 이름 + 블록 id 목록으로 제한한다 (프롬프트 평가 시간이 지연의 큰 몫이다 — 메모리 `project-ai-assistant-ollama-latency-rootcause`).
- `LAYOUT_TEMPLATES` 와 그 테스트 · i18n 키 (`aiTemplate.*`) 는 대체 뒤 지운다 — 삭제는 실행 때 사용자 확인.

## 10. Phase

### Phase 0 — 조합 대조 · 한 step · 기준선 (G0)

- 조합 대조표 (이 문서 §6 을 갱신): 블록 94 마다 — type 이 팔레트에 있는가 · 부모가 그 자식을 받는가 (`assertNestable` 을 실제로 불러 본다) · 복합 원본의 안쪽 자리 이름 · 연결 수단 (§5) · 데이터 preset → 「가능 · 조건부 · 불가 (사유)」.
- 원본별 안쪽 자리 목록: Card · Dialog 류 · Sheet · Popover · Tabs · Accordion · Disclosure · Stepper · Form · ResizablePanelGroup · CardView · Nav · SideNav — slot 이름 · 항목 추가 명령.
- 한 step RED (R3): 「노드 삽입 + collection 생성 + 열 + binding」 을 한 History 항목으로 실행하고 Undo 1회로 전부 사라지는지.
- 「목록의 선택 → 상세의 key」 · 「지표의 집계 값」 표현 확인 (§5 의 두 줄).
- trigger 밖 요소가 overlay 를 여는 표현 (§5 「대화 상자 열기」 — `data-table-sheet` · `data-crud` 의 삭제 확인) · 열 메뉴를 FilterBar 옆으로 옮기는 조합의 문서 동등 (F12).
- 번들 기준선 (HEAD, 일반 `vite build` + `adr201-bundle-gate.mjs`) · 본문 · 이 문서의 인용 줄과 contract 재대조.
- 사용자 결정 1 ~ 7 — 1 · 5 를 먼저 묻는다. 둘 중 하나라도 (b) 면 여기서 멈추고 ADR 을 개정해 다시 리뷰한다 (본문 「사용자 결정」 절).

### Phase 1 — recipe 형 · 컴파일러 · 정적 검사 (G1)

- `blocks/types.ts` · `blocks/compile.ts` (순수 단계 목록 + `sequence`) · `blocks/registry.ts` (분류 13 · 등록 함수).
- 빠른 연결의 명령 조립을 공용 함수로 (F5) — 빠른 연결 자신도 그 함수를 쓴다.
- 정적 검사 (§3 의 규칙 7) · 전 recipe 컴파일 테스트 · 손 동작 열 동등 테스트 (대표 3).
- 대표 블록 3 등록: `stats-row-4` · `data-table-filter` · `form-stacked`.
- **pre-push 블록 게이트 단계** (R2): 루트 `package.json` 에 `test:blocks` (블록 정적 검사 · 전 recipe 컴파일 · 손 동작 열 동등 테스트만 실행) 를 두고, `.githooks/pre-push` 에 ADR-305 CSS 경계 단계와 같은 모양의 단계를 더한다 — push 범위의 변경 파일이 `packages/shared/src/catalog/(document/generated|bindings|commands)/` · `apps/builder/src/builder/(blocks|catalogRuntime)/` · `apps/builder/src/builder/panels/components/paletteItems.ts` · DataTable preset 경로에 닿으면 `pnpm test:blocks`, 실패 시 exit 1 (`PERF_RATCHET` 과 무관 — 기본 켬, 테스트 파일만 바뀐 push 도 실행). 경로 목록은 Phase 1 에서 recipe 가 실제로 읽는 모듈로 확정한다. 확인: 원복 RED (원본 slot 이름 변경) 상태에서 `git push --dry-run` 이 아닌 hook 직접 실행 (`printf '<ref> <sha> <ref> <sha>' | bash .githooks/pre-push`) 이 exit 1 인지 1회.

### Phase 2 — Blocks 탭 (G2)

- 탭 · lazy 본문 · 검색 · 최근 · 즐겨찾기 · 카드 · 삽입 · 알림 · i18n.
- 번들 대조 · live.

### Phase 3 — 업무 화면 7 분류 (G3)

- 지표 · 차트 카드 · 조회 화면 · 페이지 머리 · 폼 · 상세 · 상태 안내 (G0 가능 블록).
- 분류마다 대표 1 parity · 연결 live · 삽입 비용 대조.
- `chart-layers` 는 ADR-328 이 Implemented 인 경우만.

### Phase 4 — 나머지 6 분류 (G4)

- 대화 상자 · 탐색 · 로그인 · 일정 · 소개 페이지 · 상품.

### Phase 5 — 내 블록 · AI · 311 계약 · 종결 (G5)

- 결정 5 · 7 대로. ADR-311 fixture (등록표 → `assetId` · 읽기 전용 snapshot 컴파일).
- 종결 live · README · CHANGELOG.

추정 규모: 신규 ≈ 20 파일 (형 · 컴파일러 · 등록표 · 분류별 recipe 13 · 탭 본문 · 테스트) + 변경 ≈ 8 (Components 패널 · 빠른 연결 · canvasMenu · AI 도구 · messages 2 · 즐겨찾기 hook · 번들 gate 기록). Phase 0 이 확정한다.

## 11. 측정 조건 (measurement-validity §1)

| 질문           | 이 ADR 의 답                                                                                                                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Q1 대상의 출처 | 컴파일 · 검증은 **실제 라이브러리** (`codeCatalogLibrary`) 와 실제 preset 으로 한다. 합성 문서는 삽입 비용 (노드 수) 에만 쓴다 — 22 장 프로젝트                                                        |
| Q2 불리한 경우 | 선택이 복합 원본 안쪽 · 받지 않는 부모 · layout 페이지의 content 슬롯 · 정의 편집 뷰 · Library 잠금 · 같은 preset 의 collection 이 이미 있음 · 이름만 같고 필드가 다른 collection · tablet · mobile 폭 |
| Q3 대조군      | 문서 동등 = 같은 동작을 손 명령으로 한 문서 · 삽입 비용 = 같은 노드를 하나씩 넣은 합 (교대 3 쌍, 카운트 우선 · taskMs 는 방향만)                                                                       |
| Q4 소비 경로   | 「등록됨」 은 등록표에 있는 것이 아니라 Blocks 탭에서 눌러 문서에 들어가는 것까지 — G2 · G3 live 가 분류마다 본다. 정적 검사는 등록표의 모든 recipe 를 돈다 (일부 표본이 아니다)                       |
| Q5 oracle      | parity 는 실제 브라우저 `getBoundingClientRect` 대 Canvas 배치 · 문서 동등의 기준은 컴파일러가 아니라 기존 명령 · 연결 동작은 Preview 에서 실제로 눌러 본다                                            |

## 12. 레퍼런스 조사 (2026-12-03)

접속일 2026-12-03. 「(검색 요약)」 은 원문을 열지 못하고 검색 결과로만 본 것이다.

### 12.1 shadcn/ui

- 블록 27 (`registry:block`): sidebar 16 · login 5 · signup 5 · dashboard 1. 분류 정의는 5 (`apps/v4/lib/categories.ts`), dashboard · authentication 은 숨은 분류다. `/blocks/calendar` · `/blocks/otp` 는 404 (calendar-01 ~ 32 는 옛 style 에만 남아 있다).
- chart 블록 70: area 10 · bar 10 · line 10 · pie 11 · radar 14 · radial 6 · tooltip 9 — 전부 Card + ChartContainer.
- dashboard-01 구성: 사이드바 (Header 로고 + NavMain + NavDocuments + NavSecondary + NavUser) · site-header · section-cards (Card ×4, Badge 증감) · chart-area-interactive (AreaChart + 기간 ToggleGroup + Select) · data-table (Tabs + Table + 행 끌기 + Checkbox 선택 + Badge + DropdownMenu ×2 + Select + 페이지 버튼 + Drawer 상세).
- sidebar 의 변형 축: Sidebar prop (`variant` · `collapsible` · `side`) · 메뉴 깊이 표현 (그룹 · Sub · Collapsible · DropdownMenu) · Header · Footer 부품.
- login · signup 의 변형 축: card · 2 단 + 그림 · muted 배경 · card 안 2 단 · email 만 (소셜).
- 배포: registry 항목 (`name` · `type` · `description` · `dependencies` · `registryDependencies` · `files[]` · `categories` · `meta`) → `npx shadcn add <name>` 이 소스를 복사. 파일 종류 `registry:page` · `registry:component` · `registry:file`. `meta.iframeHeight` 는 dashboard-01 만.
- 출처: https://ui.shadcn.com/blocks · https://github.com/shadcn-ui/ui/tree/main/apps/v4/registry/new-york-v4/blocks · https://ui.shadcn.com/docs/registry/registry-item-json
- 확인 못 한 것: chart 70 각각의 구성 · calendar 가 빠진 시점.

### 12.2 ReUI

- 블록 687 · 7 그룹 · 79 분류: Application 305 (App Shell 36 · Card 43 · Sheet 24 · Auth 20 · Stats 17 · Settings 16 · Dialog 15 · Empty State 14 · Navbar 13 · Form 12 · List 11 · Kanban 10 · Profile 10 · Schedule 10 · Onboarding 9 · Timeline 9 · Dashboard 8 · Wizard 7 · Event Calendar 6 …) · Data Grid 70 (Advanced 30 · Base 9 · Grouping 7 · Editing 6 · Columns 5 · Drag & Drop 4 · Filtering 4 · Expansion 3 · Virtualization 2) · Charts 54 · Solutions 82 · AI & Agents 22 · eCommerce 87 · Marketing 67.
- 부품별 사용 블록 수: Data Grid 124 · Chart 84 · Filters 60 · Timeline 41 · Stepper 30 · Cascader 28 · Kanban 14 · Event Calendar 7 · Gantt 6.
- Data Grid 의 변형 축: 필터 방식 (툴바 select · Filters 칩 막대 · 열 아래 필터 행 · 규칙 빌더) · 열 제어 · 편집 (칸 · 행 · 범위) · 묶음 · 트리 · 행 펼침 · 끌어 재정렬 · 가상화.
- Stats 의 변형 축: 증감 비교 · 할당량 · 진행 미터 · 분할 막대 · 게이지 · 구성 분해 · 지표 + 근거 목록.
- Solutions = 한 업무 영역의 화면 묶음 (대시보드 → 목록 그리드 → 상세 시트 → 설정).
- 블록 공통 성격: props 없음 · fetch 없음 · handler 미연결 · 데모 데이터는 상수.
- 블록 687 은 전부 유료 (Pro). 무료는 primitive 27 과 컴포넌트 예제다. shadcn registry 호환 (`npx shadcn@latest add @reui/<id>`). 이 ADR 은 분류 · 조합 설명만 읽었고 블록 소스는 보지 않았다 (공개 저장소에 없다).
- 출처: https://reui.io/blocks · https://reui.io/sitemap.xml · https://reui.io/docs/registry · https://reui.io/pricing
- 확인 못 한 것: 실제 JSX 구조 · 화면 모양.

### 12.3 다른 라이브러리 · 빌더

- 반복되는 분류: Stats (Mantine · Tremor · Untitled UI · Tailwind · Syncfusion · Kendo) · Page / Section header (Untitled UI · Tailwind · Mantine) · Table + 주변 (Tremor 는 표 · Table Actions · Table Pagination 을 서로 다른 분류로) · Filter bar (Tremor · Untitled UI · Syncfusion · Kendo) · Form layout · 상세 (Tailwind Description Lists) · Empty state · Feed · Shell · Auth · Settings · Command palette · Marketing.
- 층: 거의 모든 곳이 Application UI 와 Marketing 을 가르고 그 위에 Page examples · Templates 를 따로 둔다.
- 삽입 뒤 관계: 라이브러리는 전부 복사. WordPress — pattern (사본) 과 synced pattern (연결) 을 만들 때 토글로 가르고 삽입기 탭도 따로다. Builder.io — Template (사본) 과 Symbol (연결). Plasmic — Template 은 component 의 마지막 내용을 복사. Retool · ToolJet — module (연결, 입력 · 출력 계약). Budibase — block 을 「Eject」 로 낱개로 푼다. Figma · Penpot — instance 와 detach.
- 데이터: Tremor 는 블록 코드에 리터럴 배열. Ant ProTable 은 조회 함수를 받는다 (검색 요약). Budibase 「Add screen → Table」 과 Appsmith 「Generate new page」 는 데이터 원본에서 표 + 폼 화면을 만든다.
- 탐색 UI: WordPress 삽입기 Patterns 탭 (분류 · 큰 미리보기 · 클릭 또는 끌기) · 등록 속성 `title` · `categories` · `keywords` · `viewportWidth`. Figma Assets (검색 · grid/list). Retool · ToolJet 은 컴포넌트 패널의 Modules 탭.
- 사용자 저장: WordPress 「Create pattern」 (이름 + Sync 토글) · Retool 「Export to module」 (관련 query · 변수를 같이 옮김) · Penpot · Figma 의 component + 공유 library.
- Spectrum: S2 문서와 design-data 지침에 block · pattern 목록은 없다. 조합 지침에 가장 가까운 것은 App frame 이다 (ADR-304).
- 출처: https://blocks.tremor.so/ · https://ui.mantine.dev/ · https://www.untitledui.com/react/components · https://mui.com/material-ui/getting-started/templates/ · https://www.telerik.com/design-system/docs/ui-templates/overview · https://ej2.syncfusion.com/react/documentation/ui-kit/overview · https://wordpress.org/documentation/article/block-pattern/ · https://developer.wordpress.org/block-editor/reference-guides/block-api/block-patterns/ · https://www.builder.io/c/docs/symbols-intro · https://docs.plasmic.app/learn/custom-templates/ · https://docs.retool.com/apps/guides/modules · https://docs.tooljet.com/docs/app-builder/modules/overview/ · https://docs.budibase.com/docs/screens · https://help.penpot.app/user-guide/design-systems/components/ · https://help.figma.com/hc/en-us/articles/360038662654
- 확인 못 한 것: Tailwind Plus 의 분류 전체 (로그인 화면만 열림) · Flowbite (403) · Webflow 도움말 (403) · Framer Insert 패널의 분류와 연결 여부 · Webflow · Framer 섹션의 CMS 연결.

## 13. 범위 밖과 대신 쓰는 것

| 요구                                    | 이 ADR 에서                    | 대신                                                                                                           |
| --------------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| 페이지 틀 (header · side nav · content) | 범위 밖                        | ADR-304 의 App frame layout preset                                                                             |
| 페이지 시작 구성 (template)             | 범위 밖                        | ADR-311 사용자 결정 2 — 등록표는 그때 「layout + 블록 목록」 의 재료가 된다                                    |
| 연결형 블록 (고치면 다 바뀜)            | 만들지 않음 (결정 1 (a) 일 때) | 「Create component」                                                                                           |
| 조합에 컴포넌트가 없는 블록             | 등록하지 않음                  | OTP 입력 · Kanban 보드 · 채팅 · 지도 · 흐름도 · 리치 텍스트 편집기 — 컴포넌트가 생기면 그 ADR 이 블록을 더한다 |
| 표 안 시각화 (칸 속 막대 · sparkline)   | 블록이 아니라 Table 기능       | Table 의 열 종류 (ADR-315 계열)                                                                                |
| 블록 마켓 · 팀 공유 서버                | 범위 밖                        | 내 블록의 파일 내보내기 · 가져오기 (결정 5 (a))                                                                |
| 끌어 놓기 삽입                          | 범위 밖                        | 팔레트와 같이 정한다                                                                                           |
| 블록 카드의 그림 생성                   | 범위 밖 (결정 4 (a) 일 때)     | ADR-311                                                                                                        |

## 14. 기록

- 2026-12-03 — 리뷰 round 1 반영: R2 게이트를 pre-push 단계로 (§10 Phase 1) · `columns` link 를 Table 스위치 명령으로 (F12 · §3 · §4 · §5 · §6.3) · `opens` 를 trigger 밖 요소로 좁히고 §6.9 는 trigger 원본으로 (F13) · `catalogCreationProps` 서술 정정 (§3) · `types.ts` 줄 · 번들 기준선 주석 · Phase 0 에 결정 1 · 5 선행.
- 2026-12-03 — 작성 (Proposed). 조사 4건 (shadcn · ReUI · 다른 라이브러리와 빌더 · 코드 실측) 의 결론을 §2 · §12 에 옮겼다. §6 의 94 줄은 팔레트 목록과 레퍼런스 분류에서 설계한 것이고 중첩 · 안쪽 자리 · 연결의 실제 대조는 Phase 0 이다.
