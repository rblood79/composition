/**
 * ADR-353 Phase 2 — the DOM families: which lookup keys each one answers, and how to get it.
 *
 * A family is a module (`dom/<family>.ts`) that holds the DOM implementation of a group of types — the
 * delegated bindings, the DOM bindings, the internal renderers, the RAC components, the RAC slot contexts
 * and the parts (`domParts.ts`) those types look up. Builder · Preview install every family (`domFullInstall.ts`); Publish
 * installs the families its document's types name (`installCatalogDomFamilies`).
 *
 * This module imports no family: the keys are written here so the core can tell "this key has no DOM
 * implementation" (a generic element — today's fallback) from "its family is not installed" (an error —
 * `requireCatalogDom`). `adr353DomFamilies.test.ts` keeps the keys equal to what each module installs.
 */
import type { CatalogDomFamily } from "./domInstall";

/** The lookup tables a family adds to. */
export type CatalogDomKeyKind =
  "delegated" | "bindings" | "internal" | "rac" | "slotContexts" | "parts";

export interface CatalogDomFamilyKeys {
  /** `CATALOG_DELEGATED_DOM` keys (a definition's `bindingId`). */
  readonly delegated?: readonly string[];
  /** DOM binding ids (a definition's `bindingId`). */
  readonly bindings?: readonly string[];
  /** `INTERNAL_RENDERERS` keys (a binding's `source.renderer`). */
  readonly internal?: readonly string[];
  /** `CATALOG_RAC_COMPONENTS` keys (a binding's `source.component` · an orphan item's host). */
  readonly rac?: readonly string[];
  /** RAC slot context keys (`racSlotContract.ts`). */
  readonly slotContexts?: readonly string[];
  /** DOM part names (`domParts.ts` — what the core renderers read inside a type-specific branch). */
  readonly parts?: readonly string[];
}

export const CATALOG_DOM_FAMILY_KEYS = {
  actions: {
    delegated: ["actionbar", "actionbuttongroup", "buttongroup", "toolbar"],
    slotContexts: ["Toolbar"],
    parts: ["CatalogActionBarHost"],
  },
  breadcrumbs: {
    delegated: ["breadcrumbs", "breadcrumb"],
    internal: ["breadcrumbs", "breadcrumb"],
    rac: ["Breadcrumbs"],
    slotContexts: ["Breadcrumbs"],
  },
  button: {
    bindings: ["button", "actionbutton", "linkbutton"],
    rac: ["Button", "Link"],
    slotContexts: ["Button", "Link"],
    parts: ["CatalogNavLink"],
  },
  card: {
    delegated: [
      "gridlist",
      "card",
      "cardpreview",
      "content",
      "footer",
      "cardview",
      "avatargroup",
    ],
    bindings: ["selectionindicator", "imagecoordinator"],
    internal: ["gridlist", "gridlistitem"],
    rac: ["GridList", "GridListSection"],
    slotContexts: ["GridList"],
    parts: [
      "CatalogImageCoordinator",
      "GridListLoadMoreItem",
      "RacGridListHeader",
    ],
  },
  carousel: {
    delegated: ["carousel", "carouseltrack", "carouselslide"],
    parts: [
      "CatalogCarouselAutoplayButton",
      "CatalogCarouselAutoplayLabel",
      "CatalogCarouselIndicators",
      "CatalogCarouselPageButton",
    ],
  },
  cascader: {
    delegated: ["cascader", "cascaderitem", "cascaderlist"],
    parts: [
      "CatalogCascaderCount",
      "CatalogCascaderCrumbText",
      "CatalogCascaderOwnLabel",
    ],
  },
  chart: {
    internal: ["chart"],
  },
  color: {
    delegated: [
      "colorfield",
      "colorpicker",
      "colorswatchpicker",
      "colorswatchpickeritem",
    ],
    bindings: ["colorthumb", "colorwheeltrack"],
    rac: [
      "ColorArea",
      "ColorField",
      "ColorSlider",
      "ColorSwatch",
      "ColorWheel",
    ],
    slotContexts: [
      "ColorField",
      "ColorArea",
      "ColorSlider",
      "ColorWheel",
      "ColorSwatch",
      "ColorSwatchPicker",
    ],
    parts: ["CatalogSharedColorArea", "CatalogSharedColorSlider"],
  },
  date: {
    delegated: [
      "datepicker",
      "daterangepicker",
      "datefield",
      "timefield",
      "calendar",
      "rangecalendar",
    ],
    bindings: [
      "calendarmonth",
      "calendarheader",
      "calendarheading",
      "calendargrid",
      "calendarcell",
      "calendarheadercell",
      "datesegment",
      "calendarmonthpicker",
      "calendaryearpicker",
    ],
    rac: ["DateField", "TimeField"],
    slotContexts: [
      "DateField",
      "Calendar",
      "DatePicker",
      "DateRangePicker",
      "TimeField",
      "RangeCalendar",
    ],
    parts: [
      "CatalogCalendarError",
      "RacCalendarCell",
      "RacCalendarGrid",
      "RacCalendarGridBody",
      "RacCalendarGridHeader",
      "RacDateInput",
      "RacDateSegment",
    ],
  },
  disclosure: {
    delegated: ["disclosure", "accordion"],
    bindings: ["disclosureheader", "disclosurepanel"],
    slotContexts: ["Disclosure"],
  },
  display: {
    bindings: ["labeledvalue"],
    internal: ["keyboard", "badge", "statuslight", "avatar", "progresscircle"],
    rac: ["Header", "Separator"],
    slotContexts: ["Keyboard", "Separator"],
  },
  fieldparts: {
    bindings: ["label", "description", "fielderror"],
    internal: ["fieldlabel"],
    rac: ["Input"],
    parts: [
      "RacFieldError",
      "RacGroup",
      "RacGroupContext",
      "RacInput",
      "RacInputContext",
      "RacTextArea",
    ],
  },
  filterbar: {
    delegated: ["filterbar", "filterchip"],
  },
  gantt: {
    bindings: ["gantt"],
  },
  listbox: {
    delegated: ["listbox", "selectboxgroup", "selectbox"],
    internal: ["listbox", "listboxitem"],
    rac: ["ListBox", "ListBoxSection"],
    slotContexts: ["ListBox"],
    parts: ["ListBoxLoadMoreItem"],
  },
  menu: {
    delegated: ["menu"],
    bindings: ["submenutrigger", "unavailablemenuitemtrigger", "autocomplete"],
    internal: ["menu", "menutrigger"],
    rac: ["Menu", "MenuSection"],
    slotContexts: ["Menu", "Autocomplete"],
    parts: ["MenuLoadMoreItem", "RacMenuItem"],
  },
  nav: {
    delegated: ["sidenav", "sidenavpanel", "nav", "pagination"],
    bindings: ["sidenavitemcontent", "sidenavitemlink", "sidenavheader"],
    slotContexts: ["NavigationTree"],
  },
  overlay: {
    bindings: ["overlayarrow"],
    internal: [
      "dialog",
      "dialogtrigger",
      "contextualhelp",
      "modal",
      "popover",
      "tooltip",
      "tooltiptrigger",
    ],
    rac: [
      "PreviewTrigger",
      "Sheet",
      "SheetBackdrop",
      "SheetContent",
      "SheetOverlay",
      "SheetTrigger",
    ],
    slotContexts: ["Dialog", "Popover"],
    parts: [
      "CatalogPreviewTriggerTarget",
      "CatalogSheetTrigger",
      "ContextualHelpButton",
    ],
  },
  picker: {
    delegated: ["select", "combobox"],
    bindings: ["selectvalue"],
    slotContexts: ["Select", "ComboBox"],
    parts: [
      "CatalogSelectValueRowGate",
      "RacComboBoxStateContext",
      "RacSelectStateContext",
    ],
  },
  range: {
    delegated: ["slider", "rangeslider", "progressbar", "meter", "rating"],
    bindings: [
      "progressbarvalue",
      "progressbartrack",
      "progressbarfill",
      "metervalue",
      "metertrack",
      "meterfill",
      "slideroutput",
      "slidertrack",
      "sliderlabelcontainer",
      "sliderfieldinput",
      "slidertrackbar",
      "sliderfill",
      "sliderthumb",
    ],
    rac: ["Slider"],
    slotContexts: ["Slider", "ProgressBar", "Meter"],
  },
  resizable: {
    delegated: ["resizablepanelgroup", "resizablepanel", "resizablehandle"],
  },
  schedule: {
    delegated: [
      "eventcalendar",
      "eventcalendarview",
      "eventcalendarevent",
      "timeline",
      "timelineitem",
    ],
  },
  steps: {
    delegated: ["steplist", "step", "stepper", "steppanel"],
  },
  table: {
    internal: [
      "table",
      "tableheader",
      "column",
      "tablebody",
      "tablefooter",
      "row",
      "cell",
    ],
    slotContexts: ["Table"],
    parts: [
      "CatalogColumnMenuButton",
      "CatalogSortIndicator",
      "RacCell",
      "RacColumn",
      "RacRow",
      "RacTableDragButton",
      "TableLoadMoreItem",
      "TableMenuOrigins",
      "catalogColumnChildren",
      "catalogResizableTracks",
    ],
  },
  tabs: {
    delegated: ["tabs", "tablist", "tabpanels", "tabpanel"],
    internal: ["tabs", "tab"],
    slotContexts: ["Tabs"],
  },
  tags: {
    delegated: ["taggroup", "taglist"],
    internal: ["taggroup", "tag"],
    rac: ["TagGroup"],
    slotContexts: ["TagGroup"],
    parts: ["RacTagList"],
  },
  textfield: {
    delegated: [
      "textfield",
      "textarea",
      "searchfield",
      "numberfield",
      "otpinput",
      "field",
      "form",
    ],
    rac: ["Form", "NumberField", "SearchField", "TextField"],
    slotContexts: ["TextField", "NumberField", "SearchField"],
    parts: [
      "OtpCodeInput",
      "PasswordVisibilityButton",
      "PasswordVisibilityInput",
      "usePasswordGlyphName",
    ],
  },
  toast: {
    delegated: ["toast"],
  },
  toggle: {
    delegated: [
      "switch",
      "switchbutton",
      "radio",
      "radiobutton",
      "radiogroup",
      "radioitems",
      "checkbox",
      "checkboxbutton",
      "checkboxgroup",
      "checkboxitems",
      "togglebutton",
      "togglebuttongroup",
      "segmentedcontrol",
      "segmentedcontrolitem",
    ],
    rac: [
      "Checkbox",
      "CheckboxGroup",
      "Radio",
      "RadioGroup",
      "Switch",
      "ToggleButton",
      "ToggleButtonGroup",
    ],
    slotContexts: [
      "Checkbox",
      "ToggleButtonGroup",
      "ToggleButton",
      "CheckboxGroup",
      "RadioGroup",
      "Switch",
    ],
    parts: ["RacRadioGroup", "ToggleIndicatorPart"],
  },
  tokenfield: {
    delegated: ["tokenfield", "tokeninput", "token"],
    rac: ["Token"],
    parts: ["CatalogTokenFieldError"],
  },
  tree: {
    delegated: ["tree", "treeitem"],
    bindings: ["treeitemcontent"],
    internal: ["tree"],
    rac: ["Tree"],
    slotContexts: ["Tree"],
    parts: ["TreeLoadMoreItem"],
  },
  upload: {
    delegated: ["filetrigger", "imagecropper", "fileupload"],
    internal: ["dropzone", "fileupload"],
    rac: ["FileTrigger"],
    slotContexts: ["DropZone"],
  },
} as const satisfies Record<string, CatalogDomFamilyKeys>;

export type CatalogDomFamilyName = keyof typeof CATALOG_DOM_FAMILY_KEYS;

export const CATALOG_DOM_FAMILY_NAMES = Object.keys(
  CATALOG_DOM_FAMILY_KEYS,
) as readonly CatalogDomFamilyName[];

/**
 * The closed loader table — every dynamic import of a family is one of these literals (ADR-353 결정 9:
 * a document never supplies a module address).
 */
export const CATALOG_DOM_FAMILY_LOADERS: Readonly<
  Record<CatalogDomFamilyName, () => Promise<{ DOM_FAMILY: CatalogDomFamily }>>
> = {
  actions: () => import("./dom/actions"),
  breadcrumbs: () => import("./dom/breadcrumbs"),
  button: () => import("./dom/button"),
  card: () => import("./dom/card"),
  carousel: () => import("./dom/carousel"),
  cascader: () => import("./dom/cascader"),
  chart: () => import("./dom/chart"),
  color: () => import("./dom/color"),
  date: () => import("./dom/date"),
  disclosure: () => import("./dom/disclosure"),
  display: () => import("./dom/display"),
  fieldparts: () => import("./dom/fieldparts"),
  filterbar: () => import("./dom/filterbar"),
  gantt: () => import("./dom/gantt"),
  listbox: () => import("./dom/listbox"),
  menu: () => import("./dom/menu"),
  nav: () => import("./dom/nav"),
  overlay: () => import("./dom/overlay"),
  picker: () => import("./dom/picker"),
  range: () => import("./dom/range"),
  resizable: () => import("./dom/resizable"),
  schedule: () => import("./dom/schedule"),
  steps: () => import("./dom/steps"),
  table: () => import("./dom/table"),
  tabs: () => import("./dom/tabs"),
  tags: () => import("./dom/tags"),
  textfield: () => import("./dom/textfield"),
  toast: () => import("./dom/toast"),
  toggle: () => import("./dom/toggle"),
  tokenfield: () => import("./dom/tokenfield"),
  tree: () => import("./dom/tree"),
  upload: () => import("./dom/upload"),
};

/**
 * The types that need a family for a reason no lookup key shows: the core draws them itself and reads a
 * part of the family inside the branch for that type (`domParts.ts`), or their owner draws them with
 * the family's components. `adr353DomFamilies.test.ts` draws every type alone with exactly the families
 * this plan names — a type missing here fails there.
 */
export const CATALOG_DOM_FAMILY_TYPES: Readonly<
  Partial<Record<CatalogDomFamilyName, readonly string[]>>
> = {
  // MenuItem has no binding of its own: `ruleDom` draws it as RAC's `MenuItem` (a part), and alone
  // on a page inside its host, RAC's `Menu` (`ORPHAN_ITEM_HOST`).
  menu: ["MenuItem"],
  // A field draws its control Group — a type the core draws — as RAC's Group with the field's own
  // context (`nodeTreeControlGroup`). An origin's Label · Description name the family anyway; a
  // detached field that kept only the Group does not.
  fieldparts: [
    "TextField",
    "TextArea",
    "NumberField",
    "SearchField",
    "ColorField",
    "ComboBox",
    "DatePicker",
    "DateRangePicker",
    "DateField",
    "TimeField",
    "TokenField",
  ],
  // The core draws a Toast with RAC's Button: its close button reads the Button context a page
  // root's `Provider` fills (the inherited `isDisabled` — the row comes with the family).
  button: ["Toast"],
};

const familyOfKey = new Map<string, CatalogDomFamilyName>();
for (const name of CATALOG_DOM_FAMILY_NAMES) {
  const keys: CatalogDomFamilyKeys = CATALOG_DOM_FAMILY_KEYS[name];
  for (const kind of [
    "delegated",
    "bindings",
    "internal",
    "rac",
    "slotContexts",
    "parts",
  ] as const)
    for (const key of keys[kind] ?? []) familyOfKey.set(`${kind}:${key}`, name);
}

/** The family that answers a key of one table (none: the key has no DOM implementation of its own). */
export function catalogDomFamilyOfKey(
  kind: CatalogDomKeyKind,
  key: string,
): CatalogDomFamilyName | undefined {
  return familyOfKey.get(`${kind}:${key}`);
}
