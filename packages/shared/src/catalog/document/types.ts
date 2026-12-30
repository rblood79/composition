import type { ApiCredentials } from "../../collections/apiServerAddress";
import type { TintPreset } from "../runtime/tintToSkiaColors";
import type { AppliedThemePalette } from "../../theme/appliedThemePalette";
import type {
  ComponentRule,
  ThemeColorModel,
} from "../../types/catalog-style.types";
import type { DesignSystemDefinition } from "../designSystem/types";
import type { CatalogNumberRange } from "./numberRangeValue";
import type { FieldEncoding } from "../../collections/intake/encodingKinds";
/** ADR-248 Phase 1. This module has no Builder or persistence dependency. */
export const CATALOG_FORMAT = "composition-catalog" as const;
export const CATALOG_SCHEMA_VERSION = 1 as const;
/**
 * Library contract the document's template IDs refer to. 2 — ADR-251: RadioGroup · CheckboxGroup
 * templates hold their items in a RadioItems / CheckboxItems node (`component-radiogroup__2` is
 * the wrapper, no longer the first Radio). 3 — ADR-253: a field's parts are instances of the part
 * origins (`component-textfield__1` is an instance of the Label origin; its Label is that
 * origin's template root). 4 — ADR-253 Phase 3: every field · group Label position
 * (`component-select__1` …) is an instance of the Label origin. 5 — ADR-253 Phase 4: a Select ·
 * ComboBox holds its items in its ListBox (`component-select__listbox`, an instance of the ListBox
 * origin whose slot the items fill — `component-select__item-1` sits below it). 6 — ADR-254
 * Phase 2: the title and description positions of the Dialog · Popover · Card · InlineAlert ·
 * Tooltip origins (`component-card__title` …) are instances of the Heading · Description origins.
 * 7 — ADR-255: the Popover origin is `DialogTrigger > Button + Popover`, the Tooltip origin
 * `TooltipTrigger > Button + Tooltip` (the overlay one level down, `component-popover__overlay`).
 * 8 — ADR-256 Phase 2: a field's Label · Description positions carry `presentWhen: "nonEmptyText"`
 * (their presence is that value condition; a binding alone keeps every node), and the field
 * draws its node tree. 9 — ADR-256 Phase 3: Checkbox · Switch · Radio are `*Field > *Button`
 * (`component-checkbox__button` holds the indicator and the text `component-checkbox__1`) with
 * Description (· FieldError) positions; a CheckboxGroup · RadioGroup Label · Description carry
 * `presentWhen`. 10 — ADR-256 Phase 5a: a Breadcrumb's label position is a RAC `Link`
 * (`component-breadcrumb-item-default__label`, `href` bound to the crumb's) and its separator Icon
 * is there while the crumb is not current (`showWhen: { all: [{ not: "isCurrent" }] }`). 11 —
 * ADR-256 Phase 5b: a ColorSwatchPicker's items are `ColorSwatchPickerItem` positions
 * (`component-colorswatchpicker__1` …, the item `color`) each holding a ColorSwatch instance. 12 —
 * ADR-256 Phase 5c: a ListBox · GridList · Menu item's description Text carries `presentWhen`. 13 —
 * ADR-256 Phase 5d: a Tag holds a remove `Button[slot=remove]` (`component-tag-item-default__remove`,
 * `showWhen: { all: ["allowsRemoving"] }`) and its label Text has no slot name; a TagGroup holds
 * Description · FieldError positions (`component-taggroup__description` · `__error`). 14 — ADR-256
 * Phase 5e: a Tab holds a `SelectionIndicator` (`component-tab-item-default__indicator`) and its
 * label Text has no slot name. 15 — ADR-256 Phase 5f: the Checkbox origin takes `slot` (a
 * collection item's `Checkbox[slot=selection]`) and its label carries `presentWhen`. 16 — ADR-256
 * Phase 5g: a MenuItem's shortcut is a RAC `Keyboard` (`component-menu-item-default__shortcut`,
 * `presentWhen`) in place of a `Text[slot=shortcut]`. 17 — ADR-256 Phase 5g: a MenuItem holds the
 * submenu chevron (`component-menu-item-default__chevron`, `showWhen: { all: ["hasSubmenu"] }`).
 * 18 — ADR-256 Phase 5h: a TreeItem's row is a RAC `TreeItemContent`
 * (`component-tree-item-default__content`) holding the chevron `Button[slot=chevron] > Icon` and the
 * label, in place of a `TreeItemChevron` and the label as the item's children.
 * 19 — ADR-256 Phase 6b: a field's control wrapper (NumberField · SearchField · ComboBox ·
 * DatePicker · DateRangePicker `__2`) is a RAC `Group` in place of a `SelectTrigger`. 20 —
 * ADR-256 Phase 6c: a Select's ListBox sits in its Popover (`component-select__popover`,
 * `hideArrow`) — `Select > Label + Button + Description + FieldError + Popover > ListBox`. 21 —
 * ADR-256 Phase 6d: a ComboBox's ListBox sits in its Popover (`component-combobox__popover`,
 * `hideArrow`) — `ComboBox > Label + Group(Input + Button) + Description + FieldError + Popover >
 * ListBox`. 22 — ADR-256 Phase 6e: a DatePicker's Calendar · a DateRangePicker's RangeCalendar
 * (was a Calendar) sits in its Popover (`component-datepicker__popover` ·
 * `component-daterangepicker__popover`, `hideArrow`) — `DatePicker > Label + Group(DateInput +
 * Button) + Description + FieldError + Popover > Calendar`. 23 — ADR-256 Phase 6h: a Column's
 * name sits in a RAC `Group` (`Column > Group[role=presentation] > Text {children}` — the
 * reference's `.column-name`); the palette Table's starter columns are plain Columns.
 * 24 — ADR-256 Phase 7a: a ProgressBar's value text binds RAC's `{valueText}`
 * (`component-progressbar__2`) and its track holds a `ProgressBarFill` (`__3_1`, width
 * `{percentage}%`); its Label carries `presentWhen`. 25 — ADR-256 Phase 7b: a Meter the same
 * (`component-meter__2` `{valueText}` · `__3_1` `MeterFill`, Label `presentWhen`). 26 — ADR-256
 * Phase 7c: a Slider's track holds a RAC `SliderFill` (`component-slider__3_2`) before its thumb and
 * takes no value of its own; its SliderOutput has no text (RAC writes the value); Label `presentWhen`.
 * 27 — ADR-256 Phase 8a: a Popover's · Tooltip's arrow is an `OverlayArrow` node
 * (`component-popover__arrow` · `component-tooltip__arrow`); no Popover `hideArrow` (origin accepts ·
 * the picker Popovers). 28 — ADR-256 Phase 8b: a Dialog opens in its `Modal` node
 * (`component-dialog__modal` — `DialogTrigger > Button + Modal > Dialog`); `isDismissable` is the
 * Modal's. 29 — ADR-256 Phase 8c: a Disclosure is `Heading > Button[slot=trigger] > (Icon + Text)`
 * + `DisclosurePanel > Text` (`component-disclosure__heading` … `__content`; no DisclosureHeader ·
 * DisclosureChevron · DisclosureContent). 30 — ADR-256 후속 4: a Menu is `MenuTrigger > Button +
 * Popover > Menu` (`component-menu__trigger` · `__popover` · `__menu`; the origin accepts `size` ·
 * `selectionMode`) — the Menu node is RAC's list, its trigger the Button node. 31 — a Tag has no
 * `variant` (RAC · S2 Tag has none): a selected Tag is its TagGroup's selection — the Tag's
 * `isSelected` (Selected) gives the group's `defaultSelectedKeys` (2026-10-09). 32 — a collection
 * (TagGroup · ListBox · GridList · Menu · Select · ComboBox) takes no `items` (the old items-manager
 * array): its items are its child nodes (RAC static collection) or its data binding (RAC dynamic
 * collection — the rows with the item node as their template) (2026-10-09). 33 — the props a
 * node now carries or that nothing read are gone (2026-10-09 property audit): Breadcrumbs `items`,
 * Tabs `showIndicator`, Tab `title`, Pagination `totalPages` · `currentPage`, Tag `allowsRemoving`
 * (its TagGroup's), Menu `isDisabled`, CardView `gap` (Styles gap), SelectValue · DatePicker ·
 * DateRangePicker `placeholder`, the pickers' `showCalendarIcon` (the Button node), Input's field
 * states, InlineAlert `heading` · `children`, Card `footer` · `orientation` · `isSelectable`, Toast
 * `defaultTitle` · `defaultDescription` · `timeout`, the calendar parts' `locale` ·
 * `calendarSystem` · header `children`, FileUpload's file options (its FileTrigger's), and
 * one-choice variants / sizes. 34 — the S2 IllustratedMessage is a node tree (2026-10-09):
 * `IllustratedMessage > Illustration + Heading + Description` (origin `component-illustratedmessage`,
 * `{title}` · `{description}`) with `orientation`; its `heading` · `description` props are gone.
 * 35 — the S2 AvatarGroup's `label` is a Text node after the avatars (2026-10-09): origin
 * `component-avatargroup` accepts `label` (`__label` — `{label}`); the type has no `label` prop.
 * 36 — sizes take the S2 names (2026-10-09, D2 = S2 1.8.0): `XS` · `S` · `M` · `L` · `XL` (and
 * `XXL` · `XXXL` for the text types) in place of `xs` · `sm` · `md` · `lg` · `xl` · `2xl` · `3xl`
 * — a node's `size`, the origins' defaults, the rule size keys and the DOM `data-size`.
 * 37 — ADR-256 Phase 9: a Calendar · RangeCalendar is the reference starter's node tree — `frame >
 * CalendarMonth > CalendarHeader (Button[slot=previous] (showWhen isFirstMonth) + CalendarHeading +
 * Button[slot=next] (showWhen isLastMonth)) + CalendarGrid > CalendarCell` (`component-calendar__months`
 * … `__cell`; the month block repeats per shown month); `visibleDuration` · `weeksInMonth` in place
 * of `maxVisibleMonths`. The grid's weekday cell (`__weekday` — CalendarHeaderCell) and a date input's
 * segment (`component-dateinput__segment` — DateSegment) are repeat templates too (Decision 13); the
 * month · year pickers (CalendarMonthPicker · CalendarYearPicker) are origins of their own.
 *   (2026-11-18, contract unchanged — template ids kept: S2 1.8.2 `Calendar.tsx`'s tree — `Calendar >
 *   CalendarHeader (__header) > CalendarMonth (__month — the heading group, repeated) > Button[previous]
 *   + CalendarHeading + Button[next]`, then `frame (__months) > CalendarGrid (__grid — repeated)`.)
 * 38 — ADR-256 Phase 10: the S2 Card — `Card > CardPreview + Content (Text[slot=title] +
 * Text[slot=description]) + Footer` (CardHeader gone; CardContent · CardFooter are the shared S2
 * types `Content` · `Footer`); the Card origin takes no `title` · `description` (its Text nodes hold
 * them). An InlineAlert's description sits in a `Content` (`component-inline-alert__content`).
 * 39 — ADR-256 Phase 11 (G5): the ListBox · GridList section origins' items carry no fixed `id`
 * (`item-1` · `item-2`) — two sections in one collection shared their RAC keys; an item's key is
 * its node id unless the author gives one.
 * 40 — ADR-256 Phase 11 (G5 example 5): the SearchField is the reference's `SearchField > Label +
 * Icon + Input + Button + Description + FieldError` — no control `Group` (its grid places them).
 * 41 — ADR-258 Phase 2: the Color controls are the reference trees — `ColorArea > ColorThumb`,
 * `ColorSlider > Label {label} + SliderOutput + SliderTrack > ColorThumb`, `ColorWheel >
 * ColorWheelTrack + ColorThumb` (origins `component-colorarea` · `-colorslider` · `-colorwheel`; the
 * new types ColorThumb · ColorWheelTrack). A ColorArea · ColorSlider · ColorWheel saved without
 * those parts is a 40 document (사용자 결정 1 — refused, not converted).
 * 42 — ADR-275 Phase 2: an authored absolute box is `layout.position: absolute` + `inset*` (the
 * node `placement` field is gone). A 41 document with a `placement` is refused (사용자 결정 1).
 * ADR-275 Phase 6 (same contract — additive): a node's `layout.position` may be `sticky`.
 * 43 — ADR-276: the Button · ToggleButton origins are `Button > Icon{icon} + Text{label}` (the
 * IconButton template — `component-button__icon` · `__label`, the label `presentWhen`, an unfilled
 * `{icon}` draws nothing) and the nested Button positions of other origins carry their words as
 * `label`; the IconButton origin is gone. A 42 document (an own `children` Button, an IconButton
 * instance) is refused (사용자 결정 2026-10-20).
 * 44 — ADR-277: the table is one type — the TableView origin · template are gone and the Table
 * origin's template carries the starter (`component-table__1_1..3` Columns Name · Type · Status,
 * `__2_1` a table-row instance with three Cells). A 43 document (a TableView instance, a Table
 * whose template had no starter) is refused (사용자 결정 2026-10-21).
 * 46 (ADR-279): a definition owns its template — the ADR-260 reference field is gone; a
 * component's origin lives on the Local page and an instance stands where the node stood. A 45
 * document (an origin on a page, a hidden template) is refused.
 * 47 (same contract — additive): a rule may append to, update or remove from a collection
 * (`append` · `update` · `remove` — `useListData.append` · `update` · `remove`) or load it
 * again (`reload` — `useAsyncList.reload` — ADR-281
 * user decision 3, second step); a 47 document without one is unchanged.
 * 48 — ADR-282: a library origin's project override may own a copy of the origin's template
 * (`templateRootId` · `templateMap` — the origin unlocked on the Library page); the copy is the
 * origin's template for every instance. A 47 document is refused (사용자 지시 2026-10-14).
 * 49 — ADR-283: a capability action's target is a place reference (`target` — `{ nodeId }` ·
 * `{ address }` · `{ local }` · `{ unset }`) instead of a page node id (`targetId`). A 48 document
 * is refused.
 * 50 — ADR-284: a rule's Do is a list (`actions`, one action = a list of one) instead of one
 * `action`; a binding may read a view (`viewId` · `view`) and the project lists shared views
 * (`viewIds`). A 49 document is refused.
 * 51 — ADR-286: data definitions (collections · API endpoints · project variables) are document
 * entries (`collection` · `endpoint` · `projectVariable`, listed by the project), and the project
 * holds its site settings (`site`) and a page its own (`meta`). A 50 document is refused.
 * 52 — ADR-294: a user component's property may be an `event` (the origin's rules `emit` it; an
 * instance's rule receives it on the `property:<key>` trigger) or a `variable` (the instance's
 * value, read inside the origin as the template root's input variable — `StateVariableEntry.input`).
 * A 51 document is refused.
 * 53 — ADR-299: a text node's `children` may be range-formatted text (`RichText` — runs with the
 * node visual's type keys as marks). A 52 document is refused.
 * 54 — ADR-300: the S2 SideNav family (`SideNavPanel` · `SideNav` · `SideNavItem` · `SideNavItemContent`
 * · `SideNavItemLink` · `SideNavSection` · `SideNavHeader`) and its origins. A 53 document is refused.
 * 55 — RAC TokenField · PreviewTrigger · Sheet families and reusable origins.
 * 56 — ActionButton · ActionButtonGroup families and reusable origins.
 * 57 — Menu의 기본 트리거를 ActionButton 원본으로 교체 (Icon · Text 자식 주소 변경).
 * 58 — DisclosureGroup의 catalog 식별자와 원본 주소를 Accordion으로 변경.
 * 59 — ListBoxItem selection Checkbox 슬롯과 Select 옵션의 저작 grid 배치.
 * 60 — S2 선택 부품 공유와 라벨 행 배치 (Select/ComboBox/Menu).
 * 61 — 필드 Label의 편집 가능한 본문 Text·필수 Icon/Text 자식.
 * 62 — S2 누락 컴포넌트 원본과 범위·선택 수·표시 값의 구조화된 값 계약.
 * 63 — SegmentedControlItem의 press 콘텐츠 Frame과 선택 키·focus native union 계약.
 * 64 — ADR-308: 선택 · 펼침은 그룹이 저장한다 (그룹 `selectedKey(s)` · `value` · `expandedKeys`,
 *      항목 `id`) — 컬렉션 · 그룹 항목의 `isSelected` 계약 삭제 (사용자 결정 1).
 * 65 — S2 Tabs: 직접 자식 TabPanel, TabPanels 래퍼 제거, items 기반 본문 Text 템플릿.
 * 66 — S2 대응 없는 컴포넌트를 가까운 S2 패턴으로: Toolbar 원본의 자식 = ActionButton (Button 아님) ·
 *      Separator 의 작성 크기 삭제, Pagination = ActionButton + ToggleButtonGroup, Nav 의 Link = standalone,
 *      PreviewTrigger 본체 폭 삭제.
 * 67 — ADR-310 Phase 2: Tabs 의 항목은 노드가 정본 (Tab + 짝 TabPanel) — Tabs `items` prop 삭제,
 *      원본의 slot 을 Tabs 루트로 (놓은 Tabs 가 TabList · Tab · TabPanel 을 자기 노드로 가진다).
 * 68 — ADR-306 Phase 1: Chart 의 공개 `size` 삭제 (원본 · accepts · 공개 타입) — 상자 크기는 Layout.
 * 69 — ADR-312 Phase 2: Chart 데이터 포맷 표준 — candlestick 종가 `closeField` → `metric` (accepts 삭제) ·
 *      `dataMode` 값에 `binned` (histogram) · `ranked` (bump) · `pair` (slope) — 형태는 역할의 유무가 아니라
 *      `dataMode` 로 · 값이 없는 역할은 기본 열 이름으로 읽힌다 (같은 문서가 다르게 읽힌다).
 * 70 — ADR-313 Phase 1: 외부 데이터 가져오기 표준 — 필드의 값 표현 `encoding` (Y/N · 숫자 글자 · epoch ·
 *      붙여 쓴 날짜 · 날짜 배열 · 큰 정수) · collection 의 key 필드 `keyField` (필드 id).
 * 71 — ADR-314 Phase 1: Skeleton 을 S2 래퍼로 — 요소 없는 container (자식을 감싼다) · `size` 삭제
 *      (사용자 결정 1 — `size` 를 적은 옛 Skeleton 은 검증을 통과하지 못한다).
 * 72 — Table 의 `heightMode` · `height` prop 삭제 (사용자 결정 2026-11-19) — 높이는 Styles 높이 하나
 *      (S2 는 `styles` 로 받는다). 원본의 기본 400 은 template `visual.height` — 두 prop 을 적은 옛
 *      Table 은 검증을 통과하지 못한다.
 * 73 — Pagination 원본을 쪽 이동 의미로 (2026-11-19 사용자 「3번까지 진행」 — shadcn aria Pagination 비교):
 *      번호 묶음 ToggleButtonGroup (radio) → ActionButtonGroup + ActionButton (보이는 쪽 `aria-current`),
 *      이전 · 다음 = 화살표 + 「Previous」 · 「Next」, 첫 · 끝 쪽 버튼과 생략 Icon. 옛 Pagination 은 번호가
 *      ToggleButton 이라 연결 · 쪽 넘기기를 하지 못한다.
 * 74 — ADR-315 Phase 2: 보기의 정렬 `sort` 가 한 항목에서 목록으로 (여러 열 정렬 — 첫 항목, 그 안에서
 *      다음 항목 …) · 리터럴 항목의 빈 값 위치 `empty`. 한 항목으로 적은 옛 보기는 검증을 통과하지 못한다.
 *      (+ ADR-315 Phase 3: 묶음 보기의 선택 필드 `facet` — 더하기만 하는 필드라 74 문서가 그대로 열린다.
 *      번호는 Phase 4 의 entry 형 변경과 함께 올린다 — ADR-315 R5 「세 번으로 모은다」.)
 * 75 — ADR-315 Phase 4: 노드의 `columnsOf` (열 선택 메뉴가 열을 나열하는 Table — Pagination 의
 *      `pagesOf` 와 같은 연결). 옛 74 문서도 모양은 그대로지만 번호를 올린 계약이라 열리지 않는다.
 * 76 — ADR-315 Phase 5: 보기의 집계 이름 6 종 · `TableFooter` 타입 · Table 원본의 Totals slot
 *      (합계 행). 옛 75 문서는 열리지 않는다.
 * 77 — S2 체크리스트 §9.3 AlertDialog (사용자 결정 2026-11-23 「노드 + 2 필드」): composite 정의의
 *      `bindingMaps` (다른 origin prop 이 고르는 template `{key}` 값) · template 노드와 그 사본 노드의
 *      `presentWith` (그 origin prop 이 비면 자리가 없다).
 * 78 — ADR-317 Phase 4 (사용자 결정 1): Table 의 When 「Cells change」 (`onCellsChange` — 붙여넣기 ·
 *      채우기 · 지우기 한 번) 이 규칙 trigger 의 닫힌 목록 (`library.execution.triggerIds`) 에 더해진다.
 *      옛 77 문서는 열리지 않는다 (변환 없음).
 * 79 — ADR-318 Phase 1 · 3: the Resizable split view (`ResizablePanelGroup` · `ResizablePanel` ·
 *      `ResizableHandle`), its origin and the Panel's collapse Do (`collapse` concept). 옛 78 문서는
 *      열리지 않는다 (변환 없음).
 * 80 — ADR-324 Phase 1: a collection's 「모아서 저장」 (`CollectionEntry.save`) and the two Dos
 *      `saveChanges` · `discardChanges` (the rule vocabulary `library.execution.actionOpCodes`). 옛 79
 *      문서는 열리지 않는다 (변환 없음).
 * 81 — not released: ADR-321's worktree used it while 82 shipped on main (released as 83).
 * 82 — ADR-320 Phase 2: the filter bar (`FilterBar` · its chip `FilterChip`) and the node's
 *      `filtersOf` (the lists it filters). 옛 80 문서는 열리지 않는다 (변환 없음).
 * 83 — ADR-321 Phase 1 · 2: Spectrum `StepList` · `Step` and their origins (`component-steplist` ·
 *      `component-step` — the Step's label · description Texts bound to its `label` · `description`),
 *      the list's 「자유 이동」 switch (`allowsFreeNavigation`) and its two state concepts (When 2 ·
 *      Do 4 — `concepts/stepList.ts`). 옛 82 문서는 열리지 않는다 (변환 없음).
 * 84 — ADR-321 Phase 3 (사용자 결정 2): `Stepper` (StepList + 단계별 `StepPanel`, key `itemId` 로 짝) 과
 *      그 원본 (`component-stepper`). 옛 83 문서는 열리지 않는다 (변환 없음).
 * 85 — ADR-321 Phase 4: Spectrum `Rating` (별 다섯 · 시작 값 · 반쪽 별은 표시 전용 — 사용자 결정 6
 *      「5 고정」). 옛 84 문서는 열리지 않는다 (변환 없음).
 * 86 — ADR-320 Phase 5: 필터 바의 상대 날짜 (조건 값의 닫힌 토큰 `@today` … `@thisYear` — 사용자
 *      결정 7) · 「Saved filters」 부품 (`presets` 가 있을 때 — 결정 6) · Do 「조건 넣기」 의 값
 *      `{ field, op, value }`. 옛 85 문서는 열리지 않는다 (변환 없음).
 * 87 — ADR-322 Phase 1: `Cascader` (Select 의 닫힌 필드 부품 + 중첩 `CascaderItem` 계층) 과 그 원본
 *      (`component-cascader`). 옛 86 문서는 열리지 않는다 (변환 없음).
 * 88 — ADR-326 Phase 1: Cascader 의 열린 내용이 노드다 — `Popover > SearchField + Breadcrumbs (drill) +
 *      「Back」 (drill) + CascaderList > CascaderItem…` (Select 의 `Popover > ListBox` 자리), 원본의
 *      `accepts.mode` · `bindingMaps`, 항목 원본 (`component-cascaderitem` — 이름 Text · chevron Icon,
 *      사용자 결정 2). 옛 87 문서는 열리지 않는다 (변환 없음).
 * 89 — ADR-323 Phase 2: `Timeline` · `TimelineItem` (항목마다 상태 `status` — 사용자 결정 1) 과 그 원본
 *      (`component-timeline` · `component-timelineitem` — 항목의 제목 · 날짜 · 설명 Text 가 `label` ·
 *      `date` · `description` 에 묶인다). 옛 88 문서는 열리지 않는다 (변환 없음).
 * 90 — ADR-323 Phase 3: EventCalendar와 월/목록 본문 및 일정 자료 노드.
 * 91 — ADR-327 Phase 3: Chart 의 표식 선택 · 실행 (`selectionMode` · `disallowEmptySelection` ·
 *      `selectedKeys` · `defaultSelectedKeys` · `defaultHiddenSeries` 칸, When `onSelectionChange` ·
 *      `onAction`, Do 선택 · 해제). 옛 90 문서는 열리지 않는다 (변환 없음).
 * 92 — ADR-327 Phase 4: Chart 의 범례 토글 · 숨김 (`legendToggle` · `hiddenSeries` 칸, When
 *      `onHiddenSeriesChange`, Do 시리즈 숨기기 · 보이기 · 모두 보이기 · 강조 · 강조 지우기). 옛 91 문서는 열리지
 *      않는다 (변환 없음).
 * 93 — ADR-328 Phase 1: Chart 의 표식 레이어 (`layers` — 배열, 항목 = 표식 종류 · 값 필드 · 그 종류의 모양
 *      옵션). 옛 92 문서는 열리지 않는다 (변환 없음).
 * 94 — Chart 격자선 한 칸 (`gridLine` — none · dashed · solid, 사용자 결정 2026-12-03): `showGrid` 스위치를
 *      지웠다. 옛 93 문서는 열리지 않는다 (변환 없음).
 * 95 — Gantt 표의 기본 빈 상태 (`component-gantt__empty-state` — 다른 컬렉션 원본처럼 IllustratedMessage,
 *      사용자 결정 2026-12-03). 옛 94 문서는 열리지 않는다 (변환 없음).
 * 96 — GanttNav 툴바 정리 (사용자 요청 2026-12-04): 메뉴 · 일정 만들기 자리를 지웠고, Today · −·+ ·
 *      Add task · 이전 · 다음 기간이 ActionButton 원본의 instance 다 (이전 · 다음의 Icon 자리
 *      `gantt-nav__prev-icon` · `__next-icon` 은 없다 — 글리프는 `icon` prop). 옛 95 문서는 열리지 않는다
 *      (변환 없음).
 * 97 — ADR-332 GanttNav 작업 추가와 시간축 Table의 작업 편집기가 작성 가능한 원본 부품이다.
 *      옛 96 문서는 변환 없이 거절한다.
 * 98 — ADR-334 Gantt 가 type 이다 (`Gantt` > Toolbar + Table): 원본 하나 · 축 속성은 루트
 *      (`defaultScale` · `defaultDate` …) · 툴바는 RAC slot 으로 잇는다. GanttNav · GanttView 정의와
 *      Column 의 축 속성 14 개는 없다. 옛 97 문서는 변환 없이 거절한다.
 * 99 — Gantt 의 작업 목록 너비 = Table 의 열 크기 조절 (RAC `ColumnResizer` — 사용자 결정 2026-12-05):
 *      Gantt 원본의 데이터 열 (Task · Start · End) 이 Table 의 Column 원본 instance 이고 Task 열이
 *      `allowsResizing` · `minWidth` 를 갖는다. 직접 만든 손잡이와 표 상태 `timeline.treeWidth` 는 없다
 *      — 옛 문서의 Gantt 는 열을 맨 Column 으로 갖고 있어 너비를 조절할 수 없게 된다. 옛 98 문서는
 *      변환 없이 거절한다.
 * 100 — ADR-335 Phase 1 Pagination 이 RAC 모양 컴포넌트다: 원본의 이전 · 다음 버튼이 Pagination 의
 *      `ButtonContext` slot (`previous` · `next`) 으로 press · disabled 를 받는다 (쪽 번호 버튼은 runtime 이
 *      `page-<key>` slot 을 준다 — 문서에 쓰지 않는다). 이전 · 다음 · 「Pages」 · 「Rows per page」 문구가
 *      사이트 언어 (ko) 를 따른다. 옛 99 문서는 변환 없이 거절한다.
 * 101 — ADR-335 Phase 1: Timeline 원본의 기본 빈 상태 (`component-timeline__empty-state` — 다른 컬렉션
 *      원본처럼 IllustratedMessage, 항목이 없으면 목록이 `div`, 사용자 결정 2026-12-07). 옛 100 문서는
 *      변환 없이 거절한다.
 * 102 — 원본의 기본 글자가 사이트 언어를 따른다 (사용자 결정 2026-12-07): 놓은 원본이 소유한 노드가
 *      자기 library 노드 (`NodeEntry.textsOf`) 를 갖고 번역이 있는 글자를 비워 둔다 — 비운 글자는 사이트
 *      언어의 library 글자로 보이고, 사용자가 쓴 글자는 그대로 남는다. 분리한 컴포넌트의 안쪽 Text 처럼
 *      글자가 다른 prop 에서 온 곳은 prop → library 글자 표로 적는다. 옛 101 문서는 변환 없이 거절한다.
 * 103 — ADR-341 Phase 1: 데이터 필드 의미 정의 — `CollectionEntry.titleField` 와 필드의 `options` ·
 *      `numberFormat` · `unit` · `aggregate` · `role` · `visibility` · `filterable` · `titleField`
 *      (닫힌 키 목록 두 곳이 넓어진다). 옛 102 문서는 변환 없이 거절한다.
 * 104 — ADR-345 Phase 2 (2d): 테마 preset 의 `designSystem` (디자인 시스템 한 벌의 id — 부재 = 기본
 *      한 벌, 기본 id 는 쓰지 않는다. 문서 검증은 모양만, 모르는 id 는 명령이 거절하고 읽는 쪽은 기본으로
 *      그린다). 옛 103 문서는 변환 없이 거절한다.
 * 105 — ADR-345 Phase 4: 프로젝트에 저장되는 한 벌 — 항목 종류 `designSystem` (`{kind, id, definition}` —
 *      한 벌의 저장형 JSON, 한 벌 id 는 `definition.id`) 과 `ProjectEntry.designSystemIds?`. 문서 검증은
 *      모양 · 닫힌 키 · id 유일 · 내장 id 예약만 보고 값 검사 (`validateDesignSystem`) 는 명령과 가져오기가
 *      한다. 옛 104 문서는 변환 없이 거절한다.
 * 106 — ActionBar의 작업 버튼은 중간 Frame 없이 ActionButtonGroup 인스턴스의 슬롯을 채운다.
 *      ActionButtonGroup은 버튼 3개, Toolbar는 아이콘 버튼 6개와 구분선으로 구성한다.
 * 107 — Chart와 ColorSwatchPicker의 기본 색은 공통 Accent 프리셋에서 파생한다.
 *      ColorSwatchPicker 원본 항목이 12개에서 10개로 변경된다. 옛 106 문서는 변환 없이 거절한다.
 * 108 — ADR-351: 계층을 표에 한 번 선언한다 (자기 표를 가리키는 참조의 `reference.hierarchy`). 화면의
 *      계층 연결은 그 선언을 가리킨다. 옛 107 문서는 변환 없이 거절한다.
 * 109 — API 정의가 인증 방식을 저장한다 (`EndpointEntry.auth` — 인증 탭이 정한 방식과 vault 이름. 항목
 *      자체는 그대로 `headers` · `queryParams` 에 있다). 닫힌 키 목록이 넓어진다. 옛 108 문서는 변환 없이
 *      거절한다.
 * 110 — ADR-352: Chart 가 표현 · 가리킴 설정을 저장한다 (`edgeFade` · `hoverStyle` · `tooltipPlacement` ·
 *      `gridFade`). 닫힌 key 목록이 넓어진다. 옛 109 문서는 변환 없이 거절한다.
 * 111 — ADR-352: Chart 가 눈금 글자를 한쪽 축에만 두는 설정과 값 눈금 상한을 저장한다 (`tickLabelAxis` ·
 *      `tickDensity`). 닫힌 key 목록이 넓어진다. 옛 110 문서는 변환 없이 거절한다.
 * 112 — ADR-352: funnel `stageLabelPosition` 에 `split` (값 · 전환율 · 이름을 나눠 둔다) 을 더한다. 허용값이
 *      넓어진다. 옛 111 문서는 변환 없이 거절한다.
 * 113 — ADR-352 Phase 2: Chart 가 가리킴 표시의 독립 설정과 상세 툴팁을 저장한다 (`guideLine` · `guideWidth` ·
 *      `hoverPoint` · `axisBadge` · `tooltipFields` · `tooltipCompare` · `tooltipShare` · `tooltipPin` ·
 *      `tooltipMotion` · `centerValue` · `groupEvents` · `hintText`), 범례의 값 · 막대 · 손익 이름 (`legendValues` ·
 *      `legendBar` · `gainLabel` · `lossLabel`), 모양 (`jitter` · `pieSpan` · `valueLabelEnds`), 방사형의 비교 값
 *      (`previousField`) 을 저장한다. 닫힌 key 목록과 허용값 (`hoverStyle` 의 `grow`, radialColumn 의 누적) 이 넓어진다. 옛
 *      112 문서는 변환 없이 거절한다.
 * 114 — ADR-352 Phase 3: Chart 가 구간 연동과 확대 도구를 저장한다 (`syncRange` · `zoomControls` · `rangePresets` · heatmap 의
 *      `cellWidth`), sparkline 이 `syncId` 를 받는다. Table 이 차트와 가리킨 행을 함께 보이는 묶음 이름 (`syncId`) 을 저장한다.
 *      Chart 의 이름 붙인 상태 둘 (`activeValue` — 가리킨 값 · `visibleRange` — 보이는 구간) 이 는다. 옛 113 문서는 변환
 *      없이 거절한다.
 * 115 — ADR-352 Phase 4: Chart 가 주기로 바뀌는 데이터를 보이는 방식 (`liveMode` · `liveCount` · `liveSeconds` · `livePause`) 과
 *      그 모양 (`currentValue` · `trendColor` · `plotPattern` · 게이지 `bandColors` · 주석 구간의 `pattern`), 그리고 저장한 데이터 파일 하나
 *      (`dataAsset` — 새 값 종류 `assetRef`) 를 저장한다. 파일은 표본 행 · 연결과 함께 둘 수 없다. 옛 114 문서는 변환 없이
 *      거절한다.
 * 116 — ADR-352 Phase 5: Chart 가 방문자의 탐색을 켜는 설정 — 계층의 드릴다운 (`drillDown` · `drillDepth` · `branchLegend`),
 *      표로 바꾸는 버튼 (`tableView`), 그림을 내려받는 버튼 (`exportAs` · `exportScale`) — 을 저장한다. 들어간 자리는
 *      저장하지 않는다. 옛 115 문서는 변환 없이 거절한다.
 * 117 — ADR-352 Phase 6: Chart 종류 10 개를 더한다 (누적 분포 · 육각 격자 · 2차원 밀도 · 벡터장 · 트리 · 네트워크 · 단계
 *      구분도 · 버블 지도 · 경로 지도 · 지구본) 와 그 역할 · 설정. 방문자가 옮긴 자리 (지도의 배율 · 지구본의 방향 ·
 *      노드의 자리 · 접은 가지) 는 저장하지 않는다. 옛 116 문서는 변환 없이 거절한다.
 * 118 — ADR-352 Phase 7: Chart 가 한 필드로 나눈 작은 차트 (`facetField` · `facetColumns`), 가운데 합계의 둘째 줄
 *      (`centerNote`), 고리마다의 목표 (radial `goalField`), 레이어의 표시 형식 (`layers[].format`), 주말 음영의 최소 폭
 *      (`annotations[].minDayWidth`) 을 저장한다. 미터의 이름 · 값과 마리메코 칸의 백분율 (`showValueLabels`), 달력의 범위
 *      범례 (`legendLabels`), 작은 차트의 증감 · 부호 색 (`trendColor` · `signColors`), radial 의 가운데 글자 · 모서리
 *      (`centerLabel` · `cornerRadius`), 묶은 히스토그램의 범례 (`showLegend`), 단색 점 (`dotRing`), 음영 없는 예측
 *      (`annotations[].shade`), 깔때기 글자의 가운데 모음 (`stageLabelPosition: "center"`) 이 는다. 옛 117 문서는 변환 없이
 *      거절한다.
 * 119 — ADR-352 Phase 7-B: Chart 가 P1 로 배정한 예제의 모양을 저장한다. 계열 표의 항목이 무늬 · 이어지는 색 · 선 두께를 갖고
 *      (`seriesConfig[].pattern` · `colorToken2` · `colorToken3` · `lineWidth`), 부호 · 단계 · 경로도 항목이 된다. 무늬 어휘가
 *      여덟으로 는다. 범위 띠의 계산과 모양, 새 주석 (`deadline` · `projection`), 레이어의 누적 · 앞뒤, 게이지의 부품, 분포 종류의
 *      방향 · 묶음, 달력의 분기 따위가 는다 (목록은 `ChartProps` 의 「Phase 7-B」 절). 옛 118 문서는 변환 없이 거절한다.
 * 120 — Calendar · RangeCalendar 의 오류 글자가 원본의 부품이다 (`component-calendar__error` · `component-rangecalendar__error`
 *      — S2 `errorMessage`). AvatarGroup 의 `{label}` 글자는 원본이 갖고 (`originKeptChildren.ts`) 놓은 인스턴스는 Avatar 만
 *      소유한다 — 라벨까지 복사해 둔 옛 119 문서는 라벨이 둘이 된다. 옛 119 문서는 변환 없이 거절한다.
 * 121 — ADR-356 Phase 3: API 서버가 문서의 항목이다 (`ProjectEntry.apiServerIds` · `ApiServerEntry` — 이름 · 환경 설정 파일의
 *      key · 주소 · 쿠키 동반). endpoint 는 주소 (`baseUrl`) 대신 서버 (`serverId`) 를 가리킨다. 옛 120 문서는 변환 없이 거절한다.
 * An earlier contract's document is refused, never re-mapped.
 */
export const LIBRARY_CONTRACT_VERSION = 121 as const;

export type EntryKind =
  | "project"
  | "page"
  | "definition"
  | "definitionOverride"
  | "node"
  | "theme"
  | "designSystem"
  | "token"
  | "stateVariable"
  | "interaction"
  | "asset"
  | "view"
  | "collection"
  | "endpoint"
  | "apiServer"
  | "projectVariable";
/** ADR-286 — the data entries keep their data reference ids (`data:collection:` …). */
export type DataEntryKind =
  "collection" | "endpoint" | "apiServer" | "projectVariable";
export type EntryId<K extends EntryKind = EntryKind> = `project:${Exclude<
  K,
  DataEntryKind
>}:${string}`;
export type LibraryDefinitionId = `lib:definition:${string}`;
export type LibraryTemplateId = `lib:template:${string}`;
export type LibraryTokenId = `lib:token:${string}`;
export type DefinitionId = EntryId<"definition"> | LibraryDefinitionId;
export type TemplateId = EntryId<"node"> | LibraryTemplateId;
export type TokenId = EntryId<"token"> | LibraryTokenId;
export type NodeId = EntryId<"node">;
export type DataCollectionId = `data:collection:${string}`;
export type DataFieldId = `data:field:${string}`;
export type DataEndpointId = `data:endpoint:${string}`;
export type DataApiServerId = `data:apiServer:${string}`;
export type ProjectVariableId = `data:variable:${string}`;

export type Scalar = string | number | boolean;
/** A structured variable's JSON default (`object` · `array`) — `""` when none. */
export type StructuredDefault =
  Readonly<Record<string, unknown>> | readonly unknown[];
export interface TokenUse {
  kind: "token";
  tokenId: TokenId;
}
/** A flat collection row: scalar cells. */
export type ItemRow = Readonly<Record<string, Scalar>>;
/**
 * One row of an items-manager prop (static collection items, chart series …): scalar cells; a
 * section row (ADR-099) also holds its own rows one level down (`items`).
 */
export type ItemValue = Readonly<Record<string, Scalar | readonly ItemRow[]>>;
/**
 * Structured prop values (Phase 4b): a string list (`string-array` prop kind) or a list of flat
 * item records (`items-manager` prop kind — RSP dynamic collection items, Chart series).
 */
export type StructuredValue = readonly string[] | readonly ItemValue[];
/**
 * ADR-256 Phase 9 — a Calendar · RangeCalendar `visibleDuration` (RAC `DateDuration`, one unit with
 * a whole count ≥ 1 — `catalogCalendarDurationFits`). Its own value type: never a token, never in a
 * visual field, state variable or condition.
 */
export type CalendarDuration =
  | { readonly days: number }
  | { readonly weeks: number }
  | { readonly months: number };
/**
 * S2 · RAC `formatOptions` (사용자 결정 2026-10-12) — `numberFormat`, an object of its own (never a
 * token, a visual field, a state variable or a condition). Shape: `numberFormatValue.ts`.
 */
export interface NumberFormatValue {
  readonly style?: "decimal" | "percent" | "currency" | "unit";
  readonly currency?: string;
  readonly currencyDisplay?: "symbol" | "narrowSymbol" | "code" | "name";
  readonly currencySign?: "standard" | "accounting";
  readonly unit?: string;
  readonly unitDisplay?: "short" | "long" | "narrow";
  readonly minimumIntegerDigits?: number;
  readonly minimumFractionDigits?: number;
  readonly maximumFractionDigits?: number;
  readonly minimumSignificantDigits?: number;
  readonly maximumSignificantDigits?: number;
  readonly roundingMode?:
    | "ceil"
    | "floor"
    | "expand"
    | "trunc"
    | "halfCeil"
    | "halfFloor"
    | "halfExpand"
    | "halfTrunc"
    | "halfEven";
  readonly roundingPriority?: "auto" | "morePrecision" | "lessPrecision";
  readonly roundingIncrement?: number;
  readonly trailingZeroDisplay?: "auto" | "stripIfInteger";
  readonly useGrouping?: boolean | "always" | "auto" | "min2";
  readonly signDisplay?:
    "auto" | "never" | "always" | "exceptZero" | "negative";
}
/**
 * ADR-284 Phase 6 — a boolean prop that reads a value condition (ios-list's
 * `isDisabled={selectedKeys !== 'all' && selectedKeys.size === 0}`): true while `subject` compares as
 * `op` with `value` — the view condition's closed vocabulary over one value instead of a row. The
 * subject is a variable reference (`!var.<id>[.path]`; `.size` = a selection's count). Resolved where
 * `{{ }}` is (the record's variables — runtime values in Preview · Publish, defaults in the Canvas).
 */
export interface PropWhen {
  kind: "when";
  subject: string;
  op: ViewComparison;
  value?: ViewConditionValue;
}
/**
 * ADR-284 Phase 6 — a prop that is a variable's value (a state prop RAC controls: the photos
 * sidebar's `selectedKeys={[album]}` — a key list prop of a text variable holds its one key). Text
 * props read a variable as a whole `{{ name }}` template instead.
 */
export interface PropVar {
  kind: "var";
  ref: string;
}
/**
 * ADR-299 — one run of a text node's `children`: its characters and the type it sets over the
 * node's own (`marks` — the node visual's keys, same value forms: a literal or a token reference).
 * Shape, normal form and the mark keys: `textRuns.ts`.
 */
export type TextRunMarks = Readonly<
  Partial<
    Record<
      "fontWeight" | "fontStyle" | "textDecoration" | "color" | "fontSize",
      Scalar | TokenUse
    >
  >
>;
export interface TextRun {
  /** Never empty; may hold `{{ }}` templates (a token is never split across runs) and `\n`. */
  readonly text: string;
  /** Absent or non-empty. */
  readonly marks?: TextRunMarks;
}
/**
 * ADR-299 — a text node's `children` with range formatting. A text with no marked run is stored as
 * the plain string (`normalizeRichText`), never as this.
 */
export interface RichText {
  readonly kind: "text";
  readonly runs: readonly TextRun[];
}
export type AuthoredValue =
  | NumberRangeValue
  | import("./labeledValue").LabeledValue
  | import("./labeledValue").LabeledFormat
  | Scalar
  | TokenUse
  | StructuredValue
  | CalendarDuration
  | NumberFormatValue
  | readonly import("./validationRules").CatalogValidationRule[]
  | import("./unavailableDates").CatalogUnavailableDates
  | PropWhen
  | PropVar
  | RichText;
/**
 * `slot` (ADR-256 Decision 4): RAC's named slot of a part — a slot name, or `false` = the explicit
 * `slot={null}` (detach from the parent's context). Absent = unset (RAC's default slot or a plain
 * context). The three are different values in storage and validation.
 */
export type ValueType =
  | "avatarSize"
  | "avatarGroupSize"
  | "labeledValue"
  | "labeledFormat"
  | "string"
  | "number"
  | "boolean"
  | "string[]"
  | "items"
  | "slot"
  // ADR-257 — S2 Column widths (`ColumnSize` · `ColumnStaticSize`: a px number or "Nfr" · "N%").
  | "columnSize"
  | "columnStaticSize"
  // ADR-256 Phase 9 — a Calendar's `visibleDuration` (`CalendarDuration`).
  | "calendarDuration"
  // ADR-258 — a Color control's color string in RAC's `parseColor` syntax (`isRacColorString`).
  | "racColor"
  | "selectionCount"
  | "selectionKeys"
  // ADR-308 — S2 Picker `value`: a key, or a list of keys (`catalogSelectionValueFits`).
  | "selectionValue"
  // ADR-309 — a DateRangePicker's · RangeCalendar's `{start, end}` ISO texts (`catalogDateRangeFits`)
  // and a Calendar's ISO date or ISO dates (`catalogCalendarValueFits`).
  | "dateRange"
  | "calendarValue"
  | "autoFocus"
  | "numberRange"
  // S2 · RAC `formatOptions` — `catalogNumberFormatFits` (사용자 결정 2026-10-12).
  | "numberFormat"
  // S2 `validate` as condition rules — `catalogValidationRulesFit` (S2 체크리스트 부록 D.3 2단계).
  | "validationRules"
  // S2 `isDateUnavailable` as data — `catalogUnavailableDatesFit` (S2 체크리스트 부록 D.3 2단계).
  | "unavailableDates"
  // ADR-320 — a filter bar's start tree · named sets (`filterQuery.ts`).
  | "filterQuery"
  | "filterPresets"
  // ADR-328 — a Chart's mark layers (`catalogChartLayersFit`).
  | "chartLayers"
  // ADR-352 Phase 2 — a Chart's tooltip-only rows (`catalogChartTooltipFieldsFit`).
  | "chartTooltipFields"
  // ADR-352 Phase 4 — a stored project file (`catalogAssetRefFits`).
  | "assetRef";
export type NumberRangeValue = CatalogNumberRange;
/** Resolved prop value: a scalar, a structured value, a calendar duration or a number format. */
export type PropValue =
  | import("./labeledValue").LabeledValue
  | import("./labeledValue").LabeledFormat
  | Scalar
  | StructuredValue
  | CalendarDuration
  | NumberFormatValue
  | NumberRangeValue
  | readonly import("./validationRules").CatalogValidationRule[]
  | import("./unavailableDates").CatalogUnavailableDates
  | PropWhen
  | PropVar
  | RichText;
export type TokenType = "color" | "length" | "number" | "string" | "boolean";
/** Themes 패널의 견본 순서. 차가운 청회색에서 Neutral을 거쳐 따뜻한 갈색으로 이어진다. */
export const NEUTRAL_PRESETS = [
  "slate",
  "mist",
  "gray",
  "zinc",
  "neutral",
  "mauve",
  "olive",
  "stone",
  "taupe",
] as const;
export type NeutralPreset = (typeof NEUTRAL_PRESETS)[number];

export type { AppliedThemePalette } from "../../theme/appliedThemePalette";
export type { ThemeColorModel };
export type ThemePreset = {
  suggestedPalette?: AppliedThemePalette | null;
  /** ADR-344 — 부재 = ADR-302. 생성 · 복제 때만 정해지고 patch 로 바꾸지 않는다. */
  colorModel?: ThemeColorModel;
  /**
   * ADR-345 — 이 테마가 그리는 디자인 시스템 한 벌의 id. 부재 = 기본 한 벌 (`spectrum2` 는 쓰지 않는다).
   * 문서 검증은 모양만 본다 — 모르는 id 는 명령이 거절하고, 읽는 쪽은 기본 한 벌로 그린다.
   */
  designSystem?: string;
  tint: TintPreset;
  neutral: NeutralPreset;
  radius: "none" | "sm" | "md" | "lg" | "xl";
  darkMode: "light" | "dark" | "system";
};
export type VisualField =
  | "color"
  | "backgroundColor"
  | "borderColor"
  | "fill"
  | "opacity"
  | "fontSize"
  | "lineHeight"
  | "fontWeight"
  | "width"
  | "height"
  | "overflow"
  | "radius"
  | "gap"
  | "padding"
  | "borderWidth"
  | "borderStyle"
  | "fillAlpha"
  | "minHeight"
  | "thumbSize"
  | "indentPerLevel"
  | "iconGap"
  | "iconSize"
  // ADR-248 Phase 3 typed extension (사용자 승인 2026-09-29): per-axis padding and min width.
  | "paddingX"
  | "paddingY"
  | "minWidth"
  // Per-side padding (an asymmetric stylesheet padding); a side wins over paddingX/paddingY.
  | "paddingTop"
  | "paddingRight"
  | "paddingBottom"
  | "paddingLeft"
  // ADR-248 Phase 4a: the Style panel's node authoring surface (typography, effects,
  // per-corner radius and per-side border width). CSS values keep their CSS text where the
  // property has no finite typed form (`boxShadow`, `filter`, `transform`, background image).
  | "fontFamily"
  | "fontStyle"
  | "letterSpacing"
  | "textAlign"
  | "textTransform"
  | "textDecoration"
  | "whiteSpace"
  | "wordBreak"
  // ADR-248 Phase 4e-6-31 (사용자 승인 2026-10-01): the Text behavior presets' wrap and
  // truncation keys (`overflow-wrap` is inherited; `text-overflow` is the box's own).
  | "overflowWrap"
  | "textOverflow"
  | "boxShadow"
  | "filter"
  | "transform"
  | "zIndex"
  | "aspectRatio"
  | "backgroundImage"
  | "backgroundSize"
  | "radiusTopLeft"
  | "radiusTopRight"
  | "radiusBottomRight"
  | "radiusBottomLeft"
  | "borderTopWidth"
  | "borderRightWidth"
  | "borderBottomWidth"
  | "borderLeftWidth";
/** Box layout declarations consumed by the Rust layout input and the isolated RAC DOM style. */
export type LayoutField =
  | "contain"
  | "containIntrinsicWidth"
  | "display"
  | "flexDirection"
  | "alignItems"
  | "justifyContent"
  | "flexWrap"
  // ADR-248 Phase 3 typed extension (사용자 판정 2026-09-29 — typed 입력 확장): item and
  // placement declarations authored by templates (origin `style`), as CSS values.
  | "position"
  // With `position: absolute`: CSS `left`/`top` from the containing block (Rust `insetLeft`/
  // `insetTop`) — a stylesheet-placed sub-part (a collection item's icon slot).
  | "insetLeft"
  | "insetTop"
  // ADR-275: a node-authored absolute box takes any of the four (Position section constraints); a
  // sticky box's are its stick thresholds (Phase 6 — unset = auto, that side does not stick).
  | "insetRight"
  | "insetBottom"
  | "flexGrow"
  | "flexShrink"
  | "flexBasis"
  | "alignSelf"
  | "justifySelf"
  | "gridColumnStart"
  | "gridColumnEnd"
  | "gridRowStart"
  | "gridRowEnd"
  | "rowGap"
  | "columnGap"
  | "marginTop"
  | "marginRight"
  | "marginBottom"
  | "marginLeft"
  | "verticalAlign"
  // Container tracks and limits of a rule's Canvas box (`resolveCatalogRuleCanvasBox`).
  | "gridTemplateColumns"
  | "gridTemplateRows"
  // The rows an explicit template does not name (CSS `grid-auto-rows`): a Rows 「Auto」 grid's implicit rows.
  | "gridAutoRows"
  | "gridTemplateAreas"
  | "maxWidth"
  | "maxHeight"
  /** CSS `order` of a flex / grid item (the composition root reorders the engine children). */
  | "order";
export type LayoutValues = Readonly<Partial<Record<LayoutField, string>>>;
/**
 * ADR-298 Phase 3 — the layout fields a node may write as a theme token (`TokenUse` — a length · number
 * token): the inset sides and the gap longhands. The resolver writes the token's px into the record's
 * layout (the engine reads CSS text) and notes the source, so the DOM writes the token's variable.
 */
export type LayoutTokenField =
  | "insetLeft"
  | "insetTop"
  | "insetRight"
  | "insetBottom"
  | "rowGap"
  | "columnGap";
/** A node-authored layout value: CSS text, or a token on a `LayoutTokenField`. */
export type LayoutWriteValue = string | TokenUse;
/** Node-authored box layout writes (CSS text values, validated per field). */
export type LayoutWrites = Readonly<
  Partial<Record<LayoutField, WriteValue<LayoutWriteValue>>>
>;
export type SizingField =
  "width" | "height" | "minWidth" | "minHeight" | "maxWidth" | "maxHeight";
export type StateName =
  | "hover"
  | "pressed"
  | "selected"
  | "selectedHover"
  | "selectedPressed"
  | "disabled"
  | "focusVisible";
/**
 * The one state a state-origin template node shows statically (the Components page's
 * `Button/Hover`, `Checkbox/Unselected`, `Disclosure/Collapsed` …). It is the instance layer's own:
 * an outer instance's display state replaces the one of the template it instantiates.
 */
export type DisplayStateName =
  | "selected"
  | "unselected"
  | "disabled"
  | "hover"
  | "pressed"
  | "focusVisible"
  | "collapsed"
  | "current"
  /**
   * ADR-278: a closed overlay (a trigger's Modal · Popover · Tooltip) shown open — the Components
   * page draws an overlay origin's body beside its trigger. No paint state, no RAC prop.
   */
  | "open";
export const DISPLAY_STATE_NAMES: readonly DisplayStateName[] = [
  "selected",
  "unselected",
  "disabled",
  "hover",
  "pressed",
  "focusVisible",
  "collapsed",
  "current",
  "open",
];
export type BreakpointName = "desktop" | "tablet" | "mobile";
export type PagePlacementField =
  | "position"
  | "left"
  | "top"
  | "gridColumnStart"
  | "gridColumnEnd"
  | "gridRowStart"
  | "gridRowEnd";
export interface PageLayoutDeclaration {
  direction?: "auto" | "vertical" | "horizontal";
  gap?: number;
  columns?: number | "auto";
  /** `columns: "auto"` 의 기준 배율 (%, 10 ~ 100) — breakpoint 공통. 부재 = 40 (ADR-274). */
  autoFitZoom?: number;
  breakpoints?: Partial<
    Record<BreakpointName, { gap?: number; columns?: number | "auto" }>
  >;
}
export interface PagePlacementDeclaration {
  base: Partial<Record<PagePlacementField, string | number>>;
  breakpoints: Partial<
    Record<BreakpointName, Partial<Record<PagePlacementField, string | number>>>
  >;
}
export interface PageGuideDeclaration {
  id: string;
  axis: "x" | "y";
  position: number;
}
export type WriteValue<T> =
  { kind: "set"; value: T } | { kind: "remove" } | { kind: "mask" };
export type PropWrites = Readonly<Record<string, WriteValue<AuthoredValue>>>;
export type VisualWrites = Readonly<
  Partial<Record<VisualField, WriteValue<AuthoredValue>>>
>;
export type SizingWrites = Readonly<
  Partial<Record<SizingField, WriteValue<number | null>>>
>;
export type PropValues = Readonly<Record<string, AuthoredValue>>;
export type VisualValues = Readonly<
  Partial<Record<VisualField, AuthoredValue>>
>;
export type StateRules = Readonly<Partial<Record<StateName, VisualWrites>>>;
/** Scalar equality on resolved props; every key must be an accepted prop of the owner definition. */
export type PropCondition = Readonly<Record<string, Scalar>>;
/**
 * Ordered rule applied after `propVisualRules`: matches when every `when` prop equals the resolved
 * value and, if present, `state` is the resolution state. Later rules win.
 */
/**
 * ADR-295 Phase 3c-3b — the token a `layout` length's px came from (a length ref: S2 `pill` · `edge-to-text`
 * sums of a SearchField's glyph · a field button's start; 후속: a `scaled(n)` maximum): the resolver notes it on
 * the record's layout, so the DOM writes the device formula. The px stays in `layout` (the engine reads it).
 */
export type LayoutTokenUses = Readonly<
  Partial<
    Record<
      | "marginLeft"
      | "marginRight"
      | "marginTop"
      | "marginBottom"
      | "rowGap"
      | "columnGap"
      | "maxWidth"
      | "maxHeight",
      TokenUse
    >
  >
>;
export interface ConditionalRule {
  when: PropCondition;
  state?: StateName;
  visual?: VisualValues;
  layout?: LayoutValues;
  layoutTokens?: LayoutTokenUses;
}
/**
 * Values a parent definition applies to its direct children of `child.definitionId` (and, when
 * given, whose resolved props equal `child.props`). Replaces CSS child-selector delegation.
 */
export interface PartRule {
  /**
   * `via`: the rule targets the matching children of a direct child of `via` (a descendant
   * selector through a sub-part wrapper, e.g. `NumberField > Group > Input`).
   */
  child: {
    definitionId: LibraryDefinitionId;
    props?: PropCondition;
    via?: LibraryDefinitionId;
    /** With `via`: resolved props the intermediate wrapper must have. */
    viaProps?: PropCondition;
  };
  when?: PropCondition;
  state?: StateName;
  visual?: VisualValues;
  layout?: LayoutValues;
  /** The token a `layout` length's px came from (`LayoutTokenUses`). */
  layoutTokens?: LayoutTokenUses;
}

export interface InstanceAddress {
  /** First ID is the authored instance; later IDs are nested template instances. */
  instances: readonly (NodeId | TemplateId)[];
  /** Root-to-target IDs inside the final referenced definition. */
  templatePath: readonly TemplateId[];
}

/** The fields an instance writes at one of its template positions (a `patch`, or a `fillSlot`'s own). */
export interface DescendantPatchFields {
  props?: PropWrites;
  visual?: VisualWrites;
  sizing?: SizingWrites;
  stateRules?: StateRules;
  /** `false` hides the addressed descendant (slot toggle); absent keeps the template value. */
  enabled?: boolean;
  /**
   * ADR-278: the display state shown at the addressed descendant (an instance root layer's
   * `displayState` for one position — the Components page opens an overlay origin's body with
   * `open`). Below the instance's own root layer, above the template node's.
   */
  displayState?: DisplayStateName;
  /** ADR-248 Phase 4b: the node authoring fields a path override can write (§3.4). */
  layout?: LayoutWrites;
  fills?: readonly CatalogFillLayer[];
  fillSizing?: FillSizing;
  responsive?: Partial<Record<ResponsiveBreakpointName, NodeResponsiveLayer>>;
  visibility?: Partial<Record<BreakpointName, boolean>>;
  /**
   * ADR-281 Decision 4: the origin's rules this instance changes at the position — keyed by the
   * template node's rule, `"off"` (it does not run here) or this instance's own rule at the same
   * address (it runs instead). Read by `effectiveInteractions.ts` (the panel and the Preview).
   */
  interactions?: Readonly<
    Record<EntryId<"interaction">, "off" | EntryId<"interaction">>
  >;
}

export type DescendantOverride =
  | ({ kind: "patch"; address: InstanceAddress } & DescendantPatchFields)
  | { kind: "replace"; address: InstanceAddress; replacementId: NodeId }
  /**
   * The instance's own child list at a position (its slot contents — owned since 2026-10-14 when
   * placed). One override per address: the position's own field writes ride along (a Card's
   * Content styled after its items became the instance's).
   */
  | ({
      kind: "fillSlot";
      address: InstanceAddress;
      childIds: readonly NodeId[];
    } & DescendantPatchFields);

/** The field writes an override holds at its position (a `replace` holds none). */
export function descendantPatchOf(
  override: DescendantOverride | undefined,
): (DescendantPatchFields & { address: InstanceAddress }) | undefined {
  return override && override.kind !== "replace" ? override : undefined;
}

export interface DataBindingRef {
  collectionId: DataCollectionId;
  fieldMap: Readonly<Record<string, DataFieldId>>;
  /**
   * `useListData.getItem(key)` — one item of the collection: a literal key or a `{{ }}` template
   * (`{{ params.id }}` · a variable). Absent = every item. A container's descendants read the
   * item's fields (`{name}`); a collection component shows that item only.
   */
  key?: string;
  /**
   * ADR-284 — a shared view the binding reads (named, `ProjectEntry.viewIds`); its root collection
   * is `collectionId`. Absent = the binding's own (built-in) view below, or every row.
   */
  viewId?: EntryId<"view">;
  /** ADR-284 — the binding's built-in view (unnamed) over `collectionId`; never with `viewId`. */
  view?: ViewQuery;
  /**
   * ADR-341 Decision 4 — 「this connection's rows are the field's choices」: a choice field of
   * `collectionId` whose active choices are the rows (`{ value, label, tone, color }`, key = value) —
   * a Select · ComboBox · RadioGroup · ListBox · TagGroup lists them. Never with `key` · `view` · `viewId`.
   */
  options?: DataFieldId;
}

/**
 * ADR-284 — a field path: field ids from the source collection, through reference fields
 * (`[teamId, name]` = `team.name`). Stored by id so a rename keeps it.
 */
export type DataFieldPath = readonly DataFieldId[];
/**
 * ADR-284 Decision 2 — the closed comparison vocabulary. Text ones follow RAC `useFilter`
 * (`Intl.Collator` `usage: "search"`, `sensitivity: "base"`) and `not…` is its `!` (the emoji
 * picker's `!label.startsWith('regional indicator')`); `oneOf` = the value is one of a list
 * (a `Selection`), `containsAny` · `containsAll` read an array field; `between` includes both ends;
 * `before` · `after` · `withinLast` compare dates by day.
 */
export type ViewComparison =
  | "equals"
  | "notEquals"
  | "contains"
  | "startsWith"
  | "endsWith"
  | "notContains"
  | "notStartsWith"
  | "notEndsWith"
  | "oneOf"
  | "containsAny"
  | "containsAll"
  | "gte"
  | "gt"
  | "lte"
  | "lt"
  | "between"
  | "before"
  | "after"
  | "withinLast"
  /** ADR-343 — the date is within the next N units from today (「30 일 안에 도래」). */
  | "withinNext"
  /** ADR-343 — period conditions only (`ViewCondition.period`). */
  | "validAt"
  | "overlaps"
  | "exists"
  | "notExists";
export const VIEW_COMPARISONS: readonly ViewComparison[] = [
  "equals",
  "notEquals",
  "contains",
  "startsWith",
  "endsWith",
  "notContains",
  "notStartsWith",
  "notEndsWith",
  "oneOf",
  "containsAny",
  "containsAll",
  "gte",
  "gt",
  "lte",
  "lt",
  "between",
  "before",
  "after",
  "withinLast",
  "withinNext",
  "validAt",
  "overlaps",
  "exists",
  "notExists",
];
/** A condition's value: a literal, a list (`oneOf` · `between`) or a rule value reference string. */
export type ViewConditionValue = Scalar | readonly Scalar[];
/**
 * ADR-284 — one condition: `filter`'s one term. Any of `fields` matching is a match (plants'
 * `name` OR `scientific` contains the search). `value` may be a rule value reference
 * (`!var.<id>` · `!event.<arg>` — `interactions/valueRef.ts`).
 */
export interface ViewCondition {
  /** Stable within the view (re-editing · the run explanation name the same condition). */
  id: string;
  fields: readonly DataFieldPath[];
  op: ViewComparison;
  value?: ViewConditionValue;
  /**
   * The value that skips the condition (passes every row): `"empty"` (default — no value · `""` ·
   * `[]`) or a literal (a RadioGroup's `"all"`).
   */
  skip?: "empty" | Scalar;
  /** Whether it applies: a boolean or a reference (a Checkbox's `!var.<id>`); false skips it. */
  enabled?: Scalar;
  /** Text comparisons — `Intl.Collator` sensitivity (default `base`, as `useFilter`). */
  sensitivity?: "base" | "accent" | "case" | "variant";
  /** `withinLast` · `withinNext` — the value counts these units back (forward) from today. */
  unit?: "day" | "week" | "month" | "year";
  /**
   * ADR-343 Decision 4 — a period condition: the collection's `periods[].id` (`op` is `validAt` ·
   * `overlaps`, `fields` is empty). One condition over two fields, stored and run like any other:
   * `validAt` — the row's span holds a moment (no value = now, the session clock; a date = that day;
   * a variable · route value · outer row's field is read like any value); `overlaps` — the span meets
   * `[from, to)` (an empty end is open).
   */
  period?: string;
}
/** ADR-284 — conditions joined by `and` · `or`; a group whose items all skip is skipped. */
export interface ViewConditionGroup {
  id: string;
  op: "and" | "or";
  items: readonly (ViewCondition | ViewConditionGroup)[];
}
/**
 * ADR-343 Decision 4 — a collection's period: two of its fields (ids) read as one span. Half-open
 * `[start, end)` — `endIncluded` for data whose end day is the last valid day. `asOfServer` — the
 * period whose `validAt` the server's as-of parameter carries (at most one); `dateOnly` — the two
 * fields hold dates only (the as-of parameter then carries the viewer's local date).
 */
export interface CollectionPeriod {
  id: string;
  start: string;
  end: string;
  endIncluded?: true;
  asOfServer?: true;
  dateOnly?: true;
  label?: string;
}
/**
 * ADR-284 Decision 3 — aggregate names shared with Chart `budgetAggregate` (+ `count`), and
 * `applied`: the number of conditions the source views apply (「적용 조건 수」 — a skipped condition
 * is not counted; the same for every row). ADR-315 사용자 결정 4 — TanStack's other built-ins
 * (`VIEW_EXTENDED_AGGREGATES`): `median` (a number), `unique` (the distinct values, a list),
 * `uniqueCount`, `extent` (`[min, max]`), `first` · `last` (the group's first · last row's cell).
 */
export type ViewAggregateFn =
  | "count"
  | "sum"
  | "mean"
  | "min"
  | "max"
  | "applied"
  | "median"
  | "unique"
  | "uniqueCount"
  | "extent"
  | "first"
  | "last"
  /**
   * ADR-342 §4.3 — the non-empty cells' count (SQL `COUNT(col)`): the companion of a quantity's unit
   * field, never a Column's aggregate (`VIEW_AGGREGATE_FNS` · `VIEW_EXTENDED_AGGREGATES` omit it).
   */
  | "valueCount";
/** Every aggregate name, in the order a picker lists them. */
export const VIEW_AGGREGATE_FNS: readonly ViewAggregateFn[] = [
  "count",
  "sum",
  "mean",
  "median",
  "min",
  "max",
  "extent",
  "unique",
  "uniqueCount",
  "first",
  "last",
  "applied",
];
/**
 * ADR-315 사용자 결정 4 — the aggregates added after ADR-291's body contract: a server runs them
 * only when its endpoint says so (`EndpointQuerySerialization.extendedAggregates`).
 */
export const VIEW_EXTENDED_AGGREGATES: ReadonlySet<ViewAggregateFn> = new Set([
  "median",
  "unique",
  "uniqueCount",
  "extent",
  "first",
  "last",
]);
export interface ViewAggregate {
  fn: ViewAggregateFn;
  /** The field the aggregate reads; absent for `count` · `applied`. */
  field?: DataFieldPath;
  /** The result field's name (unique in the view). */
  as: string;
  /**
   * ADR-342 §4.3 — over a hierarchy: the rows this aggregate reads (`leaves` · `top`; absent = every
   * row, the plain aggregate). `by` is the hierarchy's parent field. Set by a Table's request for
   * its totals row · its groups; never authored.
   */
  tree?: { by: DataFieldPath; scope: "leaves" | "top" };
}
/**
 * ADR-284 Decision 5 — a sort entry: a variable holding a `SortDescriptor` (`{column, direction}` —
 * a Table's `onSortChange` writes it; `column` names a field by id or key), or a literal one.
 * ADR-315 Phase 2 — `empty`: where the field's empty values go, in both directions (absent = last).
 */
export type ViewSort =
  | { variableId: EntryId<"stateVariable"> | ProjectVariableId }
  | {
      field: DataFieldPath;
      direction: "ascending" | "descending";
      empty?: "first" | "last";
    };
/** ADR-284 — what a view computes over its source: conditions → group · aggregate → sort. */
export interface ViewQuery {
  where: ViewConditionGroup;
  groupBy?: readonly DataFieldPath[];
  /**
   * A group with no rows (after the conditions): absent = no row; `"all"` = every value the group
   * field has in the data is a row (a kanban column's count of 0).
   */
  emptyGroups?: "all";
  /**
   * ADR-315 Phase 3 — a grouped view as a filter's candidate values (TanStack faceting): the views
   * it reads skip their conditions on its own group fields — each value's count is the rows that
   * value would give once chosen, whatever is chosen now — and values the comparisons hold equal
   * are one group (`A` · `a` under the default sensitivity; every empty value one group).
   */
  facet?: true;
  /**
   * ADR-320 Decision 9 — run time only (a session's candidate values, never stored: the document's
   * views refuse the key): the one condition (by id, anywhere in the trees before — under an `or`,
   * in a nested group) the candidate values leave out, in place of the conditions on the group
   * fields. Null means the scope already removed the condition before merging the authored view.
   */
  facetSkip?: string | null;
  aggregates?: readonly ViewAggregate[];
  /**
   * ADR-315 Phase 2 — the sort entries in order: the first, then the next among its equal rows
   * (before contract 74: one entry, not a list).
   */
  sort?: readonly ViewSort[];
}
/**
 * ADR-284 Decision 1 — a shared (named) view. Its source is a collection or another shared view (a
 * derived view — the result count of a list's view). A binding's built-in view is promoted to one
 * when a derived view needs it as its source.
 */
export interface ViewEntry extends ViewQuery {
  kind: "view";
  id: EntryId<"view">;
  name: string;
  source: { collectionId: DataCollectionId } | { viewId: EntryId<"view"> };
}

export interface ProjectEntry {
  kind: "project";
  id: EntryId<"project">;
  name: string;
  pageIds: readonly EntryId<"page">[];
  /**
   * ADR-282 Phase 3 — the Components tab's pages (the Library's · Local's): pages the project
   * owns outside `pageIds`, so routes, the Pages list, Preview and publish do not see them. Made
   * the first time the tab opens one.
   */
  componentPageIds?: readonly EntryId<"page">[];
  definitionIds: readonly EntryId<"definition">[];
  overrideIds: readonly EntryId<"definitionOverride">[];
  themeIds: readonly EntryId<"theme">[];
  /** ADR-345 Phase 4 — the project-stored design system sets (absent = none). */
  designSystemIds?: readonly EntryId<"designSystem">[];
  tokenIds: readonly EntryId<"token">[];
  stateVariableIds: readonly EntryId<"stateVariable">[];
  interactionIds: readonly EntryId<"interaction">[];
  assetIds: readonly EntryId<"asset">[];
  /** ADR-284 — the shared data views (absent = none). */
  viewIds?: readonly EntryId<"view">[];
  /** ADR-286 — the data definitions (absent = none). */
  collectionIds?: readonly DataCollectionId[];
  endpointIds?: readonly DataEndpointId[];
  /** ADR-356 — the API servers the endpoints name (absent = none). */
  apiServerIds?: readonly DataApiServerId[];
  projectVariableIds?: readonly ProjectVariableId[];
  /** ADR-286 Decision 5 — the site settings (absent = defaults). */
  site?: CatalogSiteSettings;
  activeThemeId?: EntryId<"theme">;
  pageLayout?: PageLayoutDeclaration;
  /**
   * Where the app's toasts show (S2 1.8.0 `ToastContainer` `placement` — one region per app). Absent
   * = `bottom`, S2's own default (user 2026-11-12; was `bottom end`).
   */
  toastPlacement?: CatalogToastPlacement;
  /**
   * The app's toast shape (user 2026-11-01 — RAC `Toast.tsx` `MyToastRegion`: one shape per app,
   * a `toast` Do passes data): a project component whose root is a Toast; absent = the Library's
   * Toast origin. The region renders every toast as it, the Do's title in its text, its action
   * label on its Button.
   */
  toastShapeId?: EntryId<"definition">;
}
/** ADR-235 content address of an uploaded asset (`asset:sha256-<hex>` — the asset GC reads it). */
export type CatalogAssetUrl = `asset:sha256-${string}`;
/**
 * ADR-286 Decision 5 — who may open the published site. No secret lives in the document (a
 * password's hash, a client secret, a certificate's key): the publish host keeps them.
 */
export type CatalogSiteAccess =
  | { kind: "none" }
  | { kind: "password"; hint?: string }
  | {
      kind: "sso";
      protocol: "saml" | "oidc";
      issuer: string;
      metadataUrl?: string;
      clientId?: string;
      protectedPageIds: readonly EntryId<"page">[] | "all";
    };
/** ADR-286 Decision 5 — one redirect (the list's order is its priority; `*` matches any rest). */
export interface CatalogSiteRedirect {
  from: string;
  to: string;
  permanent: boolean;
}
/** ADR-286 Decision 5 — the site settings (Framer Site Settings). Every field optional. */
export interface CatalogSiteSettings {
  title?: string;
  description?: string;
  /** BCP 47 (`<html lang>`). */
  lang?: string;
  favicon?: { light?: CatalogAssetUrl; dark?: CatalogAssetUrl };
  /** The installed app's icon (home screen · desktop shortcut — `apple-touch-icon` · manifest). */
  appIcon?: CatalogAssetUrl;
  /** The installed app's name (absent = the site title). */
  appName?: string;
  /** `#rrggbb` — the browser bar · installed app window (`theme-color` · manifest). */
  themeColor?: string;
  socialImage?: CatalogAssetUrl;
  search?: { index: boolean; sitemap: boolean; robots: "allow" | "none" };
  redirects?: readonly CatalogSiteRedirect[];
  access?: CatalogSiteAccess;
}
/** ADR-286 Decision 6 — a page's own settings over the site's (absent = the site's). */
export interface CatalogPageMeta {
  title?: string;
  description?: string;
  socialImage?: CatalogAssetUrl;
  hidden?: { search?: boolean; sitemap?: boolean };
}
/** S2 1.8.1 `SpectrumToastValue.variant` — the `ToastQueue` method. */
export type CatalogToastVariant = "neutral" | "info" | "positive" | "negative";
export const CATALOG_TOAST_VARIANTS: readonly CatalogToastVariant[] = [
  "neutral",
  "info",
  "positive",
  "negative",
];
/** S2 1.8.1 `addToast` — a set timeout is at least 5s (Spectrum toast guideline). */
export const CATALOG_TOAST_MIN_TIMEOUT = 5000;
/** S2 1.8.0 `ToastPlacement`. */
export type CatalogToastPlacement = "top" | "top end" | "bottom" | "bottom end";
export const CATALOG_TOAST_PLACEMENTS: readonly CatalogToastPlacement[] = [
  "top",
  "top end",
  "bottom",
  "bottom end",
];
/** Breakpoints below desktop: desktop is the node's base layer (desktop-first cascade). */
export type ResponsiveBreakpointName = Exclude<BreakpointName, "desktop">;
/**
 * A tablet or mobile override layer. Resolution for mobile applies tablet then mobile over the
 * base (the old `getResponsiveValueWithCascade` order).
 */
export interface NodeResponsiveLayer {
  visual?: VisualWrites;
  layout?: LayoutWrites;
  sizing?: SizingWrites;
  fillSizing?: FillSizing;
}
/** ADR-224 fill intent per axis: a weight, or `null` to release an inherited fill. */
export type FillSizing = Readonly<
  Partial<Record<"width" | "height", { factor: number } | null>>
>;
export type FillBlendMode =
  | "normal"
  | "multiply"
  | "screen"
  | "overlay"
  | "darken"
  | "lighten"
  | "color-dodge"
  | "color-burn"
  | "hard-light"
  | "soft-light"
  | "difference"
  | "exclusion";
/**
 * A fill color: `#RRGGBBAA`, or a theme color token (ADR-298 Phase 3 — the resolver writes the token's
 * value in the record's color mode, so a resolved record's fills hold `#RRGGBBAA` only).
 */
export type CatalogFillColor = string | TokenUse;
export interface CatalogGradientStop<C = CatalogFillColor> {
  color: C;
  /** 0–1. */
  position: number;
}
interface FillLayerBase {
  id: string;
  enabled: boolean;
  /** 0–1. */
  opacity: number;
  blendMode: FillBlendMode;
}
/**
 * A node paint layer (the Fill panel's item), bottom to top. `C` = the color form: the document's
 * (`CatalogFillColor`) or a resolved record's (`string` — `CatalogResolvedFillLayer`).
 */
export type CatalogFillLayer<C = CatalogFillColor> =
  | (FillLayerBase & { kind: "color"; color: C })
  | (FillLayerBase & {
      kind: "linear-gradient";
      stops: readonly CatalogGradientStop<C>[];
      rotation: number;
    })
  | (FillLayerBase & {
      kind: "radial-gradient";
      stops: readonly CatalogGradientStop<C>[];
      center: { x: number; y: number };
      radius: { width: number; height: number };
    })
  | (FillLayerBase & {
      kind: "angular-gradient";
      stops: readonly CatalogGradientStop<C>[];
      center: { x: number; y: number };
      rotation: number;
    })
  | (FillLayerBase & {
      kind: "image";
      url: string;
      mode: "stretch" | "fill" | "fit";
    })
  | (FillLayerBase & {
      kind: "mesh-gradient";
      rows: number;
      columns: number;
      points: readonly {
        position: readonly [number, number];
        color: string;
        leftHandle?: readonly [number, number];
        rightHandle?: readonly [number, number];
        topHandle?: readonly [number, number];
        bottomHandle?: readonly [number, number];
      }[];
    });
/** A resolved record's fill layer: every color is `#RRGGBBAA` (the resolver read the tokens). */
export type CatalogResolvedFillLayer = CatalogFillLayer<string>;
/** ADR-021 per-node tint/dark mode override. */
export interface NodeThemeOverride {
  mode?: "light" | "dark";
  tint?: ThemePreset["tint"];
}
/**
 * ADR-339 — the item a detail page (`route` with a `:name`) shows. Every value is optional: an empty
 * one is read from the page's single-item bindings (`document/pageRecord.ts`).
 */
export interface CatalogPageRecord {
  collectionId?: DataCollectionId;
  /** The field that names an item (the crumb · the tab title). */
  titleFieldId?: DataFieldId;
  /** The route param that finds the row. */
  param?: string;
  /** The field that param is looked up in. */
  keyFieldId?: DataFieldId;
}
export interface PageEntry {
  kind: "page";
  id: EntryId<"page">;
  route: string;
  name: string;
  children: readonly NodeId[];
  placement?: PagePlacementDeclaration;
  guideEntries?: Partial<
    Record<BreakpointName, readonly PageGuideDeclaration[]>
  >;
  /** Nested route: the parent page (route hierarchy only; pages stay separate frames). */
  parentId?: EntryId<"page">;
  /** ADR-286 Decision 6 — the page's own title · description · social image · search. */
  meta?: CatalogPageMeta;
  /** ADR-339 — the item this detail page shows. */
  record?: CatalogPageRecord;
  /**
   * The Library page (ADR-282 Phase 3): the built-in origins it has given a card — a card the user
   * deleted stays deleted (user 2026-10-31); an origin not listed (one that joined the palette
   * after the page was stored) gets its card on the next open.
   */
  originIds?: readonly LibraryDefinitionId[];
}
export interface DefinitionEntry {
  kind: "definition";
  id: EntryId<"definition">;
  name: string;
  mode: "primitive" | "composite" | "native";
  accepts: Readonly<Record<string, ValueType>>;
  defaults: PropValues;
  visual: VisualValues;
  stateRules: StateRules;
  bindingId?: string;
  /** The template the definition owns (ADR-279: a component's origin, drawn on the Local page). */
  templateRootId?: NodeId;
  /**
   * `layout`: a reusable page layout — a page applies it by making its body an instance of this
   * definition and filling the template's slots. Absent = a component definition.
   */
  usage?: "component" | "layout";
  /**
   * ADR-261 Decision 4 — the component's properties (Figma component properties): values an
   * instance writes under `key` on its root, projected onto the origin nodes they drive. The
   * default is the target's own value (nothing stored). User components only.
   */
  properties?: readonly ComponentProperty[];
}
/**
 * ADR-261 Decision 4 — the kinds of a user component's property (Phase 4: text · boolean; Phase 5:
 * instance — Figma's instance swap). ADR-294: `event` (the component's output — React's
 * `onSelect` prop: the origin's rules `emit` it, an instance's `property:<key>` rule receives
 * it) · `variable` (an input the instance passes — a literal or a variable reference — that the
 * origin reads as its template root's input variable). Neither drives target nodes.
 */
export type ComponentPropertyKind =
  "text" | "boolean" | "instance" | "event" | "variable";
export const COMPONENT_PROPERTY_KINDS: readonly ComponentPropertyKind[] = [
  "text",
  "boolean",
  "instance",
  "event",
  "variable",
];
/** ADR-294 — the trigger an instance's rule receives an event property on (`property:<key>`). */
export const COMPONENT_EVENT_TRIGGER_PREFIX = "property:";
/**
 * One origin node a property drives: a text property writes its `prop`, a boolean its `enabled`,
 * an instance property swaps the nested instance (the instance's `replace` override there).
 */
export interface ComponentPropertyTarget {
  id: NodeId;
  /** The text prop (text kind only — a string prop the target accepts). */
  prop?: string;
}
export interface ComponentProperty {
  /** Stable prop key an instance writes on its root (generated; the name can change). */
  key: string;
  name: string;
  kind: ComponentPropertyKind;
  /** Nodes of the component's origin subtree it drives (one property may drive several). */
  targets: readonly ComponentPropertyTarget[];
  /**
   * Instance kind: the components offered first when an instance picks its value (Figma's
   * preferred values — a suggestion, not a limit).
   */
  preferred?: readonly DefinitionId[];
  /**
   * ADR-294 — an `event`'s value type (the code view's argument; absent = no value). A
   * `variable`'s type is its variable's.
   */
  valueType?: ValueType | "object" | "array" | "date";
  /** ADR-294 — a `variable`'s input variable (owned by the template root, `input.propertyKey`). */
  variableId?: EntryId<"stateVariable">;
}
export interface DefinitionOverrideEntry {
  kind: "definitionOverride";
  id: EntryId<"definitionOverride">;
  targetId: LibraryDefinitionId;
  defaults: PropWrites;
  visual: VisualWrites;
  stateRules: StateRules;
  /**
   * ADR-282: the unlocked origin's template — a copy of the library template the override owns
   * (absent = locked, the library template). Every instance of the origin projects it.
   */
  templateRootId?: NodeId;
  /** ADR-282: library template node → its copy (with `templateRootId`, never alone). */
  templateMap?: Readonly<Record<LibraryTemplateId, NodeId>>;
}
/** ADR-256 Decision 7 — the value conditions a node's presence may have (`presentWhen`). */
export type CatalogPresentWhen = "nonEmptyText";
export const CATALOG_PRESENT_WHEN: readonly CatalogPresentWhen[] = [
  "nonEmptyText",
];

/**
 * ADR-256 Decision 7 — the state keys a node's `showWhen` may test: boolean render props of the RAC
 * parts (G0 ④-1 — the installed RAC's `useRenderProps` values).
 */
export const CATALOG_STATE_KEYS = [
  "isSelected",
  "isIndeterminate",
  "isExpanded",
  "isInvalid",
  "isDisabled",
  "isReadOnly",
  "isRequired",
  "isPressed",
  "isHovered",
  "isFocusVisible",
  "isOpen",
  "isCurrent",
  "hasSubmenu",
  "allowsRemoving",
  "allowsSorting",
  // ADR-256 Phase 9 — a calendar month block's place (composition keys, `catalogStateKeysOf`).
  "isFirstMonth",
  "isLastMonth",
  // S2 체크리스트 §9.3 — a MenuItem its UnavailableMenuItemTrigger marks unavailable (S2
  //   `UnavailableContext` — the info glyph in the chevron's place).
  "isUnavailable",
] as const;
export type CatalogStateKey = (typeof CATALOG_STATE_KEYS)[number];
/**
 * The part whose state a condition reads (breakdown §1-1): `{ type }` = the nearest ancestor of
 * that type that gives the key; `{ ancestor }` = one particular ancestor by its stored address — an
 * authored node (`nodeId`), a node inside an instance (`address`), or, inside an origin's template,
 * a position of that origin (`local`, prefixed with the current instance when used).
 */
export type CatalogStateOwnerRef =
  { type: string } | { ancestor: CatalogNodeRef };
/**
 * A stored reference to one drawn place of the document (ADR-283 Decision 1 — shared by a state
 * owner reference and a capability's target): an authored node (`nodeId`), a position inside an
 * instance (`address`), or, inside an origin's template, a position of that origin relative to the
 * instance it is drawn in (`local`).
 */
export type CatalogNodeRef =
  | { nodeId: NodeId }
  | { address: InstanceAddress }
  | {
      local: {
        instances: readonly TemplateId[];
        templatePath: readonly TemplateId[];
      };
    };
/**
 * A capability's target (ADR-283 Decision 1): a place, or `unset` — the place was removed by a
 * swap · detach · dissolve and the rule stays to be pointed again (no reference, nothing runs).
 */
export type CatalogCapabilityTarget = CatalogNodeRef | { unset: true };
/** One condition: a key, its negation, or either with its own state owner. */
export type CatalogShowCondition =
  | CatalogStateKey
  | { not: CatalogStateKey }
  | { key: CatalogStateKey; from: CatalogStateOwnerRef }
  | { not: CatalogStateKey; from: CatalogStateOwnerRef };
/**
 * ADR-256 Decision 7 — the states in which a node is there: every condition holds (`all`, 1 – 3).
 * A condition's own `from` comes before the whole `from`; with neither, the owner is the nearest
 * ancestor that gives the key. False: the node is not in the DOM and takes no place.
 */
export interface CatalogShowWhen {
  all: readonly CatalogShowCondition[];
  from?: CatalogStateOwnerRef;
}

export interface NodeEntry {
  /** 고정 원본 부품이 슬롯의 소유 노드가 되어도 동작과 편집 제약을 유지한다. */
  fixedPartOf?: LibraryTemplateId;
  /**
   * The library texts the node shows where it leaves a prop unwritten (사용자 결정 2026-12-07) — in
   * the site's language (`catalogCopyProps`); a written text is the user's and stays. A template id:
   * an owned copy of that origin position, its translated props (`localizedProps`) by their own
   * names. A map (prop → library text): a text that came to the prop from elsewhere — a detached
   * component's inner Text whose `{label}` showed the Button's untouched label.
   */
  textsOf?: LibraryTemplateId | CatalogTextLinks;
  kind: "node";
  id: NodeId;
  /** Display label only; IDs remain the stable reference address. */
  name?: string;
  definitionId: DefinitionId;
  children: readonly NodeId[];
  props: PropWrites;
  visual: VisualWrites;
  sizing: SizingWrites;
  stateRules?: StateRules;
  descendantOverrides: readonly DescendantOverride[];
  binding?: DataBindingRef;
  /**
   * ADR-310 — this collection item repeats once per data row (the reference's `<Collection>` part):
   * the rows are its own `binding`'s, else the nearest bound owner's. Items without it are static and
   * stay where they stand, before · after the repeated ones. Only item types of a repeating
   * collection (`CATALOG_ROW_ITEM_TYPES`) carry it.
   */
  repeat?: true;
  /**
   * ADR-310 Decision 10 — how a bound list shows its rows: 「더 보기」 (`more` — the default, a window
   * that grows by `size`), pages (`pages` — `size` rows a page, a Pagination steps them) or a
   * virtual scroll (`virtual`). Absent = `{ mode: "more", size: 100 }`.
   */
  rowDisplay?: CatalogRowDisplay;
  /**
   * ADR-310 사용자 결정 6 — the list a Pagination pages (its number button repeats per page, the
   * current one selected). Dangling = not connected.
   */
  pagesOf?: NodeId;
  /**
   * ADR-315 Phase 4 — the Table a column chooser lists (a MenuTrigger instance — the Table's
   * 「Column visibility menu」 switch places it): its Menu's first item repeats per data column, its
   * selection is the columns shown (the Preview's Table state). Dangling = not connected.
   */
  columnsOf?: NodeId;
  /**
   * ADR-320 — the lists a filter bar filters (its scope — Decision 1): one condition tree over them
   * all, their rows `and`-joined with each list's own view. A list is in one bar's scope at most and
   * the lists read one collection (graph `FILTER_TARGET_*`). A dangling id is not connected.
   */
  filtersOf?: readonly NodeId[];
  /**
   * A slot an instance fills. ADR-261 Decision 3 — `suggested`: components offered first when an
   * instance fills it (pen.dev 「suggested slot components」 — a hint, not a restriction).
   */
  slot?: {
    name: string;
    required: boolean;
    suggested?: readonly DefinitionId[];
  };
  /** Named content regions declared by an authored container. */
  regions?: readonly { name: string; required: boolean }[];
  placeholder?: boolean;
  /** `false` hides the node and its subtree from every consumer (canonical `enabled`, G0 map). */
  enabled?: boolean;
  /**
   * ADR-256 Decision 7 — a value condition on an optional text part (Label · Description · a
   * description `Text`): `nonEmptyText` = the node is there only while its final text (every
   * binding substituted, `String(value ?? "")`) is not empty, or it holds child nodes. Absent = the
   * node is always there (a binding never removes a node by itself).
   */
  presentWhen?: CatalogPresentWhen;
  /**
   * S2 체크리스트 §9.3 (contract 77) — the position is there only while the origin prop it names
   * is given (not empty): S2 AlertDialog's cancel · secondary buttons (`{cancelLabel && <Button>}`).
   * The resolver drops it where its template's bindings have no such value.
   */
  presentWith?: string;
  /** ADR-256 Decision 7 — the states in which the node is there (`CatalogShowWhen`). */
  showWhen?: CatalogShowWhen;
  /**
   * ADR-282: the display state a node of an unlocked origin's copy keeps from the library template
   * node it copies (a state origin's root — `LibraryTemplateNode.displayState`).
   */
  displayState?: DisplayStateName;
  /**
   * ADR-282 Phase 3 — a Components page ◆ cell: the origin it draws first (a library origin's
   * sample, or the template root its definition · override owns). A reference the Builder reads
   * (`CatalogGraph.setViewChildren`), not a child — the cell owns only its stored children. An
   * origin that is gone draws nothing.
   */
  originOf?: DefinitionId;
  /** Authored box layout over the definition and rule layout (ADR-248 Phase 4a). */
  layout?: LayoutWrites;
  /** Paint layers; absent = the definition's fill. */
  fills?: readonly CatalogFillLayer[];
  fillSizing?: FillSizing;
  responsive?: Partial<Record<ResponsiveBreakpointName, NodeResponsiveLayer>>;
  /** Per-breakpoint display (cascades like the responsive layers); `false` hides the subtree. */
  visibility?: Partial<Record<BreakpointName, boolean>>;
  themeOverride?: NodeThemeOverride;
  /**
   * Typed allowlist of authored node metadata (G0 destination "node.metadata"). `htmlId` is the
   * user's DOM `id` (old `customId`) — separate from `props.id`, which is a collection item key.
   */
  metadata?: NodeMetadata;
}
/** A library text a prop shows: the template node and the prop of it (`NodeEntry.textsOf`). */
export interface CatalogTextLink {
  template: LibraryTemplateId;
  key: string;
  /**
   * The value written beside the link is one the detached item gave through a prop no data row fills
   * (an ActionButton's `icon`): every row shows it — not a sample the rows replace.
   */
  fixed?: true;
}
export type CatalogTextLinks = Readonly<Record<string, CatalogTextLink>>;
export interface NodeMetadata {
  htmlId?: string;
  /** The author's DOM class names, after the element's own classes (every element — old `className`). */
  className?: string;
  /** The author's accessible name (`aria-label`, every element — old `aria-label` prop). */
  ariaLabel?: string;
}
export interface ThemeEntry {
  kind: "theme";
  id: EntryId<"theme">;
  name: string;
  tokenIds: readonly EntryId<"token">[];
  preset: ThemePreset;
}
/**
 * ADR-345 Phase 4 — a project-stored design system set. `definition` is the stored form
 * (`DesignSystemDefinition`); the set's id is `definition.id` (unique in the project, never a
 * built-in id) and is what a theme preset's `designSystem` names — it is not the entry id.
 */
export interface DesignSystemEntry {
  kind: "designSystem";
  id: EntryId<"designSystem">;
  definition: DesignSystemDefinition;
}
export interface TokenEntry {
  kind: "token";
  id: EntryId<"token">;
  name: string;
  tokenType: TokenType;
  value: Scalar;
  source: "spec-token" | "user-defined";
}
export interface StateVariableEntry {
  kind: "stateVariable";
  id: EntryId<"stateVariable">;
  ownerId: EntryId<"page"> | NodeId;
  name: string;
  /**
   * `object` · `array` hold structured values a rule writes (a selected row — the Value field's
   * `!item.keys`); their default is `""` (nothing yet — read as `null`) or a JSON value of the
   * type (사용자 결정 2026-10-29 — the State section edits it like the project's). `date` holds
   * an ISO date text (`state/dateValue.ts` — a day · a day and time · a time · a zoned instant),
   * `""` = none.
   */
  valueType: ValueType | "object" | "array" | "date";
  /**
   * A `source` variable's array kind (selected · expanded keys) holds the keys; an `object` ·
   * `array` variable's JSON default is a plain object · an array (or `""`).
   */
  defaultValue: Scalar | readonly string[] | StructuredDefault;
  /**
   * A named RAC state (the old implicit state): the variable follows this node's RAC state prop at
   * run time (Preview · publish observe the RAC event — never a controlled prop, D1) and is read
   * only. Its owner is the node's page (`{{ name }}` reads it anywhere on the page); its default
   * is the component's value when it was named.
   */
  source?: { nodeId: NodeId; prop: string };
  /**
   * ADR-294 — the input variable of a component's `variable` property (owned by the template root):
   * its value is the instance's (a literal, or the variable it references) — derived, read only
   * (a rule's Set state refuses it — `INPUT_VARIABLE_READ_ONLY`); the default shows where no
   * instance passes one (the origin itself).
   */
  input?: { propertyKey: string };
}
export interface InteractionEntry {
  kind: "interaction";
  id: EntryId<"interaction">;
  ownerId: NodeId;
  address?: InstanceAddress;
  trigger: string;
  /**
   * ADR-284 Decision 8 — the Do list, run in order (one action = a list of one); a failure stops
   * the rest. No condition · branch (ADR-158).
   */
  actions: readonly InteractionAction[];
}
/** One Do of a rule (ADR-284 — a rule holds a list of them). */
export type InteractionAction =
  | {
      opcode: "invokeCollectionAction";
      collectionId: DataCollectionId;
      actionId: string;
      value?: Scalar;
    }
  | {
      opcode: "setState";
      variableId: EntryId<"stateVariable"> | ProjectVariableId;
      op: "set" | "toggle" | "increment" | "reset";
      value?: Scalar;
    }
  | { opcode: "navigate"; pageId: EntryId<"page"> }
  | {
      opcode: "callEndpoint";
      endpointId: DataEndpointId;
      /** ADR-281 Decision 5 — the request body: a literal or `"!event.formData"`. */
      body?: Scalar;
    }
  | {
      opcode: "append";
      collectionId: DataCollectionId;
      /** The value appended: `"!event.formData"` (a Form's fields) — resolved when the rule runs. */
      value?: Scalar;
      /** `useTreeData.append(parentKey, …)` — the parent item's key; absent = the top level. */
      parentKey?: Scalar;
    }
  | {
      /** `useListData.update(key, newValue)` — the item's fields take the value's. */
      opcode: "update";
      collectionId: DataCollectionId;
      /**
       * The item's key (`"!event.key"` · a literal); absent = the value's `id`. Keys
       * (`"!event.keys"`) update each item (the reference's `for (let id of ids) list.update(…)`).
       */
      key?: Scalar;
      value?: Scalar;
      /**
       * ADR-284 Phase 5 — the one field the value writes (`{...list.getItem(id), [field]: value}`
       * — the kanban's status); absent = the value is a record whose fields the item takes.
       */
      field?: DataFieldId;
    }
  | {
      /** `useAsyncList.reload()` — the collection's endpoint runs again (its items replace). */
      opcode: "reload";
      collectionId: DataCollectionId;
    }
  | {
      /** `useListData.insert(index, …items)` — the value at `index` (a number). */
      opcode: "insert";
      collectionId: DataCollectionId;
      index?: Scalar;
      value?: Scalar;
      /** `useTreeData.insert(parentKey, index, …)` — the parent item's key; absent = the top. */
      parentKey?: Scalar;
    }
  | {
      /** `useListData.insertBefore(key, …)` · `insertAfter(key, …)` — next to the item `key`. */
      opcode: "insertBefore" | "insertAfter";
      collectionId: DataCollectionId;
      key?: Scalar;
      value?: Scalar;
    }
  | {
      /** `useListData.prepend(…items)`. */
      opcode: "prepend";
      collectionId: DataCollectionId;
      value?: Scalar;
      /** `useTreeData.prepend(parentKey, …)` — the parent item's key; absent = the top level. */
      parentKey?: Scalar;
    }
  | {
      /** `useListData.move(key, toIndex)`. */
      opcode: "move";
      collectionId: DataCollectionId;
      key?: Scalar;
      toIndex?: Scalar;
      /** `useTreeData.move(key, toParentKey, index)` — the new parent's key; absent = the top. */
      toParentKey?: Scalar;
    }
  | {
      /** `useListData.moveBefore(key, keys)` · `moveAfter(key, keys)` — `keys` next to `key`. */
      opcode: "moveBefore" | "moveAfter";
      collectionId: DataCollectionId;
      key?: Scalar;
      keys?: Scalar;
      /**
       * ADR-284 Phase 5 — the side a drop chose (`"!event.target.dropPosition"`): `before` runs
       * `moveBefore`, `after` `moveAfter` (the reference's `if (e.target.dropPosition === …)`);
       * absent = the opcode's side.
       */
      dropPosition?: Scalar;
    }
  | {
      /** `useListData.removeSelectedItems()` — the selection of the components showing it. */
      opcode: "removeSelectedItems";
      collectionId: DataCollectionId;
    }
  | {
      /**
       * ADR-324 — send a 「모아서 저장」 collection's unsaved changes as its `save` declares (a
       * collection without `save` is refused by validation).
       */
      opcode: "saveChanges";
      collectionId: DataCollectionId;
      /**
       * ADR-324 사용자 결정 4 · Decision 5 — the rows' choice, on the rows selected in the
       * components showing the collection (none selected = every such row): `conflicts` 「내 값으로
       * 다시 저장」 (a conflicted row takes the server's row as its base, my values go again),
       * `link` 「이 행에 적용」 (one unlinked row and one server row selected — the edits after its
       * create go to that row), `pending` 「다시 저장」 (round 3 — the rows waiting for their
       * result — a lost answer, a 202 — are closed as not applied and sent again; the server may
       * have applied the first). Absent = a save of the changes.
       */
      scope?: "conflicts" | "link" | "pending";
    }
  | {
      /** ADR-324 · ADR-325 `discardChanges` — drop the unsaved changes not being sent. */
      opcode: "discardChanges";
      collectionId: DataCollectionId;
      /** The rows' keys (`"!event.keys"` · a literal); absent = every change. */
      keys?: Scalar;
      /**
       * `conflicts` — 「서버 값 받기」: the conflicted rows (selected, else all) drop their change.
       * `pending` — 「대기 취소」: the rows waiting for their result stop waiting and drop theirs.
       */
      scope?: "conflicts" | "pending";
    }
  | {
      /** `useAsyncList.loadMore()` — the next page (the cursor the last load gave). */
      opcode: "loadMore";
      collectionId: DataCollectionId;
    }
  | {
      /** `useAsyncList.setFilterText(text)` — loads again with the text (`load({filterText})`). */
      opcode: "setFilterText";
      collectionId: DataCollectionId;
      value?: Scalar;
    }
  | {
      /** `useListData.remove(...keys)`. */
      opcode: "remove";
      collectionId: DataCollectionId;
      /** The items' keys: `"!event.key"` · `"!event.keys"` (a selection) · a literal. */
      keys?: Scalar;
    }
  | {
      /**
       * S2 1.8.1 `ToastQueue.<variant>(children, {timeout})` — `variant` is the queue method (absent =
       * `info`, S2's `toast.content.variant || 'info'`), `timeout` ms (absent = stays until closed —
       * S2 queues no timeout; S2 raises a set one to 5000). ADR-295 후속 C2.
       */
      opcode: "toast";
      message: string;
      variant?: CatalogToastVariant;
      /** Ignored with an action label — S2: an actionable toast is not auto dismissed (WCAG 2.2.1). */
      timeout?: number;
      /** S2 `ToastOptions.actionLabel` — the action button's text (absent = no button). */
      actionLabel?: string;
      /** S2 `ToastOptions.shouldCloseOnAction` — the toast closes after its action runs. */
      shouldCloseOnAction?: boolean;
      /**
       * S2 `ToastOptions.onAction` — the Dos the action button runs (in order, a failure stops the
       * rest), reading the event that showed the toast. Every reader of a rule's Dos walks these too
       * (`interactionActions.ts` — references, copies, address rewrites).
       */
      onAction?: readonly InteractionAction[];
    }
  | {
      /**
       * ADR-294 — the component's `event` property, sent to the instance that holds this origin
       * (React's `props.onSelect?.(value)`): its `property:<key>` rules run with `!event.value`.
       * Only in an origin rule (the owner is in a component's template).
       */
      opcode: "emit";
      propertyKey: string;
      value?: Scalar;
    }
  | {
      opcode: "capability";
      target: CatalogCapabilityTarget;
      capabilityId: string;
      value?:
        | Scalar
        | readonly Scalar[]
        | NumberRangeValue
        // (ADR-309 — a date range's `{start, end}` ISO texts.)
        | import("./dateRangeValue").CatalogDateRange
        // (ADR-320 Phase 5 — a filter bar's 「조건 넣기」.)
        | import("./filterQuery").CatalogFilterDoCondition;
    };
export interface AssetEntry {
  kind: "asset";
  id: EntryId<"asset">;
  contentId: string;
  mediaType: string;
  byteLength: number;
  filename: string;
}
/** ADR-286 — a data field (the Data panel's column): `id` is the stable reference (`{#id}`). */
export interface CatalogDataField {
  semantic?: { name: string; version?: string; source?: string };
  sharedDefinition?: { collectionId: string; fieldId: string };
  id?: string;
  key: string;
  type?: string;
  /** A `string` field's kind — `email` · `url` · `image` (2026-10-29). */
  format?: string;
  label?: string;
  required?: boolean;
  defaultValue?: unknown;
  children?: readonly CatalogDataField[];
  /**
   * `inverseLabel` (ADR-343 Decision 2) — the target's name for the other side of this reference
   * (an engine's 「부품」 for a part's 「장착 엔진」); absent = the referencing collection's name.
   */
  reference?: {
    collectionId: string;
    keyField: string;
    inverseLabel?: string;
    constraints?: import("../../collections/relationConstraints").RelationConstraints;
    /** ADR-351 — set only on a reference to its own collection: the field is a hierarchy. */
    hierarchy?: import("../../collections/fieldReference").FieldHierarchy;
  };
  /**
   * ADR-343 Decision 6 — a derived field: the rows of another collection that point at this one,
   * folded to one value (count · sum · mean … over a field of theirs). Never stored — read like a
   * computed cell (`formula`: one derived kind per field).
   */
  rollup?: CatalogFieldRollup;
  /**
   * ADR-343 Decision 8 — the limits this (value) field is read against: the ceiling (`max`), the
   * floor, the warn · action steps and the direction. Meter · ProgressBar read it, and so does a
   * `limitPart` field. Not a derived field: the value is stored · computed · aggregated as before.
   */
  limit?: CatalogFieldLimit;
  /**
   * ADR-343 Decision 8 — a derived field: one part (level · remaining · ratio) of the value field
   * `of` read against that field's `limit`. Computed when the rows are read, never stored.
   */
  limitPart?: CatalogFieldLimitPart;
  /**
   * ADR-343 Decision 8 — the 「참고」 mark on a value this builder computes (a `rollup` · `limitPart`
   * field) over rows an API filled: shown on the running screen unless this is `false`. The
   * authoring surfaces always show it. Only on those two kinds.
   */
  referenceMark?: false;
  /**
   * ADR-291 Decision 2 — a computed field: a json-formula expression over the row's field **ids**
   * (`'f-price' * 'f-qty'`, a variable as `$var_<id>`), shown with keys; `type` is its result type
   * (number · string · boolean · date). Absent = an authored column.
   */
  formula?: string;
  /**
   * ADR-313 Decision 2 — how the source carries this field in JSON (`"Y"`/`"N"` · a number text ·
   * epoch · a compact date · a date array · a big integer text). Rows keep the type's canonical value;
   * entries read with it and outgoing values are written back with it. Absent = the JSON value as is.
   */
  encoding?: FieldEncoding;
  /**
   * ADR-341 Decision 4 — a closed value set on a `string` · `number` field (an `array` field = many
   * values). The type stays; the Data panel shows it as 「선택지」 (사용자 결정 1). Order = the
   * array's order, at most `FIELD_OPTION_LIMIT` (사용자 결정 4).
   */
  options?: readonly FieldOption[];
  /** ADR-341 Decision 6 — a `number` field's display format (the elements' `numberFormat` value). */
  numberFormat?: NumberFormatValue;
  /** ADR-341 Decision 6 — a `number` field's unit: fixed text or the same row's unit field (by id). */
  unit?: FieldUnit;
  /** ADR-341 Decision 6 — the default aggregate, or `"none"` = numeric aggregates refused. */
  aggregate?: FieldAggregate;
  /** ADR-341 Decision 6 — `identifier` (a code-like `string`) · `audit` (a server-written column). */
  role?: FieldRole;
  /** ADR-341 Decision 7 — where the field shows by default (absent = `list`). */
  visibility?: FieldVisibility;
  /** ADR-341 Decision 7 — a filter candidate (absent = from `visibility` · `role`). */
  filterable?: boolean;
  /**
   * ADR-341 Decision 3 — an `object` · `array` field's title: the id of one of its `children`
   * (`string` · `number`). Absent = `getItemLabel`'s order as before.
   */
  titleField?: string;
}
/**
 * ADR-343 Decision 6 — a related-rows aggregate. `from` = the referencing collection and the id of
 * its reference field (whose target is the collection holding this field); `fn` over `field` (its
 * field id; none for `count`); `where` over its fields (literal values, no reference paths);
 * `period` (an id of its `periods`) keeps the rows valid now; `orderBy` orders `first` · `last`.
 */
export interface CatalogFieldRollup {
  from: { collectionId: string; field: string };
  fn: CatalogRollupFn;
  field?: string;
  orderBy?: { field: string; direction: "ascending" | "descending" };
  where?: ViewConditionGroup;
  period?: string;
  /** Omitted = now; otherwise a fixed ISO date or a parent row date field. */
  asOf?: string | { field: string };
}
export type CatalogRollupFn =
  | "count"
  | "sum"
  | "mean"
  | "median"
  | "min"
  | "max"
  | "uniqueCount"
  | "first"
  | "last";
export const CATALOG_ROLLUP_FNS: readonly CatalogRollupFn[] = [
  "count",
  "sum",
  "mean",
  "median",
  "min",
  "max",
  "uniqueCount",
  "first",
  "last",
];
/**
 * ADR-343 Decision 8 — a limit's value: a number written in the declaration, or a path read from
 * the row — `[field id]` (this table's own field) or `[reference field id, target field id]` (one
 * reference step: the target row's field).
 */
export type CatalogLimitValue = number | string[];
export interface CatalogLimitStep {
  at: CatalogLimitValue;
  /** `percent` = a share of the floor ~ ceiling span (of what is used up, either direction). */
  as?: "value" | "percent";
}
export interface CatalogFieldLimit {
  max: CatalogLimitValue;
  /** Default 0. */
  min?: CatalogLimitValue;
  warn?: CatalogLimitStep;
  action?: CatalogLimitStep;
  /** `up` (default) = accumulating toward `max` · `down` = what is left, toward `min`. */
  direction?: "up" | "down";
}
export type CatalogLimitPart = "level" | "remaining" | "ratio";
export interface CatalogFieldLimitPart {
  /** The id of the value field whose `limit` is read. */
  of: string;
  part: CatalogLimitPart;
}
export const CATALOG_LIMIT_PARTS: readonly CatalogLimitPart[] = [
  "level",
  "remaining",
  "ratio",
];
/** The five grades of a `level` field, in the order of its choices (the last is the most urgent). */
export const CATALOG_LIMIT_LEVELS = [
  "normal",
  "warn",
  "action",
  "unknown",
  "over",
] as const;
export type CatalogLimitLevel = (typeof CATALOG_LIMIT_LEVELS)[number];
/** ADR-341 Decision 4 — the semantic grade S2 StatusLight and Badge both take (`accent` is not a state). */
export type FieldOptionTone =
  "neutral" | "informative" | "positive" | "notice" | "negative";
/** ADR-341 사용자 결정 5 — S2 Badge's named colors (19). */
export type FieldOptionColor =
  | "gray"
  | "red"
  | "orange"
  | "yellow"
  | "chartreuse"
  | "celery"
  | "green"
  | "seafoam"
  | "cyan"
  | "blue"
  | "indigo"
  | "purple"
  | "fuchsia"
  | "magenta"
  | "pink"
  | "turquoise"
  | "brown"
  | "cinnamon"
  | "silver";
/** ADR-341 Decision 4 — one choice: the stored value and how it shows. */
export interface FieldOption {
  /** The field type's JSON type, unique in the field. */
  value: string | number;
  /** Absent = the value is the label. */
  label?: string;
  tone?: FieldOptionTone;
  color?: FieldOptionColor;
  /** Kept for the rows that have it; left out of new input (instead of deleting). */
  inactive?: boolean;
}
export type FieldUnit = { text: string } | { fieldId: string };
export type FieldAggregate = Exclude<ViewAggregateFn, "applied"> | "none";
export type FieldRole = "identifier" | "audit";
export type FieldVisibility = "list" | "detail" | "hidden";
/** ADR-286 Decision 1 — a collection's definition: its schema and the rows the author wrote. */
export interface CollectionEntry {
  actions?: readonly import("../../collections/businessAction").BusinessAction[];
  kind: "collection";
  id: DataCollectionId;
  name: string;
  description?: string;
  schema: readonly CatalogDataField[];
  /** At most `CATALOG_COLLECTION_ROW_LIMIT` rows (사용자 결정 1, 2026-10-28). */
  mockData: readonly Readonly<Record<string, unknown>>[];
  useMockData: boolean;
  /**
   * ADR-313 Decision 6 — the field (its `id`) whose value is a row's item key (a table's PK). An item
   * key reads a binding's `fieldMap.value` → this → the row's `id` · `key` · `value` → `row-N`.
   */
  keyField?: string;
  /**
   * ADR-341 Decision 3 — the field (its `id`) that names a row: reference cells · pickers · page
   * titles · breadcrumbs read it. Absent = `collectionTitleFieldOf`'s guess.
   */
  titleField?: string;
  /** ADR-343 Decision 4 — the periods the rows carry (start · end fields) a view can ask 「valid at」. */
  periods?: readonly CollectionPeriod[];
  executionPolicy?: {
    mode: "auto" | "manual" | "interval";
    intervalSec?: number;
  };
  /**
   * ADR-324 — 「모아서 저장」: the viewer's edits stay unsaved (ADR-325's change layer) until a
   * `saveChanges` Do sends them as this connection declares. Absent = a rule sends each edit (the
   * behavior before).
   */
  save?: CollectionSaveSettings;
  /**
   * ADR-337 — the Pages system collection (`document/pagesSystem.ts`): its rows are the route
   * pages, made when read; `mockData` holds only the user's column values keyed by page id.
   */
  system?: "pages";
}
/**
 * ADR-324 Decision 3 · 4 — what a collection's write connection can do: the request shape, the
 * conflict detection, the create's idempotency key. Composition sends and judges by it; the server's
 * real guarantees are its own (the panel says the level is the declared one).
 */
export interface CollectionSaveSettings {
  send: CollectionSaveSend;
  /** Absent = no conflict detection: the changed fields overwrite. */
  conflict?: CollectionSaveConflict;
  /** A create's idempotency key — only then is a create whose answer was lost sent again. */
  idempotency?: { in: "header" | "body"; name: string };
}
export type CollectionSaveSend =
  | {
      /** One request with every change (the reference batch shape). */
      shape: "batch";
      endpointId: DataEndpointId;
      /** The server applies all or none. */
      atomic: boolean;
      /** The server takes a gzip request body — sent so only past the threshold and when smaller. */
      gzip?: boolean;
    }
  | {
      /** One request per change to the REST endpoints (a missing kind's changes stay, counted). */
      shape: "rows";
      update?: { endpointId: DataEndpointId; body: "changed" | "full" };
      create?: { endpointId: DataEndpointId };
      remove?: { endpointId: DataEndpointId };
    };
export type CollectionSaveConflict =
  /** A version field (its id): a batch sends it in each item, a row request in the body or `If-Match`. */
  | { by: "version"; fieldId: string; send: "body" | "ifMatch" }
  /** Read the row by key right before sending (the endpoint reads one row — `{{ key }}`). */
  | { by: "recheck"; endpointId: DataEndpointId };
/** ADR-286 사용자 결정 1 — a collection holds at most this many authored rows. */
export const CATALOG_COLLECTION_ROW_LIMIT = 1000;
/**
 * The Auth tab's preset of an endpoint: which header · query entry is the credential's, and the
 * vault name it references (the value stays in the vault). The entry itself is in `headers` ·
 * `queryParams` — this names it, the request does not read it.
 */
export type EndpointAuth =
  | { type: "none" }
  | { type: "bearer" | "basic"; secretName: string }
  | {
      type: "apiKey";
      in: "header" | "query";
      name: string;
      secretName: string;
    };
/**
 * ADR-356 — an API server the endpoints send to: its address while authoring, and the `key` a
 * delivered bundle's environment file gives another address by. The one place an address is.
 */
export interface ApiServerEntry {
  kind: "apiServer";
  id: DataApiServerId;
  name: string;
  /** The environment file's key — lowercase letters · digits · hyphens, one per project. */
  key: string;
  /** `http(s)://…` or a path of the page's origin (`apiServerAddressProblem`). */
  baseUrl: string;
  /** `include` = cookies go to another origin too. */
  credentials: ApiCredentials;
}
/**
 * ADR-286 Decision 1 — an API endpoint's definition (request · response · server run). A server
 * run names its secrets (`serverConfig.secretMappings[].vaultKey`); their values stay server side.
 */
export interface EndpointEntry {
  kind: "endpoint";
  id: DataEndpointId;
  name: string;
  description?: string;
  method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  serverId: DataApiServerId;
  /** Under the server's address. */
  path: string;
  headers: readonly { key: string; value: string; enabled: boolean }[];
  queryParams: readonly {
    key: string;
    value: string;
    type: "string" | "number" | "boolean";
    required: boolean;
  }[];
  bodyType: "json" | "form-data" | "x-www-form-urlencoded" | "none";
  bodyTemplate?: string;
  responseMapping: Readonly<Record<string, unknown>> & { dataPath: string };
  querySerialization?: Readonly<Record<string, unknown>>;
  /** The preset the Auth tab set (absent = never set there: the tab reads the request). */
  auth?: EndpointAuth;
  /** The collection the response fills. */
  targetCollectionId?: DataCollectionId;
  executionMode: "client" | "server";
  serverConfig?: Readonly<Record<string, unknown>>;
  timeout?: number;
  retryCount?: number;
  uploadDryRun?: boolean;
}
/** ADR-286 Decision 1 · 사용자 결정 3 — a project variable (apart from page · node variables). */
export interface ProjectVariableEntry {
  kind: "projectVariable";
  id: ProjectVariableId;
  name: string;
  valueType:
    | "string"
    | "number"
    | "boolean"
    | "date"
    | "object"
    | "array"
    | "selectionKeys"
    | "autoFocus";
  defaultValue?: unknown;
  persist: boolean;
  validation?: Readonly<Record<string, unknown>>;
}
export type DataEntry =
  CollectionEntry | EndpointEntry | ApiServerEntry | ProjectVariableEntry;

export type CatalogEntry =
  | ProjectEntry
  | PageEntry
  | DefinitionEntry
  | DefinitionOverrideEntry
  | NodeEntry
  | ThemeEntry
  | DesignSystemEntry
  | TokenEntry
  | StateVariableEntry
  | InteractionEntry
  | AssetEntry
  | ViewEntry
  | CollectionEntry
  | EndpointEntry
  | ApiServerEntry
  | ProjectVariableEntry;

/** What an edit addresses: an owned node, or a template position inside an instance. */
export type EditTarget =
  | { kind: "node"; id: NodeId }
  | { kind: "descendant"; ownerId: NodeId; address: InstanceAddress };

/**
 * Where nodes are placed: a page, an owned node, or a container position of an instance's
 * template (its children become the instance's `fillSlot`).
 */
export type NodeParent =
  | { kind: "page"; id: EntryId<"page"> }
  | { kind: "node"; id: NodeId }
  | { kind: "descendant"; ownerId: NodeId; address: InstanceAddress };

/**
 * Graph reads a command planner needs. `CatalogGraph` is one (the committed state); a
 * `CatalogStage` is another (the committed state with staged records layered over it), so a
 * command plans the same way alone or after earlier commands of a composed edit.
 */
/** ADR-310 Decision 10 — a bound list's row display (`NodeEntry.rowDisplay`). */
export interface CatalogRowDisplay {
  readonly mode: "more" | "pages" | "virtual";
  /** Rows a window grows by · a page holds (1 ~ 1,000); absent = 100. */
  readonly size?: number;
}

/** A row display's size: its own, else 100 (the 「더 보기」 window). */
export function catalogRowDisplaySize(
  display: CatalogRowDisplay | undefined,
): number {
  return display?.size ?? 100;
}

export interface CatalogReader {
  /** The open component page can draw an owned node differently from its template instances. */
  readonly viewNodes?: ReadonlyMap<NodeId, (node: NodeEntry) => NodeEntry>;
  readonly projectId: EntryId<"project">;
  readonly revision: number;
  readonly library: CatalogLibrary;
  getEntry(id: string): CatalogEntry | undefined;
  ownerOf(id: string): string | undefined;
  referrersOf(id: string): ReadonlySet<string>;
  instancesOf(definitionId: string): ReadonlySet<string>;
  /**
   * The definition whose template root `id` is: a project definition (ADR-279), or an unlocked
   * library origin whose override owns `id` (ADR-282 — a `lib:definition:` id).
   */
  definitionOfTemplateRoot(id: string): DefinitionId | undefined;
}

export interface CatalogDocument {
  format: typeof CATALOG_FORMAT;
  schemaVersion: typeof CATALOG_SCHEMA_VERSION;
  libraryContractVersion: typeof LIBRARY_CONTRACT_VERSION;
  revision: number;
  projectId: EntryId<"project">;
  rootId: EntryId<"project">;
  /** Wire format only. Runtime mutations use a private indexed table. */
  entries: Readonly<Record<string, CatalogEntry>>;
}

export interface LibraryDefinition {
  id: LibraryDefinitionId;
  name: string;
  mode: "primitive" | "composite" | "native";
  accepts: Readonly<Record<string, ValueType>>;
  defaults: PropValues;
  visual: VisualValues;
  /** Accepted literal values for finite-choice props such as Slot size. */
  propChoices?: Readonly<Record<string, readonly Scalar[]>>;
  /** Visual values selected by a typed prop value, before node visual writes. */
  propVisualRules?: Readonly<
    Record<string, Readonly<Record<string, VisualValues>>>
  >;
  stateRules: StateRules;
  /** Base box layout declaration. */
  layout?: LayoutValues;
  conditionalRules?: readonly ConditionalRule[];
  partRules?: readonly PartRule[];
  bindingId?: string;
  /**
   * S2 체크리스트 §9.3 (contract 77) — a composite's derived template bindings: `{key}` reads
   * `values[<the origin's \`from\` prop>]`, else `otherwise` (absent = no value — the binding stays
   * unfilled). S2 components that pick a part's value from their own prop (AlertDialog's `variant`
   * → its primary button variant · title glyph, `autoFocusButton` → each button's `autoFocus`).
   */
  bindingMaps?: Readonly<Record<string, LibraryBindingMap>>;
  /** A library template id; an unlocked origin's copy (ADR-282) through the graph's library view. */
  templateRootId?: TemplateId;
  /**
   * Registered D3 rule (`COMPONENT_RULES_TABLE` key) whose variant paint, state paint and
   * sub-part structure the binding executors read from `CatalogLibrary.rules`. Size geometry
   * that layout needs is also declared as typed values (`visual`/`propVisualRules`).
   */
  ruleId?: string;
}
/**
 * Patch a library template node that instantiates a composite applies to that composite's own
 * template. `templatePath` starts at the composite's template root (same shape as
 * `InstanceAddress.templatePath`); the instance chain is the template node itself.
 */
export interface LibraryDescendantPatch {
  /** Library template ids; the copies of an unlocked origin's (ADR-282) through the library view. */
  templatePath: readonly TemplateId[];
  props?: PropValues;
  visual?: VisualValues;
  layout?: LayoutValues;
  enabled?: boolean;
}
/**
 * A slot fill of a library template node that instantiates a composite (ADR-253): the listed
 * children of that node stand at a slot position of the composite's template in place of the
 * position's own (default) children — the library form of an instance's `fillSlot`, which
 * replaces it when the instance fills the same position. `templatePath` starts at the composite's
 * template root (as `LibraryDescendantPatch.templatePath`).
 */
export interface LibrarySlotFill {
  templatePath: readonly TemplateId[];
  childIds: readonly LibraryTemplateId[];
}
/** One derived template binding of a composite (`LibraryDefinition.bindingMaps`). */
export interface LibraryBindingMap {
  readonly from: string;
  readonly values: Readonly<Record<string, Scalar>>;
  readonly otherwise?: Scalar;
  /**
   * The part this key gates (`presentWith`) is a state of the Library sample itself — the sample
   * follows its own prop (TextField's password button stands only for `type=password`, the sample's
   * default is `text`: no button). Absent = a slot the sample leaves empty: the sample still shows
   * the origin's full template (a Carousel's autoplay · indicators). An unlocked copy follows it too.
   */
  readonly sampleFollows?: true;
}
/**
 * A library template node's values at a breakpoint below desktop (2026-11-24 사용자 「모바일에서는
 * column 이 되어야 짤리지 않는다」 — the project node's `responsive` layer, the library's plain-value
 * form). Mobile applies tablet then mobile over the base (`NodeResponsiveLayer`).
 */
export interface LibraryTemplateResponsiveLayer {
  layout?: LayoutValues;
  visual?: VisualValues;
}
export interface LibraryTemplateNode {
  /** An authored control's structural position. Its visibility and appearance remain editable. */
  fixedPart?: true;
  /** A list position's row display — its owned copy keeps it (ADR-334: the Gantt's Table). */
  rowDisplay?: CatalogRowDisplay;
  id: LibraryTemplateId;
  definitionId: DefinitionId;
  children: readonly LibraryTemplateId[];
  props: PropValues;
  /**
   * A literal prop's text in other languages (prop key → language → text; `props` holds the
   * English): the resolver shows the site's language (`ProjectEntry.site.lang`) —
   * `catalogTemplateProps`. An instance's own value still wins.
   */
  localizedProps?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  visual: VisualValues;
  slot?: { name: string; required: boolean };
  /** Authored box/item layout of this template node (origin `style`), over definition rules. */
  layout?: LayoutValues;
  /** The token a `layout` length's px came from (a set's origin spacing — `originSpacing.ts`). */
  layoutTokens?: LayoutTokenUses;
  /** Its layout · visual at tablet · mobile (the breakpoint cascade — desktop is the base). */
  responsive?: Partial<
    Record<ResponsiveBreakpointName, LibraryTemplateResponsiveLayer>
  >;
  /** `false` hides this template node (and subtree) unless an instance enables it. */
  enabled?: boolean;
  /**
   * ADR-256 Decision 7 — a value condition on an optional text part (Label · Description · a
   * description `Text`): `nonEmptyText` = the node is there only while its final text (every
   * binding substituted, `String(value ?? "")`) is not empty, or it holds child nodes. Absent = the
   * node is always there (a binding never removes a node by itself).
   */
  presentWhen?: CatalogPresentWhen;
  /**
   * S2 체크리스트 §9.3 (contract 77) — the position is there only while the origin prop it names
   * is given (not empty): S2 AlertDialog's cancel · secondary buttons (`{cancelLabel && <Button>}`).
   * The resolver drops it where its template's bindings have no such value.
   */
  presentWith?: string;
  /** ADR-256 Decision 7 — the states in which the node is there (`CatalogShowWhen`). */
  showWhen?: CatalogShowWhen;
  descendantPatches?: readonly LibraryDescendantPatch[];
  /** Children of this node that fill slot positions of the composite it instantiates. */
  slotFills?: readonly LibrarySlotFill[];
  /** State-origin template node: the state it displays (`DisplayStateName`). */
  displayState?: DisplayStateName;
  /**
   * Authored visual this template node shows only in a state (the old state layer: a selectable
   * item origin's own style is its selected look, which its resting `--unselected` layer removes).
   */
  stateRules?: StateRules;
}
export interface LibraryToken {
  id: LibraryTokenId;
  tokenType: TokenType;
  value: Scalar;
  source: "spec-token";
  /**
   * The theme token the value was read from (`{color.accent}`): a rendering environment reads it
   * again in its color mode and installed theme (`catalogTokenValue`); `value` is the build-time read.
   */
  ref?: `{${string}}`;
}
export interface CatalogLibrary {
  contractVersion: typeof LIBRARY_CONTRACT_VERSION;
  revision: string;
  definitions: ReadonlyMap<LibraryDefinitionId, Readonly<LibraryDefinition>>;
  templates: ReadonlyMap<LibraryTemplateId, Readonly<LibraryTemplateNode>>;
  tokens: ReadonlyMap<LibraryTokenId, Readonly<LibraryToken>>;
  /** Read-only D3 rules referenced by `LibraryDefinition.ruleId` (code catalog data). */
  rules: ReadonlyMap<string, Readonly<ComponentRule>>;
  execution: {
    bindingIds: ReadonlySet<string>;
    triggerIds: ReadonlySet<string>;
    capabilityIds: ReadonlySet<string>;
    actionOpCodes: ReadonlySet<InteractionAction["opcode"]>;
  };
}
