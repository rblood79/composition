/**
 * ADR-310 Decision 7 — the collection type table: one row per RAC collection family. The item type
 * lists the catalog used to keep by hand in five places (the "+" families · the item owners · the
 * resolver's row items · the Code view's item components · the owners whose items sit in a list
 * node) are columns of this table and computed from it below.
 *
 * - `owner` · `list` · `item` · `section`: who holds what (`list` = the part the items sit in —
 *   TagGroup's TagList).
 * - `pair`: the item's paired node (a Tab's TabPanel, by key). `recursive`: items hold items.
 * - `insert`: the Design "+" adds its items (`COLLECTION_FAMILIES`) — CardView's Cards and a Table's
 *   rows have their own commands.
 * - `repeat`: a bound one repeats its item marked `repeat` per data row in the resolver (a Table
 *   its Row template — ADR-310 Phase 4).
 * - `selects`: its items' selection is the collection's (`COLLECTION_ITEM_OWNERS`).
 * - `codeItems`: the Code view writes `items` + its item component (ADR-310 Phase 6 widens it).
 * - `itemsProp: false`: the owner's component takes no `items` prop (children only, or no RAC
 *   collection) — the Code view's `CODE_VIEW_ITEMS_HOSTS` leaves it out.
 * - `parts`: the parts the owner's "+" adds into (default `[list]`).
 * - `pickers`: owners whose items sit in this collection node (Select's ListBox, in its Popover).
 */
export interface CollectionTypeRow {
  readonly owner: string;
  readonly list?: string;
  readonly item: string;
  readonly section?: string;
  readonly pair?: string;
  readonly recursive?: boolean;
  readonly insert: boolean;
  readonly repeat: boolean;
  readonly selects: boolean;
  readonly codeItems: boolean;
  readonly itemsProp?: false;
  readonly parts?: readonly string[];
  readonly pickers?: readonly string[];
}
export const COLLECTION_TYPE_TABLE: readonly CollectionTypeRow[] = [
  {
    owner: "Carousel",
    list: "CarouselTrack",
    item: "CarouselSlide",
    insert: true,
    repeat: true,
    selects: false,
    codeItems: false,
    itemsProp: false,
  },
  {
    owner: "Tabs",
    list: "TabList",
    item: "Tab",
    pair: "TabPanel",
    insert: true,
    repeat: true,
    selects: true,
    codeItems: false,
  },
  {
    owner: "TagGroup",
    list: "TagList",
    item: "Tag",
    insert: true,
    repeat: true,
    selects: true,
    codeItems: true,
  },
  {
    owner: "SelectBoxGroup",
    item: "SelectBox",
    insert: true,
    repeat: true,
    selects: true,
    codeItems: false,
    itemsProp: false,
  },
  {
    owner: "ListBox",
    item: "ListBoxItem",
    section: "ListBoxSection",
    insert: true,
    repeat: true,
    selects: true,
    codeItems: true,
    pickers: ["Select", "ComboBox"],
  },
  {
    owner: "GridList",
    item: "GridListItem",
    section: "GridListSection",
    insert: true,
    repeat: true,
    selects: true,
    codeItems: true,
  },
  // (A MenuItem in a MenuItem is not a submenu — the reference's submenu is a `SubmenuTrigger`,
  // ADR-256 후속 6 — and a submenu's item is not one of the Menu's selectable items.)
  {
    owner: "Menu",
    item: "MenuItem",
    section: "MenuSection",
    insert: true,
    repeat: true,
    selects: true,
    codeItems: true,
    pickers: ["MenuTrigger"],
  },
  {
    owner: "Breadcrumbs",
    item: "Breadcrumb",
    insert: true,
    repeat: true,
    selects: false,
    codeItems: false,
  },
  // ADR-321: a StepList's Steps are authored nodes (breakdown §5.1 — not data rows); the current ·
  //   completed step is the list's two keys (`runtime/stepList.ts`), not a RAC selection.
  {
    owner: "StepList",
    item: "Step",
    // (Phase 3, 결정 2: inside a Stepper each Step pairs with a StepPanel by key — Tabs' way.)
    pair: "StepPanel",
    insert: true,
    repeat: false,
    selects: false,
    codeItems: false,
  },
  {
    owner: "EventCalendar",
    item: "EventCalendarEvent",
    parts: ["frame", "EventCalendarView"],
    insert: true,
    repeat: true,
    selects: false,
    codeItems: false,
    itemsProp: false,
  },
  // ADR-323 Phase 2: a Timeline's items — authored nodes, or one repeated per data row (its date ·
  //   title · status from the binding's date-axis roles — resolver `keyRowItem`); no selection.
  //   ADR-335: the public Timeline takes `items` + a render function (RAC's collection shape).
  {
    owner: "Timeline",
    item: "TimelineItem",
    insert: true,
    repeat: true,
    selects: false,
    codeItems: false,
  },
  {
    owner: "Tree",
    item: "TreeItem",
    recursive: true,
    insert: true,
    repeat: true,
    selects: true,
    codeItems: true,
  },
  // ADR-337 Phase 3: a SideNav (RAC NavigationTree) repeats its item per row, child rows under it
  //   (`fieldMap.parentId` — a Tree's `nestTreeRows`). No "+" here and no selection (the current
  //   item is the route's).
  {
    owner: "SideNav",
    item: "SideNavItem",
    recursive: true,
    insert: false,
    repeat: true,
    selects: false,
    codeItems: false,
  },
  // ADR-322 Phase 1: a Cascader's hierarchy — nested items (a Tree's recursion); "+" adds an item.
  //   Not a RAC collection of nodes: the field builds its open content from their table, and the
  //   field's value — not an item selection — is what it picks (`runtime/cascader.ts`). Phase 4: a
  //   bound one repeats its item per row (a Tree's child rows — `nestTreeRows`), a level item with
  //   its own table repeats that table's rows under the item above (사용자 결정 5).
  // ADR-326 §4.1: the items sit in its level list box (`Popover > CascaderList`).
  {
    owner: "Cascader",
    list: "CascaderList",
    item: "CascaderItem",
    recursive: true,
    insert: true,
    repeat: true,
    selects: false,
    codeItems: false,
    itemsProp: false,
  },
  // ADR-320 Phase 2: a filter bar's chip — one per root item of its tree (resolver rows, the bar's
  //   `filtersOf` connection marks it); no "+" (a condition is added at run time).
  {
    owner: "FilterBar",
    item: "FilterChip",
    insert: false,
    repeat: true,
    selects: false,
    codeItems: false,
    itemsProp: false,
  },
  // ADR-256 Phase 10: an S2 CardView's Card (its RAC GridListItem).
  {
    owner: "CardView",
    item: "Card",
    insert: false,
    repeat: true,
    selects: true,
    codeItems: true,
  },
  // ADR-256 Phase 5i-2: a RAC Table's row (its selection checkbox shows the row's selection).
  {
    owner: "Table",
    list: "TableBody",
    item: "Row",
    recursive: true,
    insert: false,
    repeat: true,
    selects: true,
    codeItems: true,
    parts: ["TableHeader", "TableBody"],
  },
];

/**
 * RAC collection item types → their collections and the wrappers between them (TagList, TabList,
 * sections, TableBody, parent TreeItems). Inside its collection an item's selection is the
 * collection's (RAC `data-selected` from the collection's keys), not the item template's display
 * state. (Computed from `COLLECTION_TYPE_TABLE` — its `selects` rows.)
 */
export const COLLECTION_ITEM_OWNERS: Readonly<
  Record<
    string,
    { readonly owners: readonly string[]; readonly through: readonly string[] }
  >
> = Object.fromEntries(
  COLLECTION_TYPE_TABLE.filter((row) => row.selects).map((row) => [
    row.item,
    {
      owners: [row.owner],
      through: [
        ...(row.list ? [row.list] : []),
        ...(row.section ? [row.section] : []),
        ...(row.recursive ? [row.item] : []),
      ],
    },
  ]),
);

/**
 * ADR-310 Phase 5 (§4.5) — the RAC groups whose items a binding repeats (not RAC collections: the
 * group's value selects, `GROUP_ITEM_OWNERS`), item → group. A group item is a row item only under
 * its own group (`catalogRowItemGroups`) — a Checkbox in a Card or a Table's header is not.
 */
export const GROUP_REPEAT_ITEMS: Readonly<Record<string, string>> = {
  Radio: "RadioGroup",
  Checkbox: "CheckboxGroup",
  ToggleButton: "ToggleButtonGroup",
  SegmentedControlItem: "SegmentedControl",
  // (2026-11-19 — a Pagination's page numbers: ActionButtons in its ActionButtonGroup, one per page.)
  ActionButton: "ActionButtonGroup",
  // (ADR-337 Phase 3 — a Nav's links: one per row, only under a Nav.)
  Link: "Nav",
};

/** The collections (and their list parts · sections · pickers) an item type stands in. */
export const CATALOG_ITEM_HOLDERS: ReadonlyMap<
  string,
  ReadonlySet<string>
> = new Map(
  COLLECTION_TYPE_TABLE.map((row) => [
    row.item,
    new Set(
      [row.owner, row.list, row.section, ...(row.pickers ?? [])].filter(
        (type): type is string => !!type,
      ),
    ),
  ]),
);

/** Whether `holder` holds `item`s of its own: a collection (its list part · section), or its group. */
export const catalogHoldsItem = (holder: string, item: string): boolean =>
  !!CATALOG_ITEM_HOLDERS.get(item)?.has(holder) ||
  GROUP_REPEAT_ITEMS[item] === holder;

/**
 * ADR-337 — the navigation lists that show pages, one row per owner (the gate: `adr310
 * CollectionTypeTable.static` — a repeated item that takes `href` is a row here or excluded with its
 * reason).
 *
 * - `item` · `itemProps`: connected to pages, its row template's props read the page's name · route.
 * - `placed`: placed from the Components panel or a layout preset it comes connected to Pages — the
 *   binding's roles by system column key. Absent = it comes with its authored items (a Nav).
 * - `placedIn`: the containers whose placing connects the one inside.
 */
export interface PageNavRow {
  readonly item: string;
  readonly itemProps: Readonly<Record<string, "name" | "route">>;
  readonly placed?: Readonly<Record<string, "id" | "name" | "parentId">>;
  readonly placedIn?: readonly string[];
}
export const PAGE_NAV_TABLE: Readonly<Record<string, PageNavRow>> = {
  // (A Breadcrumb · SideNavItem label already reads the row's label role.)
  Breadcrumbs: {
    item: "Breadcrumb",
    itemProps: { href: "route" },
    placed: { label: "name", value: "id" },
  },
  SideNav: {
    item: "SideNavItem",
    itemProps: { href: "route", textValue: "name" },
    placed: { label: "name", value: "id", parentId: "parentId" },
    // (An App header's phone menu — ADR-340.)
    placedIn: ["SideNavPanel", "AppHeader"],
  },
  Nav: { item: "Link", itemProps: { href: "route", children: "name" } },
};

/**
 * Item types a bound collection repeats per data row, with their paired types (a Tab's TabPanel):
 * the row template positions (ADR-310 — the table's `repeat` rows).
 */
export const CATALOG_ROW_ITEM_TYPES: ReadonlySet<string> = new Set(
  COLLECTION_TYPE_TABLE.filter((row) => row.repeat).flatMap((row) => [
    row.item,
    ...(row.pair ? [row.pair] : []),
  ]),
);

/** Section types of the repeating collections (ListBoxSection · GridListSection · MenuSection). */
export const CATALOG_SECTION_TYPES: ReadonlySet<string> = new Set(
  COLLECTION_TYPE_TABLE.filter((row) => row.repeat && row.section).map(
    (row) => row.section!,
  ),
);

/**
 * What `repeat` may mark (ADR-310 §4.1): an item (with its pair) or a section — a section repeats
 * over grouped rows, its items over each row's child rows (Decision 2 ②, Phase 5). A section is
 * never a row template by default: binding a list marks an item (`markRowTemplates`).
 */
export const CATALOG_REPEAT_TYPES: ReadonlySet<string> = new Set([
  ...CATALOG_ROW_ITEM_TYPES,
  ...CATALOG_SECTION_TYPES,
  ...Object.keys(GROUP_REPEAT_ITEMS),
]);

/** A collection's (or its list part's · picker's) item component in the Code view's `items` code. */
export const CODE_VIEW_ITEM_TYPES: Readonly<Record<string, string>> =
  Object.fromEntries(
    COLLECTION_TYPE_TABLE.filter((row) => row.codeItems).flatMap((row) => [
      [row.owner, row.item],
      ...(row.list ? [[row.list, row.item]] : []),
      ...(row.pickers ?? []).flatMap((picker) =>
        // (A MenuTrigger's Code is the Menu's — the Menu node writes `items`.)
        picker === "MenuTrigger" ? [] : [[picker, row.item]],
      ),
    ]),
  );

/**
 * Owners whose items sit in a part node: the owner's "+" adds the item there (the part's own "+"
 * too) — a Tabs' TabList, a picker's ListBox (in its Popover), a Table's header and body.
 */
export const COLLECTION_ITEM_PARTS: Readonly<
  Record<string, readonly string[]>
> = Object.fromEntries(
  COLLECTION_TYPE_TABLE.flatMap((row) => [
    ...(row.list ? [[row.owner, row.parts ?? [row.list]] as const] : []),
    ...(row.pickers ?? []).map((picker) => [picker, [row.owner]] as const),
  ]),
);

/** Whether `itemType`, under the ancestor types (nearest first), sits inside its collection. */
export function isInOwnCollection(
  itemType: string,
  ancestorTypes: Iterable<string>,
): boolean {
  const item = COLLECTION_ITEM_OWNERS[itemType];
  if (!item) return false;
  for (const type of ancestorTypes) {
    if (item.owners.includes(type)) return true;
    if (!item.through.includes(type)) return false;
  }
  return false;
}

/** Whether `type` is a collection whose items `COLLECTION_ITEM_OWNERS` lists. */
export function isItemCollection(type: string): boolean {
  return Object.values(COLLECTION_ITEM_OWNERS).some((item) =>
    item.owners.includes(type),
  );
}

/** Whether `childType`, met inside a `collectionType`, is one of its items (not a wrapper). */
export function isCollectionItemOf(
  childType: string,
  collectionType: string,
): boolean {
  return !!COLLECTION_ITEM_OWNERS[childType]?.owners.includes(collectionType);
}

/** Whether `childType`, met inside a `collectionType`, is a wrapper its items sit in. */
export function isCollectionWrapperOf(
  childType: string,
  collectionType: string,
): boolean {
  return Object.values(COLLECTION_ITEM_OWNERS).some(
    (item) =>
      item.owners.includes(collectionType) && item.through.includes(childType),
  );
}

/**
 * A collection's selection mode: its `selectionMode`, else its binding's default (a Tree selects
 * one — S2 · the Tree binding; the other collections select nothing).
 */
export function catalogCollectionSelectionMode(
  collectionType: string,
  props: Readonly<Record<string, unknown>>,
): string {
  const mode = props.selectionMode;
  if (typeof mode === "string" && mode) return mode;
  return collectionType === "Tree" || collectionType === "SelectBoxGroup"
    ? "single"
    : "none";
}

/**
 * RAC group item types → their group (ADR-256 후속 7). RAC's group context reaches an item through
 * any element (`CheckboxGroupStateContext` · `RadioGroupStateContext` · `ToggleGroupStateContext`),
 * and inside the group the item's selection is the group's value — as a collection item's is its
 * collection's keys — not the item template's display state.
 */
const GROUP_ITEM_OWNERS: Readonly<Record<string, string>> = {
  Checkbox: "CheckboxGroup",
  Radio: "RadioGroup",
  ToggleButton: "ToggleButtonGroup",
};

/** Whether `itemType`, under the ancestor types (nearest first), sits inside its RAC group. */
export function isInOwnGroup(
  itemType: string,
  ancestorTypes: Iterable<string>,
): boolean {
  const group = GROUP_ITEM_OWNERS[itemType];
  if (!group) return false;
  for (const type of ancestorTypes) if (type === group) return true;
  return false;
}

/**
 * Bound collections that take S2 `disabledKeys` from a data field — the binding's `fieldMap.disabled`
 * (a boolean field: `true` disables the row's item). S2 체크리스트 부록 D.3 2단계, 2026-11-23.
 */
export const CATALOG_DATA_DISABLED_TYPES: ReadonlySet<string> = new Set([
  "ListBox",
  "GridList",
  "Table",
  "Tree",
  "CardView",
  "Select",
  "ComboBox",
  "Menu",
  "TagGroup",
]);
