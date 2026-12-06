#!/bin/bash
# Codex gate: 패키지 자기 import 금지 — 항상 실행 (TS 파서만 쓰는 정적 검사, 1 초 안쪽).
#
# 패키지 안의 소스가 자기 패키지 이름 (`@composition/shared` 등) 으로 자기 자신을 import 하면 barrel 을 거치는
# 순환이 생긴다 (2026-12-06 · 15 파일 순환). 규칙과 사유: scripts/codex/self-import-gate.mjs 머리말.
#
# 종료 코드: 0 — PASS · ≠0 — 자기 import 발견 (병합 차단)

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
source "$ROOT_DIR/scripts/codex/env.sh"
codex_activate_env
cd "$ROOT_DIR"

echo "[codex:self-import] 패키지 자기 import 게이트"
if node scripts/codex/self-import-gate.mjs; then
  CODEX_GATE_NAME=codex:self-import codex_evidence self-import pass --target self-import-gate
else
  rc=$?
  CODEX_GATE_NAME=codex:self-import codex_evidence self-import fail --target self-import-gate --exit "$rc"
  exit "$rc"
fi
