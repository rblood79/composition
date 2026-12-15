#!/usr/bin/env bash
# work runner와 preflight의 스킬/tooling 검사 선택을 공유한다.

# 경로 scope (ERE) — work.sh verify 와 adr-autorun.sh gate 가 같이 쓴다.
# render 경로 = G3 ratchet 대상 · engine 경로 = cargo test 대상.
RE_ENGINE='^packages/engine/(src/|Cargo\.(toml|lock)$|build\.rs$)'
RE_RENDER='^(apps/builder/src/(builder/(workspace/canvas/|catalogRuntime/)|preview/)|packages/rendering/(src/|scripts/(generate-css|generate-palette|generate-theme-colors|paletteGenerator)\.ts$)|packages/shared/src/(catalog/|components/|theme/|domain/componentTraits\.ts|.*\.css$)|apps/publish/src/((App|main)\.tsx$|catalog(Project|Session)\.ts$|styles/))'
RE_RENDER="$RE_RENDER|$RE_ENGINE"
RE_LIVE='^(apps/builder/src/builder/(factories|panels|components|stores|hooks)/|apps/builder/src/.*\.css$|apps/publish/src/|packages/shared/src/schemas/)'
RE_REGISTRATION='^(apps/builder/src/builder/(catalogRuntime|factories|panels/(components|library))/|packages/shared/src/(catalog/|components/|domain/componentTraits\.ts$))'

# 테스트는 소속 패키지에서 실행하고 제품 화면 검증은 실제 제품 변경으로 선택한다.
codex_product_paths() {
  grep -Ev '(^|/)(__tests__|__snapshots__|tests)/|\.(test|spec)\.[^/]+$' || [[ $? == 1 ]]
}

codex_instruction_checks() {
  local files="$1"
  if printf '%s\n' "$files" | grep -qE '^(\.claude/skills/|\.agents/skills/|scripts/codex/(validate-skills\.mjs|skills\.test\.mjs|skills-gate\.sh|validation-scope\.sh|route-prompt\.sh|agent-catalog-gate\.sh)$|package\.json$)'; then
    echo skills-validate
  fi
  # 뒤의 넷 = 판독 필수 문구의 정본과 사본 (skills.test.mjs 가 대조한다).
  if printf '%s\n' "$files" | grep -qE '^(scripts/codex/(validate-skills\.mjs|skills\.test\.mjs|skills-gate\.sh|validation-scope\.sh|route-prompt\.sh|agent-catalog-gate\.sh)$|\.codex/hooks\.json$|package\.json$|\.claude/rules/review-loop-closure\.md$|\.claude/skills/(review|review-adr)/SKILL\.md$|scripts/agent/adr-autorun\.sh$)'; then
    echo skills-test
  fi
  # 스킬에 번들한 실행 스크립트 (`.claude/skills/<이름>/scripts/`) 의 테스트도 .codex/tests 에 있다
  if printf '%s\n' "$files" | grep -qE '^(scripts/(codex|agent)/|\.claude/skills/[^/]+/scripts/|\.codex/(hooks/|tests/|hooks\.json$)|\.prettierignore$|package\.json$)'; then
    echo workflow-test
  fi
  return 0
}
