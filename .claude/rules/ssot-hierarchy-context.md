---
description: SSOT 체인 집행 메커니즘 · 허용 패턴(§9, 사례는 -css · -rac) — 역사 · 용어 · ADR 관계 (§0 · §2 · §5) 는 skill reference ssot-history.md. ADR 작성 · catalog · rendering · Canvas 작업 시 자동 로드 (정본 ssot-hierarchy.md 에서 2026-08-31 · 11-19 분리)
paths:
  - "docs/adr/**"
  - "packages/shared/src/catalog/**"
  - "packages/rendering/**"
  - "apps/builder/src/builder/workspace/canvas/**"
---

# SSOT 체인 — 사례 · 집행 · 허용 패턴

> 정본 규칙은 [ssot-hierarchy.md](ssot-hierarchy.md) (상시 로드 — 3-Domain 분할 · 경계 판정 · 집행 · 금지/허용 패턴). 이 문서는 그 정본의 §0 · §2 · §5 (2026-08-31) 와 사례 · 집행 · 허용 패턴 (§9, 2026-11-19) 을 옮긴 것으로, 절 번호는 인용 안정성을 위해 정본 번호를 유지한다. 매 세션 상주할 필요가 없어 ADR · catalog · rendering · Canvas 작업 시에만 로드된다.

## 0 · 2 · 5. 역사 · 용어 사전 · 주요 ADR 관계

→ [ssot-history.md](../skills/composition-patterns/reference/ssot-history.md) (2026-12-03 참조로 이동 — 「왜 이 구조인가」 · 용어 정의 · ADR 계보를 확인할 때 읽는다).

## 9. ssot-hierarchy.md 에서 옮긴 사례 · 집행 (2026-11-19)

> 상시 로드 비용을 줄이려고 정본에서 옮겼다. 원문 그대로 — 정본의 §4 · §7 은 여기를 가리킨다.

> **사례 분할 (2026-12-15)** — 사례는 그 코드 파일을 읽을 때 자동 로드된다 (ADR 문서에는 이 파일만 붙는다 — 사례가 필요하면 링크를 연다).
>
> - D3 — 사고 기록 · 생성 CSS archetype 미지정 = 중립 상자 → [ssot-hierarchy-context-css.md](ssot-hierarchy-context-css.md)
> - D1 ↔ D3 분리 사례 — RAC Group ↔ canonical frame · Select 다중 선택 Why → [ssot-hierarchy-context-rac.md](ssot-hierarchy-context-rac.md)

### §4 집행 메커니즘

#### 집행 메커니즘 (원 §4)

##### 4-1. 대칭 검증 수단

- **runtime**: `/cross-check` skill (단일 컴포넌트 · 패밀리는 영향 컴포넌트마다 반복)
- **검증 대상**: 시각 결과 일치 — Builder Skia 렌더와 Preview DOM/CSS 렌더의 스크린샷 or 구조적 비교
- **자동 게이트**: D2 prop 은 `d2S2Alignment.static.test.ts`, D3 값은 한 벌 게이트 사슬 `codex:design-system` (S2 설치본 대조 `d3S2Alignment.static.test.ts` · `componentRulesTable.static.test.ts` 는 `spectrum2` 한 벌만), Canvas ↔ DOM 은 `apps/builder/tests/parity/` (browser) 와 ADR-248 G3 하니스 (`vitest.adr248-g3.browser.config.ts`). 하니스 PASS 를 전체 시각 동일성으로 확대하지 않는다 (`/cross-check` skill)

##### 4-2. 위반 감지 및 대응

| 위반 유형                     | 감지                                                                        | 대응                                    |
| ----------------------------- | --------------------------------------------------------------------------- | --------------------------------------- |
| 수동 CSS가 SSOT에서 파생 아님 | catalog rule 에 없는 값을 가진 수동 CSS                                     | ADR 작성 → 해체 계획                    |
| consumer-to-consumer 참조     | `@sync` 주석                                                                | catalog 경유로 재작성                   |
| catalog 가 D1/D2 침범         | 코드 리뷰                                                                   | 위반 코드 즉시 거부                     |
| 시각 비대칭 (CSS≠Skia)        | `/cross-check` 실패 · parity 테스트 · G3 하니스 실패                        | 어느 쪽이 SSOT 맞는지 조사 후 양쪽 정렬 |
| RSP 미규정 prop 임의 도입     | `d2S2Alignment.static.test.ts` (S2 타입에도 `d2Provenance.ts` 에도 없는 키) | 거부, RSP 참조 요구                     |

##### 4-3. 문서 교차 참조 의무

새 ADR 작성 시 Context 섹션에서 **3개 domain 중 어느 것에 해당하는지 명시** 필수. 경계 교차 시 정당화 필요.

### §7 허용 패턴

#### 허용 패턴 (원 §7)

- ✅ catalog rule + theme/tokens (활성 한 벌) 가 색상 토큰/사이즈/레이아웃 정의 (일반 컴포넌트)
- ✅ Frame/Group/Slot도 catalog가 색상 토큰/사이즈/레이아웃을 정의
- ✅ `generate-css.ts` 가 catalog SSOT 를 CSS 로 자동 변환
- ✅ Skia 렌더가 catalog 를 shape 로 변환
- ✅ RAC 컴포넌트를 그대로 사용 + CSS로 스타일 적용
- ✅ RSP props를 custom 구현으로 catalog binding에 추가
- ✅ `/cross-check`로 시각 대칭 확인
- ✅ 의심스러운 회색지대는 "시각적으로 달라질 수 있나" 기준으로 판정
