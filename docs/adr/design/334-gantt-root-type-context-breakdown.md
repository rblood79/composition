# ADR-334 breakdown — Gantt 를 전용 type 으로

> ADR: [334-gantt-root-type-context.md](../completed/334-gantt-root-type-context.md). 이 문서는 구현 상세다 — 결정은 ADR 본문이 정본이다.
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

- resolver: `tableColumns.ts:515-590` 이 첫 시간축 열의 prop 과 `state.timeline` 으로 축 값을 만들고 `:1027` 에서 Table record 의 `catalogTimelineSource` (JSON) 에 싣는다. (2026-12-05 이후: 작업 · 설정은 `catalogTimelineSource`, view 는 `catalogTimelineView` — 아래 「축 view 분리」.)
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

## 11. 기록

### Phase 0 (2026-12-04, G0 통과)

기준은 HEAD `0a44e671d` (ADR-332 의 Gantt 부분 G1 ~ G3, contract 97) 다. 같은 checkout 에는 332 의 G5 (FilterBar · Cascader) 미커밋 작업이 있어, 번들은 그 작업이 없는 별도 worktree 에서 잰다. 실행 기록은 로컬 `.agent/runs/adr334-phase0/` (프로브 · 시제품 diff · 출력).

#### 재대조 — 332 가 바꾼 것 (§2 · §10 갱신)

- 원본 정의가 넷이다 — Gantt · GanttNav · GanttView 에 「Task editor」 (`lib:definition:gantt-task-editor`, `document/ganttDialogOrigins.ts`) 가 더해졌다.
- GanttNav template 에 `create` (`DialogTrigger` > `addTask` 버튼 + `Modal`) 가 생겼다. 시간축 Table 원본 둘 (GanttView · 일반 Table — `codeCatalogLibrary.ts` 의 `ganttEditorSlot(table.id)`) 은 `task-editor` 자리 (`presentWith: "timelineColumn"`) 를 갖는다. Phase 1 은 두 자리를 Gantt 원본의 자리 하나로 옮기고 일반 Table 쪽 자리를 지운다 (사용자 결정 2).
- 부품 제어는 `CatalogDomContext.controlPart(node, element)` 다 (`runtime/domBinding.runtime.ts`). 장치는 컴포넌트 이름이 없지만 Gantt 툴바가 부품을 가리는 키는 여전히 template id 접미사다 (`ganttNavigation.components.tsx` `ganttNavPart`). **slot 이 이 키를 대신한다** — Provider 가 값을 주므로 툴바 버튼 · Select · 기간 글자의 `controlPart` 분기가 없어진다. 대화상자 (`create` 의 Modal · `task-editor`) 는 332 의 `controlPart` 를 그대로 쓴다.
- 편집기를 여는 길은 `runtime/ganttDialogTarget.ts` `openGanttDialog(root, owner, …)` 이고 owner (Table record) 의 직계 자식에서 편집기 Modal 을 찾는다 (`ganttDialogSurface.ts` — 문자열 `lib:template:gantt-task-editor__dialog`). 소유자를 Gantt 루트로 옮기면 이 탐색이 루트의 부품을 본다.
- **`addTask` 는 slot 이름만 갖는다.** 332 가 `addTask` 를 `DialogTrigger` 의 trigger 자식으로 두었다 — 여는 것은 DialogTrigger 다. §5.1 처럼 ButtonContext 로 `onPress` 를 주면 DialogTrigger 의 press 와 겹친다. `addTask` slot 은 읽기 전용 때 숨김과 Properties 예측에만 쓰고 여는 일은 DialogTrigger 에 둔다. 지금 읽기 전용 숨김은 `projectGanttNav` 가 접미사 `create` 로 가린다 — slot 기준으로 바꾼다.
- **`fixedPart` 와의 충돌 (결정 8 에 사후 보고).** 332 G1 이 툴바 부품 (today · prev · next · minus · plus · addTask · scale · period · create) 에 `fixedPart: true` 를 두어 Delete 를 거절한다 (`adr332TableSlots.test.ts` 의 `REQUIRED_PART_NOT_REMOVABLE`). 이 ADR 의 결정 4 · G3 은 「버튼을 지워도 나머지가 동작」 이다. `fixedPart` 는 두 일을 한다 — 원본 부품 식별 (`originFork.ts` `catalogOwnedPartSource` — Unlock · slot 채움 뒤에도 원래 부품을 찾는다) 과 삭제 거절. slot 이 식별을 맡으면 툴바 부품의 `fixedPart` 는 이유가 없다. Phase 1 이 툴바 slot 부품의 `fixedPart` 를 걷고 332 의 Delete 거절 단언을 같은 커밋에서 「지워도 나머지 동작」 으로 고친다. 대화상자 부품의 `fixedPart` 는 그대로다.

#### §2.4 에 없던 전용 분기 (G3 대상에 추가)

| 자리                                                                                                        | 하는 일                                                       |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `runtime/compositionRoot.ts` (`catalogGanttNavigation` · `GANTT_GROUP_TEMPLATE` · `GANTT_NAV_ID` 판정 3 곳) | 툴바 글자 갱신 대상 · 그룹 template 판정 · GanttNav 정의 판정 |
| `runtime/domBinding.runtime.ts` (`timelineOwner` 3 곳 · `catalogGanttNavigation`)                           | 표 찾기 · Toolbar 감싸기                                      |
| `resolution/address.ts` · `resolution/fieldSource.ts`                                                       | 그룹 없는 GanttView 의 툴바 주소 (옛 모양 투영 — 삭제)        |
| `resolution/resolver.ts` (툴바 owner 찾기 · 문자열 `origin-component-gantt`)                                | 툴바 owner · 행 template                                      |
| `commands/collections.ts` (4 곳) · `commands/rowTemplate.ts`                                                | 연결 없는 GanttView 의 작업 행 넣기 (`authoredGanttViewOf`)   |
| builder `itemInsert.ts` · `ruleShapes.ts`                                                                   | 작업 행 넣기 · 시간축 부품 그림                               |
| `document/types.ts` (`catalogRowDisplay`) · `codeCatalogLibrary.ts` · `componentCatalog.ts`                 | 가상 행 기본값 · template id 문자열 · 팔레트 `schedulePreset` |
| `runtime/ganttDialogSurface.ts` · `document/ganttDialogOrigins.ts`                                          | 편집기 판정 문자열 · `GANTT_NAV_TEMPLATE` 접미사 자리         |

식별자 (`GANTT_*_ID` · `GANTT_*_TEMPLATE` · `ganttNavPart` · `authoredGanttViewOf` · `isGanttPart` · `catalogGanttNavigation` · `legacyGanttGroup` · `projectGanttNav` · `timelineOwner` · `component-gantt` · `gantt-nav` · `gantt-task-editor` 문자열 · `schedulePreset`) 를 쓰는 소스 파일은 테스트를 빼고 30 개다 — §2.4 는 12 개를 적었다. 차이는 이 표로 흡수한다 (scope 1.5 배 이상 — 새 결정 없음, adr-writing M3).

#### §4 · §5 확인

- 축 속성 14 개 · 출처 등록 · 열 투영 키는 본문 F2 그대로다.
- `axisEnd` 는 `tableTimelineSource.ts` 의 `end` 시작값 한 곳에서만 읽고 원본 template 은 쓰지 않는다. 루트로 옮길지 지울지는 Phase 2 에서 `ganttAxisAnchor` 가 `end` 를 쓰는 조건을 보고 정한다.
- RAC `Toolbar` · catalog `ActionButtonGroup` (`components/ActionButtonGroup.tsx` — 자기 `ActionButtonGroupContext` 와 RAC `Toolbar` 만) · `CalendarHeader` · `CalendarMonth` 는 RAC `ButtonContext` 를 주지도 지우지도 않는다 (`generated/racSlotProviders.ts` 에는 Calendar 만 `previous` · `next`). catalog `actionbutton` 은 `RacSlotScope` (context `Button`) 로 RAC Button 을 그린다 — Gantt 루트의 Provider 가 그대로 닿는다.

#### P1 slot 연결 (jsdom, RAC 1.22.1 설치본)

| 확인                                                                                           | 결과                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RAC `ButtonContext` slot 이 `ActionButtonGroup` > 중첩 `div` 안 catalog `ActionButton` 에 닿음 | 오늘 · 이전 · 다음 · 확대 각 1 회. 툴바 밖 `section` 으로 옮긴 확대 · 오늘을 지운 뒤 다음도 동작. slot 없는 버튼은 기본 slot 으로 그려짐                                                                                                                            |
| Properties 예측 (`predictRacSlot`)                                                             | 지금은 제공자 없음 (`kind: none`) — `S2_SLOT_PROVIDERS` 에 `Gantt` 를 더해야 한다 (§5.1 그대로)                                                                                                                                                                     |
| RAC `Heading slot="title"` 의 글자                                                             | 자기 children 이 없을 때만 context 글자 (`December 2026`). 빈 글자 · 자기 글자는 context 를 덮는다 → Calendar 밖 `CatalogCalendarHeading` 은 slot 이 연결되면 children 을 넘기지 않아야 한다. Canvas 의 기간 글자는 resolver 투영으로 남는다 (같은 `ganttAxisText`) |
| scale `Select` — 자기 제어값 없이 context 가 `value` · `onChange` (m5)                         | 루트 월 · Select 자기 기본값 주: **월** 표시. 일 선택 → `onChange` 1 회 · 일. 외부 (Do) 주 → 주, 복원 월 → 월. slot 없는 Select 는 자기 값 (주) 유지                                                                                                                |

결론: slot 연결로 툴바 이동 · 버튼 삭제 · scale 양방향이 성립한다. 남은 조건 둘 — 연결된 Select 에는 `catalogControlledProps` 를 넣지 않는다 (Round 1 반례: 넣으면 자기 값이 이긴다), Calendar 밖 기간 머리는 children 을 비운다. Canvas 와 Preview 의 기간 글자 일치는 G1 의 parity 로 본다.

#### P2 상태 주소와 열 투영 (jsdom Preview 하니스, 작업 3 개 연결)

- **리셋 상태에서 첫 확대가 열을 1 회 투영한다.** 보기 상태 없음 → 툴바 「Zoom in」 1 회: `projectTableColumns` 1 회, Table record 교체. 2 회째 0, 이어 98 회 이동 · 확대 0 (누적 1 · 1 · 1). 원인: 첫 쓰기는 앞 상태가 없어 `catalogTimelineViewOnly(undefined, after)` 가 거짓이다 (`runtime/tableState.ts`). HC3 의 「보기 상태 초기화 뒤 … 0 회」 는 지금 코드에서 미달이다 — 기존 테스트 (`adr323GanttTable.test.tsx` 「가로 이동 · 확대는 표 열을 다시 투영하지 않고」) 는 주 보기 상태를 먼저 쓴 뒤 세서 이 경우를 보지 않았다.
- 처리 (Phase 4, 설계 변경 없음): 비교의 앞 값을 「상태 없음」 이 아니라 루트의 시작값 (`defaultScale` · `defaultDate` · `defaultZoom` — record 의 축) 으로 둔다. 상태 주소가 Gantt 루트로 오면 시작값이 한 곳에 있으므로 (가) 안에서 같이 고친다. G4 는 리셋 상태에서 센다.
- Lord Howe (`Australia/Lord_Howe`, 일 보기, 2026-10-01, 0.5 배): `ganttTimelineTrackShifts` 0 → +1 h 거짓, +1 h → +72 h 참, +72 h → 0 참 — 폭 유지 구간은 투영 0, 경계 통과는 투영. 실제 열 너비 · 눈금 가시성의 Canvas · Preview 대조는 G4 (브라우저) 에서 한다.
- (가) 와 (나) 의 선택: 두 경우 모두 controller 의 `timelineViewOnly` 와 `subscribeTimelineView` 를 그대로 쓴다. (가) 를 기본으로 하고, Phase 4 의 같은 측정 (리셋 상태 0 회 · 경계 통과 갱신) 이 미달이면 (나) 로 같은 입력을 잰다 (§6.2 그대로).

#### 번들 (사용자 결정 5 재료)

production 빌드 (`vite build` → `adr209-bundle-closure.mjs` 의 `index.html` · `preview.html` initial JS gzip):

| 측정                                                      | Builder initial | Preview initial |
| --------------------------------------------------------- | --------------: | --------------: |
| HEAD `0a44e671d` (별도 worktree — 다른 세션 작업 없음)    |     1,744,835 B |       198,158 B |
| 같은 HEAD + 같은 checkout 의 332 G5 미커밋 작업 (15 파일) |     1,745,242 B |       198,159 B |
| HEAD + 334 시제품 (아래)                                  |     1,744,451 B |       198,158 B |
| 상한 (`adr201-bundle-gate.mjs`, 만료 2026-12-25)          |     1,745,000 B |       327,000 B |

- HEAD 여유는 **165 B** 다. 332 의 G5 작업이 이미 +407 B 라 같은 checkout 은 242 B 초과다.
- 334 시제품 (`bundle-proto.diff`): `Gantt` binding (속성 20) · 팔레트 entry · trait · rule · 출처 · slot 표 등록을 더하고, Column 의 축 속성 14 · 열 투영 키 14 · 옛 모양 투영 (`legacyGanttGroup` 과 resolver · positions · address 호출) · 팔레트 `schedulePreset` 분기를 지웠다 → **−384 B**. 빠진 것: DOM Provider (Gantt 실행 chunk — lazy), Canvas 투영 함수 교체, 상태 주소 이동, Code 보기 파일, Design 패널 연결 칸, 나머지 전용 분기 삭제 (위 표), `fixedPart` 정리. 이 중 initial 에 드는 것은 상태 주소 · 분기 삭제 · 패널 연결 칸이고 앞 둘은 줄이는 쪽이다.

#### G0 판정

- 332 종결판 (Gantt 부분) 의 속성 · 분기 · 번들 재측정: 위 표.
- P1 툴바 이동 · 삭제와 scale Select 양방향: 통과 (조건 둘 — 연결된 Select 의 `catalogControlledProps` 제외 · Calendar 밖 기간 머리의 children 비움 — Phase 3 의 구현 항목).
- P2 상태 주소 · HC3: 폭 유지 구간 0 회 · 경계 통과 갱신은 지금도 성립. 리셋 뒤 첫 쓰기 1 회는 Phase 4 의 구현 항목으로 남긴다 (G4 는 리셋 상태에서 센다). (가) 를 기본으로 한다.
- 사용자 결정 5 = **334 순증 ≤ 0 B** (2026-12-04).
- 결정 5 판단 (2026-12-04, rebase 뒤): Preview +43 B (JS −2 · CSS +45 — `Gantt.css`) — 사용자 「넘어가」 로 받아들임.

### Phase 1 · 2 (진행 중 — worktree `.cache/adr334-wt`, contract 98 한 커밋 예정)

구현에서 정한 것 (설계 결정의 변경 없음 — 통상 구현 판단, 사후 보고):

- **Gantt 원본 id = `lib:definition:origin-component-gantt`.** 팔레트가 type 이름으로 원본을 찾는 관례 (`catalogPaletteDefinitionId`) 그대로라 팔레트 분기 (`schedulePreset`) 가 없어졌다. 루트 template 은 `lib:template:component-gantt-chart` (type `Gantt`).
- **Table 자리 = Gantt 의 Table 원본 instance** (`lib:definition:origin-component-gantt-table`, 이름 「Table」, template `lib:template:component-gantt` 그대로). 처음에는 Table 을 원본 template 의 일반 부품으로 두어 놓을 때 깊은 복사가 되게 했으나, 그 Table 은 composite instance 가 아니라 resolver 의 Table 경로 (연결 행 · 가상 창 · 열 투영 · 시간축 source) 를 타지 않았다 (Canvas · Preview 모두 `catalogTimelineSource` 없음 — 실측). 팔레트 Table 이 Table 원본의 instance 인 것과 같은 모양으로 둔다. 결정 1 의 「GanttView 원본 정의는 없어진다」 는 이름 붙은 별도 컴포넌트 (GanttView) 가 없어진다는 뜻으로 지킨다 — Layers · Code 보기에는 Table 로 나온다.
- **Toolbar 는 깊은 복사** (Gantt 의 소유 노드). 부품은 RAC `slot` 으로 가린다 — `today` · `previous` · `next` · `zoomOut` · `zoomIn` · `addTask` · `scale` · `title`. `CalendarHeading` 을 RAC `Heading` slot 소비 type 에 더했다 (`racSlotContract.ts`). 툴바 slot 부품의 `fixedPart` 는 걷었다 (§11 Phase 0 의 충돌 — 332 테스트를 「작업 추가 버튼을 지워도 나머지 slot 부품 그대로」 로 바꿈). 대화상자 부품의 `fixedPart` 는 그대로.
- **세로 툴바 폭**: 툴바 template 에서 `width: 100%` 를 뺐다 — 가로는 Gantt rule 의 `align-items: stretch` 로 꽉 차고, 세로는 resolver 가 `align-self: flex-start` 를 준다 (작성한 폭 · 정렬이 이긴다). 깊은 복사 뒤에는 원본의 `100%` 와 작성한 `100%` 를 가를 수 없어서다.
- **편집기 소유자 = Gantt 루트.** `__task-editor` 는 루트의 자리이고, 여는 길 (`openGanttDialog`) · 편집기 (`GanttTaskEditorOrigin`) 는 Gantt 의 시간축 Table 을 형제에서 찾는다 (`ganttTableOf`). 일반 Table 의 편집기 자리는 지웠다 (사용자 결정 2). Builder 의 Open 편집기 투영도 Gantt 루트 결과에서 한다 (`dialogProjection` · `dialogSample` 의 `Gantt`).
- **축 값**: 시간축 source 는 Gantt 루트 props 를 읽는다 (`tableTimelineSource` — `defaultScale` · `defaultDate` · `defaultZoom`, 상태가 없을 때 `barLabel` · `timelineLines` · `hiddenFeatures` · `defaultTreeWidth`). Gantt 밖 시간축 열은 글자 열로 그린다 (축 source 없음). `axisEnd` 는 지웠다 (template 이 쓰지 않았고 루트 `defaultDate` 하나로 기간이 정해진다).
- **증분 갱신**: Gantt 루트의 prop 쓰기와 툴바의 size 쓰기는 일반 계획으로 간다 (`writesGanttRoot`), 툴바 안 부품의 편집은 Gantt 를 영역으로 넓힌다 (`ganttGroupOf`) — 기간 글자 · scale 값은 Gantt 단위 투영 (`projectGanttNav`) 이 쓴다.
- **가상 행 기본값**: 옛 문자열 판정 (`catalogRowDisplay` 의 `origin-component-gantt`) 대신 원본 template 이 `rowDisplay` 를 싣고 놓을 때 소유 사본이 이어받는다 (`LibraryTemplateNode.rowDisplay`).

#### G1 · G2 실측 (worktree, 미커밋 — 2026-12-04)

- 타입 검사: shared · builder 통과. 단위: shared 3,396 중 실패 3 · builder 10,827 중 실패 7 — 10 건 모두 HEAD `0a44e671d` 에서도 실패 (정정: 이 실행은 「일정 변경」 When 이동 전이었다 — 이동 뒤 `capabilityLabelKeys` 의 등록표 개수 76 → 77 이 실패했고 Phase 3 의 전체 실행에서 찾아 고쳤다) (332 쪽: `adr320D1ChipLine` · `codeCatalogLibrary` 개수 · `fieldCoverage` 스냅샷 · `adr276ButtonOrigin` · `adr320FilterBar` 3 · `s2C1EnumValues` · `adr301Expansion` · `adr320FilterScope`). 이 변경으로 새로 생긴 실패 0 (부하 중 한 번 흔들린 `interactionWhenReach` Cascader 는 기존 기록의 흔들림).
- 「일정 변경」 When 의 수신자를 Gantt 루트로 옮겼다 (§6.1 을 이 커밋으로 당김 — 98 문서에 Table 쪽 When 이 남지 않게): 등록표 `Gantt: scheduleTaskChange` · Table 에서 뺌, 발행은 `ganttEventOwner` (쓰기 성공 뒤 한 번). 정렬 · 선택 When 은 Table 그대로.
- G2 §6.3: 두 Gantt · 다른 컬렉션 · 같은 작업 키 — 거절된 쓰기는 행 · When 0, 성공한 쓰기는 첫 컬렉션만 바뀌고 첫 루트의 규칙만 1 회 (`adr323GanttTable.test.tsx` 「두 Gantt 의 같은 작업 키」). 발행 대상을 Table 로 되돌리면 실패 (원복 RED, 원본 바이트 복원 확인). 구버전 97 문서는 `UNSUPPORTED_LIBRARY_CONTRACT` 로 거절 (코드까지 단언).
- Gantt 회귀: Preview Gantt 42 · 332 Table 자리 · 가상 행 · Fit content · 팔레트 · slot 계약 · CSS 로드 목록 통과. G3 패리티 (Canvas ↔ DOM, Chromium) Gantt · Timeline 29/29.
- live (`apps/builder/scripts/adr334-gantt-live.mjs`, worktree dev 서버 · Chrome 헤드리스, 24/24): 팔레트 Gantt = `origin-component-gantt` · 부품 Toolbar · Table · 편집기 · 시간축 = 루트 `week` · `2026-11-23` · 기간 제목 (`title` slot) · 툴바 slot 7 · Design 패널에 Time scale · Start date · Shade weekends · Read only (Size · Density · Bar label · Grid lines 포함) · 루트 `defaultScale=month` → 축 month · 작업 추가 버튼 삭제 → 나머지 slot 6 그대로 · Compare Mode 의 Preview 가 같은 기간 · 버튼 · 표 · Preview 모드에서 다음 기간 (11월 → 12월) · scale Select 주 · 확대 · 저장 뒤 다시 열어 month 와 삭제 유지 · Code 보기 `import {Gantt} …` · `<Gantt defaultScale="month">` > `<Toolbar>` · `<Table>` · 작업 편집기 `<Modal>` · Library page 가 Gantt 카드와 함께 열림 · 페이지 오류 0.
- Round 1 h3 반례 (G3 항목): 리소스 필드를 연결한 Gantt 에서 잠긴 원본과 Unlock (Table 원본 · Gantt 원본 각각) 뒤 시간축 행이 모두 `Studio · Ops` (HEAD 는 Unlock 뒤 작업 3 행). 로컬 `.agent/runs/adr334-phase1/h3-result.txt`.
- 번들 (`vite build` → `adr209-bundle-closure.mjs`): Builder JS 1,744,423 B (HEAD 1,744,835 대비 −412) · CSS 57,121 (0) / Preview JS 198,158 (0) · CSS 70,898 (+45 — 새 type 의 생성 시트 `Gantt.css`). 결정 5 「순증 ≤ 0」 은 Builder 합 −412 · Preview 합 +45 — Preview CSS 의 45 B 를 보고한다.
- 게이트: `pnpm docs:stale-symbols` 통과. `pnpm gate:perf-ratchet` 은 push 대상 커밋을 재므로 커밋 때 (`PERF_RATCHET=1 git push`).
- 커밋: 이 변경 중 9 파일이 main checkout 의 ADR-332 G5 ~ G7 미커밋 작업과 겹친다 (`resolver.ts` · `compositionRoot.ts` · `positions.ts` · `dialogProjection.ts` · `dialogSample.ts` · `codeCatalogLibrary.ts` · `ganttDialogOrigins.ts` · `domBinding.components.tsx` · `ganttNavigation.components.tsx`). 332 쪽이 커밋된 뒤 그 위로 옮기고 contract 번호를 다시 대조한다 (332 가 올리면 99).
- `runtime/ganttAddTask.components.tsx` (`GanttAddTask`, 사용처 0) 는 사용자 승인 (12-04) 으로 삭제.

### Phase 3 (G3 통과, 미커밋 — 2026-12-04)

사용자 「다음 phase 진행해」 (커밋 시점 답 — 332 G5 ~ G7 뒤 이식 — 은 그대로). Phase 1 · 2 와 갈라 두려고 기준 tree 를 남겼다 (로컬 `.agent/runs/adr334-phase1/phase12-tree.txt` · `phase3-wip-1.diff`).

구현:

- **루트 Provider** (`runtime/ganttSlots.ts`, 첫 화면 모듈): Gantt record 의 Table 밖 자식마다 얇은 감싸개 (`CatalogGanttSlots`) 가 RAC `ButtonContext` (`today` · `previous` · `next` · `zoomOut` · `zoomIn` · `addTask`) · `HeadingContext` (`title`) · `SelectContext` (`scale`) 를 준다. slot 이름은 값이 오기 전에도 모두 있다 (RAC 는 없는 slot 에 throw — 기본 slot 도). 값은 lazy controller (`ganttNavigation.components.tsx` `GanttSlotsController`) 가 store 에 쓴다 — 버튼 · scale 값은 pan · zoom · 행 창 이동에도 같은 객체 (누름은 마지막 장면 `latest` 를 읽는다), 기간 글자만 view 를 따른다. Table 은 감싸지 않는다 (RAC Table 이 행에 자기 context 를 주고, chunk 가 올 때 Table 요소가 다시 mount 되지 않게). 시간축이 없는 Gantt (시간축 열을 Text 로) 도 감싸개는 그대로 — 부품 요소가 다시 mount 되지 않는다.
- **지운 것**: 툴바 전용 DOM 분기 (`catalogGanttNavigation` 이면 `ActionButtonGroup` + `GanttNavigation` + `renderControls`) · 부품 제어의 slot → 부품 매핑 · `ganttPeriodLabel` context · `timelineOwner` 의 툴바 갈래. 툴바는 팔레트 Toolbar 와 같은 renderer 로 그리고 이름 (`aria-label`) 을 그 renderer 가 넘긴다 (팔레트 Toolbar 도 작성 이름이 닿게 됐다). 툴바의 `aria-controls` · `overflow-x: auto` 는 없어졌다 (RAC Toolbar 가 주지 않는 속성 · Canvas 에 없는 넘침).
- **작업 추가**: 332 의 DialogTrigger 제어 (`controlPart`) 를 Gantt 루트가 Table 밖 부품의 context 로 준다 (`GanttAddTaskPart`, lazy). `addTask` 버튼 slot 은 `onPress` 없이 이름만.
- **scale Select**: 투영이 `catalogGanttScale` 표식을 달고, 실행 중 Preview 에서 그 Select 는 자기 제어값 (`catalogControlledProps`) 을 넣지 않는다 — 값 · `onChange` 는 루트 `SelectContext`. 정적 렌더는 투영한 `defaultValue`.
- **기간 머리**: Calendar 밖 `CatalogCalendarHeading` 은 `catalogGanttPeriodLabel` 이면 `HeadingContext` 의 `title` 글자를 쓰고 없으면 자기 글자 (Canvas 와 같은 투영값).
- **Canvas · 증분 기준 하나**: `projectGanttNav` 는 Gantt 의 Table 밖 부품 전부를 투영한다 (툴바 밖으로 옮긴 버튼도 이름 · 글자 — Popover · Modal 본체는 건너뜀). `ganttGroupOf` 는 같은 기준 — Table 과 Popover · Modal 밖 Gantt 자손이면 Gantt 루트를 영역으로 본다 (작업 편집기 칸을 고쳐도 Gantt 전체를 다시 풀지 않는다). Canvas 다시 그림 (`canvasBinding`) 은 시간축 source 가 바뀌면 Gantt 루트의 다른 자식을 다시 그린다.
- **숨김**: 「zoomControl」 숨김과 읽기 전용의 작업 추가 숨김은 투영 (resolver) 이 부품을 빼는 한 곳 — 전에는 zoom 숨김이 DOM 부품 제어에만 있어 Canvas 는 −/+ 를 그렸다.
- `catalogGanttNavigation` 표식은 Gantt 툴바의 이름과 size 전파 (`catalogSizedChildTypes` — Select 도 size) 에만 남았다.
- **이식 대조 (2026-12-04 끝)**: ADR-332 가 `66d226b9d` 로 커밋됐다 (HEAD `5bc4d97f3`, contract 는 97 그대로 → 이 ADR 은 98). 이 변경과 겹치는 커밋 파일 12 — `codeCatalogLibrary.ts` · `ganttDialogOrigins.ts` · `dialogProjection.ts` · `dialogSample.ts` · `positions.ts` · `resolver.ts` · `compositionRoot.ts` · `delegatedDom.runtime.ts` · `domBinding.components.tsx` · `domBinding.runtime.ts` · `ganttAddTask.components.tsx` (332 가 고친 뒤 이 변경이 지움 — 이식 뒤 사용처를 다시 본다) · `ganttNavigation.components.tsx`. main checkout 에는 다른 세션의 미커밋 변경이 이 중 9 파일과 `ganttDialogSurface.ts` · `ganttTaskEditorOrigin.components.tsx` 에 있다.

실측:

- 단위: shared 3,397 중 실패 4 · builder 10,646 중 실패 11 → HEAD 에서도 실패하는 10 건과 부하 흔들림 3 건 (`phase4eG5LeafScope` 시간 초과 · `adr280Reach` Chart · `adr327ChartActionItem` — 단독 실행 통과), 그리고 고친 둘 — `fieldSource` (새 투영 표식을 예외 목록에) · `capabilityLabelKeys` (Phase 1 · 2 의 When 이동 — 등록표 76 → 77). 새 실패 0.
- §6.3 리소스 행 (G3 행 그대로, `adr323GanttTable.test.tsx` 「Gantt 리소스 행 — 잠긴 원본과 Unlock 원본」): 잠긴 원본 · Unlock (Gantt 원본 · Table 원본) 셋 모두 리소스 2 행 — Studio 작업 키 `release` · `r1`, Ops `r0`. Ops 를 Studio 앞으로 옮긴 보기 (`moves`) → Remember state 저장소에 남음 → 이동을 지운 뒤 저장한 보기를 다시 쓰면 Ops → Studio 와 키 그대로. 같은 작업에 연결한 팔레트 Table 은 작업 3 행 (대조군). 원복 RED: Gantt 의 Table 판정 (`boundTableRows` 의 Gantt 행 인자) 을 끄면 셋 다 실패.
- Properties 의 slot 예측 (`racSlot.test.ts`): 툴바 · CalendarMonth 안 `next` · `title` · `scale` 과 툴바 밖으로 옮긴 `zoomIn` 이 Gantt 제공자에 `named`, slot 없는 버튼은 기본 slot, 없는 이름은 `unconnected`.
- Preview Gantt 51/51. 새 테스트 (「Gantt 루트의 slot Provider」): 다음 기간 버튼을 Gantt 의 Parts slot 으로 옮겨도 눌러 기간이 바뀌고 Canvas 도 이름 「Next period」 · 루트 `defaultScale=month` → Select 「Month」, 바깥 표 상태 쓰기 → 「Week」, 저장한 월 보기 복원 → 「Month」, 고르기 → 「Day」 쓰기 1 회 · 옮긴 다음 버튼으로 월 보기의 기간 머리 「November 2026」 → 「December 2026」, 이어 view 만 바뀌는 가로 이동 (resolver 를 거치지 않음) → 머리 「January 2027」 · record 의 투영 글자는 「December 2026」 그대로 · `hiddenFeatures: ["zoomControl"]` → Preview · Canvas 둘 다 −/+ 없음 · Unlock (Gantt 원본 · Table 원본 각각) 뒤 작업 추가 대화상자와 막대의 편집 대화상자가 열림. 「행 창이 움직여도 툴바 컨트롤은 다시 그리지 않는다」 는 Provider 값 (버튼 · scale) 의 객체가 같은지로 바꿨다 (옛 세기 방식은 부품 제어 호출을 셌다).
- 원복 RED (Phase 3 소스 8 파일을 Phase 1 · 2 판으로, 복원 · cmp 확인): 옮긴 다음 버튼 · zoom 숨김 · 행 창의 Provider 값 3 건 실패. scale 과 Unlock 대화상자 3 건은 Phase 1 · 2 에서도 통과 — 회귀 고정용 (Unlock 뒤에도 대화상자 부품을 찾는 문자열 분기가 깨지지 않음을 확인). 단독 RED (Provider 는 두고 한 곳씩): scale Select 의 제어값 내려놓기를 끄면 scale 테스트 실패 (자기 값이 context 를 이긴다) · 기간 머리의 `title` 글자 읽기를 끄면 옮긴 버튼 테스트 실패 (가로 이동 뒤 머리가 그대로).
- 정적 검사 (`adr334GanttIdentity.static.test.ts`): 원본을 만드는 네 파일 밖 소스에 `component-gantt` · `GANTT_*` id 를 쓰는 실행 줄 0 — 한 줄 넣으면 실패 (RED 확인).
- G3 패리티 (Canvas ↔ DOM, Chromium) Gantt · Timeline 29/29.
- live (`adr334-gantt-live.mjs`, worktree dev 서버 `localhost:5175` · Chrome 헤드리스) 24/24 — Preview 의 다음 기간 (11월 → 12월, `title` slot 글자) · scale Select → 주 · 확대 · 작업 추가 버튼을 지운 뒤 나머지 부품 · 페이지 오류 0 포함.
- 번들 (`vite build` → `adr209-bundle-closure.mjs`): Builder JS 1,744,495 B (Phase 1 · 2 대비 +72 — Provider 모듈이 첫 화면, HEAD 대비 −340) · CSS 57,121 / Preview JS 198,156 (−2) · CSS 70,898 (HEAD 대비 +45 그대로). 결정 5 의 Preview 합 HEAD 대비 +43 B.

### rebase — `5bc4d97f3` 위로 (2026-12-04, 미커밋)

사용자 「진행해」 (worktree 를 새 HEAD 로 rebase 하고 다시 검증). worktree 의 미커밋 변경을 임시 WIP 커밋으로 묶어 `git rebase 5bc4d97f3` 한 뒤 `git reset --soft 5bc4d97f3` 로 다시 미커밋 (staged) 상태로 두었다. 변경 전 diff 사본: 로컬 scratchpad `adr334-pre-rebase.diff`.

- **conflict 5** — `positions.ts` · `resolver.ts` (332 의 열 메뉴 · 행 메뉴 · 칸 편집기 `presentWith` 는 살리고 이 ADR 이 지운 `timelineColumn` 은 뺌) · `dialogProjection.ts` · `dialogSample.ts` · `ganttNavigation.components.tsx` (이 ADR 판 + 332 가 옮긴 `changeGanttView` import `./ganttNavigationState`). 자동 merge 7 파일은 type-check 와 아래 검사로 확인.
- `ganttAddTask.components.tsx` 는 332 최종 커밋이 스스로 지웠다 — 승인받은 삭제는 이 ADR 의 몫이 아니게 됐다.
- **332 가 새로 들인 Gantt id 분기 4 를 없앰**: `dialogProjection` 의 `body.sourceId === "lib:template:gantt-nav"` · `child.sourceId !== "lib:template:gantt-nav__create"` · `type !== "Toolbar"`, `resolver` 의 `hasDialogOwner` (`projectedBody.sourceId === "lib:template:gantt-nav"`), `dialogSample` 의 `type === "Toolbar"` · `type === "Table"` 갈래. 대신 작업 추가 trigger 는 버튼의 `addTask` slot (`ganttAddTaskTrigger`), 편집기는 Gantt 소유 (`type === "Gantt"`) 로 찾는다. 대화상자의 부품 접두사 (`gantt-nav__create__modal__` · `gantt-task-editor__`) 는 그 원본 자신의 부품 이름이라 둔다. 데이터 권한은 Gantt 의 Table 바인딩 (`catalogGanttTableOf`) 을 읽는다 (332 판은 body 소유자의 바인딩 — 연결된 Gantt 의 경우는 이번에 재지 않았다, 실행한 경우는 모두 연결 없는 Gantt). 부품 접두사 `gantt-nav__create__modal__` 는 Unlock 사본에도 맞는다 (`catalogOwnedPartSource` 가 원본 부품으로 되돌린다) — 단위 test 가 Unlock 두 원본에서 오류 칸 숨김 표본을 단언하고, 접두사를 바꾸면 4 경우 모두 실패 (RED · 복원 확인).
- **결함 하나 찾아 고침**: 놓은 Gantt 의 Toolbar 는 Gantt 가 소유한 일반 노드라 332 의 「Toolbar 원본 instance 투영」 길을 타지 않는다 — 저장된 Open 인 작업 추가 대화상자에 새 작업 표본이 안 들어갔다 (편집기는 정상). Gantt 루트 투영이 Table 밖 부품 중 `addTask` trigger 를 품은 것까지 투영한다 (`resolver.ts` `withAddTask`). 단위 `adr334GanttDialogOpen.test.ts` — 잠긴 원본 · Unlock (Gantt 원본 · Table 원본) · Gantt 바로 아래로 옮긴 trigger 4 경우, 편집기 첫 작업 · 작업 추가 `create` · 첫 투영의 자리표시 (`catalogDialogUnavailable`) 없음. 원복 RED: `withAddTask` 를 끄면 3 실패 (옮긴 경우는 루트 투영이 맡아 통과 — 예상대로), 복원 · cmp 확인.
- **정적 검사 넓힘**: `adr334GanttIdentity.static.test.ts` 가 `"lib:template:gantt-nav"` · `"…__create"` · `"lib:definition:gantt-nav"` 문자열과 `GANTT_NAV_ID` 도 잡는다 (332 의 분기가 기존 패턴을 지나갔다). 한 줄 넣으면 실패 — RED 확인.
- **332 live 를 334 구조로**: `adr332-fixture.mjs` 의 Gantt 를 팔레트 `Gantt` 로 (`schedulePreset` 은 없어졌다), `adr332-open-live.mjs` 는 일반 시간축 Table 없이 · Gantt 부품 (owned — project id) 을 type · slot 으로 찾고 작업 추가 · 편집기가 하나씩 잡히는지 단언 · 대화상자 수 9 → 8. 이 수정 전에는 sourceId 정규식이 Gantt 를 못 찾아 Gantt 없이 통과했을 것이다. 고치지 않은 332 스크립트: `adr332-gantt-live.mjs` · `adr332-toolbar-live.mjs` (옛 `lib:definition:gantt-nav` 를 찾는다) · fixture 의 `--ordinary-timeline` 내보내기 (이 ADR 이 지운 Column 축 속성을 쓴다) — 이 ADR 구조에서는 낡았다. `adr332-table-cost-live.mjs` 는 이제 preset Table 대신 Gantt 가 든 문서를 잰다 (기준이 바뀜).

실측:

- type-check (shared · builder · publish) 통과.
- 단위 (새 HEAD 기준선 = `5bc4d97f3` worktree, lockfile · package.json 변화 없음 확인): shared 실패 3 = HEAD 3 (같은 test) · builder 실패 18 (8 파일) ⊂ HEAD 19 (9 파일 — HEAD 쪽 하나는 부하 시간 초과 `phase4eG5LeafScope`). 새 실패 0. HEAD 자체가 332 커밋 뒤 builder 19 실패이고 그중 6 파일은 main checkout 의 다른 세션이 고치는 중.
- G3 패리티 Gantt · Timeline 29/29.
- live (worktree dev 서버 `localhost:5175` 다시 띄움 · Chrome 헤드리스): `adr334-gantt-live.mjs` 24/24 · `adr332-open-live.mjs` (Compare Mode) 통과 — Gantt 의 작업 추가 · 편집기 저장된 Open 이 Canvas 에 그려지고 Preview 와 위치 · 크기 1 px 안, 편집기에 첫 작업 (Project brief · 2026-11-23 ~ 25 · 60), 작업 추가에 빈 새 작업, Open 끄기 · undo · redo. live 스크립트 두 곳 수리: Code 보기 줄 수집을 순서가 아니라 높이로 짝짓기 (CodeMirror 가 커서 줄을 화면 밖에도 DOM 에 둔다 — 332 부품으로 코드가 길어져 `</Toolbar>` 자리에 걸렸다) · Preview 의 다음 기간은 lazy controller 가 올 때까지 다시 누름 (cold dev 서버).
- 번들 (`vite build` → `adr209-bundle-closure.mjs`, 둘 다 새 HEAD 위): Builder JS +134 B · CSS 0 / Preview JS +4 B · CSS +45 B → 결정 5 의 Preview 합 HEAD 대비 +49 B.

#### 두 번째 rebase — `15e234456` 위로 (같은 날)

검증 중 main 이 `e4017324b fix(adr-332)` (다른 세션의 잠금 해제 원본 · 열 필터 · Cascader · Code 보기 수리 — 원본 부품을 되돌린 id 로 판정, `dialogIdentity.ts` 상수) · ADR-335 문서 2 커밋만큼 움직여 한 번 더 rebase 했다 (변경 전 diff: scratchpad `adr334-pre-rebase2.diff`). conflict 8 — `rowTemplate.ts` · `codeCatalogLibrary.test.ts` (dialog 정의 3 + 편집기 1) · `ganttDialogOrigins.ts` (상수는 `dialogIdentity` 것) · `dialogProjection.ts` · `dialogSample.ts` · `positions.ts` (`TABLE_PRESENT_WITH` 에서 `timelineColumn` 뺌) · `resolver.ts` · `ganttTaskEditorOrigin.components.tsx` (`ganttTableOf` 소유자 + 상수 접두사). 열 필터 · 편집기의 되돌린-id 판정은 그대로 두고, Gantt 작업 추가만 `addTask` slot 판정으로 바꿨다. 정적 검사는 `GANTT_CREATE_TEMPLATE` 도 막고 `dialogIdentity.ts` 를 원본 짓는 파일에 넣었다.

`e4017324b` 의 새 test (「잠금 해제한 원본에서도 Open 대화상자가 표본 대상을 받는다」 — 옛 `gantt-chart` 묶음 · `gantt-nav` 정의) 를 Gantt type 구조로 옮기다 결함 둘을 더 찾았다. 둘 다 대화상자를 하나씩 열 때만 난다 (첫 test 는 둘을 함께 열어 놓쳤다):

- 작업 추가 trigger 하나만 다시 풀리면 (증분 resolve) 그 자식이 비어 `addTask` 버튼을 못 찾는다 → 판정 `ganttAddTaskNode` 가 resolved 자식이 없을 때 작성된 자식 (library template · 문서 노드의 `{kind: "set"}` 쓰기) 을 읽는다. `projectGanttNav` 의 읽기 전용 숨김도 같은 판정.
- 표본 모듈이 load 된 뒤 편집기 하나만 다시 풀리면 Gantt body 에 Table 이 없어 첫 작업을 못 찾는다 (다른 대화상자를 한 번 연 뒤 편집기를 Open 으로 두면 실제로 난다) → Table 을 그려진 Gantt record 에서 찾는다.

`adr334GanttDialogOpen.test.ts` 를 하나씩 여는 순서로 바꿔 둘을 고정했다 — 각각 되돌리면 4 경우 모두 실패 (RED · 복원 cmp).

`e4017324b` 의 다른 새 test 도 Gantt type 으로 옮겼다 — `adr301Expansion` (「runtime 부품은 코드가 아니다」 의 옛 `gantt-chart` 줄 → `Gantt` · `GanttTable`, 「한 요소로 남는다」 에서 Gantt 는 CardView 처럼 제외 — 안의 Table 원본 instance 머리글 · 본문이 펼쳐진다) · `codeCatalogLibrary` 개수 (Gantt Table 원본 정의 +1, 편집기 자리는 Gantt 원본 template 안이라 library build 몫 −1). 이 둘은 첫 rebase 때 HEAD 에서도 실패해 가려져 있었다.

실측 (기준선 = `15e234456` worktree, lockfile 변화 없음):

- type-check shared · builder · publish 통과.
- 단위: shared 실패 0 (HEAD 0) · builder 실패 3 → 위 test 수정 뒤 HEAD 와 같은 3 건 (HEAD 에만 있던 `adr332TableSlots` 잠금 해제 test 는 이 구조로 옮겨 통과). 새 실패 0.
- G3 패리티 Gantt · Timeline 29/29.
- live (dev 서버 다시 띄움): `adr334-gantt-live.mjs` 24/24 · `adr332-open-live.mjs` 통과 — 작업 추가 (빈 새 작업) · 편집기 (Project brief · 11-23 ~ 24 · 60) 가 Canvas 와 Preview 에서 열림, 대화상자 8.
- 번들 (`vite build` → `adr209-bundle-closure.mjs`, `15e234456` 대비): Builder JS +76 B · CSS 0 / Preview JS −2 B · CSS +45 B → 결정 5 의 Preview 합 +43 B.

### Phase 4 (G4 통과, 미커밋 — 2026-12-05)

사용자 「phase 4 시작」. 기준 = `4960768a3` (Phase 1 ~ 3 커밋). worktree `.cache/adr334-wt`.

**§6.2 판정 — (나)**. 보기 조각은 Table 상태에 두고, 공개 주소 (이름 붙인 상태 · When · Do) 만 Gantt 루트로 잇는다. P2 에서 두 대안은 같은 controller 채널 (`timelineViewOnly` · `subscribeTimelineView`) 을 써서 성능으로 갈리지 않았다. (가) 로 옮기면 조각을 읽고 쓰는 10 곳 (`useGanttScene` · 툴바 · 시간축 wheel · 목록 폭 손잡이 · 행 끌기 · `tableTimelineEditing` · 열 투영 `tableColumns` · resolver 의 `moves` · 「Remember state」 저장 · 복원) 의 열쇠를 Gantt id 로 바꾸고, Gantt 상태가 바뀔 때 Table 열을 투영하는 교차 효과를 새로 둬야 한다. 사용자에게 보이는 차이는 없다 (브라우저 저장 열쇠만 다르다).

재대조 (착수 전 실측):

- Gantt 의 interaction 은 「일정 변경」 (`scheduleTaskChange`) 하나뿐이었다. ADR-323 결정 8 의 「scale · 보이는 기간은 이름 붙인 상태」 는 Gantt 에 구현된 적이 없다 → Phase 4 가 새 표면을 만든다 (EventCalendar 의 `scheduleView` · `schedulePeriod` 와 같은 모양).
- 「빈 자리 선택」 (`onSlotSelect`) 은 EventCalendar 에만 있다 — Gantt 의 빈 시간 영역 끌기는 없어 해당 없음.
- 「Remember state」 는 Table 의 `rememberState` 와 Table record id 열쇠 — (나) 라 그대로.

구현:

- **첫 확대의 열 투영 0 회** (P2 미달 항목): 보기 상태가 없을 때 (리셋 · 처음) 첫 쓰기의 비교 대상을 「상태 없음」 이 아니라 record 가 그리는 보기 (루트 시작값 — 툴바와 같은 `tableTimelineScene(...).view`) 로 둔다 (`catalogTableController.timelineViewOnly`).
- **concept `ganttScale`** (`interactions/concepts/schedule.ts`): 상태 `scale` (시작값 `defaultScale`) · When `onScaleChange` · Do `setGanttScale`. 기간은 EventCalendar 의 `schedulePeriod` 를 그대로 (`referenceDate` · `defaultDate` · `onPeriodChange` · `goToDate` · `goToToday`). spec `Gantt` = 셋 + 「일정 변경」. 라벨 ko · en.
- **주소 = 루트, 저장 = Table 상태**: 루트의 `scale` · `referenceDate` 쓰기 · 읽기를 Table 상태로 보낸다 (`TABLE_COLUMN_STATE_PROPS.Gantt` → `CatalogTableController.ganttView` · `setGanttView`, 보기는 `ganttViewAt` — 툴바의 기간 · 척도 버튼과 같은 계산). 그 길로 쓴 값도 이름 붙인 상태가 따른다 (`mirrorRuntimeProps` — 그 분기가 빠뜨리고 있었다).
- **When 은 사용자 변경에만**: 툴바와 시간축 wheel 의 쓰기를 `writeGanttView` 하나로 모으고, 척도가 바뀌면 「척도가 바뀔 때」, 기간의 기준 날짜가 바뀌면 「기간이 바뀔 때」 를 루트에 한 번 알린다. 규칙의 Do 는 알리지 않는다 (RAC 의 controlled 값과 같다 — 규칙이 자기 When 을 다시 돌리지 않는다).
- 읽기 전용 Gantt 도 보기는 옮긴다 — Do 셋은 guard 없음 (EventCalendar 와 같다).

G4 실측:

| 항목                                                  | 결과                                                                                                                                                                                                                                                        |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 이름 붙인 상태 · When · 저장 보기가 Gantt 를 가리킨다 | 통과 — 단위 (이름 붙인 상태가 툴바 척도 · 규칙 Do 를 따름, When 은 사용자 변경에만, Do 가 Table 축을 옮김) · live 패널 (Gantt 의 When 3 · 다른 요소 규칙의 대상 Gantt 에 Do 3) · live Preview (척도 고르기 → When 토스트 → Do 「날짜로 이동」 → 2027년 3월) |
| 폭 유지 이동 · 확대 100 회 = 열 재투영 0 회           | 통과 — 리셋 상태에서 툴바 확대로 시작 · 이동 · 확대 100 회 합계 0 (전에는 1), 척도 변경은 1 회 투영 (원복 RED)                                                                                                                                              |
| 시계 변경일 왕복 — 실제 열 너비 · 눈금 가시성         | 통과 (live `adr334-gantt-lordhowe-live.mjs` 6/6) — Lord Howe · 일 보기 · 2026-10-01 · 0.5 배: Canvas 2016 px = Preview 2016 px, +1 h 2016 (투영 없음), +72 h 4032, 원위치 2016, 눈금 글자 50 · 51 · 52 · 50                                                 |
| 5,000 행 세로 스크롤 p95 = 일반 Table 과 같은 범위    | 통과 — 아래 (처음 측정은 미달: Gantt ≈ Table × 2, Phase 4 전과 같은 기존 차이 → 사용자 「Phase 4 에서 원인 찾아 줄이기」 · 「Phase 4 에서 진행」)                                                                                                           |

**세로 스크롤 — 원인과 수리** (사용자 「Phase 4 에서 원인 찾아 줄이기」 → 원인 보고 → 「Phase 4 에서 진행」). DOM · 행 record 는 처음부터 가상이었다 (5,001 행 중 DOM 14 · 16 행, 16 행 이동마다 record 160 추가 · 삭제). 차이는 창 이동 한 번의 resolve 범위에 있었다 (dev 프로파일 `moveRowWindow` Gantt 783 대 Table 360 ms):

1. **시간축이 창을 읽었다.** 축 (`catalogTimelineSource`) 은 Table record 의 것인데 창 안 행과 창 밖 의존선 상대 (`before` · `after`) 로 만들어, 창이 옮길 때마다 Table record 가 바뀌었다 — Table 이 머리글 · 툴바 ListBox 까지 다시 resolve. → 축은 창이 아니라 보이는 모든 행을 읽는다 (`resolver.ts` `ganttAxisRows`). 그 목록은 창 이동 사이 같은 객체라 축 JSON 을 행 목록 단위로 기억한다 (`tableColumns.ts` `TIMELINE_SOURCES`).
2. **창 이동이 Gantt 전체를 다시 resolve 했다.** Table 의 region 을 툴바 투영 (`projectGanttNav`) 때문에 Gantt 로 넓히는 처리 (`compositionRoot.ts` `outermostRegions` → `ganttGroupOf`, 2026-12-03) 가 창 이동에도 걸렸다. 1 뒤로 창 이동은 축을 바꾸지 않으므로 `window` 갱신은 Table 만 region 이다 (다른 갱신은 그대로 넓힌다). 1 뒤 dev 프로파일 (1x) `moveRowWindow` Gantt 190 대 Table 87 ms 의 남은 차이가 툴바 부품의 resolve 였다.
3. **scene 은 그리는 행만 배치한다** (수리 검증에서 찾음 — 1 뒤 축이 모든 행을 담아, 가로 이동 · 확대 프레임마다 scene 이 모든 트랙을 배치했다: prod 1,000 행 가로 이동 4x p95 16.8 → 33.3 ms, 프로파일 `tableTimelineScene` 448 ms). → `tableTimelineScene` 의 `drawn` 인자: 그리는 행 + 의존선 상대 (앞 · 뒤 — 그리지 않는 행으로의 선은 뺀다) + 그리는 요약의 그리지 않는 자식 (접힌 것 · 블록 밖 — 요약 막대의 구간) 만 배치한다 (`drawnSource` — 1 전 `windowPeers` 와 같은 규칙을 record 밖에서). 셀 · 편집기는 TableBody 의 행 창을 100 행 블록으로 넓혀 넘기고 (`useGanttScene` `drawnRows` — 블록 안의 창 이동은 셀을 다시 그리지 않는다), 툴바와 보기 쓰기 (`writeGanttView` · `setGanttView`) 는 트랙 없이 (`GANTT_VIEW_ONLY`), 작업 추가의 부모 목록은 record 보기의 모든 행 (source 하나에 한 번 배치). 창 밖 상대를 source 에 싣던 경로 (`windowPeers` 의 창 분기 · source 의 `before` · `after` · scene 의 합치기) 는 지웠다.

| 5,000 행 · dev (Compare Mode iframe · 높이 440 · 프레임마다 `scrollTop` +120 × 40, `g4-scroll.mjs`) | 1x Table p95 |              1x Gantt p95 | 4x Table p95 |                4x Gantt p95 |
| --------------------------------------------------------------------------------------------------- | -----------: | ------------------------: | -----------: | --------------------------: |
| Phase 4 전 (`4960768a3`, 선행 작업 있음)                                                            |  33.4 · 33.4 |               66.6 · 66.6 |        183.3 |               366.7 · 383.3 |
| 1 + 2 + 3 (선행 작업 있음, 4 회)                                                                    |  33.3 ~ 33.4 | 33.4 · 50.1 · 49.9 · 33.4 |        183.3 | 183.4 · 199.9 · 183.4 · 200 |

1x 의 50 은 블록 경계를 넘는 프레임이다 (max 는 Table 과 같은 50). 4x 최댓값 Gantt 350 대 Table 366 ~ 383, long task 합 Gantt 1,292 ~ 1,325 대 Table 1,250 ~ 1,269 ms.

| 1,000 행 · prod perf dist · 선행 작업 있음 (Publish 창, `g4-scroll-dist.mjs` — mock 상한 1,000 · 2 회) | `4960768a3`             | 수리 뒤                 |
| ------------------------------------------------------------------------------------------------------ | ----------------------- | ----------------------- |
| 세로 스크롤 1x p95 Table · Gantt                                                                       | 16.7 · 50               | 16.8 · 16.8             |
| 세로 스크롤 4x p95 Table · Gantt                                                                       | 66.6 · 200              | 66.7 · 100              |
| 가로 이동 1x long task 합 · 4x p95                                                                     | 66 · 16.8               | 0 · 16.8                |
| 막대 끌기 p95 (1x · 4x) · 4x long task 합                                                              | 16.7 · 16.7 · 365 ~ 372 | 16.8 · 16.7 · 403 ~ 406 |

남은 차이 둘은 그대로 둔다:

- **prod 4x 세로 스크롤 Gantt 100 대 Table 66.7** (같은 run 안, 기준선 200). 새 행의 style 계산이 Gantt 행에 더 있다 (`checkVisibility` — RAC `useVirtualizerItem` 이 새 행을 처음 재는 곳에서 강제 style, Gantt 168 대 Table 40 ms) — Gantt 행은 막대 칸이 있다. 막대 · 의존선을 CSS 로 숨긴 ablation 은 다른 run 조건 (Table 도 100) 에서 쟀어 이 귀속의 근거로 쓰지 않는다.
- **막대 끌기의 long task 합 +8 ~ 11 %** (4x). 놓을 때 한 번의 값 편집이 축 source 를 다시 만든다 — 축이 창 (~200) 이 아니라 보이는 모든 행 (1,000) 을 읽는다 (프로파일 `finish` 232 대 202 ms). 프레임마다가 아니라 놓을 때 한 번이고 p95 는 같다.

창 이동 뒤 live (prod Preview · 1,000 행 · 선행 작업 있음, scrollTop 0 → 12,000 → 30,330): 툴바 기간 글자 「November 2026」 유지, 막대와 의존선 (어긋난 선행은 빨강) 이 그려지고 창 끝의 상대는 가장자리 표시로 이어진다. 기간 밖 행은 가장자리 표시, 구간이 성립하지 않는 fixture 행 (끝 < 시작) 만 둘 다 없다.

나머지 실측:

- type-check shared · builder · publish 통과.
- 단위: shared 3,384 통과 · builder 실패 1 건은 이 변경과 무관 (`s2C1EnumValues` ColorArea oracle = worktree node_modules 에 패치 해시 경로가 없음). 등록 게이트 셋은 Gantt 행을 더해 통과 (`deriveRegistry` guard 없는 Do 목록 · `capabilityBindingReach` · `interactionWhenReach`). G3 Gantt · Timeline 패리티 29/29.
- 원복 RED (복원 cmp): 상태 주소 4/4 (첫 쓰기 기준 · When 알림 · 이름 붙인 상태 반영 · Do 경로) + 스크롤 5/5 (축이 창을 읽음 → 평면 · 트리 둘 다 축 행 60 ≠ 200 · 창 이동이 Gantt 로 넓힘 → region 에 Gantt record · scene 이 모든 행 배치 → 트랙 5 ≠ 3 · 그리는 요약이 블록 밖 자식을 버림 → 요약 폭 0.14 ≠ 0.71 — `/review` 판독에서 찾아 고침 · 상단 고정 행이 그려지면 창 위 상대를 아래에 둠 → 트랙 a · d · b ≠ a · b · d — 종료 리뷰에서 찾아 고침, 그리는 행과 상대를 source 순서로 둔다). 축 JSON 기억 (`TIMELINE_SOURCES`) 은 비용만 줄인다 — 끄면 단위 GREEN (record 는 값 비교로 같다), 측정으로 판정. `useGanttScene` 이 창을 넘기는 연결은 측정으로만 확인된다 (LOW).
- live 회귀: `adr334-gantt-live.mjs` 24/24 · `adr334-gantt-state-live.mjs` 4/4 · `adr334-gantt-lordhowe-live.mjs` 6/6 · `adr332-open-live.mjs` 통과.
- 번들 (`vite build` → `adr209-bundle-closure.mjs`, `4960768a3` 대비): Builder JS gzip +0 (raw +102) · CSS 0 / Preview 0 / Publish 0.

### Phase 5 (G5 통과 — 2026-12-05)

사용자 `/execute-adr 334`. 기준 = `b553c9793` (Phase 4 커밋 — 위 Phase 1 ~ 4 의 「미커밋」 은 기록 당시 상태다: Phase 1 ~ 3 과 rebase 는 `4960768a3`, Phase 4 는 `b553c9793`). Phase 5 는 동작 변경 0 — 테스트 · live 스크립트 · 문서.

| G5 항목                                       | 결과                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Code 보기 `<Gantt>` 와 import                 | 통과 — `import {Gantt} from '@composition/components/Gantt'` · `<Gantt defaultScale="month" showWeekends={false} onScaleChange={…}>` 안에 `<Toolbar>` 다음 `<Table>`, `<Group>` 0, 시간축 `Column` 은 `columnKind="timeline"` 뿐 (축 속성 0). 생성 파일 표 (`codeView/generated/componentFiles.ts`) 에는 Gantt 줄이 없다 — type 이름 = 파일 이름                                                                                                                                                                                                                    |
| 코드 → 문서 round trip                        | 통과 — 전체 붙여넣기: 거절 0 · 명령 0, strict 재계획도 같은 코드. When `onScaleChange` → `onPeriodChange` 편집 = 규칙 trigger 한 step (Undo 한 번에 원래 코드), Gantt 에 없는 When (`onSlotSelect`) 은 `unreadable` 거절 (`adr334GanttCodeView.test.tsx` 3). 원복 RED: 생성 파일 표에 `Gantt: "Table"` → 1 실패 (복원 cmp 일치)                                                                                                                                                                                                                                     |
| 번들                                          | Phase 5 는 소스 변경 0 → 334 누적은 기록 그대로: `15e234456` 대비 Preview +43 B (JS −2 · `Gantt.css` +45 — 사용자 「넘어가」 로 수용) · Builder JS gzip +76 B · Phase 4 Builder gzip +0 · Preview 0 · Publish 0. Builder +76 B 는 사용자 결정 5 「순증 ≤ 0 B」 를 넘어 사용자 답 2026-12-05 「수용하고 종결」 로 받아들였다                                                                                                                                                                                                                                         |
| live — Builder · Preview                      | `adr334-gantt-live.mjs` 24/24 (HEAD)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| live — Publish                                | `adr334-gantt-publish-live.mjs` 8/8 (새 — 기존 334 스크립트는 작업 추가 버튼을 지우는 흐름이라 Publish 길을 따로 둔다): 놓기 · 연결 (Gantt 선택 → Property 탭 Collection 「Data source」 에서 Tasks, 같은 패널의 역할 칸 다섯 (Value field · Title · Date · End · Parent ID) 에서 필드 — 모두 패널 UI 조작, 저장은 안쪽 Table · 사용자 결정 1. 필드 이름 `name` · `begin` · `parent` 는 Auto 로 대응되지 않는다) · 척도 Select 월 → Select 표시와 시간축 머리글 · 막대 끌기 Dec 2 ~ 4 → Dec 3 ~ 5 · 행 손잡이 키보드 끌기 · 작업 추가 (부모 Design) · 페이지 오류 0 |
| `pnpm codex:preflight` · `docs:stale-symbols` | 통과 · 낡은 심볼 0                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

측정 조건: Playwright Chrome channel · headless · CPU throttle 없음 · Builder dev `localhost:5173` · Publish dev `localhost:4638`. 증거 `.agent/runs/20261205-adr334-phase5/` (로컬).

LOW deferred 로 두었던 둘 → 같은 날 사용자 보고로 고쳤다 (Code 보기의 소유 노드 경로가 고정 부품 `fixedPartOf` 를 거르지 않던 결함 — `codeView/generate.ts`, CHANGELOG 「Code 보기 — 고정 부품」). 당시 기록:

- Code 보기의 편집기 `<Modal>` 이 `<Slot name="button-group/Buttons">` 버튼 셋만 쓴다 (Dialog · Form 없음). EventCalendar 의 Code 보기도 같은 모양이다 — ADR-332 의 열린 대화상자 부품 출력이고 334 가 만든 것이 아니다.
- 작업 추가 대화상자의 「Parent task」 Select 가 Code 보기에서 ListBox 원본 표본 (Aardvark …) 을 보인다. 실행에서는 Gantt 의 행이 채운다.

ADR-323 결정 5 (본문 Status · Decision 5 · 사용자 결정 표 5 행) 에 「Superseded by ADR-334」 를 넣었다. 본문을 `completed/` 로 옮겼다.

### 축 view 분리 (2026-12-05 — `/simplify` 보류 E1, 동작 변경 0)

`tableColumns.ts` 의 축 JSON 기억 (`TIMELINE_SOURCES`) signature 에 `state.timeline` 전체가 들어 있어, view 쓰기 (splitter 의 나무 폭 · 척도 · 이전 / 다음) 마다 작업 N 개를 다시 만들고 JSON 전체를 다시 쓰고 읽었다. 작업은 view 를 읽지 않는다 — 측정 등급 A (결과 같음 · 일만 적음). 축을 둘로 나눴다: 작업 · 설정 = `catalogTimelineSource` (`tableTimelineTasks`), view = `catalogTimelineView` (`tableTimelineView`). 읽는 곳은 `catalogTimelineSourceOf` (합친 값) · `catalogTimelineTasksOf` (parse 기억 — record props 마다 하나, 새 props (view 쓰기) 는 같은 글자의 최근 parse 8 개에서 찾는다. 글자 기억만 두면 Gantt 9 개를 번갈아 그릴 때 밀려나 다시 parse · 배치한다 — Codex 종료 리뷰, 단위 `ganttScheduleTracks.test.ts` 원복 RED). scene 의 연결 색인 · 그리는 창 · 배치 기억은 작업 객체에 묶여 view 쓰기를 지나 남는다. Canvas 는 view prop 이 바뀌어도 시간축 부품을 다시 그린다 (`canvasBinding.ts`).

- 단위 게이트 `adr323GanttTable.test.tsx` 「나무 폭 · 척도 쓰기는 시간축 작업을 다시 만들지 않고 view 만 바꾼다」 — 200 행 연결 Gantt 에 view 세 번 쓰기, 작업 글자 stringify 0. 원복 RED: signature 에 `state?.timeline` 을 되돌리면 3 (복원 cmp 일치).
- live (Playwright Chrome · headless · CPU throttle 없음 · dev `localhost:5173`, 1,000 행 연결 Gantt) 14/14: Canvas 척도 쓰기 → view prop 만 바뀌고 작업 글자 그대로 · Canvas 의 바뀐 픽셀이 행 영역까지 (100 ~ 938 px). 원복 RED: `canvasBinding.ts` 의 view 비교를 빼면 툴바 띠 (100 ~ 107 px) 만 바뀐다. Preview splitter 끌기 20 번 · 척도 Select · 다음 / 이전 기간 — 보이는 행 막대 그대로, 작업 글자 stringify **HEAD 20 · 21 · 22 회 → 0 회** (같은 스크립트를 HEAD 소스로 돌린 대조).
- 같은 live 에서 찾은 결함 (HEAD 도 같음) → 같은 날 고쳤다: Gantt 루트의 「List width」 (`defaultTreeWidth`) 가 작업 열 너비에 닿지 않았다 — Canvas 는 바뀐 픽셀 0, Preview 는 splitter 만 320 을 알리고 열은 200. 열 머리글 `width` 가 실행 중 상태만 읽었다 → view 의 `treeWidth` (`tableColumns.ts`). 단위 원복 RED · live 열 320 = splitter 320 · 끌기 240 = 열 240 · Canvas 다시 그림 (행 영역까지).

### 작업 목록 손잡이 = RAC ColumnResizer (2026-12-05 — 사용자 결정)

사용자 질문 「Task - Schedule 사이 resize 가 하드코딩인가」 → 「RAC 레퍼런스에 ColumnResizer 가 존재한다면 그것을 사용하는 것이 맞다」. `ganttSplitter.components.tsx` (2026-12-02 `17ef34307`, 결정 기록 없음) 는 최소 80 · 최대 표 − 100 · 화살표 16 · 폭 8 · 선 색을 코드에 적은 `button role="separator"` 였고 D1 예외 목록 밖이었다. Resizable 컴포넌트는 형제 상자 둘의 flex 몫을 나누는 것이라 한 표의 열 경계에는 맞지 않는다 (F4 — 시간축은 Table 의 열 하나).

- **구조**: Gantt 원본의 데이터 열 = Table 의 Column 원본 instance (`origin-component-table-column` — 이름 frame + Text + 메뉴 표식), Task 열 `allowsResizing: true` · `minWidth: 120`. contract 98 → 99 — 이미 놓은 Gantt 의 열은 자기 노드 (옛 맨 Column) 로 남아 손잡이도 크기 조절도 없게 되므로 옛 문서는 변환 없이 거절한다 (처음엔 올리지 않았다가 Codex 종료 리뷰가 잡았다).
- **상태**: `TableTimelineState.treeWidth` · view 의 `treeWidth` 삭제. 끈 너비 = Table 상태 `columnWidths` (ADR-315 Phase 4 의 길 그대로 — `resizeTableColumns`), 시작 너비 = 루트 `defaultTreeWidth` 를 Task 열 `width` 로 투영 (`tableColumns.ts`).
- **Canvas**: S2 는 메뉴 버튼이 머리글 높이를 채운다. Gantt 머리글은 64 라 이름 frame 이 위에 붙었다 (15.5 ≠ 32) → 목록 머리글 (`ganttListHeader`) 이 자식을 가지면 엔진 입력에 flex · 가운데 (`compositionRoot.ts` — DOM 은 `[data-gantt-list-header]` span 이 가운데).
- **없어진 것**: 더블클릭 되돌리기. 손잡이가 잡히는 폭은 머리글 안쪽 6 px 다 (머리글 `overflow: hidden` — 일반 Table 과 같다).
- **확인**: 단위 원복 RED 2 (template 의 `allowsResizing` · Canvas 가운데 — 복원 cmp 일치) · shared 3,407 · Gantt · Table 관련 builder 14 파일 148 · G3 Gantt parity 9 · live 22/22 (끌기 · 메뉴 키보드 · 최소 120) · 1,000 행 스크롤 4/4 · lordhowe 6/6 · `adr334-gantt-live` 24 통과 + Code 보기 단언 1 (기존과 같은 스크립트 한계). Publish dev 서버가 꺼져 있어 Publish live 는 돌리지 않았다 (같은 shared runtime). 측정 조건: Playwright Chrome · headless · CPU throttle 없음 · dev `localhost:5173` — 다른 세션의 테스트로 부하 30 ~ 50.
- **다른 문서**: ADR-335 breakdown 의 Gantt 줄이 `ganttSplitter` 파일과 `useGanttSplitter` 를 적고 있다 — 갱신이 필요하다 (이 작업에서는 고치지 않았다).
