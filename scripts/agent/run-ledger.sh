#!/usr/bin/env bash
# Run manifest + evidence ledger (최소형) — `pnpm agent:run -- <cmd>`
#
# 한 작업(run) 의 "무엇으로 이해했나(understoodAs)" 와 "무엇을 실제로 실행·검증했나(evidence)"
# 를 local-only 로 남긴다. Claude Code 와 Codex 양쪽 hook/게이트가 같은 ledger 에 append 한다.
#
#   .agent/runs/<run-id>/run.json        — manifest (understoodAs / scope / skill·role / phase / gates / live scenario / uncertainty)
#   .agent/runs/<run-id>/evidence.jsonl  — append-only 사실 기록 (command · exit · target · artifact · pass/fail/skip+reason)
#   .agent/runs/<run-id>/artifacts/      — 스크린샷·로그 등
#   .agent/runs/current                  — 현재 run id (없으면 hook · 게이트의 evidence 는 조용히 no-op,
#                                           직접 부른 evidence 는 기록되지 않았다고 알리고 exit 2)
#
# Why (2026-08-27 paperthin·polysona 분석 병합 순서 ③ — Codex P1 스키마 + Claude P5):
#   ADR-144 (test/type-check PASS 로 Implemented 승격 → live 에서 미동작 → 34 commit revert) 와
#   polysona 의 해시 QA (`40 + hash % 56` 를 점수로 표시) 는 같은 클래스 — "검증했다" 가 실행 사실이
#   아니라 산문이었다. 완료 보고는 이 ledger 에서 나와야 한다. workflow runner (Codex P2) 는 이
#   최소형의 효용을 확인한 뒤 판단 (보류).
#
# 계약: `.agent/task-state.json` 의 guard/stop 은 복제·자동 변경하지 않는다 — manifest 는 경로 +
#   sha256 만 참조 (read-only snapshot). macOS bash 3.2 호환.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
RUNS_DIR="${AGENT_RUNS_DIR:-$ROOT_DIR/.agent/runs}"
CURRENT_FILE="$RUNS_DIR/current"

if [ "${1:-}" = "--" ]; then shift; fi
CMD="${1:-help}"; [ "$#" -gt 0 ] && shift

now_iso() { date -u +%Y-%m-%dT%H:%M:%SZ; }
host_name() {
  if [ -n "${CLAUDE_PROJECT_DIR:-}" ]; then echo claude
  elif [ -n "${CODEX_MISE_STATUS:-}" ] || [ -n "${CODEX_HOME:-}" ]; then echo codex
  else echo manual; fi
}
need_jq() { command -v jq >/dev/null 2>&1 || { echo "[agent:run] jq 필요" >&2; exit 2; }; }
current_id() { [ -f "$CURRENT_FILE" ] && cat "$CURRENT_FILE" || true; }
run_dir() { local id; id=$(current_id); if [ -n "$id" ]; then printf '%s/%s' "$RUNS_DIR" "$id"; fi; return 0; }
require_run() {
  local d; d=$(run_dir)
  if [ -z "$d" ] || [ ! -f "$d/run.json" ]; then echo "[agent:run] 진행 중인 run 없음 — 먼저 'start --understood-as \"...\"'" >&2; exit 2; fi
  printf '%s' "$d"
}
sha_of() { if command -v shasum >/dev/null 2>&1; then shasum -a 256 "$1" | awk '{print $1}'; else echo ""; fi; }
slug() { local v; v=$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9]+/-/g; s/^-+|-+$//g' | cut -c1-40); printf '%s' "${v:-run}"; }

case "$CMD" in
  start)
    need_jq
    UNDERSTOOD=""; ADR=""; INCLUDE=""; EXCLUDE=""; SKILL=""; ROLE=""; LIVE=""; GATES=""
    while [ "$#" -gt 0 ]; do
      case "$1" in
        --understood-as) UNDERSTOOD="$2"; shift 2 ;;
        --adr) ADR="$2"; shift 2 ;;
        --scope-include) INCLUDE="$2"; shift 2 ;;
        --scope-exclude) EXCLUDE="$2"; shift 2 ;;
        --skill) SKILL="$2"; shift 2 ;;
        --role) ROLE="$2"; shift 2 ;;
        --live) LIVE="$2"; shift 2 ;;
        --gates) GATES="$2"; shift 2 ;;
        *) echo "[agent:run] start: 알 수 없는 옵션 $1" >&2; exit 2 ;;
      esac
    done
    if [ -z "$UNDERSTOOD" ]; then
      echo "[agent:run] --understood-as \"<요청을 1줄로 재진술>\" 필수 (readchk — 잘못 이해했으면 여기서 드러난다)" >&2; exit 2
    fi
    ID="$(date +%Y%m%d-%H%M%S)-$(slug "${ADR:+adr-$ADR-}$UNDERSTOOD")"
    D="$RUNS_DIR/$ID"; mkdir -p "$D/artifacts"
    CONTRACT="$ROOT_DIR/.agent/task-state.json"
    CONTRACT_SHA=""; [ -f "$CONTRACT" ] && CONTRACT_SHA=$(sha_of "$CONTRACT")
    jq -n \
      --arg id "$ID" --arg ts "$(now_iso)" --arg host "$(host_name)" \
      --arg u "$UNDERSTOOD" --arg adr "$ADR" --arg inc "$INCLUDE" --arg exc "$EXCLUDE" \
      --arg skill "$SKILL" --arg role "$ROLE" --arg live "$LIVE" --arg gates "$GATES" \
      --arg cpath ".agent/task-state.json" --arg csha "$CONTRACT_SHA" \
      --arg head "$(git -C "$ROOT_DIR" rev-parse --short HEAD 2>/dev/null || echo unknown)" \
      '{
        id: $id, startedAt: $ts, endedAt: null, host: $host, headAtStart: $head,
        understoodAs: $u,
        adr: (if $adr == "" then null else $adr end),
        scope: { include: ($inc | split(",") | map(select(. != ""))), exclude: ($exc | split(",") | map(select(. != ""))) },
        skill: (if $skill == "" then null else $skill end),
        role: (if $role == "" then null else $role end),
        phase: { current: null, status: "started" },
        gates: { required: ($gates | split(",") | map(select(. != ""))) },
        liveScenario: (if $live == "" then null else $live end),
        uncertainty: [], residualRisk: [],
        contractRef: { path: $cpath, sha256: (if $csha == "" then null else $csha end), note: "read-only snapshot — guard/stop 은 복제·자동 변경하지 않는다" },
        result: null
      }' > "$D/run.json"
    : > "$D/evidence.jsonl"
    printf '%s' "$ID" > "$CURRENT_FILE"
    echo "[agent:run] started $ID"
    echo "understood as: $UNDERSTOOD"
    ;;

  evidence)
    # evidence <kind> <status> [--detail t] [--cmd c] [--exit n] [--target t] [--artifact p] [--skip-reason r] [--gate-added g]
    # run 이 없을 때: hook · 게이트 (AGENT_EVIDENCE_SOURCE 를 넘긴다) 는 조용한 no-op, 직접 호출은 exit 2.
    # 기록했으면 어느 run 에 들어갔는지 한 줄로 낸다 — 닫지 않은 다른 작업의 run 에 쌓이는 것을 호출자가 본다.
    KIND="${1:-}"; STATUS="${2:-}"; shift 2 2>/dev/null || { echo "[agent:run] evidence <kind> <pass|fail|skip|block|info> ..." >&2; exit 2; }
    DETAIL=""; ECMD=""; EXIT=""; TARGET=""; ARTIFACT=""; SKIP=""; GATE=""; FILES=""; REQUIRE=0
    while [ "$#" -gt 0 ]; do
      case "$1" in
        --detail) DETAIL="$2"; shift 2 ;;
        --cmd) ECMD="$2"; shift 2 ;;
        --exit) EXIT="$2"; shift 2 ;;
        --target) TARGET="$2"; shift 2 ;;
        --artifact) ARTIFACT="$2"; shift 2 ;;
        --skip-reason) SKIP="$2"; shift 2 ;;
        --gate-added) GATE="$2"; shift 2 ;;
        --files) FILES="$2"; shift 2 ;;
        --require) REQUIRE=1; shift ;;
        *) echo "[agent:run] evidence: 알 수 없는 옵션 $1" >&2; exit 2 ;;
      esac
    done
    case "$STATUS" in pass|fail|skip|block|info) ;; *) echo "[agent:run] status 는 pass|fail|skip|block|info" >&2; exit 2 ;; esac
    D=$(run_dir)
    if [ -z "$D" ] || [ ! -f "$D/run.json" ]; then
      if [ "$REQUIRE" = 1 ] || [ -z "${AGENT_EVIDENCE_SOURCE:-}" ]; then
        echo "[agent:run] 진행 중인 run 없음 — 기록 안 함. 먼저 'pnpm agent:run -- start --understood-as \"...\"'" >&2; exit 2
      fi
      exit 0
    fi
    need_jq
    # live-exercise pass 는 관찰 증거 파일이 있어야 기록한다 — 문장만으로 PASS 를 남기지 못하게 한다.
    # 증거 = run 폴더 artifacts/ 안의 비어 있지 않은 파일 (스크린샷 · console 덤프 · 상태 JSON · 하니스 출력),
    # 같은 내용은 pass 한 번에만 쓴다. Claude 세션 (CLAUDECODE=1) 은 그 파일을 Read 한 기록까지 요구한다
    # (.claude/hooks/track-evidence-read.sh 가 남긴다 — Codex · 터미널에는 Read hook 이 없어 요구하지 않는다).
    # 관찰 자체가 안 됐으면 (hidden 탭 · 서버 · 도구 불가) pass 가 아니라 block 으로 적는다.
    ASHA=""; AREAD=null
    if [ "$KIND" = live-exercise ] && [ "$STATUS" = pass ]; then
      [ -n "$ARTIFACT" ] || { echo "[agent:run] live-exercise pass 는 --artifact <증거 파일> 필수 (run 폴더 artifacts/ 안의 스크린샷 · console 덤프 · 상태 JSON · 하니스 출력). 관찰하지 못했으면 block 으로 기록" >&2; exit 2; }
      AFILE="$ARTIFACT"
      case "$AFILE" in /*) ;; *) [ -e "$D/$AFILE" ] && AFILE="$D/$AFILE" ;; esac   # 상대 경로는 run 폴더 기준
      NEED_READ=0; [ "${CLAUDECODE:-}" = 1 ] && NEED_READ=1
      ACHK=$(node "$ROOT_DIR/scripts/agent/evidence-state.mjs" artifact-check "$D" "$AFILE" "$NEED_READ") || exit 2   # 사유는 stderr
      ARTIFACT=$(printf '%s' "$ACHK" | jq -r '.path'); ASHA=$(printf '%s' "$ACHK" | jq -r '.sha'); AREAD=$(printf '%s' "$ACHK" | jq -c '.read')
    fi
    SNAPSHOT=null
    case "$KIND" in
      cross-check|live-exercise)
        SNAPSHOT=$(node "$ROOT_DIR/scripts/agent/evidence-state.mjs" snapshot "$ROOT_DIR" "$D/run.json" "$FILES")
        ;;
    esac
    jq -nc \
      --arg ts "$(now_iso)" --arg host "$(host_name)" --arg src "${AGENT_EVIDENCE_SOURCE:-cli}" \
      --arg kind "$KIND" --arg status "$STATUS" --arg detail "$DETAIL" --arg cmd "$ECMD" \
      --arg cwd "$(pwd)" --arg exit "$EXIT" --arg target "$TARGET" --arg artifact "$ARTIFACT" \
      --arg skip "$SKIP" --arg gate "$GATE" --arg asha "$ASHA" --argjson aread "$AREAD" \
      --argjson snapshot "$SNAPSHOT" \
      '{ts: $ts, host: $host, source: $src, kind: $kind, status: $status,
        detail: (if $detail == "" then null else $detail end),
        cmd: (if $cmd == "" then null else $cmd end), cwd: $cwd,
        exit: (if $exit == "" then null else ($exit | tonumber) end),
        target: (if $target == "" then null else $target end),
        artifact: (if $artifact == "" then null else $artifact end),
        artifactSha: (if $asha == "" then null else $asha end), artifactRead: $aread,
        skipReason: (if $skip == "" then null else $skip end),
        gateAdded: (if $gate == "" then null else $gate end), snapshot: $snapshot}' >> "$D/evidence.jsonl"
    echo "[agent:run] evidence $KIND $STATUS → $(basename "$D")"
    ;;

  phase)
    # phase <name> <status>   (status: started|verified|done|blocked)
    need_jq; D=$(require_run)
    tmp=$(mktemp); jq --arg n "${1:-}" --arg s "${2:-started}" '.phase = {current: $n, status: $s}' "$D/run.json" > "$tmp" && mv "$tmp" "$D/run.json"
    echo "[agent:run] phase ${1:-} → ${2:-started}"
    ;;

  note)
    # note uncertainty|risk "<text>"  — manifest 배열에 append
    need_jq; D=$(require_run)
    key=""; case "${1:-}" in uncertainty) key=uncertainty ;; risk) key=residualRisk ;; *) echo "[agent:run] note uncertainty|risk \"<text>\"" >&2; exit 2 ;; esac
    tmp=$(mktemp); jq --arg k "$key" --arg t "${2:-}" '.[$k] += [$t]' "$D/run.json" > "$tmp" && mv "$tmp" "$D/run.json"
    ;;

  status)
    need_jq
    D=$(run_dir)
    if [ -z "$D" ] || [ ! -f "$D/run.json" ]; then echo "[agent:run] 진행 중인 run 없음"; exit 0; fi
    jq -r '"run: \(.id)\nhost: \(.host)  head: \(.headAtStart)  started: \(.startedAt)\nunderstood as: \(.understoodAs)\nadr: \(.adr // "-")  phase: \(.phase.current // "-") (\(.phase.status))\nlive scenario: \(.liveScenario // "-")\nuncertainty: \(.uncertainty | length)  residual risk: \(.residualRisk | length)"' "$D/run.json"
    echo "evidence:"
    if [ -s "$D/evidence.jsonl" ]; then
      jq -r '"\(.kind)\t\(.status)"' "$D/evidence.jsonl" | sort | uniq -c | awk '{printf "  %-22s %-6s %s\n", $2, $3, $1}'
    else
      echo "  (없음)"
    fi
    ;;

  report)
    # 완료 보고용 markdown — ledger 에서 생성 (산문 주장 대신 실행 사실)
    need_jq; D=$(require_run)
    echo "## 실행 근거 (run $(jq -r .id "$D/run.json"))"
    echo
    echo "- understood as: $(jq -r .understoodAs "$D/run.json")"
    echo "- live scenario: $(jq -r '.liveScenario // "-"' "$D/run.json")"
    echo
    echo "| kind | status | detail | target | exit |"
    echo "| --- | --- | --- | --- | --- |"
    if [ -s "$D/evidence.jsonl" ]; then
      jq -r '"| \(.kind) | \(.status) | \(.detail // "") | \(.target // "") | \(.exit // "") |"' "$D/evidence.jsonl"
    fi
    LIVE_N=0
    if node "$ROOT_DIR/scripts/agent/evidence-state.mjs" has-pass "$ROOT_DIR" "$D/run.json" live-exercise; then LIVE_N=1; fi
    echo
    echo "- 현재 범위의 최신 live-exercise pass: ${LIVE_N}건$( [ "$LIVE_N" = 0 ] && echo ' — live behavior 재검증 필요')"
    ;;

  close)
    need_jq; D=$(require_run)
    RESULT="${1:-}"
    tmp=$(mktemp); jq --arg ts "$(now_iso)" --arg r "$RESULT" '.endedAt = $ts | .result = (if $r == "" then null else $r end) | .phase.status = "closed"' "$D/run.json" > "$tmp" && mv "$tmp" "$D/run.json"
    rm -f "$CURRENT_FILE"
    echo "[agent:run] closed $(basename "$D") — evidence $(wc -l < "$D/evidence.jsonl" | tr -d ' ')건"
    ;;

  list)
    ls -1 "$RUNS_DIR" 2>/dev/null | grep -v '^current$' || true
    ;;

  prune)
    # 보존 기한이 없어 .agent/runs 가 458 폴더 · 7.3 GB 까지 쌓였다 (2026-12-15). 기본은 목록만 내고 --apply 때 지운다.
    #   (a) 마지막 수정이 --days 일 넘은 폴더 → 폴더째
    #   (b) 그보다 새 폴더 중 run.json 없는 옛 형식 → 다시 만들 수 있는 빌드 산출물 폴더 + --big-mb MB 이상 파일 (기록 · 로그는 남긴다)
    # 열려 있는 run (current · run.json 에 endedAt 없음) 은 건드리지 않는다.
    DAYS=30; BIG_MB=50; APPLY=0
    while [ "$#" -gt 0 ]; do
      case "$1" in
        --days) DAYS="$2"; shift 2 ;;
        --big-mb) BIG_MB="$2"; shift 2 ;;
        --apply) APPLY=1; shift ;;
        *) echo "[agent:run] prune: 알 수 없는 인자 $1" >&2; exit 2 ;;
      esac
    done
    case "$DAYS$BIG_MB" in *[!0-9]*|"") echo "[agent:run] prune: --days · --big-mb 는 0 이상 정수" >&2; exit 2 ;; esac
    CUR=$(current_id)
    N_DIR=0; N_BUILD=0; N_FILE=0; KB=0
    BUILD_LIST=$(mktemp); BIG_LIST=$(mktemp); trap 'rm -f "$BUILD_LIST" "$BIG_LIST"' EXIT
    for d in "$RUNS_DIR"/*/; do
      [ -d "$d" ] || continue
      d="${d%/}"; id=$(basename "$d")
      [ "$id" = "$CUR" ] && continue
      if [ -f "$d/run.json" ] && ! grep -q '"endedAt": *"' "$d/run.json"; then continue; fi
      if [ -z "$(find "$d" -type f -mtime "-$DAYS" -print 2>/dev/null | head -1)" ]; then
        k=$(du -sk "$d" | awk '{print $1}'); KB=$((KB + k)); N_DIR=$((N_DIR + 1))
        printf '폴더  %8s KB  %s\n' "$k" "$id"
        if [ "$APPLY" = 1 ]; then rm -rf -- "$d"; fi
      elif [ ! -f "$d/run.json" ]; then
        # 다시 만들 수 있는 빌드 산출물 (vite dist = index.html + assets/ · node_modules) 은 폴더째, 그 밖은 큰 파일만.
        : > "$BUILD_LIST"
        find "$d" -type d -name node_modules -prune -print 2>/dev/null >> "$BUILD_LIST"
        find "$d" -type d -name node_modules -prune -o -type f -name index.html -print 2>/dev/null | while IFS= read -r h; do
          if [ -d "$(dirname "$h")/assets" ]; then dirname "$h"; fi
        done >> "$BUILD_LIST"
        while IFS= read -r b; do
          [ -n "$b" ] && [ -d "$b" ] || continue
          k=$(du -sk "$b" | awk '{print $1}'); KB=$((KB + k)); N_BUILD=$((N_BUILD + 1))
          printf '빌드  %8s KB  %s\n' "$k" "${b#"$RUNS_DIR"/}"
          if [ "$APPLY" = 1 ]; then rm -rf -- "$b"; fi
        done < "$BUILD_LIST"
        find "$d" -type f -size "+${BIG_MB}M" -print 2>/dev/null | while IFS= read -r f; do
          inside=0
          while IFS= read -r b; do case "$f" in "$b"/*) inside=1 ;; esac; done < "$BUILD_LIST"
          if [ "$inside" = 0 ]; then printf '%s\n' "$f"; fi
        done > "$BIG_LIST"
        while IFS= read -r f; do
          [ -n "$f" ] || continue
          k=$(du -sk "$f" | awk '{print $1}'); KB=$((KB + k)); N_FILE=$((N_FILE + 1))
          printf '파일  %8s KB  %s\n' "$k" "${f#"$RUNS_DIR"/}"
          if [ "$APPLY" = 1 ]; then rm -f -- "$f"; fi
        done < "$BIG_LIST"
      fi
    done
    if [ "$APPLY" = 1 ]; then VERB="지웠다"; else VERB="지울 대상 (지우려면 --apply)"; fi
    echo "[agent:run] prune — 폴더 ${N_DIR}개 · 빌드 산출물 ${N_BUILD}개 · 큰 파일 ${N_FILE}개 · $((KB / 1024)) MB $VERB (기준: ${DAYS}일 · ${BIG_MB} MB)"
    ;;

  has-live)
    # exit 0 ↔ 최신 PASS와 현재 HEAD·검증 범위 내용이 일치함 (hook 용)
    D=$(run_dir)
    [ -n "$D" ] && [ -f "$D/run.json" ] && node "$ROOT_DIR/scripts/agent/evidence-state.mjs" has-pass "$ROOT_DIR" "$D/run.json" live-exercise
    ;;

  help|-h|--help)
    cat <<'EOF'
agent run ledger (local-only, .agent/runs/):

  pnpm agent:run -- start --understood-as "<요청 1줄 재진술>" [--adr NNN] [--scope-include a,b] [--scope-exclude c]
                         [--skill s] [--role r] [--live "<live 시나리오>"] [--gates g1,g2]
  pnpm agent:run -- evidence <kind> <pass|fail|skip|block|info> [--detail t] [--cmd c] [--exit n]
                         [--target t] [--artifact p] [--skip-reason r] [--gate-added g] [--files a,b]
        kind 예: typecheck · vitest · cross-check · live-exercise · preflight · catalog-gate · hook-selftest · adr-sync
        cross-check/live-exercise는 최신 결과와 HEAD·파일 내용이 일치할 때만 재사용한다.
        live-exercise pass 는 --artifact 필수 — run 폴더 artifacts/ 안의 비어 있지 않은 파일
        (예: --artifact artifacts/toast.png). 같은 내용은 pass 한 번에만 쓰고, Claude 세션은 그 파일을
        Read 한 뒤에 기록한다. 관찰하지 못했으면 pass · fail 이 아니라 block 으로 기록한다.
        work verify --files를 쓰면 evidence에도 같은 --files를 지정한다. 옛 snapshot 없는 PASS는 재검증한다.
  pnpm agent:run -- phase <name> <started|verified|done|blocked>
  pnpm agent:run -- note uncertainty|risk "<text>"
  pnpm agent:run -- status | report | close ["<result>"] | list | has-live
  pnpm agent:run -- prune [--days 30] [--big-mb 50] [--apply]
        오래된 run 정리 — 기본은 대상 목록만. --days 넘게 안 바뀐 폴더는 폴더째, 그보다 새 옛 형식
        (run.json 없음) 폴더는 빌드 산출물 (dist · node_modules) 과 --big-mb 이상 파일만. 열려 있는 run 은 제외.

evidence 는 기록한 run id 를 한 줄로 낸다 — 지금 작업의 run 이 아니면 close 하고 새로 start 한다.
run 이 없으면 직접 부른 evidence 는 exit 2 (기록 안 함). hook · 게이트는 AGENT_EVIDENCE_SOURCE 를 넘겨
조용히 no-op 이므로 항상 호출해도 된다.
EOF
    ;;
  *)
    echo "[agent:run] 알 수 없는 명령: $CMD (help 참조)" >&2; exit 2 ;;
esac
