# ADR-211: 차트 표시 예산 — 픽셀 폭 기준 마크 수와 창·축약 계약

> **현행 구현** 공용 계산은 [rendering의 차트 모듈](../../../packages/rendering/src/chart/), 속성은 [Chart 바인딩](../../../packages/shared/src/catalog/bindings/Chart.binding.ts), DOM 구현은 [RechartsChart](../../../packages/shared/src/components/chart/RechartsChart.tsx)에서 찾는다. [추가 설계](../352-chart-presentation-interaction-data.md)는 진행 중이다. 아래 기록의 경로와 수치는 결정 당시 기준이다.

## Status

Implemented — 2026-09-11 (P0–P5 전부 PASS, G4 사용자 승인 2건 반영). In Progress 2026-09-11 (P1–P4). Proposed 2026-09-10 (코드 기준 `2a9ab37fc`, ADR-210 Implemented 직후). 사용자가 방향과 제목을 정함 (분리 4질문 lock-in: [breakdown §1](../design/211-chart-display-budget-pixel-fit-window-decimation-breakdown.md#1-범위--선행-관계-분리-4질문-lock-in)). round 1 (codex, HIGH 3 · MEDIUM 6) 반영 → round 2 수리 검증 (HIGH 1 · MEDIUM 3 · LOW 1) 반영 — [reviews/211.md](../reviews/211.md). 판독 루프는 **실행자 종결** (review-loop-closure §1 상한 도달, 사용자 지시 2026-09-10 "초기 설계를 흔들지 않게 한 번에 끝내자"): 극값 선택의 마크 상한을 실제 점 수 `S × |U| × k ≤ M` + 적응 B 로 고정, pie 링은 개수 예산 밖, domain 은 transformed 전체, 결측 gap sentinel, Slider Page 키 요구 철회.

**P0 spike PASS (G0) — 2026-09-10** (evidence `211-p0-spike.md` (로컬), 하니스 `apps/builder/scripts/adr211-budget-{model,pixel}-spike.mjs` · `adr211-impact-inventory.mjs`, 제품 코드 변경 0): 최소 단위 light/dark 실측 `minSlot 8 · minPointGap 3 · minArc 5 · minAxisGap 12 · minRing 5` · 모델 비용 (20,000행 × S 4 모델 12–15ms, 50,000 은 line path 120ms) → **`R` 20,000** · 마크 비용이 종류별로 20배 달라 **`M` 800 (요소 마크) + `P` 5,000 (경로 점)** 으로 분리 · `windowTrackHeight` 24 · Slider 키보드 byte 일치 (창 트랙은 canonical 노드가 아니라 RechartsChart 안의 뷰 상태 Slider — canonical `value` 는 controlled 라 키가 막힌다) · `displayBudget` 객체 → 평면 키 4개 (catalog 에 객체 kind 없음) · 반례 오라클 39/39 · 영향 집합 로컬 0/0/0. 계약 보정 2건은 값·저장 모양의 정정이며 설계 (세 예산 · 창/집계/극값/others · 두 leg 동일) 는 그대로다.

**P1 PASS (G1) — 2026-09-11** (evidence `211-p1-budget-model.md` (로컬), 하니스 `apps/builder/scripts/adr211-chart-p1-live.mjs`): `packages/specs/src/chart/budget.ts` (fit · fitEff · 창 clamp · 행 상한) + `model.ts` (`resolveChartModel` — Canvas `computeChartScene` 과 DOM `resolveChartData(view)` 가 같이 부르는 input→transformed→visible) + `layout.ts` (순수 이동) · `ChartMetrics` 예산 9 필드 (rule chart 채널 `budget`, catalog Chart 항목에 P0 값) · Canvas 200행 slice 삭제 (`CHART_SAMPLE_ROWS` 참조 0, 행 상한 `R` 20,000 은 spec 에서 두 leg 동일) · 손계산 오라클 18/18 · fit 0/1/2 · 같은 크기 두 leg visible 범주·값 byte 동일 · byte 동일 집합 회귀 0 · live 1,000 범주 bar → Canvas/Preview 41 막대, (A) 5,000 행 → 두 leg 같은 합. 사용자-가시 변경 (A)/(B) 시작 — CHANGELOG 기록.

**P2 PASS (G2) — 2026-09-11** (evidence `211-p2-overflow.md` (로컬), 하니스 `apps/builder/scripts/adr211-chart-p2-live.mjs`): 축 종류 (엄격 ISO-8601 + 단조 → `ordinal`, `budgetAxis` opt-in) · bucket 집계 (`sum/mean/max/min`, 라벨 `첫 ~ 끝`, tooltip/값 라벨 접미) · bucket 극값 선택 (시리즈별 min/max + gap sentinel, 적응 B 로 `S×|U| ≤ P` · `S×|U|×k ≤ M`, `B=1` 초과 시 `too-many-series` + 집계 fallback) · others (ranking `Σ|v|`, synthetic 범주 `__others__`, 라벨 `budgetOthersLabel ?? "Other"`, `--chart-others` 토큰을 두 leg 가 rule `chart.others` 에서) · domain 은 transformed 전체 · `budget*` validator (지원표 ✗ → `presentation.ok=false`). R3 독립 오라클 (원본 스캔) 전부 PASS · live 세 모드 두 leg 일치. 판독 HIGH 1 (극값 fallback 의 접미 누락 → `applied` 분리) 수리. 다음: P3 (Preview 창 Slider · Canvas 비활성 트랙 · `budget*` 4 키 결선 · Properties 컨트롤 · 안내 문구).

**P3 PASS (G3) — 2026-09-11** (evidence `211-p3-window-wiring.md` (로컬), 하니스 `apps/builder/scripts/adr211-chart-p3-live.mjs`): 창 모드에서 범주가 넘치면 layout 이 플롯 아래에 `windowTrackHeight 24` 를 두 leg 같이 예약 (창 판정 뒤 2-pass, 순환 0) — DOM 은 shared RAC `Slider` (변경 0, thumb 하나 · `0 … n − fitEff` · step 1 · PageUp/Down 은 RAC 기본) 를 뷰 상태로 얹고 (canonical write 0, 결정적 reset 키 · clamp) Canvas 는 같은 자리에 비활성 트랙 마크 (`fillRole`) 를 그린다. `budget*` 4 키는 §2.6 inventory 전 단계 결선 (accepts · `toRacProps` · `Chart.tsx` · Skia allowlist · `ChartBudgetControls` 스칼라 patch · 지원표 밖 항목 비활성) · 패널 안내 `chart.budgetHint` 는 Canvas 크기의 같은 모델. live 13/13 — Canvas 트랙 픽셀 · Preview/publish Slider End 로 마지막 창 · 극값 점 수 ≤ M · 집계 접미 tooltip · pie others 라벨 · dark `--chart-others` 대비 3.42 · Properties → reload → 두 leg → Export → publish. 판독 HIGH 0 · MEDIUM 1 (전역 라벨 맵 충돌) 수리. 다음: P4 (성능·번들 — G4-engineering / G4-policy 분리).

**P4 측정 완료 — 2026-09-11** (evidence `211-p4-perf-bundle.md` (로컬), 하니스 `apps/builder/scripts/adr211-chart-perf.mjs` 신규 + `adr210-runtime-perf` · `adr209-builder-frame-ab --profile` · `adr209-bundle-closure` · `adr209-f4-production-network`; before `53c761c8b` / after 최종 `337c8e22a`, 둘 다 clean worktree + 원래 lockfile). **G4-engineering 5 항목 중 4 PASS**: Builder `render.frame` p95 columns800 vs group800 5쌍 |Δ| ≤ 1.5ms 이고 각각 before 이하 (columns 22.4 → 4.8–5.9 · group 9.4–10.0 → 6.0–7.6) · runtime static W800 4종 16.6–17.6ms (bar before 63.7) · 5,000행 × S 4 모델 최대 p95 4.9ms · production network 9/9. 불리 창 이동 (폭 2,000 · S 8 · 8,000 셀 · 실제 ArrowRight 20회) bar 33.6 / line 25.0 / area 24.3ms (before 전체 렌더 bar 508.6). 측정이 찾은 수리 2건 (동작 변경 0): `0df46145e` 창 Slider 를 `Chart.tsx` render prop 으로 (lazy 청크의 shared Slider import 가 만든 청크 분리 −2.5 KiB) · `95808fe7a` Skia `renderPath` SVG `d` → `Path` LRU 캐시 (행 상한 제거 뒤 선/영역 path 33~65 KB 재파싱이 group800 frame +8ms → 수리 후 before 이하). **번들 순증**: Preview +5,653 · Publish +5,314 PASS · **Builder +6,762 B (한도 6,144, +618 B 초과 — 남은 순증은 specs 예산 코드 4.0 KiB + 패널/i18n 2.0 KiB)**. 판독 HIGH 0 · MEDIUM 1 (LRU 개수 절벽 → 개수·바이트 이중 상한) 수리. live: P3 하니스 13/13 재실행 (main `95808fe7a`). **사용자 결정 (2026-09-11) — G4 PASS**: ① Builder 순증 한도 **7 KiB 승인** (문자열·기능 축소 기각) · ② 전체 initial **Builder 1,304,030 B / Preview 636,268 B 한시 재승인** (실측값 상한, 여유분 없음), 나머지 기준과 기존 만료 조건 (2026-10-10 또는 initial 영향 변경 시) 유지 — ADR-210 상한 (1,297,311 / 630,625) 대체. 이 조건으로 P5 진행.

**P5 PASS (G5) — 2026-09-11 · Implemented** (evidence `211-p5-closure.md` (로컬)): 최종 `337c8e22a` 에서 `pnpm codex:preflight` FAIL 0/WARN 0 · builder unit 717 files/5,710 (1 FAIL = 같은 시각 다른 작업 `66f9cb28b` 의 `datatable.variableType "타입"` vs `presetField.type "유형"` 어휘 충돌, ADR-211 무관) · shared 1,175 · specs 1,233 · chart Chromium 214 · 엔진 parity 1,378 (4 FAIL 은 기준선 동일 결함) · live P3 하니스 13/13 (재시작한 dev 5173 + publish 3001; 앞선 2회는 HMR 잔여 상태 · 다른 포트의 auth origin 불일치 로 기록) · 구버전 spec 프로브 (`53c761c8b`: `budget*` 키 무시 · 전부 렌더). 호환·rollback 제한은 아래 §호환 · rollback 제한 에 확정. 열린 필수 조건 0 → Implemented, `completed/` 이관. 후속 (별도): `budgetSettingsHint` 등 안내 문구 축소 여부는 번들 한도 7 KiB 안이라 보류 · P1/P2 live 하니스는 P3 이전 기하 오라클 (기록용).

## Context

차트가 그릴 수 있는 마크 수는 **차트가 차지한 픽셀 공간**이 정한다. 500px 폭에 막대 1,000개는 들어가지 않는다 — 어떤 규칙으로든 일부만 보여주고 (창·스크롤), 모양을 유지한 채 줄이거나 (기간 축 축약), 작은 것을 묶어야 (기타) 한다. 현재 두 leg 는 각각 다른 잘못된 규칙을 쓴다.

**현행 코드 사실** (2026-09-10, `2a9ab37fc`):

| 사실                                                                                                                                                          | 경로                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| band scale 은 `step = width / count` — **최소 폭이 없다.** 범주 1,000개는 0.5px 막대로 전부 들어간다. 극좌표 `angleScale` 도 같은 규약 (`sweep / n`)          | `packages/specs/src/chart/scales.ts:82` · `polar.ts:34`                                                                     |
| Canvas 는 `CHART_SAMPLE_ROWS = 200` 으로 **앞 200행**만 주입한다 (ADR-157 collection 샘플 정책의 동형 이식). 픽셀 크기와 무관한 상수                          | `computeChartScene.ts:56-57` · `canvasSceneNode.ts:2585-2591` (Skia 쪽 `skiaPrimitives.ts:3357` 은 수신만, 자체 slice 없음) |
| Preview/Publish 는 **전체 행**을 그린다 (`rows = dataBinding ? boundRows : data`). 창·축약·Brush 없음                                                         | `packages/shared/src/components/Chart.tsx:336` · `RechartsChart.tsx:138`                                                    |
| 범주는 dimension 값을 문자열화해 **첫 출현 순서**로 세고, 같은 범주의 행은 **합산 (sum)** 한다 — 정렬·시간 판정 없음                                          | `series.ts:42-49` · `series.ts:102-118`                                                                                     |
| 두 leg 모두 픽셀 `ChartSize` 를 이미 가진다 — Canvas 는 layout rect, DOM 은 `ResizeObserver`; 둘 다 같은 `resolveChartLayout` 을 쓴다                         | `computeChartScene.ts:504-507, 526` · `Chart.tsx:112-139` · `RechartsChart.tsx:162`                                         |
| 값 컬럼 모드 (ADR-210) 는 200행 × 컬럼 수만큼 마크가 늘어 Builder `render.frame` p95 columns800 **24ms** vs group800 **10ms** (같은 빌드, 한도 안이지만 2.4×) | ADR-210 P4 evidence (로컬 `evidence/210-p4-bundle-runtime-frame.md`)                                                        |
| pie 는 음수를 절댓값 면적으로, 0 은 조각 없음; radial 은 domain 밖을 clamp                                                                                    | `marks/pie.ts:201-204` · `marks/radial.ts:145-153`                                                                          |
| 패널 안내 "Canvas: 200 / total 행 샘플 · 미리보기는 전체 행" 이 이 차이를 사용자에게 설명한다                                                                 | `ChartAuthoringControls.tsx:92-98` · `i18n/translations.ts:85`                                                              |
| `CHART_INVALID_SETTINGS_TEXT` 는 두 leg 가 같은 **영문 상수**를 그린다 — 번역을 export 에 싣는 경로는 없다                                                    | `computeChartScene.ts:129` · `RechartsChart.tsx:227`                                                                        |
| 새 props 는 catalog `accepts` 에 선언해야 DOM 에 투영되고, Skia 는 allowlist 로 고른다                                                                        | `Chart.binding.ts:39` · `toRacProps.ts:88` · `skiaPrimitives.ts:3330`                                                       |
| `CHART_SAMPLE_ROWS` 제품 코드 소비처 3곳 + 테스트 1 (`chartRowInjection.test.ts` 6건) — 전부 차트 전용, ADR-157 본체는 무관                                   | grep `CHART_SAMPLE_ROWS` (`packages/` · `apps/` src)                                                                        |

결과: 빌더 화면은 "앞 200행", Preview 는 "0.5px 막대 1,000개" 로 같은 문서가 두 곳에서 다르게 보이고, 비용은 픽셀이 아니라 데이터 크기에 비례한다. composition 빌더의 목적은 차트 하나가 아니라 **많은 요소를 가볍게** 그리는 것이므로 마크 수의 상한은 픽셀 (과 시리즈 수) 에서 와야 한다.

**SSOT 도메인**: D3 (시각) — `fit`·창·축약·묶기 결과는 spec 기하 SSOT (ADR-194) 가 계산하고 Skia·Recharts 가 대등하게 소비한다. 창 이동 컨트롤은 RAC `Slider` (D1 은 RAC 소유, 별도 ARIA 작성 금지), 마크 탐색은 Recharts accessibilityLayer. 저장 props 는 예산 키 4개 (`budgetOverflow` · `budgetAggregate` · `budgetAxis` · `budgetOthersLabel`, 선택적 — P0 에서 `displayBudget` 객체를 평면화: catalog 에 객체 kind 가 없다) (D2 — RSP 에 대응 개념 없음, 차트 전용 custom, ADR-209/210 의 `valueFields` 계열과 같은 근거).

**축약이 보장하는 것** (round 1 렌즈 질문의 답): 종류별로 다르다 — bar/누적 line·area 의 bucket **집계**는 값의 합 (또는 명시한 통계) 을 보존하고, 비누적 line·area 의 bucket **극값 선택**은 원본 점을 골라 시리즈별 극값을 정확히 보존하며, 극좌표의 **others** 는 개수를 줄이되 값 비중이 작은 조각의 최소 크기는 보장하지 않는다 (`[1000, 1]` 은 조각 2개가 정답). 자동 추정으로 통계 의미를 바꾸지 않는다 — 통계는 사용자 명시 (`aggregate`, 기본 sum) 뿐이고 표시 형식 (`valueFormat`) 은 집계에 영향을 주지 않는다.

**Hard constraints**:

1. Builder `render.frame` p95: columns800 이 group800 과 ±2ms **이고 각각 before (`53c761c8b`) 이하** (현 24 vs 10) — 비용이 컬럼 수·행 수가 아니라 픽셀 폭과 시리즈 수에 비례.
2. runtime static W800 4종 p95 ≤ 100ms 유지 (ADR-210 G4 수치), 5,000행 × 시리즈 4 균등 분포 모델 계산 ≤ 20ms (행 상한 제거의 대가, 새 지표).
3. 번들 순증 ≤ 6 KiB gzip → **2026-09-11 사용자 승인으로 Builder 한도 7 KiB** (Preview/Publish 6 KiB 유지; P4 실측 Builder +6,762 · Preview +5,653 · Publish +5,314). ADR-210 승인 상한 초과 여부는 G4-policy 로 분리 — **2026-09-11 한시 재승인: Builder ≤1,304,030 / Preview ≤636,268 B** (최종 revision `337c8e22a` 실측값 상한, 여유분 없음), 나머지 기준 (Publish 기본 <500,000 B) 과 만료 조건 (2026-10-10 또는 initial 영향 변경 시) 유지.
4. **행 ≤ 200 · 범주 ≤ fitEff · 마크 ≤ M** 인 문서는 scene byte 동일 (예산은 넘칠 때만 개입) — 기존 스냅샷 4건 · ADR-210 T10 32건 · legacy 6종 회귀 0. 그 밖 (행 > 200 · 범주 > fitEff) 은 바뀌는 것이 목적이며 사용자-가시 변경으로 기록.
5. 창 위치는 canonical write 0 (뷰 상태). 두 leg 는 같은 `size`·같은 시리즈 수에서 같은 visible 범주 목록·값을 받는다. `valueFormat` 을 바꿔도 집계값 byte 동일.

**Soft constraints**: Recharts 3.10.1 고정 (`Brush` 는 창 길이를 고정하지 않으므로 채택하지 않음). 최소 단위 px 는 사람이 구분 가능한 값을 실측으로 정한다 (추정 금지). ADR-210 후속 ② (컨트롤 mount 비용) 와 새 표현 옵션은 이 ADR 뒤.

## Alternatives Considered

### 대안 A: 상수 유지 + 셀 기준 cap

- 설명: `CHART_SAMPLE_ROWS` 를 "행" 이 아니라 "행 × 시리즈" 로 센다. Preview 는 그대로 전체 행.
- 근거: ADR-210 P4 에서 검토한 최소 변경. 업계 선례 없음 — 라이브러리들은 픽셀 기준 (아래 B/D).
- 위험:
  - 기술: L — 상수 하나와 slice 조건.
  - 성능: M — Canvas 만 개선, Preview 의 0.5px 막대 1,000개는 그대로.
  - 유지보수: M — 종류마다 (pie 조각·radar 축) 다른 상수가 필요해지고 픽셀과 계속 어긋난다.
  - 마이그레이션: H — 컬럼이 많을수록 캔버스가 더 짧게 잘려 Preview 와 모양이 달라진다 (사용자-가시, 설명 불가).

### 대안 B: 픽셀 슬롯 예산 `fit` 만 — 창·축약·묶기, 행·마크 상한 없음

- 설명: `fit = floor(예산 축 / 최소 단위)` 를 spec 이 종류별로 계산. 넘치면 범주 축은 창, 순서 축은 축약, 극좌표는 others. `CHART_SAMPLE_ROWS` 폐지, 다른 상한 없음.
- 근거: [ECharts `sampling`](https://echarts.apache.org/en/option.html#series-line.sampling) + `dataZoom` · [Highcharts dataGrouping](https://api.highcharts.com/highstock/series.line.dataGrouping) (`groupPixelWidth` 픽셀 기준 집계) · Vega-Lite `bin`/`aggregate`.
- 위험:
  - 기술: M — 집계·선택·others 세 경로와 축 종류 판정. 순수 함수라 손계산 오라클로 검증 가능.
  - 성능: **H** — `fit` 은 슬롯 수일 뿐 시리즈 수가 없어 누적/line/area 마크 수가 `fit × S` 로 늘고, 행 상한이 사라져 모델 계산이 행 수에 무한 비례한다 (round 1 h3).
  - 유지보수: M — 최소 단위 5종·`--chart-others` 토큰이 rule 채널에 추가되지만 한 곳 (`budget.ts`) 이 SSOT.
  - 마이그레이션: M — 200행 초과·범주 초과 문서는 보이는 결과가 바뀐다 (목적). `budget*` 키는 선택적, 구버전은 무시 (데이터 손실 0).

### 대안 C: Preview/Publish 만 창 (Recharts Brush) + Canvas 는 현행 200행

- 설명: 상호작용 표면인 Preview 에만 Brush 를 붙이고 Canvas 규칙은 두지 않는다.
- 근거: Recharts 권장 사용법 그대로 ([Brush](https://recharts.github.io/en-US/api/Brush/) 는 DOM 전용 zoom/pan 범위 컨트롤).
- 위험:
  - 기술: M — 설치본 3.10.1 `Brush` 는 손잡이 둘의 index 를 각각 움직여 창 길이가 변한다 — 고정 창 이동은 별도 구현.
  - 성능: M — Canvas 의 columns 4× 비용은 그대로 (hard constraint 1 미달).
  - 유지보수: H — 표시 정책이 두 leg 에 따로 있어 "같은 문서가 다르게 보이는" 현 상태가 유지되고, 극좌표 3종은 Brush 가 없어 또 다른 규칙이 필요하다 (정책 비대칭 — consumer 간 코드 의존은 아니다).
  - 마이그레이션: L — Canvas 무변경.

### 대안 D: 세 예산 계약 — 슬롯 `fit` + 마크 상한 `M` (시리즈 포함) + 두 leg 동일 행 상한 `R`, 집계/표시 분리, bucket 극값 선택 (round 1 후 추가)

- 설명: B 에 두 상한을 더한다 — `fitEff = min(fit, floor(M / (S × k)))` 로 총 **데이터 마크** 수 (축·범례·트랙 제외) 를 시리즈 수까지 포함해 제한하고 (극값 선택은 합집합을 모든 시리즈가 그리므로 실제 점 수 `S × |U| × k ≤ M` 을 적응 B 로 맞추고, 넘치면 집계로 fallback), 모델 계산 행 수는 두 leg 가 똑같이 **유한** `R` 로 자른다 (초과 시 진단·안내). pie 의 동심 링 (시리즈) 은 개수 예산 밖이고 `M` 으로만 제한 (링 두께 미보장). 집계 통계는 `aggregate` (기본 sum) 로 명시, `valueFormat` 과 무관. 비누적 line/area 는 LTTB 대신 bucket 별 시리즈별 min/max 원본 점 선택 (극값 정확 보존). 창 컨트롤은 RAC `Slider` 단일 thumb (창 길이 고정), 트랙 높이는 두 leg 가 같이 예약. 최소 마크 크기는 보장하지 않는다 (개수만).
- 근거: Highcharts `dataGrouping.approximation` (sum/average/high/low 명시 — 표시 형식과 별개) · [M4 (Jugel et al., 2014)](https://www.vldb.org/pvldb/vol7/p797-jugel.pdf) 에서 "픽셀 열 단위 min/max 선택으로 극값을 보존한다" 는 규칙만 가져온다 (M4 의 first/last 포함 무손실 rasterization 결론은 band 재배치 때문에 승계하지 않음 — 보장은 시리즈별 극값 값 보존과 gap 존재 보존뿐) · RAC `useSlider` 키보드 규약.
- 위험:
  - 기술: M — 경로 3 + 판정 + 창 상태. 전부 순수 함수/손계산 fixture 로 검증 가능 (round 1 반례를 fixture 로 고정).
  - 성능: M — 실제 데이터 마크 ≤ M (극값 선택은 점 수 기준 적응 B, 최악 fallback), 모델 행 ≤ R (유한) 로 상한이 있다. `R`·`M` 의 값은 P0 실측.
  - 유지보수: M — rule 채널 항목이 B 보다 3개 많다 (`M` · `R` · `windowTrackHeight`) 이지만 같은 SSOT.
  - 마이그레이션: M — B 와 같음 + `R` 도입 시 두 leg 모두 앞 `R` 행 (사용자-가시, 안내).

### Risk Threshold Check

| 대안 | 기술 | 성능 | 유지보수 | 마이그레이션 | HIGH+ 개수 |
| ---- | ---- | ---- | -------- | ------------ | :--------: |
| A    | L    | M    | M        | H            |     1      |
| B    | M    | H    | M        | M            |     1      |
| C    | M    | M    | H        | L            |     1      |
| D    | M    | M    | M        | M            |     0      |

루프 판정 (1회): A·B·C 전부 HIGH 1 → 위험을 회피하는 대안 D 추가 (B 의 성능 HIGH 를 `M`·`R` 로, 극값 손실을 bucket min/max 로). D 는 HIGH 0 → 루프 종료. A·C 의 HIGH 는 각각 "사용자-가시 비대칭" 과 "정책 비대칭 유지" 로 구조적이며 수정으로 낮아지지 않는다.

## Decision

**대안 D: 세 예산 계약**을 선택한다.

선택 근거:

1. 마크 수 상한이 픽셀과 시리즈 수에서 파생되고 (`fitEff`), 총 마크 (`M`) 와 모델 행 (`R`) 에 상한이 있어 비용이 데이터 크기와 분리된다 — "많은 요소를 가볍게" 와 일치하고 hard constraint 1·2 를 구조로 만족한다.
2. 두 leg 가 같은 `size`·같은 시리즈 수에서 같은 visible 범주 목록·값을 받으므로 "빌더 화면과 Preview 가 다르게 보인다" 는 현 상태가 사라진다. 크기가 다를 때 (Compare Mode) 다른 것은 계약이며 fixture 에 명시한다.
3. 축약이 보장하는 것을 종류별로 한 가지로 고정했다 (집계 = 값 통계 보존 · 극값 선택 = 시리즈별 극값 정확 보존 · others = 개수만). 통계 의미를 자동 추정하지 않고 표시 형식과 섞지 않는다.
4. 잔존 위험 (최소 단위 실측 · `M`/`R` 필요 여부 · 결선 · 창 트랙 공존) 은 전부 P0 spike 와 손계산 fixture 로 측정 가능한 종류다.

기각 사유:

- **대안 A 기각**: 픽셀과 무관한 상수를 종류마다 늘리는 방향. 컬럼 수에 따라 캔버스가 더 짧아져 Preview 와 모양이 달라진다 — ADR-210 이 이 이유로 셀 cap 을 채택하지 않았다.
- **대안 B 기각**: 슬롯 수만으로는 시리즈 수·행 수에 비례하는 비용을 막지 못하고 (h3), LTTB 공통 x 는 다른 시리즈의 spike 를 잃는다 (h2). D 가 이 둘을 상한과 min/max 선택으로 닫는다.
- **대안 C 기각**: 표시 정책이 DOM 에만 있어 같은 문서가 두 leg 에서 계속 다르게 보이고, 극좌표 3종은 어차피 별도 규칙이 필요하다. `Brush` 는 창 길이를 고정하지 않아 그대로 쓸 수도 없다.

> 구현 상세: [211-chart-display-budget-pixel-fit-window-decimation-breakdown.md](../design/211-chart-display-budget-pixel-fit-window-decimation-breakdown.md)

## Risks

| ID  | 위험                                                                                                                                                                                                                                                             | 심각도 | 대응                                                                                                                                                                                                                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | 행 상한 200 제거로 모델 계산 (`series.ts:102-118` 합산 · `budget.ts` bucket/others · 극값 적응 B 재선택 최악 `log2(fitEff)` 회) 이 행 수에 비례 — 대용량 collection 에서 Builder 프레임·Preview 첫 렌더 회귀                                                     |  MED   | `M` (실제 점 수 기준) · 유한 `R` 상한 (D) · G0 5,000/20,000행 실측으로 `R`·`M` 값 결정 · G4 불리 케이스 (폭 2,000px + S 8 + 창 이동 20회, cold/warm) · before 총비용 대비                                                                                                                          |
| R2  | 두 leg 의 `fitEff`·bucket·others·창 결과 불일치 (부동소수·반올림·트랙 높이 예약 차이) → 같은 크기에서 다른 그림 — 경로 `computeChartScene.ts:613` scale · `runtimeData.ts:29` 모델 · `resolveChartLayout` 트랙 예약                                              |  MED   | 한 순수 함수 (`budget.ts`) 를 두 leg 가 같은 입력으로 호출 (갈리는 입력은 `size`·`start` 뿐, 계약) · G1 같은 `size` 에서 visible 범주·값 byte 동일 fixture · 손계산 오라클 (Q5)                                                                                                                    |
| R3  | 집계·others 가 값을 합쳐 tooltip/축 문자열의 뜻이 원본과 다른데 (합계/평균/기타) 표기가 없으면 잘못 읽힌다; others 부호 합산으로 pie 조각이 사라질 수 있다; 집계 후 domain 이 원본 extent 를 넘는다 (`[60,60]` → 120); 극값 선택이 결측 gap 을 이어 붙일 수 있다 |  MED   | 접미·others 상수 + `othersLabel` (문자열 SSOT `presentation.ts`) · tooltip 은 원본 합 표시 · domain 은 transformed 전체 (`computeChartScene.ts:444-445` extent 를 변환 후 grid 에서) · gap sentinel (`connectNulls:false` 유지) · G2 sum/mean/others/domain/gap 독립 오라클 · P3 live tooltip 확인 |
| R4  | 최소 단위 px·`M`·`R` 기본값이 실측 없이 정해지면 너무 촘촘하거나 (가독 불가) 너무 성기다 (정보 손실)                                                                                                                                                             |  MED   | P0 light/dark 실측 후 확정, rule 채널 값으로 두어 문서 저장 없이 조정 가능                                                                                                                                                                                                                         |
| R5  | 영향 집합 (A) 행 > 200 · (B) 범주 > fitEff · (C) 마크 > M 의 캔버스 결과가 바뀐다 — 사용자-가시 변경                                                                                                                                                             |  MED   | 목적이므로 CHANGELOG 사용자-가시 기록 · byte 동일 집합 (행 ≤ 200 · 범주 ≤ fitEff · 마크 ≤ M) 회귀 (G1) · 구버전 무시 (데이터 손실 0) · BC 수식화: 재직렬화 0 파일, 건수는 P0 inventory (dataBinding 차트별 행·범주·폭) — 로컬 프로젝트라 사전 % 없음                                               |
| R6  | `budget*` 키가 선언만 되고 화면에 닿지 않는다 (`accepts` · `toRacProps` · shared memo · Skia allowlist · editor mount 중 하나라도 빠지면 DOM 만 조용히 깨진다)                                                                                                   |  MED   | breakdown §2.6 inventory 를 G0 에 고정 · G3 live 가 Properties → canonical → reload → 두 leg → Export → publish 전 경로를 실제로 통과                                                                                                                                                              |
| R7  | RAC `Slider` 창 트랙이 플롯 높이를 차지해 `fit` 이 줄고, Canvas 의 비활성 트랙과 높이가 어긋나면 R2 로 번진다; PageUp/Down 이동량은 RAC 기본 (범위 1/10) 이라 창 길이와 다르다                                                                                   |  LOW   | `windowTrackHeight` metrics 로 두 leg 같이 예약 (`n > fitEff` 판정 공유) · P0 에서 fit 감소량 기록 · Page 키는 RAC 기본을 계약으로 (창 길이 요구 철회, Slider 변경 0)                                                                                                                              |

잔존 HIGH 위험 없음 — B 의 성능 HIGH 는 D 의 `M` (실제 점 수 기준, 극값 적응 B) · 유한 `R` 로 MED 가 됐고 (같은 경로 R1), 두 leg 불일치는 한 함수·같은 입력이라 MED (R2). 분리 검토: P2 축약·묶기를 별도 ADR 로 뺄 수 있으나 창만으로는 기간 축·극좌표가 그대로 남아 계약이 반쪽이 된다 — 같이 간다.

## Gates

| Gate  | 시점 | 통과 조건                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 실패 시 대안                                           |
| ----- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| G0    | P0   | 최소 단위 5종 light/dark 실측값 · 5,000/20,000행 × S 4 모델 계산 실측 → `M`/`R` 값 또는 불필요 판정 (headed Chromium 1440×900 DPR 1, 3+12 표본, cold/warm, 기록) · Slider 창 트랙 공존 (창 길이 불변 · End 로 끝까지 · PageUp/Down 은 RAC 기본 확인 · 트랙 높이의 fit 감소량) · 결선 inventory (§2.6) 확정 · 반례 fixture 초안 (평탄+spike, 상쇄, `[1,null,2]` gap, S 4·B 250 겹치지 않는 극값 → 점 8,000, `[60,60]` sum domain, `[1000,1]`, pie 링 S 초과, fit 0/1/2) · 영향 집합 (A)/(B)/(C) 건수 — **PASS 2026-09-10** (`evidence/211-p0-spike.md`; 값 확정 + 계약 보정 2: `M`/`P` 분리 · 평면 키 4개)                                                                                                                                                                                                                                                                                   | 계약 보정 후 리뷰, 구현 보류                           |
| G1 ✅ | P1   | **PASS 2026-09-11** (`evidence/211-p1-budget-model.md`) — R2: 손계산 오라클 표 (폭·반지름·S 별 `fit`/`fitEff`, fit 0/1/2) 와 spec 결과 일치 · 같은 `size`·`S` 두 leg visible 범주·값 byte 동일 · byte 동일 집합 (행 ≤ 200 · 범주 ≤ fitEff · 마크 ≤ M: 스냅샷 4 · T10 32 · legacy 6) 회귀 0 · `CHART_SAMPLE_ROWS` 참조 0 (**제품 코드 `packages/`·`apps/` src 범위**, 문서·리뷰 제외)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | scale 생성 경로 수리, 상수 부활 금지                   |
| G2 ✅ | P2   | **PASS 2026-09-11** (`evidence/211-p2-overflow.md`) — R3 독립 오라클 4종: sum → bucket 합 = 원본 합 (시리즈별) · mean → bucket 안 범주 평균 손계산 · `valueFormat` 변경 시 집계값 byte 동일 · 극값 선택 → 시리즈별 전역·bucket max/min index 가 선택 집합에 정확히 포함 + **실제 렌더 점 수 `S ×                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | U                                                      | × k ≤ M`** (적응 B 단계 기록) + 결측 run 이 있는 bucket 은 visible 에서 선이 끊김 (평탄+spike·상쇄·gap fixture, 원본 스캔 오라클) · domain = transformed 전체 (`[60,60]`sum → 120 포함, expand 정규화) · others ranking key 손계산 · pie`+10/−10`면적 0 + tooltip 합 · pie 링 S 초과 →`too-many-series`+ 앞`floor(M/fitEff)`링 ·`--chart-others` light/dark 두 leg 일치 | 축약 방식 변경 후 재검증 (LTTB 복귀 금지) |
| G3 ✅ | P3   | **PASS 2026-09-11** (`evidence/211-p3-window-wiring.md`) — R6·R7 live 13/13: 실제 빌더 1,000행 범주 bar → Canvas 창 0 + 비활성 트랙 (막대 run 41 = fitEff · 트랙 band · thumb · 자리 = layout) · 패널 안내 · Preview Slider 화살표 ×2/PageUp/End 로 끝까지 (창 길이 불변 · 첫 눈금 `c959` · documentVersion/props 불변) · 5,000행 기간 축 비누적 line → 실제 점 685 = `S ×                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | U                                                      | × k`≤ M (적응 B 107 → 54) + gap 끊김, 누적 → 집계 + 접미 (값 라벨 · tooltip) · pie 200 → others 1 (라벨 "기타" ·`--chart-others`light/dark 대비 3.42) · Properties`overflow`/`othersLabel` → canonical write (같은 값 write 0) → reload → 두 leg → Export → publish 같은 결과 (창 · 집계 두 번)                                                                         | 결선/창 상태 경로 수리                    |
| G4 ✅ | P4   | **G4-engineering** (5-질문 명시): Q1 합성 행 규모 전용 · Q2 불리 = 폭 2,000px + S 8 + 창 이동 20회 + cold/warm · Q3 대조군 `53c761c8b` clean worktree (원래 lockfile), before 총비용 기록 · Q4 §2.6 · Q5 손계산. columns800 vs group800 `render.frame` p95 ±2ms **이고 각각 before 이하** · static W800 4종 ≤100ms · 5,000행 × S 4 모델 ≤20ms · 번들 순증 ≤6 KiB · network 9/9. **G4-policy**: ADR-210 승인 상한 안이면 PASS, 초과면 사용자 재승인 (자동 PASS 금지). **2026-09-11 측정 (`211-p4-perf-bundle.md`)**: frame ✅ (첫 측정 group800 +8ms FAIL → path 캐시 수리 후 before 이하) · static ✅ · 모델 ✅ · network ✅ · 번들 Preview/Publish ✅ · Builder +6,762 B (한도 6 KiB 초과) → **사용자가 Builder 한도를 7 KiB 로 승인 ✅** · G4-policy 초과 (+6,719 / +5,643) → **한시 재승인 ✅ (Builder ≤1,304,030 / Preview ≤636,268, 만료 2026-10-10 유지)** — **G4 PASS (2026-09-11)** | `R` 도입/축소 · 극값 선택 → 집계 · 초과 시 사용자 결정 |
| G5 ✅ | P5   | preflight · 전체 스위트 · live · rollback 제한 (데이터 보존 vs 시각 동일성 분리 기재) · README/CHANGELOG (영향 집합 (A)/(B)/(C) 사용자-가시 기록) · 열린 필수 조건 0 **PASS 2026-09-11** (`evidence/211-p5-closure.md`: preflight FAIL 0 · builder 5,710 (1 FAIL 은 다른 작업의 i18n 충돌) · shared 1,175 · specs 1,233 · chart Chromium 214 · parity 4 FAIL 기준선 동일 · live P3 하니스 13/13 최종 main · 구버전 프로브 키 무시 확인)                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Proposed/Accepted 상태에 맞게 미완료 기록              |

### 호환 · rollback 제한 (breakdown §7 · P5 프로브)

- `budget*` 4 키는 선택적 — 기존 문서 재직렬화 0, 자동 migration write 0. 새 키를 쓰지 않은 문서는 행 ≤ 200 · 범주 ≤ fitEff · 마크 ≤ M 이면 scene byte 동일 (P1 회귀 집합 0).
- **사용자-가시 변경** (의도): (A) 행 > 200 — Canvas 합계가 전체 행 합계로 (Preview 와 같아짐) · (B) 범주 > fitEff — 창/집계/극값/others · (C) 표시 마크 > M — `fitEff` 축소. 로컬 프로젝트 영향 집합 0/0/0 (P0 inventory).
- 구버전 (`53c761c8b` 이전) 에 새 키 문서를 넣으면 키를 무시하고 **예산 없이 전부** 그린다 (Preview) / Canvas 는 200행 샘플로 돌아간다 — 두 leg 가 다시 달라지지만 데이터 손실 0 (P5 프로브: `presentation.ok=true`, 1,000 범주 rect 2,000). 창 위치는 뷰 상태라 저장되지 않는다.
- 행 상한 `R 20,000` 은 두 leg 동일 적용 + 안내 (`rows-truncated`); 그 이상은 잘린다 (구버전 Preview 는 전부 그렸다).
- rollback = 커밋 revert (`cc8913654` P1 ~ `337c8e22a` P4). 토큰 `--chart-others` 는 theme 에 남아도 무해.

### Live Exercise

실제 Builder (DEV 5173, 로그인 세션, headed Chromium, publish dev 3001) 에서 팔레트 Chart + Data 패널 연결 → 1,000 범주 bar: Canvas 창 0 막대 run = fitEff 41 + 플롯 아래 비활성 트랙 픽셀 (중심 30 vs layout 29.6) · Properties 안내 "표시 41 / 1000 — 창" · Compare Mode Preview 의 RAC Slider 자리 = `layout.windowTrack` (thumb 18 ⊂ 24) · ArrowRight ×2 → PageUp → End = 959 (창 길이 불변, 첫 눈금 `c959`, documentVersion 불변) → 5,000일 line 점 표시: Preview 점 685 = spec Σ visible ≤ M 800 (적응 B 107 → 54, 결측 시리즈 끊김) → 같은 데이터 누적 area: 집계 접미 `sum` (값 라벨 · tooltip `4,840 sum`) → pie 200 → others 1 + 저장 라벨 "기타" + `--chart-others` (Themes dark 스위치 뒤 대비 3.42) → 메뉴 Export → 독립 publish (창: Slider End 로 마지막 창 · 집계: bucket 40 · export JSON 에 `budgetOverflow/budgetOthersLabel`) → Properties `범주 초과 시` 나머지 묶음 → 같은 값 재적용 write 0 → 묶음 라벨 → 구간 집계 → reload 유지 → 두 leg 막대 = bucket 수 (P3 하니스 `adr211-chart-p3-live.mjs` 13/13, 최종 main 재실행 2026-09-11). 로그인된 production 빌드에서 cold boot/편집 chunk 0 · Preview lazy 1회 · 독립 Publish 차트 없음 0 / 차트 1 (P4 `adr209-f4-production-network.mjs` 9/9). 근거 P1 (로컬 `evidence/211-p1-budget-model.md`) · P2 (로컬 `evidence/211-p2-overflow.md`) · P3 (로컬 `evidence/211-p3-window-wiring.md`) · P4 (로컬 `evidence/211-p4-perf-bundle.md`) · P5 (로컬 `evidence/211-p5-closure.md`) (로컬 evidence).

## Consequences

### Positive

- 마크 수가 픽셀·시리즈 수에서 파생되고 총 마크·모델 행에 상한이 있어 Canvas 프레임 비용이 데이터 크기와 분리된다 (`computeChartScene.ts` scale 생성 · `canvasSceneNode.ts` 주입 · `budget.ts`).
- 같은 크기에서 빌더 화면과 Preview/Publish 가 같은 그림을 그린다 — "200행 샘플" 안내가 "표시 {fitEff}/{n}" 로 바뀐다.
- 기간 축 데이터가 시리즈별 극값과 결측 gap 을 잃지 않고 줄고 (bucket min/max + gap sentinel, 실제 점 수로 상한), 누적 차트는 명시한 통계로 묶이며, 큰 pie/radar/radial 은 "기타" 로 읽을 수 있게 된다.

### Negative

- 행 > 200 또는 범주 > fitEff 인 기존 문서는 캔버스 결과가 바뀐다 (사용자-가시). `R` 을 도입하면 두 leg 모두 앞 `R` 행만 계산한다.
- Preview/Publish 에 뷰 상태 (창 위치) 와 Slider 트랙이 생긴다 — 저장하지 않지만 컴포넌트 state 와 플롯 높이 예약이 늘어난다 (`RechartsChart.tsx` · `Chart.tsx` · `resolveChartLayout`).
- 집계된 값은 원본 행과 1:1 대응이 없어 tooltip 이 통계 접미를 표기해야 하고, 값 비중이 작은 조각의 최소 크기는 보장하지 않는다. rule 채널에 최소 단위 5종 · `M` · `P` · `R` · `windowTrackHeight` · `--chart-others` 가 추가된다.
