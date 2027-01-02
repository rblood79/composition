/**
 * ADR-359 Phase 3 (§3.4 · §12) — the execution layer's one source of who takes what: the installed RAC
 * part of each catalog type and the Interactions surface of each type
 * (ADR-280 — moved from `componentInteractionSpecs.ts`). Only types reach React Aria from here: no
 * runtime import, nothing added to a bundle. The document layer does not import this file
 * (`__tests__/adr359Receivers.static.test.ts`).
 */
import type * as Rac from "react-aria-components";
import type { RacPartProps } from "./forwarded";
import type { DragAndDropOptions } from "react-aria-components/useDragAndDrop";
import type {
  AutocompleteProps,
  ButtonProps,
  CheckboxProps,
  ColumnProps,
  FileTriggerProps,
  FormProps,
  GridListProps,
  ListBoxProps,
  ModalOverlayProps,
  RadioProps,
  RowProps,
  SwitchProps,
  TableProps,
  TabsProps,
  TagGroupProps,
  TextFieldProps,
  TooltipTriggerComponentProps,
  TreeProps,
} from "react-aria-components";
import type { S2ActionBarSelectionProps } from "../../interactions/concepts/actionBarSelection";
import type {
  S2SideNavPanelCollapseProps,
  ResizablePanelCollapseProps,
} from "../../interactions/concepts/collapse";
import type { S2TagGroupActionProps } from "../../interactions/concepts/groupAction";
import type { StepListStateProps } from "../../interactions/concepts/stepList";
import type {
  GanttScaleProps,
  ScheduleStateProps,
} from "../../interactions/concepts/schedule";
import type { CascaderStateProps } from "../../interactions/concepts/cascader";
import type { FilterBarStateProps } from "../../interactions/concepts/filterBar";
import type { COMPONENT_INTERACTION_SPECS } from "../../interactions/componentInteractionSpecs";

/**
 * The RAC component that takes each type's state and behaviour (ADR-359 research §14, 119 types),
 * against the installed package: a name RAC does not export fails the compile. More than one: which
 * of them depends on where the node stands, or the value and the state go to two parts.
 */
export const RECEIVERS = {
  Accordion: ["DisclosureGroup"],
  ActionButton: ["Button"],
  ActionMenu: ["MenuTrigger"],
  AlertDialog: ["DialogTrigger"],
  AssetCard: ["GridListItem", "Link"],
  Breadcrumb: ["Breadcrumb"],
  Breadcrumbs: ["Breadcrumbs"],
  Button: ["Button"],
  Calendar: ["Calendar"],
  CalendarCell: ["CalendarCell"],
  Card: ["GridListItem", "Link"],
  CardView: ["GridList"],
  CascaderItem: ["MenuItem", "TreeItem", "GridListItem"],
  CascaderList: ["Menu", "Tree", "GridList"],
  Cell: ["Cell"],
  Checkbox: ["CheckboxField", "CheckboxButton"],
  CheckboxButton: ["CheckboxButton"],
  CheckboxGroup: ["CheckboxGroup"],
  CollectionCard: ["GridListItem", "Link"],
  ColorArea: ["ColorArea"],
  ColorField: ["ColorField"],
  ColorSlider: ["ColorSlider"],
  ColorSwatchPicker: ["ColorSwatchPicker"],
  ColorSwatchPickerItem: ["ColorSwatchPickerItem"],
  ColorThumb: ["ColorThumb"],
  ColorWheel: ["ColorWheel"],
  ColorWheelTrack: ["ColorWheelTrack"],
  Column: ["Column"],
  ComboBox: ["ComboBox"],
  Command: ["DialogTrigger"],
  ContextualHelp: ["DialogTrigger"],
  CustomDialog: ["DialogTrigger"],
  DateField: ["DateField"],
  DateInput: ["DateInput"],
  DatePicker: ["DatePicker"],
  DateRangePicker: ["DateRangePicker"],
  DateSegment: ["DateSegment"],
  Dialog: ["Dialog", "DialogTrigger"],
  DialogTrigger: ["DialogTrigger"],
  Disclosure: ["Disclosure"],
  DisclosurePanel: ["DisclosurePanel"],
  DropZone: ["DropZone"],
  FieldButton: ["Button"],
  FieldError: ["FieldError"],
  FilterChip: ["Group"],
  FullscreenDialog: ["DialogTrigger"],
  GridList: ["GridList"],
  GridListItem: ["GridListItem"],
  Group: ["Group"],
  Input: ["Input"],
  Link: ["Link"],
  LinkButton: ["Link"],
  ListBox: ["ListBox"],
  ListBoxItem: ["ListBoxItem"],
  Menu: ["Menu", "MenuTrigger"],
  MenuItem: ["MenuItem"],
  MenuTrigger: ["MenuTrigger"],
  Modal: ["Modal"],
  NumberField: ["NumberField"],
  OtpInput: ["TextField"],
  Popover: ["Popover", "DialogTrigger"],
  PreviewTrigger: ["PreviewTrigger"],
  ProductCard: ["GridListItem", "Link"],
  ProgressBar: ["ProgressBar"],
  ProgressCircle: ["ProgressBar"],
  Radio: ["RadioField", "RadioButton"],
  RadioButton: ["RadioButton"],
  RadioGroup: ["RadioGroup"],
  RangeCalendar: ["RangeCalendar"],
  RangeSlider: ["Slider"],
  Rating: ["Slider", "Meter"],
  Row: ["Row"],
  SearchField: ["SearchField"],
  SegmentedControl: ["ToggleButtonGroup"],
  SegmentedControlItem: ["ToggleButton"],
  Select: ["Select"],
  SelectBox: ["ListBoxItem"],
  SelectBoxGroup: ["ListBox"],
  SelectionIndicator: ["SelectionIndicator"],
  SelectValue: ["SelectValue"],
  Sheet: ["Sheet", "SheetTrigger"],
  SheetBackdrop: ["SheetBackdrop"],
  SheetOverlay: ["SheetOverlay"],
  SheetTrigger: ["SheetTrigger"],
  SideNav: ["NavigationTree"],
  SideNavItem: ["NavigationTreeItem"],
  SideNavItemContent: ["NavigationTreeItemContent"],
  SideNavItemLink: ["Link"],
  Slider: ["Slider"],
  SliderFill: ["SliderFill"],
  SliderOutput: ["SliderOutput"],
  SliderThumb: ["SliderThumb"],
  SliderTrack: ["SliderTrack"],
  Step: ["Link"],
  StepList: ["Group"],
  Switch: ["SwitchField", "SwitchButton"],
  SwitchButton: ["SwitchButton"],
  Tab: ["Tab"],
  Table: ["Table"],
  TableBody: ["TableBody"],
  TableHeader: ["TableHeader"],
  TabPanel: ["TabPanel"],
  Tabs: ["Tabs"],
  Tag: ["Tag"],
  TagList: ["TagList"],
  TextArea: ["TextField", "TextArea"],
  TextField: ["TextField"],
  TimeField: ["TimeField"],
  ToggleButton: ["ToggleButton"],
  ToggleButtonGroup: ["ToggleButtonGroup"],
  Token: ["Token"],
  TokenField: ["TokenField"],
  TokenInput: ["TokenInput"],
  Tooltip: ["Tooltip", "TooltipTrigger"],
  TooltipTrigger: ["TooltipTrigger"],
  Tree: ["Tree"],
  TreeItem: ["TreeItem"],
  TreeItemContent: ["TreeItemContent"],
  UserCard: ["GridListItem", "Link"],
} as const satisfies Readonly<
  Record<string, readonly [keyof typeof Rac, ...(keyof typeof Rac)[]]>
>;

// ── the Interactions surface (ADR-280): every derived name exists on the type's props ──────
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

/**
 * Surfaces that are not the first listed receiver's props as they are: a type with no RAC part, one
 * whose names sit on another RAC component than the one that holds its state, or RAC's props with
 * what composition adds.
 */
interface OwnSurface {
  ActionBar: S2ActionBarSelectionProps;
  FileTrigger: FileTriggerProps;
  Checkbox: CheckboxProps;
  Switch: SwitchProps;
  SegmentedControl: TabsProps;
  Autocomplete: AutocompleteProps;
  ListBox: ListBoxProps<object> & DragAndDropOptions;
  GridList: GridListProps<object> & DragAndDropOptions;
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
  SideNavPanel: S2SideNavPanelCollapseProps;
  ResizablePanel: ResizablePanelCollapseProps;
  TagGroup: TagGroupProps & S2TagGroupActionProps;
  StepList: StepListStateProps;
  EventCalendar: ScheduleStateProps;
  Cascader: CascaderStateProps;
  FilterBar: FilterBarStateProps;
  TooltipTrigger: TooltipTriggerComponentProps;
  Modal: ModalOverlayProps;
  Form: FormProps;
  Row: RowProps<object> & RowStateProps;
  Radio: RadioProps;
}

/** The types whose surface is their first listed receiver's props. */
type ReadOffReceiver =
  | "SelectBoxGroup"
  | "SelectBox"
  | "Button"
  | "ActionButton"
  | "Link"
  | "LinkButton"
  | "DropZone"
  | "ToggleButton"
  | "CheckboxGroup"
  | "ToggleButtonGroup"
  | "RadioGroup"
  | "TextField"
  | "TextArea"
  | "SearchField"
  | "NumberField"
  | "ColorField"
  | "Slider"
  | "Rating"
  | "RangeSlider"
  | "SegmentedControlItem"
  | "ColorArea"
  | "ColorSlider"
  | "ColorWheel"
  | "ColorSwatchPicker"
  | "Select"
  | "ComboBox"
  | "CardView"
  | "SideNav"
  | "Menu"
  | "Breadcrumbs"
  | "Tabs"
  | "Disclosure"
  | "Accordion"
  | "MenuTrigger"
  | "DialogTrigger"
  | "ContextualHelp"
  | "Tooltip"
  | "Popover"
  | "DateField"
  | "TimeField"
  | "DatePicker"
  | "DateRangePicker"
  | "Calendar"
  | "RangeCalendar"
  | "ListBoxItem"
  | "GridListItem"
  | "TreeItem"
  | "Tag"
  | "MenuItem"
  | "Tab";

type RacPropsOf = OwnSurface & {
  [K in ReadOffReceiver]: RacPartProps<(typeof RECEIVERS)[K][0]>;
};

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
    ? // (Props that resolve to `any` · `never` would answer every name — a silent pass.)
      string extends keyof RacPropsOf[K]
      ? "props unresolved"
      : Exclude<NamesOfSpec<Specs[K]>, keyof RacPropsOf[K]>
    : "no RacPropsOf entry";
};
/**
 * A type in the specs without its RAC props, or a name RAC does not declare, fails here — the
 * error names the type (property) and the missing names.
 */
export const RAC_SURFACE_CHECK = null as unknown as MissingOnRac satisfies {
  [K in keyof Specs]: never;
};
