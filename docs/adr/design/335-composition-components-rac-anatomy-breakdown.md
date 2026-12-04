# ADR-335 breakdown — RAC 에 없어 추가한 컴포넌트를 RAC 구조로

> 본문: [335-composition-components-rac-anatomy.md](../335-composition-components-rac-anatomy.md). 이 문서는 구현 상세 (실측 표 · 정의 세부 · 가족별 목표 모양 · Phase · 정적 검사 · 검증) 다. 경로는 `packages/shared/src/` 기준.

## 1. 분리 점검 (본문 Status 의 4 질문과 같다)

1. base / 응용 — 이 ADR 이 base (정의 · 게이트), 가족별 Phase 가 응용. ADR-334 는 Gantt 의 문서 쪽 응용이고 이 ADR 의 Gantt Phase 가 그 뒤다.
2. schema — type · prop 이름 무변경. contract 는 Pagination 커밋에서 한 번 오른다 (본문 HC2). 334 와 겹치지 않는다.
3. 선행 전제 — 334 의 범위를 넓히지 않는다.
4. 전제 확인은 판독 전에 마쳤다.

## 2. 실측 표 (2026-12-04, HEAD `0a44e671d` 의 작업 트리 — ADR-332 · 334 의 미커밋 변경 포함)

세는 법: 구현 파일을 이어 붙여 정규식으로 셌다. 「직접 적은 role · aria」 는 `role=` · `role:` · `aria-*` 문자열의 수라 근삿값이다 (hook 이 돌려주는 props 는 세지 않는다). 묶음을 시작할 때 그 묶음의 행을 다시 잰다 (R5).

| 가족          | type                                                   | 구현 파일 (`catalog/runtime/` · `components/`)                                                                                                                    |  줄   | 내보내는 Context | `useContextProps` · render props | 직접 적은 role · aria | catalog 타입 참조 | `DELEGATED` render 줄 | lazy                   | 순수 모델                                    | D1 예외      | 332 · 334 와 겹침 |
| ------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---: | :--------------: | :------------------------------: | :-------------------: | :---------------: | :-------------------: | ---------------------- | -------------------------------------------- | ------------ | :---------------: |
| Timeline      | Timeline · TimelineItem                                | `timeline.components.tsx`                                                                                                                                         |  26   |        0         |                0                 |           0           |         0         |          17           | 상태 글자만            | `timeline.ts`                                | —            |         —         |
| Pagination    | Pagination                                             | `components/Pagination.tsx`                                                                                                                                       |  124  |        0         |                0                 |           4           |         0         |          21           | 아니오                 | —                                            | —            |         —         |
| Rating        | Rating                                                 | `rating.components.tsx`                                                                                                                                           |  106  |        0         |                0                 |           2           |         0         |          68           | 실행 중 Slider · Meter | `rating.ts`                                  | —            |         —         |
| StepList      | Stepper · StepList · Step · StepPanel                  | `stepList.components.tsx`                                                                                                                                         |  178  |    0 (내부 1)    |                0                 |           2           |         0         |        43 + 11        | 아니오                 | `stepList.ts` · `stepListState.ts`           | —            |         —         |
| Nav           | Nav                                                    | `navRoute.components.tsx`                                                                                                                                         |  33   |        1         |                0                 |           2           |         0         |          28           | 아니오                 | `navRoute.ts`                                | —            |         —         |
| Resizable     | ResizablePanelGroup · ResizablePanel · ResizableHandle | `resizable.components.tsx`                                                                                                                                        |  449  |        0         |                0                 |          10           |         0         |      9 + 10 + 13      | Handle 만              | `resizablePanels.ts` · `resizableDrag.ts`    | ADR-318      |         —         |
| 정적 leaf     | Icon · Illustration · MeterValue · ProgressBarValue    | `components/Icon.tsx` · `domBinding.runtime.ts` 의 `illustration`                                                                                                 |  116  |        0         |                0                 |           1           |         0         |           —           | 아니오                 | —                                            | —            |         —         |
| Cascader      | Cascader · CascaderList · CascaderItem                 | `cascader.components.tsx` · `cascaderMenu` · `cascaderPanel` · `cascaderForm` · `cascaderSearch`                                                                  | 1,665 |    3 (내부 3)    |                0                 |          15           |         0         |          117          | 메뉴만                 | `cascader.ts` · `cascaderLevels.ts`          | ADR-322      |        332        |
| FilterBar     | FilterBar · FilterChip                                 | `filterBar.components.tsx` · `filterBuilder.components.tsx` · `filterBarRun.tsx`                                                                                  | 1,294 |        2         |                0                 |           7           |         3         |           1           | 예                     | `filterBar.ts` · `filterScope.ts`            | —            |        332        |
| EventCalendar | EventCalendar · EventCalendarView · EventCalendarEvent | `eventCalendar.components.tsx` · `eventCalendarTimeGrid` · `eventCalendarDrag`                                                                                    | 1,328 |    0 (내부 1)    |                0                 |          10           |         6         |          54           | 예                     | `eventCalendar.ts` · `eventCalendarScene.ts` | ADR-323 §4.2 |        332        |
| FileUpload    | FileUpload                                             | `components/FileUpload.components.tsx` · `FileUploadActive.components.tsx`                                                                                        |  382  |        0         |                0                 |           2           |         0         |        미측정         | active                 | —                                            | —            |         —         |
| Toast         | Toast                                                  | `components/Toast.tsx` · `ToastRegion.lazy.tsx`                                                                                                                   |  765  |        0         |                0                 |           4           |         0         |        미측정         | region                 | `toastShape.ts`                              | —            |         —         |
| Field         | Field                                                  | `components/Field.tsx`                                                                                                                                            |  182  |        0         |                0                 |           0           |         0         |        미측정         | 아니오                 | —                                            | —            |         —         |
| Gantt         | Gantt (334 뒤)                                         | `ganttNavigation` · `ganttSplitter` · `ganttTreeRow` · `ganttSlot` · `ganttRowDragAndDrop` · `tableTimelineColumn` · `tableTimelineControls` · `useGanttScene.ts` | 1,810 |        0         |                0                 |          33           |        38         |           —           | 예                     | `tableTimelineScene.ts` · `ganttLanes.ts`    | ADR-323 §4.2 |     332 · 334     |
| Chart         | Chart                                                  | `components/Chart.components.tsx` · `components/chart/*.tsx` (시험 파일 제외 6)                                                                                   | 5,542 |        0         |                0                 |          45           |         0         |           —           | 예                     | `chartItems.ts` · `chartInkBase.ts`          | ADR-327 §6   |         —         |

- 「미측정」 은 이번 조사에서 `DELEGATED` 의 그 줄 수를 세지 않은 것이다. Phase 0 이 채운다.
- lazy 칸은 「무엇이 lazy 인가」 다. Timeline 의 `ol` · `li` · Resizable 의 Group · Panel 은 동기로 그려진다 (`delegatedDom.runtime.ts` 의 `timeline` · `resizablepanelgroup` 항목). 「예」 로 남은 칸 (FilterBar · EventCalendar · Gantt · Chart) 은 루트 host 가 동기인지 Phase 0 이 가족마다 확인해 고친다.
- Illustration · MeterValue · ProgressBarValue 는 구현 파일을 따로 보지 않았다 (renderer 이름과 `domBinding.runtime.ts` 의 자리만 확인).
- 대조군: RAC type 은 `PrimitiveSource.kind: "rac"` 로, 독립 컴포넌트가 있는 `internal` 은 `domRegistry.runtime.ts` `INTERNAL_RENDERERS` 로 그려진다. `components/` 77 파일 중 해부를 쓰는 것은 7 (ActionBar · ContextualHelp · FieldLabel · LinkPrimitive · SegmentedControl · SelectBoxGroup · RangeSlider).

## 3. 「RAC 구조」 의 정의 — 세부

기준 소스: 설치본 `react-aria-components/dist/private/Tabs.mjs` (RAC 1.22.1) · `@react-spectrum/s2/src/StatusLight.tsx` (S2 1.8.2).

### 3.1 독립 컴포넌트

- 부품마다 컴포넌트 하나. 이름은 type 이름과 같다 (`Timeline` · `TimelineItem`). 지금의 `Catalog*` 접두 조각 (`CatalogStep` · `CatalogTimelineStatus`) 은 그 컴포넌트의 내부가 된다.
- 공개 `Props` 타입을 내보낸다 (`TimelineProps`). prop 이름은 binding `accepts` 의 이름과 같다 — 새 이름 0.
- `components/<파일>.tsx` 는 `catalog/` 의 타입 · 값을 import 하지 않는다. 순수 모델 (§3.3) 이 `catalog/runtime/` 에 있으면 그 파일은 예외로 import 할 수 있다 — 모델 파일은 record · graph 를 읽지 않는 함수여야 한다 (정적 검사가 본다). 같은 조건으로 허용하는 것: 문구 번역 hook (`catalog/runtime/localizedStrings.ts` — Timeline 의 상태 글자가 쓴다). 허용 목록은 정적 검사 안의 파일 이름 목록 하나다. 모델을 `components/` 옆으로 옮길지는 Phase 0 이 정한다 (Canvas 가 같은 파일을 읽으므로 한 벌만 둔다).
- `ref` 를 받는다 (React 19 — prop 으로).

### 3.2 Context

- `export const <이름>Context = createContext<ContextValue<<이름>Props, HTMLElement>>(null)` — `useContextProps(props, ref, <이름>Context)` 로 받는다 (RAC `Tabs.mjs:50`, S2 `StatusLight.tsx:75` · `:139`).
- 상태가 있으면 `export const <이름>StateContext` (RAC `TabListStateContext` `Tabs.mjs:51`). 자식 부품은 이 Context 에서 상태를 읽는다 — runtime 이 부품마다 값을 넘기지 않는다.
- 루트는 `Provider values={[…]}` 로 값을 준다 (RAC `Tabs.mjs:106`).
  - 자기 부품: `<이름>StateContext`.
  - RAC 부품: `ButtonContext` · `HeadingContext` · `SelectContext` · `TextContext` 의 slot. slot 이름은 `catalog/runtime/racSlot.ts` `S2_SLOT_PROVIDERS` 에 등록한다 (EventCalendar 가 이미 있는 표 — Properties 의 slot 예측과 Preview 가 같은 표를 읽는다).
- 지금 내부 `createContext` 로 잇는 것 (StepList · EventCalendar · Cascader) 은 이 모양으로 바꾼다. 밖에서 쓰지 않는 Context 는 내보내지 않아도 된다 — 다만 이름과 모양은 같다.

### 3.3 상태 hook

- `use<이름>State(props)` — react-stately 의 모양. controlled · uncontrolled 쌍은 react-stately `useControlledState` 를 쓴다.
- 계산은 순수 모델 함수가 한다 (§2 표의 「순수 모델」). hook 은 모델을 부르고 React 상태만 든다. Canvas (`compositionRoot.ts` · `presence.ts` · resolver) 는 같은 모델 함수를 직접 부른다.
- Preview · Publish 는 상태 prop 을 늘 controlled 로 넘긴다 (`catalogControlledProps` — 본문 HC6). hook 의 내부 값은 controlled prop 이 없을 때만 쓰인다 (Code 보기에서 가져다 쓰는 경우의 기본 동작).
- 상태가 없는 컴포넌트 (Timeline · 정적 leaf) 는 이 hook 을 두지 않는다.

### 3.4 동작 hook

- `use<이름>(props, state, ref)` 가 `{ <부품>Props }` 를 돌려준다 (react-aria 의 모양 — `useTabList` 가 `tabListProps` 를 준다 `Tabs.mjs:130`).
- role · `aria-*` · `tabIndex` · 키 · 포인터 handler 는 이 hook 에만 있다. react-aria hook (`useMove` · `useKeyboard` · `useFocusRing` · `usePress` · `useLocale`) 을 조합한다.
- D1 예외 목록에 있는 속성 · 키 · 포인터 처리는 이 hook 의 파일 하나에 모인다. 대조 게이트는 그 파일 하나를 읽는다.
- hook 파일의 자리: `components/<파일>.tsx` 안 또는 옆의 `components/use<이름>.ts`. 여러 부품이 한 hook 을 나눠 쓰면 옆 파일로 둔다.

### 3.5 render props

- `useRenderProps({ ...props, defaultClassName: "react-aria-<이름>", values })` (RAC `Tabs.mjs:91`).
- 상태는 `data-*` 로 나간다. 이름은 지금 생성 CSS 가 읽는 것 그대로다 (rule 의 `rootSelectors` · `staticSelectors`). RAC 의 이름 (`data-selected` · `data-disabled` · `data-hovered` · `data-focus-visible` · `data-orientation`) 과 같은 뜻이면 RAC 이름을 쓴다 — 지금 이름이 다르면 그대로 두고 표로 적는다 (DOM 무변경이 먼저다, HC1).
- `className` · `style` · `children` 은 함수도 받는다.
- 설치본 `useRenderProps` 는 `data-rac=""` 를 같이 돌려준다 (`dist/private/utils.mjs`). 루트에 그대로 낸다 — 구조 이동의 허용 DOM 차이 하나다 (본문 HC1). 저장소의 생성 CSS 와 실행 소스는 이 속성을 읽지 않는다 (`packages/shared/src` · `packages/rendering` · `apps/builder/src` · `apps/publish/src` 의 시험 밖 0 건, 2026-12-04). DOM 을 문자열로 든 시험 (`adr253FieldPartsDom.test.ts` 의 방식) 에 대상 컴포넌트가 있으면 그 기대값에 같이 넣는다.

### 3.6 정적 leaf 의 축약

Icon · Illustration · MeterValue · ProgressBarValue 는 3.1 · 3.2 · 3.5 만 갖춘다 (S2 `StatusLight.tsx` 의 모양 — Context · `filterDOMProps` · `ref`). 3.5 의 `values` 는 비어 있다.

- 기본 class 는 지금 DOM 의 것이다 (HC1). MeterValue · ProgressBarValue 는 `span.value` 다 (`domBinding.runtime.ts` `progressPart(…, "span", "value")`) — Meter · ProgressBar 의 생성 CSS 가 `.react-aria-Meter .value` · `.react-aria-ProgressBar .value` 로 자리 · 글자 크기를 준다. 그래서 두 컴포넌트의 기본 class 는 `value` 이고 `react-aria-MeterValue` 로 바꾸지 않는다 (바꾸면 옆 라벨 배치와 크기별 글자가 빠진다).
- Icon 의 장식 SVG 는 `aria-hidden="true"` 를 그대로 낸다 (`components/Icon.tsx` — 이름은 감싼 control 의 것). 정적 leaf 가 쓰지 않는 것은 role 과 `aria-hidden` 밖의 `aria-*` 다 (§7 검사 5).
- 파일은 type 마다 자기 이름이다 (`Icon.tsx` · `Illustration.tsx` · `MeterValue.tsx` · `ProgressBarValue.tsx`) — Code 보기가 그 경로를 import 한다 (§7 검사 9).

### 3.7 하지 않는 것

- RAC 의 Collection 빌더 (`CollectionBuilder` · `Collection`) 를 새로 쓰지 않는다. 대상의 항목은 문서 노드이고 runtime 이 자식 요소로 넘긴다 (RAC `Tabs` 의 정적 자식과 같은 모양). 키보드 탐색이 컬렉션 순회를 요구하는 곳 (Cascader 의 목록 · FilterBar 의 Tree) 은 지금도 RAC 컬렉션 컴포넌트를 쓴다 — 그대로 둔다.
- owner 가 그리는 장식을 노드로 바꾸지 않는다 (본문 Decision 6).
- 구조를 옮기는 단계에서는 새 prop · 새 ARIA · 새 `data-*` 를 만들지 않는다 (`data-rac` 만 예외 — §3.5). 완성도 표 (§3.8) 의 빈칸을 채우는 단계는 표에 적은 것만 더한다 — `data-pressed` · `data-hovered` · `data-focus-visible` 과 rule 의 `paint` 조건 트리 (D3), 새 prop · D1 예외를 넓히는 ARIA 는 사용자 결정 7 뒤에만.

### 3.8 완성도 표 (본문 Decision 9 — React Spectrum 의 개념)

가족마다 아래 표를 채운다. 칸의 값은 「됨 · 안 됨 (무엇이) · 해당 없음 (왜) · 제외 (사용자 결정)」 이고 기준 컴포넌트 (§3.9) 의 결과를 옆 칸에 나란히 적는다. 판정은 실제 Builder · Preview · Publish 에서 조작한 결과다 — 코드만 읽고 채우지 않는다. 이번 조사는 구조만 쟀고 이 표는 비어 있다. Phase 0 이 초안을 채운다.

기준 문서 (로컬 스냅샷 — 설치본과 다르면 설치본): `.claude/skills/react-aria/references/guides/quality.md` · `customization.md` · `collections.md` · `selection.md` · `forms.md` · `dnd.md`, `.claude/skills/react-spectrum/references/guides/creating-custom-components.md`.

| 개념 (출처)                    | 항목                                                       | 판정 방법                                                                                                                                                          |
| ------------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Accessibility (quality)        | role · 이름                                                | 접근성 트리 스냅샷 (chrome-devtools-mcp) — 이름 없는 조작 요소 0. 보이는 라벨이 없으면 `aria-label`                                                                |
| Accessibility                  | 키보드 · focus 관리                                        | 포인터로 되는 조작 목록을 적고 하나씩 키로 한다. Tab 순서 · Esc · 닫힌 뒤 focus 가 돌아가는 자리. D1 예외 목록 밖의 ARIA 가 필요하면 「예외 필요」 (사용자 결정 7) |
| Accessibility                  | 낭독 알림                                                  | 값이 바뀌는 조작 (끌기 · 쓰기 결과) 이 알림을 내는지. 낭독기 확인 범위는 사용자 결정 7                                                                             |
| Accessibility                  | focus ring · 대비 · 누르는 자리 · 움직임 줄이기            | Tab focus 의 고리 · 글자와 표식의 대비 (design-data-contrast) · 터치 기기 치수 (`scale` 1.25) · `prefers-reduced-motion`                                           |
| Internationalization (quality) | 문구 · 날짜 · 숫자                                         | 사이트 언어 en · ko 에서 컴포넌트가 내는 문구 · 날짜 · 숫자. RTL 은 「제외」 (사용자 결정 2026-11-24)                                                              |
| Interactions (quality)         | press · hover · focus                                      | 마우스 · 터치 (기기 에뮬레이션) · 키보드에서 같은 동작. `data-pressed` · `data-hovered` · `data-focus-visible` 가 나가고 rule 이 그리는지                          |
| Collections                    | 정적 · 동적 · 비동기 · 빈 상태                             | 항목 0 · 1 · 많음 · 연결된 목록 · 불러오는 중                                                                                                                      |
| Selection                      | 단일 · 다중                                                | `selectionMode` 마다 고르기 · 해제 · `disabledKeys`                                                                                                                |
| Forms                          | 라벨 · 도움말 · 제출 · 검증                                | `name` 으로 폼에 실리는지 · 필수 · 오류 문구 · reset                                                                                                               |
| Drag and drop                  | 끌기                                                       | 포인터 · 키보드 끌기 · 취소 (Esc)                                                                                                                                  |
| Customization                  | render props · Context · slot                              | §3 의 다섯 (정적 검사 §7 이 본다)                                                                                                                                  |
| S2 custom component 지침       | RAC 감싸기 · props · ref                                   | 맨 `div` · `button` 으로 만든 조작 요소 0 (D1 예외 목록의 것은 그 사유로)                                                                                          |
| S2 custom component 지침       | 상태 칠 · disabled · forced colors                         | hover · focus · press · disabled 가 rule 의 `paint` 조건 트리에 있는지. Windows 고대비 (에뮬레이션) 에서 경계가 보이는지                                           |
| S2 custom component 지침       | 치수 토큰 · 요소별 글자 · press 축소 · 오버레이 애니메이션 | rule 값이 토큰인지 (`componentRulesTable.static.test.ts` 의 리터럴 분류) · size 전부 · press 축소 · 들어옴 · 나감                                                  |
| 저장소 고유                    | Canvas = Preview                                           | parity 하니스 · 상태마다 두 그림                                                                                                                                   |
| 저장소 고유                    | 다섯 표면                                                  | Canvas · Preview · Publish · Design 패널의 속성 · Code 보기와 코드 → 문서 되돌리기                                                                                 |
| 저장소 고유                    | 데이터 연결 · When · Do                                    | 연결하고 Preview 에서 실행                                                                                                                                         |

- 해당하지 않는 개념은 「해당 없음」 과 사유를 적는다 (Timeline 에 Selection 이 없다).
- 불리한 입력을 넣는다 — §6 의 fixture 입력 표와 같은 문서를 쓴다.
- design-data 에 Anatomy · States · Behaviors 가 있는 대상 (StepList · Rating) 은 그 문서도 같이 대조한다.
- 다른 라이브러리 (shadcn/ui · ReUI) 와의 기능 대조는 표의 밖에 목록으로 둔다 — 닫는 조건이 아니다.
- 표는 이 문서의 가족별 절로 둔다 (Phase 0 이 §10 으로 추가). `docs/adr/evidence/` 는 로컬 폴더라 결론을 거기에 두지 않는다.

### 3.9 기준 컴포넌트 (본문 Decision 9 의 5 — 사용자 답 7)

가족마다 저장소에서 이미 완성된 가장 가까운 RAC · S2 기반 컴포넌트를 둔다. §3.8 의 항목마다 기준 컴포넌트에서 같은 조작을 하고 결과를 나란히 적는다 — 표에 「기준」 칸이 하나 더 있다. 짝은 제안이고 Phase 0 에서 확정한다 (사용자 결정 7).

| 가족          | 기준 컴포넌트 (제안)                   | 같이 볼 것                                                      |
| ------------- | -------------------------------------- | --------------------------------------------------------------- |
| Timeline      | GridList · ListBox                     | 항목 반복 · 빈 상태 · 데이터 연결                               |
| Pagination    | ActionButtonGroup · Tabs               | 버튼 묶음의 focus 이동 · 현재 항목 표시 · size                  |
| Rating        | Slider · Meter                         | 값 · 단계 · 키 (화살표 · Home · End) · 폼 값 · 표시 전용        |
| StepList      | Tabs                                   | 항목 ↔ 패널 짝 · 선택 · 방향 · 키 이동                          |
| Nav           | SideNav · Breadcrumbs                  | 현재 위치 표시 · Link 의 route 연결                             |
| Resizable     | Slider (thumb 끌기) · Table 열 폭 조절 | 끌기 · 키 조절 · focus ring · 터치                              |
| 정적 leaf     | StatusLight · Avatar · Badge           | Context · size · Design 패널 속성                               |
| Cascader      | Select · ComboBox · Menu (하위 메뉴)   | 열기 · 닫기 · 검색 · 폼 값 · 필수 · 오류 · quiet · 라벨 행      |
| FilterBar     | TagGroup · SearchField · Toolbar       | 칩 지우기 · 키 이동 · 빈 상태                                   |
| EventCalendar | Calendar · RangeCalendar · GridList    | 날짜 이동 · 선택 · 언어 · 달력 체계 · 고를 수 없는 날짜         |
| FileUpload    | DropZone · FileTrigger                 | 놓기 · 고르기 · disabled · 진행 표시                            |
| Toast         | S2 Toast (`ToastRegion.lazy.tsx`)      | 낭독 알림 · 닫기 · 버튼                                         |
| Field         | TextField                              | 라벨 행 · 도움말 · 오류 · 필수 표시                             |
| Gantt         | Table                                  | 행 선택 · 정렬 · 칸 편집 · 가상 스크롤 · 열 고정 · 행 끌기      |
| Chart         | 짝 없음 — ListBox (표식 선택만)        | 선택 모드 · 키 이동. 나머지는 React Spectrum 의 개념만으로 본다 |

- 「이미 완성된」 의 뜻: RAC · S2 에 대응이 있고 저장소의 S2 정렬 (prop · 값 대조 게이트 `d2S2Alignment` · `d3S2Alignment`) 을 거친 컴포넌트. 그 컴포넌트가 §3.8 의 모든 항목에서 된다는 것을 이번에 확인하지는 않았다 — 대조하다 기준 쪽이 안 되는 항목이 나오면 표에 적고 보고한다.
- 대조에서 다르면 기준 컴포넌트 쪽에 맞춘다 (모양은 저장소의 같은 가족 패턴).

## 4. catalog runtime 의 몫 — record → props

- binding 의 `source` 는 `kind: "internal"` 그대로이고 renderer 이름이 `domRegistry.runtime.ts` `INTERNAL_RENDERERS` 의 컴포넌트를 가리킨다 (지금 Avatar · Badge · Chart · Tabs 가 그려지는 길). 새 `kind` 를 만들지 않는다.
- `DELEGATED` 의 대상 type 항목은 「props 계산」 만 남는다.
  - record 의 값 → 컴포넌트 prop (이름 그대로).
  - 실행 상태 → controlled prop + 변경 handler. 값을 읽는 곳과 변경을 보내는 곳은 **그 상태의 지금 소유자**다 — 컴포넌트 record 의 실행 값이면 `catalogControlledProps` · `withRuntime`, 세션이 갖는 상태면 세션의 읽기 · 쓰기다. 소유자를 record 로 옮기지 않는다 (같은 상태를 읽는 다른 소비자가 따라오지 않는다).
    - Pagination: 쪽은 연결된 목록 (`pagesOf` → listId) 의 것이다. 값 = `pageOf(listId)` (`page` · `count` · `canPrevious` · `canNext`), 변경 = `goToPage(listId, page | "previous" | "next")` (`catalogPreviewSession.ts` — 원격 목록은 `loadPageUnit`, 같은 목록을 가리키는 다른 Pagination 과 번호 반복 `paginationRows` 가 같은 값을 읽는다). Pagination record 의 `currentPage` 에 쓰는 handler 를 두지 않는다 — 목록의 쪽이 바뀌지 않는다 (리뷰 Round 3: 250 행 · 20 행씩에서 record 에 3 을 써도 첫 행 `Row 1`, 버튼은 `Row 41`). 목록에 연결되지 않은 Pagination 만 자기 record 값이다.
    - Gantt · Table 시간축: 세션의 표 상태 (`session.tables.setTableState` · timeline view 채널).
    - 그 밖의 가족은 Phase 0 이 「상태 → 소유자 → 읽기 · 쓰기 함수」 를 표로 적는다 (§2 재측정과 같이).
  - 규칙 handler · HTML id · `data-catalog-id` 는 지금처럼 루트 요소에.
  - 자식 record → `children` (runtime 이 그린 요소).
  - host 요소 (`"div"` · `"ol"` · `"nav"` · `"svg"`) 를 `createElement` 하지 않는다 — 정적 검사 (§7).
- lazy: 경계는 지금 그대로다 (본문 HC4). 지금 동기로 그려지는 루트 host 는 동기 컴포넌트로 두고 (자식 내용이 Suspense 뒤로 가지 않는다), 지금 lazy 인 부분만 lazy 로 둔다 — Timeline 은 상태 글자, Resizable 은 Handle 의 동작, Rating 은 실행 중 Slider · Meter. Context 객체는 동기 쪽 파일에 두고 lazy 부품이 그것을 import 한다. 루트 전체가 lazy 인 가족은 부품도 같은 chunk 에 둔다. StepList · Pagination · Nav 는 지금 lazy 가 아니다 — 번들 실측 (G0) 뒤 정한다.
- Canvas 는 바뀌지 않는다. resolver · `presence.ts` · builder `canvasBinding.ts` 가 순수 모델을 읽는 길 그대로다.

## 5. 가족별 목표 모양과 순서

이름은 제안이다. Phase 0 의 시제품 (Timeline) 뒤에 굳힌다.

| 묶음 | 가족          | `components/` 파일                             | 부품 컴포넌트                                          | Context                                              | 상태 hook                 | 동작 hook                                    | 비고                                                                                                                                                                                                                                                                                                           |
| :--: | ------------- | ---------------------------------------------- | ------------------------------------------------------ | ---------------------------------------------------- | ------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|  1   | Timeline      | `Timeline.tsx`                                 | Timeline · TimelineItem                                | `TimelineContext` (orientation · position 을 항목에) | —                         | —                                            | 시제품. `ol` · `li` · 상태 글자 (`VisuallyHidden`) 그대로                                                                                                                                                                                                                                                      |
|  1   | Pagination    | `Pagination.tsx`                               | Pagination                                             | `PaginationContext` + `ButtonContext` slot           | `usePaginationState`      | `usePagination`                              | 버튼을 slot (`previous` · `next` · `first` · `last` · 쪽 번호) 으로. 지금의 `paginationClick` (type 순서 · click capture) 을 대체. slot 의 press 는 `goToPage(listId, …)`, 지금 쪽 · 끝 판정은 `pageOf(listId)` (§4). `S2_SLOT_PROVIDERS` 등록. 원본 template 이 바뀌므로 같은 커밋에서 contract +1 (본문 HC2) |
|  1   | Rating        | `Rating.tsx`                                   | Rating                                                 | `RatingContext`                                      | `useRatingState`          | — (RAC `Slider` · `Meter` 가 준다)           | 별 SVG 는 Rating 이 그린다 (Decision 6). 유효값 함수 `catalogRatingValue` 한 벌                                                                                                                                                                                                                                |
|  1   | StepList      | `StepList.tsx` · `StepPanel.tsx` (다시 내보냄) | Stepper · StepList · Step · StepPanel                  | `StepListContext` · `StepListStateContext`           | `useStepListState`        | `useStepList` · `useStep`                    | 표식 · 선은 Step 이 그린다. 상태 규칙 `stepListState.ts` 한 벌. Code 보기는 StepPanel 을 `@composition/components/StepPanel` 에서 import 한다 (`CODE_VIEW_COMPONENT_FILES` 에 StepPanel 이 없다) — 그 경로의 파일을 둔다 (§7 검사 9)                                                                           |
|  1   | Nav           | `Nav.tsx`                                      | Nav                                                    | `NavContext` (지금의 route Context)                  | —                         | —                                            | `nav` 요소 · route 연결 그대로                                                                                                                                                                                                                                                                                 |
|  1   | Resizable     | `Resizable.tsx`                                | ResizablePanelGroup · ResizablePanel · ResizableHandle | `ResizablePanelGroupContext` · `…StateContext`       | `useResizablePanelsState` | `useResizableHandle`                         | ADR-318 의 속성 · 키 · 포인터가 `useResizableHandle` 한 곳에. 게이트 경로 갱신                                                                                                                                                                                                                                 |
|  1   | 정적 leaf     | type 마다 자기 이름 파일                       | Icon · Illustration · MeterValue · ProgressBarValue    | 각 `<이름>Context`                                   | —                         | —                                            | §3.6                                                                                                                                                                                                                                                                                                           |
|  2   | Cascader      | `Cascader.tsx`                                 | Cascader · CascaderList · CascaderItem                 | `CascaderContext` · `CascaderStateContext`           | `useCascaderState`        | `useCascader` (폼 값 input 포함)             | ADR-322 의 input 이 `useCascader` 한 곳에. 지금의 내부 Context 6 을 둘로 정리                                                                                                                                                                                                                                  |
|  2   | FilterBar     | `FilterBar.tsx`                                | FilterBar · FilterChip                                 | `FilterBarContext` · `…StateContext`                 | `useFilterBarState`       | `useFilterBar`                               | 대화상자 부품은 332 가 원본 노드로 옮긴 뒤의 모양에서 시작                                                                                                                                                                                                                                                     |
|  2   | EventCalendar | `EventCalendar.tsx`                            | EventCalendar · EventCalendarView · EventCalendarEvent | `EventCalendarContext` · `…StateContext`             | `useEventCalendarState`   | `useEventCalendar` · `useEventCalendarEvent` | 일정 끌기 (ADR-323 §4.2) 가 `useEventCalendarEvent` 한 곳에. catalog 타입 참조 6 을 props 로                                                                                                                                                                                                                   |
|  2   | FileUpload    | `FileUpload.tsx`                               | FileUpload                                             | `FileUploadContext`                                  | `useFileUploadState`      | —                                            | active 분기는 lazy 그대로 (`adr201-bundle-gate.mjs` 의 `UPLOAD_ACTIVE_KEY`)                                                                                                                                                                                                                                    |
|  2   | Toast · Field | `Toast.tsx` · `Field.tsx`                      | Toast · Field                                          | `ToastContext` · `FieldContext`                      | —                         | —                                            | Toast 는 RAC 의 toast 원형 위 (`ToastRegion.lazy.tsx`). Field 는 RAC Label · Input · FieldError 의 묶음                                                                                                                                                                                                        |
|  3   | Gantt         | `Gantt.tsx`                                    | Gantt (334 의 type) · 시간축 열 · 분할선               | 334 의 Provider + `GanttStateContext`                | `useGanttState`           | `useGanttBar` · `useGanttSplitter`           | 334 Implemented 뒤. catalog 타입 참조 38 을 props 로. 막대는 scene 그리기 유지 (G3 의 대안)                                                                                                                                                                                                                    |
|  3   | Chart         | `Chart.tsx`                                    | Chart                                                  | `ChartContext` · `ChartStateContext`                 | `useChartState`           | `useChartMarks` (표식 선택 listbox)          | 사용자 결정 3. 내부 (reaviz · recharts 그리기) 는 그대로                                                                                                                                                                                                                                                       |

## 6. Phase

- **Phase 0 — 정의 확정과 시제품**
  - §2 표를 작업 트리에서 다시 잰다 (「미측정」 칸 포함). 세는 스크립트를 `apps/builder/scripts/` 에 둔다.
  - Timeline 을 §3 의 모양으로 옮긴다 (가장 작다 — 26 줄 + `DELEGATED` 17 줄).
  - 변경 전 · 후 DOM 대조 하니스를 만든다 — 팔레트 원본을 놓은 문서를 Preview 로 열어 대상 요소의 `outerHTML` 을 뜬다 (실제 브라우저). 변경 전 값은 Phase 0 시작 커밋에서 떠서 로컬에 둔다. 대조는 `data-rac=""` 를 뺀 뒤 한다 (구조 이동의 허용 차이 — §3.5).
  - 번들: 일반 `vite build` 로 Preview · Publish 의 변경 전 · 후 값 (`perf:build-dist` 는 sourcemap 주석 때문에 쓰지 않는다). Builder 는 값만 적는다 — 판정 기준이 아니다 (본문 사용자 답 3). 재는 값은 둘이다 (§9 번들): 초기 JS 와, 가족마다 그 컴포넌트를 그릴 때 더 받는 JS. `adr209-bundle-closure.mjs` 는 지금 초기 closure 와 `--lazy` 표식 하나 (기본 `RechartsChart`) 의 chunk 만 더하므로, 이 Phase 가 표식을 여럿 받도록 넓히고 가족 → lazy chunk 표식 표를 만든다.
  - 성능 기준선: EventCalendar · Chart · Gantt 의 지금 값 (production dist · 변경 전).
  - 완성도 표 (§3.8) 의 초안을 대상 가족 전부에 채운다 — 가족마다 팔레트 원본을 놓고 조작한다. 빈칸 (안 됨) 의 수가 가족별 일의 크기다.
  - 정적 검사 (§7) 를 「남은 대상」 목록과 함께 넣는다.
  - 사용자 결정 1 · 2 · 4 · 5 · 7.
- **Phase 1 — 1 묶음** (Pagination · Rating · StepList · Nav · Resizable · 정적 leaf). 가족마다 커밋 가능 상태로 끝낸다. Pagination 커밋은 원본 template 의 slot · contract +1 · `LIBRARY_CONTRACT_VERSION` 주석을 같이 넣는다 (push 전 334 의 번호와 겹치는지 확인).
- **Phase 2 — 2 묶음** (Cascader · FilterBar · EventCalendar · FileUpload · Toast · Field). ADR-332 종결 뒤 (2026-12-04 충족). 시작할 때 §2 의 그 행을 다시 잰다.
- **Phase 3 — 3 묶음** (Gantt · Chart). Gantt 는 ADR-334 Implemented 뒤.
- **Phase 4 — 마무리**. 「남은 대상」 0 · 규칙 문서 갱신 · live · CHANGELOG.

각 가족의 절차는 같다: 컴포넌트 작성 (TDD — 상태 hook · 동작 hook 의 단위 시험 먼저) → runtime 의 props 계산으로 교체 → DOM 대조 (구조 이동분 차이 0) → 완성도 표의 빈칸 채우기 (항목마다 되돌리면 실패하는 시험) → parity → D1 게이트 → 번들 → 완성도 표를 실제 조작으로 다시 판정 → (승인 후) 원본 파일 삭제.

### DOM 대조 fixture 의 입력 (가족마다 — 계약이 갈리는 값을 넣는다)

| 가족          | 넣는 입력                                                                                           |
| ------------- | --------------------------------------------------------------------------------------------------- |
| Timeline      | orientation 둘 · position 값 전부 · 항목 status 전부 · 항목 0 개                                    |
| Pagination    | 첫 쪽 · 마지막 쪽 · 쪽 1 개 · 생략 표시가 나오는 쪽 수 · 「Rows per page」 Select 가 앞에 있는 모양 |
| Rating        | 입력 · 표시 전용 (0.5 단위) · disabled · read-only · 값 0                                           |
| StepList      | 방향 둘 · 현재 · 완료 · 오류 단계 · 단계 1 개 · 중첩 Stepper                                        |
| Resizable     | 방향 둘 · 접힌 Panel · 끌 수 없는 Handle · Panel 3 개 · px 최소 크기                                |
| Cascader      | 단일 · 다중 · 검색 · 필수 + native Form · 빈 값 · disabled                                          |
| FilterBar     | 칩 0 · 여럿 · 「또는」 묶음 · 고장 난 조건                                                          |
| EventCalendar | 월 · 주 · 일 · 목록 보기 · 하루에 겹친 일정 · 종일 일정 · 읽기 전용                                 |
| Gantt         | 334 의 parity 9 건 + 리소스 묶기 · 접힌 부모 · 주말 음영 · 읽기 전용                                |
| Chart         | 가족마다 하나 (cartesian · polar · KPI · network · geo) · 선택 모드 none · single · multiple        |

## 7. 정적 검사 — `adr335RacAnatomy.static.test.ts`

대상 목록 (가족 → 파일) 을 한 표로 두고 아래를 본다. 「남은 대상」 목록에 있는 가족은 건너뛰고, 그 목록은 줄어드는 방향만 허용한다 (늘리면 실패).

1. `components/<파일>.tsx` 가 있고 type 이름의 컴포넌트와 `Props` 타입을 내보낸다 (파일은 §5 표 — 검사 9 와 같은 경로).
2. 그 파일이 `catalog/` 를 import 하지 않는다 (허용: §3.1 의 순수 모델 파일 목록).
3. `<이름>Context` 를 내보내고 `useContextProps` 를 부른다.
4. `useRenderProps` (또는 `composeRenderProps`) 를 부르고 기본 class 가 대상 목록에 적은 값이다 — 기본은 `react-aria-<이름>`, 지금 DOM 이 다른 class 를 내는 type 은 그 class (MeterValue · ProgressBarValue = `value`, §3.6). 예외는 목록에 type 과 지금 class 를 같이 적은 것만이다.
5. role · `aria-*` 문자열은 `use<이름>` hook 안에만 있다. 장식 요소의 `aria-hidden="true"` 는 어디서나 허용한다 (Icon 의 SVG · Rating 의 별 · ADR-323 의 장식 요소 — 지금 DOM 에 있는 것). 정적 leaf 는 그 밖의 role · `aria-*` 가 0 이다.
6. 상태 hook 이 순수 모델 함수를 import 한다 (모델이 있는 가족).
7. `delegatedDom.runtime.ts` `DELEGATED` 의 대상 항목이 host 요소 이름 문자열로 `createElement` 하지 않는다.
8. 새 컴포넌트 규칙 — binding 의 `source.kind` 가 `internal` 인 type 과 `CATALOG_D2_COMPOSITION_TYPES` 의 type 은 모두 대상 목록 또는 제외 목록에 있어야 한다. 제외 목록은 `frame` 과 S2 유래 컴포넌트 (Avatar · Badge · StatusLight … — 사용자 결정 1 이 범위에 넣으면 대상 목록으로 옮긴다) 다. 목록에 없는 새 type 은 실패한다 — design-data 출처로 들어오는 type (StepList · Rating 의 길) 도 `internal` 이라 걸린다.

9. Code 보기 경로 — 대상 type 마다 `codeViewComponentModule(type)` (`codeView/generate.ts` — `CODE_VIEW_COMPONENT_FILES[type] ?? type`) 의 파일이 `components/` 에 있고 그 type 을 내보낸다. 구현이 다른 파일에 있으면 그 경로의 파일이 다시 내보낸다 (StepPanel → `StepPanel.tsx` 가 `StepList.tsx` 의 것을). Code 보기의 import 줄은 바뀌지 않는다.

원복 RED: 검사마다 한 줄을 되돌려 실패하는지 본다 (4 번은 MeterValue 의 class 를 `react-aria-MeterValue` 로, 5 번은 hook 밖에 `role` 한 줄, 7 번은 `createElement("div")` 한 줄, 9 번은 `StepPanel.tsx` 의 내보내기 한 줄).

## 8. 파일 변경 추정

- 새 파일: `components/` 에 가족마다 1 ~ 3 (컴포넌트 · hook) ≈ 25, 정적 검사 1, DOM 대조 하니스 · 세는 스크립트 2.
- 변경: `delegatedDom.runtime.ts` · `domRegistry.runtime.ts` · `domBinding.runtime.ts` · `racSlot.ts` · `catalogPreviewInteractions.ts` (Pagination) · 원본 template (Pagination slot — `reusableOriginLibrary` 의 생성 입력) · `catalog/document/types.ts` (contract +1) · D1 게이트 4 · 규칙 문서 2 (`ssot-d1-exceptions.md` · `catalog-subparts.md`) · 가족별 회귀 테스트의 import 경로.
- 옮긴 뒤 지우는 파일: `catalog/runtime/*.components.tsx` 의 대상 조각 ≈ 25 (사용자 결정 6 — 파일마다 승인).
- 추정이고 Phase 0 의 재측정으로 고친다. 실측이 추정과 크게 달라도 이 ADR 안에서 흡수한다.

## 9. 검증

- 단위: 상태 hook · 동작 hook (가족마다) — 순수 모델과 같은 값을 내는지, controlled · uncontrolled 두 길.
- 정적: §7, D1 게이트 4, `d2S2Alignment.static.test.ts`.
- browser: `pnpm gate:g3-ratchet` (새 실패 0), 가족별 parity 시험 (`adr323GanttParity.browser.test.ts` 등).
- DOM 대조: §6 의 fixture — 변경 전 구현이 낸 DOM 과 같다. 「같다」 는 그 입력에 대해서만이다.
- 접근성: 가족마다 Preview 에서 키 조작 1 회 (Tab · 화살표 · Enter · Esc) 와 접근성 트리 스냅샷 대조 (chrome-devtools-mcp) — 변경 전 · 후 같은 트리.
- 번들: 묶음마다 Preview · Publish (`adr209-bundle-closure.mjs --entry preview.html` · `--entry publish/index.html`) 를 재고 Phase 0 기준선과 견준다 (절대 상한 없음). Builder 는 기록만. 값은 둘을 따로 적는다.
  - 초기 JS — entry 의 정적 closure (지금 스크립트의 `initial`).
  - 가족별 추가 JS — 그 가족을 그릴 때 dynamic import 로 받는 chunk 들의 정적 closure 에서 초기 closure 를 뺀 것. 여러 가족이 같이 쓰는 chunk 는 묶음 합계에서 한 번만 센다. lazy 부분이 없는 가족은 「lazy 없음」 으로 적는다 (0 B 와 구별).
  - 표식이 dist 에서 chunk 를 하나도 잡지 못하면 실패다 — 조용한 0 B 를 내지 않는다. 지금 Builder dist 의 이름은 `timeline.components-*.js` · `rating.components-*.js` · `resizable.components-*.js` 다 (Preview · Publish dist 의 이름은 Phase 0 이 적는다).
  - 감도 대조 1 회 (Phase 0): dist 사본에서 한 가족의 lazy chunk 를 일부러 키워 그 가족의 값이 오르는지 본다. 리뷰 Round 3 의 대조에서는 Timeline 상태 글자 chunk 를 gzip 132,472 B 키워도 지금 스크립트의 Preview · Publish 값이 0 B 변했다 (초기 closure 밖 · 표식 `RechartsChart` 밖).
- 성능: 본문 G2 · G3 의 조건 (EventCalendar · Gantt · Chart). 측정 조건을 기록한다 (production dist · 보이는 탭 · 기기 · 변경 전 · 후 교대 3 쌍).
- live: Builder · Preview · Publish 에서 대상 컴포넌트마다 놓기 · 값 바꾸기 · 키 조작 1 회.
