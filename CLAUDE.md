# composition - Claude Code Context

composition는 **노코드 웹 빌더** 애플리케이션입니다 (pnpm monorepo).

> 코드 작업 전 `.claude/skills/composition-patterns/SKILL.md` 를 읽는다 — 규칙 인덱스가 거기 있다. 도메인 규칙 (`.claude/rules/`) 은 frontmatter `paths` 에 맞는 파일을 읽을 때 자동 로드된다 — frontmatter 없는 4개 (ssot-hierarchy · git-workflow · review-loop-closure · premise-decision-points) 만 상시 로드.

## 명령 · 환경

```bash
pnpm install                                        # postinstall: prepare:specs (아이콘 + 팔레트·CSS) + prepare:upload — CanvasKit wasm 은 빌드 산출물 (ADR-244)
pnpm wasm:build:engine                              # Rust 엔진 → wasm (gitignored, Rust+wasm-pack 필요 — fresh clone·엔진 변경 후 필수)
pnpm dev                                            # builder dev 서버 (5173) · 포트 충돌 시 pnpm dev:kill · 병렬 worktree: pnpm -F @composition/builder exec vite --port 5174 + 하니스 BUILDER_URL=http://localhost:5174 (업로드 live 는 5173 만)
pnpm type-check                                     # Stop hook 이 같은 명령 실행
pnpm -F @composition/builder exec vitest run <path> # 단일 테스트 (실패 count 는 per-package 만 정확 — turbo 합산 금지)
pnpm -F @composition/builder test:parity            # browser vitest (parity project) · 시각 비교는 vitest.adr248-g3.browser.config.ts (G3 하니스)
pnpm codex:preflight                                # guard · format · typecheck · registration · css-boundary · chart-contract · agent-catalog · skills gate · rule-size
pnpm docs:stale-symbols [--all]                     # 규칙·skill·agent 문서가 소스에 없는 심볼을 인용하면 exit 1 — 삭제·개명 커밋 뒤 실행
pnpm gate:g3-ratchet                                # G3 하니스 + 실패 기준선 (tests/adr248-g3/failures.baseline.json) 대조 — 새 실패만 exit 1 · 통과로 바뀐 것은 --update
pnpm gate:perf-ratchet                              # 결정적 카운트 ratchet (ADR-246) — 성능 작업 때 수동 · push 때 같이: PERF_RATCHET=1 git push
pnpm perf:baseline -- --lane leak|frame             # 누수·프레임 기준선 (Playwright+CDP) — 옵션 · production 측정은 docs/explanation/research/BUILDER_PERF_BASELINE_2026-09.md
```

env: `apps/builder/.env.example` → `.env` (필수 키 없음 — 인증은 로컬 라이선스: 발급기 공개키 소스 내장 · 토큰은 `apps/builder/public/license`).

**구조**: `apps/builder` (Skia 빌더) · `apps/publish` (런타임) · `packages/shared` (catalog·공용) · `packages/rendering` (CSS 생성기·Skia primitive·아이콘) · `packages/sample-data` (seed 결정성 샘플 행, 의존 0 — ADR-220) · `packages/upload-engine` (`@composition/upload` TUS 엔진, lazy 전용 — ADR-201) · `packages/engine` (Rust 레이아웃) · `packages/config`

**핵심 진입점**: `apps/builder/src/main.tsx` · `apps/builder/src/builder/workspace/canvas/skia/` (Skia 렌더) · `apps/builder/src/builder/catalogRuntime/workspace.ts` (편집 runtime — `controller.ts` · `compositionRoot.ts` 는 재수출, 구현은 `packages/shared/src/catalog/runtime/`) · `packages/shared/src/catalog/{transactions,commands}/` (문서 변경 명령) · `apps/builder/src/builder/workspace/canvas/catalog/CatalogCanvas.tsx` · `packages/shared/src/catalog/generated/componentRulesTable.ts` (D3 SSOT — ADR-912 로 freeze, **직접 편집** 정본) · `apps/publish/src/main.tsx`

**테스트 배치**: unit 은 모듈 옆 `*.test.ts` / `__tests__/` (`unit` project) · 엔진 parity 는 `apps/builder/tests/parity/` (browser) · 시각 비교는 `apps/builder/tests/adr248-g3/`.

## SSOT 체인 — 3-Domain 분할

**D1 DOM/접근성** (설치된 `react-aria-components` 절대 권위) / **D2 Props/API** (S2 `@react-spectrum/s2` 1.8.2 고정 → design-data → v3 → composition 확장 — 타입만) / **D3 시각 스타일** (catalog `COMPONENT_RULES_TABLE` + theme/tokens). Builder(Skia) 와 Preview/Publish(DOM+CSS) 는 D3 의 **대등 symmetric consumer** — 대칭 = 시각 결과의 동일성. 정본: [.claude/rules/ssot-hierarchy.md](.claude/rules/ssot-hierarchy.md) (상시 로드).

## 성능 기준

Canvas/Skia: native refresh target, 60Hz floor (p95) · 초기 로드 < 3초 · 초기 번들 (gzip) 에 절대 상한은 없다 (사용자 결정 2026-12-04 — Builder · Preview 모두, 배포 단계는 크기를 기록만 한다. 번들로 판정할 것은 퍼블리시 결과물이다). `60fps` 는 호환성 최소선이지 목표 상한이 아니다 — 판정은 frame time p50/p95/p99 우선, FPS 는 파생 지표.

## 공용 작업 상태

- Codex 와 Claude 는 `.agent/task-state.json` (로컬 전용, 커밋 금지) 을 같은 작업 상태로 쓴다. 작업 시작 · 단계 전환 · 검증 완료 · 차단 때 갱신한다. `goal` · `guard` · `stop` 은 사용자 승인 없이 바꾸지 않는다.
- `next` 는 현재 작업의 체크리스트 — 끝난 항목은 `[x]`, 새로 찾은 일은 추가. 작업이 끝나면 그 키는 `.agent/archives/task-state-YYYY-MM.json` 으로 옮긴다. hook 렌더러가 읽는 키는 `goal` · `phase` · `next` · `guard` · `stop` · `tip` · `updatedAt` 뿐이다.

## 작업 워크플로

- **설계·수정 제안 전**: 그 영역의 기존 ADR (`docs/adr`) 결정부터 확인한다 — 「제거 대상」 · 「정본」 이라 부르기 전에. 겹치면 새 결정을 따른다. S2 정렬은 색이 아니라 S2 컴포넌트 동작까지 가져온다 (예: Toast → ToastRegion). 목업은 실제 컴포넌트 구조를 읽은 뒤 그린다
- **새 컴포넌트 · S2 기능 적용**: `/component-design` — RAC DOM · 동작은 `/react-aria`, S2 prop 표면은 `/react-spectrum` (설치본이 정본)
- **버그 수정**: `/fix` → `/cross-check` — root cause 확정 후 수정, 되돌리면 실패하는 회귀 테스트를 같이 둔다. 도메인 병인은 `.claude/rules/` 의 실측 "Why" 기록이 정본
- **렌더링 버그**: CSS/Skia 두 타겟의 catalog 정의·origin template·CSS/DOM·Skia·editor 경로를 함께 확인하고 `/cross-check` 로 검증 — 전문 `.claude/rules/canvas-rendering.md` §0
- **구현**: TDD (RED-GREEN-REFACTOR) — 메인 세션이 직접 (구현·테스트 위임은 컨텍스트만 잃는다). 단순 작업 (한 줄 수정 · 설정 변경) 은 절차 생략 가능
- **ADR**: 생성은 사용자가 `/create-adr` 직접 입력 (create-adr / execute-adr 는 모델 자동 호출 비활성). 다단계 계획은 ADR design breakdown (`docs/adr/design/*-breakdown.md`) 이 정본 — 별도 계획 문서 계층 신설 금지
- **완료 직전**: §완료 기준 + `/review` (정적) · 사용자-가시 변경은 `/evaluate` (실제 브라우저). **커밋 직전**: `/verify` (docs · tests 만이면 생략)
- **이슈 처리**: CRITICAL/HIGH 즉시 수정, MEDIUM 이하는 재현 여부로 가른다. 판독 루프는 phase 당 판독 1 + 수리 검증 1 — 정본 `.claude/rules/review-loop-closure.md` (상시 로드)
- **`/simplify` · 리뷰의 정리 항목** (중복 · 죽은 코드 · 단순화): 이득이 작아도 적용한다 — 사용자가 빼라고 할 때만 skip
- **대규모 작업**: phase 단위로 나누고 각 phase 끝에 commit 가능 상태를 유지한다 (단일 거대 출력 금지). 독립 작업 2+ 개는 Agent 병렬 호출, 대규모 리팩토링은 `isolation: "worktree"` (`.worktreeinclude` 의 gitignore 파일이 복사된다). 서브에이전트 보고는 근거 (파일:라인 · 실행 출력) 를 직접 확인한 뒤 받는다
- **마크다운 표 편집**: 다중 Edit 대신 표 블록 전체를 Write 로 교체한다. 정렬은 Prettier hook 에 맡긴다 — 손으로 포맷터를 돌릴 때는 바꾼 파일 경로만 넘긴다
- `/loop`: 렌더링 파리티 반복 검증에 적합 · 프롬프트 없이 실행하면 `.claude/loop.md` (task-state `next` 이어가기)

### 완료 기준 — test/type-check PASS 단독으로 ADR·task 종결 금지

unit-test / type-check / codex:preflight 는 코드의 자기 정합만 본다. ADR Implemented 승격 · task 「완료」 선언 전:

- 사용자-가시 동작 (registration / resolved-tree wiring / schema / 렌더) 을 **실제 builder 에서** 1회 exercise 한다 — 브라우저 도구 기본은 chrome-devtools-mcp, 사용자 Chrome 의 상태가 필요할 때만 Claude in Chrome, 둘 다 없으면 Playwright (`.claude/skills/evaluate/SKILL.md` §브라우저 도구). live 확인 없이 「수정 완료」 로 보고하지 않는다.
- 완료 보고에 **무엇을 실제로 exercise 했는지** 적는다 (test 개수만 나열 금지). 재확인 범위 = 바뀐 범위.
- 테스트 실패는 내 변경 탓으로 돌리기 전에 HEAD (다단계 ADR 은 시작 전 커밋) 에서도 실패하는지 대조한다.
- Implemented 승격 시 ADR 본문 `### Live Exercise` 절 (또는 `docs/adr/evidence/NNN-*live*.md` · run ledger `live-exercise pass`) 필수 — `adr-status-sync-check.sh` 가 막는다. 실행 근거는 `pnpm agent:run` ledger (`.agent/runs/`).
- Why: ADR-144 (2026-05-22) — test PASS + type-check 0 으로 승격 → live 에서 registration "changed nothing" → 34 commit revert.

## 상태 변경 파이프라인

`명령 → workspace.execute → 검증·commit → Canvas·DOM consumer → 저장 대기열 → History → 구독자 → Autosave (microtask) → Preview delta` — 순서 필수 보존 (ADR-248). 요소 순서는 `NodeEntry.children` · `PageEntry.children` 이 SSOT, 문서 노드에 `order_num` 없음. 상세: `.claude/rules/state-management.md`

## CHANGELOG 관리

`docs/CHANGELOG.md` 는 사용자-가시 변경의 SSOT — 같은 커밋 또는 바로 다음 커밋에 반영. 트리거: ADR Implemented 승격 · 사용자-가시 버그 수정 · 신규 컴포넌트·prop·public API · 3+ 파일 아키텍처 변경·Breaking·성능 회귀 수정 · Phase 다단계 작업 완결. 면제: typo · 주석 · 내부 리팩터 · 테스트만 · hook 튜닝. 첫 커밋 전 최근 엔트리 날짜를 보고 14일 또는 100 커밋 초과면 catch-up 블록부터. 포맷·절차: `.claude/rules/changelog.md`

## 자동 품질 게이트 (Hooks)

정의: `.claude/settings.json` `hooks` + `.claude/hooks/*.sh`. **막는 hook** — Stop: `.ts/.tsx` 변경 시 `pnpm type-check` 실패 · ADR Implemented 승격 시 README/CHANGELOG 갱신과 `### Live Exercise` 절 부재 (미커밋 승격만 본다). PreToolUse: 보호 파일 편집 (`protect-files.sh`) · branch 분기 / PR 생성 (`protect-branch-pr.sh`) · 커밋 메시지 금지 어휘 (`protect-commit-vocabulary.sh`). **확인을 묻는 hook** — 사용자 요청 없는 새 ADR 파일 (`derived-adr-block.sh`) · `git add -A` 류 (`protect-git-add-all.sh`). 검증 도구: `pnpm codex:agent-catalog` · `pnpm hooks:selftest` · `pnpm agent:run`.

## 참조

| 용도             | 경로                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------- |
| 코드 패턴/규칙   | [SKILL.md](.claude/skills/composition-patterns/SKILL.md)                                                            |
| ADR 현황 · 규칙  | [docs/adr/README.md](docs/adr/README.md) · [adr-writing.md](.claude/rules/adr-writing.md) (`docs/adr/**` 자동 로드) |
| 측정·검증 무결성 | [.claude/rules/measurement-validity.md](.claude/rules/measurement-validity.md)                                      |
| Agent            | [.claude/agents/](.claude/agents/) — reviewer, debugger, security (얇은 persona, 절차는 skills)                     |
| 디자인 캔버스    | [docs/design/](docs/design/) — 새 캔버스는 `docs/design/<주제>/` 에만 (루트 `design/` 금지)                         |

## 마이그레이션/리네임/삭제

- **원본 파일 삭제는 명시적 승인 필요**: 「ok」 · 「진행해」 같은 일반 동의는 삭제 승인이 아니다. 삭제 전 「원본 파일 `X` 를 삭제해도 되나요?」 로 따로 묻는다
- 이동/리네임은 새 경로 생성 → 검증 → (승인 후) 원본 삭제의 3단계로 나눈다. 원본은 사용자가 검증 완료를 말할 때까지 유지

## Git

web PR · branch 분기는 사용자가 명시적으로 요청했을 때만 — default 는 `git commit` → `git push origin main`. 정본 `.claude/rules/git-workflow.md` (상시 로드).

---

**마지막 지침**: 변경 뒤에는 **`/verify`** 로 닫는다. 불확실성은 아래 결정 지점에 해당할 때만 질문하고, 그 외는 코드·문서 실측으로 해소한 뒤 자율 진행 + 사후 보고한다. 파괴적 작업 (데이터·파일 삭제 · force-push · 저장소 밖 변경) 앞에서는 멈추고 확인한다.

**응답·문서 어휘 규칙**: 정본은 `~/.claude/CLAUDE.md` (글로벌 — 선택 순서 + 금지/대체 표). 커밋 메시지는 `.claude/hooks/protect-commit-vocabulary.sh` 가 검사한다.

**전제·관점 의문 처리 — 결정 지점 한정**: AskUserQuestion 은 (1) ADR fork / 분리 / 통합 · (2) ADR 간 의존 방향 반전 · (3) SSOT 경계 재판정 (D1/D2/D3 소속 변경) · (4) 사용자가 승인한 scope 자체의 변경 에서만. 호출 규약 · 종결 계약 · 재개 조건: `.claude/rules/premise-decision-points.md` (상시 로드).
