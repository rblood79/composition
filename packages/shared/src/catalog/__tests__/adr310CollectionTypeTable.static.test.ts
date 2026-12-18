import { describe, expect, it } from "vitest";
import {
  CATALOG_ROW_ITEM_TYPES,
  CODE_VIEW_ITEM_TYPES,
  COLLECTION_ITEM_OWNERS,
  COLLECTION_ITEM_PARTS,
  COLLECTION_TYPE_TABLE,
  GROUP_REPEAT_ITEMS,
  PAGE_NAV_TABLE,
} from "../document/collectionItems";
import { COLLECTION_FAMILIES } from "../commands/collections";
import { getPrimitiveBinding } from "../bindings";
import { RAC_COLLECTION_CHILD_TYPES } from "../nesting/nestingRules";
import { GROUP_ITEM_TYPES } from "../../domain/componentTraits";

/**
 * ADR-310 G1 — the collection type table is the one list of collection item types: every RAC
 * collection the catalog contract declares (`componentContract` `children`) is a row of the table,
 * a part of one, or excluded here with its reason. A new collection type fails this test until it
 * is placed.
 */
const EXCLUDED: Readonly<Record<string, string>> = {
  TokenInput: "a field's value tokens — not authored items",
  DateInput: "a date field's segments — RAC builds them",
  CalendarGrid: "a calendar's cells — RAC builds them",
  TableHeader: "a Table's columns are design nodes (ADR-241) — not data rows",
  Row: "a row's cells follow its columns",
  SubmenuTrigger: "a submenu (MenuItem + Popover) inside a Menu row",
  UnavailableMenuItemTrigger:
    "S2 §9.3 — an unavailable item (MenuItem + help Popover) inside a Menu row",
  TreeItem: "the Tree row's recursion (the table's `recursive`)",
  CascaderItem:
    "the Cascader row's recursion (the table's `recursive`, ADR-322)",
  ColorSwatchPicker: "a group (`GROUP_ITEM_TYPES`) — ADR-310 Phase 5 groups",
  // (ADR-337 Phase 3: SideNav is a row now — a SideNav repeats its item per Pages row.)
  SideNavItem: "the SideNav row's recursion (the table's `recursive`, ADR-337)",
  SideNavSection:
    "SideNav's section — no data binding contract (ADR-337 repeats the items only)",
  // (ADR-318: its children are its Panels and Handles, not data items — no data binding.)
  ResizablePanelGroup:
    "a Resizable Group's children are its layout Panels and Handles, not items (ADR-318)",
  SkeletonCollection:
    "ADR-314 — a CardView's loading placeholder around its Card template, not a data list",
  ImageCropper:
    "ADR-349 — a cropper's select Button, not data items (no collection)",
};
/** Children of a collection that are not its items (headers, separators, row content). */
const NON_ITEM_CHILDREN = new Set([
  "Header",
  "Separator",
  "SubmenuTrigger",
  "UnavailableMenuItemTrigger",
  "TreeItemContent",
  // (ADR-337 — a SideNav's authored section heading group: its items are not data rows.)
  "SideNavSection",
  "SideNavItemContent",
  "Popover",
  // (ADR-314 — a CardView's loading items: drawn while its collection loads, not one of its rows.)
  "SkeletonCollection",
]);

/** Direct children an owner holds beside its list that are not its items (ADR-349: the page indicators' Group beside a Carousel's Track). */
const OWNER_NON_ITEM_CHILDREN: Readonly<Record<string, readonly string[]>> = {
  Carousel: ["Group"],
};

/** Lists whose items may link but that are not a page navigation (`PAGE_NAV_TABLE`). */
const NOT_PAGE_NAV: Readonly<Record<string, string>> = {
  Tabs: "a Tab shows its panel — its link is the author's",
  TagGroup: "tags — a tag's link is the author's",
  ListBox: "options — an item's link is the author's",
  GridList: "a data list — an item's link is the author's",
  Tree: "a data tree — its navigation form is SideNav",
  CardView: "cards of data — a card's link is the author's",
  Table: "rows of data — a row's link is the author's",
};

const rowOf = (type: string) =>
  COLLECTION_TYPE_TABLE.find(
    (row) =>
      row.owner === type ||
      row.list === type ||
      row.section === type ||
      row.pickers?.includes(type),
  );

describe("ADR-310 — the collection type table", () => {
  it("covers every RAC collection the catalog contract declares", () => {
    const unplaced: string[] = [];
    for (const [type, children] of Object.entries(RAC_COLLECTION_CHILD_TYPES)) {
      if (EXCLUDED[type]) continue;
      const row = rowOf(type);
      if (!row) {
        unplaced.push(type);
        continue;
      }
      for (const child of children)
        if (
          child !== row.item &&
          child !== row.section &&
          child !== row.list &&
          !(row.parts ?? []).includes(child) &&
          !NON_ITEM_CHILDREN.has(child) &&
          !OWNER_NON_ITEM_CHILDREN[type]?.includes(child)
        )
          unplaced.push(`${type} > ${child}`);
    }
    expect(unplaced).toEqual([]);
  });

  it("an excluded type is not also a row", () => {
    for (const type of Object.keys(EXCLUDED))
      if (type !== "Row" && type !== "TreeItem")
        expect(rowOf(type)).toBeUndefined();
  });

  it("keeps the lists it replaced (values as before ADR-310, plus the Phase 1 row items)", () => {
    expect([...CATALOG_ROW_ITEM_TYPES].sort()).toEqual(
      [
        "Breadcrumb",
        "Card",
        // (ADR-322 Phase 4: a bound Cascader repeats its item per row — its levels.)
        "CascaderItem",
        // (ADR-320 Phase 2: a connected filter bar repeats its chip per root item of its tree.)
        "FilterChip",
        "GridListItem",
        "ListBoxItem",
        "MenuItem",
        // (ADR-310 Phase 4: a bound Table repeats its Row template.)
        "Row",
        "SelectBox",
        "Tab",
        "TabPanel",
        "Tag",
        // (ADR-323 Phase 2: a bound Timeline repeats its item per row.)
        "TimelineItem",
        "EventCalendarEvent",
        "TreeItem",
        // (ADR-337 Phase 3: a SideNav connected to Pages repeats its item per page.)
        "SideNavItem",
        // (ADR-349: a Carousel bound to data repeats its slide per row.)
        "CarouselSlide",
      ].sort(),
    );
    expect(CODE_VIEW_ITEM_TYPES).toEqual({
      ListBox: "ListBoxItem",
      GridList: "GridListItem",
      Tree: "TreeItem",
      Menu: "MenuItem",
      TagGroup: "Tag",
      TagList: "Tag",
      Select: "ListBoxItem",
      ComboBox: "ListBoxItem",
      Table: "Row",
      TableBody: "Row",
      CardView: "Card",
    });
    expect(COLLECTION_ITEM_PARTS).toEqual({
      Select: ["ListBox"],
      ComboBox: ["ListBox"],
      MenuTrigger: ["Menu"],
      Tabs: ["TabList"],
      TagGroup: ["TagList"],
      Table: ["TableHeader", "TableBody"],
      // ADR-326 §4.1: a Cascader's items sit in its level list box.
      Cascader: ["CascaderList"],
      // ADR-349: a Carousel's slides sit in its Track.
      Carousel: ["CarouselTrack"],
    });
    expect(Object.keys(COLLECTION_ITEM_OWNERS).sort()).toEqual(
      [
        "Card",
        "GridListItem",
        "ListBoxItem",
        "MenuItem",
        "Row",
        "SelectBox",
        "Tab",
        "Tag",
        "TreeItem",
      ].sort(),
    );
    expect(COLLECTION_FAMILIES.map((family) => family.owner)).toEqual([
      // (ADR-349: a Carousel's slides.)
      "Carousel",
      "Tabs",
      "TagGroup",
      "SelectBoxGroup",
      "ListBox",
      "GridList",
      "Menu",
      "Breadcrumbs",
      // (ADR-321: a StepList's Steps — authored nodes, the Design "+" adds one.)
      "StepList",
      // (ADR-323 Phase 2: a Timeline's items — authored nodes or one per data row.)
      "EventCalendar",
      "Timeline",
      "Tree",
      // (ADR-322: a Cascader's nested items — authored nodes, the Design "+" adds one.)
      "Cascader",
    ]);
  });

  it("no group type is a collection row (groups are `array.map` — ADR-310 Phase 5)", () => {
    for (const group of Object.keys(GROUP_ITEM_TYPES))
      expect(rowOf(group)).toBeUndefined();
  });

  it("every repeated item that takes `href` is a page navigation's, or excluded (ADR-337)", () => {
    const repeated = [
      ...COLLECTION_TYPE_TABLE.filter((row) => row.repeat).map((row) => [
        row.owner,
        row.item,
      ]),
      ...Object.entries(GROUP_REPEAT_ITEMS).map(([item, owner]) => [
        owner,
        item,
      ]),
    ] as [string, string][];
    const linking = repeated.filter(
      ([, item]) => getPrimitiveBinding(item)?.props.accepts.href,
    );
    const unplaced = linking.filter(
      ([owner, item]) =>
        PAGE_NAV_TABLE[owner]?.item !== item && !NOT_PAGE_NAV[owner],
    );
    expect(unplaced).toEqual([]);
    // (Each row is a list that repeats that item — and no exclusion is out of date.)
    for (const [owner, { item }] of Object.entries(PAGE_NAV_TABLE))
      expect(linking).toContainEqual([owner, item]);
    for (const owner of Object.keys(NOT_PAGE_NAV)) {
      expect(linking.map(([name]) => name)).toContain(owner);
      expect(PAGE_NAV_TABLE[owner]).toBeUndefined();
    }
  });
});
