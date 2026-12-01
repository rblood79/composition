# ADR-327 breakdown — Chart 상호작용 표면

> 본문: [327-chart-interaction-surface-selection-state.md](../327-chart-interaction-surface-selection-state.md). 실측 기준 HEAD `eb998fd29` (2026-12-01). 줄 번호는 Phase 0 에서 다시 대조한다 — 다른 세션의 reaviz 작업이 같은 파일을 고치는 중이다.

## 1. 전제 점검 (fork 4 질문)

사용자가 이번 요청으로 직접 지시한 새 ADR 이다 (본문 Status). 기존 ADR 의 분리가 아니라 빈 표면을 채우는 ADR 이고, ADR-315 · 320 의 결정 하나 (검색의 자리) 를 고친다.

1. **base / 응용**: base = ADR-280 (concept → registry) · ADR-312 (역할 · 형태 · 행 정책) · ADR-320 (범위 트리) · ADR-325 (저장소). 이 ADR 은 그 위의 응용이다 — base 의 구조를 바꾸지 않고 Chart 를 올린다.
2. **schema 직교성**: 새 prop 은 Chart 노드의 평탄 prop 뿐이다 (ADR-312 Decision 3 「평탄 key」 와 같은 모양). 변수 · 규칙 · 보기 · 범위 트리의 schema 는 그대로다. 범위 트리에는 조건 id 하나 (`table-search`) 가 들어갈 뿐 모양은 `ViewCondition` 그대로다.
3. **선행 전제 reverse 검증**: 「Chart 는 collection 과 같은 길로 읽는다」 (ADR-194 · 312) 를 그대로 쓴다 — `catalogBoundRows` 한 곳 (`dataBinding.ts:213`). 뒤집히는 전제는 「검색은 Table 의 조각」 (ADR-315) 하나이고 사용자 답 3 이 그 근거다. 「Chart 에는 행마다 반복할 항목 노드가 없다」 (ADR-312) 는 유지한다 — 표식은 노드가 아니라 scene 의 대상이다 (대안 D 기각).
4. **판독 전 확정**: 위 셋은 사용자 답 1 ~ 4 로 확정이다. 판독은 본문 정합만 본다.

## 2. 코드 사실 → 바꿀 자리

| 사실 | 지금                                                                                      | 바꿀 것                                                                                | Phase |
| ---- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | :---: |
| F6   | `componentInteractionSpecs.ts` 에 Chart 없음                                              | `Chart: { concepts: [multiSelection, action, chartSeriesVisibility, chartHighlight] }` |   3   |
| F7   | `boundRowsOf` 의 `"records"` 가지 — `key: String(index)` (`dataBinding.ts:1211-1213`)     | `"items"` 가지와 같은 key 함수. 행 번호는 그대로 순서로 남는다                         |   1   |
| F8   | `itemsContext` → `itemsByKeys(collectionId, keys)` (`catalogPreviewInteractions.ts:1342`) | owner 가 Chart 면 그 Chart 의 표식 항목 provider                                       |   1   |
| F9   | 숨김 prop 없음 · `highlight` 는 작성값                                                    | `hiddenSeries` · `defaultHiddenSeries` · `legendToggle` · `highlight` state            |   4   |
| F10  | 기존 7 종류 = `TooltipScene.bands` (범주 띠), family = `ChartScene.targets`               | 기존 7 종류도 `targets` 를 낸다. DOM host 둘이 같은 hook 으로 hover · 키보드 · 선택    |   2   |
| F11  | `loadsWhole` 에 Chart 없음 (`catalogPreviewSession.ts:2681`)                              | 재현되면 `chartReadsWhole` 추가                                                        | 0 · 1 |
| F12  | 검색 = Table 자기 조건 (`tableStateQuery.ts:68-75`)                                       | 범위에 든 Table 은 범위 트리 root 조건으로 (`filterScopeSession.ts` `assign`)          |   5   |

## 3. 선택 단위 · key · 항목 (43 종류)

행 정책 (`CHART_FORMS` — `roles.ts:246`, 2026-12-01 출력) 이 기본이고 이 표가 정본이다. Phase 0 이 fixture (`adr327SelectionUnits.test.ts`) 로 고정한다 — 종류를 더하면 표도 고쳐야 통과한다.

key 종류:

- **row** — 표식 = 원본 행 하나. key = collection 의 행 key (연결 안 한 Chart 는 행 번호). 항목 = 그 행.
- **group** — 같은 키 역할 값의 행을 합친 표식. key = 키 역할 값의 JSON 배열 (`seriesIdentity()` 와 같은 방식). 항목 = 키 역할 열 + 더한 값.
- **derived** — 계산 표식. key = 표식 id. 항목 = 계산 값. 원본 행은 `ChartTarget.rows`.

| 종류                                                                                  | 형태 · 정책                           | 선택 단위                          | key                           |
| ------------------------------------------------------------------------------------- | ------------------------------------- | ---------------------------------- | ----------------------------- |
| bar · line · area · radar · sonar · radialArea · stream · skyline · marimekko         | group: sum [dimension, color]         | 표식 하나 (범주 × 시리즈) — 결정 1 | group                         |
| 위 종류의 columns 형태                                                                | columns: sum [dimension]              | 표식 하나 (범주 × 값 열)           | group — [범주, 열 이름]       |
| pie · radial                                                                          | sum [dimension, color]                | 조각 · 고리                        | group                         |
| scatter · radialScatter · map · waterfall · candlestick · parallel                    | row                                   | 점 · 단계 · 봉 · 선                | row                           |
| beeswarm                                                                              | sample (점 = 행)                      | 점                                 | row                           |
| lollipop · segmented · waffle · funnel · bubble · barList · pareto · venn · wordCloud | sum [dimension]                       | 항목                               | group                         |
| bullet · dumbbell                                                                     | sum [dimension]                       | 항목 (행 띠)                       | group                         |
| sparkline                                                                             | sum [dimension]                       | 점 (범주)                          | group                         |
| bump · slope                                                                          | sum [dimension, color] · pair [color] | 선 (항목) — 점이 아니라 선         | group — [color]               |
| heatmap                                                                               | sum [dimension, rowField]             | 칸                                 | group                         |
| calendar                                                                              | sum [dimension]                       | 날짜 칸                            | group                         |
| histogram                                                                             | sample · binned                       | 구간 막대                          | derived (구간 시작 · 끝)      |
| box · ridgeline                                                                       | sample                                | 상자 · 능선 (범주)                 | group — [범주]                |
| treemap · sunburst                                                                    | sum [pathFields]                      | 노드                               | group — 경로 값               |
| sankey · chord                                                                        | sum [sourceField, targetField]        | 노드 + 흐름 (두 종류의 대상)       | group — [이름] · [출발, 도착] |
| gauge · meter                                                                         | sum [dimension] · []                  | 없음 — `onAction` 만               | —                             |

규칙:

- 예산이 만든 「기타」 묶음 (`CHART_OTHERS_COLOR_INDEX`) 과 집계 bucket 은 선택 대상이 아니다 (R4).
- 창 (window) 밖 표식의 key 는 선택에 남는다 — 그리지만 않는다.
- `selectionMode: "none"` 이면 대상은 hover · 키보드만 한다 (지금과 같다).

## 4. 데이터 경로

### 4.1 행 key (Decision 4)

- `boundRowsOf` 의 `"records"` 가지가 `"items"` 가지의 key 계산 (`resolveFieldRoles` → key 필드, 중복이면 번호 붙임) 을 같이 쓴다. `values` 는 지금처럼 원본 필드 그대로다.
- 묶은 보기의 결과 행: key = 묶음 열 값의 JSON.
- Chart 모델은 key 를 행과 나란히 든다 (`ChartDataModel` · family 입력). `ChartTarget.rows` (행 번호) 는 그대로 — 뷰 상태 · 범위 선택이 읽는다 (R3).
- `ChartTarget` 에 `selectKey?: string` 을 더한다 — §3 의 key. 없으면 선택 대상이 아니다.

### 4.2 `!item` provider (Decision 5)

- `CatalogPreviewInteractionsOptions` 에 `chartItems?: (recordId, keys) => readonly unknown[] | undefined` 를 더하고, `itemsContext` 가 owner type 이 Chart 면 이것을 먼저 쓴다.
- 구현은 Chart DOM 이 그린 모델에서 읽는다 — 그린 표식의 항목 (row: 원본 행 · group: 합친 행 · derived: 계산 값). 세션이 Chart 모델을 다시 계산하지 않는다.
- `"all"` = 그린 표식 전부의 항목.

### 4.3 전체 읽기 (Decision 9)

- Phase 0 재현: cursor 로 페이지를 나누는 endpoint collection 에 보기 없이 Chart 를 연결 → 합계가 첫 페이지 것인지 본다.
- 재현되면 `loadsWhole` 에 `chartReadsWhole(collectionId)` — 그 collection 을 연결한 그려진 Chart 가 있고, 그 Chart 의 보기가 서버에서 묶기 · 집계를 끝내지 않을 때. 상한 · 알림은 `loadAll` 의 것 (Table 과 같다 — 결정 2).

### 4.4 범위 검색 (Decision 10)

- `CatalogTableController` 가 검색을 쓸 때: Table 이 FilterBar 범위에 들어 있으면 `filterScopeSession.assign` 으로 root 조건 `table-search` (`contains` · 검색 열 — 결정 5) 를 넣고, 아니면 지금처럼 Table 상태에 둔다.
- Table 은 범위 트리에서 `table-search` 를 읽어 검색 칸에 보여 준다 — 값은 한 곳 (ADR-320 HC3 「트리가 범위의 한 값」).
- `catalogJudgeFilterItems` 가 거부하면 (R5) 범위에 올리지 않고 Table 자기 조건으로 남긴다. 「적용하지 못한 조건」 알림은 기존 것.
- `tableStateQuery.ts` 의 「검색 조건, 그 다음 범위 트리」 순서: 범위에 올린 검색은 트리 안에 있으므로 앞의 조건을 만들지 않는다 (중복 금지).
- 후보 값 보기 (`evaluate.ts:563-575`) 는 `VIEW_SEARCH_CONDITION` 을 지금처럼 남긴다.
- 브라우저 기억 (`REMEMBERED_SLICES` — `tableState.ts:123`) 은 검색을 기억하지 않는다. 그대로.

## 5. scene · 칠

- `ChartProps` 에 더하는 것: `selectionMode` · `defaultSelectedKeys` · `disallowEmptySelection` · `defaultHiddenSeries` · `legendToggle`. 실행 값 `selectedKeys` · `hiddenSeries` 는 scene 계산의 **입력 인자** 로 준다 (prop 과 같은 모양 — DOM 은 실행 값, Canvas 는 기본값).
- 선택: 선택이 비어 있지 않으면 선택 밖 표식의 색 자리를 neutral 로 (`highlightGrid.ts` 의 `dimmed` · `seriesIndex −1` 과 같은 자리 — 결정 3). 작성한 `highlight` 와 겹치면 선택이 이긴다.
- 숨김: 숨긴 시리즈를 격자에서 뺀 뒤 layout 을 푼다 (축 범위가 남은 시리즈에 맞는다 — React Spectrum Charts `hiddenSeries` 와 같다). 범례 항목은 남기고 흐리게 그린다.
- 재계산 범위 (HC3): 선택은 layout 뒤 단계 — 축 · 눈금 · 표식 자리는 다시 풀지 않고 색 자리만 바꾼다. 숨김은 layout 부터 다시 푼다 (드문 조작).
- family 종류는 family 모듈이 `selected` 집합을 받아 같은 규칙으로 칠한다 (`families/types.ts` 입력에 추가).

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

- F1 ~ F12 줄 번호 재대조 (reaviz 작업 커밋 뒤).
- live: 「Table 행 선택 → 변수 → Chart 의 보기 조건」 을 지금 어휘로 만들어 실행 (F2 · F3 의 조합 확인).
- live: F11 재현 (§4.3).
- §3 표 fixture — 43 종류 전부 (형태마다).
- 시제품 R1: 기존 7 종류 한 종류 (bar) 에서 `targets` 를 내고 Recharts hover 를 끈 채 hover · 방향키 · 툴팁이 지금과 같은지.
- 시제품 R5: 묶은 보기를 읽는 Chart 와 Table 을 한 범위에 두고 검색 조건을 `assign` — 판정 결과 확인.
- 코드 뷰 (ADR-285) · 패널이 새 prop · handler 를 받는 자리 조사.
- 사용자 결정 1.

### Phase 1 — 데이터 (G1)

| 파일                                                                           | 변경                                  |
| ------------------------------------------------------------------------------ | ------------------------------------- |
| `packages/shared/src/catalog/runtime/dataBinding.ts`                           | `"records"` key = collection key      |
| `packages/rendering/src/chart/types.ts` · `model.ts` · `families/rowPolicy.ts` | 행 key 전달 · `ChartTarget.selectKey` |
| `packages/shared/src/catalog/runtime/catalogPreviewInteractions.ts`            | `chartItems` provider                 |
| `packages/shared/src/catalog/runtime/catalogPreviewSession.ts`                 | `chartReadsWhole` (재현 시)           |

- 회귀: 행 key 원복 RED · 기존 Chart snapshot 차이 0 (HC1) · 뷰 상태 (창 · 확대) 테스트 그대로.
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

| 파일                                                            | 변경                                                  |
| --------------------------------------------------------------- | ----------------------------------------------------- |
| `packages/shared/src/interactions/componentInteractionSpecs.ts` | Chart spec · `RacPropsOf.Chart = ChartSelectionProps` |
| `packages/shared/src/components/Chart.components.tsx`           | 선택 prop · handler 전달                              |
| host 두 파일                                                    | 클릭 · Enter · Space · Esc · ARIA (§6)                |
| `packages/shared/src/catalog/bindings/Chart.binding.ts`         | `selectionMode` · `disallowEmptySelection` 칸         |
| `packages/shared/src/catalog/document/types.ts`                 | `LIBRARY_CONTRACT_VERSION` +1                         |
| `.claude/rules/ssot-hierarchy.md`                               | D1 예외 목록                                          |

- live: Chart 선택 → 변수 → Table 거르기, Table 선택 → 변수 → Chart 선택 (row 종류 — 같은 key), `onAction` → 페이지 이동.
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
- HC5: 검색 한 번의 요청 수 = 보기 수.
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

- 데이터 모양 변경 (reaviz `{ key, data }` · React Spectrum Charts `idKey` prop) — collection 의 행 key 를 쓴다.
- `ChartPopover` (표식 선택 시 뜨는 popover) — 선택 → 변수 → Popover 를 규칙으로 만든다.
- brush 범위를 변수로 내보내기 — 범위 선택은 실행 상태로 남는다 (ADR-306 Phase 6).
- Chart 안 집계 종류 추가 (count · 평균) — 보기 (ADR-284) 의 것.
