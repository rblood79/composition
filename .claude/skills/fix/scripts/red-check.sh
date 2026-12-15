#!/usr/bin/env bash
# red-check — 원복 RED 실행기.
#
# 수정한 소스를 잠깐 결함 상태로 바꾸고 (변이), 테스트가 실패하는지 본 뒤, 바이트 그대로 되돌린다.
# 행 (--row) 마다 따로 「백업 → 변이 적용 → 테스트 → 복원 → cmp」 한다. 한 행에 든 여러 파일은 같이 바뀐다.
#
#   bash .claude/skills/fix/scripts/red-check.sh \
#     --row a --swap <대상> <변이본> \
#     --row b --swap <대상> <변이본> --patch <대상2> <patch 파일> \
#     -- pnpm -F @composition/builder exec vitest run <테스트 경로>
#
# 변이 지정 (둘 다 대상 경로를 직접 적는다 — 인라인 치환식은 받지 않는다):
#   --swap <대상> <변이본>    변이본 파일로 통째 교체. 변이본은 대상을 scratchpad 에 복사해 Edit 로 고쳐 만든다.
#   --patch <대상> <patch>    그 파일 하나의 unified diff. 작업 폴더의 사본에 `patch` 로 적용한 결과를 쓴다
#                             (git apply 아님 · 대상 옆에 .orig · .rej 를 만들지 않는다).
#                             행마다 남는 `<행>.diff` 를 그대로 다시 넣을 수 있다 (판독 재현용).
# 옵션:
#   --row <이름>      새 행을 연다. 없으면 변이 전부가 한 행이다.
#   --log-dir <폴더>  실행 폴더를 만들 곳 (기본 $TMPDIR). 증거로 남기려면 .agent/runs/<run-id>/ 를 준다.
#   --tail <줄 수>    실패한 테스트 로그에서 화면에 낼 줄 수 (기본 6 · 0 = 안 냄). 러너의 실패 · 집계 줄이
#                     있으면 그 줄, 없으면 로그 끝.
#   --no-baseline     변이 없는 상태의 기준 실행을 건너뛴다 (같은 명령이 방금 통과했을 때만).
# 테스트 명령은 `--` 뒤 인자 그대로 실행한다 (문자열을 다시 해석하지 않는다). 파이프 · cd 가 필요하면
# `-- bash -c '…'` 로 준다. 명령은 이 스크립트를 부른 디렉터리에서 돌고 stdin 은 /dev/null 이다.
#
# 종료 코드:
#   0  모든 행 RED 확인 (변이 상태에서 테스트 실패)
#   1  테스트가 변이를 못 잡은 행이 있다
#   2  사용 오류 · 변이 미적용 (빈 변이 · patch 불일치) · 기준 실행 실패 — 판정하지 않는다
#   3  복원 실패 (복원한 바이트가 백업과 다름) — 백업을 지우지 않고 위치를 알린다
#   129 · 130 · 143  HUP · INT · TERM 으로 중단 (복원한 뒤 끝난다. 복원 실패면 3)
#
# 화면에는 요약만 낸다. 테스트 출력 · 변이 diff · 요약 사본은 실행 폴더에 남는다
# (`<행>.log` · `<행>.diff` · `summary.txt`).
#
# 지키는 것 (각각 사고 기록이 있다 — 고칠 때 .codex/tests/red-check.test.mjs 를 같이 돌린다):
#   - 경로는 인자 단위로 받고 시작할 때 절대 경로로 바꾼다. 이 스크립트는 cd 하지 않는다.
#   - 복원은 EXIT · INT · TERM · HUP 에서 실행되고 SIGPIPE 는 무시한다 — 호출자가 `| head` 로 출력을
#     닫아도 끝까지 돌고 복원한다. 테스트는 background + wait 로 돌려 신호를 받으면 기다리지 않고 복원한다.
#   - git checkout · stash · restore 를 쓰지 않는다. 대상의 미커밋 변경은 그 상태 그대로 백업 · 복원한다.
#   - 변이 상태에서 다른 쪽이 대상을 고쳤으면 그 판을 `concurrent/` 에 남기고 원본을 복원한다.
#   - 폴더를 통째로 지우지 않는다 (만든 파일만 지운다).
# 한계: SIGKILL 은 막지 못한다 — 실행 폴더의 `backup/` 과 `backup/MANIFEST` (백업 → 원래 경로) 로 되돌린다.
#       같은 대상에 이 스크립트를 동시에 두 번 돌리지 않는다 (뒤 실행이 변이 상태를 원본으로 백업한다).
#
# macOS bash 3.2 호환.

set -u

TAIL_LINES=6
BASELINE=1
LOG_BASE="${TMPDIR:-/tmp}"
WORK=""
SUMMARY=""
EXIT_RC=2
SIGNAL=""
TEST_PID=""
TEST_RC=0
RESTORE_FAILED=0
KEEP_WORK=0

ROW_N=0   # 행 수 — ROW_LABEL[1..ROW_N]
M_N=0     # 변이 수 — M_ROW · M_KIND · M_TARGET · M_SRC · M_BACKED · M_APPLIED [1..M_N]
TEST_N=0  # 테스트 명령 인자 수 — TEST_CMD[0..TEST_N-1]

# ---------- 출력 ----------
# 화면 (닫혀 있어도 계속) + 요약 사본
#
# 화면 쓰기는 subshell 에서 한다. bash 3.2 는 닫힌 stdout 에 쓰다 실패한 builtin 의 글자를 버퍼에 남기고,
# 그 버퍼가 뒤의 $(…) 결과에 섞인다 (행 이름 · 줄 수가 오염됐다 — `| head -1` 사례가 잡는다).
say() {
  [ -n "$SUMMARY" ] && printf '%s\n' "$*" >>"$SUMMARY" 2>/dev/null
  (printf '%s\n' "$*") 2>/dev/null
  return 0
}
usage_error() {
  (
    printf '[red-check] 사용 오류: %s\n' "$*" >&2
    printf '  bash red-check.sh [--row 이름] --swap <대상> <변이본> | --patch <대상> <patch> … -- <테스트 명령…>\n' >&2
  )
  EXIT_RC=2
  exit 2
}
abs_path() {
  case "$1" in
    /*) printf '%s' "$1" ;;
    *) printf '%s/%s' "$PWD" "$1" ;;
  esac
}
# 실패한 테스트 로그에서 몇 줄 — 러너의 실패 · 집계 줄 (vitest · node:test · cargo) 이 있으면 그 줄을,
# 없으면 로그 끝을 낸다 (색 코드 · 빈 줄 제외).
RUNNER_LINES='^[[:space:]]*(Test Files|Tests)[[:space:]]|^ℹ (pass|fail) |^test result:|^[[:space:]]*(✖|×|FAIL)[[:space:]]'
show_tail() {
  [ "$TAIL_LINES" -gt 0 ] || return 0
  local picked line
  picked="$(sed -E $'s/\x1b\\[[0-9;]*[A-Za-z]//g' "$1" 2>/dev/null | grep -E "$RUNNER_LINES" | tail -n "$TAIL_LINES")"
  [ -n "$picked" ] ||
    picked="$(sed -E $'s/\x1b\\[[0-9;]*[A-Za-z]//g' "$1" 2>/dev/null | grep -v '^[[:space:]]*$' | tail -n "$TAIL_LINES")"
  [ -n "$picked" ] || return 0
  printf '%s\n' "$picked" | while IFS= read -r line; do say "      | $line"; done
}

# ---------- 복원 ----------
kill_tree() {
  local pid="$1" child
  for child in $(pgrep -P "$pid" 2>/dev/null); do kill_tree "$child"; done
  kill -TERM "$pid" 2>/dev/null
}
# 변이 k 의 대상을 백업 바이트로 되돌린다. 여러 번 불려도 같다.
restore_one() {
  local k="$1"
  [ "${M_BACKED[$k]}" = 1 ] || return 0
  local target="${M_TARGET[$k]}" backup="$WORK/backup/$k" mutant="$WORK/mutant/$k"
  if [ "${M_APPLIED[$k]}" = 1 ]; then
    if [ -f "$target" ] && ! cmp -s "$mutant" "$target"; then
      mkdir -p "$WORK/concurrent"
      if cp "$target" "$WORK/concurrent/$k" 2>/dev/null; then
        KEEP_WORK=1
        say "[red-check] 주의: 변이 상태에서 대상이 바뀌었다 — $target · 그 판을 $WORK/concurrent/$k 에 남기고 원본을 복원한다"
      fi
    fi
    M_APPLIED[$k]=0
  fi
  if cmp -s "$backup" "$target" 2>/dev/null ||
    { [ ! -d "$target" ] && cp "$backup" "$target" 2>/dev/null && cmp -s "$backup" "$target"; }; then
    M_BACKED[$k]=0
    rm -f "$backup" "$mutant" "$mutant.orig" "$mutant.rej"
    return 0
  fi
  M_BACKED[$k]=failed
  RESTORE_FAILED=1
  KEEP_WORK=1
  say "[red-check] 복원 실패: $target — 원본 백업 $backup (지우지 않음)"
  return 1
}
# 행 r 의 변이를 전부 되돌린다. 0 = 전부 cmp 동일.
RESTORED_FILES=0
restore_row() {
  local r="$1" k=1 ok=0
  RESTORED_FILES=0
  while [ "$k" -le "$M_N" ]; do
    if [ "${M_ROW[$k]}" = "$r" ] && [ "${M_BACKED[$k]}" = 1 ]; then
      if restore_one "$k"; then RESTORED_FILES=$((RESTORED_FILES + 1)); else ok=1; fi
    fi
    k=$((k + 1))
  done
  return "$ok"
}
# 끝날 때 한 번 — 정상 종료 · 사용 오류 · 신호 모두 여기로 온다. 다시 불려도 같다.
finish() {
  trap '' INT TERM HUP PIPE
  if [ -n "$TEST_PID" ]; then
    kill_tree "$TEST_PID"
    TEST_PID=""
  fi
  local k=1 pending=0
  while [ "$k" -le "$M_N" ]; do
    if [ "${M_BACKED[$k]:-0}" = 1 ]; then
      pending=$((pending + 1))
      restore_one "$k"
    fi
    k=$((k + 1))
  done
  [ -z "$SIGNAL" ] || say "[red-check] $SIGNAL 신호로 중단 — 판정 없음"
  if [ "$pending" -gt 0 ] && [ "$RESTORE_FAILED" = 0 ]; then
    say "[red-check] 복원 확인 ${pending} 파일 (cmp 동일)"
  fi
  if [ "$RESTORE_FAILED" = 1 ]; then
    EXIT_RC=3
    say "[red-check] 복원 실패가 있다 (exit 3) — 백업 목록: $WORK/backup/MANIFEST"
  elif [ -n "$WORK" ] && [ "$KEEP_WORK" = 0 ]; then
    rm -f "$WORK/backup/MANIFEST"
    rmdir "$WORK/backup" "$WORK/mutant" 2>/dev/null
  fi
  trap - EXIT
  exit "$EXIT_RC"
}
on_signal() {
  SIGNAL="$1"
  EXIT_RC="$2"
  finish
}
trap finish EXIT
trap 'on_signal INT 130' INT
trap 'on_signal TERM 143' TERM
trap 'on_signal HUP 129' HUP
trap '' PIPE

# ---------- 인자 ----------
add_mutation() { # kind target source
  [ "$#" -eq 3 ] || usage_error "--$1 은 <대상> <${1}용 파일> 두 인자가 필요하다"
  if [ "$ROW_N" -eq 0 ]; then
    ROW_N=1
    ROW_LABEL[1]="1"
  fi
  M_N=$((M_N + 1))
  M_ROW[$M_N]="$ROW_N"
  M_KIND[$M_N]="$1"
  M_TARGET[$M_N]="$(abs_path "$2")"
  M_SRC[$M_N]="$(abs_path "$3")"
  M_BACKED[$M_N]=0
  M_APPLIED[$M_N]=0
}
while [ "$#" -gt 0 ]; do
  case "$1" in
    --row)
      [ "$#" -ge 2 ] || usage_error "--row 는 이름이 필요하다"
      ROW_N=$((ROW_N + 1))
      ROW_LABEL[$ROW_N]="$2"
      shift 2
      ;;
    --swap | --patch)
      [ "$#" -ge 3 ] || usage_error "$1 은 <대상> <파일> 두 인자가 필요하다"
      add_mutation "${1#--}" "$2" "$3"
      shift 3
      ;;
    --log-dir)
      [ "$#" -ge 2 ] || usage_error "--log-dir 는 폴더가 필요하다"
      LOG_BASE="$(abs_path "$2")"
      shift 2
      ;;
    --tail)
      [ "$#" -ge 2 ] || usage_error "--tail 은 줄 수가 필요하다"
      case "$2" in '' | *[!0-9]*) usage_error "--tail 은 0 이상의 정수다: $2" ;; esac
      TAIL_LINES="$2"
      shift 2
      ;;
    --no-baseline)
      BASELINE=0
      shift
      ;;
    -h | --help)
      sed -n '2,/^# macOS bash 3.2/p' "${BASH_SOURCE[0]}" | sed -E 's/^# ?//'
      EXIT_RC=0
      exit 0
      ;;
    --)
      shift
      while [ "$#" -gt 0 ]; do
        TEST_CMD[$TEST_N]="$1"
        TEST_N=$((TEST_N + 1))
        shift
      done
      ;;
    *) usage_error "모르는 인자: $1" ;;
  esac
done
[ "$TEST_N" -gt 0 ] || usage_error "테스트 명령이 없다 (-- 뒤에 적는다)"
[ "$M_N" -gt 0 ] || usage_error "변이가 없다 (--swap 또는 --patch)"

r=1
while [ "$r" -le "$ROW_N" ]; do
  count=0
  k=1
  while [ "$k" -le "$M_N" ]; do
    if [ "${M_ROW[$k]}" = "$r" ]; then
      count=$((count + 1))
      target="${M_TARGET[$k]}"
      [ -f "$target" ] || usage_error "대상 파일이 없다: $target"
      [ -f "${M_SRC[$k]}" ] || usage_error "${M_KIND[$k]} 파일이 없다: ${M_SRC[$k]}"
      j=$((k + 1))
      while [ "$j" -le "$M_N" ]; do
        if [ "${M_ROW[$j]}" = "$r" ] && [ "${M_TARGET[$j]}" = "$target" ]; then
          usage_error "행 ${ROW_LABEL[$r]} 에 같은 대상이 두 번 있다: $target"
        fi
        j=$((j + 1))
      done
    fi
    k=$((k + 1))
  done
  [ "$count" -gt 0 ] || usage_error "행 ${ROW_LABEL[$r]} 에 변이가 없다"
  r=$((r + 1))
done

LOG_BASE="${LOG_BASE%/}"
mkdir -p "$LOG_BASE" 2>/dev/null || usage_error "로그 폴더를 만들 수 없다: $LOG_BASE"
WORK="$(mktemp -d "$LOG_BASE/red-check.XXXXXX")" || usage_error "실행 폴더를 만들 수 없다: $LOG_BASE"
mkdir -p "$WORK/backup" "$WORK/mutant" "$WORK/pre"
SUMMARY="$WORK/summary.txt"
say "[red-check] 실행 폴더 (로그 · diff · 요약): $WORK"

# ---------- 변이 만들기 ----------
# 변이 k 의 결과 바이트를 <out> 에 만든다 (<base> = 지금 대상의 사본). 0 = base 와 다른 결과가 나왔다.
BUILD_ERROR=""
build_mutant() { # k base out
  local k="$1" base="$2" out="$3"
  BUILD_ERROR=""
  rm -f "$out" "$out.orig" "$out.rej"
  if [ "${M_KIND[$k]}" = swap ]; then
    cp "${M_SRC[$k]}" "$out" 2>/dev/null || BUILD_ERROR="변이본을 읽을 수 없다: ${M_SRC[$k]}"
  else
    if ! cp "$base" "$out" 2>/dev/null; then
      BUILD_ERROR="대상을 읽을 수 없다: ${M_TARGET[$k]}"
    elif ! patch -N -s "$out" "${M_SRC[$k]}" >"$out.patch-log" 2>&1 </dev/null; then
      BUILD_ERROR="patch 가 맞지 않는다: ${M_SRC[$k]} ($(tr '\n' ' ' <"$out.patch-log" | cut -c1-200))"
    fi
    rm -f "$out.orig" "$out.rej" "$out.patch-log"
  fi
  if [ -z "$BUILD_ERROR" ] && cmp -s "$base" "$out"; then
    BUILD_ERROR="빈 변이 — 적용해도 대상이 달라지지 않는다: ${M_TARGET[$k]}"
  fi
  [ -z "$BUILD_ERROR" ]
}
not_applied() {
  say "[red-check] 변이 미적용 (${ROW_LABEL[${M_ROW[$1]}]}): $BUILD_ERROR — 테스트를 돌리지 않는다 (exit 2)"
  EXIT_RC=2
  exit 2
}

# 사전 확인 — 아무것도 건드리기 전에 모든 변이가 실제로 대상을 바꾸는지 본다.
k=1
while [ "$k" -le "$M_N" ]; do
  build_mutant "$k" "${M_TARGET[$k]}" "$WORK/pre/$k" || { rm -f "$WORK/pre/$k"; rmdir "$WORK/pre" 2>/dev/null; not_applied "$k"; }
  rm -f "$WORK/pre/$k"
  k=$((k + 1))
done
rmdir "$WORK/pre" 2>/dev/null

# ---------- 테스트 실행 ----------
# 출력은 전부 로그 파일로. background + wait — 신호가 오면 테스트가 끝나기를 기다리지 않는다.
run_test() { # logfile
  (
    trap - PIPE
    exec "${TEST_CMD[@]}"
  ) >"$1" 2>&1 </dev/null &
  TEST_PID=$!
  wait "$TEST_PID"
  TEST_RC=$?
  TEST_PID=""
}

if [ "$BASELINE" = 1 ]; then
  run_test "$WORK/baseline.log"
  if [ "$TEST_RC" -ne 0 ]; then
    say "[red-check] 기준 실행 (변이 없음): 실패 exit $TEST_RC — 변이 없이도 실패하면 RED 를 판정할 수 없다 (exit 2) · 로그 $WORK/baseline.log"
    show_tail "$WORK/baseline.log"
    EXIT_RC=2
    exit 2
  fi
  say "[red-check] 기준 실행 (변이 없음): 통과"
fi

# ---------- 행마다: 백업 → 변이 → 테스트 → 복원 ----------
RED_ROWS=0
MISSED_ROWS=0
r=1
while [ "$r" -le "$ROW_N" ]; do
  label="${ROW_LABEL[$r]}"
  name="row$r-$(printf '%s' "$label" | tr -cs 'A-Za-z0-9._-' '_')"
  files=0

  # 1) 지금 바이트를 절대 경로로 백업 (미커밋 변경 포함)
  k=1
  while [ "$k" -le "$M_N" ]; do
    if [ "${M_ROW[$k]}" = "$r" ]; then
      BUILD_ERROR="백업 실패: ${M_TARGET[$k]}"
      cp -p "${M_TARGET[$k]}" "$WORK/backup/$k" 2>/dev/null && cmp -s "${M_TARGET[$k]}" "$WORK/backup/$k" || not_applied "$k"
      printf '%s\t%s\n' "$WORK/backup/$k" "${M_TARGET[$k]}" >>"$WORK/backup/MANIFEST"
      M_BACKED[$k]=1
      files=$((files + 1))
    fi
    k=$((k + 1))
  done

  # 2) 변이본을 실행 폴더에 만들고 실제 diff 를 남긴다
  : >"$WORK/$name.diff"
  added=0
  removed=0
  k=1
  while [ "$k" -le "$M_N" ]; do
    if [ "${M_ROW[$k]}" = "$r" ]; then
      build_mutant "$k" "$WORK/backup/$k" "$WORK/mutant/$k" || not_applied "$k"
      one="$(diff -u -L "a${M_TARGET[$k]}" -L "b${M_TARGET[$k]}" "$WORK/backup/$k" "$WORK/mutant/$k" 2>/dev/null)"
      printf '%s\n' "$one" >>"$WORK/$name.diff"
      # 머리 두 줄 (--- · +++) 뒤의 hunk 줄만 센다
      added=$((added + $(printf '%s\n' "$one" | tail -n +3 | grep -c '^+')))
      removed=$((removed + $(printf '%s\n' "$one" | tail -n +3 | grep -c '^-')))
    fi
    k=$((k + 1))
  done

  # 3) 대상에 쓰고, 정말 바뀌었는지 확인
  k=1
  while [ "$k" -le "$M_N" ]; do
    if [ "${M_ROW[$k]}" = "$r" ]; then
      BUILD_ERROR="대상에 쓸 수 없다: ${M_TARGET[$k]}"
      cp "$WORK/mutant/$k" "${M_TARGET[$k]}" 2>/dev/null &&
        cmp -s "$WORK/mutant/$k" "${M_TARGET[$k]}" &&
        ! cmp -s "$WORK/backup/$k" "${M_TARGET[$k]}" || not_applied "$k"
      M_APPLIED[$k]=1
    fi
    k=$((k + 1))
  done

  # 4) 테스트 → 5) 복원 + cmp
  run_test "$WORK/$name.log"
  rc="$TEST_RC"
  if restore_row "$r"; then
    restored="복원 확인 ${RESTORED_FILES} 파일 (cmp 동일)"
  else
    restored="복원 실패"
  fi

  head="[red-check] $label — 변이 적용 ${files} 파일 (+${added} −${removed} 줄) · 테스트 exit $rc"
  if [ "$rc" -eq 126 ] || [ "$rc" -eq 127 ]; then
    say "$head · 테스트 명령을 실행하지 못했다 (exit 2) · $restored · 로그 $WORK/$name.log"
    show_tail "$WORK/$name.log"
    EXIT_RC=2
    exit 2
  elif [ "$rc" -ne 0 ]; then
    RED_ROWS=$((RED_ROWS + 1))
    say "$head · RED 확인 · $restored · 로그 $WORK/$name.log"
    show_tail "$WORK/$name.log"
  else
    MISSED_ROWS=$((MISSED_ROWS + 1))
    say "$head · 못 잡음 (변이 상태에서 테스트 통과) · $restored · 로그 $WORK/$name.log"
  fi
  [ "$RESTORE_FAILED" = 0 ] || break
  r=$((r + 1))
done

if [ "$RESTORE_FAILED" = 1 ]; then
  EXIT_RC=3
elif [ "$MISSED_ROWS" -gt 0 ]; then
  EXIT_RC=1
else
  EXIT_RC=0
fi
say "[red-check] 결과: RED 확인 $RED_ROWS · 못 잡음 $MISSED_ROWS (전체 $ROW_N 행) — exit $EXIT_RC"
exit "$EXIT_RC"
