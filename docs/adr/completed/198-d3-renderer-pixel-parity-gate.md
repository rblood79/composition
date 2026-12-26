# ADR-198 · Canvas와 DOM의 픽셀 비교

## Status

Superseded — 2026-10-07. 초기 Phase 0~5에서 두 화면을 대조하는 경로를 검증했다. 이전 하니스의 Phase 6과 기준 초과 영역 9건에 대한 계획은 [ADR-248](248-unified-catalog-document.md)에서 종료했다.

## 현재 검증 방법

비교 사례는 [adr248-g3](../../../apps/builder/tests/adr248-g3/)에 있다. 같은 컴포넌트·내용·상태·테마·배율에서 Canvas와 DOM의 기하와 픽셀 차이를 살핀다. 새 실패는 저장소 루트의 `pnpm gate:g3-ratchet`으로 기준선과 대조한다. 기준선에 있던 실패와 새 회귀를 구분한다.

엔진의 CSS 배치나 브라우저 동작이 의심되면 [parity](../../../apps/builder/tests/parity/)에서 별도로 확인한다. 실제 Builder에서 확인할 시나리오와 관찰 범위는 [시각 비교 절차](../../../.claude/skills/cross-check/SKILL.md)를 따른다.

[정리 전 원문](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/completed/198-d3-renderer-pixel-parity-gate.md)
