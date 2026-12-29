// @vitest-environment jsdom
/**
 * 2026-12-29 전체 점검 (사용자 승인 1~8 · 10 · 14): the actions on a collection and its items, over
 * the families — detach · make a component · reorder · paste · a button in a row.
 */
import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  copyNodes,
  createComponent,
  detachInstances,
  dissolveComponent,
  moveNodes,
  pasteNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogCanvasMenuItems } from "../canvasMenu";
import { catalogMenuHost } from "../shortcuts";
import { LIST_BODY, listWorkspace } from "./support/listWorkspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

let library: Awaited<ReturnType<typeof buildCodeCatalogLibrary>>;
let engine: Awaited<ReturnType<typeof nodeLayoutEngine>>;
beforeAll(async () => {
  library = await buildCodeCatalogLibrary();
  engine = await nodeLayoutEngine();
});
const open = (owner: string, item: string, bound = true) =>
  listWorkspace(library, engine, owner, item, bound);
const set = (value: string) => ({ kind: "set" as const, value });

/** Collection → its item, for the bound ones. */
const LISTS: readonly (readonly [string, string])[] = [
  ["ListBox", "ListBoxItem"],
  ["GridList", "GridListItem"],
  ["Tree", "TreeItem"],
  ["Table", "Row"],
  ["CardView", "Card"],
  ["SelectBoxGroup", "SelectBox"],
  ["TagGroup", "Tag"],
  ["Breadcrumbs", "Breadcrumb"],
  ["SideNav", "SideNavItem"],
  ["Timeline", "TimelineItem"],
  ["Nav", "Link"],
  ["RadioGroup", "Radio"],
  ["CheckboxGroup", "Checkbox"],
  ["ToggleButtonGroup", "ToggleButton"],
  ["ActionButtonGroup", "ActionButton"],
  ["SegmentedControl", "SegmentedControlItem"],
];

describe("a bound list keeps its rows", () => {
  it.each(LISTS)("%s detached", (owner, item) => {
    const list = open(owner, item);
    const before = list.rows();
    expect(before.length).toBeGreaterThanOrEqual(3);
    list.workspace.execute(
      detachInstances({ ids: [list.list], newId: list.workspace.newId }),
    );
    expect(list.rows()).toEqual(before);
    expect(list.rows(list.reopened())).toEqual(before);
    list.workspace.undo();
    expect(list.rows()).toEqual(before);
  });

  it.each(LISTS)(
    "%s: its item made a component, then dissolved",
    (owner, item) => {
      const list = open(owner, item);
      const before = list.rows();
      const { workspace } = list;
      workspace.execute(
        createComponent({
          id: list.nodeOf(list.items()[0]!),
          name: "Made item",
          newId: workspace.newId,
        }),
      );
      expect(list.rows()).toEqual(before);
      expect(list.rows(list.reopened())).toEqual(before);
      const graph = workspace.runtime.graph;
      const [definitionId] = Object.values(graph.exportDocument().entries)
        .filter((entry) => entry.kind === "definition")
        .map((entry) => entry.id as EntryId<"definition">);
      workspace.execute(
        dissolveComponent({
          definitionId: definitionId!,
          newId: workspace.newId,
        }),
      );
      expect(list.rows()).toHaveLength(before.length);
    },
  );

  it.each([
    ["Tabs", "Tab"],
    ["Carousel", "CarouselSlide"],
  ])("%s made a component", (owner, item) => {
    const list = open(owner, item);
    const before = list.rows();
    list.workspace.execute(
      createComponent({
        id: list.list,
        name: "Made list",
        newId: list.workspace.newId,
      }),
    );
    expect(list.rows()).toEqual(before);
  });
});

describe("a bound list's item detached shows its row", () => {
  it.each([
    ["RadioGroup", "Radio"],
    ["CheckboxGroup", "Checkbox"],
    ["Nav", "Link"],
    ["Timeline", "TimelineItem"],
    ["ListBox", "ListBoxItem"],
    ["SideNav", "SideNavItem"],
    // (Its Icon's `scissors` · `image` came through the item's `icon`, which no row fills.)
    ["ActionButtonGroup", "ActionButton"],
    ["SelectBoxGroup", "SelectBox"],
    ["ToggleButtonGroup", "ToggleButton"],
    // (Its parts stand while the item's `comparison` · `value` are given.)
    ["FilterBar", "FilterChip"],
  ])("%s", (owner, item) => {
    const list = open(owner, item);
    const before = list.rows();
    const texts = list
      .items()
      .map((id) => list.record(id)!.props.children ?? null);
    list.workspace.execute(
      detachInstances({
        ids: [list.nodeOf(list.items()[0]!)],
        newId: list.workspace.newId,
      }),
    );
    expect(list.rows()).toEqual(before);
    if (item === "Link")
      expect(list.items().map((id) => list.record(id)!.props.children)).toEqual(
        texts,
      );
  });

  it("a TreeItem with items inside keeps them", () => {
    const list = open("Tree", "TreeItem", false);
    const [first] = list.items();
    const id = list.nodeOf(first!);
    const inside = [
      ...(list.workspace.runtime.graph.getEntry(id) as NodeEntry).children,
    ];
    expect(inside.length).toBeGreaterThan(0);
    list.workspace.execute(
      detachInstances({ ids: [id], newId: list.workspace.newId }),
    );
    expect(
      (list.workspace.runtime.graph.getEntry(id) as NodeEntry).children,
    ).toEqual(expect.arrayContaining(inside));
  });
});

describe("a button in a row (사용자 결정 2026-12-29)", () => {
  const buttonsOf = (list: ReturnType<typeof open>) => {
    const out: string[][] = [];
    const visit = (id: string) => {
      const at = list.record(id);
      if (!at) return;
      if (list.typeOf(id) === "Button") out.push(list.shown(id));
      else at.children.forEach(visit);
    };
    list.items().forEach(visit);
    return out;
  };
  it("shows its own text and no icon of the row, as an instance and detached", () => {
    const list = open("ListBox", "ListBoxItem");
    list.workspace.selectRecords([list.items()[0]!]);
    const button = list.place("Button");
    const label = (value: string) =>
      list.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: button }],
          props: { label: set(value) },
        }),
      );
    label("Edit");
    const own = [["Text Edit"], ["Text Edit"], ["Text Edit"]];
    expect(buttonsOf(list)).toEqual(own);
    list.workspace.execute(
      detachInstances({ ids: [button], newId: list.workspace.newId }),
    );
    expect(buttonsOf(list)).toEqual(own);
    list.workspace.undo();
    // (A field it is given is the row's, the icon too.)
    label("Open {name}");
    list.workspace.execute(
      setFields({
        targets: [{ kind: "node", id: button }],
        props: { icon: set("{#f4}") },
      }),
    );
    expect(buttonsOf(list)[1]).toEqual(["Icon rocket", "Text Open FA-50"]);
  });
  it("keeps the CardView's 「Action」", () => {
    const loose = open("CardView", "Card", false);
    const text = buttonsOf(loose)[0];
    expect(text).toEqual(["Text Action"]);
    expect(buttonsOf(open("CardView", "Card"))[0]).toEqual(text);
  });
});

describe("panels follow their items", () => {
  /** The panels as they stand in the tree. */
  const panels = (
    list: ReturnType<typeof open>,
    type: string,
    of = list.workspace,
  ) => {
    const out: string[] = [];
    const visit = (id: string) => {
      const at = list.record(id, of);
      if (!at) return;
      if (list.typeOf(id, of) === type)
        out.push(`${String(at.props.itemId)}${at.hidden ? "" : " shown"}`);
      else at.children.forEach(visit);
    };
    visit([...of.recordsOfNode(LIST_BODY)][0]!);
    return out;
  };
  const parentOf = (list: ReturnType<typeof open>, id: NodeId) => {
    const record = list.record([...list.workspace.recordsOfNode(id)][0]!)!;
    return list.workspace.itemOfRecord(record.parentId)!.target;
  };
  it("a Tab moved first shows its panel, and the panels are in the Tabs' order", () => {
    const list = open("Tabs", "Tab", false);
    const last = list.nodeOf(list.items().at(-1)!);
    list.workspace.execute(
      moveNodes({
        ids: [last],
        parent: parentOf(list, last),
        index: 0,
        newId: list.workspace.newId,
      }),
    );
    expect(panels(list, "TabPanel")).toEqual(["tab-2 shown", "tab-1"]);
    list.workspace.undo();
    expect(panels(list, "TabPanel")).toEqual(["tab-1 shown", "tab-2"]);
  });
  it("the shown panel follows the first Tab where the panels stay in place too", () => {
    const list = open("Tabs", "Tab", false);
    const last = list.nodeOf(list.items().at(-1)!);
    list.workspace.execute(
      moveNodes({
        ids: [last],
        parent: parentOf(list, last),
        index: 0,
        newId: list.workspace.newId,
        asWritten: true,
      }),
    );
    expect(panels(list, "TabPanel")).toEqual(["tab-1", "tab-2 shown"]);
    expect(panels(list, "TabPanel", list.reopened())).toEqual([
      "tab-1",
      "tab-2 shown",
    ]);
  });
  it("a Step moved last takes its panel last", () => {
    const list = open("Stepper", "Step", false);
    const first = list.nodeOf(list.items()[0]!);
    list.workspace.execute(
      moveNodes({
        ids: [first],
        parent: parentOf(list, first),
        newId: list.workspace.newId,
      }),
    );
    expect(
      panels(list, "StepPanel").map((panel) => panel.replace(" shown", "")),
    ).toEqual(["step-2", "step-3", "step-1"]);
  });
});

describe("an item pasted on its collection goes into its list", () => {
  it.each([
    ["Tabs", "Tab"],
    ["Carousel", "CarouselSlide"],
    ["TagGroup", "Tag"],
    ["Select", "ListBoxItem"],
    ["ComboBox", "ListBoxItem"],
    ["Menu", "MenuItem"],
    ["Stepper", "Step"],
    ["RadioGroup", "Radio"],
    ["CheckboxGroup", "Checkbox"],
  ])("%s", (owner, item) => {
    const list = open(owner, item, false);
    const { workspace } = list;
    const before = list.rows();
    const first = list.items()[0]!;
    const parent = list.record(first)!.parentId;
    workspace.execute(
      pasteNodes({
        clipboard: copyNodes(workspace.runtime.graph, [list.nodeOf(first)]),
        parent: { kind: "node", id: list.list },
        newId: workspace.newId,
      }),
    );
    const items = list.items();
    expect(list.rows()).toEqual([...before, before[0]]);
    expect(new Set(items.map((id) => list.record(id)!.parentId))).toEqual(
      new Set([parent]),
    );
    // (One key each: a Radio's · Checkbox's `value` — two of one were chosen together.)
    const keys = items.flatMap((id) => {
      const { props } = list.record(id)!;
      const key =
        item === "Radio" || item === "Checkbox" ? props.value : props.id;
      return key === undefined ? [] : [String(key)];
    });
    expect(new Set(keys).size).toBe(keys.length);
  });

  // The part that holds the items selected itself (Layers · a second click): the menu and ⌘V.
  it.each([
    ["Menu", "MenuItem", "Menu"],
    ["TagGroup", "Tag", "TagList"],
    ["Select", "ListBoxItem", "ListBox"],
    ["Tabs", "Tab", "TabList"],
    ["RadioGroup", "Radio", "RadioItems"],
  ])("%s: with its %s list (%s) selected", (owner, item, part) => {
    const list = open(owner, item, false);
    const { workspace } = list;
    const before = list.rows();
    workspace.clipboard = copyNodes(workspace.runtime.graph, [
      list.nodeOf(list.items()[0]!),
    ]);
    const inner = [...workspace.root.domInputs.values()].filter(
      (record) => workspace.root.typeOf(record) === part,
    );
    workspace.selectRecords([inner.at(-1)!.id]);
    const paste = catalogCanvasMenuItems(
      catalogMenuHost(workspace),
      "canvas-element",
      undefined,
    ).find((entry) => entry.kind === "action" && entry.id === "paste");
    if (paste?.kind !== "action") throw new Error("no paste");
    void paste.run();
    expect(list.rows()).toEqual([...before, before[0]]);
  });

  it("a bound Cascader's copy goes beside its row template, not among the status rows", () => {
    const list = open("Cascader", "CascaderItem");
    const { workspace } = list;
    const names = () =>
      list
        .rows()
        .flat()
        .filter((text) => /-\d/.test(text));
    const before = names();
    expect(before).toHaveLength(3);
    workspace.execute(
      pasteNodes({
        clipboard: copyNodes(workspace.runtime.graph, [
          list.nodeOf(list.items()[0]!),
        ]),
        parent: { kind: "node", id: list.list },
        newId: workspace.newId,
      }),
    );
    expect(names()).toEqual(before);
  });
});

it("a bound Cascader keeps its rows when a node is put in its Popover", () => {
  const list = open("Cascader", "CascaderItem");
  const before = list.rows();
  list.workspace.selectRecords([list.items()[0]!]);
  list.place("Button");
  expect(list.rows()).toEqual(before);
});
