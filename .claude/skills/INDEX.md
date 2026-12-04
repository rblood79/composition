# Skills 카탈로그 (composition)

skill 은 자연어 발동 + `/name` 직접 호출이 가능하다 — create-adr · execute-adr 만 `/name` 전용이다 (절차는 skill, persona 는 agent — 목록은 시스템 프롬프트에 자동 로드).

## composition 전용 (프로젝트)

중요한 진단·판독 지침 변경에는 [실제 결함본과 수리본을 이용한 블라인드 비교](../../.agents/README.md#스킬-지침의-블라인드-비교)를 사용할 수 있습니다.

> **호출 정책**: `disable-model-invocation: true` 스킬 (execute-adr / create-adr) 은 모델이 자동 호출할 수 없고 사용자가 `/name` 을 직접 입력해야 실행된다 — 자율 실행 표면 최소화. subagent 정책은 호스트별로 다르다: Claude = CLAUDE.md §작업 워크플로 의 완료 직전 `/review` · `/evaluate` (메인 세션에서 절차 실행 — SKILL.md 에 `context: fork` 없음, 위임은 사용자 요청 시에만 `reviewer` · `debugger` agent), Codex = AGENTS.md "사용자 명시 시에만". 정책 열 ↔ frontmatter ↔ roster 일치는 `pnpm codex:agent-catalog` 가 검사한다.

| Skill                                                 | 용도                                                                                                                                                        | 발동 키워드                                | 권장 시점                                 | 호출 정책 (Claude / Codex)                                                                        |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------- |
| [composition-patterns](composition-patterns/SKILL.md) | 코드 규칙/패턴 인덱스                                                                                                                                       | "패턴", "규칙", "컨벤션"                   | 코드 작업 전                              | 모델·사용자 / Codex 동일                                                                          |
| [cross-check](cross-check/SKILL.md)                   | CSS↔Skia 렌더링 정합성                                                                                                                                      | "정합성", "cross check", "렌더링 체크"     | 렌더링 수정 후 필수                       | 모델·사용자 / Codex 동일                                                                          |
| [component-design](component-design/SKILL.md)         | 새 컴포넌트 설계 워크플로                                                                                                                                   | "새 컴포넌트", "S2 기능 적용"              | 새 컴포넌트 생성 시                       | 모델·사용자 / Codex 동일                                                                          |
| [create-adr](create-adr/SKILL.md)                     | ADR 생성 (번호 자동 + Risk-First)                                                                                                                           | "ADR 생성"                                 | 아키텍처 결정                             | 사용자 전용 — Claude `/create-adr` 직접 입력 (모델 자동 호출 비활성) / Codex 사용자 명시 요청 시  |
| [review-adr](review-adr/SKILL.md)                     | ADR 검증                                                                                                                                                    | "ADR 리뷰"                                 | ADR 작성 후                               | 모델·사용자 / Codex 동일                                                                          |
| [react-aria](react-aria/SKILL.md)                     | React Aria API 레퍼런스                                                                                                                                     | "react-aria"                               | UI 컴포넌트 구현                          | 모델·사용자 / Codex 동일                                                                          |
| [react-spectrum](react-spectrum/SKILL.md)             | Spectrum Props 레퍼런스                                                                                                                                     | "spectrum", "S2 props"                     | D2 props 설계                             | 모델·사용자 / Codex 동일                                                                          |
| [execute-adr](execute-adr/SKILL.md)                   | ADR phase 자율 실행                                                                                                                                         | "ADR 실행", "execute adr", "Phase 실행"    | ADR 다단계 자동 실행                      | 사용자 전용 — Claude `/execute-adr` 직접 입력 (모델 자동 호출 비활성) / Codex 사용자 명시 요청 시 |
| [review](review/SKILL.md)                             | 완료 직전 코드 리뷰 — 계약 체크리스트 대조, 메인 세션 실행                                                                                                  | "리뷰", "검토", "review"                   | 완료 선언 직전                            | 모델·사용자 / Codex 동일                                                                          |
| [fix](fix/SKILL.md)                                   | 버그 수정 파이프라인 — root cause 추적 → 수정 → 회귀 검증 (시각 변경은 cross-check)                                                                         | "버그", "고쳐", "fix"                      | 버그 보고 시                              | 모델·사용자 / Codex 동일                                                                          |
| [evaluate](evaluate/SKILL.md)                         | 런타임 검증 — 실제 브라우저 PASS/FAIL, 메인 세션 실행                                                                                                       | "실제로 되는지", "live 검증", "evaluate"   | 사용자-가시 변경 완료 전                  | 모델·사용자 / Codex 동일                                                                          |
| [verify](verify/SKILL.md)                             | 커밋 전 동작 확인 — type-check → 영향 영역 live 1회 (cross-check · evaluate 로 분기). 번들 `/verify` 대체, 커밋 직전 자동 안내                              | "커밋 전 확인", "verify"                   | 커밋 직전 (docs · tests 만이면 생략)      | 모델·사용자 / Codex 동일                                                                          |
| [commit-push](commit-push/SKILL.md)                   | 커밋 · push — 이 세션 변경만 가려 확인 · 커밋 · main push, 번호 충돌 확인, 남은 파일 출처별 보고 (git-workflow.md §1 절차화 · 편집 기록은 Claude hook 전용) | "커밋하고 push", "커밋해"                  | 사용자가 커밋을 요청할 때                 | 모델·사용자 / Codex 동일                                                                          |
| [security-audit](security-audit/SKILL.md)             | 보안 점검 · 감사 — 신뢰 경계 후보 → 다른 agent 반증 → 세 판정. diff 기본, 전체 감사는 명시 요청 시 (ledger 는 저장소 밖)                                    | "보안 점검", "보안 감사", "security audit" | 경계에 닿는 변경 완료 전 · 사용자 요청 시 | 모델·사용자 / Codex 동일                                                                          |

## 프로세스 규율 (프로젝트 정본)

외부 플러그인 skill 을 호출하지 않는다. 아래가 각 프로세스의 거처다.

| 프로세스           | 거처                                                                              |
| ------------------ | --------------------------------------------------------------------------------- |
| 요구사항/대안 탐색 | 대안 2개 이상 비교 — 질문은 CLAUDE.md §전제·관점 의문 처리 의 4개 결정 지점에서만 |
| 다단계 계획·실행   | ADR design breakdown (`docs/adr/design/*-breakdown.md`) + `execute-adr`           |
| 버그 root-cause    | `/fix` + `.claude/rules/` 의 실측 "Why" 기록                                      |
| TDD                | 메인 세션 직접 (RED-GREEN-REFACTOR) — `execute-adr` phase 절차                    |
| 완료 직전 검증     | CLAUDE.md §완료 기준 (live behavior 게이트) + `/review`                           |
| 코드 리뷰          | `/review` (메인 세션) / 런타임은 `/evaluate` / ADR 은 `review-adr`                |
| 격리 작업 공간     | worktree — `.claude/rules/git-workflow.md` §3                                     |
| 2+ 독립 작업 병렬  | CLAUDE.md §작업 워크플로 (대규모 작업)                                            |
| 머지 전 정리       | `.claude/rules/git-workflow.md` (main 직접 push, web PR 금지)                     |
