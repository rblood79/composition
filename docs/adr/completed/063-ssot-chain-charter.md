# ADR-063 · DOM, 속성, 시각 규칙의 책임 분리

## Status

Accepted — 2026-04-21. 세 영역의 구분은 유지한다. [ADR-142](142-starter-spec-component-system-cutover.md)와 [ADR-248](248-unified-catalog-document.md)에서 시각 규칙의 구현을 catalog로 옮겼다.

## Context

같은 컴포넌트를 편집할 때는 Skia에서 보고 실행할 때는 DOM에서 조작한다. 컴포넌트의 구조, 외부에 제공하는 속성, 화면에 보이는 값을 한 라이브러리의 구현에 모두 맡기면 두 경로에 서로 다른 기본값이 생길 수 있다.

## Decision

| 구분 | 무엇을 결정하나                        | 코드에서 확인할 곳                                                                                                                                                                    |
| ---- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1   | DOM 구조, 접근성, 키보드와 포커스 동작 | 설치된 `react-aria-components`와 [허용된 예외](../../../.claude/rules/ssot-d1-exceptions.md)                                                                                          |
| D2   | 속성의 이름, 타입과 허용값             | Composition 소유 (ADR-359) — 동작은 RAC 수신 부품의 이름, 그 밖은 S2 1.8.2, design-data, v3, 확장 순서와 [속성별 출처](../../../packages/shared/src/catalog/document/d2Provenance.ts) |
| D3   | 크기, 색, 타이포그래피와 상태별 모양   | [시각 규칙 표](../../../packages/shared/src/catalog/generated/componentRulesTable.ts)와 [테마·디자인 시스템](345-design-system-set-d3-values-and-shape.md)                            |

Canvas와 DOM은 같은 시각 규칙을 읽는다. 둘이 다르면 동일한 문서에서 해석된 값과 각 소비자의 출력을 대조한다. Frame, Group, Slot에도 이 기준이 적용된다.

[현재 운영 규칙](../../../.claude/rules/ssot-hierarchy.md) · [적용 예와 검증](../design/063-ssot-chain-charter-breakdown.md) · [당시 리뷰](../reviews/063.md)

[정리 전 원문](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/completed/063-ssot-chain-charter.md)
