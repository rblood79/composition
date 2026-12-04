# ADR-332: 실행 중 대화상자를 원본 노드로 — Gantt · EventCalendar · Table 열 필터 · FilterBar 의 열린 내용을 catalog 경로로 그린다

## Status

Implemented — 2026-12-04. G0–G7 통과. Gantt·EventCalendar·Table·FilterBar의 실행 중 대화상자가 Library 원본을 사용한다. 19개 첫 열기 경로를 Chrome 1×·4×, WebKit에서 각각 3회 측정한 중앙값 57개가 상한을 충족했다. [단계별 실측](../design/332-runtime-dialogs-as-origin-nodes-breakdown.md#9-phase-결과)

> **Phase 4–7 종결.** 열 필터 첫 열기 중앙값은 90.6·423.2·166 ms였다. 저장된 Open 9개에서 Canvas와 Publish의 최대 좌표 차이는 0.43 CSS px였다. 반복 조회를 줄인 후 Builder 초기 JS는 Phase 0 대비 4,499 B 줄었고 Preview는 198,157 B였다. [후속 실측](../design/332-runtime-dialogs-as-origin-nodes-breakdown.md#종결-후-반복-조회와-부품-탐색-개선)

> **Round 2 설계 수리.** 작업 편집기 소유자, 일정 열람 권한, 필터 입력, 행별 상태, Canvas 가시성, 비용 초과 처리, locale 필드의 값 전달을 결정 2–5와 G0–G6에 반영했다. 설계 미결 지적은 0건이다. 사용자 결정 4와 Phase 0 재측정 결과는 아래에 기록했다. [리뷰 기록](../reviews/332.md)

- **출처**: 사용자 요청 `/create-adr` (2026-12-04). 방향을 정한 사용자 원문 (같은 날):
  - 「add task - popover 의 컴퍼넌트들의 스타일이 부모의 스타일과 다른 스타일을 가지고있다. Parent task의 select 컴퍼넌트등 모두 체크해줘」
  - 「이 현상이 왜 발생 되었지?」
  - 「근본적인 해결 방법은?」 — 답한 세 길 가운데 1번 (코드가 그리는 화면도 palette 컴포넌트와 같은 catalog 경로로) 을 골라 「1번 ADR설계 내용부터 정리」.
- **사용자가 이미 답한 확인 항목**: 방향 = 1번 (위 원문). 작성 직후의 답 (2026-12-04) — 결정 1 「고칠수있게」 · 결정 2 「커밋먼저」 · 결정 3 「다른 컴퍼넌트도 open칸을 두고있다 동일한 방식으로」. 결정 4는 Phase 0 실측 후 아래 사용자 결정 절에 기록했다.
- **같은 날 ADR 밖에서 먼저 고친 것** (이 ADR 의 출발 상태 — 커밋 `f62fcc63a`, 사용자 결정 2): Gantt 「Add task」 · 「Edit task」, EventCalendar 일정 대화상자, Table 열 필터 대화상자의 부품에 palette 컴포넌트와 같은 속성을 하드코딩으로 붙였다 (`runtime/dialogParts.components.tsx` — 속성 21 곳). 화면은 맞지만 이 ADR 이 없애려는 구조 (값을 손으로 옮겨 적음) 그대로다.
- **분리 점검 4 질문** (사용자가 이번 요청으로 지시한 새 ADR — 그 요청이 confirm):
  1. base · 응용: ADR-323 (일정 · 공정) · ADR-315 (Table 열 필터) · ADR-320 (FilterBar) 이 컴포넌트 자체 (base), 이 ADR 은 그 컴포넌트들의 열린 내용을 그리는 길의 개정 — 세 ADR 이 선행.
  2. schema: 직교가 아니다 — 세 컴포넌트의 원본 template 에 부품을 더한다 (specialization). 그래서 뒤.
  3. 선행 전제 재검증: ADR-323 의 「실행 화면의 편집 Dialog 는 새로 만든다 (RAC `Dialog` > `Form` > 날짜 · 시간 필드)」 (breakdown F10) 를 **승계하지 않는다** — 사용자 방향으로 바꾼다. 세 ADR 의 나머지 결정 (D1 예외 목록 · 데이터 쓰기 · 필터 계약 · 조건 표현) 은 그대로다.
  4. 전제 검증은 이 문서에서 끝낸다 — 판독 라운드로 미루지 않는다.

## Context

### 도메인

- **D1 (DOM · 접근성)**: 변화 없음이 목표다. 대화상자의 role · `aria-*` · focus 가두기 · 키 동작은 지금처럼 RAC 가 낸다 (`Modal` · `Dialog` · `Popover` · `Form` · 각 필드). D1 예외 목록 (`ssot-d1-exceptions.md`) 은 넓히지 않는다.
- **D2 (Props)**: 새 사용자 prop 0. 여는 버튼이 있는 대화상자는 기존 `DialogTrigger` 의 `isOpen` · `defaultOpen` 을, 여는 버튼이 없는 대화상자 (막대 · 일정 · 열 머리글에서 열림) 는 자기 `Modal` · `Popover` 노드의 같은 prop 을 쓴다 — 두 binding 에 이미 있다 (F6 · 사용자 결정 3).
- **D3 (시각)**: 대화상자 안 부품의 모양이 부품 자신의 catalog rule 에서 나온다. 지금은 하드코딩한 `data-*` 속성과 손으로 쓴 CSS 다 — D3 대칭 밖 (Canvas 는 이 대화상자를 그리지 못한다).

경계 교차 없음.

### 문제

palette 컴포넌트는 문서 노드라서 variant · size · 파생 속성 · 테마 · 작성 style 을 resolver 와 DOM binding 이 붙여 준다. 실행 중 대화상자는 lazy chunk 의 JSX 라서 노드가 아니다 — 그 안의 RAC 부품은 아무 속성도 받지 못해 생성 시트의 기본값으로 그려진다. 그 결과 (사용자 보고 2026-12-04):

1. 같은 화면의 Button · Select · TextField 와 대화상자 안의 것이 다르게 보인다 (버튼 칠 · Select 여는 버튼 · Label 굵기 · 열린 목록 여백).
2. 테마 · 크기 · Styles 패널이 대화상자 안에 닿지 않는다.
3. 작성자가 대화상자의 글자 · 버튼 · 필드를 Layers · Design 패널에서 고칠 수 없다.
4. Canvas 는 대화상자를 그리지 못한다 (그릴 record 가 없다).

ADR-326 §4.3 개정 (2026-11-28) 이 Cascader 의 행에서 같은 원인을 진단했다 — 「행을 lazy chunk 가 RAC 항목으로 직접 만들며 record 값을 손으로 옮겨 붙여, 일반 노드가 자동으로 받는 것 (상태 값 · size · 작성 style) 을 행마다 다시 연결해야 했다」. 해법은 그 행을 항목 record 의 catalog renderer 로 그리는 것이었다.

### 코드 사실 (2026-12-04 실측, HEAD `f62fcc63a`. 경로는 `packages/shared/src/catalog/` 기준)

- **F1** Gantt 툴바는 이미 원본 template 노드다 — 「Time scale」 은 `Select > Button > SelectValue + Icon` 과 `Popover > ListBox > ListBoxItem` 부품 (`document/ganttOrigins.ts:121` `navPart` · `:158-183`, Popover 는 `:176`).
- **F2** 동작은 그려진 요소에 덧붙인다 — `CatalogDomContext.ganttControl(node, element)` (`runtime/domBinding.runtime.ts:625`) 을 `CatalogDomNode` 가 요소를 낸 뒤 부른다 (`runtime/domBinding.components.tsx:571-572`). Gantt 는 부품 이름으로 갈라 `withRuntime(element, {onPress})` · `cloneElement(element, {value})` 를 돌려준다 (`runtime/ganttNavigation.components.tsx:69-84`). 실행 중 값을 노드에 싣는 채널도 있다 — `CatalogDomRuntime` 의 `handlersOf` · `overrideOf` · `setRuntimeProps` (`runtime/domBinding.runtime.ts:477`), `withOverride` (`:5422`), `withRuntime` (`:5442`).
- **F3** 같은 툴바의 「Add task」 만 JSX 로 바꿔 끼운다 — `case "addTask"` 가 `<GanttAddTask trigger={element}>` 를 내고 (`runtime/ganttNavigation.components.tsx:85-89`), 그 안에서 `Modal > Dialog > Heading + Form > TextField + … + Button` 을 직접 그린다 (`runtime/ganttAddTask.components.tsx:71-171`).
- **F4** 노드 그리기 진입점은 `renderCatalogDom(root, id, context)` 하나이고 (`runtime/domBinding.runtime.ts:7331`), record 가 composition root 의 `domInputs` 에 있어야 한다 (`CatalogConsumerNode` — `runtime/compositionRoot.ts:381`). 저장하지 않는 파생 노드를 graph 에 얹는 선례가 있다 (`runtime/originViewNode.ts` — Components page 보기 항목).
- **F5** 대화상자 원본이 Library 에 있다 — `component-dialog` = `DialogTrigger > Button + Modal > Dialog > Heading (slot title) + Content + ButtonGroup > Button (slot close)` (`document/generated/reusableOriginLibrary.ts:8991-9112`), `component-form` = `Form > TextField… + actions` (`:3046`). binding 도 있다 — `Modal` · `Dialog` · `DialogTrigger` · `Form` · `NumberField` · `DateRangePicker` · `ColorSwatchPicker` · `ButtonGroup` (`bindings/`).
- **F6** Canvas 는 열린 overlay 를 그리는 장치를 갖고 있다 — 열림 소유자 목록 `OVERLAY_OPEN_OWNERS` 에 `DialogTrigger` · `Select` · `DatePicker` · `DateRangePicker` · `Cascader` 등이 있고 본문 type 은 `Modal` · `Popover` 등이다 (`runtime/overlayState.ts:12-30`). Open prop 은 `OVERLAY_OPEN_PROPS` (`bindings/overlayOpenProps.ts`) 이고 `Modal` · `Popover` binding 도 받는다 (`bindings/Modal.binding.ts:32` · `:49`, `bindings/Popover.binding.ts:32`). 본문에 직접 쓴 값은 소유자의 값보다 먼저 읽힌다 (`catalogOverlayOpen` — `runtime/overlayState.ts:57-66`).
- **F7** template 부품을 prop 값에 따라 넣고 빼는 장치가 있다 — 정의의 `bindingMaps` + 노드의 `presentWith` (`document/filterBarOrigins.ts:51-57` · `:180` · `:257` · `:263`). Table 원본은 `accepts: {}` 다 (`document/generated/reusableOriginLibrary.ts:1159-1167`, template `:7690`).
- **F8** RAC 부품을 직접 쓰는 실행 화면 (부품 태그 수 — `Button` · `Input` · `Dialog` · `Menu` 등, 종류는 breakdown §2):

  | 파일 (`runtime/`)                      | 태그 | 띄우는 방식             | 지금 모양                            |
  | -------------------------------------- | :--: | ----------------------- | ------------------------------------ |
  | `filterBuilder.components.tsx`         |  28  | `MenuTrigger > Popover` | 하드코딩 속성 2 곳 — 화면 대조 안 함 |
  | `filterBar.components.tsx`             |  27  | `Popover (> Dialog)`    | 하드코딩 속성 0 — 화면 대조 안 함    |
  | `tableColumnFilter.components.tsx`     |  16  | Popover 안 `Dialog`     | 12-04 하드코딩으로 맞춤              |
  | `ganttTaskDates.components.tsx`        |  13  | `Popover > Dialog`      | 12-04 하드코딩으로 맞춤              |
  | `scheduleEditDialog.components.tsx`    |  11  | `Modal > Dialog`        | 12-04 하드코딩으로 맞춤              |
  | `tableTimelineControls.components.tsx` |  11  | `Modal > Dialog`        | 12-04 하드코딩으로 맞춤              |
  | `cascaderMenu.components.tsx`          |  11  | `Popover > Menu`        | ADR-326 뒤 남은 조립                 |
  | `ganttAddTask.components.tsx`          |  8   | `Modal > Dialog`        | 12-04 하드코딩으로 맞춤              |
  | `filterBarRun.tsx`                     |  6   | 하위 `Popover > Menu`   | 화면 대조 안 함                      |

  대화상자 안에서 쓰는 조각도 같은 길이다 — 색 격자 `ganttColorGrid.components.tsx` (`ListBox` · `ListBoxItem` + 전용 class) · 날짜 칸 `scheduleDateField.components.tsx`. 그 밖에 RAC 부품을 직접 import 하는 `runtime/` 파일이 적어도 15 개 더 있다 (`editableCell` · `tableOperationsDom` · `eventCalendar` · `ganttTreeRow` · `sideNav` · `cascader*` · catalog renderer 자신인 `delegatedDom` · `domRegistry` 등) — Phase 0 이 세 부류 (노드의 renderer · 열린 내용 · 제자리 실행 요소) 로 가르고, 열린 내용은 이 표에 더한다.

- **F9** 12-04 의 수정은 값을 손으로 옮긴 것이다 — `DIALOG_INPUT = {"data-variant": "default", "data-size": "M"}` · `DIALOG_ACCENT = {"data-variant": "accent", "data-fill-style": "fill", "data-size": "M"}` 등 (`runtime/dialogParts.components.tsx:22-45`). 대화상자 전용 CSS 가 `components/styles/Table.css:1054` (`[data-gantt-task-dialog]`) · `:1058` (`.catalog-dialog-actions`) · `:1100` (`.gantt-color-label`) 에 있다. 원본의 size 를 바꾸면 이 값들은 따라가지 않는다.
- **F10** 대화상자의 부품은 실행 중 조건으로 서고 사라진다 — 「Parent task」 는 부모가 될 작업이 있을 때만, 색 격자는 색 필드를 쓸 수 있을 때만 (`runtime/ganttAddTask.components.tsx:121-152`). 열 필터는 비교 방식에 따라 값 칸의 수 · 종류가 바뀌고 값 목록 (건수 · 더 읽기) 을 그린다 (`runtime/tableColumnFilter.components.tsx:360-520`).
- **F11** `LIBRARY_CONTRACT_VERSION` 96 (`document/types.ts:247`) — 옛 contract 의 문서는 열리지 않고 변환하지 않는다.
- **F12** Builder initial 번들 절대 상한 1,745,000 B · 만료 2026-12-25 · 변경당 Δ 상한 4,096 B, Preview 327,000 B (`apps/builder/scripts/adr201-bundle-gate.mjs:28-32`). 지금 여유는 Phase 0 에서 잰다.

### 레퍼런스

- **이 저장소**: Gantt 툴바 (F1 · F2) · Select 의 열린 목록 · Cascader (ADR-326) — 열린 내용이 부품 노드이고 코드는 값 · 동작만 덧붙인다.
- **S2 Dialog** (`@react-spectrum/s2` 1.8.2): 대화상자 안의 필드 · 버튼은 일반 컴포넌트 그대로이고 주 동작 `accent` · 나머지 `secondary` 다 — 대화상자 전용 필드 모양은 없다.
- 부품별 대조 표는 [breakdown §2](../design/332-runtime-dialogs-as-origin-nodes-breakdown.md).

### Hard constraints

- **HC1** 대상 파일 (F8 표) 에서 모양을 가진 RAC 부품을 JSX 로 직접 쓰는 곳 0 — 정적 검사. 허용 목록 (모양 없는 것: `Collection` · `Provider` · context · `I18nProvider` 등) 은 breakdown §7.
- **HC2** 전환 전후의 접근성 트리 (role · 이름 · focus 순서 · Esc · Enter · Tab) 가 대화상자마다 같다 — 실제 Chrome · WebKit.
- **HC3** 성능: 대화상자 열기 → 첫 그리기가 Phase 0 기준선의 1.5 배 안 (Chrome 1x · 4x). 시간축 열도 필터 열도 없는 Table 의 instance 당 record 증가 0. 대화상자를 가진 instance 의 증가량과 편집 1 회 비용은 Phase 0 이 기준을 정하고 그 뒤 Phase 가 넘지 않는다.
- **HC4** 번들: Builder initial 이 ADR-201 절대 상한 안, Phase 당 Δ ≤ 4,096 B (F12). 대화상자 동작 코드는 lazy chunk 로 남는다.
- **HC5** 대화상자 전용 CSS 0 · 하드코딩 속성 0 — F9 의 세 선택자와 `dialogParts.components.tsx` 가 없다 (정적 검사).
- **HC6** 문서 변환 코드 0 — contract 를 올리고 옛 문서는 열리지 않는다 (F11 · 개발 단계 정책).

### Soft constraints

- 사용자는 비개발자다 — 같은 Button · Select 는 어디에 있든 같은 방식으로 보이고 고쳐져야 한다.
- 설계는 처음부터 전체 범위로 — 같은 구조의 화면 (F8 표 전부) 을 한 ADR 이 덮는다.
- 선택지는 UX 가 편한 쪽을 권한다 — 구현 비용은 권장 사유가 아니다.

## Alternatives Considered

### 대안 A: 대화상자 부품을 소유 컴포넌트의 원본 template 노드로 (채택)

- 설명: 대화상자의 뼈대와 필드를 소유 컴포넌트 원본의 부품으로 둔다 — `Modal > Dialog > Heading + Form > 필드 원본 instance + ButtonGroup` (F5 의 `component-dialog` 와 같은 모양). 소유자는 부품별 값·권한·핸들러·선택지와 표시 조건을 제공하고 binding이 이를 RAC 부품에 전달한다. 문서 노드이므로 Layers · Design · Styles 패널이 닿고, Canvas 는 기존 overlay 장치 (F6) 로 열린 모습을 그린다.
- 근거: Gantt 툴바 (F1 · F2) · Select · Cascader (ADR-326) 와 같은 구조. 사용자 기준 (ADR-326 Status 원문) 「동일한 패턴인데 동일하게 해야 일관성이 있지」 · 「Canvas 에도 펼쳐 그림」.
- 위험: 기술(M) / 성능(M) / 유지보수(L) / 마이그레이션(M)
  - 기술: 입력 중인 값을 노드 경로로 넣을 때 focus 유지 (R2), 실행 중 조건으로 서고 사라지는 부품 · 개수가 정해지지 않은 목록 (R3 — F10).
  - 성능: 대화상자를 가진 instance 마다 부품 record 가 는다 (R1) — 조건부 자리 (F7) 로 필요 없는 instance 는 0.
  - 마이그레이션: contract +1 (HC6).

### 대안 B: 실행 전용 파생 subtree — 코드가 선언한 template 을 열 때만 record 로

- 설명: 대화상자의 template 을 코드에 두고, 열릴 때 composition root 에 저장하지 않는 record 로 얹어 (F4 의 선례) 같은 renderer 로 그린다. 문서에는 없다.
- 근거: 모양은 A 와 같아지고 (같은 rule · 같은 파생), 닫힌 동안 record 가 0 이라 문서 크기 · 편집 비용이 그대로다. contract 무변경.
- 위험: 기술(M) / 성능(L) / 유지보수(M) / 마이그레이션(L)
  - 유지보수: 대화상자 구조의 정본이 문서 밖에 하나 더 생긴다. 작성자가 글자 · 버튼 · 필드를 고칠 수 없고 Canvas 에 없다 — 문제 3 · 4 를 풀지 못한다.

### 대안 C: 속성 파생을 공용 함수로 — `dialogParts` 가 rule 에서 값을 읽는다

- 설명: JSX 는 그대로 두고, 하드코딩한 `data-*` 를 원본의 기본값에서 읽는 함수로 바꾼다 (또는 `packages/shared/src/components/` 의 감싼 컴포넌트를 쓴다 — `Button.tsx:115-118` 이 prop 에서 속성을 낸다).
- 근거: 가장 작은 변경. contract · 문서 무변경.
- 위험: 기술(L) / 성능(L) / 유지보수(**H**) / 마이그레이션(L)
  - 유지보수: 어느 부품이 어느 원본의 어떤 variant 인지는 여전히 코드가 손으로 정한다. 일반 노드가 받는 것 (상태 값 · 작성 style · instance override · 테마 축) 을 부품마다 다시 연결해야 한다 — ADR-326 Phase 2 판독 결함이 전부 그 누락이었다 (`runtime/dialogParts.components.tsx:22-45`, `runtime/ganttAddTask.components.tsx:108-170`, `runtime/tableColumnFilter.components.tsx:345-540`). 공용 컴포넌트 층에는 `Select` · `TextField` 감싸개가 없다.

### 대안 D: 지금의 하드코딩 + 정적 검사

- 설명: 12-04 의 `dialogParts` 를 그대로 두고, 대상 파일에서 속성 없는 RAC 부품을 막는 검사를 더한다.
- 근거: 추가 구현 0.
- 위험: 기술(L) / 성능(L) / 유지보수(**H**) / 마이그레이션(L)
  - 유지보수: 검사는 「속성이 있다」 만 본다 — 값이 원본과 같은지는 보지 못한다. 원본의 기본 size · variant 가 바뀌면 조용히 어긋난다 (`runtime/dialogParts.components.tsx:22-45`, `components/styles/Table.css:1054-1100`, `runtime/scheduleEditDialog.components.tsx:83-170`).

### Risk Threshold Check

| 대안 | 기술 | 성능 | 유지보수 | 마이그레이션 | HIGH+ |
| ---- | :--: | :--: | :------: | :----------: | :---: |
| A    |  M   |  M   |    L     |      M       |   0   |
| B    |  M   |  L   |    M     |      L       |   0   |
| C    |  L   |  L   |    H     |      L       |   1   |
| D    |  L   |  L   |    H     |      L       |   1   |

HIGH 0 인 대안이 둘 (A · B) 이라 루프는 필요 없다. B 는 문제 3 · 4 를 풀지 못한다.

## Decision

**대안 A** — 대화상자 부품을 소유 컴포넌트의 원본 template 노드로 둔다.

1. **구조** — 대화상자는 소유 컴포넌트 원본의 부품이다: `Modal > Dialog > Heading + Form > 필드 원본 instance + ButtonGroup > Button`. Popover 로 뜨는 것은 `Popover (> Dialog) > …`. 필드는 Library 의 TextField · Select · Checkbox · NumberField · DateRangePicker · ColorSwatchPicker · Button 원본 instance 이고 모양은 그 원본의 rule 이다. 대화상자 전용 부품 type 은 만들지 않는다.
2. **소유자와 자리** — GanttNav의 작업 추가는 기존 버튼이 연다. 작업 편집기는 시간축 열을 가진 일반 Table과 독립 원본 GanttView에 같은 대화상자 원본을 각각 한 번 연결한다. 막대 편집과 빈 시간 칸에서의 생성은 해당 행과 기간을 전달한다. EventCalendar는 읽기 전용에서도 기존 일정의 상세 보기를 제공한다. 생성·수정·삭제는 대상과 필드의 쓰기 권한을 따른다. 열 필터는 필터 열을 가진 표에 하나, 조건 편집은 FilterBar에 둔다.
3. **동작** — 소유자가 부품별 동작과 초깃값을 정하고 binding이 실제 RAC 필드를 만들 때 값·권한·핸들러를 합성한다. locale과 달력 provider는 그 필드를 감싼다. 열 필터는 현재와 같은 TextField의 native 숫자·날짜 입력과 문자열 draft를 사용한다. Gantt 진행률의 0~100 제한은 진행률에만 적용한다.
4. **실행 중 정해지는 내용** — 대상·권한·비교 방식·현재 draft로부터 표시할 부품을 한 번 정의해 Canvas와 DOM이 함께 사용한다. Layers는 조건으로 숨은 자리도 편집할 수 있다. 반복 행은 같은 작성 원본을 읽고, 각 소유 instance·행·부품에 고유한 실행 상태 주소를 사용한다. 조건 줄의 순서가 바뀌어도 열린 메뉴와 입력 대상은 같은 조건 ID에 속한다.
5. **Canvas · Open 칸** — 여는 버튼이 있으면 DialogTrigger, 없으면 Modal·Popover의 기존 Open 값을 읽는다. 저장된 Open은 Canvas·Preview·Publish에서 같은 첫 유효 대상을 연다. 작업은 열 수 있는 첫 막대, 열 필터는 사용 가능한 첫 필터 열, 조건 값은 편집할 수 있는 첫 조건이다. 일정은 생성 가능하면 오늘의 새 일정, 읽기 전용이면 열람할 수 있는 첫 기존 일정을 연다. 대상이 없으면 닫힌다. 사용자가 직접 연 경우에는 누른 대상과 그 닻을 사용한다.
6. **지우는 것** — `dialogParts.components.tsx` 와 대화상자 전용 CSS (F9) 는 마지막 Phase 에서 지운다 (원본 파일 삭제는 그때 따로 승인받는다).
7. **범위** — F8 표 전부. FilterBar · FilterBuilder 는 Phase 0 에서 실제 화면을 palette 와 대조한 뒤 뒤 Phase 에서 옮긴다.
8. **선행 ADR 과의 관계** — ADR-323 breakdown F10 (「실행 화면의 편집 Dialog 는 새로 만든다 — RAC `Dialog` > `Form`」) 의 그리는 길을 이 ADR 이 대체한다. ADR-315 · 320 · 323 의 나머지 결정은 유효하다. 대체 표시는 이 ADR 이 Implemented 될 때 넣는다.

**비용 초과 시 처리** — 작성 가능한 원본과 Canvas Open은 사용자 결정 1·3이다. P4·G4 등에서 상한을 넘으면 원본 주소와 편집값을 보존하면서 닫힌 본문의 렌더링이나 반복 행 생성을 지연하고 같은 조건으로 다시 잰다. 여전히 초과하면 그 Phase를 보류하고 실측을 보고한다. 실행 전용 subtree로 변경하려면 기능 축소에 대한 별도 사용자 결정이 필요하다.

**기각 사유**

- **B**는 작성자가 라벨·스타일을 수정하거나 Canvas에서 열 수 없으므로 현 범위에서 기각한다.
- **C**: 값의 출처만 바뀔 뿐 연결은 여전히 손이다 — 일반 노드가 받는 것을 부품마다 다시 이어야 한다 (유지보수 HIGH).
- **D**: 어긋남을 막지 못한다 — 검사는 속성의 유무만 본다 (유지보수 HIGH).

> 구현 상세: [332-runtime-dialogs-as-origin-nodes-breakdown.md](../design/332-runtime-dialogs-as-origin-nodes-breakdown.md)

### 사용자 결정 (4건 확정)

1. **작성자가 대화상자 부품을 고칠 수 있게 할지** — **확정 (사용자 답 2026-12-04 「고칠수있게」): 대안 A 그대로.** 권고: 고칠 수 있음 (대안 A 그대로 — Layers · Design · Styles 패널에 보이고 Canvas 에 열린다). 대안: 모양만 같으면 됨 (대안 B — 가볍고 contract 무변경, 고칠 수 없음).
2. **12-04 의 하드코딩 수정을 먼저 커밋할지** — **확정 (사용자 답 2026-12-04 「커밋먼저」): 먼저 커밋 — Phase 0 기준선은 그 커밋.** 권고: 커밋 (ADR 이 끝날 때까지 화면이 맞아 있고, Phase 0 의 접근성 트리 · 열기 시간 기준선이 그 판이 된다). 대안: 커밋하지 않고 이 ADR 의 Phase 2 ~ 4 가 대신한다.
3. **여는 버튼이 없는 대화상자를 Canvas 에 보이는 방법** — **확정 (사용자 답 2026-12-04 「다른 컴퍼넌트도 open칸을 두고있다 동일한 방식으로」): 대안 (a) — Open 칸 (문서 prop, 결정 5). 권고였던 「Layers 에서 고르면 보임」 은 쓰지 않는다.** 권고: Layers 에서 대화상자 노드를 고르면 Canvas 가 그려 보인다 (저장하지 않는 보기 상태 — Publish 에 영향 0). 대안 (a): 소유 컴포넌트에 Open 칸을 둔다 (문서 prop — Publish 가 열린 채 시작하는 뜻이 된다). 대안 (b): Canvas 에는 보이지 않고 Preview 에서만 본다.
4. **번들 몫 확정** (2026-12-04 사용자 선택 1). Phase 0 production 기준선은 Builder 1,743,552 B, Preview 198,158 B이다. Builder 절대 상한 1,745,000 B를 유지하며 ADR 전체 누적 순증은 1,448 B 이내다. 각 Phase의 Builder Δ ≤ 4,096 B와 기존 Preview 게이트도 적용한다. 절대 상한 만료는 2026-12-25다.

## Risks

| ID  | 위험                                                                                                                                                                                                                                                                                                                                  | 심각도 | 대응                                                                                                                                                                                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | instance 마다 부품 record 가 늘어 문서 열기 · 편집이 느려진다 — Table 은 한 문서에 여러 개이고 원본은 `accepts: {}` 라 조건부 자리의 입력이 없다 (`document/generated/reusableOriginLibrary.ts:1159-1167` · `:7690`, `document/filterBarOrigins.ts:51-57` 의 `bindingMaps`, ADR-326 의 선례 — 항목당 record 3 이 쓰기 67 s 를 드러냄) |  HIGH  | 대화상자는 컴포넌트당 하나 · 필요 없는 instance 는 자리 0 (결정 2). Phase 0 P4 가 record 수와 편집 1 회 비용의 기준을 정한다. G0 · G4 · G7. 초과 시 결정의 비용 초과 절차 적용                                        |
| R2  | 입력 중 값이 노드 경로를 지나며 요소가 다시 만들어져 focus · 커서 · 한글 조합이 끊긴다 (`runtime/domBinding.components.tsx:430` `CatalogDomNode` 의 구독 · `:571`, `runtime/domBinding.runtime.ts:5422` `withOverride` · `:5442` `withRuntime`, `runtime/ganttAddTask.components.tsx:108-117` 의 controlled `TextField`)              |  HIGH  | Phase 0 P1 — 노드로 그린 TextField 에 실행 중 값을 넣고 한글 조합 · 커서 위치 · focus 를 Chrome · WebKit 에서 판정. locale 필드의 값·권한·콜백까지 검사한다. 단순 입력의 대체 경로는 breakdown §4.2를 따른다. G0 · G2 |
| R3  | 실행 중 조건으로 서고 사라지는 필드와 개수가 정해지지 않은 목록을 노드로 표현하지 못한다 (`runtime/ganttAddTask.components.tsx:121-152`, `runtime/tableColumnFilter.components.tsx:360-520`, `runtime/filterBuilder.components.tsx:385-490` 의 Tree · 메뉴)                                                                           |  HIGH  | P2에서 조건 두 줄의 독립 메뉴·재정렬, P3에서 같은 필터 대상의 가시 필드와 숫자·날짜 입력을 검증한다. G4 · G5 · G6                                                                                                     |
| R4  | 접근성 트리가 달라진다 — catalog 의 `Modal` · `Dialog` 노드로 옮기며 이름 연결 (`aria-labelledby`) · focus 복원 · 닫기 동작이 바뀔 수 있다. ADR-326 Phase 0 은 공용 Popover 의 FocusScope 복원 차이를 찾았다                                                                                                                          |  MED   | HC2 — 대화상자마다 전환 전후 접근성 트리와 키 동작을 Chrome · WebKit 에서 대조 (G2 ~ G5). ADR-323 D1 예외 게이트 유지                                                                                                 |
| R5  | DateRangePicker 원본은 부품이 많아 「Edit task」 가 무거워진다                                                                                                                                                                                                                                                                        |  MED   | Phase 2 에서 열기 시간 실측 (HC3). 초과 시 날짜 칸의 원본 편집을 보존하는 지연 렌더링을 재측정                                                                                                                        |
| R6  | contract +1 — 옛 문서가 열리지 않는다                                                                                                                                                                                                                                                                                                 |  LOW   | 개발 단계 정책 (HC6). Phase 마다 올리지 않도록 구조 변경을 묶는다 (breakdown §8). CHANGELOG 에 적는다                                                                                                                 |
| R7  | 번들 — 절대 상한 만료 2026-12-25, 원본 template 과 열림 목록은 첫 화면에 실린다                                                                                                                                                                                                                                                       |  MED   | 사용자 결정 4 · Phase 마다 A/B 실측 · 동작 코드는 lazy chunk 유지. 넘으면 그 Phase 를 닫지 않고 보고                                                                                                                  |
| R8  | 작성자가 대화상자의 필수 부품 (제출 버튼 · 제목 칸) 을 지우거나 옮겨 기능이 사라진다                                                                                                                                                                                                                                                  |  MED   | 부품 제어가 찾는 부품은 template 의 고정 자리로 둔다 (Gantt 툴바 부품과 같은 취급 — 삭제 불가 · 숨김 가능). Phase 1 에서 확정 · G1                                                                                    |

### Live Exercise

G1에서 Chrome·WebKit으로 Gantt의 기간 단위·이전·다음·확대·축소·작업 추가와 Escape 후 포커스를 변경 전 Publish와 대조했다. 두 브라우저 모두 결과가 일치했다. 소유자 필드 연결을 제거한 대조군은 한글 초깃값과 날짜 대상 교체에서 실패했다. 고정 자리의 삭제 거절·가시성·라벨은 원본 잠금 전후에 확인했다. 시제품 포함 Builder initial은 1,744,027 B다.

Chrome·WebKit에서 작업과 일정의 생성·편집·삭제, 셀 편집 취소, 숫자·날짜 필터 적용 후 재열기, 키보드·포인터로 중첩 조건 이동, Cascader 원격 목록 재시도를 확인했다. 저장된 Open 상태 9개의 대상·값·위치를 Builder Canvas와 Preview, Publish에서 비교했다. [브라우저 검증 결과](../design/332-runtime-dialogs-as-origin-nodes-breakdown.md#phase-6-저장된-open)

## Gates

| Gate | 시점       | 통과 조건                                                                                                                                                                                                                 | 실패 시 대안                                                       |
| ---- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| G0   | Phase 0 끝 | F1–F12, F8 전체 화면과 기준선(접근성·열기 시간·record·편집·번들), P1–P5 통과, 사용자 결정 4(번들 몫) 확정                                                                                                                 | 실패 항목은 breakdown §6에 따라 수리·재측정하고 미달이면 보류      |
| G1   | Phase 1 끝 | 부품 제어 일반화 뒤 Gantt 툴바의 기존 판정 전부 재통과 (단위 · live) · 고정 자리 규칙 (R8) · 원복 RED                                                                                                                     | 일반화를 되돌리고 Gantt 전용 그대로 둔 채 보고                     |
| G2   | Phase 2 끝 | GanttNav 작업 추가, 일반 시간축 Table과 팔레트 GanttView에서 막대 편집·빈 칸 생성이 선택한 행·기간에 각각 한 번 반영된다. 공통 판정은 palette computed style, HC2 키·접근성, 한글 입력, HC3 열기 시간(Chrome·WebKit)이다. | 실패한 소유자·binding·원본 rule을 고치고 다시 검증                 |
| G3   | Phase 3 끝 | G2 공통 판정. 읽기 전용 기존 일정 상세·닫기, 생성·저장·삭제 제한, 필드별 권한, 쓰기 가능한 일정의 생성·편집, locale 날짜 대상 전환(P1)                                                                                    | 권한과 실제 RAC 필드 전달 경로 수리                                |
| G4   | Phase 4 끝 | G2 공통 판정. 숫자 -12·125·12.5, 한쪽이 빈 범위, 날짜 조건을 다시 열고 적용한 결과가 원래 조건과 같다. 비교 방식별 입력·값 목록, 일반 표의 불필요한 record 증가 0, 5,000행·20열 편집 비용이 HC3 이내                      | 원본 입력 계약 수리. 비용 초과는 원본 편집을 보존해 재측정 후 보류 |
| G5   | Phase 5 끝 | G2 공통 판정. FilterBar·FilterBuilder의 조건 추가·삭제·끌기와 Cascader 해당 조립. 조건 A·B 중 B만 열고 재정렬한 뒤 B만 수정되며 삭제한 행의 상태가 새 조건에 남지 않는다                                                  | 행 상태 주소와 대상 해석 수리 후 P2 재검증                         |
| G6   | Phase 6 끝 | 저장된 Open에서 Canvas·Preview·Publish의 대상과 표시 부품이 같다. 숫자 열 필터 exists·equals·between의 직접 입력 수(0·1·2), 숨은 칸의 Layers 편집, 같은 상태의 Canvas·Chrome rect ±1 px, 대상 없음·닫기·Undo              | 대상 선택·가시성부터 맞추고 배치 재측정                            |
| G7   | Phase 7 끝 | HC1 · HC5 정적 검사 통과 (`dialogParts` · 전용 CSS 없음) · HC3 재측정 · 번들 합계가 결정 4 안 (R7) · live 종결 (Chrome · WebKit) · 규칙 문서 · 선행 ADR 대체 표시                                                         | 성능 · 번들 초과면 사용자 보고                                     |

집행 수단: 단위 · 정적 검사와 `pnpm codex:preflight` · 번들 Δ (`adr201-bundle-gate.mjs`) 는 실행자가 Phase 를 닫기 전에 직접 돌린다. `push: main` 배포 workflow 가 initial 번들의 절대 상한을 막는다. live 는 `apps/builder/scripts/` 의 Playwright 스크립트.

측정 조건 (`measurement-validity.md` §1):

- **기준값은 밖에서** — 모양의 기준은 같은 화면에 palette 로 놓은 컴포넌트의 실제 Chrome `getComputedStyle` 이고, 접근성 트리의 기준은 전환 전 판의 실제 Chrome · WebKit 스냅샷이다. 기대값은 하니스에 따로 적는다.
- **불리한 경우** — 한글 조합 입력 · 원본 size 를 XL 로 바꾼 문서 · 다크 테마 · 작성 style 을 쓴 부품 · Parent 후보 200 · 값 목록 1,000 · 조건 20 줄 · Table 10 개가 있는 문서의 편집.
- **대조군** — 열기 시간 · 편집 비용 · 번들은 이 ADR 의 변경만 되돌린 빌드와 나란히 (교대 3 쌍 중앙값 · CPU 1x 와 4x 병기 · 보이는 탭 · production 빌드).
- **가동 확인** — 「원본 노드로 그린다」 는 record 가 있다는 것이 아니라, 그 부품의 원본 size · variant 를 바꿨을 때 대화상자 안이 따라 바뀌는 동작으로 확인한다.

## Consequences

### Positive

- 대화상자 안의 Button · Select · TextField 가 같은 화면의 palette 컴포넌트와 구조상 같다 — 테마 · size · Styles 패널이 닿는다.
- 작성자가 대화상자의 제목 · 라벨 · 버튼 글자 · 필드를 Layers · Design 패널에서 고친다.
- Canvas 가 대화상자를 그린다 — 다른 컴포넌트와 같은 Open 칸으로.
- 하드코딩 속성 21 곳 (`dialogParts.components.tsx` 213 줄) 과 대화상자 전용 CSS 삭제.
- 실행 화면을 새로 만들 때의 길이 하나다 — 원본 부품 + 부품 제어. 같은 어긋남이 다시 생기지 않는다 (HC1 정적 검사).

### Negative

- contract +1 — 지금까지 만든 문서가 열리지 않는다 (개발 단계 정책).
- 대화상자를 가진 instance 의 record 가 는다 — Layers 에 대화상자 부품이 보인다.
- 실행 중 조건으로 사라지는 필드도 Layers 에는 늘 있다 (보임 여부는 실행 중 값).
- Open 을 켠 채 저장하면 Publish 도 그 대화상자를 연 채 시작한다 (Select · Cascader 와 같은 뜻).
- Builder initial 번들이 는다 (사용자 결정 4).
- 영향 파일: `ganttOrigins.ts` · `eventCalendarOrigins.ts` · `filterBarOrigins.ts` · Table 원본 (생성기) · F8 표의 runtime 파일 9 + `ganttColorGrid` · `scheduleDateField` · `domBinding.runtime.ts` · `domBinding.components.tsx` · `delegatedDom.runtime.ts` · `ganttSlot.components.tsx` · `overlayState.ts` · `componentRulesTable.ts` · `Table.css` · 테스트 · live 스크립트 (breakdown §8).
