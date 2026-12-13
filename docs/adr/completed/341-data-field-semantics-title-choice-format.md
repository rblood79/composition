# ADR-341: 데이터 필드 의미 정의 — 제목 필드 · 선택지 · 숫자 형식 · 집계 규칙을 데이터에 한 번

## Status

Implemented — 2026-12-13 (사용자 `/execute-adr 341` — Phase 0 ~ 6, G0 ~ G5 · 사용자 결정 14 건 전부 권장안). 착수 기록: Accepted 2026-12-13 (사용자 `/execute-adr 341` — 착수 요청. [리뷰 기록](../reviews/341.md) 최신 Round 2 의 이슈 2 건 (HIGH) 이 모두 `fixed` · pending 0 → 전제 확정. README 가 「다음 판독 여부는 사용자 판단」 으로 남긴 것에 대한 답이 이 착수 요청이다. Round 2 수리 (Chart 격자 칸 단위 · 단위 상태의 서버 증명) 는 다시 판독하지 않았고, 그 반례는 G4 의 원복 RED 로 Phase 4 에서 확인한다)

- 작성: Proposed — 2026-12-12

> **완료 검수 수리 (2026-12-13)** — [Round 3](../reviews/341.md) HIGH 3건과 MEDIUM 1건을 수정했다. Chart는 범주를 묶은 뒤에도 단위를 검사하고 선택지 라벨·순서와 자동 숫자 형식을 적용한다. Table은 감사 열의 편집 설정과 기존 양식 저장을 막고 로컬 검색에서 선택지 라벨을 읽는다. 실제 Builder의 Canvas와 Preview에서 범주 순서와 퍼센트 축, 혼합 단위 오류를 확인했다. Preview에서 Open 검색 결과는 해당 행 1개였고 감사 열은 편집 설정 대상에서 빠졌다. 기존 양식 저장 거절은 Preview DOM 통합 시험에서 확인했다.

> **Phase 0 닫힘 (2026-12-13, G0)** — 소비자 · 편집 경로를 HEAD `306b243529` 와 다시 대조 (인용 파일 변경 0, 소비자 25 → 28 행 · 편집 경로 10 → 14 — 1.5 배 미만), 미확인 9 건 확정, 기준선 (HC2 — 선언 없는 10,000 행 p95 정렬 4.49 · 묶기 1.46 ms 이하 · HC6 — G3 ratchet 실패 106 / 기준선 104) · ADR-342 · 343 이름 대조 충돌 0. 발견: StatusLight 의 대응 다섯 (`red` → `negative` …) 은 같은 색상 계열이지만 Badge 이름 색과 같은 색이 아니다 (Phase 3 live 에서 확인) · AI data op 의 zod 가 모르는 키를 지운다 · Code 보기 역편집이 하위 필드 id 를 잃는다. 사용자 결정 1 · 4 · 5 · 13 확정 (권장안). 상세 [breakdown §10](../design/341-data-field-semantics-title-choice-format-breakdown.md).

> **Phase 1 닫힘 (2026-12-13, G1 · contract 103)** — 필드 의미 정의가 저장되고 편집 · undo · 저장 · 다시 열기 · 내보내기 · 가져오기 · Code 보기를 잃지 않고 지난다. 문서 검증의 거절 표 (사용자 결정 4 · 5 · 13 포함) · 딸린 값 (제목 필드 · 단위 필드 · 객체의 하위 필드 · 타입 변경 · 선택지 값 변경이 mock 행을 고침) · 읽기 모듈 `collections/fieldMeaning.ts` (Phase 1 분) · Data 패널 편집기 (「Choice」 타입 · 선택지 · 형식 · 단위 · 집계 · 역할 · 보이는 곳 · 제목 필드 · 참조 표로 만들기). 원복 RED 8 / 8 · 판독 1 (HIGH 1 · MEDIUM 2 수리, 수리 원복 RED 4 / 4) · live (Playwright) 통과. 화면 소비자는 Phase 2 부터. 사용자 결정 2 · 3 · 8 확정 (권장안).

> **Phase 2 닫힘 (2026-12-13, G2 일부)** — 표의 제목 필드 한 함수 (`collectionTitleFieldOf` — 선언 → `title` · `name` · `label` → 첫 글자 필드). 상세 페이지 제목 · Breadcrumbs · Data 격자의 참조 칸 (ADR-338 사용자 결정 4 변경) · 참조 고르기 힌트가 지나고, 객체 칸 · 역할 없는 항목 글자는 선언만 읽는다 (HC6). 필드 의미 속성 직접 읽기 정적 게이트. 원복 RED 5 / 5 · live 통과.

> **Phase 3 닫힘 (2026-12-13, G2 · G3)** — 행의 표시값: 글자 자리는 선택지 라벨 · 형식 · 단위 · 참조 제목, 값 자리 (`value` · `href` · 규칙 · 저장) 는 저장값 (자리 표 하나 · `catalogBoundRows` 가 행마다 표시 계획을 붙인다 — Canvas · Preview · Publish 같은 글자). Badge · StatusLight 의 `variant` 토큰이 선택지 색 · 등급을 읽고, 일정 `color` 역할도 선택지를 읽는다. 선택지에 없는 값은 그대로 · 중립 + 수 알림. 결정 3 에 따라 선언 없는 참조 필드도 글자 자리에서 대상 제목 (HC6 예외에 추가). Chart 의 선택지 표시는 Phase 4 로. 원복 RED 6 / 6 · live (Canvas · Publish 같은 variant) 통과. 판독 HIGH 1 (Timeline 상태 글자 — 일정 색은 `scheduleColor` 로 따로) · MEDIUM 1 (표시 계획 캐시가 참조 대상 바뀜을 놓침) 수리, 원복 RED 2 / 2.

> **Phase 4 닫힘 (2026-12-13, G4 일부)** — 집계 · 단위 · 형식: 묶음 행 · 합계 행이 필드의 기본 집계 · 형식 · 단위를 읽고, 같은 행의 단위 필드와 짝인 수량은 단위가 하나라고 증명될 때만 수 + 단위를 보인다 (`mixed` 「Mixed units」 · `unknown` 「Unit unknown」 — 서버 묶음 · 총계도 같은 판정). 집계를 막은 필드 · 코드형 글자는 수 집계를 받지 않는다 (필드의 금지가 Column 작성값을 이긴다 — 결정 7). 숫자 요소 (NumberField · LabeledValue) 는 자기 형식이 비면 필드 형식. Chart: 묶음 집계에 중앙값 추가, 필드 기본 집계를 읽고, 금지 · 단위 섞임 · 한 칸에 두 행이 접히는 경우는 그리지 않고 설정 오류 (결정 12 — 칸이 다르면 그린다). 선언 없는 표 · Chart 는 그대로 (HC6). 원복 RED 10 / 10 · 판독 HIGH 1 (표 상태 경로) 수리 · live (Canvas · Preview 묶음 행 「3.3 kg」 · 「Mixed units」, Chart 거절 → 칸을 나누면 그림) 통과. 상세 [breakdown §10](../design/341-data-field-semantics-title-choice-format-breakdown.md).

> **Phase 5 닫힘 (2026-12-13, G4)** — Table 읽기 · 표시 범위: 선택지 필드가 선택지 순서로 정렬 · 묶이고 (`fieldOptionSortOf` — 선택지에 없는 값 뒤 · 빈 값 맨 뒤, 묶은 열의 정렬 방향을 따른다), 열 필터 · 필터 바 후보가 선택지 전부 (순서 · 라벨 · 비활성), 필터 바 기본 = 필터 후보 + `shownFields` (결정 11), 붙여넣기 · 편집이 필드를 읽는다 (`fieldOptionOfText` — 모호 · 없는 글자 · 비활성 · 감사 열은 건너뛰고 센다, 결정 13), `DataBindingRef.options` (행 = 선택지, 비활성은 막힌 항목), 편집 칸 입력기 (Select · NumberField · TextField), 「Cell display」 (글자 · StatusLight · Badge), 빠른 연결 · 상세 행이 표시 범위를 따른다 (결정 10 · 6). 결정 6 · 10 · 11 = 권장안. 선언 없는 표는 그대로 (HC6). 10,000 행 정렬 p95 control 4.56 · choice 4.60 ms. 판독 HIGH 0 (MEDIUM 3 수리) · 원복 RED 11 / 11 · live (Preview 정렬 = 선택지 순서, options 연결 Select 항목) 통과. 조건 종류 (선택지 · 코드형의 기본 비교) 와 필드 피커의 숨김 접힘은 하지 않았다 — breakdown §10. 상세 [breakdown §10](../design/341-data-field-semantics-title-choice-format-breakdown.md).
>
> **Phase 6 닫힘 (2026-12-13, G5) — 종결** — 가져오기 · AI 도구 · Code 보기 · live. OpenAPI `enum` 은 미리보기에서 「선택지」 가 기본 선택이고 (결정 9 = 권장안 — 값 문서 순서 · 라벨 `x-enum-descriptions` → `x-enum-varnames` (겹치는 선택지만 라벨을 잃는다) · 등급은 단어표의 제안, 값 둘의 `Y` / `N` 은 참 · 거짓 후보가 먼저 · 날짜 형식 · 100 초과 · 값 종류가 섞인 `enum` 은 선택지로 만들지 않고 보고), `get_collection` 이 필드의 선택지 · 형식 · 단위 · 집계 · 역할 · 표시 범위와 표의 제목 필드를 싣고 (`fieldMeaningOf`), 표 생성 spec 이 선택지 · 숫자 형식 · 역할을 받아 샘플 행이 선택지 안의 값만 쓰며, Code 보기는 선택지 연결의 행을 문서의 선택지 배열로 쓴다 (비활성 = `isDisabled`). HC1 — 정의를 읽고 쓰고 보이는 쪽은 AI 서비스를 import 하지 않는다 (정적 게이트). 판독 HIGH 1 (날짜 형식 글자 `enum` 에 선택지가 붙어 문서 검증이 거절) · MEDIUM 1 (AI spec `numberFormat` 이 문서 검증보다 넓음) 수리 · 수리 검증 HIGH 0, 원복 RED 15 / 15, live (실제 Builder) 통과. 선택지 조건 종류 · 필드 피커의 숨김 접힘 · 「누락 값 수」 표시 · 서버 `unitStates` 요청 모양 (ADR-342) 은 하지 않았다 — breakdown §10. 규칙 문서 `data-interaction.md` §4 · `collection-store.md`. 상세 [breakdown §10](../design/341-data-field-semantics-title-choice-format-breakdown.md).

- 사용자 요청: ADR 작성 (2026-12-12) — 원문 「멀티agent로 모든 ADR부터 동시 작성해」
- 방향을 정한 사용자 원문 (같은 날, 대화 순서대로):
  - 「온톨로지 개념으로 현재 프로젝트에 도입 가능 한가」
  - 「ai를 사용하지 못하는 폐쇠망 환경 일수도있다」
  - 「빌더는 주로 기업 물류, 엔진구조, 전투기 기체의 부품, 엔진 수명 관리등 , 산업 전반적인 엔터프라이즈 급 을 대상으로 하고있다」
  - 「그런기준이라면 table 컴퍼넌트도 수정이 같이 되어야하지않나」
- 분리 confirm: 「A (필드 정의) · B (계층과 대량 조회) · C (관계) 를 각각 ADR 하나씩, D (가져오기 추론 · 표 단위 동작) 는 방향만, 권한 · 인증은 별도 주제」 구성을 제안했고 사용자가 위 요청 (「모든 ADR부터 동시 작성해」) 으로 답했다. 이 요청이 분리 (결정 지점 1번) 의 confirm 이다. 이 ADR 은 A 다.
- fork 점검 4 질문 (세 ADR 공통 분류):
  1. **base / 응용**: 341 이 base 다 (필드 정의 schema 와 그것을 읽는 함수). [ADR-342](342-hierarchy-totals-lazy-children-spring-query-presets.md) (계층과 대량 조회 계약) · [ADR-343](343-relation-read-reverse-list-period-rollup-limit.md) (관계 읽기) 는 응용이고 341 의 정의를 읽기만 한다.
  2. **schema 직교성**: 341 = `CatalogDataField` · `CollectionEntry` 의 필드 속성. 342 = 표 상태 · endpoint 선언. 343 = collection 의 관계 · 파생 필드. 342 와 343 은 서로 직교하고 둘 다 341 의 속성을 specialization 없이 읽는다.
  3. **선행 ADR 전제 reverse 검증**: 아래 「선행 결정」 표 — 341 이 선행 ADR 에 의존하고 반대 방향 의존은 없다. 선행 결정 가운데 이 ADR 이 바꾸는 것은 세 건이고 본문에 명시했다 (HC7).
  4. 위 세 답을 이 절에 적은 뒤 리뷰에 들어간다. 구현 순서는 341 → 342 · 343 병렬.

> Round 1 판독 (codex, 2026-12-12) 반영 — HIGH 3 · MEDIUM 1 수리:
>
> - Chart 집계: 필드 기본 집계를 Chart 묶음 집계로 옮기는 대응표를 두고 (Chart 집합에 중앙값을 더한다), 대응이 없는 집계는 그 측정값을 그리지 않고 안내한다. 선언 없는 Chart 는 지금처럼 합 (Decision 6 · 사용자 결정 12).
> - 단위 섞임: 단위 필드 쌍인 수량의 집계를 세 상태 (`single` · `mixed` · `unknown`) 로 판정하고 `unknown` 은 수를 보이지 않는다. 서버 집계는 단위 필드의 고유 개수 · 최소를 같이 받는다 (Decision 6 · 사용자 결정 14). — 판정 재료는 Round 2 에서 바뀌었다 (아래).
> - 선택지 붙여넣기: 한 선택지의 라벨이 다른 선택지의 값과 같거나 활성 선택지끼리 라벨이 겹치면 문서 검증이 거절한다 (비활성과의 라벨 겹침은 허용 — 라벨로 읽으면 활성 쪽). 붙여넣기 해석은 값 → 라벨 순서이고 두 해석이 갈리면 그 칸을 건너뛴다 (Decision 4 · 사용자 결정 13).
> - 객체 칸 이름: 객체 필드에 `titleField` 를 적은 경우에만 그 필드가 먼저이고, 아니면 지금 순서 그대로다 (Decision 3).
>
> 함께 반영: 선택지 필드의 최소 · 최대 = 선택지 순서 (`compareOptionOrder` — ADR-343 이 읽는다). [Round 2 수리 검증](../reviews/341.md) 에서 HIGH 2건이 남았다 — 아래에서 수리.

> Round 2 판독 (codex, 2026-12-12) 반영 — HIGH 2 수리:
>
> - Chart 접기의 제약 단위: 범주가 아니라 실제 격자 칸 (측정값 × 범주 × 계열) 이다. 한 칸에 행이 둘 이상 들어와 합으로 접힐 때만 걸리고, 그런 칸이 하나라도 있으면 그 측정값을 그리지 않고 안내한다 — (A, X, 10) · (A, Y, 20) 은 칸이 둘이라 그린다 (Decision 6 · 사용자 결정 12).
> - 단위 상태의 증명: `single` 은 수량이 있는 행들의 비어 있지 않은 단위가 정확히 하나이고 그중 단위가 빈 행이 없을 때만이다. 서버 묶음 · 계층 집계는 새 선언 `unitStates` 가 있는 endpoint 에서만 단위 필드의 `uniqueCount` · `min` · `valueCount` 를 같이 받아 같은 범위 (`tree`) 의 행 수 (ADR-342 의 `unitRows:` — 범위 없는 묶음 행 수 `count` 는 `all` 일 때만 같다) 와 대조해 판정하고 (Round 1 의 「고유 개수 · 최소만으로 판정」 을 대체), 총계 객체의 `[null]` · 빈 원소 배열은 `unknown` 이다 (Decision 6 · 사용자 결정 14).
>
> 수리 검증 (Round 2) 이 판독 상한이다 — 이 수리의 확인은 G4 원복 RED 로 한다 (위 Accepted 근거).

## Context

### 도메인

**D2 (composition 확장) 와 D3 를 넓히고 D1 은 바꾸지 않는다.**

- D1: DOM · ARIA · 키보드는 RAC 그대로다. 칸 안의 상태 표시는 기존 StatusLight · Badge 노드이고, 편집 칸의 고르기 입력은 기존 Select 다. 새 DOM 구조가 없다.
- D2: 필드 정의는 컴포넌트 prop 이 아니라 데이터 정의 (문서 entry) 다. 컴포넌트 쪽에 새로 생기는 것은 composition 확장으로 `d2Provenance.ts` 에 적는다 (Column 의 형식 override 등 — breakdown §5.4). **Badge · StatusLight 의 `variant` 값 집합은 설치된 S2 그대로** 이고, 행 값이 고를 뿐이다.
- D3: 색은 catalog rule 을 읽는다. 의미 등급 · 이름 색은 Badge · StatusLight rule 의 variant 이름으로만 풀리고 (새 색 값 0), Canvas 와 Preview · Publish 가 같은 record 를 읽는다.
- 대칭: 표시값은 resolver 가 record 에 쓰는 자리에서 한 번 계산한다. Canvas (Skia) 와 DOM 이 같은 글자 · 같은 variant 를 받는다.

### 문제

데이터의 뜻을 정하는 자리가 화면 요소마다 흩어져 있거나 아예 없다.

| 뜻                    | 지금                                                                                       | 사용자가 겪는 일                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| 행의 이름 (제목 필드) | 표에 선언이 없고 추정 규칙이 세 곳에서 다르다 (F3)                                         | 같은 부품 표가 Breadcrumbs 에서는 `title`, Data 격자의 참조 칸에서는 첫 글자 필드로 불린다            |
| 닫힌 값 집합 (선택지) | 필드 타입에 없다 (F2). OpenAPI `enum` 은 보고만 하고 버린다 (F11)                          | 상태 코드 `A` · `F` 가 표 · 차트 · 필터에 코드 그대로 나오고, 라벨 · 순서 · 색을 요소마다 다시 적는다 |
| 행마다 다른 색        | 행 템플릿 허용표에 `variant` 가 없다 (F6). 일정 컴포넌트의 `color` 역할만 예외 (F7)        | 목록 · 표에서 상태 배지의 색을 행 값으로 바꿀 수 없다                                                 |
| 숫자 형식 · 단위      | 요소 prop 에만 있다 (F9). Table 칸 · 묶음 행 · 합계 행은 형식이 없고 Chart 는 자기 것 (F8) | 같은 「수량」 이 표에서는 `1234567.5`, 차트에서는 `1.2M`, LabeledValue 에서만 `1,234,567.5 kg` 다     |
| 집계 규칙             | Column 마다 「Group aggregate」 를 고른다 (F5). 필드에는 기본도 금지도 없다                | 형번 · 일련번호 같은 숫자 모양 식별자에 합계를 걸 수 있고, 단위가 다른 수량이 한 합계로 더해진다      |
| 표시 범위             | 빠른 연결이 모든 필드를 열로, 필터 바가 모든 필드를 후보로 낸다 (F15 · F16)                | 감사 열 · 내부 key 가 새 표와 필터에 매번 따라 나와 하나씩 숨긴다                                     |
| 편집 칸 입력          | 타입과 무관하게 TextField 하나 (F10)                                                       | 상태 열을 편집할 때 코드를 직접 타이핑한다                                                            |

대상 고객 (산업 자산 · 정비 · 물류) 의 데이터에는 이 뜻이 빠질 수 없다: 한 표에 독립된 상태 축이 여럿이고 (운용 상태 · 품질 상태 · 현재 위치), 식별자 (NSN 13 자리 · CAGE · LCN · 일련번호) 는 전부 숫자 모양 글자이며, 수량은 값 + 단위 쌍이다 (외부 조사 — breakdown §2).

### 코드 사실 (2026-12-12 조사, HEAD `e0254b4ad8` — 줄 번호는 Phase 0 에서 다시 맞춘다)

경로는 `packages/shared/src/` 기준이고 다른 패키지는 전체 경로다.

| #   | 사실                                                                                                                                                                                                                                                                                                    | 위치                                                                                                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | 필드 정의의 키는 11 개 (`id` · `key` · `type` · `format` · `label` · `required` · `defaultValue` · `children` · `reference` · `formula` · `encoding`), collection 은 `keyField` 까지다. 문서 검증은 두 곳 모두 닫힌 키 목록이라 새 속성은 문서 contract 변경이다.                                       | `catalog/document/types.ts:1837-1860 · 1862-1891` · `catalog/document/validation.ts:640-662 · 2644-2660`                                                                   |
| F2  | 값 타입은 6 (`string` · `number` · `boolean` · `date` · `array` · `object`) + `reference` · `page`, 글자의 종류는 `format` 3 (`email` · `url` · `image`) 이다. 선택지 · 단위 · 집계 · 표시 범위가 없다. 편집 op 의 필드 patch 와 collection patch (`name` · `description` · `keyField`) 도 같은 범위다. | `schemas/dataChange.ts:26-33 · 35 · 42-46 · 99-112 · 118-130 · 243-251`                                                                                                    |
| F3  | 제목 필드 추정이 셋이다. 상세 페이지: key `title` → `name` → `label` → key 가 아닌 첫 글자 필드 (format 없음). Data 격자의 참조 칸: key 필드가 아닌 첫 `string` 필드 (이름 · format 을 보지 않는다). 객체 칸 · 역할 없는 항목: `label` → `textValue` → `children` → `name` → `title` → `value`.         | `catalog/document/pageRecord.ts:77-95` · `apps/builder/src/builder/panels/datatable/grid/DataGrid.runtime.ts:115-151` · `collections/resolveCollectionItems.ts:361-380`    |
| F4  | Table 칸 표시 분류는 값만 보고 `text` · `tags` 둘로 나눈다 (칩 상한 3). resolver 가 그 결과를 칸 글자로 쓴다 — 숫자는 `String(value)` 다. 필드 정의를 받지 않는다.                                                                                                                                      | `collections/cellValue.ts:17-25 · 28 · 49-65` · `catalog/resolution/resolver.ts:1238-1243 · 4113-4125` · `components/Table.runtime.tsx:38-52`                              |
| F5  | Column 의 `columnKind` 는 `text` · `timeline`, `align` 기본은 `start`, 「Group aggregate」 는 None + 11 종이고 기본 None 이다. 셋 다 Column 마다 작성한다.                                                                                                                                              | `catalog/bindings/Column.binding.ts:48-57 · 66-76 · 192-211`                                                                                                               |
| F6  | 행 템플릿의 `{field}` 는 허용표의 prop 11 개 (`children` · `text` · `label` · `description` · `href` · `src` · `alt` · `initials` · `iconName` · `textValue` · `value`) 에만 적용된다. `variant` 가 없다. resolver 의 세 자리가 이 표를 돈다.                                                           | `collections/rowTemplateBindableProps.ts:17-32 · 41-54` · `catalog/resolution/resolver.ts:1213 · 4107 · 5222`                                                              |
| F7  | 일정 컴포넌트 (Timeline · EventCalendar · Gantt) 의 `color` 역할은 글자 필드의 값을 Badge rule 의 variant 이름 (의미 등급 · 이름 색) 으로 읽고, 아니면 CSS 색 글자 그대로 쓴다. 행 값이 색을 고르는 유일한 선례다.                                                                                      | `collections/dateAxisRoles.ts:40-43` · `catalog/rule/ganttBarColors.ts:5-14 · 24-32` · `catalog/rule/eventCalendarColors.ts:8-16`                                          |
| F8  | Chart 는 숫자 형식이 자기 prop 이다 (`valueFormat` — auto · decimal · currency · percent, 단위 없음). 색은 `palette` 와 `colorBy` (series · category — bar 만) 다. 범주가 넘칠 때의 집계 `budgetAggregate` 기본은 `sum` 이다.                                                                           | `catalog/bindings/Chart.binding.ts:1641-1653 · 1708 · 1958-1967 · 1968-1992`                                                                                               |
| F9  | 숫자 형식 값 타입 (`style` decimal · percent · currency · unit, 자릿수 · 반올림 · 묶음 · 부호. `notation` 없음, `unit` 은 Intl 이 받는 단위만) 을 쓰는 binding 은 넷 (Meter · NumberField · ProgressBar · Slider) 이고 LabeledValue 는 자기 형식 타입이다.                                              | `catalog/document/numberFormatValue.ts:19-24 · 83-84 · 112-140` · `catalog/bindings/numberFormatProps.ts:11-15` · `catalog/bindings/LabeledValue.binding.ts:20-24`         |
| F10 | Column 의 「Editable」 은 칸마다 Form + TextField 노드를 만든다. 필드 타입을 보지 않는다.                                                                                                                                                                                                               | `apps/builder/src/builder/catalogRuntime/tableEditableCell.ts:91-133`                                                                                                      |
| F11 | 스키마 가져오기는 `enum` 을 「저장하지 않는 제약」 으로 보고에만 적는다 (ADR-313 사용자 결정 4). 예외 하나: 값이 둘인 글자 enum 이 `Y` / `N` 류면 참 · 거짓 후보를 낸다. 숫자 enum 은 늘 보고만 한다.                                                                                                   | `apps/builder/src/builder/panels/datatable/schemaImport/schemaImport.ts:8-9 · 422-435 · 442-443`                                                                           |
| F12 | AI 도구 `get_collection` 은 필드의 `id` · `key` · `type` · `label` · `required` · `defaultValue` 만 싣는다. AI 표 생성 spec 의 타입은 값 타입 6 이다.                                                                                                                                                   | `apps/builder/src/services/ai/tools/getCollection.ts:64-75` · `apps/builder/src/services/ai/data/tableSpec.ts:176-177`                                                     |
| F13 | 정렬 순위 · 조건 종류는 필드 `type` 으로 정한다 (number · date · boolean · list, 나머지는 글자 — collator 순). 닫힌 값 집합의 순서를 모른다.                                                                                                                                                            | `collections/view/sortOrder.ts:67-135` · `collections/view/comparison.ts:19-32`                                                                                            |
| F14 | 열 필터 · 필터 바의 후보 값은 불러온 행에서 센다 (`partial` = 불러온 행만). 서버가 쪽을 나누는 표는 아직 불러오지 않은 값이 후보에 없다.                                                                                                                                                                | `catalog/runtime/catalogTableController.ts:2383-2394`                                                                                                                      |
| F15 | 필터 바의 필드 목록은 schema 의 모든 필드에서 작성자가 숨긴 것 (`hiddenFields`) 을 뺀 것이다.                                                                                                                                                                                                           | `catalog/runtime/filterBarFields.ts:24-62`                                                                                                                                 |
| F16 | 빠른 연결은 schema 의 모든 필드를 Table 열로 만든다 (열 = key · label 뿐).                                                                                                                                                                                                                              | `apps/builder/src/builder/panels/datatable/usage/catalogQuickConnectHost.ts:139-145`                                                                                       |
| F17 | Preview · Publish 의 데이터 정의는 문서 entry 의 `schema` 를 그대로 넘긴다 — 필드의 새 속성은 따로 손대지 않아도 간다. collection 의 속성은 이름을 하나씩 적는다 (`keyField`).                                                                                                                          | `catalog/runtime/catalogData.ts:101 · 105`                                                                                                                                 |
| F18 | 열 감지기는 `0` 으로 시작하는 숫자 글자를 number 로 감지하지 않는다 (「`01234` is a code」). 이름 규칙은 key 후보 (`id` · `_ID` …) 와 시각 접미사뿐이다.                                                                                                                                                | `apps/builder/src/builder/panels/datatable/utils/columnDetector.ts:88-89 · 170`                                                                                            |
| F19 | 설치된 S2 의 `variant`: StatusLight = 의미 5 (`informative` · `neutral` · `positive` · `notice` · `negative`) + 이름 색 14, Badge = 의미 6 (앞의 5 + `accent`) + 이름 색 19. catalog rule 은 두 컴포넌트의 그 값을 전부 갖고 있다.                                                                      | `apps/builder/node_modules/@react-spectrum/s2/dist/types/src/StatusLight.d.ts:12` · `…/Badge.d.ts:18` · `catalog/generated/componentRulesTable.ts:2470-3047 · 12942-13159` |
| F20 | 필드 편집 op 의 key 변경은 같은 명령에서 행의 key 를 옮기고, key 필드를 지우면 collection 의 `keyField` 를 같이 지운다 (inverse 가 되살린다). 「정의를 고치면 딸린 값도 한 명령에서」 의 선례다.                                                                                                        | `apps/builder/src/builder/stores/utils/dataChange.ts:727-769 · 770-790`                                                                                                    |
| F21 | resolver 는 연결의 `collectionId` 로 collection entry 와 그 schema 를 읽을 수 있다 (정렬 표시가 이미 그렇게 읽는다). 행을 그리는 자리에서 필드 정의에 닿는 길이 있다.                                                                                                                                   | `catalog/resolution/resolver.ts:6210-6215`                                                                                                                                 |
| F22 | Data 패널의 타입 목록은 값 타입 + `reference` · `page` 이고, 「글자의 종류는 타입이 아니라 format」 · 「공통 타입으로 맞춘다」 가 사용자 결정 (2026-10-29) 이다.                                                                                                                                        | `apps/builder/src/builder/panels/datatable/utils/fieldTypes.ts:32-46` · `schemas/dataChange.ts:20-25`                                                                      |

### 선행 결정

| ADR                                                                                                                  | 이 ADR 이 읽는 결정                                                                | 관계                                                                                                                |
| -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| [286](completed/286-catalog-single-source-data-site-settings.md)                                                     | 데이터 정의는 문서 entry 하나 (`CollectionEntry`)                                  | 유지 — 새 정의도 그 entry 에 둔다                                                                                   |
| [313](completed/313-external-data-intake-standard.md)                                                                | 값 표현 (`encoding`) · key 필드 · 사용자 결정 4 「`enum` 은 저장하지 않고 보고만」 | **바꿈 (enum 만)** — 글자 · 숫자 `enum` 은 선택지 후보가 된다. 범위 · `pattern` · 길이는 그대로 보고만 (Decision 9) |
| [338](completed/338-reference-field-path-read.md)                                                                    | 참조 셀 · 사용자 결정 4 「격자의 참조 칸 = 대상의 첫 글자 필드」                   | **바꿈** — 「대상 행의 이름」 이라는 뜻은 그대로, 고르는 규칙이 대상 표의 제목 필드로 바뀐다 (Decision 3)           |
| [339](completed/339-page-item-title-breadcrumbs-tab-title.md)                                                        | Decision 2 「제목 필드 자동 = `title` · `name` · `label`, 없으면 첫 글자 필드」    | **넓힘** — 페이지에 저장한 값 다음, 이름 추정 앞에 표의 제목 필드가 들어간다 (Decision 3)                           |
| [284](completed/284-data-view-filter-sort-group-query.md)                                                            | 보기의 조건 · 정렬 · 묶기 · 집계 평가기 하나                                       | 유지 — 정렬 순위와 조건 종류에 선택지를 더한다                                                                      |
| [291](completed/291-data-query-vocabulary-computed-fields.md)                                                        | 계산 필드 (`formula`) 는 id 있는 읽기 전용 필드                                    | 유지 — 계산 필드도 형식 · 집계 · 표시 범위를 갖는다                                                                 |
| [315](completed/315-table-data-grid-state-model.md)                                                                  | 표 상태 하나 · Column 의 정렬 · 집계 · 필터 prop                                   | 유지 — Column 의 작성값은 override 로 남는다                                                                        |
| [317](completed/317-table-editing-grid-paste-fill-status.md)                                                         | 편집 격자 · 붙여넣기 · 채우기                                                      | 유지 — 편집 칸의 입력기 종류만 필드가 정한다                                                                        |
| [320](completed/320-filter-bar-runtime-condition-builder.md)                                                         | 필터 바 필드 목록 (사용자 결정 8 「기본은 모든 필드」)                             | **넓힘** — 「모든 필드」 가 「필터 후보인 필드」 가 된다. 선언이 없으면 지금과 같다                                 |
| [323](completed/323-timeline-event-calendar-gantt.md)                                                                | `color` 역할 (사용자 결정 1)                                                       | 유지 — 선택지 필드를 가리키면 선택지의 색을 읽는다                                                                  |
| [324](completed/324-collection-manual-batch-save.md) · [325](completed/325-collection-runtime-store-three-layers.md) | 실행 저장소 · 모아서 저장                                                          | 유지 — 표시값은 저장소 · 저장 요청에 들어가지 않는다 (HC4)                                                          |

### 외부 패턴 (2026-12-12 조사 — 상세와 출처는 breakdown §2)

| 패턴                                       | 제품 · 표준                                                                                                                                                                             | 요점                                                                             |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| P1 표마다 표시 필드 하나                   | react-admin `recordRepresentation` · Odoo `_rec_name` · Frappe `title_field` · ServiceNow display value · Dataverse primary name column                                                 | 미지정 순서는 이름 추정 (`name` → `title` → `label` 이 다수)                     |
| P2 선택지 = 값 · 라벨 · 색 · 순서 · 비활성 | Dataverse Choice · Salesforce Picklist · Airtable Single select · Twenty · Teable                                                                                                       | 저장값과 라벨을 나누고 삭제 대신 비활성                                          |
| P3 색보다 의미 등급                        | SAP `UI.Criticality` (0 중립 · 1 부정 · 2 주의 · 3 긍정) · Spectrum StatusLight semantic variant                                                                                        | 등급이 정본이고 색은 그 결과. Dataverse 는 선택지 색이 차트에만 닿아 불만이 있다 |
| P4 필드 한 곳이 표 · 차트 · 필터의 기본값  | Metabase 필드 설정 (visibility · formatting — 전역 → 필드 → 질문) · Power BI default summarization · Foundry prominent / normal / hidden · Frappe `in_list_view` · `in_standard_filter` | 우선순위는 필드 정의 → 요소 override, 되돌리면 필드 정의로                       |
| P5 별도 의미 층                            | LookML · Cube · dbt MetricFlow · Power BI semantic model                                                                                                                                | 데이터 정의 밖의 모델 파일. 분석 도구의 방식이고 개발자가 관리한다               |
| P6 코드 표                                 | 전자정부 프레임워크 공통코드 (`COMTCCMMNDETAILCODE` — `CODE_ID` · `CODE` · `CODE_NM`) · ServiceNow `sys_choice` · ERPNext Link                                                          | 선택지를 표의 행으로 둔다. 라벨은 조인으로 읽는다                                |

함정 (같은 조사): 숫자처럼 생긴 코드 · 연도가 기본 합계가 된다 (Power BI · Tableau). 코드 이름으로 등급을 추정하면 틀린다 (EPCIS CBV `reserved` = 식별자 할당, 재고 예약이 아니다). 조직의 색 관행이 등급 관행과 다르다 (미 국방부 supply condition tag — 사용 가능이 노랑). 수량 합계는 같은 단위 안에서만 뜻이 있다 (Odoo · ERPNext · Oracle 이중 단위).

### Hard constraints

- **HC1 오프라인.** 필드 의미 정의와 그 읽기는 네트워크 · AI 없이 전부 동작한다. 정의는 문서 entry 에 있고 읽는 함수는 순수 함수다. AI 도구 전달 (Decision 10) 은 선택 기능이다.
- **HC2 규모.** Canvas 는 mock 행 1,000 (`CATALOG_COLLECTION_ROW_LIMIT` — `catalog/document/types.ts:1927`), Preview · Publish 는 로컬 계산 10,000 행 (`VIEW_LOCAL_LOAD_CAP` — `collections/view/loadCap.ts:7`) 이 상한이다. 표시값은 그리는 행에만 계산한다 (모든 행 × 모든 필드를 미리 계산하지 않는다). 10,000 행의 선택지 필드 정렬 · 묶기 · 후보 값이 더하는 비용은 불리한 경우에 한 프레임 (16 ms) 안이다 — ADR-284 G4 와 같은 조건 (Apple M4 Pro · node 24 · warm-up 10 · 100 회), 대조군 = 선택지 선언이 없는 같은 표, 증분 p95 ≤ 16 ms.
- **HC3 대칭.** Canvas · Preview · Publish 가 같은 함수로 같은 표시값 · 같은 variant 를 얻는다.
- **HC4 표시값은 저장 · 편집 · 전송 · 조건 비교에 들어가지 않는다.** 행의 값은 저장값 한 벌이다. 라벨 · 형식 적용 글자 · 단위 붙은 글자가 저장소 · 저장 요청 · 보기 조건 · 규칙 값으로 나가지 않는다.
- **HC5 D2 · D3.** 행 값이 고르는 `variant` 는 그 컴포넌트의 S2 값 집합 안이다. 새 색 값을 만들지 않는다.
- **HC6 선언이 없으면 지금과 같다.** 필드 의미 정의를 하나도 쓰지 않은 문서는 화면 결과가 같다 (문서 contract 는 오른다 — 개발 단계 결정, 마이그레이션 코드 0). 예외는 Data 격자의 참조 칸 이름 (HC7 의 ADR-338 변경) 과, 사용자 결정 3 (2026-12-13 — 반대안 「저장값 그대로」 가 지금 문서를 바꾸지 않는다는 설명과 함께 고름) 의 참조 필드 — 글자 자리의 `{참조}` 가 대상 행 제목을 보인다 — 둘이다.
- **HC7 선행 사용자 결정의 변경은 세 건뿐이고 말없이 바꾸지 않는다.** ADR-313 사용자 결정 4 (enum), ADR-338 사용자 결정 4 (참조 칸 이름 규칙), ADR-320 사용자 결정 8 (필터 바 기본 목록) — 사용자 결정 목록 9 · 2 · 11 이 그 확인이다.
- **HC8 빌더는 업무 계산의 정본이 아니다.** 단위 환산 · 상태 전이 통제 · 현재고 · 수명 누적은 서버 몫이다. 이 ADR 은 서버 값을 일관되게 보여 주는 정의만 둔다.

Soft constraints: 빌더 사용자는 비개발자다 — 패널 문구는 기능 단위 (「제목 필드」 · 「선택지」 · 「단위」 · 「목록에 보임」) 이고 RDF/OWL · 그래프 DB · 별도 온톨로지 층은 쓰지 않는다. 설계 선택지는 쓰기 편한 쪽을 권한다 (사용자 원칙 2026-12-03). 설계는 처음부터 전체 범위다 — 빼는 것은 사유와 함께 「하지 않는 것」 에 적는다.

## Alternatives Considered

### 대안 A: 요소마다 설정을 유지하고 「복사 · 프리셋」 으로 반복만 줄인다

- 설명: 지금 구조 그대로 둔다. Column · Chart · Badge 의 설정을 다른 요소로 복사하는 명령과 「상태 열」 프리셋을 더한다. 행마다 색은 허용표에 `variant` 를 넣어 `{statusColor}` 같은 색 이름 필드를 읽게 한다.
- 근거: Retool · Appsmith 의 표 열 설정 (열마다 형식 · 색 식), ADR-323 의 `color` 역할 (F7).
- 위험: 기술 LOW / 성능 LOW / 유지보수 **HIGH** / 마이그레이션 LOW
  - 유지보수 HIGH: 뜻의 사본이 요소 수만큼 생긴다. 상태 라벨 하나를 고치면 그 필드를 쓰는 Column (`catalog/bindings/Column.binding.ts:192-211` 의 집계) · Chart (`catalog/bindings/Chart.binding.ts:1641-1653`) · 필터 바 (`catalog/runtime/filterBarFields.ts:24-62`) · 행 템플릿을 모두 찾아 고쳐야 하고, 빠뜨린 곳은 말없이 옛 라벨이다.
  - 집계 금지 · 단위 섞임을 막을 자리가 없다 — 요소마다 실수할 수 있다.
  - 서버가 색 이름 필드를 줘야 행마다 색이 된다. 대상 고객의 서버 (Oracle + Java) 는 코드 값만 준다.

### 대안 B: 선택지를 타입이 아니라 참조 표 (코드 표) 로만 표현한다

- 설명: 선택지 필드를 따로 두지 않는다. 상태 값은 「코드 표」 collection (`code` · `name` · `tone` · `color` · `order` · `inactive` 열) 을 참조하는 필드로 만들고, 라벨은 ADR-338 의 참조 셀 (`{status.name}`) 로 읽는다. 등급 · 색 · 순서는 코드 표의 약속된 열 이름이다.
- 근거: P6 — 전자정부 프레임워크 공통코드, ServiceNow `sys_choice`. 대상 고객의 서버 구조와 같다.
- 위험: 기술 MEDIUM / 성능 MEDIUM / 유지보수 **HIGH** / 마이그레이션 MEDIUM
  - 유지보수 HIGH: 등급 · 색 · 순서 · 비활성이 「약속된 열 이름」 이 된다 — 문서 검증 (`catalog/document/validation.ts:640-662`) 이 닫힌 목록으로 지킬 수 없고, 열 이름이 바뀌면 말없이 색이 사라진다. 순서 열은 정렬 (`collections/view/sortOrder.ts:67-135`) 이, 라벨 열은 참조 셀 (`collections/referenceCells.ts`) 이 각자 알아야 한다. 한 표의 상태 축 셋이면 코드 표 셋과 참조 셋이다.
  - 성능 MEDIUM: 선택지를 읽을 때마다 대상 표의 행 색인을 지난다. 코드 표가 API collection 이면 Preview · Publish 가 그것을 먼저 불러와야 색이 나온다 (ADR-338 사용자 결정 5 의 요청 증가).
  - 쓰는 쪽 부담: 「상태 셋」 을 위해 표를 먼저 만든다. 숫자 형식 · 집계 · 제목 필드 · 표시 범위는 이 방식으로 풀리지 않아 어차피 필드 속성이 필요하다.
  - 맞는 자리가 있다: 값이 수백 개이거나 서버가 관리하는 코드는 참조 표가 맞다 (Decision 4 의 상한 초과 유도).

### 대안 C: 별도 의미 층 (모델 파일) 을 collection 밖에 둔다

- 설명: 문서에 새 entry 종류 (「의미 모델」) 를 두고 거기에 차원 · 측정값 · 형식 · 선택지를 선언한다. collection 은 그대로이고 요소는 의미 모델의 항목에 연결한다.
- 근거: P5 — LookML · Cube · MetricFlow · Power BI semantic model.
- 위험: 기술 **HIGH** / 성능 LOW / 유지보수 **HIGH** / 마이그레이션 MEDIUM
  - 기술 HIGH: 연결의 대상이 둘이 된다 (collection 필드 · 모델 항목). 읽는 길 — `catalogBoundRows` (`catalog/runtime/dataBinding.ts`) · 템플릿 토큰 (`collections/fieldTemplate.ts`) · 보기 조건의 필드 경로 (`catalog/document/types.ts:865`) — 이 모두 필드 id 를 가리키므로 모델 항목 id 를 필드 id 로 되돌리는 층이 읽는 자리마다 필요하다.
  - 유지보수 HIGH: 필드를 지우거나 이름을 바꾸는 명령 (`apps/builder/src/builder/stores/utils/dataChange.ts:727-790`) 이 모델 entry 를 같이 고쳐야 하고, 가져오기 · AI 표 생성 · Data 패널이 두 곳을 편집한다.
  - 사용자 원칙과 어긋난다: 「별도 온톨로지 층은 쓰지 않는다. 기존 `CollectionEntry` 를 넓힌다」.

### 대안 D: 필드 정의를 넓히고 소비자가 읽는다 — 요소는 override

- 설명:
  1. `CollectionEntry` 에 제목 필드를, `CatalogDataField` 에 선택지 · 숫자 형식 · 단위 · 기본 집계 · 역할 · 표시 범위를 둔다.
  2. 그것을 읽는 함수를 shared 의 한 모듈에 모으고 (제목 · 선택지 · 등급 · 표시값 · 집계 · 맞춤), 소비자 (resolver · 표 상태 · 필터 바 · Chart 입력 · Data 격자 · Code 보기 · AI 도구) 는 그 함수만 부른다.
  3. 요소가 작성한 값은 그 요소의 override 다. 선언이 없으면 지금과 같다.
- 근거: P1 ~ P4 — Metabase · Frappe · Dataverse · Airtable · Foundry · SAP 주석. 화면 도구와 업무 도구가 같은 답이다.
- 위험: 기술 MEDIUM / 성능 MEDIUM / 유지보수 MEDIUM / 마이그레이션 MEDIUM
  - 기술 MEDIUM: 문서 schema 가 넓어진다 (F1 — 닫힌 키 목록 두 곳, 편집 op · 적용기 · inverse). 소비자가 많다 (breakdown §3 — 20 묶음 안팎). 값 자리와 표시 자리를 갈라야 한다 (HC4).
  - 성능 MEDIUM: 선택지 필드의 정렬 · 묶기 · 후보 값이 선택지 색인을 지난다. 숫자 형식은 그리는 행에만 든다 (HC2).
  - 유지보수 MEDIUM: 새 소비자가 필드 정의를 직접 해석하면 표면마다 값이 갈린다 — 한 모듈 밖의 직접 읽기를 정적 게이트로 막는다.
  - 마이그레이션 MEDIUM: 문서 contract 가 오른다 (마이그레이션 코드 없음 — 개발 단계 결정). 선언이 없는 문서의 화면은 같다 (HC6).

### Risk Threshold Check

| 대안 | HIGH+                     | 판정                                                                                         |
| ---- | ------------------------- | -------------------------------------------------------------------------------------------- |
| A    | 유지보수 HIGH             | 뜻의 사본이 요소 수만큼 — 핵심 가치 (「데이터에 한 번」) 와 반대다                           |
| B    | 유지보수 HIGH             | 등급 · 색이 약속된 열 이름이 되고, 숫자 형식 · 집계 · 제목은 풀리지 않는다                   |
| C    | 기술 HIGH · 유지보수 HIGH | 연결 대상이 둘, 읽는 자리마다 되돌리는 층 — 사용자 원칙 (기존 entry 를 넓힌다) 과도 어긋난다 |
| D    | 없음 (MEDIUM 4)           | 채택 후보                                                                                    |

루프 0 회: D 에 HIGH 가 없다. 「별도 ADR 로 더 나눌 수 있는가」 — 제목 필드 · 선택지 · 형식 · 집계는 같은 schema 변경 한 번 (contract 한 번) 과 같은 읽기 모듈을 지나므로 나누면 contract 를 여러 번 올리고 중간 상태 (선택지는 있는데 표가 읽지 않음) 가 생긴다. 계층 합계와 관계는 이미 342 · 343 으로 나뉘어 있다. 더 나누지 않는다.

## Decision

**대안 D 를 채택한다.** 데이터의 뜻은 필드 정의에 한 번 적고, 읽는 함수 하나를 모든 소비자가 지난다. 요소의 작성값은 그 요소의 override 로 남는다.

### 1. 저장 자리와 우선순위

- 정의는 문서의 `CollectionEntry` · `CatalogDataField` 에 둔다. 새 entry 종류는 없다.
- 읽는 순서는 **요소 작성값 → 필드 정의 → 타입 기본** 이다. 요소의 값을 지우면 필드 정의로 돌아온다 (P4). 패널은 필드에서 온 값을 「데이터에서: …」 로 보인다.
- **제약은 override 대상이 아니다.** 네 가지 — 집계 금지, 단위가 섞였거나 판별할 수 없는 집계 (`mixed` · `unknown`), 코드형 글자의 숫자 형식, 비활성 선택지의 새 입력 — 는 기본값이 아니라 필드의 제약이고 요소가 풀 수 없다. 틀린 수 · 틀린 값을 막는 장치이기 때문이다 (사용자 결정 7).
- 계산 필드 (ADR-291) 도 같은 속성을 갖는다 (선택지 · 형식 · 집계 · 표시 범위). 값 표현 (`encoding` — ADR-313) 과는 직교한다: 값 표현은 「원본 표기 ↔ 행의 정규 값」 이고 이 ADR 은 「정규 값 → 화면」 이다. 선택지의 `value` 는 정규 값이다.

### 2. 읽기 — 표시 자리와 값 자리

필드를 읽는 자리는 둘로 나뉘고 판정은 한 표다 (breakdown §4.4 — 사용자 결정 3).

- **표시 자리**: Table 칸 · 묶음 행 머리 · 합계 행, 행 템플릿의 글자 prop (`children` · `text` · `label` · `description` · `alt` · `textValue`), Chart 의 범주 · 범례 · 축 · 툴팁, 필터 후보의 이름, Data 격자. → 표시값: 선택지는 라벨, 숫자는 형식 · 단위가 적용된 글자, 참조 필드는 대상 행의 제목, 코드형 글자는 그대로.
- **값 자리**: 행 템플릿의 `value` · `href` · `src` · `iconName` · `initials`, 보기 조건 비교, 규칙 값 (`!item`), 저장 · 요청, 항목 key. → 저장값 그대로 (HC4).
- 표시 자리에서 저장값이 필요하면 토큰이 그것을 명시한다 (저장형 — breakdown §5).
- 표시값은 resolver 가 record 를 만드는 자리에서 계산한다 — 그리는 행에만 (HC2), Canvas · DOM 이 같은 record 를 읽는다 (HC3). 필드 정의는 연결의 collection 에서 읽는다 (F21).

### 3. 표의 제목 필드

- `CollectionEntry.titleField` (필드 id). Data 패널에서 고르고, 없으면 한 함수가 정한다: key `title` → `name` → `label` → 첫 글자 필드 (format 없음 · key 필드 아님 · 선택지 아님 · 코드형 아님) → 없음 (그때는 key 값).
- 추정 규칙 셋 (F3) 중 표를 아는 두 곳 (`autoTitleField` · `referenceNameOf`) 은 이 함수로 바뀐다. 표를 모르는 값 (객체 칸 · 배열 원소) 의 `getItemLabel` (`label` → `textValue` → `children` → `name` → `title` → `value`) 은 그대로다 — `children` schema 가 있어도 이름 추정을 바꾸지 않는다. 객체 · 배열 필드에 제목 필드를 명시한 경우 (`CatalogDataField.titleField` — `children` 안의 필드 id) 에만 그 필드가 먼저다. 예: `{ title: "부품 A", label: "A-01" }` 은 선언이 없으면 지금처럼 「A-01」, `titleField` 가 `title` 을 가리키면 「부품 A」. 연결된 목록의 역할 없는 항목 글자도 같은 원칙이다 — `titleField` 를 명시한 표에서만 그 필드가 먼저다 (HC6).
- 읽는 곳: 참조 칸 (Data 격자 · Table 칸 · `{참조}` 표시 자리), 참조 선택기 (격자의 참조 칸 편집 · 참조 필드에 연결한 고르기 입력), 필터 후보의 참조 값 이름, 상세 페이지 제목 · Breadcrumbs (`PageEntry.record.titleFieldId` → 표의 제목 필드 → 이름 추정). 객체 칸은 표의 제목 함수가 아니라 객체 필드의 `titleField` 만 읽는다 (위). ADR-343 의 역방향 목록 · 관련 행 이름도 이 함수를 읽는다.
- 제목 필드로 쓰이는 필드를 지우면 같은 명령에서 `titleField` 를 지운다 (F20 의 `keyField` 와 같은 방식). 객체 · 배열 필드의 `titleField` 가 가리키는 하위 필드를 지울 때도 같다. 객체 · 배열 필드의 제목 필드는 Data 패널의 그 필드 편집기에서 고른다 (비우면 「Auto: 지금 순서」).

### 4. 선택지

- **저장 모양**: 새 타입을 만들지 않는다. 글자 · 숫자 필드 (여러 값은 `array` 필드) 에 `options` 를 둔다 — 「글자의 종류는 타입이 아니라 필드의 속성」 (F22) 과 같은 원칙이다. 저장값의 JSON 타입 · 값 표현 · 조건 비교 · AI 표 spec 이 그대로이고 (F12 · F13), 숫자 코드도 숫자로 비교된다. Data 패널의 타입 목록에는 「선택지」 로 보인다 (사용자 결정 1).
- **한 선택지**: `{ value, label?, tone?, color?, inactive? }`. 순서는 배열 순서다. `value` 는 필드 안에서 유일하고 필드의 타입과 같다. `label` 이 없으면 `value` 가 라벨이다.
- **의미 등급 `tone`**: `neutral` · `informative` · `positive` · `notice` · `negative` — 설치된 S2 의 StatusLight 와 Badge 가 함께 받는 semantic variant 다 (F19). Badge 의 `accent` 는 강조이지 상태의 뜻이 아니라 넣지 않는다. 등급이 정본이고 색은 그 결과다 (P3).
- **색 직접 지정 `color`**: 조직의 색 관행이 등급과 다를 때만 쓴다 (노란 꼬리표가 「사용 가능」). 값은 S2 Badge 의 이름 색 19 다 (F19 — 사용자 결정 5). 색을 지정해도 등급은 뜻으로 남는다 (ADR-343 의 한계 등급 · 정렬 · 화면 낭독 글자). StatusLight 가 받지 않는 다섯 (`gray` · `red` · `orange` · `green` · `blue`) 은 같은 색상의 semantic variant 로 그린다 — 대응표 하나 (breakdown §4.2).
- **상태 축이 여럿** 이면 선택지 필드가 여럿이다. 축마다 자기 라벨 · 등급 · 순서를 갖는다.
- **등급 제안**: 선택지를 만들 때 (직접 추가 · 「값에서 만들기」 · 스키마 가져오기) 닫힌 단어표가 등급을 **제안** 한다 (`pending` · `보류` → 주의, `failed` · `반려` · `불량` → 부정, `approved` · `완료` → 긍정 — Frappe `guess_style` 방식). 제안은 편집 화면에 표시될 뿐이고 사용자가 확정한 값만 저장한다. 코드 이름으로 정하면 틀리는 사례가 있기 때문이다 (CBV `reserved`).
- **비활성**: 지우는 대신 `inactive`. 이미 있는 행은 라벨 · 색을 그대로 보이고, 새 입력 (고르기 입력 · Data 격자) 의 목록에서는 빠진다. 필터 후보에는 데이터에 그 값이 있을 때만 나온다.
- **값 변경**: 선택지의 `value` 를 고치면 같은 명령에서 mock 행의 그 값을 고친다 (F20 의 key 변경과 같은 방식). API 행은 서버 값이라 고치지 않는다.
- **선택지에 없는 값**: 값 그대로 · 중립 등급으로 보이고 패널과 Publish 점검이 그 수를 낸다 (조용한 통과 금지 — 사용자 결정 8).
- **상한**: 필드당 선택지 100 (사용자 결정 4). 넘기려 하면 거절하고 「참조 표로 만들기」 (값 · 라벨 · 등급 · 색 열을 가진 collection 과 참조 필드를 한 명령으로) 를 권한다 — 대안 B 가 맞는 자리다. 100 은 검색 없이 고를 수 있는 목록의 크기이고, 외부 추론 문턱 (NocoDB 64 · Metabase 30) 보다 넉넉하다.
- **라벨과 값이 겹치지 않는다**: 한 필드 안에서 어떤 선택지의 라벨이 다른 선택지의 값과 같거나 (값 `A` 의 라벨이 `B` 이고 값 `B` 가 따로 있음), 활성 선택지 둘의 라벨이 같으면 문서 검증이 거절하고 패널이 그 자리에서 알린다 (사용자 결정 13). 비활성 선택지는 활성 선택지와 라벨이 같아도 된다 (옛 코드를 비활성으로 두고 같은 이름의 새 코드를 쓰는 흔한 경우) — 라벨로 읽을 때는 활성 쪽이다. 붙인 글자 · 화면 글자만으로 저장값을 하나로 되찾을 수 있어야 하기 때문이다. 비교는 글자로 한다 (숫자 값 `1` 과 라벨 「1」 도 겹침).
- **붙여넣기 · 글자 입력의 해석**: 글자 하나를 선택지 저장값으로 바꾸는 함수는 하나다 — 먼저 값이 그 글자와 같은 선택지를, 다음 라벨이 같은 선택지를 찾는다. 하나만 맞거나 둘이 같은 선택지면 그 값이다. 둘이 서로 다른 선택지를 가리키면 (검증을 지나지 않은 선택지 목록 — 가져오기 미리보기의 후보 등) 그 칸은 쓰지 않고 건너뛴 수와 사유 (「선택지가 둘로 읽힘」) 를 알린다. 어느 쪽도 맞지 않으면 「선택지에 없는 값」 이다.
- **정렬 · 묶기 · 조건**: 선택지 필드의 정렬은 선택지 순서, 묶음 행의 순서도 선택지 순서, 조건 편집기의 기본 비교는 「다음 중 하나」 이고 값은 저장값이다. Table 의 로컬 검색은 보이는 글자 (라벨) 를 찾는다.
- **최소 · 최대**: 선택지 필드의 최소 · 최대 · 범위는 선택지 순서로 정한다 (첫 항목 = 최소). 순서 비교 함수 `compareOptionOrder` 를 읽기 모듈이 공개하고, 정렬 · 묶음 순서 · 집계가 같은 함수를 지난다. 선택지에 없는 값은 순서 끝 (최대 쪽) 으로 세지 않고 집계에서 빼며, 뺀 수를 집계 옆에 보인다 (정렬에서만 끝에 둔다). ADR-343 의 관련 행 집계 (`max` · `min` — 「가장 급한 등급」) 가 이 함수를 읽는다.

### 5. 행마다 다른 색

세 방법을 비교했다.

| 방법                                               | 내용                                                                                                 | 문제                                                                                                                        |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| V1 허용표에 `variant` 만 넣는다                    | `variant: "{statusTone}"` — 행의 글자 값이 곧 variant 이름                                           | 서버가 variant 이름을 줘야 한다. 선택지의 등급을 읽지 못한다. 열거형 prop 에 임의 글자가 들어간다 (HC5)                     |
| V2 선택지 필드에 연결하면 자동으로만 읽는다        | Badge 의 글자가 선택지 필드 토큰 하나면 variant 를 말없이 파생                                       | 저장된 연결이 없어 왜 그 색인지 패널에 보이지 않는다. 글자와 색의 필드가 다를 수 없다. 고정 색으로 되돌리는 길이 암묵적이다 |
| V3 명시적 연결을 저장하고, 고를 때 자동으로 잇는다 | `variant` 에 필드 토큰 하나를 저장한다. 패널에서 선택지 필드를 글자로 고르면 같은 명령이 색도 잇는다 | 허용표가 내용 prop 이 아닌 것을 처음 받는다 — 대상 타입과 값 모양을 닫는다                                                  |

**V3 을 채택한다.**

- 허용표에 `variant` 를 넣되 대상은 닫힌 목록이다: Badge · StatusLight (ADR-343 이 Meter 를 한계 등급으로 더한다 — ProgressBar 는 S2 에 `variant` 가 없어 대상이 아니다). 값은 필드 토큰 **하나** 여야 한다 (글자 섞기 불가).
- 해석은 한 함수다: 선택지 필드면 그 행 값의 선택지에서 `color` → `tone` 순으로 읽어 그 컴포넌트의 variant 로 바꾼다. 선택지가 아닌 글자 필드면 값이 그 컴포넌트의 variant 이름일 때만 쓴다 (F7 의 `color` 역할과 같은 규칙). 어느 쪽도 아니면 그 노드의 기본 variant 다.
- 패널: 「항목 필드」 에서 Badge · StatusLight 의 글자를 선택지 필드로 고르면 색도 그 필드에 이어진다 (한 명령). Variant 칸은 「데이터에서: 상태」 를 보이고, 고정 값을 고르면 연결이 끊긴다 (요소 override).
- **같은 정의를 읽는 곳**: 일정 컴포넌트의 `color` 역할 (F7) 이 선택지 필드를 가리키면 선택지의 색을 읽는다. Chart 는 범주 · 계열 필드가 선택지면 그 순서 · 라벨을 쓰고, 색을 정한 선택지는 그 색으로 · 나머지는 palette 로 칠한다 (`seriesConfig` 의 색은 Chart 의 override). 표식 (막대 · 일정 · 차트 조각) 의 색은 Badge rule 의 그 variant 채움 토큰이다 — 지금 Gantt 가 읽는 표를 공용으로 올린다.
- 색만으로 뜻을 전하지 않는다: 선택지의 표시에는 늘 라벨이 있다.

### 6. 숫자 형식 · 단위 · 집계 · 코드형 글자

- **숫자 형식**: 필드 `numberFormat` — 기존 값 타입 그대로다 (F9). 읽는 곳: Table 칸 · 묶음 행의 집계 칸 · 합계 행, 행 템플릿의 글자 prop, Chart 의 축 · 툴팁 · 값 라벨 (`valueFormat: auto` 일 때), LabeledValue · NumberField · Meter · ProgressBar · Slider (값이 그 필드에 연결되고 자기 형식이 비어 있을 때). 요소의 형식이 override 다. Column 에는 형식 prop 을 composition 확장으로 더한다. Chart 축의 축약 표기는 Chart 의 것이다.
- **단위**: 필드 `unit` — 고정 글자 (`{ text: "EA" }`) 또는 같은 행의 단위 필드 (`{ fieldId }` — 값 + 단위 쌍). Intl 이 받는 단위는 `numberFormat` 의 `unit` 으로도 적을 수 있고, 한 필드에 둘을 같이 쓰면 검증이 거절한다. 단위 필드가 선택지면 라벨이 붙는다.
- **단위가 섞인 집계 — 세 상태**: 같은 행의 단위 필드 (`unit: { fieldId }`) 가 붙은 수량의 수를 접는 집계 (합 · 평균 · 중앙값 · 최소 · 최대 · 범위) 는 먼저 단위 상태를 판정한다. 판정 함수는 읽기 모듈의 `unitStateOf` 하나다. 고정 단위 (`{ text }`) 나 단위 없는 필드는 대상이 아니다 (지금 동작 그대로).
  - `single` — 수량이 있는 행들의 비어 있지 않은 단위가 정확히 하나이고, 그중 단위가 빈 행이 없음: 수 + 그 단위 (1 kg + 2 kg → 「3 kg」).
  - `mixed` — 수량이 있는 행들의 비어 있지 않은 단위가 둘 이상 (단위가 빈 행이 같이 있어도): 수 대신 「단위 섞임」 (1 kg + 2 EA · 1 kg + 2 EA + 단위가 빈 3).
  - `unknown` — 그 밖 (단위가 전부 빈 값 · 단위 하나에 단위가 빈 수량 행이 섞임 · 판정 재료가 모자람): 수 대신 「단위 확인 불가」 를 보이고 **수를 보이지 않는다** (사용자 결정 14). 같은 수가 단위 하나에서도 섞인 단위에서도 나올 수 있기 때문이다 (서버의 `{ qty: 3 }` 은 1 kg + 2 kg 일 수도, 1 kg + 2 EA 일 수도 있고, 1 kg + 단위가 빈 2 의 빈 단위는 kg 이 아닐 수 있다).
  - 판정 재료 — 세 길:
    - 로컬 집계: 수량이 있는 행들의 단위 값으로 바로 판정한다 — 수량이 빈 행의 단위는 보지 않는다. 1 kg + 2 kg + 단위가 빈 3 → `unknown` · 1 kg + 2 EA + 단위가 빈 3 → `mixed`.
    - 서버 묶음 · 계층 집계 (body group query): 지금 있는 `extendedAggregates` 선언으로는 서버가 빈 단위를 한 종류로 세는지 알 수 없어 쓰지 않는다 (수량 1 · 2 의 단위가 모두 `null` 이면 그런 서버는 `uniqueCount` 1 · `min` `null` 을 준다). 새 선언 `unitStates: true` (endpoint `querySerialization` — 이름 · 요청 형식은 ADR-342 소유) 가 있는 endpoint 에만 수량 집계 옆에 동반 집계를 싣는다 — 단위 필드의 `uniqueCount` (비어 있지 않은 값의 고유 수) · `min` · `valueCount` (대조할 행 수는 같은 범위 (`tree`) 의 행 수 (ADR-342 의 `unitRows:` — 범위 없는 묶음 행 수 `count` 는 `all` 일 때만 같다)). `valueCount` 는 비어 있지 않은 값의 수 (SQL `COUNT(col)`) 이고 ADR-342 가 집계 어휘와 로컬 평가기 `viewAggregateOf` 에 더한다 — 동반 집계 전용이라 필드 기본 집계 (집계 11 종) · Chart 대응표의 선택지가 아니다. 응답 이름은 `unitCount:<열 key>` · `unitMin:<열 key>` · `unitValues:<열 key>` 다. 판정: unitCount ≥ 2 → `mixed` · unitCount = 1 이고 unitMin 이 비어 있지 않고 unitValues = 같은 범위의 행 수 → `single` (단위 = unitMin) · 그 밖 (unitCount 0 · 응답 누락 · 수 불일치) → `unknown`. 서버 식은 로컬보다 엄격하다 — 수량도 단위도 빈 행 · 수량이 빈 행의 다른 단위도 세므로 로컬이 `single` 인 묶음이 서버에서 `unknown` · `mixed` 일 수 있다 (수를 숨기는 쪽으로만 달라진다). `unitStates` 가 없는 endpoint 는 상한 (`VIEW_LOCAL_LOAD_CAP` 10,000) 안이면 전량 로드 뒤 로컬 판정 (사유 `unitNoAggregates`), 넘으면 서버 실행 + 그 열만 `unknown` (ADR-342 HC1 의 예외).
    - 총계 객체 (`responseMapping.totalsPath` — 서버가 정하는 총계): 별개 길이다. `unitStates` · `extendedAggregates` 와 무관하게 그 객체의 단위 필드 key 값으로 판정한다 — 서로 다른 비어 있지 않은 글자 2 개 이상인 배열 → `mixed`, 비어 있지 않은 글자 또는 그런 글자 1 개뿐인 배열 → `single`, 없음 · `null` · 빈 글자 · 빈 배열 · 빈 원소 (`null` · `""`) 가 섞인 배열 → `unknown`. 총계가 이 길로 판정되면 그 열 때문에 전량 로드로 바꾸지 않는다 (행 10,000 초과 + `{ weight: 1200, unit: "kg" }` → 전량 로드 없이 「1,200 kg」).
    - 요청에 싣는 방법과 응답에서 읽는 자리는 ADR-342 가 적는다.
  - Chart 는 격자 칸에서 행이 접힐 때 그 칸이 `mixed` · `unknown` 이면 측정값을 그리지 않고 같은 문구로 안내한다 (아래 「Chart 의 묶음 집계」). 환산은 하지 않는다 (HC8).
- **기본 집계**: 필드 `aggregate` — 집계 11 종 (F5) 중 하나 또는 `"none"`. Column 의 「Group aggregate」 · 합계 행이 비어 있으면 이 값을 읽는다. 선언이 없으면 지금처럼 집계하지 않는다 — 숫자라는 이유로 합계를 기본으로 삼지 않는다 (Power BI 의 함정).
- **Chart 의 묶음 집계**: Chart 의 `budgetAggregate` (넘친 범주를 묶는 방법 — 지금 합 · 평균 · 최대 · 최소, 비우면 합) 가 비어 있으면 필드 기본 집계를 대응표 하나로 옮겨 읽는다 (사용자 결정 12). **범위는 넘친 범주를 묶을 때뿐이다** — 한 격자 칸의 여러 행은 지금처럼 Chart 가 합으로 접고 (`packages/rendering/src/chart/series.ts:275-280` · `packages/rendering/src/chart/families/category/cartesianLayers.ts:1-8`), 이 ADR 은 그 접기 방식을 바꾸지 않는다 (아래 「하지 않는 것」). 다만 그 접기도 수를 더하는 집계라 같은 제약 판정을 지난다. **판정 단위는 범주가 아니라 실제 격자 칸 — 측정값 × 범주 × 계열이다.** Chart 의 격자는 칸 (계열 × 범주) 마다 값을 더하고 (`series.ts:275-280` 의 `accumulate`), 칸의 원본 행은 `seriesCellRows` (`series.ts:493-507`) 가 같은 읽기로 준다. 형태마다: group 형태 = 값 필드 (`metric`) × 범주 × 색 필드 (`color`) 의 계열, columns 형태 = 값 필드 × 범주 (계열이 곧 값 필드), 레이어 = 레이어 값 필드 × 범주 (레이어는 색 필드로 나누지 않는다 — `cartesianLayers.ts:175-236`), 산점도 = 행이 점이라 접기가 없다 (`series.ts:244`). 시간 축은 표기가 달라도 같은 시각이면 한 범주다. 행이 둘 이상인 칸마다 `fieldAggregateRefusal(field, "sum", unitStateOf(field, 그 칸의 행))` 을 부르고, 거절 (집계 금지 · 코드형 · 단위 `mixed` · `unknown`) 인 칸이 하나라도 있으면 그 측정값 전체를 그리지 않고 같은 안내를 보인다 — 칸 일부만 비우면 그림이 틀려 보이기 때문이다 (사용자 결정 12). (A, X, 10) · (A, Y, 20) 은 칸이 둘이라 그대로 그리고, (A, X, 10) · (A, X, 20) 은 한 칸에 두 행이라 그리지 않는다. 칸마다 행이 하나면 접기가 없어 그린다. Chart 의 집합에 중앙값을 더해 합 · 평균 · 중앙값 · 최소 · 최대는 그대로 옮긴다 — 범주 값들에 걸어도 결과가 측정값과 같은 단위의 수다 (평균 · 중앙값은 범주 값의 평균 · 중앙값이지 행의 것이 아니다 — 지금 Chart 의 평균과 같은 뜻). 그 밖 (개수 · 고유 개수 · 고유 값 · 범위 · 첫 값 · 끝 값 · 적용 조건 수) 은 범주 값에 걸면 다른 종류의 값이 된다 (개수는 행 수가 아니라 묶인 범주 수, 범위 · 고유 값은 수 하나가 아니다) — 묶음이 실제로 일어날 때 Chart 는 그 측정값을 그리지 않고 「이 필드의 기본 집계는 차트 묶음에 쓸 수 없음 — Chart 의 Aggregate 를 고르세요」 를 보인다 (Aggregate 칸은 지금 Chart 패널의 넘침 설정에 있다 — `apps/builder/src/builder/panels/properties/ChartBudgetControls.tsx:216`). 범주가 넘치지 않으면 지금처럼 그린다. Chart 에 작성한 값은 기본값 위의 override 라 이긴다 — 집계 금지 필드 · 단위 `mixed` · `unknown` 은 제약이라 작성값도 풀지 못한다 (Decision 1). 필드 선언이 없는 Chart 는 지금처럼 합이다 (HC6).
- **집계 금지**: `aggregate: "none"` 과 코드형 글자는 수를 접는 집계 (합 · 평균 · 중앙값 · 최소 · 최대 · 범위) 를 받지 않는다. 패널은 그 선택지를 내지 않고, 이미 작성된 값은 실행하지 않고 「필드가 집계를 막음」 으로 낸다. 개수 · 고유 개수 · 고유 값 · 첫 값 · 끝 값은 된다.
- **코드형 글자**: 필드 `role: "identifier"` — `string` 필드에만 (형번 · 일련번호 · 재고번호 · NSN). 뜻: 숫자 형식 · 천 단위 구분을 적용하지 않고, 수 집계를 받지 않고, Table 칸은 왼쪽 맞춤이고, 정렬은 글자 순이고, 열 필터의 기본 비교는 「같음」 · 「시작 글자」 다. 숫자 필드에는 붙일 수 없다 — 숫자로 저장된 값은 앞자리 0 을 이미 잃었다. 원본이 그 값을 JSON 숫자로 주면 값 표현 `bigInt` (ADR-313 — 숫자 literal 을 글자로 읽는다) 와 `string` 타입을 쓴다.
- **감사 열**: `role: "audit"` — 서버가 쓰는 값 (등록 일시 · 수정자). 편집 칸 · 붙여넣기 · 채우기 · 행 양식의 대상이 아니고 표시 범위의 기본이 「상세에만」 · 필터 후보 아님이다. 누가 · 언제를 빌더가 채우지는 않는다 (범위 밖).

### 7. 표시 범위

- 필드 `visibility`: `list` (기본 — 목록에 보임) · `detail` (상세에만) · `hidden` (숨김). 필드 `filterable` (필터 후보 여부 — 비우면 `list` · `detail` 은 후보, `hidden` · 감사 열은 아님).
- **만들 때 읽는 곳** (그 뒤는 작성자의 노드다): 빠른 연결의 Table 열 — `list` 필드는 열, `detail` 필드는 「Hidden by default」 열 (사용자 결정 10), `hidden` 필드는 열 없음. Table 「Detail row」 의 기본 내용 = `detail` 필드.
- **읽을 때마다 읽는 곳**: 필터 바의 필드 목록 (후보인 필드 − 작성자가 숨긴 것 + 작성자가 직접 켠 것), 열 선택 메뉴 · 필드 피커의 순서 (`hidden` 은 접힌 묶음), AI 도구.
- 숨김은 보안이 아니다 — 응답에는 그 값이 그대로 있다. 패널 문구에 적는다.

### 8. Table 이 읽는 방식

- **칸 표시 분류** 는 값만 보던 것 (F4) 에서 필드 정의 + 값으로 넓힌다. 닫힌 종류: 글자 · 숫자 (형식 · 단위) · 선택지 (라벨 · 등급 · 색) · 여러 선택지 (칩) · 코드형 글자 · 참조 (대상 제목) · 목록 (지금의 `tags`). 필드 정의가 없는 값은 지금의 분류 그대로다.
- **`Column.columnKind` 와 합치지 않는다.** `columnKind` (text · timeline) 는 「이 열이 시간축인가」 의 구조 스위치다 — 시간축 열은 필드 하나의 표시가 아니라 행의 기간을 그린다. 칸 표시 분류는 필드에서 파생되고 Column 이 작성하지 않는다.
- **열 기본값**: Column 의 `align` · 「Group aggregate」 · 형식이 비어 있으면 필드에서 읽는다 (숫자 = 끝 맞춤, 코드형 · 글자 · 선택지 = 시작 맞춤, 집계 = 필드의 기본 집계). 정렬 순위는 필드 종류를 따른다 (선택지 = 선택지 순서).
- **상태 칸의 모양**: 선택지 칸은 글자 (라벨) 가 기본이고, 등급 · 색이 있는 선택지 필드는 칸 안에 StatusLight 노드 (글자와 `variant` 가 그 필드에 연결 — Decision 5) 를 둔다. 빠른 연결이 그렇게 만들고, Column 의 「Cell display」 명령 (글자 · StatusLight · Badge) 이 칸 템플릿을 바꾼다 — 「Editable」 이 칸의 노드를 바꾸는 것과 같은 방식이다 (F10). 새 그리기 코드가 없고 모양은 StatusLight · Badge rule 이 정본이다 (사용자 결정 6).
- **열 필터 · 필터 바의 후보 값**: 선택지 필드의 후보는 선택지 목록이다 (순서 · 라벨 · 비활성 규칙). 불러온 행에만 의존하던 후보 (F14) 가 서버가 쪽을 나누는 표에서도 전부 나온다. 행 수는 지금처럼 불러온 행 또는 서버가 답한 수다.
- **편집 칸 입력기**: 「Editable」 이 만드는 입력은 필드가 정한다 — 선택지 = Select (항목 = 활성 선택지, 지금 값이 비활성이면 그것도), 숫자 = NumberField (필드 형식), 나머지 = TextField (지금). 코드형 글자는 TextField 이고 붙여넣기 · 채우기 (ADR-317) 가 숫자로 바꾸지 않는다. 감사 열 · 계산 필드는 편집 대상이 아니다.
- **선택지 목록에 연결**: 고르기 입력 (Select · ComboBox · RadioGroup · ListBox · TagGroup) 의 항목을 한 필드의 선택지에 연결할 수 있다 — 연결의 새 원본 종류 하나다 (breakdown §5). 편집 칸의 Select 와 Form 의 상태 필드가 같은 것을 읽고, 선택지를 고치면 모든 입력이 따라간다.

### 9. 가져오기 — OpenAPI `enum`

- 글자 · 숫자 속성의 `enum` 은 미리보기에서 선택지 후보가 된다 — 값 목록이 `options` 의 `value` 로 들어가고 순서는 문서 순서다. 라벨은 OpenAPI 에 없으므로 비워 두고 (값이 라벨), `x-enum-descriptions` · `x-enum-varnames` 가 있으면 라벨 후보로 읽는다. 등급은 단어표가 제안한다 (Decision 4).
- 값이 둘인 `Y` / `N` 류는 지금처럼 참 · 거짓 후보가 먼저다 (F11). 값이 상한을 넘으면 선택지로 만들지 않고 보고에 적는다.
- 확정은 미리보기에서 사용자가 한다 (ADR-313 Decision 7 「자동으로 확정하지 않는다」 그대로 — 사용자 결정 9). 범위 · `pattern` · 길이는 지금처럼 보고만 한다.

### 10. AI 도구 전달 (선택 기능)

- `get_collection` 이 필드의 선택지 (값 · 라벨 · 등급 · 비활성) · 형식 · 단위 · 기본 집계 · 역할 · 표시 범위와 표의 제목 필드를 싣는다. 선택지는 상한 (100) 이 그대로 응답 상한이다.
- AI 가 쓰는 길 (`propose_data_change`) 은 같은 편집 op 를 쓰므로 새 속성을 받는다. 표 생성 spec 은 선택지 · 형식 · 역할을 선택 항목으로 받는다.
- 폐쇄망에서 AI 가 없어도 이 ADR 의 모든 기능이 동작한다 (HC1). AI 는 정의를 읽고 제안할 뿐이다.

### 하지 않는 것

- **단위 환산 · 기본 단위 합계 · 현재고 · 상태 전이 통제 · 수명 누적 · 감항 판정 · 서명**: 서버 몫이다 (HC8). 빌더는 서버 값을 읽어 일관되게 보인다.
- **선택지 사이의 전이 규칙** (어느 상태에서 어느 상태로 갈 수 있는가): 서버가 거절하고 빌더는 그 응답을 보인다.
- **선택지의 번역** (라벨의 언어별 값): 사이트 번역 주제와 함께 다룬다. 이 ADR 의 라벨은 한 벌이다.
- **자유 색 (hex)**: Badge · StatusLight 의 색은 rule 의 variant 다 (HC5).
- **날짜 표시 형식**: 날짜 필드의 표시는 지금 그대로다 — 이번 조사에서 요구가 나오지 않았다.
- **범위 · `pattern` · 길이 제약의 저장**: ADR-313 사용자 결정 4 그대로 보고만 한다.
- **Table 칸의 조건부 서식** (값 범위로 칸 색을 바꾸는 규칙): 값 대비 한계는 ADR-343 이다.
- **Chart 격자 칸 안 접기를 필드 기본 집계로 바꾸기**: 한 칸 (측정값 × 범주 × 계열) 의 여러 행은 지금처럼 합이다 (HC6 — 선언이 있어도 접기 방식은 그대로). 필드 기본 집계가 평균인 측정값도 칸 안에서는 합이라, 평균을 원하면 데이터를 칸마다 한 행으로 주거나 Chart 의 값 필드를 계산 필드로 둔다. 제약 (집계 금지 · 단위 섞임) 은 이 접기에도 칸 단위로 걸린다 (Decision 6).

### 범위 밖

- 가져오기 규칙 추론 (이름 접미사 `_ID` · `_CD` + `_NM` · `_YN`, 감사 열 제외) 과 표 단위 동작 (실행 조건 · 확인창) 은 후속이다 — 아래 「후속 방향」.
- 로그인 · 역할 · 현재 사용자 · Publish 인증 값 주입 · 변경자 기록은 별도 주제다 (이번 세 ADR 의 범위가 아니다. 코드 대조에서 없음으로 확인).
- 계층 합계 · 서버 조회 형식은 ADR-342, 역방향 · 기간 · 관련 행 집계 · 한계 표시는 ADR-343 이다.

### 후속 방향

- **가져오기 규칙 추론** (AI 없이 규칙으로): 표본 값의 고유 수가 적은 글자 열 → 선택지 후보, `_CD` + `_NM` 쌍 → 코드가 값 · 이름이 라벨인 선택지 후보, `_YN` → 참 · 거짓 (지금 값 기반 감지를 이름으로 보강), `_ID` → 대상 표가 하나로 정해질 때만 참조 후보, 등록 · 수정 일시와 등록자 이름 열 → 감사 열 후보, 13 자리 숫자 · 형번 모양 → 코드형 글자 후보.
- 모두 **후보** 다 — 미리보기에서 사용자가 확정하고, 저장되는 것은 이 ADR 의 필드 속성이다. 추론기는 이 ADR 의 schema 를 쓰기만 한다.
- 전자정부 프레임워크의 공통코드 표를 가져오면 「참조 표로 만들기」 (Decision 4) 와 같은 모양의 collection 으로 받는다.
- **표 단위 동작**: collection 에 「이 표의 행으로 할 수 있는 일」 (이름 · 실행 조건 · 확인 문구 · 호출할 endpoint) 을 선언하고 Table 의 행 메뉴 · ActionBar · 상세 페이지 버튼이 그것을 읽는다. 조건은 선택지 값 (「상태가 사용 가능일 때만」) 으로 적는다 — 이 ADR 의 선택지가 그 어휘다.
- 여러 행 동작의 평가 규칙 (모든 행이 조건을 통과해야 하는지 · 통과한 행만 실행하는지) 을 명시한다 — ServiceNow 는 첫 행만 평가해 문제가 됐다.
- 둘 다 별도 ADR 로 다룬다. 이 ADR 은 그 ADR 들이 읽을 정의 (선택지 · 역할 · 표시 범위) 를 먼저 둔다.

### 위험 수용 근거

- D 의 기술 MEDIUM 은 문서 schema 를 넓히는 익숙한 일이다 — `encoding` (ADR-313) · `formula` (ADR-291) · `keyField` 가 같은 경로 (zod · 적용기 · 검증 · 투영) 를 이미 지났고, G1 이 그 경로 전체의 왕복을 본다.
- 유지보수 MEDIUM 은 「필드 정의를 직접 해석하는 소비자」 한 가지 문제이고 정적 게이트 하나 (G2) 로 막는다. ADR-338 이 대상 읽기를 `fieldReferenceOf` 하나로 모은 것과 같은 방법이다.
- 성능 MEDIUM 은 선택지 색인 조회 (값 → 순서 · 라벨, 상한 100) 와 그리는 행의 숫자 형식이다. G4 가 재고, 넘으면 순위 캐시 (지금 정렬이 쓰는 열 순위 캐시 — `sortOrder.ts:137-153`) 에 얹는다.
- 선행 결정 세 건의 변경 (HC7) 은 뜻을 뒤집지 않고 규칙을 한 곳으로 옮기는 것이며 사용자 결정 목록에 확인 항목으로 올렸다.

### 기각 사유

- **A 기각**: 뜻의 사본이 요소 수만큼 생기고 고친 것이 일부에만 반영된다. 집계 금지 · 단위 섞임을 막을 자리가 없다. 핵심 가치 「데이터에 한 번 정해 두면 모든 화면이 읽는다」 와 반대다.
- **B 기각**: 등급 · 색 · 순서 · 비활성이 약속된 열 이름이 되어 검증할 수 없고, 상태 축마다 표를 먼저 만들어야 한다. 숫자 형식 · 집계 · 제목 · 표시 범위는 풀리지 않는다. 다만 값이 많은 코드에는 맞는 방식이라 상한 초과 때의 유도로 남긴다.
- **C 기각**: 연결 대상이 둘이 되고 읽는 자리마다 되돌리는 층이 필요하다. 사용자 원칙 (기존 `CollectionEntry` 를 넓힌다 · 별도 온톨로지 층을 쓰지 않는다) 과 어긋난다. 분석 도구의 방식이고 비개발자가 화면을 만드는 도구의 방식이 아니다.

> 구현 상세: [341-data-field-semantics-title-choice-format-breakdown.md](../design/341-data-field-semantics-title-choice-format-breakdown.md)

### 사용자 결정 14 건 (execute-adr 가 해당 Phase 에서 묻는다)

1. **선택지의 저장 모양** (Phase 1): **확정 2026-12-13 = 권장안 (사용자 답).** 권장 = 글자 · 숫자 필드의 `options` 속성 (타입은 그대로, 패널에는 「선택지」 로 보임). 사유 — 값 타입을 쓰는 기존 코드 (조건 비교 · 정렬 · 값 표현 · AI 표 spec) 가 그대로 맞고 숫자 코드가 숫자로 비교된다. 반대안: 새 타입 `choice` — 타입 하나로 판정이 쉽지만 타입을 보는 자리 전부에 분기가 생기고 숫자 코드의 값 타입을 따로 적어야 한다.
2. **제목 필드를 정하지 않았을 때의 이름 순서** (Phase 2): **확정 2026-12-13 = 권장안 (사용자 답).** 권장 = `title` → `name` → `label` (ADR-339 Decision 2 그대로 — 상세 페이지 결과가 바뀌지 않는다). 반대안: `name` → `title` → `label` (react-admin · Odoo 등 다수 제품의 순서). 어느 쪽이든 Data 격자의 참조 칸은 「첫 글자 필드」 에서 이 규칙으로 바뀐다 (ADR-338 사용자 결정 4 의 변경 확인).
3. **글자 자리의 `{필드}` 가 보이는 값** (Phase 3): **확정 2026-12-13 = 권장안 (사용자 답).** 권장 = 표시값 (선택지 = 라벨, 숫자 = 형식 적용, 참조 = 대상 제목) — 한 번 정한 뜻이 Text · Badge 에도 그대로 나온다. 반대안: 저장값 그대로 두고 라벨은 `{필드.label}` 로 명시 (지금 문서의 결과가 하나도 바뀌지 않지만, 사용자가 자리마다 고른다).
4. **선택지 수 상한** (Phase 1): **확정 2026-12-13 = 권장안 (사용자 답).** 권장 = 100. 반대안: 64 (NocoDB 의 추론 문턱과 맞춤) · 250 (ISO 국가 목록이 들어간다 — 고르기 입력에 검색이 필요해진다).
5. **색 직접 지정의 값 집합** (Phase 1): **확정 2026-12-13 = 권장안 (사용자 답).** 권장 = S2 이름 색 19 (테마 · 어두운 모드 · 대비를 rule 이 보장). 반대안: 자유 색 (조직 표준 색을 정확히 — Badge · StatusLight 에 rule 밖의 칠이 생겨 D3 정본이 깨진다).
6. **Table 의 상태 칸 기본 모양** (Phase 5): **확정 2026-12-13 = 권장안 (사용자 답).** 권장 = 등급 · 색이 있는 선택지 필드는 StatusLight (S2 문서가 StatusLight 를 범주 · 라벨의 색 표시로 적는다 — 점 + 글자라 열 폭이 글자와 같다), 없으면 글자. 반대안: Badge (Airtable · Notion 식 색 알약 — 열이 넓어진다) · 늘 글자 (색은 작성자가 따로 넣는다).
7. **집계 금지 · 단위 섞임이 요소 설정을 이기는가** (Phase 4): **확정 2026-12-13 = 권장안 (사용자 답).** 권장 = 필드의 제약이 이긴다 (틀린 수가 화면에 나오지 않는다). 반대안: 요소가 override 할 수 있고 패널이 경고만 한다 (우선순위 규칙이 하나로 단순하지만 일련번호의 합계가 나올 수 있다).
8. **선택지에 없는 값** (Phase 3): **확정 2026-12-13 = 권장안 (사용자 답).** 권장 = 값 그대로 · 중립 등급으로 보이고 수를 알린다 (서버가 새 코드를 더해도 화면이 깨지지 않는다). 반대안: 「알 수 없음」 으로 바꿔 보인다 (원래 값이 가려진다) · 그 행을 뺀다.
9. **OpenAPI `enum` 을 선택지로** (Phase 6): **확정 2026-12-13 = 권장안 (사용자 답).** 권장 = 미리보기에서 「선택지」 가 기본으로 선택되고 사용자가 확정한다 (ADR-313 사용자 결정 4 를 enum 에 한해 바꾼다). 반대안: 지금처럼 보고만 하고, 사용자가 켜야 선택지가 된다.
10. **「상세에만」 필드의 Table 열** (Phase 5): **확정 2026-12-13 = 권장안 (사용자 답).** 권장 = 「Hidden by default」 열로 만든다 (최종 사용자가 열 선택 메뉴에서 켤 수 있다). 반대안: 열을 만들지 않는다 (표가 가볍지만 켜려면 작성자가 열을 더해야 한다).
11. **필터 바의 기본 목록** (Phase 5): **확정 2026-12-13 = 권장안 (사용자 답).** 권장 = 필터 후보인 필드만 (숨김 · 감사 열이 빠진다 — ADR-320 사용자 결정 8 「기본은 모든 필드」 의 변경. 선언이 없는 표는 지금과 같다). 반대안: 지금처럼 모든 필드, 표시 범위는 Table 열에만 쓴다.
12. **Chart 가 옮길 수 없는 필드 기본 집계 · 격자 칸 접기의 제약** (Phase 4 — 넘친 범주의 묶음과 격자 칸 안의 합): **확정 2026-12-13 = 권장안 (사용자 답).** 권장 = Chart 의 묶음 집계에 중앙값을 더하고 (합 · 평균 · 중앙값 · 최소 · 최대), 필드 기본 집계가 그 다섯이면 Chart 가 그대로 쓰고, 그 밖 (개수 · 고유 개수 · 고유 값 · 범위 · 첫 값 · 끝 값 · 적용 조건 수) 은 묶음이 일어날 때 Chart 가 그 측정값을 그리지 않고 Chart 의 Aggregate 를 고르라고 안내한다 (Chart 에 작성한 값이 있으면 그것). 사유 — 필드가 고른 방법과 다른 방법으로 묶인 수가 말없이 그려지지 않고, 고칠 자리가 안내 문구에 있다. 반대안: 대응이 없으면 Chart 기본 (합) 으로 되돌아간다 — 차트는 늘 그려지지만 평균으로 묶여야 할 값 (온도 · 단가) 이 합으로 묶여 틀린 수가 말없이 보인다. 칸 접기의 제약 (집계 금지 · 코드형 · 단위 `mixed` · `unknown` 인 측정값이 한 격자 칸 — 측정값 × 범주 × 계열 — 에서 두 행 이상 합으로 접힘): 권장 = 그런 칸이 하나라도 있으면 그 측정값 전체를 그리지 않고 안내한다 — 칸 일부만 비면 빈 칸이 0 이나 값 없음으로 읽혀 그림이 틀려 보인다. 반대안: 접힌 칸만 비우고 나머지 칸은 그린다 — 보이는 값은 많지만 왜 비었는지 그림만으로는 알 수 없다.
13. **선택지의 라벨 · 값 겹침과 붙여넣기 해석** (Phase 1 · 5): **확정 2026-12-13 = 권장안 (사용자 답).** 권장 = 선언 단계에서 막는다 — 한 필드 안에서 라벨이 다른 선택지의 값과 같거나 활성 선택지끼리 라벨이 겹치면 문서 검증이 거절하고 패널이 그 자리에서 알린다 (비활성 선택지와의 라벨 겹침은 허용하고, 라벨로 읽으면 활성 쪽이다). 그래도 남는 경로 (검증 전의 가져오기 후보 등) 에서 붙인 글자가 값 · 라벨로 서로 다른 선택지를 가리키면 그 칸 쓰기를 건너뛰고 사유를 알린다. 사유 — 붙인 「B」 가 어느 값인지 사람이 고를 수 없는 상태를 만들지 않는다. 반대안: 거절 없이 늘 값 우선으로 해석한다 — 건너뛰는 칸이 없지만 라벨 「B」 를 복사해 붙인 사용자에게 다른 선택지의 값이 말없이 저장된다.
14. **단위를 판별할 수 없는 집계** (Phase 4): **확정 2026-12-13 = 권장안 (사용자 답).** 권장 = 단위가 하나라고 증명될 때만 수 + 단위를 보인다 — 수량이 있는 행들의 비어 있지 않은 단위가 정확히 하나이고 그중 단위가 빈 행이 없을 때 (서버 집계는 `unitStates` 동반 집계의 단위 값 수가 묶음의 행 수와 같을 때 — 로컬보다 엄격해 수를 숨기는 쪽으로만 달라진다, 총계 객체는 빈 원소 없는 단위 하나일 때). 비어 있지 않은 단위가 둘 이상이면 빈 행이 있어도 「단위 섞임」, 그 밖은 수 대신 「단위 확인 불가」 를 보이고 수를 감춘다 (`unknown`). `unitStates` 가 없는 endpoint 는 상한 안이면 전량 로드해 로컬로 판정한다. 사유 — 단위가 섞였거나 빈 합이 단위 하나의 합처럼 읽히지 않는다. 반대안: 수는 보이고 옆에 「단위 확인 불가」 표식을 단다 — 정보는 남지만 서버가 단위 열을 주지 않는 표에서는 섞인 합이 늘 수로 보인다. 다른 반대안: 단위가 빈 행은 빼고 남은 단위로 판정한다 (1 kg + 단위가 빈 2 → 「3 kg」) — 수가 더 자주 보이지만 빈 단위가 다른 단위일 수 있다.

## Risks

| ID  | 위험                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 심각도 | 대응                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R1  | 표시값이 저장 · 편집 · 전송 · 조건 비교에 섞인다 — 라벨이나 형식 적용 글자가 서버로 간다 (`catalog/resolution/resolver.ts:1213 · 4107 · 5222` 의 행 값 바인딩, `catalog/runtime/collectionStore.ts`, `interactions/valueRef.ts` 의 `!item`, `collections/view/serialize.ts` 의 조건 직렬화)                                                                                                                                                                                                                                      |  HIGH  | G3 — 값 자리 판정표 + 선택지 · 형식 필드가 있는 행의 편집 · 저장 · `callEndpoint` body · 보기 조건 요청에 표시값 0 (단위 + 원복 RED)                                                                                                                                                                                                                                                                                                                                                                                     |
| R2  | 소비자 한 곳이 필드 정의를 읽지 않거나 직접 해석해 표면마다 값이 갈린다 — Canvas ≠ DOM, Table ≠ Chart ≠ 필터 후보 (`collections/cellValue.ts:49-65`, `catalog/runtime/catalogTableController.ts:2383-2394`, `catalog/runtime/filterBarFields.ts:24-62`, `catalog/bindings/Chart.binding.ts:1641`)                                                                                                                                                                                                                                |  HIGH  | G0 소비자 목록 확정 (breakdown §3) · G2 읽기 모듈 밖에서 필드 의미 속성 직접 읽기 0 (정적) · G5 live 세 표면 대조                                                                                                                                                                                                                                                                                                                                                                                                        |
| R3  | 새 속성이 편집 경로 한 곳에서 사라진다 — op zod · 적용기 · inverse · 문서 검증 · 정규화 · Preview 투영 · Code 보기 · 프로젝트 가져오기 (`schemas/dataChange.ts:99-130`, `apps/builder/src/builder/stores/utils/dataChange.ts:727-790`, `catalog/document/validation.ts:640-662`, `catalog/runtime/catalogData.ts:101-105`)                                                                                                                                                                                                       |  HIGH  | G1 — 모든 속성의 왕복 (설정 → undo → redo → 저장 → 다시 열기 → 프로젝트 내보내기 · 가져오기 → Code 보기 Apply) 에서 값 보존, 필드 삭제 · 선택지 값 변경의 딸린 값 (원복 RED)                                                                                                                                                                                                                                                                                                                                             |
| R4  | 집계 금지 · 단위 섞임이 한 경로에서 뚫린다 — 묶음 행 (`catalog/runtime/tableGroupRows.ts:126-129`) · 합계 행 · Chart 격자 칸 안 합 접기 (`packages/rendering/src/chart/series.ts:275-280` · `packages/rendering/src/chart/families/category/cartesianLayers.ts:209-236`) · Chart `budgetAggregate` (`packages/rendering/src/chart/presentation.ts:738` 이 합 · 평균 · 최대 · 최소 밖을 거절) · 서버 집계 (응답의 수만으로는 단위를 판별할 수 없고, 빈 단위를 한 종류로 세는 서버의 `uniqueCount` 1 은 단위 하나의 증명이 아니다) |  MED   | G4 — 집계가 나오는 자리 넷에서 같은 판정 함수 (`unitStateOf` · `fieldAggregateRefusal`), `mixed` · `unknown` 에서 수 0. Chart 는 격자 칸 (측정값 × 범주 × 계열) 단위로 판정한다. 서버 집계는 `unitStates` 선언 endpoint 에서만 동반 집계 (단위 `uniqueCount` · `min` · `valueCount` + 같은 범위의 행 수 `unitRows:`) 로 판정하고 (ADR-342), 선언 없는 endpoint 는 상한 안에서 로컬 판정 · 넘으면 그 열만 `unknown`. 총계 객체는 빈 원소가 섞이면 `unknown`. Chart 는 대응표 밖의 필드 기본 집계를 Chart 에 넘기지 않는다 |
| R5  | 선택지 필드의 정렬 · 묶기 · 후보 값과 그리는 행의 숫자 형식 비용                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |  MED   | G4 측정 (HC2). 넘으면 열 순위 캐시에 얹는다                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| R6  | 선행 결정 세 건의 변경이 기존 문서의 결과를 바꾼다 (참조 칸 이름 · 필터 바 목록)                                                                                                                                                                                                                                                                                                                                                                                                                                                 |  MED   | 선언이 없으면 같다 (HC6) 를 G2 · G5 의 회귀 시험으로 고정 (ADR-338 · 339 · 320 의 기존 시험 · live 하니스 그대로 통과). 사용자 결정 2 · 9 · 11                                                                                                                                                                                                                                                                                                                                                                           |
| R7  | 행 값이 그 컴포넌트가 받지 않는 `variant` 를 낸다 (StatusLight 에 `red`)                                                                                                                                                                                                                                                                                                                                                                                                                                                         |  MED   | 대응표 하나 + 설치된 S2 타입과의 대조 시험 (`d2S2Alignment.static.test.ts` 가 읽는 같은 타입) — 모든 등급 · 이름 색 × 대상 컴포넌트                                                                                                                                                                                                                                                                                                                                                                                      |
| R8  | 로컬 정렬 (선택지 순서) 과 서버 정렬 (코드 순서) 의 결과가 다르다                                                                                                                                                                                                                                                                                                                                                                                                                                                                |  LOW   | 서버가 정렬하는 표는 서버 순서 그대로다 (빌더가 순서를 다시 만들지 않는다). 패널이 알린다. 요청에 순서를 싣는 것은 ADR-342 의 조회 형식                                                                                                                                                                                                                                                                                                                                                                                  |
| R9  | 선택지 값을 고쳐도 API 행은 옛 값이다 → 「선택지에 없는 값」                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |  LOW   | 수를 알린다 (Decision 4). 서버 값이 정본이다                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| R10 | 세 ADR 이 같은 시각에 쓰여 이름 · 계약이 어긋난다 (342 · 343 이 「선택지 타입」 으로 적었을 수 있다)                                                                                                                                                                                                                                                                                                                                                                                                                             |  MED   | 이 ADR 의 읽기 함수 이름 (breakdown §4) 을 계약으로 삼고, 메인이 세 문서를 맞춘다. 342 · 343 은 필드 속성을 직접 읽지 않는다 (G2 의 정적 게이트가 같이 막는다)                                                                                                                                                                                                                                                                                                                                                           |
| R11 | 숨김 필드를 보안으로 잘못 이해한다                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |  LOW   | 패널 문구 · 문서에 「응답에는 값이 있다」 를 적는다                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

## Gates

측정 5 질문 (`measurement-validity.md`): 대상 = 실제 Builder 문서 (산업 자산 모양의 표 — 부품 · 상태 축 셋 · 수량 + 단위 · 일련번호) 와 ADR-284 G4 와 같은 조건의 합성 데이터 (규모 부하 전용). 불리 케이스 = 선택지에 없는 값 · 비활성 값 · 단위가 섞인 묶음 · 숫자 모양 식별자 · 선택지 100 개 · 서버가 쪽을 나누는 표 · 선언이 없는 표. 대조군 = 같은 표의 선언 없는 판 (변경 전후 같은 입력). oracle = 값은 손으로 적은 작은 표의 기대값, variant 는 설치된 S2 타입, 화면은 Preview · Publish 의 실제 DOM 과 Canvas record 를 따로 읽는다.

| Gate | 시점      | 통과 조건                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | 실패 시 대안                                          |
| ---- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| G0   | Phase 0   | 소비자 목록 (breakdown §3) 과 편집 경로 목록 (§3a) 을 코드와 다시 대조 · 미확인 항목 (§8) 확정 · 기준선 (HC2 의 대조군 — 선언 없는 표의 정렬 · 묶기 · 후보 값 p95, 선언 없는 문서의 Canvas · Preview 결과 스냅샷) · ADR-342 · 343 과 이름 대조                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 목록이 1.5 배 이상 늘면 breakdown 을 고치고 사후 보고 |
| G1   | Phase 1   | R3 — 새 속성 전부의 왕복 보존 (설정 · undo · redo · 저장 · 다시 열기 · 내보내기 · 가져오기 · Code 보기) · 문서 검증의 거절 (중복 값 · 상한 초과 · 타입이 다른 값 · 숫자 필드의 코드형 · 형식과 단위의 이중 선언 · 없는 제목 필드 · 객체 필드의 `children` 에 없는 `titleField` · 라벨이 다른 선택지의 값과 같음 — 값 `A` 라벨 「B」 + 값 `B` 라벨 「완료」 · 라벨이 겹침) · 필드 삭제가 제목 필드를 지움 · 선택지 값 변경이 mock 행을 고침 · 원복 RED                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | —                                                     |
| G2   | Phase 2·3 | R2 — 읽기 모듈 밖에서 필드 의미 속성 직접 읽기 0 (정적, 허용 목록 = 편집기 · 검증) · 제목 필드 한 함수 (세 추정 자리의 시험) · 객체 칸 `{ title: "부품 A", label: "A-01" }` 이 `children` schema 만 있으면 「A-01」 (지금과 같음), 객체 필드의 `titleField` 가 `title` 이면 「부품 A」 · 표시값 한 함수를 Canvas · 세션이 같이 지남 (정적) · HC6 — 선언 없는 문서의 결과가 G0 스냅샷과 같음 · ADR-338 · 339 의 기존 시험과 live 하니스 그대로 통과                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | —                                                     |
| G3   | Phase 3   | R1 — 선택지 · 형식 · 단위 필드가 있는 행을 Preview 에서 편집 · 저장 → store 행 · 요청 payload 에 표시값 0 · 규칙 `!item.<필드>` 는 저장값 · 보기 조건의 요청 파라미터는 저장값 · 값 자리 prop (`value` · `href`) 은 저장값 · R7 — 모든 등급 · 이름 색 × Badge · StatusLight 의 variant 가 설치된 S2 타입 안 · 원복 RED                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | —                                                     |
| G4   | Phase 4·5 | R4 — 묶음 행 · 합계 행 · Chart (격자 칸 안 합 접기 포함 — 집계 금지 숫자 필드를 측정값으로, 같은 계열 두 행 (A, X, 10) · (A, X, 20) → 그리지 않음 + 안내, 다른 계열 한 행씩 (A, X, 10) · (A, Y, 20) → 그림, 범주마다 한 행 → 그림) · 편집 격자에서 집계 금지 필드의 수 집계 0, 단위가 섞인 묶음의 수 0 (같은 판정 함수 — 정적) · 단위 세 상태: 로컬 1 kg + 2 kg → `single` 「3 kg」 · 1 kg + 2 EA → `mixed` · 1 kg + 2 EA + 단위가 빈 3 → `mixed` · 1 kg + 2 kg + 단위가 빈 3 → `unknown`, 서버 응답 `{ qty: 3 }` 에 단위가 없음 → `unknown` (수 0) · 수량 1 · 2 의 단위가 모두 `null` → 서버 `uniqueCount` 1 · `min` `null` 이어도 `unknown` · 단위 `['kg', null]` (기존 집계로는 `uniqueCount` 1 · `min` `kg`) → `unitStates` 동반 집계 unitValues 1 ≠ 행 수 2 → `unknown` · (1, kg) · (수량 빔, kg) · (2, 단위 빔) → 서버 unitValues 2 ≠ 행 수 3 → `unknown` · 로컬도 `unknown` · unitCount 1 · unitMin `kg` · unitValues 2 = 행 수 2 → `single` · 총계 객체 단위 `[null]` → `unknown` · 총계 `{ weight: 1200, unit: "kg" }` + 행 10,000 초과 → 전량 로드 없이 「1,200 kg」 · Chart: 필드 기본 집계 중앙값 + Chart 집계 미작성 → 중앙값으로 묶임 (`budget.aggregate.invalid` 0) · 필드 기본 집계 개수 + 미작성 + 범주가 넘치는 크기 → 측정값을 그리지 않고 안내 (넘치지 않으면 그대로 그림) · 필드 선언 없는 Chart 는 합 (기존 `adr211Overflow.test.ts` 그대로) · 선택지 최소 · 최대 = 선택지 순서 (첫 항목 최소), 선택지에 없는 값은 빼고 그 수를 냄 · 붙여넣기 해석 함수 (`fieldOptionOfText` 단위 시험 — 검증을 지난 문서에서는 이 목록이 생기지 않으므로 함수에 직접 넣는다): 값 `A` 라벨 「B」 + 값 `B` 라벨 「완료」 에 「B」 → 건너뜀 (사유 「선택지가 둘로 읽힘」), 「완료」 → `B`, 「A」 → `A` · R5 — 10,000 행 선택지 필드 정렬 · 묶기 · 후보 값 증분 p95 ≤ 16 ms (대조군 = 선언 없는 같은 표, 4x CPU throttle 환산 병기) · 코드형 글자가 붙여넣기 · 채우기 · 정렬에서 글자로 유지 (앞자리 0 · 13 자리) | 증분 p95 > 16 ms → 열 순위 캐시에 얹은 뒤 다시 잰다   |
| G5   | Phase 6   | live (실제 Builder): 부품 표에 제목 필드 · 상태 선택지 둘 · 수량 + 단위 · 일련번호를 정하고 Table · GridList · Chart · 필터 바 · 상세 페이지를 놓음 → Canvas · Preview · Publish 가 같은 라벨 · 색 · 형식 → 선택지 라벨과 순서를 고치면 다섯 곳이 따라감 → 요소 override 가 이기고 지우면 필드 정의로 돌아옴 → OpenAPI `enum` 가져오기 → page error 0 · `pnpm codex:preflight` · `pnpm docs:stale-symbols` 통과                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | —                                                     |

### Live Exercise

실제 Builder (dev 5173 · Playwright · 프로젝트 「ADR341 live」) 에서 Phase 마다 확인한 것을 종결 때 하나로 묶는다. 근거: breakdown §10 각 Phase 의 live 줄 · `apps/builder/scripts/adr341-live.mjs` (가져오기, 3 PASS) · `.agent/runs/20261213-adr341/` (로컬 전용).

- **Phase 1 · 2 (저장 · 제목 필드)**: Data 패널에서 상태를 「Choice」 로 바꾸고 선택지 라벨 · 등급을 정하면 mock 행이 따라 바뀌고, 겹치는 라벨은 안내 + 문서 무변경, 제목 필드 켬 · ⌘Z · ⇧⌘Z, 새로고침 뒤 문서 그대로. 제목 필드를 `slug` 로 켜면 격자의 참조 칸이 「Alpha」 → 「alpha-slug」.
- **Phase 3 (표시 · 색)**: key 바인딩 frame 안 Text · Badge · StatusLight 가 라벨 · 단위 · 색을 읽고 (Canvas record), 「Preview」 가 연 Publish 탭의 DOM 도 같은 `data-variant` · 글자 — Canvas · Publish 일치.
- **Phase 4 (집계 · Chart)**: 단위 짝 수량 표를 묶으면 Canvas 묶음 행 = 「3.3 kg」 · 「Mixed units」 이고 Preview DOM 도 같은 글자, Chart 는 금지 필드 · 같은 칸 두 행에서 「Check chart settings」, 계열을 나누면 막대를 그린다.
- **Phase 5 (정렬 · 편집 · 표시 범위)**: Preview 에서 선택지 필드의 머리글 정렬이 선택지 순서 (Working · Open · Open · Done), 같은 필드에 `options` 로 연결한 Select 의 항목이 선택지.
- **Phase 6 (이번 종결)**: (1) OpenAPI `enum` 가져오기 — 미리보기 열 표가 `status` = 「String · Choices (3)」 · `level` = 「Number · Choices (3)」 · `use` (`Y` / `N`) · `big` (101 개) = 「String」, 「Not imported」 에 `big enum`; 만들면 문서에 `status` 선택지 = OPEN 「접수」 informative · WORKING 「작업 중」 · DONE 「완료」 positive (문서 순서), `level` = 3 · 1 · 2, `use` · `big` 은 선택지 없음. (2) 같은 표에 Table · GridList 를 연결하면 Canvas 칸 = 「Open item」 · 「Finished」 · 선택지에 없는 값 「ZZZ」 그대로, Preview DOM 도 같고, 선택지 라벨 · 순서를 고치면 Canvas 와 Preview 가 같이 「Still open」 · 「Closed out」 으로 바뀐다. (3) key 바인딩 frame 안 NumberField (`value` = `{qty}`) 가 필드 형식 (`maximumFractionDigits: 1`) 을 따르고, 요소의 `formatOptions` 를 적으면 요소가 이기고 지우면 필드 정의로 돌아온다. (4) 실행 오류 0. live 노드 · collection 은 삭제 명령으로 정리.
- 확인하지 못한 것: Gantt 막대 · Chart 범주의 색은 Phase 3 · 4 에서 Canvas 와 Preview 를 따로 본 것에 그친다 (한 화면의 다섯 곳 동시 대조는 하지 않았다). Preview 의 NumberField 입력값은 이 세션에서 읽지 못했다 (Canvas record 로 확인 — 같은 resolver 를 두 소비자가 읽는다).

검증 게이트: `pnpm run codex:preflight` 통과 (FAIL 0) · `pnpm docs:stale-symbols` 0 · builder type-check 통과 (기준선 0) · 원복 RED Phase 1 ~ 6 전부 바이트 복원 확인.

## Consequences

### Positive

- 상태 · 수량 · 식별자의 뜻을 Data 패널에서 한 번 정하면 Table · 목록 · Chart · 필터 · 상세 페이지 · 편집 칸이 같은 라벨 · 색 · 형식 · 순서로 읽는다. 라벨 하나를 고치면 모든 화면이 따라간다.
- 목록과 표에서 행마다 다른 상태 색이 된다 — 서버가 색 이름을 주지 않아도 코드 값만으로.
- 숫자 모양 식별자의 합계, 단위가 섞인 합계가 구조로 막힌다.
- 제목 필드 추정이 한 함수가 되어 같은 표가 어디서나 같은 이름으로 불린다. ADR-343 의 관련 목록과 표 단위 동작 (후속) 이 읽을 자리가 생긴다.
- 서버가 쪽을 나누는 표에서도 선택지 필드의 필터 후보가 전부 나온다.
- 폐쇄망에서 전부 동작한다 — 정의는 문서 안에 있고 추론 · AI 는 선택이다.

### Negative

- 문서 contract 가 오르고 옛 프로젝트는 열리지 않는다 (개발 단계 결정).
- 필드 정의와 요소 override 의 두 층이 생겨, 「이 값이 어디서 왔는가」 를 패널이 늘 보여야 한다.
- 표시 자리와 값 자리를 가르는 판정표를 새 prop · 새 소비자가 생길 때마다 지켜야 한다 (G2 · G3 의 정적 게이트가 막는다).
- 로컬 정렬 (선택지 순서) 과 서버 정렬 (코드 순서) 이 다를 수 있다.
- 선택지가 서버 코드와 어긋나면 「선택지에 없는 값」 이 보인다 — 선택지는 서버 코드의 사본이고 동기화는 가져오기를 다시 하거나 직접 고친다.
- Data 패널의 필드 편집기가 커진다 (선택지 편집 · 형식 · 단위 · 집계 · 역할 · 표시 범위).
