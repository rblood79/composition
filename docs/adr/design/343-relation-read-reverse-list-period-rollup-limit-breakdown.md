# ADR-343 design breakdown — 관계 읽기

> 본문: [ADR-343](../completed/343-relation-read-reverse-list-period-rollup-limit.md). 이 문서는 구현 단위 · 파일 · 목록을 든다. 결정은 본문에 있다.
> 조사 기준: 2026-12-12, HEAD `e0254b4ad8`. 경로는 `packages/shared/src/` 기준 (다른 패키지는 전체 경로). 줄 번호는 Phase 0 에서 다시 맞춘다. 「가칭」 이 붙은 이름은 구현 때 정한다.

## 1. 범위와 fork 점검

- fork 4 질문의 답은 본문 Status 절에 있다 (사용자가 이번 요청으로 직접 지시한 분리).
- 넣는 것: 조건 값 참조 `!params` · `!row` · 역방향 관련 목록과 관계의 반대쪽 이름 · 관계 행 건너 읽기 · 기간 선언과 기간 조건 · 세션 기준 시각 하나 · `withinNext` · 관련 행 집계 필드 · 부풀림 규칙 · 한계 선언과 파생 필드 · Meter · ProgressBar · Chart 의 정의 읽기 · 파생 필드 판정 하나.
- 넣지 않는 것: 본문 「하지 않는 것」 · 「범위 밖」.
- 구현 순서: ADR-341 → 342 · 343 병렬. 이 ADR 의 Phase 1 ~ 4 는 341 없이 되고, Phase 5 (한계) 는 341 의 등급 · 선택지 · 파생 prop 자리가 끝난 뒤다 (본문 R7).

## 2. Phase 0 목록 (freeze 대상)

### 2a. 값 참조를 읽는 자리 (12 파일)

`parseRuleValueRef` · `formatRuleValueRef` · `resolveRuleValue` 를 쓰는 production 파일이다. 종류 둘 (`params` · `row`) 을 더하면 이 목록 전부가 새 종류를 만난다.

| 자리                                                                                                    | 용도                                     | Phase 1 에서                                                             |
| ------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------ |
| `interactions/valueRef.ts:16-36 · 136-167`                                                              | 종류 정의 · 파서 · 규칙 값 풀이          | 종류 둘 추가. 규칙은 `!params` 를 풀고 `!row` 는 「이 자리에서 못 읽음」 |
| `catalog/runtime/viewQuery.ts:122-142 · 169-221`                                                        | 보기의 참조 모으기 · 값 읽기             | `!params` · `!row` 를 읽고 `names` 에 `params` 를 넣는다                 |
| `catalog/document/graph.ts`                                                                             | 문서 검증 (참조 값은 타입 검사를 건너뜀) | 보기 조건에 허용되는 종류 검사 (`!event` · `!item` 은 경고 그대로)       |
| `catalog/runtime/inputVariable.ts` · `catalog/commands/properties.ts`                                   | 입력 변수 의존 · 속성 쓰기               | 새 종류가 변수로 잘못 읽히지 않는지 확인                                 |
| `interactions/dispatcher.ts` · `catalog/runtime/catalogPreviewSession.ts`                               | 규칙 실행의 값 env                       | env 에 `params`                                                          |
| `apps/builder/src/builder/panels/interactions/valueOptions.ts` · `ValueField.tsx` · `FilterDoField.tsx` | 규칙 값 「값 고르기」 선택지             | 「경로 값」 선택지 (그 페이지 경로의 `:이름`)                            |
| `apps/builder/src/builder/catalogRuntime/viewAuthoring.ts` · `interactions.ts`                          | 조건 · 규칙 저작 명령                    | 「관련 항목」 명령이 `!row` 를 쓴다 (Phase 2)                            |

### 2b. `formula` 를 직접 보는 자리 (22 파일 45 곳 — grep 근사)

`grep -E "\.formula\b|hasFormula\("` (테스트 · `collections/formula/` 제외) 의 결과다 — 아래 표의 21 파일 44 곳과 Code 보기 fixture 글자 1 곳 (`codeView/__fixtures__/generated/orders.tsx.txt`). Phase 0 에서 자리마다 「파생 판정」 인지 「식 자체를 읽는 것」 인지 가른다. 앞의 것만 결정 9 의 함수로 바꾼다.

| 파일                                                                                                                                                                                                                                    | 곳  | 무엇                                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-: | ------------------------------------------------------- |
| `catalog/document/validation.ts`                                                                                                                                                                                                        |  6  | schema 검증 · key 필드는 파생일 수 없음 (`:476 · 2690`) |
| `catalog/runtime/catalogPreviewSession.ts`                                                                                                                                                                                              |  3  | 쓰기 거절 `computed` (`:1525-1526`)                     |
| `collections/view/serialize.ts`                                                                                                                                                                                                         |  3  | 서버로 못 보내는 보기 (`COMPUTED` — `:281-345`)         |
| `collections/intake/outgoing.ts` · `collections/intake/normalizeRows.ts`                                                                                                                                                                |  2  | 나가는 값 · 들어오는 행에서 제외                        |
| `collections/view/evaluate.ts` · `catalog/runtime/dataBinding.ts`                                                                                                                                                                       |  2  | 실행 schema · 엔진 로드 대기                            |
| `catalog/runtime/scheduleEditing.ts` · `ganttTaskCreation.ts` · `eventCalendarLocal.ts`                                                                                                                                                 |  3  | 일정 편집 · 생성이 파생 필드를 쓰지 않음                |
| `codeView/generate.ts` · `apps/builder/src/builder/catalogRuntime/codeView*.ts`                                                                                                                                                         |  9  | Code 보기 출력                                          |
| `apps/builder/src/builder/panels/datatable/` (`DataGrid.components.tsx` 6 · `ColumnEditorPopover.tsx` 4 · `fieldsToJsonSchema.ts` 2 · `fieldTypes.ts` · `DataGrid.runtime.ts` · `QueryFormatSection.tsx` · `CollectionSaveSection.tsx`) | 16  | 격자 읽기 전용 · 열 편집기 · 형식 안내                  |

### 2c. 「오늘」 · 「지금」 을 읽는 자리 (4 파일 5 곳)

| 자리                                           | 지금                                     | Phase 3 에서                            |
| ---------------------------------------------- | ---------------------------------------- | --------------------------------------- |
| `collections/view/comparison.ts:650`           | `withinLast` — 넘기지 않으면 UTC 날짜    | 기준 시각을 받는다 (넘기지 않으면 오류) |
| `collections/formula/computeCells.ts:130`      | 계산 셀 캐시 키 — UTC 날짜               | 세션 기준 시각의 날짜                   |
| `collections/formula/instance.ts:49-50`        | `today()` · `now()` — 넘기지 않으면 시계 | 세션 기준 시각                          |
| `catalog/runtime/filterRelativeDates.ts:64-67` | 토큰 풀이 — 지역 날짜                    | 세션 기준 시각 (정의는 이것으로 통일)   |

넘기는 쪽: `catalog/runtime/dataBinding.ts:829-838` (보기 실행 — 지금 넘기지 않는다) · `:359-362` (계산 셀) · `catalog/runtime/filterScopeSession.ts:374-386 · 536` (필터 트리).

### 2d. 집계가 도는 자리 (부풀림 규칙을 걸 곳)

| 자리                                                                                          | 무엇                                      |
| --------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `collections/view/evaluate.ts:742-790 · 822-830`                                              | 보기 집계 (`viewAggregateOf` · 묶은 보기) |
| `catalog/runtime/dataBinding.ts:995`                                                          | Table 합계 행 · 열 집계                   |
| `catalog/runtime/tableGroupRows.ts:127`                                                       | Table 묶음 행 집계                        |
| `packages/rendering/src/chart/presentation.ts` · `chart/families/category/cartesianLayers.ts` | Chart 의 `budgetAggregate`                |

규칙 3 (건넌 값의 합 · 평균 · 중앙값 금지) 의 판정은 한 함수다 — 입력 필드가 참조 경로 (길이 > 1) 이거나 참조 셀 (`ReferenceCellField` — `id` 없는 `path` 필드) 이면 막는다. Chart 는 rendering 패키지가 schema 를 모르므로 shared 쪽에서 행을 넘기기 전에 판정한다 (자리는 Phase 0 확인).

### 2e. 파생 셀이 붙는 행 원본

ADR-338 breakdown §2a 의 넷 (collection snapshot 의 행 · 서버 고정 행 `pins.rows` · 서버 묶음을 펼친 하위 행 `children.rows` · 중첩 자식 행 `fieldMap.children`) 에 ADR-342 의 지연 조회한 자식 행을 더한다. 집계한 묶음 결과 행에는 붙이지 않는다. 규칙 값의 항목 (`itemsByKeys`) 과 저장 · 편집은 원본 행 그대로다.

### 2f. 미확인 (Phase 0 에서 확정)

1. `array.children` 안의 `reference` 선언을 읽는 곳이 있는가 (없으면 문서 검증에서 거절할지 그대로 둘지 — 결정 3 은 배열 값을 참조로 다루지 않는다).
2. Meter `value` 에 `{field}` 글자를 적었을 때 지금의 실행 결과 (`collections/rowTemplateBindableProps.ts:41-54` 의 타입 표에 Meter 가 없고, `value` 는 허용 키다).
3. 반복 행 안의 중첩 목록에서 instance 경로가 바깥 행마다 다른가 (`catalog/runtime/compositionRoot.ts:2762` 의 보관 키).
4. 상세 페이지의 항목 행을 읽는 기존 자리 (`catalog/runtime/breadcrumbPageItems.ts`) 를 `!row` 의 마지막 바깥 항목으로 그대로 쓸 수 있는가.
5. 보기 조건 값의 패널 편집기가 값 출처를 고르는 자리 (`apps/builder/src/builder/panels/properties/catalog/CatalogFilterSection.tsx:723` 근처 — 지금은 글자 입력).
6. ADR-341 · 342 가 확정한 이름 (`tone` 값 집합 · 선택지 순서 비교 `compareOptionOrder` · 파생 prop 자리 · 기간 인자 · 서버 시각 자리).

## 3. 저장 모양

```ts
// catalog/document/types.ts — 더하는 키만
interface CatalogDataField {
  reference?: { collectionId: string; keyField: string; inverseLabel?: string };
  rollup?: CatalogFieldRollup;
  limit?: CatalogFieldLimit;
  limitPart?: { of: string; part: "level" | "remaining" | "ratio" }; // of = 값 필드 id
}

interface CatalogFieldRollup {
  from: { collectionId: string; field: string }; // 참조하는 표 · 그 표의 참조 필드 id (대상 = 이 표)
  fn:
    | "count"
    | "sum"
    | "mean"
    | "median"
    | "min"
    | "max"
    | "uniqueCount"
    | "first"
    | "last";
  field?: string; // 입력 필드 id (count 는 없음) — 저장 · 같은 행 계산 · 본문 결정 6 표의 한계 파생
  orderBy?: { field: string; direction: "ascending" | "descending" }; // first · last 의 순서
  where?: ViewConditionGroup; // 자식 표 필드만 (참조 경로 조건은 거절) · 리터럴 값만
  period?: string; // 자식 표의 periods[].id — 「현재 유효 행만」
}

type LimitValue = number | DataFieldPath; // 경로 길이 1 (자기 필드) 또는 2 (참조 한 단계)
interface LimitStep {
  at: LimitValue;
  as?: "value" | "percent"; // percent = 바닥 ~ 한계의 백분율
  tone?: string; // ADR-341 의 tone
}
interface CatalogFieldLimit {
  max: LimitValue; // max · min 이 둘 다 수면 문서 검증이 max > min 을 요구
  min?: LimitValue; // 기본 0
  warn?: LimitStep;
  action?: LimitStep;
  direction?: "up" | "down"; // 기본 up (누적) · down = 잔여
  tones?: { normal?: string; unknown?: string; over?: string }; // 등급 선택지 — §3.2
}

interface CollectionEntry {
  periods?: readonly {
    id: string;
    start: string; // 필드 id
    end: string; // 필드 id
    endIncluded?: true;
    asOfServer?: true; // suffix 기준 시각 인자를 채우는 기간 — collection 당 최대 하나 (둘이면 거절)
    dateOnly?: true; // 시작 · 종료가 날짜만이라는 선언 — suffix 인자에 지역 날짜를 싣는 조건 (로컬 판정은 그대로)
    label?: string;
  }[];
}

// 조건 트리의 새 항목
interface ViewPeriodCondition {
  id: string;
  period: string; // periods[].id
  op: "validAt" | "overlaps";
  value?: ViewConditionValue; // validAt: 없음 = 기준 시각 · 날짜 · 값 참조 / overlaps: [from, to) — 빈 끝 = 열림
  enabled?: Scalar;
}
// ViewConditionGroup.items: (ViewCondition | ViewPeriodCondition | ViewConditionGroup)[]
// ViewComparison 에 "withinNext"
// RuleValueRef 에 { from: "params"; name; path } · { from: "row"; field; path }
// SerializationWarningCode 에 "PERIOD" — 서버 요청에 싣지 못한 기간 조건 (본문 결정 4)
// 정의 검증 사유에 "DERIVED_CYCLE" — 표를 넘는 파생 의존 그래프의 순환 (본문 결정 6)

// body 형식의 기간 조건 항목 (서버는 기간 id 를 모른다 — 필드 key 로 싣는다)
// endpoint querySerialization 에 periodTimeZone: true 가 있을 때만 싣는다 (이름은 ADR-342 의 표)
type BodyPeriodItem =
  | {
      period: BodyPeriod;
      op: "validAt";
      value?: string; // 값 없음 = 「현재」 (서버 시각) · 날짜만 = 날짜 글자 · 시각 = Z 붙은 ISO
      timeZone: string;
    }
  | {
      period: BodyPeriod;
      op: "overlaps";
      value: [string | null, string | null]; // null = 열린 끝
      timeZone: string;
    };
// timeZone = 세션 시간대의 IANA 이름 (로컬 periodSpanOf 와 같은 값). 서버는 날짜만 있는 값 (기준 값 ·
// 조회 끝 · 날짜만 있는 행의 시작 · 종료) 과 endIncluded 의 「다음 날 0 시」 를 이 시간대로 푼다.
interface BodyPeriod {
  start: string; // 시작 필드 key
  end: string; // 종료 필드 key
  endIncluded?: true;
}
```

- 브리핑의 잠정 이름에서 바꾼 것: `!item` 계열 → `!row` (본문 결정 1 의 사유). `periods` 항목에 `id` · `endIncluded` · `label` 을 더했다 (조건 · 집계가 가리킬 안정 id, 종료일 포함 데이터). 한계 표시 선언의 이름을 `limit` · `limitPart` 로 정했다.
- Round 1 판독 뒤 더한 것: `periods[].asOfServer` (342 h5 짝 — 본문 결정 4 · 사용자 결정 12) · 등급 선택지 `unknown` (「확인 불가」 — 본문 결정 8 · 사용자 결정 11) · 미전송 경고 `PERIOD` · `body` 의 기간 항목 모양.
- Round 2 판독 뒤 더한 것: `BodyPeriodItem.timeZone` 과 endpoint 선언 `periodTimeZone` (342 소유 이름 — h2) · `periods[].dateOnly` (`suffix` 인자 값 — 본문 결정 4) · 정의 검증 사유 `DERIVED_CYCLE` (h1 — 본문 결정 6).
- 파생 필드 셋 (`formula` · `rollup` · `limitPart`) 은 한 필드에 하나만 선언한다. 결과 타입은 계산 필드처럼 필드의 `type` 이다 (`limitPart: level` 은 341 의 선택지 타입).

### 3.1 기간 판정

먼저 행의 시작 · 종료를 반열림 순간 쌍 `[시작, 끝)` (ms, 보는 사람의 지역 시간대 — 세션 시간대 하나, `body` 의 `timeZone` 과 같은 값) 으로 한 번 바꾼다 — 가칭 `periodSpanOf`, 재료는 `collections/scheduleSpan.ts` 의 `readScheduleInstant` (`dateOnly` 판별) · `scheduleWallDay` · `scheduleWallDayStart` · `SCHEDULE_DAY_MS`. 일정의 `readScheduleSpan` 은 쓰지 않는다 (빈 끝 = 기본 길이 · 빈 시작 = 거절 · `endIncluded` 없음).

| 값                    | 시작          | 끝 (`endIncluded` 없음)        | 끝 (`endIncluded`)          |
| --------------------- | ------------- | ------------------------------ | --------------------------- |
| 날짜만 (`2026-12-12`) | 그 날 0 시    | 그 날 0 시 (그 날은 들지 않음) | 다음 날 0 시 (그 날 전체)   |
| 시각 (`…T12:00`)      | 그 순간       | 그 순간                        | 그 지역 날짜의 다음 날 0 시 |
| 빈 값                 | −∞ (처음부터) | +∞ (열린 끝)                   | +∞                          |

판정식은 하나다 — 정규화한 구간을 `scheduleSpanOverlaps` (`collections/scheduleSpan.ts:253-260`) 에 넘긴다. 두 번째 비교식을 만들지 않는다.

| 경우                | 결과                                                                                                                               |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `validAt(t)`        | 구간 `[t, t + 1 ms)` 와 겹치면 유효 — 순간은 정수 ms 라 시작 ≤ t < 끝 과 같다                                                      |
| `validAt(날짜만 d)` | 기준 값이 날짜만이면 (날짜 리터럴 · DatePicker 변수) 그 날 하루 `[d 0 시, 다음 날 0 시)` 와 겹치면 유효 — 그 날 한 순간이라도 유효 |
| `overlaps([a, b))`  | 조회 구간도 위 표로 순간이 된다 (빈 a = −∞ · 빈 b = +∞). 시작 < b 이고 끝 > a 면 겹침                                              |
| 끝 < 시작           | 유효 아님 · 겹침 아님 + 「뒤집힌 기간」 수                                                                                         |
| 끝 = 시작 (길이 0)  | 유효 아님 · 겹침 아님 + 같은 수 — `scheduleSpanOverlaps` 에 넘기기 전에 거른다 (그 함수의 한 점 갈래는 일정용)                     |

경계 반례 (G3 시험에 그대로 넣는다):

| 행                                                  | 기준                                        | 결과                       |
| --------------------------------------------------- | ------------------------------------------- | -------------------------- |
| 종료 `2026-12-12` · `endIncluded`                   | `overlaps([2026-12-12, 2026-12-13))`        | 겹침                       |
| 같은 행                                             | `validAt(2026-12-12T12:00)`                 | 유효                       |
| 같은 행                                             | `validAt(2026-12-13T00:00)`                 | 유효 아님                  |
| 종료 `2026-12-12` (포함 없음)                       | `validAt(2026-12-12T00:00)`                 | 유효 아님                  |
| 종료 `2026-12-12T12:00`                             | 기준 11:59 → 12:01 (같은 원본 행 배열)      | 유효 1 → 0 (§6 의 키)      |
| 시작 `2026-12-12T09:00` · 종료 비어 있음            | `validAt(2026-12-12)` (날짜만)              | 유효                       |
| 시작 · 종료 비어 있음                               | 아무 기준                                   | 유효                       |
| 시작 = 종료 = `2026-12-12` (포함 없음)              | 아무 기준                                   | 유효 아님 + 수             |
| 시작 `2026-12-11T16:00Z` · 종료 `2026-12-11T17:00Z` | `validAt(2026-12-12)` · 시간대 `Asia/Seoul` | 유효 (12/12 01:00 ~ 02:00) |
| 같은 행                                             | `validAt(2026-12-12)` · 시간대 `UTC`        | 유효 아님                  |

서버 요청 (본문 결정 4):

| 경우                                                                                                                           | 요청                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `body` · `periodTimeZone` 있음                                                                                                 | 기간 항목 + `timeZone` (위 시간대 반례: 서울 · UTC 요청이 `timeZone` 으로 갈려 서버 결과 = 각자의 로컬 결과)                                        |
| `body` · `periodTimeZone` 없음                                                                                                 | 기간 항목 0 + `PERIOD` → 전량 로드 · 로컬 (상한 초과 = 보기 거절)                                                                                   |
| `suffix` · `dateOnly` 기간                                                                                                     | 인자 = 보는 사람의 지역 날짜 (「현재」 = 세션 기준 시각의 지역 날짜 — 12/11 16:30 UTC 에 서울 `2026-12-12` · UTC `2026-12-11`, `asOfNowValue` 대신) |
| `suffix` · `dateOnly` 아닌 기간 · 「현재」 · 시각 기준 값                                                                      | 인자 = `asOfNowValue` (없으면 세션 기준 순간) · 절대 순간                                                                                           |
| `suffix` · `dateOnly` 아닌 기간 · 날짜만 기준 값                                                                               | 인자 0 + `PERIOD`                                                                                                                                   |
| `suffix` · 실리는 글자가 날짜만 (`asOfEncoding: compactDate`) 이거나 절대 순간이 필요한데 오프셋 없는 표기 (`compactDateTime`) | 날짜만 기준 값과 같은 취급 — `dateOnly` 아닌 기간이면 인자 0 + `PERIOD`                                                                             |

### 3.2 한계 등급

| 방향          | 초과      | 조치      | 주의      | 정상  | 잔여      | 사용률                      |
| ------------- | --------- | --------- | --------- | ----- | --------- | --------------------------- |
| `up` (누적)   | 값 ≥ 한계 | 값 ≥ 조치 | 값 ≥ 주의 | 그 밖 | 한계 − 값 | (값 − 바닥) / (한계 − 바닥) |
| `down` (잔여) | 값 ≤ 바닥 | 값 ≤ 조치 | 값 ≤ 주의 | 그 밖 | 값 − 바닥 | (한계 − 값) / (한계 − 바닥) |

판정 순서 (등급 · 잔여 · 사용률을 내는 함수 하나 — Phase 5 의 `limitLevel`):

1. 값이 비면, 또는 경로로 읽는 한계의 대상 행은 있는데 그 한계 칸이 비면 등급 · 잔여 · 사용률은 빈 값이고 요소는 자기 기본값을 쓴다 (재지 않은 행 · 한계를 두지 않은 부품). 비어 있는 바닥은 0, 비어 있는 단계는 그 단계가 없는 것이다.
   - 값은 있는데 경로로 읽는 한계의 **대상 행이 없으면** (참조 빔 · 지워진 대상) 2 번과 같이 「확인 불가」 다. 반례 (G5): [정상, 대상 없는 행] 의 부모 max = 「확인 불가」 · 대상 행은 있는데 한계 칸이 빔 → 빈 값 · 부모 = 「정상」.
2. 값 · 한계 · 바닥 · 단계 가운데 비어 있지 않은데 숫자로 읽히지 않는 것이 있거나 한계 ≤ 바닥 이면 등급 = 「확인 불가」, 잔여 · 사용률 = 빈 값 + 사유 「한계 값 확인 불가」. 0/0 · NaN 을 내지 않는다 (참조에서 읽은 한계 0 · 바닥 0 · 값 0 이 이 경우다).
3. 그 밖은 위 표.

한계 · 바닥을 수로 적은 선언은 문서 검증이 한계 > 바닥 을 요구한다 (거절). 경로로 읽는 값만 2 번에 닿는다.

등급 선택지 (ADR-341 의 선택지 모양 — 순서 = 목록 순서, 첫 항목 = 최소, 최대 = 가장 급함):

| 순서 | 값        | 라벨      | 기본 `tone` |
| :--: | --------- | --------- | ----------- |
|  1   | `normal`  | 정상      | `positive`  |
|  2   | `warn`    | 주의      | `notice`    |
|  3   | `action`  | 조치      | `negative`  |
|  4   | `unknown` | 확인 불가 | `notice`    |
|  5   | `over`    | 초과      | `negative`  |

최소 · 최대는 ADR-341 의 `compareOptionOrder` 로 판정한다 — 한계 두 행 [정상, 초과] → 최대 초과 · [정상, 확인 불가] → 확인 불가 · [초과, 확인 불가] → 초과. 글자 순서로 비교하지 않는다 (`warn` > `over` 라 [주의, 초과] 가 주의로 나온다).

집계 입력으로 받는 한계 파생 × 집계 종류는 본문 결정 6 의 표다. 한계 선언이 읽는 값 (값 필드 · 한계 · 바닥 · 주의 · 조치) 의 의존을 계산 식 · 한계 선언을 따라 펼쳐 집계 필드가 하나라도 있으면 그 한계 파생은 집계 입력 (· `orderBy` · `where`) 이 될 수 없다 (집계 → 한계 파생 → 한계 → 집계 거절). 펼침은 참조 경계를 넘는다 — 경로 한계 `<참조 필드>.<대상 필드>` 의 대상이 계산 필드면 (참조 셀이 싣는다 — `collections/referenceCells.ts:84-90`) 대상 schema 의 그 식의 의존까지 따라간다.

순환은 이와 따로 표를 넘는 그래프 하나로 판정한다 (본문 결정 6 의 노드 · 간선 목록, 가칭 `derivedFieldGraph` — `collections/derivedField.ts`). 지금의 `computedFieldOrder` (`collections/formula/computeCells.ts:22-55`) 는 같은 schema 의 식만 노드로 두므로 이 판정을 대신하지 못한다.

| 반례                                                                                                                | 결과                                                                   |
| ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| 부모 `peak` = 최대 (자식 `ratio`) · 자식 한계 `max` = `<부모 참조>.capAlias` · 부모 `capAlias` = `'peak'` (계산 식) | `DERIVED_CYCLE` (peak → 자식 ratio → 자식 한계 → 부모 capAlias → peak) |
| 같은 구조에서 부모 `capAlias` = `'partCount'` (다른 집계 `count`)                                                   | 순환은 아니지만 펼친 의존에 집계 → 정의 거절 (집계의 집계)             |
| 부모 `cnt` = 개수 (자식, `where`: `<부모 참조>.capAlias > 0`) · 부모 `capAlias` = `'cnt'`                           | `DERIVED_CYCLE` (Phase 4 — 한계 없이도 생긴다)                         |
| 자식 한계 `max` = `<부모 참조>.ratedLife` (부모 저장 필드)                                                          | 통과                                                                   |

## 4. 읽는 소비자

| 선언                     | 읽는 곳                                                                                                                                                                 |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `!params` · `!row`       | 보기 조건 값 · `enabled` (목록 · 표 · Chart 의 바인딩 보기, 공유 보기), 규칙 값 (`!params` 만), 서버 요청 (풀린 값), Code 보기                                          |
| `reference.inverseLabel` | 패널 「표 연결 › 관련 항목」 · 「참조하는 행 수」 선택지 · 참조 열 편집기 · 집계 필드 편집기의 「모을 행」 선택지                                                       |
| `periods`                | 기간 조건 (보기 · 필터 바 · 집계 필드) · 목록 「현재 유효만」 스위치 · 일정 요소의 시작 · 끝 역할 기본값 · Data 패널 격자의 뒤집힌 기간 표시                            |
| 기준 시각                | 보기 비교 (`withinLast` · `withinNext` · 기간) · 상대 날짜 토큰 · 계산 식 `today()` · `now()` · 집계 필드의 「현재 유효 행만」                                          |
| `rollup`                 | 보통 필드를 읽는 모든 자리 (템플릿 · Table 열 · 정렬 · 조건 · 묶기 · Chart · 계산 식) — 평면 key 를 가진 id 있는 필드다. 쓰기 경로는 읽지 않는다                        |
| `limit`                  | Meter (`minValue` · `maxValue` · `variant`) · ProgressBar (`minValue` · `maxValue`) · Chart gauge (`bands` 기본값) · 값 축 차트 (`referenceLines` 기본값) · `limitPart` |
| `limitPart`              | `level` = ADR-341 의 선택지 소비자 (Badge · StatusLight · Table 칸 · 필터 후보 값 · Chart 색) · `remaining` · `ratio` = 보통 숫자 필드 (341 의 숫자 형식)               |

## 5. Phase

### Phase 0 — 목록 확정 · 기준선 (G0)

- §2 의 목록을 현재 HEAD 로 다시 대조하고 줄 번호를 맞춘다. §2f 의 미확인 6 건을 확정한다.
- HC3 의 대조군 기준선: 집계 필드 없는 부모 1,000 행 × 자식 10,000 행 표의 행 읽기 (memo miss · hit), ADR-338 `adr338ReferenceCells.bench.test.ts` 와 같은 틀.
- 실패하는 시험으로 고정할 지금 사실: 바인딩 보기의 `@today` 가 글자로 비교됨 (F9) · `withinLast` 가 UTC 날짜를 씀 (F10) · 날짜가 넘어가도 보기 결과가 같음 (F10) · 참조 셀 열의 합계가 값을 냄 (F17).
- 문서 contract 를 올릴 키 목록을 확정한다 (§3).

### Phase 1 — 조건 값 `!params` · `!row` (G1)

- 목표: 보기 조건이 경로 값과 바깥 항목의 필드를 읽는다. Canvas 는 표본.
- 바뀌는 파일:
  - `interactions/valueRef.ts` — 종류 둘.
  - `catalog/runtime/viewQuery.ts` — `catalogBindingQuery` 가 상태 소스의 `params` 와 넘겨받은 바깥 행을 읽는다. `names` 에 `params`. 표본으로 건너뛴 조건의 표시.
  - `catalog/resolution/resolver.ts` — 목록의 행을 읽을 때 바깥 행 (`ownedRowing.row` · key 바인딩의 항목) 을 행 감싸개에 넘긴다.
  - `catalog/runtime/compositionRoot.ts` — 행 감싸개의 인자 · 보관 키 (`:2762`) 에 풀린 값 · `refreshState` 가 `!params` 를 읽는 보기를 다시 읽는다 (`:4009-4019` 의 `names` 판정이 그대로 받는다).
  - `catalog/runtime/breadcrumbPageItems.ts` · `catalog/document/pageRecord.ts` — 상세 페이지의 항목 행 (마지막 바깥 항목, Canvas 의 표본 항목).
  - `interactions/dispatcher.ts` · `catalog/runtime/catalogPreviewSession.ts` — 규칙 env 의 `params`.
  - `catalog/document/graph.ts` · `validation.ts` — 보기 조건에 허용되는 종류.
  - 패널: `apps/builder/src/builder/panels/properties/catalog/CatalogFilterSection.tsx` (조건 값의 출처 선택 — 직접 입력 · 변수 · 경로 값 · 이 항목의 필드) · `apps/builder/src/builder/panels/interactions/valueOptions.ts`.
- 검증: 단위 — 풀이 표 (종류 × 자리), 바깥 항목 둘이 같은 목록 정의로 다른 행, 경로 이동 뒤 재조회, Canvas 표본 두 경우. 원복 RED — 보관 키에서 풀린 값을 빼면 두 번째 항목이 첫 항목의 행을 보인다 · `names` 에서 `params` 를 빼면 경로 이동 뒤 행이 그대로다. live — 상세 페이지 둘을 오가며 목록이 바뀐다.

### Phase 2 — 역방향 관련 목록 · 관계 행 건너 읽기 (G2)

- 목표: 「관련 항목」 한 번으로 목록이 걸린다. 반복 행 안에서도 자식 표는 한 번만 읽는다.
- 바뀌는 파일:
  - `catalog/document/types.ts` · `schemas/dataChange.ts` · `catalog/document/validation.ts` — `reference.inverseLabel`.
  - 새 파일 (가칭 `collections/relatedCollections.ts`) — 「이 표를 가리키는 참조 필드」 목록과 양쪽 이름. `CatalogFilterSection.tsx:1130-1143` 의 계산을 옮기고 그 패널도 이것을 읽는다.
  - `apps/builder/src/builder/catalogRuntime/viewAuthoring.ts` — 「관련 항목」 명령 (연결 + 조건, 한 step). `catalogReferenceCountCommand` 는 그대로.
  - 패널: 표 연결 선택지의 「관련 항목」 묶음 (`apps/builder/src/builder/catalogRuntime/dataBindingCommand.ts` 를 부르는 연결 UI · `panels/datatable/usage/catalogQuickConnectHost.ts` — 자리는 Phase 0 확인) · 참조 열 편집기의 「반대쪽 이름」 (`panels/datatable/grid/ColumnEditorPopover.tsx`).
  - `catalog/runtime/dataBinding.ts` — 반복 행의 관련 목록: 자식 표를 참조 값으로 나눈 색인 (원본 행 배열 × 참조 필드로 보관 — `collections/view/evaluate.ts:189-209` 의 key 색인과 같은 틀, 값 하나에 행 여럿).
  - `catalog/runtime/catalogPreviewSession.ts` — 관련 행 읽기 (`referenceReads` `:3143` 옆): 한 항목 = 조건이 실린 요청, 여럿 = key 묶음 요청 또는 전체 불러오기 (`catalogCompletePages` · 상한 `VIEW_LOCAL_LOAD_CAP`).
- 관계 행 건너 읽기는 새 코드가 아니다 — 관련 목록 (역 1) 의 행이 참조 셀 (정 1) 을 가진다. 시험으로만 고정한다.
- 검증: 단위 — 명령의 Undo 한 번 · 문서와 저장 payload 에 역방향 값 0 · 반복 행 100 개에서 자식 표 훑기 1 회 (호출 수) · 상한 초과 거절. 원복 RED — 색인을 빼고 행마다 보기를 돌리면 호출 수 상한을 넘는다. live — 엔진 상세에 장착 이력 표, 엔진 목록의 행마다 부품 목록.

### Phase 3 — 기간 · 기준 시각 · 도래 조건 (G3)

- 목표: 기간을 한 번 선언하고 「현재 유효만」 을 켠다. 시계는 하나다.
- 바뀌는 파일:
  - `catalog/document/types.ts` · `validation.ts` — `periods` (`asOfServer` 둘이면 거절 · `dateOnly`) · `ViewPeriodCondition` · `withinNext`.
  - 새 파일 (가칭 `collections/period.ts`) — `periodSpanOf` (끝 정규화 한 번 — §3.1 첫 표) · `validAt` · `overlaps` (둘 다 `scheduleSpanOverlaps` 를 부른다 — 두 번째 비교식 0). 날짜 글자는 `readScheduleInstant` (`collections/scheduleSpan.ts:63-96`), 지역 0 시는 `scheduleWallDay` · `scheduleWallDayStart`.
  - `collections/view/evaluate.ts` — 조건 준비 (`prepare` · `readViewCondition` `:359-397`) 가 기간 조건을 받는다. 설명 (`explainViewRow` `:983`) 도 같은 판정.
  - `collections/view/comparison.ts` — `withinNext` · 달 · 해의 달력 계산 (`:551 · 647-657`) · 기준 시각 필수 (`:650`).
  - `collections/view/serialize.ts` — `body`: 기간 조건 = 트리의 한 항목 `BodyPeriodItem` (§3 — 필드 key · `endIncluded` · `timeZone`, `validAt` 값이 비면 「현재」, 시각 기준 값은 `Z` 붙은 ISO, `overlaps` 는 `[from, to]` · 빈 끝 `null`). endpoint 에 `periodTimeZone` (ADR-342 의 `querySerialization`) 이 있을 때만 싣는다. `timeZone` 은 로컬 `periodSpanOf` 가 받는 세션 시간대와 같은 값을 인자로 받는다 (serializer 가 기기 시간대를 따로 읽지 않는다). `suffix`: `asOfServer` 기간의 맨 위 「그리고」 `validAt` 하나만 ADR-342 의 `asOfParam` 에 싣고, 값은 §3.1 「서버 요청」 표 (`dateOnly` 면 지역 날짜 · 아니면 「현재」 · 절대 순간만, 실리는 글자로 판정). 그 밖 (다른 기간의 `validAt` · 같은 기간 둘 이상 · `overlaps` · `withinNext` · 「또는」 아래 · `asOfParam` 없는 endpoint · 인자로 표현할 수 없는 기준 값 · `periodTimeZone` 없는 `body` endpoint) 은 미전송 경고 `PERIOD` (`SerializationWarningCode` 에 추가) — 그 보기는 전량 로드 뒤 여기서 판정, 상한 초과면 보기 거절 (부분 결과 0).
  - `catalog/runtime/filterRelativeDates.ts` — 토큰 풀이를 바인딩 보기의 실행 앞에서도 부른다. `catalog/runtime/dataBinding.ts:807-838` — 기준 시각을 넘기고 결과 키에 넣는다: 값을 비운 `validAt` 이 있는 보기 = 기준 순간 (ms), 날짜만 읽는 조건 (토큰 · `withinLast` · `withinNext`) 만 있는 보기 = 지역 날짜, 판정이 서지 않으면 기준 순간 (본문 결정 5).
  - `collections/formula/computeCells.ts:130` · `instance.ts:49-50` — 세션 기준 시각.
  - 세션 시간대: `resolveScheduleTimeZone` (`collections/scheduleTimeZone.ts:21` — 기기 시간대) 하나를 로컬 `periodSpanOf` 와 serializer 의 `timeZone` 이 같이 받는다.
  - 세션 기준 시각: `catalog/runtime/catalogPreviewSession.ts` (진입 · 다시 읽기 · 날짜 넘김 · 서버 시각 보정) · Canvas `apps/builder/src/builder/catalogRuntime/catalogDataRead.ts` (기기 시각).
  - 패널: 표 설정의 「기간」 (`apps/builder/src/builder/panels/datatable/editors/DataTableEditor.tsx`) · 목록 「검색 · 필터」 의 「현재 유효만」 (`CatalogFilterSection.tsx`) · 필터 바의 기간 필드 (`catalog/runtime/filterBarFields.ts`) · 일정 요소 역할의 기본값 (`collections/dateAxisRoles.ts` 를 읽는 패널).
- 검증: 단위 — §3.1 의 세 표 전부 (경계 반례: 종료일 포함 12/12 행이 `[12/12, 12/13)` 과 겹침 · 12/12 정오 유효 · 12/13 0 시 무효) · 세 자리가 같은 날짜를 읽음 · 날짜 넘김 뒤 결과 변경 · 같은 날 만료 (종료 12:00 행, 같은 원본 배열에서 기준 11:59 → 12:01 = 유효 행 1 → 0) · `body` 요청 조건의 행 = 로컬 결과 (서울 · UTC 두 시간대 각각) · `body` 기간 항목 모양 (`validAt` · `overlaps` 양 끝 · `null` · `timeZone`) · 시간대 반례 (§3.1 — 행 12/11 16:00 ~ 17:00 UTC · `validAt 2026-12-12`: 서울 포함 · UTC 제외, `periodTimeZone` 없는 endpoint = 기간 항목 0 + `PERIOD` + 로컬) · `suffix` 인자 값 표 (§3.1 — `dateOnly` 「현재」 의 지역 날짜 · `dateOnly` 아닌 기간의 날짜 기준 값 · `compactDate` 표기 = 인자 0 + `PERIOD`) · `suffix` 기간 (장착 기간 `asOfServer` · 보증 기간에 각각 `validAt` → 인자에는 장착 기간 것만, 보증 기간 `PERIOD` + 전량 로드 + 로컬 판정, 상한 초과 = 보기 거절 · 행 0) · `asOfServer` 둘 = 문서 검증 거절. 정적 — `collections/` · `catalog/runtime/` 의 조회 경로에서 `new Date()` · `Date.now()` 직접 호출이 허용 목록 (세션 시계 한 곳) 밖에 0 · 기간 판정에서 `scheduleSpanOverlaps` 밖의 끝 비교 0. 원복 RED — 결과 키에서 기준 시각을 빼면 날짜 넘김 시험이 실패한다 · 기준 순간을 날짜로 바꾸면 같은 날 만료 시험이 실패한다 · `validAt` 이 정규화를 건너뛰고 끝 값을 바로 비교하면 종료일 포함 반례가 실패한다 · `asOfServer` 판정을 빼면 보증 기간 `validAt` 이 인자에 실린다 · `body` 항목에서 `timeZone` 을 빼면 서울 · UTC 두 요청이 같아져 한쪽의 서버 결과가 로컬과 다르다 · `periodTimeZone` 검사를 빼면 선언 없는 endpoint 에 기간 항목이 실린다 · `dateOnly` 아닌 기간의 날짜 기준 값 거절을 빼면 인자가 실린다. live — 장착 이력에 「현재 유효만」, 기준일을 DatePicker 변수로.

### Phase 4 — 관련 행 집계 · 파생 판정 · 부풀림 규칙 (G4)

- 목표: 부모 행에 자식 행을 모은 값이 필드로 보인다. 틀린 합은 나오지 않는다.
- 바뀌는 파일:
  - `catalog/document/types.ts` · `schemas/dataChange.ts` · `catalog/document/validation.ts` — `rollup` 의 모양 검사 (entry 하나 안에서 되는 것만 — `validateCatalogEntry`).
  - 표를 넘는 정의 검증 (대상 표 · 참조 필드가 이 표를 가리킴 · 입력 규칙 · 순환) 은 다른 collection 을 읽는 층에 둔다 — 커밋은 `catalog/document/graph.ts` 의 entry 사이 검사 (`validatePagesSystem` `:177-196` 과 같은 모양: staged 에 collection 이 있으면 project 의 collection 전부로, 호출 자리 `:1225` 는 `validateStructuralDelta` 안 — collection 을 바꾸는 커밋은 `put` 이라 structural, `catalog/transactions/transaction.ts:528-537`), 문서 로드는 `validation.ts:2914-2918` 의 entry 검사 뒤. 순환은 본문 결정 6 의 그래프 하나 (가칭 `derivedFieldGraph` — `collections/derivedField.ts`, 노드 = (collection, 필드 id), 간선 = 식 · 집계의 `field` · `orderBy` · `where` (참조 경로면 대상 필드까지) · `period`) 로 판정하고 사유는 `DERIVED_CYCLE`. 식 엔진이 아직 없어 식의 의존을 못 읽는 검증 (`validation.ts:676-685 · 705-716` 이 건너뛰는 경우) 은 모양만 보고, 실행 쪽 순서 함수가 같은 그래프로 순환을 만나면 그 순환의 파생 셀을 빈 값 + 사유 「순환」 으로 둔다. 한계 파생의 간선 (값 필드 · 한계 경로) 과 「펼친 의존에 집계 0」 은 Phase 5 가 이 그래프에 더한다.
  - 새 파일 (가칭 `collections/derivedField.ts`) — 파생 필드 판정 하나. §2b 의 「파생 판정」 자리를 이것으로 바꾼다.
  - 새 파일 (가칭 `collections/rollupCells.ts`) — 자식 표를 참조 값으로 묶어 (Phase 2 의 색인) `viewAggregateOf` 로 값을 낸다. 조건은 보기 평가기, 기간은 Phase 3 의 함수. 입력이 선택지 필드면 최소 · 최대는 ADR-341 의 `compareOptionOrder` 를 `viewAggregateOf` 의 비교로 넘긴다 (지금 `cellExtent` 는 글자 · 수 비교뿐 — `collections/view/evaluate.ts:742`, 인자 자리가 341 에 없으면 여기서 더한다). 선택지 순서의 시험은 Phase 5 (G5) 에 둔다 — 선택지 필드가 341 뒤에 생긴다.
  - `catalog/runtime/dataBinding.ts` — `catalogBoundRows` 의 셀 쓰기에 집계 셀 (참조 셀 · 계산 셀과 같은 자리, §2e 의 행 원본 전부). 자식 표가 부분 · 상한 초과면 빈 셀과 상태 (`rows` 메타 — 패널 · 실행 화면 안내).
  - `collections/formula/computeCells.ts` · `catalog/runtime/dataBinding.ts` — 파생 셀 순서는 위 그래프의 필드 단위 순서다 (표를 오간다 — 부모 저장 값 → 자식 참조 셀 → 자식 한계 파생 → 부모 집계 → 부모 식). `computedFieldOrder` 는 schema 하나 안의 식 순서로만 남고, 표마다 따로 돌리던 계산 셀은 그 순서의 한 구간이 된다.
  - `collections/referenceCells.ts:84-90` — 대상의 파생 필드 중 집계 · 한계 파생은 셀에서 뺀다.
  - `collections/view/serialize.ts:281-345` — 집계 필드를 읽는 보기 = 계산 필드와 같은 취급.
  - 부풀림 판정 (§2d): `collections/view/evaluate.ts:822-830` · `catalog/runtime/dataBinding.ts:995` · `catalog/runtime/tableGroupRows.ts:127` · Chart 로 가는 행.
  - `catalog/runtime/catalogPreviewSession.ts:1525-1526` · `collections/intake/outgoing.ts:20` — 쓰기 거절 · 나가는 값.
  - 패널: 열 편집기의 필드 종류 「관련 행 집계」 (`panels/datatable/grid/ColumnEditorPopover.tsx`) · 격자의 읽기 전용과 「참고」 표식 (`DataGrid.components.tsx`) · 필드 피커의 표식.
  - `apps/builder/scripts/adr338-server-live.mjs` — 참조 셀 열의 합계 기대값 (사용자 결정 7 이 권장안이면 빈 칸).
- 검증: 단위 — 집계 9 종 × 조건 × 기간의 기대값 표 · 정의 거절 (건넌 입력 · 집계의 집계 · 순환 — `where` 의 참조 경로 조건 `<부모 참조>.capAlias > 0` → 정의 거절, 커밋과 문서 로드 두 자리. 표를 넘는 순환 반례는 한계가 생기는 Phase 5 의 `peak` · `capAlias` 반례) · 순환이 있는 문서를 엔진 없이 연 뒤 실행 = 그 순환의 셀 빈 값 + 「순환」 (숫자 0) · 머리 → 줄 → lot 줄 3 단 문서에서 건넌 합 0 건 · 부분 로드 = 빈 셀 · 같은 날 만료 (종료 12:00 자식 행, 같은 원본 배열에서 기준 11:59 → 12:01 갱신 = 부모의 「현재 유효 행만」 개수 1 → 0 — §6 의 키). 쓰기 — 집계 셀이 붙은 행의 편집 · 저장 · `callEndpoint` body (`!item.<key>`) · Form 제출에 파생 셀 0. 정적 — `field.formula` 를 파생 판정으로 쓰는 자리 0 · 집계 셀 함수의 호출 자리. 성능 — HC3. 원복 RED — 판정 함수에서 `rollup` 을 빼면 편집 payload 에 집계 값이 실린다 · 규칙 3 을 빼면 3 단 반례의 합계 칸에 부풀린 값이 나온다 · 그래프를 schema 하나로 줄이면 (`computedFieldOrder` 만) `where` 순환 반례가 정의를 통과한다 · 집계 셀 키의 기준 순간을 날짜로 바꾸면 같은 날 만료 반례가 1 을 낸다.

### Phase 5 — 한계 선언 · 파생 필드 · 요소 (G5)

- 착수 조건: ADR-341 의 등급 (`tone`) · 선택지 타입 · 「필드 정의 → 요소 파생 prop」 자리가 구현돼 있다.
- 바뀌는 파일:
  - `catalog/document/types.ts` · `validation.ts` — `limit` · `limitPart` 의 모양 (수로 적은 한계 ≤ 바닥 거절 — entry 하나 안).
  - Phase 4 의 표를 넘는 검증 층 · `derivedFieldGraph` — 집계 입력의 한계 파생 표 (본문 결정 6), 한계 파생의 간선 (값 필드 · `max` · `min` · `warn.at` · `action.at`, 경로 길이 2 면 대상 표의 필드), 「펼친 의존에 집계 0」 (참조 경계를 넘어 대상 계산 필드의 식까지 — §3.2) 과 순환 (`DERIVED_CYCLE`).
  - 새 파일 (가칭 `collections/limitLevel.ts`) — §3.2 의 계산 한 곳 (등급 · 잔여 · 사용률 · 「확인 불가」 판정 순서). 파생 셀과 Meter 의 등급이 같은 함수를 읽는다. 등급 선택지 다섯 (`normal` · `warn` · `action` · `unknown` · `over`) 을 341 의 선택지 모양으로 낸다.
  - 요소의 정의 읽기: ADR-341 이 `variant` 연결을 푸는 자리 (없으면 `catalog/runtime/presence.ts` `catalogDerivedProps`) 에서 Meter 의 `minValue` · `maxValue` · `variant`, ProgressBar 의 `minValue` · `maxValue`. 341 의 `variant` 연결 대상 목록에 Meter 를 더한다 (ProgressBar 는 아니다). `collections/rowTemplateBindableProps.ts:41-54` 에 Meter · ProgressBar 의 `value`.
  - `catalog/bindings/Meter.binding.ts` · `ProgressBar.binding.ts` — `accepts` 는 그대로다 (새 prop 0). 패널이 「정의에서 온 값」 을 보이고 직접 적으면 override.
  - Chart: `apps/builder/src/builder/panels/properties/useChartPropertyExtras.tsx` — gauge `bands` · `referenceLines` 의 기본값 제안.
  - 패널: 필드 편집기의 「한계」 구획과 「등급 필드 만들기」 (`ColumnEditorPopover.tsx`).
  - `catalog/generated/componentRulesTable.ts` — 바꾸지 않는다 (Meter 의 `variant` 칠을 읽는다 — 확인만).
- 검증: 단위 — §3.2 의 표 (두 방향 · 값 · 백분율 · 경로 한계 · 빈 값) · override 순서 · 한계 = 바닥 (참조에서 읽은 한계 0 · 바닥 0 · 값 0 → 잔여 · 사용률 빈 칸 + 「한계 값 확인 불가」, 등급 「확인 불가」, NaN 0 건) · 수로 적은 한계 ≤ 바닥 문서 검증 거절 · 등급 집계 (한계 두 행 정상 · 초과 → 부모 최대 = 초과, [정상, 확인 불가] → 확인 불가, [초과, 확인 불가] → 초과, [주의, 초과] → 초과) · 정의 거절 (`ratio` 의 합 · 자식 한계가 자식 집계 필드를 읽는 등급을 부모가 집계 · §3.2 반례 표 — 부모 `peak` → 자식 `ratio` → 자식 한계 `<부모 참조>.capAlias` → 부모 `capAlias` = `'peak'` 는 `DERIVED_CYCLE`, `capAlias` = 다른 집계는 집계의 집계 거절, 부모 저장 필드를 읽는 경로 한계는 통과). 정적 — `d2S2Alignment.static.test.ts` 통과 (새 prop 0) · Meter 가 받는 `variant` 가 S2 타입 안. `/cross-check` — 한계 행 목록의 Meter 색이 Canvas 와 Preview 에서 같다. 원복 RED — 정의 읽기를 빼면 행마다 같은 색이 된다 · 「확인 불가」 판정을 빼면 한계 = 바닥 반례의 칸에 NaN 이 나온다 · 등급 최대에서 순서 비교를 빼면 [주의, 초과] 의 부모가 주의로 나온다 · 순환 검사를 빼면 순환 반례가 정의를 통과한다 · 펼침을 참조 경계에서 멈추면 (참조 셀의 대상 계산 필드를 따라가지 않으면) `peak` 반례가 정의를 통과한다.

### Phase 6 — Code 보기 · live · 종결 (G6)

- Code 보기 (`codeView/generate.ts` · `apps/builder/src/builder/catalogRuntime/codeViewData.ts`): `!params` = 경로 값 읽기 · `!row` = 바깥 항목 · 기간 조건 = 날짜 비교 · 집계 필드 = 자식 행을 모으는 식 · 한계 등급 = Meter 의 prop.
- live 하니스 (새 `apps/builder/scripts/adr343-live.mjs`): 본문 G6 의 시나리오. 표 넷 — 엔진 · 부품 · 장착 이력 (엔진 · 부품 참조, 장착일 · 탈거일) · 한계 (부품 참조, 종류 · 누적 · 한계 · 주의).
- 회귀: `adr337-g3-live.mjs` · `adr338-live.mjs` · `adr338-server-live.mjs` (기대값 수정분) · `adr339-live.mjs`.
- 규칙 문서 (`.claude/rules/data-interaction.md` §4 · `.claude/skills/composition-patterns/reference/collection-store.md`) 와 `docs/CHANGELOG.md` 를 같은 커밋 묶음에서 고친다.

## 6. 성능 — HC3 이 넘을 때

1. 집계 셀은 계산 셀과 같은 캐시 자리에 둔다 (원본 행 배열 × 실행 키). 키 = 부모 schema 의 집계 선언 · 자식 행 배열 · 기준 순간 (ms — 「현재 유효 행만」 이 있을 때만, 본문 결정 5). 날짜만 넣으면 같은 날 안의 갱신 (종료 12:00 행, 기준 11:59 → 12:01) 에서 지난 값 (유효 행 1) 을 낸다.
2. 자식 표의 색인은 원본 행 배열에 붙인다 (참조 필드마다 하나). 집계 필드 여럿과 관련 목록이 같은 색인을 쓴다.
3. 그래도 넘으면 집계 셀을 표시 창 뒤로 옮긴다 — 화면에 그려지는 부모 행에만 계산한다. 이때 집계 필드로 정렬 · 조건 · 묶기를 하는 보기는 전체 계산이 필요하므로 그 보기가 있을 때만 앞에서 계산한다 (ADR-338 breakdown §5 와 같은 자리 이동).
4. ADR-291 Phase 2 후속의 실측 (식 3 이상이면 1,000 행부터 한 프레임 초과 → 캐시) 과 같은 틀로 4x CPU throttle 값을 같이 적는다.

## 7. 서버 요청 항목 (형식은 ADR-342 소유)

| 항목                 | 이 ADR 이 필요로 하는 것                                                                                                                                                                                                                                                                                                | 없을 때                                                                                 |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 기간 조건            | `body` 는 조건 트리의 한 항목 (`BodyPeriodItem` — `timeZone` 포함, 모양은 이 ADR, 342 는 그대로 싣는다) 이고 endpoint 선언 `periodTimeZone` 이 있을 때만. `suffix` 는 인자 하나 — `asOfServer` 기간의 맨 위 「그리고」 `validAt` 만, 값은 §3.1 「서버 요청」 표 (`dateOnly` 면 지역 날짜 · 아니면 「현재」 · 절대 순간) | 미전송 경고 `PERIOD` · 전체를 불러와 (상한 10,000) 여기서 판정 + 안내, 넘으면 보기 거절 |
| 서버 현재 시각       | 응답에서 읽는 자리                                                                                                                                                                                                                                                                                                      | 기기 시각 + 「이 기기의 시각 기준」                                                     |
| 참조 필드의 key 묶음 | `<참조 필드> oneOf [key…]` 를 싣는 방식과 한 요청의 값 수 상한                                                                                                                                                                                                                                                          | 자식 표 전체 불러오기 (상한 10,000), 넘으면 거절 + 안내                                 |
| 지연 조회한 자식 행  | 그 행에도 파생 셀이 붙는다 (§2e)                                                                                                                                                                                                                                                                                        | —                                                                                       |

`!params` · `!row` 조건은 풀린 리터럴로 나가므로 새 요청 항목이 없다.

같은 날 작성 중인 ADR-342 초안은 이 넷을 Decision 7 과 조회 형식 표에 두었다 — `asOfParam` · `asOfNowValue` · `asOfEncoding` (기준 시각 인자 — `dateOnly` 기간의 「현재」 는 `asOfNowValue` 대신 지역 날짜), `periodTimeZone` (`body` 기간 항목의 `timeZone` 을 받는다는 선언 — Round 2 h2 뒤 342 표에 더한다), `responseMapping.serverTimePath` (서버 시각), `listStyle` · `oneOfLimit` (목록 조건 — 선언하지 않은 endpoint 는 상한 없음, 프리셋만 `suffix` 100 · `body` 1,000 — 342 사용자 결정 10), 따로 들어온 자식 행의 `arrivedRows`. 이름은 342 의 확정본을 Phase 0 에서 다시 대조한다 (§2f 6 번).

## 8. 사용자 결정 12 건

본문 「사용자 결정 12 건」 표. 닿는 Phase 에서 묻는다 — 1 (Phase 2) · 2 (Phase 1) · 3 · 4 · 5 · 12 (Phase 3) · 6 · 7 · 8 (Phase 4) · 9 · 11 (Phase 5) · 10 (구현 없음 — 권장안이 아니면 Phase 4 뒤에 더한다).

## 9. 기록

(구현 때 Phase 0 의 확인 사실 · 구현에서 정한 것 · 판독 뒤 수리 · 규모를 적는다)

### Phase 0 (2026-12-13, HEAD `f3a789bc97`) — 파생 · 시계 · 집계 · 선행 ADR 이름

**착수 확인**: 리뷰 Round 2 수리본이 HEAD 에 있다 (`DERIVED_CYCLE` · `periodTimeZone` · `dateOnly`). 341 · 342 는 Implemented (`5877927b94` · `f142de26cd`) — `compareOptionOrder` · `asOfParam` · `asOfNowValue` · `periodTimeZone` · `serverTimePath` · `oneOfLimit` · `arrivedRows` 전부 코드에 있다.

**고정한 지금 사실** (`catalog/runtime/__tests__/adr343Phase0Facts.test.ts`, 전부 `it.fails` — 고치는 Phase 가 뒤집으면 `it` 로 바꾼다): F9 `@today` 가 글자로 비교됨 (→ Phase 3) · F10 사흘 뒤에도 `withinLast` 보기 결과가 같음 (→ Phase 3) · F17 참조 경로 열의 합 25 (대상 값의 합은 15 — 결정 7 권장안이 확정되면 빈 값, → Phase 4). 일반 `it` 로 돌려 F9 = `[]`, F10 = `["a"]` 로 의도한 이유의 실패임을 확인했다.

**HC3 대조군** (`adr343Rollup.bench.test.ts`, `ADR343_BENCH=1` — 집계 필드 없는 부모 1,000 × 자식 10,000, M4 Pro · node 24.22 · warm-up 10 · 100 회, 합성 행 = 규모 전용): 부모 행 교체 p50 0.104 · p95 0.139 ms / 자식 행 교체 0.032 · 0.046 / hit 0.033 · 0.047. Phase 4 가 같은 틀에 집계 필드 3 개 arm 을 붙인다.

**§2b 정정** (`.formula` · `hasFormula(` 재집계): production 24 파일 48 곳 (문서 22 · 45) — 표에 없던 `catalog/runtime/catalogTableController.ts:2427` · `collections/fieldMeaning.ts:637` · `codeView/files/definitions.ts:132` 와 `codeView/generate.ts` 4 곳 (`:1497 · 1512 · 1528 · 1630`). grep 이 함수 참조 (`.some(hasFormula)`) 를 놓치는 5 곳이 더 있다 (`dataBinding.ts:973` · `codeView/generate.ts:1500` · `codeViewFields.ts:81` · `rowsRefresh.ts:71` · `formulaEngine.ts:23`). 분류: 판정 22 (결정 9 의 함수로) · 식 26 (`formula` 그대로). 줄 변경: `validation.ts:476 · 2690` → `:478 · :2729`, `catalogPreviewSession.ts:1525` → `:1602`, `serialize.ts:281-345` → `COMPUTED` 선언 `:291` · 읽기 `:399 · :442`. **`hasFormula` (`collections/formula/compute.ts:38` — 문자열이고 trim 이 비지 않음) 와 `validation.ts:478 · 2729` (`formula !== undefined`) 가 다르다** — 결정 9 의 함수가 빈 문자열을 어느 쪽으로 판정할지 Phase 4 에서 정한다. 「식 엔진이 필요한가」를 묻는 자리 (`dataBinding.ts:577 · 973` · `DataGrid.components.tsx:1538`) 는 rollup · limitPart 에 엔진이 필요 없으므로 `formula` 전용으로 남긴다. `ViewRunField.formula` 가 평가기에 계산 필드를 알리는 유일한 표지이므로 복사 자리 (`evaluate.ts:144` · `catalogPreviewSession.ts:2796 · 5728` · `generate.ts:1630` · `QueryFormatSection.tsx:107`) 에 rollup · limitPart 표지를 더한다.

**§2c 정정**: 줄 번호 4 곳 일치. 5 번째 자리 `filterRelativeDates.ts:225` (`clock.today ?? catalogLocalToday()`). `dataBinding.ts` 는 어디서도 `today` 를 넘기지 않는다 — 보기 실행 `:829-838` → `:996-1005` · 계산 셀 `:359-362` → `:464-468` (`withComputedCells` · `:1030` 의 `rowJudge` 쪽도 `today` 없음) · `filterScopeSession.ts:374-388` · `:536`. 참조 대상 계산 셀 `evaluate.ts:185` 도 `today` 없음. `ViewRunInput.today` (`evaluate.ts:80`) 가 이미 `comparison` 까지 흐르므로 길은 있다. `runBindingView` 의 캐시 서명 (`dataBinding.ts:973-978`) 에 기준 시각이 없다 (F10 의 원인). `new Date()` · `Date.now()` 직접 호출 — 기준 시각 후보 4 곳 (위 줄) · 시간축 표시용 시계 7 곳 (`useGanttScene.ts:128` · `tableTimelineScene.ts:498` · `tableTimelineDates.ts:205` · `tableTimelineEditing.ts:74` · `catalogTableController.ts:1524` · `eventCalendar.ts:190` · `eventCalendarScene.ts:77`) · 식별자 · 기록 · 측정 용도 (게이트 제외). 시계를 읽는 다른 길 (`scheduleTimeZone.ts:26 · 35-37` · `calendarModel.ts:262 · 267` · `delegatedDom.runtime.ts:5495` · `catalogPreviewInteractions.ts:1105 · 1838`) 은 정규식에 안 잡히므로 정적 게이트는 `@internationalized/date` 의 `today` · `now` · `getLocalTimeZone` 도 같이 본다.

**§2d 정정**: `evaluate.ts:742-790` → `viewAggregateOf` `:755-807` · 묶은 보기 `aggregateOf` `:829-844`. `dataBinding.ts:995` 는 보기 실행이지 합계가 아니다 — 합계 행은 `catalogRowTotals` `:1166-1196` (`catalogAggregateValue` `:1181`) · 서버 합계 `servedTotalsOf` `:1198-1207`. 문서에 없던 공통 입구 `catalog/runtime/aggregateCell.ts:36-58` (`catalogAggregateValue` · `catalogServedAggregateValue` — Table 합계 · 묶음 · 계층 부모 행이 모두 지난다), 계층 부모 행 `dataBinding.ts:1559`, 규칙 3 의 후보 자리 `collections/fieldMeaning.ts:427-440` `fieldAggregateRefusal` (입력 필드가 참조 경로 · 참조 셀이면 막는 갈래를 더하는 것이 가장 자연스럽다). Chart: shared 쪽 선행 판정은 `catalog/resolution/resolver.ts:5551-5562` (`chartFieldMeaningProps`, `fieldMeaning.ts:880-935`) · rendering 쪽 실행은 `chart/budget.ts` (`statOf` `:408` · `aggregateBuckets` `:443`) · `computeChartScene.ts:913` · `layout.ts:417` · `model.ts:467` · `familyLayers.ts:158`.

**§2e 정정**: 셀 쓰는 자리 — 참조 셀 `referenceCellsTable` `:272-312` · 계산 셀 `computedRows` `:464-468` · 따로 오는 행 `arrivedRows` `:470-475` (참조 셀 → 계산 셀 순서). 계산 셀은 최상위 행에만 붙고 중첩 자식 (`fieldMap.children`) 에는 붙지 않는다 (참조 셀만 `childrenKey` 로 붙음). `ref.query.sort` 가 있고 서버가 답하지 않은 상태의 `pins.rows` (`dataBinding.ts:619` — `:620-623` 앞) 는 `arrivedRows` 를 거치지 않는다 — 집계 셀을 `arrivedRows` 에 걸면 이 경로의 고정 행이 빠진다 (Phase 4 가 확인).

**§2f 6 확정**: `compareOptionOrder(field, a, b)` = `fieldOptionRankOf` 차 (`fieldMeaning.ts:143-149` — 선택지 밖 값은 맨 뒤 · 빈 값 특별 취급 없음). 선택지 min · max 는 이미 `fieldOrderedAggregate` (`:487-505`) 가 구현 — 결정 6 의 「가장 급한 등급」이 부를 자리. `tone` = `neutral | informative | positive | notice | negative` (`types.ts:1911`). **Meter `variant` 는 `informative · positive · notice · negative` 4 색뿐이라 `neutral` 을 Meter 로 보내는 변환이 아직 없다** (`fieldVariantOf` `:239-251` 는 tone 을 그대로 돌려줌) — 한계 등급은 `neutral` 을 내지 않으므로 충돌은 없고 (등급 다섯 = `normal`(positive) · `warn`(notice) · `action`(negative) · `unknown` · `over`), `unknown` 의 tone 을 Phase 5 가 정한다. 「필드 정의 → 요소 prop」 자리는 `presence.ts catalogDerivedProps` (RAC owner 상태 → 부품 prop, 필드 정의를 읽지 않음) 가 **아니라** `catalog/resolution/resolver.ts` — `bindRowVariant` `:1335-1357` · `bindRowFormat` `:1366-1378` · Chart `:5551-5562`. Meter 를 더하는 자리 = `FIELD_VARIANT_TARGETS` (`fieldMeaning.ts:228` — 주석에 「ADR-343 adds Meter here」) · `fieldVariantOf` · `bindRowVariant`. 문서 Phase 5 의 「`catalogDerivedProps`」 표기는 이 자리로 정정한다.

**342 기간 이름 (구현본)**: `EndpointQuerySerialization` (`serialize.ts`) `listStyle :133` · `oneOfLimit :139` · `asOfParam :147` · `asOfNowValue :148` · `asOfEncoding :149` (열린 문자열) · `periodTimeZone :169` (boolean), zod `dataChange.ts:283-307`, `serverTimePath` `types/collection.types.ts:162` · `dataChange.ts:256`. 요청 쪽 `SerializedRequestItems.asOf` (`serialize.ts:217`) 는 `suffix` 에서만 `:947-948` 로 싣는다 (`body` 에 없음). **선언만 있고 읽는 코드가 없다**: `asOfNowValue` · `asOfEncoding` · `periodTimeZone`, `items.asOf` 를 쓰는 쪽 0, `serverTimeOf` 호출자 0 — Phase 3 이 채운다. `SerializationWarningCode` 에 `PERIOD` 없음 (`:281-300`).

**`BodyPeriodItem` 과 342 구현의 어긋남 (Phase 3 에서 맞춘다)**: (1) 기존 body 는 조건 `{ fields: string[], op, value?, … }` · 그룹 `{ op, items }` 이고 분기가 `"items" in item ? bodyGroup : bodyCondition` (`serialize.ts:521-560`) — `ViewPeriodCondition` 은 `fields` 도 `items` 도 없어 `bodyCondition` 으로 떨어져 터진다 → 세 번째 분기가 필요하다. (2) 기존 `value` 는 `fieldJson(field, value)` 로 필드의 ADR-313 표기이고 `BodyPeriodItem.value` 는 날짜 글자 · `Z` 붙은 ISO — 시작 · 끝 필드에 `encoding` 이 있으면 서버가 읽는 행 표기와 달라질 수 있다 → 항목 값도 필드 표기를 따를지 Phase 3 에서 정한다 (설계의 정규 형식이면 `timeZone` 과 함께 서버 계약으로 명시). (3) `BodyPeriod.start/end` 는 필드 key (문자열), 342 breakdown `:174` 는 「필드 경로」 — 기존 body `fields` 는 key 배열이므로 key 로 맞춘다 (342 문구를 이 기록으로 정정).

### Phase 0 — 값 참조 자리 · §2f 1 ~ 5 확정 (2026-12-13)

**§2a 정정** (12 파일은 그대로, 표에 없는 production 파일 0): `valueRef.ts:16-36 · 136-167` · `viewQuery.ts:122-142 · 169-221` 은 맞다. 더할 자리 — `viewQuery.ts:224-233 catalogRowQueryResolve` (parse 228 — 지금 새 종류는 리터럴 글자로 돌려줌) · `catalog/document/validation.ts:1003 · 1712 · 1740` (**보기 조건 값 · `enabled` 의 문서 검증 — `!` 로 시작하는 모든 글자를 참조로 보고 type 검사를 건너뛴다. 종류를 가르지 않으므로 `!params.x` · `!row.x` 도 지금 통과**). 문서가 「보기 조건에 허용되는 종류 검사」 자리로 적은 `catalog/document/graph.ts` 의 세 호출 (`:356` node props `!var` 색인 · `:1726` 입력 변수 prop · `:2082` Set state 의 참조 건너뛰기) 은 보기 조건이 아니다 — 종류 검사는 `validation.ts` 에 둔다. `catalogPreviewSession.ts:41` 은 import 만 있고 호출이 없다 — env 재료는 `readVariable :1187` · `itemReferences :1465`, resolve 를 부르는 곳은 `dispatcher.ts:289` 뿐. `parseRuleValueRef` 는 `event | item | var` 만 알아 (`valueRef.ts:26`) `!params.x` · `!row.x` 는 지금 리터럴 글자다. `!var.` 를 직접 보는 자리 (종류 추가 때 같이 본다): `catalog/document/viewRefs.ts:14-17` (변수 이름 바꿈) · `catalog/runtime/stateTemplate.ts:231 · 253 · 274 · 498-502` · `catalogPreviewSession.ts:6497-6498` · `graph.ts:2252` · `catalog/resolution/positions.ts:421` · `catalog/runtime/fieldValidation.ts:182`.

**§2f 1 확정 — `array.children` 안의 `reference`**: 의미를 읽는 곳이 없다. 저장 · 검증 (`validation.ts:712 · 717-721` 은 모양만) · zod (`schemas/dataChange.ts:157-165`) · Code 보기 복사 (`definitions.ts:134-145`) · JSON schema 내보내기 (`fieldsToJsonSchema.ts:59`) 만 통과시키고, `fieldReferenceOf` 호출처는 전부 최상위 schema 만 본다. 결정 3 은 배열 값을 참조로 다루지 않으므로 Phase 2 가 `validation.ts:717` 앞에서 깊이 > 0 의 `reference` 를 거절한다 (한 자리). 그 길로 들어오는 입구는 문서 JSON · Code 보기 · DataChange 뿐이고 열 편집기 UI 는 children 을 다루지 않는다.

**§2f 2 확정 — Meter `value` 에 `{field}`**: 지금 정상 길이 없다. `ROW_TEMPLATE_BINDABLE_PROP_KEYS` (`rowTemplateBindableProps.ts:17-33`) 의 `value` 는 field 의 시작값용이고 타입 표 (`:61-72`) 에 Meter 가 없어 패널 후보로 안 뜬다 (`rowTemplate.ts:272-282`). 글자를 쓰면 `graph.ts:2204-2212` 의 `propValueMatches` 가 `typeof value === "number"` 로 거절한다 (`PROP_TYPE_MISMATCH` — 호출처의 `bindingAccepts` 전달은 시험으로 확인하지 않음). 검증을 우회해 글자가 들어오면 resolver 가 `"42"` (글자) 로 보간하고 (`resolver.ts:1295-1299`) Canvas `catalogRenderValue` 는 `finite(props.value, 0)` 로 0 을 읽고 DOM (`delegatedDom.runtime.ts:3549-3565`) 은 `Number("42")` = 42 를 읽는다 — **Canvas ≠ Preview**. Phase 5 가 Meter `value` 를 행 값에 연결하려면 허용표 · 타입 표 · accepts 검증 · 글자 → 숫자 변환 네 곳을 같이 바꾼다.

**§2f 3 확정 — 반복 행 안 중첩 목록의 instance 경로**: 바깥 행마다 **같다**. 보관 키는 `compositionRoot.ts:2797` (`${ownerId}|${kind}|${instancePath?.join("/")}` — 문서의 `:2762` 정정) 이고, 읽는 쪽 `rowValuesOf :3452-3454` · `writesCascaderRows :10462`. resolver 가 바깥 행을 반복할 때 `childPath = [...instancePath, childId]` 는 행과 무관 (`resolver.ts:4715 · 4723-4730 · 5876 · 6164-6171 · 6246-6262`). `rows(authored, kind, ownerId, instancePath, sort)` (`compositionRoot.ts:2776-2782`) 에 바깥 행 인자가 없다. 지금은 안쪽 binding 이 바깥 행에 의존하지 않아 같은 키로 덮어써도 무해하다. 바깥 행 의존 읽기의 선례는 **`binding.key` 길**이다 — `resolver.ts:4195-4206` 이 `bindRowValue(node.binding.key, ownedRowing.row)` 로 행마다 키를 풀어 `rows({...binding, key})` 로 읽고 `compositionRoot.ts:2822-2831` 의 `catalogBindingKey` 를 거치므로 `rowsRead` 를 안 쓴다. **Phase 1 · 2 의 결정**: `!row` 를 읽는 보기도 이 길을 따른다 (풀린 값이 읽기 키에 들어간다) — `rowsRead` 의 키에 바깥 행 key 를 더하지 않고, `!row` 가 든 보기는 `rowsRead` 캐시를 건너뛰고 풀린 값을 포함한 키로 읽는다.

**§2f 4 확정 — `breadcrumbPageItems.ts` 는 `!row` 의 바깥 항목이 아니다**: 이 파일은 Breadcrumbs 의 trail 상세 페이지별 `cells` (`{ [pageId]: { name?, route? } }`) 만 돌려주고 (`:78-113`) 행 객체를 안 낸다. 호출은 `compositionRoot.ts:3064-3092 breadcrumbTrail` 한 곳 (Pages 시스템 collection 의 Breadcrumbs 만). resolver 에는 바깥 항목 **스택이 없다** — 가장 안쪽 행 `ownedRow = keyedRows?.[0] ?? ownedRowing?.row` (`resolver.ts:4204-4210`) 와 `repeatRows` 의 한 단계 `outerRow` (`:2261`) 뿐이다. 규칙 env (`RuleValueEnv`) 에도 행이 없다. 재사용할 것은 같은 **길** 이다 — `catalogPageRecordOf` (`pageRecord.ts:139`) + `catalogBindingKey` + `rows({collectionId, fieldMap:{value:keyFieldId}, key})` (`breadcrumbPageItems.ts:117-152`). 상세 페이지 본문이 `binding.key = {{ params.id }}` 로 얻는 `ownedRow` 가 「마지막 바깥 항목」 이다. Phase 1 은 resolver 가 보기 읽기에 가장 가까운 `ownedRow` (한 단계 — 반복 행이면 그 행, 한 항목 바인딩이면 그 항목) 를 `bindRowValue` 로 풀어 넘기고, 반복 행도 한 항목 바인딩도 없으면 상세 페이지 선언으로 키를 풀어 읽는다. 바깥 항목이 둘 이상 겹친 경우는 가장 가까운 것 하나다 (본문 「가장 가까운 반복 행 또는 한 항목 바인딩」 그대로 — 스택은 만들지 않는다).

**§2f 5 확정 — 보기 조건 값 편집기**: `CatalogFilterSection.tsx:723` 은 행 메뉴 안이다. 값 편집기는 `ConnectionRow` `:654-` 의 `:782-803` — `!connection.variable` 이고 `exists` · `notExists` 가 아니고 배열 값이 아닐 때만 글자 입력 `PropertyInput` (`dataView.fixedValue`, `:787`) 하나이며 (number · boolean 은 변환 `:789-801`) 값 출처를 고르는 선택기는 없다. 값이 `!var.<id>` 참조면 입력이 숨고 `skip` 입력 (`:805-815`) 과 읽기 전용 줄 (`:817-821`) 만 나온다 — 참조 출처를 바꾸는 UI 가 없다. 이 파일은 규칙의 값 선택기 (`valueOptions.ts:79-137` · `ValueField.tsx:178`) 를 쓰지 않는다. 새 조건은 `AddForm :849-` → `catalogStaticConditionCommand` (`viewAuthoring.ts:1135-`). Phase 1 의 패널은 `:782-803` 입력을 「직접 입력 · 변수 · 경로 값 · 이 항목의 필드」 선택으로 넓힌다.

**Phase 0 닫힘 (실행자 선언)**: 목록 대조 완료 · 지금 사실 3 `it.fails` · HC3 대조군 기록. 문서 contract 를 올릴 키 (§3 의 `reference.inverseLabel` · `rollup` · `limit` · `limitPart` · `periods`) 는 Phase 2 · 3 · 4 · 5 가 각자 올린다 (키마다 쓰는 Phase 가 달라 한 번에 올리지 않는다). 시계 · 파생 판정 · 집계 · 이름 정정은 위 Phase 0 절.

### Phase 1 (2026-12-13) — 조건 값 `!params` · `!row` (G1 닫힘)

**사용자 결정 2**: 권장안 (표본 항목으로 거름, 아니면 건너뜀 + 「표본」 표시).

**구현**:

- `interactions/valueRef.ts` — 종류 둘 (`params` `{name}` · `row` `{field}`), `VIEW_VALUE_REF_KINDS`. 규칙은 `!params` 를 풀고 (`RuleValueEnv.params`) `!row` 는 「읽을 수 없는 참조」 (`ok: false`). 규칙 env 의 `params` 는 `DispatchDeps.readParams` (`domView.runtime.ts` 가 `session.params`) 가 준다.
- `catalog/runtime/viewQuery.ts` — `catalogBindingQuery` 가 `!params` (세션 `params()`, 없으면 Canvas 표본 `sampleParams`) 와 `!row` (`outerRow` 인자 — `catalogOuterRowValue` 가 필드 id → key 를 `resolveFieldRef` 로, 둘째 단계는 참조 셀 `<key>.<대상 key>`) 를 읽는다. `names` 에 `params` 를 넣어 `refreshState({"params"})` 가 그 보기를 다시 읽는다. `CatalogRowQuery.sampled = { read, skipped }`.
- `catalog/runtime/viewRouteSample.ts` (새) — `catalogSampleParams` (상세 페이지 표본 항목 = 그 collection 의 첫 행 key) · `catalogDetailPageRow` (바깥 항목이 없을 때 상세 페이지의 항목 — 경로 있으면 그 행, 없으면 첫 행). 둘 다 `catalogPageRecordOf` 하나가 답한다 (ADR-339 HC2).
- `catalog/resolution/resolver.ts` — `CatalogRowBinding.outerRow` + `withOuterRow` (보기가 있는 binding 에만, 소유 노드 · 템플릿 자리 둘). 바깥 항목 = 가장 가까운 반복 행 `ownedRowing.row` 한 단계 (스택 없음 — Phase 0 §2f 4).
- `catalog/runtime/compositionRoot.ts` — 행 감싸개가 `!row` · `!params` 참조가 있을 때만 바깥 행 · 표본을 준비하고, 풀린 값을 `rowsRead` 보관 키에 넣는다 (`!row` 를 읽는 보기는 바깥 행이 다르면 다른 키).
- 패널: `valueOptions.ts` 에 그룹 `params` · `row` (+ `routeParams` · `rowFields` 소스), 조건 패널 `CatalogFilterSection.tsx` 에 「값 출처」 선택 (`catalogRuntime/viewValueSources.ts` — 페이지 경로의 `:이름` · 가장 가까운 바인딩 조상 또는 상세 페이지 항목의 필드), i18n 5 키.

**정하고 바꾸지 않은 것**: 문서 검증 (`validation.ts:1003 · 1712 · 1740`) 은 `!` 접두를 종류 구별 없이 통과시키고 보기 평가기가 못 읽는 참조는 「깨진 조건」 으로 건너뛰는 지금 계약 그대로다 — `!event` · `!item` 의 깨짐도 그대로. 종류별 사전 검사는 만들지 않았다 (본문 결정 1 의 「보기에 적힌 `!event` · `!item` 은 지금처럼 깨진 조건」).

**검증** (실제로 exercise 한 것):

- 단위 `adr343Phase1Refs.test.ts` 7 — 문법 왕복 · 규칙 env · Canvas 표본 (첫 엔진 → p1 p2) · `!row` 상세 페이지 폴백 · 상세 페이지가 아니면 skipped · Preview 경로 e1 / e2 · 바깥 행 둘 = 목록 둘 · 반복 행 안 중첩 목록 (resolver 경로) `[[p1,p2],[p3]]`. 원복 RED 2 — ① 표본 주입을 빼면 `[0,1,2]` (조건 건너뜀) ② `withOuterRow` 를 끄면 두 안쪽 목록이 둘 다 `[p1,p2]` (상세 페이지 폴백으로 떨어짐). 바이트 복원 확인 (`cmp`).
- live (`adr343-live.mjs`, Chrome · 실제 Builder 새 프로젝트) 5/5: Canvas 표본 p1 p2 · Preview 반복 행 안 목록 `[[p1,p2],[p3]]` · `/engines/e2` → p3 · 목록이 마운트된 채 경로가 바뀌면 (`Switch to e1`) p1 p2 (`refreshState({"params"})`) · page error 0.
- shared · builder 타입 검사 통과, 인접 Vitest (builder 27 파일 117건 · shared 3,129건) 통과. shared 의 4건 실패 (`componentRulesTable.static` 1 · `adr344HelperDefinitions` 2 · `adr336ScheduleBaseline` 1) 는 HEAD 에서도 같은 4건 — 이 변경과 무관.

**미확인 (LOW deferred)**: `rowsRead` 보관 키의 풀린 값 부분은 창 이동 (`rowRefresh === "window"` · `"columns"`) 경로에서만 쓰이는데 그 경로의 `!row` 시험은 두지 않았다 (가설: 키에서 값을 빼면 가상 목록의 두 번째 바깥 행이 첫 행의 안쪽 목록을 보임 — Phase 6 live 에서 가상 목록 시나리오가 있으면 확인). 규모: 추정 대비 1.5배 미만 · sub-group 0 · sliver 커밋 0.

### Phase 2 (2026-12-13) — 역방향 관련 목록 · 관계 행 건너 읽기 (G2 닫힘 — API 묶음 요청만 후속)

**사용자 결정 1**: 권장안 (관계 행을 건너 읽고, 배열 값은 조건으로 읽는다 — 배열 참조 타입은 선언하지 않음).

**구현**:

- `catalog/document/types.ts` · `schemas/dataChange.ts` · `validation.ts` · `collections/fieldReference.ts` — `reference.inverseLabel` (선택, 텍스트). 검증은 `reference` 가 중첩 필드 (`depth > 0` — 배열의 자식) 에 있으면 `REFERENCE_NESTED` 로 거절한다 (결정 1: 참조 셀은 한 칸 한 값). builder 의 `DataField.reference` 타입도 같다.
- `collections/relatedCollections.ts` (새) — `relatedCollectionsOf(collections, target)`: 다른 collection 의 참조 필드 중 target 을 가리키는 것 (자기 참조 제외) + 역방향 이름 (`inverseLabel` → 표 이름 → 같은 표에 둘 이상이면 「표 이름 · 필드 라벨」). 「참조하는 행 수」 (`CatalogFilterSection.tsx` `DerivedViews`) 가 같은 함수를 읽는다 — 계산을 옮겼다.
- `types/collection.types.ts` `PropertyDataBinding.related` (명령 입력 — `rowTemplateMode` 처럼 저장하지 않음) → `catalogBindingRef` 가 `view.where` 에 조건 하나 (`{ fields: [[참조 필드]], op: "equals", value: "!row.<key 필드>" }`) 를 만든다. 그래서 「연결 + 조건」 이 `catalogBindingCommand` 한 step · Undo 한 번이다 (`viewAuthoring.ts` 에 새 명령을 두지 않았다 — 같은 길이 이미 연결 명령).
- 패널: `CollectionBinding.tsx` 의 Data source 선택지에 「관련 항목」 묶음 (바깥 항목의 collection = `catalogViewValueSources(...).outerCollectionId` — Phase 1 의 같은 함수에 필드 하나 추가) 과 「테이블」 묶음. 관련 항목이 없으면 지금 모양 그대로. 항목 id 는 `related|<collection>|<참조 필드>`. 열 편집기 (`ColumnEditorPopover.tsx` `ReferenceTarget`) 에 「반대쪽 이름」 입력 (비우면 키 없음). i18n 5 키.
- `collections/view/comparison.ts` `viewTextIndex` + `evaluate.ts` `equalsCandidates` — 자식 표의 문자열 열을 `equals` 와 같은 뜻 (콜레이터 · 빈 칸 규칙 — `viewCompare` 가 oracle) 으로 색인하고, 맨 위 「그리고」 의 `equals` 하나가 있을 때 (64 행 이상) 후보 행만 전체 조건으로 다시 판정한다. 열에 목록 칸이 있으면 색인 없이 지금 길 그대로. 색인은 (원본 행 배열 × 필드 × locale × 민감도) 마다 한 번 (`WeakMap`).

**관계 행 건너 읽기**: 새 코드가 아니다 — 관련 목록 (역 1) 의 행이 참조 셀 (정 1) 을 가진다. 시험으로 고정 (`adr343Phase2Related.test.ts` 「relation row crosses」 — 엔진의 Mounts 가 가리키는 부품의 `part.name` 을 읽음).

**검증** (실제로 exercise 한 것):

- 단위: builder `adr343Phase2Related.test.ts` 5 (이름 규칙 · 연결 한 step + Undo + 저장 payload 에 `related` 0 · 중첩 참조 거절 + `inverseLabel` 보존 · 반복 행 100 × 부품 1,000 의 판정 호출 수 · 관계 행의 참조 셀) · shared `adr343TextIndex.test.ts` 5 (색인 = `viewCompare` `equals` — 민감도 4종 × 11 칸 × 11 값, 목록 칸이면 색인 없음). 원복 RED 3 — ① 색인 전처리를 빼면 판정 호출 100,000 (상한 3,000) ② `related` → `view` 변환을 빼면 연결에 조건이 없음 ③ 중첩 거절을 빼면 거절 안 됨. 바이트 복원 확인 (`cmp`).
- live (`adr343-live.mjs`, Chrome · 실제 Builder 새 프로젝트) 9/9 — Phase 1 5 + Phase 2: 빈 목록을 고르면 Design 패널의 Data source 선택지에 「Related items — Mounted parts (MOUNTS.ENGINE)」 와 「Tables」 묶음이 나옴 · 그것을 고르면 binding 이 Mounts + `engine = !row.f-eid` 이고 Canvas 가 표본 엔진 (e1) 의 m1 m2 · Undo 한 번에 연결이 사라짐 · Preview 에서 엔진 행마다 자기 Mounts `[[m1,m2],[m3]]` · page error 0.
- shared · builder 타입 검사 통과. 인접 Vitest — shared 3,134건 (기존 실패 4: Phase 1 기록과 같은 4건, HEAD 에서도 같음), builder 6,298건 (실패 3: `adr319PreviewCost` · `s2C1EnumValues` 는 소스를 HEAD 판으로 바꿔도 같은 실패 — 무관 · `sharedActionVocabulary` 는 이 변경의 「Tables → 표」 가 어휘표와 어긋나 「테이블」 로 고침).

**후속 (Phase 2 에 두지 않은 것)**: API collection 위의 반복 행 관련 목록은 바깥 행마다 요청이 하나다 (세션이 보기마다 자기 요청 — ADR-325 Decision 6). 본문 §2 의 「보이는 바깥 항목의 key 묶음 `oneOf` 한 번 + `oneOfLimit` 로 나눔 + 조각 하나가 실패하면 전부 값 없음 (HC1)」 은 세션의 요청 합치기 (`syncViewLists` / `splitViews`) 변경이라 만들지 않았다 — 로컬 · mock collection 은 이 Phase 로 한 번에 읽고, API collection 은 요청 수 = 보이는 바깥 행 수 (표시 창 100). Phase 6 의 live 전에 이 항목을 할지 사용자 확인이 필요하다.

**미확인 (LOW deferred)**: 「반대쪽 이름」 입력은 렌더만 (열 편집기 테스트 없음 — 단위 `relatedCollectionsOf` 가 값 읽기를 고정). 규모: 추정 대비 1.5배 미만 · sub-group 0 · sliver 커밋 0.

### Phase 3 (2026-12-13) — 기간 · 기준 시각 · 도래 조건 (G3 닫힘 — 후속 4건)

**사용자 결정 3 · 4 · 5 · 12**: 모두 권장안 (반열림 + 종료일 포함 선택 · 서버로 못 보내면 여기서 판정 · `withinNext` + 달력 계산 · 서버 기준일 하나 + 시간대).

**설계에서 바꾼 것 (실행자 결정)**: 기간 조건을 조건 트리의 세 번째 항목 종류 (`ViewPeriodCondition`) 가 아니라 **`ViewCondition` 의 한 모양** 으로 저장했다 — `{ id, fields: [], period, op: "validAt" | "overlaps", value? }`. 세 번째 종류로 두면 조건 트리를 걷는 22 파일 (필터 바 · 범위 · 편집 · 문구 · 주소 …) 이 모두 한 갈래를 더 알아야 하는데, 그 트리들은 실행 중 사용자 필터 UI 라 기간 항목을 실을 일이 없다 (컴파일러가 78 곳을 가리켰다). `ViewComparison` 에 `withinNext` · `validAt` · `overlaps` 를 더했고 (`VIEW_COMPARISONS_BY_KIND` 에는 `withinNext` 만 — 기간 연산은 목록에 없다), 문서 검증이 `period` 가 있으면 `op` 가 기간 연산 · `fields` 가 빈 배열 · 그 밖의 연산에는 `period` 없음을 강제한다. 저장 모양 · 뜻은 본문 결정 4 와 같다.

**구현**:

- `catalog/document/types.ts` · `validation.ts` · `schemas/dataChange.ts` — `CollectionEntry.periods` (`CollectionPeriod`: id · start · end · `endIncluded` · `asOfServer` · `dateOnly` · label; 검증 = id 유일 · 두 필드는 이 collection 의 최상위 필드 · 플래그는 `true` 뿐 · `asOfServer` 하나). `update_collection` 패치 (`null` = 지움), 스토어 ↔ 문서 ↔ 실행 데이터 투영 3 곳, builder `DataTable.periods`.
- `collections/period.ts` (새) — `periodSpanOf` (끝 정규화 한 번 — §3.1 표: 날짜만 · 시각 · 빈 값 · `endIncluded` = 끝 값의 지역 날짜 다음 날 0 시 · 끝 ≤ 시작 = 빈 기간) · `periodWindowOf` (기준 값 → 창: 값 없음 = 지금, 날짜 = 그 날 하루, 시각 = `[t, t+1)`) · `periodRangeOf` · `periodValidAt` = `scheduleSpanOverlaps` (두 번째 비교식 0 — 정적 게이트).
- `collections/view/evaluate.ts` — `readPeriodCondition` (직렬화기와 같은 한 답) · 준비 · 판정 · 설명이 같은 판정. `ViewRunInput.periods` · `now` · `timeZone`.
- `collections/view/comparison.ts` — `withinNext` + `viewShiftDay` (달 · 해는 달력, 일 말일 맞춤), `isRelativeDateOp` 로 `withinLast` · `withinNext` 를 읽던 9 곳을 같이.
- `collections/sessionClock.ts` (새 — 읽기 경로가 벽시계를 읽는 유일한 곳) · `catalog/runtime/viewClock.ts` (새 — 보기가 읽는 시계 단위: 값 없는 `validAt` = 기준 순간, `withinLast` · `withinNext` · 토큰 = 지역 날짜, 안 읽으면 없음 → 결과 memo 키).
- `catalog/runtime/dataBinding.ts` — `runBindingView` 가 시계 키를 memo 키에 넣고, 토큰을 날짜로 풀고 (`withTokensAsDays` — `catalogFilterItemsResolved` 재사용), 기간 · 기준 순간 · 시간대를 평가기에 준다. `CatalogRowQuery.now` ← `CatalogStateSource.now` ← 세션의 `clockNow`.
- 세션 (`catalogPreviewSession.ts`) — `clockNow` (진입 · 다시 읽기 (`loadRouted`) · 날짜 넘김 때 바뀜), `startDayClock` (다음 지역 자정 + 0.5 초에 기준 순간을 옮기고 모든 목록을 다시 읽는 타이머, `dispose` 가 끈다), 직렬화기 호출 4 곳에 `requestPeriods`.
- `collections/view/serialize.ts` — `body`: `periodTimeZone` 선언 endpoint 에 기간 항목 (필드 key · `endIncluded` · 값 = 날짜는 그 날 · 시각은 `Z` ISO · `timeZone`), 없으면 `PERIOD`. `suffix`: 사슬 전체에서 맨 위 「그리고」 의 `asOfServer` 기간 `validAt` 하나만 `asOfParam` 에 (`dateOnly` 기간 = 지역 날짜 · 아닌 기간 = `asOfNowValue` 또는 세션 기준 순간 · 시각 값 = 그 순간 · 표기 `asOfEncoding` — `iso` · `compactDate` (날짜만) · `epochMs` · `epochSec`; 쓸 수 없으면 `PERIOD`), 그 밖은 `PERIOD`. `PERIOD` 이면 `load: "all"` (전량 로드 → 여기서 판정, 상한 초과는 기존 거절). `viewQueryLimits` (패널 안내) 가 같은 판정 (`asOfConditionOf` 공유).
- 패널: Data 패널 표 설정 (⚙) 의 「기간」 (`CollectionPeriodsSection.tsx` — 이름 · 시작 · 종료 필드 · 종료일 포함 · 날짜만 · 서버 기준일 · 지우기, `update_collection` 한 건), 목록 「검색 · 필터」 의 「현재 유효만」 (`PeriodConditions` — 기준일 = 지금 · 변수 · 경로 값 · 바깥 항목 필드 · 직접 입력, 지우기), 명령 `catalogPeriodConditionCommand` · `catalogPeriodConditions`. i18n.

**Phase 0 핀**: F9 · F10 을 `it` 로 바꿨다 (F9 는 처음 핀의 `eq` 가 없는 연산자라 다른 이유로도 실패하던 것을 `equals` 로 바로잡음). F17 만 `it.fails` 로 남는다 (Phase 4).

**검증** (실제로 exercise 한 것):

- 단위 shared — `adr343Period` 10 (§3.1 경계 표: 종료일 포함 12/12 가 `[12/12, 12/13)` 과 겹침 · 12/12 정오 유효 · 12/13 0 시 무효 · 시작 12/12 09:00 · 서울 · UTC 반례 · 같은 날 만료 · 뒤집힌 · 길이 0 · 깨진 기간) · `adr343PeriodSerialize` 11 (body 항목 모양 · 서울 ≠ UTC 요청 · `periodTimeZone` 없음 = `PERIOD` · suffix 인자 값 표 — 지역 날짜 12/12 vs 12/11 · `compactDate` · 둘 이상 · 다른 기간 · `or`) · `adr343PeriodRun` 7 (같은 날 만료 11:59 → 12:01 · 같은 기준 순간 = 같은 답 · `@today` · `withinLast` · `withinNext` 가 같은 날짜를 읽음 · 날짜가 넘어가면 다른 답 · 시계를 안 읽는 보기는 날짜가 넘어도 결과 유지 · 달 · 해 달력 · 변수가 기준일) · `adr343OneClock.static` 14 (읽기 경로에 벽시계 0 · 판정은 `scheduleSpanOverlaps` 밖에서 끝을 비교하지 않음). builder `adr343Phase3Period` 8 (문서 검증 · diff · 「현재 유효만」 한 step + Undo + 연결 목록에 안 섞임).
- 원복 RED 7 — `endIncluded` 무시 · 날짜를 한 순간으로 · 시계 키를 memo 에서 뺌 (같은 날 만료 · F10 · 날짜 넘김 실패) · 기준 순간을 평가기에 안 줌 · 토큰을 글자로 (F9) …. 바이트 복원 확인 (`cmp`).
- live (`adr343-live.mjs`, Chrome · 실제 Builder 새 프로젝트) 15/15 — Phase 1 · 2 와: Data 패널 ⚙ 「Table settings」 에서 「Add period」 → `periods` 가 컬렉션에 쓰이고 시작 · 종료 필드 선택으로 고침 (`f-ffrom` · `f-fto`) · 목록의 「Valid now only」 → Canvas 가 지금 유효한 한 행만 (`f-now`; 끝난 행 · 2099 시작 행 제외) · Undo 한 번에 세 행 · Preview 에서도 같은 한 행 · page error 0.
- shared 3,541건 (기존 실패 4 — Phase 1 기록과 같고 HEAD 에서도 같음) · builder 9,318건 (실패 6: `adr319PreviewCost` · `s2C1EnumValues` · `panelStepReading` (`CatalogAccessibilitySection` — 이번 변경 밖) 3건은 HEAD 에서도 같거나 이 변경 밖, `TableSettingsPolicy` · `placeholderMessages` · `sharedActionVocabulary` 3건은 이 변경이 만들어 고침). 타입 검사 통과.

**후속 (Phase 3 에 두지 않은 것)**: ① 필터 바의 기간 필드 (`filterBarFields.ts` — 실행 중 사용자가 기준일을 바꾸는 칸) ② 일정 요소 역할의 기본값을 기간에서 채우는 패널 (`dateAxisRoles.ts`) ③ 서버 시각 보정 (`serverTimePath` — 세션 기준 순간을 서버 시각에 맞춤; 지금은 기기 시계) ④ 수식 `today()` · `now()` 의 세션 기준 시각 (`computeCells.ts:130` · `instance.ts:49-50` 은 지금처럼 기기 시계 — 한 계산 필드가 보기와 다른 시계를 읽을 수 있다). 모두 Phase 6 의 live 전에 할지 확인이 필요하다.

**미확인 (LOW deferred)**: 날짜 넘김 타이머의 실제 전환은 단위 (`runBindingView` 키) 로만 고정했고 세션 타이머 자체의 시험은 없다 (가설: `startDayClock` 이 자정에 `refreshRows` 를 부르지 않으면 열린 화면이 어제 결과로 남음 — 다음 읽기에는 맞다). 규모: 추정 대비 1.5배 이상 (조건 트리 22 파일 · 코드 보기 영향 · 시계 · 직렬화) — sub-group 0 · sliver 커밋 0.

### Phase 4 (2026-12-13) — 관련 행 집계 · 파생 필드 · 부풀림 규칙 (G4 닫힘 — 후속 5건)

**사용자 결정 6 · 7 · 8**: 모두 권장안 (수식은 참조 너머를 읽지 않음 · 참조 값의 합 · 평균 · 중앙값은 계산하지 않고 칸을 비움 · 「참고」 표지는 저작 표면 항상 + API 값은 실행 화면도).

**구현**:

- `catalog/document/types.ts` · `validation.ts` · `schemas/dataChange.ts` — `CatalogDataField.rollup` (`CatalogFieldRollup`: `from {collectionId, field}` · `fn` (`CATALOG_ROLLUP_FNS` 9) · `field?` · `orderBy?` · `where?` · `period?`). 검증: 수식과 한 필드에 같이 못 둠 (`DERIVED_ONE_KIND`) · 중첩 필드에 못 둠 (`ROLLUP_NESTED`) · key 필드가 될 수 없음 · 모양 검사 `rollupShape`.
- `collections/derivedField.ts` (새) — `isDerivedField` (수식 | 집계: 쓰기 · 보내기 · 가져오기 · 편집이 같이 묻는 한 판정) · `derivedFieldProblem` (`ROLLUP_TARGET_MISSING` · `ROLLUP_REFERENCE_INVALID` · `ROLLUP_FIELD_MISSING` · `ROLLUP_OF_ROLLUP` · `ROLLUP_PERIOD_MISSING`; 커밋 때 `graph.ts` `validateDerivedFields`). 참조는 `fieldReferenceOf` 만 거쳐 읽는다 (ADR-338 게이트).
- `collections/rollupCells.ts` (새) — `withRollupCells`: 자식 행을 참조 값으로 한 번 묶고 (행 배열 × 필드 WeakMap) 필드마다 `where` · `period` · `orderBy` 를 `runViewQueries` 로, 접기를 `viewAggregateOf` 로 낸다. 결과는 (부모 행 · 스키마 · 자식 행 · 시계 키) 로 캐시하고 `computedCopyOf` 사본에 쓴다 — 원본 행은 그대로. 자식이 아직 안 왔거나 일부면 빈 칸 (`rollupBlankOf` 가 이유를 패널에 알림).
- `catalog/runtime/dataBinding.ts` `rollupCellsTable` — 참조 셀 뒤 · 수식 앞. 모든 읽는 쪽 (보기 · 목록 · 표 · 트리) 이 이 행을 읽는다. `referenceCells.ts` 는 대상 표의 집계 필드를 참조 셀로 따라 읽지 않는다.
- 부풀림 규칙 (결정 7): `fieldMeaning.ts` 의 집계 거절 `crossed` (`FieldMeaningSource.path` · 글자 `""`) · `evaluate.ts` `viewAggregateCrossed` — 참조를 건너 읽은 값의 sum · mean · median 은 null.
- 읽는 곳 정리: 「써도 되는 필드」 를 `field.formula` 로 묻던 곳 (`intake/outgoing` · `normalizeRows` · `ganttTaskCreation` · `scheduleEditing` · `eventCalendarLocal` · 세션 `itemFields` · `serialize` COMPUTED) 이 `isDerivedField` 로.
- 패널: 열 편집기 「관련 행」 구획 (`FieldRollupSection.tsx` — 켜기 · 어느 표의 어느 참조 · 집계 · 입력 필드 · 현재 유효만), 헤더 칸 `data-computed` · 읽기 전용 (`isReadonlyField`) · 글리프 · JSON 스키마 · 저장 구획 필터.

**검증** (실제로 exercise 한 것):

- 단위 shared `adr343Rollup` 19 (아홉 접기 · `where` · `period` · 자식이 일부일 때 빈 칸 · 원본 행 불변 · 참조 셀 제외 · `crossed` · 파생 가져오기 · 내보내기) · builder `adr343Phase4Rollup` 10 (교차 검사 5 코드 · 3 단계 집계 속 집계 거절 · `isReadonlyField`). F17 (참조 경로 열 합 25 → 비움) 을 `it` 로 바꿨다.
- 원복 RED 4 — `isDerivedField` 가 집계를 안 봄 · `crossed` 거절 끔 · 평가기가 경로 값을 더함 · `where` · `period` 무시. 바이트 복원 확인 (`cmp`).
- HC3 (`ADR343_BENCH=1`) 증가분 p95: 부모 행 교체 1.34 ms · 자식 행 교체 1.40 ms (게이트 ≤ 16 ms) · 적중 ≈ 0.03 ms (≤ 0.1 ms). 대조군 p95 0.14 / 0.05 / 0.04 ms.
- live (`adr343-live.mjs`, Chrome · 실제 Builder 새 프로젝트) 18/18 — Phase 1 ~ 3 과: Engines 에 집계 열 (개수 · 첫 값) 을 쓰고 → Data 패널에서 Engines 표를 열어 파생 열 헤더 (`data-computed`) 가 보이고 → 그 열 편집기에 「Related rows」 구획과 켜진 스위치 → Preview 의 엔진 행 둘이 `n=2 first=m1` · `n=1 first=m3` (자식 표 행에서 센 값 · 순서 접기). 페이지 오류 0.
- 회귀: shared 4,344 중 실패 5 — `componentRulesTable.static` · `adr344HelperDefinitions` 2 · `adr336ScheduleBaseline` 은 Phase 1 때 HEAD 와 같음을 확인한 것, `rangeCalendarSelection.static` 은 읽는 `RangeCalendar.css` 를 이 변경이 건드리지 않음 (HEAD 대조는 안 함). builder 15,514 중 실패 13 — 이번 변경 밖: `adr319PreviewCost` · `s2C1EnumValues` · `panelStepReading` (Phase 1 때 HEAD 와 같음 확인) · `actionIcons.static` (`fieldEditor.ts` 의 `ArrowUpToLine` — 이 변경 밖 파일) · 브라우저 프로젝트 chart 3 · parity 4 (이번 변경이 닿지 않는 chart · 서체 · RAC 상태 규칙 — HEAD 대조는 안 함). `interactionWhenReach` Chart 1 건은 전체 실행에서만 실패하고 단독 277/277 통과. 이번 변경이 낸 게이트 실패 셋 (`adr338OneReference` · `oneEvaluator` · `sharedActionVocabulary`) 은 고쳤다 — 참조는 `fieldReferenceOf` 로, 평가기 호출자 목록에 `rollupCells.ts` 를 올리고, 영어 같은 이름은 한국어도 같게.

**후속 (Phase 4 에 두지 않은 것)**: ① 열 편집기의 `where` · 정렬 입력 (문서 · 명령은 받음 — 지금 화면은 켜기 · 표 · 집계 · 입력 필드 · 현재 유효만) ② 결정 8 의 「참고」 표지 (참조 값 집계가 비워진 칸 · API 값) ③ 서버가 준 행 (`arrivedRows` — pinned · 묶음 행) 에 집계 적용 ④ Chart `budgetAggregate` 가 참조 값을 더하는 경로의 `crossed` ⑤ 표를 넘는 `DERIVED_CYCLE` 그래프 — 집계 속 집계를 거절하므로 지금 도달 가능한 순환이 없다. 한계 간선 (Phase 5) 에서 만든다. ② · ④ 는 Phase 6 의 live 전에 닫는다.

**라벨 한계 (확인한 사실)**: 목록의 라벨 역할 (`fieldMap.label`) 은 글자 필드만 읽고 (`readStringField`) 숫자 셀은 항목의 `name` 으로 돌아간다 — 집계 개수를 목록 라벨로 쓰려면 행 템플릿 토큰 (`{#필드 id}`) 으로 쓴다. 집계가 만든 문제가 아니라 숫자 필드 일반의 동작이다.

### Phase 5 (2026-12-13) — 한계 · 등급 · Meter · ProgressBar 읽기 (G5 닫힘 — 후속 5건)

**사용자 결정 9 · 11**: 모두 권장안 (Meter 막대에 단계 눈금을 그리지 않음 · 읽을 수 없는 한계는 「확인 불가」 다섯째 등급, 잔여 · 사용률은 비우고 사유 「한계 값 확인 불가」).

**구현**:

- `catalog/document/types.ts` · `validation.ts` · `schemas/dataChange.ts` — `CatalogDataField.limit` (`max` · `min?` · `warn?` · `action?` · `direction?`, 값 = 숫자 | 필드 id 경로) · `limitPart` (`of` = 같은 표의 한계 있는 필드, `part` = 등급 · 잔여 · 사용률). 검증 `LIMIT_*` 13 코드 (한계 속 한계 · 파생 한 종류 · 값이 숫자 필드 · 천장 필수 · 단계 구간 · 방향 · 천장이 바닥 위 · 등급 선택지 다섯 값 · 대상 …).
- `collections/limitLevel.ts` (새) — `limitOutcome` (§3.2 순서: 값 · 천장이 비면 셀 없음, 대상 행 없음 · 읽을 수 없는 수 · 천장 ≤ 바닥이면 `unknown`, 구간 단계 = 누적은 바닥 + p × 폭 · 잔여는 천장 − p × 폭) · `limitLevelOptions`.
- `collections/limitCells.ts` (새) — `withLimitCells` (행마다 한계 읽기 함수 `limitReaderOf` — 자기 필드 경로와 참조 한 단계, 대상 표가 덜 왔으면 빈 칸 · 대상 행이 없으면 `unknown`) · `registerRowLimits` (요소가 같은 읽기를 쓰도록 행에 붙임).
- `collections/limitElements.ts` (새) · `catalog/resolution/resolver.ts` `bindRowLimit` — Meter · ProgressBar 의 `value` 에 필드 토큰을 쓰면 `minValue` · `maxValue` (Meter 는 `variant`: normal → positive · warn → notice · action · over → negative) 가 그 행의 한계에서 채워진다. 노드가 직접 쓴 값이 이긴다 (원본 템플릿의 기본값은 직접 쓴 값이 아님). `graph.ts` `validatePropWrites` 가 이 두 prop 의 토큰만 허용.
- `collections/derivedField.ts` — `isLimitPartField` · `limitAndGraphProblem` (노드 = 컬렉션 · 필드 id, 간선: 집계 → 자식 입력 · 정렬 · 조건 · 기간 필드, 한계 파생 → 값 필드 · 한계 경로 필드, 수식 → 같은 행 필드 (식 엔진 로드 후, `FormulaRuntime.rootsOf`)) · 순환 `DERIVED_CYCLE` · 집계의 접기 닫힌 표 `ROLLUP_LIMIT_FN`.
- `collections/rollupCells.ts` · `view/evaluate.ts` — 선택지 순서로 최소 · 최대 (`viewAggregateOf` 의 순서 인자) · `viewRunReferences` 의 `derive` 훅 (자식 행이 한계 셀을 갖게) · `serverFirst` (API 컬렉션은 서버가 준 집계 값이 이김 — `dataBinding.rollupCellsTable` 연결).
- `collections/fieldMeaning.ts` — Chart 측정값이 참조를 건넜으면 (`path.length > 1`) 기본 `sum` 을 거절 (`budget: true`), 사용자가 고른 `sum` 은 허용 · `referenceCells.ts` 는 한계 · 집계 파생 필드를 참조 셀로 읽지 않고 `path` 를 싣는다.
- 패널: `FieldLimitSection.tsx` · `fieldLimit.ts` (새), `ColumnEditorPopover` (「Limit」 구획 — `field.id` 가 있으면 수식 · 집계 값에도), `FieldRollupSection` (한계 파생 입력일 때 닫힌 접기 표, 등급을 접으면 부모 필드에 선택지가 붙음 · `where` 한 줄 · 정렬), `operationNotice` (`LIMIT_*` · `ROLLUP_LIMIT_FN` · `DERIVED_CYCLE` · `ROLLUP_OF_ROLLUP` 안내 — `ROLLUP_*` 도 같이 평문), 데이터 저장 · JSON 스키마 · 글리프의 파생 판정.

**검증** (실제로 exercise 한 것):

- 단위 shared `adr343LimitLevel` 29 · `adr343Limit` 24 · `adr343ChartCrossed` 5 · `adr343LimitElements` 8 · `adr343Rollup` 21 (serverFirst 2 추가), builder `adr343Phase5Elements` 7 · `adr343Phase5Panel` 12.
- 원복 RED 12 — 핵심 8 (읽을 수 없는 값을 정상으로 · 등급 순서 무시 · 순환 검사 끔 · 한계 단계 미적용 · 자식 행에 한계 셀 없음 · 펼침 검사 끔 · 없는 대상을 빈 칸으로 · 구간 단계를 값으로) + 요소 4 (한계 읽기 제거 · 직접 쓴 값 우선 제거 · 인스턴스 → 루트 전달 제거 · 등급 → variant 표 제거). 바이트 복원 `cmp`.
- live (`adr343-live.mjs`, Chrome · 실제 Builder) 23/23 — Phase 1 ~ 4 와: Engines 에 숫자 열 `used` (75 · 95) → Data 패널 열 편집기에서 「Limit」 구획이 보이고 「Read the value against a limit」 를 켜면 `limit.max = 100` 이 문서에 쓰이고 → 「Also create a usage field」 + 「Create grade field」 로 `usedLevel` (다섯 선택지 순서대로) · `usedRatio` 가 한 번에 생기고 → 주의 70 · 조치 90 · 천장 120 을 쓴 뒤 Preview 의 엔진 행이 `level=Caution ratio=0.625` · `level=Action needed ratio=0.7916…`, 값이 `{#used}` 인 Meter 가 `aria-valuemax=120 · aria-valuemin=0` 이고 `data-variant` = notice · negative. 페이지 오류 0.
- 회귀: shared 4,417 중 실패 5 — 이전과 같은 4 (`componentRulesTable.static` · `adr344HelperDefinitions` 2 · `adr336ScheduleBaseline`) + `rangeCalendarSelection.static` (이 변경이 건드리지 않는 CSS). builder 15,547 중 실패 10 — 이전 목록 (`adr319PreviewCost` · `s2C1EnumValues` · `panelStepReading.static` · `actionIcons.static` · browser chart 2 · parity 2) 외에 `nativeControls.static` (패널의 native `<button>` → RAC `Button` 으로 고침 — 통과) · `adr310VirtualTable` (단독 실행 통과, 전체 실행에서만 시간 초과). type-check shared · builder PASS.

**후속 (Phase 5 에 두지 않은 것)**: ① Chart 「한계에서 채우기」 — `bands` 가 gauge 구간으로 정해져 있지 않고 Chart 값 키 ↔ 필드 id 대응 경로가 없음 ② 한계 셀 · 서버가 준 행 (`arrivedRows`) 의 `serverFirst` ③ Canvas 의 Meter live 확인 ④ Chart 의 사용자가 고른 `sum` 거절 · `budgetAggregate` ⑤ HC3 측정 (한계 셀 증가분).

**결정으로 정한 차이**: 중단점 `CatalogFieldLimit` 의 `tones` 키는 만들지 않았다 (등급 선택지가 톤을 가지므로 중복). 수식 간선은 식 엔진이 로드된 뒤에만 그래프에 들어가므로 (미로드 수식은 잎) 수식을 거친 순환은 엔진이 뜬 뒤 첫 커밋부터 거절된다. Phase 6 의 Code 보기가 `limit` · `limitPart` 를 읽는다 (`fieldCoverage` 는 지금 `notInCode`).

### Phase 6 (2026-12-14) — Code 보기 · 「참고」 표지 · API 묶음 요청 · 종결 (G6 닫힘, Implemented)

**사용자 결정**: Phase 2 후속 「API 묶음 요청」 을 이번에 넣는다 (사용자가 답함). 결정 8 의 「참고」 표지는 권장안 (저작 표면 항상 + API 값은 실행 화면도).

**구현**:

- Code 보기 (`codeView/generate.ts` · `types.ts` · `fieldCoverage.ts`, builder `codeView.ts`): `!params` → `useParams()` 읽기, `!row` → 항목을 받는 보기 함수 (`partsView(item)`), 기간 → `validAt` · `overlaps`, 상대 날짜 → `withinNext` · `withinLast` (단위 포함 — 전에는 정의 없는 `daysUntil` 을 불렀다), 집계 필드 → `derived` 열 (아홉 접기 · `where` · `period` · `orderBy`, 선택지 필드의 최소 · 최대는 `byOrder` 로 선택지 순서), 한계 파생 → `limitOf(...)` 의 `level · remaining · ratio`, Meter · ProgressBar → `meterLimit` · `progressLimit` spread. 셀 단계는 Builder 와 같은 순서 (참조 → 집계 · 한계 → 수식). `fieldCoverage` 의 `periods` · `rollup` · `limit` · `limitPart` 가 실제 자리로, `referenceMark` 는 `notInCode`. 새 도우미 이름은 기존 `filter` · `token` 처럼 가상 모듈 (`CODE_VIEW_HELPERS_MODULE`) 이고, inverse 는 이 형태를 읽지 않아 고치면 `outsideVocabulary` 로 거절된다.
- 「참고」 표지: `CatalogDataField.referenceMark?: false` (집계 · 한계 파생에만 — `REFERENCE_MARK_TARGET`), `catalogBoundRows` 가 `referenceMarks` (API 컬렉션 `useMockData === false` 의 표시 대상 필드 key) 를 싣고 `tableColumns.ts` 가 표지 열의 보이는 머리글 Text 노드 (`Column > frame > Text`) 에 「참고」 / "ref." 를 붙인다 (열 선택 메뉴 글자 · Column key 는 그대로). 저작 표면: `DataGrid` 열 머리글 (`.datagrid-column-mark`) · `CollectionBinding` 필드 피커 항목 · 열 편집기 스위치 「Show the Ref. mark when an API fills the table」. 차이: 「값 옆」 표시는 Text 토큰 경로에 붙일 자리가 없어 하지 않았다.
- API 묶음 요청 (`runtime/viewQuery.ts` `catalogRowBatchOf` · `collections/view/rowBatch.ts` · `catalogPreviewSession.ts` `startRowBatches` · `runRowBatch`): 바깥 행마다 따로 등록하던 보기 질의 (이전에는 `!row` 를 풀지 않고 자식 표 전체를 한 번 불러와 로컬에서 걸렀다 — 문서의 「행마다 요청」 은 코드와 달랐다) 를 같은 모양끼리 `<필드> oneOf [key…]` 로 묶는다 (`oneOfLimit` 크기로 잘라 병렬 · 선언 없으면 하나 · `listStyle` repeat / comma). 묶음은 한 값이 `equals !row.<필드>` 조건 하나에만 쓰인 보기만. 응답은 필드 값 색인으로 나눈 뒤 각 행 보기 조건으로 다시 거른다. 조각이 하나라도 실패하면 모든 목록이 값 없음 + 경고 (HC1). 쪽 · 합계를 선언하지 않은 endpoint · `oneOf` 를 못 싣는 형식 · 상한 초과는 행마다 요청으로 돌아간다. 자정이 지나면 시각을 싣는 응답은 다시 요청한다 (`startDayClock` → `loadRouted`).
- 규칙 문서: `.claude/skills/composition-patterns/reference/collection-store.md` 「관계 읽기 · 파생 필드 · 한계 (ADR-343)」 (`data-interaction.md` 는 크기 상한이라 참조로 둠).

**판독 (1 + 수리 검증)**: 독립 판독에서 HIGH 2 · MEDIUM 3 (+ LOW 1) 을 production 재현 시나리오와 함께 받아 실패 테스트부터 수리했다 — 한계 셀 · 집계의 캐시가 식 엔진 로드 여부를 키에 넣지 않아 로드 전 빈 답이 세션 내내 남음 (`adr343LimitEngineLoad`) · 묶음 응답이 쪽을 선언하지 않은 endpoint 에서 첫 쪽만 오고 완결로 저장됨 · 자정 뒤 as-of 응답이 그대로 · Code 보기의 등급 min / max 가 글자 순서 · Code 보기의 셀 단계가 수식 → 집계 순서 · 배열 셀이 묶음에서 빠짐. 미확인 가설 (resolver 의 template authored 판정 · 표지 열 key 매칭) 은 재현 시나리오가 없어 LOW 로 둔다 (live 에서 Column key 는 늘 있었고 표지가 보였다).

**검증**: 원복 RED — Code 보기 11 · 표지 7 · 묶음 10 (1 생존 — 앞선 `load` · 빈 파라미터 검사와 겹치는 이중 방어) · 한계 12 (Phase 5) · 엔진 로드 캐시 (테스트가 수리 전 실패). live 24/24 + 회귀 live 338 18/18 · 338-server 9/9 · 337-g3 38/38 · 339 PASS. 상세 수치와 못 본 것: 본문 Live Exercise.

**남은 후속 (ADR 밖)** (한계 셀의 `serverFirst` · `arrivedRows` 의 집계 · 한계는 2026-12-14 닫힘): Chart 「한계에서 채우기」 · Canvas Meter live · HC3 (한계 셀 증가분) · 사용자가 고른 `sum` 의 Chart 참조 값 거절 · 필터 바 기간 필드 · 날짜 축 역할 기본값 패널 · `serverTimePath` 정정 · 수식 `today()` · `now()` 의 시계 통일 · Phase 4 의 「참고」 외 나머지 (`budgetAggregate`) · 묶음 요청의 실제 서버 확인.
