# ADR Review Logs — Layer 0 Observation Store

> This directory stores structured review results for ADRs in `docs/adr/`. Written by the `review-adr` skill at its record step (Layer 0) — 설계 리뷰 · phase 구현 판독 · 수리 검증 모두 같은 파일의 다음 round; consumed by future Layer 1 pattern-extraction agents.
>
> **Schema SSOT**: this file. Design rationale: [docs/reference/schemas/ADR_REVIEW_LAYER0.md](../../reference/schemas/ADR_REVIEW_LAYER0.md).
> **Writer**: `.claude/scripts/adr-review/writer.mjs` | **Validator**: `.claude/scripts/adr-review/validate.mjs`

## File Naming

- `NNN.md` — 3-digit zero-padded ADR number (e.g., `076.md`)
- `NNN.{timestamp}.md` — malformed-frontmatter recovery (preserved for manual repair)
- `README.md` — this file (schema SSOT, excluded from aggregation)

## Frontmatter Schema

```yaml
---
adr: 076 # (required) integer, ADR number
title: "ADR 제목" # (required) string
reviews: # (required) array, accumulates per round
  - round: 1 # (required) integer, auto-increment by writer
    ts: 2026-04-16T14:30:00Z # (required) ISO 8601 UTC
    reviewer: codex # (optional) claude|codex|human|claude+codex, default "claude"
    source: live # (optional) live|backfill-YYYY-MM-DD, default "live"
    kind: phase # (required from 2026-12-15) design|phase|verify — 설계 리뷰 · phase 구현 판독 · 수리 검증
    phase: "3" # (required when kind: phase) 읽은 phase. verify 는 phase 의 수리 검증이면 적고, 설계의 것이면 생략
    scope: "abc1234..def5678" # (optional) 읽은 커밋 범위 등 자유 글
    issues: # (required) array, 0 allowed
      - id: c1 # (optional) round-local, severity prefix + index
        severity: CRITICAL # (required) CRITICAL|HIGH|MEDIUM|LOW
        category: generator-extension-gap # (required) from taxonomy
        summary: "..." # (required) 한 줄 요약
        evidence: "path/to/file.ts:L12" # (optional) grep-able code path
        root_cause: "..." # (optional) why
        outcome: fixed # (optional) fixed|deferred|rejected|pending, default "pending"
        addressed_in: "commit sha or ADR-NNN" # (optional) resolution reference
    hate: # (optional, 2026-08-28) review-adr 가정 반증 (옛 3-H) — root 1 + first nail
      assumption: "..." # load-bearing 가정
      root: "..." # 반론 1개
      axis: "..." # 공격 축
      first_nail: "..." # 가장 싼 반증 검사
      verdict: "G0 커버 | issue:m1"
    prism: # (optional) 다관점 (옛 3-P) — HIGH ≥1 또는 phase ≥3 인 ADR 만
      lenses:
        - { lens: "cost", verdict: "unclear", reason: "..." } # verdict: pass|fail|unclear
      convergence: "일치 | 다른 이유로 일치 | 불일치"
      question: "해결 질문 1 | 없음"
---
```

## Taxonomy (13 fixed)

| 키                            | 설명                                                                                                                                      |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `evidence-missing`            | 코드 경로/파일/함수 grep 근거 부재                                                                                                        |
| `generator-extension-gap`     | catalog rule → `generate-css` 미지원 → 수동 CSS debt (옛 이름 Spec Generator — specs 패키지는 ADR-248 에서 삭제, 키는 기록 호환으로 유지) |
| `migration-cost-unquantified` | BC 영향 범위/비율 미수식화                                                                                                                |
| `phase-split-late`            | HIGH 누적 후 Phase 분리 후행                                                                                                              |
| `ssot-violation`              | D1/D2/D3 경계 침범                                                                                                                        |
| `alternative-strawman`        | 대안 기각 사유 부실, 이관 비용 없음                                                                                                       |
| `risk-4axis-incomplete`       | 4축 평가 일부 축 누락/편중                                                                                                                |
| `adr-structure-violation`     | 스캐폴딩/Status 전이/README 동기화 위반                                                                                                   |
| `correctness`                 | phase 구현 판독 — 구현이 ADR Decision · Gate · breakdown 완료 기준과 어긋남 (2026-10-08 추가, ADR-256 round 4 · 5 의 7건이 선례)          |
| `design-gap`                  | 설계 리뷰 — 설계대로 구현하면 틀린 동작. 빠진 경로 · 분기, 서로 충돌하는 계약 (2026-12-14 추가)                                           |
| `gate-ineffective`            | Gate 가 집행 경로에 없거나 · 조건끼리 동시에 만족할 수 없거나 · 지목한 검사가 그 실패를 못 잡음 (2026-12-14 추가)                         |
| `doc-drift`                   | 인용 줄 · 번호 · 수치 · breakdown 문구가 현재 코드 · 본문과 어긋남 — 동작 영향 없음 (2026-12-14 추가)                                     |
| `other`                       | 위 12개에 매칭 안 됨 — `Pending Categories` 섹션에서 주기 검토                                                                            |

**변경 정책**: taxonomy 변경은 이 README 갱신 + `writer.mjs` 의 `VALID_CATEGORY` (`validate.mjs` 는 그 상수를 import 한다) + `.claude/skills/review-adr/references/persistence.md` 의 키 목록 줄 3곳 동시. 운영 중 신규 패턴은 `other` 로 저장하고 아래 섹션에 축적. `reviewer` · `kind` 값 목록도 `writer.mjs` 가 정본이다.

**2026-12-14 추가 3개의 근거**: 2026-11-01 이후 `other` 93건 (전체 이슈의 23%) 을 읽어 나눈 것 — 설계 결함 약 55 · Gate 실효성 약 10 · 문서 어긋남 약 9. 그 전 기록의 `other` 는 다시 분류하지 않았다.

## Severity (4 levels)

- `CRITICAL` — blocking; ADR cannot proceed as written
- `HIGH` — significant risk requiring mitigation
- `MEDIUM` — should address before implementation
- `LOW` — nice-to-have, optional polish

## Outcome States

- `fixed` — resolved in code or ADR revision (`addressed_in` recommended)
- `deferred` — acknowledged, scheduled for future ADR
- `rejected` — reviewed and intentionally not addressed (rationale in body)
- `pending` — not yet addressed (default)

## Pending Categories

Issues saved with `category: other` + 원문 분류을 본문에 기록합니다. 동일 패턴 ≥3 건 축적되면 신규 카테고리 승인 요청.

| 원문 분류                          | 건수 | 출처        | 설명                                                                     |
| ---------------------------------- | :--: | ----------- | ------------------------------------------------------------------------ |
| 계승 누락 (regression-inheritance) |  1   | 182 round 1 | 대체 대상 코드의 부수 가드(선행 ADR 산물)가 신규 경로 계승 목록에서 빠짐 |
| 미정의 토큰 (dead-declaration)     |  1   | 182 round 1 | 삭제/이관 대상 CSS 가 정의 0건 토큰 사용 — 복사 시 결함 이관             |

키가 된 것 (2026-12-14): 「설계 미명세」 → `design-gap` · 「게이트 조건 부족 / 실효성」 → `gate-ineffective`.

## Scripts

```bash
# Write a round (stdin JSON — `issues` + `kind`):
cat payload.json | node .claude/scripts/adr-review/writer.mjs

# Update outcomes of earlier rounds (frontmatter only, no new round):
echo '{"adr":335,"resolve":[{"round":3,"id":"h1","outcome":"fixed","addressed_in":"abc1234"}]}' \
  | node .claude/scripts/adr-review/writer.mjs

# Validate all reviews + writer tests (part of `pnpm run codex:preflight`):
pnpm run codex:adr-reviews
node .claude/scripts/adr-review/validate.mjs --verbose   # 파일마다 PASS 줄
```

`resolve` 는 `issues` 와 한 payload 에 같이 넣을 수 있다 (수리 검증 round 를 쓰면서 앞 round 의 이슈를 닫는다). 대상 round · id 가 하나라도 없으면 아무것도 쓰지 않는다.

## Round cap

writer 는 같은 범위 (설계 또는 phase N) 에 같은 `kind` 의 round 가 이미 있으면 저장하고 `⚠` 한 줄을 낸다 — 상한은 범위마다 판독 1회 + 수리 검증 1회 ([review-loop-closure.md](../../../.claude/rules/review-loop-closure.md) §1). `kind` 가 없는 옛 round 는 세지 않는다.

## Related

- Design spec: [ADR_REVIEW_LAYER0.md](../../reference/schemas/ADR_REVIEW_LAYER0.md)
- Checklist seed: `.claude/rules/adr-writing.md` (§반복 패턴 선차단)
- Skill: `.claude/skills/review-adr/SKILL.md` (결과와 기록 절)
