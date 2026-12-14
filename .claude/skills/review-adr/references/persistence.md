## ADR 리뷰 기록

리뷰 결과를 작성한 후, 아래 JSON payload 를 stdin 으로 writer 에 전달하여 `docs/adr/reviews/NNN.md` 에 저장합니다. 이 기록은 전제 확정 종결 계약이 읽는 정본이므로 저장 성공을 확인합니다 — 실패하면 아래 §출력 처리대로 고쳐 다시 실행하고, 그래도 저장하지 못하면 리뷰 결과와 함께 실패를 보고합니다.

### 호출 방법

```bash
cat <<'EOF' | node .claude/scripts/adr-review/writer.mjs
{
  "adr": <ADR번호>,
  "title": "<ADR 제목>",
  "reviewer": "claude",
  "source": "live",
  "kind": "<design | phase | verify>",
  "phase": "<kind 가 phase 면 필수 — 읽은 phase. verify 는 phase 의 수리 검증일 때만>",
  "scope": "<읽은 커밋 범위 — 없으면 생략>",
  "issues": [
    {
      "severity": "CRITICAL | HIGH | MEDIUM | LOW",
      "category": "<아래 키 중 하나>",
      "summary": "<한 줄 요약>",
      "evidence": "<파일:line>",
      "root_cause": "<...>",
      "outcome": "<기록 시점 실제 상태: pending | fixed | deferred | rejected>",
      "addressed_in": "<fixed 일 때 commit sha 또는 round 참조 — 없으면 생략>"
    }
  ],
  "bodyMd": "<리뷰 결과 마크다운 본문>",
  "resolve": [
    { "round": <앞 round 번호>, "id": "<그 round 의 이슈 id>", "outcome": "fixed | deferred | rejected", "addressed_in": "<commit sha — 없으면 생략>" }
  ]
}
EOF
```

- `kind` 는 필수 — `design` (설계 리뷰) · `phase` (phase 구현 판독) · `verify` (수리 검증). 같은 범위 (설계 또는 phase N) 에 같은 `kind` 가 이미 있으면 writer 가 저장한 뒤 `⚠` 줄을 낸다 — 상한 (판독 1회 + 수리 검증 1회) 을 넘었다는 뜻이므로, 설계 · 범위가 바뀌어 다시 읽은 것이 아니면 사용자에게 보고한다 ([판독 루프 종결](../../../rules/review-loop-closure.md) §1).
- `resolve` 는 앞 round 이슈의 outcome 을 바꾼다 (선택 — 닫을 것이 없으면 뺀다). `issues` · `kind` 없이 `adr` + `resolve` 만 보내면 round 를 더하지 않고 outcome 만 갱신한다. 대상 round · id 가 하나라도 없으면 아무것도 쓰지 않는다.
- `category` 키 (정본은 README §Taxonomy — 바뀌면 이 줄도 같이): `evidence-missing` · `generator-extension-gap` · `migration-cost-unquantified` · `phase-split-late` · `ssot-violation` · `alternative-strawman` · `risk-4axis-incomplete` · `adr-structure-violation` · `correctness` (구현이 Decision · Gate 와 어긋남) · `design-gap` (설계대로 구현하면 틀린 동작 — 빠진 경로 · 분기 · 충돌하는 계약) · `gate-ineffective` (Gate 가 집행되지 않거나 실패를 못 잡음) · `doc-drift` (인용 · 번호 · 문구 어긋남, 동작 영향 없음) · `other`. 목록 밖 값은 writer 가 거부한다.
- `reviewer` 는 `claude` · `codex` · `human` · `claude+codex` 중 하나. 목록 밖 값은 writer 가 거부한다.
- `bodyMd` 에 `## Round N` 헤더를 넣지 않는다 — writer 가 종류 (`phase 3 판독` 등) 까지 붙인다.
- `issues` 가 빈 배열(`[]`)이어도 정상 — Layer 0 에 "이슈 없음 승인" 기록으로 저장.
- 선택 필드 `hate` / `prism` (README 스키마) 은 그 조사를 실제로 했을 때만 넣는다 — 형식을 채우려고 만들지 않는다.

### Outcome 종결 의무 (2026-07-11 — 종결 계약 연계, CRITICAL)

- `outcome` 은 **기록 시점의 실제 상태**를 반영한다 — 기본값 `pending` 을 기계적으로 넣지 않는다. 리뷰 중 이미 해소를 확인한 이슈는 `fixed` + `addressed_in` (commit/round 참조) 로 기록.
- **종합 판정이 "승인 가능" 인 round 는 `pending` 잔존 금지** — 각 이슈를 `fixed` / `deferred` / `rejected` 중 하나로 종결한다. 이전 round 의 `pending` 이슈도 해소 여부를 확인해 payload 의 `resolve` 로 닫는다 — 파일을 직접 고치지 않는다 (round 본문은 append-only 보존, frontmatter outcome 필드만 상태 갱신 대상).
- **Why**: execute-adr 의 Accepted 승격 판단과 전제 확정 종결 계약 (`.claude/rules/premise-decision-points.md`) 이 해당 설계를 다룬 최신 round 의 outcome 을 읽는다. `pending` 잔존 = 실질 승인 ADR 이 미확정으로 판정되어 착수 시점 재질문 루프 재발 (2026-07-11 진단: 912=7 / 913=10 pending 잔존 실측 — 본문 프로즈는 "승인 가능" 인데 frontmatter 는 미종결).

### 출력 처리

- **성공 (exit 0)**: `→ saved to docs/adr/reviews/NNN.md (round N)` (`resolve` 가 있으면 `→ resolved N issue(s) in …` 도) 를 리뷰 결과 끝에 추가. `⚠` 줄이 있으면 위 `kind` 항목대로 처리한다.
- **Malformed 복구 (exit 1)**: `→ saved (malformed recovery) to NNN.{ts}.md` — 이번 round 는 따로 보존됐지만 원본 `NNN.md` 의 frontmatter 가 깨져 있다. 종결 계약은 `NNN.md` 를 읽으므로 이 사실을 리뷰 결과에 적어 보고한다.
- **Fatal (exit 2)**: `writer: <error>` — 필수 필드 누락, `severity` · `category` · `outcome` · `reviewer` · `kind` 값 오류, `resolve` 대상 없음이면 payload 를 고쳐 다시 실행한다. IO 실패면 리뷰 결과와 함께 보고한다.

### 스키마 / taxonomy

- **Schema SSOT**: [docs/adr/reviews/README.md](../../../../docs/adr/reviews/README.md)
- **Design rationale**: [docs/reference/schemas/ADR_REVIEW_LAYER0.md](../../../../docs/reference/schemas/ADR_REVIEW_LAYER0.md)
- **Validator**: `pnpm run codex:adr-reviews` (writer 테스트 + 모든 기록 검증 — `codex:preflight` 에 포함)

---
