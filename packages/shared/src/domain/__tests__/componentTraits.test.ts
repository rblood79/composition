import { describe, expect, it } from "vitest";
import {
  componentContractMap,
  componentOwnerTypes,
  componentTypeSet,
  containerTypeSet,
  getComponentTraits,
  hasComponentFamily,
} from "../componentTraits";

/**
 * ADR-236 Phase 2 동등성 게이트 — 파생 전 소비처 리터럴을 기대값으로 둔다. 파생 집합이 한 타입이라도
 * 다르면 canvas · preview 동작이 조용히 바뀌므로, 차이는 이 테스트를 고치는 별도 커밋 + live 로 다룬다.
 */
const sorted = (set: ReadonlySet<string>) => [...set].sort();
const literal = (values: readonly string[]) => [...new Set(values)].sort();

describe("componentTraits — 파생 집합 == 옛 리터럴", () => {
  it("structural (dropTargetResolver STRUCTURAL_CONTAINER_TYPES, 소문자)", () => {
    expect(sorted(containerTypeSet("structural", { lowercase: true }))).toEqual(
      literal([
        "body",
        "box",
        "card",
        "cardpreview",
        "container",
        // ADR-256 Phase 10: S2 Content · Footer (were CardContent · CardFooter; CardHeader removed).
        "content",
        "footer",
        "frame",
        // ADR-334: the Gantt root (its Toolbar · Table and the author's frames).
        "gantt",
        // ADR-349: a Carousel slide holds free content.
        "carouselslide",
        "group",
        // ADR-318: the Resizable split view's Panel (free content).
        "resizablepanel",
      ]),
    );
  });

  it("structural − body (editorPresentationSpacingCapability PADDING_CONTAINER_TYPES)", () => {
    const padding = [
      ...containerTypeSet("structural", { lowercase: true }),
    ].filter((type) => type !== "body");
    expect([...padding].sort()).toEqual(
      literal([
        "box",
        "card",
        "cardpreview",
        "container",
        // ADR-256 Phase 10: S2 Content · Footer (were CardContent · CardFooter; CardHeader removed).
        "content",
        "footer",
        "frame",
        // ADR-334: the Gantt root (its Toolbar · Table and the author's frames).
        "gantt",
        // ADR-349: a Carousel slide holds free content.
        "carouselslide",
        "group",
        // ADR-318: the Resizable split view's Panel (free content).
        "resizablepanel",
      ]),
    );
  });

  it("textHost ∪ inputValue (useTextEdit TEXT_ELEMENT_TAGS)", () => {
    const union = new Set([
      ...componentTypeSet("textHost"),
      ...componentTypeSet("inputValue"),
    ]);
    expect(sorted(union)).toEqual(
      literal([
        "Text",
        "Heading",
        "Label",
        "Paragraph",
        "Link",
        "p",
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "h6",
        "span",
        "a",
        "label",
        "button",
        "Description",
        "Strong",
        "Em",
        "Code",
        "Tag",
        "Badge",
        "Button",
        "ToggleButton",
        "Input",
        "TextField",
        "TextInput",
        "SearchField",
        "TextArea",
        // S2 components (8586c64bd · bbca53c78 · 8ac17dc12): ActionButton · LinkButton · LabeledValue
        // · SegmentedControlItem are text hosts, TokenField an input value.
        "ActionButton",
        "LinkButton",
        "LabeledValue",
        "SegmentedControlItem",
        "TokenField",
        // ADR-349: the OTP Input is an input value.
        "OtpInput",
      ]),
    );
  });

  it("freeContentHost (slotHostPolicy FRAME_SLOT_HOST_TYPES, 소문자)", () => {
    expect(
      sorted(componentTypeSet("freeContentHost", { lowercase: true })),
    ).toEqual(
      literal([
        // ADR-256 Phase 6g: RAC Autocomplete (its contexts reach any descendant).
        "autocomplete",
        "box",
        "cardpreview",
        "content",
        "footer",
        "frame",
        "gantt",
        // ADR-349: a Carousel slide holds free content.
        "carouselslide",
        "group",
        "popover",
        "resizablepanel",
        "tooltip",
        // RAC Sheet family · PreviewTrigger (bbca53c78) — free content, no named slot.
        "previewtrigger",
        "sheet",
        "sheetcontent",
        "sheetoverlay",
        "sheettrigger",
      ]),
    );
  });

  it("textHost (useCanvasElementSelectionHandlers TEXT_EDITABLE_TAGS)", () => {
    expect(sorted(componentTypeSet("textHost"))).toEqual(
      literal([
        "Text",
        "Heading",
        "Label",
        "Paragraph",
        "Link",
        "Description",
        "Strong",
        "Em",
        "Code",
        "Button",
        "ToggleButton",
        "Tag",
        "Badge",
        "p",
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "h6",
        "span",
        "a",
        "label",
        "button",
        "ActionButton",
        "LinkButton",
        "LabeledValue",
        "SegmentedControlItem",
      ]),
    );
  });

  it("inputValue (useTextEdit INPUT_VALUE_EDIT_TAGS)", () => {
    expect(sorted(componentTypeSet("inputValue"))).toEqual(
      literal([
        "Input",
        "TextField",
        "TextInput",
        "SearchField",
        "TextArea",
        "TokenField",
        // ADR-349: the OTP Input.
        "OtpInput",
      ]),
    );
  });

  it("buttonChildHost (BUTTON_CHILD_HOST_TAGS · LABEL_EDIT_HOST_TAGS)", () => {
    expect(sorted(componentTypeSet("buttonChildHost"))).toEqual(
      literal([
        "Button",
        "ToggleButton",
        "ActionButton",
        "LinkButton",
        "SegmentedControlItem",
      ]),
    );
  });

  it("action (useElementCreator ACTION_TAGS)", () => {
    expect(sorted(componentTypeSet("action"))).toEqual(
      literal([
        "Button",
        "ToggleButton",
        "Link",
        "ActionButtonGroup",
        "ButtonGroup",
        "ActionButton",
        "LinkButton",
        "SegmentedControlItem",
        "ActionBar",
      ]),
    );
  });

  it("image (tagSpecMap IMAGE_TAGS · layout IMAGE_INTRINSIC_TAGS 소문자)", () => {
    expect(sorted(componentTypeSet("image"))).toEqual(
      literal(["Image", "Avatar", "Logo", "Thumbnail"]),
    );
    expect(sorted(componentTypeSet("image", { lowercase: true }))).toEqual(
      literal(["image", "avatar", "logo", "thumbnail"]),
    );
  });

  it("textInputField (buildSpecNodeData FORM_INHERITING_FIELD_TAGS)", () => {
    expect(sorted(componentTypeSet("textInputField"))).toEqual(
      literal([
        "TextField",
        "TextArea",
        "NumberField",
        "SearchField",
        // ADR-349: the OTP Input.
        "OtpInput",
      ]),
    );
  });

  it("DateInput 소유자 (buildSpecNodeData DATE_INPUT_PARENT_TAGS)", () => {
    expect([...componentOwnerTypes("DateInput")].sort()).toEqual(
      literal(["DateField", "TimeField", "DatePicker", "DateRangePicker"]),
    );
  });

  it("selectionItem (구 canonicalRefResolution SELECTION_FLAG_ITEM_TYPES)", () => {
    expect(sorted(componentTypeSet("selectionItem"))).toEqual(
      literal(["ListBoxItem", "GridListItem", "SelectBox"]),
    );
  });

  it("staticCollectionItem (구 CanonicalNodeRenderer STATIC_ITEM_TYPES)", () => {
    expect(sorted(componentTypeSet("staticCollectionItem"))).toEqual(
      // (ADR-256 후속 4 · 6: + MenuItem — its `id` is RAC's key.)
      literal([
        "Tab",
        "Tag",
        "ListBoxItem",
        "GridListItem",
        "Breadcrumb",
        "MenuItem",
        "SegmentedControlItem",
        "SelectBox",
        // ADR-321: a StepList's Step — its `id` is the key the list's `selectedKey` names.
        "Step",
        // ADR-323 Phase 2: a Timeline's item — its `id` is its data row's key when bound.
        "EventCalendarEvent",
        "TimelineItem",
        // ADR-349: a Carousel slide — its `id` is the key the page indicators name.
        "CarouselSlide",
      ]),
    );
  });

  it("itemSlotCollection (구 CanonicalNodeRenderer ITEM_SLOT_COLLECTIONS, 소문자)", () => {
    expect(
      sorted(componentTypeSet("itemSlotCollection", { lowercase: true })),
    ).toEqual(
      literal(["listbox", "gridlist", "menu", "taggroup", "selectboxgroup"]),
    );
  });

  it("disablingGroup (구 canonicalRefResolution DISABLING_GROUP_TYPES)", () => {
    expect(sorted(componentTypeSet("disablingGroup"))).toEqual(
      literal([
        "RadioGroup",
        "CheckboxGroup",
        "ToggleButtonGroup",
        "TagGroup",
        "Tabs",
        "ListBox",
        "GridList",
        "SegmentedControl",
        "SelectBoxGroup",
      ]),
    );
  });
});

describe("componentTraits — nestingRules 층 2 파생", () => {
  // ADR-256 G0 ② — 설치 RAC 1.21.0 을 마운트해 직계에 항목이 아닌 자식을 넣으면 버리는 부품
  // (`apps/builder/scripts/adr256-g0-rac-inventory.mjs` 의 childKind). MenuSection · GridListSection 은
  // ListBoxSection 과 같은 section 부품이다.
  it("항목 목록 부품 (STRICT_COLLECTION_PARENT_TYPES) = RAC 가 자유 내용을 버리는 부품", () => {
    expect(sorted(containerTypeSet("collection"))).toEqual(
      literal([
        "ListBox",
        "ListBoxSection",
        "Menu",
        "MenuSection",
        // ADR-256 Phase 5g: RAC SubmenuTrigger reads its item and Popover (`children[0]` · `[1]`).
        "SubmenuTrigger",
        // S2 체크리스트 §9.3: S2 UnavailableMenuItemTrigger — the same two (RAC SubmenuTrigger).
        "UnavailableMenuItemTrigger",
        "GridList",
        "GridListSection",
        "Tree",
        // ADR-256 Phase 10: S2 CardView = RAC GridList of its Cards.
        "CardView",
        "TreeItem",
        // ADR-322: a Cascader's nested items (its hierarchy).
        "CascaderItem",
        // ADR-326: the level list box its items sit in.
        "CascaderList",
        "TagList",
        "TabList",
        "Table",
        "TableHeader",
        "TableBody",
        "Row",
        "Breadcrumbs",
        "ColorSwatchPicker",
        // ADR-256 Phase 9: a calendar grid's children are its weekday · cell templates (RAC draws
        // them per weekday · date), a date input's its segment template (per segment — 9d).
        "CalendarGrid",
        "DateInput",
        // S2 TokenField's token list (bbca53c78) · SelectBoxGroup's boxes (8ac17dc12), ADR-300 SideNav (RAC
        // NavigationTree — c7c88e9c4).
        "TokenInput",
        "SelectBoxGroup",
        "SideNav",
        "SideNavSection",
        "SideNavItem",
        // ADR-314 Phase 4: S2 SkeletonCollection — a CardView's Card template as `skeleton` items.
        "SkeletonCollection",
        // ADR-318: a Resizable Group's direct children are its Panels and Handles only.
        "ResizablePanelGroup",
        // ADR-321: a StepList's direct children are its Steps only.
        "StepList",
        // ADR-323 Phase 2: a Timeline's direct children are its items only.
        "EventCalendar",
        "Timeline",
        // ADR-349: a Carousel Track's direct children are its slides only.
        "CarouselTrack",
      ]),
    );
  });

  // 값 배열 순서까지 같아야 한다 — 위반 메시지 (`allowed.join`) 가 이 순서로 나간다.
  it("받는 항목 (RAC_COLLECTION_CHILD_TYPES) — 항목 목록 부품만", () => {
    expect(componentContractMap("children")).toStrictEqual({
      ListBox: ["ListBoxItem", "ListBoxSection", "Separator"],
      ListBoxSection: ["Header", "ListBoxItem"],
      Menu: [
        "MenuItem",
        "SubmenuTrigger",
        "UnavailableMenuItemTrigger",
        "MenuSection",
        "Separator",
      ],
      MenuSection: [
        "Header",
        "MenuItem",
        "SubmenuTrigger",
        "UnavailableMenuItemTrigger",
      ],
      SubmenuTrigger: ["MenuItem", "Popover"],
      UnavailableMenuItemTrigger: ["MenuItem", "Popover"],
      GridList: ["GridListItem", "GridListSection"],
      GridListSection: ["Header", "GridListItem"],
      TagList: ["Tag"],
      Breadcrumbs: ["Breadcrumb"],
      TabList: ["Tab"],
      Table: ["TableHeader", "TableBody"],
      TableHeader: ["Column"],
      TableBody: ["Row"],
      Row: ["Cell", "Row"],
      Tree: ["TreeItem"],
      CardView: ["Card", "SkeletonCollection"],
      TreeItem: ["TreeItem", "TreeItemContent"],
      CascaderItem: ["CascaderItem", "Text", "Icon"],
      CascaderList: ["CascaderItem"],
      ColorSwatchPicker: ["ColorSwatchPickerItem"],
      CalendarGrid: ["CalendarHeaderCell", "CalendarCell"],
      DateInput: ["DateSegment"],
      TokenInput: ["Token"],
      SelectBoxGroup: ["SelectBox"],
      SideNav: ["SideNavItem", "SideNavSection"],
      SideNavSection: ["SideNavHeader", "SideNavItem"],
      SkeletonCollection: ["Card"],
      SideNavItem: ["SideNavItem", "SideNavItemContent"],
      ResizablePanelGroup: ["ResizablePanel", "ResizableHandle"],
      StepList: ["Step"],
      EventCalendar: ["frame", "EventCalendarView", "EventCalendarEvent"],
      Timeline: ["TimelineItem"],
      // ADR-349: the Carousel (Track · page-indicator Group), its Track (slides), the cropper (select Button).
      Carousel: ["CarouselTrack", "Group"],
      CarouselTrack: ["CarouselSlide"],
      ImageCropper: ["Button"],
    });
    // (ADR-349: a Carousel and an Image Cropper are not collection parts — their `children` only
    //  names the direct children the nesting check lets in. The Carousel's Track is a collection.)
    const nonCollectionOwners = new Set(["Carousel", "ImageCropper"]);
    for (const type of Object.keys(componentContractMap("children")))
      if (!nonCollectionOwners.has(type))
        expect(containerTypeSet("collection").has(type), type).toBe(true);
  });

  it("소유자 (RAC_SUBPART_OWNER_TYPES)", () => {
    expect(componentContractMap("owners")).toStrictEqual({
      Tab: ["TabList"],
      TabList: ["Tabs"],
      TabPanels: ["Tabs"],
      TabPanel: ["Tabs"],
      // (2026-12-29: a Table's parts stand only in a Table.)
      TableHeader: ["Table"],
      TableBody: ["Table"],
      Column: ["TableHeader"],
      Row: ["TableBody", "TableFooter", "Row"],
      Cell: ["Row"],
      // (ADR-320: a FilterBar's chip.)
      FilterChip: ["FilterBar"],
      ListBoxItem: ["ListBox"],
      // (S2 Column `menuItems`, §9.2 — a Column holds its menu's items.)
      MenuItem: ["Menu", "Column"],
      GridListItem: ["GridList"],
      ListBoxSection: ["ListBox"],
      MenuSection: ["Menu"],
      SubmenuTrigger: ["Menu"],
      UnavailableMenuItemTrigger: ["Menu"],
      GridListSection: ["GridList"],
      Tag: ["TagList"],
      TagList: ["TagGroup"],
      Breadcrumb: ["Breadcrumbs"],
      ColorSwatchPickerItem: ["ColorSwatchPicker"],
      ColorThumb: ["ColorArea", "ColorSlider", "ColorWheel"],
      ColorWheelTrack: ["ColorWheel"],
      SelectionIndicator: ["Tab", "SegmentedControlItem"],
      OverlayArrow: ["Popover", "Tooltip"],
      DisclosurePanel: ["Disclosure"],
      DisclosureHeader: ["Disclosure"],
      Radio: ["RadioGroup"],
      RadioItems: ["RadioGroup"],
      // ADR-259 Phase 3: a field's label row — the 16 S2 fields with `contextualHelp`, and TokenField
      //   (S2 TextArea's pattern — S2 체크리스트 §4.1 Phase 2, 2026-11-23).
      FieldLabel: [
        "TextField",
        "TextArea",
        "TokenField",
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
        "LabeledValue",
        "RangeSlider",
      ],
      CheckboxItems: ["CheckboxGroup"],
      CheckboxButton: ["Checkbox"],
      CheckboxIndicator: ["CheckboxButton"],
      RadioButton: ["Radio"],
      RadioIndicator: ["RadioButton"],
      SwitchButton: ["Switch"],
      SwitchIndicator: ["SwitchButton"],
      TreeItemContent: ["TreeItem"],
      CascaderItem: ["Cascader"],
      CascaderList: ["Cascader"],
      SliderOutput: ["Slider", "RangeSlider", "ColorSlider"],
      SliderTrack: ["Slider", "RangeSlider", "ColorSlider"],
      SliderThumb: ["SliderTrack"],
      SliderFill: ["SliderTrack"],
      MeterTrack: ["Meter"],
      MeterValue: ["Meter"],
      MeterFill: ["MeterTrack"],
      ProgressBarTrack: ["ProgressBar"],
      ProgressBarValue: ["ProgressBar"],
      ProgressBarFill: ["ProgressBarTrack"],
      CalendarGrid: ["Calendar", "RangeCalendar"],
      CalendarHeader: ["Calendar", "RangeCalendar"],
      CalendarMonth: ["Calendar", "RangeCalendar"],
      CalendarHeading: ["Calendar", "RangeCalendar"],
      CalendarCell: ["CalendarGrid"],
      CalendarHeaderCell: ["CalendarGrid"],
      CalendarMonthPicker: ["Calendar", "RangeCalendar"],
      CalendarYearPicker: ["Calendar", "RangeCalendar"],
      DateSegment: ["DateInput"],
      CardPreview: ["Card"],
      Content: ["Card", "InlineAlert", "Popover"],
      Footer: ["Card", "Popover"],
      SelectValue: [
        "Select",
        "Cascader",
        "ComboBox",
        "SearchField",
        "NumberField",
        "DatePicker",
        "DateRangePicker",
      ],
      DateInput: ["DateField", "TimeField", "DatePicker", "DateRangePicker"],
      FieldError: [
        "TextField",
        "OtpInput",
        "TextArea",
        "NumberField",
        "SearchField",
        "DateField",
        "TimeField",
        "DatePicker",
        "DateRangePicker",
        "ColorField",
        "ComboBox",
        "Select",
        "Cascader",
        "RadioGroup",
        "CheckboxGroup",
        "TagGroup",
        "Slider",
        "Field",
      ],
      Input: [
        "TextField",
        "OtpInput",
        "TextArea",
        "NumberField",
        "SearchField",
        "ColorField",
        "ComboBox",
        "Field",
      ],
      SegmentedControlItem: ["SegmentedControl"],
      SelectBox: ["SelectBoxGroup"],
      Sheet: ["SheetOverlay"],
      SheetBackdrop: ["SheetOverlay"],
      SheetContent: ["Sheet"],
      TokenInput: ["TokenField"],
      Token: ["TokenInput"],
      SideNavSection: ["SideNav"],
      SideNavItem: ["SideNav", "SideNavSection", "SideNavItem"],
      SideNavItemContent: ["SideNavItem"],
      SideNavItemLink: ["SideNavItemContent"],
      SideNavHeader: ["SideNavSection"],
      ResizablePanel: ["ResizablePanelGroup"],
      ResizableHandle: ["ResizablePanelGroup"],
      Step: ["StepList"],
      EventCalendarView: ["EventCalendar"],
      EventCalendarEvent: ["EventCalendar"],
      TimelineItem: ["Timeline"],
      // ADR-349
      CarouselTrack: ["Carousel"],
      CarouselSlide: ["CarouselTrack"],
      ImageCropper: ["FileUpload"],
      StepPanel: ["Stepper"],
    });
  });
});

describe("componentTraits 조회", () => {
  it("표에 없는 타입 · prototype 키는 특성이 없다", () => {
    expect(getComponentTraits("NoSuchType")).toBeUndefined();
    expect(getComponentTraits("constructor")).toBeUndefined();
    expect(getComponentTraits(null)).toBeUndefined();
  });

  it("대소문자를 구분한다 (소문자 비교는 집합 옵션으로)", () => {
    expect(hasComponentFamily("Button", "action")).toBe(true);
    expect(hasComponentFamily("button", "action")).toBe(false);
  });
});
