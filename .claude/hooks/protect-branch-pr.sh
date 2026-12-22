#!/bin/bash
# PreToolUse Hook (Bash matcher): branch 분기 / PR 생성 차단
#
# 2026-05-12 신설 — ADR-123~126 retro E6 (retro 결과 PR #277 머지 발견 후 추가;
# 원 plan 파일은 소멸 — 정책 정본은 .claude/rules/git-workflow.md)
#
# Why: 메모리 `feedback-pr-vs-direct-push` "web PR 자체 금지. 예외 없음."
# 그러나 본 plan 의 E1 hook (derived-adr-block.sh) 은 ADR 신규 파일만 차단 — branch/PR
# 영역 미포함. PR #277 (claude/adr-128-vocabulary-alignment → main) 머지 우회 사례
# 후속 보강.
#
# 동작:
#   1. 명령을 하나씩 나눠 branch 만들기 · main 이 아닌 곳으로 push · PR 생성을 찾는다
#      (판정 · 사용자 메시지 추출 · 통과 표현은 scripts/git-policy.sh — Antigravity git-guard 와 같은 정본).
#   2. transcript 의 최근 사용자 메시지 8개에 요청 표현이 있으면 통과, 없으면 deny.
#   3. transcript 를 읽을 수 없거나 명령을 판정하지 못하면 ask.
#
# 통과 (일상 git 명령): `git push origin main` · `HEAD:main` · `git checkout <기존 branch>` · branch 목록/삭제.

set -euo pipefail

INPUT=$(cat)
TOOL_NAME=$(echo "$INPUT" | jq -r '.tool_name // empty' 2>/dev/null)
COMMAND=$(echo "$INPUT" | jq -r '.tool_input.command // empty' 2>/dev/null)
TRANSCRIPT=$(echo "$INPUT" | jq -r '.transcript_path // empty' 2>/dev/null)

# Bash tool 만 매칭
if [ "$TOOL_NAME" != "Bash" ]; then
  exit 0
fi

[ -z "$COMMAND" ] && exit 0

# shellcheck source=/dev/null
. "$(cd "$(dirname "$0")/../.." && pwd)/scripts/git-policy.sh"

KINDS=$(git_policy_triggers "$COMMAND") && POLICY_RC=0 || POLICY_RC=$?
[ "$POLICY_RC" -eq 1 ] && exit 0
if [ "$POLICY_RC" -eq 0 ]; then
  TRIGGERED=$(git_policy_describe "$KINDS")
else
  TRIGGERED="명령을 판정하지 못함 (scripts/git-policy.sh)"
fi

# 여기 도달 = 차단 대상 명령. transcript 에서 사용자 명시 발의 evidence 검증
if [ "$POLICY_RC" -ne 0 ] || [ -z "$TRANSCRIPT" ] || [ ! -f "$TRANSCRIPT" ]; then
  # 판정 실패 · transcript 접근 불가 → 안전하게 ask
  if command -v jq >/dev/null 2>&1; then
    jq -n --arg t "$TRIGGERED" '{
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "ask",
        permissionDecisionReason: ("branch/PR 명령 — 검증 불가, 사용자 1회 confirm 필요: " + $t)
      }
    }'
  else
    echo "branch/PR 명령 — 검증 불가: $TRIGGERED" >&2
    exit 2
  fi
  exit 0
fi

if git_policy_requested "$(recent_user_messages "$TRANSCRIPT" 8)" "$KINDS"; then
  exit 0
fi

# evidence 없음 → deny
REASON_TEXT=$(cat <<INNER_EOF
자동 branch/PR 명령 차단: $TRIGGERED
명령: $COMMAND

직전 8개 사용자 메시지에 PR/branch 를 명시한 요청 표현이 없습니다.
필요 키워드 (case-insensitive):
  - 한국어: "PR 생성/만들/머지" / "branch 분기/분리/생성" / "feature branch" / "워크트리 push"
  - 영어: "create PR" / "make PR" / "merge PR" / "new branch" / "feature branch"

[정책 근거]
- composition .claude/rules/git-workflow.md (정본 — web PR 자체 금지 정책, 2026-04-27 강화)
- ~/.claude/projects/-Users-admin-work-composition/memory/feedback-pr-vs-direct-push.md

[해결 방법]
1. main 직접 push 가능한지 먼저 점검:
   git push origin main (default 흐름)
2. main 차단 시 사용자에게 직접 ! 명령 실행 요청
3. PR 가 정말 필요하면 사용자 명시 발의 ("PR 생성해줘") 받은 후 재시도

[Edge case 우회]
- worktree 작업도 main 직접 통합 (PR 불필요): git fetch origin && git rebase origin/main → git push origin HEAD:main
- 사용자 명시 "PR 만들어줘" 시점에만 통과 — 자동 발의 절대 금지
INNER_EOF
)

if command -v jq >/dev/null 2>&1; then
  jq -n --arg r "$REASON_TEXT" '{
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: $r
    }
  }'
else
  echo "$REASON_TEXT" >&2
  exit 2
fi
exit 0
