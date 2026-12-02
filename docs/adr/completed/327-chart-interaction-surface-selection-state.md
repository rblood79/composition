# ADR-327: Chart 상호작용 표면 — 선택 · 실행 · 시리즈 숨김을 state 로, 행 key · 전체 읽기 · 범위 검색

## Status

Implemented — 2026-12-02 (사용자 `/execute-adr 327` — Phase 0 ~ 6 · G0 ~ G6 닫힘. G6 의 HC4 는 사용자 결정 「1,740,000 으로 재승인」, G3 가 넘긴 VoiceOver 청취는 사용자 결정 「속성 확인으로 갈음」 — 접근성 속성 (listbox · option 이름 · 선택 상태) 만 확인했고 청취 확인은 하지 않았다). Accepted — 2026-12-02 (사용자 `/execute-adr 327` · [reviews/327](../reviews/327.md) 최신 round pending 0 · CRITICAL/HIGH 전부 fixed). Proposed — 2026-12-01.

> **Phase 6 닫힘 (2026-12-02, G6)** — 사용자 결정 6 = **대표** (family 마다 대표 하나 + 행 정책 셋). (1) Builder Design 패널 안내 (Phase 1 · 3 · 5 가 넘긴 것): Chart 의 Collection 절 — key 열 값 중복 (`duplicate`) · key 열 없음 (`none` — key 가 행 번호) · 같은 collection 의 Table 과 key 열이 다름 (`differs` — 두 열 이름) · endpoint 가 total 도 쪽도 알리지 않음 (`incomplete`) · 상한 초과 (`refused`). Table 의 State 절 — 범위에 든 Table 의 검색이 범위로 올라가지 않을 때 그 열 이름 (검색 칸 · 작성 `searchText` 가 있는 Table 만). 판정은 실행과 같은 함수를 읽는다 (`scopeSearchFields.ts` · `endpointEnd.ts` · `loadCap.ts` — 세션의 `scopeSearchCondition` · `answerComplete` 가 같은 것을 쓴다). 순수 읽기 `catalogRuntime/authoringNotices.ts`, 표시 `CatalogAuthoringNotices.tsx` (`role="status"`). (2) 실행 화면 알림 네 문구의 번역 (en · ko — `componentStrings`). (3) Interactions When · Do 문구는 Phase 3 · 4 에서 en · ko 로 들어가 있었고, 빠져 있던 「Selected Marks」 라벨을 채웠다. 코드 뷰는 Chart 의 선택 prop · handler 를 쓴다 (`adr327CodeView.test.tsx`). (4) 종결 live `adr327-p6-live.mjs` 13/13 — 아래 「Live Exercise」. (5) **HC4 — 사용자 재승인으로 통과**: Builder initial JS gzip 1,735,334 B 는 착수 때 상한 1,705,000 B 를 넘었고, 사용자 답 「1,740,000 으로 재승인」 (2026-12-02) 으로 상한 1,740,000 B 안이다 (Preview 196,461 ≤ 327,000). 상한 승인 커밋 `40f3fc7ac` 1,703,009 → 착수 전 `2f8b1a068` 1,712,502 (reaviz D2 ~ D7 — 이미 상한 초과) → HEAD `02b883f51` 1,731,107 (Phase 0 ~ 4 + ADR-323 수정) → 작업 트리 1,735,334 (Phase 5 · 6 + 다른 세션의 Gantt 변경 포함). Phase 1 이 `dataBinding.ts` 에서 `storeKeyOf` 하나 때문에 실행 저장소 (`collectionStore.ts`) 전체를 첫 화면에 들인 것은 이 Phase 가 `collectionStoreKeys.ts` 로 분리해 뺐다 (−4,758 B). 선택 · 범례 토글의 DOM 실행 코드 (`chartTargets` · 범례 버튼) 는 Chart lazy chunk 에 있다 — 첫 화면에 남은 몫은 Canvas 가 그리는 scene 계산 (선택 칠 · 숨김 · 대상 key) 이다. 재승인 기록은 ADR-201 §initial 상한 재승인 절. (6) VoiceOver 청취 (G3 가 넘긴 사용자 확인) 는 사용자 결정 「속성 확인으로 갈음」 — 청취 확인은 하지 않았다. 판독 1회 (HIGH 0 — 검색이 없는 Table 에도 검색 안내가 나오던 것 수리, LOW deferred 1) + Codex 종료 판독 1 (패널 안내가 실행과 다른 두 건 — mock 데이터의 상한 안내 · 행 번호처럼 읽히는 key 값 — 재현 확인 후 수리) + 종료 판독 2 (그 수리가 묶은 보기 Chart 의 묶음 key 를 놓침 → 수리). 상세: [breakdown §10 Phase 6](../design/327-chart-interaction-surface-selection-state-breakdown.md).

> **Phase 5 닫힘 (2026-12-02, G5)** — 사용자 결정 5 = **Table 의 검색 열 그대로** (`allowsSearching`), 추가 결정 둘 (2026-12-02): 검색은 **Table 검색 칸에만** (칩 아님 · 적용 조건 수 · 「필터 변경」 · Clear · 프리셋 · 규칙 Do 밖), 한 범위의 Table 둘은 **검색 하나를 공유** (Chart · 다른 목록이 읽는 범위 조건의 열 = 마지막으로 쓴 Table 의 것, 각 Table 은 같은 글자를 자기 검색 열로 찾는다). (1) Decision 10b: 범위에 든 Table 의 검색 쓰기 (검색 칸 규칙 · Do · 작성한 `searchText`) 는 한 길 (`writeScopedSearch`) 로 범위 트리의 root 조건 `table-search` 가 되고, Table 은 그것을 자기 `search` 조각으로 다시 읽는다 (순위 · 요청의 검색 파라미터 그대로, 검색이 두 번 실리지 않음). 검색 열이 모두 collection 필드일 때만 범위에 올린다 — 필드가 아닌 열 (schema 에 없는 key) 이나 역할 이름 열 (`label` · `description` · `icon` · `value` — 같은 이름의 필드가 있어도 Table 은 역할 값으로 읽는다) 이 있으면 Table 자기 검색 (Chart 는 collection 을 직접 읽으므로 Table 의 표시 key 로는 같은 행을 찾을 수 없다 — Table 요청 변환 `catalogRowSlicesView` 와 같은 규칙). (2) Decision 10c: 조건이 Table 의 `searchMatch` 를 실행 전용 `match` 로 싣고 (`table-search` 만 — `conditionOf`), 행 테스트가 그것을 검색 테스트로 돌린다 (`rowTests.ts`). 순위 정렬은 Table 자기 검색만 — Chart · 다른 목록은 원본 순서. (3) Decision 10d: 주소 · 저장소 · 시작 트리에 검색을 넣지 않고 복원하지 않는다 (`keep` · `followAddress` · `tree()` 시작). (4) R5: 범위가 받을 수 없으면 (`takesSearch` — 묶은 보기 Chart) Table 자기 검색으로 남는다. (5) HC5: 입력 중에는 원격 목록이 300 ms 기다려 마지막 글자만 요청한다 — 요청 1 · 중복 0. 판독 `/review` 1회 (HIGH 0, LOW deferred 2 — 그 하나 「재판정에서 거부된 검색이 말없이 빠짐」 은 종료 판독 4 가 재현해 수리, 남은 LOW 1) + Codex 종료 판독 1 (HIGH 2 — live 중 넣은 「필드 아닌 열은 빼고 검색」 이 Table 과 Chart 의 결과를 가르고 원격 요청에서 검색이 빠짐 → 엄격한 규칙으로 되돌려 수리) + 종료 판독 2 (HIGH 1 — 역할 이름 열이 같은 이름 필드와 겹치는 경우 → 역할 이름 열은 범위에 올리지 않음) + 종료 판독 3 (HIGH 1 — 검색 중 문서의 열이 바뀌면 옛 범위 검색이 남음 → 문서 변경 때 다시 판정) + 종료 판독 4 (HIGH 1 — 검색 중 Chart 를 묶은 보기로 바꾸면 Table 의 검색어까지 사라짐 → 조건이 같아도 범위가 아직 받는지 확인) + 종료 판독 5 (HIGH 1 — 그 회수가 일반 쓰기 경로를 타 문서 편집에 「필터 변경」 규칙이 실행됨 → 알림 없는 회수). 원복 RED 16/17 (남은 1 은 동등 변이) + 열 규칙 2/2 + 재판정 4/4 · live `adr327-p5-live.mjs` 8/8. 상세: [breakdown §10 Phase 5](../design/327-chart-interaction-surface-selection-state-breakdown.md#phase-5-2026-12-02-g5-닫힘).

> **Phase 4 닫힘 (2026-12-02, G4)** — (1) 범례 항목 identity (`LegendItem.id` — 시리즈 · 범주, 「기타」 · 값 열 범례는 없음) 와 선택지 목록 `chartLegendToggleItems`. (2) family 6 종의 시리즈 숨김 (Phase 2 · 3 이 넘긴 것 — 범례 흐림 · 모두 숨기면 「No data」). (3) 개념 `chartSeriesVisibility` (When 「On hidden series change」 · Do 「Hide series」 · 「Show series」 · 「Show all series」) · `chartHighlight` (Do 「Highlight」 · 「Clear highlight」), 값 칸 `legend-item`. (4) 범례 토글 (`legendToggle`) = 항목마다 RAC `ToggleButton` (눌림 = 보임, D1 예외 아님 — 게이트 4번 항목) · Design 칸 「Hidden series」 · contract 92. 판독 `/review` 1회 (HIGH 0 · nit 1). 원복 RED 5/5 · live 10/10 (Publish 마우스 토글 · Do · 강조 · pie · marimekko · skyline 모두 숨김 · Design 칸 → Publish · Interactions 값 칸) · Chart browser 945 (family 숨김 parity 포함) · G3 ratchet 새 실패 0. 상세: [breakdown §10 Phase 4](../design/327-chart-interaction-surface-selection-state-breakdown.md#phase-4-2026-12-02-g4-닫힘).

> **Phase 3 닫힘 (2026-12-02, G3)** — 사용자 결정 4 = **listbox · 한 줄 순서** (그림 영역 `role="listbox"`, 표식 하나 = option, 대상 → 부분 순서). (1) 선택 · 실행 규칙은 설치본 RAC (`SelectionManager` · `useSelectableItem` toggle 방식) 를 옮긴 순수 함수 하나 (`chartSelection.ts`) — 두 host 가 공용 hook 으로 누르기 · Space · Enter · Esc · `aria-activedescendant` · 낭독 전용 option 을 낸다. 상태는 Chart 컴포넌트가 제어 · 비제어로 가진다 (`useControlledState`), Preview runtime 은 제어 값. (2) Chart spec 등록 (`multiSelection` · `action`) · binding 칸 · contract 91 · D1 예외 (breakdown §6 닫힌 목록 · 게이트 `adr327D1List.static.test.ts`). (3) 패널 값 고르기의 Chart 항목 필드 = `chartItemFields` (histogram 구간 포함). (4) 실행만 있는 Chart 도 표식 key 를 내고 (Decision 13), 대상 하나 형태 (gauge · meter) 는 실행 key `""` = 합친 행 (판독 중 발견 · 수리). (5) 누르기는 그린 표식 · 주 버튼만, 실행할 수 있는 option 은 비활성으로 알리지 않는다 (Codex 종료 판독 수리). live 13/13 (접근성 트리 · 숨김 기본값 · `fieldMap.value` Table 포함) + 패널 확인. 사용자 결정 2026-12-02: VoiceOver 청취는 ADR 최종 완료 때, 중복 key 경고의 표시 면은 Phase 6. 상세: [breakdown §10 Phase 3](../design/327-chart-interaction-surface-selection-state-breakdown.md#phase-3-2026-12-02-g3-닫힘).

> **Phase 2 닫힘 (2026-12-02, G2)** — 사용자 결정 3 = **neutral** (선택 밖을 강조와 같은 neutral 자리로, 새 칠 규칙 0). (1) 대상 통일 (2-a): 기존 7 종류의 hover · 방향키 · 툴팁 대상을 scene `targets` 가 내고 두 host 가 공용 hook 을 쓴다 (Recharts `Tooltip` · `accessibilityLayer` 끔) — G2 host 교체 go. (2) 부분 key (2-b): 띠 · 고리 · 조각 안 표식 부분 (`ChartTarget.parts`) 과 노드 · 가지 key 를 선택을 켠 Chart 에만 (HC1). (3) 선택 칠 (2-c · 2-e): 기존 종류는 격자 변환 하나 (`applyChartSelection`), family 37 종류는 scene 단계 하나 (`applySceneSelection` — 표식의 선택 단위 `MarkSelection`) — 두 consumer 가 같은 결과를 그린다. 선택이 있으면 작성한 강조는 꺼진다. (4) 숨김 (2-d): 범례 항목 identity 를 모델 입력에서 뺀다 (`applyChartHidden` — 값 축 · 누적 · 창 · 집계가 다시 풀림, 범례는 흐리게 남음). 확인: parity HC2 8 (선택 · 100% 누적 · 열 모드 빈 칸 · 집계 bucket 경계 · radial · pie 범주 · 모두 숨김 · family) · HC3 선택 변경 p95 2.9 ms (산점도 1,000 점, 대조군 1.2 ms · 불리한 경우 최대 10.3 ms — vitest browser headless Chrome · CPU 1× · React development) · 원복 RED (2-e 27/28 — 남은 1 은 동등 변이) · live `adr327-p2a-live.mjs` 7/7 · `adr327-p2e-live.mjs` 5/5. 판독: 2-a ~ 2-d 는 종료 리뷰, 2-e 는 Phase 종결 `/review` 1회 (MEDIUM 1 수리 — 강조 없는 family Chart 의 불필요한 scene 다시 풀기). **사용자 결정 (2026-12-02)**: 선택 · 숨김 기본값을 Builder 에서 켜는 칸 (binding) 은 계획대로 Phase 3 · 4 — 그 live 는 Phase 3 종결 조건, family 종류의 숨김은 Phase 4 (범례 토글과 함께 — 정정 답). 상세 breakdown §10.

> **Phase 1 닫힘 (2026-12-02, G1)** — 사용자 결정 2 = **권장안** (상한 초과 = 그 Chart 만 거부 + 알림 · 끝을 알 수 없음 = 받은 행 + 「일부만일 수 있음」). (1) Decision 10a: 로컬 Chart 의 `"records"` 읽기가 범위 조건을 적용한다 — Table 이 보이는 행 = Chart 의 행 (프로브 6 → 1). (2) Decision 4: Chart 행 key = `idKey` 열 → collection 기본 key (Table 과 같은 순서, 번호 없음), 중복은 같은 key + `rows.duplicateKey`. (3) Decision 3 · 5: `selection.ts` 가 형태마다 key 종류 · 대상 key · 항목 · 항목 필드를 낸다 — `!item` 은 Chart 가 그린 표식 (묶음 = 키 열 + 합, histogram 구간 = 계산 값, 대상 하나 = 합친 행). 대상 key 는 선택을 켠 Chart 만 (HC1). (4) Decision 9: Chart 는 자기 조회의 모든 쪽을 읽는다 (collection 자기 목록 · 나뉜 보기 목록) — 거부는 Chart 한정, 알림은 실행 화면 `role="status"`. 넘긴 것: 띠 안 부분 · sankey 노드 · 계층 가지 · columns key (Phase 2), 대상 조건의 `onAction` · `idKey` 칸 (Phase 3), Builder 패널 안내 (Phase 6). 판독: 판독 1 (HIGH 7 · MEDIUM 3) + 종료 판독 1 + 수리 검증 1 (HIGH 7 · MEDIUM 4 → HIGH 7 · MEDIUM 3 수리, MEDIUM 1 기각 — 요청한 cursor 를 다시 내는 응답은 중복 쪽과 구별되지 않아 실패로 둔다) + 종료 판독 2 ~ 4 (반복 cursor 로 거부된 Chart 를 「더 보기」 가 풀던 것 — 받지 못한 쪽이 아직 거치지 않은 cursor 와 함께 왔을 때만 재시도로 푼다) — 상한에 닿아 원복 RED 로 닫음. 확인: 원복 RED 36/36 · fixture 147 · Chart browser · live `adr327-p1-live.mjs` 6/6 (Publish). 상세 breakdown §10.

> **Phase 0 닫힘 (2026-12-02, G0)** — 사용자 결정 1 = **표식 하나** (범주 × 시리즈). 착수 조건 (reaviz 커밋) 충족 — HEAD `2f8b1a068`. (1) F1 ~ F17 재대조: 근거는 모두 남았고 줄만 밀렸다 (breakdown §2 갱신). F14 의 툴팁 묶임은 kpi 세 곳 (`kpi.ts:716` · `1013` · `1358`). 종류는 **44** (D6 의 `radialColumn`) — §3 표에 radialColumn · scatter columns · histogram binned 를 더했다 (M3 inventory 보강). (2) 리뷰 round 1 · 2 프로브를 저장소 테스트로 옮겼다 — 지금 결함을 기대값으로 고정, Phase 1 · 3 · 4 · 5 가 뒤집는다: `adr327Contracts.test.ts` (key · fuzzy · 범례 · 대상 · 값 고르기 · 대상 하나 `onAction`) · `adr327ChartWholeRead.test.tsx` (F11 — 세 경우, 끝을 알 수 없는 응답은 endpoint 경로에 템플릿이 있을 때만 요청이 나간다) · `adr327ScopeConditions.test.tsx` (F4 6 → 6 · F16 복원 · R5). (3) 단위 표 fixture `adr327SelectionUnits.test.ts` 94 — 종류 · 형태 · 정책이 `CHART_FORMS` 와 같은지 + key 종류 규칙 (행 정책 소스 `families/rowPolicy.ts` 대로 — 스스로 합치지 않는 `sum` 형태만 키가 비면 묶지 않는다) + 손계산 행 3. 원복 RED 3/3 (`roles.ts` 변이 · 바이트 복원). (4) **R1 go — 판정 기준 변경 (F18)**: family 다중 시리즈 종류 (stream · sonar) 의 `targets` 도 표식이 아니라 범주 열이고, bar scene 은 띠 (`tooltip.bands`) 안에 시리즈 팔레트 번호만 든 rect 를 낸다. 그래서 hover · 방향키 · 툴팁의 대상은 종류마다 지금 단위 (직교 띠 · radar 부채꼴 · radial 고리 · pie 조각 · scatter 의 점) 그대로 두고, 선택 단위 (결정 1) 는 시리즈가 여럿인 대상 안의 표식 부분으로 둔다 (breakdown §3.1) — `selectionMode: none` 은 지금과 같다 (HC1). 표식 identity 필드는 Phase 2. host 교체 (Recharts hover 끄기 — 선택을 켜지 않은 Chart 도 바뀐다) 의 브라우저 확인과 no-go 대안은 G2 로 넘겼다 (Gates). (5) **R5 실측**: 묶은 보기 Chart 가 든 범위에 `table-search` 를 넣으면 조건 전체가 빠진다 (refused 1 · Table 도 6 행) — Phase 5 는 판정을 먼저 하고 거부되면 Table 자기 조건으로 남긴다 (R5 대응 그대로, 필수). (6) live `adr327-g0-live.mjs` 4/4 (Playwright Chrome headless · throttle 없음 · Builder 5173): Table 행 선택 → Set state `!item.keys.type` → Chart 내장 보기 `type = !var.picked` — 시작 6 범주 · B 선택 User 3 · 4 · C 선택 User 5 · 6 · page error 0. (7) 코드 뷰 · 패널: 코드 뷰의 handler 는 `CAPABILITY_REGISTRY` (`resolveTriggers`), prop 은 binding `accepts` 에서 나온다 — Chart spec 등록 (Phase 3) 과 `accepts` 추가 외에 코드 뷰 작업은 없다. 동작 변경 0 (테스트 · 문서 · live 스크립트) — CHANGELOG 면제.

- **사용자 요청: `/create-adr` (2026-12-01)** — 같은 날 대화에서 방향을 정한 원문:
  - 「우리는 chart만 봐야 하는 것이 아니라 data패널의 table -> collection -> table컴퍼넌트에서 사용, chart컴퍼넌트에서도 사용 되어야한다」
  - 「대시보드 에서만 연결 한다고 판단 하면 안된다. Table ↔ Chart 연동은 state 상태값으로 하면 되지않나」
  - 「우리차트의 빈부분을 이제 채워 줄수있는 설계를 할수있겠나?」
- **사용자가 이미 답한 확인 항목 (2026-12-01)**:
  1. 문서 형식 — 새 ADR (「create-adr로 시작」).
  2. 이름 — RAC 선택 이름 (`selectedKeys` · `onSelectionChange` · `onAction`). React Spectrum Charts 의 `onClick` 식은 쓰지 않는다 (「권장 으로」).
  3. 표 검색 — FilterBar 범위의 조건으로 올려 Chart 도 따라가게 한다.
  4. Chart 에 D1 예외 목록을 둔다.
  5. 구현은 다른 세션의 reaviz 작업이 끝난 뒤. 지금은 설계만.
- 구현 착수 조건: reaviz 작업 커밋 완료. 설계 리뷰는 pending 0 으로 닫혔다 (아래).

> **설계 리뷰 round 1 반영 (2026-12-01, [reviews/327](../reviews/327.md) — reviewer codex, HIGH 5 · MEDIUM 4)**. 아홉 반례를 코드로 대조해 모두 받아들였다. 방향 (대안 B · state 로 연결) 은 그대로다. **h1** (로컬 행을 읽는 Chart 는 범위 조건을 건너뛴다 — Table 6 → 1 행, Chart 6 행) → F4 를 고치고 `"records"` 읽기에 범위 조건을 적용 (Decision 10). **h2** (서버가 집계를 끝내도 응답이 페이지로 나뉜다) → 전체 읽기를 「집계 여부」 가 아니라 Chart 가 읽는 조회의 완료 여부로 판정, F11 은 재현됨 (Decision 9). **h3** (Table 의 `fieldMap.value` key 와 collection 기본 key 가 다르다) → Chart 에 key 열 역할 `idKey` (Decision 4). **h4** (pie 범례는 범주, 시리즈 identity 는 하나) → 숨김 값 = 범례 항목의 identity (Decision 6). **h5** (툴팁을 끄면 대상이 0) → 대상 생성 조건에 선택 · 실행을 넣는다 (Decision 13). **m1** (fuzzy · 순위) · **m2** (주소 · 저장소 복원) → 검색 조건이 Table 의 일치 방식을 싣고, 기록 · 복원에서 뺀다 (Decision 10). **m3** (범주 유무로 단위가 갈린다) → key 종류를 「종류」 가 아니라 「형태 + 키 역할이 채워졌는가」 로 정한다 (Decision 3). **m4** (패널에서 계산 표식의 `!item` 필드를 고를 수 없다) → 항목 필드 목록을 runtime 과 패널이 같이 읽는다 (Decision 5).
>
> **수리 검증 round 2 반영 (2026-12-01 — HIGH 2 · MEDIUM 2)**. 네 반례를 코드로 대조해 모두 받아들였다. **h1** (total · 페이지 선언이 없는 응답은 `answerComplete=false` — 받은 2 행을 전체로 읽으면 합 34 → 21) → 조회 상태를 셋 (끝남 · 더 읽을 수 있음 · 끝을 알 수 없음) 으로 나누고 「알 수 없음」 을 전체로 읽지 않는다 (Decision 9 — ADR-325 사용자 결정 2026-11-27 과 같다). **h2** (key 열 값이 중복이면 붙는 번호가 읽은 행 집합에 따라 달라 Table 의 `A` 가 Chart 에서 다른 행) → Chart 의 행 key 는 key 열의 값 그대로 (번호를 붙이지 않는다) · 같은 값의 행은 같이 선택 · 중복이면 진단, 기본 key 는 Table 과 같은 순서 (Decision 4). **m1** (`search="fuzzy"` 가 범위 트리를 읽는 단계 · 행 테스트로 옮기는 단계에서 빠진다) → 일치 방식의 타입 · 정규화 · 평가 경로를 정한다 (Decision 10c). **m2** (범위 조건 수리로 표식 6 → 1 인데 HC1 은 차이 0) → HC1 을 「같은 유효 행 입력」 으로 고치고 G1 의 두 경우는 수리된 결과를 기대값으로 둔다. 판독 상한 (설계 리뷰 1 + 수리 검증 1) 에 닿았다 — 다음 판정은 구현 Gate 에서 실제 동작으로 한다.
>
> **사용자 결정 (2026-12-02) 「여기서 닫기」** — round 3 는 열지 않는다. 리뷰 pending 0 (round 1 아홉 · round 2 넷 모두 `fixed`) 으로 설계 리뷰를 닫는다. round 2 의 네 반영은 판독으로 다시 확인하지 않았다 — G1 (행 key · 조회 상태 · 범위 조건) · G3 (key 열이 다르거나 중복인 연동) · G5 (fuzzy 전달) 가 실제 동작으로 판정한다. 두 round 의 프로브는 Phase 0 에서 저장소 테스트로 옮긴다.

## Context

### 도메인

- **D1 (DOM · 접근성)**: Chart 는 RAC 컴포넌트가 아니다. 표식 선택 · 실행의 키 · 포인터 · ARIA 를 직접 다루므로 `ssot-hierarchy.md` §1 에 닫힌 예외 목록이 필요하다 (사용자 답 4). ADR-323 (일정 · 공정) 과 같은 방식이다.
- **D2 (Props)**: S2 1.8.2 · design-data · v3 에 Chart 가 없다. Chart 는 이미 `CATALOG_D2_COMPOSITION_TYPES` (`d2Provenance.ts:40-41`) 에 있어 모든 prop 이 composition 확장이다. 이름은 선택 = RAC (`useMultipleSelectionState`), 시리즈 숨김 = React Spectrum Charts (`hiddenSeries`) 를 따른다.
- **D3 (시각)**: 선택 · 숨김의 칠은 scene 계산의 입력으로 넣어 Canvas (Skia) 와 Preview · Publish (DOM) 가 같은 결과를 낸다.
- 데이터 모델 층 (ADR-284 · 312 · 315 · 320 · 325) 의 읽기 경로 일부를 고친다.

### 문제

같은 collection 을 Table 과 Chart 가 같이 읽는 화면에서 둘을 state 로 이을 수 없다. Table 쪽은 이어져 있고 Chart 쪽이 비어 있다. 대시보드만의 문제가 아니다 — 어느 페이지든 같은 collection 을 읽는 컴포넌트 전부에 해당한다.

### 코드 사실 (2026-12-01 실측, HEAD `eb998fd29`)

이미 되는 것:

- **F1** 행을 읽는 길은 하나다. Table · Chart 모두 `catalogBoundRows` (`packages/shared/src/catalog/runtime/dataBinding.ts:213`) 를 지나고, 보기 (ADR-284) 와 계산 열 (ADR-291) 이 먼저 돈다.
- **F2** 보기 조건의 값 · 켜짐은 `!var.<id>` 를 받는다 (`packages/shared/src/catalog/document/types.ts:866-881`). 변수가 바뀌면 Chart 가 다시 읽는다.
- **F3** Table 은 선택 · 정렬 · 행 동작의 When 과 `setState` 로 변수에 쓴다 (`packages/shared/src/interactions/componentInteractionSpecs.ts:325`). 값은 `!item.keys.<열>` 로 고른 행의 열 값이다 (`packages/shared/src/interactions/valueRef.ts`).
- **F4** FilterBar 의 실행 중 조건 트리는 범위 안 목록을 대상으로 하고 Chart 도 대상 종류다 (`packages/shared/src/catalog/runtime/filterBar.ts:143-161`). Table 의 열 메뉴 필터도 같은 트리에 쓴다 (`filterScopeSession.ts:1-15`). 다만 로컬 행을 읽는 Chart 에는 조건이 적용되지 않는다 — `"records"` 읽기가 조건을 거르기 전에 원본 행을 돌려준다 (`dataBinding.ts:1211`, 리뷰 h1 재현). 서버가 조건을 받는 조회에서만 따라간다.
- **F5** Chart 에는 hover · 키보드 대상 모델이 있다. family 종류는 `ChartScene.targets` (`packages/rendering/src/chart/types.ts:1285` — `id` · 히트 영역 · 원본 행 번호 `rows`) 를 방향키로 옮긴다 (`FamilySceneHost.tsx:538-570`). 합친 행은 원본 행 번호로 되돌린다 (`families/rowPolicy.ts` `sources`).

비어 있는 것:

- **F6** Chart 에 When · state 가 없다. `componentInteractionSpecs.ts` 에 Chart 항목이 없고, DOM 쪽에는 brush · zoom 처리만 있다 (`FamilySceneHost.tsx:544`, `RechartsChart.tsx:2523-2540`).
- **F7** Chart 가 받는 행의 key 는 행 번호다 (`dataBinding.ts:1211-1213` — `key: String(index)`). Table 의 key 는 binding 의 `fieldMap.value`, 없으면 collection 의 key 필드다 (`packages/shared/src/collections/resolveCollectionItems.ts:284-296`) — Table 마다 key 열이 다를 수 있다 (리뷰 h3). 두 컴포넌트가 같은 key 로 한 행을 가리킬 수 없다.
- **F8** `!item` 은 owner 가 연결한 collection 에서 key 로 행을 찾는다 (`catalogPreviewInteractions.ts:1342-1366` → `catalogPreviewSession.ts:1284` `itemsByKeys`). 여러 행을 합친 표식 (범주 막대) 은 행 key 가 없어 이 길로 못 읽는다.
- **F9** 시리즈 숨김 · 범례 클릭이 없다 (`types.ts` · `Chart.binding.ts` 에 `hiddenSeries` 류 없음). 강조 `highlight` 는 작성값만 받는다 (`highlight.ts`).
- **F10** 기존 7 종류 (bar · line · area · pie · radar · radial · scatter) 의 DOM 은 Recharts 의 범주 띠 hover 다 (`TooltipScene.bands` — `types.ts:1222`, `accessibilityLayer: true` `RechartsChart.tsx:1442`). family 종류의 `targets` 와 단위가 다르다.
- **F11** 페이지로 나눠 오는 API collection 을 전부 받게 하는 조건에 Chart 가 없다 (`catalogPreviewSession.ts:2681-2686` `loadsWhole` — 보기 · Table · 일정 컴포넌트만). 재현됨 (리뷰 h2): 보기 없는 Chart 는 5 행 중 2 행만 받았고, 서버가 도시별 집계를 끝낸 조회도 응답이 두 페이지면 첫 페이지만 왔다 (`served.complete=false` — `catalogPreviewSession.ts:3620`).
- **F12** 표 검색은 Table 상태의 조각이고 (`tableState.ts:65`), 조회할 때 Table 자기 조건으로만 붙는다 (`tableStateQuery.ts:68-75` `VIEW_SEARCH_CONDITION`). 범위 트리에 들지 않아 같은 범위의 Chart 가 따라가지 않는다.
- **F13** 범례가 시리즈가 아니라 범주를 나열하는 종류가 있다 — pie · 시리즈 하나인 radial · 범주색 bar (`packages/rendering/src/chart/layout.ts:65` `legendColorsByCategory`). 이때 시리즈 identity 는 하나뿐이다 (리뷰 h4).
- **F14** 대상 생성이 툴팁 설정에 묶여 있다 — `families/kpi.ts:716` 은 `showTooltip` 이 꺼지면 대상 0, `families/category/common.ts:120` 은 툴팁 · 범위 선택 · 동기화만 본다. host 는 대상이 없으면 키 · 포인터를 받는 요소를 만들지 않는다 (`FamilySceneHost.tsx:536`, 리뷰 h5).
- **F15** Table 의 로컬 검색은 일치 방식 (`searchMatch` — `contains` · `fuzzy`) 과 순위를 가진다 (`dataBinding.ts:884-892`). 범위 트리의 조건에는 그 자리가 없다 (리뷰 m1).
- **F16** 범위 트리는 주소와 브라우저 저장소에 통째로 기록되고 복원된다 (`filterScopeSession.ts:370-380`). Table 의 검색은 기억하지 않는 조각이다 (`tableState.ts:123` `REMEMBERED_SLICES`, 리뷰 m2).
- **F17** Interactions 패널의 값 고르기는 `!item` 필드 목록을 연결한 collection 의 schema 로 만든다 (`apps/builder/src/builder/panels/interactions/catalog/CatalogInteractionsPanel.tsx:136-148`). 합친 표식 · 계산 표식의 필드는 나오지 않는다 (리뷰 m4).

### 선행 결정과의 관계

| ADR                                                                                            | 관계                                                                                                                                            |
| ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| [194](194-chart-component-headless-geometry.md)                                                | 「새 data source 경로 0」 · 기하 SSOT 유지. 선택 · 숨김은 scene 입력으로 더한다.                                                                |
| [306](306-chart-36-types-recharts-size-removal.md)                                             | Phase 6 의 brush · zoom · `syncId` 는 그대로 둔다 (실행 상태 · 저장 안 함). 「Canvas 는 hover 를 그리지 않는다」 는 유지, 선택 기본값은 그린다. |
| [312](312-chart-data-format-standard.md)                                                       | 역할 · 형태 · 행 정책을 그대로 읽는다. 「받는 행 = 보기 결과 전체」 유지, 행 key 만 고친다 (F7).                                                |
| [280](280-interactions-rac-surface-registry-controlled-runtime.md) · 281                       | concept → registry 파생 경로에 Chart 를 올린다. 패널 · dispatcher 구조 변경 없음.                                                               |
| [315](315-table-data-grid-state-model.md) · [320](320-filter-bar-runtime-condition-builder.md) | **개정**: 범위에 든 Table 의 검색을 범위 트리의 조건으로 옮긴다 (사용자 답 3).                                                                  |
| [325](325-collection-runtime-store-three-layers.md)                                            | 전체 읽기 조건 (`loadsWhole`) 에 Chart 를 더한다 (F11 재현 시).                                                                                 |

### 레퍼런스 (2026-12-01 확인)

- **React Spectrum Charts** (공식 문서 12 쪽): 평평한 행 + `dimension` · `metric` · `color` (우리와 같다). 앱과 잇는 표면은 Bar · Line 의 `onClick` (Line: `(event, data) => void`), Chart 의 `hiddenSeries: string[]` · `highlightedSeries: string` (controlled) · `idKey`, Legend 의 `isToggleable` · `onClick(seriesName)`, `ChartPopover`. Area · Donut · Scatter 에는 `onClick` 이 없고, 「선택된 표식」 을 값으로 갖는 prop 은 없다.
- **reaviz** (`getting-started/data`): `{ key, data }` 중첩 모양 — 코드 API 용이고 collection 사슬과 무관하다. 데이터 모양은 가져오지 않는다.
- **RAC 선택** (설치본 — `concepts/multiSelection.ts` 가 d.ts 에 고정): `selectedKeys` · `defaultSelectedKeys` · `onSelectionChange` · `selectionMode` · `disallowEmptySelection`. Table · ListBox · GridList 등이 같은 concept 를 쓴다.
- BI 도구의 교차 필터 (표식을 누르면 다른 시각화가 걸러짐) 는 문서로 확인하지 않았다. 대안 C 의 근거로만 언급한다.

### Hard constraints

- **HC1 무변경**: 같은 유효 행 입력에서 새 prop 이 모두 비어 있으면 기존 Chart 의 scene · DOM · Canvas 가 지금과 같다 (snapshot · parity 차이 0). 유효 행 = 범위 조건과 전체 읽기를 적용한 뒤 Chart 가 받는 행. 그 행 자체가 바뀌는 두 수리 (Decision 9 · 10a) 는 HC1 의 대상이 아니고 G1 이 수리된 결과를 기대값으로 검사한다.
- **HC2 대칭**: 선택 기본값 · 숨김 기본값을 준 Chart 의 Canvas ↔ DOM 좌표 차이가 기존 parity 허용 범위 안.
- **HC3 프레임**: 표식 1,000 개 (scatter) 에서 선택 한 번이 layout 을 다시 풀지 않는다. 1× 에서 선택 프레임 p95 가 60Hz floor (16.7 ms) 안.
- **HC4 번들**: Builder · Preview initial 이 ADR-201 의 현재 상한 안. 선택 · 범례 토글 코드는 Chart 의 lazy chunk 에 둔다.
- **HC5 요청 수**: 범위 검색 한 번이 같은 조회를 두 번 보내지 않는다 (중복 요청 0 — ADR-325 의 보기마다 요청 하나). 전체 읽기에 필요한 후속 페이지 요청은 따로 센다.
- **HC6 D1 목록 고정**: 직접 다루는 속성 · 키 · 이벤트가 닫힌 목록과 일치함을 static test 가 대조한다.
- **HC7 마이그레이션 코드 0** (개발 단계 사용자 결정). 저장 계약 변경은 contract 한 번.

### Soft constraints

- 다른 세션의 reaviz 작업이 Chart 파일을 고치는 중이다. 구현은 그 뒤.
- Chart 종류 44 (기존 7 + family 37 — 2026-12-02 재대조, D6 `radialColumn`). 형태 · 범주 유무마다 표식 단위가 다르다.

## Alternatives Considered

### 대안 A: React Spectrum Charts 식 — 표식 `onClick` + 시리즈 prop

- 설명: Chart 에 `onClick(datum)` · `onMouseOver` 와 `hiddenSeries` · `highlightedSeries` 를 준다. 선택 상태는 두지 않는다 (누른 순간의 값만 변수에 쓴다). `!event` 에 `category` · `series` · `value` 인자를 새로 둔다.
- 위험: 기술(L) / 성능(L) / 유지보수(**H**) / 마이그레이션(L)
- 유지보수 HIGH 근거: 다른 collection 컴포넌트와 어휘가 갈린다. Table 의 `selectedKeys` 변수를 Chart 가 그대로 받을 수 없고 (`concepts/multiSelection.ts` 의 state 가 없다), 패널의 When · Do 목록이 Chart 만 다른 모양이 된다 (`deriveRegistry.ts` 의 state 파생 · `componentInteractionSpecs.ts` 의 concept 재사용 · `valueRef.ts` 의 `!item` 이 모두 빠진다). 레퍼런스 자체도 종류마다 표면이 다르다 (Area · Donut 에 `onClick` 없음).

### 대안 B: RAC 선택 concept 재사용 — 표식 = 항목 (채택)

- 설명: Chart 를 「표식의 collection」 으로 본다. `selectedKeys` · `defaultSelectedKeys` · `onSelectionChange` · `selectionMode` · `disallowEmptySelection` · `onAction` 을 주고 기존 `multiSelection` · `action` concept 를 등록한다. 표식의 key 와 항목 (`!item`) 은 행 정책이 정한다. 시리즈 숨김은 `hiddenSeries` state 로 따로 둔다.
- 위험: 기술(M) / 성능(M) / 유지보수(L) / 마이그레이션(M)
- 기술 MEDIUM: 기존 7 종류의 hover 단위 (범주 띠) 를 표식 단위로 통일해야 한다 (F10). 성능 MEDIUM: 선택이 scene 입력이라 재계산 범위를 좁혀야 한다 (HC3). 마이그레이션 MEDIUM: 행 key 변경 (F7) 이 Chart 의 뷰 상태 · 테스트 fixture 에 닿는다.

### 대안 C: state 없이 범위 조건으로만 — 표식을 누르면 FilterBar 범위에 조건 추가

- 설명: Chart 에 「누르면 거르기」 스위치 하나. 누른 표식의 범주 값을 같은 FilterBar 범위의 조건으로 넣는다 (ADR-320 `assign`). 변수 · 규칙 없이 교차 필터가 된다.
- 위험: 기술(L) / 성능(L) / 유지보수(M) / 마이그레이션(L)
- 한계: FilterBar 가 없는 화면, 거르기가 아닌 동작 (상세 페이지 이동 · Dialog 열기 · 다른 차트 강조) 을 만들 수 없다. 사용자 방향 「state 상태값으로」 와 다르다. 대안 B 위에서 규칙 하나 (When 실행 → Do 조건 추가 — ADR-320 Phase 5 capability) 로 같은 결과가 나온다.

### 대안 D: 표식을 catalog 노드로 — 행마다 항목 노드 반복 (ADR-310)

- 설명: 표식을 ListBoxItem 같은 항목 노드로 만들어 RAC collection DOM 을 그대로 쓴다. D1 예외가 필요 없다.
- 위험: 기술(**H**) / 성능(**C**) / 유지보수(H) / 마이그레이션(H)
- 근거: 표식 수천 개가 문서 record · DOM 요소가 된다. Chart 는 행마다 반복할 항목 노드가 없도록 설계됐고 (ADR-312 「collection 과의 경계」), 기하는 순수 함수 하나가 낸다 (ADR-194). 합친 표식 · 통계 표식 (box · histogram) 은 행과 1:1 이 아니다.

### Risk Threshold Check

| 대안 | HIGH+                                         | 판정                                      |
| ---- | --------------------------------------------- | ----------------------------------------- |
| A    | 유지보수 H                                    | 어휘 분리가 구조적 — 완화 수단 없음       |
| B    | 없음                                          | 통과                                      |
| C    | 없음                                          | 통과하나 범위가 부족 — B 의 규칙으로 흡수 |
| D    | 성능 C · 기술 H · 유지보수 H · 마이그레이션 H | 기각                                      |

HIGH 없는 대안이 있어 루프 추가 없음.

## Decision

**대안 B** 를 채택한다. 잔존 위험 (MEDIUM 셋) 은 Phase 0 의 종류별 단위 표 · 재계산 범위 측정 · contract 한 번으로 관리할 수 있다.

1. **선택 = RAC 이름.** Chart 에 `selectedKeys` · `defaultSelectedKeys` · `onSelectionChange` · `selectionMode` (`none` 기본 · `single` · `multiple`) · `disallowEmptySelection` · `onAction` 을 준다. 기존 `multiSelection` · `action` concept 를 Chart spec 에 등록한다 — 새 concept 를 만들지 않는다. 이름은 `ChartSelectionProps` 인터페이스에 고정한다 (Cascader · StepList 와 같은 방식).
2. **선택 단위 = 표식 대상 하나.** family 종류의 `ChartScene.targets` 를 기존 7 종류에도 낸다 (F10). 두 DOM host 가 같은 대상 모델로 hover · 키보드 · 선택을 한다. 형태별 단위는 breakdown §3 의 표가 정본이다. 다중 시리즈 종류는 대상이 지금 hover 단위 (직교 띠 · radar 부채꼴 · radial 고리 — family 도 같다, Phase 0 F18) 이고 선택은 그 안의 표식 부분이다 (breakdown §3.1).
3. **key 와 항목은 표식의 종류가 정한다.** 종류는 Chart 종류가 아니라 「지금 형태 (ADR-312 `ChartForm`) + 키 역할이 채워졌는가」 로 정한다 — 행 정책이 묶는 조건 (`families/rowPolicy.ts`) 과 같다. 형태별 표 (breakdown §3) 가 정본이다.
   - **row** (행 = 표식 — `row` 형태, 그리고 키 역할이 비어 묶지 않는 형태: 범주 없는 sparkline · beeswarm 의 점): key = 행 key (Decision 4). 항목 = 그 행.
   - **group** (같은 키 역할 값의 행을 합침 — 범주 있는 gauge 처럼 대상이 여럿인 경우 포함): key = 키 역할 값 (범주 · 시리즈). 항목 = 합친 행 (키 역할 열 + 더한 값). `!item.keys.<범주 열>` 이 값 하나를 준다.
   - **derived** (통계 표식 — 구간 막대): key = 표식 id. 항목 = 그 표식의 계산 값 (구간 시작 · 끝 · 개수). 원본 행은 `rows` 로 따라간다.
   - 대상이 하나뿐인 형태 (범주 없는 gauge · meter) 는 선택 없이 `onAction` 만 받는다.
4. **Chart 행의 key = key 열의 값 그대로** (F7). key 열은 `idKey` 역할 (이름은 React Spectrum Charts `Chart.idKey`), 비면 Table 과 같은 순서 — collection 의 key 필드 → `id` · `key` · `value` 열 → 행 번호 (`getItemKey`). Chart 는 중복 값에 번호를 붙이지 않는다 — 번호는 읽은 행 집합에 따라 달라져 같은 행을 가리키지 못한다. 같은 값의 행은 key 가 같고 같이 선택된다. 행 단위 연동은 key 열 값이 유일할 때만 보장한다: 중복이 있으면 Chart 가 진단 (warning) 을 내고, 행 번호만 key 인 경우도 보장 대상이 아니다. Table 과 변수를 같이 쓰려면 두 컴포넌트의 key 열이 같아야 한다 — Table 이 `fieldMap.value` 로 다른 열을 쓰면 Chart 의 `idKey` 를 그 열로 맞춘다. Table 의 key 계산과 기존 선택값은 바꾸지 않는다. key 열이 다르거나 유일하지 않으면 Chart 패널이 알린다. 묶은 보기의 결과 행은 묶음 열 값이 key 다.
5. **`!item` 은 Chart 의 모델에서 읽는다** (F8). collection 저장소가 아니라 그 Chart 가 그린 표식의 항목을 준다 — 표본 행으로 그린 (연결 안 한) Chart 에서도 같다. 항목의 필드 목록은 함수 하나 (역할 표에서 계산) 가 내고 runtime 과 패널의 값 고르기가 같이 읽는다 (F17).
6. **숨김 = `hiddenSeries` state, 값은 범례 항목의 identity.** `hiddenSeries` · `defaultHiddenSeries` · `onHiddenSeriesChange` 와 범례 토글 `legendToggle` (기본 꺼짐). 범례가 시리즈를 나열하면 값은 `seriesIdentity()` (`seriesConfig.key` 와 같다), 범주를 나열하면 (F13 — pie 조각 등) `["category", 범주 값]` 이고 그 범주를 격자에서 뺀다. 판정은 범례가 쓰는 함수 그대로다 (`legendColorsByCategory`). 연속 색 범례에는 토글이 없다. 이름은 React Spectrum Charts 를 따른다 (그쪽 Donut 도 조각이 series 다). 변경 callback 은 그쪽에 없어 composition 확장이다. Do 「숨기기 · 보이기 · 모두 보이기」.
7. **`highlight` 를 state 로.** 기존 prop 그대로, concept 의 state 로 올려 Do 가 쓴다 (「강조 · 강조 지우기」). 이벤트는 없다.
8. **칠은 scene 입력 하나.** 선택이 비어 있지 않으면 선택 밖 표식을 기존 neutral 색 자리 (`CHART_OTHERS_COLOR_INDEX` — `highlightGrid.ts`) 로 칠한다. 두 번째 파생식 (opacity · color-mix) 을 만들지 않는다 (ADR-297). 숨긴 시리즈는 격자에서 뺀다 (범례 항목은 흐리게 남긴다). Canvas 는 `defaultSelectedKeys` · `defaultHiddenSeries` 를 그리고, 실행 중 변화는 Preview · Publish 의 것이다.
9. **전체 읽기는 조회의 상태로 판정한다** (F11). Chart 가 읽는 조회마다 셋 중 하나다 — 끝남 (`answerComplete` — total 충족 · 선언한 페이지의 마지막), 더 읽을 수 있음 (다음 cursor · 페이지가 있다 — 상한까지 읽는다), 끝을 알 수 없음 (total 도 페이지 선언도 없다). 서버가 묶기 · 집계를 끝냈는지와 무관하다. 「끝을 알 수 없음」 을 전체로 읽지 않는다 (ADR-325 사용자 결정 2026-11-27 「근거가 없으면 `complete` 이 아니다」) — 상한을 넘은 경우와 함께 사용자 결정 2 를 따른다.
10. **범위 조건과 검색 (ADR-315 · 320 개정).** (a) 로컬 행을 읽는 Chart 의 `"records"` 읽기에 범위 조건을 적용한다 (F4) — 서버가 이미 조건을 적용한 응답 (`served.state`) 은 다시 거르지 않는다. 검색만이 아니라 범위의 모든 조건에 해당한다. (b) FilterBar 범위에 든 Table 의 검색은 범위 트리의 root 조건 (`table-search`) 이 되어 같은 범위의 Chart · 목록이 따라간다. 범위에 들지 않은 Table 은 지금대로 자기 상태에 둔다. (c) 그 조건은 Table 의 일치 방식 (`searchMatch`) 을 실행 전용 필드로 싣는다 — 범위 트리를 읽는 정규화 (`filterScope.ts` `conditionOf`) 가 `table-search` 조건에서만 그 필드를 남기고, 행 테스트로 옮기는 단계 (`rowTests.ts`) 가 `ViewRowTest.search` 로 넘긴다. `ndl` 이 `needle` 을 찾는 동작이 남는다. 서버 요청에는 싣지 않는다 (지금의 `searchParam` 정책). 순위 정렬은 Table 만 한다 (F15). (d) 검색 조건은 주소 · 저장소에 기록하지 않고 복원하지 않는다 — 「검색은 기억하지 않는다」 를 유지한다 (F16). (e) 「모든 목록이 받는 항목만」 판정 (`catalogJudgeFilterItems`) 을 그대로 지난다 — 검색 열이 없는 목록 (묶은 보기의 Chart) 이 범위에 있으면 「적용하지 못한 조건」 으로 센다.
11. **D1 예외 목록.** 직접 다루는 것은 breakdown §6 의 목록으로 닫는다 — 대상 이동 (이미 있음) · Enter (실행) · Space (선택) · Esc (선택 지우기 — 범위 선택이 먼저) · 포인터 클릭 · 선택 상태의 ARIA. 구현 Phase 끝에 `ssot-hierarchy.md` §1 에 적고 static test (`adr327D1List.static.test.ts`) 가 대조한다.
12. **그대로 두는 것.** brush · zoom · `syncId` (ADR-306 Phase 6), 데이터 모양 (행 + 역할), 보기 · 계산 열 경로, Table 의 정렬 · 열 조각.
13. **대상은 툴팁과 따로 만든다** (F14). 선택이 켜져 있거나 (`selectionMode` ≠ `none`) `onAction` 규칙이 있으면 `showTooltip` 이 꺼져도 대상을 낸다 — DOM host 가 scene 계산에 그 사실을 입력으로 준다. 툴팁 상자를 그릴지는 host 가 `showTooltip` 으로 따로 가른다.

기각 사유:

- **A**: 어휘가 Chart 만 달라져 Table 과 변수를 같이 쓸 수 없다. 사용자 답 2.
- **C**: FilterBar 없는 화면과 거르기 밖 동작을 못 만든다. B 의 규칙 하나로 같은 결과.
- **D**: 표식을 노드로 만들면 성능 · 설계 전제 (ADR-194 · 312) 가 무너진다.

> 구현 상세: [327-chart-interaction-surface-selection-state-breakdown.md](../design/327-chart-interaction-surface-selection-state-breakdown.md)

### 사용자 결정 (6건 — 그 Phase 에 닿을 때 묻는다)

| #   | 결정                                                                                                                                                                                                                            | 권장                                                                                                                                                                                                   | Phase |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :---: |
| 1   | 다중 시리즈 종류의 선택 단위 — 표식 하나 (범주 × 시리즈) / 범주 띠 전체                                                                                                                                                         | **확정 2026-12-02: 표식 하나** — 「영업 · 2분기」 를 가리킬 수 있다                                                                                                                                    |   0   |
| 2   | 전부 읽지 못한 조회의 Chart (상한 초과 · 끝을 알 수 없는 응답) — 거부 + 알림 / 받은 행을 그리고 「일부만」 표시                                                                                                                 | **확정 2026-12-02: 권장안** — 상한 초과 = 그 Chart 만 거부 + 알림 (Table 과 같음, 이웃 목록은 그대로). 끝을 알 수 없음 = 받은 행 + 「일부만일 수 있음」 알림                                           |   1   |
| 3   | 선택의 칠 — 선택 밖을 neutral 로 (강조와 같은 자리) / 선택 표식에 테두리                                                                                                                                                        | **확정 2026-12-02: neutral** — 선택 밖을 강조와 같은 neutral 자리로, 새 칠 규칙 0                                                                                                                      |   2   |
| 4   | 보조기기 표현 — listbox 패턴 (`aria-activedescendant` + 가리킨 · 고른 항목만 option) / 알림 영역만 (Phase 0: 대상 = 띠 · 선택 = 띠 안 부분이라 2 차원 — 부분을 한 줄 순서로 둔 listbox / grid 패턴도 같이 묻는다, breakdown §6) | **확정 2026-12-02: listbox · 한 줄 순서** — 그림 영역 = `role="listbox"`, 표식 = option (가리킨 · 고른 것만 낭독 전용 요소). 방향키는 표식을 띠 순서 → 시리즈 순서로 한 칸씩. VoiceOver 청취 확인 포함 |   3   |
| 5   | 범위 검색의 대상 열 — Table 의 검색 열 그대로 / 범위 안 모든 목록의 공통 열                                                                                                                                                     | **확정 2026-12-02: Table 의 검색 열 그대로** — 판정은 기존 규칙이 한다. 추가 확정: 검색은 Table 검색 칸에만 (칩 아님) · 범위당 검색 하나 공유                                                          |   5   |
| 6   | live 확인 범위 — 44 종류 전부 / family 마다 대표 + 행 정책 셋                                                                                                                                                                   | **확정 2026-12-02: 대표** — family 마다 대표 + 행 정책 셋, 대시보드 · 목록 상세 두 페이지에서 양방향. 단위 표는 fixture 가 전 종류를 고정한다                                                          |   6   |

## Risks

| ID  | 위험                                                                                                          | 심각도 | 대응                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------- | :----: | ----------------------------------------------------------------------------------------------------------------------- |
| R1  | 기존 7 종류의 대상 통일이 Recharts hover · 키보드 (`accessibilityLayer`) 와 겹쳐 가리키는 대상이 둘이 된다    |  MED   | Phase 0 시제품 — 한 host 에서 대상 모델 하나만 켠다. G2                                                                 |
| R2  | 선택마다 scene 전체를 다시 계산해 표식이 많은 종류에서 프레임이 밀린다                                        |  MED   | 선택 · 숨김은 layout 뒤 단계의 입력. HC3 측정 G2                                                                        |
| R3  | 행 key 변경이 Chart 뷰 상태 (창 · 확대) · `ChartTarget.rows` · 테스트 fixture 를 깬다                         |  MED   | `rows` 는 행 번호 그대로, key 는 새 필드. HC1 snapshot G1                                                               |
| R4  | `sum` 표식의 key (키 역할 값) 가 데이터 갱신 · 예산 (others 묶음 · 창) 뒤에 사라져 선택이 떠 있다             |  MED   | 사라진 key 는 선택에서 빼지 않고 그리지만 않는다 (RAC 와 같다). others 묶음은 선택 대상에서 뺀다. G2                    |
| R5  | 범위 검색으로 옮기면 서버가 검색을 못 받는 목록이 범위에 있을 때 Table 검색까지 막힌다                        |  MED   | 판정이 거부하면 지금처럼 Table 자기 조건으로 남긴다 (범위에 올리지 않음) + 알림. G5                                     |
| R6  | brush 의 클릭 (범위 지우기) · Esc 와 선택의 클릭 · Esc 가 겹친다                                              |  LOW   | 순서 고정 — 범위가 있으면 범위가 먼저. breakdown §6                                                                     |
| R7  | D1 목록 밖 속성이 구현 중 늘어난다                                                                            |  LOW   | HC6 static test                                                                                                         |
| R8  | 다른 세션의 reaviz 작업과 같은 파일 (`types.ts` · `Chart.binding.ts` · host) 충돌                             |  LOW   | 착수 조건 — 그 작업 커밋 뒤                                                                                             |
| R9  | Table 과 Chart 의 key 열이 다르거나 (`fieldMap.value` ≠ `idKey`) key 열 값이 유일하지 않아 선택이 맞지 않는다 |  MED   | 값 그대로의 key (번호 없음) · 중복 진단 · Chart 패널 안내 (Decision 4) · G3 live 에 key 열이 다른 Table 과 중복 값 사례 |
| R10 | 로컬 Chart 에 범위 조건을 적용하면 (Decision 10a) 지금 FilterBar 를 쓰는 화면의 Chart 그림이 바뀐다           |  MED   | ADR-320 이 뜻한 동작으로 고치는 것 — CHANGELOG Fixed 에 적고 G1 프로브로 고정                                           |

잔존 HIGH 위험 없음.

## Gates

잔존 HIGH 위험 없음. Phase 종결 조건은 아래 표로 둔다 (집행 = 로컬 테스트 · pre-push). 측정 조건 (대상 출처 · 불리한 경우 · 대조군 · oracle) 은 breakdown §8 이 정한다.

| Gate | 시점    | 통과 조건                                                                                                                                                                                                                                                                                                                                                                           | 실패 시 대안                                                                                                       |
| ---- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| G0   | Phase 0 | F1 ~ F17 재대조 · 리뷰 round 1 프로브 4 를 저장소 테스트로 · 44 종류 단위 표 fixture · R1 시제품 go                                                                                                                                                                                                                                                                                 | no-go 면 Decision 2 를 host 별 단위로 좁혀 재검토                                                                  |
| G1   | Phase 1 | 행 key (원복 RED — `idKey` · 기본 순서 · 중복 값은 번호 없이 같은 key + 진단) · `!item` Chart 모델 · HC1 (같은 유효 행 입력에서 snapshot 차이 0). 유효 행이 바뀌는 두 수리는 수리된 결과가 기대값이다: 로컬 Chart 의 범위 조건 (같은 범위 Table 이 보이는 행과 같은 행 — 6 → 1) · 조회 상태 (cursor 있는 집계 조회는 두 페이지 모두 · 끝을 알 수 없는 응답은 전체로 읽지 않고 표시) | key 를 새 필드로만 추가                                                                                            |
| G2   | Phase 2 | 선택 · 숨김 scene 입력 · parity (HC2) · HC3 p95 · **host 교체 (Phase 0 R1 이 넘김)**: Recharts `Tooltip` · `accessibilityLayer` 를 끄고 공용 대상 hook 으로 그린 기존 7 종류 (2 시리즈 bar · scatter 의 점 · pie 조각 포함) 에서 hover · 방향키 · 툴팁이 지금과 같다 (`selectionMode: none` — HC1)                                                                                  | 재계산 범위 축소 (표식 칠만 갱신) · host 교체가 다르면 Decision 2 를 host 별 단위로 좁혀 재검토 (G0 의 no-go 대안) |
| G3   | Phase 3 | When · Do live (선택 → 변수 → Table, Table → 변수 → Chart — key 열이 다른 Table · key 열 값이 중복인 collection 포함) · 툴팁을 끈 Chart 의 클릭 · Enter · 패널에서 계산 표식의 `!item` 필드를 골라 실행 · 키보드 · HC6 · VoiceOver 사용자 확인                                                                                                                                      | 보조기기 표현을 알림 영역으로                                                                                      |
| G4   | Phase 4 | 범례 토글 · `hiddenSeries` · `highlight` Do live · pie 에서 한 조각만 숨김 (나머지 유지) · parity                                                                                                                                                                                                                                                                                   | —                                                                                                                  |
| G5   | Phase 5 | 범위 검색 — Table 검색이 같은 범위 Chart 에 적용 · fuzzy 일치 유지 (실제 `assign` 을 거친 트리로 비교) · 검색어가 주소 · 저장소에서 복원되지 않음 · HC5 중복 요청 0 · R5 거부 경로                                                                                                                                                                                                  | 범위에 올리지 않고 Table 조건 유지                                                                                 |
| G6   | Phase 6 | 패널 · 코드 뷰 · HC4 번들 · 규칙 문서 (D1 예외) · 대시보드 밖 페이지 포함 양방향 live                                                                                                                                                                                                                                                                                               | —                                                                                                                  |

### Live Exercise

Phase 별 live 는 Status 의 Phase 블록과 breakdown §10 에 있다 (Phase 1 ~ 5 — `adr327-p1-live.mjs` … `adr327-p5-live.mjs`). 아래는 종결 live (Phase 6, 2026-12-02 · 실행자 Playwright — 사용자 confirm 아님).

`apps/builder/scripts/adr327-p6-live.mjs` **13/13** (Playwright Chrome headless · throttle 없음 · Builder 5173 새 프로젝트 → Publish 새 창). Users 6 행 하나를 읽는 두 페이지.

- **Builder Design 패널**: `idKey = type` scatter → 「key 값 중복」 · 「Table 은 id, Chart 는 type」 안내 · 끝을 알리지 않는 endpoint 의 Chart → 「일부만일 수 있음」 안내 · 검색 열 하나가 역할 이름 (`label`) 인 범위 Table → 검색 안내 (그 열 이름), 모든 열이 필드인 Table · 평범한 bar 는 안내 없음.
- **대시보드 「/」** (FilterBar 범위 = Table + Chart 여덟): 대표 일곱 (bar · scatter · barList · histogram · gauge · heatmap · sankey) 을 키보드 (방향키 → Space) 로 하나씩 골라 option 하나가 선택되고 규칙이 변수에 쓴다 — listbox 이름 (「Bar Chart」 …) · option 이름 (「C, Value 110, Share 52.4%」 …) 은 접근성 속성에서 읽었다. Chart → Table: barList (sum) 선택 → Table 이 그 type 의 두 행 · scatter (each) 선택 → 다른 Table 의 그 행이 선택 · histogram (sample) 선택 → 그 구간의 수. Table → Chart: 행 User 5 → map (geo · each) 의 option 하나가 선택 · 보기 조건 bar 가 type C 의 두 행. 범위 검색 「User 2」 → 범위의 Chart 여덟이 한 행, 범위 밖 Chart · Table 은 그대로.
- **목록 상세 「/detail」**: 목록 Table 의 User 3 행 → 상세 글자 · 상세 bar 한 행. pie 조각 선택 → 목록 Table 이 그 type 의 두 행.
- page error 0.

확인하지 못한 것: VoiceOver 로 듣는 확인 (사용자 결정 2026-12-02 「속성 확인으로 갈음」 — 접근성 속성까지만 봤다) · 범위가 검색을 받지 않는 경우 (묶은 보기 Chart — R5) 의 패널 안내는 없다 (실행은 Phase 5 live 가 확인).

## Consequences

### Positive

- Table · 목록 · Chart 가 같은 선택 어휘와 같은 변수를 쓴다. 규칙 하나로 양방향 연동이 된다.
- Chart 가 Interactions 패널에 다른 collection 컴포넌트와 같은 모양으로 나온다.
- 두 DOM host 의 hover · 키보드 대상이 하나로 통일된다.
- 범위 검색으로 「표에서 찾으면 차트도 같이 좁혀진다」 가 설정 없이 된다.

### Negative

- Chart 에 D1 예외 목록이 생긴다 — RAC 가 주지 않는 선택 · 키를 직접 유지한다.
- 저장 계약 +1 (새 prop).
- ADR-315 · 320 의 「검색은 Table 조각」 결정을 고친다. 범위에 든 Table 과 아닌 Table 의 검색 경로가 둘이 된다.
- 기존 7 종류의 대상 모델을 다시 만든다 (Recharts hover 와 정합을 맞추는 작업).
