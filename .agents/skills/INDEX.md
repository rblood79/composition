# Composition 스킬 목록 (Codex)

Codex에는 각 skill의 이름과 description이 제공됩니다. 이 파일은 경로 확인용이며
작업과 관련된 `SKILL.md`와 참조 문서만 엽니다. 공용 정본은 `.claude/skills`입니다.

## 작업별 진입점

- [composition-patterns](composition-patterns/SKILL.md): catalog runtime 상태·레이아웃·렌더링 계약
- [component-design](component-design/SKILL.md): 새 컴포넌트·기존 부품의 시각 설계·승인 시안 구현·S2 기능 적용
- [cross-check](cross-check/SKILL.md): Canvas·Preview 시각 정합성
- [design-system](design-system/SKILL.md): 디자인 시스템 한 벌 (ADR-345) 만들기 — 출처 fixture → 토큰 이름 → type 단위 rule → 검증기 → 대조
- [react-aria](react-aria/SKILL.md): 설치된 RAC API
- [react-spectrum](react-spectrum/SKILL.md): Spectrum Props 참조
- [fix](fix/SKILL.md): 버그 원인 분석과 수리
- [review](review/SKILL.md): 코드 리뷰
- [evaluate](evaluate/SKILL.md): 실행 중인 Builder 검증
- [verify](verify/SKILL.md): 커밋 전 동작 확인 — type-check 뒤 영향 영역 live 1회 (cross-check · evaluate 로 분기)
- [commit-push](commit-push/SKILL.md): 커밋 · push — 이 세션 변경만 커밋, push 전 번호 충돌 확인, 남은 파일 출처별 보고
- [security-audit](security-audit/SKILL.md): 보안 점검 · 감사 — 신뢰 경계 후보를 다른 agent 가 반증한 뒤 판정, 전체 감사는 사용자 명시 시
- [review-adr](review-adr/SKILL.md): ADR 문서 리뷰
- [create-adr](create-adr/SKILL.md): user-only, 사용자가 새 ADR 작성을 요청할 때
- [execute-adr](execute-adr/SKILL.md): user-only, 사용자가 ADR 실행 범위를 지정할 때

## 추가 계약

- 선택 · hover · 편집 맥락 변경: [state-management.md](../rules/state-management.md) §1 표의
  `CatalogSession` 행 (step 마다 `reconcile()` 로 사라진 대상을 뺀다).
- 명시적 Goal의 재개·완료: [goal-lifecycle.md](../rules/goal-lifecycle.md).
- skill 링크·호출 정책·심링크 정합성: `pnpm run codex:agent-catalog`.
