# ADR-328 breakdown — Chart 레이어

> 본문: [328-chart-layers-shared-coordinate-marks.md](../328-chart-layers-shared-coordinate-marks.md). 실측 기준 HEAD `2f8b1a068` (2026-12-02). 줄 번호는 Phase 0 에서 다시 대조한다 — 다른 세션의 ADR-327 구현이 같은 파일을 고치는 중이다.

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

| 묶음                    | base 종류                                                                                                     | 받는 레이어                                          |    여는 Phase    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | :--------------: |
| 직교 (범주 × 값)        | bar · line · area                                                                                             | bar · line · area · scatter                          |        2         |
| 직교 (연속 x × 값)      | scatter                                                                                                       | line · area · scatter (칸이 없어 bar 는 받지 않는다) |        2         |
| 극좌표 (범주 각도 × 값) | radialColumn · radialArea · radialScatter                                                                     | radialColumn · radialArea · radialScatter            |        1         |
| 직교 family             | lollipop · waterfall · candlestick · box · dumbbell · pareto (pareto 는 둘째 축을 이미 써서 첫째 축 레이어만) | line · scatter (+ 축 구조가 맞으면 area · bar)       | 4 (Phase 0 확인) |
| 극좌표 family           | radar (다각형 격자 — DOM 을 scene host 로 옮겨야 한다)                                                        | radialArea · radialScatter                           | 4 (Phase 0 확인) |

레이어를 받지 않는 종류와 이유:

| 이유                                                    | 종류                                                                                                          |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 값 축이 없다 (비율 · 면적 · 고유 배치)                  | pie · segmented · waffle · funnel · barList · treemap · sunburst · sankey · chord · bubble · venn · wordCloud |
| 범주 축이 행에서 계산된 구간이다                        | histogram                                                                                                     |
| 값 축이 절대값이 아니다 (기준선 이동 · 순위)            | stream · bump · slope                                                                                         |
| 칸 폭이 값에 비례한다                                   | marimekko · skyline                                                                                           |
| 분포 표식 (행과 1:1 이 아니다)                          | beeswarm · ridgeline                                                                                          |
| 축이 범주 × 범주 또는 여러 개다                         | heatmap · calendar · parallel                                                                                 |
| 값 하나이거나 축을 그리지 않는다                        | gauge · meter · sparkline · sonar                                                                             |
| 한 종류 안에 조합이 고정돼 있다 (막대 + 목표 표시)      | bullet                                                                                                        |
| 범주가 반지름 · 값이 각도다 (radialColumn 과 축이 반대) | radial                                                                                                        |
| 지리 좌표                                               | map                                                                                                           |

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
