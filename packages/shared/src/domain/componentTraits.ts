/**
 * 타입 특성 표 (ADR-236 Phase 2) — "이 타입이 무엇인가" 를 타입 한 행에 모은다.
 *
 * 같은 멤버십을 파일마다 `new Set([...])` 으로 다시 적으면 새 타입이 들어올 때 목록마다 따로
 * 고쳐야 하고, 빠진 목록은 조용히 다르게 동작한다 (Phase 0 인벤토리: 파생 대상 집합 23).
 * 소비처는 `componentTypeSet(family)` 로 집합을 얻는다 — 렌더 분기 코드는 그대로 두고 멤버십만
 * 여기서 온다. 측정 · 크기 · shape 값을 정하는 집합 (렌더 특수) 은 여기 두지 않는다.
 *
 * 키는 element `type` 그대로다. PascalCase canonical 타입 외에 legacy HTML 태그 (`p` · `span` ·
 * `label` …) 와 소문자 legacy 타입 (`box` · `container`) 도 요소 type 으로 남아 있어 행을 둔다.
 * 소문자로 비교하는 소비처는 `{ lowercase: true }` 로 받는다.
 *
 * `children` · `owners` 는 RAC 합성 계약의 관찰값이다 (D1 을 정의하지 않고 적는다). 중첩 검사
 * (`catalog/nesting/nestingRules.ts` 층 2) 가 이 두 열과 `container: "collection"` 을 읽는다.
 *
 * ADR-256 Decision 4 — 부품의 children 종류: `children` 열이 있는 행 = **항목 목록** (RAC collection
 * — 항목이 아닌 자식은 RAC 가 버린다), 없는 행 = **자유 내용**. 두 값은 설치 RAC 를 마운트해 확인했다
 * (G0 ② — `apps/builder/scripts/adr256-g0-rac-inventory.mjs` 의 `childKind`). 옛 미전환 family 제한 표
 * (`UNCONVERTED_FAMILY_LIMITS`) 는 모든 family 가 노드 트리로 그려져 ADR-256 Phase 11 에서 삭제했다.
 */

/**
 * ADR-256 G2 — a layout frame the author puts around a field's parts is a plain element with no
 * RAC context of its own: the parts inside it stay in the field's context (RAC passes context
 * through any element). The field's part lookups go through it.
 */
// ADR-259 Phase 3: a field's label row (FieldLabel — S2's plain `div`) too: the Label in it stays
//   the field's label (its necessity mark, its text owner, the field context).
// 2026-11-18: a Disclosure's title row (S2 `DisclosureHeader` — a plain `div`) too: its Heading and
//   trigger stay the Disclosure's.
// 2026-11-18: a Slider's label container · field input (S2 `labelContainer` · `fieldInput()` — plain
//   `div`s) too: the label, value text and track in them stay the Slider's.
export const PART_FRAME_TYPES: ReadonlySet<string> = new Set([
  "frame",
  "FieldLabel",
  "DisclosureHeader",
  "SliderLabelContainer",
  "SliderFieldInput",
]);

/**
 * - `structural`: 자식을 담는 레이아웃 그릇 (drop 대상 · padding 편집 대상).
 * - `collection`: item 만 읽는 진짜 컬렉션 — 레이아웃 래퍼도 못 들어간다 (RAC collection 은 직계
 *   자식을 item 으로 해석한다). 그 밖의 합성 컨테이너 (RadioGroup · Slider · Tabs …) 는 context
 *   기반이라 `frame` 같은 레이아웃 래퍼를 사이에 둬도 된다.
 */
export type ComponentContainerKind = "structural" | "collection";

export type ComponentTraitFamily =
  /** 이름 있는 영역 없이 자유 내용을 받는 slot host (frame slot). */
  | "freeContentHost"
  /** 캔버스 더블클릭으로 텍스트 (children) 를 편집한다. */
  | "textHost"
  /** 캔버스 더블클릭으로 입력 값 (value) 을 편집한다. */
  | "inputValue"
  /** 자식 Text · Icon 을 Properties 의 버튼 내용 섹션에서 편집한다. */
  | "buttonChildHost"
  /** 팔레트 추가 시 action 기본값을 받는 타입. */
  | "action"
  /** 이미지 소스를 그리는 타입. */
  | "image"
  /** 조상 Form 의 설정을 상속하는 텍스트 입력 필드. */
  | "textInputField"
  /** 선택 상태를 항목 flag 로 싣는 collection 항목. */
  | "selectionItem"
  /** RAC key 를 정적 `props.id` 로 내는 collection 항목. */
  | "staticCollectionItem"
  /** 항목의 slot 자식 역할을 DOM `slot` 으로 내는 collection. */
  | "itemSlotCollection"
  /** `isDisabled` 를 자식 항목에게 내리는 그룹. */
  | "disablingGroup"
  /**
   * 직계 자식을 항목으로 읽는 Table 부품 (header 의 Column · body 의 Row · row 의 Cell). 중첩 층 2
   * 표에는 넣지 않는다 — 인스턴스 위치가 자기 자식을 갖는 판정 (ADR-248 fillSlot) 만 읽는다.
   */
  | "tableItemHost"
  /**
   * RAC `renderEmptyState` 를 받는 컬렉션 — 직계 자식 IllustratedMessage 가 그 내용이고, 항목이
   * 없을 때만 그려진다 (2026-10-23 사용자 결정 — `children` 열 밖의 직계 자식).
   */
  | "emptyStateCollection"
  /**
   * S2 `renderActionBar` 를 받는 컬렉션 (CardView · TableView · TreeView) — 직계 자식 ActionBar 가 그
   * 막대이고, 개수 · 지우기는 컬렉션의 선택이다 (S2 체크리스트 부록 D.3 2단계, 2026-11-23).
   */
  | "actionBarCollection"
  /**
   * RAC `SubmenuTrigger` 로 그리는 메뉴 항목 트리거 — 항목 MenuItem 과 그 옆에 여는 Popover (하위 메뉴 ·
   * S2 UnavailableMenuItemTrigger 의 도움말). 열림은 RAC 만 정하고, Popover 는 항목 끝에 붙는다.
   */
  | "submenuTrigger";

export interface ComponentTraits {
  readonly container?: ComponentContainerKind;
  readonly families?: readonly ComponentTraitFamily[];
  /** 컬렉션 · 합성 컨테이너가 직계 자식으로 읽는 타입. RAC 는 이 밖의 자식을 collection 으로 인식하지 않는다. */
  readonly children?: readonly string[];
  /** 합성 부품이 뜻을 갖기 위해 조상 어딘가에 있어야 하는 소유자 (직계가 아니어도 된다). */
  readonly owners?: readonly string[];
  /** 직계 부모가 작성 순서대로 읽는 부품에는 중간 래퍼를 허용하지 않는다. */
  readonly directOwner?: boolean;
}

// 트리거 상자 (옛 SelectTrigger 래퍼 — ADR-256 Phase 6b 부터 RAC Group) 를 쓰는 필드 전부가 소유자다 —
// 팩토리 오라클이 DatePicker · DateRangePicker · NumberField 의 트리거 안 SelectIcon/SelectValue 를 실증했다.
const SELECT_TRIGGER_OWNERS = [
  "Select",
  // (ADR-322: a Cascader's open Button shows its value in a SelectValue — Select's part origins.)
  "Cascader",
  "ComboBox",
  "SearchField",
  "NumberField",
  "DatePicker",
  "DateRangePicker",
] as const;

/**
 * ADR-256 Phase 6b — fields whose control box is a RAC `Group` node, their direct child (layout
 * frames skipped): `NumberField > Group > (Button + Input + Button)` · `DatePicker > Group >
 * (DateInput + Button)` … The Group holds the field's parts; the field's rule places and (a range
 * picker) paints it. A Group anywhere else is a plain RAC Group.
 */
export const FIELD_CONTROL_GROUP_HOSTS: ReadonlySet<string> = new Set([
  "ComboBox",
  // (TextField · TextArea · ColorField · DateField · TimeField: S2's `FieldGroup` around the Input ·
  //  DateInput — always, 2026-11-14; before, a TextField's only while it held a prefix, ADR-259 Phase 2.)
  "TextField",
  "TextArea",
  // (TokenField: no S2 counterpart — S2 TextArea's `FieldGroup`, S2 체크리스트 §4.1 2026-11-22.)
  "TokenField",
  "ColorField",
  "DateField",
  "TimeField",
  // (SearchField: S2's `FieldGroup` around its glyph · Input · clear button — 2026-11-13; it was the
  //  RAC reference's flat parts before, ADR-256 G5 example 5.)
  "SearchField",
  "NumberField",
  "DatePicker",
  "DateRangePicker",
]);
/**
 * The fields whose box holds typed text: a Fit content one is as wide as that text — the value, else the
 * placeholder (사용자 결정 2026-12-22: the size sets the type and the padding, never a width). The box parts
 * of the others (date segments, a Select's value) already are their content.
 */
export const CATALOG_TEXT_ENTRY_FIELDS: ReadonlySet<string> = new Set([
  "TextField",
  "TextArea",
  "NumberField",
  "ComboBox",
  "SearchField",
  "ColorField",
  "TokenField",
]);
/**
 * Fields whose control Group is the field's box with or without a prefix: S2 draws the `FieldGroup`
 * around the input and its buttons — NumberField's steppers, ComboBox's · DatePicker's field button,
 * SearchField's glyph and clear button (`NumberField.tsx` · `ComboBox.tsx` · `DatePicker.tsx` ·
 * `SearchField.tsx` — inside the box, no margins;
 * 2026-11-13 사용자 「ComboBox 는 NumberField 처럼 · DatePicker 는 DateRangePicker 처럼」), and the plain
 * text · date fields around their one input (`TextField.tsx` · `ColorField.tsx` · `DateField.tsx` ·
 * `TimeField.tsx` — 2026-11-14 사용자 「TextField · TextArea · ColorField · DateField · TimeField 도 S2
 * 구조 패턴으로」). The box Group's own style is editable (`ownsSubpartDirect`).
 */
export const CATALOG_BOXED_FIELDS: ReadonlySet<string> = new Set([
  ...CATALOG_TEXT_ENTRY_FIELDS,
  "DateField",
  "TimeField",
  "DatePicker",
  "DateRangePicker",
]);
/** A field's control Group (`FIELD_CONTROL_GROUP_HOSTS`) by type names. */
export function isFieldControlGroup(
  type: string | undefined,
  parentType: string | undefined,
): boolean {
  return type === "Group" && FIELD_CONTROL_GROUP_HOSTS.has(parentType ?? "");
}

/**
 * ADR-259 Phase 3 — S2 1.8.0 fields with `contextualHelp` (16): a label row (FieldLabel) holds the
 * Label and its ContextualHelp.
 */
export const CATALOG_CONTEXTUAL_HELP_FIELDS: ReadonlySet<string> = new Set([
  "TextField",
  "TextArea",
  // (S2 체크리스트 §4.1 TokenField Phase 2 — S2 TextArea's `contextualHelp` and label row, 2026-11-23.)
  "TokenField",
  "NumberField",
  "ComboBox",
  "Select",
  // (ADR-322: S2 Picker's label row — Select's.)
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
  // (S2 체크리스트 §9.1, 2026-11-24 — S2 LabeledValue · RangeSlider `contextualHelp`, the same row.)
  "LabeledValue",
  "RangeSlider",
]);

/**
 * Group containers and their item types (the old `GROUP_SLOT_HOSTS`) — the group's "+" adds one, and
 * the nesting check lets the item stand at the group's root (the insert command places it).
 * (Moved here from `catalog/commands/collections.ts` 2026-11-09 — nestingRules reads it; the
 * commands module re-exports it.)
 */
export const GROUP_ITEM_TYPES: Readonly<Record<string, readonly string[]>> = {
  CheckboxGroup: ["Checkbox"],
  RadioGroup: ["Radio"],
  ToggleButtonGroup: ["ToggleButton"],
  SegmentedControl: ["SegmentedControlItem"],
  ActionButtonGroup: ["ActionButton"],
  ActionBar: ["ActionButton"],
  // (S2 Column `menuItems` — the 「+」 adds a menu item to the Column, §9.2.)
  Column: ["MenuItem"],
  Accordion: ["Disclosure"],
  ButtonGroup: ["Button"],
  // (2026-11-14: S2 action group — its step buttons are ActionButtons; the pages are its ToggleButtonGroup's.)
  Pagination: ["ActionButton"],
  AvatarGroup: ["Avatar"],
  Nav: ["Link"],
  // ADR-256 Phase 5b: the reference's items (each holds its ColorSwatch).
  ColorSwatchPicker: ["ColorSwatchPickerItem"],
  // ADR-318 Phase 6 — 「Add panel」: a Panel (with a Handle before it — `insertGroupItem`).
  ResizablePanelGroup: ["ResizablePanel"],
};

/**
 * ADR-251 — groups whose items sit in an items wrapper node (TagGroup > TagList shape): the "+"
 * of the group (or the wrapper) adds the item inside the wrapper.
 */
export const GROUP_ITEMS_WRAPPER: Readonly<Record<string, string>> = {
  CheckboxGroup: "CheckboxItems",
  RadioGroup: "RadioItems",
  ActionBar: "ActionButtonGroup",
};

export const COMPONENT_TRAITS: Readonly<Record<string, ComponentTraits>> = {
  // ── 구조 컨테이너 ──
  body: { container: "structural" },
  box: { container: "structural", families: ["freeContentHost"] },
  container: { container: "structural" },
  frame: { container: "structural", families: ["freeContentHost"] },
  Group: { container: "structural", families: ["freeContentHost"] },
  // ADR-256 Phase 6g: RAC Autocomplete — any content (no box of its own; the reference's SearchField · TextField and
  // ListBox · GridList · TagGroup · Table · Menu, or a wrapper around them: RAC gives its contexts
  // to the descendants).
  Autocomplete: { families: ["freeContentHost"] },
  Card: { container: "structural" },
  // ADR-256 Phase 10: S2 `Content` · `Footer` — free content in their owner (S2 gives them their
  //   owner's context: a Card's body · action row, an InlineAlert's body).
  Content: {
    container: "structural",
    families: ["freeContentHost"],
    // ADR-259 Phase 3: a ContextualHelp's Popover body (S2 `ContextualHelpPopover`).
    owners: ["Card", "InlineAlert", "Popover"],
  },
  Footer: {
    container: "structural",
    families: ["freeContentHost"],
    owners: ["Card", "Popover"],
  },
  // ADR-320: a chip is a FilterBar's only (its row of the bar's tree — the bar holds its origin's
  //   parts, no free content).
  FilterChip: { owners: ["FilterBar"] },
  // ADR-318: Resizable 분할창 — the Group's direct children are its Panels and Handles only
  //   (`Panel (Handle Panel)*`, the order the commands keep — Phase 6); a Panel holds free content.
  ResizablePanelGroup: {
    container: "collection",
    children: ["ResizablePanel", "ResizableHandle"],
  },
  ResizablePanel: {
    container: "structural",
    families: ["freeContentHost"],
    owners: ["ResizablePanelGroup"],
  },
  ResizableHandle: { owners: ["ResizablePanelGroup"] },
  // ADR-240 Phase 1 — Card preview 영역 · 자유 내용 컨테이너 (RAC Popover · Tooltip — 이름 있는 slot 없음).
  CardPreview: {
    container: "structural",
    families: ["freeContentHost"],
    owners: ["Card"],
  },
  SheetTrigger: { families: ["freeContentHost"] },
  SheetOverlay: { families: ["freeContentHost"] },
  Sheet: { families: ["freeContentHost"], owners: ["SheetOverlay"] },
  SheetBackdrop: { owners: ["SheetOverlay"] },
  SheetContent: { families: ["freeContentHost"], owners: ["Sheet"] },
  PreviewTrigger: { families: ["freeContentHost"] },
  Popover: { families: ["freeContentHost"] },
  Tooltip: { families: ["freeContentHost"] },
  // ADR-256 Phase 8a: RAC OverlayArrow — placed from its overlay's trigger (RAC's
  //   `OverlayArrowContext`, the Popover's · Tooltip's).
  OverlayArrow: { owners: ["Popover", "Tooltip"] },
  // ADR-256 Phase 8c: RAC DisclosurePanel — its Disclosure's context (throws outside it, G0 ⑧).
  DisclosurePanel: { owners: ["Disclosure"] },
  // 2026-11-18: S2 DisclosureHeader — the title row in its Disclosure.
  DisclosureHeader: { owners: ["Disclosure"] },

  // ── 텍스트 ──
  Text: { families: ["textHost"] },
  Heading: { families: ["textHost"] },
  Label: { families: ["textHost"] },
  Paragraph: { families: ["textHost"] },
  Description: { families: ["textHost"] },
  Strong: { families: ["textHost"] },
  Em: { families: ["textHost"] },
  Code: { families: ["textHost"] },
  Badge: { families: ["textHost"] },
  Link: { families: ["textHost", "action"] },
  p: { families: ["textHost"] },
  h1: { families: ["textHost"] },
  h2: { families: ["textHost"] },
  h3: { families: ["textHost"] },
  h4: { families: ["textHost"] },
  h5: { families: ["textHost"] },
  h6: { families: ["textHost"] },
  span: { families: ["textHost"] },
  a: { families: ["textHost"] },
  label: { families: ["textHost"] },
  button: { families: ["textHost"] },

  // ── 버튼 ──
  Button: { families: ["textHost", "buttonChildHost", "action"] },
  LabeledValue: { families: ["textHost"] },
  LinkButton: { families: ["textHost", "buttonChildHost", "action"] },
  ActionButton: { families: ["textHost", "buttonChildHost", "action"] },
  ToggleButton: { families: ["textHost", "buttonChildHost", "action"] },
  ButtonGroup: { families: ["action"] },
  ActionButtonGroup: { families: ["action"] },
  ToggleButtonGroup: { families: ["disablingGroup"] },
  SegmentedControl: { families: ["disablingGroup"] },
  SegmentedControlItem: {
    owners: ["SegmentedControl"],
    families: ["textHost", "buttonChildHost", "action", "staticCollectionItem"],
  },

  // ── 이미지 ──
  Image: { families: ["image"] },
  Avatar: { families: ["image"] },
  Logo: { families: ["image"] },
  Thumbnail: { families: ["image"] },

  // ── 필드 ──
  Input: {
    families: ["inputValue"],
    owners: [
      "TextField",
      "OtpInput",
      "TextArea",
      "NumberField",
      "SearchField",
      "ColorField",
      "ComboBox",
      "Field",
    ],
  },
  TextInput: { families: ["inputValue"] },
  TokenField: { families: ["inputValue"] },
  TokenInput: {
    owners: ["TokenField"],
    container: "collection",
    children: ["Token"],
  },
  Token: { owners: ["TokenInput"] },
  TextField: { families: ["inputValue", "textInputField"] },
  OtpInput: { families: ["inputValue", "textInputField"] },
  TextArea: { families: ["inputValue", "textInputField"] },
  SearchField: { families: ["inputValue", "textInputField"] },
  NumberField: { families: ["textInputField"] },
  FieldError: {
    owners: [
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
  },
  DateInput: {
    // ADR-256 Phase 9 (Decision 13): its one child is the segment template RAC draws per segment.
    container: "collection",
    owners: ["DateField", "TimeField", "DatePicker", "DateRangePicker"],
    children: ["DateSegment"],
  },
  DateSegment: { owners: ["DateInput"] },
  SelectValue: { owners: SELECT_TRIGGER_OWNERS },

  // ── 컬렉션 ──
  // ADR-238 Phase 2 — section 층 (RAC `ListBoxSection` · `MenuSection` · `GridListSection` + `Header`).
  ActionBar: { families: ["action"] },
  SelectBoxGroup: {
    container: "collection",
    families: ["itemSlotCollection", "disablingGroup"],
    children: ["SelectBox"],
  },
  SelectBox: {
    families: ["selectionItem", "staticCollectionItem"],
    owners: ["SelectBoxGroup"],
  },
  ListBox: {
    container: "collection",
    families: ["itemSlotCollection", "disablingGroup", "emptyStateCollection"],
    // (RAC 1.22.1: `Section` is @deprecated — ListBoxSection replaces it — and `Header` is a
    //  section's heading, in the section's children. Neither sits right under the list, 2026-10-22.)
    // (2026-11-22: a section's S2 Divider — `PickerSection` — is a Separator among the items, the Menu's way.)
    children: ["ListBoxItem", "ListBoxSection", "Separator"],
  },
  // (ADR-256 Phase 6c · 6d: a Select's · ComboBox's items are in its ListBox — the reference's
  // `Popover > ListBox` — not the picker's own children.)
  ListBoxSection: {
    container: "collection",
    children: ["Header", "ListBoxItem"],
    owners: ["ListBox"],
  },
  ListBoxItem: {
    families: ["selectionItem", "staticCollectionItem"],
    owners: ["ListBox"],
  },
  Menu: {
    container: "collection",
    families: ["itemSlotCollection", "emptyStateCollection"],
    // (As ListBox: no deprecated `Section`, and `Header` is MenuSection's, 2026-10-22.)
    children: [
      "MenuItem",
      "SubmenuTrigger",
      "UnavailableMenuItemTrigger",
      "MenuSection",
      "Separator",
    ],
  },
  MenuSection: {
    container: "collection",
    children: [
      "Header",
      "MenuItem",
      "SubmenuTrigger",
      "UnavailableMenuItemTrigger",
    ],
    owners: ["Menu"],
  },
  // ADR-256 후속 4 · 6: a static collection item — its `id` is RAC's key (selection, `onAction`).
  // (S2 체크리스트 §9.2, 2026-11-24 — S2 Column `menuItems`: a Column's MenuItem children are its menu's
  //  own items, after the Table's — `catalogColumnMenuItems`.)
  MenuItem: { families: ["staticCollectionItem"], owners: ["Menu", "Column"] },
  // ADR-256 Phase 5g: RAC SubmenuTrigger — its item (the first child) and the Popover holding the
  // submenu's Menu (RAC reads `children[0]` · `children[1]`).
  SubmenuTrigger: {
    container: "collection",
    families: ["submenuTrigger"],
    children: ["MenuItem", "Popover"],
    owners: ["Menu"],
  },
  // S2 체크리스트 §9.3: S2 UnavailableMenuItemTrigger — its item and the Popover holding the help.
  UnavailableMenuItemTrigger: {
    container: "collection",
    families: ["submenuTrigger"],
    children: ["MenuItem", "Popover"],
    owners: ["Menu"],
  },
  GridList: {
    container: "collection",
    families: ["itemSlotCollection", "disablingGroup", "emptyStateCollection"],
    children: ["GridListItem", "GridListSection"],
  },
  GridListSection: {
    container: "collection",
    children: ["Header", "GridListItem"],
    owners: ["GridList"],
  },
  GridListItem: {
    families: ["selectionItem", "staticCollectionItem"],
    owners: ["GridList"],
  },
  TagGroup: { families: ["itemSlotCollection", "disablingGroup"] },
  TagList: {
    container: "collection",
    families: ["emptyStateCollection"],
    children: ["Tag"],
    owners: ["TagGroup"],
  },
  Tag: { families: ["textHost", "staticCollectionItem"], owners: ["TagList"] },
  Breadcrumbs: { container: "collection", children: ["Breadcrumb"] },
  EventCalendar: {
    container: "collection",
    children: ["frame", "EventCalendarView", "EventCalendarEvent"],
  },
  EventCalendarView: { owners: ["EventCalendar"] },
  Gantt: { container: "structural", families: ["freeContentHost"] },
  EventCalendarEvent: {
    families: ["staticCollectionItem"],
    owners: ["EventCalendar"],
  },
  // ADR-323 Phase 2: a Timeline's direct children are its items only; an item holds free content.
  //  ADR-335 Phase 1 (user answer 2026-12-07): its empty state too — drawn while it has no items.
  Timeline: {
    container: "collection",
    families: ["emptyStateCollection"],
    children: ["TimelineItem"],
  },
  TimelineItem: { families: ["staticCollectionItem"], owners: ["Timeline"] },
  // ADR-321: a StepList's direct children are its Steps only.
  StepList: { container: "collection", children: ["Step"] },
  Step: { families: ["staticCollectionItem"], owners: ["StepList"] },
  // ADR-321 Phase 3 (결정 2): a Stepper holds its StepList, the Steps' paired StepPanels and free
  //   content (Tabs' shape); a StepPanel sits in a Stepper only.
  Stepper: {},
  StepPanel: { owners: ["Stepper"] },
  // ADR-321 Phase 4: a Rating draws its stars itself — no children.
  Rating: {},
  // ADR-322 Phase 1: a Cascader's hierarchy — nested items (a Tree's way); the field reads them,
  //   RAC never sees them as nodes (the open content is built from their table).
  // (ADR-326 사용자 결정 2 — and its name Text · chevron Icon, as child nodes.)
  CascaderItem: {
    container: "collection",
    owners: ["Cascader"],
    children: ["CascaderItem", "Text", "Icon"],
  },
  // ADR-326 §4.1: the level list box — `Cascader > Popover > CascaderList > CascaderItem…`.
  CascaderList: {
    container: "collection",
    owners: ["Cascader"],
    children: ["CascaderItem"],
  },
  Breadcrumb: {
    families: ["staticCollectionItem"],
    owners: ["Breadcrumbs"],
  },

  // ── 합성 컨테이너 ──
  Tabs: { families: ["disablingGroup"] },
  TabList: { container: "collection", children: ["Tab"], owners: ["Tabs"] },
  // RAC TabPanels 는 TabPanel 이 아닌 자식도 그린다 (G0 ②) — 자유 내용.
  TabPanels: { owners: ["Tabs"] },
  TabPanel: { owners: ["Tabs"] },
  Table: {
    container: "collection",
    // (S2 TableView `TableBody` `renderEmptyState` — 부록 D.3 2단계, 2026-11-23: the IllustratedMessage
    //   is the Table's child — the body's children are its rows (every table command reads them so);
    //   the DOM gives it to RAC's TableBody.)
    families: ["emptyStateCollection", "actionBarCollection"],
    children: ["TableHeader", "TableBody"],
  },
  // (2026-12-29: the table's parts name their owner as other collections' do — a Row cut and pasted
  //  on the page was no item of anything, and RAC threw for the whole Preview. A TreeItem names
  //  none: on its own it is drawn in a Tree of its own.)
  TableHeader: {
    container: "collection",
    families: ["tableItemHost"],
    owners: ["Table"],
    children: ["Column"],
  },
  TableBody: {
    container: "collection",
    families: ["tableItemHost"],
    owners: ["Table"],
    children: ["Row"],
  },
  Column: { owners: ["TableHeader"] },
  Cell: { owners: ["Row"] },
  Row: {
    container: "collection",
    families: ["tableItemHost"],
    owners: ["TableBody", "TableFooter", "Row"],
    directOwner: true,
    // (ADR-315 Phase 5 증분 5e — a Row template's detail Row: RAC's nested `<Row>` after the cells.)
    children: ["Cell", "Row"],
  },
  Tree: {
    container: "collection",
    families: ["emptyStateCollection", "actionBarCollection"],
    children: ["TreeItem"],
  },
  // ADR-300: S2 SideNav = RAC NavigationTree — its items and sections are its collection; an item's
  //   row is its SideNavItemContent, its child items follow (the Tree's way).
  SideNav: {
    container: "collection",
    children: ["SideNavItem", "SideNavSection"],
  },
  SideNavSection: {
    container: "collection",
    owners: ["SideNav"],
    children: ["SideNavHeader", "SideNavItem"],
  },
  SideNavItem: {
    container: "collection",
    owners: ["SideNav", "SideNavSection", "SideNavItem"],
    children: ["SideNavItem", "SideNavItemContent"],
  },
  // (RAC `NavigationTreeItemContent` — free content: the icon · link · text · chevron Button.)
  SideNavItemContent: { owners: ["SideNavItem"] },
  // (RAC `Link` taking the row's `LinkContext` — inside the row content.)
  SideNavItemLink: { owners: ["SideNavItemContent"] },
  SideNavHeader: { owners: ["SideNavSection"] },
  // ADR-256 Phase 10: S2 CardView is a RAC GridList whose items are its Cards
  //   (`@react-spectrum/s2/src/CardView.tsx`).
  CardView: {
    container: "collection",
    // (S2 CardView `renderEmptyState` · `renderActionBar` — 부록 D.3 2단계, 2026-11-23.)
    families: ["emptyStateCollection", "actionBarCollection"],
    // ADR-314 Phase 4: S2 `SkeletonCollection` — the loading items after the cards.
    children: ["Card", "SkeletonCollection"],
  },
  // ADR-314 Phase 4: S2 `SkeletonCollection` — around its Card template. It means something in a
  //   CardView (its loading items); elsewhere the DOM draws nothing (no owner rule — the palette and
  //   the Library page place every origin on a page, as a Skeleton).
  SkeletonCollection: {
    container: "collection",
    children: ["Card"],
  },
  TreeItem: {
    container: "collection",
    children: ["TreeItem", "TreeItemContent"],
  },
  ColorSwatchPicker: {
    container: "collection",
    children: ["ColorSwatchPickerItem"],
  },
  // ADR-256 Phase 5b: the picker's item (its content is free — the reference's ColorSwatch).
  ColorSwatchPickerItem: { owners: ["ColorSwatchPicker"] },
  Tab: { families: ["staticCollectionItem"], owners: ["TabList"] },
  // ADR-256 Phase 5e: the selected item's mark — inside a selection item (RAC throws outside one).
  SelectionIndicator: { owners: ["Tab", "SegmentedControlItem"] },
  // ADR-251: 항목은 묶음 (RadioItems · CheckboxItems) 안에 — 그룹의 직계는 Label · 묶음 (TagGroup >
  //   TagList 동형). 그룹 DOM 은 묶음의 자식만 항목으로 모은다.
  RadioGroup: { families: ["disablingGroup"] },
  Radio: { owners: ["RadioGroup"] },
  RadioItems: { owners: ["RadioGroup"] },
  // ADR-259 Phase 3: a field's label row (S2 FieldLabel) — in the field it labels.
  FieldLabel: { owners: [...CATALOG_CONTEXTUAL_HELP_FIELDS] },
  CheckboxGroup: { families: ["disablingGroup"] },
  CheckboxItems: { owners: ["CheckboxGroup"] },
  // 2026-10-04: toggle 의 indicator 상자 노드 — 자기 부모 toggle 안에만 (부모 DOM 이 흡수).
  // ADR-256 Phase 3: Checkbox = CheckboxField > CheckboxButton (indicator + 글자) — 누르는 자리는 Checkbox
  //   안에만, indicator 는 그 안에.
  CheckboxButton: { owners: ["Checkbox"] },
  CheckboxIndicator: { owners: ["CheckboxButton"] },
  RadioButton: { owners: ["Radio"] },
  RadioIndicator: { owners: ["RadioButton"] },
  SwitchButton: { owners: ["Switch"] },
  SwitchIndicator: { owners: ["SwitchButton"] },
  // ADR-256 Phase 5h: TreeItem 의 행 내용 (RAC TreeItemContent — 자유 내용: chevron Button · 글자 · 선택
  //   Checkbox). RAC 는 TreeItem 밖에서도 throw 하지 않지만 행 context 는 TreeItem 이 준다.
  TreeItemContent: { owners: ["TreeItem"] },
  Accordion: {},
  ImageCropper: {
    children: ["Button"],
    owners: ["FileUpload"],
    directOwner: true,
  },
  Carousel: { children: ["CarouselTrack", "Group"] },
  CarouselTrack: {
    container: "collection",
    children: ["CarouselSlide"],
    owners: ["Carousel"],
    directOwner: true,
  },
  CarouselSlide: {
    container: "structural",
    families: ["freeContentHost", "staticCollectionItem"],
    owners: ["CarouselTrack"],
    directOwner: true,
  },
  Slider: {},
  RangeSlider: {},
  // ADR-258 Phase 2: a ColorSlider's parts are RAC's Slider parts (its context gives them the
  //   channel's track · output).
  SliderOutput: { owners: ["Slider", "RangeSlider", "ColorSlider"] },
  SliderTrack: { owners: ["Slider", "RangeSlider", "ColorSlider"] },
  SliderThumb: { owners: ["SliderTrack"] },
  // ADR-256 Phase 7c: RAC's SliderFill — in the track (RAC throws outside a Slider's state).
  SliderFill: { owners: ["SliderTrack"] },
  // ADR-258 Phase 2: RAC's ColorThumb reads its control's context (RAC throws outside one) — a
  //   ColorArea's, a ColorSlider's (in its SliderTrack) or a ColorWheel's; the wheel's ring likewise.
  ColorThumb: { owners: ["ColorArea", "ColorSlider", "ColorWheel"] },
  ColorWheelTrack: { owners: ["ColorWheel"] },
  Meter: {},
  MeterTrack: { owners: ["Meter"] },
  MeterValue: { owners: ["Meter"] },
  // ADR-256 Phase 7b: the fill (its width the Meter's `{percentage}`) — in the track.
  MeterFill: { owners: ["MeterTrack"] },
  ProgressBar: {},
  ProgressBarTrack: { owners: ["ProgressBar"] },
  ProgressBarValue: { owners: ["ProgressBar"] },
  // ADR-256 Phase 7a: the fill (its width the ProgressBar's `{percentage}`) — in the track.
  ProgressBarFill: { owners: ["ProgressBarTrack"] },
  Calendar: {},
  RangeCalendar: {},
  // ADR-256 Phase 9: its one child is the cell template RAC draws per date (Decision 13).
  CalendarGrid: {
    container: "collection",
    owners: ["Calendar", "RangeCalendar"],
    children: ["CalendarHeaderCell", "CalendarCell"],
  },
  CalendarHeader: { owners: ["Calendar", "RangeCalendar"] },
  // ADR-256 Phase 9: a month block (repeat template — its copies' index is the month offset), RAC's
  //   heading (the calendar's state context) and RAC's cell (its grid's — the date RAC hands it).
  CalendarMonth: { owners: ["Calendar", "RangeCalendar"] },
  CalendarHeading: { owners: ["Calendar", "RangeCalendar"] },
  CalendarCell: { owners: ["CalendarGrid"] },
  CalendarHeaderCell: { owners: ["CalendarGrid"] },
  // ADR-256 Phase 9: RAC's month · year pickers read the calendar's state context.
  CalendarMonthPicker: { owners: ["Calendar", "RangeCalendar"] },
  CalendarYearPicker: { owners: ["Calendar", "RangeCalendar"] },
};

export function getComponentTraits(
  type: string | null | undefined,
): ComponentTraits | undefined {
  if (!type || !Object.hasOwn(COMPONENT_TRAITS, type)) return undefined;
  return COMPONENT_TRAITS[type];
}

export function hasComponentFamily(
  type: string | null | undefined,
  family: ComponentTraitFamily,
): boolean {
  return getComponentTraits(type)?.families?.includes(family) === true;
}

export interface ComponentTypeSetOptions {
  /** 소비처가 `type.toLowerCase()` 로 비교할 때 — 대소문자만 다른 행은 하나로 합쳐진다. */
  readonly lowercase?: boolean;
}

function toTypeSet(
  types: readonly string[],
  options: ComponentTypeSetOptions | undefined,
): ReadonlySet<string> {
  return new Set(
    options?.lowercase ? types.map((type) => type.toLowerCase()) : types,
  );
}

/** family 를 가진 타입 집합 (표 순서). */
export function componentTypeSet(
  family: ComponentTraitFamily,
  options?: ComponentTypeSetOptions,
): ReadonlySet<string> {
  const types = Object.keys(COMPONENT_TRAITS).filter((type) =>
    COMPONENT_TRAITS[type].families?.includes(family),
  );
  return toTypeSet(types, options);
}

/** container 종류가 같은 타입 집합 (표 순서). */
export function containerTypeSet(
  kind: ComponentContainerKind,
  options?: ComponentTypeSetOptions,
): ReadonlySet<string> {
  const types = Object.keys(COMPONENT_TRAITS).filter(
    (type) => COMPONENT_TRAITS[type].container === kind,
  );
  return toTypeSet(types, options);
}

/** 타입 → 합성 부품이 읽는 한 열 (`children` 또는 `owners`) 의 맵. 그 열이 있는 행만 담는다. */
export function componentContractMap(
  column: "children" | "owners",
): Readonly<Record<string, readonly string[]>> {
  const map: Record<string, readonly string[]> = {};
  for (const [type, traits] of Object.entries(COMPONENT_TRAITS)) {
    const values = traits[column];
    if (values) map[type] = values;
  }
  return map;
}

/** `type` 을 조상에 둬야 뜻이 있는 합성 부품의 소유자 목록 (없으면 빈 배열). */
export function componentOwnerTypes(
  type: string | null | undefined,
): readonly string[] {
  return getComponentTraits(type)?.owners ?? [];
}
