#!/usr/bin/env bash
# Antigravity hook stdin/stdout helper (protojson camelCase adapter).
# macOS bash 3.2 compatible.

agy_hook_project_dir() {
  local input="${1:-}"
  local candidate=""
  local git_root=""

  if command -v jq >/dev/null 2>&1 && [ -n "$input" ]; then
    candidate=$(printf '%s' "$input" | jq -r '.cwd // .workspacePaths[0] // empty' 2>/dev/null || true)
  fi

  if [ -z "$candidate" ]; then
    candidate="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
  fi

  git_root=$(git -C "$candidate" rev-parse --show-toplevel 2>/dev/null || true)
  if [ -n "$git_root" ]; then
    printf '%s\n' "$git_root"
  else
    printf '%s\n' "$candidate"
  fi
}

agy_hook_file_path() {
  local input="${1:-}"
  command -v jq >/dev/null 2>&1 || return 0
  [ -n "$input" ] || return 0
  printf '%s' "$input" | jq -r '.toolCall.args.Path // .toolCall.args.TargetFile // .toolCall.args.path // .toolCall.args.file_path // empty' 2>/dev/null || true
}

agy_hook_command() {
  local input="${1:-}"
  command -v jq >/dev/null 2>&1 || return 0
  [ -n "$input" ] || return 0
  printf '%s' "$input" | jq -r '.toolCall.args.CommandLine // .toolCall.args.command // empty' 2>/dev/null || true
}

agy_hook_conversation_id() {
  local input="${1:-}"
  command -v jq >/dev/null 2>&1 || return 0
  [ -n "$input" ] || return 0
  printf '%s' "$input" | jq -r '.conversationId // empty' 2>/dev/null || true
}

agy_hook_last_user_input() {
  local input="${1:-}"
  command -v jq >/dev/null 2>&1 || return 0
  [ -n "$input" ] || return 0
  printf '%s' "$input" | jq -r '.lastUserInput // empty' 2>/dev/null || true
}

agy_hook_rel_path() {
  local project_dir="$1"
  local file_path="$2"
  case "$file_path" in
    "$project_dir"/*)
      printf '%s\n' "${file_path#"$project_dir"/}"
      return 0
      ;;
    /*)
      return 1
      ;;
    *)
      printf '%s\n' "$file_path"
      return 0
      ;;
  esac
}

agy_emit_decision() {
  local decision="$1"
  local reason="$2"
  if command -v jq >/dev/null 2>&1; then
    jq -n --arg d "$decision" --arg r "$reason" '{
      decision: $d,
      reason: $r
    }'
  fi
}
