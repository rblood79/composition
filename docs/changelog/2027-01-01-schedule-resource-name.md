## [Gantt 와 이벤트 달력의 자원이 이름으로 보인다] - 2027-01-01

### Fixed

- **자원 묶음 · 자원별 보기**: 자원으로 연결한 필드가 다른 표를 참조하면 사번 같은 key 대신 그 행의 이름을 보인다. 선택지 필드는 선택지의 이름을 보인다. 묶기와 저장은 전처럼 key 로 하므로 이름이 같은 두 사람은 따로 묶인다.
- **일정 편집 창의 자원**: 이름을 보이고, 이름을 적으면 그 행의 key 로 저장한다. Gantt 편집 창의 자원 목록도 이름이다.
- **없는 이름 · 겹치는 이름**: 이벤트 달력의 편집 창에 어느 행인지 정할 수 없는 이름을 적으면 저장하지 않고 오류를 보인다. 사번 같은 key 를 그대로 적으면 저장한다.
  - 위치: `packages/shared/src/catalog/runtime/dataBinding.ts` · `scheduleEditing.ts` · `resolution/tableTimelineSource.ts`
