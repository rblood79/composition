#!/usr/bin/env bash
# Antigravity PreToolUse Hook (run_command):
# 1. 커밋 메시지 금지 어휘 차단 ("발효" -> deny)
# 2. 명시 요청 없는 branch 분기 / PR 생성 확인 (ask)
# 3. 다른 세션 dirty 파일을 삼키는 전체 스테이징 확인 (ask)
set -uo pipefail

INPUT=$(cat)
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=/dev/null
. "$SCRIPT_DIR/agy-hook-utils.sh"

COMMAND=$(agy_hook_command "$INPUT")
[ -z "$COMMAND" ] && exit 0

PROJECT_DIR=$(agy_hook_project_dir "$INPUT")
LAST_INPUT=$(agy_hook_last_user_input "$INPUT")
CID=$(agy_hook_conversation_id "$INPUT")

# 1. 커밋 메시지 금지 어휘 차단
if printf '%s' "$COMMAND" | grep -qE '\bgit[[:space:]]+commit\b' && printf '%s' "$COMMAND" | grep -qE '발효'; then
  HIT=$(printf '%s' "$COMMAND" | grep -oE '[^[:space:]"'\'']*발효[^[:space:]"'\'']*' | head -3 | tr '\n' ' ')
  agy_emit_decision "deny" "커밋 메시지 금지 어휘 차단: \"발효\" (감지: $HIT). 대체어(전환 / 적용 / 도입 / 이관)로 바꿔 재시도하세요."
  exit 0
fi

# 2. branch 분기 / PR 생성 가드 — 판정 · 통과 표현은 scripts/git-policy.sh (Claude hook 과 같은 정본)
# shellcheck source=/dev/null
. "$SCRIPT_DIR/../../scripts/git-policy.sh"
KINDS=$(git_policy_triggers "$COMMAND") && POLICY_RC=0 || POLICY_RC=$?
if [ "$POLICY_RC" -eq 0 ] && ! git_policy_requested "$LAST_INPUT" "$KINDS"; then
  agy_emit_decision "ask" "branch/PR 명령 감지($(git_policy_describe "$KINDS")). 기본 흐름은 main 직접 커밋·push입니다(AGENTS.md §Git). 계속할까요?"
  exit 0
elif [ "$POLICY_RC" -gt 1 ]; then
  agy_emit_decision "ask" "branch/PR 여부를 판정하지 못했습니다(scripts/git-policy.sh). 계속할까요?"
  exit 0
fi

# 3. 전체 스테이징 가드
END='([[:space:];&|)]|$)'
MODE=""
if printf '%s' "$COMMAND" | grep -qE "(^|[^[:alnum:]_])git[[:space:]]+add[[:space:]]([^;&|]*[[:space:]])?(-A|--all|\.|:/)$END"; then
  MODE="all"
elif printf '%s' "$COMMAND" | grep -qE "(^|[^[:alnum:]_])git[[:space:]]+add[[:space:]]([^;&|]*[[:space:]])?(-u|--update)$END"; then
  MODE="tracked"
elif printf '%s' "$COMMAND" | grep -qE "(^|[^[:alnum:]_])git[[:space:]]+commit[[:space:]]([^;&|]*[[:space:]])?(-[b-zA-Z]*a[a-zA-Z]*|--all)$END"; then
  MODE="tracked"
fi

[ -z "$MODE" ] && exit 0
git -C "$PROJECT_DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1 || exit 0

LOG=""
case "$CID" in ""|*[!A-Za-z0-9_-]*) ;; *) LOG="$PROJECT_DIR/.agent/session-edits/$CID.txt" ;; esac

FOREIGN=""
COUNT=0
while IFS= read -r line; do
  [ -z "$line" ] && continue
  status="${line:0:2}"
  path="${line:3}"
  case "$path" in *" -> "*) path="${path##* -> }" ;; esac
  [ "$MODE" = "tracked" ] && [ "$status" = "??" ] && continue
  if [ -n "$LOG" ] && grep -qxF -- "$path" "$LOG" 2>/dev/null; then continue; fi
  COUNT=$((COUNT + 1))
  [ "$COUNT" -le 15 ] && FOREIGN="${FOREIGN}  ${status} ${path}
"
done <<LIST
$(git -C "$PROJECT_DIR" -c core.quotePath=false status --porcelain --untracked-files=all 2>/dev/null)
LIST

[ "$COUNT" -eq 0 ] && exit 0

MORE=""
[ "$COUNT" -gt 15 ] && MORE="  … 외 $((COUNT - 15))개
"
agy_emit_decision "ask" "전체 스테이징 — 이 세션이 편집하지 않은 변경 ${COUNT}개가 함께 올라갑니다:
${FOREIGN}${MORE}자기 파일만 올리려면 git add <paths> 또는 git commit -- <paths> 를 사용하세요 (.agents/rules/git-workflow.md)."
exit 0
