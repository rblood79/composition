# ADR-354 구현 상세 — 패널 묶음의 자리

> 본문: [ADR-354](../354-panel-clusters-share-room-no-overlap.md). 코드 위치 · 측정값은 `74e0631986` (2026-12-25) 기준이다.

## 1. 현재 구조와 측정

### 구조

- 저장 형식 `PanelWorkspaceLayoutV4` — 묶음 (`clusters[]`) 마다 `placementZone` 하나, 열 (`columns[]`, 최대 2) 과 행 (`rows[]`). zone 하나에 묶음 하나.
- 배치와 맞춤이 나뉘어 있다 — store 와 `panelWorkspaceRuntime.ts` 의 `arrangedLayout` 이 사용자가 놓은 배치를, `layout` 이 그것을 창에 맞춘 결과를 가진다.
- 맞춤: `normalizePanelWorkspaceLayoutV4(layout, registry, surface, { fit })` 의 끝에서 묶음마다 `moveRowsThatCannotFit(cluster, …, surface)` → `fitClusterToSurface(cluster, …, surface)`. 둘 다 `surface` 는 작업 영역 전체다.
- 위치: `solvePanelWorkspaceLayoutV4` 가 묶음마다 `panelWorkspaceZoneOrigin(zone, surface, { width, height })` + `originOffset`.
- 쌓임: `clusterFocusOrder` 의 순서가 z-index (`PanelWorkspace.tsx` `frameZIndex`). 순서를 바꾸는 곳은 `panelWorkspacePolicyV4.ts` 의 패널 열기와 `panelWorkspaceZoneDrop.ts` `insertPanelInZone` 둘뿐이다 — 누르는 것으로는 바뀌지 않는다.
- 놓기: `zoneIsAvailable` 은 그 zone 에 보이는 패널이 없을 때만 zone 을 내준다. 같은 변의 다른 zone 에 묶음이 있는지는 보지 않는다.
- 등록 패널 11개 — 왼쪽 rail 6 (탐색기 · 컴포넌트 · 데이터 · 테마 · 설정 · 사이트), 오른쪽 rail 5 (AI · 속성 · 이벤트 · 기록 · 코드). 아래 rail 은 비어 있다. 기본 높이 320 ~ 600, 최소 높이 160 (데이터 320), 데이터 패널의 기본 폭 · 최대 폭과 사이트 · 코드 패널의 최대 폭이 `100%` (작업 영역 폭).

### 측정

하니스는 실제 solver · runtime 을 쓰고 등록값은 `panelConfigs.ts` 의 값을 옮겼다. 겹침 판정은 solver 가 낸 frame 사각형의 교차 면적을 하니스가 따로 계산한다. 조건: node (vitest), 작업 영역 = 창 − rail 96 × 창 − 52.

**zone 쌍** — 컴포넌트 (228×520) 와 속성 (228×520) 을 여덟 zone 중 두 곳에 하나씩, 28 쌍:

| 작업 영역 | 겹침 | 겹치는 쌍 (가려지는 비율)                                                                                          |
| --------- | :--: | ------------------------------------------------------------------------------------------------------------------ |
| 1184×668  |  7   | 위 + 가운데 86% (왼쪽 · 오른쪽 변) · 가운데 + 아래 86% (왼쪽 · 오른쪽 변) · 위 + 아래 72% (왼쪽 · 가운데 · 오른쪽) |
| 1344×848  |  7   | 68% · 68% · 37%                                                                                                    |
| 1604×1000 |  7   | 54% · 54% · 8%                                                                                                     |
| 1824×1028 |  7   | 51% · 51% · 2%                                                                                                     |
| 2464×1388 |  4   | 17% · 17% · 0                                                                                                      |

가로로 나란한 쌍 (왼쪽 위 + 위 등) 은 폭 228 에서는 겹치지 않는다 — 작업 영역 폭이 `2 × 228 + 228 = 684` 보다 넓기 때문이다.

**실제 저장 배치** (속성 = 오른쪽 위, 컴포넌트 = 오른쪽 가운데, 작업 영역 폭 1604):

| 작업 영역 높이 | 속성 y ~ 끝 | 컴포넌트 y ~ 끝 | 겹침               |
| :------------: | :---------: | :-------------: | ------------------ |
|      1600      |   0 ~ 520   |   540 ~ 1060    | 없음               |
|      1052      |   0 ~ 520   |    266 ~ 786    | 254                |
|      652       |   0 ~ 520   |    66 ~ 586     | 454                |
|      512       |   0 ~ 512   |     0 ~ 512     | 같은 사각형 (전부) |

**rail 여닫기만** — 왼쪽 패널 부분집합 (63) × 오른쪽 패널 부분집합 (31) = 1,953 조합, 끌기 없음:

| 작업 영역 | 묶음끼리 겹침 | 그중 데이터 패널 없이 | 한 패널이 99% 이상 가려짐 |
| --------- | :-----------: | :-------------------: | :-----------------------: |
| 1184×668  |      248      |           0           |            209            |
| 1344×848  |      248      |           0           |            227            |
| 1604×1000 |      248      |           0           |            223            |
| 1824×1028 |      217      |           0           |            147            |
| 2464×1388 |      124      |           0           |            120            |

예: 데이터 + 속성 = 데이터 `0,0 1604×520` · 속성 `1376,0 228×520` (속성 전체가 데이터 패널과 같은 자리).

**맞춤 비용** — `solvePanelWorkspaceLayoutV4` 5,000회 (예열 2,000회 뒤): 묶음 8 · 패널 11 은 p50 0.0137 · p95 0.0172 · p99 0.0450 ms, 기본 두 묶음은 p50 0.0084 · p95 0.0109 ms.

### 분리 전제의 확인

- 저장 형식을 바꾸지 않아도 된다 — 자리는 `(배치, 등록값, 작업 영역)` 만으로 계산된다. 맞춤 함수 둘은 이미 `surface` 를 인자로 받는다.
- ADR-186 의 다른 계약과 부딪히지 않는다 — zone 하나에 묶음 하나, rail 소속, 놓기 후보 판정은 자리와 무관하다. 바뀌는 것은 결정 8 과 Hard Constraint 6 중 가운데 zone 의 기준점뿐이다.
- ADR-922 의 계약 (끄는 동안 DOM 조회 0 · 프레임당 맞춤 1회) 은 자리 계산이 순수 함수라 유지된다.

## 2. 작업 영역 전체를 묶음의 자리로 쓰는 곳

G0 에서 이 목록을 전수 확정한다 (아래는 `surfaceRect.width` · `surfaceRect.height` 를 직접 읽는 함수).

| 파일                        | 함수                                                       | 쓰는 뜻                                              | 단계 |
| --------------------------- | ---------------------------------------------------------- | ---------------------------------------------------- | :--: |
| `panelWorkspaceLayoutV4.ts` | `normalizePanelWorkspaceLayoutV4` (맞춤 반복)              | 묶음마다 맞출 크기                                   |  1   |
| `panelWorkspaceLayoutV4.ts` | `moveRowsThatCannotFit`                                    | 열에 행이 들어가는지 · 옆 열로 넘길지                |  1   |
| `panelWorkspaceLayoutV4.ts` | `fitClusterToSurface`                                      | 열 폭 · 행 높이를 줄일 한도                          |  1   |
| `panelWorkspaceLayoutV4.ts` | `solvePanelWorkspaceLayoutV4` · `panelWorkspaceZoneOrigin` | 묶음의 위치                                          |  1   |
| `panelWorkspacePolicyV4.ts` | `markOverflowRow`                                          | 연 패널이 그 열에 자리가 있는지 (「자리 없이 열림」) |  2   |
| `panelWorkspacePolicyV4.ts` | `fillRoomLeftByClosing`                                    | 닫아서 생긴 자리에 들어가는 패널                     |  2   |
| `panelWorkspacePolicyV4.ts` | `shortOfOwnHeights`                                        | 다시 열 때 덜 눌리는 쪽 비교                         |  2   |
| `panelWorkspacePolicyV4.ts` | `rowBounds` · `columnBounds`                               | 경계 끌기에서 행 높이 · 열 폭의 한도                 |  2   |
| `panelWorkspacePolicyV4.ts` | `resizePanelWorkspaceBoundaryV4`                           | 묶음 바깥 변을 끌 때 남은 공간 · `originOffset`      |  2   |
| `panelWorkspaceZoneDrop.ts` | `rowEdgeFits` · `columnEdgeFits`                           | 패널의 변에 놓을 수 있는지                           |  2   |
| `panelWorkspaceZoneDrop.ts` | `zoneForPoint` · `pointInsideExpandedZone`                 | 포인터가 가리키는 zone — 자리와 무관, 그대로         |  —   |
| `panelWorkspaceRuntime.ts`  | `arrangementOf` (`resized` · `asShown`)                    | 맞춘 화면을 배치로 되돌릴 때의 크기 비교             |  2   |
| `PanelWorkspace.tsx`        | `PanelWorkspaceSharedSplitter` · `SnapshotPanelFrame`      | separator 가 알리는 범위 · 크기 조절 한도            |  2   |
| `PanelWorkspace.tsx`        | `PanelSnapGuide`                                           | 놓기 안내선 위치 — 자리와 무관, 그대로               |  —   |

기본 자리가 아닌 묶음은 지금 「자리 없이 열림」 처리를 받지 않는다 (`panelWorkspacePolicyV4.ts` — `cluster.placementZone === PANEL_WORKSPACE_DEFAULT_ZONE_BY_RAIL[side]` 일 때만 `markOverflowRow`). 2단계에서 이 조건을 넓힐지는 G0 에서 측정해 정한다 — 넓히지 않아도 겹침 0 에는 영향이 없다.

## 3. 자리 모델

### 용어

- **세로 줄**: 왼쪽 변 (`top-left` · `left` · `bottom-left`), 가운데 (`top` · `center` · `bottom`), 오른쪽 변 (`top-right` · `right` · `bottom-right`). 한 줄에 보이는 묶음은 최대 셋.
- **자리 (room)**: 한 묶음이 맞춤에서 쓸 수 있는 사각형. 지금은 언제나 작업 영역 전체다.
- 묶음 사이 간격은 패널 사이 간격과 같은 4 (`PANEL_WORKSPACE_GAP`).

### 세로 자리 (1단계)

입력은 배치 · 등록값 · 작업 영역뿐이다. 맞춘 결과를 다시 입력으로 쓰지 않는다 (Hard Constraint 5).

1. 묶음마다 혼자일 때의 높이를 구한다 — 지금의 맞춤을 작업 영역 전체에 대해 한 결과다.
2. 한 세로 줄의 높이 합 + 간격이 작업 영역 높이 이하면 크기는 그대로 두고 위치만 정한다.
   - 위 zone: 위에 붙인다.
   - 아래 zone: 아래에 붙인다.
   - 가운데 zone: 가운데에 두되 위 묶음의 끝 + 간격보다 위로, 아래 묶음의 시작 − 간격보다 아래로 가지 않게 한다.
3. 넘치면 높이를 나눈다 — 한 열 안의 행을 줄이는 함수 (`fitTrackSizes`) 와 같은 규칙이다: 최소 높이까지 줄이고, 최소로도 안 들어가면 같은 비율로 더 줄인다. 줄이는 순서는 사용자 결정 2.
   - 묶음의 최소 높이 = 보이는 열마다 (행 최소 높이의 합 + 간격) 중 큰 값.
4. 묶음을 받은 높이에 다시 맞춘다 — `moveRowsThatCannotFit` · `fitClusterToSurface` 에 작업 영역 대신 자리를 넘긴다. 받은 높이에 행이 최소로도 안 들어가면 지금처럼 옆 열로 넘어간다.
5. 위치는 자리 안에서 zone 기준점을 따른다.

겹침 0 의 근거: 3 · 4 를 거친 묶음의 높이는 받은 높이 이하이고 받은 높이의 합 + 간격은 작업 영역 높이 이하다. 한 변에 묶음이 하나면 2 에서 끝나고 자리가 작업 영역 전체라 지금과 같다 (Hard Constraint 4).

### 가로 자리 (3단계 — 사용자 결정 1)

세로 자리가 정해진 뒤, 서로 다른 세로 줄의 두 묶음이 세로로 걸치면 (y 범위가 교차하면) 폭을 나눈다.

- 왼쪽 변 묶음은 왼쪽에, 오른쪽 변 묶음은 오른쪽에 붙고, 가운데 줄 묶음은 가운데에 두되 이웃에 닿는 만큼만 밀린다.
- 걸치는 묶음들의 폭 합 + 간격이 작업 영역 폭 이하면 그대로다. 넘치면 최소 폭 (보이는 열의 최소 폭 합 + 간격) 까지 줄이고, 그래도 넘치면 같은 비율로 줄인다.
- 한 묶음이 여러 묶음과 걸치면 그중 가장 좁게 허용된 폭을 쓴다. 걸치지 않는 묶음은 서로 제한하지 않는다.
- 폭을 줄이면 묶음을 다시 맞추지만 높이는 바뀌지 않는다 (행 높이는 폭에 기대지 않는다) — 세로 자리를 다시 계산하지 않아도 된다. G0 에서 이 가정을 코드로 확인한다.

예 (작업 영역 1604): 데이터 + 속성 → 데이터 1372 · 속성 228. 속성을 닫으면 데이터 1604.

### 정책이 쓰는 자리 (2단계)

정책 함수는 조작 직전 화면의 자리를 받는다.

- **열기** (`markOverflowRow`): 그 열에 자리가 있는지를 묶음의 자리 높이로 본다. 같은 변에 다른 묶음이 있으면 그만큼 일찍 옆 열로 선다 — 이웃 묶음을 누르지 않는 쪽이 먼저다.
- **닫을 때 채우기** (`fillRoomLeftByClosing`) · **다시 열기** (`shortOfOwnHeights`): 눌림 계산의 기준 높이를 자리로 바꾼다.
- **경계 끌기** (`rowBounds` · `columnBounds` · `resizePanelWorkspaceBoundaryV4`): 한도를 자리로 바꾼다. 묶음 바깥 변을 이웃 묶음 쪽으로 끌면 이웃 앞에서 멈춘다 — 이웃을 밀지 않는다 (이웃의 배치를 바꾸지 않기 위해서다).
- **놓기 판정** (`rowEdgeFits` · `columnEdgeFits`): 놓을 묶음의 자리로 본다.
- **배치로 되돌리기** (`arrangementOf`): 이웃 때문에 줄어든 높이 · 폭을 배치의 값으로 저장하지 않는다 — 지금 창 때문에 줄어든 값을 다루는 방식과 같다.
- **separator** (`PanelWorkspaceSharedSplitter`): 알리는 최대값을 자리로 바꾼다.

### `originOffset`

묶음의 바깥 변을 끌면 zone 기준점에서 벗어난 만큼을 `originOffset` 으로 저장한다. 자리 계산에서는 이동값을 묶음이 차지하는 범위에 넣는다 (위 zone 묶음이 아래로 40 내려가 있으면 그 줄에서 차지하는 높이는 묶음 높이 + 40). 자리가 모자라면 이동값부터 줄인다 — 화면에서만이고 저장된 이동값은 그대로다. G0 에서 `originOffset` 이 실제로 생기는 조작과 값의 범위를 확인한다.

## 4. 단계

### Phase 0 — 기준선 (제품 코드 변경 0)

- §2 목록 전수 확정 (`surfaceRect` 를 넘겨받아 다시 넘기는 함수 포함).
- 겹침 측정 하니스를 저장소 테스트로 옮긴다 — `apps/builder/src/builder/layout/panelWorkspaceClusterRooms.test.ts` (가칭). 지금 수치는 통과 조건이 아니라 기록으로 남기고, 1단계에서 「겹침 0」 단언으로 바꾼다.
- 짝 대조 하니스 준비 — 변경 전 코드 사본과 변경 뒤 코드가 같은 조작열을 각자 runtime 에서 돌린다 (`.agent/memory/panel-workspace-arrangement-vs-fit.md` 의 하니스 조건을 따른다).
- 가로 자리의 가정 (폭이 줄어도 높이가 그대로) · `originOffset` 범위 확인.
- 사용자 결정 2 · 3 확인. 결정 1 은 3단계 전까지.
- Gate: G0.

### Phase 1 — 세로 자리 (맞춤 · 위치)

- 새 모듈 `panelWorkspaceClusterRooms.ts` — `(배치, 등록값, 작업 영역) → 묶음별 자리`.
- `normalizePanelWorkspaceLayoutV4` 의 맞춤 반복과 `solvePanelWorkspaceLayoutV4` 가 자리를 쓴다.
- 정책 함수는 그대로다 (작업 영역 전체를 본다).
- 테스트: zone 쌍 28 × 창 5, 세 묶음 한 줄, 두 열 묶음, 최소 높이 미만 창, 가운데 zone 의 밀림, 한 변 한 묶음 = 변경 전과 동일, 두 번 맞춤, 줄였다 키우기.
- Gate: G1.

### Phase 2 — 정책 정렬

- §2 의 2단계 함수들이 자리를 받는다. runtime 이 조작 직전의 자리를 계산해 넘긴다.
- 테스트: 같은 변에 묶음 둘인 상태에서 열기 · 닫기 · 다시 열기 · 행 경계 · 열 경계 · 묶음 바깥 변 끌기 · 패널 옆 변에 놓기 · zone 에 놓기, 조작 뒤 높은 창에서 원래 크기.
- Gate: G2.

### Phase 3 — 가로 자리 (사용자 결정 1 = 넣는다)

- `panelWorkspaceClusterRooms.ts` 에 가로 자리를 더하고 `fitClusterToSurface` 의 폭 한도가 자리를 쓴다.
- 데이터 패널 폭에 기대는 기존 테스트 · live 기대값을 새 값으로 고친다 (Hard Constraint 4 의 예외).
- Gate: G3.

### Phase 4 — 실제 Builder · 문서

- live 스크립트 (`apps/builder/scripts/endpoint-auth-stored-panel-arrangement-live.mjs`) 에 확인 추가 — 같은 변 두 zone 에 놓기, 창 높이 줄이기, 새로고침, 닫았다 열기, (3단계가 있으면) 데이터 + 속성.
- evaluator 독립 확인, `pnpm run codex:preflight`.
- ADR-186 본문에 결정 8 대체 표기, 변경 기록 조각, ADR 상태 메모.
- Gate: G4.

### 규모

- 신규 2 (자리 모듈 · 그 테스트), 변경 소스 5 (`panelWorkspaceLayoutV4.ts` · `panelWorkspacePolicyV4.ts` · `panelWorkspaceZoneDrop.ts` · `panelWorkspaceRuntime.ts` · `PanelWorkspace.tsx`), 변경 테스트 4 ~ 6, live 스크립트 1, 문서 4.
- 저장 형식 · 문서 스키마 · 명령 변경 0.

## 5. 측정 설계 ([measurement-validity](../../../.claude/rules/measurement-validity.md) §1)

| 질문             | 이 ADR 의 Gate 에서                                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Q1 대상의 출처   | 등록값은 `panelConfigs.ts` 의 실제 값, 배치는 실제 Builder 에서 저장한 것 1건 + 생성한 것. 생성한 배치는 범위를 넓히는 용도이고 「얼마나 자주 겹치는가」 의 근거로 쓰지 않는다 |
| Q2 불리한 경우   | 최소 높이 미만 창 · 한 줄에 묶음 셋 · 두 열 묶음 · `originOffset` 이 있는 묶음 · 데이터 패널 100% 폭 · 자리 없이 열린 패널이 있는 배치를 반드시 포함한다                       |
| Q3 대조군        | 변경 전 코드 사본과 변경 뒤 코드를 같은 조작열로 짝 대조한다 — 한 변 한 묶음 조작열은 화면이 같아야 하고, 그 밖의 차이는 전부 분류한다                                         |
| Q4 소비 경로     | G4 에서 실제 Builder 의 패널 DOM 사각형 (`getBoundingClientRect`) 으로 겹침을 본다 — solver 결과가 화면까지 가는지 확인                                                        |
| Q5 oracle 독립성 | 겹침 판정은 solver 의 출력이 아니라 사각형 교차를 따로 계산한 값이다. live 는 브라우저가 그린 사각형이 기준이다                                                                |
| 측정 조건        | 맞춤 비용은 node (vitest) · 예열 2,000회 뒤 5,000회 · 묶음 8 패널 11 로 잰다. live 는 foreground 탭 · 창 크기 명시 (ko · en)                                                   |

## 6. 사용자 결정 상세

| #   | 결정                         | 권장                                        | 대안                                     | 묻는 시점  |
| --- | ---------------------------- | ------------------------------------------- | ---------------------------------------- | ---------- |
| 1   | 가로 방향을 넣을지           | 넣는다 — 데이터 패널은 반대편 묶음 옆까지   | 세로만, 가로는 지금대로                  | Phase 3 전 |
| 2   | 자리가 모자랄 때 줄이는 순서 | 세로는 아래 묶음부터 · 가로는 넓은 묶음부터 | 같은 비율                                | Phase 0    |
| 3   | 최소 크기로도 안 들어가는 창 | 같은 비율로 더 줄여 겹침 0 유지             | 최소 크기를 지키고 그 창에서만 겹침 허용 | Phase 0    |

결정 2 의 근거: 사용자는 2026-12-25 에 한 열 안의 눌림을 「아래 패널부터」 로 두기로 했다 (비율 분배 제안에 「그대로 둬」). 묶음 사이도 같은 규칙이면 한 열에 쌓았을 때와 두 zone 에 나눠 놓았을 때의 결과가 닮는다.

## 7. 기록

- 2026-12-25 — Proposed 작성. 측정 하니스는 로컬 scratch 에 있고 (저장소 밖), Phase 0 에서 저장소 테스트로 옮긴다.
