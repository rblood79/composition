#!/usr/bin/env bash
# Antigravity Stop Hook:
# 이 세션이 실제로 편집해 아직 dirty 인 파일만 대상으로 spec/CSS 재생성, ADR closure, type-check 를 검증한다.
set -euo pipefail

INPUT=$(cat)
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=/dev/null
. "$SCRIPT_DIR/agy-hook-utils.sh"

TERM_REASON=""
EXEC_NUM=0
if command -v jq >/dev/null 2>&1 && [ -n "$INPUT" ]; then
  TERM_REASON=$(printf '%s' "$INPUT" | jq -r '.terminationReason // empty' 2>/dev/null || true)
  EXEC_NUM=$(printf '%s' "$INPUT" | jq -r '.executionNum // 0' 2>/dev/null || echo 0)
fi

case "$TERM_REASON" in
  ""|NO_TOOL_CALL) ;;
  *) exit 0 ;;
esac

if [ "${EXEC_NUM:-0}" -ge 3 ]; then
  exit 0
fi

PROJECT_DIR=$(agy_hook_project_dir "$INPUT")
CID=$(agy_hook_conversation_id "$INPUT")
[ -n "$CID" ] || exit 0
case "$CID" in *[!A-Za-z0-9_-]*) exit 0 ;; esac

LOG="$PROJECT_DIR/.agent/session-edits/$CID.txt"
[ -f "$LOG" ] || exit 0

cd "$PROJECT_DIR"
DIRTY_FILES=$({ git diff --name-only HEAD; git ls-files --others --exclude-standard; } 2>/dev/null | sort -u || true)
[ -z "$DIRTY_FILES" ] && exit 0

SESSION_DIRTY=$(comm -12 <(sort -u "$LOG") <(printf '%s\n' "$DIRTY_FILES") || true)
[ -z "$SESSION_DIRTY" ] && exit 0

# Node / pnpm PATH 활성화 (mise 포함)
if [ -f "$PROJECT_DIR/scripts/codex/env.sh" ]; then
  # shellcheck source=/dev/null
  . "$PROJECT_DIR/scripts/codex/env.sh"
  codex_activate_env >/dev/null 2>&1 || true
fi

# 1. spec rebuild gate
SPEC_FLAG="$PROJECT_DIR/.claude/.spec-rebuild-pending"
if [ -f "$SPEC_FLAG" ] && printf '%s\n' "$SESSION_DIRTY" | grep -qE '^packages/rendering/(src|scripts)/'; then
  if ! BUILD_OUTPUT=$(pnpm build:specs 2>&1); then
    agy_emit_decision "continue" "build:specs 실패. spec 빌드 에러를 수정하세요:

$(printf '%s\n' "$BUILD_OUTPUT" | tail -30)"
    exit 0
  fi
  rm -f "$SPEC_FLAG"
fi

# 2. CSS regen gate (ADR-913 R6)
CSS_FLAG="$PROJECT_DIR/.claude/.css-regen-pending"
if [ -f "$CSS_FLAG" ] && printf '%s\n' "$SESSION_DIRTY" | grep -qE '^packages/shared/src/catalog/'; then
  GENERATED_DIR="packages/shared/src/components/styles/generated"
  if ! CSS_OUTPUT=$(pnpm generate:css 2>&1); then
    agy_emit_decision "continue" "generate:css 실패. catalog rule table 변경 후 CSS 재생성 에러를 수정하세요:

$(printf '%s\n' "$CSS_OUTPUT" | tail -30)"
    exit 0
  fi
  VALIDATE_OUTPUT=$(pnpm validate:sync 2>&1 || true)
  rm -f "$CSS_FLAG"
  CSS_DIFF=$(git diff --name-only HEAD -- "$GENERATED_DIR" 2>/dev/null || true)
  if [ -n "$CSS_DIFF" ]; then
    agy_emit_decision "continue" "catalog rule table 편집으로 generated CSS 가 재생성됐습니다. 커밋에 포함하세요:

$CSS_DIFF

validate:sync 결과(참고):
$(printf '%s\n' "$VALIDATE_OUTPUT" | tail -10)"
    exit 0
  fi
fi

# 3. ADR Implemented 승격 검사
if printf '%s\n' "$SESSION_DIRTY" | grep -qE '^docs/adr/(completed/)?[^/]+\.md$'; then
  if [ -x "$PROJECT_DIR/.claude/hooks/adr-status-sync-check.sh" ]; then
    ADR_OUT=$(printf '{}' | CLAUDE_PROJECT_DIR="$PROJECT_DIR" "$PROJECT_DIR/.claude/hooks/adr-status-sync-check.sh" 2>&1 || true)
    if printf '%s' "$ADR_OUT" | jq -e '.decision == "block"' >/dev/null 2>&1; then
      ADR_REASON=$(printf '%s' "$ADR_OUT" | jq -r '.reason // "ADR Implemented 승격 검증 실패"')
      agy_emit_decision "continue" "$ADR_REASON"
      exit 0
    fi
  fi
fi

# 4. TypeScript type-check — 이 세션이 편집해 아직 dirty 인 .ts/.tsx 가 속한 패키지만
#    (2026-12-22 사용자 결정, .claude/hooks/type-check-gate.sh 와 같은 범위. 전체는 codex:preflight)
FILTERS=()
for dir in $(printf '%s\n' "$SESSION_DIRTY" | grep -E '\.(ts|tsx)$' | grep -oE '^(apps|packages)/[^/]+' | sort -u); do
  name=$(jq -r 'select(.scripts["type-check"] != null) | .name // empty' "$dir/package.json" 2>/dev/null || true)
  [ -n "$name" ] && FILTERS+=(--filter "$name")
done
if [ "${#FILTERS[@]}" -gt 0 ]; then
  if ! TC_OUTPUT=$(pnpm "${FILTERS[@]}" run type-check 2>&1); then
    agy_emit_decision "continue" "type-check 실패 (pnpm ${FILTERS[*]} run type-check). 타입 오류를 수정하세요:

$(printf '%s\n' "$TC_OUTPUT" | tail -40)"
    exit 0
  fi
fi

exit 0
