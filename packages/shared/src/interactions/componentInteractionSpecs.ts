import {
  actionBarSelection,
  type S2ActionBarSelectionProps,
} from "./concepts/actionBarSelection";
/**
 * @fileoverview ADR-280 Phase 1 — the registry's only hand input: which RAC concepts each catalog
 * type has, who owns them, and which capabilities the Preview does not deliver yet.
 *
 * `deriveRegistry` turns this and the concept files into `CAPABILITY_REGISTRY`. Every name a
 * concept brings must exist on the type's installed RAC props — `RacPropsOf` below makes a
 * missing callback or prop a compile error (Decision 1: the installed RAC is the authority).
 *
 * @see docs/adr/completed/280-interactions-rac-surface-registry-controlled-runtime.md
 * @see docs/adr/design/280-interactions-rac-surface-registry-controlled-runtime-breakdown.md §1e-1 · §2
 */
import type {
  AutocompleteProps,
  BreadcrumbsProps,
  ButtonProps,
  CalendarProps,
  CheckboxGroupProps,
  CheckboxProps,
  ColorAreaProps,
  ColumnProps,
  ColorFieldProps,
  ColorSliderProps,
  ColorSwatchPickerProps,
  ColorWheelProps,
  ComboBoxProps,
  DateFieldProps,
  DatePickerProps,
  DateRangePickerProps,
  DialogTriggerProps,
  DisclosureGroupProps,
  DisclosureProps,
  DropZoneProps,
  FileTriggerProps,
  FormProps,
  GridListItemProps,
  GridListProps,
  LinkProps,
  ListBoxItemProps,
  ListBoxProps,
  MenuItemProps,
  MenuProps,
  NavigationTreeProps,
  MenuTriggerProps,
  ModalOverlayProps,
  NumberFieldProps,
  PopoverProps,
  RadioGroupProps,
  RadioProps,
  RangeCalendarProps,
  RowProps,
  SearchFieldProps,
  SelectProps,
  SliderProps,
  SwitchProps,
  TabProps,
  TableProps,
  TabsProps,
  TagGroupProps,
  TagProps,
  TextFieldProps,
  TimeFieldProps,
  ToggleButtonGroupProps,
  ToggleButtonProps,
  TooltipProps,
  TooltipTriggerComponentProps,
  TreeItemProps,
  TreeProps,
} from "react-aria-components";
import type { DragAndDropOptions } from "react-aria-components/useDragAndDrop";
import { action, itemAction, menuClose, rowAction } from "./concepts/action";
import {
  chartActive,
  chartHighlight,
  chartRange,
  chartSelectedValues,
  chartSeriesVisibility,
} from "./concepts/chart";
import {
  sidePanelCollapse,
  type S2SideNavPanelCollapseProps,
  resizablePanelCollapse,
  resizablePanelSize,
  type ResizablePanelCollapseProps,
} from "./concepts/collapse";
import {
  groupAction,
  type S2TagGroupActionProps,
} from "./concepts/groupAction";
import { collectionDragDrop } from "./concepts/collectionDragDrop";
import { expansionKeys, expansionOne } from "./concepts/expansion";
import { dragDrop, fileSelect } from "./concepts/files";
import { focus } from "./concepts/focus";
import { focusedDate } from "./concepts/focusedDate";
import { form } from "./concepts/form";
import { hover } from "./concepts/hover";
import {
  colorScheme,
  inheritedDisabled,
  inheritedLocale,
  inheritedReadOnly,
  inheritedRequired,
} from "./concepts/inherited";
import { inputValue } from "./concepts/inputValue";
import { keyboard } from "./concepts/keyboard";
import { multiSelection } from "./concepts/multiSelection";
import { open, openObserved } from "./concepts/open";
import { press } from "./concepts/press";
import {
  columnFilter,
  columnPinning,
  columnVisibility,
  rowPinning,
} from "./concepts/tableColumns";
import { remove } from "./concepts/remove";
import { cellsChange } from "./concepts/tableEditing";
import { search } from "./concepts/search";
import {
  selectValue,
  selectionAsValue,
  singleSelectionPicker,
  singleSelectionTabs,
  singleSelectionSegment,
  singleSelectionValue,
} from "./concepts/singleSelection";
import { sort } from "./concepts/sort";
import {
  stepCompletion,
  stepSelection,
  type StepListStateProps,
} from "./concepts/stepList";
import {
  scheduleView,
  schedulePeriod,
  scheduleTaskChange,
  ganttScale,
  type GanttScaleProps,
  type ScheduleStateProps,
} from "./concepts/schedule";
import { cascaderValue, type CascaderStateProps } from "./concepts/cascader";
import {
  filterConditions,
  type FilterBarStateProps,
} from "./concepts/filterBar";
import { toggle } from "./concepts/toggle";
import {
  valueColor,
  valueDate,
  valueDateRange,
  valueNumber,
  valueStrings,
  valueText,
} from "./concepts/value";
import {
  valueCommitColor,
  valueCommitNumber,
  valueCommitRange,
} from "./concepts/valueCommit";
import type { ComponentInteractionSpec } from "./concepts/types";

/** The pointer side events every pressable control has (hidden — ADR B decides the panel). */
const POINTER = [
  { concept: hover },
  { concept: focus },
  { concept: keyboard },
] as const;
const FIELD_FOCUS = [{ concept: focus }, { concept: keyboard }] as const;
/**
 * A collection item: its own `onAction` (the item node's When — RAC event audit 2026-10-26), and
 * press · hover · focus · keyboard owned as an item (hidden — its state is the collection's).
 */
const ITEM = [
  { concept: itemAction },
  { concept: press, owner: "item" },
  { concept: hover, owner: "item" },
] as const;
/** (An item whose RAC props have focus — a Tag · MenuItem — or focus and keyboard — a ListBoxItem.) */
const ITEM_FOCUS = [...ITEM, { concept: focus, owner: "item" }] as const;
const ITEM_KEYBOARD = [
  ...ITEM_FOCUS,
  { concept: keyboard, owner: "item" },
] as const;
const TOGGLE_BUTTON_LABELS = {
  check: "capabilities.turnOn",
  uncheck: "capabilities.turnOff",
  toggleCheck: "capabilities.toggleOnOff",
} as const;

/** ADR-281 Decision 3 — what a frame passes down (user decision 1 — page root + frame). */
const INHERITED = [
  { concept: inheritedDisabled },
  { concept: inheritedReadOnly },
  { concept: inheritedRequired },
  { concept: inheritedLocale },
] as const;

export const COMPONENT_INTERACTION_SPECS = {
  // ── page root · frame — props their descendants inherit (ADR-281) ────
  body: { concepts: [...INHERITED, { concept: colorScheme }] },
  frame: { concepts: INHERITED },

  // ── press · file inputs ──────────────────────────────────────────────
  Button: { concepts: [{ concept: press }, ...POINTER] },
  ActionButton: { concepts: [{ concept: press }, ...POINTER] },
  LinkButton: { concepts: [{ concept: press }, ...POINTER] },
  Link: { concepts: [{ concept: press }, ...POINTER] },
  FileTrigger: { concepts: [{ concept: fileSelect }] },
  DropZone: { concepts: [{ concept: dragDrop }, { concept: hover }] },

  // ── toggles ──────────────────────────────────────────────────────────
  Checkbox: {
    concepts: [
      { concept: toggle },
      { concept: press },
      { concept: hover },
      ...FIELD_FOCUS,
    ],
  },
  ToggleButton: {
    concepts: [
      { concept: toggle, labels: TOGGLE_BUTTON_LABELS },
      { concept: press },
      ...POINTER,
    ],
  },
  Switch: {
    concepts: [
      { concept: toggle },
      { concept: press },
      { concept: hover },
      ...FIELD_FOCUS,
    ],
  },
  CheckboxGroup: {
    concepts: [{ concept: valueStrings, owner: "group" }, { concept: focus }],
  },
  ToggleButtonGroup: {
    concepts: [{ concept: multiSelection, owner: "group" }],
  },
  RadioGroup: {
    concepts: [
      { concept: singleSelectionValue, owner: "group" },
      { concept: focus },
    ],
  },

  // ── text · number fields ─────────────────────────────────────────────
  TextField: {
    concepts: [{ concept: valueText }, ...FIELD_FOCUS],
  },
  TextArea: {
    concepts: [{ concept: valueText }, ...FIELD_FOCUS],
  },
  SearchField: {
    concepts: [{ concept: valueText }, { concept: search }, ...FIELD_FOCUS],
  },
  NumberField: {
    concepts: [{ concept: valueNumber }, ...FIELD_FOCUS],
  },
  ColorField: {
    concepts: [{ concept: valueColor }, ...FIELD_FOCUS],
  },

  // ── sliders · color controls ─────────────────────────────────────────
  Slider: { concepts: [{ concept: valueCommitNumber }] },
  // ADR-321 Phase 5: a Rating's input is a RAC Slider (0 ~ 5, whole stars).
  Rating: { concepts: [{ concept: valueCommitNumber }] },
  RangeSlider: { concepts: [{ concept: valueCommitRange }] },
  SegmentedControl: {
    concepts: [{ concept: singleSelectionSegment, owner: "group" }],
  },
  SegmentedControlItem: { concepts: [{ concept: press }, ...POINTER] },
  ColorArea: { concepts: [{ concept: valueCommitColor }] },
  ColorSlider: { concepts: [{ concept: valueCommitColor }] },
  ColorWheel: { concepts: [{ concept: valueCommitColor }] },
  ColorSwatchPicker: {
    concepts: [{ concept: selectionAsValue }],
  },

  // ── pickers ──────────────────────────────────────────────────────────
  Select: {
    concepts: [{ concept: selectValue }, { concept: open }, ...FIELD_FOCUS],
  },
  ComboBox: {
    concepts: [
      { concept: singleSelectionPicker },
      { concept: inputValue },
      { concept: openObserved },
      ...FIELD_FOCUS,
    ],
  },
  Autocomplete: { concepts: [{ concept: inputValue }] },
  // ADR-322 Phase 5: a Cascader's value (When 「변경」 · Do 값 넣기 · 지우기) and open state (S2 Picker's).
  EventCalendar: {
    concepts: [{ concept: scheduleView }, { concept: schedulePeriod }],
  },
  // ADR-334 §6.1 — 「일정 변경」 is the Gantt's (it was its Table's): a task's schedule written.
  // Phase 4 (ADR-323 결정 8) — its scale · period are the root's running state, named states as
  // EventCalendar's (the period is EventCalendar's concept: 「날짜로 이동」 · 「오늘」).
  Gantt: {
    concepts: [
      { concept: ganttScale },
      { concept: schedulePeriod },
      { concept: scheduleTaskChange },
    ],
  },
  Cascader: { concepts: [{ concept: cascaderValue }, { concept: open }] },

  // ── collections ──────────────────────────────────────────────────────
  ActionBar: { concepts: [{ concept: actionBarSelection }] },
  SelectBoxGroup: {
    concepts: [{ concept: multiSelection }, { concept: focus }],
  },
  // (No item `onAction`: S2 1.8.2 omits it — `SelectBoxGroupProps` `Omit<…, 'onAction'>`, none on
  // `SelectBoxProps` — and RAC's toggle selection runs an item's action only while nothing is
  // selected, so a SelectBoxGroup that starts with a selection never ran the rule. Why
  // (2026-11-09): the panel offered When onAction that a click · Enter never fired.)
  SelectBox: {
    concepts: ITEM_KEYBOARD.filter(({ concept }) => concept !== itemAction),
  },
  ListBox: {
    concepts: [
      { concept: multiSelection },
      { concept: action },
      { concept: collectionDragDrop },
      { concept: focus },
    ],
  },
  GridList: {
    concepts: [
      {
        concept: multiSelection,
      },
      { concept: action },
      { concept: collectionDragDrop },
    ],
  },
  CardView: {
    concepts: [{ concept: multiSelection }, { concept: action }],
  },
  // ADR-327 Phase 3 (사용자 결정 4 = listbox) — Chart 의 표식 선택 · 실행. RAC 에 Chart 가 없어 이름 · 값은 ListBox 의 것
  //   (`RacPropsOf.Chart`): 표식 하나 = option, key = 표식 key (`selection.ts`).
  Chart: {
    concepts: [
      { concept: multiSelection },
      { concept: action },
      // (ADR-327 Phase 4 — the legend's hidden items and the highlight.)
      { concept: chartSeriesVisibility },
      { concept: chartHighlight },
      // (ADR-352 Phase 3 — what the viewer points at · the range shown, for a Text · a KPI.)
      { concept: chartActive },
      { concept: chartRange },
      { concept: chartSelectedValues },
    ],
  },
  Table: {
    concepts: [
      { concept: multiSelection },
      { concept: sort },
      { concept: rowAction },
      { concept: collectionDragDrop },
      // (ADR-315 Phase 4 — the columns it shows: the Table state's column slice.)
      { concept: columnVisibility },
      // (ADR-317 Phase 4 — its viewer's several-cell write: 「Cells change」.)
      { concept: cellsChange },
    ],
  },
  // ADR-315 Phase 4 — a Column's pinned side and filter (the Table state's column slices).
  Column: {
    concepts: [{ concept: columnPinning }, { concept: columnFilter }],
  },
  Tree: {
    concepts: [
      { concept: multiSelection },
      { concept: expansionKeys },
      { concept: action },
      { concept: collectionDragDrop },
    ],
  },
  // ADR-300 Phase 4: S2 SideNav = RAC NavigationTree (expansion only — no selection, no `onAction`;
  //   a row is a link) · S2 SideNavPanel's collapse.
  SideNav: { concepts: [{ concept: expansionKeys }] },
  SideNavPanel: { concepts: [{ concept: sidePanelCollapse }] },
  // ADR-318 Phase 3: a Resizable Panel's collapse (Do 「Collapse · Expand · Toggle collapse」).
  ResizablePanel: {
    concepts: [
      { concept: resizablePanelCollapse },
      // (Phase 5 — 사용자 결정 1: a number per Panel.)
      { concept: resizablePanelSize },
    ],
  },
  TagGroup: {
    concepts: [
      { concept: multiSelection },
      { concept: action },
      { concept: remove },
      // (S2's `onGroupAction` — the `groupActionLabel` button, 2026-11-18.)
      { concept: groupAction },
    ],
  },
  Menu: {
    concepts: [
      { concept: action },
      { concept: menuClose },
      { concept: multiSelection },
    ],
  },
  Breadcrumbs: { concepts: [{ concept: action }] },
  Tabs: {
    concepts: [
      {
        concept: singleSelectionTabs,
      },
    ],
  },
  // ADR-321 Phase 2: a StepList's current step and how far its steps are done (v3 names).
  StepList: {
    concepts: [{ concept: stepSelection }, { concept: stepCompletion }],
  },
  // ADR-320 Phase 5: a filter bar's scope tree (When 「필터 변경」 · Do 조건 넣기 · 지우기 · 전부 지우기).
  FilterBar: { concepts: [{ concept: filterConditions }] },
  Disclosure: { concepts: [{ concept: expansionOne }] },
  Accordion: {
    concepts: [{ concept: expansionKeys, owner: "group" }],
  },

  // ── overlays — open is the trigger's (Phase 0 probe P1); a body alone owns its own ─────
  MenuTrigger: {
    concepts: [{ concept: open, owner: "trigger" }],
  },
  DialogTrigger: {
    concepts: [{ concept: open, owner: "trigger" }],
  },
  TooltipTrigger: {
    concepts: [{ concept: open, owner: "trigger" }],
  },
  ContextualHelp: {
    concepts: [{ concept: open, owner: "trigger" }],
  },
  Modal: { concepts: [{ concept: open }] },
  // (A body's open is its trigger's when it has one — the runtime routes the write there.)
  Tooltip: { concepts: [{ concept: open }] },
  Popover: { concepts: [{ concept: open }] },

  // ── date · time ──────────────────────────────────────────────────────
  DateField: { concepts: [{ concept: valueDate }, ...FIELD_FOCUS] },
  TimeField: { concepts: [{ concept: valueDate }, ...FIELD_FOCUS] },
  DatePicker: {
    concepts: [{ concept: valueDate }, { concept: open }, ...FIELD_FOCUS],
  },
  DateRangePicker: {
    concepts: [{ concept: valueDateRange }, { concept: open }, ...FIELD_FOCUS],
  },
  Calendar: {
    concepts: [{ concept: valueDate }, { concept: focusedDate }],
  },
  RangeCalendar: {
    concepts: [{ concept: valueDateRange }, { concept: focusedDate }],
  },

  // ── form ─────────────────────────────────────────────────────────────
  Form: { concepts: [{ concept: form }] },

  // ── collection items (owner item — every event hidden, the state is the collection's) ─
  ListBoxItem: { concepts: ITEM_KEYBOARD },
  GridListItem: { concepts: ITEM },
  TreeItem: { concepts: ITEM },
  // (ADR-315 Phase 5 증분 5f — a Table data row's pinned side: the Table state's row slice.)
  Row: { concepts: [...ITEM, { concept: rowPinning }] },
  Tag: { concepts: ITEM_FOCUS },
  MenuItem: { concepts: ITEM_FOCUS },
  // (A Tab · Radio has no action — its press selects; press · hover · focus are the item's.)
  Tab: {
    concepts: [
      { concept: press, owner: "item" },
      { concept: hover, owner: "item" },
      { concept: focus, owner: "item" },
    ],
  },
  Radio: {
    concepts: [
      { concept: press, owner: "item" },
      { concept: hover, owner: "item" },
      { concept: focus, owner: "item" },
      { concept: keyboard, owner: "item" },
    ],
  },
} as const satisfies Record<string, ComponentInteractionSpec>;

// ── compile-time check: every derived name exists on the type's installed RAC props ──────

/**
 * The installed RAC props of each spec'd type. S2-only types read the RAC component S2 builds on
 * (CardView → GridList · ContextualHelp → DialogTrigger · TextArea → TextField). A collection that
 * drags and drops takes `useDragAndDrop`'s options through its `dragAndDropHooks` (ADR-284 Phase 5).
 */
/**
 * ADR-281 — a page root's · frame's props: RAC context props they pass down and S2 `Provider`'s
 * `locale` · `colorScheme` (S2 is not a dependency of this package — its `ColorScheme` is
 * `'light' | 'dark'`, `Provider.d.ts:5`).
 */
type PageRootProps = Pick<ButtonProps, "isDisabled"> &
  Pick<TextFieldProps, "isReadOnly" | "isRequired"> & {
    locale?: string;
    colorScheme?: "light" | "dark";
  };

/**
 * ADR-315 Phase 4 — the Table state's column slices as props a Do writes (composition extensions —
 * RAC's Table has none, `concepts/tableColumns.ts`).
 */
interface TableColumnStateProps {
  visibleColumns?: Iterable<string>;
  /** ADR-317 Phase 4 — the viewer's several-cell write (`concepts/tableEditing.ts`). */
  onCellsChange?: (event: {
    keys: readonly string[];
    items: readonly unknown[];
    cells: readonly { key: string; field: string }[];
  }) => void;
}
/** ADR-315 Phase 5 증분 5f — a Table row's pinned side (`concepts/tableColumns.ts` `rowPinning`). */
interface RowStateProps {
  pinned?: "none" | "top" | "bottom";
}
interface ColumnStateProps {
  pinned?: "none" | "start" | "end";
  filterValue?: string;
}

interface RacPropsOf {
  ActionBar: S2ActionBarSelectionProps;
  SelectBoxGroup: ListBoxProps<object>;
  SelectBox: ListBoxItemProps;
  Button: ButtonProps;
  ActionButton: ButtonProps;
  Link: LinkProps;
  LinkButton: LinkProps;
  FileTrigger: FileTriggerProps;
  DropZone: DropZoneProps;
  Checkbox: CheckboxProps;
  ToggleButton: ToggleButtonProps;
  Switch: SwitchProps;
  CheckboxGroup: CheckboxGroupProps;
  ToggleButtonGroup: ToggleButtonGroupProps;
  RadioGroup: RadioGroupProps;
  TextField: TextFieldProps;
  TextArea: TextFieldProps;
  SearchField: SearchFieldProps;
  NumberField: NumberFieldProps;
  ColorField: ColorFieldProps;
  Slider: SliderProps;
  Rating: SliderProps;
  RangeSlider: SliderProps;
  SegmentedControl: TabsProps;
  SegmentedControlItem: ToggleButtonProps;
  ColorArea: ColorAreaProps;
  ColorSlider: ColorSliderProps;
  ColorWheel: ColorWheelProps;
  ColorSwatchPicker: ColorSwatchPickerProps;
  Select: SelectProps<object>;
  ComboBox: ComboBoxProps<object>;
  Autocomplete: AutocompleteProps;
  ListBox: ListBoxProps<object> & DragAndDropOptions;
  GridList: GridListProps<object> & DragAndDropOptions;
  CardView: GridListProps<object>;
  Chart: ChartSelectionProps & ChartLegendStateProps;
  body: PageRootProps;
  frame: Omit<PageRootProps, "colorScheme">;
  Table: TableProps & DragAndDropOptions & TableColumnStateProps;
  Gantt: Pick<
    ScheduleStateProps,
    "onEventChange" | "referenceDate" | "defaultDate" | "onPeriodChange"
  > &
    GanttScaleProps;
  Column: ColumnProps & ColumnStateProps;
  Tree: TreeProps<object> & DragAndDropOptions;
  SideNav: NavigationTreeProps<object>;
  SideNavPanel: S2SideNavPanelCollapseProps;
  ResizablePanel: ResizablePanelCollapseProps;
  TagGroup: TagGroupProps & S2TagGroupActionProps;
  Menu: MenuProps<object>;
  Breadcrumbs: BreadcrumbsProps<object>;
  Tabs: TabsProps;
  StepList: StepListStateProps;
  EventCalendar: ScheduleStateProps;
  Cascader: CascaderStateProps;
  FilterBar: FilterBarStateProps;
  Disclosure: DisclosureProps;
  Accordion: DisclosureGroupProps;
  MenuTrigger: MenuTriggerProps;
  DialogTrigger: DialogTriggerProps;
  TooltipTrigger: TooltipTriggerComponentProps;
  ContextualHelp: DialogTriggerProps;
  Modal: ModalOverlayProps;
  Tooltip: TooltipProps;
  Popover: PopoverProps;
  DateField: DateFieldProps<never>;
  TimeField: TimeFieldProps<never>;
  DatePicker: DatePickerProps<never>;
  DateRangePicker: DateRangePickerProps<never>;
  Calendar: CalendarProps<never>;
  RangeCalendar: RangeCalendarProps<never>;
  Form: FormProps;
  ListBoxItem: ListBoxItemProps;
  GridListItem: GridListItemProps;
  TreeItem: TreeItemProps;
  Row: RowProps<object> & RowStateProps;
  Tag: TagProps;
  MenuItem: MenuItemProps;
  Tab: TabProps;
  Radio: RadioProps;
}

/**
 * ADR-327 Phase 3 — Chart 의 선택 · 실행 표면. RAC 에 Chart 가 없어 설치본 ListBox 의 이름 · 타입을 그대로 고른다 (사용자
 * 결정 4 — 그림 영역 = listbox, 표식 = option).
 */
export type ChartSelectionProps = Pick<
  ListBoxProps<object>,
  | "selectionMode"
  | "selectedKeys"
  | "defaultSelectedKeys"
  | "onSelectionChange"
  | "disallowEmptySelection"
  | "onAction"
>;

/**
 * ADR-327 Phase 4 — a Chart's legend state (React Spectrum Charts `hiddenSeries`; `onHiddenSeriesChange` is a
 * composition extension) and its highlight (`concepts/chart.ts`).
 */
interface ChartLegendStateProps {
  hiddenSeries?: readonly string[];
  defaultHiddenSeries?: readonly string[];
  onHiddenSeriesChange?: (keys: string[]) => void;
  highlight?: readonly string[];
  /** ADR-352 Phase 3 — observed states (nothing writes them). */
  activeValue?: Readonly<Record<string, unknown>>;
  onActiveChange?: (value: Readonly<Record<string, unknown>>) => void;
  visibleRange?: Readonly<Record<string, unknown>>;
  onVisibleRangeChange?: (value: Readonly<Record<string, unknown>>) => void;
  /** ADR-352 G7 — the chosen marks' field values (observed). */
  selectedValues?: readonly unknown[];
  onSelectedValuesChange?: (values: readonly unknown[]) => void;
}

type Specs = typeof COMPONENT_INTERACTION_SPECS;
type NamesOfConcept<C> = C extends {
  events: readonly (infer E)[];
}
  ? | E
    | (C extends { hiddenEvents: readonly (infer H)[] } ? H : never)
    | (C extends { state: { prop: infer P; callback: infer B } }
        ? P | Exclude<B, "">
        : never)
    | (C extends { state: { defaultProp: infer D } } ? D : never)
  : never;
type NamesOfSpec<S> = S extends { concepts: readonly (infer U)[] }
  ? U extends { concept: infer C }
    ? NamesOfConcept<C>
    : never
  : never;
/** Per type: the derived names its RAC props lack (must be `never`). */
type MissingOnRac = {
  [K in keyof Specs]: K extends keyof RacPropsOf
    ? Exclude<NamesOfSpec<Specs[K]>, keyof RacPropsOf[K]>
    : "no RacPropsOf entry";
};
/**
 * A type in the specs without its RAC props, or a name RAC does not declare, fails here — the
 * error names the type (property) and the missing names.
 */
export const RAC_SURFACE_CHECK = null as unknown as MissingOnRac satisfies {
  [K in keyof Specs]: never;
};
