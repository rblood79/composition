---
name: execute-adr
description: 사용자가 지정한 ADR의 미완료 Phase를 의존 순서대로 구현·검증할 때 사용.
disable-model-invocation: true
---

# ADR 실행

대상 ADR, 해당 breakdown, 현재 코드·Git 상태·gate 근거로 다음 미완료 Phase를 정합니다.
사용자가 지정한 범위의 구현·검증·문서 갱신까지 이어갑니다. 임의 Phase 수로 중단하지 않습니다.

## 착수와 결정 경계

- Proposed는 해당 ADR 착수 요청과 현재 설계를 다룬 최신 리뷰의 종결(pending 0 · CRITICAL/HIGH 전부 fixed)을 확인해 Accepted로 올리고 Status에 근거를 적습니다. 이미 Accepted/In Progress인 설계는 그 승인과 기존 Phase 기록을 이어받습니다.
- 첫 미완료 Phase의 선행 gate와 현재 범위의 미해결 결함을 확인합니다. 근거가 현재 입력·코드에도 적용되면 재사용하고, 바뀐 전제나 실패한 선행 조건은 해당 부분부터 확인·수리합니다. 승인 기록은 실행 gate의 측정값을 대신할 수 없습니다.
- 현재 요청·ADR·breakdown에 답이 있는 예산·스키마·정책 결정은 그대로 적용합니다. 이번 Phase를 실제로 막는 미결 선택만 묻습니다. 바로 첫 변경이나 필수 사전 측정에 착수하고 후속 Phase의 검증은 그때 실행합니다.
- breakdown에 실행 범위·완료 기준이 없으면 승인된 ADR에서 구체화합니다.
  중요한 설계 결정이 새로 필요할 때만 해당 결정에 대해 질문합니다.
- 기존 승인에 포함된 HIGH phase도 재승인 없이 실행합니다. 범위 밖의 스키마·migration·
  breaking change나 새로운 위험은 구체적인 영향과 선택안을 준비한 뒤 사용자에게 알립니다.
- 승인 범위 안에서 추정 작업량이 1.5배 이상이거나 sub-group 3개 이상·sliver 커밋 5개 이상이면 breakdown과 완료 보고에 남깁니다 ([ADR 작성 규칙](../../rules/adr-writing.md)).
- dirty worktree는 다른 변경을 보존하며 진행합니다 (다른 세션이 지금 같은 checkout을 고치는 중이면 [git-workflow](../../rules/git-workflow.md) §3 대로 세션 worktree로 옮긴 뒤). 자동 stash·reset·branch 전환은 하지 않습니다.
- `.agent/task-state.json` 의 `next` 에는 이 ADR 의 열린 항목만 둡니다 (다음 Phase · 차단 사유와 breakdown 기록 위치).
  끝난 항목은 지웁니다 — Phase 결과는 breakdown 기록과 run evidence 에 남깁니다.

## 구현과 검증

Phase의 변경 범위와 성공 기준을 짧게 알리고 필요한 도메인 지침만 읽습니다.

검증은 두 층으로 나눕니다 (2026-12-22 사용자 결정 — phase 마다 전체 게이트를 돌려 구현보다 검사가 컸다.
Anthropic 가이드도 변경마다 좁은 검사 · 과검증 회피 · 자기 검증용 subagent 자제를 권한다).

- **phase 마다 (좁은 검사)**: 회귀 조건을 인접 테스트로 고정해 그 테스트만 돌리고, TS 변경은 바뀐 패키지의
  type-check (Stop hook 이 돈다), catalog rule 의 CSS 반영 값 변경은 `pnpm generate:css` (palette 입력도 바뀌면
  `pnpm build:specs`) 로 산출물을 맞춥니다. breakdown 이 정한 phase gate 측정 (go/no-go · 예산) 도 그 phase 에서 합니다.
- **실행 범위 끝에 1회 (무거운 검사)** — 이번에 실행한 phase 묶음이 끝난 뒤: 렌더링 변경은 `cross-check`,
  사용자-가시 흐름 · registration · resolved-tree wiring · schema 는 실제 Builder 에서 `evaluate`, 성능 경로는
  `pnpm gate:perf-ratchet`, 심볼 삭제·개명 뒤는 `pnpm docs:stale-symbols`, 그리고 `pnpm run codex:preflight`.
  사용자-가시 동작이 바뀌었으면 그 뒤 `evaluator` 독립 확인 1회를 판독과 같은 diff 에 함께 맡깁니다
  ([verify](../verify/SKILL.md) §5).
- **예외**: 다음 phase 가 이번 phase 의 사용자-가시 동작 · 렌더 결과에 기대면 (그 위에 쌓으면) 해당 검사만 이번 phase 에서 합니다.

검증 실패는 승인 범위에서 원인을 해결하고 영향받은 검사만 재실행합니다.

판독도 실행 범위 끝에 1회 + 수리 검증 1회가 상한입니다. 수리 검증에서 HIGH 0 이면 실행자가 닫힘을
선언하고, production 재현이 없는 커버리지 지적은 LOW deferred 로 둡니다
([판독 루프 종결](../../rules/review-loop-closure.md)).

다단계 근거는 `pnpm run agent:run`의 run/evidence에 남깁니다. `docs/adr/evidence/` 와
`.agent/runs/` 는 gitignore 된 로컬 전용이므로, live 결과의 결론은 ADR 본문 `### Live Exercise`
절과 breakdown 에 둡니다. 실행·closure 명령은 `.agents/README.md`, 상태 전이는
[ADR 작성 규칙](../../rules/adr-writing.md)을 참조합니다.

Phase 가 닫히면 ADR 본문 Status 의 Phase 인용 블록과 breakdown §기록만 갱신하고 (중단 대비 인수인계)
다음 승인된 Phase 로 갑니다. 실행 범위가 끝나면 나머지 세 곳을 한 번에 갱신합니다 — 상태 메모 조각 `docs/adr/log/YYYY-MM-DD-<ADR번호>-<slug>.md` (README 맨 위에 쓰던 현황 공지 —
메모당 파일 하나, 형식 `docs/adr/log/README.md`), `docs/adr/README.md` (열려 있는 것 항목 ·
권장 착수 순서 표), 변경 기록 조각 `docs/changelog/YYYY-MM-DD-<slug>.md` (실행 범위 단위 엔트리 —
`docs/CHANGELOG.md` 는 보관본).
전체 종결 시 Implemented 로 올리고 본문을 `git mv` 로 `docs/adr/completed/` 에 옮긴 뒤 README
완료 표 · 열림/합계 수 · 링크를 맞춥니다. Phase 0 go/no-go 의 no-go 로 Deprecated 하거나
측정 기록으로 종결하는 것도 정상 종결입니다.

commit/push는 사용자 요청이 있을 때만 [Git 계약](../../rules/git-workflow.md)에 따라 수행합니다.
보고에는 실제 완료된 범위, 검사 결과 (실제로 exercise 한 것), 남은 결정이나 차단 이유를 구분합니다.
