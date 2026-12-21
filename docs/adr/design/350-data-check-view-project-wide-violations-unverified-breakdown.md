# ADR-350 구현 breakdown — 데이터 점검

> 본문: [350-data-check-view-project-wide-violations-unverified.md](../350-data-check-view-project-wide-violations-unverified.md)

## 1. Phase

| Phase | 내용                                                                               | 상태                                             |
| :---: | ---------------------------------------------------------------------------------- | ------------------------------------------------ |
|   0   | 관계 · 키 · 한계 판정 소비자와 격자 포커스 · 패널 구조 확인                        | 2026-12-19 확인                                  |
|   1   | 점검 집계 · 본문 · 목록 입구 · 이동 · i18n과 최초 단위 · live 확인                 | 선행 구현 기록은 §3                              |
|   2   | Round 1 수리 및 G1 · G2 · G3 · G4 검증                                             | 수리와 교차 검증 기록은 §4                       |
|   3   | 열린 사용자 결정 확인 및 ADR 상태 전이                                             | 결정 4건 답 받음 (2026-12-22) · 상태 전이 미착수 |
|   4   | 「전체 읽기」 — 읽기 로직을 shared 로 뽑고 미확인 줄 버튼을 연결 (Decision 7 · G5) | 미착수                                           |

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
