#!/bin/bash
# Codex session bootstrap: surface high-signal context before coding.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
source "$ROOT_DIR/scripts/codex/env.sh"
codex_activate_env
cd "$ROOT_DIR"

print_section() {
  local title="$1"
  echo
  echo "=== ${title} ==="
}

print_section "Codex Session Start"
echo "repo: $(basename "$ROOT_DIR")"
echo "branch: $(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo unknown)"
echo "head: $(git rev-parse --short HEAD 2>/dev/null || echo unknown)"
echo "mise: ${CODEX_MISE_STATUS:-unknown}"

print_section "Priority Context"
for path in \
  "AGENTS.md" \
  ".agents/README.md" \
  ".agents/skills/INDEX.md" \
  ".agents/progress.md"
do
  if [ -f "$path" ]; then
    echo "- $path"
  else
    echo "- (missing) $path"
  fi
done

handoff_lines="$(HANDOFF_STARTUP=1 bash scripts/agent/handoff-check.sh "$ROOT_DIR" 2>/dev/null || true)"
if [ -n "$handoff_lines" ]; then
  print_section "인수인계 상태 (정리 필요)"
  printf '%s\n' "$handoff_lines"
fi

print_section "Recent Changelog Header"
# 새 항목은 docs/changelog/YYYY-MM-DD-<slug>.md 조각 (2026-12-15 부터) — 가장 늦은 조각의 첫 줄을 낸다.
# 조각이 아직 없으면 보관본 docs/CHANGELOG.md 의 첫 헤더.
latest_fragment="$({ ls docs/changelog 2>/dev/null || true; } \
  | { grep -E '^[0-9]{4}-[0-9]{2}-[0-9]{2}-[a-z0-9-]+\.md$' || true; } | sort | tail -1)"
if [ -n "$latest_fragment" ]; then
  head -1 "docs/changelog/$latest_fragment" || true
  echo "(docs/changelog/$latest_fragment — 전체: pnpm docs:changelog -n 5)"
elif [ -f "docs/CHANGELOG.md" ]; then
  awk '/^## \[/{print; exit}' docs/CHANGELOG.md || true
  echo "(보관본 docs/CHANGELOG.md — 새 항목은 docs/changelog/ 에 파일로)"
else
  echo "docs/changelog/ 조각 · docs/CHANGELOG.md 없음"
fi

print_section "Quality Gates"
echo "1) pnpm run codex:guard        # protected-file check"
echo "2) pnpm run codex:format:check # 읽기 전용 포맷 검사; 수정은 codex:format -- <소유 파일>"
echo "3) pnpm run codex:typecheck    # only when TS changed"
echo "4) pnpm run codex:preflight    # completion gate"
echo "5) pnpm run codex:agent-catalog # .claude <-> .agents catalog drift gate"
echo "6) pnpm run codex:hooks:selftest # Codex lifecycle hook stdin/evidence contract"

print_section "Harness Commands"
echo "- pnpm run codex:harness -- start"
echo "- pnpm run codex:route -- \"<prompt>\""
echo "- pnpm run codex:snapshot"
echo "- pnpm run codex:preflight"
echo "- pnpm run agent:run -- start --understood-as \"<request restated>\"   # evidence ledger (local)"
echo "- pnpm run agent:dashboard   # evidence 관측 (run · gate 마지막 실행 · live/test 존재 · fix scope · drift · block/escape)"
echo "- pnpm run agent:work -- verify   # scope-selected gates → ledger (guard/vitest related/pkg typecheck/registration; render→cross-check, user-visible→live block)"

print_section "Git Working Tree"
git status --short

print_section "Changed File Count"
changed_count="$(codex_changed_files | wc -l | tr -d ' ')"
echo "${changed_count} files"
