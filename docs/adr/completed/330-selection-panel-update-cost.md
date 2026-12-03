# ADR-330: 요소 선택 1회의 패널 갱신 비용 — Design 패널 구획 유지 · Layers 갱신 횟수 축소

## Status

Implemented — 2026-12-03 (사용자 `/execute-adr 330` — Phase 0 ~ 3 · G0 ~ G3. Design 구획 (Phase 1) 과 Layers 패널 몫 (Phase 2) 은 사용자 결정으로 측정 기록, 액션 바 버튼 유지만 들어갔다. 사용자 결정 1 (Layers 자체 트리) 은 조건 미달 — RAC 몫 28.3% < 절반). (Proposed 2026-12-03 → 사용자 `/execute-adr 330` + [reviews/330.md](../reviews/330.md) round 3 미해결 0 · CRITICAL/HIGH 전부 반영). Phase 0 (G0) 끝 · Phase 1 은 Design 부분 측정 기록으로 닫힘 (사용자 결정 2026-12-03) · Phase 2 는 액션 바만 구현하고 닫힘 (사용자 결정 2026-12-03 — Layers 는 측정 기록), Phase 3 (종결) 다음.

- 사용자 요청: `/create-adr` (2026-12-03). 방향을 정한 원문: 「make this 100x faster」 → 대상 선택 「둘 다」 (개발 루프 · 빌더 선택) → 다음 단계 목록 중 「1번 시작」 (요소 선택) → 결과 보고 (「배 단위는 Design 패널 유지와 Layers 트리 교체가 있어야 하고, 둘 다 ADR 크기」) 뒤 `/create-adr`.
- 사용자가 이미 정한 것: 대상은 **요소 선택 1회의 비용** 이다 · 측정이 먼저이고 전후 숫자로 말한다 · 동작은 바꾸지 않는다 (2026-12-03 작업 지시).
- 한 ADR 로 묶은 이유: Design 패널과 Layers 는 같은 입력 (선택 1회) 의 같은 측정 (commit probe · 선택 구간 카운트) 으로 판정한다. 이 묶음은 모델의 읽기다 — 사용자가 둘로 가르기를 원하면 결정 지점 1번으로 다시 정한다.
- 선행 결정과의 관계: [ADR-155](155-hidden-panel-selection-fanout-gating.md) (숨은 패널 차단) · [ADR-203](203-selection-fanout-layer-tree-virtualized-rows.md) (Layers 창 렌더 — 자체 트리 대안 B 를 D1 사유로 기각) · [ADR-252](252-design-panel-merge.md) (Design 패널 통합) · [ADR-265](265-document-layer-edit-select-cost.md) (문서 층 비용 — 사용자 결정 2 「남은 비용이 패널 React 커밋이면 측정 기록으로 둔다」) · [ADR-246](246-deterministic-count-ratchet-and-begin-frame-harness.md) (결정적 카운트 ratchet). 이 ADR 은 265 가 「다음 자리」 로 남긴 패널 React 커밋을 다룬다.
- 리뷰 · 착수는 사용자 요청 때 (`/review-adr 330` → `/execute-adr 330`).

> **리뷰 round 1 반영 (2026-12-03, reviewer codex — [reviews/330.md](../reviews/330.md))** — 승인 보류, HIGH 2 · MEDIUM 4. 여섯 건 모두 코드로 확인해 본문에 반영했다. (1) 액션 바: 버튼을 유지하면 실행 대상이 앞 요소로 남는다 — 지금은 선택마다 모델을 새로 만든다 (`CatalogActionBar.tsx:50`). R6 · G2 에 「실행 대상 = 최신 선택」 과 복제 · undo 확인. (2) ratchet 이 개선을 세지 못한다 — V8 총호출은 판정 제외 키이고 (`perf-ratchet-gate.mjs:57`) `multi-select-edit` 은 등록된 실행이 없다. R7 · G0 에 등급 A 패널 카운터 · 다중 선택 실행 등록 · 원복 RED. (3) G0 의 20% 기준을 구획별 판정으로 (사용자 결정 2). (4) 기준선 선택열은 선택 30 회 (Frame 24 · Text 6 — 타입 전환 포함) + 해제 1 회다 — 같은 타입 전환만 가른다. (5) ADR-203 의 Layers 검증 명령은 지금 없다 (`vitest.navigator.config.ts` 없음) — G2 가 절차를 새로 적는다. (6) 번들 상한 1,745,000 B.
>
> **리뷰 round 2 (수리 검증) 반영 (2026-12-03, reviewer codex — [reviews/330.md](../reviews/330.md))** — 승인 보류, HIGH 1 · MEDIUM 1. round 1 의 MEDIUM 4 는 해소 확인. (1) 게이트가 패널 카운터 없이도 통과한다 — 판정기는 결과에 없는 키를 0 으로 읽고 (`perf-ratchet-gate.mjs` `judge` 의 `actual[key] ?? 0`), 등록 인자에는 `--serve-dist` 가 실리지 않으며 (`harnessArgsFrom`) pre-push 는 Vite 개발 서버로 잰다 (`perf-ratchet-run.mjs` `acquireServer`). R7 · G0 에 「필수 키 — 없으면 차단 (0 과 구별)」 과 「ratchet 값은 게이트가 재는 서버 (개발 서버) 에서 센 값, production 값은 별도 기록」 을 넣었다. (2) G2 의 액션 바 입력을 셋으로 갈랐다 — 단일 P → Q 의 액션 바 Duplicate · Q 의 ⋯ 메뉴 Delete · 다중 {P, Q} → {Q, R} 의 액션 바 Group.
>
> **리뷰 round 3 (재검증) — 설계 승인 가능 (2026-12-03, reviewer codex — [reviews/330.md](../reviews/330.md))** — 새 지적 0, 미해결 0. 전제 확정. 구현은 사용자의 `/execute-adr 330` 뒤.

> **Phase 0 (G0) 끝 (2026-12-03)** — 상세는 [breakdown §5](../design/330-selection-panel-update-cost-breakdown.md#5-기록). (a) 구획 조사표: Property 본문 (`CatalogPropertiesPanel.components.tsx`) 의 대상 id key 요소 25 중 「유지 — 상태 없음」 18 · 「유지 — 초기화 필요」 5 (Slot 2 · Accessibility · 항목 추가 2) · 「id key 유지」 2 (State · 목록 필터). 페이지 구획 (페이지 key) · `CatalogFields` (type key) 는 그대로. Style 탭 · 헤더 액션은 id key 없음. (b) 패널 카운터 3 (`panelSectionMounts` · `layersPanelRenders` · `actionBarRenders` — `catalogRuntime/panelCounters.ts`) 이 개발 서버 2 회 같은 값 → 등급 A. (c) `multi-select-edit` 를 run `60:many-pages22` 로 등록. (e) 판정기 필수 키 (`grades.required` — 없으면 「측정 누락」 차단) · 실보고 자가 확인 5 (그대로 통과 · 카운터 +1 차단 · 키 제거 차단 · 문서 층 채널 없음 차단 · 실측 0 통과). 등록하려니 main 의 ratchet 이 낡아 있었다 (recorder 해시 불일치로 측정 전에 멈춤 · HEAD 코드가 등급 A 37 키를 이미 넘음 — 이 ADR 의 변경을 뺀 HEAD 로 같은 결과) → 사용자 결정 카드 「지금 main 으로 다시 잡기」 (2026-12-03) 로 13 run 을 다시 잡고 오른 A 189 키를 `rebaselines[0]` 에 남겼다. (d) production 빌드 값 (22 페이지): 같은 타입 Section mount 64 · 다른 타입 165 · 해제 포함 90 · Style 탭 4 · 다중 선택 10, 5k 노드 (34 페이지) 도 같은 카운트. (f) Design 시제품 (상태 없는 구획 18 의 key 에서 id 를 뺌, 개발 서버): 같은 타입 64 → 35 (−45%) · 다른 타입 165 → 136 (−18%) → Design 은 go (G1 기준은 같은 타입 전환). Layers · 액션 바 시제품은 Phase 2 시작 때.

> **Phase 1 (G1) — Design 구획 유지: 구현 · 측정 뒤 올리지 않음 (2026-12-03)** — 상세 [breakdown §5.2](../design/330-selection-panel-update-cost-breakdown.md). 구획 key 를 자리 · type 으로 바꾸고 로컬 상태는 대상이 바뀌면 처음 값으로 (`useTargetState` — render 중 비교) 두었다. 테스트 8 (원복 RED 확인) 통과. 사용자 결정 3 = 「같은 타입이면 접힘 유지」. 측정 (production, 22 페이지): Section mount 같은 타입 64 → 35 · 기본 71 → 44 인데 V8 호출은 6,060,257 → 6,055,787 · 5,714,971 → 5,706,279 (노이즈 폭 안). 개발 서버 select-spread 는 React 렌더 +약 5% 로 판정기가 등급 A 27 키를 막았다 — 유지된 구획이 새 요소의 값으로 다시 그려져 mount 가 다시 그림으로 바뀌었을 뿐이다. 사용자 결정 카드 「올리지 않고 기록만」: 코드는 되돌렸다. Phase 2 의 Layers · 액션 바 시제품은 패널 카운터와 함께 V8 호출 총합 · `reactRenderMeasures` 로 판정한다. 조사 보강: 「상태 없음」 이던 Component · Layout body 에 자식 로컬 상태가 있었다 (정정 분류는 breakdown §5.2).

> **Phase 2 (G2) — 액션 바만 구현, Layers 는 측정 기록 (2026-12-03)** — 상세 [breakdown §5.3](../design/330-selection-panel-update-cost-breakdown.md). 상한 시제품 (개발 서버, 22 페이지, 선택 30 회 + 해제 1 회, 2 회): Layers 는 선택 표시를 무시한 불가능한 상한이 React 렌더 −4.5% · V8 −2.3% 라 실제 몫이 거의 0, 액션 바는 −8.8% · −1.4%. 사용자 결정 카드 (2026-12-03, 질문 뒤 「효과가 적어도 쌓이게되면 크다」) = 액션 바만 진행. 구현: 버튼 구성이 같으면 앞 모델 (같은 item 객체) 을 그대로 두어 memo 된 버튼이 다시 그려지지 않고 (`stableActionBarModel` — `catalogRuntime/actionBar.ts`), 유지된 버튼은 누르는 순간의 선택으로 바 항목을 다시 만들어 같은 자리의 항목을 실행한다 (R6). 정렬 popover 도 memo. 테스트 6 (단위 3 + 렌더 3 — 그린 명령을 그대로 쓰게 되돌리면 3 RED) · live `adr330-action-bar-live.mjs` 7/7 (G2 입력 셋 + undo 1 회). 측정 (개발 서버, 같은 조건 2 회): React 렌더 9,718 · 9,783 → 8,979 · 8,962 (−8.2%), V8 호출 10,808,679 · 10,861,664 → 10,966,343 · 10,829,991 (노이즈 폭). 액션 바 카운터 (`actionBarRenders` — 바 자체의 commit) 는 31 그대로 — 줄어든 것은 버튼 쪽이라 React 렌더 (등급 B) 로 잰다. ratchet: 선택 부류 7 개의 `reactRenderMeasures` 상한을 낮췄다 (변경 전 코드는 경고 — B 는 차단하지 않는다). 전체 게이트 3 회 판정 「측정 불가」 — 남은 A 초과는 선택이 없는 zoom run 과 DOM attribute 수로, 같은 코드에서 run 마다 값이 달랐다. 게이트 첫 판에서 이 변경이 만든 결정적 증가 둘 (render 중 setState 로 선택마다 key 읽기 +1 · 알림마다 모델을 만들어 다중 선택 편집의 메뉴 시험 실행 40 → 48) 을 찾아 고쳤다.

> **Phase 3 (G3) — 종결 (2026-12-03)** — 상세 [breakdown §5.4](../design/330-selection-panel-update-cost-breakdown.md). production 하니스 빌드 전 (`87f6dc5` 의 액션 바 파일) · 후 (`f952b74`), 22 · 34 페이지 전환 8 종: Section mount · Layers · 액션 바 카운터 모두 같은 값 (G0 (d) 목록 어디서도 높지 않음), V8 호출은 6 종에서 −0.1 ~ −1.4% · 해제 교대만 +0.3% (1 회씩 — 노이즈 폭과 같은 크기). wall-clock (4× CPU, 교대 3 쌍 중앙값): 선택 구간 3,168 → 3,302 ms · long task 2,747 → 2,561 ms · gap p50 232 → 122 ms — 방향이 갈려 「체감 미확인」. 번들: Builder initial gzip 1,742,179 B ≤ 상한 1,745,000 (하니스 빌드 쌍 Δ +453 B). 전체 ratchet 게이트 (Phase 2 에서 3 회) 「측정 불가」 통과 — 남은 A 초과는 선택 없는 zoom run 과 DOM attribute 수. R4 (새 구획의 초기화 규칙) 는 정적 테스트를 둘 대상이 없다 — Design 구획 key 를 바꾸지 않았다. live: `adr330-action-bar-live.mjs` 7/7 (최종 코드). 사용자 결정 1 은 조건 (Layers 의 RAC 몫이 선택 1회 비용의 절반 초과) 미달 — 묻지 않고 기록.

## Context

### 도메인

**빌더 chrome (Design 패널 · Navigator Layers).** 사용자 컴포넌트의 D1 · D2 · D3 는 바꾸지 않는다. Layers 는 RAC `Tree` 위에 있다 — 빌더 chrome 은 「RAC 컴포넌트가 렌더 비용을 키우는 곳에서 ARIA 를 직접 적을 수 있다」 (ssot-hierarchy §1 빌더 chrome 예외, 사용자 결정 2026-11-10). ADR-203 이 자체 트리를 기각한 때 (2026-09) 에는 이 예외가 없었다.

### 실측 (2026-12-03, HEAD `341bc78`)

조건: production 빌드 (`pnpm perf:build-dist`) · 합성 fixture `many-pages` 22 페이지 (요소 25 · 노드 3,317 — **규모 전용**, 분포 지표로 쓰지 않는다) · `perf-baseline.mjs --lane frame --fixed-inputs --classes select` · 클라우드 4 core 컨테이너 · headless Chromium. Design 은 Property 탭, Navigator 는 Layers 가 보이는 상태. commit probe 는 `PERF_INIT_SCRIPT` 로 넣은 fiber 순회 (다시 그린 컴포넌트 = `PerformedWork` flag, bailout 한 subtree 는 건너뜀 — 이름은 축소하지 않은 빌드에서 읽음).

| 항목                                          | 값                                                                                          |
| --------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 선택 구간 (선택 30회 + 해제 1회) React commit | 111                                                                                         |
| 다시 그린 컴포넌트                            | 18,554 (선택 1회 ≈ 600) · 그중 새로 mount 4,326                                             |
| Design 패널 (`DesignPanelView`)               | 5,652 (30.5%) · mount 2,097 — commit 31 (선택마다 1)                                        |
| Layers — 패널 (`CatalogLayersSection`)        | 5,256 (28.3%) · commit 31                                                                   |
| Layers — RAC 가상 목록 (`CollectionRoot`)     | 3,042 (16.4%) · mount 1,645 — commit 48                                                     |
| Layers — RAC collection 재구성                | 2,199 (11.9%) — commit 20                                                                   |
| Canvas 액션 바 (`CatalogActionBar`)           | 1,656 (8.9%) — commit 29                                                                    |
| V8 호출 (같은 구간, `--call-counts`)          | 5,723,308                                                                                   |
| 프레임 (참고 — 방향만)                        | CPU 1× 에서 60 fps 유지. 4× 감속에서 선택 구간 RAF 간격 p95 50 ~ 90 ms (컨테이너 노이즈 큼) |

probe 값은 두 번 재면 0.5% 안에서 흔들린다 (commit 111 · 112) — **지금은 ratchet 등급이 아니다.**

### 비용이 생기는 자리 (코드)

- **Design 패널 — 구획이 선택마다 다시 mount 된다.** Property 본문의 구획이 요소 id 로 key 가 잡혀 있다: `component:` · `properties:` · `layout-body:` · `state:` · `follow:` · `slot:` (`CatalogPropertiesPanel.components.tsx:200 ~ :270`) 와 `origin:` · `cards:` · `roles:` · `items:` · `search:` · `show-when:` · `accessibility:` · Table 스위치들 (`:616 ~ :777`). 필드 본문만 type 으로 잡혀 있다 (`fields:${kind}:${type}` `:258` — 2026-11 에 id 에서 바꿈, 그때 Button → Button 선택의 fiber 645 중 약 420 이 줄었다). 선택 1회의 mount 약 68 은 구획 15 종 (`CatalogComponentSection` · `CatalogLayoutBodySection` · `CatalogSlotSection` · `CatalogStateSection` · `CatalogAccessibilitySection` …) 과 그 안의 `Section` · RAC Button · Tooltip 묶음이다.
- **Layers — 선택 1회에 commit 3 ~ 4.** (1) 선택 commit 에서 패널 전체 (`CatalogLayersSection.tsx` — `useCatalogSession` 선택 구독이 패널 맨 위에 있다) 와 보이는 행 전부, (2) RAC collection 이 새 items 로 문서를 다시 만들어 한 번 더 (`TreeBase.tsx` 의 `<Tree items>`), (3) 선택한 행으로 스크롤 (`LayerTreeVirtualizer` 의 rAF `setVisibleRect`) 뒤 가상 목록이 행을 mount, (4) 그 직후 한 번 더. (2) ~ (4) 는 RAC `Tree` · `Virtualizer` 안에서 일어난다. 2026-12-03 `341bc78` 이 그 앞에 있던 한 번 (펼친 행이 layout effect 로 늦게 옴) 을 없앴다 — V8 호출 6,533,949 → 5,723,308.
- **액션 바** — 선택마다 `ActionButton` · Tooltip 묶음 약 50 을 다시 그린다 (`CatalogActionBar`).

### 제약

- **HC1 (동작 무변경)**: 선택 뒤 Design 패널에 보이는 값 · 구획 · 안내, Layers 의 선택 · 펼침 · 스크롤 위치, 키보드 · 끌기 · 스크린 리더 표면이 그대로다.
- **HC2 (ratchet)**: `apps/builder/perf/ratchet.json` 에 등록된 `select` · `select-spread` 카운트가 오르지 않는다 (ADR-246). 지금 ratchet 은 이 ADR 의 개선을 세지 못한다 — V8 총호출 (`v8.total`) 은 판정 제외 키이고 (`perf-ratchet-gate.mjs:52 ~ :58`), `v8.app` · `reactRenderMeasures` · `domMutations.childList` 는 등급 B (판정 안 함), `multi-select-edit` 은 등록된 실행이 없다. 판정 지표는 Phase 0 가 새로 등록한다 (R7).
- **HC3 (번들)**: Builder initial gzip 상한 (ADR-201 재승인 값 — 지금 1,745,000 B, `adr201-bundle-gate.mjs:28` `BUILDER_CEILING`. 판정은 그 상수로 한다) 안.
- **HC4 (상태 격리)**: 한 요소에서 쓰던 패널 로컬 상태 (입력 중인 값 · 열린 popover · 펼친 구획 · focus) 가 다른 요소로 넘어가 **쓰이지** 않는다. id key 는 이것을 mount 로 보장해 왔다.
- Soft: 패널 구획은 계속 늘어난다 (ADR 마다 구획 추가) — 구획마다 사람이 지켜야 하는 규칙은 유지 비용이 된다.

## Alternatives Considered

### 대안 A: 구획 유지 (Design) + RAC 트리 안에서 줄이기 (Layers)

- 설명: Design 구획의 key 를 id 에서 type (또는 고정) 으로 바꾸고, 구획이 대상 id 를 prop 으로 받아 값을 다시 읽는다 — `CatalogFields` 가 이미 가는 길이다. 로컬 상태를 가진 구획은 「대상이 바뀌면 초기화」 를 한 곳 (공용 hook) 으로 한다. Layers 는 RAC `Tree` · `Virtualizer` 를 그대로 두고 패널 쪽 몫만 줄인다 — 선택 구독을 패널 맨 위에서 행으로 내리고 (ADR-203 Phase 4 가 Properties 에 한 것), 스크롤이 필요 없는 선택에서는 가상 목록 commit 이 없게 한다. 액션 바는 선택이 바뀌어도 같은 버튼 묶음이면 버튼 요소를 유지한다 — 단 **실행 대상은 누르는 순간의 선택** 이다 (지금은 선택마다 모델 · handler 를 새로 만들어 이것이 보장된다, `CatalogActionBar.tsx:50 ~ :75`. 버튼만 유지하고 handler 를 그대로 두면 앞 요소를 편집한다 — 리뷰 round 1 재현: Frame P → Q 뒤 Duplicate 가 P 를 복제).
- 근거: React 문서의 「key 로 상태 초기화」 는 편하지만 subtree 전체를 다시 만든다 — 같은 모양의 폼을 다른 대상에 재사용할 때는 prop 으로 대상을 바꾸고 필요한 상태만 초기화하는 쪽이 싸다. 이 저장소 안의 선례는 `CatalogFields` (`:258` 의 주석 — id key 를 type key 로 바꿔 Button → Button 선택의 fiber 약 420 을 줄임) 다. 다른 제품의 패널 구현은 조사하지 않았다.
- 위험: 기술(M — 구획마다 로컬 상태 조사가 필요, 하나라도 빠지면 HC4 위반) / 성능(L) / 유지보수(M — 새 구획이 초기화 규칙을 지켜야 함, 게이트로 집행) / 마이그레이션(L — 구획 단위로 되돌릴 수 있음)

### 대안 B: A 의 Design 쪽 + Layers 를 자체 가상 트리로 교체

- 설명: Layers 의 RAC `Tree` · `Virtualizer` 를 걷어 내고 행 `div` + 수동 ARIA (`role="tree"` · `treeitem` · `aria-level` · `aria-expanded` · `aria-selected`) + 자체 창 계산 + 키보드 (화살표 · Home · End · 글자 찾기) + 끌기 (react-aria `useDrag` · `useDrop` hook) 로 다시 만든다. 선택 1회 = commit 1, 바뀐 행 2개만 다시 그림.
- 근거: VS Code 의 트리는 RAC 같은 범용 컴포넌트가 아니라 자체 목록 위젯이다 (공개 소스 `vs/base/browser/ui/tree`). 빌더 chrome 예외 (2026-11-10) 가 수동 ARIA 를 허용한다. ADR-203 이 자체 `role="tree"` (그 ADR 의 대안 B) 를 G1 실패 때의 임시 fallback 으로 남겨 두었다.
- 위험: 기술(H — RAC 가 해 주던 키보드 탐색 · 다중 선택 · 끌어 놓기 표시 · 스크린 리더 알림을 다시 구현, ADR-203 이 G1 에서 고정한 parity 항목 전부) / 성능(L) / 유지보수(H — RAC upstream 수정이 오지 않는 두 번째 트리 구현. Pages 트리는 RAC 로 남아 트리가 두 벌) / 마이그레이션(M — 교체는 한 번에, 되돌림은 revert)

### 대안 C: 패널 갱신을 그리기 뒤로 미룸

- 설명: Canvas 선택 표시는 바로, Design · Layers 갱신은 `startTransition` · 다음 프레임으로.
- 위험: 기술(L) / 성능(M — 총비용은 같고 입력 뒤 한 박자 늦은 패널) / 유지보수(L) / 마이그레이션(L)
- ADR-265 의 대안 C 와 같다 — 그때 사용자 결정 2 가 「측정 기록으로 둔다」 로 넣지 않았다.

### 대안 D: 지금 상태를 측정 기록으로 종결

- 설명: `341bc78` 까지를 결과로 두고 더 하지 않는다. CPU 1× 에서 60 fps 를 지킨다.
- 위험: 기술(L) / 성능(M — 느린 기기 · 큰 문서에서 선택마다 600 컴포넌트) / 유지보수(L) / 마이그레이션(L)

### Risk Threshold Check

| 대안 | HIGH+               | 판정                                                                                                                                  |
| ---- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| A    | 0                   | 통과                                                                                                                                  |
| B    | 2 (기술 · 유지보수) | HIGH 는 Layers 교체에서만 나온다 — 「이 Phase 를 별도 ADR 로 가를 수 있는가」: 가를 수 있다. A 의 결과를 본 뒤의 사용자 결정으로 둔다 |
| C    | 0                   | 통과 (총비용 불변 — 이 ADR 의 목표에 닿지 않음)                                                                                       |
| D    | 0                   | 통과                                                                                                                                  |

HIGH 없는 대안이 있어 새 대안을 더하지 않는다.

## Decision

**대안 A 를 채택한다.** Layers 를 자체 트리로 바꾸는 것 (B 의 뒤쪽 절반) 은 A 를 끝낸 측정을 보고 사용자가 정한다 (사용자 결정 1).

- 위험 수용 근거: A 의 잔존 위험은 「유지된 구획이 앞 요소의 로컬 상태를 들고 간다」 (HC4) 하나에 모인다. 이것은 구획 조사표 (Phase 0) 와 구획마다의 「대상 바꾸기」 테스트 (G1) 로 닫히고, 구획 단위로 key 를 되돌릴 수 있다. `CatalogFields` 가 2026-11 부터 같은 방식으로 돌고 있다는 것이 선례다.
- A 가 닿는 범위는 숫자로 한정한다: Design 30.5% 중 mount 몫 (선택 1회 약 68 mount 와 그 자식) · Layers 패널 28.3% 중 행 몫 · 액션 바 8.9%. RAC 안쪽 28.3% (가상 목록 + collection) 는 A 로 줄지 않는다. **「배 단위」 는 A 만으로는 나오지 않는다** — Phase 0 가 닿는 몫을 다시 재서 목표를 고정한다.
- B 기각 (지금은): HIGH 2. RAC 가 주던 접근성 · 끌기 동작을 다시 구현하는 비용이 크고 Pages 트리와 두 벌이 된다. ADR-203 의 기각 사유 중 「D1 위반」 은 2026-11-10 chrome 예외로 사라졌지만 「이중 구현의 지속 비용」 은 남아 있다. A 뒤에도 Layers 의 RAC 몫이 선택 비용의 절반을 넘으면 사용자 결정 1 로 다시 연다.
- C 기각: 총비용이 같다. ADR-265 사용자 결정 2 와 같은 판단.
- D 기각: 줄일 수 있는 자리가 코드로 지목돼 있다 (id key). 다만 Phase 0 에서 닿는 몫이 작게 나오면 D 가 정상 종결이다 (사용자 결정 2).

> 구현 상세: [330-selection-panel-update-cost-breakdown.md](../design/330-selection-panel-update-cost-breakdown.md)

### 사용자 결정 3건 (execute-adr 가 해당 Phase 에서 묻는다)

1. **A 를 끝낸 뒤 Layers 의 RAC 몫 (가상 목록 + collection) 이 선택 1회 비용의 절반을 넘으면**: Layers 자체 트리 (대안 B 뒤쪽) 를 새 ADR 로 여는가, 측정 기록으로 두는가.
2. **구획별 no-go — 한 부분 (Design 구획 · Layers 패널 몫 · 액션 바) 의 시제품이 그 부분 자신의 패널 카운터를 20% 미만으로 줄이면**: 그 부분을 그래도 진행하는가, 측정 기록으로 두는가. 판정은 부분마다 따로 한다 — Design 시제품의 결과로 Layers · 액션 바의 진행을 정하지 않는다. 세 부분이 모두 no-go 면 대안 D 로 종결.
3. **구획 유지로 사용자에게 보이는 차이가 생기는 자리** (예: 펼친 구획이 다른 요소로 가도 펼쳐진 채 — `id` 를 준 `Section` 의 펼침은 store 에 저장돼 지금도 유지되고, `id` 없는 `Section` 의 `localExpanded` (`components/panel/Section.tsx:95`) 는 지금 mount 마다 초기화된다): 유지가 낫다고 판정되는 항목을 그대로 둘지, 지금처럼 초기화할지. 기본은 지금 동작 (HC1).

## Risks

| ID  | 위험                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 심각도 | 대응                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | 유지된 구획이 앞 요소의 로컬 상태로 **쓴다** (입력 중 값이 새 요소에 commit · 열린 popover 가 새 요소를 편집) — `CatalogStateSection` · `CatalogSlotSection` · `CatalogAccessibilitySection` 등 (`CatalogPropertiesPanel.components.tsx:200 ~ :270` · `:616 ~ :777`)                                                                                                                                                                                                                                                                                                                                             |  HIGH  | Phase 0 구획 조사표 (구획 · 로컬 상태 · effect) + G1 「대상 바꾸기」 테스트를 구획마다. 조사가 안 닫히는 구획은 id key 유지                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| R6  | 액션 바 버튼을 유지하면 **앞 요소를 편집한다** — handler 가 모델을 만든 때의 선택을 잡고 있다 (`CatalogActionBar.tsx:50 ~ :75` · `catalogRuntime/actionBar.ts` `catalogActionBarModel` · 메뉴 항목 `catalogCanvasMenuItems`). 리뷰 round 1 재현: Frame P → Q 이동 뒤 P 의 모델로 Duplicate → P 복제                                                                                                                                                                                                                                                                                                              |  HIGH  | 버튼 유지는 「handler 가 실행 때 세션의 선택을 읽는다」 가 선행 조건. G2 — 입력 셋 (단일 P → Q 액션 바 Duplicate · Q 의 ⋯ 메뉴 Delete · 다중 {P, Q} → {Q, R} 액션 바 Group) 이 최신 선택에 적용되고 undo 1 회로 돌아오는 테스트 (되돌리면 RED) + live. 보장하지 못하면 액션 바는 범위에서 뺀다 (8.9%)                                                                                                                                                                                                                                                                                         |
| R7  | 게이트가 회귀를 못 막는다 — 지금 ratchet 은 V8 총호출을 판정하지 않고 다중 선택 실행이 없다 (`perf-ratchet-gate.mjs:52 ~ :58` 제외 키 · `perf/ratchet.json` `runs` 에 `multi-select-edit` 없음). 리뷰 round 1 재현: 572 만 과 653 만이 같은 판정, 카운트 1 억을 넣어도 PASS. 리뷰 round 2 재현: 등급 A 상한 10 에 11 을 두 번 넣으면 BLOCK 인데 카운터 키를 빼면 PASS — 판정기가 없는 키를 0 으로 읽는다 (`judge` 의 `actual[key] ?? 0`). 등록 인자에 `--serve-dist` 가 없고 (`harnessArgsFrom`) pre-push 는 Vite 개발 서버로 잰다 (`acquireServer`) — production 빌드에서만 세는 카운터는 게이트에서 항상 없다. |  HIGH  | G0 — 개선을 직접 세는 패널 카운터 (Design 구획 mount 수 · Layers 패널 render 수 · 액션 바 render 수) 를 하니스 카운터로 더해 등급 A (같은 옵션 2 회 같은 값) 로 등록 · 다중 선택 실행 등록 · 낮춘 상한으로 변경 전 코드를 판정하면 실패 (원복 RED). 추가 (round 2): 패널 카운터는 **게이트가 재는 서버 (개발 서버) 에서 센다** — 등록 보고도 그 경로 (`--serve-dist` 없이) 로 뜬 것만 받는다. production 빌드 값 (G0 (d) · 20% 판정) 은 ratchet 과 따로 적는다. 패널 카운터 키는 실행별 **필수 키** 로 등록하고 판정기는 필수 키가 결과에 없으면 「측정 누락」 으로 차단한다 (실측 0 은 통과) |
| R2  | 측정이 유리한 경우만 본다 — 기준선 선택열은 Frame 24 · Text 6 을 돌고 끝에 해제한다. 같은 타입 전환 · 다른 타입 전환 · 해제가 섞여 있고, Style 탭 · 다중 선택은 없다                                                                                                                                                                                                                                                                                                                                                                                                                                             | MEDIUM | G0 가 전환 종류를 갈라 잰다 (같은 타입 · 다른 타입 · 해제 · Style 탭 · 다중 선택 · 5k 노드). G1 의 「mount 0」 은 같은 타입 전환에만 적용                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| R3  | commit probe 가 결정적이지 않다 (±0.5%)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | MEDIUM | probe 는 진단 전용으로 둔다. 판정은 R7 의 패널 카운터                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| R4  | 새 구획이 초기화 규칙 없이 추가된다                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | MEDIUM | 정적 테스트 — Property 본문에서 id 로 key 를 잡은 요소와 초기화 hook 없이 `useState` 를 쓰는 구획을 목록으로 고정 (G3)                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| R5  | Layers 선택 구독을 행으로 내리면 RAC `Tree` 의 `selectedKeys` 와 어긋날 수 있다. ADR-203 이 쓰던 browser 검증 (`vitest.navigator.config.ts`) 은 지금 저장소에 없다                                                                                                                                                                                                                                                                                                                                                                                                                                               | MEDIUM | 선택의 정본은 그대로 RAC `selectedKeys`. G2 가 검증 절차를 새로 둔다 (아래)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

## Gates

측정 조건은 모든 Gate 에 공통이다: production 빌드 · `--fixed-inputs` · 보이는 패널 (Design Property 탭 + Navigator Layers, 달리 적지 않으면) · 기기와 CPU 배율 기록 · 합성 fixture 는 규모 전용 · 변경 전 arm 과 같은 조건.

| Gate | 시점       | 통과 조건                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 실패 시 대안                                                                                                                                  |
| ---- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| G0   | Phase 0 끝 | (a) 구획 조사표 완성. (b) 패널 카운터 3 (Design 구획 mount · Layers 패널 render · 액션 바 render) 가 같은 옵션 2 회에서 같은 값 — 등급 A 로 ratchet 에 등록 (`--add-keys`). (c) 다중 선택 실행을 ratchet `runs` 에 등록 (`--add-run`). (d) 전환 종류별 변경 전 값 기록 — 같은 타입 · 다른 타입 · 해제 · Style 탭 · 다중 선택 × 22 페이지 · 5k 노드. (e) 판정기 자가 확인 셋 — 카운터를 올린 결과는 차단 · 카운터 키를 뺀 결과는 「측정 누락」 차단 · 실측 0 은 통과. 패널 카운터는 필수 키로 등록하고, 등록 보고 · pre-push 가 같은 서버 (개발 서버) 에서 센 값인지 보고의 서버 종류로 확인한다. (f) 부분별 시제품 값 (Design 은 Phase 0, Layers · 액션 바는 Phase 2 시작 때) | 부분의 줄어든 몫 < 20% 면 그 부분만 사용자 결정 2. 카운터가 등급 A 가 안 되면 원인 (rAF 스크롤) 을 고정한 뒤 다시, 그래도 안 되면 사용자 보고 |
| G1   | Phase 1 끝 | Design: **같은 타입 전환** 에서 구획 mount 카운터 0 (조사표의 「유지」 구획 — 다른 타입 전환 · 해제는 따로 기록) · 구획마다 「대상 바꾸기」 테스트 (앞 요소의 입력 · popover · focus 가 새 요소에 쓰이지 않음, 되돌리면 RED) · 낮춘 상한을 같은 커밋에 반영 (`perf-ratchet-gate.mjs --update`) 하고 **변경 전 코드를 그 상한으로 판정하면 실패** · 다른 타입 · Style 탭 · 다중 선택에서 카운터가 변경 전보다 높지 않음                                                                                                                                                                                                                                                        | 닫히지 않는 구획은 id key 유지 (부분 적용)                                                                                                    |
| G2   | Phase 2 끝 | Layers: 스크롤이 필요 없는 선택의 Layers 패널 render 카운터가 변경 전보다 적고 상한 낮춤 (원복 RED). Layers 동작 — Playwright live 스크립트 (이 ADR 이 새로 둔다, `apps/builder/scripts/`) 로 Chrome 에서: ↑ ↓ · Shift + ↓ 다중 선택 · 화면 밖 행으로 focus 이동 뒤 스크롤 · 행 끌어 옮기기 뒤 undo 1 회 · `aria-selected` · `aria-expanded` 값. 액션 바 (R6) 입력 셋 — ① 단일 선택 P → Q 뒤 액션 바 Duplicate 가 Q 를 복제 ② 단일 선택 P → Q 뒤 Q 의 ⋯ 메뉴 Delete 가 Q 를 삭제 ③ 다중 선택 {P, Q} → {Q, R} 뒤 액션 바 Group 이 {Q, R} 을 묶음. 각각 undo 1 회로 복귀 — 단위 테스트 (되돌리면 RED) + 같은 live 스크립트                                                      | 줄지 않는 항목은 측정 기록. R6 를 보장하지 못하면 액션 바 제외                                                                                |
| G3   | 종결       | `PERF_RATCHET=1 git push` (pre-push) 통과 · R4 정적 테스트 · G0 (d) 목록 전부에서 변경 전보다 카운터가 높지 않음 · 실제 builder 에서 선택 · 편집 · undo 1 회 exercise · wall-clock 은 변경 전후 교대 3 쌍 중앙값으로 방향만 보고 · Builder initial gzip ≤ `BUILDER_CEILING` (`adr201-bundle-gate.mjs`)                                                                                                                                                                                                                                                                                                                                                                        | 미달 항목을 본문에 기록하고 사용자 결정 1 로                                                                                                  |

### Live Exercise

- 2026-12-03, Playwright · Chrome headless · 개발 서버 (`apps/builder/scripts/adr330-action-bar-live.mjs`, 최종 코드에서 다시 실행): 새 프로젝트에 절대 배치 frame P · Q · R 을 놓고 실제 액션 바를 눌렀다. ① 단일 P → Q 뒤 Duplicate — Q 바로 뒤에 사본 ② P → Q 뒤 ⋯ (More actions) 메뉴의 Delete — Q 삭제, P · R 남음 ③ {P, Q} → {Q, R} 뒤 Group — 새 frame 이 [Q, R] 을 담고 P 남음. 각각 ⌘Z / Ctrl+Z 1 회로 본문 자식 목록이 이전 그대로. page error 0. 7/7 PASS. 사용자 확인은 받지 않았다 (자동 실행).
- Phase 1 (Design) 은 되돌렸으므로 Design 패널 동작은 바뀌지 않았다 — 그 구현의 live 는 하지 않았다.

## Consequences

### Positive

- 같은 type 사이 선택에서 Design 패널이 구획을 다시 만들지 않는다 — 선택마다 사라지던 Tooltip · Button 묶음의 mount 가 없어진다.
- 선택 비용이 ratchet 카운트로 고정돼 뒤의 구획 추가가 다시 올리지 못한다.
- Layers 를 자체 트리로 바꿀지의 판단이 숫자 (A 뒤의 RAC 몫) 로 넘어간다.

### Negative

- 구획이 「대상이 바뀌어도 살아 있는 컴포넌트」 가 된다 — 새 구획을 쓰는 사람은 로컬 상태 초기화를 챙겨야 한다 (R4 게이트가 잡는다).
- Phase 0 의 조사 (구획 15 종 이상의 로컬 상태 · effect) 와 판정 지표 등록 (패널 카운터 · 다중 선택 실행) 이 구현보다 큰 일일 수 있다.
- RAC 안쪽 비용 (선택 비용의 약 28%) 은 이 ADR 로 줄지 않는다.
