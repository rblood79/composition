#!/usr/bin/env bash
# Hook self-test — `pnpm run hooks:selftest`
#
# .claude/settings.json 에 등록된 hook 마다 샘플 stdin JSON 을 넣고 기대 판정
# (permissionDecision / decision / 출력 유무 / flag 파일) 을 assert 한다.
#
# Why (2026-08-27 paperthin·polysona 분석 병합 순서 ①'):
#   polysona 의 hook 은 `type: bash` + 환경변수 계약으로 작성돼 Claude Code 의
#   `type: command` + stdin JSON 계약과 어긋나 **한 번도 동작하지 않은 채** 우승 리포에
#   남았다. hook 은 등록됐다는 사실이 아니라 "샘플 입력 → 기대 판정" 으로만 살아 있음을
#   증명한다 (feedback-infra-exists-vs-wired-consumption-path 와 같은 클래스).
#
# 격리: 임시 CLAUDE_PROJECT_DIR (flag 기록 흡수) + 임시 git repo (adr-status-sync) +
#   transcript JSONL fixture. 실제 저장소·type-check·prettier(npx) 는 호출하지 않는다.
#
# macOS bash 3.2 호환.

set -uo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
HOOKS="$ROOT_DIR/.claude/hooks"
TMP="$(mktemp -d "${TMPDIR:-/tmp}/hook-selftest.XXXXXX")"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/proj/.claude" "$TMP/proj/docs/adr/design"

PASS=0
FAIL=0
CUR=""

case_start() { CUR="$1"; }
pass() { PASS=$((PASS + 1)); printf '  ✓ %s\n' "$CUR"; }
fail() { FAIL=$((FAIL + 1)); printf '  ✗ %s — %s\n' "$CUR" "$1"; }

# run_hook <hook.sh> <stdin-json> [ENV=VAL ...] → stdout 을 OUT 에, exit code 를 RC 에
OUT=""; RC=0
run_hook() {
  local hook="$1" json="$2"; shift 2
  OUT=$(printf '%s' "$json" | env CLAUDE_PROJECT_DIR="$TMP/proj" "$@" bash "$HOOKS/$hook" 2>/dev/null)
  RC=$?
}

decision_of() { printf '%s' "$OUT" | jq -r '.hookSpecificOutput.permissionDecision // empty' 2>/dev/null; }
assert_decision() {
  local want="$1" got; got=$(decision_of)
  if [ "$got" = "$want" ]; then pass; else fail "permissionDecision 기대 '$want', 실제 '${got:-<없음>}' (rc=$RC)"; fi
}
assert_allow() {   # 출력 없음 + exit 0 = 통과
  if [ -z "$OUT" ] && [ "$RC" -eq 0 ]; then pass; else fail "통과(빈 출력·exit 0) 기대, 실제 rc=$RC 출력=$(printf '%s' "$OUT" | head -c 120)"; fi
}
assert_contains() {
  local needle="$1"
  if printf '%s' "$OUT" | grep -qF -- "$needle"; then pass; else fail "출력에 '$needle' 없음 (rc=$RC): $(printf '%s' "$OUT" | head -c 160)"; fi
}
assert_not_contains() {
  local needle="$1"
  if printf '%s' "$OUT" | grep -qF -- "$needle"; then fail "출력에 '$needle' 가 있으면 안 됨"; else pass; fi
}
assert_block() {
  local got; got=$(printf '%s' "$OUT" | jq -r '.decision // empty' 2>/dev/null)
  if [ "$got" = "block" ]; then pass; else fail "decision 기대 'block', 실제 '${got:-<없음>}' (rc=$RC)"; fi
}

tool_json() {  # tool_json <tool_name> <json-fragment for tool_input> [transcript_path]
  if [ -n "${3:-}" ]; then
    printf '{"hook_event_name":"PreToolUse","tool_name":"%s","tool_input":%s,"transcript_path":"%s"}' "$1" "$2" "$3"
  else
    printf '{"hook_event_name":"PreToolUse","tool_name":"%s","tool_input":%s}' "$1" "$2"
  fi
}
transcript() {  # transcript <file> <user message...>  (userType=external, content=string)
  local f="$1"; shift
  : > "$f"
  local m
  for m in "$@"; do
    jq -nc --arg c "$m" '{type:"user",userType:"external",message:{content:$c}}' >> "$f"
  done
}

printf 'hook selftest — %s\n' "$HOOKS"

# ---------- protect-files.sh (PreToolUse Edit|Write) ----------
printf '\n== protect-files.sh ==\n'
case_start "보호 파일 .env → deny"
run_hook protect-files.sh "$(tool_json Write '{"file_path":"/x/app/.env"}')"; assert_decision deny
case_start "vite-env.d.ts 는 오탐 아님 (2026-07-17 회귀) → 통과"
run_hook protect-files.sh "$(tool_json Edit '{"file_path":"/x/app/src/vite-env.d.ts"}')"; assert_allow
case_start "secretVault.ts 는 소스 파일 — 이름 부분 문자열로 막지 않음 (2026-11-25 회귀) → 통과"
run_hook protect-files.sh "$(tool_json Edit '{"file_path":"/x/app/src/secretVault.ts"}')"; assert_allow
case_start ".env.example 은 템플릿 → 통과"
run_hook protect-files.sh "$(tool_json Edit '{"file_path":"/x/app/.env.example"}')"; assert_allow
case_start "credentials.json → deny"
run_hook protect-files.sh "$(tool_json Write '{"file_path":"/x/app/credentials.json"}')"; assert_decision deny
case_start "라이선스 토큰 apps/builder/public/license → deny"
run_hook protect-files.sh "$(tool_json Write '{"file_path":"/x/app/apps/builder/public/license"}')"; assert_decision deny
case_start "live 하니스 세션 .auth-session-4173.json → deny"
run_hook protect-files.sh "$(tool_json Write '{"file_path":"/x/app/apps/builder/scripts/.auth-session-4173.json"}')"; assert_decision deny
case_start "다른 경로의 LICENSE 는 보호 안 함 → 통과"
run_hook protect-files.sh "$(tool_json Edit '{"file_path":"/x/app/packages/foo/LICENSE"}')"; assert_allow
case_start ".claude/settings.json 은 보호 안 함 (사용자 결정 2026-05-31 · 11-25) → 통과"
run_hook protect-files.sh "$(tool_json Edit '{"file_path":"/x/app/.claude/settings.json"}')"; assert_allow
case_start "file_path 없음 → 통과"
run_hook protect-files.sh "$(tool_json Bash '{"command":"ls"}')"; assert_allow

# ---------- derived-adr-block.sh (PreToolUse Edit|Write) ----------
printf '\n== derived-adr-block.sh ==\n'
T_YES="$TMP/t-adr-yes.jsonl"; T_NO="$TMP/t-adr-no.jsonl"
transcript "$T_YES" "ADR-195 리뷰 반영해줘" "새 ADR 생성해줘 — 명령 팔레트"
transcript "$T_NO" "ADR-195 Phase 1 진행 중이야" "테스트 돌려봐"
NEW_ADR="$TMP/proj/docs/adr/999-selftest.md"
case_start "신규 ADR + 사용자 명시 요청 transcript → 통과"
run_hook derived-adr-block.sh "$(tool_json Write "{\"file_path\":\"$NEW_ADR\"}" "$T_YES")"; assert_allow
case_start "신규 ADR + 요청 없음 → ask"
run_hook derived-adr-block.sh "$(tool_json Write "{\"file_path\":\"$NEW_ADR\"}" "$T_NO")"; assert_decision ask
case_start "신규 ADR + transcript 없음 → ask"
run_hook derived-adr-block.sh "$(tool_json Write "{\"file_path\":\"$NEW_ADR\"}")"; assert_decision ask
T_CMD="$TMP/t-adr-cmd.jsonl"; transcript "$T_CMD" $'<command-message>create-adr</command-message>\n<command-name>/create-adr</command-name>\n<command-args>명령 팔레트</command-args>'
case_start "신규 ADR + 사용자가 /create-adr 입력 (2026-11-25 회귀) → 통과"
run_hook derived-adr-block.sh "$(tool_json Write "{\"file_path\":\"$NEW_ADR\"}" "$T_CMD")"; assert_allow
T_SUM="$TMP/t-adr-summary.jsonl"; : > "$T_SUM"
jq -nc '{type:"user",userType:"external",isCompactSummary:true,message:{content:"This session is being continued from a previous conversation. … create-adr · 새 ADR 생성 …"}}' >> "$T_SUM"
case_start "신규 ADR + 압축 요약에만 키워드 (2026-11-25 회귀) → ask"
run_hook derived-adr-block.sh "$(tool_json Write "{\"file_path\":\"$NEW_ADR\"}" "$T_SUM")"; assert_decision ask
case_start "신규 ADR + 요청 뒤에 목록 10줄이 붙은 한 메시지 → 통과 (줄이 아니라 메시지 단위)"
T_ADR_LONG="$TMP/t-adr-long.jsonl"; transcript "$T_ADR_LONG" "$(printf '새 ADR 작성해줘. 다룰 것:\n'; for i in 1 2 3 4 5 6 7 8 9 10; do printf -- '- 항목 %s\n' "$i"; done)"
run_hook derived-adr-block.sh "$(tool_json Write "{\"file_path\":\"$NEW_ADR\"}" "$T_ADR_LONG")"; assert_allow
case_start "기존 ADR 수정 → 통과"
printf '# ADR\n' > "$NEW_ADR"
run_hook derived-adr-block.sh "$(tool_json Edit "{\"file_path\":\"$NEW_ADR\"}" "$T_NO")"; assert_allow
rm -f "$NEW_ADR"
case_start "design/ 하위 → 통과"
run_hook derived-adr-block.sh "$(tool_json Write "{\"file_path\":\"$TMP/proj/docs/adr/design/999-breakdown.md\"}" "$T_NO")"; assert_allow

# ---------- protect-branch-pr.sh (PreToolUse Bash) ----------
printf '\n== protect-branch-pr.sh ==\n'
T_PR="$TMP/t-pr.jsonl"; transcript "$T_PR" "이번 건은 PR 생성해줘"
case_start "git push origin main → 통과"
run_hook protect-branch-pr.sh "$(tool_json Bash '{"command":"git push origin main"}' "$T_NO")"; assert_allow
case_start "gh pr create + 요청 없음 → deny"
run_hook protect-branch-pr.sh "$(tool_json Bash '{"command":"gh pr create --fill"}' "$T_NO")"; assert_decision deny
case_start "gh pr create + 사용자 'PR 생성해줘' → 통과"
run_hook protect-branch-pr.sh "$(tool_json Bash '{"command":"gh pr create --fill"}' "$T_PR")"; assert_allow
case_start "git checkout -b feature/x + transcript 없음 → ask"
run_hook protect-branch-pr.sh "$(tool_json Bash '{"command":"git checkout -b feature/x"}')"; assert_decision ask
case_start "git push origin feature/x + 요청 없음 → deny"
run_hook protect-branch-pr.sh "$(tool_json Bash '{"command":"git push -u origin feature/x"}' "$T_NO")"; assert_decision deny
case_start "git checkout main (기존 branch 전환) → 통과"
run_hook protect-branch-pr.sh "$(tool_json Bash '{"command":"git checkout main"}' "$T_NO")"; assert_allow
case_start "git push origin HEAD:main (worktree 에서 main 으로 바로 통합) → 통과"
run_hook protect-branch-pr.sh "$(tool_json Bash '{"command":"git push origin HEAD:main"}' "$T_NO")"; assert_allow
case_start "git push origin worktree-x:main (목적지가 main) → 통과"
run_hook protect-branch-pr.sh "$(tool_json Bash '{"command":"git fetch origin && git rebase origin/main && git push origin worktree-x:main"}' "$T_NO")"; assert_allow
case_start "git push origin main:feature/x (출발이 main 이어도 목적지가 branch) → deny"
run_hook protect-branch-pr.sh "$(tool_json Bash '{"command":"git push origin main:feature/x"}' "$T_NO")"; assert_decision deny
case_start "git push origin HEAD:feature/x → deny"
run_hook protect-branch-pr.sh "$(tool_json Bash '{"command":"git push origin HEAD:feature/x"}' "$T_NO")"; assert_decision deny

# 2026-12-22 — 명령 문자열 전체를 정규식으로 보던 때 요청 없이 통과한 명령들 (판정: scripts/git-policy.sh)
branch_pr_json() { tool_json Bash "$(jq -nc --arg c "$1" '{command:$c}')" "$2"; }
while IFS= read -r cmd; do
  [ -z "$cmd" ] && continue
  case_start "$cmd → deny"
  run_hook protect-branch-pr.sh "$(branch_pr_json "$cmd" "$T_NO")"; assert_decision deny
done <<'LIST'
git push origin main && gh pr create --fill
git checkout -b feat/x && git push origin main
git push --set-upstream origin feat/x
git push --force origin feat/x
git checkout -B feat/x
git switch --create feat/x
git branch feat/x && git switch feat/x
git -C . push origin feat/x
gh api -X POST repos/a/b/pulls
LIST
while IFS= read -r cmd; do
  [ -z "$cmd" ] && continue
  case_start "$cmd → 통과"
  run_hook protect-branch-pr.sh "$(branch_pr_json "$cmd" "$T_NO")"; assert_allow
done <<'LIST'
git -C . push origin main
git branch --list
git log --oneline | head -3 && git push origin main
git commit -m "docs: gh pr create 안내 정리"
gh pr view 12
LIST
case_start "'PR 만들어줘' + 목록 10줄이 한 메시지 → 통과 (줄이 아니라 메시지 단위)"
T_LONG="$TMP/t-pr-long.jsonl"; transcript "$T_LONG" "$(printf 'PR 만들어줘. 넣을 내용:\n'; for i in 1 2 3 4 5 6 7 8 9 10; do printf -- '- 항목 %s\n' "$i"; done)"
run_hook protect-branch-pr.sh "$(branch_pr_json 'gh pr create --fill' "$T_LONG")"; assert_allow
T_REMOTE="$TMP/t-remote.jsonl"; transcript "$T_REMOTE" "원격에 push 해"
case_start "'원격에 push 해' → 다른 이름 push 통과"
run_hook protect-branch-pr.sh "$(branch_pr_json 'git push -u origin feature/x' "$T_REMOTE")"; assert_allow
case_start "'원격에 push 해' 로 PR 생성까지 열리지 않음 → deny"
run_hook protect-branch-pr.sh "$(branch_pr_json 'git push -u origin feature/x && gh pr create --fill' "$T_REMOTE")"; assert_decision deny

# ---------- protect-commit-vocabulary.sh (PreToolUse Bash) ----------
printf '\n== protect-commit-vocabulary.sh ==\n'
case_start "커밋 메시지 '발효' → deny"
run_hook protect-commit-vocabulary.sh "$(tool_json Bash '{"command":"git commit -m \"feat: catalog 발효\""}')"; assert_decision deny
case_start "커밋 메시지 '전환' → 통과"
run_hook protect-commit-vocabulary.sh "$(tool_json Bash '{"command":"git commit -m \"feat: catalog 전환\""}')"; assert_allow
case_start "commit 아닌 git 명령에 어휘 → 통과"
run_hook protect-commit-vocabulary.sh "$(tool_json Bash '{"command":"git log --grep 발효"}')"; assert_allow

# ---------- spec-rebuild-flag.sh (PostToolUse Edit|Write) ----------
printf '\n== spec-rebuild-flag.sh ==\n'
SPEC_FLAG="$TMP/proj/.claude/.spec-rebuild-pending"; CSS_FLAG="$TMP/proj/.claude/.css-regen-pending"
case_start "packages/rendering/src 편집 → .spec-rebuild-pending 생성"
rm -f "$SPEC_FLAG" "$CSS_FLAG"
run_hook spec-rebuild-flag.sh "$(tool_json Edit '{"file_path":"/r/packages/rendering/src/renderers/CSSGenerator.ts"}')"
if [ -f "$SPEC_FLAG" ] && [ ! -f "$CSS_FLAG" ]; then pass; else fail "spec flag=$([ -f "$SPEC_FLAG" ] && echo 1 || echo 0) css flag=$([ -f "$CSS_FLAG" ] && echo 1 || echo 0)"; fi
case_start "packages/shared/src/catalog 편집 → .css-regen-pending 생성"
rm -f "$SPEC_FLAG" "$CSS_FLAG"
run_hook spec-rebuild-flag.sh "$(tool_json Edit '{"file_path":"/r/packages/shared/src/catalog/generated/componentRulesTable.ts"}')"
if [ -f "$CSS_FLAG" ] && [ ! -f "$SPEC_FLAG" ]; then pass; else fail "css flag 기대"; fi
case_start "generated CSS 산출물 편집 → flag 없음 (무한 루프 방지)"
rm -f "$SPEC_FLAG" "$CSS_FLAG"
run_hook spec-rebuild-flag.sh "$(tool_json Edit '{"file_path":"/r/packages/shared/src/components/styles/generated/button.css"}')"
if [ ! -f "$CSS_FLAG" ] && [ ! -f "$SPEC_FLAG" ]; then pass; else fail "flag 가 생기면 안 됨"; fi

# route-prompt.sh 는 2026-09-09 삭제 (PROMPT_AUDIT_2026-09 A7 — 힌트 3종이 CLAUDE.md·시스템 프롬프트 재삽입). Codex 라우터는 scripts/codex/hook-selftest.sh 가 본다.

# ---------- session-start.sh / precompact-snapshot.sh / type-check-gate.sh ----------
printf '\n== session-start.sh · precompact-snapshot.sh · type-check-gate.sh ==\n'
case_start "session-start → 경고 없으면 출력 없음 (빈 블록도 컨텍스트를 먹는다, 2026-12-03)"
run_hook session-start.sh '{"hook_event_name":"SessionStart"}'; assert_allow
case_start "session-start → CHANGELOG drift 경고 (BSD · GNU date 둘 다)"
printf '# CHANGELOG\n\n## [old] - 2020-01-01\n' > "$TMP/proj/docs/CHANGELOG.md"
run_hook session-start.sh '{"hook_event_name":"SessionStart"}'; assert_contains 'CHANGELOG DRIFT'
# 2026-12-15 부터 새 항목은 docs/changelog/YYYY-MM-DD-<slug>.md 조각 — 최근 항목 날짜는 보관본과 조각 중 늦은 쪽
case_start "session-start → 보관본이 오래돼도 오늘 조각이 있으면 drift 경고 없음"
mkdir -p "$TMP/proj/docs/changelog"
printf '# 형식 설명\n' > "$TMP/proj/docs/changelog/README.md"
printf '## [new] - %s\n' "$(date +%Y-%m-%d)" > "$TMP/proj/docs/changelog/$(date +%Y-%m-%d)-selftest.md"
run_hook session-start.sh '{"hook_event_name":"SessionStart"}'; assert_allow
rm -f "$TMP/proj/docs/changelog/$(date +%Y-%m-%d)-selftest.md"
case_start "session-start → 조각 폴더에 README.md 뿐이면 보관본 날짜로 경고 (README 는 조각이 아니다)"
run_hook session-start.sh '{"hook_event_name":"SessionStart"}'; assert_contains '2020-01-01'
case_start "session-start → 보관본 없이 오래된 조각만 있으면 조각 날짜로 경고"
rm -f "$TMP/proj/docs/CHANGELOG.md"
printf '## [old] - 2020-02-02\n' > "$TMP/proj/docs/changelog/2020-02-02-old.md"
run_hook session-start.sh '{"hook_event_name":"SessionStart"}'; assert_contains '2020-02-02'
rm -rf "$TMP/proj/docs/changelog"
rm -f "$TMP/proj/docs/CHANGELOG.md"
case_start "session-start → task-state 가 guard · stop · next 뿐이면 출력 없음"
mkdir -p "$TMP/proj/.agent/runs"
printf '{"guard":"g","stop":"s","next":["a"],"updatedAt":"2026-12-15T00:00:00Z"}\n' > "$TMP/proj/.agent/task-state.json"
run_hook session-start.sh '{"hook_event_name":"SessionStart"}'; assert_allow
case_start "session-start → task-state 에 결과 키가 쌓이면 경고 (키 이름 표시)"
printf '{"guard":"g","stop":"s","next":[],"adr999Review":"완료"}\n' > "$TMP/proj/.agent/task-state.json"
run_hook session-start.sh '{"hook_event_name":"SessionStart"}'; assert_contains 'adr999Review'
rm -f "$TMP/proj/.agent/task-state.json"
case_start "session-start → 하루 넘게 열린 run 경고 (run id 표시)"
mkdir -p "$TMP/proj/.agent/runs/20200101-000000-old-run"
printf '{"id":"20200101-000000-old-run","startedAt":"2020-01-01T00:00:00Z","understoodAs":"옛 작업"}\n' > "$TMP/proj/.agent/runs/20200101-000000-old-run/run.json"
printf '20200101-000000-old-run' > "$TMP/proj/.agent/runs/current"
run_hook session-start.sh '{"hook_event_name":"SessionStart"}'; assert_contains '20200101-000000-old-run'
case_start "session-start → 방금 연 run 은 경고 없음"
printf '{"id":"20200101-000000-old-run","startedAt":"%s","understoodAs":"지금 작업"}\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$TMP/proj/.agent/runs/20200101-000000-old-run/run.json"
run_hook session-start.sh '{"hook_event_name":"SessionStart"}'; assert_allow
rm -rf "$TMP/proj/.agent"
case_start "session-start (startup) → 다른 세션이 방금 이 checkout 을 고쳤으면 worktree 안내"
mkdir -p "$TMP/proj/.agent/session-edits"; printf 'src/a.ts\n' > "$TMP/proj/.agent/session-edits/other-session.txt"
run_hook session-start.sh '{"hook_event_name":"SessionStart","source":"startup","session_id":"me"}'; assert_contains 'worktree'
case_start "session-start (clear · compact) → 같은 상태여도 안내 없음 (자기 이전 기록일 수 있다)"
run_hook session-start.sh '{"hook_event_name":"SessionStart","source":"clear","session_id":"me"}'; assert_allow
case_start "session-start (startup) → 자기 세션 기록뿐이면 안내 없음"
mv "$TMP/proj/.agent/session-edits/other-session.txt" "$TMP/proj/.agent/session-edits/me.txt"
run_hook session-start.sh '{"hook_event_name":"SessionStart","source":"startup","session_id":"me"}'; assert_allow
rm -rf "$TMP/proj/.agent"
case_start "precompact-snapshot (SessionStart compact) → 스냅샷 헤더 출력"
run_hook precompact-snapshot.sh '{"hook_event_name":"SessionStart","source":"compact"}'; assert_contains '=== Compact Context Snapshot ==='
# 규칙 경로는 규칙 frontmatter 의 paths 로 찾는다 — 실제 규칙을 복사한 임시 repo 에서 네 영역 파일을 같이 고친다
SNAP="$TMP/snap"; mkdir -p "$SNAP/.claude/hooks"
cp "$HOOKS/precompact-snapshot.sh" "$SNAP/.claude/hooks/"; cp -R "$ROOT_DIR/.claude/rules" "$SNAP/.claude/rules"
(
  cd "$SNAP" && git init -q && git add -A \
    && git -c user.name=t -c user.email=t@t -c commit.gpgsign=false commit -qm init
  for f in apps/builder/src/builder/workspace/canvas/skia/renderFrame.ts apps/builder/src/builder/workspace/canvas/layout/x.ts \
           packages/engine/src/lib.rs apps/builder/src/builder/stores/data.ts apps/builder/src/builder/a.css; do
    mkdir -p "$(dirname "$f")" && printf 'x\n' > "$f"
  done
  i=0; while [ "$i" -lt 40 ]; do i=$((i + 1)); printf 'x\n' > "packages/engine/f$i.txt"; done
) >/dev/null 2>&1
OUT=$(bash "$SNAP/.claude/hooks/precompact-snapshot.sh" </dev/null 2>/dev/null); RC=$?
for rule in canvas-rendering layout-engine css-tokens data-interaction; do
  case_start "precompact-snapshot → 바뀐 파일에 걸리는 규칙 경로 ($rule.md)"
  assert_contains "- .claude/rules/$rule.md"
done
case_start "precompact-snapshot → 무관한 규칙은 적지 않음"
assert_not_contains 'changelog.md'
case_start "precompact-snapshot → 변경이 많아도 hook 상한 10,000자 안 · 파일 목록은 20개까지"
if [ "${#OUT}" -lt 10000 ] && [ "$(printf '%s\n' "$OUT" | grep -c '^- packages/\|^- apps/')" -eq 20 ]; then pass; else fail "길이 ${#OUT}"; fi
case_start "precompact-snapshot → 규칙 본문을 싣지 않음"
assert_not_contains 'recordExternal'

# type-check-gate 세션 소유 가드 — 임시 git repo + transcript(tool_use) fixture.
# package.json 의 type-check 를 stub (exit 3) 으로 두어 "게이트가 검사 단계까지 갔는가" 만 본다.
# 2026-12-22: 게이트가 바뀐 파일이 속한 패키지만 검사하므로 fixture 는 pnpm workspace (packages/p · packages/q).
GATE="$TMP/gate"; mkdir -p "$GATE/packages/p/src" "$GATE/packages/q/src" "$GATE/scripts"
(
  cd "$GATE" && git init -q && git -c user.name=t -c user.email=t@t config commit.gpgsign false
  printf '{"name":"gate-root","private":true}\n' > package.json
  printf 'packages:\n  - "packages/*"\n' > pnpm-workspace.yaml
  printf '{"name":"gate-p","scripts":{"type-check":"echo STUB-TYPE-CHECK && exit 3"}}\n' > packages/p/package.json
  printf '{"name":"gate-q","scripts":{"type-check":"echo STUB-Q-TYPE-CHECK && exit 3"}}\n' > packages/q/package.json
  printf 'export const a = 1;\n' > packages/p/src/a.ts
  printf 'export const other = 1;\n' > packages/p/src/other.ts
  printf 'export const q = 1;\n' > packages/q/src/q.ts
  printf 'export const s = 1;\n' > scripts/s.ts
  git add -A && git -c user.name=t -c user.email=t@t commit -qm init
) >/dev/null 2>&1
assistant_tool() {  # assistant_tool <transcript> <tool_name> <input-json>
  jq -nc --arg n "$2" --argjson i "$3" '{type:"assistant",message:{content:[{type:"tool_use",name:$n,input:$i}]}}' >> "$1"
}
run_gate() {  # run_gate <transcript>
  OUT=$(cd "$GATE" && printf '{"hook_event_name":"Stop","transcript_path":"%s"}' "$1" | env CLAUDE_PROJECT_DIR="$GATE" bash "$HOOKS/type-check-gate.sh" 2>/dev/null); RC=$?
}
T_EDIT_A="$TMP/t-gate-a.jsonl"; : > "$T_EDIT_A"; assistant_tool "$T_EDIT_A" Edit "{\"file_path\":\"$GATE/packages/p/src/a.ts\"}"
T_AGENT="$TMP/t-gate-agent.jsonl"; : > "$T_AGENT"; assistant_tool "$T_AGENT" Agent '{"prompt":"x"}'

case_start "세션이 고친 .ts 가 전부 커밋됨 + 남의 dirty .ts → 교집합 비어 통과 (검사 안 함)"
printf 'export const other = 2;\n' > "$GATE/packages/p/src/other.ts"
run_gate "$T_EDIT_A"; assert_allow
case_start "세션이 고친 .ts 가 dirty → 검사 단계 진행 (stub type-check 실패 보고)"
printf 'export const a = 2;\n' > "$GATE/packages/p/src/a.ts"
run_gate "$T_EDIT_A"; assert_contains 'type-check 실패'
case_start "  stub type-check 가 실제로 호출됨"
assert_contains 'STUB-TYPE-CHECK'
case_start "  실패 출력에 전체 로그 파일 경로 (읽을 수 있는 파일)"
LOGP=$(printf '%s' "$OUT" | sed -n 's/^전체 로그: //p' | head -1)
if [ -n "$LOGP" ] && grep -q 'STUB-TYPE-CHECK' "$LOGP" 2>/dev/null; then pass; else fail "로그 경로 없음 또는 내용 불일치: '$LOGP'"; fi
case_start "agent 위임 세션 + 남의 dirty .ts → 보수적으로 검사 진행"
git -C "$GATE" checkout -q -- packages/p/src/a.ts
run_gate "$T_AGENT"; assert_contains 'type-check 실패'
case_start "dirty .ts 없음 → 통과"
git -C "$GATE" checkout -q -- packages/p/src/other.ts
run_gate "$T_EDIT_A"; assert_allow
case_start "세션이 새로 만든 (git 미추가) .ts 만 있음 (2026-11-25 회귀) → 검사 단계 진행"
T_NEW="$TMP/t-gate-new.jsonl"; : > "$T_NEW"; assistant_tool "$T_NEW" Write "{\"file_path\":\"$GATE/packages/p/src/new.ts\"}"
printf 'export const n = 1;\n' > "$GATE/packages/p/src/new.ts"
run_gate "$T_NEW"; assert_contains 'type-check 실패'
rm -f "$GATE/packages/p/src/new.ts"

case_start "바뀐 패키지만 검사 — packages/p 만 dirty 면 q 의 stub 은 안 돈다"
printf 'export const a = 3;\n' > "$GATE/packages/p/src/a.ts"
run_gate "$T_EDIT_A"
if printf '%s' "$OUT" | grep -q 'STUB-TYPE-CHECK' && ! printf '%s' "$OUT" | grep -q 'STUB-Q-TYPE-CHECK'; then pass; else fail "검사 패키지 불일치: $OUT"; fi
git -C "$GATE" checkout -q -- packages/p/src/a.ts
case_start "apps/* · packages/* 밖의 .ts 만 바뀜 → 검사할 패키지 없음, 통과"
T_SCR="$TMP/t-gate-scr.jsonl"; : > "$T_SCR"; assistant_tool "$T_SCR" Edit "{\"file_path\":\"$GATE/scripts/s.ts\"}"
printf 'export const s = 2;\n' > "$GATE/scripts/s.ts"
run_gate "$T_SCR"; assert_allow
git -C "$GATE" checkout -q -- scripts/s.ts

# flag 는 checkout 공용 — 그 영역을 고친 세션 (또는 agent 위임 세션) 에서만 실행한다 (2026-11-27 회귀:
# 병렬 세션의 catalog 편집 flag 로 파일을 안 고친 세션이 generate:css 실패에 50회+ 재호출).
mkdir -p "$GATE/.claude"
printf '{"name":"gate-root","private":true,"scripts":{"generate:css":"echo STUB-GEN-CSS && exit 4","build:specs":"echo STUB-BUILD-SPECS && exit 5"}}\n' > "$GATE/package.json"
git -C "$GATE" -c user.name=t -c user.email=t@t commit -qam stub >/dev/null 2>&1
T_DOC="$TMP/t-gate-doc.jsonl"; : > "$T_DOC"; assistant_tool "$T_DOC" Edit "{\"file_path\":\"$GATE/docs/x.md\"}"
T_CAT="$TMP/t-gate-cat.jsonl"; : > "$T_CAT"; assistant_tool "$T_CAT" Edit "{\"file_path\":\"$GATE/packages/shared/src/catalog/x.ts\"}"
T_REN="$TMP/t-gate-ren.jsonl"; : > "$T_REN"; assistant_tool "$T_REN" Edit "{\"file_path\":\"$GATE/packages/rendering/src/x.ts\"}"
case_start "남의 css flag + catalog 를 안 고친 세션 → generate:css 안 함 · flag 유지"
touch "$GATE/.claude/.css-regen-pending"
run_gate "$T_DOC"; assert_allow
case_start "  flag 는 주인 세션 몫으로 남는다"
if [ -f "$GATE/.claude/.css-regen-pending" ]; then pass; else fail "flag 삭제됨"; fi
case_start "css flag + catalog 를 고친 세션 → generate:css 실행 (stub 실패 보고)"
run_gate "$T_CAT"; assert_contains 'generate:css 실패'
# 2026-12-23: tool 경로 목록이 pipe buffer 보다 길면 `printf … | grep -q` 가 일치 뒤 먼저 끝나 쓰는 쪽이
# SIGPIPE 를 받고, pipefail 이 그 141 을 「소유 아님」 으로 돌려줘 flag 처리를 건너뛰었다.
case_start "css flag + catalog 를 고친 긴 세션 (tool 경로 목록 > 64KB) → generate:css 실행"
T_CAT_LONG="$TMP/t-gate-cat-long.jsonl"; : > "$T_CAT_LONG"; assistant_tool "$T_CAT_LONG" Edit "{\"file_path\":\"$GATE/packages/shared/src/catalog/x.ts\"}"
awk -v g="$GATE" 'BEGIN{for(i=0;i<2500;i++)printf "{\"type\":\"assistant\",\"message\":{\"content\":[{\"type\":\"tool_use\",\"name\":\"Read\",\"input\":{\"file_path\":\"%s/docs/filler-path-to-exceed-the-pipe-buffer-%05d.md\"}}]}}\n",g,i}' >> "$T_CAT_LONG"
run_gate "$T_CAT_LONG"; assert_contains 'generate:css 실패'
case_start "css flag + agent 위임 세션 → 보수적으로 generate:css 실행"
run_gate "$T_AGENT"; assert_contains 'generate:css 실패'
rm -f "$GATE/.claude/.css-regen-pending"
case_start "남의 spec flag + rendering 을 안 고친 세션 → build:specs 안 함"
touch "$GATE/.claude/.spec-rebuild-pending"
run_gate "$T_CAT"; assert_allow
case_start "spec flag + rendering 을 고친 세션 → build:specs 실행 (stub 실패 보고)"
run_gate "$T_REN"; assert_contains 'build:specs 실패'
rm -f "$GATE/.claude/.spec-rebuild-pending"

# ---------- adr-status-sync-check.sh (Stop) — 임시 git repo ----------
printf '\n== adr-status-sync-check.sh ==\n'
REPO="$TMP/repo"; RUNS="$TMP/runs"; mkdir -p "$REPO/docs/adr" "$REPO/.claude" "$RUNS"
(
  cd "$REPO" && git init -q && git -c user.name=t -c user.email=t@t config commit.gpgsign false
  printf '# ADR-100\n\n## Status\n\nAccepted\n' > docs/adr/100-x.md
  printf '# README\n' > docs/adr/README.md
  printf '# CHANGELOG\n' > docs/CHANGELOG.md
  git add -A && git -c user.name=t -c user.email=t@t commit -qm init
) >/dev/null 2>&1
run_in_repo() {  # run_in_repo <stdin> [ENV=VAL...]
  local json="$1"; shift
  OUT=$(cd "$REPO" && printf '%s' "$json" | env CLAUDE_PROJECT_DIR="$REPO" AGENT_RUNS_DIR="$RUNS" "$@" bash "$HOOKS/adr-status-sync-check.sh" 2>/dev/null); RC=$?
}
adr_body() { printf '# ADR-100\n\n## Status\n\n%s\n' "$1" > "$REPO/docs/adr/100-x.md"; }
LIVE_SEC=$'Implemented\n\n### Live Exercise\n\n- 2026-08-28 builder 5173 팔레트 실행 12건 확인 (Chrome MCP)'
# 변경 기록은 항목당 조각 파일 (docs/changelog/YYYY-MM-DD-<slug>.md, 2026-12-15) — 새 조각은 untracked 다
FRAGMENT="$REPO/docs/changelog/2026-12-16-adr-100.md"
sync_docs() { printf '# README\n- 100\n' > "$REPO/docs/adr/README.md"; mkdir -p "$REPO/docs/changelog"; printf '## [ADR-100] - 2026-12-16\n' > "$FRAGMENT"; }
reset_docs() { printf '# README\n' > "$REPO/docs/adr/README.md"; printf '# CHANGELOG\n' > "$REPO/docs/CHANGELOG.md"; rm -rf "$REPO/docs/changelog"; }
LEDGER="$ROOT_DIR/scripts/agent/run-ledger.sh"
# live-exercise pass 의 증거는 run 폴더 artifacts/ 안의 비어 있지 않은 파일이어야 한다.
# Claude 세션 (CLAUDECODE=1) 은 그 파일을 Read 한 기록까지 요구한다 — 기본은 꺼 두고 해당 케이스에서만 켠다.
unset CLAUDECODE
PROOF_N=0
proof_in() {  # proof_in <runs-dir> → 매번 내용이 다른 증거 파일을 만들고 run 기준 상대 경로를 PROOF 에
  local d="$1/$(cat "$1/current")"; PROOF_N=$((PROOF_N + 1)); mkdir -p "$d/artifacts"
  printf 'selftest live evidence %s\n' "$PROOF_N" > "$d/artifacts/proof-$PROOF_N.txt"; PROOF="artifacts/proof-$PROOF_N.txt"
}

case_start "승격 + README/CHANGELOG 미갱신 + Live 없음 → block"
adr_body Implemented; run_in_repo '{"hook_event_name":"Stop"}'; assert_block
case_start "승격 + 동시 갱신 + Live Exercise 없음 → block (live 근거 필수)"
sync_docs; run_in_repo '{"hook_event_name":"Stop"}'; assert_block
case_start "  block 사유에 'Live Exercise' 안내"
if printf '%s' "$OUT" | jq -r '.reason' 2>/dev/null | grep -q 'Live Exercise'; then pass; else fail "사유에 Live Exercise 없음"; fi
case_start "승격 + 동시 갱신 + ### Live Exercise 절 → 통과"
adr_body "$LIVE_SEC"; run_in_repo '{"hook_event_name":"Stop"}'; assert_allow
case_start "승격 + 동시 갱신 + docs/adr/evidence/100-live-*.md → 통과"
adr_body Implemented; mkdir -p "$REPO/docs/adr/evidence"; : > "$REPO/docs/adr/evidence/100-live-exercise.md"
run_in_repo '{"hook_event_name":"Stop"}'; assert_allow; rm -rf "$REPO/docs/adr/evidence"
case_start "승격 + 동시 갱신 + run ledger live-exercise pass → 통과"
AGENT_RUNS_DIR="$RUNS" bash "$LEDGER" start --understood-as "selftest run" >/dev/null 2>&1
proof_in "$RUNS"; AGENT_RUNS_DIR="$RUNS" bash "$LEDGER" evidence live-exercise pass --detail "selftest" --artifact "$PROOF" >/dev/null 2>&1
run_in_repo '{"hook_event_name":"Stop"}'; assert_allow
case_start "  (통과 시) ledger 에 adr-sync pass 기록"
if grep -q '"kind":"adr-sync","status":"pass"' "$RUNS/$(cat "$RUNS/current")/evidence.jsonl"; then pass; else fail "adr-sync pass 미기록"; fi
AGENT_RUNS_DIR="$RUNS" bash "$LEDGER" close >/dev/null 2>&1
case_start "승격 + README 갱신 + 보관본 docs/CHANGELOG.md 만 고침 + Live 절 → block (조각이 필요)"
reset_docs; printf '# README\n- 100\n' > "$REPO/docs/adr/README.md"; printf '# CHANGELOG\n- 100\n' > "$REPO/docs/CHANGELOG.md"
adr_body "$LIVE_SEC"; run_in_repo '{"hook_event_name":"Stop"}'; assert_block
case_start "  block 사유에 docs/changelog/ 조각 안내"
if printf '%s' "$OUT" | jq -r '.reason' 2>/dev/null | grep -q 'docs/changelog/YYYY-MM-DD-<slug>.md'; then pass; else fail "사유에 조각 경로 없음"; fi
case_start "승격 + README 갱신 + docs/changelog/README.md 만 있음 + Live 절 → block (README 는 조각이 아니다)"
mkdir -p "$REPO/docs/changelog"; printf '# 형식 설명\n' > "$REPO/docs/changelog/README.md"
run_in_repo '{"hook_event_name":"Stop"}'; assert_block
case_start "상태 메모 조각 (docs/adr/log/) 은 ADR 본문으로 세지 않는다 → 통과"
(cd "$REPO" && git checkout -q -- docs/adr/100-x.md)
mkdir -p "$REPO/docs/adr/log"; printf '**2026-12-16 ADR-100 Implemented**\n\n## Status\n\nImplemented\n' > "$REPO/docs/adr/log/2026-12-16-100-implemented.md"
(cd "$REPO" && git add docs/adr/log) >/dev/null 2>&1
run_in_repo '{"hook_event_name":"Stop"}'; assert_allow
(cd "$REPO" && git rm -q --cached -r docs/adr/log) >/dev/null 2>&1; rm -rf "$REPO/docs/adr/log"
case_start "escape ADR_SPLIT_COMMIT=1 + Live 절 → 통과 (README/CHANGELOG 미갱신)"
reset_docs; adr_body "$LIVE_SEC"; run_in_repo '{"hook_event_name":"Stop"}' ADR_SPLIT_COMMIT=1; assert_allow
case_start "escape ADR_SPLIT_COMMIT=1 + Live 없음 → block (live 는 우회 불가)"
adr_body Implemented; run_in_repo '{"hook_event_name":"Stop"}' ADR_SPLIT_COMMIT=1; assert_block
case_start "ADR 변경 없음 → 통과"
(cd "$REPO" && git checkout -q -- docs/adr/100-x.md)
run_in_repo '{"hook_event_name":"Stop"}'; assert_allow
# 2026-12-23: HEAD 본문을 pipe 로 awk 에 넘기면 awk 가 Status 줄에서 먼저 끝나 쓰는 쪽이 SIGPIPE 를 받고,
# pipefail + set -e 가 hook 을 exit 141 로 끝냈다 (pipe buffer 보다 큰 ADR — 12일 125회, 검사 미실행).
case_start "pipe buffer 보다 큰 ADR (HEAD 본문 > 64KB) 승격 → block (exit 141 로 죽지 않는다)"
big_adr() {  # big_adr <status> → Status 뒤에 긴 본문 (~200KB)
  { printf '# ADR-101\n\n## Status\n\n%s\n\n' "$1"
    awk 'BEGIN{for(i=0;i<3000;i++)print "본문 줄 — pipe buffer 를 넘기기 위한 채움 ...................."}'; } > "$REPO/docs/adr/101-big.md"
}
big_adr Accepted
(cd "$REPO" && git add docs/adr/101-big.md && git -c user.name=t -c user.email=t@t commit -qm big -- docs/adr/101-big.md) >/dev/null 2>&1
big_adr Implemented; run_in_repo '{"hook_event_name":"Stop"}'; assert_block
(cd "$REPO" && git checkout -q -- docs/adr/101-big.md)

# ---------- run-ledger.sh (scripts/agent) — manifest + evidence ----------
printf '\n== run-ledger.sh (pnpm agent:run) ==\n'
RUNS2="$TMP/runs2"; mkdir -p "$RUNS2"
led() { OUT=$(AGENT_RUNS_DIR="$RUNS2" bash "$LEDGER" "$@" 2>&1); RC=$?; }
case_start "hook 이 부른 evidence (AGENT_EVIDENCE_SOURCE 지정) → run 없으면 조용한 no-op (exit 0)"
OUT=$(AGENT_EVIDENCE_SOURCE=selftest-hook AGENT_RUNS_DIR="$RUNS2" bash "$LEDGER" evidence typecheck pass 2>&1); RC=$?; assert_allow
case_start "직접 부른 evidence → run 없으면 exit 2 + 「기록 안 함」 안내"
led evidence typecheck pass; if [ "$RC" -eq 2 ] && printf '%s' "$OUT" | grep -q '기록 안 함'; then pass; else fail "rc=$RC 출력=$(printf '%s' "$OUT" | head -c 120)"; fi
case_start "start 에 --understood-as 없음 → exit 2"
led start; if [ "$RC" -eq 2 ]; then pass; else fail "rc=$RC"; fi
case_start "start → run.json + 'understood as:' 출력"
led start --understood-as "ADR-999 P1 을 auto 로 실행" --adr 999 --live "builder 에서 X 확인"; assert_contains "understood as: ADR-999 P1 을 auto 로 실행"
case_start "  run.json 에 understoodAs·contractRef"
RID=$(cat "$RUNS2/current")
if jq -e '.understoodAs == "ADR-999 P1 을 auto 로 실행" and .adr == "999" and .contractRef.path == ".agent/task-state.json"' "$RUNS2/$RID/run.json" >/dev/null 2>&1; then pass; else fail "run.json 필드 불일치"; fi
case_start "has-live (기록 없음) → exit 1"
led has-live; if [ "$RC" -ne 0 ]; then pass; else fail "rc=0"; fi
case_start "live-exercise pass 에 --artifact 없음 → exit 2 · 미기록"
led evidence live-exercise pass --detail "팔레트 12건"; R1=$RC; led has-live
if [ "$R1" -eq 2 ] && [ "$RC" -ne 0 ] && ! grep -q '"kind":"live-exercise"' "$RUNS2/$RID/evidence.jsonl"; then pass; else fail "rc=$R1 has-live=$RC"; fi
case_start "live-exercise pass 의 artifact 파일 없음 → exit 2"
led evidence live-exercise pass --detail "팔레트 12건" --artifact "artifacts/x.png"; if [ "$RC" -eq 2 ]; then pass; else fail "rc=$RC"; fi
case_start "live-exercise pass 의 artifact 가 빈 파일 → exit 2"
: > "$RUNS2/$RID/artifacts/x.png"; led evidence live-exercise pass --detail "팔레트 12건" --artifact "artifacts/x.png"; if [ "$RC" -eq 2 ]; then pass; else fail "rc=$RC"; fi
case_start "artifact 가 run 폴더 artifacts/ 밖 → exit 2"
printf 'outside' > "$TMP/outside.png"; led evidence live-exercise pass --detail "팔레트 12건" --artifact "$TMP/outside.png"; if [ "$RC" -eq 2 ]; then pass; else fail "rc=$RC"; fi
case_start "Claude 세션 + Read 기록 없는 artifact → exit 2"
printf 'png-1' > "$RUNS2/$RID/artifacts/x.png"
OUT=$(CLAUDECODE=1 AGENT_RUNS_DIR="$RUNS2" bash "$LEDGER" evidence live-exercise pass --detail "팔레트 12건" --artifact "artifacts/x.png" 2>&1); RC=$?
if [ "$RC" -eq 2 ] && printf '%s' "$OUT" | grep -q 'Read'; then pass; else fail "rc=$RC out=$OUT"; fi
case_start "track-evidence-read.sh: artifacts/ 밖 파일 Read → 기록 안 함"
run_hook track-evidence-read.sh "{\"tool_name\":\"Read\",\"tool_input\":{\"file_path\":\"$TMP/outside.png\"},\"session_id\":\"s1\"}" AGENT_RUNS_DIR="$RUNS2"
if [ "$RC" -eq 0 ] && [ ! -s "$RUNS2/$RID/evidence-reads.jsonl" ]; then pass; else fail "rc=$RC 기록됨"; fi
case_start "track-evidence-read.sh: artifacts/ 안 파일 Read → 경로·sha 기록"
run_hook track-evidence-read.sh "{\"tool_name\":\"Read\",\"tool_input\":{\"file_path\":\"$RUNS2/$RID/artifacts/x.png\"},\"session_id\":\"s1\"}" AGENT_RUNS_DIR="$RUNS2"
if [ "$RC" -eq 0 ] && jq -e 'select(.path == "artifacts/x.png" and (.sha | length) == 64 and .session == "s1")' "$RUNS2/$RID/evidence-reads.jsonl" >/dev/null 2>&1; then pass; else fail "rc=$RC 미기록"; fi
case_start "Read 뒤 파일이 바뀌면 → exit 2 (다시 Read)"
printf 'png-2' > "$RUNS2/$RID/artifacts/x.png"
OUT=$(CLAUDECODE=1 AGENT_RUNS_DIR="$RUNS2" bash "$LEDGER" evidence live-exercise pass --detail "팔레트 12건" --artifact "artifacts/x.png" 2>&1); RC=$?
if [ "$RC" -eq 2 ]; then pass; else fail "rc=$RC"; fi
case_start "Claude 세션 + Read 한 artifact → pass 기록 · has-live exit 0"
run_hook track-evidence-read.sh "{\"tool_name\":\"Read\",\"tool_input\":{\"file_path\":\"$RUNS2/$RID/artifacts/x.png\"},\"session_id\":\"s1\"}" AGENT_RUNS_DIR="$RUNS2"
OUT=$(CLAUDECODE=1 AGENT_RUNS_DIR="$RUNS2" bash "$LEDGER" evidence live-exercise pass --detail "팔레트 12건" --artifact "artifacts/x.png" 2>&1); R1=$?; led has-live
if [ "$R1" -eq 0 ] && [ "$RC" -eq 0 ] && jq -e 'select(.kind == "live-exercise" and .status == "pass" and .artifact == "artifacts/x.png" and .artifactRead == true and (.artifactSha | length) == 64)' "$RUNS2/$RID/evidence.jsonl" >/dev/null 2>&1; then pass; else fail "pass rc=$R1 has-live=$RC out=$OUT"; fi
case_start "같은 증거 파일로 두 번째 pass → exit 2 (다시 관찰)"
OUT=$(CLAUDECODE=1 AGENT_RUNS_DIR="$RUNS2" bash "$LEDGER" evidence live-exercise pass --detail "재사용" --artifact "artifacts/x.png" 2>&1); RC=$?
if [ "$RC" -eq 2 ]; then pass; else fail "rc=$RC"; fi
case_start "Claude 세션 밖 (Codex · 터미널) 은 Read 기록 없이 artifacts/ 안 파일로 pass"
proof_in "$RUNS2"; led evidence live-exercise pass --detail "터미널 기록" --artifact "$PROOF"
if [ "$RC" -eq 0 ] && jq -e 'select(.detail == "터미널 기록" and .artifactRead == null)' "$RUNS2/$RID/evidence.jsonl" >/dev/null 2>&1; then pass; else fail "rc=$RC"; fi
case_start "live-exercise block 은 artifact 없이 기록"
led evidence live-exercise block --detail "hidden 탭 — 관찰 못 함"; R1=$RC; proof_in "$RUNS2"; led evidence live-exercise pass --detail "재관찰" --artifact "$PROOF"
if [ "$R1" -eq 0 ] && [ "$RC" -eq 0 ]; then pass; else fail "block rc=$R1 pass rc=$RC"; fi
case_start "evidence 성공 → 기록한 run · kind · status 한 줄"
led evidence vitest pass --detail "selftest"; assert_contains "evidence vitest pass → $RID"
case_start "evidence 잘못된 status → exit 2"
led evidence typecheck maybe; if [ "$RC" -eq 2 ]; then pass; else fail "rc=$RC"; fi
case_start "status 에 evidence 집계"
led status; assert_contains "live-exercise"
case_start "report 에 live-exercise pass 1건"
led report; assert_contains "live-exercise pass: 1건"
case_start "close → current 제거 + endedAt"
led close "done"; if [ ! -f "$RUNS2/current" ] && jq -e '.endedAt != null and .result == "done"' "$RUNS2/$RID/run.json" >/dev/null 2>&1; then pass; else fail "close 미반영"; fi
case_start "artifact 없는 옛 live-exercise pass 행 → has-live exit 1 (재검증)"
RUNS5="$TMP/runs5"; mkdir -p "$RUNS5"
AGENT_RUNS_DIR="$RUNS5" bash "$LEDGER" start --understood-as "legacy pass" >/dev/null 2>&1
proof_in "$RUNS5"; AGENT_RUNS_DIR="$RUNS5" bash "$LEDGER" evidence live-exercise pass --detail "x" --artifact "$PROOF" >/dev/null 2>&1
L5="$RUNS5/$(cat "$RUNS5/current")/evidence.jsonl"; jq -c '.artifact = null' "$L5" > "$L5.tmp" && mv "$L5.tmp" "$L5"
AGENT_RUNS_DIR="$RUNS5" bash "$LEDGER" has-live >/dev/null 2>&1; if [ "$?" -ne 0 ]; then pass; else fail "artifact 없는 pass 를 받음"; fi

# ---------- work.sh (scripts/agent) — scope 기반 verify · close 게이트 ----------
printf '\n== work.sh (pnpm agent:work) ==\n'
WORK="$ROOT_DIR/scripts/agent/work.sh"; RUNS3="$TMP/runs3"; mkdir -p "$RUNS3"
wk() { OUT=$(AGENT_RUNS_DIR="$RUNS3" bash "$WORK" "$@" 2>&1); RC=$?; }
case_start "verify (run 없음) → exit 2"
wk verify --files docs/a.md; if [ "$RC" -eq 2 ]; then pass; else fail "rc=$RC"; fi
case_start "verify --dry-run 은 run 없이 계획만 (exit 0)"
wk verify --dry-run --files apps/builder/src/builder/factories/x.ts; if [ "$RC" -eq 0 ] && printf '%s' "$OUT" | grep -q 'live-exercise  plan'; then pass; else fail "rc=$RC"; fi
case_start "start → scope 요약 출력"
wk start --understood-as "selftest work"; assert_contains "scope: 변경 파일"
case_start "docs-only verify → 문서 범위 검사, exit 0"
wk verify --files docs/a.md,.claude/rules/x.md; if [ "$RC" -eq 0 ] && printf '%s' "$OUT" | grep -q 'docs/scripts 범위'; then pass; else fail "rc=$RC"; fi
case_start "사용자-가시·render 경로 verify → cross-check/live block, exit 3"
wk verify --skip-exec --files apps/builder/src/builder/factories/x.ts,apps/builder/src/builder/workspace/canvas/skia/y.ts
if [ "$RC" -eq 3 ] && printf '%s' "$OUT" | grep -q 'block 2'; then pass; else fail "rc=$RC"; fi
case_start "  ledger 에 live-exercise block · cross-check block 기록"
if grep -q '"kind":"live-exercise","status":"block"' "$RUNS3/$(cat "$RUNS3/current")/evidence.jsonl" && grep -q '"kind":"cross-check","status":"block"' "$RUNS3/$(cat "$RUNS3/current")/evidence.jsonl"; then pass; else fail "block 미기록"; fi
case_start "close (block 미해결) → 거부 exit 3"
wk close "x"; if [ "$RC" -eq 3 ] && printf '%s' "$OUT" | grep -q 'close 거부'; then pass; else fail "rc=$RC"; fi
case_start "evidence cross-check pass + live-exercise pass → verify 통과 exit 0"
AGENT_RUNS_DIR="$RUNS3" bash "$LEDGER" evidence cross-check pass --detail selftest --files apps/builder/src/builder/factories/x.ts,apps/builder/src/builder/workspace/canvas/skia/y.ts >/dev/null 2>&1
proof_in "$RUNS3"; AGENT_RUNS_DIR="$RUNS3" bash "$LEDGER" evidence live-exercise pass --detail selftest --artifact "$PROOF" --files apps/builder/src/builder/factories/x.ts,apps/builder/src/builder/workspace/canvas/skia/y.ts >/dev/null 2>&1
wk verify --skip-exec --files apps/builder/src/builder/factories/x.ts,apps/builder/src/builder/workspace/canvas/skia/y.ts; if [ "$RC" -eq 0 ]; then pass; else fail "rc=$RC"; fi
case_start "--no-live → 사람 단계 skip"
wk verify --skip-exec --no-live --files apps/builder/src/builder/factories/x.ts; if [ "$RC" -eq 0 ] && printf '%s' "$OUT" | grep -q 'live-exercise  skip   --no-live'; then pass; else fail "rc=$RC"; fi
case_start "close → 최신 skip을 PASS로 표시하지 않고 종결"
wk close "selftest done"; if [ "$RC" -eq 0 ] && printf '%s' "$OUT" | grep -q 'live-exercise pass: 0건' && printf '%s' "$OUT" | grep -q '| live-exercise | skip |' && [ ! -f "$RUNS3/current" ]; then pass; else fail "rc=$RC"; fi
case_start "resume <id> → current 복구 + phase resumed"
WID=$(ls "$RUNS3" | grep -v '^current$' | head -1); wk resume "$WID"
if [ "$RC" -eq 0 ] && [ "$(cat "$RUNS3/current")" = "$WID" ] && jq -e '.phase.status == "resumed" and .endedAt == null' "$RUNS3/$WID/run.json" >/dev/null 2>&1; then pass; else fail "rc=$RC"; fi
case_start "close --force (fail 기록 있어도) → close-override 기록"
AGENT_RUNS_DIR="$RUNS3" bash "$LEDGER" evidence typecheck fail --exit 1 >/dev/null 2>&1
wk close "forced" --force; if [ "$RC" -eq 0 ] && grep -q '"kind":"close-override"' "$RUNS3/$WID/evidence.jsonl"; then pass; else fail "rc=$RC"; fi

# ---------- dashboard.sh (scripts/agent) — evidence 소비 전용 ----------
printf '\n== dashboard.sh (pnpm agent:dashboard) ==\n'
DASH="$ROOT_DIR/scripts/agent/dashboard.sh"; RUNS4="$TMP/runs4"; mkdir -p "$RUNS4"
dsh() { OUT=$(AGENT_RUNS_DIR="$RUNS4" bash "$DASH" "$@" 2>&1); RC=$?; }
case_start "기록 0 → 모든 섹션 '없음', exit 0"
dsh; if [ "$RC" -eq 0 ] && printf '%s' "$OUT" | grep -q 'run 없음'; then pass; else fail "rc=$RC"; fi
case_start "run + catalog-gate 기록 → 현재 run · gate 표 · drift FAIL/WARN 파싱"
AGENT_RUNS_DIR="$RUNS4" bash "$LEDGER" start --understood-as "dashboard selftest" --live "builder X" >/dev/null 2>&1
AGENT_RUNS_DIR="$RUNS4" bash "$LEDGER" evidence catalog-gate pass --detail "FAIL 0 WARN 2" >/dev/null 2>&1
AGENT_RUNS_DIR="$RUNS4" bash "$LEDGER" evidence live-exercise block --detail "x" >/dev/null 2>&1
dsh; if [ "$RC" -eq 0 ] && printf '%s' "$OUT" | grep -q 'understood as: dashboard selftest' && printf '%s' "$OUT" | grep -q 'FAIL 0 · WARN 2'; then pass; else fail "rc=$RC"; fi
case_start "  미해결 block 이 run 행에 표시"
if printf '%s' "$OUT" | grep -q 'live-exercise$'; then pass; else fail "open block 미표시"; fi
case_start "run.json 없는 산출물 폴더가 이름순 앞을 채워도 ledger run 을 읽는다"
for i in 1 2 3 4 5 6; do mkdir -p "$RUNS4/worst-case-$i"; done
dsh; if [ "$RC" -eq 0 ] && printf '%s' "$OUT" | grep -q 'FAIL 0 · WARN 2' && ! printf '%s' "$OUT" | grep -q 'worst-case'; then pass; else fail "rc=$RC"; fi
case_start "--json → 5 키 객체"
dsh --json; if [ "$RC" -eq 0 ] && [ "$(printf '%s' "$OUT" | jq 'keys | length' 2>/dev/null)" = 5 ] && [ "$(printf '%s' "$OUT" | jq '.catalogDrift.warn')" = 2 ]; then pass; else fail "rc=$RC"; fi
AGENT_RUNS_DIR="$RUNS4" bash "$LEDGER" close >/dev/null 2>&1

# ---------- chrome-screenshot-save.sh (PreToolUse) ----------
printf '\n== chrome-screenshot-save.sh ==\n'
SHOT='{"tool_name":"mcp__claude-in-chrome__computer","tool_input":{"action":"screenshot","tabId":7,"scale":0.5}}'
case_start "screenshot → updatedInput 에 save_to_disk true (다른 입력 보존)"
run_hook chrome-screenshot-save.sh "$SHOT"
if printf '%s' "$OUT" | jq -e '.hookSpecificOutput.hookEventName == "PreToolUse" and .hookSpecificOutput.updatedInput == {"action":"screenshot","tabId":7,"scale":0.5,"save_to_disk":true}' >/dev/null 2>&1; then pass; else fail "rc=$RC out=$OUT"; fi
case_start "zoom → save_to_disk true"
run_hook chrome-screenshot-save.sh '{"tool_name":"mcp__claude-in-chrome__computer","tool_input":{"action":"zoom","tabId":7,"region":[0,0,10,10]}}'
if printf '%s' "$OUT" | jq -e '.hookSpecificOutput.updatedInput.save_to_disk == true and .hookSpecificOutput.updatedInput.region == [0,0,10,10]' >/dev/null 2>&1; then pass; else fail "rc=$RC out=$OUT"; fi
case_start "left_click → 입력을 건드리지 않음 (빈 출력)"
run_hook chrome-screenshot-save.sh '{"tool_name":"mcp__claude-in-chrome__computer","tool_input":{"action":"left_click","tabId":7,"coordinate":[1,2]}}'; assert_allow
case_start "이미 save_to_disk true → 빈 출력"
run_hook chrome-screenshot-save.sh '{"tool_name":"mcp__claude-in-chrome__computer","tool_input":{"action":"screenshot","tabId":7,"save_to_disk":true}}'; assert_allow
case_start "browser_batch → 그 안의 screenshot · zoom 항목만 바꿈"
run_hook chrome-screenshot-save.sh '{"tool_name":"mcp__claude-in-chrome__browser_batch","tool_input":{"actions":[{"name":"navigate","input":{"url":"http://localhost:5174","tabId":7}},{"name":"computer","input":{"action":"left_click","tabId":7,"coordinate":[1,2]}},{"name":"computer","input":{"action":"screenshot","tabId":7}}]}}'
if printf '%s' "$OUT" | jq -e '.hookSpecificOutput.updatedInput.actions as $a | ($a | length) == 3 and ($a[0].input | has("save_to_disk") | not) and ($a[1].input | has("save_to_disk") | not) and $a[2].input.save_to_disk == true' >/dev/null 2>&1; then pass; else fail "rc=$RC out=$OUT"; fi
case_start "browser_batch 에 screenshot 없음 → 빈 출력"
run_hook chrome-screenshot-save.sh '{"tool_name":"mcp__claude-in-chrome__browser_batch","tool_input":{"actions":[{"name":"navigate","input":{"url":"http://localhost:5174","tabId":7}}]}}'; assert_allow

# ---------- track-session-edits.sh · protect-git-add-all.sh ----------
printf '\n== protect-git-add-all.sh ==\n'
GA="$TMP/gitadd"
mkdir -p "$GA" && git -C "$GA" init -q && git -C "$GA" config user.email t@t && git -C "$GA" config user.name t
printf 'a\n' > "$GA/mine.txt"; printf 'b\n' > "$GA/other.txt"
git -C "$GA" add -A && git -C "$GA" commit -qm init
printf 'a2\n' > "$GA/mine.txt"
ga_json() { jq -nc --arg c "$1" '{hook_event_name:"PreToolUse",tool_name:"Bash",session_id:"s1",tool_input:{command:$c}}'; }
case_start "Write 기록 → 세션 파일에 상대 경로"
run_hook track-session-edits.sh "$(jq -nc --arg f "$GA/mine.txt" '{tool_name:"Write",session_id:"s1",tool_input:{file_path:$f}}')" CLAUDE_PROJECT_DIR="$GA"
if [ "$(cat "$GA/.agent/session-edits/s1.txt" 2>/dev/null)" = "mine.txt" ]; then pass; else fail "기록 없음"; fi
printf '.agent/\n' > "$GA/.git/info/exclude"
case_start "git add -A · 변경이 전부 이 세션 것 → 통과"
run_hook protect-git-add-all.sh "$(ga_json 'git add -A && git commit -m x')" CLAUDE_PROJECT_DIR="$GA"; assert_allow
printf 'b2\n' > "$GA/other.txt"
case_start "git add -A · 다른 세션의 추적 파일 변경 → ask + 그 파일 이름"
run_hook protect-git-add-all.sh "$(ga_json 'git add -A')" CLAUDE_PROJECT_DIR="$GA"; assert_decision ask
case_start "ask 사유에 다른 세션 파일만 (자기 파일 제외)"
if printf '%s' "$OUT" | grep -qF 'other.txt' && ! printf '%s' "$OUT" | grep -qF 'mine.txt'; then pass; else fail "$(printf '%s' "$OUT" | head -c 200)"; fi
case_start "git commit -am → ask"
run_hook protect-git-add-all.sh "$(ga_json 'git commit -am "x"')" CLAUDE_PROJECT_DIR="$GA"; assert_decision ask
case_start "git add <path> · git commit -- <path> → 통과"
run_hook protect-git-add-all.sh "$(ga_json 'git add mine.txt && git commit -m x -- mine.txt')" CLAUDE_PROJECT_DIR="$GA"; assert_allow
case_start "git commit --amend → 통과 (-a 아님)"
run_hook protect-git-add-all.sh "$(ga_json 'git commit --amend --no-edit')" CLAUDE_PROJECT_DIR="$GA"; assert_allow
git -C "$GA" checkout -q other.txt; printf 'n\n' > "$GA/new.txt"
case_start "git add -u · 다른 변경이 untracked 뿐 → 통과"
run_hook protect-git-add-all.sh "$(ga_json 'git add -u')" CLAUDE_PROJECT_DIR="$GA"; assert_allow
case_start "git add . · untracked 다른 파일 → ask"
run_hook protect-git-add-all.sh "$(ga_json 'git add .')" CLAUDE_PROJECT_DIR="$GA"; assert_decision ask
case_start "session_id 없음 → 모든 변경을 묻는다"
run_hook protect-git-add-all.sh '{"tool_name":"Bash","tool_input":{"command":"git add -u"}}' CLAUDE_PROJECT_DIR="$GA"; assert_decision ask

# ---------- auto-format.sh (PostToolUse) ----------
printf '\n== auto-format.sh ==\n'
case_start "포맷 대상 아닌 확장자 → 통과 (prettier 미호출)"
run_hook auto-format.sh "$(tool_json Write "{\"file_path\":\"$TMP/proj/x.txt\"}")"; assert_allow
case_start "file_path 없음 → 통과"
run_hook auto-format.sh "$(tool_json Bash '{"command":"ls"}')"; assert_allow

# ---------- fix-visibility.sh — 기존 회귀 테스트 위임 ----------
printf '\n== fix-visibility.test.sh ==\n'
case_start "fix-visibility 회귀 (Stop JSON · SessionStart plain)"
if bash "$HOOKS/fix-visibility.test.sh" >/dev/null 2>&1; then pass; else fail "fix-visibility.test.sh 실패"; fi

# ---------- summary ----------
printf '\n== 결과 == PASS %d · FAIL %d\n' "$PASS" "$FAIL"
[ -x "$LEDGER" ] && AGENT_EVIDENCE_SOURCE=selftest.sh bash "$LEDGER" evidence hook-selftest "$([ "$FAIL" -gt 0 ] && echo fail || echo pass)" --detail "PASS $PASS FAIL $FAIL" --cmd "pnpm hooks:selftest" >/dev/null 2>&1 || true
if [ "$FAIL" -gt 0 ]; then
  echo "[hooks:selftest] 실패 — hook 이 등록은 됐지만 기대 판정을 내지 않습니다."
  exit 1
fi
echo "[hooks:selftest] 통과"
