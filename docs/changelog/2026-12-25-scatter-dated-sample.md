## [새 산점도는 날짜 예시 데이터로 시작합니다] - 2026-12-25

### Changed

- **새로 넣는 산점도 (Scatter) 의 예시 데이터가 날짜입니다** (주 단위 8 시점 × 2 계열, X 스케일 「시간」). 놓은 그대로 마우스를 올리면 같은 날짜의 점이 한꺼번에 가리켜집니다. 놓여 있는 산점도의 모양은 바뀌지 않습니다.
  - 위치: `packages/rendering/src/chart/authoring.ts`
- **산점도에 데이터를 연결 · 해제하면 X 스케일이 데이터의 열을 따릅니다.** 읽히던 X 열이 날짜면 시간, 숫자면 숫자입니다. X 열이 새 데이터에 없으면 숫자 열이 둘 이상이면 숫자, 하나 이하이고 날짜 열이 있으면 시간 (X = 날짜 열) 입니다. 이미 만든 산점도도 다시 연결 · 해제할 때는 이 규칙을 따릅니다 — 시간 산점도를 숫자 열이 둘 이상인 표로 바꾸면 패널의 「범주 간격」 을 「시간」 으로 다시 고릅니다.
  - 위치: `packages/rendering/src/chart/roles.ts` (`reconcileChartRoles`)
- **모든 차트가 데이터를 연결할 때 행 식별 열 (`id` · 키 필드) 을 자동으로 고르지 않습니다** (남은 열로 필수 숫자 칸을 다 채울 수 있을 때). 상품 표를 연결한 산점도의 X 가 `id` 가 되지 않습니다.
  - 위치: `packages/rendering/src/chart/roles.ts` · `apps/builder/src/builder/catalogRuntime/chartRoleReconcile.ts`

### Fixed

- **계열 칸이 없는 차트의 툴팁 · 범례 이름이 「series」 대신 값 열 이름입니다** (예: 「F110 · hours 170」). Canvas 와 Preview 가 같은 이름을 씁니다.
  - 위치: `packages/rendering/src/chart/series.ts`
- **산점도의 「범주 간격」 에서 그릴 수 없는 「숫자」 는 고를 수 없습니다** (새 산점도의 날짜 예시처럼 X 로 쓸 숫자 열이 없을 때). 숫자 열이 있으면 X 가 그 열로 같이 옮겨 가고, 「시간」 으로 바꾸면 날짜 열로 옮겨 갑니다.
  - 위치: `apps/builder/src/builder/panels/properties/chartScalePatch.ts` · `ChartTimeAxisControls.tsx`
- **컴포넌트로 만든 차트 사본에 데이터를 연결 · 해제해도 사본의 종류와 물려받은 값을 읽고 맞춥니다.** 전에는 Bar 로 보고 맞춰 Scatter 사본이 비었습니다.
  - 위치: `apps/builder/src/builder/catalogRuntime/chartRoleReconcile.ts`
- **컴포넌트로 만든 Bar · Line · Area · Radar 사본에 표를 연결하면 표의 행을 그립니다.** 전에는 예시 행이 남아 Line 사본은 「Check chart settings」 가 떴습니다.
  - 위치: `packages/shared/src/catalog/resolution/resolver.ts`
