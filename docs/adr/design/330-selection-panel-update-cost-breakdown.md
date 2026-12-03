# ADR-330 breakdown — 요소 선택 1회의 패널 갱신 비용

> 본문: [330-selection-panel-update-cost.md](../completed/330-selection-panel-update-cost.md). 이 문서는 실측 근거 · Phase · 파일 범위를 둔다.

## 1. 분리 점검 (4 질문)

이 ADR 은 기존 ADR 의 분리가 아니다 — ADR-265 가 「다음 자리 (패널 React 커밋)」 로 남긴 것을 새로 다룬다.

1. base / 응용: 해당 없음 (새 추상 없음 — 측정은 ADR-246 ratchet 을 쓴다).
2. schema: 문서 스키마 · 명령 · 저장 형식 변경 0.
3. 선행 전제: ADR-203 의 「Layers 는 RAC Tree 를 유지」 를 그대로 받는다 (대안 A). 뒤집는 것 (자체 트리) 은 사용자 결정 1 로만.
4. 전제 검증은 판독에 미루지 않는다 — Phase 0 (G0) 가 「A 가 닿는 몫」 을 재고 no-go 를 둔다.

## 2. 실측 (2026-12-03)

### 2.1 조건

- HEAD `341bc78` (그 앞 arm = `ea8bfe8`). production 빌드 `pnpm perf:build-dist`. 이름 확인용으로 축소하지 않은 빌드 (`VITE_COMPOSITION_HARNESS=1 vite build --minify false`).
- `node apps/builder/scripts/perf-baseline.mjs --lane frame --serve-dist <dist> --fixture-kind many-pages --pages 22 --fixed-inputs [--call-counts] --classes select`.
- 합성 fixture: 요소 25 · 페이지 22 · 노드 3,317 · record 6,887. 선택열은 seed 25 개를 돌며 선택 30 회 (Frame 24 · Text 6 — 리뷰 round 1 집계, 타입 전환 포함) 뒤 선택 해제 1 회 (`perf-baseline.mjs` `select` 드라이버 — `ids[i++ % ids.length]` · 끝에 `setSelectedElement(null)`). 같은 타입 전환만의 값이 아니다. **규모 전용.**
- 4 core 클라우드 컨테이너 · headless Chromium (SwiftShader). wall-clock 은 방향만.
- commit probe: `PERF_INIT_SCRIPT` 로 `__REACT_DEVTOOLS_GLOBAL_HOOK__.onCommitFiberRoot` 를 받아 commit 마다 fiber 를 걷는다. 「다시 그림」 = `alternate` 없음 (mount) 또는 `flags & 1` (PerformedWork). `alternate.child === child` 인 subtree 는 건너뛴다 (bailout — 그 아래 flag 는 앞 commit 의 것). 맨 위의 다시 그린 컴포넌트를 그 commit 의 「뿌리」 로 센다.

### 2.2 선택 1회의 모양 (행을 여는 선택)

| commit | 뿌리                                                            | 다시 그림 / mount | 비고                                                                   |
| ------ | --------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------- |
| 1      | `CatalogActionBar` · `CatalogLayersSection` · `DesignPanelView` | ≈ 450 / 70        | 선택 자체. Design ≈ 160 ~ 190 (mount 60) · Layers ≈ 180 · 액션 바 ≈ 50 |
| 2      | RAC collection (`Tree` 안)                                      | 111 / 0           | 새 items 로 collection 문서 재구성                                     |
| 3      | RAC `CollectionRoot`                                            | 92 / 72           | 선택 행으로 스크롤 뒤 행 mount (rAF)                                   |
| 4      | RAC `CollectionRoot`                                            | 46 / 0            | 가상 목록의 크기 갱신                                                  |

`341bc78` 앞에는 1 과 2 사이에 `CatalogLayersSection` 155 / 10 이 한 번 더 있었다 (펼친 행이 layout effect 로 옴). 행을 열지 않는 선택은 1 (≈ 337 / 60) · 3 · 4 만.

### 2.3 구간 합계 (선택 30회 + 해제 1회)

| 뿌리                   | 다시 그림 |  비율 | mount | commit |
| ---------------------- | --------: | ----: | ----: | -----: |
| `DesignPanelView`      |     5,652 | 30.5% | 2,097 |     31 |
| `CatalogLayersSection` |     5,256 | 28.3% |   328 |     31 |
| RAC `CollectionRoot`   |     3,042 | 16.4% | 1,645 |     48 |
| RAC collection         |     2,199 | 11.9% |   173 |     20 |
| `CatalogActionBar`     |     1,656 |  8.9% |    14 |     29 |
| 그 밖                  |       749 |  4.0% |       |        |
| 합                     |    18,554 |       | 4,326 |    111 |

Design 의 mount 상위 (구간 합): `Section` 142 · `PropertyInput` 93 · Tooltip 묶음 (`ActionTooltipTrigger` · `Tooltip` · `FocusableProvider`) 각 62 · `ActionButton` 60 · 구획 15 종이 각 30 (`CatalogComponentSection` · `CatalogLayoutBodySection` · `CatalogSlotSection` · `CatalogItemOriginNotice` · `CatalogCardFieldsSection` · `CatalogItemRolesSection` · `CatalogSlotItemInsert` · `CatalogItemInsertSection` · `CatalogTableColumnsSwitch` · `CatalogColumnEditableSwitch` · `CatalogAccessibilitySection` · `CatalogStateSection` …).

전후 (`ea8bfe8` → `341bc78`): commit 130 → 112 · 다시 그림 20,824 → 18,478 · V8 호출 6,533,949 → 5,723,308.

### 2.4 이 측정이 말하지 않는 것

- 다른 type 사이 선택 (구획 구성이 달라 mount 가 정당한 경우) · Style 탭이 열린 상태 · 다중 선택 · 5k 노드 문서 — 재지 않았다.
- 같은 타입 전환 · 다른 타입 전환 · 해제를 가르지 않았다 — 위 합계는 셋이 섞인 값이다.
- 이 값들은 ratchet 이 판정하는 키가 아니다: V8 총호출은 제외 키, 컴포넌트 수는 probe (리뷰 round 1).
- probe 는 두 번 재면 commit 111 · 112, 다시 그림 18,478 · 18,554 로 흔들린다. 원인 후보는 rAF 스크롤 commit 의 합쳐짐 — 확인하지 않았다.
- 컴포넌트 수는 비용의 대리 지표다. 판정은 V8 호출 · ratchet 카운트로 한다.

## 3. Phase

### Phase 0 — 조사와 기준선 (G0)

- 구획 조사표: Property 본문에서 id 로 key 가 잡힌 요소 전부 (`CatalogPropertiesPanel.components.tsx` · 그 구획 파일들) × { 로컬 `useState` · `useRef` · effect · 열리는 overlay · 입력 초안 } × 분류 (「유지 — 상태 없음」 · 「유지 — 초기화 필요」 · 「id key 유지」).
- Style 탭 (`StylesTabBody`) · 헤더 액션 (`CatalogPropertiesHeaderActions`) · 액션 바의 선택 의존 조사.
- 측정 목록 고정과 변경 전 arm: 같은 type · 다른 type · Style 탭 · 다중 선택 × 22 페이지 · 5k 노드. 하니스에 선택 순서 옵션이 없으면 더한다 (진단 옵션 — ratchet 키 아님).
- probe 를 저장소 진단 스크립트로 (`apps/builder/scripts/`) — 진단 전용 (R3).
- 패널 카운터 3 (Design 구획 mount · Layers 패널 render · 액션 바 render) 을 하니스 카운터로 더한다 (`window.__composition_DOC_COUNTERS__` 와 같은 길 — ratchet 게이트가 재는 개발 서버에서 센다. production 빌드의 하니스 flag 에서도 세되 그 값은 ratchet 과 따로 적는다). 2 회 같은 값이면 `--add-keys` 로 등급 A 등록, 아니면 원인 고정.
- 다중 선택 실행을 ratchet 에 등록 (`--add-run`) · 판정기 자가 확인 셋 (카운터를 올린 결과 → 차단 · 카운터 키를 뺀 결과 → 「측정 누락」 차단 · 실측 0 → 통과). 판정기에 실행별 필수 키 목록을 두고 (`perf/ratchet.json`), 없는 키를 0 으로 읽는 길 (`judge` 의 `actual[key] ?? 0`) 을 필수 키에서는 막는다. 등록 보고는 pre-push 와 같은 경로 (`--serve-dist` 없이 — `harnessArgsFrom` 은 이 인자를 싣지 않고 `acquireServer` 는 개발 서버를 준다) 로 뜬 것만 받는다.
- 선택열 옵션: 같은 타입만 · 다른 타입 교대 · 해제 포함 여부를 고를 수 있게 (진단 옵션).
- Design 이 닿는 몫 = key 를 바꾼 시제품 1 개의 Design 구획 mount 카운터 (같은 타입 전환) 전후. 이 값은 Design 부분의 진행만 정한다 — Layers · 액션 바는 Phase 2 시작 때 각자의 시제품으로 (사용자 결정 2).

### Phase 1 — Design 구획 유지 (G1)

- 공용 hook 하나: 대상 id 가 바뀌면 로컬 상태를 초기화 (render 중 비교 — effect 로 한 박자 늦게 하지 않는다).
- 「유지」 구획의 key 를 type · 고정으로. 구획마다 「대상 바꾸기」 테스트.
- ratchet 상한 낮춤 (같은 커밋).

### Phase 2 — Layers 패널 몫 · 액션 바 (G2)

- `CatalogLayersSection` 의 선택 구독을 필요한 파생값으로 좁힌다 (패널 전체가 아니라 `selectedKeys` · 자동 펼침만 다시 계산).
- 스크롤이 필요 없는 선택 (행이 이미 보임) 에서 `setVisibleRect` 를 부르지 않는지 확인 — 지금 `y === view.y` 면 건너뛰지만 그 앞의 commit 을 본다.
- 액션 바: 같은 버튼 묶음이면 버튼 요소 유지. 선행 조건 — handler 가 누르는 순간 세션의 선택을 읽는다 (지금은 모델을 만들 때의 선택을 잡는다, `CatalogActionBar.tsx:50`). 대상 테스트를 먼저 쓴다 (RED 확인 뒤 구현) — 입력 셋: 단일 P → Q 뒤 액션 바 Duplicate (단일 선택 액션 바에는 Delete · Group 이 없다) · 단일 P → Q 뒤 Q 의 ⋯ 메뉴 Delete · 다중 {P, Q} → {Q, R} 뒤 액션 바 Group. 각각 최신 선택에 적용되고 undo 1 회로 돌아온다.
- Layers 동작 검증: ADR-203 의 browser 명령 (`vitest.navigator.config.ts`) 은 지금 없다. Playwright live 스크립트를 새로 둔다 — 키보드 다중 선택 · 화면 밖 focus · 끌기 뒤 undo · ARIA 값.

### Phase 3 — 종결 (G3)

- R4 정적 테스트 · 불리한 경우 재측정 · live exercise · CHANGELOG · 사용자 결정 1 에 넘길 표 (A 뒤의 RAC 몫).

## 4. 파일 범위 (추정 — Phase 0 가 고정)

| 영역        | 파일                                                                                                                  |
| ----------- | --------------------------------------------------------------------------------------------------------------------- |
| Design 본문 | `panels/properties/catalog/CatalogPropertiesPanel.components.tsx` · 구획 파일 약 15 · `panels/design/DesignPanel.tsx` |
| Layers      | `panels/navigator/catalog/CatalogLayersSection.tsx` · `CatalogLayerItem.tsx` · `catalogRuntime/layerTree.ts`          |
| 액션 바     | `workspace/canvas/catalog/` 의 `CatalogActionBar`                                                                     |
| 측정        | `apps/builder/scripts/perf-baseline.mjs` (선택 순서 옵션) · 진단 probe · `apps/builder/perf/ratchet.json`             |
| 테스트      | 구획마다 「대상 바꾸기」 · 정적 목록 1 · `layersSelectionExpansion.test.tsx`                                          |

추정 변경 ≈ 25 파일. 문서 스키마 · 명령 · contract 변경 0.

## 5. 기록

### 5.1 Phase 0 (G0) — 2026-12-03

착수: 사용자 `/execute-adr 330` (reviews round 3 미해결 0 → Accepted). 커밋 앞 HEAD `5ade0bf`.

**(a) 구획 조사표** — `CatalogPropertiesPanel.components.tsx` 에서 key 가 대상 id (`first.target.id` · `targetKey(…)` · `elementId` · `nodeId`) 인 요소 25. 페이지 구획 (`page:${settingsPage}` — 선택이 아니라 설정 페이지) · `CatalogFields` (`fields:${kind}:${type}` — 이미 type key) 는 대상이 아니다.

| 분류               |  수 | 요소 (key 접두)                                                                                                                                                                                                                                                                                                                                                                                                                            | 근거                                                                                                                                    |
| ------------------ | --: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| 유지 — 상태 없음   |  18 | Component (`component:`) · Component properties (`properties:`) · Layout body (`layout-body:`) · Prop follow (`follow:`) · Item origin (`origin:`) · Chart notices (`chart-notices:`) · Card fields (`cards:`) · Item roles (`roles:`) · Table search notice (`search:` elementId) · Show when (`show-when:`) · Table 스위치 · 알림 8 (`columns:` · `editable:` · `sort:` · `pins:` · `search:` nodeId · `totals:` · `detail:` · `whole:`) | 로컬 `useState` · `useRef` · effect 0 — 값은 workspace 구독에서 읽는다                                                                  |
| 유지 — 초기화 필요 |   5 | Slot 2 (`slot:` — `CatalogSlotSection.tsx:263` `pickerOpen`) · Accessibility (`accessibility:` — `CatalogAccessibilitySection.tsx:79 ~ :80` `idError` · `idField`) · 항목 추가 2 (`items:` — `CatalogItemInsertSection.tsx:33 ~ :34` reducer + effect, `CatalogSlotItemInsert` 는 그것을 감쌈)                                                                                                                                             | 열린 picker · 오류 문구 · 입력 칸 번호가 앞 요소의 것으로 남는다 — Phase 1 의 공용 초기화 hook 대상                                     |
| id key 유지        |   2 | State (`state:` — `CatalogStateSection.tsx:92 ~ :101` 이름 초안 · `cancelOnBlur` ref · `:266 ~ :269` focus 요청 effect) · 목록 필터 (`filterbar:` Suspense — `CatalogFilterSection.tsx` `CatalogListFilterSection` `adding` · `openId` · `madeId` + 하위 양식)                                                                                                                                                                             | 입력 초안 · 열린 하위 양식이 여럿이라 초기화 경로가 구획 밖 (focus 요청 store) 에 걸친다. 비용은 State 1 · 필터 1 (Table · 목록일 때만) |

Style 탭 (`StylesTabBody` — `panels/styles/StylesPanel.components.tsx`): 구획이 memo 이고 id key 0. 헤더 액션 (`CatalogPropertiesHeaderActions`): key · 로컬 상태 0. 액션 바: 선택마다 모델을 새로 만든다 (`CatalogActionBar.tsx:50`) — Phase 2 의 선행 조건 (R6) 그대로.

**(b) 패널 카운터 3** — `catalogRuntime/panelCounters.ts` (`usePanelMountCount` · `usePanelCommitCount`, `useLayoutEffect` 로 commit 을 센다) 가 shared `docCounters` 에 `panelSectionMounts` (`components/panel/Section.tsx` mount — Design 구획 mount 의 대리: ADR 실측의 Design mount 1 위가 `Section`) · `layersPanelRenders` (`CatalogLayersSection` commit) · `actionBarRenders` (`CatalogActionBar` commit) 를 더한다. 개발 · 테스트 · 하니스 production 빌드 (`VITE_COMPOSITION_HARNESS=1`) 에서 세고 일반 production 빌드에서는 no-op. 개발 서버 2 회 같은 값 (seed 60 select: 165 · 31 · 31, select-spread: 98 · 31 · 31) → 등급 A. 단위: `catalogRuntime/__tests__/panelCounters.test.tsx` (Section 은 다시 그림이 아니라 mount 만 · key 가 바뀌면 다시 셈).

**(c) · (e) ratchet 등록 · 판정기**

- 판정기 (`perf-ratchet-gate.mjs`): `grades.required` — 필수 키가 결과에 없으면 `missingKeys` → 「측정 누락」 차단 (`--judge` exit 1 · `--update` 거부 · pre-push 메시지). `--add-keys --required` · `--add-run --required-keys` 는 보고에 그 키가 없으면 거부. `harnessArgsFrom` 은 production 빌드 보고 (`--serve-dist`) · 진단 선택열 (`--select-order` · `--design-tab` 기본 밖) 을 기준으로 받지 않는다. 테스트 29 (`perf-ratchet-gate.test.mjs` — 새 3: 올림 차단 · 키 제거 차단 · 실측 0 통과 + 원복 RED (필수 표시 없으면 빠진 키가 통과) · 등록 거부 셋 · 기준 다시 잡기).
- **기준이 낡아 있었다** — 등록 전 main 의 ratchet (11-26 `96a6f04`) 은 (1) recorder 해시가 달라 (`6bba324` 의 진단 채널 `reactRenderTop`) 게이트가 측정 전에 멈췄고, (2) seed 60 에서 등급 A 37 키를 HEAD 코드가 이미 넘었다. 이 ADR 의 변경을 뺀 HEAD 로 같은 37 키 → 이 ADR 탓이 아니다. 사용자 결정 카드 「지금 main 으로 다시 잡기」 (2026-12-03) → `--rebaseline` (새 명령 — 모든 run · run 마다 보고 2 개 · 인자 일치 필수) 로 13 run 을 다시 잡고, 오른 A 189 키를 `rebaselines[0]` (`fromHead` · `toHead` · 승인자 · 사유 · recorder from/to · `risenA` [키, 옛 상한, 새 값]) 에 남겼다. 오른 키의 채널: V8 함수별 83 · render 39 · zoom 22 · DOM mutation 14 · 캐시 8 · 문서 층 7 · perf label 6 · page-jump 6 · 그 밖 4. `reactRenderTop` 은 판정 제외 (`EXCLUDED` — 순위 번호가 키가 된다).
- 모든 run · 부류에 패널 카운터 3 을 필수 키 · 등급 A 로. 새 run `60:many-pages22` (`--seed-count 60 --fixed-inputs --fixture-kind many-pages --pages 22 --classes select,multi-select-edit`) — select 71 · 31 · 31, multi-select-edit 10 · 4 · 26.
- 실보고 자가 확인 (`60:many-pages22` select): 그대로 → 통과 · Section mount +1 → 차단 (overA 1) · `panelSectionMounts` 제거 → 차단 (측정 누락 1) · 문서 층 채널 없음 (production 빌드 보고 모양) → 차단 (측정 누락 3) · 실측 0 → 통과.

**(d) production 빌드 값 (ratchet 과 따로)** — 하니스 production 빌드 (`pnpm perf:build-dist`, 이 Phase 의 작업 트리) · `--lane frame --fixed-inputs --call-counts --fixture-kind many-pages` · 선택 30 회 (+ 해제 선택열은 해제를 섞음) · 4 core 컨테이너 headless Chromium. 2 회 모두 카운터 같은 값, V8 은 ±0.3%. 선택열 옵션 (진단 전용 — `perf-baseline.mjs --select-order same-type|cross-type|deselect` · `--design-tab style`) 은 이 Phase 에서 더했다.

| 전환 (22 페이지 · 노드 3,317)    | Section mount | Layers commit | 액션 바 commit |        V8 호출 (2 회) |
| -------------------------------- | ------------: | ------------: | -------------: | --------------------: |
| 기본 선택열 (섞임)               |            71 |            31 |             31 | 5,714,971 · 5,708,797 |
| 같은 타입                        |            64 |            31 |             31 | 6,060,257 · 6,072,769 |
| 다른 타입 교대                   |           165 |            31 |             31 | 7,305,550 · 7,302,558 |
| 해제 교대                        |            90 |            30 |             30 | 5,709,332 · 5,715,108 |
| Style 탭 (기본 선택열)           |             4 |            31 |             31 | 7,500,812 · 7,518,423 |
| 다중 선택 편집                   |            10 |             4 |             26 | 2,526,710 · 2,519,544 |
| 5k 노드 (34 페이지 · 5,108) 기본 |            71 |            31 |             31 | 5,749,274 · 5,725,039 |
| 5k 노드 다중 선택 편집           |            10 |             4 |             26 | 2,676,726 · 2,676,282 |

읽기: 패널 카운터는 노드 수에 따르지 않는다 (22 → 34 페이지 같은 값) — 선택 1 회의 패널 비용은 문서 크기가 아니라 선택된 요소의 구획 구성이 정한다. Layers · 액션 바는 선택마다 1 commit. Style 탭은 Section mount 가 거의 없지만 V8 호출은 Property 탭보다 많다 — 그 비용은 구획 mount 가 아닌 곳에 있고 이 Phase 는 원인을 가르지 않았다. Design 시제품 (Property 본문 key) 은 Style 탭에 닿지 않는다.

**(f) Design 시제품** — 「유지 — 상태 없음」 18 의 key 에서 대상 id 를 뺀 작업 트리 (측정 뒤 되돌림, 커밋 안 함) · 개발 서버 · 22 페이지 · 2 회 같은 값.

| 전환      | 변경 전 | 시제품 | 줄어듦 |
| --------- | ------: | -----: | -----: |
| 같은 타입 |      64 |     35 |   −45% |
| 다른 타입 |     165 |    136 |   −18% |

G1 의 판정 전환은 같은 타입이다 → Design 부분은 20% 를 넘어 **go** (사용자 결정 2 불필요). 남은 35 는 「초기화 필요」 5 · 「id key 유지」 2 의 구획과 type 이 바뀌는 다른 구획 — Phase 1 에서 초기화 hook 으로 5 를 더 유지한다. 다른 타입 전환은 구획 구성이 달라 mount 가 정당한 몫이 크다 (G1 은 이것을 따로 기록만). Layers · 액션 바의 시제품은 Phase 2 시작 때.

**probe** — `apps/builder/scripts/perf-commit-probe.js` (`PERF_INIT_SCRIPT` 로 넣는 commit 순회) · `perf-commit-probe-summary.mjs` (뿌리별 합). 진단 전용 (R3). 옛 probe 보고로 §2.3 표를 다시 낸다 (commit 111 · 다시 그림 18,554 · `DesignPanelView` 30.5%).

**범위 메모** — 측정 대리: Design 구획 mount 는 `Section` mount 로 센다. 구획 컴포넌트 (각 30 mount) 중 `Section` 을 그리지 않는 알림 · 스위치는 이 카운터에 잡히지 않는다 — 그 몫은 V8 호출 · probe 로 본다. 작업량: 계획 ≈ 25 파일 중 Phase 0 은 15 파일 (스크립트 6 · src 6 · 테스트 1 · ratchet 1 · 문서), 기준 다시 잡기는 계획 밖 (사용자 결정으로 추가).

### 5.2 Phase 1 (G1) — Design 구획 유지: 구현 · 측정 뒤 올리지 않음 (2026-12-03)

**조사 보강** — 구획 안 자식 컴포넌트의 로컬 상태까지 따라가니 §5.1 (a) 의 「상태 없음」 18 중 둘이 아니었다. Component (`CatalogInstancePropertiesSection.tsx:55` 열린 swap picker `open` — `CatalogSwapPicker` 는 안에서 nodeId key 라 따로 안전) · Layout body (`LayoutPresetGrid` 의 고른 preset · 확인 대화 상자). 항목 추가 2 는 reducer 가 갱신 신호뿐이고 effect 가 `position` 을 따라 다시 구독해 초기화가 필요 없다. 목록 필터는 key 가 템플릿 문자열이 아니라 `key={nodeId}` (`CatalogListFilterSection`) 이고 `filterbar:` Suspense 는 `CatalogFilterBarSection` (자식 `CatalogFilterBarFields` 의 `open`) 이다. 정정한 분류: 상태 없음 16 · 초기화 필요 5 (Component · Layout body · Slot 2 · Accessibility) · 대상을 따라감 2 (항목 추가) · id key 유지 3 (State · 목록 필터 · filter bar).

**구현 (커밋 안 함)** — 공용 hook `useTargetState(target, initial)` (render 중 비교 — 새 대상의 첫 render 부터 처음 값, 앞 대상의 setter 가 늦게 쓰면 버림) · 위 「초기화 필요」 에 적용 · 구획 key 를 자리 이름 · Component 는 `component:${kind}:${type}` · 테스트 8 (hook 4 + 대상 바꾸기 4: 같은 타입 선택에 State 외 구획 DOM 유지 · 열린 Slot picker 가 닫히고 고르기는 새 요소에 · 거절된 id 문구가 남지 않음 · 접힌 구획은 같은 타입이면 유지, 다른 타입이면 펼침) — 원복 RED: key 를 되돌리면 1 실패, hook 초기화를 끄면 3 실패. 사용자 결정 3 (2026-12-03 「같은 타입이면 접힘 유지」).

**측정** — production 하니스 빌드 (22 페이지, 2 회 같은 카운트):

| 전환           | Section mount 전 → 후 | V8 호출 전 → 후 (1 회째) |
| -------------- | --------------------: | -----------------------: |
| 같은 타입      |               64 → 35 |    6,060,257 → 6,055,787 |
| 기본 선택열    |               71 → 44 |    5,714,971 → 5,706,279 |
| 다른 타입      |             165 → 165 |    7,305,550 → 7,274,815 |
| 해제 교대      |               90 → 90 |    5,709,332 → 5,698,164 |
| Style 탭       |                 4 → 4 |    7,500,812 → 7,497,302 |
| 다중 선택 편집 |                10 → 8 |    2,526,710 → 2,524,168 |
| 5k 노드 기본   |               71 → 44 |    5,749,274 → 5,729,260 |

개발 서버 ratchet 전 run 재측정 (`--judge`): `60` · `600` 의 select-spread 에서 Section mount 98 → 79 인데 React 렌더 (`reactRenderMeasures`) 9,088 · 9,278 → 9,670 · 9,583 (+약 5%) · DOM attribute mutation 1,424 → 1,517 · 등급 A 초과 27 키 (V8 함수별 · DOM mutation · zoom run 의 +1 카운트).

**판단** — mount 는 줄었지만 유지된 구획이 새 요소의 값으로 다시 그려져 JS 일 (V8 호출) 은 변화가 노이즈 폭 안이고, 넓게 옮겨 고르기에서는 렌더가 늘었다. 패널 카운터는 대리 지표라 이 결과로 「빨라졌다」 고 말할 수 없다. 사용자 결정 카드 (2026-12-03 「올리지 않고 기록만」): Design 부분은 측정 기록으로 닫고 코드는 되돌렸다. **Phase 2 의 Layers · 액션 바 시제품은 패널 카운터와 함께 V8 호출 총합 · `reactRenderMeasures` 로 판정한다** (같은 결정).

**남는 것** — ratchet · 패널 카운터 · 판정기 필수 키 (Phase 0) 는 그대로. 다시 열 때: 구획이 다시 그려지지 않게 (memo 가 지나가는 props) 하지 않으면 key 유지만으로는 총비용이 줄지 않는다.

### 5.3 Phase 2 (G2) — 액션 바만 구현, Layers 는 측정 기록 (2026-12-03)

**상한 시제품 (측정 전용, 되돌림)** — 개발 서버 · 22 페이지 · 선택 30 회 + 해제 1 회 · `--call-counts` · 2 회.

| 팔                                        |    React 렌더 |                 V8 호출 |
| ----------------------------------------- | ------------: | ----------------------: |
| 지금                                      | 9,718 · 9,783 | 10,808,679 · 10,861,664 |
| Layers 상한 (행 memo 가 선택 표시를 무시) | 9,333 · 9,246 | 10,621,613 · 10,531,892 |
| 액션 바 상한 (버튼 유지)                  | 8,883 · 8,909 | 10,731,683 · 10,622,162 |

Layers 상한은 선택 표시를 그리지 않는 불가능한 값이다 — 행은 이미 memo (`sameLayerItemProps`) 이고 남은 일은 RAC 안쪽이라 실제 몫은 거의 0. 사용자 결정 카드 (2026-12-03 — 질문 「둘 다 하면 RAC 를 포기하나 · 기능은 유지되나」 뒤 「효과가 적어도 쌓이게되면 크다」) = **액션 바만 진행**. Layers 는 이 기록으로 둔다 (사용자 결정 2 의 측정 기록).

**구현** (아래 측정은 최종 코드):

- `catalogRuntime/actionBar.ts` `stableActionBarModel(shown, next, live)` — `next` 가 같은 버튼 (run 을 뺀 모든 칸: kind · id · labelKey · labelParams · icon · shortcutId · destructive · checked · 하위 항목) 이면 `shown` 을 그대로 돌려준다. 다르면 `next` 의 항목을 감싸 `run` 이 `live()` (누르는 순간 세션의 선택으로 다시 만든 바) 에서 같은 자리 (하위 메뉴 id 경로) 의 항목을 실행하게 한다 — 없으면 아무것도 하지 않는다. `live` 가 바뀌면 (onError 교체) 새로 감싼다.
- `CatalogActionBar.tsx` — 모델은 전처럼 render 때 key (revision · page · 글자 편집 · 선택) 로 만들고 (`useMemo`), 앞 모델을 store 객체 (`catalogActionBarStore`, workspace · onError 마다) 가 들고 있다. 처음 판은 render 중 `setState` 로 바꿔 선택마다 key 를 한 번 더 읽었고 (게이트 A: `getSnapshot` · `controller.current` · `get graph` +4), 두 번째 판은 `useSyncExternalStore` 의 snapshot 에서 만들어 알림마다 모델을 만들었다 (다중 선택 편집 `menuDryRuns` 40 → 48) — 둘 다 고쳤다.
- `ContextualActionBar.tsx` — 정렬 popover (`AlignPopover`) 를 memo.
- ⋯ 메뉴는 누를 때 Canvas 메뉴를 새로 만든다 (`openMenu`) — 이 변경과 무관하게 최신 선택.

**검증** — 단위 `adr330ActionBarStable.test.ts` 3 (같은 버튼 유지 · 라벨 · 토글 · 문맥 · live 바뀜 · press 시점 실행과 하위 메뉴 · 없어진 항목은 no-op) · 렌더 `adr330ActionBarLive.test.tsx` 3 (P → Q 뒤 Duplicate 가 Q 복제 · {P, Q} → {Q, R} 뒤 Group 이 Q · R 묶음 · 각각 undo 1 회 복귀 · ⋯). 원복 RED: 감싼 항목이 그린 명령을 그대로 쓰게 되돌리면 3 실패 (단위 1 · 렌더 2). live `apps/builder/scripts/adr330-action-bar-live.mjs` (Chrome headless, 개발 서버) 7/7 — G2 입력 셋 ① Duplicate ② ⋯ Delete ③ Group 과 각 undo 1 회, page error 0.

**측정** — 개발 서버 · 위와 같은 조건 · 2 회:

|                |    React 렌더 |                 V8 호출 | 액션 바 · Layers · Section mount |
| -------------- | ------------: | ----------------------: | -------------------------------: |
| 변경 전        | 9,718 · 9,783 | 10,808,679 · 10,861,664 |                     31 · 31 · 71 |
| 변경 뒤 (최종) | 8,979 · 8,962 | 10,966,343 · 10,829,991 |                     31 · 31 · 71 |

React 렌더 −8.2%. V8 호출은 노이즈 폭 (같은 코드 2 회 차이 ≈ 1.3%) 안 — 「빨라졌다」 고 말할 수 없고 「다시 그리는 컴포넌트 수가 줄었다」 까지다. 액션 바 카운터 (`actionBarRenders`) 는 바 자체의 commit 이라 그대로 31 이다 — 바는 위치 · 선택 id 가 바뀌어 매번 다시 그려지고, 줄어든 것은 그 안의 버튼이다.

**ratchet** — 선택 부류 7 개의 `reactRenderMeasures` (등급 B) 를 이번 게이트 실행 셋에서 본 가장 큰 값으로 낮췄다: `60` select 7,735 → 7,196 · select-spread 9,278 → 8,673, `600` select 7,533 → 7,084 · select-spread 9,035 → 8,618, `60:sticky-lists` select 13,686 → 13,270, `60:many-pages22` select 9,588 → 8,808 · multi-select-edit 3,433 → 3,144 (`perf-ratchet-gate.mjs` `applyUpdate` 를 이 키에만 — 다른 「하향 가능」 은 run 마다 흔들리는 값이라 건드리지 않았다). 변경 전 코드 (`--judge` 로 위 「변경 전」 1 회째): `60:many-pages22.select.B.reactRenderMeasures` 한도 9,249 → 9,718 로 **경고** — 등급 B 는 차단하지 않는다 (판정기 규칙). 액션 바 카운터는 줄지 않아 A 상한을 낮출 값이 없다.

**전체 게이트** (`pnpm gate:perf-ratchet`, 3 회) — 판정 「측정 불가」 (같은 코드 · 다른 값). 남은 A 초과는 선택이 없는 zoom run 의 그리기 카운트 (`app-pages@zoom0.1` · `many-pages100@zoom0.1` · `@dpr2`) 와 DOM attribute mutation 수로, 같은 코드의 첫 실행 · 재실행에서 값이 달랐다 (예: `60:many-pages22.select.domMutations.attributes` 1,237 → 다음 판 초과 없음).

**남는 것** — Layers 의 선택 비용은 RAC `Tree` 안쪽 (가상 목록 + collection) 이 대부분이다. 줄이려면 사용자 결정 1 (자체 트리 — 새 ADR) 이다.

### 5.4 Phase 3 (G3) — 종결 (2026-12-03)

**production 하니스 빌드 전 · 후** — 전 = `87f6dc5` 에 액션 바 파일 셋 (`actionBar.ts` · `CatalogActionBar.tsx` · `ContextualActionBar.tsx`) 만 되돌린 빌드, 후 = `f952b74`. `--fixed-inputs --call-counts`, 1 회씩 (카운터는 Phase 0 에서 2 회 같은 값).

| 전환 (페이지)        | Section mount | Layers | 액션 바 | V8 호출 전 → 후       |
| -------------------- | ------------: | -----: | ------: | --------------------- |
| 기본 선택열 (22)     |       71 = 71 |     31 |      31 | 5,726,904 → 5,646,215 |
| 같은 타입 (22)       |       64 = 64 |     31 |      31 | 6,083,158 → 6,005,747 |
| 다른 타입 (22)       |     165 = 165 |     31 |      31 | 7,284,417 → 7,282,444 |
| 해제 교대 (22)       |       90 = 90 |     30 |      30 | 5,719,738 → 5,734,589 |
| Style 탭 (22)        |         4 = 4 |     31 |      31 | 7,515,619 → 7,452,215 |
| 다중 선택 편집 (22)  |       10 = 10 |      4 |      26 | 2,527,912 → 2,511,037 |
| 기본 선택열 (34, 5k) |       71 = 71 |     31 |      31 | 5,754,880 → 5,677,677 |
| 다중 선택 편집 (34)  |       10 = 10 |      4 |      26 | 2,675,814 → 2,671,820 |

패널 카운터는 어디서도 높아지지 않았다 (G3). V8 호출은 −0.1 ~ −1.4% (해제 교대만 +0.3%) — Phase 1 에서 노이즈로 본 전 · 후 차이 (0.1 ~ 0.4%) 보다 크지만 1 회씩이라 「줄었다」 고 단정하지 않는다.

**wall-clock** — 22 페이지 select · `--cpu-throttle 4` · 전 / 후 교대 3 쌍 (headless SwiftShader, 방향만):

|                | 전 (3 회)             | 후 (3 회)             | 중앙값 전 → 후 |
| -------------- | --------------------- | --------------------- | -------------- |
| 선택 구간 ms   | 3,128 · 3,168 · 3,202 | 3,302 · 3,172 · 3,422 | 3,168 → 3,302  |
| long task ms   | 2,450 · 2,747 · 2,845 | 2,561 · 2,441 · 3,042 | 2,747 → 2,561  |
| rAF gap p50 ms | 161.7 · 241.8 · 232.2 | 122.1 · 94.1 · 296.3  | 232.2 → 122.1  |

지표마다 방향이 갈린다 — **체감 미확인** (규칙: 카운트가 줄어도 wall-clock 이 노이즈 폭이면 속도 개선을 주장하지 않는다).

**번들** — 보통 production 빌드 (`vite build`) 의 Builder initial JS gzip 1,742,179 B ≤ `BUILDER_CEILING` 1,745,000 (`adr201-bundle-gate.mjs`). 하니스 빌드 쌍의 Δ +453 B (전 1,754,009 → 후 1,754,462 — 하니스 손잡이 포함 빌드라 절대값은 상한과 비교하지 않는다).

**게이트 · 정적 테스트 · live** — 전체 ratchet 게이트는 §5.3 의 3 회 (판정 「측정 불가」 — 통과 · 기록). 마지막 push 는 `PERF_RATCHET=1`. R4 정적 테스트는 둘 대상이 없다 (Design 구획 key 를 바꾸지 않았다). live `adr330-action-bar-live.mjs` 7/7 (최종 코드).

**사용자 결정 1** — 조건은 「A 뒤 Layers 의 RAC 몫 (가상 목록 + collection) 이 선택 1회 비용의 절반을 넘으면」. commit probe 의 RAC 몫은 28.3% (Proposed 실측) · 29.2% (Phase 0 개발 서버) 로 절반에 못 미친다 — 묻지 않고 기록한다. Layers 를 다시 열려면 새 ADR (자체 트리) 이다.

**종결** — Implemented. 들어간 것: 패널 카운터 · 판정기 필수 키 · 다중 선택 run (Phase 0), 액션 바 버튼 유지 (Phase 2). 측정 기록으로 닫은 것: Design 구획 유지 (Phase 1), Layers 패널 몫 (Phase 2).
