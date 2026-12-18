/**
 * ADR-256 Decision 5 — the parts RAC needs for the owner to work. Measured on the installed RAC
 * 1.21.0 (G0 ⑨ `missing` — the owner rendered without the part keeps no error but loses its role:
 * a Select without its Button has no trigger, a field without its Input no textbox …). The
 * contract is **existence and context**: such a part cannot be deleted or moved out of its owner;
 * reordering inside the owner, wrapping it in a Group · Frame, or swapping it for another origin of
 * the same type stays allowed. Collection items are not here — RAC allows an empty collection; an
 * item's tie to its collection is the nesting owners check (`RAC_SUBPART_OWNER_TYPES`).
 *
 * Keys are catalog types as the document holds them today (a Select's · ComboBox's ListBox is in
 * its Popover, ADR-256 Phase 6c · 6d — the part is found below the owner, at any depth).
 */
export const RAC_REQUIRED_PARTS: Readonly<
  Record<string, readonly (readonly string[])[]>
> = {
  Select: [["Button"], ["ListBox"]],
  ComboBox: [["Input"], ["ListBox"]],
  TokenField: [["TokenInput"]],
  TokenInput: [["Token"]],
  TextField: [["Input"]],
  OtpInput: [["Input"]],
  TextArea: [["Input"]],
  NumberField: [["Input"]],
  SearchField: [["Input"]],
  ColorField: [["Input"]],
  DateField: [["DateInput"]],
  TimeField: [["DateInput"]],
  DatePicker: [["DateInput"]],
  DateRangePicker: [["DateInput"]],
  Slider: [["SliderTrack"], ["SliderThumb"]],
  RangeSlider: [["SliderTrack"], ["SliderThumb"]],
  // ADR-258 Phase 2: a Color control without its thumb has no input (RAC puts the range inputs in
  //   the ColorThumb); a ColorSlider without its track · a ColorWheel without its ring has no
  //   gradient to drag on.
  ColorArea: [["ColorThumb"]],
  ColorSlider: [["SliderTrack"], ["ColorThumb"]],
  ColorWheel: [["ColorWheelTrack"], ["ColorThumb"]],
  // ADR-256 Phase 9: a calendar shows its months in its month block (repeat template) — its grid,
  //   and its grid's cell template (RAC draws the dates through it).
  Calendar: [["CalendarMonth"], ["CalendarGrid"]],
  RangeCalendar: [["CalendarMonth"], ["CalendarGrid"]],
  CalendarGrid: [["CalendarCell"]],
  // ADR-256 Phase 8c (G0 ⑨): a Disclosure without its trigger Button has no way to expand.
  Disclosure: [["Button"]],
  Tabs: [["TabList"]],
  Carousel: [["CarouselTrack"]],
  ImageCropper: [["Button"]],
  TagGroup: [["TagList"]],
  // ADR-256 Phase 3 (G0 ⑨): CheckboxField without its CheckboxButton has no checkbox input.
  Checkbox: [["CheckboxButton"]],
  Switch: [["SwitchButton"]],
  Radio: [["RadioButton"]],
  SheetTrigger: [["Button", "ActionButton"], ["SheetOverlay"]],
  SheetOverlay: [["Sheet"]],
  Sheet: [["SheetContent"]],
  PreviewTrigger: [["Button", "Link"], ["Popover"]],
  DialogTrigger: [["Button"], ["Dialog", "Popover", "Modal"]],
  TooltipTrigger: [["Button"], ["Tooltip"]],
  // ActionButton도 RAC Button context를 소비하므로 Menu의 필수 트리거로 인정한다.
  MenuTrigger: [["Button", "ActionButton"], ["Popover"]],
  Table: [["TableHeader"]],
};

/**
 * Parts a host also takes that removal does not protect: a DialogTrigger's ActionButton trigger
 * (ADR-340 — an App header's). Not a required part: the Gantt toolbar's add task ActionButton is
 * removable (ADR-332).
 */
export const RAC_OPTIONAL_PARTS: Readonly<Record<string, readonly string[]>> = {
  DialogTrigger: ["ActionButton"],
  FileUpload: ["ImageCropper"],
};

/** Every part type some owner needs (a subtree without one needs no ancestor read). */
export const RAC_REQUIRED_PART_TYPES: ReadonlySet<string> = new Set(
  Object.values(RAC_REQUIRED_PARTS).flatMap((parts) => parts.flat()),
);

/**
 * The nearest owner (in `ancestorTypes`, nearest first) that needs a part of `type`, if any. The
 * search stops at the first ancestor that needs it — a Button inside a Select's ListBox item is not
 * the Select's trigger, but RAC reads the nearest one the same way.
 */
export function requiredPartOwner(
  type: string,
  ancestorTypes: readonly string[],
): string | undefined {
  for (const ancestor of ancestorTypes) {
    const parts = RAC_REQUIRED_PARTS[ancestor];
    if (parts?.some((alternatives) => alternatives.includes(type)))
      return ancestor;
  }
  return undefined;
}
