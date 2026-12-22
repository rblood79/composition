# ADR-329 breakdown — Blocks (Components 패널 컴포넌트의 조합)

> 본문: [ADR-329](../329-component-blocks-recipe-insert.md). 이 문서는 구현 상세 · 조합표 · 조사 결론을 둔다. **2026-12-22 개정** — shadcn.io blocks 전체 조사 (§12.4) 와 코드 재측정 (HEAD `c5e0bbcbcc`) 으로 §2 ~ §7 · §10 · §13 을 다시 썼다. 코드 인용은 그 HEAD 기준이고 Phase 0 이 다시 대조한다.

## 1. 전제 점검 (fork 4 질문)

이 ADR 은 사용자가 직접 요청한 새 ADR 이다 (`/create-adr` 2026-12-03) 이고 2026-12-22 의 개정도 사용자 요청이다 (「ADR-329를 보완및 재설계」). ADR-311 이 `block` 종류를 예약해 두었으므로 두 ADR 의 관계를 적는다. 개정은 이 관계를 바꾸지 않았다.

1. **base / 응용**: 이 ADR (329) 이 블록의 **출처와 삽입** (등록표 · recipe · 컴파일러) 을 정하고, ADR-311 은 그 등록표를 읽어 **그림을 만드는 소비자** 다. 311 의 `block` 종류에 한해 329 가 선행이다. 311 의 `component` · `layout` 종류는 329 와 무관하게 진행된다.
2. **schema 직교성**: 329 는 문서 스키마를 바꾸지 않는다 (recipe 는 Builder 코드, 결과는 보통 노드). 311 의 것은 자산 manifest (목록 revision · digest) 다. 겹치는 것은 블록의 안정 id 하나 (`assetId`) 다.
3. **선행 전제의 재검증**: 311 의 권고 「snapshot 조합 삽입을 기본으로, 기존 definition 참조형은 기존 instance 규칙」 을 그대로 승계하지 않고 조사로 다시 봤다 — 라이브러리는 전부 복사이고, 빌더는 사본과 연결형을 이름을 갈라 같이 둔다 (§12.3). composition 에는 연결형 (「Create component」) 이 이미 있어 블록이 연결형을 맡을 이유가 없다. shadcn.io 조사 (§12.4) 도 같은 결론이다 — 「the code is copied into your project」. 확정은 사용자 결정 1 이다.
4. **판독에 미루지 않음**: 위 셋을 본문 Status · Decision 13 에 적었다.

개정이 새 ADR 로 갈라야 하는 크기인지도 봤다 — 채택 대안 · Hard 제약 (번들 삭제는 사용자 결정의 반영) · 문서 계약이 그대로이고 바뀐 것은 recipe 표현 (`use` · 규칙) 과 목록 범위다. 같은 ADR 의 개정이고, 범위 확대는 사용자 결정 6 이 받는다.

## 2. 코드 사실 → 바꿀 자리

| #   | 사실 (직접 확인한 것 — HEAD `c5e0bbcbcc`)                                                                                                                                                                                                                                                                                                                                                                                                   | 바꿀 자리                                                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| F1  | 팔레트 삽입은 `catalogPaletteInsertPlan` (`catalogRuntime/paletteInsert.ts:243`) 이 노드 하나를 만들어 `insertNodes` 로 넣는다. 정의 id 는 `catalogPaletteDefinitionId`, 처음 prop 은 `catalogCreationProps` (`:74`), 처음 style 은 `catalogCreationStyle` (`:187`)                                                                                                                                                                         | 블록 컴파일러가 노드마다 **같은 세 함수** 를 부른다 (팔레트와 다른 노드가 나오지 않게)                                          |
| F2  | 자리 찾기는 `catalogInsertPlacement(host, build, options)` (`:345`) — 후보 (선택 → 조상 → content) 마다 `build(candidate)` 의 명령을 그래프에 대 보고 받는 첫 후보를 고른다                                                                                                                                                                                                                                                                 | `build` 에 블록 명령을 넘긴다 — 새 자리 규칙 없음                                                                               |
| F3  | `insertNodes` (`commands/structure.ts:215`) — `assertNestable` → create → `addRelated` (`related` — state 변수 · interaction, `:211`) → `placeAt(itemContentParent(…))` (`:150`) → `ownSlotContents` → `assertTablesAligned`                                                                                                                                                                                                                | 그대로 — recipe 의 규칙 · 변수가 `related` 로 실린다                                                                            |
| F4  | `sequence(label, steps, selectAfter)` (`catalogRuntime/viewAuthoring.ts:500`) — 단계마다 앞 단계가 올린 기록 위에서 계획한다. 「필터 바 추가」 가 이 모양이다 (`filterBarAuthoring.ts:36`)                                                                                                                                                                                                                                                  | 블록 한 개 = `sequence` 하나                                                                                                    |
| F5  | 빠른 연결은 명령 목록 (`insertTableColumns` `:144` + `catalogBindingCommand` `:196`) 을 만들고 collection 생성 op 와 함께 `store.apply` (`:205`) 에 넘긴다 (`panels/datatable/usage/catalogQuickConnectHost.ts`). `catalogDataStore` 가 `setDataEntries` 와 그 문서 명령을 `composeOver` (`compose.ts:50`) 로 묶어 `workspace.execute` 한 번에 실행한다 — 한 step 은 이미 성립하고, History 라벨은 데이터 변경의 것이다 (리뷰 round 1 확인) | 명령 조립 부분을 공용 함수로 뽑는다 (R3 — 블록의 노드 삽입 · 규칙 · 라벨 「Insert block」 · 루트 선택이 같은 step 에 드는지 G0) |
| F6  | 「Pages」 는 `catalogPagedListCommand` (`pagedList.ts:25`) — workspace 와 그려진 record 를 받는다                                                                                                                                                                                                                                                                                                                                           | 블록은 그려지기 전 노드를 다루므로 안쪽의 `setRowDisplay` (`commands/rowDisplay.ts:59`) + Pagination 삽입 조합을 직접 쓴다      |
| F7  | 원본 template 의 글자는 `localizedProps` (`document/types.ts:2421`) 이고 `catalogTemplateProps(template, language)` (`templateLocalizedProps.ts:31`) 가 site 언어 (`catalogSiteLanguage` `:16`) 로 푼다                                                                                                                                                                                                                                     | recipe 노드의 글자가 같은 모양 · 같은 함수                                                                                      |
| F8  | 패널은 `panels/components/ComponentsPanelView.tsx` (머리 · 검색 · 탭 `Components \| Blocks`) 아래 `ComponentList.tsx` (Components 본문 — 최근 · 즐겨찾기 · 분류 `Section`) 와 `BlockList.tsx` (빈 상태 안내). 검색은 두 탭 공용 (`usePaletteSearch.ts` — 열리지 않은 탭의 일치 표시), 최근 · 즐겨찾기는 탭별. 탭 골격은 커밋 `500a94f7f4` (2026-12-22, 사용자 결정 3 (a))                                                                   | Phase 2 는 그 골격의 `BlockList` 를 본문으로 바꾼다 (§7)                                                                        |
| F9  | AI 골격 `LAYOUT_TEMPLATES` (`services/ai/templates/layoutTemplates.ts:27`) 은 type 이름 목록이다                                                                                                                                                                                                                                                                                                                                            | 등록표 요약으로 교체 (결정 11)                                                                                                  |
| F10 | `copyNodes` (`structure.ts:1534`) → `CatalogClipboard` (`:1521`) → `pasteNodes` (`:1612`)                                                                                                                                                                                                                                                                                                                                                   | 내 블록의 저장 모양 · 삽입 (결정 10)                                                                                            |
| F11 | 번들의 절대 상한은 없다 — `adr201-bundle-gate.mjs:18` 「절대 상한 · 만료 · 승인 상수는 2026-12-04 에 뺐다」. 크기는 배포 단계가 기록만 한다                                                                                                                                                                                                                                                                                                 | 번들 게이트 조건 없음. recipe 의 늦은 로드는 첫 화면의 일을 늘리지 않으려는 선택 (§7)                                           |
| F12 | 열 메뉴는 팔레트 항목이 따로 없다 — Table 의 「Column visibility menu」 스위치가 `catalogTableColumnChooserCommand` (`catalogRuntime/tableColumnChooser.ts:55`) 로 팔레트 Menu 를 Table 바로 앞에 놓고 `setColumnChooser` (`commands/rowDisplay.ts:179`) 를 한 `sequence` 로 부른다                                                                                                                                                         | `columns` link 는 이 명령을 부른다 — recipe 트리에 열 메뉴 노드를 두지 않는다                                                   |
| F13 | 버튼이 여는 overlay 는 trigger 합성 원본 하나다 (Dialog · AlertDialog · CustomDialog · FullscreenDialog · Popover = `DialogTrigger`, Sheet = `SheetTrigger` — 리뷰 round 2 확인). open 은 trigger 가 갖고, 본체에 건 open 규칙은 dispatcher 의 `stateOwnerOf` 가 trigger 로 보낸다 (`.claude/rules/data-interaction-rules.md` 「open 은 trigger 의 것」)                                                                                    | 「Button + Dialog」 류는 팔레트 항목 하나 — 규칙 없음. trigger 밖 요소가 여는 것은 open 규칙 (§3 `rules`) 이고 실행 확인은 G0   |
| F14 | 노드는 `showWhen` (`document/types.ts:1611` `CatalogShowWhen` — 상태 주체를 `CatalogNodeRef` 로 가리킨다) 을 갖고, interaction 규칙은 When + Do 목록 (순서대로 · 실패한 Do 에서 멈춤 · 조건 분기 없음) 이다. Do 에 toast · `callEndpoint` · capability 쓰기 (대상 = 장소 참조) 가 있다 (`data-interaction-rules.md`)                                                                                                                        | recipe 의 `rules` · `variables` · `showWhen` 이 닿는 자리. **규칙 문서로 읽었고 명령으로 실행해 보지 않았다** — G0              |
| F15 | preset 필드의 역할 대응은 `presetQuickConnectRoles(component, schema)` (`panels/datatable/usage/presetQuickConnectRoles.ts`) — 관습적인 key 와 type 이 맞는 필드만 구조 역할이 된다. preset 28 (`presets/catalog/` 6 파일)                                                                                                                                                                                                                  | `bind` link 가 같은 함수를 쓴다 — recipe 는 필드 이름을 적지 않는다                                                             |
| F16 | 팔레트 화면 항목 153 (`__tests__/paletteOracle.ts`) — content 17 · layout 23 · buttons 12 · forms 29 · collections 10 · charts 45 · dateTime 6 · overlays 10                                                                                                                                                                                                                                                                                | §6 의 type 은 이 목록에서 골랐다 (Phase 0 이 줄마다 대조)                                                                       |

서브에이전트가 보고했고 여기서 다시 확인하지 않은 것 (Phase 0 대조 대상): Form 원본 template 의 모양 · Card 원본의 자식 5 (`__preview` · `__content` · `__footer` · 선택 표시 2) · Table 원본의 기본 모양과 작성한 행 · Chart 가 연결 없을 때 `props.data` 에 행을 담는 것 · Carousel · NavigationMenu · Menubar · Command 원본의 안쪽 자리 (ADR-349 로 생긴 것) · `batch_design` 의 동작 상한.

## 3. recipe 모양

형은 Builder 쪽 한 파일 (`apps/builder/src/builder/blocks/types.ts`) 이다. 문서 타입이 아니다.

```ts
interface BlockRecipe {
  id: string; // 안정 id — "data-table-filter". 즐겨찾기 · 최근 · ADR-311 assetId. 등록 뒤 바꾸지 않는다
  category: BlockCategoryId; // §6 의 15
  group: string; // 그 분류의 구분 축 값 — "find" (찾기). 분류 안 순서 · 검색 · 카드 설명
  labelKey: string; // messages/ 의 키
  keywords: readonly string[]; // 검색 별칭 (en · ko)
  root: BlockChild;
  data?: Readonly<Record<string, { preset: string }>>; // 이름 → DataTable preset id
  links?: readonly BlockLink[];
  variables?: readonly BlockVariable[]; // 블록이 소유하는 state 변수 (문서의 변수 entry 모양)
  rules?: readonly BlockRule[]; // interaction 규칙 · showWhen — 대상은 ref 이름
}

type BlockChild = BlockNode | BlockUse;

interface BlockNode {
  ref?: string; // links · rules 가 가리키는 이름
  type: string; // 팔레트 항목 id (Chart 는 "chart-area" 같은 종류 id)
  props?: Record<string, unknown>; // binding 이 받는 내용 prop
  text?: Record<string, Record<string, string>>; // prop → 언어 → 글자 (localizedProps 모양)
  layout?: BlockLayout; // 컨테이너 배치 · 크기 · tablet · mobile 층 (TokenRef)
  into?: string; // 부모 원본의 안쪽 자리 이름 (slot 이름 · "item")
  children?: readonly BlockChild[];
}

/** 다른 recipe 를 이 자리에 편다 — 놓이는 것은 사본이다 */
interface BlockUse {
  use: string; // 다른 recipe 의 id
  ref?: string; // 이름 공간 — 안쪽 ref "table" 은 바깥에서 "orders.table"
  into?: string;
  text?: Record<string, Record<string, Record<string, string>>>; // 안쪽 ref → prop → 언어 → 글자 (덮어쓰기)
  data?: Readonly<Record<string, string>>; // 안쪽 데이터 이름 → 바깥 데이터 이름
}

type BlockLink =
  | { kind: "bind"; node: string; data: string } // 목록 · 표 · 차트 → collection
  | { kind: "filters"; bar: string; targets: readonly string[] } // FilterBar → 목록 · 차트
  | { kind: "pages"; pagination: string; list: string; size: number }
  | { kind: "columns"; table: string; label: Record<string, string> } // 열 메뉴 — Table 스위치 명령이 놓는다 (F12)
  | { kind: "item"; node: string; data: string; keyFrom: string }; // 고른 행 하나를 읽는 상세

/** 문서의 interaction 규칙 · showWhen 과 같은 모양이고 노드 id 자리에만 ref 를 쓴다 (F14) */
type BlockRule =
  | {
      kind: "interaction";
      on: string;
      when: unknown;
      actions: readonly unknown[];
    } // on = 규칙 주인 ref
  | { kind: "showWhen"; node: string; when: unknown };
```

`opens` link 는 지웠다 — trigger 밖 요소가 overlay 를 여는 것은 `rules` 의 interaction (When = 그 요소의 press · 행 action, Do = overlay 의 open 쓰기) 이다. 닫히는 띠 (`banner-announcement`) 는 변수 하나 + 닫기 버튼의 규칙 + 띠의 `showWhen`, 월 · 연 가격 전환 (`pricing-toggle`) 은 SegmentedControl 의 값을 읽는 `showWhen` 두 벌이다. 표현 셋이 하나로 모였다.

규칙 (전부 정적 검사 — `blocks/__tests__/blockRecipes.static.test.ts`):

- `type` 은 `getPaletteItems()` 에 있고 `libraryOnly` · `layoutOnly` 가 아니다.
- `props` 의 키는 그 type 의 binding `accepts` 에 있다. `catalogCreationProps` 는 `initialProps` 로 받은 키를 `accepts` 밖이어도 남기므로 이 정적 검사가 유일한 방어다 (리뷰 round 1 l4).
- `layout` 의 키는 컨테이너 배치 · 크기 집합 안이다: `display` · `flexDirection` · `flexWrap` · `alignItems` · `justifyContent` · `gap` · `gridTemplateColumns` · `gridTemplateRows` · `padding*` · `width` · `height` · `minWidth` · `maxWidth` · `flex*`. 색 · 글자 · 모서리 · 그림자 · border 키는 없다. 길이 값은 TokenRef 또는 `%` · `fr` · `auto` · `fit-content`.
- 버튼 · Select · Toolbar 의 `variant` · quiet · 배치는 원본 기본값 그대로 둔다 — 레퍼런스의 ghost · 주 버튼 배치를 옮기지 않는다 (메모리 `feedback-external-reference-keeps-our-control-pattern`). recipe 가 `variant` 를 쓰는 것은 뜻이 있는 경우뿐이다 (삭제 확인의 `negative`, 폼의 submit).
- 「다른 요소를 움직이는 컨트롤」 type (FilterBar · Pagination · 목록을 좁히는 SearchField · 기간 SegmentedControl · trigger 원본 밖에서 overlay 를 여는 Button · 닫기 ActionButton) 은 `links` 또는 `rules` 에 자기 `ref` 가 있어야 한다. 열 메뉴는 트리에 없고 `columns` link 가 놓는다. trigger 합성 원본 (Dialog · Sheet · Popover …) 의 버튼은 원본이 연결이라 대상이 아니다. 폼 안의 입력은 대상이 아니다 (Form 이 그 연결이다).
- `into` 는 이름이다. `lib:template:` · `lib:node:` 로 시작하는 문자열은 recipe 에 없다.
- `text` 는 en 이 반드시 있고 ko 가 빠지면 실패한다.
- `use` 는 등록된 id 를 가리키고 순환하지 않는다. `text` · `data` 덮어쓰기의 키는 참조된 recipe 에 있는 ref · 데이터 이름이다. 같은 부모 아래 `use` 의 `ref` 는 겹치지 않는다.
- `group` 은 그 분류가 선언한 구분 목록 (§6 의 분류 머리) 안의 값이다.
- 등록된 id 목록은 fixture 와 같다 — id 를 지우거나 바꾸면 테스트가 알린다 (즐겨찾기 · 최근 · ADR-311 `assetId`).

예 1 — 「필터 + 표 + 페이지」 (설계 예시, 실제 prop 은 Phase 0 대조 뒤 확정):

```ts
{
  id: "data-table-filter",
  category: "data",
  group: "find",
  labelKey: "block.dataTableFilter",
  keywords: ["table", "filter", "조회", "목록", "필터"],
  data: { rows: { preset: "orders" } },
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
    { kind: "bind", node: "table", data: "rows" },
    { kind: "filters", bar: "bar", targets: ["table"] },
    { kind: "pages", pagination: "pages", list: "table", size: 20 },
  ],
}
```

예 2 — 소재만 다른 용도 (덮어쓰기) 와 조립:

```ts
// 감사 기록 조회 = 같은 구조, 다른 preset 과 이름
{
  id: "data-audit-log",
  category: "data",
  group: "log",
  labelKey: "block.dataAuditLog",
  keywords: ["audit", "log", "기록", "이력"],
  data: { log: { preset: "auditLogs" } },
  root: { use: "data-table-filter", data: { rows: "log" } },
}

// 조회 대시보드 = 지표 줄 + 필터 + 차트 둘 + 표 — 안쪽 블록들이 collection 하나를 같이 쓴다
{
  id: "data-dashboard",
  category: "data",
  group: "screen",
  labelKey: "block.dataDashboard",
  keywords: ["dashboard", "대시보드", "현황"],
  data: { orders: { preset: "orders" } },
  root: {
    type: "frame",
    layout: { display: "flex", flexDirection: "column", gap: "{spacing.lg}", width: "100%" },
    children: [
      { use: "stats-row-4" },
      { ref: "bar", type: "FilterBar" },
      {
        type: "frame",
        layout: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "{spacing.md}" },
        children: [
          { use: "chart-card", ref: "trend", data: { series: "orders" } },
          { use: "chart-card", ref: "share", data: { series: "orders" } },
        ],
      },
      { use: "data-table", ref: "list", data: { rows: "orders" } },
    ],
  },
  links: [{ kind: "filters", bar: "bar", targets: ["trend.chart", "share.chart", "list.table"] }],
}
```

## 4. 컴파일 — 손 동작 열의 재생

`compileBlock(recipe, host, candidate) → CatalogCommand` (`apps/builder/src/builder/blocks/compile.ts`). 순수 함수 부분 (전개 → 단계 목록) 과 실행 부분 (`sequence`) 을 가른다 — ADR-311 이 앞부분만 읽기 전용 snapshot 에 쓴다.

단계 순서:

0. **전개** (`expandRecipe` — 순수 함수) — `use` 를 참조된 recipe 의 트리로 바꾼다. 안쪽 ref 는 `바깥ref.안쪽ref` 가 되고 (바깥 `ref` 가 없으면 안쪽 이름 그대로 — 겹치면 정적 검사가 막는다), 안쪽의 `data` · `links` · `variables` · `rules` 가 따라 올라온다. `data` 대응을 준 이름은 바깥 것으로 합쳐지고 (collection 하나), 주지 않은 이름은 안쪽 preset 그대로다. `text` 덮어쓰기를 적용한다. 전개 결과는 `use` 가 없는 recipe 하나이고 아래 단계는 그것만 본다.
1. **데이터 준비** — `data` 의 preset 마다: 이름과 필드 구성이 같은 collection 이 있으면 그 id, 없으면 collection 생성 (preset 의 `resolvePresetSchema` + `generateRows`). 사용자 결정 2 가 (b) 면 삽입 전에 고른 collection id 를 받는다.
2. **노드 삽입 (위 → 아래)** — 노드마다 F1 의 세 함수로 entry 를 만들어 부모 자리에 `insertNodes`. 부모가 보통 노드면 `{ kind: "node", id }`, 복합 원본의 안쪽이면 그 원본이 놓인 뒤의 자리다:
   - `into` 가 slot 이름이면 `ownSlotContents` 가 만든 소유 slot 노드를 그 이름으로 찾는다 (stage 에서 읽는다 — template id 를 쓰지 않는다).
   - recipe 가 그 slot 을 채우면 원본의 기본 slot 내용은 같은 step 에서 지운다 (`removeTargets`). 채우지 않은 slot 은 기본 내용 그대로다.
   - `into: "item"` (Tabs 의 탭 · Accordion 의 항목 · Stepper 의 단계 · Carousel 의 장 · NavigationMenu 의 항목처럼 항목이 반복되는 원본) 은 그 원본의 항목 추가 명령을 쓴다 — 패널의 「+」 가 부르는 것과 같은 명령 (Phase 0 이 원본별로 목록화).
3. **연결** — `links` 순서대로:
   - `bind`: 표는 `insertTableColumns` (열 = collection 스키마) + `catalogBindingCommand`, 목록 · 차트는 `catalogBindingCommand` (차트 역할 맞춤은 그 명령이 같은 step 에서 한다). 필드 역할은 `presetQuickConnectRoles` (F15).
   - `filters`: `setFilterBarTargets(barId, targetIds)`.
   - `pages`: `setRowDisplay(listId, { mode: "pages", size })` + Pagination 의 `pagesOf`.
   - `columns`: `catalogTableColumnChooserCommand({ tableId, label })` — Table 의 「Column visibility menu」 스위치와 같은 명령 (F12). 메뉴는 Table 바로 앞에 놓인다 — 다른 자리 (FilterBar 옆) 가 필요하면 손 동작과 같은 `moveNodes` 를 잇는다 (Phase 0 이 그 조합의 문서 동등을 확인).
   - `item`: 상세 컨테이너의 `binding.key` 를 대상 목록의 선택에서 읽는 식으로.
4. **규칙** — `variables` 는 변수 entry 로, `rules` 의 interaction 은 규칙 주인 노드의 규칙으로 (ref → 새 노드 id 의 장소 참조), `showWhen` 은 그 노드의 필드로 쓴다. Interactions 패널 · Design 패널이 같은 것을 만들 때 부르는 명령을 쓴다 (Phase 0 이 명령 이름을 적는다 — F14).
5. **선택** — 블록의 루트를 고른다 (`selectAfter`).

거부: 어느 단계든 throw 하면 `sequence` 전체가 계획되지 않는다 — `catalogInsertPlacement` 가 다음 후보로 넘어가고, 후보가 없으면 `notifyOperationRefused`.

**손 동작 열과의 동등 (G1)**: 대표 블록 4 마다 테스트가 같은 결과를 「팔레트 삽입 plan · 기능 단위 명령 · 규칙 추가 명령」 을 차례로 부른 문서와 비교한다. id 를 자리 순서로 바꿔 쓴 뒤 entry 가 같아야 한다. 이 비교의 oracle 은 컴파일러가 아니라 기존 명령이다. `use` 로 조립한 블록 (`stats-row-4`) 은 안쪽 블록을 손으로 네 번 넣은 문서와 같아야 한다.

## 5. 데이터 · 연결의 범위

| 블록에 드는 것             | 표현 (지금 있는 것)                                                         | 비고                                                                                                  |
| -------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 표 · 목록 · 카드 목록의 행 | `binding` + collection (preset 표본 행)                                     | Builder 는 표본 행만 그린다 (행 창)                                                                   |
| 차트의 값                  | `binding` (같은 collection) 또는 연결 없는 `props.data` (지표 옆 작은 차트) | 표와 같은 화면의 차트는 반드시 `binding` — FilterBar 범위에 같이 든다 (ADR-327)                       |
| 필터                       | FilterBar `filtersOf`                                                       | 표 · 차트 · 다른 목록을 한 범위로                                                                     |
| 페이지                     | `rowDisplay` + Pagination `pagesOf`                                         | 더 보기 · 가상 스크롤은 사용자가 Design 패널에서 바꾼다 — 블록은 하나를 고정하지 않는다 (기본만 준다) |
| 열 보이기                  | Table 스위치 명령이 놓는 Menu + `columnsOf` (F12)                           | recipe 트리의 노드가 아니다                                                                           |
| 고른 행의 상세             | 컨테이너 `binding.key`                                                      | Phase 0 이 「목록의 선택 → key」 표현을 확인                                                          |
| 대화 상자 열기             | trigger 합성 원본 (팔레트 Dialog · Sheet · Popover …)                       | trigger 밖 요소가 여는 것 (행 → Sheet · 행 동작 → 확인) 은 open 규칙 (F13 · F14) — G0 실행 확인       |
| 보이기 · 숨기기            | 변수 + 규칙 + `showWhen` (F14)                                              | 닫히는 띠 · 월 · 연 가격 전환 — G0 실행 확인                                                          |
| 입력 검증                  | 필드 검증 규칙 `validate` · Form 의 필수 · 형식                             | `form-validation` — 규칙은 문서의 것 그대로                                                           |
| 탭마다 다른 조건의 표      | 탭 패널마다 Table + `binding.view` (조건)                                   | collection 은 하나                                                                                    |
| 저장 (편집 표)             | collection `save` + `saveChanges` Do (ADR-324)                              | 표본 collection 은 저장 연결이 없다 — 버튼은 Do 만 갖고 연결은 사용자가 정한다                        |
| 행 쓰기 (승인 · 댓글 추가) | 규칙의 collection 편집 Do (ADR-325 실행 저장소)                             | `data-approval-queue` · `detail-comments` — G0 가 Do 종류를 확인, 없으면 제외                         |
| 지표 카드의 숫자           | 글자 (LabeledValue 의 값)                                                   | 집계 값을 collection 에서 읽는 표현은 Phase 0 이 확인 — 없으면 글자 표본으로 둔다                     |

## 6. 블록 목록 — 15 분류 167

표기: `>` 는 안에 넣음, `+` 는 나란히, `‖` 는 좌우, `×n` 은 반복, `(grid 4→2→1)` 은 desktop · tablet · mobile 의 열 수, `use X` 는 recipe X 를 편다. 「작성」 열 — **트리** (노드를 새로 적는다) · **조립** (다른 recipe 를 `use` 로 품는다) · **덮어쓰기** (`use` 하나에 글자 · 데이터만 바꾼다). 연결 열의 약어 — bind (데이터) · filters · pages · columns · item · 규칙 (interaction · 변수 · `showWhen`). 「조건부」 는 표현을 G0 가 확인해야 남는 줄이다. 「참고」 는 조합 어법 · 구분 이름의 출처 분류다 (코드 · 화면 · 문구를 가져오지 않는다 — 본문 Hard).

이 표는 **설계 목록** 이다. 각 줄이 실제로 조립되는지 (중첩 · 안쪽 자리 · 연결) 는 Phase 0 대조표가 확정하고, 안 되는 줄은 사유와 함께 빠진다.

등록 기준 (본문 Decision 4) 을 목록에 적용한 방식: shadcn.io 의 2차 구분 이름을 분류마다 읽고 (§12.4), 그 그룹이 (가) 모양 (나) 소재 (다) prop 하나로 갈리는 것이면 건너뛰고, 구조 · 연결 · 데이터 모양이 다른 그룹에서 빈 자리만 채웠다. 예 — Tables 12 그룹 중 「rich cells」 「marks in cells」 「boxes and switches」 는 표 안 칸의 일이라 Table 의 열 종류이고 (§13), 「logs and histories」 는 소재라 덮어쓰기 한 줄이며, 「totals and comparison」 「windows around a table」 은 구조가 달라 새 줄이다.

### 업무 화면 — 12 분류 129

#### 6.1 지표 (stats) — 11

구분 축 = 숫자가 말하는 것: KPI 타일 · 대표 지표 · 목표와 진행 · 비교 · 순위 · 단계 · 상태.

| id                | 구분        | 조합                                                       | 연결 | 작성 | 참고                                       |
| ----------------- | ----------- | ---------------------------------------------------------- | ---- | ---- | ------------------------------------------ |
| stats-card        | KPI 타일    | Card > LabeledValue + Badge (증감) + Text (설명)           | —    | 트리 | shadcn section-cards · ReUI stats-1        |
| stats-row-4       | KPI 타일    | frame (grid 4→2→1) > use stats-card ×4                     | —    | 조립 | shadcn dashboard-01 · Tremor KPI Cards     |
| stats-sparkline   | KPI 타일    | Card > LabeledValue + Badge + Chart (chart-sparkline)      | —    | 트리 | shadcn.io Stats 「sparklines」             |
| stats-hero-metric | 대표 지표   | Card > LabeledValue (큰 값) + Badge + Chart (chart-area)   | bind | 트리 | shadcn.io Stats 「hero metric」            |
| stats-progress    | 목표와 진행 | Card > LabeledValue + ProgressBar (목표 대비) + Text       | —    | 트리 | shadcn.io Stats 「goals and progress」     |
| stats-quota       | 목표와 진행 | Card > Text + Meter ×3 (사용량 · 한도)                     | —    | 트리 | ReUI Stats 「할당량 · 진행 미터」          |
| stats-gauge       | 목표와 진행 | Card > Text + Chart (chart-gauge) + LabeledValue           | —    | 트리 | ReUI Radial                                |
| stats-comparison  | 비교        | Card > Text + frame (grid 2) > LabeledValue ×2 + Badge     | —    | 트리 | shadcn.io Stats 「comparisons」            |
| stats-leaderboard | 순위        | Card > Text + Chart (chart-barList)                        | bind | 트리 | shadcn.io Stats 「leaderboards」           |
| stats-funnel      | 단계        | Card > Text + Chart (chart-funnel) + LabeledValue (전환율) | bind | 트리 | shadcn.io Stats 「funnels」                |
| stats-status      | 상태        | Card > Text + (StatusLight + Text + LabeledValue) ×4       | —    | 트리 | shadcn.io Monitoring 「uptime and checks」 |

#### 6.2 차트 카드 (charts) — 9

구분 축 = 차트와 함께 놓이는 것: 설명 · 조건 · 전환 · 표 · 겹침.

| id                   | 구분        | 조합                                                            | 연결                   | 작성 | 참고                                           |
| -------------------- | ----------- | --------------------------------------------------------------- | ---------------------- | ---- | ---------------------------------------------- |
| chart-card           | 차트 + 설명 | Card > (Text 제목 + Text 설명) + Chart (chart-bar)              | bind                   | 트리 | shadcn chart-\* (Card + Chart)                 |
| chart-pair           | 차트 + 설명 | frame (grid 2→1) > Card (chart-bar) + Card (chart-donut)        | bind                   | 트리 | MUI Dashboard                                  |
| chart-calendar       | 차트 + 설명 | Card > Text + Chart (chart-calendar — 날짜별 분포)              | bind                   | 트리 | shadcn.io Stats 「heatmaps」                   |
| chart-card-filter    | 차트 + 조건 | Card > (Text + FilterBar) + Chart (chart-area)                  | bind · filters         | 트리 | shadcn chart-area-interactive                  |
| chart-filter-scope   | 차트 + 조건 | FilterBar + frame (grid 2→1) > Chart ×2                         | bind · filters (둘 다) | 트리 | Tremor Filterbar + Chart                       |
| chart-segment-switch | 차트 + 조건 | Card > (Text + SegmentedControl 기간) + Chart (chart-line)      | bind · 규칙 (조건부)   | 트리 | shadcn.io Tables 「controls over the figures」 |
| chart-tabs           | 차트 + 전환 | Card > Tabs (지표 3) — 탭마다 LabeledValue + Chart (chart-line) | bind                   | 트리 | ReUI chart-6 Metric Switcher                   |
| chart-with-table     | 차트 + 표   | Card > Chart (chart-donut) + Table (같은 collection)            | bind ×2                | 트리 | ReUI chart-27                                  |
| chart-layers         | 겹침        | Card > Text + Chart (막대 + 선 레이어)                          | bind                   | 트리 | ReUI Composed (ADR-328)                        |

#### 6.3 조회 화면 (data) — 18

구분 축 = 표의 기능 · 동작 (shadcn.io Tables 12 그룹에서): 표와 페이지 · 찾기 · 열 · 고르고 실행 · 제자리 편집 · 합계 · 행 열기 · 계층 · 만들고 고치기 · 카드와 목록 · 기록 · 한 판.

| id                  | 구분          | 조합                                                                                        | 연결                                       | 작성     | 참고                                        |
| ------------------- | ------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------ | -------- | ------------------------------------------- |
| data-table          | 표와 페이지   | frame > Text 제목 + Table + Pagination                                                      | bind · pages                               | 트리     | shadcn.io Tables 「columns and paging」     |
| data-table-card     | 표와 페이지   | Card > (Text 제목 + ActionMenu) + Table + Link (전체 보기)                                  | bind                                       | 트리     | shadcn.io Tables 「windows around a table」 |
| data-table-filter   | 찾기          | frame > FilterBar + Table + Pagination                                                      | bind · filters · pages                     | 트리     | shadcn.io Tables 「sort and search」        |
| data-table-tabs     | 찾기          | Tabs (전체 · 상태별) — 탭마다 Table (`binding.view` 조건)                                   | bind ×n                                    | 트리     | shadcn data-table Tabs                      |
| data-table-columns  | 열            | frame > FilterBar + Table (열 메뉴 스위치 — Table 앞에 놓인다)                              | bind · filters · columns                   | 트리     | shadcn data-table 열 표시                   |
| data-table-bulk     | 고르고 실행   | frame > Table (다중 선택) + ActionBar                                                       | bind                                       | 트리     | shadcn.io Tables 「select and act」         |
| data-table-editable | 제자리 편집   | frame > Table (편집 열) + ButtonGroup (저장 · 취소)                                         | bind                                       | 트리     | shadcn.io Tables 「edit in place」          |
| data-table-totals   | 합계          | frame > frame (grid 3→1) (LabeledValue 합계 ×3) + Table                                     | bind (조건부 — 집계 값)                    | 트리     | shadcn.io Tables 「totals and comparison」  |
| data-table-sheet    | 행 열기       | frame > Table + Sheet (LabeledValue 상세)                                                   | bind · item · 규칙 (조건부)                | 트리     | shadcn.io Tables 「rows that open」         |
| data-master-detail  | 행 열기       | ResizablePanelGroup > ListBox ‖ frame (LabeledValue ×n)                                     | bind · item                                | 트리     | Tailwind Detail Screens                     |
| data-tree-table     | 계층          | ResizablePanelGroup > Tree ‖ Table                                                          | bind                                       | 트리     | ReUI grouping · 트리                        |
| data-crud           | 만들고 고치기 | frame > (FilterBar + Dialog (trigger 「추가」 · Form)) + Table + AlertDialog (삭제 확인)    | bind · filters · 규칙 (삭제 확인 — 조건부) | 트리     | shadcn.io CRUD 「tables and records」       |
| data-approval-queue | 만들고 고치기 | Tabs (대기 · 승인 · 반려) — 탭마다 Table (다중 선택) + ActionBar (승인 · 반려)              | bind ×n · 규칙 (행 쓰기 — 조건부)          | 트리     | shadcn.io CRUD 「workflows and approvals」  |
| data-card-grid      | 카드와 목록   | frame > FilterBar + CardView (Card 반복) + Pagination                                       | bind · filters · pages                     | 트리     | Kendo Listing Page                          |
| data-asset-grid     | 카드와 목록   | frame > FilterBar + CardView (AssetCard 반복) + Pagination                                  | bind · filters · pages                     | 트리     | shadcn.io CRUD 「files and assets」         |
| data-list           | 카드와 목록   | Card > Text + ListBox (Avatar + 이름 + 설명 반복)                                           | bind                                       | 트리     | ReUI List · Untitled Activity               |
| data-audit-log      | 기록          | use data-table-filter (데이터 = auditLogs)                                                  | bind · filters · pages                     | 덮어쓰기 | shadcn.io Tables 「logs and histories」     |
| data-dashboard      | 한 판         | frame > use stats-row-4 + FilterBar + frame (grid 2→1) (use chart-card ×2) + use data-table | bind · filters (차트 · 표) · pages         | 조립     | shadcn dashboard-01 · ReUI dashboard-1      |

#### 6.4 페이지 머리 (header) — 6

구분 축 = 제목 옆에 놓이는 것: 동작 · 탭 · 상태 · 요약 값 · 구획 머리.

| id                 | 구분      | 조합                                                                 | 연결 | 작성 | 참고                              |
| ------------------ | --------- | -------------------------------------------------------------------- | ---- | ---- | --------------------------------- |
| page-header        | 동작      | frame > Breadcrumbs + (Text 제목 + ButtonGroup)                      | —    | 트리 | Ant PageContainer · Untitled      |
| page-header-tabs   | 탭        | use page-header + Tabs                                               | —    | 조립 | Untitled Page headers             |
| page-header-status | 상태      | frame > Text 제목 + (Badge + StatusLight + Text) + ActionMenu        | —    | 트리 | Tailwind Page Headings            |
| page-header-meta   | 요약 값   | frame > Text 제목 + frame (LabeledValue ×3 가로) + ButtonGroup       | —    | 트리 | shadcn.io Navbar 「page headers」 |
| section-header     | 구획 머리 | frame > (Text 제목 + Text 설명) + Link                               | —    | 트리 | Tailwind Section Headings         |
| section-toolbar    | 구획 머리 | frame > Text 제목 + Toolbar (ActionButtonGroup + Separator + Button) | —    | 트리 | Tremor Table Actions              |

#### 6.5 폼 (form) — 15

구분 축 = 배치 · 용도 · 입력 종류 · 반응 · 단계 (shadcn.io Form 13 kinds 에서).

| id              | 구분      | 조합                                                                      | 연결              | 작성 | 참고                                                 |
| --------------- | --------- | ------------------------------------------------------------------------- | ----------------- | ---- | ---------------------------------------------------- |
| form-stacked    | 배치      | Form > TextField ×2 + Select + Checkbox + ButtonGroup (제출 · 초기화)     | —                 | 트리 | shadcn Field · Tremor Forms                          |
| form-two-column | 배치      | Form (grid 2→1) > TextField ×4 + Select ×2 + TextArea + ButtonGroup       | —                 | 트리 | Tremor Form Layouts                                  |
| form-sections   | 배치      | frame > ((Text 제목 + Text 설명) ‖ Form 입력) ×3 + Separator              | —                 | 트리 | Untitled Settings pages                              |
| form-accordion  | 배치      | Form > Accordion (구획 3 — 구획마다 입력 2 ~ 3) + ButtonGroup             | —                 | 트리 | shadcn.io Form 「layouts」                           |
| form-inline     | 배치      | Form (가로) > TextField + Button                                          | —                 | 트리 | shadcn.io CTA 「forms and capture」                  |
| form-contact    | 용도      | Form > TextField (이름 · 이메일) + TextArea + Button                      | —                 | 트리 | ReUI Contact                                         |
| form-profile    | 용도      | Form > (Avatar + FileTrigger) + TextField ×3 + TextArea + ButtonGroup     | —                 | 트리 | ReUI Profile                                         |
| form-address    | 용도      | Form (grid 2→1) > TextField ×4 + Select (나라) + ComboBox (지역) + Button | —                 | 트리 | shadcn.io Form 「checkout and address」              |
| form-survey     | 용도      | Form > Rating + RadioGroup + TextArea + Button                            | —                 | 트리 | shadcn.io Dialog 「feedback and reports」            |
| form-upload     | 입력 종류 | Form > FileUpload + TextField + TextArea + Button                         | —                 | 트리 | Tremor File Uploads                                  |
| form-date-range | 입력 종류 | Form > DateRangePicker + Select + NumberField + ButtonGroup               | —                 | 트리 | shadcn.io Form 「dates and times」                   |
| form-choices    | 입력 종류 | Form > RadioGroup + CheckboxGroup + SelectBoxGroup + Button               | —                 | 트리 | shadcn.io Form 「checkboxes and radios」             |
| form-cascading  | 반응      | Form > Cascader (분류) + Select + TextField + Button                      | bind (조건부)     | 트리 | shadcn.io Form 「fields that react」                 |
| form-validation | 반응      | Form > TextField ×3 (필수 · 형식 검증) + InlineAlert + Button             | 규칙 (`validate`) | 트리 | shadcn.io Form 「validation and states」             |
| form-wizard     | 단계      | Stepper — 단계마다 Form 입력, 마지막 단계 LabeledValue 요약               | —                 | 트리 | ReUI wizard-1 · shadcn.io Stepper 「forms in steps」 |

#### 6.6 상세 (detail) — 7

구분 축 = 읽는 대상: 항목 값 · 사람 · 활동 · 요약 · 대화.

| id                  | 구분    | 조합                                                                          | 연결                           | 작성 | 참고                                       |
| ------------------- | ------- | ----------------------------------------------------------------------------- | ------------------------------ | ---- | ------------------------------------------ |
| detail-list         | 항목 값 | Card > Text 제목 + frame (grid 2→1) > LabeledValue ×6                         | —                              | 트리 | Tailwind Description Lists                 |
| detail-item         | 항목 값 | frame (한 행에 묶임) > Text 제목 + LabeledValue ×n                            | bind · item                    | 트리 | Ant ProDescriptions                        |
| detail-profile      | 사람    | frame > (Avatar + Text 이름 + Text 역할 + Badge) + ButtonGroup                | —                              | 트리 | ReUI Profile                               |
| detail-tabs         | 사람    | use detail-profile + Tabs (개요 · 활동 · 설정)                                | —                              | 조립 | Untitled Page headers + Tabs               |
| detail-activity     | 활동    | Card > Text 제목 + Timeline                                                   | —                              | 트리 | ReUI Timeline · Tailwind Feeds             |
| detail-summary-side | 요약    | frame (grid 2→1) > (Text + LabeledValue ×4) ‖ Card (LabeledValue ×3 + Button) | —                              | 트리 | Tailwind Detail Screens                    |
| detail-comments     | 대화    | Card > Text + ListBox (Avatar + 이름 + 글 반복) + Form (TextArea + Button)    | bind · 규칙 (행 추가 — 조건부) | 트리 | shadcn.io Comments 「threads and replies」 |

#### 6.7 설정 · 계정 (settings) — 10 (새 분류)

구분 축 = 설정 주제 (shadcn.io Settings 17 · Account 14 · Billing 14 그룹에서): 알림 · 모양과 언어 · 로그인과 보안 · 구성원 · 요금과 결제 · 계정 정리 · 한 판.

| id                      | 구분          | 조합                                                                                                                     | 연결         | 작성     | 참고                                            |
| ----------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------ | -------- | ----------------------------------------------- |
| settings-notifications  | 알림          | Card > Text 제목 + Form (((Text + Text 설명) + Switch) ×4 + Button)                                                      | —            | 트리     | shadcn.io Settings 「notifications」            |
| settings-appearance     | 모양과 언어   | Card > Form (SelectBoxGroup (테마) + Select (언어) + Select (시간대) + Button)                                           | —            | 트리     | shadcn.io Settings 「appearance and locale」    |
| settings-password       | 로그인과 보안 | Card > Text + Form (TextField (password) ×3 + Button)                                                                    | —            | 트리     | shadcn.io Settings 「sign-in and security」     |
| settings-two-factor     | 로그인과 보안 | Card > (Text + Text 설명) + Dialog (trigger 「설정」) > Text + Form (OtpInput + Button)                                  | — (trigger)  | 트리     | shadcn.io Account 「sign-in methods」           |
| settings-team           | 구성원        | frame > (Text + Dialog (trigger 「초대」) > Form (TextField + Select + Button)) + Table                                  | bind         | 트리     | shadcn.io Settings 「team and roles」           |
| settings-plan-usage     | 요금과 결제   | Card > (Text 요금제 + Badge) + Meter ×3 + ButtonGroup (변경 · 해지)                                                      | —            | 트리     | shadcn.io Billing 「plan and usage」            |
| settings-payment-method | 요금과 결제   | Card > Text + ListBox (Icon + Text + Badge 반복) + Dialog (trigger 「카드 추가」) > Form                                 | bind         | 트리     | shadcn.io Billing 「cards and payment methods」 |
| settings-invoices       | 요금과 결제   | use data-table (데이터 = invoices)                                                                                       | bind · pages | 덮어쓰기 | shadcn.io Billing 「invoices and receipts」     |
| settings-danger-zone    | 계정 정리     | Card > Text + Text 설명 + AlertDialog (trigger 「계정 삭제」)                                                            | — (trigger)  | 트리     | shadcn.io Settings 「backups and exports」      |
| settings-page           | 한 판         | Tabs (프로필 · 알림 · 보안 · 결제) > use form-profile · settings-notifications · settings-password · settings-plan-usage | —            | 조립     | shadcn.io Settings 「a whole settings page」    |

#### 6.8 상태 안내 (feedback) — 14

구분 축 = 상태 종류 (shadcn.io 는 Empty State · Skeleton · Error · Success · Notification · Onboarding 을 여섯 분류로 둔다): 비어 있음 · 불러오는 중 · 오류 · 완료 · 알림 · 시작 안내.

| id                   | 구분        | 조합                                                                                         | 연결                            | 작성     | 참고                                            |
| -------------------- | ----------- | -------------------------------------------------------------------------------------------- | ------------------------------- | -------- | ----------------------------------------------- |
| empty-state          | 비어 있음   | IllustratedMessage + Button                                                                  | —                               | 트리     | Tremor · Untitled Empty                         |
| empty-state-card     | 비어 있음   | Card > IllustratedMessage + ButtonGroup                                                      | —                               | 트리     | shadcn.io Empty State 「first run」             |
| loading-card         | 불러오는 중 | Card > Skeleton (제목 줄 + 본문 3 줄)                                                        | —                               | 트리     | shadcn.io Skeleton 「cards」                    |
| loading-table        | 불러오는 중 | frame > Skeleton 행 ×5                                                                       | —                               | 트리     | shadcn.io Skeleton 「tables」                   |
| error-page           | 오류        | frame (가운데) > Text 큰 제목 + Text 설명 + Button                                           | —                               | 트리     | MUI · Untitled 404                              |
| error-not-found      | 오류        | use error-page (글자 = 찾을 수 없음 · 돌아가기)                                              | —                               | 덮어쓰기 | shadcn.io Error 「not found」                   |
| error-server         | 오류        | use error-page (글자 = 문제가 생김 · 다시 시도)                                              | —                               | 덮어쓰기 | shadcn.io Error 「server and outages」          |
| error-access         | 오류        | use error-page (글자 = 권한 없음 · 요청하기)                                                 | —                               | 덮어쓰기 | shadcn.io Error 「locked and removed」          |
| success-page         | 완료        | frame (가운데) > IllustratedMessage + frame (LabeledValue ×3) + ButtonGroup                  | —                               | 트리     | shadcn.io Success 「what happened · next step」 |
| alert-banner         | 알림        | InlineAlert + Link                                                                           | —                               | 트리     | S2 InlineAlert                                  |
| banner-announcement  | 알림        | frame (가로 띠) > Badge + Text + Link + ActionButton (닫기)                                  | 규칙 (변수 · showWhen — 조건부) | 트리     | shadcn.io Banner 「top bars」                   |
| notification-panel   | 알림        | Popover (trigger ActionButton) > Tabs (전체 · 안 읽음) — 탭마다 ListBox (Avatar + 글 + 시각) | — (trigger)                     | 트리     | shadcn.io Notification 「bells and panels」     |
| onboarding-checklist | 시작 안내   | Card > Text + ProgressBar + (StatusLight + Text + Link) ×4                                   | —                               | 트리     | shadcn.io Onboarding 「checklists」             |
| progress-steps       | 시작 안내   | frame > StepList + ProgressBar + Text                                                        | —                               | 트리     | ReUI Onboarding                                 |

#### 6.9 대화 상자 (overlay) — 11

구분 축 = 여는 목적 (shadcn.io Dialog 18 그룹에서): 확인 · 입력 · 옆 판 · 작은 판 · 단계 · 찾기.

| id              | 구분    | 조합                                                                                          | 연결                                    | 작성     | 참고                                         |
| --------------- | ------- | --------------------------------------------------------------------------------------------- | --------------------------------------- | -------- | -------------------------------------------- |
| dialog-confirm  | 확인    | AlertDialog (trigger Button · 삭제 확인)                                                      | — (trigger 원본)                        | 트리     | shadcn.io Dialog 「destructive confirms」    |
| dialog-unsaved  | 확인    | use dialog-confirm (글자 = 저장하지 않은 변경)                                                | — (trigger 원본)                        | 덮어쓰기 | shadcn.io Dialog 「Unsaved Changes」         |
| dialog-form     | 입력    | Dialog (trigger Button) > Form (입력 3 + ButtonGroup)                                         | — (trigger 원본)                        | 트리     | ReUI Dialog 생성 폼                          |
| dialog-feedback | 입력    | Dialog (trigger Button) > Form (Rating + TextArea + ButtonGroup)                              | — (trigger 원본)                        | 트리     | shadcn.io Dialog 「feedback and reports」    |
| dialog-share    | 입력    | Dialog (trigger Button) > Form (TextField + Select + Button) + ListBox (Avatar + 이름 + 권한) | — (trigger 원본)                        | 트리     | shadcn.io Dialog 「account and security」    |
| sheet-detail    | 옆 판   | Sheet (trigger Button) > LabeledValue ×6 + ButtonGroup                                        | — (trigger 원본)                        | 트리     | shadcn.io Dialog 「side sheets」             |
| sheet-form      | 옆 판   | Sheet (trigger Button) > Form                                                                 | — (trigger 원본)                        | 트리     | ReUI Sheet 편집                              |
| popover-options | 작은 판 | Popover (trigger Button) > Form (CheckboxGroup + Slider + Button)                             | — (trigger 원본)                        | 트리     | shadcn.io Dialog 「drawers and popovers」    |
| help-label      | 작은 판 | frame > Text + ContextualHelp                                                                 | —                                       | 트리     | S2 ContextualHelp                            |
| dialog-steps    | 단계    | FullscreenDialog (trigger Button) > Stepper                                                   | — (trigger 원본)                        | 트리     | ReUI Wizard                                  |
| command-palette | 찾기    | Command (묶음 2 — 페이지 · 동작, 항목 6)                                                      | — (조건부 — 원본의 trigger · 항목 자리) | 트리     | shadcn.io Command Menu 「search everything」 |

#### 6.10 탐색 (navigation) — 11

페이지 틀 (header · side nav · content 배치 · 모바일 탐색) 은 ADR-304 · 340 의 layout preset 이다. 여기는 그 안에 놓는 조각이다. 구분 축 = 자리: 위 막대 · 옆 탐색 · 경로 · 아래.

| id                | 구분    | 조합                                                                    | 연결 | 작성 | 참고                                       |
| ----------------- | ------- | ----------------------------------------------------------------------- | ---- | ---- | ------------------------------------------ |
| nav-bar           | 위 막대 | Nav > Text (제품명) + Link ×4 + ActionMenu (Avatar)                     | —    | 트리 | shadcn site-header                         |
| nav-bar-search    | 위 막대 | Nav > Text + SearchField + ActionButtonGroup + ActionMenu               | —    | 트리 | shadcn sidebar-16 SiteHeader               |
| nav-mega-menu     | 위 막대 | Nav > Text + NavigationMenu (항목 3 — 패널마다 Link 묶음) + ButtonGroup | —    | 트리 | shadcn.io Navbar 「mega menus」            |
| nav-menubar       | 위 막대 | frame > Menubar (메뉴 3) + Toolbar                                      | —    | 트리 | shadcn.io Navbar 「app toolbars」          |
| side-nav-sections | 옆 탐색 | SideNavPanel > SideNav (구획 3 · 항목 아이콘)                           | —    | 트리 | shadcn sidebar-01                          |
| side-nav-nested   | 옆 탐색 | SideNavPanel > SideNav (2 단 항목)                                      | —    | 트리 | shadcn.io Sidebar 「folds and trees」      |
| side-nav-user     | 옆 탐색 | SideNavPanel > SideNav + (Avatar + Text + ActionMenu)                   | —    | 트리 | shadcn.io Sidebar 「footers and accounts」 |
| breadcrumb-bar    | 경로    | frame > Breadcrumbs + Toolbar                                           | —    | 트리 | shadcn SidebarInset header                 |
| footer-columns    | 아래    | frame (grid 4→2→1) > (Text 제목 + Link ×4) ×3 + Text (저작권)           | —    | 트리 | shadcn.io Footer 「link grids」            |
| footer-simple     | 아래    | frame > Text + frame (Link ×4 가로) + Text (저작권)                     | —    | 트리 | shadcn.io Footer 「slim and minimal」      |
| footer-newsletter | 아래    | use footer-columns + use form-inline                                    | —    | 조립 | shadcn.io Footer 「calls to action」       |

`nav-bar-search` 의 SearchField 는 목록을 좁히지 않는 자리 표시다 (개정 전 목록 그대로) — Phase 0 이 「연결 없는 컨트롤」 검사에 걸리는지 판정하고, 걸리면 뺀다.

#### 6.11 로그인 (auth) — 10

구분 축 = 배치 · 인증 방식 · 단계 (shadcn.io Login 16 kinds 에서): 가운데 폼 · 옆 그림 · 제공자 · 가입 · 되찾기 · 코드 확인 · 계정 고르기.

| id                   | 구분        | 조합                                                                                        | 연결 | 작성     | 참고                                    |
| -------------------- | ----------- | ------------------------------------------------------------------------------------------- | ---- | -------- | --------------------------------------- |
| auth-login           | 가운데 폼   | Card > Text 제목 + Text 설명 + Form (TextField 이메일 + TextField 비밀번호 + Link + Button) | —    | 트리     | shadcn login-01                         |
| auth-login-split     | 옆 그림     | frame (grid 2→1) > use auth-login ‖ Image                                                   | —    | 조립     | shadcn.io Login 「split with a panel」  |
| auth-login-providers | 제공자      | Card > ButtonGroup (제공자 2) + Separator + Form (TextField + Button)                       | —    | 트리     | shadcn.io Login 「SSO and providers」   |
| auth-signup          | 가입        | Card > Form (TextField ×4 + Checkbox 약관 + Button) + Link                                  | —    | 트리     | shadcn signup-01                        |
| auth-signup-split    | 가입        | frame (grid 2→1) > use auth-signup ‖ Image                                                  | —    | 조립     | shadcn signup-02                        |
| auth-forgot          | 되찾기      | Card > Text + Form (TextField 이메일 + Button) + Link (돌아가기)                            | —    | 트리     | shadcn.io Login 「recovery and reset」  |
| auth-reset-password  | 되찾기      | Card > Text + Form (TextField (password) ×2 + Button)                                       | —    | 트리     | shadcn.io Login 「recovery and reset」  |
| auth-magic-link      | 되찾기      | use auth-forgot (글자 = 로그인 링크 받기)                                                   | —    | 덮어쓰기 | shadcn.io Login 「passwordless」        |
| auth-otp             | 코드 확인   | Card > Text + Text 설명 + Form (OtpInput + Button) + Link (다시 보내기)                     | —    | 트리     | shadcn.io Login 「codes and approvals」 |
| auth-account-chooser | 계정 고르기 | Card > Text + ListBox (Avatar + 이름 + 이메일) + Link (다른 계정)                           | —    | 트리     | shadcn.io Login 「account choosers」    |

#### 6.12 일정 (schedule) — 7

구분 축 = 시간 표현 (shadcn.io Calendar 13 · Timeline 14 그룹에서): 달력 · 일정 목록 · 공정 · 흐름 · 예약.

| id                      | 구분      | 조합                                                                    | 연결 | 작성 | 참고                                         |
| ----------------------- | --------- | ----------------------------------------------------------------------- | ---- | ---- | -------------------------------------------- |
| schedule-calendar       | 달력      | frame > Text 제목 + EventCalendar                                       | bind | 트리 | shadcn.io Calendar 「month, week and year」  |
| schedule-agenda         | 일정 목록 | frame (grid 2→1) > Calendar ‖ ListBox (그날의 일정)                     | bind | 트리 | shadcn.io Calendar 「agendas and timelines」 |
| schedule-gantt          | 공정      | frame > Text 제목 + Gantt                                               | bind | 트리 | shadcn.io Calendar 「projects and phases」   |
| schedule-timeline       | 흐름      | Card > Text 제목 + Timeline                                             | —    | 트리 | shadcn.io Timeline 「rails and connectors」  |
| schedule-order-tracking | 흐름      | Card > Text 제목 + StepList (단계 4) + LabeledValue ×2                  | —    | 트리 | shadcn.io Timeline 「travel and orders」     |
| schedule-booking        | 예약      | Form > DatePicker + TimeField + Select + Button                         | —    | 트리 | ReUI Bookings                                |
| schedule-booking-slots  | 예약      | Form (grid 2→1) > Calendar ‖ (Text 날짜 + SelectBoxGroup 시간 + Button) | —    | 트리 | shadcn.io Calendar 「book a person」         |

### 사이트 — 3 분류 38

#### 6.13 소개 구획 (marketing) — 18

구분 축 = 페이지에서의 역할: 첫 화면 · 기능 · 근거 · 가격 · 행동 유도 · 질문과 연락.

| id                    | 구분        | 조합                                                                              | 연결                                | 작성 | 참고                                           |
| --------------------- | ----------- | --------------------------------------------------------------------------------- | ----------------------------------- | ---- | ---------------------------------------------- |
| hero-centered         | 첫 화면     | frame (가운데) > Text 큰 제목 + Text 설명 + ButtonGroup                           | —                                   | 트리 | ReUI Hero                                      |
| hero-split            | 첫 화면     | frame (grid 2→1) > (Text + Text + ButtonGroup) ‖ Image                            | —                                   | 트리 | shadcn.io Hero 「product windows」             |
| hero-stats            | 첫 화면     | use hero-centered + use stats-band                                                | —                                   | 조립 | shadcn.io Hero 「features and tables」         |
| feature-grid          | 기능        | frame (grid 3→2→1) > (Icon + Text 제목 + Text 설명) ×6                            | —                                   | 트리 | shadcn.io Features 「card grids」              |
| feature-alternating   | 기능        | frame > (frame (grid 2→1) (Text 제목 + Text + Link) ‖ Image) ×3 (좌우 교대)       | —                                   | 트리 | shadcn.io Features 「alternating rows」        |
| feature-tabs          | 기능        | Tabs (기능 3) — 탭마다 Text + Image                                               | —                                   | 트리 | shadcn.io Features 「tabs and accordions」     |
| stats-band            | 근거        | frame (grid 4→2→1) > LabeledValue ×4                                              | —                                   | 트리 | Tailwind Stats                                 |
| logo-row              | 근거        | frame (flex wrap) > Image ×6                                                      | —                                   | 트리 | shadcn.io Logos 「strips」                     |
| testimonials          | 근거        | frame (grid 3→1) > Card (Text 인용 + Avatar + Text 이름) ×3                       | —                                   | 트리 | shadcn.io Testimonials 「quote grids」         |
| testimonials-carousel | 근거        | Carousel > Card (Text 인용 + Avatar + Text 이름) ×4                               | —                                   | 트리 | shadcn.io Testimonials 「carousels and decks」 |
| testimonial-single    | 근거        | frame (가운데) > Text 큰 인용 + Avatar + Text 이름                                | —                                   | 트리 | shadcn.io Testimonials 「one big quote」       |
| pricing-tiers         | 가격        | frame (grid 3→1) > Card (Text + LabeledValue 가격 + (Icon + Text) ×4 + Button) ×3 | —                                   | 트리 | shadcn.io Pricing 「plan cards」               |
| pricing-comparison    | 가격        | frame > Text 제목 + Table (기능 × 요금제 3 — 작성한 행)                           | — (조건부 — 연결 없는 표의 작성 행) | 트리 | shadcn.io Pricing 「comparison tables」        |
| pricing-toggle        | 가격        | frame > SegmentedControl (월 · 연) + use pricing-tiers                            | 규칙 (showWhen — 조건부)            | 조립 | shadcn.io Pricing 「billing switches」         |
| cta-banner            | 행동 유도   | Card > Text 제목 + Text 설명 + Button                                             | —                                   | 트리 | ReUI CTA                                       |
| cta-form              | 행동 유도   | Card (grid 2→1) > (Text 제목 + Text 설명) ‖ use form-inline                       | —                                   | 조립 | shadcn.io CTA 「forms and capture」            |
| faq                   | 질문과 연락 | frame > Text 제목 + Accordion (질문 5)                                            | —                                   | 트리 | shadcn.io FAQ 「accordion lists」              |
| contact-split         | 질문과 연락 | frame (grid 2→1) > (Text + LabeledValue ×3) ‖ use form-contact                    | —                                   | 조립 | shadcn.io Contact 「contact forms」            |

#### 6.14 콘텐츠 (content) — 11 (새 분류)

구분 축 = 콘텐츠 종류 (shadcn.io Blog 14 · Gallery 11 · Team 14 · About 14 · Changelog 14 · Integration 12 그룹에서): 글 · 그림 · 사람 · 소개 · 변경 기록 · 연동.

| id               | 구분      | 조합                                                                                    | 연결         | 작성 | 참고                                            |
| ---------------- | --------- | --------------------------------------------------------------------------------------- | ------------ | ---- | ----------------------------------------------- |
| blog-card-grid   | 글        | frame > Text 제목 + CardView (Card: Image + Badge + Text 제목 + Text 요약) + Pagination | bind · pages | 트리 | shadcn.io Blog 「card grids」                   |
| blog-list        | 글        | frame > Text 제목 + ListBox (제목 + 요약 + 날짜 반복)                                   | bind         | 트리 | shadcn.io Blog 「post lists」                   |
| blog-featured    | 글        | frame (grid 2→1) > Image ‖ (Badge + Text 제목 + Text 요약 + Link)                       | —            | 트리 | shadcn.io Blog 「featured story」               |
| article-header   | 글        | frame > Breadcrumbs + Text 제목 + (Avatar + Text 글쓴이 + Text 날짜) + Image            | —            | 트리 | shadcn.io Blog 「article parts」                |
| gallery-grid     | 그림      | frame > CardView (AssetCard 반복) + Pagination                                          | bind · pages | 트리 | shadcn.io Gallery 「hairline grids」            |
| gallery-carousel | 그림      | Carousel > Image ×5                                                                     | —            | 트리 | shadcn.io Gallery 「carousels and slides」      |
| team-grid        | 사람      | frame > Text 제목 + frame (grid 3→2→1) > UserCard ×6                                    | —            | 트리 | shadcn.io Team 「grids and walls」              |
| about-story      | 소개      | frame > frame (grid 2→1) ((Text 제목 + Text 본문) ‖ Image) + use stats-band             | —            | 조립 | shadcn.io About 「company story」 · 「numbers」 |
| history-timeline | 소개      | frame > Text 제목 + Timeline (연혁 5)                                                   | —            | 트리 | shadcn.io About 「timelines」                   |
| changelog-list   | 변경 기록 | frame > Text 제목 + Accordion (판 4 — 판마다 Badge + Text + 항목 글)                    | —            | 트리 | shadcn.io Changelog 「lists and timelines」     |
| integration-grid | 연동      | frame (grid 3→2→1) > Card (Icon + Text 이름 + Text 설명 + LinkButton) ×6                | —            | 트리 | shadcn.io Integration 「switch and tick grids」 |

`team-grid` 는 개정 전 `detail-people` (상세 분류) 을 옮긴 것이다.

#### 6.15 상품 (commerce) — 9

구분 축 = 구매 단계 (shadcn.io Storefront 13 · Checkout 14 · Reviews 14 그룹에서): 둘러보기 · 상품 · 장바구니와 결제 · 주문 뒤 · 평가.

| id                 | 구분            | 조합                                                                                                | 연결                   | 작성     | 참고                                        |
| ------------------ | --------------- | --------------------------------------------------------------------------------------------------- | ---------------------- | -------- | ------------------------------------------- |
| product-grid       | 둘러보기        | frame > FilterBar + CardView (ProductCard 반복) + Pagination                                        | bind · filters · pages | 트리     | shadcn.io Storefront 「browse and search」  |
| product-carousel   | 둘러보기        | frame > Text 제목 + Carousel > ProductCard ×4                                                       | —                      | 트리     | shadcn.io Carousel 「products and shelves」 |
| product-detail     | 상품            | frame (grid 2→1) > Image ‖ Form (Text + Rating + LabeledValue 가격 + Select + NumberField + Button) | —                      | 트리     | shadcn.io Storefront 「product page」       |
| cart-summary       | 장바구니와 결제 | Card > ListBox (상품 줄) + LabeledValue (합계) + Button                                             | bind                   | 트리     | shadcn.io Checkout 「summary and totals」   |
| checkout-steps     | 장바구니와 결제 | frame (grid 2→1) > Stepper (Form 단계) ‖ Card (주문 요약)                                           | —                      | 트리     | shadcn.io Checkout 「layouts and flows」    |
| order-confirmation | 주문 뒤         | use success-page (글자 = 주문 완료 · 주문 번호 · 합계 · 배송 예정)                                  | —                      | 덮어쓰기 | shadcn.io Checkout 「after the order」      |
| order-history      | 주문 뒤         | use data-table (데이터 = orders)                                                                    | bind · pages           | 덮어쓰기 | shadcn.io Storefront 「your orders」        |
| review-summary     | 평가            | Card > (LabeledValue 평균 + Rating) + Chart (chart-barList — 별점 분포)                             | bind                   | 트리     | shadcn.io Reviews 「score summaries」       |
| review-list        | 평가            | frame > (Rating + Text) + ListBox (Avatar + Rating + Text 반복)                                     | bind                   | 트리     | shadcn.io Reviews 「lists and pages」       |

### 합계

| 묶음      | 분류                                                                                                                                                | 블록 |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 업무 화면 | 지표 11 · 차트 카드 9 · 조회 화면 18 · 페이지 머리 6 · 폼 15 · 상세 7 · 설정 · 계정 10 · 상태 안내 14 · 대화 상자 11 · 탐색 11 · 로그인 10 · 일정 7 | 129  |
| 사이트    | 소개 구획 18 · 콘텐츠 11 · 상품 9                                                                                                                   | 38   |
| **합**    | 15 분류                                                                                                                                             | 167  |

작성 방식: 트리 145 · 조립 13 · 덮어쓰기 9 (조립 + 덮어쓰기 = 22 — 그중 7 은 개정 전부터 블록 안 블록으로 적던 줄이다). 조건부 (G0 가 표현을 확인해야 남는 줄) 11: `chart-segment-switch` · `data-table-totals` · `data-table-sheet` · `data-crud` (삭제 확인 부분) · `data-approval-queue` · `form-cascading` · `detail-comments` · `banner-announcement` · `command-palette` · `pricing-comparison` · `pricing-toggle`.

개정 전 (13 분류 94) 과의 차이: 유지 92 · 옮김 2 (`form-switch-list` → `settings-notifications`, `detail-people` → `team-grid`) · 새 줄 73 · 뺀 줄 0. `chart-layers` 는 「ADR-328 구현 뒤」 조건을 지웠다 (ADR-328 Implemented). 새 줄 73 중 15 가 조립 · 덮어쓰기라 트리를 새로 적는 것은 58 이다.

변형을 블록 수로 늘리지 않는다 — shadcn 의 sidebar 16 은 prop 3 × 메뉴 표현의 조합이고, shadcn.io 의 Tables 100 은 기능 12 그룹 × 소재다. composition 에서는 놓은 뒤 Design 패널에서 그 prop 을, Data source 칸에서 그 소재를 바꾸면 되므로 **구조 · 연결 · 데이터 모양이 다른 것** 과 **용도 이름이 따로 필요한 것 (덮어쓰기)** 만 블록으로 둔다.

## 7. 패널 UI

- 자리 (결정 3 (a) 확정 — 골격은 이미 있다, F8): Components 패널 머리 아래 검색 하나, 그 아래 `PanelIconTabList` 탭 둘 — `Components` (지금 본문 그대로) · `Blocks`. 검색어는 탭을 바꿔도 남고, 열리지 않은 탭은 일치가 있으면 표시가 뜬다. 최근 사용 · 즐겨찾기는 탭마다 따로다. 패널 id 는 그대로 (`components` — 저장 키).
- 불러오기: 등록표를 **색인** (id · 분류 · 구분 · 이름 키 · 검색어 · 구성 요약) 과 **recipe** (트리 · 연결 · 규칙 · 글자) 로 가른다. 색인은 처음 검색하거나 Blocks 탭을 처음 열 때, recipe 는 Blocks 탭을 처음 열 때 불러온다 — 두 탭을 덮는 검색이 Blocks 일치 표시를 내려면 색인이 먼저 있어야 한다 (R13). 번들 상한 때문이 아니라 첫 화면의 일을 늘리지 않으려는 것이다 (F11).
- 구성: 「My blocks」 Section (결정 5, 저장한 것이 있을 때) → 최근 · 즐겨찾기 → 분류 15 의 `Section` (panel-structure 규칙 — 분류는 탭이 아니라 Section). 분류 안의 블록은 구분 (`group`) 순서로 놓이고 같은 구분끼리 붙는다. 분류가 가장 커도 18 이라 구분을 고르는 칸은 두지 않는다 — shadcn.io 의 2차 필터는 분류당 100 개 이상일 때의 장치다.
- 카드 (결정 4 (a)): 아이콘 + 이름 + 구성 요약 한 줄 (전개한 recipe 트리의 type 을 위에서부터 중복 없이 — 「FilterBar · Table · Pagination」). 요약은 등록표에서 만든다 (하드코딩하지 않는다). ADR-311 뒤에는 그 카드 컴포넌트가 같은 자리에 그림을 넣는다.
- 검색: 이름 · 검색어 · 구분 이름 · 구성 type 에 일치. 분류를 건너 찾는 것은 검색이 맡는다 (블록을 두 분류에 싣지 않는다 — 본문 기각 사유).
- 삽입: 클릭 = `catalogInsertPlacement(host, (candidate) => compileBlock(recipe, host, candidate))`. 옮겨지면 팔레트와 같은 알림 (`notifyInsertRelocated`) · 거부면 `notifyOperationRefused`. 데이터 preset 이 필요한 블록은 삽입 뒤 알림 한 줄 「표본 데이터 orders 를 만들었습니다」 (새로 만든 경우만).
- layout 정의 편집 중 · 컴포넌트 정의 편집 중: 자리는 팔레트와 같다 (정의의 template 루트). 받지 않는 블록은 명령이 거부하고 알림이 뜬다 — 목록에서 미리 흐리게 하지 않는다 (판정을 두 벌로 두지 않는다).
- Library 잠금 · Library page: 팔레트와 같은 거부 (`LIBRARY_LOCKED`).
- 끌어 놓기는 없다 (팔레트에도 없다 — 같이 두는 것이 맞고, 넣는다면 팔레트와 같이 별도 결정이다).
- 글자: 탭 · 분류 · 구분 · 블록 이름 · 알림은 `messages/en-US.ts` · `ko-KR.ts`.
- 레퍼런스의 탐색 장치 중 받지 않는 것: 프레임워크 · UI 라이브러리 고르기 · 설치 명령 탭 · 「popular」 정렬 (shadcn.io) — 코드 배포 카탈로그의 것이다. 미리보기의 뷰포트 전환은 ADR-311 의 카드 그림이 정한다.

## 8. 내 블록 (결정 5)

- 입구: Canvas · Layers 메뉴의 「Save as block」 (「Create component」 옆). 이름과 분류를 묻는 팝오버 하나.
- 저장 모양: `{ id, name, category, contract: LIBRARY_CONTRACT_VERSION, savedAt, clipboard: CatalogClipboard }` — `copyNodes` 결과 그대로 (state 변수 · interaction · 프로젝트 정의 · 토큰 포함).
- (a) 브라우저 저장소: 프로젝트 문서 밖 — 즐겨찾기 (`hooks/useFavoriteComponents.ts`, localStorage) 와 같은 층이고, 크기 때문에 IndexedDB 를 쓴다. 내보내기 · 가져오기는 클립보드 글자 형식 (`composition-catalog-clipboard/1`) 을 파일로.
- (b) 프로젝트 문서: 새 entry 종류 + `ProjectEntry` 의 id 목록 + 검증 → contract +1. Preview · Publish 는 그 entry 를 뺀다 (component page 와 같은 처리).
- 삽입: `pasteNodes({ clipboard, parent, index, newId })` 를 `catalogInsertPlacement` 의 `build` 로. 다른 프로젝트에서는 붙여넣기와 같은 규칙 (없는 정의는 보통 노드로 · 없는 토큰은 이름 · 값으로).
- contract 가 다른 저장 블록은 목록에서 빼고 「N 개는 이전 버전에서 저장되어 불러오지 못했습니다」 한 줄. contract 가 19 일에 15 올랐으므로 (본문 Context) 개발 단계에서는 저장 블록이 자주 버려진다 — 결정 5 의 안내에 그 사실을 적는다.
- 데이터 연결: 저장한 선택이 collection 에 묶여 있으면 그 `binding` 은 같은 프로젝트에서만 살아 있다. 다른 프로젝트에 넣으면 붙여넣기 규칙대로 연결이 빠진다 — 알림에 적는다.

## 9. AI 패널 (결정 7)

- 도구 `insert_block({ blockId, parentId? })` — `compileBlock` 을 부른다. 결과는 `create_element` 와 같은 모양 (만든 루트 id).
- 계획 프롬프트의 골격 요약: `LAYOUT_TEMPLATES` 4 대신 등록표 색인에서 「분류 · 구분 · id · 구성 type」 을 뽑는다. 블록이 167 이라 전부 싣지 않는다 — 분류와 구분 이름을 먼저 주고, 모델이 고른 분류의 블록 목록만 다음 호출에 준다 (프롬프트 평가 시간이 지연의 큰 몫이다 — 메모리 `project-ai-assistant-ollama-latency-rootcause`).
- `LAYOUT_TEMPLATES` 와 그 테스트 · i18n 키 (`aiTemplate.*`) 는 대체 뒤 지운다 — 삭제는 실행 때 사용자 확인.

## 10. Phase

### Phase 0 — 조합 대조 · 한 step · 표현 확인 (G0)

- 조합 대조표 (이 문서 §6 을 갱신): 블록 167 마다 — type 이 팔레트에 있는가 · 부모가 그 자식을 받는가 (`assertNestable` 을 실제로 불러 본다) · 복합 원본의 안쪽 자리 이름 · 연결 · 규칙 수단 (§5) · 데이터 preset → 「가능 · 조건부 · 불가 (사유)」.
- 원본별 안쪽 자리 목록: Card · Dialog 류 · Sheet · Popover · Tabs · Accordion · Disclosure · Stepper · Form · ResizablePanelGroup · CardView · Nav · SideNav · Carousel · NavigationMenu · Menubar · Command — slot 이름 · 항목 추가 명령.
- 한 step RED (R3): 「노드 삽입 + collection 생성 + 열 + binding + 규칙 + 변수」 를 한 History 항목으로 실행하고 Undo 1회로 전부 사라지는지.
- 조건부 11 줄의 표현 확인 (F14): trigger 밖 요소의 open 규칙 (`data-table-sheet` · `data-crud`) · 변수 + `showWhen` (`banner-announcement` · `pricing-toggle`) · 컨트롤 값이 차트 범위를 바꾸는 것 (`chart-segment-switch`) · 집계 값 (`data-table-totals`) · 행 쓰기 Do (`data-approval-queue` · `detail-comments`) · Cascader 의 계층 데이터 (`form-cascading`) · Command 원본 (`command-palette`) · 연결 없는 Table 의 작성 행 (`pricing-comparison`). 규칙을 만드는 명령 이름을 적는다.
- 「목록의 선택 → 상세의 key」 표현 · 열 메뉴를 FilterBar 옆으로 옮기는 조합의 문서 동등 (F12).
- `use` 전개의 시제품: `stats-row-4` · `data-dashboard` 둘을 손으로 전개해 이름 공간 · collection 합치기가 §4 단계 0 의 규칙으로 닫히는지.
- 본문 · 이 문서의 인용 줄과 contract 재대조.
- 사용자 결정 1 ~ 8 — 1 · 5 를 먼저 묻는다. 둘 중 하나라도 (b) 면 여기서 멈추고 ADR 을 개정해 다시 리뷰한다 (본문 「사용자 결정」 절). 결정 3 은 (a) 로 확정이다 (2026-12-22) — 묻지 않는다.

### Phase 1 — recipe 형 · 전개 · 컴파일러 · 정적 검사 (G1)

- `blocks/types.ts` · `blocks/expand.ts` (`use` 전개 — 순수) · `blocks/compile.ts` (순수 단계 목록 + `sequence`) · `blocks/registry.ts` (분류 15 · 구분 목록 · 등록 함수 · 색인).
- 빠른 연결의 명령 조립을 공용 함수로 (F5) — 빠른 연결 자신도 그 함수를 쓴다.
- 정적 검사 (§3 의 규칙 10) · 전 recipe 컴파일 테스트 · 손 동작 열 동등 테스트 (대표 4).
- 대표 블록 4 등록: `stats-card` + `stats-row-4` (조립) · `data-table-filter` · `form-stacked` · `banner-announcement` (규칙 — G0 에서 가능으로 나온 경우. 아니면 `form-validation`).
- **pre-push 블록 게이트 단계** (R2): 루트 `package.json` 에 `test:blocks` (블록 정적 검사 · 전 recipe 컴파일 · 손 동작 열 동등 테스트만 실행) 를 두고, `.githooks/pre-push` 에 ADR-305 CSS 경계 단계와 같은 모양의 단계를 더한다 — push 범위의 변경 파일이 `packages/shared/src/catalog/(document/generated|bindings|commands)/` · `apps/builder/src/builder/(blocks|catalogRuntime)/` · `apps/builder/src/builder/panels/components/paletteItems.ts` · DataTable preset 경로에 닿으면 `pnpm test:blocks`, 실패 시 exit 1 (`PERF_RATCHET` 과 무관 — 기본 켬, 테스트 파일만 바뀐 push 도 실행). 경로 목록은 Phase 1 에서 recipe 가 실제로 읽는 모듈로 확정한다. 확인: 원복 RED (원본 slot 이름 변경) 상태에서 hook 직접 실행 (`printf '<ref> <sha> <ref> <sha>' | bash .githooks/pre-push`) 이 exit 1 인지 1회.

### Phase 2 — Blocks 탭 본문 (G2)

- 먼저 들어온 탭 골격 (F8) 위에: `BlockList` 본문 · 색인 · recipe 의 늦은 로드 · 검색 연결 (`usePaletteSearch` 에 블록 색인) · 구분 순서 · 최근 · 즐겨찾기 · 카드 · 삽입 · 알림 · i18n.
- live.

### Phase 3 — 데이터 화면 4 분류 44 (G3)

- 지표 · 차트 카드 · 조회 화면 · 페이지 머리 (G0 가능 블록).
- 분류마다 대표 1 parity · 연결 live · 삽입 비용 대조.

### Phase 4 — 입력 · 안내 5 분류 57 (G4)

- 폼 · 상세 · 설정 · 계정 · 상태 안내 · 대화 상자.

### Phase 5 — 탐색 · 로그인 · 일정 28 (G5)

### Phase 6 — 사이트 3 분류 38 (G6)

- 소개 구획 · 콘텐츠 · 상품. Publish 결과물에서 대표 1 동작 확인.

### Phase 7 — 내 블록 · AI · 311 계약 · 종결 (G7)

- 결정 5 · 7 대로. ADR-311 fixture (등록표 → `assetId` · 읽기 전용 snapshot 컴파일).
- 결정 8 (a) 면 preset 3 과 블록 2 (`settings-api-keys` · `settings-sessions`) · `notification-panel` 의 데이터 연결을 여기서 더한다.
- 종결 live · README · CHANGELOG.

추정 규모: 신규 ≈ 26 파일 (형 · 전개 · 컴파일러 · 등록표 · 분류별 recipe 15 · 탭 본문 · 테스트) + 변경 ≈ 8 (Components 패널 · 빠른 연결 · canvasMenu · AI 도구 · messages 2 · 즐겨찾기 hook · pre-push). Phase 0 이 확정한다.

## 11. 측정 조건 (measurement-validity §1)

| 질문           | 이 ADR 의 답                                                                                                                                                                                                                                                                                          |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1 대상의 출처 | 컴파일 · 검증은 **실제 라이브러리** (`codeCatalogLibrary`) 와 실제 preset 으로 한다. 합성 문서는 삽입 비용 (노드 수) 에만 쓴다 — 22 장 프로젝트                                                                                                                                                       |
| Q2 불리한 경우 | 선택이 복합 원본 안쪽 · 받지 않는 부모 · layout 페이지의 content 슬롯 · 정의 편집 뷰 · Library 잠금 · 같은 preset 의 collection 이 이미 있음 · 이름만 같고 필드가 다른 collection · tablet · mobile 폭 · 조립 블록 안 블록들이 같은 preset 을 가리킴 · 같은 블록을 두 번 넣음 (변수 · 규칙 이름 충돌) |
| Q3 대조군      | 문서 동등 = 같은 동작을 손 명령으로 한 문서 · 조립 블록 = 안쪽 블록을 손으로 차례로 넣은 문서 · 삽입 비용 = 같은 노드를 하나씩 넣은 합 (교대 3 쌍, 카운트 우선 · taskMs 는 방향만)                                                                                                                    |
| Q4 소비 경로   | 「등록됨」 은 등록표에 있는 것이 아니라 Blocks 탭에서 눌러 문서에 들어가는 것까지 — G2 ~ G6 live 가 분류마다 본다. 정적 검사는 등록표의 모든 recipe 를 **전개한 뒤** 돈다 (일부 표본이 아니다)                                                                                                        |
| Q5 oracle      | parity 는 실제 브라우저 `getBoundingClientRect` 대 Canvas 배치 · 문서 동등의 기준은 컴파일러가 아니라 기존 명령 · 연결과 규칙 동작은 Preview 에서 실제로 눌러 본다                                                                                                                                    |

## 12. 레퍼런스 조사

§12.1 ~ §12.3 은 2026-12-03 조사 (접속일 같음), §12.4 는 2026-12-22 조사다. 「(검색 요약)」 은 원문을 열지 못하고 검색 결과로만 본 것이다.

### 12.1 shadcn/ui

- 블록 27 (`registry:block`): sidebar 16 · login 5 · signup 5 · dashboard 1. 분류 정의는 5 (`apps/v4/lib/categories.ts`), dashboard · authentication 은 숨은 분류다. `/blocks/calendar` · `/blocks/otp` 는 404 (calendar-01 ~ 32 는 옛 style 에만 남아 있다).
- chart 블록 70: area 10 · bar 10 · line 10 · pie 11 · radar 14 · radial 6 · tooltip 9 — 전부 Card + ChartContainer.
- dashboard-01 구성: 사이드바 (Header 로고 + NavMain + NavDocuments + NavSecondary + NavUser) · site-header · section-cards (Card ×4, Badge 증감) · chart-area-interactive (AreaChart + 기간 ToggleGroup + Select) · data-table (Tabs + Table + 행 끌기 + Checkbox 선택 + Badge + DropdownMenu ×2 + Select + 페이지 버튼 + Drawer 상세).
- sidebar 의 변형 축: Sidebar prop (`variant` · `collapsible` · `side`) · 메뉴 깊이 표현 (그룹 · Sub · Collapsible · DropdownMenu) · Header · Footer 부품.
- login · signup 의 변형 축: card · 2 단 + 그림 · muted 배경 · card 안 2 단 · email 만 (소셜).
- 배포: registry 항목 → `npx shadcn add <name>` 이 소스를 복사. 2026-12-22 재확인 (§12.4 의 workflow 가 공식 문서 · 공개 JSON Schema · CLI 소스로 대조): 필수 필드는 `name` · `type` 둘 · `type` 은 12 종 enum 이고 블록은 그중 `registry:block` 값 하나 (블록 전용 스키마 없음) · 의존은 `dependencies` (npm) · `devDependencies` · `registryDependencies` (다른 항목의 주소 — 이름 · `@namespace/item` · GitHub · URL · 로컬 경로) 세 갈래 · CLI 가 재귀로 풀어 topological 순서로 설치하고 순환을 막는다 · `categories` 는 enum 없는 문자열 배열 (한 항목이 여러 분류) · `meta` 는 자유 key/value. 문서 예시 `custom-login` 은 `files` 없이 `registryDependencies` 만으로 블록을 선언한다.
- 출처: https://ui.shadcn.com/blocks · https://github.com/shadcn-ui/ui/tree/main/apps/v4/registry/new-york-v4/blocks · https://ui.shadcn.com/docs/registry/registry-item-json · https://ui.shadcn.com/schema/registry-item.json · https://ui.shadcn.com/docs/registry/namespace · https://ui.shadcn.com/docs/registry/examples
- 확인 못 한 것: chart 70 각각의 구성 · calendar 가 빠진 시점.

### 12.2 ReUI

- 블록 687 · 7 그룹 · 79 분류: Application 305 (App Shell 36 · Card 43 · Sheet 24 · Auth 20 · Stats 17 · Settings 16 · Dialog 15 · Empty State 14 · Navbar 13 · Form 12 · List 11 · Kanban 10 · Profile 10 · Schedule 10 · Onboarding 9 · Timeline 9 · Dashboard 8 · Wizard 7 · Event Calendar 6 …) · Data Grid 70 (Advanced 30 · Base 9 · Grouping 7 · Editing 6 · Columns 5 · Drag & Drop 4 · Filtering 4 · Expansion 3 · Virtualization 2) · Charts 54 · Solutions 82 · AI & Agents 22 · eCommerce 87 · Marketing 67.
- 부품별 사용 블록 수: Data Grid 124 · Chart 84 · Filters 60 · Timeline 41 · Stepper 30 · Cascader 28 · Kanban 14 · Event Calendar 7 · Gantt 6.
- Data Grid 의 변형 축: 필터 방식 (툴바 select · Filters 칩 막대 · 열 아래 필터 행 · 규칙 빌더) · 열 제어 · 편집 (칸 · 행 · 범위) · 묶음 · 트리 · 행 펼침 · 끌어 재정렬 · 가상화.
- Stats 의 변형 축: 증감 비교 · 할당량 · 진행 미터 · 분할 막대 · 게이지 · 구성 분해 · 지표 + 근거 목록.
- Solutions = 한 업무 영역의 화면 묶음 (대시보드 → 목록 그리드 → 상세 시트 → 설정).
- 블록 공통 성격: props 없음 · fetch 없음 · handler 미연결 · 데모 데이터는 상수.
- 블록 687 은 전부 유료 (Pro). 무료는 primitive 27 과 컴포넌트 예제다. shadcn registry 호환. 이 ADR 은 분류 · 조합 설명만 읽었고 블록 소스는 보지 않았다 (공개 저장소에 없다).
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

### 12.4 shadcn.io blocks 전체 조사 (2026-12-22)

조사 방법: `/deep-research` workflow (검색 5 방향 · 출처 19 · 주장 90 추출 · 상위 25 를 3 표 반증 검증 — 25 건 전부 3-0 확인 · 반증 0) 로 허브 · Dashboard · Tables · Hero · 가격 · 라이선스 · 공식 registry 문서를 읽고, 이어서 나머지 분류 페이지 53 개를 열어 각 페이지의 자기 설명 (FAQ 문장 · 카드의 구분 표시) 에서 개수 · 2차 구분 · 블록 제목 표본 · 블록의 구성 설명을 뽑았다. 읽은 것은 **공개 분류 페이지의 글** 뿐이다 — 블록 소스 · 설치 명령 · registry JSON 은 유료이고 (인증 없이 HTTP 401) 열지 않았다.

**사이트의 정체**: shadcn.io 는 shadcn/ui 공식 (`ui.shadcn.com`) 과 다른 서드파티 카탈로그다. 6,241 블록 전부가 Pro (유료) — 미리보기만 무료이고 코드 · 한 줄 설치 · MCP 는 구독자에게만 열린다 (원문 「All 6,241 blocks are Pro. Every preview is free to try」). 라이선스 금지 항목에 「Creating a "website builder" project where end users can build their own websites」 가 있다 (license 페이지 · pricing · 블록 FAQ 세 곳이 같은 내용) — 그래서 본문 Hard 「레퍼런스에서 가져오는 것은 분류 이름 · 구분 축 · 구성 어법뿐」 이다. 이 판독은 조항 원문의 직역 수준이고 법률 검토가 아니다.

**정의 세 층** (허브 FAQ 원문): component 「A component is one control (a button, a dialog, a combobox).」 · block 「A block is a whole section or screen of a page, such as a pricing table, a hero or a settings screen」 · template 「a template is a whole site or app made of many of them」 (14 개).

**규모** — 56 분류 · 6,241 블록. 분류 56 개의 개수를 각 페이지에서 읽어 더하면 6,241 로 사이트 표기와 같고, 100 이상인 분류가 55 개라는 허브 FAQ 문장과도 맞는다 (가장 작은 분류는 Search 1). 그러므로 6,241 은 프레임워크 · UI 라이브러리별 구현 (React 의 Base UI · React Aria · Ark UI · Radix UI · UI SDK, Vue · Svelte · Solid · Angular · Web Components) 을 겹쳐 센 수가 아니라 분류별 블록 수의 합이다. 분류는 상위 묶음 없는 평면 목록이고, 아래 묶음은 이 조사가 내용으로 가른 것이다 (사이트의 분류가 아니다).

| 묶음 (이 조사의 구분) | 분류 수 | 블록  | 비중 | 분류 (개수 · 2차 구분 수)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------- | ------- | ----- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 앱 화면               | 29      | 3,140 | 50%  | Dashboard 200 · 21 / Chat 200 · 19 / Billing 167 · 14 / Dialog 150 · 18 / Stats 122 · 14 / Account 100 · 14 / Calendar 100 · 13 / Command Menu 100 · 16 / Comments 100 · 15 / CRUD 100 · 14 / Empty State 100 · 17 / Error 100 · 14 / File Upload 100 · 14 / Form 100 · 13 / Kanban 100 · 15 / Login 100 · 16 / Monitoring 100 · 17 / Notification 100 · 21 / Onboarding 100 · 13 / Profile 100 · 10 / Settings 100 · 17 / Sidebar 100 · 16 / Skeleton 100 · 15 / Stepper 100 · 13 / Success 100 · 19 / Tables 100 · 12 / Timeline 100 · 14 / Todo List 100 · 14 / Search 1 · 1 |
| 사이트 섹션           | 19      | 2,251 | 36%  | Changelog 200 · 14 / Features 170 · 14 / Hero 160 · 15 / About 150 · 14 / Awards 137 · 13 / Team 126 · 14 / Pricing 108 · 13 / Banner 100 · 14 / Blog 100 · 14 / Carousel 100 · 16 / Contact 100 · 11 / CTA 100 · 14 / FAQ 100 · 14 / Footer 100 · 13 / Gallery 100 · 11 / Integration 100 · 12 / Logos 100 · 11 / Navbar 100 · 14 / Testimonials 100 · 13                                                                                                                                                                                                                      |
| 상거래                | 4       | 400   | 6%   | Checkout 100 · 14 / Product Cards 100 · 9 / Reviews 100 · 14 / Storefront 100 · 13                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 특정 영역             | 4       | 450   | 7%   | Map 150 · 24 / AI 100 · 11 / Music 100 · 16 / Web3 100 · 17                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

데이터 조회 계열 — Dashboard 200 + Stats 122 + Tables 100 + CRUD 100 + Monitoring 100 = 622 (10%).

**2차 구분의 축이 분류마다 다르다** (페이지 FAQ 가 「N groups」 「N kinds」 로 적고 격자 위에 그 필터를 둔다). 이 ADR 의 분류와 닿는 것:

| shadcn.io 분류 | 구분 축과 이름 (원문, 확인된 것)                                                                                                                                                                                                                                                                                                                                 | 이 ADR 에서                                                             |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Tables         | 표의 기능 · 동작 12 — sort and search · select and act · edit in place · boxes and switches · controls over the figures · rich cells · totals and comparison · marks in cells · logs and histories · columns and paging · rows that open · windows around a table                                                                                                | 조회 화면의 구분 축 (§6.3) · 칸 안의 것은 Table 열 종류 (§13)           |
| Dashboard      | 업무 주제 21 — users and adoption · compute and capacity · api performance · revenue and billing · overview and activity · access and identity · compliance and audit · storage and backups · network and delivery · pipelines and jobs · code and planning (11 확인). 「Each block is one panel of a dashboard, not a whole app」                               | 주제는 소재 (등록 기준 나) — 패널 단위는 지표 · 차트 카드 분류가 맡는다 |
| CRUD           | 14 — tables and records · writing and publishing · workflows and approvals · keys and endpoints · access and audit · search and organise · scheduling · files and assets · settings and flags (9 확인). 「each a full flow rather than a lone form」                                                                                                             | `data-crud` · `data-approval-queue` · `data-asset-grid`                 |
| Stats          | 14 — area and line · bar and column · distributions · parts of a whole · heatmaps · funnels · hero metric · kpi bands and tiles · sparklines · live · comparisons · goals and progress · leaderboards · tables                                                                                                                                                   | 지표의 구분 축 (§6.1)                                                   |
| Monitoring     | 17 — latency · traffic and errors · page experience · uptime and checks · hosts and containers · databases and storage · ai and models · alerts and on-call · cost and capacity · flags and experiments · audit and access · messages and webhooks (12 확인)                                                                                                     | 주제는 소재 — `stats-status`                                            |
| Form           | 13 kinds — text fields · selects · dates and times · numbers and pickers · checkout and address · dialogs and layouts · layouts · checkboxes and radios · switches and toggles · validation and states · lists and tables · flows and workspaces · fields that react                                                                                             | 폼의 구분 축 (§6.5)                                                     |
| Login          | 16 kinds — centered form · split with a panel · social proof · step by step · SSO and providers · passwordless · codes and approvals · recovery and reset · account choosers · biometrics and keys · risk checks · sign-up and consent (12 확인)                                                                                                                 | 로그인의 구분 축 (§6.11)                                                |
| Settings       | 17 — sign-in and security · team and roles · api and webhooks · domains and delivery · alerts and audit · privacy and consent · backups and exports · notifications · appearance and locale · fields and forms · product controls · billing and commerce · build and deploy · embeds and widgets · apps and assistants · storage and reports · workspace profile | 새 분류 「설정 · 계정」 (§6.7)                                          |
| Account        | 14 — sign-in methods · sessions and devices · profile · verification · connected apps · shared access · organizations · keys and tokens · preferences · notifications · billing · standing and rewards · privacy and consent · your data                                                                                                                         | 같음                                                                    |
| Billing        | 14 — plan and usage · payment and invoices · upgrade and downgrade · upsell and retention · credits and prepaid balance · usage and limits · cards and payment methods · invoices and receipts · team and contacts · tax and verification · checkout and pricing · offers and discounts · referrals and rewards · payouts                                        | 같음 — 「요금과 결제」                                                  |
| Dialog         | 18 — destructive confirms · side sheets · drawers and popovers · payments and plans · account and security · time and scheduling · pickers and search · status and errors · feedback and reports · notes and editing · games and small rituals (11 확인)                                                                                                         | 대화 상자의 구분 축 (§6.9)                                              |
| Empty State    | 17 「by what is empty」 — first run · projects and tasks · calendar and time · files and docs · inbox and chat · activity and updates · orders and money · data and analytics · team and access · apps and integrations · monitoring · developer tools · notes and pages (13 확인)                                                                               | 무엇이 비었나는 소재 — 구조 둘만 (§6.8)                                 |
| Skeleton       | 15 — tables · lists and trees · forms · settings and profiles · cards · articles and posts · calendars and boards · chat and email · notifications and activity · dashboards and stats · shells and navigation · shopping and billing · galleries and players · marketing sections · code and maps                                                               | 다른 분류를 거울처럼 따른다 — 구조 둘 (§6.8)                            |
| Error          | 14 — not found · server and outages · maintenance · network · sign-in and identity · locked and removed · files and data · developer tools · blocked and limited · in-app errors (10 확인)                                                                                                                                                                       | 구조 하나 + 덮어쓰기 셋 (§6.8)                                          |
| Success        | 19 — payments and refunds · plans and limits · account lifecycle · security and access · people and approvals · … (19 전부 확인 — 주제). 「what happened, the details that matter, the next step」                                                                                                                                                               | `success-page` 하나 + 덮어쓰기 (`order-confirmation`)                   |
| Notification   | 21 — toasts · floating cards · bells and panels · unread and counts · sort and find · tables · builds and jobs · incidents and alerts · rewards and progress · requests and tasks · feeds and logs (11 확인)                                                                                                                                                     | `notification-panel` · `banner-announcement` · `alert-banner`           |
| Onboarding     | 13 kinds — welcome and tours · checklists · milestones and recaps · one choice · several choices · profile and account · developer setup · security and privacy · workspace and team · connect and import · look and feel · plans and billing (12 확인)                                                                                                          | `onboarding-checklist` · `progress-steps` · `form-wizard`               |
| Command Menu   | 16 — search everything · pages and docs · inspect data · switchers · visual pickers · actions and keys · edit and insert · look up records · metrics and status · filter and select · switches and access · play and preview · compose and send · capture and keep · run and ship · plan and schedule                                                            | `command-palette` 하나 (조건부)                                         |
| Sidebar        | 16 — variants · icon rails · folds and trees · headers and sections · app content · state and theming · mail and chat · docs and knowledge · commerce and admin · data and ops · projects and planning · media and creative · switchers · rail controls · footers and accounts · rail state                                                                      | 탐색의 옆 탐색 셋 — variants · 접힘은 prop (등록 기준 다)               |
| Navbar         | 14 — link highlights · surface and theme · cells and splits · two rows · mobile and drawers · mega menus · meters and progress · app toolbars · search · accounts and scopes · calls to action · players and clocks · shops and services · page headers                                                                                                          | `nav-mega-menu` · `nav-menubar` 추가 — 강조 · 표면은 모양 (기준 가)     |
| Calendar       | 13 — month, week and year · agendas and timelines · book a person · book a place · projects and phases · content and releases · teams and time off · health and training · home and care · study and goals · events and occasions · money and deadlines · pickers and settings                                                                                   | 일정의 구분 축 (§6.12)                                                  |
| Timeline       | 14 — rails and connectors · layouts and spines · time lenses · horizontal axes · lanes and plans · nested and interactive lists · media and data · developer logs · trust and operations · money and accounts · travel and orders · everyday records · projects and milestones · people and threads                                                              | `schedule-timeline` · `schedule-order-tracking` · `history-timeline`    |
| Hero           | 15 kinds — product windows 16 · backdrops 15 · code and terminal 14 · interactive demos 14 · mobile and media · diagrams and maps · features and tables (7 확인)                                                                                                                                                                                                 | 소개 구획 「첫 화면」 셋 — backdrops 는 모양                            |
| Features       | 14 — card grids · bentos · alternating rows · split with mockup · headline-led · tabs and accordions · carousels and media · metrics and charts · app screens · timelines and steps · documents and objects (11 확인)                                                                                                                                            | `feature-grid` · `feature-alternating` · `feature-tabs`                 |
| Pricing        | 13 kinds — plan cards · plan rows · single plan · comparison tables · charts and figures · proof and guarantees · billing switches · calculators · plan finders · usage and credits · seats and teams · discounts and offers · sales and partners                                                                                                                | `pricing-tiers` · `pricing-comparison` · `pricing-toggle`               |
| Testimonials   | 13 — one big quote · quote grids · walls and lanes · rows and lists · carousels and decks · results and figures · ratings and reviews · chats and posts · logos and faces · filter and search (10 확인)                                                                                                                                                          | 소개 구획 「근거」 셋                                                   |
| Blog           | 14 — card grids · featured story · post lists · audio, video, photos · archives by date · topics and indexes · article parts · story formats · tutorials and series · authors and staff · reader feedback · subscribe and alerts · reading tools · stats and drafts                                                                                              | 새 분류 「콘텐츠」 (§6.14)                                              |
| Storefront     | 13 — product page · facts and care · reviews and proof · browse and search · deals and prices · bundles and sets · stock and availability · bag and saved · checkout steps · pay, tax and shipping · your orders · returns and help · rewards and account                                                                                                        | 상품의 구분 축 (§6.15)                                                  |
| Checkout       | 14 — cart lines · cart screens · upsells and add-ons · codes and rewards · summary and totals · buyer and addresses · shipping and pickup · payment methods · subscriptions and plans · layouts and flows · bookings and tickets · special purchases · trust and errors · after the order                                                                        | 같음                                                                    |

나머지 분류의 구분 (About 14 · Awards 13 · Banner 14 · Carousel 16 · Changelog 14 · Contact 11 · CTA 14 · FAQ 14 · Footer 13 · Gallery 11 · Integration 12 · Logos 11 · Team 14 · Reviews 14 · Product Cards 9 · Profile 10 · Stepper 13 · File Upload 14 · Comments 15 · Todo List 14 · Kanban 15 · Chat 19 · Map 24 · AI 11 · Music 16 · Web3 17) 도 같은 방식으로 읽었고, §6 의 「참고」 열에 쓴 그룹 이름이 거기서 왔다.

**변형이 무엇으로 갈리는가** — 블록 제목 표본 (분류마다 10 ~ 15) 으로 본 변형의 갈래:

- **기능 · 구조** — Bulk Actions Table · Staged Changes Data Table CRUD · Edit User Sheet CRUD · Delete Confirm Hold CRUD · Branching Paths Stepper · Tabbed Inbox Notification. 블록 등록 기준을 통과하는 쪽.
- **소재** — Flight Status Board Table · Restaurant Menu Table · Crypto Portfolio Table · Barista Recipe Brew Timer Profile · Carpenter Wood Explorer Profile · Camera Product Card · BigQuery Slot Usage Monitoring. 같은 구조에 다른 데이터 · 문구 — 등록 기준 (나).
- **모양 · 움직임** — Animated Underline Navbar · Animated Pulse Stepper · Bordered Chips Single Marquee Logos · Multi-row marquees · 3D Prism Carousel Gallery · Hero 「backdrops」. 등록 기준 (가).
- **prop** — Sidebar 「variants」 「icon rails」 「rail state」. 등록 기준 (다).

분류당 100 이라는 수의 큰 몫이 뒤의 셋이다. 정확한 비율은 재지 못했다 (분류마다 표본 10 ~ 15 개만 읽었다).

**블록의 성격** (분류 페이지 FAQ 원문): 「They are the interface only」 (Account · Billing) · 「Nothing is saved anywhere but the open tab」 「no fetch calls and no local storage」 (CRUD) · 「Nothing is measured or fetched」 (Monitoring) · 「nothing is signed in and no session is kept」 (Login) · 「No block calls a model」 (AI). 표본은 파일 머리의 typed 배열이고 사용자가 바꿔 끼운다. 표는 TanStack Table 없이 native table + 자체 state, 차트는 차트 라이브러리 없이 SVG · CSS 라고 사이트가 적는다 (유료 코드라 확인하지 못했다).

**이름** — 블록 이름과 slug 는 서술형이다 (`dashboard-ab-testing` · `tables-bulk-actions` · `hero-animated-counter`). 번호 slug (`hero-51`) 는 검색 색인에 흔적만 남아 있고 지금은 404 다 — id 를 바꾸면 옛 주소가 끊긴다는 사례 (본문 Decision 13).

**탐색** (부분 확인 — 서버가 그린 본문 기준이고 화면을 조작해 보지 않았다): 허브에 분류 고르기 · 검색 · 정렬 (Popular first), 분류 페이지에 2차 구분 필터 · 검색 · 정렬 (popular · name), 블록 페이지에 프레임워크 · UI 라이브러리 고르기와 Installation 탭 (shadcn · Prompt · Manual). MCP 도구 (`get_block` · registry 통계) 로 agent 가 블록을 찾는 길이 따로 있다. 미리보기의 뷰포트 전환 · 코드 보기 · 테마 전환은 확인하지 못했다.

**이 ADR 에 가져온 것** — (1) 세 층 정의 → 본문 Decision 12 (2) 2차 구분 → 분류마다 구분 축 · `group` (3) 변형의 갈래 → 블록 등록 기준 (4) 앱 화면 분류와의 대조 → 새 분류 「설정 · 계정」 「콘텐츠」 와 보강 줄 (5) registry 의 의존 선언 → `use` (6) 라이선스 → Hard 제약 (7) 「interface only」 → 「연결 없는 컨트롤 금지」 가 이 ADR 의 차이라는 확인.

**가져오지 않은 것** — 분류당 100 의 규모 · 여러 분류에 싣기 (`categories` 배열) · 소재별 블록 · 프레임워크 변형 · 인기순 정렬.

- 출처: https://www.shadcn.io/blocks · https://www.shadcn.io/blocks/{about,account,ai,awards,banner,billing,blog,calendar,carousel,changelog,chat,checkout,command-menu,comments,contact,crud,cta,dashboard,dialog,empty-state,error,faq,features,file-upload,footer,form,gallery,hero,integration,kanban,login,logos,map,monitoring,music,navbar,notification,onboarding,pricing,product-cards,profile,reviews,search,settings,sidebar,skeleton,stats,stepper,storefront,success,tables,team,testimonials,timeline,todo-list,web3} (분류 페이지 56 개와 허브를 열었다) · https://www.shadcn.io/pricing · https://www.shadcn.io/license · https://www.shadcn.io/mcp/tools/get-registry-stats
- 확인 못 한 것 · 한계: (1) 모든 수치는 판매자 자신의 FAQ · 카드 문구다 (2026-12-22 조회 — 검색 색인에는 6,120 · 6,167 도 남아 있어 계속 는다). (2) 분류 페이지는 격자의 첫 12 장만 서버가 그려 2차 구분 이름을 전부 읽지 못한 분류가 있다 (Dashboard 21 중 11 · Hero 15 중 7 …) — 「확인」 수를 표에 적었다. (3) 열람은 페이지를 요약 모델로 읽는 도구를 거쳤다 (원문 HTML 직접 대조 아님) — 개수는 합계 대조로, 구분 이름은 FAQ 문장 인용으로 받쳤다. (4) registry JSON · 블록 소스는 보지 않았다. (5) 공식 shadcn/ui · ReUI 와의 규모 비교는 §12.1 · §12.2 의 2026-12-03 값이다 — 이번 조사에서 다시 재지 않았다.

## 13. 범위 밖과 대신 쓰는 것

| 요구                                                       | 이 ADR 에서                    | 대신                                                                                                                                                                                                         |
| ---------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 페이지 틀 (header · side nav · content · 모바일 탐색)      | 범위 밖                        | ADR-304 · 340 의 App frame layout preset                                                                                                                                                                     |
| 페이지 시작 구성 (template)                                | 범위 밖                        | ADR-311 사용자 결정 2 — 등록표는 그때 「layout + 블록 목록」 의 재료가 된다 (shadcn.io 도 template 14 를 블록과 따로 둔다)                                                                                   |
| 연결형 블록 (고치면 다 바뀜)                               | 만들지 않음 (결정 1 (a) 일 때) | 「Create component」                                                                                                                                                                                         |
| 조합에 컴포넌트가 없는 블록                                | 등록하지 않음                  | Kanban 보드 (shadcn.io 100) · 채팅 (200) · 타일 지도 (150) · AI 대화 · 음악 재생기 · 지갑 — 컴포넌트가 생기면 그 ADR 이 블록을 더한다. OTP 입력은 ADR-349 로 생겨 `auth-otp` · `settings-two-factor` 가 됐다 |
| 표본 preset 이 없는 블록                                   | 결정 8 (a) 일 때만             | API 키 표 (`settings-api-keys`) · 로그인 세션 표 (`settings-sessions`) · 알림 목록의 데이터 연결                                                                                                             |
| 표 안 시각화 · 칸 안 컨트롤 (막대 · sparkline · Switch 칸) | 블록이 아니라 Table 기능       | Table 의 열 종류 (ADR-315 계열) — shadcn.io Tables 의 「rich cells」 「marks in cells」 「boxes and switches」                                                                                               |
| 모양만 다른 변형 (흐르는 줄 · 움직이는 밑줄 · 배경)        | 블록이 아님                    | Design 패널 · catalog rule · 디자인 시스템 한 벌 (ADR-345)                                                                                                                                                   |
| 소재만 다른 변형 (업종별 표 · 직업별 프로필)               | 블록이 아님                    | Data source 칸에서 preset · collection 교체. 용도 이름이 따로 필요한 것만 덮어쓰기 블록 (`data-audit-log` · `order-history`)                                                                                 |
| 할 일 목록 (체크 = 행 쓰기)                                | 등록하지 않음                  | `data-table-editable` — 체크 칸은 Table 의 편집 열이다                                                                                                                                                       |
| 외부 registry 블록 가져오기                                | 범위 밖 (대안 E 기각)          | —                                                                                                                                                                                                            |
| 블록 마켓 · 팀 공유 서버                                   | 범위 밖                        | 내 블록의 파일 내보내기 · 가져오기 (결정 5 (a))                                                                                                                                                              |
| 끌어 놓기 삽입                                             | 범위 밖                        | 팔레트와 같이 정한다                                                                                                                                                                                         |
| 블록 카드의 그림 생성                                      | 범위 밖 (결정 4 (a) 일 때)     | ADR-311                                                                                                                                                                                                      |

## 14. 기록

- 2026-12-22 — **개정 (재설계)**. 사용자 요청 「https://www.shadcn.io/blocks 를 전체 조사후 ADR-329를 보완및 재설계」. shadcn.io 56 분류 전체 조사 (§12.4) 와 HEAD `c5e0bbcbcc` 재측정으로: 블록 등록 기준 · 분류별 구분 축 (`group`) · recipe 참조 (`use`) · 규칙 선언 (`rules` · `variables` — `opens` link 삭제) · 목록 13 분류 94 → 15 분류 167 · 번들 제약 삭제 · 레퍼런스 권리 제약 · 대안 E · 낡은 사실 정정 (contract 108 · 팔레트 153 · 인용 줄). 채택 대안과 문서 계약은 그대로. 리뷰 round 3 전.
- 2026-12-03 — 리뷰 round 1 반영: R2 게이트를 pre-push 단계로 (§10 Phase 1) · `columns` link 를 Table 스위치 명령으로 (F12 · §3 · §4 · §5 · §6.3) · `opens` 를 trigger 밖 요소로 좁히고 §6.9 는 trigger 원본으로 (F13) · `catalogCreationProps` 서술 정정 (§3) · `types.ts` 줄 · 번들 기준선 주석 · Phase 0 에 결정 1 · 5 선행.
- 2026-12-03 — 작성 (Proposed). 조사 4건 (shadcn · ReUI · 다른 라이브러리와 빌더 · 코드 실측) 의 결론을 §2 · §12 에 옮겼다. §6 의 94 줄은 팔레트 목록과 레퍼런스 분류에서 설계한 것이고 중첩 · 안쪽 자리 · 연결의 실제 대조는 Phase 0 이다.
