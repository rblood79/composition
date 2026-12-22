#!/usr/bin/env bash
# branch · PR 정책의 판정 — 하니스 hook 이 같이 읽는 한 곳.
#   .claude/hooks/protect-branch-pr.sh   (Claude PreToolUse — 요청 없으면 deny)
#   .agents/hooks/git-guard.sh           (Antigravity PreToolUse — 요청 없으면 ask)
#   .claude/hooks/derived-adr-block.sh   (최근 사용자 메시지 추출만)
# 정책 정본은 .claude/rules/git-workflow.md 이고, 여기는 「이 명령이 branch · PR 을 만드는가」 와
# 「사용자가 요청했는가」 만 판정한다. deny / ask 는 각 hook 이 정한다.
#
# Why (2026-12-22): 두 hook 이 같은 정규식을 따로 들고 명령 문자열 전체를 봤다. 그래서
#   `git push origin main && gh pr create` 는 앞의 main push 만 보고 통과했고, `--set-upstream` ·
#   `--force` · `checkout -B` · `switch --create` · `git -C <dir>` 은 패턴에 없었으며, Antigravity 사본만
#   worktree 의 공식 경로 `git push origin HEAD:main` 에 확인을 물었다. 명령을 하나씩 나눠 판정한다.
#
# 한계: 셸 해석기가 아니다. 변수에 담은 명령 · alias · 스크립트 파일 안의 명령은 보지 않는다.
# macOS bash 3.2 · BSD awk 호환.

# git_policy_triggers <command> → 걸린 명령의 종류를 한 줄에 하나씩 출력하고 0, 없으면 1, 판정 실패 2 (hook 은 ask).
#   종류: branch (새 branch) · push (main 이 아닌 곳으로 push) · pr (PR 생성)
git_policy_triggers() {
  local out
  # shellcheck disable=SC2016
  out=$(printf '%s\n' "$1" | LC_ALL=C "${GIT_POLICY_AWK:-awk}" '
    function flush_word() {
      if (has_word) { n_tok++; tok[n_tok] = word }
      word = ""; has_word = 0
    }
    function flush_cmd() {
      flush_word()
      if (n_tok > 0) judge()
      n_tok = 0
    }
    # `$( … )` 안은 따로 판정하고, 바깥 명령에는 값을 모르는 낱말 하나로 남긴다
    function push_sub(  i, s) {
      depth++; s = ""
      for (i = 1; i <= n_tok; i++) s = s tok[i] SUBSEP
      save_tok[depth] = s; save_n[depth] = n_tok
      save_word[depth] = word; save_quote[depth] = quote
      n_tok = 0; word = ""; has_word = 0; quote = 0
    }
    function pop_sub(  a, i) {
      flush_cmd()
      n_tok = save_n[depth]
      split(save_tok[depth], a, SUBSEP)
      for (i = 1; i <= n_tok; i++) tok[i] = a[i]
      word = save_word[depth] "$()"; has_word = 1; quote = save_quote[depth]
      depth--
    }
    # 명령 문자열을 읽는다. quote = 1 이면 큰따옴표 안.
    function scan(text,  c, n, i, ch, nx, d, line, base) {
      n = split(text, c, ""); i = 1; base = depth
      n_tok = 0; word = ""; has_word = 0; quote = 0; n_doc = 0
      while (i <= n) {
        ch = c[i]; nx = (i < n) ? c[i + 1] : ""
        if (ch == "\\") {
          if (nx != "\n") { word = word nx; has_word = 1 }
          i += 2; continue
        }
        if (ch == "$" && nx == "(") { push_sub(); i += 2; continue }
        if (quote) {
          if (ch == "\"") quote = 0; else word = word ch
          i++; continue
        }
        if (ch == "\"") { quote = 1; has_word = 1; i++; continue }
        if (ch == "\047") {
          has_word = 1; i++
          while (i <= n && c[i] != "\047") { word = word c[i]; i++ }
          i++; continue
        }
        if (ch == "#" && !has_word) { while (i <= n && c[i] != "\n") i++; continue }
        if (ch == "<" && nx == "<") {
          if (c[i + 2] == "<") { flush_word(); i += 3; continue }
          flush_word(); i += 2
          if (c[i] == "-") i++
          while (c[i] == " " || c[i] == "\t") i++
          d = ""
          while (i <= n && c[i] !~ /[ \t\n;&|()<>]/) { if (c[i] !~ /["\047\\]/) d = d c[i]; i++ }
          n_doc++; doc[n_doc] = d
          continue
        }
        if (ch == "\n") {
          flush_cmd(); i++
          # heredoc 본문은 명령이 아니다 (커밋 메시지가 대부분)
          while (n_doc > 0 && i <= n) {
            line = ""
            while (i <= n && c[i] != "\n") { line = line c[i]; i++ }
            i++; sub(/^\t+/, "", line)
            if (line == doc[1]) { for (d = 1; d < n_doc; d++) doc[d] = doc[d + 1]; n_doc-- }
          }
          n_doc = 0
          continue
        }
        if (ch == ")") { if (depth > base) pop_sub(); else flush_cmd(); i++; continue }
        # `2>&1` · `&>file` 의 & 는 구분자가 아니다
        if (ch == "&" && (nx == ">" || (i > 1 && c[i - 1] == ">"))) { word = word ch; has_word = 1; i++; continue }
        if (ch ~ /[;&|(`]/) { flush_cmd(); i++; continue }
        if (ch ~ /[ \t\r]/) { flush_word(); i++; continue }
        word = word ch; has_word = 1; i++
      }
      while (depth > base) pop_sub()
      flush_cmd()
    }
    function hit(kind) { if (!(kind in seen)) { seen[kind] = 1; print kind } }
    function is_main(name) {
      sub(/^\+/, "", name); sub(/^.*:/, "", name); sub(/^refs\/heads\//, "", name)
      return name == "main" || name == "master"
    }
    function judge(  t, m, i, j, name) {
      # 리다이렉션을 뺀 낱말 목록
      m = 0
      for (i = 1; i <= n_tok; i++) {
        if (tok[i] ~ /^[0-9&]*[<>]/) { if (tok[i] ~ /^[0-9&]*[<>]+$/) i++; continue }
        t[++m] = tok[i]
      }
      i = 1
      while (i <= m && (t[i] ~ /^[A-Za-z_][A-Za-z0-9_]*=/ || t[i] ~ /^(sudo|env|command|exec|nohup|time|then|do|else|if|elif|while|until|!|\{)$/)) i++
      if (i > m) return
      name = t[i]; sub(/^.*\//, "", name)
      if (name == "git") judge_git(t, m, i + 1)
      else if (name == "gh") judge_gh(t, m, i + 1)
      else if (name == "eval") { for (j = i + 1; j <= m; j++) nested[++n_nested] = t[j] }
      else if (name ~ /^(bash|sh|zsh)$/)
        for (j = i + 1; j < m; j++) if (t[j] ~ /^-[a-z]*c$/) { nested[++n_nested] = t[j + 1]; break }
    }
    function judge_git(t, m, i,  sub_cmd, o, n_pos, no_ref) {
      while (i <= m && t[i] ~ /^-/) {
        if (t[i] ~ /^(-C|-c|--git-dir|--work-tree|--namespace|--exec-path)$/) i++
        i++
      }
      sub_cmd = t[i]; i++
      if (sub_cmd == "checkout" || sub_cmd == "switch") {
        for (; i <= m; i++) {
          o = t[i]
          if (o == "--") return
          if ((sub_cmd == "checkout" && o ~ /^-[a-zA-Z]*[bB]$/) || (sub_cmd == "switch" && o ~ /^-[a-zA-Z]*[cC]$/) ||
              o ~ /^--(orphan|create|force-create)$/) {
            if (!is_main(t[i + 1])) hit("branch")
            return
          }
          if ((sub_cmd == "checkout" && o ~ /^-[bB]./) || (sub_cmd == "switch" && o ~ /^-[cC]./)) {
            if (!is_main(substr(o, 3))) hit("branch")
            return
          }
          if (o ~ /^--(orphan|create|force-create)=/) {
            sub(/^[^=]*=/, "", o); if (!is_main(o)) hit("branch")
            return
          }
        }
        return
      }
      if (sub_cmd == "branch") {
        n_pos = 0
        for (; i <= m; i++) {
          o = t[i]
          if (o ~ /^-/) {
            # 만들지 않는 쓰임 (목록 · 삭제 · 이름 변경 · upstream)
            if (o !~ /^(-f|--force|-t|--track.*|--no-track|-q|--quiet|-c|-C|--copy)$/) return
          } else if (++n_pos == 1 && is_main(o)) return
        }
        if (n_pos > 0) hit("branch")
        return
      }
      if (sub_cmd == "push") {
        n_pos = 0; no_ref = 1
        for (; i <= m; i++) {
          o = t[i]
          if (o ~ /^(-o|--push-option|--repo|--receive-pack|--exec)$/) { i++; continue }
          if (o ~ /^--(all|branches|mirror)$/) { hit("push"); return }
          if (o ~ /^-/) continue
          n_pos++
          if (n_pos == 1) continue            # remote
          if (o == "tag") { i++; continue }
          if (o ~ /refs\/tags\//) continue
          if (!is_main(o)) { hit("push"); return }
        }
      }
    }
    function judge_gh(t, m, i,  j, path, write) {
      while (i <= m && t[i] ~ /^-/) { if (t[i] ~ /^(-R|--repo)$/) i++; i++ }
      if (t[i] == "pr") {
        i++
        while (i <= m && t[i] ~ /^-/) { if (t[i] ~ /^(-R|--repo)$/) i++; i++ }
        if (t[i] == "create" || t[i] == "new") hit("pr")
        return
      }
      if (t[i] != "api") return
      path = 0; write = 0
      for (j = i + 1; j <= m; j++) {
        if (t[j] ~ /^\/?repos\/[^\/]+\/[^\/]+\/pulls$/) path = 1
        if (t[j] ~ /^(-X|--method=|-X=)?POST$/ || t[j] ~ /^(-f|-F|--field|--raw-field|--input)/) write = 1
        if (t[j] ~ /^(-X|--method)$/ && t[j + 1] == "GET") { write = 0; break }
      }
      if (path && write) hit("pr")
    }
    { all = all $0 "\n" }
    END {
      depth = 0; n_nested = 0
      scan(all)
      # bash -c · eval 안의 명령 — 바깥을 다 읽은 뒤 판정한다
      for (k = 1; k <= n_nested && k <= 20; k++) scan(nested[k])
    }
  ' 2>/dev/null) || return 2
  [ -n "$out" ] || return 1
  printf '%s\n' "$out"
}

# git_policy_describe <종류 목록> → 사람이 읽는 한 줄
git_policy_describe() {
  local kind text=""
  for kind in $1; do
    case "$kind" in
      branch) text="${text:+$text + }새 branch 만들기 (git checkout -b · switch -c · branch)" ;;
      push) text="${text:+$text + }main 이 아닌 곳으로 git push" ;;
      pr) text="${text:+$text + }PR 생성 (gh pr create)" ;;
    esac
  done
  printf '%s' "$text"
}

# git_policy_requested <사용자 메시지> <종류 목록> → 사용자가 요청했으면 0
#   통과 표현은 git-workflow.md §6. 「원격에 push 해」 는 push 만 연다.
git_policy_requested() {
  if printf '%s' "$1" | grep -qiE 'PR[[:space:]]*(생성|만들|머지|올려|올려줘|create|make|merge)|(생성|만들|create|make|new)[[:space:]]*(PR|branch|브랜치)|(branch|브랜치)[[:space:]]*(분기|분리|생성|fork|create|new|push|정리|삭제|prune|cleanup|delete)|(정리|삭제|prune|cleanup|delete|stale)[[:space:]]*(branch|브랜치)|feature[[:space:]]*branch|워크트리[[:space:]]*push|gh[[:space:]]*pr|stale[[:space:]]*(정리|cleanup|prune)'; then
    return 0
  fi
  [ "$2" = "push" ] && printf '%s' "$1" | grep -qiE '원격(에|으로)?[[:space:]]*push'
}

# recent_user_messages <transcript.jsonl> [개수=8] → 최근 사용자 메시지 (메시지 단위, 여러 줄 그대로)
#   하니스가 넣은 메시지 (작업 알림 · 명령 출력 · 자율 loop · 압축 요약) 는 뺀다. 사용자가 입력한
#   slash command 는 이름과 인자만 꺼낸다 (2026-11-25 — `/create-adr …` 도 사용자 요청이다).
#   Why (2026-12-22): `jq -r | tail -8` 은 메시지 8개가 아니라 마지막 8줄이라, 요청 뒤에 목록을 붙이면
#   요청이 잘려 나갔다. 메시지마다 JSON 한 줄로 두고 센 뒤 푼다.
recent_user_messages() {
  jq -c '
    select(.type == "user"
      and (.userType // "") == "external"
      and (.isCompactSummary // false) != true
      and ((.message.content // "") | type) == "string")
    | .message.content
    | if test("^<command-(message|name)>") then
        ([capture("<command-name>(?<n>[^<]*)</command-name>").n] + [capture("<command-args>(?<a>[^<]*)</command-args>").a] | join(" "))
      else . end
    | select(
        (startswith("<task-notification") | not)
        and (startswith("<command-") | not)
        and (startswith("<local-command") | not)
        and (startswith("<bash-input>") | not)
        and (startswith("<bash-stdout>") | not)
        and (startswith("<bash-stderr>") | not)
        and (startswith("Caveat:") | not)
        and (startswith("This session is being continued") | not)
        and (contains("autonomous-loop") | not)
        and (startswith("# Autonomous loop") | not)
        and (startswith("You scheduled this tick") | not)
        and (startswith("Use PushNotification") | not)
        and ((. | gsub("^[[:space:]]+";"")) != "")
      )
  ' "$1" 2>/dev/null | tail -n "${2:-8}" | jq -r . 2>/dev/null
}
