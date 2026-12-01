# ADR-327: Chart 상호작용 표면 — 선택 · 실행 · 시리즈 숨김을 state 로, 행 key · 전체 읽기 · 범위 검색

## Status

Proposed — 2026-12-01

- **사용자 요청: `/create-adr` (2026-12-01)** — 같은 날 대화에서 방향을 정한 원문:
  - 「우리는 chart만 봐야 하는 것이 아니라 data패널의 table -> collection -> table컴퍼넌트에서 사용, chart컴퍼넌트에서도 사용 되어야한다」
  - 「대시보드 에서만 연결 한다고 판단 하면 안된다. Table ↔ Chart 연동은 state 상태값으로 하면 되지않나」
  - 「우리차트의 빈부분을 이제 채워 줄수있는 설계를 할수있겠나?」
- **사용자가 이미 답한 확인 항목 (2026-12-01)**:
  1. 문서 형식 — 새 ADR (「create-adr로 시작」).
  2. 이름 — RAC 선택 이름 (`selectedKeys` · `onSelectionChange` · `onAction`). React Spectrum Charts 의 `onClick` 식은 쓰지 않는다 (「권장 으로」).
  3. 표 검색 — FilterBar 범위의 조건으로 올려 Chart 도 따라가게 한다.
  4. Chart 에 D1 예외 목록을 둔다.
  5. 구현은 다른 세션의 reaviz 작업이 끝난 뒤. 지금은 설계만.
- 리뷰 전. 구현 착수 조건: reaviz 작업 커밋 완료 + `/review-adr 327` pending 0.

## Context

### 도메인

- **D1 (DOM · 접근성)**: Chart 는 RAC 컴포넌트가 아니다. 표식 선택 · 실행의 키 · 포인터 · ARIA 를 직접 다루므로 `ssot-hierarchy.md` §1 에 닫힌 예외 목록이 필요하다 (사용자 답 4). ADR-323 (일정 · 공정) 과 같은 방식이다.
- **D2 (Props)**: S2 1.8.2 · design-data · v3 에 Chart 가 없다. Chart 는 이미 `CATALOG_D2_COMPOSITION_TYPES` (`d2Provenance.ts:40-41`) 에 있어 모든 prop 이 composition 확장이다. 이름은 선택 = RAC (`useMultipleSelectionState`), 시리즈 숨김 = React Spectrum Charts (`hiddenSeries`) 를 따른다.
- **D3 (시각)**: 선택 · 숨김의 칠은 scene 계산의 입력으로 넣어 Canvas (Skia) 와 Preview · Publish (DOM) 가 같은 결과를 낸다.
- 데이터 모델 층 (ADR-284 · 312 · 315 · 320 · 325) 의 읽기 경로 일부를 고친다.

### 문제

같은 collection 을 Table 과 Chart 가 같이 읽는 화면에서 둘을 state 로 이을 수 없다. Table 쪽은 이어져 있고 Chart 쪽이 비어 있다. 대시보드만의 문제가 아니다 — 어느 페이지든 같은 collection 을 읽는 컴포넌트 전부에 해당한다.

### 코드 사실 (2026-12-01 실측, HEAD `eb998fd29`)

이미 되는 것:

- **F1** 행을 읽는 길은 하나다. Table · Chart 모두 `catalogBoundRows` (`packages/shared/src/catalog/runtime/dataBinding.ts:213`) 를 지나고, 보기 (ADR-284) 와 계산 열 (ADR-291) 이 먼저 돈다.
- **F2** 보기 조건의 값 · 켜짐은 `!var.<id>` 를 받는다 (`packages/shared/src/catalog/document/types.ts:866-881`). 변수가 바뀌면 Chart 가 다시 읽는다.
- **F3** Table 은 선택 · 정렬 · 행 동작의 When 과 `setState` 로 변수에 쓴다 (`packages/shared/src/interactions/componentInteractionSpecs.ts:325`). 값은 `!item.keys.<열>` 로 고른 행의 열 값이다 (`packages/shared/src/interactions/valueRef.ts`).
- **F4** FilterBar 의 실행 중 조건 트리는 범위 안 모든 목록이 읽는다. Chart 도 대상 종류이고 (`packages/shared/src/catalog/runtime/filterBar.ts:143-161`), Table 의 열 메뉴 필터도 같은 트리에 쓴다 (`filterScopeSession.ts:1-15`).
- **F5** Chart 에는 hover · 키보드 대상 모델이 있다. family 종류는 `ChartScene.targets` (`packages/rendering/src/chart/types.ts:1285` — `id` · 히트 영역 · 원본 행 번호 `rows`) 를 방향키로 옮긴다 (`FamilySceneHost.tsx:538-570`). 합친 행은 원본 행 번호로 되돌린다 (`families/rowPolicy.ts` `sources`).

비어 있는 것:

- **F6** Chart 에 When · state 가 없다. `componentInteractionSpecs.ts` 에 Chart 항목이 없고, DOM 쪽에는 brush · zoom 처리만 있다 (`FamilySceneHost.tsx:544`, `RechartsChart.tsx:2523-2540`).
- **F7** Chart 가 받는 행의 key 는 행 번호다 (`dataBinding.ts:1211-1213` — `key: String(index)`). Table 은 collection 의 행 key 를 쓴다. 두 컴포넌트가 같은 key 로 한 행을 가리킬 수 없다.
- **F8** `!item` 은 owner 가 연결한 collection 에서 key 로 행을 찾는다 (`catalogPreviewInteractions.ts:1342-1366` → `catalogPreviewSession.ts:1284` `itemsByKeys`). 여러 행을 합친 표식 (범주 막대) 은 행 key 가 없어 이 길로 못 읽는다.
- **F9** 시리즈 숨김 · 범례 클릭이 없다 (`types.ts` · `Chart.binding.ts` 에 `hiddenSeries` 류 없음). 강조 `highlight` 는 작성값만 받는다 (`highlight.ts`).
- **F10** 기존 7 종류 (bar · line · area · pie · radar · radial · scatter) 의 DOM 은 Recharts 의 범주 띠 hover 다 (`TooltipScene.bands` — `types.ts:1222`, `accessibilityLayer: true` `RechartsChart.tsx:1442`). family 종류의 `targets` 와 단위가 다르다.
- **F11** 페이지로 나눠 오는 API collection 을 전부 받게 하는 조건에 Chart 가 없다 (`catalogPreviewSession.ts:2681-2686` `loadsWhole` — 보기 · Table · 일정 컴포넌트만). 보기 없이 연결한 Chart 가 받아 온 행만 합치는지는 **실행 미확인** — Phase 0 에서 재현한다.
- **F12** 표 검색은 Table 상태의 조각이고 (`tableState.ts:65`), 조회할 때 Table 자기 조건으로만 붙는다 (`tableStateQuery.ts:68-75` `VIEW_SEARCH_CONDITION`). 범위 트리에 들지 않아 같은 범위의 Chart 가 따라가지 않는다.

### 선행 결정과의 관계

| ADR                                                                                                                | 관계                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| [194](completed/194-chart-component-headless-geometry.md)                                                          | 「새 data source 경로 0」 · 기하 SSOT 유지. 선택 · 숨김은 scene 입력으로 더한다.                                                                |
| [306](completed/306-chart-36-types-recharts-size-removal.md)                                                       | Phase 6 의 brush · zoom · `syncId` 는 그대로 둔다 (실행 상태 · 저장 안 함). 「Canvas 는 hover 를 그리지 않는다」 는 유지, 선택 기본값은 그린다. |
| [312](completed/312-chart-data-format-standard.md)                                                                 | 역할 · 형태 · 행 정책을 그대로 읽는다. 「받는 행 = 보기 결과 전체」 유지, 행 key 만 고친다 (F7).                                                |
| [280](completed/280-interactions-rac-surface-registry-controlled-runtime.md) · 281                                 | concept → registry 파생 경로에 Chart 를 올린다. 패널 · dispatcher 구조 변경 없음.                                                               |
| [315](completed/315-table-data-grid-state-model.md) · [320](completed/320-filter-bar-runtime-condition-builder.md) | **개정**: 범위에 든 Table 의 검색을 범위 트리의 조건으로 옮긴다 (사용자 답 3).                                                                  |
| [325](completed/325-collection-runtime-store-three-layers.md)                                                      | 전체 읽기 조건 (`loadsWhole`) 에 Chart 를 더한다 (F11 재현 시).                                                                                 |

### 레퍼런스 (2026-12-01 확인)

- **React Spectrum Charts** (공식 문서 12 쪽): 평평한 행 + `dimension` · `metric` · `color` (우리와 같다). 앱과 잇는 표면은 Bar · Line 의 `onClick` (Line: `(event, data) => void`), Chart 의 `hiddenSeries: string[]` · `highlightedSeries: string` (controlled) · `idKey`, Legend 의 `isToggleable` · `onClick(seriesName)`, `ChartPopover`. Area · Donut · Scatter 에는 `onClick` 이 없고, 「선택된 표식」 을 값으로 갖는 prop 은 없다.
- **reaviz** (`getting-started/data`): `{ key, data }` 중첩 모양 — 코드 API 용이고 collection 사슬과 무관하다. 데이터 모양은 가져오지 않는다.
- **RAC 선택** (설치본 — `concepts/multiSelection.ts` 가 d.ts 에 고정): `selectedKeys` · `defaultSelectedKeys` · `onSelectionChange` · `selectionMode` · `disallowEmptySelection`. Table · ListBox · GridList 등이 같은 concept 를 쓴다.
- BI 도구의 교차 필터 (표식을 누르면 다른 시각화가 걸러짐) 는 문서로 확인하지 않았다. 대안 C 의 근거로만 언급한다.

### Hard constraints

- **HC1 무변경**: 새 prop 이 모두 비어 있으면 기존 Chart 의 scene · DOM · Canvas 가 지금과 같다 (snapshot · parity 차이 0).
- **HC2 대칭**: 선택 기본값 · 숨김 기본값을 준 Chart 의 Canvas ↔ DOM 좌표 차이가 기존 parity 허용 범위 안.
- **HC3 프레임**: 표식 1,000 개 (scatter) 에서 선택 한 번이 layout 을 다시 풀지 않는다. 1× 에서 선택 프레임 p95 가 60Hz floor (16.7 ms) 안.
- **HC4 번들**: Builder · Preview initial 이 ADR-201 의 현재 상한 안. 선택 · 범례 토글 코드는 Chart 의 lazy chunk 에 둔다.
- **HC5 요청 수**: 범위 검색 한 번이 보기마다 요청 하나 (ADR-325) 를 넘지 않는다.
- **HC6 D1 목록 고정**: 직접 다루는 속성 · 키 · 이벤트가 닫힌 목록과 일치함을 static test 가 대조한다.
- **HC7 마이그레이션 코드 0** (개발 단계 사용자 결정). 저장 계약 변경은 contract 한 번.

### Soft constraints

- 다른 세션의 reaviz 작업이 Chart 파일을 고치는 중이다. 구현은 그 뒤.
- Chart 종류 43 (기존 7 + family 36). 종류마다 표식 단위가 다르다.

## Alternatives Considered

### 대안 A: React Spectrum Charts 식 — 표식 `onClick` + 시리즈 prop

- 설명: Chart 에 `onClick(datum)` · `onMouseOver` 와 `hiddenSeries` · `highlightedSeries` 를 준다. 선택 상태는 두지 않는다 (누른 순간의 값만 변수에 쓴다). `!event` 에 `category` · `series` · `value` 인자를 새로 둔다.
- 위험: 기술(L) / 성능(L) / 유지보수(**H**) / 마이그레이션(L)
- 유지보수 HIGH 근거: 다른 collection 컴포넌트와 어휘가 갈린다. Table 의 `selectedKeys` 변수를 Chart 가 그대로 받을 수 없고 (`concepts/multiSelection.ts` 의 state 가 없다), 패널의 When · Do 목록이 Chart 만 다른 모양이 된다 (`deriveRegistry.ts` 의 state 파생 · `componentInteractionSpecs.ts` 의 concept 재사용 · `valueRef.ts` 의 `!item` 이 모두 빠진다). 레퍼런스 자체도 종류마다 표면이 다르다 (Area · Donut 에 `onClick` 없음).

### 대안 B: RAC 선택 concept 재사용 — 표식 = 항목 (채택)

- 설명: Chart 를 「표식의 collection」 으로 본다. `selectedKeys` · `defaultSelectedKeys` · `onSelectionChange` · `selectionMode` · `disallowEmptySelection` · `onAction` 을 주고 기존 `multiSelection` · `action` concept 를 등록한다. 표식의 key 와 항목 (`!item`) 은 행 정책이 정한다. 시리즈 숨김은 `hiddenSeries` state 로 따로 둔다.
- 위험: 기술(M) / 성능(M) / 유지보수(L) / 마이그레이션(M)
- 기술 MEDIUM: 기존 7 종류의 hover 단위 (범주 띠) 를 표식 단위로 통일해야 한다 (F10). 성능 MEDIUM: 선택이 scene 입력이라 재계산 범위를 좁혀야 한다 (HC3). 마이그레이션 MEDIUM: 행 key 변경 (F7) 이 Chart 의 뷰 상태 · 테스트 fixture 에 닿는다.

### 대안 C: state 없이 범위 조건으로만 — 표식을 누르면 FilterBar 범위에 조건 추가

- 설명: Chart 에 「누르면 거르기」 스위치 하나. 누른 표식의 범주 값을 같은 FilterBar 범위의 조건으로 넣는다 (ADR-320 `assign`). 변수 · 규칙 없이 교차 필터가 된다.
- 위험: 기술(L) / 성능(L) / 유지보수(M) / 마이그레이션(L)
- 한계: FilterBar 가 없는 화면, 거르기가 아닌 동작 (상세 페이지 이동 · Dialog 열기 · 다른 차트 강조) 을 만들 수 없다. 사용자 방향 「state 상태값으로」 와 다르다. 대안 B 위에서 규칙 하나 (When 실행 → Do 조건 추가 — ADR-320 Phase 5 capability) 로 같은 결과가 나온다.

### 대안 D: 표식을 catalog 노드로 — 행마다 항목 노드 반복 (ADR-310)

- 설명: 표식을 ListBoxItem 같은 항목 노드로 만들어 RAC collection DOM 을 그대로 쓴다. D1 예외가 필요 없다.
- 위험: 기술(**H**) / 성능(**C**) / 유지보수(H) / 마이그레이션(H)
- 근거: 표식 수천 개가 문서 record · DOM 요소가 된다. Chart 는 행마다 반복할 항목 노드가 없도록 설계됐고 (ADR-312 「collection 과의 경계」), 기하는 순수 함수 하나가 낸다 (ADR-194). 합친 표식 · 통계 표식 (box · histogram) 은 행과 1:1 이 아니다.

### Risk Threshold Check

| 대안 | HIGH+                                         | 판정                                      |
| ---- | --------------------------------------------- | ----------------------------------------- |
| A    | 유지보수 H                                    | 어휘 분리가 구조적 — 완화 수단 없음       |
| B    | 없음                                          | 통과                                      |
| C    | 없음                                          | 통과하나 범위가 부족 — B 의 규칙으로 흡수 |
| D    | 성능 C · 기술 H · 유지보수 H · 마이그레이션 H | 기각                                      |

HIGH 없는 대안이 있어 루프 추가 없음.

## Decision

**대안 B** 를 채택한다. 잔존 위험 (MEDIUM 셋) 은 Phase 0 의 종류별 단위 표 · 재계산 범위 측정 · contract 한 번으로 관리할 수 있다.

1. **선택 = RAC 이름.** Chart 에 `selectedKeys` · `defaultSelectedKeys` · `onSelectionChange` · `selectionMode` (`none` 기본 · `single` · `multiple`) · `disallowEmptySelection` · `onAction` 을 준다. 기존 `multiSelection` · `action` concept 를 Chart spec 에 등록한다 — 새 concept 를 만들지 않는다. 이름은 `ChartSelectionProps` 인터페이스에 고정한다 (Cascader · StepList 와 같은 방식).
2. **선택 단위 = 표식 대상 하나.** family 종류의 `ChartScene.targets` 를 기존 7 종류에도 낸다 (F10). 두 DOM host 가 같은 대상 모델로 hover · 키보드 · 선택을 한다. 종류별 단위는 breakdown §3 의 표가 정본이다. 표식이 하나뿐인 종류 (gauge · meter) 는 `onAction` 만 받는다.
3. **key 와 항목은 표식의 종류가 정한다.** 기본은 행 정책 (ADR-312 `ChartForm.rows`) 이고 종류별 표 (breakdown §3) 가 정본이다 — beeswarm 은 `sample` 이지만 점 하나가 행 하나다.
   - `row` (행 = 표식): key = collection 의 행 key. 항목 = 그 행. Table 의 `selectedKeys` 와 같은 값이라 변수 하나를 같이 쓴다.
   - `sum` (같은 key 의 행을 합침): key = 형태의 키 역할 값 (범주 · 시리즈). 항목 = 합친 행 (키 역할 열 + 더한 값). `!item.keys.<범주 열>` 이 값 하나를 준다.
   - `sample` (통계 표식 — 구간 · 상자): key = 표식 id. 항목 = 그 표식의 계산 값 (구간 시작 · 끝 · 개수 등). 원본 행은 `rows` 로 따라간다.
4. **Chart 행의 key 를 collection 의 key 로** (F7). `"records"` 읽기가 `"items"` 와 같은 key 함수를 쓴다. 묶은 보기의 결과 행은 묶음 열 값이 key 다.
5. **`!item` 은 Chart 의 모델에서 읽는다** (F8). collection 저장소가 아니라 그 Chart 가 그린 표식의 항목을 준다 — 표본 행으로 그린 (연결 안 한) Chart 에서도 같다.
6. **시리즈 숨김 = `hiddenSeries` state.** `hiddenSeries` · `defaultHiddenSeries` · `onHiddenSeriesChange` 와 범례 토글 `legendToggle` (기본 꺼짐). 값은 시리즈 identity (`seriesIdentity()` — `seriesConfig.key` 와 같다). 이름은 React Spectrum Charts 를 따르고, 변경 callback 은 그쪽에 없어 composition 확장이다. Do 「시리즈 숨기기 · 보이기 · 모두 보이기」.
7. **`highlight` 를 state 로.** 기존 prop 그대로, concept 의 state 로 올려 Do 가 쓴다 (「강조 · 강조 지우기」). 이벤트는 없다.
8. **칠은 scene 입력 하나.** 선택이 비어 있지 않으면 선택 밖 표식을 기존 neutral 색 자리 (`CHART_OTHERS_COLOR_INDEX` — `highlightGrid.ts`) 로 칠한다. 두 번째 파생식 (opacity · color-mix) 을 만들지 않는다 (ADR-297). 숨긴 시리즈는 격자에서 뺀다 (범례 항목은 흐리게 남긴다). Canvas 는 `defaultSelectedKeys` · `defaultHiddenSeries` 를 그리고, 실행 중 변화는 Preview · Publish 의 것이다.
9. **전체 읽기.** F11 이 Phase 0 에서 재현되면 Chart 를 `loadsWhole` 에 더한다 — Table 과 같은 상한 · 알림. 재현되지 않으면 넣지 않고 그 사실을 기록한다.
10. **범위 검색 (ADR-315 · 320 개정).** FilterBar 범위에 든 Table 의 검색은 범위 트리의 root 조건 (`table-search`) 이 된다. 같은 범위의 Chart · 목록이 따라간다. 범위에 들지 않은 Table 은 지금대로 자기 상태에 둔다. 「모든 목록이 받는 항목만」 판정 (`catalogJudgeFilterItems`) 을 그대로 지난다 — 검색 열이 없는 목록 (묶은 보기의 Chart) 이 범위에 있으면 「적용하지 못한 조건」 으로 센다.
11. **D1 예외 목록.** 직접 다루는 것은 breakdown §6 의 목록으로 닫는다 — 대상 이동 (이미 있음) · Enter (실행) · Space (선택) · Esc (선택 지우기 — 범위 선택이 먼저) · 포인터 클릭 · 선택 상태의 ARIA. 구현 Phase 끝에 `ssot-hierarchy.md` §1 에 적고 static test (`adr327D1List.static.test.ts`) 가 대조한다.
12. **그대로 두는 것.** brush · zoom · `syncId` (ADR-306 Phase 6), 데이터 모양 (행 + 역할), 보기 · 계산 열 경로, Table 의 정렬 · 열 조각.

기각 사유:

- **A**: 어휘가 Chart 만 달라져 Table 과 변수를 같이 쓸 수 없다. 사용자 답 2.
- **C**: FilterBar 없는 화면과 거르기 밖 동작을 못 만든다. B 의 규칙 하나로 같은 결과.
- **D**: 표식을 노드로 만들면 성능 · 설계 전제 (ADR-194 · 312) 가 무너진다.

> 구현 상세: [327-chart-interaction-surface-selection-state-breakdown.md](design/327-chart-interaction-surface-selection-state-breakdown.md)

### 사용자 결정 (6건 — 그 Phase 에 닿을 때 묻는다)

| #   | 결정                                                                                               | 권장                                                        | Phase |
| --- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | :---: |
| 1   | 다중 시리즈 종류의 선택 단위 — 표식 하나 (범주 × 시리즈) / 범주 띠 전체                            | 표식 하나 — 「영업 · 2분기」 를 가리킬 수 있다              |   0   |
| 2   | 전체 읽기 상한을 넘는 collection 의 Chart — 거부 + 알림 (Table 과 같음) / 받은 행만 + 경고         | 거부 + 알림 — 틀린 합계를 조용히 보여 주지 않는다           |   1   |
| 3   | 선택의 칠 — 선택 밖을 neutral 로 (강조와 같은 자리) / 선택 표식에 테두리                           | neutral — 새 칠 규칙 0                                      |   2   |
| 4   | 보조기기 표현 — listbox 패턴 (`aria-activedescendant` + 가리킨 · 고른 항목만 option) / 알림 영역만 | listbox 패턴 — 선택 상태가 읽힌다. VoiceOver 청취 확인 포함 |   3   |
| 5   | 범위 검색의 대상 열 — Table 의 검색 열 그대로 / 범위 안 모든 목록의 공통 열                        | Table 의 검색 열 그대로 — 판정은 기존 규칙이 한다           |   5   |
| 6   | live 확인 범위 — 43 종류 전부 / family 마다 대표 + 행 정책 셋                                      | 대표 — 단위 표는 fixture 가 전 종류를 고정한다              |   6   |

## Risks

| ID  | 위험                                                                                                       | 심각도 | 대응                                                                                                 |
| --- | ---------------------------------------------------------------------------------------------------------- | :----: | ---------------------------------------------------------------------------------------------------- |
| R1  | 기존 7 종류의 대상 통일이 Recharts hover · 키보드 (`accessibilityLayer`) 와 겹쳐 가리키는 대상이 둘이 된다 |  MED   | Phase 0 시제품 — 한 host 에서 대상 모델 하나만 켠다. G2                                              |
| R2  | 선택마다 scene 전체를 다시 계산해 표식이 많은 종류에서 프레임이 밀린다                                     |  MED   | 선택 · 숨김은 layout 뒤 단계의 입력. HC3 측정 G2                                                     |
| R3  | 행 key 변경이 Chart 뷰 상태 (창 · 확대) · `ChartTarget.rows` · 테스트 fixture 를 깬다                      |  MED   | `rows` 는 행 번호 그대로, key 는 새 필드. HC1 snapshot G1                                            |
| R4  | `sum` 표식의 key (키 역할 값) 가 데이터 갱신 · 예산 (others 묶음 · 창) 뒤에 사라져 선택이 떠 있다          |  MED   | 사라진 key 는 선택에서 빼지 않고 그리지만 않는다 (RAC 와 같다). others 묶음은 선택 대상에서 뺀다. G2 |
| R5  | 범위 검색으로 옮기면 서버가 검색을 못 받는 목록이 범위에 있을 때 Table 검색까지 막힌다                     |  MED   | 판정이 거부하면 지금처럼 Table 자기 조건으로 남긴다 (범위에 올리지 않음) + 알림. G5                  |
| R6  | brush 의 클릭 (범위 지우기) · Esc 와 선택의 클릭 · Esc 가 겹친다                                           |  LOW   | 순서 고정 — 범위가 있으면 범위가 먼저. breakdown §6                                                  |
| R7  | D1 목록 밖 속성이 구현 중 늘어난다                                                                         |  LOW   | HC6 static test                                                                                      |
| R8  | 다른 세션의 reaviz 작업과 같은 파일 (`types.ts` · `Chart.binding.ts` · host) 충돌                          |  LOW   | 착수 조건 — 그 작업 커밋 뒤                                                                          |

잔존 HIGH 위험 없음.

## Gates

잔존 HIGH 위험 없음. Phase 종결 조건은 아래 표로 둔다 (집행 = 로컬 테스트 · pre-push). 측정 조건 (대상 출처 · 불리한 경우 · 대조군 · oracle) 은 breakdown §8 이 정한다.

| Gate | 시점    | 통과 조건                                                                                         | 실패 시 대안                                      |
| ---- | ------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| G0   | Phase 0 | F1 ~ F12 재대조 · F11 재현 판정 · 43 종류 단위 표 fixture · R1 시제품 go                          | no-go 면 Decision 2 를 host 별 단위로 좁혀 재검토 |
| G1   | Phase 1 | 행 key = collection key (원복 RED) · `!item` Chart 모델 · HC1 snapshot 차이 0                     | key 를 새 필드로만 추가                           |
| G2   | Phase 2 | 선택 · 숨김 scene 입력 · parity (HC2) · HC3 p95                                                   | 재계산 범위 축소 (표식 칠만 갱신)                 |
| G3   | Phase 3 | When · Do live (선택 → 변수 → Table, Table → 변수 → Chart) · 키보드 · HC6 · VoiceOver 사용자 확인 | 보조기기 표현을 알림 영역으로                     |
| G4   | Phase 4 | 범례 토글 · `hiddenSeries` · `highlight` Do live · parity                                         | —                                                 |
| G5   | Phase 5 | 범위 검색 — Table 검색이 같은 범위 Chart 에 적용 · HC5 요청 수 · R5 거부 경로                     | 범위에 올리지 않고 Table 조건 유지                |
| G6   | Phase 6 | 패널 · 코드 뷰 · HC4 번들 · 규칙 문서 (D1 예외) · 대시보드 밖 페이지 포함 양방향 live             | —                                                 |

### Live Exercise

(Implemented 승격 시 기재)

## Consequences

### Positive

- Table · 목록 · Chart 가 같은 선택 어휘와 같은 변수를 쓴다. 규칙 하나로 양방향 연동이 된다.
- Chart 가 Interactions 패널에 다른 collection 컴포넌트와 같은 모양으로 나온다.
- 두 DOM host 의 hover · 키보드 대상이 하나로 통일된다.
- 범위 검색으로 「표에서 찾으면 차트도 같이 좁혀진다」 가 설정 없이 된다.

### Negative

- Chart 에 D1 예외 목록이 생긴다 — RAC 가 주지 않는 선택 · 키를 직접 유지한다.
- 저장 계약 +1 (새 prop).
- ADR-315 · 320 의 「검색은 Table 조각」 결정을 고친다. 범위에 든 Table 과 아닌 Table 의 검색 경로가 둘이 된다.
- 기존 7 종류의 대상 모델을 다시 만든다 (Recharts hover 와 정합을 맞추는 작업).
