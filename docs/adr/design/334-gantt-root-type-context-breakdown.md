# ADR-334 breakdown — Gantt 를 전용 type 으로

> ADR: [334-gantt-root-type-context.md](../334-gantt-root-type-context.md). 이 문서는 구현 상세다 — 결정은 ADR 본문이 정본이다.
> 경로는 따로 적지 않으면 `packages/shared/src/catalog/` 기준. 줄 번호는 HEAD `f796b932a` (2026-12-04) 실측이고 Phase 0 에서 다시 대조한다.

## 1. 분리 점검 (4 질문)

ADR 본문 Status 에 적었다. 요약: base = ADR-315 (Table), 응용 = Gantt — 방향 그대로. 이 ADR 은 ADR-323 결정 5 하나를 대체하고 323 을 나누지 않는다. 결정 5 의 근거 (「새 type 은 같은 기구를 두 번 등록」) 는 루트만 등록하는 구조에서 성립하지 않는다 (§3).

## 2. 지금 구조 (실측)

### 2.1 문서 · 원본

| 항목           | 지금                                                                                                              | 근거                                            |
| -------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| 원본 정의      | 셋 — `Gantt` (`GANTT_GROUP_ID`) · `GanttNav` (`GANTT_NAV_ID`) · `GanttView` (`GANTT_VIEW_ID`), 모두 `accepts: {}` | `document/ganttOrigins.ts:24-48`                |
| Gantt template | `type-Group` > GanttNav instance + GanttView instance, slot `Parts`                                               | `ganttOrigins.ts:216-235`                       |
| GanttNav       | `type-Toolbar` > 오늘 · scale Select · CalendarHeader (이전 · 기간 · 다음) · − · + · 작업 추가                    | `ganttOrigins.ts:155-215`                       |
| GanttView      | `type-Table` (template `lib:template:component-gantt`) > TableHeader (slot `Columns`) + TableBody (slot `Rows`)   | `ganttOrigins.ts:298-374`                       |
| 팔레트         | Table 의 생성 변형 `schedulePreset: "gantt"` → Gantt 그룹 원본                                                    | builder `catalogRuntime/paletteInsert.ts:66-80` |

Code 보기 (2026-12-04 live): 페이지는 `<Group><Toolbar>…</Toolbar><Table className="table-2">…</Table></Group>`, 원본 파일 `node_modules/@composition/library/Gantt.tsx` 는 `<Group className="group"><Toolbar /><Table className="table" /></Group>`.

### 2.2 값이 있는 자리

| 값                                                           | 자리                                                                        | 근거                                                                       |
| ------------------------------------------------------------ | --------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| 축 속성 14                                                   | 시간축 `Column` 의 prop                                                     | `bindings/Column.binding.ts:48-160`                                        |
| 보기 상태 (scale · anchor · start · end · offset · zoom)     | `CatalogTableState.timeline` — 시작값은 열의 prop                           | `runtime/tableState.ts:65-78`, `resolution/tableTimelineSource.ts:235-239` |
| 기능 스위치 16 · 막대 글자 위치 · 격자선 · 목록 폭 · 행 이동 | `timeline` 상태만 (작성 시작값 없음)                                        | `tableState.ts:38-78`, `tableTimelineSource.ts:240-244`                    |
| size (툴바)                                                  | GanttNav (Toolbar) 의 size → ActionButton · Select                          | `document/sizePropagation.ts:184-198`                                      |
| 데이터 연결                                                  | GanttView 의 Table 노드 (`node.binding`) — Gantt 를 고르면 대상을 바꿔 준다 | `runtime/dataBinding.ts:145-158`                                           |
| 날짜 축 역할                                                 | 연결의 `fieldMap` (`dateAxisRoles` 의 `Gantt`)                              | `packages/shared/src/collections/dateAxisRoles.ts:14-51`                   |

### 2.3 연결

- resolver: `tableColumns.ts:515-590` 이 첫 시간축 열의 prop 과 `state.timeline` 으로 축 값을 만들고 `:1027` 에서 Table record 의 `catalogTimelineSource` (JSON) 에 싣는다.
- 툴바 투영: `resolution/ganttGroup.ts:48-110` `projectGanttNav` 가 형제에서 그 값을 읽어 `period` (CalendarHeading 글자) · `scale` (Select 값) · `scale-value` 를 채우고 이전 · 다음 · − · + 의 `aria-label` 을 넣는다. 호출은 `resolver.ts:5568` (template id 가 `GANTT_GROUP_TEMPLATE` 일 때).
- DOM: `runtime/ganttNavigation.components.tsx:21-104` 가 `ganttNavPart(sourceId)` 로 부품을 가려 `onPress` · `onChange` 를 붙인다 (`ganttControl` — `domBinding.components.tsx` · `domBinding.runtime.ts`). 상태 쓰기는 `runtime.schedule.tables.setTableState(owner, { timeline })`.
- Canvas: builder `catalogRuntime/canvasBinding.ts:1190` · `:3287-3296` · `:4081` 이 `isGanttPart` · `catalogGanttNavigation` 으로 다시 그릴 record 를 고른다. 막대 · 눈금 그림은 `tableTimelineShapes.ts`.

### 2.4 전용 분기 (지우거나 type 기준으로 바꿀 것)

| 자리                                                                                              | 하는 일                                                                             | 처리                                                            |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `runtime/dataBinding.ts:151`                                                                      | Gantt 에 연결하면 대상을 GanttView 로                                               | type 의 연결 부품 선언으로 (§6.3)                               |
| `resolution/positions.ts:154` · `:535`                                                            | 그룹 없는 GanttView 를 그룹 자리로 보여 줌                                          | 삭제 (옛 모양 투영)                                             |
| `resolution/resolver.ts:3310-3321`                                                                | 그룹 없는 GanttView 에 `legacyGanttGroup`                                           | 삭제                                                            |
| `resolution/ganttGroup.ts:114-158`                                                                | `legacyGanttGroup`                                                                  | 삭제                                                            |
| `resolver.ts:3970-3975`                                                                           | GanttView 의 새 작업 행 template                                                    | type `Gantt` 의 부품 기준으로                                   |
| `resolver.ts:4731-4733` · `:4983` · `:5568`                                                       | 툴바 · 그룹 template id 로 prop 주입 · 투영 호출                                    | type 기준 투영 한 곳으로                                        |
| `resolver.ts`의 `boundTableRows` · 기본 셀의 날짜 역할, `document/types.ts`의 `catalogRowDisplay` | 리소스 행·순서, 매핑한 셀 값, 가상 행 기본값을 옛 template·definition 문자열로 판정 | §6.3의 소유 Table 판정을 사용하고 배치 시 가상 행 기본값을 보존 |
| `document/sizePropagation.ts:194`                                                                 | `catalogGanttNavigation` 이면 Select 도 size 를 받음                                | `Gantt` 의 size 전달 목록으로                                   |
| builder `paletteInsert.ts:79`                                                                     | `schedulePreset` → 그룹 원본                                                        | 삭제 (팔레트 type `Gantt`)                                      |
| builder `frameName.ts:65-67`                                                                      | 세 원본의 Layers 이름                                                               | type 이름으로                                                   |
| builder `RowDisplayChoice.tsx:85`                                                                 | GanttView 면 가상 행 기본                                                           | Gantt 안의 Table 기준으로                                       |
| `document/ganttIdentity.ts`                                                                       | id 상수 · `ganttNavPart` · `authoredGanttViewOf`                                    | 삭제 또는 type 기준 한 함수로                                   |

## 3. 목표 구조

```
Gantt                     type — 속성 · 상태 주소 · Provider (자식은 Parts slot)
├─ Toolbar                RAC Toolbar (S2 ActionButtonGroup)
│  ├─ ActionButton  slot="today"
│  ├─ Select        slot="scale"
│  ├─ CalendarHeader > CalendarMonth
│  │  ├─ ActionButton  slot="previous"
│  │  ├─ CalendarHeading  slot="title"
│  │  └─ ActionButton  slot="next"
│  ├─ ActionButton  slot="zoomOut"
│  ├─ ActionButton  slot="zoomIn"
│  └─ ActionButton  slot="addTask"
└─ Table                  Gantt가 소유한 RAC Table — 정렬 · 필터 · 묶음 · 편집 · 가상 스크롤 그대로
   ├─ TableHeader (slot Columns) > Column … · Column columnKind="timeline"
   └─ TableBody (slot Rows) > Row …
```

Code 보기:

```tsx
import { Gantt } from "@composition/components/Gantt";
import { Toolbar } from "@composition/components/Toolbar";
import {
  Cell,
  Column,
  Row,
  Table,
  TableBody,
  TableHeader,
} from "@composition/components/Table";

<Gantt defaultScale="week" defaultDate="2026-11-23">
  <Toolbar>…</Toolbar>
  <Table>…</Table>
</Gantt>;
```

새 type 이 등록하는 것은 루트뿐이다 — binding (속성) · rule (세로 배치) · DOM renderer (Provider) · 출처 · slot 표 · 팔레트 · Code 보기 파일. Table 쪽 등록은 하나도 늘지 않는다.

## 4. 속성 표 (루트로 가는 것)

이름은 사용자 결정 4 (확정 2026-12-04 — 시작값 `default*` · 기능 스위치 묶음 칸 하나) 다. 줄 단위 목록은 Phase 0 에서 코드와 다시 대조한다.

| 지금 자리 · 이름          | 루트 이름 (권고)   | 종류                                     | 비고                                                        |
| ------------------------- | ------------------ | ---------------------------------------- | ----------------------------------------------------------- |
| Column `axisScale`        | `defaultScale`     | enum day · week · month · quarter · year | 시작값 (RAC `default*`)                                     |
| Column `axisStart`        | `defaultDate`      | date                                     | 시작 기준 날짜 — EventCalendar `defaultDate` 와 같은 이름   |
| Column `axisZoom`         | `defaultZoom`      | number 0.5 ~ 3                           | 시작 확대                                                   |
| Column `axisEnd`          | (Phase 0 판정)     | date                                     | 「Fallback period end」 — 지금 쓰이는지 확인 뒤 유지 · 삭제 |
| Column `timeZone`         | `timeZone`         | string (IANA)                            | 323 결정 7                                                  |
| Column `showWeekends`     | `showWeekends`     | boolean                                  |                                                             |
| Column `showToday`        | `showToday`        | boolean                                  |                                                             |
| Column `isReadOnly`       | `isReadOnly`       | boolean                                  | 읽기 전용이면 작업 추가 버튼이 없다 (지금과 같다)           |
| Column `scheduleMode`     | `scheduleMode`     | enum single · multiple                   |                                                             |
| Column `overlapPolicy`    | `overlapPolicy`    | enum allow · clamp · reject              |                                                             |
| Column `workingDayMoves`  | `workingDayMoves`  | boolean                                  |                                                             |
| Column `nonWorkingDays`   | `nonWorkingDays`   | string                                   |                                                             |
| Column `holidays`         | `holidays`         | string                                   |                                                             |
| Column `snapUnits`        | `snapUnits`        | number                                   | 323 결정 8                                                  |
| 상태 `barLabel`           | `barLabel`         | enum inside · outside · auto             | 새 작성 칸                                                  |
| 상태 `timelineLines`      | `timelineLines`    | enum vertical · both · none              | 새 작성 칸                                                  |
| 상태 `hidden` (기능 16)   | `hiddenFeatures`   | 묶음 칸 하나                             | 스위치 16 개를 따로 두지 않는다                             |
| 상태 `treeWidth`          | `defaultTreeWidth` | number                                   | 시작 폭 — 실행 중 끌어 바꾼 값은 상태                       |
| GanttNav (Toolbar) `size` | `size`             | size                                     | 루트 → 툴바 · 표 (지금 GanttNav 의 size 전달 목록을 루트로) |
| Table `density`           | `density`          | enum                                     | Phase 0 에서 표의 다른 시각 prop 중 루트로 올릴 것을 가린다 |
| Table 노드의 연결         | 「Data source」 칸 | binding                                  | 사용자 결정 1 (확정) — 패널은 Gantt, 저장은 Table           |

`Column` 에 남는 것: `columnKind` (시간축 표시). `d2Provenance.ts` 의 `Column` 항목에서 위 이름을 빼고 `Gantt` 항목에 넣는다.

`moves`는 실행 중 바꾼 Gantt 행 순서를 저장하는 보기 상태다. 리소스 묶음에도 같은 이동 순서를 적용한다 (§6.3).

## 5. slot · Context

### 5.1 slot 표 (`runtime/racSlot.ts` 의 손 작성 표에 `Gantt` 추가)

| 소비 Context | slot                                                             | 기본 slot | 주는 값                                             |
| ------------ | ---------------------------------------------------------------- | :-------: | --------------------------------------------------- |
| Button       | `today` · `previous` · `next` · `zoomOut` · `zoomIn` · `addTask` |   있음    | `onPress`, 이전 · 다음 · 축소 · 확대의 `aria-label` |
| Heading      | `title`                                                          |   있음    | 기간 글자                                           |
| Select       | `scale`                                                          |   있음    | 값 · `onChange`                                     |

- `scale`에 실제로 연결된 Select는 보기 선택용 `value/defaultValue`와 자체 상태 쓰기 콜백을 일반 Select binding에서 주입하지 않는다. 실행 값과 `onChange`는 루트 Provider가 공급한다. 하나를 선택하면 루트 보기를 한 번 갱신하고, Do·복원 등 외부 변경은 새 선택으로 표시한다. 작성자의 이벤트 및 열림·포커스 동작은 보존한다. 분리되거나 기본 slot인 Select는 자기 선택 상태를 유지한다 (`delegatedDom.runtime.ts`의 `select`, `runtimeStateProps.ts`의 `catalogControlledProps`).
- 기본 slot 을 두므로 작성자가 Gantt 안에 둔 slot 없는 Button · Select 는 그대로 그려진다 (R7).
- 기간 글자는 지금 `CalendarHeading` 노드다 (`ganttOrigins.ts` — 사용자 결정 2026-12-03 「Calendar 머리 그대로」). 이 노드가 Heading Context 의 slot 을 읽는지 Phase 0 에서 확인한다. 읽지 못하면 기간 글자만 투영으로 남긴다 (모양은 바꾸지 않는다).
- 이름은 EventCalendar 와 맞춘다 (`previous` · `next` · `today` · `title`).

### 5.2 Gantt Context (composition)

시간축 열 · 막대 · 눈금 · 목록 폭 손잡이 · 행 끌기가 읽는다. Provider는 해당 Gantt 인스턴스의 루트 record 주소와 소유 Table record 주소를 짝으로 전달한다. `useGanttScene`은 Table record의 행·작업 편집과 루트 주소의 현재 보기를 조합한다. 작업 대화상자·막대가 참조할 대상과 When 발행 시점은 §6.3을 따른다.

### 5.3 Canvas

Canvas 는 resolver 가 낸 tree 를 그린다. `projectGanttNav` 를 「`Gantt` type 의 자식 중 slot 을 가진 부품에 루트 값을 투영」 하는 한 함수로 바꾼다. 그 함수와 DOM Provider 가 같은 계산 (`ganttAxisText` — `ganttGroup.ts:25-45`) 을 쓴다.

## 6. 상태

### 6.1 주소

실행 상태의 주소는 Gantt 노드다. 이름 붙인 상태 · When (ADR-323 결정 7 의 「일정 변경」 · 「빈 자리 선택」) · 저장된 보기가 Gantt 를 가리킨다. 현재 `tableTimelineEditing.ts`의 `handlersOf(owner).onEventChange`는 Table을 가리킨다. 이 호출의 수신자를 루트로 옮기고 실제 행 편집 주소는 §6.3에 둔다.

### 6.2 저장 자리와 성능 경로

`timeline` 조각은 지금 Table 상태 안에 있고 가로 이동 · 확대 전용 채널이 그 위에 있다 (`tableState.ts:101` · `catalogTableController.ts:181`). 두 가지 길이 있다.

- (가) 조각을 Gantt 의 실행 상태로 옮기고 채널도 같이 옮긴다.
- (나) 조각은 Table 상태에 두고 주소 (이름 붙인 상태 · When · 저장) 만 Gantt 로 잇는다.

Phase 0의 P2에서 (가)가 폭 유지 시 재투영 0회와 폭 변경 시 정확한 열 너비를 모두 충족하면 채택한다. 미달이면 (나)를 같은 입력으로 검증한다. 두 대안 모두 보기의 공개 주소는 Gantt 루트이고, 행 쓰기의 주소는 해당 Table이다.

### 6.3 데이터 연결

Gantt 원본은 `Parts` slot의 안쪽 Table을 배치 시 자기 소유의 문서 노드로 만든다. 데이터 연결 대상은 이 Gantt의 부품 목록에 있는 유일한 직계 Table이다. 패널과 명령은 문서 노드 ID로 binding을 읽고 쓰고, 실행 중에는 같은 인스턴스의 Table record ID로 scene과 작업을 찾는다. Unlock된 원본도 유효한 부품 트리와 type으로 해석한다. 직계 Table이 없거나 여럿이면 패널에 대상을 정할 수 없음을 표시하고 쓰기를 중단한다. 이전에 열어 둔 대화상자도 제출 때 대상·binding·필드 권한·작업 저장 키를 다시 확인한다.

| 조작                     | 사용할 주소와 결과                                                                                                                                                           |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gantt 선택 → 데이터 연결 | 안쪽 Table 노드의 `binding`을 catalog 명령으로 저장한다. 그 Table에서 행 템플릿·정렬·필터·쪽 나누기를 읽는다.                                                                |
| 작업 추가·막대 편집·삭제 | Table record로 scene·필드 권한·행 저장 키를 읽고 같은 Table의 연결에 쓴다. 연결된 작업의 대상이 사라지거나 바뀌면 취소한다. 세션 작업 추가는 연결 없는 Table에서만 허용한다. |
| 보기·대화상자·When       | 보기의 공개 주소와 대화상자 소유자는 Gantt 루트다. 일정 변경 이벤트는 쓰기 성공 뒤 그 루트에 한 번 전달한다. Table의 정렬·선택 이벤트는 기존 Table 주소를 쓴다.              |

**G2 쓰기 검사.** 두 Gantt에 서로 다른 컬렉션을 연결하고 같은 작업 키를 둔다. 첫 Gantt에서 편집·추가해 해당 컬렉션의 대상 행만 바뀌는지 본다. 일정 변경은 첫 루트 1회, 다른 루트와 Table은 0회다. 편집 중 필드가 읽기 전용이 되거나 대상 Table·binding이 바뀌면 컬렉션 변경, 세션 작업 추가, 일정 변경 이벤트 모두 0건이어야 한다.

**리소스 행 투영.** 위 소유 관계로 확인한 Table에 `ganttResourceRows` → `orderGanttTree` → 가상 행 창 분할 순서를 적용한다. 일반 Table은 같은 데이터로 기존 행을 표시한다. G3은 잠긴 원본·Unlock 원본에 `Studio` 작업 A·C와 `Ops` 작업 B를 연결해 리소스 2행, 작업 저장 키 A·C / B를 각각 확인한다. Ops를 먼저 놓고 보기를 복원한 뒤 두 원본 모두 Ops → Studio 순서와 각 작업 키를 유지해야 한다. 일반 Table 대조군은 작업 3행이다. 정적 검사에는 옛 ID 상수와 `lib:template:component-gantt`·`lib:definition:origin-component-gantt` 계열 문자열을 쓰는 실행 분기를 포함한다.

## 7. 지우는 것

- §2.4 표의 「삭제」 줄.
- `Column.binding.ts:48-160` 의 Gantt 속성 14 개 (`columnKind` 제외) 와 `tableColumns.ts:89-104` 의 해당 키, `d2Provenance.ts:118-133` 의 해당 줄.
- GanttNav · GanttView 원본 정의.
- `ganttControl` 의 id 접미사 분기 — ADR-332 가 일반화하는 장치와 겹친다 (§10).

소스 파일을 통째로 지우게 되면 (`ganttIdentity.ts` 가 후보) 그때 사용자에게 따로 묻는다. 마이그레이션 코드는 두지 않는다 — contract +1.

## 8. Phase

| Phase | 내용                                                                                                                                            | Gate |
| :---: | ----------------------------------------------------------------------------------------------------------------------------------------------- | :--: |
|   0   | 재대조 (§2 · §4 · §7) · 시제품 P1 · P2 (§9) · 번들 기준선 · ADR-332 종결 뒤 재대조 (§10) · 사용자 결정 5                                        |  G0  |
|   1   | 로컬 시제품에서 루트 type·최종 template 구조·slot 이름·DOM renderer·출처·팔레트와 332 대화상자 위치를 검증한다. G1은 구조 중간 점검이다.        |  G1  |
|   2   | 최종 루트 속성·Column 축 속성 삭제·Design 패널·소유 Table의 연결과 행 투영을 완성한다. G1 결과와 함께 원본·팔레트·저장 계약을 한 번에 전환한다. |  G2  |
|   3   | slot 표·Provider·Canvas 투영, scale 선택 제어, ID 기반 부품·행 분기 제거와 Unlock 대조                                                          |  G3  |
|   4   | 상태 주소 (§6) — 이름 붙인 상태 · When · 저장 · 성능 경로 대조                                                                                  |  G4  |
|   5   | Code 보기 왕복·번들·전체 live·CHANGELOG·README·ADR-323 결정 5 대체 표시                                                                         |  G5  |

**G1·G2는 하나의 저장 계약으로 공개한다.** ADR-332 종결판을 N으로 두고, G1은 로컬 시제품과 fixture로 parity를 확인한다. G1만으로 배포하거나 사용자 문서를 저장하지 않는다. G1과 G2가 모두 통과하면 새 원본의 template·slot 주소, 루트 속성, 옛 원본·투영 제거, Column accepts 삭제, 팔레트와 contract N+1을 한 커밋으로 전환한다. 이후 Phase는 N+1에서 작성한 문서와 override 주소를 계속 읽어야 한다.

G2에서 N으로 저장한 `Column.axisScale="month"` 문서를 N+1로 열면 버전 검사에서 `UNSUPPORTED_LIBRARY_CONTRACT`가 나와야 한다. N+1로 팔레트 Gantt를 놓아 루트 `defaultScale="month"`를 저장·재열기한 뒤 루트 값과 시간축의 월 보기를 확인한다. 같은 버전의 정상 문서에서 `PROP_NOT_ACCEPTED`가 발생하면 배포를 보류한다.

### 8.1 파일 (추정 — Phase 0 에서 확정)

| 영역         | 파일                                                                                                                                                                                                                                                                                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| type 등록    | `bindings/Gantt.binding.ts` (신규) · `bindings/index.ts` · `componentCatalog.ts` · `generated/componentRulesTable.ts` · `document/d2Provenance.ts` · `domain/componentTraits.ts` · `interactions/componentInteractionSpecs.ts`                                                                                                                              |
| 원본         | `document/ganttOrigins.ts` · `document/ganttIdentity.ts` · `document/types.ts` (contract)                                                                                                                                                                                                                                                                   |
| 축 값 · 투영 | `resolution/tableColumns.ts` · `resolution/tableTimelineSource.ts` · `resolution/ganttGroup.ts` · `resolution/resolver.ts` · `resolution/positions.ts`                                                                                                                                                                                                      |
| DOM          | `runtime/ganttNavigation.components.tsx` · `runtime/useGanttScene.ts` · `runtime/tableTimelineColumn.components.tsx` · `runtime/delegatedDom.runtime.ts` · `runtime/domBinding.components.tsx` · `runtime/domBinding.runtime.ts` · `runtime/racSlot.ts`                                                                                                     |
| 상태         | `runtime/tableState.ts` · `runtime/catalogTableController.ts` · `runtime/dataBinding.ts` · `runtime/scheduleEditing.ts` · `runtime/tableTimelineEditing.ts` · `runtime/ganttTaskCreation.ts` · `runtime/tableTimelineDates.ts` · `document/sizePropagation.ts`                                                                                              |
| builder      | `catalogRuntime/paletteInsert.ts` · `frameName.ts` · `canvasBinding.ts` · `tableTimelineShapes.ts` · `panels/components/paletteItems.ts` · `components/property/RowDisplayChoice.tsx` · `CollectionBinding.tsx`                                                                                                                                             |
| Code 보기    | `codeView/generated/componentFiles.ts` (생성물)                                                                                                                                                                                                                                                                                                             |
| 테스트       | `apps/builder/tests/adr248-g3/adr323GanttParity.browser.test.ts` · `preview/catalog/__tests__/adr323GanttTable.test.tsx` · `catalogRuntime/__tests__/ganttFitContentHeight.test.ts` · `runtime/__tests__/adr323GanttTimeAxis.test.ts` · `ganttRowMove.test.ts` · `ganttScheduleTracks.test.ts` · `resolution/__tests__/ganttHierarchyMove.property.test.ts` |

## 9. 시제품 (Phase 0)

- **P1 slot 연결** — 툴바 버튼에 `slot` 을 주고 Gantt 루트 Provider 로 `onPress` 를 준다. 확인: 툴바를 Gantt 안의 다른 frame 으로 옮긴 뒤에도 오늘 · 이전 · 다음 · 확대가 동작한다 · Canvas 의 기간 글자 = Preview 의 기간 글자 · `CalendarHeading` 이 slot 값을 받는지.
  - 루트가 월 보기이고 Select 자체 기본값이 주 보기인 fixture에서 연결된 Select가 월을 표시해야 한다. Select로 일을 선택하면 루트가 한 번 바뀐다. Do로 주 보기 전환 → 월 보기 복원을 실행해 매번 Select 표시·시간축·동일 보기 입력의 Canvas 투영이 일치하는지 확인한다. 일반 Select는 자체 값을 유지한다.
- **P2 상태 주소와 열 너비** — 보기 상태를 초기화한 뒤 controller의 열 투영 횟수를 센다. 주 보기 또는 최소 폭이 일정한 일 보기에서 가로 이동·확대 100회 합계는 0회다. 일 보기 `Australia/Lord_Howe`, 기준일 2026-10-01, 0.5배 확대에서는 0시간·+1시간의 최소 폭이 각각 2,016px이고 +72시간에는 4,032px다. +72시간 진입과 원위치 복귀 때 필요한 열을 갱신하고 Canvas·Preview의 실제 열 너비와 눈금 글자 가시성을 확인한다. 폭 유지 구간과 경계 통과를 따로 기록한다. G4에서 5,000행 연결·묶음 펼침 상태의 세로 스크롤 p95를 같은 크기의 일반 Table과 대조한다. 기준선은 ADR-332 종결 뒤의 HEAD다.

측정 조건 (기기 · CPU throttle · 탭 visible) 을 결과에 적는다 ([measurement-validity.md](../../../.claude/rules/measurement-validity.md)).

## 10. ADR-332 와 겹치는 것

| 파일 · 장치                                                        | 332 가 하는 일                        | 이 ADR 이 하는 일                   |
| ------------------------------------------------------------------ | ------------------------------------- | ----------------------------------- |
| `ganttControl` (`domBinding.*` · `ganttNavigation.components.tsx`) | 컴포넌트 이름 없는 부품 제어로 일반화 | 부품 구분을 id 접미사에서 slot 으로 |
| `runtime/ganttAddTask.components.tsx`                              | 작업 추가 대화상자를 원본 부품으로    | 여는 버튼이 slot `addTask`          |
| 작업 편집 대화상자의 소유자                                        | 시간축 열을 가진 Table · GanttView 둘 | Gantt 루트 하나                     |
| `document/ganttOrigins.ts`                                         | 대화상자 부품을 template 에 추가      | 원본 셋을 하나로                    |
| contract                                                           | +1                                    | +1                                  |

순서는 사용자 결정 3 (확정 2026-12-04) — **332 가 먼저다.** 이 ADR 이 그 뒤에 하는 일:

- Phase 0: 332 가 끝난 코드로 §2 · §7 과 위 표를 다시 대조한다. 332 의 부품 제어가 부품을 무엇으로 가리는지 (id 접미사 · 다른 키) 를 보고, slot 이 그 키를 대신하는지 그 위에 놓이는지 정한다.
- Phase 1: 332 가 Table · GanttView 에 둔 대화상자 부품을 Gantt 원본의 template 으로 옮긴다 (소유자 하나). 「시간축 열을 가진 일반 Table」 의 연결 자리는 사용자 결정 2 에 따라 지운다.
- contract 는 332 의 +1 뒤에 다시 +1. 번들 기준선은 332 종결 뒤 값이다.
  332 문서는 이 ADR 작성 때 고치지 않았다 (다른 세션이 편집 중).
