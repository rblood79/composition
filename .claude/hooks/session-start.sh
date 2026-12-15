#!/usr/bin/env bash
# SessionStart hook — CHANGELOG drift · MEMORY.md 비대화 · 인수인계 상태 경고 (상시 컨텍스트가 계산 못 하는 시점 신호만)
set -euo pipefail

# hook 입력 (source · session_id) — 터미널에서 직접 실행하면 stdin 이 tty 라 읽지 않는다
HOOK_INPUT=""
if [ ! -t 0 ]; then HOOK_INPUT=$(cat 2>/dev/null || true); fi
hook_field() { printf '%s' "$HOOK_INPUT" | jq -r "$1 // empty" 2>/dev/null || true; }

# CHANGELOG drift 자동 감시 (rules/changelog.md §2 명시 — 14일/100 commit 초과 시 catch-up 권고)
drift_block=""
CLAUDE_PROJECT_DIR="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"
CHANGELOG_PATH="$CLAUDE_PROJECT_DIR/docs/CHANGELOG.md"
CHANGELOG_FRAGMENTS="$CLAUDE_PROJECT_DIR/docs/changelog"
# 최근 항목 날짜 = 보관본 (docs/CHANGELOG.md — 2026-12-15 까지) 의 첫 헤더와 조각
#   (docs/changelog/YYYY-MM-DD-<slug>.md — 그 뒤의 새 항목) 파일 이름 중 늦은 쪽.
#   보관본만 보면 조각을 꾸준히 써도 12-15 에서 멈춘 것으로 보여 거짓 drift 경고가 난다.
last_date=""
if [ -f "$CHANGELOG_PATH" ]; then
  last_date=$(grep -m1 -oE '^## \[.*\] - [0-9]{4}-[0-9]{2}-[0-9]{2}' "$CHANGELOG_PATH" 2>/dev/null \
              | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}' | head -1 || true)
fi
if [ -d "$CHANGELOG_FRAGMENTS" ]; then
  fragment_date=$({ ls "$CHANGELOG_FRAGMENTS" 2>/dev/null || true; } \
                  | { grep -E '^[0-9]{4}-[0-9]{2}-[0-9]{2}-[a-z0-9-]+\.md$' || true; } \
                  | sort | tail -1 | cut -c1-10)
  if [ -n "$fragment_date" ] && [[ "$fragment_date" > "$last_date" ]]; then
    last_date="$fragment_date"
  fi
fi
if [ -n "$last_date" ]; then
  today_epoch=$(date +%s)
  # BSD (macOS) `date -j -f` 와 GNU (Linux · 클라우드 세션) `date -d` 둘 다 — 한쪽만 쓰면 다른 OS 에서 검사가 조용히 꺼진다
  last_epoch=$(date -j -f "%Y-%m-%d" "$last_date" +%s 2>/dev/null || date -d "$last_date" +%s 2>/dev/null || echo 0)
  if [ "$last_epoch" -gt 0 ]; then
    days_diff=$(( (today_epoch - last_epoch) / 86400 ))
    commits_since=$({ git -C "$CLAUDE_PROJECT_DIR" log --since="$last_date" --oneline 2>/dev/null || true; } | wc -l | tr -d ' ')
    if [ "$days_diff" -gt 14 ] || [ "$commits_since" -gt 100 ]; then
      drift_block=$(cat <<DRIFT_EOF

## ⚠️ CHANGELOG DRIFT 감지

- 마지막 엔트리: $last_date (${days_diff}일 전, 그 이후 ${commits_since} 커밋)
- 기준 초과: ${days_diff}일 > 14일 OR ${commits_since}개 > 100
- 권고: 새 엔트리 추가 전 catch-up 조각 (\`docs/changelog/YYYY-MM-DD-catch-up.md\` — 헤더 \`## [Catch-up YYYY-MM-DD ~ YYYY-MM-DD] - YYYY-MM-DD\`) 먼저 작성
- 절차: rules/changelog.md §5 참조 (ADR/주제별 bundle, 개별 커밋 나열 금지)
DRIFT_EOF
)
    fi
  fi
fi

# MEMORY.md 비대화 감시 (harness 가 인덱스 로드 시 ~24KB 초과분을 truncate → 뒷부분 항목 소실)
#   임계 22KB 초과 시 세션 시작에 1회 경고 (잘리기 전에 알린다 — 2026-12-15 전에는 30KB 라 잘린 뒤에야 떴다).
#   비차단 — 압축 권고만.
memory_block=""
# 프로젝트 경로에서 memory 폴더 이름을 만든다 (경로의 / 를 - 로) — 다른 checkout · worktree 에서도 맞는다
MEMORY_PATH="$HOME/.claude/projects/$(printf '%s' "$CLAUDE_PROJECT_DIR" | tr '/' '-')/memory/MEMORY.md"
if [ -f "$MEMORY_PATH" ]; then
  mem_bytes=$(wc -c < "$MEMORY_PATH" 2>/dev/null | tr -d ' ' || echo 0)
  if [ "$mem_bytes" -gt 22000 ]; then
    mem_kb=$(( mem_bytes / 1024 ))
    memory_block=$(cat <<MEMORY_EOF

## ⚠️ MEMORY.md 비대화 감지

- 현재 크기: ${mem_kb}KB (임계 22KB 초과) — harness 인덱스 로드 한도(~24KB) 넘으면 뒷부분 항목 truncate
- 권고: 항목당 \`[제목](파일) — 한 줄 hook\` 형태 유지 (상세는 topic .md 본문에). 한 줄 200자 이내
- 절차: 비대 줄은 hook 만 남기고 압축(정보는 topic 파일에 보존), stale/완료 entry 는 archive 포인터로 통합
MEMORY_EOF
)
  fi
fi

# 인수인계 상태 (2026-12-15) — task-state 에 쌓인 결과 키 · 하루 넘게 열린 run. 판정은 Codex 세션 시작과
#   같은 스크립트 (scripts/agent/handoff-check.sh) 가 한다 — 이 파일 위치 기준으로 찾는다.
handoff_block=""
HANDOFF_CHECK="$(cd "$(dirname "$0")/../.." && pwd)/scripts/agent/handoff-check.sh"
if [ -f "$HANDOFF_CHECK" ]; then
  handoff_startup=0; [ "$(hook_field .source)" = startup ] && handoff_startup=1
  handoff_lines=$(HANDOFF_STARTUP="$handoff_startup" HANDOFF_SESSION_ID="$(hook_field .session_id)" \
    bash "$HANDOFF_CHECK" "$CLAUDE_PROJECT_DIR" 2>/dev/null || true)
  if [ -n "$handoff_lines" ]; then
    handoff_block=$(cat <<HANDOFF_EOF

## ⚠️ 인수인계 상태

$handoff_lines
HANDOFF_EOF
)
  fi
fi

# 로스터 (skill 목록) 는 2026-09-09 제거 — 시스템 프롬프트의 skill description · CLAUDE.md §작업 워크플로 와
# 같은 정보였다 (PROMPT_AUDIT_2026-09 A1, 세션당 ~1k tok). 상시 컨텍스트가 계산하지 못하는 경고만 낸다.
# 경고가 없으면 아무것도 내지 않는다 — 빈 태그도 매 세션 컨텍스트에 들어간다
[ -z "${drift_block}${memory_block}${handoff_block}" ] && exit 0
cat <<EOF
<composition-session-warnings>
${drift_block}${memory_block}${handoff_block}
</composition-session-warnings>
EOF

exit 0
