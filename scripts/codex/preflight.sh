#!/usr/bin/env bash
# codex:preflight — 완료 전 기본 게이트 묶음.
#
# 게이트의 출력은 로그 파일로 보내고 화면에는 게이트마다 한 줄 (이름 · 결과 · 시간 · 게이트의 마지막
# 상태 줄) 만 낸다. 실패한 게이트는 끝 30줄과 로그 경로를 내고, 뒤 게이트도 끝까지 실행한다 — 한 번의
# 실행으로 전체 실패 목록을 본다. 출력 형식은 scripts/agent/work.sh 의 run_step 과 같다.
#
# Why (2026-12-15): 사슬을 `&&` 로 그대로 흘리던 때 전부 통과한 실행이 419줄 · 29 KB 였다 (jsdom 경고
#   204줄 · catalog ✓ 목록 130줄). 완료 직전마다 그 출력이 에이전트 컨텍스트에 들어갔고, 첫 실패에서
#   멈춰 뒤 게이트의 실패는 다음 실행에서야 보였다.
#
# exit: 0 = 전부 통과 · 1 = 실패 있음. 게이트 하나만 자세히 보려면 `pnpm run <게이트>` 를 직접 실행한다.

set -uo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
source "$ROOT_DIR/scripts/codex/env.sh"
set +e
codex_activate_env
cd "$ROOT_DIR"

GATES="codex:guard codex:format:check codex:typecheck codex:registration codex:css-boundary codex:chart-contract codex:design-system codex:self-import codex:agent-catalog codex:skills:gate codex:adr-reviews docs:rule-size docs:changelog:check"

LOG_REL=".agent/logs/preflight"
mkdir -p "$ROOT_DIR/$LOG_REL"

# 게이트가 마지막에 남긴 상태 줄 ([codex:…] 통과 · 스킵 사유 · == 결과 ==) — 없으면 마지막 비어 있지 않은 줄
last_status() {
  local line
  line=$(sed -E $'s/\x1b\\[[0-9;]*[A-Za-z]//g' "$1" | grep -E '^(\[|== 결과)' | tail -1)
  [ -n "$line" ] || line=$(sed -E $'s/\x1b\\[[0-9;]*[A-Za-z]//g' "$1" | grep -v '^[[:space:]]*$' | tail -1)
  printf '%s' "$line" | cut -c1-110
}

TOTAL=0; FAILED=0
echo "[codex:preflight] 게이트 출력은 $LOG_REL/ 에 저장"
for gate in $GATES; do
  TOTAL=$((TOTAL + 1))
  log="$LOG_REL/$(printf '%s' "$gate" | tr ':' '-').log"
  start=$SECONDS; rc=0
  codex_pnpm run "$gate" >"$ROOT_DIR/$log" 2>&1 || rc=$?
  took=$((SECONDS - start))
  if [ "$rc" -eq 0 ]; then
    printf '  %-22s pass %4ss  %s\n' "$gate" "$took" "$(last_status "$ROOT_DIR/$log")"
  else
    FAILED=$((FAILED + 1))
    printf '  %-22s fail %4ss  exit %s — 로그: %s\n' "$gate" "$took" "$rc" "$log"
    tail -30 "$ROOT_DIR/$log" | sed 's/^/      /'
  fi
done

if [ "$FAILED" -gt 0 ]; then
  echo "[codex:preflight] 실패 $FAILED · 통과 $((TOTAL - FAILED)) (전체 $TOTAL)"
  exit 1
fi
echo "[codex:preflight] 통과 $TOTAL/$TOTAL"
