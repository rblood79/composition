# ADR-327 breakdown — Chart 상호작용 표면

> 본문: [327-chart-interaction-surface-selection-state.md](../327-chart-interaction-surface-selection-state.md). 실측 기준 HEAD `eb998fd29` (2026-12-01). 줄 번호는 Phase 0 에서 다시 대조한다 — 다른 세션의 reaviz 작업이 같은 파일을 고치는 중이다.

## 1. 전제 점검 (fork 4 질문)

사용자가 이번 요청으로 직접 지시한 새 ADR 이다 (본문 Status). 기존 ADR 의 분리가 아니라 빈 표면을 채우는 ADR 이고, ADR-315 · 320 의 결정 하나 (검색의 자리) 를 고친다.

1. **base / 응용**: base = ADR-280 (concept → registry) · ADR-312 (역할 · 형태 · 행 정책) · ADR-320 (범위 트리) · ADR-325 (저장소). 이 ADR 은 그 위의 응용이다 — base 의 구조를 바꾸지 않고 Chart 를 올린다.
2. **schema 직교성**: 새 prop 은 Chart 노드의 평탄 prop 뿐이다 (ADR-312 Decision 3 「평탄 key」 와 같은 모양). 변수 · 규칙 · 보기 · 범위 트리의 schema 는 그대로다. 범위 트리에는 조건 id 하나 (`table-search`) 가 들어갈 뿐 모양은 `ViewCondition` 그대로다.
3. **선행 전제 reverse 검증**: 「Chart 는 collection 과 같은 길로 읽는다」 (ADR-194 · 312) 를 그대로 쓴다 — `catalogBoundRows` 한 곳 (`dataBinding.ts:213`). 뒤집히는 전제는 「검색은 Table 의 조각」 (ADR-315) 하나이고 사용자 답 3 이 그 근거다. 「Chart 에는 행마다 반복할 항목 노드가 없다」 (ADR-312) 는 유지한다 — 표식은 노드가 아니라 scene 의 대상이다 (대안 D 기각).
4. **판독 전 확정**: 위 셋은 사용자 답 1 ~ 4 로 확정이다. 판독은 본문 정합만 본다.

## 2. 코드 사실 → 바꿀 자리

| 사실 | 지금                                                                                                             | 바꿀 것                                                                                | Phase |
| ---- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | :---: |
| F6   | `componentInteractionSpecs.ts` 에 Chart 없음                                                                     | `Chart: { concepts: [multiSelection, action, chartSeriesVisibility, chartHighlight] }` |   3   |
| F7   | `boundRowsOf` 의 `"records"` 가지 — `key: String(index)` (`dataBinding.ts:1211-1213`)                            | key = key 열의 값 그대로 — `idKey` → Table 과 같은 기본 순서 (§4.1)                    |   1   |
| F8   | `itemsContext` → `itemsByKeys(collectionId, keys)` (`catalogPreviewInteractions.ts:1342`)                        | owner 가 Chart 면 그 Chart 의 표식 항목 provider                                       |   1   |
| F9   | 숨김 prop 없음 · `highlight` 는 작성값                                                                           | `hiddenSeries` · `defaultHiddenSeries` · `legendToggle` · `highlight` state            |   4   |
| F10  | 기존 7 종류 = `TooltipScene.bands` (범주 띠), family = `ChartScene.targets`                                      | 기존 7 종류도 `targets` 를 낸다. DOM host 둘이 같은 hook 으로 hover · 키보드 · 선택    |   2   |
| F11  | `loadsWhole` 에 Chart 없음 (`catalogPreviewSession.ts:2681`) · 재현됨                                            | Chart 가 읽는 조회의 완료 여부로 판정 (§4.3)                                           |   1   |
| F12  | 검색 = Table 자기 조건 (`tableStateQuery.ts:68-75`)                                                              | 범위에 든 Table 은 범위 트리 root 조건으로 (`filterScopeSession.ts` `assign`)          |   5   |
| F4   | 로컬 `"records"` 읽기가 범위 조건을 건너뜀 (`dataBinding.ts:1211`)                                               | 조건 적용 뒤 돌려준다 — 서버가 적용한 응답은 다시 거르지 않는다 (§4.4)                 |   1   |
| F13  | 범례가 범주인 종류의 시리즈 identity 는 하나 (`layout.ts:65`)                                                    | 숨김 값 = 범례 항목 identity (§5)                                                      |   4   |
| F14  | 대상 생성이 `showTooltip` 에 묶임 (`families/kpi.ts:716` · `category/common.ts:120` · `FamilySceneHost.tsx:536`) | 선택 · 실행이 있으면 대상을 낸다 (§5)                                                  |   2   |
| F15  | 로컬 검색의 일치 방식 · 순위 (`dataBinding.ts:884-892`)                                                          | 범위 검색 조건이 일치 방식을 싣는다 (§4.4)                                             |   5   |
| F16  | 범위 트리를 주소 · 저장소에 통째로 기록 (`filterScopeSession.ts:370-380`)                                        | 검색 조건은 기록 · 복원에서 뺀다 (§4.4)                                                |   5   |
| F17  | 패널 값 고르기의 `!item` 필드 = 원본 schema (`CatalogInteractionsPanel.tsx:136-148`)                             | 항목 필드 함수 하나를 runtime 과 패널이 읽는다 (§4.2)                                  |   3   |

## 3. 선택 단위 · key · 항목 (형태별 — 43 종류)

key 종류는 Chart 종류가 아니라 **형태 + 키 역할이 채워졌는가** 로 정한다 (리뷰 m3). 행 정책 (`CHART_FORMS` — `roles.ts:246`, 2026-12-01 출력) 이 기본이고 이 표가 정본이다. Phase 0 이 fixture (`adr327SelectionUnits.test.ts`) 로 고정한다 — 종류 · 형태를 더하면 표도 고쳐야 통과한다.

key 종류:

- **row** — 표식 = 원본 행 하나. key = 그 행의 key 열 값 (§4.1 — 같은 값의 행은 key 를 같이 쓴다). 항목 = 그 행.
- **group** — 같은 키 역할 값의 행을 합친 표식. key = 키 역할 값의 JSON 배열 (`seriesIdentity()` 와 같은 방식). 항목 = 키 역할 열 + 더한 값.
- **derived** — 계산 표식. key = 표식 id. 항목 = 계산 값. 원본 행은 `ChartTarget.rows`.

| 종류                                                                                  | 형태 · 정책                                                                                 | 선택 단위                                                  | key                                 |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------- |
| bar · line · area · radar · sonar · radialArea · stream · skyline · marimekko         | group: sum [dimension, color]                                                               | 표식 하나 (범주 × 시리즈) — 결정 1                         | group                               |
| 위 종류의 columns 형태                                                                | columns: sum [dimension]                                                                    | 표식 하나 (범주 × 값 열)                                   | group — [범주, 열 이름]             |
| pie · radial                                                                          | sum [dimension, color]                                                                      | 조각 · 고리                                                | group                               |
| scatter · radialScatter · map · waterfall · candlestick · parallel                    | row                                                                                         | 점 · 단계 · 봉 · 선                                        | row                                 |
| beeswarm                                                                              | sample (점 = 행)                                                                            | 점                                                         | row                                 |
| lollipop · segmented · waffle · funnel · bubble · barList · pareto · venn · wordCloud | sum [dimension]                                                                             | 항목                                                       | group                               |
| bullet · dumbbell                                                                     | sum [dimension]                                                                             | 항목 (행 띠)                                               | group                               |
| sparkline                                                                             | sum [dimension] — 범주 있음 / 범주 없음 (묶지 않음 — `roles.ts:322-325`)                    | 점                                                         | 범주 있음 = group · 범주 없음 = row |
| bump · slope                                                                          | sum [dimension, color] · pair [color]                                                       | 선 (항목) — 점이 아니라 선                                 | group — [color]                     |
| heatmap                                                                               | sum [dimension, rowField]                                                                   | 칸                                                         | group                               |
| calendar                                                                              | sum [dimension]                                                                             | 날짜 칸                                                    | group                               |
| histogram                                                                             | sample · binned                                                                             | 구간 막대                                                  | derived (구간 시작 · 끝)            |
| box · ridgeline                                                                       | sample                                                                                      | 상자 · 능선 (범주)                                         | group — [범주]                      |
| treemap · sunburst                                                                    | sum [pathFields]                                                                            | 노드                                                       | group — 경로 값                     |
| sankey · chord                                                                        | sum [sourceField, targetField]                                                              | 노드 + 흐름 (두 종류의 대상)                               | group — [이름] · [출발, 도착]       |
| gauge                                                                                 | sum [dimension] — 범주 있음 (대상 여럿 — `families/kpi.ts`) / 범주 없음 (모든 행이 한 항목) | 범주 있음 = 게이지 하나 · 범주 없음 = 없음 (`onAction` 만) | 범주 있음 = group · 범주 없음 = —   |
| meter                                                                                 | sum []                                                                                      | 없음 — `onAction` 만                                       | —                                   |

규칙:

- 키 역할이 비어 행 정책이 묶지 않는 형태 (`applyChartRowPolicy` 가 입력 그대로 돌려주는 경우) 는 행 하나가 대상 하나다 — key 는 row.
- 대상이 하나뿐인 형태는 선택 대상이 아니다 — `onAction` 의 key 는 빈 문자열, 항목은 그 대상의 합친 행.

- 예산이 만든 「기타」 묶음 (`CHART_OTHERS_COLOR_INDEX`) 과 집계 bucket 은 선택 대상이 아니다 (R4).
- 창 (window) 밖 표식의 key 는 선택에 남는다 — 그리지만 않는다.
- `selectionMode: "none"` 이면 대상은 hover · 키보드만 한다 (지금과 같다).

## 4. 데이터 경로

### 4.1 행 key (Decision 4)

- 새 역할 `idKey` (`CHART_ROLE_DEFS` — `field` · `any` · 가산 아님 · 기본 열 없음, 라벨 「Key」). 이름은 React Spectrum Charts `Chart.idKey` 다.
- key 열을 고르는 순서는 Table 과 같다 (`getItemKey` — `resolveCollectionItems.ts:340-351`): `idKey` 열 → collection 의 key 필드 → `id` · `key` · `value` 열 → `row-N` (행 번호).
- **key = 그 열의 값 그대로.** `"items"` 가지가 중복 값에 붙이는 번호 (`A~1` — `dataBinding.ts:1431`) 를 Chart 는 붙이지 않는다 (수리 검증 h2). 번호는 읽은 행 집합에 따라 달라진다 — Table 이 `needle` 만 남기면 그 행이 `A`, 전체를 읽는 Chart 에서는 `A` 가 `pencil` 이다. 값으로 맞추면 읽은 범위와 무관하다.
- 같은 값의 행은 key 가 같다 — 선택 · `!item` 이 그 값의 행 모두를 가리킨다 (한 행을 임의로 고르지 않는다). 이때 Chart 는 진단 `rows.duplicateKey` (warning) 를 낸다. Table 이 쓴 `A~1` 같은 번호 붙은 key 는 Chart 에서 어느 행과도 맞지 않는다.
- **연동 보장 범위**: 행 단위 연동 (`selectedKeys` 변수 공유) 은 두 컴포넌트의 key 열이 같고 그 값이 유일할 때다. `row-N` 만 key 인 원천은 보장 대상이 아니다. 열 값으로 잇는 길 (`!item.keys.<열>` → 보기 조건) 은 key 열과 무관하게 된다.
- Table 의 key (`fieldMap.value` → collection key 필드 → …, 중복 번호 포함) 는 바꾸지 않는다. 기존 `selectedKeys` 값은 그대로 유효하다 (리뷰 h3).
- Chart 패널 안내 (Phase 6): 같은 collection 을 읽는 Table 과 key 열이 다를 때 · key 열 값이 유일하지 않을 때 · key 열이 없을 때.
- 묶은 보기의 결과 행: key = 묶음 열 값의 JSON.
- 원천이 바뀔 때 `idKey` 도 다른 역할과 같이 맞춘다 (`reconcileChartRoles` — 새 원천에 그 열이 없으면 비운다).
- Chart 모델은 key 를 행과 나란히 든다 (`ChartDataModel` · family 입력). `ChartTarget.rows` (행 번호) 는 그대로 — 뷰 상태 · 범위 선택이 읽는다 (R3).
- `ChartTarget` 에 `selectKey?: string` 을 더한다 — §3 의 key. 없으면 선택 대상이 아니다.

### 4.2 `!item` provider (Decision 5)

- `CatalogPreviewInteractionsOptions` 에 `chartItems?: (recordId, keys) => readonly unknown[] | undefined` 를 더하고, `itemsContext` 가 owner type 이 Chart 면 이것을 먼저 쓴다.
- 구현은 Chart DOM 이 그린 모델에서 읽는다 — 그린 표식의 항목 (row: 원본 행 · group: 합친 행 · derived: 계산 값). 세션이 Chart 모델을 다시 계산하지 않는다.
- `"all"` = 그린 표식 전부의 항목.
- **항목 필드 목록** (리뷰 m4): `chartItemFields(props, sourceColumns)` 하나가 형태에서 계산한다 — row: 원천의 열 전부 · group: 키 역할 열 + 가산 역할 열 · derived: 그 종류의 계산 필드 (histogram `binStart` · `binEnd` · `count`). provider 가 내는 항목의 열과 패널의 값 고르기 목록이 이 함수를 같이 읽는다. `CatalogInteractionsPanel` 의 `ownerItemsOf` 는 owner 가 Chart 면 collection schema 대신 이 목록을 쓴다 (연결 안 한 Chart 는 표본 열).
- 이 함수는 역할 표만 읽는다 (family chunk 를 부르지 않는다) — 패널이 첫 화면에서 읽어도 번들에 계산 코드가 들지 않는다 (HC4).

### 4.3 전체 읽기 (Decision 9)

- 재현 (리뷰 round 1 h2 · round 2 h1, `.agent/runs/adr327-codex-design-r1/` · `-r2/`): 보기 없는 Chart 가 5 행 중 2 행만 받는다. 서버가 도시별 건수를 계산해 한 페이지에 한 도시를 주는 조회도 첫 페이지 (서울 3) 만 받는다 (`served=true` · `complete=false`). total 과 페이지 선언이 없는 endpoint 가 2 행만 주면 `answerComplete=false` 인데 Chart 는 그 2 행의 합 (21) 을 그린다 (전체 34).
- 판정 단위는 collection 이 아니라 **Chart 가 읽는 조회** 다 (ADR-325 의 보기마다 요청). 「서버가 묶기 · 집계를 끝냈는가」 는 조건이 아니다.
- 조회의 상태 셋 (`answerComplete` — `catalogPreviewSession.ts:2468` 과 다음 cursor · 페이지 선언으로 가른다):
  - **끝남** — total 충족, 또는 페이지를 선언한 endpoint 의 마지막 페이지 (다음 cursor 없음). endpoint 가 채우지 않는 collection (자기 행) 도 여기다.
  - **더 읽을 수 있음** — 다음 cursor · 페이지가 있다. 상한까지 다음 페이지를 읽는다 (`loadAll` 의 상한). 상한을 넘으면 사용자 결정 2 (권장 — 거부 + 알림).
  - **끝을 알 수 없음** — total 도 페이지 선언도 없다. 다음 페이지를 요청할 수 없다. 전체로 읽지 않는다 (ADR-325 사용자 결정 2026-11-27): 사용자 결정 2 (권장 — 받은 행을 그리고 진단 `rows.incomplete` 로 「일부만일 수 있음」 을 Builder 패널과 실행 화면에 표시). Table 이 같은 응답에서 하는 처리를 Phase 0 에서 확인해 맞춘다.
- HC5: 후속 페이지 요청은 필요한 요청이다. 중복 (같은 조회 · 같은 cursor 를 두 번) 만 0 으로 센다.

### 4.4 범위 조건 · 검색 (Decision 10)

- **로컬 Chart 에 범위 조건 적용** (리뷰 h1 — 지금 결함): `boundRowsOf` 의 `"records"` 가지가 `slices.where` · `slices.search` 를 `"items"` 가지와 같은 평가 (`viewRowsPassing` · `ViewRowTest`) 로 거른 뒤 돌려준다. 서버가 그 상태를 받아 답한 행 (`query.served.state`) 은 다시 거르지 않는다 — `"items"` 와 같은 규칙. 정렬 조각은 Chart 에 적용하지 않는다 (행 순서는 Chart 의 역할 · 예산이 정한다).

- `CatalogTableController` 가 검색을 쓸 때: Table 이 FilterBar 범위에 들어 있으면 `filterScopeSession.assign` 으로 root 조건 `table-search` (검색 열 — 결정 5) 를 넣고, 아니면 지금처럼 Table 상태에 둔다.
- **일치 방식 · 순위** (리뷰 m1 · 수리 검증 m1): `table-search` 조건은 Table 의 `searchMatch` 를 실행 전용 필드 `match?: "fuzzy"` 로 싣는다. 전달 경로 넷을 같이 고친다 — 지금은 둘째 · 셋째에서 빠진다.
  - 타입: 범위 트리의 검색 조건 = `ViewCondition & { match?: "fuzzy" }` (`filterScope.ts`). 작성 보기의 `ViewCondition` (문서 타입) 은 바꾸지 않는다.
  - 정규화: `conditionOf` (`filterScope.ts:43-86` — `catalogFilterTreeRead` 가 쓴다) 가 id 가 `table-search` 인 조건에서만 `match` 를 남긴다. 다른 조건의 `match` 는 버린다.
  - 평가: 조건을 행 테스트로 옮기는 `test()` (`collections/view/rowTests.ts:32-48`) 가 `match` 를 `ViewRowTest.search` 로 넘긴다 — `dataBinding.ts:884-892` 가 Table 검색에 지금 만드는 것과 같은 값이라 `ndl` 이 `needle` 을 찾는다. 같은 범위의 Chart · 목록도 그 방식으로 거른다.
  - 제외: 서버 요청의 직렬화 (`serializeViewQueries` — 지금의 `searchParam` · contains 정책) 와 주소 · 저장소 (아래) 에는 싣지 않는다.
  - 순위 (fuzzy 점수 정렬) 는 그 Table 의 행 순서에만 쓴다.
  - G5 는 실제 `assign` 을 거친 트리로 Table 검색 조각의 결과와 비교한다 (직접 만든 트리가 아니다).
- **기록 · 복원에서 제외** (리뷰 m2): `filterScopeSession.keep` 이 주소 (`filterAddress.write`) 와 저장소에 쓰는 트리, 그리고 시작할 때 읽는 트리에서 `table-search` 를 뺀다. 「시작 상태와 같은가」 비교 (`atStart`) 도 검색을 빼고 한다. 새 세션은 빈 검색으로 시작한다 — ADR-315 의 계약 그대로.
- Table 은 범위 트리에서 `table-search` 를 읽어 검색 칸에 보여 준다 — 값은 한 곳 (ADR-320 HC3 「트리가 범위의 한 값」).
- `catalogJudgeFilterItems` 가 거부하면 (R5) 범위에 올리지 않고 Table 자기 조건으로 남긴다. 「적용하지 못한 조건」 알림은 기존 것.
- `tableStateQuery.ts` 의 「검색 조건, 그 다음 범위 트리」 순서: 범위에 올린 검색은 트리 안에 있으므로 앞의 조건을 만들지 않는다 (중복 금지).
- 후보 값 보기 (`evaluate.ts:563-575`) 는 `VIEW_SEARCH_CONDITION` 을 지금처럼 남긴다.
- 범위에 들지 않은 Table 의 검색도 지금처럼 기억하지 않는다 (`REMEMBERED_SLICES` — `tableState.ts:123`).

## 5. scene · 칠

- `ChartProps` 에 더하는 것: `selectionMode` · `defaultSelectedKeys` · `disallowEmptySelection` · `defaultHiddenSeries` · `legendToggle`. 실행 값 `selectedKeys` · `hiddenSeries` 는 scene 계산의 **입력 인자** 로 준다 (prop 과 같은 모양 — DOM 은 실행 값, Canvas 는 기본값).
- 선택: 선택이 비어 있지 않으면 선택 밖 표식의 색 자리를 neutral 로 (`highlightGrid.ts` 의 `dimmed` · `seriesIndex −1` 과 같은 자리 — 결정 3). 작성한 `highlight` 와 겹치면 선택이 이긴다.
- 숨김 (리뷰 h4): 값은 범례 항목의 identity 다. 범례가 시리즈를 나열하면 `seriesIdentity()`, 범주를 나열하면 (`legendColorsByCategory` — pie · 시리즈 하나인 radial · 범주색 bar, family 의 범주 범례) `["category", 범주 값]` 의 JSON. 시리즈 identity 는 그 시리즈를, 범주 identity 는 그 범주를 격자에서 뺀 뒤 layout 을 푼다 (축 범위 · 비율이 남은 것에 맞는다). 범례 항목은 남기고 흐리게 그린다. 연속 색 범례 (heatmap 등) 는 토글 대상이 아니다. 종류별 범례 종류는 §3 fixture 가 같이 고정한다.
- 재계산 범위 (HC3): 선택은 layout 뒤 단계 — 축 · 눈금 · 표식 자리는 다시 풀지 않고 색 자리만 바꾼다. 숨김은 layout 부터 다시 푼다 (드문 조작).
- family 종류는 family 모듈이 `selected` 집합을 받아 같은 규칙으로 칠한다 (`families/types.ts` 입력에 추가).
- **대상 생성 조건** (리뷰 h5): scene 입력에 `interactive: boolean` 을 더한다 — DOM host 가 `selectionMode ≠ "none"` 이거나 `onAction` handler 가 있으면 `true` 로 준다 (Canvas 는 주지 않는다 — 대상을 읽지 않는다). `targets` 를 내는 조건은 `showTooltip || interactive || 범위 선택 || 동기화 || focus 표식` 이다 (`families/kpi.ts:716` · `category/common.ts:120` 과 나머지 family 의 같은 줄). host 는 대상이 있으면 키 · 포인터 요소를 만들고, 툴팁 상자는 `showTooltip` 으로 따로 가른다.

## 6. D1 예외 목록 (초안 — 구현 Phase 3 끝에 `ssot-hierarchy.md` 에 확정)

Chart 의 그림 영역 요소 하나 (family host 의 `div[data-chart-targets]` · 기존 7 종류의 host) 만 직접 다룬다.

1. **속성**: `tabIndex="0"` (이미 있음) · `aria-label` (이미 있음) · 선택이 켜진 Chart 에서 `role="listbox"` · `aria-multiselectable` (`multiple` 일 때) · `aria-activedescendant` (가리킨 대상의 option id). 가리킨 대상과 고른 대상만 화면 낭독 전용 `role="option"` 요소로 낸다 (`aria-selected` · 이름 = 툴팁 제목 + 줄). 결정 4 가 「알림 영역만」 이면 이 줄은 `role="status"` 하나로 줄어든다.
2. **키** (그림 영역에 focus 가 있을 때): 방향키 (대상 이동 — 이미 있음) · Enter (`onAction`) · Space (선택 토글) · Esc (선택 지우기 — `disallowEmptySelection` 이면 무시). 범위 선택 (brush) 이 켜져 있고 범위가 잡혀 있으면 Enter · Esc 는 범위가 먼저 받는다 (지금 순서 — `FamilySceneHost.tsx:559-570`). Shift + 방향키는 범위 선택의 것.
3. **포인터**: 클릭 (누른 대상 선택 · `single` 은 바꿈, `multiple` 은 토글) · 더블클릭 또는 `selectionMode: "none"` 의 클릭 (`onAction`). 범위 선택의 끌기 (4 px 넘게 움직임) 와 구분한다 — 움직이지 않은 pointerup 만 클릭이다. 범위가 잡혀 있는 동안의 클릭은 범위를 지운다 (지금 동작).
4. **범례**: 토글이 켜지면 범례 항목은 RAC `ToggleButton` 으로 그린다 — 직접 다루는 속성 없음 (예외 아님).

그대로 두는 것: 툴팁 (`role="status"`), brush · zoom 의 키 · 포인터, 「Show all」 Button, 창 Slider. 표식마다 DOM 요소를 만들지 않는다.

대조 게이트: `adr327D1List.static.test.ts` — host 두 파일의 `role` · `aria-*` · `onKeyDown` 키 · 포인터 handler 가 이 목록과 같다.

## 7. Phase

### Phase 0 — 재현 · 단위 표 · 시제품 (G0)

- F1 ~ F17 줄 번호 재대조 (reaviz 작업 커밋 뒤).
- live: 「Table 행 선택 → 변수 → Chart 의 보기 조건」 을 지금 어휘로 만들어 실행 (F2 · F3 의 조합 확인).
- F11 은 리뷰 round 1 에서 재현됐다 (§4.3) — 그 프로브를 저장소 테스트로 옮긴다.
- §3 표 fixture — 43 종류 전부 (형태마다).
- 시제품 R1: 기존 7 종류 한 종류 (bar) 에서 `targets` 를 내고 Recharts hover 를 끈 채 hover · 방향키 · 툴팁이 지금과 같은지.
- 시제품 R5: 묶은 보기를 읽는 Chart 와 Table 을 한 범위에 두고 검색 조건을 `assign` — 판정 결과 확인.
- 리뷰 round 1 의 프로브 4 (`.agent/runs/adr327-codex-design-r1/` — h1 · h2 · 검색 · key) 를 저장소 테스트로 옮긴다. 지금은 실패 상태를 기대값으로 둔 것이라, Phase 1 · 5 가 기대값을 뒤집는다.
- 코드 뷰 (ADR-285) · 패널이 새 prop · handler 를 받는 자리 조사.
- 사용자 결정 1.

### Phase 1 — 데이터 (G1)

| 파일                                                                           | 변경                                                        |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| `packages/shared/src/catalog/runtime/dataBinding.ts`                           | `"records"` key (`idKey` → collection key) · 범위 조건 적용 |
| `packages/rendering/src/chart/types.ts` · `model.ts` · `families/rowPolicy.ts` | 행 key 전달 · `ChartTarget.selectKey`                       |
| `packages/shared/src/catalog/runtime/catalogPreviewInteractions.ts`            | `chartItems` provider                                       |
| `packages/shared/src/catalog/runtime/catalogPreviewSession.ts`                 | Chart 가 읽는 조회의 완료 판정 · 후속 페이지 읽기           |
| `packages/rendering/src/chart/roles.ts`                                        | 역할 `idKey` · `chartItemFields`                            |

- 회귀: 행 key 원복 RED · 뷰 상태 (창 · 확대) 테스트 그대로. HC1 은 같은 유효 행 입력으로 잰다 — 기존 Chart fixture 에 같은 행을 직접 주고 snapshot 차이 0.
- 유효 행이 바뀌는 두 수리 (수리 검증 m2) 는 수리된 결과가 기대값이다 — 범위 조건: 같은 범위의 Table 이 보이는 행과 Chart 가 받는 행이 같다 (프로브: 6 → 1, Bar 표식 6 → 1). 조회 상태: cursor 있는 집계 조회는 모든 페이지의 행, 끝을 알 수 없는 응답은 진단. oracle 은 Table 의 행 · 원본 전체 행의 합 (Chart 자신의 출력이 아니다).
- 사용자 결정 2.

### Phase 2 — scene · 대상 통일 · 칠 (G2)

| 파일                                                                                                      | 변경                                     |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `packages/rendering/src/chart/computeChartScene.ts` · `highlightGrid.ts` · `tooltip.ts`                   | 기존 7 종류 `targets` · 선택 · 숨김 입력 |
| `packages/rendering/src/chart/families/**`                                                                | `selected` 입력                          |
| `packages/shared/src/components/chart/RechartsChart.tsx` · `FamilySceneHost.tsx` · `chartInteraction.tsx` | 공용 대상 hook                           |
| `apps/builder/src/builder/catalogRuntime/**` (Chart Canvas 경로)                                          | 기본값 전달                              |

- parity: 선택 기본값 · 숨김 기본값 fixture (HC2). HC3 측정.
- 사용자 결정 3.

### Phase 3 — 규칙 runtime · 키보드 · D1 (G3)

| 파일                                                                                | 변경                                                  |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `packages/shared/src/interactions/componentInteractionSpecs.ts`                     | Chart spec · `RacPropsOf.Chart = ChartSelectionProps` |
| `packages/shared/src/components/Chart.components.tsx`                               | 선택 prop · handler 전달                              |
| host 두 파일                                                                        | 클릭 · Enter · Space · Esc · ARIA (§6)                |
| `packages/shared/src/catalog/bindings/Chart.binding.ts`                             | `selectionMode` · `disallowEmptySelection` 칸         |
| `apps/builder/src/builder/panels/interactions/catalog/CatalogInteractionsPanel.tsx` | 값 고르기의 `!item` 필드 = `chartItemFields`          |
| `packages/shared/src/catalog/document/types.ts`                                     | `LIBRARY_CONTRACT_VERSION` +1                         |
| `.claude/rules/ssot-hierarchy.md`                                                   | D1 예외 목록                                          |

- live: Chart 선택 → 변수 → Table 거르기, Table 선택 → 변수 → Chart 선택 (row 종류 — key 열이 같은 경우와 Table 이 `fieldMap.value` 로 다른 열을 쓰는 경우 + `idKey` 맞춤 · key 열 값이 중복인 collection 에서 같은 값의 행이 같이 선택되고 진단이 나오는 것), `onAction` → 페이지 이동, 툴팁을 끈 Chart 의 클릭 · Enter, 패널 값 고르기에서 histogram 의 `count` 를 골라 규칙 실행.
- 대상이 하나뿐인 형태의 `onAction`: key 는 빈 문자열이고 지금 `keysOf("")` 는 빈 배열을 준다 — provider 가 그 대상의 합친 행을 돌려주는지 확인한다 (수리 검증 대조 메모).
- 사용자 결정 4 + VoiceOver 청취 확인.

### Phase 4 — 시리즈 숨김 · 강조 state (G4)

- `concepts/chart.ts` — `chartSeriesVisibility` (state `hiddenSeries` · `strings`, Do 숨기기 · 보이기 · 모두 보이기) · `chartHighlight` (state `highlight` · `strings`, Do 강조 · 지우기).
- 범례 항목 = RAC `ToggleButton` (`legendToggle`). Canvas 는 숨긴 항목을 흐리게 그린다.
- 패널: 「Legend toggle」 스위치 · 숨김 기본값 (시리즈 목록 — `ChartDataMappingControls` 옆).

### Phase 5 — 범위 검색 (G5)

| 파일                                                                           | 변경                                  |
| ------------------------------------------------------------------------------ | ------------------------------------- |
| `packages/shared/src/catalog/runtime/catalogTableController.ts`                | 검색 쓰기 — 범위 / 자기 상태 분기     |
| `packages/shared/src/catalog/runtime/filterScopeSession.ts` · `filterScope.ts` | `table-search` root 조건              |
| `packages/shared/src/catalog/runtime/tableStateQuery.ts`                       | 범위에 올린 검색은 다시 붙이지 않는다 |
| `docs/adr/completed/315-*.md` · `320-*.md`                                     | 개정 표시 (이 ADR 링크)               |

- live: 범위에 든 Table 검색 → Chart · 다른 목록이 같이 좁혀진다. 범위 밖 Table 은 지금과 같다. 거부 경로 (R5).
- HC5: 검색 한 번에 같은 조회를 두 번 보내지 않는다. fuzzy 일치 유지 · 새 세션에서 검색어 미복원 (주소 · 저장소) 확인.
- 사용자 결정 5.

### Phase 6 — 패널 · 코드 뷰 · 문서 · 종결 (G6)

- Interactions 패널의 When · Do 문구 (i18n en · ko).
- 코드 뷰: 새 prop · handler 가 Chart 속성으로 나오는지.
- 번들 (HC4) · CHANGELOG · README · 규칙 문서 (`catalog-subparts.md` 해당 없음 확인).
- live 종결: 대시보드 페이지 하나 + 그렇지 않은 페이지 하나 (목록 상세) 에서 양방향. 결정 6.

## 8. 측정 조건 (measurement-validity §1)

| 항목        | 조건                                                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 대상 출처   | HC3 의 표식 1,000 개 scatter 는 합성 행이다 — 규모 전용 (프레임 비용). 분포 지표로 쓰지 않는다                                             |
| 불리한 경우 | 선택이 layout 을 건드리는 조작을 같이 잰다 — 숨김 토글 (layout 재계산) · 창을 옮긴 뒤 선택 · 다중 선택 100 개                              |
| 대조군      | HC1 · HC3 는 변경 전 arm (같은 문서 · 같은 조작의 hover 프레임) 과 교대 3 쌍                                                               |
| 소비 경로   | When · Do 는 registry 등록이 아니라 Preview 에서 규칙이 실제 실행되는 것으로 판정 (G3 live)                                                |
| oracle      | 선택 칠의 대칭은 Canvas ↔ DOM 좌표 대조 (기존 parity). 행 key 는 Table 이 같은 collection 에 내는 key 와 대조 (Chart 자신의 출력이 아니다) |
| 기록할 조건 | 브라우저 · DPR · CPU throttle (사용자 Chrome 4× 병기) · production build 여부                                                              |

## 9. 범위 밖 (이 ADR 이 하지 않는 것)

- 데이터 모양 변경 (reaviz `{ key, data }`) — 행 + 역할 그대로다. key 열만 `idKey` 역할로 받는다.
- `ChartPopover` (표식 선택 시 뜨는 popover) — 선택 → 변수 → Popover 를 규칙으로 만든다.
- brush 범위를 변수로 내보내기 — 범위 선택은 실행 상태로 남는다 (ADR-306 Phase 6).
- Chart 안 집계 종류 추가 (count · 평균) — 보기 (ADR-284) 의 것.
