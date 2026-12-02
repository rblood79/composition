# ADR-327 breakdown — Chart 상호작용 표면

> 본문: [327-chart-interaction-surface-selection-state.md](../327-chart-interaction-surface-selection-state.md). 실측 기준 HEAD `eb998fd29` (2026-12-01), Phase 0 재대조 HEAD `2f8b1a068` (2026-12-02 — reaviz D7 뒤, §2 의 줄 번호는 이 기준).

## 1. 전제 점검 (fork 4 질문)

사용자가 이번 요청으로 직접 지시한 새 ADR 이다 (본문 Status). 기존 ADR 의 분리가 아니라 빈 표면을 채우는 ADR 이고, ADR-315 · 320 의 결정 하나 (검색의 자리) 를 고친다.

1. **base / 응용**: base = ADR-280 (concept → registry) · ADR-312 (역할 · 형태 · 행 정책) · ADR-320 (범위 트리) · ADR-325 (저장소). 이 ADR 은 그 위의 응용이다 — base 의 구조를 바꾸지 않고 Chart 를 올린다.
2. **schema 직교성**: 새 prop 은 Chart 노드의 평탄 prop 뿐이다 (ADR-312 Decision 3 「평탄 key」 와 같은 모양). 변수 · 규칙 · 보기 · 범위 트리의 schema 는 그대로다. 범위 트리에는 조건 id 하나 (`table-search`) 가 들어갈 뿐 모양은 `ViewCondition` 그대로다.
3. **선행 전제 reverse 검증**: 「Chart 는 collection 과 같은 길로 읽는다」 (ADR-194 · 312) 를 그대로 쓴다 — `catalogBoundRows` 한 곳 (`dataBinding.ts:213`). 뒤집히는 전제는 「검색은 Table 의 조각」 (ADR-315) 하나이고 사용자 답 3 이 그 근거다. 「Chart 에는 행마다 반복할 항목 노드가 없다」 (ADR-312) 는 유지한다 — 표식은 노드가 아니라 scene 의 대상이다 (대안 D 기각).
4. **판독 전 확정**: 위 셋은 사용자 답 1 ~ 4 로 확정이다. 판독은 본문 정합만 본다.

## 2. 코드 사실 → 바꿀 자리

| 사실 | 지금                                                                                                                                                                                                                                                              | 바꿀 것                                                                                | Phase |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | :---: |
| F6   | `componentInteractionSpecs.ts` 에 Chart 없음                                                                                                                                                                                                                      | `Chart: { concepts: [multiSelection, action, chartSeriesVisibility, chartHighlight] }` |   3   |
| F7   | `boundRowsOf` 의 `"records"` 가지 — `key: String(index)` (`dataBinding.ts:1213`) · 중복 번호 `"items"` 가지 `1432`                                                                                                                                                | key = key 열의 값 그대로 — `idKey` → Table 과 같은 기본 순서 (§4.1)                    |   1   |
| F8   | `itemsContext` → `itemsByKeys(collectionId, keys)` (`catalogPreviewInteractions.ts:1342`)                                                                                                                                                                         | owner 가 Chart 면 그 Chart 의 표식 항목 provider                                       |   1   |
| F9   | 숨김 prop 없음 · `highlight` 는 작성값                                                                                                                                                                                                                            | `hiddenSeries` · `defaultHiddenSeries` · `legendToggle` · `highlight` state            |   4   |
| F10  | 기존 7 종류 = Recharts `Tooltip` · `accessibilityLayer` (`RechartsChart.tsx:1238` · `1468`) — scene 의 띠는 `TooltipScene.bands` (`types.ts:1299`), family = `ChartScene.targets` (`types.ts:1343`)                                                               | 기존 7 종류도 `targets` 를 낸다. DOM host 둘이 같은 hook 으로 hover · 키보드 · 선택    |   2   |
| F11  | `loadsWhole` 에 Chart 없음 (`catalogPreviewSession.ts:2681`) · 재현됨                                                                                                                                                                                             | Chart 가 읽는 조회의 완료 여부로 판정 (§4.3)                                           |   1   |
| F12  | 검색 = Table 자기 조건 (`tableStateQuery.ts:68-75`)                                                                                                                                                                                                               | 범위에 든 Table 은 범위 트리 root 조건으로 (`filterScopeSession.ts` `assign`)          |   5   |
| F4   | 로컬 `"records"` 읽기가 범위 조건을 건너뜀 (`dataBinding.ts:1211`)                                                                                                                                                                                                | 조건 적용 뒤 돌려준다 — 서버가 적용한 응답은 다시 거르지 않는다 (§4.4)                 |   1   |
| F13  | 범례가 범주인 종류의 시리즈 identity 는 하나 (`layout.ts:65`)                                                                                                                                                                                                     | 숨김 값 = 범례 항목 identity (§5)                                                      |   4   |
| F14  | 대상 생성이 `showTooltip` 에 묶임 (`families/kpi.ts:716` · `1013` · `1358` · `category/common.ts:120` · `FamilySceneHost.tsx:537`)                                                                                                                                | 선택 · 실행이 있으면 대상을 낸다 (§5)                                                  |   2   |
| F15  | 로컬 검색의 일치 방식 · 순위 (`dataBinding.ts:884-892`)                                                                                                                                                                                                           | 범위 검색 조건이 일치 방식을 싣는다 (§4.4)                                             |   5   |
| F16  | 범위 트리를 주소 · 저장소에 통째로 기록 (`filterScopeSession.ts:370-380`)                                                                                                                                                                                         | 검색 조건은 기록 · 복원에서 뺀다 (§4.4)                                                |   5   |
| F17  | 패널 값 고르기의 `!item` 필드 = 원본 schema (`CatalogInteractionsPanel.tsx:136-148`)                                                                                                                                                                              | 항목 필드 함수 하나를 runtime 과 패널이 읽는다 (§4.2)                                  |   3   |
| F18  | (Phase 0 발견) 다중 시리즈 family 의 `targets` 도 범주 열 단위 (`category/lines.ts:515` stream `col-k` · `category/sonar.ts:144`) · bar scene 의 rect 는 시리즈 팔레트 번호 (`seriesIndex` — modulo) 만 들고 범주 · 시리즈 identity 가 없다 (`types.ts:983-1006`) | 대상 = 띠, 선택 = 띠 안 표식 부분 (§3.1) · mark identity (Phase 2)                     |   2   |

## 3. 선택 단위 · key · 항목 (형태별 — 43 종류)

key 종류는 Chart 종류가 아니라 **형태 + 키 역할이 채워졌는가** 로 정한다 (리뷰 m3). 행 정책 (`CHART_FORMS` — `roles.ts:251`) 이 기본이고 이 표가 정본이다 — 44 종류 (2026-12-02 재대조, D6 `radialColumn` 포함). Phase 0 fixture (`packages/rendering/src/chart/__tests__/adr327SelectionUnits.test.ts`) 가 같은 표를 코드로 들고 종류 · 형태 · 정책이 `CHART_FORMS` 와 같은지 본다 — 종류 · 형태를 더하면 표도 고쳐야 통과한다.

key 종류:

- **row** — 표식 = 원본 행 하나. key = 그 행의 key 열 값 (§4.1 — 같은 값의 행은 key 를 같이 쓴다). 항목 = 그 행.
- **group** — 같은 키 역할 값의 행을 합친 표식. key = 키 역할 값의 JSON 배열 (`seriesIdentity()` 와 같은 방식). 항목 = 키 역할 열 + 더한 값.
- **derived** — 계산 표식. key = 표식 id. 항목 = 계산 값. 원본 행은 `ChartTarget.rows`.

| 종류                                                                                         | 형태 · 정책                                                                                 | 선택 단위                                                  | key                                                                                                    |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| bar · line · area · radar · sonar · radialArea · radialColumn · stream · skyline · marimekko | group: sum [dimension, color]                                                               | 표식 하나 (범주 × 시리즈) — 결정 1 (확정 2026-12-02)       | group                                                                                                  |
| 위 종류의 columns 형태                                                                       | columns: sum [dimension]                                                                    | 표식 하나 (범주 × 값 열)                                   | group — [범주, 열 이름]                                                                                |
| pie · radial                                                                                 | sum [dimension, color]                                                                      | 조각 · 고리                                                | group                                                                                                  |
| scatter · radialScatter · map · waterfall · candlestick · parallel                           | row                                                                                         | 점 · 단계 · 봉 · 선                                        | row                                                                                                    |
| scatter 의 columns 형태                                                                      | row (행 × 값 열)                                                                            | 점                                                         | row — [행 key, 열 이름]                                                                                |
| beeswarm                                                                                     | sample (점 = 행)                                                                            | 점                                                         | row                                                                                                    |
| lollipop · segmented · waffle · funnel · bubble · barList · pareto · venn · wordCloud        | sum [dimension]                                                                             | 항목                                                       | group                                                                                                  |
| bullet · dumbbell                                                                            | sum [dimension]                                                                             | 항목 (행 띠)                                               | group                                                                                                  |
| sparkline                                                                                    | sum [dimension] — 범주 있음 / 범주 없음 (묶지 않음 — `roles.ts:322-325`)                    | 점                                                         | 범주 있음 = group · 범주 없음 = row                                                                    |
| bump · slope                                                                                 | sum [dimension, color] · pair [color]                                                       | 선 (항목) — 점이 아니라 선                                 | group — [color]                                                                                        |
| heatmap                                                                                      | sum [dimension, rowField]                                                                   | 칸                                                         | group                                                                                                  |
| calendar                                                                                     | sum [dimension]                                                                             | 날짜 칸                                                    | group                                                                                                  |
| histogram                                                                                    | sample (값 = 표본) · binned (summed [binStart, binEnd, color])                              | 구간 막대                                                  | sample = derived · binned = group                                                                      |
| box · ridgeline                                                                              | sample                                                                                      | 상자 · 능선 (범주)                                         | group — [범주]                                                                                         |
| treemap · sunburst                                                                           | sum [pathFields]                                                                            | 노드                                                       | group — 경로 값                                                                                        |
| sankey · chord                                                                               | sum [sourceField, targetField]                                                              | 노드 + 흐름 (두 종류의 대상)                               | 노드 = [노드 이름] (출발 · 도착 어느 열이든 — 도착으로만 나오는 노드 포함) · 흐름 = group [출발, 도착] |
| gauge                                                                                        | sum [dimension] — 범주 있음 (대상 여럿 — `families/kpi.ts`) / 범주 없음 (모든 행이 한 항목) | 범주 있음 = 게이지 하나 · 범주 없음 = 없음 (`onAction` 만) | 범주 있음 = group · 범주 없음 = —                                                                      |
| meter                                                                                        | sum []                                                                                      | 없음 — `onAction` 만                                       | —                                                                                                      |

규칙:

- 키 역할이 비어 행 정책이 묶지 않는 형태 (`applyChartRowPolicy` 가 입력 그대로 돌려주는 경우) 는 행 하나가 대상 하나다 — key 는 row. 이 경우는 스스로 합치지 않는 (`grouped` 아닌) `sum` 형태에서 선택 키 역할이 빌 때뿐이다 (sparkline · gauge — `families/rowPolicy.ts` 가 키 하나라도 비면 그대로 돌려준다). 스스로 합치는 형태 (시리즈 격자 · histogram binned) 는 빈 시리즈도 한 값으로 묶는다 — 단위가 그대로다 (fixture 의 손계산 행 3 이 고정).
- 대상이 하나뿐인 형태는 선택 대상이 아니다 — `onAction` 의 key 는 빈 문자열, 항목은 그 대상의 합친 행.

- 예산이 만든 「기타」 묶음 (`CHART_OTHERS_COLOR_INDEX`) 과 집계 bucket 은 선택 대상이 아니다 (R4).
- 창 (window) 밖 표식의 key 는 선택에 남는다 — 그리지만 않는다.
- `selectionMode: "none"` 이면 대상은 hover · 키보드만 한다 (지금과 같다).
- **노드 · 가지 key (Phase 2 확정 2026-12-02)**: sankey 노드 · chord 마디 = `[노드 이름]` 의 JSON, treemap · sunburst 의 노드 (잎 · 가지) = 그 노드의 트리 경로 이름 배열의 JSON — 빈 경로 단계는 트리가 빼므로 key 에도 없다. 부모의 자식이 하나여도 부모 key 가 더 짧아 둘이 갈린다. 흐름 key 는 그대로 (group [출발, 도착]).
- **노드 · 가지의 항목**: 그 대상이 든 원본 행 (`ChartTarget.rows` — 노드 = 닿는 흐름의 행, 가지 = 잎들의 행) 을 합친 항목 하나 — 키 역할 열은 그 행들에서 값이 모두 같은 것만, 가산 열은 합. 필드는 `chartItemFields` 의 부분집합이라 패널 목록은 그대로다. `!item("all")` 은 지금처럼 그린 표식 (흐름 · 잎) 만 — 노드 · 가지는 key 로 고를 때만 (두 번 세지 않는다).
- **skyline 앞줄** (`frontFields`) 블록은 같은 범주의 다른 값 열이라 선택 단위가 아니다 — 부분은 뒷줄 계열 블록 (범주 × 시리즈) 이다.

### 3.1 대상과 선택 단위 (Phase 0 R1 — F18)

R1 시제품 (2026-12-02) 의 발견: 다중 시리즈 종류의 hover · 키보드 대상은 family 에서도 **범주 띠** 다 (stream `col-k` · sonar 의 칸 — 툴팁이 그 범주의 시리즈를 모두 나열). bar 의 scene 도 띠 (`tooltip.bands` — 범주 · 띠 rect · 시리즈별 entries) 와 그 안 rect mark 를 낸다. 결정 1 (표식 하나) 을 「대상 = 표식」 으로 옮기면 지금 툴팁 · 방향키가 바뀐다 (HC1 위반). 그래서:

- **대상 (`ChartTarget`) = 그 종류의 지금 hover 단위 그대로** — 히트 모양도 지금 scene 의 것 (`tooltip.ts`):
  - bar · line · area = 직교 범주 띠 (`buildBandTooltip` — 히트 rect, entries = 그 범주의 시리즈 전부).
  - radar = 범주 하나의 **각도 부채꼴** (`buildPolarBandTooltip` — rect 없음 · `arc` 로 히트, entries = 시리즈 전부). 직사각 띠가 아니다.
  - radial = **고리 하나** (`buildRingTooltip` — 반지름 `ring` 으로 히트, 누적이면 고리 안에 시리즈가 각도로 쌓인다).
  - pie = 조각 (각도 `arc`).
  - scatter = 점 하나 = 행 하나 (Recharts `ScatterChart` 의 점 툴팁 — ADR-217).
  - 방향키는 대상 사이를 옮긴다 (지금과 같다). Phase 2 의 G2 는 종류마다 이 단위 · 히트 모양이 그대로인지 본다.
- **선택 단위 = 대상 안의 표식 부분.** 시리즈가 둘 이상인 대상 — bar · line · area 의 띠, radar 의 부채꼴, 다중 시리즈 radial 의 고리, family 의 stream · sonar 열 · bump 의 시점 열 (Phase 1 실측) — 은 `parts` (표식마다 `selectKey` · 히트 모양: 막대 rect · 선 · 면의 점 · radar 꼭짓점 · radial 고리 안 시리즈 호) 를 든다. 포인터 클릭은 누른 자리의 부분을 고르고 (대상 안이지만 표식 밖이면 아무것도 고르지 않는다), 키보드는 대상 안에서 부분을 옮긴다 (§6 초안). 시리즈 하나인 대상 · pie 조각 · scatter 의 점 (row) 은 대상 = 부분 하나라 차이가 없다.
- **툴팁은 대상 단위 그대로**, 가리킨 · 고른 부분의 줄만 강조한다 — `selectionMode: "none"` 이면 지금과 같다 (HC1).
- mark 의 identity (범주 · 시리즈) 는 지금 scene 에 없다 — rect 의 `seriesIndex` 는 팔레트 번호 (modulo) 다. Phase 2 가 mark · 부분에 identity 를 싣는다.
- go 판정: scene 수준 (띠 ↔ rect 포함 관계 — 2 시리즈 bar, 띠 3 · rect 5 — `adr327SelectionUnits.test.ts` 「§3.1 R1」 이 고정) 까지. host 교체 (Recharts `Tooltip` · `accessibilityLayer` 를 끄고 공용 대상 hook — 대상을 늘 내므로 선택을 켜지 않은 Chart 도 바뀐다) 의 브라우저 확인은 G2 의 항목이고, 다르면 G0 의 no-go 대안 (Decision 2 를 host 별 단위로) 을 G2 가 이어받는다 (본문 Gates).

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
- Phase 0 실측 (2026-12-02): 「끝을 알 수 없음」 은 endpoint 경로에 템플릿 (`{{ filterText }}` 등) 이 있을 때만 재현된다 — 템플릿 없는 `/orders` 는 열 때 요청되지 않아 Chart 가 Builder 의 행 (5) 을 그렸다. 프로브는 요청이 나갔음을 같이 본다 (`adr327ChartWholeRead.test.tsx`).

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
- 칠 규칙 (Phase 2 착수 전 확정 2026-12-02): (1) 선은 그 선의 부분이 하나라도 선택이면 제 색, 아니면 neutral — 점은 부분마다 따로 칠한다. (2) key 가 없는 표식 (others · 집계 bucket) 은 선택이 있으면 neutral. (3) 선택이 비어 있지 않으면 작성한 `highlight` 는 꺼진다 (겹칠 때 선택이 이긴다 — highlight 가 이미 `seriesIndex` 를 바꾸므로 둘을 합치지 않는다). (4) 칠은 표식이 아니라 격자 변환이다 — 모델 뒤 격자에 「선택 밖 칸」 판정을 얹고 `markColorIndex` 가 읽는다. 기존 7 종류의 Recharts host 는 scene 표식을 그리지 않아 표식 후처리로는 두 consumer 가 같은 규칙을 읽지 못한다 (HC2). 선택이 없으면 격자가 그대로라 scene 이 byte 동일 (HC1). 범례는 입력 격자를 읽어 바뀌지 않고, 툴팁 색 띠는 강조처럼 neutral.
- 재계산 범위 (HC3): 선택은 layout 뒤 단계 — 축 · 눈금 · 표식 자리는 다시 풀지 않고 색 자리만 바꾼다. 숨김은 layout 부터 다시 푼다 (드문 조작).
- family 종류는 family 모듈이 `selected` 집합을 받아 같은 규칙으로 칠한다 (`families/types.ts` 입력에 추가).
- **대상 생성 조건** (리뷰 h5): scene 입력에 `interactive: boolean` 을 더한다 — DOM host 가 `selectionMode ≠ "none"` 이거나 `onAction` handler 가 있으면 `true` 로 준다 (Canvas 는 주지 않는다 — 대상을 읽지 않는다). `targets` 를 내는 조건은 `showTooltip || interactive || 범위 선택 || 동기화 || focus 표식` 이다 (`families/kpi.ts:716` · `category/common.ts:120` 과 나머지 family 의 같은 줄). host 는 대상이 있으면 키 · 포인터 요소를 만들고, 툴팁 상자는 `showTooltip` 으로 따로 가른다.

## 6. D1 예외 목록 (확정 — Phase 3, 2026-12-02. `ssot-hierarchy.md` §1 은 이 절을 가리킨다)

RAC 에 Chart 가 없어 사용자 컴포넌트 Chart 의 그림 영역 요소 하나 (`div[data-chart-targets]` — 두 host 공용 hook `chart/chartTargets.tsx` `useChartTargets`) 만 직접 다룬다. 이름 · 규칙은 설치본 RAC ListBox 의 것이다 (`RacPropsOf.Chart` · `chartSelection.ts` = `SelectionManager` · `useSelectableItem` toggle 방식). 범위는 아래 목록으로 닫는다.

1. **속성** (선택 또는 실행을 켠 Chart 만 — 아니면 지금 그대로, HC1): `role="listbox"` · `aria-multiselectable` (`multiple`) · `aria-activedescendant` (가리킨 option). 가리킨 option 과 고른 option 만 화면 낭독 전용 `role="option"` 요소로 낸다 — `aria-selected` · `aria-posinset` · `aria-setsize` · key 없는 표식의 `aria-disabled`, 이름 = 대상 제목 + 그 부분의 툴팁 줄 (예: 「Mon, b 6」). option 순서 = 대상 순서 → 대상 안 부분 (시리즈) 순서 (`chartOptions`, 사용자 결정 4 「한 줄 순서」).
2. **키** (그림 영역에 focus): 방향키 넷 (한 칸 — 끝에서 돌아간다, 이미 있음) · Space (선택) · Enter (실행이 있고 선택이 비었거나 고를 수 없으면 실행, 실행이 없으면 선택) · Esc (선택 지우기 — `disallowEmptySelection` 이거나 비었으면 가리킴만 지운다). 범위 선택이 먼저 받는 키 (Shift + 방향키 · 범위가 잡혀 있을 때 Enter · Esc · 확대 중 Esc) 는 그대로. Ctrl / Cmd + A (모두 선택) 는 넣지 않는다.
3. **포인터**: 움직이지 않은 (4 px 안) pointerup = 그 표식 누르기 (선택 · 실행 — Enter 와 같은 분기, `multiple` 은 토글 · `single` 은 바꿈 · 같은 것 다시 누르면 해제), 범위가 잡혀 있으면 범위가 받는다. 더블클릭 실행은 없다 (RAC toggle 방식에는 `hasSecondaryAction` 이 없다 — 초안의 「더블클릭」 은 지웠다).
4. **범례**: 토글이 켜지면 범례 항목은 RAC `ToggleButton` 으로 그린다 — 직접 다루는 속성 없음 (예외 아님, Phase 4).

그대로 두는 것: `tabIndex` · `aria-label` · 툴팁 (`role="status"`) · 범위 선택 · 확대의 키 · 포인터 · 「Show all」 Button · 창 Slider. 표식마다 DOM 요소를 만들지 않는다. 이 목록을 넘는 구현은 규칙 위반이다. RAC 가 Chart 를 내면 이 예외를 지우고 RAC 것을 쓴다.

대조 게이트: `packages/shared/src/components/chart/__tests__/adr327D1List.static.test.ts` — hook 의 `role` · `aria-*` · 키 · 포인터 handler 가 이 목록과 같고, 두 host 는 지켜 둔 것 (`aria-label` · `aria-hidden` · `aria-describedby` · 툴팁 `role="status"`) 밖의 속성을 쓰지 않는다.

## 7. Phase

### Phase 0 — 재현 · 단위 표 · 시제품 (G0) — 닫힘 2026-12-02 (§10)

- F1 ~ F17 줄 번호 재대조 (reaviz 작업 커밋 뒤).
- live: 「Table 행 선택 → 변수 → Chart 의 보기 조건」 을 지금 어휘로 만들어 실행 (F2 · F3 의 조합 확인).
- F11 은 리뷰 round 1 에서 재현됐다 (§4.3) — 그 프로브를 저장소 테스트로 옮긴다.
- §3 표 fixture — 43 종류 전부 (형태마다).
- 시제품 R1: 기존 7 종류 한 종류 (bar) 에서 `targets` 를 내고 Recharts hover 를 끈 채 hover · 방향키 · 툴팁이 지금과 같은지.
- 시제품 R5: 묶은 보기를 읽는 Chart 와 Table 을 한 범위에 두고 검색 조건을 `assign` — 판정 결과 확인.
- 리뷰 round 1 의 프로브 4 (`.agent/runs/adr327-codex-design-r1/` — h1 · h2 · 검색 · key) 를 저장소 테스트로 옮긴다. 지금은 실패 상태를 기대값으로 둔 것이라, Phase 1 · 5 가 기대값을 뒤집는다.
- 코드 뷰 (ADR-285) · 패널이 새 prop · handler 를 받는 자리 조사.
- 사용자 결정 1.

### Phase 1 — 데이터 (G1) — 닫힘 2026-12-02 (§10)

| 파일                                                                           | 변경                                                        |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| `packages/shared/src/catalog/runtime/dataBinding.ts`                           | `"records"` key (`idKey` → collection key) · 범위 조건 적용 |
| `packages/rendering/src/chart/types.ts` · `model.ts` · `families/rowPolicy.ts` | 행 key 전달 · `ChartTarget.selectKey`                       |
| `packages/shared/src/catalog/runtime/catalogPreviewInteractions.ts`            | `chartItems` provider                                       |
| `packages/shared/src/catalog/runtime/catalogPreviewSession.ts`                 | Chart 가 읽는 조회의 완료 판정 · 후속 페이지 읽기           |
| `packages/rendering/src/chart/roles.ts`                                        | 역할 `idKey` · `chartItemFields`                            |

- 회귀: 행 key 원복 RED · 뷰 상태 (창 · 확대) 테스트 그대로. HC1 은 같은 유효 행 입력으로 잰다 — 기존 Chart fixture 에 같은 행을 직접 주고 snapshot 차이 0.
- 유효 행이 바뀌는 두 수리 (수리 검증 m2) 는 수리된 결과가 기대값이다 — 범위 조건: 같은 범위의 Table 이 보이는 행과 Chart 가 받는 행이 같다 (프로브: 6 → 1, Bar 표식 6 → 1). 조회 상태: cursor 있는 집계 조회는 모든 페이지의 행, 끝을 알 수 없는 응답은 진단. oracle 은 Table 의 행 · 원본 전체 행의 합 (Chart 자신의 출력이 아니다).
- 사용자 결정 2 — 확정 2026-12-02 「권장안」: 상한 초과 = 그 Chart 만 거부 + 알림, 끝을 알 수 없음 = 받은 행 + 「일부만일 수 있음」 알림.

### Phase 2 — scene · 대상 통일 · 칠 (G2) — 닫힘 2026-12-02 (§10)

| 파일                                                                                                      | 변경                                     |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `packages/rendering/src/chart/computeChartScene.ts` · `highlightGrid.ts` · `tooltip.ts`                   | 기존 7 종류 `targets` · 선택 · 숨김 입력 |
| `packages/rendering/src/chart/families/**`                                                                | `selected` 입력                          |
| `packages/shared/src/components/chart/RechartsChart.tsx` · `FamilySceneHost.tsx` · `chartInteraction.tsx` | 공용 대상 hook                           |
| `apps/builder/src/builder/catalogRuntime/**` (Chart Canvas 경로)                                          | 기본값 전달                              |

- parity: 선택 기본값 · 숨김 기본값 fixture (HC2). HC3 측정.
- 사용자 결정 3.
- Phase 1 이 넘긴 것 (§10 Phase 1): 띠 대상 안 부분의 key (bar · line · area · radar · 다중 시리즈 radial 에 더해 family 의 stream · sonar 열과 **bump 의 시점 열** — bump 의 대상은 시점 열이고 항목 선이 부분이다) · sankey 노드 · chord 마디의 노드 이름 key · treemap · sunburst 가지의 경로 key · columns 형태의 `[…, 열 이름]` key · Recharts host 의 확대 (zoom) 아래 `dataKeys` 맞춤.

### Phase 3 — 규칙 runtime · 키보드 · D1 (G3) — 닫힘 2026-12-02 (§10)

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
- Phase 2 가 넘긴 것 (사용자 결정 2026-12-02): 선택 · 숨김 기본값을 Builder 에서 켜는 live (binding 칸이 생긴 뒤 — Phase 2 는 `PROP_NOT_ACCEPTED` 로 막혀 parity · 브라우저 테스트로 닫음) . family 종류의 시리즈 숨김은 Phase 4 (사용자 정정 2026-12-02 — 범례 토글이 Phase 4 라 그때 같이).
- Phase 1 이 넘긴 것: 대상 · 선택 key · 계산 항목 (`ChartTarget.item`) 을 내는 조건에 「`onAction` 규칙이 있다」 를 더한다 (Decision 13 — 지금은 `selectionMode` 만). `idKey` 패널 칸 (선택을 켠 Chart).

### Phase 4 — 시리즈 숨김 · 강조 state (G4)

- `concepts/chart.ts` — `chartSeriesVisibility` (state `hiddenSeries` · `strings`, Do 숨기기 · 보이기 · 모두 보이기) · `chartHighlight` (state `highlight` · `strings`, Do 강조 · 지우기).
- 범례 항목 = RAC `ToggleButton` (`legendToggle`). Canvas 는 숨긴 항목을 흐리게 그린다.
- Phase 2 · 3 이 넘긴 것 (사용자 결정 2026-12-02 「Phase 4 로」): family 종류의 시리즈 숨김 — `applyChartHidden` 은 Recharts 종류의 격자만 거른다. family 범례 · 숨김을 같이 만들고 live 로 확인한다.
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
- Phase 3 이 넘긴 것 (사용자 결정 2026-12-02): 중복 key 경고 (`rows.duplicateKey`) 의 표시 면 — 지금 Chart 경고는 scene `diagnostics` 에만 있다 (role 경고도 같다). VoiceOver 청취 확인은 이 Phase 의 종결 live 에서.
- Phase 1 이 넘긴 것: Builder 패널의 「일부만일 수 있음 · 거부」 안내 (실행 화면 알림은 Phase 1) · 실행 화면 알림 글자의 번역 (en · ko).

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

## 10. 기록

### Phase 0 (2026-12-02, G0 닫힘)

- Accepted 승격 — `/execute-adr 327` + [reviews/327](../reviews/327.md) pending 0. 착수 조건 (reaviz 작업 커밋) 충족 — HEAD `2f8b1a068`.
- 사용자 결정 1 = **표식 하나** (AskUserQuestion 2026-12-02).
- F1 ~ F17 재대조 — 근거 모두 남음, 줄 번호 §2 갱신. M3 inventory 보강: 종류 44 (D6 `radialColumn`) · §3 에 radialColumn · scatter columns · histogram binned 행 · F14 kpi 세 곳 · F18 (아래).
- 프로브 → 저장소 테스트 (지금 결함을 기대값으로 — 뒤집는 Phase 를 각 describe 에 적음):
  - `apps/builder/src/preview/catalog/__tests__/adr327Contracts.test.ts` 9 — F7 · h3 key · round 2 h2 중복 번호 · F15 fuzzy · round 2 m1 정규화 · F13 범례 · F14 대상 · m3 sparkline · F17 값 고르기 · 대상 하나 `onAction`.
  - `adr327ChartWholeRead.test.tsx` 3 — F11 (서버 묶음 두 페이지 → 1 · 보기 없음 → 2 / 5 · total · 페이지 선언 없음 → 21 / 34, 요청 발생 확인).
  - `adr327ScopeConditions.test.tsx` 3 — F16 (주소 · 저장소 기록 · 복원) · F4 (Table 1 행 · Chart 6 행) · R5.
- 단위 표 fixture `packages/rendering/src/chart/__tests__/adr327SelectionUnits.test.ts` 94 (R1 띠 · rect 1 · sankey 도착 전용 노드 1 포함) — 원복 RED 3/3 (`roles.ts`: waterfall 을 sum 으로 · gauge `wholeWithoutKey` 삭제 · sparkline 키 필수 — 바이트 복원 `cmp` 확인). key 종류 규칙은 행 정책 소스 대로 (처음 「키 하나라도 선택이면」 으로 쓴 규칙이 시리즈 격자에서 RED → 소스를 읽고 「스스로 합치지 않는 `sum` 형태만」 으로 맞춤 + 손계산 행 3).
- **R1 go (기준 변경)** — §3.1. F18: 다중 시리즈 family 의 대상도 범주 띠, bar rect 에 identity 없음 → 대상 = 띠 · 선택 = 띠 안 부분 · 툴팁 그대로. scene 수준 확인 (2 시리즈 bar — 띠 3 · rect 5, 각 rect 가 자기 띠 안 — 테스트로 고정). host 교체의 브라우저 확인 · no-go 대안은 G2 로 넘김 (본문 Gates). 결정 4 는 2 차원 모양 (§6) 으로 묻는다.
- **R5 실측** — 묶은 보기 (`type` 별 count) Chart 와 Table 이 한 범위일 때 `table-search` (name) 를 `assign` 하면 그 항목 전체가 빠진다 (`refusedOf` 1 · 트리 비움 · Table 6 행 · Chart 그대로). ADR-320 §5.8 「범위의 한 assignment」 이라 Table 만 좁히는 길이 없다 — Phase 5 는 판정 먼저, 거부면 Table 자기 조건 (R5 대응 그대로, 필수 경로).
- live `apps/builder/scripts/adr327-g0-live.mjs` 4/4 — Playwright Chrome headless · CPU throttle 없음 · DPR 1 · dev 5173. Users (type A A B B C C) 에 연결한 Table (single) · Chart (bar, 내장 보기 `type = !var.picked`) · page 변수 `picked` · Table 규칙 「선택 변경 → Set state `!item.keys.type`」. Publish: 시작 6 범주 → User 3 행 → User 3 · 4 → User 5 행 → User 5 · 6 · page error 0. (부수 관찰: 선택 행의 글자가 파란 바탕에 검정 — 이 ADR 밖.)
- 코드 뷰 · 패널: 코드 뷰 handler = `CAPABILITY_REGISTRY` (`codeView.ts` `resolveTriggers`), prop = binding `accepts` — Chart spec (Phase 3) 과 `accepts` 추가 외 작업 없음. 패널 When · Do = `exposure.ts` (registry), 값 고르기 = `CatalogInteractionsPanel.tsx:136` `ownerItemsOf` (F17, Phase 3), Design 칸 = `Chart.binding.ts` `accepts` · `ChartDataMappingControls`.
- 동작 변경 0 — CHANGELOG 면제 (테스트 · 문서 · live 스크립트). 판독 없음 (동작 변경 0 커밋 — review-loop-closure §3).
- 종료 판독 (Codex stop-time, 같은 날) 2 건 반영: (a) sankey · chord 노드 key 를 `sourceField` 로 적었던 것 → 노드 이름 (`$node` — 도착으로만 나오는 노드는 출발 열 값이 없다, 손계산 행 A → B · A → C 의 노드 A · B · C 고정). (b) §3.1 이 「기존 7 종류 = `tooltip.bands`」 로 scatter 의 점 hover 를 띠로 바꾸게 적혀 있던 것 → 대상 = 종류마다 지금 hover 단위 (띠 · 조각 · 고리 · 점), G2 가 종류별로 본다. 같은 날 두 번째 종료 판독: radar 는 직사각 띠가 아니라 각도 부채꼴 (`buildPolarBandTooltip`), 다중 시리즈 radial 은 고리 안에 시리즈가 쌓여 부분이 있다 (`buildRingTooltip`) → §3.1 을 종류별 히트 모양 목록으로 고치고 radar · 다중 시리즈 radial 을 부분이 있는 대상에 넣었다.

### Phase 2 (2026-12-02, G2 닫힘)

- 사용자 결정 3 = **neutral** (AskUserQuestion 2026-12-02 — 선택 밖을 강조와 같은 neutral 자리로, 새 칠 규칙 0).
- **2-a host 교체 시제품 (G2 go)**: 기존 7 종류가 scene `targets` 를 낸다 (`computeChartScene.ts` `chartWantsTargets` · `bandTargets` · `scatterTargets`, `tooltip.ts` `chartTooltipTargets`) — 직교 띠 (그림 영역 안으로 자름) · pie 조각 · radar 부채꼴 · radial 고리 · scatter 점. 대상의 원본 행은 격자의 `rowsAt` (`series.ts` · `budget.ts` 의 모든 변환이 같이 옮긴다). 두 host 가 공용 hook (`chartTargets.tsx` `useChartTargets` · `ChartTargetTooltip` — FamilySceneHost 에서 옮김) 을 쓰고 Recharts 의 `Tooltip` · `accessibilityLayer` 는 끈다. 막대 밝기 · 배경 막대 · 호 밝기는 가리킨 범주를 context (`ChartActiveCategory`) 로 읽어 큰 Recharts 트리를 다시 그리지 않는다. 동기화 보내기 · 선 / 면 · radar 안내선 · scatter hover 도 대상에서.
- 지금 동작을 지키려고 둔 것: Recharts host 는 키보드 focus 에서 첫 범주를 열고 (`focusFirst`) 포인터 hover 의 툴팁은 포인터를 따른다 (`followPointer` — 자리는 렌더 없이 툴팁 요소에 바로 쓴다). family 는 그대로 (첫 방향키 · 기준점).
- 의도한 차이: (a) 대상이 없는 Chart (툴팁 · 범위 선택 · 동기화 · 선택 · 배경 막대 모두 없음) 는 Tab 자리가 없다 — 그전엔 Recharts `accessibilityLayer` 가 툴팁을 꺼도 svg 를 focus 가능하게 했다. (b) 누적 pie (시리즈 여럿) 의 밝기는 조각이 아니라 범주 단위 (대상이 범주 띠). (c) radar 안내선은 Recharts 기본 대신 점선 `CHART_MARK_LINE` (선 · 면과 같은 모양, 중심 → 범주). (d) 툴팁을 켠 Chart 의 `!item("all")` 은 그린 창 · 범주의 행만 (Phase 1 M3 과 같은 규칙 — 그전엔 모든 행).
- 비용: 툴팁을 켠 Recharts Chart 는 데이터 · 크기가 바뀔 때 모델에 더해 scene 을 한 번 더 계산한다 — node 단독 측정 (막대 · 시리즈 3 · 범주 200 · 800×400, 20 회 평균) scene 0.20 / 0.29 / 0.61 ms vs 모델 0.04 / 0.14 / 0.47 ms (행 50 / 800 / 5,000). hover 는 scene 을 다시 계산하지 않는다 (context 소비자만 다시 그림). 방향 값 — 브라우저 frame A/B 는 하지 않았다.
- Recharts host 의 zoom 아래 행 번호: 대상은 확대한 행을 가리켜 `rememberChartTargets(rows, targets, viewRows)` 가 원본 번호로 바꾼다 (FamilySceneHost 도 같은 결함이 있어 같이).
- 확인 (2-a): Chart browser 1,190/1,190 (테스트 수정은 Recharts 전용 선택자 — `svg[role="application"]` · `.recharts-tooltip-cursor` · `.recharts-wrapper` · scatter hit 상자 · 툴팁 출처 정적 검사 — 동작 기대 그대로) · `adr327TargetRows.test.ts` 9 (한 행은 대상 하나 · 버리지 않는 변환은 모든 행 — 창 · 집계 · 시간 집계 · 극값 · others · 정렬 · 시간 위치 정렬 · columns) 원복 RED 5/5 + `drawnTargets.test.ts` 3 원복 RED 1/1 (바이트 복원) · live `apps/builder/scripts/adr327-p2a-live.mjs` 7/7 (Publish: line 툴팁이 같은 범주 안 포인터 이동을 따름 · 점선 안내선 · 같은 syncId 의 다른 Chart 안내선 · bar 배경 막대와 밝기는 가리킨 범주만 · pie 조각 하나 밝음 · Tab 이 첫 범주 툴팁 · → 다음 · page error 0). parity 2,194/2,196 (실패 2 = CheckboxGroup · TimeField, 다시 돌리면 112/112 — 흔들림) · G3 ratchet 새 실패 1 = EventCalendar@L (ADR-323 다른 세션 작업 — Chart 아님) · perf ratchet 「측정 불가」 (하니스 판정 — 통과 기록) · builder unit 새 실패 = `s2Chart.test.ts` 툴팁 출처 정적 검사 (두 host 가 `ChartTargetTooltip` 으로 — 고침) 와 ADR-323 일정 · Gantt (다른 세션).
- **2-b 부분 key (2026-12-02)**: 대상 안 표식 부분 (`ChartTarget.parts` — `ChartTargetPart` 의 `selectKey` · 격자 시리즈 자리 · 히트 모양) 을 선택을 켠 Chart 에만 싣는다 (HC1). key 는 한 함수 `chartCellKeys` (`selection.ts`) — 칸 (범주 × 시리즈) 의 원본 행 (`seriesCellRows` — `rowsAt` 중 그 시리즈의 행) 이 모두 같은 key 일 때만 있다. 그래서 집계 bucket · 기타 · 표기가 다른 시간 범주가 합쳐진 칸은 key 가 없다 (칠 규칙 2 — 따로 표시하지 않는다). 히트 모양은 표식을 그린 builder 가 낸다: bar `cells` (상자) · line 점 · area `cells` (위 경계 점) · radar 꼭짓점 · radial 고리 조각 (`series` 자리 추가) · 누적 pie `cells` (고리 조각 호). family: `SeriesTable.keyOf` (같은 함수) — stream (층 띠) · sonar (막대) · bump (그 시점의 항목 선 점 — key = [항목]) · radialArea (점) · radialColumn (호) · skyline (뒷줄 블록 — 앞줄은 선택 단위가 아니다, §3). 노드 · 가지: §3 「노드 · 가지 key」 그대로 — sankey 노드 · chord 마디 `[이름]`, treemap · sunburst 트리 경로 (`treePathKey`), 항목은 그 대상의 행을 합친다 (`chartItemsOf`). 대상 생성 조건 = `chartPropsWantTargets` (`brushKinds.ts` — 툴팁 · 선택 · `interactive` · 범위 선택 · 동기화) 를 기존 7 종류 · category · kpi · meter family 가 같이 읽는다.
- 의도한 차이 (2-b): (e) family 범주 열 대상 (stream · sonar · bump · radialArea · radialColumn · skyline) 이 원본 행을 싣는다 (`SeriesTable.rowsOf` — 펼친 시리즈의 행) — 그전 `rows: []` 라 툴팁을 켠 이 종류의 `!item` 이 비었다. ADR-312 inventory 의 「행 복제가 보이지 않는가」 탐침은 그림 비교라 대상 행 번호를 빼고 본다. (f) kpi · meter · category family 가 선택 · `interactive` 만 켜도 대상을 낸다. (g) `!item("all")` 의 「그린 표식만」 조건이 `chartPropsWantTargets` — 범위 선택 · 동기화만 켠 Chart 도 그린 행만.
- 남은 경계 (LOW): 한 시간 범주에 표기가 다른 날짜 문자열이 섞이면 (같은 epoch) 그 칸은 key 가 없다 — 행마다 다른 범주 값이라 한 표식이 아니다. 산점도는 숫자 x 라 점마다 행 하나 — 칸 행을 따로 거르지 않는다.
- 확인 (2-b): `adr327PartKeys.test.ts` 32 (부분 key → `chartItemsOf` 항목 하나 = 그 칸의 값 · 부분 key 의 범주 · 시리즈 = 그 부분 · 대상 안 key 유일 · bucket · 기타 key 없음 · 창 · 시간 축 · columns `[범주, 열]` · scatter columns `[행 key, 열]` · 시리즈 하나 띠 = 부분 하나 · 선택 없음 = `"none"` scene 동일 · 툴팁 없는 `interactive` 대상 · family 열 행 · 노드 · 가지 key 와 항목 · `"all"` 은 잎만). 원복 RED: 칸 key 3/3 (시리즈 거르기 · 같은 key 확인 · 열 이름) · 대상 조건 4/4 · family 4/4 (열 행 · 부분 행 · skyline 계열 자리 · sonar 아래 막대) · 노드 · 가지 4/4 (항목 행 · 경로 자르기 · 부모에서 끝난 잎 · 노드 이름) — 모두 바이트 복원. rendering 2,669 · Chart browser 1,190/1,190 · builder `adr327*` + `s2Chart` 57/57 · type-check 6/6. 선택은 Phase 3 전까지 UI 에서 켤 수 없어 live 는 Phase 2 종결 실행에 (e) 와 같이 묶는다.
- 수리 (2-b, Codex 종료 판독 2026-12-02): (1) 누적 pie 의 히트가 바깥 고리 (`si === 0`) 조각만 대상으로 내서, 바깥 고리에 없는 범주 (안쪽 고리에만 값) 와 바깥 고리가 비어 건너뛴 그림은 대상 · 부분 key 가 빠졌다 → 처음 그린 고리를 히트 고리로 하고, 거기 없는 범주는 그 범주를 처음 그린 안쪽 고리 조각을 히트로 (`PieHit.slices[].ring` → 툴팁 밴드 `ring`). (2) 트리 경로 key 가 id 끝 글자 `/` 로 「부모에서 끝난 잎」 을 갈라, 이름이 `/` 로 끝나는 잎 (`A/` · `B/`) 이 같은 key `[""]` 를 받았다 → `buildTree` 가 그 잎에 `ended` 를 단다. 회귀 4 (`adr327PartKeys.test.ts` 「Codex 종료 판독 수리」) 원복 RED 3/3 (바이트 복원) · rendering 2,673 · Chart browser 1,190/1,190 · type-check 6/6.
- 수리 검증 (2-b, 같은 날): 누적 pie 의 범주 대상 히트가 고리 하나 (`arc`) 뿐이라 같은 범주의 다른 고리 조각 — 바깥 고리에 있는 범주의 안쪽 고리, 바깥 고리에 없는 범주의 두 번째 안쪽 고리 — 을 가리킬 수 없었다 (그전부터 안쪽 고리는 툴팁이 없었다). → `ChartTarget.arcs` (같은 대상의 다른 고리 조각) 를 `hitChartTarget` 이 같이 본다 — 대상 하나 = 범주 하나는 그대로. 회귀 `packages/shared/.../stackedPieHit.test.ts` (그린 조각 11 개 가운데를 가리키면 그 범주) 원복 RED 2/2 (바이트 복원) · rendering 2,673 · Chart browser 1,190/1,190 · type-check 6/6. 그 뒤 종료 판독이 하나 더 — explode 를 켠 pie 의 히트가 고리 바깥 반지름까지라 짧은 조각 밖 빈 자리에 툴팁이 떴다 (그전부터 바깥 고리도 같았다) → 조각 히트 반지름 = 그린 조각의 바깥 반지름 (`pieSliceOuter`). 같은 테스트에 explode 2 (조각 가운데 = 그 범주 · 짧은 조각 밖 1px = 대상 없음) 원복 RED 2/2 (바이트 복원). 이어서 공개 `hitTooltipBand` (호스트는 쓰지 않는다 — 대상 판정은 `hitChartTarget`) 가 반지름 밴드를 각도 없이 반지름만으로 골라, 조각에 `ring` 이 붙은 explode pie 에서 다른 범주를 냈다 → 밴드마다 제 반지름 (없으면 원 전체) + 각도로 고른다 (radial 링은 0 ~ 360 이라 그대로). 같은 테스트가 `hitTooltipBand` 도 본다 (그 범주이거나 없음 — 다른 범주는 아님) 원복 RED 1/1 (바이트 복원) · rendering 2,673 (radial · tooltip 기존 판정 그대로) · Chart browser 1,190/1,190 · type-check 6/6. 이어서 `hitTooltipBand` 의 「마지막 조각이 360 에 닿는 부동소수 경계」 보정이 각도를 보지 않아, explode pie 에서 마지막 범주가 가장 크면 짧은 조각 밖 빈 자리가 그 범주를 냈다 → 보정은 마지막 조각의 각도 안에서만. 테스트 1 (시리즈 하나 explode — 짧은 조각 3 개 밖 = 대상 · 밴드 없음) 원복 RED 1/1 (바이트 복원) · rendering 2,673 · Chart browser 1,190/1,190 · type-check 6/6. 판독 상한 (1 + 수리 검증 1) 을 넘겨 2-b 를 닫는다 — 이후 지적은 재현 여부로만 판정한다.
- **2-c 선택 밖 neutral 칠 (2026-12-02)**: 칠은 격자 변환 하나 — `selectionPaint.ts` `applyChartSelection` (모델 뒤 visible 격자 → 칸 (시리즈 자리 × 범주) 마다 선택 밖이면 `SeriesGrid.unselected`, 고른 칸이 없는 시리즈는 `seriesIndex` −1). 칸 key 는 부분 key 와 같은 함수 · 같은 행 (`chartCellKeys` · `seriesCellRows`) 이라 고른 부분이 곧 칠한 칸이다. 색 자리는 `markColorIndex` 의 시리즈 자리 인자 (`position`) — 막대 · radial · 누적 pie 고리 · 툴팁 줄. 점은 `buildSelectionDotMarks` 가 시리즈를 neutral path 와 제 색 path 로 나눈다 (선 · 면 · radar · 산점도). 선택이 있으면 작성한 `highlight` 를 끈다 (`withoutGridHighlight` — 강조가 바꾼 팔레트 번호를 `SeriesData.paletteIndex` 에 남겨 되돌린다). 선택이 비었거나 선택을 켜지 않았으면 같은 격자 객체 (HC1). 입력: `ChartProps.defaultSelectedKeys` (Canvas — Skia allowlist 에 `selectionMode` · `defaultSelectedKeys` · `dataKeys` 추가, DOM 과 같은 행 key), `computeChartScene` `view.selectedKeys` · Recharts host `selectedKeys` (실행 값 — Chart 컴포넌트가 `selectedKeys ?? defaultSelectedKeys` 를 그림 props 밖으로 넘긴다). Recharts host 는 모델 memo 뒤 `painted` memo 하나 — 모델 · `data` · 대상 scene 은 선택을 읽지 않는다 (HC3 구조). family 는 2-e.
- 의도한 차이 (2-c): (h) 선택 중 범례는 강조 흐림을 그대로 둔다 (범례는 입력 격자 — 칠 규칙 그대로). (i) DOM 툴팁 줄의 색은 선택을 따르지 않는다 — 대상 scene 이 선택을 읽으면 선택마다 모델을 다시 푼다 (HC3). Canvas 는 툴팁이 없다. Phase 3 에서 선택이 실행 상태가 될 때 줄 색만 host 에서 바꿀지 정한다. (j) 선택 중인 선 · 면 · radar 의 DOM 점은 모든 시리즈를 Recharts 점 대신 위 overlay (`data-chart-selection-dots`) 가 그린다 — Recharts 객체 점은 시리즈마다 한 색, 함수 점은 그림 영역에서 잘리고, 시리즈 층마다 그려 뒤 시리즈의 neutral 점이 앞 시리즈의 고른 점을 덮는다. radar 꼭짓점은 scene 과 같은 `buildRadarMarks` (DOM 의 중심 · 반지름 · 눈금) 로 낸다 — 자리는 Recharts 가 선택 없이 그린 점과 0.6 px 안 (브라우저 테스트의 기준값). overlay 점은 값 글자 위에 놓이고 범례 hover 흐리기 class 가 없다. (k) 선택 변경에 Recharts 막대 shape 가 다시 붙는다 (`barShape` 가 그림 memo 안에서 만들어진다) — 모양 (`d`) 은 그대로이고 진입 animation 은 다시 돌지 않는다. 프레임 비용은 2-e HC3 측정에서. (l) 그린 표식에 없는 key 만 고르면 모두 neutral (기본값이 낡은 경우 — 고른 것이 여기 없다는 뜻). (m) scene 의 pie 이름표 · 값 글자 `colorKey` (범례 흐리기 전용 — Skia 는 읽지 않는다) 는 선택 밖이면 −1 이다. 기존 7 종류 pie 는 DOM `pieLabel` 이 격자 색으로 그려 지금은 쓰이지 않는다 — scene 표식을 DOM 이 그리는 family 는 2-e 에서 정한다.
- Codex 종료 리뷰 (2026-12-02) 「점 하나를 골라도 산점도 · radar 에 선택색이 여럿」: 기본 산점도 · radar 는 scene · DOM 모두 제 색 1 (재현 probe — 여러 시리즈 · 같은 x · `dataKeys`), 재현된 경로는 처음에 LOW 로 둔 크기 점 (`sizeField` — `extras.dots`) 과 띠 밖 점 (`outside`) — 일부만 고른 시리즈의 점이 모두 제 색이었다. 둘 다 `grid.unselected` 로 나눈다 (`seriesExtras.ts` — 크기 점은 neutral path · 제 색 path, 띠 밖 점은 `buildSelectionDotMarks`). 원복 RED 3/3 (scene 크기 점 · DOM 크기 점 · 띠 밖 점).
- Codex 종료 리뷰 2차 (2026-12-02) 「두 시리즈의 띠 밖 점이 겹치면 나중에 그린 미선택 점이 선택색을 가린다」: 재현 — 점은 시리즈 차례로 쌓였다. 모든 점 목록을 시리즈를 넘어 neutral 먼저 · 제 색 나중으로 (`dots.ts` `neutralDotsFirst` — scene 의 선 · 면 · 산점도 · radar 점, 띠 밖 점, 크기 점, DOM 산점도), DOM 선 · 면 · radar 는 선택 중 모든 점을 overlay 에 같은 순서로 (위 (j)). 원복 RED 4/4 (순서 함수 · 띠 밖 점 · DOM 선 overlay 순서 · DOM radar overlay). 이 두 번째 지적으로 2-c 판독 상한 (1 + 수리 검증 1) 에 닿았다 — 이후 지적은 재현 여부로만 판정한다.
- 확인 (2-c): `adr327SelectionPaint.test.ts` 15 (부분 rect → 막대 칠 · 범주색 · 누적 · 선 · 면 · 산점도 · pie · 누적 pie · radial · radar · key 없는 bucket · 강조 끄기 · 빈 선택 = scene 동일 · 선택 꺼짐 · Canvas 기본값 = 실행 값 · Skia primitive 경로 · 크기 점 · 띠 밖 점 · 겹친 점의 순서) + `adr327SelectionPaint.browser.test.tsx` 5 (Recharts host — 막대 두 색 방식 · 선 + overlay 점 · 산점도 · 누적 pie · radial · radar · 선택 변경 뒤 막대 모양 그대로 · 선택 없음 · 크기 점 산점도) + `adr327SelectionHc3.test.tsx` 1 (jsdom — 선택 변경에 `resolveChartData` · `computeChartScene` 호출 수 그대로, `applyChartSelection` 만 다시; 브라우저 모드는 `vi.mock` 이 안 되어 호출 수를 여기서 센다). 원복 RED 8/8 (격자 변환 · 시리즈 자리 · 점 나눔 · 강조 끄기 · Skia allowlist · host 선택 · 컴포넌트 전달 · overlay) + HC3 2/2 (모델 memo 의존성에 선택 · 대상 scene memo 에 선택 — 브라우저의 「막대 모양 그대로」 는 둘 다 GREEN 이라 HC3 증거가 아니다) — 모두 바이트 복원. rendering 2,688 · Chart browser 921 + a11y 274 · shared chart 9 · builder Chart unit 157/158 (실패 1 = `libraryChartSamples` 의 `schedulePreset` PROP_NOT_ACCEPTED — HEAD `componentCatalog.ts:1328` 의 initialProps 를 받는 binding 이 HEAD 에 없다: HEAD 에서도 실패, ADR-323 쪽) · type-check 6/6. 선택을 UI 에서 켤 수 없어 live 는 Phase 2 종결 실행에 묶는다.
- **2-d 숨김 (2026-12-02)**: 숨김은 모델 입력 — `hiddenSeries.ts` `applyChartHidden` 이 정렬 뒤 · 강조와 layout 앞 격자에서 숨긴 항목을 뺀다 (`resolveChartModel`). 값 = 범례 항목 identity: 시리즈 범례는 `SeriesData.id` (`seriesIdentity`), 범주 범례는 `chartCategoryIdentity` (`["category", 범주 값]` — `presentation.ts`). 시리즈를 빼면 범주의 행 (`rowsAt`) 에서 그 시리즈의 행도 빼 hover 대상이 숨긴 행을 싣지 않는다. 범주를 빼면 `pickCategories` (값 · 보조 값 · 위치 · 행이 같이 옮긴다). 숨김 전 값 둘을 격자에 싣는다 — `categoryColors` (남은 범주의 색 자리 — `categoryColorIndex` 가 읽고 정렬이 옮긴다. 예산 변환 뒤는 아래 (v)) · `seriesTotal` (`gridSeriesCount` — 범례 종류 · radial 범주색 · 강조 단위 · 누적 방식 판정. 모델이 변환 뒤 격자에 다시 싣는다). 범례는 숨김 전 격자로 (`chartLegendEntries` — layout 옵션 `legendGrid` · `hidden`) 만들어 상자 · 그림 영역이 숨김과 무관하고, 숨긴 항목은 `LegendEntry.hidden` → `buildLegend` 가 띠 `fillPaint: neutral` · 글자 `paint: neutral` (두 consumer 가 같은 mark 를 읽는다, Recharts 범례의 `inactiveColor` 와 같은 뜻 — Skia 글자에 불투명도 칸이 없어 색으로). 범례 hover 색 번호 (`LegendItem.seriesIndex`) 는 원래 색 — 숨긴 항목은 띠에 칠 역할이 있어 hover 흐리기 대상에서 빠진다 (`legendFocusKeys`). 모두 숨겨 그릴 것이 없으면 「No data」 + 흐린 범례 (`chartHiddenEmptyScene` — scene · DOM host 둘 다, 범례가 사라지면 다시 보이게 할 길이 없다). 입력: `ChartProps.defaultHiddenSeries` (Canvas — Skia allowlist 추가) · `legendToggle` (타입만 — 실행은 Phase 4), `ChartModelView.hiddenSeries` · `computeChartScene` `view.hiddenSeries` · Recharts host `hiddenSeries` (Chart 컴포넌트가 `hiddenSeries ?? defaultHiddenSeries` 를 그림 props 밖으로 넘긴다). 선택과 달리 숨김은 모델 memo 의존성이다 (layout 부터 다시 — §5 재계산 범위).
- 의도한 차이 (2-d): (n) 숨김 전 시리즈가 둘 이상이면 하나만 남아도 누적 방식 (`stacked` · `expand`) 이 그대로다 — 100% 누적에서 하나를 숨겨도 축이 % 에서 원래 값으로 넘어가지 않는다 (`layout.ts` · `runtimeData.ts` · radial 의 `gridSeriesCount`). pie 의 동심 고리 판정은 그대로 (pie 범례는 범주라 시리즈를 숨길 수 없다). (o) 기타 (`others`) 로 묶인 범주 범례에서 숨긴 항목은 뒤에 붙는다 (transformed 범주에 없으므로 — 원래 순서 자리가 아니다). (p) 창으로 자른 범주색 막대는 숨김이 없으면 지금처럼 창 안 자리 색이다 (`categoryColors` 는 숨긴 격자에만 — HC1). (q) family 종류의 숨김 (stream · sonar 등 family 범례) 은 이 Phase 의 파일 표에 없다 (family 는 `selected` 입력만) — 맡을 Phase 가 정해지지 않았다. Phase 2 종결 때 사용자에게 묻는다.
- 판독 보강 (2-d, 가설 + 반증 각 1): (r) Canvas 경로 — `SKIA_PRIMITIVES.chart_scene` 이 `defaultHiddenSeries` 를 읽는가 (allowlist 를 빼도 scene 테스트는 GREEN 이었다): 반증 GREEN — 숨긴 시리즈 칠 0 · 범례 띠 (rect 갈래) · 글자 = neutral 역할 토큰 · 모두 숨김에도 범례. allowlist 변이는 이 테스트로 RED. builder Canvas 에 빈 scene 을 따로 처리하는 곳은 없다 (`scene.empty` 는 family host 만). (s) 숨김 전 시리즈 수 판정이 Recharts host 에도 닿는가: **radial 은 RED — 결함** (host 가 `keys.length === 1` 로 범주색을 골라 두 시리즈 중 하나를 숨기면 남은 고리가 범주색 넷, scene 은 시리즈 색) → host 도 `gridSeriesCount` (`radialByCategory`). 100% 누적은 GREEN (host 의 누적 방식은 `runtimeData` 의 판정 — 막대 넷 모두 그림 높이).
- Codex 종료 리뷰 (2-d, 2026-12-02) 「산점도 축 · 정렬 · 범주색」 — 셋 다 재현, 수리: (t) 산점도 · 시간 축 (`positions` 가 있는 격자) 은 숨긴 시리즈에만 값이 있던 범주를 뺀다 — x 축 범위가 남은 점에 맞는다 (A 의 x 1 · 2, B 의 x 10000 → B 숨김 = A 만 입력한 scene). 범주 축은 띠를 그대로 둔다. (u) 정렬은 숨긴 뒤 보이는 값으로 다시 (`sortGrid` — 범주를 숨기면 순서 그대로라 같은 객체). (v) 예산 변환 (창 · 집계 · 극값 · 기타) 뒤 범주색은 변환 결과 안 자리라서, 숨김 전 격자의 자리를 변환으로 옮기면 숨김과 무관한 범주의 색이 바뀌었다 (창 시작 10 의 첫 막대가 10 번 색, 기타로 남은 띄엄띄엄 범주가 원래 index 색). 범주를 뺐을 때만 숨김 전 모델을 한 번 더 풀어 (`resolveChartModel` 을 `hiddenSeries: []` 로 — 숨김은 모델을 다시 푸는 입력이라 HC3 밖) 변환 격자의 같은 이름 범주 자리를 가져온다 (`withPreHideColors`). 숨겨서 새로 들어온 범주 · 경계가 바뀐 집계 bucket 은 비어 있는 가장 작은 자리 (의도한 차이 (w) — 4차에서 정정: 전체 범주 목록 기준). 예산 변환의 `categoryColors` 전달 (창 · 집계 · 기타) 은 이 값으로 덮여 지웠다. 원복 RED 3/3 (다시 정렬 · 위치 빼기 · 숨김 전 색) + 기타 pie 테스트. 이 지적으로 2-d 판독 상한 (1 + 수리 검증 1) 에 닿았다 — 이후 지적은 재현 여부로만 판정한다.
- Codex 종료 리뷰 2차 (2-d, 2026-12-02) 「빈 값 행의 x 위치 · 동률 정렬 · 「기타」 가 풀리는 pie」 — 판독 상한 뒤라 재현 여부로 판정, 셋 다 재현 → 수리: (x) 위치를 뺄지는 범주의 행 (`rowsAt`) 으로 — 행이 모두 숨긴 시리즈의 것이면 뺀다 (값 없는 행도 그 시리즈의 위치), 행을 모르면 값으로. (y) 정렬 전 격자 (`built`) 에서 숨기고 정렬한다 — 정렬된 격자를 다시 정렬하면 동률이 숨김 전 순서를 따랐다. (z) 범주를 뺐으면 input 도 숨김 전 모델의 그린 격자 (`transformed`) 에서 색을 가져온다 — 숨김 전 「기타」 로 묶였다가 숨겨서 묶음이 풀리면 변환이 없어 복원을 건너뛰었다. 이때 범례는 layout 의 숨김 전 순서 그대로 두고 보이는 항목의 색만 그린 조각 색으로. 색 자리는 이제 `withPreHideColors` 한 곳만 싣는다 (`pickCategories` · `sortCategories` 의 전달은 지웠다). 원복 RED 6/6.
- Codex 종료 리뷰 3차 (2-d, 2026-12-02) 「열 모드 산점도 · 시간 축 100% 누적 면 · 숨겨서 창이 사라지는 범주색」 — 셋 다 재현 → 수리: 열 모드 (행 하나가 모든 시리즈) 는 위치를 값으로 판정 · 위치를 뺀 격자도 숨김 전 시리즈 수를 싣는다 (`pickCategories` 가 옮기지 않아 100% 누적이 원래 값으로 넘어갔다) · input 의 색은 숨김 전 `visible` (숨김 전 창이 숨긴 뒤 사라져도 직전에 보이던 창의 색). 원복 RED 3/3. 종료 리뷰가 2-d 에서 세 번 연속 새 경계 사례를 냈다 (review-loop-closure §5 — 사용자 보고). 남은 경계 (값 없는 범주가 많은 열 모드 · 집계 bucket 경계가 바뀌는 숨김 등) 는 Phase 2 종결 live 에서 함께 본다.
- Codex 종료 리뷰 4차 (2-d, 2026-12-02) 「숨기면 결측 구간에 선 · 창 안 새 막대와 범례 색이 다름」 — 둘 다 3차 수리가 만든 회귀: (aa) 3차의 열 모드 값 판정이 남은 열의 결측 날짜까지 빼 선을 이었다. 열 모드의 「a 만」 은 숨긴 열을 뺀 같은 행 (`valueFields: ["a"]` — a 가 빈 행도 범주) 이라 위치를 빼지 않는다 (3차의 열 모드 지적은 행을 걸러낸 입력을 기준으로 삼아 이 기준과 충돌했다 — 테스트 기준을 고쳤다). 위치 빼기는 행 모드에서 행 (`rowsAt`) 으로만. (bb) 창 격자가 숨김 전 창에서 빈 자리를 따로 골라 전체 범례 (input) 와 달랐다 → 창 격자는 transformed (= input) 의 색을 이름으로 받는다. 새로 들어온 범주의 색은 전체 범주 목록에서 고른 빈 자리 (의도한 차이 (w) 정정 — 창 안 빈 자리가 아니다). 원복 RED 7/7 (이전 불변식 재확인 포함).
- Codex 종료 리뷰 5차 (2-d, 2026-12-02) 「넓힌 창이 집계한 막대의 색」 — 재현 (4차 수리의 회귀: 창 격자가 transformed 이름만 찾아 집계 막대 `C2 ~ C3` 가 새 범주로 빈 자리를 받았다) → `withPreHideColors` 가 색을 찾을 격자를 차례로 받는다 — 창 격자는 transformed, 없으면 숨김 전 visible. 원복 RED 2/2.
- Phase 4 로 넘김 (2-d): 범례 항목에 identity 가 없다 (`LegendEntry` · `LegendItem` 은 글자 · 색 번호만) — 토글은 글자에서 identity 를 되만들 수 없다 (빈 범주 글자는 `"category"` 로 바뀌고, 기타 범례의 숨긴 항목은 뒤에 붙는다). Phase 4 의 RAC `ToggleButton` 범례는 `LegendEntry.id` 를 더해 읽는다.
- P2-e parity fixture (HC2) 에 넣을 숨김 형태: 100% 누적에서 하나만 남김 · radial 두 시리즈 중 하나 · pie 범주 숨김 (색 자리) · 모두 숨김 — 두 consumer 가 갈릴 수 있는 자리 (선 하나 숨김은 증거가 약하다).
- 확인 (2-d): `adr327HiddenSeries.test.ts` 14 (창 집계 막대 색 · 결측 구간 열 · 행 모드 · 창 막대 = 범례 색 · 열 모드 산점도 · 시간 축 100% 누적 면 · 창이 사라지는 범주색 · 빈 값 행 산점도 · 동률 정렬 · 「기타」 가 풀리는 pie · 창 시작 10 · 창 밖 숨김 = 그림 그대로 · 창 안 숨김 = 숨김 전 자리 · 기타 pie 의 남은 조각 색 · 숨긴 뒤 다시 정렬 · 산점도 x 축 · 숨긴 시리즈 → 값 축 · 막대 자리 = 손으로 뺀 입력 · 100% 누적 시리즈 셋 중 하나 · 둘 숨김 · 범례 흐림 + 그림 영역 불변 · pie · 범주색 bar · 창 300 범주의 색 자리 · radial 두 시리즈 중 하나 · 모두 숨김 bar · pie · 맞는 항목 없음 = scene 동일 · Canvas 기본값 = 실행 값 · 빈 실행 값이 기본값을 이김 · Skia primitive 경로) + `adr327HiddenSeries.browser.test.tsx` 4 (Recharts host — 막대 4 · 범례 b 흐림 (실행 값 · 기본값) · pie 조각 색 자리 2 · 3 · 4 · 모두 숨김 svg · radial 시리즈 색 · 100% 누적 막대 높이). 원복 RED 33/33 (창 색 찾는 차례 · 창 색 = transformed · 열 모드 값 판정 · 위치 뺀 격자의 시리즈 수 · input 색 = 숨김 전 visible · 정렬 전 숨김 · 행 기준 위치 · input 색 · 범례 색 · 다시 정렬 · 위치 빼기 · 숨김 전 색 · 필터 · 색 자리 · 범례 격자 · 범례 종류 수 · 흐린 글자 · 모두 숨김 scene · 컴포넌트 전달 · DOM 모두 숨김 · Skia allowlist · DOM radial · DOM 누적 판정) — 처음 창 fixture (40 범주) 는 창을 만들지 않아 300 범주로 고쳤다. 모두 바이트 복원. rendering 2,702 · Chart browser 925 + a11y 274 · HC3 1 · type-check 6/6. builder Chart unit 의 `libraryChartSamples` 실패 1 은 2-c 와 같은 HEAD 실패 (ADR-323). live 는 Phase 2 종결 실행에 묶는다.
- **2-d 닫힘 (2026-12-02, 실행자 선언)** — 종료 리뷰 1 ~ 5차 지적은 모두 재현 · 수리했고 수리 검증의 새 HIGH 는 없다. 남은 경계 (값 없는 범주가 많은 열 모드 · 숨김으로 집계 bucket 경계가 바뀌는 경우) 는 live 대신 P2-e 의 parity fixture (HC2) 가 고정한다. 사용자 요청으로 Codex 종료 리뷰를 Phase 2 동안 껐다 (`/codex:setup --disable-review-gate`) — Phase 2 의 판독은 종결 때 `/review` 1회.
- **2-e family 선택 칠 · parity · HC3 (2026-12-02)**: family 는 두 consumer (FamilySceneHost · Skia) 가 같은 scene 표식을 그려 칠을 scene 단계 하나에 둔다 — `selectionPaint.ts` `applySceneSelection` (선택 밖 표식 → 시리즈 칠은 others 자리 −1, 데이터 역할 칠 (accent · positive · negative · step) 은 지움 — 같은 `{color.neutral-subdued}`, 글자는 `paint: "neutral"`, gradient stop 도). 표식의 선택 단위 = `MarkSelection` (`types.ts`) — `selectKeys` (부분 key, 2-b 와 같은 `SeriesTable.keyOf`) → `selectTargets` (대상 id — key 는 `withChartSelectKeys` 가 대상에 실은 것) → 기존 `brighten` (hover 밝기의 대상 id). 선택을 켠 Chart 만 싣는다 (HC1). 37 종류 중 `brighten` 으로 충분하지 않은 곳만 붙였다: sparkline 면 · 선 (모든 점) · 끝 점, stream 층 · bump 선 (그 시리즈의 모든 칸) · bump 점 · sonar 막대 · skyline 뒷줄 블록 (칸 key), radialArea 면 · 점, marimekko 값 끝 선, bullet 차이 띠, sankey 흐름 · 노드, chord 띠 · 마디, word cloud 낱말. 선택이 있으면 강조를 끄고 그린다 (`withoutChartHighlight` — family 강조는 흐림 · 그리는 차례까지 바꿔 칠 뒤에 되돌릴 수 없다). Canvas = `computeChartScene` 끝 (`defaultSelectedKeys`), DOM = FamilySceneHost 가 선택 없이 푼 scene 에 칠만 (`selectedKeys` — RechartsChart 가 넘긴다).
- 의도한 차이 (2-e): (cc) 강조가 기본인 family (bump 의 가장 오른 선 · chord 의 가장 큰 마디의 띠 · sparkline 막대 모양의 끝 막대) 에서 원래 neutral 로 그리던 표식은 골라도 neutral 이다 — 칠 규칙은 선택 밖을 neutral 로 바꿀 뿐 새 색을 주지 않는다 (사용자 결정 3). (dd) 강조 (`highlight`) 를 작성한 family Chart 는 선택이 비었다 → 생겼다 바뀔 때 DOM 이 scene 을 한 번 다시 푼다 (강조 끄기) — 강조가 없으면 그때도 칠만이고, 그 뒤 선택 변경은 늘 칠만 (판독 수리 — 처음엔 강조 없는 Chart 도 다시 풀었다, HC3 호출 수 테스트가 막는다). (ee) key 없는 표식 (chord 의 양방향 띠 · 구간으로 묶은 칸 · skyline 앞줄 · venn 원의 겹친 영역만 고른 경우의 원) 은 선택이 있으면 neutral (규칙 2). (ff) 선택 단위가 없는 형태 (meter) 에 key 를 주면 모두 neutral — 2-c (l) 과 같다. (gg) 범례를 끈 Chart 의 「모두 숨김」 은 두 consumer 모두 범례 없는 「No data」 (흐린 범례는 범례가 있을 때만).
- HC2 parity (`adr327Parity.browser.test.tsx` 8 — Recharts host 에 실행 값, scene 에 기본값): 선택 2 시리즈 bar · 100% 누적 하나 남김 · columns 형태의 빈 칸이 많은 열 숨김 · 집계 (`aggregate`) 축에서 범주 셋을 숨겨 bucket 이 옮겨지는 경우 · radial 두 시리즈 중 하나 · pie 범주 · 모두 숨김 · family (Bar List) 선택 — 막대는 x · y · w · h 0.6 px (기존 bar parity 기준) + 색 자리, 조각 · 고리는 수 + 색 자리 차례. 2-d 가 live 로 넘긴 경계 둘 (열 모드 빈 칸 · 집계 bucket 경계) 은 이 fixture 가 고정한다. DOM 만 바꾼 변이 2/2 RED (radial 색 판정 · 선택 칠 입력).
- HC3 (측정 2026-12-02 — vitest browser headless Chrome 156 · DPR 1 · CPU 1× · React development 빌드 · 조작 하나 = `flushSync` commit + 강제 layout 의 main-thread 시간): 산점도 1,000 점 (행 key 열) 선택 변경 p50 1.9 / p95 **2.9** / p99 3.3 ms (120 회, 교대 3 쌍 — 쌍마다 p95 3.0 · 2.1 · 3.3) vs 대조군 「가리킨 대상 옮기기」 (hover 와 같은 `active` 상태 — 방향키로) p95 1.2 ms. 선택 확인 = 고른 하나 제 색 · 999 neutral. 불리한 경우: 다중 선택 100 p95 3.0 · 숨김 토글 (layout 다시) p95 5.7 · 창 200 범주 bar 선택 p95 10.3 ms (첫 실행 26 ms — 흔들림 큼, Recharts 막대 shape 다시 붙음 (k)). 60 Hz floor (16.7 ms) 안 — HC3 통과. 사용자 Chrome 4× · production 은 재지 않았다. 호출 수 (jsdom): family 선택 변경에 `computeChartScene` 그대로 · `applySceneSelection` 만 다시 (`adr327SelectionHc3.test.tsx` 2).
- 확인 (2-e): `adr327FamilySelection.test.ts` 43 (종류 전부 `CHART_FAMILY_OF` + 옵션 변형 3 — 선택 꺼짐 = 선택 단위 없음 · 색 데이터 표식은 모두 단위 있음 · 빈 선택 = scene 그대로 · 고른 key 의 표식 그대로 / 다른 단위 neutral / 단위 없는 표식 그대로 · 고른 key 의 부분 수만큼 색 표식이 남음 (연결과 독립인 기준) · DOM 칠 = Canvas scene · Canvas 기본값 = 실행 값, 규칙 3 · skyline 앞 · 옆면 · Skia primitive others 토큰 5) + `adr327FamilySelection.browser.test.tsx` 2 (Bar List 실행 값 · 기본값 · 선택 없음, Sonar 부분 key · 선택 변경) + parity 8 + HC3 호출 수 2. 원복 RED 27/28 (칠 끄기 · gradient stop · Canvas 칠 · 강조 끄기 · 선택 꺼짐에 단위 싣기 · DOM 칠 · DOM scene 이 선택을 읽음 · host 전달 · family 표식 연결 17 · DOM 만 바꾼 parity 2) — 남은 1 = parity 의 host 전달 변이 (parity 는 host 에 기본값을 props 로 넘겨 host 가 직접 읽는다 — 동등 변이, 전달은 DOM 테스트가 잡는다). 처음 판정 3 GREEN (gradient · bump 점 · skyline 면 하나) 은 테스트가 구현과 같은 연결을 읽은 탓 → 독립 기준 둘을 더해 RED. 모두 바이트 복원 (작업 트리 diff 그대로). rendering 2,745 · Chart browser 935 · a11y 274 · builder Chart unit 159/160 (실패 1 = 같은 HEAD 실패 `libraryChartSamples`, ADR-323) · type-check 6/6.
- live (2-e, `apps/builder/scripts/adr327-p2e-live.mjs` 5/5 — headed Chrome, dev 5173): Canvas 에 bar (2 시리즈) · pie · Bar List · Sankey 가 그려지고, Publish 에서 네 Chart 가 그려지며 neutral (others) 칠이 없고 (선택 · 숨김 없음 = HC1), bar 툴팁 · Bar List hover 가 그대로다. page error 0. **선택 · 숨김 기본값은 builder 에서 켤 수 없다** — Chart binding 이 `selectionMode` · `defaultSelectedKeys` · `defaultHiddenSeries` 를 받지 않아 `setFields` 가 `PROP_NOT_ACCEPTED` (binding 칸은 Phase 3 · 4 의 파일 표). 그래서 선택 · 숨김의 두 consumer 대칭은 parity 와 브라우저 테스트가 본다.
- **Phase 2 닫힘 (2026-12-02, G2 — 실행자 선언)**: 판독 = `/review` 1회 (2-d · 2-e 미커밋 범위) — MEDIUM 1 수리: family DOM host 가 강조 없는 Chart 도 선택이 비었다 → 생겼다 바뀔 때 scene 을 다시 풀었다 (`FamilySceneHost.tsx` 다시 풀기 조건을 「작성한 강조가 있음」 으로 — HC3 호출 수 테스트에 경우를 더하고 원복 RED 확인). HIGH 0. **사용자 결정 (AskUserQuestion 2026-12-02)**: (1) 「지금 닫기」 — Chart binding 칸 (`selectionMode` · `defaultSelectedKeys` · `defaultHiddenSeries`) 은 계획대로 Phase 3 · 4 에 두고, Phase 2 는 parity + HC3 + live HC1 로 닫는다. 선택 · 숨김을 Builder 에서 켜는 live 는 Phase 3 종결 조건으로 옮긴다. (2) family 종류의 시리즈 숨김 — 처음 답 「Phase 3 에서」 는 범례 토글이 Phase 3 이라는 잘못된 안내에 따른 것이라 다시 물었고, 「Phase 4 로」 (범례 토글과 함께) 로 정정. Codex 종료 리뷰는 Phase 2 동안 꺼 두었다 (다시 켜기 `/codex:setup --enable-review-gate`).

### Phase 3 (2026-12-02, G3 닫힘)

- 사용자 결정 4 = **listbox · 한 줄 순서** (AskUserQuestion 2026-12-02): 그림 영역 = `role="listbox"`, 표식 하나 = option, 방향키는 대상 순서 → 대상 안 부분 (시리즈) 순서로 한 칸씩. family 숨김은 Phase 4 로 정정 (범례 토글과 함께 — 첫 답은 잘못된 안내에 따른 것).
- **3-a 선택 · 실행 조작 (2026-12-02)**: option 순서 한 곳 (`packages/rendering/src/chart/options.ts` `chartOptions` — 두 host 가 읽는다), 규칙은 설치본 RAC 를 옮긴 순수 함수 (`chartSelection.ts` — `SelectionManager` `select` · `toggleSelection` · `clearSelection`, `useSelectableItem` toggle 방식: 실행이 있고 선택이 비었거나 고를 수 없으면 누르기 · Enter = 실행, 아니면 누르기 · Space = 선택, Enter 는 실행이 없을 때만 선택. 더블클릭 실행 없음 — toggle 방식에는 `hasSecondaryAction` 이 없다). 공용 hook (`useChartTargets` 의 `select`) 이 option · 누르기 (움직이지 않은 pointerup — 범위가 잡혀 있으면 범위가 받는다) · Space · Enter · Esc · `role="listbox"` · `aria-multiselectable` · `aria-activedescendant` · 낭독 전용 option (가리킨 것 + 고른 것 — `aria-selected` · `aria-posinset` · `aria-setsize`, 이름 = 대상 제목 + 그 부분의 툴팁 줄) 을 낸다. 상태는 `Chart.components.tsx` 가 react-stately `useControlledState` 로 가진다 (실행 값 · 기본값 — 배열 · Set · `"all"`, 알림은 `Set`). `"all"` 의 칠 = 칠할 것 없음 (모두 제 색). 실행만 있는 Chart 는 scene 입력을 `selectionMode: "single"` 로 줘 표식 key 를 낸다 (Decision 13 — 고른 key 가 없어 칠은 그대로, Canvas 는 실행을 모른다 · 보이는 차이 0).
- 의도한 것 · 차이 (3-a): (hh) bump 는 option 이 시점 × 항목이고 key = [항목] 이라 같은 key 가 시점마다 있다 — 고르면 모든 시점의 점이 「선택됨」 으로 읽힌다 (칠과 같음). (ii) 실행만 있는 Chart 도 option 이 부분까지다 (실행 key = 표식 key). (jj) Ctrl / Cmd + A (모두 선택) 는 넣지 않았다 — §6 목록에 없고 범위 선택 키와 겹치지 않게.
- 확인 (3-a): `adr327Options.test.ts` 45 (기존 7 종류 + family 37 — 꺼짐 = 대상 하나 · 켬 = 대상 → 부분 순서 · 수 · 대상 안 key 유일 · 부분 = 시리즈 순서, 두 시리즈 bar 하드코딩) · `chartSelection.test.ts` 20 (RAC 분기 표) · `adr327Selection.browser.test.tsx` 6 (HC1 role 없음 · listbox 이름 「Mon, b 6」 순번 2 / 8 · Space · 누르기 토글 · 고른 option 낭독 · Esc · single + disallowEmpty · 실행 우선 · 실행만 · Bar List). 원복 RED 10/10 (바이트 복원). Chart browser 941 · a11y 274.
- **3-b 규칙 runtime (2026-12-02)**: Chart spec 등록 (`componentInteractionSpecs.ts` — 기존 `multiSelection` · `action` concept, `RacPropsOf.Chart = Pick<ListBoxProps, …>`) · binding 칸 (`selectionMode` · `disallowEmptySelection` — 선택을 켜면 보임 · `selectedKeys` · `defaultSelectedKeys` · `defaultHiddenSeries` 는 편집기 밖, `idKey` 역할 칸은 선택을 켜면 보임) · `d2Provenance.ts` 주석 (선택 이름 = RAC ListBox) · `LIBRARY_CONTRACT_VERSION` 91. Preview runtime 이 Chart 의 선택을 제어 값으로 둔다 (`domBinding.runtime.ts` — `catalogControlledProps` · `SELECTED_KEYS`): 규칙이 고른 key 뒤 사용자 누르기가 그 값에서 이어진다 (판독 지적 — 제어가 없으면 누르기가 규칙 값을 잃었다, RED 먼저). D1 예외 = §6 닫힌 목록 · `ssot-hierarchy.md` 는 한 줄 포인터 (규칙 크기 상한 24,000 B) · 게이트 `adr327D1List.static.test.ts` 4.
- **3-c 패널 (2026-12-02)**: Interactions 값 고르기의 「Selected item」 필드 = `chartOwnerFields` (`chartItemFields` → `{key, type}` — histogram 구간 필드는 number, collection 연결 · 표본 행 둘 다).
- **3-d 대상 하나 형태의 실행 (2026-12-02, 판독 중 발견)**: key 종류 `none` (gauge · meter — 모든 행이 한 항목) 은 표식 key 가 없어 `onAction` 의 누르기 · Enter 가 아무것도 안 했다 (계획의 「key `""` → 합친 행」 과 어긋남). → `chartWholeActionKey` (rendering `selection.ts`) 가 그 Chart 에 실행 key `""` 를 주고, `chartPress` 는 key 없는 option 을 RAC 의 고를 수 없는 항목 (`canSelectItem` false) 처럼 다룬다 — 누르기 · Enter = 실행, Space = 없음, 선택은 그대로 (칠 0). 원복 RED 2/2 (바이트 복원).
- 의도한 것 · 차이 (3-b ~ 3-d): (kk) spec 등록 자체는 When 행으로 잡히지 않는다 — 원복 변이 `spec-no-selection` 이 When 행에서 GREEN 이어서 패널 표면 테스트 (`adr327ChartSurface.test.ts` — `resolveTriggers` · `resolveCapabilities`) 를 더했다. (ll) 중복 key 경고의 표시 면은 Phase 6 (사용자 결정 2026-12-02): `rows.duplicateKey` 는 scene `diagnostics` 에만 있고 Builder 패널 · Canvas · Publish 에 Chart 경고를 보이는 면이 없다 (Phase 1 의 role 경고도 같다 — 패널 쪽 소비자 0). (mm) `!item` 문법은 `!item.<key 인자>.<필드>` (`!item.keys.name` · `!item.key.count`) — 막대 대상의 group 항목은 group 열 (이름 · 값) 만 싣는다.
- 확인 (3-b ~ 3-d): 원복 RED 3-b 5 (`spec-no-selection` 은 When 행 GREEN → 표면 테스트로 RED) · 3-b2 2 · 3-d 2, 모두 바이트 복원. 단위: `chartOwnerFields.test.ts` 3 · `adr327ChartSurface.test.ts` 2 · `adr327ChartActionItem.test.tsx` 3 (Preview 경로 — histogram 표본 · collection 연결 · Meter) · `chartSelection.test.ts` 21 · When 행 Chart 2 · reach 「Chart selectItem」 · 라벨 표 75. 회귀: Chart browser 942 · rendering chart 1,965 · Interactions 패널 · Preview 묶음 417 / 423 (실패 6 = EventCalendar 4 · 76 type — ADR-323 다른 세션, `Cascader.onChange` — 같은 파일의 `Cascader.onOpenChange` 행 뒤에 돌 때만 실패하고 단독으로는 통과, 테스트 파일을 HEAD 판으로 되돌려도 같다: 이 Phase 의 테스트 변경과 무관, 원인은 미확인).
- live (`apps/builder/scripts/adr327-p3-live.mjs`, Playwright Chrome headless · throttle 없음 · Builder 5173 → Publish) 13/13: (8) 선택 칸 5 이 받아짐 · (7) HC1 규칙 · 선택 없는 Chart 는 role 없음 · (11) 숨김 기본값 [B] — Publish 막대 6 중 4, Canvas 도 B 를 빼고 범례 B 를 흐리게 (스크린샷 — Phase 2 가 넘긴 Builder live) · (4) `idKey = type` 기본값 [「B」] — 같은 값의 두 점이 같이 선택 (Canvas 스크린샷도 두 점만 제 색) · (1) Chart 선택 → 변수 → Table 거르기 (User 3 한 행) · (2) Table 선택 → 변수 → 산점도 선택 · (3) `idKey = name` + `!item.keys.name` · (10) Table 의 key = `fieldMap.value` (name) + `!event.keys` → `idKey = name` 산점도가 따름 (h3) · (6) histogram 실행 → `!item.key.count` (누르기 · Enter) · (9) Meter 실행 → `!item.key.score` = 210 (합친 행) · (12) 접근성 트리 (CDP `Accessibility.getFullAXTree`) — focus 한 listbox (multiselectable) · option 이름 「30, series 30」 · 같은 key 두 점을 Space 로 같이 풀면 `selected` false · (13) User 1 막대 위 빈 띠 누르기 · 막대 오른쪽 버튼 → 이동 없음 · (5) 툴팁 끈 Chart 의 누르기 · Enter → 페이지 이동 · page error 0. 패널 (chrome-devtools-mcp, Builder): histogram Chart 의 값 고르기 「Selected item」 = binStart · binEnd · count (number) · Collection 의 「Key」 · Behavior 의 「Disallow empty selection」 이 선택을 켜면 보이고 끄면 사라짐.
- 판독 (Phase 3 1회, 실행자): merge 를 막을 문제 0 — `chartPress` 를 설치본 `useSelectableItem` toggle 분기 (`onPressStart` · `onPress` — Enter + 실행 + 선택 있음 = 아무것도 아님 포함) 와 줄 단위 대조. 판독 중 3-d 를 찾아 고쳤다.
- **3-e Codex 종료 판독 수리 (2026-12-02)**: (1) 막대 Chart 의 대상은 범주 띠 전체 (높이 = 그림 영역) 이고 막대는 그 안의 부분이라, 띠의 빈 자리를 누르면 부분을 못 맞혀도 대상의 첫 option 이 선택 · 실행됐다 → 누르기는 부분이 있는 대상이면 부분 (그린 막대 · 조각 · 점) 을 맞혀야 한다 (가리키기 · 툴팁 단위는 그대로 띠). (2) 오른쪽 · 가운데 버튼도 누르기였다 → 주 버튼만 (react-aria `usePress` 와 같다). (3) 실행 key 만 있는 option (대상 하나 형태) 이 `aria-disabled` 로 나갔다 → 실행할 수 있으면 붙이지 않는다. (4) 선 · 면 · radar 의 점 부분은 띠 안 어디서나 가장 가까운 점을 맞힌 것으로 쳐서, 점에서 먼 자리를 눌러도 실행됐다 (두 번째 Codex 종료 판독) → 누르기는 점 둘레 안만 — 점 부분이 그린 반지름 (`ChartTargetPart.r` = `ChartMetrics.pointRadius`, 선 · 면 · radar) 을 싣고 판정 거리 = 반지름 + 12px (세 번째 Codex 종료 판독 — 처음 수리는 반지름을 빠뜨렸다). 가리키기는 그대로 띠 안 가장 가까운 점. **의도한 판정 (사용자 결정 2026-12-02 — 「1번」, 네 번째 Codex 종료 판독 「그린 점의 크기 · 표시 여부와 판정이 어긋난다」 에 대한 답)**: 선 · 면의 누르기 단위는 점을 그렸는지와 관계없이 꼭짓점 둘레 (반지름 + 12px) 다. 가리키면 그 꼭짓점이 hover 점 · 툴팁으로 먼저 보이므로 누르는 대상은 보이는 대상이다. 대안 — 보이는 점만 (점을 끈 선은 마우스로 못 고름) · 선 굵기 둘레 (과녁이 좁고 겹친 선에서 오인) — 은 편의성이 낮아 기각. 판독 라운드는 상한 (판독 1 + 수리 검증 1) 을 넘어 실행자가 사용자 결정으로 닫는다. 회귀 `adr327Selection.browser.test.tsx` 「누르기는 그린 막대만 · 주 버튼만」 + Meter option 의 `aria-disabled` 없음 + 「선 Chart — 누르기는 그린 점 둘레만」 + `adr327PressReach.test.ts` 2 (반지름 20 의 점 · scene 의 점 부분 반지름), 원복 RED 6/6 (바이트 복원) · Chart browser 944 · rendering chart 1,965. 부분이 없는 대상 (histogram 구간 · Bar List 행 · Meter) 의 누르기 단위는 가리키기와 같은 띠 — 그 띠가 항목 하나다.
- 닫힘 (사용자 결정 2026-12-02): VoiceOver 청취 확인은 ADR 최종 완료 (Phase 6 종결 live) 로, 중복 key 경고의 표시 면은 Phase 6 으로 넘겼다. 판독 1회 (실행자, HIGH 0) + Codex 종료 판독 수리 (3-e) → G3 닫힘.

### Phase 1 (2026-12-02, G1 닫힘)

- 사용자 결정 2 = **권장안** (AskUserQuestion 2026-12-02). 묻기 전 Table 의 같은 경우를 확인했다 (`loadAll`): 상한 초과 = 행 0 + 알림, 끝을 알 수 없음 = 받은 행을 알림 없이.
- **범위 조건 (Decision 10a · F4)**: `dataBinding.ts` `recordRowsOf` — `"records"` 읽기가 범위의 `where` · `search` 를 `"items"` 와 같은 평가 (`keptRowOrder`) 로 거르고 원본 순서를 지킨다 (정렬 · fuzzy 순위는 Chart 에 적용하지 않음). 서버가 상태를 받아 답한 행은 조각이 이미 빠져 온다 (`servedSlicesOf`).
- **행 key (Decision 4 · F7)**: 같은 함수가 행마다 collection 기본 key (`getItemKey` + key 필드, 번호 없음) 를 낸다 → resolver 가 `props.dataKeys` 로 싣는다 → `selection.ts` `chartRowKeys` 가 `idKey` 열 → `dataKeys` → `id` · `key` · `value` → `row-N`. 중복 진단 `rows.duplicateKey` 는 `idKey` 를 고르거나 선택을 켠 Chart 만 (HC1). 역할 `idKey` 는 어느 형태의 역할도 아니고 패널 칸은 감춰져 있다 (`visibleWhen` 의 형태 목록이 빔 — Phase 3 이 선택과 같이 연다). ADR-312 의 역할 이름 문법에서 `idKey` 는 핵심 넷처럼 RSC 이름이라 예외 (`adr312Roles.test.ts`).
- **key · 항목 (Decision 3 · 5)**: `packages/rendering/src/chart/selection.ts` — `chartSelectSpec` (단위 표 §3 을 코드로 — fixture 가 44 종류 × 형태마다 대조), `chartTargetSelectKey` (대상의 원본 행이 한 표식일 때만 — 띠 · 노드 · 가지는 없음), `chartItemsOf` · `chartItemFields`. 대상의 `selectKey` 와 histogram 구간의 `item` 은 `selectionMode` single · multiple 일 때만 싣는다 (HC1 — `onAction` 조건은 Phase 3). `!item` provider = `catalogPreviewInteractions.ts` `itemsContext` 의 Chart 가지 → `chartItems.ts` (record 의 `data` + `drawnTargets.ts` — DOM host 가 그린 대상을 행 배열로 기억). 대상 하나 형태의 `onAction` (key `""` → 빈 key 목록) 은 합친 행 하나.
- **전체 읽기 (Decision 9 · F11)**: `catalogPreviewSession.ts` — 그려진 Chart 가 collection 자기 목록을 읽으면 `loadsWhole` (`chartReadsWhole`). Chart 만 전체가 필요하면 상한 초과 · 진행 안 됨을 collection 전체가 아니라 Chart 만 거부 (`refuseCharts` — 다른 목록의 첫 쪽 · cursor 유지, reload 때 지움). 다른 보기와 나뉜 Chart 의 보기 목록은 모든 쪽을 받아 한 번에 게시 (`wholePages.ts` `catalogCompletePages` — `eventCalendarQuery.ts` 의 일정 완결 함수를 중립 모듈로 옮겨 같이 씀, 일정 쪽 동작 · 문구 그대로). 「끝을 알 수 없음」 · 거부는 `CatalogBoundRows.notice` → `props.dataNotice` → Chart DOM 의 `role="status"` 글자 (Chart 의 글자색 · 축 글자 크기, 오른쪽 아래 — 처음 오른쪽 위에 두어 막대와 겹친 것을 live 스크린샷으로 보고 옮김). Canvas 는 작성 행을 그린다 (로딩 상태와 같은 설계된 비대칭).
- 실행 전용 prop 의 함정: `toRacProps` 는 `accepts` 키만 DOM 에 넘긴다 — `dataKeys` · `dataNotice` 를 `editorHidden` accepts 로 두었다 (live 1 회차에서 알림이 record 에만 있고 DOM 에 없어 발견 — jsdom 테스트는 record 만 봤다).
- 범위 1.5 배 이상 · 넘긴 것 (사후 보고 — adr-writing): 파일 표의 5 자리 외에 resolver · Chart DOM 셋 · binding · `wholePages.ts` · `drawnTargets.ts` · histogram 을 고쳤다. `ChartTarget.selectKey` 는 대상이 한 표식인 종류만 — 띠의 부분 · 노드 · 가지 · columns key 는 Phase 2, `onAction` 조건 · `idKey` 칸은 Phase 3, Builder 패널 안내 · 알림 번역은 Phase 6 (§7 각 Phase 에 적음).
- 확인: 원복 RED 6/6 (`red327p1.sh` 범위 조건 · key, `red327p1b.sh` Chart 전체 읽기 · Chart 한정 거부 · 알림 · 보기 목록 완결 — 각각 `cmp` 바이트 복원). fixture `adr327SelectionUnits.test.ts` 147 · `adr327Contracts.test.ts` 14 · `adr327ChartWholeRead.test.tsx` 5 · `adr327ScopeConditions.test.tsx` 3 · browser `adr327ChartItems.browser.test.tsx` 1 (그린 histogram 구간 = `!item`, oracle 손계산) · Chart browser 묶음 915/915 (HC1 — DOM host = scene) · rendering 2,628 · `codex:preflight` 통과 · type-check 6/6. builder unit 의 실패 31 은 이번 변경 전부터 있던 일정 · Gantt (`schedulePreset` `PROP_NOT_ACCEPTED`, Column 시간축 provenance) · Library 경로 — 변경 파일과 겹치지 않음.
- **판독 1 (Codex, 2026-12-02) — HIGH 7 · MEDIUM 3, 모두 재현 → 수리** (`adr327ChartWholeReadRepair.test.tsx` 8 · `adr327Contracts.test.ts` 3, 원복 RED 11/11 — `red327p1d.sh`, 바이트 복원 확인):
  - H1 Chart 자신의 보기가 로컬 실행 (계산 필드) 이면 「다른 목록의 전체 읽기」 로 분류돼 상한 초과에 옆 목록까지 비웠다 → 보기마다 Chart 아닌 독자 표시 (`others`) — `viewLoadsAll(…, forOthers)` 가 Chart 만 읽는 보기를 Chart 의 전체 읽기로.
  - H2 보기 없는 쪽 번호 endpoint (`suffix` · `pageSize`) 가 다음 쪽 번호를 싣지 않아 첫 쪽만 반복 요청 (Table 의 「더 보기」 도 같은 길 — 그전부터 있던 결함) → `pageOnlyRequest`.
  - H3 다른 목록이 한 응답으로 받은 10,001 행을 나중에 연결한 Chart 가 그대로 그렸다 → 행 수가 상한을 넘으면 늘 거부.
  - H4 실패한 쪽을 「더 보기」 가 다시 받아도 Chart 는 거부로 남았고, 네트워크 오류를 「Too many rows」 로 말했다 → 알림을 넷으로 (`refused` 상한 · `failed` 쪽 실패 · `loading` 읽는 중 · `incomplete` 끝 모름), 쪽이 오면 실패 거부를 지우고 나머지를 다시 읽는다.
  - H5 다음 쪽을 기다리는 동안 부분 합이 완성처럼 보였다 → 남은 쪽이 있으면 `loading` (「Loading every row…」), 아직 게시 전인 보기 목록도.
  - H6 묶은 보기 결과 행의 key 가 `row-N` (응답 순서) → 묶음 열 값의 JSON (Decision 4 — 수리 검증에서 `groupedRowKey` 로 다시 고침, 아래).
  - H7 시리즈를 비운 단일 시리즈 Chart 의 `!item` 이 비었다 → group key 는 채운 역할의 열만 (`groupColumns`).
  - M1 total 과 같은 행 수 (꽉 찬 마지막 번호 쪽) 를 상한 초과 · 진행 없음으로 거부 → total 에 닿으면 끝 (`loadAll` · `catalogCompletePages`).
  - M2 Chart 의 보기 목록을 읽는 중 무관한 편집이 같은 조회를 처음부터 다시 보냈다 (HC5) → 시작 때 `whole` 표시.
  - M3 행 단위 Chart 의 `!item("all")` 에 그리지 않은 행 (지도 밖 점) → 그린 대상의 행만.
- **종료 판독 (Codex stop-time)**: 같은 보기를 Chart 와 ListBox 가 공유하고 보기가 나뉘면 Chart 의 상한이 공유 목록을 실패시켜 ListBox 까지 비웠고, ListBox 가 먼저 받은 보기에 나중에 연결한 Chart 는 첫 쪽만 그렸다 → 완결 실패는 Chart 만 (`chartRefused`, 첫 쪽은 다른 독자에게), Chart 가 합류하면 다시 요청 (`whole`). `adr327ChartWholeRead.test.tsx` 7 (원복 RED 2/2 — 첫 시도는 빈 목록의 「No results」 도 `role="option"` 이라 oracle 이 가리지 못해 글자로 판정하도록 고침).
- **수리 검증 1 (Codex, 2026-12-02) — HIGH 7 · MEDIUM 4 재현. HIGH 7 · MEDIUM 3 수리, MEDIUM 1 기각** (판독 상한에 닿아 다음 판독 없이 원복 RED + live 로 닫음 — review-loop-closure §1). `adr327ChartWholeReadRepair.test.tsx` 8 · `adr327Contracts.test.ts` 4 · browser 1, 원복 RED 14/14 (`red327p2.sh`, 바이트 복원 확인):
  - HIGH (M1 수리의 구멍) 이미 요청한 cursor 를 다시 내는 쪽이 같은 행을 반복해도 행 수가 total 에 닿으면 완성으로 게시했다 (서울 두 번) → `catalogCompletePages` 는 반복 cursor 를 total 판정 전에 실패로.
  - HIGH (H2 수리의 구멍) 보기 없는 쪽 번호 endpoint 의 **첫** 요청에 `_limit` 이 없어 서버 기본 크기로 답하고 다음 쪽 판정이 틀렸다 → `pageOnlyRequest` 가 첫 쪽에도 `_page=1&_limit=N`.
  - HIGH (H3 · H4) 세션 자기 목록이 없을 때 (첫 응답 전) Builder 의 행 10,001 을 알림 없이 그렸고, 첫 요청이 실패해도 Builder 행을 조회 결과처럼 그렸다 → 자기 목록이 없어도 상한 검사, 불러오기 오류 (`loadingState error`) · 공유 보기의 실패는 `failed`.
  - HIGH (H4) 마지막 쪽이 실패한 뒤 「더 보기」 로 온 경우 거부를 지우기 전에 화면을 갱신해 Chart 가 `failed` 로 남았다 → 지우고 나서 게시.
  - HIGH (H4 · 종료 판독) 나뉜 보기 목록의 쪽 실패 뒤 ListBox 의 「더 보기」 가 쪽을 받아도 `chartRefused` 가 남았다 → `loadMoreView` 성공이 실패 거부를 지우고 그 목록을 다시 전체로 읽는다 (그동안 행 유지 · 「loading」).
  - HIGH (H5 · 종료 판독) 이미 첫 쪽이 있는 보기에 Chart 가 합류하면 남은 쪽을 받는 동안 첫 쪽을 알림 없이 그렸다 → 합류 때 Chart 를 다시 읽어 「loading」.
  - HIGH (H6) 묶은 뒤 거르기 · 정렬만 하는 보기를 이어 붙이거나 참조 경로 (`teamId.name`) 로 묶으면 key 가 `row-N` 으로 떨어졌다 → `groupedRowKey`: 사슬에서 마지막으로 묶는 보기의 묶음 열, 열 이름은 원본 schema 의 id (서버 응답) 또는 결과 schema 의 묶음 필드 순서 (여기서 실행 — 참조 경로는 `teamId.name`).
  - MEDIUM 쪽 번호 endpoint 의 「더 보기」 가 다음 쪽을 묻지 않았다 (`pages()` 가 `pageSize` 를 쪽 선언으로 안 셈) → 셈.
  - MEDIUM Chart 와 ListBox 가 같은 계산 필드 보기를 읽어 상한을 넘으면 Chart 가 「May show part」 → collection 의 `viewRefusals` 를 Chart 알림도 읽어 「refused」.
  - MEDIUM 표식을 하나도 못 그린 지도 (모든 점이 범위 밖) 의 `!item("all")` 이 그 행을 냈다 → host 가 빈 scene 을 「대상 없음」 으로 기억, 툴팁을 켠 Chart 는 빈 대상이면 항목 없음. 툴팁을 끈 Chart 는 대상을 만들지 않으므로 지금처럼 모든 행 — Phase 2 (선택용 대상) 로 넘김.
  - **기각** MEDIUM (loadAll M1) 마지막 응답이 요청한 cursor 를 그대로 돌려주면 서로 다른 4 행을 다 받아도 `failed`. 같은 모양 (요청 cursor 반복 · total 도달) 이 위 HIGH 의 중복 쪽과 구별되지 않는다 — 중복 행을 완성으로 그리는 것보다 실패를 알리는 쪽을 택했다 (`catalogCompletePages` 도 같은 규칙).
- **종료 판독 2 (Codex stop-time)**: 같은 cursor 를 반복하는 서버로 Chart 가 거부된 뒤 「더 보기」 가 같은 쪽을 다시 붙이면, 거부를 지우고 다시 시작한 전체 읽기가 중복 행 수로 total 에 닿아 완성으로 그렸다 → 「더 보기」 가 거부를 푸는 것은 쪽을 받지 못한 경우 (`incomplete`) 만 — 진행 없음 (`noProgress`) · cursor 를 실을 자리 없음은 다시 받아도 고쳐지지 않는다. 이어서 (종료 판독 3) 받지 못한 쪽이 「더 보기」 로 오면서 요청한 cursor 를 그대로 내면 (같은 쪽 반복) 거부를 풀지 않고 `noProgress` 로 바꾼다 — 재시도로 푸는 조건은 「받지 못한 쪽 + cursor 가 나아감」. 종료 판독 4: 재시도한 쪽이 전에 거쳐 간 cursor (첫 쪽의 다음) 를 내도 같다 — 거쳐 간 cursor 를 전체 읽기 한 번의 지역 집합이 아니라 collection 의 자기 목록마다 첫 쪽부터 기억한다 (`cursorsVisited` — `loadAll` 과 「더 보기」 가 같이 쓰고 첫 쪽에서 지움). 테스트 3 (원복 RED 3/3 — `red327p3.sh` · `red327p4.sh` · `red327p5.sh`, 바이트 복원). 나뉜 보기 목록은 「더 보기」 뒤 목록 전체를 다시 읽고 `catalogCompletePages` 가 반복 cursor 를 다시 잡아 중복이 게시되지 않는다.
- live `apps/builder/scripts/adr327-p1-live.mjs` 6/6 (수리 검증 뒤 5 · 6 추가, 종료 판독 2 수리 뒤 다시 6/6) — Playwright Chrome headless · throttle 없음 · DPR 1 · dev 5173, 로컬 http 서버 (CORS). Publish: FilterBar 시작 조건 type = B → Table User 3 · 4 = Chart 범주 User 3 · 4 (oracle = Table) · cursor endpoint (2 행씩 · total 5) → Chart 범주 5 · 요청 `/orders` · `?page=2` · `?page=3` · 끝 모름 endpoint → 범주 2 + 「May show part of the data」 · page error 0 · 쪽 번호 endpoint (Page size 2, 서버 기본 1) → 범주 5 · 요청 `?_page=1&_limit=2` · `2` · `3` · 늘 500 인 endpoint → 「Could not load every row」.
