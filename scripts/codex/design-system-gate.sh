#!/bin/bash
# Codex gate: ADR-345 디자인 시스템 한 벌 — 항상 실행 (shared · builder 정적 테스트, 수 초).
#
# 기본 한 벌 (S2) 의 계약: rule 표 정적 검사 (`componentRulesTable.static`) · S2 설치본 대조
# (`d3S2Alignment`) · 활성 한 벌을 거치지 않는 읽기 다섯 부류 (`adr345RuleReadGate`) · 공유 루트와 필수
# 별칭 (`adr345SharedRoot`) · 토큰 대응표 (`adr345TokenDependencies`) · 조건 소비자 (`adr345ConditionConsumers`).
# Preview · Publish 진입점 번들에 CSS 생성기가 없는지 (`design-system-bundle-gate.mjs`, esbuild 1 초 안).
#
# 종료 코드: 0 — PASS · ≠0 — 계약 실패 (병합 차단)

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
source "$ROOT_DIR/scripts/codex/env.sh"
codex_activate_env
cd "$ROOT_DIR"

echo "[codex:design-system] ADR-345 디자인 시스템 한 벌 게이트"
if codex_pnpm run test:design-system && node scripts/codex/design-system-bundle-gate.mjs; then
  CODEX_GATE_NAME=codex:design-system codex_evidence design-system pass --target test:design-system
else
  rc=$?
  CODEX_GATE_NAME=codex:design-system codex_evidence design-system fail --target test:design-system --exit "$rc"
  exit "$rc"
fi
