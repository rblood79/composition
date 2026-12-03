# ADR-330 breakdown — 요소 선택 1회의 패널 갱신 비용

> 본문: [330-selection-panel-update-cost.md](../330-selection-panel-update-cost.md). 이 문서는 실측 근거 · Phase · 파일 범위를 둔다.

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
