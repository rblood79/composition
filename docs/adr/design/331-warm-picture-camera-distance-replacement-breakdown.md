# ADR-331 breakdown — 미리 기록 picture 의 카메라 거리 교체

> 본문: [331-warm-picture-camera-distance-replacement.md](../completed/331-warm-picture-camera-distance-replacement.md). 이 문서는 실측 근거 · Phase · 파일 범위를 둔다.

## 1. 분리 점검 (4 질문)

이 ADR 은 기존 ADR 의 분리가 아니다 — ADR-266 (미리 기록 도입) · ADR-272 (후보 bounded · 카메라 칸) 가 닫힌 뒤, 그 둘이 남긴 「자리가 0 이면 차례 생략」 의 결과를 다룬다.

1. base / 응용: 해당 없음 (새 추상 없음 — 캐시 정책 한 갈래).
2. schema: 문서 스키마 · 명령 · 저장 형식 변경 0. 보유량 상수 (`canvasMemoryBudget.ts`) 값 변경 0.
3. 선행 전제: ADR-272 Phase 2 의 「미리 기록 자리 0 이면 차례 생략」 을 「자리 0 이고 카메라 칸이 같으면 생략」 으로 좁힌다 — 272 의 HC4 (프레임 안 비용 이동 금지) 는 그대로 받는다. ADR-174 · 273 의 「자원별 상한 · 전역 LRU 없음 · 지연 해제」 도 그대로.
4. Phase 0은 실제 도착 후 idle에서 배정할 수 있었던 서로 다른 picture 키와 후속 프레임 기록을 대조해 정책의 개선 여지를 추정한다.

## 2. 실측 (2026-12-03)

### 2.1 조건

- HEAD `4674b7f`. dev 서버 (`vite --port 5173`) — render counter 는 dev 전용. 4 core 클라우드 컨테이너 · headless Chromium (SwiftShader). 카운트만 인용, wall-clock 은 쓰지 않는다.
- `node apps/builder/scripts/perf-baseline.mjs --lane frame --fixture-kind many-pages --pages 66 --fixed-inputs --classes <부류>`.
- 캐시 상태: `PERF_INIT_SCRIPT` probe 가 부류 시작 · 끝에 `__composition_NODE_PICTURE_CACHE_DEBUG__` 의 size · capacity 를 읽는다 (`counts.fiberProbe`). 모든 부류 시작에서 size 4,096 · capacity 1,024 — 미리 기록이 상한까지 채운 상태.
- 카메라 이동 probe: 다섯째 부류 시작에서 `__COMPOSITION_CATALOG__.workspace.root.pageFrameRects()` 의 x + y 가 가장 큰 page (66 번째, y ≈ 266,975) 가운데로 `canvas.setCamera({ scale: 0.5, … })`.

### 2.2 결과

| 순서 · 부류                                                         | arm  | 퇴거 | 프레임 안 기록 | `warmAfter` 기록 |
| ------------------------------------------------------------------- | ---- | ---: | -------------: | ---------------: |
| `pan,zoom,select,edit,page-switch,panel-toggle,drag` — drag         | main |    0 |             12 |                2 |
| `pan,zoom,page-jump,edit` — page-jump                               | main |  411 |             50 |                0 |
| 같은 순서 — page-jump 뒤 edit                                       | main |    0 |             18 |              375 |
| `pan,select,edit,page-switch,panel-toggle,zoom` + 이동 probe — 이동 | main |  411 |            239 |              172 |
| 같은 순서 — 이동 뒤 zoom                                            | main |  411 |            409 |                0 |
| 같은 순서 — 이동                                                    | 시험 |    0 |            239 |                0 |
| 같은 순서 — 이동 뒤 zoom                                            | 시험 |  457 |            581 |                0 |

- 시험 = 미리 기록 하한을 `ceil(4096 / 0.9)` 로 · 미리 기록 스탬프를 `−순번` 으로 (먼 것부터 퇴거). unit 2 개 RED → GREEN 확인 뒤 live 에서 프레임 안 기록 +27 % 로 되돌렸다.
- 11-11 의 drag 퇴거 411 은 재현되지 않았다 — drag 의 기록 12 는 모두 기존 entry 교체 (`pictureColdInvalidated` 11 · `pictureColdFirst` 1) 라 개수가 늘지 않는다.

## 3. Phase

### Phase 0 — 카운트와 불리 부류 (G0)

- 하니스 부류 `page-jump-zoom`: 먼 page 로 이동 (`page-jump` 의 `jump(true)` 와 같은 카메라) → 도착 2 rAF → **`flushWarmup` 1 회** (두 arm 같은 호출 — 리뷰 h2: 기존 `page-jump` 는 도착부터 홈 복귀까지 wheel 90 회 동안 `flushWarmup` 0 회라 교체가 일할 기회가 없다) → 줌 burst (`zoom` 부류와 같은 입력) → 팬 burst → 홈 복귀. 판정 카운트는 flush 뒤 구간의 프레임 안 기록 (`counts.render.contentRecordedElements` 를 구간 표지로 나눠 싣는다). `--fixed-inputs` 에서 결정적. 2026-12-03 의 init-script probe (도착 뒤 부류 사이 `warmAfter` 가 idle 을 준 경우 — main 648) 와 같은 모양을 부류 하나로 옮긴다.
- `pictureColdReplaceable`은 dev 측정 전용이다. 기준 arm의 실제 idle 차례가 시작될 때 Phase 1과 같은 교체 모드 진입 조건(남은 자리 0, 새 카메라 칸)을 확인한다. 일반 채우기로 시작한 차례는 제외한다. 차례가 생략되거나 중단돼 배정을 완료하지 못하면 그 차례의 기여는 0이다. 자리 0에서 기존 준비 루프가 반환하기 전에 진단용 배정을 실행하며 실제 캐시와 LRU 스탬프는 건드리지 않는다.
- 그 시점에 기록 가능한 사각형 안의 가까운 후보부터, 아직 프레임이 쓰지 않았고 K 보호 창 밖에 있는 먼 희생 항목부터 짝짓는다. 후보 거리 < 희생 거리 × r인 쌍만 최대 R개 배정한다. 배정한 양쪽 ID는 목록에서 소비한다. 후보의 picture 키(ID·dataRef·width·height)를 보관하고 flush 뒤 줌·팬의 첫 사용에서 꺼낸다. 같은 키의 full cold 기록만 분자에 한 번 더한다. 먼저 hit·무효화·키 변경·캐시 초기화가 발생하면 해당 배정은 폐기한다. 새 차례와 측정 구간 사이에 배정을 이월하지 않는다.
- G0 보고서에 R·r·K를 기록하고 Phase 1과 같은 값으로 비교한다. 값이 달라지면 G0 배정을 다시 산출한다. Phase 0에서 후보 picture를 생성하지 않으므로 기록 실패와 실제 바이트 거부는 G1·G2에서 확인한다. 이 비율은 구조적으로 줄일 수 있는 몫의 추정 상한이다.
- ratchet run `60:many-pages66` 등록 (`--add-run`) — 부류 `page-jump,page-jump-zoom,drag,edit`. 등록 키 = 프레임 안 기록 · 퇴거 · `warmAfter` 기록 (등급 A, 필수). **idle 교체 키 (`warmReplaced` · `warmReplaceScanned`) 는 Phase 0 에 없다** — 0 으로 등록하면 Phase 1 의 정상 교체 1 회가 A 초과로 `--update` 를 막는다 (리뷰 h4 — 판정기에 프레임 기록 50 → 49 · 교체 · 탐색 0 → 1 을 넣으면 A 초과 2).
- 분모는 같은 flush 뒤 줌·팬 구간의 `contentRecordedElements`다. 0이면 측정 불가, 분자가 30% 미만이면 no-go. 반례는 후보 40개·미보호 희생 1개·후속 cold 40건에서 최대 1/40(2.5%), 희생 0개에서 0/40이다.

### Phase 1 — 교체 (G1 · G2)

- `nodePictureCache.ts`:
  - 미리 기록분 (스탬프 ≤ 0) 목록 (세대 번호 포함).
  - **교체 거래** `replaceWarmNodePicture(victimId, candidate…)` — (1) 후보 picture 가 이미 기록돼 손에 있고 (2) 희생이 있고 스탬프 ≤ 0 이고 그 세대가 보호 창 밖이며 (3) `totalBytes − victim.bytes + candidate.bytes ≤ MAX_NODE_PICTURE_BYTES × 0.9` 일 때만 희생 해제 (지연) + 후보 저장을 한 번에. 아니면 `false` — 호출자가 후보를 지연 해제하고 차례를 멈춘다. **`evictLeastRecentlyUsed` 를 부르지 않는다** (리뷰 h3 — 지금 `storeNodePicture` 는 바이트 초과 때 넘침 퇴거를 불러 1 KiB 희생 → 2 MiB 후보 교체가 프레임 사용분 6 개와 새 후보까지 밀어냈다).
  - idle에서 `{ stream, revision, cameraKey, order }`를 발행한다. 거리 퇴거를 채택할 경우 `CatalogCanvasScene.contentNode().renderSkia` 진입 시 이번 stream·presentationRevision과 `warmupCameraKey(bounds, zoom)`을 `beginNodePictureFullRecord`에 전달한다. bounds는 이번 draw의 padded bounds, zoom은 renderer가 이 draw 직전에 설정한 값이다. 첫 캐시 저장부터 full 기록 종료 시 용량 조정까지 이 키로 비교한 뒤 해제한다. 유효한 full 기록 키가 없는 damage·기타 저장은 기존 스탬프 순서를 사용한다. 종료 시점의 `requestNodePictureWarmup`은 다음 idle 예약만 담당한다.
- `nodePictureWarmup.ts`의 준비·기록 루프와 `warmupOrder`에서 차례 시작 시 자리 0이고 카메라 칸이 바뀐 경우 교체 모드로 진입한다. 일반 채우기와 교체 중 선택한 모드는 해당 차례 동안 유지한다. 후보는 사각형 질의 안의 기록 가능한 요소만 사용한다. 선형 보충 없이 가까운 후보 최대 R개를 고르고, 보호 창 밖의 먼 미사용 항목과 거리 조건을 만족할 때 HC3 거래를 실행한다. 후보·희생의 거리 계산은 모두 계측하고 기존 `PREPARE_BATCH`마다 양보한다.
- `canvasMemoryBudget.ts`: R · r · K 를 표에 둔다 (값은 사용자 결정).
- unit (G1, 실제 캐시 API + 모의 `approximateBytesUsed`):
  - 먼 미리 기록분만 교체 · 스탬프 > 0 불변 · 차례당 R.
  - 바이트 반례: 총바이트를 64 MiB × 0.9 근처로 채운 뒤 1 KiB 희생 → 2 MiB 후보 — 거래 거부 · 넘침 퇴거 0 · 프레임 사용분 퇴거 0 · 후보 지연 해제.
  - 홈 → 먼 칸 → 홈을 두 번 반복한다. R=1, r=0.5, K=2에서 슬롯 1개는 첫 교체 후 보호된다. 기존 미사용 3개·목적지 후보 2개는 방문별 1·0·1·0회도 허용한다. 두 사례 모두 각 거래의 삽입 ID·칸과 희생 ID를 대조해 보호 중인 삽입 ID의 재퇴거가 0인지 검사한다. 보호를 끄면 슬롯 1개 사례에서 되돌림이 발생해야 한다.
  - 같은 stream·revision에서 카메라 A → B로 옮기고 B의 첫 draw 안에서 넘침을 유발한다. B용 idle 전에는 A의 거리 순위와 다른 스탬프 순서의 희생 ID를, B 순위 발행 뒤에는 B 순서의 희생 ID를 확인한다.
  - 교체 모드에서 후보가 사각형보다 적어도 선형 보충 0 · `warmReplaceScanned` ≤ 사각형 항목 + 미리 기록분.
  - 원복 RED (각 항목).
- G2는 `page-jump-zoom`의 flush 뒤 줌·팬 프레임 기록을 main보다 낮추고, 기존 부류와 `page-jump`의 `warmAfter` 기록을 main 이하로 유지한다.
- 각 교체 차례의 시작에 R, 사각형 질의의 서로 다른 항목 수, 미사용 picture 수를 고정한다. yield 후 재개해도 같은 차례에 누적한다. 하니스는 완료·중단된 각 차례의 실제 교체 수와 후보·희생 거리 계산 합을 HC4에 대조한다. 둘 중 하나라도 초과한 차례 수를 `counts.warmBudgetViolations`에 넣는다. 부류 안의 명시적 flush와 종료 후 warmAfter를 모두 포함하고, 작업량·분모 원자료는 `counts` 밖 진단 필드에만 싣는다(기본 `counts.render` snapshot에서도 제외). 계측 채널이 있고 차례가 없으면 0, 채널이 누락되면 키를 생략해 필수 키 검사가 실패하게 한다.
- Phase 1에서 모든 대상 부류의 위반 수가 0인 같은 조건의 보고 2개로 `--add-keys … --keys warmBudgetViolations --required`를 실행해 A=0을 등록하고 프레임 키는 `--update`로 하향한다. G2의 판정기 반례는 R=410일 때 교체 1회 보고로 갱신 → 2회 보고로 다시 갱신해도 둘 다 통과하고 A=0 유지, 411회 또는 거리 계산 예산 +1은 A 초과, 키 누락은 측정 실패다. 예산 이내인 다른 차례가 한 차례의 초과를 상쇄할 수 없다.

### Phase 2 — production 짝 · live (G3 · G4)

- production 빌드 짝 (`perf:build-dist`, main ↔ HEAD 교대 3 쌍) — 이동 · 줌 · 팬의 표시 간격 p95 / p99 · long task (방향만).
- live — 실제 builder 에서 66 장 이상 문서의 먼 page 이동 → 줌 → 홈 복귀 (빈 자리 · 늦게 그려지는 요소 · 콘솔 오류 0). 본문 `### Live Exercise`.
- CHANGELOG · README 상태 갱신.

### 2차 리뷰 반례 검증 (2026-12-04)

| 지적 | 검증 방법                                                                                                           | 결과                                                                                                                                  |
| ---- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| H1   | 일대일 배정 모형. 후속 cold 40건에 미사용 희생 1개 또는 0개                                                         | 각각 1/40(2.5%), 0/40. 보호·거리 조건 탈락, 키 변경, 중복 사용은 분자에서 제외                                                        |
| H4   | 격리된 보고서로 저장소 ratchet CLI의 `--add-keys --required`, `--update` 2회, `--judge` 실행                        | 교체 1→2회 허용, 프레임 상한 50→49→48, 위반 상한 0 유지. 교체 411회(R=410), 탐색 예산 +1, 필수 키 누락 각각 차단                      |
| M1   | renderer의 zoom 설정과 scene의 full 기록 시작·draw·idle 요청 순서를 소스로 확인하고 첫 퇴거를 키 비교 모형으로 검증 | A 순위만 있는 B 첫 draw는 스탬프 순서, B 순위 발행 후에는 B 순서. 실제 첫 draw의 캐시 퇴거는 G1 대상                                  |
| M2   | R=1·r=0.5·K=2 왕복 모형에서 삽입·희생 ID를 대조                                                                     | 슬롯 1개와 3개 모두 보호 ID 재퇴거 0회. 슬롯 3개의 두 번째 방문에서는 다른 후보를 1회 준비. 보호를 끈 슬롯 1개 대조군에서 재퇴거 발생 |

### Phase 0 착수 기록 (2026-12-04)

HEAD `91c8127bc` 작업 트리에서 dev Builder와 headless Chrome으로 66페이지 합성 문서를 생성했다. `--fixed-inputs --classes page-jump,page-jump-zoom,drag,edit`로 새 브라우저 컨텍스트에서 두 번 측정했다. 두 보고서의 아래 카운트가 일치했고 page 오류와 console 오류는 모두 0건이었다.

| 부류           | 전체 프레임 기록 | 퇴거 | warmAfter 기록 |
| -------------- | ---------------: | ---: | -------------: |
| page-jump      |              417 |  822 |              0 |
| page-jump-zoom |              215 |  411 |            196 |
| drag           |               12 |    0 |              2 |
| edit           |               54 |    0 |             10 |

`page-jump-zoom`의 도착 후 flush부터 줌·팬 settle까지 기록한 분모도 각각 215건이다. `60:many-pages66`에 표의 세 카운트와 해당 부류의 `postFlush.contentRecordedElements`를 필수 등급 A로 등록했다. 두 보고서 모두 해당 run 판정을 통과했다. 분모를 216으로 올린 입력은 초과, 분모를 제거한 입력은 측정 누락으로 검출됐다.

착수 당시 G0는 진행 중이었다. 사용자 결정 1·2의 R·r·K를 확정한 뒤 동일 구간의 `pictureColdReplaceable`을 측정한다. 분모가 215건이면 Phase 1 진입 기준은 65건 이상이다.

### G0 판정 (2026-12-04)

제안값 R=410, r=0.5, K=2로 판정했다. HEAD `91c8127bc`의 격리 checkout에서 측정 하니스와 dev 캐시의 빈자리 조회를 적용하고, 위 네 부류를 같은 순서로 두 번 실행했다. 각 실행에서 새 66페이지 문서를 사용했다.

| 도착 직후 관측값                  | 1회 | 2회 |
| --------------------------------- | --: | --: |
| idle 호출 직전 빈자리             | 405 | 405 |
| 시작한 차례                       |   1 |   1 |
| 일반 채우기로 기록한 picture      | 405 | 405 |
| 줌·팬 구간의 프레임 기록          | 215 | 215 |
| 교체로 준비 가능한 후속 cold 기록 |   0 |   0 |

교체 후보는 빈자리가 0개인 상태에서 시작한 차례에만 배정한다. 일반 채우기가 405번째 자리를 채우면 그 차례는 끝난다. 따라서 이번 구간에서 교체로 배정 가능한 키는 공집합이고, `pictureColdReplaceable`은 0이다. 두 보고서 모두 네 부류의 필수 카운트가 기준선과 같았고 page·console 오류는 0건이었다.

예비 probe 실행은 idle 기록이 0건이고 후속 기록이 620건으로 기준선과 달랐다. 공유 checkout의 재시도도 edit 단계에서 중단됐다. 판정에는 기존 flush를 호출한 격리 실행 2회의 보고서를 사용했다.

**G0 no-go.** 0/215건(0%)으로 기준 65건(30%)에 미달해 Phase 1·2를 종결했다. 검증 범위는 이 66페이지 합성 시나리오다. 실제 프로젝트에서 교체 모드가 발생하는 빈도는 측정하지 않았다.

## 4. 파일 범위 (추정)

| 파일                                                                   | 변경                                 |
| ---------------------------------------------------------------------- | ------------------------------------ |
| `apps/builder/src/builder/workspace/canvas/skia/nodePictureCache.ts`   | 교체 거래 · draw 키와 idle 순위 비교 |
| `apps/builder/src/builder/catalogRuntime/canvasScene.ts`               | full draw 진입·종료 키 전달          |
| `apps/builder/src/builder/workspace/canvas/skia/nodePictureWarmup.ts`  | 교체 모드 · 카메라 칸 조건           |
| `apps/builder/src/builder/workspace/canvas/skia/canvasMemoryBudget.ts` | R · r · K                            |
| `apps/builder/src/builder/workspace/canvas/skia/renderCounters.ts`     | G0 분자 · 차례별 작업량 계측         |
| `apps/builder/scripts/perf-baseline.mjs`                               | 부류 `page-jump-zoom`                |
| `apps/builder/perf/ratchet.json`                                       | run 등록 · 하향                      |
| unit 2 ~ 3 파일 (`nodePictureWarmup.test.ts` 옆)                       | G1                                   |

예상 범위는 구현 파일 7개와 인접 테스트 2~~3개다. Phase 0~~2, G0~G4.
