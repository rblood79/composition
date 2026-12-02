# ADR-328 breakdown — Chart 레이어

> 본문: [328-chart-layers-shared-coordinate-marks.md](../completed/328-chart-layers-shared-coordinate-marks.md). 실측 기준 HEAD `2f8b1a068` (2026-12-02). Phase 0 (2026-12-03, HEAD `c29898487`) 에서 다시 대조했다 — 갱신한 줄 번호는 본문 Context 의 F1 ~ F22 에 있고, 아래 §2 의 줄 번호는 작성 때 값이다.

## 1. 전제 점검 (fork 4 질문)

사용자가 이번 요청으로 직접 지시한 새 ADR 이다 (본문 Status). 기존 ADR 의 분리가 아니다.

1. **base / 응용**: base = ADR-194 (기하 SSOT) · ADR-306 (family 계약 · scene host) · ADR-312 (행 + 역할) · ADR-327 (대상 · 선택 key · 숨김 identity). 이 ADR 은 그 위의 응용이다 — base 의 구조를 바꾸지 않고 한 Chart 에 표식을 더 쌓는다.
2. **schema 직교성**: 새 저장은 Chart 노드의 평탄 prop 하나 (`layers` 배열) 다. `referenceLines` · `annotations` · `seriesConfig` 와 같은 모양이다. 노드 · 변수 · 규칙 · 보기의 schema 는 그대로다.
3. **선행 전제 reverse 검증**: 「Chart 하나 = 종류 하나」 (ADR-194 · 306) 는 뒤집지 않는다 — `chartType` 이 base 로 남고 `layers` 가 비면 같은 경로다. 327 과의 의존 방향은 328 → 327 이다: 레이어 표식이 327 의 대상 (`ChartScene.targets`) · 시리즈 identity (`seriesIdentity()`) 를 쓴다. 327 이 328 의 무엇을 읽는 곳은 없다.
4. **판독 전 확정**: 방식 (레이어 목록) 은 사용자 요청으로 확정이다. 판독은 본문 정합만 본다.

## 2. 코드 사실 → 바꿀 자리

| 사실 | 지금                                                                                                                                                                                                    | 바꿀 것                                                                                                              | Phase |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | :---: |
| F7   | `chartType` 하나 (`types.ts:320`)                                                                                                                                                                       | `ChartProps.layers?: readonly ChartLayer[]` · validator · 전달 목록                                                  |   1   |
| F15  | family 전달 목록 = 역할 키 + descriptor `options` (`authoring.ts:1220`)                                                                                                                                 | `layers` 를 목록에 넣는다 (없으면 family 가 받지 못한다 — 소비 경로 확인 항목)                                       |   1   |
| F8   | family 는 scene 전체를 낸다 (`families/types.ts:15-25`)                                                                                                                                                 | radial 세 종류를 「좌표 (`radialFrame`) + 표식 함수」 로 나눈다. scene 함수는 둘을 이어 부른다                       |   1   |
| F9   | 각도 배치 둘 (`radial.ts:207` · `:619`)                                                                                                                                                                 | 묶음의 각도 배치 = base 의 것. 표식 함수가 「칸 가운데 / 범주 각도」 를 입력으로 받는다                              |   1   |
| F10  | 값 범위를 scene 마다 (`radialDomain`)                                                                                                                                                                   | 합집합 범위 또는 레이어 자기 범위 (반지름 띠가 있을 때)                                                              |   1   |
| F11  | 대상 id 겹침 (`cat-${k}` — `radial.ts:425` · `:830`)                                                                                                                                                    | 레이어 대상 id = `<레이어 id>:<기존 id>`                                                                             |   1   |
| F7   | 직교 분기가 한 가지만 (`computeChartScene.ts:644-748`)                                                                                                                                                  | base 표식 뒤에 레이어 표식을 같은 `band` · `value` 로 쌓는다                                                         |   2   |
| —    | 값 눈금은 base 값으로 (`resolveChartModel` `model.ts:208`)                                                                                                                                              | 레이어 값 범위를 모델의 추가 입력으로 — 비면 같은 경로                                                               |   2   |
| —    | 값 축 하나 (`AxisScene` `types.ts:1227` · `axisSides` `layout.ts:112`)                                                                                                                                  | 둘째 값 축 (반대편) — 눈금 · 자리 계산                                                                               |   2   |
| F12  | 직교 4 종류의 DOM = Recharts 컨테이너 (`RechartsChart.tsx:1614` · `:1636-1645`)                                                                                                                         | 레이어가 있으면 scene host 로 (`FamilySceneHost`) — 없으면 그대로                                                    |   3   |
| F13  | 옵션 조건이 `chartType` 에 (`visibleWhen` 159 · `chartTypesReading`)                                                                                                                                    | 레이어 옵션 표 (종류 → 키) 하나를 scene 과 패널이 읽는다 · 「Layers」 전용 컨트롤                                    |   5   |
| F14  | 배열 prop 은 literal 로 (`codeView/generate.ts:247`)                                                                                                                                                    | `layers` 키 목록을 닫힌 어휘에 등록 · 역변환이 어휘 밖 키를 거절                                                     |   5   |
| F16  | 예산을 scene 마다 (`radial.ts:313-317`)                                                                                                                                                                 | 범주 수는 base 가 한 번, 점 예산은 base + 레이어가 나눈다                                                            | 1 · 2 |
| F17  | 연속 축의 band 는 폭 0 (`positionBand` `timeAxis.ts:139-151`) · 시간 축은 line · area · scatter base 만 (`presentation.ts:759-765`)                                                                     | 막대 레이어용 band — 중심은 연속 scale 그대로, 폭만 계산 (§5.2)                                                      |   2   |
| F18  | hit 판정이 채운 모양 안이면 점 검사를 건너뛴다 (`FamilySceneHost.tsx:197-198`)                                                                                                                          | 덮은 표식끼리 그리기 순서 비교 → 없으면 범주 대상 (§6.1)                                                             |   1   |
| F19  | row 형태의 선택 key = 행 key 하나 (327 breakdown §3 · §4.1)                                                                                                                                             | 표식 단위안은 base 점과 레이어 점에 각각 표식 key를 주고 Table의 행 key로 해당 행의 점들을 칠한다 (§6.2)             | 1 · 3 |
| F20  | 창 상태 · Slider 는 Recharts host 의 것 (`RechartsChart.tsx:627-638` · `:2589-2595`) · `computeChartScene` 은 창 0 고정 (`computeChartScene.ts:480-484`)                                                | 창 hook 을 꺼내 두 직교 host 가 같이 쓴다 · `computeChartScene` 에 창 시작 · 끝 입력 (`ChartModelView` 와 같은 이름) | 2 · 3 |
| F21  | 필드 참조 `#id` · key (`series.ts:69-76` · `roles.ts:722-748`) · 사용처 집계는 역할 키만 (`fieldUsage.ts:73-84`)                                                                                        | 레이어 `value` · `valueLow` 도 같은 규약 · 참조 목록 함수 하나를 집계 · 원천 맞추기가 읽는다 (§3.1)                  | 1 · 5 |
| F22  | 값 축 복제가 주축 반대편을 쓴다 (`axes.ts:659-670` · `layout.ts:283-291`) · radialScatter 가 base 값 없는 행을 범주 전에 뺀다 (`radial.ts:475-480`) · 점 표식이 점 예산을 읽지 않는다 (`radial.ts:544`) | 둘째 값 축 자리 (§5.3) · base 결측 슬롯과 레이어 전용 범주 병합 (§5.1) · 실제 점 수 예산 (§6)                        | 1 · 2 |

## 3. 레이어 모양

레이어는 값만 있는 객체다. 키는 아래 목록으로 닫는다 (HC5).

| 키           | 뜻                                                                                                      | 대상           |
| ------------ | ------------------------------------------------------------------------------------------------------- | -------------- |
| `id`         | 문서 안 고정 id — 대상 · 범례 · 선택 identity. 레이어를 더할 때 만든다                                  | 전부 (필수)    |
| `type`       | 표식 종류 — §4 의 표가 허용하는 것                                                                      | 전부 (필수)    |
| `value`      | 값 필드 참조 — id 가 있는 필드는 `#id`, 표본 · 집계 열은 key (ADR-312 의 역할 prop 과 같은 규약 — §3.1) | 전부 (필수)    |
| `label`      | 범례 · 툴팁 이름. 비면 값 필드 이름                                                                     | 전부           |
| `colorToken` | 팔레트 토큰 이름 (`seriesConfig.colorToken` 과 같은 이름). 더할 때 다음 빈 토큰을 적는다                | 전부           |
| `axis`       | `primary` (기본) · `secondary` — 둘째 값 축                                                             | 직교           |
| `radius`     | 안쪽 · 바깥 반지름 (%, 둘). 있으면 그 레이어는 자기 값 범위를 쓴다                                      | 극좌표         |
| `valueLow`   | 범위 띠의 아래 값 필드 참조 (`value` 와 같은 규약)                                                      | area (직교)    |
| `derive`     | 계산 선 — `movingAverage` (구간 수) · `trend` (선형). 있으면 `value` 의 값에서 계산한다                 | line (직교)    |
| 종류 옵션    | 그 종류의 표식 모양 옵션 — `ChartProps` 와 같은 키 이름 (예: `curve` · `showDots` · `glow`)             | 레이어 옵션 표 |

- **레이어 옵션 표**: `type` → 그 종류가 읽는 표식 모양 키. descriptor `options` (`authoring.ts:45-63`) 중 표식 모양에 해당하는 키만 고른 것이다 — 차트 전체의 것 (범례 · 축 · 툴팁 · 각도 범위 · 누적) 은 들지 않는다. scene 의 실효 옵션 계산과 패널의 옵션 칸이 이 표 하나를 읽는다 (R4).
- **실효 옵션**: base 의 props 위에 레이어의 종류 옵션을 덮고 `chartType = type` · 값 필드 = `value` 로 바꾼 것. 표식 빌더는 이 값을 읽는다 — 빌더에 레이어 전용 분기를 두지 않는다.
- **레이어 = 시리즈 하나**. 레이어 안에서 색 필드로 나누지 않는다. 시리즈 identity = `["layer", id]`.
- **진단** (그 레이어만 빼고 그린다 — warning):

| code                     | 조건                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------- |
| `layers.invalid`         | 배열이 아니거나 항목의 키 · 값 모양이 목록과 다르다                                         |
| `layers.unsupportedBase` | base 종류가 레이어를 받지 않는다 (§4) — 레이어 전부 뺌                                      |
| `layers.typeMismatch`    | 레이어 종류가 base 의 묶음과 다르거나 표에 없다                                             |
| `layers.valueMissing`    | 필수 `value` 또는 지정한 `valueLow`를 읽을 수 없다. 진단은 레이어 id와 해당 슬롯을 가리킨다 |
| `layers.duplicateId`     | 같은 id — 뒤의 것을 뺀다                                                                    |
| `layers.tooMany`         | 9 번째부터                                                                                  |
| `budget.pointsThinned`   | 점 표식을 예산에 맞춰 솎았다 (§6) — 레이어를 빼지 않는다. 값 = 그린 수 / 전체 수            |

### 3.1 필드 참조 (리뷰 h5)

- **저장**: 레이어를 더하거나 값 필드를 바꿀 때 패널이 역할 prop 과 같은 규칙으로 적는다 — 원천 열에 id 가 있으면 `#id`, 없으면 (표본 · 집계 열) key (`reconcileChartRoles` 의 `stored` — `roles.ts:746-747`).
- **읽기**: 표식 함수는 값 필드를 `readField` (`series.ts:69-76` → `resolveFieldRef`) 로 읽는다. 행의 열 이름으로 직접 읽지 않는다. 범례 · 툴팁의 기본 이름 (`label` 이 빈 레이어) 은 풀린 열의 지금 이름이다.
- **참조 목록 함수 하나**: `chartFieldRefs(props)` — 역할 prop (`CHART_ROLE_KEYS`) + 레이어의 `value` · `valueLow`. 필드 사용처 집계 (`fieldUsage.ts` `chartRoleUsesField`) 와 원천 맞추기가 이 함수를 읽는다. 레이어만 가리키는 필드도 「쓰는 곳」 에 센다.
- **원천 변경** 시 각 레이어의 `value`와 지정된 `valueLow`를 새 출력 schema에 각각 대조한다. id 참조는 id로, 표본·보기의 key 참조는 key로 찾는다. 숫자 열이면 기존 참조를 유지하고 사라졌거나 형이 달라진 슬롯만 `""`로 표시한다. 선택 속성 `valueLow` 생략은 일반 면, 명시한 `valueLow: ""`는 재지정할 범위 띠다. 후자는 저장·Code 보기·다시 열기에서 보존하고 유효한 아래 필드를 고를 때까지 그 레이어를 생략한다. 패널은 실패한 슬롯에 「값 필드 고르기」 또는 「아래 값 필드 고르기」를 표시한다.
- **Code 보기**: 역할 prop 과 같은 표기로 쓰고 읽는다 (Phase 5 에서 역할 prop 의 지금 표기를 대조한 뒤 맞춘다).
- 확인 (G1 · G5): 필드 `f1` 의 key 를 `target` → `goal` 로 바꾼 뒤 `#f1` 레이어가 같은 값 (42) 을 그린다 · 다시 열어도 같다 · 사용처 집계가 1 을 낸다. G5는 보기 출력 `actual, floor`에서 하나씩 제외하고 재연결한다. floor만 없으면 `{value:"actual",valueLow:""}`, actual만 없으면 `{value:"",valueLow:"floor"}`이며 두 경우 모두 해당 슬롯 재지정 후 범위 띠가 복구된다. 처음부터 아래 필드가 없는 일반 면은 생략 상태를 유지한다.

## 4. 묶음 표 (44 종류)

Phase 0 이 fixture (`adr328LayerGroups.test.ts`) 로 고정한다 — 종류를 더하면 표도 고쳐야 통과한다. 「Phase 0 확인」 은 축 구조를 코드로 대조한 뒤 정한다.

| 묶음                                        | base 종류                                           | 받는 레이어                                                                                                            | 여는 Phase |
| ------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | :--------: |
| 직교 (범주 × 값)                            | bar · line · area                                   | bar · line · area · scatter                                                                                            |     2      |
| 직교 (연속 x × 값)                          | scatter                                             | line · area · scatter (칸이 없어 bar 는 받지 않는다)                                                                   |     2      |
| 극좌표 (범주 각도 × 값)                     | radialColumn · radialArea · radialScatter           | radialColumn · radialArea · radialScatter                                                                              |     1      |
| 직교 family                                 | lollipop · waterfall · candlestick · box            | line · scatter (값 축 하나 — `axis` 를 읽지 않는다. 면 · 막대는 base 의 칸 · 바닥선과 겹쳐 받지 않는다 — Phase 4 판정) |     4      |
| radar (범주 각도 × 값 반지름 — 다각형 격자) | radar (레이어가 있으면 DOM 도 scene host 가 그린다) | radialArea · radialScatter (radialColumn 은 칸이 없어 받지 않는다)                                                     |     4      |

레이어를 받지 않는 종류와 이유:

| 이유                                                                | 종류                                                                                                             |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 값 축이 없다 (비율 · 면적 · 고유 배치)                              | pie · segmented · waffle · funnel · barList · treemap · sunburst · sankey · chord · bubble · venn · wordCloud    |
| 범주 축이 행에서 계산된 구간이다                                    | histogram                                                                                                        |
| 값 축이 절대값이 아니다 (기준선 이동 · 순위 · 누적 비중)            | stream · bump · slope · pareto (Phase 4 판정 — 값 축이 누적 비중 0 ~ 100 % 라 원래 값의 레이어가 놓일 축이 없다) |
| 칸 폭이 값에 비례한다                                               | marimekko · skyline                                                                                              |
| 분포 표식 (행과 1:1 이 아니다)                                      | beeswarm · ridgeline                                                                                             |
| 축이 범주 × 범주 또는 여러 개다                                     | heatmap · calendar · parallel                                                                                    |
| 값 하나이거나 축을 그리지 않는다                                    | gauge · meter · sparkline · sonar                                                                                |
| 한 종류 안에 조합이 고정돼 있다 (막대 + 목표 표시 · 두 값 + 연결선) | bullet · dumbbell (Phase 4 판정 — 두 값과 연결선이 한 종류 안에 고정이고 행 표 배치다)                           |
| 범주가 반지름 · 값이 각도다 (radialColumn 과 축이 반대)             | radial                                                                                                           |
| 지리 좌표                                                           | map                                                                                                              |

## 5. 좌표 공유 규칙

1. **범주**는 base가 보통 만들던 차원 슬롯과 유효한 레이어 값만 있어 추가할 슬롯의 합집합이다. 값의 유무를 검사하기 전에 base가 확보한 슬롯을 보존한다. 추가 슬롯은 원본 행의 차원 순서에 병합한 뒤 기존 정렬·창·구간 집계를 적용한다. 시간은 base와 같은 파싱·정렬을 쓰고 산점의 행별 점과 원본 행 key도 유지한다. radialScatter에서 A는 레이어에만 값이 있고 B는 양쪽에 있으면 범주 순서는 A·B다. 직교 선의 A~E 중 C가 모든 필드에서 비어도 C 슬롯은 남는다. G2에서 `connectNulls=false`이면 A–B와 D–E 두 경로, true이면 C를 건너 한 경로인지 확인한다.
2. **직교의 범주 배치**: 범주 축의 scale 은 base 가 정한 것 하나다 (`resolveCategoryBand`).
   - **등간격 범주 축**: 묶음 (base + 레이어) 에 bar 가 있으면 칸 배치 (`bandScale`) 이고 선 · 면 · 점은 칸 가운데다. bar 가 없으면 base 의 배치 그대로 (선 · 면 base 는 끝에서 끝 — `chartEdgeToEdge`). bar 레이어는 base 의 막대 묶음 옆 칸이 아니라 같은 칸에 겹쳐 그린다 (나란히 놓는 것은 base 의 시리즈다).
   - **연속 축** (시간 — line · area base. bar base 는 시간 축을 받지 않는다 — F17): 모든 표식의 중심은 연속 scale 의 위치다 (`positionBand`) — 등간격으로 바꾸지 않는다. 막대 레이어가 있으면 폭 `w` 를 따로 구하고 scale 의 range 를 양끝에서 `w / 2` 씩 줄인다 (선형 그대로라 간격의 비가 남는다). 범주 축 길이 `W`, `D = time.domain[1] − time.domain[0]` (눈금 경계까지 확장한 실제 domain), 표시할 서로 다른 시각 사이의 최소 간격 `g`, 틈 비율 `p` (0.1) 일 때 `k = (1 − p) · g / D`, `w = W · k / (1 + k)`. 막대용 band 는 같은 scale 에서 `at = 중심 − w / 2` · `bandwidth = w` 다. 전체에 시각 하나만 있으면 가운데 한 칸을 쓴다. 창에 하나만 보이고 전체 domain은 더 넓으면 그 시각의 scale 위치를 유지하고 막대 폭을 plot 안에 맞춘다.
   - G2 계산 예 (식으로 직접). 폭 300px, 글자 11px, 1월 1·2·10일의 실제 domain은 1 ~ 11 일이다. 중심은 12.39·39.91·260.09px, 폭은 24.77px로 중심 간격비는 1∶8이다. 같은 폭에서 00:55·05:05는 00:30 ~ 05:30 domain을 쓴다. 중심 간격 142.86px 중 폭은 128.57px, 빈틈은 14.29px다. 좌표와 모서리 간격을 소수 둘째 자리 반올림 오차 안에서 대조한다. 눈금·선·막대 모두 같은 축을 사용한다.
   - 산점 base (연속 x) 는 bar 레이어를 받지 않는다 (§4).
3. **직교의 값 축**: `axis: primary` 레이어의 값은 base 값과 합집합으로 눈금을 정한다. `secondary` 레이어끼리는 자기들의 합집합으로 둘째 눈금을 정한다. 격자선은 첫째 축 것만.
   - **둘째 축의 자리** (리뷰 m1): 실제 주축 (값 축) 자리의 반대편이다 — 세로 차트는 `yPosition`, 가로 차트는 `xPosition` 을 읽는다 (`start` → 끝 변 · `end` → 시작 변 · `center` → 끝 변).
   - **복제 축과 겹칠 때**: 값 축 복제 (`secondaryAxis` 의 값 축 쪽 — `axes.ts:659-670`) 가 켜져 있어도 둘째 값 축 레이어가 있으면 복제를 그리지 않는다. 그 변의 눈금 · 여백은 둘째 축 것 한 벌이다 (`layout.ts` `carveAxes` 가 같은 판정을 읽는다). 범주 축 복제는 그대로다. 패널의 복제 칸은 그때 사유를 필드 설명으로 보인다.
   - 둘째 축을 잡으면 그림 영역이 남지 않는 좁은 차트는 기존 규칙 (보조 축 여백을 빼고 다시 잡는다 — `layout.ts:281-283`) 대로 둘째 축의 눈금 · 여백만 생략한다. `secondary` 레이어의 표식은 자기 눈금 (둘째 scale) 그대로 그린다.
4. **극좌표의 각도**: base 의 배치 하나. 칸 base (radialColumn) 위의 radialArea · radialScatter 점은 칸 가운데 각도, 점 base 위의 radialColumn 막대는 범주 각도에 가운데를 맞춘다. 축 (고리 · 눈금 · 범주 이름) 은 base 가 한 번 그린다.
5. **극좌표의 반지름**: `radius` 가 없으면 base 와 같은 띠 · 합집합 값 범위. 있으면 그 띠 안에 자기 값 범위 (0 또는 최소 → 최대) 를 편다. 값 눈금 고리는 base 것만 그린다.
6. **순서**: base 표식 → 레이어 (배열 순서). 레이어 안의 순서 (선 뒤에 점 등) 는 그 종류의 기존 순서다. 값 이름표는 모든 표식 위.
7. **누적 · 기준선 · 주석**: base 의 것. 기준선 · 주석의 값은 첫째 축 눈금으로 놓는다.

## 6. scene 조립 · 대상 · 범례 · 예산

- **조립**: `computeChartScene` 이 base 를 계산한 뒤 좌표 (plot · 범주 배치 · 값 scale · 중심 · 반지름) 를 레이어 함수에 넘긴다. 레이어 함수는 표식 · 대상 · 범례 항목을 돌려주고, 조립부가 scene 의 `marks` · `targets` · `legend` 에 잇는다. 범례 자리 계산은 base + 레이어 항목 수로 한 번 한다 (범례가 plot 을 줄이므로 좌표보다 먼저).
- **대상**: §6.1. `rows` (원본 행 번호) 는 기존 규칙.
- **선택 · 숨김 (ADR-327)**: §6.2. `hiddenSeries` 에 레이어 identity `["layer", id]` 가 있으면 레이어를 그리지 않는다 (범례 항목은 흐리게 남는다).
- **범례**: base 항목 → 레이어 항목. base 가 범주를 나열하는 종류 (범주색 막대) 여도 레이어 항목은 뒤에 붙는다.
- **툴팁**: 가리킨 범주의 항목 = base 시리즈 → 레이어 (범례와 같은 순서). 형식은 차트의 값 형식 하나.
- **예산** (리뷰 m3): 범주 수는 base 가 정한다. 점 예산 (`pointBudget`) 은 실제로 그리는 점 수로 센다.
  - 범주 표식 (bar · line · area · radialColumn · radialArea) 한 시리즈 = 범주 수. (base 시리즈 수 + 범주 레이어 수) × 범주 수가 예산을 넘으면 base 의 구간 평균이 범주를 더 줄인다.
  - 점 표식 (scatter · radialScatter — base 든 레이어든) = 그 값이 있는 행 수. 범주 표식 몫을 뺀 나머지를 점 표식 수로 나눈 것이 표식별 몫이다. 행 수가 몫을 넘는 표식은 행 순서에서 고른 간격으로 솎는다 (`k` 번째마다 — 범주별이 아니라 행 전체에서).
  - 솎은 점은 합치지 않는다. 남긴 점은 원본 행 하나라 `rows` · 행 key 가 그대로다 (327 의 행 선택). 솎여 그려지지 않은 행의 key 는 선택에 남는다 (327 「창 밖 표식의 key」 와 같다). 진단 `budget.pointsThinned`.
  - 레이어가 없는 Chart 는 지금과 같다 (HC1) — 점 표식 단독의 예산은 이 ADR 이 바꾸지 않는다.
  - 예: 한 범주 A 에 6,000 행 · radialScatter base + radialScatter 레이어 → 몫 2,500 씩, 그린 점 5,000 ≤ 5,000.
- **Canvas**: `chart_scene` 이 scene 을 그리므로 변경 없음. Canvas 는 `defaultSelectedKeys` 등 327 의 기본값만 그린다 (327 Decision 8).

### 6.1 대상과 hit (리뷰 h2)

327 breakdown §3.1 의 구분을 쓴다 — 대상 (`ChartTarget`) 은 hover · 키보드 단위, 선택 단위는 대상 안의 표식 부분 (`parts`) 이다.

| 레이어 종류                                               | 대상                                                                                                            | 선택 부분                                     |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| 범주 표식 — bar · line · area · radialColumn · radialArea | base 의 범주 대상 (띠 · 부채꼴) 에 얹는다. base 가 점 종류라 범주 대상이 없으면 `<레이어 id>:<기존 id>` 로 낸다 | 범주마다 하나 (막대 rect · 선 · 면의 점 · 호) |
| 점 표식 — scatter · radialScatter                         | 점마다 `<레이어 id>:pt-<i>`                                                                                     | 대상 = 부분 하나                              |

- **그리기 순서**: 조립부가 scene 전체의 순서를 `z` 로 다시 매긴다 — base 표식 → 레이어 (배열 순서), 레이어 안은 그 종류의 기존 순서.
- **hit 규칙** (대상 통일 뒤의 공용 hit 함수 — 327 Phase 2 가 host 를 바꾸므로 자리는 Phase 0 에서 다시 대조한다):
  1. 포인터가 실제로 덮은 표식을 모은다 — 점 (`dotR` 안) · 선택 부분의 히트 모양 안 · 선의 근접 범위.
  2. 덮은 표식이 있으면 `z` 가 가장 큰 것이 맞는다.
  3. 없으면 포인터가 든 범주 대상 (띠 · 부채꼴) 이 맞는다 — hover · 툴팁은 뜨고 클릭은 아무것도 고르지 않는다 (327 과 같다).
  4. 그것도 없으면 기존의 가까운 대상 규칙.
- 지금 함수는 채운 모양에 들어오면 `bestDistance = -1` 로 뒤의 점 검사를 건너뛴다 (`FamilySceneHost.tsx:197-198`) — 부채꼴 위에 겹친 점이 맞지 않는 원인이다. 1 · 2 단계가 그 단락을 대신한다.
- **HC1 대조**: 44 종류의 표본 scene 을 8 px 격자로 훑어 변경 전 함수의 결과와 같은지 본다 (차이 0). 차이가 나는 종류가 있으면 새 규칙을 레이어가 있는 scene 에만 건다 (R10).
- **툴팁**: 대상 단위 그대로. 범주 대상의 줄 = base 시리즈 → 범주 레이어 (범례 순서), 가리킨 부분의 줄을 강조한다. 점 대상은 그 점의 줄.
- **키보드**: 방향키는 대상 사이 (범주 대상 → 그 범주의 점 레이어 대상), 대상 안에서는 부분 사이 (base 부분 → 레이어 부분) — 327 breakdown §6 의 키 목록 그대로, 새 키 없음.
- 확인 (G1): radialArea base + radialScatter 레이어 (같은 세 행) 에서 점 중심 → `<레이어 id>:pt-0`, 점 밖 부채꼴 안 → `cat-0`.

### 6.2 선택 key 와 행 key (리뷰 h3)

표식 단위안에서 아래 배열은 JSON 문자열 하나로 직렬화해 `selectedKeys`에 넣는다. 저장된 값과 표식·원본 행의 대응표로 판정한다.

| 표식                  | 클릭으로 쓰는 key          | `!item` 항목             |
| --------------------- | -------------------------- | ------------------------ |
| 레이어 조합의 base 점 | `[327 표식 key, ["base"]]` | 해당 원본 행             |
| base 범주 표식        | 기존 327 key               | 기존 327 항목            |
| 범주 레이어           | `[범주 값, ["layer", id]]` | 범주 열과 레이어 값의 합 |
| 점 레이어             | `[행 key, ["layer", id]]`  | 해당 원본 행             |

- base 산점의 columns 형태는 327이 정한 행·열별 표식 key를 감싼다. 범례에서 레이어를 숨겨도 key는 유지한다. 레이어 없는 Chart에는 327의 기존 key를 쓴다.
- 읽을 때 표식 key는 해당 표식 하나에, 원본 행 key는 그 행에서 그린 점 전부에 대응한다. Table 행 선택만으로 집계된 범주 레이어를 선택하지 않는다.
- G3 단일 선택 예. `r7`의 base 점 클릭은 `JSON.stringify(["r7",["base"]])` 한 개, L1 점 클릭은 `JSON.stringify(["r7",["layer","L1"]])` 한 개, Table 행 선택은 `"r7"` 한 개를 쓴다. 각 값을 다시 읽으면 차례로 base만, L1만, 두 점이 칠해진다.
- `!item` provider는 선택 key를 그린 표식에 대응시켜 점이면 원본 행을 반환한다. 규칙 편집기의 `chartItemFields`는 base 항목의 필드와 범주 레이어가 내는 필드를 모으고, 점을 고를 수 있으면 원본 행의 필드도 합쳐 중복을 제거한다. 따라서 그룹형 막대 위의 점도 `id`를 제공한다. 집계 표식을 고르면 그 집계 항목에 실제로 있는 필드만 값을 낸다.
- G3 연동 예. 원본 두 행 `r7`·`r8`, 그룹 막대와 `goal` 점, 단일 선택에서 패널로 규칙을 만든다. 선택 변경 → Set state `picked = !item.keys.id` → Table 보기 조건 `id = !var.picked`. r7의 점 선택 후 Table에는 r7만, r8로 옮기면 r8만 남아야 한다. `keys`는 선택 변경 이벤트 인자이고 `id`는 원본 행의 key 열이다.
- 사용자 결정 8에서 행 단위를 선택하면 조합 안의 행별 점도 원본 행 key로 함께 선택한다. 두 정책의 기대값은 Phase 3 결정에 맞춰 G3에 적용한다.

## 7. Phase

### Phase 0 — 재대조 · 묶음 표 · 시제품 (G0)

- F1 ~ F22 을 HEAD 에서 다시 대조한다 (327 구현 뒤 줄 번호 · 대상 모델이 바뀐다).
- 묶음 표 fixture (`adr328LayerGroups.test.ts`) — 44 종류 · 직교 family 후보의 축 구조 대조.
- 극좌표 프로브를 저장소 테스트로: 같은 행 · 같은 상자에서 radial 세 scene 의 `plot` · 축 mark 가 같다 (지금 37 개 동일) · 각도 차이 (칸 가운데 vs 범주 각도) 를 수치로 고정.
- 직교 시제품: 레이어 없는 bar · line · area 를 scene host 로 그려 Recharts 출력과의 차이 목록 (좌표 · hover 표현 · 진입 animation · 접근성 표면 · 범주 120 개에서 창을 40 으로 옮겼을 때 첫 범주가 c40 인가) 을 낸다 → 사용자 결정 2.
- 번들 기준선 (일반 `vite build` — `adr209-bundle-closure.mjs`).
- 사용자 결정 1 · 2.

### Phase 1 — 타입 · 진단 · 극좌표 묶음 (G1)

- `ChartLayer` 타입 · `layers` prop · validator (§3 진단) · 전달 목록 · binding `accepts` · `d2Provenance.ts` · contract +1 (다른 세션과 번호 대조).
- radial 세 종류를 좌표 + 표식 함수로 나눈다 — 나눈 뒤 세 종류의 scene 이 바이트 동일 (원복 RED).
- 각도 배치 통일 · 반지름 띠 · 합집합 값 범위 · 대상 id · 범례 · 예산.
- 필드 참조 (§3.1) — `chartFieldRefs` · 사용처 집계 · 원천 맞추기.
- base 결측 슬롯과 레이어 전용 범주 병합 (§5.1) · 실제 점 수 예산과 솎기 (§6) · 대상과 hit 규칙 (§6.1 — 44 종류 격자 대조) · 레이어 표식 key (§6.2 의 scene 쪽 — `selectKey`).
- 기대값은 식으로 직접 계산한다 (각도 = 시작 + 360 / n × k (+ 반 칸), 반지름 = 안쪽 + (바깥 − 안쪽) × (값 − 최소) / (최대 − 최소)).
- Canvas = DOM parity (scene host 가 같은 scene).

### Phase 2 — 직교 묶음 scene (G2)

- 레이어 값 범위를 모델의 추가 입력으로 (비면 같은 경로) · 범주 배치 규칙 (등간격 · 연속 축의 막대 폭 식 — §5.2) · 레이어 표식 (bar · line · area · scatter) · 둘째 값 축과 그 자리 (§5.3) · 툴팁 항목.
- `computeChartScene` 에 창 시작 · 끝 입력 (없으면 0 — Canvas). 모델에는 이미 있다 (`ChartModelView.windowStart` · `windowEnd` — `model.ts:62-69`).
- 불리한 경우: 범주 창 이동 (창 40 → 첫 범주 c40) · 구간 평균 · 시간 축 (불규칙 날짜·눈금 domain 확장 뒤의 막대 틈) · 가로 방향 · 주축 자리 반전 + 복제 축 · 음수 · 빈 값 · base만 빈 범주 · 모든 값이 빈 중간 슬롯과 선의 단절 · `group` 모드에서 시리즈 수 변화 · 누적 base.
- 사용자 결정 4.

### Phase 3 — 직교 DOM · 상호작용 (G3)

- 레이어가 있는 직교 Chart 를 scene host 로 (또는 G0 no-go 면 `ComposedChart`).
- 창 상태 (`resetKey` · 시작 · 끝 · `clampWindowRange`) 와 Slider (`renderWindowTrack`) 를 `RechartsChart` 에서 hook 으로 꺼내 두 직교 host 가 같이 쓴다 — scene host 는 그 시작 · 끝을 `computeChartScene` 에 넘기고 scene 의 `windowTrack` 자리에 같은 Slider 를 그린다. Preview · Publish 에서 Slider 를 끝까지 옮겨 base 와 레이어가 마지막 범주를 같이 그리는지 확인한다 (리뷰 h4).
- 선택 key를 다시 읽은 결과와 규칙 편집기 → 원본 행 → Table 보기 연동을 §6.2의 두 예로 확인한다. 사용자 결정 8.
- hover · 키보드 · 선택 · 범례 숨김이 327 의 모델로 동작 — 327 단위 표 fixture 에 레이어 행을 더한다.
- 레이어 없는 직교 Chart 의 DOM 이 바뀌지 않았음을 기존 browser 테스트로 확인.

### Phase 4 — 값 모양 확장 · family base (G4)

- 범위 띠 (`valueLow`) · 계산 선 (`derive`) — 사용자 결정 5.
- 직교 family base · radar base — 표의 종류마다 좌표 + 표식으로 나누고 scene 바이트 동일을 확인한 뒤 연다. 사용자 결정 6.

### Phase 5 — 패널 · Code 보기 · 프리셋 · 종결 (G5)

- 「Layers」 컨트롤 (`sectionExtras` — Series 구획, 행 보조 액션은 `PropertyRowMenu`) · 레이어 옵션 칸은 옵션 표에서.
- 패널 검사: 레이어 옵션마다 값을 바꾸면 scene 이 달라진다 (전수).
- Code 보기: `layers` literal 왕복 · 어휘 밖 키 거절 — 사용자 결정 3.
- 프리셋: Bar 「Bar + Line」 · Radial Bar 「Radial HUD」 (Library 카드 포함).
- 필드 사용처 집계 · 원천 변경 뒤 두 참조의 독립 보존·진단·재지정 · 레이어 점 선택을 표로 잇는 안내 문구.
- 번들 (HC4) · HC5 static test · 규칙 문서 · CHANGELOG · live — 사용자 결정 7.

## 8. 측정 조건 (measurement-validity §1)

- **Q1 대상 출처**: scene 기대값은 family 표본 행과 사용자 collection 한 건 (live). 합성 행 (범주 1,000) 은 규모 (HC3) 에만 쓴다.
- **Q2 불리한 경우**: Phase 2 의 목록. 극좌표는 범주 1 · 2 개, 각도 범위가 반원, 반지름 띠가 겹치는 레이어, 부채꼴 위에 겹친 점 (hit), base 값만 빈 범주, 한 범주에 6,000 행 (점 예산). 직교는 불규칙 날짜 간격 + 막대 레이어, 범주 120 개의 창 이동, 주축 자리 반전 + 복제 축.
- **Q3 대조군**: 같은 Chart 의 `layers` 없는 scene (HC1). 프레임은 base 단독과 레이어 3 을 교대 3 쌍.
- **Q4 소비 경로**: `layers` 가 binding `accepts` → resolver → 전달 목록 (`CHART_FAMILY_PROP_KEYS`) → `computeChartScene` → Canvas `chart_scene` · DOM host 까지 닿는지 Phase 1 에서 한 번씩 값으로 확인한다. 선언만 있고 넘어가지 않는 형태를 grep 은 구별하지 못한다.
- **Q5 oracle**: 좌표 기대값은 scene 자신이 아니라 식으로 직접 계산한 값. Canvas ↔ DOM 은 실제 브라우저 `getBoundingClientRect`. snapshot 은 HC1 (무변경) 에만 쓴다. hit 의 HC1 기준은 변경 전 함수의 결과 (같은 scene · 같은 격자), 창 이동의 기준은 실제 Slider 조작 뒤 화면의 범주 이름이다.

## 9. 레퍼런스 출처 (2026-12-02)

- reaviz custom charts — https://reaviz.dev/docs/getting-started/custom-charts
- Vega-Lite `layer` · `resolve` — https://vega.github.io/vega-lite/docs/layer.html · https://vega.github.io/vega-lite/docs/resolve.html
- Recharts `ComposedChart` — https://recharts.github.io/en-US/api/ComposedChart/
- ECharts 좌표계 — https://apache.github.io/echarts-handbook/en/concepts/axis/
- Observable Plot marks — https://github.com/observablehq/plot/blob/main/docs/features/marks.md
- ApexCharts mixed charts — https://apexcharts.com/docs/chart-types/mixed-charts/
- AG Charts combination series — https://www.ag-grid.com/charts/javascript/combination-series/
- React Spectrum Charts Combo — https://github.com/adobe/react-spectrum-charts/blob/main/packages/docs/docs/spectrum2/combo.md
- Power BI combo chart — https://learn.microsoft.com/en-us/power-bi/visuals/power-bi-visualization-combo-chart
- Tableau combination charts — https://help.tableau.com/current/pro/desktop/en-us/qs_combo_charts.htm
- Metabase combo chart — https://www.metabase.com/docs/latest/questions/visualizations/combo-chart
- Grafana time series — https://grafana.com/docs/grafana/latest/panels-visualizations/visualizations/time-series/
- 갤러리 (빈도 추정): ECharts examples · amCharts demos · ApexCharts demos · AG Charts gallery · Recharts examples · Highcharts combo demo · Tremor combo chart

## 10. 레이어로 만들지 않는 것과 대신 쓰는 수단

- 여러 패널 (캔들 위 · 거래량 아래, 히트맵 + 주변 막대) — Chart 노드 여러 개를 frame 에 놓고 `syncId` 로 맞춘다 (ADR-306 Phase 6).
- 차트 안 작은 차트 (막대 위 파이) — Chart 노드를 겹쳐 놓는 기존 배치.
- 중첩 도넛 — pie 의 링 분할 · sunburst.
- 레이어마다 다른 collection — 사용자 결정 1. 권장대로면 데이터 층에서 한 행 집합으로 만든 뒤 연결한다.
- 임의 표식 모양 콜백 (reaviz `symbol`) — 닫힌 모양 값 (기존 `shape` 옵션) 으로만 받는다.

## 11. 기록

### 설계 리뷰 round 1 반영 (2026-12-02 — Codex, `reviews/328.md`)

8 건 모두 현재 코드 · 리뷰 프로브 출력 (`.agent/runs/adr328-codex-design-r1/probe.log` — 로컬) 과 대조해 재현을 확인했다.

| 이슈 | 확인한 것                                                                                                     | 고친 곳                           | 확인 gate |
| ---- | ------------------------------------------------------------------------------------------------------------- | --------------------------------- | --------- |
| h1   | 1 · 2 · 10 일 · 폭 300 — 시간 축 중심 0 · 33.33 · 300, `bandScale` 중심 50 · 150 · 250                        | Decision 3 · §5.2                 | G2        |
| h2   | 부채꼴 안이면 `bestDistance = -1` 로 뒤의 점 검사를 건너뛴다 — 점 중심에서 `cat-0`                            | Decision 8 · §6.1                 | G1 · G3   |
| h3   | 행 `r7` 의 `value` · `goal` 점이 327 row 규칙으로 둘 다 `r7`                                                  | Decision 8 · §6.2 · 사용자 결정 8 | G3        |
| h4   | 창 40 의 모델은 c40 부터, `computeChartScene` 은 창 0 고정이라 c0 부터 · scene host 에 Slider 없음            | Decision 7 · §7 Phase 2 · 3       | G0 · G3   |
| h5   | key `target` → `goal` 뒤 `#f1` = 42 · `target` = undefined · 사용처 집계는 역할 키만                          | Decision 17 · §3 · §3.1           | G1 · G5   |
| m1   | `secondaryAxis` 값 축 복제가 반대편에 같은 눈금 (0 ~ 3) 을 그린다                                             | Decision 4 · §5.3                 | G2        |
| m2   | radialScatter 가 base 값 없는 행을 범주 전에 뺀다 — A (value 없음 · target 90) 의 범주가 없다                 | Decision 3 · §5.1 · R9            | G1 · G2   |
| m3   | 한 범주 6,000 행 → 점 6,000 (`pointBudget` 5,000) · 제안식의 범주 상한 2,500 은 범주 1 개에서 동작하지 않는다 | Decision 10 · §6 예산             | G1        |

### 설계 리뷰 round 2 반영 (2026-12-02)

| 이슈 | 수정된 계약                                                                           | 구현 확인 |
| ---- | ------------------------------------------------------------------------------------- | --------- |
| H1   | §6.2의 base 점·레이어 점·Table 행에 서로 다른 선택 값과 칠 결과를 명시했다.           | G3        |
| H2   | §5.1에 base 결측 슬롯을 보존하는 병합 순서와 두 경로 예를 넣었다.                     | G2        |
| M1   | §5.2의 막대 폭을 실제 시간축 domain에서 구하고 두 막대의 모서리 간격을 검사한다.      | G2        |
| M2   | §6.2에서 원본 행 필드를 규칙 편집기에 노출하고 `!item.keys.id`로 Table 보기를 거른다. | G3        |
| M3   | §3.1에서 원천 변경 시 두 필드를 독립 검사하고 재지정할 슬롯을 저장한다.               | G5        |

수리 프로브는 현행 Chart·규칙·보기 함수와 위 계약을 조합해 5건의 기대 출력을 대조했다. 로컬 실행 기록은 `.agent/runs/adr328-design-repair-r2/results.log`에 있다. G2·G3·G5의 제품 경로 검증은 구현 단계에서 수행한다.

### Phase 0 (2026-12-03, G0 닫힘)

HEAD `c29898487`. 사용자 결정 8건을 한 번에 받았다 (모두 권장안 — 본문 Status).

- **재대조**: F1 ~ F22 의 근거는 모두 남았다. 달라진 것 — F18 hit 판정의 자리 (`FamilySceneHost` → 두 host 공용 `chartTargets.tsx` `hitChartTarget` `:99-201`, 단락은 `:182` · `:197`), F20 (`computeChartScene` 이 `view.windowStart` · `windowEnd` 를 이미 받는다 — 327 Phase 2. scene host 만 넘기지 않는다), F13 (`visibleWhen` 161 곳).
- **묶음 표**: 정본 `packages/rendering/src/chart/layerGroups.ts` (`CHART_LAYER_BASES` · `CHART_LAYER_TYPES` · `chartLayerBase`). 행마다 `open` 을 두어 Phase 가 묶음을 연다 (지금 0). fixture `__tests__/adr328LayerGroups.test.ts` 5 건.
- **직교 family 후보 축 구조 (코드 판독)**: lollipop (`bandLayout` × `linearScale(model.domain)`, 세로 · 가로) · waterfall (같음 — 값은 누적) · box (같음 — 범주마다 표본 여럿) · candlestick (등간격 `step` × `linearScale(dom)`, 좁으면 `mergeCandles`) · pareto (값 축 `[0, 100]` 비중 — 원본 값의 축이 없다) · dumbbell (행 × 가로 값 축). Phase 4 판정 항목: pareto · dumbbell · candlestick 의 합친 봉.
- **극좌표 프로브**: `__tests__/adr328PolarProbe.test.ts` 4 건 — `plot` · 축 mark 37 동일 / 칸 가운데 15° vs 범주 각도 0° / 값 범위 따로 (같은 행의 반지름 차이) / 대상 id `cat-k` 겹침.
- **직교 시제품**: `packages/shared/src/components/chart/adr328CartesianHostSpike.browser.test.tsx` 6 건 (`vitest --project chart`, Chromium). 같은 것 — 막대 · 선 · 면 상자 (0.6px) · 눈금 글자 · hover 툴팁 제목 · `aria-label` · focus. 다른 것 — 진입 animation (그림 층 opacity 하나, 표식마다 0) · Slider 없음. scene host 의 막대는 gradient 칠 `path` 다 (`GradientRect`). 판정 **go**.
- **번들 기준선** (`.agent/runs/adr328-p0/` — 로컬): Builder initial JS gzip 1,736,105 B · CSS 57,267 B · lazy Chart 146,715 B / Preview initial 196,642 B · lazy Chart 358,983 B. Builder 여유 3,895 B.
- **실행**: `pnpm -F @composition/rendering exec vitest run src/chart/__tests__/adr328*.test.ts` 9/9 · `pnpm -F @composition/builder exec vitest run --project chart …/adr328CartesianHostSpike.browser.test.tsx` 6/6.

### Phase 1 (2026-12-03, G1 닫힘)

극좌표 묶음 (`layerGroups.ts` 의 radialColumn · radialArea · radialScatter 행 `open`). 직교 base 는 닫힌 채 (Phase 2).

- **타입 · 진단**: `layers.ts` (`ChartLayer` · `CHART_LAYER_OPTIONS` · `resolveChartLayers` — 진단 7: `layers.invalid` · `unsupportedBase` · `typeMismatch` · `duplicateId` · `valueMissing` · `tooMany` + 예산 `budget.pointsThinned`). 전달 목록 (`CHART_FAMILY_PROP_KEYS`) 에 `layers`. contract 93 (`LIBRARY_CONTRACT_VERSION` — 테스트 fixture 35 파일의 번호도). `d2Provenance.ts` 는 Chart 가 통째 composition type 이라 추가 없음 (`d2S2Alignment.static.test.ts` 통과).
- **radial 분리 (HC1)**: `radialPointMark` · `radialColumnBarMark` · `radialAreaMarks` + `radialTableLimit` · `radialTableGrid`. `adr328Hc1.test.ts` 해시 스냅샷 101 건은 분리 전 코드에서 만들었다 — 입력을 바꾸지 않는다.
- **조립**: `planRadialLayers(ctx)` → `bind(grid)` → `draw(coords)`. 순서 frame → 기준선 (뒤) → base → 레이어 (배열 순서) → 기준선 (앞). 색 = `colorToken` 또는 base 시리즈 뒤의 다음 자리. 범주 레이어의 값은 base 격자에 맞추고 base 가 범주를 구간으로 묶으면 구간 평균.
- **§5.1 병합**: 점 base 는 base 값이 없어도 레이어 값이 있는 행의 범주를 남긴다 (행 순서). 숨긴 레이어의 값 열도 범주를 남긴다 (숨겨도 각도가 움직이지 않게).
- **§6 예산**: 범주 예산 `max(1, min(max(24, round(min(w, h))), floor(pointBudget / (범주 레이어 수 + 1))))`, 점 표식 몫 `floor(남은 예산 / 점 표식 수)` (base 점 포함) — 넘으면 행 순서에서 고르게 솎고 `budget.pointsThinned` (값 `그린 수/전체`). 6,000 행 · 점 표식 둘 → 2,500 씩.
- **§6.1 hit**: `chartTargets.tsx` `hitLayerMark` — `layer` 를 실은 점 대상 (`dotR` 안) 과 `z` 를 실은 부분 중 z 가 가장 큰 것, 없으면 −1 (기존 규칙). 레이어 없는 scene 은 `layer` · `z` 가 없어 늘 −1 (44 종류 × 8px 격자 대조).
- **§6.2 key (scene 쪽)**: base 점 `[행 key, ["base"]]` · 범주 레이어 `[범주 값, ["layer", id]]` · 점 레이어 `[행 key, ["layer", id]]`, 점 표식의 `selectKeys = [표식 key, 행 key]`. `withChartSelectKeys` 는 `layer` 를 실은 대상의 key 를 덮지 않는다. Table 왕복 (`!item`) 은 Phase 3.
- **§3.1 필드 참조**: `chartFieldRefs` (`roles.ts`) 를 사용처 집계 (`fieldUsage.ts` `chartRoleUsesField`) 와 `reconcileChartRoles` (레이어 슬롯 — 새 원천의 숫자 열이 아니면 `""`) 가 읽는다. `#f1` 로 가리킨 레이어는 key 이름이 바뀌어도 같은 열을 읽는다.
- **저장 모양 — 값 종류 `chartLayers`** (설계에 없던 추가, live 에서 발견): binding 을 `items-manager` 로 두자 `radius: [40, 70]` 가 문서 검증 `structuredValue` 에서 `OBJECT_REQUIRED` 로 거부됐다 (항목의 칸은 scalar 만). ADR-320 `filterPresets` 선례대로 값 종류 `chartLayers` (`document/chartLayersValue.ts` `catalogChartLayersFit` — `id` · `type` · `value` 글자, `radius` 수 둘, `derive` 평평한 객체, 나머지 칸 scalar) 와 binding 종류 `chart-layers` 를 더했다. 뜻 (종류 · 묶음 · 중복 id · 값 필드) 은 문서가 아니라 scene 이 진단한다.
- **번들 (HC4)**: 처음에는 `layers.ts` · `layerGroups.ts` 가 Builder initial 에 실려 +3,539 B (상한까지 356 B) 였다 — 패키지에 `sideEffects` 선언이 없어 barrel 의 값 re-export 가 첫 화면 chunk 로 간다. barrel 은 `export type *` 만, `chartFieldRefs` → `roles.ts`, `chartLayerIdentity` → `presentation.ts` 로 옮겨 검증 · 묶음 표를 category family chunk 로 뺐다 (`adr328Layers.test.ts` 정적 게이트). 결과 (`.agent/runs/adr328-p1/` — 로컬, 같은 작업 트리의 다른 세션 EventCalendar 변경 포함): Builder initial 1,738,157 B (+2,052 · 상한까지 1,843 B) · Preview initial 196,867 B (+225). **Phase 5 메모**: 패널이 `CHART_LAYER_OPTIONS` · `chartLayerBase` 를 값으로 읽을 때 barrel 을 거치지 않는다 (family chunk 경유 또는 패키지 subpath).
- **원복 RED** (bash 스크립트 · trap 복원 · `cmp` 확인, 12 변이): 점 표식 분리 → HC1 17 건 / 칸 가운데 각도 → 1 / 합집합 값 범위 → 4 / 반지름 띠 → 1 / 레이어 전용 범주 → 1 / 점 솎기 → 1 / 조립부 key 보존 → 1 / 숨긴 레이어 → 1 / 원천 맞추기 → 1 / hit 규칙 → 2 / 전달 목록 → browser 테스트 실패 / 구간 평균 → 1.
- **판독 1 (2026-12-03, 서브에이전트 — 읽기 전용)**: HIGH 1 · MEDIUM 2 · LOW 8.

  | 이슈 | 내용                                                                                                            | 처리                                                                                                            |
  | ---- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
  | H1   | 점 · 면 base 위의 radialColumn 막대 폭 = 안 반지름 0.1 × 칸 각도 ≈ 0.05px (보이지 않음) · `radius: [0, n]` 도 0 | fixed — 막대 바닥 = `max(base 안 반지름 또는 띠 안쪽, 10)`, 값 반지름이 바닥 이하면 막대 · 부분 없음 (RED 먼저) |
  | M1   | 값이 하나도 없는 radialArea 레이어가 띠 안쪽 반지름의 원을 그린다                                               | fixed — 면 · 점을 그리지 않는다 (범례 항목은 남는다)                                                            |
  | M2   | 색 필드 없는 radialScatter base 의 범례에 base 항목이 없다                                                      | fixed — 레이어가 있으면 base 항목 「Value」 하나 (숨길 수 있다). 레이어가 없으면 그대로 (HC1)                   |
  | L1   | `label: ""` 이면 이름이 빈 글자                                                                                 | fixed — 값 필드 이름                                                                                            |
  | L6   | 값 필드 없는 앞 항목이 같은 id 의 뒤 항목을 `duplicateId` 로 밀어낸다                                           | fixed — 그릴 수 있는 레이어만 id 를 차지                                                                        |
  | L2   | 선택을 끈 scene 은 범주 레이어 표식에 부분 (`z`) 이 없어 막대 아래 base 점이 먼저 맞는다 (툴팁 대상만 다름)     | deferred — Phase 3 (직교 hit · 선택 왕복) 에서 부분을 늘 실을지 판정                                            |
  | L3   | `layers.unsupportedBase` 는 radial 세 scene 만 낸다 — 다른 종류의 `layers` 는 진단 없이 무시                    | deferred — Phase 2 (직교 묶음을 열며 종류 공통 자리에서 낸다)                                                   |
  | L4   | 범주 열 값이 객체 · 배열이면 base (`toLabel` → `""`) 와 레이어 (`readLabel`) 의 범주 이름이 다르다              | deferred (LOW — 범주 열에 객체를 두는 입력)                                                                     |
  | L5   | 구간 평균의 합 순서가 base (범주 순서) 와 달리 행 순서 — 행만 재배열하면 부동소수 끝자리 차이                   | deferred (LOW)                                                                                                  |
  | L7   | 방향키 순서 조립이 범주 수 × 점 대상 수                                                                         | deferred (LOW — scene 은 memo)                                                                                  |
  | L8   | 점 base 는 범주 묶기가 없어 범주가 예산을 넘으면 범주 레이어가 빠진다 (`budget.tooManySeries` 경고)             | deferred (LOW — 서로 다른 범주 수천 개)                                                                         |

- **수리 검증 1 (2026-12-03, 같은 판독자)**: CRITICAL 0 · HIGH 0 · MEDIUM 0 — H1 · M1 · M2 · L1 · L6 의 실패가 사라졌고 수리가 새로 깨뜨린 것 없음 (rendering chart 2,142 · shared 61 · type-check 통과로 확인). 실행자가 Phase 1 닫힘을 선언한다. 추가 LOW deferred 3: 범주가 촘촘하면 (60 범주 — 막대 폭 1px) 선택을 켠 점 base 의 점이 막대 부분 (부채꼴) 에 가려 포인터로 안 잡힌다 (L2 와 같은 묶음 — Phase 3) / 띠 바깥 끝이 10px 이하인 막대 레이어는 진단 없이 비어 보인다 / `chartFieldRefs` 주석의 호출처 설명 (정정함).
- **Live (2026-12-03, Playwright headless Chrome · dev `localhost:5173` · `apps/builder/scripts/adr328-p1-live.mjs`)** — 새 프로젝트에 Chart 셋 (12 행): A radialArea + radialScatter · B radialColumn + radialArea (띠 40 ~ 70 %) + radialScatter · C radialScatter + radialColumn. 1. Builder 가 세 Chart 의 `layers` 를 받고 Canvas 에 그린다 / 2. 다시 열어도 `layers` 가 그대로 / 3. Publish — A · B 레이어 점 12, C base 점 12 + 막대 12 (바닥 반지름 10), 범례 base → 레이어 (「Value」 · 「Band」 · 「Goal」) / 4. A 의 레이어 점 hover = 그 점 (「M4 Goal 91」), 점 밖 = 범주 (「M4 Value 25」) / 5. 범례 「Goal」 토글 → 점 0 → 12 / page error 0 — 6/6 PASS. Canvas 와 Publish 화면을 스크린샷으로 대조했다 (같은 면 · 점 · 범례).
- **실행**: rendering `src/chart/__tests__/adr328*` 5 파일 148 · chart 전체 1,612 / shared `adr328LayerHit` + `adr328ChartLayersContract` 61 / browser `adr328PolarLayers.browser.test.tsx` 5 (DOM 점 자리 = scene 대상 0.6px) · `--project chart` 전체 42 파일 960 / builder `fieldUsage.test.ts` 9 / `pnpm type-check` 6/6 · `pnpm codex:preflight` 통과. 같은 작업 트리의 실패 — shared `codeCatalogLibrary.test.ts` 1 건 (정의 수 392 vs 390) 과 builder unit 의 EventCalendar · Library 계열 — 은 다른 세션의 ADR-323 변경에서 온다 (`accepts.layers` 를 빼도 같음을 확인).

### Phase 2 (2026-12-03, G2 닫힘)

직교 묶음 (`layerGroups.ts` 의 bar · line · area · scatter 행 `open` — 열린 base 7). DOM 은 Phase 3.

- **구조 (HC4)**: core 연결점 — `layerModel.ts` (`ChartLayerModel` · `CartesianLayerPlan` · `CartesianLayerHook` · `chartHasLayers` · `CHART_LAYER_OPEN_BASES` · `chartFamilyNeeded`), `model.ts` (레이어 값 범위 · 범례 · 칸 배치를 추가 입력으로), `layout.ts` (둘째 값 축 여백), `computeChartScene.ts` (`getChartFamily("category")?.cartesianLayers` — 없으면 `chartPendingScene`). 조립은 `families/category/cartesianLayers.ts` 한 파일 (값 읽기 · 표식 · 둘째 축 · 대상 · 진단). 묶음 표 이름은 core 에 한 벌 더 있다 (`CHART_LAYER_OPEN_BASES` — 첫 화면에 표를 싣지 않으려고; `adr328LayerGroups.test.ts` 가 `layerGroups.ts` 와 대조).
- **§5.2 범주 배치**: 등간격 칸 — step = W / n, 칸 폭 = step × 0.9, 칸 k 가운데 (k + 0.5) × step. 막대 레이어가 있으면 선 · 면 base 도 같은 칸 (`ChartLayerModel.band`). 연속 축 (시간 · 수) 위 막대 — k = 0.9 · g / D (g = 가장 좁은 중심 간격, D = domain 폭), 폭 w = W · k / (1 + k), range 양끝을 w / 2 씩 줄인다 (`CartesianLayerPlan.range`).
- **§5.3 둘째 값 축**: `axis: "secondary"` 레이어의 값만으로 눈금 (0 포함 규칙은 종류 따라 — 막대 · 면은 0 부터), base 값 축의 반대 변, 가로 방향이면 위 · 아래. 복제 축 (`secondaryAxis`) 이 같은 변이면 복제 대신 둘째 축을 그린다. 좁아서 안 들어가면 둘째 축만 먼저 빼고 (레이어는 첫째 눈금 없이 자기 범위로 — 눈금 글자 없음) 그래도 안 되면 복제 축을 뺀다.
- **값 읽기**: 범주 레이어 = 그 칸 행들의 값을 범주 값별로 합한 뒤, 칸이 여러 범주를 묶으면 `budgetAggregate` (기타 칸은 합). 점 레이어 = 행마다 점 (칸 가운데 × 값). 빈 값은 건너뛴다 — 선은 끊긴다 (모두 빈 C 에서 A–B · D–E).
- **계획과 다른 것 (구현 판단)**: (a) 범주 예산에 범주 레이어 수를 더하지 않았다 (극좌표 §6 식과 다름 — 직교 base 의 예산은 기존 식 그대로, 레이어 표식은 base 격자 수만큼). (b) 둘째 축 여백은 input 격자의 눈금 글자 폭으로 잡는다 (창 이동마다 그림 영역이 움직이지 않게). (c) 레이어 값 레이블 (`showValueLabels`) 은 없다. (d) 100 % 누적 base (`stackType: expand`, 막대 · 면, 시리즈 둘 이상) 의 레이어는 모두 둘째 값 축에 그린다 — 첫째 축이 비중이라 원래 값을 놓을 수 없다 (판독 M2). (e) Phase 2 동안 DOM (Recharts host) 은 레이어를 그리지 않았다 — Phase 3 이 scene host 로 맞춘다.
- **Canvas 연결 (live 에서 발견)**: `ensureChartFamily` (`ruleShapes.ts`) 와 `seedChartFamilyRecords` (`canvasBinding.ts`) 가 `chartFamilyOf(type)` 만 보아 레이어가 있는 bar 는 chunk 를 걸지 않거나 로드 뒤 다시 그려지지 않았다 (빈 상자). 둘 다 `chartFamilyNeeded(props)` 로.
- **번들 (HC4, `.agent/runs/adr328-p2/` — 같은 작업 트리의 다른 세션 변경 포함)**: Builder initial 1,738,982 B (기준선 1,736,105 +2,877 · 상한까지 1,018 B) · Preview initial 197,549 B.
- **원복 RED** (스크립트 · 바이트 복원 확인): 14 변이 — 첫째 축 합집합 / 둘째 축 변 / 칸 배치 / 연속 축 range / 집계 방식 / 범례 잇기 / 숨긴 레이어 / 툴팁 줄 / 점 솎기 / 받지 않는 종류 진단 / base 가 비어도 / 둘째 눈금 / 한 범주 여러 행 합 / 창의 값 축 — 모두 `adr328CartesianLayers.test.ts` 실패. 판독 수리 6 변이 (M1 · M2 · M4 · L1 · L3 · L4) 도 각각 실패.
- **판독 1 (2026-12-03, 서브에이전트 — 읽기 전용)**: CRITICAL · HIGH 0 · MEDIUM 4 · LOW 6.

  | 이슈 | 내용                                                                                             | 처리                                                                                                          |
  | ---- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
  | M1   | base 시리즈를 숨기면 (색 필드로 나눈 형태) 레이어 값이 줄어든다 — 숨김으로 걸러진 행을 읽었다    | fixed — 레이어는 그 범주의 원천 행을 범주 값으로 다시 모아 읽는다 (`layerRows`). base 대상의 행은 거른 그대로 |
  | M2   | `stackType: expand` base 위 첫째 축 레이어가 100 % 축을 깬다 (눈금 0 ~ 300)                      | fixed — 그 base 의 레이어는 모두 둘째 값 축                                                                   |
  | M3   | DOM hover scene (Recharts host) 이 레이어 props 로 계산돼 Canvas 와 어긋난다                     | fixed (Phase 3) — 레이어가 있는 직교 Chart 는 scene host 가 그린다                                            |
  | M4   | 산점도 base + 범주 레이어의 hover 띠가 서로 덮고 그림 영역을 넘는다                              | fixed — 띠 경계 = 이웃 점과의 가운데, 그림 영역 안. base 점은 그린 반지름 · 순서를 실어 띠보다 먼저 맞는다    |
  | L1   | `chartHasLayers({ layers: null })` TypeError                                                     | fixed — `!= null`                                                                                             |
  | L3   | 둘째 축 레이어를 숨기면 그림 영역이 움직인다                                                     | fixed — 숨긴 레이어의 둘째 축도 자리를 지킨다 (눈금 글자 폭은 달라질 수 있다 — 수리 검증 LOW 1)               |
  | L4   | 좁은 차트 재시도에서 범주 축 복제까지 빠진다                                                     | fixed — 둘째 값 축만 먼저 뺀다                                                                                |
  | L2   | `colorBy: category` base 에서 레이어 기본 색이 범주 색과 겹친다                                  | deferred (LOW — 색을 정하면 된다)                                                                             |
  | L5   | 알 수 없는 `chartType` + `layers` 는 진단 없이 base 폴백                                         | deferred (LOW)                                                                                                |
  | L6   | 시간 축에서 같은 시각의 다른 표기 (`2026-01-01` · `2026-01-01T00:00`) 가 따로 합해진 뒤 집계된다 | deferred (LOW)                                                                                                |

- **수리 검증 1 (2026-12-03, 서브에이전트)**: CRITICAL · HIGH 0 — 실행자가 Phase 2 닫힘을 선언한다. MEDIUM 1 (production 재현 있음 — 수리): M1 의 첫 수리 (격자의 행을 거르지 않음) 가 숨긴 base 시리즈를 `!item` 과 띠 대상의 행에 되돌렸다 → 격자는 그대로 두고 레이어만 원천 행을 다시 모으게 바꿨다 (회귀 테스트: 레이어 유무로 띠 대상의 행 · `chartItemsOf` 결과가 같다). LOW deferred 4: 숨긴 둘째 축의 눈금이 0 ~ 1 로 바뀌어 여백 폭이 달라진다 (값이 큰 레이어 — 300 → 318px) / `secondaryAxis: "y"` + 둘째 축 레이어 · 폭 90 ~ 99px 에서 둘째 축을 뺀 재시도가 첫째 눈금 복제를 그린다 / 숨긴 시리즈에만 있는 범주는 축에서 빠진다 (그 범주의 레이어 값도) / 같은 x 의 점 셋 이상이면 가운데 hover 띠 폭 0.
- **Live (2026-12-03, Playwright headless Chrome · dev `localhost:5173` · `apps/builder/scripts/adr328-p2-live.mjs`)** — 새 프로젝트에 Chart 셋: A bar + line + line (둘째 축) + scatter · B line + bar · C area (시간 축) + bar. 1. Builder 가 세 Chart 의 `layers` 를 받고 Canvas 에 그린다 / 2. 다시 열어도 `layers` 가 그대로 그려진다 / page error 0 — 3/3 PASS. Canvas 스크린샷으로 세 조합 (둘째 축 눈금 · 칸 가운데의 선 · 시간 축 위 막대) 을 확인했다.
- **실행**: rendering `adr328CartesianLayers.test.ts` 30 · `adr328LayerGroups.test.ts` · chart 전체 2,194 / `pnpm type-check` 6/6.

### Phase 3 (2026-12-03, G3 닫힘)

- **경로**: `Chart` 가 `chartFamilyNeeded(props)` 로 chunk 를 걸고 (레이어가 있는 직교 종류 = `category`), 레이어가 있으면 `FamilySceneHost` 가 `computeChartScene` 의 scene 을 그린다. 레이어 없음 · 빈 배열은 Recharts host (`RechartsChart`) 그대로 — 같은 Chart 에서 레이어를 더하고 빼면 host 가 바뀐다 (`key` 가 달라 다시 mount — 창은 처음으로).
- **창 (리뷰 h4)**: `chartWindow.ts` `useChartWindow(resetKey)` 가 창 상태 (시작 · 끝 · reset) 를 갖고 두 host 가 같이 쓴다. scene host 는 `view.windowStart` · `windowEnd` · `windowControl: true` 를 넘기고 scene 의 `windowRange` 자리에 Slider 를 그린다 (비활성 트랙 표식은 그리지 않는다). 범위를 넘는 시작은 scene 이 clamp 한 값을 Slider 가 읽는다.
- **선택 key (§6.2)**: 점 레이어 = `[행 key, ["layer", id]]`, 범주 레이어 = `[범주 값, ["layer", id]]` (그 칸의 행이 한 범주일 때만), 레이어 조합의 base 점 (산점도) = `[327 key, ["base"]]`. 원본 행 key 는 그 행에서 그린 점 전부다 — `ChartTarget.selectedBy` (설계에 없던 필드) 가 칠 · `aria-selected` · 다시 누르기의 같은 판정을 싣는다. `!item` (`chartItemsOf` → family chunk `layerItems`) 의 레이어 항목은 행에서 읽는다: 점 = 그 행 사본, 범주 레이어 = 범주 열 + 값의 합.
- **계획과 다른 것 (구현 판단)**: (a) 직교 scene host 는 선택이 바뀌면 scene 을 다시 계산한다 (칠이 격자 변환이라 — 축 · 표식 자리는 같다). (b) 진입 animation 은 그림 층 opacity 하나 (Recharts 의 표식별 animation 없음 — Phase 0 시제품의 차이 그대로). (c) 범위 확대 (brush) 는 띠의 행이 모두 그 범주일 때만. (d) 막대 hover 의 배경 막대 · 밝기 변화 없음. (e) `!item` 의 `"all"` 은 창 · 솎기와 무관하게 레이어의 모든 항목이다 — 그린 대상 캐시에 기대지 않는다 (규칙의 앞 Do 가 변수를 쓰면 Chart 의 행 배열이 새로 와 캐시가 빈다 — live 에서 둘째 Do 의 `!item` 이 비어 드러남). (f) 원본 행 key 로 고른 점을 누르면 그 행 key 를 뺀다 (그 행의 다른 점도 같이 풀린다).
- **번들 (HC4, `.agent/runs/adr328-p3/` — Phase 4 진행 중 변경 · 다른 세션 변경 포함)**: Builder initial 1,738,753 B (기준선 1,736,105 +2,648 · 상한까지 1,247 B) · lazy Chart 147,537 B.
- **원복 RED**: Phase 3 구현 6 변이 (`red-p3a` — 숨김의 레이어 행 · scene host 분기 · 창 넘기기 · 선택 key · `selectedBy` · 행 기반 항목) 모두 해당 테스트 실패 · 바이트 복원. 판독 수리는 수리 전 실패를 먼저 확인했다 (H1 `adr328LayerHit.test.ts` 1 실패 · M1 browser 2 실패 → 수리 뒤 통과).
- **판독 1 (2026-12-03, 서브에이전트 — 읽기 전용)**: CRITICAL 0 · HIGH 1 · MEDIUM 1 · LOW 5.

  | 이슈 | 내용                                                                                                                                | 처리                                                                                                    |
  | ---- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
  | H1   | 막대 base + 선 (· 면) 레이어 — 막대 안에 놓인 레이어 점을 누르면 base 막대가 골라진다 (`hitChartPart` 가 그리기 순서를 보지 않았다) | fixed — 상자를 맞혀도 그 위에 그린 점 (`z`) 을 덮었으면 점. `z` 없는 부분 (레이어 없는 Chart) 은 그대로 |
  | M1   | 원본 행 key 로 고른 점을 `multiple` 에서 눌러도 해제되지 않고 표식 key 가 쌓였다 풀렸다 한다                                        | fixed — `selectedBy` 로 고른 표식을 누르면 그 key 를 뺀다                                               |
  | L1   | `!item` 의 `"all"` 이 범례로 숨긴 레이어의 항목도 낸다                                                                              | deferred (LOW)                                                                                          |
  | L2   | 창 밖 범주의 레이어 key 는 항목을 내고 base key 는 내지 않는다                                                                      | deferred (LOW)                                                                                          |
  | L3   | `multiple` 에서 같은 행의 base 점과 레이어 점을 같이 고르면 `!item` 에 그 행이 두 번                                                | deferred (LOW)                                                                                          |
  | L4   | `chartItemFields` 가 레이어를 받지 않는 종류에 남은 `layers` 의 값 열도 읽는다                                                      | deferred (LOW)                                                                                          |
  | L5   | 점 레이어 · `idKey` 중복 열일 때 `rows.duplicateKey` 진단이 없다 (base 가 group 형태)                                               | deferred (LOW)                                                                                          |

- **수리 검증 1 (2026-12-03, 서브에이전트)**: CRITICAL · HIGH 0 — 실행자가 Phase 3 닫힘을 선언한다. 레이어 없는 Chart 44 종류 × 두 선택 방식 × 4px 격자에서 수리 전 `hitChartPart` 와 결과 차이 0. MEDIUM 2 (production 재현 있음 — 수리): (1) H1 수리가 누르기의 12px 여유를 상자 안에도 써 낮은 막대는 몸통 대부분이 점으로 넘어갔다 → 상자 안에서는 그린 반지름 + 4px. (2) 극좌표 점 대상 (레이어 점 · 레이어 조합의 base 점) 에 `selectedBy` 가 없어 M1 과 같은 증상이 남았다 → `radialLayers.ts` · `radial.ts` 가 싣는다. LOW deferred 2: 표식 key 와 행 key 가 둘 다 선택에 있으면 해제에 두 번 누른다 / 상자 안에서 가장 가까운 점이 base 점이면 그 위 레이어 점의 원 안에서도 상자 (점 둘이 8px 안으로 붙을 때).
- **Live (2026-12-03, Playwright headless Chrome · dev `localhost:5173` · `apps/builder/scripts/adr328-p3-live.mjs` — 수리 뒤 다시 실행)** — 새 프로젝트: 표 둘 (6 행 · 200 행), 막대 + 점 레이어 Chart (단일 선택 · 규칙 둘 `!item.keys.id` · `!item.keys.name` → Table 둘), 창을 켠 막대 + 선 레이어 Chart, Table 행 → `!event.keys` → Chart `selectedKeys`. 8/8 PASS: 0 Builder 가 `layers` · 선택 props 를 받고 그린다 / 1 Publish 에서 세 Chart 를 scene host 가 그린다 (Recharts 요소 0) / 4 점 위 hover = 레이어 이름 · 값 / 2 점 선택 → 두 Table 이 그 행 (User 3) · 고른 점만 제 색 / 3 base 막대 선택 → Table 이 그 범주 (User 5) / 5 Slider 를 끝까지 — 눈금 c33 ~ c197 · 선과 막대의 좌우 끝이 같다 / 6 Table 행 선택 → 그 행의 점이 제 색 · `aria-selected` / 오류 0.
- **실행**: rendering chart 전체 2,252 통과 · shared chart unit 86 · browser `--project chart` 970 통과 · 1 실패 (`adr327SelectionPaint.browser.test.tsx` radar 점 — 단독 · 327 묶음 실행은 통과, 전체 실행에서만 waitFor 직후 동기 단언이 어긋난다. 이 Phase 의 변경이 닿지 않는 Recharts radar host) · `pnpm type-check` 6/6 · `pnpm docs:stale-symbols` 0. shared · builder unit 전체의 실패 (정의 수 392 ≠ 390 · EventCalendar 등재 · `Table.css` ratchet 등 19 파일) 는 같은 checkout 의 다른 세션 (ADR-323) 변경이다.

### Phase 4 (2026-12-03, G4 닫힘)

- **범위 띠 (`valueLow`)**: 면 레이어가 위 값 (`value`) 과 아래 값 사이를 칠한다. 값 축은 두 값의 범위만 넣는다 (0 을 넣지 않는다), 칠 불투명도 0.18. 직교 묶음의 base 에서만 (family base 는 선 · 점만 받는다).
- **계산 선 (`derive`)**: 선 레이어의 값을 이동 평균 (`window` ≥ 2) · 추세 (최소제곱 직선) 로 바꾼다. 전체 격자 (집계 뒤 · 창 앞) 에서 계산하고 창은 그 구간을 보인다 — 값 눈금과 같은 값이고 창을 옮겨도 선이 그대로다. 창이 들어가는 수보다 넓어 다시 줄인 격자 (극값 · 집계) 는 칸이 범주 하나가 아니므로 보이는 칸에서 계산한다. 「기타」 칸에는 값이 없다. 계산 선은 선택 대상이 아니고 `!item` 항목이 없다 (행의 값이 아니다). 추세는 곡선 옵션을 읽지 않는다.
- **직교 family base**: lollipop · waterfall · candlestick · box 를 연다 — 레이어는 선 · 점 (`line` · `scatter`), 값 축 하나 (둘째 축 없음), base 가 자기 좌표 (칸 × 값 척도) 를 넘기고 `families/category/familyLayers.ts` 가 그린다. box 의 선 = 묶음의 평균. family 레이어의 색은 팔레트 0 부터 (base 가 시리즈 색을 쓰지 않는다). 계산 선은 base 의 전체 자리에서 계산하고 그릴 때 들어가는 앞 자리만 보인다. pareto (값 축이 누적 비중 0 ~ 100 % 라 원래 값의 레이어가 놓일 축이 없다 — `relativeValueAxis`) · dumbbell (두 값과 그 사이 선이 이미 고정 조합이다 — `fixedCombination`) 은 받지 않는다 (`layers.unsupportedBase`).
- **합친 base 의 레이어**: 행 정책이 같은 범주를 합치는 base (lollipop) 는 레이어가 원본 행을 읽는다 — `rowPolicy.ts` 가 합치기 전 행과 자리 대응 (`chartRowOrigin`) 을 남긴다. 선 = 그 범주 원본 행의 합, 점 = 원본 행마다 (key · `!item` 도 그 행).
- **radar base**: radialArea · radialScatter 레이어를 받는다 (다각형 격자 — 범주 각도 × 값 반지름; 조립은 직교 base 와 같은 연결점 `CartesianLayerPlan.polar`). 레이어가 있으면 DOM 도 scene host. 곡선은 Monotone 만 곡선이고 점 반지름 기본 3, 반지름 띠 (`radius`) 레이어는 자기 값 범위로 그린다.
- **레이어의 점 자리 · 선 그라데이션 (Phase 5 의 패널 전수 검사가 찾았다)**: 레이어의 `dotPosition` 을 base 종류가 아니라 레이어 종류로 판정한다 (직교 · 극좌표 · family), family base 의 선 레이어가 `lineGradient` · `dotPosition` 을 읽는다.
- **번들 (HC4, `.agent/runs/adr328-p4/`)**: Builder initial 1,738,807 B (기준선 1,736,105 +2,702 · 상한까지 1,193 B) — 조립은 모두 category family chunk.
- **원복 RED**: Phase 4 구현 23 변이 (`red-p4.py` — 범위 띠 · 계산 · family 네 base · radar · 진단) 모두 해당 테스트 실패 · 바이트 복원. 판독 수리는 수리 전 실패를 먼저 확인했다 (판독 1: 6 실패 → 통과 · 수리 검증: 5 실패 → 통과).
- **판독 1 (2026-12-03, 서브에이전트 — 읽기 전용)**: CRITICAL 0 · HIGH 1 · MEDIUM 2 · LOW 6.

  | 이슈 | 내용                                                                                                        | 처리                                                           |
  | ---- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
  | H1   | lollipop — 같은 범주의 행이 여럿이면 선 레이어 값이 첫 행만이고 점 레이어의 key · 항목이 다른 행을 가리킨다 | fixed — 합치기 전 행 (`chartRowOrigin`) 을 읽는다              |
  | M1   | family base 의 추세 선이 값 축 밖으로 나간다 (범위에 계산 값을 넣지 않았다)                                 | fixed — 범위에 그릴 값을 넣는다                                |
  | M2   | 직교 + 범주 창 — 추세를 창 안에서 다시 계산해 눈금 범위를 넘는다                                            | fixed — 전체 격자에서 계산하고 창 구간을 보인다                |
  | L1   | 추세가 「기타」 칸에도 값을 낸다                                                                            | fixed                                                          |
  | D1   | `layerItems.ts` 가 역할 기본 열을 풀지 않은 `props.dimension` 을 읽는다                                     | fixed — Phase 5 종료 리뷰가 재현 (범주 필드를 적지 않은 Chart) |
  | D2   | 범위 띠의 `!item` 항목에 아래 값 열이 없다                                                                  | deferred (LOW)                                                 |
  | D3   | 범위 띠가 `showDots` 로 위 값에만 점을 그린다                                                               | deferred (LOW)                                                 |
  | D4   | radar 의 원본 행 key 를 `chartItemsOf` 로 풀면 빈 목록 (Phase 3 동작)                                       | deferred (LOW)                                                 |
  | D5   | 점 레이어 · `idKey` 중복 열일 때 `rows.duplicateKey` 진단이 없다 (Phase 3 L5)                               | deferred (LOW)                                                 |

- **수리 검증 1 (2026-12-03, 서브에이전트)**: CRITICAL · HIGH 0 — 실행자가 Phase 4 닫힘을 선언한다. H1 · L1 · 점 자리 · 선 그라데이션은 닫힘 (레이어 없는 scene 은 JSON 동일 · family 37 종에서 새 분기를 타지 않는다). MEDIUM 2 (production 재현 있음 — 수리): N1 M2 수리가 만든 회귀 — 창이 들어가는 수보다 넓으면 (`budget.windowReduced`) 전체 격자의 값을 잘라 칸 k 에 범주 k 의 값을 그렸다 (직선 값의 추세가 절반 기울기) → 줄인 격자는 보이는 칸에서 계산. N2 lollipop · waterfall · box 가 자리를 잘라 그릴 때 범위는 전체 자리의 추세, 그림은 앞 자리만의 추세라 선이 scene 밖 (y −125.8) → 범위를 잰 전체 자리에서 계산하고 앞 자리만 그린다. 범위 밖 관찰 (수리 안 함): 넓힌 창 + bar 를 scene 경로로 그리면 레이어 없는 base 막대도 그림 영역 밖이다 (ADR-216 의 scene 경로 — Recharts host 는 확인하지 않았다).
- **Live (2026-12-03, Playwright headless Chrome · dev `localhost:5173` · `apps/builder/scripts/adr328-p4-live.mjs` — 수리 뒤 다시 실행)** — 새 프로젝트에 Chart 여섯 (A bar + 범위 띠 + 추세 + 이동 평균 · B lollipop + 선 + 점 · C waterfall + 선 · D box + 선 · E candlestick + 선 · F radar + radialArea + radialScatter). 7/7 PASS: 1 Builder 가 여섯 Chart 의 `layers` 를 받고 Canvas 에 그린다 / 2 다시 열기 — `layers` (아래 값 · 계산 포함) 그대로 / 3 Publish — 여섯 Chart 를 scene host 가 그린다 (Recharts 요소 0) · 범례에 레이어 이름 / 4 범위 띠 (닫힌 path · 0.18) 와 추세 직선 / 5 lollipop 의 점 레이어 hover = 레이어 이름 · 값 / 6 radar 의 레이어 점 hover · 누르면 그 점만 선택 (`aria-selected` · 나머지 neutral) / 오류 0.
- **실행**: rendering chart 전체 2,284 통과 · shared chart 104 · browser `--project chart` 982 통과 (첫 실행에서 `adr327SelectionPaint.browser.test.tsx` radar 1 실패 — 단독 3 회 · 전체 재실행 통과, Phase 3 기록과 같은 부하 때의 동기 단언) · `pnpm type-check` 6/6.

### Phase 5 (2026-12-03, G5 닫힘 — ADR Implemented)

- **「Layers」 컨트롤** (`ChartLayerControls.tsx` — Design 패널 Series 구획의 시리즈 표 아래, 레이어를 받는 종류만): 행마다 종류 · 값 필드 · 이름 · 색 · 축 · 아래 값 필드 (면) · 계산 (선 — 이동 평균의 구간) · 그 종류가 받는 옵션 칸 (옵션 표에서 — `visibleWhen` 을 레이어 종류와 레이어 값으로 평가). 행 메뉴 (`PropertyRowMenu`) = 위 · 아래 · 삭제, 「Add layer」 는 8 개에서 꺼진다. 추세 선에는 Curve 칸이 없다. 종류를 바꾸면 새 종류가 받는 키만 남는다. 마지막 레이어를 지우면 `layers` 키를 지운다. 지연 chunk 이고 첫 화면 모듈을 import 하지 않는다 (`moveItem` · `evaluateVisibility` 를 props 로 — 직접 import 하면 +930 B, 규칙 `panel-structure.md`).
- **더하기의 기본값**: id = 빈 `L<n>`, 종류 = base 와 다른 첫 종류, 값 필드 = Chart 의 값 필드 (값 열 여러 개면 첫 값 열 — 선택지의 저장값으로), 색 = base 시리즈 뒤의 다음 빈 팔레트 자리. Chart 의 값 필드가 원천에 없는 열이면 비워 두고 고르게 한다.
- **값 필드 선택지** (`chartLayerValueOptions.ts`): 연결한 Chart 는 원천 열 (보기의 결과 schema — 집계 열은 key, 필드는 `#id`), 표본 Chart 는 표본 행의 열. 원천에 없는 저장값은 그 이름으로 목록 첫 자리에 남는다 (재지정 전까지 보인다).
- **옵션 칸의 기준값 (판독 M1)**: 편집 계약은 조건부 기준값 (`defaultWhen`) 을 base 종류로 풀어 싣는다 — 레이어는 자기 종류로 다시 풀어야 한다. `ResolvedField.defaultOf` (대상에 저장값 · 상속값이 없는 조건부 필드만) 를 더했고 칸 값 = 레이어 값 → `defaultOf` 를 레이어 종류와 앞서 푼 옵션으로 평가 → Chart 의 지금 값 (`chartLayerOptionValues`). 열린 base × 레이어 종류 × 옵션 키 전수에서 「칸 값을 레이어에 그대로 써도 scene 이 같다」.
- **프리셋 2**: Bar 「Bar + line」 (선 레이어 하나) · Radial Bar 「Radial HUD」 (면 + 점 레이어). `chartPresetPatch` 가 레이어의 빈 값 필드를 Chart 의 값 필드로 채우고, 모든 프리셋 patch 가 `layers` 를 싣는다 (다른 프리셋을 고르면 레이어가 지워진다). 프리셋 판정 (`sameLayers`) 은 값 필드를 뺀 모양으로 한다. Library 의 Chart 카드에 「Layer presets」 줄 (표본 둘).
- **Code 보기 (HC5)**: `layers` 는 배열 literal 로 왕복하고 어휘 밖 키 · 종류는 저장 검증 (`chartLayersValue.ts`) 과 Code 보기 양쪽에서 거절된다 (`adr328ChartLayersContract.test.ts` · `adr328CodeView.test.tsx`).
- **필드 사용처 집계**: 레이어의 `value` · `valueLow` 가 가리키는 필드를 Data 패널의 사용처가 센다 (`fieldUsage.ts`).
- **보기 변경 뒤 재지정 (§3.1)**: 연결을 바꾸면 `chartBindingRolesCommand` 가 레이어의 `value` · `valueLow` 를 새 원천 열에 대어 없는 슬롯만 `""` 로 비운다 (다른 열을 대신 고르지 않는다). 패널이 그 칸에 「Choose a value field」 · 「Choose a lower value field」 를 보이고, 다시 고르면 그려진다.
- **이 Phase 에서 고친 기존 결함 둘**:
  1. 패널의 원천 열 (ADR-312 F14) — `useChartPropertyExtras` 가 패널의 `elementId` (record identity `<부모>/<노드>::<노드>`) 로 `graph.getEntry` 를 불러 늘 없었다: 보기에 연결한 Chart 의 열 선택지 (역할 칸 · 레이어 값 필드) 가 보기 결과가 아니라 컬렉션 필드였고, 고른 `#id` 가 묶고 합친 보기의 결과 열에 없어 그 역할 · 레이어가 그려지지 않았다. `chartPanelSourceColumns` 가 record 의 `sourceId` 로 노드를 찾고, 연결 값이 같아도 보기가 바뀌면 다시 읽는다 (live 6b 가 찾았다 — 다시 고른 값이 `#f-floor` 였다).
  2. radial area 의 「Line Width」 기준값 — 계약 3 · scene 2 (`radial.ts`) 였다 → `defaultWhen` 에 radialArea = 2.
- **번들 (HC4, `.agent/runs/adr328-p5/`)**: Builder initial 1,739,728 B (기준선 1,736,105 +3,623 · 상한 1,740,000 까지 272 B — 같은 checkout 의 다른 세션 미커밋 변경 포함). CSS +252 B · lazy chart 그래프 +820 B.
- **원복 RED** (`.agent/runs/adr328-p5/red.log`): 구현 13 변이 (창 · 잘린 자리 계산 2 · 레이어 점 자리 · family 선 그라데이션 · 프리셋 3 · 컨트롤 4 · 어휘 밖 키 2) + Library 줄 1 + 수리 6 · 종료 리뷰 수리 8 (레이어 종류 기준값 · 계약의 `defaultOf` 2 · radialArea 2 · 저장값 · 패널 원천 열) — 모두 해당 테스트 실패 · 바이트 복원.
- **판독 1 (2026-12-03, 서브에이전트 — 읽기 전용)**: CRITICAL · HIGH 0 · MEDIUM 1 · LOW 5.

  | 이슈 | 내용                                                                                                                           | 처리                                                                        |
  | ---- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
  | M1   | 레이어 옵션 칸의 기준값이 base 종류로 풀린다 (radialColumn base 의 radialArea 레이어 — 패널 Show Outline 꺼짐 / scene 켜짐 등) | fixed — `defaultOf`                                                         |
  | L5   | 같은 원인으로 숫자 칸이 빈다                                                                                                   | fixed (M1 과 함께)                                                          |
  | L1   | 값 열 여러 개인 Chart 에서 프리셋 · 더하기가 없는 열 `value` 를 값 필드로 쓴다                                                 | fixed — 첫 값 열                                                            |
  | L2   | 원본에 `layers` 가 있는 instance 에서 마지막 레이어 삭제가 상속 레이어를 지우지 못한다                                         | deferred (LOW — ReferenceLine · Annotation 컨트롤과 같은 동작, 코드 판독만) |
  | L3   | 프리셋 레이어에 `colorToken` 이 없다 (없으면 base 시리즈 뒤 다음 자리 — 정의된 폴백)                                           | deferred (LOW)                                                              |
  | L4   | 값 필드 선택지가 숫자 열로 걸러지지 않는다                                                                                     | deferred (LOW)                                                              |

- **수리 검증 1 (2026-12-03, 서브에이전트)**: HIGH · MEDIUM 0 · LOW 1 — 실행자가 Phase 5 닫힘을 선언한다. 실제 편집 계약 + workspace 로 열린 base 12 × 레이어 종류 × 옵션 키 × 상태 21 × (직접 놓은 Chart · instance) 5,082 조합에서 「칸 값 = scene 값」 불일치 0, `defaultOf` 를 읽는 곳은 레이어 컨트롤 하나, `lineWidth` 기준값 변경의 회귀 없음. LOW (재현 있음 — 수리): 더하기가 이름으로 맞은 값 열을 key 로 저장해 `#id` 선택지 목록에 같은 이름이 두 번 나왔다 → 맞은 선택지의 저장값을 쓴다.
- **종료 리뷰 (2026-12-03, Codex stop hook — 재현 입력 있음, 수리)**: (1) base 시리즈를 숨기면 레이어 값이 행 상한 (`rowCap` 20,000) 밖의 행까지 더했다 (20,001 행 — 숨기기 전 5 → 뒤 995) → 숨김 때 범주의 행을 모델이 읽는 범위에서만 모은다 (`cartesianLayers.ts`). (2) 범주 필드를 적지 않은 Chart (역할 기본 열 `category`) 는 범주 레이어의 `!item` 이 비었다 → `layerItems` 가 역할 기본값을 푼다 (Phase 4 D1 — 재현이 나와 fixed). (3) 재현 테스트가 찾은 것 — 숨김 때 행마다 그 범주의 행 목록을 이어 붙여 한 범주 1 만 행에서 배열 길이 한도를 넘어 scene 이 던졌다 (`RangeError`) → 범주 값마다 한 번만 모은다. (4) 종료 리뷰 2 — 같은 조건에서 범주 레이어의 `!item` 이 행 상한 밖의 행까지 더했다 (툴팁 5 · 항목 995) → 행 상한을 쓰는 family (category) 의 항목은 그려진 앞 행에서만 읽는다 (`cappedLayerItems` — 원본 전체로 그리는 distribution · matrix 는 그대로). (5) 종료 리뷰 3 — (4) 의 회귀: 행을 먼저 합치는 base (lollipop) 는 상한이 합친 행에 걸려 그 범주의 원본 행을 모두 그리는데 (툴팁 995) 항목은 원본을 먼저 잘라 5 였다 → 항목은 「그려지는 행」 을 base 의 규칙대로 읽는다 (앞 행만 · 합친 행의 원본 전부 — 행 정책 `applyChartRowPolicy` 의 출처로). 이 축을 닫으려고 열린 base 10 종 (bar · line · area · radial 셋 · radar · waterfall · lollipop · box) 에서 행 상한을 넘는 원천의 「툴팁 값 = `!item` 값」 을 한 테스트로 대조한다 (scatter base 는 범주가 숫자라 이 표본 밖, candlestick 은 이 행 수에서 범주를 구간으로 묶어 key 가 구간 — Phase 4 의 구간 검사). (6) 종료 리뷰 4 — 값 열이 행 상한 밖의 행에만 있으면 Chart 는 그 레이어를 그리지 않는데 (`layers.valueMissing`) 항목은 전체 행으로 레이어를 판정해 값이 빈 항목을 냈다 → 레이어 판정도 그려지는 행으로. **종결 (실행자 선언, `review-loop-closure.md` §1 · §5)**: 종료 리뷰가 같은 축 (행 상한 × 레이어 항목) 에서 네 번 이어졌다 — 재현 입력이 있는 것은 모두 고쳤고, 이 축의 불변식은 「항목은 scene 이 그리는 행에서 읽는다 (값 · 레이어 판정 모두)」 하나로 남긴다. 이 뒤의 같은 축 지적은 20,000 행을 넘는 원천에서 행마다 열 구성이 다른 입력처럼 production 경로가 없으면 LOW deferred 로 둔다. (7) 종료 리뷰 5 — (6) 이 직교에서 만든 불일치: 극좌표 scene 과 항목은 앞 행으로, 직교 scene 만 전체 행으로 레이어를 판정해 범위 띠의 아래 값 열이 상한 밖 행에만 있으면 그린 표식의 항목이 비었다. 항목을 다시 고치지 않고 원인을 고쳤다 → 직교 레이어 조립 (`cartesianLayers`) 이 처음부터 모델이 읽는 행만 본다 (판정 · 값 · key — 극좌표 `ctx.rows` 와 같은 범위; (1) 의 숨김 상한도 이것 하나로 지켜진다). 원복 RED 8 변이 실패 · 복원, rendering chart 2,301 · browser 982 통과 (`adr327SelectionPaint` radar 1 은 전체 실행 부하에서 한 번 실패 — 단독 2 회 통과), Phase 2 live 3/3, Phase 3 · 4 live (`adr328-p3-live.mjs` 8/8 · `adr328-p4-live.mjs` 7/7) 다시 통과.
- **Live (2026-12-03, Playwright headless Chrome · dev `localhost:5173` · `apps/builder/scripts/adr328-p5-live.mjs` — 수리 뒤 다시 실행)** — 새 프로젝트 (표본 bar Chart + 공유 보기 셋에 연결한 area Chart). 10/10 PASS: 1 패널 「Add layer」 → 문서에 레이어 하나 (값 = Chart 의 값 필드) · Canvas record 가 따라온다 · 「Line width」 칸 = 3 / 2 Value field → plan · Calculation → trend / 3 Undo 3 = 레이어 없음 · Redo 3 = 편집한 레이어 / 4 다시 열기 — `layers` 그대로 · 패널에 행 / 5 프리셋 「Bar + line」 = 선 레이어 하나 · 「Default」 = 레이어 지움 / 6 표본 행 변경 — 없는 필드가 패널에 이름으로 남고 다른 열로 재지정 / 6b 보기 재연결 — 아래 값 열이 없는 보기 → `valueLow: ""` (자동 선택 없음 · 두 열이 돌아와도 그대로) → 패널 「Choose a lower value field」 → floor 재지정 → 띠가 다시 그려진다, 값 열이 없는 보기 → `value: ""` → 재지정 / 7 Publish — scene host 가 막대 + 선을 그리고 범례에 레이어 이름 / 8 Library — Chart 카드의 프리셋 표본 둘 / 자기 page error 0.
- **실행**: `pnpm type-check` 통과 · `pnpm codex:preflight` FAIL 0 · `pnpm docs:stale-symbols` 통과 · rendering chart 2,301 통과 · browser `--project chart` 982 통과 (앞 실행에서 `adr327SelectionPaint.browser.test.tsx` radar 1 이 전체 실행 부하에서 한 번 실패 — 단독 2 회 · 재실행 통과) · builder unit (panels · catalogRuntime · i18n · preview) 7,892 통과 · 34 실패 · shared catalog 1,863 통과 · 1 실패. 실패는 모두 같은 checkout 의 다른 작업 것이다 — HEAD 의 Gantt 팔레트 `schedulePreset` (Library page 를 만드는 테스트 21) · 미커밋 EventCalendar · Gantt 변경 (capability 등재 · 빈 상태 목록 · 정의 수 392 ≠ 390 · `Table.css` · `authoringNotices.ts`) · 부하 시간 초과 1 (`adr322CascaderLevels` — 단독 통과). ADR-328 파일에서 온 실패 0.
- **확인하지 못한 것**: 레이어 옵션 전수의 화면 확인 (unit 이 scene 차이를 전수로 보고 live 는 종류 · 값 필드 · 계산 · 프리셋만 눌렀다) · WebKit (Chrome 만) · Library 카드 줄을 만드는 unit 스위트 (`libraryChartSamples.test.ts` — HEAD 의 `schedulePreset` 오류로 먼저 멈춘다; `schedulePreset` 종류를 잠시 거른 실행과 live 8 로 확인).
