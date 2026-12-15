# Codex 운영

기본 실행 계약은 루트 `AGENTS.md`, 설정 설명은 `.codex/README.md`입니다.
프로젝트 도메인 지식은 `.agents/skills`와 `.agents/rules`에서 필요한 부분만 읽습니다.
`.claude/`가 공용 정본이며, Codex 전용 파일은 이 문서와
`.agents/rules/goal-lifecycle.md` 등 실파일입니다.

## 명령

| 목적                         | 명령                                                          |
| ---------------------------- | ------------------------------------------------------------- |
| 세션 상태·변경 확인          | `pnpm run codex:session-start`                                |
| 인수인계 snapshot            | `pnpm run codex:snapshot`                                     |
| 보호 파일 검사               | `pnpm run codex:guard`                                        |
| 지정 파일 포맷               | `pnpm run codex:format -- <파일들>`                           |
| 지정 파일 포맷 검사          | `pnpm run codex:format:check -- <파일들>`                     |
| TS 검사                      | `pnpm run codex:typecheck`                                    |
| 등록·정본 미러 검사          | `pnpm run codex:registration`, `pnpm run codex:agent-catalog` |
| 스킬 형식·링크 검사          | `pnpm run codex:skills:validate`                              |
| 스킬 검증기·수동 라우터 회귀 | `pnpm run codex:skills:test`                                  |
| 하니스·포맷·evidence 회귀    | `pnpm run codex:workflow:test`                                |
| 수동 요청 라우팅 확인        | `pnpm run codex:route -- "<요청>"`                            |
| 로컬 hook self-test          | `pnpm run codex:hooks:selftest`                               |
| 전체 기본 검증               | `pnpm run codex:preflight`                                    |
| 작업 범위별 검증·evidence    | `pnpm run agent:work -- verify`                               |
| Evidence 조회                | `pnpm run agent:dashboard`                                    |
| 변경 기록 조각 읽기·검사     | `pnpm docs:changelog`, `pnpm docs:changelog --check`          |

변경 기록은 `docs/changelog/YYYY-MM-DD-<slug>.md` (항목당 파일 하나), ADR 상태 메모는 `docs/adr/log/YYYY-MM-DD-<ADR번호>-<slug>.md` (메모당 파일 하나) 에 씁니다. `docs/CHANGELOG.md` 와 `docs/adr/README.md` 맨 위의 메모는 2026-12-15 까지의 보관본입니다 — 병렬 세션의 rebase 가 같은 줄에서 충돌하지 않게 파일을 나눴습니다. 조각 형식 검사는 `codex:preflight` 에 들어 있습니다.

`codex:preflight`는 dirty 파일의 포맷을 검사하며 파일을 수정하지 않습니다. 게이트마다 한 줄만 내고
출력은 `.agent/logs/preflight/<게이트>.log`에 둡니다. 실패한 게이트는 끝 30줄과 로그 경로를 내며 뒤 게이트도 끝까지 실행합니다.
명시적 포맷과 자동 hook은 `.prettierignore`를 공유하며 typed 원본 라이브러리와 생성 CSS를
제외합니다. 원본은 변경 노드의 기존 표기를 유지하고 CSS는 생성 명령으로 갱신합니다.
다른 작업자의 변경이 있으면 자신의 파일만 `codex:format -- <파일들>`로 처리하고, guard 및 변경에 해당하는
typecheck·registration·catalog·engine(cargo test) 검사만 실행합니다.
파일 범위를 지정한 `agent:work -- verify --files …`는 workspace의 검사 명령을 읽습니다.
변경된 테스트는 해당 패키지에서 직접 실행합니다. Builder 패널 CSS는 해당 화면에서 확인하고,
catalog·공용 렌더링 경로는 Canvas·Preview 비교도 실행합니다. 엔진 소스와 Cargo manifest·lock 변경은 Cargo와 WASM parity 대상입니다.
명령 상세는 `pnpm run codex:harness -- help`를 참조합니다.

ADR의 여러 Phase를 진행하거나 인수인계 근거가 필요하면
`pnpm run agent:run -- start --understood-as "<범위>"`로 run을 열고,
실측을 `pnpm run agent:run -- evidence live-exercise pass --detail "<시나리오·결과>" --artifact artifacts/<증거 파일>`
형식으로 기록합니다. `evidence`는 기록한 run id를 한 줄로 내고, run이 없으면 직접 호출은 exit 2로 끝납니다 —
다른 작업의 run이 열려 있으면 `close` 뒤 새로 시작합니다 (세션 시작 때 하루 넘게 열린 run을 알립니다).
증거 파일은 run 폴더 `artifacts/` 안에 두고, 같은 파일은 pass 한 번에만 씁니다
(Claude 세션은 그 파일을 Read 한 기록까지 요구합니다 — Codex 는 해당 없음). `report`와 `close`는 기록된 근거를 사용합니다.
단순 편집에 별도 run을 만들 필요는 없습니다.
쌓인 run 폴더는 `pnpm run agent:run -- prune`으로 대상을 보고 `--apply`로 지웁니다 (30일 넘은 폴더와
옛 형식 폴더의 빌드 산출물 — 삭제 실행은 사용자가 합니다).

현재 인수인계는 `.agent/task-state.json` (`guard`·`stop`·열린 `next`만),
작업별 결과와 검증은 `.agent/runs/`에 둡니다. `.agent/archives/`는 지난 인수인계 보관입니다. 종료된 오래된 기록은 정리하되 미해결 항목과
문서가 직접 참조하는 검증 근거는 보존합니다. 날짜만으로 작업 완료를 판정하지 않습니다.

`cross-check`·`live-exercise`는 최신 결과가 PASS이고 기록 당시 HEAD·파일 목록·내용이
현재 검증 범위와 일치할 때만 재사용합니다. snapshot 없는 옛 PASS와 이후 FAIL은 재검증합니다.
`agent:work -- verify --files a,b`로 범위를 정했다면 evidence 기록에도 `--files a,b`를
전달합니다. 범위 생략 시 run 시작 이후 커밋과 현재 dirty/untracked 파일을 사용합니다.
상태 기록은 검증 직후 남기며, 후속 코드 변경 뒤에는 해당 흐름을 다시 검증합니다.

catalog palette/CSS 생성 입력 변경 후에는 `pnpm run build:specs`가 필요한지 확인합니다.
hook 등록과 새 세션의 trust 확인 방법은 `.codex/README.md` (Codex)와 `.agents/hooks.json` (Antigravity 어댑터)에 있습니다.

## 공용 스킬 검증

스킬 지침 변경 시 `pnpm run codex:skills:validate`와
`pnpm run codex:agent-catalog`를 실행합니다. 검증기·수동 라우터를 변경하면
`pnpm run codex:skills:test`로 실제 요청 입력과 정상·오류 fixture도 확인합니다.
`codex:preflight`의 `codex:skills:gate`와 `agent:work -- verify`가 이 검사를 변경 경로에
따라 선택합니다. Codex/agent 하니스·hook·포맷 정책 변경은 `codex:workflow:test`도 선택합니다.
특정 스킬만 검사하려면 `pnpm run codex:skills:validate -- .claude/skills/review`처럼
스킬 폴더 또는 `SKILL.md` 경로를 전달합니다.

로컬 검증기는 기존 `gray-matter`의 YAML 파서를 사용합니다. 필수 `name`·`description`,
이름과 폴더의 일치, 지원 필드 타입, 닫힌 코드펜스, `SKILL.md` 본문에 있는 일반
Markdown 링크·reference 정의의 로컬 대상 존재를 검사합니다. 웹 응답·anchor·하위
참조 문서의 재귀 검사·지침의 의미 정확성은 검사하지 않으므로, 경로 검사 통과를
실제 구현 행동이나 브라우저 검증 완료로 해석하지 않습니다.

### 스킬 지침의 블라인드 비교

버그 진단이나 ADR 판독처럼 지침 변경이 실제 결함 탐지에 영향을 줄 때 선택해서 실행합니다.
각 사례에는 독립적으로 읽을 수 있는 `task.*`, 실제 결함을 재현하는 `before.*`,
같은 조건의 수리본 `after.*`, 기대 결과와 재현 방법을 담은 `oracle.*` 파일을 하나씩 둡니다.
과제와 두 입력에서는 커밋 메시지·수리 주석·정답을 제거합니다. 공통 과제에 후보 지침이
추가한 행동을 요구하면 두 지침의 차이를 측정하기 어렵습니다.

체크인된 사례는 `scripts/codex/skill-cases/`에 있습니다.

| 사례                     | 종류                          | 원천                                                              |
| ------------------------ | ----------------------------- | ----------------------------------------------------------------- |
| `stop-resubmit`          | 상태 — 요청 소유권            | AI 패널 Stop 뒤 재전송 · `a68f415eb`                              |
| `list-revision-reuse`    | 상태 — 조회 결과와 표시 기억  | ADR-325 리뷰 round 3 h9 · `843b5146b`                             |
| `fielderror-style-patch` | 상태 전파 — 부모 → 자식 props | ADR-923 FieldError 후속 round 3 fe2m1 · `3ba137b1a`               |
| `cascader-sample-leaf`   | Builder ↔ Preview 판정 일치   | ADR-326 리뷰 round 2 h1 · `bea55a323` 시제품에서 표식을 뺀 결함본 |
| `gradient-paint-order`   | Canvas ↔ DOM 그리기 순서      | ADR-297 리뷰 round 4 h4 · `cfd814aba2`                            |
| `page-next-signal`       | 데이터 조회 — 쪽 나눔         | ADR-342 리뷰 round 3 h9 · `f3a789bc97`                            |
| `rollup-where-group`     | 데이터 — 집계 조건            | ADR-343 리뷰 round 3 h4 · `bf6ea02583`                            |

새 사례는 `docs/adr/reviews/*.md`의 구현 판독에서 HIGH로 잡혀 `fixed`가 된 이슈 가운데
수리 커밋이 특정되는 것에서 뽑습니다. `git show <수리 커밋>^:<파일>`이 결함본,
`git show <수리 커밋>:<파일>`이 수리본입니다. 발췌만으로 읽히고 oracle이 두 버전을
기계적으로 가르는 이슈만 고르며, 뒤 round에서야 잡힌 이슈를 우선합니다. 모든 지침이 맞히는
사례만으로는 동률만 나옵니다. oracle 머리 주석에 원천(ADR·round·커밋)과 줄인 범위를 적고,
`.codex/tests/skill-comparison.test.mjs`가 사례마다 네 파일과 oracle 실행을 확인합니다.

아래 예시는 HEAD의 지침과 작업 트리에서 수정한 지침을 Stop 직후 재전송 사례에 적용합니다.
다른 사례 폴더도 마지막 인자로 함께 전달할 수 있습니다 (전부: `scripts/codex/skill-cases/*/`).

```bash
old_skill=$(mktemp)
git show HEAD:.claude/skills/review-adr/SKILL.md > "$old_skill"
run_dir=$(pnpm --silent run codex:skills:compare prepare "$old_skill" \
  .claude/skills/review-adr/SKILL.md scripts/codex/skill-cases/stop-resubmit)
pnpm run codex:skills:compare run "$run_dir"
node "$run_dir/cases/stop-resubmit/oracle.mjs" > "$run_dir/evidence/stop-resubmit.log"
```

`prepare`는 입력과 호출 수를 고정합니다. `run`을 실행하면 로그인된 로컬 Claude CLI가
사례당 4회 호출됩니다. 같은 모델·effort를 지정한 새 세션마다 같은 과제와 해당 소스를 전달하며
도구는 끕니다. 중단 후에는 같은 run 경로로 재개합니다. 모델은 `prepare --model <모델>`로 지정합니다.
기본 조건은 모델 `sonnet`, effort `medium`(고정), 도구 없음, 빈 임시 폴더이고 지침 전문이
system prompt의 전부입니다. 실제 작업은 더 큰 모델·높은 effort에서 저장소와 도구를 쓰므로,
이 비교의 동률이나 우세를 실제 작업 조건의 결과로 옮겨 읽지 않습니다.

`private.json`은 정답 키입니다. 채점자는 `answers/`의 익명 응답을 읽고 그 응답이 제시한
조작과 예측을 `cases/`의 **두 버전 모두**에서 확인합니다. 예제 oracle은 알려진 결함의
기준선입니다. 응답이 다른 조작을 제시하면 그것도 재생한 뒤 근거를 `evidence/`에 남깁니다.
`grades.json`의 각 ID에 `before`·`after`를 `confirmed`(예측·판정이 해당 버전에서 확인됨),
`refuted`(재현 결과가 다름), `unverified` 중 하나로 적고 `evidence`에 run 상대 경로를 씁니다.
결함본의 이슈는 지정한 결함의 원인과 실패 동작이 맞아야 탐지로 셉니다.

`pnpm run codex:skills:compare report "$run_dir"`는 채점이 끝난 뒤 지침 이름을 공개하고
탐지·누락·수리본 오탐·보류를 `report.json`에 기록합니다. 수리본에서도 지적한 문제가
재현되면 대조군을 재검토합니다. CLI 사용 기록에서 모든 호출이 동일한 단일 모델로 확인돼야
우열을 판정합니다. 비교 가능한 표본에서 동률이면 기존 지침을 유지합니다.
도구가 없는 판독 조건에서 측정하므로 제품 수정 능력이나 실제 브라우저 검증은 별도로 확인합니다.

이 저장소는 Claude/Codex가 `.claude/skills` 정본을 공유합니다. 범용 skill-creator의
검증기가 거부하는 `user-invocable`·`argument-hint`도 공용 확장으로 보존합니다.
`user-invocable`·`disable-model-invocation`은 boolean,
`argument-hint`는 문자열과 기존 `[힌트]` 표기의
단일 문자열 배열을 허용합니다. `license`·`compatibility`는 문자열,
`allowed-tools`는 문자열 또는 비어 있지 않은 문자열 배열, `metadata`는 YAML
mapping으로 검사하며 알 수 없는 필드는 오류로 보고합니다. 공용 frontmatter를
범용 검증기 통과 목적으로 삭제하거나 전역·플러그인 검증기를 변경하지 않습니다.

`codex:route`는 수동 참고 힌트입니다. 자동 prompt hook에는 등록하지 않으며,
사용자 요청과 선택한 스킬의 실제 계약이 실행 범위를 결정합니다.
