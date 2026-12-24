## [Publish 첫 로드에서 쓰지 않는 부분 셋을 뺌 — 방문자 첫 로드 −101 kB] - 2026-12-25

### Performance

- **Publish (`publish/index.html`) 의 첫 로드 JS 가 1,106,727 → 1,005,659 B gzip 으로 줄었습니다 (−101,068 B · −9.1%, 파일 64 개 그대로).** Preview 초기 JS 751,558 → 704,136 B (−47 kB) · Builder 초기 JS 1,815,176 → 1,798,383 B (−17 kB) 도 같이 줄었습니다. 화면은 그대로입니다.
  - **차트 계산 코드 (−56 kB)** — 첫 화면이 읽는 것은 기본값 · rule 채널 해석 · 종류 표뿐인데, 그 값이 계산 코드와 같은 파일에 있어 계산 코드 전체 (첫 로드의 차트 코드 335 kB 중 첫 화면이 쓰는 것은 57 kB) 가 같이 실렸습니다. 모듈은 통째로 한 청크에 들어가기 때문입니다.
    - 기본값과 해석 (`CHART_DEFAULT_PROPS` · `CHART_DEFAULT_METRICS` · `resolveChartMetrics` · `chartMetricFontSize` · `resolveChartPalette` · `CHART_BUDGET_DEFAULTS` · `mergeBudgetMetrics`) 을 `packages/rendering/src/chart/metrics.ts` 로, 종류 목록 둘 (`CHART_ZERO_BY_DEFAULT_TYPES` · `CHART_LEGEND_TOGGLE_FAMILY_TYPES`) 을 `types.ts` 로, 유한 숫자 판정을 `finite.ts` 로 옮겼습니다. 옛 모듈은 같은 이름을 재수출합니다 (기존 import 경로 유지).
    - `packages/rendering/package.json` 에 `sideEffects` 를 선언했습니다 (`src/icons/lucideIcons.ts` 하나만 부수 효과가 있습니다). 선언이 없으면 barrel 이 재수출하는 모듈을 번들러가 「불러오면 실행될 수 있는 것」 으로 보고, 쓰지 않아도 진입 청크가 싣습니다.
    - `components/Chart.tsx` · `Chart.runtime.ts` 가 그리기 모듈 (`chart/svgDecorations`) 을 재수출하지 않습니다.
    - Chart 가 있는 문서는 그 Chart 가 그려질 때 계산 코드를 받습니다 (lazy 쪽 148,559 → 203,880 B). 차트 문서의 합계도 줄어든 쪽입니다 (1,255 → 1,209 kB).
  - **데이터 편집 schema 와 zod (−27 kB)** — 문서 검증이 collection 의 business action 한 곳에서 zod schema 를 읽어, 데이터 편집 op 의 schema 전체와 zod 가 방문자에게 실렸습니다. 검증은 이제 zod 없는 모양 검사 (`collections/businessAction.ts` `readBusinessAction`) 를 읽습니다 — 같은 파일의 `periods` 검사와 같은 방식입니다. Publish 앱은 `@composition/shared` barrel 을 값으로 import 하지 않습니다 (barrel 이 schema 모듈을 붙듭니다).
  - **옛 Table 컴포넌트와 TanStack table (−19 kB)** — catalog Table 은 RAC Table 인데, `@composition/shared/components` barrel 이 옛 컴포넌트를 재수출해 쓰지 않아도 실렸습니다. barrel 두 곳 (`components/index.ts` · `components/list.ts`) 의 재수출과 함께, 어디서도 쓰지 않던 옛 컴포넌트 파일 여섯 (`Table.ts` · `Table.components.tsx` · `Table.runtime.tsx` · `TableCellTags.components.tsx` · `tableAsyncRequest.ts` · `tableVirtualRows.ts`) 과 그 테스트 넷, `package.json` 의 `./components/Table` export 를 지웠습니다 (사용자 승인 2026-12-25). `@tanstack/react-table` 의존성은 표 계산 비교 테스트 · 스크립트가 써서 남겼습니다.

### Fixed

- **차트 칸 안 글자 (treemap · sunburst · funnel 의 칠 위 글자) 가 검정 · 흰색 판정 없이 첫 프레임 색으로 남을 수 있던 것을 고쳤습니다.**
  - **Why**: 글자색은 그림 층의 실제 칠과 바탕을 읽어 정하는데 (`useChartInks`), 읽는 시점이 「Chart host 가 그려질 때」 뿐이었습니다. 그림 층은 Recharts `Customized` 안이라 host 의 effect 뒤 commit 에 붙을 수 있어, host 가 다시 그려질 다른 이유 (family 그리기 모듈 도착 · 크기 측정) 가 먼저 끝난 차트는 한 번도 읽지 못했습니다. 배포된 빌드에서도 문서에 따라 일어나고 있었고 (차트 14 개 문서 · Chrome: 6 회 중 5 회 칸 안 글자 31 개가 모두 미판정 — 깔때기 글자가 전부 흰색), 차트 계산 코드를 첫 로드 밖으로 옮기자 팔레트 전체 문서에서도 나타났습니다 (10 회 중 5 회 — 알파를 무시한 CSS 상대 색).
  - 이제 그림 층이 붙는 순간 다시 읽습니다 (`useChartInks` 가 ref 를 주고, 붙으면 다시 그립니다). 수정 후 Chrome 18 회 (팔레트 문서 12 · 차트 14 개 문서 6) 모두 판정된 색이고, WebKit 의 색 (변경 전 · 후 같음) 과 같습니다.
  - 위치: `packages/shared/src/components/chart/useChartInks.ts` · `FamilySceneHost.tsx`

### Tests

- `apps/builder/src/publish/__tests__/publishFirstLoad.build.test.ts` — 배포 설정의 빌드를 메모리 안에서 돌려 (`apps/builder/scripts/publish-first-load-modules.mjs`) 진입 HTML 이 정적으로 닿는 모듈을 확인합니다: 차트는 첫 화면이 읽는 13 모듈만, 그리기 · 계산 모듈은 다른 청크, zod · 데이터 편집 schema · TanStack table 은 빌드에 없음. 수정 다섯 (sideEffects 선언 · Table 재수출 · 검증의 zod · Publish 의 shared barrel · 그리기 모듈 재수출) 을 하나씩 되돌리면 실패했습니다 (Table 재수출 행은 옛 파일을 지우기 전에 확인).
- `packages/shared/src/components/chart/chartInk.browser.test.tsx` — 그림 층이 host 의 effect 뒤 commit 에 붙고 host 가 다시 그려질 다른 이유가 없어도 글자색이 계산됩니다 (되돌리면 실패).
- `packages/shared/src/collections/__tests__/businessActionShape.test.ts` — 모양 검사와 zod schema 가 같은 판정 · 같은 값을 냅니다 (정한 경계 22 건 + 임의 값 2,000 건). 한쪽에 필드나 조건을 더하면 실패합니다.
- 실행 확인: 새 빌드의 Builder 로 팔레트 148 개 컴포넌트 (Chart 44 개 포함) 문서를 만들어 변경 전 배포본 · 변경 후 빌드의 Publish 에 넣어 대조 — Chrome 159 · WebKit 27.2 에서 화면 50 장 × 3 문서 (밝은 테마 · 어두운 테마 · business action 이 든 문서) 다른 픽셀 0 (같은 빌드끼리의 대조군도 0), DOM 28 화면 (본문 + overlay 13 × light · dark) 의 차이는 React 생성 id 이름과 Gantt 오늘 선의 시간 경과분뿐. 잘못된 business action 파일은 두 빌드가 같은 문구로 거절합니다.
