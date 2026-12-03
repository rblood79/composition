# ADR-331 breakdown — 미리 기록 picture 의 카메라 거리 교체

> 본문: [331-warm-picture-camera-distance-replacement.md](../331-warm-picture-camera-distance-replacement.md). 이 문서는 실측 근거 · Phase · 파일 범위를 둔다.

## 1. 분리 점검 (4 질문)

이 ADR 은 기존 ADR 의 분리가 아니다 — ADR-266 (미리 기록 도입) · ADR-272 (후보 bounded · 카메라 칸) 가 닫힌 뒤, 그 둘이 남긴 「자리가 0 이면 차례 생략」 의 결과를 다룬다.

1. base / 응용: 해당 없음 (새 추상 없음 — 캐시 정책 한 갈래).
2. schema: 문서 스키마 · 명령 · 저장 형식 변경 0. 보유량 상수 (`canvasMemoryBudget.ts`) 값 변경 0.
3. 선행 전제: ADR-272 Phase 2 의 「미리 기록 자리 0 이면 차례 생략」 을 「자리 0 이고 카메라 칸이 같으면 생략」 으로 좁힌다 — 272 의 HC4 (프레임 안 비용 이동 금지) 는 그대로 받는다. ADR-174 · 273 의 「자원별 상한 · 전역 LRU 없음 · 지연 해제」 도 그대로.
4. 전제 검증은 판독에 미루지 않는다 — Phase 0 (G0) 의 몫 표가 「미리 기록이 있었으면 재생만 했을 프레임 안 기록」 의 비율로 go / no-go 를 가른다.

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
- render counter 추가 (dev 전용): `pictureColdReplaceable` — 프레임 안 cold 기록 가운데 (1) 지금 카메라 칸의 idle 차례가 그 프레임 전에 한 번 이상 돌았고 (2) 그 요소가 그 차례의 후보 상위 k 안이었고 (3) 그 차례 끝에 스탬프 ≤ 0 인 미리 기록분이 1 개 이상 있었던 것 (리뷰 h1 — 캐시 4,096 개를 모두 프레임이 쓴 경우의 첫 기록은 교체로 줄일 수 없으니 세지 않는다). 차례는 끝날 때 (카메라 칸 · 후보 상위 k 집합 · 희생 가능 수) 를 남긴다.
- ratchet run `60:many-pages66` 등록 (`--add-run`) — 부류 `page-jump,page-jump-zoom,drag,edit`. 등록 키 = 프레임 안 기록 · 퇴거 · `warmAfter` 기록 (등급 A, 필수). **idle 교체 키 (`warmReplaced` · `warmReplaceScanned`) 는 Phase 0 에 없다** — 0 으로 등록하면 Phase 1 의 정상 교체 1 회가 A 초과로 `--update` 를 막는다 (리뷰 h4 — 판정기에 프레임 기록 50 → 49 · 교체 · 탐색 0 → 1 을 넣으면 A 초과 2).
- 몫 표: 프레임 안 기록 = `pictureColdReplaceable` / 그 밖 (첫 기록 · 후보 밖 · 희생 없음). go = 첫째 몫 ≥ 30 %.

### Phase 1 — 교체 (G1 · G2)

- `nodePictureCache.ts`:
  - 미리 기록분 (스탬프 ≤ 0) 목록 (세대 번호 포함).
  - **교체 거래** `replaceWarmNodePicture(victimId, candidate…)` — (1) 후보 picture 가 이미 기록돼 손에 있고 (2) 희생이 있고 스탬프 ≤ 0 이고 그 세대가 보호 창 밖이며 (3) `totalBytes − victim.bytes + candidate.bytes ≤ MAX_NODE_PICTURE_BYTES × 0.9` 일 때만 희생 해제 (지연) + 후보 저장을 한 번에. 아니면 `false` — 호출자가 후보를 지연 해제하고 차례를 멈춘다. **`evictLeastRecentlyUsed` 를 부르지 않는다** (리뷰 h3 — 지금 `storeNodePicture` 는 바이트 초과 때 넘침 퇴거를 불러 1 KiB 희생 → 2 MiB 후보 교체가 프레임 사용분 6 개와 새 후보까지 밀어냈다).
  - 거리 순위 setter `setWarmEvictionRank({ stream, revision, cameraKey, order } | null)` — `evictLeastRecentlyUsed` 는 스탬프 ≤ 0 끼리의 순서에 쓰되, 넘침 때의 stream · revision · **카메라 칸** 이 순위와 다르면 버리고 지금 순서로 (리뷰 m1 — 같은 stream 에서 카메라만 옮긴 뒤 첫 퇴거가 이전 화면 순위를 쓰는 경우). 프레임 쪽 카메라 칸은 `requestNodePictureWarmup` 이 매 full 기록 끝에 넘기는 값.
- `nodePictureWarmup.ts`: `warmupOrder` 의 `room <= 0` 조기 반환을 「카메라 칸이 같을 때만」 으로. 자리가 없으면 교체 모드 — 후보는 **사각형 질의 결과만** (선형 보충 `collectLinearCandidates` 금지 — 리뷰 m3), k = min(R, 후보 수) (사용자 결정 1), 희생 후보의 거리를 `PREPARE_BATCH` 단위로 계산해 먼 순서, 후보 거리 < 희생 거리 × r 이고 희생 세대가 최근 K 칸 밖일 때 (사용자 결정 2) 거래. `warmReplaceScanned` = 후보 거리 계산 + 희생 거리 계산.
- `canvasMemoryBudget.ts`: R · r · K 를 표에 둔다 (값은 사용자 결정).
- unit (G1, 실제 캐시 API + 모의 `approximateBytesUsed`):
  - 먼 미리 기록분만 교체 · 스탬프 > 0 불변 · 차례당 R.
  - 바이트 반례: 총바이트를 64 MiB × 0.9 근처로 채운 뒤 1 KiB 희생 → 2 MiB 후보 — 거래 거부 · 넘침 퇴거 0 · 프레임 사용분 퇴거 0 · 후보 지연 해제.
  - 왕복 반례: 홈 → 먼 page → 홈 → 먼 page (두 왕복) — r 만이면 교체 4 회 (리뷰 m2 재현), K 2 면 첫 이동분만.
  - 카메라만 옮긴 뒤 (stream · revision 같음) 첫 넘침 퇴거가 이전 순위를 쓰지 않음.
  - 교체 모드에서 후보가 사각형보다 적어도 선형 보충 0 · `warmReplaceScanned` ≤ 사각형 항목 + 미리 기록분.
  - 원복 RED (각 항목).
- G2: Phase 0 run 으로 main 대비 — `page-jump-zoom` 의 flush 뒤 프레임 안 기록 감소 (판정), `page-jump` · 나머지 ≤, `page-jump` 의 `warmAfter` 기록 ≤. 같은 커밋에서 (1) 프레임 키 `--update` 하향 (2) idle 키 등록 — 상한은 측정값이 아니라 HC4 산식 (교체 ≤ R × 그 부류의 카메라 칸 수, 탐색 ≤ 사각형 항목 + 미리 기록분 × 칸 수) 을 ratchet 에 적고 사유를 커밋 메시지에 (3) 커밋 전에 판정기를 새 보고로 돌려 A 초과 0 · 측정 누락 0.

### Phase 2 — production 짝 · live (G3 · G4)

- production 빌드 짝 (`perf:build-dist`, main ↔ HEAD 교대 3 쌍) — 이동 · 줌 · 팬의 표시 간격 p95 / p99 · long task (방향만).
- live — 실제 builder 에서 66 장 이상 문서의 먼 page 이동 → 줌 → 홈 복귀 (빈 자리 · 늦게 그려지는 요소 · 콘솔 오류 0). 본문 `### Live Exercise`.
- CHANGELOG · README 상태 갱신.

## 4. 파일 범위 (추정)

| 파일                                                                   | 변경                                        |
| ---------------------------------------------------------------------- | ------------------------------------------- |
| `apps/builder/src/builder/workspace/canvas/skia/nodePictureCache.ts`   | 미리 기록분 목록 · 한 개 퇴거 · 순위 setter |
| `apps/builder/src/builder/workspace/canvas/skia/nodePictureWarmup.ts`  | 교체 모드 · 카메라 칸 조건                  |
| `apps/builder/src/builder/workspace/canvas/skia/canvasMemoryBudget.ts` | R · r 상수                                  |
| `apps/builder/src/builder/workspace/canvas/skia/renderCounters.ts`     | counter 3                                   |
| `apps/builder/scripts/perf-baseline.mjs`                               | 부류 `page-jump-zoom`                       |
| `apps/builder/perf/ratchet.json`                                       | run 등록 · 하향                             |
| unit 2 ~ 3 파일 (`nodePictureWarmup.test.ts` 옆)                       | G1                                          |

신규 ≈ 2 · 변경 ≈ 6 파일. Phase 0 ~ 2 · G0 ~ G4.
