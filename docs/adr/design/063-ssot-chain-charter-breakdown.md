# ADR-063 · 컴포넌트 변경 시 확인할 경계

[세 영역의 책임](../completed/063-ssot-chain-charter.md)은 변경 원인별로 적용한다. 한 작업이 여러 영역에 걸치면 각 영역에서 바뀐 계약을 따로 확인한다.

## 예시

- **버튼이 키보드로 동작하지 않는다.** 설치된 React Aria Components에서 같은 조합을 확인하고 실제 DOM의 역할과 포커스, 이벤트 전달을 추적한다. [D1 예외 목록](../../../.claude/rules/ssot-d1-exceptions.md)은 컴포넌트와 동작별로 범위가 정해져 있다.
- **선택 속성이 패널에는 있는데 저장되지 않는다.** [속성 출처](../../../packages/shared/src/catalog/document/d2Provenance.ts), [바인딩](../../../packages/shared/src/catalog/bindings/), 명령과 재로드 결과를 대조한다. [그룹 선택](../completed/308-group-owned-selection-item-ids.md)은 그룹이 선택 값을 갖고 항목은 키를 제공한다.
- **누른 상태의 배경만 다르다.** [조건 평가](../../../packages/shared/src/catalog/runtime/rulePaint.ts)와 [디자인 시스템](../../../packages/shared/src/catalog/designSystem/)에서 같은 상태와 테마를 해석하는지 확인한다. [스타일 문서](../../reference/STYLING.md)에 따라 CSS를 갱신하고 Canvas와 Preview 양쪽을 검사한다.

## 검증

[시각 비교 프로젝트](../../../apps/builder/tests/adr248-g3/)는 화면 차이를, [브라우저 비교 프로젝트](../../../apps/builder/tests/parity/)는 엔진과 브라우저의 동작을 다룬다. 새 기능을 연결했다면 실제 Builder에서 같은 문서로 편집·Undo·다시 열기를 확인한다. [세부 운영 규칙](../../../.claude/rules/ssot-hierarchy-d2-d3.md)에 속성의 우선순위와 시각 값 검증 조건이 있다.

[정리 전 원문](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/design/063-ssot-chain-charter-breakdown.md)
