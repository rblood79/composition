#!/bin/bash
# Compact Context Snapshot — 컨텍스트 압축 직후, 고치던 파일과 다시 읽을 규칙의 경로를 알린다.
#
# 등록: settings.json SessionStart (matcher "compact"). 2026-10-15 전까지 PreCompact 에
# 걸려 있었는데, PreCompact 의 plain stdout 은 debug 로그에만 가고 모델 컨텍스트에 닿지 않는다
# (hooks 문서 — stdout 이 컨텍스트로 들어가는 이벤트는 UserPromptSubmit · UserPromptExpansion ·
# SessionStart · PostModelSwitch 뿐). 압축 뒤 SessionStart(compact) 의 stdout 이 정확히 그 자리다.
#
# 규칙 본문은 싣지 않는다 (2026-12-22). 앞부분을 잘라 싣던 때는 네 영역이 같이 바뀌면 출력이
# hook 상한 10,000자를 넘어 본문 대신 미리보기만 들어갔고, 손으로 적은 요약은 규칙과 따로 낡았다.
# 관련 규칙은 각 규칙 frontmatter 의 `paths` 로 찾는다 — 여기에 패턴을 따로 적지 않는다.
# macOS bash 3.2 · BSD awk 호환.

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT" || exit 0
MAX_FILES=20

echo "=== Compact Context Snapshot ==="
echo "Pipeline: 명령→workspace.execute→commit→consumer→save queue→History→listeners→Autosave→Preview delta (ADR-248)"

CHANGED=$({ git -c core.quotePath=false diff --name-only HEAD; git -c core.quotePath=false ls-files --others --exclude-standard; } 2>/dev/null | sort -u)

if [ -n "$CHANGED" ]; then
  COUNT=$(printf '%s\n' "$CHANGED" | wc -l | tr -d ' ')
  echo ""
  echo "## 커밋하지 않은 파일 ${COUNT}개 (다른 세션 것이 섞일 수 있다)"
  printf '%s\n' "$CHANGED" | head -n "$MAX_FILES" | cut -c1-300 | sed 's/^/- /'
  if [ "$COUNT" -gt "$MAX_FILES" ]; then echo "- … 외 $((COUNT - MAX_FILES))개"; fi

  RULES=$(printf '%s\n' "$CHANGED" | LC_ALL=C awk '
    # glob → 정규식: `**/` 는 0개 이상의 폴더, `*` 는 한 폴더 안
    function to_regex(g,  r, i, ch) {
      r = "^"
      for (i = 1; i <= length(g); i++) {
        ch = substr(g, i, 1)
        if (substr(g, i, 3) == "**/") { r = r "(.*/)?"; i += 2 }
        else if (substr(g, i, 2) == "**") { r = r ".*"; i++ }
        else if (ch == "*") r = r "[^/]*"
        else if (index(".+?(){}|^$", ch)) r = r "[" (ch == "^" ? "\\^" : ch) "]"
        else r = r ch
      }
      return r "$"
    }
    NR == FNR { file[++n_file] = $0; next }
    FNR == 1 { front = ($0 == "---"); in_paths = 0; next }
    front && $0 == "---" { front = 0 }
    !front || FILENAME == last { next }
    /^paths:/ { in_paths = 1; next }
    /^[^ ]/ { in_paths = 0 }
    in_paths && /^ *- / {
      glob = $0; sub(/^ *- */, "", glob); gsub(/["\047]/, "", glob); re = to_regex(glob)
      for (i = 1; i <= n_file; i++) if (file[i] ~ re) { print FILENAME; last = FILENAME; break }
    }
  ' - .claude/rules/*.md 2>/dev/null)
  if [ -n "$RULES" ]; then
    echo ""
    echo "## 이 파일들에 걸리는 규칙 — 해당 파일을 이어서 고치기 전에 읽는다"
    printf '%s\n' "$RULES" | sed 's/^/- /'
  fi
fi

echo ""
echo "코드 패턴: .claude/skills/composition-patterns/SKILL.md"
echo "=== End Snapshot ==="
