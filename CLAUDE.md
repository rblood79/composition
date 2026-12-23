@AGENTS.md

# Claude Code 전용 보충

공통 프로젝트 규칙 · SSOT · 완료 기준 · Git · CHANGELOG 계약은 위 `AGENTS.md` 정본을 따릅니다.
이 파일에는 Claude Code 하니스에만 해당하는 동작만 둡니다.

- **조건부 rule 자동 로드**: `.claude/rules/`는 frontmatter `paths`에 맞는 파일을 읽을 때 자동 로드됩니다 (`ssot-hierarchy` · `git-workflow` · `review-loop-closure` · `premise-decision-points` 4개는 상시 로드).
- **Claude 전용 워크플로/도구**: `/loop` (인자 없으면 `.claude/loop.md` 이어가기) · `/simplify` · `Claude in Chrome` (`.claude/skills/evaluate/SKILL.md` §브라우저 도구 기준에 따라 `chrome-devtools-mcp` 다음 우선순위) · [.claude/agents/](.claude/agents/) (얇은 persona — 절차는 skills).
- **Claude hooks**: [.claude/settings.json](.claude/settings.json) `hooks` + `.claude/hooks/*.sh` — 이벤트별 등록은 settings 가 정본.
- **응답·문서 어휘 규칙**: 정본은 `~/.claude/CLAUDE.md` (글로벌 — 선택 순서 + 금지/대체 표). 커밋 메시지는 `protect-commit-vocabulary.sh`가 검사합니다.
- **codex 플러그인 리뷰 결과**: 리뷰만 요청받았으면 결과를 보고하고 멈춥니다. 구현·수정 작업 안에서 돌린 codex 리뷰면 `AGENTS.md` §작업 워크플로 「리뷰·이슈 처리」대로 CRITICAL/HIGH를 바로 고칩니다 (플러그인 skill의 「결과 제시 후 멈추고 묻기」보다 이 구분이 먼저입니다).
- **메모리 두 곳**: `AGENTS.md`의 「프로젝트 메모리」는 `.agent/memory/`입니다 (모든 에이전트가 공유 — 코드·재현·측정으로 확인한 사실). Claude 자동 메모리 (`MEMORY.md` 색인, 저장소 밖)는 Claude 세션 전용이며 사용자 지적·선호·결정을 둡니다. 다른 하니스도 알아야 할 내용은 `.agent/memory/`나 규칙·skill에 둡니다.
