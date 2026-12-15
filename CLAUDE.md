@AGENTS.md

# Claude Code 전용 보충

공통 프로젝트 규칙 · SSOT · 완료 기준 · Git · CHANGELOG 계약은 위 `AGENTS.md` 정본을 따릅니다.
이 파일에는 Claude Code 하니스에만 해당하는 동작만 둡니다.

- **조건부 rule 자동 로드**: `.claude/rules/`는 frontmatter `paths`에 맞는 파일을 읽을 때 자동 로드됩니다 (`ssot-hierarchy` · `git-workflow` · `review-loop-closure` · `premise-decision-points` 4개는 상시 로드).
- **Claude 전용 워크플로/도구**: `/loop` (인자 없으면 `.claude/loop.md` 이어가기) · `/simplify` · `Claude in Chrome` (`.claude/skills/evaluate/SKILL.md` §브라우저 도구 기준에 따라 `chrome-devtools-mcp` 다음 우선순위) · [.claude/agents/](.claude/agents/) (얇은 persona — 절차는 skills).
- **Claude hooks**: [.claude/settings.json](.claude/settings.json) `hooks` + `.claude/hooks/*.sh` — SessionStart(`session-start.sh` · `fix-visibility.sh` · `precompact-snapshot.sh` (matcher `compact`)), Stop(`type-check-gate.sh` `asyncRewake` · `adr-status-sync-check.sh` · `fix-visibility.sh`), PreToolUse(`protect-files.sh` · `derived-adr-block.sh` · `protect-branch-pr.sh` · `protect-commit-vocabulary.sh` · `protect-git-add-all.sh` · `chrome-screenshot-save.sh`), PostToolUse(`spec-rebuild-flag.sh` · `auto-format.sh` · `track-session-edits.sh` · `track-evidence-read.sh`).
- **응답·문서 어휘 규칙**: 정본은 `~/.claude/CLAUDE.md` (글로벌 — 선택 순서 + 금지/대체 표). 커밋 메시지는 `protect-commit-vocabulary.sh`가 검사합니다.
