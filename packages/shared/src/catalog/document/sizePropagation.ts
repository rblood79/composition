/**
 * Owner type → the child types its `size` sets (ADR-248 4e-11, 사용자 결정 2026-09-30 — RSP
 * propagates): a RAC group's size reaches its items through context, an item's its label. The
 * child is a structural child (collapsed composite instances skipped). Read by the catalog
 * resolver, so the Canvas rule box and the DOM `data-size` take one resolved value.
 *
 * The old Builder's `propagationRegistry` (`override: true` rules) copied the same sizes on write.
 */
/**
 * ADR-253: a field's parts are instances of the part origins, each sized by its own rule at the
 * field's size (the fields' rules declare no part font).
 */
const FIELD_PARTS = [
  "Label",
  "Description",
  "FieldError",
  // ADR-259 Phase 3: the help in the field's label row (S2 `Field.tsx:182` — `CATALOG_SIZE_STEP`).
  "ContextualHelp",
] as const;
/** Fields whose control is an instance of the Input origin: the Input rule sizes it at their size. */
const INPUT_FIELD_PARTS = [...FIELD_PARTS, "Input"] as const;
/** Date fields whose control is an instance of the DateInput origin (the DateInput rule sizes it). */
const DATE_FIELD_PARTS = [...FIELD_PARTS, "DateInput"] as const;

/**
 * Fields whose control is a RAC `Group` around part instances (ADR-256 Phase 6b): the Group takes
 * no size — the field's reaches the parts in it (the resolver passes the field's control Group,
 * `FIELD_CONTROL_GROUP_HOSTS`). (`Text`: a range picker's separator between its pair.)
 */
const WRAPPED_FIELD_PARTS = [
  ...FIELD_PARTS,
  "Input",
  "DateInput",
  "Button",
  "Text",
] as const;

const SLIDER_PARTS = [
  "SliderTrack",
  "SliderFieldInput",
  "Label",
  "SliderOutput",
  "ContextualHelp",
] as const;

export const CATALOG_SIZE_PROPAGATION: Readonly<
  Record<string, readonly string[]>
> = {
  ToggleButtonGroup: ["ToggleButton"],
  ActionButtonGroup: ["ActionButton"],
  // 2026-11-14 (사용자 「S2 대응 없음 컴포넌트를 S2 패턴으로」): a Toolbar · Pagination is S2's action group
  //   (`ActionButtonGroup.tsx:117-120` — its context sizes the buttons inside).
  Toolbar: ["ActionButton"],
  // ADR-320: a FilterBar sizes its chips and buttons; a chip its buttons (one size below — the chip
  //   box is the bar's control height, `CATALOG_SIZE_STEP`).
  FilterBar: ["FilterChip", "ActionButton"],
  FilterChip: ["ActionButton"],
  // (A Nav's size is its Links' — the row has no box of its own, 2026-11-14.)
  Nav: ["Link"],
  // (A Pagination's page numbers are an ActionButtonGroup — it sizes its ActionButtons, 2026-11-19.)
  Pagination: ["ActionButton", "ActionButtonGroup", "Icon", "Select"],
  // ADR-251: group → items wrapper (internal `size`, never edited) → item.
  RadioGroup: ["RadioItems", ...FIELD_PARTS],
  RadioItems: ["Radio"],
  CheckboxGroup: ["CheckboxItems", ...FIELD_PARTS],
  CheckboxItems: ["Checkbox"],
  // ADR-256 Phase 3: Radio = RadioField > RadioButton (indicator + 글자 Label) + Description.
  Radio: ["RadioButton", "Description"],
  RadioButton: ["Label"],
  // ADR-256 Phase 3: Checkbox = CheckboxField > CheckboxButton (indicator + 글자 Label) + Description +
  //   FieldError — size 는 누르는 자리 (내부 운반 값) 를 지나 글자까지.
  Checkbox: ["CheckboxButton", "Description", "FieldError"],
  CheckboxButton: ["Label"],
  // ADR-256 Phase 3: the Switch's hint parts (its text takes the Switch sheet's size font —
  //   `manualBoxRules` Switch).
  Switch: ["Description", "FieldError"],
  // (The value text too — its box and line are its own rule's at the size (`VALUE_LABEL_SIZES`): at M's
  //  18 px box an XL line hung out of it, 2.6 px low on the Canvas.)
  Slider: SLIDER_PARTS,
  RangeSlider: SLIDER_PARTS,
  // TagGroup → TagList (the chip wrapper) → Tag: the chips take the group size. (ADR-256 Phase 5d:
  //   its hint parts — the reference's `Text[description]` · `Text[errorMessage]`.)
  TagGroup: ["TagList", ...FIELD_PARTS],
  TagList: ["Tag"],
  // S2 groups size their members (`AvatarGroup` · `ButtonGroup` `size` = the size of the avatars /
  // buttons inside).
  AvatarGroup: ["Avatar", "Text"],
  Accordion: ["Disclosure"],
  CardView: ["Card"],
  ButtonGroup: ["Button", "LinkButton"],
  // S2 Tabs `size` sizes its TabList (the list's tab row height) — RAC's TabList has none of its
  //   own; the DOM read the Tabs' value, now one resolved value for both consumers (2026-10-14).
  Tabs: ["TabList"],
  // S2 Breadcrumbs `size` is its crumbs' (S2 Breadcrumb has none): the separator glyph's size
  //   (`Breadcrumb.sizes[size].iconSize`) — the DOM's separator size comes from the Breadcrumbs
  //   (2026-10-14 — the Canvas drew the crumb's own value, the DOM ignored it).
  Breadcrumbs: ["Breadcrumb"],
  // ADR-323 Phase 2: a Timeline's `size` is its items' (the marker · the title font).
  Timeline: ["TimelineItem"],
  // ADR-321: a StepList's `size` is its steps' (design-data `size` — the step's visual · label font).
  StepList: ["Step"],
  // ADR-295 Phase 3c-3c ③: S2 Menu `size` is its items' (S2 MenuItem has none — the Menu context): the
  //   item's control height · font, and its label · description text (the MenuItem rule's `sizeSelectors`).
  //   Its section titles too (S2 `sectionHeader` — `edgeToText` of the menu's size).
  Menu: ["MenuItem", "Header"],
  MenuItem: ["Checkbox"],
  // (A calendar has no size — 사용자 2026-10-13: its month blocks follow its width, its header is
  //   fixed — `CalendarCommon.css` · `manualBoxRules`.)
  // ADR-253: a field's parts (`FIELD_PARTS`).
  // (type=password 의 보기 · 숨기기 버튼은 FieldButton 인스턴스 — field size 를 받는다, 2026-12-18.)
  TextField: [...INPUT_FIELD_PARTS, "Button"],
  TextArea: INPUT_FIELD_PARTS,
  // (S2 체크리스트 §4.1, 2026-11-22: TokenField = S2 TextArea 패턴 — its TokenInput in the box Group,
  //  the Token runs in it.)
  TokenField: [...FIELD_PARTS, "TokenInput"],
  TokenInput: ["Token"],
  NumberField: WRAPPED_FIELD_PARTS,
  SearchField: WRAPPED_FIELD_PARTS,
  ColorField: INPUT_FIELD_PARTS,
  // (A Select's trigger is a Button instance — ADR-253.) ADR-295 후속: S2 Picker · ComboBox `size` is
  //   their list's (`InternalPickerContext` → `listbox({size})` · `listboxItem({size})`, `ComboBox.tsx`) —
  //   the ListBox in the Popover (passed through) takes it and gives it to its items.
  Select: [...FIELD_PARTS, "Button", "ListBox"],
  // ADR-322: Select's closed field (its open content is built from the items — no ListBox node).
  // (ADR-326 §4.1 — its open content: the level list, the search box, the drill trail.)
  Cascader: [
    ...FIELD_PARTS,
    "Button",
    "CascaderList",
    "SearchField",
    "Breadcrumbs",
  ],
  ComboBox: [...WRAPPED_FIELD_PARTS, "ListBox"],
  // A ListBox's size is its items' (S2 picker list — the items are the list's control rows).
  ListBox: ["ListBoxItem"],
  ListBoxItem: ["Checkbox"],
  // S2 ColorSwatchPicker `size` is its swatches' (`InternalColorSwatchContext`) — past the RAC item.
  ColorSwatchPicker: ["ColorSwatch"],
  DateField: DATE_FIELD_PARTS,
  TimeField: DATE_FIELD_PARTS,
  DatePicker: WRAPPED_FIELD_PARTS,
  DateRangePicker: WRAPPED_FIELD_PARTS,
  Meter: ["Label"],
  ProgressBar: ["Label"],
  // ADR-254: an InlineAlert's title is an instance of the Heading origin, sized by its own rule at
  //   the alert's size. S2 마이그레이션 (2026-11-18): its words are a Text in the S2 Content (S2
  //   `Content` holds them — no RAC description slot), one Text step below (`CATALOG_SIZE_STEP`).
  InlineAlert: ["Heading", "Text"],
  // ADR-259 Phase 3: S2 ContextualHelp's `size` is its ActionButton's (XS · S).
  ContextualHelp: ["ActionButton"],
  // 2026-10-09: an S2 IllustratedMessage sizes its picture, heading and content (its contexts) —
  //   the content's words are a Text in the S2 Content (S2 마이그레이션 2026-11-18).
  IllustratedMessage: ["Illustration", "Heading", "Text"],
  // S2 마이그레이션 (2026-11-18): S2 DropZone gives its IllustratedMessage its size
  //   (`IllustratedMessageContext` — `size` S · M · L).
  DropZone: ["IllustratedMessage"],
  // 2026-11-24 S2 대조 — S2 `DisclosureHeader` (`ActionButtonContext`): the ActionButtons beside the title
  //   (one size below — `CATALOG_SIZE_STEP`); the title row passes the size (`CATALOG_SIZE_PASS_THROUGH`),
  //   the panel does not.
  Disclosure: ["ActionButton"],
  // 2026-11-24 (사용자 「5곳 전부 S2 기준으로」): the words in an S2 control row take the control
  //   font (`CATALOG_SIZE_STEP` — `CONTROL_TEXT_STEP`), not a Text's own M 16 — a Table's cells and
  //   column headers (S2 `TableView.tsx` `controlFont()`), a Tree's rows (S2 `TreeView.tsx` `ui`).
  Cell: ["Text"],
  Column: ["Text"],
  TreeItem: ["Text"],
};

/**
 * A toggle's group (RAC's group state context — set only by the group, reaching every toggle below
 * it): the nearest ancestor of this type is the toggle's group — for its values (`presence.ts`
 * `catalogToggleGroupOf`) and its size, so a toggle anywhere in the group takes the group's size
 * like every item — one the palette puts straight in a CheckboxGroup · RadioGroup (not its items box)
 * too (Codex Round 21, 2026-10-09 — 사용자 「사용자에게 일관된 경험」).
 */
export const CATALOG_TOGGLE_GROUP_OF: Readonly<Record<string, string>> = {
  Checkbox: "CheckboxGroup",
  Radio: "RadioGroup",
  ToggleButton: "ToggleButtonGroup",
};

/** 선택 여부와 무관하게, 가장 가까운 그룹의 크기를 받는 control. */
export const CATALOG_SIZE_CONTEXT_OF: Readonly<Record<string, string>> = {
  ...CATALOG_TOGGLE_GROUP_OF,
  ActionButton: "ActionButtonGroup",
  // ADR-326: a Cascader's row at any level takes its list's size (S2 menu items — the Menu's).
  CascaderItem: "CascaderList",
};

/**
 * Layout containers an owner's size reaches through (Codex Round 21, 2026-10-09): RAC's contexts
 * pass a RAC `Group` and a frame, so an item the author wraps in one keeps its group's size (and a
 * field's control Group — ADR-256 Phase 6b — is one of them). Neither type takes a size itself.
 */
/** ADR-336 — the record flag of a schedule root's header Toolbar; its value is the root's type
 *  (`resolution/scheduleToolbar.ts` writes it). */
export const CATALOG_SCHEDULE_NAVIGATION_PROP = "catalogScheduleNavigation";

/** Whether a record's props are a schedule root's (Gantt · EventCalendar) header Toolbar's. */
export function isScheduleNavigation(props: {
  readonly [key: string]: unknown;
}): boolean {
  return typeof props[CATALOG_SCHEDULE_NAVIGATION_PROP] === "string";
}

/**
 * The child types an owner's `size` reaches: `CATALOG_SIZE_PROPAGATION`, and a schedule root's
 * header Toolbar its unit Select and toggles besides its ActionButtons (사용자 요청 2026-12-04 —
 * 「GanttNav size 변경에 select 는 M 고정」 · 2026-12-08 the calendar's header as the Gantt's; a palette
 * Toolbar sizes only its ActionButtons, as S2's action group). One list for both roots (ADR-336).
 * The resolver, the incremental planner and the Design panel's owner-decided size read this one
 * answer.
 */
export function catalogSizedChildTypes(
  ownerType: string,
  ownerProps: { readonly [key: string]: unknown },
): readonly string[] | undefined {
  if (isScheduleNavigation(ownerProps)) return SCHEDULE_NAV_SIZED;
  return CATALOG_SIZE_PROPAGATION[ownerType];
}
const SCHEDULE_NAV_SIZED = [
  ...CATALOG_SIZE_PROPAGATION.Toolbar!,
  "Select",
  "ToggleButtonGroup",
  "ToggleButton",
];

/**
 * ADR-334 — the props of a Gantt's (or an EventCalendar's) Toolbar · Table its root decided (the
 * root's written Size · Density — the resolver's `scheduleWrittenProp`): an internal record value, read by the Design panel's
 * owner notice (`catalogOwnerDecidedProps`).
 */
export const CATALOG_GANTT_DECIDED_PROP = "catalogGanttDecided";

/** The schedule roots whose written Size · Density reach their Toolbar (and a Gantt's Table). */
export const CATALOG_SCHEDULE_ROOT_TYPES: ReadonlySet<string> = new Set([
  "Gantt",
  "EventCalendar",
]);

export const CATALOG_SIZE_PASS_THROUGH: ReadonlySet<string> = new Set([
  "Group",
  "frame",
  // ADR-256 Phase 10: S2 `Content` — an InlineAlert's · IllustratedMessage's body section (its Text
  //   reads the owner's size).
  "Content",
  // ADR-259 Phase 3: a field's label row — the field's size reaches its Label and ContextualHelp.
  "FieldLabel",
  // ADR-295 Phase 3c-3c ③: a Menu's section and submenu trigger — the Menu's size reaches the items in them.
  "MenuSection",
  "SubmenuTrigger",
  "UnavailableMenuItemTrigger",
  // ADR-295 후속: a picker's Popover (its own size is a standalone popover's) and a ListBox section —
  //   the picker's size reaches its ListBox, the ListBox's the items in a section.
  "Popover",
  "ListBoxSection",
  // A ColorSwatchPicker's RAC item around each swatch (the picker's size reaches the swatch).
  "ColorSwatchPickerItem",
  // (2026-11-18) A Slider's label container · field input (S2 `labelContainer` · `fieldInput()`): the
  //   Slider's size reaches its Label and track in them (the field input takes it too — its gap).
  "SliderLabelContainer",
  "SliderFieldInput",
  // (2026-11-24) S2 `DisclosureHeader` — the title row: the Disclosure's size reaches the ActionButtons in it.
  "DisclosureHeader",
  // (2026-11-24) A TreeItem's content row (RAC `TreeItemContent` — no size): the item's size reaches
  //   the words in it.
  "TreeItemContent",
  // (2026-12-04) A Calendar's header row and month outside a Calendar — the GanttNav's period: the
  //   toolbar's size reaches the previous · next ActionButtons in it (a Calendar has no size).
  "CalendarHeader",
  "CalendarMonth",
]);

/** ADR-259 Phase 3: the fields whose label row holds a ContextualHelp (`CATALOG_CONTEXTUAL_HELP_FIELDS`). */
const CONTEXTUAL_HELP_SIZE_OWNERS = [
  "TextField",
  "TextArea",
  "NumberField",
  "ComboBox",
  "Select",
  "Cascader",
  "ColorField",
  "ColorSlider",
  "DateField",
  "DatePicker",
  "DateRangePicker",
  "TimeField",
  "SearchField",
  "CheckboxGroup",
  "RadioGroup",
  "Slider",
  "TagGroup",
] as const;

/**
 * S2 `controlFont()` (`src/style-utils.ts`: XS `ui-xs` · S `ui-sm` · M `ui` · L `ui-lg` · XL
 * `ui-xl` — 11 · 12 · 14 · 16 · 18) as the Text sizes (XS 12 · S 14 · M 16 · L 18): one step below
 * the control's size (XS has no 11 — it stays XS).
 */
const CONTROL_TEXT_STEP = { XS: "XS", S: "XS", M: "S", L: "M", XL: "L" };

/**
 * Owner type → child type → the child's size when the owner's `density` is `compact` — read
 * before `CATALOG_SIZE_STEP`. S2 `Disclosure.tsx:269-274`: the title row's ActionButtons shift two
 * sizes down for compact (one for regular · spacious) so the button keeps space in the shorter row.
 */
export const CATALOG_SIZE_STEP_COMPACT: Readonly<
  Record<string, Readonly<Record<string, Readonly<Record<string, string>>>>>
> = {
  Disclosure: { ActionButton: { S: "XS", M: "XS", L: "S", XL: "M" } },
};

/**
 * Owner type → child type → the child's size for each owner size, where the child's rule names
 * the same look one step apart. An owner size missing here passes as is.
 */
export const CATALOG_SIZE_STEP: Readonly<
  Record<string, Readonly<Record<string, Readonly<Record<string, string>>>>>
> = {
  // ADR-259 Phase 3 — S2 `FieldLabel` (`Field.tsx:182`): a field's help button is S at the field's
  //   L · XL, XS below.
  ...Object.fromEntries(
    [...CONTEXTUAL_HELP_SIZE_OWNERS].map((field) => [
      field,
      { ContextualHelp: { XS: "XS", S: "XS", M: "XS", L: "S", XL: "S" } },
    ]),
  ),
  // S2 AvatarGroup (`@react-spectrum/s2/src/AvatarGroup.tsx` `text`): the label font follows the
  //   avatar size — 24 `ui` 14 · 28 `ui-lg` 16 · 32 `ui-xl` 18 · 40 `ui-3xl` 22 (Text XL 20); 48 has
  //   no S2 size (Text XXL 24).
  FilterChip: { ActionButton: { S: "XS", M: "S", L: "M" } },
  AvatarGroup: {
    Text: {
      XS: "S",
      S: "M",
      M: "L",
      L: "XL",
      XL: "XXL",
      16: "XS",
      20: "XS",
      24: "S",
      28: "M",
      32: "L",
      36: "XL",
      40: "XXL",
    },
  },
  // S2 IllustratedMessage (`@react-spectrum/s2/src/IllustratedMessage.tsx`): the picture is M for
  //   S · M and L for L (96 · 96 · 160); the heading `title` · `title-xl` · `title-2xl` (16 · 20 ·
  //   22 — the Heading's 16 · 20 · 24); the content `body-xs` · `body-sm` · `body-sm` (12 · 14 · 14).
  IllustratedMessage: {
    Illustration: { S: "M", M: "M", L: "L" },
    Heading: { S: "M", M: "XL", L: "XXL" },
    Text: { S: "XS", M: "S", L: "S" },
  },
  // S2 InlineAlert (`InlineAlert.tsx` `content`): the words are `body-sm` — 12 · 14 · 16 at the
  //   alert's S · M · L as before (the Description ladder 12/14/16 = Text XS · S · M).
  // (2026-11-24) Its heading is S2 `title-sm` (14) — the Heading one step below the alert's size,
  //   as its words.
  InlineAlert: {
    Heading: { S: "XS", M: "S", L: "M" },
    Text: { S: "XS", M: "S", L: "M" },
  },
  // 2026-11-24 S2 대조 — S2 `DisclosureHeader`: the ActionButtons beside the title are one size below the
  //   Disclosure's (two for `compact` — `CATALOG_SIZE_STEP_COMPACT`).
  Disclosure: { ActionButton: { S: "XS", M: "S", L: "M", XL: "L" } },
  // 2026-11-24: a Table's cell · column words and a Tree row's words take S2 `controlFont()`.
  Cell: { Text: CONTROL_TEXT_STEP },
  Column: { Text: CONTROL_TEXT_STEP },
  TreeItem: { Text: CONTROL_TEXT_STEP },
};

/**
 * S2 density context (2026-10-10): the owner type whose `density` reaches this part type — a
 * Table's spaces its Columns · Cells (S2 table density: one value rows every cell). Read by
 * the resolver (`applyOwnerDensity`) so both consumers see one resolved value; the parts carry
 * no editable density of their own (`editorHidden`).
 */
/**
 * S2 체크리스트 §9.1 (2026-11-24) — an owner's props its parts take as S2 context does (S2
 * `useSpectrumContextProps`: the part's own value wins): a ColorSwatchPicker's `rounding` reaches its
 * swatches (`InternalColorSwatchContext`), an Accordion's `density` · `isQuiet` its Disclosures
 * (`DisclosureContext`). Read by the resolver (`applyOwnerContext`); an owner edit resolves the parts
 * again (`compositionRoot`).
 */
export const CATALOG_OWNER_CONTEXT_PROPS: Readonly<
  Record<
    string,
    {
      readonly owner: string;
      readonly keys: readonly string[];
      /** The owner gives its context only to a part inside this type of it (a context scoped to a row). */
      readonly within?: string;
    }
  >
> = {
  ColorSwatch: { owner: "ColorSwatchPicker", keys: ["rounding"] },
  Disclosure: { owner: "Accordion", keys: ["density", "isQuiet"] },
  // (2026-11-24 S2 대조) S2 `DisclosureHeader`'s `ActionButtonContext` — only the title row's buttons.
  ActionButton: {
    owner: "Disclosure",
    keys: ["isQuiet"],
    within: "DisclosureHeader",
  },
};

export const CATALOG_DENSITY_PROPAGATION_OWNER: Readonly<
  Record<string, string>
> = {
  Column: "Table",
  Cell: "Table",
  // S2 Tabs `density` spaces its tabs (2026-10-14 — the DOM's TabList read the Tabs' value).
  TabList: "Tabs",
  // ADR-295 Phase 3c-3c ②c: S2 Tabs `density` sets each tab's height (32 · 48).
  Tab: "Tabs",
};

/**
 * ADR-257 Phase 3 — S2 `overflowMode` context: the owner types whose value reaches this part type
 * (S2 `InternalTableContext` — one value for every cell's content; ListView's context for every
 * item's label · description — ADR-257 후속). Read by the resolver (`applyOwnerOverflowMode`); the
 * parts carry it without an editor of their own.
 */
export const CATALOG_OVERFLOW_MODE_OWNERS: Readonly<
  Record<string, readonly string[]>
> = {
  Column: ["Table"],
  Cell: ["Table"],
  GridListItem: ["GridList"],
};
