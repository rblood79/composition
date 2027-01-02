/**
 * D2 provenance of the binding props the installed S2 (`@react-spectrum/s2`) does not declare
 * (2026-10-14 — the D2 order of 2026-10-09: S2 → design-data → v3 → composition extension).
 *
 * The gate (`d2S2Alignment.static.test.ts`) reads every visible `accepts` key against the S2
 * component's props (its TypeScript types — the RAC props it inherits included). A key S2 has
 * passes by itself; every other key must be named here with where it comes from, so a prop that
 * is neither S2's nor declared is a drift. A declared key S2 turns out to have is stale here.
 *
 * Sources —
 * - `design-data`: spectrum-design-data's component schema declares it (the order's second step —
 *   a component S2 does not ship: StepList · Rating, ADR-321).
 * - `v3`: `@adobe/react-spectrum` 3.x declares it (the order's third step — S2 dropped the axis).
 * - `rac`: `react-aria-components` declares it and S2 omits it (an extension RAC makes possible).
 * - `composition`: nothing upstream declares it (the order's fourth step).
 */

export type CatalogD2Source = "design-data" | "v3" | "rac" | "composition";

/**
 * Keys that mean the same on every type they appear on.
 * - `dataBinding`: the collection binding (ADR-132 · 152) — composition's data layer.
 * - `size`: the catalog size axis carried to parts and texts whose S2 counterpart has no size (D3).
 * - `children`: a text type's own text (RAC `children`).
 * - `locale` · `calendarSystem`: the date types' locale (`dateLocaleProps.ts`).
 * - `iconName`: a glyph picked from the icon set (the Icon node's · a field's leading icon).
 */
export const CATALOG_D2_COMMON_PROVENANCE: Readonly<
  Record<string, CatalogD2Source>
> = {
  dataBinding: "composition",
  size: "composition",
  children: "rac",
  locale: "composition",
  calendarSystem: "composition",
  iconName: "composition",
};

/**
 * Choices the installed S2 type of a prop does not allow (`Type.key` → values) — composition's
 * extensions of an axis, most from the active design system's sizes · variants (ADR-359).
 */
export const CATALOG_D2_VALUE_EXTENSIONS: Readonly<
  Record<string, readonly string[]>
> = {
  "Button.size": ["XS"],
  "LinkButton.size": ["XS"],
  "ButtonGroup.size": ["XS"],
  "Badge.size": ["XS"],
  "TextField.size": ["XS"],
  "NumberField.size": ["XS"],
  "ColorField.size": ["XS"],
  "Select.size": ["XS"],
  "ComboBox.size": ["XS"],
  "Dialog.size": ["XS"],
  "DatePicker.size": ["XS"],
  "DateRangePicker.size": ["XS"],
  "Breadcrumbs.size": ["S"],
};

/** Types with no S2 · RAC counterpart at all — every prop is composition's. */
export const CATALOG_D2_COMPOSITION_TYPES: ReadonlySet<string> = new Set([
  // (ADR-327 Phase 3: its mark selection takes RAC ListBox's names — `selectionMode` ·
  //  `selectedKeys` · `defaultSelectedKeys` · `disallowEmptySelection` · `onSelectionChange` ·
  //  `onAction`, the type `ChartSelectionProps` of `catalog/runtime/receivers.ts`; Phase 4's hidden
  //  legend items · legend toggle are React Spectrum Charts' `hiddenSeries` · `Legend isToggleable`
  //  (`legendToggle`), the callback `onHiddenSeriesChange` · `defaultHiddenSeries` composition's
  //  controlled-state pair; the rest is React Spectrum Charts' (ADR-194) — a type with no S2 · RAC
  //  counterpart.)
  "Chart",
  "FileUpload",
  "Field",
  // (The builder's layout box — ADR-130, a rule-only type with no binding: its `elementType` is the
  //  HTML element it is, named after RAC `Text`'s prop (사용자 결정 2026-11-24 — `frameElementType.ts`);
  //  its inherited flags are v3 `Provider`'s cascade, as `body`'s below.)
  "frame",
  "Icon",
  "Illustration",
  "Nav",
  "Pagination",
  // (ADR-323: S2 · design-data · v3 3.47.7 have no timeline — Phase 0 「v3 확인」; the names are
  //  ReUI · MUI · Ant Design's — `orientation` · `position` · an item's `status`.)
  "Timeline",
  "TimelineItem",
  "EventCalendar",
  "EventCalendarView",
  "EventCalendarEvent",
  // (ADR-334: S2 · design-data · v3 have no Gantt — ADR-323 Phase 0.)
  "Gantt",
  // (ADR-320: S2 · design-data · v3 have no filter bar — Phase 0 「D2 확인」.)
  "FilterBar",
  "FilterChip",
  // (ADR-318: RAC · S2 · design-data · v3 have no split view — reui / react-resizable-panels names.)
  "ResizablePanelGroup",
  "ResizablePanel",
  "ResizableHandle",
  // (S2 toasts are queued (`ToastQueue`), not nodes — the placed Toast takes S2's `variant` values, no size.)
  "Toast",
  // (The Meter · ProgressBar parts the reference draws as elements — their own variant · size.)
  "MeterValue",
  "ProgressBarValue",
  // (ADR-322: S2 · design-data · v3 (3.47.7) have no cascader — Phase 0; its field props carry S2
  //  Picker's names.)
  "Cascader",
  "CascaderItem",
  // (ADR-326 — the Cascader's level list box: no prop of its own.)
  "CascaderList",
  // ADR-349: UI SDK interactions authored as Composition components.
  "Carousel",
  "CarouselSlide",
  "ImageCropper",
  "OtpInput",
]);

/** Per-type keys — the S2 type lacks the axis; the source says where composition took it from. */
export const CATALOG_D2_PROVENANCE: Readonly<
  Record<string, Readonly<Record<string, CatalogD2Source>>>
> = {
  // ADR-281 Decision 3 — v3 Provider's cascade (S2's Provider dropped it; RAC Provider carries it).
  // (Carried values since 2026-11-11 — a rule's Do writes them, the panel does not offer them.)
  body: { isDisabled: "v3", isReadOnly: "v3", isRequired: "v3" },
  // (2026-11-11: Avatar · AvatarGroup · Badge · StatusLight take no `isDisabled` — S2 has none and
  // a display-only component has nothing to disable.)
  Avatar: { initials: "composition" },
  // (ADR-308: a standalone Card's own selection — S2 Card has none; in a CardView it is the view's.)
  Card: { isSelected: "composition" },
  // (S2 has a separate NotificationBadge for the dot — composition keeps it an axis of Badge.)
  Badge: {
    isDot: "composition",
    isPulsing: "composition",
    // (2026-11-14, 사용자 「Badge 에 value」: S2 NotificationBadge `value` — the count, as `isDot` its
    //   indicator.)
    value: "composition",
  },
  // ADR-256 Phase 9: RAC `visibleDuration` (days · weeks · months) is a superset of S2
  //   `visibleMonths` (months only) — kept for the reference's Display options; `weeksInMonth` is
  //   RAC's (S2 omits it).
  // (2026-11-13 사용자 결정: the list's separator glyph — every crumb's separator Icon follows it.)
  // (and its collapse menu button's glyph — S2's FolderBreadcrumb.)
  Breadcrumbs: { separatorIcon: "composition", menuIcon: "composition" },
  Calendar: { visibleDuration: "rac", weeksInMonth: "rac" },
  RangeCalendar: { visibleDuration: "rac", weeksInMonth: "rac" },
  ColorField: { isQuiet: "v3" },
  ColorPicker: { sharesColor: "composition" },
  ColorSwatchPicker: { layout: "rac", isDisabled: "composition" },
  // ADR-315 Phase 2 — a sortable Column's first direction · its empty values' place.
  // ADR-315 Phase 3 — whether the Table's search reads the Column.
  Column: {
    columnKind: "composition",
    sortFirstDirection: "composition",
    sortEmptyValues: "composition",
    allowsSearching: "composition",
    // ADR-315 Phase 4 — the Column's place in the Table's column projection (hidden at first).
    defaultHidden: "composition",
    defaultPinned: "composition",
    // ADR-315 Phase 4 — the end user may hide · pin · filter it from its menu.
    allowsHiding: "composition",
    allowsPinning: "composition",
    allowsFiltering: "composition",
    // ADR-315 Phase 5 — the Table's rows grouped by it · its group rows' aggregate.
    defaultGrouped: "composition",
    allowsGrouping: "composition",
    aggregate: "composition",
    // ADR-315 Phase 6 — its same values run together in the order shown (a visual merge).
    mergeSameValues: "composition",
    // ADR-342 Decision 1 — over a hierarchy: which rows its totals · aggregates read.
    treeTotals: "composition",
  },
  // RAC ComboBoxState.open/close에 연결하는 저작 상태. RAC ComboBox props에는 없다.
  ComboBox: {
    isQuiet: "v3",
    isOpen: "composition",
    defaultOpen: "composition",
    // (S2 체크리스트 부록 D.3 — RAC's filter function as its two `useFilter` matches.)
    defaultFilter: "rac",
  },
  DateField: { isQuiet: "v3" },
  DatePicker: { isQuiet: "v3" },
  // (A field part's disabled state — carried from its field.)
  DateInput: { isDisabled: "composition" },
  // ADR-254 Decision 5: the Heading's `{title}` text is the Disclosure's (template binding).
  Disclosure: { title: "composition" },
  DropZone: {
    label: "composition",
    description: "composition",
    isDisabled: "rac",
  },
  GridList: { layout: "rac" },
  Link: { isDisabled: "rac" },
  NumberField: { isQuiet: "v3" },
  Popover: { defaultOpen: "rac" },
  SearchField: { isQuiet: "v3" },
  Slider: { showValueLabel: "v3" },
  // ADR-321 (사용자 결정 1, 2026-11-27): S2 · RAC ship no StepList. design-data's `steplist` schema
  //   gives `orientation` · `isDisabled` (`size` is the common key); the state and emphasis names are
  //   v3 StepList's (`selectedKey` · `lastCompletedStep` · `isEmphasized` — not design-data's
  //   `currentStep` · `variant`).
  StepList: {
    orientation: "design-data",
    isDisabled: "design-data",
    defaultSelectedKey: "v3",
    defaultLastCompletedStep: "v3",
    isEmphasized: "v3",
    isReadOnly: "v3",
    disabledKeys: "v3",
    // (사용자 결정 3 — the linear order is Spectrum's; the switch that lifts it is ours.)
    allowsFreeNavigation: "composition",
  },
  // ADR-321 Phase 4: S2 · RAC ship no Rating. design-data's `rating` schema gives `value` ·
  //   `isEmphasized` · `isDisabled` (`size` is the common key); the start value is RAC Slider's
  //   `defaultValue`; display only is ours (Spectrum's guideline shows it, no schema has it). Phase 5
  //   (사용자 결정 5): `name` is the RAC SliderThumb's; `label` is the input's announced name (RAC
  //   Slider takes `aria-label` — the S2 fields' `label` name).
  Rating: {
    label: "composition",
    name: "rac",
    defaultValue: "rac",
    isEmphasized: "design-data",
    isDisabled: "design-data",
    isReadOnly: "composition",
  },
  // (design-data `items[]`: `label` · `isDisabled`; the key is the RAC collection item's `id`; the
  //  description is ReUI's — 사용자 결정 4.)
  Step: {
    id: "rac",
    label: "design-data",
    isDisabled: "design-data",
    description: "composition",
  },
  // Authored Text/Icon children expose their content on the S2 item instance.
  SegmentedControl: { orientation: "rac" },
  SegmentedControlItem: {
    label: "composition",
    icon: "composition",
    slot: "rac",
    autoFocus: "rac",
  },
  // (S2 removes by `onRemove` being set — composition's boolean shows the remove button.)
  // ADR-315 사용자 결정 1 (2026-11-20) — the Table's end-user state kept in the browser.
  // ADR-315 Phase 2 — the sort options (several columns · their most · a press ending unsorted).
  Table: {
    rememberState: "composition",
    allowsMultiSort: "composition",
    maxSortColumns: "composition",
    allowsUnsorted: "composition",
    // ADR-315 Phase 3 — the search text and how it matches (포함 · 유사).
    searchText: "composition",
    searchMatch: "composition",
    // ADR-315 Phase 4 — the end user may move its columns.
    allowsColumnReordering: "composition",
    // ADR-315 Phase 5 증분 5f — the end user may pin rows · a pinned row stays out of a search.
    allowsRowPinning: "composition",
    // ADR-315 Phase 6 — the viewer selects · copies cell ranges.
    // (ADR-352 Phase 3 — its 「Sync Group」 with the Charts of the same records.)
    syncId: "composition",
    allowsCellSelection: "composition",
    // ADR-317 Phase 2 — the viewer pastes · cuts · clears the 「Editable」 Columns' cells.
    allowsPasting: "composition",
    // ADR-317 Phase 3 — the viewer drags the fill handle · Ctrl/Cmd + D (a copy of the range's values).
    allowsFilling: "composition",
    // ADR-317 Phase 4 — the rows · cells changed and not saved show a mark.
    showEditMarks: "composition",
    // ADR-317 Phase 5 — every second data row shaded (S2 has no stripes).
    isStriped: "composition",
    keepPinnedRows: "composition",
    // ADR-342 Decision 1 · 2 — a hierarchy's 「Total over」 and the sub-aggregates in empty parent cells.
    treeTotals: "composition",
    showParentAggregates: "composition",
    // ADR-342 Decision 8 — the hierarchies one Table may be shown by · the one it starts with.
    treeFields: "composition",
    treeBy: "composition",
  },
  TagGroup: { allowsRemoving: "composition" },
  // (사용자 결정 2026-11-25: RAC `Text`'s element — S2 `Text` omits it; `textElementType.ts`.)
  Text: { elementType: "rac" },
  TextArea: { isQuiet: "v3", rows: "composition" },
  TextField: { isQuiet: "v3" },
  TimeField: { isQuiet: "v3" },
  // 라벨·설명·placeholder는 origin 자식의 template prop으로 전달한다.
  TokenField: {
    mentionSuggestions: "composition",
    tagSuggestions: "composition",
    label: "composition",
    description: "composition",
    placeholder: "composition",
    // (S2 체크리스트 §4.1 Phase 2, 2026-11-23: no S2 TokenField — S2 TextArea's label layout.)
    labelPosition: "composition",
    labelAlign: "composition",
    // (Phase 4: S2 TextArea's necessity · error — RAC TokenField has no `isRequired` · validation.)
    isRequired: "composition",
    necessityIndicator: "composition",
    isInvalid: "composition",
    errorMessage: "composition",
  },
  TokenInput: { placeholder: "composition" },
  // (2026-11-14, 사용자 「Toolbar 묶음 prop 5개」: S2 `Toolbar.tsx` is an unstyled RAC wrapper — the styled
  // toolbar is S2 ActionButtonGroup, whose group axes the catalog Toolbar takes as its extension.)
  Toolbar: {
    menubarLoop: "composition",
    density: "composition",
    isQuiet: "composition",
    isJustified: "composition",
    staticColor: "composition",
    isDisabled: "composition",
  },
  Tooltip: { variant: "v3", isOpen: "rac", defaultOpen: "rac" },
  // (S2 fixes a tooltip's offset at arrow + 4 — composition keeps RAC's prop on the trigger.)
  TooltipTrigger: { offset: "rac" },
  Tree: { isEmphasized: "composition" },
};
