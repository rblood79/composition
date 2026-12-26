# ADR-048: S2 Context 기반 선언적 Props Propagation

> **현행 구현** 속성 계약은 [컴포넌트 바인딩](../../../packages/shared/src/catalog/bindings/)과 [속성 출처](../../../packages/shared/src/catalog/document/d2Provenance.ts), 허용하는 자식과 역할은 [중첩 규칙](../../../packages/shared/src/catalog/nesting/nestingRules.ts)과 [RAC 슬롯 계약](../../../packages/shared/src/catalog/racSlotContract.ts)에서 확인한다. 아래 기록의 경로와 수치는 결정 당시 기준이다.

## Status

**Accepted** — Phase 0~5 전체 완료 (2026-03-27)

> 본 ADR의 상세 내용은 [ADR-049](049-canvas-drag-drop-pencil-parity.md) 작업 중 별도 문서로 분리되었습니다.
> Props Propagation 구현 상세는 소스 코드를 참조하세요:
>
> - `apps/builder/src/builder/utils/propagationEngine.ts`
> - `apps/builder/src/builder/utils/propagationRegistry.ts`
