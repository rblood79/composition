# Composition

composition는 **노코드 웹 빌더** 애플리케이션입니다 (`pnpm` monorepo).
모든 LLM · CLI(Claude Code · Codex CLI · Antigravity)는 이 문서를 공통 지침 정본으로 따릅니다.

**구조**: `apps/builder` (Skia 빌더) · `apps/publish` (런타임) · `packages/shared` (catalog·공용) · `packages/rendering` (CSS 생성기·Skia primitive·아이콘) · `packages/sample-data` (seed 결정성 샘플 행, 의존 0 — ADR-220) · `packages/upload-engine` (`@composition/upload` TUS 엔진, lazy 전용 — ADR-201) · `packages/engine` (Rust 레이아웃 엔진) · `packages/config`

**핵심 진입점**: `apps/builder/src/main.tsx` · `apps/builder/src/builder/workspace/canvas/skia/` (Skia 렌더) · `apps/builder/src/builder/catalogRuntime/workspace.ts` (편집 runtime — `controller.ts` · `compositionRoot.ts` 는 재수출, 구현은 `packages/shared/src/catalog/runtime/`) · `packages/shared/src/catalog/transactions/` · `packages/shared/src/catalog/commands/` (문서 변경 명령) · `apps/builder/src/builder/workspace/canvas/catalog/CatalogCanvas.tsx` · `packages/shared/src/catalog/generated/componentRulesTable.ts` (D3 SSOT — ADR-912 로 freeze, **직접 편집** 정본) · `apps/publish/src/main.tsx`

**테스트 배치**: unit 은 모듈 옆 `*.test.ts` / `__tests__/` (`unit` project) · 엔진 parity 는 `apps/builder/tests/parity/` (browser) · 시각 비교는 `apps/builder/tests/adr248-g3/` · `env`: `apps/builder/.env.example` → `.env` (필수 키 없음 — 인증은 로컬 라이선스: 발급기 공개키 소스 내장 · 토큰은 `apps/builder/public/license`).

## 명령 · 환경

Node/Turbo/pnpm 명령은 repo root에서 `pnpm` 스크립트로 실행합니다 (`scripts/codex/env.sh`는 mise가 있으면 활성화).

```bash
pnpm install                                        # postinstall: prepare:specs (아이콘 + 팔레트·CSS) + prepare:upload — CanvasKit wasm 은 빌드 산출물 (ADR-244)
pnpm wasm:build:engine                              # Rust 엔진 → wasm (gitignored, Rust+wasm-pack 필요 — fresh clone·엔진 변경 후 필수)
pnpm dev                                            # builder dev 서버 (5173) · 포트 충돌 시 pnpm dev:kill · 병렬 worktree: pnpm -F @composition/builder exec vite --port 5174 + 하니스 BUILDER_URL=http://localhost:5174 (업로드 live 는 5173 만)
pnpm type-check                                     # 전체 TS 검사 (Stop hook / codex:typecheck 가 사용)
pnpm -F @composition/builder exec vitest run <path> # 단일 테스트 (실패 count 는 per-package 만 정확 — turbo 합산 금지)
pnpm -F @composition/builder test:parity            # browser vitest (parity project) · 시각 비교는 vitest.adr248-g3.browser.config.ts (G3 하니스)
pnpm run codex:typecheck                            # TS 변경 시 type-check 실행
pnpm run codex:preflight                            # guard · format · typecheck · registration · css-boundary · chart-contract · self-import · agent-catalog · skills gate · rule-size
pnpm docs:stale-symbols                             # 규칙·skill·agent 문서가 소스에 없는 심볼을 인용하면 exit 1 — 삭제·개명 커밋 뒤 실행
pnpm gate:g3-ratchet                                # G3 하니스 + 실패 기준선 (tests/adr248-g3/failures.baseline.json) 대조 — 새 실패만 exit 1 · 통과로 바뀐 것은 --update
pnpm gate:perf-ratchet                              # 결정적 카운트 ratchet (ADR-246) — 성능 작업 때 수동 · push 때 같이: PERF_RATCHET=1 git push
pnpm perf:baseline -- --lane leak|frame             # 누수·프레임 기준선 (Playwright+CDP) — 옵션 · production 측정은 docs/explanation/research/BUILDER_PERF_BASELINE_2026-09.md
```

## 작업 계약

- 구현·수정은 요청 범위의 구현, 실행 확인, 발견한 회귀 수리까지 이어갑니다.
  이미 승인된 단계와 로컬 검증은 매번 다시 승인받지 않습니다.
- 설계·시안만 요청되면 요청한 산출물에서 마칩니다. 구현까지 요청된 설계가 승인되거나
  사용자가 승인안을 구현하라고 하면, 채택한 안·예외·완료 기준을 이어받아 첫 변경이나 필수 사전 측정부터 진행합니다.
  대화에서 고른 시안도 승인 근거입니다. 사용자가 방향을 바꾸거나 현재 코드에서 승인안에 영향을 주는 충돌이 드러나면 해당 결정만 다시 확인합니다.
- 분석·리뷰만 요청되면 조사와 판정까지 수행합니다. 수정 요청이 함께 있으면
  해당 범위의 문제도 해결합니다.
- 독립된 조사·구현·검증을 나눠 대기 시간을 줄이거나 독립 판독이 필요한 경우,
  메인 에이전트가 재승인 없이 위임합니다. 단순 작업과 앞 결과가 필요한 단계는 직접 진행합니다.
  위임할 때는 질문이나 수정 파일의 담당을 나누고, 메인이 근거와 통합 결과를 확인합니다.
  사용자가 단독 진행을 지정하면 그 지시를 따릅니다.
- 다른 작업자의 dirty 파일은 보존합니다. 변경 범위를 분리할 수 있으면
  dirty worktree에서도 진행하고, 무관한 파일을 포맷·stash·되돌리지 않습니다.
- `.agent/task-state.json`은 로컬 공용 인수인계입니다. 관련 작업의 시작·단계 전환·
  검증 완료 때 갱신하되 `goal`, `guard`, `stop`은 사용자 승인 없이 바꾸지 않습니다.
  `next`는 현재 작업의 체크리스트이며 완료 시 `.agent/archives/task-state-YYYY-MM.json`으로 옮깁니다.
  작업별 실행·검증 기록은 `.agent/runs/<run-id>/`에 보관합니다. 모두 로컬 전용이며 커밋하지 않습니다.

## 프로젝트 메모리

- 이전 발견이 도움이 될 때 모듈명·증상으로 관련 규칙·스킬과 기존 프로젝트 메모리를 찾습니다.
  로컬 기록이 있으면 `rg --no-ignore '검색어' .agent/memory`로 찾고, 현재 코드나 테스트에서 적용 조건을 확인합니다.
- 다음 작업의 판단을 바꿀 사실을 코드·재현·측정으로 확인했으면, 메인 에이전트가
  별도 요청 없이 `.agent/memory/<주제>.md`에 적용 조건·발견·근거 경로를 짧게 남깁니다.
  같은 발견은 기존 항목을 갱신하고 반증된 내용은 고칩니다. 사용자가 확정한 프로젝트 결정은 그 출처를 남깁니다.
  해당 규칙·테스트에 이미 담긴 내용은 생략합니다.
- 프로젝트 메모리는 같은 checkout의 모든 에이전트 세션이 공유하는 로컬 기록입니다.
  반복되는 실수를 현재 수정 범위에서 막을 수 있으면 해당 테스트나 스킬을 개선합니다.
  일회성 진행 상황은 인수인계에만 둡니다. 읽기 전용·저장 금지 요청을 따르고 비밀값과 개인정보는 기록에서 제외합니다.

## SSOT 체인 · 프로젝트 고유 계약

- **3-Domain 분할**: **D1 DOM/접근성** (설치된 `react-aria-components` 절대 권위) / **D2 Props/API** (S2 `@react-spectrum/s2` 1.8.2 고정 → design-data → v3 → composition 확장 — 타입만) / **D3 시각 스타일** (catalog `COMPONENT_RULES_TABLE` + theme/tokens). Builder(Skia)와 Preview/Publish(DOM+CSS)는 D3의 **대등한 소비자(symmetric consumer)** 입니다. 정본: `.claude/rules/ssot-hierarchy.md`.
- **문서 runtime SSOT & 상태 변경 파이프라인**: 정본은 `CatalogGraph`(`packages/shared/src/catalog/document/graph.ts`)입니다. 변경은 `명령 → workspace.execute → 검증·commit → Canvas·DOM consumer → 저장 대기열 → History → 구독자 → Autosave (microtask) → Preview delta` 순서를 보존하며 (ADR-248), derived view를 쓰기 원본으로 삼지 않습니다. 요소 순서는 `NodeEntry.children` · `PageEntry.children`이 SSOT이며 문서 노드에 `order_num`은 없습니다.
- **프레임워크·스타일·격리**: TypeScript + React 19, 함수 컴포넌트·named export·2칸 들여쓰기가 기본입니다. Zustand 그룹 selector와 `useShallow`는 로컬 ESLint 금지 패턴입니다. Builder chrome 스타일은 `apps/builder/src/builder/styles`의 ITCSS/Tailwind 4 레이어와 token을 사용하고, 캔버스 스타일의 scope를 좁힙니다. Builder와 Preview iframe은 격리하며 origin을 검증하는 기존 `postMessage` 경로를 사용합니다.
- **상태 무결성 디버깅**: 명령 → transaction commit → Canvas·DOM consumer → 저장 대기열 → `CatalogAutosave` (IndexedDB) → 로드 → session read model → UI 소비 경로에서 원인을 찾고 (`.claude/rules/state-management.md`) 인접 테스트로 고정합니다.

## 성능 기준

Canvas/Skia: native refresh target, 60Hz floor (p95) · 초기 로드 < 3초 · 초기 번들 (gzip) 에 절대 상한은 없습니다 (사용자 결정 2026-12-04 — Builder·Preview 모두, 배포 단계는 크기를 기록만 하며 번들로 판정할 것은 퍼블리시 결과물입니다). `60fps`는 호환성 최소선이지 목표 상한이 아니므로 판정은 frame time p50/p95/p99 우선, FPS는 파생 지표로 봅니다.

## 작업 워크플로 · 필요한 지침

Skill/rule 정본은 `.claude/`, `.agents/skills`·`.agents/rules`의 항목은 심링크입니다 (`INDEX.md`·`goal-lifecycle.md`만 실파일).
코드 작업 전 `.agents/skills/composition-patterns/SKILL.md` 인덱스를 확인하고 현재 작업에 필요한 도메인 rule만 엽니다 (`paths:` glob 자동 로드에 의존하지 않습니다).

- **설계·수정 제안**: 대상의 실제 구조와 관련 ADR(`docs/adr/README.md`, `.claude/rules/adr-writing.md`)을 확인합니다.
- **컴포넌트 시각 설계·신규 등록·S2 기능 적용**: `component-design`을 따릅니다. RAC DOM·동작은 `react-aria`, Spectrum prop은 `react-spectrum`, catalog 시각 변경은 같은 상태의 Canvas·Preview에서 `cross-check`로 확인합니다.
- **버그·렌더링 수정**: `fix`로 원인을 확인하고 회귀를 고정합니다. 렌더링 버그는 CSS/Skia 두 타겟의 catalog 정의·origin template·CSS/DOM·Skia·editor 경로를 함께 확인하고 `cross-check`로 검증합니다 (`.claude/rules/canvas-rendering.md` §0).
- **구현**: 한 변경의 회귀 테스트와 수리는 같은 담당자가 TDD (RED-GREEN-REFACTOR)로 진행합니다 (한 줄 수정·설정 변경은 생략 가능).
- **ADR**: 생성은 사용자가 `create-adr`를 직접 요청한 경우에만 진행합니다. 다단계 계획은 ADR design breakdown (`docs/adr/design/*-breakdown.md`)이 정본이며 별도 계획 문서 계층을 신설하지 않습니다.
- **리뷰·이슈 처리**: 완료 직전 `review`를 적용합니다. CRITICAL/HIGH 즉시 수정, MEDIUM 이하는 재현 여부로 가르며, 판독 루프는 phase 당 판독 1 + 수리 검증 1로 닫습니다 (`.claude/rules/review-loop-closure.md`). 중복·죽은 코드·단순화 정리 항목은 사용자가 제외하라고 하지 않는 한 적용합니다.
- **마크다운 표 편집**: 다중 부분 편집 대신 표 블록 전체를 교체하고 포맷은 자동 포맷터 또는 변경 파일 경로 지정으로 맡깁니다.
- **하니스·인수인계**: `.agents/README.md`를 따릅니다.

## 완료 기준 · 검증 (test/type-check PASS 단독 종결 금지)

unit-test / type-check / `codex:preflight`는 코드의 자기 정합만 봅니다. ADR Implemented 승격이나 작업 「완료」 선언 전:

- 변경 모듈의 인접 Vitest와 TS 검사(`pnpm run codex:typecheck` 또는 범위별 검사)를 통과합니다.
- 사용자-가시 동작(registration / resolved-tree wiring / schema / 렌더)을 **실제 Builder에서** 1회 exercise 합니다. 브라우저 도구는 실행 환경의 기본 도구(Codex `iab`, Antigravity/Claude `chrome-devtools-mcp`)를 우선 쓰고, 사용자 로그인·Chrome 상태가 필요하면 실행 중인 Chrome에 연결하며, 둘 다 없으면 Playwright를 사용합니다 ([evaluate](.agents/skills/evaluate/SKILL.md)). 문서·테스트만 바뀌면 브라우저 검증은 생략합니다.
- 완료 보고에는 **무엇을 실제로 exercise 했는지** 적고(test 개수만 나열 금지), 테스트 실패는 내 변경 탓으로 돌리기 전에 HEAD(다단계 ADR은 시작 전 커밋)에서도 실패하는지 대조합니다.
- Implemented 승격 시 ADR 본문 `### Live Exercise` 절(또는 `docs/adr/evidence/NNN-*live*.md` · `pnpm run agent:run` ledger의 `live-exercise pass`)이 필수입니다.
- 완료 전 기본 게이트는 `pnpm run codex:preflight`입니다(포맷은 검사만 수행). 동시 변경이 있으면 `pnpm run agent:work -- verify --files …`로 이번 작업의 파일을 지정합니다. 이미 같은 변경·동작에서 통과한 검증 결과는 재사용하고 새 근거 없이 반복하지 않습니다.

## 전제·관점 의문 · 파일 삭제/이동

- **원본 파일 삭제는 명시적 승인 필요**: 「ok」·「진행해」 같은 일반 동의는 삭제 승인이 아닙니다. 삭제 전 「원본 파일 `X` 를 삭제해도 되나요?」로 따로 묻습니다. 이동/리네임은 새 경로 생성 → 검증 → (승인 후) 원본 삭제 3단계로 나눕니다.
- **전제·관점 의문 처리 (결정 지점 한정)**: 사용자에게 확인 질문을 여는 것은 (1) ADR fork / 분리 / 통합, (2) ADR 간 의존 방향 반전, (3) SSOT 경계 재판정(D1/D2/D3 소속 변경), (4) 승인된 scope 자체의 변경에서만입니다. 상세: `.claude/rules/premise-decision-points.md`.

## Git · CHANGELOG · 보호 파일 · 참조

- **Git**: branch 분기 · web PR은 사용자가 명시적으로 요청했을 때만 사용합니다. 기본 흐름은 명시한 파일·hunk만 stage하고 `type: summary`로 커밋한 뒤 `git push origin main`으로 진행합니다 (`.agents/rules/git-workflow.md`).
- **CHANGELOG**: `docs/CHANGELOG.md`는 사용자-가시 변경의 SSOT입니다. 트리거(ADR Implemented 승격 · 사용자-가시 버그 수정 · 신규 컴포넌트/prop/public API · 3+ 파일 아키텍처 변경 · Breaking · 성능 회귀 수정 · Phase 다단계 완결) 시 같은 커밋 또는 바로 다음 커밋에 반영합니다. 면제: typo · 주석 · 내부 리팩터 · 테스트만 · hook 튜닝. 첫 커밋 전 최근 엔트리 날짜가 14일 또는 100 커밋 초과면 catch-up 블록부터 작성합니다 (`.agents/rules/changelog.md`).
- **보호 파일·생성물**: `.env*`, credentials, 라이선스 개인키·토큰(`apps/builder/public/license`, `apps/builder/scripts/.auth-session*.json`)은 승인 없이 수정하지 않습니다. `dist/`와 생성물은 직접 편집하지 않고 생성 명령을 사용합니다.
- **자동 품질 게이트 (Hooks)**: 보호 파일·Git 가드·자동 포맷·Stop 검사는 `.claude/settings.json` (Claude Code), `.codex/hooks.json` (Codex CLI), `.agents/hooks.json` (Antigravity)로 각 하니스에 연결합니다. 검증: `pnpm run codex:agent-catalog` · `pnpm run hooks:selftest` · `pnpm run agent:run`.

| 용도             | 경로                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------- |
| 코드 패턴/규칙   | `.agents/skills/composition-patterns/SKILL.md`                                              |
| ADR 현황 · 규칙  | [docs/adr/README.md](docs/adr/README.md) · `.claude/rules/adr-writing.md`                   |
| 측정·검증 무결성 | `.claude/rules/measurement-validity.md`                                                     |
| 디자인 캔버스    | [docs/design/](docs/design/) — 새 캔버스는 `docs/design/<주제>/` 에만 (루트 `design/` 금지) |
