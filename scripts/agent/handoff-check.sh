#!/usr/bin/env bash
# 인수인계 상태 점검 — `handoff-check.sh [<project-dir>]`
#
# 세션 시작 표면 두 곳 (.claude/hooks/session-start.sh · scripts/codex/session-start.sh) 이 같이 부른다.
# 문제가 없으면 아무것도 내지 않는다. 판정 두 가지 (2026-12-15):
#   1. `.agent/task-state.json` 에 guard · stop · next 밖의 키가 있다 — 이 파일은 매 턴 컨텍스트에 들어가는
#      「현재 작업의 계약」 이라 결과 키가 쌓이면 낡은 내용이 계약으로 읽힌다 (98 키 · 58 KB 까지 자랐다).
#   2. 하루 넘게 열려 있는 run — hook · 게이트의 evidence 는 열려 있는 run 에 무조건 쌓이므로, 닫지 않은
#      run 이 이후 다른 작업의 근거를 받는다 (12-11 에 연 run 에 6일간 1,314건).
#   3. 새로 시작한 세션 (HANDOFF_STARTUP=1) 인데 최근 30분 안에 다른 세션이 이 checkout 의 파일을 고쳤다
#      (`.agent/session-edits/<session>.txt` — Claude 세션의 Edit/Write 기록). 같은 working tree · index 를
#      둘이 쓰면 남의 WIP 를 stage 하거나 덮는다 → worktree 로 옮기라고 알린다 (git-workflow.md §3).
#      clear · compact · resume 에는 내지 않는다 (자기 이전 세션 id 의 기록이 걸린다). Codex 세션의 편집은
#      기록이 없어 잡지 못한다.
# jq 가 없으면 조용히 끝낸다. 항상 exit 0 — 경고 전용.

set -uo pipefail

DIR="${1:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)}"
command -v jq >/dev/null 2>&1 || exit 0

STATE="$DIR/.agent/task-state.json"
if [ -f "$STATE" ]; then
  extra=$(jq -r '(keys - ["guard","stop","next","updatedAt","tip"]) as $k
    | if ($k | length) == 0 then empty
      else "\($k[0:6] | join(" · "))\(if ($k | length) > 6 then " 외 \(($k | length) - 6)개" else "" end)" end' "$STATE" 2>/dev/null || true)
  if [ -n "$extra" ]; then
    echo "- task-state 에 guard · stop · next 밖의 키: $extra — 결과는 run evidence · 커밋에 두고 키를 지운다 (AGENTS.md §작업 계약)"
  fi
fi

RUNS="${AGENT_RUNS_DIR:-$DIR/.agent/runs}"
if [ -f "$RUNS/current" ]; then
  cur=$(cat "$RUNS/current" 2>/dev/null || true)
  if [ -n "$cur" ] && [ -f "$RUNS/$cur/run.json" ]; then
    days=$(jq -r '(.startedAt // empty) | ((now - fromdateiso8601) / 86400 | floor)' "$RUNS/$cur/run.json" 2>/dev/null || true)
    if [ -n "$days" ] && [ "$days" -ge 1 ] 2>/dev/null; then
      echo "- 열린 run: $cur (${days}일 전 시작) — 지금 작업의 run 이 아니면 'pnpm agent:run -- close' 뒤 새로 시작한다 (hook evidence 가 이 run 에 쌓인다)"
    fi
  fi
fi

if [ "${HANDOFF_STARTUP:-0}" = 1 ] && [ -d "$DIR/.agent/session-edits" ]; then
  others=$(find "$DIR/.agent/session-edits" -name '*.txt' -mmin -30 ! -name "${HANDOFF_SESSION_ID:-_none_}.txt" 2>/dev/null | wc -l | tr -d ' ')
  if [ "${others:-0}" -gt 0 ]; then
    echo "- 최근 30분 안에 다른 세션 ${others}개가 이 checkout 의 파일을 고쳤다 — 그 세션이 아직 열려 있으면 파일을 고치기 전에 worktree 로 옮긴다 (EnterWorktree · .claude/rules/git-workflow.md §3)"
  fi
fi
exit 0
