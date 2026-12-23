#!/bin/bash
# Stop Hook: Type Check Gate (asyncRewake 모드)
# agent가 응답 완료 시 백그라운드로 바뀐 패키지의 type-check 실행 (전체 검사는 codex:preflight).
# settings.json 에서 asyncRewake:true 로 등록됨 → exit 2 시 모델 재호출(논블로킹).
# 성공(exit 0)이면 사용자 흐름을 막지 않음. 재호출 system-reminder 에는 stderr 가, stderr 가
# 비어 있으면 stdout 이 실린다 (hooks 문서 asyncRewake) — 이 스크립트는 stderr 를 쓰지 않으므로
# 아래 echo (stdout) 가 그대로 전달된다.
# 재진입: 재호출 뒤의 Stop 에는 stdin `stop_hook_active: true` 가 오지만 일부러 보지 않는다 —
# 수정 뒤 type-check 를 다시 재야 하기 때문. 무한 반복은 Claude Code 의 연속 8회 상한이 막는다.
# (옛 `STOP_HOOK_ACTIVE` 환경 변수 검사는 2026-11-25 삭제 — hook 마다 새 프로세스라 그 값을
#  세우는 곳이 없어 늘 false 였다.)
#
# 사전 단계: spec-rebuild-flag.sh 가 생성한 .claude/.spec-rebuild-pending flag 확인 →
#   있으면 pnpm build:specs 1회 실행 후 flag 삭제. 다중 편집 debounce.
set -euo pipefail

INPUT=$(cat)

cd "${CLAUDE_PROJECT_DIR:-.}"

# run ledger (병합 순서 ③) — run 미시작이면 조용히 no-op
LEDGER="${CLAUDE_PROJECT_DIR:-.}/scripts/agent/run-ledger.sh"
ledger() { [ -x "$LEDGER" ] && AGENT_EVIDENCE_SOURCE=type-check-gate.sh bash "$LEDGER" evidence "$@" >/dev/null 2>&1 || true; }

TRANSCRIPT=$(printf '%s' "$INPUT" | jq -r '.transcript_path // empty' 2>/dev/null || true)

# 실패 보고 (2026-12-15): 끝 30줄 + 전체 로그 파일 경로. 끝 30줄에 원인이 없을 때 (여러 패키지 오류 ·
# 긴 빌드 출력) 모델이 같은 명령을 다시 돌리지 않고 파일을 읽는다 — scripts/agent/work.sh run_step 과 같은 형식.
LOG_DIR="$PWD/.agent/logs"
report_failure() {  # report_failure <로그 이름> <안내 문장> <출력>
  local log="$LOG_DIR/stop-$1.log"
  if ! { mkdir -p "$LOG_DIR" && printf '%s\n' "$3" > "$log"; } 2>/dev/null; then log=""; fi
  echo "$2

$(printf '%s\n' "$3" | tail -30)"
  if [ -n "$log" ]; then printf '\n전체 로그: %s\n' "$log"; fi
  return 0
}

# flag 소유 가드 (2026-11-27): 아래 두 flag 는 checkout 공용 파일이라 어느 세션이 만들었는지 모른다.
# 이 세션이 그 영역 파일을 Edit/Write 했거나 agent 위임 (하위 편집은 transcript 에 안 잡힘) 을 했을 때만
# 실행하고, 아니면 flag 를 주인 세션 몫으로 남겨 둔다. transcript/jq 가 없으면 실행 (보수적 유지).
# Why: 병렬 세션의 catalog 편집으로 생긴 flag 의 generate:css 실패 (prefix 중복) 가 파일을 하나도
#   안 고친 세션을 Stop 마다 재호출했다 (2026-11-27 실측 50회+ — 수정 권한 없는 파일이라 루프 종료 불가).
#   아래 .ts 게이트의 세션 소유 가드와 같은 전제.
session_owns_flag() {  # session_owns_flag <경로 정규식>
  [ -n "$TRANSCRIPT" ] && [ -f "$TRANSCRIPT" ] && command -v jq >/dev/null 2>&1 || return 0
  local tools
  tools=$(jq -r 'select(.type=="assistant") | .message.content[]? | select(.type=="tool_use") | if (.name=="Task" or .name=="Agent") then "@AGENT" else (.input.file_path // .input.notebook_path // empty) end' "$TRANSCRIPT" 2>/dev/null || true)
  # here-string (2026-12-23): `printf … | grep -q` 는 일치 뒤 grep 이 먼저 끝나, 목록이 pipe buffer 보다
  # 길면 쓰는 쪽이 SIGPIPE 를 받고 pipefail 이 141 (= 소유 아님) 을 돌려줬다.
  grep -qE "^@AGENT$|$1" <<< "$tools"
}

# Spec rebuild gate: flag 존재 시 build:specs 1회 실행
SPEC_FLAG="${CLAUDE_PROJECT_DIR:-.}/.claude/.spec-rebuild-pending"
if [ -f "$SPEC_FLAG" ] && session_owns_flag '/packages/rendering/(src|scripts)/'; then
  if ! BUILD_OUTPUT=$(pnpm build:specs 2>&1); then
    # asyncRewake: exit 2 로 모델 재호출 (stdout 이 system-reminder 로 전달)
    report_failure build-specs "build:specs 실패. spec 빌드 에러를 수정하세요:" "$BUILD_OUTPUT"
    exit 2
  fi
  rm -f "$SPEC_FLAG"
fi

# CSS regen gate (ADR-913 R6 closure): catalog rule table 편집 시 generated CSS 재생성.
# spec-rebuild-flag.sh 가 packages/shared/src/catalog/** 편집 감지 시 .css-regen-pending touch.
# Why: rule table(packages/shared/) 편집은 Skia(런타임 직독) 만 즉시 갱신, generated CSS(Preview/
#   Publish git-tracked 산출물) 는 stale → Builder↔Preview 시각 발산. generate:css 재실행 +
#   validate:sync 로 봉합. CSS diff 발생 시 커밋 누락 방지 알림.
CSS_FLAG="${CLAUDE_PROJECT_DIR:-.}/.claude/.css-regen-pending"
if [ -f "$CSS_FLAG" ] && session_owns_flag '/packages/shared/src/catalog/'; then
  GENERATED_DIR="packages/shared/src/components/styles/generated"
  if ! CSS_OUTPUT=$(pnpm generate:css 2>&1); then
    report_failure generate-css "generate:css 실패. catalog rule table 변경 후 CSS 재생성 에러를 수정하세요:" "$CSS_OUTPUT"
    exit 2
  fi
  # validate:sync — Skia 런타임 직독 ↔ generated CSS 동기 검증 (실패해도 차단 안 함, 알림만)
  VALIDATE_OUTPUT=$(pnpm validate:sync 2>&1 || true)
  rm -f "$CSS_FLAG"
  # 재생성으로 CSS 산출물에 diff 가 생겼으면 커밋 누락 방지 알림 (asyncRewake)
  CSS_DIFF=$(git diff --name-only HEAD -- "$GENERATED_DIR" 2>/dev/null || true)
  if [ -n "$CSS_DIFF" ]; then
    echo "catalog rule table 편집으로 generated CSS 가 재생성됐습니다. 아래 파일을 커밋에 포함하세요 (ADR-913 R6 — Skia↔CSS 동기):

$CSS_DIFF

validate:sync 결과(참고):
$(echo "$VALIDATE_OUTPUT" | tail -10)"
    exit 2
  fi
fi

# 세션 소유 변경 가드 (2026-08-18): 이 세션이 쓰기 도구(Edit/Write/NotebookEdit) 또는
# agent 위임(Task/Agent — 하위 agent 편집은 main transcript 에 안 잡힘)을 한 번도 안 썼으면
# 작업 트리의 .ts 변경은 외부(병렬 세션/수동 편집) 소유 → 이 세션에서 게이트 동작 금지.
# Why: 읽기 전용(plan mode) 세션이 외부 잔여 변경만으로 반복 차단됨 (2026-08-18 실측 4회).
# transcript/jq 부재 시엔 기존 작업 트리 기준으로 폴백 (게이트 보수적 유지).
if [ -n "$TRANSCRIPT" ] && [ -f "$TRANSCRIPT" ] && command -v jq >/dev/null 2>&1; then
  SESSION_WRITE_COUNT=$(jq -r 'select(.type=="assistant") | .message.content[]? | select(.type=="tool_use") | .name' "$TRANSCRIPT" 2>/dev/null | grep -cE '^(Edit|Write|MultiEdit|NotebookEdit|Task|Agent)$' || true)
  if [ "${SESSION_WRITE_COUNT:-0}" -eq 0 ]; then
    exit 0
  fi
  # 세션 편집 확장자 가드 (2026-09-02, 사용자 승인): 쓰기 도구는 썼지만 편집 대상이 전부
  # 비-.ts/.tsx (문서·메모리·훅) 이고 agent 위임도 0 이면, 작업 트리의 .ts 변경은 여전히
  # 외부 소유 → 이 세션에서 게이트 동작 금지.
  # Why: ADR 문서만 쓴 세션이 병렬 세션(ADR-923 Phase 5)의 미커밋 .ts 로 Stop 마다 재차단
  #   (2026-09-02 실측 12회 연속 — 수정 권한 없는 파일이라 세션 안에서 루프 종료 불가).
  #   agent 위임이 있으면 하위 편집이 transcript 에 안 잡히므로 기존 보수 동작 유지.
  SESSION_AGENT_COUNT=$(jq -r 'select(.type=="assistant") | .message.content[]? | select(.type=="tool_use") | .name' "$TRANSCRIPT" 2>/dev/null | grep -cE '^(Task|Agent)$' || true)
  SESSION_TS_PATHS=$(jq -r 'select(.type=="assistant") | .message.content[]? | select(.type=="tool_use") | select(.name=="Edit" or .name=="Write" or .name=="MultiEdit" or .name=="NotebookEdit") | .input.file_path // .input.notebook_path // empty' "$TRANSCRIPT" 2>/dev/null | grep -E '\.(ts|tsx)$' | sed "s|^${CLAUDE_PROJECT_DIR:-$PWD}/||" | sort -u || true)
  SESSION_TS_EDIT_COUNT=$(printf '%s' "$SESSION_TS_PATHS" | grep -c . || true)
  if [ "${SESSION_AGENT_COUNT:-0}" -eq 0 ] && [ "${SESSION_TS_EDIT_COUNT:-0}" -eq 0 ]; then
    exit 0
  fi
  # 세션 dirty 교집합 가드 (2026-09-02, 사용자 승인): 이 세션이 고친 .ts/.tsx 가 전부 커밋돼
  # 작업 트리에 하나도 남아 있지 않고 agent 위임도 0 이면, 남은 .ts 변경은 다른 세션 소유 →
  # 그 세션의 Stop 훅이 같은 검사를 돌린다. 게이트가 사라지는 게 아니라 주인에게 옮겨진다.
  # Why: .ts 를 고쳤지만 전부 push 한 세션이 병렬 세션의 미커밋 .ts 로 Stop 마다 재호출
  #   (2026-09-02 실측 10회 연속, 매회 type-check 9초). 위 확장자 가드는 ".ts 를 아예 안 고친
  #   세션" 만 면제해 이 경우가 남았다. Bash(sed/perl) 편집은 transcript 경로에 안 잡히는
  #   사각 — 확장자 가드와 같은 전제. 에러를 내 파일로 거르는 방식은 쓰지 않는다 (내 export
  #   변경으로 남의 파일이 깨진 경우를 놓친다).
  if [ "${SESSION_AGENT_COUNT:-0}" -eq 0 ]; then
    DIRTY_TS=$({ git diff --name-only HEAD; git ls-files --others --exclude-standard; } 2>/dev/null | grep -E '\.(ts|tsx)$' | sort -u || true)
    if [ -z "$(comm -12 <(printf '%s\n' "$SESSION_TS_PATHS") <(printf '%s\n' "$DIRTY_TS"))" ]; then
      exit 0
    fi
  fi
fi

# .ts/.tsx 변경 감지 — 새로 만든 (아직 git 에 없는) 파일 포함. 위 교집합 가드와 같은 범위.
# Why (2026-11-25): `git diff HEAD` 만 보면 새 .ts (예: 새 테스트 파일) 만 있는 턴은 type-check 없이 끝났다.
CHANGED_TS=$({ git diff --name-only HEAD; git ls-files --others --exclude-standard; } 2>/dev/null | grep -E '\.(ts|tsx)$' || true)
if [ -z "$CHANGED_TS" ]; then
  exit 0
fi

# 바뀐 파일이 속한 패키지만 type-check (2026-12-22 사용자 결정).
# Why: 턴마다 monorepo 전체 type-check 를 돌려 수정 하나보다 검사가 컸다. 전체 검사 (내 export 변경이
#   다른 패키지를 깨는 경우 포함) 는 완료 전 `pnpm run codex:preflight` (codex:typecheck) 가 맡는다.
#   apps/* · packages/* 밖의 .ts (scripts/ 등) 는 어느 패키지 type-check 도 보지 않으므로 건너뛴다.
FILTERS=()
for dir in $(printf '%s\n' "$CHANGED_TS" | grep -oE '^(apps|packages)/[^/]+' | sort -u); do
  name=$(jq -r 'select(.scripts["type-check"] != null) | .name // empty' "$dir/package.json" 2>/dev/null || true)
  [ -n "$name" ] && FILTERS+=(--filter "$name")
done
if [ "${#FILTERS[@]}" -eq 0 ]; then
  exit 0
fi
TYPE_CHECK_CMD="pnpm ${FILTERS[*]} run type-check"

if ! TYPE_CHECK_OUTPUT=$(pnpm "${FILTERS[@]}" run type-check 2>&1); then
  # asyncRewake: exit 2 로 모델 재호출 (stderr 비어 있으므로 stdout 이 system-reminder 로 전달)
  report_failure type-check "type-check 실패 ($TYPE_CHECK_CMD). 아래 에러를 수정하세요:" "$TYPE_CHECK_OUTPUT"
  ledger typecheck fail --cmd "$TYPE_CHECK_CMD" --exit 2
  exit 2
fi

ledger typecheck pass --cmd "$TYPE_CHECK_CMD"
exit 0
