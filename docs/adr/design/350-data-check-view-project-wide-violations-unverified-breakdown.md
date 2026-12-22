# ADR-350 구현 breakdown — 데이터 점검

> 본문: [350-data-check-view-project-wide-violations-unverified.md](../completed/350-data-check-view-project-wide-violations-unverified.md)

## 1. Phase

| Phase | 내용                                                                               | 상태                                      |
| :---: | ---------------------------------------------------------------------------------- | ----------------------------------------- |
|   0   | 관계 · 키 · 한계 판정 소비자와 격자 포커스 · 패널 구조 확인                        | 2026-12-19 확인                           |
|   1   | 점검 집계 · 본문 · 목록 입구 · 이동 · i18n과 최초 단위 · live 확인                 | 선행 구현 기록은 §3                       |
|   2   | Round 1 수리 및 G1 · G2 · G3 · G4 검증                                             | 수리와 교차 검증 기록은 §4                |
|   3   | 열린 사용자 결정 확인 및 ADR 상태 전이                                             | 결정 4건 답 받음 · Implemented 2026-12-22 |
|   4   | 「전체 읽기」 — 읽기 로직을 shared 로 뽑고 미확인 줄 버튼을 연결 (Decision 7 · G5) | 완료 2026-12-22 — §6                      |

## 2. 파일

| 구분      | 경로                                                                                                                              | 내용                                                                 |
| --------- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 판정 입력 | `packages/shared/src/collections/relationConstraints.ts` · `limitCells.ts` · `packages/shared/src/catalog/runtime/dataBinding.ts` | 스냅샷 완전성, 실제 관계 대상의 위치, 한계 입력 전처리와 판정을 공유 |
| 집계      | `apps/builder/.../panels/datatable/utils/dataCheck.ts` · `dataCheck.test.ts`                                                      | 정확한 전체 수와 상태별 200줄, 주소, 표 단위 순회, G1 교차 테스트    |
| 스캔 소유 | `DataTablePanel.tsx` · `hooks/useDataCheck.ts` · `useDataCheck.test.tsx`                                                          | 보이는 점검의 단일 순회 · 취소 · 목록과 본문 결과 주입               |
| 화면      | `DataSurfaceBody.tsx` · `components/DataCheckView.tsx` · `.css` · `.test.tsx` · `DataTableList.components.tsx`                    | 상태 · 건수 · 위치 이동, 검사 전과 검사 제한 안내                    |
| 요청      | `types/editorTypes.ts` · `stores/dataTableEditorStore.ts` · `grid/DataGrid.components.tsx` · `DataGridLocate.test.tsx`            | 원본 행 확인과 두 축 노출, 필드 팝오버, nonce 소비                   |
| 메시지    | `i18n/messages/ko-KR.ts` · `en-US.ts` · `docs/changelog/2026-12-19-data-check-view.md`                                            | 점검, 미확인, 이동, 표시 한도 안내                                   |

## 3. 기록

### Phase 1 (2026-12-19, 미커밋)

- 검사: builder type-check 통과 (기준선 0) · 데이터 패널 + i18n 560 통과 · shared `collections` 597 통과.
- 원복 RED (바이트 복원 확인): 입구 `onPress` 제거 → 컴포넌트 테스트 1 실패, 행 포커스 요청 제거 → 격자 테스트 2 실패, 열 편집기 열기 요청 제거 → 격자 테스트 1 실패.
- 독립 evaluator live (chrome-devtools-mcp · 별도 프로젝트 · 영어 UI):
  - 1차: 위반 수 · 배지 · 줄 · 「Show row」 (검색 중이어도 풀려서 이동) · 값 수정 후 수 갱신 PASS. **FAIL 3건** — 키 없는 표의 줄에 값 · 행이 비어 「Open field」 만 나옴 · 「Open field」 가 열 편집기를 열지 않음 · 입구 버튼 글자가 227 px 폭에서 넘침.
  - 수리: 키 없는 행은 순서로 가리킴 (`index`), 열 머리가 store 를 직접 구독 (RAC `dependencies` — 근본 원인), 입구 버튼 두 줄 · 색은 점만.
  - 2차 · 3차: 줄 값 · 「Show row」 · 버튼 폭 (scrollWidth = clientWidth) · 전체 0 「All N checked items are OK」 PASS. 「Open field」: 2.5 초 뒤에도 팝오버 유지, 닫고 다시 눌러도 열림 PASS. 콘솔 오류는 Vite HMR 의 `createRoot` 경고 1종뿐.
- 미확인 (부분 수신) 상태 · 한국어 UI · 좁은 폭 (228) 의 점검 화면은 live 에서 못 만들었다 — 단위 테스트로만 확인했다.
- 이번 범위 밖에서 발견: 표 삭제 확인 문구의 `{name}` 미치환 (기존 · `placeholderMessages` 허용 목록 `datatable.deleteMessage` 가 로컬 formatter 를 가정) · 열 편집기 「관계 점검」 목록이 필드 이름 대신 id 를 보임. 이 ADR 이 닿지 않는다 — 별도 수리 후보.
- 측정 (2026-12-19, vitest): 10 표 × 1,000 행 · 관계 제약 필드 1개씩 — 위반 0 / 500 / 1,000 행·표에서 5.3 / 5.8 / 6.6 ms.

## 4. Round 1 수리 검증

- G1은 일부 수신·미수신 키, 5,001번째 행, 수식 값과 한계 단위, 참조용 스냅샷이 다른 API 표, 소스 중복 키, 선언 키와 다른 대상 참조 키를 점검한다.
- G2는 프로젝트 전체 수와 상태별 줄 상한을 확인했다. 첫 점검 전에는 목록이 수를 표시하지 않고 닫힌 상태에서 스캔을 시작하지 않는 동작은 hook 회귀로 확인했다. 절대 프레임 기준과 브라우저 A/B는 아래에 기록했다.
- G3는 원복 RED 6/6(수정본 바이트 복원)과 독립 headed Playwright에서 통과했다. 18열 × 80행의 71번째 행·18번째 열을 열었을 때 가로 1,396px · 세로 1,905px 이동 후 해당 셀이 포커스됐다. API 위반은 같은 키의 샘플 행 대신 화면 밖 열 팝오버를 열었고 450ms 뒤에도 유지됐다. 부분 수신 미확인 수와 배지가 일치했고, 문서 행 수정 후 기존 수가 사라지고 재점검 때 갱신됐다. Chromium 156 · 1,540×960 · DPR 1 · CPU throttle 없음 · 활성 탭 · 영어 UI · 페이지 오류 0. API 응답 모양은 Builder의 기존 런타임 갱신 경로에 주입했다.
- G4 범위의 Builder 데이터 패널·i18n 576건과 공유 Collections·인접 바인딩 763건이 통과했다. 공용 읽기 경로의 실제 Canvas·Preview 하니스에서는 한계 참조 로딩·완료, 자식의 계산·수신 값, Meter가 기존과 같았다. 9개 중 2개 목록 텍스트 예상값 차이는 HEAD 데이터 모듈로 다시 실행해 같은 값을 확인했다. 양쪽 소비자가 `5 kg`을 표시하고 고정 예상값은 `5`를 사용한다.
- 사용자 결정 1~4와 상태 전이는 본문 Status 및 사용자 결정 표에서 관리한다.

### G2 실제 Builder 부하 대조 (2026-12-19)

합성 워크로드는 모두 부분 수신인 50표 × 5,000행이며, 각 행이 대상에서 찾을 수 없는 값을 참조한다. 격리된 Builder Vite dev에 런타임 스냅샷을 주입하고, 1,504px Data 패널에서 목록만 열린 경우(A)와 목록·점검 본문이 함께 열린 경우(B)를 번갈아 비교했다. 각 표본에서 한 API 스냅샷을 교체하고 이후 약 0.85초의 RAF 간격을 수집했다. B는 참조 값 하나가 확인된 뒤 미확인 수 250,100 → 250,099와 표시 200줄을 확인했다.

| 표본 | A 프레임 p95 | B 프레임 p95 | B 갱신 후 결과 표시 |
| ---- | -----------: | -----------: | ------------------: |
| 1    |       17.5ms |       17.5ms |               127ms |
| 2    |       17.4ms |       17.6ms |               119ms |
| 3    |       17.5ms |       17.7ms |               112ms |

- Apple M4 Pro · headed Chrome 159 · 1,600×1,000 · DPR 1 · CPU throttle 1× · 탭 visible. 합성 데이터를 만든 뒤 단일 함수를 한 번 워밍업하고 각 arm 전 160ms를 기다렸다. 동기 함수 전체 45.7ms, 표 단위 단계 p95 4.0ms. 이 수치는 프레임 합계와 독립적으로 기록했다.
- 양쪽 RAF p50은 16.7ms였다. A와 B 모두 p95 16.7ms 절대 기준을 넘겼으므로 G2의 절대 통과는 열어 둔다. 실제 frame p95의 짝별 차이는 0.0–0.2ms였다. 브라우저 페이지 오류 0건.
- 로컬 재현과 로그는 `.agent/runs/adr350-review-fixes/artifacts/g2.mjs` · `g2-final.log`, G3 증거는 같은 폴더의 `adr350-builder-live/run-4.log`와 스크린샷에 있다.

## 5. 사용자 결정 (2026-12-22)

- 결정 1 「전체 읽기」 = **지금 연결**, 방법 = 읽기 로직을 shared 로 뽑아 한 벌. 근거 — Builder 저장소 `executeApiEndpoint` 는 첫 쪽 1회, 쪽 · 커서 · 계층 · 되풀이 중단은 `catalogPreviewSession.ts` (`loadAll` · `loadMore` · `loadTreeWhole` · `pagingStopped`) 안에만 있다. 대안 (Builder 저장소에 별도 루프 · Preview 세션에 명령 전달) 은 읽기 문법이 두 벌이 되거나 Preview 가 열려 있어야 해서 기각.
- 결정 2 순환 검사 = 계층 관계 종류 ADR, 결정 3 한도 = 유지 + 안내, 결정 4 가져오기 연결 = 후속. 세 건 모두 본문 권장안 그대로라 코드 변경 없음.

### Phase 4 착수 전 확인할 것

1. `catalogPreviewSession.ts` 의 전체 읽기 (`loadAll` 4055행 부근 · `loadTreeWhole` · `loadMorePage` · `cursorUnsendable` · `visitedCursors`) 중 세션 상태 (`loadArguments` · 진행 중 읽기 · 요청 교체) 에 묶인 부분과 순수 판정 (다음 요청 인수 · 중단 사유 · 완전 여부) 을 가른다. 판정만 shared 모듈로 뽑고 상태는 호출자가 가진다.
2. Builder 저장소 쪽 소비 자리는 `stores/utils/dataActions.ts` 의 `createExecuteApiEndpointAction` — 같은 endpoint 요청을 쓰는 반복 호출로 `runtimeRows` 를 채운다. 취소 · 동시 실행 합치기는 기존 `executeApiEndpoint` 규칙을 따른다.
3. 점검의 `complete` 는 이 읽기가 끝난 뒤 스냅샷으로만 바뀐다 (G1 의 부분 수신 시험에 「전체 읽기 뒤 완전」 행을 더한다).
4. 완료 기준 — 미확인 줄 버튼 → 읽는 중 → 위반 · 정상으로 풀림, 중단 사유 표시 (실제 Builder live 1회와 독립 확인 1회), G5 교차 시험, Preview 읽기 시험 전량 통과.

## 6. Phase 4 기록 (2026-12-22, 사용자 「시작해」)

**구조** — Builder 는 새 루프를 만들지 않았다. shared 에 전체 읽기가 이미 두 곳 있었다: 세션 목록의 `loadAll` (쪽마다 보인다) 과 한 번에 내는 `catalogCompletePages` (Chart · 일정 · 보기). Builder 의 `readEndpointWhole` (`collections/wholeRead.ts`) 은 뒤의 것을 쓰고, 둘이 같이 판정해야 하는 넷 (`endpointAnswerComplete` · `cursorHasPlace` · `endpointPageRequest` · `endpointAnswersByParent`) 을 세션에서 옮겨 같이 부른다. 응답 해석은 `loadCollectionEndpoint` 에서 `readEndpointAnswer` 로 꺼내 Builder 의 한 번 실행도 같은 해석으로 끝을 읽는다. 요청을 보내는 방법만 `fetcher` 로 받는다 (Builder: `endpointWholeRead.ts` — secret 치환 · origin 검사 · redirect 금지 · dev proxy, 템플릿은 `{{ cursor }}` = 쪽 · 다른 load 인자 = 빈 값 · secret = 값 · 그 밖 = 거절).

- 처음에는 세션 `loadAll` 을 단계 함수로 다시 쓰려 했다가 되돌렸다 — `catalogCompletePages` 가 같은 규칙 (총수 도달 · 상한 · 같은 커서 · 행 없는 쪽 · 총수보다 적음) 을 이미 한 번에 내는 꼴로 갖고 있어 셋째 루프가 된다.
- 완전 여부: Builder 저장소 `runtimeReads` (`{ complete, reason?, reading? }`) · 캐시 레코드 `CollectionRuntimeRow.complete`. `setRuntimeRows` 는 완전 여부를 같이 받고, 주지 않는 쓰기 (데이터 변경 · 옛 경로) 는 「모름」 으로 지운다. 점검 hook 은 완전한 표의 id 목록을 글자 하나로 구독해 (읽는 중 표시는 다시 돌리지 않는다) `withWholeRows` 로 그 표의 행을 전체 스냅샷 (`referenceRows`, `partial` 없음) 으로 넘긴다.
- 읽기 중 다른 실행 · 읽기가 시작되거나 (ADR-218 seq) 원천이 바뀌면 (지문) 결과를 쓰지 않는다. 멈춘 읽기는 행을 쓰지 않고 사유만 남긴다 (한 번 실행이 더 많은 행을 갖고 있을 수 있다).

**시험** (원복 RED 12/12 — 각 행 수정본 바이트 복원 `cmp` 확인. 아래 셋은 advisor 검토로 찾은 결함의 수리: 봉투 응답을 한 행으로 써서 받은 행을 덮던 것 · 더 늦은 실행이 실패하면 버튼이 「읽는 중」 에 남던 것 · 기본 주소의 secret 이 치환되지 않던 것)

| 변경 자리                                          | 시험                                                          | 원복 결과 |
| -------------------------------------------------- | ------------------------------------------------------------- | --------- |
| 한 번 실행의 완전 판정 (`runAnswerRead`)           | `dataActions.readAll.test.ts` 「total reached」               | 1 실패    |
| 전체 읽기 결과 쓰기 (`setRuntimeRows`)             | `dataActions.readAll.test.ts`                                 | 2 실패    |
| 완전한 표의 스냅샷 (`withWholeRows`)               | `dataCheck.test.ts` 「known whole」                           | 1 실패    |
| 미확인 줄 버튼 (`canRead`)                         | `DataCheckView.test.tsx` 「Read all」                         | 1 실패    |
| 계층 API 거절 (`endpointAnswersByParent`)          | `adr350WholeReadParity.test.tsx`                              | 1 실패    |
| Builder 의 커서 치환 (`builderEndpointResolver`)   | `adr350WholeReadParity.test.tsx` (G5)                         | 4 실패    |
| 행 목록 없는 응답의 거절 (`unmapped`)              | `dataActions.readAll.test.ts` 「response path does not name」 | 1 실패    |
| 더 늦은 실행이 실패한 뒤 「읽는 중」 복원          | `dataActions.readAll.test.ts` 「newer run that failed」       | 1 실패    |
| 기본 주소의 secret 치환                            | `dataActions.readAll.test.ts` 「secret in the base address」  | 1 실패    |
| 보내지 않은 쪽 형식의 끝 판정 (판독 HIGH-1)        | `dataActions.readAll.test.ts` 「HIGH-1」                      | 1 실패    |
| 멈춘 읽기는 행을 쓰지 않음 (판독 MEDIUM-2)         | `dataActions.readAll.test.ts` 「MEDIUM-2」                    | 2 실패    |
| API · 필드를 고치면 완전 표시 무효 (판독 MEDIUM-3) | `dataActions.readAll.test.ts` 「MEDIUM-3」                    | 1 실패    |

- G5 (`adr350WholeReadParity.test.tsx`): Preview 세션 (보기가 여기서 돌아 전체를 읽는 목록) 과 Builder `readEndpointWhole` 이 같은 서버에 같은 요청 순서를 보내고 같은 완전 여부를 낸다 — 주소의 커서 (3 요청 · 완전), 같은 커서 반복 · 이미 지난 커서 (멈춤), 전체 수보다 적음, 커서를 실을 자리 없음 (`body` 형식 GET). 계층 API 는 Builder 가 요청 0 으로 사유 `treeLevels`.
- 회귀: shared `collections` · `catalog/runtime` 1,424 · builder `src/preview` 2,017 · 데이터 패널 · 저장소 · i18n 795 통과 (모두 판독 수리 뒤 코드), builder · shared type-check 0.

**판독 (reviewer 1회 + 수리 검증 1회 — HIGH 0 으로 닫음)**

- HIGH-1: 쪽 번호 형식 (`pageSize`) 을 선언한 endpoint 를 한 번 실행하면 요청에 쪽 param 이 없어 서버 기본 크기로 답하는데, 「선언한 크기보다 짧은 쪽 = 끝」 으로 읽어 일부 행을 완전으로 표시했다 → 보내지 않은 쪽 형식은 전체 수가 있을 때만 판정한다.
- MEDIUM-2: 둘째 쪽 이후의 실패가 받아 둔 행을 첫 쪽으로 덮었다 → 멈춘 읽기는 행을 쓰지 않고, 요청 실패는 사유 `failed`.
- MEDIUM-3: API · 필드를 고친 뒤에도 완전 표시가 남았다 → 표시에 `basis` (`runtimeReadBasis` — 요청 · 응답 읽기 · 필드) 를 두고 지금 값과 같을 때만 센다.
- LOW deferred: 같은 세션에서 secret 값만 바꾸면 표시가 남는다 (새로고침 때 `sourceRev` 가 버림) · 관계 미확인 줄의 원인이 대상 표의 부분 행일 때 버튼은 원천 표를 읽는다 · 지문 준비 (`getSecretRevisions`) 가 던지면 「읽는 중」 이 남는다 (IndexedDB 실패 한정).

**live 1차 (2026-12-22, 판독 수리 전 코드 · evaluator 독립 확인 — PASS 5/5)** — 가짜 조회 서버 (`mock-query-server.mjs`, 120 행 · `_page` / `_limit` · `X-Total-Count`, 115 번째 행만 key `r3` 를 다시 씀) 와 실제 Builder (dev 5173 · headed Chrome · Playwright · 영어 UI · CPU throttle 없음). 표 · API 는 모두 UI 로 만들었다 (API 편집기의 Querying → json-server · Page size 50 으로 `querySerialization` 설정 가능 확인).

- C1: `_limit=50` 으로 한 번 실행 (50 행 · `complete=false`) → 점검에 「Items · id Key coverage is incomplete」 미확인 줄과 「Read all」 버튼.
- C2: 누르는 동안 버튼이 `Read all` → `Reading…` (막힘) → 사라짐 (MutationObserver 기록), 저장소 120 행 · `complete=true`.
- C3: 점검이 다시 돌아 「r3 ×2 A key held by more than one row」 위반 1 · 미확인 0.
- C4: `_limit=200` 한 번 실행 → 미확인 없이 곧바로 위반 (`complete=true`). 그 전 `_limit=50` 재실행 때는 미확인과 버튼이 돌아왔다 (앞선 전체 읽기의 완전 표시가 남지 않음).
- C5: console error · pageerror 0.
- 관찰 (이번 변경 밖): Items 표 격자는 API 로 받은 행을 그리지 않고 「No rows yet」 — 머리줄의 key 상태는 받은 120 행을 반영했다.
- 증거: `.agent/runs/20261222-073145-adr-350-adr-350-phase-4-shared-builder/artifacts/evaluator/` (`24-C1-datacheck-unknown.png` · `26-C3-after-read.png` · `31-C4-rerun-limit200.png` · `C2-C3-read-all.json` · `console.log`).

**live 재확인 (2026-12-22, 판독 수리 뒤 코드 · 같은 evaluator · 같은 조건 — PASS 5/5)**

- R1: 50 행 미확인 → 「Read all」 → `Reading…` → 120 행 · 위반 r3 ×2 · 미확인 0.
- R2: 새로고침 뒤에도 120 행 · `complete=true` · 위반 1 · 미확인 0.
- R3 (MEDIUM-3): Params 에 `q=x` 를 더하면 실행하지 않아도 미확인 줄과 버튼이 돌아온다. 고치기 전에 받은 행의 위반 줄은 남는다.
- R4 (MEDIUM-2): `_page=2` 만 500 → 받아 둔 50 행 유지 · 「The request failed.」 · 버튼 다시 누를 수 있음. 막은 것을 풀고 다시 누르면 120 행 · 위반 1.
- R5: console error 2 건은 일부러 낸 500 뿐, pageerror 0.
- 관찰: 작성한 `_limit=50` param 과 page size 가 겹치면 요청에 `_limit` 이 두 번 실린다 (결과 영향 없음).
- 증거: 같은 run 의 `artifacts/evaluator/recheck/`.

## 7. G2 재측정과 기준 변경 (2026-12-22)

사용자 결정 (「동의한다」): 절대값 「p95 16.7ms 이하」 를 「점검을 닫은 상태와의 p95 차이 0.5ms 이하」 로 바꿨다. 점검을 닫은 상태도 절대값을 넘어서 이 기준은 점검 화면의 비용을 재지 못했다. 바꾼 기준은 12-19 결과 (차이 0.0 – 0.2ms) 를 본 뒤에 정했다.

§4 의 수치는 Phase 4 전 코드라 지금 코드로 다시 쟀다. 하니스는 §4 와 같고 회차마다 처음 데이터로 되돌리며, 닫음 · 엶의 순서를 번갈아 14쌍씩 돌렸다. Apple M4 Pro · headed Chrome 159 · 1,600×1,000 · DPR 1 · throttle 없음 · 탭 visible · dev 서버 · **50Hz 화면** (주기 20ms, §4 는 60Hz).

| 조건 (50 표 × 5,000 행)                 | 군   | 프레임 |    p95 |    p99 | 늦은 프레임 (> 30ms) | 결과 표시   |
| --------------------------------------- | ---- | -----: | -----: | -----: | -------------------: | ----------- |
| 일부 수신 (미확인 250,099)              | 닫음 |    562 | 21.0ms | 80.0ms |                   21 | —           |
| 일부 수신 (미확인 250,099)              | 엶   |    567 | 21.1ms | 59.9ms |                   28 | 111 – 149ms |
| 전체 수신 (`runtimeReads` 50 · Phase 4) | 닫음 |    555 | 20.9ms | 80.0ms |                   16 | —           |
| 전체 수신 (`runtimeReads` 50 · Phase 4) | 엶   |    577 | 20.9ms | 60.0ms |                   19 | 102 – 135ms |

- 판정은 군마다 프레임을 합친 p95 로 한다. 한 회는 약 40 프레임이라 늦은 프레임이 하나만 더 있어도 p95 가 한 주기 (20ms) 뛴다 — 닫은 군끼리도 회차 p95 가 20.4 – 40.0ms 로 갈린다. 처음 돌린 5쌍 (회차 초기화 없음) 에서 엶 두 회가 약 40ms 로 나온 것도 이것이고, 합친 비교는 그 뒤에 정했다.
- 일부 수신에서 늦은 프레임은 엶이 7 더 많고 (14 회 합), 넘긴 시간의 합은 닫음 761ms · 엶 709ms 로 늘지 않았다.
- Phase 4 가 더한 구독 (`wholeRuntimeTables`) 은 50 표가 모두 완전일 때 한 번에 약 0.1ms.
- 증거: `.agent/runs/20261222-073145-adr-350-adr-350-phase-4-shared-builder/artifacts/g2/` (`g2.mjs` · `g2-new-*.log` · `raw-new-*.json`, 처음 돌린 5쌍 `g2-0.log`).
