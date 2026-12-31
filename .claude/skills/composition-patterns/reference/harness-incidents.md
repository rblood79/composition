# 하니스 규칙의 사건 기록

<!-- stale-symbols: ledger -->

> 상시 로드 규칙 · 하니스 skill 이 근거로 드는 사건의 기술 기록 (사실 · 날짜 · 커밋). 2026-12-15 에 저장소 밖 메모리 파일에서 옮겼다 — 같은 규칙을 읽는 다른 하니스는 그 디렉터리를 볼 수 없다. 규칙 문장은 각 규칙 파일이 정본이고, 여기에는 「왜 그 규칙이 생겼나」 만 둔다. 경로별 rule 의 사건 기록은 [rule-why/](rule-why/) 에 있다.

## 1. 전제 확정 종결 계약 — [premise-decision-points.md](../../../rules/premise-decision-points.md)

- **생긴 이유 (2026-07-11 사용자 지시)**: 리뷰 승인된 ADR 을 구현하는 중에 질문 · 재검토가 반복됐다 — `docs/adr/reviews/912.md` 16 round, `913.md` 11 round. 원인은 전제 확정의 종결 상태가 없었던 것이다. 질문 · confirm 의무가 CLAUDE.md · adr-writing.md · execute-adr 세 층에 해제 조건 없이 겹쳐 있어 (12 + 6 + 4곳) 리뷰 완료가 질문 의무를 풀지 못했다.
- **「전부 fixed」 단독 기준이 틀린 이유 (같은 날 2차 정정)**: 리뷰 outcome 은 넷 (`fixed` · `deferred` · `rejected` · `pending`) 인데, ADR-146 round 6 은 LOW deferred + rejected 로 끝난 실질 승인이었다. 「전부 fixed」 로 판정하면 그 ADR 이 미확정이 된다 — 그래서 기준이 「`pending` 0건 + CRITICAL/HIGH 전부 `fixed`」 다.
- **계약 도입 뒤에도 착수 재질문이 재발한 원인 넷 (같은 날 정비)**: 리뷰 승인 ADR 이 `Proposed` 로 남아 execute-adr Phase 0 이 진입을 거부했다 (ADR-148 · 149 — 조건을 채우면 `Accepted` 승격을 착수 절차에 넣었다) · outcome 어휘 불일치 (위 항목) · `HIGH` 키워드를 문서 단위로 grep 했다 (Risk-First 템플릿상 모든 ADR 에 있어 자동 판정이 늘 실패 — 해당 phase 에 속한 위험만 본다) · adr-writing.md M4 질문 의무에 해제 조건이 없었다. execute-adr 의 mode 기본값 전환은 `46b1d6ffd`.

## 2. 판독 루프 종결 — [review-loop-closure.md](../../../rules/review-loop-closure.md)

- **ADR-923 본체 (2026-08-31 ~ 09-03)**: 34 라운드. 8 ~ 12 는 HIGH correctness 5 (엔진 결함, 값어치 있음). 13 ~ 28 은 16 라운드가 HIGH 0, ledger 가 R14 ~ R20 을 "종결 round 재시도" 로 7번 연속 표기. 카테고리 합계 evidence-missing 31 vs correctness 11. 커밋 93 중 docs 50 > fix 29.
- **FieldError 후속 (2026-09-03)**: 5 라운드. 결함은 round 3 (`3ba137b1a`) 종결, round 4·5 (`4c4fc41f3` · `80e28940f`) 는 동작 변경 0. round 5 원복 (l) 이 판독 반례가 동작 무변경임을 실증.
- **빠진 패턴 셋 (2026-09-03, ADR-923 FieldError 후속)**: (1) 판독자 요구에 끝없이 따라감 — 「커버리지 부족」 (`evidence-missing`) 지적은 helper → seam → 호출자 → React 렌더 → E2E 로 한 층씩 더 요구할 수 있는데 MEDIUM 을 전부 필수 수정으로 다뤘다. (2) 변경 크기와 무관한 고정 비용 — 테스트만 바뀐 커밋에도 원복 매트릭스 전량 재측정 · unit 5,200 · full parity · smoke · live · 문서 5종을 매번 돌렸다 (동작 변경용 절차다). (3) 종결 기준을 판독자에게 둠 — 「판독자가 닫힘이라 할 때까지」 는 (1) 때문에 닿지 않는 조건이다.
- **놓친 신호**: ADR-923 본체에서 「종결 round」 가 처음 열리지 않은 R14 시점에 「종결 기준이 판독자에게 있어 닿을 수 없다」 를 보고했어야 했다.
- **첫 라운드 조사 범위**: FieldError round 1 에서 factory 소스를 grep 하지 않고 「production 트리엔 없다」 고 단정한 것이 round 2 · 3 을 만들었다. 첫 라운드에서 저작 지점 · 병합 지점 · 소비 지점 세 곳을 같이 본다. 실제 결함은 round 2 · 3 (inline fontSize · 얕은 병합 · lineHeight 소유권) 에서 나왔다.
- **§7 발견 → 수리 루프 전체 (2027-01-01, 사용자 결정 — 최근 30일 커밋 786 · fix 222 · 세션 127개 집계)**: (1) fix 211건이 고친 줄을 blame 으로 보면 60건은 24시간 안에 쓴 코드, 117건은 7일 넘은 코드다. 7일 안에 쓴 코드를 다시 고친 6,413줄의 출처는 feat 56% · 직전 fix 38% · perf 5% · refactor 1% — 수리가 다음 수리의 대상이 된다 (ADR-354: fix +537줄 → 다음 fix 가 그중 89줄을 다시 고침). (2) ADR 이 있는 feat 126건과 없는 feat 50건의 재작업 줄 비율이 같다 (1.5%) — 설계 리뷰만으로는 줄지 않는다. (3) 12-31 레이아웃 프리셋: 한 줄 요청 뒤 설계 산출물 없이 구현, 7회전에서 24건 (설계 누락 16 · 엔진 기존 버그 2 · 다른 세션 실패 4 · 자기 수리의 회귀 2). 무작위 시험은 2회전에야 만들었다. 「발견 1 + 수리 검증 1」 만 걸었다면 누락 16건 중 7건이 남았을 것 — 그래서 닫는 기준이 횟수가 아니라 경우 표의 시험 통과다. (4) `/simplify` 40회: refactor 가 깨뜨린 줄은 75줄뿐이지만, 다음 요청 32건 중 21건이 「건너뛴 것 시작」 이었다 — 범위 밖 구조 변경이 설계 없이 시작된다. 집계는 `git blame` · 정규식 근사다.

## 3. ADR-201 업로드 실행 기록 — [upload-runtime.md](../../../rules/upload-runtime.md)

규칙 §3 「실측 함정」 에 없는 것만 적는다. Implemented `ce7bbaa7d` (2026-09-17), 통합 merge `cea2a4560`. 2026-09 실행 기록이라 파일 이름 · 수치는 그때 것이다 — `FileUploadActive.tsx` 는 `b708d7620` (2026-10-12) 에서 `FileUploadActive.runtime.ts` · `.components.tsx` 로 나뉘었다.

- **실측 (2026-09-17)**: 엔진 G0 100 MB 진행률 15회 · 단절 2회 재개 재전송 8 MB · G1 힙 Δ 2.22 MB (4 GB × 3) · core + tus 5,852 B / IIFE 8,068 B gz · tusd v2.10.1 대조 8/8 · 참조 서버 `mvn -q test` 52/52 (JDK 17 + Maven) · FileUpload live 20/20 · G5 preview 10/10 (1 GB · offline 3.5 s 뒤 재개 · reload 뒤 같은 파일 재선택 → HEAD 재개) · JSP 7/7. lazy 분리 (`FileUploadActive`) 의 Preview 이득은 −212 B gz 뿐이었다 — JSX 는 gzip 이 잘 돼 예상 2.5 KB 의 1/10.
- **병렬 worktree 통합 (worktree 3 + 통합 1)**: 공용 API 계약은 착수 프롬프트에 시그니처로 고정하고, 소비 쪽 worktree 는 gitignored ambient `.d.ts` + 변수 specifier lazy import 로 쓴 뒤 통합 때 workspace dep + 리터럴 import 로 바꿨다. `pnpm-lock.yaml` 은 엔진 worktree 만 건드려 충돌 0.
- 서버 계약이 breakdown 과 달라진 3건 (상대 `Location` · 409 에 `Upload-Offset` 동봉 · 411/412/429) 은 서버 worktree 보고를 엔진 worktree 로 바로 넘겨야 merge 전에 맞는다.
- 새 worktree 에는 wasm 바인딩 (gitignored `wasm-bindings/engine-pkg`) 이 없어 builder type-check 가 깨진다 — main checkout 에서 복사한다. `vite` 는 루트 `node_modules/.bin` 에 없다 → `pnpm -F @composition/builder exec vite build --manifest`.
- **JSP 초안이 엔진 API 를 가정했다**: `subscribe(event)` · `autoUpload` · `item.error` 로 썼는데 실제는 `subscribe(items[])` · `autoProceed` · `lastError` 였다.
- Playwright 가 `ERR_ABORTED` 로 보고한 PATCH 를 서버가 이미 적용한 사례가 G5 에서 나왔다 (규칙 HC3 의 실증).

## 4. 같은 checkout 을 쓰는 병렬 세션 — [git-workflow.md](../../../rules/git-workflow.md) · commit-push skill

- **`git add -A` · `add -u <dir>` 가 남의 WIP 를 실었다**: `3045fd979` (2026-07-25) — 스타일 패널 커밋이 병렬 ADR-164 세션의 엔진 구현 (약 +150줄) 을 같이 커밋 · push 했다. 세션 시작 때는 clean 이었고 작업 중에 다른 세션이 파일을 고쳤다. `47636a999` (2026-08-30) — `git add -u apps/builder/src/builder` 가 병렬 세션의 Monitor 패널 8 파일과 승인 대기 중이던 삭제까지 실었다 (`-A` 가 아니어도 디렉터리 인자는 그 아래 tracked 수정 · 삭제를 전부 올린다). `324d21603` (2026-10-11) — 80 파일 넘는 커밋을 `add -A` 로 만들어 다른 곳에서 바뀐 2 파일이 같이 push 됐다.
- **경로를 골라 add 해도 commit 은 index 전체를 싣는다**: `de9274773` (2026-08-22) — 3 파일만 add 했는데 병렬 세션이 미리 stage 해 둔 11 파일 (약 1,100줄) 이 다른 메시지로 push 됐다. `a51756511` (2026-08-23) — 1 파일 add 에 staged WIP 20 파일이 실렸다. 「1 파일이라 확인 불요」 가 함정이었다 — pathspec 커밋 (`git commit -- <paths>`) 이 기본이다.
- **자기 커밋 뒤 남은 dirty 파일을 「정리 커밋」 으로 싣지 않는다**: `80a824e18` (2026-09-27) · `2d67bc542` (2026-10-15, push 전에 되돌림) — 다른 세션이 편집 중인 파일을 자동 생성 메시지로 커밋했다.
- **이미 섞여 push 된 경우**: 병렬 세션이 활동 중이면 revert 와 작업 트리 복원 사이에 상대가 커밋할 수 있어 원복 이득보다 위험이 크다 — 위 사건들은 전부 이력을 그대로 두고 보고했다.
- **공용 index 에 내 hunk 만 올리는 방법의 함정 (2026-11-26 ~ 11-30)**: 다른 세션도 고치는 파일에서 내 hunk 만 커밋하려면 `git show HEAD:<path>` 판에 내 수정만 넣어 `git update-index --cacheinfo` 로 올린다 (`git add -p` 는 대화형이라 못 쓴다). 그 사이 상대가 그 파일을 커밋하면 옛 HEAD 로 만든 blob 이 상대 hunk 를 되돌린다 — `408c22699` 뒤 복구 `4152e2608`. `update-index` 와 내 `git commit` 사이에 상대가 index 기반 커밋을 하면 내 blob 이 그 커밋에 실리고 상대 hunk 는 빠진다 — `cdb7a5a67` 뒤 복구 `b811d687a`. 그래서 공용 index 대신 임시 index (`GIT_INDEX_FILE=<scratch>/idx git read-tree HEAD` → `update-index` → 같은 변수로 `git commit`) 를 쓰고, `update-index` 직전에 HEAD 가 움직였는지 본다. 커밋 뒤 확인은 `git diff HEAD~1 HEAD -- <path>` 다 (`HEAD` 를 빼면 작업 트리와 비교돼 상대의 미커밋 hunk 가 보인다).
- **worktree 에서 만든 커밋 (2026-11-30, `bb4939681`)**: 부모가 main checkout 의 HEAD 와 같으면 index 없이 `git update-ref refs/heads/main <내 커밋> <지금 HEAD>` (old 값 조건) 로 옮길 수 있다.
- **web PR 금지의 경위**: 2026-04-14 ~ 04-27 에 docs 만 바꾼 변경까지 PR 로 올린 일이 8회 넘게 반복됐다 (2026-04-27 하루에 PR #250 · #262 · #268 ~ #273). 그날은 settings 가 바뀐 것을 모르고 세션 인수인계의 「main 차단」 기록을 근거로 PR 을 만들었다 — 정책 의문을 기억이 아니라 settings 파일과 hook 으로 확인하는 규칙 (§5) 의 계기다. 2026-11-25 에 「모델 판단으로는 예외 없음, 사용자가 명시적으로 요청했을 때만」 으로 문구를 hook 동작과 맞췄다.

## 5. 조사는 병렬로 — fix skill

- **2026-09-25 사용자 지시**: ADR-236 후속 세 항목 (frame 사라짐 · detach 상태 변형 · labelPosition) 을 한 항목씩 코드 읽기 → live 하니스 디버깅 → 수정 순서로 처리해 오래 걸렸다. 독립 항목 · 가설마다 read-only 조사 에이전트를 한 메시지에 여러 개 띄우고, 메인 세션은 결과를 근거 (파일:라인 · 실행 출력) 로 확인한 뒤 수정 · live 를 한다. 구현 (TDD) 과 live 검증은 메인 세션 몫이다.
