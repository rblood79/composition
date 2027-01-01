## [샘플 데이터의 산업이 다섯으로 늘었다] - 2027-01-01

### Added

- **기업 · 물류 · 인프라**: 「새 테이블」 의 업무 데이터에서 산업을 다섯 가운데 고른다. 표 · 열 · 선택지의 이름과 조직 · 위치 · 품목 · 자산이 산업마다 다르고, 표의 구조는 같다. 기업 · 물류는 업무 모델 여덟 (표 72 개), 인프라는 일곱 (표 65 개) 이다.
  - 위치: `apps/builder/src/builder/panels/datatable/presets/world/industries/`
- **자기 차량의 운송**: 물류 · 기업의 「운송」 에 차량이 채워진다. 운송 시간은 그 차량의 운행 일정 안에 있고 운전자도 같다.
  - 위치: `apps/builder/src/builder/panels/datatable/presets/world/inventoryRows.ts`

### Changed

- **방위산업의 엔진 부품 이름에 엔진 이름이 붙는다**: 두 기종의 같은 부품이 목록에서 구분된다.
  - 위치: `apps/builder/src/builder/panels/datatable/presets/world/industries/defense.ts`

### Fixed

- **진행 중인 프로젝트가 늘 하나 이상 있다**: 드물게 하나도 없어 프로젝트 미터가 비었다.
  - 위치: `apps/builder/src/builder/panels/datatable/presets/world/financeRows.ts`
