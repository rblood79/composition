# ADR-343 design breakdown — 관계 읽기

> 본문: [ADR-343](../343-relation-read-reverse-list-period-rollup-limit.md). 이 문서는 구현 단위 · 파일 · 목록을 든다. 결정은 본문에 있다.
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
