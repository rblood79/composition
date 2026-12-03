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

- 하니스 부류 `page-jump-zoom`: 먼 page 로 이동 (`page-jump` 의 `jump(true)` 와 같은 카메라) → 줌 burst (`zoom` 부류와 같은 입력) → 홈 복귀. `--fixed-inputs` 에서 결정적.
- render counter 추가 (dev 전용): `warmReplaced` (교체 기록 수) · `warmReplaceScanned` (거리 계산한 미리 기록분) · `pictureColdWarmMissed` (프레임 안 cold 기록 중 그 차례의 후보 사각형 안이었던 것 — 몫 표의 분자).
- ratchet run `60:many-pages66` 등록 (`--add-run`) — 부류 `page-jump,page-jump-zoom,drag,edit`.
- 몫 표: 프레임 안 기록 = 첫 기록 / 미리 기록 후보였는데 자리 없어 못 한 것 / 그 밖. go = 둘째 몫 ≥ 30 %.

### Phase 1 — 교체 (G1 · G2)

- `nodePictureCache.ts`: 미리 기록분 (스탬프 ≤ 0) 목록과 한 개 퇴거 API (`evictWarmNodePicture(id)` — `invalidateNodePicture(id, "evicted")` 경유, 지연 해제). 거리 순위 setter (`setWarmEvictionRank(rank | null)` — 차례의 stream · revision 과 함께, 맞지 않으면 무시) 를 `evictLeastRecentlyUsed` 가 스탬프 ≤ 0 끼리의 순서에 쓴다 (사용자 결정 3).
- `nodePictureWarmup.ts`: `warmupOrder` 의 `room <= 0` 조기 반환을 「카메라 칸이 같을 때만」 으로. 자리가 없으면 교체 모드 — 후보 k = min(R, 후보 수) (사용자 결정 1), 미리 기록분의 거리를 `PREPARE_BATCH` 단위로 계산해 먼 순서 큐, 후보 거리 < 희생 거리 × r (사용자 결정 2) 일 때만 1 버림 + 1 기록.
- `canvasMemoryBudget.ts`: R · r 을 표에 둔다 (값은 사용자 결정).
- unit (G1): 먼 미리 기록분만 교체 · 프레임 사용분 (스탬프 > 0) 불변 · R 상한 · r 히스테리시스 (왕복 2 회에 교체 왕복 0) · 지연 해제 큐 경유 · 낡은 순위 무시 · 넘침 퇴거가 미리 기록분끼리 먼 것부터. 원복 RED.
- G2: Phase 0 run 으로 main 대비 — `page-jump-zoom` · `page-jump` 프레임 안 기록 감소, 나머지 ≤, `page-jump` 의 `warmAfter` 기록 ≤. ratchet 하향 같은 커밋.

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
