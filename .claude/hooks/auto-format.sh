#!/bin/bash
# PostToolUse Hook: 파일 수정 후 자동 포매팅
# Edit/Write 완료 후 prettier 실행

set -euo pipefail

INPUT=$(cat)

FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty' 2>/dev/null)

if [ -z "$FILE_PATH" ]; then
  exit 0
fi

# 포매팅 대상 확장자만 처리
if echo "$FILE_PATH" | grep -qE '\.(ts|tsx|js|jsx|css|json|md)$'; then
  cd "${CLAUDE_PROJECT_DIR:-.}"
  PRETTIER="${CLAUDE_PROJECT_DIR:-.}/node_modules/.bin/prettier"
  if [ -x "$PRETTIER" ]; then
    "$PRETTIER" --write "$FILE_PATH" 2>/dev/null || true
  else
    # 설치본이 없으면 내려받지 않는다 (--no-install) — 의존성 없는 checkout 에서 Edit 마다 네트워크를 기다리지 않게
    npx --no-install prettier --write "$FILE_PATH" 2>/dev/null || true
  fi
fi

exit 0
