# ADR-328: Chart 레이어 — 한 좌표계에 여러 종류의 표식을 겹친다 (직교 · 극좌표 묶음)

## Status

Implemented — 2026-12-03 (사용자 `/execute-adr 328` 「모든 phase 완료까지 진행해」 — Phase 0 ~ 5 · G0 ~ G5 닫힘. HC4 번들은 1,739,728 B 로 상한 1,740,000 B 안이다 (여유 272 B — 같은 checkout 의 다른 세션 미커밋 변경 포함)). Accepted — 2026-12-03 (사용자 `/execute-adr 328` 「모든 phase 완료까지 진행해」 · [reviews/328](../reviews/328.md) 최신 round pending 0 · HIGH 전부 fixed · 선행 ADR-327 Implemented `5b00f9768`). Proposed — 2026-12-02.

> **구현 리뷰 수리 (2026-12-03)** — Round 3의 HIGH 3건과 MEDIUM 2건을 수정했다. Lollipop·Box의 원본 행 처리, Candlestick의 범위 선택, Code 보기의 계산식 편집을 같은 입력으로 다시 검증했다. [Round 4 수리 검증](../reviews/328.md#round-4--2026-12-03-reviewer-codex)

> **사용자 결정 8건 (2026-12-03 — 모두 권장안)**: 1 = Chart 의 행을 같이 읽는다 · 2 = scene 그리기 (Phase 0 시제품 go) · 3 = 배열 prop · 4 = 둘째 값 축 하나 · 5 = Chart 레이어의 `derive` · 6 = 축이 확인된 종류 전부 (맞지 않는 종류는 표에 이유를 적고 닫는다) · 7 = 묶음마다 대표 + fixture · 8 = 표식 하나. 뒤 Phase 를 멈추지 않으려고 Phase 0 에서 한 번에 물었다.

> **Phase 0 닫힘 (2026-12-03, G0)** — HEAD `c29898487`. (1) F1 ~ F22 재대조: 근거는 모두 남았고 줄만 밀렸다 (Context 갱신). 달라진 것 둘 — F18 의 hit 판정은 ADR-327 뒤 두 host 공용 함수 (`chartTargets.tsx` `hitChartTarget`) 이고, F20 의 `computeChartScene` 은 이미 창의 시작 · 끝을 받는다 (327 Phase 2) — Decision 7 에서 남은 일은 scene host 가 창을 넘기는 것과 Slider 다. (2) 묶음 표 정본 `layerGroups.ts` (`CHART_LAYER_BASES` — 44 종류 · `satisfies Record<ChartType, …>`) 와 fixture `adr328LayerGroups.test.ts` (base 14 · 받지 않는 30 과 이유 · 열린 base 0). 직교 family 후보의 축 구조 (코드 판독): lollipop · waterfall · box = 범주 칸 × 값 축, candlestick = 등간격 칸 × 가격 축 (좁으면 봉을 합친다), pareto = 값 축이 비중 % (0 ~ 100), dumbbell = 가로 값 축 — 뒤의 셋은 Phase 4 가 판정한다. (3) 극좌표 프로브 `adr328PolarProbe.test.ts` — 같은 행 12 범주 · 400×400 · 범례 끔에서 세 scene 의 `plot` · 축 mark 37 개 동일, 각도 차이 15° vs 0° · 값 범위 따로 · 대상 id 겹침 (`cat-k`) 을 수치로 고정. (4) 직교 scene host 시제품 `adr328CartesianHostSpike.browser.test.tsx` (실제 Chromium, 6/6) — 레이어 없는 bar · line · area 를 Recharts host 와 scene host 로 그려 막대 · 선 · 면 상자가 0.6px 안에서 같고 눈금 글자 · hover 툴팁 제목 · 접근성 표면 (`aria-label` · focus) 이 같다. 차이는 둘: 진입 animation (scene host 는 그림 층 opacity 전환 하나) 과 범주 창 Slider 없음 (scene 은 창 40 → 첫 범주 c40 을 낸다 — Phase 3 가 host 에 잇는다). **go** → 사용자 결정 2 = scene 그리기. (5) 번들 기준선 (일반 `vite build` + `adr209-bundle-closure.mjs`): Builder initial 1,736,105 B (상한 1,740,000 — 여유 3,895 B) · Preview 196,642 B (상한 327,000) · lazy Chart chunk Builder 146,715 B. 여유가 작아 레이어 조립 · 패널 컨트롤은 lazy chunk 에 둔다 (HC4 · R7). 다음: Phase 1.

> **Phase 1 닫힘 (2026-12-03, G1 — 극좌표 묶음)** — `ChartProps.layers` (최대 8) 가 radialColumn · radialArea · radialScatter 에서 서로의 레이어로 그려진다 (contract 92 → 93). (1) radial 세 종류를 좌표 + 표식 함수로 나눴고 레이어 없는 scene 은 바이트 동일 (해시 스냅샷 101 건 — 세 종류 × 변형 19 + 44 종류 표본, 표식 함수 변형이 스냅샷 17 건을 깬다). (2) 조립 `families/category/radialLayers.ts` — 범주 격자는 base 가 정하고 (점 base 는 레이어에만 값이 있는 행의 범주도 남긴다), 띠 없는 레이어는 합집합 값 범위 · 띠 (`radius`) 가 있으면 자기 범위, 칸 base 위의 점 · 면은 칸 가운데, 막대 레이어의 바닥은 막대 종류의 최소 안 반지름 10 (판독 H1). (3) 대상 · hit — 레이어 점은 자기 대상 (`<id>:pt-<i>`), 범주 레이어는 범주 대상의 줄 · 부분. 공용 `hitLayerMark` 가 그리기 순서가 가장 위인 표식을 고른다 (레이어 없는 scene 은 44 종류 격자에서 호출 결과 −1 — 기존 hit 그대로). (4) 필드 참조 — 레이어의 `value` · `valueLow` 는 `#id` 로 이름 변경을 따라가고 (`chartFieldRefs` — 사용처 집계 · 원천 맞추기), 저장 모양은 값 종류 `chartLayers` (`radius` 수 둘 · `derive` 객체 — live 에서 `OBJECT_REQUIRED` 로 드러남). (5) 번들 (HC4) — 검증 · 묶음 표는 family chunk 에만 실린다 (barrel 은 타입만 내보낸다): Builder initial 1,738,157 B (기준선 +2,052 — 같은 작업 트리의 다른 세션 변경 포함, 상한까지 1,843 B). (6) 판독 1 + 수리 검증 1 — HIGH 1 (점 · 면 base 위 막대 폭 0.05px) · MEDIUM 2 수리, LOW 는 breakdown §11. 패널의 「Layers」 컨트롤은 Phase 5 — 지금은 문서 명령으로만 쓴다. Live: breakdown §11 Phase 1.

> **Phase 2 닫힘 (2026-12-03, G2 — 직교 묶음 scene)** — bar · line · area · scatter 가 서로의 레이어로 Canvas 에 그려진다 (`layerGroups.ts` 의 네 행 `open`). (1) 구조 — core 에는 연결점만 (`layerModel.ts` 타입 · 판정 `chartHasLayers` · `chartFamilyNeeded`, 모델 · layout · scene 의 hook 자리), 조립은 category family chunk (`families/category/cartesianLayers.ts`). chunk 가 아직 없으면 로딩 scene, 레이어 없는 Chart 는 연결점을 지나지 않는다 (HC1 — 44 종류 스냅샷 그대로). (2) 좌표 — 첫째 값 축 = base 와 첫째 축 레이어 값의 합집합, 범주 배치는 base 것 (막대 레이어가 있으면 선 · 면 base 도 칸 배치 — 선 · 면 · 점은 칸 가운데), 연속 축 위 막대 폭 = 가장 좁은 중심 간격의 90 % (range 를 막대 반 폭씩 줄인다), 둘째 값 축 하나 (`axis: "secondary"` — 반대 변, 자기 눈금 · 여백, 가로 방향 포함). 창 · 집계는 base 격자를 따른다 (창 40 → c40, 구간은 `budgetAggregate`). (3) 범례 (base → 레이어, 숨김) · 툴팁 줄 · 점 대상 (`<id>:pt-<i>`) · 점 솎기 · 진단 (`layers.unsupportedBase` 를 종류 공통 자리에서 — Phase 1 판독 L3). (4) Canvas 는 family chunk 를 레이어가 있는 직교 Chart 에도 건다 (`ensureChartFamily` · `seedChartFamilyRecords` — live 에서 빈 상자로 드러남). (5) 판독 1 + 수리 검증 1 — CRITICAL · HIGH 0. MEDIUM 4 (숨긴 base 시리즈가 레이어 값을 줄임 · 100 % 누적 base 의 축 · 산점도 base 의 hover 띠 · DOM hover — 마지막은 Phase 3 가 host 를 바꿔 해소) 와 LOW 3 수리, 수리 검증의 MEDIUM 1 (숨긴 시리즈가 `!item` 에 되돌아옴) 수리. (6) 번들 (HC4) — Builder initial 1,738,982 B (기준선 +2,877 · 상한까지 1,018 B). Live: breakdown §11 Phase 2.
>
> **Phase 3 닫힘 (2026-12-03, G3 — 직교 DOM · 상호작용)** — 레이어가 있는 bar · line · area · scatter 는 Preview · Publish 에서 scene host 가 그린다 (Canvas 와 같은 scene — HC2). 레이어 없는 Chart 는 Recharts host 그대로다 (HC1 — 기존 browser 테스트 그대로). (1) 창 — 창 상태를 hook (`chartWindow.ts` `useChartWindow`) 으로 꺼내 두 host 가 같이 쓴다. scene host 는 시작 · 끝을 scene 에 넘기고 scene 이 잡은 자리 (`windowRange`) 에 같은 Slider 를 그린다 — 끝까지 옮기면 base 와 레이어가 마지막 범주를 같이 그린다. (2) 선택 key (§6.2) — 점 레이어 `[행 key, ["layer", id]]` · 범주 레이어 `[범주 값, ["layer", id]]` · 레이어 조합의 base 점 `[327 key, ["base"]]`, 원본 행 key 는 그 행의 점 전부 (`ChartTarget.selectedBy` — 칠 · `aria-selected` · 다시 누르기가 같은 판정). `!item` 의 레이어 항목은 행에서 읽는다 (점 = 그 행, 범주 레이어 = 범주 열 + 값의 합). (3) hover · 키보드 · 범례 숨김은 327 의 모델 — 327 단위 표 fixture 에 레이어 행 (155 통과). (4) 판독 1 + 수리 검증 1 — CRITICAL 0. HIGH 1 (막대 안에 놓인 선 레이어의 점을 눌러도 막대가 골라짐 — 부분 판정이 그리기 순서를 보지 않았다) 과 MEDIUM 1 (원본 행 key 로 고른 점을 눌러도 해제되지 않고 key 가 쌓임) 수리, 수리 검증 HIGH 0 · MEDIUM 2 (낮은 막대의 점 여유 · 극좌표 점 대상의 `selectedBy` 누락) 수리. (5) 번들 (HC4) — Builder initial 1,738,753 B (기준선 +2,648 · 상한까지 1,247 B — Phase 4 진행 중 변경 포함). Live 8/8: breakdown §11 Phase 3.

> **Phase 4 닫힘 (2026-12-03, G4 — 값 모양 확장 · family · radar base)** — (1) 범위 띠: 면 레이어의 `valueLow` (위 · 아래 값 사이를 칠한다 — 0 을 축에 넣지 않는다, 불투명도 0.18). (2) 계산 선: 선 레이어의 `derive` (이동 평균 · 추세) — 전체 범주에서 계산하고 창은 그 구간을 보인다 (창이 넓어 다시 줄인 격자는 보이는 칸에서), 「기타」 칸에는 값이 없고 선택 대상 · `!item` 항목이 아니다. (3) 직교 family base — lollipop · waterfall · candlestick · box 가 선 · 점 레이어를 받는다 (값 축 하나 · box 의 선 = 묶음 평균). 범주를 합쳐 그리는 lollipop 의 레이어는 원본 행을 읽는다. pareto · dumbbell 은 받지 않는다 (묶음 표에 이유). (4) radar base — radialArea · radialScatter 레이어, 레이어가 있으면 DOM 도 scene host. (5) 판독 1 + 수리 검증 1 — CRITICAL 0. 판독 HIGH 1 (lollipop 의 같은 범주 여러 행 — 레이어 값이 첫 행만 · 점 key 가 다른 행) · MEDIUM 2 (family 추세 선이 값 축 밖 · 창에서 추세 선이 그림 영역 밖) · LOW 1 수리. 수리 검증 HIGH 0 — 실행자가 닫힘을 선언했고, 재현 있는 MEDIUM 2 (넓힌 창에서 계산 선이 다른 범주의 값 · 자리가 잘린 family base 의 추세 선이 scene 밖) 를 실패 테스트 뒤 수리했다. (6) 번들 (HC4) — Builder initial 1,738,807 B (기준선 +2,702). Live 7/7: breakdown §11 Phase 4.

> **Phase 5 닫힘 (2026-12-03, G5 — 패널 · Code 보기 · 프리셋 · 종결)** — (1) Design 패널 Series 구획의 「Layers」 컨트롤: 행마다 종류 · 값 필드 · 이름 · 색 · 축 · 아래 값 필드 · 계산과 그 종류가 받는 옵션 칸, 행 메뉴로 위 · 아래 · 삭제, 「Add layer」 는 8 개까지. 옵션 칸의 기준값은 레이어 종류로 푼다 (`ResolvedField.defaultOf` — 열린 base × 레이어 종류 × 옵션 키 전수에서 칸 값 = scene 값). (2) 프리셋 2 — Bar 「Bar + line」 · Radial Bar 「Radial HUD」, Library 의 Chart 카드에 표본 줄. (3) Code 보기 — `layers` 배열 literal 왕복 · 어휘 밖 키 거절 (HC5). (4) 필드 사용처 집계가 레이어의 `value` · `valueLow` 를 센다. (5) 보기 변경 뒤 없는 슬롯만 `""` 로 비우고 패널이 재지정을 안내한다 (breakdown §3.1). (6) 같이 고친 기존 결함 — 보기에 연결한 Chart 의 패널 열 선택지가 보기 결과가 아니라 컬렉션 필드였다 (패널의 record identity 로 노드를 찾았다 — ADR-312 F14 의 연결이 끊겨 있었다) · radial area 의 「Line Width」 기준값 3 → 2 (scene 과 같게). 번들 1,739,728 B (기준선 +3,623). 원복 RED 28 변이. 판독 1: HIGH 0 · MEDIUM 1 · LOW 5 (M1 · L1 · L5 fixed · L2 ~ L4 LOW deferred) → 수리 검증: HIGH 0 · LOW 1 (재현 있음 — fixed) → 종료 리뷰 (Codex): 재현 있는 3건 (숨김 때 행 상한 밖 행을 더함 · 범주 필드를 적지 않은 Chart 의 범주 레이어 `!item` 이 빔 · `!item` 이 행 상한 밖 행을 더함 — 그 수리가 lollipop 에서 거꾸로 어긋난 것까지, 열린 base 10 종의 「툴팁 값 = `!item` 값」 대조 테스트로 닫음 · 값 열이 상한 밖 행에만 있는 레이어의 항목 — 끝은 직교 레이어 조립이 모델과 같은 행 범위만 보게 한 것) 과 재현 테스트가 찾은 1건 (숨김 + 한 범주 1 만 행에서 scene 이 던짐) fixed. live 10/10 (`adr328-p5-live.mjs`). 상세 breakdown §11 Phase 5.

- **사용자 요청: `/create-adr` (2026-12-02)** 「레이어 ADR을 작성합니다.」 — 같은 날 대화에서 방향을 정한 원문:
  - 「https://reaviz.dev/docs/getting-started/custom-charts 우리차트도 가능한가」
  - 「reaviz 도 code로 커스터마이징 한것이라면 우리도 code 에디터에서 하면 되지않나?」
  - 「유사한 디자인이 핀터레스트에 많이 보았다 리서치후 제안한 1번 방식으로 가능한지 체크해줘」
  - 「327 완료후 create-adr 해야하나」 → 설계는 지금, 구현은 ADR-327 뒤.
- **사용자가 이미 정한 것 (2026-12-02)**:
  1. 방식 — 「1번」 = Chart 가 레이어 목록을 갖고 같은 좌표계에 겹친다. 조합마다 새 종류를 더하는 방식 (「2번」) 이 아니다.
  2. 문서 형식 — 새 ADR (`/create-adr`).
- 구현 착수 조건: ADR-327 Implemented (대상 통일 · 선택 key · 범례 identity 가 코드에 있어야 한다). 설계 리뷰 round 2 수리 반영. 사용자 결정 8은 Phase 3에서 확정한다.

> **설계 리뷰 round 1 (Codex, 2026-12-02 — [reviews/328.md](../reviews/328.md))**: 승인 보류 (HIGH 5 · MEDIUM 3). 8 건 모두 코드와 프로브 (`.agent/runs/adr328-codex-design-r1/probe.ts` — 로컬) 로 재현을 확인하고 같은 날 반영했다.
>
> - h1 시간 축 + 막대 레이어 → Decision 3 (연속 축은 위치 보존 · 막대는 폭만) · G2
> - h2 겹친 점의 hit → Decision 8 (덮은 표식끼리 그리기 순서) · G1 · G3
> - h3 같은 행 두 점의 선택 key → Decision 8 (표식 key · 행 key 와의 관계) · 사용자 결정 8 · G3
> - h4 범주 창 → Decision 7 (창 상태 · Slider 를 직교 host 가 같이 쓰고 scene 이 받는다) · G0 · G3
> - h5 필드 참조 → Decision 17 (`#id` 규약 · 사용처 집계) · G1 · G5
> - m1 둘째 값 축 자리 → Decision 4 · G2 · m2 base 만 빈 범주 → Decision 3 · G1 · m3 점 예산 → Decision 10 · G1
>
> 반영 상세는 breakdown §11에 기록했다.

> **설계 리뷰 round 2 수리 (2026-12-02)** — [리뷰 기록](../reviews/328.md)의 HIGH 2건과 MEDIUM 3건을 반영했다. Decision 3은 결측 범주와 시간축 막대 간격, Decision 8은 base 점 선택과 Table 연동, Decision 17은 범위 띠의 두 필드 참조를 다룬다. 재현 입력과 기대 출력은 breakdown §11에 있다.

## Context

### 도메인

- **D2 (Props)**: S2 · design-data · v3 에 Chart 가 없다. Chart 는 `CATALOG_D2_COMPOSITION_TYPES` (`packages/shared/src/catalog/document/d2Provenance.ts:41`) 에 있어 모든 prop 이 composition 확장이다. 새 prop 은 `layers` 하나다.
- **D3 (시각)**: 레이어의 표식은 scene 계산 하나가 내고 Canvas (Skia) 와 Preview · Publish (DOM) 가 같은 scene 을 그린다.
- **D1 (DOM · 접근성)**: 새 예외 항목 없음. 레이어 표식의 hover · 키보드 · 선택은 ADR-327 이 닫는 Chart D1 목록을 그대로 쓴다.

### 문제

Chart 하나는 종류 하나만 그린다. 대시보드 디자인에서 흔한 조합 — 막대 위에 선 (값 축 둘), 누적 막대 위 합계선, 한 원 위에 막대 · 면 · 점을 겹친 radial HUD (reaviz 「Custom Charts」 의 Radar 예제) — 을 만들 수 없다. reaviz 는 이것을 코드 (JSX 조립 · d3 scale · 콜백) 로 풀지만, 이 저장소의 문서는 prop 값만 저장하고 Code 보기는 닫힌 어휘만 받는다 (ADR-285).

### 코드 사실 (2026-12-02 실측, HEAD `2f8b1a068`)

이미 되는 것:

- **F1** Canvas 는 종류와 무관하게 `ChartScene` 을 그린다 (`chart_scene` — `packages/rendering/src/renderers/skiaPrimitives.ts:3029` · 등록 `:3555`).
- **F2** family 종류의 DOM 도 scene 을 그대로 그린다 (`packages/shared/src/components/chart/FamilySceneHost.tsx:119` → `renderChartScene` `svgDecorations.tsx:882`).
- **F3** 직교 4 종류 (bar · line · area · scatter) 의 표식 빌더는 scale 을 입력으로 받는다 — `buildBarMarks` (`packages/rendering/src/chart/marks/bar.ts:459`) · `buildAreaMarks` (`marks/area.ts:218`) · `buildLineMarks` (`marks/line.ts:228`) · `buildDotMarks` (`marks/dots.ts:68`) 가 `{grid, band, value, plot}` 을 읽는다.
- **F4** radial 세 종류 (radialColumn · radialArea · radialScatter) 는 좌표 계산을 같이 쓴다 — `radialFrame` (`families/category/radial.ts:115`) · `radialValueScale` (`:66`) · `radialDomain` (`:81`). 프로브 (같은 행 12 범주 · 400×400 · 범례 끔): 세 scene 의 `plot` 이 같고 축 mark 37 개 (고리 · 눈금 · 범주 이름) 가 완전히 같다.
- **F5** 한 scene 에 표식 종류를 섞은 선례가 있다 — pareto 는 막대 + 누적선 + 둘째 값 축 (`families/category/bars.ts:1264`, 둘째 scale `:1282`).
- **F6** 여러 Chart 를 나란히 두고 hover · 범위를 맞추는 수단은 이미 있다 (`syncId` — `chartSyncGroup` `brushKinds.ts`, `authoring.ts:5` 재수출, ADR-306 Phase 6).

비어 있는 것:

- **F7** 종류는 Chart 하나에 하나다 (`types.ts:324` `chartType: ChartType`). 직교 경로는 한 가지만 고른다 (`computeChartScene.ts:906-1042` — `cartesianType` 분기 + `assertNever`).
- **F8** family 는 scene 전체 (frame · 축 · 범례 · 대상) 를 한 함수가 낸다 (`families/types.ts:15-25` `buildScene`, 호출 `computeChartScene.ts:622`). 「좌표를 받아 표식만 내는」 단계가 없고 값 scale 은 scene 함수 안의 지역 값이다.
- **F9** radial 의 각도 배치가 둘이다 — 점 (`radialAngles` `radial.ts:212`) 과 칸 (`radialColumnAngles` `:644`). 프로브: 범주 M1 이 radialColumn 은 15° (칸 가운데), radialArea 는 0°. 그대로 겹치면 반 칸 어긋난다.
- **F10** 값 범위는 scene 마다 자기 값으로 정한다 (`radialAreaScene` `:340` · `radialColumnScene` `:833` 이 각자 `radialDomain`).
- **F11** 대상 id 가 종류 사이에 겹친다 — radialArea · radialColumn 둘 다 `cat-${k}` (`radial.ts:433` · `:852`).
- **F12** 직교 4 종류의 DOM 은 Recharts 컨테이너 하나다 (`RechartsChart.tsx:1794` 부근 `BarChart | LineChart | AreaChart` · `ScatterChart`). `ComposedChart` 는 import 하지 않는다 (`:110-130`).
- **F13** 패널의 옵션 칸 조건은 `chartType` 하나에 걸려 있다 — `Chart.binding.ts` 의 `visibleWhen` 161 곳, 종류 판정은 descriptor `options` 에서 파생한다 (`chartTypesReading` `authoring.ts:1172`). 항목 관리자의 `itemSchema` 는 평평한 칸 목록이라 (`packages/shared/src/catalog/types.ts:208`) 항목 값에 따른 조건을 받지 않는다. 목록 편집기의 선례는 전용 컨트롤이다 (`ChartSeriesControls.components.tsx` · `ChartReferenceLineControls.tsx` · `ChartAnnotationControls.tsx`).
- **F14** Code 보기에 Chart 전용 코드는 없다. 객체 · 배열 prop 은 literal 로 쓴다 (`packages/shared/src/codeView/generate.ts:247`).
- **F15** family 로 넘어가는 prop 은 전달 목록에 든 것뿐이다 (`CHART_FAMILY_PROP_KEYS` `authoring.ts:1196` — 역할 키 + descriptor `options`).
- **F16** 예산은 scene 마다 따로 센다 (`radial.ts:319-322` `pointBudget` · `categoryBudget`, `families/category/common.ts` `rowCap`).

리뷰 round 1 에서 더한 것 (2026-12-02 — 같은 HEAD):

- **F17** 시간 축은 line · area · scatter base 만 받는다 (`presentation.ts:775` — bar 는 설정 오류). 연속 축의 band 는 위치만 있고 폭이 0 이다 (`positionBand` `timeAxis.ts:139-151`) — 막대 폭을 주는 계산이 없다.
- **F18** scene 대상의 hit 판정 (두 host 공용 `hitChartTarget` — ADR-327 뒤 `chartTargets.tsx:99-201`) 은 채운 모양 (부채꼴 · rect · path) 안이면 뒤에 오는 점 검사를 건너뛴다 (`:182` · `:197`). 점의 `z` 는 점끼리만 비교한다.
- **F19** row 형태의 선택 key 는 행 key 하나다 (327 breakdown §3 · §4.1 — `selection.ts:116-140` · `:279-313`) — 한 행에서 표식 둘을 그리면 key 가 같다. 한 행이 표식 여럿이 되는 선례는 scatter 의 columns 형태 (`[행 key, 열 이름]`) 다.
- **F20** 범주 창 (시작 · 끝) 은 Recharts host 의 뷰 상태다 (`RechartsChart.tsx:683-696`, Slider `:2857-2864`). `computeChartScene` 은 ADR-327 Phase 2 뒤 창의 시작 · 끝을 `view` 입력으로 받는다 (`computeChartScene.ts:527-540` · `:644-650` — Phase 0 재대조 2026-12-03, 작성 때는 0 고정이었다). scene host 는 창을 넘기지 않고 Slider 를 그리지 않는다 (`FamilySceneHost.tsx` 의 `computeChartScene` 호출).
- **F21** 필드 참조는 `#id` (열 이름 변경에 안전) 또는 key 다 — 읽기 `readField` → `resolveFieldRef` (`series.ts:103`), 저장 규칙 `reconcileChartRoles` (`roles.ts:736-751`). 필드 사용처 집계는 역할 키만 본다 (`fieldUsage.ts:73-79` `CHART_ROLE_KEYS` — `roles.ts:166`).
- **F22** 값 축 복제 (`secondaryAxis`) 는 주축 반대편에 같은 눈금을 그린다 (`axes.ts:657-675`, 여백 `layout.ts:474-478`). radialScatter 는 base 값이 없는 행을 범주를 만들기 전에 뺀다 (`radial.ts:491-496`) 그리고 행마다 점을 그리며 점 예산을 읽지 않는다 (`:569` — 한 범주 6,000 행 = 점 6,000, `pointBudget` 5,000 `budget.ts:63`).

### 선행 결정과의 관계

| ADR                                                                                 | 관계                                                                                                                                                          |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [194](194-chart-component-headless-geometry.md)                                     | 「기하는 순수 함수 하나」 · 「새 data source 경로 0」 유지. 레이어는 그 함수의 입력이다.                                                                      |
| [210](210-chart-multi-field-series-presentation.md)                                 | 시리즈 (`valueFields` · `seriesConfig`) 는 base 의 것으로 그대로 둔다. 레이어의 색 토큰 이름은 `seriesConfig.colorToken` 과 같다.                             |
| [211](211-chart-display-budget-pixel-fit-window-decimation.md)                      | 범주 창 · 구간 평균은 묶음에 하나 (base 가 정한다). 레이어는 그 범주 집합에 값을 맞춘다.                                                                      |
| [306](306-chart-36-types-recharts-size-removal.md)                                  | family 계약 · scene host 를 쓴다. 「종류 하나 = 한 Chart」 를 「base 종류 하나 + 레이어」 로 넓힌다 (레이어가 없으면 같다).                                   |
| [312](312-chart-data-format-standard.md)                                            | 행 + 역할 그대로. 레이어는 같은 행에서 자기 값 필드를 읽는다.                                                                                                 |
| [327](327-chart-interaction-surface-selection-state.md)                             | **이 ADR 이 327 위에 선다**: 대상 모델 (Decision 2)과 숨김 identity (Decision 6)를 재사용하고, 327 선택 key (Decision 3)를 바탕으로 조합의 표식 key를 만든다. |
| [285](285-code-view-closed-vocabulary-round-trip.md)                                | 닫힌 어휘 유지. 레이어도 값만 있는 객체다 — 함수 · 임의 JSX 없음.                                                                                             |
| [201](201-large-file-upload-engine-component-server-contract.md) §initial 번들 상한 | Builder 1,740,000 (2026-12-02 재승인 — 작성 때 1,705,000) · Preview 327,000 B (만료 2026-12-25 — `adr201-bundle-gate.mjs:28-30`) 안.                          |

### 레퍼런스 (2026-12-02 조사 — 한계: Pinterest 는 로그인 벽이라 직접 보지 못했다. 빈도는 차트 라이브러리 공식 갤러리에 예제가 실려 있는지로 추정했다)

- **흔한 조합** (ECharts · amCharts · ApexCharts · AG Charts · Recharts · Highcharts · Tremor 갤러리): 막대 + 선 (값 축 둘) 이 가장 흔하고, 누적 막대 + 선, 면 + 선 + 점, 범위 띠 + 평균선, 산점 + 추세선이 뒤를 잇는다. radial HUD (한 원 위 막대 + 면 + 점) 는 드물다 — reaviz custom charts 와 AG 「Radar Line, Radar Area And Nightingale Combination」.
- **선언 모양 둘**: 시리즈마다 종류 지정 (ECharts · Highcharts · ApexCharts · AG Charts · Plotly, BI 도구 Looker Studio · Sheets · Metabase · Grafana) 과 명시적 레이어 · 표식 목록 (Vega-Lite `layer` · Observable Plot `marks` · Recharts children · reaviz, UI 로는 Tableau Marks 카드).
- **거의 공통인 규칙**: 범주 축은 항상 공유. 값 축은 기본 공유, 둘째 축은 선택 (BI 도구는 최대 둘). 직교와 극좌표는 한 묶음에 섞지 않는다 (ApexCharts 는 금지를 명시, AG Charts 는 「same axis type」). 누적은 막대 · 면에만.
- **reaviz Radar 예제**: 세 레이어가 scale 하나를 같이 쓰지 않고 레이어마다 자기 안쪽 · 바깥 반지름 띠를 쓴다.
- **React Spectrum Charts**: `Combo` 의 자식은 `Bar | Line` 뿐이다.

출처 주소는 breakdown §9.

### Hard constraints

- **HC1 무변경**: `layers` 가 비어 있으면 44 종류의 scene · DOM · Canvas 가 지금과 같다 (snapshot · parity 차이 0).
- **HC2 대칭**: 레이어가 있는 Chart 의 Canvas ↔ DOM 좌표 차이가 기존 parity 허용 범위 안.
- **HC3 프레임**: 범주 1,000 · 레이어 3 의 scene 계산 비용이 base 단독의 레이어 수 배 이내이고, 1× 에서 60Hz floor (16.7 ms p95) 안. 그리는 점 수는 행이 한 범주에 몰려도 (한 범주 6,000 행) `pointBudget` 안.
- **HC4 번들**: Builder · Preview initial 이 ADR-201 의 현재 상한 안. 레이어 조립 코드는 Chart 의 lazy chunk 에 둔다.
- **HC5 닫힌 어휘**: 레이어 객체의 키는 타입의 목록과 일치한다. 함수 · 임의 키를 받지 않는다 (validator + static test).
- **HC6 마이그레이션 코드 0** (개발 단계 사용자 결정). 저장 계약 변경은 contract 한 번 (지금 `LIBRARY_CONTRACT_VERSION = 90` — `document/types.ts:231`).

### Soft constraints

- 다른 세션이 ADR-327 을 구현 중이다 — 같은 파일 (`types.ts` · `computeChartScene.ts` · 두 DOM host · `Chart.binding.ts`) 을 고친다. 구현은 그 뒤.
- 사용자는 기능 단위로 생각한다 (「차트에 선을 하나 얹는다」). 좌표계 · scale 이라는 말을 패널에 내지 않는다.

## Alternatives Considered

### 대안 A: 조합마다 새 종류 (`chartType`) 를 더한다

- 설명: 「Bar + Line」 · 「Radar HUD」 같은 고정 조합을 family 종류로 넣는다 (pareto 와 같은 방식). 저장 모양 · 패널 구조는 그대로다.
- 위험: 기술(L) / 성능(L) / 유지보수(**H**) / 마이그레이션(L)
- 유지보수 HIGH 근거: 조합 하나마다 종류 유니온 (`types.ts:25-61`) · family 표 (`types.ts:91`) · descriptor (`authoring.ts:333`) · binding 의 종류 목록과 옵션 조건 (`Chart.binding.ts:215` 이하) · scene 표 (`families/category/index.ts` `SCENES`) · 표본 행을 같이 고친다. 조합의 수는 닫히지 않는다 (막대 + 선 + 면, 선 둘 + 막대 …) — 레퍼런스 갤러리의 조합만 15 가지가 넘는다.

### 대안 B: base 종류 + 레이어 목록 prop (채택)

- 설명: Chart 의 `chartType` 은 그대로 base (좌표계 · 범주 축 · 첫 표식) 이고, 새 prop `layers` 가 그 위에 겹칠 표식의 목록이다. 레이어 하나 = 종류 + 값 필드 하나 + 닫힌 옵션. 같은 묶음 (직교 또는 극좌표) 의 종류만 겹친다.
- 위험: 기술(M) / 성능(L) / 유지보수(M) / 마이그레이션(L)
- 기술 MEDIUM: family scene 을 「좌표 + 표식」 으로 나누고 (F8), 직교 4 종류의 DOM 경로를 정해야 한다 (F12). 유지보수 MEDIUM: 레이어 옵션 편집기가 패널 조건과 따로 놀 수 있다 (F13).

### 대안 C: 시리즈마다 종류 지정 (`seriesConfig[].type`)

- 설명: 값 필드 (시리즈) 마다 그리는 방식을 고른다 — BI 도구 다수의 모델. 기존 `seriesConfig` · 시리즈 패널을 넓힌다.
- 위험: 기술(M) / 성능(L) / 유지보수(M) / 마이그레이션(L)
- 한계: 같은 필드를 두 번 그릴 수 없다 (면 + 선 + 끝 점). 레이어별 값 (둘째 축 · 반지름 띠 · 선 굵기) 을 둘 자리가 없어 `seriesConfig` 항목이 결국 레이어 객체가 된다. `group` 모드의 시리즈는 데이터에서 나오므로 (`types.ts:203`) 문서에 없는 시리즈에 종류를 적어 둘 수 없다. family 종류 (radial 셋) 는 시리즈 격자를 지나지 않는다 (`computeChartScene.ts:415`).

### 대안 D: 레이어를 Chart 의 자식 노드로 (`Chart > ChartLayer`)

- 설명: 레이어를 catalog 노드로 둔다. Layers 패널에 행이 생기고 Design 패널이 노드마다 조건을 읽으며 Code 보기는 자식 요소를 낸다 (Recharts · React Spectrum Charts 의 children 모양).
- 위험: 기술(**H**) / 성능(M) / 유지보수(M) / 마이그레이션(M)
- 기술 HIGH 근거: Chart 는 자기 record 하나의 props 로 그린다 (`apps/builder/src/builder/catalogRuntime/ruleShapes.ts` 의 `chart_scene` 입력). 요소 없는 자식의 prop 을 owner 의 파생 값으로 올리는 길 — 파생 (`packages/shared/src/catalog/runtime/presence.ts`) · 증분 계획 (`packages/shared/src/catalog/runtime/compositionRoot.ts`) · Canvas 무효화 (`apps/builder/src/builder/catalogRuntime/canvasBinding.ts`) · 중첩 규칙 (`packages/shared/src/catalog/nesting/nestingRules.ts`) — 을 새로 내야 한다. Chart 의 다른 부품 (축 · 범례 · 기준선 · 주석 · 시리즈 설정) 은 모두 평탄 prop 이라 (ADR-194 · 210 · 217) 레이어만 노드가 된다. Canvas 에서 고를 상자도 없다.

### 대안 E: 자유 코드 (Code 보기에서 JSX · 콜백으로 조립 — reaviz 방식)

- 설명: Code 보기에 임의 JSX · d3 scale · 콜백을 받아 Preview 에서 실행한다.
- 위험: 기술(**H**) / 성능(M) / 유지보수(**H**) / 마이그레이션(**H**)
- 근거: Builder Canvas 는 React 를 실행하지 않고 scene 을 Skia 로 그린다 (`skiaPrimitives.ts:3029`) — 자유 코드 차트는 Canvas 에 나오지 않는다 (D3 대칭 불가). Code 보기는 어휘 밖 코드를 줄 단위로 거절한다 (ADR-285 — `packages/shared/src/codeView/vocabulary.ts` · `inverse/parse.ts`). 문서에는 함수를 저장할 자리가 없다 (`packages/shared/src/catalog/document/types.ts` 의 prop 값은 JSON).

### Risk Threshold Check

| 대안 | HIGH+                                | 판정                                                     |
| ---- | ------------------------------------ | -------------------------------------------------------- |
| A    | 유지보수 H                           | 조합 수가 닫히지 않는다 — 완화 수단 없음                 |
| B    | 없음                                 | 통과                                                     |
| C    | 없음                                 | 통과하나 범위가 부족 — B 의 「종류 + 값 필드」 가 덮는다 |
| D    | 기술 H                               | 편집 편의는 B 의 전용 컨트롤로 얻는다                    |
| E    | 기술 H · 유지보수 H · 마이그레이션 H | 기각                                                     |

HIGH 없는 대안이 있어 루프 추가 없음.

## Decision

**대안 B** 를 채택한다. 잔존 위험 (MEDIUM) 은 Phase 0 의 시제품 둘 · 묶음 표 fixture · 레이어 옵션 정본 하나로 관리한다.

1. **저장 모양.** Chart 노드의 평탄 prop `layers` (배열) 하나. 비어 있으면 지금과 같다 (HC1). `chartType` 이 base 다 — 좌표계 · 범주 축 · 첫 표식을 정하고 기존 옵션 · 패널 조건이 그대로 base 에 걸린다. 레이어 하나는 고정 id · 종류 · 값 필드 하나 · 닫힌 옵션이다 (모양은 breakdown §3). 값 필드는 역할 prop 과 같은 참조 규약으로 저장한다 (Decision 17).
2. **묶음 둘, 섞지 않는다.** 직교 묶음 (bar · line · area · scatter) 과 극좌표 묶음 (radialColumn · radialArea · radialScatter). base 와 레이어는 같은 묶음이어야 한다. 44 종류의 「base 가 될 수 있는가 · 받는 레이어 종류」 는 표 하나가 정본이다 (breakdown §4 — Phase 0 이 fixture 로 고정). 직교 family 종류 (lollipop · waterfall · candlestick 등 범주 × 값 축을 가진 것) 는 같은 장치로 Phase 4 에 연다.
3. **범주 축은 항상 같이 쓴다.** base가 만든 차원 슬롯에는 모든 값이 빈 범주도 그대로 둔다. base가 제외한 범주에 유효한 레이어 값이 있으면 원본 차원 순서에 병합한다. 이 격자에 정렬·창·구간 집계를 한 번 적용하고, 선·면은 각 시리즈의 결측과 `connectNulls` 설정을 따른다. 값이 빈 칸은 그 표식만 비운다. 직교의 등간격 범주 축: 묶음에 bar 가 하나라도 있으면 칸 배치 (선 · 면 · 점은 칸 가운데), 없으면 base 의 배치 그대로. 직교의 연속 축 (시간 — line · area base, F17): 표식의 중심은 연속 scale 의 위치 그대로다 — 날짜 간격을 등간격으로 바꾸지 않는다. 막대 레이어의 폭은 최종 시간축 domain과 가장 좁은 인접 시각 간격에서 계산하고, 양끝 막대가 잘리지 않게 scale 의 range 를 반 막대 폭씩 줄인다 (식은 breakdown §5). 극좌표: base 의 각도 배치 하나 — 칸 base 위의 점은 칸 가운데, 점 base 위의 막대는 범주 각도에 가운데를 맞춘다 (F9).
4. **값 축은 기본 공유.** 값 범위 = base 와 같은 축을 쓰는 레이어 값의 합집합. 직교는 레이어마다 둘째 값 축을 고를 수 있다 (하나). 자리는 실제 주축의 반대편이고 (`yPosition` — 가로 차트는 `xPosition` 을 읽는다), 그 변의 값 축 복제 (`secondaryAxis`) 는 둘째 값 축 레이어가 있으면 그리지 않는다 — 변마다 눈금 한 벌 (F22). 극좌표는 축 대신 반지름 띠 — 레이어가 자기 안쪽 · 바깥 반지름 (%) 과 자기 값 범위를 가질 수 있다 (reaviz 예제의 방식). 비우면 base 와 같은 띠 · 합집합 범위다.
5. **누적 · 기준선 · 주석은 base 의 것.** 레이어는 누적에 들지 않는다. 기준선 · 주석은 첫째 값 축 기준이다.
6. **scene 계산은 한 곳.** base 가 좌표 (plot · 범주 배치 · 값 scale · 반지름) 를 내고, 레이어마다 「좌표를 받아 표식 · 대상 · 범례 항목만 내는」 함수가 그 위에 쌓는다. 그리는 순서 = base → 배열 순서. 레이어의 실효 옵션은 base 옵션 위에 레이어 값을 덮은 것이라 기존 표식 빌더를 그대로 부른다 (F3 · F4).
7. **DOM.** 극좌표 묶음은 scene host 가 그대로 그린다 (F2 — 변경 없음). 레이어가 있는 직교 Chart 는 scene host 로 그린다 (Recharts 컨테이너가 아니다) — 대칭이 구성으로 보장되고 ADR-327 뒤에는 hover · 키보드 · 선택 모델이 같다. 레이어가 없는 직교 Chart 의 DOM 은 그대로 Recharts 다. 범주 창은 지금처럼 직교 host 의 뷰 상태다 — 창 상태와 Slider 를 두 직교 host 가 같이 쓰는 hook 으로 꺼내고, `computeChartScene` 이 창의 시작 · 끝을 입력으로 받는다 (Canvas 는 0 — F20). Phase 0 시제품이 no-go 면 Recharts `ComposedChart` 로 간다 (사용자 결정 2).
8. **대상 · 선택 · 숨김 (ADR-327 적용).** 327 의 구분 — hover · 키보드 대상과 그 안의 선택 부분 (327 breakdown §3.1) — 을 그대로 쓴다. base 대상 id는 유지한다. 레이어 조합에서 점을 개별 선택할 때의 선택 key는 아래 규칙을 쓴다.
   - **대상**: 범주를 덮는 레이어 (bar · line · area · radialColumn · radialArea) 는 새 대상을 만들지 않고 base 의 범주 대상에 선택 부분과 툴팁 줄을 더한다 (base 가 점 종류라 범주 대상이 없으면 레이어가 낸다). 점 레이어 (scatter · radialScatter) 는 점마다 대상이고 id 앞에 레이어 id 를 붙인다 (F11).
   - **hit**: 포인터가 실제로 덮은 표식 (점 · 선택 부분) 끼리 그리기 순서를 비교해 가장 위의 것이 맞는다. 덮은 표식이 없을 때만 범주 대상 (띠 · 부채꼴) 이 맞는다 — 채운 범주 모양 안이라고 점 검사를 건너뛰지 않는다 (F18). 레이어가 없는 44 종류의 hit 결과는 바뀌지 않는다 (HC1).
   - **선택 key (사용자 결정 8의 표식 단위안)**. 레이어 조합의 base 점 클릭은 `[327 표식 key, ["base"]]`, 점 레이어 클릭은 `[행 key, ["layer", id]]`의 JSON 문자열을 쓴다. base의 columns 점은 열까지 구분하는 기존 327 key를 첫 자리에 넣는다. 범주 레이어는 `[범주 값, ["layer", id]]`, base의 범주 표식은 기존 327 key를 쓴다. 레이어 없는 Chart에는 327 규칙을 적용한다.
   - **Table 연동**. 표식 key로는 해당 표식 하나를, Table에서 온 원본 행 key로는 그 행의 점들을 칠한다. 선택 변경 규칙의 `!item.keys.id`는 점의 원본 행에서 id를 읽는다. 그룹형 base 위의 점도 원본 필드를 규칙 편집기에서 고를 수 있다. G3에서 이 값으로 Table 보기를 거른다.
   - **숨김**: 레이어 하나 = 시리즈 하나, identity `["layer", 레이어 id]` — 범례 숨김 (327 Decision 6) 이 base 시리즈와 같은 규칙으로 동작한다.
9. **범례 · 툴팁 · 색.** 범례는 base 항목 뒤에 레이어 항목 (배열 순서, 이름은 `label` → 값 필드 이름). 툴팁은 가리킨 범주의 base 값 뒤에 레이어 값을 한 상자에. 레이어를 더할 때 다음 빈 팔레트 토큰을 값으로 적는다 — base 시리즈 수가 데이터로 바뀌어도 레이어 색이 바뀌지 않는다.
10. **예산.** 범주 수 (창 · 구간 평균) 는 base 가 한 번 정한다. 점 예산은 실제로 그리는 점 수로 센다 — 범주 표식은 범주 수, 점 표식 (행마다 점) 은 행 수다. 레이어가 있는 Chart 에서 합이 `pointBudget` 을 넘으면 점 표식을 표식별 몫까지 고른 간격으로 솎는다. 솎은 점은 합치지 않는다 — 남긴 점은 원본 행 하나이고 행 key 가 그대로다 (327 의 행 선택 유지). 레이어는 8 개까지 (팔레트 수) — 넘으면 진단.
11. **진단.** 잘못된 레이어는 그 레이어만 빼고 그리며 진단을 낸다 (기존 `ChartDiagnosticCode` 방식): 모양 · 묶음 다름 · base 가 레이어를 받지 않음 · 값 필드 없음 · id 중복 · 수 초과. 점을 솎았을 때는 레이어를 빼지 않고 그린 수 · 전체 수를 알린다.
12. **값 모양 확장 (Phase 4).** 범위 띠 = area 레이어의 아래 값 필드 (`valueLow`). 계산 선 = line 레이어의 `derive` (이동평균 · 선형 추세 — 그려진 범주 격자에서 계산해 창 · 구간 평균과 맞는다).
13. **패널.** Chart 속성의 Series 구획에 「Layers」 목록 — 전용 컨트롤 (`sectionExtras`), 행 = 종류 + 값 필드, 펼치면 그 종류의 옵션. 레이어 옵션 목록의 정본은 표 하나 (종류 → 읽는 옵션 키) 이고 scene 과 패널이 같이 읽는다. base 가 레이어를 받는 종류일 때만 보인다.
14. **Code 보기.** 닫힌 어휘. 배열 prop literal 로 쓰고 읽는다 (`layers={[{ … }]}` — 기준선 · 주석 · 시리즈 설정과 같은 모양, 사용자 결정 3).
15. **프리셋.** 조합의 편의는 종류가 아니라 프리셋으로 준다 — Bar 의 「Bar + Line」, Radial Bar 의 「Radial HUD」 (descriptor `presets` 의 patch 에 `layers`).
16. **그대로 두는 것.** 데이터 원천은 Chart 하나에 하나 (ADR-194). 여러 패널은 Chart 노드 여러 개 + `syncId` (F6), 차트 안 작은 차트는 노드를 겹쳐 놓는 기존 배치로 만든다. 중첩 도넛은 pie 의 링 분할 · sunburst 가 이미 그린다 (링마다 각도 scale 이 독립이라 레이어가 아니다).
17. **필드 참조.** 레이어의 `value` · `valueLow` 는 역할 prop 과 같은 규약 (ADR-312 — id 가 있는 필드는 `#id`, 표본 · 집계 열은 key) 으로 저장하고 같은 함수로 읽는다 (F21) — 컬렉션 열 이름을 바꿔도 레이어가 남는다. Chart 가 가리키는 필드의 목록은 함수 하나 (역할 + 레이어) 이고 필드 사용처 집계와 원천 변경 때의 맞추기가 그것을 읽는다. 원천 변경 시 두 참조를 독립 검사한다. 유효한 참조는 보존하고 없거나 숫자형이 아닌 참조만 빈 문자열로 저장한다. 해당 슬롯을 명시해 진단하고 패널에서 다시 지정한다. 지정했던 아래 필드가 비면 범위 띠는 재지정까지 생략한다.

기각 사유:

- **A**: 조합마다 종류 · 옵션 · 패널 조건 · 표본이 늘고 조합 수가 닫히지 않는다. 편의는 프리셋 (Decision 15) 이 준다.
- **C**: 같은 필드 두 번 · 레이어별 값 · `group` 모드 · family 종류를 덮지 못한다. 「종류 + 값 필드 하나」 인 레이어가 같은 흐름을 준다.
- **D**: 요소 없는 자식 노드의 파생 · 증분 경로가 새로 필요하고 Chart 의 다른 부품과 모양이 갈린다.
- **E**: Canvas 가 그리지 못하고 닫힌 어휘 결정 (ADR-285) 과 반대다.

> 구현 상세: [328-chart-layers-shared-coordinate-marks-breakdown.md](../design/328-chart-layers-shared-coordinate-marks-breakdown.md)

### 사용자 결정 (8건 — 그 Phase 에 닿을 때 묻는다)

| #   | 결정                                                                                                                       | 권장                                                                                                                                                                                   | Phase |
| --- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---: |
| 1   | 레이어의 데이터 원천 — Chart 의 행을 같이 읽는다 / 레이어마다 다른 collection 연결                                         | 같이 읽는다 — 범주 축 공유가 전제라 범주 값이 같은 행 집합이어야 한다. 원천이 다르면 범주 맞추기 (join) 가 Chart 안으로 들어온다                                                       |   0   |
| 2   | 레이어가 있는 직교 Chart 의 DOM — scene 그리기 (진입 animation 은 opacity 전환 하나) / Recharts `ComposedChart`            | scene 그리기 — Canvas 와 같은 scene 이라 어긋날 곳이 없다. 시제품 결과와 함께 판정                                                                                                     |   0   |
| 3   | Code 보기 모양 — 배열 prop / 자식 요소 (`<ChartLayer … />`)                                                                | 배열 prop — 레이어는 노드가 아니고 기준선 · 주석과 같은 모양이다. 자식 요소는 「노드가 아닌 자식」 이라는 새 어휘가 든다                                                               |   5   |
| 4   | 둘째 값 축의 수 — 하나 (좌 · 우) / 셋 이상                                                                                 | 하나 — BI 도구 공통. 축이 셋이면 어느 표식이 어느 축인지 읽기 어렵다                                                                                                                   |   2   |
| 5   | 계산 선 (이동평균 · 추세) 의 자리 — Chart 레이어의 `derive` / 데이터 층의 계산 열                                          | Chart 레이어 — 그려진 범주 격자 (창 · 구간 평균 뒤) 에서 계산해야 화면의 점과 맞는다                                                                                                   |   4   |
| 6   | 직교 family 의 base 범위 — 축 구조가 범주 × 값으로 확인된 종류 전부 / 캔들 · lollipop · waterfall 만                       | 확인된 종류 전부 — 표 (breakdown §4) 가 종류마다 이유를 적는다                                                                                                                         |   4   |
| 7   | live 확인 범위 — 조합 전부 / 묶음마다 대표 + fixture                                                                       | 대표 — 막대 + 선 (둘째 축) · 누적 막대 + 선 · radial HUD · Table 연동 선택. 조합 표는 fixture 가 고정한다                                                                              |   5   |
| 8   | 레이어 점의 선택 단위 — 표식 하나 (같은 행의 두 점을 따로 고른다) / 행 (같은 행의 점이 같이 선택되고 key 가 행 key 그대로) | 표식 하나 — 327 의 「행 × 값 열」 과 같은 모양이고 Table 에서 고른 행은 어느 쪽이든 차트에 칠해진다. 행 단위면 변수 공유만으로 차트 → 표가 이어지지만 한 점만 고른 상태를 적을 수 없다 |   3   |

## Risks

| ID  | 위험                                                                                                                                     | 심각도 | 대응                                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------- | :----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R1  | 값 범위 합치기가 base 의 눈금 · 예산 · 창 계산 순서 (`resolveChartModel`) 에 닿아 레이어 없는 그림이 바뀐다                              |  MED   | 레이어 값 범위는 모델의 추가 입력 — 비면 같은 경로. HC1 snapshot G1 · G2                                                                                                       |
| R2  | family scene 을 「좌표 + 표식」 으로 나누는 변경이 radial 세 종류의 기존 출력을 바꾼다                                                   |  MED   | 나눈 뒤 scene 이 바이트 동일 (원복 RED) — 기존 `reavizD4` · `reavizD6` 테스트 + snapshot. G1                                                                                   |
| R3  | 직교 Chart 를 scene host 로 그리면 Recharts 가 주던 hover 표현 · 진입 animation · 접근성 표면이 달라진다                                 |  MED   | Phase 0 시제품이 차이 목록을 낸다 · ADR-327 의 대상 통일 뒤 착수 · 레이어 없는 Chart 는 Recharts 그대로. G0 · G3                                                               |
| R4  | 레이어 옵션 편집기가 scene 이 읽는 옵션과 달라 「패널에만 있는 칸」 이 생긴다 (2026-11-16 사고와 같은 형태)                              |  MED   | 옵션 목록 정본 하나 · 값을 바꿔 그림이 달라지는지 전수 검사 (`chartVisibleWhen.test.ts` 방식). G5                                                                              |
| R5  | ADR-327 의 선택 key · 숨김 identity 와 레이어 identity 가 어긋나 선택이 다른 표식을 가리킨다                                             |  MED   | 착수 조건 = 327 Implemented · 327 의 단위 표 fixture 에 레이어 행 추가. G3                                                                                                     |
| R6  | 둘째 값 축이 눈금 · 값 이름표 · 기준선의 기준을 흐린다                                                                                   |  LOW   | 기준선 · 주석은 첫째 축 고정 (Decision 5) · 둘째 축은 하나 (사용자 결정 4)                                                                                                     |
| R7  | 레이어 조립 코드가 첫 화면 번들에 든다                                                                                                   |  LOW   | lazy chunk · Phase 0 기준선 · HC4. G5                                                                                                                                          |
| R8  | 다른 세션의 ADR-327 구현과 같은 파일 충돌                                                                                                |  LOW   | 착수 조건 — 327 Implemented 뒤                                                                                                                                                 |
| R9  | base 값이 빈 행의 범주가 만들어지지 않아 레이어 값만 있는 범주가 사라진다 (radialScatter 는 base 값 없는 행을 먼저 뺀다 — F22)           |  MED   | base 슬롯·결측을 보존하고 레이어 전용 범주를 병합한다 (Decision 3). G1 · G2                                                                                                    |
| R10 | hit 규칙을 「덮은 표식 우선」 으로 바꾸면 레이어 없는 종류의 hover 가 달라진다 (hit 함수는 scene host 로 그리는 종류 전부가 쓴다 — F18)  |  MED   | 44 종류 표본 scene 을 격자로 훑어 변경 전 결과와 대조 (차이 0) — 다르면 새 규칙을 레이어가 있는 scene 에만 건다. G1                                                            |
| R11 | 창 상태를 hook 으로 꺼내는 변경이 Recharts host 의 창 · Slider 동작을 바꾸거나, scene host 가 창을 받지 못해 뒤 범주로 가지 못한다 (F20) |  MED   | 기존 창 browser 테스트 (`adr211Window.browser.test.tsx`) 무변경 통과 · Preview · Publish 에서 Slider 를 끝까지 옮겨 base 와 레이어가 마지막 범주를 같이 그리는지 live. G0 · G3 |
| R12 | 레이어 표식 key 의 두 규칙 (읽기는 행 key 도 맞춤 · 쓰기는 표식 key) 이 「차트의 점을 눌러도 표가 따라오지 않는다」 로 읽힌다            |  MED   | 사용자 결정 8 · 패널 안내 (레이어 점 선택을 표로 잇는 방법) · 두 점 번갈아 고르기 + Table 행 고르기 fixture. G3                                                                |
| R13 | 레이어의 필드 참조가 역할 prop 과 다른 길로 읽혀 열 이름 변경 · 원천 변경 · 필드 삭제에서 레이어만 끊긴다 (F21)                          |  MED   | 참조 목록 함수 하나 (Decision 17) · 이름 변경 → 다시 열기 · 사용처 집계 · 원천 변경 테스트. G1 · G5                                                                            |

잔존 HIGH 위험 없음.

## Gates

잔존 HIGH 위험 없음. Phase 종결 조건은 아래 표로 둔다 (집행 = 로컬 테스트 · pre-push). 측정 조건 (대상 출처 · 불리한 경우 · 대조군 · oracle) 은 breakdown §8 이 정한다.

| Gate | 시점    | 통과 조건                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 실패 시 대안                                        |
| ---- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| G0   | Phase 0 | F1 ~ F22 재대조 · 44 종류 묶음 표 fixture · 극좌표 프로브를 저장소 테스트로 · 직교 scene host 시제품 (레이어 없는 bar 를 두 host 로 그린 차이 목록 — 범주 120 개에서 창을 옮긴 상태 포함) go · 번들 기준선 · 사용자 결정 1 · 2                                                                                                                                                                                                                                            | no-go 면 Decision 7 을 `ComposedChart` 로           |
| G1   | Phase 1 | HC1 (44 종류 snapshot 차이 0 · radial 세 종류 scene 바이트 동일 — 원복 RED · hit 결과 격자 대조 차이 0) · 극좌표 조합 scene 의 각도 · 반지름이 식으로 직접 계산한 값과 같다 · 부채꼴 위에 겹친 점의 중심에서 점이 맞는다 · base 값만 빈 범주에 레이어 표식이 그려진다 · 한 범주 6,000 행에서 그린 점 수 ≤ 예산이고 남긴 점의 행 key 가 원본과 같다 · 필드 참조 (열 이름을 바꾼 뒤 같은 값) · 대상 id · 범례 · 진단 · Canvas = DOM parity (HC2)                            | 각도 배치를 base 것으로만 (가운데 맞춤 옵션 없이)   |
| G2   | Phase 2 | 직교 scene — 값 범위 합집합 · 칸 배치 규칙 · 시간 축 + 막대 레이어 (1·2·10일 중심 간격비 1∶8, 00:55·05:05의 확장 domain에서 가장 좁은 중심 간격의 10%가 빈틈) · 둘째 값 축 (주축 좌 · 우 · 가로 방향 · 복제 축을 켠 상태 — 변마다 눈금 한 벌과 여백) · 누적 base + 선 · 불리한 경우 (범주 창 이동 — scene 에 넘긴 시작 · 끝 그대로 · 구간 평균 · 가로 방향 · 음수 · 레이어 전용 범주 · 모두 빈 C에서 선이 A–B와 D–E로 끊김 · `group` 모드에서 시리즈 수 변화) · HC1 · HC3 | 둘째 축을 뒤 Phase 로                               |
| G3   | Phase 3 | 직교 DOM — parity (HC2) · hover · 키보드 · 선택 (327 모델) live · Preview · Publish 에서 Slider 를 끝까지 옮기면 base 와 레이어가 마지막 범주를 같이 그린다 · base 점·L1 점·Table 행의 선택 값을 다시 읽어 각각 base만·L1만·둘 다 칠함(표식 단위안). 막대 + 점의 규칙 편집기에서 `!item.keys.id`를 골라 Table 보기에 r7만 남김 · 레이어 없는 직교 Chart 의 DOM 무변경 (기존 창 browser 테스트 포함) · 선택 key 가 레이어 표식을 가리킨다 (R5)                             | `ComposedChart` 경로                                |
| G4   | Phase 4 | 범위 띠 · 계산 선 (이동평균 · 추세 값이 식으로 계산한 값과 같다) · 직교 family base (표의 종류마다 scene 바이트 동일 + 조합 parity)                                                                                                                                                                                                                                                                                                                                       | 종류별로 닫는다 (안 되는 종류는 표에 이유를 적는다) |
| G5   | Phase 5 | 패널 (레이어 옵션 전수 — 값을 바꾸면 그림이 달라진다) · Code 보기 왕복 (문서 → 코드 → 문서 같음 · 어휘 밖 키 거절) · 프리셋 2 · HC4 번들 · HC5 static · live (사용자 결정 7 의 범위) · Undo · 새로고침 · 레이어만 가리키는 필드를 사용처 집계가 센다 · 보기 변경 뒤 `value`·`valueLow` 각각의 저장값, 진단 슬롯, 재열기와 재지정 결과가 §3.1과 같다                                                                                                                       | —                                                   |

### Live Exercise

Phase 별 live 는 Status 의 Phase 블록과 breakdown §11 에 있다 — 모두 2026-12-03 · 실행자 Playwright headless Chrome (dev `localhost:5173` · 새 프로젝트 → Publish) 이고 사용자 confirm 이 아니다.

- **Phase 1 극좌표** (`apps/builder/scripts/adr328-p1-live.mjs` 6/6): radial 세 종류가 서로의 레이어로 Canvas · Publish 에 그려진다 · 다시 열기 · 레이어 점 hover = 그 점 · 범례 토글.
- **Phase 2 직교 scene** (`adr328-p2-live.mjs` 3/3): bar + line + 둘째 축 선 + 점 · line + bar · 시간 축 area + bar 가 Canvas 에 그려지고 다시 열어도 그대로.
- **Phase 3 직교 DOM · 상호작용** (`adr328-p3-live.mjs` 8/8): Publish 에서 scene host 가 그린다 (Recharts 요소 0) · 레이어 점 선택 → Table 두 개가 그 행 · base 막대 선택 → 그 범주 · Slider 를 끝까지 옮겨도 막대와 선의 끝이 같다 · Table 행 선택 → 그 점이 제 색.
- **Phase 4 값 모양 · family · radar** (`adr328-p4-live.mjs` 7/7): 범위 띠 · 추세 · 이동 평균 · lollipop · waterfall · box · candlestick + 선 (점) · radar + 면 + 점 — Canvas · Publish · 다시 열기 · 레이어 점 hover · 선택.
- **Phase 5 패널 · 프리셋 · 종결** (`adr328-p5-live.mjs` 10/10): 패널 「Add layer」 → 문서 · Canvas · 값 필드 · 계산 편집 · Undo 3 / Redo 3 · 다시 열기 · 프리셋 「Bar + line」 / 「Default」 · 표본 행 변경 뒤 재지정 · 보기 재연결 뒤 빈 슬롯 → 패널 안내 → 재지정으로 띠 복구 (§3.1) · Publish 의 막대 + 선 + 범례 · Library 카드의 프리셋 표본 둘 · 자기 page error 0.

확인하지 못한 것: 레이어 옵션 전수의 화면 확인 (전수는 unit 의 scene 비교, live 는 종류 · 값 필드 · 계산 · 프리셋만 눌렀다) · WebKit (Chrome 만) · 사용자 Chrome 의 CPU throttle 4x 조건 · Library page 를 여는 동안의 page error 는 HEAD 의 Gantt 팔레트 `schedulePreset` 오류 (ADR-323 쪽) 가 있어 자기 오류와 갈라 셌다.

## Consequences

### Positive

- 흔한 조합 (막대 + 선 · 누적 막대 + 선 · 면 + 선 + 점 · radial HUD) 을 종류를 늘리지 않고 만든다.
- family scene 이 「좌표 + 표식」 으로 나뉘어 새 조합이 표식 함수의 재사용이 된다.
- Table에서 고른 행은 그 행의 base 점과 레이어 점에 함께 표시된다. 점의 원본 행으로 Table 보기도 거를 수 있다.
- Canvas 와 DOM 이 같은 scene 을 그려 조합마다 parity 작업이 생기지 않는다.

### Negative

- 레이어가 있는 직교 Chart 는 Recharts 의 진입 animation 을 잃는다 (opacity 전환 하나).
- Chart 속성에 목록 편집기가 하나 더 생긴다 (시리즈 · 기준선 · 주석 · 레이어).
- 패널 옵션 조건의 정본이 둘이 된다 — base 는 binding 의 `visibleWhen`, 레이어는 레이어 옵션 표. 둘 다 descriptor `options` 에서 파생해 갈리지 않게 한다 (R4).
- 레이어마다 다른 데이터 원천 · 좌표계가 다른 종류의 겹치기는 이 모델로 만들지 않는다 (Decision 16 의 다른 수단).
- 표식 단위안에서 Chart 점 선택을 Table 보기로 전달하려면 선택 변경 규칙에서 원본 행의 key 열을 연결한다 (예: `!item.keys.id`, 사용자 결정 8).
- 창 상태 hook · hit 규칙 · 필드 참조 목록이 레이어 없는 Chart 와 같이 쓰는 코드가 된다 — HC1 대조 범위가 넓어진다 (R10 · R11 · R13).
