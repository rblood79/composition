---
description: ADR 문서 작성/편집 시 Risk-First Design Loop 가이드라인 적용
paths:
  - "docs/adr/**"
---

# ADR 작성 규칙 — Risk-First Design Loop

> **SSOT 체인 연계**: 새 ADR의 Context 섹션에 **3-domain 분할(D1 DOM/접근성 / D2 Props/API / D3 시각 스타일) 중 어느 것에 해당하는지** 명시 필수. 경계 교차 시 정당화 필요. 정본 원칙: [ssot-hierarchy.md](ssot-hierarchy.md). 공식 결정: [ADR-063](../../docs/adr/completed/063-ssot-chain-charter.md).

> **판독 루프 종결**: 판독 횟수의 상한과 시점 (ADR 은 phase 마다가 아니라 실행한 phase 묶음 끝) 은 [review-loop-closure.md](review-loop-closure.md) §1 이 정본이며, production 재현 없는 커버리지 지적은 LOW deferred 다.

## 왜 이 프로세스인가

ADR의 목적은 **미래의 개발자가 "왜 이렇게 결정했는가"를 이해하는 것**이다. 결론을 먼저 쓰고 위험을 나중에 붙이면 confirmation bias가 작동하여 위험이 과소 평가된다. 대안을 먼저 나열하고, 각각의 위험을 독립 평가한 뒤, 그 결과로 결정을 내려야 사후 합리화를 방지할 수 있다.

## 필수 순서

```
[금지]  Context → Decision → Consequences/Risks (결론 먼저, 위험 나중)
[필수]  Context → Alternatives → Risk per Alternative → Threshold Check → Decision → Gates
```

## 구현 상세는 design breakdown 으로

대화 맥락에 분석 데이터가 이미 있어도 ADR 본문에 직접 삽입 금지. 구현 상세(Phase, 파일 목록, 체크리스트, 코드 예시)는 반드시 `docs/adr/design/*-breakdown.md`에 분리.

## ADR Fork / 분리 결정 시 전제·관점 점검

> 어휘: `~/.claude/CLAUDE.md` §"응답·문서 어휘 규칙" 을 따른다.

> **배경**: 2026-04-26~28 ADR-111/112 사례 — 선행 ADR (ADR-903 P4) 의 전제를 자동 승계하여 응용 ADR (ADR-111 frame preset) 을 base ADR (ADR-112 component 추상) 의 선행 ADR 로 잘못 분류. 24+ commits / sub-phase α/β/γ/δ/θ 진행 후 codex 3차 review 에서야 reverse 정정. 본 절차는 동일 손실 재발 차단 contract.

### 적용 시점 — fork / 분리 결정의 모든 시점

- 기존 ADR 의 잔여 영역을 신규 ADR 로 분리할 때
- 선행 ADR 에 흡수 미가능한 영역을 신규 ADR 로 제안할 때
- ADR 한 개를 base / 응용 두 개로 split 할 때
- 두 ADR 의 의존 방향이 의심될 때 (사용자가 "이거 거꾸로 아닌가" 트리거 시)

### 사용자 explicit confirm 의무 (M2 — 2026-05-11 추가)

4 질문 통과 후 ADR 본문 작성 직전, **claude 가 AskUserQuestion 으로 사용자 명시 confirm 요청 의무**. ADR 본문에 4 질문 lock-in 만으로 confirm 자동 처리 금지 (ADR-127 우회 패턴: 본문 self-lock-in 으로 사용자 confirm 단계 skip). confirm 받은 적 없으면 fork 차단 — 현 ADR scope 안 흡수 (옵션 1) 또는 직후 phase 흡수 (옵션 2). 정본: [premise-decision-points.md](premise-decision-points.md).
사용자가 이번 요청으로 직접 지시한 분리는 그 요청을 confirm 으로 본다 — 이 의무는 모델이 제안하는 분리에 적용한다 (사용자 결정 2026-11-25, `create-adr` skill 과 같다).

**종결 계약 연계 (2026-07-11)**: 이미 사용자 confirm 기록이 있는 fork 결정 ([premise-decision-points.md](premise-decision-points.md) 의 전제 확정 종결 계약 성립) 은 재질문 금지. 기록이 confirm 의 지속 형태이며, 세션 경계로 소멸하지 않는다.

### 4 질문 통과 절차 (사용자 1회 confirm 필수)

새 ADR 분리를 결정하기 전에 다음 4개 질문의 답을 ADR 본문 또는 design breakdown §1에 기록한다.

1. **base / 응용 분류**: 두 ADR 중 하나가 추상 (component / format / SSOT) 이고 다른 하나가 응용 (frame / page / preset 같은 구체 적용) 인가? 그렇다면 base 가 응용의 prerequisite. 본 분류를 본문 §Context 또는 §Decision 에 1줄 명시.
2. **schema 직교성**: 두 ADR 의 schema 가 직교인가, 한쪽이 다른 쪽의 specialization 인가? specialization 쪽이 base 의 후속.
3. **선행 ADR 전제 reverse 검증**: 선행 ADR 의 의존 방향을 그대로 옮기는 것이 fork 후에도 valid 한가? grep + 사용자 1회 confirm. 선행 ADR 의 전제 자동 승계 금지.
4. **판독 라운드에 전제 검증을 미루지 말 것**: 판독은 실행한 phase 묶음 끝에 1회 + 수리 검증 1회뿐이다 ([review-loop-closure.md](review-loop-closure.md) §1). fork 시점에 위 1-3 질문을 통과한 뒤 판독에 들어간다.

### 새 ADR 분리와 승인 범위 안의 작업 분할

새 ADR을 분리·통합할 때는 4개 질문에 답하고 사용자 결정을 기록한 뒤 해당 설계의 sub-phase를 나눈다. 승인된 ADR 안에서 구현 파일·순서·작업 단위를 나누는 경우는 아래 실행 중 분할 기준을 따른다.

### Phase 실행 중 scope inflation · sub-group 분할 — 사후 보고

승인된 Phase 실행 중 다음은 실행자가 결정하고 breakdown과 완료 보고에 기록한다. 사용자가 커밋을 요청하면 메시지에도 반영한다.

- **scope inflation 1.5x 이상**: design 추정 작업량 (예: ~28 file) 대비 실측 (예: 70 file) 이 1.5배 이상 — Phase 0 inventory 보강으로 흡수한다 (아래 M3)
- **sub-group N≥3 분할**: 단일 phase 를 Phase 2-A/B/C/D/E 같이 3 개 이상 sub-group 으로 분할
- **commit 단위 sliver 분해**: `narrow ADR-NNN ...` / `Phase X-α/β/γ` 형식 commit 이 5 개 이상 누적 예상 — 단일 commit 통합이 가능한지 먼저 본다

사후 보고를 두는 이유: ADR-126 Phase 2 는 5 sub-group 분할 + 22+ "narrow ..." commit 이 쌓이는 동안 아무도 알아채지 못했다. 사용자가 승인한 scope 자체가 바뀌면 (방향 전환 / 대폭 확장·축소) 결정 지점 4번으로 질문한다 — [premise-decision-points.md](premise-decision-points.md).

### 금지 패턴

- ❌ 선행 ADR 의 전제를 자동 승계 (fork 시점 의존 방향 별도 검증 안 함)
- ❌ 새 ADR로 분리하는 결정을 본문 작성만으로 확정하고 사용자 확인을 생략
- ❌ codex 1차 / 2차 review 가 전제·관점 검증을 한다고 가정 (codex review 는 본문 정합 layer, 전제·관점 layer 아님)
- ❌ revision 사이클 (1→2→3) 이 전제·관점 검증을 cover 한다고 가정 (revision 은 표면 변경 layer)
- ❌ design breakdown 에 추가 결정 (옵션 D1/D2/D3 / 결정 분기 등) 이 흘러 들어가서 ADR 본문 전제·관점 위반에 침묵

## 섹션별 요구사항

### Context

- **측정 가능한 제약** (hard constraints): 성능 수치 (CLAUDE.md §성능 기준 — frame time 60Hz floor · 초기 로드 <3초. 번들 절대 상한은 없다 — 2026-12-04 사용자 결정, Builder 번들 크기를 제약 · 위험으로 올리지 않는다), API 계약, 하위 호환
- **측정 불가능한 제약**: 팀 역량, 일정, 외부 의존성 성숙도
- 제약이 없으면 결정의 자유도가 무한 → Context가 약하면 Decision도 약하다

### Alternatives Considered

- **최소 2개, 권장 3개** — 하나의 접근법만 제시하는 것은 ADR이 아니라 제안서
- 외부 리서치 근거 포함 (경쟁사, 오픈소스, 업계 패턴). 리서치 없이 직관만으로 대안 나열 금지
- 직관적 "정답"도 대안 중 하나일 뿐
- 각 대안에 4축 위험 평가 필수 (아래 참조)

### Decision

- 선택된 대안 + **위험 수용 근거** ("왜 이 대안의 잔존 위험이 수용 가능한가")
- **기각된 대안별 기각 사유** 명시 — 미래의 개발자가 "대안 A를 왜 안 했지?"를 물어보지 않게
- 구현 상세(phase, 파일 경계, 작업 순서)는 `docs/adr/design/*-breakdown.md`로 분리. ADR에는 `> 구현 상세: [링크]` 포인터만

### Risks (Decision 이후 잔존 운영 위험)

- Alternatives 단계의 4축 위험 평가는 **대안 비교용** 이고, 본 섹션은 **선정 대안 이행 중 관리해야 할 잔존 운영 위험** 을 집약한다
- 위치: **Decision 뒤, Gates 앞** — 결정 선언 직후 "이 결정에도 불구하고 남는 위험" 을 명시하고, 그 다음 Gates 가 이를 어떻게 통과 조건으로 관리하는지 이어짐
- ID (R1/R2/...) + 위험 + 심각도 + 대응의 표 형식 권장
- HIGH+ 위험은 Gates 테이블 조건과 1:1 대응 (각 HIGH Risk 에 최소 1개 Gate 필수)
- "잔존 HIGH 위험 없음" 케이스는 표 아래에 그 사실을 명시
- 예시 Risks: inter-ADR 계약 파괴 / scope 밖 영역 debt / 성능 누적 / 문서 stale / 수동 관리 부담

| ID  | 위험 | 심각도 | 대응 |
| --- | ---- | :----: | ---- |

### Gates

- 선택된 대안에 HIGH 위험이 남아있으면 Gate 테이블 필수
- HIGH 위험이 없으면 "잔존 HIGH 위험 없음" 명시
- 집행 수단은 저장소 git 정책과 양립해야 한다 — 로컬 pre-push 게이트 또는 `push: main` 워크플로. `PR` / `pull request` / `status check` 는 이 저장소에 존재하지 않는 수단이라 그 Gate 는 vacuous 다 (ADR-198 G5 사례, 2026-08-30 — 외부 생성 초안의 G5 가 「required path-scoped PR check」 였는데 당시 workflow 는 `push: main` 의 `deploy.yml` 하나 · pre-push hook 0 이었다. 「required」 는 로컬 pre-push 게이트 + `deploy.yml` 이 `needs:` 로 기다리는 `push: main` job 두 지점이 있어야 성립한다)
- Gate 테이블 형식:

| Gate | 시점 | 통과 조건 | 실패 시 대안 |
| ---- | ---- | --------- | ------------ |

### Consequences

- Positive / Negative 분리
- 구체적 영향 명시 (어떤 파일, 어떤 워크플로우에 영향)

## 위험 평가 4축

| 축            | 평가 내용                        |
| ------------- | -------------------------------- |
| 기술 위험     | 미검증 기술, 복잡도, 외부 의존성 |
| 성능 위험     | FPS, 번들, 로딩, 메모리          |
| 유지보수 위험 | 향후 변경 비용, 결합도           |
| 마이그레이션  | 롤백 난이도, 하위 호환           |

등급: **LOW** / **MEDIUM** / **HIGH** / **CRITICAL**

## Risk Threshold Check (필수 루프)

- 모든 대안이 HIGH 1개 이상 → 위험을 회피하는 새 대안 추가
- 어떤 대안이든 CRITICAL 1개 이상 → 근본적으로 다른 접근 추가
- 최대 2회 루프 후에도 HIGH 이상이면 "위험 수용 근거" 명시

## Status 전이 규칙

```
Proposed → Accepted    : 사용자 착수 요청과 해당 설계의 승인 기록 (pending 0 · CRITICAL/HIGH 전부 fixed)
Accepted → Implemented : 코드가 main에 머지, 검증 통과, 본문에 `### Live Exercise` 절 (실제 builder 에서 무엇을 exercise 했는지 — Stop hook 이 미커밋 승격에 요구)
Any      → Deprecated  : 더 이상 유효하지 않으나 후속 ADR 없음
Any      → Superseded  : 후속 ADR이 이 결정을 대체. 본문 상단에 "Superseded by ADR-NNN" 필수
```

- 착수 시 첫 미완료 단계의 선행 조건을 확인한다. 변경 전 기준선은 그 단계에서 요구할 때 측정하고, 구현 결과를 판정하는 Gate는 해당 단계의 변경 후 실행한다.
- Superseded 시 **후속 ADR 링크 필수** — 체인이 끊기면 히스토리 추적 불가
- Status 변경 시 `docs/adr/README.md` 테이블 (「지금 열려 있는 것」 항목 · 권장 착수 순서 · 완료 표) 도 동시 갱신
- 상태 메모 (Proposed 추가 · Accepted · Phase 닫힘 · Implemented …) 는 README 맨 위가 아니라 `docs/adr/log/YYYY-MM-DD-<ADR번호>-<slug>.md` 에 메모당 파일 하나로 쓴다 (2026-12-15 — 형식 `docs/adr/log/README.md`). **Why**: README 제목 아래에 메모를 끼워 넣는 구조라 병렬 세션의 rebase 가 같은 줄에서 충돌했다. README 에 이미 있는 메모는 보관본이다

## 템플릿

```markdown
# ADR-NNN: [Title]

## Status

Proposed — YYYY-MM-DD

## Context

[문제 설명 + hard constraints + soft constraints]

## Alternatives Considered

### 대안 A: [이름]

- 설명: ...
- 위험: 기술(L/M/H/C) / 성능(L/M/H/C) / 유지보수(L/M/H/C) / 마이그레이션(L/M/H/C)

### 대안 B: [이름]

- 설명: ...
- 위험: 기술(L/M/H/C) / 성능(L/M/H/C) / 유지보수(L/M/H/C) / 마이그레이션(L/M/H/C)

### Risk Threshold Check

[대안별 HIGH+ 요약 테이블 + 루프 판정]

## Decision

[선택된 대안 + 위험 수용 근거 + 기각된 대안별 기각 사유]

> 구현 상세: [NNN-title-breakdown.md](design/NNN-title-breakdown.md)

## Risks

| ID  | 위험 | 심각도 | 대응 |
| --- | ---- | :----: | ---- |
| R1  | ...  |  MED   | ...  |

[또는 "잔존 HIGH 위험 없음"]

## Gates

[Gate 테이블 또는 "잔존 HIGH 위험 없음"]

### Live Exercise

(Implemented 승격 시 기재 — 실제 builder 에서 exercise 한 시나리오 · 결과 · 날짜 · 브라우저 도구 / 사용자 confirm 구분. Stop hook 은 작업 트리에 남은 미커밋 승격만 검사한다 — 승격과 커밋을 한 턴에 하면 검사가 돌지 않으므로 커밋 전에 이 절을 직접 확인한다)

## Consequences

### Positive

### Negative
```

## 검증 체크리스트 (작성 완료 시)

ADR 작성 후 아래를 자가 검증한다. 하나라도 실패하면 해당 섹션 보강:

- [ ] Context에 측정 가능한 hard constraint가 1개 이상 있는가?
- [ ] 대안이 2개 이상이고, 각각 4축 위험 평가가 있는가?
- [ ] Risk Threshold Check 테이블이 있고, HIGH+ 대안에 대한 루프 판정이 있는가?
- [ ] Decision에 기각된 대안의 기각 사유가 있는가?
- [ ] 구현 상세가 ADR 본문이 아닌 design 문서에 있는가? (또는 구현 상세가 불필요한 수준인가?)
- [ ] **Risks 섹션이 Decision 뒤 / Gates 앞에 있고, ID 표 형식으로 잔존 운영 위험을 집약했는가?** (또는 "잔존 HIGH 위험 없음" 명시)
- [ ] Gate가 있거나, "잔존 HIGH 위험 없음"이 명시되어 있는가?
- [ ] (Implemented 승격 시) `### Live Exercise` 절에 시나리오 · 결과 · 날짜 · 브라우저 도구/사용자 confirm 구분이 있는가? — 대안: `docs/adr/evidence/NNN-*live*.md` 또는 run ledger `live-exercise pass` 기록. 없으면 `adr-status-sync-check.sh` 가 block — 미커밋 승격에만 (같은 턴에 커밋하면 검사가 돌지 않는다)

### 반복 패턴 선차단

> 2026-04-19 최근 10-ADR 메타 분석에서 뽑은 review-adr CRITICAL/HIGH 반복 카테고리를 설계 단계에서 막는다. 2026-11-25 재평가 (ADR-307 ~ 316 리뷰 9건, 키워드 근사): 생성기 selector 지원 선언 0/9 · 호환 비용 수식화 1/9 로 기준 (1/10 이하) 에 들어 두 항목을 뺐다 — 호환 비용 항목은 「개발 단계 마이그레이션 코드 금지」 사용자 결정과도 맞지 않는다.

- [ ] HIGH+ 위험을 명시할 때 **해당 코드 경로 파일/함수 3곳 이상 구체 인용**했는가? (#1, 5/10 — 추상 서술 대신 grep 가능한 경로 요구)
- [ ] HIGH+ threshold 초과 시 **"이 Phase를 별도 ADR로 분리 가능한가?"** 질문을 거쳤는가? (부차, 누적 착시 방지)
- [ ] **추정 vs 실측 gap** (예: 추정 28 file vs 실측 70 file, 2.5배) 이 ADR fork 정당화 사유로 인용되었는가? **gap 은 절차 결함 (Phase 0 inventory freeze 부실), 전제 재검토 trigger 아님**. 본 ADR 안 Phase 0 inventory 보강 commit 으로 흡수, 새 ADR fork 사유 금지 (M3 — 2026-05-11, ADR-127 우회 사례)

## 금지 패턴

- Context → Decision → Risks 순서 (결론 먼저 금지)
- 대안 1개만 제시 (비교 없는 결정 금지)
- 위험 평가 없는 결정
- 기각된 대안에 기각 사유 없음
- 구현 상세를 ADR 본문에 장문으로 포함 (Phase 목록, 파일 변경표, 체크리스트, 코드 예시 포함)
- Superseded 시 후속 ADR 링크 누락
- Status 변경 시 README.md 미갱신 · 상태 메모를 README 맨 위에 끼워 넣기 (`docs/adr/log/` 에 파일로)
