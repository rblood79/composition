#!/usr/bin/env bash
# Antigravity PostToolUse Hook (write_file/edit_file):
# 1. 세션 편집 경로 기록 (.agent/session-edits/<conversationId>.txt)
# 2. spec / catalog 편집 flag touch (.claude/.spec-rebuild-pending, .claude/.css-regen-pending)
# 3. 일반 파일 로컬 Prettier 자동 포맷 (심링크 · 자동 다운로드 제외)
set -euo pipefail

INPUT=$(cat)
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=/dev/null
. "$SCRIPT_DIR/agy-hook-utils.sh"

PROJECT_DIR=$(agy_hook_project_dir "$INPUT")
FILE_PATH=$(agy_hook_file_path "$INPUT")
CID=$(agy_hook_conversation_id "$INPUT")

[ -z "$FILE_PATH" ] && exit 0

# 1. 세션 편집 기록
if [ -n "$CID" ]; then
  case "$CID" in
    *[!A-Za-z0-9_-]*) ;;
    *)
      if REL=$(agy_hook_rel_path "$PROJECT_DIR" "$FILE_PATH"); then
        DIR="$PROJECT_DIR/.agent/session-edits"
        mkdir -p "$DIR" 2>/dev/null || true
        LOG="$DIR/$CID.txt"
        grep -qxF -- "$REL" "$LOG" 2>/dev/null || printf '%s\n' "$REL" >> "$LOG" 2>/dev/null || true
        find "$DIR" -name '*.txt' -mtime +7 -delete 2>/dev/null || true
      fi
      ;;
  esac
fi

# 2. spec / catalog rebuild flag
REL_OR_RAW=$(agy_hook_rel_path "$PROJECT_DIR" "$FILE_PATH" || printf '%s' "$FILE_PATH")
case "$REL_OR_RAW" in
  packages/rendering/src/*|packages/rendering/scripts/*)
    touch "$PROJECT_DIR/.claude/.spec-rebuild-pending" 2>/dev/null || true
    ;;
esac
case "$REL_OR_RAW" in
  packages/shared/src/components/styles/generated/*)
    :
    ;;
  packages/shared/src/catalog/*)
    touch "$PROJECT_DIR/.claude/.css-regen-pending" 2>/dev/null || true
    ;;
esac

# 3. 일반 파일 로컬 Prettier 포맷
PRETTIER="$PROJECT_DIR/node_modules/.bin/prettier"
TARGET="$FILE_PATH"
case "$TARGET" in
  /*) ;;
  *) TARGET="$PROJECT_DIR/$TARGET" ;;
esac

if printf '%s' "$TARGET" | grep -qE '\.(ts|tsx|js|jsx|mjs|cjs|css|json|md)$' \
  && [ -f "$TARGET" ] && [ ! -L "$TARGET" ] && [ -x "$PRETTIER" ]; then
  cd "$PROJECT_DIR"
  "$PRETTIER" --write --ignore-path "$PROJECT_DIR/.prettierignore" -- "$TARGET" >/dev/null 2>&1 || true
fi

exit 0
