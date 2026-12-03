# Git 작업 흐름 — web PR 자체 금지 정책

> **2026-04-27 강화**. 로컬 작업 환경에서 모델이 스스로 PR · branch 를 만들지 않는다 — 어떤 사유 (안전 · CRITICAL · worktree · main 차단) 로도 예외 없음. 사용자가 명시적으로 요청했을 때만 한다 (§6). 사용자 자동화 흐름 차단 방지가 본질.

## 1. 정책

**default 흐름**:

```bash
git add -A
git commit -m "..."
git push origin main
```

**예외 — 같은 checkout 에 다른 세션의 변경이 있을 때**: 커밋 직전 `git status --short` 에 자기가 편집하지 않은 파일 (병렬 세션 WIP · Cursor 수동 편집 · 이미 스테이징된 다른 세션의 삭제) 이 보이면 `git add -A` 도 `git add -u <dir>` 도 쓰지 않는다. 자기 파일만 `git add <paths>` 또는 `git commit -- <paths>` (pathspec 커밋) 로 커밋한다. 파일이 많아도 같다. Why: 2026-07-25 `3045fd979` · 2026-08-30 `47636a999` 에서 병렬 세션의 미커밋 WIP 와 승인 대기 삭제가 잘못된 메시지로 main 에 push 됐다. 집행: `protect-git-add-all.sh` 가 `git add -A · -u · .` · `git commit -a` 때 이 세션이 Edit/Write 로 고치지 않은 변경 (`track-session-edits.sh` 기록 밖) 이 있으면 목록과 함께 확인을 묻는다 — Bash 로 만든 자기 변경도 목록에 나온다.

- **zsh 경로 목록**: 배열 (`files=(a b); git add -- "${files[@]}"`) 이나 경로를 직접 적는다. 따옴표 없는 문자열 변수는 zsh 가 나누지 않아 경로 하나로 넘어가고 add 가 실패한다. 없는 경로가 하나라도 있으면 pathspec add 전체가 멈춘다.
- **범위 없는 「커밋하고 push」**: 자기 변경을 먼저 커밋·push 한 뒤, 남은 미커밋 파일을 출처 추정별로 묶어 보여 주고 별도 커밋으로 나눌지 묻는다. 말없이 남겨 두지 않는다.
- **push 전 번호 충돌**: `git fetch` 후 origin/main 의 새 커밋과 contract 버전 · ADR 번호가 겹치지 않는지 확인한다 (병렬 세션이 같은 번호를 먼저 올린 사례 — contract 65 → 66).

**금지 행위** (사용자 명시 요청이 없을 때 — §6): `gh pr create` · web UI PR 생성 · `git checkout -b` 분기 후 push · `git push -u origin <branch>` · PR URL (`.../pull/new/...`) 출력 · PR body 템플릿 제공. 「안전 차원에서 PR」 · 「CRITICAL 이니 PR」 · 「worktree 라 PR 자연」 은 모두 틀림 — CRITICAL 도 main 직접.

## 2. 왜

PR 은 「안전」 이 아니라 사용자 워크플로우 강제 차단이다: push → PR URL → 브라우저 머지 → main pull 로 사용자 개입이 3-4회 생기고, fix #1 → fix #2 → closure 같은 연쇄 커밋이 매 단계 머지 대기로 끊기며, 그동안 다음 단계를 못 해 세션 컨텍스트를 다시 불러야 한다. `gh` 가 있어도 PR 생성에 쓰지 않는다. 2026-04 한 달에 8회 재발한 뒤 절대 정책이 됐다.

## 3. worktree 작업 통합 (PR 불필요)

worktree 의 격리 가치 = 작업 중 main 오염 방지. main 통합은 일반 merge:

```bash
cd <worktree-path> && git add -A && git commit -m "..."   # 1) worktree branch 에 커밋
cd /Users/admin/work/composition
git merge <worktree-branch> && git push origin main        # 2) main 에 직접 merge + push
git worktree remove <worktree-path>                        # 3) 정리 — branch 삭제는 명시 승인 후
```

## 4. main push 차단 시 대응

`git push origin main` 이 권한 차단되면 branch 분리 + push 로 **자동 우회하지 않는다**. 「main push 권한 차단됨. `! git push origin main` 직접 실행 또는 권한 부여 후 알려주세요」 로 보고한다.

## 5. settings 우선 — 메모리 entry stale 가능

PR/push 정책 의문은 settings 4 파일 (`.claude/settings.json` · `.claude/settings.local.json` · `~/.claude/settings.json` · `~/.claude/settings.local.json`) 과 `.claude/hooks/protect-branch-pr.sh` 를 직접 확인한다. 메모리 (특히 세션 인수인계의 「main 차단」 류) 는 stale 일 수 있다 — 「main 차단되어 있을 테니 PR」 같은 가정 금지.

## 6. 사용자 명시 요청 시에만 분기 · PR

「PR 생성해줘」 · 「원격에 push 해」 · 「branch push 해라」 · 「feature branch 로 분리」 처럼 명시한 경우에만 분기 · branch push · PR 생성을 한다 (`protect-branch-pr.sh` 가 최근 사용자 메시지에 이런 표현이 없으면 막는다). 그 외는 모두 main 직접.

관련: 메모리 `feedback-pr-vs-direct-push.md` (사건별 기록 · 사용자 지적 원문) · `feedback-settings-precedence-over-stale-memory.md` · `feedback-git-add-all-swallows-parallel-session-wip` · AGENTS.md §Git·문서·보호 파일.
