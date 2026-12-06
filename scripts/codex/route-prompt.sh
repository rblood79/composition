#!/usr/bin/env bash
# 수동 codex:route의 참고 힌트. 자동 prompt hook에는 등록하지 않는다.
# 스킬 선택과 실행 범위는 사용자 요청과 해당 SKILL.md 계약을 따른다.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
source "$ROOT_DIR/scripts/codex/env.sh"
codex_activate_env
cd "$ROOT_DIR"

if [ "${1:-}" = "--" ]; then
  shift
fi

if [ "$#" -gt 0 ]; then
  PROMPT="$*"
else
  PROMPT="$(cat)"
fi

if [ -z "${PROMPT// }" ]; then
  echo "Usage: pnpm run codex:route -- \"<user request>\""
  exit 1
fi

HINTS=()

add_hint() {
  HINTS+=("$1")
}

if echo "$PROMPT" | grep -qiE "렌더링|Skia|Canvas|WebGL|정합성|cross[- ]?check|CSS.*(WebGL|Canvas|Skia)"; then
  add_hint "rendering: 실제 Canvas·Preview 차이를 조사하거나 구현을 검증할 때 cross-check 사용. 동시 변경은 .agents/README.md의 범위별 검증 참조"
fi

matches() { grep -qiE -- "$1" <<< "$PROMPT"; }

implementation_requested() {
  local ending='(해([[:space:]]*(줘|주세요)|요|라)?|하자|하세요|하라)?[.![:space:]]*$'
  matches "(착수|시작|구현|적용|반영|진행|실행)$ending" &&
    ! matches "(리뷰|검토|분석|점검|검증|테스트|설계|시안|목업)(만|부터|를|을)?[[:space:]]*(진행|시작|실행)$ending"
}
if matches '^/?execute[- ]adr([[:space:]]+[0-9]+)?[[:space:]]*$|ADR[- ]?[0-9]+[[:space:]]+next$' ||
  { matches 'ADR|다음 ?Phase|Phase[[:space:]]*([0-9]+|실행|진행|착수)' && implementation_requested; }; then
  add_hint "adr-execute: execute-adr는 명시 요청 범위에 적용. 승인된 설계와 첫 미완료 Phase의 선행 근거를 확인하고 착수. 다른 작업의 dirty 변경 보존. commit/push는 별도 사용자 요청 시에만 수행"
elif matches 'ADR|아키텍처 결정|architecture decision'; then
  add_hint "adr: 검토 요청은 review-adr; 새 ADR 작성의 명시 요청은 create-adr; 현재 file:line 근거를 제시하고 리뷰만 요청되면 수정하지 않음"
elif matches '설계|시안|목업|디자인' && matches '승인|채택|확정|선택|대로|리뷰.*(끝|완료)' && implementation_requested; then
  add_hint "design-handoff: AGENTS.md의 작업 계약에 따라 승인안과 완료 기준을 이어받아 구현. 컴포넌트 시안은 component-design의 승인 후 구현 절 참조"
elif matches '시각[[:space:]]*설계|외형[[:space:]]*설계|시안|목업|visual design|mockup'; then
  add_hint "visual-design: component-design에서 대상 레퍼런스와 변경할 상태 확인. 시안만 요청되면 설계 산출물까지 진행"
elif matches '설계' && matches '리뷰|검토|검증|review'; then
  add_hint "design-review: 요청한 설계의 근거·미결 선택과 현재 구현을 대조하고 요청 범위까지 보고"
elif matches '재검토|리뷰|검토|review'; then
  add_hint "code-review: review로 코드 변경의 정확성·회귀·계약을 검토; 현재 file:line 근거를 제시하고 리뷰만 요청되면 수정하지 않음"
elif matches '새 컴포넌트|컴포넌트 (구현|만들|추가|설계)|new component|implement component|React Aria|Spectrum|S2'; then
  add_hint "component: component-design 사용. 새 catalog 등록이나 부품 조립이 바뀔 때 해당 composition-patterns 계약 확인"
fi

if echo "$PROMPT" | grep -qiE "버그|bug|에러|error|실패|fail|crash|broken|안 ?(됨|되|나와)|망가|동일하다|똑같다"; then
  add_hint "debug: start from the actual runtime path and value chain; reproduce before patching"
fi

if echo "$PROMPT" | grep -qiE "리팩토링|refactor|재구조|migration|마이그레이션"; then
  add_hint "refactor: keep ownership narrow; preserve public contracts; run targeted tests before broad gates"
fi

if echo "$PROMPT" | grep -qiE "테스트|test|E2E|storybook|playwright|vitest"; then
  add_hint "test: 변경 모듈 옆 Vitest를 우선하고 실제 사용자 흐름·시각 검증은 evaluate의 Codex 브라우저 선택 기준을 따름"
fi

if echo "$PROMPT" | grep -qiE "레이아웃|layout|Taffy|flex|grid|align|정렬|Yoga"; then
  add_hint "layout: .agents/rules/layout-engine.md 참조; transaction layout 영향 → CatalogCompositionRoot 계획 → styleOf → PersistentLayoutTree 증분 반영을 추적"
fi

if echo "$PROMPT" | grep -qiE "상태|store|zustand|slice|elementsMap|childrenMap|history"; then
  add_hint "state: .agents/rules/state-management.md 참조; CatalogCommand → workspace.execute → transaction commit → Canvas·DOM consumer → 저장 대기열 → CatalogAutosave → 로드 → session read model → UI 경로를 확인"
fi

if echo "$PROMPT" | grep -qiE "Page.*Frame|Frame.*Page|page-bound|selectedElement|deferred.*selection|선택.*Frame|프러퍼티.*Frame|다른 Page|currentPageId"; then
  add_hint "selection: CatalogSession과 useCatalogSession의 현재 선택·페이지를 확인하고 CatalogCommand를 workspace.execute로 실행; 지연된 inspector 표시값을 편집 대상으로 재사용하지 않음"
fi

if echo "$PROMPT" | grep -qiE "전체 검증|일괄|패밀리|컴포넌트 전체|parallel|sweep|서브에이전트|병렬|위임"; then
  add_hint "parallel: 위임 여부와 단독 진행 요청은 AGENTS.md의 작업 계약을 따름. 컴포넌트 패밀리의 시각 검증은 cross-check 참조"
fi

if echo "$PROMPT" | grep -qiE "RAC|slot|showWhen|presentWhen|StateOwner|조건부.*표시|값.*바인딩"; then
  add_hint "rac-composition: composition-patterns의 .agents/skills/composition-patterns/rules/domain-rac-composition.md 참조; children·slot·상태 주체·조건부 표시·값 바인딩 계약 확인"
fi

if echo "$PROMPT" | grep -qiE "실제.*(builder|빌더)|직접.*(테스트|확인)|브라우저.*(검증|확인|테스트)|browser.*(verify|test|check)|evaluate"; then
  add_hint "live-evaluate: evaluate로 실행 중인 Builder의 실제 사용자 흐름·상태 동기화 확인; 서버·탭을 찾고 미검증 범위와 이유 보고"
fi

echo "=== Codex Route Hints ==="
echo "mise: ${CODEX_MISE_STATUS:-unknown}"

if [ "${#HINTS[@]}" -eq 0 ]; then
  echo "- no special route; follow AGENTS.md and keep the change scoped"
else
  printf -- "- %s\n" "${HINTS[@]}"
fi
