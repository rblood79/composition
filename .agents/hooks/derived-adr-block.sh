#!/usr/bin/env bash
# Antigravity PreToolUse Hook: 사용자 요청 없는 신규 ADR 파일 생성 시 확인 요청 (ask)
set -euo pipefail

INPUT=$(cat)
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=/dev/null
. "$SCRIPT_DIR/agy-hook-utils.sh"

FILE_PATH=$(agy_hook_file_path "$INPUT")
[ -z "$FILE_PATH" ] && exit 0

PROJECT_DIR=$(agy_hook_project_dir "$INPUT")
REL_PATH=$(agy_hook_rel_path "$PROJECT_DIR" "$FILE_PATH" || true)
[ -z "$REL_PATH" ] && exit 0

case "$REL_PATH" in
  docs/adr/design/*|docs/adr/reviews/*|docs/adr/completed/*)
    exit 0
    ;;
  docs/adr/[0-9]*.md)
    if [ -f "$PROJECT_DIR/$REL_PATH" ]; then
      exit 0
    fi
    ;;
  *)
    exit 0
    ;;
esac

LAST_INPUT=$(agy_hook_last_user_input "$INPUT")
if printf '%s' "$LAST_INPUT" | grep -qiE '\bADR[-_[:space:]]*[0-9]*\b|/create-adr|create-adr'; then
  exit 0
fi

REASON="사용자 요청이 명시되지 않은 신규 ADR 파일 생성($REL_PATH)입니다. 신규 ADR은 사용자가 create-adr을 요청했을 때만 생성합니다 — 계속할까요?"
agy_emit_decision "ask" "$REASON"
exit 0
