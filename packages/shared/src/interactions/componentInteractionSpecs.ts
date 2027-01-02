import { actionBarSelection } from "./concepts/actionBarSelection";
/**
 * @fileoverview ADR-280 Phase 1 — the registry's only hand input: which RAC concepts each catalog
 * type has, who owns them, and which capabilities the Preview does not deliver yet.
 *
 * `deriveRegistry` turns this and the concept files into `CAPABILITY_REGISTRY`. Every name a
 * concept brings must exist on the type's installed RAC props — `RacPropsOf` in `catalog/runtime/receivers.ts`
 * makes a missing callback or prop a compile error (Decision 1: the installed RAC is the authority).
 *
 * @see docs/adr/completed/280-interactions-rac-surface-registry-controlled-runtime.md
 * @see docs/adr/design/280-interactions-rac-surface-registry-controlled-runtime-breakdown.md §1e-1 · §2
 */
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
  resizablePanelCollapse,
  resizablePanelSize,
} from "./concepts/collapse";
import { groupAction } from "./concepts/groupAction";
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
import { stepCompletion, stepSelection } from "./concepts/stepList";
import {
  scheduleView,
  schedulePeriod,
  scheduleTaskChange,
  ganttScale,
} from "./concepts/schedule";
import { cascaderValue } from "./concepts/cascader";
import { filterConditions } from "./concepts/filterBar";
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
