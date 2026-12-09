#!/usr/bin/env bash
# Antigravity PreToolUse Hook: 보호 파일 수정 차단 (scripts/protected-paths.sh 정본 사용)
set -euo pipefail

INPUT=$(cat)
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=/dev/null
. "$SCRIPT_DIR/agy-hook-utils.sh"
# shellcheck source=/dev/null
. "$SCRIPT_DIR/../../scripts/protected-paths.sh"

FILE_PATH=$(agy_hook_file_path "$INPUT")
[ -z "$FILE_PATH" ] && exit 0

WHY=$(protected_path_reason "$FILE_PATH") || exit 0
REASON="보호 파일 수정 차단: $FILE_PATH — $WHY
이 파일은 보안/설정 파일이므로 직접 수정이 금지됩니다. 사용자에게 확인을 요청하세요."

agy_emit_decision "deny" "$REASON"
exit 0
