#!/usr/bin/env python3
"""하네스 문서 크기 상한 게이트 — rule · CLAUDE.md · MEMORY.md 가 다시 불어나는 것을 막는다.

  pnpm docs:rule-size            # 상한 초과 시 exit 1
  pnpm docs:rule-size --list     # 파일별 크기와, 소스 파일 하나에 겹치는 rule 합 상위 묶음
  pnpm docs:rule-size --tighten  # 상한을 현재 크기 + 여유 (파일 5% · 합 2%) 로 낮춘다 (올리지 않는다)

Why (2026-11-15): layout-engine.md 는 2026-08-31 에 116KB → 분리했는데 상한이 없어 84KB 로 다시 자랐다.
경로별 rule 은 매칭 파일을 읽을 때 전량 로드되고 (catalogRuntime 파일 하나가 rule 3개 · 157k자),
MEMORY.md 는 200줄 · 25KB 뒤가 경고 없이 잘린다 (Claude Code memory 문서).
상한을 올려야 하면 scripts/rule-size-budget.json 을 직접 고치고 커밋 메시지에 사유를 적는다 —
먼저 사건 기록 (Why · 실측 수치) 을 skill reference 로 옮길 수 있는지 본다.

Why (2026-12-15, matchedSum): 파일별 상한은 rule 여러 개가 한 소스 파일에 겹치는 것을 못 본다 —
53KB rule 도 통과하는데 `packages/shared/src/catalog/runtime/compositionRoot.ts` 하나를 읽으면
rule 7개 · 190KB 가 따라왔고, 추적 파일의 중앙값이 50KB 였다 (테스트 디렉터리까지 `**` 로 걸려 있었다).
그래서 git 이 추적하는 소스 파일마다 frontmatter `paths` 에 걸리는 rule 바이트를 더해 상한과 견준다.
glob 글자 해석은 scripts/codex/agent-catalog-gate.sh 의 glob_to_regex 와 같다
(`**/` = 0개 이상의 디렉터리 · `**` = 아무 글자 · `*` = `/` 를 뺀 글자 · `[..]` 는 그대로).

패턴은 파일 경로뿐 아니라 그 조상 디렉터리에 맞아도 걸린다 (`matches`) — Claude Code 의 실제 동작이다.
2026-12-15 새 세션 실측: `dir/*` 는 `dir/__tests__/y.ts` · `dir/sub/x.ts` 에도 rule 을 로드했고,
`dir/*.ts` 는 `dir/top.ts` 에만 로드했으며, `!` 로 시작하는 부정 패턴은 듣지 않았다.
하위 폴더 (테스트 포함) 를 빼려면 `dir/*.ts*` 처럼 확장자까지 적는다.
"""
import glob, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUDGET = os.path.join(ROOT, "scripts", "rule-size-budget.json")
MEMORY = os.path.expanduser(
    "~/.claude/projects/" + ROOT.replace("/", "-") + "/memory/MEMORY.md")
RULE_WHY = ".claude/skills/composition-patterns/reference/rule-why/<rule>.md"


def rule_paths(path):
    """frontmatter 의 paths 목록. frontmatter 가 없으면 (상시 로드 rule) None."""
    lines = open(path, encoding="utf-8").read().split("\n")
    if not lines or lines[0] != "---":
        return None
    found, inside = [], False
    for line in lines[1:]:
        if line == "---":
            break
        if re.match(r"^paths:\s*$", line):
            inside = True
        elif inside:
            item = re.match(r"^\s+-\s+(.+?)\s*$", line)
            if not item:
                inside = False
            else:
                found.append(item.group(1).strip("\"'"))
    return found


def glob_regex(pattern):
    out, i = [], 0
    while i < len(pattern):
        ch = pattern[i]
        if pattern.startswith("**/", i):
            out.append("(?:.*/)?")
            i += 3
        elif pattern.startswith("**", i):
            out.append(".*")
            i += 2
        elif ch == "*":
            out.append("[^/]*")
            i += 1
        elif ch == "[" and "]" in pattern[i + 1:]:
            end = pattern.index("]", i + 1)
            body = pattern[i + 1:end]
            out.append("[" + ("^" + body[1:] if body.startswith("!") else body) + "]")
            i = end + 1
        else:
            out.append(re.escape(ch))
            i += 1
    return "".join(out)


def matches(matcher, src, seen):
    """패턴이 파일 경로 또는 그 조상 디렉터리에 맞는가 (조상 판정은 seen 에 기억)."""
    if matcher.match(src):
        return True
    parent = src.rpartition("/")[0]
    if not parent:
        return False
    if parent not in seen:
        seen[parent] = matches(matcher, parent, seen)
    return seen[parent]


def tracked_sources(roots):
    res = subprocess.run(["git", "-C", ROOT, "ls-files", "-z", "--", *roots],
                         capture_output=True, text=True)
    if res.returncode != 0:
        return None
    return [p for p in res.stdout.split("\0") if p]


def matched_sums(roots):
    """소스 파일 → (합, ((rule, 바이트), …)). 경로 rule 이 하나도 안 걸리는 파일은 뺀다."""
    rules = []
    for path in sorted(glob.glob(os.path.join(ROOT, ".claude/rules/*.md"))):
        paths = rule_paths(path)
        if paths:
            matcher = re.compile("^(?:" + "|".join(glob_regex(p) for p in paths) + ")$")
            rules.append((os.path.basename(path), os.path.getsize(path), matcher, {}))
    sources = tracked_sources(roots)
    if sources is None:
        return None
    sums = {}
    for src in sources:
        hit = tuple((name, size) for name, size, matcher, seen in rules
                    if matches(matcher, src, seen))
        if hit:
            sums[src] = (sum(size for _, size in hit), hit)
    return sums


def worst_by_rule_set(sums, over=0):
    """같은 rule 묶음끼리 모아 (합, 대표 파일, 묶음, 파일 수) — 합 큰 순."""
    groups = {}
    for src, (total, hit) in sums.items():
        if total > over:
            groups.setdefault(hit, []).append(src)
    return sorted(((sum(s for _, s in hit), sorted(srcs)[0], hit, len(srcs))
                   for hit, srcs in groups.items()), reverse=True)


def print_groups(groups, out, cap=5):
    for total, src, hit, count in groups[:cap]:
        more = f"  (같은 rule 묶음의 다른 파일 {count - 1}개)" if count > 1 else ""
        print(f"  {total:>8,} B  {src}{more}", file=out)
        for name, size in sorted(hit, key=lambda h: -h[1]):
            print(f"      {size:>8,}  .claude/rules/{name}", file=out)
    if len(groups) > cap:
        print(f"  … rule 묶음 {len(groups) - cap}개 더", file=out)


def main():
    cfg = json.load(open(BUDGET))
    default, files = cfg["defaultBytes"], cfg["files"]
    tighten = "--tighten" in sys.argv
    fails, rows = [], []
    for path in sorted(glob.glob(os.path.join(ROOT, ".claude/rules/*.md"))):
        rel = os.path.relpath(path, ROOT)
        size = os.path.getsize(path)
        limit = files.get(rel, default)
        rows.append((rel, size, limit))
        if size > limit:
            fails.append(f"{rel}: {size:,} B > 상한 {limit:,} B")
        elif tighten and rel in files:
            files[rel] = min(limit, max(default, int(size * 1.05)))
    for rel, limits in cfg["lineLimited"].items():
        path = MEMORY if rel == "MEMORY.md" else os.path.join(ROOT, rel)
        if not os.path.exists(path):
            continue
        data = open(path, "rb").read()
        lines, size = data.count(b"\n"), len(data)
        rows.append((rel, size, limits.get("bytes", 0)))
        if lines > limits["lines"]:
            fails.append(f"{rel}: {lines} 줄 > 상한 {limits['lines']} 줄")
        if "bytes" in limits and size > limits["bytes"]:
            fails.append(f"{rel}: {size:,} B > 상한 {limits['bytes']:,} B")

    budget = cfg.get("matchedSum")
    sums, over_groups = {}, []
    if budget:
        sums = matched_sums(budget["roots"])
        if sums is None:
            fails.append("matchedSum: git ls-files 실패 — 소스 파일별 rule 합을 재지 못했다")
            sums = {}
        peak = max((total for total, _ in sums.values()), default=0)
        over_groups = worst_by_rule_set(sums, budget["bytes"])
        if over_groups:
            count = sum(g[3] for g in over_groups)
            fails.append(f"matchedSum: 소스 파일 {count}개가 경로 rule 합 상한 "
                         f"{budget['bytes']:,} B 초과 (최대 {peak:,} B)")
        elif tighten and sums:
            budget["bytes"] = min(budget["bytes"], int(peak * 1.02))

    if tighten:
        text = json.dumps(cfg, ensure_ascii=False, indent=2)
        # 문자열 배열 (matchedSum.roots) 은 포맷터 (prettier) 처럼 한 줄로 둔다
        text = re.sub(r'\[\s*((?:"[^"]*",?\s*)+)\]',
                      lambda m: "[" + ", ".join(re.findall(r'"[^"]*"', m.group(1))) + "]", text)
        open(BUDGET, "w").write(text + "\n")
    if "--list" in sys.argv or fails:
        for rel, size, limit in rows:
            print(f"{size:>8,} / {limit:>8,}  {rel}")
    if "--list" in sys.argv and budget and sums:
        print(f"\n소스 파일 하나에 겹치는 경로 rule 합 — 상한 {budget['bytes']:,} B · "
              f"rule 이 걸리는 파일 {len(sums):,}개 · 합 큰 묶음:")
        print_groups(worst_by_rule_set(sums), sys.stdout)
    if fails:
        print("\n크기 상한 초과 — 사건 기록 · 실측 수치를 skill reference 로 옮긴다:", file=sys.stderr)
        for f in fails:
            print("  " + f, file=sys.stderr)
        if over_groups:
            print(f"\n읽을 때 같이 로드되는 rule 합이 상한 {budget['bytes']:,} B 를 넘는 소스 파일:",
                  file=sys.stderr)
            print_groups(over_groups, sys.stderr)
            print("  고치는 법 (상한은 올리지 않는다):\n"
                  "    1. 그 파일에 불변식이 적용되지 않는 rule 의 frontmatter `paths` glob 을 좁힌다 — "
                  "디렉터리 `**` 대신 rule 본문이 이름으로 가리키는 파일 · 디렉터리 직계 (`dir/*`).\n"
                  "    2. 합이 큰 rule 의 사건 이력 · 실측 기록 · Why 절을 글자 그대로 "
                  f"{RULE_WHY} 로 옮기고 rule 에는 한 줄 포인터를 남긴다.\n"
                  "    확인: pnpm docs:rule-size --list", file=sys.stderr)
        sys.exit(1)
    extra = f" · 소스 파일별 rule 합 최대 {peak:,} / {budget['bytes']:,} B" if budget and sums else ""
    print(f"rule-size OK ({len(rows)} 파일{extra})")


if __name__ == "__main__":
    main()
