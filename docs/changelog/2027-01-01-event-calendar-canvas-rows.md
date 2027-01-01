## [이벤트 달력이 Canvas 에서도 그 달의 일정을 모두 보인다] - 2027-01-01

### Fixed

- **연결한 이벤트 달력의 빈 날**: 일정이 100 개를 넘는 표에 연결하면 Canvas 가 표의 앞 100 행만 그려 일부 날이 비었다. 달력이 여는 날짜 앞뒤의 일정을 모든 행에서 읽어 Preview 와 같은 일정을 그린다.
  - 위치: `apps/builder/src/builder/catalogRuntime/catalogDataRead.ts` · `packages/shared/src/catalog/resolution/resolver.ts`
