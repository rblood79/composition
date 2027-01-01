## [Gantt 와 계층 Table 의 첫 열이 Canvas 와 Preview 에서 같다] - 2027-01-01

### Fixed

- **데이터를 연결한 Gantt 의 작업 열**: Canvas 에도 하위 작업이 있는 행의 펼침 화살표가 보인다. 전에는 Preview 에만 있었다.
- **하위 행이 없는 행**: Canvas 도 화살표 자리를 비워 이름이 한 줄로 맞는다. 계층을 연결한 Table 과 합계 행도 같다.
- **긴 이름**: Preview 와 퍼블리시한 화면도 Canvas 처럼 `…` 로 줄인다. 전에는 글자 중간에서 잘렸다.
  - 위치: `packages/shared/src/catalog/resolution/tableColumns.ts` · `runtime/domRegistry.components.tsx` · `components/styles/Table.css`
